// Local render QA. Pass named frames to save a subset, e.g. node review.mjs wide portrait 2
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('.',import.meta.url))
const runtime=join(homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','node')
const local=createRequire(import.meta.url)
const bundled=createRequire(join(runtime,'package.json'))
let chromium
for(const req of [local,bundled]){
  try{chromium=req('playwright-core').chromium;break}catch{}
}
if(!chromium)throw Error('For review only, install playwright-core in the copied project or use an available local browser preview.')
let browser,reason
for(const channel of process.env.BROWSER_CHANNEL?[process.env.BROWSER_CHANNEL]:['chrome','msedge',undefined]){
  try{browser=await chromium.launch({headless:true,channel,args:['--enable-unsafe-swiftshader']});break}
  catch(e){reason=e}
}
if(!browser)throw reason
const limit=s=>String(s).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'module').slice(0,900)
try{
  const site=process.env.SITE||''
  const out=join(root,'renders',site)
  mkdirSync(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:1344,height:756},reducedMotion:'reduce',offline:true})
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',e=>errors.push(limit(e.stack||e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(limit(m.text()))})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Network request '+limit(r.url()))})
  await page.goto(pathToFileURL(join(root,'index.html')).href+'?clean&still&site='+site,{waitUntil:'load',timeout:60000})
  await page.waitForFunction(()=>document.body.dataset.ready||document.querySelector('#status').textContent.includes('Could not display'))
  if(!await page.getAttribute('body','data-ready'))throw Error(errors.join('\n')||await page.textContent('#status'))
  await page.waitForTimeout(250)
  const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  const initial=await page.getAttribute('#night','aria-pressed')==='true'
  const user=process.argv.slice(2),shots=user.length?user:['wide','portrait','detail',initial?'day':'night']
  const count=site?(site==='iss'?3:5):await page.evaluate(async()=> (await import('scene')).settings.views.length)
  for(const key of shots){
    if(!/^(wide|portrait|detail|night|day|[1-9])$/.test(key))throw Error('Unexpected shot '+key)
    const id=key==='detail'?Math.min(count,2):Number(key)||1
    if(id>count)throw Error('No camera '+id)
    const dark=key==='night'||key!=='day'&&initial
    if((await page.getAttribute('#night','aria-pressed')==='true')!==dark)await page.keyboard.press('n')
    await page.setViewportSize(key==='portrait'?{width:820,height:1140}:{width:1344,height:756})
    await page.keyboard.press(String(id))
    await frames()
    await page.screenshot({path:join(out,key+'.png')})
    console.log('Rendered '+key+' / '+await page.textContent('#shot'))
  }
  assert.deepEqual(errors,[])
  console.log('Offline WebGL render passed. Inspect the images in renders/.')
}finally{await browser.close()}
