import * as T from 'three'
import {mat} from 'kit'
import {pi,tau,glow} from 'studio'

export const white=0xfff5e4, chalk=0xdce0dc, seam=0x8593a1, steel=0x506078, ink=0x222f46, tyre=0x29313c,
  flame=0xff7923, rust=0xbd5023, ochre=0xffb832, windowBlue=mat(0x195372,{roughness:.31,metalness:.14}),
  mint=glow(0x60ffda,1.02), lamp=glow(0xffd78b,2.1), signal=glow(0xff3813,1.9)
export const sides=[-1,1]
export function facets(c,triangles,m){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(triangles.flat(),3))
  g.computeVertexNormals()
  c.add(g,m)
}
// Join horizontal contours, ordered clockwise as seen from below.
export function band(c,a,b,m,cap=false){
  const tri=[]
  a.forEach((v,i)=>{
    const j=(i+1)%a.length
    tri.push(v,a[j],b[i],b[i],a[j],b[j])

  })
  if(cap){
    // Horizontal roofs may have concave setbacks around the entrance.
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(b.map(([x,y,z])=>new T.Vector2(x,-z)),[]))tri.push(b[i],b[j],b[k])
  }
  facets(c,tri,m)
}
export function slab(c,plan,bottom,top,m,shrink=1){
  band(c,plan.map(([x,z])=>[x,bottom,z]),plan.map(([x,z])=>[x*shrink,top,z*shrink]),m,true)
}
export function octagon(w,d,cut){
  return [[w-cut,d],[w,d-cut],[w,-d+cut],[w-cut,-d],[-w+cut,-d],[-w,-d+cut],[-w,d-cut],[-w+cut,d]]
}
export function drum(c,r,y,h,m,n=8,b=r){
  c.cyl(r,b,h,m,0,y,0,{n,ry:pi/n})
}
export function rail(c,a,b,y,h=.26,mesh=false){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]),count=Math.ceil(d/(mesh?1.15:.58))
  const ctx=c.at(a[0],y,a[1],Math.atan2(a[1]-b[1],b[0]-a[0]))
  for(let j=0;j<=count;j++){
    const x=j*d/count
    ctx.box(.032,h,.032,steel,x,h/2,0,{r:0})
    if(mesh)ctx.box(.085,.11,.09,seam,x,.055,0,{r:0})
  }
  for(const k of (mesh?[.12,.98]:[.46,1]))ctx.box(d,.024,.024,seam,d/2,h*k,0,{r:0})
  if(mesh){
    for(let j=1;j<6;j++)ctx.box(d,.009,.008,steel,d/2,h*j/6,0,{r:0})
    for(let x=.08;x<d;x+=.105)ctx.box(.01,h*.89,.008,steel,x,h*.55,0,{r:0})
  }
}
export function stairs(c,n,w,rise=.109,run=.14){
  const h=n*rise
  for(let i=0;i<n;i++){
    c.box(w,rise+.018,run+.014,steel,0,h-(i+.5)*rise,(i+.5)*run,{r:.008})
    c.box(w,.017,.034,chalk,0,h-i*rise,(i+1)*run,{r:0})
  }
  for(const s of sides){
    const x=s*w/2
    c.rod([x,h-.065,0],[x,0,n*run],.039,seam)
    c.rod([x,h+.2,0],[x,.25,n*run],.016,seam)
    for(const k of [0,.5,1])c.rod([x,(1-k)*h-.03,k*n*run],[x,(1-k)*h+.23,k*n*run],.014,steel)
  }
}
export function chevrons(c,x,y,z,w,d){
  c.box(w,.014,d,tyre,x,y,z,{r:0})
  for(let i=0;i<Math.floor(w/.156);i++)c.box(.076,.012,d*1.02,ochre,x-w/2+.083+i*.156,y+.01,z,{ry:-.5,r:0})
}
export function ring(c,r,w,y,m,n=64){
  c.add(new T.RingGeometry(r-w/2,r+w/2,n),m,0,y,0,{rx:-pi/2})
}
export function bollard(c,x,y,z){
  c.cyl(.048,.075,.26,ink,x,y+.13,z,{n:8})
  c.cyl(.046,.046,.09,lamp,x,y+.285,z,{n:8})
  c.cyl(.053,.055,.02,steel,x,y+.34,z,{n:8})
}
