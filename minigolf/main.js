import { View, Eye } from './view.js'
import { Input, shake } from './input.js'
import { Menu } from './pads.js'
import { keep, pads, phone, far } from './wire.js'
import { sound, unlock, play, rolling, around } from './sound.js'
import { Round, signed, term } from './round.js'
import { KINDS, PLACES, SPOTS, LEVELS, LONGS } from './holes.js'
import { LENGTHS, TOUR, MIXED, plan, make, one, fresh, swap, holes, codeOf, courseOf, anySeed } from './courses.js'
import { Records, MEDALS, medal } from './records.js'
import { map } from './map.js'
import { lookOf, COLORS } from './looks.js'
import { Ball, meet, loose } from './physics.js'
import { Mind, Flow } from './bot.js'
import { BALL, STEP, LIMIT, clamp, speedOf, turn } from './shared.js'

const $ = id => document.getElementById(id)
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k !== null && k !== undefined)); return e }

// ---- settings

// How much one sees of where the ball will go: how far, and past how many walls.
const LINES = [{ name: 'Long', far: 6.5, hits: 3 }, { name: 'Medium', far: 3.5, hits: 2 }, { name: 'Short', far: 1.6, hits: 1 }, { name: 'Very short', far: .7, hits: 0 }, { name: 'None', far: 0, hits: 0 }]
// How far off the computer's strokes are.
const BOTS = [{ name: 'Weak', a: .075, p: .16 }, { name: 'Fair', a: .05, p: .11 }, { name: 'Good', a: .032, p: .075 }, { name: 'Strong', a: .018, p: .042 }]

// What the page with settings has. Vibration only for who wants it.
const PREFS = { sound: true, loud: .8, effects: 1, around: .5, vibrate: false, sens: 1, swing: false, dead: .14, flip: false, follow: true, spring: false, keep: false, far: 1, mark: false, ring: false, ink: '#ffffff', fat: false, big: false, tags: true, pace: 1, sharp: 'auto', shadows: true, fly: true, trail: true, air: 1, rain: true, snow: true, motes: true, dusk: true, names: true, line: 1, foe: 1 }
const FIRST = { ...PREFS, place: 'garden', level: 0, count: 9, long: 1, people: 1, bots: 0, turns: 'one', hit: false, limit: 'normal', out: 1, shot: 0, back: 0, score: 'strokes', who: [], paint: [], best: {}, aces: 0, told: 0 }
let set = { ...FIRST }
try { set = { ...FIRST, ...JSON.parse(localStorage.minigolf || '{}') } } catch { }
if (![...SPOTS, TOUR].includes(set.place)) set.place = 'garden'
// There were five levels once: Hard is what the last two were, and the two before are Medium.
if (!set.three) { set.level = [0, 1, 1, 2, 2][set.level] ?? 0; set.three = true }
if (!LEVELS[set.level]) set.level = 0
if (set.whole) set.turns = 'whole'
delete set.whole
if (!Array.isArray(set.who)) set.who = []
if (!Array.isArray(set.paint)) set.paint = []
if (!LINES[set.line]) set.line = 1
if (!BOTS[set.foe]) set.foe = 1
if (!LENGTHS.includes(set.count)) set.count = 9
if (![...LONGS.keys(), MIXED].includes(set.long)) set.long = 1
set.people = clamp(set.people | 0, 0, 6); set.bots = clamp(set.bots | 0, 0, 3)
// The first version of records with levels: older ones were for other holes.
for (const k of Object.keys(set.best)) if (!k.startsWith('v5 ')) delete set.best[k]
let records = new Records()
try { records = new Records(JSON.parse(localStorage.minigolfHoles2 || 'null')) } catch { }
const keepRecords = () => { try { localStorage.minigolfHoles2 = JSON.stringify(records) } catch { } }
const save = () => { try { localStorage.minigolf = JSON.stringify(set) } catch { } }

// The rules one can choose, apart from the course.
const TURNS = [['one', 'One stroke each'], ['whole', 'A whole hole each'], ['all', 'All at once']], MOST = 4
const RULING = [
  ['hit', 'Balls hit each other', [[false, 'No'], [true, 'Yes']], 'A ball that is knocked in is in. One that is knocked off the course comes back for free.'],
  ['score', 'Who wins', [['strokes', 'Fewest strokes'], ['holes', 'Most holes won']]],
  ['out', 'Off the course costs', [[1, 'One stroke more'], [0, 'Nothing more']]],
  ['limit', 'Most strokes on a hole', [['normal', '10, or 3 × par'], ['tight', '2 × par'], ['none', 'No limit']]],
  ['shot', 'Time for a stroke', [[0, 'No limit'], [60, '60 s'], [30, '30 s'], [15, '15 s']], 'Too late costs a stroke.'],
  ['back', 'Take a stroke back', [[0, 'No'], [1, 'Once a hole'], [2, 'Always']], 'In practice one always can.']
]
const PLAIN = { hit: false, score: 'strokes', out: 1, limit: 'normal', shot: 0, back: 0 }
for (const [k, , all] of RULING) if (!all.some(([v]) => v === set[k])) set[k] = PLAIN[k]
if (!TURNS.some(([v]) => v === set.turns)) set.turns = 'one'
// Which colour everyone's ball has. The computer takes what is left.
const paint = i => set.paint[i] ?? i
const called = i => (set.who[i] || '').trim() || (set.people > 1 ? `Player ${i + 1}` : 'You')

// ---- the round

const view = new View($('screen'))
// Makes the settings count.
const apply = () => { Object.assign(sound, { on: set.sound, level: set.loud, effects: set.effects, around: set.around }); view.quality(set.sharp, set.shadows); view.dusk = set.dusk; view.weather({ air: set.air, rain: set.rain, snow: set.snow, motes: set.motes })
  view.mark = set.mark; view.ring = set.ring; view.fat = set.fat; view.dots.material.color.set(set.ink); document.body.classList.toggle('big', set.big) }
apply()
// stage: menu, fly, play, card. What stops the clock is a sheet.
// Everyone has a seat: a ball, an aim, and what they are doing (mode):
//   idle   someone else plays
//   aim    a person aims, or bot: the computer does
//   roll   their ball rolls after a stroke
//   rest   it has just ended
//   done   through with this hole
// lead: whose turn it is. With all at once there are several who play, each with
// a screen, a part of the picture with a camera and an input of its own.
let stage = 'menu', course = null, round = null, hole = null, seats = [], lead = null, clock = 0, u = 0, plans = [], sheet = null, demo = 0, flow = null, split = false
const together = () => round?.rules.turns === 'all'
const fair = () => round.rules.limit !== 'tight' && round.rules.out === 1 && set.pace === 1 && !round.helped

class Seat {
  constructor(i, player) { Object.assign(this, { i, player, bot: !!player.bot, says: (...a) => heard(this, ...a) }); this.tee() }
  tee() { Object.assign(this, { ball: null, mode: 'idle', aim: 0, power: .5, last: undefined, away: false, back: [], undone: 0, wait: null, mind: null, above: false, dirty: true, pulled: null, pushed: null, moves: false, left: 0 }) }
  get rolls() { return this.ball?.state === 'rolls' }
  // Whether they can aim now. Someone may just have knocked their ball away.
  get free() { return this.mode === 'aim' && !this.rolls }
}

// ---- the parts of the screen

