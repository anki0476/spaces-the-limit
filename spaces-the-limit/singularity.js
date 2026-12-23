import * as T from 'three'

// A seeded celestial sphere shared by the menu and the probe. All the
// visible bending, orbital motion and light transport happen at draw time.
let sky
function starAtlas(){
  if(sky)return sky
  const canvas=document.createElement('canvas'), w=2048,h=1024
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  let seed=113771
  function rand(){seed=16807*seed%2147483647;return seed/2147483647}
  c.fillStyle='#040916';c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,'transparent')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  for(let i=0;i<600;i++){
    const x=rand()*w, y=h*(.68-.37*x/w+.11*Math.sin(x*.006))+(rand()+rand()-1)*280
    const r=15+rand()*100,color=rand()<.68?'#386bff08':'#89226408'
    glow(x,y,r,color)
    if(x<r||x>w-r)glow(x+(x<r?w:-w),y,r,color)
    if(y<r||y>h-r)glow(x,y+(y<r?h:-h),r,color)
  }
  for(let i=0;i<7300;i++){
    const x=rand()*w,y=rand()*h,lum=rand()**8,r=.36+lum*1.18
    const tint=rand()<.22?'#ffdca7':rand()<.6?'#9ad8ff':'#ffffff'
    c.globalAlpha=.52+.48*rand()
    if(lum>.7){
      glow(x,y,r*3.8,tint+'58')
      if(lum>.971){
        glow(x,y,18,tint+'36')
        const k=rand()*12+5
        c.beginPath();c.moveTo(x-k,y);c.lineTo(x,y-.62);c.lineTo(x+k,y);c.lineTo(x,y+.62);c.fillStyle=tint;c.fill()
        c.fillRect(x-.32,y-k,.64,2*k)
      }
    }
    c.fillStyle=tint;c.beginPath();c.arc(x,y,r,0,6.2832);c.fill()
  }
  sky=new T.CanvasTexture(canvas)
  sky.wrapS=sky.wrapT=T.RepeatWrapping
  sky.colorSpace=T.SRGBColorSpace
  return sky
}

// A tile of independent random samples. Hardware filtering keeps the
// high-frequency filaments quiet as they converge at the horizon.
let grainMap
function currents(){
  if(grainMap)return grainMap
  const tile=new Uint8Array(256*256)
  let seed=7907
  for(let i=0;i<tile.length;i++)tile[i]=(seed=seed*16807%2147483647)>>>23
  grainMap=new T.DataTexture(tile,256,256,T.RedFormat)
  grainMap.minFilter=T.LinearMipmapLinearFilter
  grainMap.magFilter=T.LinearFilter
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping
  grainMap.generateMipmaps=true
  grainMap.needsUpdate=true
  return grainMap
}

