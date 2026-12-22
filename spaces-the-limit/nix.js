import * as T from 'three'
import {mat,group,live} from 'kit'
import {model} from 'hardware'
import {glow,pi,tau} from 'studio'
import {white,seam,steel,ink,flame,mint,lamp,signal} from 'forms'

const R=195, {lerp,smoothstep:ease}=T.MathUtils
const ice=glow(0x40dbff,1.02), slab=0x42516e, rock=0x343353
const visor=mat(0xff902d,{metalness:.38,roughness:.19,emissive:0x6c2509})

// Faceted, tidally stretched ice with dark channels and copper-lit ridges.
// The flats around the landing site are part of the same globe seen on arrival.
export function iceWorld(parent){
  const mesh=new T.IcosahedronGeometry(1,48), pos=mesh.attributes.position
  const colors=[],c=new T.Color(),snow=new T.Color(0x6b91aa)
  const palette=[0x0b1c3a,0x123863,0x166886,0x458995,0x97c6d2,0xe4efef].map(k=>new T.Color(k))
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const a=Math.sin(x*6+z*7+y*4)+.6*Math.sin(10*y-11*z+3*x)+.38*Math.sin(16*x+12*z)
    const ridge=Math.sin(16*y+4*a+z*2)+.36*Math.sin(29*y+11*x+28*z)+.2*Math.cos(54*x-21*y)
    const n=.47+.225*a+.172*ridge+.056*Math.sin(57*z+23*y)+.045*Math.cos(104*x-76*z)
    const mask=ease(1-y,.0015,.018)
    const r=R+mask*(Math.max(n-.55,0)*5.6+.32*ridge)
    pos.setXYZ(i,r*x*(1+.068*mask),r*y,r*z)
    const level=Math.max(0,Math.min(4.999,6*n-.5)),band=Math.floor(level)
    c.copy(palette[band]).lerp(palette[band+1],level-band).lerp(snow,1-mask)
    colors.push(c.r,c.g,c.b)
  }
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh.computeVertexNormals()
  const planet=group(parent,0,-R-.86,0)
  const loss={value:0}
  const crust=mat(0xffffff,{vertexColors:true,flatShading:true,roughness:.83})
  // Follow the stretched surface in model space, even during the dive.
  // The narrow blue seams are openings in the ice under tidal stress.
  crust.onBeforeCompile=shader=>{
    shader.uniforms.loss=loss
    shader.vertexShader='uniform float loss;varying vec3 icePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      icePos=position;
      float tide=smoothstep(.23,.94,dot(normalize(position),vec3(.83,.37,.38)));
      float scar=.54+.22*sin(.13*position.y+.07*position.x)+.24*sin(.088*position.z-.06*position.y);
      transformed*=1.-.41*loss*tide*scar;`)
    shader.fragmentShader='varying vec3 icePos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 p=icePos-vec3(0.,195.,0.);
      float ripple=sin(dot(p,vec3(.132,.076,.122)))+.55*sin(.37*p.x+.21*p.y)
        +.26*sin(.71*p.z+.57*p.x)+.09*sin(2.3*p.x+1.04*p.z);
      float r=sin(.077*p.z-.042*p.x+.037*p.y+.18*ripple+.69);
      float s=sin(.044*p.z+.104*p.x+.053*p.y+.27*ripple-1.);
      float d=min(abs(r),abs(s)+.13*max(0.,cos(p.x*.22)+.15));
      float aa=max(.002,fwidth(d)*.7);
      float fissure=1.-smoothstep(.006,.012+aa,d);
      float glow=1.-smoothstep(.01,.075+aa,d);
      float strength=smoothstep(4.,6.,length(p))*min(1.,.026/aa);
      diffuseColor.rgb*=1.-.53*glow*strength;
      totalEmissiveRadiance+=vec3(.04,.64,1.)*(1.62*fissure+.23*glow)*strength;
      diffuseColor.rgb*=.95+.04*ripple;
    `)
  }
  live(planet,mesh,crust)
  // An atmospheric limb on the outside only. Keep the landing site crisp.
  const air=new T.ShaderMaterial({
    uniforms:{density:{value:1}},transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying float edge; void main(){ vec4 p=modelViewMatrix*vec4(position,1.);edge=dot(normalize(normalMatrix*normal),normalize(p.xyz));gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying float edge; uniform float density; void main(){gl_FragColor=vec4(.09,.62,1., density*.62*smoothstep(.0,.33,edge));}'
  })
  const limb=live(planet,new T.SphereGeometry(R*1.05,80,56),air,0,0,0,{sx:1.066})
  limb.renderOrder=-6 // inside the destination sky, behind the exit aperture
  return (k,erosion=0)=>{loss.value=erosion;air.uniforms.density.value=k*(1-.86*erosion);limb.visible=k>0}
}

