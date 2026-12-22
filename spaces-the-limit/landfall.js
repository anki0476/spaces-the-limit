import * as T from 'three'
import {group,live} from 'kit'
import {glow,pi,tau} from 'studio'
import {planet} from 'planets'
import {hinterland} from 'hinterland'
import {surface} from 'outpost'

const {lerp,smoothstep:ease}=T.MathUtils
const radius=1200
const orbitalScale=17/radius
const orbitDistance=Math.hypot(35,2)
const captureHeight=orbitDistance/orbitalScale-radius

// Exhaust scours the pad. Dust hangs in the Martian air, while grains on
// the Moon follow individual arcs and immediately settle in the vacuum.
function downwash(base,body){
  const mars=body==='mars'
  const lamp=new T.PointLight(0x83ddff,0,4.4,1.6)
  const plume=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({
    color:mars?0xffc289:0xd2d8e3,transparent:true,depthWrite:false
  }),96)
  plume.frustumCulled=false
  base.add(lamp,plume)
  const matrix=new T.Matrix4()
  let last=0,push=0
  return (s,t,x,y)=>{
    lamp.intensity=0
    plume.visible=false
    if((s.phase!=='return'&&s.phase!=='done')||s.h>22){push=0;return}
    const dt=Math.min(.16,Math.max(0,t-last))
    last=t
    const thrust=s.power*(1-ease(y,.6,3.8))
    lamp.position.set(x,1.15+Math.min(1.22,y*.6),0)
    lamp.intensity=thrust*2.36
    push=Math.max(thrust,push*Math.exp(-(mars?2.41:5)*dt))
    if(s.phase==='done'&&s.h<.1)push=Math.max(push,Math.max(0,1-s.stageTime*(mars?1.37:2.37))*.85)
    if(push<.038)return
    plume.visible=true
    plume.material.opacity=(mars?.125:.65)*push
    for(let i=0;i<plume.count;i++){
      const age=(t*(mars?.92:1.34)+i*.38197)%1,a=i*2.4
      const spread=.32+(1.2+i%9*.24)*age
      const size=Math.sin(Math.PI*age)*(mars?.112+.031*(i%6):.018+.004*(i%3))
      const altitude=mars?.069+age*(.123+i%6*.074):.046+age*(1-age)*(.33+i%7*.112)
      matrix.makeScale(size*(mars?1.77:1.24),size*.81,size)
      matrix.setPosition(x+Math.cos(a)*spread+(mars?.53*age:0),1.034+altitude,Math.sin(a)*spread)
      plume.setMatrixAt(i,matrix)
    }
    plume.instanceMatrix.needsUpdate=true
  }
}

export function entryTime(s){
  return s.phase==='approach'?Math.min(1,s.stageTime/Flight.entryDuration(s)):+s.arrived
}

// The planet, the crater field and the landing site share one transform.
// The origin is the centre of the pad. Keep the spacecraft near the origin
// of the renderer while the local tangent plane rolls underneath it.
export function landingSite(parent,body){
  const terrain=group(parent)
  terrain.name=body+' landing site'
  const globe=planet(terrain,body,true)
  globe.position.y=-radius
  globe.rotation.set(-pi/2,1.36,0,'YXZ')
  globe.scale.setScalar(radius)
  const district=group(terrain)
  hinterland(district,body)
  const base=group(district)
  const animate=surface(base,body,false)
  const dust=downwash(base,body)
  function place(s,t,frame,x,y,left){
    const u=entryTime(s)
    const scale=Math.exp(Math.log(orbitalScale)*Math.pow(1-u,1.72))
    const entry=s.phase==='approach'
    // Logarithmic altitude gives the flight a long horizon and a gradual
    // change in scale. The endpoint is the playable landing height.
    const final=entry?1.029+.25*s.terminal.h/(1+.014*s.terminal.h):1.029+y
    const height=!s.arrived?captureHeight:entry?
      final*Math.pow(captureHeight/final,1-s.entryProgress):final
    // Lift the flyover above the crater rims and plateau edges, easing
    // back to pad height only once we're inside the basin.
    const clearance=48*ease(u,.29,.55)*(1-ease(u,.535,.883))
    const range=(radius+height+clearance)*scale
    const radial=Math.atan2(35,2)*Math.pow(1-u,3.18)
    const arc=2.12*Math.pow(1-u,2.59)
    const centre=frame.position
    const a=ease(u,0,.4)
    centre.set(lerp(s.side,x,a),final*ease(u,.39,.95),0)
    terrain.scale.setScalar(scale)
    terrain.rotation.x=radial-arc
    // The transform's origin is the pad, one radius above the centre.
    terrain.position.set(.6*(1-a),
      centre.y-range*Math.cos(radial)+radius*scale*Math.cos(terrain.rotation.x),
      -left*.78-range*Math.sin(radial)+radius*scale*Math.sin(terrain.rotation.x))
    // The landing site starts on the far side of the globe.
    district.visible=s.arrived||left<45
    base.visible=s.arrived
    if(base.visible){animate(s,t,x,y);dust(s,t,x,y)}
    return u
  }
  return {terrain,place}
}

