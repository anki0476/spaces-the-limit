const assert=require('node:assert/strict')
const {withPair}=require('./booth-pair.cjs')

withPair(async({player:p,screen,ctx,init,frame,wait,shot,equip,advance,next,rows})=>{
  const who=()=>p.evaluate(()=>({...Scene.booth.pilot}))
  const ids=new Set()
  const timer=()=>p.locator('#handoffSeconds').innerText()
  const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  async function fresh(){
    assert.deepEqual(await p.evaluate(()=>[
      flight.phase,flight.mission,flight.time,flight.fuel===flight.cap,flight.peak,
      paused,selecting,pendingTap,active.size,countTicks,rolloutStart,deliveryPending,retryDelay,
      Scene.booth.chosen,Scene.booth.pilot.country,
      document.querySelectorAll('dialog[open],.held').length,
      document.getElementById('rocketName').value,document.getElementById('equipped').textContent,
      document.getElementById('flagSearch').value,document.getElementById('keepPilot').closest('[hidden]')!==null,
      document.getElementById('action').textContent
    ]),['ready',1,0,true,0,false,false,false,0,0,null,false,0,false,'',0,'','','',true,'Choose your rocket'])
    const pilot=await who()
    assert(!ids.has(pilot.id))
    assert(!pilot.name.startsWith('TEST-'))
    assert.equal(await p.inputValue('#callsign'),pilot.name)
    await wait('pilotName',pilot.name)
  }
  const stats={handoffs:0,landed:0,crashes:0,retries:0,abandoned:0,automatic:0}
  let expected=0
  await fresh()
  const cdp=await ctx.newCDPSession(p)
  for(let i=1;i<=20;i++){
    const id=(await who()).id,name='TEST-'+i
    ids.add(id)
    await equip(name,i%2?'IN':'JP','0'+i%7)
    const pre=await rows()
    if([5,6,8,13].includes(i)){
      // Idle while editing markings, paused after focus loss, in the hangar or on the board.
      if(i===5){await click('pilotCountry');await p.fill('#flagSearch','India')}
      if(i===6){
        await advance(186,9)
        await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
        assert(await p.evaluate(()=>paused&&active.size===0))
      }
      if(i===8){await click('otherMissions');await click('garageOpen');await click('bayPrint')}
      if(i===13)await click('openBoard')
      await frame()
      await frame(71100)
      assert.equal(await timer(),'19s')
      if(i===5){
        await p.locator('#keepPilot').tap()
        await frame(21000)
        assert.equal((await who()).id,id)
        await frame(50000)
      }
      await frame(20000)
      stats.abandoned++;stats.automatic++
      assert.deepEqual(await rows(),pre)
    }else{
      if([2,10,15,19].includes(i)){
        await p.keyboard.down('Space')
        await p.evaluate(()=>{for(let j=0;j<2000&&flight.phase!=='done';j++)frameStep()})
        assert(await p.evaluate(()=>flight.phase==='done'&&!flight.success))
        assert.deepEqual(await rows(),pre)
        stats.crashes++
      }else{
        if(i===4){
          const b=await p.locator('#burn').boundingBox()
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
          await p.evaluate(()=>{for(let j=0;j<120;j++)frameStep()})
          assert(await p.evaluate(()=>flight.phase==='ascent'&&down('burn')))
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        }
        if(i===7){
          await advance(401,9.5)
          assert(await p.evaluate(()=>flight.phase==='coast'))
          await frame(150000)
          assert.equal((await who()).id,id)
          assert(await p.isHidden('#handoff'))
        }
        const result=await advance(2100,i===1?10:8.4+i*.065)
        assert(result.success,'Failed landing '+i+' in '+result.phase)
        expected++;stats.landed++
        assert.equal(await timer(),'20s')
        if(i===3){
          assert.match(await p.textContent('#rankGap'),/to match #1/)
          await frame(11500)
          assert.equal(await timer(),'9s')
          await click('keepPilot')
          await frame(20500)
          assert.equal((await who()).id,id)
          assert(await p.isHidden('#handoff'))
          await p.evaluate(()=>{for(let j=0;j<25;j++)frameStep()})
          for(const burn of [7,10.3]){
            await p.keyboard.down('Space')
            await frame()
            const retry=await advance(2000,burn)
            await p.keyboard.up('Space')
            assert(retry.success)
            stats.retries++
            const mine=(await rows()).filter(r=>r.pilotId===id)
            assert.equal(mine.length,1)
            assert.equal(mine[0].score,Math.max(result.score,retry.score))
            await p.evaluate(()=>{for(let j=0;j<25;j++)frameStep()})
          }
        }
        if(i===9){
          await shot(screen,'full-standings')
          await p.evaluate(()=>{window.paint=true;frameStep();window.paint=false})
          await shot(p,'gap-result')
        }
      }
      if(i%2===0){await frame(20100);stats.automatic++}
      else await next()
      if([2,10,15,19].includes(i)){
        await p.keyboard.down('Space')
        await frame()
        await p.keyboard.up('Space')
      }
    }
    await fresh()
    const current=await rows()
    assert.equal(current.length,expected)
    assert.equal(new Set(current.map(r=>r.pilotId)).size,expected)
    assert.equal(new Set(current.map(r=>r.flightId)).size,expected)
    assert(current.every((r,j)=>r.rank===j+1&&(!j||r.score<current[j-1].score)))
    stats.handoffs++
    if(i===11){
      await p.reload()
      await init()
      await fresh()
      assert.deepEqual(await rows(),current)
    }
    if(i===16){
      // Roll the local calendar without changing the computer's clock.
      for(const page of [screen,p])await page.evaluate(()=>{
        const RealDate=Date
        window.Date=class extends RealDate{
          constructor(...args){super(...(args.length?args:[RealDate.now()+86400000]))}
          static now(){return RealDate.now()+86400000}
        }
      })
      await frame()
      await wait('total','0 pilots')
      assert.equal((await rows()).length,0)
      expected=0
    }
  }
  assert.equal(ids.size,20)
  console.log('Offline handoff checks passed',stats)
}).catch(e=>{console.error(e);process.exitCode=1})
