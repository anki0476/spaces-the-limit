const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const path=require('node:path'),{pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'..')
async function run(browser){
 require('node:fs').mkdirSync(path.join(root,'renders'),{recursive:true})
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce',hasTouch:true,offline:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message.slice(0,180));console.error(e.message.slice(0,180))})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(pathToFileURL(path.join(root,'index.html')).href)
 await page.waitForFunction(()=>window.Scene&&typeof frame==='function'&&typeof flight!=='undefined',null,{polling:100})
 let ms=0
 const update=async()=>page.evaluate(t=>frame(t),ms+=100)
 const shot=async tag=>{await update();await page.screenshot({path:path.join(root,'renders/choose-'+tag+'.png')})}
 const pick=i=>page.locator('[data-mission="'+i+'"]')
 const key=k=>page.keyboard.press(k)
 const resize=async(width,height)=>{await page.setViewportSize({width,height});await page.evaluate(()=>Scene.resize())}
 await update()
 await page.locator('#startGame').click()
 await page.evaluate(async()=>{
   const T=await import('three')
   const before=T.Scene.prototype.onBeforeRender
   T.Scene.prototype.onBeforeRender=function(...args){
     window.visibleModels=[]
     this.traverseVisible(o=>{if(/ globe$|^International Space Station$/.test(o.name))visibleModels.push(o.name)})
     return before.apply(this,args)
   }
 })
 const check=async i=>{
   const names=['','earth globe','mars globe','International Space Station','moon globe']
   const current=await page.evaluate(()=>[...window.visibleModels])
   assert.ok(current.includes(names[i]),current)
   if(i!==3)assert.deepEqual(current,[names[i]])
   assert.equal(await page.getAttribute('#routes .route.active','data-mission'),String(i))
 }
 for(let i=1;i<=4;i++){
   await pick(i).hover()
   await shot('wide-'+i)
   await check(i)
 }
 await page.mouse.move(6,6)
 await key('ArrowLeft');await update();await check(3)
 await pick(2).focus();await update();await check(2)
 await page.locator('#garageOpen').click();await update()
 await page.locator('#bayBack').click();await update();await check(2)
 await resize(390,844);await shot('phone-2')
 await pick(3).tap({position:{x:26,y:26}})
 await shot('phone-3');await check(3)
 await resize(844,390);await shot('landscape')
 await resize(1024,768);await shot('tablet')
 await resize(320,568);await shot('small')
 assert.ok(await page.evaluate(()=>document.querySelector('#routes').getBoundingClientRect().bottom<=innerHeight+1),'Cards should fit on a small screen')
 await resize(1366,768);await shot('large')
 await resize(1280,720);await key('ArrowRight');await update();await check(4)
 await key('Enter');await shot('pad')
 assert.ok(await page.isHidden('#rollout')&&await page.isVisible('#burn'),'Reduced motion should go straight to the pad')
 assert.deepEqual(await page.evaluate(()=>[selecting,flight.mission,flight.phase]),[false,4,'ready'])
 await key('Escape');await shot('back')
 await page.locator('#startGame').click();await update();await check(4)
 await pick(1).click();await update()
 assert.deepEqual(await page.evaluate(()=>[selecting,flight.mission,flight.phase]),[false,1,'ready'])
 await key('Escape');await page.locator('#startGame').click();await resize(390,844);await update()
 await pick(2).tap();await update();await check(2)
 await pick(2).tap();await update()
 assert.deepEqual(await page.evaluate(()=>[selecting,flight.mission]),[false,2])
 await key('Escape');await page.locator('#startGame').click();await update()
 await pick(3).locator('.pick').tap();await update()
 assert.deepEqual(await page.evaluate(()=>[selecting,flight.mission]),[false,3])
 assert.deepEqual(errors,[])
 console.log('Verified all four destination backgrounds, focus, arrows, touch, hangar, resizing and flight start.')
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,620));process.exitCode=1})
