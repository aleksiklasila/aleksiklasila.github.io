// node --test 3dfps/tests/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, ranking } from '../sim.js'
import { prepare, settle } from '../maps.js'
import { seeds } from './good.mjs'
import { arena } from './arena.mjs'
import { Brain, botKit } from '../bot.js'
import { walk, tall } from '../physics.js'
import { WEAPONS, RACE } from '../weapons.js'
import { yawTo, HEALING, STEP } from '../shared.js'

const map = prepare('rig', 0), nav = settle(map), plain = arena()
const match = (o, n, on = map) => {
  settle(on)
  const g = new Game({ map: on, ...o })
  for (let i = 0; i < n; i++) { const p = g.add({ name: 'Bot ' + i, bot: true, kit: botKit(g.dice) }); p.brain = new Brain(p, on.nav, o.level) }
  return g
}
const still = { x: 0, z: 0, yaw: 0, pitch: 0 }
const duel = (mode = 'ffa') => {
  const g = new Game({ map: plain, mode }), a = g.add({ name: 'A', kit: ['mako', 'stub'] }), b = g.add({ name: 'B', kit: ['mako', 'stub'] })
  g.me = a
  b.link = {}
  g.step(still); a.back = b.back = 0; g.step(still)
  g.place(a, 0, 0, 2, 0); g.place(b, 0, 0, -2, 0)
  a.safe = b.safe = 0
  a.up = 0
  return { g, a, b }
}

test('a bot alone walks to every spot and nest, over stairs and ladders', () => {
  for (const [site, seed] of ['rig', 'bridge', 'yard'].map(k => [k, seeds(k)[0]])) {
  const g = match({ mode: 'ffa', level: 1 }, 1, prepare(site, seed)), p = g.soldiers[0]
  g.step()
  p.back = 0
  g.step()
  for (const [x, y, z] of [...g.map.nests, ...g.map.spots]) {
    let t = 0
    p.brain.reset(); p.brain.rests = Infinity // no detours of its own
    while (t < 60 && Math.hypot(p.x - x, p.y - y, p.z - z) > 1.5) {
      p.brain.spot = { x, y, z, old: 0, id: 0 }
      g.step()
      assert.ok(p.alive, `fell on the way to ${x} ${y} ${z}`)
      t += STEP
    }
    assert.ok(t < 60, `did not get to ${x} ${y} ${z}, is at ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)} on ${site}`)
  }
  }
})

test('every mode comes to an end with bots alone', () => {
  for (const [mode, level] of [['tdm', 1], ['ffa', 2], ['race', 3], ['hold', 2]]) {
    const g = match({ mode, level, limit: 900 }, 8)
    while (!g.over && g.time < 901) { g.step(); for (const e of g.events) for (const k in e) assert.ok(!Number.isNaN(e[k])); g.events.length = 0 }
    assert.ok(g.over, mode)
    if (mode === 'tdm') assert.equal(g.score[1] + g.score[2] > 20, true)
    if (mode === 'race') assert.equal(ranking(g)[0].rank, RACE.length)
  }
})

const alone = (x, y, z, yaw) => ({ x, y, z, vx: 0, vy: 0, vz: 0, yaw, low: 0, ground: true })

test('a jump climbs a crate and a ledge, but not a wall, and walking climbs nothing', () => {
  for (const [x, z, jumps, high] of [[-9, -4, true, 1.1], [6, -3, true, 1.45], [0, 10, true, 0], [-9, -4, false, 0]]) {
    const p = alone(x, 0, z, z > 0 ? Math.PI : 0)
    let top = 0
    for (let i = 0; i < 90; i++) { walk(plain.world, p, { x: 0, z: 1, jump: jumps && i >= 20 && i % 20 < 3 }, STEP); if (p.ground) top = Math.max(top, p.y) }
    assert.ok(Math.abs(top - high) < .01, `up to ${top}, not ${high}`)
  }
})

test('crouching while running slides, far but not forever', () => {
  const go = low => {
    const p = alone(0, 0, 11, 0)
    for (let i = 0; i < 40; i++) walk(plain.world, p, { x: 0, z: 1, sprint: true }, STEP)
    const z = p.z
    let fast = 0
    for (let i = 0; i < 40; i++) { walk(plain.world, p, { x: 0, z: 1, sprint: !low, low }, STEP); fast = Math.max(fast, -p.vz) }
    for (let i = 0; i < 60; i++) walk(plain.world, p, { x: 0, z: 1, low }, STEP)
    return { fast, end: -p.vz, far: z - p.z }
  }
  const slide = go(true)
  assert.ok(slide.fast > go(false).fast + .5, `${slide.fast}`)
  assert.ok(slide.end < 3, `still ${slide.end}`)
})

