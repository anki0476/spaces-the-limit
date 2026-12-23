import {landingCue,deadline,discReady,PANEL_TIMES} from 'horizon-physics'
import {HIGH} from 'jump-drive'
// An onboard sonification of the gravity well. Use the game's effects bus
// so the radio mixer can duck the entire soundscape during transmissions.
function instrument(ac,fx,noise,jumping){
  const out=ac.createGain(),sources=new Set()
  out.gain.value=0
  out.connect(fx)
  function source(type){
    const node=type==='noise'?ac.createBufferSource():ac.createOscillator()
    if(type==='noise'){node.buffer=noise;node.loop=true}
    else node.type=type
    sources.add(node)
    node.onended=()=>{sources.delete(node);node.disconnect()}
    return node
  }
  function pan(x){
    if(!jumping||!ac.createStereoPanner)return out
    const p=ac.createStereoPanner()
    p.pan.value=x
    p.connect(out)
    return p
  }
  function voice(type,frequency,destination=out){
    const node=source(type),amp=ac.createGain()
    node.frequency.value=frequency
    amp.gain.value=0
    node.connect(amp).connect(destination)
    node.start()
    return (hz,volume,t)=>{
      node.frequency.setTargetAtTime(hz,t,.085)
      amp.gain.setTargetAtTime(volume,t,.07)
    }
  }
  const bass=voice('sine',55),drone=voice('triangle',110),halo=voice('sine',165,pan(-.73))
  const mirror=jumping&&voice('sine',166,pan(.73)),drift=pan(0)
  const dust=source('noise'),wind=ac.createBiquadFilter(),air=ac.createGain()
  wind.type='bandpass';wind.Q.value=1.8
  air.gain.value=0
  dust.connect(wind).connect(air).connect(drift)
  dust.start()
  function ping(from,to,level,length,delay=0){
    const osc=source('sine'),amp=ac.createGain(),t=ac.currentTime+delay
    osc.connect(amp).connect(out)
    osc.frequency.setValueAtTime(from,t)
    osc.frequency.exponentialRampToValueAtTime(to,t+length*.68)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(level,t+.009)
    amp.gain.exponentialRampToValueAtTime(.0001,t+length)
    osc.start(t);osc.stop(t+length+.01)
  }
  // The same pair of stereo voices follows both boost stages and the
  // tunnel. The warning chirp leads the shift band by about 200 ms.
  let previousPhase,shiftCue=false
  function charge(h,now){
    const phase=h.drivePhase,red=phase==='red',purple=phase==='purple'
    const speed=h.driveSpeed||0,burn=red?1:purple?.76:0
    if(previousPhase!==phase){
      previousPhase=phase
      shiftCue=false
      if(purple)ping(85,246,.14,.43)
      if(red){
        ping(135,42,.22,.55)
        ping(440,880,.081,.26)
      }
      if(phase==='miss')ping(275,62,.13,.45)
    }
    if(purple&&!shiftCue&&h.driveMeter<=HIGH+.08){
      shiftCue=true
      ping(660,880,.115,.18)
      ping(880,1100,.1,.16,.14)
    }
    const tone=165+speed*126+(red?39:0)
    bass(48+speed*23,.062+burn*.076,now)
    drone(96+speed*55,.022+burn*.047,now)
    halo(tone,.005+.022*burn,now)
    mirror(tone+1.6+3*speed,.005+.022*burn,now)
    wind.frequency.setTargetAtTime(245+830*speed,now,.052)
    air.gain.setTargetAtTime(.026+.17*burn+.12*speed,now,.039)
    out.gain.setTargetAtTime(1,now,.065)
  }
  // Drive every envelope from the same clock as the tunnel. Nothing is
  // scheduled ahead, so a resumed jump picks up at the current camera pose.
  function jump(t,now){
    const ramp=(a,b)=>{
      const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
      return u*u*(3-2*u)
    }
    const ignition=ramp(2.7,3.6),tunnel=ramp(3.6,6.8)
    const surge=ramp(2.9,3.26)*(1-ramp(3.32,3.88))
    const rush=ignition*(1-ramp(6.48,6.8))
    const release=ramp(6.8,6.91)*(1-ramp(6.91,7.32))
    const tail=ramp(6.8,7.2)*(1-ramp(7.2,9))
    const engine=1-ramp(2.51,2.91)
    const sweep=2**(ignition*.52+tunnel*1.16)
    const wash=Math.sin(t*2.9+tunnel*6)
    // The center stays anchored to the engine. A detuned stereo pair
    // opens upward around it, then settles to a soft fifth after release.
    const note=165*sweep*(1-.69*ramp(6.8,7.36))+165*engine
    const shine=.007+.02*engine+.024*rush+.009*tunnel*rush+.03*tail
    bass(48+23*engine+15*surge+12*rush-12*release+7*ramp(7.1,7.4),
         .065+.066*engine+.095*surge+.067*rush+.17*release+.046*tail,now)
    drone(108*sweep*(1-.69*ramp(6.8,7.26))+43*engine,.025+.042*engine+.06*surge+.048*rush,now)
    halo(note,shine*(1+.24*wash),now)
    mirror(note+1.2+3.8*rush,shine*(1-.24*wash),now)
    drift.pan?.setTargetAtTime(.45*wash*rush,now,.08)
    wind.frequency.setTargetAtTime(255+820*engine+690*surge+(590+1400*tunnel)*rush+850*release+440*tail,now,.052)
    air.gain.setTargetAtTime(.04+.19*engine+.36*surge+.24*rush+.48*release+.12*tail,now,.04)
    out.gain.setTargetAtTime(1-.8*ramp(8.05,9),now,.07)
  }
  let next=0
  function update(h){
    const now=ac.currentTime
    if(now<next)return
    next=now+1/30
    if(jumping){
      if(h.stage==='ready'||h.stage==='homeDrive')return charge(h,now)
      return jump(h.jumpAge,now)
    }
    if(h.stage==='plunge'||h.stage==='breakout'){
      // Fall in pitch while the disc sweeps past more and more rapidly.
      // Reverse the bend on ignition, letting the motor die with its charge.
      const lit=h.stage==='breakout',u=h.progress
      const pulse=.5+.5*Math.sin(h.stageTime*4+u*u*38)
      const tone=lit?41+39*u:59-24*u,pressure=lit?h.discCharge:.4+.6*u
      bass(tone,.082+pressure*(.075+.047*pulse),now)
      drone(2*tone+4*pressure,.029+.048*pressure,now)
      halo(tone*(lit?4:3.16),.021+.024*pressure,now)
      wind.frequency.setTargetAtTime(lit?850+1260*u:350+1040*u+270*pulse,now,.052)
      air.gain.setTargetAtTime(.045+pressure*(lit?.28:.11+.09*pulse),now,.04)
      out.gain.setTargetAtTime(1,now,.065)
      return
    }
    const d=h.depth,fall=h.stage==='lost'?Math.min(1,h.stageTime/1.7):0
    const pull=55*(1-.28*d*d-.09*h.stress)*(1-.48*fall)
    const pulse=.5+.5*Math.sin(h.time*2.2+h.depth*23)
    const burn=h.nitro>0?1.8:h.power||Number(h.burn)
    // A slowly detuning fifth, engine harmonics and a low pressure pulse.
    // Air rush swells just before the belt and falls away as we pass it.
    const eta=h.belt?.eta??10
    const pass=Math.exp(-3*Math.abs(eta))
    bass(pull,.09+.068*d+.04*pulse*d+.115*h.stress,now)
    drone(pull*2+burn*2.2,.024+.018*d+.035*burn,now)
    halo(pull*(3+.17*d*d),.016+.018*pulse+.018*d,now)
    wind.frequency.setTargetAtTime(340+360*burn+pass*(eta>0?1900:500)+2600*fall,now,.053)
    air.gain.setTargetAtTime(.027+.06*burn+.34*pass+.41*h.flash+.27*fall,now,.038)
    const end=h.stage==='won'?Math.max(0,1-h.stageTime/2.25):fall>.8?0:1
    out.gain.setTargetAtTime(end,now,fall>.8?.018:.13)
  }
  function stop(){
    const t=ac.currentTime
    out.gain.setTargetAtTime(0,t,.01)
    for(const node of sources)node.stop(t+.057)
  }
  return {ping,update,stop}
}

