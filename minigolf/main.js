import { View, Eye } from './view.js'
import { Input, shake } from './input.js'
import { Menu } from './pads.js'
import { keep, pads, phone, far } from './wire.js'
import { sound, unlock, play, rolling, around } from './sound.js'
import { Round, signed, term } from './round.js'
import { KINDS, PLACES, SPOTS, LONGS } from './holes.js'
import { LENGTHS, SORTS, flip, homes, next, make, one, played, codeOf, courseOf } from './courses.js'
import { Records, MEDALS, medal, idOf } from './records.js'
import { map } from './map.js'
import { lookOf, COLORS } from './looks.js'
import { Ball, meet, loose } from './physics.js'
import { Mind, Flow } from './bot.js'
import { Room, LETTERS, tidy, valid } from './net.js'
import { record, Table, Track, fine, Clock } from './sync.js'
import { qr, qrPath } from './qr.js'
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
const FIRST = { ...PREFS, count: 9, no: [], people: 1, bots: 0, turns: 'one', hit: false, limit: 'normal', out: 1, shot: 0, back: 0, score: 'strokes', who: [], paint: [], best: {}, aces: 0, told: 0 }
let set = { ...FIRST }
try { set = { ...FIRST, ...JSON.parse(localStorage.minigolf || '{}') } } catch { }
delete set.place; delete set.long
delete set.level; delete set.three
if (set.whole) set.turns = 'whole'
delete set.whole
if (!Array.isArray(set.who)) set.who = []
if (!Array.isArray(set.paint)) set.paint = []
if (!LINES[set.line]) set.line = 1
if (!BOTS[set.foe]) set.foe = 1
if (!LENGTHS.includes(set.count)) set.count = 9
if (!Array.isArray(set.no)) set.no = []
set.people = clamp(set.people | 0, 0, 6); set.bots = clamp(set.bots | 0, 0, 3)
// Older records were for other holes.
for (const k of Object.keys(set.best)) if (!k.startsWith('v6 ')) delete set.best[k]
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
//   far    they are at another phone, and it is their turn
//   aim    a person aims, or bot: the computer does
//   roll   their ball rolls after a stroke
//   rest   it has just ended
//   done   through with this hole
// lead: whose turn it is. With all at once there are several who play, each with
// a screen, a part of the picture with a camera and an input of its own.
let stage = 'menu', course = null, round = null, hole = null, seats = [], lead = null, clock = 0, u = 0, plans = [], sheet = null, demo = 0, flow = null, split = false
// law: the rules of this round. In a room those of the host count.
let law = set
const LAWS = ['hit', 'shot', 'back', 'foe']
const together = () => round?.rules.turns === 'all'
const fair = () => round.rules.limit !== 'tight' && round.rules.out === 1 && law.pace === 1 && !round.helped

