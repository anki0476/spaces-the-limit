// Keep guidance tied to the pilot's clock. No delayed queue of stale instructions.
function createDirector(F, transmit){
  let phase, mark, spoken, last, course, since, warned, alignedAt
  function reset(){
    phase='ready';mark=0
    spoken=new Set()
    last=Object.create(null)
    course='';since=0;warned=false;alignedAt=0
  }
  reset()
  const failures={
    'Missed orbit':'missedOrbit','Missed separation':'missSep',
    'Missed gate':'missedGate','Missed approach':'missedGate','Too fast to capture':'overspeed',
    'Hard landing':'impact','Off target':'miss','Too much drift':'slide',
    'Approach too fast':'lostDock','Missed port':'lostDock','Transfer fuel spent':'empty'
  }
  function update(s,plan,steer){
    if(s.phase==='ready')return
    const t=s.time,solo=s.mission===1,earth=s.body==='earth',dock=s.body==='iss'
    const p=F.planets[s.body],age=s.stageTime
    const changed=phase!==s.phase,passed=s.mark>mark
    phase=s.phase;mark=s.mark
    // 0 status, 1 milestones, 2 corrections, 3 time-critical, 4 terminal.
    function say(id,rank=0,interval=Infinity,group=id){
      if(last[group]!=null&&t-last[group]<interval)return false
      if(transmit(id,rank)===false)return false
      last[group]=t
      return true
    }
    function once(id,rank=0){
      const key=s.body+'/'+phase+'/'+id
      if(spoken.has(key))return
      if(say(id,rank,0))spoken.add(key)
    }
    if(changed||passed){
      course='';warned=false
      if(changed){
        if(phase==='done'){
          say(s.success?'success'+s.mission:failures[s.result]||'failed',4,0)
          return
        }
        if(phase==='ascent'&&age<.4)say('liftoff',3)
        if(phase==='separation')say('sep',3)
        if(phase==='coast'&&solo&&s.fuel&&t<9.7)say('coast',1)
        if(phase==='entry')say('apex',1)
        if(phase==='return'&&earth&&s.h>120)say('return',1)
        if(phase==='recovered')say('recovered',4)
        if(phase==='approach')say('arrival'+s.mission,3)
      }
    }
    if(phase==='done'||phase==='recovered')return
    if(phase==='handoff'){
      // A quick Continue can follow touchdown before its call has finished.
      if(age<2.2)once('handoff'+s.mission,1)
      return
    }
    if(!s.fuel){
      once('empty',3)
      return
    }
    // Only speak after the error persists, and stay quiet during correction.
    // Every new ring starts with an intentional offset, not a tracking fault.
    let correction='',within=false,urgent=false
    if(phase==='ascent'){
      if(s.h>39&&age<5)once(solo?'climb':'pitch')
      if(solo){
        if(plan.cue==='risk'&&t-(last.cut??0)>1)once('reserve',2)
        else if(plan.burnLeft<=.56)once('cut',3)
        else if(plan.burnLeft<2.48&&plan.burnLeft>1.94)once('cutSoon',1)
      }else{
        const err=F.pitchTarget(s.h)-s.pitch
        if(!s.power&&s.h>20)say('thrust',2,3)
        if(Math.abs(err)>6&&Math.sign(err)!==steer)correction=err>0?'pitchRight':'pitchLeft'
        within=Math.abs(err)<2.25
      }
    }else if(phase==='coast'||phase==='entry'){
      if(phase==='coast'&&solo&&s.h>=F.KARMAN)once('space',1)
      if(phase==='entry'&&s.peak>=F.KARMAN&&s.h<F.KARMAN&&s.h>16000)once('entry')
      // Watch the first attitude jet fire. Short hops never reach this turn.
      if(earth&&phase==='entry'&&s.peak>=31000&&s.h<=13800&&s.h>9300&&s.vy<0)once('jets')
      if(solo){
        const dir=F.padCorrection(s)
        if(dir&&dir!==steer)correction=dir>0?'right':'left'
        within=!dir
      }
    }else if(phase==='transfer'){
      const r=F.routeInfo(s)
      if(!r.final&&s.mark===1&&s.elapsedFlight-s.crossedAt>.42&&s.elapsedFlight-s.crossedAt<.75&&
        (Math.abs(r.lead)<=r.width||Math.sign(r.lead)===steer))once('gate')
      // The final brake window can be less than half a second after a gate.
      const crossing=(r.z-s.progress)/Math.max(s.speed,.01)
      if(!r.final&&s.mark+1===r.track.marks.length&&s.wasDown&&s.speed>r.track.limit&&crossing<.76){
        once('release',3)
        return
      }
      if(r.final){
        if(!s.canBrake){say('release',3,2.25);return}
        if(s.nudge||s.speed<1.2){
          if(!s.wasDown)say('forward',2,3)
          return
        }
        if(s.speed<=r.track.limit){
          if(s.wasDown&&crossing>1.1)say('stopBraking',3,2)
        }else if(r.brakeIn<.68){
          urgent=true
          if(!s.power&&(crossing>1||last.brake==null))say('brake',3,2.4)
        }
      }
      if(Math.abs(r.lead)>r.width&&Math.sign(r.lead)!==steer)correction=r.lead>0?'right':'left'
      within=Math.abs(r.lead)<(r.final?1.35:1.9)
    }else if(phase==='approach'&&!dock){
      const u=age/F.entryDuration(s)
      if(u>.29&&u<.5)once(s.body==='mars'?'heat':'deorbit')
      if(u>.72&&u<.84)once('approach')
      const dir=F.entryCorrection(s)
      if(dir&&dir!==steer)correction=dir>0?'right':'left'
      within=!dir
    }else if(phase==='return'){
      const zone=F.zone(s),high=s.h>zone
      const dir=solo?F.padCorrection(s):Math.abs(s.x)>p.limit?-Math.sign(s.x):
        Math.abs(s.vx)>p.drift?-Math.sign(s.vx):0
      if(dir&&dir!==steer)correction=dir>0?'right':'left'
      within=!dir
      if(!dir&&Math.abs(s.vx)>p.drift&&high&&age>.5&&!steer)say('highDrift',1,4)
      const eta=(s.h-zone)/Math.max(.1,-s.vy)
      // Only react to a real sequence of braking pulses. Keep quiet on a
      // missed burn, lateral error, held brake or last-second rescue.
      if(earth&&!high&&!dir&&s.pulses>=2&&s.h>16&&s.h<33&&s.vy<-4&&s.vy>-24&&
         (!s.wasDown||s.burst)&&t-s.lastTapAt<.55)once('burning')
      if(!dock&&high&&eta<2.1&&eta>1.55&&s.vy<0&&!s.pulses)once('prepare')
      if(dock){
        if(s.vy>-.23&&!s.burst)say('dockSlow',2,3.5)
        if(s.vy<-.55){
          if(high&&s.h<13&&!s.pulses)once('docking')
          if(!high&&!s.burst)say('dockBrake',3,2.9)
        }
      }else if(!s.burst){
        if(s.wasDown&&!high){
          say('held',3,3)
          urgent=true
        }else if(!s.pulses&&s.vy<-p.safe&&(solo?plan.tapIn<=.21:eta<=.16)){
          once('tap',3);urgent=true
        }else if(!high&&s.h>3&&s.vy<-p.safe*1.35&&t-(s.lastTapAt??0)>.88){
          say('fast',2,2.8)
        }
      }
    }
    if(correction!==course){
      course=correction;since=t
    }
    if(!within)alignedAt=t
    if(urgent)return
    if(correction&&t-since>.36){
      if(say(correction,2,2.7,'course'))warned=true
    }else if(warned&&within&&t-alignedAt>.68&&phase!=='return'){
      if(t-last.course<3.4)say('steady',0,6)
      warned=false
    }
  }
  return {update,reset}
}
if(typeof module!=='undefined')module.exports={createDirector}

