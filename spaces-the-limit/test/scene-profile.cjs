// Offline first-use vs repeated draws. Run from the game directory after building.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {pilot}=require('./pilot.cjs')
const {horizonPilot}=require('./horizon.test.js')
const assert=require('node:assert/strict')

async function run(browser,file){
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot+';window.rescue='+horizonPilot})
  const quality=process.env.FLIGHT_QUALITY
  if(quality){
    assert.ok(['Low','Medium','High','Ultra'].includes(quality))
    await page.addInitScript(value=>localStorage.setItem('rb.graphics',value),quality)
  }
  await page.addInitScript(()=>{
    const request=window.requestIdleCallback.bind(window)
    window.idleTimes=[]
    window.requestIdleCallback=(fn,opts)=>request(deadline=>{
      const start=performance.now()
      fn(deadline)
      idleTimes.push(Math.round(performance.now()-start))
    },opts)
  })
  await page.goto(pathToFileURL(file).href+'?mission=5')
  await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100,timeout:60000})
  const results=await page.evaluate(async()=>{
    const T=await import('three')
    let engine
    const original=T.Scene.prototype.onBeforeRender
    T.Scene.prototype.onBeforeRender=function(...args){
      engine??=args[0]
      return original.apply(this,args)
    }
    const pixel=new Uint8Array(4),rows=[]
    let gl
    function sample(name){
      const times=[],submit=[]
      const programs=engine?.info.programs.length||0
      for(let i=0;i<12;i++){
        const t=performance.now()
        Scene.draw(flight,1/60,launching,countTicks/secondTicks)
        submit.push(performance.now()-t)
        gl??=engine.getContext()
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        times.push(performance.now()-t)
      }
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL error at '+name)
      const warm=times.slice(1).sort((a,b)=>a-b)
      rows.push([name,...[times[0],submit[0],warm[5],warm[10]].map(x=>+x.toFixed(2)),engine.info.programs.length-programs])
    }
    let last=-60
    const held={}
    const shots=[['ascent',0],['ascent',2],['ascent',7],['separation',.8],['recovered',.1],
      ['handoff',1],['ready',0],['jump',.4],['jump',3],['approach',1],['entry',1],
      ['landing',2],['boarding',1],['escape',3],['plunge',1],['breakout',1],['homeDrive',1],
      ['homeJump',4.5],['earthEntry',4],['earthLanding',1],['won',0]]
    sample('pad')
    // Give both builds the same setup interval for scheduled idle work.
    const before=engine.info.programs.length
    const wait=performance.now()
    await new Promise(resolve=>setTimeout(resolve,5000))
    rows.push(['setup',Math.round(performance.now()-wait),engine.info.programs.length-before,'idle ms',...idleTimes])
    for(let k=0;k<4500&&shots.length;k++){
      const h=flight.horizon
      const cmd=h?rescue(h):choose(flight,k,last)
      if(h?.stage==='jump')cmd.burn=false
      if(cmd.burn)last=k
      for(const [code,down] of Object.entries({Space:cmd.burn,KeyA:cmd.dir<0,KeyD:cmd.dir>0})){
        if(!!held[code]!==down)window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
        held[code]=down
      }
      for(let i=0;i<4;i++)tick()
      if(k===10||k===45)sample('countdown'+k)
      const [stage,at]=shots[0]
      if((flight.horizon?.stage||flight.phase)===stage&&(flight.horizon||flight).stageTime>=at){
        sample(stage+at)
        shots.shift()
      }
    }
    if(shots.length)throw Error('Missing '+shots[0]+' at '+flight.phase+' '+flight.horizon?.stage)
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
      output:[Scene.graphics?.level,gl.drawingBufferWidth,gl.drawingBufferHeight],rows}
  })
  assert.deepEqual(errors,[])
  await page.close()
  return results
}
async function main(){
  const args=process.env.FLIGHT_SOFTWARE==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]
  const browser=await chromium.launch({channel:'chrome',headless:true,args})
  try{
    console.log(browser.version(),'scene, first ms, submit ms, repeat median ms, repeat max ms, new programs')
    const files=process.argv.slice(3).map(f=>path.resolve(f))
    if(!files.length)files.push(path.resolve(__dirname,'../index.html'))
    for(let i=0;i<Number(process.argv[2]||1);i++){
      for(const file of files){
        const {renderer,output,rows}=await run(browser,file)
        console.log(path.basename(file),renderer,...output)
        for(const row of rows)console.log(row.join(' '))
      }
      files.reverse()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
