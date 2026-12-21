// After node test/device-benchmark.mjs, run node test/device-benchmark-check.cjs [runs].
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {createHash}=require('node:crypto')
const {pathToFileURL}=require('node:url')
const path=require('node:path')

async function main(){
  const runs=Number(process.argv[2]??1)
  assert(Number.isSafeInteger(runs)&&runs>0,'Expected a positive run count')
  const root=path.resolve(__dirname,'..')
  const build=createHash('sha256').update(readFileSync(path.join(root,'index.html'))).digest('hex').slice(0,12)
  const channel=process.env.BOOTH_BROWSER||'chrome'
  const browser=await chromium.launch({channel,headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},offline:true,acceptDownloads:true})
    const errors=[],network=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))})
    page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url().slice(0,200))})
    await page.goto(pathToFileURL(path.join(root,'renders/device-benchmark.html')).href)
    const run=page.locator('#runBench'),results=page.locator('#benchResults')
    await run.click()
    await page.setViewportSize({width:844,height:390})
    await page.waitForFunction(()=>document.querySelector('#benchNote').textContent.includes('resized'))
    for(let i=1;i<=runs;i++){
      await run.click()
      await results.waitFor({timeout:90000})
      const download=page.waitForEvent('download')
      await page.locator('#saveBench').click()
      const data=JSON.parse(readFileSync(await (await download).path(),'utf8'))
      assert.equal(data.build,build,'Regenerate the benchmark from the current index.html')
      assert.deepEqual(data.viewport,[844,390])
      assert.deepEqual(data.scenes.map(s=>s.scene),['Launch','Separation','Clouds','Landing'])
      for(const s of data.scenes){
        assert(Number.isInteger(s.frames)&&s.frames>0&&s.elapsedMs>=3000)
        assert(s.fps>0&&Math.abs(s.fps-s.frames*1000/s.elapsedMs)<.06)
        assert(s.p50Ms>0&&s.p95Ms>=s.p50Ms)
        assert(s.maxMs>=s.p95Ms&&s.over50Ms>=0&&s.over50Ms<=s.frames)
      }
      console.log(JSON.stringify({channel,browser:browser.version(),run:i,...data}))
    }
    await run.click()
    await run.click()
    assert(await results.isHidden())
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