class Seat {
  constructor(i, player) { Object.assign(this, { i, player, bot: !!player.bot, mine: player.mine !== false, says: (...a) => heard(this, ...a) }); this.tee() }
  tee() { Object.assign(this, { ball: null, mode: 'idle', aim: 0, power: .5, last: undefined, away: false, back: [], undone: 0, wait: null, mind: null, above: false, dirty: true, pulled: null, pushed: null, moves: false, left: 0, to: null, ways: [], lag: 0 }) }
  get rolls() { return this.ball?.state === 'rolls' }
  get own() { return this.mine && !this.bot }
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
function practise(kind) {
  const h = one(kind, set.no)
  if (h) start({ count: 1, hole: h }, round?.players || [{ name: called(0) }])
}
function start(c, players) {
  if (guest()) return
  if (room) players = crowd()
  law = room ? { ...Object.fromEntries(LAWS.map(k => [k, set[k]])), pace: 1 } : set
  apply(); course = c; plans = c.hole ? [c.hole] : [...c.holes || [next(c, null, records.kinds)]]
  const list = (players || [...Array.from({ length: set.people }, (_, i) => ({ name: called(i) })), ...Array.from({ length: set.bots }, (_, i) => ({ name: set.bots > 1 ? `Computer ${i + 1}` : 'Computer', bot: true }))]).map(p => ({ ...p })), used = new Set()
  list.forEach((p, i) => { if (!p.bot) used.add(p.ink ??= paint(i)) })
  for (const p of list) if (p.bot) { p.ink ??= COLORS.findIndex((_, k) => !used.has(k)); used.add(p.ink) }
  const people = list.filter(p => !p.bot).length, turns = list.length < 2 || !room && people > MOST && set.turns === 'all' ? 'one' : set.turns
  round = new Round(list, plans.map(p => p.par), { turns, limit: set.limit, out: set.out, score: list.length > 1 ? set.score : 'strokes' }, c.count || Infinity)
  if (online()) round.id = Math.random().toString(36).slice(2)
  sit()
  tee()
}
// Everyone takes their seat, and the screen is shared out.
function sit() {
  const list = round.players
  seats = list.map((p, i) => new Seat(i, p)); plays = []
  view.players(list.map(p => p.ink))
  divide(round.rules.turns === 'all' ? seats.filter(s => s.own) : [])
  for (const c of screens) { c.eye.zoom = set.far; c.eye.reads = false }
  document.body.classList.remove('menu')
  $('hud').hidden = false
  close()
}
function load(h, no = 0) {
  hole = make(h); hole.no = no
  clock = 0; flow = null
  view.hole(hole)
}
// now: the round goes on in the middle of this hole, as the host tells.
function tee(now) {
  load(plans[round.hole], course.hole ? 0 : round.hole + 1)
  { const h = plans[round.hole]; if (!course.hole) records.met(h) } keepRecords()
  const best = records.best(plans[round.hole])
  for (const s of seats) s.tee()
  plays = []; ticks = new Clock(); board = new Table(hole)
  for (const c of screens) { c.no.textContent = course.hole ? 'Practice' : `Hole ${round.hole + 1}`; c.par.textContent = `Par ${hole.par}${best ? `, best ${best}` : ''}`; Object.assign(c.eye, { pitch: .4, free: null, path: [], pts: [], hides: 0, open: 0 }); c.watch = null }
  // Who plays at once sees the hole together first.
  lead = together() ? seats.find(s => s.own) || seats.find(s => !s.bot) || seats[0] : seats[round.now]
  if (room?.host && round.id) { serial++; for (const l of room.links) tells(l) }
  if (now) { clock = now.c; seats.forEach((s, i) => { const b = now.balls[i]; if (b) { s.ball = new Ball(hole, b[0], b[1], b[2]); s.away = !!b[3] } }) }
  place(lead); split = false; layout(); list()
  if (set.fly && !now) { stage = 'fly'; u = 0; hud() } else go(now)
}
// Off it goes, after the flight.
function go(now) {
  stage = 'play'; split = screens.length > 1; layout()
  const all = together() ? seats : [lead]
  for (const s of all) { place(s); const c = of(s); if (c && (split || !set.fly)) { c.eye.yaw = s.aim; view.at = c.eye; view.go(view.aimed(s.ball, s.aim), 0) } }
  view.at = seen()[0].eye
  if (seats.length > 1) play('turn')
  for (const s of all) begin(s)
  for (const s of seats) if (now?.rolls?.includes(s.i)) { s.mode = 'roll'; s.from = { x: s.ball.x, y: s.ball.y, z: s.ball.z } }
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
  if (round.done[s.i]) { s.mode = 'done'; return hud() }
  if (!s.mine) { s.mode = 'far'; return hud() }
  if (s.bot) {
    flow ||= new Flow(hole)
    s.mind ||= new Mind(hole, Math.random, undefined, flow); s.mind.off = BOTS[law.foe] || BOTS[1]
    s.mode = 'bot'; s.wait = { think: s.mind.think({ x, y, z }, clock + 2.4, 60), plan: null }
  } else { s.mode = 'aim'; s.left = law.shot; const c = of(s); if (c) c.eye.free = null }
  hud()
}
const solid = () => seats.filter(s => s.away && s.ball && !round.done[s.i]).map(s => s.ball)
function strike(s, a = s.aim, p = s.power) {
  if (s.mode !== 'aim' && s.mode !== 'bot' || s.rolls) return
  if (online()) {
    const k = round.strokes[s.i]
    if (shares() && room.host) return shared(s, a, p, clock, k)
    const m = { ...record(hole, lying(s), s.i, a, p, clock, law.hit), k }
    hole.at(clock); say(m)
    return off(s, a, p, m)
  }
  off(s, a, p)
}
// m: the stroke as it is played in a room, see sync.js.
function off(s, a, p, m, cast_ = true) {
  const { x, y, z } = s.ball, me = s.own, c = of(s)
  s.from = { x, y, z }
  if (me) { s.back.push({ x, y, z, n: round.strokes[s.i], a, p, away: s.away }); s.last = p }
  s.away = true
  if (m) { s.aim = a; s.power = p; s.to = null; s.ball.state = 'rolls'; if (cast_) cast(s, m) } else {
    if (law.hit) loose(s.ball, solid())
    s.ball.strike(a, speedOf(clamp(p, .01, 1)))
  }
  play('strike', p); if (me) rumble(s, .25 + p * .5, 70)
  s.mode = 'roll'; s.moves = !m
  if (c) { if (set.spring) c.eye.look.x = c.eye.look.y = 0; c.eye.yaw = a; c.eye.free = null }
  if (set.told < 3 && me) { set.told++; save() }
  hud()
}
const rumble = (s, strong, ms) => { const c = of(s); if (set.vibrate && c && s.own) shake(strong, ms, c.input.kind, c.input.own.pads()) }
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
  const r = round.stroke(how, i), n = round.strokes[i], me = s.own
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
  if (guest()) return hud()
  if (round.end && !course.hole) totals()
  // On to the next hole at once. The card comes at the end.
  if (!round.end) { const h = plans[round.hole + 1] ||= next(course, plans[round.hole], records.kinds); round.next(h.par); return tee() }
  finale()
}
function finale() { stage = 'card'; if (room?.host) { serial++; for (const l of room.links) tells(l) } card(true) }
// The time for a stroke is over.
function late(s) {
  const c = of(s); c?.input.cancel()
  if (s.mine) say({ t: 'late', i: s.i, k: round.strokes[s.i] })
  const r = round.stroke('late', s.i)
  pop(s, 'Too late, +1', s.ball, 'over'); play('poor')
  if (r.done) log(s, 0)
  rest(s, r.done ? 1.9 : .9)
}
const mayUndo = s => s.mode === 'aim' && !s.rolls && s.back.length > 0 && (!!course.hole || law.back === 2 || law.back === 1 && s.undone < 1)
function undo(s) {
  if (!s || !mayUndo(s)) return
  const o = s.back.pop(), { power, above } = s
  say({ t: 'undo', i: s.i, k: round.strokes[s.i], o })
  s.undone++; round.helped = true
  s.ball.put(o.x, o.y, o.z); round.strokes[s.i] = o.n; s.away = o.away
  place(s); Object.assign(s, { aim: o.a, power: o.p, above }); s.left = law.shot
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
  if (!s.own) return
  const ok = round.rules.out === 1 && law.pace === 1 && !s.undone, d = new Date(), o = records.note(plans[round.hole], ok ? n : 0, s.player.name, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  keepRecords()
  if (o.record && !(round.news?.n <= n)) round.news = { ...o, n }
}
// Not this one: another hole comes in its place. After a stroke that would be a
// way out of a bad one, so then the round is no record.
function skip() {
  if (guest()) return
  close()
  if (course.hole) return practise(course.hole.kind)
  if (seats.some(s => s.away)) round.helped = true
  plans[round.hole] = next(course, plans[round.hole - 1], records.kinds)
  round.redo(plans[round.hole].par)
  tee()
}
function totals() {
  if (!fair()) return
  const key = `v6 ${course.count} ${(course.no || []).join()}`
  round.players.forEach((p, i) => { if (seats[i].own && !(set.best[key] <= round.total(i))) { round.record = set.best[key] !== undefined; set.best[key] = round.total(i) } })
  save()
}
function quit() {
  if (room?.host && round) { serial++; room.tell({ t: 'menu' }) }
  law = set; plays = []; inbox = []
  round = null; stage = 'menu'; lead = null; seats = []
  divide([]); layout(); screens[0].eye.free = null
  document.body.classList.add('menu'); $('hud').hidden = true
  close(); if (room?.host) { page = 'net'; told_() } else if (room) meet_(); else home(); showcase()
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

// ---- friends elsewhere

// The host has the round: it makes the holes, plays the computer, and passes on what
// the others do. Each stroke comes whole, see sync.js, so everyone plays it at their own
// speed, one after the other.
// plays: the strokes that are under way, inbox: what came and still has to wait.
let room = null, plays = [], inbox = [], serial = 0, ticks = new Clock(), sentAim = 0, hostAway = false, party = [], tells_ = '', mine_ = []
const guest = () => !!room && !room.host, online = () => !!room && !!round
const others = () => room?.host ? [...room.links].filter(l => l.party) : []
const ALL = 8
// Everyone of the next round, each with a colour of their own.
function crowd() {
  const list = Array.from({ length: Math.max(1, Math.min(MOST, set.people)) }, (_, i) => ({ name: (set.who[i] || '').trim() || (i ? `Player ${i + 1}` : 'Host'), ink: paint(i) }))
  for (const l of others()) for (const p of l.party) if (list.length < ALL) list.push({ ...p, mine: false, token: l.token })
  for (let i = 0; i < set.bots && list.length < ALL; i++) list.push({ name: set.bots > 1 ? `Computer ${i + 1}` : 'Computer', bot: true })
  const used = new Set(), names = new Set()
  for (const p of list) {
    if (!p.bot) { if (used.has(p.ink)) p.ink = COLORS.findIndex((_, k) => !used.has(k)); used.add(p.ink) }
    for (let n = p.name, k = 2; names.has(p.name); k++) p.name = `${n.slice(0, 10)} ${k}`
    names.add(p.name)
  }
  return list
}
// Tells what one did oneself. Guests keep it until the next hole, should it get lost.
function say(m) { if (!online()) return; m.no = serial; if (!room.host) mine_.push(m); room.tell(m) }

// All of the round, for one of the guests.
function tells(l) {
  if (!round?.id) return
  const you = round.players.flatMap((p, i) => p.token === l.token ? [i] : [])
  if (!you.length) return l.send('{"t":"wait"}')
  l.send(JSON.stringify({
    t: 'hole', id: round.id, no: serial, you, law, rules: round.rules, count: course.count || 0, solo: !!course.hole, players: round.players.map(({ name, ink, bot, gone }) => ({ name, ink, bot: !!bot, gone: !!gone })),
    plans: plans.slice(0, round.pars.length).map(h => [idOf(h), h.par]), k: round.hole, cards: round.cards, order: round.order, turn: round.turn, strokes: round.strokes, done: round.done, over: stage === 'card', c: clock, rolls: shares() ? seats.filter(s => s.mode === 'roll').map(s => s.i) : [],
    // While a ball rolls: where it was before. The stroke itself is sent after this.
    balls: seats.map(s => { const o = s.ball, w = (s.mode === 'roll' ? s.from : s.pushed) || o; return o && w ? [w.x, w.y, w.z, s.away && !(s.mode === 'roll' && !round.strokes[s.i])] : 0 })
  }))
}
const many = (v, n, f) => Array.isArray(v) && v.length === n && v.every(f), count_ = v => Number.isInteger(v) && v >= 0 && v < 1000
// What the host tells of the round. Everything in it replaces what is known here.
function adopt(m) {
  const n = m.players?.length, seat = i => count_(i) && i < n
  if (!(n > 0 && n <= ALL) || !Array.isArray(m.plans) || !m.plans.length || m.plans.length > 999 || !count_(m.k) || !m.plans.every(h => Array.isArray(h) && /^[a-z][0-3]\d[0-9a-z]{1,6}$/.test(h[0]) && count_(h[1])) || !many(m.cards, n, c => Array.isArray(c) && c.every(v => v === null || count_(v))) || !many(m.order, n, seat) || !seat(m.turn) || !many(m.strokes, n, count_) || !many(m.done, n, v => typeof v === 'boolean') || !Array.isArray(m.you) || !m.you.every(seat) || !many(m.balls, n, b => !b || many(b.slice(0, 3), 3, Number.isFinite))) throw Error('bad round')
  const all = m.plans.map(played), fresh = round?.id !== m.id, again = !fresh && m.no === serial
  if (!all.every(h => h.place && KINDS[h.kind])) throw Error('bad hole')
  serial = m.no; plans = all; mine_ = []
  law = { hit: m.law?.hit === true, shot: +m.law?.shot || 0, back: +m.law?.back || 0, foe: 1, pace: 1 }
  course = { count: m.count, ...m.solo && { hole: all[0] } }
  if (fresh) {
    const { turns, limit, out, score } = m.rules || {}
    round = new Round(m.players.map((p, i) => ({ name: String(p.name).slice(0, 14), ink: COLORS[p.ink] ? p.ink : 0, bot: !!p.bot, gone: !!p.gone, mine: m.you.includes(i) })), all.map(h => h.par), { turns: String(turns), limit: String(limit), out: out === 0 ? 0 : 1, score: String(score) }, m.count || Infinity)
    round.id = m.id
  }
  Object.assign(round, { pars: all.map(h => h.par), hole: m.k, cards: m.cards.map(c => c.map(v => v ?? undefined)), order: m.order, turn: m.turn, strokes: m.strokes, done: m.done })
  if (fresh) sit()
  m.players.forEach((p, i) => turned(i, p))
  if (m.over) { round.count = round.pars.length; if (!hole || fresh) load(all[m.k] || all.at(-1)); if (!course.hole) totals(); lead ||= seats[0]; for (const s of seats) s.ball ||= new Ball(hole, hole.tee.x, hole.tee.y, hole.tee.z); stage = 'card'; list(); return card(true) }
  if (!all[m.k]) throw Error('no hole')
  if (stage === 'card') close()
  tee(again || m.strokes.some(Boolean) || m.balls.some(b => b && b[3]) ? m : undefined)
  // Since it was sent the clock has gone on there.
  if (together() && Number.isFinite(m.c)) { ticks.hear(m.c, m.came / 1000); clock = m.c + (performance.now() - m.came) / 1000 }
}
// Someone is gone, and the computer plays for them until they are back.
function turned(i, o) {
  const s = seats[i], was = s.bot
  s.bot = s.player.bot = !!o.bot; s.player.gone = !!o.gone
  if (room.host) { s.mine = s.bot; if (was !== s.bot && !s.rolls && (s.mode === 'far' || s.mode === 'bot')) begin(s) }
  list(); hud()
}

// All play at once, and the balls hit each other. Then the host works out how all of them go on.
const shares = () => law.hit && together()
const lying = s => seats.filter(o => o === s || o.away && o.ball && !o.rolls && !round.done[o.i])
let board = null
// A stroke at the host in such a round, by whoever it is. c: when they struck.
function shared(s, a, p, c, k) {
  const m = { t: 'hit', no: serial, k, all: 1, ...board.add(lying(s), s.i, a, p, c, clock, seats.filter(o => o.rolls).map(o => o.i)) }
  hole.at(clock); room.tell(m)
  off(s, a, p, m)
}
// A stroke begins here. begun: whether it is seen to. Otherwise that comes when the one before
// it has ended here as well. Each ball has its way in s.ways: the next one counts from its time on.
// head: where the stroke is, lag: so much a ball still has to catch up with it.
function cast(s, m, begun = true) {
  const o = { s, m, begun, head: 0, from: clock, long: 0, wait: 0 }
  // Everything that moves has to be where it was for the one who struck.
  if (!together()) { if (!s.mine) o.wait = o.long = Math.min(.3, Math.abs(clock - m.c)) } else if (m.c - clock > 1) m.c = clock
  if (m.all) for (const q of seats) q.ways = q.ways.filter(y => y.on || y.o.m.c + y.start < m.c)
  if (m.all) for (const q of plays) q.e = q.e.filter(e => q.m.c + e[0] * STEP < m.c)
  // One's own stroke was heard already.
  o.e = m.e.filter(e => !(m.all && !room.host && seats[e[4]].mine && e[0] < 0))
  for (const w of m.w) { const q = seats[w.i]; if (!q.ball) continue; q.ways = q.ways.filter(y => y.o.m.c + y.start < m.c + w.l[0] * STEP || y.on); q.ways.push(Object.assign(new Track(w), { o, on: false, off: null })) }
  plays.push(o)
}
function goes(s, dt) {
  const was = s.ways.find(y => y.on)
  if (!was) s.lag = 0
  const y = s.ways.findLast(y => !y.o.wait && y.o.head - s.lag >= y.start)
  if (!y) return
  const b = s.ball
  if (was && was !== y && was.o.m.c + was.end <= y.o.m.c + y.start + STEP) { was.put(b, was.end); s.ways = s.ways.filter(o => o !== was); return ended(s) }
  if (!y.on) {
    if (y.o.s === s && !y.o.begun) { y.o.begun = true; round.strokes[s.i] = y.o.m.k; off(s, y.o.m.a, y.o.m.p, y.o.m, false) }
    const at = { x: b.x, y: b.y, z: b.z }
    s.ways = s.ways.slice(s.ways.indexOf(y)); y.on = true
    if (!was && s.mode !== 'roll') { s.pushed = at; of(s)?.input.cancel(); s.dirty = true }
    if (!was && !(s.mine && s.mode === 'roll')) s.lag = y.o.head - y.start
    // Somewhere else than it was shown: it gets there in a moment.
    y.put(b, y.o.head - s.lag)
    if (was && !y.over) { const d = [at.x - b.x, at.y - b.y, at.z - b.z]; if (Math.hypot(...d) < 1.5) y.off = d }
    y.over = false; hud()
  }
  s.lag = Math.max(0, s.lag - dt * .8)
  const end = y.put(b, y.o.head - s.lag)
  if (!end && y.off) { const k = Math.exp(-dt * 9); y.off = y.off.map(v => v * k); b.x += y.off[0]; b.y += y.off[1]; b.z += y.off[2] }
  if (!end) return
  s.ways = s.ways.filter(o => o !== y)
  ended(s)
}
// One picture of a round in a room.
function played_(dt, fast) {
  if (together()) {
    // One clock for all. Here it goes a little faster or slower until it fits.
    const off = room.host ? 0 : ticks.off(clock, performance.now() / 1000)
    if (Math.abs(off) > 1.5 && !seats.some(s => s.mine && s.rolls)) { clock += off; for (const s of seats) if (s.ways.some(y => y.on)) s.lag = Math.max(0, s.lag + off) } else clock += dt * (1 + clamp(off * .5, -.3, .3))
  } else if (!plays.length) clock += dt
  for (const o of plays) {
    if (together()) o.head = clock - o.m.c
    else if (o.wait > 0) { o.wait = Math.max(0, o.wait - dt); const u = 1 - o.wait / o.long; clock = o.from + (o.m.c - o.from) * u * u * (3 - 2 * u); continue }
    else { o.head += dt * (inbox.length > 1 ? Math.max(3, fast) : fast); clock = o.m.c + o.head }
  }
  for (const s of seats) { if (s.ways.length) goes(s, dt); if (!round || stage !== 'play') return }
  for (const o of plays) o.e = o.e.filter(([n, what, v, more, i]) => {
    const s = seats[i]
    if (o.wait || s.ways.some(y => y.o === o && !y.on) || n * STEP > o.head - s.lag) return true
    if (what === 'ground') s.ball.ground = v
    else { if (what === 'pipe') s.ball.pipe = {}; else if (what === 'pop' || what === 'boom') s.ball.pipe = null
      if (what !== 'boom' || hole.pipes[more]) heard(s, what, v, what === 'boom' ? hole.pipes[more] : !!more) }
  })
  plays = plays.filter(o => o.e.length || seats.some(s => s.ways.some(y => y.o === o)))
  const now = performance.now()
  if (now - sentAim > 90) {
    sentAim = now
    for (const s of seats) if (s.mine && (s.mode === 'aim' || s.mode === 'bot') && !s.rolls) { const a = s.aim + (s.pulled?.a || 0), k = `${serial} ${a.toFixed(3)} ${s.power.toFixed(2)}`; if (s.said !== k) { s.said = k; quick({ t: 'aim', no: serial, i: s.i, a, p: s.power }) } }
    if (room.host && together() && (ticks.n = (ticks.n || 0) + 1) % 5 === 0) quick({ t: 'c', no: serial, c: clock })
  }
  for (const s of seats) if (s.mode === 'far' && s.to && !s.rolls) { const k = 1 - Math.exp(-dt * 10); s.aim += turn(s.aim, s.to.a) * k; s.power += (s.to.p - s.power) * k; s.dirty = true; const c = of(s); if (c) meter(c) }
}
const quick = m => { const t = JSON.stringify(m); for (const l of room.links) l.quick(t) }

// What came, as soon as it is its time here. For each seat it stays in order.
function deliver() {
  if (!room || !inbox.length) return
  const held = new Set()
  for (const m of [...inbox]) {
    if (!inbox.includes(m)) continue
    const gone = () => { inbox = inbox.filter(o => o !== m) }, calm = !round || !seats.some(s => s.rolls || s.ways.length || s.mode === 'rest')
    if (m.t === 'hole') {
      // The next one, when all is seen here. Another round, a skipped hole or a new start do not wait.
      const on = round && round.id === m.id && m.no === serial + 1 && !(round.over && calm) && (m.k === round.hole + 1 || m.over)
      if (on && performance.now() - m.came < (round.over || m.over ? 15000 : 20000)) return
      gone()
      try { adopt(m) } catch (e) { console.error(e); leaveRoom('Something went wrong with the round. Join again.') }
      return
    }
    if (!round || m.no < serial || m.no === serial && !seats[m.i]) { gone(); continue }
    // What the host worked out for all goes in at once, also for one's own ball.
    if (m.no === serial && m.all && stage === 'play') { gone(); const s = seats[m.i]; cast(s, m, !!m.re || s.mine && s.mode === 'roll'); continue }
    if (m.no === serial && m.t === 'void') { gone(); undone(seats[m.i], m.k); continue }
    if (m.no > serial || held.has(m.i)) continue
    const s = seats[m.i]
    if (round.done[m.i] || m.k < round.strokes[m.i]) { gone(); continue }
    if (stage === 'fly') u = 1
    // Hit by someone in the very moment they struck: then that stroke never was.
    if (room.host && shares() && m.t === 'hit' && s.mode === 'far' && s.rolls) { gone(); room.tell({ t: 'void', no: serial, i: m.i, k: m.k }); continue }
    if (stage !== 'play' || s.mode !== 'far' || s.rolls) { held.add(m.i); continue }
    round.strokes[m.i] = m.k
    gone()
    if (m.t === 'hit') { if (shares()) shared(s, m.a, m.p, m.c, m.k); else off(s, m.a, m.p, m) }
    else if (m.t === 'late') late(s)
    else { const { o } = m; round.helped = true; s.ball.put(o.x, o.y, o.z); round.strokes[s.i] = o.n; s.away = !!o.away; place(s); s.aim = o.a; s.power = o.p; list(); hud() }
  }
}
function undone(s, k) {
  if (!s || !s.mine) return
  round.strokes[s.i] = k; round.done[s.i] = false; s.back.pop(); mine_ = mine_.filter(m => m.i !== s.i || m.k !== k)
  if (s.rolls) { s.mode = 'aim'; s.pushed = s.from; s.left = law.shot } else { place(s); begin(s) }
  list(); hud()
}
const sane = m => m.t === 'hit' ? fine(m, seats.length) : m.t === 'late' ? count_(m.k) : m.t === 'undo' && count_(m.k) && !!m.o && ['x', 'y', 'z', 'a', 'p'].every(k => Number.isFinite(m.o[k])) && count_(m.o.n)
const aimed_ = m => { const s = m.no === serial && seats[m.i]; if (s && !s.mine && Number.isFinite(m.a) && Number.isFinite(m.p)) s.to = { a: m.a, p: clamp(m.p, 0, 1) } }

function told_() { if (room?.host) { room.tell({ t: 'lobby', list: here(), on: !!round }); if (page === 'net' && !round) meet_() } }
const here = () => crowd().filter(p => !p.bot).map(p => p.name)
function host() {
  if (room) return
  room = new Room(null, {
    ready: () => { if (page === 'net') meet_() }, state: t => { tells_ = t; if (page === 'net') meet_() }, ended: t => leaveRoom(t), join() { },
    leave(l) {
      if (round) round.players.forEach((p, i) => { if (p.token === l.token && !p.gone) { turned(i, { bot: true, gone: true }); room.tell({ t: 'who', i, bot: true, gone: true }) } })
      told_()
    },
    message(l, m) {
      if (m.t === 'hi') {
        l.party = (Array.isArray(m.party) ? m.party : []).slice(0, MOST).map(p => ({ name: String(p?.name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 12) || 'Guest', ink: COLORS[p?.ink] ? p.ink : 1 }))
        if (!l.party.length) l.party = [{ name: 'Guest', ink: 1 }]
        if (online()) {
          round.players.forEach((p, i) => { if (p.token === l.token && p.gone) { turned(i, { bot: false, gone: false }); for (const o of others()) if (o !== l) o.send(JSON.stringify({ t: 'who', i, bot: false, gone: false })) } })
          // What they did last may not have come through.
          for (const o of Array.isArray(m.last) ? m.last.slice(-20) : []) if (o && o.id === round.id) from(l, o)
          tells(l)
          for (const o of [...shares() ? plays.slice(-1).map(p => ({ ...p.m, re: 1 })) : plays.map(p => p.m), ...shares() ? [] : inbox]) if (o.no === serial) l.send(JSON.stringify(o))
        }
        told_()
      } else if (round && m.t === 'aim') { if (theirs(l, m.i)) { aimed_(m); const t = JSON.stringify({ t: 'aim', no: m.no, i: m.i, a: +m.a, p: +m.p }); for (const o of others()) if (o !== l) o.quick(t) } }
      else if (round) from(l, m)
    }
  })
  meet_()
}
const theirs = (l, i) => !!seats[i] && round.players[i].token === l.token && !seats[i].mine
function from(l, m) {
  if (m.no !== serial || !theirs(l, m.i) || !sane(m) || m.k < round.strokes[m.i] || inbox.some(o => o.i === m.i && o.k === m.k && o.t === m.t) || plays.some(p => p.m.i === m.i && p.m.k === m.k)) return
  delete m.all; delete m.re
  inbox.push(m)
  if (shares() && m.t === 'hit') return
  const t = JSON.stringify(m)
  for (const o of others()) if (o !== l) o.send(t)
}

function join(code) {
  room?.close()
  if (round) { room = null; quit() }
  inbox = []; party = []; tells_ = 'Connecting…'; hostAway = false; serial = 0; mine_ = []
  const last = () => round ? mine_.map(m => ({ ...m, id: round.id })) : []
  room = new Room(code, {
    state: t => { tells_ = t; if (page === 'net' && !round) meet_() },
    join() { hostAway = false; hi(last()); hud() },
    leave() { hud() }, ended: t => leaveRoom(t),
    message(l, m) {
      if (m.t === 'no') return leaveRoom(String(m.why).slice(0, 120))
      if (m.t === 'aim') { if (round) aimed_(m) }
      else if (m.t === 'c') { if (m.no === serial && Number.isFinite(m.c)) ticks.hear(m.c, performance.now() / 1000) }
      else if (m.t === 'away') { hostAway = m.yes === true; hud() }
      else if (m.t === 'who') { if (round && seats[m.i]) turned(m.i, m) }
      else if (m.t === 'lobby') { party = (Array.isArray(m.list) ? m.list : []).slice(0, ALL).map(n => String(n).slice(0, 14)); if (!round) { tells_ = m.on ? 'A round is on. You are in the next one' : 'The host starts the round'; if (page === 'net') meet_() } }
      else if (m.t === 'menu') { inbox = []; if (round) quit() }
      else if (m.t === 'wait') { tells_ = 'A round is on. You are in the next one'; if (!round) meet_() }
      else if (m.t === 'hole') { m.came = performance.now(); inbox = inbox.filter(o => o.no >= m.no || round?.id === m.id && o.no === serial); inbox.push(m) }
      // It belongs to a round that comes before it in here, if it is not this one.
      else if (['hit', 'late', 'undo', 'void'].includes(m.t) && count_(m.no) && (m.t !== 'hit' || fine(m, ALL)) && (m.t === 'hit' || m.t === 'void' || sane(m)) && inbox.length < 400) inbox.push(m)
    }
  })
  meet_()
}
const hi = last => room.tell({ t: 'hi', party: Array.from({ length: Math.max(1, Math.min(MOST, set.people)) }, (_, i) => ({ name: (set.who[i] || '').trim() || 'Guest', ink: paint(i) })), last })
function leaveRoom(text = '') {
  const r = room, was = guest()
  room = null; r?.close(); inbox = []; party = []; hostAway = false
  for (const s of seats) if (!s.own) s.mine = true
  if (round && (was || round.id)) quit()
  tells_ = ''; if (text) { meet_(text) } else home()
}
const closeRoom = () => leaveRoom()

// The page for it: the invite, who is here, and a code to join with.
let typed = ''
const address = () => `${location.origin}${location.pathname}#room=${room.code}`
function meet_(text) {
  if (round) return
  page = 'net'
  const up = room?.host && room.up, kids = [el('h2', {}, 'With friends online')]
  const name = el('input', { className: 'name', maxLength: 12, placeholder: 'Your name', value: set.who[0] || '', autocomplete: 'off', spellcheck: false, 'aria-label': 'Your name', oninput: e => { set.who = Array.from({ length: 6 }, (_, k) => k ? set.who[k] || '' : e.target.value); save() }, onchange: () => {
    if (guest()) return hi()
    // The page is not drawn anew, or the button that was just pressed would be gone.
    if (room) { const l = here(); room.tell({ t: 'lobby', list: l, on: false }); const p = $('pages').querySelector('.here'); if (p) p.textContent = l.join(', ') }
  } })
  kids.push(el('div', { className: 'row' }, el('span', {}, 'Your name'), name))
  if (!room) {
    const code = el('input', { className: 'code', maxLength: 9, placeholder: 'Code', value: typed, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Code of the room', oninput: e => { typed = e.target.value } }), says = el('p', { className: 'about', role: 'status' }, typeof text === 'string' ? text : '')
    const go = () => { const c = tidy(typed); if (valid(c)) join(c); else says.textContent = 'A code has five letters or numbers' }
    code.addEventListener('keydown', e => { if (e.key === 'Enter') go() })
    kids.push(button('Open a room', host, true), el('div', { className: 'row' }, el('span', {}, 'Or join one'), el('div', { className: 'acts' }, code, button('Join', go))), says)
    if (far || menu?.uses) kids.push(el('div', { className: 'letters', role: 'group', 'aria-label': 'Letters' }, ...[...LETTERS, '⌫'].map(c => button(c, () => { code.value = typed = c === '⌫' ? typed.slice(0, -1) : (typed + c).slice(0, 5) }))))
  } else if (room.host) {
    if (up) {
      const { size, d } = qrPath(qr(address())), pic = el('div', { className: 'qr' }), copy = button('Copy link', async () => { try { await navigator.clipboard.writeText(address()); copy.textContent = 'Copied' } catch { link_.textContent = address() } }), link_ = el('p', { className: 'about' }, 'Scan it, open the link or type the code. Friends can come in between rounds.')
      pic.innerHTML = `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code of the invite"><path d="${d}"/></svg>`
      kids.push(el('div', { className: 'invite' }, pic, el('div', { className: 'stack' }, el('output', {}, room.code), el('div', { className: 'acts' }, copy, navigator.share ? button('Share', () => navigator.share({ title: 'Minigolf', url: address() }).catch(() => { })) : null))), link_)
    } else kids.push(el('p', { role: 'status' }, tells_ || 'Opening a room…'))
    kids.push(people_(here()), button('Play', () => start({ count: set.count, no: set.no }), true), el('div', { className: 'acts' }, button('Course and rules', home), button('Close the room', closeRoom)))
  } else kids.push(party.length ? people_(party) : null, el('p', { role: 'status' }, tells_), el('div', { className: 'acts' }, button('Settings', () => { page = 'settings'; draw(...settings(meet_)) }), button('Leave the room', closeRoom)))
  if (!room) kids.push(button('Back', home))
  draw(...kids)
}
const people_ = l => el('div', { className: 'row' }, el('span', {}, 'Here'), el('p', { className: 'here' }, l.join(', ')))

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
  $('who').replaceChildren(...round.order.map(i => el('li', { className: `${seats[i] === lead && many && !together() ? 'now' : ''} ${round.done[i] ? 'off' : ''}` }, mark(i), many ? round.players[i].name + (round.players[i].gone ? ' (computer)' : '') : 'Strokes', el('span', {}, String(round.strokes[i])), sum(i))))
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
    c.hint.textContent = !on ? '' : free ? k === 'pad' ? 'Sticks to look and move, B to go back' : k === 'keys' ? `${two ? 'M' : 'F'} to go back` : k === 'touch' ? 'One finger looks, two fingers move' : 'Drag to look, wheel or keys to move' : guest() && !room.links.size ? 'No connection, trying again…' : hostAway ? 'The host is away for a moment' : s.mode === 'done' && !round.over ? 'Done. The others still play' : guest() && round.over && !round.end ? 'Waiting for the host…' : s.mode === 'far' && s.player.gone ? `${s.player.name} is gone, the computer plays` : ''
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
const width = () => `${Math.max(400, 210 + Math.min(18, round.pars.length) * 30)}px`
function card(next = false) {
  if (!next && stage !== 'card') return open('Scorecard', close, width(), table(), button('Back', close, true))
  const own = online() ? i => seats[i]?.own : i => round.players[i].name === 'You', away = guest()
  const top = round.ranking(), first = top.filter(o => o.place === 1), many = round.players.length > 1, n = round.players[first[0].i].name
  if (away) { play('over'); return open(first.length > 1 ? 'A draw' : own(first[0].i) ? 'You win' : `${n} wins`, () => { }, width(), table(), el('p', { className: 'text' }, 'The host chooses what comes next.'), button('Leave the room', closeRoom)) }
  if (course.hole) return open(null, quit, width(), table(), el('div', { className: 'stack' }, button('Another one like it', () => practise(course.hole.kind), true), button('Same hole again', () => start(course, round.players)), button('Other holes', () => { quit(); tries(); $('menu').scrollTop = 0 }), button('Menu', quit)))
  play('over')
  open(!many ? `${top[0].total} strokes, ${signed(top[0].versus)}` : first.length > 1 ? 'A draw' : own(first[0].i) ? 'You win' : `${n} wins`, quit, width(), table(),
    el('p', { className: 'text' }, round.record ? 'A new record for this course. ' : !fair() && round.players.some(p => !p.bot) ? 'With easier rules, or a hole skipped after a stroke, a round is no record. ' : '', `Code of this course: ${codeOf(plans)}`),
    el('div', { className: 'stack' }, button('New course', () => start({ ...course, holes: null }, round.players), true), button('Same course again', () => start({ ...course, count: plans.length, holes: plans }, round.players)), button('Menu', quit)))
}
function pause() {
  if (sheet || !round) return
  open(online() ? 'Menu' : 'Pause', close, '340px', el('div', { className: 'stack' }, button('Go on', close, true), course.hole && !guest() ? button('Start again', () => start(course, round.players)) : null, guest() ? null : button('Skip this hole', skip), !guest() && !course.count && round.hole ? button('That was enough', () => { close(); plans.length = round.hole; round.stop(); finale() }) : null, button('Scorecard', () => { close(); card() }), button('Settings', () => { open(null, () => { close(); pause() }, '430px', ...settings(() => { close(); pause() })) }), button('How to play', () => open('How to play', () => { close(); pause() }, '430px', how(), button('Back', () => { close(); pause() }, true))),
    guest() ? button('Leave the room', closeRoom) : button(room ? 'End the round for all' : 'Give up the round', quit)), el('p', { className: 'about' }, `${PLACES[hole.place].name}, ${LONGS[hole.long].name.toLowerCase()}. ${hole.name}${room ? `. Room ${room.code}, friends can come in for the next round` : ''}`), foot())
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
const leave = () => { if (guest()) return meet_(); if (page === 'level') levels(); else if (page !== 'home') home() }
function home() {
  if (guest()) return meet_()
  page = 'home'
  const change = o => { Object.assign(set, o); if (set.people + set.bots < 1) set.people = 1; told_(); save(); home(); if ('no' in o) showcase() }
  const count = (label, k, min, max) => el('div', { className: 'row' }, el('span', {}, label), el('div', { className: 'step' }, ...[-1, 0, 1].map(d => d ? Object.assign(button(d < 0 ? '−' : '+', () => change({ [k]: clamp(set[k] + d, min, max) })), { ariaLabel: `${d < 0 ? 'Fewer' : 'More'}: ${label}` }) : el('b', {}, String(set[k])))))
  const best = set.best[`v6 ${set.count} ${set.no.join()}`]
  const sift = no => change({ no })
  draw(
    room ? el('div', { className: 'group' }, el('p', {}, `Room ${room.code}: ${here().join(', ')}`), button('Show the room', meet_)) : null,
    group('Places', filters('Places', sift, true)),
    group('Holes', pick('How many', LENGTHS.map(n => [n, n ? String(n) : 'Endless']), set.count, n => change({ count: n })), filters('Length', sift), filters('Difficulty', sift)),
    group('On the course', filters('On the course', sift, true)),
    group('Game',
      el('div', { className: 'two' }, count('Players', 'people', set.bots ? 0 : 1, 6), count('Computer players', 'bots', 0, 3)),
      set.bots ? pick('Computer plays', BOTS.map((b, i) => [i, b.name]), set.foe, foe => change({ foe })) : null,
      set.people + set.bots > 1 || room ? el('div', { className: 'row' }, pick('Turns', TURNS, set.turns, turns => change({ turns })), set.turns === 'all' && set.people > 1 ? el('p', { className: 'about' }, set.people > MOST ? `At once at most ${MOST} can play here, so everyone takes turns.` : 'Everyone has a part of the screen: with a controller each, on the screen itself, or two on the keys.') : null) : null,
      pick('Aiming line', LINES.map((l, i) => [i, l.name]), set.line, line => change({ line }))),
    el('div', { className: 'acts' }, button('Play', () => start({ count: set.count, no: set.no }), true), button('With friends online', () => { meet_(); $('menu').scrollTop = 0 }), button('Played holes', () => { levels(); $('menu').scrollTop = 0 }), button('Practice', () => { tries(); $('menu').scrollTop = 0 }), button('Rules', () => { rules(); $('menu').scrollTop = 0 }), button('Players', () => { crew(); $('menu').scrollTop = 0 }), button('How to play', helps), button('Settings', () => { page = 'settings'; draw(...settings(home)) })),
    el('p', { className: 'about' }, `${best !== undefined ? `Your best here: ${best} strokes. ` : ''}Every hole is made new when you get to it`),
    foot()
  )
}
// Which holes come up: green ones do, red ones do not. Rows with the same name are one.
// bare: the name is above it already.
const filters = (name, f, bare) => el('div', { className: 'row' }, bare ? null : el('span', {}, name), el('div', { className: 'pick sorts', role: 'group', 'aria-label': name }, ...SORTS.filter(o => o.name === name).flatMap(o => o.all).filter(([k]) => k).map(([k, text]) => { const b = button(text, () => f(flip(set.no, k))); b.setAttribute('aria-pressed', !set.no.includes(k)); return b })))
// A part of the page, set off from the others.
const group = (name, ...kids) => el('section', { className: 'group' }, el('h3', {}, name), ...kids.filter(Boolean))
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
// The holes one has played, the last ones first, to play them again.
let draws_ = 0
const dot = m => el('i', { className: `medal m${m}` })
const again = h => start({ count: 1, hole: h })
function levels(chosen) {
  page = 'levels'
  const l = records.played.map(played), won = m => l.filter(h => medal(records.best(h), h.par) === m).length
  const tiles = l.map((h, i) => {
    const best = records.best(h), m = medal(best, h.par), c = el('canvas'), b = el('button', { className: 'tile', onclick: () => { play('tap'); level_(l, i) } }, c, m ? dot(m) : null, el('small', {}, best ? `${best} / par ${h.par}` : `Par ${h.par}`))
    b.setAttribute('aria-label', `${KINDS[h.kind].name}, ${PLACES[h.place].name}, par ${h.par}, ${m ? `${MEDALS[m]}, best ${best}` : 'not done'}`)
    return b
  })
  draw(el('h2', {}, 'Played holes'),
    l.length ? el('p', { className: 'text sums' }, ...[4, 3, 2, 1].map(m => el('span', {}, dot(m), `${won(m)} ${MEDALS[m].toLowerCase()}`))) : el('p', { className: 'text' }, 'None yet. Each hole you finish is kept here, to play it again.'),
    el('div', { className: 'acts' }, button('Back', home, true)),
    el('div', { className: 'tiles' }, ...tiles))
  if (chosen !== undefined && tiles[chosen]) { tiles[chosen].focus({ preventScroll: true }); tiles[chosen].scrollIntoView({ block: 'center' }) }
  // A few of the small maps in each picture, so that nothing stands still.
  const mine = ++draws_
  let i = 0
  const some = () => { const t = performance.now(); while (i < l.length && performance.now() - t < 8) { map(tiles[i].firstChild, l[i], 104, 70); i++ } if (i < l.length && page === 'levels' && mine === draws_) setTimeout(some) }
  some()
}
// One of them, closer.
function level_(l, i) {
  page = 'level'
  const h = l[i], best = records.best(h), m = medal(best, h.par), c = el('canvas', { className: 'map' }), top = records.list(h), n = records.plays(h)
  const goals = [[1, 'Get it in'], [2, `${h.par} strokes`], ...(h.par > 2 ? [[3, `${h.par - 1} or fewer`]] : []), [4, '1 stroke']]
  draw(el('h2', {}, KINDS[h.kind].name),
    el('p', { className: 'about' }, `${PLACES[h.place].name}, ${LONGS[h.long].name.toLowerCase()}. Par ${h.par}. Played ${n === 1 ? 'once' : `${n} times`}`), c,
    el('div', { className: 'goals' }, ...goals.map(([k, text]) => el('span', { className: m >= k ? 'got' : '' }, dot(k), `${MEDALS[k]}: ${text}`))),
    el('div', { className: 'stack' }, el('h3', {}, 'Records'), top.length ? el('ol', { className: 'top' }, ...top.map(([s, who, day]) => el('li', {}, el('b', {}, String(s)), el('span', {}, who), el('small', {}, day)))) : el('p', { className: 'about' }, 'None yet')),
    el('div', { className: 'acts' }, button('Play', () => again(h), true), i ? button('Previous', () => level_(l, i - 1)) : null, i + 1 < l.length ? button('Next', () => level_(l, i + 1)) : null, button('All of them', () => levels(i))))
  map(c, h, 420, 230)
  $('menu').scrollTop = 0
  if (menu.uses) menu.take($('pages').querySelector('.main'))
}
function tries() {
  page = 'tries'
  draw(el('h2', {}, 'Practice'),
    ...['Places', 'Length'].map(n => group(n, filters(n, no => { set.no = no; save(); tries() }, true))),
    el('div', { className: 'kinds' }, ...Object.entries(KINDS).filter(([k]) => homes(k, set.no).length).map(([k, { name }]) => button(name, () => practise(k)))), button('Back', home, true))
}
const HOW = [
  ['Fingers or mouse', [['Drag anywhere', 'Aim'], ['Pull back from the ball, let go', 'Strike. Further back is harder'], ['Pinch or wheel', 'Closer or further away'], ['Hold while it rolls', 'Faster'], ['Free camera', 'Drag to look, two fingers or the wheel to move']]],
  ['Controller', [['Left stick', 'Aim to the sides, power up and down'], ['A or RT', 'Strike, hold for faster'], ['LT', 'Aim slowly'], ['Cross', 'A tiny bit at a time'], ['LB, RB', 'Power in big steps'], ['Right stick', 'Look around'], ['Press the right stick', 'Back behind the ball, towards the cup'], ['Y, X', 'From above, slopes'], ['View, Menu', 'Scorecard, pause'], ['Press the left stick', 'Free camera: sticks, LT and RT'], ['B', 'Take a stroke back, if the rules allow it']]],
  ['Keys', [['← →, ↑ ↓', 'Aim, power'], ['Shift', 'Finer'], ['Space', 'Strike, hold for faster'], ['V, R, C, Tab', 'From above, slopes, towards the cup, scorecard'], ['F', 'Free camera: the same keys, Q and E for down and up'], ['Z', 'Take a stroke back, if the rules allow it'], ['Two on the keys', 'W A S D and Space, arrows and Enter']]]
]
function how() {
  const { input } = screens[0], k = input.kind === 'pad' || pads().length ? 1 : phone || input.kind === 'touch' ? 0 : -1, l = k >= 0 ? [HOW[k], ...HOW.filter((_, i) => i !== k && !(phone && i === 2))] : HOW
  return el('div', { className: 'stack' }, el('p', { className: 'text' }, `Get the ball into the cup with as few strokes as you can. Off the course ${set.out ? 'costs one stroke more' : 'the stroke counts, but nothing more'}${set.limit === 'none' ? '' : `, and after ${set.limit === 'tight' ? 'twice the par' : `${LIMIT} (more on a hole with a high par)`} the ball is picked up`}. A ball that is too fast jumps over the cup.`),
    el('p', { className: 'text' }, 'With friends online, one opens a room and the others come in with its code, each on a phone or computer of their own. The rules of whoever opened it count.'),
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
  const code = el('input', { className: 'code', maxLength: 90, placeholder: 'Code', autocomplete: 'off', spellcheck: false, 'aria-label': 'Code of a course' }), says = el('p', { className: 'about' })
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
  load(next({ no: set.no }, null, records.kinds)); demo = 0
  view.line([])
}

// ---- one picture after the other

const menu = new Menu({
  root: () => sheet ? $('sheet') : $('menu'),
  back: () => { play('tap'); if (sheet) sheet.back(); else leave() },
  turn: d => { if (sheet) return; if (page !== 'home') return; set.count = LENGTHS[clamp(LENGTHS.indexOf(set.count) + d, 0, LENGTHS.length - 1)]; save(); home() },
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
  deliver()
  for (const c of [...screens]) { c.input.frame(dt); if (c.kind !== c.input.kind) { c.kind = c.input.kind; if (round) hud() } }
  if (round && (!sheet || online())) game(dt)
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
  return s === me || s.away && !(me?.ball && !round.done[me.i] && Math.hypot(s.ball.x - me.ball.x, s.ball.z - me.ball.z) < (law.hit ? .03 : .1))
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
  if (online()) played_(dt, rolls.length ? fast : 1)
  else left += dt * fast * set.pace
  if (!round || stage !== 'play') return
  while (left >= STEP) {
    left -= STEP; clock += STEP
    for (const s of seats) if (s.rolls) s.ball.step(clock, s.says)
    if (law.hit) bumps()
    for (const s of seats) if (s.ball && s.moves && !s.rolls) { s.moves = false; ended(s) } else s.moves = s.rolls
    if (!round || stage !== 'play') return
  }
  for (const s of seats) {
    if (s.mode === 'rest') { s.wait.left -= dt; if (s.wait.left <= 0) after(s) }
    if (!round || stage !== 'play') return
    if (s.mode === 'aim' && law.shot && !s.rolls && (s.left -= dt) <= 0) late(s)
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
  const w = c.watch || s, b = w.ball, aims = w.mode === 'aim' || w.mode === 'bot' || w.mode === 'far', line = w === s && (s.free || s.mode === 'bot' && s.wait.plan && !s.rolls)
  if (line && (s.dirty || !eye.pts.length)) { preview(s); s.dirty = false } else if (!line && eye.pts.length) { view.line([]); s.dirty = true }
  view.trail(b, set.trail && w.rolls && b.speed > .9)
  c.late.textContent = s.mode === 'aim' && law.shot ? String(Math.ceil(s.left)) : ''; c.late.classList.toggle('soon', s.left < 6)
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { rolling(0); if (round && stage !== 'card' && !online()) pause() }
  if (room?.host) room.tell({ t: 'away', yes: document.hidden }) })
view.size(); layout()
home(); showcase()
const link = courseOf(location.hash.slice(1)), invited = tidy(/^#room=(.+)/.exec(location.hash)?.[1] || '')
// Once only, or the page would open the same course each time.
if (location.hash) history.replaceState(null, '', location.pathname + location.search)
if (valid(invited)) join(invited); else if (link) start(link)
addEventListener('pagehide', () => room?.close())
// For tests, and for whoever wants to look inside.
window.golf = { host, join, skip, undo, strikes: strike, get room() { return room }, get plays() { return plays }, records, levels, view, screens, tick, start, courseOf, make, load, set, layout, get seats() { return seats }, strike: (a, p) => strike(lead, a, p), get state() { return { mode: stage === 'play' ? lead.mode : stage, round, hole, ball: lead?.ball, aim: lead?.aim, power: lead?.power, clock, sheet, above: lead?.above } }, aim: (a, p) => { lead.aim = a; lead.power = p; lead.dirty = true }, end: () => { u = 1 } }
requestAnimationFrame(frame)
