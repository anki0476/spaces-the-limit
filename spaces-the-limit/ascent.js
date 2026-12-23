import * as T from 'three'
import {group} from 'kit'
import {model} from 'hardware'
import {planet} from 'planets'
import {earthscape} from 'earthscape'
import {skylight} from 'skylight'
import {cometPass} from 'comets'
import {joint,lander,crew} from 'vessels'
import {drive,jet} from 'journey'

const ease=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
const rad=Math.PI/180
const through=(h,a,b)=>ease(Math.log1p(h),Math.log1p(a),Math.log1p(b))

// Staging is timed in real seconds. Do not use simulated height here: the
// flight clock accelerates when the payload clears the booster.
function sinceSplit(s){
  if(!s.separated)return 0
  if(s.phase==='separation')return s.stageTime
  return s.phase==='coast'?2.35+s.stageTime:10
}

function staging(parent,ship){
  const payload=group(parent)
  payload.name='Transfer payload'
  payload.visible=false
  const module=model(payload,lander),capsule=model(payload,crew),wings=model(payload,drive)
  const engine=jet(group(wings,0,-.74,0),.91)
  const {vessel,nose}=ship
  const attach=new T.Vector3()
  return (s,base,t)=>{
    if(!s){payload.visible=false;return}
    const dt=sinceSplit(s)
    const tilt=(s.separated?s.releasePitch*(1-ease(dt,.18,2.36)):s.pitch)*rad
    // Rotate about the tank centre. The engine bells move in the opposite
    // direction to the nose when the player starts the gravity turn.
    vessel.rotation.z=-tilt
    vessel.position.set(-2.7*Math.sin(tilt),base+2.7*(1-Math.cos(tilt)),0)
    nose.visible=dt<4.8
    nose.position.set(0,joint,0)
    nose.rotation.set(0,.08,0)
    payload.visible=s.separated&&dt<4.8
    if(!payload.visible)return
    const a=s.releasePitch*rad,sin=Math.sin(a),cos=Math.cos(a)
    const d=joint-2.7
    attach.set(d*sin,base+2.7+d*cos,0)
    // The spent shell separates sideways, turning away from the flight line.
    const lateral=dt*(.77+dt*2.93)
    const forward=dt*1.12
    nose.position.copy(attach).addScaledVector(new T.Vector3(-cos,sin,-.49),lateral)
    nose.position.x+=sin*forward;nose.position.y+=cos*forward
    nose.position.sub(vessel.position).applyAxisAngle(rollAxis,tilt)
    nose.rotation.set(.86*dt,.08+dt*.65,tilt-a+1.38*dt)
    module.visible=s.mission!==3;capsule.visible=!module.visible
    const deploy=ease(dt,.06,1.36),turn=ease(dt,.55,2.48)
    const push=Math.max(0,dt-1.72)
    const travel=dt*1.48+.26*dt*dt+8.7*push*push
    payload.position.copy(attach)
    payload.position.x+=sin*travel
    payload.position.y+=cos*travel+.86*turn
    payload.position.z+=1.95*ease(dt,.26,1.8)+push*push*4.65
    payload.rotation.set(.79*ease(dt,.26,1.8),-.26*deploy,-a+.28*turn)
    payload.scale.setScalar(.14+.68*deploy)
    wings.scale.x=.21+.79*ease(dt,.62,1.62)
    engine(ease(dt,.88,1.44),t)
    return {payload,dt}
  }
}
const rollAxis=new T.Vector3(0,0,1)

// Anchor the exposure to the flight, so a replay seek and a booth cut
// reproduce the same light. At cutoff the staging clock drops to 1x.
function solarFlare(s){
  if(s.phase==='staging')return 1-ease(s.stageTime,0,1.2)
  if(s.phase!=='ascent'&&!(s.mission===1&&s.phase==='coast'))return 0
  const height=s.h/Flight.KARMAN
  const rise=ease(height,s.mission===1?.66:.81,1)
  return rise*(1-ease(height,1,1.95))*ease(s.vy,0,460)
}

