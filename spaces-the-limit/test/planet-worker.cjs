// Exercise the exact embedded module without loading the rest of the game.
const {chromium}=require('playwright-core')
const {readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

async function main(){
  const file=path.resolve(__dirname,'../index.html')
  const modules=JSON.parse(readFileSync(file,'utf8').match(/<script type="importmap">(.*?)<\/script>/)[1])
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage({offline:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    // Stop before viewer startup and retain the file origin and import map.
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
    await page.goto(pathToFileURL(file).href+'?spectator')
    const results=await page.evaluate(async url=>{
      const {generateAtlas,atlasWorker}=await import(url)
      const worker=atlasWorker(),sizes={}
      try{
        for(const body of ['earth','mars','moon']){
          const actual=await new Promise((resolve,reject)=>{
            worker.onmessage=e=>resolve(e.data)
            worker.onerror=e=>reject(Error(e.message||'Worker failed'))
            worker.postMessage(body)
          })
          const expected=generateAtlas(body)
          let count=0
          for(const key of ['color','height','cloud']){
            if(!expected[key]&&!actual[key])continue
            const a=new Uint8Array(actual[key].buffer),b=new Uint8Array(expected[key].buffer)
            if(a.length!==b.length||!a.every((v,i)=>b[i]===v))throw Error(body+' '+key+' differs')
            count+=a.length
          }
          sizes[body]=count
        }
      }finally{worker.terminate()}
      // The restricted-browser path must still build all three worlds.
      const {preloadPlanets}=await import('planets')
      window.Worker=class{constructor(){throw Error('No workers')}}
      let fallback=0
      await preloadPlanets(fn=>{fallback++;fn()})
      return {sizes,fallback}
    },modules.imports['planet-maps'])
    assert.equal(results.fallback,3)
    assert.deepEqual(errors,[])
    console.log('Identical offline terrain bytes and fallback',results)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
