import * as T from 'three'
import {Batch,Ctx,group} from 'kit'
import {lens} from 'lens'
import {reseed} from 'studio'
import {settings,build} from 'scene'

const $=s=>document.querySelector(s)
document.title=settings.title
const query=new URLSearchParams(location.search)
const gaming=query.has('booth')||(!query.has('explore')&&!query.has('clean'))
const site=query.get('site')
const visiting=!gaming&&['mars','moon','iss'].includes(site)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.appendChild(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
const camera=new T.PerspectiveCamera(30,1,settings.near??.16,settings.far??260)
const orbit=new T.OrbitControls(camera,renderer.domElement)
orbit.enableDamping=true
orbit.dampingFactor=.105
orbit.rotateSpeed=.53
orbit.minDistance=settings.minDistance??.9
orbit.maxDistance=settings.maxDistance??78
orbit.minPolarAngle=.055
orbit.maxPolarAngle=Math.PI*(settings.maxPolar??.478)
const world=new T.Scene(),root=group(world)
const render=lens(renderer,camera,gaming?0:4)
const sun=new T.DirectionalLight()
const ambient=new T.HemisphereLight(),bounce=new T.DirectionalLight(),rim=new T.DirectionalLight()
sun.castShadow=true
sun.shadow.mapSize.setScalar(gaming?settings.shadowSize:Math.min(renderer.capabilities.maxTextureSize,3072))
const span=gaming?settings.shadowRadius:41
const center=new T.Vector3(...(settings.center??[0,0,0]))
sun.target.position.copy(center)
sun.position.set(...(settings.sun??[15.48,17.86,-3.36])).normalize().multiplyScalar(span*1.62).add(center)
Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:span*3.5})
sun.shadow.bias=-.0002
sun.shadow.normalBias=.024*span/16
sun.shadow.radius=4.3
bounce.position.set(...(settings.fill??[.37,1.6,5]))
rim.position.set(...(settings.rim??[-3,2,-4]))
world.add(sun,sun.target,ambient,bounce,rim)
world.background=new T.Color()
if(settings.fog!==false)world.fog=new T.Fog(0xaeedf2,...(settings.fog??[65,120]))

const day={sky:0xaeedf2,key:0xffd798,power:3.82,upper:0xcde3ff,lower:0xe8ac9e,ambient:1.354,
  fill:0xbce6ff,bounce:1.144,rim:0xffc194,edge:.671,...settings.day}
const night={sky:0x192e55,key:0xa2c8ff,power:.65,upper:0x6e8edb,lower:0x674686,ambient:1.02,
  fill:0xbce6ff,bounce:.507,rim:0x9e89fb,edge:.321,...settings.night}
