import * as T from 'three'
import {mat,canvasTexture,live} from 'kit'
import {pi,tau,random as rnd} from 'studio'
import {white,steel,ink,seam,lamp,rail,stairs,sides,flame} from 'forms'
import {base,pad,wall,paving,cap,streetlight,block} from 'civic'

const roads=[
  [[-10.31,.712],[-7.089,.712]],
  [[-9.14,.712],[-9.1,6.32],[-7.41,8.01],[1.51,8.01],[6.33,3.19],[6.33,-2.14],[4.644,-3.99],[4.644,-7.954]],
  [[6.52,-1.04],[15.32,-1.04],[17.63,-3.35],[17.63,-22.82],[14.81,-25.64],[11.23,-25.64]],
  [[-9.14,.731],[-9.14,-9.36],[-6.84,-11.66],[4.01,-11.66],[6.36,-14.01],[6.36,-19.73],[8.67,-22.04],[27,-22.04],[28.81,-20.23],[28.81,-8.75],[26.7,-6.64],[17.64,-6.64]],
  [[-13.8,1.28],[-13.8,10.84],[-11.01,13.63],[21.41,13.63],[24.68,10.36],[24.68,5.25],[40,5.25]],
  [[-2.53,8],[-2.53,27.85],[-1,29.38],[6.49,29.38]],
  [[-11.75,13.6],[-11.75,27.12],[-9.49,29.38],[-1,29.38]],
  [[-2.53,22],[5.64,22]],[[21.42,13.63],[38.71,13.63]],
  [[17.63,-2.81],[17.63,13.63]],[[17.63,5.25],[24.68,5.25]],
  [[8.7,-22],[8.7,-36.11]], [[1.03,-11.66],[1.03,-28.77]],
  [[-10.12,-9.13],[-10.12,-29.6]]
]
function district(){
  const tex=canvasTexture(4096,4096,(b,w)=>{
    b.scale(w/80,w/80);b.translate(40,40)
    b.fillStyle='#96b557';b.fillRect(-40,-40,80,80)
    // Vary the ground in broad cuts of grass, leaving the borders clear.
    b.fillStyle='#f8e96c15'
    for(let k=-39;k<40;k+=2.73)b.fillRect(-39,k,78,1.365)
    b.fillStyle='#c7c5b9'
    for(const bounds of [[-12,-14,18.91,22.84],[-13,-.47,22,14],[1,-23,16.8,22.8],[10.95,-1.58,7.12,14.63],[7.5,-31,4,10],[-1,-30,5.6,18],[10.85,12.24,6.1,3.5]]){
      b.fillRect(...bounds)
    }
    b.fillStyle='#b6b5ae'
    for(let i=0;i<127;i++){
      const t=-37+i*.636
      for(const [x,z,l,d] of [[-11,-13,17.88,26.74],[11,-3,6.76,16.83]]){
        if(t>=x&&t<x+l)b.fillRect(t,z,.014,d)
        if(t>=z&&t<z+d)b.fillRect(x,t,l,.014)
      }
    }
    b.lineJoin='round';b.lineCap='round'
    function stroke(route,width,m,dash=[]){
      b.beginPath()
      route.forEach(([x,z],i)=>{
        if(!i)b.moveTo(x,z)
        else if(i===route.length-1)b.lineTo(x,z)
        else{
          const next=route[i+1],prev=route[i-1]
          const r=Math.min(1.25,.43*Math.hypot(x-prev[0],z-prev[1]),.43*Math.hypot(x-next[0],z-next[1]))
          const step=(p)=>{const f=r/Math.hypot(p[0]-x,p[1]-z);return [x+(p[0]-x)*f,z+(p[1]-z)*f]}
          b.lineTo(...step(prev));b.quadraticCurveTo(x,z,...step(next))
        }
      })
      b.strokeStyle=m;b.lineWidth=width;b.setLineDash(dash);b.stroke()
    }
    for(const [w,m] of [[2.61,'#afae9e'],[2.56,'#ceccc3'],[1.917,'#918e85'],[1.854,'#e6e3d6'],[1.756,'#636264'],[1.55,'#eee4cc'],[1.49,'#656364']]){
      for(const r of roads)stroke(r,w,m)
    }
    b.lineCap='butt'
    // Edge grit and paired wheel paths leave the middle of each lane clean.
    for(const [width,color] of [[1.69,'#403f4127'],[1.39,'#a7acb221'],[1.08,'#101e3023'],[.882,'#b9c2bd22'],[.444,'#182b3625'],[.251,'#adb3b636']]){
      for(const r of roads)stroke(r,width,color)
    }
    for(const [x,z,a] of [[6.33,-.08,0],[9.104,-1.04,pi/2],[.003,8,pi/2],[-9.14,3.287,0],[-2.53,11.267,0],[3.847,13.63,pi/2],[17.63,3.188,0]]){
      b.save();b.translate(x,z);b.rotate(a)
      for(const k of sides){
        b.rotate(pi);b.fillStyle='#e1dccc'
        b.fillRect(.361,-.233,.069,.373)
        b.beginPath();b.moveTo(.245,-.133);b.lineTo(.396,-.366);b.lineTo(.547,-.133);b.fill()
        b.fillStyle='#555e66';b.fillRect(.92,.603,.129,.251)
        for(let j=0;j<5;j++){
          b.fillStyle='#949da2';b.fillRect(.937,.616+j*.049,.091,.016)
        }
      }
      b.restore()
    }
    for(const r of roads)stroke(r,.041,'#f5eeda',[.295,.298])
    b.setLineDash([])
    for(const [x,z,t] of [[6.33,1.71,0],[12.94,-1.04,pi/2],[-.92,8,pi/2],[-4.06,8,pi/2],[-2.52,9.36,0],[10.39,13.63,pi/2],[6.26,13.63,pi/2],[17.63,-8.02,0],[19,-6.64,pi/2],[3.44,-11.66,pi/2],[17.63,1.01,0],[16.27,5.25,pi/2],[17.63,6.59,0],[-8.9,13.63,pi/2],[-2.53,15.13,0]]){
      b.save();b.translate(x,z);b.rotate(t);b.fillStyle='#646263';b.fillRect(-.72,-.329,1.44,.658)
      b.fillStyle='#eeeadd';for(let i=-4;i<=4;i++)b.fillRect(i*.166-.048,-.235,.096,.475)
      b.restore()
    }
    for(const [x,z,r] of [[-2.53,13.63,1.64],[17.63,13.63,1.53]]){
      for(const [radius,tint] of [[r,'#dbd6c9'],[r-.08,'#655f60'],[.823,'#f4e9d6'],[.76,'#94b458']]){
        b.fillStyle=tint;b.beginPath();b.arc(x,z,radius,0,tau);b.fill()
      }
    }
    for(let i=0;i<7500;i++){
      const x=rnd()*58-26,z=rnd()*59-34
      b.fillStyle=i%2?'#fffadd0c':'#273c3009';b.fillRect(x,z,.053,.042)
    }
  })
  const lawn=mat(0xffffff,{map:tex})
  return lawn
}
const channels=[[9.32,.022,39.8],[5.14,-39.8,-23.34]]
function pavingMesh(c){
  const polygon=new T.Shape()
  function rect(g,x,z,w,d){
    g.moveTo(x,-z);g.lineTo(x+w,-z);g.lineTo(x+w,-z-d);g.lineTo(x,-z-d);g.closePath()
  }
  rect(polygon,-40,-40,80,80)
  for(const [x,z,b] of channels){
    const hole=new T.Path()
    rect(hole,x-1.94,z,3.88,b-z)
    polygon.holes.push(hole)
  }
  const plane=new T.ShapeGeometry(polygon),uv=plane.attributes.uv,p=plane.attributes.position
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/80+.5,p.getY(i)/80+.5)
  c.add(plane,district(),0,base,0,{rx:-pi/2})
}
function canal(c,root,x,a,b){
  const g=c.at(x,base,(a+b)/2),len=b-a
  for(const s of sides){
    block(g,.19,.206,len,wall,s*1.935,-.092,0)
    block(g,.216,.061,len,cap,s*1.922,.012,0)
    g.box(.139,1.37,len,wall,s*1.632,-.596,0,{rz:s*-.438,r:0})
    block(g,.33,.266,len,cap,s*1.256,-1.119,0)
    for(let j=-len/2+.42;j<len/2;j+=1.43)
      g.box(.011,1.19,.018,seam,s*1.551,-.599,j,{rz:-s*.438,r:0})
    const spans=a>0?[[a,12.61],[14.65,b]]:[[a,b]]
    for(const [u,v] of spans)rail(c,[x+s*1.93,u],[x+s*1.93,v],base+.032,.247)
  }
  for(const z of [a,b]){
    block(c,3.844,1.292,.11,ink,x,base-.628,z)
    for(const s of sides)block(c,.37,.033,.046,lamp,x+s*1.174,base-.296,z+(z===a?.076:-.076))
    block(c,3.977,.242,.21,wall,x,base-.11,z)
    rail(c,[x-1.937,z],[x+1.937,z],base,.246)
  }
  if(a>0){
    for(const s of sides){
      const road=c.at(x,base,13.63+s*1.048)
      rail(road,[-2.082,0],[2.082,0],0,.25)
      block(road,4.13,.324,.182,wall,0,-.164,0)
      block(road,4.18,.057,.21,cap,0,.012,0)
    }
    const bridge=c.at(x,base,13.63)
    block(bridge,4.05,.218,2.13,roadColor,0,-.103,0)
    for(const s of sides){
      block(bridge,4,.013,.043,chalkLine,0,.013,.78*s)
      for(let j=-3;j<=3;j++)block(bridge,.27,.012,.041,chalkLine,j*.578,.017,0)
    }
    for(const [s,z] of [[-1,4.51],[1,9.39],[1,19.04]]){
      const st=c.at(x+s*1.897,base-.988,z,-s*pi/2)
      stairs(st,9,.61,.114,.079)
    }
  }
  const geom=new T.PlaneGeometry(3.836,len,14,Math.ceil(4*len)).rotateX(-pi/2)
  const p=geom.attributes.position,sy=[],rgb=[]
  const deep=new T.Color(0x317f99),bright=new T.Color(0x44c7cc)
  for(let i=0;i<p.count;i++){
    sy.push((rnd()-.5)*.039);p.setY(i,sy[i])
    if(i%15!==0&&i%15!==14)p.setX(i,p.getX(i)+rnd()*.109)
    const edge=Math.abs(p.getX(i))
    const c=deep.clone().lerp(bright,.47+.24*Math.sin(.965*p.getZ(i)+.28*edge)+.21*edge+sy[i]*7.6)
    c.multiplyScalar(1-.57*T.MathUtils.smoothstep(edge,.916,1.413))
    rgb.push(c.r,c.g,c.b)
  }
  geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const m=mat(0xffffff,{flatShading:true,vertexColors:true,roughness:.287,metalness:.14})
  const q=new T.Group()
  q.rotation.y=-pi/4;root.add(q)
  const water=live(q,geom,m,x,base-1.012,(a+b)/2)
  water.castShadow=false
  const shine=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),new T.MeshBasicMaterial({
    color:0xd9ffff,transparent:true,opacity:.51,depthWrite:false
  }),Math.floor(len*1.24))
  const stroke=new T.Matrix4()
  water.add(shine)
  return t=>{
    for(let i=0;i<p.count;i++)p.setY(i,sy[i]+.026*Math.sin(p.getZ(i)*3.4-t*1.94+p.getX(i)*1.54))
    p.needsUpdate=true
    for(let i=0;i<shine.count;i++){
      const s=Math.max(0,Math.sin(i*3.91+t*1.08))
      const px=1.109*Math.sin(i*13.942),pz=(i+.86)*len/shine.count-len*.5+.111*Math.sin(t+i)
      stroke.makeScale(.231*s,.01,.027*s).setPosition(px,.045,pz)
      shine.setMatrixAt(i,stroke)
    }
    shine.instanceMatrix.needsUpdate=true
  }
}
const roadColor=0x656364,chalkLine=0xede6d4
export function streets(g,root){
  pavingMesh(g)
  const currents=channels.map(([x,a,b])=>canal(g,root,x,a,b))
  for(const [x,z,angle] of [[5.29,.72,pi/2],[5.29,2.69,pi/2],[7.41,1.19,-pi/2],[12.22,.04,pi],[14.3,-2.17,0],[8.28,-2.15,0],[3.621,-3.077,pi/2],[4.62,6.39,pi],[-1.35,9.03,pi],[-4.07,6.92,0],[-7.95,2.148,pi/2],[-8.01,-2.027,-pi/2],[-5.59,-12.67,0],[-1.54,-12.67,0],[2.84,-12.65,0]])streetlight(g,x,z,angle)
  for(let i=0;i<9;i++){
    streetlight(g,16.52,11.76-i*3.43,pi/2)
    streetlight(g,-9.85+i*2.922,12.53,0)
  }
  return t=>currents.forEach(f=>f(t))
}
