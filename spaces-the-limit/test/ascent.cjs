// Run node test/ascent.cjs after building. CAPTURE=1 saves the sequence.
// PORTRAIT=1 switches from 1280x720 to 390x844. REDUCED=1 checks the
// default continuous flight view with the operating system preference on.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')
const {pilot}=require('./pilot.cjs')

async function check(browser){
  const solo=process.env.SOLO==='1'||process.env.MISSION==='1',night=process.env.NIGHT==='1'
  const reduced=process.env.REDUCED==='1'
  const portrait=process.env.PORTRAIT==='1',capture=process.env.CAPTURE==='1'
  const viewport=portrait?{width:390,height:844}:{width:1280,height:720}
  const page=await browser.newPage({viewport,offline:true,reducedMotion:reduced?'reduce':'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.addInitScript({content:'window.choose='+pilot.toString()})
  if(process.env.MODEL)await page.addInitScript(id=>localStorage.setItem('rb.hangar.v1',JSON.stringify({id,country:'IN',name:'AURORA'})),process.env.MODEL)
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission='+(solo?1:process.env.MISSION||2)+(night?'&night':''))
  await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
  await page.evaluate(async()=>{
    const T=await import('three')
    const {joint}=await import('vessels')
    // Obtain the renderer instance on the ready view. Only the sampled
    // frames need GPU rendering, but inspect every perspective camera pass.
    let renderer,world,booster,previous,passes,paint
    const before=T.Scene.prototype.onBeforeRender
    T.Scene.prototype.onBeforeRender=function(r){renderer=r}
    try{Scene.draw(flight,1/30,false)}finally{T.Scene.prototype.onBeforeRender=before}
    const render=renderer.render.bind(renderer)
    const view=new T.Box3(new T.Vector3(-1,-1,-1),new T.Vector3(1,1,1))
    const max={},when={}
    function track(metric,step){
      if(!Number.isFinite(step))throw Error('Invalid '+metric+' at '+flight.time)
      if(!(metric in max)||step>max[metric]){max[metric]=step;when[metric]=flight.time.toFixed(3)}
    }
    // Measure the projected tangent, and check that the terrain, weather
    // volume and planet share a single rigid frame throughout the climb.
    let sky,priorLimb,priorRange
    const shots=[]
    let tripod,zoom,entryFuel
    const limb={}
    function inspectEarth(scene,camera,at){
      if(flight.h<2000||flight.phase!=='ascent'&&!(flight.mission===1&&flight.phase==='coast'&&flight.vy>0))return
      const globe=scene.getObjectByName('earth globe')
      const ground=scene.getObjectByName('Pine Ridge watershed')
      const clouds=scene.getObjectByName('Sunlit weather')
      const frame=globe.parent, u=clouds.material.uniforms
      sky??={globe,ground,clouds,frame}
      if(sky.globe!==globe||sky.clouds!==clouds||sky.ground!==ground||sky.frame!==frame||
        ground.parent!==frame||ground.material.opacity!==1||!clouds.visible||!ground.visible||
        u.coverage.value!==1||!u.center.value.equals(frame.position)||
        Math.abs(u.radius.value-globe.scale.x*frame.scale.x)>1e-6)
        throw Error('Earth and cloud volume diverged at '+at)
      const normal=new T.Vector3(0,1,0).applyQuaternion(frame.quaternion).applyMatrix3(u.toEarth.value)
      if(normal.distanceTo(new T.Vector3(0,1,0))>1e-6)throw Error('Cloud coordinates changed at '+at)
      const toCenter=frame.position.clone().applyMatrix4(camera.matrixWorldInverse)
      const range=toCenter.length()/u.radius.value
      if(priorRange&&range<=priorRange)throw Error('Earth moved closer during ascent at '+at)
      priorRange=range
      const angular=Math.acos(Math.sqrt(Math.max(0,toCenter.lengthSq()-u.radius.value**2))/Math.hypot(toCenter.y,toCenter.z))
      const angle=Math.atan2(toCenter.y,-toCenter.z)+angular
      const row=.5-.5*Math.tan(angle)*camera.projectionMatrix.elements[5]
      if(priorLimb!==undefined)track('limb',Math.abs(row-priorLimb))
      priorLimb=row
      for(const km of [8,16,40,80])if(flight.h>=km*1000)limb[km]??=+row.toFixed(3)
    }
    function inspect(scene,camera){
      const at=flight.phase+' '+flight.time.toFixed(3)+'s'
      const body=scene.getObjectByName('Flight booster')
      world??=scene;booster??=body
      if(++passes!==1||scene!==world)throw Error('Scene changed at '+at)
      if(!body||body!==booster)throw Error('Missing or replaced Flight booster at '+at)
      for(let p=body;p;p=p.parent)if(!p.visible)throw Error('Hidden booster at '+at)
      const name=document.getElementById('camera').textContent
      if(name&&name!==shots.at(-1))shots.push(name)
      if(flight.time<3.15)return // Launch lenses intentionally frame partial views.
      const exposure=scene.getObjectByName('Scattering over Earth').material.uniforms.exposure.value
      track('flare',exposure)
      if(exposure&&(flight.h<.65*Flight.KARMAN||flight.vy<=0||flight.separated))
        throw Error('Sun flare outside the outbound crossing at '+at)
      if(previous)track('flareStep',Math.abs(exposure-previous.exposure))
      camera.updateMatrixWorld()
      inspectEarth(scene,camera,at)
      body.updateWorldMatrix(true,true)
      if(flight.phase==='entry'){
        entryFuel??=flight.fuel
        if(flight.fuel!==entryFuel||flight.power!==0)throw Error('Cinematic burn used landing fuel at '+at)
        const cores=body.parent.getObjectByName('Relight cores')
        const plumes=body.parent.getObjectByName('Engine plumes')
        const tracking=name==='Pad tracker'
        if(cores.visible!==tracking||plumes.visible!==tracking)throw Error('Entry exhaust out of sync at '+at)
        if(tracking&&(plumes.count!==document.querySelectorAll('#bells .lit').length||
           plumes.material.uniforms.power.value<=0))throw Error('Engine indicator diverged at '+at)
      }
      if(name==='Pad tracker'){
        if(flight.phase!=='entry'||flight.h>640||flight.h<=180)throw Error('Unexpected pad cut at '+at)
        const anchor=body.parent.getWorldPosition(new T.Vector3()).project(camera)
        const tip=body.localToWorld(new T.Vector3(0,flight.separated?joint:6.61,0)).project(camera)
        if(!view.containsPoint(anchor)||!view.containsPoint(tip))throw Error('Lost rocket at '+at)
        const pad=scene.getObjectByName('Pine Ridge skyline').parent
        const foot=pad.worldToLocal(camera.position.clone())
        tripod??=foot
        if(foot.distanceTo(tripod)>.00001)throw Error('Pad camera moved at '+at)
        if(zoom!=null&&camera.fov>zoom+.001)throw Error('Zoom reversed at '+at)
        zoom=camera.fov
        return
      }
      if(name==='Reentry chase'&&previous?.name!==name)previous=null
      if(['Hull cam','Aft cam','Deployment'].includes(name)){
        if(!flight.separated||!['separation','coast'].includes(flight.phase))throw Error('Unexpected cut at '+at)
        const payload=scene.getObjectByName('Transfer payload')
        if(!payload?.visible)throw Error('Missing payload at '+at)
        const collar=body.localToWorld(new T.Vector3(0,joint,0)).project(camera)
        if(!view.containsPoint(collar))throw Error('Lost interstage at '+at+' '+JSON.stringify(collar))
        if(name==='Deployment'&&!view.containsPoint(payload.getWorldPosition(new T.Vector3()).project(camera)))
          throw Error('Lost payload at '+at)
        previous=null // Intentional cut in and out of the vehicle cameras.
        return
      }
      if(flight.phase==='entry'&&flight.h<430){
        // The onboard lens deliberately crops the top of the stack.
        const bells=body.getWorldPosition(new T.Vector3()).project(camera)
        if(!view.containsPoint(bells))throw Error('Lost engine bells at '+at+' '+JSON.stringify(bells))
        return
      }
      const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      // Use actual mesh vertices, including the instanced components. The
      // empty corners of a bounding box can leave the screen during a turn.
      const box=new T.Box3(),p=new T.Vector3(),m=new T.Matrix4(),clip=new T.Matrix4()
      body.traverseVisible(part=>{
        if(!part.isMesh||!part.material.visible)return
        const pos=part.geometry.attributes.position
        const transform=new T.Matrix4().multiplyMatrices(vp,part.matrixWorld)
        for(let i=0;i<(part.isInstancedMesh?part.count:1);i++){
          if(part.isInstancedMesh){part.getMatrixAt(i,m);clip.multiplyMatrices(transform,m)}
          else clip.copy(transform)
          for(let j=0;j<pos.count;j++)box.expandByPoint(p.fromBufferAttribute(pos,j).applyMatrix4(clip))
        }
      })
      if(box.isEmpty()||box.max.y-box.min.y<.01||!view.containsBox(box))
        throw Error('Booster outside viewport at '+at+' '+JSON.stringify(box))
      const point=box.getCenter(new T.Vector3()),eye=camera.position.clone(),fov=camera.fov
      const aim=camera.quaternion.clone(),angle=body.getWorldQuaternion(new T.Quaternion())
      const base=body.getWorldPosition(new T.Vector3()),range=eye.distanceTo(base)
      if(previous){
        track('camera',eye.distanceTo(previous.eye)/range)
        track('turn',aim.angleTo(previous.aim))
        track('fov',Math.abs(fov-previous.fov))
        track('booster',base.distanceTo(previous.base)/range)
        track('pitch',angle.angleTo(previous.angle))
        track('screen',point.distanceTo(previous.point))
      }
      previous={point,eye,fov,aim,angle,base,name,exposure}
    }
    renderer.render=(scene,camera)=>{
      if(scene.isScene&&camera.isPerspectiveCamera)inspect(scene,camera)
      if(paint)render(scene,camera)
    }
    let frame=0,last=-60,separation=0
    const held=new Set()
    window.sample=(seconds,after)=>{
      // Finish the pad shot by altitude. The switch to the cropped onboard
      // view at 180 m depends on the trajectory, not a fixed flight time.
      const pending=()=>seconds==='pad' ? flight.phase!=='entry'||flight.h>185 :
        after&&!separation||frame<(after?separation:0)+Math.round(seconds*30)
      while(pending()){
        if(frame>=1200)throw Error('Missing separation')
        const {burn,dir}=choose(flight,frame,last)
        if(burn)last=frame
        for(const [code,on] of [['Space',burn],['KeyA',dir<0],['KeyD',dir>0]]){
          if(held.has(code)===on)continue
          if(on)held.add(code);else held.delete(code)
          window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
        }
        for(let j=0;j<4;j++)tick()
        frame++
        if(flight.phase==='done')throw Error(flight.result)
        if(flight.phase==='separation'&&!separation)separation=frame
        paint=!pending();passes=0
        if(paint)hud(flight)
        Scene.draw(flight,1/30,launching,countTicks/secondTicks)
        if(!passes)throw Error('No flight scene at frame '+frame)
      }
      return {frame,separation,phase:flight.phase,max,when,limb,shots,zoom}
    }
  })
  const climb=solo?[3.15,4,5,6,7,8,9,10,10.5,11,12,13,14,14.6,15,16,17,18,19,20,21,22,23,24,25,26,'pad']:[3.15,4.5,5.5,6.5,7.5,8.5,9.5,11,12.5,14,15.5,16.25]
  climb.unshift(.55,1.5,2.5,3.5,3.8,4.2)
  const split=solo?[]:[0,.35,.85,1.35,1.9,2.35,2.7,3.2,3.7,6,8,10,11.5,13,14.7,'pad']
  let n=0,result
  for(const [after,times] of [[false,climb],[true,split]]){
    for(const time of times){
      result=await page.evaluate(([t,a])=>sample(t,a),[time,after])
      if(capture)await page.screenshot({path:path.join(__dirname,'screenshots',
        (night?'night-':'')+(portrait?'portrait-':'')+(solo?'solo-':'ascent-')+String(n++).padStart(2,'0')+'.png')})
    }
  }
  console.log(viewport,result)
  assert.equal(result.phase,'entry')
  if(reduced)assert.equal(result.max.flare,0)
  else assert.ok(result.max.flare>(night?.45:.97),'Missing flare at the edge of space')
  assert.ok(result.max.flareStep<.15,'Exposure jumped at '+result.when.flareStep+'s')
  const pad=['Range','Gantry','Pad','01  /  Ignition','Engine cluster','02  /  Tower','03  /  Tracking']
  const separation=['Hull cam','Aft cam','Deployment']
  const entry=['Reentry chase','Pad tracker']
  assert.deepEqual(result.shots,reduced?[]:pad.concat(solo?[]:separation,entry))
  if(!reduced)assert.ok(result.zoom<32,'The pad lens should tighten before the onboard view')
  for(const [key,limit] of Object.entries({camera:.1,turn:.09,fov:3,booster:.1,pitch:.1,screen:.08}))
    assert.ok(result.max[key]<limit,key+' discontinuity at '+result.when[key]+'s')
  assert.ok(result.limb[80]-result.limb[8]>.15,'Horizon should move down as Earth recedes')
  assert.ok(result.max.limb<.046,'Horizon jumped at '+result.when.limb+'s')
  assert.deepEqual(errors,[])
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,900));process.exitCode=1})
