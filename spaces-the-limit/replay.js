import {recorder,sample,archive,highlight} from 'flight-tape'
import {clockTime,missionNames} from 'standings'
import {channelName,phaseLabel} from 'broadcast'

const $=id=>document.getElementById(id)
const duration=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const metres=n=>n>=10000?(n/1000).toFixed(1)+' km':n.toFixed(1)+' m'
function telemetry(s){
  const h=s.horizon
  const transit=s.body!=='earth'&&!s.arrived&&!h
  const approach=h?.stage==='approach'
  const drive=h&&['ready','jump'].includes(h.stage)
  const dock=s.body==='iss'&&s.arrived
  const cap=s.separated&&s.body==='earth'?s.stagingFuel||1:s.cap
  $('rpPhase').textContent=phaseLabel({stage:s.phase,mission:s.mission,velocity:s.vy,
    success:s.success,rescue:h?.stage,drive:h?.stage==='ready'&&!h.arrived?h.drivePhase:null})
  $('rpClock').textContent='T+'+clockTime(s.time)
  $('rpRangeLabel').textContent=approach?'Approach':drive?'Nitro':transit?'Gates':dock?'Range':'Altitude'
  $('rpRange').textContent=approach?Math.floor(100*h.progress)+'%':drive?Math.round(100*h.driveMeter)+'%':
    transit?s.mark??0:metres(h?.alt??s.h)
  $('rpSpeedLabel').textContent=drive?'Drive':approach||transit?'Speed':dock?'Closing':'Vert. speed'
  $('rpSpeed').textContent=drive||approach?Math.round(100*(approach?h.speed:h.driveSpeed))+'%':
    dock?(-s.vy).toFixed(2)+' m/s':(transit?s.speed??0:h?.vy??s.vy).toFixed(1)+' m/s'
  $('rpFuel').textContent=(h?.fuel??100*s.fuel/cap).toFixed(1)+'%'
}

export function createReplay(ship,booth){
  const panel=$('replay'),seek=$('rpSeek'),play=$('rpPlay'),rate=$('rpRate')
  const views=[...$('rpViews').children]
  const monitor=new URLSearchParams(location.search).has('screenReplay')&&parent!==window
  let capture=recorder(),latest,tape,original,view,speed,playing,at,last,dirty,rescue
  function reset(){
    capture=recorder()
    latest=null
    $('watchReplay').hidden=true
  }
  function record(s,dt){
    if(latest)return
    const result=capture.record(s,dt)
    if(!result)return
    latest={...result,design:{...ship.design},flightId:booth?.leader}
    $('watchReplay').hidden=false
    if(!latest.flightId)return
    archive(latest)
    if(window.BroadcastChannel){
      const channel=new BroadcastChannel(channelName)
      channel.postMessage({highlight:highlight(latest)})
      channel.close()
    }
  }
  function controls(){
    play.textContent=playing?'Pause':at>=tape.end?'Restart':'Play'
    rate.textContent=speed+'×'
    for(const b of views)b.setAttribute('aria-pressed',String(b.dataset.view===view))
  }
  function seekTo(time){
    // Range controls may round their string value just below the last tick.
    at=time>=tape.end-.001?tape.end:Math.max(0,time)
    if(at===tape.end)playing=false
    dirty=true
    last=null
    controls()
  }
  function toggle(){
    if(at>=tape.end)seekTo(0)
    playing=!playing
    last=null
    controls()
  }
  function open(recording){
    if(!recording||tape)return
    original=ship.design
    tape=recording
    ship.fit(tape.design)
    view='cinematic'
    speed=monitor ? .5 : 1
    playing=true
    seek.max=tape.end
    seekTo(tape.start??0)
    $('rpTitle').textContent=[tape.design.name,missionNames[tape.mission]].filter(Boolean).join('   /   ')
    $('rpLabel').textContent=monitor?'New record  /  Replay':'Flight replay'
    $('rpSlow').textContent=tape.mission===3?'Docking · ¼×':tape.mission===5?'Nix landing · ¼×':'Touchdown · ¼×'
    document.body.classList.add('playingBack')
    panel.classList.toggle('rpScreen',monitor)
    panel.showModal()
    Scene.reset()
  }
  function close(){
    if(!tape)return
    if(panel.open)panel.close()
    document.body.classList.remove('playingBack')
    ship.fit(original)
    tape=rescue=null
    Scene.reset()
  }
  function frame(ms){
    if(!panel.open)return close()
    if(!playing&&!dirty)return
    const dt=playing&&last!==null?Math.max(0,Math.min(.12,(ms-last)/1000))*speed:0
    last=ms
    dirty=false
    at=Math.min(tape.end,at+dt)
    const s=sample(tape,at)
    if(Scene.graphics.reduced&&s.horizon?.stage==='jump'){
      const exit=tape.frames.find(f=>f.at>at&&f.state.horizon?.stage!=='jump')
      if(exit){at=exit.at;Object.assign(s,exit.state,{horizon:{...exit.state.horizon}})}
    }
    // Preserve the renderer's identity check across consecutive rescue frames.
    if(s.horizon)s.horizon=Object.assign(rescue??={},s.horizon)
    else rescue=null
    Scene.draw(s,dt,true,0,view)
    telemetry(s)
    seek.value=at
    seek.style.setProperty('--played',100*at/tape.end+'%')
    $('rpDuration').textContent=duration(at)+' / '+duration(tape.end)
    if(at>=tape.end){
      playing=false
      controls()
      if(monitor)parent.postMessage('highlightEnded','*')
    }
  }
  $('watchReplay').onclick=()=>{
    if(latest)booth?.metrics.watch()
    open(latest)
  }
  $('rpExit').onclick=close
  play.onclick=toggle
  rate.onclick=()=>{
    speed=speed===2 ? .25 : speed*2
    controls()
  }
  $('rpSlow').onclick=()=>{
    speed=.25
    playing=true
    seekTo(tape.impact-1.75)
  }
  for(const b of views)b.onclick=()=>{
    view=b.dataset.view
    dirty=true
    controls()
  }
  seek.oninput=()=>seekTo(+seek.value)
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.onkeydown=e=>{
    e.stopPropagation()
    if(e.code==='Space'||e.code==='KeyK'){
      e.preventDefault()
      if(!e.repeat)toggle()
    }
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault()
      seekTo(at+(e.code==='ArrowRight'?5:-5))
    }
  }
  window.addEventListener('resize',()=>{dirty=true})
  window.addEventListener('flightgraphics',()=>{dirty=true})
  if(monitor){
    window.addEventListener('message',e=>{
      if(e.source!==parent||e.origin!==location.origin)return
      close()
      if(e.data?.highlight)open(e.data.highlight)
    })
    parent.postMessage('highlightReady','*')
  }
  return {reset,record,open,close,frame,monitor,get visible(){return !!tape},get running(){return !!tape&&playing}}
}
