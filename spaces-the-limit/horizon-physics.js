// Nix is falling around Vesper. In its local frame we feel surface gravity
// plus a changing tidal pull. Distances and forces are compressed for play.
import {DOUBLE_TAP,isDoubleTap} from './jump-drive.js'
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const smooth=t=>t*t*(3-2*t)
const BELTS=[[.23,.44],[.48,-.45],[.72,.38]]
const GAP=.30, APPROACH=16, HEIGHT=72, CLEAR=500, LIFT=11.6
const THRUST=8.1, FLOW=3.85, SUPPORT=4.4, CONTACT=4, DRIFT=2.7
const ENTRY=5.4, BOARD=5.6
const BOOST=2, MULTIPLIER=1.8
// Only distinct presses count. Keep the first ignition alive while the
// pilot lifts their finger between taps on the pad.
export function escapePress(h,now){
  if(!h.crew||h.nitroUsed||!h.fuel||!(h.stage==='escape'||h.stage==='deck'&&h.armed))return
  if(h.stage==='deck')h.ignition=DOUBLE_TAP
  if(isDoubleTap(h.lastPress,now)){
    h.nitroUsed=true
    h.nitro=BOOST
  }
  h.lastPress=now
}
export const PANEL_TIMES=[1.18,2.11,3.04]
export const RESCUE_LIMIT=35, ESCAPE_LIMIT=20
export function deadline(h){
  return Math.max(0,h.crew?ESCAPE_LIMIT-(h.time-h.deckTime):RESCUE_LIMIT-h.time)
}

// A fresh piece of crust breaks away on each wave. Use local simulation
// time so pilot, scene, audio and checkpoint restores share the same surge.
export function surge(t){
  const phase=(t%4.5)/4.5
  return Math.pow(Math.sin(phase*Math.PI),6)
}

export function createHorizon(){
  return {stage:'ready',stageTime:0,time:0,earthTime:0,depth:0,progress:0,
    x:0,vx:0,target:0,tolerance:GAP,aligned:true,steer:0,burn:false,
    fuel:100,reason:'',flash:0,hits:0,speed:.36,belt:null,passed:0,
    reserve:escapeBudget(0,0),power:0,alt:0,vy:0,offset:0,drift:0,
    tide:0,pulse:0,landed:false,crew:false,armed:false,canCoast:false,approachFuel:0,
    padError:null,touchdown:null,deckFuel:0,siteTime:0,source:'',retry:'approach',
    entryTime:0,deckTime:0,capture:'',stress:0,ignition:0,lastPress:-Infinity,nitro:0,nitroUsed:false}
}

function enter(h,stage){
  h.stage=stage
  h.stageTime=h.progress=0
  h.belt=null
  h.burn=false
  h.power=h.steer=0
}
function fail(h,reason){
  h.reason=reason
  h.source=h.stage
  h.lossProgress=h.progress
  h.retry=h.crew&&h.deckFuel>=escapeBudget(0,0)+2?'deck':
    h.approachFuel>=escapeBudget(0,0)+12&&h.entryTime+ENTRY+8<RESCUE_LIMIT?'landing':'approach'
  enter(h,'lost')
}
function track(h,target,width){
  h.target=target
  h.tolerance=width
  h.aligned=Math.abs(h.x-target)<=width
}
function steerCraft(h,dt,tide){
  h.tide=tide
  h.vx+=(1.04*h.steer+tide-h.vx)*dt*3.5
  h.x=clamp(h.x+dt*h.vx,-1,1)
  if(Math.abs(h.x)===1)h.vx=0
  h.fuel-=.55*Math.abs(h.steer)*dt
}

function approach(h,burn,dt){
  // Tidal drift builds toward the ridge. Surges follow orbital position
  // so every player encounters the same pull through each debris gap.
  steerCraft(h,dt,.19+.26*h.progress+.24*h.stress+.08*Math.max(h.x,0)**2)
  h.burn=burn
  if(burn)h.fuel-=1.2*dt
  h.speed+=((burn?1:.44+.31*h.progress)-h.speed)*dt*1.3
  h.progress=clamp(h.progress+dt*h.speed/APPROACH)
  h.depth=.82*h.progress
  const next=BELTS[h.passed],last=BELTS[h.passed-1]
  const [from,a]=last||[0,0], [to,b]=next||[1,0]
  track(h,a+(b-a)*smooth(clamp((h.progress-from)/(to-from))),GAP)
  const index=last&&(from-h.progress)*APPROACH>-.6?h.passed-1:h.passed
  const field=BELTS[index]
  if(field){
    const distance=(field[0]-h.progress)*APPROACH
    h.belt={index:index+1,x:field[1],width:GAP,distance,eta:distance/h.speed}
  }else h.belt=null
  if(next&&h.progress>=to){
    h.passed++
    if(!h.aligned){
      h.hits++;h.flash=1;h.speed*=.32
      h.fuel-=6 // collision avoidance jets
    }
  }
  if(h.progress>=1){
    h.entryX=h.x
    h.entrySpeed=h.speed
    h.approachFuel=h.fuel
    h.entryTime=h.time
    h.entryEarth=h.earthTime
    enter(h,'entry')
  }
}

