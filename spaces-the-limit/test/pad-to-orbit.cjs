// Inspect one real camera pass per frame from each possible landing shot.
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {pilot}=require('./pilot.cjs')
const path=require('node:path'),assert=require('node:assert/strict')

async function check(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({offline:true,reducedMotion:'no-preference',viewport:{width:960,height:540}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,220)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
    await page.addInitScript({content:'window.requestAnimationFrame=()=>0;window.choose='+pilot.toString()})
    if(!process.env.BLANK)await page.addInitScript(()=>localStorage.setItem('rb.hangar.v1',JSON.stringify({id:'04',country:'IN',name:'AURORA'})))
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?mission=2')
    await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
    await page.evaluate(async()=>{
      const T=await import('three')
      const before=T.Scene.prototype.onBeforeRender
      let renderer
      T.Scene.prototype.onBeforeRender=function(r){renderer=r}
      try{Scene.draw(flight,1/30,false)}finally{T.Scene.prototype.onBeforeRender=before}
      const original=renderer.render.bind(renderer)
      let picture,passes,paint
      renderer.render=(scene,cam)=>{
        if(scene.isScene&&cam.isPerspectiveCamera){
          passes++
          cam.updateMatrixWorld()
          const body=scene.getObjectByName('Flight booster')
          const payload=scene.getObjectByName('Orbital payload')
          const point=obj=>obj?.getWorldPosition(new T.Vector3()).project(cam)
          picture={scene,body,payload,pad:point(body),ship:point(payload),
            scale:payload?.getWorldScale(new T.Vector3()).x,
            eye:cam.position.clone(),rotation:cam.quaternion.clone(),fov:cam.fov}
        }
        if(paint)original(scene,cam)
      }
      function sample(s,draw=false){
        passes=0;paint=draw
        Scene.draw(s,1/30,false)
        if(passes!==1)throw Error('Expected a single scene pass at '+s.stageTime)
        return picture
      }
      window.checkPath=(mission,wait)=>{
        const s=Flight.make(mission)
        let last=-300
        for(let i=0;i<2100&&s.phase!=='recovered';i++){
          const a=choose(s,i,last)
          if(a.burn)last=i
          for(let j=0;j<4&&s.phase!=='recovered';j++)Flight.step(s,a.burn,a.dir)
        }
        if(!s.recovered)throw Error('Failed to reach Earth checkpoint')
        s.stageTime=wait
        const pad=sample(s,true)
        s.wasDown=false
        Flight.step(s,true,0)
        if(s.phase!=='handoff')throw Error('Missing handoff')
        let start,prior,turn=0
        for(let i=0;i<=84;i++){
          s.stageTime=i/30
          const frame=sample(s,[0,35,60,84].includes(i))
          start??=frame
          if(!frame.payload||frame.payload!==start.payload||frame.body!==pad.body||
             frame.scene!==start.scene||Math.abs(frame.scale-.78)>1e-6)
            throw Error('The two vehicles must share one scene at full scale')
          if(!frame.eye.toArray().every(Number.isFinite))throw Error('Invalid eye')
          if(prior)turn=Math.max(turn,prior.rotation.angleTo(frame.rotation))
          prior=frame
        }
        // The orbital near and far planes change depth, not screen coordinates.
        if(Math.hypot(start.pad.x-pad.pad.x,start.pad.y-pad.pad.y)>1e-5)
          throw Error('Landing composition jumped '+JSON.stringify([pad.pad,start.pad]))
        if(turn>.18)throw Error('Camera jump of '+turn)
        Flight.step(s,false,0)
        const next=sample(s,true)
        if(s.phase!=='injection'||next.ship.distanceTo(prior.ship)>1e-6||
           next.eye.distanceTo(prior.eye)>1e-6||next.rotation.angleTo(prior.rotation)>1e-6||next.fov!==prior.fov)
          throw Error('Lost framing at injection')
        if(pad.scene.parent||next.body)throw Error('Ground rig did not detach')
        Scene.cinematics=false
        const fixed=sample({...s,phase:'handoff',stageTime:.8})
        Scene.cinematics=true
        if(fixed.body||fixed.eye.distanceTo(next.eye)>1e-6)throw Error('Motion in fixed-camera mode')
        return {mission,wait,maxTurn:turn}
      }
    })
    for(const [mission,wait] of [[2,.42],[3,3.25],[4,6.4]]){
      if(mission===3)await page.setViewportSize({width:390,height:844})
      if(mission===4)await page.setViewportSize({width:1024,height:576})
      console.log(await page.evaluate(pair=>checkPath(...pair),[mission,wait]))
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
check().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1})
