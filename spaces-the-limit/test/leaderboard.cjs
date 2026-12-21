const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')

async function run(browser){
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:746},hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,160))})
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,280))})
  page.setDefaultTimeout(20000)
  const shot=async name=>{
    if(process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots','leaderboard-'+name+'.png')})
  }
  const ready=()=>page.waitForFunction(()=>document.body.dataset.ready==='yes')
  const tap=id=>page.locator(id).tap()
  const key=k=>page.keyboard.press(k)
  const field=async()=>{
    assert.equal(await page.locator('.lbPod:enabled').count(),3)
    assert.equal(await page.locator('#lbRows .lbRow').count(),21)
    assert.equal(await page.textContent('#lbCount'),'24 pilots')
    assert.equal(await page.textContent('.lbPod[data-slot="1"] b'),'ORBIT')
    assert.equal(await page.textContent('.lbRow:first-child b'),'SOLAR')
  }
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href+'?booth')
  await ready()
  await tap('#openBoard')
  assert.equal(await page.textContent('#lbCount'),'0 pilots')
  assert.equal(await page.locator('.lbPod:disabled').count(),3)
  await shot('empty')
  // Only seed the private, offline Chrome context. Use the real scoring path.
  await page.evaluate(async()=>{
    const {createStandings}=await import('standings')
    const scores=createStandings()
    const names=['ORBIT','NOVA-7','AURORA','SOLAR','APOLLO','STARDUST','PULSAR','DELTA-9','ORION','MAVERICK']
    const flags=['IN','JP','BR','GB','KR','US','FR','CA','AU','DE']
    const models=['04','06','05','02','03','00','01']
    for(let i=0;i<24;i++){
      const pilot={id:i===7?Scene.booth.pilot.id:'test'+i,name:names[i]||'PILOT-'+(i+1),country:flags[i]||''}
      scores.finish({mission:1,phase:'done',success:true,score:(3273220-93183*i)/10,
        x:(.318+i*.763)%2.9,vy:-2.651-i*.061,time:40-i*.29,fuel:6+i,cap:124},pilot,models[i%7],'flight'+i)
    }
  })
  await page.waitForFunction(()=>document.getElementById('lbCount').textContent==='24 pilots')
  await field()
  assert.match(await page.textContent('#lbMine'),/#8/)
  await shot('demo')
  await tap('.lbPod[data-slot="1"] b')
  assert.equal(await page.textContent('#lbName'),'ORBIT')
  assert.match(await page.textContent('#lbModel'),/Ember.*India/)
  await shot('record')
  await tap('#lbZoom')
  await shot('closeup')
  await key('ArrowRight')
  assert.match(await page.textContent('#lbModel'),/Vega.*Japan/)
  assert.equal(await page.getAttribute('#lbZoom','aria-pressed'),'false')
  for(const id of ['06','05','02','03','00','01']){
    assert.match(await page.textContent('#lbModel'),new RegExp('MOD-'+id))
    await tap('#lbZoom')
    await shot('zoom-'+id)
    await key('ArrowRight')
  }
  await key('Escape')
  assert(await page.isVisible('#lbStage'))
  await tap('#lbMine')
  assert.equal(await page.textContent('#lbName'),'DELTA-9')
  await tap('#lbBack')
  await tap('.lbRow:last-child b')
  assert.equal(await page.textContent('#lbName'),'PILOT-24')
  assert(await page.isHidden('#lbFlag'))
  await tap('#lbNext')
  assert.equal(await page.textContent('#lbName'),'ORBIT')
  await tap('#lbBack')
  assert(await page.evaluate(()=>document.getElementById('lbScroll').scrollTop>0))
  await key('Escape')
  assert(await page.isHidden('#leaderboard'))
  assert(await page.evaluate(()=>!active.size&&!countTicks&&flight.phase==='ready'&&!Scene.booth.chosen))
  await page.reload()
  await ready()
  await tap('#dailyRecord')
  await field()
  assert(await page.isHidden('#lbMine'))
  for(const [width,height] of [[390,844],[320,568],[844,390]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    await shot('board-'+width)
    await tap('.lbRow:first-child b')
    assert.match(await page.textContent('#lbModel'),/Atlas.*United Kingdom/)
    await shot('record-'+width)
    await tap('#lbBack')
    await page.evaluate(()=>document.getElementById('lbScroll').scrollTop=0)
  }
  await tap('#lbClose')
  assert.deepEqual(errors,[])
  console.log('Offline podium, live updates, 24 pilots, markings, navigation, reload and touch layouts passed.')
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await run(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
