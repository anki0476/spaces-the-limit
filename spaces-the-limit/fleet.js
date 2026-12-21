import * as T from 'three'
import {mat} from 'kit'
import {pi,tau,glow} from 'studio'
import {joint} from 'vessels'

// Distances are in launch-pad scene units. Engines share the y=0 datum.
// y,r,height describe an unpainted, unobstructed tank section for insignia.
const dark='#17283b'
const cross=(d,r)=>[[d,0,r],[-d,0,r],[0,d,r],[0,-d,r]]
const ring=(n,d,r)=>Array.from({length:n},(_,i)=>[d*Math.cos(tau*i/n),d*Math.sin(tau*i/n),r])
export const profiles={
  '01':{y:2.92,r:.197,height:1.04,color:dark,top:5.46,engines:[[0,0,.052],...ring(8,.14,.051)]},
  '02':{y:2.85,r:.362,height:1.03,color:dark,top:6.61,engines:[[0,0,.131],...cross(.285,.137)]},
  '03':{y:3.33,r:.226,height:.88,color:dark,top:5.94,engines:[[0,0,.196],...cross(.436,.168)]},
  '04':{y:2.82,r:.418,height:1.035,color:dark,top:6.56,engines:[...cross(.214,.132),[.659,0,.187],[-.659,0,.187]]},
  '05':{y:3.92,r:.358,height:.666,color:dark,top:6.08,engines:[[0,0,.23],...cross(.556,.169)]},
  '06':{y:3.156,r:.39,height:1.1,color:dark,top:6.18,engines:[[0,0,.121],...ring(6,.262,.111)]}
}

// A common finish and mechanical vocabulary, but different tank shapes,
// launch escape systems, skirts, staging collars, and nozzle arrangements.
const pearl=mat(0xf5f6f2,{roughness:.56,metalness:.06})
const tile=mat(0x151d2a,{roughness:.66})
const carbon=mat(0x323c4b,{roughness:.48,metalness:.2})
const iron=mat(0x626f7c,{roughness:.52,metalness:.21})
const alloy=mat(0xb9c5ce,{roughness:.37,metalness:.27})
const bright=mat(0xe4ecf3,{roughness:.3,metalness:.32})
const frost=glow(0x91f6ff,.98)
const copper=mat(0xb35c27,{roughness:.5,metalness:.17})
const tank=mat(0xe77a21,{roughness:.74})
const sand=mat(0xffb24e,{roughness:.58})
const foil=mat(0xffbe40,{roughness:.39,metalness:.29,flatShading:true})
const stainless=mat(0xdee5e8,{roughness:.28,metalness:.29,flatShading:true})
const brushed=mat(0xcdd6de,{roughness:.36,metalness:.29,flatShading:true})
const glass=mat(0x103146,{roughness:.08,metalness:.4})
const signs=[-1,1]

