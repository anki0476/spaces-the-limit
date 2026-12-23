import * as T from 'three'
import {group,mat,canvasTexture} from 'kit'
import {pi,tau} from 'studio'
import {white,steel,ink,flame,lamp,mint} from 'forms'
import {model} from 'hardware'
import {lander} from 'vessels'
import {drive,jet} from 'journey'
import {photovoltaic} from 'orbital-hardware'
import {rescueSite,remainingRadius} from 'nix'
import {makeBreakup} from 'tidal'

const {smoothstep:ease,lerp}=T.MathUtils
const halfAngle=Math.tan(24*pi/180)
const signs=[-1,1]

// The jump drive fires through the service module's aft nozzle. Its hot
// core stays anchored at the throat as the exhaust expands and contracts.
function jumpPlume(body){
  const uniforms={time:{value:0},red:{value:0},gain:{value:0}}
  const jet=new T.Mesh(new T.CylinderGeometry(1,1,1,20,42,true),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      uniform float time;
      varying float u,edge,cell;
      void main(){
        u=1.-uv.y;
        cell=.5+.5*cos(31.*u-1.1*sin(13.*time));
        float wave=.026*sin(25.1327*uv.x+u*31.-time*27.);
        vec3 p=position;
        p.xz*=(.309+.12*u+.068*cell+wave)*pow(max(.001,1.-u),.81);
        p.y=-u;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        edge=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float red,gain;
      varying float u,edge,cell;
      void main(){
        vec3 tint=mix(vec3(.67,.08,1.9),vec3(2.1,.049,.041),red);
        vec3 hot=mix(vec3(1.9,1.4,3.),vec3(3.,1.7,.76),red);
        vec3 glow=tint*(1.+.43*cell)+hot*(exp(-11.*u)+.15*pow(cell,4.));
        gl_FragColor=vec4(glow,gain*(.32+edge)*(1.-smoothstep(.19,1.,u)));
      }`
  }))
  jet.position.y=-.758
  jet.frustumCulled=false
  jet.renderOrder=5
  jet.material.forceSinglePass=true
  body.add(jet)
  return (time,red,gain,speed,detached)=>{
    jet.visible=gain>.001
    if(!jet.visible)return
    jet.position.y=detached?.23:-.758
    uniforms.time.value=time
    uniforms.red.value=red
    uniforms.gain.value=gain
    const width=1+.28*speed
    jet.scale.set(width,gain*(3.4+1.65*speed+.18*Math.sin(59*time)),width)
  }
}

// Reuse the vehicle from the booster handoff. Two antenna booms open as
// Earth recedes and fold away as the lander leaves its service module.
function rescueLander(frame){
  const body=group(frame)
  body.name='Nix rescue lander'
  const service=model(body,drive)
  model(body,c=>{
    lander(c)
    for(const side of signs){
      c.cyl(.085,.12,.14,steel,side*.79,1.35,.45,{rz:-side*pi/2,n:12})
      c.torus(.105,.013,flame,side*.852,1.35,.45,{ry:pi/2,n:12})
      c.box(.17,.16,.22,ink,side*.656,1.35,.45)
    }
  })
  // Diffuse the hot reflection over the array without altering the material
  // shared by the rest of the fleet.
  body.traverse(part=>{
    if(part.material===photovoltaic){
      part.material=photovoltaic.clone()
      part.material.roughness=.68
    }
  })
  const glowMap=canvasTexture(128,128,ctx=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64)
    for(const [r,a] of [[0,1],[.1,.65],[.28,.22],[.58,.06],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
    ctx.fillStyle=g
    ctx.fillRect(0,0,128,128)
  })
  function lampFlare(parent,x,y,z,color){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending}))
    sprite.position.set(x,y,z)
    sprite.renderOrder=6
    parent.add(sprite)
    return sprite
  }
  const main=jet(group(body,0,-.74,0),.93)
  const nitro=jumpPlume(body)
  const retro=jet(group(body,0,.23,0),.80)
  const wake=lampFlare(body,0,-.8,0,0x51eaff)
  const ports=signs.map(side=>{
    const thruster=group(body,side*.864,1.35,.45)
    thruster.rotation.z=side*pi/2
    const plume=jet(thruster,.27)
    const signal=lampFlare(body,side*3.19,-.599,.048,0x62ffed)
    const boom=model(body,c=>{
      c.rod([0,0,0],[0,0,.97],.045,steel)
      c.rod([0,0,.35],[0,0,.67],.052,flame)
      c.rod([0,.34,0],[0,0,.64],.024,ink)
      c.cyl(.078,.078,.157,ink,0,0,.93,{rz:pi/2})
    })
    boom.position.set(side*.56,.76,.69)
    const dish=model(boom,c=>{
      c.lathe([[.01,-.09],[.13,-.054],[.3,.051],[.3,.075],[.155,.017],[.01,0]],white,0,0,0,{n:18})
      c.torus(.289,.02,flame,0,.06,0,{rx:pi/2,n:18})
      for(let k=0;k<3;k++){
        const a=k*tau/3
        c.rod([.26*Math.cos(a),.05,.26*Math.sin(a)],[0,.209,0],.011,steel)
      }
      c.blob(.047,side===1?mint:lamp,0,.218,0)
    })
    dish.position.z=.94
    return (t,open,turn,impulse)=>{
      boom.rotation.y=side*lerp(.02,1.25,open)
      boom.scale.setScalar(open)
      boom.visible=open>.001
      dish.rotation.set(-.66+.14*Math.sin(t*.8)+turn*pi,0,side*.6)
      signal.visible=open>.1
      signal.scale.setScalar(.23+.33*Math.pow(Math.max(0,Math.sin(t*3+side*.36)),12))
      plume(Math.max(0,-impulse*side),t)
    }
  })
  return {body,animate(t,open,turn,power,impulse,detach,alt,boost,age,red,gain,speed){
    service.visible=detach<1
    service.position.set(4*detach*detach,-detach*5,-detach*13)
    service.rotation.z=detach*.6
    main(detach>0?0:power*(1-gain),t)
    nitro(age,red,gain,speed,detach===1)
    retro(detach===1?power*(1-gain)*Math.min(1,.085+alt*.33):0,t,boost)
    wake.visible=detach===0
    wake.material.color.set(gain>0?(red?0xff2613:0xa937ff):0x51eaff)
    wake.scale.setScalar(.56+power*(1.16+.12*Math.cos(59*t))+gain*(1.2+speed))
    for(const port of ports)port(t,open,turn,impulse)
  }}
}

// A fixed seed gives each pilot the same silhouettes. Duplicated vertices
// of the flat-shaded polyhedron get identical relief, preserving its seams.
function debris(frame){
  let seed=713
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const geometry=new T.IcosahedronGeometry(1,1)
  const pos=geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const r=.88+.1*Math.sin(5*x+13*y+2*z)+.11*Math.cos(8*z-3*y)
    pos.setXYZ(i,x*r,y*r,z*r)
  }
  geometry.computeVertexNormals()
  const shards=new T.InstancedMesh(geometry,mat(0xffffff,{roughness:.94,flatShading:true}),154)
  shards.name='Debris corridor'
  const dust=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
    transparent:true,opacity:.67,depthWrite:false,blending:T.AdditiveBlending
  }),144)
  shards.frustumCulled=dust.frustumCulled=false
  frame.add(shards,dust)
  const transform=new T.Object3D()
  const fragments=Array.from({length:shards.count},(_,i)=>{
    const anchor=i<2
    const j=i>>1
    const tint=new T.Color(anchor?0xd19068:[0x946e5c,0x81594a,0x514251,0x696078,0x826364][i%5])
    shards.setColorAt(i,tint)
    return {side:i%2?1:-1,x:anchor?0:rand()*2.9,y:anchor?0:(rand()-.5)*2.48,
      z:anchor?0:rand()-.5,r:anchor?.081:.008+.077*Math.pow(rand(),2.7),
      spin:tau*rand(),rate:(rand()-.5)*2.7,aspect:.54+.48*rand(),lean:j*2.39996}
  })
  const flecks=Array.from({length:dust.count},(_,i)=>{
    dust.setColorAt(i,new T.Color(i%3?0xffaf60:0x79cfff).multiplyScalar(1.3))
    const a=rand()*tau,r=.49+rand()*.93
    return {x:Math.cos(a)*r,y:Math.sin(a)*r,z:rand(),r:.00032+rand()*.00062}
  })
  return (h,t,distance,width,height,drift,open,turn,acceleration)=>{
    const belt=h.belt
    const size=Math.min(height,width*.63)
    let count=0
    for(let i=0;i<fragments.length;i++){
      const f=fragments[i]
      let x,y,z,scale
      if(i<116){
        if(!belt||belt.distance>5)continue
        // Use distance, not the ETA, so a change of throttle can never
        // throw a field backwards. At zero the two closest rocks bracket
        // the safe lane, allowing for the wings on either side.
        const d=1+(belt.distance+f.z*.36)*1.72
        if(d<=.04)continue
        const spread=Math.max(1,Math.pow(d,.68))
        x=(belt.x*spread+f.side*(belt.width+.79+f.x*spread))*width*.25
        y=height*(-.16+f.y*.27+(f.side*f.x*.036))
        z=-d*distance
        scale=f.r*size*ease(5-belt.distance,0,1.7)*ease(d,.05,.64)
      }else{
        // Keep decorative outliers off the flight path. Only the three
        // belts can damage the hull.
        const phase=T.MathUtils.euclideanModulo(f.z+drift*.072,1)
        x=f.side*(.54+f.x*.37)*width
        y=(.39*f.y+.07*Math.sin(t*.26+f.lean))*height
        z=(-4.5+phase*4.56)*distance
        scale=f.r*size*open*ease(phase,0,.11)
      }
      if(scale<.001)continue
      transform.position.set(x,y,z)
      transform.rotation.set(f.lean+t*f.rate,f.spin+t*.34,t*f.rate*.5)
      transform.scale.set(scale*f.aspect,scale,scale*1.26)
      transform.updateMatrix()
      shards.setMatrixAt(count++,transform.matrix)
    }
    shards.count=count
    shards.instanceMatrix.needsUpdate=true
    for(let i=0;i<flecks.length;i++){
      const f=flecks[i]
      const u=T.MathUtils.euclideanModulo(f.z+drift*.28,1)
      // Distant trails need a minimum projected width or they break into
      // dotted lines when the camera pulls back on a portrait display.
      const radius=acceleration>0?Math.max(f.r*(1+acceleration),.0019*(4-3.88*u)):f.r
      const r=height*radius*ease(Math.min(u,1-u),0,.08)
      const stretch=acceleration>0?.035+.63*acceleration**2:.003+.027*(h.burn?1:.23)+.011*h.depth
      transform.matrix.makeScale(r,r,height*stretch)
      transform.matrix.setPosition(width*f.x*.63,height*f.y*.61,(-4+3.88*u)*distance)
      dust.setMatrixAt(i,transform.matrix)
    }
    dust.material.opacity=.61*open*(1-.76*Math.sin(pi*turn))+.54*acceleration
    dust.instanceMatrix.needsUpdate=true
  }
}

// Near-field filaments rise out of the sheet during the burn. Pass some
// in front of the camera and others behind the vehicle so the hull and
// landing legs can cut real gaps in the light. One draw for the whole crest.
function discSpray(frame){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,32,1))
  const streams=[]
  for(let i=0;i<96;i++)streams.push(i*.618034%1,i*2.39996,(i*37%97)/97,(i*23%91)/91)
  geometry.setAttribute('stream',new T.InstancedBufferAttribute(new Float32Array(streams),4))
  geometry.instanceCount=streams.length/4
  const uniforms={travel:{value:0},weight:{value:0},level:{value:0}}
  const spray=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 stream;
      uniform float travel,weight,level;
      varying vec2 across;
      varying float strength;
      void main(){
        float t=fract(stream.x+travel*(.44+.74*stream.z));
        float d=.48+stream.w*1.34;
        float x=1.62-3.24*t+position.x*(.3+.92*stream.z);
        float y=level+.10*cos(stream.y)+.022*sin(x*7.+travel*5.+stream.y);
        y+=.055*x*x+.017*sin(12.*x+stream.y);
        float wide=step(.85,stream.z);
        float thickness=mix(.003+.008*stream.w,.071,wide);
        vec3 p=vec3(x,y+position.y*thickness,-1.)*d;
        across=uv;
        strength=weight*(1.-.78*wide)*(.32+.68*stream.w);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 across;
      varying float strength;
      void main(){
        float u=abs(across.y*2.-1.);
        float k=(1.-smoothstep(.0,1.,u))*sin(3.14159*across.x);
        gl_FragColor=vec4(1.,.4+.39*k,.13+.28*k,k*strength);
      }`
  }))
  spray.name='Vesper · plasma crest'
  spray.frustumCulled=false
  frame.add(spray)
  return (disc,distance,motion)=>{
    spray.visible=disc?.crest>0
    if(!spray.visible)return
    spray.rotation.z=disc.roll
    spray.scale.setScalar(distance)
    uniforms.level.value=-.26+.17*disc.crest
    uniforms.travel.value=disc.out*(motion?8:3)
    uniforms.weight.value=disc.crest*(motion?.84:.4)
  }
}

