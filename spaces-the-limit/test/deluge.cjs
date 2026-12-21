// After node build.mjs, run node test/deluge.cjs. Set CAPTURE=1 for deck shots.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')

async function check(browser,booth){
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+(booth?'?booth&night':'?mission=2'))
  await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100,timeout:60000})
  await page.evaluate(async()=>{
    const T=await import('three')
    const before=T.Scene.prototype.onBeforeRender
    T.Scene.prototype.onBeforeRender=function(...args){
      window.water??=this.getObjectByName('Pad water deluge')
      return before.apply(this,args)
    }
    if(booth)booth.equip({id:'06',name:'TEST',country:'IN'})
    Scene.cinematics=true
    Scene.reset()
    frame(100)
    T.Scene.prototype.onBeforeRender=before
  })
  async function sample(name,seconds,on){
    const result=await page.evaluate(seconds=>{
      for(let i=0;i<Math.round(seconds*secondTicks);i++)tick()
      frame(prev+1)
      return [water.visible,water.material.uniforms.clock.value,flight.time,flight.fuel===flight.cap,countTicks/secondTicks]
    },seconds)
    const [visible,clock,time,full,count]=result
    assert.equal(visible,on,name)
    if(on)assert(Math.abs(clock-(count?count-3:time))<.0001,name+' clock')
    if(count||name==='abort')assert(!time&&full)
    if(process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots','water-'+(booth?'booth-':'')+name+'.jpg'),quality:89})
    assert.deepEqual(errors,[])
  }
  await sample('idle',0,false)
  await page.keyboard.down('Space')
  await sample('range',.9,true)
  await sample('pad',1.55,true)
  await page.keyboard.up('Space')
  await sample('abort',0,false)
  if(booth){
    await page.evaluate(()=>{Scene.cinematics=false})
    await page.keyboard.down('Space')
    await sample('continuous',1.7,true)
    await page.keyboard.up('Space')
    await sample('abort',0,false)
    await page.evaluate(()=>{Scene.cinematics=true})
    await page.setViewportSize({width:390,height:844})
  }
  await page.keyboard.down('Space')
  await sample('close',2.9,true)
  await sample('ignition',.2,true)
  await sample('steam',.3,true)
  await sample('bells',.42,true)
  await sample('clear',2,false)
  console.log(booth?'Booth':'Mission','deluge, cancel and launch passed.')
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await check(browser,false);await check(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
