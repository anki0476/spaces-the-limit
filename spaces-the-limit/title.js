import * as T from 'three'
import {cirrus} from 'foothills'
// An evening sky dome over the same pad, train loop, booster and gantry
// used during play. Booth transport shares the sky and light on the pad.
export function titleView({world,camera,art,renderer,render,light}){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{clock:{value:0},sunward:{value:new T.Vector3()},dusk:{value:0}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      uniform vec3 sunward;
      uniform float dusk,clock;
      ${cirrus}
      void main(){
        vec3 dir=normalize(ray);
        float h=dir.y;
        float r=length(dir-sunward);
        float warm=exp(-2.6*r);
        vec3 sky=mix(vec3(.014,.102,.192),vec3(.003,.016,.069),smoothstep(.03,.39,h));
        sky=mix(sky,vec3(.29,.266,.333),1.-smoothstep(-.068,.139,h));
        sky=mix(sky,vec3(.982,.231,.084),min(1.,1.77*warm)*(1.-smoothstep(-.009,.197,h)));
        sky+=vec3(1.,.35,.081)*.68*exp(-7.*r);
        sky=mix(sky,vec3(.004,.01,.042)+vec3(.057,.102,.18)*max(0.,1.-h*3.),dusk);
        sky+=mix(vec3(1.,.495,.163),vec3(.22,.49,1.),dusk)*.76*exp(-17.*r);
        float cloud=ice(dir,clock);
        vec3 tint=mix(vec3(.39,.164,.162)+warm*vec3(1.4,.396,.103),vec3(.064,.096,.182),dusk);
        sky=mix(sky,tint,cloud*(.51-.32*dusk));
        // Film-thin sun streaks catch the haze directly above the ridge.
        sky+=vec3(.74,.293,.129)*exp(-abs(dir.y-sunward.y)*177.-r*7.2)*.29*(1.-dusk);
        sky=mix(sky,mix(vec3(3.6,2.25,1.03),vec3(1.56,1.82,2.34),dusk),1.-smoothstep(.054,.055,r));
        gl_FragColor=vec4(sky,1.);
      }`
  })
  const dome=new T.Mesh(new T.SphereGeometry(137,64,48),material)
  dome.visible=false;dome.renderOrder=-10
  world.add(dome)
  const key=world.children.find(o=>o.isDirectionalLight&&o.castShadow)
  const initial=key.position.clone(),center=new T.Vector3(),up=new T.Vector3(0,1,0)
  const ink=new T.Vector3(),normal=new T.Vector3(),side=new T.Vector3()
  const {lerp,smootherstep}=T.MathUtils
  let time=0,on=false,zoom=0
  function draw(dt,dark,booth=false,inspect=false,countdown=0,still=false){
    if(!still)time+=dt
    art.pose({delugeTime:countdown-3},time)
    const a=camera.aspect,tall=a<.97
    const pan=still?0:Math.sin(time*.085)*(tall?.021:.053)
    const h=tall?Math.max(booth?16:13.9,6/a):Math.max(10.32,13.2/a)
    // Keep the portrait camera in front of the raised rail line. Widen
    // the lens to leave room for launch controls beneath the vehicle.
    let yaw=(tall?.111:-.197)+pan
    let angle=booth?360/Math.PI*Math.atan(h/(tall?42:36)):tall?34:32
    let pitch=tall?.054:-.101+.009*Math.sin(time*.096)
    let span=h,offset=tall?.36:h*a*.213
    center.set(0,tall?(booth?7.4-.39*h:.558*h-5.26):.477*h-.79,0)
    zoom=still?Number(inspect):T.MathUtils.clamp(zoom+dt*(inspect?1.48:-1.65),0,1)
    if(zoom>0){
      // Use the actual curved print, including the rotation of the fitted hull.
      // Travel in log scale so the last few centimetres don't rush past.
      const mark=art.ship.vessel.getObjectByName('Vehicle markings')
      mark.getWorldPosition(ink)
      mark.getWorldDirection(normal)
      const {radiusTop:r,height,thetaLength}=mark.children[0].geometry.parameters
      const width=2*r*Math.sin(thetaLength/2)
      const fit=Math.max(height*(tall?2.32:1.18),width/(a*(tall?.56:.245)))
      const u=smootherstep(zoom,0,1)
      span=h*Math.pow(fit/h,u)
      // Keep the marking left of the controls or above them on a phone.
      const x=tall?0:.232*a,y=tall?-.244:0
      const face=Math.atan2(normal.x,normal.z)-Math.atan(2*x*Math.tan(11*Math.PI/180))
      yaw=lerp(yaw,face,u)
      pitch=lerp(pitch,0,u)
      angle=lerp(angle,22,u)
      offset=span*lerp(offset/h,x,u)
      const delta=(center.y-ink.y)/h
      center.copy(ink).addScaledVector(normal,r*u)
      center.y+=span*lerp(delta,y,u)
    }
    const radius=span/(2*Math.tan(angle*Math.PI/360))
    center.addScaledVector(side.set(Math.cos(yaw),0,-Math.sin(yaw)),offset)
    camera.fov=angle
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    camera.position.multiplyScalar(radius).add(center)
    camera.up.copy(up)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    padSky(dark,radius)
    art.update(time,0,true)
    render(world,radius,.18)
  }
  function padSky(dark,radius){
    const tall=camera.aspect<.97
    const dir=material.uniforms.sunward.value
    dir.set(tall?-.061:.124,tall?.088:.151,-1).normalize()
    material.uniforms.dusk.value=dark?1:0
    material.uniforms.clock.value=time
    dome.position.copy(camera.position);dome.visible=true
    light(dark?.92:.445)
    key.position.copy(key.target.position).add(new T.Vector3(26,16,-19))
    key.color.setHex(dark?0x9bbafa:0xffbc7a);key.intensity=dark?1.23:4.46
    world.fog.color.setHex(dark?0x203158:0xb4888b)
    world.fog.near=radius+3.5;world.fog.far=radius+47
    if(!on)renderer.shadowMap.needsUpdate=true
    on=true
  }
  function leave(night){
    zoom=0
    if(!on)return
    key.position.copy(initial);dome.visible=false;light(night)
    renderer.shadowMap.needsUpdate=true;on=false
  }
  return {draw,leave,padSky}
}
