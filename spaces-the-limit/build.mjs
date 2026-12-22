import {readFileSync, readdirSync, writeFileSync, renameSync, existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

const dir=fileURLToPath(new URL('.',import.meta.url))
// Normalize text before encoding it so a fresh checkout ships the same offline file.
const readNormalizedText=name=>readFileSync(join(dir,name),'utf8').replace(/\r\n/g,'\n')
const output=join(dir,'index.html')
const signature='<!doctype html>\n<!-- Sunstone offline scene -->'
if(existsSync(output)&&!readFileSync(output,'utf8').startsWith(signature))throw Error('Refusing to replace an unrelated index.html')
const imports={}
function add(id,js){
  if(!/^[\w-]+$/.test(id)||Object.hasOwn(imports,id))throw Error('Choose a distinct alphanumeric module name for '+id)
  imports[id]='data:text/javascript;base64,'+Buffer.from(js+'\n//# sourceURL=sunstone/'+id+'.js\n').toString('base64')
}
add('three',readNormalizedText('engine/three.js'))
for(const file of readdirSync(dir).filter(f=>f.endsWith('.js')).sort()){
  const src=readNormalizedText(file)
  try{execFileSync(process.execPath,['--input-type=module','--check'],{input:src,stdio:['pipe','ignore','pipe']})}
  catch(e){throw Error(file+'\n'+e.stderr)}
  if(['physics.js','radio.js','music.js','game.js'].includes(file))continue
  add(file.slice(0,-3),src.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])\.\/([\w-]+)\.js\2/g,'$1$2$3$2'))
}
if(!imports.scene||!imports.viewer)throw Error('Missing scene.js or viewer.js')
const textures={}
for (const name of ['earth','moon','mars','iss']){
  textures[name]='data:image/webp;base64,'+readFileSync(join(dir,'assets',name+'.webp')).toString('base64')
}
const flagBank={
  countries:JSON.parse(readFileSync(join(dir,'assets','flags.json'),'utf8')),
  src:'data:image/webp;base64,'+readFileSync(join(dir,'assets','flags.webp')).toString('base64')
}
function soundBank(name){
  return {
    audio:readFileSync(join(dir,'assets',name+'.mp3')).toString('base64'),
    clips:JSON.parse(readFileSync(join(dir,'assets',name+'.json'),'utf8'))
  }
}
const radioBank={...soundBank('radio'),applause:soundBank('applause')}
const gameStyles=['style','hangar','booth','certificate','flight-display','race','horizon','horizon-menu','replay'].map(id=>readNormalizedText(id+'.css')).join('\n')
const page=readNormalizedText('shell.html').replace('<!-- modules -->',()=>'<script type="importmap">'+JSON.stringify({imports})+'</script>')
  .replace('<!-- game -->',()=>{
    return '<script type="text/plain" id="flag-license">'+readNormalizedText('assets/flags.LICENSE.txt')+'</script><script>window.flagBank='+JSON.stringify(flagBank)+';window.artwork='+JSON.stringify(textures)+';window.radioBank='+JSON.stringify(radioBank)+'</script><template id="gamePage"><style>'+gameStyles+'</style><div id="app">'+readNormalizedText('hud.html').replace('<!-- hangar -->',()=>readNormalizedText('hangar.html'))+'</div></template>\n<script type="text/plain" id="flight-code">'+readNormalizedText('physics.js')+'\n'+readNormalizedText('radio.js')+'\n'+readNormalizedText('music.js')+'\n'+readNormalizedText('game.js')+'</script>'
  })
  .replace('<!-- standings -->',()=>'<style id="boardStyle">'+readNormalizedText('leaderboard.css')+'</style>'+readNormalizedText('leaderboard.html'))
  .replace('<!-- broadcast -->',()=>'<template id="spectatorPage"><style>'+readNormalizedText('spectator.css')+'</style>'+readNormalizedText('spectator.html')+'</template>')
  .replace('<!-- operator -->',()=>'<template id="operatorPage"><style>'+readNormalizedText('operator.css')+'</style>'+readNormalizedText('operator.html')+'</template>')
writeFileSync(output+'.part',signature+'\n'+page)
renameSync(output+'.part',output)
console.log('Built',output)
