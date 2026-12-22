// Cap the 3D buffer independently of the HUD. High keeps the original budget.
export const presets={
  Low:{pixels:480000,density:.72,contact:0,shadowInterval:.36},
  Medium:{pixels:850000,density:.94,contact:8,shadowInterval:.23},
  High:{pixels:1250000,density:1.1,contact:16,shadowInterval:.15},
  Ultra:{pixels:3000000,density:1.5,contact:16,shadowInterval:.075}
}
const levels=Object.keys(presets)
export function pixelRatio(level,w,h,dpr){
  const {pixels,density}=presets[level]
  const ratio=level==='High'?Math.max(density,dpr):Math.max(1,dpr)*density
  return Math.min(2,ratio,Math.sqrt(pixels/(Math.max(w,1)*Math.max(h,1))))
}

// Observe frame delivery independently of the clamped simulation delta.
// Ignore warm-up, hidden windows, idle screens and isolated long tasks.
export function adaptive(choice,onChange){
  let mode,level,prev,elapsed=0,bad=0,good=0,fps=null
  const samples=[]
  function reset(){
    samples.length=elapsed=bad=good=0
    prev=undefined
    fps=null
  }
  function choose(value){
    mode=levels.includes(value)?value:'Auto'
    level=mode==='Auto'?'High':mode
    reset()
  }
  choose(choice)
  function frame(ms,active){
    if(!active){if(prev!==undefined)reset();return}
    const gap=ms-prev
    prev=ms
    if(!(gap>0&&gap<750))return
    samples.push(gap)
    elapsed+=gap
    if(elapsed<1200||samples.length<5)return
    samples.sort((a,b)=>a-b)
    const median=samples[Math.floor(samples.length/2)]
    fps=Math.round(1000/median)
    samples.length=elapsed=0
    if(mode!=='Auto')return
    bad=median>28?bad+1:0
    good=median<18.8?good+1:0
    const i=levels.indexOf(level)
    const next=bad>=2&&i>0?i-1:good>=10&&i<2?i+1:i
    if(next!==i){
      level=levels[next]
      bad=good=0
      onChange(level)
    }
  }
  return {frame,choose,get level(){return level},get choice(){return mode},get fps(){return fps}}
}

export function graphics(refresh){
  const control=document.getElementById('graphicsPref')
  const motion=document.getElementById('motionPref')
  const system=matchMedia('(prefers-reduced-motion: reduce)')
  const read=key=>{try{return localStorage.getItem('rb.'+key)}catch{return null}}
  const save=(key,v)=>{try{localStorage.setItem('rb.'+key,v)}catch{}}
  let force=read('motion')==='reduce'
  const g=adaptive(read('graphics'),changed)
  function changed(){
    refresh()
  }
  function sync(){
    control.value=g.choice
    const {width,height}=Scene.canvas
    document.getElementById('graphicsInfo').textContent=g.level+'  ·  '+width+' × '+height+
      (g.choice==='Auto'?'  ·  Adjusts during flight':'  ·  Fixed quality')
    document.body.classList.toggle('lessMotion',g.reduced)
    motion.textContent=system.matches?'On · system':force?'On':'Off'
    motion.disabled=system.matches
    motion.setAttribute('aria-pressed',String(g.reduced))
  }
  control.onchange=()=>{
    g.choose(control.value)
    save('graphics',g.choice)
    changed()
  }
  // Read matches directly. A media change may precede the change event.
  Object.defineProperty(g,'reduced',{get:()=>force||system.matches})
  motion.onclick=()=>{
    force=!force
    save('motion',force?'reduce':'system')
    changed()
  }
  system.addEventListener('change',changed)
  if(parent!==window)window.addEventListener('storage',e=>{
    if(e.key==='rb.graphics')g.choose(e.newValue)
    else if(e.key==='rb.motion')force=e.newValue==='reduce'
    else return
    changed()
  })
  return Object.assign(g,{sync})
}
