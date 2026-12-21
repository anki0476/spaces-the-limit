const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')
const {pilot}=require('./pilot.cjs')
async function test(browser){
 const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'no-preference',offline:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,330))})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 await page.addInitScript(()=>{
  let t=1,q=[]
  window.voices=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
    // Only the voice bank schedules slices of a long decoded buffer.
    if(this.buffer?.duration>5&&args.length===3)voices.push(args[1])
    return start.apply(this,args)
  }
  window.requestAnimationFrame=fn=>q.push(fn)
  window.runFrame=(paint=true)=>{
    window.paint=paint
    t+=1000/30
    const calls=q;q=[]
    for(const f of calls)f(t)
  }
 })
 await page.addInitScript({content:'window.choose='+pilot.toString()})
 await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href)
 await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined'||document.querySelector('#status').innerText.includes('Could not display'),null,{polling:100,timeout:15000})
 const err=await page.textContent('#status')
 if(err.includes('Could not display'))throw Error(err)
 await page.evaluate(()=>{
   const draw=Scene.draw
   Scene.draw=(...args)=>{if(paint)draw(...args)}
   runFrame()
 })
 const step=()=>page.evaluate(()=>runFrame())
 const skipRollout=async (mission,touch=false)=>{
   const skip=page.locator('#skipRollout')
   assert.ok(await skip.isVisible(),'Missing transport for mission '+mission)
   if(touch)await skip.tap()
   else await skip.click()
   assert.ok(await page.isHidden('#rollout')&&await page.isVisible('#burn'))
   assert.deepEqual(await page.evaluate(()=>[flight.mission,flight.phase,flight.time,flight.fuel===flight.cap,countTicks,down('burn')]),
     [mission,'ready',0,true,0,false])
 }
 const shot=async name=>{
   if(process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots',name+'.png')})
 }
 const key=page.keyboard
 await shot('home')
 assert.equal(await page.title(),"Space's the Limit · Pine Ridge")
 for(const id of ['#titleBrand','#logo'])assert.equal(await page.locator(id+' svg').getAttribute('aria-label'),"Space's the Limit")
 assert.equal(await page.locator('#titlePage').isVisible(),true)
 assert.equal(await page.evaluate(()=>Object.hasOwn(window.artwork,'title')),false)
 const firstView=await page.screenshot()
 await page.evaluate(()=>{for(let n=0;n<5;n++)runFrame()})
 assert.notDeepEqual(await page.screenshot(),firstView)
 await page.setViewportSize({width:1024,height:768});await step();await shot('tablet')
 await page.setViewportSize({width:1280,height:720});await step()
 await key.press('ArrowDown');await key.press('Enter');await step()
 await shot('log')
 await key.press('Escape')
 await page.locator('#settingsHome').click()
 await page.locator('#lightingPref').click();await key.press('Escape');await step()
 await shot('home-night')
 await page.locator('#settingsHome').click()
 await page.locator('#lightingPref').click()
 await page.locator('#camPref').click();await page.locator('#camPref').click()
 await shot('settings')
 await page.locator('#radioPref').click()
 assert.equal(await page.textContent('#radioPref'),'Off')
 assert.equal(await page.textContent('#audioPref'),'On')
 await key.press('Escape')
 await page.locator('#manualHome').click();await shot('manual')
 await page.locator('#manualPlay').click();await step()
 await shot('menu')
 await page.setViewportSize({width:390,height:844})
 await step()
 await shot('mobilemenu');await key.press('Escape');await step();await shot('mobilehome')
 await page.setViewportSize({width:1280,height:720})
 await page.locator('#startGame').click()
 await page.locator('[data-mission="1"]').click()
 await skipRollout(1)
 await key.down('Space')
 assert.equal(await page.evaluate(()=>down('burn')),true)
 await step()
 assert.equal(await page.textContent('#met'),'T−00:00:03')
 await key.up('Space')
 await page.evaluate(()=>{for(let n=0;n<95;n++)runFrame(false)})
 assert.ok(await page.evaluate(()=>flight.phase==='ready'&&flight.time===0&&flight.fuel===flight.cap&&voices.length===0))
 await key.press('Escape');await page.locator('#settingsHome').click()
 assert.equal(await page.textContent('#radioPref'),'Off')
 await page.locator('#radioPref').click()
 await page.waitForFunction(()=>voices.length===1,null,{polling:50})
 await key.press('Escape');await key.press('1')
 await skipRollout(1)
 await key.press('m');await key.down('Space');await step()
 assert.equal(await page.evaluate(()=>voices.length),1)
 await key.up('Space');await key.press('m')
 await key.down('Space');await step()
 assert.equal(await page.evaluate(()=>voices.length),2)
 await key.press('p');await key.up('Space');await step()
 assert.ok(await page.evaluate(()=>paused&&!countTicks&&flight.phase==='ready'))
 await key.press('p');await key.press('r');await step()
 assert.equal(await page.textContent('#met'),'T+00:00:00')
 await shot('desktop')
 await key.down('Space')
 for(const n of [3,2,1]){
   await page.evaluate(frames=>{for(let i=0;i<frames;i++)runFrame(i===frames-1)},n===3?15:30)
   assert.equal(await page.textContent('#met'),'T−00:00:0'+n)
   assert.ok(await page.evaluate(()=>flight.phase==='ready'&&flight.h===0&&flight.fuel===flight.cap&&flight.time===0))
   if(n===2)await shot('countdown')
 }
 await page.evaluate(()=>{for(let i=0;i<30;i++)runFrame(i===29)})
 assert.equal(await page.textContent('#camera'),'01  /  Ignition')
 await shot('ignition')
 await page.evaluate(()=>{for(let i=0;i<18;i++)runFrame(false)})
 assert.equal(await page.textContent('#met'),'T+00:00:01')
 await key.up('Space');await key.press('p');await step()
 await page.evaluate(()=>{for(let i=0;i<35;i++)runFrame(false)})
 assert.equal(await page.textContent('#met'),'T+00:00:01')
 const frozen=await page.evaluate(()=>flight.h)
 await step();assert.equal(frozen,await page.evaluate(()=>flight.h))
 await key.press('p');await key.press('r');await step()
 assert.equal(await page.textContent('#met'),'T+00:00:00')
 await page.evaluate(()=>{
   window.last=-500;window.count=0;window.pressed={}
   window.drive=(command,touch)=>{
     for(const [name,code,v,id] of [['burn','Space',command.burn,1],['left','KeyA',command.dir===-1,2],['right','KeyD',command.dir===1,3]]){
       if(!!pressed[name]===!!v)continue
       pressed[name]=v
       if(touch){
         const el=document.getElementById(name)
         // Synthesized touch pointers do not have a native capture target.
         el.setPointerCapture=()=>{}
         el.dispatchEvent(new PointerEvent(v?'pointerdown':'pointerup',{pointerId:id,pointerType:'touch',button:0,bubbles:true}))
       }else window.dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code,bubbles:true}))
     }
   }
 })
 for(const m of [1,2,3,4]){
  const touch=m===4
  if(touch)await page.setViewportSize({width:390,height:844})
  if(m!==1){
    await page.locator('#missions').click();await page.locator('#startGame').click()
    await page.locator('[data-mission="'+m+'"]').click()
    await skipRollout(m,touch)
    await step()
  }
  if(touch)await shot('mobileready')
  await page.evaluate(()=>{window.count=0;window.last=-500;window.visited={}})
  let completed=false
  for(let n=0;n<43;n++){
   const result=await page.evaluate(({m,touch})=>{
    for(let i=0;i<2500;i++){
     const command=choose(flight,count,last)
     if(command.burn)last=count
     drive(command,touch)
     runFrame(false)
     count++
     const s=flight
     let k=''
     if(m===1&&s.phase==='ascent'&&s.time>2.8){
       k=s.h>10000?'highAscent':'burn'
       if(Flight.altitudePlan(s).cue==='release')k='cut'
     }
     if(m===1&&s.phase==='coast'&&s.stageTime>1.35)k='coast'
     if(m===1&&s.phase==='entry'){
       k=s.h>=Flight.KARMAN?'apogee':s.h>30000?'soloHeat':s.h>2500?'soloClouds':'soloApproach'
     }
     if(m===2&&s.phase==='ascent'){
       for(const altitude of [250,1800,7500,22000,50000,91000])if(s.h>altitude)k='climb'+altitude
     }
     if(m===2&&s.phase==='entry'&&s.h<60000)k=s.h<3700?'return':'heat'
     if(s.phase==='entry'&&s.h<10000&&s.h>7000)k='correction'+m
     if(s.phase==='entry'&&s.h<1450&&s.h>1100)k='trim'+m
     if(s.phase==='entry'&&s.h<500&&s.h>430)k='level'+m
     if(s.phase==='entry'&&s.h<295&&s.h>260)k='mount'+m
     if(s.body==='earth'&&s.phase==='return'&&s.h<46&&s.h>30&&s.power)k='braking'+m
     if(m===2&&s.phase==='handoff'&&s.stageTime>1.8)k='handoff'
     if(m===4&&s.phase==='ascent'&&s.h>22000)k='mobileclimb'
     if(m===1&&s.phase==='return'&&s.h<120)k=s.h<18?'flare':'onboard'
     if(m===2&&s.phase==='separation'&&s.stageTime>1.83)k='separation'
     if(m===2&&s.phase==='recovered')k='checkpoint'
     if(s.phase==='injection')k='aim'+m
     if(s.phase==='transfer'&&s.stageTime>1.83){
       k=m===2?'transfer':'route'+m
       if(s.mark===1)k='gate'+m
       if(Flight.routeInfo(s).final)k=s.canBrake&&s.power?'brake'+m:'final'+m
     }
     if(m>1&&s.phase==='approach')k=(s.stageTime<Flight.entryDuration(s)*.38?'orbit':s.stageTime<Flight.entryDuration(s)*.83?'approach':'inbound')+m
     if(s.body!=='earth'&&s.phase==='return'&&s.h<40)k='arrival'+m
     if(s.phase==='done')k='end'+m
     if(k&&!visited[k]){
        visited[k]=true
        window.paint=true;Scene.reset();Scene.draw(s,1/30,false)
        return {k,phase:s.phase,result:s.result,success:s.success,h:s.h,vy:s.vy,vx:s.vx,x:s.x,fuel:s.fuel}
     }
    }
    throw Error('Control loop timeout '+JSON.stringify(flight))
   },{m,touch})
   await shot(result.k)
   if(result.k==='burn'){
     assert.ok(await page.locator('#propulsion').isVisible())
     assert.equal(await page.locator('#bells .lit').count(),await page.locator('#bells circle').count())
   }
   if(result.k==='coast')assert.equal(await page.locator('#bells .lit').count(),0)
   if(/^braking\d$/.test(result.k))assert.equal(await page.locator('#bells .lit').count(),1)
   if(/^brake\d$/.test(result.k))assert.equal(await page.locator('#bells .lit').count(),2)
   if(result.k==='apogee'){
     assert.ok(result.h>100000)
     assert.equal(await page.textContent('#unit'),'km')
     assert.match(await page.textContent('#headline'),/Peak/)
     assert.ok(await page.evaluate(()=>!flight.separated&&flight.power===0))
   }
   if(result.k==='burn'||result.k==='flare'||result.k==='apogee'){
     assert.ok(await page.locator('#guide').isVisible())
     await page.setViewportSize({width:390,height:844})
     await page.evaluate(()=>{window.paint=true;Scene.reset();Scene.draw(flight,0,false)})
     await shot('mobile'+result.k)
     await page.setViewportSize({width:1280,height:720})
     await page.evaluate(()=>{window.paint=true;Scene.reset();Scene.draw(flight,0,false)})
   }
   if(result.k==='cut'){
     assert.equal(await page.textContent('#headline'),'Release now')
     assert.equal(await page.textContent('#forecastLabel'),'Peak if released')
     assert.match(await page.textContent('#gGoal'),/^\d+%$/)
   }
   if(result.k==='transfer'){
     // Deliberately miss the next gate and retry via the ordinary UI.
     await page.evaluate(()=>{drive({},false);for(let i=0;i<263;i++)runFrame(false)})
     assert.equal(await page.evaluate(()=>flight.result),'Missed gate')
     const failedAt=await page.evaluate(()=>flight.time)
     await key.press('Space');await step()
     assert.ok(await page.evaluate(()=>flight.time)>=failedAt)
     assert.ok(await page.evaluate(()=>flight.phase==='injection'&&flight.recovered&&!flight.arrived))
     await page.evaluate(()=>{window.pressed={};window.last=-60})
   }
   if(result.k==='onboard'){
     assert.equal(await page.textContent('#camera'),'04  /  Onboard')
     assert.equal(await page.textContent('#alt'),result.h.toFixed(1))
     assert.equal(await page.textContent('#vel'),result.vy.toFixed(1))
     assert.equal(await page.textContent('#drift'),'Drift '+result.vx.toFixed(1)+' m/s')
     const elapsed=await page.textContent('#met')
     const frozen=await page.evaluate(()=>flight.h)
     await key.press('Escape');await step()
     assert.equal(await page.textContent('#startGame'),'Resume flight')
     assert.equal(await page.evaluate(()=>flight.h),frozen)
     await page.locator('#startGame').click()
     assert.equal(await page.textContent('#met'),elapsed)
   }
   if(result.k==='inbound2'){
     // Deliberately miss. Use the regular retry control and ensure the 
     // next live approach starts from Mars with the booster already safe.
     await key.press('Space')
     await page.evaluate(()=>{for(let i=0;i<420;i++)runFrame(false)})
     assert.ok(await page.evaluate(()=>flight.phase==='done'&&!flight.success&&flight.recovered))
     const failedAt=await page.evaluate(()=>flight.time)
     await page.evaluate(()=>{for(let i=0;i<60;i++)runFrame(false)})
     await key.press('Space');await step()
     assert.ok(await page.evaluate(()=>flight.time)>failedAt+.5)
     assert.ok(await page.evaluate(()=>flight.body==='mars'&&flight.phase==='return'&&flight.recovered))
     await page.evaluate(()=>{window.pressed={};window.last=-60})
   }
   if(result.phase==='done'){
     console.log(m,result)
     assert.ok(result.success);completed=true
     // Check the end of the camera move after landing or docking.
     await page.evaluate(()=>{
       for(let j=0;j<100;j++)runFrame(false)
       window.paint=true;Scene.reset();Scene.draw(flight,0,false)
     })
     await shot('settled'+m)
     await page.locator('#skillOpen').click()
     assert(await page.isVisible('#skills'))
     assert.equal(await page.isVisible('#skillChart'),m===1)
     assert.match(await page.textContent('#skillRows'),m===3?/Docking alignment.*Drift control.*Closing speed/:/Landing precision.*Touchdown speed/)
     assert.doesNotMatch(await page.textContent('#skillRows'),/NaN|Final approach not reached|No contact speed/)
     await key.press('Escape')
     assert(await page.isHidden('#skills'))
     await page.locator('#certificateOpen').click()
     await page.waitForFunction(()=>!document.getElementById('printDownload').disabled,null,{polling:100,timeout:10000})
     const summary=await page.getAttribute('#printCard','aria-label')
     assert.match(summary,[null,/Altitude Run/,/Mars Delivery/,/ISS Rendezvous/,/Moon Landing/][m])
     assert.match(summary,m===3?/Closing speed/:/Touchdown/)
     assert.doesNotMatch(summary,/Pilot rank/)
     await shot('campaign-certificate-'+m)
     await key.press('Escape')
     assert(await page.isHidden('#certificate'))
     await page.evaluate(()=>drive({},false))
     break
   }
  }
  assert.ok(completed,'Mission did not finish')
 }
 await key.press('Escape');await step();await page.locator('#startGame').click()
 assert.equal(await page.textContent('#progress'),'4 / 5 complete')
 assert.ok(await page.evaluate(()=>records.length===1&&records[0]>Flight.KARMAN))
 assert.deepEqual(errors,[])
 await shot('records')
 await page.reload()
 await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
 await step()
 await page.locator('#logHome').click()
 assert.equal(await page.locator('#missionsFlown .stat b').allTextContents().then(x=>x.filter(n=>n==='Complete').length),4)
 assert.equal(await page.locator('#bestFlights .stat').count(),1)
 await shot('saved')
 assert.deepEqual(errors,[])
 await page.close()
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{await test(browser);console.log('Offline campaign passed.')}finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,900));process.exitCode=1})
