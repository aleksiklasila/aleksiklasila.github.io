import { View } from './view.js'
import { Input, shake } from './input.js'
import { Menu } from './pads.js'
import { keep, pads, phone, far } from './wire.js'
import { sound, unlock, play, rolling } from './sound.js'
import { Round, signed, term } from './round.js'
import { KINDS, PLACES, SPOTS, LEVELS, LONGS } from './holes.js'
import { LENGTHS, TOUR, MIXED, plan, make, one, codeOf, courseOf, anySeed } from './courses.js'
import { LOOKS, COLORS } from './looks.js'
import { Ball } from './physics.js'
import { Mind } from './bot.js'
import { BALL, STEP, LIMIT, clamp, speedOf, turn } from './shared.js'

const $ = id => document.getElementById(id)
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k !== null && k !== undefined)); return e }

// ---- settings

// How much one sees of where the ball will go: how far, and past how many walls.
const LINES = [{ name: 'Long', far: 6.5, hits: 3 }, { name: 'Medium', far: 3.5, hits: 2 }, { name: 'Short', far: 1.6, hits: 1 }, { name: 'Very short', far: .7, hits: 0 }, { name: 'None', far: 0, hits: 0 }]
// How far off the computer's strokes are.
const BOTS = [{ name: 'Weak', a: .075, p: .16 }, { name: 'Fair', a: .05, p: .11 }, { name: 'Good', a: .032, p: .075 }, { name: 'Strong', a: .018, p: .042 }]

// What the page with settings has. Vibration only for who wants it.
const PREFS = { sound: true, loud: .8, effects: 1, around: .5, vibrate: false, sens: 1, swing: false, dead: .14, sharp: 'auto', shadows: true, fly: true, trail: true, names: true, line: 1, foe: 1 }
const FIRST = { ...PREFS, place: 'garden', level: 0, count: 9, long: 1, people: 1, bots: 0, whole: false, best: {}, aces: 0, told: 0 }
let set = { ...FIRST }
try { set = { ...FIRST, ...JSON.parse(localStorage.minigolf || '{}') } } catch { }
if (![...SPOTS, TOUR].includes(set.place)) set.place = 'garden'
if (!LEVELS[set.level]) set.level = 0
if (!LINES[set.line]) set.line = 1
if (!BOTS[set.foe]) set.foe = 1
if (!LENGTHS.includes(set.count)) set.count = 9
if (![...LONGS.keys(), MIXED].includes(set.long)) set.long = 1
set.people = clamp(set.people | 0, 0, 6); set.bots = clamp(set.bots | 0, 0, 3)
const save = () => { try { localStorage.minigolf = JSON.stringify(set) } catch { } }

// ---- the round

const view = new View($('screen'))
// Makes the settings count.
const apply = () => { Object.assign(sound, { on: set.sound, level: set.loud, effects: set.effects, around: set.around }); view.quality(set.sharp, set.shadows) }
apply()
let lasts = []
let course = null, round = null, hole = null, balls = [], aim = 0, power = .4, mode = 'menu', clock = 0, u = 0, ball = null, from = null, above = false, plans = [], mind = null, wait = 0, sheet = null, bounces = 0, dirty = true, topYaw = 0, demo = 0, show = false, flow = null
// mode: menu, fly, aim, bot, roll, rest, card. What stops the clock is a sheet.
const me = () => round.players[round.now]

