// This layer reads completed flights. Precision describes horizontal alignment
// only, while the simulation and standings own the pass criteria and scores.
export function precision(offset,limit){
  return Math.round(100*Math.max(0,1-Math.abs(offset)/limit))
}

export function coaching(s,zone,belowReserve){
  const start=Math.round(zone)+' m'
  if(!s.fuel&&belowReserve)return 'You spent landing fuel on the climb. Release earlier next time.'
  if(s.firstBrake==null)return 'No brake pulse fired. Start tapping at '+start+'.'
  if(s.firstBrake<zone*.9)return 'First brake at '+Math.round(s.firstBrake)+' m. Start sooner, near '+start+'.'
  if(!s.fuel&&s.firstBrake>zone*1.1)return 'Fuel ran out. Wait until '+start+' before braking.'
  if(!s.fuel)return 'Fuel ran out. Space out your brake taps on approach.'
  if(s.pulses===1)return 'Holding fires only once. Release between brake taps.'
  return 'Tap about twice a second from '+start+'. Release between taps.'
}

export function comparison(score,standing){
  const {previous,rank,improved}=standing||{}
  if(!previous)return {delta:'',rise:''}
  const diff=score-previous.score
  const metres=Math.abs(diff).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+' m'
  const delta=diff>0?'+'+metres+' over your best':diff<0?metres+' below your best':
    improved?'Personal best on tiebreak':'Matched your best altitude'
  return {delta,rise:previous.rank>rank?'#'+previous.rank+' → ':''}
}

const $=id=>document.getElementById(id)
let belowReserve=false
export const debrief={
  advice:'',
  cut(plan){belowReserve=plan.margin<0},
  clear(){
    belowReserve=false
    this.advice=''
    $('app').classList.remove('debriefing','measured','rankedUp')
    for(const id of ['flightVerdict','flightMetrics','bestDelta','rankRise'])$(id).hidden=true
  },
  show(s,standing){
    const ok=s.success,solo=s.mission===1,dock=s.body==='iss'
    const measured=ok||['Hard landing','Off target','Too much drift','Approach too fast','Missed port'].includes(s.result)
    const app=$('app')
    app.classList.add('debriefing')
    app.classList.toggle('measured',measured)
    if(s.result==='Hard landing')this.advice=coaching(s,Flight.zone(s),belowReserve)
    $('flightVerdict').hidden=false
    $('flightVerdict').textContent=ok?(solo?'Altitude run complete':'Mission complete'):
      solo?'No score  /  Peak '+dist(s.peak):s.recovered?'Booster safe  /  Retry available':'Flight ended'
    if(measured){
      const limits=Flight.planets[s.body]
      $('flightMetrics').hidden=false
      $('accuracyLabel').textContent=dock?'Alignment':'Pad accuracy'
      $('accuracy').textContent=precision(s.x,limits.limit)+'%'
      $('offset').textContent=Math.abs(s.x).toFixed(2)+' m off'
      $('impactLabel').textContent=dock?'Closing speed':ok?'Touchdown':'Impact'
      $('impact').textContent=hintSpeed(s)+' m/s'
      $('speedLimit').textContent='Limit '+limits.safe+' m/s'
      $('fuelLeft').textContent=(100*s.fuel/(s.separated&&s.body==='earth'?s.stagingFuel||1:s.cap)).toFixed(1)+'%'
      $('flightDuration').textContent=ok&&!solo&&standing?.rank&&s.split?s.split.label.replace('separation','split'):s.time.toFixed(solo?1:2)+' s total'
      $('accuracy').classList.toggle('miss',Math.abs(s.x)>limits.limit)
      $('impact').classList.toggle('miss',Math.abs(s.vy)>limits.safe)
      $('fuelLeft').classList.toggle('miss',!ok&&!s.fuel)
    }
    let {delta,rise}=ok&&solo?comparison(s.score,standing):{}
    if(ok&&!solo&&standing?.previous?.time){
      const prior=standing.previous
      const diff=Math.round(prior.time*100)-Math.round(s.time*100)
      delta=diff?(Math.abs(diff)/100).toFixed(2)+' s '+(diff>0?'faster than your best':'behind your best'):'Matched your best time'
      rise=prior.rank>standing.rank?'#'+prior.rank+' → ':''
    }
    $('bestDelta').hidden=!delta
    $('bestDelta').textContent=delta||''
    $('rankRise').hidden=!rise
    $('rankRise').textContent=rise||''
    app.classList.toggle('rankedUp',!!rise)
  }
}
