import { View } from './view.js'
import { Input, shake } from './input.js'
import { Menu } from './pads.js'
import { keep, pads, phone, far } from './wire.js'
import { sound, unlock, play, rolling } from './sound.js'
import { Round, signed, term } from './round.js'
import { KINDS, PLACES, SPOTS, LEVELS } from './holes.js'
import { LENGTHS, TOUR, plan, make, one, codeOf, courseOf, anySeed } from './courses.js'
import { LOOKS, COLORS } from './looks.js'
import { Ball } from './physics.js'
import { Mind } from './bot.js'
import { BALL, STEP, LIMIT, clamp, speedOf, turn } from './shared.js'

const $ = id => document.getElementById(id)
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k !== null && k !== undefined)); return e }

// ---- settings

const FIRST = { place: 'garden', level: 0, count: 9, people: 1, bots: 0, whole: false, sens: 1, swing: false, sound: true, loud: .8, shakes: true, sharp: 'auto', dead: .14, best: {}, aces: 0, told: 0 }
let set = { ...FIRST }
try { set = { ...FIRST, ...JSON.parse(localStorage.minigolf || '{}') } } catch { }
if (!set.seen || typeof set.seen !== 'object') set.seen = {}
if (![...SPOTS, TOUR].includes(set.place)) set.place = 'garden'
if (!LEVELS[set.level]) set.level = 0
if (!LENGTHS.includes(set.count)) set.count = 9
set.people = clamp(set.people | 0, 0, 6); set.bots = clamp(set.bots | 0, 0, 3)
const save = () => { try { localStorage.minigolf = JSON.stringify(set) } catch { } }
const mixed = () => { sound.on = set.sound; sound.level = set.loud }
mixed()

// ---- the round

const view = new View($('screen'))
view.reads = true
const BOTS = [{ a: .075, p: .16 }, { a: .055, p: .12 }, { a: .038, p: .085 }, { a: .024, p: .055 }]
let lasts = []
let course = null, round = null, hole = null, balls = [], aim = 0, power = .4, mode = 'menu', clock = 0, u = 0, ball = null, from = null, above = false, plans = [], mind = null, wait = 0, sheet = null, bounces = 0, dirty = true, topYaw = 0, demo = 0, show = false, flow = null
// mode: menu, fly, aim, bot, roll, rest, card. What stops the clock is a sheet.
const me = () => round.players[round.now]

