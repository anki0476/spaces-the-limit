// In WebStorm, Debug “Inspect landing reserve” and inspect the two frames.
// This uses the real 120 Hz Altitude Run integrator, without opening WebGL.
const assert=require('node:assert/strict')
const Flight=require('../physics.js')
const flight=Flight.make(1)
function reading(tick){
  const {fuel,cap,time,h}=flight
  const {cue,reserve,margin,peak}=Flight.altitudePlan(flight)
  return {tick,time,altitude:h,peak,fuel,reserve,margin,cue,
    fuelPct:Math.ceil(100*fuel/cap),reservePct:Math.ceil(100*reserve/cap)}
}

const cutTick=Math.round(Flight.altitudePlan(flight).burnLeft/Flight.DT)
for(let i=0;i<cutTick;i++)Flight.step(flight,true,0)
const atCut=reading(cutTick)
Flight.step(flight,true,0)
const oneTickLate=reading(cutTick+1)

const marginBefore=atCut.margin
const marginAfter=oneTickLate.margin
console.table([atCut,oneTickLate])
debugger
assert(marginBefore>=0 && marginAfter<0)
assert.equal(atCut.cue,'release')
assert.equal(oneTickLate.cue,'risk')
console.log('Reserve warning follows the actual margin, independently of display rounding.')