function beaconBase(c){
  c.cyl(3.87,4.36,.8,ink,0,-.56,0,{n:12})
  c.cyl(3.97,3.99,.14,flame,0,-.24,0,{n:12})
  c.cyl(3.92,3.97,.18,white,0,-.105,0,{n:12})
  c.cyl(3.73,3.76,.06,slab,0,-.03,0,{n:12})
  for(const [r,m] of [[1.13,seam],[2.73,ice],[3.43,white]])c.torus(r,.025,m,0,.005,0,{rx:pi/2,n:64})
  for(let i=0;i<24;i++){
    const g=c.at(0,0,0,tau*i/24)
    g.box(.074,.018,i%3?.17:.42,white,0,.013,3.16)
    if(i%2)continue
    g.box(.48,.07,.18,mint,0,.012,3.71)
    g.box(.68,.68,.28,steel,0,-.45,4.02)
    g.box(.42,.44,.35,flame,0,-.48,4.06)
    if(i%6===0)continue
    g.cyl(.07,.12,.35,ink,0,.12,3.86)
    g.cyl(.07,.07,.16,lamp,0,.35,3.86)
  }
  for(const s of [-1,1]){
    c.box(.14,.015,1.31,white,s*.41,.01,0)
    c.box(.92,.015,.15,white,0,.01,0)
  }
  // Raised walkway to the shelter and a pair of rescue strobes.
  c.box(6,.42,1.56,ink,5.9,-.27,.57)
  for(let i=0;i<17;i++){
    const x=3.74+i*.316
    c.box(.3,.059,1.44,seam,x,-.034,.57)
    for(const z of [-.08,1.23])c.box(.29,.04,.056,i%3?flame:lamp,x,-.005,z)
  }
  for(const x of [-4.36,4.36]){
    c.cyl(.26,.42,.89,ink,x,-.44,-1.42)
    c.cyl(.092,.125,1.88,white,x,.91,-1.42)
    for(const y of [.16,1.33,1.72])c.cyl(.149,.149,.125,flame,x,y,-1.42)
    c.cyl(.12,.12,.54,mint,x,2,-1.42)
  }
  const pod=c.at(8.8,-.08,-.8,-.54)
  pod.cyl(2.66,3.1,.88,steel,0,-.45,0,{n:8})
  pod.cyl(2.42,2.45,1.62,white,0,.8,0,{n:8})
  pod.cyl(2.45,2.45,.44,ink,0,1.16,0,{n:8})
  pod.cyl(2.11,2.55,.28,flame,0,1.69,0,{n:8})
  pod.cyl(.85,2.14,.6,white,0,2.1,0,{n:8})
  pod.box(1.05,1.59,.68,ink,0,.795,2.2)
  pod.box(.87,1.21,.12,seam,0,.65,2.55)
  pod.box(.66,.09,.095,signal,0,1.39,2.57)
  for(let i=0;i<8;i++){
    const panel=pod.at(0,0,0,(i+.5)*pi/4)
    panel.box(1.12,.25,.066,ice,0,1.16,2.28)
    panel.box(.38,.19,.051,steel,0,.43,2.29)
  }
  pod.rod([0,2,0],[0,4.38,0],.04,steel)
  pod.blob(.115,signal,0,4.4,0)
  // Impact wreck with a broken array and two separated tanks.
  const wreck=c.at(-7.6,.1,-1.1,.72)
  wreck.cyl(1,1,3.36,white,0,.06,0,{rz:1.21,n:10})
  for(let i=-1;i<=1;i++)wreck.cyl(1.025,1.025,.22,i===1?ink:flame,i*.97,.06-i*.36,0,{rz:1.21,n:10})
  wreck.box(2,.089,1.4,ink,-.32,.98,.98,{rx:.36,rz:-.21})
  for(let k=0;k<5;k++)wreck.box(.026,.07,1.38,seam,-1.2+.39*k,1.2-k*.08,.98,{rx:.36,rz:-.21})
  wreck.rod([0,.41,0],[1.41,2.18,0],.041,steel)
  wreck.blob(.122,signal,1.41,2.18,0)
}