class Screen {
  constructor(n, eye = new Eye()) {
    const icon = (name, label, path, f) => { const b = el('button', { onclick: () => { f(); b.blur() } }); b.setAttribute('aria-label', label); b.title = label; b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`; return this[name] = b }
    Object.assign(this, { n, eye, up: null, kind: '', watch: null })
    this.band = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.band.setAttribute('class', 'band'); this.band.setAttribute('hidden', ''); this.band.innerHTML = '<line /><circle r="13" />'
    this.dom = el('div', { className: 'pane' }, this.band, this.tags = el('div', { className: 'tags' }), this.pop = el('p', { className: 'pop' }),
      el('div', { className: 'info' }, this.no = el('b'), this.par = el('span'), this.mine = el('span', { className: 'mine' })),
      this.late = el('div', { className: 'late' }), this.hint = el('div', { className: 'hint' }),
      el('div', { className: 'tools' },
        icon('bUndo', 'Take the last stroke back', 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6', () => undo(this.seat)),
        icon('bFree', 'Free camera', 'M3 8h11v9H3zM14 11l7-4v11l-7-4', () => roam(this)),
        icon('bAbove', 'See it all from above', 'M12 4 3 9l9 5 9-5zM3 14l9 5 9-5', () => high(this)),
        icon('bRead', 'Show the slopes', 'M3 18c5 0 5-10 9-10s4 6 9 6M16 11l5 3-4 4', () => { this.eye.reads = !this.eye.reads; hud() }),
        icon('bPause', 'Pause', 'M8 5v14M16 5v14', () => pause())),
      this.power = el('div', { className: 'power', role: 'meter', 'aria-label': 'Power', 'aria-valuemin': 0, 'aria-valuemax': 100 }, el('i'), this.was = el('u', { className: 'last' }), el('b')))
    this.pop.setAttribute('role', 'status')
    $('hud').append(this.dom)
    this.input = new Input($('screen'), acts(this), set, {
      inside: (x, y) => { const r = this.eye.rect; return !split ? n === 0 : n > 0 && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h },
      area: () => this.eye.rect, keys: () => !split ? n === 0 && 'all' : keysOf(n - 1), pads: () => !split ? n === 0 ? pads() : [] : padsOf(n - 1)
    })
  }
  // Whose screen it is. The first one shows whoever's turn it is.
  get seat() { return this.own || lead }
  close() { this.input.close(); this.dom.remove() }
  at(x, y, z) { return view.screen(x, y, z, this.eye) }
}
// Controllers go to the last ones, so that who has none is first, with the keys.
const bare = () => Math.max(0, screens.length - 1 - pads().length)
const padsOf = k => { const p = pads()[k - bare()]; return p ? [p] : [] }
const keysOf = k => { const n = bare(); return n < 2 ? k === 0 && 'all' : ['left', 'right'][k] }
// The first screen fills everything. The others are there while people play at once.
const screens = []
screens.push(new Screen(0, view.at))
function divide(list) {
  for (const c of screens.splice(1)) c.close()
  split = false
  if (list.length > 1) for (const [k, s] of list.entries()) { const c = new Screen(k + 1); c.own = s; screens.push(c) }
}
function layout() {
  const W = innerWidth, H = innerHeight, l = screens.slice(1), n = l.length, wide = W > H
  view.fit(screens[0].eye, { x: 0, y: 0, w: W, h: H })
  const cols = n < 3 ? wide ? n : 1 : 2, rows = Math.ceil(n / cols)
  l.forEach((c, k) => { const y = Math.floor(k / cols), w = n % cols && k === n - 1 ? W : W / cols; view.fit(c.eye, { x: k % cols * W / cols, y: y * H / rows, w, h: H / rows }) })
  for (const c of screens) {
    const { x, y, w, h } = c.eye.rect
    Object.assign(c.dom.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
    c.dom.hidden = split ? c.n === 0 : c.n > 0; c.dom.classList.toggle('part', c.n > 0)
  }
}
const seen = () => split ? screens.slice(1) : screens.slice(0, 1)
const of = s => seen().find(c => c.seat === s)
const stale = () => { for (const s of seats) s.dirty = true }

// ---- how it goes

// Practice: one hole of a kind, as often as one likes.
function practise(kind, not) {
  const h = one(set.place, set.level, set.long, kind, not, records)
  if (h) start({ place: h.place, level: h.level, count: 1, long: h.long, seed: h.seed, hole: h }, round?.players || [{ name: called(0) }])
}
function start(c, players) {
  apply(); course = c; plans = c.hole ? [c.hole] : plan(c)
  const list = (players || [...Array.from({ length: set.people }, (_, i) => ({ name: called(i) })), ...Array.from({ length: set.bots }, (_, i) => ({ name: set.bots > 1 ? `Computer ${i + 1}` : 'Computer', bot: true }))]).map(p => ({ ...p })), used = new Set()
  list.forEach((p, i) => { if (!p.bot) used.add(p.ink ??= paint(i)) })
  for (const p of list) if (p.bot) { p.ink ??= COLORS.findIndex((_, k) => !used.has(k)); used.add(p.ink) }
  const people = list.filter(p => !p.bot).length, turns = list.length < 2 || people > MOST && set.turns === 'all' ? 'one' : set.turns
  round = new Round(list, plans.map(p => p.par), { turns, limit: set.limit, out: set.out, score: list.length > 1 ? set.score : 'strokes' })
  seats = list.map((p, i) => new Seat(i, p))
  view.players(list.map(p => p.ink))
  divide(turns === 'all' ? seats.filter(s => !s.bot) : [])
  for (const c of screens) { c.eye.zoom = set.far; c.eye.reads = false }
  document.body.classList.remove('menu')
  $('hud').hidden = false
  close()
  tee()
}
function load(h, no = 0) {
  hole = make(h); hole.no = no
  clock = 0; flow = null
  view.hole(hole)
}
function tee() {
  load(plans[round.hole], course.hole ? 0 : round.hole + 1)
  { const h = plans[round.hole]; records.met(h, holes(h.place, h.level, h.long)) } keepRecords()
  const best = records.best(plans[round.hole])
  for (const s of seats) s.tee()
  for (const c of screens) { c.no.textContent = course.no !== undefined ? `Level ${course.no + 1}` : course.hole ? 'Practice' : `Hole ${round.hole + 1}`; c.par.textContent = `Par ${hole.par}${best ? `, best ${best}` : ''}`; Object.assign(c.eye, { pitch: .4, free: null, path: [], pts: [], hides: 0, open: 0 }); c.watch = null }
  // Who plays at once sees the hole together first.
  lead = together() ? seats.find(s => !s.bot) || seats[0] : seats[round.now]
  place(lead); split = false; layout(); list()
  if (set.fly) { stage = 'fly'; u = 0; hud() } else go()
}
// Off it goes, after the flight.
function go() {
  stage = 'play'; split = screens.length > 1; layout()
  const all = together() ? seats : [lead]
  for (const s of all) { place(s); const c = of(s); if (c && (split || !set.fly)) { c.eye.yaw = s.aim; view.at = c.eye; view.go(view.aimed(s.ball, s.aim), 0) } }
  view.at = seen()[0].eye
  if (seats.length > 1) play('turn')
  for (const s of all) begin(s)
  list()
}
// Puts someone's ball down, if it is not there yet, and turns them to where it goes on.
function place(s) {
  const { tee, cup } = hole
  s.ball ||= new Ball(hole, tee.x, tee.y, tee.z)
  const b = s.ball, near = Math.hypot(cup.x - b.x, cup.z - b.z), first = !s.away
  // At first one looks along the lane, later towards the cup, if it is in reach.
  s.aim = first ? tee.a : near < 1.6 ? Math.atan2(cup.z - b.z, cup.x - b.x) : ahead(b)
  s.power = first ? .5 : clamp(.16 + near * .085, .16, .6)
  s.above = false; s.dirty = true
  // Each stroke starts with the usual view, from behind the ball, unless one wants
  // to keep how one looked at it. A new hole always does.
  const c = of(s); if (c && (!set.keep || first)) c.eye.look.x = c.eye.look.y = 0
}
// Which way the lane goes on from the ball.
function ahead(b) {
  flow ||= new Flow(hole)
  let n = flow.at(b.x, b.y - BALL, b.z), k = 0
  while (n?.next && k++ < 7) n = n.next
  return n ? Math.atan2(n.z - b.z, n.x - b.x) : Math.atan2(hole.cup.z - b.z, hole.cup.x - b.x)
}
function begin(s) {
  const { x, y, z } = s.ball
  if (s.bot) {
    flow ||= new Flow(hole)
    s.mind ||= new Mind(hole, Math.random, undefined, flow); s.mind.off = BOTS[set.foe]
    s.mode = 'bot'; s.wait = { think: s.mind.think({ x, y, z }, clock + 2.4, 60), plan: null }
  } else { s.mode = 'aim'; s.left = set.shot; const c = of(s); if (c) c.eye.free = null }
  hud()
}
const solid = () => seats.filter(s => s.away && s.ball && !round.done[s.i]).map(s => s.ball)
function strike(s, a = s.aim, p = s.power) {
  if (s.mode !== 'aim' && s.mode !== 'bot' || s.rolls) return
  const { x, y, z } = s.ball, me = !s.bot, c = of(s)
  s.from = { x, y, z }
  if (me) { s.back.push({ x, y, z, n: round.strokes[s.i], a, p, away: s.away }); s.last = p }
  s.away = true
  if (set.hit) loose(s.ball, solid())
  s.ball.strike(a, speedOf(clamp(p, .01, 1)))
  play('strike', p); if (me) rumble(s, .25 + p * .5, 70)
  s.mode = 'roll'; s.moves = true
  if (c) { if (set.spring) c.eye.look.x = c.eye.look.y = 0; c.eye.yaw = a; c.eye.free = null }
  if (set.told < 3 && me) { set.told++; save() }
  hud()
}
const rumble = (s, strong, ms) => { const c = of(s); if (set.vibrate && c && !s.bot) shake(strong, ms, c.input.kind, c.input.own.pads()) }
function heard(s, what, v, more) {
  const loud = clamp(v / 5, .08, 1), look = lookOf(hole, !set.dusk), b = s.ball
  if (what === 'kick') view.kicked(b.x, b.z)
  if (what === 'wall' || what === 'kick' || what === 'knock') { play(what, loud); if (v > 1.2) rumble(s, Math.min(.6, v * .08), 45) }
  else if (what === 'rail' || what === 'drop' || what === 'spring') { play(what); rumble(s, .35, 70); if (what === 'spring') view.burst(b.x, b.y, b.z, ['#ff8fc7', '#fff'], 10, 1.2) }
  else if (what === 'boom') { view.shot(more.path.at(-1)[0], more.path.at(-1)[2]); view.burst(...more.path.at(-1), ['#fff', '#ffd23f', '#8d8a84'], 26, 2); play('kick', 1); rumble(s, .6, 110) }
  else if (what === 'out') play(more ? look.glow ? 'burn' : look.deep ? 'lost' : 'splash' : 'lost')
  else play(what, what === 'rim' || what === 'land' ? loud : 1)
}
const cheer = n => view.burst(hole.cup.x, hole.cup.y + .05, hole.cup.z, ['#ffd23f', '#ff5d52', '#4fb2ff', '#5fdc7d', '#fff'], n === 1 ? 150 : n < hole.par ? 60 : 16, n === 1 ? 3.6 : 2.6)
// A ball has come to its end.
function ended(s) {
  const look = lookOf(hole, !set.dusk), b = s.ball, how = b.state, i = s.i
  if (how === 'out' && b.over() && !look.deep) view.burst(b.x, Math.max(hole.low + .12, b.y), b.z, look.glow ? ['#ffd23f', '#ff6a1c', '#ff9a3c'] : [look.water, '#dff3ff', '#fff'], 34, 2.4)
  if (s.pushed && s.mode !== 'roll') return pushed(s, how)
  s.pushed = null
  const r = round.stroke(how, i), n = round.strokes[i], me = !s.bot
  if (how === 'in' && n <= hole.par) cheer(n)
  if (how === 'in' && set.names) pop(s, term(n, hole.par), hole.cup, n === 1 ? 'ace' : n < hole.par ? 'under' : n === hole.par ? 'par' : 'over')
  else if (how === 'out') pop(s, round.rules.out ? '+1' : 'Out', b, 'over')
  if (how === 'out') b.put(s.from.x, s.from.y, s.from.z)
  else if (how === 'in') {
    if (n === 1) { play('ace'); rumble(s, 1, 500); if (me) { set.aces++; save() } } else setTimeout(() => play(n < hole.par ? 'good' : n === hole.par ? 'fine' : 'poor'), 260)
  } else { b.state = 'still'; if (by(b, hole.cup.r + .17) && !r.picked) { play('close'); if (set.names) pop(s, 'So close', b, 'par') } }
  if (r.picked) play('poor')
  if (r.done) log(s, how === 'in' ? n : 0)
  rest(s, r.done ? 1.9 : how === 'out' ? 1.2 : .35)
}
// Another ball hit this one: that costs nothing.
function pushed(s, how) {
  const b = s.ball, at = s.pushed
  s.pushed = null; s.dirty = true
  if (how === 'in') { round.sink(s.i); cheer(9); if (set.names) pop(s, 'Knocked in!', hole.cup, 'under'); play('good'); return rest(s, 1.9) }
  if (how === 'out') b.put(at.x, at.y, at.z)
  // What the computer had in mind was for another place.
  if (s.mode === 'bot') begin(s)
  else if (s.mode === 'aim') { const { power, above } = s; place(s); Object.assign(s, { power, above }) }
}
function rest(s, left) { s.mode = 'rest'; s.wait = { left }; list(); hud() }
function after(s) {
  if (together()) {
    if (!round.done[s.i]) { place(s); return begin(s) }
    s.mode = 'done'; hud()
  } else if (s !== lead) { s.mode = round.done[s.i] ? 'done' : 'idle'; return } else {
    // First everything lies still.
    if (seats.some(o => o.rolls || o !== s && o.mode === 'rest')) return
    s.mode = round.done[s.i] ? 'done' : 'idle'
    if (!round.over) { if (round.done[round.now]) round.pass(); lead = seats[round.now]; place(lead); if (seats.length > 1 && !lead.bot) play('turn'); begin(lead); return list() }
  }
  if (!round.over || seats.some(o => o.rolls || o.mode === 'rest')) return
  if (round.end && !course.hole) totals()
  // On to the next hole at once. The card comes at the end.
  if (!round.end) { round.next(); return tee() }
  stage = 'card'
  card(true)
}
// The time for a stroke is over.
function late(s) {
  const c = of(s); c?.input.cancel()
  const r = round.stroke('late', s.i)
  pop(s, 'Too late, +1', s.ball, 'over'); play('poor')
  if (r.done) log(s, 0)
  rest(s, r.done ? 1.9 : .9)
}
const mayUndo = s => s.mode === 'aim' && !s.rolls && s.back.length > 0 && (!!course.hole || set.back === 2 || set.back === 1 && s.undone < 1)
function undo(s) {
  if (!s || !mayUndo(s)) return
  const o = s.back.pop(), { power, above } = s
  s.undone++; round.helped = true
  s.ball.put(o.x, o.y, o.z); round.strokes[s.i] = o.n; s.away = o.away
  place(s); Object.assign(s, { aim: o.a, power: o.p, above }); s.left = set.shot
  play('tap'); list(); hud()
}
// The camera on its own, to look around with.
function roam(c) {
  if (stage !== 'play') return
  view.at = c.eye; c.input.cancel(); view.roam(!c.eye.free); view.at = seen()[0].eye
  if (c.seat) c.seat.above = false
  hud()
}
function high(c) { const s = c.seat; if (stage !== 'play' || !s) return; c.eye.free = null; s.above = !s.above; s.topYaw = s.aim; hud() }
// Someone is through with a hole. With easier rules it was played, but is no record.
function log(s, n) {
  if (s.bot) return
  const ok = round.rules.out === 1 && set.pace === 1 && !s.undone, d = new Date(), o = records.note(plans[round.hole], ok ? n : 0, s.player.name, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  keepRecords()
  if (o.record && !(round.news?.n <= n)) round.news = { ...o, n }
}
// Not this one: another hole comes in its place. After a stroke that would be a
// way out of a bad one, so then the round is no record.
function skip() {
  close()
  if (course.no !== undefined) return enter(course.place, course.level, course.long, course.no + 1)
  if (course.hole) return practise(course.hole.kind, course.hole.seed)
  if (seats.some(s => s.away)) round.helped = true
  course = swap(course, round.hole, records); plans = plan(course)
  round.redo(plans[round.hole].par)
  tee()
}
function totals() {
  if (!fair()) return
  const key = `v5 ${course.place} ${course.level} ${course.count} ${course.long}`
  round.players.forEach((p, i) => { if (!p.bot && !(set.best[key] <= round.total(i))) { round.record = set.best[key] !== undefined; set.best[key] = round.total(i) } })
  save()
}
function quit() {
  const no = course?.no
  round = null; stage = 'menu'; lead = null; seats = []
  divide([]); layout(); screens[0].eye.free = null
  document.body.classList.add('menu'); $('hud').hidden = true
  close(); if (no === undefined) home(); else levels(no); showcase()
}

// What fingers, keys and controllers do on a screen.
function acts(c) {
  const e = c.eye, s = () => c.seat, on = f => (...a) => { const k = view.at; view.at = e; f(...a); view.at = k }
  return {
    playing: () => !!round && !sheet && seen().includes(c), free: () => stage === 'play' && !!s()?.free && !sheet && !e.free, roams: () => stage === 'play' && !!e.free,
    ball: () => c.at(s().ball.x, s().ball.y, s().ball.z),
    skip: () => { if (stage !== 'fly') return false; u = 1; return true },
    turn: d => { s().aim += d; s().dirty = true }, tilt: d => { e.pitch = clamp(e.pitch + d, .14, 1.35) }, zoom: k => { e.zoom = clamp(e.zoom * k, .5, 2.2) },
    fly: on((a, b, h) => view.moveFree(a, b, h)), gaze: on((a, p) => view.turnFree(a, p)),
    look: (x, y, dt) => { const l = e.look; if (x || y) { l.x = clamp(l.x + x * dt * 2.6, -Math.PI, Math.PI); l.y = clamp(l.y + y * dt * 1.4, -.35, .95) } else if (set.spring) { const k = 1 - Math.exp(-dt * 5); l.x -= l.x * k; l.y -= l.y * k } },
    power: p => { s().power = clamp(p, 0, 1); s().dirty = true; meter(c) },
    more: d => { const o = s(), was = o.power; o.power = clamp(was + d, .02, 1); if (Math.floor(was * 20) !== Math.floor(o.power * 20)) play('tick'); o.dirty = true; meter(c) },
    strike: () => strike(s()),
    pull: (at, go) => {
      const o = s(), b = c.band
      if (!o) return
      if (at) { o.pulled = at; o.power = at.p; o.dirty = true; meter(c) } else { const a = o.aim + (o.pulled?.a || 0); o.pulled = null; if (go) { o.power = go.p; o.aim = a; strike(o) } else { o.power = clamp(o.power, .16, 1); o.dirty = true } }
      b.style.opacity = 1; b.toggleAttribute('hidden', !o.pulled)
      if (o.pulled) { const q = c.at(o.ball.x, o.ball.y, o.ball.z); draws(b, q, o.pulled) }
    },
    key: k => {
      const o = s()
      if (k === 'pause') pause()
      else if (k === 'card') card()
      else if (k === 'free') roam(c)
      else if (k === 'undo' || k === 'back' && !o.above) undo(o)
      else if (k === 'above' || k === 'back') high(c)
      else if (k === 'read') e.reads = !e.reads
      // Back behind the ball first, if one looks from elsewhere.
      else if (k === 'behind' && !set.spring && Math.hypot(e.look.x, e.look.y) > .05) e.look.x = e.look.y = 0
      else if (k === 'behind' && o.free) { e.look.x = e.look.y = 0; e.pitch = .4; e.zoom = set.far; o.aim = Math.atan2(hole.cup.z - o.ball.z, hole.cup.x - o.ball.x); o.dirty = true }
      hud()
    }
  }
}
function draws(b, from, to) { for (const [k, v] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y })) b.firstElementChild.setAttribute(k, v); b.lastElementChild.setAttribute('cx', to.x); b.lastElementChild.setAttribute('cy', to.y) }
// Until the very first stroke a finger shows how it goes: back from the ball.
function guide(c) {
  const s = c.seat, b = c.band, on = c.n === 0 && s?.free && !c.eye.free && !sheet && set.told < 1 && c.input.kind !== 'pad' && c.input.kind !== 'keys'
  if (s?.pulled) return
  b.toggleAttribute('hidden', !on)
  if (!on) return
  const p = c.at(s.ball.x, s.ball.y, s.ball.z), t = clock % 2.2
  b.style.opacity = clamp((1.7 - t) * 4, 0, .8)
  draws(b, p, { x: p.x, y: p.y + 95 * Math.min(1, t / 1.1) ** .7 })
}

// ---- what is on the screen

// What a stroke came to rises from where it happened, and is gone. It is on the
// screen of who made it, and of the computer's strokes one only sees them in turns.
function pop(s, text, at, kind) {
  const c = of(s)
  if (!c) return
  c.up = { x: at.x, y: Math.max(at.y, hole.low), z: at.z, t: 0, long: kind === 'ace' ? 2.4 : 1.5 }
  c.pop.textContent = text; c.pop.className = `pop ${kind}`
}
function rise(c, dt) {
  const { up } = c, e = c.pop
  if (!up) return
  up.t += dt
  const u = up.t / up.long, p = c.at(up.x, up.y + .35 + .4 * (1 - (1 - Math.min(1, u * 1.6)) ** 3), up.z), k = Math.min(1, u * 9), r = c.eye.rect
  if (u >= 1 || !round) { c.up = null; e.style.opacity = 0; return }
  e.style.opacity = p.front ? Math.min(k, (1 - u) * 4) : 0
  e.style.transform = `translate(${clamp(p.x, r.x + 90, r.x + r.w - 90)}px,${clamp(p.y, r.y + 70, r.y + r.h - 70)}px) translate(-50%,-100%) scale(${.6 + k * .4 + Math.sin(k * Math.PI) * .18})`
}
// The names of the others, over their balls.
function names(c, shown) {
  const l = set.tags && stage === 'play' && seats.length > 1 ? seats.filter(s => s !== c.seat && shown[s.i]) : [], kids = c.tags.children
  while (kids.length > l.length) kids[kids.length - 1].remove()
  while (kids.length < l.length) c.tags.append(el('span'))
  l.forEach((s, k) => { const p = c.at(s.ball.x, s.ball.y + .16, s.ball.z), e = kids[k], r = c.eye.rect, ok = p.front && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h; if (e.textContent !== s.player.name) e.textContent = s.player.name; e.style.visibility = ok ? '' : 'hidden'; if (ok) e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)` })
}
function list() {
  const many = seats.length > 1, holes = round.rules.score === 'holes'
  const mark = i => el('i', { style: `background:${COLORS[round.players[i].ink]}` }), sum = i => round.cards[i].length ? el('small', {}, holes ? `${round.won(i)} won` : signed(round.versus(i))) : null
  $('who').replaceChildren(...round.order.map(i => el('li', { className: `${seats[i] === lead && many && !together() ? 'now' : ''} ${round.done[i] ? 'off' : ''}` }, mark(i), many ? round.players[i].name : 'Strokes', el('span', {}, String(round.strokes[i])), sum(i))))
  $('who').hidden = split
  for (const c of screens) if (c.own) c.mine.replaceChildren(mark(c.own.i), `${c.own.player.name}: ${round.strokes[c.own.i]}`, sum(c.own.i) || '')
}
function hud() {
  if (!round) return
  for (const c of screens) {
    const s = c.seat, free = !!c.eye.free, on = stage === 'play'
    c.dom.classList.toggle('free', on && !free && (s.free || s.mode === 'bot' && !!s.wait.plan))
    c.bAbove.classList.toggle('on', !!s?.above); c.bRead.classList.toggle('on', c.eye.reads); c.bFree.classList.toggle('on', free)
    c.bUndo.hidden = !on || !mayUndo(s)
    const k = c.input.kind, two = keysOf(c.n - 1) === 'right' && split
    c.hint.textContent = !on ? '' : free ? k === 'pad' ? 'Sticks to look and move, B to go back' : k === 'keys' ? `${two ? 'M' : 'F'} to go back` : k === 'touch' ? 'One finger looks, two fingers move' : 'Drag to look, wheel or keys to move' : s.mode === 'done' && !round.over ? 'Done. The others still play' : ''
    meter(c)
  }
}
function meter(c) {
  const s = c.seat, e = c.power, l = s?.last
  if (!s) return
  e.style.setProperty('--p', s.power); c.was.hidden = l === undefined; if (l !== undefined) c.was.style.left = l * 100 + '%'
  e.lastElementChild.textContent = Math.round(s.power * 100); e.setAttribute('aria-valuenow', Math.round(s.power * 100))
}

