export const channelName='spaces-the-limit.booth.live.v1'

// Keep the live feed transient. Only send ghost telemetry, never the input tape.
export function broadcast(getPilot,getScores,getChallenge){
  if(!window.BroadcastChannel)return ()=>{}
  const channel=new BroadcastChannel(channelName)
  let state,previous='',next=0,previousBoard
  function send(force=false){
    if(!state)return
    const {s,paused,count,plan}=state
    const pilot=getPilot()
    const stage=paused?'paused':count?'countdown':s.phase
    const showLimit=plan?.showLimit&&!paused
    const cutoffLost=!!(showLimit&&plan.cutoffLost)
    const change=[stage,s.mission,pilot.id,pilot.name,pilot.country,pilot.model,showLimit,cutoffLost].join('/')
    const now=performance.now()
    if(!force&&change===previous&&now<next)return
    previous=change
    next=now+(['ready','paused','done'].includes(stage)?1000:100)
    const board=getScores()
    const packet={pilot,stage,mission:s.mission,success:s.success,result:s.result,challenge:getChallenge(),ghost:state.ghost,
      peak:Math.floor(s.peak*10)/10,height:s.h,fuel:100*s.fuel/s.cap,velocity:s.vy,time:s.time,
      cutoff:showLimit?plan.limitPct:null,cutoffLost}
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
  coast:'Coasting',entry:'Reentry',return:'Final approach',separation:'Separation',
  recovered:'Booster landed',injection:'Orbital burn',transfer:'Transfer',approach:'Approach',handoff:'Handoff'}
export function commentary(frame,board){
  if(!frame)return 'Waiting for the booth'
  const {stage,success,mission,peak,pilot,challenge}=frame
  if(stage==='done'){
    if(!success)return mission===1?'No score · '+frame.result:frame.result
    if(mission!==1)return 'Mission complete'
    const best=board.rows.find(r=>r.pilotId===pilot.id)
    const result=challenge&&peak>challenge.score?'Pro beaten':challenge&&peak===challenge.score?'Pro matched':'Safe landing'
    return result+(best?' · Rank #'+best.rank:'')
  }
  if(stage==='paused')return 'Flight paused'
  if(mission!==1)return ['','','Mars delivery','ISS rendezvous','Moon landing'][mission]
  if(stage==='ready')return board.pro?'Climb higher than the pro and land safely':'How high can you go and still make it home?'
  if(stage==='countdown')return 'Ready for liftoff'
  if(frame.cutoffLost)return 'Landing impossible · Below fuel limit'
  if(challenge&&peak>challenge.score)return 'Land to beat the pro'
  if(peak>(board.target||100000))return 'Land to take the lead'
  if(peak>0&&peak===board.target)return 'Level with the leader'
  if(stage==='return')return 'Soft landing needed'
  return phases[stage]||'In flight'
}

export function phaseLabel(frame){
  if(!frame)return 'Standby'
  if(frame.stage==='done')return frame.success?'Touchdown':'Flight ended'
  if(frame.stage==='coast'&&frame.velocity<0)return 'Descent'
  return phases[frame.stage]||'In flight'
}
