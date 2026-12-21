import * as T from 'three'

// A tile of cumulus, modelled as overlapping updrafts in a cold boundary
// layer. Bake its directional light transport once. This keeps the shader
// to one short view ray per pixel rather than tracing a shadow at each step.
function densityTile(){
  const W=128,H=40,row=W*H,mask=W-1
  const field=new Float32Array(W*W*H).fill(-6)
  let seed=331
  function rnd(){return (seed=seed*16807%2147483647)/2147483647}
  function puff(cx,cy,cz,r,aspect){
    const size=r+2.9
    const y0=Math.max(0,Math.floor(cy-size*aspect))
    const y1=Math.min(H-1,Math.ceil(cy+size*aspect))
    for(let z=Math.floor(cz-size);z<cz+size;z++)for(let y=y0;y<=y1;y++){
      const f=((y-cy)/aspect)**2+(z-cz)**2
      if(f>=size*size)continue
      const start=(z&mask)*row+y*W
      for(let x=Math.floor(cx-size);x<cx+size;x++){
        const i=start+(x&mask)
        const d=r-Math.sqrt((x-cx)**2+f)
        field[i]=Math.max(field[i],d)
      }
    }
  }
  for(let i=0;i<48;i++){
    const x=rnd()*W,z=rnd()*W,base=3+rnd()*6,r=4+rnd()*9
    const tall=r*(.26+rnd()**2*.84)
    puff(x,base,z,r*1.21,.26)
    for(let j=0;j<14;j++){
      const a=j*2.4,u=Math.sqrt(j/14),radius=r*(.76-.49*u)*(.75+.52*rnd())
      const y=base+tall*(1-u*.83)+rnd()*2
      const cx=x+1.16*r*u*Math.cos(a),cz=z+r*u*Math.sin(a)
      puff(cx,y,cz,radius,.66+.3*rnd())
      for(let n=0;n<5;n++){
        const b=rnd()*Math.PI*2,h=rnd()
        puff(cx+Math.sin(b)*radius*.8,y+radius*h*.72,cz+Math.cos(b)*radius*.8,
          radius*(.17+.25*rnd()),.9)
      }
    }
  }

  // Ragged edge of a small updraft straddling the near flight corridor.
  puff(13,12,36,6,.43)
  puff(10,14,37,3.7,.77)
  puff(15,13,35,3.8,.65)
  puff(9,12,39,4.5,.53)
  // Add small undulations and erode the soft margins. Preserve noise in
  // its own channel too for fine, wind-driven texture at render time.
  const data=new Uint8Array(field.length*4)
  const noise=new Float32Array(field.length)
  for(let stride=8;stride>=2;stride/=2){
    const slopes=new Float32Array(W/stride*H/stride*W/stride)
    for(let i=0;i<slopes.length;i++)slopes[i]=rnd()-.5
    const width=W/stride,depth=width*(H/stride)
    const weights=Array.from({length:stride},(_,i)=>{const u=i/stride;return u*u*(3-2*u)})
    const mix=(a,b,k)=>a+(b-a)*k
    const scale=Math.sqrt(stride)*.27
    for(let z=0;z<W;z++)for(let y=0;y<H;y++){
      const zi=Math.floor(z/stride),yi=Math.floor(y/stride)
      const u=weights[y%stride],v=weights[z%stride]
      const a=zi*depth,b=((zi+1)%width)*depth,c=yi*width,d=(c+width)%depth
      const value=x=>mix(mix(slopes[a+c+x],slopes[a+d+x],u),mix(slopes[b+c+x],slopes[b+d+x],u),v)
      const first=z*row+y*W
      for(let x=0;x<width;x++){
        const lo=value(x),hi=value((x+1)%width)
        for(let j=0;j<stride;j++)noise[first+x*stride+j]+=mix(lo,hi,weights[j])*scale
      }
    }
  }
  const sat=x=>Math.min(1,Math.max(0,x))
  // Sweep downward toward the shaded side. The next slice stores the path
  // integral to the sun, interpolated along the same fractional direction.
  const shadow=new Float32Array(W*W),next=new Float32Array(W*W)
  for(let y=H-1;y>=0;y--){
    for(let z=0;z<W;z++)for(let x=0;x<W;x++){
      const idx=z*W+x,v=z*row+y*W+x
      const j=(x+1)&mask,k=((z-1)&mask)*W
      const smoke=.36*shadow[idx]+.27*shadow[z*W+j]+.21*shadow[k+x]+.16*shadow[k+j]
      const n=noise[v]+(rnd()-.5)*.27
      const density=sat(.36+field[v]*.277+n*.65)*sat(y*.35)*sat((H-1-y)*.5)
      next[idx]=smoke+density
      data[4*v]=Math.round(255*density)
      data[4*v+1]=Math.round(255*Math.exp(-.76*smoke))
      data[4*v+2]=Math.round(255*sat(.5+n))
      data[4*v+3]=255
    }
    shadow.set(next)
  }
  const tile=new T.Data3DTexture(data,W,H,W)
  tile.format=T.RGBAFormat
  tile.wrapS=tile.wrapR=T.RepeatWrapping
  tile.magFilter=tile.minFilter=T.LinearFilter
  tile.needsUpdate=true
  return tile
}

