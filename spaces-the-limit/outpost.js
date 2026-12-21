import * as T from 'three'
import {mat,group,live} from 'kit'
import {pi,tau,tube,reseed} from 'studio'
import {basin} from 'basin'
import {white,chalk,seam,steel,ink,flame,ochre,mint,lamp,sides,signal,windowBlue,chevrons,drum,rail,stairs} from 'forms'
import {block,pad,office,solar,mast,streetlight} from 'civic'
import {model} from 'hardware'
import {tower,deck,truck,tank} from 'launch'
import {dish} from 'station'
import {core,fairing,joint,lander} from 'vessels'

const glass=mat(0x56b9b3,{transparent:true,depthWrite:false,opacity:.351,roughness:.18,metalness:.14})
function dome(c,x,y,z,r){
  const g=c.at(x,y,z,0,r)
  drum(g,1.046,.072,.178,seam,16)
  drum(g,1.084,.18,.063,white,16)
  drum(g,1.073,.105,.044,flame,16)
  drum(g,.915,.243,.072,0x33474a,16)
  for(let j=0;j<4;j++){
    const edge=g.at(0,0,0,j*pi/2)
    block(edge,.511,.325,.314,chalk,0,.153,.988)
    block(edge,.349,.234,.082,ink,0,.123,1.123)
    block(edge,.342,.041,.041,mint,0,.254,1.155)
  }
  const shell=new T.IcosahedronGeometry(1,1)
  g.add(shell,glass,0,.197,0,{sy:.874})
  const edges=new T.WireframeGeometry(shell).attributes.position
  const at=i=>[edges.getX(i),.196+edges.getY(i)*.874,edges.getZ(i)]
  for(let i=0;i<edges.count;i+=2)if(edges.getY(i)>=-.01&&edges.getY(i+1)>=-.01)g.rod(at(i),at(i+1),.019,white)
  for(let k=0;k<22;k++){
    const a=k*2.4,d=.719*Math.sqrt(k/22)
    g.blob(.195,k%2?0x76a739:0x579060,d*Math.cos(a),.32,d*Math.sin(a),{detail:0,sy:1.87-d})
  }
}
function habitat(c,x,y,z,r=1){
  const g=c.at(x,y,z,-.59,r)
  for(const [radius,h,t,m,b] of [[2.02,.198,.37,steel],[2.18,.719,.741,ink],[2.209,1.12,.144,mint],[2.34,1.323,.262,white],[2.033,1.594,.317,chalk,2.34]])drum(g,radius,h,t,m,8,b)
  for(let i=0;i<8;i++){
    const q=g.at(0,0,0,i*pi/4)
    q.box(1.531,.763,.179,chalk,0,.724,2.021)
    q.box(1.124,.253,.092,ink,0,.733,2.109)
    block(q,.61,.188,.037,windowBlue,0,.722,2.152)
    for(const s of sides){
      block(q,.152,.185,.049,windowBlue,.438*s,.72,2.146)
      block(q,.118,.794,.164,seam,.717*s,.699,2.037)
    }
    block(q,.981,.037,.216,white,0,.903,2.107)
    for(const u of sides)q.box(.051,.243,.04,seam,u*.33,.725,2.158)
    if(i%2===0)q.box(.97,.081,.371,flame,0,1.604,2.045,{rx:.4})
  }
  dome(g,0,1.73,0,1.194)
  g.box(1.218,1.136,.481,seam,0,.722,2.211)
  g.box(.945,.914,.482,ink,0,.621,2.311)
  g.box(1.334,.087,.731,flame,0,1.113,2.402)
  block(g,1.327,.341,.654,steel,0,.148,2.69)
  block(g,1.373,.036,.602,chalk,0,.316,2.702)
  block(g,.781,.036,.047,lamp,0,1.057,2.741)
  stairs(g.at(0,.014,2.998),4,1.342,.079,.162)
}
// Pressurised connection with ribbed docking rings and service strip.
function airway(g,a,b,y,r=.42){
  const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)
  const q=g.at(a[0],y,a[1],Math.atan2(dx,dz))
  const shell=(z,w,size,m)=>q.cyl(size,size,w,m,0,0,z,{rx:pi/2,n:10})
  shell(d*.5,d,r,chalk)
  for(let i=0;i<=4;i++){
    const z=d*(.11+.195*i)
    shell(z,.107,r*1.05,i===2?flame:steel)
    if(i%2===1)block(q,.81*r,y,.14,seam,0,-y*.51,z)
  }
  block(q,.29*r,.025,d*.83,ink,0,r,d*.5)
  for(const s of sides)block(q,.023,.084,d*.73,windowBlue,s*r*.956,.032,d*.5)
}