// Practice: one hole of a kind, as often as one likes.
function practise(kind, not) {
  const h = one(set.place, set.level, kind, not)
  if (h) start({ place: h.place, level: h.level, count: 1, seed: h.seed, hole: h }, round?.players || [{ name: 'You' }])
}
function start(c, players) {
  course = c; plans = c.hole ? [c.hole] : plan(c)
  const list = players || [...Array.from({ length: set.people }, (_, i) => ({ name: set.people > 1 ? `Player ${i + 1}` : 'You' })), ...Array.from({ length: set.bots }, (_, i) => ({ name: set.bots > 1 ? `Computer ${i + 1}` : 'Computer', bot: true }))]
  round = new Round(list, plans.map(p => p.par), set.whole)
  view.players(list.map((_, i) => i))
  document.body.classList.remove('menu')
  $('hud').hidden = false
  close()
  history.replaceState(null, '', c.hole ? location.pathname + location.search : '#' + codeOf(c))
  tee()
}
// The first times one meets a thing, it says what it does.
const TELLS = { sand: 'Sand slows the ball', rough: 'Long grass slows the ball', ice: 'Ice does not slow the ball', boost: 'Makes the ball faster', spring: 'Throws the ball up', belt: 'Carries the ball along', wind: 'Wind pushes the ball', kick: 'Kicks the ball away', loop: 'Needs a hard stroke', rail: 'Carries the ball across', draw: 'Green: you can cross', pit: 'Falling in costs a stroke', pipe: 'Comes out at the same colour' }
let tips = []
function tell() {
  const l = [], put = (k, x, y, z) => { if (!(set.seen[k] >= 2) && !l.some(t => t.k === k)) l.push({ k, x, y, z }) }
  for (const k of hole.tracks) { const p = k.pts[k.pts.length / 2 | 0]; put(k.loop ? 'loop' : 'rail', ...p) }
  for (const p of hole.patches) { if (p.timed) { const [x, z] = p.world(p.L / 2, 0); put('draw', x, p.h(0, 0) + .6, z) } for (const z of p.zones) { const [x, w] = p.world(z.s, z.t); put(z.type, x, p.h(z.s, z.t) + .05, w) } }
  for (const p of hole.posts) if (p.kick) put('kick', p.x, p.y1, p.z)
  for (const p of hole.pipes) put('pipe', p.x, p.y, p.z)
  // A bridge or a rail says enough.
  if (!l.length) for (const p of hole.pools) put('pit', p.x, p.y + .15, p.z)
  tips = l.slice(0, 3)
  for (const t of tips) { set.seen[t.k] = (set.seen[t.k] || 0) + 1; t.el = el('span', {}, TELLS[t.k]) }
  $('tips').replaceChildren(...tips.map(t => t.el)); if (tips.length) save()
}
function tipsAt() {
  const on = !sheet && (mode === 'fly' || mode === 'aim' && !pulled && round.strokes.every(n => !n))
  $('tips').hidden = !on || !tips.length
  const had = []
  if (!$('tips').hidden) for (const t of tips) { const p = view.screen(t.x, t.y, t.z); t.el.style.visibility = p.front && p.x > 0 && p.x < innerWidth && p.y > 60 && p.y < innerHeight - 90 ? '' : 'hidden'; const x = clamp(p.x, 90, innerWidth - 90)
    // One above the other, if they would meet.
    let y = p.y
    for (const q of had) if (Math.abs(q.x - x) < 176 && Math.abs(q.y - y) < 38) y = q.y - 38
    had.push({ x, y }); t.el.style.left = x + 'px'; t.el.style.top = y + 'px' }
}
function load(h) {
  hole = make(h)
  clock = 0; flow = null
  view.hole(hole)
}
function tee() {
  lasts = []
  load(plans[round.hole]); tell()
  balls = round.players.map(() => null)
  view.balls.forEach(b => b.visible = false)
  $('holeNo').textContent = course.hole ? 'Practice' : `Hole ${round.hole + 1}`; $('holePar').textContent = `Par ${hole.par}`; $('holeName').textContent = hole.name
  view.zoom = 1; view.pitch = .4
  turnOf(true)
}
// Gives the word to whoever is next.
function turnOf(first = false) {
  const i = round.now
  if (!balls[i]) balls[i] = new Ball(hole, hole.tee.x, hole.tee.y, hole.tee.z)
  ball = balls[i]
  const { cup } = hole, near = Math.hypot(cup.x - ball.x, cup.z - ball.z)
  // At first one looks along the lane, later towards the cup, if it is in reach.
  const teed = round.strokes[i] === 0
  aim = teed ? hole.tee.a : near < 1.6 ? Math.atan2(cup.z - ball.z, cup.x - ball.x) : ahead()
  power = teed ? .5 : clamp(.16 + near * .085, .16, .6)
  above = false; view.look.x = view.look.y = 0; dirty = true
  list()
  if (first) { mode = 'fly'; u = 0; say(course.hole ? hole.name : `Hole ${round.hole + 1}`, `Par ${hole.par}. ${hole.hint}`) } else begin()
}
// Which way the lane goes on from the ball.
function ahead() {
  mind ||= new Mind(hole); if (mind.hole !== hole) mind = new Mind(hole)
  let n = mind.flow.at(ball.x, ball.y - BALL, ball.z), k = 0
  while (n?.next && k++ < 7) n = n.next
  return n ? Math.atan2(n.z - ball.z, n.x - ball.x) : Math.atan2(hole.cup.z - ball.z, hole.cup.x - ball.x)
}
function begin() {
  const p = me()
  if (round.players.length > 1 && round.players.filter(q => !q.bot).length !== 1 || round.players.length > 1 && !p.bot) { say(p.bot ? p.name : p.name === 'You' ? 'Your turn' : p.name, '', 1200); play('turn') }
  from = { x: ball.x, y: ball.y, z: ball.z }
  if (p.bot) {
    if (mind?.hole !== hole) mind = new Mind(hole)
    mind.off = BOTS[course.level]
    mode = 'bot'; wait = { think: mind.think(from, clock + 2.4, 60), plan: null, at: clock + 1 }
  } else mode = 'aim'
  hud()
}
function strike(a = aim, p = power) {
  if (mode !== 'aim' && mode !== 'bot') return
  from = { x: ball.x, y: ball.y, z: ball.z }
  ball.strike(a, speedOf(clamp(p, .01, 1)))
  play('strike', p); if (!me().bot) rumble(.25 + p * .5, 70)
  view.look.x = view.look.y = 0; if (!me().bot) lasts[round.now] = p
  mode = 'roll'; bounces = 0; view.yaw = a; show = false
  if (set.told < 3 && !me().bot) { set.told++; save() }
  hud()
}
const rumble = (s, ms) => { if (set.shakes) shake(s, ms) }
function heard(what, v, more) {
  const loud = clamp(v / 5, .08, 1), look = LOOKS[hole.place]
  if (what === 'wall' || what === 'kick' || what === 'knock') { bounces++; play(what, loud); if (v > 1.2 && !me().bot) rumble(Math.min(.6, v * .08), 45) }
  else if (what === 'rail' || what === 'drop' || what === 'spring') { play(what); if (!me().bot) rumble(.35, 70); if (what === 'spring') view.burst(ball.x, ball.y, ball.z, ['#ff8fc7', '#fff'], 10, 1.2) }
  else if (what === 'out') play(more ? look.glow ? 'burn' : look.deep ? 'lost' : 'splash' : 'lost')
  else play(what, what === 'rim' || what === 'land' ? loud : 1)
}
function ended() {
  const look = LOOKS[hole.place], how = ball.state, wet = how === 'out' && ball.over(), i = round.now, r = round.stroke(how), n = round.strokes[i], p = round.players[i]
  if (wet && !look.deep) view.burst(ball.x, hole.low + .12, ball.z, look.glow ? ['#ffd23f', '#ff6a1c', '#ff9a3c'] : [look.water, '#dff3ff', '#fff'], 34, 2.4)
  if (how === 'in' && n <= hole.par) view.burst(hole.cup.x, hole.cup.y + .05, hole.cup.z, ['#ffd23f', '#ff5d52', '#4fb2ff', '#5fdc7d', '#fff'], n === 1 ? 150 : n < hole.par ? 60 : 16, n === 1 ? 3.6 : 2.6)
  if (how === 'out') { ball.put(from.x, from.y, from.z); say(wet ? LOOKS[hole.place].wet : 'Off the course', r.picked ? `${LIMIT} strokes, that is enough` : 'One stroke more, from the same place') }
  else if (how === 'in') {
    say(term(n, hole.par), n === 1 ? '' : `${n} strokes`)
    if (n === 1) { play('ace'); rumble(1, 500); if (!p.bot) { set.aces++; save() } } else setTimeout(() => play(n < hole.par ? 'good' : n === hole.par ? 'fine' : 'poor'), 260)
  } else { ball.state = 'still'; if (r.picked) say('Picked up', `${LIMIT} strokes, that is enough`) }
  if (r.picked) play('poor')
  list()
  mode = 'rest'; wait = { left: how === 'in' ? 1.9 : r.picked ? 1.9 : how === 'out' ? 1.2 : .35, r }
  hud()
}
function after() {
  const { r } = wait
  if (r.done) view.balls[r.player].visible = false
  if (!r.over) return turnOf()
  if (r.end && !course.hole) records()
  mode = 'card'
  card(true)
}
function records() {
  const key = `${course.place} ${course.level} ${course.count}`
  round.players.forEach((p, i) => { if (!p.bot && !(set.best[key] <= round.total(i))) { round.record = set.best[key] !== undefined; set.best[key] = round.total(i) } })
  save()
}
function quit() {
  round = null; mode = 'menu'; ball = null
  document.body.classList.add('menu'); $('hud').hidden = true
  close(); home(); showcase()
}

