import * as T from 'three'
import {FontLoader,TextGeometry,alphabet} from 'three'
import {mat,canvasTexture} from 'kit'

export const pi = Math.PI, tau = 2*pi
let seed = 93728
export function reseed(n=93728){seed=n>>>0}
export function random() {
  seed = (1664525*seed+1013904223) >>> 0
  return seed/4294967296
}
export const pick = list => list[Math.floor(random()*list.length)]
export const ink=mat(0x252641), navy=mat(0x173356), mint=mat(0x13bec3), teal=mat(0x05788b)
export const honey=mat(0xffb138), shell=mat(0xffe3b1), cherry=mat(0xf13560), peach=mat(0xff7b4e)
export const claret=mat(0x881e49), bark=mat(0x793b46), snow=mat(0xfff6dc)
export const glow = (col, power=1) => mat(col,{emissive:col,emissiveIntensity:power,roughness:.46})
export const lamp = glow(0xffbd58,3.5), lemon=glow(0xffe692,1.2), neon=glow(0xff2666,2.1), ice=glow(0x2afff2,1.7)
export const leaves = [0x087972,0x26aa60,0x71c742,0xb1df3b,0xffd642].map(c=>mat(c))
const blossoms = [0xff4780,0xff8d79,0xfffacc,0xffbb32,0xfee5ed].map(c=>mat(c))
const font=new FontLoader().parse(alphabet)
export function letters(ctx,text,x,y,z,width,material,size=.6,depth=.085) {
  const g=new TextGeometry(text,{font,size,depth,curveSegments:5,bevelEnabled:true,
    bevelSegments:2,bevelThickness:size*.028,bevelSize:size*.026})
  g.computeBoundingBox()
  g.translate(-.5*(g.boundingBox.max.x+g.boundingBox.min.x),-size*.5,0)
  ctx.add(g,material,x,y,z,{sx:width/(g.boundingBox.max.x-g.boundingBox.min.x)})
}
export function tube(ctx,points,r,m,segments=18) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  ctx.add(new T.TubeGeometry(curve,segments,r,7,false),m)
}
export function star(ctx,x,y,z,r,m,n=4) {
  const shape = new T.Shape()
  for(let i=0;i<n*2;i++) {
    const a=i*pi/n, s=i%2 ? .39:1
    shape[i?'lineTo':'moveTo'](Math.sin(a)*r*s,Math.cos(a)*r*s)
  }
  shape.closePath()
  ctx.add(new T.ExtrudeGeometry(shape,{depth:r*.18,bevelThickness:r*.065,bevelSize:r*.065,bevelSegments:2}),m,x,y,z)
}
export function flower(ctx,x,y,z,r,k=0) {
  const m=blossoms[k%5]
  for(let j=0;j<5;j++) {
    const a=j*tau/5+k
    ctx.blob(r*.48,m,x+Math.sin(a)*r*.59,y+Math.cos(a)*r*.46,z-Math.cos(a)*r*.38,{detail:0})
  }
  ctx.blob(r*.43,k%5===3?cherry:honey,x,y+r*.22,z+r*.26,{detail:1})
}

