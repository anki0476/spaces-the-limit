import * as T from 'three'
import {group,live} from 'kit'
import {model} from 'hardware'
import {glow,pi} from 'studio'
import {sides,steel,seam,chalk,white,ink,flame,ochre,lamp,signal,windowBlue,tyre} from 'forms'

// The two wheel banks travel together, then split to clear the engine bells.
// Local +Z runs downhill along the service road. The launcher stays plumb.
const deck=1.025,wheel=.139,track=.782
const graphite=0x192839,orange=0xe85719,aluminium=0xaebbc0
export function height(v){
  const start=2.34,end=11.64,ease=1.6
  // Straight grade with a quadratic transition into each level surface.
  const join=x=>x<=0?0:x<ease?x*x/(2*ease):x-ease/2
  return deck-1.298*(join(v-start)-join(v-end+ease))/(end-start-ease)
}

function roadway(c){
  const start=2.34,stop=14.84,count=54,len=(stop-start)/count
  for(let i=0;i<count;i++){
    const a=start+len*i,b=a+len,v=(a+b)/2,y=(height(a)+height(b))/2
    const slope=Math.atan2(height(a)-height(b),len)
    const length=len/Math.cos(slope)
    const strip=(x,w,top,h,m)=>{
      const mid=top-h/2
      c.box(w,h,length+.001,m,x,y+mid*Math.cos(slope),v+mid*Math.sin(slope),{rx:slope,r:0})
    }
    strip(0,2.32,-.026,.143,steel)
    strip(0,2.29,-.006,.031,i%5===0?0x59606a:0x646873)
    for(const s of sides){
      strip(s*track,.4,-.002,.007,0x515864)
      strip(s*1.038,.033,.001,.007,white)
      strip(s*1.13,.089,.062,.14,i%3===0?ochre:ink)
      if(i%5===1)c.box(.044,.034,.088,lamp,s*1.129,y+.074,v)
    }
    if(i%3!==2)strip(0,.048,.001,.012,ochre)
  }
  for(let i=0;i<6;i++){
    const z=3.96+1.24*i,h=height(z)+.24
    for(const s of sides){
      c.box(.218,h,.312,seam,s*.929,h/2-.32,z,{r:.023})
      c.box(.307,.112,.411,ink,s*.929,height(z)-.2,z)
      if(i<5)c.rod([s, -.22,z],[s,height(z+1.24)-.18,z+1.24],.051,steel)
    }
  }
}

function powerUnit(c){
  // Forward cab, recessed glass, flared roof and a low crash bar.
  c.box(.426,.396,.477,chalk,0,.455,-.961,{r:.038})
  c.box(.443,.202,.425,windowBlue,0,.575,-.997,{r:.033})
  c.box(.472,.061,.484,white,0,.691,-.981,{r:.018})
  c.box(.416,.091,.491,flame,0,.429,-.976,{r:.009})
  c.box(.468,.097,.134,ink,0,.278,-1.194,{r:.015})
  c.box(.203,.094,.027,graphite,0,.397,-1.224)
  for(let i=0;i<3;i++)c.box(.185,.01,.016,seam,0,.363+i*.028,-1.24)
  c.rod([-.16,.481,-1.211],[.053,.521,-1.211],.007,graphite)
  c.box(.21,.027,.061,ink,0,.736,-1.115)
  for(const s of sides){
    c.box(.019,.194,.024,chalk,.184*s,.574,-1.187)
    c.box(.079,.061,.025,lamp,s*.162,.392,-1.221,{r:.015})
    c.box(.058,.029,.03,ochre,s*.163,.335,-1.22)
    c.rod([.198*s,.628,-1.11],[.254*s,.63,-1.18],.01,graphite)
    c.box(.043,.094,.061,ink,s*.254,.606,-1.18)
    c.box(.026,.036,.312,ink,s*.213,.365,-.953)
    c.box(.025,.036,.248,aluminium,s*.223,.297,-.958)
  }
}

function chassis(c){
  c.box(.322,.092,2.102,graphite,0,.235,0)
  c.box(.413,.097,2.074,orange,0,.323,0,{r:.016})
  c.box(.443,.025,2.182,aluminium,0,.372,0)
  c.box(.387,.202,.455,chalk,0,.491,.846,{r:.021})
  c.box(.401,.074,.461,flame,0,.447,.853,{r:.016})
  c.box(.293,.036,.323,steel,0,.601,.824)
  c.box(.438,.101,.071,ink,0,.276,1.058)
  for(const s of sides){
    c.box(.083,.044,.028,signal,s*.144,.438,1.084)
    c.box(.058,.036,.029,lamp,s*.145,.376,1.087)
    for(let i=0;i<6;i++)c.box(.012,.091,.021,steel,.195*s,.524,.7+i*.055)
    for(let i=0;i<9;i++)c.box(.019,.034,.086,i%3===0?ochre:white,.206*s,.324,-.659+i*.191)
  }
  powerUnit(c)
  for(const s of sides){
    c.box(.36,.11,.314,ink,0,.431,.419*s,{r:.013})
    c.cyl(.104,.123,.232,orange,0,.547,.419*s)
    c.cyl(.119,.119,.035,graphite,0,.632,.419*s)
  }
  c.box(.329,.146,.455,steel,0,.453,0,{r:.012})
  for(let j=-2;j<=2;j++)c.box(.352,.025,.042,graphite,0,.47,j*.068)
}

