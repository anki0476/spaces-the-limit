// Force the browser's context loss event rather than stubbing the game clock alone.
const assert=require('node:assert/strict')
const {withPair}=require('./booth-pair.cjs')

withPair(async({player:p,equip,advance,frame,rows})=>{
  await equip('RECOVERY','IN','01')
  assert.equal((await advance(162,9.5)).phase,'ascent')
  const snapshot=()=>p.evaluate(()=>[flight.time,flight.h,flight.fuel,flight.peak])
  const before=await snapshot()
  await p.evaluate(async()=>{
    const canvas=Scene.canvas
    const gl=canvas.getContext('webgl2')
    const ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)throw Error('WebGL context loss extension unavailable')
    const event=type=>new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error(type+' timed out')),6000)
      canvas.addEventListener(type,()=>{clearTimeout(timeout);resolve()},{once:true})
    })
    window.restoreGraphics=async()=>{
      const restored=event('webglcontextrestored')
      ext.restoreContext()
      await restored
      if(gl.isContextLost())throw Error('Context still lost')
    }
    const lost=event('webglcontextlost')
    ext.loseContext()
    await lost
  })
  await frame(1000)
  assert.deepEqual(await snapshot(),before,'Flight advanced without a visible rocket')
  await p.keyboard.press('KeyP')
  await frame(500)
  assert.deepEqual(await snapshot(),before,'A key resumed the flight while the context was lost')
  await p.evaluate(async()=>{
    await restoreGraphics()
    window.paint=true
    try{frameStep()}finally{window.paint=false}
  })
  assert.deepEqual(await snapshot(),before,'Restoring the display must wait for the pilot')
  assert(await p.evaluate(()=>paused&&active.size===0))
  await p.keyboard.press('KeyP')
  const result=await advance(2100,9.5)
  assert(result.success)
  assert.equal((await rows()).length,1)
  console.log('Graphics interruption paused ascent, restored the view and allowed a scored landing')
}).catch(e=>{console.error(e);process.exitCode=1})
