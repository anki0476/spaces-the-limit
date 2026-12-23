// A single offline event day, independent of the campaign and personal hangar.
export const boardKey='spaces-the-limit.booth.standings.v1'
export const targetKey='spaces-the-limit.booth.target.v1'
export const missionNames=['','Altitude Run','Mars Delivery','ISS Rendezvous','Moon Landing','Event Horizon']
// Keep earlier one-way rescues and their benchmarks separate from round trips.
export const keyFor=mission=>mission===1?boardKey:boardKey+'.time.'+mission+(mission===5?'.rescue.earth':'')
export function clockTime(seconds){
  const cs=Math.round(seconds*100)
  const two=n=>String(n).padStart(2,'0')
  return two(Math.floor(cs/6000))+':'+two(Math.floor(cs/100)%60)+'.'+two(cs%100)
}
export const percent=value=>Math.round(value*100)+'%'
export function localDay(){
  const d=new Date()
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
}
function browserStorage(){
  try{return window.localStorage}catch{return null}
}
const compare=(a,b)=>b.score-a.score||a.error-b.error||a.speed-b.speed
const precision=x=>Math.round(Math.abs(x)*1000)/1000
const result=s=>({score:s.score,error:precision(s.x),speed:precision(s.vy)})
export function compareFlights(a,b){
  if(!a.success||!b.success)return a.success?-1:b.success?1:0
  return compare(result(a),result(b))
}
const validText=s=>typeof s==='string'&&s.length>0&&s.length<=80
const positive=n=>Number.isFinite(n)&&n>=0
// Both booth fields accept 12 UTF-16 units. NFC can expand one typed letter
// into a base plus a mark. Keep whole graphemes within the rocket's 18 code
// point print area, including when a saved name goes through the hangar again.
export function callsign(value){
  const clean=value.normalize('NFC').replace(/[^\p{L}\p{N}\p{M} _-]/gu,'').trim().replace(/ +/g,' ')
  if(clean.length<=12)return clean
  const segments=typeof Intl.Segmenter==='function'
    ? Array.from(new Intl.Segmenter().segment(clean),s=>s.segment)
    : clean.match(/\P{M}\p{M}*|\p{M}+/gu)
  let name=''
  for(const part of segments.slice(0,12)){
    if(Array.from(name+part).length>18)break
    name+=part
  }
  return name.trimEnd()
}
function valid(row){
  return row&&validText(row.pilotId)&&validText(row.flightId)&&validText(row.name)&&
    (row.name.length<=12||callsign(row.name)===row.name)&&
    typeof row.model==='string'&&/^0[0-6]$/.test(row.model)&&typeof row.country==='string'&&
    /^(?:[A-Z]{2})?$/.test(row.country)&&positive(row.score)&&row.score>0&&
    [row.error,row.speed,row.fuel,row.time].every(positive)
}
function rank(entries,order){
  const rows=[...entries.values()].sort(order)
  for(let i=0;i<rows.length;i++){
    const tied=i>0&&order(rows[i-1],rows[i])===0
    rows[i].rank=tied?rows[i-1].rank:i+1
  }
  return rows
}
function decode(raw){
  try{return JSON.parse(raw)}catch{return null}
}

