// One offline browser session. Each mission must send its own winner to
// the second tab, even when the previous visitor has just left the booth.
const assert=require('node:assert/strict')
const {withPair}=require('./booth-pair.cjs')
const {horizonPilot}=require('./horizon.test.js')
const {missionNames,keyFor,clockTime}=require('../standings.js')

withPair(async({player,screen,equip,advance,wait,next,frame})=>{
  await player.addScriptTag({content:'window.deepPilot='+horizonPilot.toString()})
  await player.evaluate(()=>{
    const normal=window.fly
    window.fly=(s,...args)=>s.horizon?deepPilot(s.horizon):normal(s,...args)
  })
  for(let m=1;m<=5;m++){
    if(m>1){
      await next()
      await player.evaluate(m=>{
        frameStep()
        document.getElementById('otherMissions').click()
        frameStep()
        document.querySelector('[data-mission="'+m+'"] .pick').click()
        frameStep()
      },m)
    }
    const name='ORBIT-'+m,model='0'+m,country=m%2?'IN':'BR'
    await equip(name,country,model)
    await wait('total','0 pilots')
    const win=await advance(5000,9.5)
    assert.ok(win.success,JSON.stringify(win))
    await wait('total','1 pilot')
    await wait('callout','Rank #1')
    const row=await player.evaluate(key=>JSON.parse(localStorage.getItem(key)).rows[0],keyFor(m))
    assert.deepEqual([row.name,row.country,row.model,row.rank],[name,country,model,1])
    assert.equal(row.score,m===1?win.score:Math.round(win.time*100)/100)
    await player.evaluate(()=>{for(let i=0;i<120;i++)frameStep()})
    await player.evaluate(()=>document.getElementById('rankLink').click())
    assert.equal(await player.textContent('#lbMission'),missionNames[m])
    assert.equal(await player.textContent('.lbPod[data-slot="1"] b'),name)
    const score=await player.textContent('.lbPod[data-slot="1"] .lbScore')
    if(m>1)assert.equal(score,clockTime(win.time))
    assert.equal(await screen.textContent('#target'),score)
    console.log(missionNames[m],name,score)
    await player.evaluate(()=>document.getElementById('lbClose').click())
    await frame()
  }
}).catch(e=>{console.error(e);process.exitCode=1})