const vertexShader=`
  varying vec3 viewRay;
  varying vec3 eye;
  varying float splitAt;
  uniform vec3 center;
  uniform mat3 toEarth;
  uniform float radius;
  void main(){
    vec2 uv=position.xy;
    viewRay=toEarth*(vec3(uv.x/projectionMatrix[0][0],uv.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix));
    eye=toEarth*(cameraPosition-center)/radius;
    // Leave the pilot's silhouette and stage separation unobscured.
    float focus=length(cameraPosition-modelMatrix[3].xyz);
    splitAt=focus/radius;
    vec4 clip=projectionMatrix*vec4(0.,0.,-focus-4.,1.);
    gl_Position=vec4(uv,clip.z/clip.w,1.);
  }`
const fragmentShader=`
  varying vec3 viewRay;
  varying vec3 eye;
  varying float splitAt;
  uniform highp sampler3D weather;
  uniform float night,time,coverage,radius;
  uniform mat3 toEarth;
  // Intersect a concentric shell with a ray from below, inside or above.
  // Stop at the near surface. No samples from behind the solid planet.
  vec2 segment(float nearPoint,float impact2,float bottom,float top){
    if(impact2>=top*top)return vec2(0.);
    float b=sqrt(top*top-impact2);
    vec2 interval=vec2(max(0.,nearPoint-b),nearPoint+b);
    if(impact2<bottom*bottom){
      float a=sqrt(bottom*bottom-impact2);
      if(nearPoint+a>0.)interval.y=nearPoint-a;
      if(dot(eye,eye)<bottom*bottom){
        if(impact2<1.&&nearPoint>0.)return vec2(0.);
        interval=vec2(nearPoint+a,nearPoint+b);
      }
    }
    return interval;
  }
  void main(){
    vec3 ray=normalize(viewRay);
    float nc=-dot(ray,eye);
    float b2=dot(eye,eye)-nc*nc;
    vec2 path=segment(nc,b2,1.019,1.055);
    vec2 high=segment(nc,b2,1.103,1.115);
    #ifdef NEAR_MIST
      path.y=min(splitAt,path.y);
      high.y=min(splitAt,high.y);
      const int samples=10;
    #else
      path.x=max(splitAt,path.x);
      high.x=max(splitAt,high.x);
      const int samples=28;
    #endif
    if(path.x>=path.y&&high.x>=high.y)discard;
    vec3 lightDir=toEarth*normalize(vec3(.41,.36,-1.));
    float front=max(.0,dot(ray,lightDir));
    vec3 haze=mix(vec3(.255,.531,.907),vec3(.026,.068,.182),night);
    vec3 sky=mix(vec3(.143,.209,.334),vec3(.013,.036,.095),night);
    vec3 sun=mix(vec3(1.15,.878,.612),vec3(.118,.207,.372),night);
    vec4 cloud=vec4(0.);
    // Use a fixed field on the globe. The undercast, its individual turrets
    // and the distant weather systems are samples of the same volume.
    vec2 wind=vec2(.089,.256)+vec2(.0028,.0011)*time;
    if(path.y>path.x){
      float stepLength=(path.y-path.x)/float(samples);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float d=path.x+jitter*stepLength;
      for(int i=0;i<samples;i++){
        vec3 p=eye+ray*d;
        float h=(length(p)-1.019)/.036;
        vec2 loc=p.xz+vec2(.31,-.45)*(1.-p.y);
        // Distort and break up repeat tiles in geographic coordinates.
        vec2 uv=loc*6.37+wind+.091*sin(14.*loc.yx+loc*5.);
        float bank=texture(weather,vec3(loc.x*.24+.45,.31,loc.y*.24+.61)).b;
        // Deep convection near Pine Ridge, broken cloud streets offshore.
        float area=length(p.xz);
        float convective=1.-smoothstep(.067,.29,area);
        float thick=mix(smoothstep(.41,.81,bank),1.,convective);
        float layer=h/((.24+.76*thick)*(.52+.48*convective));
        vec3 st=vec3(uv.x,layer,uv.y);
        vec3 medium=texture(weather,st).rgb;
        if(medium.r>.055){
          float detail=texture(weather,vec3(st.x*5.,st.y*.85+.01,st.z*5.)+vec3(.0007*time,.0,.0)).b;
          float mist=smoothstep(.0,.79,medium.r+detail*.43-.31);
          mist*=smoothstep(2.,8.,d*radius)*thick;
          #ifdef NEAR_MIST
            // Thin wisps cross the nose without obscuring the flight path.
            float extinction=1.-exp(-mist*stepLength*63.);
          #else
            float extinction=1.-exp(-mist*stepLength*356.);
          #endif
          float light=medium.g*(.75+.51*medium.b);
          vec3 tint=sky*(.79+h*.59)+sun*light*(.79+front*front*.29);
          tint+=sun*(1.-medium.r)*.13;
          tint+=sky*medium.b*.27;
          tint+=sun*light*smoothstep(.25,.7,detail)*.26;
          // Haze is local to the ray, greatest along the tangent.
          float grazing=1.-clamp(abs(dot(normalize(p),ray)),0.,1.);
          tint=mix(tint,haze,(.18+.73*grazing*grazing)*smoothstep(.013,.34,d));
          // Seen almost edge-on, the thin deck disappears into the
          // much longer column of blue air in front of it.
          extinction*=smoothstep(.059,.327,1.-grazing);
          cloud+=vec4(tint,1.)*extinction*(1.-cloud.a);
          if(cloud.a>.989)break;
        }
        d+=stepLength;
      }
    }
    // High, wind-sheared ice filaments pass the vehicle several kilometres
    // after the heavier cumulus. They stay above those same cloud groups.
    if(high.y>high.x){
      vec4 cirrus=vec4(0.);
      float stepLength=(high.y-high.x)*.25;
      float rim=smoothstep(.30,.57,abs(nc-high.x));
      for(int i=0;i<4;i++){
        float d=high.x+stepLength*(float(i)+.5);
        vec3 p=eye+ray*d;
        vec2 q=mat2(.86,.51,-.51,.86)*p.xz+wind*.33;
        float swirl=texture(weather,vec3(q.x*.39,.65,q.y*.54)).b;
        q+=vec2(swirl*.063,swirl*.019);
        float n=texture(weather,vec3(q.x*.8,.47,q.y*4.3)).b;
        float flecks=texture(weather,vec3(q.x*2.1,.52,q.y*11.3)).b;
        float streak=smoothstep(.67,1.21,n+.46*flecks)*smoothstep(1.,9.,d*radius);
        float a=1.-exp(-streak*min(stepLength,.004)*24.*rim);
        cirrus+=vec4(mix(sky,sun,.46)+sky,1.)*a*(1.-cirrus.a);
      }
      cloud=high.x<path.x?cirrus+cloud*(1.-cirrus.a):cloud+cirrus*(1.-cloud.a);
    }
    if(cloud.a<.002)discard;
    float alpha=cloud.a;
    #ifdef NEAR_MIST
      alpha*=.69;
    #endif
    gl_FragColor=vec4(cloud.rgb/cloud.a,alpha*coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

let weatherTile
export function cumulus(root,uniforms){
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{...uniforms,weather:{value:weatherTile??=densityTile()}},
    transparent:true,depthWrite:false
  })
  const clouds=new T.Mesh(new T.PlaneGeometry(2,2),material)
  clouds.name='Sunlit weather'
  clouds.frustumCulled=false
  clouds.renderOrder=3
  root.add(clouds)
  // Split the ray at the rocket, drawing only its nearer segment after
  // the engine and fuselage. Both segments use the same weather volume.
  const mist=new T.Mesh(clouds.geometry,new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:material.uniforms,defines:{NEAR_MIST:1},
    transparent:true,depthTest:false,depthWrite:false
  }))
  mist.name='Passing wisps'
  mist.renderOrder=10
  mist.frustumCulled=false
  clouds.add(mist)
  return {clouds,mist}
}
