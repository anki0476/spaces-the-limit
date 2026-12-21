import * as T from 'three'
import {random as rnd,tau} from 'studio'
import {foothills} from 'foothills'
import {nightLights} from 'civic'
import {booster} from 'hardware'
import {launchSite} from 'launch'
import {waterDeluge} from 'deluge'
import {landscape} from 'ridge'
import {outpost} from 'station'

export const settings={
  title:"Space's the Limit · Pine Ridge",seed:521,
  sun:[14,18,-9],fill:[-6,6,6],rim:[2,5,-9],
  day:{sky:0xb7def2,key:0xffe0b8,power:3.27,ambient:1.24,bounce:1.015,edge:.43},
  night:{sky:0x172f51,ambient:1.32,power:.84},
  fog:[65,99],center:[5,1,-2],shadowRadius:22,shadowSize:2048,minDistance:3,maxDistance:199,maxPolar:.457,
  views:[
    {name:'Pine Ridge',camera:[[5.81,46.34,69.95],[5.81,1.088,-.64],10.58,1.72],portrait:[[43.05,35.04,22.41],[6.61,1.49,-1.24],26.83,.77]},
    {name:'Spaceport',camera:[[5.9,84.6,132.44],[5.9,1.36,-4.47],14.21,1.74],portrait:[[126,102,76],[4.7,1,-4],29,.8]},
    {name:'Launch complex',camera:[[1.6,8.97,17.2],[-.72,3.97,0],30,1.02],portrait:[[1.6,8.97,17.2],[-.72,3.97,0],30,.62]},
    {name:'Mission control',camera:[[4.78,11.08,13.8],[13.92,3.06,.16],36,1.29]},
    {name:'Test berth',camera:[[21.4,10.89,1.55],[15.47,4.32,-4.46],34,1.16]},
    {name:'Canal bridge',camera:[[1.02,4.45,14.39],[7.28,1.37,4.11],42,1.23]},
    {name:'Runway 03',camera:[[-1.32,16.74,-16.95],[-12.327,2.81,-20.362],44,1.41]},
    {name:'Rail station',camera:[[4.231,7.606,26.79],[11.34,1.526,14.174],36,1.22]},
    {name:'Across the launch site',camera:[[13.49,19.3,-23.42],[5.77,1.78,-1.45],39,1.4]}
  ]
}

export function build({c,root,world,gaming}){
  const flow=landscape(c,root),swing=launchSite(c,root),sweep=outpost(c,root)
  // The vehicle keeps its own scale when the landscape recedes.
  const ship=booster(world,root),water=waterDeluge(c,root)
  let night=0
  function pose(state,t){
    ship.pose(state,t)
    water(state?.delugeTime,night)
    const v=state?.launchTime
    const k=v==null?(state?.y>0||state?.crash||state?.touchdown!=null?1:0):Math.min(1,v/.65)
    swing(k*k*(3-2*k))
  }
  pose(undefined,0)
  const lights=[]
  for(const [x,y,z,hue,strength] of [[1,4,2.1,0xffd7a6,8],[-2.6,2.66,-1.43,0xff7f29,4],[11.55,3.64,4.82,0x48fce6,6],[14.8,6.12,-1.41,0x7fdfff,9],[6.64,-.887,6.761,0x4bceff,.97]]){
    const l=new T.PointLight(hue,0,6,1.62)
    l.position.set(x,y,z);root.add(l);lights.push([l,strength])
  }
  const skyline=gaming?foothills(root):null
  const positions=[]
  for(let i=0;i<760;i++){
    const a=tau*rnd()
    positions.push(74*Math.cos(a),8+rnd()*51,74*Math.sin(a))
  }
  const stars=new T.BufferGeometry()
  stars.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const sky=new T.Points(stars,new T.PointsMaterial({size:.32,transparent:true,depthWrite:false,fog:false,color:0xfff4de}))
  root.add(sky)
  return {root,ship,sky,pose,cameraMount:ship.cameraMount,update(t,cloudHeight=0,title=false){
    flow(t);sweep(t)
    skyline?.(cloudHeight,night,title)
  },lighting(k){
    night=k
    nightLights(k)
    for(const [l,power] of lights)l.intensity=k*power
    sky.visible=k>.32;sky.material.opacity=Math.max(0,k-.32)
  }}
}
