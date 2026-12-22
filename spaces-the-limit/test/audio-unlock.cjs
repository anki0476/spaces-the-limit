// Measure synchronous work before the browser takes over audio decoding.
const {chromium}=require('playwright-core')
const {readFileSync}=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

async function main(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage({offline:true})
    const read=file=>readFileSync(path.resolve(__dirname,'..',file),'utf8')
    const bank=JSON.parse(read('index.html').match(/window\.radioBank=(.*?)<\/script>/)[1])
    await page.addScriptTag({content:read('radio.js')})
    const result=await page.evaluate(bank=>{
      const audio=[bank.audio,bank.applause.audio]
      const original=()=>audio.map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
      const revised=()=>{
        const bytes=[]
        const context={decodeAudioData(data){bytes.push(new Uint8Array(data));return Promise.resolve(null)}}
        createRadioMixer(context,null,null,null,bank)
        return bytes
      }
      const expected=original()
      function measure(fn){
        const values=[]
        for(let pass=0;pass<6;pass++){
          const start=performance.now(),actual=fn()
          if(pass)values.push(performance.now()-start)
          if(actual.length!==2||actual.some((a,i)=>a.length!==expected[i].length||!a.every((v,j)=>v===expected[i][j])))
            throw Error('Audio bytes changed')
        }
        return +values.sort((a,b)=>a-b)[2].toFixed(2)
      }
      const before=measure(original),after=measure(revised)
      Uint8Array.fromBase64=undefined
      return {before,after,fallback:measure(revised),bytes:expected.map(a=>a.length)}
    },bank)
    assert.ok(result.bytes.every(n=>n>0))
    console.log('Identical audio banks, median ms over five passes',result)
    // Schedule both physical input events without waiting for the first
    // handler to finish opening the audio device on a cold practice start.
    const touch=await browser.newPage({offline:true,hasTouch:true})
    await touch.addInitScript(()=>{
      window.requestAnimationFrame=()=>0
      window.stamps=[]
      window.addEventListener('pointerdown',e=>stamps.push(e.timeStamp),true)
    })
    await touch.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission=5&practice')
    await touch.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
    await touch.evaluate(()=>{hud(flight);Scene.draw(flight,1/30,launching,countTicks/secondTicks)})
    const rect=await touch.locator('#burn').boundingBox()
    const tap=()=>touch.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2)
    await Promise.all([tap(),new Promise(resolve=>setTimeout(resolve,140)).then(tap)])
    const [gap,phase]=await touch.evaluate(()=>[stamps[1]-stamps[0],flight.horizon.drivePhase])
    assert.ok(gap>0&&gap<=350,'Actual tap interval '+gap+' ms')
    assert.equal(phase,'purple')
    console.log('First touch pair',gap.toFixed(1),'ms',phase)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
