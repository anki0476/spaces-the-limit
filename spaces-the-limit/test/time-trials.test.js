const test=require('node:test')
const assert=require('node:assert/strict')
const F=require('../physics.js'),{pilot}=require('./pilot.cjs')
const ranks=import('../standings.js')
const player={id:'1',name:'PILOT',country:'IN'}

// Only use commands a human can send. One decision every four physics ticks.
function run(mission,{release,tilt,edge,miss}={},s=F.make(mission)){
  let last=-60
  for(let frame=0;frame<4000&&s.phase!=='done';frame++){
    const cmd=pilot(s,frame,last)
    if(tilt&&s.phase==='ascent'&&s.h>550){
      const e=F.pitchTarget(s.h)+tilt-s.pitch
      cmd.dir=Math.abs(e)>.4?Math.sign(e):0
    }
    if(s.phase==='staging'&&release!=null)cmd.burn=s.stageTime>=release
    if(s.phase==='transfer'&&!F.routeInfo(s).final&&edge){
      const e=F.routeInfo(s).lead+edge
      cmd.dir=Math.abs(e)>.48?Math.sign(e):0
    }
    if(miss&&s.arrived)cmd.burn=false
    if(cmd.burn)last=frame
    for(let i=0;i<4;i++)F.step(s,cmd.burn,cmd.dir)
    if(s.phase==='staging'||s.phase==='separation'){
      assert.equal(s.fuel,s.stagingFuel)
      assert.equal(s.power,0)
    }
  }
  assert.equal(s.phase,'done')
  return s
}
for(const mission of [2,3,4]){
  test(F.names[mission]+' ranks separate pilot IDs on the same hundredth and ignores duplicate flight IDs',async()=>{
    const {createStandings}=await ranks
    const b=createStandings({mission,store:null}),s=run(mission)
    const add=(id,time,key)=>b.finish({...s,time},{...player,id},'01',key)
    assert.ok(add('a',75.001,'first'))
    assert.ok(add('b',75.004,'second'))
    assert.ok(!add('c',70,'first'))
    assert.ok(add('c',75.006,'third'))
    assert.deepEqual(b.read().rows.map(r=>[r.rank,r.time]),[[1,75],[1,75],[3,75.01]])
  })
  test(F.names[mission]+' rewards tilt, manual separation and centered gates in actual flight time',()=>{
    const clean=run(mission)
    assert.ok(clean.success)
    assert.equal(clean.split.label,'Clean separation')
    assert.ok(Math.abs(clean.split.offset)<.04)
    for(const [input,expected] of [[{release:.4},'Early'],[{release:2.5},'Late'],[{release:4},'Backup'],
      [{tilt:3.5},'Clean'],[{edge:3.5},'Clean']]){
      const trial=run(mission,input)
      assert.equal(trial.split.label,expected+' separation')
      assert.ok(trial.success,trial.result)
      assert.ok(trial.time>clean.time)
      if(input.tilt)assert.ok(trial.insertionLimit<clean.insertionLimit)
      if(input.edge)assert.ok(trial.cruise<clean.cruise)
    }
  })
  test(F.names[mission]+' saves a successful retry with all elapsed time and full gate history',async()=>{
    const {createStandings}=await ranks
    const board=createStandings({mission,store:null})
    const crash=run(mission,{miss:true})
    assert.ok(crash.arrived&&!crash.success)
    assert.equal(board.finish(crash,player,'03','a'),false)
    const retry=run(mission,{},F.checkpoint(crash))
    assert.ok(retry.success&&retry.time>crash.time)
    assert.equal(board.finish(retry,player,'03','a'),true)
    const row=board.read().rows[0]
    assert.deepEqual([row.retries,row.release,row.time],[1,'Clean',Math.round(retry.time*100)/100])
  })
}
test('time trials are per mission and day, with shared hundredths and a fixed pro benchmark',async()=>{
  const {createStandings,clockTime,boardKey}=await ranks
  const db=new Map(),store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}
  let day='day 1'
  const board=mission=>createStandings({mission,store,today:()=>day})
  const mars=board(2),s=run(2)
  assert.equal(clockTime(119.999),'02:00.00')
  assert.equal(board(1).finish(s,player,'04','a'),false)
  assert.equal(board(3).finish(s,player,'04','a'),false)
  for(const invalid of [{practice:true},{separated:false},{recovered:false},{arrived:false},{split:null},
    {gates:[]},{time:0},{time:Infinity},{body:'moon'},{tiltMatch:4}]){
    assert.equal(mars.finish({...s,...invalid},player,'04','a'),false)
  }
  function add(id,time,key,model='04'){
    return mars.finish({...s,time},{...player,id},model,key)
  }
  assert.ok(add('1',82,'a'))
  assert.equal(add('1',81,'a'),false)
  assert.ok(mars.setPro('a'))
  assert.equal(add('1',83,'b'),false)
  assert.ok(add('1',81.111,'c','06'))
  assert.ok(add('2',81.114,'d'))
  assert.ok(add('3',82.46,'e'))
  assert.ok(add('4',84,'f'))
  const snapshot=board(2).read()
  assert.deepEqual(snapshot.rows.map(r=>r.rank),[1,1,3,4])
  assert.deepEqual([snapshot.target,snapshot.pro.time,snapshot.rows[0].model,snapshot.rows[0].country],[81.11,82,'06','IN'])
  assert.equal(board(4).read().target,0)
  assert.ok(!db.has(boardKey))
  day='day 2'
  assert.equal(mars.read().rows.length,0)
  assert.equal(mars.read().pro,null)
})
