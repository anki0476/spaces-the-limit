const test=require('node:test'),assert=require('node:assert/strict')
const F=require('../physics.js'),{pilot}=require('./pilot.cjs')
const {createDirector}=require('../radio.js')

const celebrations=calls=>calls.filter(id=>/^(liftoff|sep|recovered|success\d+)$/.test(id))

for(const mission of [1,2])test('only liftoff earns applause on an aborted '+F.names[mission],()=>{
  const calls=[],director=createDirector(F,id=>calls.push(id)),s=F.make(mission)
  for(let i=0;i<600&&s.phase!=='done';i++){
    for(let j=0;j<4;j++)F.step(s,i<15,0)
    director.update(s,F.altitudePlan(s),0)
  }
  assert.equal(s.result,mission===1?'Hard landing':'Missed separation')
  assert.deepEqual(celebrations(calls),['liftoff'])
})

// radio.test.js covers the full successful flights. After recovery, replay
// a failed approach and its retry without celebrating the launch again.
for(const mission of [2,3,4])test('only celebrate a successful retry of '+F.names[mission],()=>{
  const calls=[],director=createDirector(F,id=>calls.push(id))
  function fly(s,brake){
    let last=-60
    for(let i=0;i<2200&&s.phase!=='done';i++){
      const {burn,dir}=pilot(s,i,last)
      const fire=burn&&(brake||s.phase!=='return')
      if(fire)last=i
      for(let j=0;j<4;j++)F.step(s,fire,dir)
      director.update(s,null,dir)
    }
    assert.equal(s.phase,'done')
    director.update(s,null,0)
    return s
  }
  const failed=fly(F.checkpoint({...F.make(mission),peak:200000}),false)
  assert.ok(failed.arrived&&!failed.success)
  assert.deepEqual(celebrations(calls),[])
  director.reset()
  assert.ok(fly(F.checkpoint(failed),true).success)
  assert.deepEqual(celebrations(calls),['success'+mission])
})
