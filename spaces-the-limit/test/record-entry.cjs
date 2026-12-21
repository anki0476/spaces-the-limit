// Optional silent preview using the actual offline game and the test pilot.
// Requires Chrome, playwright-core and FFmpeg on PATH.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {pilot}=require('./pilot.cjs')

async function main(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const file=path.resolve(__dirname,'../renders/planetary-entry.mp4')
  const encoder=spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','2','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','-y',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finish=once(encoder,'close')
  try{
    const p=await browser.newPage({viewport:{width:960,height:540},offline:true})
    await p.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission=2')
    await p.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
    for(const m of [2,4]){
      const count=await p.evaluate(m=>{
        reset(m)
        const s=Flight.checkpoint(Flight.make(m))
        const frames=[]
        let last=-60,action,start
        for(let i=0;i<6000;i++){
          if(i%4===0){
            action=choose(s,i/4,last)
            if(action.burn)last=i/4
          }
          Flight.step(s,action.burn,action.dir)
          if(i%5===0){
            if(start===undefined&&s.phase==='approach')start=frames.length-30
            frames.push({...s,action})
          }
          if(s.phase==='return'&&s.stageTime>1.45)break
        }
        if(!(start>0))throw Error('No approach')
        window.paint=i=>{
          flight=frames[start+i]
          const {burn,dir}=flight.action
          for(const [key,value] of [['burn',burn],['left',dir<0],['right',dir>0]])document.getElementById(key).classList.toggle('held',value)
          hud(flight)
          Scene.draw(flight,1/24,false)
        }
        return frames.length-start
      },m)
      for(let i=0;i<count;i++){
        await p.evaluate(i=>paint(i),i)
        const frame=await p.screenshot({type:'jpeg',quality:93})
        if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
        if(i%96===0)console.log('Mission',m,'frame',i,'/',count)
      }
    }
  }finally{
    encoder.stdin.end()
    await browser.close()
  }
  if((await finish)[0])throw Error('Encoding failed')
  console.log('Rendered '+file)
}
main().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1})