test('one storey is nothing, two hurt, and off the bridge one is barely alive', () => {
  const hurt = [4, 8, 14].map(high => {
    const g = new Game({ map: arena(), mode: 'ffa' }), a = g.me = g.add({ name: 'A', kit: ['mako', 'stub'] })
    a.back = 0; g.step(still); g.place(a, 0, high, 0, 0); a.ground = false; a.safe = 0
    for (let i = 0; i < 200 && a.alive; i++) { g.step(still); if (a.ground) break }
    return a.alive ? 100 - a.hp : 100
  })
  assert.equal(hurt[0], 0)
  assert.ok(hurt[1] > 5 && hurt[1] < 80, `${hurt}`)
  assert.ok(hurt[2] > 70 && hurt[2] < 95, `${hurt}`)
})

test('who is alone in the middle gets the points', () => {
  const g = new Game({ map: arena(), mode: 'hold', goal: 3 }), [a, b] = [1, 2].map(team => g.add({ name: 'x', team, kit: ['mako', 'stub'] }))
  g.me = a; b.link = {}
  a.back = b.back = 0; g.step(still)
  g.place(a, 0, 0, 0, 0); g.place(b, 2, 0, 0, 0)
  for (let i = 0; i < 130; i++) g.step(still)
  assert.deepEqual([g.holds, g.score], [3, [0, 0, 0]])
  g.place(b, 15, 0, 0, 0)
  for (let i = 0; i < 130; i++) g.step(still)
  assert.equal(g.holds, 1)
  assert.ok(g.score[1] === 2 && !g.score[2])
  g.hurt(b, 200, a, 'mako')
  assert.equal(g.score[1], 2, 'kills are no points here')
  for (let i = 0; i < 70; i++) g.step(still)
  assert.equal(g.over.team, 1)
})

test('a supply crate gives more than full health, and comes back', () => {
  const m = arena(); m.supplies = [[-4, 0, -4]]
  const g = new Game({ map: m, mode: 'ffa' }), a = g.me = g.add({ name: 'A', kit: ['mako', 'stub'] })
  a.back = 0; g.step(still)
  g.place(a, -4, 0, -4, 0); a.guns[0].spare = 0
  g.step(still)
  assert.equal(a.hp, 150)
  assert.ok(a.guns[0].spare > 0)
  assert.equal(g.packs[0].away, true)
  g.place(a, 9, 0, 0, 0); g.step(still)
  assert.equal(a.hp, 100)
  for (let i = 0; i < 29 / STEP; i++) g.step(still)
  assert.ok(!g.packs[0].away)
})

test('no one falls through or gets stuck, whatever they press', () => {
  const { world } = map
  let a = 7
  const rnd = () => (a = a * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 60; n++) {
    const s = map.starts[0][n % map.starts[0].length], p = { x: s[0], y: s[1], z: s[2], vx: 0, vy: 0, vz: 0, yaw: 0, low: 0, ground: true }
    let want = {}
    for (let i = 0; i < 1500 && p.y > map.drowned; i++) {
      if (i % 20 === 0) want = { x: rnd() * 2 - 1, z: rnd() * 2 - .6, jump: rnd() < .3, low: rnd() < .2, sprint: rnd() < .5 }, p.yaw += rnd() * 2 - 1
      walk(world, p, want, STEP)
      assert.ok(world.free(p.x, p.y + .002, p.z, tall(p) - .01, .33), `inside something at ${p.x} ${p.y} ${p.z}`)
    }
  }
})

test('bullets hurt more in the head, less far away, and not through walls', () => {
  const { g, a, b } = duel()
  const hp = (dx, y, dz, w = 'mako') => {
    b.hp = 100; b.alive = true
    g.place(a, 0, 0, 2, 0); a.safe = 0
    Object.assign(b, { x: a.x + dx, y: 0, z: a.z + dz, safe: 0 })
    const o = [a.x, 1.6, a.z], v = [b.x - o[0], y - o[1], b.z - o[2]], l = Math.hypot(...v)
    g.shoot(a, WEAPONS[w], o, [v.map(q => q / l)])
    return 100 - Math.max(0, b.hp)
  }
  assert.equal(hp(0, 1.1, -4), 26)
  assert.equal(hp(0, 1.62, -4), 52)
  assert.ok(hp(0, .3, -4) < 26)
  b.past.length = 0
  assert.equal(hp(0, 1.1, 14), 0)
})

test('a shot from an older picture hits where the other one was', () => {
  const { g, a, b } = duel()
  for (let i = 0; i < 30; i++) { b.x = i * .1; g.step(still) }
  const at = g.time - 20 * STEP, x = 9 * .1, o = [a.x, 1.6, a.z], v = [x - o[0], -.5, b.z - o[2]], l = Math.hypot(...v)
  b.hp = 100
  g.shoot(a, WEAPONS.mako, o, [v.map(q => q / l)])
  assert.equal(b.hp, 100)
  g.shoot(a, WEAPONS.mako, o, [v.map(q => q / l)], at)
  assert.equal(b.hp, 74)
})