function tyrePair(c){
  c.cyl(wheel,wheel,.338,tyre,0,0,0,{rz:pi/2,n:24})
  for(const s of sides){
    const g=c.at(0,0,0,s*pi/2)
    g.cyl(.091,.091,.015,graphite,0,0,.171,{rx:pi/2})
    g.cyl(.074,.076,.014,aluminium,0,0,.181,{rx:pi/2})
    g.cyl(.047,.052,.031,steel,0,0,.192,{rx:pi/2,n:8})
    g.cyl(.028,.028,.015,orange,0,0,.211,{rx:pi/2,n:8})
    g.box(.024,.049,.008,0xb3ad94,0,.102,.171)
  }
}

function cradle(c){
  c.box(.287,.12,1.47,ink,0,-.145,0,{r:.014})
  c.box(.15,.076,1.435,flame,0,-.092,0,{r:.012})
  for(const s of sides){
    c.box(.205,.179,.243,steel,0,-.249,s*.419,{r:.024})
    c.rod([0,-.302,s*.419],[0,-.165,s*.69],.038,aluminium)
    c.rod([0,-.302,s*.419],[0,-.165,0],.043,steel)
    c.box(.302,.08,.042,ochre,0,-.102,s*.732)
    for(let i=0;i<4;i++)c.box(.015,.05,.117,white,s*.147,-.15,-.567+i*.361)
  }
}

export function transporter(world){
  const rig=group(world,0,0,0,-pi/4)
  rig.name='Pad transporter'
  rig.visible=false
  model(rig,roadway)
  const amber=glow(0xff7814,2)
  const axle=model(rig,tyrePair)
  axle.visible=false
  const shade=new T.MeshBasicMaterial({color:0x07172d,depthWrite:false,transparent:true,opacity:.42})
  const banks=sides.map(side=>{
    const root=group(rig),base=model(root,chassis),shelf=model(root,cradle)
    const tray=model(shelf,c=>{
      c.box(track,.09,1.59,steel,-side*track/2,-.064,0,{r:.018})
      c.box(track,.024,1.55,graphite,-side*track/2,-.012,0)
      for(const s of sides){
        c.box(.758,.093,.024,orange,-side*track/2,-.052,s*.798)
        for(let j=1;j<6;j++)c.box(.065,.082,.012,ochre,-side*j*.129,-.05,s*.812,{rz:-.47*s})
      }
    })
    const rams=sides.map(s=>live(root,new T.CylinderGeometry(.072,.072,1,12),aluminium,0,0,s*.419))
    const wheels=[]
    for(let j=0;j<7;j++){
      const obj=axle.clone();obj.visible=true
      root.add(obj)
      wheels.push(obj)
    }
    for(const z of [-1.12,.937]){
      const beacon=live(base,new T.CylinderGeometry(.043,.049,.068,10),amber,0,z<0?.777:.651,z)
      beacon.castShadow=false
    }
    const contact=live(base,new T.CircleGeometry(1,20),shade,0,.009,0,{rx:-pi/2,sx:.272,sy:1.27})
    contact.castShadow=false
    return {root,base,shelf,tray,rams,wheels,side}
  })

  function move(v,time,split,withdraw,lift){
    const z=v+withdraw,y=height(z)
    const slope=Math.atan2(height(z-.91)-height(z+.91),1.82)
    rig.visible=true
    amber.emissiveIntensity=.35+4.4*Math.pow(.5+.5*Math.sin(15*time),4)
    for(const {root,base,shelf,tray,rams,wheels,side} of banks){
      root.position.set(side*(track+split*.493),y,z)
      base.rotation.x=slope
      shelf.position.y=lift
      tray.scale.x=1-.87*split
      rams.forEach((rod,i)=>{
        const foot=height(z+sides[i]*.419)-y+.6
        rod.scale.y=lift-.24-foot
        rod.position.y=foot+rod.scale.y/2
      })
      for(let i=0;i<wheels.length;i++){
        const offset=(i-3)*.304
        const axle=wheels[i]
        axle.position.set(0,height(z+offset)-y+wheel,offset)
        axle.rotation.x=z/wheel
      }
    }
  }
  return {move,hide:()=>{rig.visible=false}}
}
