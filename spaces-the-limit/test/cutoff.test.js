const test=require('node:test')
const assert=require('node:assert/strict')
const F=require('../physics.js')
const {DT,soloBrake:brake}=F
const steer=s=>s.phase==='ascent'?Math.sign(F.climbTarget(s.time+DT)-s.pitch):Math.abs(s.x+s.vx*.58)>1?-Math.sign(s.x+s.vx*.58):0
function climb(ticks){
  const s=F.make(1)
  for(let i=0;i<ticks;i++)F.step(s,true,steer(s))
  return s
}
function coast(s){
  while(s.phase==='ascent'||s.phase==='coast'||s.phase==='entry')F.step(s,false,steer(s))
  assert.equal(s.phase,'return')
}

test('5.62% at cutoff can land with zero fuel using only normal player inputs',()=>{
  const s=climb(1451)
  const plan=F.hudPlan(s)
  assert.equal(plan.limitPct,100*s.fuel/s.cap)
  assert.equal(plan.limitPct.toFixed(2),'5.62')
  assert(plan.showLimit&&!plan.cutoffLost&&plan.margin<0)
  coast(s)
  assert.equal(F.hudPlan(s).cutoffLost,false)
  for(let i=0;i<1000&&s.phase==='return';i++){
    F.step(s,[440,477,513,549].includes(i),steer(s))
    if(i===440){
      const braking=F.hudPlan(s)
      assert(100*s.fuel/s.cap<braking.limitPct)
      assert(!braking.cutoffLost&&!braking.showLimit)
    }
  }
  assert(s.success)
  assert.equal(s.score,566828.7)
  assert.equal((-s.vy).toFixed(3),'4.867')
  assert.equal(s.fuel,0)
  assert(!F.hudPlan(s).cutoffLost)
})

// Lower bound for downward speed at any possible contact after the first
// brake. Give every tick the weakest gravity and densest air in the entire
// manual descent. These velocity maps increase with incoming speed, even at
// the drag cap (the derivative check below covers the uncapped branch).
// Each powered tick uses full flow except the last, fractional tick.
// An idle tick cannot slow us below min(incoming speed, terminal speed).
// Thus we can omit ALL gaps, clamp the lower bound to terminal speed after
// every tick, and grant extra height by ignoring distance lost during gaps.
// Both endpoints bound the speed inside a tick because acceleration is held
// constant. Once this optimistic path reaches the pad, no real path can
// have any more powered ticks left before contact.
function speedFloor(s){
  const g=F.gravity('earth',180),terminal=Math.sqrt(g/brake.drag)
  const cost=brake.flow*DT
  let v=-s.vy,h=s.h,fuel=s.fuel,slowest=Math.min(v,terminal)
  while(h>0&&fuel>0){
    const power=Math.min(1,fuel/cost)
    const drag=Math.min(brake.maxDrag,(brake.drag+power*brake.vent)*v*v)
    const next=v+DT*(g-power*brake.thrust-drag)
    h-=DT*(v+next)/2
    v=Math.min(next,terminal)
    slowest=Math.min(slowest,v)
    fuel-=cost
  }
  return slowest
}

test('every later cutoff misses the speed limit even under optimistic braking',()=>{
  assert(2*DT*Math.sqrt((brake.drag+brake.vent)*brake.maxDrag)<1)
  assert.equal(F.planets.earth.safe,F.SAFE_Y)
  const flight=climb(1451)
  let attempts=0,releases=0,minimum=Infinity
  while(flight.phase==='ascent'){
    F.step(flight,true,steer(flight))
    const s={...flight}
    assert(F.hudPlan(s).cutoffLost)
    if(!releases)assert.equal((100*s.fuel/s.cap).toFixed(2),'5.51')
    coast(s)
    assert(s.h<=180&&s.vy<0)
    assert(F.hudPlan(s).cutoffLost)
    releases++
    // All 120 Hz choices of the first powered tick, including an immediate tap.
    while(s.phase==='return'){
      minimum=Math.min(minimum,speedFloor(s))
      attempts++
      F.step(s,false,0)
    }
    assert(-s.vy>F.SAFE_Y)
  }
  assert.equal(flight.fuel,0)
  assert.equal(releases,53)
  assert.equal(attempts,26056)
  assert(minimum>F.SAFE_Y+1e-6,'Recheck the cutoff limit. Speed bound '+minimum)
})
