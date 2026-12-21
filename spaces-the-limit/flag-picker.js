import {countries} from 'airframes'
const $=id=>document.getElementById(id)

export function badge(icon,code){
  const i=countries.findIndex(c=>c.code===code)
  icon.className='badgeFlag'+(i<0?' empty':'')
  icon.style.backgroundPosition=(i%16/15*100)+'% '+(Math.floor(i/16)/15*100)+'%'
}

// The hangar and the booth share one modal and its keyboard handlers.
let openPicker
export function flagPicker(trigger,selected,choose,returnTo=trigger,preview){
  openPicker??=createPicker()
  trigger.onclick=()=>openPicker({trigger,selected,choose,returnTo,preview})
}
function createPicker(){
  let source,suggestion,candidate
  const dialog=$('flagDialog'),search=$('flagSearch'),list=$('flagOptions')
  const sheet=document.createElement('style')
  sheet.textContent='.badgeFlag{background-image:url("'+window.flagBank.src+'")}'
  document.head.append(sheet)
  const rows=[{code:'',name:'No flag'},...countries].map(c=>{
    const button=document.createElement('button')
    button.type='button'
    const icon=document.createElement('i')
    badge(icon,c.code)
    button.append(icon,document.createTextNode(c.name))
    button.dataset.code=c.code
    button.onclick=()=>{
      source.choose(c.code)
      dialog.close()
    }
    return button
  })
  // Opening the dialog or filtering the list can put a row under a stationary
  // pointer. Preview it only when the player actually moves to that row.
  function preview(code){
    if(code===candidate)return
    candidate=code
    source.preview?.(code)
  }
  list.onpointermove=e=>{
    const row=e.target.closest('button')
    if(row&&e.pointerType!=='touch')preview(row.dataset.code)
  }
  list.addEventListener('focusin',e=>{if(e.target.matches('button'))preview(e.target.dataset.code)})
  list.onpointerleave=()=>{if(dialog.open)preview(list.querySelector(':focus')?.dataset.code??suggestion)}
  search.onfocus=()=>preview(suggestion)
  const match=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  function filter(){
    const q=match(search.value.trim()),alias={usa:'US',uk:'GB',uae:'AE'}
    // Enter picks the first result, so a full name should always beat a substring.
    function rank(b){
      const name=match(b.textContent)
      if(name===q||b.dataset.code===q.toUpperCase()||b.dataset.code===alias[q])return 0
      return name.startsWith(q)?1:name.includes(q)?2:3
    }
    const found=q?rows.filter(b=>rank(b)<3).sort((a,b)=>rank(a)-rank(b)):rows
    for(const b of found)b.setAttribute('aria-pressed',b.dataset.code===source.selected())
    list.replaceChildren(...found)
    if(!found.length)list.textContent='No matching flags'
    list.scrollTop=0
    // An exact match or a single result can be inspected before pressing Enter.
    const matchFirst=q&&found.length&&(found.length===1||rank(found[0])===0)
    suggestion=matchFirst?found[0].dataset.code:source.selected()
    preview(suggestion)
  }
  $('flagClose').onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onclose=()=>{
    if(dialog.open)return
    source.trigger.setAttribute('aria-expanded','false')
    preview(source.selected())
    source.returnTo.focus({preventScroll:true})
  }
  search.oninput=filter

  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.isComposing)return
    // A search input otherwise consumes the first Escape to clear its text.
    if(e.key==='Escape'){e.preventDefault();dialog.close();return}
    if(e.key==='Enter'&&e.target===search){e.preventDefault();list.querySelector('button')?.click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      const buttons=[...list.querySelectorAll('button')]
      const i=buttons.indexOf(e.target)
      e.preventDefault()
      if(e.key==='ArrowUp'&&i<=0)search.focus()
      else buttons[Math.min(buttons.length-1,i+(e.key==='ArrowDown'?1:-1))]?.focus()
    }
  })
  return options=>{
    source=options
    candidate=source.selected()
    search.value='';filter();dialog.showModal()
    source.trigger.setAttribute('aria-expanded','true')
    search.focus()
  }
}