function close() { if (sheet) { sheet = null; $('sheet').hidden = true; $('sheet').replaceChildren(); hud() } }
// back: what B or Esc does there.
function open(title, back, wide, ...kids) {
  sheet = { back }
  $('sheet').style.setProperty('--wide', wide)
  $('sheet').replaceChildren(el('div', {}, title ? el('h2', {}, title) : null, ...kids)); $('sheet').hidden = false
  for (const c of screens) c.input.cancel()
  hud(); menu.at = null
  if (menu.uses || screens.some(c => c.input.kind === 'pad') || far) setTimeout(() => { const f = $('sheet').querySelector('.main'); if (f) menu.take(f) }, 30)
}
const button = (text, f, main = false) => el('button', { className: main ? 'main' : '', onclick: () => { play('tap'); f() } }, text)

function table() {
  const heads = el('tr', {}, el('th', {}, 'Hole')), pars = el('tr', { className: 'par' }, el('th', {}, 'Par')), h = round.hole
  round.pars.forEach((p, i) => { heads.append(el('td', { className: i === h ? 'at' : '' }, String(i + 1))); pars.append(el('td', { className: i === h ? 'at' : '' }, String(p))) })
  const holes = round.rules.score === 'holes'
  if (holes) { heads.append(el('td', {}, 'Won')); pars.append(el('td')) }
  heads.append(el('td', {}, 'Sum')); pars.append(el('td', {}, String(round.pars.reduce((a, b) => a + b, 0))))
  const rows = round.ranking().map(({ i, total, versus, won }) => {
    const r = el('tr', {}, el('th', {}, el('i', { style: `background:${COLORS[round.players[i].ink]}` }), round.players[i].name))
    round.pars.forEach((p, k) => { const n = round.cards[i][k]; r.append(el('td', { className: `${k === h ? 'at' : ''} ${n === 1 ? 'one' : n < p ? 'under' : n > p ? 'over' : ''}` }, n === undefined ? '' : String(n))) })
    if (holes) r.append(el('td', { className: 'sum' }, String(won)))
    r.append(el('td', { className: 'sum' }, total ? `${total} (${signed(versus)})` : ''))
    return r
  })
  return el('div', { className: 'cards' }, el('table', {}, el('thead', {}, heads), el('tbody', {}, pars, ...rows)))
}
const width = () => `${Math.max(400, 210 + course.count * 30)}px`
function card(next = false) {
  if (!next && stage !== 'card') return open('Scorecard', close, width(), table(), button('Back', close, true))
  const top = round.ranking(), first = top.filter(o => o.place === 1), many = round.players.length > 1, n = round.players[first[0].i].name
  if (course.no !== undefined) {
    const { news } = round, l = holes(course.place, course.level, course.long), next = l[course.no + 1], my = top.find(o => !round.players[o.i].bot), n = my?.total, m = news ? medal(news.n, hole.par) : 0
    return open(`Level ${course.no + 1}: ${hole.name}`, quit, '420px', many ? table() : el('p', { className: 'text' }, `${n} ${n === 1 ? 'stroke' : 'strokes'}, par ${hole.par}`),
      el('p', { className: 'text' }, news ? el('i', { className: `medal m${m}` }) : null, news ? news.was ? `A new record. Before it was ${news.was}` : `${MEDALS[m]}. Done for the first time` : records.best(course.hole) ? `The record is ${records.best(course.hole)}` : 'Not done yet'),
      el('div', { className: 'stack' }, next && records.best(course.hole) ? button('Next level', () => enter(course.place, course.level, course.long, course.no + 1), true) : null, button('Again', () => start(course, round.players), !(next && records.best(course.hole))), button('All levels', quit)))
  }
  if (course.hole) return open(null, quit, width(), table(), el('div', { className: 'stack' }, button('Another one like it', () => practise(course.hole.kind, course.hole.seed), true), button('Same hole again', () => start(course, round.players)), button('Other holes', () => { quit(); tries(); $('menu').scrollTop = 0 }), button('Menu', quit)))
  play('over')
  open(!many ? `${top[0].total} strokes, ${signed(top[0].versus)}` : first.length > 1 ? 'A draw' : n === 'You' ? 'You win' : `${n} wins`, quit, width(), table(),
    el('p', { className: 'text' }, round.record ? 'A new record for this course. ' : !fair() && round.players.some(p => !p.bot) ? 'With easier rules, or a hole skipped after a stroke, a round is no record. ' : '', `Code of this course: ${codeOf(course)}`),
    el('div', { className: 'stack' }, button('New course', () => start(fresh(course, records), round.players), true), button('Same course again', () => start(course, round.players)), button('Menu', quit)))
}
function pause() {
  if (sheet || !round) return
  open('Pause', close, '340px', el('div', { className: 'stack' }, button('Go on', close, true), course.hole ? button('Start again', () => start(course, round.players)) : null, course.no === undefined || holes(course.place, course.level, course.long)[course.no + 1] ? button(course.no !== undefined ? 'Skip to the next level' : 'Skip this hole', skip) : null, button('Scorecard', () => { close(); card() }), button('Settings', () => { open(null, () => { close(); pause() }, '430px', ...settings(() => { close(); pause() })) }), button('How to play', () => open('How to play', () => { close(); pause() }, '430px', how(), button('Back', () => { close(); pause() }, true))),
    button(course.no !== undefined ? 'All levels' : 'Give up the round', quit)), el('p', { className: 'about' }, `${course.place === TOUR ? 'Tour' : PLACES[course.place].name}, ${LEVELS[course.level].name}, ${(LONGS[course.long]?.name || 'Mixed').toLowerCase()} holes. ${course.hole ? hole.name : `Code: ${codeOf(course)}`}`), foot())
}