function ridges(c,rand){
  for(let i=0;i<340;i++){
    const a=tau*rand(),d=6+Math.pow(rand(),1.3)*60
    const x=Math.cos(a)*d,z=Math.sin(a)*d
    if(z>0&&Math.abs(x)<10+z*.75||Math.abs(z)<4&&d<13)continue
    const scale=(.07+rand()**3)*Math.min(5.4,d*.24)
    const y=-.85-d*d/(2*R)
    const height=scale*(.56+1.75*rand())*(z>0?.54:1)
    const k=rand()
    c.blob(1,k<.3?rock:k<.6?0x45577e:0x57839e,x,y,z,
      {detail:0,sx:scale*1.36,sy:height,sz:scale,ry:a,rz:-.11})
    if(k>.42)c.blob(1,0xabc8cf,x+.036*height,y+height*.43,z,{detail:0,sx:scale*1.12,sy:height*.62,sz:scale*.83,ry:a,rz:-.11})
    if(k<.15)c.cone(.4*scale,2*height,0x53bbd2,x+scale*.81,y+.56*height,z,{n:5,rz:-.31})
  }
  for(let i=0;i<94;i++){
    const x=rand()*30-15,z=rand()*19-10
    if(Math.hypot(x,z)<4.28)continue
    const size=.08+rand()**2*.49
    c.blob(size,i%3?steel:0xb1e2ec,x,-.85-(x*x+z*z)/(2*R),z,{detail:0,sy:.5+rand(),ry:z})
  }
}

