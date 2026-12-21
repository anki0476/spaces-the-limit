// Render-only attitude in the local vertical frame. Heights are compressed
// in the scenery, so use flight metres for timing and scene units for the pivot.
const tau=2*Math.PI
function ramp(x,lo,hi){
  const u=Math.min(1,Math.max(0,(x-lo)/(hi-lo)))
  return u*u*(3-2*u)
}

// One powered turn followed by an opposing pulse to arrest the rotation.
// The signed jet strength is proportional to angular acceleration along
// the curve. Both angular speed and acceleration vanish at the endpoints.
function stroke(u){
  const phase=tau*Math.max(0,Math.min(1,u))
  return {turn:(phase-Math.sin(phase))/tau,torque:Math.sin(phase)}
}

export function returnAttitude(s){
  if(s.body!=='earth'||s.phase!=='entry'||s.h<=500||s.peak<=900)return null
  // Altitude falls roughly exponentially during accelerated descent. A
  // lower peak leaves less time to bank before the onboard camera takes over.
  const start=Math.max(2100,Math.min(16000,s.peak*.52))
  const u=Math.log(start/s.h)/Math.log(start/500)
  const scale=ramp(s.peak,900,4500)
  const bankTime=.68+1.35*ramp(s.peak,6000,100000)
  const bank=ramp(s.stageTime,0,bankTime)
  const swing=stroke(u/.55),trim=stroke((u-.55)/.45)
  // Nose initially upwind. The first correction carries it just past
  // vertical, then a smaller pair of burns brings it back to the pad axis.
  const lean=scale*bank*(.46+.135*ramp(s.h,16000,80000))
  const angle=lean*(1-1.24*swing.turn+.24*trim.turn)
  // The initial high-altitude bank also takes a push and a counter-pulse.
  const jet=scale*(.57*stroke(s.stageTime/bankTime).torque+bank*(-swing.torque+.43*trim.torque))
  const track=scale*bank*ramp(s.h,500,2200)*(1-ramp(s.h,start,3*start))
  return {angle,jet,track}
}

// Exhaust directions in the vehicle frame (+X to starboard). A tilt needs
// a couple, while translating the stack requires both jets on the same side.
// Keep the valve tail visible for a short tap, even between guidance cues.
export function steeringPulse(){
  let last=-Infinity,command=0,phase,previousTime=0
  return (s,attitude)=>{
    const active=s.body==='earth'&&['ascent','coast','entry','return'].includes(s.phase)
    if(!active||s.time<previousTime||s.phase!==phase)last=-Infinity
    phase=s.phase
    previousTime=s.time
    if(active&&s.rcs){last=s.time;command=s.rcs}
    const amount=1-ramp(s.time-last,.055,.195)
    const direction=amount>.01?command:0
    const turning=s.mission!==1&&s.phase==='ascent'
    const manual=direction*amount
    const trim=attitude?.jet??0
    // Combine pilot and automatic commands at each collar. A pair of
    // opposite commands cancels at the port instead of drawing crossed jets.
    const limit=n=>Math.max(-1,Math.min(1,n))
    return {upper:limit(trim-manual),lower:limit(-trim+(turning?manual:-manual)),direction}
  }
}

// The pad camera sees a short relight before the pilot takes over at 180 m.
// This envelope drives only the exhaust, sound and display. Air drag still
// determines the descent and the player's entire landing reserve stays intact.
export function padBurn(s){
  if(s.phase!=='entry'||s.body!=='earth'||s.peak<=1100||s.h>640||s.h<=180)return 0
  const ignition=ramp(s.h,420,555)
  const flare=ramp(s.h,218,297)*(1-ramp(s.h,297,390))
  return (.66+.34*ignition+.3*flare)*(.22+.78*(1-ramp(s.h,565,640)))*ramp(s.h,180,207)
}

// The four-bell core flies without its two outboard motors. Other layouts
// relight the centre and an opposed pair, including the circular decks.
export function padNozzle(engines,i){
  const [cx,cz]=engines[0]
  if(cx||cz)return i<4
  const [x,z]=engines[i],[dx,dz]=engines[1]
  return i<2||Math.hypot(x+dx,z+dz)<.001
}

// In the last few seconds the main engine only lights on the player's
// brake taps. As the taps bleed off speed, ease out of the crosswind lean
// and settle the feet level. The pad marker stays anchored to the bells.
export function landingAttitude(s){
  if(s.phase==='done')return {tilt:0}
  if(s.body!=='earth'||s.phase!=='return')return {tilt:s.tilt}
  const lean=.13*Math.tanh(s.wind*1.7)*ramp(s.peak,180,750)
    *(1-ramp(s.h,53,92))*ramp(-s.vy,5,39)
  const tilt=(s.tilt-lean)*ramp(s.h,0,9)
  return {tilt,gimbal:tilt*.8}
}
