import {countries,models,flagImage} from 'airframes'
import {badge,flagPicker} from 'flag-picker'
import {callsign as clean,createStandings,clockTime,percent,missionNames} from 'standings'
import {broadcast} from 'broadcast'
import {operations} from 'operations'
import {gapToNext,sessionTimer} from 'handoff'
import {altitude as format,createLeaderboard} from 'leaderboard'
import {attractMode} from 'attract'

const $=id=>document.getElementById(id)
const prefixes=['Nova','Comet','Vega','Orbit','Luna','Astra','Pulsar','Solar','Delta','Orion','Apollo','Raven']
const pick=n=>Math.floor(Math.random()*n)
const newId=()=>crypto.getRandomValues(new Uint32Array(4)).join('-')
// A fresh session never inherits a previous pilot's identity or best flight.
function freshPilot(previous){
  const prefix=prefixes[pick(prefixes.length)].toUpperCase()+'-'
  const number=10+pick(90)
  const name=prefix+(prefix+number===previous?number%90+10:number)
  return {id:newId(),name,country:''}
}

export function createBooth(ship,renderer){
  const metrics=operations()
  const app=$('app'),input=$('callsign'),flag=$('pilotCountry'),dialog=$('flagDialog')
  let pilot,model,mission,flightId,improved=false,checkAt=0,view,inspectUntil=0
  const boards=new Map()
  function scores(n=1){
    if(!boards.has(n))boards.set(n,createStandings({mission:n}))
    return boards.get(n)
  }
  const attract=attractMode(ship,renderer,scores(),format,badge)
  const board=createLeaderboard(scores,()=>pilot.id,()=>mission||1)
  let challenge=null
  let livePilot
  const report=broadcast(()=>livePilot,n=>scores(n).read(),()=>challenge)
  for(const id of ['openBoard','dailyRecord','missionGoal','rankLink'])$(id).onclick=()=>board.open()
  app.classList.add('booth')
  $('exitRoutes').textContent='←  Booth'
  $('explore').hidden=true
  $('expand').classList.add('boothExpand')
  document.querySelector('.tools').append($('expand'))
  app.append(dialog)
  $('action').setAttribute('aria-live','polite')

  let resultText=''
  function loadTarget(){
    const {target,rows,temporary,pro}=scores(mission).read()
    const timed=mission>1,display=timed?clockTime:format
    const label=$('proTarget')
    label.hidden=!pro
    if(!label.hidden){
      label.querySelector('b').textContent=pro.name
      label.querySelector('strong').textContent=display(pro.score)
    }
    if(timed){
      $('timeLabel').textContent=target?'Fastest today':'Daily leaderboard'
      $('timeTarget').textContent=target?clockTime(target):'Set a time'
    }else{
      $('targetLabel').textContent=target?'Today’s best':'Today’s target'
      $('boothTarget').textContent=target?format(target):'100 km'
    }
    const best=rows.find(r=>r.pilotId===pilot.id)
    const leading=best?.rank===1&&(timed||best.score>=target)
    const achievement=leading?(rows[1]?.rank===1?'Joint leader':'New daily best'):'Personal best'
    const verdict=timed?missionNames[mission]:'Safe touchdown'
    resultText=improved&&best?verdict+'  ·  '+achievement:verdict
    const rank=best?'Rank #'+best.rank+'  ·  Best '+display(best.score):'View leaderboard'
    $('rankInfo').textContent=rank+(temporary?'  ·  Memory only':'')
    const gap=view==='result'?gapToNext(rows,best):''
    $('rankGap').textContent=gap
    $('rankGap').hidden=!gap
    checkAt=Date.now()+1000
  }
  function begin(n){
    metrics.begin(n)
    leader=null
    flightId=newId()
    const pro=scores(n).read().pro
    challenge=pro?{name:pro.name,score:pro.score}:null
    improved=false
  }
  let leader=null
  function finish(s){
    if(!flightId||s.mission!==mission)return
    const standings=scores(mission)
    // Ranking mutates the stored rows. Snapshot the pilot's place before saving.
    const prior=standings.read().rows.find(r=>r.pilotId===pilot.id)
    const previous=prior&&{rank:prior.rank,score:prior.score,time:prior.time}
    improved=standings.finish(s,pilot,model.id,flightId)
    leader=improved&&standings.read().rows[0]?.flightId===flightId?flightId:null
    flightId=null
    loadTarget()
    const rank=standings.read().rows.find(r=>r.pilotId===pilot.id)?.rank
    return {rank,challenge,previous,improved}
  }
  function paint(){
    // Publish an immutable identity only when the pilot or markings change.
    livePilot={...pilot,model:(model??models[0]).id}
    const name=countries.find(c=>c.code===pilot.country)?.name||'No flag'
    $('pilotCountryName').textContent=name
    flag.title=name
    for(const icon of [$('pilotFlag'),$('flightFlag')]){
      badge(icon,pilot.country)
      icon.hidden=!pilot.country
    }
    $('pilotTag').textContent=pilot.name
    $('progress').textContent=pilot.name
    $('equipped').textContent=model?.name??''
    $('garageOpen').title=model?'Change rocket · '+model.name:'Choose your rocket'
    // Show Pioneer as a preview until this pilot explicitly equips a rocket.
    ship.fit({id:(model??models[0]).id,name:pilot.name,country:pilot.country})
    renderer.shadowMap.needsUpdate=true
    window.Scene?.reset()
  }
  function newPilot(){
    metrics.end()
    leader=null
    flightId=null;improved=false
    challenge=null
    inspectUntil=0
    pilot=freshPilot(pilot?.name)
    model=null
    input.value=pilot.name
    $('flagSearch').value=''
    $('rolloutName').textContent=''
    paint()
    loadTarget()
  }
  function equip(design){
    inspectUntil=0
    model=models.find(m=>m.id===design.id)
    pilot.name=clean(design.name)||pilot.name
    input.value=pilot.name
    pilot.country=design.country
    paint()
  }
  // A short hold lets the player see the finished markings after making a
  // choice, and keeps the camera in place between the two fields.
  function preview(name,country){
    ship.previewMarkings(name,country)
    window.Scene?.reset()
  }
  input.onfocus=()=>input.select()
  input.oninput=()=>preview(clean(input.value),pilot.country)
  input.onblur=()=>{
    const name=clean(input.value)||pilot.name
    input.value=name
    pilot.name=name
    paint()
    inspectUntil=performance.now()+850
  }
  input.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape')input.value=pilot.name
    if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();input.blur()}
  }
  flagPicker(flag,()=>pilot.country,code=>{pilot.country=code;paint()},$('burn'),
    code=>preview(pilot.name,code))
  dialog.addEventListener('close',()=>{
    if($('hangar').hidden)inspectUntil=performance.now()+1300
  })
  function inspecting(){
    if($('pilotFields').inert)return false
    return document.activeElement===input||document.activeElement===flag||dialog.open||performance.now()<inspectUntil
  }
  flagImage.addEventListener('load',()=>window.Scene?.reset(),{once:true})
  newPilot()

  function showMission(n){
    mission=n
    const [first,last]=Flight.names[n].split(' ')
    document.title=first+' '+last[0].toUpperCase()+last.slice(1)+" · Space's the Limit"
    $('boothPad').dataset.program=n
    $('boothLabel').textContent=n===1?'Daily challenge':'Time trial  /  Mission 0'+n
    $('boothTitle').firstElementChild.textContent=first
    $('boothTitle').lastElementChild.textContent=last
    $('boothBrief').textContent=[
      '', 'Climb as high as you can. Land safely to score.',
      'Recover the booster and land on Mars. Fastest time wins.',
      'Recover the booster and dock at the ISS. Fastest time wins.',
      'Recover the booster and land on the Moon. Fastest time wins.',
      'Rescue Mira and fly home to Pine Ridge. Fastest round trip wins.'
    ][n]
    $('dailyRecord').hidden=n!==1
    $('missionGoal').hidden=n===1
    $('openBoard').title=missionNames[n]+' leaderboard'
    loadTarget()
  }
  function update(s,paused,count,plan,ghost){
    if(s.phase==='ready')challenge=null
    report(s,paused,count,ghost,plan)
    const proFlight=$('proFlight')
    proFlight.hidden=!challenge||s.phase==='done'||paused||!!plan?.cutoffLost
    if(!proFlight.hidden){
      const text=s.mission>1?'Pro time · '+clockTime(challenge.score):
        Math.floor(s.peak*10)/10>challenge.score?'Land to beat the pro':'Pro target · '+format(challenge.score)
      if(proFlight.textContent!==text)proFlight.textContent=text
    }
    const ready=s.phase==='ready'&&!paused,done=s.phase==='done'&&!paused
    if(mission!==s.mission)showMission(s.mission)
    const state=ready?'pad':done?'result':paused?'paused':'flight'
    const cue=state==='flight'&&s.mission===1?(plan.cue==='risk'?'release':plan.cue):''
    if(app.dataset.cue!==cue)app.dataset.cue=cue
    if(view!==state){
      view=state
      app.dataset.booth=view
      $('boothPad').hidden=$('padLocation').hidden=$('otherMissions').hidden=!ready
      $('flightPilot').hidden=ready
      $('nextPilot').hidden=!done
      $('openBoard').hidden=!ready
      $('boothSettings').hidden=!ready
      $('rankLink').hidden=!done
      if(done&&s.success&&s.mission>1&&!s.horizon)$('flightVerdict').textContent=summary(s)
      $('proResult').hidden=!done||!challenge
      if(done&&challenge){
        const timed=s.mission>1,delta=timed?challenge.score-Math.round(s.time*100)/100:s.score-challenge.score
        const gap=timed?Math.abs(delta).toFixed(2)+' s':format(Math.abs(delta))
        $('proResult').textContent=!s.success?'Pro challenge · Safe finish required':
          delta>0?'Pro beaten by '+gap:delta===0?(timed?'Pro time matched':'Pro matched · Fly higher to win'):
          gap+(timed?' behind the pro':' below the pro')
      }
      $('missions').hidden=!ready&&!paused&&!done
      $('missions').textContent=done?'Back to booth':'New pilot'
      $('missions').title=done?'Return with this pilot':'Start a fresh pilot session'
      $('missions').disabled=$('otherMissions').disabled=false
      $('expand').hidden=!ready||!document.fullscreenEnabled
      $('restart').hidden=ready||done
      $('pause').hidden=ready||done
      if(ready||done)loadTarget()
    }
    if((ready||done)&&Date.now()>=checkAt)loadTarget()
    if(ready){
      if(count)inspectUntil=0
      if($('pilotFields').inert!==(count>0)){
        $('pilotFields').inert=count>0
        $('missions').disabled=$('otherMissions').disabled=$('openBoard').disabled=$('dailyRecord').disabled=$('missionGoal').disabled=count>0
      }
      $('burn').style.setProperty('--count',count)
    }
  }
  function summary(s){
    const tilt='Tilt '+percent(s.tiltMatch)
    const gates=s.gates.length?'  ·  Rings '+percent(s.gates.reduce((a,b)=>a+b,0)/s.gates.length):''
    return tilt+gates+'  ·  '+s.retries+(s.retries===1?' retry':' retries')
  }
  return {update,begin,finish,newPilot,equip,inspecting,board,attract,metrics,sessionTimer,result:()=>resultText,summary,clockTime,format,guide,get leader(){return leader},get pilot(){return pilot},get chosen(){return !!model}}
}

