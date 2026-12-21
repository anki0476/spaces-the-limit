import {flag,flagImage,models} from 'airframes'
import {podiumRenderer} from 'podium'
import {altitude} from 'leaderboard'
import {clockTime} from 'standings'

const ice='#8df6e7',gold='#ffb560',paper='#fff7e9',muted='#c3d7ec'
const mono='Consolas,"Courier New",monospace',sans='"Segoe UI",system-ui,sans-serif'
const circle=(c,x,y,r)=>{
  c.beginPath()
  c.arc(x,y,r,0,2*Math.PI)
}
function picture(src){
  const image=new Image()
  image.src=src
  return image.decode().then(()=>image)
}

// Render the actual selected airframe once per preview. A retake only changes
// the portrait, so there is no second game scene or camera feed in WebGL.
export async function prepareCard(record){
  const svg=document.querySelector('#titleBrand svg').cloneNode(true)
  svg.setAttribute('width','410')
  svg.setAttribute('height','166')
  const [world,logo]=await Promise.all([
    picture(window.artwork[record.body]),
    picture('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))),
    flagImage.decode()
  ])
  const rocket=document.createElement('canvas')
  podiumRenderer()(rocket,record,0,false,true)
  return {world,logo,rocket}
}

export function drawCard(canvas,r,{world,logo,rocket},selfie){
  const c=canvas.getContext('2d')
  const vehicle=models.find(m=>m.id===r.model)
  const dock=r.body==='iss'
  const title=['','Altitude Run','Mars Delivery','ISS Rendezvous','Moon Landing'][r.mission]
  const name=r.name||vehicle.name
  const status=r.beat?'PRO BEATEN':dock?'CREW DOCKED':r.mission===2?'ROVER DELIVERED':'SAFE TOUCHDOWN'
  const values=[
    [dock?'Port offset':'Pad error',r.error.toFixed(3)+' m'],
    [dock?'Closing speed':'Touchdown',r.speed.toFixed(3)+' m/s'],
    ['Fuel left',r.fuel.toFixed(1)+'%'],
    r.rank?['Pilot rank at finish','#'+r.rank]:['Flight time',r.time.toFixed(1)+' s']
  ]
  const timed=r.mission>1&&r.rank,score=timed?clockTime(r.time):altitude(r.peak)
  canvas.setAttribute('aria-label',[title,status,name,r.country,vehicle.name,score+(timed?' mission time':' peak'),...values.flat(),r.date,r.number].join(' · '))
  function write(text,x,y,font,ink=paper,width=950,align='left',spacing=0){
    c.fillStyle=ink
    c.font=font
    c.textAlign=align
    c.letterSpacing=spacing+'px'
    c.fillText(text,x,y,width)
  }
  function rule(x,y,w,color='#cce7ff52',h=2){c.fillStyle=color;c.fillRect(x,y,w,h)}
  const label=(text,x,y,width=470)=>write(text.toUpperCase(),x,y,'bold 25px '+sans,muted,width,'left',3)
  c.fillStyle='#061329'
  c.fillRect(0,0,1080,1350)
  // The destination rises behind the launch vehicle, with telemetry in the shade.
  c.save()
  c.beginPath()
  c.rect(0,0,1080,954)
  c.clip()
  if(dock)c.drawImage(world,15,174,1370,770)
  else c.drawImage(world,-449,335,2710,1524)
  const shade=c.createLinearGradient(0,0,0,954)
  for(const [stop,color] of [[0,'#061329'],[dock ? .18 : .355,'#061329'],[.50,'#06132919'],[.74,'#06132922'],[1,'#061329']])shade.addColorStop(stop,color)
  c.fillStyle=shade
  c.fillRect(0,0,1080,954)
  const blue=c.createLinearGradient(80,0,970,0)
  blue.addColorStop(0,'#07162efc')
  blue.addColorStop(.53,'#06142ccb')
  blue.addColorStop(1,'#06132911')
  c.fillStyle=blue
  c.fillRect(0,0,1080,954)
  c.restore()
  let seed=51
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<295;i++)rule(1080*random(),920*random(),1+random()*2,'#d9f0ff80',2)
  c.drawImage(logo,57,50,219,89)
  write('FLIGHT CERTIFICATE',1014,108,'bold 30px '+mono,paper,670,'right',4)
  rule(64,176,952)
  rule(64,174,124,gold,6)
  // Matching circular crop in the live preview and the exported photo.
  c.save()
  circle(c,188,356,118)
  c.fillStyle='#0d2841'
  c.fill()
  c.clip()
  if(selfie)c.drawImage(selfie,70,238,236,236)
  else c.drawImage(world,-23,238,421,236)
  c.restore()
  circle(c,188,356,121)
  c.strokeStyle=ice
  c.lineWidth=4
  c.stroke()
  for(let i=0;i<40;i++){
    c.save()
    c.translate(188,356);c.rotate(i*Math.PI/20)
    rule(-1,-133,2,i%5?'#98c6e499':gold,i%5?4:9)
    c.restore()
  }
  write('0'+r.mission+'  /  '+title.toUpperCase(),354,340,'700 26px '+mono,gold,362,'left',1)
  write(status,354,391,'italic 900 36px '+sans,ice,342)
  c.save()
  c.shadowColor='#031123cc';c.shadowBlur=28;c.shadowOffsetY=10
  c.drawImage(rocket,615,197,404,707)
  c.restore()
  if(r.country)flag(c,r.country,65,544,76,57)
  const x=r.country?165:63
  write(name,x,604,'italic 950 81px '+sans,paper,628-x)
  write(vehicle.name.toUpperCase()+'   /   MOD–'+r.model,67,655,'bold 29px '+mono,muted,550,'left',2)
  label(timed?'Mission time':'Maximum altitude',68,775)
  write(score,60,864,'800 86px '+sans,paper,557)
  rule(64,942,952)
  for(const [i,[key,val]] of values.entries()){
    const x=66+i%2*490,y=i<2?1001:1136
    label(key,x,y,450)
    write(val,x,y+57,'bold 50px '+mono,i===3?ice:paper,455)
  }
  rule(64,1242,952)
  write('FLT  '+r.number,64,1305,'bold 28px '+mono,gold,600,'left',1)
  write(r.date.toUpperCase(),1014,1305,'bold 28px '+mono,muted,365,'right',1)
}
