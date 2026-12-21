import * as T from 'three'

// Mineral bands, fractured rims and fines on the floor of the landing basin.
// Keep the whole basin in one draw call, including the scree fans.
export function basin(parent,mars){
  let seed=mars?3086:9016
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const {smoothstep,lerp}=T.MathUtils
  const tau=Math.PI*2
  const [dust,shadow,ochre,face,sun,shale,ash]=(
    mars?[0xe18d55,0x763626,0xba5631,0x994829,0xf7b37b,0x8c3f31,0xc87442]:
         [0xb5b4b7,0x4a4c59,0x888593,0x656472,0xe6dfd2,0x595f76,0x9399a3]
  ).map(n=>new T.Color(n))
  const pos=[],rgb=[],idx=[],mix=new T.Color()
  function vertex(x,y,z,tint,gain=1){
    pos.push(x,y,z)
    rgb.push(tint.r*gain,tint.g*gain,tint.b*gain)
    return pos.length/3-1
  }
  // Each loop is counterclockwise viewed from above. Keep the wall seams
  // on the same rays from bottom to top for the sedimentary layers.
  function connect(lower,upper,n){
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      idx.push(lower+i,lower+j,upper+i,lower+j,upper+j,upper+i)
    }
  }
  function lid(ring,n,centre){
    for(let i=0;i<n;i++)idx.push(ring+i,ring+(i+1)%n,centre)
  }
  function stone(x,y,z,r,exposure=1){
    const n=r>2?10:5,angle=rnd()*tau,stretch=.47+.55*rnd()
    const height=r*(.33+.77*rnd())*(r>2?.59:1)
    const col=[face,shale,ochre,ash,dust][Math.floor(rnd()*5)]
    const base=pos.length/3
    const dx=r*.26*(rnd()-.5),dz=r*.26*(rnd()-.5)
    const large=r>2
    for(let pass=0;pass<(large?3:2);pass++)for(let i=0;i<n;i++){
      const a=angle-i*tau/n
      const d=r*(pass?(large&&pass===1?.667+.261*rnd():.294+.327*rnd()):1+rnd()*.21)
      vertex(x+d*Math.cos(a)+pass*dx,y+(pass?height*(large&&pass===1?.21+.175*rnd():.51+.41*rnd()):-.31*r),
        z+d*Math.sin(a)*stretch+pass*dz,col,(pass?.82+rnd()*.26:.62)*exposure)
    }
    connect(base,base+n,n)
    if(large)connect(base+n,base+n*2,n)
    lid(base+n*(large?2:1),n,vertex(x+dx,y+height,z+dz,large?ash:col,exposure))
  }
  // Low relief so contact points inside the built district remain level.
  function regolith(){
    const n=99
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
      const u=i*2/n-1,v=j*2/n-1
      const x=67*u*Math.sqrt(1-v*v*.5)+(i*j===0||i===n||j===n?0:(rnd()-.5)*.58)
      const z=67*v*Math.sqrt(1-u*u*.5)+(i*j===0||i===n||j===n?0:(rnd()-.5)*.58)
      const a=Math.sin(x*.31+Math.cos(z*.4)+z*.15)*Math.cos(z*.23-x*.18)
      const b=Math.sin(x*2.4+Math.sin(z*.34)*4+z*.91)
      const mask=smoothstep(Math.hypot(x,z),22,34)*(1-smoothstep(Math.hypot(x,z),58,66))
      const h=(.003+.006*a+.003*b+.004*rnd())*mask
      mix.copy(dust).lerp(ash,.24+.21*a+.047*b+.106*rnd())
      const p=vertex(x,-.028+h,z,mix,.92+.128*rnd())
      if(i&&j)idx.push(p,p-1,p-n-1,p-1,p-n-2,p-n-1)
    }
  }
  // Smooth the crater rims into the exposed flats. Small satellite impacts
  // and fans of pale ejecta break up the shadowed bowls on the Moon.
  function crater(x,z,r){
    const n=17
    const edge=Array.from({length:n},()=>.886+.228*rnd())
    const width=.79+.2*rnd(),h=.079+rnd()*.096
    let last
    for(const [size,level,color] of [[1.2,-.15,dust],[.86,h*.5,ash],[.71,h,sun],[.62,h*.79,ochre],[.47,.019,face],[.34,.008,shale]]){
      const start=pos.length/3
      for(let i=0;i<n;i++){
        const d=r*edge[i]*size
        vertex(x+d*Math.cos(i*tau/n),r*level*edge[i]-.016,z-d*width*Math.sin(i*tau/n),color,.77+.28*rnd())
      }
      if(last!==undefined)connect(last,start,n)
      last=start
    }
    lid(last,n,vertex(x,-.013,z,shadow))
    if(r>5){
      stone(x-.044*r,0,z,.134*r)
      stone(x+.079*r,0,z-.053*r,.087*r)
      stone(x+.06*r,0,z+.07*r,.058*r)
    }
    for(let j=0;j<9;j++){
      const a=rnd()*tau,d=(.99+rnd()*.58)*r
      stone(x+d*Math.cos(a),-.008,z+d*Math.sin(a),r*(.016+rnd()**3*.089))
    }
  }
  const strata=mars?[
    [-.08,1.15,shadow],[.13,1.07,face],[.21,1.025,ash],[.33,1.012,ochre],
    [.345,.987,shadow],[.48,.983,ochre],[.506,.993,sun],[.58,.982,ash],
    [.616,.941,shale],[.8,.94,face],[.89,.945,ochre],[.971,.944,ash],[1,.92,dust]
  ]:[
    [-.1,1.18,shadow],[.18,1.04,shale],[.47,.978,face],[.79,.949,ash],
    [.935,.957,ochre],[1,.90,dust]
  ]
  function mesa(x,z,w,d,h,platform=false){
    const n=platform?40:18
    const cap=platform?5.3:2.19
    const taper=platform?0:.09+.37*rnd()
    const ring=[]
    for(let i=0;i<n;i++){
      const a=-i*tau/n,co=Math.cos(a),si=Math.sin(a)
      const m=(Math.abs(co)**cap+Math.abs(si)**cap)**(-1/cap)
      const k=m*(platform?.975+.059*rnd():.82+.279*rnd())
      ring.push([co*w*k,si*d*k,(rnd()-.5)*(platform?.056:.17),.76+.23*rnd()])
    }
    let last
    for(const [level,sz,color] of strata){
      const start=pos.length/3
      for(const [px,pz,yNoise,gain] of ring){
        const bevel=level*(1-level)*4
        const rr=sz-taper*level*level+(.4-rnd())*(mars?.024:.097)*bevel
        const rise=platform?bevel*yNoise:yNoise*(.48+level)+Math.sin(px+d)*.013
        vertex(x+px*rr,h*(level+rise)+(platform?.026:-.04),z+pz*rr,color,gain)
      }
      if(last!==undefined)connect(last,start,n)
      last=start
    }
    lid(last,n,vertex(x,h+(platform?.026:0),z,dust))
    if(!platform){
      for(let i=0;i<9;i++){
        const a=rnd()*tau,k=.38*rnd()
        stone(x+Math.cos(a)*w*k,h*.973,z+Math.sin(a)*d*k,.079+.47*rnd()**2)
      }
    }
    const count=Math.floor((w+d)*(platform?1.49:.51))
    for(let i=0;i<count;i++){
      const [px,pz]=ring[Math.floor(rnd()*n)]
      const k=1.12+rnd()*.071
      const sx=x+px*k,sz=z+pz*k
      if(Math.abs(sx)<5.6&&Math.abs(sz)<8.6)continue
      if(Math.abs(Math.abs(sz)-6.4)<.89||Math.abs(Math.abs(sx)-6.48)<.8)continue
      const size=h*(.026+.15*rnd()**3)
      for(let j=0;j<4;j++)stone(sx+(rnd()-.5)*size*4,0,sz+(rnd()-.5)*size*4,size/(1+j*.8))
    }
  }
  regolith()
  mesa(0,-14.14,17.71,4.92,2.519,true)
  mesa(-13.89,-2.972,5.036,4.891,1.233,true)
  mesa(11.68,-1.21,5.05,6.07,1.468,true)
  mesa(-6.567,-6.449,2.17,2.105,1.702,true)
  // Asymmetric silhouette. A notch at the centre keeps the descent axis open.
  if(mars){
    for(const shape of [[-27,-26,8,6,8.1],[-17,-27,6,6,9.4],[-11,-25,3.71,4,6.51],[-5,-28,4,5,4.27],
      [7,-29,7,6,5.1],[15,-25,5,5,7.97],[23,-25,6,5,5.4],[-21,16,4,6,4.12],[26,13,6,5,5.36],
      [23,-21,1.67,1.81,8.95],[-13,-21,1.09,1.89,5.27],[-18,-19,1.71,1.56,4.13]])mesa(...shape)
  }else{
    for(const [x,z,r] of [[-17,13,4.93],[16,16,3.07],[5,23,8.91],[-9,18,1.847],[-7,14,1.183],[23,-17,4.28],[-14,-24,6.42],[-1,-28,8.72],[12,-23,4.52]])crater(x,z,r)
  }
  for(let j=0;j<31;j++){
    const a=j*tau/31,r=38+rnd()*12
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    if(mars){
      const corridor=1-smoothstep(z,12,33)
      mesa(x,z,4+rnd()*6,4+rnd()*5,(2+3*corridor)+rnd()**2*(3+7*corridor))
      if(corridor>.6)mesa(x+5,z+2,2+rnd(),1.7+rnd()*3,3+rnd()*3)
    }
    else{
      const r=4+7*rnd()
      stone(x,0,z,r)
      for(let i=0;i<5;i++){
        const f=.67+rnd()*.225
        stone(x*f+5*rnd()-2.5,0,z*f+4*rnd(),r*(.12+.24*rnd()))
      }
    }
  }
  for(let j=0;j<(mars?29:92);j++){
    const x=rnd()*86-43,z=rnd()*74-37
    if(Math.abs(z)<21&&Math.abs(x)<24)continue
    crater(x,z,.413+rnd()**2*2.44)
  }
  for(let j=0;j<178;j++){
    const x=rnd()*71-36,z=rnd()*59-29
    if(Math.abs(x)<21.5&&Math.abs(z)<12)continue
    const size=.06+rnd()**3*.53
    for(let i=0;i<6;i++)stone(x+(rnd()-.5)*4,0,z+(rnd()-.5)*3,size/(1+.7*i))
  }
  for(let i=0;i<85;i++){
    const x=rnd()*28.4-14.2,z=rnd()> .5?5.163:-5.234
    if(Math.abs(x)<4.3||Math.abs(x)>6.56&&z<0||Math.abs(x)>8&&x<0)continue
    for(let j=0;j<4;j++){
      const xx=x+rnd()*.21,zz=z+rnd()*.21
      if(Math.abs(Math.abs(xx)-6.489-.206*zz)<1.01)continue
      stone(xx,-.012,zz,.022+rnd()**2*.119)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  const ground=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.97}))
  ground.name=mars?'Sandstone terraces':'Mare basalt'
  ground.receiveShadow=true
  ground.castShadow=true
  parent.add(ground)
}
