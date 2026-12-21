import {prepareCard,drawCard} from 'flight-card'

const $=id=>document.getElementById(id)
const number=()=>Array.from(crypto.getRandomValues(new Uint16Array(4)),n=>n.toString(16).padStart(4,'0')).join('-').toUpperCase()

export function certificates(ship){
  const dialog=$('certificate'),card=$('printCard'),video=$('printView')
  const camera=$('printCamera'),take=$('printCapture'),cancel=$('printCancel')
  const remove=$('printRemove'),download=$('printDownload'),share=$('printShare')
  let record,art,selfie,file,stream,revision=0,request=0
  // Freeze the latest flight at contact, even if this was a lower-scoring retry.
  function issue(s,event){
    if(!s.success||s.phase!=='done')return
    const {id:model,name,country}=ship.design
    record={model,name,country,mission:s.mission,body:s.body,number:number(),
      date:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),
      peak:s.mission===1?s.score:s.peak,speed:Math.abs(s.vy),error:Math.abs(s.x),
      fuel:100*s.fuel/s.cap,time:s.time,rank:event?.rank,beat:!!event?.challenge&&
        (s.mission===1?s.score>event.challenge.score:Math.round(s.time*100)/100<event.challenge.score)}
  }
  function controls(mode='ready',message=''){
    const live=mode==='live',waiting=mode==='waiting',busy=live||waiting
    camera.hidden=busy||!art
    camera.querySelector('span').textContent=selfie?'Retake selfie':'Add selfie'
    take.hidden=video.hidden=!live
    cancel.hidden=!busy
    remove.hidden=busy||!selfie
    download.disabled=busy||!file
    share.hidden=download.disabled||!navigator.share||!navigator.canShare?.({files:[file]})
    $('printNote').textContent=message||(selfie?'Your photo is on the certificate.':'Keep the mission patch or add a selfie.')
  }
  function stop(){
    request++
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
    video.srcObject=null
    video.hidden=true
  }
  function clearPhoto(){
    if(selfie)selfie.width=0
    selfie=null
  }
  function discard(){
    revision++
    stop()
    clearPhoto()
    file=art=null
    card.getContext('2d').clearRect(0,0,card.width,card.height)
    card.removeAttribute('aria-label')
    controls('ready','')
  }
  function reset(){
    if(dialog.open)dialog.close()
    if(record)discard()
    record=null
  }
  function render(){
    const version=++revision
    file=null
    drawCard(card,record,art,selfie)
    controls('ready','Preparing PNG…')
    card.toBlob(blob=>{
      if(!dialog.open||version!==revision)return
      if(!blob){controls('ready','Export failed. Close and reopen to retry.');return}
      file=new File([blob],'Flight-'+record.number+'.png',{type:'image/png'})
      controls()
    },'image/png')
  }
  $('certificateOpen').onclick=async()=>{
    if(!record||dialog.open)return
    $('certificateOpen').blur()
    discard()
    dialog.showModal()
    const version=revision
    controls('ready','Preparing your certificate…')
    try{
      const prepared=await prepareCard(record)
      if(!dialog.open||version!==revision)return
      art=prepared
      render()
    }catch{
      if(version===revision)controls('ready','Preview unavailable. Close and reopen to retry.')
    }
  }
  camera.onclick=async()=>{
    const token=++request
    controls('waiting','Allow camera access to take a selfie, or cancel to keep your card.')
    try{
      const source=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false})
      if(token!==request||!dialog.open){source.getTracks().forEach(t=>t.stop());return}
      stream=source
      video.srcObject=source
      source.getVideoTracks()[0].onended=()=>{if(request===token){stop();controls('ready','Camera disconnected. You can still download.')}}
      await video.play()
      if(request===token)controls('live','Center your face in the circle, then take the photo.')
    }catch{
      if(token!==request)return
      stop()
      controls('ready','Camera unavailable. Check permissions on localhost or HTTPS, or download as is.')
    }
  }
  take.onclick=()=>{
    const w=video.videoWidth,h=video.videoHeight,size=Math.min(w,h)
    if(!stream||!size)return
    clearPhoto()
    selfie=document.createElement('canvas')
    selfie.width=selfie.height=360
    const c=selfie.getContext('2d')
    c.translate(360,0);c.scale(-1,1)
    c.drawImage(video,(w-size)/2,(h-size)/2,size,size,0,0,360,360)
    stop()
    render()
  }
  remove.onclick=()=>{clearPhoto();render()}
  cancel.onclick=()=>{stop();controls()}
  download.onclick=()=>{
    if(!file)return
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download=file.name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    controls('ready','Download started. Check this device’s downloads.')
  }
  share.onclick=async()=>{
    const version=revision
    try{await navigator.share({files:[file],title:'Space’s the Limit · Flight certificate'})}
    catch(e){if(e.name!=='AbortError'&&version===revision)controls('ready','Sharing unavailable. Download the PNG instead.')}
  }
  $('printClose').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    if(dialog.open)return
    discard()
    $('certificateOpen').blur()
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&dialog.open&&!cancel.hidden){stop();controls()}
  })
  window.addEventListener('pagehide',()=>{if(dialog.open){dialog.close();discard()}})
  return {issue,reset,get visible(){return dialog.open}}
}