// A jointed crew member with a gold visor, pressure pack and suit light.
function survivor(root){
  const actor=group(root),suit=group(actor)
  const shade=live(root,new T.CircleGeometry(.26,16),new T.MeshBasicMaterial({color:0x091021,transparent:true,opacity:.6,depthWrite:false}),0,.041,0,{rx:-pi/2})
  const glass=mat(0x3b1d27,{roughness:.22,metalness:.25})
  model(suit,c=>{
    c.box(.287,.33,.21,flame,0,.426,0,{r:.054})
    c.box(.235,.27,.127,white,0,.45,-.129,{r:.043})
    c.box(.172,.127,.05,ink,0,.45,.116,{r:.016})
    c.box(.104,.024,.015,ice,0,.47,.144)
    c.cyl(.126,.121,.07,ink,0,.599,0)
    c.blob(.184,white,0,.755,0,{detail:3,sy:1.02})
    c.blob(.168,glass,0,.748,.065,{detail:2,sy:.74,sz:.83})
    c.blob(.159,visor,0,.751,.084,{detail:2,sy:.672,sz:.8})
    c.box(.131,.018,.015,white,-.015,.813,.186)
    c.box(.1,.038,.059,lamp,0,.935,.022)
  })
  const joints=[-1,1].map(s=>{
    const arm=model(suit,c=>{
      c.cyl(.066,.055,.22,white,0,-.096,0)
      c.cyl(.068,.066,.066,flame,0,-.067,0)
      c.blob(.06,ink,0,-.223,.038)
    })
    arm.position.set(.177*s,.542,0)
    const leg=model(suit,c=>{
      c.cyl(.071,.064,.236,white,0,-.104,0)
      c.box(.132,.088,.192,ink,0,-.236,.028,{r:.023})
    })
    leg.position.set(.081*s,.281,0)
    return {arm,leg,s}
  })
  function update(h,t){
    const f=h.stage==='boarding'?h.progress:h.crew?1:0
    const step=ease(f,.08,.60),climb=ease(f,.595,.917),hatch=ease(f,.899,.998)
    const walking=f>.09&&f<.94
    actor.visible=hatch<.99
    // Arc around the forward foot, stay on the camera side of the rungs
    // and cross the short ramp only once the boots clear its top step.
    const z=.59+1.12*ease(step,0,.62)-.10*ease(step,.8,1)-.13*climb
    actor.position.set(lerp(4.61,h.offset*.44,step),1.36*climb+.19*hatch,z-.79*hatch)
    shade.visible=climb<.4
    shade.position.set(actor.position.x,.041,actor.position.z)
    actor.rotation.set(0,lerp(-.38,-1.57,ease(f,.08,.25))-1.57*ease(f,.53,.64),0)
    actor.scale.setScalar(.86*(1-.29*hatch))
    suit.position.y=walking?.034*Math.abs(Math.sin(12*t)):0
    for(const {s,leg,arm} of joints){
      const swing=walking?s*.51*Math.sin(t*12):0
      const climbing=ease(f,.59,.68)*(1-hatch)
      leg.rotation.x=swing-.39*climbing
      arm.rotation.x=-swing-climbing*1.63
      arm.rotation.z=s*(s>0&&f<.12?2.37+.37*Math.sin(t*5):.16)
      if(h.capture==='mira'&&h.stageTime>.96){
        leg.rotation.x=s*.54*Math.sin(6*t)
        arm.rotation.z=s*(1.24+.53*Math.sin(9*t+s))
      }
    }
  }
  return {actor,shade,update}
}

// Ice torn from the sunlit limb accelerates into the disc. The start point
// follows the globe in camera space, and the far end follows the lens.
// Fractures arrive in step with the 4.5 s tidal cycle. The polar pad
// retains its scale in the last few metres of the camera dive.
export function remainingRadius(time){
  let radius=1-.011*Math.min(25,time)
  for(let i=0;i<5;i++)radius-=.073*ease(time-4.5*i,1.58,2.95)
  return radius
}

