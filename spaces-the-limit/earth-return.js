import * as T from 'three'
import {earthProfile} from 'ascent'
import {ORBIT_HEIGHT} from 'horizon-physics'

const {smoothstep:ease,lerp}=T.MathUtils

// A narrow shock front under the feet, with hotter strands peeling up
// along the sides. It stays attached to the lander as it banks.
function heatShield(){
  const uniforms={time:{value:0},heat:{value:0}}
  const shell=new T.Mesh(new T.CylinderGeometry(1,1,1,40,26,true),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying vec2 flow;
      void main(){
        float u=uv.y,a=uv.x*6.283185;
        float wave=sin(a*13.+u*5.-time*8.)+.45*sin(a*19.-u*13.+time*11.);
        vec3 p=position;
        p.xz*=(1.64+.83*u+.065*wave)*smoothstep(-.18,.13,u);
        p.y=-.22+u*(4.3+.55*wave);
        flow=vec2(a,u);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time,heat;
      varying vec2 flow;
      void main(){
        float u=flow.y,a=flow.x;
        float ripple=.55+.3*sin(19.*a-10.*u+6.*time)+.15*sin(37.*a+22.*u-10.*time);
        float lip=exp(-abs(u-.115)*22.);
        vec3 tint=mix(vec3(1.,.12,.018),vec3(1.85,.83,.27),lip);
        gl_FragColor=vec4(tint,heat*(lip+.56*ripple)*(1.-smoothstep(.1,.98,u)));
      }`
  }))
  shell.material.forceSinglePass=true
  shell.frustumCulled=false
  shell.name='Pine Ridge · shock layer'
  return shell
}

export function makeEarthReturn({world,art,camera,renderer,render,prepareExit,altitude}){
  const orientation=new T.Quaternion(),tilt=new T.Euler(),target=new T.Vector3()
  let shell
  return (h,body,transit,motion,view,night)=>{
    const tunnel=h.stage==='homeJump',done=h.stage==='won',crash=h.stage==='lost'
    const t=h.time+((done||crash)?h.stageTime:0)
    const meters=tunnel?ORBIT_HEIGHT:h.alt
    const y=altitude(meters),x=tunnel?0:.25*h.offset*(1-ease(meters,120,2200))
    const high=meters>180,alt=1.025+y,profile=earthProfile(meters,y)
    const sky=ease(meters,115,1830)
    const orbit=ease(Math.log(1+meters),Math.log(1400),Math.log(165000))
    const exit=tunnel?ease(h.jumpAge,6.84,9):1
    const heat=ease(meters,4500,24000)*(1-ease(meters,55000,105000))
    const settle=done?ease(h.stageTime,0,2.35):crash?ease(h.stageTime,0,1.35):0
    const flight=prepareExit()
    if(!high)flight.leave(night)
    // Reuse the same curved Earth, clouds and actual launch complex. The
    // booster was recovered earlier, so only the returning rover occupies 01.
    art.pose({x,y,separated:true,touchdown:done?h.stageTime:null,crash},t)
    if(high)flight.update({mission:1,phase:'entry',h:meters},t,night,y,profile,null,false)
    art.update(motion?t:2.5,meters)
    const air=ease(meters,55,908),base=1-ease(meters,0,155)
    const cinematic=motion&&(!view||view==='cinematic')
    const width=lerp(7.8,4.5,settle)+Math.abs(x)*1.5*(1-settle)
    const span=lerp(8.2+.83*y,13,air)
    const height=lerp(span,done?5.05:6.8,settle)
    camera.far=high?3800:360
    camera.fov=lerp(40,48,air)
    camera.up.set(0,1,0)
    const pitch=lerp(.44+.27*(1-base),.72,orbit)-.14*settle
    const yaw=cinematic?.46*Math.sin(Math.PI*orbit)-.12*air+.58*settle:0
    let distance=Math.max(height,width/camera.aspect)/(2*Math.tan(camera.fov*Math.PI/360))
    target.set(x*lerp(.41,1,sky+settle),lerp(alt+1-y*.45,alt+1,air),0)
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(distance).add(target)
    camera.lookAt(target)
    // Match the outbound chase camera in the tunnel. Move continuously
    // from camera-relative coordinates to pad coordinates through the gate.
    if(tunnel){
      // Keep the chase shot's exact silhouette while moving it inside the
      // weather renderer's foreground plane, even on tall phone screens.
      const scale=distance/-body.position.z
      body.position.multiplyScalar(scale)
      body.scale.multiplyScalar(scale)
      body.position.applyQuaternion(camera.quaternion).add(camera.position)
      body.quaternion.premultiply(camera.quaternion)
    }
    target.set(x,alt,0)
    const bank=cinematic?-.24*Math.sin(orbit*3.6)+.038*heat*Math.sin(t*8):0
    const tip=crash?ease(h.stageTime,0,.65):0
    orientation.setFromEuler(tilt.set(-.54*orbit-.18*heat,.38*orbit,
      bank-.095*h.steer*ease(meters,0,4)-1.19*tip,'YXZ'))
    if(tunnel){
      body.position.lerp(target,exit)
      body.quaternion.slerp(orientation,exit)
      body.scale.setScalar(lerp(body.scale.x,.91,exit))
    }else{
      body.position.copy(target)
      body.quaternion.copy(orientation)
      body.scale.setScalar(.91)
    }
    if(!tunnel&&view&&view!=='cinematic'){
      if(view==='onboard'){
        camera.position.set(x+1.45,alt+1.8,1.47)
        camera.lookAt(x+.71,alt-1.65,.02)
        camera.fov=75
      }else{
        camera.position.set(4.2,2.9,7)
        camera.lookAt(x,alt+1,0)
        camera.fov=T.MathUtils.radToDeg(2*Math.atan(3.3*Math.max(1,.72/camera.aspect)/camera.position.distanceTo(target)))
      }
      distance=camera.position.distanceTo(target)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    world.fog.near=distance+2+air*10+Math.max(0,profile.height-65)*profile.scale
    world.fog.far=distance+39+air*(172+.88*profile.height)*profile.scale+profile.height*.8*profile.scale
    shell??=heatShield()
    shell.visible=heat>0
    shell.material.uniforms.time.value=t
    shell.material.uniforms.heat.value=heat
    const layer=transit(h,camera),portalParent=layer.parent,vehicleParent=body.parent
    const wasVisible=art.ship.vessel.visible
    art.ship.vessel.visible=false
    world.add(body,layer)
    body.add(shell)
    if(meters<80)renderer.shadowMap.needsUpdate=true
    try{render(world,distance,1-.82*sky,sky)}
    finally{
      body.remove(shell)
      vehicleParent.add(body)
      portalParent.add(layer)
      art.ship.vessel.visible=wasVisible
    }
  }
}
