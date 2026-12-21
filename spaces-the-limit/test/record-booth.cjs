// Short silent highlights from the real player and spectator pages, with
// accelerated simulation between frames. No preset scores or pilot records.
const {withPair}=require('./booth-pair.cjs')
const path=require('node:path'),fs=require('node:fs')
const {spawn}=require('node:child_process'),{once}=require('node:events')
const assert=require('node:assert/strict')
withPair(async({player,screen,wait,equip,advance,next,rows})=>{
  const out=path.join(__dirname,'..','renders','booth-handoff.mp4')
  fs.mkdirSync(path.dirname(out),{recursive:true})
  const encoder=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-f','image2pipe','-framerate','10',
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','2','-crf','17','-preset','veryfast',
    '-r','30','-pix_fmt','yuv420p','-movflags','+faststart','-y',out],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finish=once(encoder,'close')
  async function capture(page,repeats=1){
    const frame=await page.screenshot({type:'jpeg',quality:94})
    for(let n=0;n<repeats;n++)if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
  }
  async function boothShot(count){
    await player.evaluate(()=>{window.paint=true;frameStep();window.paint=false})
    await capture(player,count)
  }
  try{
    for(const [name,flag,model,burn] of [['NOVA','JP','06',9.6],['ORBIT','IN','04',10.3]]){
      await equip(name,flag,model)
      await boothShot(13)
      await advance(94,burn)
      await wait('phase','Liftoff')
      for(let i=0;i<12;i++){
        await advance(4,burn)
        await boothShot(1)
      }
      let result
      for(let i=0;i<85;i++){
        result=await advance(16,burn)
        if(result.phase==='done')break
        await capture(screen)
      }
      assert(result.success)
      await wait('callout','Rank #1')
      assert.equal((await rows())[0].name,name)
      await capture(screen,20)
      await boothShot(16)
      if(name==='NOVA')await next()
      else{
        await player.evaluate(()=>frameStep(17600))
        await boothShot(6)
        await player.evaluate(()=>frameStep(1100))
        await boothShot(6)
        await player.evaluate(()=>frameStep(1400))
      }
      await boothShot(12)
      assert(await player.evaluate(()=>!Scene.booth.chosen&&flight.phase==='ready'))
      console.log(name,result.score)
    }
    await wait('phase','On the pad')
    await capture(screen,16)
  }finally{
    encoder.stdin.end()
    assert.equal((await finish)[0],0)
  }
  console.log('Saved',out)
}).catch(e=>{console.error(e);process.exitCode=1})
