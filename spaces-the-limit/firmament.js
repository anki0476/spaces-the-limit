import * as T from 'three'

// A camera-centred celestial sphere. Directions stay still even as an
// entire flight frame turns to follow the station or crosses a planet.
export function firmament(scene){
  let seed=1397
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const noise=new T.DataTexture(Uint8Array.from({length:256*256},()=>256*random()),256,256,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.magFilter=noise.minFilter=T.LinearFilter
  noise.needsUpdate=true
  const u={dust:{value:noise},air:{value:0},night:{value:0},size:{value:1}}
  const shell=new T.Mesh(new T.SphereGeometry(1,48,28),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D dust;
      uniform float air,night;
      float fbm(vec2 p){
        float s=0.;
        mat2 m=mat2(1.51,1.36,-1.36,1.51);
        for(int i=0;i<5;i++){
          s+=texture2D(dust,p).r*exp2(-.78*float(i));
          p=m*p+vec2(.31,.52);
        }
        return s;
      }
      void main(){
        vec3 n=normalize(ray);
        vec3 axis=normalize(vec3(.356,.90,.164));
        float y=dot(n,axis);
        vec2 q=vec2(n.x-.38*n.z,y);
        float a=fbm(q*.071+n.z*.021);
        float b=fbm(q*.303+vec2(.04,.19));
        float lane=y+.041*(a-1.1)+.023*(b-1.1);
        float band=exp(-abs(lane)*12.);
        float shade=smoothstep(.012,.056,abs(lane+.014*b));
        vec3 gas=mix(vec3(.012,.028,.064),vec3(.058,.028,.073),smoothstep(.61,1.6,a));
        vec3 space=vec3(.00095,.0023,.0091)+vec3(.001,.003,.011)*a*.46;
        space+=gas*band*(.24+.76*shade)*max(.09,a+b*.53-.96);
        space+=vec3(.004,.008,.018)*exp(-abs(n.y)*3.3)*b;
        // Dusty skylight and a short blue solar aureole on Mars.
        float d=length(n-normalize(vec3(-.43,.185,-1.)));
        vec3 daylight=mix(vec3(.97,.57,.315),vec3(.375,.173,.129),smoothstep(-.04,.54,n.y));
        daylight=mix(daylight,vec3(.56,.666,.87),.8*exp(-5.*d));
        daylight+=vec3(.87,.65,.48)*(.57*exp(-d*8.)+1.7*(1.-smoothstep(.026,.028,d)));
        daylight*=.935+.061*a;
        vec3 dusk=mix(vec3(.091,.042,.064),vec3(.001,.005,.027),smoothstep(-.05,.39,n.y));
        gl_FragColor=vec4(mix(space,mix(daylight,dusk,night),air),1.);
        #include <colorspace_fragment>
      }`
  }))
  shell.name='Milky Way and interstellar dust'
  shell.frustumCulled=false
  shell.renderOrder=-20
  scene.add(shell)

  const positions=[],tints=[],luminance=[]
  const spectrum=[0xf1f8ff,0xc8dfff,0xffffff,0x9ed2ff,0xffdfb0,0xa2cbfa]
  const pole=new T.Vector3(.356,.90,.164).normalize()
  for(let i=0;i<18400;i++){
    const az=random()*Math.PI*2,h=random()*2-1,span=Math.sqrt(1-h*h)
    const p=new T.Vector3(Math.cos(az)*span,h,Math.sin(az)*span)
    if(i>12900)p.addScaledVector(pole,-p.dot(pole)*(.83+.16*random())).normalize()
    const l=random()**9
    positions.push(...p.toArray())
    const color=new T.Color(spectrum[Math.floor(random()*spectrum.length)])
    tints.push(...color.toArray())
    luminance.push((i>12900?.39:1)*(.11+.81*l+(random()>.989?.76:0)))
  }
  const stars=new T.BufferGeometry()
  stars.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  stars.setAttribute('tint',new T.Float32BufferAttribute(tints,3))
  stars.setAttribute('flux',new T.Float32BufferAttribute(luminance,1))
  const points=new T.Points(stars,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint;
      attribute float flux;
      uniform float size,air,night;
      varying vec3 color;
      varying float l;
      void main(){
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
        l=flux;
        color=tint*flux*1.65*(1.-air*(1.-.48*night));
        gl_PointSize=max(1.4,(1.91+flux*4.07+smoothstep(.91,1.35,flux)*14.)*size);
      }`,
    fragmentShader:`
      varying vec3 color;
      varying float l;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(p);
        float hot=smoothstep(.80,1.44,l);
        float halo=exp(-d*7.)*.21;
        float core=exp(-d*d*(44.+hot*359.));
        float ray=exp(-min(abs(p.x),abs(p.y))*74.)*exp(-d*5.)*hot;
        gl_FragColor=vec4(color*(halo+ray+core)*smoothstep(0.,.21,.5-d),1.);
      }`
  }))
  points.frustumCulled=false
  points.renderOrder=-9
  points.name='Stellar field'
  scene.add(points)
  return (air,night)=>{
    u.air.value=air
    u.night.value=night
    u.size.value=Math.min(1.35,Math.max(.84,innerHeight/845))
    points.visible=air<.995||night>.01
  }
}