// Folded, curved leaf blades, each with a centre ridge and a swept tip.
function blade(bend) {
  const pos=[],index=[]
  for(let i=0;i<=6;i++) {
    const t=i/6,w=Math.sin(t*pi)**.65
    for(let j=-1;j<=1;j++) {
      pos.push(j*w*.24, t-bend*t*t-Math.abs(j)*w*.08,t*t*.83)
      const v=i*3+j+1
      if(i!==6 && j!==1) index.push(v,v+3,v+1,v+1,v+3,v+4)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const blades=[blade(.24),blade(.84),blade(1.3)]
const fronds=[0x119764,0x74cb30,0x009878,0xa7dc31,0x43bb49].map(c=>mat(c,{side:T.DoubleSide}))
export function plant(c,x,y,z,size,count=11) {
  for(let i=0;i<count;i++) {
    const s=size*(.63+random()*.47)
    c.at(x,y,z,i*2.4,s).add(blades[i%3],pick(fronds),0,0,0,{sx:.7+random()*.64,rz:random()*.32-.16})
  }
}
export function trailing(c,x,y,z,length,hue=0) {
  const n= Math.ceil(length/.116)
  for(let i=0;i<n;i++) {
    const r=.147*(1-.52*i/n)
    const dx=.067*(i%2?1:-1)+Math.sin(i*.5)*.054
    c.blob(r,leaves[(hue+i%3)%4],x+dx,y-i*.11,z+.03*Math.sin(i),{sx:.84,sy:1.14,sz:.52,rz:dx*5})
    if(i===2 && random()<.54) flower(c,x,y-i*.11,z+.088,.099,hue)
  }
}
export function hedge(c,x,y,z,w,depth=.53,hang=1) {
  for(let i=0;i<w*5;i++) {
    const u=x-w/2+i*.2, r=.21+random()*.18
    c.blob(r,leaves[i%3],u,y+r*.18,z,{sy:.74,sz:depth*1.93})
    if(i%2===0)plant(c,u,y+.06,z,.31+random()*.34,7)
    if(i%3===0 && hang) trailing(c,u,y+.01,z+depth*.6,(.29+random()**2*1.35)*hang,i%4)
    if(random()<.54) flower(c,u,y+.16+random()*.13,z+.21,.075+random()*.09,i)
  }
}
const pinks=[0xc13867,0xed507e,0xff7191,0xffa19b,0xffcbaa].map(c=>mat(c))
export function tree(c,x,y,z,s,pink=false) {
  const t=c.at(x,y,z,random()*.6,s), colors=pink?pinks:leaves
  t.cyl(.115,.208,1.5,bark,0,.73,0,{n:9,rz:.08})
  for(let j=0;j<6;j++) {
    const a=2.4*j, d=j>3?.32:.64, tx=d*Math.sin(a), tz=d*Math.cos(a), ty=1.63+.16*(j%3)+(j>3?.55:0)
    t.rod([-.067,.87,0],[tx,ty,tz],.094,bark)
    t.blob(.71,colors[j%2],tx,ty,tz,{sy:.91})
    for(let i=0;i<22;i++) {
      const b=i*2.4, dy=(i/21)*1.7-.7, radius=Math.sqrt(1-dy*dy)*.61
      const px=tx+Math.cos(b)*radius, py=ty+dy*.6, pz=tz+Math.sin(b)*radius
      const k=Math.min(3,Math.floor(1+dy*1.3+random()*1.3))
      t.blob(.23+random()*.14,colors[k],px,py,pz,{sy:.87})
      for(let m=0;m<3;m++) {
        const angle=m*2.1
        t.blob(.11+random()*.056,colors[Math.min(4,k+m%2)],px+.27*Math.cos(b)+.14*Math.cos(angle),py+.2*dy+.15*Math.sin(angle),pz+.27*Math.sin(b)+.12*Math.sin(angle),{sy:.69,rz:angle,detail:0})
      }
      if(i%4===1) {
        if(pink) flower(t,px+.31*Math.cos(b),py+.28*dy,pz+.31*Math.sin(b),.135,4)
        else t.blob(.14,peach,px+.26*Math.cos(b),py-.1,pz+.26*Math.sin(b))
      }
    }
  }
}
export function plane(c,w,h,m,x,y,z,o={}) {c.add(new T.PlaneGeometry(w,h),m,x,y,z,o)}
export function painted(w,h,paint,power=0,options={}) {
  const tex=canvasTexture(w,h,paint)
  return mat(0xffffff,{map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:power,...options})
}
export function gradient(colors,power=0) {
  return painted(16,256,(g,w,h)=>{
    const gr=g.createLinearGradient(0,0,0,h)
    colors.forEach((col,i)=>gr.addColorStop(i/(colors.length-1),col))
    g.fillStyle=gr;g.fillRect(0,0,w,h)
  },power)
}
