const assert=require('node:assert/strict')
const {withPair}=require('./booth-pair.cjs')

withPair(async({player:p,screen,frame,shot,equip,advance,next,rows,wait})=>{
  const text=id=>p.textContent('#'+id)
  const visible=id=>p.isVisible('#'+id)
  const draw=async(name,dt=40)=>{
    await p.evaluate(dt=>{window.paint=true;Scene.reset();frameStep(dt);window.paint=false},dt)
    await shot(p,'display-'+name)
  }
  const resize=async(width,height)=>{
    await p.setViewportSize({width,height})
    await p.waitForFunction(()=>document.getElementById('world').width===innerWidth*devicePixelRatio,null,{polling:40})
  }
  await p.evaluate(()=>{Scene.cinematics=false})
  await p.emulateMedia({reducedMotion:'reduce'})
  const fit=async selector=>{
    const o=await p.locator(selector).boundingBox(),v=p.viewportSize()
    assert(o&&o.x>=-1&&o.y>=-1&&o.x+o.width<=v.width+1&&o.y+o.height<=v.height+1,
      selector+' outside '+JSON.stringify(v)+' '+JSON.stringify(o))
  }
  const identity=await p.inputValue('#callsign')
  await frame(29000)
  assert(!await visible('attract'))
  await draw('empty',1100)
  assert.equal(await text('reelHeight'),'100 km')
  assert(!await visible('reelLeader'))
  await frame(11000)
  assert.equal(await p.getAttribute('#attract','data-shot'),'pad','reduced motion')
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.evaluate(()=>{Scene.cinematics=true})
  await draw('empty-deployment',9400)
  assert.match(await text('camera'),/Deployment/)
  assert.deepEqual(await rows(),[])
  await p.keyboard.down('Space')
  await frame(800)
  assert(!await visible('attract')&&await visible('boothPad'))
  assert.equal(await p.inputValue('#callsign'),identity)
  assert(await p.evaluate(()=>!selecting&&!countTicks&&!active.size))
  await p.keyboard.up('Space')
  await p.evaluate(()=>{Scene.cinematics=false})
  await p.emulateMedia({reducedMotion:'reduce'})
  await equip('ORBIT','IN','05')
  await frame(45000)
  assert(!await visible('attract'))
  assert((await advance(2100,10)).success)
  await draw('first')
  assert(await visible('accuracy'))
  assert(!await visible('bestDelta'))
  await next()
  await equip('COMET','BR','06')
  // One tick beyond the reserve boundary both gauges still round to 26%.
  await p.evaluate(()=>{
    const probe=Flight.make()
    const cut=Math.round(Flight.altitudePlan(probe).burnLeft/Flight.DT)
    for(let i=0;i<=cut;i++)Flight.step(probe,true,0)
    instruments(probe,Flight.hudPlan(probe),Math.ceil(100*probe.fuel/probe.cap))
  })
  assert.equal(await text('reserveRisk'),'Short by <1%')
  const boundary=async ticks=>p.evaluate(ticks=>{
    const probe=Flight.make()
    for(let i=0;i<ticks;i++)Flight.step(probe,true,0)
    hud(probe)
  },ticks)
  await boundary(1451)
  assert.equal(await text('fuel'),'5.62%')
  assert.equal(await text('cutoffValue'),'5.62%')
  assert(await visible('cutoffTick'))
  assert.equal(await text('reserveRisk'),'Landing at risk')
  await wait('cutoffKey','5.62%')
  await boundary(1452)
  assert.equal(await text('fuel'),'5.51%')
  assert.equal(await text('reserveRisk'),'Landing impossible')
  await wait('callout','Landing impossible')
  assert.equal(await screen.textContent('#remaining'),'5.51%')
  for(const [w,h] of [[1280,720],[390,844],[667,375],[320,568]]){
    await resize(w,h)
    for(const id of ['#cutoffTick','#cutoffValue','#reserveRisk'])await fit(id)
    await shot(p,'cutoff-'+w)
  }
  await resize(1280,720)
  await p.evaluate(()=>hud(flight))
  assert(!await visible('cutoffTick'))
  assert((await advance(2100,9.6)).success)
  await p.evaluate(()=>{for(let i=0;i<25;i++)frameStep()})
  await p.keyboard.down('Space')
  await frame()
  await advance(409,10.85)
  await draw('reserve')
  assert.equal(await text('forecastLabel'),'Peak if released')
  assert.equal(await text('reserveLabel'),'Landing reserve')
  assert(await visible('reserveRisk'))
  assert.equal(await text('reserveRisk'),'Landing at risk')
  assert((await advance(1800,10.85)).success)
  assert.match(await text('rankInfo'),/Rank #1/)
  assert.match(await text('rankRise'),/#2/)
  assert.match(await text('bestDelta'),/over your best/)
  await p.keyboard.up('Space')
  for(const [w,h] of [[1280,720],[390,844],[667,375],[320,568]]){
    await resize(w,h)
    await draw('rank-'+w)
    for(const id of ['#flightMetrics','#rankLink','#certificateOpen','#nextPilot','#flightVerdict'])await fit(id)
  }
  await resize(1280,720)
  await next()
  const board=await rows(),pilot=await p.inputValue('#callsign')
  await wait('pilotName',pilot)
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.evaluate(()=>{Scene.cinematics=true})
  await draw('leader',30100)
  assert.equal(await text('reelName'),'COMET')
  assert(await visible('reelFlag'))
  await resize(390,844)
  await draw('portrait',10)
  await fit('.reelStart')
  await resize(1280,720)
  const ghost=()=>p.evaluate(()=>localStorage.getItem('spaces-the-limit.booth.ghost.v1'))
  const tape=await ghost()
  await p.evaluate(()=>{
    const fill=CanvasRenderingContext2D.prototype.fillText
    window.ink=[]
    const render=Scene.horizon.draw
    window.rescueCuts=[]
    Scene.horizon.draw=(h,...args)=>{
      window.rescueCuts.push([h.stage,h.crew,h.nitro>0,h.discFired])
      return render(h,...args)
    }
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      window.ink.push(args[0])
      return fill.apply(this,args)
    }
  })
  let previous=10
  for(const [t,label,cam] of [
    [7500,'Sound suppression','Pad'],
    [8500,'Launch','Ignition'],[8900,'Launch','Engine cluster'],[9700,'Launch','Tower'],
    [10700,'Launch','Tracking'],[14400,'Climb',''],[16900,'Satellite','Hull cam'],
    [18400,'Satellite','Aft cam'],[20400,'Satellite','Deployment'],
    [22100,'Atmospheric',''],[23800,'Atmospheric','Reentry chase'],[26700,'Through','Reentry chase'],
    [29900,'Engine','Pad tracker'],[31700,'Onboard','Onboard'],[35700,'Brake',''],
    [40000,'Booster','Landing'],[42000,'Booster','Callsign'],[44200,'Booster','Pine Ridge'],
    [45900,'Open the portal',''],[48500,'Vesper approach',''],[51300,'Through the debris',''],
    [53800,'Land on Nix',''],[55600,'Rescue Mira',''],[56900,'Lift off',''],
    [57400,'Vesper plunge',''],[57700,'Nitro escape',''],[58700,'Earthbound',''],
    [59250,'Pine Ridge',''],[59600,'Crew rescued','']
  ]){
    await draw('reel-'+t,t-previous)
    previous=t
    assert((await text('reelAction')).startsWith(label),t+' expected '+label+' got '+await text('reelAction'))
    assert.equal(await text('reelTag'),t>=45000?'Event Horizon':'Flight preview')
    const camera=await text('camera')
    assert(cam?camera.includes(cam):camera==='',t+' expected '+cam+' got '+camera)
    assert(await p.evaluate(()=>flight.phase==='ready'&&!flight.time&&flight.fuel===flight.cap))
    if(t===20400||t===42000||t===48500||t===55600||t===57700){
      await resize(390,844)
      await draw('reel-mobile-'+t,1)
      previous++
      await resize(1280,720)
    }
    assert.deepEqual(await rows(),board)
  }
  const ink=await p.evaluate(()=>window.ink.join(' '))
  const cuts=await p.evaluate(()=>window.rescueCuts)
  assert.deepEqual([...new Set(cuts.map(c=>c[0]))],['jump','approach','landing','boarding','escape','plunge','breakout','homeJump','earthLanding','won'])
  assert(cuts.some(([stage,crew,nitro])=>stage==='escape'&&crew&&nitro))
  assert(cuts.some(([stage,crew,,fired])=>stage==='plunge'&&crew&&!fired))
  assert(cuts.some(([stage,crew,,fired])=>stage==='breakout'&&crew&&fired))
  assert.match(ink,/PINE RIDGE/)
  assert(!ink.includes('DEMO'))
  await draw('reel-loop',60100-previous)
  assert.equal(await p.getAttribute('#attract','data-shot'),'pad')
  assert.equal(await text('reelName'),'COMET')
  // Wake from the rescue itself before returning to the detached stage on
  // another loop. A single Space press must not choose or launch anything.
  await draw('reel-rescue-wake',55500)
  assert.equal(await text('reelAction'),'Rescue Mira')
  await p.keyboard.press('Space')
  await frame()
  assert(await visible('boothPad')&&!await visible('attract'))
  assert.equal(await p.inputValue('#callsign'),pilot)
  assert(await p.evaluate(()=>flight.mission===1&&flight.phase==='ready'&&!flight.horizon&&!flight.time&&flight.fuel===flight.cap))
  assert.deepEqual(await rows(),board)
  assert.equal(await ghost(),tape)
  await draw('reel-repeat',30100)
  // Wake while the upper stage is detached and ensure the pilot starts intact.
  await draw('reel-wake',20000)
  assert.match(await text('camera'),/Deployment/)
  assert.equal(await ghost(),tape)
  await wait('pilotName',pilot)
  await p.locator('#attract').tap()
  await frame()
  assert(await visible('boothPad')&&!await visible('attract'))
  assert.equal(await p.inputValue('#callsign'),pilot)
  assert(!await visible('certificateOpen'))
  await p.evaluate(()=>{Scene.cinematics=false})
  await equip('RETRY','IN','00')
  assert(!(await advance(2100,11.5)).success)
  await draw('failed')
  assert.match(await text('hint'),/landing fuel/)
  assert(!await visible('certificateOpen'))
  assert.deepEqual(await rows(),board)
  console.log('Forecast, coaching, personal best, rank gain, idle reel, spectator isolation and wake passed.')
},{motion:true}).catch(error=>{console.error(error);process.exitCode=1})
