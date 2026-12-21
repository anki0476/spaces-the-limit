import * as T from 'three'
import {Batch,Ctx,group} from 'kit'
import {joint} from 'vessels'
import {profile,airframe} from 'airframes'

const $=id=>document.getElementById(id)
const {clamp,lerp,smoothstep}=T.MathUtils
const ink=new T.MeshPhongMaterial({color:0x144895,specular:0x245b8e,shininess:26,emissive:0x021345})
const selected=new T.MeshPhongMaterial({color:0x087cbe,emissive:0x075389})
const pencil=new T.LineBasicMaterial({color:0xc5eaff,transparent:true,opacity:.82})
const guide=new T.LineDashedMaterial({color:0x94dfff,dashSize:.045,gapSize:.048,transparent:true,opacity:.8})
const labels={core:'Main stage',nose:'Upper stage',engines:'Engine cluster',adapter:'Stage interface',avionics:'Guidance unit'}

// Reveal the normally enclosed coupling and flight computer between stages.
function internals(vehicle,parts,r){
  for(const kind of ['adapter','avionics']){
    const obj=group(vehicle),b=new Batch(),c=new Ctx(b)
    if(kind==='adapter'){
      for(const h of [-.135,.135])c.cyl(r,r,.058,0x244478,0,h,0,{n:24})
      for(let i=0;i<12;i++){
        const q=c.at(0,0,0,i*Math.PI/6)
        q.rod([0,-.11,r*.89],[r*.44,.11,r*.79],.017,0xc0d9eb)
      }
    }else{
      c.cyl(.8*r,.8*r,.22,0x77aaff,0,0,0,{n:12})
      for(let i=0;i<8;i++)c.at(0,0,0,i*Math.PI/4).box(.126,.153,.063,0xc0d9eb,0,0,r*.836)
      c.cyl(.51*r,.51*r,.046,0x719ebc,0,.129,0,{n:16})
    }
    b.flush(obj)
    parts.push({kind,obj})
  }
}

// Extract hard edges once, after batching. Instanced fasteners need their
// instance transforms baked into the linework as well.
export function trace(part,threshold=27){
  const vertices=[],v=new T.Vector3(),m=new T.Matrix4()
  part.meshes=[]
  for(const mesh of part.obj.children){
    if(!mesh.isMesh)continue
    part.meshes.push([mesh,mesh.material])
    const edges=new T.EdgesGeometry(mesh.geometry,threshold)
    const a=edges.attributes.position
    if(mesh.isInstancedMesh){
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,m)
        for(let k=0;k<a.count;k++){
          v.fromBufferAttribute(a,k).applyMatrix4(m)
          vertices.push(v.x,v.y,v.z)
        }
      }
    }else for(const n of a.array)vertices.push(n)
    edges.dispose()
  }
  const lines=new T.BufferGeometry()
  lines.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  part.edges=new T.LineSegments(lines,pencil)
  part.edges.scale.set(1.006,1.00015,1.006)
  part.obj.add(part.edges)
  return part.edges
}
function schematic(vehicle,id){
  const {parts}=vehicle
  internals(vehicle.assembly,parts,Math.min(.32,profile(id).r))
  for(const part of parts){
    if(part.kind==='side')part.label=['01','02','06'].includes(id)?'Stabilizer':'Side booster'
    else part.label=labels[part.kind]
    const bounds=new T.Box3()
    for(const m of part.obj.children){
      if(m.isInstancedMesh){m.computeBoundingBox();bounds.union(m.boundingBox)}
      else{m.geometry.computeBoundingBox();bounds.union(m.geometry.boundingBox)}
    }
    part.center=bounds.getCenter(new T.Vector3())
    trace(part)
    if(part.kind==='core')continue
    const delta=new T.Vector3()
    if(part.kind==='side'){
      delta.set(part.x,0,part.z).normalize().multiplyScalar(1.16)
      delta.y=-.14-.54*Math.sign(part.z||0)
    }
    if(part.kind==='nose')delta.y=2.22
    if(part.kind==='engines')delta.y=-1.1
    if(part.kind==='adapter'||part.kind==='avionics'){
      delta.y=part.kind==='adapter'?.61:1.44
      part.internal=true
    }
    part.delta=delta
    if(part.internal)continue
    const points=[]
    const {x,y,z}=part.center
    const origins=part.kind==='nose'?[new T.Vector3(.18,.03,0),new T.Vector3(-.18,.03,0)]:
      part.kind==='engines'?[new T.Vector3(0,.2,0)]:[new T.Vector3(x,y,z)]
    for(const a of origins)points.push(a,a.clone().add(delta))
    const line=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),guide)
    line.computeLineDistances()
    part.guide=line
    part.obj.parent.add(line)
  }
  vehicle.traced=true
}

