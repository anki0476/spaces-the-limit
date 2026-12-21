// Run after node build.mjs. Set CAPTURE=1 for 13 desktop views of each arrival.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),assert=require('node:assert/strict')
const {pilot}=require('./pilot.cjs')

async function check(browser){
  const portrait=process.env.PORTRAIT==='1'
  const page=await browser.newPage({viewport:portrait?{width:390,height:844}:{width:1280,height:720},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.addInitScript({content:'window.choose='+pilot.toString()})
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission=2')
  await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
  await page.evaluate(async()=>{
    const T=await import('three')
    if(!Flight.entryDuration)throw Error('Rebuild index.html with node build.mjs before testing entry')
    // Three installs render on each renderer instance. Obtain the real one
    // on the first draw, then examine every 3D pass before post-processing.
    let renderer,probe,paint
    const before=T.Scene.prototype.onBeforeRender
    T.Scene.prototype.onBeforeRender=function(r){renderer=r}
    flight=Flight.checkpoint(Flight.make(2))
    try{Scene.draw(flight,1/30,false)}finally{T.Scene.prototype.onBeforeRender=before}
    const render=renderer.render.bind(renderer)
    renderer.render=(world,camera)=>{
      if(world.isScene&&camera.isPerspectiveCamera)probe(world,camera)
      if(paint)render(world,camera)
    }
    window.prepare=mission=>{
      reset(mission)
      const s=Flight.checkpoint(Flight.make(mission)),frames=[]
      let last=-60
      for(let i=0;i<1200;i++){
        const {burn,dir}=choose(s,i,last)
        if(burn)last=i
        for(let j=0;j<4;j++)Flight.step(s,burn,dir)
        frames.push({...s})
        if(s.phase==='return'&&s.stageTime>=1)break
        if(s.phase==='done')throw Error(s.result)
      }
      const start=frames.findIndex(f=>f.phase==='approach')
      const end=frames.findIndex(f=>f.phase==='return')
      if(start<30||s.phase!=='return'||s.stageTime<1||Math.abs((end-start)/30-Flight.entryDuration(s))>1/30)
        throw Error('Incomplete '+s.body+' approach')
      let index=start-30,world,lander,previous,passes
      const max={shift:0,turn:0,fov:0,screen:0}
      const viewport=new T.Box3(new T.Vector3(-1,-1,-1),new T.Vector3(1,1,1))
      probe=(scene,camera)=>{
        const craft=scene.getObjectByName('Entry lander')
        world??=scene;lander??=craft
        const at=s.body+' '+flight.phase+' '+flight.stageTime.toFixed(3)+'s'
        if(++passes!==1||scene!==world||!craft||craft!==lander)throw Error('Scene or lander changed at '+at)
        for(let p=craft;p;p=p.parent)if(!p.visible)throw Error('Hidden lander at '+at)
        camera.updateMatrixWorld()
        craft.updateWorldMatrix(true,true)
        if(flight.phase==='approach'&&index%5===0){
          const ground=scene.getObjectByName(flight.body+' approach terrain')
          ground.updateWorldMatrix(true,false)
          const p=craft.localToWorld(new T.Vector3(0,1,0))
          const view=p.clone().sub(camera.position)
          const ray=new T.Raycaster(camera.position,view.clone().normalize(),0,view.length())
          if(ray.intersectObject(ground,false).length)throw Error('Terrain obscures lander at '+at)
        }
        const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        // Project the actual vertices. Re-projecting a world-aligned box
        // adds empty corners that spill off the screen in a banked turn.
        const box=new T.Box3(),p=new T.Vector3(),m=new T.Matrix4(),clip=new T.Matrix4()
        craft.traverseVisible(part=>{
          if(!part.isMesh)return
          const pos=part.geometry.attributes.position
          const transform=new T.Matrix4().multiplyMatrices(vp,part.matrixWorld)
          for(let i=0;i<(part.isInstancedMesh?part.count:1);i++){
            if(part.isInstancedMesh){part.getMatrixAt(i,m);clip.multiplyMatrices(transform,m)}
            else clip.copy(transform)
            for(let j=0;j<pos.count;j++)box.expandByPoint(p.fromBufferAttribute(pos,j).applyMatrix4(clip))
          }
        })
        if(box.isEmpty()||box.max.y-box.min.y<.01||!viewport.containsBox(box))
          throw Error('Lander outside viewport at '+at)
        const point=box.getCenter(new T.Vector3()),pos=camera.position.clone()
        const rot=camera.quaternion.clone(),fov=camera.fov
        if(previous){
          const range=pos.distanceTo(craft.getWorldPosition(new T.Vector3()))
          max.shift=Math.max(max.shift,pos.distanceTo(previous.pos)/range)
          max.turn=Math.max(max.turn,rot.angleTo(previous.rot))
          max.fov=Math.max(max.fov,Math.abs(fov-previous.fov))
          max.screen=Math.max(max.screen,point.distanceTo(previous.point))
        }
        previous={point,pos,rot,fov}
      }
      // Advance every camera and model transform at 30 Hz, rasterizing
      // only the sampled frames so software WebGL stays fast.
      window.sample=n=>{
        const target=start-30+Math.round((frames.length-start+29)*n/12)
        while(index<=target){
          paint=index===target;passes=0
          flight=frames[index++]
          if(paint)hud(flight)
          Scene.draw(flight,1/30,false)
          if(!passes)throw Error('Missing flight scene')
        }
        return max
      }
      return {body:s.body,count:frames.length-start+30}
    }
  })
  for(const mission of [2,4]){
    const {body,count}=await page.evaluate(m=>prepare(m),mission)
    let max
    for(let n=0;n<=12;n++){
      max=await page.evaluate(i=>sample(i),n)
      if(process.env.CAPTURE==='1')await page.screenshot({
        path:path.join(__dirname,'screenshots',(portrait?'portrait-':'entry-')+body+'-'+String(n).padStart(2,'0')+'.png')})
    }
    console.log(body,count,'frames, largest steps',max)
    assert.ok(max.shift<.1&&max.turn<.09&&max.fov<3&&max.screen<.08,'Discontinuous '+body+' camera or lander')
  }
  assert.deepEqual(errors,[])
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,900));process.exitCode=1})
