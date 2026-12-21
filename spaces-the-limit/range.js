import * as T from 'three'
import {mat,canvasTexture} from 'kit'
import {pi,tau,tube} from 'studio'
import {white,chalk,seam,steel,ink,flame,rust,ochre,lamp,signal,sides,octagon,rail,drum} from 'forms'

const iron=mat(0x38475c,{metalness:.24,roughness:.56})
const zinc=mat(0xb0bcc2,{metalness:.21,roughness:.5})
const flat={r:0}
function ladder(g,x,y,z,h,w=.21){
  for(const k of sides)g.box(.023,h,.03,zinc,x+k*w*.5,y+h*.5,z,flat)
  for(let j=.076;j<h;j+=.095)g.box(w,.02,.019,seam,x,y+j,z,flat)
}

export function serviceTower(g,levels){
  // A climbable service core, with separate conduits and guarded platforms.
  ladder(g,0,.063,.18,5.87)
  for(const s of sides){
    g.cyl(.031,.031,5.82,s>0?rust:zinc,s*.203,2.947,-.103,{n:6})
    g.box(.186,.102,.186,seam,s*.635,.062,.636,flat)
    g.box(.186,.102,.186,seam,s*.635,.062,-.636,flat)
  }
  for(let j=1;j<levels.length;j++){
    const y=levels[j],r=j===1?.519:.399
    for(let i=0;i<4;i++){
      const side=g.at(0,y,0,pi*i/2)
      side.box(r*2+.118,.033,.049,zinc,0,.032,r+.044,flat)
      side.box(.134,.091,.142,seam,r,.006,r,flat)
      if(j===levels.length-1||i===0||i===2)continue
      side.box(r*2,.015,.018,seam,0,.195,r+.05,flat)
      for(const s of sides)side.box(.017,.155,.017,seam,s*.306,.124,r+.05,flat)
    }
  }
  // A compact antenna lattice above a railed observation deck.
  const roof=g.at(0,5.984,0)
  roof.box(1.075,.074,1.075,chalk,0,0,0,{r:.017})
  for(let i=0;i<4;i++){
    const q=roof.at(0,0,0,i*pi/2)
    rail(q,[-.488,.488],[.488,.488],.035,.162)
    q.rod([.138,.22,.138],[.078,.763,.078],.019,rust)
    q.rod([.138,.22,.138],[-.078,.763,.078],.013,flame)
    q.rod([-.138,.22,.138],[.078,.763,.078],.012,rust)
  }
  roof.box(.413,.197,.404,seam,0,.142,0,{r:.012})
  roof.box(.203,.031,.199,rust,0,.76,0,flat)
  roof.cyl(.018,.032,.492,zinc,0,1.002,0,{n:7})
  roof.cyl(.026,.027,.143,flame,0,.829,0,{n:7})
  roof.blob(.042,signal,0,1.258,0,{detail:1})
  for(const s of sides)roof.blob(.026,signal,s*.471,.226,-.47,{detail:1})

  // Winch and suspended two-part hoist on the rear of the service tower.
  const davit=g.at(0,3.84,0,pi)
  davit.box(.51,.077,.638,rust,0,0,.687,flat)
  for(const s of sides){
    davit.rod([s*.2,-.4,.38],[s*.2,-.032,.941],.031,steel)
    davit.box(.032,.245,.329,flame,s*.172,.157,.701,flat)
    davit.rod([s*.056,.079,.956],[s*.056,-1.329,.956],.012,ink)
    davit.box(.029,.164,.106,flame,s*.068,-1.39,.956,flat)
  }
  davit.cyl(.115,.115,.296,iron,0,.159,.701,{rz:pi/2,n:12})
  davit.cyl(.062,.062,.152,zinc,0,.08,.956,{rz:pi/2,n:10})
  davit.box(.131,.054,.106,ink,0,-1.499,.956,flat)
  tube(davit,[[0,-1.5,.956],[0,-1.604,1.008],[0,-1.643,.941],[0,-1.588,.89]],.018,rust,9)
}

