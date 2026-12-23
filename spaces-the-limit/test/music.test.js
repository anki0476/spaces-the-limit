const {test}=require('node:test')
const assert=require('node:assert/strict')
const {musicCue,scoreBar,scoreTempo,sharedTone}=require('../music.js')
const Flight=require('../physics.js')

test('music follows actual mission phases, including aborted countdowns and booster recovery',()=>{
  const pad={phase:'ready'}
  assert.equal(musicCue(pad),'title')
  assert.equal(musicCue(pad,false,0,true),'rollout')
  assert.equal(musicCue(pad,false,1),'countdown')
  assert.equal(musicCue(pad,false,0),'title')
  for(const [state,cue] of [
    [{phase:'ascent',h:100},'launch'],
    [{phase:'coast',h:150000,vy:200},'space'],
    [{phase:'separation'},'space'],[{phase:'coast',separated:true},'space'],
    [{phase:'entry',h:73000},'entry'],[{phase:'return'},'final'],
    [{phase:'approach',body:'iss'},'dock'],[{phase:'return',body:'iss'},'dock'],
    [{phase:'recovered'},'landing'],[{phase:'handoff'},'space'],
    [{phase:'injection'},'space'],[{phase:'transfer'},'space'],
    [{phase:'approach'},'entry'],[{phase:'rescue',horizon:{stage:'jump'}},'jump'],
    [{phase:'rescue',horizon:{stage:'approach'}},'horizon'],
    [{phase:'rescue',horizon:{stage:'landing'}},'final'],
    [{phase:'rescue',horizon:{stage:'boarding'}},'dock'],
    [{phase:'rescue',horizon:{stage:'escape'}},'launch'],
    [{phase:'rescue',horizon:{stage:'plunge'}},'plunge'],
    [{phase:'rescue',horizon:{stage:'breakout'}},'breakout'],
    [{phase:'rescue',horizon:{stage:'homeDrive'}},'space'],
    [{phase:'rescue',horizon:{stage:'homeJump'}},'jump'],
    [{phase:'rescue',horizon:{stage:'earthEntry'}},'entry'],
    [{phase:'rescue',horizon:{stage:'earthLanding'}},'final'],
    [{phase:'done',success:false},'loss'],[{phase:'done',success:true},'landing']
  ]){
    assert.equal(musicCue(Object.freeze(state)),cue)
    assert.equal(musicCue(state,true),'title')
    assert.equal(musicCue(state,5),'horizon')
  }
})

test('apogee stays in the space cue until the atmospheric crossing',()=>{
  for(const mission of [1,2,3,4]){
    const flight=Flight.make(mission)
    for(const phase of ['coast','entry']){
      for(const h of [Flight.KARMAN,Flight.KARMAN+1,330000]){
        assert.equal(musicCue({...flight,phase,h}),'space')
      }
    }
    assert.equal(musicCue({...flight,phase:'entry',h:Flight.KARMAN-1}),'entry')
  }
})

test('musical transitions carry a shared note through any outgoing bar',()=>{
  for(const [from,to] of [['title','countdown'],['countdown','launch'],['launch','space'],
    ['space','entry'],['entry','final'],['final','landing'],['landing','space'],
    ['space','dock'],['dock','landing'],['jump','horizon'],
    ['launch','plunge'],['plunge','breakout'],['breakout','landing']]){
    for(let bar=0;bar<8;bar++){
      const link=sharedTone(from,bar,to)
      assert.ok(link&&Number.isFinite(link.key),from+' to '+to+' in bar '+bar)
    }
  }
  assert.equal(sharedTone('loss',0,'title'),null)
})

test('each stage has a distinct arrangement before the first bar ends',()=>{
  const parts=cue=>new Set(scoreBar(cue,0).map(n=>n.voice))
  const hooks={title:'felt',countdown:'rim',launch:'brass',space:'chime',
    entry:'pulse',final:'heartbeat',landing:'shimmer',horizon:'abyss',plunge:'fall',breakout:'horn'}
  for(const [cue,voice] of Object.entries(hooks))assert.ok(parts(cue).has(voice),cue)
  for(const cue of ['space','final','landing','dock'])assert.ok(!parts(cue).has('drum'))
})

test('the score has ordered playable notes, a finite failure cue and a single victory fanfare',()=>{
  for(const cue of Object.keys(scoreTempo)){
    for(let i=0;i<24;i++){
      const notes=scoreBar(cue,i)
      if(cue==='loss'&&i>=2){assert.equal(notes.length,0);continue}
      assert.ok(notes.length>0&&notes.length<50)
      let last=0
      for(const n of notes){
        assert.ok(n.at>=last&&n.at<4&&n.beats>0&&n.beats<5)
        assert.ok(n.gain>0&&n.gain<=.4&&Math.abs(n.pan)<=1)
        assert.ok(n.key>20&&n.key<=96)
        last=n.at
      }
    }
  }
  assert.ok(scoreBar('landing',0).some(n=>n.voice==='choir'))
  assert.ok(!scoreBar('landing',8).some(n=>n.voice==='choir'||n.voice==='shimmer'))
})
