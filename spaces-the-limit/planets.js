import * as T from 'three'

// Geographic control polygons in degrees. Coastline detail, relief and weather
// are generated on the unit sphere. All longitudes can rotate into view.
const coasts=[
  [-168,66,-160,70,-135,69,-119,72,-105,68,-94,71,-80,67,-92,59,-82,53,-77,57,-78,62,-64,59,-56,51,-65,49,-56,46,-70,43,-76,36,-81,31,-81,25,-86,30,-96,29,-97,21,-92,18,-86,21,-88,15,-81,9,-77,8,-84,8,-90,14,-105,19,-114,30,-110,23,-117,32,-124,40,-125,48,-137,58,-150,61,-163,55,-156,61,-167,60],
  [-74,77,-81,72,-68,64,-61,66,-64,73],[-127,74,-109,77,-101,72,-115,71],[-92,82,-68,82,-81,75,-96,77],
  [-80,82,-33,84,-14,79,-21,70,-44,59,-51,62,-54,69,-63,76],
  [-78,9,-72,12,-60,9,-50,1,-35,-6,-40,-20,-49,-28,-56,-36,-63,-41,-68,-55,-75,-49,-71,-32,-75,-16,-82,-5],
  [-10,36,-9,43,-2,43,-5,49,8,54,11,58,6,60,18,69,31,71,24,60,31,60,41,66,60,69,73,67,99,77,115,72,144,70,165,67,178,69,178,61,161,59,160,51,150,60,138,55,141,47,130,42,128,35,122,39,120,31,114,22,108,20,108,12,104,8,99,16,103,2,98,5,95,16,90,23,82,16,77,7,71,21,66,24,54,26,55,23,60,22,54,16,44,13,36,29,34,36,24,38,31,42,25,46,22,40,24,36,17,42,15,45,17,39,12,42,8,44,3,43,-1,37],
  [-17,15,-13,28,-6,35,9,37,19,31,33,31,37,21,43,12,51,12,43,1,41,-12,33,-26,25,-34,18,-35,12,-21,14,-8,9,2,1,5,-6,5,-14,9],
  [45,-16,50,-12,49,-23,44,-26],[-6,50,-3,59,2,53],[-11,52,-8,56,-6,52],[-24,64,-14,66,-16,63],
  [113,-22,121,-18,130,-11,137,-15,142,-10,153,-26,148,-37,139,-35,132,-32,116,-35],
  [133,-4,142,-3,154,-10,142,-8],[110,0,117,7,119,-3,114,-5],[94,6,105,-5,117,-8,107,-8],
  [131,31,140,36,143,44,146,43,141,35],[167,-47,175,-37,179,-39,170,-46]
]
const PI=Math.PI, tau=2*PI, clamp=n=>Math.min(1,Math.max(0,n))
const blend=(a,b,n)=>a+(b-a)*n
const maps=new Map()
function geography(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  for(const coast of coasts)for(const lon of [-360,0,360]){
    c.beginPath()
    for(let i=0;i<coast.length;i+=2)c.lineTo((coast[i]+lon+210)*w/360,(coast[i+1]+90)*h/180)
    c.closePath();c.fill()
  }
  return c.getImageData(0,0,w,h).data
}
let seed=1719
function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const table=Float32Array.from({length:65536},()=>rnd()-.5)
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),k=i+257*j
  x-=i;y-=j
  x*=x*(3-2*x);y*=y*(3-2*y)
  return blend(blend(table[k&65535],table[(k+1)&65535],x),blend(table[(k+257)&65535],table[(k+258)&65535],x),y)
}
function fb(x,y){
  return noise(x,y)+.51*noise(2*y+34,-2*x)+.265*noise(4.31*x,4.31*y)+.134*noise(8.3*y,8.3*x)+.071*noise(17*x,17*y)
}
// A few overlapping volcanic plains give the near side its familiar shape.
// Stamp them once on the atlas, then break up their shores with local relief.
// Each entry is centre longitude/latitude, two radii (degrees) and depth.
function lunarPlains(w,h){
  const mask=new Float32Array(w*h)
  const bowls=[
    // Oceanus Procellarum, Imbrium and the slender band of Mare Frigoris.
    [-48,18,22,22,.87],[-36,6,16,19,.78],[-52,-1,12,11,.67],
    [-17,33,23,17,.94],[-30,27,19,14,.89],[-34,44,10,6,.73],
    [-7,57,35,4,.56],[23,55,14,5,.56],[-13,15,6,6,.57],
    // Serenitatis, Tranquillitatis, Fecunditatis, Nectaris and Crisium.
    [18,28,12,12,.93],[31,8,16,11,1],[35,16,10,6,.81],
    [49,-5,11,12,.86],[35,-16,7,7,.78],[59,17,10,8,.94],
    // Nubium, Humorum and Cognitum.
    [-16,-21,12,11,.73],[-39,-24,8,8,.79],[-24,-10,10,9,.75],
    [-7,-10,8,5,.55],[1,1,7,4,.51]
  ]
  const k=w/360
  for(const [lon,lat,a,b,depth] of bowls){
    const cx=(lon+180)*k,cy=(lat+90)*k
    for(let j=Math.floor(cy-1.3*b*k);j<cy+1.3*b*k;j++){
      const y=(j+.5-cy)/(b*k)
      for(let i=Math.floor(cx-1.3*a*k);i<cx+1.3*a*k;i++){
        const x=(i+.5-cx)/(a*k),p=j*w+i
        mask[p]=Math.max(mask[p],depth*clamp((1.5-x*x-y*y)*1.04))
      }
    }
  }
  return mask
}
function makeMaps(body){
  if(maps.has(body))return maps.get(body)
  const earth=body==='earth',mars=body==='mars',w=earth?1536:1280,h=w/2
  const coast=earth?geography(w,h):null
  const plains=earth||mars?null:lunarPlains(w,h)
  const color=new Uint8Array(w*h*4),height=new Float32Array(w*h)
  const rays=earth?null:new Float32Array(w*h)
  const cloud=earth?new Uint8Array(w*h):null
  seed=mars?6811:777
  // Stamp rims in spherical distance. In latitude/longitude space a
  // circular crater crossing a pole can span the entire width of the atlas.
  const radians=PI/h
  if(!earth)for(let i=0;i<(mars?1150:1950);i++){
    const cx=rnd()*w,cy=Math.acos(1-2*rnd())/radians
    const k=Math.sin(radians*cy)
    const size=mars?(i<65?17:6.5):(i<160?13:4.5)
    const r=1.1+Math.pow(rnd(),5)*size,radius=r*1.55
    const depth=(mars?.24:.28)*clamp(.21+r/8)
    const reach=Math.sin(radius*radians*.5)**2
    const unit=1/Math.sin(.5*r*radians)
    for(let y=Math.max(0,Math.floor(cy-radius));y<=Math.min(h-1,cy+radius);y++){
      const dy=Math.sin(.5*(y+.5-cy)*radians)**2
      if(dy>reach)continue
      const stretch=k*Math.sin((y+.5)*radians)
      const span=2*Math.asin(Math.sqrt(Math.min(1,(reach-dy)/stretch)))/radians
      const start=Math.ceil(cx-span-.5)
      const end=Math.min(start+w,Math.ceil(cx+span-.5))
      for(let x=start;x<end;x++){
        const dx=Math.sin((x+.5-cx)*.5*radians)
        const d=Math.sqrt(dy+stretch*dx*dx)*unit
        const pixel=y*w+(x+w)%w
        const wall=clamp(1-Math.abs(d-.946)*4.46)
        height[pixel]+=depth*(.62*wall-.88*clamp((.95-d)*3)+.32*clamp(1-d*5))
        rays[pixel]+=.71*wall*depth
      }
    }
  }
  // Bright ejecta at Tycho, Copernicus and Aristarchus.
  if(plains)for(const [lon,lat,size] of [[-11,-43,6.5],[-20,10,5.9],[-47,24,3.3]]){
    const x=.5+lon/360,y=.5+lat/180,tycho=lat<0
    for(let j=-124;j<=124;j++)for(let i=-124;i<=124;i++){
      const dx=i*Math.cos((y-.5)*PI),d=Math.hypot(dx,j)/size
      const a=Math.atan2(j,dx),n=Math.floor(y*h+j)*w+Math.floor(x*w+i)
      const s=clamp(1-Math.abs(d-.927)*5.1)
      const ejecta=fb(i*.084,j*.079)
      const arm=Math.sin(14*a+ejecta*.48)+.31*Math.sin(37*a+1.78)
      const raysOut=Math.pow(Math.abs(arm)/1.31,5)*clamp(.27+1.1*ejecta+.28*Math.cos(a*7.))
      rays[n]+=s*.56+clamp(1-d*(tycho?.057:.068))*(.24/(1+d*.28)+raysOut*(tycho?2.1:.78))*clamp(d)
      height[n]+=.22*s-.24*clamp(2.-2*d)+.12*clamp(1-d*3)
    }
  }
  const mountains=[[-.68,.31,.234],[-.42,.09,.126],[-.48,-.058,.122],[-.546,-.204,.142]]
  const swirls=[[.437,.62,1],[.188,.454,-1],[.98,.687,1],[.61,.34,-1],[.819,.63,1],[.346,.272,-1]]
  const sinU=Float32Array.from({length:w},(_,i)=>Math.sin(tau*((i+.5)/w-.5)))
  const cosU=Float32Array.from({length:w},(_,i)=>Math.cos(tau*((i+.5)/w-.5)))
  for(let j=0;j<h;j++){
    const v=(j+.5)/h,lat=(v-.5)*PI,cos=Math.cos(lat),sy=Math.sin(lat)
    const row=swirls.filter(s=>Math.abs(v-s[1])<.179)
    for(let i=0;i<w;i++){
      const u=(i+.5)/w,l=tau*(u-.5),sx=sinU[i]*cos,sz=cosU[i]*cos
      const x=8.7*sx+1.21*sz,y=10.32*sy-1.43*sz,index=j*w+i
      const n=fb(x,y),fine=fb(6.1*y-2.2*x,7.5*x+2.1*sz)
      const dust=noise(x*32,y*27),polar=Math.abs(lat)+.098*n+.076*fine
      let r,g,b
      if(earth){
        const wx=i+(n+fine*.74)*10.9,wy=j+(fb(2.3*y,1.8*x)+fine*.5)*9.1
        const ax=(Math.floor(wx)+w)%w,ay=Math.max(4,Math.min(h-5,Math.floor(wy)))
        const f=ay*w+ax
        const land=coast[4*f+3]/255
        const shelf=(coast[4*(f+3)+3]+coast[4*(f-3)+3]+coast[4*(f+3*w)+3]+coast[4*(f-3*w)+3])/1020
        const depth=clamp(.33+.48*n+.193*fine)
        const dry=clamp(1.51-Math.abs(Math.abs(lat)-.383)*5.7+.77*n+.48*fine-((u<.533&&u>.314&&lat>.21)?1.3:0))
        const alpine=clamp((Math.abs(fine)+.43*n-.393)*3.4)
        const ice=clamp((polar-(lat<0?1.185:1.117))*11+(alpine-.94)*.47)
        const temperate=n*39+fine*30+dust*13
        r=blend(7+19*depth+34*shelf,blend(57,227,dry)+temperate,land)
        g=blend(44+78*depth+103*shelf,blend(126,184,dry)+temperate,land)
        b=blend(93+82*depth+82*shelf,blend(70,105,dry)+temperate*.6,land)
        const snow=clamp(ice+alpine*.44*land)
        r=blend(r,232,snow);g=blend(g,246,snow);b=blend(b,255,snow)
        height[index]=land*(.19+.21*n+.33*alpine+.13*fine)+ice*.14
        // Use both horizontal axes to avoid stretching storm systems
        // into streaks near the polar regions.
        let a=l,bx=lat
        for(let k=0;k<row.length;k++){
          const vortex=row[k],du=(u-vortex[0]-Math.round(u-vortex[0]))*cos,dv=(v-vortex[1])*.5,d2=du*du+dv*dv
          if(d2>.008)continue
          const t=vortex[2]*4.7*(1-d2/.008)**4
          a+=5.8*(du*Math.cos(t)-dv*Math.sin(t)-du)/Math.max(.32,cos)
          bx+=4.9*(du*Math.sin(t)+dv*Math.cos(t)-dv)
        }
        const ax0=Math.sin(a)*cos,az0=Math.cos(a)*cos
        const warp=fb(ax0*4.2+az0*1.68,7.1*bx)+.091*fine
        const humidity=.71*fb(14.3*ax0+warp,22.2*bx+warp*1.81)+
          .47*fb(21.5*az0+warp,32.4*bx+warp*2.)
        cloud[index]=Math.round(237*clamp((humidity+warp*.218+dust*.081-.131)*2.49))
      }else if(mars){
        const basin=clamp(.53+n*.76+fine*.23)
        // Branched fault trough, with terraced cliffs and a darker floor.
        const cut=lat+.154+.064*sx+.087*n+.024*fine+.005*dust
        const fork=clamp(1.8-Math.abs(l+.24)*3)
        const breadth=clamp(.49+.32*Math.cos(8*l)+.26*fine)
        const gorge=Math.min(Math.abs(cut),Math.abs(cut-.105*fork-.011*dust)*1.4)
        const chasm=clamp(1.36-gorge/(.022+.054*breadth))*clamp((.74-Math.abs(l-.07))*5)
        const scarp=clamp(1-Math.abs(chasm-.29)*3)
        const cap=clamp((polar-1.27+n*.135)*11)
        // Shield volcanoes and collapsed calderas on the western plateau.
        let shield=0,pit=0
        if(l<-.14&&l>-1.27&&lat>-.49&&lat<.84){
          for(const [x0,y0,r0] of mountains){
            const q=Math.hypot((l-x0)*cos,lat-y0)/r0
            shield+=clamp(1-q+.13*fine)**1.63
            pit+=clamp(1.47-q*9)
          }
        }
        const ferric=clamp(.31+.7*fb(x*.71-1.04,y*.68+.38)+.21*fine)
        const rock=height[index]*72+rays[index]*29+fine*16+n*12+dust*6+shield*48-pit*48+scarp*18
        r=blend(162+basin*66+rock-76*chasm-51*ferric,239,cap)
        g=blend(69+basin*64+rock-56*chasm-37*ferric,219,cap)
        b=blend(36+basin*53+rock*.79-34*chasm-21*ferric,211,cap)
        height[index]+=n*.36+fine*.17-chasm*.69+scarp*.12+cap*.16+shield*.93-pit*.42
      }else{
        const warp=fb(y*1.41-1.7,x*1.13+.8)
        const ix=Math.round(i+n*23+fine*11+dust*4)
        const iy=Math.round(j+warp*19+fine*8+dust*3)
        const plain=plains[iy*w+ix]||0
        const sea=clamp((plain-.35+n*.34+fine*.19+dust*.13)*2.46)
        const highland=1-sea
        const albedo=187-52*sea+n*21+fine*22+warp*14+dust*17+height[index]*23+Math.min(63,rays[index]*84)
        r=albedo+highland*5;g=albedo+highland*3;b=albedo+sea*3
        height[index]+=.14*highland+n*.12+fine*.116
      }
      color[index*4]=255*clamp(r/255);color[index*4+1]=255*clamp(g/255);color[index*4+2]=255*clamp(b/255)
      color[index*4+3]=255*clamp(.42+height[index]*.64)
    }
  }
  function texture(data,format){
    const tex=new T.DataTexture(data,w,h,format)
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true
    return tex
  }
  const entry={surface:texture(color,T.RGBAFormat),weather:earth?texture(cloud,T.RedFormat):null,w,h,height}
  maps.set(body,entry)
  return entry
}

