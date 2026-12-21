import * as T from 'three'
import {pi,tau,random as rnd,tube} from 'studio'
import {rail,ring,slab,octagon,drum,chevrons,sides,flame,lamp,white,steel,ink,seam,signal,mint,stairs,chalk} from 'forms'
import {base,grid,cap,wall,grass,paving,road,block,pad,terrace,office,fir,bush,bed,solar,mast,parking,streetlight} from 'civic'
import {streets} from 'streets'
import {dish} from 'station'
import {airfield,annex} from 'airfield'
import {transit} from 'transit'

function tunnel(g,x,y,z,a){
  const p=g.at(x,y,z,a)
  const cross=[[1.298,-.08],[1.298,1.19],[.994,1.604],[-.994,1.604],[-1.298,1.19],[-1.298,-.08]]
  for(let k=0;k<3;k++){
    const m=[wall,steel,ink][k],f=[1,.91,.833][k]
    const shape=new T.Shape(cross.map(([u,v])=>new T.Vector2(u*f,v*f)))
    p.add(new T.ExtrudeGeometry(shape,{depth:.294+.057*k,bevelEnabled:false}),m,0,0,-.243)
  }
  for(let i=-3;i<=3;i++)block(p,.105,.035,.117,lamp,i*.242,1.257,.174)
  for(const s of sides)block(p,.086,.32,.135,flame,s*.966,.167,.201)
  block(p,2.054,.029,.482,road,0,.008,.302)
}
function tracking(g,root,gRoot){
  // First terrace under the lab and separate, higher capsule plinth.
  const plan=[[5.38,6.48],[6.68,5.18],[6.68,-4.59],[5.32,-5.95],[-3.21,-5.95],[-4.43,-4.73],[-4.43,-2.74],[-6.37,-2.74],[-7.15,-1.96],[-7.15,1.32],[-6.43,2.09],[-4.85,2.09],[-4.38,3.81],[-3.48,5.08],[.42,5.08],[1.13,6.48]]
  terrace(g,9.12,-10.735,plan,1.838,0x8aae46,[0,1,2,7,8,9,10,11,12,13,14])
  terrace(g,7.93,-13.83,octagon(3.55,3.52,.967),2.602,0xa8bb62,[2,3,4,5])
  // Service module standing pads, turret lawn and raised lab foundation.
  pad(g,11.691,-12.174,3.57,4.46,1.848,0xc6a974,.511)
  pad(g,11.551,-8.278,5.066,5.069,1.855,cap,1.457)
  pad(g,11.551,-8.278,4.883,4.882,1.86,0x769840,1.453)
  // Meet the southwest chamfer of the higher capsule plinth.
  const access=g.at(4.899,1.842,-10.833,-pi/4)
  stairs(access,7,.637,.109,.108)
  pad(access,0,.949,.747,.488,.012,cap,.077,.037)
  for(const s of sides){
    access.box(.061,.201,.061,steel,s*.303,.109,1.042,{r:0})
    access.box(.059,.052,.059,lamp,s*.303,.218,1.042,{r:0})
  }
  for(const s of sides){
    tube(g,[[5.661+s*.096,2.091,-9.224],[5.618+s*.096,1.937,-8.002],[6.354,1.913,-7.859+s*.09],[7.588,1.934,-7.852+s*.09],[8.216,2.054,-7.963+s*.09]],.054,s<0?steel:seam)
    g.box(.354,.188,.303,seam,6.756+s*.41,1.914,-7.867,{r:.021})
  }
  const west=terrace(g,6.351,-6.837,octagon(.693,1.092,.507),.873,grass,[6,7])
  for(let j=0;j<4;j++)bush(west,j*.273-.46,.87,.438,.176)
  terrace(g,6.758,-4.212,octagon(1.026,1.186,.56),.276,grass,[5,6])
  terrace(g,6.737,-4.356,octagon(.794,.789,.36),.98,grass,[])
  bed(g,7.286,-2.896,.757,.693,base)
  for(let i=0;i<2;i++)bush(g,6.52+i*.32,.97,-4.318,.223)
  terrace(g,11.023,-4.481,octagon(.475,.916,.36),.396,grass)
  bed(g,11.065,-2.951,.82,.601)
  for(let i=0;i<4;i++)bush(g,10.734+.172*i,.414,-3.871,.156)
  terrace(g,14.653,-4.006,octagon(1.463,1.094,.52),.173,grass)
  bed(g,14.471,-2.72,1.738,.538)
  for(let i=0;i<3;i++)bush(g,13.79+.63*i,.175,-3.739,.295)
  tunnel(g,4.651,base,-7.816,0)
  for(const [x,z] of [[6.25,-6.041],[7.554,-6.242],[9.77,-6.91],[14.881,-5.297],[5.659,-10.592]]){
    bush(g,x,1.838,z,.176)
    for(let i=0;i<3;i++)g.blob(.114,wall,x+i*.115,1.89,z+.173,{detail:0})
  }
  const array=[]
  for(let j=0;j<3;j++)for(let i=0;i<2;i++){
    const [x,z]=grid(13.637+i*1.269,-14.909+j*1.613)
    array.push(dish(gRoot,root,x,1.833,z,.938))
  }
  for(let j=0;j<10;j++)bush(g,15.252,1.844,-15.13+1.039*j,.18+rnd()*.18)
  // Irregular groups around the exposed edges leave the middle clear for
  // the tankers. Each plant's feet stay inside the rail.
  for(const [x,z,w] of [[3.187,-9.887,.88],[3.713,-9.394,.63],[14.982,-6.296,.89],[14.536,-6.011,.589],[8.743,-6.526,.677]]){
    fir(g,x,1.838,z,w)
    bush(g,x+.166,1.846,z+.321,.187)
    bush(g,x-.289,1.846,z+.145,.204)
  }
  for(const [x,z] of [[6.018,-7.515],[7.679,-7.038],[5.849,-7.299],[7.963,-7.212],[10.084,-5.969],[13.714,-6.121]])bush(g,x,1.846,z,.239)
  return t=>array.forEach(f=>f(t))
}
function propellant(g){
  const p=terrace(g,1.009,-6.787,octagon(1.867,2.791,.818),1.132,grass,[0,1,2,6,7])
  for(const [x,z,w,d,h] of [[3.149,-6.63,.39,.751,.731],[3.141,-5.32,.477,.744,.249],[2.69,-4.156,.751,.681,.591]]){
    terrace(g,x,z,octagon(w,d,.317),h)
    bush(g,x+.075,h,z,.182)
  }
  for(const s of sides)for(let i=0;i<3;i++)bush(p,s*1.595,1.132,-.91+i*.874,.125)
  bed(g,3.054,-2.677,1.061,.658)
  chevrons(g.at(4.46,base,1.77,pi/2),0,.014,0,2.71,.209)
}
function upperCampus(g){
  // Roof of the west underpass also serves as the runway apron.
  terrace(g,-13.93,-4.05,octagon(3.62,10.69,2.34),1.966,paving,[0,1,7])
  terrace(g,-14.32,1.633,octagon(3.497,3.57,1.21),1.977,paving,[0,1,7])
  terrace(g,-6.413,-18.98,octagon(6.248,5.981,2.13),1.795,paving,[0,7])
  terrace(g,-12.802,-13.637,octagon(2.312,2.865,1.652),2.645,grass,[0,1,6,7])
  mast(g,-12.75,2.645,-13.69,3.953)
  tunnel(g,-9.979,base,.712,pi/2)
  office(g,-12.047,1.982,3.436,2.011,2.464,1.281,2)
  office(g,-12.008,1.966,-.47,2.052,2.732,1.032,1,true)
  for(const [x,z] of [[-11.07,-2.98],[-11.485,-3.69],[-11.452,-7.13],[-11.657,-8.543]])fir(g,x,1.962,z,.86)
  mast(g,-11.798,1.96,-5.887,3.23)
  stairs(g.at(-10.218,base,-1.477,pi/2),18,.617,.127,.054)
  bed(g,-2.984,-9.702,4.044,1.26,base,3)
  office(g,-.689,base,-10.08,1.235,1.003,.723,1,true)
  solar(g,-2.154,1.795,-15.147,2,3,.989)
  solar(g,-2.17,1.795,-20.297,2,4,.956)
  bed(g,-4.626,-15.634,1.313,2.663,1.795,2)
  pad(g,-5.756,-14.289,1.5,1.58,1.824,cap)
  terrace(g,-5.912,-19.668,octagon(2.441,2.907,.638),2.552,grass,[0,1,7])
  for(const z of [-18.17,-20.992]){
    const radome=g.at(-5.919,2.552,z)
    drum(radome,1.204,.139,.281,wall,12)
    drum(radome,1.077,.365,.282,white,12)
    drum(radome,.955,.577,.213,steel,12)
    radome.blob(.94,chalk,0,.985,0,{detail:2})
    drum(radome,.951,.934,.061,seam,24)
    for(const k of sides)bush(radome,1.326,0,.505*k,.249)
  }
  mast(g,-8.975,1.795,-15.925,3.211)
  for(const x of [-7.468,-4.853,-2.463,.126]){
    terrace(g,x,-12.908,octagon(.987,.326,.236),.257,grass)
    for(const k of sides)bush(g,x+.504*k,.246,-12.921,.216)
  }
  for(const x of [-11.86,-10.611,-9.43,-8.237])fir(g,x,1.793,-22.95,.775)
  bed(g,-7.662,-3.594,.521,2.359)
}
function commons(g){
  const h=g.at(2.267,base,9.815,-pi/2)
  drum(h,1.286,.051,.12,cap)
  drum(h,1.204,.116,.022,road)
  ring(h,.906,.073,.137,0xffcc4e)
  for(const s of sides){
    block(h,.121,.018,.822,white,s*.28,.133,0)
    for(const k of sides)h.cyl(.041,.041,.044,lamp,k*.739,.144,s*.73)
  }
  block(h,.621,.019,.124,white,0,.137,0)
  bed(g,5.997,9.231,1.517,4.829,base,4)
  bed(g,3.925,11.567,2.252,.943)
  bed(g,-1.39,10.467,.554,2.385,base,1)
  for(const [x,z] of [[-2.53,13.63],[17.63,13.63]]){
    const b=g.at(x,base,z)
    drum(b,.831,.046,.096,cap,24)
    drum(b,.729,.104,.027,grass,24)
    for(let j=0;j<6;j++)bush(b,.509*Math.cos(j*pi/3),.124,.509*Math.sin(j*pi/3),.167)
    fir(b,0,.121,0,.89,true)
  }
  const plaza=g.at(13.765,base,5.983)
  drum(plaza,1.298,.058,.115,cap,12)
  drum(plaza,1.098,.123,.114,seam,12)
  drum(plaza,.966,.169,.078,0x47afb8,32)
  for(let j=0;j<6;j++){
    const e=plaza.at(0,0,0,j*pi/3)
    e.cyl(.033,.111,.36,wall,0,.338,.753)
    e.blob(.049,mint,0,.544,.753)
    if(j===0||j===3)continue
    bed(e,0,2.04,1.38,.884,0,1)
  }
  drum(plaza,.363,.443,.488,wall,10)
  drum(plaza,.446,.692,.086,white,10)
  plaza.blob(.277,0x39cbd1,0,.817,0,{sy:.624})
  for(const [x,z] of [[12.491,1.584],[15.964,2.287],[12.203,10.986],[16.027,10.839]]){
    const bench=g.at(x,base,z)
    bed(bench,0,0,1.837,1.623,0,2)
    for(const a of [0,pi/2,pi]){
      const q=bench.at(0,0,0,a)
      block(q,.81,.079,.196,0xbb7239,0,.19,1.131)
      block(q,.81,.186,.061,0xe09c51,0,.296,1.038)
      for(const s of sides)block(q,.061,.17,.167,steel,s*.29,.083,1.126)
    }
  }
  office(g,14.059,base,9.144,2.294,2.038,1.414)
}
export function landscape(c,root){
  const g=c.at(0,0,0,-pi/4)
  const stream=streets(g,root)
  propellant(g);upperCampus(g);commons(g)
  const dishes=tracking(g,root,c)
  const turbines=airfield(g,root)
  annex(g)
  const train=transit(g,root)
  return t=>{stream(t);dishes(t);turbines(t);train(t)}
}
