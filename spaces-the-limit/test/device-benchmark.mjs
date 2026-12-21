// Run after node build.mjs. The benchmark is a separate, portable file.
// Retain the packaged renderer, asset credits, physics and replay. Replace
// audio, game loop, scoring and the main entry point with a frame sampler.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const game = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const build = createHash('sha256').update(game).digest('hex').slice(0,12)
const marker = "if(typeof module!=='undefined')module.exports=Flight"
const end = game.indexOf(marker)
if (end < 0 || end !== game.lastIndexOf(marker) ||
    !game.slice(0,end).includes('<script type="text/plain" id="flight-code">')) {
  throw Error('Cannot isolate packaged flight physics. Check build.mjs and physics.js.')
}
const shell = game.slice(0,end + marker.length) + '</script>\n'
const bench = readFileSync(new URL('device-benchmark.html',import.meta.url),'utf8')
const output = new URL('../renders/device-benchmark.html',import.meta.url)
mkdirSync(new URL('.',output),{ recursive:true })
writeFileSync(output,shell + bench.replace('__GAME_HASH__',build))
console.log('Offline benchmark for game build',build,'→',output.href)
