import * as T from 'three'

// The ascent is viewed in a local frame attached to the vehicle. The same
// height maps to the same scenery on the way down, including at time warp.
export function atmosphere(parent) {
  const layer=new T.Group()
  layer.name='Pine Ridge atmosphere'
  parent.add(layer)
  const uniforms={
    kilometres:{value:0},coverage:{value:1},night:{value:0},climb:{value:0},time:{value:0}
  }
  let seed=1731
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const sphere=new T.Mesh(new T.SphereGeometry(80,32,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){
        // Keep the atmosphere between the ship and the globe across zooms.
        ray=normalize(position);
        vec3 p=cameraPosition+ray*(length(cameraPosition)+10.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 ray;
      uniform float kilometres,night;
      void main(){
        vec3 dir=normalize(ray);
        float k=kilometres;
        float rim=dir.y+.057+.36*sqrt(k/65.);
        float depth=smoothstep(-.045,.44,rim);
        float gas=exp(-.095*k);
        float haze=exp(-abs(rim)*6.);
        vec3 low=mix(vec3(.47,.731,.888),vec3(.081,.353,.708),depth);
        vec3 high=mix(vec3(.032,.196,.465),vec3(.002,.009,.053),depth);
        vec3 sky=mix(high,low,gas);
        sky*=.095+.905*exp(-.047*k);
        sky+=vec3(.26,.39,.49)*haze*smoothstep(.35,4.,k);
        sky=mix(sky,vec3(.007,.028,.080)*(.4+.6*gas)+vec3(.041,.057,.121)*haze,night);
        vec3 sun=normalize(vec3(.293,.107,-1.));
        float r=length(dir-sun);
        vec3 gold=mix(vec3(1.,.72,.41),vec3(.36,.57,.99),night);
        sky+=gold*(.55*exp(-10.*r)+.89*exp(-34.*r))*(1.-night*.59);
        sky=mix(sky,1.8*gold+vec3(.85),1.-smoothstep(.034,.036,r));
        float earth=smoothstep(6.,31.,k)*(1.-smoothstep(-.57,-.12,dir.y));
        float stars=.34*night*smoothstep(-.35,.15,dir.y);
        float alpha=(1.-smoothstep(8.,65.,k))*(1.-stars)*(1.-.88*earth);
        gl_FragColor=vec4(sky,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sphere.renderOrder=1
  layer.add(sphere)

  // Two broken ridgelines, triangulated from summit through snow to foothill.
  const vertices=[],colors=[]
  function triangle(a,b,c,tint,lit){
    const color=new T.Color(tint).multiplyScalar(lit)
    for(const point of [a,b,c]){
      vertices.push(...point)
      colors.push(color.r,color.g,color.b)
    }
  }
  for(let row=0;row<2;row++){
    let last
    for(let i=0;i<=58;i++){
      const x=(i-29)*2.73
      const h=(row?-5.2:-1.2)+Math.sin(.224*x+row)*1.54+random()*3.3
      const z=(row?-39:-56)+random()*3.3
      const edge=[[x,h,z],[x+random()*1.63,h-1.21-random()*1.61,z+1.34],
        [x+random()*4.3,h-6.8,z+3.28],[x,-32,z+5]]
      if(last)for(let j=0;j<3;j++){
        const snow=j===0&&!row&&h>.22
        const color=snow?0xdbe9ed:row?0x7297a8:0x99bacc
        const bright=.83+.17*random()
        triangle(last[j],edge[j],edge[j+1],color,bright)
        triangle(last[j],edge[j+1],last[j+1],color,bright+.089)
      }
      last=edge
    }
  }
  const hills=new T.BufferGeometry()
  hills.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  hills.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const ridges=new T.Mesh(hills,new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,fog:false,transparent:true,depthWrite:false
  }))
  ridges.material.forceSinglePass=true
  ridges.renderOrder=2
  layer.add(ridges)

  const banks=clouds(layer,uniforms,random)
  function update(altitudeMeters,seconds,night=0){
    const k=Math.max(0,altitudeMeters)*.001
    layer.visible=k<65
    if(!layer.visible)return
    uniforms.kilometres.value=k
    uniforms.climb.value=20*Math.log1p(k/.74)
    uniforms.night.value=night
    uniforms.time.value=seconds
    ridges.position.y=-12*Math.log1p(k/1.21)
    ridges.material.opacity=1-T.MathUtils.smoothstep(k,1.7,5.5)
    ridges.material.color.setRGB(1-.934*night,1-.891*night,1-.779*night)
    ridges.visible=k<5.5
    banks.visible=k<36
  }
  update(0,0)
  return update
}

export function clouds(layer,uniforms,random){
  // Individual three-dimensional puffs share a single geometry and draw
  // call. Several horizontal bands at different distances provide parallax.
  // Keep a clear corridor in front of the stack for steering and targeting.
  const forms=[]
  function bank(x,y,z,size,flat){
    const count=flat?4:8
    for(let j=0;j<count;j++){
      const u=j/(count-1)*2-1,crest=1-Math.abs(u)
      const radius=size*(.51+random()*.45)*(.83+.29*crest)
      const scale=new T.Vector3(radius*(flat?1.57:1.04),
        radius*(flat?.107:.38+.41*crest),radius*(flat?.56:.82))
      const p=new T.Vector3(x+u*size*(flat?2.39:1.34),
        y+size*crest*(flat?.13:.39),z+size*(random()-.5)*1.17)
      const tilt=new T.Quaternion().setFromEuler(new T.Euler(0,random()*.35-.175,0))
      forms.push(new T.Matrix4().compose(p,tilt,scale))
    }
  }
  // Distant cumulus behind the flight line, sorted far to near.
  for(let j=0;j<30;j++){
    const y=4+random()*73
    bank((random()-.5)*78,y,-45+random()*15,1.93+random()*2.86,y>57)
  }
  for(let j=0;j<17;j++){
    const y=8+j*3.35
    bank((j%2?-1:1)*(7+random()*14),y,-21+random()*14,
      1.52+random()*1.6,y>52)
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
    bank(s*(5.81+random()*2.52),12+j*9.42+random()*4,1.62+random()*4.28,
      .95+random()*.48,j>4)
  }
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float kilometres,climb,time,night,coverage;
      varying vec3 shade;
      varying float opacity;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float z=instanceMatrix[3].z;
        p.y-=climb;
        p.x+=sin(time*.069+z*.083)*.48;
        float distant=smoothstep(14.,46.,-z);
        float rim=dot(normal,normalize(vec3(.42,.68,-.55)));
        vec3 color=mix(vec3(.152,.294,.487),vec3(.977,1.,1.08),
          smoothstep(-.78,.69,rim));
        color+=vec3(.153,.096,.047)*max(0.,rim);
        color=mix(color,vec3(.535,.714,.876),distant*.26);
        shade=color*mix(vec3(1.),vec3(.071,.121,.241),night);
        opacity=coverage*(1.-smoothstep(8.,23.,kilometres))*(.96-.36*distant);
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 shade;
      varying float opacity;
      void main(){
        gl_FragColor=vec4(shade,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const banks=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,forms.length)
  forms.forEach((matrix,index)=>banks.setMatrixAt(index,matrix))
  banks.frustumCulled=false
  banks.renderOrder=3
  layer.add(banks)
  return banks
}
