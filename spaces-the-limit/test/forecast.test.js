const test=require('node:test')
const assert=require('node:assert/strict')
const Flight=require('../physics.js')
const {frames}=require('./forecast-profile.cjs')

test('HUD agrees with the complete forecast through short, nominal and over-budget flights',()=>{
  for(const seconds of [2,10.55,11.5]){
    for(const frame of frames(seconds)){
      const s=Object.freeze(frame)
      const full=Flight.altitudePlan(s)
      if(s.phase!=='return'){
        delete full.impact
        delete full.tapIn
        delete full.taps
      }
      assert.deepEqual(Flight.hudPlan(s),full)
    }
  }
  for(const mission of [2,3,4])assert.equal(Flight.hudPlan(Flight.make(mission)),null)
})

test('the first unsafe reserve tick still rounds to the same two percentages',()=>{
  const s=Flight.make(),cut=Math.round(Flight.hudPlan(s).burnLeft/Flight.DT)
  const {pilot}=require('./pilot.cjs')
  for(let i=0;i<cut;i++)Flight.step(s,true,pilot(s,i,0,12).dir)
  assert.equal(Flight.hudPlan(s).cue,'release')
  Flight.step(s,true,0)
  const {cue,margin,reserve}=Flight.hudPlan(s)
  assert.equal(cue,'risk')
  assert(margin<0)
  assert.equal(Math.ceil(100*s.fuel/s.cap),Math.ceil(100*reserve/s.cap))
})
