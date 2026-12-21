import * as T from 'three'
import {stepHorizon,createHorizon,retryRescue} from 'horizon-physics'
import {newDrive,spool} from 'jump-drive'

// The transit is a cinematic coast, outside the local gravity-well model.
// Rescue fuel and the local clock start on arrival.
const animationEnd=9
const portalX=t=>.5+.097*Math.sin(t*1.32)*Math.sin(Math.PI*t/animationEnd)
const portalY=t=>.565+.057*Math.cos(t*1.03)
// A single sightline through the exit. Nix sits in front of Vesper, so its
// angular separation and apparent radius grow faster over the last stretch.
export function exitView(t){
  const k=.18+.82*T.MathUtils.smoothstep(t,6.8,animationEnd)
  return {x:portalX(6.86),y:1-portalY(6.86),far:k,near:k/(1+.32*(1-k))}
}
export function createFlight(arrived=false,previous){
  const h={...createHorizon(),...newDrive(),arrived,jumpAge:arrived?animationEnd:0}
  if(arrived)retryRescue(h,previous)
  return h
}
export function navigate(h,burn,steer,dt,skip=false){
  if(!h.arrived){
    if(h.stage==='ready')return spool(h,dt)
    // Keep the cameras, sound and shaders on one curve. Compress the
    // central tunnel into a burst and slow down as Vesper comes into view.
    h.transitElapsed=skip?6:Math.min(6,h.transitElapsed+dt)
    h.stageTime=h.transitElapsed
    h.jumpAge=h.stageTime+3*T.MathUtils.smoothstep(h.stageTime,2.82,4.1)
    h.burn=h.jumpAge<6.86
    if(h.jumpAge<animationEnd-1e-6)return
    h.jumpAge=animationEnd
    h.arrived=true
    h.stage='approach'
    h.stageTime=0
    h.burn=false
    return
  }
  stepHorizon(h,burn,steer,dt)
}

const vertex=`
  varying vec2 v;
  uniform float gateDepth;
  void main(){
    v=uv;
    gl_Position=vec4(position.xy,gateDepth,1.);
  }
`
const passage=`
  varying vec2 v;
  uniform float time,aspect;
  uniform vec2 center;
  uniform sampler2D clouds;
  float mist(vec2 p){
    return dot(vec3(texture2D(clouds,p).r,texture2D(clouds,2.3*p).r,texture2D(clouds,5.6*p).r),vec3(.61,.27,.12));
  }
  float band(float x,float w){
    float p=x/w;
    return 1./(1.+p*p);
  }
  void main(){
    vec2 q=(v-center)*vec2(aspect,1.);
    float r=max(.00001,length(q));
    vec2 d=q/r;
    float a=atan(q.y,q.x);
    float drive=smoothstep(1.3,3.56,time);
    float warm=smoothstep(5.8,6.92,time);
    float leave=smoothstep(6.86,7.36,time);
    float spark=band(time-3.39,.139)+band(time-6.93,.135);
    float wall=drive*(1.-leave);
    // A rotating column of ice-blue gas seen along its axis. Sampling
    // direction rather than angle avoids a seam along the negative X axis.
    float z=log(.054+r)-time*(.21+.59*drive);
    float spin=.34*z+.34*sin(time*.89+r*1.56);
    d=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*d;
    float n=mist(d*.113+vec2(z*.022,.03));
    float f=mist(d*.38+vec2(z*.051,.011*time));
    float cloud=pow(max(.02,(.6*n+.4*f)-.27),2.);
    float ray=pow(texture2D(clouds,d*1.36+z*.015).r,3.);
    vec3 cold=mix(vec3(.075,.041,.42),vec3(.064,.72,1.64),smoothstep(.34,.82,n));
    vec3 flame=mix(vec3(1.35,.21,.081),vec3(2.04,.89,.39),n);
    vec3 gas=mix(cold,flame,warm*.71);
    float tunnel=smoothstep(.026,.31,r)*(1.-smoothstep(.47,1.65,r));
    vec3 light=gas*(cloud*(1.35+tunnel*1.6)+(.038+.12*ray)*tunnel)*drive;
    // The tunnel is seen through the opening before the camera crosses
    // the hexagonal lip. Straight sides melt into the vortex as it passes.
    float forming=smoothstep(1.46,2.78,time);
    float gate=.004+.126*forming+1.56*pow(smoothstep(3.13,3.93,time),2.);
    gate=mix(gate,.109+(1.+aspect)*leave*leave,step(4.3,time));
    vec2 qa=abs(q);
    float hex=max(qa.y,dot(qa,vec2(.8660254,.5)));
    float delta=mix(hex,r,smoothstep(3.36,4.2,time))-gate;
    float link=1.-smoothstep(3.36,3.9,time);
    float windowMask=1.-link*smoothstep(-.001,.012,delta);
    light*=windowMask;
    wall*=windowMask;
    float hot=band(delta,.0036+.004*gate)+.3*band(delta,.026)+.14*band(delta,.083);
    float arcs=smoothstep(.07,.43,sin(6.*a+time*2.));
    float line=band(delta-.012,.0018)*arcs+band(delta+.016,.0027)*(1.-arcs);
    float charge=forming*(1.-smoothstep(3.7,4.12,time))+smoothstep(5.28,6.74,time);
    vec3 pulse=mix(vec3(.20,1.08,2.35),vec3(2.81,1.17,.32),warm);
    light+=pulse*charge*(hot*(.31+n)+line);
    float beam=band(q.y,.0028)*(1.-smoothstep(.07,.92,r));
    light+=(.082+.86*spark)*pulse*(beam+2.46*band(r,.038)+.23*band(r,.17))*forming;
    // The far sky is already a separate, fully rendered layer behind
    // the exit aperture. Only pixels swept by the rim expose it.
    float mask=time<6.86?1.:smoothstep(-.012,.02,delta);
    float alpha=(max(wall,.001)*mask+min(hot*charge,.55))*smoothstep(.6,1.7,time);
    vec3 veil=light*mask+pulse*max(0.,spark-.046)*.22;
    gl_FragColor=vec4(veil/max(alpha,.07),min(1.,alpha));
  }
`

