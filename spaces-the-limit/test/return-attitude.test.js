const {test,before}=require('node:test')
const assert=require('node:assert/strict')
const Flight=require('../physics.js')
const {pilot}=require('./pilot.cjs')

let returnAttitude,landingAttitude,padBurn,steeringPulse
before(async()=>{
  ;({returnAttitude,landingAttitude,padBurn,steeringPulse}=await import('../return-attitude.js'))
})

test('steering vents opposite the pilot command, trails off and clears on reset',()=>{
  const read=steeringPulse()
  const state=Object.freeze({...Flight.make(1),phase:'entry',time:25,rcs:-1})
  assert.deepEqual(read(state),{upper:1,lower:1,direction:-1})
  const released=read({...state,time:25.13,rcs:0})
  assert.ok(released.upper>0&&released.upper<1)
  assert.equal(released.upper,released.lower)
  assert.equal(read({...state,time:25.21,rcs:0}).direction,0)
  assert.deepEqual(read({...state,time:25.22,rcs:1}),{upper:-1,lower:-1,direction:1})
  assert.equal(read({...state,time:1,rcs:0}).direction,0)
  assert.equal(read({...state,phase:'done'}).direction,0)
  assert.equal(read({...state,body:'moon'}).direction,0)
})

test('payload turns fire opposite collars only when pitch changes, at no extra fuel cost',()=>{
  for(const mission of [2,3,4]){
    const s=Flight.make(mission)
    while(s.h<150)Flight.step(s,true,0)
    const reference={...s}
    for(const sign of [-1,1,-1]){
      const prior=s.pitch
      Flight.step(s,true,sign)
      Flight.step(reference,true,0)
      const turn=Math.sign(s.pitch-prior)
      assert.equal(s.rcs,turn)
      const pulse=steeringPulse()(Object.freeze({...s}))
      assert.equal(pulse.upper+turn,0)
      assert.equal(pulse.lower,turn)
      assert.equal(s.fuel,reference.fuel)
    }
    assert.equal(s.pitch,0)
  }
})

test('pad relight is visual only and cuts off at the manual return',()=>{
  const s=Object.freeze({...Flight.make(4),phase:'entry',peak:360000,h:300,fuel:5})
  assert.ok(padBurn(s)>.9)
  assert.ok(padBurn({...s,h:550})>padBurn({...s,h:420}))
  assert.ok(padBurn({...s,h:185})<.1)
  for(const delta of [{h:641},{h:180},{phase:'return'},{phase:'ascent'},{body:'moon'},{peak:1100}]){
    assert.equal(padBurn({...s,...delta}),0)
  }
})

test('Earth entries bank, counterfire, then settle before the camera handoff',()=>{
  for(const m of [1,2,3,4]){
    const s=Flight.make(m)
    let prev=0,bank=0,overshoot=0,side=0,bursts=[]
    for(let i=0;i<1400&&s.phase!=='return';i++){
      const {burn,dir}=pilot(s,i,-60)
      for(let j=0;j<4;j++)Flight.step(s,burn,dir)
      const frame=returnAttitude(Object.freeze({...s}))
      const {angle=0,jet=0}=frame||{}
      if(s.phase!=='entry'||s.h<=500)assert.equal(frame,null)
      assert.ok(Math.abs(angle-prev)<.05,'Attitude jump at '+s.h)
      prev=angle
      bank=Math.max(bank,angle)
      overshoot=Math.min(overshoot,angle)
      const firing=Math.abs(jet)>.2?Math.sign(jet):0
      if(firing&&firing!==side)bursts.push(firing)
      side=firing
    }
    assert.equal(s.phase,'return')
    assert.ok(bank>.5&&overshoot<-.08&&overshoot>-.16)
    // Initial bank, return to vertical and final trim each fire a pair.
    assert.deepEqual(bursts,[1,-1,-1,1,1,-1])
    assert.equal(prev,0)
  }
})

test('short hops and other worlds skip the Earth bank, braking eases the lean',()=>{
  const landing={...Flight.make(),phase:'return',peak:5000,h:45,wind:1,vy:-43}
  assert.equal(returnAttitude({...landing,phase:'entry',peak:805,h:700}),null)
  for(const body of ['moon','mars','iss']){
    assert.equal(returnAttitude({...landing,body,phase:'entry',h:3000}),null)
    assert.equal(landingAttitude({...landing,body,tilt:.13}).tilt,.13)
  }
  const fast=landingAttitude(landing)
  assert.ok(fast.tilt<-.1&&Math.abs(fast.tilt-fast.gimbal)<.04)
  assert.equal(landingAttitude({...landing,vy:-4}).tilt,0)
  assert.equal(landingAttitude({...landing,h:0,tilt:.16}).tilt,0)
})
