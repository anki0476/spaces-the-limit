// The interstellar drive has its own capacitors. Only the race clock runs
// here. Rescue fuel, the local deadline and the escape jets are untouched.
const PURPLE=2.6, RECHARGE=.85
export const DOUBLE_TAP=.35
// Subtracting two browser timestamps in seconds can turn 350 ms into
// 350.0000000000001 ms. Allow only the precision loss of the two timestamps.
export function isDoubleTap(first,now){
  return now>=first&&now-first<=DOUBLE_TAP+2*Number.EPSILON*Math.max(1,now)
}
export const LOW=.18,HIGH=.32
export const inBand=h=>h.driveMeter>=LOW&&h.driveMeter<=HIGH
export function newDrive(){
  return {drivePhase:'idle',driveAge:0,driveSpeed:0,driveMeter:1,driveTapped:false,
    driveTapTime:0,driveMiss:'',driveShift:0,driveDuration:0,transitElapsed:0}
}
function phase(h,name){
  h.drivePhase=name
  h.driveAge=0
  h.driveTapped=false
  h.driveMeter=1
}
function miss(h,why){
  phase(h,'miss')
  h.driveMiss=why
  h.driveShift=h.driveSpeed
  h.driveMeter=0
}
// Read press edges directly so two short taps between rendered frames
// cannot collapse into one. The shift is judged on the second press.
export function drivePress(h,now){
  if((h.stage!=='homeDrive'&&(h.arrived||h.stage!=='ready'))||!['idle','purple'].includes(h.drivePhase))return
  if(!h.driveTapped||!isDoubleTap(h.driveTapTime,now)){
    h.driveTapTime=now
    h.driveTapped=true
    return
  }
  if(h.drivePhase==='idle'){
    phase(h,'purple')
    return
  }
  if(!inBand(h))return miss(h,h.driveMeter>HIGH?'Too early':'Too late')
  // A center shift transfers the most energy. Even at the edges the
  // second stage can reach jump speed, but needs a longer burn.
  const error=Math.abs(2*h.driveMeter-HIGH-LOW)/(HIGH-LOW)
  h.driveDuration=1.45+.45*error
  h.driveShift=h.driveSpeed
  phase(h,'red')
}
export function spool(h,dt){
  h.driveAge+=dt
  if(h.drivePhase==='purple'){
    h.driveMeter=Math.max(0,1-h.driveAge/PURPLE)
    h.driveSpeed=.74*(1-h.driveMeter)
    if(h.driveMeter===0)miss(h,'Boost expired')
  }else if(h.drivePhase==='miss'){
    h.driveMeter=Math.min(1,h.driveAge/RECHARGE)
    h.driveSpeed=h.driveShift*(1-h.driveMeter)
    if(h.driveMeter===1)phase(h,'idle')
  }else if(h.drivePhase==='red'){
    const t=Math.min(1,(h.driveAge+1e-9)/h.driveDuration)
    h.driveMeter=1-t
    h.driveSpeed=h.driveShift+(1-h.driveShift)*t*(.7+.3*t)
    if(h.driveSpeed>=1){
      h.stage=h.stage==='homeDrive'?'homeJump':'jump'
      h.stageTime=0
      h.burn=true
    }
  }
}

// The two passages use the same six seconds on the race clock. Compress
// only the middle of the nine-second camera path, inside the tunnel.
export function passageTick(h,dt,skip){
  h.transitElapsed=skip?6:Math.min(6,h.transitElapsed+dt)
  h.stageTime=h.transitElapsed
  const u=Math.max(0,Math.min(1,(h.stageTime-2.82)/1.28))
  h.jumpAge=h.stageTime+3*u*u*(3-2*u)
  h.burn=h.jumpAge<6.86
  if(h.jumpAge<9-1e-6)return false
  h.jumpAge=9
  h.burn=false
  return true
}
