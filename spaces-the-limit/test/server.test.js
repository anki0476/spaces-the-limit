const test = require('node:test')
const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const {createInterface} = require('node:readline')
const {copyFileSync, mkdtempSync, rmSync, writeFileSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {join} = require('node:path')

test('preview serves only the standalone game and survives a missing build', {timeout: 15000}, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pine-ridge-preview-'))
  const script = join(dir, 'serve.mjs')
  copyFileSync(join(__dirname, '..', 'serve.mjs'), script)
  const server = spawn(process.execPath, [script], {env: {...process.env, PORT: '0'}, windowsHide: true})
  const lines = createInterface({input: server.stdout})
  t.after(async () => {
    lines.close()
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit')
      server.kill()
      await exited
    }
    rmSync(dir, {recursive: true, force: true})
  })
  const {value} = await lines[Symbol.asyncIterator]().next()
  const base = value.match(/http:\/\/127\.0\.0\.1:\d+\/$/)[0]
  assert.equal((await fetch(base)).status, 503)
  writeFileSync(join(dir, 'index.html'), '<p>Pine Ridge</p>')
  for (const path of ['original', 'original?booth', 'serve.mjs', 'assets/earth.webp']) {
    assert.equal((await fetch(base + path)).status, 404)
  }
  for (const path of ['', 'index.html', '?booth', '?spectator', 'index.html?booth']) {
    const response = await fetch(base + path)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /^text\/html/)
    assert.equal(await response.text(), '<p>Pine Ridge</p>')
  }
})
