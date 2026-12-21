const {test,before}=require('node:test')
const assert=require('node:assert/strict')
const flight=require('../physics.js')
let demonstration,precision,coaching,comparison
before(async()=>{
  ;({demonstration}=await import('../attract.js'))
  ;({precision,coaching,comparison}=await import('../debrief.js'))
})

test('booth preview follows one payload flight from ignition through booster recovery',()=>{
  const original=flight.make(1)
  const demo=demonstration(flight)
  assert.equal(demo(1).state.phase,'ascent')
  const split=demo(9).state
  assert.equal(split.phase,'separation')
  assert(split.separated&&split.h>=flight.KARMAN)
  assert(demo(12.9).state.separated)
  assert(demo(14).state.vy<0)
  assert.equal(demo(18).state.phase,'entry')
  assert(demo(22).state.h<640)
  assert.equal(demo(24).state.phase,'return')
  const landed=demo(34).state
  assert(landed.recovered&&landed.peak>100000&&landed.fuel>0)
  assert.equal(landed.phase,'recovered')
  assert.equal(landed.h,0)
  assert(Math.abs(landed.stageTime-3.4)<.001)
  let last=0
  for(let frame=0;frame<37*30;frame++){
    const {state}=demo(frame/30)
    assert(state.time>=last)
    assert.equal(state.body,'earth')
    last=state.time
  }
  assert.deepEqual(original,flight.make(1))
})
test('alignment is symmetric and measured against the current pad or port',()=>{
  assert.equal(precision(0,9),100)
  assert.equal(precision(-4.5,9),50)
  assert.equal(precision(.55,flight.planets.iss.limit),50)
  assert.equal(precision(10,9),0)
})
test('feedback distinguishes depleted reserve, missed first tap, delay and holding',()=>{
  const attempt={fuel:0,firstBrake:22,pulses:4}
  assert.match(coaching(attempt,46,true),/climb/)
  attempt.fuel=1
  assert.match(coaching(attempt,46,true),/22 m.*46 m/)
  attempt.firstBrake=null
  assert.match(coaching(attempt,46,false),/No brake/)
  attempt.firstBrake=46;attempt.pulses=1
  assert.match(coaching(attempt,46,false),/once/)
})
test('rank movements and personal gains compare with the best before the retry',()=>{
  const standing={previous:{score:102.3,rank:3},rank:1,improved:true}
  assert.deepEqual(comparison(152.4,standing),{delta:'+50.1 m over your best',rise:'#3 → '})
  assert.match(comparison(102.3,standing).delta,/tiebreak/)
  assert.deepEqual(comparison(99.3,{...standing,rank:3}),{delta:'3.0 m below your best',rise:''})
  assert.deepEqual(comparison(92,null),{delta:'',rise:''})
})
