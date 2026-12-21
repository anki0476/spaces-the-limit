import * as T from 'three'
import {PANEL_TIMES} from 'horizon-physics'
import {model} from 'hardware'
import {white,steel,ink,flame,mint} from 'forms'

const {lerp,smoothstep:ease,clamp}=T.MathUtils

// The shields and telemetry fin ride with the lander from separation.
// Every pose is derived from simulation time, including after a retry.
export function makeBreakup(frame,body,site){
  const fittings=[]
  for(const side of [1,-1]){
    const shield=model(frame,c=>{
      c.box(.43,.46,.067,steel,0,0,0,{r:.018})
      c.box(.4,.434,.063,white,0,0,.03,{r:.021})
      c.box(.406,.085,.012,flame,0,.064,.064)
      c.box(.211,.065,.021,ink,0,-.073,.065)
      for(const x of [-.155,.155])for(const y of [-.17,.17])c.blob(.017,ink,x,y,.062)
    })
    shield.name='Thermal shield '+side
    fittings.push({obj:shield,anchor:new T.Vector3(.68*side,.87,.68),yaw:.785*side,delay:PANEL_TIMES[side>0?0:1],side})
  }
  const fin=model(frame,c=>{
    c.cyl(.036,.064,.31,steel,0,.135,0)
    c.box(.35,.19,.09,ink,0,.308,0,{r:.018})
    c.box(.305,.154,.101,white,0,.318,0)
    c.box(.082,.158,.11,flame,-.073,.318,0)
    c.blob(.041,mint,.13,.428,0)
  })
  fin.name='Telemetry fin'
  fittings.push({obj:fin,anchor:new T.Vector3(.32,2.21,.17),yaw:.24,delay:PANEL_TIMES[2],side:1})
  const inverse=new T.Matrix4()
  // A curve from each moving mount to the apparent centre of the lens.
  // Begin with a short lift toward the camera, then accelerate away into
  // depth. Keep the screen-space endpoint tied to Vesper in portrait too.
  function pull(obj,u,sway,aspect,height,x,y,radius){
    if(u>=1){obj.visible=false;return}
    const p=obj.position,depth=-p.z,scale=height*depth
    const k=u*(.27+.73*u),arch=4*u*(1-u)
    const sx=lerp(p.x/scale,(x-.5)*aspect,k)+sway*arch*Math.min(aspect,1)
    const sy=lerp(p.y/scale,.5-y,k)+arch*(radius*.65+.062)
    const z=depth*(1-.31*arch+u**4*6.9)
    p.set(sx*height*z,sy*height*z,-z)
    obj.rotateZ(-u*(sway>0?5.2:-4.2)).rotateX(u*u*7).rotateY(3*u)
    obj.scale.multiplyScalar((1-ease(u,.78,1))*(1+.14*arch))
  }
  return (h,camera,x,y,radius)=>{
    const height=2*Math.tan(camera.fov*Math.PI/360)
    const age=h.stage==='boarding'?h.stageTime:h.crew?6:0
    body.updateMatrix()
    for(const {obj,anchor,yaw,delay,side} of fittings){
      const u=clamp((age-delay)/2.03,0,1)
      obj.visible=body.visible&&u<1
      if(!obj.visible)continue
      obj.position.copy(anchor).applyMatrix4(body.matrix)
      obj.quaternion.copy(body.quaternion)
      obj.rotateY(yaw)
      obj.scale.copy(body.scale)
      if(u>0)pull(obj,u,side*.13,camera.aspect,height,x,y,radius)
    }
    if(h.capture==='crew'){
      site.shadow.visible=false
      pull(body,clamp(h.stageTime/3.62,0,1),-.072,camera.aspect,height,x,y,radius)
    }else if(h.capture==='mira'&&h.stageTime>.96){
      const {actor,shade}=site.crew
      shade.visible=false
      site.base.updateMatrix()
      actor.position.applyMatrix4(site.base.matrix)
      pull(actor,clamp((h.stageTime-.96)/2.76,0,1),-.108,camera.aspect,height,x,y,radius)
      actor.position.applyMatrix4(inverse.copy(site.base.matrix).invert())
    }
  }
}
