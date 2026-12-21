// Run with node test/music.cjs. Exercise the shipped HTML with networking off.
const {chromium}=require('playwright-core')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

async function test(browser){
  const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href
  const page=await browser.newPage({offline:true,viewport:{width:1176,height:686}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
  page.setDefaultTimeout(18000)
  await page.addInitScript(()=>{
    window.contexts=0
    const Real=window.AudioContext
    window.AudioContext=class extends Real{
      constructor(){super();window.contexts++}
    }
  })
  await page.goto(url)
  await page.waitForSelector('#settingsHome')
  assert.equal(await page.evaluate(()=>contexts),0)
  await page.click('#settingsHome')
  assert.equal(await page.evaluate(()=>contexts),1)
  const music=page.locator('#musicVolume')
  await music.press('Home')
  assert.equal(await page.textContent('#musicValue'),'0%')
  await music.press('ArrowDown')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'effectsVolume')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.textContent('#effectsValue'),'99%')
  await page.keyboard.press('m')
  assert.equal(await page.textContent('#audioPref'),'Off')
  await page.keyboard.press('m')
  assert.equal(await page.textContent('#audioPref'),'On')
  await music.press('ArrowRight')
  assert.equal(await page.textContent('#musicValue'),'1%')
  if(process.env.CAPTURE)await page.screenshot({path:path.join(process.env.CAPTURE,'audio-settings.png')})
  await page.goto(url+'?booth')
  await page.waitForSelector('#boothSettings')
  if(process.env.CAPTURE)await page.screenshot({path:path.join(process.env.CAPTURE,'audio-pad.png')})
  await page.click('#boothSettings')
  assert.equal(await music.inputValue(),'1')
  assert.equal(await page.inputValue('#effectsVolume'),'99')
  await music.press('End')
  await music.press('Escape')
  assert.equal(await page.isVisible('#boothPad'),true)
  assert.equal(await page.evaluate(()=>flight.phase),'ready')
  // Render a reference and a ducked take simultaneously. The two channels
  // share identical synthesized music and differ only by speech automation.
  const result=await page.evaluate(async()=>{
    const rate=24000,ac=new OfflineAudioContext(2,rate*7,rate)
    const merger=ac.createChannelMerger(2)
    merger.connect(ac.destination)
    const parts=[0,1].map(ch=>{
      const mono=ac.createGain()
      mono.channelCount=1;mono.channelCountMode='explicit'
      mono.connect(merger,0,ch)
      return createFlightScore(ac,mono)
    })
    parts[1].speech(.7,.93)
    parts[1].speech(.97,1.5)
    parts[1].speech(4.2,4.9)
    let rendering
    const cues=['countdown','launch','space','entry','final','landing']
    for(let n=0;n<65;n++){
      for(const part of parts)part.update(n<59?cues[Math.floor(n/10)]:null)
      const step=ac.suspend((n+1)/10)
      if(!rendering)rendering=ac.startRendering()
      else await ac.resume()
      await step
    }
    await ac.resume()
    const data=await rendering
    function rms(ch,t){
      const samples=data.getChannelData(ch).subarray(Math.round(t*rate),Math.round((t+.25)*rate))
      return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length)
    }
    const joins=cues.slice(1).map((_,i)=>rms(0,i+.91))
    return {signal:rms(0,1),quiet:rms(0,6.3),joins,ratios:[1,3.55,4.5].map(t=>rms(1,t)/rms(0,t))}
  })
  assert.ok(result.signal>.002&&result.quiet<.00001,JSON.stringify(result))
  assert.ok(result.joins.every(level=>level>.002&&level<.32),JSON.stringify(result.joins))
  const [first,between,last]=result.ratios
  assert.ok(first<.46&&first>.3&&between>.94&&last<.46&&last>.3,JSON.stringify(result))
  assert.deepEqual(errors,[])
  console.log('Offline music and booth controls passed',result)
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await test(browser)}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
