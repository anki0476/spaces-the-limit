import {missionNames} from './standings.js'

// Independent of the ranked scores. One anonymous record per turn, with no
// link to a callsign, leaderboard ID, recording, country or camera image.
export const prefix='spaces-the-limit.ops.v1.'
export const channel=prefix+'live'
const pad=n=>String(n).padStart(2,'0')
export function dayOf(ms=Date.now()){
  const d=new Date(ms)
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
export function firstDay(){
  const d=new Date()
  d.setDate(d.getDate()-6)
  return dayOf(d)
}
export function measures(turns){
  const hours=Array(24).fill(0)
  const missions=missionNames.slice(1).map(name=>({name,count:0,won:0,finished:0}))
  let flights=0,safe=0,returns=0,repeat=0,watched=0,ended=0,seconds=0
  for(const t of turns){
    if(t.flights.length>1)repeat++
    if(t.end!=null){ended++;seconds+=Math.max(0,t.end-t.start)/1000}
    for(const f of t.flights){
      const row=missions[f.mission-1]
      flights++;row.count++
      hours[new Date(f.at).getHours()]++
      if(f.safe!=null){returns++;if(f.safe)safe++}
      if(f.outcome==='complete')row.won++
      if(['complete','failed'].includes(f.outcome))row.finished++
      if(f.watched)watched++
    }
  }
  const peak=hours.indexOf(Math.max(...hours))
  const favorite=missions.reduce((a,b)=>a.count>=b.count?a:b)
  return {sessions:turns.length,flights,safe,returns,repeat,watched,ended,average:ended?seconds/ended:null,
    missions,hours,peak:flights?peak:null,favorite:flights?favorite.name:null}
}
export function trial(t){
  const firstSafe=t.flights.findIndex(f=>f.safe)
  return {launch:Math.max(0,t.flights[0].at-t.start)/1000,safe:firstSafe<0?null:firstSafe+1,
    duration:t.end==null?null:Math.max(0,t.end-t.start)/1000}
}
export function exportCsv(turns){
  const seconds=v=>Number.isFinite(v)?v.toFixed(2):''
  const lines=['Local day,Session,Flight,Ignition (local),Mission,Outcome,Safe Earth landing,Checkpoint retries,Mission seconds,Replay viewed,Seconds to ignition,First safe attempt,Turn seconds']
  for(const [i,t] of turns.entries()){
    const a=trial(t)
    for(const [j,f] of t.flights.entries()){
      const clock=new Date(f.at)
      lines.push([dayOf(f.at),i+1,j+1,[clock.getHours(),clock.getMinutes(),clock.getSeconds()].map(pad).join(':'),
        missionNames[f.mission],f.outcome,f.safe==null?'':f.safe?'Yes':'No',f.retries,seconds(f.time),f.watched?'Yes':'No',
        seconds(a.launch),a.safe??'',seconds(a.duration)].join(','))
    }
  }
  return lines.join('\r\n')+'\r\n'
}

export function validTurn(t){
  return Number.isFinite(t?.start)&&(t.end==null||Number.isFinite(t.end))&&
    Array.isArray(t.flights)&&t.flights.length>0&&t.flights.every(f=>Number.isFinite(f?.at)&&
      Number.isInteger(f.mission)&&f.mission>=1&&f.mission<=5&&Number.isInteger(f.retries)&&
      ['flying','complete','failed','abandoned'].includes(f.outcome))
}
export function readTurns(storage){
  const turns=new Map()
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i)
    if(!key?.startsWith(prefix))continue
    try{
      const t=JSON.parse(storage.getItem(key))
      if(validTurn(t)&&dayOf(t.flights[0].at)>=firstDay())turns.set(key,t)
    }catch{} // A broken record cannot hide the rest of the day.
  }
  return turns
}
export function counter(save,now=Date.now){
  let start,turn,flight
  function touch(){start??=now()}
  function abandon(){
    if(flight?.outcome==='flying'){
      flight.outcome='abandoned'
      save(turn)
    }
    flight=null
  }
  function begin(mission){
    abandon()
    touch()
    turn??={start,flights:[]}
    flight={mission,at:now(),outcome:'flying',safe:null,retries:0,watched:false}
    turn.flights.push(flight)
    save(turn)
  }
  function stage(s){
    if(!flight||flight.outcome!=='flying')return
    if(s.phase==='recovered')flight.safe=true
    else if(s.phase==='done'){
      flight.outcome=s.success?'complete':'failed'
      if(s.recovered||s.success)flight.safe=true
      else if(s.body==='earth'&&s.h<=0)flight.safe=false
    }else return
    flight.time=s.time
    save(turn)
  }
  function retry(){
    if(flight?.outcome!=='failed')return
    flight.outcome='flying'
    flight.retries++
    save(turn)
  }
  function watch(){
    if(flight?.outcome==='complete'&&!flight.watched){
      flight.watched=true
      save(turn)
    }
  }
  function end(){
    if(turn){
      turn.end=now()
      if(flight?.outcome==='flying')flight.outcome='abandoned'
      save(turn)
    }
    turn=flight=start=null
  }
  return {touch,begin,stage,watch,abandon,retry,end}
}

export function operations(){
  const feed=window.BroadcastChannel?new BroadcastChannel(channel):null
  let storage,temporary=false,key,cutoff
  const memory=new Map()
  function prune(){
    cutoff=firstDay()
    try{
      storage=window.localStorage
      for(let i=storage.length-1;i>=0;i--){
        const k=storage.key(i)
        if(k?.startsWith(prefix)&&k.slice(prefix.length,prefix.length+10)<cutoff)storage.removeItem(k)
      }
    }catch{temporary=true}
    for(const k of memory.keys())if(k.slice(prefix.length,prefix.length+10)<cutoff)memory.delete(k)
  }
  prune()
  const stats=counter(turn=>{
    if(firstDay()!==cutoff)prune()
    key??=prefix+dayOf(turn.flights[0].at)+'.'+crypto.getRandomValues(new Uint32Array(3)).join('-')
    try{storage.setItem(key,JSON.stringify(turn))}catch{
      temporary=true
      memory.set(key,turn)
    }
    feed?.postMessage({key,turn,temporary})
    if(turn.end!=null)key=null
  })
  function pulse(){
    const g=window.Scene?.graphics
    feed?.postMessage({status:true,temporary,mode:g?.choice,quality:g?.level,fps:g?.fps})
  }
  if(feed){
    feed.onmessage=e=>{
      if(e.data!=='watch')return
      pulse()
      for(const [key,turn] of memory)feed.postMessage({key,turn,temporary})
    }
    setInterval(pulse,2000)
  }
  function touch(e){
    if(e.target.closest?.('#leaderboard,#replay,#attract,#boothSettings,#settingsPage,#openBoard,#dailyRecord,#missionGoal'))return
    stats.touch()
  }
  for(const name of ['pointerdown','keydown','input'])window.addEventListener(name,touch,true)
  window.addEventListener('pagehide',e=>{
    if(!e.persisted)stats.end()
    feed?.postMessage('offline')
  })
  return stats
}
