import * as T from 'three'
import {joint} from 'vessels'
import {airframe,loadDesign,flagImage,models,profile} from 'airframes'
import {group,live,Batch,Ctx,mat} from 'kit'
import {pi,glow} from 'studio'

export const iron=0x253754, dark=0x142842, silver=0x8ca5b2, snow=0xfff1d4, red=0xf34d25, orange=0xff872d, yellow=0xffbb29, blue=0x27728b
export const warm=glow(0xff9c36,2.3), cold=glow(0x69ffe8,1.4), bulb=glow(0xff3a19,2.5)
export function model(root,draw){
  const part=group(root),b=new Batch();draw(new Ctx(b));b.flush(part);return part
}
export function lamps(root,x,y,z,power){
  const l=new T.PointLight(0xff822f,power,6,1.55);l.position.set(x,y,z);root.add(l);return l
}

// Four folding struts fit in the gaps between boosters. The splayed feet
// stop at the engine datum, leaving the touchdown geometry unchanged.
function landingGear(body){
  const root=group(body)
  root.name='Booster landing gear'
  const hinge=.78,reach=.994,closed=.037,open=Math.acos((.03-hinge)/reach)
  const arm=model(root,c=>{
    for(const sign of [-1,1]){
      c.rod([sign*.059,0,0],[sign*.024,reach,0],.018,0x344054)
      c.rod([sign*.059,0,0],[sign*.045,.387,0],.021,silver)
    }
    c.box(.143,.069,.071,dark,0,0,0,{r:0})
    c.box(.084,.122,.049,orange,0,.811,0)
    c.box(.084,.04,.056,dark,0,.746,0)
  })
  const shoe=model(root,c=>{
    c.cyl(.083,.103,.052,iron,0,0,0,{n:10})
    c.cyl(.104,.104,.017,silver,0,-.019,0,{n:10})
    c.cyl(.041,.072,.044,orange,0,.033,0,{n:10})
  })
  const rotations=Array.from({length:4},(_,i)=>new T.Matrix4().makeRotationY(pi/4+i*pi/2))
  const transform=new T.Object3D(),matrix=new T.Matrix4()
  // Each distinct hinge, piston and foot material is one instanced batch.
  // Only update the four matrices while the deployment angle changes.
  function assembly(template){
    root.remove(template)
    const instances=template.children.map(m=>{
      const mesh=new T.InstancedMesh(m.geometry,m.material,4)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.frustumCulled=false
      root.add(mesh)
      return mesh
    })
    return (y,z,angle,length=1)=>{
      transform.position.set(0,y,z)
      transform.rotation.x=angle
      transform.scale.y=length
      transform.updateMatrix()
      rotations.forEach((rotation,i)=>{
        matrix.multiplyMatrices(rotation,transform.matrix)
        for(const m of instances)m.setMatrixAt(i,matrix)
      })
      for(const m of instances)m.instanceMatrix.needsUpdate=true
    }
  }
  const leg=assembly(arm),pad=assembly(shoe)
  const piston=assembly(model(root,c=>c.cyl(.021,.027,1,silver,0,0,0,{n:8})))
  let last=-1,airborne=false,mount=0
  return (y,phase,r,landed=false)=>{
    if(phase!==null)airborne=false
    else if(y>0||landed)airborne=true
    const t=airborne?1-T.MathUtils.smoothstep(y,6.8,11.8):0
    if(t===last&&mount===r)return
    last=t;mount=r
    const angle=T.MathUtils.lerp(closed,open,t)
    const dh=Math.cos(angle)*reach,dz=Math.sin(angle)*reach
    leg(hinge,r,angle)
    pad(hinge+dh,r+dz,pi*.5*(1-t))
    const dy=hinge+.76*dh-1.257,z=.76*dz-.019
    piston(1.257+dy*.5,r+.019+z*.5,Math.atan2(z,dy),Math.hypot(dy,z))
  }
}

