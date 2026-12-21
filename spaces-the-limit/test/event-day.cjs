// node test/event-day.cjs — deterministic 16:00 to midnight booth simulation.
// Exercises game logic with a virtual clock and storage, without DOM or WebGL.
const assert=require('node:assert/strict')
const sim=require('../physics.js')
const {pilot}=require('./pilot.cjs')

function fly(race,cut,rival){
  const s=sim.make(1),ghost=rival&&sim.make(1)
  let commands='',last=-60
  for(let i=0;i<3600&&s.phase!=='done';i++){
    const cmd=pilot(s,i,last,cut)
    if(cmd.burn)last=i
    for(let j=0;j<4&&s.phase!=='done';j++){
      if(ghost&&ghost.phase!=='done')race.advance(sim,ghost,rival.commands[commands.length])
      commands+=race.encode(cmd.burn,cmd.dir,false)
      sim.step(s,cmd.burn,cmd.dir,false)
    }
  }
  assert.equal(s.phase,'done')
  assert.equal(s.success,cut<11)
  if(ghost&&ghost.phase==='done')assert.deepEqual(ghost,rival.end)
  return {s,commands}
}

async function run(){
  const {boardKey,targetKey,createStandings}=await import('../standings.js')
  const race=await import('../race-data.js')
  const {deadline}=await import('../handoff.js')
  const {commentary,phaseLabel}=await import('../broadcast.js')
  const timer=deadline(),values=new Map(),best=new Map(),posted=[]
  const store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}
  const ghostKey='spaces-the-limit.booth.ghost.v1'
  const hour=3600000,shift=8*hour
  let now=0
  const today=()=>now<shift?'2026-12-20':'2026-12-21'
  const audience=createStandings({store,today,readOnly:true})
  let board,tape,pro,previous,flights=0,visitors=0,idle=0,highWater=0,ticks=0
  // Same length as four uint32 fields, predictable and unique for each flight/session.
  const id=n=>'1000000000-2000000000-3000000000-'+(1000000000+n)
  const cuts=[9,10,11.5,10.9,9.6,11.3,10.3,10.6]

  // One two-minute slot per visitor. Unused time represents the attract loop.
  for(let slot=0;slot<240;slot++){
    now=slot*120000
    if(now%hour===0){
      board=createStandings({store,today})
      tape=race.replayStore(ghostKey,store)
      assert.deepEqual(board.read(),audience.read())
    }
    timer.update('',now)
    if(slot%10===0){
      const mode=slot%20?'setup':'pause'
      assert.equal(timer.update(mode,now),null)
      assert.equal(timer.update(mode,now+70000),20)
      assert.equal(timer.update(mode,now+90000),0)
      idle++
      continue
    }
    const n=visitors++,model='0'+n%7
    const person={id:id(slot),name:'NOVA-'+n%12,country:['IN','JP','BR',''][n%4]}
    const rival=tape.load(sim,today())
    assert.deepEqual(rival?.end,previous)
    now+=8000
    // Retries keep the same pilot and previous visitor's opponent.
    for(let attempt=0;attempt<=n%2;attempt++){
      const cut=cuts[(n+attempt*3)%cuts.length]
      const flightId=id(1000+flights++)
      const challenge=board.read().pro
      const {s,commands}=fly(race,cut,rival)
      ticks+=commands.length
      now+=3000+Math.round(s.time*1000)
      assert.equal(timer.update('',now),null)
      tape.save({day:today(),id:model,name:person.name,commands})
      const saved=tape.load(sim,today())
      assert.equal(saved.id,model)
      assert.equal(saved.name,person.name)
      assert.deepEqual(saved.end,s)
      previous=s

      const better=s.success&&s.score>(best.get(person.id)?.score??0)
      if(better)best.set(person.id,{score:s.score,flightId})
      if(s.success)posted.push(flightId)
      assert.equal(board.finish(s,person,model,flightId),better)
      assert.equal(board.finish(s,person,model,flightId),false)
      if(!pro&&better){
        assert.ok(board.setPro(flightId))
        pro={...board.read().pro}
      }
      const view=audience.read()
      assert.deepEqual(view,board.read())
      assert.equal(view.temporary,false)
      assert.deepEqual(view.pro,pro)
      assert.equal(view.rows.length,best.size)
      assert.deepEqual(JSON.parse(store.getItem(boardKey)).posted,posted)
      // Equal scores here use identical commands, so they must share a rank.
      const scores=[...best.values()].map(b=>b.score).sort((a,b)=>b-a)
      assert.equal(view.target,scores[0])
      for(const [i,row] of view.rows.entries()){
        assert.equal(row.score,scores[i])
        assert.equal(row.rank,scores.indexOf(row.score)+1)
        assert.equal(row.flightId,best.get(row.pilotId).flightId)
      }
      const frame={...s,stage:s.phase,pilot:person,challenge}
      assert.equal(phaseLabel(frame),s.success?'Touchdown':'Flight ended')
      const message=commentary(frame,view)
      if(s.success)assert.ok(message.endsWith('Rank #'+(scores.indexOf(best.get(person.id).score)+1)))
      else assert.equal(message,'No score · '+s.result)
      assert.equal(values.size,3)
      const bytes=[...values].reduce((sum,[k,v])=>sum+Buffer.byteLength(k+v),0)
      highWater=Math.max(highWater,bytes)
      assert.ok(bytes<256*1024,'Exceeded storage budget for this workload')
      assert.equal(timer.update('result',now),20)
      if(attempt===n%2){
        now+=20000
        assert.equal(timer.update('result',now),0)
      }else now+=3000
      timer.update('',now)
    }
    assert.ok(now<(slot+1)*120000,'Visitor overran their slot')
  }

  now=shift
  assert.deepEqual(board.read(),{day:today(),rows:[],target:0,temporary:false,pro:null,mission:1})
  assert.deepEqual(audience.read(),board.read())
  assert.equal(tape.load(sim,today()),null)
  assert.deepEqual([...values.keys()],[targetKey]) // Anonymous legacy target is date-scoped.
  console.log({simulatedHours:now/hour,visitors,idle,flights,retries:flights-visitors,
    landed:posted.length,crashed:flights-posted.length,ranked:best.size,ticks,
    peakStorageUtf8Bytes:highWater,midnightReset:true})
}
run().catch(error=>{console.error(error);process.exitCode=1})
