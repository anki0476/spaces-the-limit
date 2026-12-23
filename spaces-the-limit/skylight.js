import * as T from 'three'
import {cumulus} from 'cumulus'
import {cirrus} from 'foothills'

const ease=T.MathUtils.smoothstep
// The sky and lens use the same distant light. Project it as a direction
// so camera rotation and zoom move the reflections but translation cannot.
const sun='const vec3 sunlight=vec3(.378,-.233,-1.);'
const optics=`
varying vec3 film,source;
float glint(vec2 p,float radius){
  vec2 q=abs(p)/radius;
  float d=max(q.y,dot(q,vec2(.866,.5)));
  return (1.-smoothstep(.72,1.09,d))*(.36+.64*smoothstep(.28,.89,d));
}
vec3 lensLight(vec2 uv,vec2 light,vec3 tint){
  // Distances in screen heights keep the aperture round in portrait.
  vec2 d=uv-light;
  float r=length(d);
  vec2 a=abs(d);
  float core=exp(-r*24.);
  float blade=abs(dot(a,vec2(.59,-.807)));
  float rays=exp(-blade*177.)+.42*exp(-abs(a.x-.265*a.y)*220.);
  vec3 glow=tint*(3.1*core+.27*exp(-r*6.8)+rays*1.34*exp(-r*13.));
  // A fine white streak within a broader, cool anamorphic reflection.
  glow+=vec3(.43,.68,1.)*exp(-a.x*3.7-a.y*115.)*.41;
  glow+=(tint+.44)*exp(-a.x*4.4-a.y*615.)*1.39;
  // Internal reflections travel along the axis through the optical centre.
  glow+=vec3(.17,.073,.028)*glint(uv-.58*light,.021);
  glow+=vec3(.08,.17,.21)*glint(uv-.42*light,.009);
  glow+=vec3(.046,.082,.14)*glint(uv+.48*light,.044);
  float arc=r-.315;
  vec3 fringe=exp(-abs(vec3(arc)+vec3(-.009,0.,.009))*96.);
  glow+=fringe*.08*exp(-length(uv)*7.);
  return glow;
}`
// Compute the limb from the same sphere and eye as the surface pass.
// An oblique look along the atmosphere keeps its colour longer than a
// vertical one. The thin, sunlit arc contracts as the view clears the air.
const skyFragment=`
varying vec3 viewRay;
uniform vec3 center,groundFog;
uniform float radius,kilometres,night,time;
${sun}
${optics}
${cirrus}
void main(){
  vec3 dir=normalize(viewRay);
  vec3 eye=(cameraPosition-center)/radius;
  float toward=-dot(dir,eye);
  float impact2=dot(eye,eye)-toward*toward;
  // Integrate along the part of this particular ray that is in the air.
  // The densest part follows the actual tangent to the rotating globe.
  float halfPath=sqrt(max(0.,1.34*1.34-impact2));
  float start=max(0.,toward-halfPath);
  float end=max(start,toward+halfPath);
  float stepSize=(end-start)/16.;
  float column=0.;
  for(int i=0;i<16;i++){
    float d=start+stepSize*(float(i)+.5);
    float h=max(0.,length(eye+dir*d)-1.);
    column+=exp(-h*51.)+.046*exp(-h*18.);
  }
  column*=stepSize*43.;
  vec3 light=normalize(sunlight);
  float r=length(dir-light);
  float sunward=pow(max(0.,dot(light,dir)),5.);
  float space=smoothstep(55.,100.,kilometres);
  vec3 deep=mix(vec3(.0013,.0026,.0108),vec3(.00007,.00019,.00062),space);
  vec3 scatter=(1.-exp(-vec3(.095,.565,1.42)*column))*vec3(.205,.585,.993);
  scatter+=vec3(.079,.133,.112)*smoothstep(1.1,8.,column);
  scatter+=vec3(.199,.155,.039)*sunward*(1.-exp(-column*.85));
  vec3 sky=deep+scatter*mix(vec3(1.),vec3(.067,.124,.18),night);
  float closest=length(eye+dir*max(0.,toward))-1.;
  float tangent=exp(-abs(closest)*62.);
  sky+=vec3(.018,.31,.77)*tangent*(1.-.65*night);
  vec3 lightColor=mix(vec3(1.,.742,.479),vec3(.35,.58,1.),night);
  float halo=.21*exp(-r*(6.+6.*space))+.7*exp(-r*(12.+4.*space))+1.52*exp(-r*47.);
  float flare=abs(dot(dir,normalize(vec3(.06,1.,sunlight.y+.06*sunlight.x))));
  halo+=.137*exp(-r*4.)*exp(-flare*150.);
  sky+=lightColor*halo*(1.-.55*night)*(.26+.74*min(1.,column));
  sky=mix(sky,lightColor*2.1+vec3(1.),1.-smoothstep(.031,.033,r));
  if(source.z>0.)sky+=source.z*lensLight(film.xy/film.z,source.xy,lightColor);
  if(kilometres<.52){
    float zenith=smoothstep(.015,.67,dir.y);
    vec3 launchSky=mix(groundFog,mix(vec3(.052,.312,.685),vec3(.002,.011,.049),night),zenith);
    vec3 highCloud=mix(vec3(.945,.948,1.),vec3(.076,.123,.214),night);
    launchSky=mix(launchSky,highCloud,ice(dir,time)*.75);
    sky=mix(launchSky,sky,smoothstep(.065,.52,kilometres));
  }
  gl_FragColor=vec4(sky,1.);
  #include <colorspace_fragment>
}`

