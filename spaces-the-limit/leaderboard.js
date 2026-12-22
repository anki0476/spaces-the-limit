import {countries,flagImage,models} from 'airframes'
import {badge} from 'flag-picker'
import {podiumRenderer} from 'podium'
import {keyFor,missionNames,clockTime,percent} from 'standings'
import {winner} from 'flight-tape'

const $=id=>document.getElementById(id)
const modelName=row=>models.find(m=>m.id===row.model).name
const number=new Intl.NumberFormat('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})
export const altitude=n=>number.format(n)+' m'
const error=row=>row.error.toFixed(3)+' m'
const speed=row=>row.speed.toFixed(3)+' m/s'
const make=(tag,cls,text)=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!=null)e.textContent=text
  return e
}
export function stars(){
  const sky=$('lbStars'),ctx=sky.getContext('2d')
  sky.width=1600;sky.height=950
  let seed=17
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<920;i++){
    const x=1600*random(),y=950*random(),r=.32+random()**5*1.32
    ctx.fillStyle='rgba(199,229,255,'+(.16+.72*random())+')'
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    if(i%39===0){ctx.fillRect(x-4,y,8,.6);ctx.fillRect(x,y-4,.6,8)}
  }
}

export function createLeaderboard(getScores,currentId,activeMission){
  const dialog=$('leaderboard'),stage=$('lbStage'),list=$('lbRows'),scroll=$('lbScroll')
  let board,draw,selected,zoom=false,watch,returnFocus,returnScroll
  let mission,scores,timed
  const display=score=>timed?clockTime(score):altitude(score)
  const quality=row=>mission===5?row.fuel.toFixed(1)+'%':percent(row.center)
  const modes=$('lbModes')
  function switchBoard(n){
    mission=n
    scores=getScores(n)
    timed=n>1
    board=returnFocus=null
    returnScroll=0
    dialog.setAttribute('aria-label',missionNames[n]+' leaderboard')
    $('lbMission').textContent=missionNames[n]
    $('lbMetricLabel').textContent=timed?'Fastest mission':'Best safe altitude'
    $('lbColA').textContent=timed?'Tilt match':'Pad error'
    $('lbColB').textContent=timed?(n===5?'Fuel left':'Ring accuracy'):'Touchdown'
    $('lbColScore').textContent=timed?'Time':'Altitude'
    $('lbRulesText').textContent=timed?'Fastest safe finish wins. Retries count. Equal times share a rank.':
      'Highest safe altitude wins. Ties favor lower pad error, then slower touchdown.'
    for(const b of modes.children)b.setAttribute('aria-pressed',Number(b.dataset.board)===n)
    overview()
    refresh()
  }
  function buildModes(){
    if(modes.children.length)return
    for(let n=1;n<Flight.names.length;n++){
      const button=make('button','',['','Altitude','Mars','ISS','Moon','Horizon'][n])
      button.type='button'
      button.dataset.board=n
      button.setAttribute('aria-label',missionNames[n])
      button.onclick=()=>switchBoard(n)
      modes.append(button)
    }
  }
  const host=new URLSearchParams(location.search).has('host')
  const verified=$('proVerified')
  verified.onchange=()=>$('pinPro').disabled=!verified.checked
  $('pinPro').onclick=()=>{
    if(host&&selected&&verified.checked){scores.setPro(selected.flightId);refresh()}
  }
  $('clearPro').onclick=()=>{
    if(host){scores.setPro(null);refresh()}
  }
  const rank=r=>r.shared?'T'+r.rank:'#'+r.rank
  function pilotName(row){
    const label=make('span','lbPilot')
    if(row.country){
      const flag=make('i')
      badge(flag,row.country)
      flag.title=countries.find(c=>c.code===row.country)?.name??''
      label.append(flag)
    }
    const name=make('b','',row.name)
    name.dir='auto'
    label.append(name)
    return label
  }
  function rowButton(row,place){
    const b=make('button',place?'lbPod':'lbGrid lbRow')
    b.type='button'
    if(place)b.dataset.slot=place
    if(row){
      b.dataset.pilot=row.pilotId
      b.dataset.rank=row.rank
      b.classList.toggle('mine',row.pilotId===currentId())
      b.setAttribute('aria-label',rank(row)+' '+row.name+' · '+display(row.score)+' · View '+modelName(row))
      b.onclick=()=>{returnFocus=b;detail(row)}
    }else b.disabled=true
    if(place){
      const platform=make('span','lbPlatform')
      const surface=make('canvas')
      surface.setAttribute('aria-hidden','true')
      const medal=make('span','lbMedal',row?.shared?'T'+row.rank:row?.rank??place)
      platform.append(surface,medal)
      b.append(platform,row?pilotName(row):make('span','lbPilot','Open spot'),
        make('span','lbScore',row?display(row.score):'—'))
    }else{
      b.append(make('span','lbRank',rank(row)),pilotName(row),make('span','',modelName(row)),
        make('span','',timed?percent(row.tilt):error(row)),make('span','',timed?quality(row):speed(row)),make('span','lbScore',display(row.score)),
        make('span','lbArrow','›'))
    }
    return b
  }
  let rows=[]
  function render(){
    if(!dialog.open)return
    draw??=podiumRenderer()
    if(selected)draw($('lbShip'),selected,0,zoom)
    else for(let i=0;i<3;i++)draw(stage.children[i].querySelector('canvas'),rows[i],i+1)
  }
  function refresh(){
    const snapshot=scores.read()
    if(board===snapshot)return
    board=snapshot
    rows=board.rows.map((r,i,a)=>({...r,shared:r.rank===a[i-1]?.rank||r.rank===a[i+1]?.rank}))
    const watch=$('lbWatch'),replay=$('lbReplay')
    watch.hidden=replay.hidden=true
    watch.onclick=replay.onclick=null
    winner(mission,rows[0]?.flightId).then(tape=>{
      if(!tape||board!==snapshot)return
      watch.onclick=replay.onclick=()=>window.Scene.replay.open(tape)
      watch.hidden=false
      replay.hidden=selected?.flightId!==tape.flightId
    })
    const mine=rows.find(r=>r.pilotId===currentId())
    $('lbDay').textContent=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
    $('lbCount').textContent=rows.length+(rows.length===1?' pilot':' pilots')
    $('lbLocal').textContent=board.temporary?'Memory only · Scores clear on reload':'Local standings · Reset at midnight'
    $('lbMine').hidden=!mine
    if(mine){
      $('lbMine').textContent='You  '+rank(mine)+'  ·  '+display(mine.score)
      $('lbMine').onclick=()=>{returnFocus=$('lbMine');detail(mine)}
    }
    const earlier=!timed&&board.target>(rows[0]?.score??0)
    $('lbInvite').textContent=board.pro?'Beat the Pro  ·  '+board.pro.name+'  /  '+display(board.pro.score)+(timed?'  ·  Finish faster':'  ·  Land safely above this mark'):
      earlier?'Earlier target  ·  '+altitude(board.target)+'  ·  No pilot recorded':
      rows.length?'Select a pilot to inspect their rocket.':timed?'Complete '+missionNames[mission]+' to set today’s first time.':'Land safely to claim the first spot on today’s podium.'
    const pos=scroll.scrollTop
    const ref=selected?returnFocus:document.activeElement
    const focused=rows.findIndex(row=>row.pilotId===ref?.dataset.pilot)
    stage.replaceChildren(...[1,2,3].map(place=>rowButton(rows[place-1],place)))
    $('lbField').hidden=rows.length<=3
    list.replaceChildren(...rows.slice(3).map(r=>rowButton(r)))
    scroll.scrollTop=pos
    if(focused>=0){
      const button=focused<3?stage.children[focused]:list.children[focused-3]
      if(selected)returnFocus=button
      else button.focus({preventScroll:true})
    }
    if(selected){
      const updated=rows.find(r=>r.pilotId===selected.pilotId)
      if(updated){detail(updated,true);return}
      overview()
    }else render()
  }
  function detail(row,refreshing=false){
    if(!selected)returnScroll=scroll.scrollTop
    selected=row
    $('lbReplay').hidden=$('lbWatch').hidden||row!==rows[0]
    if(!refreshing)zoom=false
    const idx=rows.indexOf(row)
    dialog.classList.add('showPilot')
    $('lbBack').lastElementChild.textContent='Leaderboard'
    $('lbHeading').textContent='Flight record'
    $('lbDetail').hidden=false
    scroll.hidden=true
    $('lbPlace').textContent=(row.shared?'Shared rank ':'Rank ')+'#'+row.rank+(row.pilotId===currentId()?'  /  You':'')
    $('lbName').textContent=row.name
    $('lbFlag').hidden=!row.country
    badge($('lbFlag'),row.country)
    const country=countries.find(c=>c.code===row.country)
    $('lbModel').textContent=modelName(row)+'  /  MOD-'+row.model+(country?'  ·  '+country.name:'')
    $('lbShip').setAttribute('aria-label',modelName(row)+' rocket · '+row.name+(country?' · '+country.name:''))
    $('lbAltitude').textContent=display(row.score)
    if(host){
      $('proDesk').hidden=false
      $('proNow').textContent=board.pro?'Beat the Pro · '+board.pro.name+' / '+display(board.pro.score):'Beat the Pro · Off'
      $('clearPro').hidden=!board.pro
      verified.checked=false
      $('pinPro').disabled=true
    }
    const stats=timed?[
      mission===5?['Touchdown',speed(row)]:['Tilt match',percent(row.tilt)],[mission===5?'Fuel left':'Ring accuracy',quality(row)],
      ['Separation',row.release],['Retries',row.retries]
    ]:[
      ['Pad error',error(row)],['Touchdown speed',speed(row)],
      ['Fuel left',row.fuel.toFixed(1)+'%'],['Flight time',row.time.toFixed(1)+' s']
    ]
    $('lbStats').replaceChildren(...stats.map(([key,value])=>{
      const group=make('div')
      group.append(make('dt','',key),make('dd','',value))
      return group
    }))
    $('lbIndex').textContent=(idx+1)+' / '+rows.length
    $('lbPrevious').disabled=$('lbNext').disabled=rows.length===1
    if(!refreshing)$('lbDetail').scrollTop=0
    showRocket()
    if(!dialog.contains(document.activeElement)||document.activeElement.closest('[hidden]'))$('lbBack').focus()
  }
  function overview(){
    selected=null
    dialog.classList.remove('showPilot')
    $('lbHeading').innerHTML='Leader<em>board</em>'
    $('lbBack').lastElementChild.textContent='Back'
    $('lbDetail').hidden=true
    scroll.hidden=false
    scroll.scrollTop=returnScroll
    if(board)render()
    if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true})
    else $('lbBack').focus()
  }
  function browse(by){
    if(selected)detail(rows[(rows.indexOf(selected)+by+rows.length)%rows.length])
  }
  function back(){
    if(selected)overview()
    else dialog.close()
  }
  $('lbBack').onclick=back
  $('lbClose').onclick=()=>dialog.close()
  $('lbPrevious').onclick=()=>browse(-1)
  $('lbNext').onclick=()=>browse(1)
  function showRocket(){
    $('lbZoom').setAttribute('aria-pressed',zoom)
    $('lbZoom').textContent=zoom?'Full rocket':'Inspect markings'
    render()
  }
  $('lbZoom').onclick=()=>{zoom=!zoom;showRocket()}
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();back()}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      const by=e.key==='ArrowLeft'?-1:1
      if(selected)browse(by)
      else{
        const button=modes.children[(mission-1+by+modes.children.length)%modes.children.length]
        button.focus()
        button.click()
      }
    }
  })
  dialog.oncancel=e=>{e.preventDefault();back()}
  dialog.onclose=()=>{
    if(dialog.open)return
    clearInterval(watch)
    if(['openBoard','dailyRecord','missionGoal','rankLink'].includes(document.activeElement?.id))document.activeElement.blur()
  }
  window.addEventListener('storage',e=>{
    if(dialog.open&&(e.key===keyFor(mission)||e.key===null))refresh()
  })
  window.addEventListener('resize',render)
  flagImage.addEventListener('load',render,{once:true})
  function open(){
    if(dialog.open)return
    // The browser restores the opener before firing the asynchronous close
    // event. Keep Space available to retry immediately after a touch close.
    if(document.activeElement?.id==='rankLink')document.activeElement.blur()
    if(!draw)stars()
    clearInterval(watch)
    buildModes()
    dialog.showModal()
    switchBoard(activeMission())
    watch=setInterval(refresh,1000)
  }
  return {open,get visible(){return dialog.open}}
}