const fragment=`
varying vec2 screen;
uniform sampler2D stars,flow;
uniform vec2 origin;
uniform float aspect,radius,clock,angle,fall,depth,opening;
uniform float closeUp,passage,throttle,sink;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
// Luminous fibres are broken into little flat triangular faces. Every
// ring flows at its own rate so the facets shear as they orbit.
float facets(vec2 p){
  vec2 g=floor(p),d=fract(p);
  return hash(g+step(d.y,d.x)*.27);
}
float line(float v,float width){
  float a=abs(v)/width;
  return 1./(1.+a*a);
}
vec3 plasma(float r, float a,float side,float grain,float aa){
  float t=clock*.158;
  float b=r-.017*sin(a*3.+t*1.7)-.012*cos(5.*a-t);
  float lane=floor(b*18.);
  vec2 q=vec2((a+t*pow(2.4/max(1.,lane/18.),1.23))*.159155, b);
  float slices=facets(q*vec2(56.,8.))-.5;
  float v=b+.073*slices;
  float f=sin(51.*v+1.6*sin(6.*a+t*1.6))*.085+sin(99.*v+.63*sin(a*11.+t))*.046;
  float heat=1.-smoothstep(1.55,3.28,v);
  float streams=(.96+f+slices*.64+.086*sin(20.*v-t*2.+a*5.));
  vec3 ember=mix(vec3(.072,.005,.017),vec3(.79,.072,.016),smoothstep(.03,.7,heat));
  vec3 gas=mix(ember,vec3(1.14,.393,.058),smoothstep(.48,.94,heat));
  gas=mix(gas,vec3(1.79,1.04,.408),smoothstep(.91,1.,heat));
  float shell=smoothstep(1.45-aa,1.56+aa,v)*(1.-smoothstep(3.02,3.57,v+.14*slices));
  float filament=line(v-1.641,.033)+.7*line(v-1.85,.032)+.67*line(v-2.12,.022);
  float strand=2.65+.065*cos(2.*a+t*.31);
  float dust=line(v-strand,.037)*(.28+grain*1.24)+line(v-3.8,.022)*(.09+grain*.92);
  vec3 color=(gas*streams+vec3(.47,.255,.114)*filament)*shell;
  color+=vec3(.78,.42,.21)*dust;
  return max(vec3(0.),color*(.91+.285*side));
}
// The bent far face and the near plane use the same shearing streams.
// Advect coarse waves and hot, narrow filaments at different speeds.
float gas(vec2 q){
  float t=passage;
  float ripple=texture2D(flow,q*vec2(.018,.044)+vec2(t*.023,0.)).r-.5;
  q.y+=.14*ripple+.035*sin(8.*q.x+1.4*t+4.*q.y);
  float a=texture2D(flow,q*vec2(.025,.111)+vec2(t*.052,0.)).r;
  float b=texture2D(flow,q*vec2(.064,.32)+vec2(t*.15,.13*ripple)).r;
  float c=texture2D(flow,q*vec2(.13,1.2)+vec2(t*.32,0.)).r;
  return .44*a+.35*b+.21*c+.16*ripple;
}
vec3 heat(float k){
  vec3 color=mix(vec3(.012,.003,.007),vec3(.53,.135,.028),smoothstep(.0,.54,k));
  color=mix(color,vec3(1.,.69,.31),smoothstep(.38,.82,k));
  return mix(color,vec3(1.35,1.19,.92),smoothstep(.78,1.17,k));
}
vec3 skim(vec2 v,float r,vec3 sky,float hole,vec3 farLight){
  vec2 w=v*radius;
  float rim=(r-1.)*radius;
  float bend=atan(v.y,abs(v.x)+.001);
  float streak=gas(vec2(-bend*1.6,rim*4.6));
  float energy=.17+1.38*streak;
  vec3 amber=vec3(1.,.52,.21);
  vec3 light=sky*hole*.7;
  // A hot, grazing image around the shadow with a thin inner caustic.
  light+=heat(energy+.21-1.1*rim)*smoothstep(.0,.026,rim)*(1.-smoothstep(.09,.44,rim+.20*(.56-streak)));
  light+=amber*(.72*line(rim,.002)+.18*line(rim,.023)+.1*line(rim-.1,.17));
  light=mix(farLight,light,closeUp);
  // Resolve the near arc of the orbit into a single opaque sheet.
  // Its inner lip follows the projected ellipse, and the outer edge
  // sweeps past the camera as we cross the outermost orbit.
  float inner=opening*radius*sqrt(max(.0,2.32-v.x*v.x));
  float lip=-w.y-mix(inner,.048,closeUp)+.009*closeUp*sin(w.x*4.+passage*.76);
  float spread=1.-.98*closeUp;
  float orbit=length(vec2(v.x*spread,v.y*spread*spread/opening));
  float width=1.-smoothstep(2.86,3.56,orbit);
  float cover=smoothstep(0.,.32,closeUp)*width;
  float z=max(.0,lip);
  float range=1./(.094+z);
  // Perspective compression at the vanishing line. Camera travel along
  // the sheet makes the foreground whip past faster than the far edge.
  vec2 plane=vec2((w.x-.66)*range*.52,.26*range+passage*.21);
  float flowRate=gas(plane);
  float hot=gas(plane*vec2(1.53,2.23)+vec2(passage*.49,.13));
  float glint=smoothstep(.52,.77,hot);
  float wave=.95*flowRate+.41*hot+.34*glint;
  float level=.41*exp(-z*11.)+.69*wave+.21*line(z,.06)-.55*z;
  vec3 surface=heat(level)+vec3(.77,.41,.19)*glint*wave*.36;
  light=mix(light,surface,cover*smoothstep(-.012,.006,lip+.014*(flowRate-.5)));
  light+=cover*amber*(.084*line(lip,.07)+.22*line(lip,.021)+.2*line(rim,.18)*line(lip,.13));
  light+=cover*vec3(.09,.035,.012)*throttle*line(lip,.16);
  return light*(1.-smoothstep(.12,1.,sink));
}
void main(){
  vec2 uv=(screen-origin)*vec2(aspect,1.);
  vec2 p=uv/max(.002,radius);
  float r=length(p),aa=min(.18,fwidth(r));
  float rad=max(r,.001);
  // Deflect star rays near the shadow. During capture the remaining
  // field compresses and streaks toward the observer's last line of sight.
  float polar=angle+.38*fall;
  mat2 rot=mat2(cos(polar),-sin(polar),sin(polar),cos(polar));
  vec2 v=rot*p;
  vec2 ray=uv*(1.-.95/max(.88,rad*rad));
  float drag=.09/max(1.,rad*rad)+fall*2.1;
  ray=mat2(cos(drag),sin(drag),-sin(drag),cos(drag))*ray;
  vec2 skyUV=ray*vec2(.49,.98)+vec2(.35+.00123*clock,.47-.0007*clock);
  vec3 sky=texture2D(stars,skyUV).rgb*1.36;
  if(fall>.01){
    for(int i=1;i<9;i++){
      sky+=texture2D(stars,skyUV+ray*(float(i)*.025*fall)).rgb*.32;
    }
  }
  float hole=smoothstep(.993-aa,1.005+aa,r);
  vec3 light=sky*hole;
  if(r<6.&&closeUp<1.){
    vec2 disk=vec2(v.x,v.y/opening);
    float d=length(disk);
    float a=atan(disk.y,disk.x);
    float side=v.x/max(1.,r);
    float grain=hash(floor(p*278.)+floor(clock*12.)*.303);
    // The far side of the disk arcs over the silhouette. A second, dimmer
    // image curls underneath it. Flatten the two images at the ansae.
    bool upper=v.y>0.;
    float w=smoothstep(.91,2.04,abs(v.x));
    float bulge=upper?1.163:1.123;
    float warp=mix(1.65+(r-bulge)*3.63,d,w);
    float pa=atan(v.y,v.x);
    float height=abs(v.y);
    vec3 back=plasma(warp,pa,side,grain,aa)*(upper?.94:.72)*smoothstep(.025,.25,height);
    float shadow=1.-smoothstep(1.42,1.59+aa,d);
    float screenBand=(1.-smoothstep(3.06,3.46,d))*(1.-shadow);
    float front=(1.-smoothstep(.008,.225,v.y))*(1.-smoothstep(.04,.32,closeUp));
    vec3 nearDisk=plasma(d,a,side,grain,aa*.9);
    // Extra depth in the dark edge and a scattering halo in warm tones.
    vec3 amber=vec3(1.,.334,.097);
    float halo=.094*line(r-1.24,.29)+.035*line(r-1.48,.74);
    light+=(back+amber*halo)*(1.-front*screenBand)*hole;
    float thin=(.0085+aa*.24);
    light+=vec3(1.99,1.21,.513)*(line(r-1.,thin)*min(1.,.017/thin)+.14*line(r-1.,.031));
    light+=amber*(.038*line(r-1.,.096)+.047*line(r-1.68,.091)*hole);
    light*=smoothstep(.62,1.,r);
    light=light*(1.-front*screenBand)+nearDisk*front;
    float y=v.y+opening*sqrt(max(0.,3.55-v.x*v.x));
    light+=amber*(.099*line(y,.074)+.033*line(y,.182))*(1.-smoothstep(1.4,3.54,abs(v.x)))*(1.-closeUp);
    light+=vec3(.043,.011,.004)*line(d-3.47,.18)*(front+.32)*(1.-closeUp);
    light+=vec3(.118,.052,.013)*line(warp-3.29,.066)*hole;
    light=mix(light,sky,smoothstep(4.,5.9,r));
    light*=mix(1.,smoothstep(.56,1.03,r),smoothstep(.01,.9,fall));
  }
  if(closeUp>0.)light=skim(v,r,sky,hole,light);
  gl_FragColor=vec4(light,1.);
}
`

