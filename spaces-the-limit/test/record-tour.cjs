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
  const file=path.resolve(__dirname,'../renders/flight-tour.mp4')
  require('node:fs').mkdirSync(path.dirname(file),{recursive:true})
  const encoder=spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','2','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','-y',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finish=once(encoder,'close')
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
    await p.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href)
    await p.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
    const count=await p.evaluate(()=>{
      const frames=[]
      for(const m of [1,2,3,4]){
        const s=Flight.make(m)
        let last=-60,action
        for(let i=0;i<11500;i++){
          if(i%4===0){
            action=choose(s,i/4,last)
            if(action.burn)last=i/4
          }
          if(s.phase==='done')s.stageTime+=Flight.DT
          else Flight.step(s,action.burn,action.dir)
          if(i%5===0){
            const t=s.stageTime,at=(phase,start,end)=>(m===1||s.body!=='earth')&&s.phase===phase&&t>=start&&t<end
            const keep=m===1 ? s.time<3.25||s.time>=6.25&&s.time<11.5||at('return',7.98,10)||at('done',0,2.8)
              : m===2 ? at('transfer',1.4,3.4)||at('approach',.4,5.44)||at('return',10.45,12)||at('done',0,2.55)
              : m===3 ? at('approach',0,2.3)||at('return',16.35,18)||at('done',0,3.5)
              : at('approach',.65,4.7)||at('approach',7,10)||at('return',12.2,14)||at('done',0,2.12)
            if(keep)frames.push({...s,action})
          }
          if(s.phase==='done'&&s.stageTime>3.5)break
        }
        if(!s.success)throw Error('Mission '+m+' '+s.result)
      }
      let current=0
      window.paint=i=>{
        if(i<0){Scene.title((i+49)*1000/24);return}
        const next=frames[i]
        if(current!==next.mission){reset(next.mission);current=next.mission}
        flight=next
        if(flight.phase==='done'&&current===1)records=[flight.score]
        const {burn,dir}=flight.action
        for(const [key,value] of [['burn',burn],['left',dir<0],['right',dir>0]])document.getElementById(key).classList.toggle('held',value)
        hud(flight)
        Scene.draw(flight,1/24,current===1)
      }
      return frames.length
    })
    for(let i=-48;i<count;i++){
      await p.evaluate(i=>paint(i),i)
      const frame=await p.screenshot({type:'jpeg',quality:93})
      if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
      if(i%96===0)console.log('Tour frame',i,'/',count)
    }
  }finally{
    encoder.stdin.end()
    await browser.close()
  }
  if((await finish)[0])throw Error('Encoding failed')
  console.log('Rendered '+file)
}
main().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1})