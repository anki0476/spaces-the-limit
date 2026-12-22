const test=require('node:test'),assert=require('node:assert/strict')
const Flight=require('../physics.js')
const {pilot}=require('./pilot.cjs')
const {make,step,DT,gravity,wind,checkpoint,altitudePlan,routeInfo}=Flight
function advance(s,until,control=()=>[false,0]){
 for(let i=0;i<12000;i++){
  if(until(s))return
  step(s,...control(s))
 }
 throw Error('Flight timeout '+s.phase)
}
function fly(m,seconds,s=make(m)){
 let last=-60
 const stages=[]
 for(let k=0;k<3100;k++){
  if(stages.at(-1)!==s.phase)stages.push(s.phase)
  if(s.phase==='done')return {s,stages}
  const {burn,dir}=pilot(s,k,last,seconds)
  if(burn)last=k
  for(let j=0;j<4;j++){
    step(s,burn,dir)
    assert.ok(s.fuel>=0&&s.fuel<=s.cap&&s.h>=0&&Number.isFinite(s.vy))
  }
 }
 throw Error('Mission timeout '+s.phase)
}
test('ready stays inert without thrust',()=>{
 const s=make();step(s,false,1);assert.deepEqual(s,make())
})
for(const [mission,body] of [[1,'earth'],[2,'mars'],[3,'iss'],[4,'moon']]){
 test(body+' checks pad position and lateral speed at first contact',()=>{
  const {limit,drift}=Flight.planets[body]
  // Contact ~1 ms into an 8.33 ms step. The vehicle crosses the edge
  // ~4 ms into the step, after it has already touched the surface.
  for(const sign of [-1,1]){
   for(const outward of [-1,1]){
    const s={...make(mission),body,phase:'return',peak:220,h:.00025,vy:-.25,
     x:sign*(limit-outward*.001),vx:sign*outward*.25}
    step(s,false,0)
    assert.equal(s.success,outward===1,JSON.stringify(s))
    assert.ok(Math.abs(Math.abs(s.x)-(limit-outward*.00075))<.00005)
   }
   const margin={earth:.05,mars:.02,moon:.01,iss:.004}[body]
   const s={...make(mission),body,phase:'return',peak:220,h:.00025,vy:-.25,
    x:0,vx:sign*(drift-margin)}
   step(s,false,sign)
   assert.equal(s.success,true)
   assert.ok(Math.abs(s.vx)<drift)
  }
 })
}
test('altitude and wind increase with burn duration',()=>{
 const low=fly(1,2.6).s,high=fly(1,4.5).s
 assert.ok(low.success&&high.success)
 assert.ok(low.peak<high.peak&&low.peakSpeed<high.peakSpeed&&wind(low.peak)<wind(high.peak))
 assert.equal(high.score,Math.floor(high.peak*10)/10)
})
test('a full Altitude Run coasts into space without staging and returns at 1x',()=>{
 const s=make()
 const {burnLeft,cutPeak}=altitudePlan(s)
 for(let i=0;i<Math.round(burnLeft/DT);i++)step(s,true,0)
 const fuel=s.fuel,cutoff=s.h
 assert.ok(cutoff>50000&&s.warp>1)
 assert.ok(cutPeak>Flight.KARMAN&&cutPeak>cutoff)
 const forecast=altitudePlan(s)
 advance(s,s=>s.phase==='entry')
 assert.equal(s.separated,false)
 assert.ok(s.h>Flight.KARMAN&&Math.abs(s.h-forecast.peak)<1)
 assert.equal(s.power,0)
 advance(s,s=>s.phase==='return')
 assert.ok(s.h>179&&s.h<=180&&s.vy<0)
 assert.equal(s.warp,1)
 assert.equal(s.pulses,0)
 assert.equal(s.fuel,fuel)
 advance(s,s=>s.phase==='done')
 assert.ok(Math.abs(forecast.impact+s.vy)<.01)
 assert.equal(s.success,false);assert.equal(s.score,0)
})
test('the last second of powered ascent changes the score and fuel margin',()=>{
 const early=fly(1,9).s,late=fly(1,10).s
 assert.ok(early.success&&late.success)
 assert.ok(early.score<Flight.KARMAN&&late.score>Flight.KARMAN)
 assert.ok(late.score>early.score&&late.fuel<early.fuel&&late.peakSpeed>early.peakSpeed)
 assert.ok(late.score===Math.floor(late.peak*10)/10)
})
test('a higher safe peak always scores higher',()=>{
 const altitudes=[1.5,2.5,3.5,4.5,5].map(t=>fly(1,t).s.score)
 assert.ok(altitudes.every((h,i)=>h>(altitudes[i-1]||0)))
})
test('holding through depletion cannot set an altitude record',()=>{
 const {s}=fly(1,Infinity)
 assert.equal(s.fuel,0);assert.equal(s.score,0);assert.equal(s.success,false)
})
test('the fuel guide predicts a coast and unbraked impact without changing the flight',()=>{
 const s=make()
 advance(s,s=>s.time>=2.5,()=>[true,0])
 const early=altitudePlan(s)
 advance(s,s=>s.time>=4,()=>[true,0])
 const saved={...s},plan=altitudePlan(s)
 assert.deepEqual(s,saved)
 assert.equal(plan.cue,'climb')
 assert.ok(plan.peak>early.peak&&plan.reserve>early.reserve&&plan.margin<early.margin)
 assert.ok(plan.zone>early.zone&&plan.burnLeft<early.burnLeft)
 advance(s,s=>s.phase==='done')
 assert.ok(Math.abs(plan.peak-s.peak)<.01)
 assert.ok(Math.abs(plan.impact+s.vy)<.01)
 assert.equal(s.pulses,0);assert.equal(s.success,false)
})
test('Altitude Run side jets never affect climb height or fuel',()=>{
 const straight=make(),steered=make()
 for(let i=0;i<1451;i++){
   step(straight,true,0)
   step(steered,true,i%240<120?1:-1)
   assert.equal(steered.fuel,straight.fuel)
   assert.equal(steered.h,straight.h)
 }
 assert.notEqual(steered.x,straight.x)
 assert.equal(steered.pitch,0)
 assert.equal(altitudePlan(steered).peak,altitudePlan(straight).peak)
})
test('the release cue precedes the reserve boundary and does not stop the engine',()=>{
 const s=make(),{burnLeft,cutPeak}=altitudePlan(s)
 const cutTick=Math.round(burnLeft/DT)
 for(let i=0;i<cutTick;i++)step(s,true,0)
 const cut=altitudePlan(s)
 assert.equal(cut.cue,'release');assert.ok(cut.margin>=0)
 assert.ok(Math.abs(cut.peak-cutPeak)<.01)
 const fuel=s.fuel
 for(let i=0;i<12;i++)step(s,true,0)
 const late=altitudePlan(s)
 assert.equal(late.cue,'risk');assert.ok(late.margin<0)
 assert.ok(s.fuel<fuel&&s.vy>0&&late.peak>cutPeak)
})
test('single tap is one 300 ms pulse even when held',()=>{
 const s={...make(),h:42,peak:220,phase:'return',vy:-18}
 for(let i=0;i<120;i++)step(s,true,0)
 assert.equal(s.pulses,1);assert.equal(s.power,0)
 step(s,false,0);step(s,true,0);assert.equal(s.pulses,2)
})
test('a tap completed between frames is sensed once',()=>{
 const s={...make(),h:14,phase:'return'}
 step(s,false,0,true);step(s,false,0)
 assert.equal(s.pulses,1);assert.equal(s.burst,34)
})
test('no negative fuel or artificial hover at depletion',()=>{
 const s={...make(),h:9,phase:'return',fuel:.0001}
 step(s,true,0)
 assert.equal(s.fuel,0);assert.ok(s.vy<0)
})
test('gravity weakens aloft and is different on each world',()=>{
 assert.ok(gravity('earth',0)>gravity('earth',100000))
 assert.equal(gravity('moon',0),1.62);assert.equal(gravity('mars',0),3.71)
 assert.equal(wind(45,'moon'),0)
})
test('lunar coast agrees with free fall and retains sideways momentum',()=>{
 const s={...make(4),phase:'return',body:'moon',h:50,vx:-1}
 for(let i=0;i<120;i++)step(s,false,0)
 assert.ok(Math.abs(s.h-(50-1.62/2))<.0001)
 assert.equal(s.vx,-1);assert.ok(Math.abs(s.x+1)<1e-9)
})
test('no early separation when ascent is cut short',()=>{
 const s=make(2);step(s,true,0);advance(s,s=>s.phase==='done')
 assert.equal(s.separated,false);assert.equal(s.result,'Missed separation')
})
function poweredTurn(s){return [true,pilot(s,0,0).dir]}
test('holding thrust straight up reaches space but misses orbit',()=>{
 const s=make(2)
 advance(s,s=>s.phase==='done',()=>[true,0])
 assert.equal(s.result,'Missed orbit');assert.equal(s.separated,false)
 assert.equal(s.pitch,0);assert.equal(s.orbitalSpeed,0)
})
test('steering through the ascent arms the latch at 100 km with tangential speed',()=>{
 const s=make(3);advance(s,s=>s.phase==='staging',poweredTurn)
 assert.equal(s.separated,false)
 assert.ok(s.h>=Flight.KARMAN&&s.h<Flight.KARMAN+60)
 advance(s,s=>s.separated,s=>[s.stageTime+Flight.DT>=Flight.splitWindow.center,0])
 assert.equal(s.phase,'separation')
 assert.equal(s.split.label,'Clean separation')
 assert.ok(s.orbitalSpeed>=900&&Math.abs(s.releasePitch-Flight.pitchTarget(s.h))<1)
 assert.equal(s.power,0);assert.ok(s.fuel>0)
 const fuel=s.fuel
 advance(s,s=>s.phase==='entry')
 assert.ok(s.vy<=0&&s.peak>s.releaseHeight)
 advance(s,s=>s.phase==='return')
 assert.ok(s.h<=180&&s.vy<0&&s.peakSpeed>Math.abs(s.vy))
 assert.equal(s.warp,1);assert.equal(s.fuel,fuel)
})
test('the entire stack keeps its momentum through cutoff, the latch window and release',()=>{
 for(const mission of [2,3,4,5]){
  const s=make(mission)
  advance(s,s=>s.phase==='staging',poweredTurn)
  const {time,h,orbitalSpeed,fuel}=s
  assert.equal(s.cutoffHeight,h)
  assert.equal(s.cutoffTime,time)
  for(let i=0;i<4/DT;i++){
   const {h:height,vy}=s
   step(s,false,0)
   assert.ok(s.h>height&&s.vy>0&&s.vy<vy)
   assert.ok(Math.abs((s.h-height)/DT-(vy+s.vy)/2)<1e-6)
   assert.equal(s.orbitalSpeed,orbitalSpeed)
   assert.equal(s.fuel,fuel)
  }
  assert.equal(s.phase,'separation')
  assert.ok(s.split.backup&&s.releaseHeight>h&&s.h>s.releaseHeight)
  assert.equal(s.cutoffTime,time)
 }
})
test('releasing ascent thrust arms separation, only a fresh press or timeout detaches',()=>{
 const s=make(2)
 advance(s,s=>s.phase==='staging',poweredTurn)
 const fuel=s.fuel
 advance(s,s=>s.stageTime>.42,()=>[true,0])
 step(s,false,0)
 assert.equal(s.phase,'staging')
 assert.equal(s.separated,false)
 advance(s,s=>s.stageTime>=1.58)
 const buffered={...s},missed={...s}
 step(s,true,0)
 step(buffered,false,0,true)
 assert.equal(s.split.label,'Clean separation')
 assert.deepEqual(buffered.split,s.split)
 advance(missed,s=>s.separated)
 assert.ok(missed.split.backup)
 assert.equal(s.fuel,fuel)
})
test('letting go just before 100 km cannot detach the payload at cutoff',()=>{
 const s=make(3)
 advance(s,s=>s.phase==='ascent'&&s.h>98000,poweredTurn)
 advance(s,s=>s.phase==='staging'||s.phase==='done'||s.separated)
 assert.equal(s.phase,'staging')
 assert.ok(!s.wasDown&&!s.separated)
 step(s,true,0)
 assert.equal(s.split.label,'Early separation')
})
test('the booster has to land to release the second mission stage',()=>{
 const s=make(3);advance(s,s=>s.phase==='done',poweredTurn)
 assert.ok(s.separated);assert.equal(s.result,'Hard landing')
 assert.equal(s.recovered,false);assert.equal(s.body,'earth');assert.equal(s.score,0)
})
test('after handoff the payload waits for the player to start its engines',()=>{
 const s={...make(2),phase:'recovered',recovered:true}
 step(s,true,0);assert.equal(s.phase,'handoff')
 advance(s,s=>s.phase==='injection')
 for(let i=0;i<120;i++)step(s,false,0)
 assert.equal(s.phase,'injection');assert.equal(s.progress,0);assert.equal(s.speed,0)
 step(s,true,0)
 assert.equal(s.phase,'transfer');assert.ok(s.speed>0&&s.progress>0)
})
test('transfer thrust accelerates, coasting retains speed, and an unsteered craft misses a gate',()=>{
 const s=checkpoint({...make(2),peak:200000})
 for(let i=0;i<120;i++)step(s,true,0)
 const {speed,fuel,progress}=s
 assert.ok(speed>0&&speed<Flight.VMAX&&fuel<s.cap)
 for(let i=0;i<120;i++)step(s,false,0)
 assert.equal(s.speed,speed);assert.equal(s.fuel,fuel)
 assert.ok(Math.abs(s.progress-progress-speed)<1e-8)
 advance(s,s=>s.phase==='done',()=>[true,0])
 assert.equal(s.speed,Flight.VMAX);assert.equal(s.side,0);assert.equal(s.result,'Missed gate')
 const retry=checkpoint(s)
 assert.equal(retry.phase,'injection');assert.equal(retry.progress,0)
 assert.equal(retry.time,s.time)
 assert.ok(retry.recovered&&fly(2,undefined,retry).s.success)
})
function finalLeg(){
 const s=checkpoint({...make(3),peak:200000})
 advance(s,s=>routeInfo(s).final,poweredTurn)
 return s
}
test('holding through the last gate never triggers an automatic capture burn',()=>{
 const s=finalLeg()
 assert.equal(s.canBrake,false);assert.ok(routeInfo(s).brakeIn>0)
 advance(s,s=>s.phase==='done',poweredTurn)
 assert.equal(s.result,'Too fast to capture');assert.equal(s.speed,Flight.VMAX)
 assert.equal(s.arrived,false)
})
test('an aligned retrograde burn reduces speed and consumes fuel',()=>{
 const s=finalLeg(),{speed,fuel}=s
 step(s,false,0);assert.ok(s.canBrake)
 step(s,true,0)
 assert.ok(s.speed<speed&&s.fuel<fuel)
 advance(s,s=>s.speed===0,()=>[true,0])
 const stoppedAt=s.progress
 assert.ok(routeInfo(s).left>0)
 step(s,false,0)
 for(let i=0;i<10;i++)step(s,true,0)
 assert.ok(s.speed>0&&s.progress>stoppedAt)
})
test('safe closing speed still requires alignment with the destination',()=>{
 const s=finalLeg(),{track,width}=routeInfo(s)
 s.side=width+1;s.speed=track.limit*.8
 advance(s,s=>s.phase==='done')
 assert.equal(s.result,'Missed approach')
})
test('a stationary payload without fuel cannot continue the transfer',()=>{
 const s=checkpoint(make(4))
 s.fuel=0
 step(s,true,0)
 assert.equal(s.phase,'done');assert.equal(s.result,'Transfer fuel spent')
})
for(const [mission,label] of ['','Touchdown','Rover delivered','Crew docked','Lunar touchdown'].entries()){
 if(!mission)continue
 test('complete mission '+mission+' using just steering and thrust',()=>{
  const {s,stages}=fly(mission)
  assert.equal(s.result,label);assert.ok(s.success)
  assert.equal(s.recovered,mission!==1);assert.equal(s.separated,mission!==1)
  if(mission>1){
   assert.deepEqual(stages,['ready','ascent','staging','separation','coast','entry','return','recovered',
     'handoff','injection','transfer','approach','return','done'])
   const {track,final}=routeInfo(s)
   assert.ok(final&&s.arrived&&s.speed>0&&s.speed<=track.limit)
   assert.ok(s.recoverySpeed<=Flight.planets.earth.safe)
   assert.ok(Math.abs(s.vy)<=Flight.planets[s.body].safe)
  }
  const frozen={...s};step(s,true,1);assert.deepEqual(s,frozen)
 })
}
for(const mission of [2,3,4])test('checkpoint retries keep total mission time for '+Flight.names[mission],()=>{
 let s=checkpoint(fly(mission).s)
 const {x,vy}=s
 for(let i=0;i<2;i++){
  const start=s.time
  advance(s,s=>s.phase==='done')
  assert.equal(s.success,false)
  assert.ok(s.time>start)
  const retry=checkpoint(s)
  assert.equal(retry.phase,'return')
  assert.equal(retry.x,x);assert.equal(retry.vy,vy)
  assert.equal(retry.time,s.time)
  s=retry
 }
 const start=s.time
 const result=fly(mission,undefined,s).s
 assert.ok(result.success&&result.time>start)
 assert.equal(make(mission).time,0)
})
for(const [x,vx,vy,msg] of [[10,0,-1,'Off target'],[0,5,-1,'Too much drift'],[0,0,-5.1,'Hard landing']]){
 test('reject '+msg,()=>{
  const s={...make(),phase:'return',x,vx,vy,peak:216,h:.001}
  step(s,false,0);assert.equal(s.result,msg);assert.equal(s.score,0)
 })
}
test('a fast impact on the docking ring fails the mission',()=>{
 const s={...make(3),phase:'return',body:'iss',vy:-.58,h:.002}
 step(s,false,0);assert.equal(s.result,'Approach too fast')
})
test('a capsule that has braked to a stop can thrust forward',()=>{
 const s={...make(3),body:'iss',phase:'return',h:2}
 step(s,true,0);assert.ok(s.vy<0)
})

