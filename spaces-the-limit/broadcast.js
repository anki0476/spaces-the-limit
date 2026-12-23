export const channelName='spaces-the-limit.booth.live.v1'

// Keep the live feed transient. Only send ghost telemetry, never the input tape.
export function broadcast(getPilot,getScores,getChallenge){
  if(!window.BroadcastChannel)return ()=>{}
  const channel=new BroadcastChannel(channelName)
  let state,previous,next=0,previousBoard
  function send(force=false){
    if(!state)return
    const {s,paused,count,plan}=state
    const pilot=getPilot()
    const stage=paused?'paused':count?'countdown':s.phase
    const showLimit=!!plan?.showLimit&&!paused
    const cutoffLost=!!(showLimit&&plan.cutoffLost)
    const drive=s.horizon?.stage==='homeDrive'||s.horizon?.stage==='ready'&&!s.horizon.arrived?s.horizon.drivePhase:null
    const now=performance.now()
    // Compare the last transmission directly. Most frames need no packet.
    if(!force&&previous&&now<next&&previous.pilot===pilot&&previous.stage===stage&&
       previous.rescue===s.horizon?.stage&&previous.drive===drive&&previous.mission===s.mission&&
       previous.showLimit===showLimit&&previous.cutoffLost===cutoffLost)return
    previous={pilot,stage,rescue:s.horizon?.stage,drive,mission:s.mission,showLimit,cutoffLost}
    next=now+(['ready','paused','done'].includes(stage)?1000:100)
    const board=getScores(s.mission)
    const packet={pilot,stage,mission:s.mission,success:s.success,result:s.result,challenge:getChallenge(),ghost:state.ghost,
      release:s.split?.label,
      rescue:s.horizon?.stage,drive,jumpSpeed:drive?Math.floor(100*s.horizon.driveSpeed):null,
      discCharge:s.horizon?.stage==='breakout'?s.horizon.discCharge:null,
      peak:Math.floor(s.peak*10)/10,height:s.horizon?.alt??s.h,fuel:s.horizon?.homeFuel??s.horizon?.fuel??100*s.fuel/s.cap,
      velocity:s.horizon?.vy??s.vy,time:s.time,cutoff:showLimit?plan.limitPct:null,cutoffLost}
    if(force||board!==previousBoard){
      packet.board=board
      previousBoard=board
    }
    channel.postMessage(packet)
  }
  channel.onmessage=e=>{if(e.data==='watch')send(true)}
  window.addEventListener('pagehide',()=>channel.postMessage('offline'))
  setInterval(()=>send(true),2000)
  return (s,paused,count,ghost,plan)=>{
    state={s,paused,count,ghost,plan}
    send()
  }
}

const phases={ready:'On the pad',paused:'Paused',countdown:'Countdown',ascent:'Liftoff',
  coast:'Coasting',entry:'Reentry',return:'Final approach',staging:'Release window',separation:'Separation',rescue:'Crew rescue',
  recovered:'Booster landed',injection:'Orbital burn',transfer:'Transfer',approach:'Approach',handoff:'Handoff'}
export function commentary(frame,board){
  if(!frame)return 'Waiting for the booth'
  const {stage,success,mission,peak,pilot,challenge}=frame
  if(stage==='done'){
    if(!success)return mission===1?'No score · '+frame.result:frame.result
    const best=board.rows.find(r=>r.pilotId===pilot.id)
    const score=mission===1?peak:Math.round(frame.time*100)/100
    const beat=challenge&&(mission===1?score>challenge.score:score<challenge.score)
    const result=beat?'Pro beaten':challenge&&score===challenge.score?'Pro matched':mission===1?'Safe landing':'Mission complete'
    return result+(best?' · Rank #'+best.rank:'')
  }
  if(stage==='paused')return 'Flight paused'
  if(mission!==1){
    if(frame.drive)return frame.drive==='idle'?(frame.rescue==='homeDrive'?'Mira aboard · Open the return portal':'Double-tap to ignite'):frame.drive==='miss'?'Shift missed · Recharging':
      frame.jumpSpeed+'% jump speed'
    if(stage==='rescue'&&frame.rescue==='breakout'&&Number.isFinite(frame.discCharge))
      return 'Nitro Boost · '+Math.round(100*frame.discCharge)+'% left'
    if(stage==='rescue')return ({jump:'Jumping to Vesper',approach:'Mira’s beacon acquired',entry:'Approaching Nix',
      landing:'Counter the pull of Vesper',boarding:'Mira is boarding',deck:'Mira aboard',escape:'Leaving Nix',
      plunge:'Mira aboard · Falling into Vesper',breakout:'Boosting through the disc',
      homeJump:'Jumping back to Earth',earthEntry:'Pine Ridge in sight',earthLanding:'Bring Mira home · Land at ≤ 5 m/s'})[frame.rescue]||'Rescue mission'
    if(stage==='ready')return board.pro?'Beat the pro’s time':'Fastest finish wins · Retries count'
    if(stage==='ascent')return 'Match the tilt for speed'
    if(stage==='staging')return 'Time the payload release'
    if(stage==='separation')return frame.release
    if(stage==='transfer')return 'Center the rings to keep speed'
    return phases[stage]||'In flight'
  }
  if(frame.cutoffLost)return 'Landing impossible · Below fuel limit'
  if(stage==='ready')return board.pro?'Climb higher than the pro and land safely':'How high can you go and still make it home?'
  if(stage==='countdown')return 'Ready for liftoff'
  if(challenge&&peak>challenge.score)return 'Land to beat the pro'
  if(peak>(board.target||100000))return 'Land to take the lead'
  if(peak>0&&peak===board.target)return 'Level with the leader'
  if(stage==='return')return 'Soft landing needed'
  return phases[stage]||'In flight'
}

export function phaseLabel(frame){
  if(!frame)return 'Standby'
  if(frame.stage==='done')return frame.success?(frame.mission===3?'Docked':frame.mission===5?'Back on Earth':'Touchdown'):'Flight ended'
  if(frame.rescue==='homeDrive'&&frame.drive==='idle')return 'Return portal'
  if(frame.stage==='rescue'&&frame.drive)return ({idle:'Earth orbit',purple:'Purple nitro',red:'Red nitro',miss:'Recharging'})[frame.drive]
  if(frame.stage==='rescue')return ({ready:'Distress call',jump:'Transit',approach:'Debris field',entry:'Nix orbit',
    landing:'Descent',boarding:'Boarding',deck:'Hatch sealed',escape:'Escape burn',
    plunge:'Disc plunge',breakout:'Nitro escape',homeDrive:'Return portal',homeJump:'Earthbound',
    earthEntry:'Earth reentry',earthLanding:'Pine Ridge'})[frame.rescue]||'Crew rescue'
  if(frame.stage==='coast'&&frame.velocity<0)return 'Descent'
  return phases[frame.stage]||'In flight'
}