const vertexShader=`
varying vec2 st;
varying vec3 point,radial;
void main(){
  st=uv;
  vec4 p=modelViewMatrix*vec4(position,1.);
  point=p.xyz;
  radial=normalize(normalMatrix*position);
  gl_Position=projectionMatrix*p;
}`
const fragmentShader=`
varying vec2 st;
varying vec3 point,radial;
uniform sampler2D atlas;
uniform vec3 haze;
uniform float glow,relief;
void main(){
  vec4 sampleAt=texture2D(atlas,st);
  vec3 color=pow(sampleAt.rgb,vec3(2.2));
  vec3 n=normalize(radial);
  vec3 v=normalize(-point);
  #ifdef OCEAN
    vec3 l=normalize(mat3(viewMatrix)*vec3(.73,.56,.56));
  #elif defined(LUNAR)
    vec3 l=normalize(mat3(viewMatrix)*vec3(-.56,.295,.96));
  #else
    vec3 l=normalize(mat3(viewMatrix)*vec3(-.875,.62,.45));
  #endif
  float mu=clamp(dot(n,v),0.,1.);
  float incidence=dot(n,l);
  vec3 dx=dFdx(point),dy=dFdy(point);
  vec3 facet=normalize(cross(dx,dy));
  float h=relief*sampleAt.a;
  vec3 bump=dFdx(h)*normalize(dx)+dFdy(h)*normalize(dy);
  vec3 detail=normalize(mix(n,facet,.42)-clamp(bump,vec3(-.18),vec3(.18)));
  #ifndef OCEAN
    // Sample slope in surface space so a crater keeps its rim light
    // as its apparent size grows from one pixel to the entire screen.
    vec2 du=vec2(1./1280.,0.);
    float east=texture2D(atlas,st+du).a-texture2D(atlas,st-du).a;
    float north=texture2D(atlas,st+du.yx*2.).a-texture2D(atlas,st-du.yx*2.).a;
    vec2 sdx=dFdx(st),sdy=dFdy(st);
    vec3 t=normalize(dx*sdy.y-dy*sdx.y);
    vec3 b=normalize(dy*sdx.x-dx*sdy.x);
    detail=normalize(mix(n,facet,.23)-(east*t+north*b)*1.94);
  #endif
  float day=smoothstep(-.31,.32,incidence);
  float fresnel=pow(1.-mu,3.);
  float bright=max(0.,dot(detail,l));
  vec3 sun=vec3(1.16,1.07,.983);
  vec3 lit=color*(sun*bright+mix(vec3(.068,.102,.18),vec3(.33,.363,.386),day));
  #ifdef LUNAR
    // Regolith is brightest when the sun is behind the viewer. Keep
    // cool earthshine on the crescent facing away from the light.
    lit=color*(vec3(.97,.95,.846)*bright+vec3(.26,.312,.414)*(.47+.53*day));
  #endif
  #ifdef OCEAN
    float sea=smoothstep(.057,.19,sampleAt.b-sampleAt.r);
    lit+=sea*vec3(.69,.89,1.)*pow(max(0.,dot(normalize(l+v),n)),57.)*.44;
  #endif
  lit+=haze*(fresnel*.96+.066)*glow*(.36+.76*day);
  #ifdef LAUNCH
    // The optical path is longest at grazing angles, even from space.
    float air=exp(-.135/max(.057,mu));
    lit=mix(vec3(.18,.46,.84),lit,air);
    lit=mix(lit,vec3(.231,.684,1.47),exp(-mu*7.6));
  #endif
  gl_FragColor=vec4(lit,1.);
  #include <colorspace_fragment>
}`
const cloudShader=`
varying vec2 st;
varying vec3 point,radial;
uniform sampler2D atlas;
uniform float opacity;
void main(){
  vec3 l=normalize(mat3(viewMatrix)*vec3(.73,.56,.56));
  float d=dot(normalize(radial),l);
  float view=abs(dot(normalize(radial),normalize(point)));
  float day=smoothstep(-.28,.41,d);
  float alpha=texture2D(atlas,st).r;
  float lower=texture2D(atlas,st-vec2(.001,.0018)).r;
  float detail=texture2D(atlas,st*vec2(9.,6.)).r;
  float edge=clamp((alpha-lower)*.56,-.23,.31);
  alpha=clamp(alpha*(.93+.58*detail)+detail*.078,0.,1.);
  vec3 lit=mix(vec3(.109,.15,.264),vec3(.99,1.01,1.045),day);
  lit*=.81+edge+detail*.21;
  gl_FragColor=vec4(lit,alpha*opacity*smoothstep(.016,.27,view));
  #include <colorspace_fragment>
}`
const haloShader=`
varying vec3 point,radial;
uniform vec3 haze;
uniform float glow;
void main(){
  vec3 l=normalize(mat3(viewMatrix)*vec3(.73,.56,.56));
  vec3 n=normalize(radial);
  float mu=abs(dot(n,normalize(point)));
  float band=pow(clamp(mu/.338,0.,1.),5.);
  float d=.51+.39*dot(l,n);
  gl_FragColor=vec4(haze,glow*band*d);
}`

