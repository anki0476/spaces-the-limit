// Exercise the offline build in a single pair of pages. Simulate every tick,
// rendering a few real frames per pilot. This is not a frame rate test.
const assert=require('node:assert/strict')
const {withPair}=require('./booth-pair.cjs')

withPair(async({player:p,screen,ctx,frame,wait,equip,advance,next,rows})=>{
  const cdp=await ctx.newCDPSession(p)
  const models=await p.evaluate(async()=>{
    const T=await import('three')
    const {models,flagImage}=await import('airframes')
    await flagImage.decode()
    const before=T.Scene.prototype.onBeforeRender
    let renderer
    T.Scene.prototype.onBeforeRender=function(...args){
      renderer??=args[0]
      return before.apply(this,args)
    }
    window.paint=true
    try{Scene.reset();Scene.title(100)}
    finally{window.paint=false;T.Scene.prototype.onBeforeRender=before}
    const gl=renderer.getContext()
    const step=window.frameStep
    let rendered=renderer.info.render.frame
    let samples=0
    window.frameStep=dt=>{
      const draw=flight.phase!=='ready'&&flight.phase!=='done'
      const painted=draw&&samples++%180===0
      window.paint=painted
      try{step(dt)}finally{window.paint=false}
    }
    window.inventory=()=>{
      if(!samples||renderer.info.render.frame<=rendered)throw Error('Missing in-flight WebGL samples')
      samples=0
      window.paint=true
      try{Scene.reset();Scene.title(100)}finally{window.paint=false}
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL failed')
      rendered=renderer.info.render.frame
      return {...renderer.info.memory,programs:renderer.info.programs.length}
    }
    return models.map(m=>m.id)
  })
  const ids=new Set()
  let landed=0,crashed=0,baseline
  for(let cycle=1;cycle<=8;cycle++){
    for(const [j,model] of models.entries()){
      const {id}=await p.evaluate(()=>Scene.booth.pilot)
      assert(!ids.has(id))
      ids.add(id)
      const name='CREW-'+String(ids.size).padStart(3,'0')
      await equip(name,ids.size%2?'IN':'BR',model)
      const crash=j===models.length-1
      const result=await advance(2100,crash?60:8.6+j*.25)
      assert.equal(result.phase,'done')
      assert.equal(result.success,!crash,name)
      if(crash)crashed++
      else landed++
      const standings=await rows()
      assert.equal(standings.length,landed)
      assert.equal(standings.find(r=>r.pilotId===id)?.score,crash?undefined:result.score)
      if(ids.size%2)await next()
      else await frame(20100)
      const fresh=await p.evaluate(()=>[flight.phase,flight.time,flight.fuel===flight.cap,
        active.size,Scene.booth.chosen,Scene.booth.pilot.country,Scene.booth.pilot.name])
      await wait('pilotName',fresh.pop())
      assert.deepEqual(fresh,['ready',0,true,0,false,''])
      await screen.waitForFunction(n=>parseInt(document.getElementById('total').textContent,10)===n,landed)
    }
    const inventory=await p.evaluate(()=>inventory())
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize}=await cdp.send('Runtime.getHeapUsage')
    const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters')
    console.log(JSON.stringify({cycle,landed,crashed,...inventory,
      heapMiB:+(usedSize/1048576).toFixed(2),nodes,jsEventListeners}))
    // Two rotations let the final pilot from the first cycle appear as a ghost.
    if(cycle===2)baseline=inventory
    if(cycle>2)assert.deepEqual(inventory,baseline,'Renderer inventory drifted after warm-up')
  }
  const final=await rows()
  assert.equal(new Set(final.map(r=>r.pilotId)).size,landed)
  assert.equal(new Set(final.map(r=>r.flightId)).size,landed)
  assert(final.every((r,i)=>!i||r.score<=final[i-1].score))
  console.log(ids.size+' handoffs completed in one player and spectator session')
}).catch(e=>{console.error(e);process.exitCode=1})
