import * as T from 'three'

function smooth(a,b,x){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const lerp=(a,b,t)=>a+(b-a)*t

// Continue the surveyed district in its own (u,v) coordinates. The first
// rings follow its four sides, then gradually follow the planet's curvature.
export function earthscape(parent){
  let seed=783452
  function rand(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  const field=Float32Array.from({length:65536},rand)
  const at=(i,j)=>field[(i&255)+256*(j&255)]
  function noise(u,v,s){
    u=u/s+41.7
    v=v/s+61.5
    const x=Math.floor(u),z=Math.floor(v),t=smooth(0,1,u-x)
    return lerp(lerp(at(x,z),at(x+1,z),t),lerp(at(x,z+1),at(x+1,z+1),t),smooth(0,1,v-z))
  }
  const pos=[],rgb=[],idx=[],groves=[]
  function point(x,y,z,c){
    pos.push(x,y,z)
    rgb.push(c.r,c.g,c.b)
    return pos.length/3-1
  }
  const [lawn,grass,heath,forest,slate,granite,snow,sand,reef,river,deep]=
    [0x96b557,0x80ad50,0xb6c16a,0x2b6953,0x515e70,0x878782,0xd0e0ee,
      0xe4ce94,0x51c9bc,0x218da3,0x195984].map(c=>new T.Color(c))
  const tint=new T.Color()
  const steps=64,cols=steps*4
  const distances=[37,39.1,39.91,40,40.53,41.24,42.12]
  for(let i=1;i<=108;i++)distances.push(42.12*(450/42.12)**(i/108))

  // Each canal has dedicated samples across both banks and the channel.
  // Their control lines meander into a tidal inlet and a mountain lake.
  function channel(j,center,width,extent){
    const q=j-32
    if(Math.abs(q)<=3)return center+width*q/3
    const sign=Math.sign(q)
    return lerp(center+width*sign,sign*extent,(Math.abs(q)-3)/29)
  }
  for(let i=0;i<distances.length;i++){
    const d=distances[i],l=Math.max(0,d-40)
    const bend=smooth(0,25,l)
    const round=smooth(44,134,d)
    for(let side=0;side<4;side++){
      const sign=side<2?1:-1
      const axial=side%2===1
      const center=sign===1?
        9.32+bend*(7*Math.sin(l*.109)+.13*l+10*Math.sin(l*.041)):
        5.14+bend*(.39*l+6*Math.sin(l*.112)-9*Math.sin(l*.056))
      const width=1.64+l*.046+bend*(1.25+.87*Math.sin(l*.17)+
        (sign===1?11*smooth(38,71,l)*smooth(141,79,l):l*.068))
      for(let j=0;j<steps;j++){
        const k=side*steps+j
        const jitter=i>6&&j!==0&&i<distances.length-1
        const t=j+(jitter?(rand()-.5)*.52:0)
        let u=axial?channel(sign===1?steps-t:t,center,width,d):sign*d
        let v=axial?sign*d:sign*d*(t/32-1)
        const channelEdge=axial?Math.abs(u-center)-width:999
        const factor=lerp(1,d/Math.hypot(u,v),round)*(jitter?1+.009*(rand()-.5):1)
        u*=factor
        v*=factor
        const x=(u-v)*Math.SQRT1_2,z=(u+v)*Math.SQRT1_2
        const r=Math.hypot(x,z),shelf=smooth(399,450,r)
        const water=-1.33+Math.sqrt(1200*1200-r*r)-1200+
          lerp(r*r/2400,.71,smooth(40,54,d))-shelf*13
        const n=noise(u,v,46),grain=noise(u,v,9),hills=noise(u,v,19)
        const wild=smooth(40,47+6*grain,d)
        const coast=85-u+.24*v+17*Math.sin(v*.067)+30*(n-.5)+14*(grain-.5)
        const islands=Math.max(32-Math.hypot((u-142)*.8,v-24),
          24-Math.hypot(u-61,(v+158)*.65),42-Math.hypot(u-168,v+181))+13*(hills-.5)
        const ocean=Math.max(coast,islands)
        const bank=Math.min(ocean,channelEdge)
        const sea=bank<.01
        const edge=smooth(0,18,bank)
        const shadow=noise(u,v,5)
        // Two folded ranges separated by a broad alpine valley. The snow
        // line follows the local relief rather than the global Y coordinate.
        const axis=u-14*Math.sin(v*.041)+18*(hills-.5)
        const front=smooth(51,0,Math.abs(axis+88))
        const rear=smooth(109,0,Math.abs(axis+209+42*Math.sin(v*.023)))
        const ridge=1-Math.abs(2*noise(u+12*hills,v,37)-1)
        const peaks=(front*25+rear*47+13*smooth(80,180,d))*
          (.14+.64*n+.4*hills)*(.31+.72*ridge+.16*grain)
        const rise=wild*(.2+1.9*grain+3*hills+peaks)*edge*(1-shelf)
        let y=water+rise+smooth(0,1.15,bank)*1.01
        if(sea){
          const inland=smooth(-22,7,ocean)
          tint.copy(deep).lerp(river,.14+.48*n+.36*inland)
          tint.lerp(reef,(.6+.3*grain)*smooth(-12,0,bank))
          tint.multiplyScalar(.91+.17*rand())
          y+=.045*(rand()-.5)
        }else{
          const trees=smooth(.12,.84,hills*.52+n*.28+grain*.2)*smooth(16,4,rise)
          tint.copy(heath).lerp(grass,grain).lerp(forest,trees)
          tint.lerp(sand,.92*smooth(4,.3,bank))
          tint.lerp(slate,smooth(6,16,rise+4*shadow))
          tint.lerp(granite,smooth(12,23,rise)*(.28+.68*grain))
          tint.lerp(snow,smooth(19+7*rear,26+9*rear,rise+grain*8))
          tint.multiplyScalar(.91+.14*shadow)
          tint.lerp(lawn,1-wild)
          if(bank>2&&d>40.7&&d<149&&rise<10&&rand()<.02+.5*trees*shadow)groves.push(pos.length/3)
        }
        // Tuck under the ground plate. Leave both recessed canals clear.
        if(d<40)y=sea||channelEdge<1? -1.56:-.396
        if(d===40&&!sea)y=-.32
        point(x,y,z,tint)
        if(i){
          const a=(i-1)*cols+k,b=(i-1)*cols+(k+1)%cols
          if((k+i)%2)idx.push(a,b,a+cols,a+cols,b,b+cols)
          else idx.push(a,b,b+cols,a,b+cols,a+cols)
        }
      }
    }
  }

  // Faceted firs are rooted at actual terrain vertices. They occupy the
  // same buffer and material as the surrounding valley and fade with it.
  for(const i of groves){
    const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2]
    const h=(.63+rand()*1.39)*(1+Math.hypot(x,z)*.005)
    const w=h*(.18+.123*rand())
    tint.copy(forest).lerp(grass,.35*rand()).multiplyScalar(.53+rand()*.46)
    const start=point(x,y+h,z,tint)
    tint.multiplyScalar(.55)
    for(let j=0;j<5;j++){
      const a=i+j*Math.PI*.4
      point(x+w*Math.cos(a),y-h*.16,z+w*Math.sin(a),tint)
      idx.push(start,start+1+(j+1)%5,start+1+j)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  // Only the outer shoreline has a feathered spatial seam. Its coordinates
  // do not depend on flight height or time.
  const rgba=new Float32Array(4*pos.length/3)
  for(let j=0;j<pos.length/3;j++){
    rgba[4*j]=rgb[j*3];rgba[4*j+1]=rgb[j*3+1];rgba[4*j+2]=rgb[j*3+2]
    rgba[4*j+3]=1-smooth(232,413,Math.hypot(pos[j*3],pos[j*3+2]))
  }
  geometry.setAttribute('color',new T.BufferAttribute(rgba,4))
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,
    flatShading:true,transparent:true,roughness:.92,alphaTest:.001}))
  mesh.name='Pine Ridge watershed'
  parent.add(mesh)
  return mesh
}