// Bridge over the utility lines, with cut-in service portals and chevrons.
function serviceDeck(c,mars){
  const slate=mars?0x804533:0x494e5a
  for(const x of [-10.87,6.42]){
    const q=c.at(x,0,-8.18)
    for(const k of sides){
      block(q,.151,.76,3.828,seam,k*.728,.355,0)
      block(q,.194,.096,3.81,ink,k*.728,.767,0)
      rail(q,[k*.761,-1.81],[k*.761,1.82],.802,.213)
    }
    block(q,1.388,.078,3.8,steel,0,.734,0)
    for(let j=-8;j<=8;j++)block(q,1.362,.026,.152,chalk,0,.779,j*.218)
    stairs(q.at(0,.03,1.87),7,1.466,.109,.129)
    const p=q.at(0,0,-1.033)
    block(p,2.6,1.528,.842,ink,0,1.382,-.14)
    block(p,1.69,1.194,.871,slate,0,1.379,-.108)
    for(let i=1;i<8;i++)block(p,1.704,.036,.088,steel,0,.783+i*.143,.328)
    for(const s of sides){
      block(p,.267,1.477,.673,chalk,s*1.076,1.45,.19)
      block(p,.039,.728,.032,mars?mint:lamp,s*1.048,1.44,.535)
      block(p,.284,.191,.114,steel,s*1.078,.885,.521)
      block(p,.104,.076,.071,flame,s*1.081,.964,.604)
    }
    block(p,2.673,.177,1.38,chalk,0,2.178,.069)
    block(p,2.288,.108,.197,flame,0,2.112,.676)
    block(p,1.234,.066,.164,lamp,0,1.988,.532)
    chevrons(q,0,.04,2.909,1.367,.191)
  }
  // Condensers and supports repeat at the same spacing as the joints.
  for(let j=-8;j<=8;j+=2){
    const q=c.at(j*1.591,0,-8.053)
    for(const s of sides){
      block(q,.156,.56,.151,steel,0,.254,s*.713)
      block(q,.239,.081,.208,seam,0,.035,s*.713)
    }
    block(q,.156,.072,1.53,seam,0,.478,0)
    block(q,.165,.081,.113,ochre,0,.453,.82)
  }
  // Vehicle aprons and maintenance lanes between the outbuildings.
  for(const s of sides){
    const p=c.at(0,0,s*6.417)
    for(const t of sides)block(p,31.71,.008,.047,0xe2c48d,0,.048,t*.774)
    for(const x of [-12.72,8.94]){
      for(let j=-3;j<=3;j++)block(p,.081,.009,1.296,chalk,x+j*.136,.057,0)
    }
    const q=c.at(s*6.489,0,0,s*.206)
    for(const t of sides)block(q,.043,.013,10.89,chalk,t*.703,.043,0)
  }
  for(const s of sides){
    const q=c.at(0,0,0,s*pi/2)
    for(const k of sides){
      chevrons(q,k*1.144,.035,4.519,1.38,.34)
      block(q,2.038,.016,.059,chalk,k*1.238,.043,4.83)
    }
    const f=c.at(3.882*s,.016,-3.886,-.622*s)
    block(f,.36,.19,.378,seam,0,.096,0)
    f.cyl(.037,.056,1.911,steel,0,1,0,{n:7})
    block(f,.625,.302,.114,ink,0,1.943,0)
    for(let i=-1;i<=1;i++)for(const j of sides)block(f,.143,.093,.026,lamp,i*.186,1.943+.069*j,.072)
    block(f,.062,.091,.063,signal,0,2.128,0)
  }
}

