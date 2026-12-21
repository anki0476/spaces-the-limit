// Record the game's Web Audio mix with the actual pilot, HUD and launch clock.
// Set VIDEO=1 for synchronized highlights or add LANDING=1 for the full
// Altitude Run touchdown sequence. LAUNCH=1 selects the countdown, tower
// pass and stage separation on the Moon flight. RETURN=1 selects the
// reentry, ground tracking and pad-to-orbit flight. Requires FFmpeg.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const {pilot}=require('./pilot.cjs')
const rate=24000,fps=30
const folder=path.resolve(__dirname,'../renders')
const landing=process.env.LANDING==='1'
const launch=!landing&&process.env.LAUNCH==='1'
const returning=!landing&&!launch&&process.env.RETURN==='1'
const file=name=>path.join(folder,(landing?'touchdown.':launch?'launch-separation.':returning?'return-to-orbit.':'control.')+name)
async function record(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  fs.mkdirSync(folder,{recursive:true})
  const p=await browser.newPage({viewport:landing||launch||returning?{width:960,height:540}:{width:1280,height:720},offline:true,reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
  await p.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
  if(landing||returning)await p.addInitScript(()=>localStorage.setItem('rb.hangar.v1',JSON.stringify({id:'04',country:'IN',name:'AURORA'})))
  await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission='+(landing?1:4))
  await p.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
  // End a celebration before the second mic comes in. Check the rendered
  // audio, including the time at which a stale sign-off would have played.
  const cancelled=await p.evaluate(async()=>{
    const ac=new OfflineAudioContext(1,8*24000,24000)
    const bus=ac.createGain(),fx=ac.createGain()
    bus.connect(ac.destination)
    const pending=[],decode=ac.decodeAudioData.bind(ac)
    ac.decodeAudioData=bytes=>{
      const work=decode(bytes)
      pending.push(work)
      return work
    }
    const mixer=createRadioMixer(ac,bus,fx,ac.createBuffer(1,24000,24000),radioBank)
    await Promise.all(pending)
    mixer.play('success1',4)
    await Promise.resolve()
    const stop=ac.suspend(.41)
    const rendered=ac.startRendering()
    await stop
    mixer.stop()
    await ac.resume()
    const samples=(await rendered).getChannelData(0)
    return samples.subarray(0,9600).some(n=>Math.abs(n)>.01)&&
      samples.subarray(14400).every(n=>Math.abs(n)<.00001)
  })
  assert.ok(cancelled,'Stopping a celebration must silence both speakers and the crowd')
  const result=await p.evaluate(async({rate,fps,landing})=>{
    const length=landing?49:96
    const context=new OfflineAudioContext(1,length*rate,rate)
    const decoding=[]
    const decode=context.decodeAudioData.bind(context)
    context.decodeAudioData=bytes=>{
      const data=decode(bytes)
      decoding.push(data)
      return data
    }
    const resume=context.resume.bind(context)
    // The test advances the offline audio clock, instead of user gestures.
    context.resume=async()=>{}
    window.AudioContext=function(){return context}
    Sound.start()
    await Promise.all(decoding)
    const savedDraw=Scene.draw
    Scene.draw=()=>{}
    let last=-500
    const play=[],claps=[],frames=[]
    const original=context.createBufferSource.bind(context)
    context.createBufferSource=()=>{
      const node=original(),start=node.start.bind(node)
      node.start=(t,offset,length)=>{
        if(length){
          const voice=Object.entries(radioBank.clips).find(([,c])=>Math.abs(c[0]+.045-offset)<.001)
          if(voice)play.push(voice[0]+'@'+t.toFixed(2))
          else{
            const [id]=Object.entries(radioBank.applause.clips).find(([,c])=>c[0]===offset&&c[1]===length)
            claps.push(id+'@'+t.toFixed(2))
          }
        }
        start(t,offset,length)
      }
      return node
    }
    frame(1)
    let rendered
    const buttons=[['burn','Space'],['left','KeyA'],['right','KeyD']]
    for(let i=0;i<(length-1)*fps;i++){
      const a=choose(flight,i,last)
      if(a.burn)last=i
      // Let pitch and one gate drift briefly to exercise live corrections.
      if(!landing&&flight.phase==='ascent'&&flight.time>6&&flight.time<7.88)a.dir=0
      if(flight.phase==='transfer'&&flight.stageTime>4.051&&flight.stageTime<4.78)a.dir=0
      for(const [id,key] of buttons){
        const value=id==='burn'?a.burn:id==='left'?a.dir<0:a.dir>0
        if(value!==down(id)){if(value)press(key,id);else release(key)}
      }
      frame(1+(i+1)*1000/fps)
      frames.push([{...flight},countTicks,launching,a])
      const next=context.suspend((i+1)/fps)
      if(i===0)rendered=context.startRendering()
      else await resume()
      await next
    }
    await resume()
    const mix=(await rendered).getChannelData(0)
    const data=Int16Array.from(mix,n=>Math.round(Math.min(1,Math.max(-1,n))*32767))
    const reader=new FileReader()
    const bytes=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob([data]))})
    const success=flight.success
    radioOn=false
    Sound.tone=()=>{}
    Scene.draw=savedDraw
    Scene.reset()
    window.paintFrame=i=>{
      const [s,count,initial,cmd]=frames[i]
      flight=s;countTicks=count
      for(const [id] of buttons)document.getElementById(id).classList.toggle('held',id==='burn'?cmd.burn:id==='left'?cmd.dir<0:cmd.dir>0)
      hud(s);Scene.draw(s,1/fps,initial,count/secondTicks)
    }
    return {success,play,claps,bytes}
  },{rate,fps,landing})
  console.log(result.play.join(' '))
  console.log('Applause',result.claps.join(' '))
  assert.deepEqual(result.claps.map(x=>x.split('@')[0]),landing?['liftoff','jets','burning','success']:['liftoff','sep','jets','burning','recovered','success'])
  assert.ok(result.success)
  assert.deepEqual(errors,[])
  assert.deepEqual(result.play.slice(0,4).map(call=>Math.round(Number(call.split('@')[1]))),[0,1,2,3])
  const mission=landing?['success1','signoff1']:['pitchRight','steady','sep','recovered','release','brake','arrival4','success4','signoff4']
  for(const name of ['three','two','one','liftoff','jets','burning',...mission]){
    assert.ok(result.play.some(key=>key.startsWith(name+'@')),'Missing '+name)
  }
  const raw=Buffer.from(result.bytes,'base64'),chunk=2*rate/fps
  const peak=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)
  assert.ok(new Int16Array(peak).every(x=>Math.abs(x)<32767),'Audio clipped')
  const contact=Number(result.play.find(x=>x.startsWith('success')).split('@')[1])
  const edits=landing?[[contact-1.55,contact+7.65]]:launch?[[0,7],[18.38,23.27]]:returning?[[26.6,48.42]]:
    [[0,13.8],[18.85,22.75],[26.32,33.1],[34.92,47.94],[50.3,57.67],[59.15,64.88],[contact-.9,contact+8.4]]
  const indices=edits.flatMap(([a,b])=>Array.from({length:Math.round((b-a)*fps)},(_,j)=>Math.round(a*fps)+j))
  assert.ok(indices.at(-1)<raw.length/chunk)
  const track=Buffer.concat(indices.map(i=>raw.subarray(i*chunk,(i+1)*chunk)))
  assert.ok(track.some(n=>n!==0))
  execFileSync('ffmpeg',['-loglevel','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-y',file('wav')],{input:track,windowsHide:true})
  if(!process.env.VIDEO)return
  const encoder=spawn('ffmpeg',['-v','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-i',file('wav'),'-c:v','libx264','-threads','2','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-b:a','80k','-movflags','+faststart','-y',file('mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finish=once(encoder,'close')
  try{
   for(const [i,index] of indices.entries()){
    await p.evaluate(n=>paintFrame(n),index)
    const image=await p.screenshot({type:'jpeg',quality:93})
    if(!encoder.stdin.write(image))await once(encoder.stdin,'drain')
    if(i%240===0)console.log(i,'/',indices.length)
   }
  }finally{encoder.stdin.end()}
  assert.equal((await finish)[0],0)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
record().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1})