function stations(c,start,r,parts,n=24){
  for(const [end,m,rt=r] of parts){
    c.cyl(rt,r,end-start,m,0,(start+end)*.5,0,{n})
    r=rt;start=end
  }
}
function bands(c,r,parts,n=24){
  for(const [y,h,m] of parts)c.cyl(r,r,h,m,0,y,0,{n})
}
function radial(c,n,fn,angle=0){
  for(let i=0;i<n;i++)fn(c.at(0,0,0,angle+i*tau/n),i)
}
function ribs(c,r,y,h,m,n=56){
  radial(c,n,p=>p.box(.012,h,.008,m,0,y,r))
}
function seam(c,r,y,h,m){
  c.box(.032,h,.023,m,0,y,r)
  for(const k of [-.47,0,.47])c.box(.057,.029,.03,iron,0,y+k*h,r)
}
function access(c,r,y,m=alloy){
  c.box(.104,.129,.018,m,0,y,r)
  c.box(.081,.097,.016,carbon,0,y,r+.005)
  c.box(.065,.081,.016,m,0,y,r+.008)
  c.box(.043,.012,.012,frost,0,y+.022,r+.014)
}
function nozzle(c,r){
  const g=c.at(0,0,0,0,r)
  // Open sculpted lip, inner bore and stacked cooling channels.
  g.lathe([[.46,1.08],[.5,.86],[.74,.35],[.922,.036],[.936,0],[1,0],
    [1,.07],[.84,.412],[.632,.868],[.59,1.09]],carbon,0,0,0,{n:16})
  g.cyl(.52,.52,.1,tile,0,.992,0)
  g.add(new T.CylinderGeometry(.992,1.004,.049,16,1,true),alloy,0,.057,0)
  g.cyl(.61,.648,.346,iron,0,1.182,0)
  g.cyl(.758,.71,.23,alloy,0,1.462,0)
  for(const [y,rad,m] of [[.25,.931,iron],[.405,.87,iron],[.58,.788,iron],[.916,.666,alloy],[1.22,.68,copper]]){
    g.add(new T.CylinderGeometry(rad-.018,rad,.046,16,1,true),m,0,y,0)
  }
}
function engineDeck(c,id,count=profiles[id].engines.length){
  for(const [x,z,r] of profiles[id].engines.slice(0,count))nozzle(c.at(x,0,z),r)
}
function attach(c,r){
  // Leave a real circular hatch exposed when the upper stage clears.
  bands(c,r,[[joint-.033,.047,iron],[joint-.006,.012,carbon]])
  bands(c,r*.76,[[joint-.004,.01,alloy]])
  bands(c,r*.61,[[joint-.002,.008,carbon]])
  radial(c,8,g=>g.box(.065,.054,.013,bright,0,joint-.029,r))
}
function cage(c,n,r,lo,hi,rt=r,rod=.018){
  const point=(i,y,d)=>[Math.cos(i*tau/n)*d,y,Math.sin(i*tau/n)*d]
  for(let i=0;i<n;i++){
    c.rod(point(i,lo,r),point(i,hi,rt),rod,iron)
    c.rod(point(i,lo,r),point(i+1,hi,rt),rod*.64,alloy)
    c.rod(point(i+1,lo,r),point(i,hi,rt),rod*.59,iron)
  }
}
function plate(c,plan,depth,m){
  // A swept, double-sided airfoil in a radial vertical plane.
  const shape=new T.Shape()
  for(let i=0;i<plan.length;i++)shape[i?'lineTo':'moveTo'](plan[i][0],plan[i][1])
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth,bevelSegments:1,bevelSize:.005,bevelThickness:.004})
  g.translate(0,0,-depth*.5)
  c.add(g,m)
}
function wing(side,angle,r){
  return side(Math.cos(angle)*r,-Math.sin(angle)*r).at(0,0,0,angle)
}

// MOD 01 • Twin-stage narrow hull, black interstage and folded landing petals.
function slim(c,side){
  engineDeck(c,'01')
  stations(c,.077,.19,[[.118,iron,.196],[.262,carbon],[.324,tile,.197],
    [1.658,pearl],[1.752,tile],[3.591,pearl],[3.648,carbon],[4.23,tile],[joint,alloy]])
  bands(c,.2,[[.366,.029,iron],[1.77,.012,alloy],[2.278,.012,alloy],[3.51,.014,alloy],[4.227,.016,iron]])
  for(const a of signs)seam(c.at(0,0,0,a*pi/2),.2,2.418,2.31,carbon)
  for(let i=0;i<4;i++){
    const g=wing(side,i*pi/2,.201)
    plate(g,[[.19,.235],[.254,.21],[.239,.84],[.207,1.099],[.193,1.154]],.065,tile)
    g.rod([.245,.228,0],[.235,.84,0],.009,iron)
    g.cyl(.038,.036,.098,iron,.241,.215,0,{rx:pi/2,n:10})
    const fold=g.at(.197,3.652,0)
    fold.box(.078,.143,.11,carbon,0,0,0)
    for(let j=-1;j<=1;j++)fold.box(.012,.119,.01,alloy,.039,0,j*.033)
  }
  access(c.at(0,0,0,.28),.193,3.964,iron)
  attach(c,.201)
}
function slimNose(c){
  stations(c,joint,.197,[[4.742,pearl],[4.796,carbon],[4.868,pearl,.242],
    [5.071,pearl],[5.193,pearl,.224],[5.304,pearl,.187],[5.411,pearl,.099],[5.46,pearl,0]])
  radial(c,4,p=>{
    p.box(.091,.185,.016,carbon,0,4.979,.239)
    p.box(.083,.145,.014,glass,0,4.984,.244)
  },.4)
  bands(c,.2,[[4.693,.012,alloy]])
}