// ---- what is on the screen

let calls = 0
function say(big, small = '', ms = 2100) {
  const c = $('call')
  c.replaceChildren(big, ...(small ? [el('small', {}, small)] : []))
  c.classList.remove('on'); void c.offsetWidth; c.style.animationDuration = ms + 'ms'; c.classList.add('on')
  calls++
}
function list() {
  const many = round.players.length > 1
  $('who').replaceChildren(...round.order.map(i => el('li', { className: `${i === round.now && many ? 'now' : ''} ${round.done[i] ? 'off' : ''}` }, el('i', { style: `background:${COLORS[i]}` }), many ? round.players[i].name : 'Strokes', el('span', {}, String(round.strokes[i])), round.cards[i].length ? el('small', {}, signed(round.versus(i))) : null)))
}
const key = t => el('kbd', {}, t)
function hud() {
  const free = mode === 'aim'
  $('hud').classList.toggle('free', free || mode === 'bot' && !!wait.plan)
  $('bAbove').classList.toggle('on', above); $('bRead').classList.toggle('on', !!view.reads)
  const h = $('hint'), k = input.kind
  h.replaceChildren(...(sheet || !round ? [] : mode === 'fly' ? [k === 'pad' ? key('A') : k === 'keys' ? key('Space') : 'Tap', ' to skip'] : !free || set.told >= 3 && k !== 'pad' ? [] :
    k === 'pad' ? [key('Left stick'), ' aim and power  ', ...(set.swing ? [key('Right stick'), ' pull back, let go  '] : []), key('A'), ' strike  ', key('LT'), ' slower  ', ...(set.told < 3 ? [] : [key('Y'), ' above  ', key('X'), ' slopes'])] :
      k === 'keys' ? [key('← →'), ' aim  ', key('↑ ↓'), ' power  ', key('Space'), ' strike  ', key('Shift'), ' finer'] : ['Drag to aim. Pull back from the ball and let go to strike.']))
  meter()
}
function meter() { const e = $('power'); e.style.setProperty('--p', power); const l = me() && !me().bot ? lasts[round.now] : undefined; $('last').hidden = l === undefined; if (l !== undefined) $('last').style.left = l * 100 + '%'
  e.lastElementChild.textContent = Math.round(power * 100); e.setAttribute('aria-valuenow', Math.round(power * 100)) }

