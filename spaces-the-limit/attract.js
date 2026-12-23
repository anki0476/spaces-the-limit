// Film an isolated payload launch through booster recovery. The same
// production cameras follow the stage, satellite and booster as in play.
// No input, scoring, ghost, sound or spectator paths run for this flight.
import {DISC_ARM} from './horizon-physics.js'
const invitation=8,flightDuration=37,rescueDuration=15
const showcase={id:'00',name:'PINE RIDGE',country:''}
export function demonstration(sim){
  const s=sim.make(2),pad={...s},frames=[]
  const fps=30,steps=Math.round(1/(fps*sim.DT))
  let lastBrake=-Infinity
  // Save every other physics tick for smooth half-speed separation shots.
  for(let i=0;i<60*fps&&!s.recovered&&s.phase!=='done';i++){
    const climbing=s.phase==='ready'||s.phase==='ascent'
    const error=climbing?sim.pitchTarget(s.h)-s.pitch:-(s.x+.58*s.vx)
    const steer=Math.abs(error)>(climbing?.4:1)?Math.sign(error):0
    const brake=s.phase==='return'&&i-lastBrake>=fps/2&&s.h<=sim.zone(s)&&s.vy< -3.8
    if(brake)lastBrake=i
    for(let j=0;j<steps&&!s.recovered;j++){
      const detach=s.phase==='staging'&&s.stageTime+sim.DT>=sim.splitWindow.center
      sim.step(s,climbing||detach||brake,steer)
      if(j%2===1||s.recovered)frames.push({...s})
    }
  }
  if(!s.recovered)return null

  // Time the edit to actual altitude crossings. Cut from the satellite
  // deployment to the inbound booster, skipping the long ballistic coast.
  const first=test=>frames.find(test)?.time
  const split=first(f=>f.phase==='separation')
  const inbound=h=>first(f=>f.phase==='entry'&&f.h<=h)
  const chase=inbound(38500),clouds=inbound(10000),tracker=inbound(640)
  const onboard=first(f=>f.phase==='return')
  const approach=first(f=>f.phase==='return'&&f.h<=sim.zone(f)+15)
  const cuts=[
    // End of shot in reel seconds, start and end on the flight clock.
    [3.1,0,3.1,'Launch from Pine Ridge'],
    [8.2,3.1,split,'Climb above Earth'],
    [13.2,split,split+2.72,'Satellite separation'],
    [15.5,inbound(110000),chase,'Atmospheric reentry'],
    [17.05,chase,clouds,'Atmospheric reentry'],
    [20.5,clouds,tracker,'Through the clouds'],
    [22.9,tracker,onboard,'Engine relight'],
    [25.4,onboard,approach,'Onboard the booster'],
    [30.6,approach,s.time,'Brake for touchdown']
  ]
  if(cuts.some(([,a,b])=>!(a<b)))return null
  const landing=cuts.at(-1)[0]
  return time=>{
    if(time<0)return {label:'Sound suppression',state:pad,countdown:3+time}
    let start=0
    for(const [end,from,to,label] of cuts){
      if(time<end){
        const u=(time-start)/(end-start)
        const clock=from+u*(to-from)
        const index=Math.round(clock/(2*sim.DT))-1
        return {label,state:frames[Math.max(0,Math.min(frames.length-1,index))]}
      }
      start=end
    }
    // The landing dolly, hull marking and final crane shot share one clock.
    return {label:'Booster recovered',state:{...s,stageTime:time-landing}}
  }
}

// Drive a private copy of the rescue, including both nitro shifts. Record at
// the idle frame rate once, so a slow frame or resize can seek to any shot.
export function rescuePreview(api,dt){
  const h=api.create(),fps=30,steps=Math.round(1/(fps*dt))
  const frames=[],start={}
  let pressed=false
  for(let i=0;i<fps*90;i++){
    if(h.stage==='lost')return null
    start[h.stage]??=frames.length
    frames.push({...h})
    if(h.stage==='won'&&h.stageTime>=3.5)break
    const lead=h.target-h.x-.14*h.vx
    let steer=Math.abs(lead)>.063?Math.sign(lead):0
    let burn=h.stage==='approach'||h.stage==='escape'
    if(h.stage==='ready'||h.stage==='homeDrive'){
      const t=h.driveAge-(h.drivePhase==='purple'?1.70:0)
      const tap=h.drivePhase!=='red'&&((t>=.1&&t<.17)||(t>=.24&&t<.31))
      if(tap&&!pressed)api.drivePress(h,i/fps)
      pressed=tap
    }else if(h.stage==='earthLanding'){
      const cue=api.landingCue(h)
      steer=cue.steer
      burn=cue.urgent
    }else if(h.stage==='landing'){
      const drift=h.offset+.65*h.drift,v=-h.vy
      steer=Math.abs(drift)>1.25?-Math.sign(drift):0
      burn=v>3.1&&h.alt<=(v*v-5)/15.5+.16*v+.18
    }else if(h.stage==='deck'||h.stage==='escape'){
      const elapsed=h.time-h.deckTime
      burn=h.armed&&(elapsed<.067||elapsed>=.14)
      if(burn&&!pressed)api.escapePress(h,i/fps)
      pressed=burn
    }else if(h.stage==='plunge'){
      const t=h.stageTime-DISC_ARM
      burn=t>=.18&&t<.25||t>=.33&&t<.4
      if(burn&&!pressed)api.escapePress(h,i/fps)
      pressed=burn
    }
    for(let j=0;j<steps;j++)api.step(h,burn,steer,dt)
  }
  if(h.stage!=='won')return null
  const {jump,approach,landing,boarding,deck,escape,plunge,breakout,homeDrive,homeJump,earthEntry,earthLanding,won}=start
  // Keep the portal exit continuous, then cut on the debris pass, landing
  // flare, hatch closure and escape burn. Cut times are in reel seconds.
  const cuts=[
    [2.6,jump+fps,approach-2*fps,'Open the portal'],
    [5.2,approach-2*fps,approach+fps,'Vesper approach'],
    [7.2,approach+9*fps,approach+13*fps,'Through the debris'],
    [9.3,Math.max(landing,boarding-3*fps),boarding,'Land on Nix'],
    [11.7,boarding,deck,'Rescue Mira'],
    [12.15,escape,escape+fps,'Lift off'],
    [12.65,plunge+fps,breakout,'Vesper plunge'],
    [13.35,breakout,homeDrive,'Nitro escape'],
    [14.05,homeJump+2*fps,earthEntry,'Earthbound'],
    [14.5,earthLanding-fps,won,'Pine Ridge'],
    [rescueDuration,won+fps,frames.length-1,'Crew rescued']
  ]
  // The engine tracks camera drift by craft identity. Keep one object for
  // the whole flight, including when advancing between cuts.
  let craft,last=Infinity
  return time=>{
    if(time<last)craft={}
    last=time
    let previous=0
    for(const [end,a,b,label] of cuts){
      if(time<end){
        const u=(time-previous)/(end-previous)
        Object.assign(craft,frames[Math.round(a+(b-a)*u)])
        return {label,state:{mission:5,phase:'rescue',horizon:craft,preview:true}}
      }
      previous=end
    }
  }
}

