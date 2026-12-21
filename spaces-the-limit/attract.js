// Film an isolated payload launch through booster recovery. The same
// production cameras follow the stage, satellite and booster as in play.
// No input, scoring, ghost, sound or spectator paths run for this flight.
const invitation=8,flightDuration=37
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

export function attractMode(ship,renderer,scores,format,badge){
  const $=id=>document.getElementById(id)
  const app=$('app'),overlay=$('attract'),reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const still=()=>reduced.matches||!Scene.cinematics
  let idleSince=null,started=null,lastDraw=0,checkAt=0,reel,original,board,shown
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
    const seconds=(now-started)/1000%(invitation+flightDuration)
    // Use the last second before ignition for the deck close-up.
    const moving=seconds>=invitation-1&&!still()
    if(moving&&reel===undefined)reel=demonstration(Flight)
    const demo=moving&&reel
    const shot=demo?'flight':'pad'
    if(shown!==shot){
      shown=shot
      overlay.dataset.shot=shot
      const leader=board.rows[0]
      const champion=leader&&leader.score===board.target
      fit(!demo&&champion?{id:leader.model,name:leader.name,country:leader.country}:showcase)
    }else if(now-lastDraw<1000/30)return true
    if(demo){
      const {label,state,countdown}=reel(seconds-invitation)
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
