const test=require('node:test')
const assert=require('node:assert/strict')
const {newDrive,drivePress,spool}=require('../jump-drive.js')
const dt=1/120
const make=()=>({...newDrive(),stage:'ready',arrived:false,fuel:100,time:0,nitroUsed:false})
function ticks(h,n){
  for(let i=0;i<n&&h.stage==='ready';i++)spool(h,dt)
}
function ignite(h){
  drivePress(h,0)
  drivePress(h,.15)
  assert.equal(h.drivePhase,'purple')
}
function shift(h,n){
  ticks(h,n-16)
  drivePress(h,.15+(n-16)*dt)
  ticks(h,16)
  drivePress(h,.15+n*dt)
}

test('one press or a slow pair cannot open the portal',()=>{
  const h=make()
  drivePress(h,0)
  ticks(h,48)
  drivePress(h,.4)
  ticks(h,1200)
  assert.equal(h.drivePhase,'idle')
  assert.equal(h.driveSpeed,0)
  assert.equal(h.stage,'ready')
})

test('early and late shifts or an empty tank lose speed, then allow another attempt',()=>{
  for(const [n,reason] of [[212,'Too early'],[256,'Too late'],[0,'Boost expired']]){
    const h=make()
    ignite(h)
    if(n)shift(h,n)
    else ticks(h,313)
    assert.equal(h.drivePhase,'miss')
    assert.equal(h.driveMiss,reason)
    ticks(h,105)
    assert.equal(h.stage,'ready')
    assert.equal(h.driveSpeed,0)
    assert.equal(h.driveMeter,1)
    ignite(h)
    shift(h,234)
    assert.equal(h.drivePhase,'red')
  }
})

test('a centered shift wins the race to jump speed without using the escape boost',()=>{
  function run(n){
    const h=make()
    ignite(h)
    shift(h,n)
    assert.equal(h.drivePhase,'red')
    let total=n
    while(h.stage==='ready'&&total<600){
      const {driveSpeed,driveMeter}=h
      assert.ok(driveSpeed<1)
      spool(h,dt)
      total++
      assert.ok(h.driveSpeed>driveSpeed&&h.driveMeter<driveMeter)
    }
    assert.equal(h.stage,'jump')
    assert.equal(h.driveSpeed,1)
    assert.equal(h.driveMeter,0)
    assert.deepEqual([h.fuel,h.time,h.nitroUsed],[100,0,false])
    return total
  }
  const perfect=run(234)
  assert.equal(perfect,234+174)
  assert.ok(run(213)>perfect&&run(255)>perfect)
})
