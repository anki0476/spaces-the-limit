// Check the actual 3D result shots in the offline game. CAPTURE=1 saves JPEG stills.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {pilot}=require('./pilot.cjs')
const path=require('node:path'),assert=require('node:assert/strict')
const {mkdirSync}=require('node:fs')

async function run(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const portrait=!!process.env.PORTRAIT,errors=[]
    const page=await browser.newPage({viewport:portrait?{width:390,height:844}:{width:1024,height:576},offline:true,reducedMotion:'no-preference'})
    page.on('pageerror',e=>errors.push(e.message.slice(0,240)))
    await page.addInitScript(blank=>{
      window.requestAnimationFrame=()=>0
      if(!blank)localStorage.setItem('rb.hangar.v1',JSON.stringify({id:'04',country:'IN',name:'AURORA'}))
    },!!process.env.BLANK)
    await page.addInitScript({content:'window.choose='+pilot.toString()})
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission=1')
    await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:150,timeout:60000})
    const shots=path.join(__dirname,'../renders')
    if(process.env.CAPTURE)mkdirSync(shots,{recursive:true})
    for(const m of [1,0,2,3,4]){
      await page.evaluate(m=>{
        reset(m||2)
        let last=-500
        for(let i=0;i<3600;i++){
          const cmd=choose(flight,i,last)
          if(cmd.burn)last=i
          for(let j=0;j<4;j++)Flight.step(flight,cmd.burn,cmd.dir)
          if(flight.phase===(m?'done':'recovered'))break
        }
        if(m&&!flight.success)throw Error(flight.result)
        if(m)save()
        if(!m&&!flight.recovered)throw Error('Expected booster recovery')
        hud(flight)
      },m)
      for(const [i,t] of [.61,3.52,7.1].entries()){
        const status=await page.evaluate(t=>{
          flight.stageTime=t
          hud(flight)
          Scene.draw(flight,1/30,false)
          const {left,top,right,bottom}=document.querySelector('.deck').getBoundingClientRect()
          return {shot:document.getElementById('camera').textContent,inside:left>=0&&right<=innerWidth&&top>=0&&bottom<=innerHeight,
            clear:innerWidth/innerHeight<1.2?top>innerHeight*.47:left>innerWidth*.52}
        },t)
        console.log(m,t,status)
        if(process.env.CAPTURE)await page.screenshot({path:path.join(shots,'land-'+(portrait?'p':'')+m+'-'+i+'.jpg'),quality:89})
        assert.ok(status.shot.startsWith('0'+(i+5))&&status.inside&&status.clear)
        if(i===1&&m<=1)assert.match(status.shot,process.env.BLANK?/Overhead/:/Callsign/)
      }
      assert.ok(await page.isVisible('#burn'))
      assert.equal(await page.isVisible('#certificateOpen'),!!m)
      assert.equal(await page.evaluate(()=>{
        Scene.cinematics=false
        flight.stageTime=.15
        Scene.draw(flight,1/30,false)
        Scene.cinematics=true
        return document.getElementById('camera').textContent
      }),'')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(String(e).slice(0,360));process.exitCode=1})