function touchdownRun(h){
  h.alt=HEIGHT
  h.vy=-4.5-2*h.entrySpeed
  h.offset=h.entryX*8
  h.x=h.offset/12
  h.vx=h.drift=h.progress=0
  h.depth=.95
  h.siteTime=0
  track(h,0,SUPPORT/12)
  enter(h,'landing')
}
function entry(h,burn){
  h.release=burn
  h.progress=clamp(h.stageTime/ENTRY)
  h.depth=.82+.13*smooth(h.progress)
  h.alt=HEIGHT+1400*(1-h.progress)**3
  h.vy=-4.5-2*h.entrySpeed-4200/ENTRY*(1-h.progress)**2
  if(h.progress>=1)touchdownRun(h)
}

// Save only the state at the checkpoint. A retry cannot refill the
// tank on the pad, or change the approach that set up the descent.
export function retryRescue(h,previous){
  if(!previous||previous.retry==='approach')return
  for(const k of ['entryX','entrySpeed','approachFuel','hits','passed','entryTime','entryEarth'])h[k]=previous[k]
  h.fuel=h.approachFuel
  h.time=h.entryTime
  h.earthTime=h.entryEarth
  if(previous.retry==='deck'){
    for(const k of ['deckFuel','padError','touchdown','offset','siteTime','deckTime','deckEarth'])h[k]=previous[k]
    h.time=h.deckTime
    h.earthTime=h.deckEarth
    h.fuel=h.deckFuel
    h.x=h.offset/12
    h.crew=h.landed=true
    h.depth=.95
    enter(h,'deck')
  }else{
    h.depth=.82;h.x=h.entryX
    enter(h,'entry')
  }
  h.stress=surge(h.time)
}

const WELL=1.75
const gravity=y=>2.65/(1+y/270)**2+WELL/(1+y/830)**2
// Potential still to climb. Integrate the same two gravity terms as the
// powered flight, so an empty tank won't erase a successful ballistic arc.
function energyToClear(y){
  const work=(g,r)=>g*r*(1/(1+y/r)-1/(1+CLEAR/r))
  return work(2.65,270)+work(WELL,830)
}
function coastInTime(h){
  let y=h.alt,v=h.vy
  if(v<=0||v*v/2<=energyToClear(y)+1)return false
  // Bound the prediction by the remaining window, including guidance lag.
  const budget=deadline(h)-.18
  for(let t=.05;t<=budget&&v>0;t+=.05){
    const a=gravity(y)
    y+=.05*(v-.025*a);v-=.05*a
    if(y>=CLEAR)return true
  }
  return false
}
// Predict a full, centered climb from the current state, including the
// passenger's mass. Leave a small margin for steering and pulse response.
function escapeBudget(y,v){
  let t=0
  for(;y<CLEAR&&t<30;t+=.2){
    const a=THRUST-gravity(y)
    y+=.2*v+.02*a
    v+=.2*a
  }
  return Math.min(100,FLOW*t+2)
}

function landing(h,burn,dt){
  h.siteTime+=dt
  // Positive is toward Vesper on the right of the pad. Tide accelerates
  // across the slope, and the main engine has to cancel the vertical fall.
  const t=h.siteTime
  h.tide=3.05+.9*Math.sin(1.14*t)+1.4*h.alt/HEIGHT+1.8*h.stress+.095*Math.max(0,h.offset)
  h.drift+=(h.tide+h.steer*9.5-1.06*h.drift)*dt
  h.offset+=dt*h.drift
  h.x=h.offset/12
  h.vx=h.drift/12
  track(h,0,SUPPORT/12)
  if(burn&&!h.burn)h.pulse=.17
  h.burn=burn
  h.power=Number(burn||h.pulse>0)
  h.pulse=Math.max(0,h.pulse-dt)
  h.fuel-=(h.power*4.45+.62*Math.abs(h.steer))*dt
  const a=LIFT*h.power-gravity(h.alt)
  h.alt+=dt*(h.vy+dt*a*.5)
  h.vy+=dt*a
  h.progress=clamp(1-h.alt/HEIGHT)
  if(Math.abs(h.offset)>18)return fail(h,'Swept off the ridge · Counter with the side jets')
  if(h.alt>105)return fail(h,'Climbed out of reach · Use shorter bursts')
  if(h.alt>0)return
  h.alt=0
  if(!h.aligned)return fail(h,'Missed the pad · Steer toward the beacon')
  if(-h.vy>CONTACT)return fail(h,'Hard landing · Brake earlier')
  if(Math.abs(h.drift)>DRIFT)return fail(h,'Too much drift · Ease off the side jets')
  h.padError=Math.abs(h.offset)
  h.touchdown=-h.vy
  h.deckFuel=h.fuel
  h.landed=true
  h.vy=h.vx=h.drift=h.tide=0
  enter(h,'boarding')
}

