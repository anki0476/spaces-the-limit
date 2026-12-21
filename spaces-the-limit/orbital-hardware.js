import * as T from 'three'
import {canvasTexture,mat} from 'kit'
import {pi,tau,tube,glow} from 'studio'
import {white,chalk,steel,ink,seam,mint,lamp,flame,sides,drum} from 'forms'

const carbon=mat(0x242d44,{roughness:.52,metalness:.32})
const alloy=mat(0xaebaca,{roughness:.41,metalness:.22})
const glass=mat(0x16406a,{roughness:.22,metalness:.36,emissive:0x081b33})
const foil=mat(0xe5a847,{metalness:.31,roughness:.58})
const positionLamp=glow(0xff553a,2.7)
function cells(warm){
  const map=canvasTexture(256,512,(c,w,h)=>{
    c.fillStyle=warm?'#5d3526':'#829cc7'
    c.fillRect(0,0,w,h)
    const cols=warm?8:10,rows=warm?32:12
    const dx=w/cols,dy=h/rows
    const colors=warm?['#cc732d','#ce742e','#c67231','#b6632f','#e08a39']:
      ['#1a3765','#21447c','#245189','#1e3973','#274579']
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=i*dx,y=j*dy
      c.fillStyle=colors[(i*i+j+j*j*7+i*j)%5]
      c.fillRect(x+1,y+1,dx-2,dy-2)
      c.fillStyle=warm?'#ffd67c50':'#a0cdff48'
      for(let k=2;k<dx;k+=5)c.fillRect(x+k,y+2,1,dy-4)
    }
    for(let j=0;j<=rows;j+=warm?4:3){
      c.fillStyle=warm?'#f4cc84':'#d6ddf1'
      c.fillRect(0,j*dy-1,w,2)
    }
    const sun=c.createLinearGradient(0,0,w,h)
    sun.addColorStop(0,'#ffffff47');sun.addColorStop(.5,'#d2e5ff00');sun.addColorStop(1,'#08163255')
    c.fillStyle=sun;c.fillRect(0,0,w,h)
  })
  return new T.MeshStandardMaterial({map,roughness:.47,metalness:.23,
    emissive:warm?0x5d2e0c:0x132956,emissiveMap:map,emissiveIntensity:warm?1.29:.72})
}
const solar=cells(true)
export const photovoltaic=cells(false)
const longitudinal={rx:pi/2,n:20},across={rz:pi/2,n:20}
function antenna(g,x,y,z,scale,yaw){
  const a=g.at(x,y,z,yaw,scale)
  a.cyl(.18,.21,.15,steel,0,.076,0)
  a.rod([0,.1,0],[0,.49,0],.053,alloy)
  a.blob(.103,ink,0,.49,0)
  const tilt=pi*.37
  a.lathe([[.001,.001],[.12,.011],[.31,.053],[.48,.142],[.485,.163],[.31,.083],[.12,.041],[.001,.034]],
    chalk,0,.5,0,{rx:tilt,n:20})
  const point=(x,y,z)=>[x,.5+y*Math.cos(tilt)-z*Math.sin(tilt),y*Math.sin(tilt)+z*Math.cos(tilt)]
  for(let i=0;i<3;i++)a.rod(point(.44*Math.sin(tau*i/3),.14,.44*Math.cos(tau*i/3)),point(0,.45,0),.013,steel)
  a.blob(.069,foil,...point(0,.451,0))
}
function solarWing(wing,sign){
  const a=.415
  const point=(x,d,z=0)=>[x,sign*d*Math.cos(a)-z*Math.sin(a),sign*d*Math.sin(a)+z*Math.cos(a)]
  const spar=point(0,3.79)
  wing.rod([0,0,0],spar,.049,steel)
  for(const side of sides){
    const x=side*.444
    wing.box(.8,3.31,.044,alloy,...point(x,2.05),{rx:a,r:0})
    wing.box(.762,3.21,.052,solar,...point(x,2.05),{rx:a,r:0})
    for(const d of [.37,3.714]){
      wing.box(.858,.084,.095,chalk,...point(x,d),{rx:a,r:0})
      wing.box(.625,.059,.108,steel,...point(x,d),{rx:a,r:0})
    }
    wing.rod(point(0,.32),point(x,.36),.034,carbon)
    wing.rod(point(0,3.765),point(.77*side,3.717),.021,alloy)
  }
}
function backbone(g){
  for(const k of sides)for(const z of sides)g.rod([-7.24,.235*k,.24*z],[7.24,.235*k,.24*z],.039,chalk)
  for(let i=-14;i<14;i++){
    const x=i*.51
    for(const k of sides){
      g.rod([x,-.22,.229*k],[x+.51,.22,.229*k],.025,alloy)
      g.rod([x,.22,.229*k],[x+.51,-.22,.229*k],.02,steel)
      g.rod([x,.239*k,-.23],[x+.51,.239*k,.23],.02,seam)
    }
    if(i%2===0)g.box(.053,.513,.525,ink,x,0,0,{r:0})
    if(Math.abs(x)>2.6){
      g.box(.44,.089,.375,i%3?chalk:seam,x+.22,.295,0,{r:0})
      g.box(.441,.16,.107,i%4?alloy:foil,x+.22,0,.142,{r:0})
    }
  }
  for(const s of sides){
    for(const x of [3.98,6.12]){
      const p=g.at(s*x,0,0)
      p.cyl(.219,.219,1.91,steel,0,0,0,across)
      p.cyl(.327,.327,.31,chalk,0,0,0,across)
      for(const k of sides){
        p.cyl(.299,.299,.081,foil,k*.259,0,0,across)
        solarWing(p,k)
      }
    }
    for(const x of [2.82,5.08,7.169]){
      g.cyl(.323,.323,.13,white,s*x,0,0,across)
      g.cyl(.336,.336,.046,ink,s*(x+.079),0,0,across)
    }
    g.blob(.067,s===1?positionLamp:mint,s*7.294,.16,.165)
    for(let i=0;i<3;i++){
      const q=g.at(s*(1.16+i*.52),0,-.638)
      q.rod([0,0,.51],[0,.26,.04],.055,steel)
      q.box(.487,2.22,.078,steel,0,1.22,0,{rx:-.255,r:0})
      for(let j=0;j<6;j++){
        const y=.344+.36*j
        q.box(.46,.333,.104,j%2?chalk:white,0,y,(1.22-y)*.261,{r:0,rx:-.255})
      }
    }
  }
}
// The fixed capture plane is y=1. The arm, windows and radiators stay
// outside the approach corridor underneath the docking adapter.
export function station(g){
  const beam=g.at(0,2.368,-.33)
  backbone(beam)
  for(const s of sides){
    const lab=beam.at(s*1.105,-.527,.51)
    lab.cyl(.455,.455,1.668,chalk,0,0,0,across)
    for(const x of [-.78,-.648,.103,.648,.78])lab.cyl(.48,.48,.046,alloy,x,0,0,across)
    for(const [d,r,l,m] of [[.895,.346,.146,steel],[.985,.254,.12,ink],[1.06,.217,.052,foil],[1.098,.164,.029,alloy]])
      lab.cyl(r,r,l,m,s*d,0,0,across)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      lab.box(1.29,.033,.083,j%3===0?seam:white,0,.456*Math.cos(a),.456*Math.sin(a),{rx:a,r:0})
    }
    lab.box(.93,.247,.085,ink,0,-.051,.461,{r:.03})
    for(let j=0;j<3;j++){
      const x=(j-1)*.279
      lab.box(.236,.187,.054,glass,x,-.051,.512,{r:.025})
      lab.box(.132,.026,.015,mint,x,-.004,.546,{r:0})
    }
    const rear=g.at(s*1.402,3.961,-1.16)
    rear.box(2.21,1.13,.046,alloy,0,0,0,{r:0,rx:.541})
    for(const x of [-.546,.546])rear.box(1.055,1.068,.059,photovoltaic,x,0,0,{r:0,rx:.541})
    rear.rod([-1.15,-.4,-.318],[1.15,-.4,-.318],.045,chalk)
    rear.rod([-s*1.402,-.46,-.12],[0,-.433,-.32],.076,steel)
  }
  for(const [r,y,h,m] of [[.43,1.069,.135,ink],[.354,1.18,.089,mint],[.484,1.343,.23,seam],[.56,1.771,.64,white],[.501,2.559,1.12,chalk],[.373,3.22,.354,steel],[.464,3.886,1.151,white],[.298,4.596,.27,ink]])drum(g,r,y,h,m,24)
  for(let j=0;j<8;j++)drum(g,.516,2.066+.147*j,.026,steel,24)
  for(const y of [1.03,1.27,1.477,2.019,3.004,3.477,4.336,4.61])g.torus(y<1.35?.442:.471,.036,alloy,0,y,0,{rx:pi/2})
  for(let j=0;j<8;j++){
    const a=g.at(0,0,0,tau*j/8)
    a.box(.116,.092,.057,j%2?lamp:seam,0,1.093,.423,{r:.009})
    a.box(.266,.6,.049,j%2?alloy:chalk,0,3.891,.449,{r:.009})
    a.box(.267,.211,.061,glass,0,3.854,.459,{r:.007})
    a.box(.143,.041,.038,foil,0,3.017,.505,{r:0})
  }
  // Cupola projecting toward the sun, segmented observation glazing.
  g.cyl(.361,.431,.392,chalk,0,1.773,.556,longitudinal)
  for(const [z,r,l,m] of [[.686,.404,.093,steel],[.779,.352,.145,foil],[.864,.296,.099,ink],[.926,.243,.071,glass]])
    g.cyl(r,r,l,m,0,1.773,z,longitudinal)
  for(let j=0;j<8;j++){
    const a=tau*j/8
    g.rod([.39*Math.cos(a),1.773+.39*Math.sin(a),.681],[.217*Math.cos(a),1.773+.217*Math.sin(a),.951],.024,chalk)
  }
  g.cyl(.294,.401,2.273,white,0,3.49,-1.243,longitudinal)
  for(const z of [-2.21,-1.633,-1.171,-.617])g.cyl(.409,.409,.076,seam,0,3.49,z,longitudinal)
  antenna(g,0,4.717,0,.94,-.6)
  antenna(g,2.626,2.671,-.24,.91,.84)
  antenna(g,-2.368,2.664,-.27,.61,-1.3)
  // Articulated manipulator and a retained cable on the opposite lab.
  const arm=[[.972,2.031,.543],[1.25,2.704,1.011],[2.35,2.262,1.686],[2.75,1.868,1.802],[2.858,1.931,1.989]]
  arm.forEach((p,i)=>{
    g.blob(i===4?.066:.13,i%2?steel:ink,...p)
    if(i>0)g.rod(arm[i-1],p,i===4?.048:.085,chalk)
    if(i<4)g.cyl(.089,.089,.125,foil,p[0],p[1],p[2]+.076,longitudinal)
  })
  tube(g,[[-.51,3.08,.17],[-.99,2.57,.47],[-1.44,2.447,.58],[-1.63,2.1,.459]],.042,ink)
  tube(g,[[-.51,3.08,.26],[-.99,2.57,.555],[-1.44,2.447,.66],[-1.63,2.1,.548]],.027,foil)
}
