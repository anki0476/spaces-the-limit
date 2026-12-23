// Clear Skies • an original score for Space's the Limit.
// All notes and instrument spectra are local. One musical bar is planned at a
// time. The audio clock places each attack, independently of simulation warp.
const atmosphereEdge=typeof Flight==='undefined'?100000:Flight.KARMAN
function musicCue(s,menu,countdown,rollout){
  if(menu)return menu===5?'horizon':'title'
  if(rollout)return 'rollout'
  switch(s.phase){
    case 'ready':return countdown?'countdown':'title'
    case 'ascent':return s.h>=atmosphereEdge?'space':'launch'
    case 'staging':case 'separation':case 'handoff':case 'injection':case 'transfer':return 'space'
    case 'coast':return s.separated||s.h>=atmosphereEdge?'space':s.vy>0?'launch':'entry'
    // The simulation starts 'entry' at apogee. Stay in orbit acoustically
    // until the vehicle actually crosses the atmospheric boundary.
    case 'entry':return s.h>=atmosphereEdge?'space':'entry'
    case 'approach':return s.body==='iss'?'dock':'entry'
    case 'return':return s.body==='iss'?'dock':'final'
    case 'recovered':return 'landing'
    case 'done':return s.success?'landing':'loss'
    case 'rescue':return ({jump:'jump',landing:'final',boarding:'dock',deck:'dock',escape:'launch',
      plunge:'plunge',breakout:'breakout',homeDrive:'space',homeJump:'jump',
      earthEntry:'entry',earthLanding:'final'})[s.horizon?.stage]||'horizon'
    default:return 'title'
  }
}

const scoreTempo={title:72,rollout:84,countdown:60,launch:108,space:58,entry:136,
  final:96,dock:78,landing:83,loss:64,horizon:56,jump:112,plunge:80,breakout:120}