export function entryCamera(camera,s,x,frame,still=false){
  const u=entryTime(s),mars=s.body==='mars'
  const start=camera.clone()
  const height=1.029+.25*s.terminal.h/(1+.014*s.terminal.h)
  const a=ease(u,0,.4)
  const shipX=lerp(s.side,x,a),shipY=height*ease(u,.39,.95)
  const bank=still?0:Math.sin(pi*ease(u,.015,.84))
  const sweep=(mars?1:-1)*bank
  const descent=ease(u,.51,.975)
  const pitch=.195+.052*bank+.713*ease(u,.255,.795)
  const view=8.5+.44*bank+6.3*ease(u,.52,.872)
  frame(shipX,shipY+.73,view,5.65,pitch,45-5*descent,sweep*.77)
  camera.rotateZ(sweep*.047)
  const enter=ease(u,0,.24)
  camera.position.lerp(start.position,1-enter)
  camera.quaternion.slerp(start.quaternion,1-enter)
  camera.fov=lerp(start.fov,camera.fov,enter)
  const follow=camera.clone()
  const landingY=height-1.029
  frame(x*.42,2.89+.443*landingY,11.8+1.21*landingY,Math.max(9,8.4+1.4*Math.abs(x)),.438)
  // Move the final composition with the ship; interpolate in the vehicle
  // frame so the pilot stays in view throughout the pullback.
  camera.position.y+=shipY-height
  camera.position.lerp(follow.position,1-descent)
  camera.quaternion.slerp(follow.quaternion,1-descent)
  camera.fov=lerp(follow.fov,camera.fov,descent)
  return camera.position.distanceTo(new T.Vector3(shipX,shipY+.7,0))
}

// The Mars shock layer wraps the leading heat shield, then streams
// rearward. On the airless Moon only the descent engines fire.
export function entryEffects(ship){
  const shield=group(ship)
  const heat=new T.PointLight(0xff4b14,0,6,1.65)
  heat.position.set(0,.17,-1.45)
  shield.add(heat)
  const ribbons=[]
  const flameShape=new T.CylinderGeometry(.14,1,1,8,5,true)
  const vertex=flameShape.getAttribute('position')
  const colors=[]
  for(let i=0;i<vertex.count;i++){
    const h=vertex.getY(i)+.5
    colors.push(1,1-.76*h,1-h,(1-h)**1.7)
  }
  flameShape.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  for(let i=0;i<30;i++){
    const a=tau*i/30
    const m=glow(i%3?0xff5a0e:0xffc144,2.6)
    m.vertexColors=true;m.transparent=true;m.depthWrite=false;m.blending=T.AdditiveBlending
    const jet=live(shield,flameShape,m,0,0,0)
    jet.renderOrder=6
    ribbons.push({jet,a})
  }
  const ring=live(shield,new T.TorusGeometry(1.07,.083,10,48),glow(0xff7e25,3.6),0,.14,0,{rx:pi/2})
  ring.material.transparent=true;ring.material.depthWrite=false
  return (s,t,u)=>{
    const power=s.body==='mars'?ease(u,.19,.39)*(1-ease(u,.46,.65)):0
    shield.visible=power>.001
    if(!shield.visible)return
    heat.intensity=power*11
    ring.material.opacity=power*.83
    for(let i=0;i<ribbons.length;i++){
      const {jet,a}=ribbons[i]
      const length=(1.31+.813*Math.sin(i*63)+.46*Math.sin(t*23+i))*power
      const d=1.06+.17*length
      jet.position.set(Math.sin(a)*d,.12+length*.5,Math.cos(a)*d+.34*length)
      jet.rotation.set(.61+.32*Math.cos(a),0,-.31*Math.sin(a))
      jet.scale.set(.245,length*1.55,.229)
      jet.material.opacity=power*(.64+.17*Math.sin(t*19+i))
    }
  }
}
