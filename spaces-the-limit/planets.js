import * as T from 'three'

import {generateAtlas,atlasWorker} from 'planet-maps'
const PI=Math.PI,maps=new Map()
function install({body,color,height,cloud,w,h}){
  // A direct launch may already have constructed this planet synchronously.
  if(maps.has(body))return maps.get(body)
  function texture(data,format){
    const tex=new T.DataTexture(data,w,h,format)
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true
    return tex
  }
  const entry={surface:texture(color,T.RGBAFormat),weather:cloud?texture(cloud,T.RedFormat):null,w,h,height}
  maps.set(body,entry)
  return entry
}

function makeMaps(body){
  return maps.get(body)??install(generateAtlas(body))
}

// Do not block the pad on terrain generation. Keep the same generator for
// environments without module workers or OffscreenCanvas.
export function preloadPlanets(idle){
  const queue=['earth','mars','moon']
  let worker
  return new Promise(resolve=>{
    function next(){
      while(queue.length&&maps.has(queue[0]))queue.shift()
      if(maps.has('earth'))resolve()
      if(!queue.length){worker?.terminate();return}
      if(worker)worker.postMessage(queue[0])
      else idle(()=>{makeMaps(queue[0]);next()})
    }
    function fallback(event){
      event?.preventDefault()
      worker?.terminate()
      worker=null
      next()
    }
    try{
      worker=atlasWorker()
      worker.onmessage=({data})=>{install(data);next()}
      worker.onerror=worker.onmessageerror=fallback
      next()
    }catch{fallback()}
  })
}

const vertexShader=`
varying vec2 st;
varying vec3 point,radial;
void main(){
  st=uv;
  vec4 p=modelViewMatrix*vec4(position,1.);
  point=p.xyz;
  radial=normalize(normalMatrix*position);
  gl_Position=projectionMatrix*p;
}`
const fragmentShader=`
varying vec2 st;
varying vec3 point,radial;
uniform sampler2D atlas;
uniform vec3 haze;
uniform float glow,relief;
void main(){
  vec4 sampleAt=texture2D(atlas,st);
  vec3 color=pow(sampleAt.rgb,vec3(2.2));
  vec3 n=normalize(radial);
  vec3 v=normalize(-point);
  #ifdef OCEAN
    vec3 l=normalize(mat3(viewMatrix)*vec3(.73,.56,.56));
  #elif defined(LUNAR)
    vec3 l=normalize(mat3(viewMatrix)*vec3(-.56,.295,.96));
  #else
    vec3 l=normalize(mat3(viewMatrix)*vec3(-.875,.62,.45));
  #endif
  float mu=clamp(dot(n,v),0.,1.);
  float incidence=dot(n,l);
  vec3 dx=dFdx(point),dy=dFdy(point);
  vec3 facet=normalize(cross(dx,dy));
  float h=relief*sampleAt.a;
  vec3 bump=dFdx(h)*normalize(dx)+dFdy(h)*normalize(dy);
  vec3 detail=normalize(mix(n,facet,.42)-clamp(bump,vec3(-.18),vec3(.18)));
  #ifndef OCEAN
    // Sample slope in surface space so a crater keeps its rim light
    // as its apparent size grows from one pixel to the entire screen.
    vec2 du=vec2(1./1280.,0.);
    float east=texture2D(atlas,st+du).a-texture2D(atlas,st-du).a;
    float north=texture2D(atlas,st+du.yx*2.).a-texture2D(atlas,st-du.yx*2.).a;
    vec2 sdx=dFdx(st),sdy=dFdy(st);
    vec3 t=normalize(dx*sdy.y-dy*sdx.y);
    vec3 b=normalize(dy*sdx.x-dx*sdy.x);
    detail=normalize(mix(n,facet,.23)-(east*t+north*b)*1.94);
  #endif
  float day=smoothstep(-.31,.32,incidence);
  float fresnel=pow(1.-mu,3.);
  float bright=max(0.,dot(detail,l));
  vec3 sun=vec3(1.16,1.07,.983);
  vec3 lit=color*(sun*bright+mix(vec3(.068,.102,.18),vec3(.33,.363,.386),day));
  #ifdef LUNAR
    // Regolith is brightest when the sun is behind the viewer. Keep
    // cool earthshine on the crescent facing away from the light.
    lit=color*(vec3(.97,.95,.846)*bright+vec3(.26,.312,.414)*(.47+.53*day));
  #endif
  #ifdef OCEAN
    float sea=smoothstep(.057,.19,sampleAt.b-sampleAt.r);
    lit+=sea*vec3(.69,.89,1.)*pow(max(0.,dot(normalize(l+v),n)),57.)*.44;
  #endif
  lit+=haze*(fresnel*.96+.066)*glow*(.36+.76*day);
  #ifdef LAUNCH
    // The optical path is longest at grazing angles, even from space.
    float air=exp(-.135/max(.057,mu));
    lit=mix(vec3(.18,.46,.84),lit,air);
    lit=mix(lit,vec3(.231,.684,1.47),exp(-mu*7.6));
  #endif
  gl_FragColor=vec4(lit,1.);
  #include <colorspace_fragment>
}`
const cloudShader=`
varying vec2 st;
varying vec3 point,radial;
uniform sampler2D atlas;
uniform float opacity;
void main(){
  vec3 l=normalize(mat3(viewMatrix)*vec3(.73,.56,.56));
  float d=dot(normalize(radial),l);
  float view=abs(dot(normalize(radial),normalize(point)));
  float day=smoothstep(-.28,.41,d);
  float alpha=texture2D(atlas,st).r;
  float lower=texture2D(atlas,st-vec2(.001,.0018)).r;
  float detail=texture2D(atlas,st*vec2(9.,6.)).r;
  float edge=clamp((alpha-lower)*.56,-.23,.31);
  alpha=clamp(alpha*(.93+.58*detail)+detail*.078,0.,1.);
  vec3 lit=mix(vec3(.109,.15,.264),vec3(.99,1.01,1.045),day);
  lit*=.81+edge+detail*.21;
  gl_FragColor=vec4(lit,alpha*opacity*smoothstep(.016,.27,view));
  #include <colorspace_fragment>
}`
const haloShader=`
varying vec3 point,radial;
uniform vec3 haze;
uniform float glow;
void main(){
  vec3 l=normalize(mat3(viewMatrix)*vec3(.73,.56,.56));
  vec3 n=normalize(radial);
  float mu=abs(dot(n,normalize(point)));
  float band=pow(clamp(mu/.338,0.,1.),5.);
  float d=.51+.39*dot(l,n);
  gl_FragColor=vec4(haze,glow*band*d);
}`