function tidalStream(frame,base){
  // A single draw call for powder, splinters and discrete pieces of crust.
  const count=460,geo=new T.IcosahedronGeometry(1,0)
  const p=geo.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const k=Math.floor(i/3)
    const v=[.24,.70,.41,1,.56,.84,.32][k%7]
    colors.push(v,v,v)
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    p.setXYZ(i,x+.18*y,y*(1+.27*x),z+.22*x*y)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const stream=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true}),count)
  stream.name='Vesper · tidal disruption of Nix'
  stream.frustumCulled=false
  stream.instanceMatrix.setUsage(T.DynamicDrawUsage)
  frame.add(stream)
  const grain=new T.Object3D(),center=new T.Vector3()
  const frost=new T.Color(0x8ee8ff),hot=new T.Color(0xffb573),color=new T.Color()
  const pieces=Array.from({length:count},(_,i)=>({
    phase:i*.618034%1,rate:.16+.14*((i*37%71)/71),
    scatter:Math.sin(51*i+2)*Math.cos(7*i),wobble:Math.sin(231*i+1),
    size:i<4?.185+.083*(i%2):i<26?.043+.06*(i%5)/4:.006+.021*((i*31%79)/79)**5
  }))
  return (time,camera,x,y,radius,local)=>{
    stream.visible=base.visible&&local<.46
    if(!stream.visible)return
    center.set(0,-R-.86,0).multiplyScalar(base.scale.x).applyQuaternion(base.quaternion).add(base.position)
    const height=2*Math.tan(camera.fov*pi/360)
    const range=-center.z,scale=1/(height*range),r=R*base.scale.x*scale
    const a=center.x*scale+.58*r,b=center.y*scale+.38*r
    const endX=(x-.5)*camera.aspect,endY=.5-y
    const weight=(1-ease(local,.045,.46))*(1-ease(r,.126,.30))
    const span=Math.min(r,.73*radius)
    for(let i=0;i<count;i++){
      const f=pieces[i]
      // A fresh slab lifts free as each surge peaks. The other particles
      // are already in flight when the far side of the portal opens.
      const phase=i<4?((time+18-1.67+i*1.125)%4.5)/4.5:(f.phase+time*f.rate+3)%1
      const u=.44*phase+.56*phase*phase
      const bend=4*u*(1-u),width=span*(.27+.25*bend)*(1-u)
      const sx=lerp(a,endX,u)-bend*.14*radius+f.wobble*width*.57
      const sy=lerp(b,endY,u)+bend*.62*radius+width*f.scatter+.044*span*Math.sin(f.phase+time*2)
      const d=range*(1+.98*u)-.58*R*base.scale.x
      const size=i<26?f.size*span:Math.max(.00089,f.size*Math.max(span,.051))
      const s=d*height*size*weight*ease(phase,0,.078)*(1-ease(u,.66,.97))
      grain.position.set(sx*d*height,sy*d*height,-d)
      grain.rotation.set(f.phase+time*f.rate*6,time*f.wobble,.84-1.85*u+f.scatter)
      grain.scale.set(s*(1.21+u),s*.83,s)
      grain.updateMatrix()
      stream.setMatrixAt(i,grain.matrix)
      stream.setColorAt(i,color.copy(frost).lerp(hot,ease(u,.33,.82)).multiplyScalar(i<26?.88+.3*f.wobble:2.4+1.4*f.wobble))
    }
    stream.instanceMatrix.needsUpdate=stream.instanceColor.needsUpdate=true
  }
}

export function rescueSite(parent){
  const base=group(parent)
  const iceRim=iceWorld(base)
  let seed=9942
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const site=model(base,c=>{ridges(c,rand);beaconBase(c)})
  const crew=survivor(site)
  // Keep the same light count from orbit through touchdown. A hidden light
  // changes every lit shader variant just as the ridge enters the frame.
  const beacon=new T.PointLight(0xff692e,0,4)
  parent.add(beacon)
  const shadow=live(site,new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x051322,transparent:true,opacity:.65,depthWrite:false}),0,.039,0,{rx:-pi/2})
  const drift=Array.from({length:32},()=>{
    const r=.04+rand()**3*.72
    const shard=live(site,new T.IcosahedronGeometry(r,0),rand()>.5?slab:0x85bbcf)
    return {shard,u:rand(),z:-5-rand()*16,rate:.12+rand()*.071}
  })
  return {base,crew,shadow,beacon,trail:tidalStream(parent,base),update(h,t,y,x,depth){
    iceRim(1-ease(depth,.46,.83),(1-remainingRadius(h.time))*1.48)
    site.visible=depth>.12
    if(!site.visible)return
    // Bring the ridge over the horizon before the camera can resolve it.
    site.position.y=-11*(1-ease(depth,.12,.48))
    crew.update(h,t)
    site.updateMatrix()
    base.updateMatrix()
    beacon.position.set(4.74,1.1,.65).applyMatrix4(site.matrix).applyMatrix4(base.matrix)
    beacon.intensity=h.crew?.7:3.4+3*Math.sin(t*5)
    for(const {shard,u,z,rate} of drift){
      const k=(u+t*rate)%1
      shard.position.set(lerp(-18+30*u,6-z*.13,k*k),-1.5+4*k+11*k*k,z-9*k*k)
      shard.rotation.set(t*rate*9,u+t*.41,k*14)
      shard.scale.setScalar(ease(k,0,.22)*(1-ease(k,.64,1)))
    }
    shadow.visible=Math.abs(x)<3.62&&y<11
    shadow.position.x=x
    shadow.scale.setScalar(1.38+.09*y)
    shadow.material.opacity=.65/(1+y*.44)
  }}
}
