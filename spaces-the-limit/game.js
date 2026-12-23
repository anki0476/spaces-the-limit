const $=id=>document.getElementById(id);
$('logo').append($('titleBrand').querySelector('svg').cloneNode(true))
let radioOn=saved('radio',true)
const Sound=(()=>{
  let ac,bus,fx,effects,noise,level,radio,score,muted=false;
  const preference=(key,fallback)=>{
    const value=saved(key,fallback)
    return Number.isFinite(value)?Math.max(0,Math.min(100,value)):fallback
  }
  const volumes={music:preference('music',68),effects:preference('effects',100)}
  const tones=new Set()
  function start(){
    if(!window.AudioContext)return;
    if(!ac){
      ac=new AudioContext(); bus=ac.createGain();bus.connect(ac.destination);
      bus.gain.value=muted?0:.42;
      // A separate user gain prevents radio automation from undoing a slider.
      effects=ac.createGain();effects.gain.value=volumes.effects/100;effects.connect(bus)
      fx=ac.createGain();fx.connect(effects)
      score=createFlightScore(ac,bus)
      score.level(volumes.music)
      noise=ac.createBufferSource();noise.buffer=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
      const data=noise.buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      noise.loop=true;
      const filter=ac.createBiquadFilter();filter.frequency.value=410;
      level=ac.createGain();level.gain.value=0;
      noise.connect(filter).connect(level).connect(fx);noise.start();
      radio=createRadioMixer(ac,bus,fx,noise.buffer,window.radioBank,score,effects)
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{});
  }
  function tone(freq,duration=.16,delay=0){
    if(!ac||muted)return;
    const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
    o.type='triangle';o.frequency.value=freq;g.gain.value=.25;
    g.gain.exponentialRampToValueAtTime(.001,t+duration);
    tones.add(o);o.onended=()=>tones.delete(o)
    o.connect(g).connect(fx);o.start(t);o.stop(t+duration);
  }
  function theme(notes,duration=.32){notes.forEach((f,i)=>tone(f,duration,i*.115))}
  function motor(v){if(level)level.gain.setTargetAtTime(v*.83,ac.currentTime,.04)}
  // Low motor harmonics and filtered tire noise follow the truck, on the
  // existing effects bus so muting and skipping stop the sound immediately.
  let drive
  function haul(t){
    if(!ac)return
    const now=ac.currentTime
    if(t==null||muted||document.hidden){
      if(!drive)return
      drive.out.gain.setTargetAtTime(0,now,.012)
      for(const node of drive.sources)node.stop(now+.075)
      drive=null
      return
    }
    if(!drive){
      const out=ac.createGain(),road=ac.createBiquadFilter()
      out.gain.value=0;out.connect(fx)
      const roll=ac.createBufferSource()
      roll.buffer=noise.buffer;roll.loop=true
      roll.connect(road).connect(out)
      const sources=[roll]
      for(const ratio of [1,2.015,3.02]){
        const motor=ac.createOscillator(),gain=ac.createGain()
        gain.gain.value=.21/ratio
        motor.connect(gain).connect(out)
        sources.push(motor)
      }
      for(const node of sources)node.start()
      drive={sources,road,out}
    }
    const speed=Math.min(1,Math.max(0,(6.9-t)/1.7,(t-8.73)*.53))
    const rpm=42+speed*16+1.16*Math.sin(t*5)+.52*Math.sin(t*18)
    drive.sources.slice(1).forEach((o,i)=>o.frequency.setTargetAtTime(rpm*[1,2.015,3.02][i],now,.071))
    drive.road.frequency.setTargetAtTime(110+275*speed+330*(t>7.41&&t<9.2),now,.084)
    drive.out.gain.setTargetAtTime((.185+speed*.236)*Math.max(0,Math.min(1,10.5-t)),now,.085)
  }
  function toggle(){
    muted=!muted;if(!muted)start();if(bus)bus.gain.value=muted?0:.42;
    if(muted){radio?.stop();haul(null);score?.update(null)}
    $('sound').classList.toggle('muted',muted);
    $('sound').title=(muted?'Enable':'Mute')+' sound (M)';
    $('sound').setAttribute('aria-label',$('sound').title);
    tone(640);
  }
  function say(id,priority,interference=0){
    if(muted||!radioOn||!radio||document.hidden)return true
    return radio.play(id,priority,interference)
  }
  function handoff(){
    radio?.stop()
    for(const tone of tones)tone.stop()
    tones.clear()
  }
  function horizon(h){return Scene.horizonAudio.update(h,{ac,fx,noise:noise?.buffer,muted,say})}
  function adjust(name,value){
    volumes[name]=value
    remember(name,value)
    if(name==='music')score?.level(value)
    else if(effects)effects.gain.setTargetAtTime(value/100,ac.currentTime,.018)
  }
  function music(cue){
    score?.update(!muted&&volumes.music&&!document.hidden?cue:null)
  }
  return {start,tone,theme,motor,haul,toggle,say,handoff,horizon,adjust,volumes,music,silence:()=>radio?.stop()};
})();