// A pressure vessel, fins, heat exchanger and inspection platform.
function reactor(c,x,y,z,h){
  const q=c.at(x,y,z,0,h)
  for(const [r,v,w,m] of [[.841,.132,.262,seam],[.73,1.04,1.76,chalk],[.736,1.49,.359,flame],
    [.746,1.849,.111,steel],[.749,1.947,.106,white],[.622,2.028,.048,seam],[.299,2.062,.052,ink]])drum(q,r,v,w,m,16)
  for(let i=0;i<5;i++){
    const p=q.at(0,0,0,.47+i*1.257)
    block(p,.031,.968,.091,seam,0,.749,.722)
    block(p,.08,.122,.092,flame,0,.782,.744)
  }
  tube(q,[[0,1.083,.691],[0,1.067,.918],[0,.891,1.082],[0,.271,1.112],[0,.127,1.316],[.273,.112,1.37]],.062,steel)
  for(const s of sides)q.cyl(.022,.022,.756,steel,.172*s,2.299,0,{n:6})
}

function sciencePark(c,mars,root,sweeps){
  // The elevated district has a rail, a more open central bay and clear
  // transit gaps. Keep the skyline behind the target below the landing cue.
  const top=c.at(0,2.545,-14.14)
  for(const [x,n] of [[-12.6,4],[.03,3.51],[8.981,2.161],[14.3,2]]){
    rail(top,[x-n,4.264],[x+n,4.264],0,.214)
  }
  mast(top,-13.49,0,-1.096,5.33)
  for(let i=0;i<2;i++)office(top,-11.63+i*2.87,0,1.79,2.584,2.469,i?1.37:1.881,2,true)
  reactor(top,-5.611,0,2.409,1.068)
  for(let i=0;i<4;i++){
    const p=top.at(-4.078,0,1.17+i*.563)
    p.cyl(.221,.221,1.246,chalk,0,.663,0,{n:10})
    p.cyl(.225,.225,.159,flame,0,.913,0,{n:10})
    p.blob(.221,chalk,0,1.282,0,{sy:.472})
    p.rod([.121,1.243,0],[.295,1.243,0],.034,steel)
  }
  for(const x of [.043,6.042,12.009])solar(top,x,0,-.656,4,3,.947)
  // On Mars, an extension of the greenhouse complex. On the Moon, a field
  // of steerable deep-space dishes and instrument enclosures.
  if(mars){
    for(let j=0;j<3;j++){
      const x=-11.36+j*2.486
      dome(top,x,0,-2.309,1.28)
      if(j>0)airway(top,[x-1.477,-2.317],[x-1.004,-2.317],.351,.313)
    }
    reactor(top,13.381,0,2.476,1.15)
    reactor(top,11.404,0,2.44,.941)
    sweeps.push(dish(c,root,2.64,2.548,-11.093,1.391))
  }else{
    for(const x of [-10.741,-7.538,2.642,10.768]){
      sweeps.push(dish(c,root,x,2.545,x<0?-16.317:-11.31,x<0?1.474:1.156))
    }
    mast(top,15.541,0,.251,4.189)
    office(top,-1.727,0,3.043,1.828,1.314,.811,1)
  }
  for(const side of sides){
    const p=top.at(7.896*side,0,0,side*pi/2)
    for(let i=0;i<4;i++)block(p,.61,.013,.067,white,-2.989+i*1.715,.021,-.136)
  }
  // Subsurface laboratories linked by an access tunnel across the saddle.
  airway(c.at(0,1.495,0),[11.176,.24],[12.564,-2.091],.638,.546)
  for(const [a,b] of [[[4.65,9.28],[6.94,9.28]],[[6.94,9.28],[9.208,9.28]],[[6.94,9.28],[6.047,11.41]],[[6.94,9.28],[8.46,11.41]]]){
    const dx=b[0]-a[0],dz=b[1]-a[1]
    airway(c,[a[0]+dx*.337,a[1]+dz*.337],[b[0]-dx*.337,b[1]-dz*.337],.433,.312)
  }
  // Pipes and inspection lanes tie the pad side storage to the depot.
  for(const side of sides){
    const utility=c.at(side*17.67,0,.227)
    pad(utility,0,0,1.229,15.87,.012,steel,.142)
    for(let i=-9;i<=9;i++)block(utility,.042,.008,.355,chalk,0,.021,.797*i)
    for(const z of [-6.61,6.19]){
      block(utility,2.095,.093,1.277,steel,-1.049*side,-.023,z)
      for(const j of sides)block(utility,1.584,.008,.031,ochre,-.813*side,.037,z+j*.515)
    }
  }
  // The empty foreground remains open for the descending ship.
  if(mars){
    solar(c,-10.757,0,9.671,6,3)
    pad(c,-3.59,9.352,4.72,3.918,.04,0x9c5a3d,.349)
    for(let i=0;i<3;i++)block(c,.041,.013,1.36,ochre,-2.47-i*1.369,.055,8.487+i*.573)
  }else{
    solar(c,-11.718,0,9.971,5,3)
    reactor(c,-6.414,0,9.115,1.12)
  }
}