function close() { if (sheet) { sheet = null; $('sheet').hidden = true; $('sheet').replaceChildren(); hud() } }
// back: what B or Esc does there.
function open(title, back, wide, ...kids) {
  sheet = { back }
  $('sheet').style.setProperty('--wide', wide)
  $('sheet').replaceChildren(el('div', {}, title ? el('h2', {}, title) : null, ...kids)); $('sheet').hidden = false
  input.cancel(); hud(); menu.at = null
  if (menu.uses || input.kind === 'pad' || far) setTimeout(() => { const f = $('sheet').querySelector('.main'); if (f) menu.take(f) }, 30)
}
const button = (text, f, main = false) => el('button', { className: main ? 'main' : '', onclick: () => { play('tap'); f() } }, text)

function table() {
  const heads = el('tr', {}, el('th', {}, 'Hole')), pars = el('tr', { className: 'par' }, el('th', {}, 'Par')), h = round.hole
  round.pars.forEach((p, i) => { heads.append(el('td', { className: i === h ? 'at' : '' }, String(i + 1))); pars.append(el('td', { className: i === h ? 'at' : '' }, String(p))) })
  heads.append(el('td', {}, 'Sum')); pars.append(el('td', {}, String(round.pars.reduce((a, b) => a + b, 0))))
  const rows = round.ranking().map(({ i, total, versus }) => {
    const r = el('tr', {}, el('th', {}, el('i', { style: `background:${COLORS[i]}` }), round.players[i].name))
    round.pars.forEach((p, k) => { const n = round.cards[i][k]; r.append(el('td', { className: `${k === h ? 'at' : ''} ${n === 1 ? 'one' : n < p ? 'under' : n > p ? 'over' : ''}` }, n === undefined ? '' : String(n))) })
    r.append(el('td', { className: 'sum' }, total ? `${total} (${signed(versus)})` : ''))
    return r
  })
  return el('div', { className: 'cards' }, el('table', {}, el('thead', {}, heads), el('tbody', {}, pars, ...rows)))
}
const width = () => `${Math.max(400, 210 + course.count * 30)}px`
function card(next = false) {
  const last = next && round.hole + 1 >= round.pars.length
  if (!next) return open('Scorecard', close, width(), table(), button('Back', close, true))
  if (!last) return open(null, () => { }, width(), table(), button('Next hole', () => { close(); round.next(); tee() }, true))
  const top = round.ranking(), first = top.filter(o => o.place === 1), many = round.players.length > 1, n = round.players[first[0].i].name
  if (course.hole) return open(null, quit, width(), table(), el('div', { className: 'stack' }, button('Another one like it', () => practise(course.hole.kind, course.hole.seed), true), button('Same hole again', () => start(course, round.players)), button('Other holes', () => { quit(); tries() }), button('Menu', quit)))
  play('over')
  open(!many ? `${top[0].total} strokes, ${signed(top[0].versus)}` : first.length > 1 ? 'A draw' : n === 'You' ? 'You win' : `${n} wins`, quit, width(), table(),
    el('p', { className: 'text' }, round.record ? 'A new record for this course. ' : '', `Code of this course: ${codeOf(course)}`),
    el('div', { className: 'stack' }, button('New course', () => start({ ...course, seed: anySeed() }, round.players), true), button('Same course again', () => start(course, round.players)), button('Menu', quit)))
}
function pause() {
  if (sheet || !round) return
  open('Pause', close, '340px', el('div', { className: 'stack' }, button('Go on', close, true), button('Scorecard', () => { close(); card() }), button('Settings', () => { open(null, () => { close(); pause() }, '430px', ...settings(() => { close(); pause() })) }), button('How to play', () => open('How to play', () => { close(); pause() }, '430px', how(), button('Back', () => { close(); pause() }, true))),
    button('Give up the round', quit)), el('p', { className: 'about' }, `${course.place === TOUR ? 'Tour' : PLACES[course.place].name}, ${LEVELS[course.level].name}. ${course.hole ? hole.name : `Code: ${codeOf(course)}`}`))
}

