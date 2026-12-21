import {countries,models,saveDesign,normalize,flagImage} from 'airframes'
import {createBench} from 'bench'
import {badge,flagPicker} from 'flag-picker'
import {callsign} from 'standings'

const $=id=>document.getElementById(id)
export function hangar(ship,renderer,booth){
  let bench,draft,exit,blue=false,split=false
  const buttons=[],icons=new Map()
  if(booth){
    document.querySelector('label[for=rocketName]').textContent='Callsign'
    $('rocketName').maxLength=$('callsign').maxLength
    $('rocketName').placeholder='Pilot callsign'
  }
  const designForPreview=()=>normalize(booth?{...draft,name:callsign(draft.name)}:draft)
  function refresh(){
    const style=designForPreview()
    bench.paint(style)
    $('nameLength').textContent=draft.name.length+'/'+$('rocketName').maxLength
    badge($('chosenFlag'),style.country)
    $('countryName').textContent=countries.find(c=>c.code===style.country)?.name??'No flag'
  }
  function reflect(){
    const design=ship.design
    const m=models.find(m=>m.id===design.id)
    $('equipped').textContent=design.name||m.name
    $('garageOpen').title='Equipped · '+m.name+(design.name?' / '+design.name:'')
  }
  function mode(schematic,explode=schematic){
    blue=schematic;split=explode
    $('garage').dataset.mode=blue?'blue':'solid'
    $('baySolid').setAttribute('aria-pressed',!blue)
    $('bayPrint').setAttribute('aria-pressed',blue)
    $('toggleSplit').hidden=!blue
    $('toggleSplit').textContent=split?'Assemble':'Explode'
    $('viewTip').textContent=blue?'Select a part to inspect':'Drag to rotate'
    $('drawingNote').textContent=blue?(split?'Exploded view':'Assembly'):'Vehicle preview'
    bench.setView(blue,split)
  }
  function revealModel(){
    const row=$('fleetList')
    if(!draft||!row.clientWidth||row.scrollWidth<=row.clientWidth)return
    const button=buttons[+draft.id]
    row.scrollLeft+=button.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-button.clientWidth)/2
  }
  new ResizeObserver(revealModel).observe($('fleetList'))
  function select(index){
    const model=models[(index+models.length)%models.length]
    draft.id=model.id
    $('bayClass').textContent=model.caption
    $('bayModelName').textContent=model.name
    $('drawingRef').textContent='MOD – '+model.id
    for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.model===model.id)
    revealModel()
    bench.choose(designForPreview())
    if(blue)mode(true)
  }
  function open(from,close){
    exit=close
    draft={...ship.design}
    $('bayBack').textContent=from==='routes'?'←  Missions':booth?'←  Booth':'←  Main menu'
    $('rocketName').value=draft.name
    if(!bench){
      bench=createBench(()=>mode(false))
      bench.thumbnails(icons)
    }
    mode(blue)
    select(+draft.id)
    refresh()
    buttons[+draft.id].focus({preventScroll:true})
  }
  for(const model of models){
    const b=document.createElement('button')
    b.type='button';b.className='variant'
    b.dataset.model=model.id
    b.setAttribute('aria-label','Model '+model.id+' · '+model.name)
    const canvas=document.createElement('canvas')
    canvas.width=320;canvas.height=200
    const tag=document.createElement('i'),name=document.createElement('b')
    tag.textContent=model.id
    name.textContent=model.name
    b.append(canvas,tag,name)
    b.onclick=()=>select(+model.id)
    buttons.push(b);icons.set(model.id,canvas)
    $('fleetList').append(b)
  }
  flagPicker($('country'),()=>draft.country,code=>{draft.country=code;refresh()})
  $('rocketName').oninput=e=>{draft.name=e.target.value;refresh()}
  $('baySolid').onclick=()=>mode(false)
  $('bayPrint').onclick=()=>mode(true)
  $('toggleSplit').onclick=()=>mode(true,!split)
  $('bayBack').onclick=()=>exit(false)
  $('baySave').onclick=()=>{
    const design=designForPreview()
    if(booth){booth.equip(design);exit(true);return}
    ship.fit(design)
    renderer.shadowMap.needsUpdate=true
    reflect()
    const stored=saveDesign(design)
    $('equipped').textContent+=(stored?'':' (session)')
    exit(true)
  }
  function keyboard(e){
    if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='Escape'){
      e.preventDefault();exit(false);return
    }
    const vertical=e.key==='ArrowUp'||e.key==='ArrowDown'
    if(e.target===$('rocketName')&&!vertical)return
    if(e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)$('baySave').click()
      return
    }
    if(!vertical&&e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.preventDefault()
    const step=e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1
    const rows=[
      [$('bayBack'),$('baySolid'),$('bayPrint')],
      [...$('garage').querySelectorAll('.bayTools button')].filter(b=>b.getClientRects().length),
      [$('rocketName')],[$('country')],[$('baySave')],buttons
    ].filter(row=>row.length)
    const index=rows.findIndex(row=>row.includes(e.target))
    const row=rows[index]||buttons
    if(!vertical&&row===buttons){
      select(+draft.id+step)
      buttons[+draft.id].focus({preventScroll:true})
    }else if(!vertical&&row.length>1){
      row[(row.indexOf(e.target)+step+row.length)%row.length].focus()
    }else{
      const next=rows[(rows.indexOf(row)+step+rows.length)%rows.length]
      const target=next===buttons?buttons[+draft.id]:next.find(b=>b.getAttribute('aria-pressed')==='true')||next[0]
      target.focus()
    }
  }
  $('garage').addEventListener('keydown',e=>{e.stopPropagation();keyboard(e)})
  flagImage.addEventListener('load',()=>{if(bench)refresh()},{once:true})
  if(!booth)reflect()
  function discard(){
    if(!bench)return
    blue=split=false
    draft={...ship.design}
    $('rocketName').value=''
    select(+draft.id)
    refresh()
  }
  return {open,keyboard,discard,render:ms=>bench.render(ms)}
}