export function planet(parent,body,landingSite=false){
  const earth=body==='earth',mars=body==='mars'
  const group=new T.Group()
  group.name=body+' globe'
  group.userData.earth=earth
  parent.add(group)
  const {surface,weather,w,h,height}=makeMaps(body)
  const radiusVariation=earth?.008:mars?.012:.013
  const geometry=new T.SphereGeometry(1,160,96).rotateY(-PI/2)
  const launch=earth&&landingSite
  // Fix the east coast underneath Pine Ridge. Rotate the atlas geometry
  // before carving the landing patch so that the cap stays under the pad.
  if(launch)geometry.rotateY(.89).rotateX(-PI/2+.51).rotateY(1.25)
  if(!earth&&landingSite){
    // Orient the detailed hemisphere toward the incoming craft before
    // carving out the +Z tangent patch for the outpost.
    const attitude=new T.Quaternion().setFromEuler(new T.Euler(-PI/2,1.36,0,'YXZ'))
    const approach=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),2.12-PI/2)
    // Present the near side nearly north-up at the final transfer gate.
    if(!mars)approach.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.13))
    geometry.applyQuaternion(attitude.invert().multiply(approach))
  }
  const {position,uv}=geometry.attributes
  const vertex=new T.Vector3()
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const x=Math.floor(w*(u+1))%w,y=Math.min(h-1,Math.floor(h*v))
    const rise=height[y*w+x]*radiusVariation*Math.min(1,v*100,(1-v)*100)
    vertex.fromBufferAttribute(position,i)
    // The detailed tangent patch takes over relief near the landing site.
    // Keep the crust under the launch deck and its surrounding terrain.
    const patch=launch?T.MathUtils.smoothstep(vertex.y,.88,.944):landingSite?T.MathUtils.smoothstep(vertex.z,.75,.81):0
    vertex.multiplyScalar(1+rise*(1-patch)-.003*patch)
    position.setXYZ(i,vertex.x,vertex.y,vertex.z)
  }
  const haze=new T.Color(earth?0x4fcaff:mars?0xff8d54:0xa0c0e7)
  const glow=earth?(launch?1:.784):mars?.403:.029
  const crust=new T.Mesh(geometry,new T.ShaderMaterial({
    vertexShader,fragmentShader,defines:launch?{OCEAN:1,LAUNCH:1}:earth?{OCEAN:1}:mars?{}:{LUNAR:1},
    uniforms:{atlas:{value:surface},haze:{value:haze},glow:{value:glow},relief:{value:earth?.68:1.14}}
  }))
  crust.name=body+' surface'
  group.add(crust)
  // The flight view traces its weather and scattering on this sphere.
  if(launch)return group
  const shell=new T.SphereGeometry(1,96,56).rotateY(-PI/2)
  if(earth||mars){
    const air=new T.Mesh(shell,new T.ShaderMaterial({
      vertexShader,fragmentShader:haloShader,
      side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{glow:{value:glow},haze:{value:haze}}
    }))
    air.name='Outer glow'
    air.scale.setScalar(1.064)
    group.add(air)
  }
  if(weather){
    const clouds=new T.Mesh(shell,new T.ShaderMaterial({
      vertexShader,fragmentShader:cloudShader,transparent:true,depthWrite:false,
      uniforms:{atlas:{value:weather},opacity:{value:.86}}
    }))
    clouds.scale.setScalar(1.013)
    clouds.name='Atmospheric currents'
    group.add(clouds)
    group.userData.animate=t=>{clouds.rotation.y=t*.0057}
  }else group.userData.animate=()=>{}
  return group
}
