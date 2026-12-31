// The train bridge, over a gorge in the snow. What stays: the two cliffs, a deck
// with rails on it, a station at each end, the river far below. What is new for
// each seed, from large to small:
//
//   how it is built, see spans.js: trusses, an arch, stone, cables, two decks
//   how wide the gorge is, and how deep
//   the tracks: one, two, or one at the side. The train may be whole, broken in
//   two, off the rails, or stand only at the ends
//   the ways down: along the cliff, through it, or right off the deck
//   the stations: houses, or platforms with a roof
//   the wagons, sheds and walks beside and over them, the ways under the deck,
//   and what lies down in the valley
import { Build, DARK } from './build.js'
import { lowPlan } from './plan.js'
import { halves } from './lots.js'
import { house } from './house.js'
import { SPANS, DOWN } from './spans.js'
import { TOP, FLOOR, WAGONS, COLORS, signal, gap, tops } from './trains.js'
import { cover, pick, between, weigh } from './props.js'

export { SPANS }
const SIDE = 20

const THEME = {
  walls: [['#7f5a48', '#b5a68c'], ['#5f7480', '#a7b0b0'], ['#8a8f78', '#b9b49c'], ['#93604a', '#8f8a7c']],
  wallM: 'panel', roofM: 'planks', roofC: '#b3a48c', rail: '#a8b0b4', post: '#5d6a70',
  rooms: ['store', 'power', 'office', 'shop'], homeRooms: ['wait', 'lockers', 'office', 'bunks'],
  long: [['barrier', 3], ['sleepers', 3], ['crates', 2], ['barrels', 2], ['bags', 2]],
  narrow: [['barrels', 2], ['barrier', 3], ['crate', 3], ['bags', 2]],
  close: [['container', 2], ['tunnel', 2], ['crates', 3], ['pump', 2], ['reel', 2], ['sleepers', 2], ['bags', 2]],
  home: [['sleepers', 2], ['crates', 3], ['drift', 3], ['container', 2], ['bags', 2]],
  valley: [['boulder', 4], ['rocks', 4], ['drift', 3], ['sleepers', 1], ['culvert', 1]],
  open: [['container', 3], ['two', 1], ['crates', 3], ['sleepers', 3], ['bags', 3], ['barrier', 3], ['reel', 1]],
  roof: [['crates', 3], ['bags', 3], ['barrier', 2]], below: [['crate', 3], ['barrels', 2], ['barrier', 1]]
}

// Which wagons stand on a track, from x to where the train ends.
function train(r, x, stop, gaps, z, first) {
  const l = [], kind = () => weigh(r, [['box', 5], ['coach', 3], ['tank', 2], ['flat', 2], ['hopper', 2]])
  while (x < stop - 9) {
    const g = l.length || gaps ? between(r, 1.9, 2.5) : first, len = Math.min(between(r, 8, 13.4), stop - x - g)
    let k = kind()
    if (k === l.at(-1)?.kind && k !== 'box' && k !== 'coach') k = 'box'
    l.push({ x1: x + g, x2: x + g + len, kind: k, c: r(), from: x, link: l.length > 0 || gaps, z })
    x += g + len
  }
  if (r() < .35 && l.length > 2) l.at(-1).kind = 'loco'
  return l
}

