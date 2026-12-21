// Offline booth rendering check. Three viewport sizes on the same machine.
// On a second computer, use the same Chrome channel and record the renderer.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {cpus}=require('node:os')

async function main(){
  const channel=process.env.BOOTH_BROWSER||'chrome'
  const browser=await chromium.launch({channel,headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({offline:true,deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))})
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?booth')
    await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100,timeout:60000})
    const renderer=await page.evaluate(async()=>{
      const T=await import('three')
      const {models,flagImage}=await import('airframes')
      await flagImage.decode()
      const before=T.Scene.prototype.onBeforeRender
      let engine
      T.Scene.prototype.onBeforeRender=function(...args){
        engine??=args[0]
        return before.apply(this,args)
      }
      Scene.cinematics=true
      try{Scene.reset();Scene.title(100)}finally{T.Scene.prototype.onBeforeRender=before}
      const gl=engine.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
      const pixel=new Uint8Array(4)
      const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      let pilot=0
      window.sampleBooth=()=>{
        const samples=[]
        for(const model of models){
          booth.newPilot()
          booth.equip({id:model.id,name:'TEST-'+(++pilot),country:pilot%2?'IN':'BR'})
          // Equip invalidates the title. Keep its pan at the same instant
          // so new scenery entering the frustum cannot imitate a leak.
          Scene.title(100)
          sync()
          // Force completion of the pad view before rendering a fixed deck shot.
          const s=Flight.make(1)
          const start=performance.now()
          Scene.draw(s,1/30,true,2.5)
          sync()
          samples.push(performance.now()-start)
          for(let i=0;i<12;i++)Flight.step(s,true,0)
          Scene.draw(s,1/30,true)
          sync()
        }
        if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL failed')
        return {samples,resources:{...engine.info.memory,programs:engine.info.programs.length},
          buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
      }
      return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    })
    console.log(channel,browser.version(),cpus()[0].model.trim(),renderer)
    for(const [width,height] of [[1280,720],[390,844],[1920,1080]]){
      await page.setViewportSize({width,height})
      await page.evaluate(()=>Scene.resize())
      const warm=await page.evaluate(()=>sampleBooth())
      const values=[]
      for(let i=0;i<3;i++){
        const {resources,samples}=await page.evaluate(()=>sampleBooth())
        assert.deepEqual(resources,warm.resources,'Resource inventory changed after warm-up at '+width+'x'+height)
        values.push(...samples)
      }
      values.sort((a,b)=>a-b)
      assert.equal(values.length,21)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({width,height,buffer:warm.buffer,frames:values.length,
        medianMs:+values[10].toFixed(2),p95Ms:+values[19].toFixed(2),...warm.resources}))
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
