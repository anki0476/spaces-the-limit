// Drive the game clock through a real equipment change, delivery and launch.
// Run with VIDEO=1 to include a 24 fps capture of the transport with game audio.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {pathToFileURL}=require('node:url'),{once}=require('node:events')
const {spawn,execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),folder=path.join(root,'renders')
const fps=24
const output=ext=>path.join(folder,'rollout.'+ext)

async function record(page){
  const rate=24000
  const seconds=await page.evaluate(()=>Scene.rollout.duration+1)
  const audio=await page.evaluate(async({rate,seconds,fps})=>{
    const context=window.offlineMix
    const resume=window.playMix
    let mix
    for(let i=0;i<Math.round(fps*seconds);i++){
      const t=i/fps
      Sound.haul(t<Scene.rollout.duration?t:null)
      const next=context.suspend(t+1/fps)
      if(!i)mix=context.startRendering()
      else await resume()
      await next
    }
    await resume()
    const samples=(await mix).getChannelData(0).subarray(0,seconds*rate)
    if(!samples.some(x=>x>.01)||samples.some(x=>Math.abs(x)>=1))throw Error('Invalid sound mix')
    const data=Int16Array.from(samples,x=>Math.round(x*32767))
    const reader=new FileReader()
    return new Promise(resolve=>{reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob([data]))})
  },{rate,seconds,fps})
  execFileSync('ffmpeg',['-loglevel','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-y',output('wav')],{input:Buffer.from(audio,'base64'),windowsHide:true})
  const enc=spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-i',output('wav'),'-c:v','libx264','-threads','2','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart','-y',output('mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const done=once(enc,'close')
  try{
    // The completed offline audio context can't play the same stream twice.
    await page.evaluate(()=>{Sound.haul=()=>{}})
    for(let i=0;i<Math.round(fps*seconds);i++){
      await page.evaluate(ms=>frame(ms),1000+i*1000/fps)
      const img=await page.screenshot({type:'jpeg',quality:95})
      if(!enc.stdin.write(img))await once(enc.stdin,'drain')
    }
  }finally{enc.stdin.end()}
  assert.equal((await done)[0],0)
}

async function test(browser){
  fs.mkdirSync(folder,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'no-preference',offline:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message.slice(0,180)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.addInitScript(video=>{
    window.requestAnimationFrame=()=>0
    if(video){
      const context=new OfflineAudioContext(1,14*24000,24000)
      window.offlineMix=context
      window.playMix=context.resume.bind(context)
      context.resume=async()=>{}
      window.AudioContext=function(){return context}
    }
  },!!process.env.VIDEO)
  await page.goto(pathToFileURL(path.join(root,'index.html')).href)
  await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
  const draw=ms=>page.evaluate(t=>frame(t),ms)
  const shot=tag=>page.screenshot({path:path.join(folder,'rollout-'+tag+'.png')})
  const key=k=>page.keyboard.press(k)
  await draw(1)
  await page.locator('#garageHome').click()
  await page.locator('[data-model="04"]').click()
  await page.fill('#rocketName','Astra')
  await page.locator('#country').click()
  await page.fill('#flagSearch','India')
  await key('Enter')
  await page.locator('#baySave').click()
  await draw(200)
  await page.evaluate(async()=>{
    const T=await import('three'),{flagImage,profile}=await import('airframes')
    await flagImage.decode()
    const before=T.Scene.prototype.onBeforeRender
    T.Scene.prototype.onBeforeRender=function(...args){
      const body=this.getObjectByName('Flight booster')
      if(body){
        const vehicle=body.parent
        window.flightBody??=vehicle
        const markings=vehicle.getObjectByName('Vehicle markings')
        window.poseCheck={
          same:flightBody===vehicle,
          actual:JSON.stringify(vehicle.userData.engines)===JSON.stringify(profile('04').engines),
          visible:markings.visible&&markings.children[0].material.map.image.width>0,
          pos:vehicle.position.toArray(),
          truck:this.getObjectByName('Pad transporter')?.visible===true
        }
      }
      return before.apply(this,args)
    }
  })
  await page.locator('[data-mission="2"]').click()
  assert.equal(await page.textContent('#rolloutName'),'Astra')
  assert.ok(await page.isVisible('#skipRollout')&&await page.isHidden('#burn'))
  const ready=async mission=>assert.deepEqual(await page.evaluate(()=>[flight.mission,flight.phase,flight.fuel===flight.cap,flight.time,countTicks,down('burn')]),[mission,'ready',true,0,0,false])
  if(process.env.VIDEO)await record(page)
  else{
    await key('w');await key('p');await key('r')
    let lastX=-10
    for(const [s,tag] of [[0,'cab'],[2.99,'road'],[4.86,'hull'],[5.81,'approach'],[7.7,'carrier'],[9.97,'pad']]){
      await draw(1000+s*1000)
      await ready(2)
      const v=await page.evaluate(()=>window.poseCheck)
      assert.ok(v.truck&&v.same&&v.actual&&v.visible)
      assert.ok(v.pos[0]>=lastX&&Math.abs(v.pos[0]+v.pos[2])<1e-6)
      lastX=v.pos[0]
      if(!s)assert.ok(lastX< -8)
      if(s>9.5)assert.ok(v.pos[0]===0&&v.pos[1]===1.025)
      await shot(tag)
    }
    await draw(11500)
  }
  await ready(2)
  assert.ok(await page.isHidden('#rollout')&&await page.isVisible('#burn'))
  assert.ok(await page.evaluate(()=>poseCheck.same&&poseCheck.actual&&poseCheck.visible&&!poseCheck.truck))
  if(!process.env.VIDEO){
    await key('r')
    assert.ok(await page.isHidden('#rollout'))
    await key('Escape')
    await key('n')
    await page.setViewportSize({width:390,height:844})
    await page.evaluate(()=>Scene.resize())
    await key('4')
    await draw(12000);await shot('phone')
    await draw(14800);await shot('night')
    await page.keyboard.down('Space')
    await draw(14900)
    await ready(4)
    assert.ok(await page.isHidden('#rollout')&&await page.isVisible('#burn'))
    await page.keyboard.up('Space')
    await page.keyboard.down('Space')
    await draw(15000)
    assert.ok(await page.evaluate(()=>countTicks>0))
    await page.keyboard.up('Space')
    for(const skip of ['Enter','Escape','touch']){
      await key('Escape');await key('3')
      await draw(16000);await draw(23400)
      if(skip==='touch')await page.locator('#skipRollout').tap()
      else await key(skip)
      await draw(23500)
      await ready(3)
      assert.ok(await page.isHidden('#rollout')&&await page.evaluate(()=>!poseCheck.truck&&poseCheck.pos[1]===1.025))
    }
  }
  assert.deepEqual(errors,[])
  console.log(process.env.VIDEO?'Recorded rollout.':'Passed delivery, flight model identity, full fuel, frozen timer, night, portrait, skip controls and launch.')
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{await test(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,640));process.exitCode=1})
