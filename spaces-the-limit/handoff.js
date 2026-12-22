// Real time is independent of the physics clock and its altitude time warp.
export function deadline(){
  let state='',until=0
  function cancel(now){if(state)until=now+90000}
  function update(mode,now){
    if(mode!==state){
      state=mode
      until=now+(mode==='result'?20000:90000)
    }
    if(!state)return null
    const remaining=Math.max(0,Math.ceil((until-now)/1000))
    return remaining<=20?remaining:null
  }
  return {cancel,update}
}

export function gapToNext(rows,best){
  if(!best)return ''
  if(best.rank===1)return rows[1]?.rank===1?'Joint leader':'Leading today'
  // The entry above the entire tied group is the next place to catch.
  const next=rows[best.rank-2]
  if(best.mission>1)return (best.time-next.time).toFixed(2)+' s to match #'+next.rank
  const gap=next.score-best.score
  if(gap>0)return gap.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+' m to match #'+next.rank
  if(best.error>next.error)return (best.error-next.error).toFixed(3)+' m closer to match #'+next.rank
  return (best.speed-next.speed).toFixed(3)+' m/s slower to match #'+next.rank
}

export function sessionTimer(getMode,reset){
  const clock=deadline()
  const banner=document.getElementById('handoff')
  const seconds=document.getElementById('handoffSeconds')
  const keep=document.getElementById('keepPilot')
  let touched=false
  function clear(){
    clock.update('',performance.now())
    banner.hidden=true
    touched=false
  }
  function check(){
    const mode=getMode(touched)
    const left=clock.update(mode,performance.now())
    if(left===0){clear();reset();return}
    banner.hidden=left==null
    if(left==null)return
    // Native dialogs are in the top layer. Their controls need to stay
    // reachable even when it is a flag picker or leaderboard that was left open.
    const host=document.querySelector('#replay[open]')||document.querySelector('dialog[open]')||document.getElementById('app')
    if(banner.parentNode!==host)host.append(banner)
    if(seconds.textContent!==left+'s')seconds.textContent=left+'s'
  }
  function activity(e){
    if(e.repeat||e.target===keep||e.target.closest?.('#attract'))return
    touched=true
    if(getMode(touched)!=='result')clock.cancel(performance.now())
  }
  for(const event of ['keydown','pointerdown','input','wheel'])window.addEventListener(event,activity,true)
  keep.onclick=()=>{
    clock.cancel(performance.now())
    keep.blur()
    banner.hidden=true
  }
  // The browser may suspend animation frames while an operator switches tabs.
  setInterval(check,500)
  return {check,clear,get untouched(){return !touched}}
}
