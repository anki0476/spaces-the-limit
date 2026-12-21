// Run after node build.mjs. One isolated browser profile, one leaderboard.
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const {pilot}=require('./pilot.cjs')

async function check(browser){
  const page=await browser.newPage({offline:true,viewport:{width:960,height:600},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,300))})
  await page.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href)
  await page.waitForFunction(()=>window.Scene?.hangar&&typeof flight!=='undefined',null,{polling:100})
  await page.evaluate(async()=>{
    const T=await import('three')
    const {flagImage,loadDesign,profile}=await import('airframes')
    await flagImage.decode()
    const draw=Scene.draw,render=T.Scene.prototype.onBeforeRender
    let paint,body
    T.Scene.prototype.onBeforeRender=function(...args){
      body=this.getObjectByName('Flight booster')||body
      return render.apply(this,args)
    }
    Scene.draw=(...args)=>{if(paint)draw(...args)}
    const click=selector=>document.querySelector(selector).click()
    const keys={burn:'Space',left:'KeyA',right:'KeyD'}
    function drive({burn,dir}){
      for(const [name,code] of Object.entries(keys)){
        const held=name==='burn'?burn:dir===(name==='left'?-1:1)
        if(held!==down(name))window.dispatchEvent(new KeyboardEvent(held?'keydown':'keyup',{code}))
      }
    }
    const baseline=[]
    window.runModel=design=>{
      if(!selecting)click('#missions')
      click('#garageHome')
      click('[data-model="'+design.id+'"]')
      const input=document.querySelector('#rocketName')
      input.value=design.name
      input.dispatchEvent(new Event('input',{bubbles:true}))
      click('#country')
      click('#flagOptions [data-code="'+design.country+'"]')
      click('#baySave')
      click('[data-mission="1"]')
      if(!document.querySelector('#skipRollout').getClientRects().length)throw Error('Missing transport '+design.id)
      click('#skipRollout')
      if(document.querySelector('#rollout').getClientRects().length||flight.phase!=='ready'||countTicks)
        throw Error('Transport did not release to pad '+design.id)
      // Restart the test clock at exactly the same origin for each replay.
      // This avoids different roundoff at 120 Hz tick boundaries.
      prev=0;acc=0;paint=false;body=null
      frame(1)
      let last=-500,count=0,correction=0
      while(flight.phase!=='done'&&count<2400){
        const command=choose(flight,count,last)
        if(command.burn)last=count
        drive(command)
        // Render the lean, opposing jets and final trim on every airframe.
        const sample=flight.phase==='entry'&&flight.h<[33000,10000,3900,600,260][correction]
        paint=count===135||sample||count===975
        frame(1+(count+1)*1000/30)
        const s=flight
        if(count===135){
          const ghost=body.parent.parent.getObjectByName('Previous flight')
          if(design.id==='00'){
            if(ghost.visible)throw Error('First flight should be solo')
          }else{
            if(!ghost.visible||ghost.userData.model!=='0'+(Number(design.id)-1))throw Error('Wrong previous airframe')
            let lines=0
            ghost.traverse(node=>{
              if(node.isMesh)throw Error('Ghost contains a solid mesh')
              if(node.isLineSegments&&node.material.transparent&&!node.material.depthWrite)lines++
            })
            if(lines<3)throw Error('Missing ghost blueprint')
          }
        }
        if(sample){
          const vessel=body.parent,jets=vessel.getObjectByName('Attitude jets')
          const angle=vessel.rotation.z+s.tilt
          if(correction===0&&angle<.4)throw Error('Missing bank '+design.id)
          if(correction===1||correction===2){
            const torque=jets.material.uniforms.torque.value
            if(!jets.visible||!jets.parent.visible||(correction===1?-torque:torque)<.75)
              throw Error('Missing corrective thrust '+design.id)
          }
          if(correction===3&&Math.abs(angle)>.02)throw Error('Late trim '+design.id)
          if(correction===4){
            const plumes=vessel.getObjectByName('Engine plumes'),group=design.id==='04'?4:3
            const lit=document.querySelectorAll('#bells .lit')
            if(!plumes.visible||plumes.count!==group||lit.length!==group||s.power)
              throw Error('Incorrect entry burn '+design.id)
            const matrix=new T.Matrix4(),sum=new T.Vector3()
            for(let i=0;i<group;i++){
              plumes.getMatrixAt(i,matrix)
              sum.add(new T.Vector3().setFromMatrixPosition(matrix))
            }
            if(sum.length()>.00001)throw Error('Unbalanced relight '+design.id)
          }
          correction++
        }
        const row=JSON.stringify([command.burn,command.dir,countTicks,s.phase,s.time,s.h,s.peak,
          s.x,s.vx,s.vy,s.power,s.fuel,s.tilt,s.wind,s.pulses,s.score])
        if(design.id==='00')baseline.push(row)
        else if(row!==baseline[count])throw Error('Model '+design.id+' diverged at frame '+count+' '+row+' vs '+baseline[count])
        count++
      }
      if(count!==baseline.length||!flight.success||correction!==5)throw Error('Failed landing '+design.id)
      if(design.id!=='00'&&document.getElementById('raceResult').textContent!=='Dead heat')
        throw Error('A replay of the same controls must tie the ghost')
      if(!body?.getObjectByName('Vehicle markings')?.visible)throw Error('Missing hull markings '+design.id)
      if(JSON.stringify(body.parent.userData.engines)!==JSON.stringify(profile(design.id).engines))
        throw Error('Wrong model in flight '+design.id)
      return {design:loadDesign(),score:flight.score,count,records:JSON.parse(localStorage.getItem(storeKey)).records}
    }
  })
  let best
  const flags=['IN','US','BR','JP','GB','NP','CH']
  assert.equal(await page.locator('#fleetList [data-model]').count(),flags.length)
  for(const [i,country] of flags.entries()){
    const design={id:'0'+i,name:'Fair flight '+i,country}
    const run=await page.evaluate(d=>runModel(d),design)
    assert.deepEqual(run.design,design)
    if(i===0)best=run.score
    assert.equal(run.score,best)
    assert.deepEqual(run.records,Array(Math.min(5,i+1)).fill(best))
    console.log(design.id,country,run.count,'frames, score',run.score)
  }
  assert.deepEqual(errors,[])
  console.log('All seven models matched with a shared top five.')
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,1000));process.exitCode=1})
