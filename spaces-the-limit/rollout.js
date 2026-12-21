import * as T from 'three'
import {transporter,height} from 'transporter'
import {profile} from 'airframes'
import {cirrus} from 'foothills'
import {grid} from 'civic'

const ease=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
export const duration=10.5

function skyDome(world){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{clock:{value:0},night:{value:0}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      uniform float clock,night;
      ${cirrus}
      void main(){
        vec3 d=normalize(ray);
        float h=smoothstep(-.06,.54,d.y);
        vec3 sky=mix(vec3(.65,.82,.978),vec3(.047,.236,.559),sqrt(h));
        float rim=pow(max(0.,dot(d,normalize(vec3(-.64,.19,-.75)))),7.);
        sky+=vec3(1.,.48,.19)*rim*.8;
        sky=mix(sky,vec3(1.,.93,.83)+rim*.48,ice(d,clock)*.83);
        sky=mix(sky,mix(vec3(.036,.083,.182),vec3(.002,.006,.031),h),night);
        gl_FragColor=vec4(sky,1.);
      }`
  })
  const dome=new T.Mesh(new T.SphereGeometry(154,40,28),material)
  dome.renderOrder=-10
  world.add(dome)
  return dome
}

// Time here belongs only to the camera and carrier. The flight clock is stopped.
export function createRollout({world,art,camera,renderer,render,padSky}){
  const truck=transporter(world),dome=padSky?null:skyDome(world)
  const {ship}=art
  const focus=new T.Vector3()
  function draw(t,night){
    const style=ship.design,vehicle=profile(style.id)
    const stop=6.9,slow=1.7,brake=Math.max(0,t-(stop-slow))
    const speed=12.64/(stop-slow/2)
    const v=t>=stop?0:12.64-speed*(t-brake*brake/(2*slow))
    const [x,z]=grid(0,v)
    const y=height(v)
    const capture=ease(t,6.78,7.51)
    const split=ease(t,7.48,8.28)
    const lower=ease(t,8.05,9.29)
    const withdraw=3.3*ease(t,8.71,10.65)
    const lift=1.228-.157*capture
    const seat=y+lift*(1-lower)
    // Swing the tower arms in, retract the two load plates and settle the
    // engines onto the launch ring before the two banks back clear.
    truck.move(v,t,split*(1-ease(t,9.41,10.12)),withdraw,lift)
    art.pose({launchTime:.65*(1-capture)},t)
    ship.vessel.position.set(x,seat,z)
    ship.shadow.visible=lower>0
    ship.shadow.material.opacity=.34*lower
    art.update(t)
    camera.up.set(0,1,0)
    camera.far=360
    let distance
    function aim(cy,h,w,fov,yaw,pitch,offset=0){
      const span=Math.max(h,w/camera.aspect)
      distance=span/(2*Math.tan(fov*Math.PI/360))
      camera.fov=fov
      focus.set(x+offset*Math.cos(yaw),cy,z-offset*Math.sin(yaw))
      camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      camera.position.multiplyScalar(distance).add(focus)
      camera.lookAt(focus)
    }
    if(t<1.82){
      const u=t/1.82
      // Keep the camera on the near side of the pad rail in portrait.
      // Widen the lens to fit the wheel banks instead of walking backwards.
      const span=Math.max(3.75+.52*u,4.06/camera.aspect)
      const extra=span-3.75-.52*u
      const fov=T.MathUtils.radToDeg(2*Math.atan(span/(9.7+1.3*u)))
      aim(y+1.065+.228*u+.303*extra,span,0,fov,2.09-.92*u,.01-.074*u-.048*extra)
    }else if(t<4.04){
      const u=(t-1.82)/2.22
      aim(seat+vehicle.top*.376,vehicle.top+3.66,4.73,34,1.044-.531*u,.065-.112*u,.59*ease(camera.aspect,.76,1.4))
    }else if(t<5.66){
      const u=(t-4.04)/1.62
      const yaw=style.id==='00'?.08:.34
      aim(seat+vehicle.y+.21-.405*u,vehicle.height*1.65+.282,1.53,27,yaw-.314+.536*u,.028-.092*u)
    }else{
      const u=ease(t,5.52,8.52),pull=ease(t,8.58,duration)
      const room=ease(camera.aspect,.69,1.22)
      aim(lerp(seat+2.37,2.7,u)+1.32*pull,12.47-6.53*u+4.11*pull,6.21-1.04*u+.75*pull,
        32-3*u,-.06+.74*u-.32*pull,.49-.278*u+.085*pull,room*(.68-1.25*u))
    }
    if(padSky)padSky(night,distance)
    else{
      dome.visible=true
      dome.position.copy(camera.position)
      dome.material.uniforms.night.value=night
      dome.material.uniforms.clock.value=t
      world.fog.color.setHex(night?0x23395b:0x87abc9)
      world.fog.near=distance+3.5
      world.fog.far=distance+45
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    renderer.shadowMap.needsUpdate=true
    render(world,distance,.4)
  }
  function leave(){
    truck.hide()
    if(dome){
      dome.visible=false
      world.fog.color.copy(world.background)
    }
    art.pose({},0)
    renderer.shadowMap.needsUpdate=true
  }
  return {draw,leave}
}