// ---- the menu

const pick = (label, all, now, f) => el('div', { className: 'row' }, el('span', {}, label), el('div', { className: all.length > 6 ? 'pick many' : 'pick', role: 'group', 'aria-label': label }, ...all.map(([v, name]) => { const b = button(name, () => f(v)); b.setAttribute('aria-pressed', v === now); return b })))
function draw(...kids) {
  // The same button stays chosen when the page is drawn anew.
  const l = [...$('pages').querySelectorAll('button,input')], i = l.indexOf(document.activeElement)
  $('pages').className = page; document.body.classList.toggle('levels', page === 'levels')
  $('pages').replaceChildren(...kids.filter(Boolean))
  if (i >= 0) $('pages').querySelectorAll('button,input')[i]?.focus({ preventScroll: true })
}
let page = 'home'
const leave = () => { if (page === 'level') levels(); else if (page !== 'home') home() }
function home() {
  page = 'home'
  const change = o => { const place = set.place; Object.assign(set, o); if (set.people + set.bots < 1) set.people = 1; save(); home(); if (set.place !== place || 'long' in o) showcase() }
  const count = (label, k, min, max) => el('div', { className: 'row' }, el('span', {}, label), el('div', { className: 'step' }, ...[-1, 0, 1].map(d => d ? Object.assign(button(d < 0 ? '−' : '+', () => change({ [k]: clamp(set[k] + d, min, max) })), { ariaLabel: `${d < 0 ? 'Fewer' : 'More'}: ${label}` }) : el('b', {}, String(set[k])))))
  const best = set.best[`v5 ${set.place} ${set.level} ${set.count} ${set.long}`]
  draw(
    pick('Place', [...SPOTS.map(k => [k, PLACES[k].name]), [TOUR, 'Tour']], set.place, place => change({ place })),
    el('div', { className: 'row' }, pick('Difficulty', LEVELS.map((l, i) => [i, l.name]), set.level, level => change({ level })), el('p', { className: 'about' }, LEVELS[set.level].about)),
    pick('Aiming line', LINES.map((l, i) => [i, l.name]), set.line, line => change({ line })),
    pick('Holes', LENGTHS.map(n => [n, String(n)]), set.count, n => change({ count: n })),
    el('div', { className: 'row' }, pick('Hole length', [...LONGS.map((l, i) => [i, l.name]), [MIXED, 'Mixed']], set.long, long => change({ long })), el('p', { className: 'about' }, LONGS[set.long]?.about || 'Some of each length')),
    el('div', { className: 'two' }, count('Players', 'people', set.bots ? 0 : 1, 6), count('Computer players', 'bots', 0, 3)),
    set.bots ? pick('Computer plays', BOTS.map((b, i) => [i, b.name]), set.foe, foe => change({ foe })) : null,
    set.people + set.bots > 1 ? el('div', { className: 'row' }, pick('Turns', TURNS, set.turns, turns => change({ turns })), set.turns === 'all' && set.people > 1 ? el('p', { className: 'about' }, set.people > MOST ? `At once at most ${MOST} can play here, so everyone takes turns.` : 'Everyone has a part of the screen: with a controller each, on the screen itself, or two on the keys.') : null) : null,
    el('div', { className: 'acts' }, button('Play', () => start(fresh({ place: set.place, level: set.level, count: set.count, long: set.long }, records)), true), button('Levels', () => { levels(); $('menu').scrollTop = 0 }), button('Practice', () => { tries(); $('menu').scrollTop = 0 }), button('Rules', () => { rules(); $('menu').scrollTop = 0 }), button('Players', () => { crew(); $('menu').scrollTop = 0 }), button('How to play', helps), button('Settings', () => { page = 'settings'; draw(...settings(home)) })),
    el('p', { className: 'about' }, `${best !== undefined ? `Your best here: ${best} strokes. ` : ''}Every hole comes once, then they are shuffled`),
    foot()
  )
}
function rules() {
  page = 'rules'
  const plain = Object.entries(PLAIN).every(([k, v]) => set[k] === v)
  draw(el('h2', {}, 'Rules'), ...RULING.map(([k, name, all, about]) => el('div', { className: 'row' }, pick(name, all, set[k], v => { set[k] = v; save(); rules() }), about ? el('p', { className: 'about' }, about) : null)),
    el('div', { className: 'acts' }, button('Back', home, true), plain ? null : button('Usual rules', () => { Object.assign(set, PLAIN); save(); rules() })))
}
// Names, and colours, of which each is there once.
function crew() {
  page = 'crew'
  const take = (i, c) => { const all = Array.from({ length: 6 }, (_, k) => paint(k)), k = all.indexOf(c); if (k >= 0) all[k] = all[i]; all[i] = c; set.paint = all; save(); crew() }
  draw(el('h2', {}, 'Players'), ...Array.from({ length: Math.max(1, set.people) }, (_, i) => el('div', { className: 'row' },
    el('input', { className: 'name', maxLength: 12, placeholder: called(i), value: set.who[i] || '', autocomplete: 'off', spellcheck: false, 'aria-label': `Name of player ${i + 1}`, oninput: e => { set.who = Array.from({ length: 6 }, (_, k) => k === i ? e.target.value : set.who[k] || ''); save() } }),
    el('div', { className: 'inks', role: 'group', 'aria-label': `Ball of player ${i + 1}` }, ...COLORS.map((c, k) => { const b = button('', () => take(i, k)); b.style.background = c; b.setAttribute('aria-pressed', paint(i) === k); b.setAttribute('aria-label', INKS[k]); return b })))),
    button('Back', home, true))
}
const INKS = ['White', 'Red', 'Blue', 'Yellow', 'Violet', 'Green', 'Orange', 'Pink', 'Grey']
// All the holes there are, with what one has done on each.
let at = null, draws_ = 0
const enter = (place, level, long, no) => { const h = holes(place, level, long)[no]; start({ place, level, long, count: 1, seed: h.seed, hole: h, no }) }
const dot = m => el('i', { className: `medal m${m}` })
function levels(chosen) {
  page = 'levels'
  at ||= { place: SPOTS.includes(set.place) ? set.place : SPOTS[0], level: set.level, long: set.long < LONGS.length ? set.long : 1 }
  const { place, level, long } = at, l = holes(place, level, long), go = o => { Object.assign(at, o); levels() }
  const sum = (ps, ls, ns) => { const o = { all: 0, done: 0, medals: [0, 0, 0, 0, 0] }; for (const p of ps) for (const v of ls) for (const n of ns) { const t = records.tally(holes(p, v, n)); o.all += t.all; o.done += t.done; t.medals.forEach((m, i) => o.medals[i] += m) } return o }
  const V = [...LEVELS.keys()], N = [...LONGS.keys()], total = sum(SPOTS, V, N), here = records.tally(l), of_ = (name, o) => `${name} ${o.done}/${o.all}`, next = l.findIndex(h => !records.best(h))
  const tiles = l.map((h, i) => {
    const best = records.best(h), m = medal(best, h.par), c = el('canvas'), b = el('button', { className: 'tile', onclick: () => { play('tap'); level_(i) } }, c, el('b', {}, String(i + 1)), m ? dot(m) : null, el('small', {}, best ? `${best} / par ${h.par}` : `Par ${h.par}`))
    b.setAttribute('aria-label', `Level ${i + 1}, ${KINDS[h.kind].name}, par ${h.par}, ${m ? `${MEDALS[m]}, best ${best}` : 'not done'}`)
    return b
  })
  draw(el('h2', {}, 'Levels'),
    el('p', { className: 'text sums' }, `${total.done} of ${total.all} done`, ...[4, 3, 2, 1].map(m => el('span', {}, dot(m), `${total.medals[m]} ${MEDALS[m].toLowerCase()}`))),
    pick('Place', SPOTS.map(p => [p, of_(PLACES[p].name, sum([p], V, N))]), place, place => go({ place })),
    pick('Difficulty', V.map(v => [v, of_(LEVELS[v].name, sum([place], [v], [long]))]), level, level => go({ level })),
    pick('Hole length', N.map(n => [n, of_(LONGS[n].name, sum([place], [level], [n]))]), long, long => go({ long })),
    el('div', { className: 'acts' }, next >= 0 ? button(here.done ? `Go on with level ${next + 1}` : 'Start with level 1', () => enter(place, level, long, next), true) : null, button('Back', home, next < 0)),
    el('div', { className: 'tiles' }, ...tiles))
  if (chosen !== undefined && tiles[chosen]) { tiles[chosen].focus({ preventScroll: true }); tiles[chosen].scrollIntoView({ block: 'center' }) }
  // A few of the small maps in each picture, so that nothing stands still.
  const mine = ++draws_
  let i = 0
  const some = () => { const t = performance.now(); while (i < l.length && performance.now() - t < 8) { map(tiles[i].firstChild, l[i], 104, 70); i++ } if (i < l.length && page === 'levels' && mine === draws_) setTimeout(some) }
  some()
}
// One of them, closer.
function level_(i) {
  page = 'level'
  const { place, level, long } = at, l = holes(place, level, long), h = l[i], best = records.best(h), m = medal(best, h.par), c = el('canvas', { className: 'map' }), top = records.list(h), n = records.plays(h)
  const goals = [[1, 'Get it in'], [2, `${h.par} strokes`], ...(h.par > 2 ? [[3, `${h.par - 1} or fewer`]] : []), [4, '1 stroke']]
  draw(el('h2', {}, `Level ${i + 1}: ${KINDS[h.kind].name}`),
    el('p', { className: 'about' }, `${PLACES[place].name}, ${LEVELS[level].name}, ${LONGS[long].name.toLowerCase()}. Par ${h.par}. ${n ? `Played ${n === 1 ? 'once' : `${n} times`}` : 'Not played yet'}`), c,
    el('div', { className: 'goals' }, ...goals.map(([k, text]) => el('span', { className: m >= k ? 'got' : '' }, dot(k), `${MEDALS[k]}: ${text}`))),
    el('div', { className: 'stack' }, el('h3', {}, 'Records'), top.length ? el('ol', { className: 'top' }, ...top.map(([s, who, day]) => el('li', {}, el('b', {}, String(s)), el('span', {}, who), el('small', {}, day)))) : el('p', { className: 'about' }, 'None yet')),
    el('div', { className: 'acts' }, button('Play', () => enter(place, level, long, i), true), i ? button('Previous', () => level_(i - 1)) : null, i + 1 < l.length ? button('Next', () => level_(i + 1)) : null, button('All levels', () => levels(i))))
  map(c, h, 420, 230)
  $('menu').scrollTop = 0
  if (menu.uses) menu.take($('pages').querySelector('.main'))
}
function tries() {
  page = 'tries'
  draw(el('h2', {}, 'Practice'),
    pick('Hole length', [...LONGS.map((l, i) => [i, l.name]), [MIXED, 'Mixed']], set.long, long => { set.long = long; save(); tries() }),
    // Each place has holes of its own.
    pick('Place', [...SPOTS.map(p => [p, PLACES[p].name]), [TOUR, 'All']], set.place, place => { set.place = place; save(); tries() }),
    el('div', { className: 'kinds' }, ...Object.entries(KINDS).filter(([k]) => set.place === TOUR || PLACES[set.place].kinds[k]).map(([k, { name }]) => button(name, () => practise(k)))), button('Back', home, true))
}
const HOW = [
  ['Fingers or mouse', [['Drag anywhere', 'Aim'], ['Pull back from the ball, let go', 'Strike. Further back is harder'], ['Pinch or wheel', 'Closer or further away'], ['Hold while it rolls', 'Faster'], ['Free camera', 'Drag to look, two fingers or the wheel to move']]],
  ['Controller', [['Left stick', 'Aim to the sides, power up and down'], ['A or RT', 'Strike, hold for faster'], ['LT', 'Aim slowly'], ['Cross', 'A tiny bit at a time'], ['LB, RB', 'Power in big steps'], ['Right stick', 'Look around'], ['Press the right stick', 'Back behind the ball, towards the cup'], ['Y, X', 'From above, slopes'], ['View, Menu', 'Scorecard, pause'], ['Press the left stick', 'Free camera: sticks, LT and RT'], ['B', 'Take a stroke back, if the rules allow it']]],
  ['Keys', [['← →, ↑ ↓', 'Aim, power'], ['Shift', 'Finer'], ['Space', 'Strike, hold for faster'], ['V, R, C, Tab', 'From above, slopes, towards the cup, scorecard'], ['F', 'Free camera: the same keys, Q and E for down and up'], ['Z', 'Take a stroke back, if the rules allow it'], ['Two on the keys', 'W A S D and Space, arrows and Enter']]]
]
function how() {
  const { input } = screens[0], k = input.kind === 'pad' || pads().length ? 1 : phone || input.kind === 'touch' ? 0 : -1, l = k >= 0 ? [HOW[k], ...HOW.filter((_, i) => i !== k && !(phone && i === 2))] : HOW
  return el('div', { className: 'stack' }, el('p', { className: 'text' }, `Get the ball into the cup with as few strokes as you can. Off the course ${set.out ? 'costs one stroke more' : 'the stroke counts, but nothing more'}${set.limit === 'none' ? '' : `, and after ${set.limit === 'tight' ? 'twice the par' : `${LIMIT} (more on a hole with a high par)`} the ball is picked up`}. A ball that is too fast jumps over the cup.`),
    ...l.map(([name, rows]) => el('table', { className: 'how' }, el('caption', { style: 'text-align:left;font-weight:750;padding:4px 0' }, name), el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, c))))))))
}
function helps() { page = 'how'; draw(el('h2', {}, 'How to play'), how(), button('Back', home, true)); $('menu').scrollTop = 0 }
function settings(back) {
  // The page is drawn anew, but stays where it was scrolled to.
  const again = () => { save(); apply(); const l = settings(back), at = () => round ? $('sheet').firstElementChild : $('menu'), y = at().scrollTop, i = [...at().querySelectorAll('button,input')].indexOf(document.activeElement); if (round) open(null, sheet.back, '430px', ...l); else draw(...l); at().scrollTop = y; if (round && i >= 0) at().querySelectorAll('button,input')[i]?.focus({ preventScroll: true }) }
  const line = (label, ...kids) => el('div', { className: 'set' }, el('span', {}, label), ...kids)
  const yes = (label, k, then) => { const b = button(set[k] ? 'On' : 'Off', () => { set[k] = !set[k]; again(); then?.() }); b.setAttribute('aria-pressed', !!set[k]); b.setAttribute('aria-label', label); return line(label, b) }
  const slide = (label, k, min, max, step, then) => line(label, el('input', { type: 'range', min, max, step, value: set[k], ariaLabel: label, oninput: e => { set[k] = +e.target.value; save(); apply() }, onchange: () => then?.() }))
  const part = (name, ...kids) => el('section', { className: 'stack part' }, el('h3', {}, name), ...kids.filter(Boolean)), knock = () => play('wall', .7)
  const sharp = pick('Picture quality', [['auto', 'Automatic'], ['high', 'High'], ['low', 'Low, faster']], set.sharp, v => { set.sharp = v; again() })
  const code = el('input', { className: 'code', maxLength: 40, placeholder: 'Code', autocomplete: 'off', spellcheck: false, 'aria-label': 'Code of a course' }), says = el('p', { className: 'about' })
  const go = () => { const c = courseOf(code.value); if (c) start(c); else says.textContent = 'There is no course with this code' }
  code.addEventListener('keydown', e => { if (e.key === 'Enter') go() })
  return [el('h2', {}, 'Settings'),
    part('Sound', yes('Sound', 'sound'), ...(set.sound ? [slide('Volume', 'loud', 0, 1, .05, knock), slide('Ball and obstacles', 'effects', 0, 1, .05, knock), slide('Wind', 'around', 0, 1, .05)] : [])),
    part('Vibration', yes('Vibration (phone and controller)', 'vibrate', () => rumble(.6, 120))),
    part('Controls', slide('Aiming speed', 'sens', .3, 2.2, .1), yes('Up and down the other way round', 'flip'), yes('Controller: strike with the right stick', 'swing'), slide('Controller: dead zone', 'dead', .04, .35, .01)),
    part('Picture', sharp, yes('Shadows', 'shadows'), yes('Trail behind the ball', 'trail'), canWide ? line('The whole screen', wideButton()) : null),
    // Nothing of this changes how a ball rolls.
    part('Weather and light', pick('In the air', [[0, 'Nothing'], [.4, 'A little'], [1, 'Normal'], [2, 'A lot']], set.air, v => { set.air = v; again() }), ...(set.air ? [yes('Falling snow', 'snow'), yes('Rain', 'rain'), yes('Petals, dust, sparks and the like', 'motes')] : []), yes('Holes at night and at dusk', 'dusk', () => { if (hole) { view.hole(hole); view.players(seats.map(s => s.player.ink)) } })),
    part('Camera', slide('Distance', 'far', .6, 1.8, .1, () => { for (const c of screens) c.eye.zoom = set.far }), yes('Controller: swings back when the right stick is let go', 'spring'), set.spring ? null : yes('Controller: keeps its angle and height for the next stroke', 'keep'), yes('Turns with the rolling ball', 'follow'), yes('Fly over each hole first', 'fly')),
    part('Easier to see', yes('Mark over the cup', 'mark'), yes('Thick line around the balls', 'ring'), yes('Names over other balls', 'tags'), yes('Large text and buttons', 'big'), yes('Thick aiming line', 'fat'), pick('Colour of the aiming line', [['#ffffff', 'White'], ['#ffe600', 'Yellow'], ['#00e5ff', 'Light blue'], ['#ff4fa3', 'Pink'], ['#000000', 'Black']], set.ink, v => { set.ink = v; again() })),
    part('Game', pick('Speed of the game', [[.5, 'Half'], [.75, 'Slower'], [1, 'Normal']], set.pace, v => { set.pace = v; again() }), pick('Aiming line', LINES.map((l, i) => [i, l.name]), set.line, v => { set.line = v; stale(); again() }), pick('Computer plays', BOTS.map((b, i) => [i, b.name]), set.foe, v => { set.foe = v; again() }), yes('Show results over the cup', 'names'), ...(round ? [] : [line('Play a course by its code', el('div', { className: 'acts' }, code, button('Play', go))), says])),
    el('div', { className: 'acts' }, button('Back', back, true), button('Reset settings', () => { Object.assign(set, PREFS); again() }))]
}
// Full screen, if the browser lets us: it asks for a real click or key, and a
// controller is none to it. Then the next click or key does it.
const root = document.documentElement, whole = () => !!(document.fullscreenElement || document.webkitFullscreenElement)
const canWide = !!(root.requestFullscreen || root.webkitRequestFullscreen) && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !navigator.standalone
let wants = false
async function full() {
  wants = false
  const on = !whole()
  try {
    if (!on) return void await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else root.webkitRequestFullscreen()
  } catch { wants = on; widened(); return }
  // Escape then only pauses.
  try { await navigator.keyboard?.lock?.(['Escape']) } catch { }
}
const wideName = () => wants ? 'Now click or press a key' : whole() ? 'Leave full screen' : 'Full screen'
const wideButton = () => { const b = button(wideName(), full); b.classList.add('wide'); return b }
function widened() { if (!whole()) navigator.keyboard?.unlock?.(); for (const b of document.querySelectorAll('.wide')) b.textContent = wideName() }
for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, widened)
for (const t of ['pointerup', 'keydown']) addEventListener(t, e => { if (wants && e.isTrusted && e.code !== 'Escape' && !e.target.closest?.('.wide')) full() }, true)
// Under the menu and the pause, as in the other games.
const foot = () => el('footer', {}, el('a', { href: '../' }, 'Front page'), canWide ? wideButton() : null)