// Individual streamers occupy different depths and move toward the eye.
// The endpoints are projected separately, giving real perspective streaks.
function streams(parent,uniforms){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  const seeds=[]
  for(let i=0;i<550;i++)seeds.push(i*2.39996,(i*.381451)%1,(i*.733521)%1,(i*.31793)%1)
  g.setAttribute('trail',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  g.instanceCount=seeds.length/4
  const stream=new T.Mesh(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`
      uniform vec2 center;
      uniform float time,aspect,gateDepth;
      attribute vec4 trail;
      varying float intensity,edge,tone;
      void main(){
        float speed=smoothstep(1.1,3.5,time);
        float stop=1.-smoothstep(6.74,7.28,time);
        float flight=.091*time+.279*max(0.,time-1.35)*max(0.,time-1.35)/3.;
        float u=fract(trail.z+flight*(.74+.33*trail.y));
        float z=11.*(1.-u)+.18;
        float angle=trail.x+.216*sin(time*.64+trail.y*.24);
        vec2 dir=vec2(cos(angle),sin(angle));
        float span=.18+trail.y*1.82;
        float len=(.079+.95*speed*speed)*(1.+trail.w);
        float r=span/(z+position.y*len);
        float width=(.0006+trail.w*trail.w*.00165)*(.38+r);
        vec2 xy=r*dir+position.x*width*vec2(-dir.y,dir.x);
        gl_Position=vec4((center+xy/vec2(aspect,1.))*2.-1.,gateDepth,1.);
        intensity=smoothstep(0.,.13,u)*(1.-smoothstep(.9,1.,u))*speed*stop*(1.-position.y)*(.37+1.3*trail.w);
        edge=position.x;
        tone=trail.y;
      }`,
    fragmentShader:`
      varying float intensity,edge,tone;
      void main(){
        vec3 tint=mix(vec3(.15,.36,1.),vec3(.44,1.13,1.76),tone);
        gl_FragColor=vec4(tint,intensity*(1.-abs(edge)));
      }`
  }))
  stream.frustumCulled=false;stream.renderOrder=-3
  parent.add(stream)
}

