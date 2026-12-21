const Flight=require('../physics.js')
// Exercise the same two controls a player has at 30 Hz. The browser test
// serializes this function, so it may only depend on Flight and its arguments.
function pilot(s,frame,last,seconds){
 const p=s.phase,dock=s.body==='iss',earth=s.body==='earth'
 const command={burn:false,dir:0}
 if(p==='ready'||p==='ascent'){
   if(s.mission===1)command.burn=seconds==null?Flight.altitudePlan(s).burnLeft>.1:s.time<seconds
   else {
     const error=Flight.pitchTarget(s.h)-s.pitch
     command.dir=Math.abs(error)>.4?Math.sign(error):0
     command.burn=true
   }
 }
 if(p==='staging')command.burn=s.stageTime+Flight.DT>=Flight.splitWindow.center
 if(p==='recovered')command.burn=frame-last>12
 if(p==='injection'||p==='transfer'){
   const {lead,final,brakeIn,track}=Flight.routeInfo(s)
   command.dir=Math.abs(lead)>.48?Math.sign(lead):0
   command.burn=!final||(s.canBrake&&brakeIn<.1&&s.speed>track.limit*.77)
 }
 if(p==='approach'&&!dock)command.dir=Flight.entryCorrection(s)
 if(p==='return'){
   if(s.mission===1)command.burn=Flight.altitudePlan(s).tapIn===0
   else if(frame-last>=15&&s.h<=Flight.zone(s)&&s.vy<-(dock?.55:earth?3.8:s.body==='mars'?3.5:2.5))command.burn=true
 }
 if(p==='ascent'&&s.mission===1){
   const error=Flight.climbTarget(s.time)-s.pitch
   command.dir=Math.abs(error)>.45?Math.sign(error):0
 }
 if(p==='return'||earth&&s.mission===1&&['coast','entry'].includes(p)){
  if(earth)command.dir=Math.abs(s.x+s.vx*.58)>1?-Math.sign(s.x+s.vx*.58):0
  else if(s.body==='mars')command.dir=Math.abs(s.x+s.vx*1.07)>.56?-Math.sign(s.x+s.vx*1.07):0
  else {
    const a=dock?1.6:4.2,goal=Math.max(-3,Math.min(3,-s.x*.76))
    command.dir=Math.abs(s.vx-goal)>a*.057?Math.sign(goal-s.vx):0
  }
 }
 return command
}
module.exports={pilot}