// Behind the menu one flies around some hole of the place.
function showcase() {
  const p = set.place === TOUR ? SPOTS[Math.random() * SPOTS.length | 0] : set.place, l = plan({ place: p, level: 1, count: 9, long: set.long, seed: anySeed() })
  load(l.find(h => ['leap', 'mill', 'loop', 'rail', 'tower', 'draw', 'overpass', 'bridge', 'uturn', 'tunnel', 'islands', 'switchback', 'coaster', 'pond', 'crossing', 'maze', 'plateau', 'meadow', 'cart', 'helix', 'rooms', 'deck', 'cascade', 'rink', 'bob', 'crater', 'wells', 'moons', 'gatehouse', 'chess', 'pier', 'ring', 'floes', 'slalom'].includes(h.kind)) || l[0]); demo = 0
  view.line([])
}

// ---- one picture after the other

const menu = new Menu({
  root: () => sheet ? $('sheet') : $('menu'),
  back: () => { play('tap'); if (sheet) sheet.back(); else leave() },
  turn: d => { if (sheet) return; if (page === 'levels') { at.level = clamp(at.level + d, 0, LEVELS.length - 1); levels(); return } if (page !== 'home') return; set.level = clamp(set.level + d, 0, LEVELS.length - 1); save(); home() },
  go: () => { if (sheet) { if (round && stage !== 'card') close(); else $('sheet').querySelector('.main')?.click() } else if (page === 'home' || page === 'level') $('pages').querySelector('.main').click() }
})
keep(() => !!round && !sheet)

