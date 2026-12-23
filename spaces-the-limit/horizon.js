import * as T from 'three'
import {clockTime} from 'standings'
import {landingCue,deadline,PANEL_TIMES,RESCUE_LIMIT,ESCAPE_LIMIT,DISC_ARM,DISC_LIMIT,discReady,plungeDistance,escapePress,EARTH_ENTRY,EARTH_GATE,EARTH_LIMIT} from 'horizon-physics'
import {singularity} from 'singularity'
import {planet} from 'planets'
import {makeHorizonShip} from 'horizon-ship'
import {firmament} from 'firmament'
import {createFlight,navigate,jumpEffect,exitView} from 'interstellar'
import {drivePress,LOW,HIGH,inBand} from 'jump-drive'

const $=id=>document.getElementById(id)
const ease=T.MathUtils.smoothstep
const ice='#87fff0',amber='#ffc072',red='#ff8b78'
function clock(seconds){
  const t=Math.floor(seconds+.000001)
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function label(id,value){
  const el=$(id)
  if(el.textContent!==String(value))el.textContent=value
}

function advice(h){
  if(h.stage==='landing'||h.stage==='earthLanding')return landingCue(h).steer
  if(!['approach','escape','breakout'].includes(h.stage))return 0
  const error=h.target-h.x-.20*h.vx
  return Math.abs(error)>.12?Math.sign(error):0
}
function driveGuidance(h){
  const violet='#debaff'
  if(h.drivePhase==='miss')return [h.driveMiss,'Recharging Nitro. Try the shift again.','Recharging',amber]
  if(h.drivePhase==='red')return [h.driveDuration<1.56?'Perfect shift':'Red nitro','Portal opens at 100% jump speed.','Accelerating',red]
  if(h.drivePhase==='purple'){
    if(h.driveMeter<LOW)return ['Too late','Let the drive recharge.','Coast',amber]
    const now=h.driveMeter<=HIGH+.035
    return [now?'Double-tap now':'Purple nitro','Land the second tap in the red zone.',now?'Double-tap':'Wait for red',now?red:violet]
  }
  return [h.homebound?'Open the return portal':'Ignite purple nitro','Double-tap to start. Double-tap again in red.','Double-tap',violet]
}
function driveDisplay(h,paused,app){
  const gauge=$('driveMeter')
  gauge.hidden=paused||!(h.stage==='homeDrive'||!h.arrived&&h.stage==='ready')
  if(gauge.hidden){delete app.dataset.drive;return}
  const phase=h.drivePhase
  app.dataset.drive=phase
  gauge.classList.toggle('shiftNow',phase==='purple'&&inBand(h))
  gauge.style.setProperty('--charge',h.driveMeter*100+'%')
  gauge.style.setProperty('--low',LOW*100+'%')
  gauge.style.setProperty('--high',HIGH*100+'%')
  label('driveName',phase==='red'?'02 / Red nitro':phase==='miss'?'Recharge':'01 / Purple nitro')
  label('driveCharge',Math.round(h.driveMeter*100)+'%')
  label('driveVelocity',Math.floor(h.driveSpeed*100)+'%')
}

function guidance(h,practice,best,delay,time){
  const dir=advice(h)
  const steer=dir<0?'Steer left':dir>0?'Steer right':'On course'
  const course=dir?amber:ice
  if(h.stage==='ready')return h.arrived?
    ['Find Mira on Nix','Land within '+RESCUE_LIMIT+' s. Use A / D to steer against the pull.','Start rescue',ice]:
    driveGuidance(h)
  if(h.stage==='homeDrive')return driveGuidance(h)
  if(h.stage==='jump'||h.stage==='homeJump'){
    const t=h.jumpAge,k=ease(t,2.91,6.98)
    return [t<2.9?'Jump speed reached':t<6.97?'Interstellar transit':h.homebound?'Earth in sight':'Arriving at Vesper',
      t<2.9?'100%  ·  Portal opening':t<6.97?Math.ceil(2400*(1-k)).toLocaleString('en-US')+' ly remaining':h.homebound?'Next stop  ·  Pine Ridge':'Reach Mira in '+RESCUE_LIMIT+' s. Steer through the gaps.','Skip',ice]
  }
  if(h.stage==='approach'){
    const ahead=h.belt?.eta>0?h.belt:null
    if(h.flash>.05)return ['Debris strike','Avoidance jets used 6% fuel.','Thrust',red]
    const hint=h.progress>.8?'Release thrust. Prepare for landing.':ahead?
      'Debris '+ahead.index+' / 3 in '+Math.ceil(ahead.eta)+' s  ·  Keep the diamond inside':'Hold for speed or coast to save fuel.'
    return [dir?steer:h.burn?'On course':'Coasting',hint,h.progress>.8?'Coast':'Hold thrust',course]
  }
  if(h.stage==='entry')return [h.release?'Release thrust':'Nix  /  South ridge',h.progress<.5?'Vesper pulls right. Counter with the left jet.':'Brake at the cue. Land at 4 m/s or slower.',h.release?'Release':'Stand by',amber]
  if(h.stage==='earthEntry'){
    const left=Math.ceil(EARTH_ENTRY-h.stageTime)
    return [h.release?'Release thrust':left>6?'Earth reentry':left>3?'Through the clouds':'Pine Ridge approach',
      left>3?'Landing jets unlock at '+EARTH_GATE+' m.':'Steer left at '+EARTH_GATE+' m. Brake at the cue.',h.release?'Release':'Control in '+left+' s',ice]
  }
  if(h.stage==='landing'||h.stage==='earthLanding'){
    const cue=landingCue(h)
    if(h.release)return ['Release thrust','Release once to arm the landing jets.','Release',amber]
    const tip=dir?'Steer '+(dir<0?'left':'right')+'  ·  ':Math.abs(h.drift)>2.7?'Slow drift  ·  ':h.aligned?'Over pad  ·  ':'Line up  ·  '
    const slow=h.vy>=-cue.limit
    const action=cue.urgent?h.burn?'Hold brake':'Brake now':h.burn?'Release':h.vy>0?'Coast down':slow?'Soft descent':'Coast'
    return [action,tip+'Touch down at ≤ '+cue.limit+' m/s',cue.urgent?'Brake':h.burn?'Release':'Brake',cue.urgent?amber:slow?ice:'#fff']
  }
  if(h.stage==='boarding')return ['Mira is boarding','After the hatch seals, clear Nix in '+ESCAPE_LIMIT+' s.','Stand by',ice]
  if(h.stage==='deck')return ['Mira aboard',h.armed?'Hold to lift off · Double-tap for Nitro Boost':'Release thrust to arm the engines.',h.armed?'Lift off':'Release',ice]
  if(h.stage==='escape'&&h.nitro>0)return [dir?steer:'Nitro Boost','Boost active · '+h.nitro.toFixed(1)+' s · Hold to keep climbing','Nitro','#dfafff']
  if(h.stage==='escape'&&h.canCoast&&!h.burn)return ['Clearing Nix',h.fuel?'Hold thrust for a faster time.':'Momentum will carry you clear.',h.fuel?'Thrust':'Coasting',ice]
  if(h.stage==='escape')return [!h.burn?'Resume thrust':dir?steer:'Climbing out',
    (h.nitroUsed?'Keep the diamond inside':'Double-tap thrust for Nitro')+'  ·  '+Math.floor(h.progress*100)+'% clear','Hold thrust',course]
  if(h.stage==='plunge'){
    if(!discReady(h))return [h.release?'Release thrust':'Pulled into the disc',
      'Double-tap when Nitro arms in '+(Math.ceil((DISC_ARM-h.stageTime)*10)/10).toFixed(1)+' s',h.release?'Release':'Stand by',amber]
    return ['Double-tap now','Fire emergency Nitro before capture.','Double-tap','#e7bcff']
  }
  if(h.stage==='breakout')return [dir?steer:'Nitro escape','Keep the diamond inside for speed.','Boosting',course]
  if(h.stage==='won')return ['Welcome home','Mira is safe  ·  '+clockTime(time)+(practice?'  ·  Practice':'  ·  Best '+clockTime(best||time)),delay>0?'Stand by':'Fly again',ice]
  return ['Rescue failed',h.reason,delay>0?'Stand by':h.retry==='plunge'?'Retry disc':h.retry==='deck'?'Retry escape':h.retry==='landing'||h.retry==='earthEntry'?'Retry landing':'Retry approach',red]
}

function message(h){
  switch(h.stage){
    case 'ready':return 'My engine is gone. I’m at the blue lights.'
    case 'jump':return h.jumpAge>5?'I see your signal.':''
    case 'approach':return h.time<4?'The crust is coming apart!':h.progress>.76?'That’s my beacon below.':''
    case 'entry':return 'Vesper is tearing the ridge apart.'
    case 'escape':return h.canCoast?'We’re almost off Nix.':h.stageTime<3?'I’ve got your back. Follow the gap.':''
    case 'plunge':return discReady(h)?'Punch it!':'The current’s pulling us in!'
    case 'breakout':return h.progress<.72?'There’s a gap in the fire!':'I can see the stars!'
    case 'homeDrive':return 'Set a course for Earth.'
    case 'homeJump':return h.jumpAge>6.9?'There it is. Home.':''
    case 'earthEntry':return h.stageTime>5?'I see the pad.':''
    case 'earthLanding':return ''
    case 'boarding':return h.progress<.22?'You came back for me.':h.progress<.6?'We’re losing panels!':'I’m on the ladder. Hold steady.'
    case 'deck':return 'Hatch sealed. Take us home.'
    case 'won':return 'We made it. Both of us.'
    case 'lost':return h.capture==='mira'&&h.stageTime<1.9?'I can’t hold on!':''
    default:return ''
  }
}

function instruments(s,paused,caption,tell,best,delay){
  const h=s.horizon,app=$('app')
  const end=h.stage==='lost'||h.stage==='won',live=!end&&h.stage!=='ready'
  const countdown=$('rescueClock'),seconds=deadline(h)
  const plunge=h.stage==='plunge',boost=h.stage==='breakout',disc=plunge||boost
  countdown.classList.toggle('disc',plunge)
  countdown.hidden=paused||!live||!h.arrived||h.stage==='boarding'||boost||h.homebound
  if(!countdown.hidden){
    label('deadlineLabel',plunge?'Capture':h.crew?'Clear Nix':'Reach Mira')
    label('deadlineValue',(Math.ceil(seconds*10)/10).toFixed(1)+' s')
    countdown.style.setProperty('--left',seconds/(plunge?DISC_LIMIT:h.crew?ESCAPE_LIMIT:RESCUE_LIMIT))
    countdown.classList.toggle('urgent',seconds<=5)
    countdown.classList.toggle('warning',seconds>5&&seconds<=10)
  }
  app.classList.remove('planning','landed','routing','remoteNotice')
  app.classList.toggle('flying',live&&!paused)
  document.body.classList.remove('show-speed','in-zone')
  $('guide').hidden=true
  $('nextLevel').hidden=!end||paused||delay>0
  label('nextLevel','All missions')
  $('certificateOpen').hidden=true
  $('explore').disabled=true
  const earth=h.homeFuel!=null
  const low=!end&&(earth?h.homeFuel<18:h.fuel-h.reserve<5&&!h.canCoast&&!disc)
  const landing=h.stage==='landing'||h.stage==='earthLanding',inbound=h.stage==='approach'||h.stage==='ready'
  const departing=h.stage==='escape'||h.stage==='won'
  app.classList.toggle('jumping',h.stage==='jump'||h.stage==='homeJump')
  app.classList.toggle('prejump',!h.arrived||h.stage==='homeDrive'||h.stage==='homeJump')
  driveDisplay(h,paused,app)
  app.classList.toggle('captured',h.stage==='lost'&&delay>0)
  app.classList.toggle('returned',end)
  app.classList.toggle('canCoast',h.canCoast||disc||h.homebound)
  app.style.setProperty('--horizonNeed',h.reserve+'%')
  app.classList.toggle('closing',end&&delay>0&&!paused)
  $('left').classList.toggle('suggest',live&&!paused&&advice(h)<0)
  $('right').classList.toggle('suggest',live&&!paused&&advice(h)>0)
  $('burn').classList.toggle('escapeBurn',!paused&&(landing&&landingCue(h).urgent||h.stage==='deck'&&h.armed))
  $('burn').classList.toggle('nitro',!paused&&(h.nitro>0||discReady(h)||boost))
  $('burn').style.setProperty('--pulse',0)
  const charge=disc?h.discCharge*100:h.homeFuel??h.fuel
  $('bar').style.width=charge+'%'
  $('bar').style.setProperty('--fuel-color',disc?'#d495ff':low?red:ice)
  $('telemetry').hidden=false
  delete $('telemetry').dataset.text
  $('telemetry').style.color=low?red:''
  $('telemetry').dataset.horizon='yes'
  $('vel').style.color=landing&&h.vy< -landingCue(h).limit?amber:''
  const pull=landing?'Pull → '+h.tide.toFixed(1)+' m/s²':h.crew?'Crew  1 / 1':h.landed?'On the pad':'Crew  0 / 1'
  const values={
    met:'T+'+clockTime(s.time),camera:'',
    drift:landing?'Drift '+h.drift.toFixed(1)+' m/s':'Earth +'+clock(h.earthTime),
    altLabel:inbound?'Approach':departing?'Escape':'Altitude',
    alt:inbound||departing?Math.floor(100*h.progress):h.alt.toFixed(h.alt<100?1:0),unit:inbound||departing?'%':'m',
    velLabel:inbound?'Speed':'Vert. speed',vel:inbound?Math.round(100*h.speed):h.vy.toFixed(1),speedUnit:inbound?'%':'m/s',
    fuelLabel:disc?'Nitro':earth?'Landing fuel':'Fuel',fuel:(end?charge.toFixed(1):Math.ceil(charge))+'%',
    telemetry:end?pull:pull+'\n'+(disc?'Fuel '+h.fuel.toFixed(1)+'%':h.canCoast?'Coast available':'Fast escape ~'+Math.ceil(h.reserve)+'%')
  }
  if(earth)Object.assign(values,{
    altLabel:'Altitude',alt:h.alt>1000?(h.alt/1000).toFixed(1):h.alt.toFixed(1),unit:h.alt>1000?'km':'m',
    vel:h.homeLanded?(-h.homeTouchdown).toFixed(1):h.vy.toFixed(h.alt>1000?0:1),
    velLabel:h.homeLanded?'Touchdown':'Vert. speed',speedUnit:'m/s',
    drift:h.homeLanded?'Pad error '+h.homeError.toFixed(2)+' m':'Drift '+h.drift.toFixed(1)+' m/s',
    telemetry:h.homeLanded?'Mira safe':h.stage==='earthEntry'?'Pine Ridge  /  Pad 01':'Land at ≤ '+EARTH_LIMIT+' m/s'
  })
  if(h.stage==='earthEntry')Object.assign(values,{
    velLabel:'Approach',vel:Math.floor(100*h.progress),speedUnit:'%',drift:'Mira aboard'
  })
  else if(!earth&&h.discTime!=null)Object.assign(values,{
    altLabel:h.discFired?'Exit':'Plunge',unit:'%',
    alt:h.capture==='disc'?100:Math.floor(100*(plunge?plungeDistance(h.progress):h.progress)),
    velLabel:h.discFired?'Outward':'Inward',vel:(h.speed*100).toFixed(1),speedUnit:'%/s'
  })
  for(const [id,v] of Object.entries(values))label(id,v)
  const msg=caption&&!end?'':message(h)
  $('horizonRadio').hidden=(!caption&&!msg)||paused
  $('horizonRadio').classList.toggle('mira',!!msg)
  label('horizonRadio',msg||caption||'')
  const stage=(s.practice?'Practice':'05')+'  /  '+({approach:'Vesper approach',entry:'Nix orbit',landing:'Nix landing',boarding:'Crew transfer',
    deck:'Lift off',escape:'Escape burn',plunge:'Vesper disc',breakout:'Disc escape',ready:h.arrived?'Nix rescue':'Earth orbit',jump:'Earth to Vesper',
    homeDrive:'Return to Earth',homeJump:'Vesper to Earth',earthEntry:'Earth return',earthLanding:'Pine Ridge',won:'Crew rescued',lost:'Link offline'})[h.stage]
  if(paused)return tell('Flight control','Paused','Press P or tap resume to continue.','Resume')
  tell(stage,...guidance(h,s.practice,best,delay,s.time))
}

// The guide is screen-space, but projects the exact target and tolerance
// used by the flight integrator. Steering is entirely manual.
function overlay(ctx,h){
  const w=innerWidth,ht=innerHeight
  ctx.clearRect(0,0,w,ht)
  if(h.stage==='lost')return trace(ctx,w,ht,h.stageTime-(h.capture?1.46:0))
  if(!['landing','escape','approach','breakout','earthLanding'].includes(h.stage))return
  ctx.save()
  if(h.flash>0){
    const flash=ctx.createRadialGradient(w/2,ht/2,ht*.18,w/2,ht/2,Math.max(w,ht)*.58)
    flash.addColorStop(0,'#ff493000');flash.addColorStop(1,'rgba(255,70,30,'+h.flash*.68+')')
    ctx.fillStyle=flash;ctx.fillRect(0,0,w,ht)
  }
  const center=w*(.5+.25*h.target),ship=w*(.5+.25*h.x)
  const width=w*.25*h.tolerance,unit=Math.min(1.5,Math.max(.74,ht/760))
  const y=ht*(h.stage==='breakout'?.35:h.stage==='earthLanding'?.145:h.stage==='landing'?.605:w/ht<.86?.524:.496),k=unit*10
  ctx.translate(0,y)
  ctx.lineJoin='round';ctx.shadowBlur=5;ctx.shadowColor='#010817'
  ctx.fillStyle=h.stage==='breakout'?'#081224db':'#08122487'
  ctx.fillRect(center-width,-k,width*2,2*k)
  ctx.lineWidth=2*unit
  ctx.strokeStyle=h.aligned?ice:amber
  for(const sign of [-1,1]){
    const x=center+sign*width
    ctx.beginPath();ctx.moveTo(x-sign*k,-k);ctx.lineTo(x,-k);ctx.lineTo(x,k);ctx.lineTo(x-sign*k,k);ctx.stroke()
  }
  ctx.strokeStyle=h.aligned?'#87fff062':'#ffc07282'
  ctx.lineWidth=unit;ctx.beginPath();ctx.moveTo(center-width,0);ctx.lineTo(center+width,0);ctx.stroke()
  if(!h.aligned){
    ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(ship,0);ctx.lineTo(center,0);ctx.stroke()
  }
  ctx.translate(ship,0);ctx.rotate(Math.PI*.25);ctx.fillStyle='#08162e'
  ctx.fillRect(-k*.57,-k*.57,k*1.14,k*1.14)
  ctx.fillStyle='white'
  ctx.fillRect(-k*.405,-k*.405,k*.81,k*.81)
  ctx.restore()
}

// A burst of interference collapses to the last received downlink.
function trace(ctx,w,height,time){
  const progress=ease(time,1.85,3.5)
  if(!progress)return
  ctx.save()
  const span=Math.min(w*.42,365),unit=Math.min(1,height/700)
  ctx.translate(w*.5,height*.422)
  const color=ctx.createLinearGradient(-span,0,span,0)
  color.addColorStop(0,'#ff764000');color.addColorStop(.43,'#ff9e64');color.addColorStop(1,'#ff764000')
  ctx.lineWidth=1.3;ctx.strokeStyle=color;ctx.shadowColor='#ff5226';ctx.shadowBlur=10
  ctx.globalAlpha=progress
  ctx.beginPath()
  for(let i=-300;i<=300;i++){
    const x=i/300,noise=Math.sin(i*.72+time*1.7)*Math.sin(i*1.311-time*2.9)
    const a=(1-progress)*.68+Math.exp(-((x+.2)**2)*43)*(.68+.3*Math.sin(i*.113))
    const v=Math.sin(i*.38)*.41+noise*.64
    ctx.lineTo(span*x,a*v*84*unit)
  }
  ctx.stroke()
  ctx.restore()
}

// One trajectory drives the lens, the lander and the plasma. Preserve the
// exact point of ignition so even a last-tick boost turns out of the dive
// without jumping to a preset camera. Replay can seek straight into it.
function discView(h,motion){
  if(h.discTime==null||h.homebound)return null
  const fired=h.discFired,won=h.stage==='won',lost=h.capture==='disc'
  const dive=fired?h.ignitionDepth:lost?1:h.progress
  const out=fired?h.progress:0
  const sink=lost?ease(h.stageTime,0,1.82):0
  const age=h.time-h.discTime+((won||lost)?h.stageTime:0)
  const near=ease(dive,0,.47)*(1-ease(out,.24,1))
  const fire=fired&&!won?ease(h.stageTime,0,.22)*(1-ease(out,.86,1)):0
  const whip=motion?Math.sin(Math.PI*ease(dive,0,.43)):0
  const bank=motion?.24*whip+.19*Math.sin(6.28*out)-.065*h.vx:0
  const crest=ease(out,.04,.24)*(1-ease(out,.24,.56))
  const roll=(motion?.06*Math.cos(age*1.51):0)-.10+bank+.19*sink
  return {dive,out,sink,age,near,fire,whip,roll,crest}
}

export function makeHorizon(camera,render,ctx,earthReturn){
  let flight,sky,earth,ship,transit,age=0
  const scene=new T.Scene()
  const home=new T.Group(),far=new T.Group()
  scene.add(home,far)
  function prepare(){
    if(!ship){
      sky=singularity(far)
      firmament(home)(0,0)
      earth=planet(home,'earth')
      transit=jumpEffect(scene)
      ship=makeHorizonShip(scene,camera)
    }
    return scene
  }
  function draw(h,dt,motion,replayView,preview=false){
    prepare()
    if(flight!==h){age=0;flight=h}
    age+=dt
    const exit=exitView(h.homebound?9:h.jumpAge)
    camera.far=3800/exit.near
    const disc=discView(h,motion)
    const {focus,local,trail,breakup,body,ground}=ship(h,dt,exit,motion,disc)
    if(h.homebound&&h.jumpAge>=6.78){
      earthReturn(h,body,transit,motion,replayView)
      if(preview||replayView)ctx.clearRect(0,0,innerWidth,innerHeight)
      else overlay(ctx,h)
      return
    }
    transit(h,camera)
    // Change skies inside the opaque tunnel. The target remains invisible
    // until the aperture opens at the far end, long after Earth has set.
    home.visible=!h.homebound&&h.jumpAge<6.78
    far.visible=!home.visible
    const d=h.depth
    const fall=h.stage==='lost'&&!h.capture&&h.source==='escape'?ease(h.stageTime,0,3.55):0
    const victory=h.stage==='won'?ease(h.stageTime,0,4):0
    const leaving=ease(h.jumpAge,0,2.88)
    earth.visible=leaving<1
    if(earth.visible){
      earth.position.set(-7-39*leaving,-44-17*leaving,-34+39*leaving)
      earth.scale.setScalar(41-30*leaving)
      earth.rotation.set(-.68,-.32+.022*age,-.19)
      earth.userData.animate(age)
    }
    const nearby=Math.max(local,ease(d,0,.87))
    const size=Math.min(1,camera.aspect*1.08)
    let radius=(.154+.070*nearby)*size*(1-.47*victory)*exit.far
    let x=T.MathUtils.lerp(exit.x,.547+.10*nearby-.018*h.x+.092*victory,exit.far)
    let y=T.MathUtils.lerp(exit.y,.34-.087*nearby,exit.far)
    if(h.homebound){
      const recede=ease(h.time-h.homeTime,0,2.6)
      x+=.27*recede
      radius*=1-.51*recede
    }
    if(disc){
      const {dive,near,out,whip,sink,crest}=disc
      // Skim tangent to the bright limb, then bank away into open sky.
      const limb=.49+.43*dive+.1*Math.sin(6*out)+.65*sink
      const edge=.5+Math.min(.28,.39/camera.aspect)-.08*h.x-.18*ease(dive,.5,1)+.16*crest
      x=T.MathUtils.lerp(x,edge-limb/camera.aspect,near)
      y=T.MathUtils.lerp(y,.39+.06*dive+.07*whip+.14*sink-.07*crest,near)
      radius=T.MathUtils.lerp(radius,limb,near)
    }
    trail(h.time+h.jumpAge-9+(['won','lost'].includes(h.stage)?h.stageTime:0),camera,x,y,radius,local)
    breakup(h,camera,x,y,radius)
    // Offset the entire frustum, including the sky rendered in screen
    // space. The aiming overlay never inherits camera motion. All terms
    // use flight time so pausing freezes the vibration at any frame rate.
    const t=h.time,aspect=camera.aspect
    const gain=motion&&h.arrived&&h.stage!=='lost'&&h.stage!=='won'?
      ease(t,0,.84)*(h.stage==='escape'?ease(d,0,.87):1):0
    let kick=0
    if(h.stage==='boarding')for(const at of PANEL_TIMES){
      const elapsed=h.stageTime-at
      if(elapsed>=0&&elapsed<.25)kick=1-ease(elapsed,0,.25)
    }
    const amp=gain*(.00145+.00187*d+.00215*h.stress+.0014*kick)*Math.min(1,.52+aspect*.61)
    const dx=amp*(.51*Math.sin(22.7*t)+.32*Math.sin(43.1*t)+.17*Math.sin(65.3*t))
    const dy=amp*(.54*Math.sin(29.2*t)+.28*Math.sin(38.1*t)+.18*Math.sin(76.7*t))
    sky(age,aspect,x+dx/aspect,y-dy,radius+fall**3*1.75,d,fall,disc)
    if(amp)camera.setViewOffset(aspect,1,-dx,dy,aspect,1)
    let range=focus
    if(replayView&&replayView!=='cinematic'&&h.stage!=='jump'&&h.stage!=='homeJump'){
      const surface=local>.98
      const rig=surface?ground:body.parent
      const target=body.localToWorld(new T.Vector3(0,surface?1:0,0))
      const offset=replayView==='onboard'?new T.Vector3(1.65,1.75,1.6):new T.Vector3(5.4,1.65,6.7)
      const k=body.getWorldScale(new T.Vector3()).x
      if(surface&&replayView==='ground')camera.position.copy(rig.localToWorld(offset))
      else camera.position.copy(target).add(offset.multiplyScalar(k).applyQuaternion(rig.getWorldQuaternion(new T.Quaternion())))
      camera.up.set(0,1,0)
      camera.lookAt(target)
      range=camera.position.distanceTo(target)
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(3.3*k/range))
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
    try{render(scene,range,0,1)}finally{if(amp)camera.clearViewOffset()}
    if(preview)ctx.clearRect(0,0,innerWidth,innerHeight)
    else overlay(ctx,h)
  }
  function badge(cover){
    cover.classList.add('horizonIcon')
    cover.innerHTML='<i></i>'
  }
  return {draw,prepare,hud:instruments,badge,create:createFlight,step:navigate,escapePress,drivePress,landingCue}
}
