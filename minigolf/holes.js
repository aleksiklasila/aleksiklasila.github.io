// The holes. Each kind has an idea of its own: mostly a safe way round, and one
// that is shorter and can go wrong. Sizes, turns and what stands around come
// from the seed. The same place, roughness, length and seed always give the same hole.
// One always sees what a thing does before the ball gets there. Some luck is fine,
// a surprise is not.
import { WALL, RAD, TAU, dice, clamp, lerp, BALL } from './shared.js'
import { Hole, Patch, period, track, reach } from './field.js'
import { MORE, WAYS, SPICE, outline, hills } from './wild.js'

// How rough a hole is made: w: how wide the lanes, gate: how wide a way through,
// things: how many in the way, pace: how fast they move, open: how often a lane has no
// wall on one side. Nobody chooses it, holes only differ in it as in all else. Little is
// left open, as taking walls away makes a hole harder, but not another one.
const CUP = .13
export const TIERS = [
  { w: 1.7, cup: CUP, gate: .66, things: 1, pace: .75, open: 0 },
  { w: 1.5, cup: CUP, gate: .5, things: 1.4, pace: 1, open: .05 },
  { w: 1.35, cup: CUP, gate: .4, things: 1.9, pace: 1.25, open: .12 },
  { w: 1.22, cup: CUP, gate: .32, things: 2.3, pace: 1.5, open: .2 },
  // This one gets things of its own as well, see x in the Builder.
  { w: 1.1, cup: CUP, gate: .27, things: 2.6, pace: 1.65, open: .3 }
]
// water: what one falls into. likes: what stands around more often there.
// turns: how the way winds there, as holes all look alike if they bend alike.
// kinds: the only ones there are at a place, first the plain ones, which are at one
// or two of them, and then what is only there and nowhere else, so that each has holes of its own. g: how strongly things
// fall, sea: nothing but water around it, air: nothing at all.
const only = (...l) => Object.fromEntries(l.join(' ').split(' ').map(k => [k, 1]))
export const PLACES = {
  garden: {
    name: 'Garden', turns: { roundabout: 1.4, mound: 1.4, bend: 1, corner: .3, sweeper: .4, hairpin: .4, funnel: 0 }, about: 'Meadows, hedges, ponds and mills', likes: { mill: 2.4, sand: 1, post: 1.4, hump: 1.4, pit: 1.4, walk: 1.8, plaza: 1.6, stones: 1.4 },
    kinds: only('biarritz butterfly meadow orchard crown leaf pond lane pen swirl dogleg swerves furrows bank gates kidneys redan ridge creek snail needle', 'rainbow mill moles parade split hurdle seesaw uturn stones overpass')
  },
  canyon: {
    name: 'Canyon', turns: { fall: 1.5, wash: 1.5, hairpin: 1.6, fold: 1.4, bend: .5, corner: .2, esses: .4, funnel: 0, plaza: .8 }, about: 'Cliffs, dunes, rope bridges and big jumps', likes: { sand: 3.2, slope: 2, block: 1.6, swing: 1.4, walk: 1.4, wind: 1.6, helix: 1.4, fold: 1.4 },
    kinds: only('rim barchan riverbed quarry boot pass coaster saddle dunes valley plinko crevice wave snake terrace ridge middle slant swerves pillar alps hat plateau', 'cart loop fossil railway cascade switchback rail leap ropes')
  },
  winter: {
    name: 'Winter', turns: { drift: 1.6, chute: 1.1, sweeper: 1.8, esses: 1.6, bend: .5, corner: .1, funnel: 0, plaza: .6 }, about: 'Ice rinks, ski runs and drifting floes', likes: { ice: 3.6, slope: 1.3, hump: 1.5, slide: 1.3, wind: 1.6, walk: 1.4, chute: 1.8 },
    kinds: only('bumpers coaster slalom biarritz snowman fir moguls bob plough tracks boxes eight mitten snake forts valley plinko rink alps halfpipe snowbank spine', 'helix igloo goalie yeti cliff jump floes stairway')
  },
  volcano: {
    name: 'Volcano', turns: { jag: 1.5, cracks: 1.5, funnel: 0, bend: .15, esses: .1, corner: .4, hairpin: .6, sweeper: .3, plaza: .8 }, about: 'Lava, machines, and ground that sinks', likes: { boost: 3, spin: 1.6, kick: 2, pit: 2, swing: 1.6, pop: 1.8, belt: 1.6, sinkers: 1.8, shuttle: 1.5 },
    kinds: only('flame fault bowl pocket horseshoe cape middle ash banana lightning stepup shelf camber cheese alley slash zigzag crossing fortress reef needle', 'pools gauntlet pistons dragon crater ring belts carousel flows vents sinkers gears')
  },
  harbor: {
    name: 'Harbor', turns: { dock: 1.5, mast: 1.5, corner: 1.2, bend: .1, esses: .05, hairpin: .1, sweeper: .1, funnel: .45, fold: .5, plaza: .7 }, about: 'Rocking ships, cannons, ferries and piers', sea: true, likes: { slide: 1.8, swing: 2, lift: 1.4, wind: 1.6, block: 1.6, shuttle: 2.4, stones: 1.4, deckway: 2.4 },
    kinds: only('funnel swell lane camber pond fish berth helm bottle bank anchor offwall step alley breakwater gates zigzag slant log spine islands crossing tightrope', 'beacon pipes octopus whale cannon deck raft bridge barrels pier')
  },
  fort: {
    name: 'Castle', turns: { yard: 1.5, bastion: 1.5, corner: 1.6, bend: .1, esses: .05, hairpin: .1, sweeper: .1, funnel: 0, fold: .7, plaza: .7 }, about: 'Halls, trapdoors, towers and a moat', likes: { gate: 1.8, block: 1.6, swing: 1.8, lift: 2, ram: 2, post: 1.4, elevator: 2.2, court: 2 },
    kinds: only('boxes key dogleg stair pocket towers redan offwall terrace keep halls rooftops plateau cheese summit cloister mirrors kidneys maze fortress', 'chess joust banquet tunnel tower pendulums draw rooms lift doors gatehouse trapdoors moat')
  },
  orbit: {
    name: 'Space', turns: { comb: 1.5, pull: 1.5, plaza: 1.2, bend: .4, esses: .3, corner: .2, hairpin: .3, sweeper: .6, funnel: 0 }, about: 'Little gravity, black holes and portals', air: true, g: 4.6, likes: { spin: 1.6, boost: 2, kick: 1.8, ice: 1, portal: .9, springway: 2, wellway: 2.4 },
    kinds: only('bowl horseshoe crescent bullseye crown flyby around satellite bumpers dish saddle dipper spiral step lightning corkscrew moguls islands reef tightrope', 'orrery saturn pinball saucer wells slingshot portals springs airlock moons')
  }
}
export const SPOTS = Object.keys(PLACES)
// How long a hole is: so many sections come before its own idea.
export const LONGS = [
  { name: 'Short', about: 'One idea for each hole', parts: 0 },
  { name: 'Medium', about: 'A turn, a slope or a trap on the way', parts: 2 },
  { name: 'Long', about: 'Several turns, slopes and traps in a row', parts: 4 },
  { name: 'Huge', about: 'A journey, with par up to 9', parts: 7 }
]

// What is hard about a hole. Only one of these is that there is little room, as a
// narrow lane is a slow one, and one of those now and then is enough.
// w: how wide at least, things, open, pace: against what the roughness asks for,
// likes: what there is more of.
export const STYLES = {
  plain: { often: 2.2, upto: 1 },
  narrow: { often: .8 },
  broad: { often: 1.6, w: 1.55, things: 1.5, open: .4 },
  hilly: { often: 1.6, w: 1.4, things: .8, open: .5, likes: { hump: 4, slope: 4, waves: 3, gutter: 3, slant: 2.5, climb: 2, descent: 2, valley: 3, dunesway: 3 } },
  machines: { often: 1.6, from: 1, w: 1.35, things: 1.5, open: .15, pace: 1.1, likes: { slide: 3, spin: 3, swing: 3, pop: 3, walk: 3, lift: 3, ram: 3, mill: 2, rams: 3, barrier: 3, press: 3, shuttle: 3, elevator: 2, sinkers: 2 } },
  holes: { often: 1.4, from: 1, w: 1.5, things: 1.2, open: .3, likes: { pit: 6, holes: 5, island: 4, stones: 2, court: 2 } },
  edges: { often: 1.3, from: 1, w: 1.3, things: .7, open: 1.6, likes: { wind: 4, slope: 3, ledge: 2, jump: 2, gale: 2 } },
  quick: { often: 1.4, w: 1.45, things: .6, open: .7, likes: { boost: 5, ice: 4, descent: 4, jump: 3, sweeper: 5, belt: 2, chute: 3, springway: 2, esses: 2 } }
}

const GUARDED = new Set('horseshoe redan biarritz pinball rink loop deck crown summit crater bank offwall bumpers chess bullseye snail banana beacon saddle pocket quarry parade middle alps dish keep breakwater slash snowbank furrows around crescent cape shelf berth swell cloister halls leaf riverbed snowman mitten boot plough spiral anchor pass tracks flame stair butterfly satellite wave forts fault helm towers swirl eight flyby barchan ash dipper key fish fir pillar stepup rooftops pen log corkscrew crevice slingshot rooms maze mirrors whale moles railway goalie dragon saucer banquet fossil octopus saturn pools rainbow yeti joust hat'.split(' '))
// These lie in one line from the tee to the cup if they are short, whatever stands on them.
// So often there is a bend before them. Not where one needs to run up for a jump.
const BENT = new Set('chess orrery seesaw deck beacon parade bowl vents pendulums gears split leaf fish mill snowman saddle bottle fir funnel riverbed cliff pocket rink plinko tracks tunnel bumpers pistons slalom meadow crown dish biarritz dipper helm berth horseshoe dunes trapdoors vents flows middle pillar log pipes spine hurdle cheese crossing reef springs doors gates belts bridge carousel slant raft pen'.split(' '))
const WALLED = new Set(['spiral', 'plough', 'dish', 'crescent', 'mitten', 'anchor', 'flame', 'butterfly', 'satellite'])

class Builder {
  constructor(place, level, rnd) {
    this.hole = new Hole(); this.level = level; this.d = Math.min(3, TIERS.indexOf(level)); this.x = Math.max(0, TIERS.indexOf(level) - 3); this.place = place; this.rnd = rnd
    this.m = rnd() < .5 ? 1 : -1
    const at = TIERS.indexOf(level), l = {}
    for (const [k, o] of Object.entries(STYLES)) if (at >= (o.from || 0) && at <= (o.upto ?? 9)) l[k] = o.often
    const k = this.style = this.hole.style = this.weigh(l), o = STYLES[k]; this.taste = o.likes || {}; this.g = PLACES[place].g || 9.81
    this.level = level = { ...level, w: Math.max(level.w, (o.w || 0) * (1 - this.x * .05)), things: level.things * (o.things || 1), open: Math.min(.95, level.open * (o.open || 1)), pace: level.pace * (o.pace || 1) }
    this.w = level.w; this.at = { x: 0, z: 0, a: 0, y: 0 }; this.last = null; this.turned = 0; this.plain = false
  }
  r(a, b) { return a + (b - a) * this.rnd() }
  maybe(p) { return this.rnd() < p }
  pick(l) { return l[this.rnd() * l.length | 0] }
  weigh(o) { const l = Object.entries(o); let v = this.rnd() * l.reduce((s, e) => s + e[1], 0); for (const [k, n] of l) if ((v -= n) < 0) return k; return l[0][0] }

