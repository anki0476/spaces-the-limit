import * as T from 'three'
import {pi,tau,letters,tube} from 'studio'
import {mat} from 'kit'
const porcelain=mat(0xebe6dd,{side:T.DoubleSide})
const glass=mat(0x245570,{metalness:.19,roughness:.22,emissive:0x133e52,emissiveIntensity:.32})
const flat={r:0}
import {model} from 'hardware'
import {white,chalk,seam,steel,ink,tyre,flame,rust,ochre,mint,lamp,signal,windowBlue,sides,slab,octagon,rail,stairs,chevrons,ring,bollard,drum} from 'forms'
import {base as floor} from 'civic'

// Eight folding blast shields on the test berth surround the return capsule.
function berth(c){
  const pad=c.at(15.51,2.58,-4.15,-.26,.95)
  for(const [r,y,h,m,b] of [[2.77,.123,.256,ink,2.97],[3.04,.33,.198,steel,2.77],[3.05,.456,.065,flame],[3.077,.569,.154,chalk],[2.705,.651,.024,seam],[2.574,.669,.023,0xaeb1ae]])
    drum(pad,r,y,h,m,8,b)
  for(let j=0;j<8;j++){
    const e=pad.at(0,.68,0,j*pi/4)
    const open=j<2||j>=7
    for(const s of sides){
      e.box(.158,.148,.24,steel,.7*s,.032,2.665)
      e.cyl(.082,.082,.21,flame,.7*s,.096,2.665,{rz:pi/2})
    }
    e.box(1.68,open?.073:.86,open?.574:.105,white,0,open?.084:.525,open?2.934:2.73,{rx:open?-.25:.136})
    e.box(.831,.054,.051,mint,0,.001,2.561)
    for(const s of sides){
      e.box(.218,.029,.054,ink,s*.49,.03,2.479,flat)
      e.box(.134,.034,.052,lamp,s*.49,.04,2.476,flat)
      if(!open){
        e.box(.073,.684,.11,seam,s*.528,.526,2.742,{rx:.136,r:0})
        e.box(.44,.092,.145,flame,s*.39,.828,2.77,{rx:.136,r:0})
      }
    }
  }
  const ship=pad.at(0,.676,0)
  for(const [r,y,h,m,b] of [[1.07,.249,.34,ink,.94],[1.278,.498,.269,steel,1.14],[.943,1.469,1.68,chalk,1.268],[.604,2.803,1,white,.943],[.56,3.35,.124,ink,.604],[.408,3.568,.316,seam,.564],[.234,3.819,.186,chalk,.409],[.052,3.956,.088,white,.235]])drum(ship,r,y,h,m,16,b)
  for(const [r,y,h,m,b] of [[1.286,.555,.046,ink],[1.254,.703,.104,flame,1.269],[1.168,1.206,.035,seam,1.18],[.961,2.29,.049,seam,.97],[.777,2.8,.036,steel,.79],[.545,3.439,.051,steel,.563]])
    drum(ship,r,y,h,m,16,b)
  for(let i=0;i<4;i++){
    const g=ship.at(0,0,0,i*pi/2+.74)
    const shape=new T.Shape()
    shape.moveTo(.99,.388);shape.lineTo(1.564,.388);shape.lineTo(1.292,1.8);shape.lineTo(1.09,2.194);shape.lineTo(.917,2.16);shape.closePath()
    g.add(new T.ExtrudeGeometry(shape,{depth:.496,bevelEnabled:true,bevelSegments:1,bevelSize:.076,bevelThickness:.085}),steel,0,0,-.248)
    g.cyl(.214,.288,.288,ink,1.212,.166,0)
    g.box(.113,.54,.063,ink,0,3.073,.674,{rx:-.32})
    g.box(.115,.046,.065,mint,0,2.819,.77)
    // Glazing set into an inclined recess above each hatch.
    g.box(.476,.275,.069,ink,0,2.564,.836,{rx:-.33,r:.029})
    for(const s of sides){
      g.box(.183,.191,.058,glass,s*.106,2.565,.854,{rx:-.33,r:.021})
    }
    const hatch=g.at(0,0,0,pi/4)
    for(const s of sides)hatch.box(.024,.597,.031,seam,s*.309,1.756,1.035,{rx:-.19,r:0})
    if(i%2===0){
      hatch.box(.493,.7,.072,seam,0,1.706,1.052,{rx:-.194,r:.06})
      hatch.box(.414,.598,.069,white,0,1.715,1.088,{rx:-.194,r:.045})
      hatch.cyl(.124,.124,.065,ink,0,1.805,1.098,{rx:pi/2-.19,n:12})
      hatch.cyl(.092,.092,.054,glass,0,1.806,1.123,{rx:pi/2-.19,n:12})
      hatch.box(.176,.044,.043,flame,0,1.546,1.165,flat)
    }else for(let j=0;j<4;j++)hatch.box(.407,.066,.047,steel,0,1.498+j*.093,1.113-j*.018,{rx:-.19,r:0})
    g.box(.057,.984,.31,ink,1.521,1.068,0,{rz:.19,r:.024})
    for(let j=0;j<4;j++)g.box(.045,.05,.246,seam,1.589-j*.016,.859+j*.086,0,{rz:.19,r:0})
    g.box(.067,.096,.469,flame,1.608,.601,0,{rz:.19,r:.019})
    for(const s of sides)g.box(.152,.046,.203,flame,s*.239,.028,2.152,flat)
  }
  ring(ship,1.942,.021,.014,white,8)
}
function cylinderBay(c,x,z){
  const p=c.at(x,1.855,z,-.85)
  p.box(1.079,.644,1.95,steel,0,.248,0);p.box(.82,.108,1.981,seam,0,.424,0)
  for(const [top,y,h,m] of [[.573,0,1.97,white],[.579,0,.61,flame],[.525,1.036,.153,seam],[.392,1.124,.047,steel],[.3,1.159,.031,mint],[.584,-.89,.082,steel]]){
    p.cyl(top,top,h,m,0,1.011,y,{rx:pi/2,n:12})
  }
  for(const s of sides){
    p.box(.028,.184,1.01,steel,s*.569,1.022,0,{r:0})
    p.box(.574,.052,.147,steel,0,1.014,s*1.179,{rx:pi/2,r:.015})
    p.cyl(.591,.591,.082,seam,0,1.013,s*.71,{rx:pi/2,n:12})
    p.box(.052,.209,.238,ink,s*.571,.454,.696,flat)
    p.box(.091,.092,.161,flame,s*.571,.519,.696,flat)
    p.box(.383,.052,.065,steel,0,1.548,s*.357,flat)
  }
  p.cyl(.141,.141,.086,steel,0,1.011,1.174,{rx:pi/2,n:10})
  p.cyl(.075,.075,.097,white,0,1.011,1.187,{rx:pi/2,n:10})
}
function lab(c){
  const g=c.at(14.027,1.84,2.321,-.586)
  for(const [r,y,h,m,b] of [[1.97,.16,.304,steel],[2.145,.634,.668,tyre],[2.17,1.064,.211,windowBlue],[2.254,1.213,.094,mint],[2.306,1.36,.198,white],[2.041,1.61,.32,chalk,2.306],[1.264,1.8,.071,steel],[.684,1.945,.221,seam,1.225],[.646,2.059,.048,white]])drum(g,r,y,h,m,8,b)
  for(let j=0;j<8;j++){
    const p=g.at(0,0,0,j*pi/4)
    p.box(1.513,.668,.163,chalk,0,.636,1.986,{r:.063})
    p.box(.918,.05,.07,steel,0,.412,2.052)
    p.box(.169,.193,.14,seam,.78,1.055,1.978)
    p.box(.03,.225,.057,seam,0,1.062,2.004,flat)
    if(j%2===0){
      p.box(.907,.091,.454,flame,0,1.742,1.846,{rx:.405,r:.03})
      p.box(.88,.154,.075,flame,0,1.489,2.084)
    }
    for(const s of sides){
      p.cyl(.119,.177,.346,seam,s*.618,.197,1.729,{n:8})
      p.box(.088,.189,.041,steel,s*.586,.615,2.065)
    }
  }
  // The flight deck skylight occupies the raised octagonal roof recess.
  drum(g,1.154,1.886,.119,ink,8)
  drum(g,.682,2.097,.334,glass,8,1.113)
  drum(g,.654,2.258,.051,seam,8)
  drum(g,.588,2.291,.033,windowBlue,8)
  drum(g,.23,2.322,.046,flame,4)
  for(let i=0;i<8;i++){
    const spoke=g.at(0,0,0,i*pi/4)
    spoke.rod([.239,2.27,.595],[.42,1.952,1.029],.025,chalk)
    if(i%2===0)continue
    // Four inset vent panels on the sloped fairings.
    for(let j=0;j<6;j++)spoke.box(.064,.069,.281,steel,(j-2.5)*.087,1.618,2.016,{rx:.831,r:0})
  }
  g.box(1.352,.924,.207,steel,0,.712,2.098,{r:.075})
  g.box(1.053,.851,.22,ink,0,.676,2.175)
  g.box(1.432,.14,.504,flame,0,1.138,2.32)
  for(const s of sides)g.box(.473,.617,.132,windowBlue,s*.255,.72,2.233)
  g.box(.96,.04,.05,mint,0,.982,2.357)
  g.box(1.841,.155,1.885,seam,0,.082,2.769)
  stairs(g.at(0,.146,2.325),3,1.17,.083,.136)
  for(const s of sides)rail(g,[s*.874,2.16],[s*.874,3.632],.159)
  stairs(g.at(0,-2.132,3.71),18,1.056,.127,.113)
  // Telescope turret with an illuminated glazed band.
  const tower=c.at(11.949,1.837,.211)
  for(const [r,y,h,m,b] of [[.886,.182,.354,steel,.96],[.62,.628,.542,chalk,.886],[.683,.958,.126,flame],[.48,1.42,.808,white],[.52,1.857,.129,rust],[.857,2.196,.552,chalk,.516],[.88,2.596,.274,windowBlue],[.91,2.742,.095,mint],[.951,2.926,.278,white],[.574,3.273,.43,chalk,.947],[.32,3.546,.112,white,.574]])drum(tower,r,y,h,m,10,b)
  tower.box(.346,.152,.424,flame,-.288,3.423,.458,{rx:.59})
  tower.cyl(.022,.041,.648,seam,0,3.887,0)
  tower.blob(.049,signal,0,4.22,0)
  for(let j=0;j<10;j++){
    const e=tower.at(0,0,0,j*pi/5)
    e.box(.036,.27,.079,seam,0,2.586,.843,flat)
    e.box(.153,.049,.043,steel,0,2.913,.905,flat)
    if(j%2===0)e.box(.128,.33,.033,seam,0,1.453,.456,flat)
  }
  drum(tower,.344,3.644,.103,steel,10)
  for(const s of sides){
    tower.cyl(.016,.021,.324,seam,s*.212,3.838,0,{n:7})
    tower.box(.067,.116,.063,white,s*.212,3.95,0,flat)
  }
  for(let j=0;j<4;j++){
    const rad=pi/4+j*pi/2
    const g2=g.at(0,0,0,rad)
    g2.box(.851,.269,.064,steel,0,.659,2.087,{r:.014})
    for(const u of [-1,0,1])g2.box(.722,.021,.026,seam,0,.653+.071*u,2.123,{r:0})
  }
  const hub=c.at(17.33,1.85,.256,-.828)
  for(const z of [-1.08,0,1.08]){
    hub.cyl(.959,.959,1.039,white,0,.871,z,{rx:pi/2,n:8,ry:pi/8})
    hub.cyl(.981,.981,.104,z===1.08?flame:seam,0,.871,z+.5,{rx:pi/2,n:8})
    hub.box(1.08,.101,.823,ink,0,1.817,z)
    for(let k=-2;k<=2;k++)hub.box(.96,.011,.013,seam,0,1.901,z+k*.132,flat)
    for(const s of sides){
      hub.box(.063,.459,.708,windowBlue,s*.895,.934,z)
      hub.box(.36,.04,.716,steel,s*.248,1.876,z)
    }
  }
  hub.box(1.31,1.038,1.614,steel,0,.631,2.056)
  for(let j=0;j<4;j++)hub.box(1.336,.115,.101,mint,0,1.078,1.766+j*.296)
  cylinderBay(c,10.36,-2.74);cylinderBay(c,11.20,-1.694)
  for(const k of [0,.108])tube(c,[[15.503,1.919,3.69+k],[16.573,1.874,4.204+k],[17.436,1.905,3.985+k],[18.75,1.871,1.608+k],[18.28,1.924,1.12+k],[17.84,1.967,.55+k]],.033,ink,26)
}
export function dish(c,root,x,y,z,s=1){
  const base=c.at(x,y,z,0,s)
  drum(base,.407,.086,.155,steel,8,.519)
  drum(base,.116,.382,.492,seam,8,.283)
  drum(base,.276,.661,.141,ink)
  const antenna=model(root,p=>{
    const q=p.at(0,0,0,0,s)
    q.box(.18,.415,.215,seam,0,.031,0)
    const profile=[[.024,.01],[.186,.032],[.388,.098],[.542,.21],[.546,.26],[.358,.13],[.191,.068],[.01,.04]]
    q.lathe(profile,porcelain,0,.068,.097,{rx:.978,n:18})
    for(let j=0;j<3;j++){
      const a=tau*j/3
      q.rod([.527*Math.cos(a),.206+.44*Math.sin(a),.3-.286*Math.sin(a)],[0,.458,.665],.017,steel)
    }
    q.blob(.076,flame,0,.456,.664)
  })
  antenna.position.set(x,y+s*.702,z)
  return t=>antenna.rotation.y=-.68+Math.sin(t*.37+x)*.89
}
export function tunnel(c,x,y,z,angle,s=1){
  const g=c.at(x,y,z,angle,s)
  g.box(2.16,1.409,1.073,steel,0,.665,-.38,{r:.28})
  g.box(2.022,1.362,.961,seam,0,.648,-.137,{r:.25})
  g.box(1.819,1.192,.579,ink,0,.576,.116,{r:.192})
  g.box(1.734,1.179,.11,tyre,0,.525,.361,{r:.043})
  g.box(1.758,.119,.196,flame,0,1.152,.376)
  g.box(1.273,.049,.07,lamp,0,1.055,.419)
  g.box(2.332,.087,1.306,0x8a8b88,0,.036,.984,{r:.022})
  for(const k of sides){
    g.box(.09,.569,.093,steel,.973*k,.263,.445)
    g.box(.041,.216,.036,lamp,.976*k,.39,.502)
  }
  for(let j=0;j<5;j++)g.box(1.576,.025,.021,steel,0,.185+j*.14,.424,{r:0})
  chevrons(g,0,.096,1.459,2.06,.126)
}
export function outpost(c,root){
  berth(c);lab(c)
  tunnel(c,9.532,floor,3.827,-.785,.84)
  const sweep=[dish(c,root,6.034,1.819,-14.173,.943),dish(c,root,16.876,1.845,3.558,1.046),dish(c,root,-6.264,-.238,1.264,.87)]
  return t=>sweep.forEach(f=>f(t))
}
