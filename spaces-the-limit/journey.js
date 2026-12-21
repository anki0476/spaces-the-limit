import * as T from 'three'
import {group,live} from 'kit'
import {model} from 'hardware'
import {glow,pi,tau} from 'studio'
import {crew,lander} from 'vessels'
import {ink,seam,white,steel,flame,mint} from 'forms'
import {planet} from 'planets'
import {photovoltaic} from 'orbital-hardware'
import {landingSite,entryEffects,entryTime} from 'landfall'

const ease=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
export function descentBurn(body,bridge){
  return (body==='moon'?ease(bridge,.215,.416):ease(bridge,.58,.72))*(1-ease(bridge,.855,.995))
}
const cyan=glow(0x51fceb,1.9)
const panel=photovoltaic
export function drive(c){
  c.cyl(.58,.57,.45,white,0,-.12,0)
  c.cyl(.6,.6,.093,flame,0,-.27,0)
  c.cyl(.45,.53,.11,ink,0,-.38,0)
  c.cyl(.29,.41,.33,steel,0,-.56,0)
  c.lathe([[.19,-.39],[.228,-.491],[.396,-.72],[.397,-.756],[.361,-.75],[.18,-.49]],ink,0,0,0,{n:28})
  c.cyl(.346,.351,.021,ink,0,-.731,0)
  c.cyl(.151,.151,.032,cyan,0,-.741,0)
  for(const [r,y,m] of [[.571,-.014,seam],[.515,-.368,flame],[.329,-.632,seam],[.392,-.741,steel],[.302,-.745,mint],[.207,-.75,steel]])
    c.torus(r,.022,m,0,y,0,{rx:pi/2})
  // Reinforcing hoops and a rolled outer lip, seen up close from the aft camera.
  for(let i=0;i<6;i++){
    const f=i/5
    c.torus(.237+.16*f,.012,i===5?flame:steel,0,-.5-.222*f,0,{rx:pi/2})
  }
  for(let j=0;j<12;j++){
    const a=c.at(0,0,0,j*tau/12)
    a.box(.125,.178,.061,j%3===0?flame:seam,0,-.109,.567,{r:.011})
    a.rod([0,-.421,.23],[0,-.728,.385],.018,steel)
    if(j%3===0)a.cyl(.094,.085,.142,ink,0,-.383,.475,{n:10})
  }
  for(const k of [-1,1]){
    c.rod([.35*k,-.07,0],[1.53*k,-.07,0],.062,seam)
    c.cyl(.124,.124,.214,flame,k*.93,-.07,0,{rz:pi/2})
    for(const j of [-1,1]){
      c.rod([.682*k,-.07,0],[1.19*k,j*.514,0],.026,steel)
      c.rod([1.14*k,j*.647,0],[3.225*k,j*.647,0],.019,seam)
    }
    for(let i=0;i<2;i++){
      const g=c.at(k*(1.62+1.076*i),0,0)
      g.box(1.062,1.28,.053,white,0,0,0)
      g.box(1.01,1.22,.059,panel,0,0,0)
      for(const x of [-.52,.52])g.box(.035,1.33,.085,steel,x,0,0,{r:0})
      for(const y of [-.395,.395])g.box(.106,.079,.114,flame,-.526*k,y,0,{r:0})
      g.blob(.047,cyan,.493*k,-.597,0)
    }
  }
}
const plumeGeometry=new T.CylinderGeometry(1,1,1,20,22,true)
export function jet(root,scale){
  const phase={value:0},nitro={value:0}
  const m=new T.ShaderMaterial({
    uniforms:{phase,nitro},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`
      uniform float phase;
      varying float u;
      varying float edge;
      void main(){
        u=1.-uv.y;
        float shock=.054*sin(22.*u-phase*9.)+.014*sin(37.7*u-phase*19.+uv.x*25.13274);
        vec3 p=position;
        p.xz*=(.293+shock+.36*u)*pow(max(.008,1.-u),.57);
        p.y=-3.22*u;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        edge=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float phase;
      varying float u,edge;
      uniform float nitro;
      void main(){
        float cell=.25+.75*pow(.5+.5*sin(24.*u-phase*9.),2.);
        vec3 flame=mix(vec3(.007,.207,1.7),vec3(.11,1.21,2.35),cell*(1.-u));
        flame+=vec3(1.8,2.,1.34)*exp(-u*6.);
        flame=mix(flame,vec3(.65,.025,3.6)*(.88+cell)+vec3(1.6,.94,2.)*exp(-u*10.),nitro);
        gl_FragColor=vec4(flame,(.25+edge*.39)*(1.-smoothstep(.0,1.,u)));
      }`
  })
  m.forceSinglePass=true
  const g=live(root,plumeGeometry,m,0,0,0)
  g.frustumCulled=false;g.renderOrder=5
  return (power,t,boost=false)=>{
    g.visible=power>0
    nitro.value=boost?1:0
    phase.value=t
    const width=scale*(boost?1.45:1)
    g.scale.set(width,scale*(.954+.046*Math.sin(86*t))*power*(boost?1.8:1),width)
  }
}