const temp=new T.Color()
const batch=new Batch()
reseed(settings.seed)
const destination=visiting?(await import('orbit')).makeScene(site==='iss'?'space':site):null
let orbitNight=0
const art=visiting?{update:t=>destination.update({body:site,mission:site==='iss'?3:site==='mars'?2:4,phase:'done',success:true,stageTime:3,power:0,tilt:0,h:0,x:0},site==='iss'?0:t,0,0,orbitNight),lighting:k=>{orbitNight=k;destination.lighting(k)}}:build({c:new Ctx(batch),root,world,camera,renderer,sun,gaming})??{}
batch.flush(root)
function light(k){
  const blend=(out,key)=>out.set(day[key]).lerp(temp.set(night[key]),k)
  const intensity=key=>T.MathUtils.lerp(day[key],night[key],k)
  blend(world.background,'sky')
  world.fog?.color.copy(world.background)
  blend(sun.color,'key'); sun.intensity=intensity('power')
  blend(ambient.color,'upper');blend(ambient.groundColor,'lower');ambient.intensity=intensity('ambient')
  blend(bounce.color,'fill');bounce.intensity=intensity('bounce')
  blend(rim.color,'rim');rim.intensity=intensity('edge')
  art.lighting?.(k)
}
let dark=query.has('night')||(!query.has('day')&&!!settings.startNight)
let blend=Number(dark),dirty=true
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches||query.has('still')
let flight=null, elapsed=Number(query.get('time')??2.5),last,shadow=-1,first=true
if(!Number.isFinite(elapsed))elapsed=2.5
light(blend)
if(gaming){
  orbit.dispose()
  const {play}=await import('play')
  play({renderer,camera,world,art,light,render,dark})
}else{
$('#launchView').onclick=()=>{location.search='?mission='+({mars:2,iss:3,moon:4}[site]||1)+(dark?'&night':'')}
function buttons(){
  $('#night').setAttribute('aria-pressed',String(dark))
  $('#motion').setAttribute('aria-pressed',String(paused))
  $('#motion').textContent=paused?'▶':'Ⅱ'
}
buttons()
const views=!visiting?settings.views:site==='iss'?[
  {name:'International Space Station',camera:[[9.25,10.17,16.7],[0,2.03,0],29.6,1.63],portrait:[[11,10,15],[0,2,0],43,.992]},
  {name:'Docking ring',camera:[[-3.42,1.02,6.33],[0,1.73,0],38,1.28]},
  {name:'Solar wings',camera:[[10.82,7.57,3.46],[2,2,0],40,1.43]}
]:[
  {name:site==='mars'?'Ares Base':'Lunar Base',camera:[[13.66,21.54,33.33],[-.5,1.277,0],32,1.57],portrait:[[15.7,24,19.15],[0,1.77,0],38,.69]},
  {name:'Lander',camera:[[1.9,5.68,7.99],[0,2.22,0],30,1.21],portrait:[[1.9,5.68,7.99],[0,2.22,0],30,.74]},
  {name:'Habitat',camera:[[4.75,8.13,12.8],[10.986,2.456,.381],33,1.32]},
  {name:'Launch tower',camera:[[-11.339,9.534,12.22],[-13.318,4.995,-2.572],32,1.18]},
  {name:'Survey',camera:[[20.36,39.33,51.99],[0,1.3,-1.48],34,1.46]}
]
if(!views?.length)throw Error('Declare at least one camera in settings.views.')
let index=T.MathUtils.clamp(Math.floor(Number(query.get('shot'))||0),0,views.length-1)
const setFlight=p=>{
  const f=flight,u=p*p*(3-2*p)
  camera.position.lerpVectors(f.eye,f.to,u)
  orbit.target.lerpVectors(f.aim,f.at,u)
  camera.fov=T.MathUtils.lerp(f.fov,f.angle,u)
  camera.updateProjectionMatrix()
  if(p===1)flight=null
}
function go(n,snap=false){
  dirty=true
  index=(n+views.length)%views.length
  const v=views[index],vertical=camera.aspect<.94&&v.portrait
  const [eye,aim,angle=26,minAspect=vertical ? .72 : 1.29]=vertical||v.camera
  const framing=Math.max(1,minAspect/camera.aspect)
  if(!eye||!aim||![...eye,...aim,angle,minAspect].every(Number.isFinite))throw Error('Check camera '+index)
  const scale=Math.min(1.35,framing)
  const at=new T.Vector3(...aim)
  const to=new T.Vector3(...eye).sub(at).multiplyScalar(scale).add(at)
  flight={eye:camera.position.clone(),aim:orbit.target.clone(),fov:camera.fov,start:performance.now(),
    to,at,angle:Math.min(88,360/Math.PI*Math.atan(Math.tan(angle*Math.PI/360)*framing/scale))}
  $('#shot').textContent=v.name
  $('#prev').hidden=$('#next').hidden=views.length===1
  if(snap||paused)setFlight(1)
}
function resize(){
  camera.aspect=innerWidth/innerHeight
  const cap=settings.pixelBudget??3100000
  renderer.setPixelRatio(Math.min(2,Math.max(1.32,devicePixelRatio),Math.sqrt(cap/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight)
  go(index,true)
}
window.addEventListener('resize',resize)
orbit.addEventListener('change',()=>{dirty=true})
orbit.addEventListener('start',()=>{flight=null})
resize()
function hide(){$('nav').hidden=!$('nav').hidden}
$('#prev').onclick=()=>go(index-1)
$('#next').onclick=()=>go(index+1)
$('#shot').onclick=()=>go(index)
$('#night').onclick=()=>{dark=!dark;buttons();dirty=true}
$('#motion').hidden=!art.update
$('#motion').onclick=()=>{paused=!paused;buttons();dirty=true}
$('#hide').onclick=hide
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
  const k=e.key.toLowerCase()
  if(k==='arrowleft')go(index-1)
  if(k==='arrowright')go(index+1)
  if(k==='n')$('#night').click()
  if(k==='p')$('#motion').click()
  if(k==='r')go(index)
  if(k==='h')hide()
  if(k==='escape')$('nav').hidden=false
  if(+k>=1&&+k<=views.length)go(+k-1)
})
let start
renderer.domElement.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY]})
renderer.domElement.addEventListener('pointerup',e=>{
  if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
  if($('nav').hidden){hide();return}
  if(art.click){
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-2*e.clientY/innerHeight),camera)
    art.click(ray);dirty=true;renderer.shadowMap.needsUpdate=true
  }
})
function loop(now){
  const dt=Math.min(.1,(now-(last??now))*.001)
  last=now
  if(flight){setFlight(paused?1:T.MathUtils.clamp((now-flight.start)/880,0,1));dirty=true}
  orbit.update()
  if(blend!==Number(dark)){
    blend=paused?Number(dark):T.MathUtils.damp(blend,Number(dark),4,dt)
    if(Math.abs(blend-Number(dark))<.001)blend=Number(dark)
    light(blend);dirty=true
  }
  if(!paused&&art.update){elapsed+=dt;dirty=true}
  if(dirty){
    dirty=false
    art.update?.(elapsed,blend)
    if(first||elapsed-shadow>.125){renderer.shadowMap.needsUpdate=true;shadow=elapsed}
    const distance=orbit.getDistance()
    world.fog.near=distance+Math.max(11,distance*.218)
    world.fog.far=world.fog.near+49
    render(destination?.scene??world,distance,1,site==='iss'?.85:0)
    if(first){
      $('#status').hidden=true
      $('nav').hidden=query.has('clean')
      document.body.dataset.ready='yes'
      first=false
    }
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

}