// MOD 02 • Retro lift vehicle. Arc sectors follow the facets of the barrel.
function rollMarks(c,r,from,to,rt=r,offset=0){
  for(let i=0;i<4;i++){
    c.add(new T.CylinderGeometry(rt+.002,r+.002,to-from,3,1,true,(i*6+offset)*tau/24,3*tau/24),tile,0,(from+to)/2,0)
  }
}
function heavy(c,side){
  engineDeck(c,'02')
  stations(c,.187,.376,[[.267,alloy,.362],[.719,pearl],[1.224,pearl],
    [1.701,pearl],[2.314,pearl],[3.408,pearl],[3.913,pearl],
    [4.03,tile],[4.122,pearl],[joint,pearl]])
  rollMarks(c,.362,.271,1.22)
  rollMarks(c,.362,3.418,4.03)
  bands(c,.367,[[.283,.042,carbon],[1.219,.024,iron],[1.676,.032,alloy],
    [2.156,.011,alloy],[3.405,.015,alloy],[3.905,.033,carbon],[4.21,.012,alloy]])
  ribs(c,.366,1.45,.427,alloy,72)
  radial(c,4,g=>{
    seam(g,.374,2.754,2.809,pearl)
    g.box(.07,.377,.038,alloy,0,3.628,.362)
    g.box(.046,.318,.029,pearl,0,3.644,.378)
  },-pi*.158)
  for(let i=0;i<4;i++){
    const f=wing(side,i*pi/2,.381)
    f.cyl(.116,.187,.404,pearl,.289,.423,0,{n:12})
    f.cyl(.019,.116,.304,pearl,.289,.777,0,{n:12})
    f.cyl(.191,.194,.049,alloy,.289,.218,0,{n:12})
    plate(f,[[.39,.236],[.566,.176],[.57,.289],[.399,.682]],.036,carbon)
    f.rod([.419,.623,0],[.559,.292,0],.01,alloy)
  }
  attach(c,.363)
}
function heavyNose(c){
  stations(c,joint,.362,[[4.512,pearl],[4.712,pearl,.248],[5.281,pearl],
    [5.402,tile],[5.846,pearl,.151],[5.879,carbon],[6.061,alloy],[6.221,pearl,.047]])
  rollMarks(c,.362,4.512,4.712,.248,3)
  rollMarks(c,.248,4.712,4.867)
  rollMarks(c,.248,5.281,5.402)
  bands(c,.252,[[4.867,.013,iron],[5.158,.011,alloy]])
  ribs(c,.25,4.92,.093,alloy,48)
  ribs(c,.25,5.241,.082,alloy,48)
  radial(c,4,g=>{
    access(g,.249,5.01,pearl)
    g.box(.05,.076,.016,pearl,0,5.976,.151)
  },.46)
  bands(c,.153,[[5.905,.014,iron]])
  // Taper smoothly into an open launch-escape truss.
  cage(c,4,.077,6.177,6.317,.035,.008)
  stations(c,6.279,.031,[[6.323,iron,.043],[6.349,alloy,.028],[6.566,pearl,.024],[6.587,iron,.014],[6.61,alloy,0]],12)
}

