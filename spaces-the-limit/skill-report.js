import {precision} from 'debrief'
import {compareFlights} from 'standings'

const $=id=>document.getElementById(id)
const unit=v=>v.toFixed(1)+'%'
const seconds=v=>v.toFixed(2)+' s'
export const height=h=>h>=1000?(h/1000).toFixed(1)+' km':h.toFixed(1)+' m'

export function outcome(s,g){
  if(!s.success&&!g.success)return 'Neither landed'
  const diff=compareFlights(s,g)
  return diff<0?'Ghost beaten':diff>0?'Ghost wins':'Dead heat'
}

function chart(s,path,opponent){
  const g=opponent?.end
  const maxHeight=Math.max(.01,s.peak,g?.peak||0),duration=Math.max(s.time,g?.time||0,.01)
  const x=t=>(4+512*t/duration).toFixed(1),y=h=>(86-81*h/maxHeight).toFixed(1)
  function draw(prefix,history){
    const mark=$(prefix+'Cut')
    $(prefix+'Path').setAttribute('d',history?'M'+history.points.map(([t,h])=>x(t)+','+y(h)).join('L'):'')
    const cut=history?.release
    mark.style.display=cut?'':'none'
    if(cut){
      mark.setAttribute('cx',x(cut.time))
      mark.setAttribute('cy',y(cut.h))
    }
  }
  draw('player',path)
  draw('ghost',opponent?.path)
  $('playerTrace').textContent='You · '+height(s.peak)
  $('ghostTrace').hidden=!g
  $('ghostTrace').textContent=g?opponent.name+' · '+height(g.peak):''
  const cutText=history=>history.release?seconds(history.release.time)+(history.release.empty?' empty':''):'—'
  $('traceBurn').textContent='Cutoff  '+cutText(path)+(g?'  /  '+cutText(opponent.path):'')
  $('traceTime').textContent=duration.toFixed(1)+' s'
  $('raceSummary').hidden=!g
  if(g){
    const diff=Math.abs(s.score-g.score)
    const detail=!s.success||!g.success?
      (!s.success?'You · '+s.result:'You landed')+'   /   '+(g.success?'Ghost landed':'Ghost · '+g.result):
      diff?diff.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+' m apart':
      compareFlights(s,g)?'Landing tiebreak':'Equal altitude and landing'
    $('raceSummary').textContent=outcome(s,g)+'   ·   '+detail
  }
}

export function skillReport(){
  const dialog=$('skills'),open=$('skillOpen')
  open.onclick=()=>{dialog.showModal();dialog.scrollTop=0}
  $('skillsClose').onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>open.blur())
  function clear(){
    if(dialog.open)dialog.close()
    open.hidden=true
    $('raceResult').textContent=''
    $('raceSummary').textContent=$('ghostTrace').textContent=''
    $('skillRows').replaceChildren()
  }
  function show(s,data,reserve,path,opponent){
    clear()
    open.hidden=false
    const p=Flight.planets[s.body],dock=s.body==='iss'
    const measured=data.control!=null
    const contact=measured&&s.h===0
    const wind=s.body==='earth'||s.body==='mars'
    $('skillMission').textContent=Flight.names[s.mission]+'   /   '+s.result
    $('skillChart').hidden=s.mission!==1
    if(s.mission===1)chart(s,path,opponent)
    if(opponent)$('raceResult').textContent=outcome(s,opponent.end)
    function metric(label,value,detail){
      const row=document.createElement('div')
      for(const [tag,content] of [['dt',label],['dd',value],['small',detail]]){
        const element=document.createElement(tag)
        element.textContent=content
        row.append(element)
      }
      $('skillRows').append(row)
    }
    const noApproach='Final approach not reached'
    const band=Flight.zone(s).toFixed(1)+' m'
    const timing=data.timing,late=timing>0
    const timingText=timing==null?data.tapped?'Early':measured?'No tap':'—':
      Math.abs(timing)+' ms'
    metric('Brake reaction',timingText,!measured?noApproach:!data.tapped?'No braking pulse recorded':
      'First pulse '+(timing===0?'at':late?'after':'before')+' the '+band+' cue')
    metric(dock?'Docking alignment':'Landing precision',contact?precision(s.x,p.limit)+'%':'—',
      contact?Math.abs(s.x).toFixed(2)+' m from centre · '+p.limit+' m limit':'No contact with the '+(dock?'port':'surface'))
    if(reserve?.covered!=null){
      metric('Fuel management',reserve.covered+'%',unit(reserve.saved)+' saved at cutoff · '+unit(reserve.required)+' planned')
    }else{
      metric('Fuel remaining',unit(100*s.fuel/(s.separated&&s.body==='earth'?s.stagingFuel||s.cap:s.cap)),
        'Remaining in the active stage')
    }
    metric(wind?'Wind correction':'Drift control',measured?data.control+'%':'—',
      measured?'Approach time inside the target at ≤ '+p.drift+' m/s drift':noApproach)
    metric(dock?'Closing speed':s.success?'Touchdown speed':'Impact speed',
      contact?hintSpeed(s)+' m/s':'—',contact?'Safe at '+p.safe+' m/s or slower':'No contact speed measured')
  }
  return {clear,show,get visible(){return dialog.open}}
}