  add(o) {
    const p = new Patch(o)
    Object.assign(p, { opens: { l: [], r: [], 0: [], 1: [], o: [] }, bare: !!o.bare })
    this.hole.patches.push(p)
    return p
  }
  // Leaves the joint between the last piece and this one open.
  join(p) {
    const q = this.last
    if (!q) return
    const w = Math.min(q.kind === 'disc' ? this.wide : q.w, p.w)
    if (q.kind !== 'disc') q.opens[1].push([-w / 2, w / 2])
    p.opens[0].push([-w / 2, w / 2])
  }
  // to: the height at its end, how: 'k' for a ramp to jump from.
  line(L, o = {}) {
    // The way up to an idea is for the tee. With sections before it, it is only empty.
    if (this.brief) { this.brief = false; L = Math.min(L, .5) }
    const { x, z, a, y } = this.at, to = o.to ?? o.keys?.at(-1)[1] ?? y
    // The roughest lanes lean to a side.
    if (this.x && L > 1.2 && to === y && !o.flat && !o.keys && !o.bank && !o.bare && !o.thin && this.maybe(.2 + this.x * .15)) o = { ...o, bank: this.r(.07, .1 + this.x * .03) * (this.maybe(.5) ? 1 : -1) }
    const p = this.add({ kind: 'line', x, z, a, L, w: o.w ?? this.w, keys: o.keys || [[0, y], [L, to, o.how]], thin: o.thin, bare: o.bare, bank: (o.bank || 0) * this.m })
    this.join(p)
    const e = p.world(L, 0)
    this.at = { x: e[0], z: e[1], a, y: to }
    return this.last = p
  }
  arc(R, deg, o = {}) {
    const { x, z, a, y } = this.at, q = Math.sign(deg) * this.m, L = R * Math.abs(deg) * RAD, to = o.to ?? o.keys?.at(-1)[1] ?? y
    const p = this.add({ kind: 'arc', x, z, a, q, R, L, w: o.w ?? this.w, keys: o.keys || [[0, y], ...(to !== y ? [[L - .3, to]] : []), [L, to]], thin: o.thin, bare: o.bare, bank: (o.bank || 0) * -q })
    this.join(p)
    const e = p.world(L, 0)
    this.at = { x: e[0], z: e[1], a: a + q * L / R, y: to }
    return this.last = p
  }
  // Mostly a wide bend instead of a straight lane, as long as that. For what can
  // be on both.
  run(L, o = {}) {
    const R = Math.max(this.r(1.7, 2.9), (o.w ?? this.w) / 2 + .7), deg = L / R / RAD
    if (this.plain || deg > 115 || this.maybe(.22)) return this.line(L, o)
    return this.arc(R, this.side(deg) * deg, o)
  }
  disc(R, o = {}) {
    const { x, z, a, y } = this.at, w = o.enter ?? this.last?.w ?? 0; R = Math.max(R, w / 2 + .12); const c = Math.sqrt(R * R - w * w / 4)
    if (this.last && this.last.kind !== 'disc' && !o.apart) this.last.opens[1].push([-w / 2, w / 2])
    const p = this.add({ kind: 'disc', x: x + Math.cos(a) * c, z: z + Math.sin(a) * c, a, R, w: R * 2, keys: [[0, y], [1, y]], high: o.high })
    if (w) p.opens.o.push([Math.PI, Math.asin(w / 2 / R)])
    this.last = p
    return p
  }
  // Goes on from the rim of a disc, at an angle to the left of its heading.
  leave(p, ang, w = this.w) {
    const c = Math.sqrt(p.R ** 2 - w * w / 4), e = p.world(Math.cos(ang * this.m) * c, Math.sin(ang * this.m) * c)
    p.opens.o.push([ang * this.m, Math.asin(w / 2 / p.R)])
    this.at = { x: e[0], z: e[1], a: p.a + ang * this.m, y: p.keys[0][1] }; this.last = p; this.wide = w
  }
  // A floor of any outline. pts: corners around a middle at 0, 0, as [ahead, left].
  // doors: ways in and out, as [angle, how wide], the first one is where one comes
  // from. On harder ones some of the walls may be missing, see door() for going on.
  shape(pts, doors = [], o = {}) {
    const { x, z, a, y } = this.at, w = o.enter ?? this.last?.w ?? this.w, all = [[Math.PI, w], ...doors], ends = []
    let l = []
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .1)); for (let j = 0; j < n; j++) l.push([lerp(p[0], q[0], j / n), lerp(p[1], q[1], j / n)]) })
    if (l.reduce((v, p, i) => { const q = l[(i + 1) % l.length]; return v + p[0] * q[1] - q[0] * p[1] }, 0) < 0) l.reverse()
    // A straight piece of edge at each door, square to the way through it.
    for (const [g, wide] of all) {
      const c = Math.cos(g), n = Math.sin(g), off = l.map(([s, t]) => s * c + t * n > 0 && Math.abs(-s * n + t * c) < wide / 2 + .01), u = Math.max(...l.map(([s, t], i) => off[i] ? s * c + t * n : 0)) + .03, N = l.length, runs = off.flatMap((v, i) => { if (v || !off[(i + N - 1) % N]) return []; let k = 1; while (!off[(i + k) % N]) k++; return [[i, k]] }).sort((a, b) => b[1] - a[1])[0], rest = []
      // What is left is one piece: points of a star may stick out beside the door.
      if (runs) for (let i = 0; i < runs[1]; i++) rest.push(l[(runs[0] + i) % N])
      else rest.push(...l)
      const e = v => [u * c - v * n, u * n + v * c]; l = [...rest, e(-wide / 2), e(wide / 2)]; ends.push({ e: e(0), g, w: wide })
    }
    // Without the points that lie on a straight line.
    for (let i = 0; i < l.length;) { const p = l[(i + l.length - 1) % l.length], q = l[i], r = l[(i + 1) % l.length]; if (Math.abs((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])) < 2e-4) l.splice(i, 1); else i++ }
    // It starts at the first door, and nothing of it may lie behind that.
    const s0 = Math.min(...l.map(p => p[0])), back = ends[0].e[0] - s0, m = this.m, list = l.map(([s, t]) => [s - s0, t * m]); if (m < 0) list.reverse()
    const L = Math.max(...list.map(p => p[0])), W = Math.max(...list.map(p => Math.abs(p[1]))) * 2
    const p = this.add({ kind: 'poly', x: x - Math.cos(a) * back, z: z - Math.sin(a) * back, a, L, w: W, pts: list, keys: o.keys || [[0, y], [L, y]], bare: o.bare, thin: o.thin, high: o.high, move: o.move })
    p.opens.e = []; p.mid = -s0; p.doors = ends.map(d => ({ s: d.e[0] - s0, t: d.e[1] * m, g: d.g * m, w: d.w }))
    if (this.last && !o.apart) { if (this.last.kind !== 'disc') this.last.opens[1].push([-w / 2, w / 2]); this.hatch(p, p.doors[0], w) } else if (o.apart === 'open') this.hatch(p, p.doors[0], w)
    this.last = null
    return p
  }
  // Takes the wall away at a door of an outline, or wherever d is close to it.
  hatch(p, d, w) {
    let best = null, far = .12
    p.pts.forEach((q, i) => { const r = p.pts[(i + 1) % p.pts.length], e = r[0] - q[0], f = r[1] - q[1], l = Math.hypot(e, f), u = clamp(((d.s - q[0]) * e + (d.t - q[1]) * f) / l, 0, l), g = Math.hypot(d.s - q[0] - e / l * u, d.t - q[1] - f / l * u); if (g < far) { far = g; best = [i, u - w / 2, u + w / 2] } })
    if (best) p.opens.e.push(best)
  }
  // Goes on from door k of an outline.
  door(p, k = 1) {
    const d = p.doors[k], [x, z] = p.world(d.s, d.t); this.hatch(p, d, d.w)
    this.at = { x, z, a: p.a + d.g, y: p.h(d.s, d.t) }; this.last = { kind: 'line', w: d.w, L: 1, opens: { 1: [] } }
  }
  // Puts n things somewhere on a piece, away from its doors, its edges, the cup
  // and each other. f(s, t). Gives how many there was room for.
  // A test of whether a spot is free. If it is, it is taken from then on.
  room(p, gap, edge) {
    const { cup, tee } = this.hole, l = [...(p.doors || []).map(d => [d.s, d.t, d.w / 2 + .25]), ...(p.busy || [])], q = {}
    // And from what stands there already.
    for (const o of this.hole.posts) { p.local(o.x, o.z, q); l.push([q.s, q.t, o.r + .16]) }
    for (const { c } of this.hole.boxes) { p.local((c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2, q); l.push([q.s, q.t, Math.hypot(c[0][0] - c[2][0], c[0][1] - c[2][1]) / 2 + .12]) }
    for (const m of this.hole.movers) if (m.kind !== 'walk') { p.local(m.x, m.z, q); l.push([q.s, q.t, m.kind === 'spin' ? m.len + .1 : .28]) }
    for (const o of [cup, tee]) if (o) { p.local(o.x, o.z, q); l.push([q.s, q.t, o === cup ? .34 : .5]) }
    return (s, t) => {
      if (!p.inside(s, t, -edge) || l.some(([a, b, r]) => Math.hypot(s - a, t - b) < Math.max(r, gap * .5) + gap * .5)) return false
      l.push([s, t, gap * .5]); (p.busy ||= []).push([s, t, gap * .5]); return true
    }
  }
  strew(p, n, gap, f, edge = .3) {
    const room = this.room(p, gap, edge); let had = 0
    for (let i = 0; i < n * 14 && had < n; i++) { const s = p.kind === 'disc' ? this.r(-p.R, p.R) : this.r(0, p.L), t = this.r(-.5, .5) * p.w; if (room(s, t)) f(s, t, had++) }
    return had
  }
  // The same, but in an order one sees at once, as if somebody had placed them: in a ring, in rows
  // where each stands before a gap of the last, as an arrow, or as a bow before the cup.
  lay(p, n, gap, f, edge = .3) {
    if (n < 3) return this.strew(p, n, gap, f, edge)
    const { cup } = this.hole, disc = p.kind === 'disc', m = disc ? 0 : p.mid ?? p.L / 2, size = Math.min(disc ? p.R : p.L / 2, p.w / 2), g = gap * 1.08, c = cup && p.local(cup.x, cup.z, {}), all = ['ring', 'rows', 'arrow', ...(c ? ['bow'] : [])], had = [...(p.busy || [])]
    // Another one if too much of it has no room there.
    while (all.length) {
      const how = all.splice(this.rnd() * all.length | 0, 1)[0], l = []
      if (how === 'ring') { const k = Math.max(size * .5, n * g / TAU), o = this.r(0, TAU); for (let i = 0; i < n; i++) l.push([m + Math.cos(o + i / n * TAU) * k, Math.sin(o + i / n * TAU) * k]) }
      else if (how === 'rows') { const e = Math.max(2, Math.round(Math.sqrt(n))); for (let i = 0, j = 0; l.length < n; i++, j++) for (let k = 0, w = e + i % 2; k < w && l.length < n; k++) l.push([m + (i - (n / (e + .5) - 1) / 2) * g, (k - (w - 1) / 2) * g * 1.15]) }
      else if (how === 'arrow') for (let i = 0; i < n; i++) { const k = Math.ceil(i / 2); l.push([m - size * .25 + k * g * .7, (i % 2 ? 1 : -1) * k * g * .8]) }
      else { const a = Math.atan2(-c.t, (disc ? -p.R : 0) - c.s), k = Math.max(.62, gap); for (let i = 0; i < n; i++) { const o = a + (i - (n - 1) / 2) * g / k; l.push([c.s + Math.cos(o) * k, c.t + Math.sin(o) * k]) } }
      const room = this.room(p, gap, edge), put = l.filter(([s, t]) => room(s, t))
      if (put.length >= Math.max(2, n * .7)) { put.forEach(([s, t], i) => f(s, t, i)); return put.length }
      p.busy = [...had]
    }
    return this.strew(p, n, gap, f, edge)
  }
  // A cup as far from where one comes from as a place allows, edge from its edge.
  far(p, edge = .45, much = 1) {
    const d = p.doors?.[0] || { s: p.kind === 'disc' ? -p.R : 0, t: 0 }, l = []
    for (let i = 0; i < 90; i++) { const s = p.kind === 'disc' ? this.r(-p.R, p.R) : this.r(0, p.L), t = this.r(-.5, .5) * p.w; if (p.inside(s, t, -edge)) l.push([Math.hypot(s - d.s, t - d.t), s, t]) }
    l.sort((a, b) => b[0] - a[0]); const o = l[Math.floor(this.rnd() ** 2 * l.length * .3 * much)] || [0, p.kind === 'disc' ? 0 : p.L / 2, 0]
    this.cup(p, o[1], o[2]); return o
  }
  // A platform that moves by itself, over nothing.
  raft(L, w, move, o = {}) { const p = this.line(L, { w, thin: true, ...o }); p.move = { w: 1, f: this.r(0, TAU), ...move }; p.box(); p.stack = !!o.stack; if (o.roll !== 0 && (move.x || move.y || move.z)) this.zone(p, 'belt', L / 2, 0, L / 2, w / 2, { box: true, a: 0, v: o.roll || .9 }); return p }
  // A hole that takes the ball to somewhere else in its own way. to: a place and a
  // height, out: which way it leaves there, v and up: how fast.
  gate(p, s, t, how, to, out, o = {}) {
    const [x, z] = p.world(s, t), y = p.h(s, t), path = o.path || (how === 'portal' ? [[x, y - .06, z], [to[0], to[1], to[2]]] : [[x, y - .06, z], [x, y - .3, z], [to[0], y - .3, to[2]], to])
    let long = 0
    for (let i = 1; i < path.length; i++) long += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2])
    const g = { x, y, z, r: o.r ?? this.level.cup + .06, path, long, out, how, rush: long / (o.time ?? .45), v: o.v ?? 1.7, up: o.up || 0, land: o.land, color: o.color || '#a46bff' }
    this.hole.pipes.push(g); return g
  }

  // Goes on from the side of a lane. side: 1 is left.
  branch(p, s, side, w = this.w) {
    this.two = true
    side *= this.m
    p.opens[side > 0 ? 'l' : 'r'].push([s - w / 2, s + w / 2])
    const e = p.world(s, side * p.w / 2)
    this.at = { x: e[0], z: e[1], a: p.way(s) + side * Math.PI / 2, y: p.h(s, side * p.w / 2) }
    this.last = null
    this.next = w
  }
  // A lane that starts where branch() left off.
  off(L, o = {}) { const p = this.line(L, { w: this.next, ...o }); p.opens[0].push([-p.w / 2, p.w / 2]); return p }
  // A corner, to the left with side 1. round: a wall that leads around it, cut: a
  // wall to bank off, box: neither. All take the same room.
  corner(side, how = 'round') {
    if (how === 'round') return this.arc(this.w / 2, side * 90)
    const w = this.w, p = this.line(w), q = side * this.m, h = w / 2
    p.opens[q > 0 ? 'l' : 'r'].push([0, w])
    // At 45 degrees a ball goes around by itself, however hard it comes. So only the
    // easy ones are like that, and the others lean more to one side or the other.
    if (how === 'cut') { const k = w * .78, e = this.d ? this.pick([[.6, 1], [1, .62], [.55, .95]]) : [1, 1]; this.bar(p, w - k * e[0], -q * h, w, -q * (h - k * e[1])) }
    const e = p.world(h, q * h)
    this.at = { x: e[0], z: e[1], a: p.a + q * Math.PI / 2, y: this.at.y }
    // What comes next starts at a side and not at the end.
    this.last = { kind: 'line', w, opens: { 1: [] } }
    return p
  }
  // ---- things on a piece. s and t as in there, t already mirrored by t()
  t(v) { return v * this.m }
  bar(p, s0, t0, s1, t1, h = WALL) {
    const a = p.world(s0, t0), b = p.world(s1, t1), y = Math.min(p.h(s0, t0), p.h(s1, t1))
    this.hole.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], y0: y - (p.thin ? .1 : 1), y1: y + h, bar: true })
  }
  block(p, s, t, ls, lt, h = WALL, look = 'block') {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => p.world(s + i * ls / 2, t + j * lt / 2)), y = p.h(s, t)
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.hole.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], y0: y - .1, y1: y + h }) }
    this.hole.boxes.push({ c, y: y - .1, h: h + .1, look })
  }
  post(p, s, t, r = .07, kick = 0) { const [x, z] = p.world(s, t), y = p.h(s, t); this.hole.posts.push({ x, z, r, y0: y - .1, y1: y + (kick ? .2 : .26), kick, e: kick ? .8 : .7 }) }
  zone(p, type, s, t, rs, rt, o = {}) { p.zones.push({ type, s, t, rs, rt, ...o }) }
  // A fan that stands beside a lane. side: of t.
  fan(p, s, side) { const [x, z] = p.world(s, side * (p.w / 2 + .3)); this.hole.deco.push({ kind: 'fan', x, z, y: p.h(s, side * p.w / 2), a: p.way(s) - side * Math.PI / 2 }) }
  mover(p, s, t, o, same = 0) {
    const [x, z] = p.world(s, t), pace = same || this.level.pace * this.r(.85, 1.15) * (this.maybe(.5) ? 1 : -1)
    this.hole.movers.push({ x, z, a: p.way(s), f: this.r(0, TAU), ...o, y: p.h(s, t) + o.y, w: o.w * pace })
  }
  // A hole in the floor with something wet in it.
  pit(p, s0, s1, t0, t1) {
    if (t0 > t1) [t0, t1] = [t1, t0]
    p.voids.push({ s0, s1, t0, t1 })
    for (const s of [s0, s1]) p.wall('end', s, t0, t1, -.012)
    for (const t of [t0, t1]) p.wall('side', t, s0, s1, -.012)
    const [x, z] = p.world((s0 + s1) / 2, (t0 + t1) / 2)
    this.hole.pools.push({ x, z, a: p.way((s0 + s1) / 2), l: s1 - s0, w: t1 - t0, y: p.profile((s0 + s1) / 2) - .13, inner: true })
  }
  // The same, but round.
  drop(p, s, t, r) {
    p.voids.push({ s, t, r, s0: s - r, s1: s + r, t0: t - r, t1: t + r })
    p.wall('round', r, 0, TAU, -.012, undefined, s, t)
    const [x, z] = p.world(s, t); this.hole.pools.push({ x, z, a: p.way(s), l: r * 2, w: r * 2, y: p.h(s, t) - .13, inner: true, round: p.kind === 'arc' ? r * 1.2 : r })
  }
  // Water under the last pieces, from one place to where one is now.
  under(from, more = .5) { const { x, z } = this.at, l = Math.hypot(x - from.x, z - from.z); this.pool((x + from.x) / 2, (z + from.z) / 2, Math.atan2(z - from.z, x - from.x), l + .1, this.w + more) }
  // Moves all there is up or down.
  shift(d) {
    const { hole } = this
    for (const p of hole.patches) for (const k of p.keys) k[1] += d
    for (const o of [...hole.segs, ...hole.posts]) { o.y0 += d; o.y1 += d }
    for (const o of [...hole.boxes, ...hole.movers, ...hole.pools, ...hole.deco]) if (o.y !== undefined) o.y += d
    for (const p of hole.pipes) { p.y += d; for (const q of p.path) q[1] += d; if (p.land) p.land[1] += d }
    for (const k of hole.tracks) { for (const p of k.pts) p[1] += d; k.box[2] += d; k.box[3] += d }
    if (hole.cup) hole.cup.y += d
    for (const o of hole.deco) if (o.foot !== undefined) o.foot += d
    for (const o of hole.hops) { o.a[1] += d; o.b[1] += d }
    if (hole.tee) hole.tee.y += d
    this.at.y += d
  }
  // To a side, but so that the whole does not wind around into itself.
  side(deg) { const q = this.turned > 75 ? -1 : this.turned < -75 ? 1 : this.maybe(.5) ? 1 : -1; this.turned += q * deg; return q }
  // Where it starts: not only at the end of a lane.
  pad() {
    const how = BENT.has(this.kind) && this.maybe(.8) ? 'bend' : this.weigh({ round: 1, shape: 1, bend: 1, high: 1.2, wide: .7 }), { w, d } = this
    if (how === 'round') { const p = this.disc(Math.max(this.r(.52, .7), w / 2 + .14)); this.tee(p, 0); this.leave(p, this.r(-1, 1) * (.2 + d * .2)) }
    else if (how === 'shape') { const p = this.shape(outline(this, Math.max(.72, w * .66), this.pick(['hex', 'egg', 'hall', 'shield'])), [[this.r(-1, 1) * (.15 + d * .2), w]]); this.tee(p, p.mid); this.door(p) }
    else if (how === 'bend') { this.tee(this.line(.9)); this.arc(this.r(.85, 1.3), this.side(70) * this.r(40, 90)) }
    else if (how === 'high') { const h = this.r(.18, .3 + d * .08); this.at.y += h; const y = this.at.y; this.tee(this.line(1.5 + h, { keys: [[0, y], [.75, y], [1.3 + h, y - h], [1.5 + h, y - h]] })) }
    else { this.tee(this.line(this.r(1, 1.3), { w: Math.min(w * this.r(1.3, 1.6), Math.max(w, 1.9)) })) }
  }
  // What comes before the idea of a longer hole: a tee, and then turns and
  // things that happen on the way, one after the other. Now and then a hole goes
  // straight on, for a change. It ends at the height 0, where all ideas start.
  // own: whether the idea needs its first lane as long as it is.
  before(n, own) {
    this.longer = n > 0
    // A short one that starts elsewhere than on its own first lane.
    if (!n) { if (!own && this.maybe(.5)) { this.pad(); this.brief = true; this.shift(-this.at.y) } return }
    this.plain = this.maybe(.1)
    if (this.maybe(.5)) this.pad(); else this.tee(this.line(this.r(1, 1.35)))
    const had = {}, any = all => {
      const k = this.weigh(Object.fromEntries(Object.entries(all).map(([k, o]) => [k, o.nasty && !this.x || n < (o.from || 0) || o.once && had[k] || o.in && !o.in.includes(this.place) || o.like_ && o.like_.includes(this.kind) || o.in && !o.home && had.own ? 0 : (o.often ?? 1) * (PLACES[this.place].turns[k] ?? 1) * (PLACES[this.place].likes[o.like] ? 1.6 : 1) * (PLACES[this.place].likes[k] || 1) * (this.taste[k] || this.taste[o.like] || 1) / (1 + 12 * (had[k] || 0))])))
      had[k] = (had[k] || 0) + 1; if (all[k].in && !all[k].home) had.own = 1; all[k].make(this)
    }
    // The last one before the idea is a turn, as the idea itself is often straight.
    for (let i = n - 1; i >= 0; i--) any(i % 2 && !this.plain || !i && !this.plain && (!this.x || n > 1) ? { ...TURNS, ...WAYS } : { ...THINGS, ...SPICE })
    this.plain = false; this.brief = !own
    this.shift(-this.at.y)
  }
  // Something that comes out of the wall at a side of t.
  ram(p, s, q, len, f) { const [x, z] = p.world(s, q * p.w / 2); this.hole.movers.push({ kind: 'ram', x, z, a: p.way(s) - q * Math.PI / 2, y: p.h(s, q * p.w / 2) + .08, r: .075, len, far: 0, w: 1.5 * this.level.pace, f }) }
  lift(p, s) { this.mover(p, s, 0, { kind: 'lift', y: .07, r: .04, len: p.w / 2 - .03, far: 0, w: 1.25 }) }
  // A turntable with a post in its middle. v: how fast, to the left.
  table(p, s, t, r, v) { this.zone(p, 'table', s, t, r, r, { v }); this.post(p, s, t, .09) }
  pool(x, z, a, l, w, y = -.12) { this.hole.pools.push({ x, z, a, l, w, y }) }
  tee(p, s = .45) { if (this.hole.tee) return; const t = 0, [x, z] = p.world(s, t); this.hole.tee = { x, z, y: p.h(s, t) + BALL, a: p.way(s) } }
  cup(p, s, t) { const [x, z] = p.world(s, t); this.hole.cup = { x, z, y: p.h(s, t), r: this.level.cup } }

  // Once the ground is shaped the cup may lie at another height.
  cupAt(p) { const { cup } = this.hole, l = p.local(cup.x, cup.z, {}); cup.y = p.h(l.s, l.t) }

  // One thing in the way on a lane, around s.
  thing(p, s, kind) {
    const { d, level } = this, W = p.w, h = W / 2, side = this.maybe(.5) ? 1 : -1, room = Math.min(s, p.L - s)
    if (kind === 'gate') { const o = level.gate, c = this.r(-1, 1) * (h - o / 2 - .12) * (d ? 1 : .5); for (const [a, b] of [[-h, c - o / 2], [c + o / 2, h]]) if (b - a > .04) this.block(p, s, (a + b) / 2, .13, b - a) }
    else if (kind === 'post') { const n = d < 2 ? 2 : 3; for (let i = 0; i < n; i++) this.post(p, s, (i + .5 - n / 2) * W / n) }
    else if (kind === 'kick') { if (d < 2) this.post(p, s, 0, .13, 1.6); else for (const q of [-1, 1]) this.post(p, s, q * W * .25, .12, 1.6) }
    else if (kind === 'sand') this.zone(p, 'sand', s, side * h * this.r(.25, .6), Math.min(room, this.r(.35, .6)), h * this.r(.55, .8))
    else if (kind === 'ice') this.zone(p, 'ice', s, 0, Math.min(room, this.r(.5, .9)), h, { box: true })
    else if (kind === 'boost') this.zone(p, 'boost', s, side * h * this.r(0, .5), .26, .2, { box: true })
    else if (kind === 'hump') p.bumps.push({ s, t: 0, rs: Math.min(room, .62), rt: 1e6, h: this.r(.12, .17 + d * .025) })
    else if (kind === 'slope') p.bumps.push({ s, t: side * h, rs: Math.min(room, .8), rt: W * .95, h: this.r(.07, .11 + d * .025) })
    else if (kind === 'block') { const l = W * this.r(.5, .58); this.block(p, s - .32, h - l / 2, .13, l); if (d && room > .5) this.block(p, s + .38, l / 2 - h, .13, l) }
    else if (kind === 'pit') { const l = W * (.4 + d * .055), a = side > 0 ? h - l - .1 : -h + .1; this.pit(p, s - Math.min(room, .38), s + Math.min(room, .38), a, a + l) }
    else if (kind === 'slide') this.mover(p, s, 0, { kind: 'slide', y: .08, r: .07, len: W * .17, far: h - W * .17 - .08, w: 1.7 })
    else if (kind === 'spin') this.mover(p, s, 0, { kind: 'spin', y: .08, r: .045, arms: this.pick([2, 2, 3]), len: h * .72, w: 1.5 })
    else if (kind === 'swing') this.mover(p, s, 0, { kind: 'swing', y: 1.05, r: .13, len: .9, far: Math.min(1, Math.asin(Math.min(.95, (h - .16) / .9))), w: 2.2 })
    else if (kind === 'mill') this.mill(p, s, 0)
    else if (kind === 'pop') { const n = W > 1.25 ? 4 : 3, f = this.r(0, TAU); for (let i = 0; i < n; i++) this.mover(p, s + (i % 2 ? .09 : -.09), (i + .5 - n / 2) * W / n, { kind: 'pop', y: 0, r: .075, len: .02, far: 0, w: 1.5, f: f + i * (n === 3 ? 2.1 : Math.PI / 2) }, 1) }
    else if (kind === 'walk') this.mover(p, s, 0, { kind: 'walk', y: .1, r: .1, len: 0, far: h - .13, flat: 0, w: 1.25 })
    else if (kind === 'lift') this.lift(p, s)
    else if (kind === 'ram') this.ram(p, s, side, W * (.5 + d * .04), this.r(0, TAU))
    else if (kind === 'belt') this.zone(p, 'belt', s, 0, .24, h, { box: true, a: side * Math.PI / 2, v: this.r(.8, 1 + d * .15) })
    else if (kind === 'wind') { this.zone(p, 'wind', s, 0, Math.min(room, .7), h, { box: true, a: side * Math.PI / 2, v: .6 + d * .1 }); this.fan(p, s, -side) }
    if (BENT.has(this.kind) && !this.longer && p.kind === 'line' && this.hole.patches.length === 1 && this.maybe(.7)) { const q = this.side(60), w = this.w; this.w = Math.min(w, 1.3); this.arc(this.r(.95, 1.3), q * this.r(40, 80)); this.w = w }
  }
  mill(p, s, t, W = p.w) {
    const o = Math.max(.34, this.level.gate * .85), l = (W - o) / 2
    for (const q of [-1, 1]) this.block(p, s, t + q * (o + l) / 2, .5, l, .32, 'none')
    this.mover(p, s - .36, t, { kind: 'mill', y: .84, r: .045, arms: 4, len: .76, w: .8 })
    const [x, z] = p.world(s, t); this.hole.deco.push({ kind: 'mill', x, z, a: p.way(s), y: p.h(s, t), w: W, o })
  }
  // Some things along a lane, one behind the other.
  dress(p, s0, s1, much = this.level.things, no = []) {
    const { likes } = PLACES[this.place], { d } = this, n = Math.min(Math.floor((s1 - s0) / (this.x ? .85 : 1.05)), Math.floor(much + this.rnd()))
    const all = { gate: 1.4, post: 1, sand: .8, hump: 1, slope: 1, block: .9, kick: .6, boost: .25, ice: .1, pit: d ? .7 : .25, slide: .7, spin: .7, swing: .5, pop: .6, walk: .6, lift: .4, ram: .6, belt: d ? .5 : .25, wind: .4, mill: this.place === 'garden' && p.w > 1.1 && s1 - s0 > 1.6 ? .4 : 0 }
    for (const k in all) all[k] *= (likes[k] || 1) * (this.taste[k] || 1)
    for (const k of no) delete all[k]
    // A narrow bend has no room for all of it.
    if (p.kind === 'arc') for (const k of ['mill', 'pit', 'boost', 'swing', 'ice', 'belt', 'wind', ...(p.R > 1.65 ? [] : ['gate', 'block', 'hump', 'slope', 'lift', 'ram'])]) delete all[k]
    // One thing, and again in another way, not one of each: a short hole keeps to its
    // one or two all along, a longer one has others on each lane.
    const moving = ['mill', 'slide', 'spin', 'swing', 'pop', 'walk', 'lift', 'ram'], idea = this.longer ? [] : this.idea ||= [], most = n > 2 || n > 1 && this.maybe(.15 + d * .12) ? 2 : 1
    for (let i = 0; i < Math.min(n, 3); i++) {
      let k = idea[i % most]
      if (!all[k]) { const rest = { ...all }; for (const o of idea) { delete rest[o]; if (moving.includes(o) && !this.x) for (const j of moving) delete rest[j] } k = this.weigh(Object.keys(rest).length ? rest : all); if (idea.length < most) idea.push(k) }
      this.thing(p, lerp(s0, s1, (i + .5) / Math.min(n, 3)), k)
    }
  }
  // Takes the wall away along a side.
  open(p, side, a, b) { p.opens[side * this.m > 0 ? 'l' : 'r'].push([a, b]) }
  // Takes walls away here and there, where a stroke that is off then costs one.
  edgy() {
    for (const p of this.hole.patches.slice(1)) {
      if (p.kind === 'poly') { this.gaps(p); continue }
      if (p.kind === 'disc' || p.thin || p.bare || p.under || p.timed || p.stack || p.L < (this.x ? .85 : 1.3) || p.opens.l.length || p.opens.r.length || !this.maybe(this.level.open)) continue
      // Of a bend the inner side, as one needs the outer one.
      const q = p.kind === 'arc' ? p.q : this.maybe(.5) ? 1 : -1, k = p.L * this.r(.1, .25)
      p.opens[q > 0 ? 'l' : 'r'].push([k, p.L - k])
      if (this.d > 2 && (p.kind === 'line' || this.x) && this.maybe(this.x ? .25 + this.x * .2 : .35)) p.opens[q > 0 ? 'r' : 'l'].push([k, p.L - k])
    }
  }
  // The same for an outline: some of its edges, but none next to a door.
  gaps(p) {
    // And where the wall itself is the idea, all of it stays.
    if (p.bare || p.move || WALLED.has(this.kind) || this.d < 1 || !this.maybe(this.level.open + .15)) return
    const n = 1 + this.d, l = p.pts.length, len_ = i => { const a = p.pts[i], b = p.pts[(i + 1) % l]; return Math.hypot(b[0] - a[0], b[1] - a[1]) }
    for (let k = 0; k < n; k++) {
      let i = this.rnd() * l | 0, left = this.r(.5, .9 + this.d * .25)
      for (; left > 0; i = (i + 1) % l) { const a = p.pts[i], b = p.pts[(i + 1) % l], q = len_(i), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (p.doors.some(d => Math.hypot(d.s - m[0], d.t - m[1]) < d.w / 2 + .3)) break; const e = Math.min(q, left); p.opens.e.push([i, 0, e]); left -= e }
    }
  }
  // The cup of the roughest holes is defended at times, with one thing there is room for.
  // Not where the idea of the hole is at the cup already.
  defend() {
    if (GUARDED.has(this.kind) || !this.maybe(.4 + this.x * .15)) return
    const { hole, x } = this, { cup } = hole, l = {}
    const p = hole.patches.findLast(p => { p.local(cup.x, cup.z, l); return !p.under && p.inside(l.s, l.t) && Math.abs(p.h(l.s, l.t) - cup.y) < .01 })
    if (!p) return
    p.local(cup.x, cup.z, l)
    const { s, t } = l, far = g => { const ex = g.bx - g.ax, ez = g.bz - g.az, u = clamp(((cup.x - g.ax) * ex + (cup.z - g.az) * ez) / (ex * ex + ez * ez || 1), 0, 1); return Math.hypot(cup.x - g.ax - ex * u, cup.z - g.az - ez * u) }
    const room = Math.min(p.kind === 'disc' ? p.R - Math.hypot(s, t) : Math.min(p.w / 2 - Math.abs(t), s, p.L - s), ...hole.segs.map(far), ...hole.posts.map(o => Math.hypot(o.x - cup.x, o.z - cup.z) - o.r), ...hole.movers.map(m => Math.hypot(m.x - cup.x, m.z - cup.z) - reach(m)), ...p.voids.map(v => v.r ? Math.hypot(s - v.s, t - v.t) - v.r : 9))
    const all = { crest: room > .42 ? 1 : 0, sentries: room > .5 ? 1 : 0, vault: room > .46 ? 1 : 0, mines: room > .56 && p.kind !== 'arc' ? 1.2 : 0 }
    if (!Object.values(all).some(Boolean)) return
    const k = this.weigh(all)
    // On a small hill: what does not fall in rolls away from it.
    if (k === 'crest') { const r = Math.min(room, .85); p.bumps.push({ s, t, rs: r, rt: r, h: this.r(.08, .1 + x * .03), p: .22 / r }); cup.y = p.h(s, t) }
    // Someone walks around it.
    else if (k === 'sentries') { const n = 1 + x, f = this.r(0, TAU), w = (this.maybe(.5) ? 1 : -1) * (.9 + x * .2); for (let j = 0; j < n; j++) this.mover(p, s, t, { kind: 'walk', y: .1, r: .085, len: 0, far: .36, flat: 1, w, f: f + j * TAU / n }, 1) }
    // Boards on three sides, open at the back or at a side.
    else if (k === 'vault') { const q = this.r(-.4, .4) + this.pick([0, 1, -1]) * 1.2, e = .29, c = Math.cos(q), n = Math.sin(q), at = (u, v) => [s + (u * c - v * n) * e, t + (u * n + v * c) * e]; for (const [a, b] of [[[1, -1], [-1, -1]], [[-1, -1], [-1, 1]], [[-1, 1], [1, 1]]]) this.bar(p, ...at(...a), ...at(...b)); if (x > 1) for (const v of [-1, 1]) this.bar(p, ...at(1, v), ...at(1, v * .45)) }
    // Holes around it.
    else { const n = 3 + x, f = this.r(0, TAU); for (let j = 0; j < n; j++) this.drop(p, s + Math.cos(f + j * TAU / n) * .42, t + Math.sin(f + j * TAU / n) * .42, .1) }
  }
  // The end of a hole: a round green with the cup in it.
  green(o = {}) {
    // A long one may end through the air: down into a hollow, or over a gap and up.
    if (!o.apart && !o.plain && o.s === undefined && o.t === undefined && this.last?.kind === 'line' && !this.last.move && !this.last.timed && !this.last.bare && this.longer && this.maybe(.25)) return this.maybe(.5) ? basin(this) : hopgreen(this)
    // As often as round it is of another outline, and some of those have two levels.
    if (!o.apart && !o.plain && o.s === undefined && o.t === undefined && this.last && this.last.kind !== 'disc' && this.maybe(.55)) {
      const { d } = this, y = this.at.y, h = this.maybe(.3) ? this.r(.05, .08 + d * .015) * (this.maybe(.7) ? 1 : -1) : 0, w = this.last.w, p = this.shape(outline(this, Math.max(o.R ?? this.r(1.1, 1.3), w / 2 + .3)), [], { high: o.high, keys: h ? [[0, y], [.7, y], [1.2, y + h], [9, y + h]] : undefined })
      this.far(p, .36, this.r(.35, 1)); this.cupAt(p)
      // One thing at most, as the outline is one already.
      const v = this.rnd()
      // Or a mound or a hollow beside the cup, for the last putt.
      if (!h && this.maybe(.4)) { hills(this, p, 1, .13 + d * .02); this.cupAt(p); return p }
      if (v < d * .09) this.strew(p, 1, .4, (s, t) => this.post(p, s, t, .065))
      else if (v < d * .09 + .13 && PLACES[this.place].likes.sand) this.strew(p, 1, .7, (s, t) => this.zone(p, 'sand', s, t, .26, .2))
      else if (v > 1 - d * .07) this.strew(p, 1, .5, (s, t) => this.drop(p, s, t, .1 + d * .01))
      return p
    }
    const { d } = this, R = Math.max(o.R ?? this.r(1.05, 1.3), (o.enter ?? this.last?.w ?? 0) / 2 + .24), p = this.disc(R, o), g = this.r(-1, 1) * .9, far = this.r(.05, R - .5)
    const s = o.s ?? Math.cos(g) * far, t = o.t !== undefined ? this.t(o.t) : Math.sin(g) * far
    if (!o.plain) {
      // One of these, and never all. The ground falls away from one side, but not at the cup itself.
      const how = this.rnd(), what = this.pick(d > 1 ? [0, 0, 1, 1, 2, 3] : [0, 1, 2, 3, 4, 4])
      if (!what && this.maybe(.3 + d * .2)) { const a = this.r(0, TAU), k = R * .55; p.bumps.push({ s: Math.cos(a) * k, t: Math.sin(a) * k, rs: R - k, rt: R - k, h: this.r(.04, .06 + d * .022) * (this.maybe(.7) ? 1 : -1) }) }
      const by = f => { const a = this.r(0, TAU), k = this.r(.42, .6); const u = s + Math.cos(a) * k, v = t + Math.sin(a) * k; if (Math.hypot(u, v) < R - .2) f(u, v) }
      // No wall behind the cup, or something just before it.
      if (what !== 1); else if (how < d * .2) p.opens.o.push([this.r(-.3, .3), .35 + d * .09])
      else if (how < d * .34) { const k = .3, l = [0, .12, .15, .18][d]; this.bar(p, s - k, t - l, s - k, t + l) }
      if (what === 2 && d) by((u, v) => this.post(p, u, v, .065))
      if (what === 3 && PLACES[this.place].likes.sand) by((u, v) => this.zone(p, 'sand', u, v, .26, .2))
    }
    this.cup(p, s, t)
    return p
  }
  // From here to a green straight ahead: the bold way, which direct() builds in
  // a room of length D, and a safe one around it.
  fork(D, direct, o = {}) {
    const { w, d } = this, tee = this.line(this.r(1.7, 2.3))
    this.tee(tee)
    const J = this.line(w), R = o.R ?? this.r(1.15, 1.35), c = Math.sqrt(R * R - w * w / 4), X = o.X ?? Math.max(c + w / 2 + .25, w + .5), here = { at: { ...this.at }, last: J }
    if (o.shut) J.opens[1] = []
    const how = d === 0 ? 'round' : this.pick(d > 2 ? ['cut', 'box', 'round'] : ['round', 'cut'])
    direct(here)
    // The green, where the bold way ends.
    this.at = { ...here.at, x: here.at.x + Math.cos(here.at.a) * D, z: here.at.z + Math.sin(here.at.a) * D }
    if (!this.last?.meets) this.last = null
    const g = this.green({ R, enter: o.enter ?? w, apart: true, high: o.high, s: o.s, t: o.t, plain: o.plain })
    this.branch(J, w / 2, 1)
    this.off(X - w)
    this.corner(-1, how)
    const P = D + c - w / 2, side = this.line(P)
    // It costs a stroke more by being longer, and that is mostly enough.
    if (this.maybe(.3)) this.dress(side, P * .25, P * .75, 1, ['boost', 'mill'])
    this.corner(-1, how)
    this.line(X - w / 2 - c)
    this.last.opens[1].push([-w / 2, w / 2])
    g.opens.o.push([Math.PI / 2 * this.m, Math.asin(w / 2 / R)])
    return g
  }

  done() {
    const { hole } = this
    if (this.x) this.defend()
    // A short one has its idea, and seldom needs a shortcut on top of it.
    // With a second way of its own it needs none at all.
    if (this.longer || !this.two && this.maybe(.3)) links(this)
    this.edgy()
    for (const p of hole.patches) {
      const up = p.high ?? WALL, o = p.opens
      // Splits an edge into what is open and what is not.
      const cut = (k, at, a, b, opens) => {
        const l = opens.map(([u, v]) => [Math.max(a, u), Math.min(b, v)]).filter(([u, v]) => v - u > 1e-3).sort((u, v) => u[0] - v[0])
        let from = a
        for (const [u, v] of l) { p.wall(k, at, from, u, p.bare && k === 'side' ? -.012 : up); p.wall(k, at, Math.max(from, u), v, -.012); from = Math.max(from, v) }
        p.wall(k, at, from, b, p.bare && k === 'side' ? -.012 : up)
      }
      if (p.kind === 'poly') {
        // Each edge ends where the next one begins, at a slant.
        const n = p.pts.length, dir = i => { const a = p.pts[(i + n) % n], b = p.pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l] }, slant = (i, j) => { const [a, b] = dir(i), [c, d] = dir(j); return clamp(Math.tan(Math.atan2(a * d - b * c, a * c + b * d) / 2), -1.5, 1.5) }
        p.pts.forEach((q, i) => {
          const [ds, dt, l] = dir(i), more = { ds, dt, l, ka: slant(i - 1, i), kb: slant(i, i + 1) }, gaps = o.e.filter(e => e[0] === i).map(([, a, b]) => [Math.max(0, a), Math.min(l, b)]).filter(([a, b]) => b - a > 1e-3).sort((a, b) => a[0] - b[0])
          const put = (a, b, h) => p.wall('cut', 0, a, b, h, undefined, q[0], q[1], more), full = p.bare ? -.012 : up
          let from = 0
          for (const [a, b] of gaps) { put(from, a, full); put(Math.max(from, a), b, -.012); from = Math.max(from, b) }
          put(from, l, full)
        })
      } else if (p.kind === 'disc') {
        // Around the rim, from the middle of the first opening.
        const l = o.o.map(([a, h]) => [((a % TAU) + TAU) % TAU, h]).sort((a, b) => a[0] - b[0]), z = l.length ? l[0][0] : 0
        cut('round', p.R, z, z + TAU, l.length ? [[z, z + l[0][1]], ...l.slice(1).map(([a, h]) => [a - h, a + h]), [z + TAU - l[0][1], z + TAU]] : [])
      } else {
        const h = p.w / 2
        // The inner side of a sharp bend is only a point.
        if (!(p.kind === 'arc' && p.R - h < .01 && p.q > 0)) cut('side', h, 0, p.L, o.l)
        if (!(p.kind === 'arc' && p.R - h < .01 && p.q < 0)) cut('side', -h, 0, p.L, o.r)
        cut('end', 0, -h, h, o[0]); cut('end', p.L, -h, h, o[1])
      }
      p.level = p.flat
      p.opens = null
    }
    let low = 1e9
    for (const p of hole.patches) for (let i = 0; i <= 10; i++) low = Math.min(low, p.kind === 'disc' ? p.h((i / 5 - 1) * p.R, 0) : p.h(p.L * i / 10, 0))
    hole.low = low - .3
    const px = hole.patches.flatMap(p => [p.x1, p.x2]), pz = hole.patches.flatMap(p => [p.z1, p.z2])
    hole.size = { x1: Math.min(...px), x2: Math.max(...px), z1: Math.min(...pz), z2: Math.max(...pz) }
    hole.count = undefined; hole.at()
    hole.period = Math.max(1, ...hole.movers.map(period), ...hole.patches.filter(p => p.move || p.timed).map(p => TAU / (p.move || p.timed).w), ...hole.patches.flatMap(p => p.zones.filter(z => z.pulse).map(z => TAU / z.pulse.w)))
    return hole
  }
}

