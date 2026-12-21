const {test,before}=require('node:test')
const assert=require('node:assert/strict')
let createStandings
before(async()=>{({createStandings}=await import('../standings.js'))})
function event(){
  const data=new Map()
  const store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  let day='2026-12-20'
  return {open:()=>createStandings({store,today:()=>day}),tomorrow:()=>day='2026-12-21',store}
}
const pilot={id:'p1',name:'VEGA-72',country:'IN'}
const flight={phase:'done',success:true,mission:1,score:196271.3,x:-1.4314,vy:-2.3418,fuel:6,cap:124,time:32.7}

test('a callsign expanded by Unicode normalization can score and reload without clipping a letter',async()=>{
  const {callsign}=await import('../standings.js')
  const typed='\u0958'.repeat(7)
  const name=callsign(typed)
  assert.equal(name,typed.normalize('NFC'))
  assert.equal(callsign(name),name)
  assert.equal(callsign('A'.repeat(13)),'A'.repeat(12))
  assert.equal(callsign('\u0958'.repeat(12)),'\u0958'.repeat(9).normalize('NFC'))
  const e=event()
  assert(e.open().finish(flight,{...pilot,name},'03','expanded'))
  assert.equal(e.open().read().rows[0].name,name)
})

test('only a completed, successful altitude flight scores, with its own rocket and markings',()=>{
  const board=event().open()
  for(const change of [{phase:'return'},{success:false},{mission:2},{mission:3},{mission:4},{score:0},{score:NaN},{x:Infinity}]){
    assert.equal(board.finish({...flight,...change},pilot,'05','flight'),false)
  }
  assert.deepEqual(board.read().rows,[])
  assert(board.finish(flight,pilot,'05','flight'))
  const [first]=board.read().rows
  assert.deepEqual([first.rank,first.score,first.error,first.speed,first.model,first.name,first.country],
    [1,196271.3,1.431,2.342,'05','VEGA-72','IN'])
})
test('a repeat completion, worse retry or equal retry keeps the original winning design',()=>{
  const e=event(),board=e.open()
  board.finish(flight,pilot,'04','start')
  const changed={...pilot,name:'NOVA',country:'JP'}
  assert(!board.finish({...flight,score:300000},changed,'06','start'))
  assert(!board.finish({...flight,score:140000},changed,'06','worse'))
  assert(!board.finish(flight,changed,'06','equal'))
  assert.equal(board.read().rows[0].name,pilot.name)
  assert(board.finish({...flight,score:200000},changed,'06','better'))
  const restored=e.open()
  assert(!restored.finish({...flight,score:300000},pilot,'03','start'))
  assert.deepEqual(restored.read().rows.map(r=>[r.score,r.name,r.model,r.country]),[[200000,'NOVA','06','JP']])
})
test('altitude, absolute pad error and speed decide order at displayed precision with shared ranks',()=>{
  const b=event().open()
  for(const [id,change] of Object.entries({
    a:{x:2,vy:-1},b:{x:-.42,vy:-3},c:{x:.4199,vy:-2},d:{x:-.42,vy:-2.00002},e:{score:196271.4,x:6,vy:-5}
  }))b.finish({...flight,...change},{...pilot,id},'00','f'+id)
  assert.deepEqual(b.read().rows.map(r=>[r.pilotId,r.rank]),[['e',1],['c',2],['d',2],['b',4],['a',5]])
  assert(b.finish({...flight,x:0},{...pilot,id:'a'},'02','accurate'))
  assert(b.finish({...flight,x:0,vy:-1},{...pilot,id:'a'},'03','slower'))
  assert.equal(b.read().rows[1].model,'03')
})
test('equal names remain separate, the full field survives a reload and resets at local midnight',()=>{
  const e=event(),b=e.open(),other=e.open()
  for(let i=1;i<=64;i++)(i%2?b:other).finish({...flight,score:i*1000},{...pilot,id:'p'+i},'00','f'+i)
  const refreshed=e.open()
  assert.equal(refreshed.read().rows[63].rank,64)
  e.tomorrow()
  assert.equal(refreshed.read().rows.length,0)
  assert(refreshed.finish(flight,pilot,'01','today'))
  assert.deepEqual(e.open().read().rows.map(r=>r.name),[pilot.name])
})
test('a legacy target has no pilot and never occupies a podium place',()=>{
  const e=event()
  e.store.setItem('spaces-the-limit.booth.target.v1',JSON.stringify({day:'2026-12-20',score:327322}))
  const b=e.open()
  b.finish(flight,pilot,'01','first')
  assert.equal(b.read().target,327322)
  assert.equal(b.read().rows.length,1)
  e.tomorrow()
  assert.equal(b.read().target,0)
})
test('a pro target needs a scored flight, stays fixed across retries and expires with the event',()=>{
  const e=event(),board=e.open()
  assert.equal(board.read().pro,null)
  assert.equal(board.setPro('invented'),false)
  assert.equal(board.finish({...flight,success:false},pilot,'04','crash'),false)
  assert.equal(board.setPro('crash'),false)
  assert(board.finish(flight,pilot,'04','safe'))
  assert(board.setPro('safe'))
  assert(board.finish({...flight,score:300000},pilot,'04','higher'))
  const reload=e.open()
  assert.equal(reload.read().pro.score,flight.score)
  assert.equal(reload.read().target,300000)
  assert.equal(reload.read().rows.length,1)
  assert.equal(createStandings({readOnly:true,store:e.store}).setPro('higher'),false)
  assert(reload.setPro(null))
  assert.equal(board.read().pro,null)
  assert(reload.setPro('higher'))
  e.tomorrow()
  assert.equal(reload.read().pro,null)
})
test('unavailable or damaged storage leaves the booth playable',()=>{
  for(const store of [{getItem:()=>'{oops',setItem(){throw Error('full')}},null]){
    const board=createStandings({store})
    assert(board.finish(flight,pilot,'01','offline'))
    assert.equal(board.read().rows[0].score,flight.score)
    assert.equal(board.read().temporary,true)
  }
})
