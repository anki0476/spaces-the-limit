// Let WebStorm and the command line discover the same Node test suites.
// Browser scenarios use a separate runner and are intentionally opt-in.
const {readdirSync}=require('node:fs')
const {spawnSync}=require('node:child_process')
const tests=readdirSync(__dirname).filter(file=>file.endsWith('.test.js')).sort()
if(!tests.length)throw Error('No test suites found')
console.log('Running '+tests.length+' suites with Node '+process.version)
const run=spawnSync(process.execPath,['--test','--test-reporter=spec',...tests],{
  cwd:__dirname,stdio:'inherit',windowsHide:true
})
if(run.error)throw run.error
process.exitCode=run.status??1