// Only one instruction takes priority at a time. The flight model owns both
// the cutoff estimate and the tap windows. These cues never apply thrust.
function guide(s,plan,tell){
  const amber='#ffbe66',cyan='#8df6e7',stage='Altitude Run'
  if(s.phase==='ascent'){
    if(plan.cue==='risk')return tell(stage,'Release now','You’re burning the landing reserve.','Release','#ff9779')
    if(plan.cue==='release')return tell(stage,'Release now','Coast to your peak. Keep the cyan fuel.','Release',amber)
    const left=(Math.ceil((plan.burnLeft-.5)*10)/10).toFixed(1)
    return tell(stage,'Hold to climb','Release in '+left+' s  ·  Cyan fuel is for landing.','Hold thrust')
  }
  if(!s.fuel)return tell(stage,'Out of fuel','Release earlier on your next flight.','Empty',amber)
  const dir=Flight.padCorrection(s),landing=s.phase==='return'
  const steer=dir>0?'Steer right':'Steer left'
  if(landing&&s.wasDown)return tell(stage,'Release','Each press fires one brake pulse.','Release',amber)
  if(landing&&plan.cue==='tap')return tell(stage,'Tap brake','One short press.','Tap brake',amber)
  if(dir)return tell(stage,steer,'Follow the lit arrow to line up with the pad.','Coast',amber)
  if(landing&&s.h<=plan.zone+6)return tell(stage,plan.impact<=5?'Coast to pad':'Coast','Wait for the next tap cue.','Coast',cyan)
  if(s.phase==='coast')return tell(stage,'Coast to your peak','Engines off. Save fuel for landing.','Coast',cyan)
  return tell(stage,'On course','Start tapping at '+Math.round(plan.zone)+' m.','Coast',cyan)
}
