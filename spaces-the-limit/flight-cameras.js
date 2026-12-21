import * as T from 'three'
import {joint} from 'vessels'

const {lerp,smoothstep}=T.MathUtils
const point=(object,x,y,z)=>object.localToWorld(new T.Vector3(x,y,z))

// The countdown, steam, retracting arms and separation all run on the
// flight clock. These cameras never advance the vehicle or hold up a turn.
function lens(camera,name,fov,eye,target,roll=0){
  camera.position.copy(eye)
  camera.lookAt(target)
  camera.rotateZ(roll)
  camera.fov=fov
  return {name,distance:eye.distanceTo(target)}
}

export function padCamera(camera,base,top,seconds,booth){
  const aim=new T.Vector3(),eye=new T.Vector3()
  const tall=camera.aspect<.97
  let name,fov
  if(seconds<1){
    // Long lens push from across the range, rocket and tower side by side.
    name='Range';fov=30
    const r=Math.max(16.9-1.6*seconds,6.4/camera.aspect)
    eye.set(-.206*r,2.68+seconds*.54,.98*r)
    aim.set(-.38,base+top*.49,0)
  }else if(seconds<2){
    // Sweep over the fairing with the service arms trailing to the right.
    name='Gantry';fov=tall?66:51
    const u=seconds-1
    eye.set(2.55-.39*u,base+top+1.61,.17-.65*u)
    aim.set(-.12,base+top-1.33,0)
  }else{
    // Push in between two deluge monitors, keeping the trench in frame.
    name='Pad';fov=tall?77:46
    const u=seconds-2
    eye.set(-3.32+.86*u,base+1.79-.76*u,3.96-.45*u)
    aim.set(0,base+.49+.13*u,0)
  }
  const shot=lens(camera,name,fov,eye,aim)
  if(booth){
    if(tall)camera.rotateX(-.25)
    else camera.rotateY(-Math.atan(.41*camera.aspect*Math.tan(fov*Math.PI/360)))
  }
  return shot
}

export function launchCamera(camera,x,base,y,seconds){
  const aim=new T.Vector3(),eye=new T.Vector3()
  const tall=camera.aspect<.97
  if(seconds<.62){
    const u=seconds/.62
    eye.set(7.7-u,base+10.95,-4.42-u)
    aim.set(-.42,base+2.3+y,-.12)
    return lens(camera,'01  /  Ignition',tall?65:43,eye,aim)
  }
  if(seconds<1.2){
    // A lens just clear of the blast deflector, under the rising engines.
    const shake=.012*Math.sin(seconds*93)
    eye.set(-.73+shake,base+.11,1.18)
    aim.set(x+shake,base+y+.21,0)
    return lens(camera,'Engine cluster',tall?91:69,eye,aim,shake*.62)
  }
  if(seconds<2.31){
    // Fixed on the seaward face of the mast, never chasing the nose.
    // The service truss stays still as the whole stack passes the lens.
    const tremor=.006*Math.sin(88*seconds)
    eye.set(-3.25,base+5.66,-.82)
    aim.set(x,base+5.11+tremor,0)
    return lens(camera,'02  /  Tower',tall?78:57,eye,aim,tremor)
  }
  if(seconds<3.1){
    // Match ascentCamera exactly at the end of the tracking shot.
    const u=smoothstep(seconds,2.31,3.1),yaw=lerp(-.63,-.4,u),pitch=lerp(-.125,-.36,u)
    const distance=Math.max(11.8+1.2*u,4.7/camera.aspect)/(2*Math.tan(39*Math.PI/360))
    const reach=distance*Math.cos(pitch)
    eye.set(x+reach*Math.sin(yaw),base+y+1.82+distance*Math.sin(pitch),reach*Math.cos(yaw))
    aim.set(x,base+y+1.82,0)
    return lens(camera,'03  /  Tracking',39,eye,aim)
  }
  return null
}

// A chase camera arcs from the hot side of the hull to a position above
// the vehicle. Let the bank and counter-thrust play out against the horizon.
export function reentryCamera(camera,art,h,height){
  const u=smoothstep(Math.log(38500/h),0,Math.log(38500/640))
  const dive=smoothstep(u,.27,1)
  const angle=lerp(39,51,dive),pitch=lerp(.23,.88,dive)
  const yaw=lerp(-1.08,.45,u)
  const span=Math.max(height*1.43+1.65,(height*.48+2.45)/camera.aspect)
  const reach=span/(2*Math.tan(angle*Math.PI/360))
  const aim=point(art.ship.vessel,0,height*.48,0)
  aim.y-=.034*span
  const eye=new T.Vector3(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw))
  eye.multiplyScalar(reach).add(aim)
  return lens(camera,'Reentry chase',angle,eye,aim,-.072*Math.sin(Math.PI*u))
}

// Fixed to the apron, just outside the tower. Convert both ends of the
// sight line from their actual local frames as the landscape moves.
export function groundCamera(camera,art,h,height){
  const eye=point(art.root,.16,1.08,-5.6)
  const aim=point(art.ship.vessel,0,height*.47,0)
  const u=smoothstep(Math.log(640/h),.085,Math.log(640/246))
  const tall=camera.aspect<.97
  const wide=tall?84:73,close=tall?26:height>joint?21:15
  const shot=lens(camera,'Pad tracker',wide*Math.pow(close/wide,u),eye,aim)
  // Leave room below the bells for the exhaust as the lens tightens.
  camera.rotateX(lerp(-.256,-.035,u))
  return shot
}

export function splitCamera(camera,ship,{payload,dt}){
  const {vessel}=ship
  const tall=camera.aspect<.97
  const rim=vessel.userData.jetRadius[0]
  if(dt<.72){
    // Look back down the flank from just outside the payload adapter.
    const eye=point(vessel,-rim-.56,joint+.49+dt*.83,.62)
    const aim=point(vessel,-.16,joint-.38,.055)
    return lens(camera,'Hull cam',tall?91:65,eye,aim,-.45)
  }
  if(dt<1.62){
    // The aft-facing camera travels with the departing upper stage.
    const eye=point(payload,-.46,-.28,.46)
    const aim=point(vessel,0,joint-.52,0)
    return lens(camera,'Aft cam',tall?89:58,eye,aim,-.45)
  }
  if(dt<2.72){
    // Pull back far enough to see the solar arrays and the booster roll
    // apart. The same Earth and clouds remain behind both vehicles.
    const center=point(vessel,0,joint*.63,0)
    const satellite=payload.getWorldPosition(new T.Vector3())
    const span=center.distanceTo(satellite)
    const aim=center.clone().lerp(satellite,tall?.59:.51)
    const eye=aim.clone().addScaledVector(new T.Vector3(-.35,.53,.77),
      Math.max(10.3,(span+3)*1.23,(span+4)*(tall?1.19:1.01)/camera.aspect))
    return lens(camera,'Deployment',48,eye,aim,tall?-.46:.34)
  }
  return null
}