// ---- other ends

// Off an edge, down into a hollow. The cup is at the bottom of it, where a soft stroke would end, but it takes some speed to get there past a post.
function basin(b) {
  const { d } = b, h = b.r(.2, .3), W = b.last.w, R = Math.max(b.r(1.1, 1.25), W / 2 + .3), g = b.r(-.5, .5); b.last.opens[1].push([-9, 9]); b.shift(h); b.at.y -= h; b.last = null
  const p = b.shape(Array.from({ length: 40 }, (_, i) => [Math.cos(i / 40 * TAU) * R, Math.sin(i / 40 * TAU) * R]), [], { enter: W, apart: 'open' }), s = p.mid + b.r(.1, .3), t = g * R * .6, r = R - Math.hypot(s - p.mid, t) - .02
  p.bumps.push({ s, t, rs: r, rt: r, h: -.07 - d * .008, p: .2 }); b.cup(p, s, t); b.cupAt(p); b.post(p, s - r * .72, t * .55, .1 + d * .015); return p
}
// A ramp, a short gap, and the green on the other side.
function hopgreen(b) {
  const { d } = b, { y } = b.at, w = Math.min(b.last.w, 1.2), up = b.r(.11, .15), gap = b.r(.3, .42) + d * .05, l = b.line(.95, { w, keys: [[0, y], [.3, y], [.95, y + up, 'k']] }); l.opens[1].push([-9, 9])
  const { x, z, a } = b.at, c = Math.cos(a), n = Math.sin(a); b.pool(x + c * gap / 2, z + n * gap / 2, a, gap + .1, w + .6); b.at = { x: x + c * gap, z: z + n * gap, a, y }; b.last = null
  b.hole.hops.push({ a: [x, y + up, z], b: [x + c * (gap + .3), y, z + n * (gap + .3)] })
  const p = b.shape(outline(b, b.r(1.15, 1.3)), [], { enter: w, apart: 'open' }); b.far(p, .36, b.r(.35, 1)); b.cupAt(p); return p
}

