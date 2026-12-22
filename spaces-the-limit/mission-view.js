import * as T from 'three'
import {firmament} from 'firmament'
import {planet} from 'planets'
import {station} from 'orbital-hardware'
import {model} from 'hardware'
import {singularity} from 'singularity'

// Use the flight meshes and the existing WebGL canvas. Only the orbital poses
// belong to the menu, so looking around never moves a paused spacecraft.
export function missionView(camera,render){
  const scene=new T.Scene(),sky=firmament(scene)
  const globes=new Map()
  const sun=new T.DirectionalLight(0xffecd0,3.85)
  const rim=new T.DirectionalLight(0x95cfff,2.35)
  sun.position.set(-6,9,5)
  rim.position.set(2,-2,-4)
  scene.add(sun,rim,new T.HemisphereLight(0xd7eaff,0x8796b9,1.64))

  let iss,site,time=0,age=0,blackHole
  const deepSpace=new T.Scene()
  const distance=46,half=Math.tan(14*Math.PI/180)
  const heading=document.querySelector('#routePage h2')
  const cards=document.getElementById('routes')
  let x,y,diameter,span

  function frame(){
    // Frame against the actual free space above the cards, including when the
    // heading moves to the top on a phone or a description wraps to three lines.
    const w=innerWidth,h=innerHeight
    const top=cards.getBoundingClientRect().top
    const label=heading.getBoundingClientRect()
    const stacked=label.width>w*.55
    const start=stacked?label.bottom+6:0
    const space=Math.max(90,top-start)
    x=stacked?w*.5:Math.min(w*.74,label.left+label.width+(w-label.right)*.47)
    y=start+space*(stacked?.493:.51)
    diameter=Math.min(space*(stacked?.89:.915),w*(stacked?.74:.46),h*.73)
    span=Math.min(space*1.48,w*(stacked?.89:.47))
    sky(0,0)
  }

  function draw(target,dt,dirty,still=false){
    if(dirty||target!==site)frame()
    if(site!==target){
      site=target
      age=0
    }
    if(!still){time+=dt;age+=dt}
    const approach=still?0:Math.exp(-age*7)
    if(site==='horizon'){
      blackHole??=singularity(deepSpace)
      blackHole(time,innerWidth/innerHeight,x/innerWidth,y/innerHeight,
        Math.min(diameter*.257,span*.166)*(1-.067*approach)/innerHeight)
      camera.far=3800
      camera.updateProjectionMatrix()
      render(deepSpace,46,0,1)
      return
    }
    const orbit=site==='iss'
    const body=orbit?'earth':site
    if(!globes.has(body))globes.set(body,planet(scene,body))
    for(const [id,globe] of globes)globe.visible=id===body
    const globe=globes.get(body)
    globe.userData.animate(time)
    const rotation=time*.014-approach*.065
    if(body==='earth')globe.rotation.set(.29,-.49+rotation,-.25,'ZXY')
    if(body==='mars')globe.rotation.set(.22,.14+rotation,-.22,'ZXY')
    if(body==='moon')globe.rotation.set(.045,rotation*.44,-.14,'ZXY')

    camera.fov=28
    camera.position.set(0,0,distance)
    camera.quaternion.identity()
    camera.up.set(0,1,0)
    camera.setViewOffset(innerWidth,innerHeight,innerWidth/2-x,innerHeight/2-y,innerWidth,innerHeight)
    camera.updateMatrixWorld()
    if(orbit){
      if(!iss){
        iss=new T.Group()
        scene.add(iss)
        const craft=model(iss,station)
        craft.name='International Space Station'
        craft.position.set(0,-2.368,.33)
      }
      // Keep the station in the foreground, clear of Earth's moving limb.
      const radius=75,depth=144
      const slope=half*diameter*.31/innerHeight
      globe.scale.setScalar(radius)
      globe.position.set(0,-radius*Math.hypot(1,slope)-depth*slope,distance-depth)
      globe.rotation.set(-.64,1.44+rotation,-.36)
      iss.scale.setScalar(2*distance*half*span/(14.7*innerHeight)*(1-.06*approach))
      iss.rotation.set(-1.26+.03*Math.sin(time*.24),.32+.052*Math.sin(time*.18),.115-.025*approach,'ZXY')
    }else{
      globe.position.set(0,0,0)
      const tangent=diameter*half/innerHeight*(1-.051*approach)
      globe.scale.setScalar(distance*tangent/Math.hypot(1,tangent))
    }
    if(iss)iss.visible=orbit
    render(scene,distance,0,1)
    camera.clearViewOffset()
  }
  return {draw}
}
