// Isolate the sender's work on a steady ascent. No DOM, IPC or WebGL.
const assert=require('node:assert/strict')
const {broadcast}=require('../broadcast.js')
const pilot={id:'7',name:'AURORA',country:'IN',model:'02'}
const board={rows:[]}
let ms=0,sent=0
global.window=global
global.performance={now:()=>ms}
global.setInterval=global.addEventListener=()=>{}
global.BroadcastChannel=class{postMessage(){sent++}}
const flight={mission:1,phase:'ascent',peak:1000,fuel:50,cap:100}
const plan={showLimit:true,cutoffLost:false,limitPct:6}
const samples=[]
for(let i=0;i<12;i++){
  const report=broadcast(()=>pilot,()=>board,()=>null)
  sent=0
  const start=process.hrtime.bigint()
  for(ms=0;ms<1000000;ms+=10)report(flight,false,0,null,plan)
  const elapsed=Number(process.hrtime.bigint()-start)/1e6
  assert.equal(sent,10000)
  if(i>=3)samples.push(elapsed)
}
samples.sort((a,b)=>a-b)
console.log('100000 updates, 10000 packets, median ms:',samples[4].toFixed(2),'range',samples[0].toFixed(2),samples[8].toFixed(2))
