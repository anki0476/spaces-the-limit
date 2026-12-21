import {createStandings,boardKey} from 'standings'
import {stars,altitude} from 'leaderboard'
import {badge} from 'flag-picker'
import {models,flagImage} from 'airframes'
import {podiumRenderer} from 'podium'
import {channelName,commentary,phaseLabel} from 'broadcast'

const $=id=>document.getElementById(id)
const template=$('gamePage').content
document.head.append(template.querySelector('#boardStyle').cloneNode(true))
document.body.append($('spectatorPage').content.cloneNode(true))
$('brand').append(template.querySelector('#titleBrand svg').cloneNode(true))
const sheet=document.createElement('style')
sheet.textContent='.badgeFlag{background-image:url("'+window.flagBank.src+'")}'
document.head.append(sheet)
document.title="Live standings · Space’s the Limit"
stars()
const standings=createStandings({readOnly:true})
const channel=window.BroadcastChannel?new BroadcastChannel(channelName):null
const draw=podiumRenderer()
const stage=$('lbStage'),list=$('ranking')
let board,frame,lastSeen=0,art='',liveBoard,standingsKey
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
function part(parent,tag,css,content){
  const node=document.createElement(tag)
  node.className=css
  if(content!=null)node.textContent=content
  parent.append(node)
  return node
}
function standingsView(force=false){
  // Live scores arrive as fresh structured clones every heartbeat.
  // Compare only what this screen shows, including a tie across rows 6 and 7.
  const rows=board.rows
  const visible=rows.slice(0,6).map(r=>[r.rank,r.name,r.model,r.country,r.score])
  const key=JSON.stringify([board.day,board.temporary,rows.length,visible,rows[6]?.rank])
  if(!force&&key===standingsKey)return
  standingsKey=key
  text('day',new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}))
  text('total',rows.length+(rows.length===1?' pilot':' pilots'))
  text('source',board.temporary?'Memory only':'Pine Ridge  /  Pad 01')
  stage.replaceChildren()
  list.replaceChildren()
  for(let i=0;i<Math.max(3,Math.min(6,rows.length));i++){
    const row=rows[i],top=i<3
    const el=part(top?stage:list,'div',top?'lbPod':'runner')
    const shared=row&&(row.rank===rows[i-1]?.rank||row.rank===rows[i+1]?.rank)
    const rank=shared?'T'+row.rank:row?.rank??i+1
    if(top){
      el.dataset.slot=i+1
      if(row)el.dataset.rank=row.rank
      const pad=part(el,'div','lbPlatform')
      part(pad,'canvas','')
      part(pad,'span','lbMedal',rank)
    }else part(el,'span','lbRank',shared?rank:'#'+rank)
    const name=part(el,'span','lbPilot')
    if(row?.country)badge(part(name,'i',''),row.country)
    part(name,'b','',row?.name||'Open spot').dir='auto'
    part(el,'span','lbScore',row?altitude(row.score):'—')
  }
  if(rows.length<=3)part(list,'div','invite',rows.length
    ?'Highest safe altitude wins. A closer landing breaks a tie.'
    :'Launch high. Save fuel. Land on the pad.')
  for(let i=0;i<3;i++)draw(stage.children[i].querySelector('canvas'),rows[i],i+1)
}
function display(){
  const pilot=frame?.pilot
  const status=frame?.stage
  const pro=!frame||status==='ready'||status==='countdown'?board.pro:frame.challenge
  text('targetTitle',pro?'Beat the Pro · '+pro.name:'Altitude to beat')
  text('target',pro?altitude(pro.score):board.target?altitude(board.target):'100 km')
  $('leaderboard').dataset.state=!frame?'idle':status==='done'?(frame.success?'won':'lost'):'live'
  text('signal',frame?'Booth live':'Standby')
  text('phase',phaseLabel(frame))
  text('pilotName',pilot?.name??'Next pilot')
  text('model',pilot?models.find(m=>m.id===pilot.model)?.name+'   /   MOD-'+pilot.model:'Altitude Run')
  text('peakLabel',status==='done'?'Final peak':'Live peak')
  text('peak',frame?altitude(frame.peak):'—')
  const limit=frame?.cutoff
  $('cutoffKey').hidden=!limit
  if(limit)text('cutoffKey','Min '+limit.toFixed(2)+'%')
  $('feature').dataset.cutoff=frame?.cutoffLost?'lost':''
  $('feature').style.setProperty('--cutoff',(limit||0)+'%')
  text('remaining',frame?(limit&&frame.fuel<10?frame.fuel.toFixed(2):Math.round(frame.fuel))+'%':'—')
  const ghost=frame?.ghost
  $('ghostFeed').hidden=!ghost
  text('ghostFeed',ghost?'Ghost · '+ghost.name+'  /  '+(ghost.result||ghost.phase+' · '+altitude(ghost.h)):'')
  $('feature').style.setProperty('--fuel',(frame?.fuel||0)+'%')
  text('callout',commentary(frame,board))
  const key=JSON.stringify(pilot||{})
  if(art===key)return
  art=key
  $('pilotBadge').hidden=!pilot?.country
  if(pilot?.country)badge($('pilotBadge'),pilot.country)
  $('vehicle').setAttribute('aria-label',pilot?pilot.name+' rocket':'Launch vehicle')
  draw($('vehicle'),pilot,0)
}
function refresh(){
  const saved=standings.read()
  // Either screen can lose storage independently. Shared storage stays
  // authoritative when healthy, even if a stale heartbeat arrives late.
  const useLive=liveBoard?.day===saved.day&&(liveBoard.temporary||saved.temporary)
  const next=useLive?liveBoard:saved
  if(next!==board){board=next;standingsView()}
  display()
}
function repaint(){
  art=''
  standingsView(true)
  display()
}
function disconnect(){
  frame=liveBoard=null
  refresh()
}
if(channel){
  channel.onmessage=({data})=>{
    if(data==='offline'){disconnect();return}
    if(!data?.pilot)return
    lastSeen=performance.now()
    frame=data
    if(data.board)liveBoard=data.board
    refresh()
  }
  channel.postMessage('watch')
}
window.addEventListener('storage',e=>{if(e.key===boardKey||e.key===null)refresh()})
window.addEventListener('resize',repaint)
flagImage.addEventListener('load',repaint,{once:true})
setInterval(()=>{
  if(frame&&performance.now()-lastSeen>6500)disconnect()
  else refresh()
},1000)
refresh()
$('status').hidden=true
document.body.dataset.ready='yes'