export function preloadPlanet(body){makeMaps(body)}

export function planet(parent,body,landingSite=false){
  const earth=body==='earth',mars=body==='mars'
  const group=new T.Group()
  group.name=body+' globe'
  group.userData.earth=earth
  parent.add(group)
  const {surface,weather,w,h,height}=makeMaps(body)
  const radiusVariation=earth?.008:mars?.012:.013
  const geometry=new T.SphereGeometry(1,160,96).rotateY(-PI/2)
  const launch=earth&&landingSite
  // Fix the east coast underneath Pine Ridge. Rotate the atlas geometry
  // before carving the landing patch so that the cap stays under the pad.
  if(launch)geometry.rotateY(.89).rotateX(-PI/2+.51).rotateY(1.25)
  if(!earth&&landingSite){
    // Orient the detailed hemisphere toward the incoming craft before
    // carving out the +Z tangent patch for the outpost.
    const attitude=new T.Quaternion().setFromEuler(new T.Euler(-PI/2,1.36,0,'YXZ'))
    const approach=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),2.12-PI/2)
    // Present the near side nearly north-up at the final transfer gate.
    if(!mars)approach.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.13))
    geometry.applyQuaternion(attitude.invert().multiply(approach))
  }
  const {position,uv}=geometry.attributes
  const vertex=new T.Vector3()
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const x=Math.floor(w*(u+1))%w,y=Math.min(h-1,Math.floor(h*v))
    const rise=height[y*w+x]*radiusVariation*Math.min(1,v*100,(1-v)*100)
    vertex.fromBufferAttribute(position,i)
    // The detailed tangent patch takes over relief near the landing site.
    // Keep the crust under the launch deck and its surrounding terrain.
    const patch=launch?T.MathUtils.smoothstep(vertex.y,.88,.944):landingSite?T.MathUtils.smoothstep(vertex.z,.75,.81):0
    vertex.multiplyScalar(1+rise*(1-patch)-.003*patch)
    position.setXYZ(i,vertex.x,vertex.y,vertex.z)
  }
  const haze=new T.Color(earth?0x4fcaff:mars?0xff8d54:0xa0c0e7)
  const glow=earth?(launch?1:.784):mars?.403:.029
  const crust=new T.Mesh(geometry,new T.ShaderMaterial({
    vertexShader,fragmentShader,defines:launch?{OCEAN:1,LAUNCH:1}:earth?{OCEAN:1}:mars?{}:{LUNAR:1},
    uniforms:{atlas:{value:surface},haze:{value:haze},glow:{value:glow},relief:{value:earth?.68:1.14}}
  }))
  crust.name=body+' surface'
  group.add(crust)
  // The flight view traces its weather and scattering on this sphere.
  if(launch)return group
  const shell=new T.SphereGeometry(1,96,56).rotateY(-PI/2)
  if(earth||mars){
    const air=new T.Mesh(shell,new T.ShaderMaterial({
      vertexShader,fragmentShader:haloShader,
      side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{glow:{value:glow},haze:{value:haze}}
    }))
    air.name='Outer glow'
    air.scale.setScalar(1.064)
    group.add(air)
  }
  if(weather){
    const clouds=new T.Mesh(shell,new T.ShaderMaterial({
      vertexShader,fragmentShader:cloudShader,transparent:true,depthWrite:false,
      uniforms:{atlas:{value:weather},opacity:{value:.86}}
    }))
    clouds.scale.setScalar(1.013)
    clouds.name='Atmospheric currents'
    group.add(clouds)
    group.userData.animate=t=>{clouds.rotation.y=t*.0057}
  }else group.userData.animate=()=>{}
  return group
}
