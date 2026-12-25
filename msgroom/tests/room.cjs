// Phones in real browsers over a local PeerServer:
//   npm i peer playwright (anywhere, NODE_PATH), then node msgroom/tests/room.cjs [folder for pictures]
const { chromium, devices } = require('playwright')
const { PeerServer } = require('peer')
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict')
const root = path.join(__dirname, '..'), out = process.argv[2]
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const until = async (what, fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return; await new Promise(r => setTimeout(r, 80)) } throw Error('never: ' + what) }

;(async () => {
  const web = http.createServer((q, r) => {
    const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'text/plain' }); r.end(d) })
  }).listen(0, '127.0.0.1')
  const broker = await new Promise(done => PeerServer({ port: 0, host: '127.0.0.1', path: '/', alive_timeout: 12000 }, done))
  const base = `http://127.0.0.1:${web.address().port}/`, port = broker.address().port
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] })
  const errors = []
  const open = async (url, name) => {
    const { defaultBrowserType, ...d } = devices['Pixel 5']
    const c = await browser.newContext(d), p = await c.newPage()
    await c.addInitScript(([port, name]) => {
      globalThis.PEER_OPTIONS = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } }
      localStorage.setItem('msgroom-name', name)
      navigator.share = async d => { globalThis.shared = d }
    }, [port, name])
    p.on('pageerror', e => errors.push(e.stack))
    await p.goto(url)
    return p
  }
  const shot = async (p, n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }) }
  const status = p => p.locator('#status').textContent()
  const count = (n, ...all) => until(n + ' here', async () => (await Promise.all(all.map(status))).every(s => s === n + ' people here'), 40000)
  const say = async (p, t) => { await p.fill('#text', t); await p.press('#text', 'Enter') }
  const texts = p => p.locator('#log li:not(.unsent) span').allTextContents()
  const all = (want, ...ps) => until(want.join(), async () => (await Promise.all(ps.map(texts))).every(t => t.join() === want.join()))
  const gather = async (...names) => {
    const a = await open(base, names[0])
    await until('hosting', async () => await status(a) === 'Waiting for others')
    const link = a.url(), ps = [a, ...await Promise.all(names.slice(1).map(n => open(link, n)))]
    await count(ps.length, ...ps)
    return { link, ps }
  }
  const scenarios = {
    async talk() {
      const a = await open(base, 'Anna')
      await until('hosting', async () => await status(a) === 'Waiting for others')
      const link = a.url()
      assert.match(link, /#[a-z0-9]{12}$/)
      await a.tap('#share')
      assert.equal(await a.evaluate(() => shared.url), link)
      await shot(a, '1-invite')
      await say(a, 'one')
      const [b, c] = await Promise.all([open(link, 'Ben'), open(link, 'Cleo')])
      await count(3, a, b, c)
      assert.equal(await a.locator('#panel').isHidden(), true)
      await all(['one'], a, b, c)
      await say(b, 'two'); await all(['one', 'two'], a, b, c)
      await say(c, '<b>three</b>'); await all(['one', 'two', '<b>three</b>'], a, b, c)
      await shot(b, '2-chat')
      await b.tap('#invite'); await b.fill('#name', 'Bea'); await b.press('#name', 'Enter')
      await until('renamed', async () => /Bea/.test(await c.locator('#people').textContent()))
    },
    // A message written as the host goes arrives, and newcomers get everything.
    async hostLeaves() {
      const { link, ps: [a, b, c] } = await gather('Anna', 'Ben', 'Cleo')
      await say(a, 'one'); await all(['one'], b, c)
      await a.goto(base + 'qr.js'); await say(b, 'two')
      await count(2, b, c); await all(['one', 'two'], b, c)
      const d = await open(link, 'Dan')
      await count(3, b, c, d); await all(['one', 'two'], b, c, d)
    },
    // The host's phone sleeps and holds on to the name. The guests go on
    // without it, and it finds them when it wakes.
    async hostSleeps() {
      const { ps: [a, b, c] } = await gather('Anna', 'Ben', 'Cleo')
      await say(a, 'one'); await all(['one'], b, c)
      const asleep = a.evaluate(() => { const end = Date.now() + 35000; while (Date.now() < end); })
      await until('noticed', async () => await status(b) === 'Connecting…')
      await say(b, 'two')
      await count(2, b, c); await all(['one', 'two'], b, c)
      console.log('went on without the host')
      await asleep
      await count(3, a, b, c); await all(['one', 'two'], a, b, c)
    },
    async reload() {
      const { ps } = await gather('Anna', 'Ben')
      await say(ps[1], 'one'); await all(['one'], ...ps)
      for (const p of ps) { await p.reload(); await count(2, ...ps); await all(['one'], ...ps) }
      assert.equal(await ps[1].locator('#log .mine').count(), 1)
    },
    async otherRoom() {
      const { link, ps: [a, b] } = await gather('Anna', 'Ben')
      await say(a, 'one'); await all(['one'], a, b)
      b.on('dialog', x => x.accept())
      await b.tap('#invite'); await b.tap('#fresh')
      await until('alone', async () => await status(a) === 'Waiting for others')
      assert.notEqual(b.url(), link); assert.deepEqual(await texts(b), [])
      await b.evaluate(l => { location.href = l }, link)
      await count(2, a, b); await all(['one'], a, b)
    },
  }
  await Promise.all(Object.entries(scenarios).map(async ([name, run]) => {
    const t = Date.now()
    try { await run(); console.log('ok', name, Date.now() - t, 'ms') } catch (e) { console.error('FAILED', name, e); process.exitCode = 1 }
  }))
  if (errors.length) { console.error(errors); process.exitCode = 1 }
  await browser.close(); process.exit()
})()