const Control=createDirector(Flight,Sound.say)
const secondTicks=Math.round(1/Flight.DT)
let countTicks=0
const countNumber=()=>3-Math.floor((countTicks-1)/secondTicks)
const query=new URLSearchParams(location.search)
const booth=Scene.booth
const first=booth?1:Number(query.get('mission'))
const missionCount=5
const valid=n=>Number.isInteger(n)&&n>=1&&n<=missionCount
const descriptions=['',
  'Climb as high as you dare. Land safely to record your altitude.',
  'Recover the booster and deliver a rover to the Mars base.',
  'Carry a crew to orbit and dock with the space station.',
  'Land on the Moon. Cancel sideways drift in a vacuum.',
  'Rescue Mira, escape Vesper’s disc and land back at Pine Ridge.'
]
const titles={earth:'Pine Ridge',mars:'Ares Base',moon:'Lunar Base',iss:'International Space Station'}
const storeKey='retroburn.ridge.program.v1'
let completed=[],records=[],bestTimes={},legacyRescueBest,discBest
try{
  const data=booth?{}:JSON.parse(localStorage.getItem(storeKey)||'{}')
  completed=(data.completed||[]).filter(valid)
  records=(data.records||[]).filter(Number.isFinite)
  // Earlier races ended at Nix clearance or at the disc. Preserve both.
  const prior=data.rescue===true?data.bestTimes?.[5]:data.legacyRescueBest
  if(Number.isFinite(prior)&&prior>0)legacyRescueBest=prior
  const disc=data.rescue==='disc'?data.bestTimes?.[5]:data.discBest
  if(Number.isFinite(disc)&&disc>0)discBest=disc
  if(data.rescue!=='earth')completed=completed.filter(n=>n!==5)
  for(const n of completed)if(n>1&&Number.isFinite(data.bestTimes?.[n])&&data.bestTimes[n]>0)bestTimes[n]=data.bestTimes[n]
}catch{}
let flight=Flight.make(valid(first)?first:1),paused=false,selecting=false,lastText='',lastEngine=0
let pendingTap=false,retryDelay=0,launching=true
const active=new Map(),keys={Space:'burn',ArrowUp:'burn',KeyW:'burn',ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right'}
const controls=['burn','left','right']
const $app=$('app')
const names=Flight.names
const dist=h=>h>=1000?(h/1000).toFixed(1)+' km':h.toFixed(1)+' m'
const safeText=(v,limit)=> (v>limit?Math.ceil(v*100)/100:v).toFixed(2)
const hintSpeed=s=>safeText(Math.abs(s.vy),Flight.planets[s.body].safe)
function save(){
  const previous=flight.mission===1?{score:records[0]}:{time:bestTimes[flight.mission]}
  const standing=booth?booth.finish(flight):previous.score||previous.time?{previous}:null
  Scene.certificate.issue(flight,standing)
  if(booth)return standing
  saveProgress()
  return standing
}
function saveProgress(){
  if(!completed.includes(flight.mission))completed.push(flight.mission)
  if(flight.mission===1)records=[...records,flight.score].sort((a,b)=>b-a).slice(0,5)
  else bestTimes[flight.mission]=Math.min(bestTimes[flight.mission]??Infinity,Math.round(flight.time*100)/100)
  try{localStorage.setItem(storeKey,JSON.stringify({completed,records,bestTimes,rescue:'earth',legacyRescueBest,discBest}))}catch{}
}
function down(name){for(const a of active.values())if(a===name)return true;return false}
function clear(){
  active.clear();pendingTap=false;countTicks=0
  if(flight.horizon){
    flight.horizon.lastPress=-Infinity
    flight.horizon.driveTapped=false
  }
  for(const id of controls)$(id).classList.remove('held')
}
let graphicsLost=false
function pause(v){
  if(graphicsLost&&!v)return
  if(v&&flight.phase==='staging')flight.wasDown=false
  clear();paused=v;document.body.classList.toggle('paused',paused)
  if(flight.horizon)Sound.horizon(null)
  $('pause').title=(paused?'Resume':'Pause')+' (P)'
  $('pause').setAttribute('aria-label',paused?'Resume':'Pause')
  Sound.silence();Sound.motor(0);lastEngine=0;Scene.reset()
}
// Title, settings and dispatch. The current round is frozen while browsing.
let panel='title',selection=0,previewMission=flight.mission
function saved(key,initial){
  try{return JSON.parse(localStorage.getItem('rb.'+key))??initial}catch{return initial}
}
function remember(key,value){try{localStorage.setItem('rb.'+key,JSON.stringify(value))}catch{}}
if(saved('mute',false))Sound.toggle()
// Browsers require a real gesture before the title can play audio.
function unlockMusic(e){
  if(!e.isTrusted||e.ctrlKey||e.altKey||e.metaKey)return
  if(!$('sound').classList.contains('muted'))Sound.start()
  window.removeEventListener('pointerdown',unlockMusic,true)
  window.removeEventListener('keydown',unlockMusic,true)
}
window.addEventListener('pointerdown',unlockMusic,true)
window.addEventListener('keydown',unlockMusic,true)
for(const name of ['music','effects']){
  const control=$(name+'Volume'),label=$(name+'Value')
  control.value=Sound.volumes[name]
  function showValue(){
    label.value=control.value+'%'
    control.setAttribute('aria-valuetext',label.value)
  }
  showValue()
  control.oninput=()=>{Sound.adjust(name,control.valueAsNumber);showValue()}
  if(name==='effects')control.onchange=()=>Sound.tone(440,.12)
}
let cameraChoice=saved('cameras',true)
Scene.cinematics=cameraChoice&&!Scene.graphics.reduced
if(!query.has('night')&&!query.has('day')&&saved('night',false))$('dusk').click()
$('dusk').addEventListener('click',()=>remember('night',$('dusk').getAttribute('aria-pressed')==='true'))
$('titleSound').innerHTML=$('sound').innerHTML.replaceAll('id="','id="title-')
function syncSettings(){
  const mute=$('sound').classList.contains('muted')
  $('titleSound').classList.toggle('muted',mute)
  $('titleSound').setAttribute('aria-label',mute?'Enable audio':'Mute audio')
  $('audioPref').textContent=mute?'Off':'On'
  $('radioPref').textContent=radioOn?'On':'Off'
  $('radioPref').setAttribute('aria-pressed',radioOn)
  $('camPref').textContent=Scene.cinematics?'On':'Off'
  $('camPref').disabled=Scene.graphics.reduced
  $('lightingPref').textContent=$('dusk').getAttribute('aria-pressed')==='true'?'Night':'Day'
  $('screenPref').textContent=document.fullscreenElement?'Exit':'Enter'
  $('expand').hidden=!document.fullscreenEnabled||!!booth&&flight.phase!=='ready'
  $('screenPref').parentElement.hidden=!document.fullscreenEnabled
}
function audio(){
  Sound.toggle()
  remember('mute',$('sound').classList.contains('muted'))
  syncSettings()
}
$('titleSound').onclick=$('audioPref').onclick=$('sound').onclick=audio
$('radioPref').onclick=()=>{
  radioOn=!radioOn
  remember('radio',radioOn)
  syncSettings()
  if(radioOn){Sound.start();Sound.say('radio',4)}
  else Sound.silence()
}
$('lightingPref').onclick=()=>{$('dusk').click();syncSettings()}
$('camPref').onclick=()=>{
  cameraChoice=Scene.cinematics=!Scene.cinematics
  remember('cameras',cameraChoice)
  syncSettings()
}
window.addEventListener('flightgraphics',()=>{
  Scene.cinematics=cameraChoice&&!Scene.graphics.reduced
  if(!Scene.cinematics&&rolloutStart!==null)endRollout()
  syncSettings()
})
$('expand').onclick=$('screenPref').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{$('preferencesNote').textContent='Fullscreen is unavailable in this browser.'}
  syncSettings()
}
document.addEventListener('fullscreenchange',syncSettings)
function choices(){return Array.from(document.querySelectorAll('.mainLinks button:not([hidden])'))}
function highlight(item){
  selection=item
  choices().forEach((button,i)=>button.classList.toggle('current',i===selection))
}
function logbook(){
  $('missionsFlown').innerHTML=names.slice(1,missionCount+1).map((name,i)=>'<div class="stat"><small>0'+(i+1)+'</small>'+name+'<b>'+ (completed.includes(i+1)?'Complete':'Open')+'</b></div>').join('')
  $('bestFlights').innerHTML=records.length?records.map((score,i)=>'<div class="stat"><small>#0'+(i+1)+'</small>'+dist(score)+'</div>').join(''):'<p>Make a safe landing in Altitude Run to set your first record.</p>'
}
function previewRoute(mission){
  previewMission=mission
  for(const b of $('routes').children){
    const active=+b.dataset.mission===mission
    b.classList.toggle('active',active)
    b.setAttribute('aria-current',String(active))
  }
}
function show(which){
  panel=which
  $('hangar').dataset.screen=which
  Scene.reset()
  const home=which==='title',routes=which==='routes',active=!['ready','done'].includes(flight.phase)
  $('titlePage').hidden=!home;$('routePage').hidden=!routes;$('subPage').hidden=home||routes||which==='garage'
  $('garage').hidden=which!=='garage'
  $('garageHome').hidden=$('garageOpen').hidden=active
  for(const name of ['log','manual','settings'])$(name+'Page').hidden=which!==name
  $('startGame').textContent=active?'Resume flight':'Play'
  $('missionsHome').hidden=!active
  if(which==='log')logbook()
  if(home)highlight(0)
  $('hangar').scrollTop=0
  syncSettings()
  document.activeElement?.blur()
}
$('startGame').onclick=()=>['ready','done'].includes(flight.phase)?show('routes'):menu(false)
$('missionsHome').onclick=$('manualPlay').onclick=()=>show('routes')
$('garageHome').onclick=$('garageOpen').onclick=openGarage
$('otherMissions').onclick=()=>menu(true,'routes')
$('boothSettings').onclick=()=>menu(true,'settings')
if(booth&&query.has('host')){
  $('hostLink').hidden=false
  $('openOperator').onclick=()=>window.open('?operator','_blank','noopener')
}
if(booth)$('backHome').textContent='←  Launch pad'
// A hangar visit from the mission picker waits for a destination before rollout.
let deliveryPending=false
function exitRoutes(){
  if(!booth)show('title')
  else if(deliveryPending)chooseMission(flight.mission)
  else menu(false)
}
function openGarage(){
  const origin=selecting?panel:'booth'
  if(origin==='booth')menu(true,'garage')
  else show('garage')
  Scene.hangar.open(origin,equipped=>{
    if(booth&&equipped)deliveryPending=true
    if(origin==='booth')exitRoutes()
    else show(equipped?'routes':origin)
  })
}
$('exitRoutes').onclick=$('backHome').onclick=exitRoutes
for(const n of ['log','manual','settings'])$(n+'Home').onclick=()=>show(n)
for(const b of document.querySelectorAll('.mainLinks button')){
  b.addEventListener('pointerenter',()=>highlight(choices().indexOf(b)))
  b.addEventListener('focus',()=>highlight(choices().indexOf(b)))
  b.addEventListener('click',()=>{Sound.start();Sound.tone(553,.105)})
}
function arrowFocus(e,selector,start){
  if(!e.code.startsWith('Arrow')||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return false
  const nodes=[...document.querySelectorAll(selector)].filter(b=>!b.disabled&&!b.closest('[inert]')&&b.getClientRects().length)
  if(!nodes.length)return false
  const i=nodes.indexOf(e.target),step=e.code==='ArrowUp'||e.code==='ArrowLeft'?-1:1
  e.preventDefault()
  const from=i<0?nodes.indexOf(start):i
  nodes[from<0?0:(from+step+nodes.length)%nodes.length].focus()
  return true
}
function navigate(e){
  if(!selecting)return false
  if(e.code==='Escape'){
    if(booth)exitRoutes()
    else if(panel!=='title')show('title')
    else if(!['ready','done'].includes(flight.phase))menu(false)
    else show('routes')
    return true
  }
  if(valid(+e.key)&&['routes','title'].includes(panel)){chooseMission(+e.key);return true}
  if(panel==='title'){
    const items=choices()
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS'].includes(e.code)){
      const d=['ArrowUp','ArrowLeft','KeyW'].includes(e.code)?-1:1
      highlight((selection+d+items.length)%items.length)
      items[selection].focus({preventScroll:true})
      Sound.start();Sound.tone(375+selection*49,.07)
    }
    if(['Enter','Space'].includes(e.code)){
      if(e.target.closest?.('button')&&!e.target.closest('.mainLinks'))return true
      e.preventDefault()
      items[selection].click()
    }
  }else if(panel==='routes'){
    const items=$('routes').children
    if(e.code.startsWith('Arrow')){
      e.preventDefault()
      const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:2,ArrowUp:-2}[e.code]
      const next=(previewMission-1+d+items.length)%items.length
      previewRoute(next+1)
      items[next].focus()
    }
    if(['Enter','Space'].includes(e.code)&&(!e.target.closest?.('button')||e.target.closest('.route'))){
      e.preventDefault();items[previewMission-1].click()
    }
  }else{
    arrowFocus(e,'#subPage button,#subPage input,#subPage select')
  }
  return true
}