// A pair of illuminated guide rails and a graduated outer scale in the
// vehicle frame. The inner ring is the actual scoring radius.
function beacon(root){
  const g=group(root)
  const rim=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  const trim=rim.clone(),halo=rim.clone()
  halo.blending=T.AdditiveBlending
  const marks=model(g,c=>{
    c.torus(1,.008,rim,0,0,0,{n:96})
    c.torus(1,.024,halo,0,0,0,{n:96})
    for(let i=0;i<4;i++){
      const a=i*pi/2
      c.add(new T.TorusGeometry(1.048,.012,6,17,pi*.224),trim,0,0,-.046,{rz:a-.112*pi})
      c.box(.057,.016,.05,rim,.943*Math.cos(a),.943*Math.sin(a),0,{rz:a,r:0})
      for(const sign of [-1,1]){
        const b=a+sign*pi*.119
        c.box(.032,.03,.03,rim,1.048*Math.cos(b),1.048*Math.sin(b),-.046,{rz:b,r:0})
      }
    }
  })
  const ticks=model(g,c=>{
    for(let i=0;i<72;i++){
      const a=tau*i/72
      c.box(i%6?.014:.038,.006,.006,trim,1.088*Math.cos(a),1.088*Math.sin(a),-.061,{rz:a,r:0})
    }
  })
  return (d,x,width,mode,t)=>{
    g.visible=d>-4
    if(!g.visible)return
    g.position.set(x,0,-d)
    const active=mode!=='far'
    rim.color.set(mode==='hot'?0xff9c4b:active?0x5cfff2:0x92c9ff).multiplyScalar(1.65)
    trim.color.copy(rim.color)
    halo.color.copy(rim.color)
    rim.opacity=ease(d,-4,.85)*(active?.89:.36)
    trim.opacity=rim.opacity*(.81+.12*Math.sin(4*t))
    halo.opacity=rim.opacity*.119
    marks.visible=rim.opacity>0
    ticks.visible=active
    ticks.rotation.z=t*.145
    g.scale.setScalar(width)
  }
}
export function journey(scene,station){
  const earth=planet(scene,'earth'),targets={}
  const frame=group(scene)
  frame.name='Orbital payload'
  const ship=group(frame),lunar=model(ship,lander),capsule=model(ship,crew),wings=model(ship,drive)
  lunar.name='Entry lander'
  const plasma=entryEffects(ship)
  const engine=jet(group(wings,0,-.74,0),.91)
  const reverse=[-1,1].map(k=>{
    const mount=group(wings,k*1.03,.06,0)
    mount.rotation.z=pi-k*.22
    return jet(mount,.55)
  })
  const port=group(ship),rcs=jet(port,.38)
  let stationMesh
  const gates=Array.from({length:4},()=>beacon(scene))
  // One instanced draw for all paired navigation lamps and one for drift.
  const lights=new T.InstancedMesh(new T.OctahedronGeometry(.084),
    new T.MeshBasicMaterial({color:0xffffff}),80)
  const dustMat=new T.MeshBasicMaterial({color:0x9acaff,transparent:true,opacity:.6,depthWrite:false})
  const drift=new T.InstancedMesh(new T.BoxGeometry(.018,.018,1),dustMat,115)
  const matrix=new T.Matrix4()
  for(let i=0;i<lights.count;i++)lights.setColorAt(i,new T.Color(i%4?0x53fff5:0xffac48).multiplyScalar(2.29))
  lights.frustumCulled=drift.frustumCulled=false
  scene.add(lights,drift)
  return (s,t,x,y,night=0)=>{
    const dock=s.mission===3
    const bridge=dock?(s.phase==='approach'?ease(s.stageTime,0,Flight.entryDuration(s)):+(s.arrived||s.phase==='done'&&s.success)):entryTime(s)
    const showGates=!bridge&&s.mission!==5
    earth.userData.animate(t)
    earth.visible=true
    lunar.visible=!dock;capsule.visible=dock
    if(dock&&!stationMesh){
      stationMesh=model(scene,station)
      stationMesh.name='International Space Station'
    }
    if(stationMesh)stationMesh.visible=dock
    lights.visible=drift.visible=showGates
    for(const site of Object.values(targets))site.terrain.visible=false
    wings.position.set(0,0,0);wings.rotation.set(0,0,0)
    plasma(s,t,bridge)
    for(const gate of gates)gate(-8)
    rcs(false,t);engine(false,t);reverse.forEach(fn=>fn(false,t))
    // Follow the craft, keeping the origin close to it even at high speed.
    const p=s.progress||0, side=s.side||0
    const info=s.mission!==5&&Number.isFinite(s.progress)?Flight.routeInfo(s):null
    const left=Math.max(0,info?.left||0)
    port.position.y=0;port.rotation.z=0
    const pose=dock?bridge:ease(bridge,.09,.505)
    const travel=1-pose
    const distance=left*.78
    earth.rotation.set(-.68,-.32+.022*(s.mission===5?s.stageTime-2.8:t)+p*.0058,-.19)
    if(dock){
      earth.scale.setScalar(41)
      earth.position.set(-4,-44,-34)
      stationMesh.rotation.set(-1.21*travel,-.27,-.09*travel)
      stationMesh.position.set(0,-.62*travel,-distance-15*travel)
    }else{
      const depart=ease(p,0,138)
      earth.scale.setScalar(41-29*depart)
      earth.position.set(-7-21*depart,-44+31*depart,-34+58*depart)
      earth.visible=depart<.99
      if(s.mission===5)frame.position.set(0,0,0)
      else{
        const site=targets[s.body]??=landingSite(scene,s.body)
        site.terrain.visible=true
        site.place(s,t,frame,x,y,left)
      }
    }
    if(showGates){
      const marks=info.track.marks
      for(let i=0;i<=marks.length;i++){
        const [z,cx]=marks[i]||[info.track.length,0]
        const mode=i===s.mark?(info.final&&s.speed>info.track.limit?'hot':'live'):'far'
        gates[i]((z-p)*.78,cx,i===marks.length?3.25:4.3,mode,t)
      }
      // Paired running lights along the route, with a parallax field beyond.
      let count=0
      for(let i=0;i<80;i++){
        const z=(Math.floor(i/2)+1)*3.5+Math.floor(p/3.5)*3.5
        if(z>=info.track.length)break
        let a=0,b=0,c=info.track.length,d=0
        for(const item of marks){
          if(item[0]>z){[c,d]=item;break}
          ;[a,b]=item
        }
        const w=lerp(b,d,ease(z,a,c))
        const r=.92+.31*Math.sin(.3*z-t*4)
        matrix.makeScale(r,r,r).setPosition(w+(i%2?1:-1)*3.35,-2.41,(p-z)*.78)
        lights.setMatrixAt(count++,matrix)
      }
      lights.count=count
      lights.instanceMatrix.needsUpdate=true
      for(let i=0;i<drift.count;i++){
        const a=(i+1)*2.39996,r=5+((i+1)*41%17)
        matrix.makeScale(1,1,.025+.022*s.speed).setPosition(Math.cos(a)*r,Math.sin(a)*r,(i*5.87+p*.78)%62-54)
        drift.setMatrixAt(i,matrix)
      }
      drift.instanceMatrix.needsUpdate=true
    }
    if(dock)frame.position.set(lerp(side,s.x*.61,pose),lerp(0,1-2.451-s.h*.257,pose),0)
    frame.rotation.set(-pi/2*travel,-.42*pose-s.tilt*.57*travel,-s.tilt*(dock?1:.58))
    frame.scale.setScalar(lerp(.78,1,pose))
    ship.position.set(0,0,0)
    ship.rotation.set(0,0,0)
    wings.visible=bridge<.46
    wings.scale.setScalar(1-ease(bridge,.025,.46))
    if(!dock&&s.arrived){
      if(s.phase==='approach'&&s.stageTime<.65){
        // Let the capture ring pass around the craft and behind the camera.
        gates[info.track.marks.length](-s.stageTime*7,0,3.25,'live',t)
      }
      // The spent transfer section separates along its own flight path.
      const eject=ease(bridge,.085,.28)
      const sideJet=s.body==='mars'?1:-1
      wings.visible=eject<1
      wings.scale.setScalar(1)
      wings.position.set(-sideJet*eject*8.9,-3.1*eject,-eject*7.1)
      wings.rotation.set(-eject*.87,sideJet*eject*1.4,eject*.78)
      frame.rotation.x+=.41*Math.sin(pi*ease(bridge,.28,.92))
      frame.rotation.z+=.129*sideJet*Math.sin(tau*ease(bridge,.11,.844))
      if(s.phase==='done'&&!s.success)frame.rotation.z=lerp(frame.rotation.z,.66,ease(s.stageTime,0,.39))
      const powered=descentBurn(s.body,bridge)
      rcs(s.power||powered*2.65,t)
      return
    }
    const braking=info?.final&&s.canBrake&&!s.nudge
    engine(braking?0:s.power,t)
    reverse.forEach(fn=>fn(braking?s.power:0,t))
    if(bridge===1&&dock){
      rcs(s.power,t)
      port.rotation.z=s.direction<0?pi:0;port.position.y=s.direction<0?2.45:0
    }
  }
}