// MOD 03 • Four tapered strap-ons with canted noses and a lattice interstage.
function caravan(c,side){
  const {engines}=profiles['03']
  engineDeck(c,'03',1)
  stations(c,.272,.272,[[.601,copper],[1.976,carbon,.248],[2.53,pearl,.226],[3.814,pearl],
    [3.897,iron],[4.058,tile,.185],[4.079,iron,.226],[joint,tank]])
  cage(c,10,.223,3.895,4.058,.223,.009)
  bands(c,.229,[[2.739,.012,alloy],[3.803,.017,carbon],[4.115,.012,copper]])
  for(const a of signs)seam(c.at(0,0,0,a*pi/2),.225,3.195,1.191,alloy)
  for(const [x,z,r] of engines.slice(1)){
    const g=side(x,z).at(x,0,z,Math.atan2(x,z))
    nozzle(g,r)
    stations(g,.207,.23,[[.291,copper,.231],[.611,tank,.213],[1.076,iron,.198],
      [2.027,pearl,.142],[2.36,pearl,.092],[2.61,pearl,.018],[2.638,alloy,0]],14)
    bands(g,.218,[[.614,.018,carbon]],14)
    bands(g,.201,[[1.073,.018,alloy]],14)
    bands(g,.148,[[1.977,.014,alloy]],14)
    g.box(.094,.053,.022,carbon,0,1.025,.191)
    g.box(.076,.017,.018,frost,0,1.025,.206)
    g.box(.093,.045,.024,copper,0,.528,.214)
    for(const k of signs){
      g.box(.079,.07,.034,carbon,k*.104,.308,.199)
      g.rod([k*.068,2.147,-.111],[k*.033,2.5,-.234],.018,iron)
      g.rod([k*.071,1.098,-.169],[k*.06,1.275,-.251],.016,iron)
    }
    g.box(.105,.132,.139,alloy,0,2.177,-.18)
    g.rod([0,.612,.22],[0,2.193,.12],.011,alloy)
    plate(g.at(0,0,0,-pi/2),[[.18,.219],[.296,.184],[.224,.48]],.018,iron)
  }
  attach(c,.23)
}
function caravanNose(c){
  stations(c,joint,.226,[[4.381,tank],[4.864,pearl],[5.003,iron],
    [5.085,pearl,.321],[5.531,pearl],[5.726,pearl,.27],[5.861,pearl,.15],[5.918,pearl,.08],[5.94,pearl,0]],16)
  bands(c,.23,[[4.401,.011,copper],[4.579,.017,iron]],16)
  bands(c,.323,[[5.095,.012,alloy],[5.519,.01,alloy]],16)
  radial(c,4,p=>{
    p.box(.026,.418,.01,alloy,0,5.306,.322)
    p.box(.052,.098,.014,carbon,0,5.158,.323)
    p.box(.037,.054,.016,sand,0,5.168,.328)
    p.box(.034,.073,.015,copper,0,4.711,.224)
  },.863)
}

// MOD 04 • Long cryogenic orange tank with external feed pipe and a pair
// of segmented solid motors. The common stage break hides in the upper band.
function cryo(c,side){
  const {engines}=profiles['04']
  engineDeck(c,'04',4)
  stations(c,.182,.353,[[.308,alloy,.414],[.709,pearl,.418],[.794,sand],
    [3.417,tank],[3.475,sand],[4.044,tank],[4.102,sand],[joint,tank]])
  bands(c,.422,[[.323,.032,iron],[.713,.014,copper],[3.387,.014,copper],[4.25,.011,copper]])
  ribs(c,.421,3.761,.55,copper,72)
  radial(c,2,g=>{
    g.rod([0,.344,.45],[0,3.646,.45],.021,sand)
    g.rod([0,.344,.45],[0,.282,.361],.032,alloy)
    g.rod([0,3.646,.45],[0,3.75,.402],.032,sand)
    for(let i=0;i<10;i++)g.box(.071,.022,.069,i===0?iron:copper,0,.447+i*.336,.439)
    access(g,.42,.479)
  },1.105)
  radial(c,6,g=>{
    g.box(.081,.169,.041,alloy,0,.335,.409)
    g.box(.064,.06,.047,carbon,0,.29,.417)
  })
  for(const [x,z,r] of engines.slice(4)){
    const p=side(x,z).at(x,0,z,Math.sign(x)*pi/2)
    nozzle(p,r)
    stations(p,.235,.257,[[.49,pearl,.202],[3.68,pearl],[3.72,carbon],
      [3.834,pearl,.178],[4.056,pearl,.084],[4.182,tank,.024],[4.199,copper,0]],16)
    for(const y of [.528,.684,.819,.938]){
      bands(p,.206,[[y,.058,tank],[y+.047,.022,carbon]],16)
    }
    for(const y of [1.119,1.706,2.268,2.839,3.426]){
      bands(p,.204,[[y,.021,carbon],[y+.081,.012,alloy]],16)
    }
    bands(p,.206,[[3.561,.099,0xffdb9e]],16)
    for(const a of signs){
      p.box(.096,.131,.03,iron,a*.081,.338,.22)
      p.rod([a*.101,.803,-.14],[a*.093,.909,-.286],.017,alloy)
      p.rod([a*.121,3.413,-.126],[a*.095,3.453,-.269],.017,alloy)
    }
    p.box(.083,.101,.104,copper,0,3.515,-.233)
    p.box(.169,.128,.104,iron,0,1.224,-.232)
    p.box(.042,2.29,.018,alloy,0,2.281,.196)
  }
  attach(c,.423)
}
function cryoNose(c){
  stations(c,joint,.418,[[4.45,tank],[4.983,tank,.265],
    [5.199,pearl],[5.304,alloy,.323],[6.014,pearl],
    [6.209,pearl,.285],[6.403,pearl,.19],[6.518,pearl,.096],[6.56,pearl,.007]])
  bands(c,.269,[[4.984,.026,copper],[5.053,.011,iron],[5.194,.016,iron]])
  bands(c,.326,[[5.312,.014,alloy],[5.995,.011,alloy]])
  radial(c,4,g=>{
    g.rod([.007,4.357,.413],[.007,4.52,.385],.018,alloy)
    g.box(.054,.076,.019,copper,0,4.401,.417)
    g.box(.041,.034,.024,pearl,0,4.38,.42)
    g.box(.009,.647,.008,alloy,0,5.666,.322)
    g.box(.039,.032,.012,iron,0,5.373,.322)
  },.72)
}