// ---- the menu

const pick = (label, all, now, f) => el('div', { className: 'row' }, el('span', {}, label), el('div', { className: 'pick', role: 'group', 'aria-label': label }, ...all.map(([v, name]) => { const b = button(name, () => f(v)); b.setAttribute('aria-pressed', v === now); return b })))
function draw(...kids) {
  // The same button stays chosen when the page is drawn anew.
  const l = [...$('pages').querySelectorAll('button,input')], i = l.indexOf(document.activeElement)
  $('pages').className = page
  $('pages').replaceChildren(...kids.filter(Boolean))
  if (i >= 0) $('pages').querySelectorAll('button,input')[i]?.focus({ preventScroll: true })
}
let page = 'home'
function home() {
  page = 'home'
  const change = o => { const place = set.place; Object.assign(set, o); if (set.people + set.bots < 1) set.people = 1; save(); home(); if (set.place !== place) showcase() }
  const count = (label, k, min, max) => el('div', { className: 'row' }, el('span', {}, label), el('div', { className: 'step' }, ...[-1, 0, 1].map(d => d ? Object.assign(button(d < 0 ? '−' : '+', () => change({ [k]: clamp(set[k] + d, min, max) })), { ariaLabel: `${d < 0 ? 'Fewer' : 'More'}: ${label}` }) : el('b', {}, String(set[k])))))
  const best = set.best[`${set.place} ${set.level} ${set.count}`]
  draw(
    pick('Place', [...SPOTS.map(k => [k, PLACES[k].name]), [TOUR, 'Tour']], set.place, place => change({ place })),
    el('div', { className: 'row' }, pick('Difficulty', LEVELS.map((l, i) => [i, l.name]), set.level, level => change({ level })), el('p', { className: 'about' }, LEVELS[set.level].about)),
    pick('Holes', LENGTHS.map(n => [n, String(n)]), set.count, n => change({ count: n })),
    el('div', { className: 'two' }, count('Players', 'people', set.bots ? 0 : 1, 6), count('Computer players', 'bots', 0, 3)),
    set.people + set.bots > 1 ? pick('Turns', [[false, 'One stroke each'], [true, 'A whole hole each']], set.whole, whole => change({ whole })) : null,
    el('div', { className: 'acts' }, button('Play', () => start({ place: set.place, level: set.level, count: set.count, seed: anySeed() }), true), button('Practice', tries), button('How to play', helps), button('Settings', () => { page = 'settings'; draw(...settings(home)) })),
    el('p', { className: 'about' }, best !== undefined ? `Your best here: ${best} strokes` : 'Another course every round')
  )
}
function tries() {
  page = 'tries'
  draw(el('h2', {}, 'Practice'), el('p', { className: 'text' }, 'Every kind of hole there is. Pick one to try it.'),
    el('div', { className: 'kinds' }, ...Object.entries(KINDS).map(([k, { name, hint }]) => { const b = button(name, () => practise(k)); b.append(el('small', {}, hint)); return b })), button('Back', home, true))
  $('menu').scrollTop = 0
}
const HOW = [
  ['Fingers or mouse', [['Drag anywhere', 'Aim'], ['Pull back from the ball, let go', 'Strike. Further back is harder'], ['Pinch or wheel', 'Closer or further away'], ['Hold while it rolls', 'Faster']]],
  ['Controller', [['Left stick', 'Aim to the sides, power up and down'], ['A or RT', 'Strike, hold for faster'], ['LT', 'Aim slowly'], ['Cross', 'A tiny bit at a time'], ['LB, RB', 'Power in big steps'], ['Right stick', 'Look around'], ['Y, X', 'From above, slopes'], ['View, Menu', 'Scorecard, pause']]],
  ['Keys', [['← →, ↑ ↓', 'Aim, power'], ['Shift', 'Finer'], ['Space', 'Strike, hold for faster'], ['V, R, C, Tab', 'From above, slopes, behind the ball, scorecard']]]
]
function how() {
  const k = input.kind === 'pad' || pads().length ? 1 : phone || input.kind === 'touch' ? 0 : -1, l = k >= 0 ? [HOW[k], ...HOW.filter((_, i) => i !== k && !(phone && i === 2))] : HOW
  return el('div', { className: 'stack' }, el('p', { className: 'text' }, `Get the ball into the cup with as few strokes as you can. Off the course costs one stroke more, and after ${LIMIT} the ball is picked up. Yellow and black things move: their path is on the ground, so pick your moment. Red and white bumpers kick, orange makes the ball faster, pink throws it up, and small arrows show where the ground slopes. A ball that is too fast jumps over the cup. The white mark on the power bar is your last stroke.`),
    ...l.map(([name, rows]) => el('table', { className: 'how' }, el('caption', { style: 'text-align:left;font-weight:750;padding:4px 0' }, name), el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, c))))))))
}
function helps() { page = 'how'; draw(el('h2', {}, 'How to play'), how(), button('Back', home, true)); $('menu').scrollTop = 0 }
function settings(back) {
  const again = () => { save(); mixed(); const l = settings(back); if (round) open(null, sheet.back, '430px', ...l); else draw(...l) }
  const yes = (label, k) => { const b = button(set[k] ? 'On' : 'Off', () => { set[k] = !set[k]; again() }); b.setAttribute('aria-pressed', !!set[k]); return el('label', { className: 'set' }, el('span', {}, label), b) }
  const slide = (label, k, min, max, step) => el('label', { className: 'set' }, el('span', {}, label), el('input', { type: 'range', min, max, step, value: set[k], oninput: e => { set[k] = +e.target.value; save(); mixed() } }))
  const code = el('input', { className: 'code', maxLength: 7, placeholder: 'G10ABCD', autocomplete: 'off', spellcheck: false, 'aria-label': 'Code of a course' }), says = el('p', { className: 'about' })
  const go = () => { const c = courseOf(code.value); if (c) start(c); else says.textContent = 'There is no course with this code' }
  code.addEventListener('keydown', e => { if (e.key === 'Enter') go() })
  return [el('h2', {}, 'Settings'), el('div', { className: 'stack' }, slide('Aiming speed', 'sens', .3, 2.2, .1), yes('Controller: strike with the right stick', 'swing'), slide('Controller: dead zone', 'dead', .04, .35, .01), yes('Controller: rumble', 'shakes'), yes('Sound', 'sound'), slide('Volume', 'loud', .1, 1, .1),
    el('div', { className: 'set' }, el('span', {}, 'Full screen'), button(document.fullscreenElement ? 'Leave' : 'Open', full)),
    ...(round ? [] : [el('div', { className: 'set' }, el('span', {}, 'Play a course by its code'), el('div', { className: 'acts' }, code, button('Play', go))), says])), button('Back', back, true)]
}
function full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })?.catch(() => { }) } catch { } }

