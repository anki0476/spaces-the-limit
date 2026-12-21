const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const {pilot}=require('./pilot.cjs')
const path=require('node:path'),assert=require('node:assert/strict')

async function run(browser){
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message.slice(0,180))})
  page.setDefaultTimeout(15000)
  const url=pathToFileURL(path.join(__dirname,'..','index.html')).href
  const key=page.keyboard
  const program='retroburn.ridge.program.v1',hangar='rb.hangar.v1',target='spaces-the-limit.booth.target.v1'
  const home={[program]:JSON.stringify({completed:[2],records:[999999]}),
    [hangar]:JSON.stringify({id:'04',name:'PERSONAL',country:'CA'})}
  // Step the real game clock at 30 Hz. Skip GPU work between captured frames.
  await page.addInitScript(seed=>{
    if(!sessionStorage.getItem('seeded')){
      for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v)
      sessionStorage.setItem('seeded','1')
    }
    let now=1,queue=[]
    window.requestAnimationFrame=fn=>queue.push(fn)
    window.stepFrame=(render=false)=>{
      window.paint=render
      now+=1000/30
      const frame=queue
      queue=[]
      for(const fn of frame)fn(now)
    }
  },home)
  await page.addInitScript({content:'window.fly='+pilot.toString()})
  const ready=async()=>{
    await page.waitForFunction(()=>window.Scene&&typeof flight!=='undefined',null,{polling:100})
    await page.evaluate(()=>{
      for(const [obj,k] of [[Scene,'draw'],[Scene,'title'],[Scene.rollout,'draw']]){
        const original=obj[k]
        obj[k]=(...args)=>{if(paint)original(...args)}
      }
      stepFrame(true)
    })
  }
  const frames=(n=1)=>page.evaluate(n=>{for(let i=0;i<n;i++)stepFrame(i===n-1)},n)
  const shot=async name=>{
    if(process.env.CAPTURE)await page.screenshot({path:path.join(__dirname,'screenshots','booth-'+name+'.png')})
  }
  const who=()=>page.evaluate(()=>({...Scene.booth.pilot}))
  const stored=token=>page.evaluate(k=>localStorage.getItem(k),token)
  const fresh=async()=>{
    assert.deepEqual(await page.evaluate(()=>[flight.mission,flight.phase,flight.time,flight.fuel===flight.cap,
      paused,selecting,active.size,countTicks,rolloutStart,pendingTap]),[1,'ready',0,true,false,false,0,0,null,false])
    for(const id of ['hangar','rollout','garage','nextLevel','explore'])assert(await page.isHidden('#'+id),id)
    assert(await page.isVisible('#boothPad')&&await page.isVisible('#burn'))
  }
  await page.goto(url+'?booth&mission=4&hangar&day')
  await ready()
  await fresh()
  const initial=await who()
  assert.equal(await page.textContent('#action'),'Choose your rocket')
  assert.ok(initial.id&&initial.name&&initial.name!=='PERSONAL'&&!initial.country)
  assert.equal(await page.textContent('#boothTarget'),'100 km')
  await shot('ready')
  await page.fill('#callsign','')
  await key.type('NOVA ARM')
  await key.press('Enter')
  assert.equal(await page.getAttribute('#dusk','aria-pressed'),'false')
  assert.equal(await page.getAttribute('#sound','class'),null)
  await page.locator('#pilotCountry').tap()
  await page.fill('#flagSearch','United')
  await key.press('Escape')
  await page.waitForSelector('#flagDialog',{state:'hidden'})
  assert.equal((await who()).country,'')
  await page.locator('#pilotCountry').tap()
  await page.fill('#flagSearch','India')
  await key.press('Enter')
  await page.waitForSelector('#flagDialog',{state:'hidden'})
  await frames()
  const identity=await who()
  assert.deepEqual(identity,{id:initial.id,name:'NOVA ARM',country:'IN'})
  await shot('custom')
  // Cancel a draft first. Only an explicit equip can dispatch the truck.
  await page.evaluate(()=>document.getElementById('burn').focus())
  await key.press('ArrowDown')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'otherMissions')
  await key.press('ArrowUp')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'burn')
  await key.press('Space')
  await frames()
  assert(await page.isVisible('#garage'))
  await page.locator('[data-model="02"]').click()
  await page.fill('#rocketName','Discard')
  await page.locator('#country').click()
  await page.fill('#flagSearch','Japan')
  await key.press('Enter')
  await page.waitForSelector('#flagDialog',{state:'hidden'})
  assert.equal(await page.textContent('#countryName'),'Japan')
  await key.press('Escape')
  await frames()
  await fresh()
  assert.deepEqual(await who(),identity)
  assert.equal(await page.textContent('#action'),'Choose your rocket')
  await page.locator('#burn').click()
  assert.equal(await page.inputValue('#rocketName'),identity.name)
  assert.equal(await page.textContent('#countryName'),'India')
  await page.locator('[data-model="05"]').click()
  await frames()
  await shot('hangar')
  await key.down('Space')
  await key.down('Space') // auto-repeat must not skip transport
  await key.up('Space')
  assert(await page.isVisible('#skipRollout')&&await page.isHidden('#burn'))
  assert.equal(await page.textContent('#rolloutName'),identity.name)
  await frames()
  await frames(88)
  await shot('truck')
  await frames(58)
  await shot('markings')
  assert(await page.evaluate(()=>flight.time===0&&flight.fuel===flight.cap&&countTicks===0))
  await frames(172)
  await fresh()
  assert.equal(await page.textContent('#equipped'),'Helix')
  assert.equal(await page.textContent('#action'),'Hold to launch')
  await shot('delivered')
  await key.down('Space')
  await frames(32)
  assert.equal(await page.textContent('#action'),'Liftoff in 2')
  assert(await page.isDisabled('#otherMissions'))
  assert(await page.isDisabled('#openBoard')&&await page.isDisabled('#dailyRecord'))
  await shot('countdown')
  await key.up('Space')
  await frames()
  await fresh()
  await key.down('Space')
  await frames(118)
  assert.equal(await page.textContent('#headline'),'Match tilt with A / D')
  await key.press('m')
  assert(await page.isHidden('#expand'))
  await key.press('m')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await key.up('Space')
  await frames()
  assert(await page.evaluate(()=>paused&&active.size===0))
  assert(await page.isEnabled('#missions'))
  await key.press('r')
  await frames()
  await fresh()
  assert.deepEqual(await who(),identity)
  assert.equal(await page.textContent('#action'),'Hold to launch')

  // Follow only visible instructions, including short individual brake taps.
  // React to release and brake cues with a human-scale delay of five frames.
  await key.down('Space')
  await frames(115)
  const markers=[]
  for(let i=0;i<10;i++){
    const state=await page.evaluate(()=>{
      if(!window.pilotKeys){
        window.pilotKeys={Space:true}
        window.seen=new Set()
        window.fireIn=-1
        window.cutIn=-1
      }
      const drive=(code,on)=>{
        if(!!pilotKeys[code]===on)return
        pilotKeys[code]=on
        window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
      }
      for(let j=0;j<2000;j++){
        const hint=document.getElementById('headline').textContent
        if(hint==='Release now'&&cutIn<0)cutIn=5
        if(hint==='Tap brake'&&fireIn<0)fireIn=5
        if(cutIn>=0){
          drive('Space',cutIn>0||fireIn===0)
          if(cutIn>0)cutIn--
        }
        if(fireIn>=0)fireIn--
        drive('KeyA',document.getElementById('left').classList.contains('suggest'))
        drive('KeyD',document.getElementById('right').classList.contains('suggest'))
        const mark=hint==='Release now'?'release':hint==='Tap brake'?'tap':
          hint.startsWith('Steer')&&flight.phase!=='ascent'?'steer':flight.phase==='done'?'result':''
        const capture=mark&&!seen.has(mark)
        stepFrame(capture)
        if(capture){
          seen.add(mark)
          return {mark,result:flight.result,success:flight.success,score:flight.score}
        }
      }
      throw Error('No further guidance or landing result')
    })
    markers.push(state.mark)
    await shot(state.mark)
    if(state.mark==='result'){
      console.log('Prompt-only flight',state,markers)
      assert(state.success)
      assert(state.score>=100000)
      assert.equal(JSON.parse(await stored(target)).score,state.score)
      break
    }
  }
  assert.deepEqual(markers,['release','steer','tap','result'])
  await key.up('Space')
  assert(await page.isHidden('#nextLevel'))
  const record=await stored(target)
  assert(!record.includes(identity.name)&&!record.includes(identity.id))
  assert.match(await page.textContent('#rankInfo'),/Rank #1/)
  await page.locator('#certificateOpen').tap()
  await page.waitForFunction(()=>!document.getElementById('printDownload').disabled,null,{polling:100})
  await shot('certificate')
  await page.locator('#printClose').tap()
  await page.locator('#rankLink').tap()
  assert.equal(await page.textContent('#lbCount'),'1 pilot')
  await page.locator('#lbStage [data-slot="1"]').tap()
  assert(await page.isHidden('#proDesk'))
  assert.equal(await page.textContent('#lbName'),identity.name)
  assert.match(await page.textContent('#lbModel'),/Helix.*India/)
  await page.locator('#lbClose').tap()
  assert(await page.isHidden('#leaderboard'))
  await frames(30)
  // Retry without changing pilots, then burn all fuel and hold through impact.
  await key.down('Space')
  await frames(12)
  assert.deepEqual(await who(),identity)
  assert.deepEqual(await page.evaluate(()=>[flight.phase,down('burn'),countTicks>0]),['ready',true,true])
  assert.equal(await page.textContent('#targetLabel'),'Today’s best')
  await page.evaluate(()=>{
    for(let i=0;i<2000&&flight.phase!=='done';i++)stepFrame()
    stepFrame(true)
  })
  assert(await page.evaluate(()=>flight.phase==='done'&&!flight.success))
  assert(await page.isHidden('#certificateOpen'))
  assert.equal(await stored(target),record)
  assert.match(await page.textContent('#rankInfo'),/Rank #1/)
  assert.equal(await page.textContent('#headline'),'Off target')
  assert.match(await page.textContent('#hint'),/Steer/)
  await shot('failed')
  await page.locator('#nextPilot').tap()
  await key.down('Space') // key repeat across visitors must be ignored
  await frames(100)
  await key.up('Space')
  await fresh()
  const second=await who()
  assert.notEqual(second.id,identity.id)
  assert.ok(!second.country&&second.name!==identity.name)
  assert.equal(await page.textContent('#pilotCountryName'),'No flag')
  assert.equal(await stored(target),record)
  await page.setViewportSize({width:390,height:844})
  await frames()
  await shot('mobile')
  assert.equal(await page.textContent('#action'),'Choose your rocket')
  await page.locator('#burn').tap()
  await frames()
  assert.equal(await page.textContent('#bayModelName'),'Pioneer')
  await page.locator('#baySave').tap()
  await frames()
  await page.locator('#skipRollout').tap()
  await frames()
  await fresh()
  assert.equal(await page.textContent('#action'),'Hold to launch')
  // Use real touch capture across the launch button's layout transition.
  const cdp=await page.context().newCDPSession(page)
  const box=await page.locator('#burn').boundingBox()
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]})
  await frames(105)
  assert(await page.evaluate(()=>flight.phase==='ascent'&&down('burn')))
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await frames()
  assert(await page.evaluate(()=>flight.phase==='coast'&&!down('burn')))
  await page.locator('#pause').tap()
  await frames()
  await page.locator('#missions').tap()
  await frames()
  await fresh()
  assert.notEqual((await who()).id,second.id)
  // Pick a mission first, then reuse the same booth rocket on each destination.
  const visitor=await who()
  await page.locator('#otherMissions').tap()
  await frames()
  assert(await page.isVisible('#routePage'))
  await shot('mission-picker')
  await key.press('Escape')
  await fresh()
  for(const m of [2,3,4]){
    await page.locator('#otherMissions').tap()
    await frames()
    await page.locator('[data-mission="'+m+'"] .pick').tap()
    await frames()
    assert.equal(await page.evaluate(()=>flight.mission),m)
    assert(await page.isHidden('#dailyRecord')&&await page.isVisible('#missionGoal'))
    if(m===2){
      assert.equal(await page.textContent('#action'),'Choose your rocket')
      await page.locator('#burn').tap()
      await page.locator('[data-model="01"]').tap()
      await page.locator('#baySave').tap()
      await frames()
      assert.match(await page.textContent('#rolloutMission'),/Mars/)
      await key.press('Space')
      await frames()
    }
    assert.equal(await page.textContent('#action'),'Hold to launch')
    assert.equal(await page.textContent('#equipped'),'Swift')
    assert(await page.evaluate(()=>!countTicks&&flight.time===0&&flight.fuel===flight.cap))
    await shot('mission-'+m)
    const result=await page.evaluate(()=>{
      let last=-500
      const held={}
      const drive=(code,on)=>{
        if(!!held[code]===on)return
        held[code]=on
        window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
      }
      for(let i=0;i<6000&&flight.phase!=='done';i++){
        const cmd=fly(flight,i,last)
        if(cmd.burn)last=i
        drive('Space',cmd.burn)
        drive('KeyA',cmd.dir===-1)
        drive('KeyD',cmd.dir===1)
        stepFrame()
      }
      for(const k of Object.keys(held))drive(k,false)
      stepFrame(true)
      return {success:flight.success,result:flight.result}
    })
    assert(result.success,result.result)
    const timed=JSON.parse(await stored('spaces-the-limit.booth.standings.v1.time.'+m))
    assert.equal(timed.rows.length,1)
    const row=timed.rows[0]
    assert.equal(row.pilotId,visitor.id)
    assert.equal(row.mission,m)
    assert.equal(row.release,'Clean')
    assert.equal(row.model,'01')
    assert.equal(row.time,await page.evaluate(()=>Math.round(flight.time*100)/100))
    const time=await page.textContent('#headline')
    assert.match(time,/^01:\d\d\.\d\d$/)
    assert.equal(await page.textContent('#met'),'T+'+time)
    assert.match(await page.textContent('#flightVerdict'),/Tilt .*Rings .*0 retries/)
    assert.equal(await page.textContent('#flightDuration'),'Clean split')
    assert.match(await page.textContent('#rankInfo'),/Rank #1/)
    await page.locator('#rankLink').tap()
    assert.equal(await page.textContent('#lbStage [data-slot="1"] .lbScore'),time)
    await page.locator('#lbStage [data-slot="1"]').tap()
    assert.match(await page.textContent('#lbStats'),/SeparationClean/)
    assert.equal(await page.textContent('#lbName'),visitor.name)
    await page.locator('#lbClose').tap()
    if(m===2){
      await page.locator('#certificateOpen').tap()
      await page.waitForFunction(()=>!document.getElementById('printDownload').disabled,null,{polling:100})
      assert(await page.evaluate(time=>[...document.querySelectorAll('canvas')].some(c=>
        c.getAttribute('aria-label')?.includes(time+' mission time')),time))
      await page.locator('#printClose').tap()
    }
    assert.equal(await stored(target),record)
    assert.deepEqual(await who(),visitor)
    await page.locator('#missions').tap()
    await frames()
    assert.equal(await page.textContent('#action'),'Hold to launch')
  }
  await page.locator('#otherMissions').tap()
  await page.locator('#garageOpen').tap()
  await page.locator('[data-model="02"]').tap()
  await page.locator('#baySave').tap()
  assert(await page.isVisible('#routePage'))
  await key.press('1')
  await frames()
  assert(await page.isVisible('#skipRollout'))
  await key.press('Escape')
  await frames()
  await fresh()
  assert.equal(await page.textContent('#equipped'),'Atlas')
  assert.deepEqual(await who(),visitor)
  assert.equal(await stored(target),record)
  await page.reload()
  await ready()
  assert.equal(await page.textContent('#targetLabel'),'Today’s best')
  assert.equal(await stored(target),record)
  await page.evaluate(k=>{
    localStorage.setItem(k,JSON.stringify({day:'1999-1-1',score:123456}))
    const board='spaces-the-limit.booth.standings.v1'
    const saved=JSON.parse(localStorage.getItem(board))
    if(saved.rows.length!==1||saved.rows[0].model!=='05')throw Error('Expected one ranked Helix landing')
    localStorage.setItem(board,JSON.stringify({...saved,day:'1999-1-1'}))
  },target)
  await page.reload()
  await ready()
  assert.equal(await page.textContent('#boothTarget'),'100 km')
  for(const [k,v] of Object.entries(home))assert.equal(await stored(k),v)
  assert.deepEqual(errors,[])
  console.log('Offline booth, rocket selection, transport, skips, all four flights, retry, handoff, touch and daily target passed.')
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  try{await run(browser)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