export function attractMode(ship,renderer,scores,format,badge){
  const $=id=>document.getElementById(id)
  const app=$('app'),overlay=$('attract')
  const still=()=>Scene.graphics.reduced||!Scene.cinematics
  let idleSince=null,started=null,lastDraw=0,checkAt=0,reel,rescue,original,board,shown
  function fit(design){
    ship.fit(design)
    renderer.shadowMap.needsUpdate=true
    Scene.reset()
  }
  function leave(){
    idleSince=null
    if(started===null)return
    started=null
    shown=board=null
    overlay.hidden=true
    app.classList.remove('attracting','filming','onboard')
    $('camera').textContent=''
    fit(original)
    Scene.title(performance.now())
  }
  // Consume the wake action. A held key must never choose a rocket or launch.
  window.addEventListener('keydown',e=>{
    if(started===null||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat)leave()
  },true)
  overlay.onclick=leave
  function record(){
    board=scores.read()
    const {rows,target}=board
    // A legacy altitude can be higher than every identified pilot.
    const pilot=rows[0]?.score===target?rows[0]:null
    $('reelLabel').textContent=target?'Today’s record':'Opening target'
    $('reelHeight').textContent=target?format(target):'100 km'
    $('reelLeader').hidden=!pilot
    $('reelName').textContent=pilot?.name??''
    $('reelFlag').hidden=!pilot?.country
    badge($('reelFlag'),pilot?.country||'')
    shown=null
  }
  function update(ms,eligible){
    if(!eligible){leave();return false}
    const now=performance.now()
    idleSince??=now
    if(now-idleSince<30000)return false
    if(started===null){
      started=now
      original=ship.design
      lastDraw=now-50
      checkAt=now+1000
      record()
      overlay.hidden=false
      app.classList.add('attracting')
    }
    if(now>=checkAt){
      if(scores.read()!==board)record()
      checkAt=now+1000
    }
    const end=invitation+flightDuration
    const seconds=(now-started)/1000%(end+rescueDuration)
    // Use the last second before ignition for the deck close-up.
    const moving=seconds>=invitation-1&&!still()
    if(moving&&reel===undefined){
      reel=demonstration(Flight)
      rescue=rescuePreview(Scene.horizon,Flight.DT)
    }
    const demo=moving&&reel
    const deep=demo&&rescue&&seconds>=end
    const shot=deep?'rescue':demo?'flight':'pad'
    if(shown!==shot){
      shown=shot
      overlay.dataset.shot=demo?'flight':'pad'
      $('reelTag').textContent=deep?'Event Horizon':'Flight preview'
      if(deep){
        $('camera').textContent=''
        app.classList.remove('filming','onboard')
      }else{
        const leader=board.rows[0]
        const champion=leader&&leader.score===board.target
        fit(!demo&&champion?{id:leader.model,name:leader.name,country:leader.country}:showcase)
      }
      if(demo)Scene.prepareFlight(5,true)
    }else if(now-lastDraw<1000/30)return true
    if(demo){
      const {label,state,countdown}=deep?rescue(seconds-end):reel(seconds-invitation)
      if($('reelAction').textContent!==label)$('reelAction').textContent=label
      Scene.draw(state,Math.min(.1,(now-lastDraw)/1000),true,countdown)
    }else Scene.title(ms)
    lastDraw=now
    return true
  }
  // Resizing a WebGL canvas clears it. The first frame at the new dimensions
  // must repaint even if it arrives inside the 30 Hz idle frame cap.
  return {update,invalidate(){lastDraw=-Infinity}}
}