export function bridge(r, q, plan) {
  const b = new Build(r, q), S = SPANS[plan], paint = pick(q, THEME.walls), T = { ...THEME, walls: [paint, paint, [paint[1], paint[0]]] }, starts = [[], [], []], both = f => { f(-1); f(1) }
  // ================ the large things
  // Where the train stands, and what goes with it.
  const how = pick(r, ['whole', 'whole', 'ends', 'off', ...S.one ? [] : ['twin', 'twin', 'side', 'side']]), twin = how === 'twin', aside = how === 'side', far = between(r, 4.6, 5.1)
  const turn = !aside && r() < .5, tracks = twin ? [-far, far] : aside ? [4.2] : [0]
  const CLIFF = Math.round(between(r, 32, 38)), LONG = CLIFF + 26, DEEP = -10 - Math.round(r() * 12) / 4, DECK = (twin ? far + 5.4 : 8.6) + between(r, 0, .5), river = Math.floor(between(r, 4.4, 6.5)) + .5, STOP = CLIFF + 14
  // A train is of two colors, the walls of all houses of the same two.
  b.walls = paint
  const colors = [pick(q, COLORS), pick(q, COLORS)], flip = halves(b, 1, turn)
  const F = { CLIFF, LONG, DECK, DEEP, river, rail: T.rail, post: T.post, core: twin ? tracks : [0], thick: twin ? .7 : 1.4 }

  // ---- the train, from the middle to the station
  const middle = how === 'ends' || how === 'off' ? null : pick(r, [signal, signal, gap, null, null]), shared = [], mid = middle?.m || 3
  let x = middle ? middle.m + (middle === signal ? 1.7 : 1) : 0, across = false
  if (how === 'ends') x = between(r, 13, 19)
  else if (how === 'off') { across = true; x = 1.6 }
  else if (!middle) x = between(r, 4.4, 6)
  // In the middle a wagon that belongs to both halves.
  if (how !== 'ends' && !middle) for (const z of tracks) shared.push({ x1: -x, x2: x, kind: pick(r, across ? ['box', 'coach', 'box'] : ['box', 'coach', 'box', 'flat']), mid: true, c: r(), z })
  const post = S.posts(CLIFF)
  // What a side has of its own: wagons, ways down, sheds.
  const roll = () => {
    const own = tracks.flatMap(z => train(r, x, STOP, !middle && how !== 'ends', z, 0))
    // Off the rails: the first ones stand beside them.
    if (how === 'off') { let s = r() < .5 ? 1 : -1; for (const w of own.filter(w => w.x2 < CLIFF).slice(0, 2)) { w.z = s * between(r, .9, 1.9); s = r() < .5 ? s : -s } }
    const s0 = r() < .5 ? 1 : -1, kinds = [['zig', 3], ['long', 3], ['tower', 4], ...S.cut === false ? [] : [['cut', 3]]], one = weigh(r, kinds), two = r() < .5 ? weigh(r, kinds.filter(([k]) => k !== one)) : null
    const down = [{ s: s0, k: one }, ...two ? [{ s: -s0, k: two }] : []]
    for (const d of down) if (d.k === 'tower') {
      // Where nothing of the bridge is in the way.
      const l = []; for (let u = river + 4.6; u < CLIFF - 9.4; u += .5) if (!post.some(p => p > u - 2.5 && p < u + .4) && !(S.block || []).some(([p, v]) => p < u + 7 && v > u - 2.6)) l.push(u)
      if (l.length) d.x = pick(r, l); else d.k = 'zig'
    }
    // Sheds on the deck, where there is room for them.
    const sheds = []
    for (const s of twin ? [] : aside ? [-1] : [-1, 1]) if (r() < (aside ? 1 : .75)) { const w = between(r, 5.5, 8), at = between(r, 9, CLIFF - 5 - w); sheds.push({ s, x1: at, x2: at + w, plank: r() < .6 }) }
    return { own, down, sheds, last: Math.min(...tracks.map(z => Math.max(...own.filter(w => w.z === z || !twin).map(w => w.x2)))) }
  }
  const has = { 1: roll(), [-1]: roll() }, down = has[1].down

  // ---- the stations, each its own, with a footbridge over the train. E1, E2: from
  // where to where. high: on which side a walk goes on along the edge of the bridge.
  const zo = s => s < 0 ? -tracks[0] : tracks.at(-1)
  // One side may have the high walk, and the other one the better way below.
  const above = twin ? 0 : pick(r, [0, 0, 1, 1, -1, -1])
  for (const s of [1, -1]) {
    const o = has[s], E1 = CLIFF + between(r, 5.4, 7.2), E2 = E1 + between(r, 8.6, 10.6), foot = between(r, E1 + 1.6, Math.min(E2, o.last) - 3.4), high = (above ? above === s : r() < .6) ? aside ? -1 : pick(r, [-1, 1]) : 0
    const near = s => { const z = Math.max(3.6, zo(s) + 4.3 + r() * .8); return high === s ? Math.min(z, DECK - 1.8) : z }, ends = s => { const n = near(s); return [n, Math.min(18.2, n + between(r, 7.6, 10.2))] }
    Object.assign(o, { E1, E2, foot, high, sort: pick(r, [['house', 'house'], ['house', 'house'], ['roof', 'house'], ['house', 'roof'], ['roof', 'roof']]), at: { [-1]: ends(-1), 1: ends(1) } })
  }
  // ---- under the deck, made like on the rig. Two tracks: one way in the middle
  // between them, or its steps would come up under a train.
  const low = lowPlan(r, { field: CLIFF - 6.6, better: -above, side: DECK, low: { y: -4, ...S.low, ...twin ? { at: 0, lines: [0], wide: 1.6 } : aside ? { at: 5, lines: [-5.4] } : {} } }, { turn, segs: [{ x1: mid + 2, x2: 15 }, { x1: 18, x2: CLIFF - 8 }], home: { x1: CLIFF - 8, x2: 40 }, core: { x2: mid }, middle, first: mid })
  // A ladder down a pier, through the rail of the catwalk.
  const W = S.low.wide, pier = S.rung || S.px[0]
  for (const l of [low.sides[1], low.sides[-1]]) l.pier = !twin && pier && S.low.style === 'catwalk' && r() < .7 && pier < l.end - 1.5 && !l.rooms.some(a => a.x1 < pier + 1.2 && a.x2 > pier - 1.2) ? pier : 0

  // ================ the ground that stays
  const holes = [...low.holes(), ...middle?.hole ? [middle.hole] : []]
  b.slab(-CLIFF, -DECK, CLIFF, DECK, 0, .4, 'deck', S.walls ? '#b9b4a8' : '#cfd4d4', holes)
  for (const s of [-1, 1]) {
    b.box(s * CLIFF, DEEP - 1, -SIDE - 6, s * (LONG + .4), 0, SIDE + 6, 'snow', '#ffffff', { ground: true })
    // Walls no one gets over, made of rock.
    b.box(s * CLIFF, 0, -SIDE - 6, s * (LONG + 5), 40, -SIDE, null, '', { thin: true, air: true }); b.box(s * CLIFF, 0, SIDE, s * (LONG + 5), 40, SIDE + 6, null, '', { thin: true, air: true })
    b.box(s * LONG, 0, -SIDE - 6, s * (LONG + 5), 40, SIDE + 6, null, '', { thin: true, air: true })
    for (const v of [-1, 1]) for (let u = CLIFF + 3; u < LONG + 6; u += 6.5) rough(b, s * u, -1, v * (SIDE + 3.5), 9, 6 + b.q() * 7, 7.4)
    for (let v = -18; v <= 18; v += 7.2) if (tracks.every(t => Math.abs(v - (turn ? t * s : t)) > 4.4)) rough(b, s * (LONG + 4), -1, v, 8, 8 + b.q() * 8, 9)
    // The tunnel the train came from.
    for (const t of tracks) { const m = turn ? t * s : t; b.look(s * (LONG + .2), 0, m - 4.4, s * (LONG + 5), 7, m - 2.4, 'concrete', '#a9adab'); b.look(s * (LONG + .2), 0, m + 2.4, s * (LONG + 5), 7, m + 4.4, 'concrete', '#a9adab'); b.look(s * (LONG + .2), 4.8, m - 2.4, s * (LONG + 5), 7, m + 2.4, 'concrete', '#a9adab'); b.look(s * (LONG + 1), 0, m - 2.4, s * (LONG + 1.2), 4.8, m + 2.4, 'dark', '#14181a') }
    // The face of the cliff.
    for (let v = -24; v <= 24; v += 6) if (Math.abs(v) < 26) rough(b, s * (CLIFF + 1.4), DEEP - 1, v, 5, -DEEP - .4 + (Math.abs(v) < 10 || Math.abs(v) > 19 ? 0 : -1), 8)
  }
  // On and on, to the mountains.
  for (const s of [-1, 1]) {
    b.look(s * CLIFF, DEEP - 1, 26, s * 520, -.5, 520, 'rock', '#a9b0b4', { far: true }); b.look(s * CLIFF, DEEP - 1, -26, s * 520, -.5, -520, 'rock', '#a9b0b4', { far: true }); b.look(s * (LONG + .4), DEEP - 1, -26, s * 520, -.5, 26, 'rock', '#a9b0b4', { far: true })
    b.look(s * (CLIFF - .4), -.5, 26, s * 520, -.02, 520, 'snow', '#ffffff', { far: true }); b.look(s * (CLIFF - .4), -.5, -26, s * 520, -.02, -520, 'snow', '#ffffff', { far: true }); b.look(s * (LONG + .4), -.5, -26, s * 520, -.02, 26, 'snow', '#ffffff', { far: true })
    for (const v of [-1, 1]) { b.look(s * river, DEEP - 1.5, v * 26, s * CLIFF, DEEP, v * 520, 'snow', '#f2f5f7', { far: true }); for (let i = 0; i < 6; i++) rough(b, s * (CLIFF + 1), DEEP - 1, v * (34 + i * 13), 7, -DEEP + b.q() * 2, 15) }
  }
  b.look(-river, DEEP - 1.5, -520, river, DEEP - .4, -26, 'gravel', '#8b9294', { far: true }); b.look(-river, DEEP - 1.5, 26, river, DEEP - .4, 520, 'gravel', '#8b9294', { far: true })
  // The valley: the river goes through the middle of it, shallow enough to wade.
  b.box(-CLIFF, DEEP - 1.5, -26, -river, DEEP, 26, 'snow', '#f2f5f7', { ground: true }); b.box(river, DEEP - 1.5, -26, CLIFF, DEEP, 26, 'snow', '#f2f5f7', { ground: true }); b.box(-river, DEEP - 1.5, -26, river, DEEP - .4, 26, 'gravel', '#8b9294', { ground: true })
  for (const s of [-1, 1]) { b.box(-CLIFF, DEEP - 1, s * 23, CLIFF, 40, s * 26, null, '', { thin: true, air: true }); for (let u = -CLIFF + 2; u <= CLIFF - 2; u += 7) if (Math.abs(u) > river + 1) rough(b, u, DEEP - .4, s * 26, 9, 5 + b.q() * 6, 6) }
  for (let v = -24; v <= 24; v += 4) for (const s of [-1, 1]) b.look(s * (river + b.q() * .6) - 1, DEEP - .5, v - 1.4 + b.q(), s * (river + b.q() * .6) + 1, DEEP + .2 + b.q() * .25, v + 1.2 + b.q(), 'rock', '#a2a8aa', { rock: 1 + (b.q() * 1e6 | 0) })


  // ================ the bridge
  S.draw(b, F)
  for (const t of tracks) for (const v of [t - .75, t + .75]) b.look(-LONG, .0, v - .05, LONG, .1, v + .05, 'steel', '#8d6a55')
  for (const t of tracks) for (let u = -LONG + 1; u < LONG - .5; u += 1.1) b.look(u - .13, 0, t - 1.3, u + .13, .05, t + 1.3, 'planks', '#7a6248')

  // ================ and what stands on it
  low.dig(b, flip)
  const from = how === 'ends' ? x : how === 'off' ? CLIFF - 8 : -LONG
  for (const t of tracks) both(s => { const v = t + s * 2.65; if (from < 0) b.take(from, v - .75, LONG, v + .75, 0, 2.4, 'way'); else both(e => b.take(e * from, v - .75, e * LONG, v + .75, 0, 2.4, 'way')) })
  middle?.build(b, tracks)
  const wagon = (w, own) => b.moved(0, w.z, () => {
    const c = colors[w.c * colors.length | 0]
    if (w.mid && across) { b.across(() => WAGONS[w.kind](b, -5.3, 5.3, c)); b.take(-1.6, -5.4, 1.6, 5.4, 0, 4, 'house'); return }
    WAGONS[w.kind](b, w.x1, w.x2, c)
    b.take(w.x1, -1.6, w.x2, 1.6, 0, 4, 'house')
    if (!w.link) return
    // From wagon to wagon: below only where they stand in line, and over the
    // roofs as wide as it takes.
    const by = [...own, ...shared].find(o => o.x2 === w.from && (o.mid || o.z === w.z || !twin)), d = (by?.z ?? w.z) - w.z
    if (b.r() < .4 && !d && !across) b.box(w.from, FLOOR - .12, -.6, w.x1, FLOOR, .6, 'grate', '#c9ced0')
    b.box(w.from - .3, TOP - .1, Math.min(0, d) - .5, w.x1 + .3, TOP + .02, Math.max(0, d) + .5, 'planks', '#b99a6c')
  })
  shared.forEach(w => wagon(w, []))
  if (!across) for (const w of shared) tops(b, w, [])
  // The first ways up onto the train, and with two of them planks from roof to roof.
  for (const o of [has[1], has[-1]]) {
    const { own, foot } = o, upAt = own.filter(w => (w.from > 5 && w.link || !w.link && how === 'ends') && Math.abs(w.x1 - .5 - foot) > 2.2)
    o.up = [pick(r, upAt), pick(r, upAt), ...r() < .5 ? [pick(r, upAt)] : []].filter((w, i, l) => w && l.indexOf(w) === i).slice(twin ? 0 : r() < .5 ? 1 : 0)
    o.over = []
    if (twin) for (let i = 0; i < 9 && o.over.length < 2; i++) { const u = between(r, mid + 4, CLIFF - 2), on = z => own.some(w => w.z === z && w.x1 < u - 1 && w.x2 > u + 1 && !['tank', 'flat', 'hopper'].includes(w.kind)); if (tracks.every(on) && !o.over.some(v => Math.abs(u - v) < 7)) o.over.push(u) }
  }
  const lanes = r() < .5 ? ['long', 'close'] : ['close', 'long']
  flip(side => {
    const { own, down, sheds, up, over, E1, E2, foot, high, sort, at } = has[side]
    // The ways down come first, all else keeps out of them.
    for (const d of down) DOWN[d.k].build(b, F, d.s, d.x)
    both(s => {
      const deck = down.filter(d => d.s === s && d.x).map(d => [d.x - 2, d.x]), edge = S.walls ? (x1, z1, x2, z2) => { b.box(x1, 0, z1 - .2, x2, 1, z2 + .2, 'brick', '#b3aea3'); b.look(x1, 1, z1 - .28, x2, 1.12, z2 + .28, 'concrete', '#c2beb4') } : (...a) => b.rail(...a, 0, T.rail)
      let p = 0
      for (const [a, e] of [...deck, [CLIFF, CLIFF]]) { if (a - p > .05) edge(p, s * (DECK + (S.walls ? .15 : 0)), a, s * (DECK + (S.walls ? .15 : 0))); p = e }
      // The edge of the cliff has a fence, but not where steps start.
      let v = DECK
      for (const [a, e] of [...down.filter(d => d.s === s && DOWN[d.k].cliff).map(d => DOWN[d.k].cliff), [SIDE, SIDE]]) { if (a - v > .05) b.rail(CLIFF + .1, Math.min(s * v, s * a), CLIFF + .1, Math.max(s * v, s * a), 0, T.rail); v = e }
    })
    own.forEach(w => wagon(w, own))
    // Between two wagons, where no planks lead from roof to roof.
    const covered = (x, z) => { const [u, v] = b.at(x, z); return b.solids.some(o => o.x1 < u + .4 && o.x2 > u - .4 && o.z1 < v + .4 && o.z2 > v - .4 && o.y1 > 2 && o.y1 < TOP + 1.5) }
    up.forEach((w, i) => { const z = [i % 2 ? 1.05 : -1.05, i % 2 ? -1.05 : 1.05].map(d => w.z + d).find(z => !covered(w.x1 - .5, z)); if (z !== undefined) b.ladder(w.x1 - .5, z, 'e', 0, w.kind === 'flat' ? TOP - .4 : TOP) })
    // Where one comes onto the roofs of the train: nothing stands there.
    const onto = [foot, ...over, ...up.map(w => w.x1 + .4)]
    for (const u of over) b.slab(u - .7, -far + 1.3, u + .7, far - 1.3, TOP + .04, .16, 'planks', '#b99a6c')

    // Sheds at the outer side, one may pass between them and the train.
    for (const p of sheds) {
      const z1 = p.s > 0 ? 3.5 : -DECK + .5, z2 = p.s > 0 ? DECK - .5 : -3.5
      if (!b.free(p.x1, z1, p.x2, z2, 0, 3, .3)) continue
      const m = (p.x1 + p.x2) / 2, inner = p.s > 0 ? 'n' : 's', c = pick(b.q, T.walls), at = p.x1 + 1.3, by = own.find(w => w.x1 < m - .8 && w.x2 > m + .8), plank = p.plank && by && by.kind !== 'tank' && by.kind !== 'hopper'
      b.take(p.x1, z1, p.x2, z2, 0, 3.4, 'house')
      house(b, { x1: p.x1, z1, x2: p.x2, z2, h: 3.6, m: T.wallM, c: c[0], c2: c[1], laid: T.laid || ['planks', '#9c8468'], roofM: T.roofM, roofC: T.roofC, open: p.x2 - p.x1 < 7.4, doors: { w: [null], e: [null], [inner]: [m + 1] }, busy: { [inner]: [[at - .9, at + .9]] }, gaps: plank ? [[inner, m - .8, m + .8]] : [[inner, at - .6, at + .6]], kinds: ['store', 'shop', 'power'], windows: .8, edge: 'low' })
      if (plank) b.slab(m - .8, p.s > 0 ? by.z + 1.4 : -3.5, m + .8, p.s > 0 ? 3.5 : by.z - 1.4, TOP + .02, .16, 'planks', '#b99a6c'), onto.push(m)
      else b.ladder(at, p.s * 3, p.s > 0 ? 's' : 'n', 0, TOP)
      cover(b, p.x1 + .4, z1 + .4, p.x2 - .4, z2 - .4, { y: TOP, l: T.roof, per: 18, gap: 1.2, most: 2 }); b.nest(m, TOP, (z1 + z2) / 2)
    }
    // A walk high up along the edge, from the station on.
    if (high) {
      const s = high, z1 = s > 0 ? DECK - 1.7 : -DECK + .5, z2 = s > 0 ? DECK - .5 : -DECK + 1.7, a = Math.max(mid + 4, 12), clear = sheds.find(p => p.s === s), from = clear ? clear.x2 : a
      if (E1 - from > 5) {
        b.slab(from, z1, E1, z2, TOP, .2, 'grate', '#c9ced0'); b.rail(from, z1, E1, z1, TOP, T.rail); b.rail(from, z2, E1, z2, TOP, T.rail)
        if (!clear) { b.rail(from, z1, from, z2, TOP, T.rail) }
        for (let u = from + 3; u < E1 - 2; u += 8) { b.beam(u, 2.9, s * (DECK - .4), u, TOP - .2, s * (DECK - 1.6), .12, DARK); if (!post.length && b.free(u - .2, s * (DECK - .3) - .2, u + .2, s * (DECK - .3) + .2, 0, 3)) b.box(u - .12, 0, s * (DECK - .3) - .12, u + .12, TOP - .2, s * (DECK - .3) + .12, 'steel', T.post) }
        // Over to the train.
        const z = s * zo(s), w = own.find(w => (!twin || w.z === z) && w.x1 > from + 1.5 && w.x2 < E1 - 1 && w.kind !== 'tank' && w.kind !== 'hopper')
        if (w) { const u = (w.x1 + w.x2) / 2, y = w.kind === 'flat' ? TOP - .4 : TOP; b.slab(u - .7, s > 0 ? w.z + 1.3 : z2, u + .7, s > 0 ? z1 : w.z - 1.3, y + .04, .16, 'planks', '#b99a6c'); onto.push(u) }
        b.spot((from + E1) / 2, TOP, (z1 + z2) / 2)
      }
    }

    // ---- the station: something on each side of the train, a bridge between
    both(s => {
      const [n, o] = at[s], z1 = s > 0 ? n : -o, z2 = s > 0 ? o : -n, inner = s > 0 ? 'n' : 's', wide = 1.2, gaps = [[inner, foot - wide, foot + wide]], busy = {}
      if (high === s) gaps.push(['w', s > 0 ? DECK - 1.7 : -DECK + .5, s > 0 ? DECK - .5 : -DECK + 1.7])
      const roof = sort[s > 0 ? 1 : 0] === 'roof', inside = b.r() < .4
      let l = null
      if (!inside || roof) { l = s > 0 ? between(b.r, z1 + 2.8, z2 - 1.5) : between(b.r, z1 + 1.5, z2 - 2.8); gaps.push(['e', l - .6, l + .6]); busy.e = [[l - .9, l + .9]] }
      b.take(E1, z1, E2, z2, 0, 3.4, 'house'); b.take(foot - 1, z1, foot + 1, z2, TOP, TOP + 2, 'way')
      const c = pick(b.q, T.walls)
      if (roof) platform(b, { x1: E1, z1, x2: E2, z2, s, gaps, c })
      else house(b, { x1: E1, z1, x2: E2, z2, h: 3.6, m: T.wallM, c: c[0], c2: c[1], laid: T.laid || ['planks', '#9c8468'], roofM: T.roofM, roofC: '#d5dadd', inner: inside, doors: { w: [null], e: [null], n: [null], s: [null] }, gaps, busy, kinds: [...T.homeRooms, 'store'], windows: .6, edge: 'wall' })
      if (l !== null) b.ladder(E2 + .5, l, 'w', 0, TOP)
      cover(b, E1 + .4, z1 + .4, E2 - .4, z2 - .4, { y: TOP, l: T.roof, per: 24, gap: 1.3, most: 4 }); b.nest(E1 + 1.4, TOP, (z1 + z2) / 2)
    })
    b.slab(foot - 1.2, -at[-1][0], foot + 1.2, at[1][0], TOP + .04, .2, 'grate', '#c9ced0')
    const free = [-at[-1][0], ...tracks.flatMap(t => [t - 1.6, t + 1.6]), at[1][0]]
    for (const v of [foot - 1.15, foot + 1.15]) for (let i = 0; i < free.length; i += 2) if (free[i + 1] - free[i] > .3) b.rail(v, free[i], v, free[i + 1], TOP + .04, T.rail)
    b.spot(foot, TOP, tracks[0])

    // From the catwalk down the pier.
    const rung = low.sides[side].pier
    if (rung) low.lines.forEach(z => { const s = Math.sign(z), v = z + s * (W + .55); b.ladder(rung, v, s > 0 ? 'n' : 's', DEEP, -4); b.box(rung - .8, -4.25, Math.min(v - s * .65, v + s * .35), rung - .4, -4, Math.max(v - s * .65, v + s * .35), 'grate', '#c9ced0') })

    // ---- down in the valley
    const zv = b.r() < .5 ? -1 : 1, hx = between(b.r, river + 3, 14), hz = zv * between(b.r, 9.5, 14)
    for (const [cx, cz, w, d] of [[hx + 3, hz, 6.6, 6], ...b.r() < .6 ? [[between(b.r, 19, CLIFF - 8), -zv * between(b.r, 0, 13), 6.4, 5]] : []]) {
      if (!b.free(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, DEEP, DEEP + 3, 1)) continue
      const c = pick(b.q, T.walls)
      b.take(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, DEEP, DEEP + 3.4, 'house')
      house(b, { x1: cx - w / 2, z1: cz - d / 2, x2: cx + w / 2, z2: cz + d / 2, y: DEEP, h: 2.8, open: true, m: 'planks', c: '#a58a68', c2: '#8f7657', laid: ['planks', '#8d7459'], roofM: 'planks', roofC: '#dfe4e7', doors: { w: [null], e: [null], n: [null], s: [null] }, kinds: ['store', 'shop'], windows: .7, edge: 'none' })
    }
    for (const z of [-8, 7.4]) b.take(river - 1, z - 1, CLIFF, z + 1, DEEP, DEEP + 2, 'way')
    cover(b, river + 1.6, -22, CLIFF - 1, 22, { y: DEEP, l: T.valley, per: 62, gap: 1.8, most: 22 })
    b.spot(river + 4, DEEP, -8); b.spot(22, DEEP, 8); b.spot(3, DEEP - .4, 0)

    // ---- cover on the train
    for (const w of own) tops(b, w, onto)

    // ---- cover along the walkways, more on one side than on the other
    lanes.forEach((k, i) => {
      const s = i ? 1 : -1, n = zo(s) + 3.4, z1 = s > 0 ? n : -DECK + .5, z2 = s > 0 ? DECK - .5 : -n
      if (z2 - z1 > 1) cover(b, how === 'ends' ? x : middle ? middle.m : 1, z1, CLIFF, z2, { l: twin ? T.narrow : T[k], per: k === 'long' ? 27 : 17, gap: 1.35, most: 9 })
      b.spot(12, 0, s * (zo(s) + 2.7)); b.spot(26, 0, s * (zo(s) + 2.7))
    })
    if (twin) { cover(b, mid + 1, -1.3, CLIFF, 1.3, { l: T.narrow, per: 9, gap: 2.4, most: 5, edge: false }); b.spot(10, 0, 0); b.spot(24, 0, 0) }
    if (how === 'ends') { cover(b, .8, -DECK + .5, x - 1, DECK - .5, { l: T.open, per: 21, gap: 1.6, most: 9 }); b.spot(5, 0, 4); b.spot(5, 0, -4); b.spot(11, 0, 0) }
    // The yard at the station, and the starts behind it.
    const E = LONG - .6, list = []
    for (let z = -SIDE + 2; z <= SIDE - 2; z += 2.7) for (const u of [E - 1.6, E2 + 3.6]) if ((tracks.every(t => Math.abs(z - t) > 3) || u > STOP + 3) && b.free(u - .8, z - .8, u + .8, z + .8, 0, 2)) { list.push([u, z]); b.take(u - .9, z - .9, u + .9, z + .9, 0, 2, 'way') }
    starts[side > 0 ? 2 : 1].push(...list.map(([u, z]) => { const a = b.area(u, z, u, z); return [a[0], 0, a[1]] }))
    // Buffers and boxes, so that nobody looks from station to station.
    for (const [z, w] of tracks.flatMap(t => [[t + 2.9, 1], [t - 2.9, -1]])) if (b.free(E2 + .6, z - (w > 0 ? 3 : 3.1), E2 + 3.2, z + 3, 0, 3) || !twin) { b.container(E2 + 1.9, 0, z, 'z', pick(b.q, b.paints)); b.take(E2 + .6, z - 3.1, E2 + 3.2, z + 3.1, 0, 3) }
    for (const s of [-1, 1]) for (const [u, z] of [[E1 + 2.6, at[s][1] + 1.45], [E2 + 1.4, 18.6]]) if (z < SIDE - 1.3 && b.free(u - 3.1, s * z - 1.25, u + 3.1, s * z + 1.25, 0, 3)) { b.container(u, 0, s * z, 'x', pick(b.q, b.paints)); b.take(u - 3.1, s * z - 1.25, u + 3.1, s * z + 1.25, 0, 3) }
    for (const s of [-1, 1]) { const o = at[s][1]; cover(b, CLIFF + 1.6, s > 0 ? o + .2 : -SIDE + .3, E, s > 0 ? SIDE - .3 : -o - .2, { l: T.home, per: 27, gap: 1.5, most: 6, sure: true }) }
    cover(b, CLIFF + .5, -at[-1][1], E1 - .4, at[1][1], { l: T.home, per: 40, gap: 1.6, most: 4, sure: true })
  })
  low.build(b, flip, S.low.l ? { ...T, below: S.low.l } : T)
  for (const s of [-1, 1]) {
    const { E1, E2, at, sort } = has[s], v = at[1][0] + 4, z = s < 0 && turn ? -v : v, h = sort[1] === 'roof' ? 4.6 : 3.05
    b.sign({ x: s * (E1 - .02), y: h, z, face: s < 0 ? 'e' : 'w', w: 3.8, h: .7, text: s < 0 ? 'WEST STATION' : 'EAST STATION', bg: s < 0 ? '#1d3b52' : '#5a2620' })
    b.sign({ x: s * (E2 + .02), y: h, z, face: s < 0 ? 'w' : 'e', w: 2.8, h: .65, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' })
  }
  const name = middle?.name ?? { ends: 'Open deck', off: 'Wreck' }[how] ?? 'Middle wagon'
  return { b, plan: { turn, middle, low, lanes, how, down: down.map(d => d.k), note: `${how} ${down.map(d => d.k)} ${has[1].sort}` }, sea: DEEP - .22, drowned: -20, starts, levels: [DEEP, -4, 0, TOP, 8], long: LONG, wide: 26, middle: { name, x: 7, z: DECK - .2 } }
}
// A platform with a roof that one can walk on, open to all sides.
function platform(b, { x1, z1, x2, z2, s, gaps, c }) {
  const [p1, p2] = [z1 + 1, z2 - 1], x = x1 + 1.6, len = 12 * .36, z = s > 0 ? z2 - 2.3 : z1 + 2.3, hole = [x + 1.2, z - 1.05, x + len, z + 1.05], m = (z1 + z2) / 2
  b.box(x1 + .4, 0, p1, x2 - .4, FLOOR, p2, 'concrete', '#b5b2a8'); b.look(x1 + .4, FLOOR, s > 0 ? p1 : p2 - .3, x2 - .4, FLOOR + .02, s > 0 ? p1 + .3 : p2, 'paint', '#d9b52a')
  // Up to it from two sides, and on to the roof.
  b.stairs(x2 - 2.2, s > 0 ? p1 - 1.44 : p2 + 1.44, s > 0 ? 's' : 'n', 0, FLOOR, 1.8); b.stairs(x1 + .4 - 1.44, m - s, 'e', 0, FLOOR, 2)
  b.stairs(x, z, 'e', FLOOR, TOP, 1.9)
  b.slab(x1, z1, x2, z2, TOP, .3, 'planks', '#d5dadd', [hole]); b.fence(x1 + .15, z1 + .15, x2 - .15, z2 - .15, TOP, gaps, b.parapet(1, c[1])); b.fence(...hole, TOP, [['e', hole[1], hole[3]]])
  b.take(hole[0] - .2, hole[1], hole[2] + 1.6, hole[3], TOP, TOP + 2, 'way'); b.take(x - 1.4, z - 1.1, x + len, z + 1.1, FLOOR, 3, 'way')
  for (const u of [x1 + .6, (x1 + x2) / 2, x2 - .6]) for (const v of [z1 + .4, z2 - .4]) { b.box(u - .13, 0, v - .13, u + .13, TOP - .3, v + .13, 'steel', c[0]); b.beam(u, 2.9, v, u, TOP - .3, v + (v < m ? 1 : -1), .1, c[0]) }
  // A wall across it, against looking through from end to end.
  b.wall('z', x2 - 1.2, p1 + 1.4, p2 - 1.4, FLOOR, TOP - .3, 'panel', c[0], [[m - 1.4, m + .6, 1, 2]], .2)
  cover(b, x1 + .8, p1 + .4, x2 - 1.6, p2 - .4, { y: FLOOR, l: [['seats', 4], ['crates', 2], ['barrels', 1]], per: 16, gap: 1.3, most: 4 })
  for (const u of [x1 + 2.6, x2 - 2.6]) b.lamp(u, TOP - .3, m, .9)
  b.spot(m > 0 ? x2 - 3 : x2 - 3, FLOOR, m); b.spot(x1 + 1.2, TOP, m)
}
// Only to be seen.
function rough(b, x, y, z, w, h, d) { b.look(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 'rock', '#b9c0c4', { rock: 1 + (b.q() * 1e6 | 0) }) }