function escape(h,burn,dt){
  const t=h.progress
  const boost=h.nitro>0
  burn=burn||boost||h.ignition>0
  h.ignition=Math.max(0,h.ignition-dt)
  h.nitro=Math.max(0,h.nitro-dt)
  if(h.nitro<1e-8)h.nitro=0
  if(h.fuel<=0){burn=false;h.steer=0}
  steerCraft(h,dt,(.52+.24*h.stress+.08*Math.sin(11*t))*(1-t))
  const target=h.offset/12*(1-smooth(clamp(t*5)))+.46*Math.sin(3*Math.PI*t)
  track(h,target,.27+.04*t)
  const miss=clamp((Math.abs(h.x-target)-h.tolerance)/.4)
  h.burn=burn
  h.power=Number(burn)
  const throttle=burn?Math.min(boost?MULTIPLIER:1,Math.max(0,h.fuel)/(FLOW*dt)):0
  h.fuel-=FLOW*dt*throttle
  const a=THRUST*throttle*(1-.91*miss)-gravity(h.alt)
  h.alt+=dt*(h.vy+dt*a*.5)
  h.vy+=dt*a
  h.progress=clamp(h.alt/CLEAR)
  h.depth=.95*(1-h.progress)
  h.canCoast=coastInTime(h)
  h.reserve=h.canCoast?0:escapeBudget(h.alt,h.vy)
  if(h.alt<0){h.alt=0;return fail(h,h.fuel<=0?'Tank empty · Coast more on approach':'Fell back to Nix · Hold thrust and steer')}
  if(h.alt>=CLEAR&&h.crew){
    enter(h,'won')
    h.progress=1
    h.reserve=0
  }
}

// The braking envelope is guidance only. No control is applied for the pilot.
export function landingCue(h){
  const v=-h.vy
  const brakeAt=Math.max(0,(v*v-2.2**2)/(2*(LIFT-gravity(0))))
  const lag=v*.42+.55
  const lead=h.offset+.66*h.drift
  return {brakeAt,urgent:v>3.3&&h.alt<=brakeAt+lag,
    steer:Math.abs(lead)>1.25?-Math.sign(lead):0,limit:CONTACT}
}

export function stepHorizon(h,burn,steer,dt=1/120){
  if(h.stage==='ready'){
    if(!burn)return
    enter(h,'approach')
  }
  h.stageTime+=dt
  if(h.stage==='won'||h.stage==='lost')return
  h.time+=dt
  h.stress=surge(h.time)
  h.earthTime+=dt*(1+.18*h.depth**2/(1.001-h.depth)**1.7)
  h.flash=Math.max(0,h.flash-1.6*dt)
  h.steer=h.stage==='approach'||h.stage==='landing'||h.stage==='escape'?clamp(steer,-1,1):0
  if(h.stage==='approach')approach(h,burn,dt)
  else if(h.stage==='entry')entry(h,burn)
  else if(h.stage==='landing')landing(h,burn,dt)
  else if(h.stage==='boarding'){
    h.progress=clamp(h.stageTime/BOARD)
    if(h.progress>=1){
      h.crew=true;h.armed=!burn
      h.deckTime=h.time;h.deckEarth=h.earthTime
      enter(h,'deck')
    }
  }else if(h.stage==='deck'){
    if(!burn)h.armed=true
    if(h.armed&&burn){enter(h,'escape');escape(h,true,dt)}
  }else if(h.stage==='escape')escape(h,burn,dt)
  h.fuel=Math.max(0,h.fuel)
  if(!h.fuel||h.stage!=='escape')h.nitro=0
  // Touchdown or clearance on the last tick counts. The hatch interlock
  // takes a fixed duration and never spends either pilot's control window.
  if(h.stage!=='lost'&&h.stage!=='won'&&(!h.landed||h.crew)&&deadline(h)<1e-8){
    h.capture=h.crew?'crew':'mira'
    return fail(h,h.crew?'Vesper captured the lander · Lift off sooner':'Mira was swept away · Reach the pad sooner')
  }
  if(h.fuel<=0&&h.stage!=='lost'&&h.stage!=='won'){
    h.burn=false
    h.power=h.steer=0
    if(h.stage==='escape'&&h.vy>0&&h.vy*h.vy/2>=energyToClear(h.alt))return
    fail(h,'Tank empty · Coast more on approach')
  }
}