// MOD 05 • Pressurised tanks inside a load-bearing cage. Open bays let
// daylight through the interstage and the crown of the transfer bus.
function lattice(c,side){
  const {engines}=profiles['05']
  engineDeck(c,'05',1)
  stations(c,.3,.337,[[.39,alloy,.374],[.466,iron],[.576,pearl],[.621,carbon,.349]])
  c.cyl(.091,.15,3.021,iron,0,2.063,0)
  for(let i=0;i<3;i++){
    const y=.596+i*.989
    cage(c,8,.366,y,y+.661,.366,.019)
    cage(c,8,.347,y+.698,y+.956,.347,.012)
    bands(c,.379,[[y,.053,carbon],[y+.659,.056,iron],[y+.698,.023,alloy],[y+.97,.054,iron]],16)
    if(i<2){
      c.blob(.326,foil,0,y+.345,0,{detail:2,sy:1.04})
      bands(c,.328,[[y+.348,.018,copper]],20)
    }
    else {
      c.blob(.302,foil,0,y+.354,0,{detail:2,sy:1.07})
      c.cyl(.217,.15,.242,carbon,0,y+.847,0)
    }
    bands(c,.309,[[y+.773,.034,copper],[y+.908,.024,alloy]],16)
  }
  stations(c,3.543,.347,[[3.582,alloy,.358],[4.276,pearl],[joint,carbon]])
  radial(c,2,p=>access(p,.357,3.862),1.558)
  bands(c,.365,[[3.594,.015,iron],[4.263,.019,alloy]])
  for(const [x,z,r] of engines.slice(1)){
    const p=side(x,z).at(x,0,z,Math.atan2(x,z))
    nozzle(p,r)
    stations(p,.22,.225,[[.425,pearl,.184],[2.794,pearl],[2.86,carbon],
      [3.068,pearl,.113],[3.2,pearl,.056],[3.246,alloy,.014]],16)
    for(const y of [.453,.551,.651,.763,1.067,1.413,1.893,2.313,2.646]){
      bands(p,.189,[[y,y===2.646?.054:.026,y===1.067||y===1.893?alloy:carbon]],16)
    }
    for(const y of [.555,1.566,2.585]){
      p.box(.133,.106,.102,iron,0,y,-.196)
      for(const sign of signs)p.rod([sign*.069,y-.145,-.146],[sign*.126,y,-.205],.013,alloy)
    }
    p.box(.026,1.658,.021,alloy,0,1.683,.183)
  }
  attach(c,.362)
}
function latticeNose(c){
  cage(c,6,.34,joint,4.628,.198,.019)
  cage(c,6,.198,4.628,4.918,.338,.019)
  stations(c,joint,.151,[[4.466,carbon,.122],[4.518,copper],[4.716,iron,.171],[4.919,carbon,.22]])
  bands(c,.214,[[4.606,.061,foil],[4.66,.022,alloy]])
  stations(c,4.879,.233,[[4.965,iron,.369],[5.045,carbon],[5.638,pearl],[5.709,carbon],
    [5.904,pearl,.286],[5.926,iron,.279],[6.044,pearl,.178],[6.08,iron,.155]],16)
  c.cyl(.121,.121,.017,tile,0,6.078,0)
  radial(c,4,g=>{
    g.box(.041,.422,.026,iron,0,5.338,.366)
    for(const y of [5.122,5.499])g.box(.132,.079,.064,alloy,0,y,.366)
    g.box(.072,.029,.016,frost,0,5.492,.397)
  },.765)
}