export function createBench(onInspect){
  const area=$('bayViewport'),still=matchMedia('(prefers-reduced-motion: reduce)').matches
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  const surface=renderer.domElement
  area.append(surface)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,4,-4,.1,80)
  camera.position.z=24
  const swing=group(scene),roll=group(swing)
  scene.add(new T.HemisphereLight(0xeaf7ff,0x8396bc,1.68))
  function sun(x,y,z,color,value){
    const l=new T.DirectionalLight(color,value)
    l.position.set(x,y,z)
    scene.add(l)
  }
  sun(-4,6,3,0xfff1db,3.05)
  sun(4,1,-3,0x88d4ff,3.8)
  sun(1,-4,2,0x8aabff,.48)
  const cache=new Map()
  let current,blue=false,expanded=false,unfold=0,spread=0,upright=0,yaw=0,pitch=0,zoom=1,target=1
  let hovered=null,focused=null,focusMark=false,dirty=true,width=0,height=0,stamp=0,entry=0
  const center=new T.Vector3(),desired=new T.Vector3()
  function mount(id){
    if(current?.id===id)return
    if(current)roll.remove(current.assembly)
    if(!cache.has(id)){
      const craft=airframe(id,true)
      craft.assembly=new T.Group()
      craft.assembly.add(craft.hull,craft.nose)
      cache.set(id,craft)
    }
    current=cache.get(id)
    roll.add(current.assembly)
    if(blue&&!current.traced)schematic(current,id)
  }
  function hover(part){
    if(part===hovered)return
    hovered=part
    surface.style.cursor=part?'pointer':''
    if(!focused&&!focusMark){
      $('bayReadout').hidden=!part
      $('bayReadout').textContent=part?.label||''
    }
    dirty=true
  }
  function focus(part=null,mark=false){
    hover(null)
    focused=part;focusMark=mark
    target=part||mark?2.16:1
    const read=$('bayReadout')
    read.hidden=!(part||mark)
    read.textContent=mark?'Hull markings':part?.label||''
    $('zoomMark').setAttribute('aria-pressed',mark)
    dirty=true
  }
  function reset(){
    focus()
    yaw=pitch=0
  }
  function setView(isBlue,split=isBlue){
    blue=isBlue;expanded=split
    if(blue&&current&&!current.traced)schematic(current,current.id)
    reset()
  }
  function choose(style){
    mount(style.id);current.paint(style)
    reset();zoom=1;upright=unfold=spread=0;entry=still?1:0;stamp=0
  }
  function paint(style){
    current.paint(style)
    dirty=true
  }
  function arrange(){
    if(!current.traced)return
    for(const part of current.parts){
      part.obj.visible=!part.internal||spread>.07
      const selectedPart=part===(hovered||focused)
      for(const [mesh,m] of part.meshes)mesh.material=blue?(selectedPart?selected:ink):m
      part.edges.visible=blue
      if(part.internal){
        const s=smoothstep(spread,.1,.56)
        part.obj.scale.setScalar(.01+s*.99)
        part.obj.position.y=joint+part.delta.y*spread
      }else if(part.delta)part.obj.position.copy(part.delta).multiplyScalar(spread)
      if(part.guide)part.guide.visible=blue&&spread>.96
    }
  }
  function render(now){
    if(!current)return
    const w=area.clientWidth,h=area.clientHeight
    if(w<1||h<1)return
    const dt=stamp?Math.min(.065,Math.max(.001,(now-stamp)*.001)):.016
    stamp=now
    if(w!==width||h!==height){
      width=w;height=h
      renderer.setPixelRatio(Math.min(2,devicePixelRatio))
      renderer.setSize(w,h,false);dirty=true
    }
    const difference=Number(expanded)-unfold
    if(!dirty&&!difference&&upright===Number(focusMark)&&entry===1&&Math.abs(zoom-target)<.001&&center.distanceToSquared(desired)<.000001)return
    dirty=false
    entry=still?1:Math.min(1,entry+dt*1.8)
    const ease=still?1:1-Math.exp(-dt*9)
    // Ease both ends of the travel, including reversing mid-animation.
    unfold=still?Number(expanded):clamp(unfold+Math.sign(difference)*dt*(expanded?1.14:1.34),0,1)
    spread=smoothstep(unfold,0,1)
    upright=lerp(upright,Number(focusMark),ease)
    if(Math.abs(upright-Number(focusMark))<.001)upright=Number(focusMark)
    zoom+=(target-zoom)*ease
    const {id,assembly}=current,p=profile(id)
    const aspect=w/h
    const angle=clamp(Math.atan(aspect)-.095+.085*spread,.26,1.33)
    swing.rotation.z=-lerp(angle,.02,upright*.94)
    swing.rotation.x=pitch-.13
    roll.rotation.y=yaw-(id==='00'?0:.26)+.19*(1-entry)+.7*spread
    assembly.position.y=-p.top*.5-.56*spread
    arrange()
    swing.updateMatrixWorld(true)
    if(focusMark)desired.set(0,p.y,0).applyMatrix4(assembly.matrixWorld)
    else if(focused)desired.copy(focused.center).applyMatrix4(focused.obj.matrixWorld)
    else desired.set(0,0,0)
    if(entry<=.04||still)center.copy(desired)
    else center.lerp(desired,ease)
    const span=p.top+3.32*spread,r=1.45+spread*1.22
    const vertical=span*Math.cos(angle)+r*Math.sin(angle),horizontal=span*Math.sin(angle)+r*Math.cos(angle)
    const fit=Math.max(vertical,horizontal/aspect)*1.066
    const size=.5*fit/zoom*(1+.11*(1-entry)**2)
    camera.left=-size*aspect;camera.right=size*aspect
    camera.bottom=-size;camera.top=size
    camera.position.set(center.x,center.y-(focused||focusMark?0:.064)*size,24)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  // The seven selectors are real renders of the same meshes as the booster.
  function thumbnails(targets){
    renderer.setPixelRatio(1);renderer.setSize(320,200,false)
    camera.left=-4;camera.right=4;camera.top=2.5;camera.bottom=-2.5
    camera.updateProjectionMatrix()
    for(const [id,canvas] of targets){
      mount(id)
      current.paint({name:'',country:''})
      const p=profile(id)
      current.assembly.position.y=-p.top*.5
      swing.rotation.set(-.11,0,-.96)
      roll.rotation.y=-.28
      camera.zoom=6.4/p.top
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      canvas.getContext('2d').drawImage(surface,0,0)
    }
    camera.zoom=1
  }
  const ray=new T.Raycaster()
  function underPointer(e){
    const rect=surface.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
    const meshes=new Map()
    for(const p of current.parts)if(p.obj.visible)for(const [m] of p.meshes)meshes.set(m,p)
    const hit=ray.intersectObjects([...meshes.keys()],false)[0]
    return hit?meshes.get(hit.object):null
  }
  function pick(e){
    if(!blue){if(focusMark||target!==1)reset();return}
    const part=underPointer(e)
    focus(part===focused?null:part)
  }
  const pointers=new Map()
  let moved=0
  function scale(by){target=clamp(target*by,.78,4.2);dirty=true}
  surface.onpointerdown=e=>{
    if(e.button!==0)return
    hover(null)
    if(!pointers.size)moved=0
    pointers.set(e.pointerId,e)
    surface.setPointerCapture(e.pointerId)
  }
  surface.onpointermove=e=>{
    const old=pointers.get(e.pointerId)
    if(!old){
      if(blue&&e.pointerType==='mouse')hover(underPointer(e))
      return
    }
    const dx=e.clientX-old.clientX,dy=e.clientY-old.clientY
    moved+=Math.abs(dx)+Math.abs(dy)
    if(pointers.size>1){
      const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId)
      const dist=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY)
      scale(dist(e)/Math.max(1,dist(old)));moved=50
    }else{
      yaw+=dx*.011
      pitch=clamp(pitch+dy*.008,-.91,.94)
    }
    pointers.set(e.pointerId,e);dirty=true
  }
  surface.onpointerup=e=>{
    if(pointers.has(e.pointerId)&&moved<5)pick(e)
    pointers.delete(e.pointerId)
  }
  surface.onpointerleave=()=>hover(null)
  surface.onpointercancel=surface.onlostpointercapture=e=>pointers.delete(e.pointerId)
  surface.onwheel=e=>{e.preventDefault();scale(Math.exp(-.0014*e.deltaY))}
  $('zoomLess').onclick=()=>scale(1/1.27)
  $('zoomMore').onclick=()=>scale(1.27)
  $('bayHome').onclick=reset
  $('zoomMark').onclick=()=>{
    if(focusMark)return reset()
    if(blue)onInspect()
    reset();focus(null,true)
  }
  return {choose,paint,render,thumbnails,setView}
}
