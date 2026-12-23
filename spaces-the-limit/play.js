import {earthFlight,ascentCamera,earthProfile} from 'ascent'
import {returnAttitude,landingAttitude,padBurn,padNozzle,steeringPulse} from 'return-attitude'
import {ascentFx} from 'ascent-fx'
import {descentBurn} from 'journey'
import {touchdownCamera} from 'touchdown'
import {padCamera,launchCamera,splitCamera,groundCamera,reentryCamera} from 'flight-cameras'
import {padToOrbit,handoffPreview} from 'pad-to-orbit'
import {profile as vehicleProfile} from 'airframes'
import {joint} from 'vessels'
import * as T from 'three'
import {preloadPlanets} from 'planets'
import {entryCamera,entryTime} from 'landfall'
import {titleView} from 'title'
import {missionView} from 'mission-view'
import {createRollout,duration} from 'rollout'
import {hangar} from 'hangar'
import {createBooth} from 'booth'
import {clockTime} from 'standings'
import {debrief} from 'debrief'
import {flightRace} from 'race'
import {createReplay} from 'replay'
import {graphics,presets,pixelRatio} from 'graphics'
import {certificates} from 'certificate'
import {makeScene} from 'orbit'
import {makeHorizon} from 'horizon'
import {makeHorizonAudio} from 'horizon-audio'
import {makeEarthReturn} from 'earth-return'

// Map the original flight to a tabletop scene. Keep the last few metres
// easy to read while compressing distant altitudes to keep the pad in view.
const altitude=h=>.25*h/(1+.014*h)
const deck=1.025
const $=id=>document.getElementById(id)
// Aft view. The game commands engine groups, with a separate landing burn.
let deckKey,engineStatus
function showEngines(s,vessel,pulse,arrival,relight){
  const earth=s.body==='earth',transfer=!earth&&!s.arrived
  const key=earth?vessel.design.id:transfer?'transfer':'lander'
  const bells=$('bells')
  if(key!==deckKey){
    deckKey=key
    const layout=earth?vessel.vessel.userData.engines:transfer?[[0,0,12],[-21,0,6],[21,0,6]]:[[0,0,15]]
    const scale=earth?28/Math.max(...layout.map(([x,z,r])=>Math.hypot(x,z)+r)):1
    bells.innerHTML=layout.map(([x,z,r])=>`<circle cx="${x*scale}" cy="${z*scale}" r="${r*scale*.93}"/>`).join('')
    // Ember uses the central landing plume between its four core bells.
    if(key==='04')bells.insertAdjacentHTML('beforeend','<circle r="3"/>')
  }
  const braking=transfer&&s.canBrake&&!s.nudge&&Flight.routeInfo(s).final
  const entry=s.phase==='approach'&&s.body!=='iss'&&descentBurn(s.body,arrival)>0
  const burn=s.power>0||entry||relight
  const ascent=s.phase==='ascent',steer=earth?pulse.direction:s.rcs
  const port=earth?Math.min(pulse.upper,pulse.lower)<-.005:steer>0
  const starboard=earth?Math.max(pulse.upper,pulse.lower)>.005:steer<0
  const nitro=s.horizon?.stage==='breakout'||s.horizon?.nitro>0
  const status=[key,burn,ascent,braking,port,starboard,steer,s.direction,entry,relight,nitro].join('/')
  if(status===engineStatus)return
  engineStatus=status
  const core=key==='04'?6:0
  for(let i=0;i<bells.children.length;i++){
    const active=relight?padNozzle(vessel.vessel.userData.engines,i):ascent?key!=='04'||i!==core:braking?i>0:i===core
    bells.children[i].classList.toggle('lit',burn&&active)
  }
  $('portJet').classList.toggle('lit',port)
  $('starboardJet').classList.toggle('lit',starboard)
  bells.classList.toggle('nitro',nitro)
  const mode=nitro?'Nitro':burn?(ascent?'Boost':braking?'Reverse':transfer?'Thrust':entry||relight?'Entry':s.direction<0?'Forward':'Brake'):steer?'Steer':port||starboard?'Trim':'Coast'
  const label=mode+(steer?' '+(steer>0?'→':'←'):'')
  $('engineState').textContent=label
  $('propulsion').setAttribute('aria-label','Engines, '+label)
}