// Bass, fifth and three upper voices. Open voicings keep the midrange free for
// the radio. The rising G–D–A call from Pine Ridge resolves in G major at home.
const harmony={
  g:[31,43,58,62,69],eb:[27,46,55,62,65],bb:[34,41,57,62,65],
  f:[29,41,57,60,67],c:[36,43,55,63,70],d:[38,45,57,62,67],
  gs:[31,43,55,62,69],home:[31,43,59,62,69],sun:[36,43,59,64,67],
  air:[34,41,60,65,69],mist:[27,39,58,62,67],dark:[31,38,50,56,62],
  deep:[27,39,55,58,64],ice:[32,39,51,60,67],dawn:[38,45,54,62,69]
}
const sequence={
  title:'gs eb bb f g c mist d',
  rollout:'g mist c d',
  countdown:'gs',
  launch:'g eb bb f c eb g d',
  space:'air mist g f bb c eb d',
  entry:'g g eb c g f eb d',
  final:'gs d mist d',dock:'air bb sun d',
  landing:'home sun gs d sun dawn home home',
  loss:'g mist',
  jump:'gs d',
  plunge:'dark deep ice',
  breakout:'gs d sun d',
  horizon:'dark ice dark deep dark mist ice dark'
}
function scoreBar(cue,bar){
  const line=sequence[cue].split(' '),i=bar%line.length
  const [bass,low,a,b,c]=harmony[line[i]]
  const notes=[]
  function add(at,voice,key,beats,gain,pan=0){
    notes.push({at,voice,key,beats,gain,pan})
  }
  function bed(volume,voice='strings'){
    add(0,'pedal',bass,4.04,volume*.82)
    add(0,voice,low,4.14,volume*.47,-.22)
    add(.03,voice,a,4.04,volume*.38,.32)
    add(.06,voice,b,4.13,volume*.35,-.42)
    add(.11,voice,c,3.95,volume*.23,.21)
  }
  function call(keys,voice,volume){
    keys.forEach(([at,key,length],j)=>add(at,voice,key,length,volume*(j===0?1:.83),j%2?.2:-.12))
  }
  function drum(at,volume,high=false){
    add(at,'drum',high?43:35,1,volume,high?.22:-.06)
  }
  switch(cue){
    case 'title':{
      bed(.119)
      const motif=[
        [[.36,67,2.8],[2.5,74,2],[3.5,81,2]],
        [[1,79,2.4],[2.75,74,1.6]],
        [[.5,65,2.7],[2,72,1.6],[3,74,1.7]],
        [[1.25,69,2.7]],
        [[0,67,3],[2,74,2],[3.5,81,1.8]],
        [[.5,82,2.4],[2,79,2],[3,75,2]],
        [[.5,74,3],[2.5,70,2]],
        [[.5,69,2.4],[2.5,62,2]]
      ]
      call(motif[i],bar%16<8?'felt':'glass',.102)
      if(i>=4)add(0,'horn', [55,60,58,57][i-4],3.66,.054,-.18)
      if(!(bar%2))add(.25,'glass',c+12,3,.03,.63)
      break
    }
    case 'rollout':
      bed(.096)
      for(let k=0;k<4;k++)add(k,'bow',k===2?b-12:low,.75,.076,-.3)
      drum(0,.105)
      add(1,'horn',a,2.6,.064,.19)
      break
    case 'countdown':
      // Three seconds on the pad. Leave the downbeats to the spoken numbers.
      for(let k=0;k<3;k++){
        drum(k,.14+k*.054)
        add(k+.28,'rim',50+k*3,.44,.072+k*.022,-.12)
        for(let j=0;j<2**k;j++)add(k+.5+.46*j/(2**k),'tick',60,.1,.068+k*.025,j%2?.35:-.35)
      }
      add(.04,'pedal',31,2.95,.08)
      add(.19,'rise',60,2.81,.138)
      add(.16,'strings',62,2.82,.069,.15)
      break
    case 'launch':{
      // The G–D–A call is now a brass duet. Triplets keep the climb moving
      // while each new instrument enters under the previous one's long note.
      const lift=Math.min(1,.72+bar*.12)
      add(0,'pedal',bass,4.04,.125)
      add(.12,'strings',a,3.94,.052,.39)
      drum(0,.24)
      drum(2,.17,true)
      if(i%2)drum(3.67,.13,true)
      const pattern=[low,b-12,a,b,a,b-12,low,b-12,a,c,b,a]
      pattern.forEach((p,k)=>add(k/3,'bow',p,.31,(k%3?.078:.13)*lift,k%2?.32:-.3))
      const brass=[[[0,55,1.4],[1.5,62,1.23],[2.8,69,1.27]],[[0,67,3.7]],
        [[0,65,2.4],[2.5,62,1.3]],[[0,60,1.6],[1.5,57,2.4]],
        [[0,60,2],[2,63,1.7]],[[0,62,2.4],[2.5,58,1.4]],
        [[0,55,1.4],[1.5,62,1.23],[2.8,69,1.27]],[[0,67,2],[2,66,1.9]]]
      call(brass[i],'horn',.165*lift)
      for(const [at,key,len] of brass[i])add(at+.06,'brass',key+12,len,.073*lift,-.35)
      if(i>0)add(.12,'strings',c+12,3.85,.045*lift,-.25)
      if(i===3||i===7)add(2,'rise',60,2,.092)
      break
    }
    case 'space':{
      // Let the pulse dissolve. Widely spaced chimes and two ranks of pipes
      // breathe in long phrases, with no percussion or repeated ostinato.
      add(0,'organ',bass,4.28,.115)
      add(.04,'organ',a,4.31,.074,-.35)
      add(.21,'organ',b,4.16,.08,.26)
      add(.42,'organ',c,3.88,.055,.12)
      const upper=[77,74,79,81,82,79,74,69][i]
      add(.24,'glass',upper,3.86,.084,.23)
      const keys=[b+12,c+12,upper+12,a+12]
      const times=i%2?[.62,1.3,2.95,3.65]:[.16,.64,1.46,3.21]
      times.forEach((at,k)=>add(at,'chime',keys[k],2.78,[.116,.085,.05,.066][k],[-.54,.1,.61,-.2][k]))
      if(i%2)add(1.35,'glass',b+12,2.7,.05,-.45)
      break
    }
    case 'entry':{
      // A low, syncopated 3+3+2 rhythm gathers under the fading organ.
      // Leave the bright middle register empty for the controller.
      const build=bar===0?.69:1
      const pattern=[low,low+12,low,b-12,b,low+12,low,low+12]
      for(let k=0;k<8;k++){
        const accent=k===0||k===3||k===6
        add(k*.5,'pulse',pattern[k],accent?.64:.32,(accent?.19:.088)*build,k%2?.22:-.14)
        if(k%2||bar>0)add(k*.5+.23,'tick',60,.14,(k%2?.112:.062)*build,k%2?.55:-.55)
      }
      for(const at of [0,1.5,3])drum(at,(at?.16:.235)*build,at===1.5)
      add(1,'rim',53,.46,.091*build,.21)
      add(3,'rim',46,.66,.102*build,-.28)
      add(0,'fall',bass+12,3.91,.093)
      // This line descends out of the pipes and then hangs above the
      // percussion, continuing into the quieter final approach.
      add(.13,'strings',[74,69,70,67,74,72,70,69][i],4.15,.062,.26)
      add(.23,'strings',low,3.91,.063,-.32)
      if(i%2)add(2,'rise',60,2,.068)
      break
    }
    case 'final':
      // Strip the re-entry pattern down to two soft heartbeats, so pilots
      // can pick out the brake cue even with a low music setting.
      for(const at of [0,1.5,3]){
        add(at,'heartbeat',41,.54,.242)
        add(at+.32,'heartbeat',38,.46,.162)
      }
      add(.03,'strings',a,4.06,.059,-.32)
      add(.17,'strings',b+12,3.95,.043,.36)
      add(.35,'pedal',bass,3.78,.074)
      break
    case 'dock':
      // An orbital rendezvous never goes through the atmosphere.
      add(0,'organ',low,4.24,.102,-.15)
      add(.18,'glass',c,3.72,.064,.16)
      for(let j=0;j<4;j++){
        add(j,'felt',j%2?b:a,1.02,.077,j%2?.33:-.33)
        add(j+.5,'tick',60,.19,.063)
      }
      add(.5,'chime',b+12,2.45,.066,.46)
      break
    case 'landing':{
      // Change the suspended G to major immediately. The strings answer
      // the ascent in the upper register as the sound of the engines dies.
      if(bar>=8){
        bed(.065,'organ')
        if(!(bar%2))add(.5,'felt',b+12,3,.062,.3)
        break
      }
      const answer=[[[0,71,1.22],[1.25,74,1.18],[2.5,79,1.68]],[[0,76,2.7],[2.75,72,1.31]],
        [[0,74,3.96]],[[0,69,2.37],[2.5,74,1.56]],[[0,76,1.62],[1.75,79,2.27]],
        [[0,81,1.92],[2,78,2]],[[0,79,4]],[[0,74,3.37]]]
      call(answer[i],'strings',.146)
      add(0,'pedal',bass,4.1,.126)
      add(.02,'choir',a,4.16,.082,.26)
      add(.09,'strings',c,3.85,.081,-.26)
      add(.12,'strings',b,4.05,.064,.42)
      if(i===0||i===6){
        add(0,'shimmer',60,3.5,.15)
        add(.05,'chime',83,3.7,.07,.32)
      }
      const harp=[low,a,b,c,b+12,c+12]
      harp.forEach((key,k)=>add([0,.36,.72,1.17,2,3.33][k],'felt',key,1.72,k<4?.084:.066,-.5+k*.2))
      break
    }
    case 'loss':
      if(bar<2){bed(.069);add(0,'felt',i?51:55,3,.095)}
      break
    case 'jump':
      add(0,'organ',low,4.08,.08,.12)
      add(.06,'rise',60,3.94,.145)
      for(let k=0;k<16;k++)add(k/4,'bow',[low,a,b,c][k%4],.23,.073+k*.002,k%2?.55:-.55)
      break
    case 'plunge':
      // One three-second bar to arming. Leave space for the two-note signal.
      add(0,'abyss',bass+12,4.18,.118,-.19)
      add(.12,'fall',a,3.66,.124,.22)
      for(const at of [0,1.16,2.1,2.85,3.44])add(at,'heartbeat',41,.47,.19)
      break
    case 'breakout':
      add(0,'organ',low,4.18,.103,-.19)
      add(.15,'strings',c,3.91,.071,.29)
      drum(.1,.19)
      for(let k=0;k<12;k++)add(k/3,'bow',[low,a,b,c][k%4],.31,.09,k%2?.34:-.34)
      call([[.42,a,1.12],[1.66,b,1.04],[2.81,c,1.27]],'horn',.095)
      break
    case 'horizon':
      // A long, bending bass and a distant vocal interval. The uneven gaps
      // between impacts deliberately resist the launch and descent rhythms.
      add(0,'abyss',bass+12,4.4,.174,-.11)
      add(.04,'pedal',bass,4.28,.119)
      add(.41,'choir',a,3.87,.093,.46)
      add(1.33,'choir',b,2.81,.062,-.43)
      if(!(bar%2)){
        add(.14,'fall',low+12,3.72,.132,.12)
        add(.21,'rise',60,3.72,.081)
      }else{
        drum(.41,.254)
        add(2.83,'rim',40,1.08,.153,.48)
      }
      break
  }
  return notes.sort((x,y)=>x.at-y.at)
}

