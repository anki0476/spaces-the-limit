import * as T from 'three'
import {steel,seam,ink,ochre,chalk} from 'forms'

const offset=-.28

// Eight fixed outlets on the concrete apron, clear of the tower foot and
// the engine camera. Each outlet faces inward along its local -Z axis.
function monitor(g){
  g.box(.38,.08,.41,steel,0,1.04,2.6,{r:.018})
  g.cyl(.116,.145,.18,seam,0,1.16,2.6)
  g.cyl(.14,.14,.047,ochre,0,1.215,2.6)
  g.rod([-.15,1.275,2.6],[.15,1.275,2.6],.101,steel)
  g.rod([0,1.255,2.63],[0,1.41,2.395],.096,chalk)
  g.rod([0,1.36,2.47],[0,1.406,2.4],.11,ochre)
  g.rod([0,1.406,2.4],[0,1.43,2.365],.09,ink)
}

// Each particle is a streak oriented along its projected velocity. Sample
// emission time back along the arc so opening/closing travels down the jet.
const vertexShader=`
  uniform float clock,night;
  attribute vec4 jet;  // radial direction, particle type, time offset
  attribute vec4 seed;
  varying vec4 tint;
  varying vec2 corner;
  void main(){
    vec3 radial=vec3(jet.x,0.,jet.y),across=vec3(jet.y,0.,-jet.x);
    float travel=.37+.065*seed.x;
    float heat=smoothstep(0.,.19,clock)*(1.-smoothstep(.64,1.5,clock));
    float u,age,width,reach,opacity;
    vec3 p,v;
    if(jet.z<.5){
      u=fract(clock/travel+jet.w);
      age=u*travel;
      float spread=.054+(.057+.19*seed.w*seed.w)*u*u;
      float side=seed.y*spread;
      float rise=1.18+.29*seed.z;
      float range=1.52+seed.x*.15;
      p=radial*(2.365-range*u)+across*side;
      p.y=1.43+rise*u-(rise+.402)*u*u+seed.z*spread*(1.-u);
      v=-radial*range+across*side;
      v.y=rise-2.*(rise+.402)*u;
      width=(.009+.026*seed.w)*(1.-.23*u);
      reach=(.092+.061*seed.w)*(1.-.38*u);
      opacity=(.65-.15*u)*smoothstep(0.,.045,u+.015);
    }else{
      // Droplets rebound off the deck, then break up into a fine veil.
      bool mist=jet.z>1.5;
      float life=(mist?.63:.28)+.12*seed.w;
      u=fract(clock/life+jet.w);
      age=travel+life*u;
      float speed=mist?.85:1.16;
      float kick=seed.z*speed+.64*heat;
      float lift=mist?.27+.52*seed.w:.42+seed.w*1.04;
      p=radial*(.775+.16*seed.x+kick*u)+across*seed.y*(.16+.57*u);
      p.y=1.04+lift*u*(mist?1.:1.-u);
      v=radial*kick+across*seed.y*.57;
      v.y=lift*(1.-2.*u);
      width=mist?.13+.30*u:.004+.009*seed.w;
      reach=mist?width:.014+.031*seed.w;
      opacity=mist?.17*(1.-u):.88*(1.-u*u);
    }
    float emitted=clock-age-.06*abs(seed.x);
    float valve=smoothstep(-2.88,-2.61,emitted)*(1.-smoothstep(.82,1.42,emitted));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec3 velocity=mat3(modelViewMatrix)*v;
    vec2 axis=normalize(velocity.xy*abs(eye.z)+velocity.z*eye.xy+vec2(.00001));
    corner=position.xy*2.;
    eye.xy+=(axis*reach*corner.x+vec2(-axis.y,axis.x)*width*corner.y)*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*eye;
    vec3 water=mix(vec3(.23,.59,.85),vec3(1.,1.14,1.22),seed.w);
    water*=mix(vec3(1.),vec3(.37,.54,.79),night);
    water+=vec3(1.45,.49,.095)*heat*(1.-smoothstep(.6,2.32,length(p.xz)));
    tint=vec4(water,opacity*valve*smoothstep(.52,1.17,-eye.z));
  }
`
const fragmentShader=`
  varying vec4 tint;
  varying vec2 corner;
  void main(){
    float mask=max(0.,1.-dot(corner,corner));
    gl_FragColor=vec4(tint.rgb,tint.a*mask*mask);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Fold the apron into eight sectors to shade the expanding splash at
// each impact point, with the original deck markings visible underwater.
function runoff(uniforms){
  const film=new T.Mesh(new T.CircleGeometry(1.94,48),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 deck;
      void main(){
        deck=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,night,offset;
      varying vec2 deck;
      void main(){
        float sector=.78539816;
        float a=offset+sector*floor(.5+(atan(deck.x,deck.y)-offset)/sector);
        float d=distance(deck,.82*vec2(sin(a),cos(a)));
        float t=clock+2.47;
        vec2 p=deck*31.;
        float wave=sin(p.x+sin(1.9*p.y+t*8.))*cos(p.y-t*6.);
        float crest=sin(d*42.-t*24.+wave*2.);
        float wet=smoothstep(0.,.37,t-d*.72+.05*wave)*(1.-smoothstep(1.41,2.63,clock));
        wet*=1.-smoothstep(.63,.99,d+.065*wave);
        float foam=(1.-smoothstep(.03,.4,d))*(.87+.16*wave)+.46*smoothstep(.66,1.,crest)*max(wave,0.);
        vec3 rgb=mix(vec3(.036,.17,.26),vec3(.79,1.,1.14),foam);
        rgb*=1.-night*vec3(.61,.47,.25);
        gl_FragColor=vec4(rgb,wet*(.34+.57*foam));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  film.rotation.x=-Math.PI/2
  film.position.y=1.028
  return film
}

export function waterDeluge(c,root){
  const jets=[],seeds=[]
  // Local sequence keeps this effect repeatable without touching world or flight RNG.
  let state=7281
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4+offset
    monitor(c.at(0,0,0,angle))
    for(let j=0;j<408;j++){
      jets.push(Math.sin(angle),Math.cos(angle),j<252?0:j<376?1:2,random())
      seeds.push(2*random()-1,2*random()-1,2*random()-1,random())
    }
  }
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  geometry.setAttribute('jet',new T.InstancedBufferAttribute(new Float32Array(jets),4))
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  geometry.instanceCount=jets.length/4
  const uniforms={clock:{value:0},night:{value:0},offset:{value:offset}}
  const spray=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false
  }))
  spray.name='Pad water deluge'
  spray.frustumCulled=false
  spray.renderOrder=1
  spray.add(runoff(uniforms))
  root.add(spray)
  return (seconds,night)=>{
    spray.visible=seconds!=null&&seconds> -2.88&&seconds<2.7
    if(!spray.visible)return
    uniforms.clock.value=seconds
    uniforms.night.value=night
  }
}