export function makeHorizonShip(scene,camera){
  const frame=group(scene)
  frame.name='Vesper rescue camera'
  const site=rescueSite(frame)
  const point=new T.Vector3(),orientation=new T.Quaternion(),bankTilt=new T.Euler()
  const {body,animate}=rescueLander(frame)
  const field=debris(frame)
  const spray=discSpray(frame)
  const breakup=makeBreakup(frame,body,site)
  const closeup=new T.Vector3()
  const key=new T.DirectionalLight(0xffebcf,3.75)
  const fill=new T.HemisphereLight(0xd8e6ff,0x8889ac,1.41)
  const rim=new T.DirectionalLight(0xffad53,2)
  const pulse=new T.PointLight(0x59d6ff,0,3.2)
  body.add(pulse)
  pulse.position.set(0,-1.34,.12)
  scene.add(key,fill,rim)
  let drift=0,bank=0,age=0,previous
  return (h,dt,exit,motion=true,disc=null)=>{
    const reach=11.25*Math.max(1,.936/camera.aspect)
    camera.fov=48
    camera.position.set(0,reach*.324,reach)
    camera.up.set(0,1,0)
    camera.lookAt(0,.64,-reach*.94)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    frame.position.copy(camera.position)
    frame.quaternion.copy(camera.quaternion)
    const distance=camera.position.length()
    const height=distance*halfAngle*2,width=height*camera.aspect
    const st=h.stageTime
    const won=h.stage==='won',lost=h.stage==='lost'
    const back=h.homebound,jump=h.stage==='jump'||h.stage==='homeJump',j=h.jumpAge
    const t=h.time+(back?9:j)+(won||lost?st:0)
    // On the Earth side the very same hull is placed in the launch-site
    // coordinate system. No service module or lost panels reappear.
    if(back&&h.homeFuel!=null){
      spray(null)
      body.visible=true
      pulse.position.y=.15
      pulse.color.set(0x69cfff)
      pulse.intensity=h.power*1.75
      animate(t,0,1,h.power,h.steer,1,h.alt*.25,false,t,false,0,0)
      return {body}
    }
    const rush=ease(j,2.7,3.65)*(1-ease(j,6.87,7.67))
    const phase=lost?h.source:h.stage
    const progress=lost?h.lossProgress:h.progress
    const escaping=phase==='escape'||won||!!disc||back
    const entry=back?1:phase==='entry'?progress:phase==='approach'||phase==='ready'||jump?0:1
    const local=ease(entry,.1,1)*(1-ease(h.alt,18,120)*Number(escaping))
    const fall=lost&&!h.capture&&phase==='escape'?ease(st,0,3.12):0,hero=won?ease(st,0,3.36):0
    const turn=escaping?ease(h.alt,18,120):0
    const sweep=Math.sin(turn*pi)
    const open=ease(t,.18,2.56)
    const speed=h.arrived&&!back?0:(h.driveSpeed||0)
    const red=h.drivePhase==='red'
    const gain=h.arrived&&!back?0:red?1-ease(j,2.88,3.42):
      h.drivePhase==='purple'?ease(h.driveAge,0,.16):h.drivePhase==='miss'?1-ease(h.driveAge,0,.18):0
    const power=phase==='landing'?h.power:!h.arrived&&!jump?gain:h.burn?1:0
    if(previous!==h){drift=0;bank=0;age=0;previous=h}
    age+=dt
    bank=T.MathUtils.damp(bank,h.steer||0,7,dt)
    const acceleration=!motion?0:disc?disc.near*(.18+.36*disc.fire):speed*(1-ease(j,.5,1.7))
    drift+=dt*(.43+power*.8+h.depth*1.05+3.8*acceleration)*Math.cos(turn*pi)
    const visible=1-(disc?.sink||0)
    field(h,t,distance,width,height,drift,open*(1-fall)*(back?1-ease(j,2,3):ease(j,7.53,9))*(1-local)*visible,turn,acceleration*visible)
    spray(disc,distance,motion)

    // Anchor the engine centre exactly to the controls. The camera stays
    // fixed during the gravity turn, so the nose swings towards the viewer.
    const spiral=Math.sin(fall*pi)
    const swingHome=back?ease(h.time-h.homeTime,0,1.85):0
    const x=.25*h.x*(1-hero)*(1-fall)*(1-swingHome)+.094*spiral*Math.sin(fall*tau)
    const y=lerp(camera.aspect<.86?-.11:-.16,.027,hero)*(1-fall)
      +.10*fall+.065*spiral*Math.cos(fall*tau)
    body.position.set(width*x,height*y,-distance)
    // The previous pad-to-orbit shot ends at the world origin. Match its
    // precise screen height before easing up to the piloting view.
    if(age<.85&&t<.85){
      const start=camera.matrixWorldInverse.elements
      const settle=ease(Math.max(age,t),0,.85)
      body.position.y=lerp(start[13],body.position.y,settle)
      body.position.z=lerp(start[14],body.position.z,settle)
    }
    const clipScale=Math.min(width*.32,height*.48)/6.45
    body.scale.setScalar(lerp(.78,clipScale,open)*(1+.42*hero)*(1-fall))
    body.visible=fall<.999
    const strain=h.stress*(1-hero)*(1-fall)
    const roll=-bank*.31-.121*strain+.048*Math.sin(t*1.8)+sweep*.67+fall*tau+hero*.29
    const yaw=turn*pi-.42*bank*(1-2*turn)-Math.atan(width*x/distance)
    const pitch=-pi/2+.137+open*(.22+.046*Math.cos(t*1.4))-power*.056+turn*.45
    body.rotation.set(pitch-hero*.12+spiral*3-.39*swingHome,yaw+hero*(.69+.35*Math.sin(st*.8))-pi*swingHome,
      roll+.32*Math.sin(pi*swingHome),'ZYX')
    if(jump){
      // Sweep across the wing on departure. Pull into the probe's wake
      // at ignition, then catch it again as it emerges at the far end.
      const swing=ease(j,.04,1.35)*(1-ease(j,1.42,2.94))
      const bankIn=ease(j,4.12,5.37)*(1-ease(j,5.48,6.73))
      const track=ease(j,.63,3.69)*(1-ease(j,6.88,8.87))
      const catchUp=ease(j,3.64,5.45)*(1-ease(j,5.69,6.78))
      const brake=ease(j,6.89,7.66)*(1-ease(j,7.74,8.91))
      const targetX=.097*Math.sin(j*1.32)*Math.sin(pi*j/9)
      const targetY=.065+.057*Math.cos(j*1.03)
      const z=1+1.93*rush-1.64*catchUp-.24*swing-.18*brake
      const pan=camera.aspect<.9?.47:1
      body.position.x=width*(track*(targetX-.075*bankIn)-.117*swing*pan+.09*brake*pan)*z
      body.position.y=lerp(body.position.y,height*(targetY-.048-.107*catchUp),track)*z
      body.position.z*=z
      body.rotation.y-=1.05*swing+1.01*bankIn-.73*brake
      body.rotation.z+=.26*swing+.49*bankIn+.27*brake+.12*Math.sin(j*4)*rush
      body.rotation.x-=.27*track
    }
    // Pull to the side of the nozzle as the pilot builds speed. Hand the
    // same angle back to the departure camera as it swings past the wing.
    const depart=1-ease(j,.08,1.27),pull=speed*depart
    const lean=.49*gain+.27*speed
    body.rotation.y-=lean*depart
    body.rotation.z+=.13*pull
    body.position.x+=width*.064*pull
    body.position.y+=height*(.048*pull+.15*depart*(back?0:ease(age,0,.85)))
    body.position.z-=distance*.104*pull
    // Move continuously from a distant globe to its north-pole landing site.
    // The site and the vehicle use the same camera frame at every altitude.
    const ground=site.base
    const departure=disc?ease(disc.age,0,1.62):0
    ground.visible=!back&&j>6.78&&departure<1
    site.beacon.intensity=0
    const detach=ease(entry,.065,.39)
    let focus=distance
    if(ground.visible){
      const portrait=camera.aspect<.82
      const zoom=phase==='boarding'?ease(progress,0,.31)*(1-ease(progress,.79,1)):0
      const surfaceX=escaping?lerp(h.offset*.44,6*h.x,ease(h.alt,0,16)):h.offset*.44
      const surfaceY=phase==='entry'?16.56+10*(1-entry):Math.min(30,h.alt*.23)
      const landingRange=lerp(Math.max(12.6+surfaceY*1.61,10/camera.aspect),portrait?14.6:6.95,zoom)
      const travel=phase==='approach'?progress:phase==='ready'||jump?0:1
      const orbit=escaping?ease(h.alt,20,500):1-travel
      // The polar flat stays at the origin as the outer crust falls away.
      // Close the last distance in entry, preserving pad dimensions on site.
      const radius=remainingRadius(h.time)
      const range=lerp(portrait?1450:1290,portrait?1810:1580,orbit)/exit.near
      const follow=ease(entry,0,1)*(1-ease(h.alt,15,155)*Number(escaping))
      const mass=lerp((portrait?.42:.61)*radius,1,follow)
      const shot=h.capture==='mira'?ease(st,0,.96):0
      ground.scale.setScalar(lerp(mass,1,shot))
      const depth=Math.exp(lerp(Math.log(range),Math.log(landingRange),follow))
      const followCrew=lerp(4.61,surfaceX,ease(progress,.11,.65))
      const offsetX=lerp(-.14*depth*Math.min(camera.aspect,1.5)-.03*h.x*depth,
        -lerp(.36*surfaceX,followCrew*.61+surfaceX*.39,zoom),follow)
      const padY=lerp(.078+.022*orbit,-.164-.026*surfaceY/17+.033*zoom,follow)
      const opening=2*halfAngle*depth
      ground.position.set(lerp((exit.x-.5)*camera.aspect*opening,offsetX,exit.near),
        lerp((.5-exit.y)*opening,depth*padY,exit.near),-depth)
      ground.position.x-=departure*opening*camera.aspect*.75
      ground.position.y+=departure*.29*opening
      ground.scale.multiplyScalar(1-departure)
      if(shot)ground.position.lerp(closeup.set(portrait?-4.49:-4.82,-1.09,-Math.max(7.48,4.55/camera.aspect)),shot)
      ground.rotation.set(lerp(lerp(.13,.286,follow)-zoom*.133,.095,shot),
        (-zoom*.29-.24*orbit-.18*(1-exit.near))*(1-shot),0,'XYZ')
      site.update(h,t,surfaceY,surfaceX,Math.max(follow,shot))
      if(local>0){
        point.set(surfaceX,surfaceY,0).multiplyScalar(ground.scale.x).applyQuaternion(ground.quaternion).add(ground.position)
        // Interpolate distance logarithmically so the ship stays readable as
        // the camera falls from orbital coordinates to the scale of the pad.
        const oldZ=-body.position.z
        const groundZ=-point.z
        const z=Math.exp(lerp(Math.log(oldZ),Math.log(groundZ),local))
        body.position.multiplyScalar(z/oldZ).lerp(point.multiplyScalar(z/groundZ),local)
        body.scale.setScalar(lerp(body.scale.x/oldZ,1.17*ground.scale.x/groundZ,local)*z)
        orientation.setFromEuler(bankTilt.set(0,0,(-.135*bank-.058*strain)*Math.min(1,surfaceY)))
        orientation.premultiply(ground.quaternion)
        body.quaternion.slerp(orientation,local)
        focus=z
      }
    }
    if(disc){
      const {near,whip,fire,roll,sink,age:elapsed}=disc
      // Swing past the hull as gravity wins. The near leg of the arc
      // ends on a side view so the hot nozzle stays in the shot.
      const drift=motion?Math.sin(elapsed*2.8)*.16:0
      const z=1-.38*whip-.12*near+.22*fire+sink**3*3
      const sweep=whip*Math.min(1,camera.aspect)
      body.position.x+=width*(.13*sweep-.22*sink)
      body.position.y+=height*(.088*near+.066*sweep+.23*sink+.028*disc.crest)
      body.position.multiplyScalar(z)
      focus*=z
      body.rotation.x+=near*(-.48+.14*fire)+whip*.41
      body.rotation.y+=near*(1.12+drift)-.39*whip
      body.rotation.z+=near*(roll+drift+.28*fire)+whip*1.34+sink*3.4
      body.scale.multiplyScalar(1-sink)
      body.visible=sink<1
    }
    const boost=h.nitro>0||h.stage==='breakout'
    animate(t,open*(1-detach),turn,power*(1+.42*(disc?.fire||0)),h.steer*(1-turn*2),detach,h.alt*.23,boost,age,red,gain,speed)

    // The disc lights the day side, while the engine plume reflects back
    // from the foil and the near edges of the solar wings.
    key.position.set(14-18*open,24-19*open,6+2*open)
    key.intensity=3.75-2.06*open+hero
    fill.intensity=1.41-.56*open
    rim.position.set(6*Math.sin(t*.82)-h.x*8,7.5-3.4*h.depth,-10)
    rim.intensity=1.55+open*(2.63+5.9*h.depth)
    rim.color.set(!h.arrived&&j<6.65?0x75ceff:0xffad53)
    if(jump)rim.intensity+=6.1*rush+12*ease(j,6.75,6.96)*(1-ease(j,6.96,7.59))
    pulse.color.set(gain>0?(red?0xff1406:0xae38ff):boost?0xb44aff:h.flash>0?0xff4116:0x58caff)
    pulse.intensity=fall>=1?0:boost?3.2:1.42*(h.flash||0)+power*.18+gain*(3.4+speed*2.3)
    if(detach>0){
      pulse.position.y=.15
      key.position.set(-6,12,10)
      key.intensity=2.0
      rim.position.set(10,6,-9)
      rim.intensity=3.5
      fill.intensity=1.3
    }else pulse.position.y=-1.34
    if(disc){
      const {near,fire,age:elapsed}=disc
      key.intensity*=1-.91*near
      fill.intensity*=1-.85*near
      rim.position.set(10,-5*near+6*(1-near),-9)
      rim.intensity+=near*(7+6*disc.crest+1.3*Math.sin(elapsed*9)+.8*Math.cos(elapsed*19))
      pulse.intensity+=fire*4.3
      key.intensity*=visible
      fill.intensity*=visible
      rim.intensity*=visible
    }
    if(h.capture==='mira'){
      body.visible=st<.65
      body.position.x-=ease(st,0,.65)*width
      focus=lerp(focus,7,ease(st,0,.96))
    }
    return {focus,local,trail:site.trail,breakup,body,ground}
  }
}
