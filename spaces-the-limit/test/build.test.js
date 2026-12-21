const test = require('node:test')
const assert = require('node:assert/strict')
const {execFileSync} = require('node:child_process')
const {createHash} = require('node:crypto')
const {copyFileSync, cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {join} = require('node:path')

test('Windows and LF checkouts produce the same offline game', t => {
  const root = join(__dirname, '..')
  const dir = mkdtempSync(join(tmpdir(), 'spaces-the-limit-build-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  copyFileSync(join(root, 'build.mjs'), join(dir, 'build.mjs'))
  cpSync(join(root, 'assets'), join(dir, 'assets'), {recursive: true})
  cpSync(join(root, 'engine'), join(dir, 'engine'), {recursive: true})
  const sources = readdirSync(root).filter(name => name !== 'index.html' && /\.(js|css|html)$/.test(name))
  sources.push('engine/three.js', 'assets/flags.LICENSE.txt')

  function build(newline) {
    for (const file of sources) {
      const text = readFileSync(join(root, file), 'utf8')
      writeFileSync(join(dir, file), text.replace(/\r?\n/g, newline))
    }
    execFileSync(process.execPath, ['build.mjs'], {cwd: dir})
    const output = readFileSync(join(dir, 'index.html'))
    return createHash('sha256').update(output).digest('hex')
  }

  const rebuilt = build('\r\n')
  assert.equal(rebuilt, build('\n'))
  const packaged = createHash('sha256').update(readFileSync(join(root, 'index.html'))).digest('hex')
  assert.equal(packaged, rebuilt, 'The offline game is stale. Run node build.mjs.')
})

test('the standalone release includes the project, engine, font and flag notices', () => {
  const root = join(__dirname, '..')
  const read = name => readFileSync(join(root, name), 'utf8').replace(/\r\n/g, '\n')
  const html = read('index.html')
  assert.ok(html.includes(read('../LICENSE').trim()), 'project license')
  assert.ok(html.includes(read('assets/flags.LICENSE.txt').trim()), 'flag license')
  const encoded = html.match(/"three":"data:text\/javascript;base64,([^"]+)"/)[1]
  const engine = Buffer.from(encoded, 'base64').toString()
  assert.ok(engine.startsWith(read('engine/three.js')), 'complete engine with notices')
  assert.match(engine, /Copyright © 2010-2025 three\.js authors/)
  assert.match(engine, /2004 by MAGENTA Ltd/)
})
