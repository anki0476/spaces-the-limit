import * as T from 'three'

const tau=Math.PI*2
const mix=(a,b,f)=>a+(b-a)*f
function smooth(lo,hi,x){
  const u=Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
  return u*u*(3-2*u)
}
const sphere=r=>Math.sqrt(1200*1200-r*r)-1200

// The terrain and the rocks share one indexed mesh. Its origin and tangent
// plane coincide with the landing pad, so the same patch works at any latitude.
export function hinterland(parent,body){
  const mars=body==='mars'
  let seed=mars?422:750
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const grid=Float32Array.from({length:65536},rand)
  const sample=(i,j)=>grid[(i&255)+((j&255)<<8)]
  function noise(x,z,size){
    x=x/size+125.1
    z=z/size+73.6
    const i=Math.floor(x),j=Math.floor(z),f=smooth(0,1,x-i)
    return mix(mix(sample(i,j),sample(i+1,j),f),mix(sample(i,j+1),sample(i+1,j+1),f),smooth(0,1,z-j))
  }

  const ground=new T.Color(mars?0xe18d55:0xb5b4b7)
  const floor=new T.Color(mars?0x83391f:0x434758)
  const ridge=new T.Color(mars?0xf5ac70:0xdbd9d3)
  const talus=new T.Color(mars?0xc87442:0x9399a3)
  const violet=new T.Color(mars?0x9b483e:0x676e83)
  const tint=new T.Color()
  const points=[],colors=[],indices=[]
  function vertex(x,y,z,c){
    points.push(x,y,z)
    // Feather the outside of the relief into the coarser spherical mesh.
    // Both meshes are fixed in the same world coordinates at every scale.
    const r=Math.hypot(x,z),edge=smooth(426,687,r)
    const light=1-(mars?.38:.21)*edge
    colors.push(c.r*light,c.g*light,c.b*light,1-edge)
    return points.length/3-1
  }

  // An incised valley splits into two channels beyond the colony. Different
  // erosion rates reveal three shelves, with brighter dust on their lips.
  function desert(x,z,macro,grain){
    const bend=x+19*Math.sin(z*.036)+37*Math.sin(z*.013)+10*(grain-.5)
    const edge=Math.min(Math.abs(bend),Math.abs(bend*.78+z*.52+47))
    const s=edge+54*(macro-.48)+6*(grain-.5)
    let h=1+grain*1.9+macro*4
    tint.copy(floor).lerp(ground,.08+.72*grain)
    for(const [start,rise] of [[14,4],[29,8],[62,13]]){
      h+=rise*smooth(start,start+9,s)
      tint.lerp(floor,.8*smooth(start-4,start+3,s))
      tint.lerp(ridge,(.55+grain*.32)*smooth(start+3,start+11,s))
    }
    // Rippled sand tongues in the channel and a cap of broken sandstone.
    const ripple=Math.sin(.538*x+.14*z+2.13*Math.sin(z*.166))
    const run=1-smooth(8,24,s)
    tint.lerp(violet,.21*(1-grain)+.18*(1-macro))
    tint.lerp(ridge,run*.29*Math.max(0,ripple))
    return (h+run*(.39+.31*ripple))*(.36+macro*.91)
  }

  // Larger basins on the horizon and overlapping secondary strikes near
  // the base. A radial profile gives each a shadowed floor and raised lip.
  const impacts=[[-87,50,26],[67,83,33],[-30,145,54],[79,-75,24],
    [-15,-112,31],[-125,-58,56],[142,12,52],[-98,172,29],[3,224,24]]
  if(!mars)for(let j=0;j<51;j++){
    const a=j*2.4,r=94+rand()*521
    impacts.push([r*Math.cos(a),r*Math.sin(a),r*(.066+rand()*.17)])
  }
  function regolith(x,z,macro,grain){
    let h=2+11*macro+3*grain
    tint.copy(talus).lerp(ground,macro*.8+grain*.2)
    for(let k=0;k<impacts.length;k++){
      const impact=impacts[k],dx=x-impact[0],dz=z-impact[1],radius=impact[2]
      const q=(dx*dx+dz*dz)/(radius*radius)
      if(q>3)continue
      const d=Math.sqrt(q)+.12*(grain-.5)
      const bowl=1-smooth(.45,.97,d)
      const wall=smooth(.64,.98,d)*(1-smooth(.98,1.33,d))
      const a=Math.atan2(dx,dz)
      const rays=Math.max(0,Math.cos(a*11+Math.sin(a*8)*2))**6*smooth(1.73,1,d)
      h=mix(h,1.6+grain,bowl)+(.16+.055*grain)*radius*wall+radius*.035*rays
      if(radius>40)h+=radius*.10*smooth(.24,0,d)
      tint.lerp(floor,.81*bowl).lerp(ridge,.65*wall+.31*rays)
    }
    tint.lerp(violet,.27*(1-macro))
    return h
  }

  const relief=mars?desert:regolith
  // Log spacing concentrates triangles along the final approach. The inner
  // lip tucks below the outpost's disk and the outer skirt below the globe.
  const rings=[38,50,59,63,65.7,67,68,69.5]
  for(let i=1;i<=126;i++)rings.push(69.5*(750/69.5)**(i/126))
  const rays=234
  for(let i=0;i<rings.length;i++){
    for(let j=0;j<rays;j++){
      const a=(j+.5*(i%2)+.36*(rand()-.5))*tau/rays
      const r=rings[i]*(i>7&&i<rings.length-1?1+.008*(rand()-.5):1)
      const x=Math.cos(a)*r,z=Math.sin(a)*r
      const macro=noise(x,z,89)*.65+noise(x,z,42)*.35
      const grain=noise(x,z,17)*.56+noise(x,z,7)*.28+rand()*.16
      const height=relief(x,z,macro,grain)
      // Vary the valley edge along the circumference, keeping the slope
      // continuous across the disk even where a distant cliff comes close.
      const setback=16*noise(x/r*70,z/r*70,23)
      const blend=smooth(66+setback,84+setback,r)
      const skirt=smooth(397,706,r)
      const y=mix(-.083,sphere(r)+mix(2+height,-5,skirt),blend)
      const wind=Math.sin(x*.31+Math.cos(z*.4)+z*.15)*Math.cos(z*.23-x*.18)
      const bed=ground.clone().lerp(talus,.291+.16*wind)
      tint.multiplyScalar(.69+.42*grain).lerp(bed,1-blend)
      vertex(x,y,z,tint)
      if(i){
        const u=(i-1)*rays+j,v=(i-1)*rays+(j+1)%rays
        if(i%2)indices.push(u,v,u+rays,u+rays,v,v+rays)
        else indices.push(u,v,v+rays,u,v+rays,u+rays)
      }
    }
  }

  // Irregular, tapering outcrops. Mesa layers are separate color bands
  // sharing the same footprint to keep the cliffs continuous.
  const stones=[floor,talus,ground,ridge]
  const bands=[[0,1.25,0],[.25,1.08,1],[.307,1.023,2],[.322,.971,0],
    [.455,.911,1],[.49,.9,2],[.63,.839,0],[.69,.835,1],[.714,.854,2],
    [.835,.798,1],[.86,.791,0],[.956,.78,1],[1,.731,3]]
  function rock(x,y,z,w,d,h,mesa){
    const n=mesa?19:5,rotation=rand()*tau
    const profile=mesa?bands:[[0,1,0],[1,.42+rand()*.35,1]]
    const outline=[]
    for(let i=0;i<n;i++){
      const a=rotation+i*tau/n,b=.69+rand()*.47
      outline.push([Math.cos(a)*b*w,Math.sin(a)*b*d,rand()-.5])
    }
    // Each buttress has its own erosion profile and offset cap.
    const shade=.66+rand()*.39
    const erosion=mesa?.05+Math.abs(Math.sin(x*.01+z*.061))*.42:0
    for(const [level,scale,color] of profile){
      tint.copy(stones[color]).multiplyScalar(shade)
      const start=points.length/3
      for(let i=0;i<n;i++){
        const [dx,dz,tilt]=outline[i]
        const base=mesa?sphere(Math.hypot(x+dx,z+dz))-1:y-h*1.2
        const drift=mesa?.21*(1-level):.05*level
        const bevel=mesa?.042*Math.sin(i*57+level*12)-erosion*level*level:0
        const position=x+dx*(scale+bevel)+w*drift
        const rise=mix(base,y+h*(1+tilt*(mesa?.109:.36)),level)
        vertex(position,rise,z+dz*(scale+bevel),tint)
        if(level){
          const u=start+i,v=start+(i+1)%n
          indices.push(u-n,u,v-n,v-n,u,v)
        }
      }
    }
    const p=points.length/3-n
    const tip=vertex(x,y+h,z,mesa?ground:talus)
    for(let i=0;i<n;i++)indices.push(tip,p+(i+1)%n,p+i)
  }
  function butte(x,z,w,d,h){
    const top=sphere(Math.hypot(x,z))
    rock(x,top,z,w,d,h,true)
    // Smaller pinnacles break the two ends of each eroded shelf.
    for(const sign of [-1,1]){
      const a=x+sign*w*.76,b=z+sign*d*.38
      rock(a,sphere(Math.hypot(a,b)),b,w*.49,d*.7,h*(.52+.31*rand()),true)
      const u=x+sign*w*1.06,v=z-sign*d*.43
      rock(u,sphere(Math.hypot(u,v)),v,w*.27,d*.37,h*(.27+.49*rand()),true)
    }
  }
  if(mars){
    for(const [x,z,w,d,h] of [[-85,23,18,26,33],[-97,52,9,11,23],
      [84,53,21,21,30],[66,-72,29,13,28],[-36,-104,42,19,36],
      [-85,-94,15,20,24],[115,14,12,15,41],[113,109,26,21,46],
      [-61,118,19,11,27],[-101,137,31,19,33]]){
      butte(x,z,w,d,h)
    }
    for(let i=0;i<19;i++){
      const r=190+rand()*365,a=i*2.4
      butte(r*Math.cos(a),r*Math.sin(a),14+rand()*33,13+rand()*29,29+rand()*41)
    }
  }
  const faces=2*rays*(rings.length-1)
  for(let i=0;i<1580;i++){
    const face=3*Math.floor(rand()*faces)
    const u=indices[face]*3,v=indices[face+1]*3,w=indices[face+2]*3
    const at=k=>(points[u+k]+points[v+k]+points[w+k])/3
    const x=at(0),z=at(2),r=Math.hypot(x,z)
    if(r<69||r>624)continue
    const size=(.23+rand()**3*2.14)*(1+r/250)
    const y=at(1)
    rock(x,y,z,size,size*(.48+rand()*.78),size*(.29+rand()*.74),false)
    // Secondary fragments follow the sampled face plane, not a flat floor.
    if(size>1.3&&r<300){
      const a=rand(),b=(1-a)*rand()
      const point=k=>points[u+k]*a+points[v+k]*b+points[w+k]*(1-a-b)
      rock(point(0),point(1),point(2),size*.447,size*.37,size*.253,false)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,transparent:true,alphaTest:.02,flatShading:true,roughness:.96}))
  mesh.name=body+' approach terrain'
  parent.add(mesh)
  return mesh
}
