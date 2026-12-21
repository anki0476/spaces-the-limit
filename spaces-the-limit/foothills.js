import * as T from 'three'

// Wind between two decks of high, thin cirrus. Sample in sky directions
// so a flight pan has the same parallax as the distant ridgeline.
export const cirrus=`
  float fibre(vec2 v){
    vec3 p=fract(vec3(v.xyx)*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
  }
  float swell(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fibre(i),fibre(i+vec2(1,0)),f.x),
               mix(fibre(i+vec2(0,1)),fibre(i+1.),f.x),f.y);
  }
  float ice(vec3 ray,float clock){
    vec2 p=vec2(ray.x-.33*ray.z+.11*ray.y,ray.y+.061*ray.x)*vec2(6.,39.);
    p.x-=clock*.018;
    p.y+=1.1*swell(p*.43);
    float density=swell(p)*.62+.24*swell(p*2.7)+.11*swell(p*6.7)+.052*swell(p*14.);
    return smoothstep(.455,.958,density)*smoothstep(.026,.24,ray.y)*(1.-smoothstep(.47,.93,ray.y));
  }`

// Three staggered ridgelines beyond the perimeter rail. Flat triangle
// colours keep the skyline readable under the low, raking evening light.
export function foothills(root){
  let seed=90481
  const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const positions=[],colors=[]
  function triangle(p,q,r,v,depth,ice=0){
    for(const a of [p,q,r]){
      positions.push(...a)
      colors.push(v,depth,ice)
    }
  }
  for(let row=0;row<3;row++){
    const radius=64+row*18,far=row/2
    let prev
    for(let i=0;i<=256;i++){
      const a=2*Math.PI*(i%256)/256
      const x=Math.sin(a),z=-Math.cos(a)
      const pass=Math.exp(-((x-.116)**2)*36)*Math.max(0,-z)
      const ridge=.47+.19*Math.sin(a*13+1.3*row)+.157*Math.sin(a*29+row*6)
        +.082*Math.sin(a*58+row*17)+.15*rnd()
      const h=(4.5+far*3.9+(8.8+far*8.5)*ridge)*(1-.55*pass)
      const point=(r,y,jitter=0)=>[x*r-z*jitter,y,z*r+x*jitter]
      const edge=[point(radius,h),point(radius-2.2,h-(.9+rnd()*1.91),rnd()*1.55),
        point(radius-5-rnd()*2,h*.51,rnd()*2.3-1.15),point(radius-9,-3),point(radius-9,-41)]
      if(prev)for(let j=0;j<4;j++){
        const shade=.15+.55*rnd()+.079*(2-j)
        const cap=row===2&&h>16&&j===0
        triangle(prev[j],edge[j],edge[j+1],shade,far,cap?.91:0)
        triangle(prev[j],edge[j+1],prev[j+1],shade*.81,far,cap?.47:0)
      }
      if(row===0){
        for(let j=0;j<3;j++){
          const k=j-1,size=.73+rnd()*.82
          // Triangular firs following the crown of the near forest.
          const y=h-1.4-rnd()*.68
          triangle(point(radius-1,y,k-.37),point(radius-1,y+size,k),point(radius-1,y,k+.37),.16,0)
        }
      }
      prev=edge
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('relief',new T.Float32BufferAttribute(colors,3))
  const u={night:{value:0},sunset:{value:0},opacity:{value:1}}
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:u,
    vertexShader:`
      attribute vec3 relief;
      varying vec3 color;
      uniform float night,sunset;
      void main(){
        float light=relief.x;
        float depth=relief.y;
        float mist=1.-smoothstep(-1.,14.,position.y);
        float sun=exp(-abs(position.x/80.-.116)*5.);
        vec3 blue=mix(vec3(.10,.233,.32),vec3(.27,.45,.61),depth);
        vec3 violet=mix(vec3(.043,.061,.109),vec3(.25,.14,.193),depth)+vec3(.231,.079,.024)*sun;
        color=mix(blue,violet,sunset)*(.88+.26*light);
        vec3 fog=mix(vec3(.496,.721,.912),vec3(.315,.172,.19),sunset);
        color=mix(color,fog,mist*.64);
        color=mix(color,mix(vec3(.81,.9,1.),vec3(.991,.518,.297),sunset),relief.z*.6);
        color=mix(color,color*vec3(.074,.123,.215)+vec3(.004,.008,.019),night);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 color;
      uniform float opacity;
      void main(){
        gl_FragColor=vec4(color,opacity);
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Pine Ridge skyline'
  root.add(mesh)
  return (h,k,title)=>{
    // As the vehicle climbs, the detailed watershed replaces the horizon
    // silhouettes below the camera. Lower them behind the real ridges.
    mesh.visible=h<240
    mesh.position.y=-68*T.MathUtils.smoothstep(h,64,240)
    u.night.value=title?T.MathUtils.smoothstep(k,.46,.89):k
    u.sunset.value=title?1:0
  }
}
