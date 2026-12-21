import * as T from 'three'
import {pi,tube} from 'studio'
import {model} from 'hardware'
import {white,chalk,seam,steel,ink,tyre,flame,rust,ochre,mint,lamp,signal,windowBlue,sides,slab,octagon,rail,stairs,chevrons,ring,bollard,drum} from 'forms'
import {base as floor} from 'civic'
import {serviceTower,launchApron,manifold} from 'range'

export function tower(c,root){
  const x=-2.29,z=-1.85,yaw=Math.atan2(-x,-z)
  const frame=c.at(x,1,z,yaw),levels=[0,.81,1.57,2.31,3.05,3.79,4.53,5.27,5.92]
  for(let j=0;j<levels.length;j++){
    const y=levels[j],r=j<2?.649-.13*j:.399
    frame.box(r*2+.1,.076,r*2+.1,steel,0,y,0,{r:.012})
    frame.box(r*2+.08,.018,r*2+.08,seam,0,y+.049,0,{r:0})
    if(!j)continue
    const lo=levels[j-1],a=j<3?.649-.13*(j-1):.399
    for(let i=0;i<4;i++){
      const g=frame.at(0,0,0,i*pi/2)
      g.rod([a,lo,a],[r,y,r],.067,steel)
      g.rod([-a,lo,a],[r,y,r],.032,seam)
      g.rod([a,lo,a],[-r,y,r],.032,steel)
      g.rod([r,y-.11,r],[-r,y-.11,r],.021,steel)
      if(i===1||i===3)g.box(.085,.065,.025,lamp,0,y,r+.053)
    }
  }
  frame.box(.28,5.86,.31,ink,0,2.935,0)
  serviceTower(frame,levels)
  const arms=[2.82,4.09,5.42].map((y,i)=>{
    const len=2.18
    const arm=model(root,g=>{
      g.cyl(.157,.157,.43,steel,0,0,0)
      g.box(.27,.071,len,flame,0,-.09,len/2)
      for(const side of sides){
        const u=side*.127
        g.box(.047,.042,len,flame,u,.098,len/2,{r:0})
        for(let k=0;k<8;k++)g.rod([u,k%2?.09:-.09,k*len/8],[u,k%2?-.09:.09,(k+1)*len/8],.023,rust)
      }
      g.box(.25,.155,.16,steel,0,.01,len-.03)
      tube(g,[[0,0,.02],[0,-.18,.46],[0,-.31,1.16],[0,-.16,len-.1]],.037,seam)
      for(const side of sides){
        g.box(.019,.027,len,ochre,.13*side,.133,len/2,{r:0})
        for(const k of [1,4,7])g.box(.025,.204,.045,flame,.14*side,0,k*len/8,{r:0})
        g.box(.061,.24,.105,ink,side*.136,-.025,len-.119,{r:0})
      }
      tube(g,[[.08,0,.02],[.08,-.2,.46],[.08,-.38,1.16],[.08,-.116,len-.067]],.021,rust)
    })
    arm.position.set(x+.437*Math.sin(yaw),1+y,z+.437*Math.cos(yaw))
    return arm
  })
  return u=>arms.forEach((a,i)=>a.rotation.y=yaw+u*(1.47+i*.09))
}
export function deck(c){
  const block=c.at(0,0,0,-pi/4)
  const shape=octagon(3.05,3.05,.86)
  slab(block,octagon(3.63,3.63,1.15),-.31,.875,seam,.83)
  slab(block,shape,.846,.943,steel)
  slab(block,shape,.944,.993,chalk)
  for(let i=0;i<4;i++){
    const edge=block.at(0,0,0,i*pi/2)
    edge.box(1.54,.87,.1,ink,0,.121,3.51,{rx:-.47,r:.025})
    if(i===0||i===3)edge.box(1.07,.051,.1,lamp,0,.429,3.414)
    for(const sign of sides){
      const x=1.44*sign
      edge.box(1.14,1.27,.3,chalk,x,.267,3.31,{rx:-.448,r:.035})
      for(let j=-1;j<=1;j++)edge.box(.055,1.09,.11,steel,x+j*.17,.26,3.487,{rx:-.448,r:.008})
      rail(edge,[sign*.89,2.995],[sign*2.18,2.995],1)
      edge.box(.027,.009,1.24,seam,x,1,2.36,{r:0})
      edge.box(.025,.009,2.96,seam,sign*2.08,1,0,{r:0})
    }
    if(i===0||i===3)stairs(edge.at(0,-.242,3.05),10,1.36,.124,.108)
    else rail(edge,[-.91,3.01],[.91,3.01],1)
    const corner=c.at(0,0,0,i*pi/2)
    rail(corner,[-.595,3.676],[.595,3.676],1,.18)
    for(const s of sides)bollard(corner,s*.5,1,3.665)
    corner.box(.26,1.23,.2,steel,0,.312,4.052,{rx:-.424})
    for(let j=0;j<9;j++)corner.box(.24,.03,.034,seam,0,-.16+j*.118,4.398-j*.053,{r:0})
  }
  slab(block,octagon(1.85,1.85,.32),.995,1.005,steel)
  slab(block,octagon(1.64,1.64,.27),1.004,1.008,ink)
  launchApron(block)
  for(let i=0;i<4;i++){
    const g=block.at(0,0,0,pi*i/2)
    chevrons(g,0,1.002,1.745,2.95,.146)
    g.box(1.08,.009,.047,white,0,1.015,1.538,{r:0})
    g.box(.044,.009,.51,ochre,0,1.005,2.41,{r:0})
    for(const s of sides)g.box(.31,.013,.061,white,s*1.2,1.009,1.97,{r:0})
  }
  for(const s of sides){
    c.box(.112,.012,1.32,steel,s*2.255,1.007,0,{r:0})
    c.box(.058,.012,1.12,mint,s*2.255,1.017,0,{r:0})
  }
  ring(c,1.378,.053,1.016,white);ring(c,1.27,.018,1.016,flame)
  ring(c,.81,.029,1.019,ochre)
}
export function tank(c,x,z){
  const g=c.at(x,-.25,z)
  g.box(1.59,.092,1.59,seam,0,.03,0)
  g.blob(.677,chalk,0,.996,0,{detail:3,sy:.952})
  for(let i=0;i<8;i++){
    const edge=g.at(0,0,0,i*pi/4)
    edge.cyl(.037,.049,.9,steel,0,.524,.551,{n:7})
    edge.rod([0,.117,.56],[.39,.78,.39],.024,steel)
    edge.rod([0,.78,.56],[.39,.117,.39],.024,steel)
    edge.box(.158,.082,.16,ink,0,.121,.56)
    if(i<4)edge.torus(.658,.009,seam,0,.995,0,{sx:1.03,sy:.988,n:28})
  }
  for(const [y,r,m] of [[1,.682,flame],[.92,.681,steel],[1.55,.339,seam]])
    g.torus(r,.021,m,0,y,0,{rx:pi/2})
  drum(g,.23,1.651,.089,steel,16);drum(g,.137,1.72,.084,chalk,12)
  g.cyl(.026,.026,.18,seam,0,1.827,0)
  g.cyl(.055,.055,.073,flame,0,1.862,0,{n:8})
  for(let j=0;j<6;j++){
    const bracket=g.at(0,0,0,j*pi/3)
    bracket.box(.043,.064,.043,seam,0,1.718,.185,{r:0})
  }
  // A return pipe follows one of the ribs down to a cut-off valve.
  tube(g,[[.06,1.756,0],[.262,1.738,0],[.562,1.492,0],[.732,1.104,0],[.652,.754,0],[.379,.387,0],[.054,.33,0],[0,.047,0]],.029,steel,20)
  g.cyl(.102,.102,.053,flame,.712,1.071,0,{rz:pi/2,n:8})
}
export function truck(c,x,z,a,s=1,big=false){
  const g=c.at(x,big?floor:-.241,z,a,s)
  g.box(.51,.152,1.04,steel,0,.205,0)
  g.box(.575,.429,.44,chalk,0,.422,.313,{r:.055})
  g.box(.582,.196,.36,windowBlue,0,.477,.382,{r:.027})
  g.box(.594,.052,.421,white,0,.591,.368)
  g.box(.59,.086,.093,steel,0,.21,.572)
  g.box(.557,.435,.65,white,0,.44,-.24)
  g.box(.56,.13,.655,big?steel:flame,0,.374,-.236)
  g.box(.436,.036,.329,chalk,0,.658,-.281)
  g.box(.184,.05,.094,flame,0,.653,.26)
  g.box(.241,.071,.047,ink,0,.323,.542,{r:0})
  g.box(.036,.184,.029,steel,0,.482,.56,{r:0})
  g.box(.438,.352,.024,seam,0,.426,-.568,{r:0})
  g.box(.024,.329,.03,steel,0,.419,-.578,{r:0})
  for(const side of sides){
    g.box(.064,.106,.066,ink,side*.321,.482,.43,{r:0})
    g.box(.042,.052,.059,steel,side*.297,.45,.437,{r:0})
    g.box(.022,.049,.48,seam,side*.278,.535,-.266,{r:0})
    g.box(.026,.116,.039,steel,side*.282,.444,-.407,{r:0})
    g.box(.026,.133,.035,steel,side*.282,.448,-.078,{r:0})
    g.box(.062,.032,.538,steel,side*.216,.664,-.264,{r:0})
    for(const t of (big?[-.421,-.057,.382]:[-.38,.38])){
      const r=big ? .207 : .15
      g.cyl(r,r,.144,tyre,.291*side,r,t,{rx:0,rz:pi/2,n:12})
      g.cyl(r*.57,r*.57,.036,seam,.36*side,r,t,{rz:pi/2,n:10})
      g.cyl(r*.32,r*.32,.043,steel,.367*side,r,t,{rz:pi/2,n:10})
    }
    g.box(.082,.055,.07,lamp,side*.187,.329,.538)
    g.box(.066,.061,.053,signal,side*.187,.325,-.559)
  }
}
function flood(c,x,z,h){
  const g=c.at(x,-.247,z,-.27)
  g.cyl(.047,.066,h,steel,0,h/2,0)
  g.cyl(.109,.162,.34,seam,0,.17,0)
  g.box(.71,.43,.117,steel,0,h,.01)
  for(let a=-1;a<=1;a++)for(let b of sides)g.box(.148,.126,.061,lamp,a*.215,h+b*.093,.081,{r:.016})
}
function yard(c){
  const plan=[[-2.01,5.86],[5.51,-1.65],[5.51,-3.38],[-.312,-9.624],[-1.591,-9.404],[-8.329,-2.666],[-8.981,-.78],[-2.41,5.86]]
  slab(c,plan,floor-.08,-.265,seam)
  slab(c,plan,-.265,-.241,0x747674,.986)
  for(let i=0;i<plan.length;i++){
    const a=plan[i],b=plan[(i+1)%plan.length],mid=k=>[a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])]
    if(i===4){rail(c,a,mid(.536),-.254,.607,true);rail(c,mid(.763),b,-.254,.607,true)}else if(i===6||i===0){
      rail(c,a,mid(.32),-.254,.607,true);rail(c,mid(.53),b,-.254,.607,true)
    }else rail(c,a,b,-.254,.607,true)
  }
  for(const [x,z,w] of [[-2.13,5.17,.36],[-1.28,4.34,.45],[-3.67,-.72,.38],[-3.4,-.83,.29]]){
    const container=c.at(x,-.233,z,-.78)
    container.box(w,w*.87,w*.91,chalk,0,w*.424,0,{r:.022})
    container.box(.081,w*.875,w*.934,flame,0,w*.424,0,{r:.008})
    for(let i=0;i<3;i++)container.box(w*.68,.022,.021,seam,0,.097+i*.065,w*.466,{r:0})
  }
  const lane=c.at(0,-.228,0,-pi/4)
  for(let i=0;i<16;i++){
    lane.box(.028,.012,.311,chalk,-6.88,0,-4.31+.522*i,{r:0})
    if(i<5)lane.box(.331,.014,.036,white,-7.478+.565*i,.002,.686,{r:0})
  }
  for(let i=0;i<6;i++){
    lane.box(.029,.012,1.563,chalk,-5.754+.384*i,.003,3.773,{r:0})
    lane.box(.028,.011,.48,chalk,-4.189,.001,-2.63+i*.593,{r:0})
  }
  const tracks=c.at(0,-.225,0,-pi/4)
  {
    const t=-4.64
    for(let j=0;j<14;j++)for(let k=0;k<2;k++){
      const road=tracks.at(0,0,0,-k*pi/2)
      road.box(.37,.009,.03,chalk,j*.54-4.96,0,k?-t:t,{r:0})
    }
  }
  for(const [x,z] of [[-4.5,1.42],[-4.5,-2.09],[-.42,-5.53],[-4.2,-4.1]]){
    tracks.box(1.36,.018,.95,steel,x,0,z,{r:0})
    for(let j=-4;j<=4;j++)tracks.box(.047,.01,.91,ochre,x+j*.136,.014,z,{ry:-.355,r:0})
  }
  tank(c,-5.62,-.49);tank(c,-.25,-7.95);tank(c,1.64,-6.19)
  for(const [x,z,a,s] of [[-5.37,1.46,-.76,.718],[-4.67,1.98,-.77,.62],[-2.57,4.75,-1.21,.61],[.58,-4.91,2.33,.82],[-4.81,-3.16,2.3,.69]])truck(c,x,z,a,s)
  truck(c,5.51,3.047,-.78,1.22,true)
  for(const [x,z,h] of [[-4.01,-.18,1.95],[1.08,-8.71,3.08],[3.7,-.51,2.58],[-4.62,-3.57,2.5]])flood(c,x,z,h)
  const store=c.at(2.641,-.235,-5.676,-.73,.787)
  store.box(2.25,.91,1.41,chalk,0,.47,0)
  store.box(2.31,.116,1.47,white,0,.92,0)
  for(const side of sides){
    store.box(.618,.132,.541,seam,side*.51,1.018,0)
    store.box(.508,.052,.436,steel,side*.51,1.089,0)
    store.box(.59,.23,.04,windowBlue,side*.62,.543,.704)
    store.box(2.14,.097,.061,flame,0,.22,side*.709)
  }
  store.box(.49,.688,.211,steel,0,.357,.715)
  store.box(.36,.53,.072,ink,0,.311,.809)
  const vat=c.at(4.91,1.131,-3.387)
  drum(vat,.856,.112,.201,seam,12)
  drum(vat,.751,1.1,1.965,chalk,14)
  drum(vat,.65,2.12,.176,white,14,.751)
  for(const h of [.333,1.535])drum(vat,.765,h,.235,flame,14)
  drum(vat,.239,2.242,.133,seam,12)
  vat.cyl(.027,.035,.63,steel,0,2.55,0)
  manifold(vat)
  for(const s of sides){
    tube(c,[[4.91+s*.178,2.45,-2.695],[4.91+s*.178,2.36,-2.45],[4.91+s*.178,1.39,-2.19],[4.89+s*.148,1.29,-1.41],[4.71+s*.14,1.1,-1.23],[4.43+s*.14,.781,-1.13],[3.72+s*.108,.82,-.91],[3.09+s*.108,1,-.78]],.065,s>0?rust:steel,34)
    tube(c,[[.7,-.12,-7.46],[2.54,.016,-7.42+s*.19],[3.8,.16,-6.37+s*.19],[4.34,1.3,-5.27+s*.19],[4.8,1.54,-3.95+s*.19]],.071,s>0?seam:rust)
  }
  const hatch=c.at(5.73,1.147,-5.81)
  drum(hatch,1.083,.115,.217,steel,12)
  drum(hatch,1.09,.204,.055,mint,12)
  drum(hatch,.97,.278,.115,chalk,12,1.09)
  ring(hatch,.824,.047,.339,seam,12)
  for(let i=0;i<8;i++){
    const stop=hatch.at(0,0,0,i*pi/4)
    stop.box(.17,.032,.088,steel,0,.351,.728,{r:0})
    stop.box(.088,.035,.052,flame,0,.361,.741,{r:0})
  }
  hatch.box(.081,.014,1.315,seam,0,.342,0,{r:0})
  // Packaged valves beside the service hall, outside the booster runway.
  for(const side of sides){
    const pump=c.at(4.446+.379*side,1.134,-4.778,-.77)
    pump.box(.37,.268,.583,steel,0,.139,0,{r:.021})
    pump.box(.291,.164,.423,seam,0,.343,0,{r:.018})
    pump.cyl(.062,.072,.092,flame,0,.459,0,{n:7})
  }
  for(let j=0;j<3;j++){
    const deckKit=c.at(1.674,-.239,-5.008+j*.208,0)
    deckKit.cyl(.095,.094,.326,j===1?flame:seam,0,.163,0,{n:9})
    deckKit.cyl(.097,.097,.088,white,0,.194,0,{n:9})
  }
}
export function launchSite(c,root){
  yard(c)
  deck(c)
  return tower(c,root)
}
