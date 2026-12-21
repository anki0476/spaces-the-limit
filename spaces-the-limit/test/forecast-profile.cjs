// Compare two ways to drive the same HUD, using the same 30 Hz pilot input.
const assert=require('node:assert/strict')
const {Session}=require('node:inspector')
const {promisify}=require('node:util')
const {performance}=require('node:perf_hooks')
const {cpus}=require('node:os')
const Flight=require('../physics.js')
const {pilot}=require('./pilot.cjs')

function frames(seconds){
  const s=Flight.make(),frames=[]
  let last=-60
  for(let i=0;i<2100&&s.phase!=='done';i++){
    const {burn,dir}=pilot(s,i,last,seconds)
    if(burn)last=i
    for(let j=0;j<4;j++)Flight.step(s,burn,dir)
    frames.push({...s})
  }
  assert.equal(s.phase,'done')
  return frames
}

async function profile(run){
  const session=new Session()
  session.connect()
  const post=promisify(session.post.bind(session))
  try{
    await post('Profiler.enable')
    await post('Profiler.start')
    let runs=0
    const start=performance.now()
    do{run();runs++}while(performance.now()-start<550)
    const {profile}=await post('Profiler.stop')
    const counts={}
    for(const node of profile.nodes){
      if(node.callFrame.url.endsWith('/physics.js')){
        const name=node.callFrame.functionName
        counts[name]=(counts[name]||0)+node.hitCount
      }
    }
    const hottest=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,4)
    console.log('V8 self samples ('+runs+' passes, '+profile.samples.length+' total) '+
      hottest.map(([name,n])=>name+' '+n).join(', '))
  }finally{session.disconnect()}
}

async function main(){
  const samples=frames(10.55)
  console.log(process.version,process.platform,process.arch,cpus()[0].model)
  console.log(samples.length+' frames, 120 Hz flight at 30 HUD updates/s, '+samples.at(-1).result)
  const runs={full:Flight.altitudePlan,hud:Flight.hudPlan}
  const times={full:[],hud:[]}
  let check
  function measure(fn){
    const start=performance.now()
    let sum=0
    for(const s of samples){
      const p=fn(s)
      sum+=p.peak+p.margin+(s.phase==='return'?p.impact+p.taps:0)
    }
    const elapsed=performance.now()-start
    check??=sum
    assert.equal(sum,check)
    return elapsed
  }
  // Alternate order each pass and exclude warm-up and profiler overhead.
  for(let i=0;i<12;i++){
    for(const name of i%2?['full','hud']:['hud','full']){
      if(!runs[name])continue
      const ms=measure(runs[name])
      if(i>=3)times[name].push(ms)
    }
  }
  for(const [name,fn] of Object.entries(runs)){
    if(!fn)continue
    console.log()
    const values=times[name].sort((a,b)=>a-b)
    console.log(name+' median '+values[4].toFixed(2)+' ms per flight, range '+values[0].toFixed(2)+' to '+values[8].toFixed(2))
    await profile(()=>measure(fn))
  }
  if(runs.hud)console.log('\nGuidance time saved per replay '+(100*(1-times.hud[4]/times.full[4])).toFixed(1)+'%')
}
module.exports={frames}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