// Practice: one hole of a kind, as often as one likes.
function practise(kind, not) {
  const h = one(set.place, set.level, set.long, kind, not)
  if (h) start({ place: h.place, level: h.level, count: 1, long: h.long, seed: h.seed, hole: h }, round?.players || [{ name: 'You' }])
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
// Until the very first stroke a finger shows how it goes: back from the ball.
function lead() {
  const on = mode === 'aim' && !sheet && set.told < 1 && input.kind !== 'pad' && input.kind !== 'keys', b = $('band')
  if (pulled) return
  b.toggleAttribute('hidden', !on)
  if (!on) return
  const c = view.screen(ball.x, ball.y, ball.z), t = clock % 2.2, y = c.y + 95 * Math.min(1, t / 1.1) ** .7
  b.style.opacity = clamp((1.7 - t) * 4, 0, .8)
  for (const [k, v] of Object.entries({ x1: c.x, y1: c.y, x2: c.x, y2: y })) b.firstElementChild.setAttribute(k, v)
  b.lastElementChild.setAttribute('cx', c.x); b.lastElementChild.setAttribute('cy', y)
}
function load(h, no = 0) {
  hole = make(h); hole.no = no
  clock = 0; flow = null
  view.hole(hole)
}
function tee() {
  lasts = []
  load(plans[round.hole], course.hole ? 0 : round.hole + 1)
  balls = round.players.map(() => null)
  view.balls.forEach(b => b.visible = false)
  $('holeNo').textContent = course.hole ? 'Practice' : `Hole ${round.hole + 1}`; $('holePar').textContent = `Par ${hole.par}`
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
  if (first && set.fly) { mode = 'fly'; u = 0 } else begin()
  if (first && !set.fly) { view.yaw = aim; view.go(view.aimed(ball, aim), 0) }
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
  if (round.players.length > 1 && round.players.filter(q => !q.bot).length !== 1 || round.players.length > 1 && !p.bot) play('turn')
  from = { x: ball.x, y: ball.y, z: ball.z }
  if (p.bot) {
    if (mind?.hole !== hole) mind = new Mind(hole)
    mind.off = BOTS[set.foe]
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
const rumble = (s, ms) => { if (set.vibrate) shake(s, ms, input.kind) }
function heard(what, v, more) {
  const loud = clamp(v / 5, .08, 1), look = LOOKS[hole.place]
  if (what === 'kick') view.kicked(ball.x, ball.z)
  if (what === 'wall' || what === 'kick' || what === 'knock') { bounces++; play(what, loud); if (v > 1.2 && !me().bot) rumble(Math.min(.6, v * .08), 45) }
  else if (what === 'rail' || what === 'drop' || what === 'spring') { play(what); if (!me().bot) rumble(.35, 70); if (what === 'spring') view.burst(ball.x, ball.y, ball.z, ['#ff8fc7', '#fff'], 10, 1.2) }
  else if (what === 'out') play(more ? look.glow ? 'burn' : look.deep ? 'lost' : 'splash' : 'lost')
  else play(what, what === 'rim' || what === 'land' ? loud : 1)
}
function ended() {
  const look = LOOKS[hole.place], how = ball.state, wet = how === 'out' && ball.over(), i = round.now, r = round.stroke(how), n = round.strokes[i], p = round.players[i]
  if (wet && !look.deep) view.burst(ball.x, Math.max(hole.low + .12, ball.y), ball.z, look.glow ? ['#ffd23f', '#ff6a1c', '#ff9a3c'] : [look.water, '#dff3ff', '#fff'], 34, 2.4)
  if (how === 'in' && n <= hole.par) view.burst(hole.cup.x, hole.cup.y + .05, hole.cup.z, ['#ffd23f', '#ff5d52', '#4fb2ff', '#5fdc7d', '#fff'], n === 1 ? 150 : n < hole.par ? 60 : 16, n === 1 ? 3.6 : 2.6)
  if (how === 'in' && set.names) pop(term(n, hole.par), hole.cup, n === 1 ? 'ace' : n < hole.par ? 'under' : n === hole.par ? 'par' : 'over')
  else if (how === 'out') pop('+1', ball, 'over')
  if (how === 'out') { ball.put(from.x, from.y, from.z) }
  else if (how === 'in') {
    if (n === 1) { play('ace'); rumble(1, 500); if (!p.bot) { set.aces++; save() } } else setTimeout(() => play(n < hole.par ? 'good' : n === hole.par ? 'fine' : 'poor'), 260)
  } else { ball.state = 'still' }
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
  // On to the next hole at once. The card comes at the end.
  if (!r.end) { round.next(); return tee() }
  mode = 'card'
  card(true)
}
function records() {
  const key = `v2 ${course.place} ${course.level} ${course.count} ${course.long}`
  round.players.forEach((p, i) => { if (!p.bot && !(set.best[key] <= round.total(i))) { round.record = set.best[key] !== undefined; set.best[key] = round.total(i) } })
  save()
}
function quit() {
  round = null; mode = 'menu'; ball = null
  document.body.classList.add('menu'); $('hud').hidden = true
  close(); home(); showcase()
}

// ---- what is on the screen

// What a stroke came to rises from where it happened, and is gone.
let up = null
function pop(text, at, kind) {
  up = { x: at.x, y: Math.max(at.y, hole.low), z: at.z, t: 0, long: kind === 'ace' ? 2.4 : 1.5 }
  $('pop').textContent = text; $('pop').className = kind
}
function rise(dt) {
  if (!up) return
  up.t += dt
  const u = up.t / up.long, p = view.screen(up.x, up.y + .35 + .4 * (1 - (1 - Math.min(1, u * 1.6)) ** 3), up.z), k = Math.min(1, u * 9), e = $('pop')
  if (u >= 1 || !round) { up = null; e.style.opacity = 0; return }
  e.style.opacity = p.front ? Math.min(k, (1 - u) * 4) : 0
  e.style.transform = `translate(${clamp(p.x, 90, innerWidth - 90)}px,${clamp(p.y, 70, innerHeight - 70)}px) translate(-50%,-100%) scale(${.6 + k * .4 + Math.sin(k * Math.PI) * .18})`
}
function list() {
  const many = round.players.length > 1
  $('who').replaceChildren(...round.order.map(i => el('li', { className: `${i === round.now && many ? 'now' : ''} ${round.done[i] ? 'off' : ''}` }, el('i', { style: `background:${COLORS[i]}` }), many ? round.players[i].name : 'Strokes', el('span', {}, String(round.strokes[i])), round.cards[i].length ? el('small', {}, signed(round.versus(i))) : null)))
}
function hud() {
  const free = mode === 'aim'
  $('hud').classList.toggle('free', free || mode === 'bot' && !!wait.plan)
  $('bAbove').classList.toggle('on', above); $('bRead').classList.toggle('on', !!view.reads)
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
  if (!next) return open('Scorecard', close, width(), table(), button('Back', close, true))
  const top = round.ranking(), first = top.filter(o => o.place === 1), many = round.players.length > 1, n = round.players[first[0].i].name
  if (course.hole) return open(null, quit, width(), table(), el('div', { className: 'stack' }, button('Another one like it', () => practise(course.hole.kind, course.hole.seed), true), button('Same hole again', () => start(course, round.players)), button('Other holes', () => { quit(); tries(); $('menu').scrollTop = 0 }), button('Menu', quit)))
  play('over')
  open(!many ? `${top[0].total} strokes, ${signed(top[0].versus)}` : first.length > 1 ? 'A draw' : n === 'You' ? 'You win' : `${n} wins`, quit, width(), table(),
    el('p', { className: 'text' }, round.record ? 'A new record for this course. ' : '', `Code of this course: ${codeOf(course)}`),
    el('div', { className: 'stack' }, button('New course', () => start({ ...course, seed: anySeed() }, round.players), true), button('Same course again', () => start(course, round.players)), button('Menu', quit)))
}
function pause() {
  if (sheet || !round) return
  open('Pause', close, '340px', el('div', { className: 'stack' }, button('Go on', close, true), button('Scorecard', () => { close(); card() }), button('Settings', () => { open(null, () => { close(); pause() }, '430px', ...settings(() => { close(); pause() })) }), button('How to play', () => open('How to play', () => { close(); pause() }, '430px', how(), button('Back', () => { close(); pause() }, true))),
    button('Give up the round', quit)), el('p', { className: 'about' }, `${course.place === TOUR ? 'Tour' : PLACES[course.place].name}, ${LEVELS[course.level].name}, ${(LONGS[course.long]?.name || 'Mixed').toLowerCase()} holes. ${course.hole ? hole.name : `Code: ${codeOf(course)}`}`))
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
  const change = o => { const place = set.place; Object.assign(set, o); if (set.people + set.bots < 1) set.people = 1; save(); home(); if (set.place !== place || 'long' in o) showcase() }
  const count = (label, k, min, max) => el('div', { className: 'row' }, el('span', {}, label), el('div', { className: 'step' }, ...[-1, 0, 1].map(d => d ? Object.assign(button(d < 0 ? '−' : '+', () => change({ [k]: clamp(set[k] + d, min, max) })), { ariaLabel: `${d < 0 ? 'Fewer' : 'More'}: ${label}` }) : el('b', {}, String(set[k])))))
  const best = set.best[`v2 ${set.place} ${set.level} ${set.count} ${set.long}`]
  draw(
    pick('Place', [...SPOTS.map(k => [k, PLACES[k].name]), [TOUR, 'Tour']], set.place, place => change({ place })),
    el('div', { className: 'row' }, pick('Difficulty', LEVELS.map((l, i) => [i, l.name]), set.level, level => change({ level })), el('p', { className: 'about' }, LEVELS[set.level].about)),
    pick('Aiming line', LINES.map((l, i) => [i, l.name]), set.line, line => change({ line })),
    pick('Holes', LENGTHS.map(n => [n, String(n)]), set.count, n => change({ count: n })),
    el('div', { className: 'row' }, pick('Hole length', [...LONGS.map((l, i) => [i, l.name]), [MIXED, 'Mixed']], set.long, long => change({ long })), el('p', { className: 'about' }, LONGS[set.long]?.about || 'Some of each length')),
    el('div', { className: 'two' }, count('Players', 'people', set.bots ? 0 : 1, 6), count('Computer players', 'bots', 0, 3)),
    set.bots ? pick('Computer plays', BOTS.map((b, i) => [i, b.name]), set.foe, foe => change({ foe })) : null,
    set.people + set.bots > 1 ? pick('Turns', [[false, 'One stroke each'], [true, 'A whole hole each']], set.whole, whole => change({ whole })) : null,
    el('div', { className: 'acts' }, button('Play', () => start({ place: set.place, level: set.level, count: set.count, long: set.long, seed: anySeed() }), true), button('Practice', () => { tries(); $('menu').scrollTop = 0 }), button('How to play', helps), button('Settings', () => { page = 'settings'; draw(...settings(home)) })),
    el('p', { className: 'about' }, best !== undefined ? `Your best here: ${best} strokes` : 'Another course every round')
  )
}
function tries() {
  page = 'tries'
  draw(el('h2', {}, 'Practice'),
    pick('Hole length', [...LONGS.map((l, i) => [i, l.name]), [MIXED, 'Mixed']], set.long, long => { set.long = long; save(); tries() }),
    el('div', { className: 'kinds' }, ...Object.entries(KINDS).map(([k, { name }]) => button(name, () => practise(k)))), button('Back', home, true))
}
const HOW = [
  ['Fingers or mouse', [['Drag anywhere', 'Aim'], ['Pull back from the ball, let go', 'Strike. Further back is harder'], ['Pinch or wheel', 'Closer or further away'], ['Hold while it rolls', 'Faster']]],
  ['Controller', [['Left stick', 'Aim to the sides, power up and down'], ['A or RT', 'Strike, hold for faster'], ['LT', 'Aim slowly'], ['Cross', 'A tiny bit at a time'], ['LB, RB', 'Power in big steps'], ['Right stick', 'Look around'], ['Y, X', 'From above, slopes'], ['View, Menu', 'Scorecard, pause']]],
  ['Keys', [['← →, ↑ ↓', 'Aim, power'], ['Shift', 'Finer'], ['Space', 'Strike, hold for faster'], ['V, R, C, Tab', 'From above, slopes, behind the ball, scorecard']]]
]
function how() {
  const k = input.kind === 'pad' || pads().length ? 1 : phone || input.kind === 'touch' ? 0 : -1, l = k >= 0 ? [HOW[k], ...HOW.filter((_, i) => i !== k && !(phone && i === 2))] : HOW
  return el('div', { className: 'stack' }, el('p', { className: 'text' }, `Get the ball into the cup with as few strokes as you can. Off the course costs one stroke more, and after ${LIMIT} (more on a hole with a high par) the ball is picked up. A ball that is too fast jumps over the cup.`),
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
  const code = el('input', { className: 'code', maxLength: 8, placeholder: 'G111ABCD', autocomplete: 'off', spellcheck: false, 'aria-label': 'Code of a course' }), says = el('p', { className: 'about' })
  const go = () => { const c = courseOf(code.value); if (c) start(c); else says.textContent = 'There is no course with this code' }
  code.addEventListener('keydown', e => { if (e.key === 'Enter') go() })
  return [el('h2', {}, 'Settings'),
    part('Sound', yes('Sound', 'sound'), ...(set.sound ? [slide('Volume', 'loud', 0, 1, .05, knock), slide('Ball and obstacles', 'effects', 0, 1, .05, knock), slide('Wind', 'around', 0, 1, .05)] : [])),
    part('Vibration', yes('Vibration (phone and controller)', 'vibrate', () => rumble(.6, 120))),
    part('Controls', slide('Aiming speed', 'sens', .3, 2.2, .1), yes('Controller: strike with the right stick', 'swing'), slide('Controller: dead zone', 'dead', .04, .35, .01)),
    part('Picture', sharp, yes('Shadows', 'shadows'), yes('Trail behind the ball', 'trail'), line('Full screen', button(document.fullscreenElement ? 'Leave' : 'Open', full))),
    part('Game', pick('Aiming line', LINES.map((l, i) => [i, l.name]), set.line, v => { set.line = v; dirty = true; again() }), pick('Computer plays', BOTS.map((b, i) => [i, b.name]), set.foe, v => { set.foe = v; again() }), yes('Fly over each hole first', 'fly'), yes('Show results over the cup', 'names'), ...(round ? [] : [line('Play a course by its code', el('div', { className: 'acts' }, code, button('Play', go))), says])),
    el('div', { className: 'acts' }, button('Back', back, true), button('Reset settings', () => { Object.assign(set, PREFS); again() }))]
}
function full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })?.catch(() => { }) } catch { } }

