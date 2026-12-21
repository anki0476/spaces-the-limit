import * as T from 'three'

// A small ice nucleus, a narrow blue ion tail and a softer, curved dust fan.
// The tail is local to a distant object, so a pause freezes the entire pass.
const material=()=>new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{light:{value:0},age:{value:0}},
  vertexShader:`
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec2 vUv;
    uniform float light,age;
    void main(){
      vec2 p=vec2(.84-vUv.x,(vUv.y-.5)*.28);
      float r=length(p);
      float t=max(0.,p.x);
      float edge=smoothstep(-.024,.012,p.x)*(1.-smoothstep(.04,.82,t));
      float axis=p.y+.003*t*sin(27.*t-4.*age);
      float ion=exp(-abs(axis)/(.006+.014*t));
      float fan=(p.y-.095*t*t)/(.011+.077*t);
      float dust=exp(-fan*fan)*(.88+.12*cos(8.*fan-3.*t));
      vec3 tail=vec3(.19,.64,1.25)*ion+vec3(.54,.55,.51)*dust*.48;
      vec3 coma=vec3(.25,.78,1.1)*exp(-r*38.);
      vec3 nucleus=vec3(3.7,4.2,4.6)*exp(-r*r*4600.);
      gl_FragColor=vec4(nucleus+coma+edge*tail,light);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})

export function cometPass(layer,random=Math.random){
  const plane=new T.PlaneGeometry(1,.28).translate(-.34,0,0)
  const paths=Array.from({length:2},()=>{
    const mesh=new T.Mesh(plane,material())
    mesh.name='Distant comet'
    mesh.visible=false
    mesh.renderOrder=-4
    layer.add(mesh)
    return {mesh,origin:new T.Vector3(),travel:new T.Vector3()}
  })
  let started=null,count=0,previous=0
  function reset(){
    for(const {mesh} of paths)mesh.visible=false
    started=null
    count=0
  }
  function launch(camera){
    // Use the clear sky in the first wide shot to choose a flight path once.
    // From here on, the camera is free to pan past the comets and the stars.
    const first=random()<.5?-1:1
    count=random()<.5?1:2
    for(let i=0;i<count;i++){
      const path=paths[i],side=i?-first:first
      const depth=1500+random()*220
      const height=2*depth*Math.tan(camera.fov*Math.PI/360)
      const width=height*camera.aspect
      const scale=Math.min(height,width*1.14)
      const length=scale*(.153+random()*.047)*(i?.72:1)
      path.origin.set(side*width*(.34+.065*random()),height*(.23+.082*random()),-depth)
        .applyQuaternion(camera.quaternion).add(camera.position)
      path.travel.set(-side*scale*(.37+.11*random()),-scale*(.102+.08*random()),0)
      path.mesh.quaternion.copy(camera.quaternion)
      path.mesh.rotateZ(Math.atan2(path.travel.y,path.travel.x))
      path.travel.applyQuaternion(camera.quaternion)
      path.mesh.scale.setScalar(length)
      path.delay=i*(.53+.32*random())
      path.duration=2.87+.64*random()
    }
  }
  return (s,camera,wide)=>{
    if(!s||s.time<previous)reset()
    if(!s)return
    previous=s.time
    if(started===null){
      if(!wide||s.h<Flight.KARMAN||s.vy<=0||s.phase==='done')return
      started=s.time
      launch(camera)
    }
    for(let i=0;i<count;i++){
      const {mesh,origin,travel,delay,duration}=paths[i]
      const age=s.time-started-delay,u=age/duration
      mesh.visible=u>=0&&u<1&&s.h>78000&&s.phase!=='done'
      if(!mesh.visible)continue
      mesh.position.copy(origin).addScaledVector(travel,u)
      const uniforms=mesh.material.uniforms
      uniforms.age.value=age
      const ease=T.MathUtils.smoothstep
      uniforms.light.value=ease(u,0,.13)*(1-ease(u,.72,1))*ease(s.h,78000,100000)*(i?.7:1)
    }
  }
}