function menu(v,screen='title'){
  // Release the card before hiding it, even when launch follows in the same frame.
  if(!v&&$('hangar').contains(document.activeElement))document.activeElement.blur()
  selecting=v
  $('hangar').hidden=!v;$app.classList.toggle('selecting',v)
  pause(false)
  if(!v){$('garage').hidden=true;return}
  show(screen)
  if(screen==='garage')return
  $('resume').hidden=['ready','done'].includes(flight.phase)
  $('routes').replaceChildren()
  $('progress').textContent=booth?booth.pilot.name:completed.length+' / '+missionCount+' complete'
  $('standing').textContent=booth?'Highest safe altitude in Altitude Run. Fastest finish everywhere else. Retries count.':records.length?'Best landings   ·   '+records.map(n=>dist(n)).join('   /   '):'Records are saved on this device.'
  for(let i=1;i<=missionCount;i++){
    const b=document.createElement('button')
    b.className='route'
    b.dataset.mission=i
    b.innerHTML='<span class="cover"></span><span class="number">0'+i+'</span>'+
      (completed.includes(i)?'<span class="cert">✓ Flown</span>':'')+
      '<span class="brief"><strong>'+names[i]+'</strong><span>'+descriptions[i]+'</span><b class="pick">'+
      (bestTimes[i]?'Best '+Scene.clockTime(bestTimes[i]):i===5?'Extreme':i===1&&records.length?'Best '+dist(records[0]):'Select mission')+'<i>→</i></b></span>'
    if(i===5)Scene.horizon.badge(b.firstChild)
    else b.firstChild.style.backgroundImage='url('+artwork[Flight.destinations[i]]+')'
    let touchPreview=false
    b.onpointerenter=e=>{
      if(e.pointerType==='touch')return
      const focused=document.activeElement
      if(focused!==b&&focused?.matches('.route'))focused.blur()
      previewRoute(i)
    }
    b.onpointercancel=()=>{touchPreview=false}
    b.onfocus=()=>previewRoute(i)
    b.onpointerdown=e=>{
      touchPreview=e.pointerType==='touch'&&previewMission!==i&&!e.target.closest('.pick')
      if(e.pointerType==='touch')previewRoute(i)
    }
    b.onclick=e=>{
      if(touchPreview&&e.detail){touchPreview=false;return}
      chooseMission(i)
    }
    $('routes').append(b)
  }
  previewRoute(flight.mission)
}
let rolloutStart=null
function chooseMission(n){
  reset(n)
  if(booth&&!deliveryPending)return
  deliveryPending=false
  if(!Scene.cinematics)return
  rolloutStart=-1
  $('rollout').hidden=false
  $app.classList.add('transporting')
  $('rolloutName').textContent=booth?booth.pilot.name:$('equipped').textContent
  $('rolloutMission').textContent='0'+n+'  /  '+names[n]
  $('rolloutStep').textContent='Rolling to pad'
  $('rolloutBar').style.transform='scaleX(0)'
  Sound.start()
}
function endRollout(){
  if(rolloutStart===null)return
  rolloutStart=null
  Sound.haul(null)
  Scene.rollout.leave()
  $('skipRollout').blur()
  $('rollout').hidden=true
  $app.classList.remove('transporting')
  clear()
  acc=0
}
$('skipRollout').onclick=endRollout
function transportFrame(ms){
  if(rolloutStart<0)rolloutStart=ms
  const elapsed=(ms-rolloutStart)/1000
  if(elapsed>=Scene.rollout.duration){endRollout();return false}
  const step=elapsed<6.82?'Rolling to pad':elapsed<9.29?'Securing rocket':'On the pad'
  if($('rolloutStep').textContent!==step)$('rolloutStep').textContent=step
  $('rolloutBar').style.transform='scaleX('+elapsed/Scene.rollout.duration+')'
  Scene.rollout.draw(elapsed)
  Sound.haul(elapsed)
  return true
}
function reset(n=flight.mission,retry=false,practice=false){
  if(retry&&flight.recovered&&!flight.success)booth?.metrics.retry()
  else{
    booth?.metrics.abandon()
    Scene.replay.reset()
  }
  Scene.certificate.reset()
  Scene.debrief.clear()
  Scene.race.reset()
  menu(false)
  if(booth){acc=0;Sound.handoff()}
  flight=retry&&flight.recovered&&!flight.success?Flight.checkpoint(flight):Flight.make(n)
  if(!practice&&flight.phase==='ready')Scene.prepareFlight(n)
  if(practice){
    flight=Flight.checkpoint(flight)
    beginRescue(flight,true,query.has('flyby'))
  }else if(flight.phase==='rescue')beginRescue(flight)
  Control.reset()
  lastText='';retryDelay=0;launching=true
  Scene.reset();hud(flight)
}
function choosingRocket(){return booth&&flight.phase==='ready'&&!booth.chosen}
function press(id,action,stamp){
  if(graphicsLost)return
  Sound.start()
  if(selecting||rolloutStart!==null)return
  if(paused){if(action==='burn')pause(false);return}
  if(booth&&flight.phase==='ready'&&action!=='burn')return
  if(choosingRocket()){openGarage();return}
  if(flight.phase==='recovered'&&retryDelay>0)return
  if(flight.phase==='done'&&flight.horizon&&(!flight.success||flight.practice)){
    if(action!=='burn'||retryDelay>0)return
    const {practice,horizon}=flight
    if(flight.success){reset(5,false,true);return}
    booth?.metrics.retry()
    flight=Flight.checkpoint(flight)
    beginRescue(flight,practice,true,horizon)
    return
  }
  if(flight.phase==='done'){
    if(action!=='burn'||retryDelay>0)return
    reset(flight.mission,true)
    if(flight.recovered)return
  }
  if(booth&&flight.phase==='ready')document.activeElement?.blur()
  if(action==='burn'&&!down('burn')){
    pendingTap=true
    if(flight.horizon){
      // Only a fresh press can count toward either Nitro gesture. A held
      // lift-off button and the release that follows never count as taps.
      // Judge the gesture at input time, even if rendering delayed dispatch.
      const h=flight.horizon,now=(stamp??performance.now())/1000
      if(h.arrived)Scene.horizon.escapePress(h,now)
      else Scene.horizon.drivePress(h,now)
    }
  }
  active.set(id,action);$(action).classList.add('held')
}
function release(id){
  const a=active.get(id);active.delete(id)
  if(a&&!down(a))$(a).classList.remove('held')
  if(a==='burn'&&!down('burn')&&flight.phase==='ready'){
    countTicks=0;pendingTap=false;Sound.silence()
  }
}
// Picking a rocket is a normal click. Only capture and hold after equipping.
$('burn').onclick=()=>{if(choosingRocket()&&!selecting)openGarage()}
for(const action of controls){
  const b=$(action)
  b.onpointerdown=e=>{
    if(e.button!==0||action==='burn'&&choosingRocket())return
    e.preventDefault();b.setPointerCapture(e.pointerId);press(e.pointerId,action,e.timeStamp)
  }
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>release(e.pointerId)
  b.oncontextmenu=e=>e.preventDefault()
}
window.addEventListener('keydown',e=>{
  if(Scene.replay.visible||booth?.board.visible||Scene.certificate.visible||Scene.race.visible)return
  if(e.target===$('graphicsPref')&&e.code!=='Escape')return
  if(selecting&&panel==='settings'&&e.target.type==='range'){
    if(e.code==='ArrowUp'||e.code==='ArrowDown')arrowFocus(e,'#subPage button,#subPage input,#subPage select')
    if(e.code!=='Escape'&&e.code!=='KeyM')return
  }
  if(booth&&!selecting&&!paused&&rolloutStart===null&&flight.phase==='ready'&&!countTicks&&!active.size&&
    (e.target!==$('callsign')||['ArrowUp','ArrowDown'].includes(e.code))&&
    arrowFocus(e,'#boothPad button,#callsign,#burn,#otherMissions',$('burn')))return
  if(booth&&e.target.matches?.('input:not([type=range])'))return
  if(selecting&&panel==='garage'){Scene.hangar.keyboard(e);return}
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(rolloutStart!==null){
    if(e.code==='Tab')return
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyM')audio()
    if(['Escape','Space','Enter','NumpadEnter'].includes(e.code))endRollout()
    return
  }
  if(e.code==='Space'&&e.target.matches?.('button:focus-visible')&&!e.target.closest('[hidden]')&&!controls.includes(e.target.id))return
  if(keys[e.code]||['KeyR','KeyP','KeyM','Escape'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(e.code==='KeyM'){audio();return}
  if(booth&&!selecting&&['Escape','KeyP'].includes(e.code)){
    if(e.code==='Escape'&&flight.phase==='done')backToBooth()
    else if(flight.phase==='ready')focusLost()
    else if(flight.phase!=='done')pause(!paused)
    return
  }
  if(navigate(e))return
  if(e.code==='Escape'){menu(!selecting);return}
  if(keys[e.code])press(e.code,keys[e.code],e.timeStamp)
  if(e.code==='KeyR')restartFlight()
  if(e.code==='KeyP')pause(!paused)
})
window.addEventListener('keyup',e=>release(e.code))
function restartFlight(){reset(flight.mission,false,!!flight.practice)}
$('restart').onclick=restartFlight
$('pause').onclick=()=>pause(!paused)
function backToBooth(fresh=false){
  if(fresh){
    Scene.replay.close()
    handoff.clear()
    deliveryPending=false
    endRollout()
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
  }
  document.activeElement?.blur()
  if(fresh){
    booth.newPilot()
    Scene.hangar.discard()
  }
  reset(fresh?1:flight.mission)
}
$('missions').onclick=booth?()=>backToBooth(flight.phase!=='done'):()=>menu(true)
$('nextPilot').onclick=()=>backToBooth(true)
$('resume').onclick=()=>menu(false)
$('nextLevel').onclick=()=>flight.mission===missionCount?menu(true,'routes'):chooseMission(flight.mission+1)
for(const b of document.querySelectorAll('.tools button,#nextLevel,#resume'))b.addEventListener('click',()=>b.blur())
function focusLost(){
  Sound.silence();Sound.music(null);Sound.haul(null);clear()
  if(!selecting&&!['ready','done','recovered'].includes(flight.phase))pause(true)
}
window.addEventListener('blur',focusLost)
document.addEventListener('visibilitychange',()=>{if(document.hidden)focusLost()})
// A GPU reset can leave the page focused. Stop burning fuel and keep the
// normal pause screen up until the pilot has seen the restored view.
Scene.canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  graphicsLost=true
  focusLost()
  $('status').textContent='Restoring graphics…'
  $('status').hidden=false
})
Scene.canvas.addEventListener('webglcontextrestored',()=>{
  graphicsLost=false
  clear()
  prev=0
  Scene.resize()
  Scene.reset()
  $('status').hidden=true
})
function beginRescue(s,practice=false,arrived=false,previous){
  clear()
  s.practice=practice
  const home=practice&&(query.has('home')||query.has('earth'))
  if(practice&&!previous&&(query.has('landing')||query.has('disc')||home)){
    arrived=true
    previous={retry:'landing',entrySpeed:1,entryX:.3,approachFuel:78,hits:0,passed:3,entryTime:16.5,entryEarth:24}
    // Start at the same checkpoint a pilot gets after missing the burn.
    // A practice flight never saves a time or enters the booth standings.
    if(query.has('disc')||home)Object.assign(previous,{
      retry:'plunge',deckFuel:59,padError:.5,touchdown:2.8,nitroUsed:true,deckTime:35.1,deckEarth:448,
      discTime:49.7,discFuel:4.5,discEarth:523,discX:.08
    })
    if(home)Object.assign(previous,{
      retry:query.has('earth')?'earthEntry':'homeDrive',homeTime:57.8,homeEarth:532,
      ignitionDepth:.5,entryHomeTime:68,entryHomeEarth:542
    })
  }
  s.horizon=Scene.horizon.create(arrived,previous)
  Control.reset()
  Sound.horizon(null)
  Sound.silence()
  Scene.reset()
}
function rescueTick(s){
  const h=s.horizon
  if(s.phase==='done'){
    retryDelay=Math.max(0,retryDelay-Flight.DT)
    if(!s.success)s.time+=Flight.DT
  }else s.time+=Flight.DT
  const skip=(h.stage==='jump'||h.stage==='homeJump')&&(!Scene.cinematics||pendingTap)
  const beforeJump=h.transitElapsed
  Scene.horizon.step(h,down('burn')||pendingTap,Number(down('right'))-Number(down('left')),Flight.DT,skip)
  // Count the same transit for cinematic, skipped and reduced-motion flights.
  if(!s.practice&&skip)s.time+=Math.max(0,h.transitElapsed-beforeJump-Flight.DT)
  pendingTap=false
  if(s.phase!=='done'&&(h.stage==='lost'||h.stage==='won')){
    clear()
    s.phase='done';s.success=h.stage==='won'&&h.discFired&&h.homeLanded
    s.result=s.success?'Crew rescued':h.reason
    s.score=s.success?Math.round(s.time*100)/100:0
    // The failure shot keeps playing until input. Only the successful
    // celebration may hold the controls longer, after the race clock stops.
    retryDelay=s.success&&Scene.cinematics?3:.45
    if(booth&&s.success&&!s.practice)booth.finish(s)
    else if(s.success&&!s.practice){
      saveProgress()
    }
  }
}
function tick(){
  const phase=flight.phase,finished=phase==='done'&&flight.success
  simulateTick()
  if(booth&&phase!==flight.phase)booth.metrics.stage(flight)
  if(!finished&&flight.phase!=='ready')Scene.replay.record(flight,Flight.DT)
}
function simulateTick(){
  const s=flight,old=s.phase,mark=s.mark
  if(s.horizon)return rescueTick(s)
  if(s.mission===5&&old==='handoff'){
    Flight.step(s,false,0)
    if(s.phase==='rescue')beginRescue(s)
    return
  }
  // Count down on the pad. No fuel, wind or mission time until ignition.
  if(old==='ready'){
    if(!down('burn'))return
    if(countTicks<3*secondTicks){
      if(countTicks%secondTicks===0)Sound.say(['three','two','one'][countTicks/secondTicks],4)
      countTicks++
      return
    }
    countTicks=0
  }
  if(old==='done'){
    retryDelay=Math.max(0,retryDelay-Flight.DT)
    s.stageTime+=Flight.DT
    // The mission is still on the clock while a checkpoint retry is pending.
    if(s.recovered&&!s.success)s.time+=Flight.DT
    return
  }
  if(old==='recovered')retryDelay=Math.max(0,retryDelay-Flight.DT)
  const aboveZone=s.h>Flight.zone(s)
  const steer=Number(down('right'))-Number(down('left'))
  const priorH=s.h,burn=down('burn')
  Flight.step(s,burn,steer,pendingTap)
  const cut=s.mission===1&&old==='ascent'&&s.phase==='coast'?Flight.altitudePlan(s):null
  Scene.race.tick(s,old,priorH,burn,steer,pendingTap,cut)
  pendingTap=false
  if(old==='transfer'&&s.mark>mark)Sound.theme([554,880],.2)
  if(s.phase==='ascent'&&(!s.power||steer))launching=false
  if(aboveZone&&s.phase==='return'&&s.h<=Flight.zone(s)&&s.fuel>0)Sound.theme([659,880])
  if(old!==s.phase){
    if(cut)Scene.debrief.cut(cut)
    if(booth&&old==='ready')booth.begin(s.mission)
    if(['coast','separation','approach','injection'].includes(s.phase))Sound.theme([660,880])
    if(s.phase==='ascent')Sound.tone(164,.35)
    if(s.phase==='recovered'){clear();retryDelay=.35;Sound.theme([554,660,831])}
    if(s.phase==='done'){
      clear();retryDelay=.64
      Scene.debrief.show(s,s.success?save():null)
      if(s.success)Sound.theme([392,494,587,784,988],.5)
      else Sound.theme([196,147,98,55],.48)
    }
  }
}
const ice='#83fff0',cream='#fff9e6',amber='#ffc15e'
function tell(stage,title,hint,control,color=cream,summary=''){
  if(lastText!==title){
    if(title==='Hold brake'||title==='Tap brake'&&flight.mission===1)Sound.tone(640,.075)
    if(title==='Release now'||title==='Tap now')Sound.tone(820)
    $('headline').textContent=title;$('headline').setAttribute('aria-label',title);lastText=title
  }
  $('headline').style.color=color
  const updates={stage,hint,action:control,results:summary}
  for(let id in updates)if($(id).textContent!==updates[id])$(id).textContent=updates[id]
  $('results').hidden=!summary
}
function guidance(s,plan){
  const p=Flight.planets[s.body],solo=s.mission===1,earth=s.body==='earth',dock=s.body==='iss'
  const stage='0'+s.mission+'  /  '+names[s.mission]
  if(paused)return tell('Flight control','Paused','Press P or tap resume to continue.','Resume')
  if(plan?.showLimit&&plan.cutoffLost){
    const action=s.phase==='ascent'?'Release':!s.fuel?'Empty':s.phase==='return'?'Tap brake':'Coast'
    return tell('Altitude Run  /  Fuel limit','Too little fuel','Release earlier on your next flight.',action,'#ff8187')
  }
  if(Scene.trackerPower(s)&&s.fuel){
    const dir=solo?Flight.padCorrection(s):0
    return tell(solo?'Altitude Run':'Booster return',dir?dir>0?'Steer right':'Steer left':'Entry burn',
      'Tap to brake at '+Math.round(Flight.zone(s))+' m.','Stand by',dir?amber:ice)
  }
  if(booth&&s.phase==='ready')return tell(stage,'','',choosingRocket()?'Choose your rocket':countTicks?'Liftoff in '+countNumber():'Hold to launch')
  if(booth&&solo&&s.phase!=='done')return booth.guide(s,plan,tell)
  if(s.phase==='ready'){
    if(countTicks)return tell('Pine Ridge  /  Launch control','Liftoff in '+countNumber(),
      'Keep holding through liftoff. Release now to cancel.','Hold thrust',ice)
    const climb=solo?Math.floor((1-plan.cutFuel/s.cap)*100):0
    const hint=solo?'Aim for '+dist(plan.cutPeak)+'. Spend up to '+climb+'% on the climb. Save '+(100-climb)+'% for landing.':'Hold thrust. Use A and D to match the tilt target up to 100 km. Recover the booster, then fly the '+(s.mission===5?'rescue lander.':s.mission===3?'crew capsule.':'lander.')
    return tell('Mission 0'+s.mission+'  /  Pine Ridge',names[s.mission],hint,'Hold to launch',cream,solo&&records.length?'Best safe altitude   '+dist(records[0]):'')
  }
  if(s.phase==='done'){
    if(booth&&!solo&&s.success)return tell(s.result,booth.clockTime(s.time),booth.result(),'Fly again',ice)
    const stats=(earth&&!s.success?'Peak '+dist(s.peak)+'  ·  ':'')+(dock?'Closing ':s.success?'Landing ':'Impact ')+hintSpeed(s)+' m/s  ·  Offset '+Math.abs(s.x).toFixed(1)+' m'
    if(booth&&solo&&s.success)return tell('Altitude Run',booth.format(s.score),booth.result(),'Hold to retry',ice,
      'Landing '+Math.abs(s.vy).toFixed(3)+' m/s  ·  Offset '+Math.abs(s.x).toFixed(3)+' m')
    if(s.success)return tell('Mission 0'+s.mission+' complete',s.result,solo?'Safe altitude '+dist(s.score)+'   /   Best '+dist(records[0]):dock?'Two astronauts aboard the ISS':'Booster recovered   ·   '+titles[s.body],'Fly again',ice,stats)
    const reasons={
      'Missed orbit':'Match the cyan tilt target as you climb to 100 km.',
      'Missed gate':'Follow the side arrows. Center the needle before crossing each ring.',
      'Too fast to capture':'Release at the last gate. Hold brake when prompted.',
      'Missed approach':'Steer back to the centre as you slow down.',
      'Transfer fuel spent':'Coast between burns. Avoid repeated braking.',
      'Short flight':'Hold launch longer to climb.',
      'Hard landing':plan?.cutoffLost?'Save at least '+plan.limitPct.toFixed(2)+'% landing fuel before you coast.':Scene.debrief.advice,
      'Off target':'Steer between the cyan marks with A and D.',
      'Too much drift':'Tap the opposite arrow to cancel sideways drift.',
      'Missed separation':'Hold to 100 km. Let go, then tap in the cyan band.',
      'Missed port':'Line up with the ring. Countersteer to stop drifting.',
      'Approach too fast':'Tap the brake until closing speed is at most 0.55 m/s.'
    }
    if(booth&&solo)return tell('Altitude Run  /  No score',s.result,reasons[s.result],'Hold to retry',amber,stats)
    return tell(s.recovered?'Booster saved':'Flight ended',s.result,reasons[s.result],s.recovered?s.arrived?'Retry approach':'Retry transfer':'Hold to retry',amber,s.recovered&&!s.arrived?'Speed '+s.speed.toFixed(1)+' m/s  ·  '+Math.round(s.progress/Flight.routeInfo(s).track.length*100)+'% flown':s.result.startsWith('Missed')&&earth?'Peak '+dist(s.peak):stats)
  }
  if(s.phase==='recovered')return tell(stage,'Booster recovered','Touchdown at '+s.recoverySpeed.toFixed(2)+' m/s. Take control of the '+(s.mission===5?'rescue lander.':s.mission===3?'crew capsule.':'lander.'),'Continue',ice)
  if(s.phase==='handoff'&&s.mission===5)return tell(stage,'Signal acquired','Engineer Mira is stranded on Nix.','Connecting',ice)
  if(s.phase==='handoff')return tell('Booster secured','Tracking payload','Follow the cyan rings with A and D.','Connecting',ice)
  if(s.phase==='injection'||s.phase==='transfer'){
    const r=Flight.routeInfo(s)
    const dir=r.lead>0?'right':'left'
    const aligned=Math.abs(r.lead)<(r.final?1.35:1.9)
    const aim=aligned?'On course':'Steer '+dir
    const gate=s.mark>0&&s.elapsedFlight-s.crossedAt<1.25?'  ·  Last ring '+Math.round(s.gates[s.mark-1]*100)+'%':''
    const name=r.track.title+gate
    if(s.phase==='injection')return tell(name+'  /  Departure','Fly through the rings','Hold thrust and steer '+dir+' to the first ring.','Hold thrust',ice)
    if(!r.final){
      const closing=s.mark+1===r.track.marks.length
      const full=s.speed>=r.cruise-.01
      const title=s.speed<1.2?'Hold thrust':aim
      return tell(name+'  /  Gate '+(s.mark+1)+' of '+r.track.marks.length,title,
        closing?'Release thrust after this ring.':full?'Coast. Center each ring to keep your speed.':'Hold thrust. Center each ring to keep your speed.',
        full?'Coast':'Hold thrust',aligned?ice:cream)
    }
    const safe=s.speed<=r.track.limit
    const approach=name+'  /  Capture'
    const line=aim+'  ·  Arrive at ≤ '+r.track.limit+' m/s'
    if(!s.canBrake)return tell(approach,'Release thrust','Release, then hold to brake.','Release',amber)
    if(s.nudge||s.speed<1.2)return tell(approach,s.wasDown?'Release':'Ease forward','Release, then press to move forward.',s.wasDown?'Release':'Hold thrust',ice)
    if(safe)return tell(approach,s.wasDown?'Release brake':aim,line,s.wasDown?'Release':'Coast',ice)
    if(r.brakeIn<.68||s.power)return tell(approach,'Hold brake',line,'Hold brake',amber)
    return tell(approach,'Brake in '+r.brakeIn.toFixed(1)+' s',line,'Coast',cream)
  }
  if(s.phase==='approach'){
    if(dock)return tell('Transfer complete',titles.iss,'Steer left, then countersteer. Tap to slow to 0.55 m/s.','Docking soon',ice)
    const u=s.stageTime/Flight.entryDuration(s),mars=s.body==='mars'
    const heading=u<.16?'Stage separation':u<.58?(mars?'Atmospheric entry':'Deorbit burn'):u<.83?'Powered descent':'Final approach'
    const off=Flight.entryCorrection(s)
    const steer=off>0?'Steer right':off<0?'Steer left':'On course'
    const tip=u<.73?'Use A and D to line up with the pad.':'Tap to brake at '+p.zone+' m.'
    return tell(titles[s.body]+'  /  '+heading,steer,tip,u<.75?'Steer':'Brake at '+p.zone+' m',off?cream:ice)
  }
  const layer=s.h<11000?'Troposphere':s.h<50000?'Stratosphere':s.h<85000?'Mesosphere':'Thermosphere'
  if(s.phase==='ascent'){
    if(!solo){
      const goal=Flight.pitchTarget(s.h),error=goal-s.pitch
      const turn=Math.abs(error)>2.25
      const title=turn?'Tilt '+(error>0?'right':'left'):s.h<520?'Climb to 100 km':'On course'
      const tip=s.h<520?'Hold thrust. Steer right as the target moves.':s.h<68000?'Hold thrust. Match the tilt for a faster transfer.':'At 100 km, let go. Then tap in the cyan band.'
      return tell(layer+'  /  Ascent',title,tip,s.power?'Hold thrust':'Resume thrust',turn?amber:ice)
    }
    if(plan.cue==='risk')return tell('Landing at risk','Release now','You’re burning the landing reserve.','Release','#ff866a')
    if(plan.cue==='release')return tell('Save landing fuel','Release now','Coast to the predicted peak.','Release',amber)
    return tell('Altitude run  /  '+layer,'Release in '+(Math.ceil((plan.burnLeft-.5)*10)/10).toFixed(1)+' s','Cyan fuel is for landing.','Hold thrust')
  }
  if(s.phase==='staging'){
    const {center,band}=Flight.splitWindow
    const delta=center-s.stageTime,late=delta < -band
    const stage='100 km  /  Payload separation'
    if(s.wasDown)return tell(stage,'Release thrust','Let go first. Tap again in the cyan band.','Let go',amber)
    if(delta>band)return tell(stage,'Wait for cyan','Tap when the marker reaches the center.','Separate',cream)
    if(late)return tell(stage,'Late separation','Tap before the backup fires.','Separate',amber)
    return tell(stage,'Tap now','Detach the payload.','Separate',ice)
  }
  if(s.phase==='separation'){
    const {label,offset,backup}=s.split
    const tip=backup?'Window missed. Correcting course.':Math.abs(offset)<=Flight.splitWindow.band?
      'Payload on course. No correction needed.':Math.abs(offset).toFixed(2)+' s '+(offset<0?'early':'late')+'  ·  Correcting course'
    return tell('100 km  /  Space',label,tip,s.wasDown?'Release':'Coasting',backup||Math.abs(offset)>Flight.splitWindow.band?amber:ice)
  }
  if(s.phase==='coast'&&s.stageTime<s.split?.correction&&Math.abs(s.split.offset)>Flight.splitWindow.band)
    return tell(stage,'Correcting course',(s.split.correction-s.stageTime).toFixed(1)+' s to stabilize the payload.','Coasting',amber)
  if(solo&&!s.fuel&&['coast','entry'].includes(s.phase))return tell('Propellant depleted','Out of fuel','Release sooner on the next flight.','Empty',amber)
  if(solo&&(s.phase==='coast'||s.phase==='entry')){
    const dir=Flight.padCorrection(s)
    if(s.h>=1000){
      const up=s.phase==='coast',space=s.h>=Flight.KARMAN
      const title=up?'Coasting':s.stageTime<1.2?'Peak  ·  '+dist(s.peak):space?'Returning':'Reentry'
      const steer=dir>0?'Steer right':dir<0?'Steer left':''
      const tip=space?'Save fuel for touchdown.':up?'Engines off. Coast to your peak.':'Tap the brake at '+Math.round(plan.zone)+' m.'
      return tell('Altitude run  /  '+(space?'Space':layer),steer||title,tip,'Coasting',dir?amber:ice)
    }
    return tell('Peak  /  '+dist(plan.peak),dir?dir>0?'Steer right':'Steer left':'Coasting',
      'Wind '+s.wind.toFixed(1)+' m/s →  ·  Brake at '+Math.round(plan.zone)+' m.','Coasting',dir?amber:ice)
  }
  if(s.phase==='coast')return tell(stage,'Coasting',s.separated?'Booster coasting to apogee.':'Coasting toward separation.','Coasting')
  if(s.phase==='entry')return tell('Booster return',s.h>100000?'Falling back':'Reentry','Drag slows the booster. Prepare to steer.','Coasting')
  if(!s.fuel)return tell('Propellant depleted','Out of fuel','Use the side jets to line up.','Empty',amber)
  const off=Math.abs(s.x)>p.limit,drift=Math.abs(s.vx)>p.drift
  const correction=solo?Flight.padCorrection(s):0
  const aim=correction?(correction>0?'Steer right':'Steer left'):off?(s.x>0?'Steer left':'Steer right'):drift?(s.vx>0?'Counter left':'Counter right'):dock?'Aligned':'Over pad'
  if(dock){
    const slow=s.vy>-.23,fast=s.vy<-.55
    const action=slow?'Pulse forward':fast?'Tap brake':'Coast'
    return tell('Docking  /  '+aim,action,slow?'Tap to move toward the port.':fast?'Close at 0.55 m/s or less.':'Match drift within 0.55 m/s.',action,fast||off||drift?amber:ice)
  }
  if(solo&&s.h<plan.zone+6&&!s.wasDown){
    const tap=plan.cue==='tap'
    return tell(aim,tap?'Tap brake':plan.impact<=5?'Coast to pad':'Coast',tap?'One short press.':'Tap when prompted.',tap?'Tap brake':'Coast',tap?amber:ice)
  }
  if(s.wasDown&&!s.burst)return tell(aim,'Release','Release before the next tap.','Release',amber)
  if(s.h>Flight.zone(s))return tell('Approach',aim,'At '+Math.round(Flight.zone(s))+' m, tap twice a second.','Tap brake',off||drift?amber:cream)
  const coast=s.vy>=-(earth?3.8:s.body==='mars'?3.5:2.5)
  tell(aim,coast?'Coast':s.h>=Flight.bottom(s)?'Tap brake':'Slow down','',coast?'Coast':'Tap brake',coast?ice:amber)
}
// Amber is fuel that can still be spent on climbing. The cyan segment
// follows the changing descent estimate and has its own marker on the tank.
function instruments(s,plan,pct){
  const active=!paused&&['ascent','coast','entry','return'].includes(s.phase)
  const budget=!!plan&&active,turn=active&&s.mission!==1&&s.phase==='ascent'&&s.h>50
  const route=!paused&&['transfer','injection'].includes(s.phase)
  const entry=!paused&&s.phase==='approach'&&s.body!=='iss'
  const guide=$('guide')
  guide.hidden=!(turn||budget||route||entry)
  $app.classList.toggle('planning',budget)
  const mark=budget&&plan.showLimit
  $('cutoffTick').hidden=$('cutoffLabel').hidden=$('cutoffValue').hidden=!mark
  $app.classList.toggle('belowCutoff',mark&&plan.cutoffLost)
  if(mark){
    const limit=plan.limitPct.toFixed(2)+'%'
    if($('cutoffValue').textContent!==limit){
      $('cutoffValue').textContent=limit
      $app.style.setProperty('--cutoff',plan.limitPct+'%')
    }
  }
  $('reserveRisk').hidden=!budget||(!plan.cutoffLost&&plan.margin>=0)
  $app.classList.toggle('routing',route||turn||entry)
  $('left').classList.remove('suggest')
  $('right').classList.remove('suggest')
  if(guide.hidden)return
  let left,right,fill,width,needle,hot=false,dir=0
  if(budget){
    const need=Math.ceil(100*plan.reserve/s.cap)
    // A negative margin can be hidden when the two percentages round up alike.
    if(plan.cutoffLost||plan.margin<0){
      const warning=plan.cutoffLost?'Landing impossible':need===pct?'Short by <1%':'Landing at risk'
      if($('reserveRisk').textContent!==warning)$('reserveRisk').textContent=warning
    }
    const down=s.phase==='return'
    dir=booth&&s.phase==='ascent'?0:Flight.padCorrection(s)
    left=down?(plan.taps?plan.taps+' tap'+(plan.taps===1?'':'s')+' est.':plan.impact>5?'Too fast':'Coast to pad'):dist(plan.peak)
    const forecast=s.phase==='ascent'?'Peak if released':s.phase==='coast'?'Projected peak':down?'Braking':'Peak altitude'
    if($('forecastLabel').textContent!==forecast)$('forecastLabel').textContent=forecast
    right=need+'%'
    fill=0;width=need;needle=pct
    hot=plan.margin<0
    $app.style.setProperty('--need',100*plan.reserve/s.cap+'%')
    $app.style.setProperty('--has',100*s.fuel/s.cap+'%')
  }else if(entry){
    const lead=s.x+s.entryDrift/3.1
    dir=Flight.entryCorrection(s)
    hot=Math.abs(lead)>Flight.planets[s.body].limit
    left='Pad offset  '+Math.abs(s.x).toFixed(1)+' m'
    right=dir?dir>0?'Right  →':'←  Left':'Aligned'
    width=Flight.planets[s.body].limit*6;fill=50-width/2
    needle=Math.min(99,Math.max(1,50+lead*3))
  }else if(turn){
    const target=Flight.pitchTarget(s.h)
    left='Tilt  '+Math.round(s.pitch)+'°'
    right='Target  '+Math.round(target)+'°'
    fill=Math.max(0,target-4)/74*100;width=(target+4)/74*100-fill;needle=s.pitch/74*100
    dir=target-s.pitch;hot=Math.abs(dir)>6
    if(Math.abs(dir)<2.25)dir=0
  }else{
    const r=Flight.routeInfo(s)
    const delta=r.lead
    dir=Math.abs(delta)<(r.final?1.35:1.9)?0:delta
    hot=Math.abs(delta)>r.width
    const eta=(r.z-s.progress)/Math.max(.001,s.speed)
    left=r.final?'Capture':s.speed>1?'Gate in  '+eta.toFixed(1)+' s':'Gate '+(s.mark+1)+' / '+r.track.marks.length
    right=dir?(dir>0?'Right  →':'←  Left'):'Aligned'
    width=r.width*6;fill=50-width/2;needle=Math.min(99,Math.max(1,50-delta*3))
  }
  if(dir)$(dir>0?'right':'left').classList.add('suggest')
  $('gNow').textContent=left
  $('gGoal').textContent=right
  guide.classList.toggle('warn',hot)
  guide.style.setProperty('--start',fill+'%')
  guide.style.setProperty('--band',width+'%')
  guide.style.setProperty('--pin',needle+'%')
}
function hud(s){
  $app.classList.toggle('deepSpace',!!s.horizon)
  if(s.horizon){
    const caption=paused||selecting?'':Sound.horizon(s.horizon)
    Scene.horizon.hud(s,paused,caption,tell,bestTimes[5],retryDelay)
    if(booth){
      booth.update(s,paused,0)
      $('nextLevel').hidden=true
      $('met').textContent='T+'+booth.clockTime(s.time)
      if(!paused&&s.success)tell('Crew rescued',booth.clockTime(s.time),booth.result(),retryDelay>0?'Stand by':'Fly again',ice,
        'Pine Ridge  ·  '+s.horizon.homeTouchdown.toFixed(1)+' m/s  ·  '+s.retries+(s.retries===1?' retry':' retries'))
    }
    return
  }
  if($('telemetry').dataset.horizon){
    $('driveMeter').hidden=true
    delete $app.dataset.drive
    delete $('telemetry').dataset.horizon
    $('speedUnit').textContent='m/s'
    $('vel').style.color=$('telemetry').style.color=''
    $('burn').classList.remove('escapeBurn','nitro')
    $app.classList.remove('closing','captured','returned','jumping','prejump','canCoast')
  }
  const plan=Flight.hudPlan(s)
  const p=Flight.planets[s.body]||Flight.planets.earth,dock=s.body==='iss'
  const fuel=100*s.fuel/(s.separated&&s.body==='earth'?s.stagingFuel||1:s.cap)
  const pct=s.success?fuel.toFixed(1):Math.min(100,Math.ceil(fuel))
  const returning=s.phase==='return',active=!paused&&['return','ascent','entry','coast','staging','separation'].includes(s.phase)
  const meter=$('splitMeter')
  meter.hidden=paused||s.phase!=='staging'
  if(!meter.hidden){
    const {center,band,end}=Flight.splitWindow
    meter.style.setProperty('--zone',200*band/end+'%')
    meter.style.setProperty('--cursor',100*s.stageTime/end+'%')
    meter.classList.toggle('aligned',Math.abs(s.stageTime-center)<=band)
  }
  const showSpeed=returning&&!paused&&!dock&&s.fuel>0&&s.h<=Flight.zone(s)&&!(s.wasDown&&!s.burst)
  $app.classList.toggle('flying',active||!paused&&['injection','transfer','approach','handoff'].includes(s.phase))
  $app.classList.toggle('remoteNotice',s.body!=='earth'&&!paused)
  $app.classList.toggle('landed',!paused&&(s.phase==='recovered'||s.phase==='done'&&s.success))
  document.body.classList.toggle('show-speed',showSpeed)
  document.body.classList.toggle('in-zone',showSpeed&&s.vy<-p.safe)
  $('burn').style.setProperty('--pulse',returning&&!paused?s.burst/Flight.BURST_TICKS:0)
  // The last viable cutoff and the first impossible one both round up to 6%.
  const shownFuel=plan?.showLimit&&fuel<10?fuel.toFixed(2):pct
  const vals={altLabel:dock?'Range':'Altitude',velLabel:dock?'Closing':'Vert. speed',unit:s.h>=1000?'km':'m',alt:s.h>=1000?(s.h/1000).toFixed(1):s.h.toFixed(1),vel:dock?(-s.vy).toFixed(2):s.h>=1000?s.vy.toFixed():s.vy.toFixed(1),fuel:shownFuel+'%'}
  const seconds=Math.floor(s.time+1e-6)
  vals.met=countTicks?'T−00:00:0'+countNumber():'T+'+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(n=>String(n).padStart(2,'0')).join(':')
  if(booth&&s.mission>1&&!countTicks)vals.met='T+'+booth.clockTime(s.time)
  const enRoute=s.recovered&&!s.arrived&&s.body!=='earth'&&s.mission!==5
  const lateral=enRoute?s.slip:s.vx
  vals.drift='Drift '+lateral.toFixed(dock&&!enRoute?2:1)+' m/s'
  if(enRoute){
    const r=Flight.routeInfo(s)
    Object.assign(vals,{altLabel:r.track.title,alt:Math.min(100,Math.floor(r.progress*100)),unit:'%',velLabel:'Speed',vel:s.speed.toFixed(1)})
  }
  $('fuelLabel').textContent=s.separated&&s.body==='earth'?'Reserve':'Fuel'
  for(const k in vals)if($(k).textContent!==String(vals[k]))$(k).textContent=vals[k]
  $('bar').style.width=pct+'%'
  $('bar').style.setProperty('--fuel-color',pct<=15?'#ff8061':'#fff')
  const speedColor=s.vy>0?cream:s.vy < -p.safe?amber:ice
  if(showSpeed){
    const scale=Math.max(12,p.safe*3)
    $('limit').textContent='≤ '+p.safe+' m/s'
    $('needle').parentElement.style.setProperty('--safe',100*p.safe/scale+'%')
    $('rate').textContent=(s.vy>0?'↑ ':'↓ ')+hintSpeed(s)+' m/s'
    $('rate').style.color=speedColor
    $('needle').style.left=Math.min(100,100*Math.abs(s.vy)/scale)+'%'
  }
  const site=s.mission===5?'earth':Flight.destinations[s.mission]
  $('explore').disabled=!['ready','done'].includes(s.phase)
  $('explore').dataset.site=site
  $('explore').title='Explore '+titles[site]
  $('explore').setAttribute('aria-label',$('explore').title)
  $('nextLevel').hidden=!!booth||paused||!s.success
  $('certificateOpen').hidden=paused||!s.success
  $('nextLevel').textContent=s.mission===missionCount?'All missions':'Next  ·  '+names[s.mission+1]+'  →'
  const arrow=v=>Math.abs(v)<.05?'·':v<0?'←':'→'
  const speed=v=>arrow(v)+' '+Math.abs(v).toFixed(dock?2:1)
  let info=''
  if(active){
    if(s.mission===1&&s.phase!=='return')info=s.h>=1000?Math.round(s.warp)+'× flight time':''
    else if(s.phase==='ascent'&&s.h>50||s.phase==='staging')info=''
    else if(!returning&&s.mission!==1)info='<b>Stage 01 / 02</b>\n'+(s.phase==='separation'?'Separated':Math.round(s.warp)+'× flight time')
    else{
      info='<b>'+(s.body==='moon'||dock?'Offset '+speed(s.x)+' m':'Wind '+speed(s.wind)+' m/s')+'</b>'
      if(returning&&s.body==='earth'&&s.mission!==1)info+='\nPeak '+dist(s.peak)
      if(returning&&!dock&&!showSpeed)info+='\nLand at ≤ '+p.safe+' m/s'
    }
  }
  $('telemetry').hidden=!info
  if(info!==$('telemetry').dataset.text){$('telemetry').innerHTML=info;$('telemetry').dataset.text=info}
  instruments(s,plan,pct)
  const ghost=Scene.race.hud(s,paused,countTicks)
  booth?.update(s,paused,countTicks/(3*secondTicks),plan,ghost)
  guidance(s,plan)
  if(!paused&&!selecting)Control.update(s,plan,Number(down('right'))-Number(down('left')))
}
let prev=0,acc=0
const handoff=booth?.sessionTimer(touched=>{
  if(Scene.replay.visible)return Scene.replay.running?'':'pause'
  if(booth.board.visible||selecting||$('flagDialog').open||Scene.certificate.visible||Scene.race.visible)return 'setup'
  if(rolloutStart!==null||countTicks)return ''
  if(paused)return 'pause'
  if(flight.phase==='done')return 'result'
  if(flight.phase==='recovered')return 'waiting'
  if(['ready','deck'].includes(flight.horizon?.stage))return 'waiting'
  if(!active.size&&flight.phase==='injection')return 'waiting'
  if(!active.size&&flight.phase==='transfer'){
    // One tap can leave the probe crawling for minutes. Use the full leg
    // so the timer stays armed as the remaining distance shrinks.
    const {track,z}=Flight.routeInfo(flight)
    const from=flight.mark?track.marks[flight.mark-1][0]:0
    if(flight.speed*70<z-from)return 'waiting'
  }
  return flight.phase==='ready'&&(touched||booth.chosen||flight.mission!==1)?'setup':''
},()=>backToBooth(true))
function frame(ms){
  if(graphicsLost){requestAnimationFrame(frame);return}
  handoff?.check()
  const flying=!selecting&&!paused&&!booth?.board.visible&&!Scene.certificate.visible&&!Scene.race.visible&&
    !['ready','done','recovered','injection'].includes(flight.phase)
  Scene.graphics.frame(ms,!document.hidden&&(Scene.replay.visible?Scene.replay.running:flying))
  if(Scene.replay.visible||Scene.replay.monitor){
    if(Scene.replay.visible){
      Sound.music(null)
      Scene.replay.frame(ms)
    }
    prev=ms;requestAnimationFrame(frame);return
  }
  if(booth&&booth.attract.update(ms,handoff.untouched&&!selecting&&!paused&&!booth.chosen&&
      flight.mission===1&&flight.phase==='ready'&&!countTicks&&rolloutStart===null&&
      !booth.board.visible&&!Scene.certificate.visible&&!$('flagDialog').open&&!booth.inspecting())){
    Sound.music(null)
    prev=ms;requestAnimationFrame(frame);return
  }
  if(booth?.board.visible||Scene.certificate.visible||Scene.race.visible){
    Sound.music(Scene.certificate.visible?'landing':null)
    prev=ms;requestAnimationFrame(frame);return
  }
  if(rolloutStart!==null){
    prev=ms
    if(transportFrame(ms)){
      Sound.music(musicCue(flight,false,0,true))
      requestAnimationFrame(frame);return
    }
  }
  const dt=paused||selecting||!prev?0:Math.max(0,Math.min(.1,(ms-prev)/1000))
  prev=ms;acc+=dt
  while(acc>=Flight.DT){tick();acc-=Flight.DT}
  // Read the completed physics tick so the score and the radio hear a
  // countdown, boundary crossing or touchdown on the same frame.
  const screen=selecting?(panel==='routes'?previewMission:true):false
  Sound.music(paused?null:musicCue(flight,screen,countTicks))
  const engine=flight.power||.72*Scene.trackerPower(flight)
  if(lastEngine!==engine&&!paused&&!selecting){lastEngine=engine;Sound.motor(engine)}
  if(selecting){
    if(panel==='garage')Scene.hangar.render(ms)
    else Scene.title(ms,panel==='routes'?Flight.destinations[previewMission]:undefined)
  }else{
    hud(flight)
    handoff?.check()
    if(booth&&flight.phase==='ready'&&!(countTicks&&Scene.cinematics))Scene.title(ms,undefined,countTicks/secondTicks)
    else Scene.draw(flight,dt,launching,countTicks/secondTicks)
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize',Scene.resize)
$('replay').addEventListener('beforetoggle',e=>{
  if(e.newState==='open'){Sound.silence();Sound.motor(0);lastEngine=0}
})
Scene.resize()
menu(!valid(first))
if(!query.has('practice'))Scene.prepareFlight(flight.mission)
if(first===5&&query.has('practice')){
  flight=Flight.checkpoint(flight)
  beginRescue(flight,true,query.has('flyby'))
}
if(booth)hud(flight)
if(query.has('hangar')&&selecting){
  openGarage()
  $('status').hidden=true
  document.body.dataset.ready='yes'
}
requestAnimationFrame(frame)
