// Offline end-to-end smoke test. Run after node build.mjs.
// CAPTURE=1 saves real game frames. PORTRAIT=1 uses a phone viewport.
const {chromium}=require('playwright-core')
const {mkdirSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')
const {pilot}=require('./pilot.cjs')
const {horizonPilot}=require('./horizon.test.js')
const portrait=!!process.env.PORTRAIT
const base=pathToFileURL(path.resolve(__dirname,'../index.html')).href
const out=path.resolve(__dirname,'screenshots')
async function run(browser){
  const page=await browser.newPage({offline:true,hasTouch:true,reducedMotion:'no-preference',viewport:portrait?{width:390,height:844}:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,240))})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,820))}})
  await page.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()+';window.rescue='+horizonPilot.toString()})
  async function open(suffix){
    await page.goto(base+suffix)
    await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100,timeout:12000})
    await page.evaluate(()=>{
      window.k=0;window.last=-60;window.keysHeld={}
      window.fly=(target,at=0,fall=false)=>{
        for(let i=0;i<8000;i++){
          const h=flight.horizon
          if((h?h.stage:flight.phase)===target&&(h||flight).stageTime>=at)break
          if(i===7999)throw Error('Failed to reach '+target+' from '+(h?.stage||flight.phase)+' '+flight.result)
          const cmd=h?rescue(h):choose(flight,k,last)
          if(h&&(fall||h.stage==='jump'))cmd.burn=false
          if(cmd.burn)last=k
          for(const [code,down] of Object.entries({Space:cmd.burn,KeyA:cmd.dir<0,KeyD:cmd.dir>0})){
            if(!!keysHeld[code]!==down)window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
            keysHeld[code]=down
          }
          k++
          for(let j=0;j<4;j++)tick()
        }
      }
      window.paint=()=>{
        hud(flight)
        Scene.draw(flight,1/30,launching,countTicks/secondTicks)
        return [flight.phase,flight.time.toFixed(1),flight.horizon?.stage,flight.horizon?.crew]
      }
    })
  }
  async function snap(name,draw=true){
    if(draw)console.log(name,...await page.evaluate(()=>paint()))
    if(process.env.CAPTURE){
      mkdirSync(out,{recursive:true})
      await page.screenshot({path:path.join(out,(portrait?'phone-':'')+'horizon-'+name+'.png')})
    }
    assert.deepEqual(errors.map(m=>m.slice(0,350)),[])
  }
  const ticks=n=>page.evaluate(n=>{for(let i=0;i<n;i++)tick();hud(flight)},n)
  const touch=async()=>{
    const button=await page.locator('#burn').boundingBox()
    await page.touchscreen.tap(button.x+button.width*.5,button.y+button.height*.5)
    await ticks(1)
  }
  const space=async()=>{await page.keyboard.press('Space');await ticks(1)}
  const double=async tap=>{await tap();await ticks(15);await tap()}
  // Simulate two queued inputs with unequal delivery delays. No real sleeps.
  await open('?mission=5&practice')
  const delayed=await page.evaluate(()=>{
    function tap(stamp,delivered){
      Object.defineProperty(performance,'now',{configurable:true,value:()=>delivered})
      const event=new KeyboardEvent('keydown',{code:'Space'})
      Object.defineProperty(event,'timeStamp',{value:stamp})
      window.dispatchEvent(event)
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))
    }
    try{
      const h=flight.horizon
      tap(1000,1100)
      tap(1351,1352) // 351 ms apart but handlers ran only 252 ms apart
      const slow=h.drivePhase
      tap(1701,1801) // 350 ms apart but handlers ran 449 ms apart
      return [slow,h.drivePhase]
    }finally{delete performance.now}
  })
  assert.deepEqual(delayed,['idle','purple'],'judge queued inputs by their event timestamps')
  const retries=[]
  for(const cameras of [true,false]){
    await open('?mission=5&practice&flyby')
    retries.push(await page.evaluate(enabled=>{
      Scene.cinematics=enabled
      fly('approach',.1)
      fly('lost',.5,true)
      const elapsed=flight.time,previous=flight.retries
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))
      return [flight.retries-previous,flight.time,elapsed,flight.horizon.stage]
    },cameras))
  }
  assert.deepEqual(retries[0],retries[1],'camera settings must not change the earliest retry')
  assert.equal(retries[0][0],1)
  assert.equal(retries[0][1],retries[0][2])
  assert.ok(retries[0][1]>0)
  await open('?mission=5&practice&landing')
  assert.equal(await page.evaluate(()=>flight.horizon.stage),'entry')
  await page.evaluate(()=>fly('deck'))
  await page.keyboard.press('Space')
  await page.evaluate(()=>{for(let i=0;i<16;i++)tick()})
  await page.keyboard.press('Space')
  await page.evaluate(()=>fly('escape',1.35))
  assert.ok(await page.evaluate(()=>flight.horizon.nitro>0))
  await snap('nitro')
  await page.evaluate(()=>fly('won',4))
  assert.deepEqual(await page.evaluate(()=>[flight.practice,flight.success,flight.horizon.crew,completed.includes(5)]),[true,true,true,false])
  // A held lift key, including OS auto-repeat, cannot escape the disc.
  // A retry starts at clearance with the race clock still counting.
  await open('?mission=5&practice&disc')
  assert.deepEqual(await page.evaluate(()=>[flight.practice,flight.horizon.stage,flight.horizon.crew]),[true,'plunge',true])
  await page.keyboard.down('Space')
  await ticks(390)
  await page.keyboard.down('Space')
  await ticks(515)
  await page.keyboard.up('Space')
  assert.deepEqual(await page.evaluate(()=>[flight.horizon.capture,flight.horizon.retry,flight.score]),['disc','plunge',0])
  await snap('disc-loss')
  const failedTime=await page.evaluate(()=>flight.time)
  await space()
  assert.ok(await page.evaluate(t=>flight.time>=t&&flight.horizon.stage==='plunge'&&!flight.horizon.discFired,failedTime))
  await ticks(390)
  await snap('disc-armed')
  await double(touch)
  assert.deepEqual(await page.evaluate(()=>[flight.horizon.stage,flight.horizon.discFired]),['breakout',true])
  await page.evaluate(()=>fly('breakout',1))
  await snap('disc-boost')
  await page.evaluate(()=>fly('won',4))
  assert.ok(await page.evaluate(t=>flight.success&&flight.time>t+4&&!completed.includes(5),failedTime))
  await open('?mission=5&practice&home')
  await double(touch)
  await ticks(218)
  await double(touch)
  assert.equal(await page.evaluate(()=>flight.horizon.drivePhase),'red')
  await page.evaluate(()=>fly('homeJump',1.2))
  await space()
  assert.equal(await page.evaluate(()=>flight.horizon.stage),'earthEntry')
  await page.evaluate(()=>fly('lost',.7,true))
  await snap('missed-earth')
  assert.deepEqual(await page.evaluate(()=>[flight.horizon.retry,flight.score,flight.horizon.crew]),['earthEntry',0,true])
  const earthMiss=await page.evaluate(()=>flight.time)
  await space()
  assert.ok(await page.evaluate(t=>flight.time>=t&&flight.horizon.stage==='earthEntry'&&flight.horizon.crew,earthMiss))
  await page.evaluate(()=>fly('won',4))
  assert.ok(await page.evaluate(t=>flight.success&&flight.time>t+10&&flight.horizon.homeLanded&&!completed.includes(5),earthMiss))
  await open('?mission=5&practice&landing')
  await page.evaluate(async()=>{
    const {PerspectiveCamera}=await import('three')
    const set=PerspectiveCamera.prototype.setViewOffset
    window.shifts=[]
    PerspectiveCamera.prototype.setViewOffset=function(w,h,x,y,...rest){
      if(h===1)shifts.push([x,y])
      return set.call(this,w,h,x,y,...rest)
    }
  })
  await page.evaluate(()=>fly('deck'))
  await page.evaluate(()=>fly('deck',16,true))
  await snap('urgent')
  assert.ok(await page.locator('#rescueClock.urgent').isVisible())
  const shifts=await page.evaluate(()=>{
    tick();paint()
    Scene.cinematics=false
    tick();paint()
    Scene.cinematics=true
    return window.shifts
  })
  assert.equal(shifts.length,2,'disabled cinematics must leave the camera steady')
  assert.notDeepEqual(shifts[0],shifts[1])
  assert.ok(shifts.flat().every(v=>Math.abs(v)<.007))
  await page.keyboard.press('p')
  assert.ok(await page.evaluate(()=>{hud(flight);return paused&&$('rescueClock').hidden}))
  await page.keyboard.press('p')
  await page.evaluate(()=>fly('lost',1.6,true))
  assert.equal(await page.evaluate(()=>flight.horizon.capture),'crew')
  await snap('crew-loss')
  await open('?mission=5&practice&flyby')
  await page.evaluate(()=>{fly('approach',.1);fly('lost',1.86,true)})
  assert.equal(await page.evaluate(()=>flight.horizon.capture),'mira')
  await snap('mira-loss')
  await page.evaluate(()=>fly('lost',3.98,true))
  await snap('mira-gone')
  // An older rescue ended at the ridge. Preserve that personal best,
  // without seeding the longer race or affecting another mission.
  await page.evaluate(()=>localStorage.setItem(storeKey,JSON.stringify({rescue:true,completed:[4,5],bestTimes:{4:80,5:90}})))
  await open('?mission=5&practice')
  assert.equal(await page.evaluate(()=>flight.practice),true)
  assert.deepEqual(await page.evaluate(()=>[completed,bestTimes]),[[4],{4:80}])
  const zooms=await page.evaluate(async()=>{
    const {exitView}=await import('interstellar')
    return [6.86,7.25,7.9,8.6,9].map(exitView)
  })
  assert.ok(zooms[0].near<.2&&zooms[0].near<zooms[0].far)
  for(let i=1;i<zooms.length;i++){
    assert.ok(zooms[i].near>zooms[i-1].near&&zooms[i].far>zooms[i-1].far)
  }
  assert.equal(zooms.at(-1).near,1)
  assert.equal(zooms.at(-1).far,1)
  await snap('orbit')
  assert.ok(await page.isVisible('#driveMeter'))
  const drive=()=>page.evaluate(()=>[flight.horizon.stage,flight.horizon.drivePhase])
  // This direct practice URL bypasses the launch that normally unlocks
  // audio. Exercise touch pause and resume before timing two real taps.
  await page.locator('#pause').tap()
  assert.equal(await page.evaluate(()=>paused),true)
  await page.locator('#pause').tap()
  assert.equal(await page.evaluate(()=>paused),false)
  await double(touch)
  assert.deepEqual(await drive(),['ready','purple'])
  await ticks(72)
  await snap('purple')
  const first=await page.evaluate(()=>[flight.horizon.driveMeter,flight.horizon.driveSpeed])
  await ticks(146)
  await snap('shift')
  const second=await page.evaluate(()=>[flight.horizon.driveMeter,flight.horizon.driveSpeed])
  assert.ok(second[0]<first[0]&&second[1]>first[1])
  await double(touch)
  assert.deepEqual(await drive(),['ready','red'])
  await ticks(72)
  await snap('red')
  assert.ok(await page.isVisible('#driveMeter'))
  // The shift cannot skip transit. A fresh touch after the burn can.
  await ticks(173)
  assert.equal(await page.evaluate(()=>flight.horizon.stage),'jump')
  assert.ok(await page.isHidden('#driveMeter'))
  await touch()
  assert.deepEqual(await page.evaluate(()=>[flight.horizon.stage,flight.horizon.fuel,flight.horizon.arrived,flight.horizon.nitroUsed]),['approach',100,true,false])
  assert.ok(await page.isHidden('#driveMeter'))
  await page.keyboard.press('r')
  assert.deepEqual(await page.evaluate(()=>[flight.practice,flight.horizon.stage,flight.time]),[true,'ready',0])
  // Holding thrust, even with key auto-repeat, cannot open the portal.
  await page.keyboard.down('Space')
  await ticks(10)
  await page.keyboard.down('Space')
  await ticks(60)
  await page.keyboard.up('Space')
  assert.deepEqual(await drive(),['ready','idle'])
  await page.keyboard.press('p')
  assert.equal(await page.evaluate(()=>paused),true)
  await page.keyboard.press('p')
  await double(space)
  assert.deepEqual(await drive(),['ready','purple'])
  await ticks(55)
  await double(space)
  assert.deepEqual(await drive(),['ready','miss'])
  await snap('early-shift')
  await ticks(120)
  assert.deepEqual(await drive(),['ready','idle'])
  await double(space)
  await ticks(218)
  await double(space)
  assert.deepEqual(await drive(),['ready','red'])
  await ticks(245)
  assert.equal(await page.evaluate(()=>flight.horizon.stage),'jump')
  await space()
  assert.equal(await page.evaluate(()=>flight.horizon.stage),'approach')
  await page.keyboard.press('r')
  for(const at of [1.4,2.4,3.0,3.2,3.5,3.9,4.05,4.25,4.9,5.6]){
    await page.evaluate(at=>fly('jump',at),at)
    await snap('jump'+Math.round(at*100))
    assert.deepEqual(await page.evaluate(()=>[flight.horizon.fuel,flight.horizon.crew,flight.horizon.time]),[100,false,0])
  }
  await page.evaluate(()=>fly('approach',5.9))
  await snap('belt')
  for(const [stage,at] of [['approach',14],['entry',1],['entry',3.3],['landing',1.8]]){await page.evaluate(([s,t])=>fly(s,t),[stage,at]);await snap(stage+Math.round(at*10))}
  await page.evaluate(()=>fly('lost',1.3,true))
  await snap('capture')
  await page.evaluate(()=>fly('lost',3.8,true))
  await snap('lost')
  await page.keyboard.up('Space')
  await page.keyboard.press('Space')
  assert.deepEqual(await page.evaluate(()=>[flight.practice,flight.horizon.stage,flight.time>27,flight.horizon.fuel===flight.horizon.approachFuel,flight.horizon.arrived]),[true,'entry',true,true,true])
  await page.evaluate(()=>{menu(true,'routes');previewRoute(5);Scene.title(400,'horizon')})
  await snap('picker',false)
  assert.equal(await page.locator('.route').count(),5)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.evaluate(()=>{if(rolloutStart!==null)endRollout()})
  assert.deepEqual(await page.evaluate(()=>[flight.mission,flight.phase]),[5,'ready'])
  await snap('pad')
  for(const [stage,at] of [['separation',.9],['recovered',.1],['handoff',1.85],['handoff',2.75],['ready',0],['approach',2],['entry',2],['landing',4.8],['boarding',.6],['boarding',1.69],['boarding',2.56],['boarding',3.5],['boarding',4.4],['deck',0],['escape',1.5],['escape',5],['escape',11],['plunge',0],['plunge',2],['plunge',3],['breakout',.3],['breakout',1.6],
    ['homeDrive',.6],['homeDrive',2.9],['homeJump',2.7],['homeJump',4.3],['earthEntry',1],['earthEntry',6.8],['earthLanding',1.15],['won',4]]){
    await page.evaluate(([stage,at])=>fly(stage,at),[stage,at])
    await snap(stage+Math.floor(at))
  }
  assert.deepEqual(await page.evaluate(()=>[flight.success,flight.horizon.crew,completed.includes(5),flight.time>75,bestTimes[5]===flight.score]),[true,true,true,true,true])
  assert.deepEqual(await page.evaluate(()=>{
    const saved=JSON.parse(localStorage.getItem(storeKey))
    return [saved.rescue,saved.legacyRescueBest,saved.bestTimes[4],saved.bestTimes[5]===flight.score]
  }),['earth',90,80,true])
  assert.ok(await page.evaluate(()=>flight.horizon.homeLanded&&flight.horizon.homeTouchdown<=5))
  await page.evaluate(()=>reset(1))
  await snap('reset')
  await page.evaluate(()=>fly('ascent',6.4))
  await snap('vertical-climb')
  assert.ok(await page.isHidden('#splitMeter'))
  assert.equal(await page.evaluate(()=>flight.pitch),0)
  assert.equal(await page.evaluate(()=>$('app').classList.contains('deepSpace')),false)
  assert.deepEqual(errors,[])
  console.log('Passed practice, keyboard and touch nitro, missed shift, jump, skip, pause, capture, retry, selection, booster recovery, rescue, disc breakout, return jump, Earth landing and reset')
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1250));process.exitCode=1})