// Instanced rolling steam and impact dust. Each lobe has
// its own expanding 3D volume, curling surface, lifespan and heat.
function padSteam(parent,world){
  const count=88
  const sun=world.children.find(o=>o.isDirectionalLight&&o.castShadow)
  const uniforms={launch:{value:false},daylight:{value:1}}
  const geometry=new T.IcosahedronGeometry(1,2)
  const state=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
  state.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('vapor',state)
  const shader=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 vapor;
      uniform bool launch;
      varying vec3 local,light,params,eye;
      varying vec3 pad;
      void main(){
        params=vapor;
        local=position;
        vec3 p=local*5.+params.z;
        float curl=sin(p.x+sin(p.z))*cos(p.y+sin(p.x))*.14;
        if(launch)curl+=.057*sin(2.2*p.y+p.z)*cos(p.x-1.7*p.z);
        #ifdef DENSE_CORE
          float radius=.727*smoothstep(.27,.64,params.x);
        #else
          float radius=1.;
        #endif
        vec4 q=instanceMatrix*vec4(local*radius*(1.+curl),1.);
        pad=q.xyz-vec3(0.,1.025,0.);
        light=normalize(mat3(instanceMatrix)*local);
        eye=cameraPosition-(modelMatrix*q).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*q;
      }`,
    fragmentShader:`
      uniform bool launch;
      uniform float daylight;
      varying vec3 local,light,params,eye;
      varying vec3 pad;
      void main(){
        float edge=max(0.,dot(normalize(light),normalize(eye)));
        float sun=.5+.5*dot(normalize(light),normalize(vec3(.47,.88,-.2)));
        vec3 p=local*11.+params.z;
        float textureFlow=.5+.5*sin(p.x+sin(p.z*1.33))*cos(p.y+sin(p.z));
        float body=smoothstep(.01,.91,edge*(.79+.62*textureFlow));
        float heat=params.y;
        vec3 tint=mix(vec3(.176,.221,.317),vec3(.97,.98,1.06),sun);
        if(launch){
          // Warm steam under direct sun, blue skylight in the lee. Light
          // the bank from the common exhaust axis across lobe boundaries.
          float crown=smoothstep(-.25,1.25,pad.y);
          vec3 shade=mix(vec3(.04,.052,.104),vec3(.32,.32,.345),daylight);
          vec3 lit=mix(vec3(.25,.32,.49),vec3(1.19,1.11,.96),daylight);
          tint=mix(shade,lit,.68*sun+.32*crown);
          heat*=exp(-.29*dot(pad,pad));
          float fold=sin(1.7*p.y+p.x)*cos(2.43*p.z-p.x);
          body=smoothstep(.031,.879,edge*(.73+.48*textureFlow+.21*fold));
          tint*=.99+.054*fold;
        }
        tint*=.84+textureFlow*.22;
        tint=mix(tint,vec3(2.,.69,.163),min(1.,heat));
        tint+=vec3(2.9,1.5,.31)*max(0.,heat-1.);
        #ifdef DENSE_CORE
          // Write a depth for the opaque centre of each steam bank. This
          // keeps deck contact shadows from showing through thick clouds.
          if(body<.23)discard;
          gl_FragColor=vec4(tint*.94,1.);
        #else
          gl_FragColor=vec4(tint,params.x*body);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const bank=new T.InstancedMesh(geometry,shader,count)
  bank.name='Exhaust and deck mist'
  bank.frustumCulled=false
  bank.renderOrder=2
  bank.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const dense=new T.InstancedMesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader:shader.vertexShader,fragmentShader:shader.fragmentShader,defines:{DENSE_CORE:1}
  }),count)
  dense.instanceMatrix=bank.instanceMatrix
  dense.frustumCulled=false
  bank.add(dense)
  parent.add(bank)
  const lobe=new T.Object3D()
  let impact=0,liftoff=-Infinity,lastBurn=-Infinity
  const smooth=T.MathUtils.smoothstep
  function puff(x,y,z,w,h,d,i,t,alpha,heat,bearing){
    lobe.position.set(x,y,z);lobe.scale.set(w,h,d)
    if(bearing==null)lobe.rotation.set(i+t*(.58+.06*(i%5)),i*2.41,i*.6+t*.3)
    else lobe.rotation.set(.27*Math.sin(i+t*2),bearing,.22*Math.cos(i+t*1.7))
    lobe.updateMatrix()
    state.setXYZ(bank.count,alpha,heat,t*.91+i)
    bank.setMatrixAt(bank.count++,lobe.matrix)
  }
  function launchBank(time,burn){
    // Four deflectors, each feeding five lobes in four successive surges.
    // Roll the leading edge up and back while the lower skirts spread.
    const clear=1-smooth(time,.78,1.12)
    const heat=1.82*(1-smooth(time,.96,2.24))*(1-smooth(time-burn,0,.35))
    const fade=1-smooth(time-burn,0,1.12)
    for(let i=0;i<80;i++){
      const wave=Math.floor(i/20),side=i%5-2
      const seed=i*2.39996,noise=Math.sin(seed)
      const start=wave*.34+.038*(1+noise)+.027*Math.abs(side)
      const age=time-start
      if(age<=0||start>burn)continue
      const grow=1-Math.exp(-age*3.12),roll=Math.sin(age*2.25+seed)
      const a=Math.floor(i%20/5)*pi*.5+side*.174+.075*roll
      // Leave a sight line from the deck camera to the engine bells.
      const front=clear*Math.max(0,Math.cos(a+.56))**4
      const radius=.24+(3.96-.65*wave+.49*noise)*grow+age*1.17
      const size=grow*(1.22+.29*noise-.062*wave+.27*age)*(1-.76*front)
      const lift=(.54+.38*roll+.17*age)*grow*(1-.74*front)
      const alpha=(.89-.11*noise)*(1-smooth(time,1.91+.36*noise,5.04+.41*noise))*fade
      if(alpha<.006)continue
      puff(Math.sin(a)*radius,1.015+lift,Math.cos(a)*radius,
        size,size*(.77-.28*smooth(age,1,4)),size*1.28,i,age,alpha,heat,a)
    }
    // A short, hot collar at the throat of the trench. Peel it away
    // from the centre as the exhaust stops striking the deck.
    if(time>=2.54)return
    const rise=smooth(time,.96,2.54)
    for(let i=0;i<8;i++){
      const a=i*pi*.25,age=time-.03*(i%3)
      if(age<=0)continue
      const grow=1-Math.exp(-age*8)
      const radius=.22+grow*(.56+.16*Math.sin(i+age*4))+rise*2.51
      const front=clear*Math.max(0,Math.cos(a+.56))**4
      const size=(.62+rise*.71)*grow*(1-.69*front)
      puff(Math.sin(a)*radius,1.04+rise*.47,Math.cos(a)*radius,
        size,size*.63,size*1.43,i+80,age*1.69,(1-rise)*.9*fade,heat,a)
    }
  }
  return (seconds,power,x,y,crash,t,touchdown)=>{
    if(!crash)impact=0
    if(crash&&!impact)impact=t
    bank.count=0
    if(seconds!=null&&power>0){
      liftoff=t-seconds
      lastBurn=t
    }else if(crash||touchdown!=null||seconds==null&&(y<=0||power>0))liftoff=-Infinity
    const age=t-liftoff
    uniforms.launch.value=age>=0&&age<5.46&&t>=lastBurn&&t-lastBurn<1.12
    if(uniforms.launch.value){
      uniforms.daylight.value=smooth(sun?.intensity??3.27,.84,3.27)
      launchBank(age,lastBurn-liftoff)
    }else if(touchdown!=null&&touchdown<1.65){
      // The last exhaust pulse rolls out past the feet and disperses.
      // Keep the foreground thin enough to see all four contact points.
      for(let i=0;i<42;i++){
        const age=touchdown/1.65+(i*.38196)%1*.63
        if(age>=1)continue
        const a=i*2.4,r=.36+age*(2.73+.12*(i%6))
        const size=.15+age*.62
        puff(x+Math.cos(a)*r,1.11+age*(.22+i%5*.078),Math.sin(a)*r,
          size*1.5,size*.68,size,i,age,.64*(1-age)**2,.025)
      }
    }else if(crash||power>0&&y<3.8&&seconds==null){
      for(let i=0;i<42;i++){
        const age=crash?(t-impact)*.87:(i*.38196+t*1.54)%1
        if(age>=1)break
        const a=i*2.4,r=age*(crash?4:2.55),s=(crash?.37:.16)+age*.51
        puff(x+Math.cos(a)*r,1.175+age*(crash?4:1.12)*(.42+i%6*.13),Math.sin(a)*r,
          s*1.3,s,s,i,age,(1-age)*(crash?.95:.69),crash?(1-age)*(1.4+i%3*.31):.17)
      }
    }
    dense.count=bank.count
    dense.visible=uniforms.launch.value
    bank.visible=bank.count>0
    if(bank.visible){
      bank.instanceMatrix.needsUpdate=true
      state.needsUpdate=true
    }
  }
}


