import * as T from 'three'
import {group} from 'kit'
import {firmament} from 'firmament'
import {station} from 'orbital-hardware'
import {surface} from 'outpost'

import {planet} from 'planets'
import {entryTime} from 'landfall'
import {journey} from 'journey'

export function makeScene(site){
  const scene=new T.Scene(),space=site==='space',mars=site==='mars'
  scene.background=new T.Color(mars?0xecaa7e:0x03091a)
  const key=new T.DirectionalLight(mars?0xffd7ae:0xffebcf,3.75)
  key.position.set(14,24,6)
  if(!space){
    key.castShadow=true
    key.shadow.mapSize.set(2048,2048)
    Object.assign(key.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:.1,far:69})
    key.shadow.normalBias=.028;key.shadow.bias=-.00017
    scene.fog=new T.FogExp2(mars?0xffbc8d:0x969cad,mars?.009:.004)
  }
  const hemi=new T.HemisphereLight(0xd8e6ff,mars?0xf29b65:0x8889ac,1.41)
  const rim=new T.DirectionalLight(0x9edaff,1.61)
  rim.position.set(-6,3,-11)
  scene.add(key,hemi,rim)
  const sky=firmament(scene)
  sky(+mars,0)
  if(site==='moon'){
    const earth=planet(scene,'earth')
    earth.position.set(21,17,-51);earth.scale.setScalar(4.752)
  }
  if(!space)return {scene,update:surface(scene,site),lighting(k){
    sky(+mars,k)
    if(mars)scene.fog.color.setHex(0xffbf94).lerp(new T.Color(0x63394b),k)
    else scene.fog.color.setHex(0x777e92).lerp(new T.Color(0x181c30),k)
    key.intensity=3.75-2.7*k
    hemi.intensity=1.41-.432*k
    if(mars)scene.background.setHex(0xecaa7e).lerp(new T.Color(0x292035),k)
  }}
  // The ISS and its pilot share a rotating local frame. The planet,
  // stars and light sources stay outside that frame.
  const local=group(scene),motion=new T.Matrix4(),rotation=new T.Matrix4()
  const tick=journey(local,station)
  const haze=new T.Color(0xffbb8a),dark=new T.Color(0x30233b),sunset=new T.Color(0xecaa7e)
  const dusk=new T.Color(0x292035),amber=new T.Color(0xf29b65),rock=new T.Color(0x8889ac)
  scene.fog=new T.FogExp2(0xffbc8d,0)
  key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.1,far:74})
  key.shadow.normalBias=.028;key.shadow.bias=-.00017
  key.shadow.camera.updateProjectionMatrix()
  const keyOffset=key.position.clone(),origin=new T.Vector3()
  scene.add(key.target)
  const earth=local.children.find(o=>o.userData.earth)
  scene.add(earth)
  local.matrixAutoUpdate=false
  return {scene,motion,earth,lights:[key,hemi,rim],lighting(){},update(s,t,x,y,night=0){
    const red=s.body==='mars'
    const land=red||s.body==='moon'
    const u=land?entryTime(s):0
    const air=red?T.MathUtils.smoothstep(u,.21,.71):0
    const low=T.MathUtils.smoothstep(u,.6,.98)
    sky(air,night)
    scene.background.setHex(0x03091a).lerp(sunset,air).lerp(dusk,air*night)
    scene.fog.color.copy(haze).lerp(dark,night)
    scene.fog.density=air*(.0027+.0063*low)
    hemi.groundColor.copy(rock).lerp(amber,air)
    hemi.intensity=1.41-.432*night*low
    key.intensity=3.75-2.7*night*low
    if(s.body==='iss'){
      key.intensity=4.14-3.72*night
      hemi.intensity=1.58-.89*night
      rim.intensity=1.74+.52*night
    }else rim.intensity=1.61
    key.color.setHex(red?0xffd7ae:0xffebcf)
    // Keep the station's solar lattice shadow centred on the moving
    // orbital frame. A tight frustum preserves small truss shadows.
    key.castShadow=land||s.body==='iss'
    key.shadow.intensity=s.body==='iss'?.85:T.MathUtils.smoothstep(u,.68,.905)
    tick(s,t,x,y,night)
    motion.identity()
    if(s.body==='iss'&&Number.isFinite(s.progress)){
      const angle=.0036*s.progress+.014*(s.elapsedFlight)
      rotation.makeRotationZ(angle)
      const a=earth.position
      motion.makeTranslation(a.x,a.y,a.z).multiply(rotation)
        .multiply(rotation.makeTranslation(-a.x,-a.y,-a.z))
    }
    const span=s.body==='iss'?10:23
    if(span!==key.shadow.camera.right){
      Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span})
      key.shadow.camera.updateProjectionMatrix()
    }
    origin.set(0,0,0).applyMatrix4(motion)
    key.target.position.copy(origin)
    key.position.copy(origin).add(keyOffset)
    local.matrix.copy(motion)
    local.matrixWorldNeedsUpdate=true
  }}
}