// ---- shortcuts

// Where the way comes back close to itself there may be a quick way across: a
// plank, one that moves, a drawbridge, or only a gap in the wall to leap through.
// All of them save a lot, and cost a stroke if they go wrong.
function links(b) {
  const { hole, d } = b, all = hole.patches, list = [], l = {}
  let way = 0
  for (const p of all) { p.from = way; way += p.kind === 'disc' ? p.R * 2 : p.L }
  const good = p => (p.kind === 'line' || p.kind === 'arc') && !p.under && !p.timed && !p.stack && !p.move && !p.link && !p.thin && !p.bare
  const spots = p => { const out = []; for (const q of [-1, 1]) { if (p.kind === 'arc' && p.q === q && p.R - p.w / 2 < .3) continue; for (let s = .32; s < p.L - .3; s += .16) { const [x, z] = p.world(s, q * p.w / 2), a = p.way(s) + q * Math.PI / 2; out.push({ p, s, q, x, z, y: p.h(s, q * p.w / 2), c: Math.cos(a), n: Math.sin(a) }) } } return out }
  const at = new Map(all.filter(good).map(p => [p, spots(p)]))
  for (const [A, la] of at) for (const [B, lb] of at) {
    if (A === B || B.from < A.from + A.L * .5) continue
    for (const u of la) for (const v of lb) {
      const dx = v.x - u.x, dz = v.z - u.z, long = Math.hypot(dx, dz), save = B.from + v.s - A.from - u.s - long
      if (long < .3 || long > 2.1 || save < 2.4 || u.c * v.c + u.n * v.n > -.96 || (dx * u.c + dz * u.n) / long < .97 || v.y - u.y > .1 + long * .08 || u.y - v.y > .75) continue
      list.push({ u, v, dx, dz, long, save, best: save / (1 + long) })
    }
  }
  list.sort((a, b) => b.best - a.best)
  const had = [], most = 1 + (hole.patches.length > 9)
  for (const { u, v, dx, dz, long, save } of list) {
    if (had.length >= most) break
    if (had.some(o => Math.hypot(o.x - u.x, o.z - u.z) < 1.5 || Math.hypot(o.x2 - v.x, o.z2 - v.z) < 1)) continue
    const w = [.62, .52, .44, .38][d], a = Math.atan2(dz, dx), near = o => [u, v].some(e => Math.hypot((o.x ?? (o.ax + o.bx) / 2) - e.x, (o.z ?? (o.az + o.bz) / 2) - e.z) < w * .5 + .25)
    // Nothing in between, and nothing right before it or behind it.
    if ([...hole.posts, ...hole.segs, ...hole.movers, ...hole.pipes, hole.cup, hole.tee].some(near) || hole.tracks.length && hole.tracks.some(k => k.pts.some(p => Math.hypot(p[0] - u.x - dx / 2, p[2] - u.z - dz / 2) < long / 2 + .4))) continue
    if ([u, v].some(e => e.p.voids.some(o => Math.abs((o.s0 + o.s1) / 2 - e.s) < (o.s1 - o.s0) / 2 + w * .6) || e.p.opens[e.q > 0 ? 'l' : 'r'].some(([f, t]) => t > e.s - w && f < e.s + w))) continue
    let free = true
    for (let i = 0; i <= 8 && free; i++) for (const o of [-.35, 0, .35]) { const x = u.x + dx * i / 8 - dz / long * o, z = u.z + dz * i / 8 + dx / long * o, y = lerp(u.y, v.y, i / 8); for (const p of all) { if (p === u.p || p === v.p) continue; p.local(x, z, l); if (p.inside(l.s, l.t, .1) && Math.abs(p.h(l.s, l.t) - y) < .6) free = false } }
    if (!free || !b.maybe(.85)) continue
    for (const e of [u, v]) e.p.opens[e.q > 0 ? 'l' : 'r'].push([e.s - w / 2, e.s + w / 2])
    const fall = u.y - v.y, how = fall > .13 && long < .8 ? 'leap' : b.pick(d < 1 || long < .6 ? ['plank', 'shut'] : ['shut', 'slide', 'slide'])
    if (how === 'leap') hole.hops.push({ a: [u.x, u.y, u.z], b: [v.x, v.y, v.z] })
    else {
      const p = b.add({ kind: 'line', x: u.x - dx / long * .03, z: u.z - dz / long * .03, a, L: long + .06, w, keys: [[0, u.y], [.05, u.y], [long + .01, v.y], [long + .06, v.y]], bare: true, thin: true })
      p.link = [all.indexOf(u.p), all.indexOf(v.p)]; p.opens[0].push([-9, 9]); p.opens[1].push([-9, 9])
      // A plank alone would be a straight way past everything: a post stands on it.
      if (how === 'plank' || how === 'shut' && Math.abs(fall) >= .02) b.post(p, p.L / 2, b.r(-.04, .04), .05)
      if (how === 'shut' && Math.abs(fall) < .02) p.timed = { w: .9 + d * .14, f: b.r(0, TAU) }
      if (how === 'slide') { const k = w * (.5 + d * .1); p.move = { x: -Math.sin(a) * k, z: Math.cos(a) * k, w: .9 + d * .15, f: b.r(0, TAU) }; p.box(); b.zone(p, 'belt', p.L / 2, 0, p.L / 2, w / 2, { box: true, a: 0, v: 1 }) }
    }
    hole.pools.push({ x: u.x + dx / 2, z: u.z + dz / 2, a, l: long + .1, w: Math.max(w + .5, 1), y: -.12 })
    hole.deco.push({ kind: 'risk', x: u.x, z: u.z, y: u.y, a, w })
    had.push({ x: u.x, z: u.z, x2: v.x, z2: v.z, how, save }); hole.links = (hole.links || 0) + 1
  }
}

// ---- what a longer hole is put together from

