const {chromium}=require('playwright-core')
const {pilot}=require('./pilot.cjs')
const path=require('node:path')
const assert=require('node:assert/strict')

// Reuse the same browser origin in an isolated profile. Even a refresh
// has only the on-disk HTML available, with all real networking disabled.
async function withPair(test,{host=false,motion=false}={}){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const ctx=await browser.newContext({offline:true,hasTouch:true,reducedMotion:motion?'no-preference':'reduce',viewport:{width:1280,height:720}})
    const url='http://127.0.0.1:8176/'
    await ctx.route(url+'**',r=>r.fulfill({contentType:'text/html',path:path.join(__dirname,'..','index.html')}))
    const player=await ctx.newPage(),screen=await ctx.newPage(),errors=[]
    for(const page of [player,screen]){
      page.setDefaultTimeout(20000)
      page.on('pageerror',e=>{errors.push(e.message.slice(0,160));console.error(errors.at(-1))})
      page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
    }
    await player.addInitScript({content:'window.fly='+pilot.toString()})
    await player.addInitScript(()=>{
      let now=1,queue=[],last=-60,n=0
      window.requestAnimationFrame=fn=>queue.push(fn)
      Object.defineProperty(performance,'now',{value:()=>now})
      window.frameStep=(dt=1000/30)=>{
        now+=dt
        const frame=queue
        queue=[]
        for(const fn of frame)fn(now)
      }
      window.advance=(steps,seconds)=>{
        const drive=(code,on)=>{
          if(active.has(code)===on)return
          window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
        }
        if(flight.phase==='ready'){last=-60;n=0}
        for(let j=0;j<steps&&flight.phase!=='done';j++){
          const cmd=fly(flight,n,last,seconds)
          if(cmd.burn)last=n
          drive('Space',cmd.burn)
          drive('KeyA',cmd.dir===-1)
          drive('KeyD',cmd.dir===1)
          frameStep()
          n++
        }
        return {phase:flight.phase,success:flight.success,peak:flight.peak,score:flight.score,time:flight.time}
      }
    })
    const init=async()=>{
      await player.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:75})
      await player.evaluate(()=>{
        for(const [obj,key] of [[Scene,'draw'],[Scene,'title'],[Scene.hangar,'render']]){
          const original=obj[key]
          obj[key]=(...args)=>{if(window.paint)original(...args)}
        }
        frameStep()
      })
    }
    await player.goto(url+(host?'?booth&host':'?booth'))
    await init()
    await screen.goto(url+'?spectator')
    const ready=async()=>{
      await screen.waitForFunction(()=>document.body.dataset.ready==='yes'||document.getElementById('status').textContent.includes('Could not'))
      assert(await screen.isHidden('#status'),await screen.textContent('#status'))
    }
    await ready()
    const frame=dt=>player.evaluate(dt=>frameStep(dt),dt)
    const wait=(id,value)=>screen.waitForFunction(([id,v])=>document.getElementById(id).textContent.includes(v),[id,value])
    const shot=async(page,name)=>{
      if(process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots',name+'.png')})
    }
    async function equip(name,country,model){
      await player.evaluate(({name,country,model})=>{
        document.getElementById('burn').click()
        document.querySelector('[data-model="'+model+'"]').click()
        const input=document.getElementById('rocketName')
        input.value=name;input.dispatchEvent(new Event('input'))
        document.getElementById('country').click()
        document.querySelector('#flagOptions [data-code="'+country+'"]').click()
        document.getElementById('baySave').click()
        frameStep()
      },{name,country,model})
      await wait('pilotName',name)
    }
    const advance=(steps,seconds)=>player.evaluate(([n,s])=>advance(n,s),[steps,seconds])
    const next=()=>player.evaluate(()=>{document.getElementById('nextPilot').click();frameStep()})
    const rows=()=>player.evaluate(()=>JSON.parse(localStorage.getItem('spaces-the-limit.booth.standings.v1'))?.rows||[])
    await test({player,screen,ctx,init,ready,frame,wait,shot,equip,advance,next,rows})
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
module.exports={withPair}