// The deck is plated geometry. Its horizontal faces alone carry paint, expansion
// joints and soot. Keep the markings fixed in world units from every camera.
function plate(plan,span,map,y,c){
  const shape=new T.Shape(plan.map(([x,z])=>new T.Vector2(x,-z)))
  const geo=new T.ShapeGeometry(shape)
  const {uv,position:p}=geo.attributes
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/span+.5,p.getY(i)/span+.5)
  c.add(geo,map,0,y,0,{rx:-pi/2})
}
function apron(b,w){
  const scale=w/6.1
  b.translate(w/2,w/2);b.scale(scale,scale)
  b.fillStyle='#b0b2b0';b.fillRect(-3.1,-3.1,6.2,6.2)
  for(let j=-4;j<4;j++)for(let k=-4;k<4;k++){
    b.fillStyle=['#d4d5ce','#d9d9d1','#deded6','#d7d9d5'][(j*j+5*k+40)%4]
    b.fillRect(.768*j+.006,.768*k+.006,.757,.757)
  }
  for(let i=0;i<4;i++){
    b.rotate(pi/2)
    b.fillStyle='#ebddba'
    b.fillRect(-2.224,2.77,4.448,.05)
    b.fillStyle='#b3bab7'
    b.fillRect(-2.218,2.892,4.436,.13)
    for(const s of sides){
      b.fillStyle='#546473'
      b.fillRect(s*1.649-.106,2.105,.212,.601)
      b.fillStyle='#adb3b2'
      for(let j=0;j<10;j++)b.fillRect(s*1.649-.09,2.125+j*.058,.18,.019)
      for(const z of [2.054,2.682])for(const x of [.56,.99,1.38]){
        b.fillStyle='#929994'
        b.fillRect(x*s-.035,z,.07,.022)
      }
    }
    if(i!==1){
      b.fillStyle='#727e84'
      b.textAlign='center'
      // Large type in texture pixels for consistent text metrics.
      b.save();b.scale(1/scale,1/scale)
      b.font='900 '+(.34*scale)+'px Arial'
      b.fillText('01',.408*scale,2.548*scale)
      b.restore()
    }
  }
}
function blastPlate(b,w){
  const scale=w/3.28
  b.translate(w/2,w/2);b.scale(scale,scale)
  b.fillStyle='#263243';b.fillRect(-1.65,-1.65,3.3,3.3)
  // Replaceable heatproof sections around the combustion trench.
  for(let j=0;j<16;j++){
    b.rotate(pi/8)
    b.beginPath();b.arc(0,0,1.37,.006,pi/8-.006)
    b.arc(0,0,.735,pi/8-.011,.011,true)
    b.fillStyle=['#485466','#424f65','#3b485d','#405367'][j%4];b.fill()
    b.save();b.rotate(pi/16)
    b.fillStyle='#263141'
    b.fillRect(.907,-.077,.215,.154)
    b.fillStyle='#68768b'
    for(let k=0;k<5;k++)b.fillRect(.92+k*.041,-.067,.016,.134)
    b.fillStyle='#b9c5c6'
    b.fillRect(1.185,-.014,.086,.028)
    for(const s of sides){
      b.fillRect(1.204,s*.135,.028,.029)
      b.fillRect(.862,s*.098,.021,.022)
    }
    b.restore()
  }
  for(let i=0;i<4;i++){
    b.rotate(pi/2)
    b.strokeStyle='#485366';b.lineWidth=.023
    b.strokeRect(-1.49,1.225,.257,.27)
    b.fillStyle='#576475'
    for(let j=-5;j<=5;j++)b.fillRect(j*.224-.081,1.449,.162,.035)
    b.fillStyle='#ffa931'
    for(let j=-1;j<=1;j++)b.fillRect(j*.048-.015,1.396,.03,.11)
  }
}
const concrete=mat(0xffffff,{map:canvasTexture(1024,1024,apron),roughness:.88})
const trench=mat(0xffffff,{map:canvasTexture(768,768,blastPlate),roughness:.63,metalness:.08})
const center=mat(0xffffff,{map:canvasTexture(384,384,(b,w)=>{
  const f=b.createRadialGradient(w*.5,w*.5,0,w*.5,w*.5,w*.5)
  f.addColorStop(0,'#192638');f.addColorStop(.46,'#283346');f.addColorStop(.9,'#405161');f.addColorStop(1,'#273442')
  b.fillStyle=f;b.fillRect(0,0,w,w)
  b.translate(w*.5,w*.5)
  b.strokeStyle='#1e2834';b.lineWidth=4
  for(let i=0;i<8;i++){
    b.rotate(pi/4)
    b.beginPath();b.moveTo(w*.27,0);b.lineTo(w*.51,0);b.stroke()
    b.fillStyle='#a2aeb6';b.fillRect(w*.435,9,7,5)
  }
  b.beginPath();b.arc(0,0,w*.27,0,tau);b.stroke()
  b.strokeStyle='#f6b54c';b.lineWidth=4
  b.beginPath();b.moveTo(-35,0);b.lineTo(35,0);b.moveTo(0,-35);b.lineTo(0,35);b.stroke()
}),roughness:.83})
export function launchApron(c){
  plate(octagon(3.05,3.05,.86),6.1,concrete,.996,c)
  plate(octagon(1.64,1.64,.27),3.28,trench,1.01,c)
  c.add(new T.CircleGeometry(.763,48),center,0,1.021,0,{rx:-pi/2})
  for(let i=0;i<4;i++){
    const e=c.at(0,0,0,pi*i/2)
    for(const side of sides){
      const x=side*1.44
      const edge=e.at(x,.267,3.31)
      // Recessed slats in the sloped buttresses.
      edge.box(.677,1.083,.041,iron,0,.076,.144,{rx:-.448,r:0})
      for(const k of sides)edge.box(.052,1.113,.068,zinc,k*.351,.081,.15,{rx:-.448,r:0})
      edge.box(.827,.074,.068,rust,0,.621,-.08,flat)
      edge.box(.774,.022,.059,ochre,0,.615,-.05,flat)
      e.box(.52,.026,.175,iron,x,1.006,2.898,flat)
      e.box(.42,.027,.093,zinc,x,1.025,2.899,flat)
      e.box(.236,.019,.064,lamp,x,1.036,2.878,flat)
      e.box(.31,.017,.107,ink,side*1.329,1.014,1.516,flat)
      e.box(.192,.011,.042,lamp,side*1.329,1.025,1.516,flat)
    }
    if(i===0||i===3)continue
    // Armoured door leading to the lower service floor, facing outwards.
    for(let k=0;k<6;k++)e.box(1.223,.067,.043,steel,0,-.131+k*.088,3.692-k*.045,{rx:-.47,r:0})
    for(const s of sides){
      e.box(.074,.811,.096,zinc,s*.709,.143,3.56,{rx:-.47,r:0})
      e.box(.031,.246,.089,ochre,s*.711,.05,3.649,{rx:-.47,r:0})
    }
    e.box(1.48,.121,.121,iron,0,.572,3.34,flat)
    e.box(.836,.047,.082,lamp,0,.54,3.406,flat)
  }
}

export function manifold(vat){
  for(const y of [.219,.472,1.363,1.702,2.006])drum(vat,.755,y,.031,zinc,14)
  const service=vat.at(0,0,0,-1.46)
  ladder(service,0,.112,.817,2.106,.19)
  for(const y of [.211,.759,1.311,1.897])service.box(.298,.046,.175,steel,0,y,.738,flat)
  drum(vat,.469,2.218,.041,zinc,14)
  for(let j=0;j<10;j++){
    const g=vat.at(0,0,0,j*pi/5)
    g.box(.021,.206,.021,steel,0,2.28,.618,flat)
    if(j!==7)g.rod([0,2.375,.618],[.363,2.375,.5],.014,seam)
  }
  vat.cyl(.081,.081,.186,iron,.381,2.272,.032,{n:8})
  vat.cyl(.101,.101,.037,chalk,.381,2.371,.032,{n:8})
  for(let j=0;j<3;j++)vat.box(.463,.064,.136,zinc,0,.696+j*.304,.764,flat)
}