// Decode the two offline banks once, then play short slices
// on the same audio clock as the engine and guidance tones.
function createRadioMixer(ac,bus,fx,noise,bank,score,crowd=bus){
  let current=null,room=null,applause=null
  function decode(audio){
    // Audio unlock runs inside the first input handler. Avoid building
    // an intermediate array of individual characters for the entire bank.
    let bytes
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(audio)
    else{
      const raw=atob(audio)
      bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    }
    return ac.decodeAudioData(bytes.buffer).catch(()=>null)
  }
  const decoded=decode(bank.audio)
  // The countdown never has to wait for the room microphone.
  decode(bank.applause.audio).then(buffer=>{applause=buffer})
  // The broadcast mics stay open and full range. The short reflections are
  // from the same room as the crowd. Keep the words centered for mono booths.
  const presenters=new Set(['liftoff','space','sep','jets','burning','recovered',
                            'success1','success2','success3','success4','success5'])
  // Recut the clean second phrases of four takes for the flyby. Offsets
  // are local to their source clips and include the mixer's 45 ms handle.
  function excerpt(id,from,to=bank.clips[id]?.[1]){
    const clip=bank.clips[id]
    return clip&&[clip[0]+from-.045,to-from+.045]
  }
  const flyby={
    handoff5:excerpt('handoff2',.52,1.73),  // Telemetry locked.
    horizonView:excerpt('space',1.07),     // Look at that view!
    horizonLost:excerpt('impact',1.05),    // We lost the vehicle.
    success5:excerpt('success1',.87),      // Oh, you brought her home!
    signoff5:bank.clips.signoff1
  }
  function boothMic(source,channel){
    const voice=source.connect(filter('highpass',103,-2))
      .connect(filter('peaking',2750,.78,2.3))
    voice.connect(channel)
    const wall=voice.connect(filter('lowpass',3850,-2))
    for(const [lag,gain] of [[.022,.112],[.041,.071],[.063,.048]]){
      const delay=ac.createDelay(.08),level=ac.createGain()
      delay.delayTime.value=lag
      level.gain.value=gain
      wall.connect(delay).connect(level).connect(channel)
    }
  }
  // Model the transmitter and the receiver separately. Only the voice goes
  // through the overloaded mic amp. A weak signal lets receiver noise through.
  const curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/1024-1
    return .39*(Math.tanh(4.8*x+.10)-Math.tanh(.10))
  })
  function filter(kind,hz,q,gain=0){
    const f=ac.createBiquadFilter()
    f.type=kind;f.frequency.value=hz;f.Q.value=q;f.gain.value=gain
    return f
  }
  // Packet flutter at Vesper. Keep a parallel, unmodulated speech band
  // underneath the distorted link, particularly for short steering calls.
  // The noise bursts use the same cancellable source as the radio hiss.
  function damagedLink(source,channel,flutter,signal,air,start,end,loss,urgent){
    const clear=ac.createGain(),echo=ac.createDelay(.08),returnLevel=ac.createGain()
    clear.gain.value=(urgent?.47:.33)*loss
    source.connect(filter('highpass',220,-2)).connect(filter('lowpass',4550,-1)).connect(clear).connect(channel)
    echo.delayTime.value=.049
    returnLevel.gain.value=.23*loss
    signal.connect(echo).connect(filter('bandpass',1460,.65)).connect(returnLevel).connect(channel)
    const cut=urgent?.79:1
    const strength=loss*cut
    const floor=(.048+.046*strength)*Math.sqrt(ac.sampleRate/24000)
    const level=1-.16*loss
    const delay=.003
    flutter.delayTime.setValueAtTime(delay,start)
    // Vary the delay instead of the sample rate. A command keeps its
    // original duration even as its pitch lurches in and out of tune.
    for(let t=start+.013;t<end;t+=.011+.017*Math.random()){
      const jitter=(Math.random()-.5)*.00384+.00058*Math.sin((t-start)*53)
      flutter.delayTime.linearRampToValueAtTime(delay+strength*jitter,t)
    }
    signal.gain.setValueAtTime(level,start)
    air.gain.setValueAtTime(floor*3.3,start)
    air.gain.exponentialRampToValueAtTime(floor,start+.043)
    for(let t=start+.065;t<end-.119;t+=.054+Math.random()*(.091-.048*strength)){
      const depth=(.52+.45*Math.random())*strength
      const span=.012+Math.random()*.021
      signal.gain.setValueAtTime(level,t)
      signal.gain.linearRampToValueAtTime(level*(1-depth),t+.003)
      signal.gain.linearRampToValueAtTime(level*(1-.68*depth),t+span)
      signal.gain.linearRampToValueAtTime(level,t+span+.009)
      // A double burst with independent timing, bracketing each dropout.
      air.gain.setValueAtTime(floor,t)
      air.gain.linearRampToValueAtTime(floor*(1+depth*7.3),t+.001)
      air.gain.exponentialRampToValueAtTime(floor,t+.006)
      air.gain.linearRampToValueAtTime(floor*(1+depth*4.5),t+span)
      air.gain.exponentialRampToValueAtTime(floor,t+span+.008)
    }
    return floor
  }
  function transmission(source,channel,start,end,urgent,loss){
    const mic=ac.createWaveShaper()
    mic.curve=curve;mic.oversample='2x'
    const flutter=ac.createDelay(.01),signal=ac.createGain()
    const receiver=filter('highpass',325,-2)
    source.connect(filter('highpass',295,-2)).connect(filter('peaking',1520,1.25,3.1))
      .connect(mic).connect(flutter).connect(signal).connect(receiver)
    receiver.connect(filter('peaking',1040,1.8,2.7))
      .connect(filter('lowpass',3330,-1)).connect(filter('lowpass',3140,-2)).connect(channel)
    const hiss=ac.createBufferSource(),air=ac.createGain()
    hiss.buffer=noise;hiss.loop=true
    hiss.connect(filter('bandpass',2020,.71)).connect(air).connect(receiver)
    let floor
    if(loss>0){
      floor=damagedLink(source,channel,flutter,signal,air,start,end,loss,urgent)
    }else{
      // Change propagation delay by fractions of a millisecond. Unlike changing
      // playbackRate this keeps the countdown and short cutoffs on the same clock.
      flutter.delayTime.setValueAtTime(.002,start)
      for(let t=start+.023;t<end;t+=.017+Math.random()*.019){
        flutter.delayTime.linearRampToValueAtTime(.002+(Math.random()-.5)*.00056,t)
      }
      floor=.048*Math.sqrt(ac.sampleRate/24000)
      air.gain.setValueAtTime(floor*3.7,start)
      air.gain.exponentialRampToValueAtTime(floor,start+.052)
      // Scattered, short signal dips with a little crackle in each gap.
      // A short warning must never lose the consonant that tells you what to do.
      signal.gain.setValueAtTime(1,start)
      for(let t=start+.15+Math.random()*.11;t<end-.12;t+=.15+Math.random()*.26){
        const depth=(urgent?.10:.19)+Math.random()*(urgent?.12:.23)
        signal.gain.linearRampToValueAtTime(1,t)
        signal.gain.linearRampToValueAtTime(1-depth,t+.006)
        signal.gain.linearRampToValueAtTime(.93+Math.random()*.12,t+.026)
        air.gain.linearRampToValueAtTime(floor,t)
        air.gain.linearRampToValueAtTime(floor*(1+depth*4),t+.004)
        air.gain.linearRampToValueAtTime(floor,t+.022)
      }
    }
    air.gain.linearRampToValueAtTime(floor,end-.066)
    air.gain.linearRampToValueAtTime(floor*3.16,end-.047)
    air.gain.exponentialRampToValueAtTime(.001,end)
    hiss.start(start,Math.random()*.85);hiss.stop(end)
    return hiss
  }
  // A murmur on the actual burn, a roar only after contact, then a brief
  // window where the room is the only thing on the air.
  function audience(id,start,end,signoff){
    const name=id.startsWith('success')?'success':id
    const clip=bank.applause.clips[name]
    if(!clip||!applause)return
    const [offset,duration]=clip
    const time=start+({liftoff:.43,sep:.42,jets:0,burning:.07,recovered:.16,success:.17})[name]
    const source=ac.createBufferSource(),level=ac.createGain()
    source.buffer=applause
    source.connect(level).connect(crowd)
    const [under,open]={jets:[.32,.49],burning:[.44,.74],success:[.94,1.52]}[name]||[.78,1.32]
    level.gain.setValueAtTime(under,time)
    level.gain.setTargetAtTime(open,end-.14,.095)
    if(signoff)level.gain.setTargetAtTime(.6,signoff-.13,.08)
    const reaction=room={source,level}
    source.onended=()=>{
      level.disconnect()
      if(room===reaction)room=null
    }
    source.start(time,offset,duration)
  }
  function stop(handoff=false){
    // Applause can outlast its call. New instructions, pause, retry and mute
    // all close that microphone, even before the first clap is due.
    if(room){
      const t=ac.currentTime
      room.level.gain.cancelScheduledValues(t)
      // A pilot may press Continue while the team is still cheering.
      // Let the tail fall under the transfer call, keeping it cancellable.
      room.level.gain.setTargetAtTime(0,t,handoff?.14:.014)
      room.source.stop(t+(handoff?.72:.075))
      if(!handoff)room=null
    }
    const old=current
    current=null
    if(!old)return
    const t=ac.currentTime
    for(const {source,channel,hiss} of old.voices){
      channel.gain.cancelScheduledValues(t)
      channel.gain.setTargetAtTime(0,t,.004)
      source.stop(t+.019)
      hiss?.stop(t+.019)
    }
    fx.gain.cancelScheduledValues(t)
    fx.gain.setTargetAtTime(1,t,.09)
    score?.clearSpeech()
  }
  function play(id,priority=0,loss=0){
    const clip=bank.clips[id]||flyby[id]
    if(!clip)return false
    // One voice at a time. Routine reports never cut off an instruction.
    if(current&&priority<4&&(priority<2||priority<=current.priority&&priority!==3))return false
    stop(id.startsWith('handoff'))
    const call=current={priority,voices:new Set()}
    decoded.then(buffer=>{
      if(call!==current)return
      if(!buffer){current=null;return}
      function speak([offset,length],time,live){
        const source=ac.createBufferSource(),channel=ac.createGain()
        const duration=length-.09,end=time+duration
        source.buffer=buffer
        channel.gain.value=live?1.28:1.23
        channel.connect(bus)
        const voice={source,channel}
        if(live)boothMic(source,channel)
        else voice.hiss=transmission(source,channel,time,end,priority>=3,loss)
        call.voices.add(voice)
        source.onended=()=>{
          channel.disconnect()
          call.voices.delete(voice)
          if(current===call&&!call.voices.size)current=null
        }
        source.start(time,offset+.045,duration)
        score?.speech(time,end)
        return end
      }
      const start=ac.currentTime+.012
      const end=speak(clip,start,presenters.has(id))
      // A quiet technical confirmation as the camera pulls wide. Schedule on
      // the audio clock so a retry can cancel the voice AND the receiver noise.
      const closing=id.startsWith('success')&&(bank.clips['signoff'+id.slice(-1)]||flyby['signoff'+id.slice(-1)])
      const signoff=closing&&Math.max(start+4.7,end+1.18)
      if(closing)speak(closing,signoff,false)
      fx.gain.cancelScheduledValues(start)
      fx.gain.setTargetAtTime(.39,start,.018)
      fx.gain.setTargetAtTime(1,end,.115)
      audience(id,start,end,signoff)
    })
    return true
  }
  return {play,stop}
}
