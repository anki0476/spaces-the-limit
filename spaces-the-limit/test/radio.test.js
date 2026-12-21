const test=require('node:test'),assert=require('node:assert/strict')
const F=require('../physics.js'),{pilot}=require('./pilot.cjs')
const {createDirector}=require('../radio.js')
const clips=require('../assets/radio.json'),lines=require('../audio/lines.json')

test('every line has a non-overlapping slice of the packaged voice bank',()=>{
  assert.deepEqual(Object.keys(clips),Object.keys(lines))
  let previous=0
  for(const [at,duration] of Object.values(clips)){
    assert.ok(at>=previous-.00002&&duration>.25)
    previous=at+duration
  }
})
test('directed lines have ordered beats and a single response per landing or docking',()=>{
  for(const [id,line] of Object.entries(lines)){
    if(typeof line==='string')continue
    if(id.startsWith('success')){
      assert.deepEqual(line.map(t=>t.voice),['Host','Analyst'])
      assert.ok(clips['signoff'+id.slice(-1)])
    }
    for(const take of line){
      assert.ok(take.text && take.speed>0 && (take.pause??0)>=0,id)
      assert.ok((take.overlap??0)>=0&&(!take.overlap||take!==line[0]&&!take.pause),id)
      let prev=-1
      for(const [fraction,pitch,length] of take.beats){
        assert.ok(fraction>=0 && fraction<=1 && fraction>prev && Number.isFinite(pitch) && length>0,id)
        prev=fraction
      }
    }
  }
})
for(const m of [1,2,3,4])test('radio timeline for '+F.names[m],()=>{
  const s=F.make(m),heard=[]
  let until=0,last=-500
  const director=createDirector(F,(id,rank)=>{
    if(s.time<until&&rank<2)return false
    assert.ok(clips[id],id)
    assert.ok(s.time>=until-.1,'unexpected interruption at '+id+' after '+heard.at(-1))
    until=s.time+clips[id][1]-.08
    heard.push(id)
    return true
  })
  for(let i=0;i<3600&&s.phase!=='done';i++){
    const a=pilot(s,i,last)
    if(a.burn)last=i
    for(let j=0;j<4;j++)F.step(s,a.burn,a.dir)
    director.update(s,F.altitudePlan(s),a.dir)
  }
  assert.equal(s.success,true)
  const required=m===1?['climb','cutSoon','cut','space']:['pitch','sep','recovered','handoff'+m,'release','brake','arrival'+m]
  for(const key of ['liftoff',...required,'jets','burning','success'+m])assert.equal(heard.filter(v=>v===key).length,1,key)
  assert.equal(heard.at(-1),'success'+m)
})
test('commentary waits for attitude correction and a real, on-target landing burn',()=>{
  const calls=[]
  const director=createDirector(F,id=>calls.push(id))
  const s=Object.assign(F.make(2),{phase:'entry',time:26,h:12500,peak:15000,vy:-104})
  director.update(s,null,0)
  assert.ok(!calls.includes('jets'))
  s.peak=180000
  director.update(s,null,0)
  director.update(s,null,0)
  assert.equal(calls.filter(x=>x==='jets').length,1)
  Object.assign(s,{phase:'return',h:24,vy:-34,time:36,lastTapAt:35.9})
  director.update(s,null,0)
  Object.assign(s,{pulses:2,vy:-15,wasDown:true,burst:0})
  director.update(s,null,0)
  Object.assign(s,{wasDown:false,x:F.planets.earth.limit+1})
  director.update(s,null,0)
  assert.ok(!calls.includes('burning'))
  s.x=0
  director.update(s,null,0)
  director.update(s,null,0)
  assert.equal(calls.filter(x=>x==='burning').length,1)
})
test('do not nag over a new gate, a brief drift, or active steering',()=>{
  const heard=[],director=createDirector(F,id=>heard.push(id))
  const s=F.checkpoint(F.make(4))
  Object.assign(s,{phase:'transfer',speed:13,side:0})
  function update(t,steer=0){s.time=t;director.update(s,null,steer)}
  update(0);update(.18);update(.29,-1);update(.9,-1)
  assert.deepEqual(heard,[])
  update(1);update(1.4);update(1.7);update(2.1)
  assert.deepEqual(heard,['left'])
  s.side=-7
  update(2.3);update(3.1);update(3.9)
  assert.deepEqual(heard,['left','steady'])
  s.mark=1
  update(4);update(4.4)
  assert.equal(heard.at(-1),'right')
})
test('launch warnings, missed approach and checkpoint reset',()=>{
  const heard=[],director=createDirector(F,id=>heard.push(id))
  const s=Object.assign(F.make(3),{phase:'ascent',time:9,stageTime:9,power:1,h:43000})
  director.update(s,null,0)
  s.time+=.45
  director.update(s,null,0)
  assert.equal(heard.at(-1),'pitchRight')
  Object.assign(s,{body:'iss',phase:'done',result:'Missed port'})
  director.update(s,null,0)
  director.update(s,null,0)
  assert.deepEqual(heard,['pitchRight','lostDock'])
  director.reset()
  director.update({...s,phase:'approach',time:1},null,0)
  assert.equal(heard.at(-1),'arrival3')
})
test('reserve, depletion and held brake warn once, with the correct type of braking',()=>{
  const heard=[],director=createDirector(F,id=>heard.push(id))
  const s=Object.assign(F.make(1),{phase:'ascent',time:11.9,stageTime:11.9,power:1,h:95000})
  director.update(s,{cue:'risk',burnLeft:-1},0)
  director.update(s,{cue:'risk',burnLeft:-1},0)
  s.fuel=0
  director.update(s,{},0)
  director.update(s,{},0)
  assert.deepEqual(heard,['reserve','empty'])
  director.reset()
  const r=Object.assign(F.make(4),{body:'moon',h:18,vy:-9,phase:'return',time:73,wasDown:true})
  director.update(r,null,0)
  director.update(r,null,0)
  assert.equal(heard.at(-1),'held')
})
