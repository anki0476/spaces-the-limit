// SI units, +h upward. Guidance never changes the player's thrust.
const Flight = (()=>{
  const DT=1/120, LIMIT=9, SAFE_Y=5, SAFE_X=4, BURST_TICKS=36
  const KARMAN=100000
  const splitWindow={center:1.6,band:.18,end:3.2}
  function separate(s,backup=false){
    const offset=s.stageTime-splitWindow.center
    const outside=Math.max(0,Math.abs(offset)-splitWindow.band)
    // Early separation needs the unused part of the window to settle, too.
    // Spend the correction in real flight before accelerating the coast clock.
    const correction=Math.max(0,-offset)+outside*(offset<0?1.65:.56)+(backup?.65:0)
    const label=backup?'Backup separation':outside<1e-8?'Clean separation':offset<0?'Early separation':'Late separation'
    s.split={offset,backup,correction,label}
    s.separated=true;s.releasePitch=s.pitch;s.releaseHeight=s.h
    change(s,'separation')
  }
  const planets={
    earth:{g:9.80665,r:6371000,limit:LIMIT,safe:SAFE_Y,drift:SAFE_X,zone:46,bottom:31},
    mars:{g:3.71,r:3389500,limit:6,safe:3.6,drift:2.7,zone:34,bottom:25},
    moon:{g:1.62,r:1737400,limit:5,safe:2.6,drift:1.8,zone:24,bottom:17},
    // Short-range relative motion in the station frame, +h away from the port.
    iss:{g:0,r:1,limit:1.1,safe:.55,drift:.55,zone:8,bottom:3}
  }
  const names=['','Altitude run','Mars delivery','ISS rendezvous','Moon landing','Event Horizon']
  const destinations=['','earth','mars','iss','moon','horizon']
  function make(mission=1){
    const cap=mission===1?124:122
    return {mission,body:'earth',phase:'ready',time:0,elapsed:0,x:0,h:0,vx:0,vy:0,peak:0,peakSpeed:0,
      fuel:cap,cap,power:0,rcs:0,tilt:0,score:0,result:'',wind:0,burst:0,pulses:0,wasDown:false,
      separated:false,recovered:false,success:false,firstBrake:null,warp:1,stageTime:0,pitch:0,orbitalSpeed:0,arrived:false,
      tracked:0,tiltMatch:1,tiltWaste:0,gates:[],retries:0}
  }
  function change(s,phase){
    // The cutoff limit applies to fuel saved on ascent, never to fuel spent braking.
    if(phase==='coast'&&s.mission===1)s.cutoffFuel=s.fuel
    s.phase=phase;s.stageTime=0;s.burst=0;s.power=0
  }
  function gravity(body,h){
    const p=planets[body]
    return p.g*(p.r/(p.r+Math.max(0,h)))**2
  }
  function wind(h,body='earth'){
    if(body==='earth')return 5.1*(1-Math.exp(-h/220))
    return body==='mars'?3.5*(1-Math.exp(-h/31)):0
  }
  // Altitude Run. Knots are (coast apex m, brake cue m, budget in pulses).
  // The budget rounds up the envelope of 0.50 s manual tap trials, including
  // timing slack. Interpolation avoids a jumping fuel line between whole taps.
  // The tank is metered in full-power ascent seconds. Landing pulses
  // use a separate arcade cost. Terminal approach speed levels off once
  // drag has absorbed the extra velocity from a high-altitude fall.
  const soloBrake=Object.freeze({flow:6.45,thrust:16.5,drag:.0052,vent:.105,maxDrag:67})
  const SOLO_FLOW=soloBrake.flow, SOLO_CADENCE=.5, SOLO_PULSE=SOLO_FLOW*DT*BURST_TICKS
  const descentProfile=[
    [0,0,0],[3,2.45,3],[10,7.7,5],[20,14.66,7.1],[30,19.8,8.5],
    [40,23.4,9.15],[60,27.85,10],[80,30.41,10.5],[100,32.87,11],
    [130,35.35,11.16],[170,37.68,11.5],[220,40.25,12.4],[270,42.917,13.5],
    [325,45.41,14.55],[425,46,14.75],[1500,46,15],[15000,46,15.5],
    [100000,46,16],[300000,46,16.5]
  ]
  function descentValue(peak,column){
    for(let i=1;i<descentProfile.length;i++){
      const a=descentProfile[i-1],b=descentProfile[i]
      if(peak<=b[0])return a[column]+(b[column]-a[column])*(peak-a[0])/(b[0]-a[0])
    }
    return descentProfile[descentProfile.length-1][column]
  }
  function soloZone(peak){return descentValue(peak,1)}
  function budget(peak){return descentValue(peak,2)*SOLO_PULSE}
  function predictApex(s){
    // Advance an isolated copy with the same mass, gravity and drag as play.
    const coast={...s}
    while(coast.phase==='ascent'||coast.phase==='coast'){
      launch(coast,false)
      coast.time+=DT
    }
    return coast
  }
  // Last viable powered tick at 120 Hz. test/cutoff.test.js replays a safe
  // landing here and bounds every later release through tank exhaustion.
  const LAST_SAFE_TICK=1451
  function burnTrial(ticks){
    const copy=make()
    copy.phase='ascent'
    for(let i=0;i<ticks&&copy.phase==='ascent';i++){copy.time+=DT;copy.pitch=climbTarget(copy.time);launch(copy,true)}
    return copy
  }
  let soloTarget
  function releasePoint(){
    // Find the last launch tick that leaves the recommended landing reserve.
    // The baseline vehicle, ascent profile and tank are identical each round.
    if(soloTarget)return soloTarget
    const minFuel=burnTrial(LAST_SAFE_TICK).fuel
    let low=0,high=LAST_SAFE_TICK
    while(low<high){
      const ticks=Math.ceil((low+high)/2)
      const copy=burnTrial(ticks)
      const peak=predictApex(copy).peak
      if(copy.fuel>=budget(peak)){
        soloTarget={fuel:copy.fuel,peak,time:copy.time,minFuel}
        low=ticks
      }else high=ticks-1
    }
    return soloTarget
  }
  // Only manual recovery displays tap timing and impact speed. The full
  // forecast stays available to the pilot and flight analysis at any phase.
  function hudPlan(s){return forecast(s,s.phase==='return')}
  function altitudePlan(s){return forecast(s,true)}
  function forecast(s,includeLanding){
    if(s.mission!==1)return null
    const target=releasePoint(),flying=s.phase==='ascent'||s.phase==='coast'
    const probe=flying?predictApex(s):{...s}
    // Near cutoff the ascent clock runs at 16x. Subtract the extra
    // propellant already spent correcting a poor climb from the countdown.
    const peak=probe.peak,band=soloZone(peak),burnLeft=target.time-s.time-s.tiltWaste/16
    const tiltError=climbTarget(s.time)-s.pitch
    let reserve=budget(peak),tapIn=Infinity,taps=0,impact=Math.abs(s.vy)
    const returning=s.phase==='return'
    if(includeLanding&&(flying||returning||s.phase==='entry')&&probe.h>0){
      // Run the same time-compressed trajectory to the manual approach.
      // Never integrate a suborbital descent one wall-clock tick at a time.
      while(probe.phase==='entry'){launch(probe,false);probe.time+=DT}
      // Predict what happens if the pilot stops firing now, counting the
      // rest of an already commanded pulse. Then try a two-taps/s approach.
      const passive={...probe,phase:'return'}
      while(passive.phase!=='done')returnStep(passive,false)
      impact=Math.abs(passive.vy)
      if(impact>SAFE_Y-.1){
        // lastTapAt is stamped at the end of the first powered tick.
        let delay=Math.max(0,SOLO_CADENCE-DT-(s.time-(s.lastTapAt??-Infinity)))
        const fuel=probe.fuel=probe.cap // measure demand even when actual fuel is short
        probe.phase='return'
        for(let i=0;i<6000&&probe.phase!=='done';i++){
          const tap=delay<=DT/2&&probe.h<=band&&probe.vy< -3.8
          if(tap){
            if(!taps)tapIn=probe.time-s.time+i*DT
            taps++
            delay=SOLO_CADENCE
          }
          returnStep(probe,tap)
          delay-=DT
        }
        if(returning&&(s.pulses||s.h<=band))reserve=fuel-probe.fuel
      }else if(returning)reserve=Math.min(s.fuel,s.burst*SOLO_FLOW*DT)
    }
    const margin=s.fuel-reserve
    // Keep the signal on a steady beat. A pilot reacting 0.2 s after each
    // signal should not lose that 0.2 s over and over on the next pulses.
    // This shifts the prompt only. Every burn still requires a fresh press.
    const lag=s.pulses?s.lastTapAt-s.firstTapAt-(s.pulses-1)*SOLO_CADENCE:0
    const lead=Math.max(0,Math.min(.32,.1+lag))
    const cue=returning?(tapIn<=lead?'tap':'coast'):
      s.phase==='coast'||s.phase==='entry'||s.phase==='done'?'coast':
      margin<0?'risk':burnLeft<=.5?'release':'climb'
    const cutoffLost=(s.cutoffFuel??s.fuel)<target.minFuel
    const limitPct=100*target.minFuel/s.cap
    const plan={peak,reserve,margin,burnLeft,cutFuel:target.fuel,cutPeak:target.peak,cue,zone:band,
      limitPct,cutoffLost,showLimit:flying||s.phase==='entry'||(returning&&(!s.pulses||cutoffLost)),
      tiltDir:Math.abs(tiltError)>3?Math.sign(tiltError):0}
    if(includeLanding){plan.taps=taps;plan.tapIn=tapIn;plan.impact=impact}
    return plan
  }
  // Crosswind damps a steering impulse in about 1/1.68 s. Suggest a
  // correction before the centre of the vehicle reaches the pad boundary.
  function padCorrection(s){
    const lead=s.x+s.vx/1.68
    if(Math.abs(lead)>3.7)return -Math.sign(lead)
    if(s.phase==='return'&&s.h<12&&Math.abs(s.vx)>SAFE_X)return -Math.sign(s.vx)
    return 0
  }
  function zone(s){
    if(s.mission===1)return soloZone(s.peak)
    const p=planets[s.body]
    if(s.body!=='earth')return p.zone
    // Short hops need a later cue. Freeze the reference on reaching apogee.
    return Math.min(p.zone,Math.max(2,s.peak*.58))
  }
  function bottom(s){return Math.min(planets[s.body].bottom,.67*zone(s))}
  function finish(s,result,success=false){
    change(s,'done');s.success=success;s.result=result
    if(success&&s.mission===1)s.score=Math.floor(s.peak*10)/10
  }
  function contact(s){
    const p=planets[s.body],dock=s.body==='iss'
    s.h=0
    if(s.body==='earth'&&s.mission>1&&!s.separated)return finish(s,'Missed separation')
    if(Math.abs(s.x)>p.limit)return finish(s,dock?'Missed port':'Off target')
    if(-s.vy>p.safe)return finish(s,dock?'Approach too fast':'Hard landing')
    if(Math.abs(s.vx)>p.drift)return finish(s,'Too much drift')
    if(s.body==='earth'&&s.mission>1){
      s.recovered=true;s.recoverySpeed=-s.vy;change(s,'recovered');return
    }
    if(s.peak<.1)return finish(s,'Short flight')
    finish(s,({mars:'Rover delivered',moon:'Lunar touchdown',iss:'Crew docked',earth:'Touchdown'})[s.body],true)
  }
  // The moving flight director represents the curved path used during ascent.
  // Steering controls the thrust vector. The vertical component drives the
  // altitude integrator and the tangential component gives the payload its lead.
  // One repeatable wind corridor for every competitive flight. The
  // moving target starts after tower clearance and swings both ways.
  function climbTarget(time){
    const t=Math.max(0,time-3)
    return 13*Math.sin(1.14*t)*Math.min(1,t)
  }
  function pitchTarget(h){
    return Math.min(55,Math.max(0,55*Math.log1p(Math.max(0,h-520)/3800)/Math.log(1+99480/3800)))
  }
  const routes={
    mars:{length:245,marks:[[60,7],[124,-6],[182,4]],title:'Mars',limit:6},
    moon:{length:210,marks:[[56,-7],[109,5],[152,-4]],title:'Moon',limit:5},
    iss:{length:159,marks:[[47,6],[106,-4]],title:'ISS',limit:4}
  }
  const VMAX=20,ACCEL=7.8,BRAKE=6.3
  // A small dead band covers the normal corrections of a digital controller.
  // Good alignment preserves the available forward speed, never extra fuel.
  const quality=(error,dead,edge)=>1-Math.min(1,Math.max(0,Math.abs(error)-dead)/(edge-dead))
  function routeInfo(s){
    const track=routes[s.body]
    const {mark,progress,speed,side,slip}=s
    const [z,x]=track.marks[mark]||[track.length,0]
    const final=mark===track.marks.length
    const left=track.length-progress
    const stop=Math.max(0,(speed**2-(track.limit*.77)**2)/(2*BRAKE))
    const brakeIn=(left-stop)/Math.max(speed,.01)
    return {track,z,x,final,left,stop,brakeIn,cruise:s.cruise??VMAX,offset:x-side,lead:x-side-slip*.36,
      width:final?3.25:4.3,progress:progress/track.length}
  }
  function startCruise(s,skip=false){
    // Keep the exact landing composition when the pilot takes the next leg.
    s.recoveryTime=Math.max(0,s.stageTime-DT)
    s.recoveryX=s.x
    s.body=destinations[s.mission]
    s.insertionLimit=VMAX*(.82+.18*s.tiltMatch)
    s.cruise=s.insertionLimit
    Object.assign(s,{x:0,vx:0,h:0,vy:0,cap:55,fuel:55,wind:0,warp:1,tilt:0,
      progress:0,speed:0,side:0,slip:0,mark:0,canBrake:false,nudge:false,elapsedFlight:0})
    change(s,skip?(s.mission===5?'rescue':'injection'):'handoff')
  }
  function entryCorrection(s){
    const lead=s.x+s.entryDrift/3.1
    return Math.abs(lead)<1.5?0:-Math.sign(lead)
  }
  function entryDuration(s){
    return s.body==='mars'?10.5:s.body==='moon'?9.75:3.25
  }
  // The descent stage flies a compressed vertical profile. A cubic in
  // log altitude slows the clock to 1x and matches the final descent speed.
  // Cross-range is under player control throughout the entire approach.
  function descend(s,steer){
    const end=s.terminal,duration=entryDuration(s)
    const u=Math.min(1,s.stageTime/duration)
    const logRange=Math.log((s.body==='mars'?80000:40000)/end.h)
    const bend=1+duration*end.vy/(end.h*logRange)
    s.entryProgress=u+bend*u*u*(1-u)
    s.h=end.h*Math.exp(logRange*(1-s.entryProgress))
    s.warp=Math.sqrt(s.h/end.h)
    s.vy=-s.h*logRange*(1+bend*u*(2-3*u))/(duration*s.warp)
    const thrust=steer*5.4*Math.min(1,Math.max(0,(17-steer*s.x)/3))
    s.rcs=Math.sign(thrust)
    s.entryDrift+=(thrust-s.entryDrift)*DT*3.1
    s.tilt+=(steer*.23-s.tilt)*DT*4.5
    s.x+=s.entryDrift*DT
    s.vx=end.vx+s.entryDrift
    if(u>=1){
      s.landingStart={h:s.h,vy:s.vy,x:s.x,vx:s.vx}
      change(s,'return')
    }
  }
  function arrive(s){
    const {body,side,slip,speed}=s
    const [h,vy,x,cap]=({mars:[78,-5,10,5.4],moon:[64,-4,-9,5.1],iss:[19,-2.1,4,4.2]})[body]
    Object.assign(s,{h,vy:vy-(speed-routes[body].limit*.65)*.18,x:x+side*.62,vx:slip*.17,
      wind:0,tilt:body==='iss'?0:s.tilt,cap,fuel:cap,pulses:0,firstBrake:null,warp:1,peakSpeed:0,arrived:true})
    change(s,'approach')
    if(body!=='iss'){
      s.terminal={h:s.h,vy:s.vy,vx:s.vx}
      s.entryDrift=0
      descend(s,0)
    }
  }
  function checkpoint(s){
    const next=make(s.mission)
    Object.assign(next,{time:s.time,peak:s.peak,recovered:true,separated:true,recoverySpeed:s.recoverySpeed,
      tiltMatch:s.tiltMatch,tracked:s.tracked,retries:s.retries+1,split:s.split})
    startCruise(next,true)
    if(s.arrived){
      next.gates=s.gates.slice()
      next.elapsedFlight=s.elapsedFlight;next.speed=s.speed;next.side=s.side;next.slip=s.slip;next.progress=s.progress;next.mark=s.mark
      arrive(next)
      if(s.landingStart)Object.assign(next,s.landingStart,{landingStart:s.landingStart,warp:1,entryProgress:1})
      change(next,'return')
    }
    return next
  }
  function transfer(s,thrust,steer){
    const {track,z,x,final,width,cruise}=routeInfo(s)
    // Finite lateral impulse and damping in velocity-command mode.
    // Releasing steering removes drift but does not align the flight path.
    s.slip+=(steer*9-s.slip)*Math.min(1,DT*2.78)
    s.side+=s.slip*DT
    s.tilt+=(steer*.35-s.tilt)*DT*4
    s.elapsedFlight+=DT
    // A continuous outbound hold never counts as a fresh retrograde burn.
    if(final&&!s.canBrake&&!thrust)s.canBrake=true
    if(final&&!thrust)s.nudge=s.speed<1.2
    const braking=final&&s.canBrake&&!s.nudge
    const acceleration=braking?-BRAKE:ACCEL
    const drive=thrust&&(!final||s.canBrake)&&s.fuel>0
    const previous=s.speed
    if(drive)s.speed=Math.max(0,Math.min(s.nudge?track.limit*.78:cruise,previous+Math.sign(acceleration)*Math.min(s.fuel,Math.abs(acceleration)*DT)))
    s.power=Number(previous!==s.speed)
    s.fuel=Math.max(0,s.fuel-Math.abs(s.speed-previous)-Math.abs(steer)*.25*DT)
    s.progress+=(s.speed+previous)*.5*DT
    // After stopping, release to arm a short approach burn. A new
    // press adds speed only up to a safe approach speed.
    if(s.speed<.01&&s.fuel<.01)return finish(s,'Transfer fuel spent')
    if(s.progress>=z){
      if(Math.abs(s.side-x)>width)return finish(s,final?'Missed approach':'Missed gate')
      if(final){
        if(s.speed>track.limit)return finish(s,'Too fast to capture')
        arrive(s)
      }else{
        // An off-axis crossing diverts forward momentum. Tighter passes
        // preserve full speed. A new burn can recover speed after a clean gate.
        const centering=quality(s.side-x,.6,width)
        s.gates.push(centering)
        s.cruise=s.insertionLimit*(.82+.18*centering)
        s.speed*=.82+.18*centering
        s.mark++;s.crossedAt=s.elapsedFlight
        if(s.mark===track.marks.length)s.canBrake=false
      }
    }
  }
  function steering(s,steer){
    const {body,h}=s,earth=body==='earth'
    s.wind=wind(h,body)
    if(s.mission===1)s.wind*=Math.exp(-h/11500)
    // Crosswind response in the playable low-altitude corridor. RCS has
    // its own supply. In vacuum a pilot must cancel lateral momentum.
    if(s.mission===1&&s.phase==='ascent'){
      const prior=s.pitch
      if(s.time>=3)s.pitch=Math.max(-20,Math.min(20,prior+steer*26*DT))
      s.rcs=Math.sign(s.pitch-prior)
      s.tilt=s.pitch*Math.PI/180
      // The climb controls rotate the stack. Wind still carries the
      // vehicle sideways until the pilot takes over translation on coast.
      s.vx+=1.68*(s.wind-s.vx)*DT
      s.x+=s.vx*DT
      return
    }
    const enabled=s.mission===1||!earth||s.phase==='return'&&h<180
    let a=0
    if(enabled){
      s.rcs=steer
      if(earth)a=1.68*(s.wind-s.vx)+23*steer
      if(body==='mars')a=.43*(s.wind-s.vx)+8*steer
      if(body==='moon')a=4.2*steer
      if(body==='iss')a=1.6*steer
      s.vx+=a*DT
      s.x+=s.vx*DT
    }
    s.tilt+=((enabled?steer*.16:0)-s.tilt)*DT*6
  }
  function returnStep(s,tap){
    const {body}=s,dock=body==='iss',earth=body==='earth',long=earth&&s.mission>1
    if(tap&&s.fuel>0){
      s.burst=BURST_TICKS;s.pulses++;s.lastTapAt=s.time
      if(s.firstBrake===null){
        s.firstBrake=s.h
        // Estimate the time of the zone crossing, bounded for early taps.
        if(s.mission===1)s.firstTapAt=s.time+Math.max(-.18,Math.min(.18,(s.h-zone(s))/Math.max(.1,-s.vy)))
      }
      s.direction=dock&&s.vy>-.23?-1:1
    }
    const cost=long?.86:earth?SOLO_FLOW:.64
    s.power=s.burst?Math.min(1,s.fuel/(DT*cost)):0
    s.fuel=Math.max(0,s.fuel-s.power*cost*DT)
    if(s.burst)s.burst--
    const thrust=earth?(long?15.68:soloBrake.thrust):body==='mars'?16.5:body==='moon'?9.8:(s.direction||1)*1.12
    // Effective drag area includes a reefed decelerator and a vented
    // air brake while pulsing. Neither contributes thrust at zero speed.
    let k=0
    if(earth)k=(soloBrake.drag+soloBrake.vent*s.power)*Math.exp(-s.h/8500)
    if(body==='mars')k=.00056*Math.exp(-s.h/11100)
    const a=s.power*thrust-gravity(body,s.h)-Math.sign(s.vy)*Math.min(soloBrake.maxDrag,k*s.vy*s.vy)
    vertical(s,a,DT)
    if(s.h<=0)contact(s)
    else if(dock&&(s.h>27||s.stageTime>60))finish(s,'Missed port')
  }
  function vertical(s,a,dt){
    const dy=s.vy*dt+.5*a*dt*dt
    const contact=s.h+dy<=0 && s.vy<0
    // Resolve the velocity at the ground crossing within this step.
    s.vy=contact?-Math.sqrt(Math.max(0,s.vy*s.vy-2*a*s.h)):s.vy+a*dt
    s.h=Math.max(0,s.h+dy);s.elapsed+=dt
    if(s.body==='earth')s.peak=Math.max(s.peak,s.h)
    s.peakSpeed=Math.max(s.peakSpeed,-s.vy)
  }
  // Scale time, not height. The clock is 1x through the launch cameras
  // and at the pad. Limit fractional height changes when crossing layers.
  function flightRate(s,solo){
    if(s.phase==='ascent'){
      const ramp=Math.max(0,s.time-3.1)
      return solo?Math.min(16,1+3.75*ramp):Math.min(9.5,1+3*ramp)
    }
    const transit=Math.max(1,.86*s.h/Math.max(1,Math.abs(s.vy)))
    if(s.phase==='coast'){
      const settle=s.split?.correction??0
      if(s.stageTime<settle)return 1
      return Math.min(solo?44:112,transit)
    }
    return Math.min(solo?64:126,transit,1+Math.max(0,s.h-145)/60)
  }
  function launch(s,thrust){
    const solo=s.mission===1
    // A single vertical burn. Releasing thrust commits to a ballistic coast.
    if(solo&&s.phase==='ascent'&&!thrust)change(s,'coast')
    const descending=s.phase==='entry'
    const rate=flightRate(s,solo)
    s.warp=rate
    // Keep vertical integration below 84 ms in the accelerated solo profile.
    const count=Math.ceil(rate/(solo?10:2))
    const loss=solo&&thrust?1-quality(s.pitch-climbTarget(s.time),3,18):0
    const flow=1+.14*loss
    for(let j=0;j<count;j++){
      const dt=DT*rate/count
      s.power=s.phase==='ascent'&&thrust?Math.min(1,s.fuel/(dt*flow)):0
      const m=solo?80000+1600*s.fuel:56000+2000*s.fuel+(s.separated?0:9000)
      // Expand the drag surface as air density increases. Reef the
      // decelerator under load so deployment cannot create a velocity jump.
      const fraction=descending?Math.min(1,Math.max(0,(64000-s.h)/17000)):0
      const k=13.2/m*(1-fraction)+.0052*fraction
      const drag=Math.min(solo?160:109,k*Math.exp(-s.h/8500)*s.vy*s.vy)
      const motor=(solo?6000000:6420000)*s.power/m
      if(!solo&&s.power&&s.h>520){
        const alignment=quality(s.pitch-pitchTarget(s.h),.8,11)
        s.tracked+=dt
        s.tiltMatch+=(alignment-s.tiltMatch)*dt/s.tracked
      }
      // The solo target is the efficient thrust direction. A mismatch
      // wastes propellant and reduces useful lift, even at equal burn time.
      const angle=solo?0:s.pitch*Math.PI/180
      s.orbitalSpeed+=motor*Math.sin(angle)*dt
      const a=motor*Math.cos(angle)*(1-.24*loss)-gravity('earth',s.h)-Math.sign(s.vy)*drag
      s.tiltWaste+=dt*s.power*(flow-1)
      s.fuel=Math.max(0,s.fuel-dt*s.power*flow)
      vertical(s,a,dt)
      if(!solo&&!s.separated&&s.h>=KARMAN){
        if(s.orbitalSpeed<900||Math.abs(s.pitch-55)>13){finish(s,'Missed orbit');break}
        // The track camera needs the start of the unpowered arc even
        // after separation resets stageTime. Keep pad drift independent.
        s.cutoffTime=s.time;s.cutoffHeight=s.h
        s.stagingFuel=s.fuel;s.warp=1;change(s,'staging')
        break
      }
      if(s.phase==='ascent'&&!s.fuel)change(s,'coast')
      if(s.phase==='ascent'&&s.vy<=0&&!s.power){finish(s,'Missed separation');break}
      if(s.phase==='coast'&&s.vy<=0){
        if(!solo&&!s.separated){finish(s,'Missed separation');break}
        if(solo&&s.h<=180){s.warp=1;change(s,'return')}
        else change(s,'entry')
        break
      }
      if(descending&&s.h<=180){s.warp=1;change(s,'return');break}
    }
  }
  function step(s,thrust,steer,buffered=false){
    if(s.phase==='done'||s.phase==='rescue')return
    s.rcs=0
    const tap=buffered||(thrust&&!s.wasDown)
    s.wasDown=!!thrust
    s.stageTime+=DT
    if(s.phase==='ready'){
      if(!thrust&&!tap){s.stageTime=0;return}
      change(s,'ascent')
    }
    s.time+=DT
    if(s.phase==='recovered'){if(tap)startCruise(s);return}
    if(s.phase==='handoff'){
      if(s.stageTime>=2.8)change(s,s.mission===5?'rescue':'injection')
      return
    }
    if(s.phase==='injection'){
      if(!thrust&&!tap)return
      change(s,'transfer')
    }
    if(s.phase==='transfer'){s.rcs=steer;return transfer(s,thrust||tap,steer)}
    if(s.arrived)s.elapsedFlight+=DT
    if(s.phase==='approach'){
      if(s.body!=='iss')return descend(s,steer)
      if(s.stageTime>=entryDuration(s))change(s,'return')
      return
    }
    if(s.phase==='staging'){
      // Engine cutoff is automatic. Only a new press after cutoff fires the
      // latch. A short tap can start and end between two simulation ticks.
      vertical(s,-gravity('earth',s.h),DT)
      if(tap||s.stageTime+1e-9>=splitWindow.end)separate(s,!tap)
      return
    }
    if(s.phase==='separation'){
      s.warp=1
      vertical(s,-gravity('earth',s.h),DT)
      if(s.stageTime>=2.35)change(s,'coast')
      return
    }
    if(s.phase==='ascent'&&s.mission>1&&s.h>105){
      const prior=s.pitch
      s.pitch=Math.min(74,Math.max(0,s.pitch+steer*22*DT))
      // Report the actual turn to the renderer, including the tilt stops.
      s.rcs=Math.sign(s.pitch-prior)
    }
    steering(s,steer)
    if(s.phase==='return')returnStep(s,tap)
    else launch(s,thrust||tap)
  }
  return {make,step,splitWindow,entryDuration,entryCorrection,altitudePlan,hudPlan,padCorrection,climbTarget,pitchTarget,routeInfo,VMAX,checkpoint,gravity,wind,zone,bottom,DT,LIMIT,SAFE_Y,SAFE_X,BURST_TICKS,planets,names,destinations,KARMAN,soloBrake}
})()
if(typeof module!=='undefined')module.exports=Flight