// A single instanced draw for the glass cells. Axial coordinates give the
// web shared edges, while each face can pivot and retreat independently.
function honeycomb(parent,uniforms){
  const g=new T.InstancedBufferGeometry(),vertices=[],cells=[]
  const corner=i=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3),0]
  for(let i=0;i<6;i++)vertices.push(0,0,0,...corner(i),...corner(i+1))
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
    const ring=Math.max(Math.abs(i),Math.abs(j),Math.abs(i+j))
    if(ring>9)continue
    const seed=(Math.sin(87.48*i+51.26*j)*731.91%1+1)%1
    cells.push(1.5*i,Math.sqrt(3)*(j+i*.5),ring,seed)
  }
  g.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(cells),4))
  g.instanceCount=cells.length/4
  const web=new T.Mesh(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 cell;
      uniform vec2 center;
      uniform float aspect,time,gateDepth;
      varying vec2 local;
      varying vec4 fire;
      void main(){
        float ring=cell.z,seed=cell.w;
        float age=time-.62-ring*.135-seed*.17;
        float grow=smoothstep(0.,.38,age);
        float front=1.-smoothstep(.13,.61,age);
        float part=smoothstep(1.45,2.8,time);
        float zoom=smoothstep(3.13,3.93,time);
        float blow=zoom*zoom;
        float radial=length(cell.xy);
        float wake=smoothstep(1.56,2.81,time)*6.7+blow*42.;
        float unlock=smoothstep(radial-1.7,radial+.9,wake);
        float kick=sin(unlock*3.141593);
        vec2 outward=cell.xy/max(.01,radial);
        float angle=(1.-grow)*1.46+unlock*1.33;
        vec2 panel=position.xy;
        float across=dot(outward,panel);
        panel+=across*(cos(angle)-1.)*outward;
        float z=1.21-.23*part-.96*blow-.012*across*sin(angle)
          +.062*sin(radial*.86-time*4.7)*(front+kick)+.12*(1.-grow);
        vec2 offset=cell.xy+outward*(kick*(.39+seed)+unlock*1.8);
        vec2 point=offset+panel*(.985-.22*kick)*grow;
        point*=.027*min(1.,aspect*1.44);
        // A foreshortened sheet flattens as the pilot lines up.
        float yaw=.57*(1.-smoothstep(.8,2.86,time));
        z+=point.x*sin(yaw);
        point.x*=cos(yaw);
        vec2 ndc=2.*center-1.+2.*point/(max(.02,z)*vec2(aspect,1.));
        gl_Position=vec4(ndc,gateDepth,1.);
        local=position.xy;
        float edge=1.-smoothstep(6.1,9.8,ring+1.5*seed);
        float arc=.5+.5*cos(radial*1.79-time*6.3+seed*.91);
        fire=vec4(grow*(1.-unlock)*edge*(1.-smoothstep(3.45,3.88,time)),
          front+kick+arc*.24,seed,ring/9.);
      }`,
    fragmentShader:`
      varying vec2 local;
      varying vec4 fire;
      void main(){
        if(fire.x<.002)discard;
        vec2 p=abs(local);
        float edge=.8660254-max(p.y,dot(p,vec2(.8660254,.5)));
        float aa=max(fwidth(edge),.008);
        float line=1.-smoothstep(.008,.023+aa,edge);
        float inset=1.-smoothstep(.006,.009+aa,abs(edge-.119));
        float node=smoothstep(.88,1.,length(p));
        float live=fire.y,seed=fire.z;
        vec3 glass=mix(vec3(.046,.098,.29),vec3(.078,.49,.69),seed);
        vec3 hot=mix(vec3(.10,.86,1.),vec3(.49,.30,1.),fire.w*fire.w);
        float glow=exp(-edge*8.);
        vec3 face=glass*(.71+.25*local.y+live*.72);
        face+=hot*(glow*.46+live*.21+inset*.18*seed);
        face+=vec3(.36,1.,1.24)*(line+node)*(.67+live);
        gl_FragColor=vec4(face,fire.x*min(.96,.28+line*.62+node+glow*.26+live*.3));
      }`
  }))
  web.renderOrder=-5
  web.frustumCulled=false
  parent.add(web)
  return web
}

export function jumpEffect(scene){
  const layer=new T.Group()
  layer.name='Interstellar passage'
  const values=new Uint8Array(256*256)
  let seed=11471
  for(let i=0;i<values.length;i++){
    seed=seed*16807%2147483647
    values[i]=seed%256
  }
  const tex=new T.DataTexture(values,256,256,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  const u={time:{value:0},aspect:{value:1},center:{value:new T.Vector2(.5,.6)},clouds:{value:tex},gateDepth:{value:0}}
  const surface=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,vertexShader:vertex,fragmentShader:passage
  }))
  surface.renderOrder=-4;surface.frustumCulled=false
  const web=honeycomb(layer,u)
  layer.add(surface);streams(layer,u);scene.add(layer)
  return (h,camera)=>{
    const t=h.jumpAge
    layer.visible=h.stage==='jump'&&t>.6&&t<7.42
    web.visible=t<3.9
    u.time.value=t
    u.aspect.value=camera.aspect
    u.center.value.set(portalX(t),portalY(t))
    // Draw the aperture between the pod and both destination bodies. A
    // far-plane overlay lets the planet's depth buffer punch through it.
    const p=camera.projectionMatrix.elements
    u.gateDepth.value=p[14]/160-p[10]
  }
}