export function skylight(root){
  let seed=771
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const uniforms={center:{value:new T.Vector3()},radius:{value:1},
    kilometres:{value:0},night:{value:0},toEarth:{value:new T.Matrix3()},time:{value:0},
    coverage:{value:1},groundFog:{value:new T.Color()},exposure:{value:0}}
  const dome=new T.Mesh(new T.SphereGeometry(2880,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,fragmentShader:skyFragment,
    vertexShader:`varying vec3 viewRay,film,source;
      uniform float exposure;
      ${sun}
      void main(){
        viewRay=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
        vec4 clip=projectionMatrix*viewMatrix*vec4(sunlight,0.);
        vec2 screen=.5*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
        vec2 ndc=clip.xy/max(.001,clip.w);
        float edge=1.-smoothstep(.84,1.13,max(abs(ndc.x),abs(ndc.y)));
        float gain=.68+.32*smoothstep(.24,.54,screen.x);
        source=vec3(ndc*screen,exposure*edge*gain*step(.001,clip.w));
        film=vec3(gl_Position.xy*screen,gl_Position.w);
      }`
  }))
  dome.name='Scattering over Earth'
  dome.renderOrder=-10
  dome.frustumCulled=false
  root.add(dome)
  const positions=[],colors=[]
  for(let i=0;i<4900;i++){
    const azimuth=random()*Math.PI*2,y=random()*2-1,r=Math.sqrt(1-y*y)
    const intensity=.18+random()**5*1.21
    positions.push(1800*r*Math.cos(azimuth),1800*y,1800*r*Math.sin(azimuth))
    colors.push(intensity*.84,intensity*.95,intensity*1.11)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const stars=new T.Points(geometry,new T.PointsMaterial({size:1.42,sizeAttenuation:false,
    transparent:true,vertexColors:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}))
  stars.renderOrder=-5
  root.add(stars)
  const {clouds,mist}=cumulus(root,uniforms)
  const rotation=new T.Matrix4()
  return (height,base,time,night,frame,R,fog,exposure)=>{
    const km=height*.001
    uniforms.center.value.copy(frame.position)
    uniforms.radius.value=frame.scale.x*R
    uniforms.toEarth.value.setFromMatrix4(rotation.makeRotationFromQuaternion(frame.quaternion)).transpose()
    uniforms.groundFog.value.copy(fog)
    uniforms.kilometres.value=km
    uniforms.exposure.value=exposure*(1-.52*night)
    uniforms.night.value=night
    uniforms.time.value=time
    uniforms.coverage.value=ease(height,165,690)
    clouds.position.set(0,base+3,0)
    clouds.visible=uniforms.coverage.value>0
    // Beyond this clearance even the widest portrait camera is outside
    // both cloud shells. No need to trace the foreground segment.
    mist.visible=km<12
    stars.material.opacity=Math.max(.48*night*ease(km,0,1),ease(km,14,61))*.72
    stars.visible=stars.material.opacity>0
  }
}
