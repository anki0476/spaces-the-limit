// Profile a complete escape with the actual 30 Hz pilot and 120 Hz physics.
const assert=require('node:assert/strict')
const {createHorizon,stepHorizon,escapePress}=require('../horizon-physics.js')
const {horizonPilot}=require('./horizon.test.js')
const deck=createHorizon()
function advance(h,goal){
  let ticks=0,pressed=false
  while(h.stage!==goal&&ticks<10000){
    const {burn,dir}=horizonPilot(h)
    if(burn&&!pressed)escapePress(h,h.time)
    pressed=burn
    for(let i=0;i<4&&h.stage!==goal;i++){
      stepHorizon(h,burn,dir)
      ticks++
    }
  }
  assert.equal(h.stage,goal)
  return ticks
}
advance(deck,'deck')
const samples=[]
let ticks
for(let pass=0;pass<12;pass++){
  const start=process.hrtime.bigint()
  for(let i=0;i<100;i++)ticks=advance({...deck},'won')
  if(pass>=3)samples.push(Number(process.hrtime.bigint()-start)/1e8)
}
samples.sort((a,b)=>a-b)
console.log(ticks,'ticks per escape, median ms',samples[4].toFixed(3),'range',samples[0].toFixed(3),samples[8].toFixed(3))
