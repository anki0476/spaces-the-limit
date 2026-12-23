// Record presentation state on the fixed simulation clock. A seek never runs
// physics, samples the keyboard or crosses a scoring boundary a second time.
const segment=s=>s.phase+'/'+(s.horizon?.stage??'')+'/'+(s.horizon?.drivePhase??'')+'/'+(s.mark??0)
export function recorder(){
  let frames=[],ticks=0,stride=6,last=''
  function record(s,dt){
    if(s.phase==='ready')return
    const key=segment(s),edge=key!==last
    const at=ticks++*dt
    if(!edge&&(ticks-1)%stride)return
    last=key
    // Gate scores accumulate in place. Other nested flight descriptors
    // (split, terminal, landingStart, belt) are replaced as a unit.
    const state={...s,gates:s.gates.slice()}
    if(s.horizon)state.horizon={...s.horizon}
    frames.push({at,edge,state})
    if(frames.length>=5400){
      // Long sessions and repeated retries still have a bounded footprint.
      frames=frames.filter((f,i)=>!i||i===frames.length-1||i%2===0)
      stride*=2
    }
    if(s.success&&s.phase==='done'){
      const target=s.mission===5?'boarding':'done'
      const hit=frames.findLast(f=>f.edge&&(f.state.horizon?.stage??f.state.phase)===target)
      const breakout=s.mission===5?frames.findLast(f=>f.edge&&f.state.horizon?.stage==='breakout')?.at:undefined
      return {version:1,mission:s.mission,frames,impact:hit?.at??breakout??at,breakout,end:at+2.4}
    }
  }
  return {record}
}

function blend(a,b,u){
  const out={...a}
  for(const k in a)if(Number.isFinite(a[k])&&Number.isFinite(b[k]))out[k]+=u*(b[k]-a[k])
  return out
}
export function sample(tape,at){
  const frames=tape.frames
  let lo=0,hi=frames.length
  while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(frames[mid].at<=at)lo=mid
    else hi=mid
  }
  const a=frames[lo],b=frames[lo+1],elapsed=Math.max(0,at-a.at)
  if(!b||b.edge){
    const s={...a.state}
    if(s.horizon)s.horizon={...s.horizon}
    if(!b){
      s.stageTime+=elapsed
      if(s.horizon)s.horizon.stageTime+=elapsed
    }
    return s
  }
  const u=elapsed/(b.at-a.at)
  const s=blend(a.state,b.state,u)
  if(s.horizon)s.horizon=blend(a.state.horizon,b.state.horizon,u)
  return s
}

export function highlight(tape,moment){
  // Fit the spectacular burn and the actual finish into the spectator
  // window. Keep the full jump, waiting time and retries in the pilot tape.
  if(moment==='disc'&&tape.breakout!=null){
    const start=Math.max(0,tape.breakout-2.5)
    const end=Math.min(tape.end,tape.frames.at(-1).at+1)
    const frames=tape.frames.filter(f=>f.at>=start-.15)
    const exit=frames.find(f=>f.state.horizon?.homebound)
    if(!exit||end-start<=16)return {...tape,frames,start,end}
    const cut=Math.min(start+8,exit.at)
    const finish=frames.findIndex(f=>f.at>=end-8)
    const skip=frames[finish].at-cut
    const approach=frames.slice(finish).map((f,i)=>({...f,at:f.at-skip,edge:!i||f.edge}))
    return {...tape,frames:frames.filter(f=>f.at<cut).concat(approach),start,end:end-skip}
  }
  const from=Math.max(0,tape.impact-3.5)
  return {...tape,frames:tape.frames.filter(f=>f.at>=from-.15&&f.at<=tape.impact+1.8),
    start:from,end:Math.min(tape.end,tape.impact+1.8)}
}

// Keep only one winner per mission. Use an exact flight ID to prevent a
// stale record from being offered after midnight or a change in standings.
const winners=new Map()
let database
function open(){
  return database??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('spaces-the-limit.replays',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('winners')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}
export async function archive(tape){
  winners.set(tape.mission,tape)
  try{
    const db=await open()
    db.transaction('winners','readwrite').objectStore('winners').put(tape,tape.mission)
  }catch{} // Storage denied or unavailable. In-memory playback still works.
}
export async function winner(mission,flightId){
  if(!flightId)return
  let tape=winners.get(mission)
  if(tape?.flightId!==flightId){
    try{
      const db=await open()
      tape=await new Promise((resolve,reject)=>{
        const req=db.transaction('winners').objectStore('winners').get(mission)
        req.onsuccess=()=>resolve(req.result)
        req.onerror=()=>reject(req.error)
      })
    }catch{return}
  }
  if(tape?.version===1&&tape.mission===mission&&tape.flightId===flightId&&tape.frames?.length)return tape
}
