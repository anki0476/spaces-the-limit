const test=require('node:test'),assert=require('node:assert/strict')
const {createHorizon,stepHorizon,retryRescue,landingCue,deadline,RESCUE_LIMIT,ESCAPE_LIMIT}=require('../horizon-physics.js')

// Serializable for browser checks. Decide at 30 Hz, then apply the same
// inputs for four 120 Hz steps. The pilot only reads exposed flight state.
function horizonPilot(h){
  // Input edges, not a sustained burn. Start each pair ~140 ms apart,
  // putting the final press near the centre of purple's shift band.
  if(h.stage==='ready'&&h.arrived===false){
    const t=h.driveAge-(h.drivePhase==='purple'?1.70:0)
    const taps=h.drivePhase==='idle'||h.drivePhase==='purple'
    return {burn:taps&&(t>=.10&&t<.17||t>=.24&&t<.31),dir:0}
  }
  const led=h.target-h.x-.14*h.vx
  let dir=Math.abs(led)>.063?Math.sign(led):0
  let burn=h.stage==='approach'||h.stage==='ready'||h.stage==='escape'||h.stage==='deck'&&h.armed
  if(h.stage==='landing'){
    const lead=h.offset+.65*h.drift
    dir=Math.abs(lead)>1.25?-Math.sign(lead):0
    const v=-h.vy
    burn=v>3.1&&h.alt<=(v*v-5)/15.5+.16*v+.18
  }
  return {burn,dir}
}
module.exports={horizonPilot}
const reached=stage=>h=>h.stage===stage
function fly(control=horizonPilot,until=reached('won'),h=createHorizon()){
  for(let frame=0;frame<30*130;frame++){
    if(until(h))return h
    if(h.stage==='lost')throw Error(h.reason)
    const {burn,dir}=control(h)
    for(let i=0;i<4;i++)stepHorizon(h,burn,dir)
    assert.ok(h.fuel>=0&&h.fuel<=100&&h.depth>=0&&h.depth<=1)
    assert.ok(Number.isFinite(h.earthTime)&&h.earthTime>=h.time)
  }
  throw Error('Time limit reached in '+h.stage)
}
if(require.main===module){
  test('only full rescues rank, in elapsed time order, independent of old survey records',async()=>{
    const {createStandings,boardKey,keyFor}=await import('../standings.js')
    const db=new Map(),store={getItem:key=>db.get(key),setItem:(key,v)=>db.set(key,v)}
    assert.notEqual(keyFor(5),boardKey+'.time.5')
    const board=createStandings({mission:5,store})
    const pilot={id:'p1',name:'LEO',country:'IN'}
    const horizon=fly()
    const s={phase:'done',success:true,mission:5,separated:true,recovered:true,tiltMatch:.92,
      split:{offset:0,label:'Clean separation'},time:108.125,score:108.13,horizon,retries:1}
    for(const change of [{practice:true},{recovered:false},{separated:false},{horizon:null},
      {horizon:{...horizon,capture:'crew'}},{horizon:{...horizon,landed:false}},{horizon:{...horizon,crew:false}},{horizon:{...horizon,stage:'deck'}}]){
      assert.equal(board.finish({...s,...change},pilot,'03','a'),false)
    }
    assert.ok(board.finish(s,pilot,'03','a'))
    assert.ok(board.finish({...s,time:104.79},{...pilot,id:'p2',name:'NOVA'},'05','b'))
    const rows=createStandings({mission:5,store}).read().rows
    assert.deepEqual(rows.map(r=>[r.rank,r.name,r.time]),[[1,'NOVA',104.79],[2,'LEO',108.13]])
    assert.equal(rows[1].fuel,horizon.fuel)
    assert.equal(rows[1].retries,1)
    assert.ok(!board.finish({...s,time:83},{...pilot,id:'p3'},'04','b'))
    assert.ok(board.finish({...s,time:104.794},{...pilot,id:'p3'},'04','c'))
    assert.deepEqual(createStandings({mission:5,store}).read().rows.map(r=>r.rank),[1,1,3])
  })
  test('coasting past the pickup window loses Mira and retries the approach',()=>{
    const h=fly(h=>({...horizonPilot(h),burn:h.stage==='ready'}),reached('lost'))
    assert.equal(h.capture,'mira')
    assert.equal(h.retry,'approach')
    assert.ok(!h.crew&&!h.landed&&Math.abs(h.time-RESCUE_LIMIT)<1e-7)
    const retry=createHorizon()
    retryRescue(retry,h)
    assert.equal(deadline(retry),RESCUE_LIMIT)
    assert.equal(retry.capture,'')
    fly(horizonPilot,reached('won'),retry)
  })
  test('the escape window starts when the hatch seals and includes time on deck',()=>{
    const h=fly(horizonPilot,reached('boarding'))
    assert.ok(deadline(h)>0)
    fly(horizonPilot,reached('deck'),h)
    assert.ok(Math.abs(deadline(h)-ESCAPE_LIMIT)<.04)
    fly(()=>({burn:false,dir:0}),reached('lost'),h)
    assert.equal(h.capture,'crew')
    assert.equal(h.source,'deck')
    assert.ok(h.crew&&Math.abs(h.time-h.deckTime-ESCAPE_LIMIT)<1e-7)
    const retry=createHorizon()
    retryRescue(retry,h)
    assert.equal(retry.stage,'deck')
    assert.equal(retry.fuel,h.deckFuel)
    assert.equal(deadline(retry),ESCAPE_LIMIT)
    fly(horizonPilot,reached('won'),retry)
  })
  test('late liftoff cannot outrun capture or give a false coast cue',()=>{
    const h=fly(horizonPilot,reached('deck'))
    for(let i=0;i<120*7;i++)stepHorizon(h,false,0)
    let coast=false
    fly(h=>{coast||=h.canCoast;return horizonPilot(h)},reached('lost'),h)
    assert.equal(h.source,'escape')
    assert.equal(h.capture,'crew')
    assert.ok(!coast&&h.alt>0&&h.alt<500)
  })
  test('touchdown and clearance on the final tick both count',()=>{
    const h=fly(horizonPilot,reached('landing'))
    Object.assign(h,{time:RESCUE_LIMIT-1/120,offset:0,drift:0,alt:.01,vy:-2})
    stepHorizon(h,false,0)
    assert.equal(h.stage,'boarding')
    fly(horizonPilot,reached('escape'),h)
    Object.assign(h,{time:h.deckTime+ESCAPE_LIMIT-1/120,alt:499.99,vy:5})
    stepHorizon(h,false,0)
    assert.equal(h.stage,'won')
    assert.equal(h.capture,'')
  })
  test('following the prompts with a 200 ms response delay permits a safe landing',()=>{
    const queue=[]
    const h=fly(h=>{
      if(h.stage!=='landing')return horizonPilot(h)
      const cue=landingCue(h)
      queue.push({burn:cue.urgent,dir:cue.steer})
      return queue.length>6?queue.shift():{burn:false,dir:0}
    })
    assert.ok(h.crew&&h.touchdown<=4)
  })
  test('only a landing, boarding and escape complete a rescue',()=>{
    const h=fly(horizonPilot,reached('boarding'))
    assert.ok(h.landed&&!h.crew&&h.touchdown<=4&&h.padError<=4.4)
    const tank=h.fuel
    fly(()=>({burn:true,dir:0}),reached('deck'),h)
    for(let i=0;i<120;i++)stepHorizon(h,true,1)
    assert.ok(h.crew&&!h.armed&&h.stage==='deck'&&h.fuel===tank&&!h.steer)
    stepHorizon(h,false,0)
    fly(horizonPilot,reached('won'),h)
    assert.ok(h.alt>=500&&h.fuel>0&&h.fuel<tank&&h.time>40)
    const time=h.time
    stepHorizon(h,true,1)
    assert.equal(h.time,time)
  })
  test('faster approach trades fuel for time and debris strikes spend reserves',()=>{
    const fast=fly(horizonPilot,reached('entry'))
    const slow=fly(h=>({...horizonPilot(h),burn:h.stage==='ready'}),reached('entry'))
    const hit=fly(()=>({burn:true,dir:-1}),reached('entry'))
    assert.ok(fast.time<slow.time&&slow.fuel>fast.fuel&&hit.hits>=2&&hit.fuel<fast.fuel)
    assert.equal(fast.passed,3)
  })
  test('ignoring the brake cue crashes and retry restores the actual entry state',()=>{
    let warned=false
    const failed=fly(h=>{
      if(h.stage==='landing'){warned||=landingCue(h).urgent;return {burn:false,dir:landingCue(h).steer}}
      return horizonPilot(h)
    },reached('lost'))
    assert.ok(warned&&/Hard landing/.test(failed.reason)&&!failed.crew)
    const h=createHorizon()
    retryRescue(h,failed)
    assert.ok(h.stage==='entry'&&h.fuel===failed.approachFuel&&h.fuel<100)
    assert.equal(h.entryX,failed.entryX)
    assert.equal(h.entrySpeed,failed.entrySpeed)
    const retry=fly(horizonPilot,reached('won'),h)
    assert.ok(retry.crew&&retry.fuel<failed.approachFuel)
  })
  test('Vesper sweeps an unsteered descent past the pad',()=>{
    const failed=fly(h=>({...horizonPilot(h),dir:h.stage==='landing'?0:horizonPilot(h).dir}),reached('lost'))
    assert.ok(failed.offset>4.4&&!failed.landed)
  })
  test('Vesper pulls harder near the ridge and can still be countered with left thrust',()=>{
    const h=fly(horizonPilot,reached('landing'))
    const loose={...h},counter={...h}
    for(let i=0;i<120;i++){
      stepHorizon(loose,false,0)
      stepHorizon(counter,false,-1)
    }
    assert.ok(loose.tide>3.7&&loose.drift>2&&counter.drift<0)
    assert.ok(counter.fuel<loose.fuel)
  })
  test('failed liftoff keeps Mira onboard and checkpoint preserves deck fuel',()=>{
    const failed=fly(h=>h.stage==='escape'?{burn:false,dir:0}:horizonPilot(h),reached('lost'))
    assert.ok(failed.crew&&failed.retry==='deck')
    const h=createHorizon()
    retryRescue(h,failed)
    assert.equal(h.fuel,failed.deckFuel)
    assert.ok(h.crew&&h.landed&&h.stage==='deck')
    fly(horizonPilot,reached('won'),h)
  })
  test('the escape cue predicts a safe unpowered coast, even with the tank empty',()=>{
    const h=fly(horizonPilot,h=>h.canCoast)
    assert.ok(h.alt<400)
    h.fuel=0
    fly(horizonPilot,reached('won'),h)
    assert.ok(h.crew&&h.alt>=500&&!h.power&&!h.steer)
  })
  test('Nitro needs two fresh presses after boarding, costs fuel and works once',()=>{
    const {escapePress}=require('../horizon-physics.js')
    const h=fly(horizonPilot,reached('boarding'))
    escapePress(h,1);escapePress(h,1.12)
    assert.equal(h.nitro,0)
    fly(horizonPilot,reached('deck'),h)
    const normal={...h}
    escapePress(h,10)
    for(let i=0;i<24;i++)stepHorizon(h,i===0,0)
    assert.equal(h.stage,'escape')
    assert.equal(h.nitro,0)
    escapePress(h,10.2)
    assert.ok(h.nitro>0)
    for(let i=0;i<60;i++)stepHorizon(h,false,0)
    for(let i=0;i<84;i++)stepHorizon(normal,true,0)
    assert.ok(h.vy>normal.vy&&h.fuel<normal.fuel)
    fly(horizonPilot,reached('won'),h)
    fly(horizonPilot,reached('won'),normal)
    assert.ok(h.time<normal.time)
    assert.equal(h.nitro,0)
    const late=fly(horizonPilot,reached('deck'))
    escapePress(late,1);escapePress(late,1.5)
    assert.equal(late.nitro,0)
    escapePress(late,1.6)
    fly(horizonPilot,s=>s.stage==='escape'&&s.stageTime>2.5,late)
    escapePress(late,5);escapePress(late,5.1)
    assert.equal(late.nitro,0)
  })
  test('a depleted tank cannot power an escape',()=>{
    const h=fly(horizonPilot,reached('deck'))
    h.fuel=.01
    fly(horizonPilot,reached('lost'),h)
    assert.equal(h.fuel,0)
    assert.match(h.reason,/Tank empty/)
  })
}