// MOD 06 • Welded stainless rings, heat tiles and swept control surfaces.
function steelHull(c,start,stop){
  const steps=Math.round((stop-start)/.205)
  for(let i=0;i<steps;i++){
    const a=start+(stop-start)*i/steps
    const b=start+(stop-start)*(i+1)/steps
    c.cyl(.39,.39,b-a,i%3===1?brushed:stainless,0,(a+b)*.5,0,{n:24})
    bands(c,.391,[[a,.006,iron]])
  }
  // Heat shield wraps the windward half.
  c.add(new T.CylinderGeometry(.395,.395,stop-start,10,1,true,7*tau/24,10*tau/24),iron,0,(start+stop)*.5,0)
}
function starship(c,side){
  engineDeck(c,'06')
  stations(c,.159,.366,[[.249,carbon,.394],[.318,iron]])
  steelHull(c,.318,2.537)
  stations(c,2.537,.39,[[3.785,stainless]])
  steelHull(c,3.785,joint)
  bands(c,.399,[[2.507,.023,alloy],[3.788,.014,iron]])
  radial(c,4,p=>access(p,.391,2.186,bright),.317)
  radial(c,4,p=>p.box(.124,.073,.016,iron,0,.517,.39),pi/4)
  ribs(c,.392,3.882,.129,iron,64)
  for(const sign of signs){
    const g=wing(side,sign===1?0:pi,.531)
    plate(g,[[.336,.209],[.851,.028],[.843,.71],[.409,1.68],[.36,1.735]],.083,iron)
    plate(g,[[.366,.247],[.821,.084],[.812,.686],[.401,1.576]],.091,bright)
    g.cyl(.042,.087,1.66,alloy,.399,1.027,0,{n:10})
    g.rod([.405,.219,0],[.405,1.742,0],.025,iron)
    const fin=wing(side,sign===1?0:pi,.502)
    plate(fin,[[.362,3.821],[.724,3.815],[.716,4.007],[.39,4.277]],.051,iron)
    plate(fin,[[.366,3.853],[.707,3.845],[.697,3.995],[.395,4.239]],.065,alloy)
    for(const angle of [-.37,.37]){
      const p=g.at(0,0,0,angle)
      p.cyl(.047,.058,.369,carbon,.389,3.745,0,{n:8})
      p.cyl(.01,.047,.112,iron,.39,3.983,0,{n:8})
    }
    seam(c.at(0,0,0,sign*1.33),.39,2.262,2.378,alloy)
  }
  attach(c,.395)
}
function starshipNose(c,side){
  steelHull(c,joint,5.122)
  stations(c,5.122,.39,[[5.542,stainless,.36],[5.807,stainless,.293],[6.013,alloy,.188],
    [6.126,carbon,.1],[6.18,tile,.016]])
  radial(c,2,g=>g.rod([0,5.03,.386],[0,5.775,.304],.019,iron),1.532)
  for(let i=0;i<5;i++){
    const r=.393-i*.005
    c.add(new T.CylinderGeometry(r,r+.004,.045,8,1,true,-tau/6,tau/3),tile,0,5.08+.085*i,0)
    for(let j=-3;j<=3;j++)c.at(0,0,0,j*tau/24).box(.006,.046,.007,iron,0,5.08+.085*i,r+.002)
  }
  for(const a of [0,pi]){
    const g=wing(side,a,.407)
    plate(g,[[.31,5.454],[.613,5.374],[.603,5.556],[.242,5.884]],.047,carbon)
    plate(g,[[.32,5.468],[.591,5.401],[.581,5.544],[.251,5.848]],.052,bright)
    g.rod([.365,5.416,0],[.251,5.911,0],.032,iron)
  }
}

// A side context allows the hangar to detach boosters and fins for its
// technical view. In ordinary flight these use the same batch as the hull.
const cores=[slim,heavy,caravan,cryo,lattice,starship]
const noses=[slimNose,heavyNose,caravanNose,cryoNose,latticeNose,starshipNose]
export function drawCore(c,id,side=()=>c){
  cores[Number(id)-1](c,side)
}
export function drawNose(c,id,side=()=>c){
  const relative=(x,z)=>side(x,z).at(0,-joint,0)
  noses[Number(id)-1](c.at(0,-joint,0),relative)
}
