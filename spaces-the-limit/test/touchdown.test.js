const {test,before}=require('node:test')
const assert=require('node:assert/strict')
let T,touchdownCamera
before(async()=>{
  T=await import('../engine/three.js')
  ;({touchdownCamera}=await import('../touchdown.js'))
})

function setup(aspect,body='earth',x=0){
  const camera=new T.PerspectiveCamera(35,aspect,.04,360)
  const vessel=new T.Group(),ink=new T.Group()
  vessel.position.set(x,1.025,0)
  ink.name='Vehicle markings'
  vessel.add(ink)
  function draw(stageTime,animated=true,height=6.249){
    const state=Object.freeze({body,x,stageTime})
    const shot=touchdownCamera(camera,state,x,{vessel},height,animated)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    assert.ok(shot.distance>camera.near&&shot.distance<camera.far)
    return shot.name
  }
  function inView(point){
    const p=point.project(camera)
    assert.ok(p.z>-1&&p.z<1)
    assert.ok(p.x>-1&&p.x<(aspect<1.2?1:.12),'horizontal '+p.x)
    assert.ok(p.y<1&&p.y>(aspect<1.2?-.1:-1),'vertical '+p.y)
  }
  return {camera,vessel,ink,draw,inView}
}

test('successful returns frame the feet, personalized cylinder, then the complete booster',()=>{
  for(const a of [.46,.75,1.2,16/9,2.2]){
    for(const x of [-2.25,2.25]){
      const {ink,camera,draw,inView}=setup(a,'earth',x)
      for(const t of [0,1.25,2.34]){
        assert.match(draw(t),/Landing/)
        assert.ok(camera.position.y>1.025)
        for(let j=0;j<4;j++){
          const leg=.08+(j+.5)*Math.PI/2
          inView(new T.Vector3(x+1.18*Math.sin(leg),1.025,1.18*Math.cos(leg)))
        }
      }
      ink.visible=false
      assert.match(draw(3.1),/Overhead/)
      ink.visible=true
      // Slim, standard and wide painted cylinders, including hull rotation.
      for(const [r,y,h,yaw] of [[.197,2.92,1.04,.34],[.306,3.032,.72,.08],[.418,2.82,1.035,.34]]){
        ink.position.y=y
        ink.rotation.y=yaw
        ink.clear().add(new T.Mesh(new T.CylinderGeometry(r,r,h,16,1,true,-.72,1.44)))
        for(const t of [2.35,3.5,4.699]){
          assert.match(draw(t),/Callsign/)
          for(const edge of [-.65,.65]){
            for(const v of [-.36,.39]){
              inView(ink.localToWorld(new T.Vector3(r*Math.sin(edge),v*Math.min(h,2*r),r*Math.cos(edge))))
            }
          }
        }
      }
      for(const h of [4.306,6.61]){
        for(const t of [4.7,5.6,7]){
          assert.match(draw(t,true,h),/Pine Ridge/)
          inView(new T.Vector3(x,1.025,0))
          inView(new T.Vector3(x,1.025+h,0))
        }
      }
    }
  }
})

test('each destination has three cuts, a stable final view and a still alternative',()=>{
  for(const body of ['earth','mars','moon','iss']){
    for(const a of [.5,1.2,16/9]){
      const {camera,draw,ink}=setup(a,body)
      ink.visible=false
      assert.equal(new Set([0,3,6].map(t=>draw(t))).size,3)
      draw(7.1)
      const end=camera.matrixWorld.clone()
      draw(1600)
      assert.ok(camera.matrixWorld.equals(end))
      assert.equal(draw(0,false),'')
      assert.ok(camera.matrixWorld.equals(end))
    }
  }
})