test('the predicted height at cutoff stays valid through coast even if Space repeats',()=>{
 const s=make()
 advance(s,s=>s.time>=4,()=>[true,0])
 const plan=altitudePlan(s)
 step(s,false,0)
 const saved=s.fuel
 advance(s,s=>s.phase==='return',()=>[true,0])
 assert.equal(s.fuel,saved)
 assert.ok(Math.abs(plan.peak-s.peak)<.01)
})
test('following the displayed cues with delayed inputs allows a soft landing',()=>{
 for(const lag of [2,4,6,8]){
  const s=make(),controls=Array.from({length:lag},()=>[false,0])
  // Sample the display at 30 Hz, with a fixed delay for the pilot.
  for(let i=0;i<1200&&s.phase!=='done';i++){
   const {cue}=altitudePlan(s)
   controls.push([cue==='climb'||cue==='tap',Flight.padCorrection(s)])
   const action=controls.shift()
   for(let j=0;j<4;j++)step(s,...action)
  }
  assert.ok(s.success,'Failed with '+lag+' frames of lag')
  assert.ok(s.score>Flight.KARMAN&&s.pulses>1&&s.fuel>0)
 }
})
test('a missed ring restores a fresh transfer with booster recovery preserved',()=>{
 const next=checkpoint({...make(2),peak:354120,recoverySpeed:2.6})
 advance(next,s=>s.phase==='done',()=>[true,0])
 assert.equal(next.result,'Missed gate')
 const saved=checkpoint(next)
 assert.equal(saved.phase,'injection')
 assert.equal(saved.recoverySpeed,2.6)
 assert.equal(saved.body,'mars')
 assert.equal(saved.peak,354120)
 assert.equal(saved.fuel,saved.cap)
 assert.ok(saved.progress===0&&saved.side===0&&saved.speed===0)
 assert.ok(fly(2,undefined,saved).s.success)
})

