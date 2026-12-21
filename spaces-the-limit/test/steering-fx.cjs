// Run after node build.mjs. CAPTURE=1 saves selected offline flight frames.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')
const {pilot}=require('./pilot.cjs')

async function check(browser){
  const portrait=process.env.PORTRAIT==='1'
  const viewport=portrait?{width:390,height:844}:{width:1280,height:720}
  const page=await browser.newPage({offline:true,viewport,reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,350)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,850))})
  await page.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission=1')
  await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
  await page.evaluate(async()=>{
    const T=await import('three')
    const before=T.Scene.prototype.onBeforeRender
    let world,camera
    T.Scene.prototype.onBeforeRender=function(r,scene,eye,...args){
      if(this.getObjectByName('Flight booster')){world=this;camera=eye}
      return before.call(this,r,scene,eye,...args)
    }
    window.sample=(mission,seconds,steer)=>{
      // Replay identical inputs up to the final four physics ticks.
      const s=Flight.make(mission)
      const n=Math.round(seconds*30)
      for(let i=0;i<n;i++){
        const {burn,dir}=choose(s,i,-60)
        for(let j=0;j<4;j++)Flight.step(s,burn,i===n-1&&steer!=null?steer:dir)
      }
      const original=JSON.stringify(s)
      hud(s)
      Scene.draw(s,1/30,false)
      if(JSON.stringify(s)!==original)throw Error('Rendering changed simulation state')
      const jets=world.getObjectByName('Attitude jets')
      const {torque,lateral,slipstream}=jets.material.uniforms
      const comets=world.getObjectsByProperty('name','Distant comet').filter(c=>c.visible)
      const lit=id=>document.getElementById(id).classList.contains('lit')
      return {phase:s.phase,height:s.h,lit:[lit('portJet'),lit('starboardJet')],
        active:jets.visible&&jets.parent.visible,torque:torque.value,lateral:lateral.value,
        flow:slipstream.value,comets:comets.map(c=>c.position.clone().project(camera).toArray())}
    }
  })
  async function shot(name,...args){
    const state=await page.evaluate(a=>sample(...a),args)
    assert.deepEqual(errors,[])
    if(name&&process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots',(portrait?'jets-tall-':'jets-')+name+'.png')})
    return state
  }
  const right=await shot('climb',1,8,1)
  assert.ok(right.active&&right.lateral===-1&&right.flow<0&&!right.comets.length)
  assert.deepEqual(right.lit,[true,false])
  assert(!(await shot(null,1,8.25,0)).active)
  const high=await shot(null,1,11.2,0)
  assert(high.height>100000&&high.comets.length===1)
  const space=await shot('space',1,12.5,-1)
  assert.equal(space.phase,'coast')
  assert.ok(space.active&&space.lateral===1)
  assert.deepEqual(space.lit,[false,true])
  assert.ok(space.comets.length>=1&&space.comets.length<=2)
  assert.notDeepEqual(space.comets[0],high.comets[0])
  assert(space.comets.some(([x,y,z])=>Math.abs(x)<1&&y>0&&y<1&&z>.995))
  const entry=await shot('entry',1,18.5,1)
  assert.ok(entry.active&&entry.lateral===-1&&entry.flow>0&&!entry.comets.length)
  const manual=await shot('approach',1,27.1,-1)
  assert.equal(manual.phase,'return')
  assert.ok(manual.active&&manual.lateral===1)
  const pitch=await shot('tilt',2,13.5,1)
  assert.ok(pitch.active&&pitch.torque===-1&&pitch.lateral===0)
  assert.deepEqual(pitch.lit,[true,true])
  assert.equal((await shot(null,2,17)).comets.length,0,'Wait for the wide lens after separation')
  await shot(null,2,19.2)
  const orbit=await shot('booster',2,20.6)
  assert.ok(orbit.comets.length>=1&&orbit.comets.length<=2)
  assert(orbit.comets.some(([x,y,z])=>Math.abs(x)<1&&y>0&&y<1&&z>.995))
  const turn=await shot('bank',2,21.7)
  assert.ok(turn.active&&turn.torque>.3)
  assert(!(await shot(null,2,0)).active)
  console.log('Steering, tilt, entry, onboard return, space and camera cuts passed',space.comets,orbit.comets)
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1600));process.exitCode=1})