function onboardCamera(camera,mount,x){
  mount.getWorldPosition(camera.position)
  const height=camera.position.y-deck
  // Keep screen right aligned with steering right. The gimbal looks down
  // past the fins, with a little lead toward the platform during drift.
  camera.up.set(0,0,-1)
  camera.lookAt(x*.68+height*.105,deck,camera.position.z+height*.37)
  // Hold the field of view through the descent so the pad visibly grows.
  // Only widen for large offsets that would put the target off screen.
  const halfWidth=2.74+Math.abs(x)*.54
  const spread=Math.max(.67,.49/camera.aspect,halfWidth/(height*camera.aspect),.55*Math.abs(x)/height)
  camera.fov=Math.min(110,T.MathUtils.radToDeg(2*Math.atan(spread)))
  return {name:'04  /  Onboard',distance:Math.hypot(height,camera.position.z,camera.position.x-x)}
}

// Keep the engine bells in shot as the camera passes over the booster.
// A free rotation between these views can lose it above the frame. Blend
// the bearing of the bells in camera space, preserving roll and both ends.
function followBells(camera,above,x,y,u){
  const bells=new T.Vector3(x,deck+y,0)
  const bearing=view=>bells.clone().sub(view.position)
    .applyQuaternion(view.quaternion.clone().invert()).normalize()
  const target=bearing(camera).lerp(bearing(above),u).normalize()
  camera.position.lerp(above.position,u)
  camera.quaternion.slerp(above.quaternion,u)
  camera.fov=T.MathUtils.lerp(camera.fov,above.fov,u)
  camera.quaternion.multiply(new T.Quaternion().setFromUnitVectors(target,bearing(camera)))
}

function flightCamera(camera,x,y){
  const height=Math.max(17.7+2.22*y,10.8/camera.aspect,(8+Math.abs(x)*1.43)/camera.aspect)
  const pitch=.39-.017*y
  camera.fov=30+1.1*y
  const distance=height/(2*Math.tan(camera.fov*Math.PI/360))
  const centerX=x*.49,centerY=deck+(.202+.0031*y+(camera.aspect<.8?.024:0))*height
  camera.position.set(centerX,centerY+Math.sin(pitch)*distance,Math.cos(pitch)*distance)
  camera.lookAt(centerX,centerY,0)
  return distance
}