for(const [mission,body,start,end] of [[2,'mars',80000,78],[4,'moon',40000,64]]){
 test(body+' entry continuously descends to the landing profile and preserves steering',()=>{
  const s=checkpoint({...make(mission),peak:300000})
  advance(s,s=>s.phase==='approach',s=>{const {burn,dir}=pilot(s,0,0);return [burn,dir]})
  const passive={...s},time=s.time
  assert.equal(s.body,body);assert.ok(Math.abs(s.h-start)<1e-7)
  while(s.phase==='approach'){
   const h=s.h
   step(s,false,Flight.entryCorrection(s))
   step(passive,false,0)
   assert.ok(s.h<h&&s.vy<0&&s.warp>=1)
   assert.equal(passive.h,s.h)
  }
  assert.equal(s.phase,'return')
  assert.ok(Math.abs(s.time-time-Flight.entryDuration(s))<2*DT)
  assert.equal(s.h,end)
  assert.equal(s.warp,1)
  assert.ok(Math.abs(s.vy-s.terminal.vy)<.001)
  assert.ok(Math.abs(s.x)<1.55&&Math.abs(passive.x)>7)
  assert.equal(s.pulses,0);assert.equal(s.fuel,s.cap)
  // Losing the landing preserves the line chosen in the flyover.
  const atPad={...s}
  advance(s,s=>s.phase==='done')
  assert.equal(s.success,false)
  const retry=checkpoint(s)
  for(const key of ['h','vy','x','vx'])assert.equal(retry[key],atPad[key])
 })
}
