const {withPair}=require('./booth-pair.cjs')
const {horizonPilot}=require('./horizon.test.js')
const assert=require('node:assert/strict')
const {keyFor}=require('../standings.js')

withPair(async({player,screen,equip,advance,next,frame,wait,shot,init})=>{
  await player.addScriptTag({content:'window.deepPilot='+horizonPilot.toString()})
  await player.evaluate(()=>{
    const normal=window.fly
    window.fly=(s,...args)=>s.horizon?deepPilot(s.horizon):normal(s,...args)
  })
  const click=selector=>player.evaluate(sel=>document.querySelector(sel).click(),selector)
  const snapshot=m=>player.evaluate(key=>[JSON.stringify(flight),localStorage.getItem(key)],keyFor(m))
  const seek=seconds=>player.evaluate(value=>{
    const input=document.getElementById('rpSeek')
    input.value=value
    input.dispatchEvent(new Event('input'))
    frameStep()
  },seconds)
  for(let m=1;m<=5;m++){
    if(m>1){
      await next()
      await click('#otherMissions')
      await frame()
      await click('[data-mission="'+m+'"] .pick')
      await frame()
    }
    await equip('ORBIT-'+m,'IN','0'+m)
    const result=await advance(5000,9.5)
    assert.ok(result.success,JSON.stringify(result))
    await wait('callout','Rank #1')
    assert.ok(await player.isVisible('#watchReplay'))
    if(m===1){
      await player.evaluate(()=>{window.paint=true;frameStep()})
      await shot(player,'rp-result')
    }
    const before=await snapshot(m)
    await click('#watchReplay')
    await player.evaluate(()=>{window.paint=true;frameStep()})
    assert.ok(await player.isVisible('#replay'))
    assert.match(await player.textContent('#rpTitle'),new RegExp('ORBIT-'+m))
    await player.keyboard.press('Space')
    assert.equal(await player.textContent('#rpPlay'),'Play')
    await seek(3.5)
    if(m===1){
      await shot(player,'rp-launch')
      await screen.waitForSelector('#recordReplay:visible',{timeout:30000})
      const child=screen.frames().find(f=>f.url().includes('screenReplay'))
      await child.waitForSelector('#replay[open]')
      await shot(screen,'rp-monitor')
    }
    if(m>1){
      await seek(32)
      await seek(result.time-12)
    }
    if(m===2||m===5){
      // Visit all stage boundaries, including handoff and probe separation.
      const tape=await player.evaluate(async id=>{
        const {winner}=await import('flight-tape')
        const saved=await winner(flight.mission,JSON.parse(localStorage.getItem(id)).rows[0].flightId)
        return saved.frames.filter(f=>f.edge).map(f=>f.at)
      },keyFor(m))
      for(const time of tape)await seek(time+.01)
    }
    if(m===5){
      assert.match(await player.textContent('#rpSlow'),/Earth landing/)
      await seek(91)
      assert.match(await player.textContent('#rpSlow'),/Nix landing/)
      await seek(1000)
    }
    await click('#rpSlow')
    await frame()
    assert.equal(await player.textContent('#rpRate'),'0.25×')
    await shot(player,'rp-slow-'+m)
    for(const angle of ['onboard','ground']){
      await click('[data-view="'+angle+'"]')
      await frame()
      await shot(player,'rp-'+angle+'-'+m)
    }
    await seek(1000)
    assert.equal(await player.textContent('#rpPlay'),'Restart')
    await player.keyboard.press('Escape')
    assert.ok(await player.isHidden('#replay'))
    assert.deepEqual(await snapshot(m),before)
    await player.evaluate(()=>{window.paint=false;frameStep()})
    await click('#rankLink')
    await player.waitForFunction(()=>!document.getElementById('lbWatch').hidden,null,{polling:80})
    await click('.lbPod[data-slot="1"]')
    await click('#lbReplay')
    await frame()
    assert.ok(await player.isVisible('#replay'))
    await click('#rpExit')
    assert.ok(await player.isVisible('#lbDetail'))
    await click('#lbClose')
    await frame()
    console.log('Replay verified',m,result.time)
  }
  await player.reload()
  await init()
  await click('#openBoard')
  await player.waitForFunction(()=>!document.getElementById('lbWatch').hidden,null,{polling:80})
  await click('#lbWatch')
  assert.match(await player.textContent('#rpTitle'),/ORBIT-1/)
  await player.setViewportSize({width:390,height:844})
  await player.evaluate(()=>{window.paint=true;frameStep()})
  await shot(player,'rp-mobile')
  assert.ok(await player.evaluate(()=>[...document.querySelectorAll('#replay button')].every(b=>{
    const r=b.getBoundingClientRect()
    return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
  })))
  await click('#rpExit')
  await click('#lbClose')
  await frame()
  assert.equal(await player.evaluate(()=>flight.phase),'ready')
  console.log('Archived leader replay verified after reload')
  await player.goto('http://127.0.0.1:8176/?mission=1')
  await init()
  assert.ok((await advance(5000,9.5)).success)
  await click('#watchReplay')
  await frame()
  assert.ok(await player.isVisible('#replay'))
  await click('#rpExit')
  await click('#restart')
  assert.ok(await player.isHidden('#watchReplay'))
  assert.equal((await advance(5000,100)).success,false)
  assert.ok(await player.isHidden('#watchReplay'))
  console.log('Campaign replay, restart and failed run verified')
}).catch(e=>{console.error(e);process.exitCode=1})
