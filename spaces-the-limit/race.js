import {localDay} from 'standings'
import {advance,encode,replayStore,track,approachLog,reserveGrade} from 'race-data'
import {skillReport,height,outcome} from 'skill-report'
import {ghostModel} from 'ghost'
import {models} from 'airframes'

const $=id=>document.getElementById(id)
const text=(el,message)=>{if(el.textContent!==message)el.textContent=message}
const states={ascent:'Boost',coast:'Coast',entry:'Reentry',return:'Approach'}

export function flightRace(booth,ship,world){
  const toggle=$('ghostSwitch'),live=$('raceLive'),report=skillReport(),model=ghostModel(world)
  const key='spaces-the-limit.'+(booth?'booth':'campaign')+'.ghost.v1'
  let storage
  try{storage=window.localStorage}catch{}
  const store=replayStore(key,storage)
  let owner,day,enabled=true,opponent,attempt
  if(!booth)$('results').after(toggle)
  toggle.onclick=()=>{
    enabled=!enabled
    toggle.setAttribute('aria-pressed',String(enabled))
    toggle.blur()
  }
  function reset(){
    report.clear()
    model.hide()
    live.hidden=toggle.hidden=true
    attempt=null
  }
  // A booth pilot can retry the same opponent. A new pilot inherits only
  // the last completed attempt, including a failed landing. Never use a PB.
  function prepare(s){
    const pilot=booth?booth.pilot.id:s
    const today=localDay()
    if(owner===pilot&&day===today)return
    if(!owner||booth&&owner!==pilot)enabled=true
    owner=pilot
    day=today
    opponent=store.load(Flight,day)
    toggle.setAttribute('aria-pressed',String(enabled))
    if(!opponent)return
    const design=models.find(m=>m.id===opponent.id)
    if(!opponent.name)opponent.name=design.name
    toggle.querySelector('b').textContent=opponent.name
    toggle.querySelector('small').textContent=opponent.end.success?height(opponent.end.peak):'No score'
    toggle.title=design.name+' · '+opponent.end.result+' · Toggle ghost challenger'
    text($('racePilot'),opponent.name)
    model.prepare(opponent.id)
  }

  function tick(s,old,priorH,burn,steer,tap,cut){
    const solo=s.mission===1
    if(!attempt||attempt.flight!==s){
      const start=solo&&old==='ready'
      if(start)prepare(s)
      const rival=start&&enabled?opponent:null
      const {id,name}=ship.design
      attempt={flight:s,id,name,start,commands:'',path:track(),approach:approachLog(),rival,
        ghost:rival?Flight.make(1):null}
    }
    const run=attempt
    run.approach.sample(Flight,s,old,priorH)
    if(solo){
      if(cut)run.reserve=reserveGrade(s,cut)
      if(run.ghost&&run.ghost.phase!=='done')advance(Flight,run.ghost,run.rival.commands[run.commands.length])
      run.commands+=encode(burn,steer,tap)
      run.path.add(s,old,burn)
    }
    if(s.phase==='done'){
      if(run.start&&run.commands.length<=14400&&day===localDay()){
        store.save({day,id:run.id,name:run.name,commands:run.commands})
      }
      report.show(s,run.approach.read(s),run.reserve,run.path,run.rival)
      model.hide()
    }
  }
  function hud(s,paused,count){
    const ready=s.mission===1&&s.phase==='ready'
    if(ready)prepare(s)
    toggle.hidden=!(ready&&!paused&&!count&&opponent)
    const active=attempt?.flight===s&&attempt.ghost
    live.hidden=!active||paused||s.phase==='done'
    if(!active)return null
    const {ghost:g,rival}=attempt,cut=rival.path.release
    const status=g.phase==='done'?(g.success?'Landed':'Crashed'):g.power&&g.phase==='return'?'Braking':states[g.phase]
    if(!live.hidden){
      text($('raceHeight'),height(g.h))
      text($('racePhase'),status)
      const showCut=cut&&s.time<cut.time+1.5
      const goal=showCut?(cut.empty?'Empty ':'Cutoff ')+cut.time.toFixed(2)+' s':'Peak '+height(rival.end.peak)
      text($('raceAim'),goal)
      const approach=s.phase==='return'&&g.h<=180
      const max=approach?Math.max(Flight.zone(s),s.h,g.h,1):Math.max(1,rival.end.peak,s.peak)
      const marker=approach?Flight.zone(s):cut?.h||0
      for(const [key,h] of [['--pilot',s.h],['--ghost',g.h],['--cut',marker]]){
        live.style.setProperty(key,(100*h/max).toFixed(2)+'%')
      }
    }
    return {name:rival.name,h:g.h,phase:status,peak:rival.end.peak,
      result:s.phase==='done'?outcome(s,rival.end):''}
  }
  function draw(s,camera,altitude,deck,night){
    if(attempt?.flight===s&&attempt.ghost&&s.phase!=='done')model.pose(s,attempt.ghost,camera,altitude,deck,night)
    else model.hide()
  }
  return {reset,tick,hud,draw,hide:model.hide,get visible(){return report.visible}}
}