// often: against 1 for the others, like: what a place has to like for more of
// it, from: only on holes with at least so many parts, once: no
// more than one in a hole, as it would soon be too much of it.
const TURNS = {
  bend: { often: 1.5, make(b) {
    const deg = b.r(55, 110), q = b.side(deg)
    const p = b.arc(b.r(1.1, 1.7), q * deg, { bank: b.maybe(.6) ? .16 : 0, to: b.maybe(.5) ? b.at.y + b.r(-.35, .3) : undefined })
    if (b.maybe(.35)) b.dress(p, .5, p.L - .3, .6)
  } },
  corner: { often: 1.1, make(b) { b.corner(b.side(90), b.d ? b.pick(['cut', 'cut', 'box', 'round']) : 'cut'); b.line(b.r(.5, .9)) } },
  esses: { often: 1.2, make(b) {
    const deg = b.r(50, 80), q = b.maybe(.5) ? 1 : -1, R = b.r(1, 1.35), k = b.maybe(.5) ? .15 : 0
    b.arc(R, q * deg, { bank: k }); b.arc(R, -q * deg * b.r(1, 1.5), { bank: k, to: b.maybe(.4) ? b.at.y - b.r(.12, .25) : undefined })
  } },
  hairpin: { often: .9, from: 4, make(b) {
    const q = b.side(180); b.arc(b.w / 2 + b.r(.2, .45), q * 180, { bank: .12, to: b.at.y - b.r(0, .25) }); b.line(b.r(.6, 1.1))
  } },
  // Around once and under where one came from.
  spiral: { often: 1, from: 4, once: true, make(b) {
    const R = b.w / 2 + b.r(.55, .7), { y } = b.at, q = -b.side(90)
    b.line(R + b.w / 2 + .35, { thin: true }); b.arc(R, q * 270, { to: y - .64, bank: .1 }); b.line(R + b.w / 2 + .4)
  } },
  // Fast into a wide curve that leans in.
  sweeper: { often: .9, like: 'boost', make(b) {
    const p = b.line(.75), deg = b.r(110, 150), q = b.side(deg); b.zone(p, 'boost', .4, 0, .26, .24, { box: true })
    b.arc(b.r(1.4, 1.8), q * deg, { bank: .24, w: b.w + .1 })
  } },
  // Down a pipe, and out to a side. Only at the harbor, as one remembers it.
  funnel: { often: 1, once: true, make(b) {
    if (b.hole.pipes.length > 2) return TURNS.bend.make(b)
    const R = b.r(1.05, 1.25), p = b.disc(R), deg = b.r(40, 115), q = b.side(deg), way = p.a + q * b.m * deg * RAD, r = b.level.cup + .06
    p.bumps.push({ s: 0, t: 0, rs: R - .04, rt: R - .04, h: -b.r(.16, .22), p: .24 })
    const y = p.h(0, 0), low = y - b.r(.25, .4), x = p.x + Math.cos(way) * (R + .3), z = p.z + Math.sin(way) * (R + .3)
    b.at = { x, z, a: way, y: low }; b.last = null
    const l = b.line(b.r(1.3, 1.9)), [ox, oz] = l.world(.1, 0), path = [[p.x, y - .06, p.z], [p.x, low - .2, p.z], [(p.x + ox) / 2, low - .22, (p.z + oz) / 2], [ox, low + BALL, oz]]
    let long = 0
    for (let i = 1; i < 4; i++) long += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2])
    b.hole.pipes.push({ x: p.x, y, z: p.z, r, path, long, out: way, v: 2.3, color: '#38a0ff' }); b.hole.deco.push({ kind: 'pipe', x: ox, z: oz, y: low, a: way, r: r + .02, color: '#38a0ff' })
  } },
  // A round place to go through, with something in its middle.
  room: { often: .9, make(b) {
    const p = b.disc(b.r(1.2, 1.45)), deg = b.r(50, 100), q = b.side(deg), k = b.pick(['drop', 'kick', 'mound', 'dish', 'post', b.d ? 'spin' : 'dish'])
    if (k === 'drop') b.drop(p, 0, 0, .34 + b.d * .05)
    else if (k === 'kick') for (const o of [0, 1, 2]) b.post(p, Math.cos(o * TAU / 3) * .32, Math.sin(o * TAU / 3) * .32, .11, 1.5)
    else if (k === 'mound' || k === 'dish') p.bumps.push({ s: 0, t: 0, rs: p.R - .2, rt: p.R - .2, h: k === 'dish' ? -.14 : .13 + b.d * .03 })
    else if (k === 'post') for (let o = 0; o < 5; o++) b.post(p, Math.cos(o * TAU / 5) * .55, Math.sin(o * TAU / 5) * .55, .07)
    else b.mover(p, 0, 0, { kind: 'spin', y: .08, r: .045, arms: 2, len: .62, w: 1.3 })
    b.leave(p, q * deg * RAD); b.line(b.r(.4, .8))
  } },
  carousel: { often: .04, once: true, make(b) {
    const p = b.disc(b.r(1.3, 1.5)), deg = b.r(50, 100), q = b.side(deg)
    b.table(p, 0, 0, p.R - .28, b.pick([-1, 1]) * b.r(1.5, 1.9 + b.d * .3)); b.leave(p, q * deg * RAD); b.line(b.r(.4, .8))
  } }
}
const THINGS = {
  climb: { often: .9, make(b) {
    const { y } = b.at, L = b.r(1.9, 2.6), H = y + b.r(.22, .34 + b.d * .05)
    b.run(L, { keys: [[0, y], [.15, y], [L - .35, H], [L, H]] })
  } },
  descent: { often: 1.1, like: 'slope', make(b) {
    const { y } = b.at, L = b.r(2, 2.9), H = y - b.r(.35, .55 + b.d * .05), p = b.run(L, { keys: [[0, y], [.2, y], [L - .25, H], [L, H]] })
    if (b.d && b.maybe(.5)) b.post(p, L * .55, b.r(-.25, .25) * b.w, .07)
  } },
  waves: { like: 'hump', make(b) {
    const { y } = b.at, n = 2 + b.maybe(.5), keys = [[0, y]], step = b.r(1, 1.2)
    for (let i = 0; i < n; i++) keys.push([(i + .5) * step, y + b.r(.12, .18 + b.d * .02)], [(i + 1) * step, y])
    b.run(n * step, { keys })
  } },
  slant: { like: 'slope', make(b) {
    // It leans to a side, and on harder ones that side is open.
    const q = b.maybe(.5) ? 1 : -1, L = b.r(2, 2.7), p = b.line(L, { w: b.w + .15, bank: q * b.r(.16, .2 + b.d * .03) })
    if (b.d > 1) b.open(p, -q, L * .35, L * .65); else b.drop(p, L / 2, b.t(-q * b.w * .3), .15)
  } },
  gutter: { make(b) {
    const L = b.r(2, 2.8), W = b.w + .2, p = b.run(L, { w: W })
    for (const q of [-1, 1]) p.bumps.push({ s: L / 2, t: q * W / 2, rs: L / 2, rt: W * .46, h: b.r(.16, .22) })
  } },
  holes: { often: 1.1, like: 'pit', make(b) {
    const n = 2 + (b.d > 0) + (b.d > 2), W = b.w + .2, L = n * .62 + .5, p = b.run(L, { w: W })
    let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) b.drop(p, .55 + i * .62, q * W * b.r(.16, .25), b.r(.15, .18) + b.d * .015)
  } },
  island: { like: 'pit', make(b) {
    // A pond in the middle, and a way on both sides.
    const W = b.w + .55, L = b.r(1.8, 2.3), p = b.run(L, { w: W }); b.drop(p, L / 2, b.r(-.1, .1), W / 2 - [.55, .48, .42, .37][b.d])
  } },
  narrows: { often: .8, like: 'spin', make(b) {
    const w = [.85, .7, .6, .5][b.d], p = b.run(b.r(1.3, 2), { w })
    // Now and then a ball hangs there.
    if (b.maybe(.45)) b.mover(p, p.L / 2, 0, { kind: 'swing', y: 1.05, r: .13, len: .9, far: .72, w: 2 })
    b.line(.4)
  } },
  causeway: { often: 1.1, make(b) {
    // No walls, and water on both sides.
    const w = [.95, .8, .66, .54][b.d], o = { w, bare: true, thin: true }, from = { ...b.at }, deg = b.r(35, 70), q = b.side(deg)
    b.line(b.r(.4, .7), o); b.arc(b.r(1.2, 1.7), q * deg, o); b.line(b.r(.4, .7), o); b.under(from, 1.2); b.line(.45)
  } },
  ledge: { often: .8, make(b) {
    b.last.opens[1].push([-9, 9]); b.last = null
    b.at.y -= b.r(.2, .27); b.line(b.r(1.2, 1.7), { w: b.w * b.r(1, 1.2) })
  } },
  jump: { often: .8, like: 'kick', make(b) {
    // Down onto the other side, so that it takes speed but no luck.
    const { y } = b.at, run = b.r(1.1, 1.4), up = b.r(.1, .15), gap = b.r(.35, .42) + b.d * .06
    b.line(run, { to: y + up, how: 'k' }).opens[1].push([-9, 9])
    const { x, z, a } = b.at, ex = x + Math.cos(a) * gap, ez = z + Math.sin(a) * gap, low = y - .14
    b.pool((x + ex) / 2, (z + ez) / 2, a, gap + .1, b.w + .5)
    b.hole.hops.push({ a: [x, y + up, z], b: [ex, low, ez] })
    b.at = { x: ex, z: ez, a, y: low }; b.last = null
    b.line(b.r(1.3, 1.7), { w: b.w + .1 }).opens[0].push([-9, 9])
  } },
  // A wall along the lane, not quite in its middle: quick on one side, slow and
  // wide on the other.
  divider: { often: 1.2, make(b) {
    const W = b.w + .45, L = b.r(2.2, 2.9), p = b.run(L, { w: W }), q = b.maybe(.5) ? 1 : -1, n = 8, at = i => [.45 + (L - .9) * i / n, q * W * .1 + Math.sin(i / n * TAU) * W * .07], narrow = q * (W / 2 + W * .1) / 2
    for (let i = 0; i < n; i++) b.bar(p, ...at(i), ...at(i + 1))
    if (b.maybe(.5)) b.zone(p, 'boost', L * .45, narrow, .24, .15, { box: true }); else b.zone(p, b.place === 'winter' ? 'ice' : 'rough', L * .5, -q * W * .2, .5, W * .17)
  } },
  // A wedge that points at the ball: past it on a side, or off to one.
  vee: { often: .9, like: 'block', make(b) {
    const p = b.run(b.r(1.5, 2)), s = p.L * .4, h = p.w / 2 - Math.max(.2, b.level.gate * .8), t = b.r(-.1, .1); for (const q of [-1, 1]) b.bar(p, s, t, s + b.r(.3, .5), clamp(t + q * h, -p.w / 2, p.w / 2))
  } },
  // Up a short steep ramp: too soft, and it comes all the way back.
  step: { often: .9, make(b) {
    const { y } = b.at, l = b.r(.55, .8), H = y + b.r(.22, .28 + b.d * .05); b.line(l + .5, { keys: [[0, y], [.15, y], [.15 + l, H], [l + .5, H]] })
  } },
  // Two walls that reach past each other: off the sides, or one after the other.
  chicane: { often: 1.6, make(b) {
    const W = b.w + .25, o = [.12, .02, -.06, -.12][b.d], p = b.run(b.r(2, 2.4), { w: W }), q = b.maybe(.5) ? 1 : -1, s = p.L * .3, k = b.r(.75, .95)
    b.bar(p, s, -q * W / 2, s + b.r(-.1, .1), -q * o); b.bar(p, s + k, q * W / 2, s + k + b.r(-.1, .1), q * o)
  } },
  // It leans to one side and then to the other.
  swerve: { often: 1.5, like: 'slope', make(b) {
    const W = b.w + .3, p = b.run(b.r(2.3, 2.9), { w: W }), h = b.r(.15, .19) + b.d * .02; let q = b.maybe(.5) ? 1 : -1; for (const u of [.27, .73]) { p.bumps.push({ s: p.L * u, t: q * W / 2, rs: p.L * .27, rt: W * .98, h }); q = -q }
  } },
  // A round hill in the way. Past it on a side one is drawn off, over it takes force.
  knoll: { often: 1.2, like: 'hump', make(b) {
    const W = b.w + .35, p = b.run(b.r(1.8, 2.2), { w: W }); p.bumps.push({ s: p.L / 2, t: b.r(-.1, .1) * W, rs: .72, rt: W * .56, h: b.r(.2, .25) + b.d * .03 })
  } },
  barrier: { often: .8, like: 'walk', make(b) { const p = b.run(b.r(1.4, 1.9)); b.lift(p, p.L * .6) } },
  rams: { often: .8, like: 'swing', make(b) {
    const p = b.run(b.r(1.7, 2.2)), f = b.r(0, TAU), l = b.w * [.42, .48, .54, .58][b.d]
    b.ram(p, p.L * .35, 1, l, f); b.ram(p, p.L * .7, -1, l, f + Math.PI)
  } },
  traps: { often: 1, make(b) { const p = b.run(b.r(1.9, 2.6)); b.dress(p, .2, p.L - .15, b.level.things * .7 + .3) } },
  // Only on the roughest ones. Wind from both sides, and nothing to stop a ball.
  gale: { often: 2, nasty: true, make(b) {
    const w = .8 - b.x * .1, from = { ...b.at }, p = b.line(b.r(1.7, 2.1), { w, bare: true, thin: true }), q = b.maybe(.5) ? 1 : -1
    for (const [i, e] of [q, -q].entries()) { b.zone(p, 'wind', p.L * (.28 + i * .44), 0, p.L * .2, w / 2, { box: true, a: e * Math.PI / 2, v: .45 + b.x * .12 }); b.fan(p, p.L * (.28 + i * .44), -e) }
    b.under(from, .9); b.line(.45)
  } },
  icebridge: { often: 2, nasty: true, make(b) {
    const w = .72 - b.x * .08, from = { ...b.at }, deg = b.r(40, 70), p = b.arc(b.r(1.3, 1.7), b.side(deg) * deg, { w, bare: true, thin: true })
    b.zone(p, 'ice', p.L / 2, 0, p.L * .42, w / 2, { box: true }); b.under(from, 1.2); b.line(.45)
  } },
  press: { often: 1.6, nasty: true, make(b) {
    const p = b.line(1.9), h = p.w / 2, f = b.r(0, TAU); for (const i of [0, 1]) b.mover(p, .65 + i * .6, 0, { kind: 'slide', y: .08, r: .07, len: h * .45, far: h * .5, w: 1.3 + b.x * .2, f: f + i * 2.2 }, 1)
  } }
}

// ---- the kinds

