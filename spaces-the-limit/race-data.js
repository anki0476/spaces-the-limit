// Each character is one 120 Hz physics step, including short taps between frames.
// The clock begins at ignition. Pauses, countdowns and cinematics add no input.
const codes='abcdefghijkl'
export const encode=(burn,steer,tap)=>codes[steer+1+(burn?3:0)+(tap?6:0)]
export function advance(sim,state,code){
  const n=codes.indexOf(code)
  sim.step(state,n%6>=3,n%3-1,n>=6)
}

export function track(){
  const points=[[0,0]]
  let release=null,step=0
  return {points,get release(){return release},add(s,old,held){
    if(old==='ascent'&&s.phase!=='ascent'){
      release={time:s.time,h:s.h,empty:held&&!s.fuel}
    }
    if(++step%24===0||old!==s.phase)points.push([s.time,s.h])
  }}
}

// Recompute the finish from the commands. Never accept scores or arbitrary
// coordinates from local storage. Drop partial or obsolete recordings.
export function decode(sim,data,day){
  if(!data||data.day!==day||typeof data.id!=='string'||!/^0[0-6]$/.test(data.id)||typeof data.name!=='string'||data.name.length>40||
    typeof data.commands!=='string'||data.commands.length>14400||!/^[a-l]+$/.test(data.commands))return null
  const end=sim.make(1),path=track()
  for(const code of data.commands){
    if(end.phase==='done')return null
    const old=end.phase
    advance(sim,end,code)
    if(end.phase==='ready')return null
    path.add(end,old,end.wasDown)
  }
  if(end.phase!=='done')return null
  return {id:data.id,name:data.name,commands:data.commands,path,end}
}

export function replayStore(key,storage){
  let last=null
  return {
    load(sim,day){
      let value=last
      try{
        if(storage)value=JSON.parse(storage.getItem(key))
      }catch{}
      const opponent=decode(sim,value,day)
      if(!opponent&&value){
        last=null
        try{storage?.removeItem(key)}catch{}
      }
      return opponent
    },
    save(data){
      last=data
      try{storage?.setItem(key,JSON.stringify(data))}catch{storage=null}
    }
  }
}

// Time at the correct lateral position AND within the drift limit, measured
// only on the manual approach. Do not mix a booster return with its payload.
export function approachLog(){
  let samples=0,aligned=0,crossing=null,tap=null,body
  return {
    sample(sim,s,old,priorH){
      if(old!=='return')return
      if(s.body!==body){
        samples=aligned=0
        crossing=tap=null
        body=s.body
      }
      const p=sim.planets[body],zone=sim.zone(s)
      samples++
      if(Math.abs(s.x)<=p.limit&&Math.abs(s.vx)<=p.drift)aligned++
      if(tap===null&&s.firstBrake!=null)tap=s.time-sim.DT
      if(crossing===null&&s.h<=zone){
        const fraction=priorH>zone?(priorH-zone)/(priorH-s.h):0
        crossing=s.time-sim.DT*(1-fraction)
      }
    },
    read(s){
      if(!samples||s.body!==body)return {}
      return {control:Math.round(100*aligned/samples),tapped:tap!==null,
        timing:tap===null||crossing===null?null:Math.round(1000*(tap-crossing))}
    }
  }
}

export function reserveGrade(s,plan){
  return {saved:100*s.fuel/s.cap,required:100*plan.reserve/s.cap,
    covered:plan.reserve>0?Math.min(100,Math.floor(100*s.fuel/plan.reserve)):null}
}
