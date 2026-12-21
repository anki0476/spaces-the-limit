import * as T from 'three'
import {Batch,Ctx,group,canvasTexture} from 'kit'
import {core,fairing,joint,originalCrest} from 'vessels'
import {drawCore,drawNose,profiles} from 'fleet'

// Hangar choices are deliberately isolated from the flight state.
export const models=[
  ['00','Pioneer','Pine Ridge original',.324],
  ['01','Swift','Slimline launcher',.204],
  ['02','Atlas','Classic multistage',.376],
  ['03','Aurora','Tapered boosters',.27],
  ['04','Ember','Twin solid boosters',.429],
  ['05','Helix','Open truss frame',.371],
  ['06','Vega','Stainless delta fins',.394]
].map(([id,name,caption,hinge])=>({id,name,caption,hinge}))
export const profile=id=>id==='00'?{
  r:.306,y:3.032,height:.72,color:'#182f4a',top:6.249,
  engines:[[0,0,.247],[.464,0,.144],[-.464,0,.144],[0,.464,.144],[0,-.464,.144]]
}:profiles[id]
const key='rb.hangar.v1'
export const countries=window.flagBank.countries
export const flagImage=new Image()
flagImage.src=window.flagBank.src
export function normalize(value){
  const model=models.find(m=>m.id===value?.id)??models[0]
  const country=countries.find(c=>c.code===value?.country)?.code??''
  const clean=typeof value?.name==='string'?value.name.replace(/[\u0000-\u001f\u007f]/g,'').trim().normalize('NFC'):''
  return {id:model.id,country,name:Array.from(clean).slice(0,18).join('')}
}
export function loadDesign(){
  if(new URLSearchParams(location.search).has('booth'))return normalize()
  try{return normalize(JSON.parse(localStorage.getItem(key)))}catch{return normalize()}
}
export function saveDesign(style){
  try{localStorage.setItem(key,JSON.stringify(normalize(style)));return true}catch{return false}
}
export function flag(ctx,code,x,y,w,h){
  const i=countries.findIndex(c=>c.code===code)
  if(i<0||!flagImage.naturalWidth)return
  ctx.drawImage(flagImage,i%16*160,Math.floor(i/16)*120,160,120,x,y,w,h)
}

// Decals follow the tank cylinder. A second print on the far side is visible
// when rotating the vehicle or looking along the fuselage during recovery.
function markings(target,id){
  const {r,y,height,color}=profile(id)
  const arc=id==='00'?1.236:1.446
  const map=canvasTexture(512,Math.round(512*height/(r*arc)),()=>{})
  const canvas=map.image,ctx=canvas.getContext('2d')
  const material=new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,roughness:.73})
  const geometry=new T.CylinderGeometry(r+.003,r+.003,height,16,1,true,-arc/2,arc)
  const inks=group(target,0,y,0,id==='00'?0:.26)
  inks.name='Vehicle markings'
  for(const angle of [0,Math.PI]){
    const decal=new T.Mesh(geometry,material)
    decal.rotation.y=angle
    inks.add(decal)
  }
  let signature=''
  return style=>{
    const sig=JSON.stringify([style.name,style.country,flagImage.naturalWidth])
    if(signature===sig)return
    signature=sig
    const {width:w,height:h}=canvas
    ctx.clearRect(0,0,w,h)
    const text=style.name
    const fw=Math.min(w*.92,h*(text?.77:1.05))
    const fh=fw*.75,top=h*.5-fh*.5-(text?h*.112:0)
    if(style.country){
      if(!['CH','VA','NP'].includes(style.country)){
        ctx.fillStyle='#182f4a'
        ctx.fillRect((w-fw)/2-4,top-4,fw+8,fh+8)
        ctx.fillStyle='#fff'
        ctx.fillRect((w-fw)/2-1,top-1,fw+2,fh+2)
      }
      flag(ctx,style.country,(w-fw)/2,top,fw,fh)
    }
    if(text){
      ctx.fillStyle=color
      ctx.textAlign='center';ctx.textBaseline='middle'
      const size=Math.min(155,h*.18)
      ctx.font='900 '+size+'px "Segoe UI",Arial,sans-serif'
      const words=text.split(' ')
      const split=text.length>10&&words.length>1?Math.ceil(words.length/2):0
      const rows=split?[words.slice(0,split).join(' '),words.slice(split).join(' ')]:[text]
      const baseline=style.country?(top+fh+h)/2:h/2
      const line=Math.min(h*.119,size)
      if(split)ctx.font='900 '+line+'px "Segoe UI",Arial,sans-serif'
      rows.forEach((s,i)=>ctx.fillText(s,w/2,baseline+(i-(rows.length-1)/2)*line,w*.95))
    }
    inks.visible=!!(text||style.country)
    map.needsUpdate=true
  }
}

// Split only the inspection model. In flight the static parts remain batched.
export function airframe(id,inspect=false,outlineOnly=false){
  const hull=new T.Group(),nose=new T.Group(),parts=[]
  const batches=[]
  function section(parent,kind,x=0,z=0){
    const obj=group(parent),batch=new Batch()
    obj.name=kind
    parts.push({obj,kind,x,z})
    batches.push([batch,obj])
    return new Ctx(batch)
  }
  const primary=section(hull,'core'),upper=section(nose,'nose')
  function separate(parent){
    return (x,z)=>section(parent,'side',x,z)
  }
  let lower=primary
  if(inspect){
    const bells=section(hull,'engines')
    lower=new Ctx({add(geo,m,pose){
      const dest=pose.elements[13]<.24?bells:primary
      dest.batch.add(geo,m,pose)
    }})
  }
  const original=id==='00'
  if(original){
    core(lower,false,inspect?separate(hull):undefined)
    fairing(upper)
  }else{
    drawCore(lower,id,inspect?separate(hull):undefined)
    drawNose(upper,id,inspect?separate(nose):undefined)
  }
  for(const [batch,obj] of batches)batch.flush(obj)
  nose.position.y=joint
  if(outlineOnly)return {id,hull,nose,parts}
  const stamp=markings(hull,id)
  let emblem
  if(original){
    emblem=group(hull)
    const batch=new Batch()
    originalCrest(new Ctx(batch))
    batch.flush(emblem)
  }
  function paint(style){
    stamp(style)
    if(emblem)emblem.visible=!style.country&&!style.name
  }
  return {id,hull,nose,paint,parts}
}