// Behind the menu one flies around some hole of the place.
function showcase() {
  const p = set.place === TOUR ? SPOTS[Math.random() * 4 | 0] : set.place, l = plan({ place: p, level: 1, count: 9, seed: anySeed() })
  load(l.find(h => ['leap', 'mill', 'loop', 'rail', 'tower', 'draw', 'overpass', 'bridge', 'uturn', 'tunnel'].includes(h.kind)) || l[0]); demo = 0
  view.line([]); view.u.ball.value.set(0, 999, 0)
}

// ---- one picture after the other

const input = new Input($('screen'), {
  playing: () => !!round && !sheet, free: () => mode === 'aim' && !sheet,
  ball: () => view.screen(ball.x, ball.y, ball.z),
  skip: () => { if (mode !== 'fly') return false; u = 1; return true },
  turn: d => { aim += d; dirty = true }, tilt: d => { view.pitch = clamp(view.pitch + d, .14, 1.35) }, zoom: k => { view.zoom = clamp(view.zoom * k, .5, 2.2) },
  look: (x, y, dt) => { const l = view.look, on = x || y; if (on) { l.x = clamp(l.x + x * dt * 2.6, -Math.PI, Math.PI); l.y = clamp(l.y + y * dt * 1.4, -.35, .95) } else { const k = 1 - Math.exp(-dt * 5); l.x -= l.x * k; l.y -= l.y * k } },
  power: p => { power = clamp(p, 0, 1); dirty = true; meter() },
  more: d => { const was = power; power = clamp(power + d, .02, 1); if (Math.floor(was * 20) !== Math.floor(power * 20)) play('tick'); dirty = true; meter() },
  strike: () => strike(),
  pull: (at, go) => {
    if (at) { pulled = at; power = at.p; dirty = true; meter() } else { const a = aim + (pulled?.a || 0); pulled = null; if (go) { power = go.p; aim = a; strike() } else { power = clamp(power, .16, 1); dirty = true } }
    const b = $('band')
    b.toggleAttribute('hidden', !pulled)
    if (pulled) { const c = view.screen(ball.x, ball.y, ball.z); for (const [k, v] of Object.entries({ x1: c.x, y1: c.y, x2: pulled.x, y2: pulled.y })) b.firstElementChild.setAttribute(k, v); b.lastElementChild.setAttribute('cx', pulled.x); b.lastElementChild.setAttribute('cy', pulled.y) }
  },
  key: k => {
    if (k === 'pause') pause()
    else if (k === 'card') card()
    else if (k === 'above' || k === 'back' && above) { above = !above; topYaw = aim }
    else if (k === 'read') view.reads = !view.reads
    else if (k === 'behind') { view.look.x = view.look.y = 0; view.pitch = .4; view.zoom = 1; aim = Math.atan2(hole.cup.z - ball.z, hole.cup.x - ball.x); dirty = true }
    hud()
  }
}, set)
let pulled = null
const menu = new Menu({
  root: () => sheet ? $('sheet') : $('menu'),
  back: () => { play('tap'); if (sheet) sheet.back(); else if (page !== 'home') home() },
  turn: d => { if (sheet || page !== 'home') return; set.level = clamp(set.level + d, 0, 3); save(); home() },
  go: () => { if (sheet) { if (round && mode !== 'card') close(); else $('sheet').querySelector('.main')?.click() } else if (page === 'home') $('pages').querySelector('.main').click() }
})
keep(() => !!round && !sheet)

