import * as T from 'three'
import {airframe,profile} from 'airframes'

// One offscreen renderer serves the podium, certificates and inspection view. Copy each
// finished frame before repainting the same model for a different pilot.
let shared
export function podiumRenderer(){
  if(shared)return shared
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.1,90)
  const cache=new Map(),pads=new Map()
  const lights=new T.HemisphereLight(0xf0f6ff,0x8094b6,1.74)
  scene.add(lights)
  function light(x,y,z,color,amount){
    const lamp=new T.DirectionalLight(color,amount)
    lamp.position.set(x,y,z)
    scene.add(lamp)
  }
  light(-4,6,4,0xffeed8,2.83)
  light(4,1,-3,0x84c9ff,4.28)
  light(1,-1,3,0x9cbaff,.62)
  const hologram=new T.ShaderMaterial({
    transparent:true,
    vertexShader:`varying float edge;
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        edge=1.-abs(normalize(transformedNormal).z);
      }`,
    fragmentShader:`varying float edge;
      void main(){
        float band=step(.69,fract(gl_FragCoord.y/6.));
        gl_FragColor=vec4(.46,.8,1.,.15+.51*edge*edge+.13*band);
      }`
  })
  function rocket(id,empty){
    const key=id+(empty?'-empty':'')
    if(!cache.has(key)){
      const craft=airframe(id),body=new T.Group()
      body.add(craft.hull,craft.nose)
      if(empty)body.traverse(m=>{if(m.isMesh)m.material=hologram})
      cache.set(key,{body,paint:craft.paint})
    }
    return cache.get(key)
  }
  function pedestal(color){
    if(pads.has(color))return pads.get(color)
    const pad=new T.Group()
    const metal=new T.MeshStandardMaterial({color:0x364966,metalness:.32,roughness:.57,flatShading:true})
    const edge=new T.MeshStandardMaterial({color:0x7d94aa,metalness:.54,roughness:.38})
    const dark=new T.MeshStandardMaterial({color:0x101d34})
    const lit=new T.MeshBasicMaterial({color})
    function layer(top,bottom,y,h,material){
      const mesh=new T.Mesh(new T.CylinderGeometry(top,bottom,h,12,1,false,Math.PI/12),material)
      mesh.position.y=y
      pad.add(mesh)
    }
    layer(1,.97,.07,.14,dark)
    layer(.97,1,.158,.04,lit)
    layer(.89,.97,.494,.64,metal)
    layer(.975,.92,.809,.08,dark)
    layer(.98,.98,.863,.048,lit)
    layer(.944,.98,.927,.084,edge)
    layer(.914,.914,.984,.032,dark)
    for(const radius of [.44,.79]){
      const ring=new T.Mesh(new T.RingGeometry(radius-.014,radius,64),lit)
      ring.rotation.x=-Math.PI/2
      ring.position.y=1.004
      pad.add(ring)
    }
    const tile=new T.BoxGeometry(.048,.015,.09)
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24
      const tick=new T.Mesh(tile,i%3?edge:lit)
      tick.position.set(.654*Math.sin(a),1.007,.654*Math.cos(a))
      tick.rotation.y=a
      pad.add(tick)
    }
    pads.set(color,pad)
    return pad
  }
  return shared=function draw(canvas,row,place,inspect=false,print=false){
    const w=print?200:canvas.clientWidth,h=print?350:canvas.clientHeight
    if(!w||!h)return
    const aspect=w/h,ratio=Math.min(2,1500/Math.max(w,h))
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
    renderer.setSize(canvas.width,canvas.height,false)
    const id=row?.model??['00','00','04','06'][place]
    const p=profile(id),{body,paint}=rocket(id,!row)
    paint(row||{name:'',country:''})
    body.rotation.y=id==='00'?0:-.26
    scene.add(body)
    const color=print?'#80e9df':getComputedStyle(canvas).getPropertyValue('--medal').trim()||'#80e9df'
    const pad=pedestal(color)
    let span=10,aim=5,tilt=.155
    if(inspect){
      body.position.y=0
      body.scale.setScalar(1)
      // Tighter framing on the long, narrow tanks of Swift and Aurora.
      span=Math.max(Math.min(p.height*1.25,4.3*p.r),2.7*p.r/aspect)
      aim=p.y
      tilt=0
    }else{
      const radius=Math.min(place?4.3:2.52,aspect*4.08)
      const rise=[.75,1.83,1.29,.98][place]
      const seat=.21+radius*tilt+rise
      pad.scale.set(radius,rise,radius)
      pad.position.y=seat-rise
      scene.add(pad)
      body.position.y=seat
      body.scale.setScalar(Math.min((9.89-seat-[0,0,.94,1.55][place])/p.top,aspect*4.8))
    }
    camera.left=-(camera.right=span*aspect/2)
    camera.bottom=-(camera.top=span/2)
    camera.position.set(0,aim+tilt*28,28)
    camera.lookAt(0,aim,0)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    canvas.getContext('2d').drawImage(renderer.domElement,0,0)
    scene.remove(body,pad)
  }
}
