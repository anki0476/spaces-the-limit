// Project the subject into the open space beside (or above) the results.
// Tilt the lens after positioning the camera. Translating down to compose
// a tall frame would drive a deck-level camera through the launch pad.
function compose(camera,x,y,z,span,bearing,elevation,fov){
  const a=camera.aspect,tall=a<1.2
  const half=Math.tan(fov*Math.PI/360),distance=span/(2*half)
  const reach=distance*Math.cos(elevation)
  camera.position.set(x+reach*Math.sin(bearing),y+distance*Math.sin(elevation),z+reach*Math.cos(bearing))
  camera.fov=fov
  camera.lookAt(x,y,z)
  const tilt=Math.atan((tall?.36:.06)*half)
  camera.rotateY(Math.atan((tall?0:-.34*a)*half*Math.cos(tilt)))
  camera.rotateX(-tilt)
  return distance*Math.cos(tilt)
}

// Use the mission clock for cuts and movement. Pausing, skipping to the next
// stage and replaying never leave a timer attached to an earlier vehicle.
export function touchdownCamera(camera,s,x,ship,height,animate){
  const t=animate?s.stageTime:7
  const cut=t<2.35?0:t<4.7?1:2
  const f=Math.min(1,(t-cut*2.35)/(cut===2?2.3:2.35))
  // A dolly carries momentum through the first two cuts. The final crane
  // shot decelerates to a fixed composition for the rest of the results.
  const u=cut===2?1-(1-f)**2:.65*f+.35*f*f*(3-2*f)
  const a=camera.aspect,tall=a<1.2
  function shoot(label,cx,cy,cz,h,width,yaw,pitch,lens){
    const span=Math.max(h*(tall?1.86:1),width/a)
    const distance=compose(camera,cx,cy,cz,span,yaw,pitch,lens)
    return {distance,name:animate?'0'+(5+cut)+'  /  '+label:''}
  }
  if(s.body==='iss'){
    // The caller applies the orbital transform after composing locally.
    // The two crew windows face the gap between the station's arrays.
    const cx=s.x*.61
    if(!cut)return shoot('Capture',cx*.5,.62,0,3.68+.4*u,3.24,-.88+.44*u,-.14+.16*u,32)
    if(cut===1)return shoot('Crew',cx,.432,.53,1.07-.15*u,1.95,.27-.41*u,.09+.07*u,23)
    return shoot('Station',0,1.36,0,11.4+3.3*u,16.7,.63-.47*u,.18+.2*u,36)
  }
  if(s.body!=='earth'){
    const mars=s.body==='mars'
    if(!cut)return shoot('Surface',x,2.28,0,4.21+.49*u,5.45,.29-.48*u,.18+.19*u,35)
    if(cut===1){
      if(mars)return shoot('Rover',x-1.59,1.34,2.16,1.48+.21*u,1.97,-.83+.54*u,.37+.205*u,29)
      return shoot('Cabin',x,2.64,.35,2.8-.48*u,4.2,-.85+.43*u,.12-.17*u,27)
    }
    return shoot('Outpost',x,2.1,0,5.38+1.95*u,6.6,.08+.41*u,.28+.28*u,34)
  }
  const base=ship.vessel.position.y
  if(!cut){
    // Skim the struts and the last of the landing plume.
    return shoot('Landing',x,base+.71+.15*u,0,2.56+.36*u,tall?3.4:5.44,-.66+.49*u,tall?.01:-.064+.036*u,38)
  }
  if(cut===1){
    const ink=ship.vessel.getObjectByName('Vehicle markings')
    if(ink.visible){
      // Follow the fitted tank's curved decal, including the different
      // radius, rotation and height of each of the seven rocket designs.
      const center=ink.getWorldPosition(camera.position.clone())
      const normal=ink.getWorldDirection(camera.position.clone())
      const {radiusTop:r,thetaLength:arc,height:h}=ink.children[0].geometry.parameters
      center.addScaledVector(normal,r)
      const width=2*r*Math.sin(arc/2)
      const yaw=Math.atan2(normal.x,normal.z)-.24+.39*u
      return shoot('Callsign',center.x,center.y,center.z,h*(1.12-.12*u),
        width*(tall?2.15:4.16)*(1.09-.09*u),yaw,.09-.15*u,23)
    }
    // A bare hull gets an overhead orbit instead of a blank close-up.
    return shoot('Overhead',x,base+height*.55,0,7.6-.8*u,5.72,1.73-.63*u,1.19-.29*u,36)
  }
  const yaw=-.92+.61*u+Math.min(0,x)*.18
  return shoot('Pine Ridge',x,base+.47*height,0,height*(1.37+.27*u),6.41,
    yaw,.063+.31*u,29)
}