// Short pulsed landing burn through the centre bell. The outer four nozzles
// stay dark after ascent. The shock train contracts as the flame dissipates.
function landingFlame(fire,spill){
  const pulse={value:0}
  const shader=new T.ShaderMaterial({
    uniforms:{pulse},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float pulse;
      varying float depth,facing,shock;
      void main(){
        depth=1.-uv.y;
        float eddy=.69*sin(uv.x*31.416+depth*7.+pulse)+.31*sin(uv.x*18.85-pulse*2.);
        shock=cos(depth*23.-.7*sin(pulse));
        float width=.211*(1.-.53*depth+.113*shock+.17*depth*eddy);
        vec3 p=position;
        p.xz*=width;
        p.y=-depth*(1.+.106*eddy);
        vec4 view=modelViewMatrix*vec4(p,1.);
        facing=abs(dot(normalize(normalMatrix*normal),normalize(view.xyz)));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying float depth,facing,shock;
      void main(){
        float density=(1.-smoothstep(.06,1.,depth))*smoothstep(.05,.82,facing);
        vec3 heat=mix(vec3(1.5,2.,2.7),vec3(2.1,.28,.034),smoothstep(.05,.53,depth));
        heat+=vec3(1.5,.8,.38)*max(0.,-shock)*facing;
        gl_FragColor=vec4(heat,density);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const jet=live(fire,new T.CylinderGeometry(1,1,1,16,22,true),shader,0,0,0)
  jet.renderOrder=6
  return (power,y,t)=>{
    pulse.value=t*64
    fire.visible=power>0
    fire.scale.y=.2+Math.min(2.04,y+.14)*(.9+.095*Math.sin(t*56))
    spill.intensity=power*3.4
    if(power>0){
      fire.updateMatrix()
      spill.position.set(0,-.48,0).applyMatrix4(fire.matrix)
      spill.color.setHex(0xff822f)
      spill.distance=6
      spill.decay=1.55
    }
  }
}

// The release plate replaces the overlapping cylinder caps at the parting
// plane. Its radius follows the chosen vehicle's actual staging collar.
function releasePlate(body){
  const plate=model(body,c=>{
    const graphite=mat(0x203042),alloy=mat(0xb4c0c6),copper=mat(0xbd622b)
    c.cyl(1.01,1.01,.07,graphite,0,.018,0,{n:32})
    c.cyl(.65,.74,.061,alloy,0,.077,0,{n:24})
    c.cyl(.53,.53,.018,graphite,0,.108,0,{n:24})
    c.cyl(.24,.27,.052,copper,0,.13,0)
    for(const r of [.33,.81,.98])c.torus(r,.022,alloy,0,.068,0,{rx:pi/2})
    for(let i=0;i<16;i++){
      const latch=c.at(0,0,0,i*pi/8)
      latch.box(.11,.094,.2,i%2?alloy:copper,0,.061,.876,{r:0})
      latch.cyl(.029,.029,.022,graphite,0,.112,.876,{n:6})
    }
  })
  plate.position.y=joint
  plate.visible=false
  return plate
}

export function booster(root,ground=root){
  const vessel=group(root)
  const cameraMount=group(vessel,-.913,4.13,-1.426)
  const body=group(vessel)
  body.name='Flight booster'
  const plate=releasePlate(body)
  const nose=group(vessel)
  nose.position.y=joint
  body.rotation.y=nose.rotation.y=.08
  // Keep a single light in the scene across ignition, coast and brake taps.
  // Changing the light count forces the GPU to relink every lit material.
  const spill=lamps(vessel,0,-.48,0,0)
  const fire=group(vessel,0,.014,0),flare=landingFlame(fire,spill)
  const deploy=landingGear(body),steam=padSteam(ground,root)
  const built=new Map()
  let active,style,mount
  function fit(next){
    style=next
    const id=next.id
    if(!built.has(id))built.set(id,airframe(id))
    const frame=built.get(id)
    if(active!==frame){
      if(active){body.remove(active.hull);nose.remove(active.nose)}
      body.add(frame.hull);nose.add(frame.nose)
      frame.nose.position.y=0
      const spec=profile(id)
      vessel.userData.engines=spec.engines
      // Tangent points on the staging collar and engine skirt, including
      // Pioneer's tapered tank and Vega's swept fins.
      vessel.userData.jetRadius=[id==='00'?.224:spec.r,
        id==='06'?.84:Math.max(spec.r,...spec.engines.map(([x,,r])=>Math.abs(x)+r))]
      plate.scale.setScalar(vessel.userData.jetRadius[0])
      mount=models.find(m=>m.id===id).hinge
      const radius=id==='04'?.32:id==='01'||id==='06'?profile(id).r*.78:profile(id).engines[0][2]
      fire.scale.x=fire.scale.z=radius/.247
      active=frame
    }
    frame.paint(next)
    deploy(0,0,mount)
  }
  fit(loadDesign())
  flagImage.addEventListener('load',()=>active.paint(style),{once:true})
  const soot=new T.MeshBasicMaterial({color:0x112643,transparent:true,opacity:.33,depthWrite:false})
  const shadow=live(root,new T.CircleGeometry(1,32).rotateX(-pi/2),soot,0,1.033,0,{sx:.931,sz:.73})
  function pose({x=0,y=0,tilt=0,gimbal=0,power=0,crash=false,launchTime,separated=false,touchdown}={},t){
    vessel.position.set(x,1.025+y,0);vessel.rotation.z=-tilt
    fire.rotation.z=gimbal
    body.visible=!crash
    plate.visible=!!separated
    nose.visible=!crash&&!separated
    shadow.visible=!crash&&Math.abs(x)<3.1;shadow.position.x=x;soot.opacity=.34/(1+y*2)
    flare(power,y,t)
    deploy(y,launchTime,mount,touchdown!=null)
    steam(launchTime,power,x,y,crash,t,touchdown)
  }
  // Preview ink on the active mesh without refitting the rocket or changing
  // the committed design used by the hangar and the transporter.
  function previewMarkings(name,country){active.paint({name,country})}
  return {pose,cameraMount,vessel,nose,fire,spill,shadow,fit,previewMarkings,get design(){return style}}
}