function rover(c){
  c.box(1.023,.321,1.622,chalk,0,.493,0)
  c.box(.807,.137,1.1,ink,0,.717,-.129)
  block(c,1.028,.117,.864,flame,0,.467,.051)
  for(const s of sides){
    const x=s*.414
    block(c,.172,.155,.627,seam,x,.711,.123)
    block(c,.19,.068,.09,lamp,x,.584,.812)
    c.rod([s*.486,.418,.682],[s*.486,.434,-.673],.044,steel)
  }
  for(let j=-2;j<=2;j++)block(c,.237,.036,.052,seam,0,.796,j*.099-.062)
  for(const s of sides)for(let j=-1;j<=1;j++){
    const p=c.at(.628*s,.227,j*.629)
    p.cyl(.239,.239,.228,ink,0,0,0,{rz:pi/2,n:14})
    p.cyl(.141,.141,.247,seam,0,0,0,{rz:pi/2,n:12})
    p.cyl(.082,.082,.27,flame,0,0,0,{rz:pi/2,n:9})
    p.rod([0,.021,0],[-s*.231,.234,-j*.21],.044,steel)
  }
  c.rod([.21,.576,.521],[.21,1.222,.521],.043,steel)
  c.box(.51,.173,.161,white,.212,1.264,.533)
  for(const s of sides)c.cyl(.071,.071,.114,ink,.213+s*.14,1.277,.638,{rx:pi/2})
  c.cyl(.262,.146,.116,white,-.136,.866,-.494,{rx:.563})
}
export function surface(root,body,includeLander=true){
  const mars=body==='mars'
  reseed(mars?294:794)
  basin(root,mars)
  const sweeps=[]
  model(root,c=>{
    const road=mars?0x96563a:0x626772
    pad(c,0,0,11.238,10.59,.024,road,2.713)
    for(const s of sides){
      const p=c.at(s*6.489,0,0,s*.206)
      pad(p,0,0,1.719,15.638,.027,road)
      for(let j=-9;j<=9;j++)block(p,.038,.011,.363,white,0,.044,j*.738)
      for(let j=-2;j<=2;j++)streetlight(p,.895,.133+j*2.59,-pi/2,0)
      pad(c,0,s*6.417,32.67,1.791,.035,road)
      for(let j=-22;j<=22;j++)block(c,.356,.01,.036,white,j*.716,.053,s*6.417)
      if(s===1)for(let j=0;j<4;j++){
        const pipe=c.at(0,0,-7.579-j*.316)
        pipe.cyl(.139,.139,27.338,j%2?chalk:steel,0,.225,0,{rz:pi/2})
        for(let n=-8;n<=8;n++)pipe.cyl(.177,.177,.058,ink,n*1.591,.224,0,{rz:pi/2})
      }
    }
    serviceDeck(c,mars)
    sciencePark(c,mars,root,sweeps)
    deck(c)
    for(let i=0;i<4;i++){
      const g=c.at(0,0,0,pi/4+pi/2*i)
      g.box(1.548,.086,.487,white,0,1.056,3.167)
      for(const side of sides)g.box(.427,.126,.146,mint,side*.633,1.159,3.16)
    }
    const site=c.at(-12.913,1.262,-2.591,0,.918)
    deck(site)
    const gantry=group(root,-12.913,1.262,-2.591)
    gantry.scale.setScalar(.918)
    tower(site,gantry)(0)
    const ship=site.at(0,1.025,0)
    core(ship);fairing(ship.at(0,joint,0))
    for(let i=0;i<3;i++){
      tank(c.at(-4.31+1.794*i,.319,-4.158),0,0)
      dome(c,4.652+i*2.278,.024,9.28,1.054)
      if(i<2)dome(c,6.043+i*2.414,.01,11.42,.948)
    }
    habitat(c,10.813,1.491,1.762)
    habitat(c,13.133,1.491,-3.362,.824)
    for(let j=0;j<3;j++){
      const g=c.at(8.94+j*.37,1.493,-1.557-j*1.195,-.37)
      g.cyl(.573,.573,2.496,white,0,.632,0,{rz:pi/2})
      for(const s of sides)block(g,.188,.266,.934,steel,s*.777,.133,0)
      g.cyl(.577,.577,.574,flame,0,.632,0,{rz:pi/2})
      g.cyl(.477,.477,.087,steel,-1.266,.632,0,{rz:pi/2})
      g.cyl(.341,.341,.031,mint,-1.319,.632,0,{rz:pi/2})
    }
    sweeps.push(dish(c,root,14.052,1.49,2.313,1.13))
    mast(c,-6.641,1.734,-6.53,3.912)
    for(let i=0;i<4;i++)truck(c.at(0,.247),-11.266+i*.842,4.312,-.092,.795)
    for(let i=0;i<3;i++)rover(c.at(-2.027-i*1.458,.059,8.197+i*.619,-.69,.699))
    for(const k of sides){
      const p=c.at(18.763*k,0,1.614)
      for(let j=0;j<4;j++)tank(p.at(0,.316,j*1.79),0,0)
      for(let j=0;j<3;j++)office(p,2.617*k,0,-5.62+j*2.66,2.313,2.347,1.127,1)
      for(let j=0;j<8;j++)p.cyl(.077,.077,1.491,steel,0,.74,-13.6+j*3)
      p.cyl(.272,.272,22.381,chalk,0,1.576,-3.177,{rx:pi/2})
    }
  })
  // Exploration has its own parked vehicle. In play, the transfer lander
  // remains in the scene through touchdown.
  const vessel=includeLander?group(root):null
  if(vessel)model(vessel,lander).rotation.y=-.42
  const drive=vessel&&live(vessel,new T.ConeGeometry(.263,1.29,12),lamp,0,-.39,0,{rx:pi})
  const robot=model(root,rover)
  const shadow=live(root,new T.CircleGeometry(1.06,28).rotateX(-pi/2),new T.MeshBasicMaterial({color:0x141923,transparent:true,depthWrite:false}),0,1.033,0)
  return (state,t,x,y)=>{
    sweeps.forEach(fn=>fn(t))
    if(vessel){
      vessel.position.set(x,1.029+y,0);vessel.rotation.z=-state.tilt*.58
      drive.visible=state.power>0;drive.scale.y=.74+Math.sin(t*43)*.091
      if(state.phase==='done'&&!state.success)vessel.rotation.z=.66
    }
    shadow.position.x=x;shadow.visible=Math.abs(x)<3.04;shadow.material.opacity=.46/(1+y*.813)
    robot.visible=mars&&state.success
    robot.position.set(x-1.59,1.035,1.327+Math.min(.834,state.stageTime*.43));robot.scale.setScalar(.539)
  }
}
