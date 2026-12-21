import * as T from 'three'
import {mat,canvasTexture} from 'kit'
import {pi,tau,random as rnd,pick} from 'studio'
import {slab,octagon,band,rail,white,chalk,steel,seam,ink,windowBlue,flame,lamp,sides,signal} from 'forms'

// A small emissive falloff on the concrete uses the wall slope for orientation.
const wash=new T.MeshBasicMaterial({map:canvasTexture(96,128,(c,w,h)=>{
  const f=c.createRadialGradient(w/2,0,0,w/2,0,h)
  f.addColorStop(0,'rgba(255,216,142,.95)')
  f.addColorStop(.44,'rgba(255,201,123,.34)')
  f.addColorStop(1,'rgba(255,174,82,0)')
  c.translate(w/2,0);c.scale(.366,1);c.translate(-w/2,0)
  c.fillStyle=f;c.fillRect(-w,0,3*w,h)
}),transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
export function nightLights(k){
  wash.opacity=.22+.61*k
  windowBlue.emissive.setHex(0x3cb6d3);windowBlue.emissiveIntensity=.273*k
}
export const base=-.32,wall=0x999e9f,cap=0xd5d4cb,grass=0x96b951,paving=0xc5c2b8,road=0x5e6061
export const grid=(u,v)=>[(u-v)*Math.SQRT1_2,(u+v)*Math.SQRT1_2]
export const flat={r:0}
export function block(g,w,h,d,m,x,y,z){g.box(w,h,d,m,x,y,z,flat)}
export function pad(g,x,z,w,d,y,m=paving,cut=.23,thick=.12){
  const q=g.at(x,0,z)
  slab(q,octagon(w/2,d/2,Math.min(w*.4,d*.4,cut)),y-thick,y,m)
  return q
}
export function streetlight(c,x,z,a=0,y=base){
  const g=c.at(x,y,z,a)
  g.cyl(.018,.029,1.35,steel,0,.66,0,{n:6})
  g.cyl(.052,.067,.19,seam,0,.078,0,{n:6})
  g.rod([0,1.21,0],[0,1.417,.29],.021,steel)
  g.box(.098,.055,.234,cap,0,1.418,.341,{r:.012})
  block(g,.082,.024,.173,lamp,0,1.381,.341)
}
// Vary the skyline with drooping, staggered whorls. Sharing one bough mesh
// per tier keeps the forest instanced even when each crown has its own size.
const boughs=Array.from({length:4},(_,k)=>{
  const xyz=[],n=14
  const edge=i=>{
    const a=i*tau/n,tip=i%2===0
    const r=(.538-.094*k)*(tip?1:.736)*(.95+.07*Math.cos(a*3+k*2.1))
    return [r*Math.cos(a),(tip?-.458:-.333)*(.99-.105*k)+.029*Math.sin(3*a),r*Math.sin(a)]
  }
  for(let j=0;j<n;j++){
    const p=edge(j),q=edge(j+1)
    xyz.push(...p,0,.48-k*.053,0,...q,...q,0,-.26,0,...p)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.computeVertexNormals()
  return geo
})
export function fir(g,x,y,z,r=1,deciduous=false){
  const p=g.at(x,y-.02,z,rnd()*pi,r)
  p.cyl(.049,.09,.88,0x725037,0,.435,0,{n:6})
  if(deciduous){
    p.blob(.435,pick([0x558a38,0x759931,0x6fa744]),0,.998,0,{detail:0,sy:1.25,ry:3*rnd()})
    p.blob(.259,0x8db350,-.148,1.239,.062,{detail:0,ry:2.31,sy:1.12})
    p.blob(.257,0x558a38,.183,1.089,.183,{detail:0,ry:.917})
    return
  }
  const tones=pick([[0x194d39,0x216041,0x307145,0x529041],[0x265b36,0x33763e,0x448640,0x69a43f]])
  for(let i=0;i<4;i++)p.add(boughs[i],tones[i],0,.826+i*.282,0,{ry:i*.64})
}
export function bush(g,x,y,z,s=.27){
  for(let i=0;i<4;i++)g.blob(s*(i?.684:1),pick([0x608735,0x426e39,0x74a533,0x88ad45]),x+(i?.68*s*Math.cos(i*2):0),y+s*(i?.36:.55),z+(i?.68*s*Math.sin(i*2):0),{detail:0,ry:i})
  g.blob(s*.441,0x9fb849,x+s*.488,y+s*1.189,z-s*.14,{detail:0,sy:.989,ry:x+z})
  const a=Math.sin(x*16+z*11)
  if(a>.52)for(let i=0;i<3;i++)g.blob(.032+.025*a,i===2?0xffb832:white,x+s*Math.sin(1.37*i)*.525,y+s*(1.339+.172*i),z+s*Math.cos(1.71*i)*.537,{detail:0})
}
export function bed(g,x,z,w,d,y=base,n=0){
  const p=pad(g,x,z,w,d,y+.156,cap,.31,.2)
  pad(p,0,0,w-.144,d-.144,y+.168,grass,.29)
  const dx=w>d
  for(let i=0;i<n;i++){
    const t=((i+.5)/n-.5)*Math.max(w,d)
    fir(p,dx?t:0,y+.168,dx?0:t,.6+rnd()*.27,i%3===2)
  }
  for(let i=0;i<Math.ceil((w+d)*.8);i++)bush(p,(rnd()-.5)*(w-.43),y+.164,(rnd()-.5)*(d-.4),.114+rnd()*.125)
}
// Each terrace has a battered concrete base, two cap courses and a recessed surface.
export function terrace(g,x,z,plan,y,surface=grass,fences=[],start=base-.08){
  const q=g.at(x,0,z)
  const ring=(h,k)=>plan.map(([u,v])=>[u*k,h,v*k])
  band(q,ring(start,1.047),ring(y-.251,1),wall)
  band(q,ring(y-.251,1),ring(y-.208,1.012),seam)
  band(q,ring(y-.208,1.012),ring(y-.047,1.012),cap)
  band(q,ring(y-.047,1.012),ring(y-.018,.991),chalk,true)
  slab(q,plan.map(pt=>pt.map(v=>v*.952)),y-.033,y,surface)
  for(const i of fences){
    const a=plan[i],b=plan[(i+1)%plan.length],len=Math.hypot(a[0]-b[0],a[1]-b[1])
    rail(q,a,b,y-.018,.227)
    if(y-start<.72)continue
    const p=q.at(a[0],0,a[1],Math.atan2(a[1]-b[1],b[0]-a[0]))
    const n=Math.ceil(len/1.91)
    for(let i=0;i<n;i++){
      const cx=(i+.5)*len/n
      block(p,.194,.071,.157,steel,cx,y-.34,.019)
      block(p,.147,.039,.099,lamp,cx,y-.38,.042)
      const offset=(a[0]*b[1]-a[1]*b[0])/-len
      const rise=y-.251-start
      const pitch=-Math.atan2(.047*offset,rise)
      const lampHeight=Math.min(.916,rise-.126)
      p.add(new T.PlaneGeometry(Math.min(.866,len/n),lampHeight),wash,cx,y-.384-lampHeight*.5*Math.cos(pitch),.008-(.133+lampHeight*.5)*Math.sin(pitch),{rx:pitch})
      if(i){
        const k=i*len/n
        // Follow the actual batter. Straight vertical strips sink into
        // the wall and disappear half way down the terrace.
        p.box(.043,Math.hypot(rise,.047*offset),.032,seam,k,y-.251-rise*.5,.013+.0235*offset,{rx:pitch,r:0})
      }
    }
  }
  return q
}
export function office(c,x,y,z,w,d,h,floors=2,door=false){
  const g=c.at(x,y,z)
  const q=h/floors
  pad(g,0,0,w+.26,d+.26,.098,seam,.13,.167)
  g.box(w,h,d,chalk,0,h*.5,0,{r:.061})
  for(let i=0;i<floors;i++){
    const cy=q*(i+.563)
    if(!door||i>0){
      g.box(w+.033,q*.377,d+.035,windowBlue,0,cy,0,{r:.03})
      for(const s of sides){
        for(let k=-w/2+.147;k<=w/2;k+=.501)block(g,.036,q*.382,.035,steel,k,cy,s*d*.502)
        for(let k=-d/2+.147;k<=d/2;k+=.501)block(g,.035,q*.382,.036,steel,s*w*.502,cy,k)
      }
    }
    block(g,w+.099,.09,d+.099,white,0,q*(i+.85),0)
  }
  block(g,w+.04,.063,d+.04,flame,0,h-q*.273,0)
  block(g,w-.18,.048,d-.18,wall,0,h+.014,0)
  const count=Math.max(1,Math.floor(w/.936))
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*.853
    block(g,.581,.124,.48,seam,x,h+.1,-d*.12)
    block(g,.45,.057,.324,steel,x,h+.18,-d*.12)
    for(let j=-2;j<=2;j++)block(g,.375,.018,.024,cap,x,h+.213,-d*.12+j*.051)
  }
  if(w>1.72&&d>1.404){
    block(g,w*.65,.044,.059,seam,0,h+.058,d*.262)
    for(const s of sides){
      block(g,.176,.313,.238,seam,s*w*.318,h+.176,d*.262)
      block(g,.184,.032,.252,chalk,s*w*.318,h+.327,d*.262)
    }
    g.cyl(.018,.028,.49,steel,-w*.318,h+.538,d*.262,{n:6})
    g.blob(.028,signal,-w*.318,h+.79,d*.262,{detail:0})
  }
  const dw=door?w*.617:Math.min(w*.3,.878),dh=door?h*.712:Math.min(.96,h*.73)
  block(g,dw+.172,dh+.1,.183,steel,0,dh/2,d/2)
  block(g,dw,dh,.102,door?seam:ink,0,dh/2,d/2+.087)
  block(g,dw+.143,.082,.314,flame,0,dh+.067,d/2+.101)
  block(g,dw*.742,.029,.097,lamp,0,dh+.024,d/2+.187)
  for(let i=1;i<(door?8:2);i++)block(g,dw,.025,.015,steel,0,i*dh/(door?8:2),d/2+.144)
}
const cells=mat(0xffffff,{map:canvasTexture(192,96,b=>{
  b.fillStyle='#adbecc';b.fillRect(0,0,192,96)
  for(let a=0;a<8;a++)for(let j=0;j<4;j++){
    b.fillStyle=(a+j)%3?'#2e506f':'#395979';b.fillRect(1+a*24,1+j*24,22,22)
  }
}),roughness:.47})
const pv=new T.BoxGeometry(1.185,.047,.652)
export function solar(g,x,y,z,w,d,s=1){
  const p=g.at(x,y,z,0,s)
  for(let j=0;j<w;j++)for(let k=0;k<d;k++){
    const a=(j-(w-1)/2)*1.339,b=(k-(d-1)/2)*1.115
    block(p,.112,.472,.144,steel,a,.19,b)
    block(p,.41,.052,.39,seam,a,.026,b)
    p.add(pv,cells,a,.451,b,{rx:.57})
  }
}
export function mast(g,x,y,z,h){
  const p=g.at(x,y,z,0,h/3.5)
  block(p,.939,.136,.939,chalk,0,.055,0)
  for(let k=0;k<4;k++){
    const r=p.at(0,0,0,k*pi/2)
    for(let i=0;i<4;i++){
      const w=.351-.073*i,v=w-.073,t=.086+i*.755,m=i%2?0xb84b29:steel
      r.rod([w,t,w],[v,t+.755,v],.033,m)
      r.rod([w,t,w],[-v,t+.755,v],.018,m)
      r.rod([-w,t,w],[v,t+.755,v],.018,m)
      r.rod([w,t,w],[-w,t,w],.024,seam)
    }
  }
  p.cyl(.016,.045,.646,steel,0,3.29,0)
  p.blob(.058,signal,0,3.614,0,{detail:0})
}
export function car(g,x,y,z,angle=0,m=0xe0e6e0){
  const p=g.at(x,y,z,angle)
  block(p,.359,.172,.718,m,0,.164,0)
  block(p,.324,.119,.416,windowBlue,0,.291,-.013)
  block(p,.327,.049,.36,m,0,.35,-.037)
  for(const s of sides){
    block(p,.068,.032,.016,lamp,s*.11,.202,.363)
    for(const a of sides)block(p,.056,.131,.141,ink,s*.169,.066,a*.216)
  }
}
export function parking(c,x,z,w,d,y=base){
  const p=pad(c,x,z,w*.612+.48,d*2.52,y+.043,road,.17)
  for(let j=0;j<d;j++){
    const k=(j-(d-1)/2)*2.52
    for(let i=0;i<=w;i++){
      block(p,.026,.01,.97,white,(i-w/2)*.612,y+.051,k+.34)
      if(i<w&&rnd()<.724)car(p,(i+.5-w/2)*.612,y+.054,k+.354,0,pick([0x42638a,white,steel,ink,0xb3432d,seam,white]))
    }
  }
}
