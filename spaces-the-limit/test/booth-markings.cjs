const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')

async function run(browser){
  const page=await browser.newPage({offline:true,viewport:{width:1040,height:640},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
  page.setDefaultTimeout(15000)
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href+'?booth')
  await page.waitForFunction(()=>window.Scene&&typeof frame==='function',null,{polling:100})
  // Measure the printed cylinder through the actual camera, in screen fractions.
  await page.evaluate(async()=>{
    const T=await import('three'),{flagImage}=await import('airframes')
    await flagImage.decode()
    const before=T.Scene.prototype.onBeforeRender
    T.Scene.prototype.onBeforeRender=function(renderer,scene,camera,...args){
      const decal=this.getObjectByName('Vehicle markings')?.children[0]
      if(decal){
        const {radiusTop:r,thetaLength:angle}=decal.geometry.parameters
        const project=a=>new T.Vector3(r*Math.sin(a),0,r*Math.cos(a))
          .applyMatrix4(decal.matrixWorld).project(camera)
        const mid=project(0)
        window.view={x:(1+mid.x)/2,y:(1-mid.y)/2,width:(project(angle/2).x-project(-angle/2).x)/2}
        window.ink=()=>decal.material.map.image.toDataURL()
      }
      return before.call(this,renderer,scene,camera,...args)
    }
    window.ms=0
  })
  const step=()=>page.evaluate(()=>{frame(ms+=110);return view})
  const click=id=>page.locator('#'+id).click()
  const shot=async name=>{
    if(process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots','mark-'+name+'.png')})
  }
  const wide=await step()
  await page.evaluate(()=>{window.original=ink()})
  await page.fill('#callsign','FLIGHT-72')
  const sizes=[wide.width]
  for(let i=0;i<7;i++)sizes.push((await step()).width)
  assert(sizes.every((v,i)=>!i||v>sizes[i-1]),sizes)
  assert(sizes.at(-1)>wide.width*6)
  assert(await page.evaluate(()=>ink()!==original&&Scene.booth.pilot.name!=='FLIGHT-72'))
  await page.keyboard.press('Escape')
  assert(await page.evaluate(()=>ink()===original))
  await page.fill('#callsign','NOVA-49')
  await click('pilotCountry')
  await page.evaluate(()=>{window.plain=ink()})
  await page.fill('#flagSearch','India')
  await step()
  assert(await page.evaluate(()=>ink()!==plain&&!Scene.booth.pilot.country))
  await shot('country-preview')
  await page.evaluate(()=>{window.india=ink()})
  await page.locator('#flagOptions button').last().hover()
  assert(await page.evaluate(()=>ink()!==india&&!Scene.booth.pilot.country))
  await page.keyboard.press('ArrowDown')
  assert(await page.evaluate(()=>ink()===india))
  await page.keyboard.press('Escape')
  await page.waitForSelector('#flagDialog',{state:'hidden'})
  assert(await page.evaluate(()=>ink()===plain))
  await click('pilotCountry')
  await page.fill('#flagSearch','India')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#flagDialog',{state:'hidden'})
  assert(await page.evaluate(()=>ink()!==plain&&Scene.booth.pilot.country==='IN'))
  await page.waitForFunction(()=>!Scene.booth.inspecting(),null,{polling:60})
  for(let i=0;i<6;i++)await step()
  assert((await step()).width<wide.width*1.1)
  for(const id of ['00','01','02','03','04','05','06']){
    if(id==='00')await click('burn')
    else {await click('otherMissions');await click('garageOpen')}
    await page.locator('[data-model="'+id+'"]').click()
    await click('baySave')
    if(id!=='00')await click('exitRoutes')
    await click('skipRollout')
    await page.focus('#callsign')
    let v
    for(let i=0;i<7;i++)v=await step()
    assert(v.x>.24&&v.x<.30&&v.y>.47&&v.y<.53&&v.width>.11&&v.width<.30,id+' '+JSON.stringify(v))
    await shot('hull-'+id)
  }
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>Scene.resize())
  await click('pilotCountry')
  const portrait=await step()
  assert(Math.abs(portrait.x-.5)<.02&&portrait.y<.30&&portrait.width>.3)
  assert((await page.locator('#flagDialog').boundingBox()).y>844*.41)
  await shot('portrait')
  assert.deepEqual(errors,[])
  console.log('Passed smooth zoom, live ink, cancellation, return to pad, seven models and portrait picker.')
}
;(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await run(b)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
