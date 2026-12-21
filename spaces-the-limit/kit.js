import * as T from 'three'

// Static shapes share a drawing call per material. Keep moving pieces under root.
const matte=new Map(), spheres=new Map()
export function mat(color, options) {
  if(!options && matte.has(color))return matte.get(color)
  const result=new T.MeshStandardMaterial({color,roughness:.82,metalness:0,...options})
  if(!options)matte.set(color,result)
  return result
}
export function canvasTexture(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
const material=m=>m?.isMaterial?m:mat(m)
const transform=(x,y,z,{rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}={})=>new T.Matrix4().compose(
  new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz))
function shadows(obj){
  obj.castShadow=!obj.material.transparent && !obj.material.userData.noCast
  obj.receiveShadow=true
  return obj
}
export function group(parent,x=0,y=0,z=0,yaw=0){
  const obj=new T.Group()
  obj.position.set(x,y,z); obj.rotation.y=yaw
  parent.add(obj); return obj
}
export function live(parent,geometry,m,x=0,y=0,z=0,options={}){
  const mesh=shadows(new T.Mesh(geometry,material(m)))
  mesh.applyMatrix4(transform(x,y,z,options))
  if(options.s)mesh.scale.fromArray(options.s)
  parent.add(mesh);return mesh
}
export const rbox=(w,h,d,r=.055)=>r<=0?new T.BoxGeometry(w,h,d):
  new T.RoundedBoxGeometry(w,h,d,2,Math.min(r,.48*Math.min(w,h,d)))
export const cylG=(top,bottom,h,n=16)=>new T.CylinderGeometry(top,bottom,h,n)
export const coneG=(r,h,n=12)=>new T.ConeGeometry(r,h,n)
export const blobG=(r,detail=1)=>new T.IcosahedronGeometry(r,detail)

export class Batch {
  parts=new Map()
  add(geo,m,pose){
    if(!geo?.isBufferGeometry||!geo.attributes.position||m==null)throw Error('A shape needs geometry and material')
    if(!pose.elements.every(Number.isFinite))throw Error('Invalid shape position or rotation')
    const paint=material(m)
    if(!this.parts.has(paint))this.parts.set(paint,new Map())
    const byShape=this.parts.get(paint)
    if(!byShape.has(geo))byShape.set(geo,[])
    byShape.get(geo).push(pose)
  }
  flush(root){
    for(const [m,byShape] of this.parts){
      const parts=[]
      for(const [geo,poses] of byShape){
        if(poses.length>=12 && !m.transparent && poses.every(p=>p.determinant()>0)){
          const mesh=shadows(new T.InstancedMesh(geo,m,poses.length))
          poses.forEach((p,i)=>mesh.setMatrixAt(i,p))
          mesh.computeBoundingSphere()
          root.add(mesh)
          continue
        }
        for(const pose of poses){
          const g=geo.index?geo.toNonIndexed():geo.clone()
          for(const key of Object.keys(g.attributes)){
            if(!['normal','position','uv'].includes(key) && !(m.vertexColors&&key==='color'))g.deleteAttribute(key)
          }
          if(!g.attributes.normal)g.computeVertexNormals()
          if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(2*g.attributes.position.count),2))
          parts.push(g.applyMatrix4(pose))
        }
      }
      if(parts.length){
        const combined=T.mergeGeometries(parts,false)
        if(!combined)throw Error('Incompatible attributes in a batch. Use live() for custom vertex formats.')
        root.add(shadows(new T.Mesh(combined,m)))
        for(const p of parts)p.dispose()
      }
    }
    this.parts.clear()
  }
}

const cube = new T.BoxGeometry(1,1,1)
const roundPosts = new Map()
const yAxis=new T.Vector3(0,1,0)
const peg=cylG(1,1,1,9)
export class Ctx {
  constructor(batch,pose=new T.Matrix4()){this.batch=batch;this.pose=pose}
  at(x=0,y=0,z=0,ry=0,s=1){
    return new Ctx(this.batch,this.pose.clone().multiply(transform(x,y,z,{ry,sx:s,sy:s,sz:s})))
  }
  add(geo,m,x=0,y=0,z=0,o={}){
    this.batch.add(geo,m,this.pose.clone().multiply(transform(x,y,z,o)))
  }
  box(w,h,d,m,x,y,z,o={}){if(o.r===0 || (o.r==null && Math.min(w,h,d)<.065)){
      this.add(cube,m,x,y,z,{...o,sx:w*(o.sx??1),sy:h*(o.sy??1),sz:d*(o.sz??1)})
    } else this.add(rbox(w,h,d,o.r),m,x,y,z,o)}
  cyl(rt,rb,h,m,x,y,z,o={}){const key=[rt,rb,h,o.n??16].join()
    if(!roundPosts.has(key))roundPosts.set(key,cylG(rt,rb,h,o.n))
    this.add(roundPosts.get(key),m,x,y,z,o)}
  cone(r,h,m,x,y,z,o={}){this.add(coneG(r,h,o.n),m,x,y,z,o)}
  torus(r,t,m,x,y,z,o={}){this.add(new T.TorusGeometry(r,t,8,o.n??28),m,x,y,z,o)}
  lathe(profile,m,x,y,z,o={}){this.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),o.n??24),m,x,y,z,o)}
  blob(r,m,x,y,z,o={}){
    const d=o.detail??1
    if(!spheres.has(d))spheres.set(d,blobG(1,d))
    this.add(spheres.get(d),m,x,y,z,{...o,sx:r*(o.sx??1),sy:r*(o.sy??1),sz:r*(o.sz??1)})
  }
  rod(a,b,r,m){
    const start=new T.Vector3(...a), delta=new T.Vector3(...b).sub(start)
    const length=delta.length()
    if(length<1e-6)return
    start.addScaledVector(delta,.5)
    const pose=new T.Matrix4().compose(start,new T.Quaternion().setFromUnitVectors(yAxis,delta.normalize()),new T.Vector3(r,length,r))
    this.batch.add(peg,m,this.pose.clone().multiply(pose))
  }
}
