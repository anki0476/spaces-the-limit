import * as T from 'three'
import {profiles} from 'fleet'
import {joint} from 'vessels'
import {padNozzle} from 'return-attitude'

// The original Pine Ridge stack is also used by standalone scene previews.
const original=[[0,0,.247],[.464,0,.144],[0,-.464,.144],[-.464,0,.144],[0,.464,.144]]
const maxJets=Math.max(original.length,...Object.values(profiles).map(p=>p.engines.length))

// All surfaces are swept in the booster frame. A single cylinder is shared
// by the jets, their diffuse wake, the Mach cloud and the entry shock.
export function ascentFx(vessel,spill){
  const fx=new T.Group()
  fx.name='Atmospheric flight effects'
  fx.rotation.y=.08 // same clocking as the flight model in hardware.js
  vessel.add(fx)
  const geometry=new T.CylinderGeometry(1,1,1,20,28,true)
  const uniforms={
    clock:{value:0},power:{value:0},span:{value:0},vacuum:{value:0},releaseAge:{value:0},
    vapour:{value:0},heat:{value:0},bank:{value:0},torque:{value:0},relight:{value:0},
    lateral:{value:0},slipstream:{value:0}
  }
  const shared=`
    uniform float clock,power,span,vacuum,vapour,heat,bank,torque,releaseAge,relight,lateral,slipstream;
    varying float u,theta,facing,pressure;
    float wave(float angle,float flow){
      return .55*sin(3.*angle+flow)+.3*cos(7.*angle+1.6*flow)+.15*sin(13.*angle-2.3*flow);
    }
  `
  function surface(name,shape,shade,order,additive=false,count=1){
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,
      blending:additive?T.AdditiveBlending:T.NormalBlending,
      side:T.DoubleSide,
      vertexShader:shared+`
        void main(){
          u=1.-uv.y;
          theta=uv.x*6.2831853;
          vec3 p=position,n=normal;
          ${shape}
          vec4 eye=modelViewMatrix*vec4(p,1.);
          facing=abs(dot(normalize(normalMatrix*n),normalize(eye.xyz)));
          gl_Position=projectionMatrix*eye;
        }
      `,
      fragmentShader:shared+`
        void main(){
          ${shade}
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    })
    material.forceSinglePass=true
    const mesh=count>1?new T.InstancedMesh(geometry,material,count):new T.Mesh(geometry,material)
    mesh.name=name
    mesh.renderOrder=order
    mesh.frustumCulled=false
    fx.add(mesh)
    return mesh
  }
  // In dense air the jet contracts into a string of shock cells. Reduced
  // ambient pressure lets it expand radially and softens the cell pattern.
  const jets=surface('Engine plumes',`
    vec3 bell=instanceMatrix[3].xyz;
    float mainJet=1.-step(.3,length(bell.xz));
    float seed=dot(bell.xz,vec2(13.,-9.));
    float flicker=sin(seed+clock*36.)*.031+sin(seed-clock*22.)*.037;
    float cells=sin(u*27.-.44*sin(clock*15.));
    float r=instanceMatrix[0][0];
    r*=1.+.28*cells*(1.-vacuum)+u*(.51+4.5*vacuum);
    r*=1.-.78*smoothstep(.46,1.,u)*(1.-vacuum);
    r*=1.+u*.19*wave(theta,seed+u*24.-clock*24.);
    if(relight>0.)r*=1.-.54*u-.12*cells+.12*u*wave(theta*2.,u*34.-clock*46.);
    p.xz=bell.xz+p.xz*r;
    p.y=.014-u*span*(.7+.3*mainJet+flicker);
  `,`
    float flow=u*21.-clock*17.;
    float noise=wave(theta,flow);
    float core=smoothstep(.45,.99,facing);
    float diamonds=pow(.5+.5*cos(u*27.+1.42-.44*sin(clock*15.)),4.)*(1.-vacuum);
    float hot=clamp(.68-u*1.15+core*.26+diamonds*.46+.17*noise,0.,1.);
    vec3 ember=mix(vec3(1.97,.123,.012),vec3(.53,.133,.54),vacuum);
    vec3 flame=mix(vec3(2.7,.87,.092),vec3(.84,.56,1.35),vacuum);
    vec3 color=mix(ember,flame,hot);
    color=mix(color,vec3(2.63,2.13,1.64),hot*hot*hot);
    color=mix(color,vec3(.19+1.26*core,.51+1.33*core,2.14),1.-smoothstep(.012,.124,u));
    float alpha=(1.-smoothstep(.11,.99,u+noise*.09))*smoothstep(.18,.85,facing);
    // From the pad we see almost straight into the jet. Keep the shock
    // cells luminous even where the exhaust wall is edge-on to the lens.
    if(relight>0.){
      float ripple=wave(2.*theta,flow*1.74);
      float d=u*(1.+.24*noise+.13*ripple);
      float hotCore=1.-smoothstep(.035,.36,d);
      color=mix(vec3(1.8,.31,.04),vec3(.65,1.3,2.2),hotCore);
      color+=vec3(1.36,.59,.14)*(diamonds+.18*ripple);
      alpha=(.9+.095*noise)*(1.-smoothstep(.26,1.,d));
    }
    float opacity=relight>0.?sqrt(power):power*(.73-.31*vacuum);
    gl_FragColor=vec4(color,alpha*opacity);
  `,5,false,maxJets)
  // Fold the shared surface into a luminous throat at each firing bell.
  // A broad, dim halo lights the edge without hiding the unlit engines.
  const throats=surface('Relight cores',`
    vec3 bell=instanceMatrix[3].xyz;
    float radius=instanceMatrix[0][0];
    p.xz=bell.xz+p.xz*(3.15*u*radius);
    p.y=-.018-.16*radius*(1.-u);
  `,`
    float hot=1.-smoothstep(.18,.33,u);
    float glow=1.-smoothstep(.16,1.,u);
    float shimmer=.95+.05*wave(theta,clock*39.);
    vec3 rgb=vec3(1.3,1.68,2.2)*hot+vec3(.92,.24,.04)*glow;
    gl_FragColor=vec4(rgb,shimmer*sqrt(relight)*(hot+.36*glow*glow));
  `,7,true,maxJets)
  const wake=surface('Exhaust glow',`
    p.xz*=.69+(.57+vacuum*1.19)*sqrt(u);
    p.y=.15-u*span*1.18;
  `,`
    float density=wave(theta,u*23.-clock*17.)*.19+.81;
    float alpha=smoothstep(0.,.13,u)*(1.-smoothstep(.07,1.,u));
    vec3 color=mix(vec3(1.,.235,.048),vec3(.32,.16,.52),vacuum);
    gl_FragColor=vec4(color,power*alpha*density*pow(facing,4.)*.34);
  `,6,true)

  // Both collars push together to translate and in opposition to rotate.
  // Gas streams aft going up, forward going down and radially in vacuum.
  const trim=surface('Attitude jets',`
    vec3 port=instanceMatrix[3].xyz;
    float command=lateral+torque*port.z;
    float side=sign(command);
    pressure=abs(command);
    float eddy=wave(theta,u*17.-clock*25.+port.y);
    float pulse=.93+.07*sin(clock*38.+port.y);
    float reach=u*sqrt(pressure)*pulse*(1.85+.24*vacuum);
    float width=(.049+u*(.19+.13*vacuum)+u*u*.235)*(1.+u*.115*eddy)*sqrt(pressure);
    float trail=slipstream*reach;
    p=vec3(side*(port.x+reach),port.y+p.x*width+trail*reach,p.z*width);
    n=vec3(-side*2.*trail*normal.x,normal.x,normal.z);
  `,`
    float eddy=wave(theta,21.*u-clock*26.);
    float soft=pow(facing,2.65);
    float d=u*(1.+.12*eddy);
    float core=(1.-smoothstep(.025,.48,d))*soft;
    float cells=.5+.5*cos(42.*u+.6*sin(clock*34.));
    vec3 gas=mix(vec3(.18,.52,1.03),vec3(.4,1.34,2.55),core);
    gas+=vec3(2.65,2.3,1.8)*core*core*(.56+.44*cells);
    gas=mix(gas,vec3(3.4,2.4,1.42),1.-smoothstep(.015,.12,d));
    float veil=(1.-smoothstep(.015,.91,d))*(1.-smoothstep(.62,1.,u));
    float alpha=veil*soft*(.9+.1*eddy)*smoothstep(.0,.38,pressure);
    gl_FragColor=vec4(gas,alpha);
  `,8,false,2)

  // Eight vents at the separation seam. The short hot pulse gives way to
  // expanding vapour. Each plume breaks away from its own port at cutoff.
  const vents=surface('Separation vents',`
    float age=releaseAge;
    float head=min(1.,age*4.6);
    float w=.018+u*head*(.164+.57*age);
    float spread=.34+.64*age;
    float flow=wave(theta,age*32.+u*16.);
    w*=1.+.23*flow;
    p=vec3(p.x*w,p.z*w+u*head*(.06+.23*age),
      u*head*(spread+.075*flow)+max(0.,age-.18)*1.74);
    p=(instanceMatrix*vec4(p,1.)).xyz;
    n=mat3(instanceMatrix)*vec3(normal.x,normal.z,0.);
  `,`
    float ripple=wave(theta,releaseAge*31.+u*22.);
    float hot=(1.-smoothstep(.05,.26,releaseAge))*(1.-smoothstep(.08,.87,u+.13*ripple));
    float opacity=(1.-smoothstep(.18,.69,releaseAge))*(1.-smoothstep(.09,.94,u+.16*ripple));
    vec3 gas=mix(vec3(.39,.62,.85),vec3(2.7,.38,.042),hot);
    gas+=vec3(1.5,1.2,.69)*pow(hot,3.);
    gl_FragColor=vec4(gas,opacity*smoothstep(.02,.92,facing)*(.29+.68*hot));
  `,7,true,8)
  // A replay can use a different stack on the very same vessel. Reuse one
  // instanced draw and change the nozzles only when the layout changes.
  let layout
  const matrix=new T.Matrix4()
  function fitEngines(engines){
    layout=engines
    // Pack the balanced relight group first so drawing just that group
    // needs only a change of instance count on the return flight.
    let inner=0,outer=engines.length
    let width=0,depth=0
    for(let i=0;i<engines.length;i++){
      const [x,z,r]=engines[i]
      const throat=r*(Math.hypot(x,z)<.3?.208/.247:.112/.144)
      const relit=padNozzle(engines,i),slot=relit?inner++:--outer
      jets.setMatrixAt(slot,matrix.makeScale(throat,1,throat).setPosition(x,0,z))
      if(relit)throats.setMatrixAt(slot,matrix)
      width=Math.max(width,Math.abs(x)+r)
      depth=Math.max(depth,Math.abs(z)+r)
    }
    jets.instanceMatrix.needsUpdate=true
    throats.count=inner
    throats.instanceMatrix.needsUpdate=true
    wake.scale.set(width/.608,1,depth/.608)
    const [upper,lower]=vessel.userData.jetRadius??[.224,width]
    for(let i=0;i<vents.count;i++){
      const a=i*Math.PI/4
      vents.setMatrixAt(i,matrix.makeRotationY(a).setPosition(upper*Math.sin(a),joint+.017,upper*Math.cos(a)))
    }
    vents.instanceMatrix.needsUpdate=true
    trim.setMatrixAt(0,matrix.makeTranslation(upper-.025,4.235,1))
    trim.setMatrixAt(1,matrix.makeTranslation(lower-.03,.49,-1))
    trim.instanceMatrix.needsUpdate=true
  }

  const cone=surface('Transonic condensation',`
    float eddy=wave(theta,11.*u-clock*11.);
    p.xz*=.283+(1.1+.48*vapour)*u+u*eddy*.22+.09*sin(u*3.14);
    p.y=3.84-u*(2.69+.18*eddy);
  `,`
    float eddy=wave(theta,17.*u-11.*clock);
    float streak=wave(theta*3.,4.*u-clock*6.);
    float cloud=smoothstep(.02,.36,u)*(1.-smoothstep(.44,.97,u+eddy*.175+streak*.13));
    float wisps=smoothstep(.21,.9,streak+.22*eddy)*u*(1.-smoothstep(.61,1.,u));
    float alpha=cloud*(.55+eddy*.2)+wisps*.52;
    vec3 tint=mix(vec3(.61,.79,.98),vec3(1.4,1.47,1.52),.5+eddy*.36);
    gl_FragColor=vec4(tint,vapour*alpha*(.87-.37*facing));
  `,7)

  // The returning stage flies engine-first. The rounded shock sits below
  // the bells and rolls into streaks of hot gas streaming past the tank.
  const shield=surface('Re-entry plasma',`
    float eddy=wave(theta,11.*u-clock*13.);
    float r=.012+.82*sqrt(1.-pow(1.-min(u*6.,1.),2.));
    p.xz*=r+u*(.36+.46*heat+eddy*.17);
    p.y=-.27+u*(3.34+2.22*heat+eddy*.52);
    // The bow follows the bells. The trailing gas follows the air flow.
    p.x+=tan(bank)*max(0.,p.y)*smoothstep(0.,.65,u);
  `,`
    float flame=wave(theta*3.,9.*u-clock*8.);
    float ripple=wave(theta,34.*u-clock*19.);
    float rim=1.-smoothstep(.1,.88,facing);
    float bow=1.-smoothstep(.012,.115,u);
    float veil=1.-smoothstep(.06,.94,u+.21*flame+.09*ripple);
    float edge=.045+.37*rim+.34*smoothstep(.12,.83,flame);
    vec3 tint=mix(vec3(1.31,.074,.015),vec3(2.74,.65,.11),rim);
    tint=mix(tint,vec3(3.3,1.92,.56),bow);
    gl_FragColor=vec4(tint,heat*(bow*.51+(1.-bow)*edge*veil));
  `,6,true)
  fx.visible=false
  const smooth=T.MathUtils.smoothstep
  return function update(s,t,pulse,relight=0){
    const releasing=s?.phase==='separation'&&s.stageTime<.69
    // Let the last exhaust dissipate while the stack coasts. The engine
    // cuts off immediately in the simulation, including on an early split.
    const tail=s?.cutoffTime!=null?1-smooth(s.time-s.cutoffTime,0,.32):0
    trim.visible=!!s&&Math.max(Math.abs(pulse.upper),Math.abs(pulse.lower))>.005
    fx.visible=trim.visible||!!s&&(s.phase==='ascent'||s.phase==='entry'||releasing||tail>0)
    if(!fx.visible)return
    const climbing=s.phase==='ascent'
    const engines=vessel.userData.engines??original
    if(engines!==layout)fitEngines(engines)
    const pressure=Math.exp(-s.h/8500)
    const speed=Math.hypot(s.vy,s.orbitalSpeed||0)
    const sound=340-.0039*Math.min(11000,s.h)
    const mach=speed/sound
    const throttle=climbing?s.power:Math.max(tail,relight)
    uniforms.relight.value=relight
    jets.count=relight?throats.count:engines.length
    throats.visible=relight>0
    const mist=climbing?smooth(mach,.76,.99)*(1-smooth(mach,1.08,1.36)):0
    // Heating proxy in the booster frame, proportional to sqrt(rho) v^3.
    // orbitalSpeed belongs to the payload after staging.
    const flux=Math.sqrt(pressure)*Math.pow(Math.max(0,-s.vy)/700,3)
    const heat=s.phase==='entry'?smooth(flux,.055,1.23):0
    uniforms.clock.value=t
    uniforms.releaseAge.value=releasing?s.stageTime:0
    vents.visible=releasing
    uniforms.power.value=throttle
    uniforms.vacuum.value=1-pressure
    uniforms.span.value=relight?3.35*Math.sqrt(relight):
      (.36+smooth(s.time,0,1.52)*(3.3+1.59*(1-pressure)))*Math.sqrt(throttle)
    uniforms.vapour.value=mist
    uniforms.heat.value=heat
    uniforms.bank.value=climbing?0:vessel.rotation.z
    uniforms.torque.value=(pulse.upper-pulse.lower)*.5
    uniforms.lateral.value=(pulse.upper+pulse.lower)*.5
    uniforms.slipstream.value=-.32*Math.tanh(s.vy/56)*Math.sqrt(pressure)
    jets.visible=throttle>0
    wake.visible=(climbing||tail>0)&&throttle>0
    cone.visible=mist>.001
    shield.visible=heat>.001
    // The manual landing flame owns the light during the final approach.
    if(s.phase==='return')return
    spill.position.set(0,releasing?joint+.25:-.36,0)
    spill.color.setHex(0xff8f3e)
    spill.distance=5
    spill.decay=1.65
    spill.intensity=releasing?2.65*(1-smooth(s.stageTime,.05,.31)):
      relight?relight*1.46:throttle*(3.1+8*Math.max(0,1-s.time*.75))+heat*5.1
  }
}
