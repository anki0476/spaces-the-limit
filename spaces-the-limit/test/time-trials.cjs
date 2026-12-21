const {withPair}=require('./booth-pair.cjs')
const assert=require('node:assert/strict')
const path=require('node:path')
withPair(async({player,screen,wait,equip,advance,rows,frame})=>{
  const snap=async(id,page=player)=>{
    if(process.env.TRIAL_SHOTS)await page.screenshot({path:path.join(process.env.TRIAL_SHOTS,id+'.png')})
  }
  const select=async n=>player.evaluate(n=>{
    document.getElementById('otherMissions').click()
    frameStep()
    document.querySelector('[data-mission="'+n+'"] .pick').click()
    frameStep()
  },n)
  await select(2)
  await equip('VESTA','IN','04')
  await wait('spectatorMission','Mars')
  await wait('targetTitle','Time to beat')
  await player.evaluate(()=>{window.paint=true;frameStep();window.paint=false})
  await snap('mars-start')
  await player.evaluate(()=>{
    for(let i=0;i<900&&flight.phase!=='staging';i++)advance(1)
    if(flight.phase!=='staging')throw Error(flight.phase)
    if(!flight.wasDown||document.getElementById('headline').textContent!=='Release thrust')throw Error('Expected held launch control')
    advance(1)
    if(flight.separated||flight.wasDown||document.getElementById('headline').textContent!=='Wait for cyan')throw Error('Thrust release must only arm')
    advance(42)
    window.paint=true;frameStep();window.paint=false
  })
  assert(await player.isVisible('#splitMeter'))
  assert.equal(await player.textContent('#headline'),'Tap now')
  // Replay the remaining latch window on a copy. The stack must keep
  // overtaking the tracking camera even if the player never taps.
  await player.evaluate(async()=>{
    const {ascentCamera}=await import('ascent')
    for(const aspect of [16/9,390/844]){
      const s={...flight}
      let previous
      while(s.phase==='staging'){
        ascentCamera(s,0,(x,y)=>{
          if(previous&&!(x<previous.x&&y<previous.y))throw Error('Stationary release framing')
          previous={x,y}
        },0,0,aspect)
        Flight.step(s,false,0)
      }
    }
  })
  await wait('phase','Release window')
  await snap('mars-release')
  const button=await player.locator('#burn').boundingBox()
  await player.touchscreen.tap(button.x+button.width/2,button.y+button.height/2)
  await frame()
  assert.equal(await player.evaluate(()=>flight.split?.label),'Clean separation')
  const flight=await advance(3800)
  assert.equal(flight.success,true)
  const time=await player.textContent('#headline')
  await wait('target',time)
  await wait('peak',time)
  await wait('callout','Rank #1')
  await wait('total','1 pilot')
  assert.equal((await rows()).length,0)
  await player.evaluate(()=>{window.paint=true;frameStep();window.paint=false})
  await snap('mars-finish')
  await snap('mars-live',screen)
  await player.evaluate(()=>document.getElementById('rankLink').click())
  assert.equal(await player.textContent('#lbMission'),'Mars Delivery')
  assert.equal(await player.textContent('.lbPod[data-slot="1"] b'),'VESTA')
  await player.evaluate(async()=>{
    const {createStandings}=await import('standings')
    const board=createStandings({mission:2})
    for(let i=0;i<4;i++)board.finish({...flight,time:flight.time+1+i},
      {id:'fixture'+i,name:['SOL','VEGA','HELIOS','ATLAS'][i],country:['IT','JP','BR','KR'][i]},
      ['03','01','05','00'][i],'test'+i)
  })
  await player.keyboard.press('ArrowRight')
  assert.equal(await player.textContent('#lbMission'),'ISS Rendezvous')
  assert.equal(await player.textContent('#lbCount'),'0 pilots')
  await player.keyboard.press('ArrowLeft')
  assert.equal(await player.textContent('#lbCount'),'5 pilots')
  assert.equal(await player.textContent('.lbRow:first-child b'),'HELIOS')
  await snap('mars-board')
  const tabsFit=()=>player.evaluate(()=>{
    const box=id=>document.getElementById(id).getBoundingClientRect()
    return box('lbModes').top>=box('lbHeading').bottom&&box('lbModes').bottom<=box('lbScroll').top
  })
  assert(await tabsFit())
  await player.locator('.lbRow:first-child b').tap()
  assert.match(await player.textContent('#lbModel'),/Brazil/)
  assert.match(await player.textContent('#lbStats'),/SeparationClean/)
  await snap('mars-detail')
  await player.locator('#proVerified').check()
  await player.locator('#pinPro').tap()
  assert.match(await player.textContent('#proNow'),/HELIOS/)
  await player.keyboard.press('Escape')
  await player.setViewportSize({width:375,height:760})
  await snap('mars-small')
  assert(await tabsFit())
  await player.keyboard.press('Escape')
  await player.evaluate(()=>{document.getElementById('missions').click();frameStep()})
  await select(3)
  await wait('spectatorMission','ISS')
  await wait('total','0 pilots')
  await wait('target','Set a time')
  await select(2)
  await wait('total','5 pilots')
  assert.equal(await player.textContent('#timeTarget'),time)
  // Keep the latch closed and miss the first ring, then retry from orbit.
  await player.evaluate(()=>{
    window.cleanPilot=fly
    window.fly=(s,...args)=>s.phase==='staging'?{burn:true,dir:0}:
      s.phase==='transfer'?{burn:true,dir:1}:cleanPilot(s,...args)
  })
  const miss=await advance(3800)
  assert.equal(miss.phase,'done')
  assert.equal(miss.success,false)
  assert.equal(await player.evaluate(()=>flight.result),'Missed gate')
  await player.evaluate(()=>{window.fly=cleanPilot;for(let i=0;i<60;i++)frameStep()})
  await player.keyboard.press('Space')
  assert.equal(await player.evaluate(()=>flight.phase),'injection')
  const retry=await advance(2400)
  assert.ok(retry.success&&retry.time>flight.time+2)
  assert.equal(await player.textContent('#flightDuration'),'Backup split')
  assert.match(await player.textContent('#flightVerdict'),/1 retry$/)
  assert.match(await player.textContent('#bestDelta'),/behind your best/)
  assert.match(await player.textContent('#proResult'),/behind the pro/)
  await wait('peak',await player.textContent('#headline'))
  await wait('total','5 pilots')
  await player.evaluate(()=>document.getElementById('rankLink').click())
  assert.equal(await player.textContent('.lbPod[data-slot="1"] .lbScore'),time)
  console.log('Timed release, live board, pilot detail, backup, failed gate, retry, pro and retained best passed.')
},{host:true}).catch(e=>{console.error(e);process.exitCode=1})