const LOOP = .4
export const KINDS = {
  ...MORE,
  lane: { name: 'The sidestep', make(b) {
    // A lane that goes on beside itself: straight ahead there is a wall, slanted at times.
    const { d } = b, w = Math.max(.72, b.w * .85), h = w / 2, q = b.maybe(.5) ? 1 : -1, o = w * b.r(.72, .9), L = b.r(1.3, 1.55), n = 2 + (d > 1 && b.maybe(.6)), X = n * L / 2, c = b.maybe(.65) ? w * .42 : 0
    b.w = w; b.tee(b.line(1.2))
    // Both sides of it. At each step the one runs into the wall, the other opens before it.
    const low = [[-X, -h]], high = [[-X, h]]; let t = 0
    for (let i = 1; i < n; i++) {
      const to = t ? 0 : q * o, up = to > t, s = i * L - X, [near, out, e] = up ? [low, high, -1] : [high, low, 1]
      near.push([s + w * .35 - c, t + e * h], [s + w * .35, t + e * (h - c)], [s + w * .35, to + e * h]); out.push([s - w * .55, t - e * h], [s - w * .55, to - e * h]); t = to
    }
    low.push([X, t - h]); high.push([X, t + h])
    const p = b.shape([...low, ...high.reverse()].filter(([s, t], i, l) => !i || Math.hypot(s - l[i - 1][0], t - l[i - 1][1]) > 1e-6))
    b.cup(p, p.mid + X - b.r(.4, .6), b.t(t + b.r(-.12, .12) * w))
    if (b.maybe(.25 + d * .2)) b.strew(p, 1, .5, (s, t) => b.post(p, s, t, .07), .2)
  } },
  dogleg: { name: 'The corner', make(b) {
    const a = b.line(b.r(2.4, 3.2)); b.tee(a); b.dress(a, 1.1, a.L - .2, b.level.things * .5)
    b.corner(1, b.d ? b.pick(['cut', 'cut', 'round']) : 'cut')
    const p = b.line(b.r(1.4, 2.2)); b.dress(p, .3, p.L - .2, b.level.things * .6)
    if (b.d > 1 && b.maybe(.6)) { b.corner(b.pick([-1, 1]), 'cut'); b.line(b.r(.5, 1.1)) }
    b.green()
  } },
  snake: { name: 'The snake', make(b) {
    b.tee(b.line(b.r(1.3, 1.9)))
    let q = 1
    const n = 2 + (b.d > 1) + (b.d > 0 && b.maybe(.4))
    for (let i = 0; i < n; i++) {
      const p = b.arc(b.r(1.15, 1.6), q * b.r(55, 88), { bank: b.maybe(.5) ? .16 : 0, to: b.maybe(.4) ? b.r(0, .3) : undefined }); if (b.d && b.maybe(.4)) b.dress(p, .5, p.L - .3, 1)
      if (i < n - 1) { const l = b.line(b.r(.8, 1.5)); if (b.maybe(.3 + b.d * .08)) b.dress(l, .2, l.L - .1, 1) }
      q = -q
    }
    b.green()
  } },
  tunnel: { name: 'Over or under', make(b) {
    b.tee(b.line(b.r(1.8, 2.4)))
    const H = b.r(.5, .62), L = b.r(3.4, 4.2), { x, z, a } = b.at, o = [.46, .4, .34, .29][b.d], t = b.r(-.5, .5) * (b.w - o) * .7
    const p = b.line(L, { keys: [[0, 0], [L * .42, H], [L * .58, H], [L, 0]] })
    // As far as the ground is lower than the roof there is only a slot.
    let m = 0
    while (p.profile(m) < .36) m += .01
    let e = L
    while (p.profile(e) < .36) e -= .01
    p.voids.push({ s0: -1, s1: m, t0: t - o / 2, t1: t + o / 2 }, { s0: e, s1: L + 1, t0: t - o / 2, t1: t + o / 2 })
    for (const q of [-1, 1]) { p.wall('side', t + q * o / 2, 0, m, -.012); p.wall('side', t + q * o / 2, e, L, -.012) }
    // The face over the mouth.
    p.wall('end', m, t - o / 2, t + o / 2, .1, .12); p.wall('end', e, t - o / 2, t + o / 2, .1, .12)
    const u = b.add({ kind: 'line', x: x - Math.sin(a) * t, z: z + Math.cos(a) * t, a, L, w: o, keys: [[0, 0], [L, 0]], under: true })
    u.opens[0].push([-1, 1]); u.opens[1].push([-1, 1]); u.opens.l.push([0, m], [e, L]); u.opens.r.push([0, m], [e, L])
    b.hole.deco.push({ kind: 'mouth', p, s: m, t, w: o, q: -1 }, { kind: 'mouth', p, s: e, t, w: o, q: 1 })
    b.line(.3)
    // Not in line with the tunnel: who takes it still has to putt.
    b.green({ t: (t > 0 ? -1 : 1) * b.m * b.r(.42, .6), s: b.r(0, .35) })
  } },
  leap: { name: 'The leap', make(b) {
    const run = 1.35, gap = b.r(.8, 1.05 + b.d * .13), H = b.r(.24, .32), D = run + gap
    b.fork(D, ({ at }) => {
      const p = b.line(run, { to: H, how: 'k' }); p.opens[1].push([-9, 9]); b.last = null
      const m = run + gap / 2
      b.pool(at.x + Math.cos(at.a) * m, at.z + Math.sin(at.a) * m, at.a, gap + .1, b.w + .5)
    }, { high: .42, R: b.r(1.3, 1.45), s: b.r(-.1, .5) })
  } },
  bridge: { name: 'The plank', make(b) {
    const D = b.r(1.9, 2.5 + b.d * .2), w = [.62, .5, .42, .36][b.d]
    b.fork(D, ({ at }) => {
      const keep = b.w
      b.line(D, { w, bare: true, thin: true, keys: [[0, 0], [D / 2, b.r(.03, .12)], [D, 0]] }).opens[1].push([-9, 9]); b.last = { meets: true, kind: 'line', w, opens: { 1: [] } }; b.w = keep
      b.pool(at.x + Math.cos(at.a) * D / 2, at.z + Math.sin(at.a) * D / 2, at.a, D + .1, b.w + .4)
    }, { enter: w })
  } },
  alley: { name: 'The alley', make(b) {
    // Narrow, with something that goes to and fro in it, and a bend right behind: the right moment, and the right speed.
    const { d } = b, D = b.r(1.8, 2.3), w = [.8, .68, .6, .52][d], n = 1 + (d > 1), bar = b.maybe(.5), keep = b.w, q = b.side(90); b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(D, { w }); for (let i = 0; i < n; i++) { const s = D * (i + 1) / (n + 1); if (bar) b.mover(p, s, 0, { kind: 'slide', y: .08, r: .07, len: w * .24, far: w * .62, w: 1.9 }); else b.mover(p, s, 0, { kind: 'swing', y: 1.05, r: .13, len: .9, far: .72, w: 2.1 }) }
    b.w = Math.min(keep, w + .25); b.arc(b.r(.9, 1.2), q * b.r(60, 95)); b.w = keep; b.green({ R: b.r(1.05, 1.25) })
  } },
  ridge: { name: 'The hill', make(b) {
    // Over a hill through a gap that is not in the middle, and then around a bend: so at a slant, and off a wall.
    const { d } = b, D = b.r(2.2, 2.6), H = b.r(.34, .42 + d * .05), q = b.side(60), o = [.5, .42, .36, .32][d], W = b.w + .15, h = W / 2, c = -q * b.m * (h - o / 2 - b.r(.06, .16)); b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(D, { w: W, keys: [[0, 0], [D * .42, H], [D * .58, H], [D - .25, 0], [D, 0]] }); for (const [u, v] of [[-h, c - o / 2], [c + o / 2, h]]) if (v - u > .05) b.block(p, D / 2, (u + v) / 2, .13, v - u)
    b.arc(b.r(1.05, 1.3), q * b.r(45, 75)); b.green({ R: b.r(1.05, 1.25) })
  } },
  mill: { name: 'The mill', make(b) {
    const w = b.w, wide = w + .75
    b.tee(b.line(b.r(1.7, 2.3)))
    const p = b.line(2.3, { w: wide }), t = b.t(-.36), W = wide - .78
    b.mill(p, 1.25, t, W)
    // Beside the mill there is room, but it is no straight way to the cup.
    b.zone(p, b.place === 'winter' ? 'ice' : 'sand', 1.25, b.t(wide / 2 - .2), .5, .24)
    const q = b.line(b.r(.7, 1.2)); b.dress(q, .1, q.L, b.d * .5, ['mill', 'swing'])
    b.green({ t: -.25 })
  } },
  uturn: { name: 'There and back', make(b) {
    const gd = b.r(.5, .75), Ra = b.w / 2 + gd / 2, L = b.r(3, 3.8 + b.d * .3), a = b.line(L); b.tee(a, .5); b.dress(a, 1.5, L - .2, Math.max(1, b.level.things * .5), ['pit', 'mill'])
    if (b.maybe(.6)) b.zone(a, 'boost', L - .45, 0, .28, .26, { box: true })
    b.arc(Ra, 180, { bank: .2 })
    const p = b.line(L + .35); b.dress(p, .4, L - 1.6, Math.max(1, b.level.things * .6), ['mill', 'boost'])
    b.green({ R: b.r(1.05, 1.2) })
    const w = b.level.gate * .95, s = .5 + b.r(.1, .25)
    b.branch(a, s, 1, w)
    const k = b.off(gd)
    k.opens[1].push([-w, w]); p.opens[b.m > 0 ? 'l' : 'r'].push([L - s - w / 2, L - s + w / 2])
    if (b.d) k.bumps.push({ s: gd / 2, t: 0, rs: gd / 2, rt: 1e6, h: .05 + b.d * .025 })
  } },
  overpass: { name: 'The overpass', make(b) {
    const Ra = b.r(1.4, 1.6), A = Ra + b.w / 2 + b.r(1, 1.5), H = b.r(.62, .72)
    const low = b.line(A); b.tee(low); b.thing(low, 1.35, b.pick(['post', 'gate', 'hump']))
    b.arc(Ra, 270, { to: H, bank: .1 })
    const p = b.line(Ra + b.w / 2 + .5, { thin: true, bare: b.d > 1 })
    if (b.d > 0) b.thing(p, p.L - .5, b.pick(b.d > 1 ? ['post', 'spin', 'gate'] : ['post', 'gate']))
    const l = b.r(1.7, 2.1), q = b.line(l, { keys: [[0, H], [l - .3, 0], [l, 0]] }); if (b.maybe(.4)) b.thing(q, l / 2, 'slope')
    b.green({ R: 1.3 })
  } },
  terrace: { name: 'The terraces', make(b) {
    // Each lies below the last, and one gets down to it on one side only, by turns left and right.
    const n = 2 + (b.d > 0), h = b.r(.2, .28), gap = [.6, .54, .48, .43][b.d]; let side = b.maybe(.5) ? 1 : -1
    b.shift(n * h)
    b.tee(b.line(b.r(1.6, 2)))
    for (let i = 0; i < n; i++, side = -side) {
      const y = b.at.y - h, q = b.last, w = b.w * b.r(1.1, 1.25), off = side * b.w * b.r(.05, .2), { x, z, a } = b.at, e = Math.min(q.w / 2, w / 2 + Math.abs(off) - .03)
      q.opens[1].push(side > 0 ? [e - q.w * gap, e] : [-e, q.w * gap - e])
      b.at = { x: x - Math.sin(a) * off, z: z + Math.cos(a) * off, a, y }; b.last = null
      const p = b.line(b.r(1.3, 1.8), { w }); b.dress(p, .75, p.L - .15, b.level.things * .35, ['mill', 'hump'])
    }
    b.green()
  } },
  pipes: { name: 'The pipes', make(b) {
    const H = b.r(.8, 1), { d } = b
    b.shift(H)
    const l = b.line(b.r(1.7, 2.2)); b.tee(l); if (d > 1) b.dress(l, 1, l.L - .1, .5, ['mill', 'pit', 'boost'])
    const R = 1.3, p = b.disc(R), a = b.at.a
    // Before the good pipe: a mound or posts, and more of them when it is hard.
    const s = .55
    if (d) p.bumps.push({ s: s - .1, t: 0, rs: .6, rt: .6, h: .05 + d * .03, p: .35 })
    if (d > 0) for (const q of [-1, 1]) b.post(p, s - .42, q * [0, .24, .2, .17][d], .06)
    const lower = R + b.r(1.5, 1.9), W = 2.3, start = p.world(R + .25, 0)
    b.at = { x: start[0], z: start[1], a, y: 0 }; b.last = null
    const g = b.line(b.r(2.5, 3), { w: W }), t = b.t(b.r(-.1, .5)), cs = b.r(1.25, 1.6)
    b.cup(g, cs, t)
    const pipe = (ps, pt, r, gt, v, color) => {
      const [x, z] = p.world(ps, pt), y = p.h(ps, pt), [ox, oz] = g.world(.1, gt), path = [[x, y - .06, z], [x, .2, z], [(x + ox) / 2, .1, (z + oz) / 2], [ox, BALL, oz]]
      let long = 0
      for (let i = 1; i < 4; i++) long += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2])
      b.hole.pipes.push({ x, y, z, r, path, long, out: a, v, color }); b.hole.deco.push({ kind: 'pipe', x: ox, z: oz, y: 0, a, r: r + .02, color })
    }
    pipe(s, 0, b.level.cup * .95, t, 1.95, '#ea3a34')
    const o = b.t(1)
    pipe(.35, o * .72, .19, clamp(t + o * .75, .25 - W / 2, W / 2 - .25), 2.4, '#38a0ff'); pipe(.35, -o * .72, .19, clamp(t - o * .85, .25 - W / 2, W / 2 - .25), 2.4, '#38a0ff')
    if (d) { b.zone(g, 'sand', cs + .1, t - o * .85, .5, .3); if (d > 1) b.post(g, cs - .35, t + o * .28, .06) }
  } },
  plinko: { name: 'The slope', make(b) {
    const { d } = b, H = b.r(.55, .8), L = b.r(3, 3.6), W = b.w + .7
    b.shift(H)
    b.tee(b.line(1.2))
    const p = b.line(L, { w: W, keys: [[0, H], [L - .4, 0], [L, 0]] }), n = 3 + (d > 1)
    for (let i = 0; i < n; i++) { const s = .55 + (L - 1.1) * i / (n - 1), k = 3 + i % 2; for (let j = 0; j < k; j++) b.post(p, s, (j + .5 - k / 2) * W / k * .98, .06, b.maybe(.35) ? 1 : 0) }
    const g = b.line(1.9, { w: W }), t = b.r(-.3, .3) * W
    b.cup(g, b.r(.7, 1.2), t)
    if (d) for (const q of [-1, 1]) if (b.maybe(.5 + d * .1)) b.pit(g, 1.3, 1.75, q * (W / 2 - .1), q * (W / 2 - .1 - .3 - d * .06))
  } },
  bowl: { name: 'The bowl', make(b) {
    const { d } = b, R = b.r(1.6, 1.85)
    b.shift(.35)
    const l = b.line(b.r(2.2, 2.9)); b.tee(l); b.dress(l, 1, l.L - .2, b.level.things * .5, ['mill'])
    const p = b.disc(R), g = b.r(0, TAU), k = d ? b.r(.2, .5) : .34
    p.bumps.push({ s: 0, t: 0, rs: R - .05, rt: R - .05, h: -b.r(.2, .3), p: .45 })
    b.cup(p, Math.cos(g) * k, Math.sin(g) * k)
    if (d > 1) b.mover(p, 0, 0, { kind: 'spin', y: .08, r: .045, arms: 2, len: .62, w: 1.2 }); else if (d) b.post(p, 0, 0, .09)
  } },
  split: { name: 'Two ways', make(b) {
    const { d } = b, W = b.w + .5, h = W / 2
    b.tee(b.line(b.r(1.5, 2)))
    const p = b.line(b.r(3.1, 3.8), { w: W }), l = p.L - 1.2, q = b.t(1), c = q * .12
    b.block(p, .6 + l / 2, c, l, .14, .2)
    // The quick side ends at the cup, and has a hole in it.
    const mid = (h + c * q) / 2 + .04
    const pw = [.18, .26, .32, .36][d]; b.pit(p, 1.5, 1.5 + l * .4, q * (h - .06), q * (h - .06 - pw))
    // The other one only takes longer.
    if (b.maybe(.5)) b.zone(p, 'rough', .7 + l * .35, -q * (h - c * q) / 2, .55, .4); else for (const [u, v] of [[.3, .22], [.75, h * .5]]) b.block(p, .6 + l * u, -q * (h - v), .13, .4)
    b.green({ t: .32, s: b.r(0, .4) })
  } },
  spine: { name: 'The spine', make(b) {
    b.tee(b.line(b.r(1.3, 1.7)))
    const { d } = b, W = b.w + .2, p = b.line(b.r(3, 3.7), { w: W }), o = [.6, .48, .4, .34][d], L = p.L
    p.bumps.push({ s: L / 2, t: 0, rs: 1e6, rt: W * .5, h: 0 })
    p.bumps[0].h = b.r(.07, .1 + d * .015)
    // As the ridge has to end where the lane does, it fades in and out.
    p.bumps[0].rs = L / 2; p.bumps[0].p = .12
    for (const q of [-1, 1]) b.block(p, L * .6, q * (o / 2 + W / 2) / 2, .13, W / 2 - o / 2)
    if (d > 1) b.post(p, L * .3, b.r(-.1, .1), .06)
    b.line(.4)
    b.green()
  } },
  crown: { name: 'The crown', make(b) {
    const { d } = b, R = b.r(1.45, 1.65), l = b.line(b.r(2.2, 3)); b.tee(l); b.dress(l, 1, l.L - .2, b.level.things * .6, ['mill'])
    const p = b.disc(R), h = [.1, .15, .2, .25][d], r = R - .3
    p.bumps.push({ s: 0, t: 0, rs: r, rt: r, h, p: .38 - d * .04 })
    b.cup(p, b.r(-.1, .15), b.r(-.15, .15))
    if (d > 1) for (const q of [-1, 1]) b.zone(p, PLACES[b.place].likes.sand ? 'sand' : 'rough', -.1, q * (R - .25), .5, .22)
  } },
  loop: { name: 'The loop', make(b) {
    // Two lanes with a long board between them: the loop fills one of them, and a guide
    // leads into its mouth. The other one is slower. Nothing stands in the loop itself.
    const { d } = b, W = b.w + .45, h = W / 2, q = b.t(1)
    b.tee(b.line(b.r(1.7, 2.2)))
    const p = b.line(2.9, { w: W }), s0 = 1.35, width = [.15, .13, .115, .1][d], o = width * 2, shift = q * (width * 2.45 + .03), t0 = q * (h - .04 - width) - shift, side = t0 - q * (width + .05), front = s0 - LOOP - .07
    b.bar(p, front - .2, side, s0 + LOOP + .2, side)
    b.bar(p, front - .28, q * (h - .01), front, t0 + q * (width + .03)); b.bar(p, front, t0 + q * (width + .03), s0 - .04, t0 + q * (width + .03))
    const pts = [], ups = [], n = 72, f = p.way(0), y = p.h(s0, t0)
    for (let i = 0; i <= n; i++) { const g = i / n * TAU, [x, z] = p.world(s0 + Math.sin(g) * LOOP, t0 + shift * i / n); pts.push([x, y + BALL + LOOP * (1 - Math.cos(g)), z]); ups.push([-Math.sin(g) * Math.cos(f), Math.cos(g), -Math.sin(g) * Math.sin(f)]) }
    b.hole.tracks.push(track(pts, ups, { loop: LOOP, w: width }))
    const r = Math.abs(side + q * h), l = Math.min(r * .55, r - b.level.gate - .04)
    b.bar(p, .95, -q * h, .95, -q * (h - l)); b.bar(p, 1.75, side, 1.75, side - q * l)
    b.green({ plain: true, t: b.m * Math.max(-.6, Math.min(.6, t0 + shift)), s: b.r(.1, .4) })
  } },
  rail: { name: 'The rail', make(b) {
    const { d } = b, run = .7, width = [.15, .13, .115, .1][d], D = b.r(2.5, 3.1), w = [.6, .56, .52, .5][d], H = [.24, .34, .46, .58][d]
    b.fork(D, ({ at }) => {
      const p = b.line(run, { w }); p.opens[1].push([-9, 9]); b.last = null
      // Two boards lead onto it.
      for (const q of [-1, 1]) { b.bar(p, .12, q * w / 2, run - .1, q * width); b.bar(p, run - .1, q * width, run, q * width) }
      const long = D - run + .12, q = b.t(b.r(-.35, .35)), pts = [], ups = [], n = 60, c = Math.cos(at.a), s = Math.sin(at.a)
      for (let i = 0; i <= n; i++) { const u = i / n, l = u * long - .02, y = H * Math.sin(u * Math.PI) ** 2, t = q * Math.sin(u * TAU) * u; pts.push([at.x + c * (run + l) - s * t, BALL + y, at.z + s * (run + l) + c * t]); ups.push([0, 1, 0]) }
      b.hole.tracks.push(track(pts, ups, { rail: true, w: width }))
      const m = run + (D - run) / 2; b.pool(at.x + c * m, at.z + s * m, at.a, D - run + .1, b.w + .4)
    }, { enter: w })
  } },
  draw: { name: 'The drawbridge', make(b) {
    const D = b.r(2, 2.4), run = .35, w = b.w * [.85, .75, .65, .55][b.d]
    b.fork(D, ({ at }) => {
      b.line(run, { w })
      const p = b.line(D - run, { w, bare: true, thin: true }); p.timed = { w: .95 + b.d * .16, f: b.r(0, TAU) }; p.opens[1].push([-9, 9])
      b.last = { meets: true, kind: 'line', w, opens: { 1: [] } }
      const m = run + (D - run) / 2; b.pool(at.x + Math.cos(at.a) * m, at.z + Math.sin(at.a) * m, at.a, D - run + .1, b.w + .4)
    }, { enter: w })
  } },
  hurdle: { name: 'The hurdle', make(b) {
    // A pad throws the ball over a wall that closes the whole lane. It lies off to a side, and behind the wall it goes around a bend.
    const { d } = b, D = b.r(2.2, 2.5), hop = b.r(.42, .55), s = .85, W = b.w + .15, k = [.3, .26, .22, .19][d], e = b.maybe(.5) ? 1 : -1; b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(D, { w: W }); b.zone(p, 'spring', s, e * (W / 2 - k - .05), .2, k, { box: true, v: 2.75 }); b.block(p, s + .2 + hop, 0, .1, W, .2 + d * .025); { const u = p.world(s, e * (W / 2 - k - .05)), v = p.world(s + .2 + hop + .35, e * (W / 2 - k - .05)); b.hole.hops.push({ a: [u[0], p.h(s, 0), u[1]], b: [v[0], p.h(s, 0), v[1]] }) }
    b.arc(b.r(1.05, 1.3), b.side(60) * b.r(45, 80)); b.green({ R: b.r(1.1, 1.3) })
  } },
  bumpers: { name: 'The bumpers', make(b) {
    const { d } = b, R = b.r(1.6, 1.8), n = [4, 5, 6, 7][d], k = [.85, .85, .8, .78][d], turn = b.r(-1, 1) * [0, .1, .2, .3][d]
    b.tee(b.line(b.r(1.6, 2.4)))
    const p = b.disc(R)
    b.cup(p, 0, 0)
    // An even ring around the cup, with a way in about where one comes from.
    for (let i = 0; i < n; i++) { const a = Math.PI + turn + (i + .5) / n * TAU; b.post(p, Math.cos(a) * k, Math.sin(a) * k, .12, 1.5) }
  } },
  pinball: { name: 'The pinball', make(b) {
    const { d } = b, R = b.r(1.7, 1.95)
    b.tee(b.line(b.r(1.4, 1.9)))
    // Kickers in a triangle with its point to the ball, and the cup behind them: through
    // the rows, or around by the wall. Nothing else, so that one sees what will happen.
    const p = b.disc(R, { high: .26 }), rows = 2 + (d > 1), g = b.r(.56, .64) - d * .02, r = .11
    for (let i = 0; i < rows; i++) for (let j = 0; j <= i; j++) b.post(p, -R * .42 + i * g * .87, (j - i / 2) * g, r, 1.35 + d * .15)
    b.cup(p, R * .66, 0)
  } },
  tower: { name: 'The tower', make(b) {
    const { d } = b, w = Math.min(b.w, 1.15), Ra = w / 2 + b.r(.6, .7), H = 1.55, turnBy = 140, parts = 4
    const keep = b.w, own = b.hole.patches.length; b.w = w; b.shift(H)
    b.tee(b.line(1.5, { thin: true }))
    const { x, z, a } = b.at, cx = x - Math.sin(a) * b.m * Ra, cz = z + Math.cos(a) * b.m * Ra
    for (let i = 0; i < parts; i++) {
      // It gets lower at the same rate all the way.
      const y0 = H * (1 - i / parts), y1 = H * (1 - (i + 1) / parts), L = Ra * turnBy * RAD, last = i === parts - 1
      const p = b.arc(Ra, turnBy, { thin: !last, to: y1 }); p.keys = [[0, y0], [L, y1, 'l']]
      // Here one can fall inside, sooner on an easy one.
      if (i < 3) b.open(p, 1, L * .1, L * [.95, .8, .6, .45][d])
      if (last) { b.open(p, 1, L * .3, L); p.opens[1].push([-9, 9]) }
    }
    b.w = keep
    const R = Ra + w / 2 + .3
    const p = b.add({ kind: 'disc', x: cx, z: cz, a, R, w: R * 2, keys: [[0, 0], [1, 0]] }), g = b.r(0, TAU), k = .12 + d * .07
    b.cup(p, Math.cos(g) * k, Math.sin(g) * k)
    for (const o of b.hole.patches.slice(own)) o.stack = true
    for (let i = 0; i < 5; i++) { const e = i / 5 * TAU + .3; b.hole.deco.push({ kind: 'pillar', x: cx + Math.cos(e) * (R + .1), z: cz + Math.sin(e) * (R + .1), y: 0, h: H * .9 }) }
    b.last = p
  } },
  moguls: { name: 'The bumps', make(b) {
    const { d } = b, W = b.w + .5, L = b.r(3, 3.8), n = Math.round(L / .72)
    b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(L, { w: W })
    // The valley is straight on an easy one, and winds more and more.
    for (let i = 0; i < n; i++) { const s = (i + .5) * L / n, v = Math.sin(i / (n - 1) * Math.PI * 2) * [0, .05, .09, .13][d] * W; for (const q of [-1, 1]) p.bumps.push({ s, t: v + q * W * .27, rs: L / n * .56, rt: W * .24, h: .09 + d * .02 }) }
    b.line(.45)
    b.green()
  } },
  cliff: { name: 'The cliff', make(b) {
    const { d } = b, W = b.w + .15, L = b.r(3, 3.8), q = b.maybe(.5) ? 1 : -1
    b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(L, { w: W }), e = q * b.m
    b.open(p, q, .3, L - .3)
    for (const s of [L * .3, L * .72]) { b.zone(p, 'wind', s, 0, L * .19, W / 2, { box: true, a: e * Math.PI / 2, v: .5 + d * .12 }); b.fan(p, s, -e) }
    // Something to go around, on the safe side.
    b.block(p, L * .5, -e * (W / 2 - .2 - d * .05), .13, .4 + d * .1)
    b.green()
  } },
  belts: { name: 'The factory', make(b) {
    const { d } = b, W = b.w + .3, n = 2 + (d > 0) + (d > 2), L = n * .95 + .4
    b.tee(b.line(b.r(1.4, 1.8)))
    const p = b.line(L, { w: W }), h = W / 2
    let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) {
      const s = .6 + i * .95
      b.zone(p, 'belt', s, 0, .26, h, { box: true, a: q * Math.PI / 2, v: b.r(.8, 1 + d * .2) })
      // On harder ones a belt ends at a hole.
      if (d > 0 && i % 2 === 1) b.pit(p, s - .22, s + .22, q * (h - .04), q * (h - .04 - [.2, .26, .32][d - 1]))
    }
    b.green()
  } },
  zigzag: { name: 'The zigzag', make(b) {
    const { d } = b, W = b.w + .35, n = 2 + (d > 0), g = b.r(.75, .9), h = W / 2, o = b.level.gate + .06
    b.tee(b.line(b.r(1.2, 1.6)))
    const p = b.line(n * g + .4, { w: W })
    let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) { const s = .35 + i * g; b.bar(p, s, q * h, s + b.r(.1, .34), q * (o - h)) }
    b.green()
  } },
  cheese: { name: 'The cheese', make(b) {
    const { d } = b, W = b.w + .5, n = 4 + (d > 1), g = .66, r = [.14, .155, .17, .185][d], p0 = b.line(b.r(1.3, 1.7)); b.tee(p0)
    const p = b.line(n * g + .4, { w: W })
    // Rows of holes, every other one shifted by half.
    for (let i = 0; i < n; i++) { const k = i % 2 ? 2 : 3; for (let j = 0; j < k; j++) if (d > 1 || b.maybe(.8)) b.drop(p, .5 + i * g + b.r(-.04, .04), (j + .5 - k / 2) * W / 3 + b.r(-.04, .04), r) }
    b.green()
  } },
  slant: { name: 'The slant', make(b) {
    const { d } = b, W = b.w + .5, L = b.r(3, 3.8), q = b.maybe(.5) ? 1 : -1
    b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(L, { w: W, bank: q * [.16, .2, .24, .27][d] }), h = L * [.12, .16, .2, .24][d]
    b.open(p, -q, L / 2 - h, L / 2 + h)
    if (d) b.post(p, L / 2, b.t(q * W * .3), .08)
    if (d > 1) b.post(p, L * .75, 0, .07)
    b.green({ t: b.r(-.3, .3) })
  } },
  coaster: { name: 'The roller coaster', make(b) {
    const { d } = b, n = 2 + (d > 0), step = b.r(1.3, 1.5), H = .3 + n * .16
    b.shift(H); b.at.y = H
    b.tee(b.line(b.r(1.2, 1.5))); let y = H, q = b.side(60)
    // Each valley lies deeper, and each hill is lower than the last. On the top of each it turns, and leans in.
    for (let i = 0; i < n; i++) {
      const top = i < n - 1 ? H * (1 - (i + 1) / n) + .06 : 0, p = b.line(step, { keys: [[0, y], [step * .52, Math.max(0, H * (1 - (i + 1.6) / n))], [step, top]] }); y = top
      if (i < n - 1) { b.arc(b.r(.95, 1.15), q * b.r(45, 80), { bank: .08 }); if (b.maybe(.6)) q = -q } else if (d > 1) b.post(p, step * .5, 0, .08)
    }
    b.line(.3)
    b.green({ s: b.r(0, .4) })
  } },
  valley: { name: 'The valley', make(b) {
    const { d } = b, L = b.r(2.8, 3.5), H = b.r(.3, .4 + d * .05), { y } = b.at
    b.tee(b.line(b.r(1.5, 2)))
    const p = b.line(L, { keys: [[0, y], [L * .42, y - H], [L * .58, y - H], [L, y]] })
    b.thing(p, L / 2, b.pick(['gate', 'post', 'spin', 'slide', 'walk']))
    b.line(.35)
    b.green({ s: b.r(-.2, .4) })
  } },
  islands: { name: 'The islands', make(b) {
    const { d } = b, w = [.62, .52, .44, .38][d], n = 1 + (d > 0), o = { w, bare: true, thin: true }
    b.tee(b.line(b.r(1.3, 1.6)))
    let q = b.maybe(.5) ? 1 : -1
    const from = { ...b.at }
    for (let i = 0; i <= n; i++, q = -q) {
      b.line(b.r(.7, 1), { ...o, keys: [[0, 0], [.4, b.r(.02, .08)], [.7, 0]] })
      if (i < n) b.leave(b.disc(b.r(.72, .9), { high: d > 1 ? -.012 : undefined }), q * b.r(.3, .95), w)
    }
    b.under(from, 1.6)
    b.green({ R: b.r(1.05, 1.2) })
  } },
  switchback: { name: 'The mountain road', make(b) {
    const { d } = b, Ra = b.w / 2 + b.r(.2, .3), h = b.r(.18, .26), L = b.r(2.2, 2.8)
    b.shift(h * 4)
    const a = b.line(L); b.tee(a); b.dress(a, 1.1, L - .15, b.level.things * .35, ['mill', 'pit'])
    let y = h * 4
    for (const q of [1, -1]) {
      b.arc(Ra, q * 180, { bank: .12, to: y -= h })
      const p = b.line(L, { keys: [[0, y], [.2, y], [L - .2, y -= h], [L, y]] }); if (d && q > 0) b.thing(p, L / 2, b.pick(['post', 'post', 'slide', 'walk'])); if (q < 0) b.last = p
    }
    const g = b.line(1.5); b.cup(g, b.r(.75, 1), b.r(-.25, .25) * b.w)
  } },
  pond: { name: 'The pond', make(b) {
    const { d } = b, R = b.r(1.6, 1.8), r = [.5, .62, .74, .84][d], g = b.r(-.45, .45), k = (R + r) / 2
    const l = b.line(b.r(2, 2.6)); b.tee(l); b.dress(l, 1, l.L - .2, b.level.things * .5, ['mill'])
    const p = b.disc(R); b.drop(p, 0, 0, r)
    b.cup(p, Math.cos(g) * k, Math.sin(g) * k)
    if (d) b.post(p, 0, b.t(k), .08)
    if (d > 1) b.zone(p, b.place === 'winter' ? 'ice' : 'sand', 0, b.t(-k), .4, .2)
  } },
  halfpipe: { name: 'The half-pipe', make(b) {
    const { d } = b, W = b.w + .75, n = 1 + (d > 0) + (d > 2), L = n * 1.1 + 1.2
    b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(L, { w: W })
    // The middle is blocked here and there, so one rides up the sides.
    for (const q of [-1, 1]) p.bumps.push({ s: L / 2, t: q * W / 2, rs: L / 2, rt: W * .46, h: b.r(.24, .3) })
    for (let i = 0; i < n; i++) b.block(p, .95 + i * 1.1, 0, .13, W * [.24, .28, .32, .36][d])
    b.line(.35)
    b.green()
  } },
  crossing: { name: 'The crossing', make(b) {
    const w = [.85, .72, .6, .5][b.d], o = { w, bare: true, thin: true }, q = b.maybe(.5) ? 1 : -1, deg = b.r(40, 65)
    b.tee(b.line(b.r(1.3, 1.7)))
    const from = { ...b.at }
    for (const e of [1, -1]) { b.line(b.r(.5, .9), o); b.arc(b.r(.9, 1.2), e * q * deg, o) }
    b.line(b.r(.6, 1), o); b.under(from, 1.5)
    b.green()
  } },
  carousel: { name: 'The carousel', make(b) {
    const { d } = b, R = b.r(1.65, 1.85), g = b.r(-.7, .7), l = b.line(b.r(2, 2.7)); b.tee(l); b.dress(l, 1, l.L - .2, b.level.things * .4, ['mill'])
    // It turns all of the middle, and the cup is behind it.
    const p = b.disc(R), r = R - .62 + d * .03
    b.table(p, -.12, 0, r, b.pick([-1, 1]) * b.r(1.4, 1.7 + d * .3))
    b.cup(p, Math.cos(g) * (R - .27), Math.sin(g) * (R - .27))
  } },
  // As on real courses, where the lanes are always the same few.
  maze: { name: 'The labyrinth', make(b) {
    const { d } = b, W = b.w + .7, g = .62, n = 3 + (d > 1), h = W / 2, o = b.level.gate * .9 + .04
    b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line((n - 1) * g + 1, { w: W })
    let was = 0
    for (let i = 0; i < n; i++) {
      // Each door is well to the side of the last one, and some have a wall beside them.
      let c; do c = b.r(-1, 1) * (h - o / 2 - .08); while (Math.abs(c - was) < W * .27)
      const s = .4 + i * g
      for (const [u, v] of [[-h, c - o / 2], [c + o / 2, h]]) if (v - u > .05) b.bar(p, s, u, s, v)
      if (d && i < n - 1) { const e = c + Math.sign(was - c || 1) * (o / 2 + .02); if (Math.abs(e) < h - .1) b.bar(p, s, e, s + g * .45, e) }
      was = c
    }
    b.green()
  } },
  summit: { name: 'The summit', make(b) {
    const { d } = b, R = b.r(1.45, 1.6), l = b.line(b.r(1.9, 2.6)); b.tee(l); if (d > 1) b.dress(l, 1, l.L - .2, b.level.things * .4, ['mill'])
    // The cup is on top. Too soft rolls back down, too hard down on the other side.
    const p = b.disc(R), r = R - .12, flat = [.34, .3, .27, .24][d]
    p.bumps.push({ s: 0, t: 0, rs: r, rt: r, h: [.17, .25, .33, .4][d], p: flat / r }); b.cup(p, 0, 0)
    if (d > 1) p.opens.o.push([0, [0, 0, .7, 1.2][d]])
  } },
  plateau: { name: 'The plateau', make(b) {
    const { d } = b, { y } = b.at, H = [.2, .28, .36, .44][d], up = b.r(.6, .8), L = [1.5, 1.35, 1.2, 1.1][d], W = b.w * .95
    b.tee(b.line(b.r(1.8, 2.5)))
    b.line(up + .15, { w: W, keys: [[0, y], [.1, y], [up + .1, y + H], [up + .15, y + H]] })
    const g = b.line(L, { w: W }), s = b.r(.5, L - .35); b.cup(g, s, b.r(-.25, .25) * W)
    // Behind it the ground ends, on the hardest ones at the sides too.
    if (d > 0) g.opens[1].push([-9, 9])
    if (d > 1) for (const q of d > 2 ? [-1, 1] : [b.maybe(.5) ? 1 : -1]) b.open(g, q, .1, L)
  } },
  bank: { name: 'The bank shot', make(b) {
    const { d } = b, W = b.w + .8, L = b.r(2.6, 3.1), k = W * [.36, .46, .56, .66][d], t = b.r(-.12, .12) * W, s = L - b.r(.55, .75)
    b.tee(b.line(b.r(1.3, 1.7)))
    // A board just before the cup, so that the way in is off a wall.
    const p = b.line(L, { w: W }); b.cup(p, s, t); b.bar(p, s - .32, t - k / 2, s - .32, t + k / 2)
    if (d > 1) for (const q of [-1, 1]) b.bar(p, s - .32, t + q * k / 2, s - .32 + [0, 0, .12, .26][d], t + q * k / 2)
  } },
  lightning: { name: 'The lightning', make(b) {
    const { d } = b, w = b.w * .8, deg = b.r(48, 66), q = b.maybe(.5) ? 1 : -1, n = 2 + (d > 1), keep = b.w
    b.tee(b.line(b.r(1.6, 2.1))); b.w = w
    for (let i = 0; i < n; i++) { b.arc(w / 2 + .02, (i % 2 ? -q : q) * deg); const p = b.line(b.r(1.1, 1.6)); if (d && b.maybe(d * .22)) b.dress(p, .2, p.L, 1, ['mill', 'pit']) }
    b.w = keep; b.green()
  } },
  kidneys: { name: 'The kidneys', make(b) {
    const { d } = b, W = b.w + .5, h = W / 2, n = 2 + (d > 1), g = b.r(.85, 1), o = b.level.gate * .9, r = b.r(.4, .5)
    b.tee(b.line(b.r(1.3, 1.7)))
    const p = b.line(n * g + .5, { w: W })
    // Each is a curved wall from one side, round towards the ball.
    let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) { const s = .55 + i * g, l = W - o, at = u => [s + r * .7 * (1 - Math.sin(u * Math.PI)), q * (h - l * u)]; for (let j = 0; j < 7; j++) b.bar(p, ...at(j / 7), ...at((j + 1) / 7)) }
    b.green()
  } },
  // Only among the roughest.
  fortress: { name: 'The fortress', from: 4, make(b) {
    const R = b.r(1.4, 1.55), l = b.line(b.r(1.9, 2.4)); b.tee(l)
    const p = b.disc(R), k = .78, n = 24, o = b.level.gate * 1.25, first = b.r(1.7, 2.3) * (b.maybe(.5) ? 1 : -1), doors = b.x > 1 ? [first] : [first, -first * b.r(.3, .6)]
    // A wall all around the cup. The doors are not where one comes from.
    for (let i = 0; i < n; i++) { const a = i / n * TAU, e = (i + 1) / n * TAU, m = (a + e) / 2; if (doors.some(v => Math.abs(Math.atan2(Math.sin(m - v), Math.cos(m - v))) * k < o / 2 + .08)) continue; b.bar(p, Math.cos(a) * k, Math.sin(a) * k, Math.cos(e) * k, Math.sin(e) * k) }
    b.cup(p, 0, 0)
  } },
  tightrope: { name: 'The tightrope', from: 4, make(b) {
    const w = .52 - b.x * .07, o = { w, bare: true, thin: true }, from = (b.tee(b.line(b.r(1.2, 1.5))), { ...b.at }), n = 2 + b.x
    let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) { const p = b.line(b.r(.5, .8), o); if (i % 2) { b.zone(p, 'wind', p.L / 2, 0, p.L * .45, w / 2, { box: true, a: q * Math.PI / 2, v: .4 }); b.fan(p, p.L / 2, -q) } b.arc(b.r(.9, 1.3), q * b.r(30, 60), o) }
    b.line(.5, o); b.under(from, 1.6); b.green({ R: b.r(.95, 1.1) })
  } },
  needle: { name: 'The needle', from: 4, make(b) {
    const W = b.w + .5, n = 3 + b.x, g = .62, o = Math.max(.21, b.level.gate * .95), h = W / 2
    b.tee(b.line(b.r(1.4, 1.8)))
    const p = b.line(n * g + .5, { w: W })
    let c = b.r(-.5, .5) * (h - o)
    for (let i = 0; i < n; i++) { const s = .5 + i * g; for (const [u, v] of [[-h, c - o / 2], [c + o / 2, h]]) if (v - u > .04) b.block(p, s, (u + v) / 2, .12, v - u); c = clamp(c + (b.maybe(.5) ? 1 : -1) * b.r(.12, .1 + b.x * .1), o - h, h - o) }
    b.green()
  } },
  reef: { name: 'The reef', from: 4, make(b) {
    const W = b.w + .8, n = 5 + b.x, g = .56
    b.tee(b.line(b.r(1.3, 1.6)))
    const p = b.line(n * g + .4, { w: W }), k = 4
    for (let i = 0; i < n; i++) for (let j = 0; j < k - i % 2; j++) b.drop(p, .45 + i * g + b.r(-.05, .05), (j + .5 - (k - i % 2) / 2) * W / k + b.r(-.04, .04), Math.min(.165, W / k / 2 - .1 + b.x * .01))
    b.green()
  } },
  stairway: { name: 'The stairway', from: 4, make(b) {
    // Up from landing to landing. Too soft, and it rolls down all of them.
    const n = 2 + b.x, h = b.r(.17, .2) + b.x * .02, keys = [[0, 0], [.15, 0]]
    b.tee(b.line(b.r(1.4, 1.8)))
    for (let i = 0; i < n; i++) keys.push([.15 + i * 1 + .5, (i + 1) * h], [.15 + (i + 1), (i + 1) * h])
    const p = b.line(keys.at(-1)[0], { w: b.w * .9, keys }); for (const q of [-1, 1]) b.open(p, q, .6, p.L)
    b.green({ R: b.r(.95, 1.1) })
  } },
  gauntlet: { name: 'The machine', make(b) {
    // Two machines, never the same, with a corner between them, so that each wants a stroke of its own.
    const l = ['slide', 'spin', 'swing', 'pop', 'walk', 'lift', 'ram'], deg = b.r(50, 95); b.tee(b.line(1.3))
    for (let i = 0; i < (b.d < 1 ? 1 : 2); i++) { const k = b.pick(l), p = b.line(b.r(1.5, 1.7)); l.splice(l.indexOf(k), 1); b.thing(p, .8, k); if (!i) b.arc(b.r(.95, 1.15), b.side(deg) * deg) }
    b.green()
  } }
}

