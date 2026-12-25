// Phones in real browsers, four rooms side by side, over a local PeerServer:
//   npm i peer playwright (anywhere, NODE_PATH), then node rng/battleships/tests/play.cjs [folder for pictures] [one scenario]
const { chromium, devices } = require('playwright')
const { PeerServer } = require('peer')
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict')
const root = path.join(__dirname, '..'), out = process.argv[2], only = process.argv[3]
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const until = async (what, fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return; await sleep(80) } throw Error('never: ' + what) }

;(async () => {
  const web = http.createServer((q, r) => {
    const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/\/$/, '/index.html'))
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'text/plain' }); r.end(d) })
  }).listen(0, '127.0.0.1')
  const broker = await new Promise(done => { const s = PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, x => done(x)) })
  const base = `http://127.0.0.1:${web.address().port}/`, port = broker.address().port
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] })
  const errors = []
  const open = async (url, device = 'iPhone 13') => {
    const { defaultBrowserType, ...d } = devices[device]
    const c = await browser.newContext(d), p = await c.newPage()
    await c.addInitScript(port => { globalThis.PEER_OPTIONS = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } } }, port)
    // Everything drawn over the map, for what is too quick to look for.
    await c.addInitScript(() => addEventListener('DOMContentLoaded', () => {
      globalThis.drawn = []
      new MutationObserver(list => { for (const m of list) for (const e of m.addedNodes) drawn.push(e.className) }).observe(document.querySelector('#fx'), { childList: true })
    }))
    p.on('pageerror', e => errors.push(e.stack))
    p.on('console', m => { if (m.type() === 'error' && !/peer|ERR_CONNECTION|404|vibrate/i.test(m.text())) errors.push(m.text()) })
    await p.goto(url)
    return p
  }
  const shot = async (p, name) => { if (out) await p.screenshot({ path: path.join(out, name + '.png') }) }
  const state = p => p.evaluate(() => JSON.parse(sessionStorage.getItem('ships-room'))?.S)
  const phase = (p, name, ms) => until(name, async () => (await state(p))?.phase === name, ms)
  const tapZone = async (p, last) => { const z = p.locator('.zone.can'); const n = await z.count(); if (n) await z.nth(last ? n - 1 : Math.floor(Math.random() * n)).tap() }
  // Nobody gets past the pad without drawing.
  const scribble = async p => {
    await until('pad', () => p.locator('#pad').isVisible())
    assert.equal(await p.locator('#drawn').isDisabled(), true)
    const r = await p.locator('#paper').boundingBox()
    await p.mouse.move(r.x + r.width * .2, r.y + r.height * .3); await p.mouse.down()
    for (const [x, y] of [[.8, .3], [.5, .8], [.2, .3]]) await p.mouse.move(r.x + r.width * x, r.y + r.height * y, { steps: 5 })
    await p.mouse.up(); await p.locator('#drawn').tap()
  }
  // A room with its host and guests in the lobby, five seconds for each choice.
  const gather = async (...guests) => {
    const a = await open(base)
    await until('room open', () => a.locator('#qr:not(.wait)').count())
    const link = a.url()
    assert.match(link, /#[a-z0-9]{10}$/)
    await scribble(a); await shot(a, '1-alone')
    const all = [a, ...await Promise.all(guests.map(d => open(link, d)))]
    for (const p of all) await until('all in the lobby', async () => await p.locator('.chip:not(.none)').count() === all.length)
    assert.equal(await a.locator('#start').isDisabled(), true, 'waits for the pictures')
    for (const p of all.slice(1)) await scribble(p)
    await until('may start', () => a.locator('#start').isEnabled())
    for (let i = 0; i < 4; i++) await a.locator('[data-key=t]').tap()
    for (const p of all) await until('all see the settings', async () => (await state(p)).cfg.t === 5)
    return { link, all }
  }
  const begin = async all => { await all[0].locator('#start').tap(); for (const p of all) await phase(p, 'place'); for (const p of all) await p.locator('#ready').tap(); for (const p of all) await phase(p, 'move', 3000) }
  const linked = p => p.locator('#net').isHidden()
  const idOf = p => p.evaluate(() => JSON.parse(sessionStorage.getItem('ships-me')).id)

  const scenarios = {
    async play() {
      const { all } = await gather('iPhone 13', 'Pixel 5'), [a, b, c] = all
      assert.equal(await b.locator('#start').isDisabled(), true)
      // b draws: a black line, then a white one, on another colour.
      await b.locator('.chip.me').tap()
      const id = await idOf(b), look = async p => (await state(p)).players.find(p => p.id === id), was = (await look(a)).face
      assert.equal(await b.locator('#hues .taken').count(), 2)
      await b.locator('#hues button:enabled').first().tap()
      await until('another colour', async () => (await look(a)).face !== was)
      await b.locator('#wipe').tap(); await until('blank again', () => a.locator('#start').isDisabled())
      const r = await b.locator('#paper').boundingBox(), at = (x, y) => [r.x + r.width * x, r.y + r.height * y]
      const stroke = async (...way) => { await b.mouse.move(...at(...way[0])); await b.mouse.down(); for (const w of way.slice(1)) await b.mouse.move(...at(...w), { steps: 6 }); await b.mouse.up() }
      await stroke([.15, .6], [.85, .6], [.7, .8], [.3, .8], [.15, .6]); await stroke([.5, .6], [.5, .15], [.8, .5])
      await b.locator('[data-pen="2"]').tap(); await stroke([.35, .7], [.65, .7])
      await until('a sees it', async () => !!(await look(a)).pic && await a.locator('.chip img').count() === 3)
      await shot(b, '2a-draw')
      const pic = (await look(a)).pic
      await b.locator('#drawn').tap()
      await b.reload(); await until('b back', () => linked(b)); await until('picture kept', async () => (await look(b))?.pic === pic)
      assert.equal(await b.locator('#pad').isHidden(), true, 'the picture was kept')
      await shot(a, '2-lobby'); await shot(b, '2-lobby-guest')
      // The standard board, or what the host sets.
      assert.match(await b.locator('[data-key=m]').textContent(), /10×10/)
      await a.locator('[data-key=m]').tap()
      await until('smaller board', async () => /3×3/.test(await b.locator('[data-key=m]').textContent()))
      for (let i = 0; i < 5; i++) await a.locator('[data-key=m]').tap()
      await a.locator('[data-len="4"]').tap()
      await until('two of four', async () => /×2/.test(await b.locator('[data-len="4"]').textContent()))
      await b.locator('[data-len="4"]').tap({ force: true })
      // Held, a setting explains itself and stays as it is. For guests too.
      for (const p of [a, b]) {
        const r = await p.locator('[data-key=gift]').boundingBox(), was = JSON.stringify((await state(a)).cfg)
        await p.mouse.move(r.x + 20, r.y + 20); await p.mouse.down(); await sleep(600)
        assert.equal(await p.locator('#info .values > div').count(), 5)
        await p.mouse.up(); await sleep(100); assert.equal(await p.locator('#info').isVisible(), true)
        assert.equal(JSON.stringify((await state(a)).cfg), was)
        await shot(p, '2c-info'); await p.mouse.click(10, 300); assert.equal(await p.locator('#info').isVisible(), false)
      }
      // Every fleet is arranged by its player: b drags one ship and turns another.
      await a.locator('#start').tap()
      for (const p of all) await phase(p, 'place')
      const idB = await idOf(b), fleetB = async p => (await state(p)).players.find(p => p.id === idB).ships
      assert.deepEqual((await fleetB(a)).map(s => s.len), [5, 4, 4, 3, 3, 2])
      const before = JSON.stringify(await fleetB(a))
      const layout = () => b.evaluate(() => [...document.querySelectorAll('.boat')].map(e => e.style.cssText).join())
      const boat = b.locator('.boat').nth(5)
      let drawn = await layout()
      for (const [dx, dy] of [[80, 0], [-80, 0], [0, 80], [0, -80], [120, 120], [-120, -120], [40, 0], [-40, 0]]) {
        const r = await boat.boundingBox(), x = r.x + 12, y = r.y + 12
        await b.mouse.move(x, y); await b.mouse.down(); await b.mouse.move(x + dx, y + dy, { steps: 4 }); await b.mouse.up()
        await sleep(150)
        if (await layout() !== drawn) break
      }
      assert.notEqual(await layout(), drawn, 'dragged')
      await until('the host has it', async () => JSON.stringify(await fleetB(a)) !== before)
      const small = (await fleetB(a))[5]
      await boat.tap()
      await until('turned', async () => (await fleetB(a))[5].down !== small.down)
      await b.locator('#mix').tap(); await shot(b, '2b-place')
      await b.locator('#ready').tap()
      await until('b ready', async () => (await state(a)).players.find(p => p.id === idB).ready)
      await b.locator('#mix').tap()
      await until('b thinks again', async () => !(await state(a)).players.find(p => p.id === idB).ready)
      const mine = await b.evaluate(() => [...document.querySelectorAll('.boat')].map(e => Math.round(parseFloat(e.style.top) / 10) * 10 + Math.round(parseFloat(e.style.left) / 10)))
      for (const p of all) await p.locator('#ready').tap()
      for (const p of all) await phase(p, 'move', 3000)
      assert.deepEqual((await fleetB(c)).map(s => s.at), mine, 'plays with that fleet')
      await sleep(300); await shot(a, '3-move')
      for (const p of all) assert.equal(await p.locator('.fleet:not(.gone)').count(), 3, 'everyone is on the map')
      // Everybody chooses: no waiting for the clock.
      const t = Date.now()
      await tapZone(a); await sleep(150); await shot(a, '4-moved')
      await tapZone(all[1]); await tapZone(all[2])
      for (const p of all) await phase(p, 'aim')
      assert.ok(Date.now() - t < 3500, 'did not wait for all the seconds')
      await sleep(600); await shot(a, '5-aim')
      for (const p of all) assert.equal(await p.locator('.fleet.open, .fleet .hit, .fleet .miss, .fleet .ship').count(), 0, 'the map only tells who is there')
      // One's own fleet, to look at only.
      await a.locator('.zone:enabled:not(.can)').tap(); await sleep(250)
      assert.equal(await a.locator('#cells .boat').count(), 6)
      await shot(a, '5b-own'); await a.locator('#cells').tap()
      assert.equal(await a.locator('#cells .on').count(), 0)
      await a.locator('#back').tap(); await sleep(250)
      for (const p of all) assert.equal(await p.locator('.mark, .zone.mine').count(), 0, 'nothing chosen yet')
      await Promise.all(all.map(async p => {
        await tapZone(p); await sleep(250)
        if (p === a) await shot(a, '6-zoom')
        // A line of three from the first cell; b only taps.
        const r = await p.locator('#cells u').nth(5).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2
        if (p === b) await p.touchscreen.tap(x, y)
        else {
          await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 5, y + r.height * 2.1, { steps: 5 })
          if (p === a) await shot(a, '6b-line')
          await p.mouse.up()
        }
        assert.equal(await p.locator('#fx .mark.aim').count(), p === b ? 1 : 3)
      }))
      await phase(a, 'fire', 6000); await sleep(1100); await shot(a, '7-fire'); await sleep(1100); await shot(a, '8-landed')
      await until('round over', async () => (await state(a)).round === 2, 9000)
      const count = p => p.evaluate(() => ['dot', 'beam shot', 'frame'].map(k => drawn.filter(c => c === k).length).concat(drawn.filter(c => /^pip/.test(c)).length))
      const shots = (await state(a)).shots
      assert.ok(shots.length >= 3)
      for (const p of all) assert.deepEqual(await count(p), [shots.length, 3, 3, shots.length], 'every phone shows every shot, from who shot it')
      // The clock alone moves the game too.
      await phase(b, 'move', 9000); await phase(b, 'aim', 7000)
      await a.locator('#round').tap(); await a.locator('#round').tap()
      for (const p of all) await phase(p, 'end')
      await sleep(600); await shot(a, '10-end')
      await a.locator('#replay').tap()
      for (const p of all) await phase(p, 'place')
      assert.equal((await state(b)).game, 2)
    },
    async leave() {
      const { link, all } = await gather('iPhone 13', 'Pixel 5'), [a, b, c] = all
      await begin(all)
      // A guest reloads and keeps its seat.
      const id = await idOf(b)
      await b.reload()
      await until('guest back', async () => await linked(b) && (await state(a)).players.find(p => p.id === id).on)
      assert.equal((await state(a)).players.length, 3)
      // The host reloads and goes on.
      const round = (await state(a)).round
      await a.reload()
      await until('all back with the host', async () => (await state(a)).players.every(p => p.on) && await linked(b) && await linked(c), 25000)
      assert.ok((await state(b)).round >= round)
      // The host is gone: a guest carries on, the other follows.
      const old = (await state(b)).host
      await a.context().close()
      await until('someone took over', async () => { const x = await state(b), y = await state(c); return x.host !== old && x.host === y.host && x.players.filter(p => p.on).length === 2 && await linked(b) && await linked(c) }, 40000)
      // A latecomer with the first link still finds the room, and watches.
      const d = await open(link)
      await until('latecomer watches', async () => await d.locator('.chip').count() === 4 && await linked(d), 25000)
      await shot(d, '9-latecomer')
    },
    // Alone against bots.
    async bots() {
      const a = await open(base)
      await scribble(a); await until('room open', () => a.locator('#qr:not(.wait)').count())
      for (let i = 0; i < 7; i++) await a.locator('.chip.none').tap()
      assert.equal(await a.locator('.chip').count(), 8); assert.equal(await a.locator('.chip.none').count(), 0, 'full')
      await shot(a, '13-bots')
      const b = await open(a.url())
      await scribble(b)
      await until('a person takes a seat', async () => (await state(a)).players.filter(p => !p.bot).length === 2 && (await state(a)).players.length === 8)
      for (let i = 0; i < 4; i++) await a.locator('.chip', { hasText: '✕' }).first().tap()
      await until('two bots left', async () => (await state(b)).players.length === 4)
      await a.locator('[data-key=t]').tap()
      await begin([a, b])
      await tapZone(a); await tapZone(b)
      await phase(a, 'aim', 3000)
      for (const p of [a, b]) { await tapZone(p); await sleep(250); await p.locator('#cells u').nth(33).tap() }
      await phase(b, 'fire', 3000)
      assert.equal(new Set((await state(b)).shots.map(s => s.by)).size, 4, 'bots shoot too')
      // The host leaves; a person, not a bot, takes over, and the bots play on.
      await a.context().close()
      const id = await idOf(b)
      await until('b leads', async () => (await state(b)).host === id && await linked(b), 30000)
      assert.equal((await state(b)).players.filter(p => p.on).length, 3)
      await phase(b, 'move', 12000); await tapZone(b); await phase(b, 'aim', 9000)
    },
    // A power is offered while aiming, and gone once used.
    async power() {
      const { all: [a, b] } = await gather('Pixel 5')
      await begin([a, b])
      await a.evaluate(() => {
        const r = JSON.parse(sessionStorage.getItem('ships-room'))
        for (const p of r.S.players) p.powers = ['bomb', 'torpedo']
        for (const area of [sessionStorage, localStorage]) area.setItem('ships-room', JSON.stringify(r))
        location.reload()
      })
      await until('both hold them', async () => (await state(b))?.players.every(p => p.on && p.powers.length === 2) && await linked(b))
      await phase(b, 'aim', 14000)
      await b.locator('[data-power=bomb]').tap()
      await tapZone(b); await sleep(250)
      const r = await b.locator('#cells u').nth(55).boundingBox()
      await b.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
      assert.equal(await b.locator('#cells u.on').count(), 9); await shot(b, '12-bomb')
      assert.equal(await b.locator('#fx .mark.aim').count(), 9)
      await tapZone(a); await sleep(250); await a.locator('#cells u').nth(5).tap()
      await phase(b, 'fire'); const S = await state(b), id = await idOf(b)
      assert.equal(S.shots.filter(s => s.by === id).length, 9)
      assert.deepEqual(S.players.find(p => p.id === id).powers, ['torpedo'])
    },
    // The host's phone sleeps for longer than the others wait for a sign of it.
    async sleep() {
      const { all: [a, b] } = await gather('Pixel 5')
      await begin([a, b])
      const slept = a.evaluate(() => { const end = Date.now() + 13000; while (Date.now() < end); })
      await until('guest notices', async () => !await linked(b), 15000)
      await slept
      await until('together again', async () => { const x = await state(a), y = await state(b); return x.host === y.host && x.players.every(p => p.on) && y.players.every(p => p.on) && await linked(a) && await linked(b) }, 35000)
    },
    async missing() {
      const e = await open(base + '#abcdefghjk')
      await until('missing', () => e.locator('#net button').isVisible(), 25000)
      await shot(e, '11-missing')
      await e.locator('#net button').tap()
      await scribble(e)
      await until('own room', () => e.locator('#qr:not(.wait)').count())
    }
  }
  await Promise.all(Object.entries(scenarios).filter(([name]) => !only || name === only).map(async ([name, run]) => {
    const t = Date.now()
    try { await run(); console.log('ok', name, ((Date.now() - t) / 1000).toFixed(0) + ' s') } catch (e) { console.error('FAILED', name, e); process.exitCode = 1 }
  }))
  if (errors.length) { console.error(errors); process.exitCode = 1 }
  await browser.close()
  process.exit()
})()
