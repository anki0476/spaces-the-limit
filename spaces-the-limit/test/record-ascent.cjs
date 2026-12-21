// Optional silent preview using the actual offline game and the test pilot.
// Requires Chrome, playwright-core and FFmpeg on PATH.
// REENTRY=1 records only the Earth return. SOLO=1 uses Altitude Run.
// Set WIDTH=960 for a faster 960×540 preview.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {pilot}=require('./pilot.cjs')

async function main(){
  const solo=process.env.SOLO==='1'
  const reentry=process.env.REENTRY==='1'
  const width=Number(process.env.WIDTH||1280)
  if(!Number.isInteger(width)||width<32||width%32)throw Error('WIDTH must be a positive multiple of 32 for 16:9 video')
  const name=reentry?(solo?'solo-reentry':'reentry'):(solo?'altitude-run':'earth-ascent')
  const file=path.resolve(__dirname,'../renders',name+'.mp4')
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const encoder=spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','2','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','-y',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finish=once(encoder,'close')
  try{
    const p=await browser.newPage({viewport:{width,height:width*9/16},offline:true})
    await p.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href)
    await p.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
    const count=await p.evaluate(({m,reentry})=>{
      const s=Flight.make(m)
      const frames=[]
      const end=m===1?'done':reentry?'recovered':'coast'
      let last=-60,action
      for(let i=0;i<6000;i++){
        if(i%4===0){
          // Stay with the landed booster until the clip ends.
          action=s.phase==='recovered'?{burn:false,dir:0}:choose(s,i/4,last)
          if(action.burn)last=i/4
        }
        if(s.phase==='done')s.stageTime+=Flight.DT
        else Flight.step(s,action.burn,action.dir)
        if(i%5===0&&(!reentry||frames.length||s.phase==='entry'&&s.h<=105000)){
          frames.push({...s,action})
        }
        if(s.phase===end&&s.stageTime>(reentry?.7:1.55))break
      }
      if(m===1&&!s.success)throw Error('No safe landing')
      if(m!==1&&!s.separated)throw Error('No separation')
      if(reentry&&(!frames.length||s.phase!==end))throw Error('Incomplete Earth return')
      window.paint=i=>{
        if(i<0){Scene.title((i+49)*1000/24);return}
        if(i===0){reset(m);if(m===1)records=[s.score]}
        flight=frames[i]
        const {burn,dir}=flight.action
        for(const [key,value] of [['burn',burn],['left',dir<0],['right',dir>0]])document.getElementById(key).classList.toggle('held',value)
        hud(flight)
        Scene.draw(flight,1/24,true)
      }
      return frames.length
    },{m:solo?1:2,reentry})
    for(let i=reentry?0:-48;i<count;i++){
      await p.evaluate(i=>paint(i),i)
      const frame=await p.screenshot({type:'jpeg',quality:93})
      if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
      if(i%96===0)console.log(name,'frame',i,'/',count)
    }
  }finally{
    encoder.stdin.end()
    await browser.close()
  }
  if((await finish)[0])throw Error('Encoding failed')
  console.log('Rendered '+file)
}
main().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1})