// The plain ones: one floor and one thought, nothing that takes the ball along and
// nothing to choose. They come as often as all the others together.
export const PLAIN = new Set('lane dogleg bowl kidneys crown bumpers ridge bank needle moguls pond meadow valley summit plinko snake terrace slant plateau coaster dunes spine halfpipe alley zigzag cheese reef fortress maze lightning orchard snail mirrors creek islands tightrope crossing rink slalom bob funnel bullseye banana bottle saddle quarry offwall swerves pocket gates boxes middle redan biarritz horseshoe step alps camber dish keep breakwater slash furrows rim snowbank around crescent cape shelf berth swell cloister halls leaf riverbed snowman mitten boot plough spiral anchor pass tracks flame stair butterfly satellite wave forts fault helm towers swirl eight flyby barchan ash dipper key fish fir pillar stepup rooftops pen log corkscrew crevice'.split(' '))
// Each kind draws a number for a seed, and the lowest one gets it. So with a new kind
// most seeds stay what they were when one is added.
const mix = v => { v = Math.imul(v ^ v >>> 16, 0x45d9f3b); v = Math.imul(v ^ v >>> 16, 0x45d9f3b); return (v ^ v >>> 16) >>> 0 }
const named = Object.fromEntries(Object.keys(KINDS).map(k => [k, [...k].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261)]))
const odds = {}
export const kindOf = (place, tier, seed) => {
  const l = odds[place + tier] ||= (() => { const l = Object.keys(PLACES[place].kinds).filter(n => tier >= (KINDS[n].from || 0) && (tier < 4 || n !== 'carousel')), n = [0, 0]; for (const k of l) n[+PLAIN.has(k)]++; return l.map(k => [k, 1 / n[+PLAIN.has(k)]]) })(), at = Math.imul(seed, 2654435761) ^ tier * 977 ^ SPOTS.indexOf(place) * 7919
  let best = Infinity, kind
  for (const [k, w] of l) { const v = -Math.log((mix(at ^ named[k]) + 1) / 4294967297) / w; if (v < best) { best = v; kind = k } }
  return kind
}
// long: which of LONGS.
export function build(place, tier, seed, long = 0, kind = kindOf(place, tier, seed)) {
  const b = new Builder(place, TIERS[tier], dice(seed ^ 0x5bd1e995 ^ tier * 6151 ^ SPOTS.indexOf(place) * 131071 ^ long * 40014007))
  // Among the roughest even a short one has something before its idea.
  b.kind = kind
  b.before(Math.max(LONGS[long].parts, b.x ? 1 : 0), ['uturn', 'overpass', 'switchback', 'pier', 'cascade'].includes(kind))
  KINDS[kind].make(b)
  const hole = b.done(), { g, sea, air } = PLACES[place]
  if (g) hole.g = g
  if (sea) { hole.sea = true; hole.low -= .2 }
  if (air) hole.low -= .7
  return Object.assign(hole, { place, tier, seed, long, kind, name: KINDS[kind].name })
}