export function play({renderer,camera,world,art,light,render,dark}){
  document.body.append($('gamePage').content.cloneNode(true))
  const booth=new URLSearchParams(location.search).has('booth')?createBooth(art.ship,renderer):null
  const race=flightRace(booth,art.ship,world)
  // The steering thrusters stay attached through the 180 m camera handoff.
  const engines=ascentFx(art.ship.vessel,art.ship.spill),steering=steeringPulse()
  camera.far=360
  // Generate planet surfaces once, outside the control loop.
  const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,35))
  const earthReady=preloadPlanets(idle)
  const scenes=new Map()
  const destination=site=>{
    if(!scenes.has(site))scenes.set(site,makeScene(site))
    return scenes.get(site)
  }
  const overlay=$('world'),ctx=overlay.getContext('2d')
  const horizon=makeHorizon(camera,render,ctx,(...args)=>earthReturn(...args,night))
  const opening=titleView({world,camera,art,renderer,render,light})
  let lastTitle=-100,exitFlight,preview,lastSite,lastInspect=false,lastCount=0
  // Prepare the curved landscape while the pilot is still at the pad.
  const prepareExit=()=>exitFlight??=earthFlight(world,art)
  const earthReturn=makeEarthReturn({world,art,camera,renderer,render,prepareExit,altitude})
  // Queue upcoming shaders once during setup, never wait for them to finish.
  // Direct starts and devices without parallel linking retain lazy drawing.
  const prepared=new Set()
  function prepareFlight(mission,previewOnly=false){
    function schedule(key,build){
      if(prepared.has(key))return
      prepared.add(key)
      earthReady.then(()=>idle(()=>{
        if(renderer.getContext().isContextLost()){prepared.delete(key);return}
        const scene=build()
        render.prepare?.(scene)
      }))
    }
    schedule('earth',()=>{prepareExit();return world})
    if(mission===5&&render.prepare)schedule('rescue',horizon.prepare)
    if(mission>1&&!previewOnly&&render.prepare){
      // Missions 2–4 cast a directional shadow in orbit. Vesper does not.
      const shadow=mission!==5
      schedule(shadow?'transfer':'vesper',()=>handoffPreview(world,destination('space'),shadow))
    }
  }
  renderer.domElement.addEventListener('webglcontextrestored',()=>prepared.clear())
  function title(ms,site,countdown=0){
    const still=Scene.graphics.reduced
    race.hide()
    const inspect=!!booth&&!site&&booth.inspecting()
    if(!dirty&&lastSite===site&&lastInspect===inspect&&lastCount===countdown&&(still||ms-lastTitle<32))return
    lastCount=countdown
    engines(null)
    exitFlight?.leave(night)
    if(booth&&dirty)ctx.clearRect(0,0,innerWidth,innerHeight)
    const dt=Math.min(.12,(ms-lastTitle)/1000)
    if(site){
      opening.leave(night)
      preview??=missionView(camera,render)
      preview.draw(site,dt,dirty,still)
    }else{
      camera.far=360
      opening.draw(dt,dark,!!booth,inspect,countdown,still)
    }
    lastInspect=inspect
    lastSite=site
    lastTitle=ms;dirty=false
    $('status').hidden=true
    document.body.dataset.ready='yes'
  }
  let liveTime=2.5,lastShadow=-1,night=+dark,dirty=true
  const v=new T.Vector3()
  let xScale=.25
  const project=(x,h)=>{
    v.set(x,deck+altitude(h),0).project(camera)
    return [(1+v.x)*innerWidth*.5,(1-v.y)*innerHeight*.5]
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight
    const ratio=Math.min(2,devicePixelRatio)
    const g=Scene.graphics
    renderer.setPixelRatio(pixelRatio(g.level,innerWidth,innerHeight,ratio))
    render.contact?.(presets[g.level].contact)
    renderer.setSize(innerWidth,innerHeight)
    g.sync()
    overlay.width=Math.round(innerWidth*ratio);overlay.height=Math.round(innerHeight*ratio)
    ctx.setTransform(ratio,0,0,ratio,0,0)
    booth?.attract.invalidate()
    dirty=true
  }
  function onboardGuide(s,x){
    // Project the point directly below the rocket and the safe limits
    // onto the same deck plane. The reticle does not predict drift.
    ctx.clearRect(0,0,innerWidth,innerHeight)
    const [cx,cy]=project(x,0)
    const color=Math.abs(s.x)>Flight.LIMIT||Math.abs(s.vx)>Flight.SAFE_X?'#ffbf65':'#86fff1'
    ctx.save()
    ctx.lineCap='round'
    ctx.lineJoin='round'
    function outline(tint){
      ctx.lineWidth=5;ctx.strokeStyle='#082d42cf';ctx.stroke()
      ctx.lineWidth=2;ctx.strokeStyle=tint;ctx.stroke()
    }
    ctx.beginPath()
    for(const sign of [-1,1]){
      const [px,py]=project(sign*Flight.LIMIT*.25,0)
      ctx.moveTo(px-sign*5,py-9);ctx.lineTo(px,py-9)
      ctx.lineTo(px,py+9);ctx.lineTo(px-sign*5,py+9)
    }
    outline('#85ffed')
    ctx.translate(cx,cy)
    ctx.beginPath()
    ctx.arc(0,0,11,0,2*Math.PI)
    for(let j=0;j<4;j++){
      ctx.moveTo(7,0);ctx.lineTo(18,0);ctx.rotate(Math.PI/2)
    }
    outline(color)
    ctx.beginPath();ctx.arc(0,0,2.5,0,2*Math.PI)
    ctx.fillStyle=color;ctx.fill()
    ctx.restore()
  }
  function guide(s,x){
    ctx.clearRect(0,0,innerWidth,innerHeight)
    if(s.phase==='ready'||s.phase==='done'||s.h<.1)return
    const limits=Flight.planets[s.body]
    const [rx,ry]=project(x,s.h),[sx,sy]=project(x,0)
    const [left]=project(-limits.limit*xScale,0),[right]=project(limits.limit*xScale,0)
    const ok=Math.abs(s.x)<=limits.limit
    const bright=ok?'#86fff1':'#ffbc62'
    const stroke=(ax,ay,bx,by,width,color)=>{
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by)
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
    }
    ctx.save()
    ctx.lineCap='round'
    if(s.phase==='return'&&s.h>=Flight.bottom(s)&&s.fuel>0){
      const top=project(0,Flight.zone(s))[1],bottom=project(0,Flight.bottom(s))[1]
      const center=(left+right)/2,span=Math.max(90,(right-left)*.98)
      const gap=(right-left)*.27
      ctx.save()
      ctx.beginPath()
      ctx.rect(center-span,top,2*span,bottom-top)
      ctx.rect(rx-gap,ry-2*span,gap*2,2*span)
      // Keep the first landing burn visible through the braking band.
      if(s.body==='earth'&&s.power)ctx.rect(rx-gap*.37,ry,gap*.74,span)
      ctx.clip('evenodd')
      const shade=ctx.createLinearGradient(center-span,0,center+span,0)
      shade.addColorStop(0,'#125c6800');shade.addColorStop(.22,'#096579ad')
      shade.addColorStop(.78,'#096579ad');shade.addColorStop(1,'#125c6800')
      ctx.fillStyle=shade;ctx.fillRect(center-span,top,2*span,bottom-top)
      for(const y of [top+2,bottom-2]){
        ctx.setLineDash([8,6])
        stroke(center-span*.86,y,center+span*.86,y,4,'#0a365eae')
        stroke(center-span*.86,y,center+span*.86,y,2,'#8fffff')
      }
      ctx.restore()
    }
    if(s.h>2){
      const start=s.power?Math.min(sy,ry+(right-left)*.38):ry+2
      ctx.setLineDash([2,7])
      stroke(rx,start,sx,sy,4,'#11364ab8');stroke(rx,start,sx,sy,2,bright)
      ctx.setLineDash([])
      for(const m of [left,right]){
        stroke(m,sy-6,m,sy+6,6,'#082c3e');stroke(m,sy-6,m,sy+6,3,'#81ffed')
      }
      ctx.beginPath();ctx.arc(sx,sy,5,0,2*Math.PI)
      ctx.fillStyle=bright;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#0d3c50';ctx.stroke()
    }
    ctx.restore()
  }
  let flyToOrbit
  const trackerPower=s=>Scene.cinematics&&!Scene.graphics.reduced?padBurn(s):0
  const ease=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
  function draw(s,dt,launching,countdown=0,replayView){
    const still=Scene.graphics.reduced
    if(!replayView&&!dirty&&dt===0&&night===+dark)return
    lastCount=null // Always repaint the booth pad when a cinematic countdown is canceled.
    if(s.horizon){
      opening.leave(night)
      if(!s.horizon.homebound||s.horizon.jumpAge<6.78)exitFlight?.leave(night)
      engines(null)
      race.hide()
      if(!s.preview)showEngines({...s,power:s.horizon.power||+s.horizon.burn,rcs:s.horizon.steer},art.ship,null,0,false)
      horizon.draw(s.horizon,dt,Scene.cinematics&&!still,replayView,s.preview)
      $('status').hidden=true
      document.body.dataset.ready='yes'
      dirty=false
      return
    }
    const cinema=replayView?!still:Scene.cinematics,solo=s.mission===1,remote=s.body!=='earth',dock=s.body==='iss'
    const counting=cinema&&s.phase==='ready'&&countdown>0
    const rangeShot=counting&&countdown<1
    if(!rangeShot)opening.leave(night)
    const handoff=s.phase==='handoff'&&cinema&&!still
    const arrival=remote&&!dock?entryTime(s):0
    const climbing=!remote&&(['ascent','staging','separation','coast','entry'].includes(s.phase)||s.phase==='done'&&s.h>1)
    const flight=remote?destination('space'):null
    const air=climbing||counting&&!rangeShot
    camera.far=flight||air?3800:360
    xScale=remote&&!dock&&!handoff&&s.mission!==5?1.88/Flight.planets[s.body].limit:.25
    // Follow the vehicle as the terrain recedes. Drift is in pad metres,
    // so it occupies less of the view at altitude, exactly like the base.
    const x=xScale*(handoff?s.recoveryX||0:s.x)*(solo?1-ease(s.h,180,3200):1)
    const y=altitude(s.h)
    const profile=air?earthProfile(s.h,y):null
    const attitude=returnAttitude(s)
    const relight=trackerPower(s)
    const pulse=steering(s,attitude)
    showEngines(s,art.ship,pulse,arrival,relight>0)
    const ascent=s.phase==='ascent',done=s.phase==='done'
    if(!replayView&&(!still||s.phase!=='ready'))liveTime+=dt
    // Effects must advance on a scrub as well as on a rendered frame.
    const t=replayView?2.5+s.time+(done?s.stageTime:0):liveTime
    const landed=s.phase==='recovered'||(done&&s.success)
    if(night!==+dark){
      night=still?+dark:T.MathUtils.damp(night,+dark,5,dt)
      if(Math.abs(night-Number(dark))<.005)night=+dark
      light(night)
    }
    if(!air)exitFlight?.leave(night)
    let staging
    if(!remote||handoff){
      art.pose({x,y,...(landed?{}:landingAttitude(s)),power:s.power,crash:done&&!s.success&&s.h<.1,
        launchTime:ascent?s.time:null,separated:s.separated,
        delugeTime:s.phase==='ready'?countdown-3:ascent||s.phase==='coast'?s.time:null,
        touchdown:landed?s.stageTime:handoff?(s.recoveryTime??0)+s.stageTime:null},t)
      if(air){
        const tracking=cinema&&!still&&(!replayView||replayView==='cinematic')
        staging=prepareExit().update(s,t,night,y,profile,attitude,tracking)
      }
      if(!handoff&&art.root.visible)art.update(still?2.5:t,climbing?s.h:0)
    }
    engines(remote?null:s,t,pulse,relight)
    if(flight)flight.update(s,t,x,y,night)
    const onboard=cinema&&!remote&&s.phase==='return'&&s.h>Flight.zone(s)+15&&Math.abs(x)<Math.max(5,.7*(y+4)*camera.aspect)
    camera.up.set(0,1,0)
    let shot=null
    if(onboard)shot=onboardCamera(camera,art.cameraMount,x)
    else if(counting)shot=padCamera(camera,deck,vehicleProfile(art.ship.design.id).top,countdown,booth&&!$('app').classList.contains('attracting'))
    else if((launching||solo)&&ascent&&cinema)shot=launchCamera(camera,x,deck,y,s.time)
    else if(cinema&&staging)shot=splitCamera(camera,art.ship,staging)
    else if(relight)shot=groundCamera(camera,art,s.h,s.separated?joint:vehicleProfile(art.ship.design.id).top)
    else if(cinema&&!still&&s.phase==='entry'&&!remote&&s.peak>4800&&s.h<=38500){
      const height=s.separated?joint:vehicleProfile(art.ship.design.id).top
      shot=reentryCamera(camera,art,s.h,height)
    }
    let distance
    function frame(cx,cy,h,minWidth,pitch=.08,angle=35,yaw=0){
      camera.fov=angle
      distance=Math.max(h,minWidth/camera.aspect)/(2*Math.tan(angle*Math.PI/360))
      const reach=Math.cos(pitch)*distance
      camera.position.set(cx+Math.sin(yaw)*reach,cy+Math.sin(pitch)*distance,Math.cos(yaw)*reach)
      camera.lookAt(cx,cy,0)
    }
    function blendView(start,u){
      camera.position.lerp(start.position,1-u)
      camera.quaternion.slerp(start.quaternion,1-u)
      camera.fov=lerp(start.fov,camera.fov,u)
    }
    const perspective=()=>{
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
    function landingView(){
      if(dock){
        frame(0,-1.15,14.67,Math.max(8.74,Math.abs(s.x)*1.69+3),.132)
      }else{
        const settle=done?ease(s.stageTime,0,1.27):0
        frame(lerp(x*.42,x,settle),lerp(2.89+.443*y,2.39,settle),
          lerp(11.8+1.21*y,5.76,settle),lerp(Math.max(9,8.4+1.4*Math.abs(x)),4.908,settle),
          lerp(.438,.403,settle),lerp(35,28,settle))
      }
    }
    if(landed){
      const height=s.separated?joint:vehicleProfile(art.ship.design.id).top
      shot=touchdownCamera(camera,s,x,art.ship,height,cinema&&!still)
      distance=shot.distance
    }else if(climbing&&!shot){
      ascentCamera(s,deck+y,frame,x,cinema&&attitude?attitude.track:0,camera.aspect)
      if(s.phase==='entry'&&s.h<430){
        // Ease onto the physical camera mount before manual recovery begins.
        const above=camera.clone(),u=ease(s.h,180,430),far=distance
        const near=cinema?onboardCamera(camera,art.cameraMount,x).distance:flightCamera(camera,x,y)
        distance=lerp(near,far,u)
        if(cinema)followBells(camera,above,x,y,u)
        else blendView(above,1-u)
      }else if((ascent||solo&&s.phase==='coast')&&!cinema&&s.h<156){
        // The pad lens is much farther away than the tracking lens. Blend
        // their aim points so the stack stays centred on a narrow screen.
        const above=camera.clone(),far=distance,u=ease(s.h,12,156)
        const near=flightCamera(camera,x,y)
        const focus=(cam,d)=>new T.Vector3(0,0,-d).applyQuaternion(cam.quaternion).add(cam.position)
        const target=focus(camera,near).lerp(focus(above,far),u)
        camera.position.lerp(above.position,u)
        camera.lookAt(target)
        camera.fov=lerp(camera.fov,above.fov,u)
        distance=camera.position.distanceTo(target)
      }
    }else if(remote){
      const side=s.side||0
      const rig=Math.max(1,.936/camera.aspect)
      const reach=11.25*rig
      camera.fov=48
      camera.position.set(side*.91,reach*.324,reach)
      camera.lookAt(side*.93,.64,-reach*.94)
      distance=reach
      if(!dock&&s.arrived){
        if(s.phase==='approach')distance=entryCamera(camera,s,x,frame,still)
        else landingView()
      }else if(dock&&s.arrived){
        const dip=s.phase==='approach'?ease(s.stageTime,0,Flight.entryDuration(s)):1
        const start=camera.clone()
        landingView()
        blendView(start,ease(dip,0,.86))
      }
    }else if(s.phase==='ready'&&!shot){
      const a=ease(camera.aspect,1.08,1.72)
      const mid=.22+5.57*a,h=Math.max(15.74,10/camera.aspect)
      camera.fov=16
      distance=h/(2*Math.tan(camera.fov*Math.PI/360))
      camera.position.set(mid,2.88+distance*.564,distance*.82577)
      camera.lookAt(mid,2.88,0)
    }else distance=shot?.distance??flightCamera(camera,x,y)
    const name=shot?.name??''
    if($('camera').textContent!==name){
      $('camera').textContent=name
      $('app').classList.toggle('filming',!!shot)
      $('app').classList.toggle('onboard',onboard)
      dirty=true
    }
    if(replayView&&replayView!=='cinematic'&&!handoff){
      camera.up.set(0,1,0)
      const height=s.separated?joint:vehicleProfile(art.ship.design.id).top
      if(!remote&&replayView==='onboard'){
        distance=onboardCamera(camera,art.cameraMount,x).distance
      }else{
        // Before arrival the tracking camera rides alongside the probe.
        // Once on approach, anchor it to the pad or station instead.
        const payload=flight?.scene.getObjectByName('Orbital payload')
        const point=payload?payload.position.clone():art.ship.vessel.localToWorld(new T.Vector3(0,height*.46,0))
        if(payload)point.y+=s.arrived?1:0
        if(replayView==='onboard'){
          camera.fov=76
          if(s.arrived&&s.phase!=='approach'&&!dock){
            camera.position.copy(point).add(new T.Vector3(1.55,1.48,1.1))
            camera.lookAt(point.x+.88,point.y-1.75,point.z-.04)
          }else{
            camera.position.copy(point).add(new T.Vector3(1.15,1.3,1.65))
            camera.lookAt(point.x+.46,point.y+.36,point.z-3)
          }
          distance=camera.position.distanceTo(point)
        }else{
          if(!remote)camera.position.set(.16,deck+1.08,-5.6)
          else if(!s.arrived||s.phase==='approach')camera.position.copy(point).add(new T.Vector3(6,1.9,4))
          else camera.position.set(4.8,dock?-1:1.28,6.4)
          camera.lookAt(point)
          distance=camera.position.distanceTo(point)
          const span=remote?6.2:height*1.65
          camera.fov=T.MathUtils.radToDeg(2*Math.atan(span*Math.max(1,.71/camera.aspect)/(2*distance)))
        }
      }
    }
    if(dock&&flight)camera.applyMatrix4(flight.motion)
    perspective()
    if(air&&!still)exitFlight.comets(s,camera,!shot)
    if(replayView)race.hide()
    else race.draw(s,camera,altitude,deck,night)
    world.fog.near=distance+(s.phase==='ready'?7:2)
    world.fog.far=distance+39
    if(rangeShot)opening.padSky(dark,distance)
    if(climbing){
      const reveal=ease(s.h,55,908)
      world.fog.near+=reveal*10
      // Keep the same catchment visible as the camera leaves the clouds.
      const {height,scale:unit}=profile
      world.fog.near+=Math.max(0,height-65)*unit
      world.fog.far+=reveal*(172+.88*height)*unit+height*.8*unit
    }
    if(dirty||Math.abs(t-lastShadow)>presets[Scene.graphics.level].shadowInterval||arrival>0&&arrival<1){
      renderer.shadowMap.needsUpdate=true;lastShadow=t
    }
    const distant=flight?1-ease(arrival,.68,1):climbing?ease(s.h,115,1830):0
    if(handoff){
      flyToOrbit??=padToOrbit(world,art,flight,prepareExit().hills)
      flyToOrbit(camera,s,x,t,night,render)
    }else render(flight?.scene??world,distance,onboard ? .18 : 1-.82*distant,distant)
    if(replayView)ctx.clearRect(0,0,innerWidth,innerHeight)
    else if(flight&&arrival<1){
      ctx.clearRect(0,0,innerWidth,innerHeight)
      if(dock&&s.phase==='return'){
        const point=(x,y)=>{
          const p=new T.Vector3(x,y,0).applyMatrix4(flight.motion).project(camera)
          return [(1+p.x)*innerWidth*.5,(1-p.y)*innerHeight*.5]
        }
        const [px,py]=point(0,1),[rx,ry]=point(s.x*.61,1-.257*s.h)
        ctx.save();ctx.lineWidth=2.5;ctx.strokeStyle=Math.abs(s.x)<=1.1?'#60ffec':'#ffad55'
        ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,ry);ctx.lineTo(rx,ry);ctx.stroke()
        ctx.setLineDash([]);ctx.beginPath();ctx.arc(px,py,13,0,Math.PI*2);ctx.stroke();ctx.restore()
      }
    }else if(onboard)onboardGuide(s,x)
    else if(shot||climbing||s.phase==='handoff'||s.phase==='approach')ctx.clearRect(0,0,innerWidth,innerHeight)
    else guide(s,x)
    if(dirty){
      $('status').hidden=true
      document.body.dataset.ready='yes'
      dirty=false
    }
  }
  $('explore').onclick=()=>{location.search='?explore&site='+$('explore').dataset.site+(dark?'&night':'')}
  const button=$('dusk')
  function icon(){
    button.setAttribute('aria-pressed',String(dark))
    button.textContent=dark?'☀':'☾'
  }
  icon()
  button.onclick=()=>{dark=!dark;icon();dirty=true}
  window.addEventListener('keydown',e=>{
    if($('garage').hidden&&!e.target.matches?.('input')&&e.code==='KeyN'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)button.click()
  })
  let carrier
  const rollout={
    duration,
    draw(seconds){
      engines(null)
      exitFlight?.leave(night)
      if(!booth)opening.leave(night)
      if(night!==+dark){night=+dark;light(night)}
      carrier??=createRollout({world,art,camera,renderer,render,padSky:booth&&opening.padSky})
      carrier.draw(seconds,night)
    },
    leave(){carrier?.leave();dirty=true}
  }
  window.Scene={canvas:renderer.domElement,draw,title,resize,rollout,booth,clockTime,debrief,race,trackerPower,certificate:certificates(art.ship),hangar:hangar(art.ship,renderer,booth),reset:()=>{dirty=true}}
  Object.assign(window.Scene,{horizon,horizonAudio:makeHorizonAudio(),prepareFlight,replay:createReplay(art.ship,booth)})
  Scene.graphics=graphics(()=>{
    resize()
    window.dispatchEvent(new Event('flightgraphics'))
  })
  const script=document.createElement('script')
  script.textContent=$('flight-code').textContent
  document.body.append(script)
}
