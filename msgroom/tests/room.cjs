// Phones in real browsers over a local PeerServer:
//   npm i peer playwright (anywhere, NODE_PATH), then node msgroom/tests/room.cjs [folder for pictures]
const { chromium, devices } = require('playwright')
const { PeerServer } = require('peer')
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict')
const root = path.join(__dirname, '..'), out = process.argv[2]
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const until = async (what, fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return; await new Promise(r => setTimeout(r, 80)) } throw Error('never: ' + what) }

;(async () => {
  let port
  const web = http.createServer((q, r) => {
    const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'text/plain' }); r.end(f.endsWith('.html') ? String(d).replace('https://0.peerjs.com wss://0.peerjs.com', `http://127.0.0.1:${port} ws://127.0.0.1:${port}`) : d) })
  }).listen(0, '127.0.0.1')
  const broker = await new Promise(done => PeerServer({ port: 0, host: '127.0.0.1', path: '/', alive_timeout: 12000 }, done))
  const base = `http://127.0.0.1:${web.address().port}/`
  port = broker.address().port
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
    p.on('console', m => { if (/Content Security|TypeError/.test(m.text())) errors.push(m.text()) })
    await p.goto(url)
    return p
  }
  const shot = async (p, n) => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }) }
  const status = p => p.locator('#status').textContent()
  const count = (n, ...all) => until(n + ' here', async () => (await Promise.all(all.map(status))).every(s => s === n + ' people here'), 40000)
  const say = async (p, t) => { await p.fill('#text', t); await p.tap('#form .main') }
  const texts = p => p.locator('#log li:not(.unsent) .text').allTextContents()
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
      assert.match(link, /#[a-z0-9]{22}$/)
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
    async features() {
      const { ps: [a, b, c] } = await gather('Anna', 'Ben', 'Cleo')
      await b.locator('#text').pressSequentially('hey')
      await until('typing', async () => await status(c) === 'Ben is typing…')
      await b.fill('#text', '')
      // Links
      const text = 'See https://example.com/a_(b)?q=1&r=2, (www.example.org). Not https://bank.com@evil.com javascript:alert(1) me@www.x.com'
      await say(b, text); await all([text], a, b, c)
      const links = await c.locator('#log a').evaluateAll(l => l.map(a => [a.textContent, a.href, a.rel, a.target]))
      assert.deepEqual(links, [['https://example.com/a_(b)?q=1&r=2', 'https://example.com/a_(b)?q=1&r=2', 'noopener noreferrer', '_blank'], ['www.example.org', 'https://www.example.org/', 'noopener noreferrer', '_blank']])
      // A reply
      await c.tap('.more'); assert.deepEqual(await c.locator('.acts button').allTextContents(), ['Reply', 'Copy'])
      await c.locator('.acts button').first().tap(); await say(c, 'nice')
      await until('quote', async () => /^You: See/.test((await b.locator('.quote').allTextContents())[0]))
      // A large picture
      const png = await a.evaluate(() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const g = c.getContext('2d'); for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${i * 47} 70% 60%)`; g.fillRect(i * 97 % 3000, i * 61 % 2000, 300, 200) } return c.toDataURL().split(',')[1] })
      await a.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
      for (const p of [b, c]) await until('picture', () => p.locator('.photo img').evaluateAll(l => l[0]?.naturalWidth >= 500))
      await shot(b, '4-features')
      await b.tap('.photo'); assert.equal(await b.locator('#viewer').isVisible(), true); await shot(b, '5-viewer'); await b.tap('#shut')
      await a.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no') })
      await until('says so', () => a.locator('#notice').isVisible())
      // Deleting: gone for all, and for who comes later.
      await b.locator('.mine .more').first().tap(); await shot(b, '6-actions'); await b.locator('.acts button').last().tap()
      await all(['nice'], a, b, c)
      const d = await open(a.url(), 'Dan')
      await count(4, a, b, c, d); await all(['nice'], a, b, c, d)
      await until('quote emptied', async () => await d.locator('.quote').textContent() === 'Message no longer here')
      await until('picture for the newcomer', () => d.locator('.photo').count())
      // Scrolled up
      for (let i = 0; i < 14; i++) await say(a, 'line ' + i)
      await until('lines', async () => (await texts(b)).at(-1) === 'line 13')
      await b.evaluate(() => { document.getElementById('log').scrollTop = 0 }); await say(a, 'last')
      await until('told', async () => await b.locator('#newer').textContent() === '1 new message ↓')
      await b.tap('#newer'); await until('seen', () => b.locator('#newer').isHidden())
    },
    // Someone in the room can't write or delete as another; someone who only
    // knows the name on the server sees nothing and isn't counted.
    async rogue() {
      const { link, ps: [a, b] } = await gather('Anna', 'Ben')
      await say(b, 'mine'); await all(['mine'], a, b)
      const x = await open(base + 'qr.js', 'X')
      const run = (key, tricks) => x.evaluate(async ([key, port, tricks]) => {
        if (!globalThis.Peer) await new Promise(r => { const s = document.createElement('script'); s.src = '/peerjs.min.js'; s.onload = r; document.head.append(s) })
        const { Net } = await import('/net.js'), K = await import('/keys.js')
        const place = await K.room(key), self = await K.identity(), got = []
        const other = await K.room(K.newKey())
        const net = new Net(tricks ? place : { ...other, name: place.name }, { change() {}, open: c => net.post(c, { t: 'hello', name: 'X', have: [] }), async message(c, m) {
          got.push(m.t)
          if (m.t !== 'add' || m.m.name !== 'Ben') return
          const real = m.m, sign = (r, o) => self.sign(r, { id: K.random(16), from: self.id, at: Date.now(), name: 'X', ...o })
          const forged = [{ ...real, id: 'other', text: 'altered' }, { ...await sign(place.name, { text: 'as Ben' }), from: real.from }, await sign('elsewhere', { text: 'other room' }), await sign(place.name, { text: 'x'.repeat(5000) }),
            await sign(place.name, { img: 'https://evil.example/x.jpg' }), await sign(place.name, { text: 'future', at: Date.now() + 1e10 }), null, { id: 1 }]
          for (const f of forged) net.post(c, { t: 'add', m: f })
          net.post(c, { t: 'add', m: await sign(place.name, { del: real.id }) })
          net.post(c, { t: 'nonsense' }); net.post(c, 5)
          net.post(c, { t: 'add', m: await sign(place.name, { text: 'honest' }) })
        } })
        await new Promise(r => setTimeout(r, 2500)); net.stop()
        return got
      }, [key, port, tricks])
      const key = link.split('#')[1]
      assert.deepEqual(await run(key, false), [], 'an outsider gets nothing')
      assert.equal(await status(a), '2 people here')
      await run(key, true)
      await all(['mine', 'honest'], a, b)
      assert.equal(await a.locator('#log li').count(), 2)
    },
    async badLink() {
      const a = await open(base + '#abc', 'Anna')
      await until('says so', () => a.locator('#notice').isVisible())
      assert.match(a.url(), /#[a-z0-9]{22}$/)
    },
  }
  await Promise.all(Object.entries(scenarios).map(async ([name, run]) => {
    const t = Date.now()
    try { await run(); console.log('ok', name, Date.now() - t, 'ms') } catch (e) { console.error('FAILED', name, e); process.exitCode = 1 }
  }))
  if (errors.length) { console.error(errors); process.exitCode = 1 }
  await browser.close(); process.exit()
})()