// Preserve the softer final approach without losing it beneath brake pulses.
const cueLevels={title:1.24,countdown:1.09,launch:1.1,space:.87,entry:1.12,final:1.5,landing:1.19,jump:1.2}

// Tail, entrance and room send per destination, in seconds and linear gain.
// Pulse-driven sections stay close. The same room opens up around the pipes.
const transitions={
  title:[.49,.36,1],rollout:[.46,.35,.65],countdown:[.52,.26,.36],
  launch:[.36,.32,.82],space:[.62,.53,1.44],entry:[.68,.53,.46],
  final:[.58,.36,.58],dock:[.55,.39,1.1],landing:[.52,.38,1.18],
  loss:[.33,.28,1],horizon:[.63,.55,1.26],jump:[.55,.4,.86],
  plunge:[.39,.29,.68],breakout:[.4,.26,1.04]
}

// Sustain a pitch shared by the outgoing chord and the new opening chord.
// It is played in the old timbre so the new rhythm can form underneath it.
function sharedTone(from,bar,to){
  const voices={title:'strings',rollout:'strings',countdown:'pedal',launch:'horn',
    space:'organ',entry:'pedal',final:'strings',dock:'organ',landing:'strings',
    horizon:'choir',jump:'organ',plunge:'pedal',breakout:'organ'}
  if(!voices[from]||!voices[to])return null
  const line=sequence[from].split(' ')
  const chord=harmony[line[bar%line.length]]
  const next=harmony[sequence[to].split(' ')[0]]
  const pitch=next.find(key=>chord.some(prev=>(key-prev)%12===0))
  if(pitch===undefined)return null
  const voice=voices[from]
  const floor=voice==='pedal'?36:52
  return {voice,key:floor+(pitch-floor+60)%12,gain:.078,pan:-.17}
}

