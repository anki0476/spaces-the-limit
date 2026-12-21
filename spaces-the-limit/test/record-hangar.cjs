// Record a silent, offline run through the interactive hangar. Requires FFmpeg.
const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),fps=24
async function record(){
  fs.mkdirSync(path.join(root,'renders'),{recursive:true})
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  let out
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},offline:true,reducedMotion:'no-preference'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,220)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
    await page.addInitScript(rate=>{
      let t=0,q=[]
      window.requestAnimationFrame=fn=>q.push(fn)
      window.nextFrame=()=>{t+=1000/rate;const f=q;q=[];for(const fn of f)fn(t)}
    },fps)
    await page.goto(pathToFileURL(path.join(root,'index.html')).href+'?hangar')
    await page.waitForFunction(()=>document.body.dataset.ready,null,{polling:100})
    await page.evaluate(async()=>{await (await import('airframes')).flagImage.decode();nextFrame()})
    out=spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-an','-c:v','libx264','-threads','2','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
      '-y',path.join(root,'renders/rocket-hangar.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const finished=once(out,'close')
    async function show(n,pause=0){
      let frame
      for(let i=0;i<n+pause;i++){
        if(i<n){
          await page.evaluate(()=>nextFrame())
          frame=await page.screenshot({type:'jpeg',quality:95})
        }
        if(!out.stdin.write(frame))await once(out.stdin,'drain')
      }
    }
    const click=s=>page.locator(s).click({timeout:9000})
    await show(15,7)
    await click('[data-model="04"]')
    await show(14,4)
    await click('#rocketName')
    for(const l of 'Aryabhata'){await page.keyboard.type(l);await show(1,1)}
    await click('#country')
    await page.fill('#flagSearch','India')
    await show(2,12)
    await page.keyboard.press('Enter')
    await show(4,6)
    await click('#zoomMark')
    await show(16,18)
    await click('#bayHome')
    await show(18,5)
    await click('#bayPrint')
    await show(30,14)
    const box=await page.locator('#bayViewport').boundingBox()
    await page.mouse.click(box.x+box.width*.46,box.y+box.height*.54)
    await show(19,12)
    await click('#toggleSplit')
    await show(28,9)
    await click('[data-model="05"]')
    await show(30,12)
    await click('[data-model="06"]')
    await show(30,9)
    await click('#baySolid')
    await show(30,10)
    await click('#baySave')
    await show(3,15)
    await click('#exitRoutes')
    await page.mouse.move(10,10)
    await show(6,26)
    out.stdin.end()
    assert.equal((await finished)[0],0)
    assert.deepEqual(errors,[])
    console.log('Created renders/rocket-hangar.mp4')
  }finally{
    if(out&&!out.stdin.writableEnded)out.stdin.end()
    await browser.close()
  }
}
record().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1})
