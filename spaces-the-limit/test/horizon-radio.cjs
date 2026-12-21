// Render actual lines through the offline game mixer. Set CAPTURE=1 for a WAV.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const fs=require('node:fs')
async function check(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({offline:true})
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
    await page.goto(pathToFileURL(resolve(__dirname,'../index.html')).href+'?mission=5&practice')
    await page.waitForFunction(()=>typeof createRadioMixer==='function',null,{polling:100})
    const samples=await page.evaluate(async()=>{
      const rate=24000
      async function line(id,loss,cancel=false){
        const ac=new OfflineAudioContext(1,2*rate,rate),bank=window.radioBank
        const bus=ac.createGain(),fx=ac.createGain()
        bus.gain.value=.42
        bus.connect(ac.destination)
        const jobs=[],decode=ac.decodeAudioData.bind(ac)
        ac.decodeAudioData=bytes=>{const job=decode(bytes);jobs.push(job);return job}
        const noise=ac.createBuffer(1,rate,rate)
        const hiss=noise.getChannelData(0)
        for(let i=0;i<rate;i++)hiss[i]=Math.random()*2-1
        const mixer=createRadioMixer(ac,bus,fx,noise,bank)
        await Promise.all(jobs)
        mixer.play(id,id==='brake'?3:2,loss)
        await Promise.resolve()
        const stop=cancel&&ac.suspend(.31)
        const render=ac.startRendering()
        if(stop){await stop;mixer.stop();await ac.resume()}
        return Array.from((await render).getChannelData(0))
      }
      return Promise.all([line('coast',0),line('coast',1),line('left',.85),line('brake',1),line('thrust',.7),line('coast',1,true)])
    })
    const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length)
    const peak=a=>a.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
    for(const a of samples)assert.ok(peak(a)<1&&rms(a)>.005)
    assert.ok(rms(samples[1].map((v,i)=>v-samples[0][i]))>.01)
    assert.ok(peak(samples.pop().slice(12000))<1e-5)
    console.log('Vesper transmissions audible, distinct, cancellable. RMS and peak',samples.map(a=>[rms(a).toFixed(3),peak(a).toFixed(3)]))
    if(process.env.CAPTURE){
      const all=samples.flatMap((a,i)=>a.slice(0,i<2?44000:29500))
      const wav=Buffer.alloc(44+2*all.length)
      wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
      wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
      wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28)
      wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
      all.forEach((v,i)=>wav.writeInt16LE(Math.round(v*32767),44+i*2))
      fs.mkdirSync(resolve(__dirname,'../renders'),{recursive:true})
      fs.writeFileSync(resolve(__dirname,'../renders/vesper-radio.wav'),wav)
    }
  }finally{await browser.close()}
}
check().catch(e=>{console.error(String(e.stack).slice(0,450));process.exitCode=1})
