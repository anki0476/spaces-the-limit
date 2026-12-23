const test=require('node:test')
const assert=require('node:assert/strict')
const {make,DT}=require('../physics.js')
const {recorder,sample,highlight,archive,winner}=require('../flight-tape.js')

test('flight replay interpolates motion and keeps the original gates and score immutable',()=>{
  const r=recorder(),s=make(2)
  s.phase='transfer'
  s.mark=0
  for(let i=0;i<=6;i++){
    s.time=i*DT
    s.side=i
    r.record(s,DT)
  }
  s.gates.push(.98)
  s.mark=1
  r.record(s,DT)
  s.phase='done'
  assert.equal(r.record(s,DT),undefined)
  s.phase='return'
  s.retries=1
  r.record(s,DT)
  Object.assign(s,{phase:'done',success:true,time:87,score:87})
  const tape=r.record(s,DT)
  const mid=sample(tape,3*DT)
  assert.equal(mid.side,3)
  assert.deepEqual(mid.gates,[])
  assert.equal(sample(tape,8*DT).success,false)
  assert.equal(sample(tape,9*DT).retries,1)
  assert.equal(sample(tape,tape.end).time,87)
  assert.equal(sample(tape,tape.end).score,87)
  assert.equal(tape.impact,10*DT)
  assert.equal(s.stageTime,0)
})

test('the rescue highlight uses Nix touchdown even if the portal was skipped',()=>{
  const r=recorder(),s=make(5)
  s.phase='rescue'
  s.horizon={stage:'landing',alt:40,stageTime:0}
  for(let i=0;i<600;i++){
    s.horizon.alt=40-i/15
    s.time=6+i*DT
    r.record(s,DT)
  }
  Object.assign(s.horizon,{stage:'boarding',alt:0})
  r.record(s,DT)
  Object.assign(s.horizon,{stage:'escape',crew:true})
  for(let i=0;i<1200;i++)r.record(s,DT)
  Object.assign(s.horizon,{stage:'plunge',discCharge:1,discFired:false})
  for(let i=0;i<420;i++)r.record(s,DT)
  Object.assign(s.horizon,{stage:'breakout',discFired:true})
  for(let i=0;i<480;i++){
    s.horizon.discCharge=1-i/480
    r.record(s,DT)
  }
  for(const stage of ['homeDrive','homeJump','earthEntry','earthLanding']){
    Object.assign(s.horizon,{stage,homebound:true})
    for(let i=0;i<600;i++)r.record(s,DT)
  }
  s.horizon.stage='won'
  s.phase='done'
  s.success=true
  const tape=r.record(s,DT),clip=highlight(tape)
  assert.equal(clip.impact,5)
  assert.equal(sample(clip,5).horizon.stage,'boarding')
  assert.equal(sample(clip,4.9).horizon.stage,'landing')
  assert.ok(clip.end<tape.end-5)
  assert.ok(clip.frames.length<120)
  const burn=tape.frames.find(f=>f.edge&&f.state.horizon.stage==='breakout').at
  const disc=highlight(tape,'disc')
  assert.equal(disc.breakout,burn)
  assert.equal(sample(disc,disc.start).horizon.stage,'plunge')
  assert.equal(sample(disc,burn-DT).horizon.discFired,false)
  assert.equal(sample(disc,burn).horizon.discFired,true)
  assert.ok(Math.abs(sample(disc,burn+2).horizon.discCharge-.5)<1e-8)
  assert.equal(sample(disc,disc.end).horizon.stage,'won')
  assert.ok(disc.end-disc.start<=16)
  assert.equal(sample(disc,disc.end-2).horizon.stage,'earthLanding')
  assert.equal(sample(tape,tape.end-9).horizon.stage,'earthEntry')
})

test('a long idle interval stays bounded and preserves the finish',()=>{
  const r=recorder(),s=make()
  s.phase='coast'
  for(let i=0;i<120000;i++)r.record(s,DT)
  s.phase='done'
  s.success=true
  const tape=r.record(s,DT)
  assert.ok(tape.frames.length<5400)
  assert.equal(sample(tape,0).phase,'coast')
  assert.equal(sample(tape,tape.end).phase,'done')
})

test('storage fallback only returns the matching leader and mission',async()=>{
  const tape={version:1,mission:4,flightId:'previous',frames:[{}]}
  await archive(tape)
  assert.equal(await winner(4,'previous'),tape)
  await archive({...tape,flightId:'today'})
  assert.equal(await winner(4,'previous'),undefined)
  assert.equal(await winner(1,'today'),undefined)
  assert.equal((await winner(4,'today')).flightId,'today')
})
