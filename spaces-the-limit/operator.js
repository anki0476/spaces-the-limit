import {missionNames} from 'standings'
import {measures,channel,dayOf,readTurns,validTurn,trial,exportCsv,prefix} from 'operations'

const $=id=>document.getElementById(id)
document.title='Operator dashboard · Space’s the Limit'
document.body.append($('operatorPage').content.cloneNode(true))
$('opBrand').append($('gamePage').content.querySelector('#titleBrand svg').cloneNode(true))
const set=(id,v)=>{$(id).textContent=v}
const pct=(n,total)=>total?Math.round(n*100/total)+'%':'—'
const span=n=>n==null?'—':n<60?n.toFixed(1)+'s':Math.floor(n/60)+'m '+Math.floor(n%60)+'s'
const count=(n,label)=>n+' '+label+(n===1?'':'s')
const hour=n=>String(n).padStart(2,'0')+':00'
function append(parent,tag,text=''){
  const node=document.createElement(tag)
  node.textContent=text
  parent.append(node)
  return node
}
const feed=window.BroadcastChannel?new BroadcastChannel(channel):null
let turns=new Map(),report=[],today,lastPulse=0
try{turns=readTurns(localStorage)}catch{$('opNotice').hidden=false}
const day=$('opDay')
function dates(){
  const follow=!today||today===day.value,old=day.value
  today=dayOf()
  day.replaceChildren()
  for(let i=0;i<7;i++){
    const d=new Date()
    d.setDate(d.getDate()-i)
    const desc=d.toLocaleDateString('en-GB',{day:'numeric',month:'short',weekday:'short'})
    day.add(new Option(i?desc:'Today · '+desc,dayOf(d)))
  }
  day.value=follow?today:old
  if(!day.value)day.value=today
}
function paint(){
  report=[...turns.values()].filter(t=>dayOf(t.flights[0].at)===day.value).sort((a,b)=>a.start-b.start)
  const m=measures(report)
  const wins=m.missions.reduce((n,r)=>n+r.won,0)
  set('opFlights',m.flights)
  set('opComplete',count(wins,'mission')+' complete')
  set('opSessions',m.sessions)
  set('opRepeat',count(m.repeat,'repeat pilot'))
  set('opSafe',pct(m.safe,m.returns))
  set('opReturns',m.safe+' of '+m.returns+' Earth returns')
  set('opReplay',pct(m.repeat,m.sessions))
  set('opViews',count(m.watched,'replay')+' viewed')
  set('opAverage',span(m.average))
  set('opClosed',count(m.ended,'closed session'))
  set('opPeak',m.flights?'Peak '+hour(m.peak)+' – '+hour(m.peak+1)+'  ·  '+count(m.hours[m.peak],'flight'):'Peak hour appears after launch')
  set('opPopular',m.flights?'Most popular  ·  '+m.favorite:'Waiting for the first pilot')
  const hours=$('opHours')
  hours.replaceChildren()
  hours.setAttribute('aria-label',m.hours.map((n,i)=>hour(i)+' — '+n).join(', '))
  m.hours.forEach((n,i)=>{
    const bar=append(hours,'i')
    bar.title=hour(i)+' – '+hour(i+1)+' · '+count(n,'flight')
    if(n){
      bar.style.height=100*n/m.hours[m.peak]+'%'
      bar.className=i===m.peak?'peak':'bar'
    }
  })
  const missions=$('opMissions')
  missions.replaceChildren()
  for(const row of m.missions){
    append(missions,'span',row.name)
    const bar=append(missions,'div')
    append(bar,'i').style.width=(100*row.count/(m.flights||1))+'%'
    append(missions,'b',row.count).title=row.won+' of '+row.finished+' finished flights succeeded'
  }
  $('opEmpty').hidden=!!report.length
  $('opLog').hidden=$('opExport').disabled=!report.length
  const body=$('opRows')
  body.replaceChildren()
  for(let i=report.length-1;i>=0;i--){
    const t=report[i],f=t.flights[0],tr=trial(t)
    const row=append(body,'tr')
    const clock=new Date(f.at).toLocaleTimeString('en-GB')
    for(const v of ['#'+String(i+1).padStart(3,'0'),clock,missionNames[f.mission],span(tr.launch),
        tr.safe?'Attempt '+tr.safe:'—',t.flights.length,tr.duration==null?'Open':span(tr.duration)])append(row,'td',v)
  }
}
function standby(){
  set('opStatus','Waiting for booth')
  $('opStatus').classList.remove('live')
  set('opGraphics','')
}
if(feed){
  feed.onmessage=({data})=>{
    if(data==='offline'){standby();return}
    if(data?.temporary)$('opNotice').hidden=false
    if(data?.status){
      lastPulse=Date.now()
      $('opStatus').classList.add('live')
      set('opStatus','Booth connected')
      set('opGraphics',[data.mode==='Auto'?'Auto':'',data.quality,data.fps?data.fps+' fps':''].filter(Boolean).join('  /  '))
    }else if(data?.key?.startsWith(prefix)&&validTurn(data.turn)){
      turns.set(data.key,data.turn)
      paint()
    }
  }
  feed.postMessage('watch')
}
window.addEventListener('storage',e=>{
  if(!e.key){turns.clear();paint();return}
  if(!e.key.startsWith(prefix))return
  if(e.newValue==null)turns.delete(e.key)
  else{
    try{
      const t=JSON.parse(e.newValue)
      if(validTurn(t))turns.set(e.key,t)
    }catch{return}
  }
  paint()
})
setInterval(()=>{
  if(lastPulse&&Date.now()-lastPulse>6500){lastPulse=0;standby()}
  if(dayOf()!==today){dates();paint()}
},1000)
day.onchange=paint
$('opExport').onclick=()=>{
  const a=document.createElement('a')
  a.download='pine-ridge-'+day.value+'.csv'
  a.href=URL.createObjectURL(new Blob([exportCsv(report)],{type:'text/csv;charset=utf-8'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
dates()
paint()
$('status').hidden=true
document.body.dataset.ready='yes'
