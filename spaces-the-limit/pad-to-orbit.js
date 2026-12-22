import * as T from 'three'
import {cumulus} from 'cumulus'
import {touchdownCamera} from 'touchdown'
import {joint} from 'vessels'

const {smoothstep:ease,lerp}=T.MathUtils
const up=new T.Vector3(0,1,0)
const V=(...args)=>new T.Vector3(...args)

// The handoff uses the pad fog and both lighting rigs at once. Compile
// only the visible meshes, borrowing their geometry and materials without
// moving anything in the live scenes or advancing the scripted camera.
export function handoffPreview(world,space,shadow){
  const preview=new T.Scene()
  preview.fog=world.fog
  for(const root of [world,space.scene]){
    root.traverseVisible(item=>{
      // The entry shield and surface lights are off during the handoff.
      if(item.isLight){
        if(root===space.scene&&!space.lights.includes(item))return
        const lamp=item.clone(false)
        if(item===space.lights[0])lamp.castShadow=shadow
        preview.add(lamp)
      }else if(item.isMesh||item.isPoints||item.isLine||item.isSprite)
        preview.add(item.clone(false))
    })
  }
  return preview
}

// Place the live launch complex on a tangent to the transfer globe. The
// booster, weather, station, payload and route get one shared depth buffer.
// All distances below are orbital units after leaving the pad camera.
export function padToOrbit(world,art,flight,hills){
  const {scene,earth,lights}=flight
  const pad=new T.Group()
  pad.name='Pine Ridge orbital tangent'
  const haze=new T.Fog(0,0,1)
  const spaceFog=scene.fog
  const sky=[scene.getObjectByName('Milky Way and interstellar dust'),scene.getObjectByName('Stellar field'),
    earth.getObjectByName('Outer glow')]
  const weather={center:{value:earth.position},radius:{value:41},toEarth:{value:new T.Matrix3()},
    time:{value:0},night:{value:0},coverage:{value:1}}
  const {clouds}=cumulus(pad,weather)
  const globeFrame=hills.parent
  const horizon=hills.position.y
  const start=new T.PerspectiveCamera()
  const groundLights=world.children.filter(o=>o.isLight)
  const ambient=groundLights.find(o=>o.isHemisphereLight)
  const targets=groundLights.filter(l=>l.target&&!l.target.parent).map(l=>l.target)
  const lamps=[]
  art.root.traverse(o=>{if(o.isPointLight)lamps.push(o)})
  const basis=new T.Matrix4()
  return function fly(camera,s,x,t,night,render){
    const u=Math.min(1,s.stageTime/2.8)
    const climb=ease(u,0,.74)
    const catchUp=ease(u,.54,.79)
    const settle=ease(u,.71,1)
    const space=ease(u,.36,.7)
    const rig=Math.max(1,.936/camera.aspect)
    const reach=11.25*rig
    const scale=earth.scale.x/1200
    // Clearance above the planet's distant relief and thin weather shell.
    const normal=V(.084,.73,.68).normalize()
    pad.position.copy(earth.position).addScaledVector(normal,earth.scale.x+.63)
    pad.quaternion.setFromUnitVectors(up,normal)
    pad.scale.setScalar(scale)
    pad.updateMatrix()
    start.aspect=camera.aspect
    const {distance}=touchdownCamera(start,{body:'earth',stageTime:s.recoveryTime??0},x,art.ship,joint,true)
    const a=start.position.clone().applyMatrix4(pad.matrix)
    const orientation=pad.quaternion.clone().multiply(start.quaternion)
    const opening=a.clone().add(V(0,0,-distance*scale).applyQuaternion(orientation))
    const base=pad.position.clone()
    const nearWing=V(4.4,2.7,3.2).multiplyScalar(Math.sqrt(rig))
    const end=V(0,.324*reach,reach)
    const high=nearWing.clone().sub(base)
    const overhead=new T.Quaternion().setFromRotationMatrix(basis.lookAt(nearWing,base,up))
    const radius=distance*scale*Math.pow(high.length()/(distance*scale),climb)
    // Pull away along the current lens axis. A logarithmic dolly keeps the
    // close decal, entire base and coastline readable at very different scales.
    const center=opening.lerp(base,ease(u,0,.38))
    const heading=orientation.slerp(overhead,ease(u,.01,.54))
    camera.position.set(0,0,radius).applyQuaternion(heading).add(center)
    camera.position.lerp(end,settle)
    const target=center.lerp(V(),catchUp).lerp(V(0,.64,-reach*.94),settle)
    camera.quaternion.copy(heading)
    if(catchUp>0)camera.lookAt(target)
    camera.fov=lerp(lerp(start.fov,59,ease(u,0,.49)),48,settle)
    const focus=lerp(camera.position.distanceTo(target),reach,settle)
    const near=camera.near
    camera.near=lerp(near*scale,near,ease(u,.34,.69))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const height=Math.max(0,camera.position.distanceTo(earth.position)-earth.scale.x-.63)/scale
    const far=height*18
    art.update(t,far)
    weather.radius.value=earth.scale.x+.56
    weather.toEarth.value.setFromMatrix4(basis.makeRotationFromQuaternion(pad.quaternion)).transpose()
    weather.coverage.value=ease(height,9,29)*(1-ease(height,106,315))
    weather.time.value=t
    weather.night.value=night
    clouds.visible=weather.coverage.value>0
    // Change from ground illumination to orbital sunlight as the lens
    // clears the clouds. The route itself stays full size throughout.
    const daylight=lights.map(l=>l.intensity)
    const power=groundLights.map(l=>l.intensity)
    lights.forEach((l,i)=>l.intensity=daylight[i]*space)
    groundLights.forEach((l,i)=>l.intensity=power[i]*(1-space))
    // Hemisphere sources use a direction from the global origin. Directional
    // targets and the attenuation of pad lamps must follow the pad as well.
    const localUp=ambient.position.clone()
    ambient.position.sub(pad.position.clone().applyQuaternion(pad.quaternion.clone().invert()).divideScalar(scale))
    for(const target of targets)world.add(target)
    const bulbs=lamps.map(l=>[l.intensity,l.distance])
    for(const l of lamps){
      l.distance*=scale
      l.intensity*=Math.pow(scale,l.decay)*(1-space)
    }
    const background=scene.background
    // The local night stars sit on a small cylinder above the base. The
    // orbital lens must leave them behind before it clears the ridge.
    const padStars=art.sky.visible
    const starSize=art.sky.material.size
    art.sky.material.size=starSize*scale
    if(height>12)art.sky.visible=false
    const previousSky=sky.map(o=>o.visible)
    if(u<.43){
      for(const item of sky)item.visible=false
      scene.background=world.background
    }
    haze.color.copy(world.background)
    haze.near=focus+scale*(2+height*.65)
    haze.far=focus+scale*(39+height*2)+space*2500
    scene.fog=haze
    pad.add(world,hills)
    hills.position.y=0
    scene.add(pad)
    try{
      render(scene,focus,1-.82*space,space)
    }finally{
      scene.remove(pad)
      pad.remove(world)
      globeFrame.add(hills)
      hills.position.y=horizon
      scene.fog=spaceFog
      scene.background=background
      art.sky.visible=padStars
      art.sky.material.size=starSize
      sky.forEach((o,i)=>o.visible=previousSky[i])
      lights.forEach((l,i)=>l.intensity=daylight[i])
      groundLights.forEach((l,i)=>l.intensity=power[i])
      ambient.position.copy(localUp)
      for(const target of targets)world.remove(target)
      lamps.forEach((l,i)=>{[l.intensity,l.distance]=bulbs[i]})
      camera.near=near
      camera.updateProjectionMatrix()
    }
  }
}
