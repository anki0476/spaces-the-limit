const {test,before}=require('node:test')
const assert=require('node:assert/strict')
const sim=require('../physics.js')
const {pilot}=require('./pilot.cjs')
let race,compareFlights
before(async()=>{
  race=await import('../race-data.js')
  ;({compareFlights}=await import('../standings.js'))
})

function fly(cut){
  const state=sim.make(),copy=sim.make()
  let commands='',last=-60
  for(let i=0;i<2000&&state.phase!=='done';i++){
    const cmd=pilot(state,i,last,cut)
    if(cmd.burn)last=i
    for(let j=0;j<4&&state.phase!=='done';j++){
      // Replace some brake presses with short taps between display frames.
      const buffered=state.phase==='return'&&cmd.burn&&i%2===0
      const burn=cmd.burn&&!buffered,tap=buffered&&j===0
      const code=race.encode(burn,cmd.dir,tap)
      sim.step(state,burn,cmd.dir,tap)
      race.advance(sim,copy,code)
      assert.deepEqual(copy,state)
      commands+=code
    }
  }
  assert.equal(state.phase,'done')
  return {state,data:{day:'today',commands,id:'06',name:'NOVA'}}
}
test('a ghost matches every physics tick from launch to landing, even between-frame taps',()=>{
  for(const cut of [2.9,10,11.5]){
    const {data,state}=fly(cut)
    assert.equal(state.success,cut<11)
    const recorded=race.decode(sim,data,'today')
    assert.deepEqual(recorded.end,state)
    assert(Math.abs(recorded.path.release.time-cut)<.06)
  }
})
test('invalid or incomplete replays cannot masquerade as a recorded flight',()=>{
  const {data}=fly(10)
  for(const bad of [null,{},...[
    {day:'yesterday'},{id:'07'},{id:[]},{name:123},{commands:'a'+data.commands},
    {commands:data.commands+'a'},{commands:data.commands.slice(1,-1)},{commands:'?'.repeat(14000)},
    {commands:'d'.repeat(14401)}].map(x=>({...data,...x}))]){
    assert.equal(race.decode(sim,bad,'today'),null)
  }
})
test('only the latest flight is stored and expires locally, with a session fallback',()=>{
  const map=new Map(),key='booth'
  const {data}=fly(10)
  const store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  for(const medium of [store,null,{getItem(){throw Error()},setItem(){throw Error()}}]){
    const records=race.replayStore(key,medium)
    records.save(data)
    records.save({...data,name:'NEBULA'})
    assert.equal(records.load(sim,'today').name,'NEBULA')
    assert.equal(records.load(sim,'tomorrow'),null)
    assert.equal(map.size,0)
  }
})
test('approach report measures the actual zone crossing, lateral control and reserve coverage',()=>{
  const log=race.approachLog()
  const s={...sim.make(),phase:'return',h:45,peak:3000,time:1}
  log.sample(sim,s,'return',47)
  Object.assign(s,{time:1+sim.DT,x:10})
  log.sample(sim,s,'return',45)
  Object.assign(s,{time:1+2*sim.DT,x:0,vx:5,firstBrake:44})
  log.sample(sim,s,'return',44)
  const values=log.read(s)
  assert.equal(values.control,33)
  assert(Math.abs(values.timing-12.5)<=.5)
  assert.equal(values.tapped,true)
  assert.deepEqual(log.read({...s,body:'mars'}),{})
  assert.deepEqual(race.reserveGrade({fuel:12,cap:100},{reserve:16}),{covered:75,saved:12,required:16})
  assert.equal(race.reserveGrade(s,{reserve:15}).covered,100)
})
test('a ghost race uses the same landing tiebreaks as the daily leaderboard',()=>{
  const a={success:true,score:200,x:1.25,vy:-4},b={...a}
  assert.equal(compareFlights(a,b),0)
  assert(compareFlights(a,{...b,x:-1.251})<0)
  assert(compareFlights(a,{...b,x:1.2501,vy:-3.8})>0)
  assert(compareFlights(a,{...b,score:200.1})>0)
  assert(compareFlights(a,{...b,success:false,score:500})<0)
  assert.equal(compareFlights({...a,success:false},{...b,success:false}),0)
})
