// Two phones with a bad network between them, on a clock of its own. The host and
// the guest both run in a circle, so that each one should see the other go on
// evenly: nothing but the network makes it jump or go back.
import { dice, STEP } from '../shared.js'
import { arena } from './arena.mjs'

const rate = l => { const s = l.toSorted((a, b) => a - b); return { most: s.at(-1), high: s[Math.floor(s.length * .99)] } }
// code: { Game, Mirror, welcome, states, told, heard, carry, infoOf }.
// way: lag the round trip, jitter on top of it, lost a part of all, and every so
// many seconds nothing gets through for a while.
export function run(code, { lag = .1, jitter = .03, lost = .05, every = 4, stall = .3, time = 40, seed = 1, turns = 1.7, rate: hz = 60 } = {}) {
  const real = performance.now, rnd = dice(seed)
  let now = 100
  performance.now = () => now * 1000
  try {
    const gone = t => every && t % every > every - stall
    // sure: nothing gets lost, but all waits for what was.
    const wire = (to, sure) => {
      const l = []
      let last = 0
      return {
        send(text) {
          let at = now + lag / 2 + jitter * -Math.log(1 - rnd() * .97)
          if (rnd() < lost) { if (!sure) return; at += .2 + lag }
          while (gone(at)) at += .005
          if (sure) at = last = Math.max(last, at)
          l.push({ at, text })
        },
        come() { const ready = l.filter(m => m.at <= now).sort((a, b) => a.at - b.at); for (const m of ready) { l.splice(l.indexOf(m), 1); to(JSON.parse(m.text)) } }
      }
    }
    const g = new code.Game({ map: arena(), mode: 'tdm', goal: 99 })
    g.me = g.add({ name: 'Host', kit: ['mako', 'stub'], team: 1 })
    const p = g.add({ ...code.infoOf({ name: 'Guest', team: 1 }), bot: false })
    p.link = {}; p.carry = code.carry
    for (const q of g.soldiers) q.back = 0
    const want = a => ({ x: 0, z: 1, yaw: a, pitch: 0 })
    g.step(want(0)); g.events.length = 0
    g.place(g.me, 3, 0, 0, 0); g.place(p, -3, 0, 0, Math.PI)
    let m = null
    const up = o => code.heard(g, p, o), down = o => m.hear(o), a = wire(up, true), b = wire(up), c = wire(down, true), d = wire(down)
    m = new code.Mirror(JSON.parse(code.welcome(g, p.id)), t => a.send(t), t => b.send(t), arena())
    const at = { guest: [], host: [] }, off = { guest: [], host: [] }, back = { guest: 0, host: 0 }, was = {}, seen = m.find(g.me.id)
    const note = (who, q, real) => {
      const o = was[who]
      if (o && now > 104) {
        const dx = q.x - o.x, dz = q.z - o.z, v = Math.hypot(real.vx, real.vz) || 1
        at[who].push(Math.hypot(dx, dz))
        // They go round the same way all the time.
        if (o.dx * dx + o.dz * dz < -1e-4) back[who]++
        off[who].push(Math.hypot(q.x - real.x, q.z - real.z) / v)
        was[who] = { x: q.x, z: q.z, dx: Math.hypot(dx, dz) > .003 ? dx : o.dx, dz: Math.hypot(dx, dz) > .003 ? dz : o.dz }
      } else was[who] = { x: q.x, z: q.z, dx: 0, dz: 0 }
    }
    for (let n = 1; n < time / STEP; n++) {
      now += STEP
      a.come(); b.come(); c.come(); d.come()
      g.step(want(turns * n * STEP))
      if (n % 3 === 0) { const e = code.told(g.events.splice(0), p.id); if (e) c.send(e); for (const s of code.states(g)) d.send(s) }
      m.look()
      m.step(want(Math.PI + turns * n * STEP)); m.events.length = 0
      note('guest', seen, g.me); note('host', p, m.me)
    }
    const even = l => { const mid = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - mid) ** 2, 0) / l.length) / mid }
    return Object.fromEntries(['guest', 'host'].map(w => [w, { jump: rate(at[w]).most, high: rate(at[w]).high, uneven: even(at[w]), back: back[w], behind: off[w].reduce((a, b) => a + b, 0) / off[w].length }]))
  } finally { performance.now = real }
}