// The launch pad, watershed, land atlas and weather have permanent positions
// in this frame. Move the entire frame relative to the full-size vehicle.
// A bounded camera-relative scale keeps the depth buffer precise at apogee.
const R=1200
export function earthProfile(h,y){
  // At the handoff to manual recovery the flight and pad cameras have
  // identical scale and altitude. Avoid disturbing pad-level parallax.
  const up=Math.max(0,h-180)
  const height=y+.021*up/(1+up/151000)
  const scale=540/(540+height*ease(h,180,530))
  return {up,height,scale}
}
export function earthFlight(world,art){
  const {root,ship,sky}=art
  const layer=group(world)
  layer.name='Pine Ridge to orbit'
  const frame=group(layer)
  frame.name='Earth reference frame'
  const earth=planet(frame,'earth',true)
  earth.scale.setScalar(R)
  const hills=earthscape(frame)
  hills.position.y=R+2
  const skyPass=skylight(layer)
  const comets=cometPass(layer)
  const offset=new T.Vector3(),tilt=new T.Quaternion(),axis=new T.Vector3(1,0,0)
  const separate=staging(layer,ship)
  const horizon=new T.Color(0x98c7e6),midnight=new T.Color(0x193454)
  let active=false
  layer.visible=false
  function leave(night){
    if(!active)return
    active=false
    layer.visible=false
    comets(null)
    separate(null)
    sky.visible=night>.32
    root.position.set(0,0,0)
    root.quaternion.identity()
    root.scale.setScalar(1)
    root.visible=true
    ship.nose.position.set(0,joint,0)
    ship.nose.rotation.set(0,.08,0)
    world.fog.color.copy(world.background)
  }
  function update(s,t,night,y,profile,attitude,tracking){
    active=true
    layer.visible=true
    const h=s.h,base=1.025+y
    // The altitude axis is compressed for arcade flight, but always moves
    // outward, even when the engine cuts out. No separate orbit backdrop.
    const {up,height,scale}=profile
    const range=R+height+3.025
    // Follow the pitch-over in the rocket's tracking frame. Allow the limb
    // to fall through the frame as the view opens onto the day side.
    const dip=Math.acos(R/range)
    const turn=(dip-.465)*ease(dip,.465,.76)
    // Keep the surface moving beneath the stack after the ascent clock
    // drops to real time. Tangential speed survives engine cutoff.
    const downrange=s.cutoffTime==null?0:s.orbitalSpeed*(s.time-s.cutoffTime)
    const east=s.mission===1?0:.62*(1-Math.exp(-up/103000))
      +.14*(1-Math.exp(-downrange/9200))*ease(h,46000,99000)
    tilt.setFromAxisAngle(axis,turn)
    frame.quaternion.copy(tilt)
    frame.rotateZ(east)
    frame.scale.setScalar(scale)
    frame.position.set(0,-range*scale,0).applyQuaternion(tilt)
    frame.position.y+=base
    // The district also belongs to the menu, so copy the tangent transform
    // instead of moving it out of its existing scene graph.
    offset.set(0,(R+2)*scale,0).applyQuaternion(frame.quaternion)
    root.position.copy(frame.position).add(offset)
    root.quaternion.copy(frame.quaternion)
    root.scale.copy(frame.scale)
    root.visible=true
    sky.visible=false
    ship.shadow.visible=h<165
    ship.fire.visible=false
    // Altitude Run keeps the nose, steering and cross-range from art.pose().
    const staging=s.mission!==1?separate(s,base,t):null
    if(attitude){
      // Add the bank around the tank centre, keeping the pilot's existing
      // steering pose and the detached stage's shorter lever arm.
      const {vessel}=ship, pivot=s.separated?joint*.5:2.72
      const a=vessel.rotation.z,b=a+attitude.angle
      vessel.position.x+=pivot*(Math.sin(b)-Math.sin(a))
      vessel.position.y+=pivot*(Math.cos(a)-Math.cos(b))
      vessel.rotation.z=b
    }
    const fog=world.fog.color
    fog.copy(world.background).lerp(horizon,ease(h,130,2700)*(1-night)).lerp(midnight,night)
    skyPass(h,base,t,night,frame,R,fog,tracking?solarFlare(s):0)
    return staging
  }
  return {update,leave,hills,comets}
}

// Match the last tracking frame exactly, then swing up and around the
// stack. The player's pitch is visible throughout the steering window.
export function ascentCamera(s,base,frame,x=0,track=0,aspect=1){
  const h=s.h,dt=sinceSplit(s)
  const initial=through(h,54,548)
  const bank=through(h,520,24300)
  const orbit=through(h,11800,100000)
  const reveal=ease(dt,0,2.26)*(1-ease(dt,2.28,3.99))
  const coast=ease(h,106000,357000)
  const released=ease(dt,0,2.33)
  // Let the horizon come into view for the correction. The lens stays
  // level as the airframe swings, then rises to meet the onboard mount.
  const pitch=lerp(lerp(-.36,.963,initial)-.339*through(h,701,6900)
    -.226*through(h,7600,85000)+.065*coast,.34,track)
  const yaw=-.4-.17*initial+.77*bank-.44*orbit+.21*released
  const height=lerp(13-1.2*initial+2.08*bank+3.38*reveal,s.separated?9.75:11.65,track)
  const aim=1.82+.87*initial+1.09*reveal-.43*released
  if(s.mission===1){
    // An unbroken tracking shot, opening to a wide view of the coast arc.
    // Velocity moves the camera around the stack even at the very top.
    const space=through(h,36000,250000)
    const sweep=through(h,8000,172000)*Math.tanh(-s.vy/1150)
    const wide=space*(1-.25*sweep*sweep)
    frame(x+.45*wide,base+aim+.52*wide,height+6.6*wide,4.7+2.01*initial+3*wide,
      pitch+.109*space+.029*sweep,39+6*initial-5*orbit+3*wide,yaw+.19*sweep+.092*orbit)
    return
  }
  // Give the nose room before cutoff, then let the stack overtake the
  // tracking camera. The ordinary altitude mapping is nearly flat at
  // 100 km. Use metres travelled along both axes in this closer view.
  const lead=ease(h,52000,99000)*(1-ease(dt,0,2.3))
  // Before cutoff, estimate time to 100 km on the accelerated launch
  // clock. Blend into the actual coast without a step in camera speed.
  const beforeCutoff=s.cutoffTime==null
  const seconds=beforeCutoff?1.2*Math.tanh((h-100000)/Math.max(1,1.2*s.vy*s.warp)):s.time-s.cutoffTime
  const rise=beforeCutoff?s.vy*seconds:h-s.cutoffHeight
  const across=s.orbitalSpeed*seconds
  const horizontal=lead*Math.min(1,aspect)*2.6*Math.tanh((across-2150)/5100)
  const vertical=lead*1.65*Math.tanh((rise-1550)/4900)
  const sweep=lead*Math.tanh(across/7600)
  frame(2.25*reveal-horizontal,base+aim-vertical,height,
    4.7+2.01*initial+4.9*reveal+lead*2.95,pitch-.092*sweep,39+6*initial-5*orbit,yaw-.245*sweep)
}
