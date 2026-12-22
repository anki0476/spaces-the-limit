const {test,before}=require('node:test')
const assert=require('node:assert/strict')
let deadline,gapToNext,commentary,createStandings
before(async()=>{
  ;({deadline,gapToNext}=await import('../handoff.js'))
  ;({commentary}=await import('../broadcast.js'))
  ;({createStandings}=await import('../standings.js'))
})
test('results count down from 20, Stay extends the session and motionless flights never reset',()=>{
  const t=deadline()
  assert.equal(t.update('result',1000),20)
  assert.equal(t.update('result',20999),1)
  assert.equal(t.update('result',21000),0)
  t.cancel(21000)
  assert.equal(t.update('result',41000),null)
  assert.equal(t.update('result',91000),20)
  assert.equal(t.update('',120000),null)
  assert.equal(t.update('',340000),null)
  assert.equal(t.update('result',341000),20)
})
test('abandoned setup, pause and transfer waits warn only for the last 20 seconds',()=>{
  for(const mode of ['setup','pause','waiting']){
    const t=deadline()
    assert.equal(t.update(mode,0),null)
    t.cancel(12500)
    assert.equal(t.update(mode,82499),null)
    assert.equal(t.update(mode,82500),20)
    assert.equal(t.update(mode,102500),0)
  }
})
test('the gap uses the next rank above a whole tie, including both landing tiebreakers',()=>{
  const rows=[{rank:1,score:98.2,error:1,speed:3.105},{rank:2,score:98.2,error:1,speed:3.107},
    {rank:3,score:98.2,error:1.002},{rank:3,score:98.2,error:1.002},{rank:5,score:81.1}]
  assert.deepEqual(rows.map(r=>gapToNext(rows,r)),['Leading today','0.002 m/s slower to match #1',
    '0.002 m closer to match #2','0.002 m closer to match #2','17.1 m to match #3'])
})
test('spectator messages drop provisional leads on a crash, pause or mission switch',()=>{
  const board={rows:[],target:108000},run={stage:'coast',mission:1,peak:109000}
  assert.equal(commentary(run,board),'Land to take the lead')
  assert.equal(commentary({...run,stage:'paused'},board),'Flight paused')
  assert.equal(commentary({...run,stage:'done',success:false,result:'Off target'},board),'No score · Off target')
  assert.equal(commentary({...run,mission:4},board),'Coasting')
})
test('a better touchdown can win rank one without beating the pinned altitude',()=>{
  const board=createStandings({store:null})
  const pilot={id:'pro',name:'ORBIT',country:'IN'}
  const s={mission:1,phase:'done',success:true,score:100000,x:1,vy:-2,fuel:5,cap:124,time:32}
  assert.ok(board.finish(s,pilot,'01','target'))
  assert.ok(board.setPro('target'))
  const next={...pilot,id:'next'}
  assert.ok(board.finish({...s,x:.5},next,'04','visitor'))
  const snapshot=board.read()
  assert.equal(snapshot.rows[0].pilotId,next.id)
  const frame={mission:1,stage:'done',success:true,peak:s.score,pilot:next,challenge:snapshot.pro}
  assert.equal(commentary(frame,snapshot),'Pro matched · Rank #1')
})
test('a spectator reads yesterday’s data as empty without editing any saved results',()=>{
  const store={getItem:()=>JSON.stringify({day:'yesterday',rows:[]}),removeItem:assert.fail,setItem:assert.fail}
  const board=createStandings({store,readOnly:true})
  assert.deepEqual(board.read().rows,[])
  assert.equal(board.read().temporary,false)
  assert.equal(board.finish({phase:'done',success:true,mission:1}),false)
})
test('a benchmark requires beating the height and completing a safe landing',()=>{
  const board={rows:[],target:300000}
  const run={mission:1,peak:100001,challenge:{name:'TEST',score:100000},stage:'return',pilot:{id:'guest'}}
  assert.equal(commentary(run,board),'Land to beat the pro')
  const done={...run,stage:'done',success:true}
  assert.equal(commentary(done,board),'Pro beaten')
  assert.equal(commentary({...done,peak:100000},board),'Pro matched')
  assert.equal(commentary({...done,peak:99999},board),'Safe landing')
  assert.equal(commentary({...done,success:false,result:'Hard landing'},board),'No score · Hard landing')
})