export function makeHorizonAudio(){
  let synth,flight,stage,hits,passed,caption,until,offSince,nextCall,open,warning,damage,wasJumping
  // Evaluate on the flight clock. Never queue a correction to play after
  // the craft has moved, or repeat a transmission when resuming from pause.
  function update(h,{ac,fx,noise,muted,say}){
    const terminal=h&&(h.stage==='lost'||h.stage==='won')
    const expired=terminal&&h.stageTime>2.5
    const audible=h&&ac&&!muted&&!document.hidden&&!expired
    // Drop the jump's entire graph on skip, including its stereo voices.
    const jumping=h?.stage==='jump'||h?.stage==='ready'&&!h.arrived||h?.stage==='homeDrive'||h?.stage==='homeJump'
    if(!audible||flight!==h||jumping!==wasJumping){
      synth?.stop()
      synth=null
    }
    wasJumping=jumping
    if(!h)return ''
    if(flight!==h){
      flight=h;stage='';hits=passed=warning=damage=0;open=false
      offSince=null;nextCall=until=0;caption=''
    }
    if(audible){
      synth??=instrument(ac,fx,noise,jumping)
      synth.update(h)
    }
    const t=h.time+(terminal?h.stageTime:0)
    function call(id,text,rank=2){
      // Attach link quality to this call only. Restore a clean link on
      // escape and leave booster guidance and all other routes untouched.
      const loss=h.homebound?0:stage==='lost'?1:!h.arrived||stage==='won'?0:
        stage==='escape'?Math.min(1,h.depth*1.1):Math.min(1,.65+.32*h.depth+.16*h.stress)
      if(say(id,rank,loss)===false)return
      caption=text;until=t+1.85;nextCall=t+3.5
    }
    if(stage!==h.stage){
      stage=h.stage;offSince=null;until=0
      if(stage==='approach'){
        call('horizonView','Look at that view!',1)
      }else if(stage==='entry'){
        call('coast','Engine cutoff confirmed.',1)
      }else if(stage==='earthEntry'){
        call('entry','Atmospheric entry.',2)
      }else if(stage==='landing'||stage==='earthLanding'){
        open=false
        synth?.ping(520,380,.13,.45)
      }else if(stage==='boarding'){
        for(const [i,f] of [330,440,660].entries())synth?.ping(f,f,.14,.8,i*.16)
      }else if(stage==='deck'){
        synth?.ping(660,880,.16,.44)
        if(!h.armed)call('release','Release thrust.',3)
      }else if(stage==='escape'){
        synth?.ping(64,178,.24,1.35)
        synth?.ping(110,220,.115,1.05,.14)
        nextCall=t+1.1
      }else if(stage==='plunge'){
        warning=0
        synth?.ping(165,44,.16,1.1)
      }else if(stage==='breakout'){
        synth?.ping(105,39,.2,.52)
        synth?.ping(110,330,.09,.68,.06)
      }else if(stage==='won'){
        for(const [i,f] of [220,330,440,554,659].entries())synth?.ping(f,f,.12,1.27,i*.115)
        call('success5','Oh, you brought her home!',4)
      }else if(stage==='lost'){
        synth?.ping(215,28,.24,1.7)
        if(h.capture!=='mira')call('horizonLost','We lost the vehicle.',4)
      }
    }
    const second=Math.ceil(deadline(h)-1e-9)
    if(stage==='plunge'&&!warning){
      // Save the first two notes for the exact moment a double tap can fire.
      if(discReady(h)){
        warning=second
        synth?.ping(660,660,.14,.19)
        synth?.ping(990,990,.13,.25,.15)
      }
    }else if(!terminal&&stage!=='boarding'&&second>0&&second<=5&&second!==warning){
      warning=second
      synth?.ping(920,720,.12,.21)
    }
    if(stage==='boarding'&&damage<PANEL_TIMES.length&&h.stageTime>=PANEL_TIMES[damage]){
      damage++
      synth?.ping(450,47,.21,.34)
      synth?.ping(1140,155,.095,.18,.042)
    }
    if(stage==='approach'&&h.passed!==passed){
      passed=h.passed
      if(h.hits>hits){
        hits=h.hits
        synth?.ping(146,36,.39,.76)
        synth?.ping(87,32,.3,.48,.065)
      }else{
        const f=330*2**(passed/12)
        synth?.ping(f,f,.14,.48)
        synth?.ping(f*1.5,f*1.5,.11,.55,.12)
      }
    }
    if((stage==='landing'||stage==='earthLanding')&&landingCue(h).urgent&&!open){
      open=true
      call('brake','Hold brake.',3)
      synth?.ping(640,640,.19,.37)
      synth?.ping(960,960,.17,.44,.11)
    }
    if(stage==='approach'||stage==='escape'&&(!h.canCoast||h.burn)){
      const aim=stage==='approach'&&h.belt&&h.belt.eta>0&&h.belt.eta<2.2?h.belt.x:h.target
      const error=aim-h.x
      if(Math.abs(error)>h.tolerance&&Math.sign(error)!==h.steer)offSince??=t
      else offSince=null
      if(t>=nextCall){
        if(stage==='escape'&&!h.burn)call('thrust','Resume thrust.',3)
        else if(offSince!==null&&t-offSince>.4){
          if(error>0)call('right','Steer right.')
          else call('left','Steer left.')
        }
      }
    }
    if(stage==='won'&&h.stageTime>=4.7&&h.stageTime<6.6)return 'Engine shutdown confirmed.'
    return t<until?caption:''
  }
  return {update}
}