// Harmonics, attack and release (seconds), plus tuning offsets (cents) for
// individual players. Bow noise and the hall share a seeded noise source.
function createFlightScore(ac,bus){
  const palette={
    pedal:[[1,.34,.15,.04,.02],.26,.84,[0]],
    strings:[[1,.62,.48,.36,.29,.224,.17,.17,.134,.105,.11,.085,.075,.055,.05,.04,.03,.02],.78,1.02,[-11,-3,4,10]],
    bow:[[1,.74,.54,.38,.27,.25,.21,.17,.16,.13,.08,.063,.05],.035,.2,[-5,5]],
    brass:[[.83,.85,.73,.87,.78,.41,.34,.24,.18,.12,.062],.185,.34,[-4,5]],
    pulse:[[1,.68,.38,.14,.073,.021],.012,.105,[-3,3]],
    horn:[[1,1.06,.85,.64,.35,.22,.27,.105,.08,.041,.015],.29,.44,[-6,0,5]],
    organ:[[1,.66,.16,.27,.04,.09,.009,.04],.34,1.27,[-3,3]],
    felt:[[1,.25,.085,.041,.022],.006,.85,[-2.6,2.6]],
    glass:[[1,.18,.02,.08,.035],.13,1.3,[-2,2]],
    abyss:[[.99,.31,.63,.1,.24,.19,.11,.13,.04,.08,.03],.83,1.07,[-14,8]],
    choir:[[.74,.24,1,.72,.22,.05,.06,.17,.23,.16,.09],.99,1.48,[-11,-4,5,13]]
  }
  const mix=ac.createGain(),duck=ac.createGain(),volume=ac.createGain(),gate=ac.createGain()
  const hall=ac.createConvolver(),wet=ac.createGain(),tone=ac.createBiquadFilter()
  tone.type='lowpass';tone.frequency.value=5400;tone.Q.value=-3
  mix.connect(tone).connect(duck).connect(volume).connect(gate).connect(bus)
  const room=ac.createBiquadFilter()
  room.type='lowpass';room.frequency.value=4700;room.Q.value=-3
  room.connect(hall).connect(wet).connect(duck)
  wet.gain.value=.73
  // Two quiet, off-center early reflections, without a feedback loop.
  for(const [delay,pan] of [[.221,-.68],[.419,.76]]){
    const tap=ac.createDelay(),position=ac.createStereoPanner(),echo=ac.createGain()
    tap.delayTime.value=delay;position.pan.value=pan;echo.gain.value=.122
    room.connect(tap).connect(position).connect(echo).connect(duck)
  }
  let seed=12645
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/2147483648-1}
  // Diffuse stereo reflections with a short pre-delay. Darken the late tail.
  const rate=ac.sampleRate,ir=ac.createBuffer(2,Math.ceil(rate*2.78),rate)
  for(let ch=0;ch<2;ch++){
    let last=0
    const data=ir.getChannelData(ch)
    for(let n=Math.floor(rate*.031);n<data.length;n++){
      const t=n/rate
      last+=(random()-last)*(.51/(1+t*2))
      data[n]=last*Math.exp(-2.26*t)*Math.min(1,(t-.031)*14)
    }
  }
  hall.buffer=ir
  const noise=ac.createBuffer(1,rate,rate),data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random()
  const waves=new Map()
  function spectrum(type){
    if(!waves.has(type)){
      const partials=[0,...palette[type][0]]
      const phases=partials.map(()=>random()*Math.PI)
      waves.set(type,ac.createPeriodicWave(Float32Array.from(partials,(v,i)=>v*Math.cos(phases[i])),
        Float32Array.from(partials,(v,i)=>v*Math.sin(phases[i]))))
    }
    return waves.get(type)
  }
  function source(section,node,target,time,end){
    node.connect(target)
    section.voices.set(node,{time,end})
    node.onended=()=>section.voices.delete(node)
    node.start(time)
    node.stop(end)
  }
  function wind(section,out,t,length,hz,peak,attack){
    const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),env=ac.createGain()
    src.buffer=noise;src.loop=true;src.playbackRate.value=1+random()*.074
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.89
    filter.connect(env).connect(out)
    env.gain.setValueAtTime(0,t).linearRampToValueAtTime(peak,t+attack)
      .exponentialRampToValueAtTime(.00001,t+length)
    source(section,src,filter,t,t+length)
  }
  function note(section,n,t){
    const {voice,key,gain,pan}=n,length=n.beats*section.beat
    const hz=440*2**((key-69)/12)
    const out=ac.createStereoPanner()
    out.pan.value=pan;out.connect(section.channel)
    if(voice==='rise')return wind(section,out,t,length+.35,1240,gain,length*.97)
    if(voice==='tick')return wind(section,out,t,.112,3260,gain,.003)
    if(voice==='chime'||voice==='rim'){
      // Tuned metal. The low rim has a short, dry attack. The high bells
      // keep their inharmonic overtones in the room after the note ends.
      const bell=voice==='chime'
      const modes=bell?[[1,1],[2.012,.22],[2.71,.13],[4.08,.066]]:[[1,.75],[1.51,.63],[2.42,.43],[4.09,.21]]
      const attack=bell?.009:.003
      for(const [ratio,weight] of modes){
        const osc=ac.createOscillator(),env=ac.createGain()
        const decay=length/Math.sqrt(ratio)
        osc.frequency.value=hz*ratio
        env.connect(out)
        env.gain.setValueAtTime(0,t).linearRampToValueAtTime(gain*weight,t+attack)
          .exponentialRampToValueAtTime(.00001,t+decay)
        source(section,osc,env,t,t+decay)
      }
      if(!bell)wind(section,out,t,.154,1670,gain*1.54,.002)
      return
    }
    if(voice==='shimmer')return wind(section,out,t,length,4500,gain,.072)
    if(voice==='heartbeat'||voice==='fall'){
      const heart=voice==='heartbeat',osc=ac.createOscillator(),env=ac.createGain()
      osc.type='triangle'
      osc.frequency.setValueAtTime(hz*(heart?1.55:2),t)
        .exponentialRampToValueAtTime(hz,t+(heart?.05:length*.72))
        .exponentialRampToValueAtTime(hz*(heart?.71:.98),t+length)
      env.connect(out)
      env.gain.setValueAtTime(0,t).linearRampToValueAtTime(gain,t+(heart?.017:.29))
        .exponentialRampToValueAtTime(.00001,t+length)
      source(section,osc,env,t,t+length)
      // Carry the heartbeat above the engine rumble on small speakers.
      if(heart)wind(section,out,t,.174,460,gain*1.21,.012)
      return
    }
    if(voice==='drum'){
      wind(section,out,t,.39,670,gain*1.47,.003)
      for(const ratio of [1,1.53,2.14,3.7]){
        const osc=ac.createOscillator(),env=ac.createGain()
        osc.frequency.setValueAtTime(hz*ratio*1.84,t).exponentialRampToValueAtTime(hz*ratio,t+.062)
          .exponentialRampToValueAtTime(hz*ratio*.88,t+.64)
        env.connect(out)
        env.gain.setValueAtTime(0,t).linearRampToValueAtTime(gain/ratio,t+.007)
          .exponentialRampToValueAtTime(.00001,t+1.49/ratio)
        source(section,osc,env,t,t+1.5/ratio)
      }
      return
    }
    const [,attack,tail,detunes]=palette[voice],env=ac.createGain()
    const peak=gain/Math.sqrt(detunes.length),rise=Math.min(attack,length*.48)
    const pluck=voice==='felt'||voice==='glass'||voice==='bow'||voice==='pulse'
    env.connect(out)
    env.gain.setValueAtTime(0,t).linearRampToValueAtTime(peak,t+rise)
    if(pluck)env.gain.exponentialRampToValueAtTime(peak*(voice==='glass'?.42:.11),t+length)
    else env.gain.linearRampToValueAtTime(peak*.78,t+length*.66).linearRampToValueAtTime(peak*.94,t+length)
    env.gain.exponentialRampToValueAtTime(.00001,t+length+tail)
    for(const cents of detunes){
      const osc=ac.createOscillator()
      osc.setPeriodicWave(spectrum(voice))
      osc.frequency.value=hz
      const tune=cents+random()*1.36
      osc.detune.setValueAtTime(tune+(voice==='horn'?-19:voice==='abyss'?-92:0),t)
      osc.detune.linearRampToValueAtTime(tune,t+rise)
      if(!pluck&&voice!=='pedal'){
        for(let dt=rise+.17;dt<length+tail;dt+=.19){
          const drift=voice==='abyss'?Math.sin(dt*1.5)*54:random()*3.7
          osc.detune.linearRampToValueAtTime(tune+drift,t+dt)
        }
      }
      source(section,osc,env,t,t+length+tail)
    }
    if(voice==='felt'){
      // Hammer and inharmonic upper strings die away ahead of the fundamental.
      wind(section,out,t,.074,1320,gain*.58,.002)
      for(const ratio of [2.002,3.014,5.043]){
        const osc=ac.createOscillator(),ping=ac.createGain()
        osc.frequency.value=hz*ratio
        ping.connect(out)
        ping.gain.setValueAtTime(0,t).linearRampToValueAtTime(gain*.87/ratio,t+.004)
          .exponentialRampToValueAtTime(.00001,t+1.25/ratio)
        source(section,osc,ping,t,t+1.27/ratio)
      }
    }
  }
  let current=null
  gate.gain.value=0
  function cancel(time,release){
    if(!current)return
    const old=current
    current=null
    old.channel.gain.setTargetAtTime(0,time,release)
    for(const [node,pending] of old.voices){
      // Cancel queued attacks, but preserve natural releases for the notes
      // already sounding. Never prolong a short percussion hit.
      if(pending.time>time)node.stop(time)
      else if(pending.end>time+release*7)node.stop(time+release*7)
    }
  }
  function level(percent){
    volume.gain.setTargetAtTime(percent*.015,ac.currentTime,.022)
  }
  // Schedule both edges for each actual spoken line, including delayed signoff.
  function speech(begin,end){
    const start=Math.max(ac.currentTime,begin-.045)
    // A back-to-back call may arrive during the previous line's release delay.
    duck.gain.cancelScheduledValues(start)
    duck.gain.setTargetAtTime(.39,start,.034)
    duck.gain.setTargetAtTime(1,end+.06,.4)
  }
  function clearSpeech(){
    duck.gain.cancelScheduledValues(ac.currentTime)
    duck.gain.setTargetAtTime(1,ac.currentTime,.18)
  }
  function update(cue){
    const now=ac.currentTime
    if(!cue){
      if(current)gate.gain.setTargetAtTime(0,now,.016)
      cancel(now,.026)
      return
    }
    if(!current||current.cue!==cue){
      const [tail,entrance,space]=transitions[cue]
      const lastBar=current?Math.max(0,current.bar-(current.start>now?1:0)):0
      const bridge=current&&sharedTone(current.cue,lastBar,cue)
      const level=cueLevels[cue]??1
      const channel=ac.createGain(),send=ac.createGain()
      channel.gain.value=current?level*.28:level
      channel.gain.setTargetAtTime(level,now,entrance)
      channel.connect(mix)
      send.gain.value=space
      channel.connect(send).connect(room)
      cancel(now,tail)
      gate.gain.setTargetAtTime(1,now,.023)
      current={cue,beat:60/scoreTempo[cue],bar:0,start:now+.024,index:0,notes:scoreBar(cue,0),channel,voices:new Map()}
      if(bridge)note(current,{...bridge,beats:1.6/current.beat},current.start)
    }
    const s=current
    // Never replay a backlog after a suspended tab or a long graphics frame.
    if(now-s.start>8*s.beat){s.start=now+.024;s.index=0}
    while(s.notes.length){
      const n=s.notes[s.index],time=s.start+n.at*s.beat
      if(time>now+.24)break
      if(time>=now-.04)note(s,n,Math.max(now,time))
      if(++s.index===s.notes.length){
        s.start+=4*s.beat
        s.notes=scoreBar(cue,++s.bar)
        s.index=0
      }
    }
  }
  return {update,level,speech,clearSpeech}
}
if(typeof module!=='undefined')module.exports={musicCue,scoreBar,scoreTempo,sharedTone,createFlightScore}
