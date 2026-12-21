import * as T from 'three'
import {mat} from 'kit'
import {pi,tau,random as rnd,pick,letters} from 'studio'
import {model} from 'hardware'
import {rail,ring,slab,octagon,drum,chevrons,sides,flame,lamp,white,steel,ink,seam,signal,mint,stairs,chalk,ochre} from 'forms'
import {base,grid,cap,wall,grass,paving,road,block,pad,terrace,office,fir,bush,bed,solar,mast,parking,streetlight,car} from 'civic'
import {tank,truck} from 'launch'

function hangar(c,x,y,z,a,s){
  const p=c.at(x,y,z,a,s)
  block(p,4.28,.088,3.96,seam,0,.011,0)
  for(const k of sides){
    block(p,.153,.84,3.8,cap,k*1.94,.432,0)
    block(p,.066,.118,3.78,flame,k*2.03,.45,0)
    block(p,.44,.812,.103,steel,k*1.75,.421,1.904)
  }
  for(let j=0;j<12;j++){
    const angle=pi*(j+.5)/12
    p.box(.548,.136,3.89,j%3?chalk:cap,1.952*Math.cos(angle),.811+1.956*Math.sin(angle),0,{rz:angle-pi/2,r:0})
  }
  const shape=new T.Shape()
  shape.moveTo(-1.953,.78)
  for(let j=0;j<=12;j++)shape.lineTo(-1.953*Math.cos(pi*j/12),.78+1.952*Math.sin(pi*j/12))
  shape.lineTo(1.953,0);shape.lineTo(-1.953,0);shape.closePath()
  p.add(new T.ExtrudeGeometry(shape,{depth:.086,bevelEnabled:false}),wall,0,0,-1.942)
  block(p,3.74,2.036,.08,ink,0,1.031,1.31)
  block(p,3.45,.395,.096,steel,0,1.886,1.91)
  block(p,2.639,.081,.078,lamp,0,1.714,1.914)
  truck(p,.44,.925,-.13,.77)
}
function runway(g,y){
  const field=g.at(-23.227,y,-7.44)
  pad(field,0,0,16.42,39.28,.006,0x9eb858,1.78,.26)
  pad(field,0,0,3.49,37.12,.046,road,.121)
  pad(field,3.22,0,1.845,29.714,.042,road,.75)
  for(let j=-11;j<=11;j++)block(field,.101,.01,.715,white,0,.062,j*1.091)
  for(const s of sides){
    block(field,.047,.014,36.81,white,s*1.589,.057,0)
    for(let j=-8;j<=8;j++)block(field,.112,.047,.089,j%2?lamp:mint,s*1.79,.051,j*2.116)
    const e=field.at(0,.068,s*15.537,s===1?0:pi)
    for(let j=0;j<3;j++)for(const k of sides)e.box(.098,.015,1.313,ochre,k*.598,0,.887+j*.717,{ry:k*1.046,r:0})
    for(let j=-4;j<=4;j++)block(e,.166,.012,1.044,chalk,j*.289,0,-.593)
    block(e,2.644,.012,.109,white,0,0,.003)
    for(let j=0;j<2;j++)for(const k of sides)block(e,.206,.014,.816,white,k*1.083,0,-3.136-j*1.365)
    // Recessed runway identification painted flat on the tarmac.

    for(const [j,lines] of (s===1?['abcdef','abgdc']:['abcdeg','abcdfg']).entries()){
      const x=(j-.5)*.522
      for(const [key,X,Z] of [['a',0,-.336],['b',.165,-.168],['c',.165,.168],['d',0,.336],['e',-.165,.168],['f',-.165,-.168],['g',0,0]])
        if(lines.includes(key))block(e,X?.072:.386,.021,X?.31:.073,white,x+X,0,Z-1.819)
    }
  }
  for(const z of [-13.85,-4.65,6.1,13.91]){
    pad(field,3.913,z,4.387,1.649,.038,road,.056)
    block(field,3.13,.012,.053,ochre,3.302,.054,z)
  }
  block(field,.037,.021,28.194,ochre,3.227,.049,0)
  for(const z of [-13.3,-8.86,-1.18,4.98,10.73]){
    pad(field,-4.848,z,5.681,3.861,.033,paving,.247)
    if(z<0)hangar(field,-5.586,.063,z,pi/2,.813)
    else office(field,-5.642,.05,z,2.38,2.968,1.21,1,true)
    pad(field,-2.915,z,2.392,1,.041,road,.056)
    block(field,2.097,.022,.047,ochre,-2.815,.056,z)
    car(field,-3.519,.058,z+.924,pi/2)
  }
  for(const z of [-5.586,2.417,14.56])mast(field,-5.79,.018,z,3.171)
  pad(field,6.79,1.78,5.119,17.33,.056,road,.501)
  hangar(field,6.431,.096,-1.81,pi/2,1.023)
  office(field,6.846,.082,4.173,3.008,2.272,1.061,1,true)
  for(let i=0;i<4;i++){
    car(field,5.43,.071,3.92+i*.745,-pi/2)
    car(field,5.43,.071,-5.726+i*.608,pi/2)
  }
}
function assembly(g,x,y,z){
  const c=g.at(x,y,z)
  pad(c,0,1.298,10.119,10.721,.043,paving,.565)
  block(c,6.746,6.822,4.414,wall,0,3.425,0)
  for(let j=-1;j<=1;j++){
    const b=c.at(j*2.21,0,0)
    block(b,2.123,6.92,4.882,chalk,0,3.465,0)
    block(b,1.79,6.212,.13,steel,0,3.16,2.446)
    block(b,1.532,5.92,.059,seam,0,3.018,2.549)
    block(b,1.512,.17,.066,flame,0,5.817,2.583)
    for(let t=0;t<9;t++)block(b,1.522,.031,.071,wall,0,.53+t*.59,2.583)
    block(b,1.87,.069,4.513,paving,0,6.941,0)
    for(const k of sides){
      block(b,.568,.16,1.18,seam,.33,7.049,k*1.36)
      block(b,.421,.081,1.026,steel,.33,7.153,k*1.36)
      block(b,.153,6.77,.581,white,k*1.008,3.406,2.474)
    }
    block(b,1.551,.055,3.743,road,0,.068,4.252)
  }
  for(const s of sides){
    for(let i=-1;i<=1;i++)block(c,.25,6.05,.856,steel,s*3.34,3.04,i*1.512)
    block(c,.19,1.9,4.713,seam,s*3.426,5.839,0)
    block(c,.192,.211,4.726,flame,s*3.441,5.143,0)
    for(let j=0;j<3;j++)block(c,.33,.665,.127,white,3.42*s,5.867,-.78+j*.281)
    c.blob(.084,signal,s*3.142,7.071,1.85,{detail:0})
  }
  office(c,4.612,.05,1.428,2.346,5.789,1.568)
  truck(c,1.825,5.215,-1.32,.81)
  truck(c,-3.752,3.015,.51,.61)
}
function wind(g,root,x,z){
  const p=g.at(x,base,z)
  p.cyl(.087,.188,4.444,chalk,0,2.22,0)
  p.cyl(.157,.16,.114,flame,0,1.38,0)
  p.blob(.22,white,0,4.458,0,{sz:1.631})
  const blades=model(root,c=>{
    for(let i=0;i<3;i++){
      const a=i*tau/3
      c.rod([0,0,0],[1.825*Math.cos(a),1.825*Math.sin(a),0],.052,white)
      c.box(.161,1.344,.065,chalk,Math.cos(a)*.899,Math.sin(a)*.899,0,{rz:a-pi/2})
      c.rod([1.62*Math.cos(a),1.62*Math.sin(a),0],[1.848*Math.cos(a),1.848*Math.sin(a),0],.057,flame)
    }
    c.blob(.148,seam,0,0,.01)
  })
  const [a,b]=grid(x,z+.353)
  blades.position.set(a,base+4.452,b);blades.rotation.y=-pi/4
  return t=>blades.rotation.z=.49*t+x
}
function coast(g){
  // A sheltered inlet, breakwater and the concrete edge of the rail district.
  const ocean=mat(0x3199ae,{roughness:.39,flatShading:true})
  const sea=new T.PlaneGeometry(178,178,154,154).rotateX(-pi/2)
  const p=sea.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,(rnd()-.5)*.045)
  g.add(sea,ocean,0,base-1.078,0)
  for(const s of sides){
    block(g,80,1.098,.123,seam,0,base-.547,s*39.964)
    block(g,.123,1.098,80,seam,s*39.964,base-.547,0)
  }
  for(let j=0;j<124;j++){
    const x=-30+rnd()*31,z=-38+rnd()*13
    if(x>-10.437||x<-31&&z>-32||z>-28)continue
    fir(g,x,base,z,.51+rnd()*.706)
  }
  for(const s of sides)for(let j=0;j<29;j++){
    const x=s<0?-3.903:10.031
    g.blob(.86+rnd()*.731,0xa09c84,x+rnd()*3.08,base-.51,-40-rnd()*1.508,{detail:0,sy:.77})
  }
  const jetty=g.at(7.988,base,-40)
  for(const [u,v,w,d] of [[0,-3.699,.948,7.42],[2.215,-7.173,5.235,.893],[4.591,-6.26,.945,2.572]]){
    block(jetty,w,1.253,d,wall,u,-.625,v)
    block(jetty,w+.094,.101,d+.064,cap,u,.05,v)
  }
  // Headlands wrap around the airfield. The second channel opens through the quay.
  for(const [u,v,w,d] of [[-23,-44,21,23],[-38,-18,19,24],[-39,14,16,25],[-17,41,20,14],[39,19,13,32],[41,-4,16,25],[24,39,11.47,13]]){
    const cape=g.at(u,base-1.267,v)
    cape.cyl(1,1.15,1.043,0xb5a174,0,.464,0,{sx:w,sz:d,n:15})
    cape.cyl(.904,.973,.236,0x8fae51,0,1.011,0,{sx:w,sz:d,n:15})
    for(let j=0;j<33;j++){
      const x=u+w*(rnd()-.5)*1.47,z=v+d*(rnd()-.5)*1.47
      if(Math.abs(x)>40||Math.abs(z)>40)fir(g,x,base-.164,z,.52+rnd()*.82)
    }
  }
  for(let j=0;j<35;j++){
    const z=-44+rnd()*49,x=-44.5-rnd()*7
    g.blob(3.65+rnd()*3.76,0x918e72,x,base,z,{sx:1.14,sy:.71+rnd()*.63,detail:0,ry:rnd()*tau})
  }
  for(let j=0;j<28;j++){
    const z=-38+rnd()*74
    g.blob(1.61+rnd()*2.36,pick([0x858880,0xaa9d80,0x797c76]),-41.513,0,z,{detail:0,sx:1.46,sy:1+rnd()})
    if(z<7)g.blob(1+rnd()*1.319,0xbba885,38.517,-.011,z,{detail:0,sy:1.41})
  }
}
export function airfield(g,root){
  coast(g)
  terrace(g,-23.203,-7.675,octagon(8.421,20.03,1.687),1.932,grass,[])
  runway(g,1.974)
  terrace(g,-13.05,-21.239,octagon(4.131,6.91,.649),1.882,grass,[1])
  for(let j=0;j<4;j++){
    tank(g.at(-15.733,2.146,-24.418+j*2.562,0,1.202),0,0)
    truck(g.at(-12.9,2.127,-24.341+j*2.562),0,0,-.233,.8)
  }
  assembly(g,-5.176,base,-29.331)
  parking(g,2.109,-28.134,5,3)
  for(let i=0;i<3;i++)office(g,-6.79+i*2.319,base,-36.41,1.783,1.386,.88,1)
  const wheels=[]
  for(let i=0;i<5;i++)wheels.push(wind(g,root,-34.812,-15.51+i*4.338))
  return t=>wheels.forEach(f=>f(t))
}
function auxiliary(g){
  const p=g.at(23.468,base,-14.851)
  pad(p,0,0,7.918,11.302,.028,road,.856)
  const site=p.at(0,0,0,pi/4)
  for(const [r,h,m] of [[2.586,.078,seam],[2.391,.114,chalk],[1.944,.156,steel],[1.461,.17,ink]])drum(site,r,h,.061,m,8)
  ring(site,1.231,.06,.209,ochre)
  const ship=site.at(0,.19,0)
  for(const [r,y,h,m,b] of [[.396,.268,.376,steel],[.37,2.334,3.787,white],[.385,2.575,.22,flame],[.379,3.89,.237,ink],[.261,4.553,.686,chalk,.378],[.03,5.115,.454,white,.261]])drum(ship,r,y,h,m,16,b)
  for(let j=0;j<4;j++){
    const q=ship.at(0,0,0,j*pi/2)
    q.cyl(.061,.23,1.16,white,0,1.537,.461)
    q.cyl(.223,.226,.691,steel,0,.641,.46)
    q.cyl(.225,.236,.246,flame,0,.222,.46)
  }
  mast(p,-2.212,.035,-1.074,4.922)
  for(const k of sides)tank(p.at(k*1.371,.287,3.875),0,0)
  for(let i=-2;i<=2;i++){
    const q=p.at(i*.926,.043,-3.785)
    drum(q,.402,1.025,1.856,white,12);q.blob(.397,chalk,0,1.955,0,{sy:.63})
    drum(q,.417,.31,.162,flame,12)
  }
}
export function annex(g){
  auxiliary(g)
  solar(g,24.211,base+.021,-1.391,6,6,.875)
  for(const x of [21.49,25.51]){
    bed(g,x,-7.978,3.316,.76,base,3)
    bed(g,x,-20.994,3.39,.763,base,3)
  }
  for(let i=0;i<3;i++){
    office(g,21.867+i*2.973,base,-24.194,1.891,1.44,1.28,2)
    bed(g,22.047+i*2.973,-25.894,2.076,1.078,base,2)
  }
  parking(g,24.979,-28.93,8,2)
  mast(g,27.513,base,-16.11,3.21)
  for(const z of [8.051,10.036,11.906])office(g,-11.491,base,z,1.056,1.071,.817,1)
  for(const x of [-8.299,-6.211,-4.067])bed(g,x,20.512,1.552,.923,base,1)
  for(let i=0;i<4;i++)fir(g,-7.394+i*.738,base,6.891,.648+i%3*.128)
  office(g,-6.074,base,10.537,4.088,2.029,1.729)
  office(g,-8.477,base,17.313,4.316,3.377,2.453,1,true)
  office(g,1.875,base,17.243,4.055,3.578,1.722,1,true)
  parking(g,-7.211,24.421,8,3)
  parking(g,2.412,25.386,8,2)
  parking(g,23.418,9.983,9,2)
  office(g,22.439,base,2.473,3.429,1.824,1.381)
  pad(g,24.111,-1.431,7.567,6.22,base+.024,0x8aa94b,.68)
  
  office(g,14.062,base,17.723,3.534,3.311,1.766)
  office(g,19.233,base,17.723,3.851,3.35,1.594)
  for(const x of [-6.091,-3.484,1.987,4.241])bed(g,x,15.261,1.976,.691)
  bed(g,5.739,17.64,1.661,5.946,base,4)
  bed(g,12.076,-20.096,6.612,1.233,base,5)
  bed(g,14.671,-18.744,2.204,1.129,base,1)
  for(const z of [-26.914,-30.325,-34.468]){
    office(g,12.817,base,z,2.955,2.142,1.248,1)
    bed(g,15.912,z,1.568,2.361,base,2)
  }
  for(let i=0;i<693;i++){
    const x=rnd()*74-37,z=rnd()*74-37
    if(x<-32||x>30||x<-15&&z>14||x>11&&z>20||z>31&&x<6||z<-30&&x<-16||x>18&&z<-32){
      if((x < -15 && x > -17 && z < 21)||Math.abs(z-13.63)<1.4||Math.abs(z-5.25)<1.4||Math.abs(x+34.81)<1.45)continue
      fir(g,x,base,z,.482+rnd()*.781,i%4===0)
    }
  }
}