// Where the ball would go. How much of it one gets to see is the difficulty.
const ghost = new Ball({ near() { } }, 0, 0, 0)
function preview() {
  const l = LEVELS[course.level], pts = [], a = aim + (pulled?.a || 0)
  ghost.hole = hole; ghost.still = true; ghost.put(ball.x, ball.y, ball.z).strike(a, speedOf(Math.max(power, .01)))
  let far = 0, last = 0, hits = 0, x = ball.x, z = ball.z
  for (let i = 0; i < 2400 && ghost.state === 'rolls' && far < l.guide && hits <= l.bounces; i++) {
    ghost.step(0, w => { if (w === 'wall' || w === 'kick') hits++ })
    far += Math.hypot(ghost.x - x, ghost.z - z); x = ghost.x; z = ghost.z
    if (far - last > Math.max(.1, l.guide / 40)) { last = far; pts.push([ghost.x, ghost.y, ghost.z]) }
  }
  view.line(pts)
}

let was = performance.now(), left = 0, kind = ''
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(.1, (now - was) / 1000)
  was = now
  tick(dt, now)
}
function tick(dt, now) {
  if (!round || sheet) menu.frame(now)
  else menu.was = Array(17).fill(true)
  input.frame(dt)
  if (kind !== input.kind) { kind = input.kind; if (round) hud() }
  if (round && !sheet) play_(dt)
  else if (!round) { clock += dt; demo += dt; const a = demo * .09 + 1, w = view.above(a), k = .74, side = innerWidth > 760 ? -.16 : 0; for (const i of ['x', 'y', 'z']) view.eye[i] = w['t' + i] + (w[i] - w['t' + i]) * k; view.eye.y *= .72; const d = Math.hypot(w.x - w.tx, w.z - w.tz) * side * 2; view.eye.tx = w.tx + Math.sin(a) * -d; view.eye.ty = 0; view.eye.tz = w.tz + Math.cos(a) * d }
  if (!hole) return
  rolling(mode === 'roll' && ball?.on && !sheet ? ball.speed : 0, ball?.ground)
  view.frame(now / 1000, clock, dt, round && ball)
  view.pace(dt, set.sharp === 'auto')
}
let slow = 0
function play_(dt) {
  // It also goes faster while the ball only creeps, or waits for something to pass.
  slow = mode === 'roll' && ball.speed < .16 ? slow + dt : 0
  const fast = mode !== 'roll' ? 1 : Math.max(input.fast ? 3 : 1, slow > .7 ? 4 : 1)
  // The mills turn all the time, and the ball rolls in the same small steps.
  left += dt * fast
  while (left >= STEP) {
    left -= STEP; clock += STEP
    if (mode === 'roll') { ball.step(clock, heard); if (ball.state !== 'rolls') ended() }
  }
  if (mode === 'fly') { u += dt / 4.2; if (u >= 1) { mode = 'pause'; begin() } }
  if (mode === 'rest') { wait.left -= dt; if (wait.left <= 0) after() }
  if (!round || sheet && mode !== 'card') return
  if (mode === 'bot') bot(dt)
  balls.forEach((b, i) => b && view.put(i, b.x, b.y, b.z, !(round.done[i] && !(mode === 'rest' && i === wait.r.player)) && (b === ball || Math.hypot(b.x - ball.x, b.z - ball.z) > .14) && (i === round.now || round.strokes[i] > 0 || mode === 'rest')))
  const seen = mode === 'aim' || mode === 'bot' && wait.plan
  if (seen && dirty) { preview(); dirty = false } else if (!seen && view.dots.count) { view.line([]); dirty = true }
  tipsAt()
  view.trail(ball, mode === 'roll' && ball.speed > .9)
  // The camera.
  if (mode === 'fly') view.fly(clamp(u, 0, 1), ball, aim)
  else if (mode === 'card') view.go(view.above(aim), dt, 1.2)
  else if (above) view.go(view.above(topYaw), dt, 5)
  else {
    if (mode === 'aim' || mode === 'bot') view.yaw += turn(view.yaw, aim) * (1 - Math.exp(-dt * 16))
    else if (ball.pipe) { }
    else { const v = Math.hypot(ball.vx, ball.vz); if (v > .5 && mode === 'roll') view.yaw += turn(view.yaw, Math.atan2(ball.vz, ball.vx)) * (1 - Math.exp(-dt * clamp(v * .45, .3, 1.5))) }
    view.go(view.aimed(ball, view.yaw), dt, mode === 'aim' || mode === 'bot' ? 11 : 6)
  }
}
// The computer thinks a little in each picture, turns, waits, and strikes.
function bot(dt) {
  if (!wait.plan) {
    const t = performance.now()
    while (performance.now() - t < 7) { const r = wait.think.next(); if (r.done) { wait.plan = mind.slip(r.value); dirty = true; hud(); break } }
    return
  }
  const { a, p, t } = wait.plan, d = turn(aim, a)
  // The time it found good may be over by now: then once more around.
  if (wait.turned === undefined && clock > t - .9) { wait.turned = 0; if (hole.movers.length) { let w = t; while (w < clock + 1) w += hole.period; wait.plan.t = hole.movers.length === 1 ? w : clock + 1 } else wait.plan.t = clock + 1 }
  wait.turned ??= 0
  aim += d * (1 - Math.exp(-dt * 6)); power += (p - power) * (1 - Math.exp(-dt * 6)); dirty = true; meter()
  if (clock >= wait.plan.t && Math.abs(d) < .01) { aim = a; power = p; strike(a, p) }
}

for (const t of ['pointerdown', 'keydown']) addEventListener(t, unlock, true)
$('bPause').addEventListener('click', pause)
$('bAbove').addEventListener('click', () => { if (mode === 'aim') { above = !above; topYaw = aim; hud() } })
$('bRead').addEventListener('click', () => { view.reads = !view.reads; hud() })
addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && (sheet || !round)) { e.stopImmediatePropagation(); if (sheet) sheet.back(); else if (page !== 'home') home() } }, true)
addEventListener('resize', () => view.size())
document.addEventListener('visibilitychange', () => { if (document.hidden) { rolling(0); if (round && mode !== 'card') pause() } })
view.size()
home(); showcase()
const link = courseOf(location.hash.slice(1))
if (link) start(link)
// For tests, and for whoever wants to look inside.
window.golf = { view, input, tick, start, courseOf, make, load, set, strike, get state() { return { mode, round, hole, ball, aim, power, clock, sheet, above } }, aim: (a, p) => { aim = a; power = p; dirty = true }, end: () => { u = 1 } }
requestAnimationFrame(frame)