// Where the ball would go, as far as one wants to see it.
const ghost = new Ball({ near() { } }, 0, 0, 0)
function preview(s) {
  const l = LINES[set.line], pts = [], a = s.aim + (s.pulled?.a || 0), b = s.ball
  hole.at(clock); ghost.hole = hole; ghost.still = true; ghost.put(b.x, b.y, b.z).strike(a, speedOf(Math.max(s.power, .01)))
  let far = 0, last = 0, hits = 0, x = b.x, z = b.z
  for (let i = 0; i < 2400 && ghost.state === 'rolls' && far < l.far && hits <= l.hits; i++) {
    ghost.step(0, w => { if (w === 'wall' || w === 'kick') hits++ })
    far += Math.hypot(ghost.x - x, ghost.z - z); x = ghost.x; z = ghost.z
    if (far - last > Math.max(.1, l.far / 40)) { last = far; pts.push([ghost.x, ghost.y, ghost.z]) }
  }
  view.line(pts)
}

let was = performance.now(), left = 0
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(.1, (now - was) / 1000)
  was = now
  tick(dt, now)
}
function tick(dt, now) {
  if (!round || sheet) menu.frame(now)
  else menu.was = Array(17).fill(true)
  for (const c of [...screens]) { c.input.frame(dt); if (c.kind !== c.input.kind) { c.kind = c.input.kind; if (round) hud() } }
  if (round && !sheet) game(dt)
  else if (!round) { clock += dt; demo += dt; const a = demo * .09 + 1, w = view.above(a), k = .74, side = innerWidth > 760 ? -.16 : 0; for (const i of ['x', 'y', 'z']) view.eye[i] = w['t' + i] + (w[i] - w['t' + i]) * k; view.eye.y *= .72; const d = Math.hypot(w.x - w.tx, w.z - w.tz) * side * 2; view.eye.tx = w.tx + Math.sin(a) * -d; view.eye.ty = 0; view.eye.tz = w.tz + Math.cos(a) * d }
  if (!hole) return
  const quick = seats.filter(s => s.rolls && s.ball.on).sort((a, b) => b.ball.speed - a.ball.speed)[0]
  around(hole.place); rolling(quick && !sheet ? quick.ball.speed : 0, quick?.ball.ground)
  seats.forEach((s, i) => { if (s.ball) view.put(i, s.ball.x, s.rolls ? s.ball.y : lies(s.ball), s.ball.z) })
  const panes = seen().map(c => ({ at: c.eye, ball: round && !(c.watch || c.seat).above ? (c.watch || c.seat).ball : null, seen: seats.map(s => shows(s, c)) }))
  view.frame(now / 1000, clock, dt, panes)
  seen().forEach((c, k) => { names(c, panes[k].seen); rise(c, dt); if (round) guide(c) })
  view.pace(dt, set.sharp === 'auto')
}
// How high a ball lies that does not roll: what is below it may lean from side to side.
function lies(b) { if (!hole.moves?.length || b.state === 'in' || b.state === 'out') return b.y; hole.at(clock); return hole.floor(b.x, b.z, b.y - BALL, UNDER, .3) && UNDER.p.move ? UNDER.y + BALL : b.y }
const UNDER = {}
// Which balls one sees. Two in the same place would only flicker.
function shows(s, c) {
  const me = c.watch || c.seat
  if (!s.ball || round.done[s.i] && s.mode !== 'rest') return false
  return s === me || s.away && !(me?.ball && !round.done[me.i] && Math.hypot(s.ball.x - me.ball.x, s.ball.z - me.ball.z) < (set.hit ? .03 : .1))
}
let slow = 0
// Whether a ball is by the cup, and as high as it.
const by = (b, d) => !b.pipe && Math.hypot(b.x - hole.cup.x, b.z - hole.cup.z) < d && Math.abs(b.y - hole.cup.y) < .25
function game(dt) {
  if (stage === 'play') play_(dt)
  if (stage === 'fly') { left += dt; while (left >= STEP) { left -= STEP; clock += STEP } u += dt / (4.2 + view.wide * .12); if (u >= 1) go() }
  if (!round) return
  for (const c of seen()) { view.at = c.eye; camera(c, dt) }
  view.at = seen()[0].eye
}
function play_(dt) {
  // It also goes faster while the balls only creep, or wait for something to pass.
  // But not while someone aims, who may wait for the right moment.
  const rolls = seats.filter(s => s.rolls), aims = seats.some(s => s.mode === 'aim'), done = seats.every(s => s.bot || s.mode === 'done') && seats.some(s => !s.bot)
  // Nor by the cup, where one wants to see it.
  slow = rolls.length && rolls.every(s => s.ball.speed < .16 && !by(s.ball, .5)) ? slow + dt : 0
  const fast = aims || !rolls.length && !done ? 1 : Math.max(seen().some(c => c.input.fast) || done ? 3 : 1, slow > .7 ? 4 : 1)
  // The mills turn all the time, and the balls roll in the same small steps.
  left += dt * fast * set.pace
  while (left >= STEP) {
    left -= STEP; clock += STEP
    for (const s of seats) if (s.rolls) s.ball.step(clock, s.says)
    if (set.hit) bumps()
    for (const s of seats) if (s.ball && s.moves && !s.rolls) { s.moves = false; ended(s) } else s.moves = s.rolls
    if (!round || stage !== 'play') return
  }
  for (const s of seats) {
    if (s.mode === 'rest') { s.wait.left -= dt; if (s.wait.left <= 0) after(s) }
    if (!round || stage !== 'play') return
    if (s.mode === 'aim' && set.shot && !s.rolls && (s.left -= dt) <= 0) late(s)
  }
  const bots = seats.filter(s => s.mode === 'bot' && !s.rolls), thinks = bots.filter(s => !s.wait.plan).length
  for (const s of bots) bot(s, dt, 7 / Math.max(1, thinks))
}
// Balls that meet. One that has not left the tee yet is not in the way.
function bumps() {
  const l = seats.filter(s => s.away && s.ball && (s.rolls || s.ball.state === 'still') && !round.done[s.i])
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j]
    if (!a.rolls && !b.rolls) continue
    const lay = [a, b].filter(s => !s.rolls).map(s => [s, { x: s.ball.x, y: s.ball.y, z: s.ball.z }]), v = meet(a.ball, b.ball)
    if (!v) continue
    for (const [s, at] of lay) { s.pushed = at; s.moves = true; loose(s.ball, l.filter(o => o !== a && o !== b).map(o => o.ball)); of(s)?.input.cancel(); hud() }
    if (v > .12) play('knock', clamp(v / 4, .15, 1))
    for (const s of [a, b]) if (v > .5) rumble(s, Math.min(.6, v * .12), 60)
  }
}
function camera(c, dt) {
  const { eye } = c, s = c.seat
  if (stage === 'fly') return view.fly(clamp(u, 0, 1), s.ball, s.aim)
  // Who is done watches one of the others.
  c.watch = stage === 'play' && s.mode === 'done' ? (c.watch && !round.done[c.watch.i] ? c.watch : seats.find(o => !round.done[o.i] && !o.bot && o.ball) || seats.find(o => !round.done[o.i] && o.ball)) || null : null
  const w = c.watch || s, b = w.ball, aims = w.mode === 'aim' || w.mode === 'bot', line = w === s && (s.free || s.mode === 'bot' && s.wait.plan && !s.rolls)
  if (line && (s.dirty || !eye.pts.length)) { preview(s); s.dirty = false } else if (!line && eye.pts.length) { view.line([]); s.dirty = true }
  view.trail(b, set.trail && w.rolls && b.speed > .9)
  c.late.textContent = s.mode === 'aim' && set.shot ? String(Math.ceil(s.left)) : ''; c.late.classList.toggle('soon', s.left < 6)
  if (eye.free) return view.go(view.freed(), dt, 14)
  if (stage === 'card') return view.go(view.above(s.aim), dt, 1.2)
  if (s.above) return view.go(view.above(s.topYaw), dt, 5)
  if (aims && !w.rolls) eye.yaw += turn(eye.yaw, w.aim) * (1 - Math.exp(-dt * 16))
  else if (!b.pipe && set.follow) { const v = Math.hypot(b.vx, b.vz); if (v > .5 && w.rolls) eye.yaw += turn(eye.yaw, Math.atan2(b.vz, b.vx)) * (1 - Math.exp(-dt * clamp(v * .45, .3, 1.5))) }
  // A ball that comes to the cup slowly enough to drop: closer, and with both in the middle.
  const want = view.aimed(b, eye.yaw), near = w.rolls && set.follow && by(b, 1.3) && b.speed < 2.4; eye.near = (eye.near || 0) + ((near ? 1 : 0) - (eye.near || 0)) * (1 - Math.exp(-dt * (near ? 3.5 : 2)))
  if (eye.near > .01) { const k = eye.near, cup = hole.cup; want.tx += ((b.x + cup.x) / 2 - want.tx) * k; want.tz += ((b.z + cup.z) / 2 - want.tz) * k; for (const i of ['x', 'y', 'z']) want[i] += (want['t' + i] - want[i]) * k * .3 }
  view.go(want, dt, aims ? 11 : 6)
}
// The computer thinks a little in each picture, turns, waits, and strikes.
function bot(s, dt, ms) {
  const { wait } = s
  if (!wait.plan) {
    const t = performance.now()
    while (performance.now() - t < ms) { const r = wait.think.next(); if (r.done) { wait.plan = s.mind.slip(r.value); s.dirty = true; hud(); break } }
    return
  }
  const { a, p, t } = wait.plan, d = turn(s.aim, a), c = of(s)
  // The time it found good may be over by now: then once more around.
  if (wait.turned === undefined && clock > t - .9) { wait.turned = 0; if (hole.movers.length) { let w = t; while (w < clock + 1) w += hole.period; wait.plan.t = hole.movers.length === 1 ? w : clock + 1 } else wait.plan.t = clock + 1 }
  wait.turned ??= 0
  s.aim += d * (1 - Math.exp(-dt * 6)); s.power += (p - s.power) * (1 - Math.exp(-dt * 6)); s.dirty = true; if (c) meter(c)
  if (clock >= wait.plan.t && Math.abs(d) < .01) { s.aim = a; s.power = p; strike(s, a, p) }
}

for (const t of ['pointerdown', 'keydown']) addEventListener(t, unlock, true)
addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && (sheet || !round)) { e.stopImmediatePropagation(); if (sheet) sheet.back(); else leave() } }, true)
addEventListener('resize', () => { view.size(); layout() })
document.addEventListener('visibilitychange', () => { if (document.hidden) { rolling(0); if (round && stage !== 'card') pause() } })
view.size(); layout()
home(); showcase()
const link = courseOf(location.hash.slice(1))
// Once only, or the page would open the same course each time.
if (location.hash) history.replaceState(null, '', location.pathname + location.search)
if (link) start(link)
// For tests, and for whoever wants to look inside.
window.golf = { records, levels, view, screens, tick, start, courseOf, make, load, set, layout, get seats() { return seats }, strike: (a, p) => strike(lead, a, p), get state() { return { mode: stage === 'play' ? lead.mode : stage, round, hole, ball: lead?.ball, aim: lead?.aim, power: lead?.power, clock, sheet, above: lead?.above } }, aim: (a, p) => { lead.aim = a; lead.power = p; lead.dirty = true }, end: () => { u = 1 } }
requestAnimationFrame(frame)