// Distant rocks on inclined orbits. Project to the same sky plane as
// the lensed light so they keep the correct inclination at any FOV.
function debris(scene,uniforms){
  const base=new T.IcosahedronGeometry(1,0)
  const orbits=new T.InstancedBufferGeometry().copy(base)
  const offsets=[]
  for(let i=0;i<118;i++){
    const v=(i*29%67)/67
    offsets.push(2.22+v*1.91,i*2.39996,.013+.062*((i*31%59)/59)**3,Math.sin(i*141.52))
  }
  orbits.setAttribute('orbit',new T.InstancedBufferAttribute(new Float32Array(offsets),4))
  orbits.instanceCount=offsets.length/4
  const field=new T.Mesh(orbits,new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      uniform vec2 origin;
      uniform float aspect, radius, clock, angle,opening,closeUp,sink;
      attribute vec4 orbit;
      varying vec3 pigment;
      void main(){
        float a=orbit.y-clock*1.136/pow(orbit.x,1.5);
        float ca=cos(a),sa=sin(a);
        vec2 offset=vec2(ca,opening*sa)*orbit.x+vec2(0.,.114*orbit.w);
        float rot=clock*.34+orbit.y;
        mat2 spin=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
        vec3 n=vec3(spin*normal.xy,normal.z);
        float angleLight=dot(n,normalize(vec3(-ca,-sa,-.28)));
        pigment=vec3(.046,.013,.019)+vec3(.62,.243,.081)*pow(max(angleLight,0.),1.86);
        float k=orbit.z*step(sa,.0)*(1.-.95*closeUp)*(1.-sink);
        vec2 xy=offset+(spin*position.xy)*k*vec2(1.32,.9);
        xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*xy;
        gl_Position=vec4(2.*(origin+xy*radius/vec2(aspect,1.))-1.,.999999,1.);
      }`,
    fragmentShader:'varying vec3 pigment; void main(){gl_FragColor=vec4(pigment,1.);}'
  }))
  field.frustumCulled=false;field.renderOrder=-900
  scene.add(field)
}

export function singularity(scene){
  const uniforms={origin:{value:new T.Vector2()},aspect:{value:1},radius:{value:0},clock:{value:0},
    flow:{value:currents()},closeUp:{value:0},passage:{value:0},throttle:{value:0},sink:{value:0},
    angle:{value:0},stars:{value:starAtlas()},opening:{value:.16},fall:{value:0},depth:{value:0}}
  const lens=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 screen; void main(){screen=uv;gl_Position=vec4(position.xy,.999999,1.);}',
    fragmentShader:fragment
  }))
  lens.name='Event horizon · lensed plasma'
  lens.frustumCulled=false;lens.renderOrder=-1000
  scene.add(lens);debris(scene,uniforms)
  return (time,aspect,x,y,radius,depth=0,fall=0,disc=null)=>{
    uniforms.origin.value.set(x,1-y)
    uniforms.clock.value=time
    uniforms.aspect.value=aspect
    uniforms.angle.value=.204+.035*Math.sin(time*.083)+depth*.094+fall*1.35
    uniforms.radius.value=radius
    uniforms.opening.value=.164+.014*Math.sin(.201*time)+depth*.044
    uniforms.closeUp.value=disc?.near||0
    uniforms.sink.value=disc?.sink||0
    if(disc){
      uniforms.passage.value=disc.age+disc.out*3.6
      uniforms.throttle.value=disc.fire
      uniforms.angle.value=T.MathUtils.lerp(uniforms.angle.value,disc.roll,disc.near)
      uniforms.opening.value=T.MathUtils.lerp(uniforms.opening.value,.033,disc.near)
    }
    uniforms.depth.value=depth
    uniforms.fall.value=fall
  }
}
