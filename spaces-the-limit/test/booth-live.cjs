// Offline wall-clock rehearsal. No stepped clock, patched renderer or personal profile.
// node test/booth-live.cjs [minutes]   Finish the last turn before closing.
const {chromium}=require('playwright-core')
const {pilot}=require('./pilot.cjs')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')

async function main(){
  const minutes=Number(process.argv[2]??60)
  assert(Number.isFinite(minutes)&&minutes>0)
  const html=readFileSync(join(__dirname,'../index.html'))
  const url='http://127.0.0.1:8176/'
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
  const log=event=>console.log(JSON.stringify({at:new Date().toISOString(),...event}))
  const errors=[]
  try{
    const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}})
    await context.route(url+'**',r=>r.fulfill({contentType:'text/html',body:html}))
    const page=await context.newPage(),screen=await context.newPage()
    for(const tab of [page,screen]){
      tab.on('pageerror',e=>errors.push(e.message.slice(0,180)))
      tab.on('crash',()=>errors.push('Page crashed'))
      tab.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))})
    }
    await page.addInitScript({content:'window.fly='+pilot.toString()})
    const ready=async()=>{
      await page.bringToFront()
      await page.waitForFunction(()=>window.Scene?.booth&&typeof flight!=='undefined'&&document.body.dataset.ready==='yes')
      await screen.waitForFunction(()=>document.body.dataset.ready==='yes')
    }
    await screen.goto(url+'?spectator')
    await page.goto(url+'?booth')
    await ready()
    const models=await page.evaluate(async()=> (await import('airframes')).models.map(m=>m.id))
    const gpu=await page.evaluate(()=>{
      const gl=Scene.canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed'
    })
    const started=performance.now()
    const elapsed=()=>Math.round((performance.now()-started)/1000)
    log({event:'start',minutes,gpu,chrome:browser.version(),sha256:createHash('sha256').update(html).digest('hex')})
    const totals={pilots:0,landed:0,crashes:0,retries:0,automatic:0,certificates:0,reloads:0,leaders:0}
    const scores=new Map(),seen=new Set()
    const check=async()=>{
      const board=await page.evaluate(()=>JSON.parse(localStorage.getItem('spaces-the-limit.booth.standings.v1'))?.rows||[])
      assert.equal(board.length,scores.size)
      board.forEach((r,i)=>{
        assert.equal(scores.get(r.pilotId),r.score)
        if(i)assert(board[i-1].score>=r.score)
      })
      assert.equal(new Set(board.map(r=>r.pilotId)).size,scores.size)
      if(scores.size)await screen.waitForFunction(n=>parseInt(document.getElementById('total').textContent,10)===n,scores.size)
      assert.deepEqual(errors,[])
      return board[0]?.pilotId
    }
    const fresh=async()=>{
      const {id,name,clean}=await page.evaluate(()=>{
        const {id,name,country}=Scene.booth.pilot
        return {id,name,clean:!country&&!active.size&&!Scene.booth.chosen&&!paused&&!countTicks&&
          flight.phase==='ready'&&flight.time===0&&flight.fuel===flight.cap&&!Scene.certificate.visible&&
          !document.getElementById('rocketName').value&&document.getElementById('callsign').value===name}
      })
      assert(clean&&!seen.has(id)&&!name.startsWith('RUN-'),'Handoff leaked state')
      await screen.waitForFunction(v=>document.getElementById('pilotName').textContent.includes(v),name)
      return id
    }
    const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
    let leader
    do{
      const id=await fresh(),n=++totals.pilots
      seen.add(id)
      await page.evaluate(({n,model})=>{
        document.getElementById('burn').click()
        document.querySelector('[data-model="'+model+'"]').click()
        const input=document.getElementById('rocketName')
        input.value='RUN-'+n
        input.dispatchEvent(new Event('input'))
        document.getElementById('country').click()
        document.querySelector('#flagOptions [data-code="IN"]').click()
        document.getElementById('baySave').click()
        if(rolloutStart!==null&&n%7)document.getElementById('skipRollout').click()
      },{n,model:models[(n-1)%models.length]})
      await page.waitForFunction(()=>rolloutStart===null&&Scene.booth.chosen)
      const retry=n%4===2
      for(const burn of retry?[60,9.4]:[8.6+(n%6)*.26]){
        if(burn!==60&&retry){
          await page.waitForFunction(()=>retryDelay===0)
          totals.retries++
        }
        const result=await page.evaluate(seconds=>new Promise((resolve,reject)=>{
          const start=performance.now(),intervals=[]
          let prev=start,k=0,last=-60
          const drive=(code,on)=>{
            if(active.has(code)!==on)window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
          }
          function input(){
            const now=performance.now()
            if(now-start>180000||paused||graphicsLost)return reject(Error('Stalled in '+flight.phase))
            if(k)intervals.push(now-prev)
            prev=now
            if(k&&flight.phase==='done'){
              intervals.sort((a,b)=>a-b)
              const p=q=>Math.round(intervals[Math.floor(intervals.length*q)])
              resolve({success:flight.success,score:flight.score,seconds:+((now-start)/1000).toFixed(1),
                frames:k,medianMs:p(.5),p95Ms:p(.95),maxMs:p(.999999)})
              return
            }
            const cmd=k?fly(flight,k,last,seconds):{burn:true,dir:0}
            if(cmd.burn)last=k
            drive('Space',cmd.burn)
            drive('KeyA',cmd.dir<0)
            drive('KeyD',cmd.dir>0)
            k++
            requestAnimationFrame(input)
          }
          input()
        }),burn)
        if(result.success){scores.set(id,result.score);totals.landed++}
        else totals.crashes++
        const top=await check()
        if(leader!==top){leader=top;totals.leaders++}
        log({event:'flight',n,burn,...result,ranked:scores.size,elapsed:elapsed()})
      }
      if(scores.has(id)&&n%4===1){
        await click('certificateOpen')
        await page.waitForFunction(()=>!document.getElementById('printDownload').disabled)
        const download=page.waitForEvent('download')
        await click('printDownload')
        const png=await download
        assert.equal(await png.failure(),null)
        assert.match(png.suggestedFilename(),/^Flight-[0-9A-F-]+\.png$/)
        await png.delete()
        await click('printClose')
        totals.certificates++
      }
      if(n%3)await click('nextPilot')
      else totals.automatic++
      await page.waitForFunction(old=>Scene.booth.pilot.id!==old,id)
      await fresh()
      if(n%6===0){
        await screen.reload()
        await page.reload()
        await ready()
        await fresh()
        totals.reloads++
      }
      await check()
      log({event:'handoff',...totals,elapsed:elapsed()})
    }while(performance.now()-started<minutes*60000)
    assert(totals.landed>0,'No successful flights')
    log({event:'complete',...totals,elapsed:elapsed(),errors})
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
