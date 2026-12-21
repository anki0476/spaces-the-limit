const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')

// Run the production spectator with a mock screen. Count calls at the
// podium renderer boundary, not GPU time, frames per second or VRAM.
async function screen(initial={day:'today',rows:[],target:0,temporary:true}){
  const elements=new Map(),events={}
  function element(){
    return {
      children:[],dataset:{},style:{setProperty(){}},
      append(child){this.children.push(child)},
      replaceChildren(){this.children=[]},
      querySelector:element,cloneNode:element,setAttribute(){}
    }
  }
  function get(id){
    if(!elements.has(id))elements.set(id,{...element(),content:element()})
    return elements.get(id)
  }
  let channel,timer,now=0,draws=0
  let saved=initial
  const {boardKey}=await import('../standings.js')
  const host={
    ...await import('../standings.js'),
    ...await import('../broadcast.js'),
    document:{head:element(),body:element(),createElement:element,getElementById:get},
    BroadcastChannel:class{constructor(){channel=this} postMessage(){}},
    addEventListener(name,fn){events[name]=fn},
    setInterval(fn){timer=fn},performance:{now:()=>now},
    boardKey,createStandings:()=>({read:()=>saved}),
    models:[{id:'00',name:'Pioneer'}],flagBank:{src:''},
    flagImage:{addEventListener(name,fn){events[name]=fn}},
    stars(){},badge(){},altitude:n=>n+' m',
    podiumRenderer:()=>((canvas,row,place)=>{if(place)draws++})
  }
  host.window=host
  const source=readFileSync(join(__dirname,'../spectator.js'),'utf8')
  vm.runInNewContext(source.replace(/^import .*$/gm,''),host,{filename:'spectator.js'})
  const send=(board,peak=0)=>channel.onmessage({data:structuredClone({
    board,peak,stage:'ready',mission:1,pilot:{id:'A',name:'Nova',model:'00'}
  })})
  return {send,get,events,draws:()=>draws,advance(ms){now+=ms;timer()},
    save(board){saved=board;events.storage({key:boardKey})}}
}

function scores(name,score,temporary=false){
  const row={pilotId:name,name,model:'00',country:'',rank:1,score}
  return {day:'today',rows:[row],target:score,temporary}
}

test('a persistent packet releases a temporary board and subsequent storage updates win',async()=>{
  const view=await screen({day:'today',rows:[],target:0,temporary:false})
  view.send(scores('Nova',4000,true))
  assert.equal(view.get('target').textContent,'4000 m')
  const newer=scores('Orbit',5200)
  view.save(newer)
  view.send(newer)
  assert.equal(view.get('target').textContent,'5200 m')
  view.save(scores('Vega',5700))
  view.send(newer)
  assert.equal(view.get('target').textContent,'5700 m')
})

test('a storage-blocked spectator uses the saved booth score until timeout and reconnects',async()=>{
  const view=await screen(),board=scores('Nova',4000)
  view.send(board)
  assert.equal(view.get('signal').textContent,'Booth live')
  assert.equal(view.get('total').textContent,'1 pilot')
  assert.equal(view.get('target').textContent,'4000 m')
  const initial=view.draws()
  view.send(undefined,300)
  view.advance(2000)
  view.send(board,500)
  assert.equal(view.get('peak').textContent,'500 m')
  assert.equal(view.draws(),initial)
  view.send(scores('Orbit',5200))
  assert.equal(view.get('target').textContent,'5200 m')
  view.advance(7000)
  assert.equal(view.get('total').textContent,'0 pilots')
  view.send(board)
  assert.equal(view.get('total').textContent,'1 pilot')
  view.save({day:'tomorrow',rows:[],target:0,temporary:true})
  view.send(board)
  assert.equal(view.get('total').textContent,'0 pilots')
  assert.equal(view.get('target').textContent,'100 km')
  view.send({...scores('Vega',6000),day:'tomorrow'})
  assert.equal(view.get('target').textContent,'6000 m')
})

test('unchanged temporary standings keep the same podium through sixty seconds of heartbeats',async()=>{
  const view=await screen()
  const rows=Array.from({length:300},(_,i)=>({
    pilotId:'p'+i,name:'Pilot '+i,model:'00',country:'',rank:i+1,score:300000-i
  }))
  const board={day:'today',rows,target:rows[0].score,temporary:true}
  view.send(board)
  const initial=view.draws(),first=view.get('lbStage').children[0]
  for(let beat=1;beat<=30;beat++){
    view.advance(2000)
    view.send(board,beat*100)
  }
  const draws=view.draws()-initial
  if(process.env.BENCHMARK)console.log({pilots:rows.length,heartbeats:30,podiumDraws:draws})
  assert.equal(draws,0)
  assert.equal(view.get('lbStage').children[0],first)
  assert.equal(view.get('peak').textContent,'3000 m')
  board.pro={name:'Nova',score:400000}
  view.send(board)
  assert.equal(view.get('target').textContent,'400000 m')
  assert.equal(view.draws(),initial)
  rows[6].rank=6
  view.send(board)
  assert.equal(view.get('ranking').children[2].children[0].textContent,'T6')
})

test('changed standings, resize, flag loading and reconnection repaint the podium',async()=>{
  const view=await screen()
  const row={name:'Nova',model:'00',country:'IN',rank:1,score:4000}
  const board={day:'today',rows:[row],target:4000,temporary:true}
  view.send(board)
  const initial=view.draws()
  row.name='Orbit'
  view.send(board)
  assert.equal(view.draws(),initial+3)
  view.events.resize()
  view.events.load()
  assert.equal(view.draws(),initial+9)
  view.advance(7000)
  assert.equal(view.get('signal').textContent,'Standby')
  assert.equal(view.get('total').textContent,'0 pilots')
  view.send(board)
  assert.equal(view.get('signal').textContent,'Booth live')
  assert.equal(view.get('total').textContent,'1 pilot')
  assert.equal(view.draws(),initial+15)
})
