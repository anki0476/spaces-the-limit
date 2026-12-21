import * as T from 'three'
import {mat,canvasTexture} from 'kit'
import {pi,tau,glow} from 'studio'
import {sides,drum,slab,band,octagon,white,steel,chalk,ink,seam,flame,mint} from 'forms'

const enamel=mat(0xf6f6ed,{roughness:.51,metalness:.054})
const carbon=mat(0x222937,{roughness:.46,metalness:.17})
const nickel=mat(0xb9c5cb,{roughness:.37,metalness:.29})
const copper=mat(0xae5020,{roughness:.55,metalness:.21})
const accent=mat(0xff8821,{roughness:.57})
const glass=mat(0x103f59,{roughness:.14,metalness:.26,emissive:0x041322})
const gold=mat(0xe3a339,{roughness:.42,metalness:.38})
const amber=glow(0xff8e2e,1.6)
const frost=glow(0x92edff,1.16)

// Painted on a short arc of the tank, with the same facet pitch as the hull.
const badge=mat(0xffffff,{map:canvasTexture(256,256,g=>{
  const poly=(fill,...p)=>{
    g.fillStyle=fill;g.beginPath()
    for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
    g.closePath();g.fill()
  }
  const blue='#192f48',orange='#fa731d'
  poly(blue,16,183,109,21,140,82,112,69,76,133,231,76)
  poly(blue,132,144,177,124,211,181)
  poly(orange,183,10,194,46,230,54,194,62,183,97,174,62,139,54,174,46)
  g.fillStyle=blue;g.font='bold 32px Arial';g.textAlign='center'
  g.fillText('PINE RIDGE',128,233,216)
}),alphaTest:.44,roughness:.62,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
badge.userData.noCast=true
function crest(c,r,y,height,n=20){
  c.add(new T.CylinderGeometry(r+.002,r+.002,height,4,1,true,-2*tau/n,4*tau/n),badge,0,y,0)
}

// The nozzle profile turns back into the throat so a rear view sees the
// interior of a bell and its rolled lip rather than a solid cylinder.
function bell(c,r,h,y=0){
  const profile=[[.46,.92],[.56,.5],[.92,.034],[.98,0],[1,.05],[.91,.12],[.64,.56],[.55,1]]
  c.lathe(profile.map(([x,k])=>[r*x,y+k*h]),carbon,0,0,0,{n:16})
  c.cyl(.49*r,.49*r,.1*h,ink,0,y+.89*h,0,{n:16})
  for(const [v,w] of [[.08,.977],[.28,.854],[.49,.72],[.81,.635]])
    c.add(new T.CylinderGeometry(r*(w-.038),r*w,h*.068,16,1,true),v===.08?nickel:steel,0,y+v*h,0)
}

// Stage datum is the plane of the five bells. The payload interface sits
// just above the stepped orange interstage.
export const joint=4.306
function courses(c,segments,n=20){
  for(const [y,h,r,m,top=r] of segments)c.cyl(top,r,h,m,0,y+h/2,0,{n})
}
export function fairing(c){
  courses(c,[
    [0,.413,.222,enamel],[.029,.015,.225,copper],[.25,.008,.224,seam],
    [.413,.066,.223,nickel,.263],[.479,.736,.263,enamel],
    [.49,.013,.265,chalk],[.701,.029,.265,carbon],[.754,.008,.265,seam],
    [1.185,.012,.265,seam],[1.215,.336,.263,enamel,.194],
    [1.551,.276,.194,enamel,.105],[1.827,.104,.105,enamel,.037],[1.931,.012,.037,chalk,0]
  ],16)
  const port=c.at(0,0,0,.48)
  port.cyl(.102,.11,.039,nickel,0,.966,.25,{rx:pi/2,n:20})
  port.cyl(.092,.097,.025,carbon,0,.966,.264,{rx:pi/2,n:20})
  port.cyl(.074,.078,.012,glass,0,.966,.274,{rx:pi/2,n:20})
  port.box(.066,.009,.005,frost,-.013,1,.281,{rz:.186})
  port.box(.123,.053,.036,chalk,0,.824,.267,{r:.005})
  port.box(.04,.077,.026,copper,-.113,.284,.19)
  for(const s of sides){
    port.box(.022,.018,.01,steel,s*.043,.824,.287)
    const j=c.at(0,0,0,s*pi/2)
    j.box(.009,.704,.008,seam,0,.855,.263)
    for(const y of [.558,1.072])j.box(.038,.042,.017,chalk,0,y,.264)
    j.box(.087,.08,.019,carbon,0,.156,.222)
    for(const t of sides)j.box(.012,.051,.011,seam,t*.015,.156,.232)
    j.rod([0,1.215,.263],[0,1.551,.194],.004,chalk)
  }
}
export function originalCrest(c){crest(c,.306,3.044,.362)}
export function core(c,badge=true,outrigger=()=>c){
  bell(c,.247,.185)
  courses(c,[
    [.124,.162,.195,nickel,.257],[.26,2.068,.304,enamel],
    [.271,.087,.311,carbon],[.388,.055,.307,copper],[1.25,.013,.306,seam],
    [2.17,.429,.306,carbon],[2.599,1.047,.306,enamel],[2.598,.019,.311,nickel],
    [3.373,.01,.308,seam],[3.627,.019,.312,steel],
    [3.646,.09,.307,copper],[3.736,.57,.307,accent,.221],
    [4.253,.024,.232,copper,.229],[4.289,.017,.225,nickel]
  ])
  if(badge)originalCrest(c)
  // A shallow access hatch and its latches are visible to the hull camera.
  const panel=c.at(0,0,0,pi/2)
  panel.box(.158,.297,.018,seam,0,3.067,.302)
  panel.box(.143,.276,.021,chalk,0,3.067,.305)
  panel.box(.089,.02,.012,steel,0,3.166,.316)
  for(const x of sides)panel.box(.016,.033,.017,copper,x*.053,2.982,.318)
  // The recessed cap, latch plates and connector reveal when the nose departs.
  courses(c,[[4.302,.004,.175,carbon],[4.303,.003,.117,steel]])
  for(let j=0;j<8;j++){
    const p=c.at(0,0,0,j*pi/4)
    p.box(.089,.423,.017,enamel,0,2.385,.303,{r:0})
    p.box(.055,.033,.025,seam,0,2.646,.304)
    p.box(.049,.047,.026,steel,0,4.279,.224)
    if(j%2===0)continue
    p.rod([0,1.202,.312],[0,3.484,.312],.016,nickel)
    p.box(.065,.078,.037,chalk,0,3.479,.308)
    for(const y of [1.84,2.142,2.615,3.105,3.34])p.box(.048,.021,.049,steel,0,y,.308)
    p.box(.033,.042,.017,j===1||j===5?frost:amber,0,3.48,.335)
  }
  for(let i=0;i<4;i++){
    const side=outrigger(Math.sin(i*pi/2)*.464,Math.cos(i*pi/2)*.464).at(0,0,0,i*pi/2)
    const g=side.at(0,0,.464)
    bell(g,.144,.19,.005)
    courses(g,[[.174,.19,.197,enamel,.147],[.36,.04,.15,nickel],
      [.394,1.64,.146,enamel],[2.034,.101,.147,enamel,.142],
      [2.135,.207,.142,enamel,.096],[2.342,.154,.096,enamel,.036],[2.496,.028,.036,chalk,0]],14)
    for(const [y,h,m] of [[.377,.015,copper],[.425,.019,carbon],[.467,.054,copper],[.54,.032,ink],[.596,.058,accent],[.683,.027,carbon],[.733,.014,nickel],[1.311,.008,seam],[1.903,.012,steel],[2.004,.04,copper]]){
      g.cyl(.149,.149,h,m,0,y,0,{n:14})
    }
    for(const y of [.57,1.79]){
      side.box(.132,.091,.162,steel,0,y,.319,{r:0})
      for(const a of sides)side.rod([a*.115,y-.137,.279],[a*.108,y,.407],.016,nickel)
    }
    g.box(.031,1.174,.022,chalk,0,1.311,.146)
    for(const y of [.736,1.31,1.886])g.box(.048,.028,.026,seam,0,y,.15)
    for(const a of sides){
      const p=g.at(0,0,0,a*.875)
      p.box(.036,.138,.016,steel,0,.501,.149)
      p.box(.027,.07,.012,carbon,0,.501,.158)
      p.box(.055,.115,.014,chalk,0,1.784,.147)
      p.box(.043,.03,.013,copper,0,1.801,.154)
    }
  }
}

// Gold thermal blankets folded and taped around each panel. Outer vertices
// stay on the seam so no sliver of daylight can open between adjacent sheets.
const foil=mat(0xffffff,{vertexColors:true,roughness:.37,metalness:.33})
function blankets(c,belt){
  const pos=[],rgb=[]
  const tones=[0xfec759,0xeaa336,0xf5b740,0xd18a2a,0xe8a744].map(m=>new T.Color(m))
  for(let j=0;j<8;j++){
    const a=belt[j],b=belt[(j+1)%8]
    const point=(i,k)=>{
      const crease=Math.sin(pi*i/10)*Math.sin(pi*k/8)
      const t=(i+crease*.34*Math.sin(i*6.27+k*7.23+j))/10
      const r=1+.037*crease*Math.sin(i*14.6+k*13.5+17*j)
      const y=.555+k*.073+.016*Math.cos(k*17.336+i*8.4)*crease
      return [r*(a[0]+(b[0]-a[0])*t),y,r*(a[1]+(b[1]-a[1])*t)]
    }
    for(let i=0;i<10;i++)for(let k=0;k<8;k++){
      const v=point(i,k),w=point(i+1,k),x=point(i,k+1),z=point(i+1,k+1)
      const color=tones[Math.floor(Math.abs(Math.sin(719*i+97*j+13*k))*4.98)]
      for(const p of [v,w,x,x,w,z]){
        pos.push(...p);rgb.push(color.r,color.g,color.b)
      }
    }
    c.rod(point(0,0),point(0,8),.017,copper)
    c.rod(point(0,0),point(10,0),.016,gold)
    c.rod(point(0,8),point(10,8),.025,gold)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  c.add(g,foil)
}

function antenna(c){
  const center=new T.Vector3(-.691,2.535,-.175)
  const aim=new T.Euler(1.243,0,.59)
  const mount=(x,y,z)=>new T.Vector3(x,y,z).applyEuler(aim).add(center).toArray()
  const point=mount(0,.173,0)
  c.rod([-.421,2.14,-.192],mount(0,-.047,0),.027,carbon)
  c.rod([-.385,2.296,-.184],mount(0,-.047,0),.017,steel)
  c.lathe([[.004,-.058],[.071,-.044],[.137,-.017],[.222,.03],[.222,.045],[.137,.002],[.074,-.02],[.003,-.024]],enamel,...center.toArray(),{rx:aim.x,rz:aim.z,n:18})
  c.blob(.035,carbon,...point)
  c.blob(.051,steel,...mount(0,-.052,0))
  for(let j=0;j<3;j++){
    const a=j*tau/3
    c.rod(mount(.191*Math.sin(a),.032,.191*Math.cos(a)),point,.007,nickel)
  }
  c.rod([0,2.224,-.334],[0,2.721,-.334],.011,carbon)
  c.blob(.021,mint,0,2.721,-.334)
  c.rod([.288,2.302,-.233],[.372,2.596,-.233],.013,nickel)
  c.box(.042,.073,.045,carbon,.372,2.556,-.233)
}

export function lander(c){
  const belt=octagon(.792,.792,.43)
  const contour=(y,r)=>belt.map(([x,z])=>[x*r,y,z*r])
  band(c,contour(.44,.83),contour(.559,1),0x87531d)
  blankets(c,belt)
  slab(c,belt,1.135,1.21,carbon)
  // Lower deck is also the visible aft end of the transfer vehicle.
  drum(c,.689,.452,.08,carbon,8)
  drum(c,.561,.415,.082,nickel,12)
  drum(c,.48,.352,.11,steel,12)
  bell(c,.405,.24,.112)
  for(let j=0;j<8;j++){
    const rib=c.at(0,0,0,j*pi/4)
    rib.box(.083,.042,.272,gold,0,.349,.53)
    rib.box(.111,.036,.073,carbon,0,.324,.526)
    rib.box(.044,.025,.05,j%2?amber:mint,0,.302,.526)
  }
  drum(c,.703,1.281,.216,ink,12)
  // Ascent module, square crown, central docking tunnel and instrument hoods.
  const cabin=octagon(.602,.568,.243)
  slab(c,cabin,1.291,1.537,steel,1.148)
  slab(c,cabin,1.534,2.104,0xc3c8ca,.99)
  slab(c,cabin,2.1,2.337,enamel,.744)
  drum(c,.218,2.355,.049,steel,24)
  drum(c,.19,2.382,.014,carbon,24)
  c.torus(.206,.02,nickel,0,2.39,0,{rx:pi/2,n:20})
  for(let i=-2;i<=2;i++)c.box(.315-.022*i*i,.01,.018,steel,0,2.394,.057*i)
  for(const s of sides){
    const side=c.at(0,0,0,s*pi/2)
    side.blob(.449,s>0?0xcbd2d5:0xadb4b8,-.058,1.638,.416,{detail:0,sx:1.27})
    side.box(.254,.268,.123,carbon,-.029,1.936,.587,{r:.012})
    for(let k=0;k<4;k++)side.box(.202,.024,.036,nickel,-.029,1.86+.05*k,.652)
    side.box(.227,.065,.258,steel,.084,2.308,.392,{rz:0,rx:.404})
    for(let i=0;i<2;i++)side.cyl(.03,.044,.074,carbon,.019+.106*i,2.384,.367,{n:8})
    side.cyl(.032,.039,.044,s>0?mint:amber,.019,2.412,.367,{n:8})
    c.box(.382,.55,.432,carbon,s*.243,1.837,.489,{r:.038})
    c.box(.243,.168,.055,seam,s*.269,1.974,.711,{rz:-s*.22})
    c.box(.215,.143,.057,glass,s*.269,1.975,.719,{rz:-s*.22})
    c.box(.138,.014,.004,0x86bed2,s*.259,2.007,.75,{rz:-s*.22})
    c.box(.343,.089,.344,enamel,s*.267,2.099,.611,{rz:-s*.16,r:.018})
    c.box(.105,.451,.109,gold,s*.186,1.523,.663)
    c.rod([s*.173,1.236,.808],[s*.16,1.26,.498],.022,steel)
    c.rod([s*.138,.077,1.211],[s*.138,.987,1.114],.022,nickel)
    c.rod([s*.138,.477,1.17],[s*.138,.528,.691],.018,steel)
    c.rod([s*.138,.987,1.114],[s*.138,1.028,.738],.022,carbon)
    c.rod([s*.165,1.242,.64],[s*.163,.957,1.133],.023,carbon)
    c.rod([s*.165,1.242,.64],[s*.214,1.495,.675],.017,nickel)
  }
  c.box(.287,.596,.292,chalk,0,1.905,.664,{r:.041})
  c.cyl(.072,.072,.022,ink,0,1.927,.813,{rx:pi/2})
  c.cyl(.052,.059,.022,glass,0,1.927,.834,{rx:pi/2})
  c.box(.288,.285,.11,carbon,0,1.468,.711,{r:.016})
  c.box(.239,.223,.026,seam,0,1.468,.768)
  c.box(.109,.028,.035,ink,0,1.471,.796)
  c.box(.363,.053,.462,steel,0,1.103,.937,{rx:.506})
  for(let j=0;j<10;j++)c.rod([-.14,.09+j*.095,1.21-j*.01],[.14,.09+j*.095,1.21-j*.01],.016,steel)
  for(let j=0;j<5;j++)c.box(.326,.024,.044,nickel,0,1.039+j*.042,1.107-j*.075)
  for(let i=0;i<4;i++){
    const g=c.at(0,0,0,pi/4+i*pi/2)
    g.cyl(.143,.187,.072,gold,0,.054,1.391)
    g.cyl(.184,.162,.025,carbon,0,.016,1.391)
    g.cyl(.072,.111,.058,copper,0,.099,1.391,{n:10})
    g.rod([0,.051,1.391],[0,1.757,.82],.042,carbon)
    g.rod([0,.119,1.37],[0,1.131,1.029],.063,gold)
    for(let j=0;j<6;j++)g.rod([0,.247+j*.154,1.326-.0515*j],[0,.267+j*.154,1.319-.0515*j],.066,0x80562b)
    for(const s of sides){
      g.rod([s*.31,.477,.753],[0,.314,1.309],.022,carbon)
      g.rod([s*.291,1.16,.763],[0,1.092,1.043],.025,seam)
      g.rod([s*.27,1.162,.72],[0,1.79,.865],.016,steel)
      g.rod([s*.145,1.16,.715],[s*.11,1.206,1.028],.014,nickel)
      g.rod([s*.11,1.206,1.028],[0,1.092,1.043],.014,nickel)
    }
    g.cyl(.105,.181,.423,carbon,0,1.596,.819,{n:4})
    g.box(.133,.133,.325,steel,0,1.853,.787,{r:0})
    g.cyl(.036,.029,.231,nickel,0,1.853,.914,{rz:pi/2,n:9})
    for(const a of sides){
      g.cyl(.061,.032,.105,carbon,a*.141,1.853,.914,{rz:-a*pi/2,n:9})
      g.cyl(.058,.032,.116,carbon,0,1.853+.087*a,.914,{rx:a<0?pi:0,n:9})
    }
    g.box(.048,.024,.031,i%2?amber:frost,0,1.853,.986)
  }
  antenna(c)
}

const solar=mat(0x213965,{roughness:.31,metalness:.23,emissive:0x060c21})
export function crew(c){
  // The docking tunnel's face at 2.451 meets the ISS collar in journey.js.
  courses(c,[[0,.095,.483,carbon,.538],[.094,.152,.538,steel],
    [.246,.884,.59,enamel],[1.121,.044,.601,nickel],[1.16,.123,.61,carbon],
    [1.283,.156,.66,flame],[1.439,.748,.672,enamel,.386],[1.44,.03,.678,nickel,.67],
    [2.187,.124,.386,chalk,.278],[2.311,.103,.277,carbon],[2.414,.037,.237,mint]],24)
  c.torus(.275,.025,nickel,0,2.397,0,{rx:pi/2,n:24})
  bell(c,.291,.155)
  for(let j=0;j<8;j++){
    const g=c.at(0,0,0,j*pi/4)
    const seated=j===0||j===1
    // Reinforced glazing follows the pressure cone. Recess a pair of tiny
    // helmeted crew inside the two larger forward windows.
    g.box(seated?.334:.257,seated?.316:.199,.052,seam,0,1.857,.523,{rx:-.366,r:.023})
    g.box(seated?.303:.232,seated?.276:.177,.048,carbon,0,1.858,.536,{rx:-.366,r:.018})
    g.box(seated?.273:.206,seated?.244:.15,.02,glass,0,1.865,.553,{rx:-.366})
    if(seated){
      g.blob(.081,enamel,0,1.89,.567,{detail:2,sz:.65})
      g.blob(.063,0x69411d,0,1.896,.601,{detail:2,sy:.76,sz:.437})
      g.blob(.019,white,-.022,1.915,.625,{detail:1,sy:.37})
      g.blob(.092,flame,0,1.797,.593,{detail:1,sy:.47,sz:.39})
    }else g.box(.145,.013,.016,0x6797c0,0,1.895,.555,{rx:-.366})
    g.box(.067,.041,.024,j%2?amber:frost,0,1.224,.621)
    g.box(.062,.042,.022,nickel,0,2.36,.278)
    // Deep blue photovoltaic tiles between pairs of silver structural rails.
    g.box(.355,.743,.053,solar,0,.675,.579,{r:0})
    for(let k=1;k<6;k++)g.box(.357,.012,.017,seam,0,.305+k*.124,.606)
    for(const s of sides)g.box(.013,.736,.017,nickel,.179*s,.675,.607)
    g.box(.009,.735,.016,seam,0,.675,.607)
    g.box(.075,.19,.048,steel,0,.22,.556)
    g.box(.091,.114,.091,carbon,0,.153,.596,{r:0})
    g.cyl(.067,.029,.092,nickel,0,.154,.656,{rx:pi/2,n:12})
    g.cyl(.054,.047,.019,carbon,0,.154,.699,{rx:pi/2,n:12})
  }
}