// What cannot be: pieces that run into each other, or a cup that is not free.
// The longest straight lane one only has to roll along: flat, still,
// and nothing on it, or nothing near the middle. Every way counts, not only the shortest one.
export function bareRun(hole) {
  const q = {}, things = [...hole.posts, ...hole.movers, ...hole.boxes.map(({ c }) => ({ x: (c[0][0] + c[2][0]) / 2, z: (c[0][1] + c[2][1]) / 2, half: Math.hypot(c[0][0] - c[2][0], c[0][1] - c[2][1]) / 2 })), ...hole.segs.filter(o => o.ax !== undefined).map(o => ({ x: (o.ax + o.bx) / 2, z: (o.az + o.bz) / 2, half: Math.hypot(o.ax - o.bx, o.az - o.bz) / 2, seg: true })), ...hole.pipes.map(o => ({ x: o.ax, z: o.az })), ...hole.tracks.flatMap(k => k.pts.filter((_, i) => i % 6 === 0).map(([x, , z]) => ({ x, z })))]
  let most = 0
  for (const p of hole.patches) {
    // A tunnel is a slot one has to hit, and that is enough.
    if (p.kind !== 'line' || p.L < 1 || p.move || p.timed || p.under) continue
    const at = [0, p.L]
    for (const o of things) { p.local(o.x, o.z, q); if (q.s > 0 && q.s < p.L && Math.abs(q.t) < p.w / 2 - (o.seg ? .06 : -.05) && Math.abs(q.t) < .3 + (o.half || 0)) at.push(q.s) }
    for (const v of p.voids) at.push(v.r ? v.s : (v.s0 + v.s1) / 2)
    for (const z of p.zones) if (z.type !== 'boost') at.push(z.s)
    for (const o of p.bumps) if (o.s > 0 && o.s < p.L) at.push(o.s)
    // Ground that rises, falls or leans is something to read as well.
    for (let u = .1; u < p.L; u += .1) if (Math.abs(p.h(u + .1, 0) - p.h(u - .1, 0)) > .012 || Math.abs(p.h(u, .15) - p.h(u, -.15)) > .012) at.push(u)
    at.sort((a, b) => a - b); for (let i = 1; i < at.length; i++) most = Math.max(most, at[i] - at[i - 1])
  }
  return most
}
// Whether things lie on top of each other, or so close that it looks like a mistake.
// What turns around a post is meant to. Gives the two kinds of them.
export function crowded(hole) {
  const l = hole.posts.map(o => ['post', o.x, o.z, o.r, o.y0])
  for (const { c, y } of hole.boxes) l.push(['box', (c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2, Math.min(Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]), Math.hypot(c[1][0] - c[2][0], c[1][1] - c[2][1])) / 2, y])
  for (const m of hole.movers) if (m.kind !== 'walk' && m.kind !== 'table') l.push([m.kind, m.x, m.z, m.kind === 'spin' ? m.len * .8 : m.r, m.y])
  for (const p of hole.patches) {
    for (const v of p.voids) if (v.r) l.push(['hole', ...p.world(v.s, v.t), v.r, p.h(v.s, v.t)])
    for (const z of p.zones) if (!z.pulse && (!z.box || z.type === 'boost')) l.push([z.type, ...p.world(z.s, z.t), Math.min(z.rs, z.rt) * .8, p.h(z.s, z.t)])
  }
  for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const [a, x, z, r, y] = l[i], [b, u, v, q, w] = l[j], d = Math.hypot(x - u, z - v); if (d > .03 && d < r + q + .01 && Math.abs(y - w) < .5) return `${a} on ${b}` }
  return ''
}
export function clash(hole) {
  const l = { s: 0, t: 0 }, free = .04
  for (const p of hole.patches) {
    const spots = []
    if (p.kind === 'disc') for (let i = 0; i < 24; i++) for (const r of [.3, .6, .98]) spots.push([Math.cos(i * TAU / 24) * p.R * r, Math.sin(i * TAU / 24) * p.R * r])
    else for (let s = .05; s < p.L; s += .12) for (const u of [-.49, -.25, 0, .25, .49]) spots.push([s, u * p.w])
    for (const [s, t] of spots) {
      if (!p.inside(s, t)) continue
      const [x, z] = p.world(s, t), y = p.h(s, t)
      for (const q of hole.patches) {
        if (q === p || q.under || p.under || q.stack && p.stack || q.link && q.link.includes(hole.patches.indexOf(p)) || p.link && p.link.includes(hole.patches.indexOf(q)) || x < q.x1 || x > q.x2 || z < q.z1 || z > q.z2) continue
        q.local(x, z, l)
        if (!q.inside(l.s, l.t, -free)) continue
        const d = Math.abs(q.h(l.s, l.t) - y)
        // At a joint they overlap a little, but at the same height.
        const joint = q.kind === 'disc' ? Math.hypot(l.s, l.t) > q.R - .8 : p.kind === 'disc' && Math.hypot(s, t) > p.R - .8
        if (d < .42 && !(d < .03 && joint)) return `${p.kind} and ${q.kind} overlap`
      }
    }
  }
  const { cup, tee } = hole
  for (const [o, r, n] of [[cup, cup.r + .06, 'cup'], [tee, .12, 'tee']]) {
    if (hole.taken(o.x, o.y + (n === 'cup' ? BALL : 0), o.z, r)) return `the ${n} is not free`
    if (hole.movers.some(m => m.kind !== 'spin' && m.kind !== 'walk' && Math.hypot(m.x - o.x, m.z - o.z) < .3)) return `the ${n} is under something`
  }
  const f = {}
  if (!hole.floor(cup.x, cup.z, cup.y + .01, f) || Math.hypot(f.gx, f.gz) > .09) return 'the cup is on a slope'
  if (hole.tracks.some(k => k.pts.some(p => Math.hypot(p[0] - cup.x, p[2] - cup.z) < cup.r + .1 && p[1] < cup.y + .3))) return 'the cup is under a track'
  if (hole.zone(f.p, f.s, f.t) && hole.zone(f.p, f.s, f.t).type !== 'slick') return 'the cup is in sand'
  for (let a = 0; a < 8; a++) { const x = cup.x + Math.cos(a * TAU / 8) * (cup.r + .05), z = cup.z + Math.sin(a * TAU / 8) * (cup.r + .05); if (!hole.floor(x, z, cup.y + .03, {}, .05)) return 'the cup is at an edge' }
  return ''
}