// Behind the menu one flies around some hole of the place.
function showcase() {
  const p = set.place === TOUR ? SPOTS[Math.random() * 4 | 0] : set.place, l = plan({ place: p, level: 1, count: 9, long: set.long, seed: anySeed() })
  load(l.find(h => ['leap', 'mill', 'loop', 'rail', 'tower', 'draw', 'overpass', 'bridge', 'uturn', 'tunnel', 'islands', 'switchback', 'coaster', 'pond', 'crossing', 'maze', 'plateau'].includes(h.kind)) || l[0]); demo = 0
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
    const b = $('band'); b.style.opacity = 1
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

// Where the ball would go, as far as one wants to see it.
const ghost = new Ball({ near() { } }, 0, 0, 0)
function preview() {
  const l = LINES[set.line], pts = [], a = aim + (pulled?.a || 0)
  ghost.hole = hole; ghost.still = true; ghost.put(ball.x, ball.y, ball.z).strike(a, speedOf(Math.max(power, .01)))
  let far = 0, last = 0, hits = 0, x = ball.x, z = ball.z
  for (let i = 0; i < 2400 && ghost.state === 'rolls' && far < l.far && hits <= l.hits; i++) {
    ghost.step(0, w => { if (w === 'wall' || w === 'kick') hits++ })
    far += Math.hypot(ghost.x - x, ghost.z - z); x = ghost.x; z = ghost.z
    if (far - last > Math.max(.1, l.far / 40)) { last = far; pts.push([ghost.x, ghost.y, ghost.z]) }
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
  view.frame(now / 1000, clock, dt, round && ball, mode === 'aim' || mode === 'bot' ? aim : view.yaw)
  rise(dt)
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
  if (mode === 'fly') { u += dt / (4.2 + view.wide * .12); if (u >= 1) { mode = 'pause'; begin() } }
  if (mode === 'rest') { wait.left -= dt; if (wait.left <= 0) after() }
  if (!round || sheet && mode !== 'card') return
  if (mode === 'bot') bot(dt)
  balls.forEach((b, i) => b && view.put(i, b.x, b.y, b.z, !(round.done[i] && !(mode === 'rest' && i === wait.r.player)) && (b === ball || Math.hypot(b.x - ball.x, b.z - ball.z) > .14) && (i === round.now || round.strokes[i] > 0 || mode === 'rest')))
  const seen = mode === 'aim' || mode === 'bot' && wait.plan
  if (seen && dirty) { preview(); dirty = false } else if (!seen && view.dots.count) { view.line([]); dirty = true }
  lead()
  view.trail(ball, set.trail && mode === 'roll' && ball.speed > .9)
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