export function createStandings({store=browserStorage(),today=localDay,readOnly=false,mission=1}={}){
  if(!missionNames[mission]||!Number.isInteger(mission))throw RangeError('Unknown mission')
  const key=keyFor(mission),timed=mission!==1
  const order=timed?(a,b)=>a.time-b.time:compare
  const fraction=n=>positive(n)&&n<=1
  const eligible=row=>valid(row)&&(timed?
    row.mission===mission&&row.score===row.time&&Math.round(row.time*100)/100===row.time&&
    fraction(row.tilt)&&fraction(row.center)&&validText(row.release)&&Number.isSafeInteger(row.retries)&&row.retries>=0:
    (row.mission??1)===1)
  let day,entries,posted,legacy,raw,snapshot,pro,temporary=!store
  function rebuild(){
    const rows=rank(entries,order)
    const target=timed?(rows[0]?.time??0):Math.max(legacy,rows[0]?.score??0)
    snapshot={day,rows,target,temporary,pro,mission}
  }
  function read(){
    const date=today()
    if(date!==day){
      day=date
      entries=new Map()
      posted=new Set()
      pro=null
      legacy=0
      raw=undefined
      try{
        const previous=timed?null:decode(store?.getItem(targetKey))
        if(previous?.day===date&&positive(previous.score))legacy=previous.score
      }catch{temporary=true}
      rebuild()
    }
    if(temporary)return snapshot
    try{
      const source=store.getItem(key)
      if(raw===source)return snapshot
      raw=source
      const data=decode(source)
      entries.clear()
      posted.clear()
      pro=null
      if(data?.day===day&&Array.isArray(data.rows)){
        posted=new Set(Array.isArray(data.posted)?data.posted.filter(validText):[])
        for(const row of data.rows){
          if(!eligible(row))continue
          const prior=entries.get(row.pilotId)
          if(!prior||order(row,prior)<0)entries.set(row.pilotId,row)
          posted.add(row.flightId)
        }
        if(eligible(data.pro)&&posted.has(data.pro.flightId))pro=data.pro
      }else if(!readOnly&&data?.day&&data.day!==day){
        // Expire yesterday's names and flags even before today's first run.
        store.removeItem?.(key)
      }
    }catch{temporary=true}
    rebuild()
    return snapshot
  }
  function finish(s,pilot,model,flightId){
    if(readOnly||s.mission!==mission||s.phase!=='done'||s.success!==true||s.practice)return false
    const row={pilotId:pilot.id,flightId,name:pilot.name,country:pilot.country,model,
      ...result(s),time:s.time,fuel:100*s.fuel/s.cap}
    if(timed){
      if(!s.separated||!s.recovered||!positive(s.time)||!Number.isFinite(s.split?.offset))return false
      if(mission===5){
        const h=s.horizon
        if(h?.stage!=='won'||h.discFired!==true||h.capture||!h.crew||!h.landed||h.progress!==1||
          !positive(h.touchdown)||!positive(h.padError)||h.fuel>100||!h.homeLanded||h.alt!==0||
          !positive(h.homeFuel)||h.homeFuel>100||!positive(h.homeTouchdown)||h.homeTouchdown>5||
          !positive(h.homeError)||h.homeError>4)return false
        row.fuel=h.homeFuel
        row.error=precision(h.homeError)
        row.speed=precision(h.homeTouchdown)
      }else if(!s.arrived||s.body!==['','','mars','iss','moon'][mission]||
        !Array.isArray(s.gates)||s.gates.length!==(mission===3?2:3)||!s.gates.every(fraction))return false
      const time=Math.round(s.time*100)/100
      const center=mission===5?0:s.gates.reduce((a,b)=>a+b,0)/s.gates.length
      const release=s.split.backup?'Backup':s.split.label==='Clean separation'?'Clean':
        Math.abs(s.split.offset).toFixed(2)+' s '+(s.split.offset<0?'early':'late')
      Object.assign(row,{mission,score:time,time,center,tilt:s.tiltMatch,retries:s.retries,release})
    }
    if(!eligible(row))return false
    const before=read()
    if(posted.has(flightId))return false
    const prior=entries.get(pilot.id)
    const better=!prior||order(row,prior)<0
    if(better)entries.set(pilot.id,row)
    posted.add(flightId)
    persist(before)
    return better
  }
  // Pin an actual scored flight. A later personal best cannot move the target.
  function setPro(flightId){
    if(readOnly)return false
    const before=read()
    const row=before.rows.find(r=>r.flightId===flightId)
    if(flightId!==null&&!row)return false
    pro=row?{...row}:null
    persist(before)
    return true
  }
  function persist(before){
    rebuild()
    if(temporary)return
    try{
      raw=JSON.stringify({day,rows:snapshot.rows,posted:[...posted],pro})
      store.setItem(key,raw)
      // Older builds understand this anonymous target only.
      if(!timed&&snapshot.target>before.target)store.setItem(targetKey,JSON.stringify({day,score:snapshot.target}))
    }catch{temporary=true;rebuild()}
  }
  return {read,finish,setPro}
}