test('teams do not hurt their own, and kills count for the team', () => {
  const g = new Game({ map: plain, mode: 'tdm', goal: 2 }), l = [1, 1, 2].map(team => g.add({ name: 'x', team, kit: ['mako', 'stub'] }))
  for (const p of l) { g.spawn(p); p.safe = 0 }
  assert.equal(g.foes(l[0], l[1]), false)
  g.hurt(l[2], 200, l[0], 'mako', true)
  assert.deepEqual(g.score, [0, 1, 0])
  assert.equal(l[0].heads, 1)
  g.spawn(l[2]); l[2].safe = 0
  g.hurt(l[2], 200, l[1], 'mako')
  assert.equal(g.over.team, 1)
})

test('a knife in the back is enough, in the front it is not', () => {
  const { g, a, b } = duel()
  for (const [yaw, dead] of [[Math.PI, false], [0, true]]) {
    b.hp = 100; b.alive = true; b.safe = 0; b.back = 9
    Object.assign(b, { x: 0, y: 0, z: .6, yaw })
    g.place(a, 0, 0, 2, 0)
    g.stab(a, WEAPONS.knife)
    assert.equal(!b.alive, dead)
  }
})

test('yaw and direction agree', () => assert.ok(Math.abs(yawTo(0, -1)) < 1e-9 && Math.abs(yawTo(-1, 0) - Math.PI / 2) < 1e-9))

test('a burst: one pull gives three, a held trigger no more, and a new pull waits for its gap', () => {
  const g = new Game({ map: arena(), mode: 'ffa', goal: 5 }), p = g.add({ name: 'A', kit: ['trident', 'stub'] }), w = WEAPONS.trident
  p.back = 0; g.step({ x: 0, z: 0, yaw: 0, pitch: 0 }); p.up = 0
  const run = (t, fire) => { for (let i = 0; i < t / STEP; i++) g.step({ x: 0, z: 0, yaw: 0, pitch: 0, fire }) }, me = g.me; g.me = p
  run(1, true); assert.equal(w.mag - p.guns[0].mag, 3)
  run(.1, false); run(.02, true); run(1, false); assert.equal(w.mag - p.guns[0].mag, 6)
  // Never more than there is.
  p.guns[0].mag = 2; p.guns[0].spare = 0; run(.05, true); run(1, false); assert.equal(p.guns[0].mag, 0)
  g.me = me
})

test('a launched grenade goes off where it lands, flames end soon, a crossbow is quiet', () => {
  const g = new Game({ map: arena(), mode: 'ffa', goal: 99 }), a = g.add({ name: 'A', kit: ['urchin', 'stub'] }), b = g.add({ name: 'B' }), c = g.add({ name: 'C' })
  g.me = a; g.step({ x: 0, z: 0, yaw: 0, pitch: 0 })
  const put = (p, x) => Object.assign(p, { x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hp: 100, safe: 0, alive: true }), fire = (w, dir) => g.shoot(a, WEAPONS[w], [a.x, a.y + 1.5, a.z], [dir])
  put(a, 0); put(b, 6); put(c, 7.2)
  assert.ok(g.world.sees(0, 1.5, 0, 7.2, 1.5, 0))
  fire('urchin', [.98, -.19, 0]); assert.equal(g.nades.length, 1)
  for (let i = 0; i < 40; i++) { a.x = 0; b.x = 6; c.x = 7.2; g.common(); g.nades = g.nades.filter(n => n.left > 0 || (g.boom(n), false)) }
  assert.equal(g.nades.length, 0); assert.ok(b.hp < 60 && c.hp < 90 && b.hp > 0, `${b.hp} ${c.hp}`)
  put(b, 6); put(c, 14); fire('salamander', [1, -.05, 0]); assert.ok(b.hp < 100)
  put(b, 13); put(c, 15); fire('salamander', [1, 0, 0]); assert.equal(b.hp, 100)
  assert.ok(WEAPONS.barb.hush < 15)
})

test('health comes back as chosen for the match', () => {
  const after = (healing, seconds) => {
    const g = new Game({ map: plain, mode: 'ffa', healing }), a = g.add({ name: 'A', kit: ['mako', 'stub'] })
    g.me = a
    g.step(still); a.back = 0; g.step(still)
    a.hp = 20; a.hurtAt = g.time
    for (let i = 0; i < seconds / STEP; i++) g.step(still)
    return a.hp
  }
  assert.equal(after(0, 60), 20)
  for (const [i, h] of HEALING.entries()) if (i) {
    assert.equal(after(i, h.after - .1), 20)
    assert.ok(Math.abs(after(i, h.after + 2) - 20 - h.rate * 2) < 1, h.name)
  }
  // Nothing chosen: as it always was.
  assert.equal(after(undefined, 7), after(3, 7))
})
