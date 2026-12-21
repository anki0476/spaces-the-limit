import * as T from 'three'
import {airframe,profile} from 'airframes'
import {trace} from 'bench'
import {landingAttitude,returnAttitude,padBurn} from 'return-attitude'

// Reuse the hangar's edge extraction, including instanced hardware. Keep only
// the lines, with no decal surfaces, lights, shadows or solid rocket materials.
function blueprint(id){
  const vehicle=airframe(id,true,true),body=new T.Group()
  body.rotation.y=.08
  const ink=new T.LineBasicMaterial({color:0x57e9ff,transparent:true,opacity:.34,depthWrite:false,fog:false})
  const detail=ink.clone()
  detail.opacity=.22
  for(const part of vehicle.parts){
    const line=trace(part,9)
    // Tiny fasteners occupy the same pixels at chase-camera distances.
    // Keep the profile readable without turning a lattice into a solid face.
    const vertices=line.geometry.attributes.position.array
    let n=0
    for(let i=0;i<vertices.length;i+=6){
      if(Math.hypot(vertices[i]-vertices[i+3],vertices[i+1]-vertices[i+4],vertices[i+2]-vertices[i+5])<.037)continue
      vertices.copyWithin(n,i,i+6)
      n+=6
    }
    line.geometry.setDrawRange(0,n/3)
    line.material=part.kind==='engines'?detail:ink
    line.renderOrder=12
    line.position.copy(part.obj.parent.position)
    body.add(line)
  }
  const exhaust=new T.Group()
  const burn=new T.LineBasicMaterial({color:0x98feff,transparent:true,opacity:.75,depthWrite:false,fog:false})
  const points=[]
  for(const [x,z,r] of profile(id).engines){
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2
      points.push(x+r*Math.cos(angle),0,z+r*Math.sin(angle),x,-r*9, z)
    }
  }
  function plume(vertices){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const line=new T.LineSegments(geo,burn)
    line.renderOrder=13
    exhaust.add(line)
    return line
  }
  const cluster=plume(points),brake=plume([-.17,0,0,0,-1.1,0,.17,0,0,0,-1.1,0,0,0,0,0,-1.25,0])
  body.add(exhaust)
  return {body,exhaust,cluster,brake,ink,detail,burn}
}

const smooth=T.MathUtils.smoothstep
export function ghostModel(world){
  const group=new T.Group(),cache=new Map(),lane=new T.Vector3()
  group.name='Previous flight'
  group.visible=false
  world.add(group)
  let vehicle
  function prepare(id){
    if(!cache.has(id))cache.set(id,blueprint(id))
    const next=cache.get(id)
    if(vehicle!==next){
      group.clear()
      vehicle=next
      group.add(vehicle.body)
      group.userData.model=id
    }
  }
  function hide(){group.visible=false}
  const skyInk=new T.Color(0x00639e),spaceInk=new T.Color(0x57e9ff)
  function pose(s,g,camera,altitude,deck,night){
    if(!g||!vehicle||g.phase==='done'&&!g.success){hide();return}
    group.visible=true
    const dark=Math.max(night,smooth(s.h,3100,17500))
    vehicle.ink.color.lerpColors(skyInk,spaceInk,dark)
    vehicle.detail.color.copy(vehicle.ink.color)
    vehicle.burn.color.lerpColors(skyInk,spaceInk,dark)
    // Both flights use the same compressed pad scale. Far above the clouds
    // the camera tracks the player, so show separation on a log altitude scale.
    const high=h=>Math.log(Math.max(1,h/180))
    const x=g.x*.25*(1-smooth(g.h,180,3200))
    const y=altitude(g.h)+3.2*(high(g.h)-high(s.h))
    const attitude=returnAttitude(g),a=-landingAttitude(g).tilt,b=a+(attitude?.angle||0)
    group.rotation.z=b
    group.position.set(x+2.72*(Math.sin(b)-Math.sin(a)),deck+y+2.72*(Math.cos(a)-Math.cos(b)),0)
    // Race beside the pilot even through a change of camera. Lose the visual
    // offset at touchdown so the true pad position and drift are visible.
    lane.setFromMatrixColumn(camera.matrixWorld,0)
    lane.y=0
    const separation=g.phase==='return'||g.phase==='done'?smooth(g.h,0,14):1
    group.position.addScaledVector(lane.normalize(),separation*(camera.aspect<.8?1.93:2.52))
    const boost=g.phase==='ascent',power=g.power||padBurn(g)
    vehicle.exhaust.visible=power>0
    vehicle.cluster.visible=boost
    vehicle.brake.visible=!boost
    vehicle.exhaust.scale.y=power*(.97+.08*Math.cos(g.time*46))
  }
  return {prepare,pose,hide}
}
