const {withPair}=require('./booth-pair.cjs')
const assert=require('node:assert/strict')
const {horizonPilot}=require('./horizon.test.js')
withPair(async({player,screen,equip,wait,advance,shot})=>{
  await player.evaluate(()=>{
    document.getElementById('otherMissions').click()
    frameStep()
    document.querySelector('[data-mission="5"] .pick').click()
    frameStep()
  })
  await equip('RELAY','IN','04')
  await wait('spectatorMission','Event')
  await player.addScriptTag({content:'window.deepPilot='+horizonPilot.toString()})
  await player.evaluate(()=>{
    const original=window.fly
    window.driveStages=new Set()
    window.discStages=new Set()
    window.fly=(s,...args)=>{
      if(!s.horizon)return original(s,...args)
      if(s.horizon.stage==='ready')driveStages.add(s.horizon.drivePhase)
      if(['plunge','breakout','homeDrive','earthEntry','earthLanding'].includes(s.horizon.stage))discStages.add(s.horizon.stage)
      return deepPilot(s.horizon)
    }
  })
  const win=await advance(5000)
  assert.ok(win.success,JSON.stringify(win))
  // Reduced motion may bypass the cinematic, never the timed input.
  assert.deepEqual(await player.evaluate(()=>[...driveStages]),['idle','purple','red'])
  assert.deepEqual(await player.evaluate(()=>[...discStages]),['plunge','breakout','homeDrive','earthEntry','earthLanding'])
  assert.equal(await player.evaluate(()=>flight.horizon.discFired),true)
  const time=await player.textContent('#headline')
  await wait('target',time)
  await wait('callout','Rank #1')
  assert.equal(await screen.textContent('#phase'),'Back on Earth')
  await player.evaluate(()=>{
    for(let i=0;i<120;i++)frameStep()
    window.paint=true;frameStep();window.paint=false
  })
  assert.ok(await player.isVisible('#rankLink'))
  await shot(player,'rescue-result')
  await player.evaluate(()=>document.getElementById('rankLink').click())
  assert.equal(await player.textContent('#lbMission'),'Event Horizon')
  assert.equal(await player.textContent('.lbPod[data-slot="1"] b'),'RELAY')
  assert.equal(await player.textContent('.lbPod[data-slot="1"] .lbScore'),time)
  await shot(player,'rescue-board')
  console.log('Event Horizon booth score, spectator and podium passed',time)
}).catch(e=>{console.error(e);process.exitCode=1})
