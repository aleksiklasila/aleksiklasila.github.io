import { MOST, ranking } from './sim.js'
import { open as openMatch } from './modes.js'
import { briefed, doing, ticks } from './brief.js'
import { SITES, sitesFor, prepare, settle, planOf, codeOf, mapOf } from './maps.js'
import { Shelf } from './shelf.js'
import { TIMES, timesOf } from './mood.js'
import { Brain, NAMES, botKit } from './bot.js'
import { Buddy } from './buddy.js'
import { called, moans, how, ended as endOf } from './calls.js'
import { View } from './view.js'
import { Input, LAYOUT, unit } from './input.js'
import { pads, phone, far, Setup } from './wire.js'
import { Menu } from './pads.js'
import { Own } from './own.js'
import { DOES, WALKS, PADS, KEYS, CURVES, bind, padMap, keyMap, buttonName, keyName } from './binds.js'
import { Hud, table } from './hud.js'
import { Room, LETTERS, tidy, valid } from './net.js'
import { Mirror, welcome, state, told, heard, carry, partyOf, kitOf, EVERY } from './sync.js'
import { near } from './rack.js'
import { WEAPONS, PRIMARY, SIDE, RACE, ARMS, given } from './weapons.js'
import { MODES, sided, TEAMS, LEVELS, HEALING, HEALS_AS, STEP, clamp, ahead } from './shared.js'
import { eye } from './physics.js'
import { sound, unlock, play, listen, mix, feel, ground, struck, reload, hush } from './sound.js'
import { qr, qrPath } from './qr.js'

const $ = id => document.getElementById(id)
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids); return e }

// ---- settings

const FIRST = {
  mode: 'tdm', site: 'any', time: 'any', no: [], goal: { ...Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, m.goal])), horde: 20 }, arms: 'all', best: {}, mates: 1, count: 10, level: 1, healing: HEALS_AS, team: 0, kit: ['mako', 'stub'], name: '', look: Math.random() * 8 | 0,
  sens: 1, adsSens: 1, mouse: 1, curve: true, assist: 2, shooting: 'button', aim: 'tap', sights: false, release: true, sprint: true, stick: 'floating', reach: 1, hand: 'right', fire2: true, opacity: .7, layout: {},
  gyro: 'off', gyroSens: 1, tiltInvert: false, invert: false, shakes: false, speed: false, names: false, sound: true, loud: .8, fov: 80, sharp: 'auto', plays: '', full: true,
  buttons: 'usual', own: {}, keys: {}, dead: .12, curveOf: 'usual', swapSticks: false, padSprint: false, padTap: false, mouseTap: false, lowTap: false,
  split: 1, wide: false, others: [2, 3, 4].map(n => ({ name: `Player ${n}`, kit: ['mako', 'stub'], look: Math.random() * 8 | 0, side: 'same', sens: 1, invert: false, buttons: 'usual' }))
}
let set = { ...FIRST }
try { const s = JSON.parse(localStorage.rigops); for (const k in FIRST) if (typeof s[k] === typeof FIRST[k]) set[k] = s[k] } catch { }
set.kit = kitOf(set.kit)
if (!MODES[set.mode]) set.mode = 'tdm'
if (!ARMS[set.arms]) set.arms = 'all'
if (!HEALING[set.healing]) set.healing = HEALS_AS
if (!Object.hasOwn(TIMES, set.time)) set.time = 'any'
if (!sitesFor(set.mode).includes(set.site)) set.site = 'any'
set.goal = { ...FIRST.goal, ...set.goal }
if (!Array.isArray(set.no)) set.no = []
set.split = clamp(Math.round(set.split), 1, 4)
set.others = FIRST.others.map((o, i) => ({ ...o, adsSens: set.adsSens, assist: set.assist, ...set.others[i] })).map(o => ({ ...o, kit: kitOf(o.kit) }))
const save = () => { try { localStorage.rigops = JSON.stringify(set) } catch { } }

// ---- the parts

const view = new View($('screen').firstElementChild, set.sharp === 'high' || !(far || !phone && set.plays === 'pad')), input = new Input($('touch'), $('screen'), set)
// Played with controllers from far away: an Xbox, or whoever says so. A device
// that is no phone but claims to have only a screen to touch may be a TV too.
let maybe = !phone && !far && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches)
if (!phone && !far) addEventListener('pointerdown', e => { if (e.pointerType === 'touch') maybe = true }, true)
let xbox = false
// A TV is far away: 1600 by 900 with smooth edges looks much the same from the
// sofa, and there is far less to paint than in Full HD and more.
function budget() {
  const small = xbox && set.sharp !== 'high'
  view.pixels = small ? 1.44e6 : 0
  if (small || set.sharp === 'low' || set.sharp === 'auto' && view.weak) view.slim(true); else if (set.sharp === 'high') view.slim(false)
  view.resize()
}
function plays(how) {
  if (how) { set.plays = how; save() }
  xbox = far || !phone && set.plays === 'pad'
  if (maybe && set.plays === 'other') input.touch = true
  input.never = xbox
  if (xbox) input.touch = false
  document.documentElement.classList.toggle('tv', xbox)
  budget()
}
plays()
// Those who play at this screen. The first can use anything, others a gamepad.
const seats = [0, 1, 2, 3].map(i => {
  const over = $('seat').content.firstElementChild.cloneNode(true), under = $('below').content.firstElementChild.cloneNode(true), own = i ? Object.create(set, Object.fromEntries(['sens', 'adsSens', 'assist', 'invert', 'buttons'].map(k => [k, { get: () => set.others[i - 1][k] }]))) : set
  $('hud').prepend(over); $('under').append(under)
  return { i, me: null, input: i ? new Input(null, null, own) : input, hud: new Hud(over, under), get kit() { return i ? set.others[i - 1].kit : set.kit }, set kit(v) { if (i) set.others[i - 1].kit = v; else set.kit = v } }
})
const hud = seats[0].hud, here = () => seats.filter(s => s.me)
hud.nades = v => { const b = document.querySelector('[data-b=nade]'); b.querySelector('em').textContent = v; b.classList.toggle('none', !v) }

// Who has which gamepad. Nobody's is taken away as long as it is there.
function deal() {
  const l = here(), all = pads().map(p => p.index), n = l.length
  if (n < 2) { input.port = undefined; return }
  if (input.port === undefined || input.port < 0 && !input.typed && all.length >= n) l.forEach((s, i) => { s.input.port = all[all.length >= n || xbox ? i : i - 1] ?? -1 })
  for (const s of l) if (!all.includes(s.input.port)) s.input.port = -1
  for (const s of l) if (s.input.port < 0 && (s.i || xbox)) s.input.port = all.find(k => !l.some(o => o.input.port === k)) ?? -1
}
// How large the signs are, and where.
function arrange() {
  const n = Math.max(1, here().length), parts = view.split(n)
  document.body.classList.toggle('many', n > 1)
  document.documentElement.style.setProperty('--far', clamp(innerHeight / 780, 1, 1.6))
  seats.forEach((s, i) => {
    s.hud.box.hidden = s.hud.under.hidden = i >= n
    if (i < n) s.hud.place(parts[i], input.touch && n < 2 ? 1 : clamp(Math.min(innerWidth * parts[i][2] / 900, innerHeight * parts[i][3] / 420), .5, xbox ? 1.7 : 1.25))
  })
}
let game = null, next = null, busy = false, room = null, ready = false, paused = false, away = false, ended = 0, page = 'match', lobbyText = ''
const guest = () => !!room && !room.host
const others = () => room?.host ? [...room.links].filter(l => l.party) : []
const alone = () => !room || room.host && !others().length

document.body.classList.toggle('touch', input.touch)
input.on.touch = () => { document.body.classList.toggle('touch', input.touch); arrange() }
for (const s of seats) {
  s.input.on.pause = () => { if (game) { if (here().length > 1 && !paused && !ended) personal(s); else pause(!paused) } }
  // Another gun for the next life, with a gamepad.
  s.input.on.pick = by => { if (!game || !s.me || s.me.alive || !choices().length) return; const l = choices(); equip(s, 0, l[(Math.max(0, l.indexOf(s.kit[0])) + by + l.length) % l.length]); offer(s) }
}
// ---- the menu of one person, see own.js

function personal(s) {
  if (s.own.isOpen) return s.own.close()
  s.input.active = false; s.input.rest()
  if (!s.i && document.pointerLockElement) document.exitPointerLock()
  s.own.open()
}
const shutAll = () => { for (const s of seats) s.own.hide() }
// What each can change for themselves: their guns, and how they turn and aim.
function rowsOf(s) {
  const at = s.i ? set.others[s.i - 1] : set, mouse = !s.i && !input.touch && !(input.port >= 0), A = ARMS[game.arms || 'all'], fix = v => +v.toFixed(2)
  const gun = (label, slot, l) => ({
    label, show: () => WEAPONS[held(slot, l)].name, by: d => equip(s, slot, l[(l.indexOf(held(slot, l)) + d + l.length) % l.length]),
    about: () => { const w = WEAPONS[held(slot, l)]; return { text: w.kind, bars: strength(w) } }
  })
  const held = (slot, l) => l.includes(s.kit[slot]) ? s.kit[slot] : l[0]
  const num = (label, key, min, max) => ({ label, long: true, show: () => at[key].toFixed(2), by: d => { at[key] = fix(clamp(at[key] + d * .05, min, max)); save() } })
  const pick = (label, key, l, then) => ({ label, show: () => l.find(o => o[0] === at[key])?.[1] ?? l[0][1], by: d => { at[key] = l[(Math.max(0, l.findIndex(o => o[0] === at[key])) + d + l.length) % l.length][0]; play('tap'); save(); then?.() } })
  return [
    ...game.rules.bare ? [] : [[A.main, 'Next gun'], [A.side, 'Next second gun']].flatMap(([l, t], slot) => l.length > 1 ? [gun(t, slot, l)] : []),
    mouse ? num('Mouse speed', 'mouse', .2, 3) : num('Turning speed', 'sens', .3, 2.5), num('In the sights', 'adsSens', .3, 2),
    ...mouse ? [] : [pick('Aim help', 'assist', [[0, 'Off'], [1, 'Low'], [2, 'Mid'], [3, 'High']])],
    pick('Invert up and down', 'invert', [[false, 'Off'], [true, 'On']]),
    ...mouse || input.touch && !s.i ? [] : [pick('Buttons', 'buttons', [...Object.entries(PADS).map(([k, p]) => [k, p.name]), ['own', 'Own']], () => s.input.learn())],
    { label: 'Continue', act: () => s.own.close() }, { label: alone() ? 'Pause for all' : 'Main menu', act: () => pause(true) }
  ]
}
for (const s of seats) s.own = new Own(s.hud.at.own, {
  rows: () => rowsOf(s),
  shut() { if (!game || paused || ended) return; s.input.rest(); s.input.active = true; if (!s.i && !input.touch && !xbox && !(input.port >= 0)) input.capture() }
})
// The keys belong to the first one.
addEventListener('keydown', e => { if (!seats[0].own.isOpen || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input')) return; if (seats[0].own.key(e.code)) e.preventDefault() })

// The setting is kept, but not the leave to feel how the phone is turned.
addEventListener('click', () => { input.tilt() })
input.on.deaf = () => { if (set.gyro === 'off') return; const t = 'This phone does not tell how it is turned.'; if (game && !paused) hud.news(t); else note(t) }
for (const s of seats) s.input.on.table = on => { if (!game || paused) return; $('table').hidden = !on; if (on) $('table').replaceChildren(...table(game)) }

// ---- a match

function begin(g) {
  game = g
  ended = 0; paused = false
  shutAll()
  document.body.classList.remove('menu', 'over')
  view.clear()
  seats.forEach((s, i) => {
    const p = s.me = (g.mine || [g.me])[i] || null
    if (!p) return
    s.input.rest()
    s.input.active = true
    s.input.yaw = p.yaw; s.input.pitch = 0
    s.hud.start(g, p)
    s.hud.at.dead.hidden = true
  })
  view.wide = set.wide
  view.seat(here().map(s => s.me))
  input.port = undefined
  input.typed = false
  deal()
  arrange()
  guard()
  $('menu').hidden = $('together').hidden = $('table').hidden = true
  $('hud').hidden = $('touch').hidden = false
  // Or a button that is not seen would still get the keys.
  document.activeElement?.blur?.()
  input.place()
  lag = 0
  const pad = xbox || input.pad.used || menu.uses
  if (!input.touch && !xbox) { input.capture(); if (!pad) setTimeout(() => { if (game === g && !paused && !g.over && !document.pointerLockElement && !input.pad.used) hud.news('Click to look around with the mouse', 3000) }, 1200) }
  view.fov = set.fov
  view.pace.reset()
  awake()
  play('go')
}
// B on a gamepad is also "back" in the browser of an Xbox: not out of a match.
function guard() { if (xbox && !history.state?.rig) history.pushState({ rig: 1 }, '') }
addEventListener('popstate', () => { if (xbox && game) guard() })
// The button that takes the gun at one's feet: the one that loads.
function lies(g, s) { return s.me.alive && near(g, s.me) && (s.input.pad.used ? buttonName(s.input.map.load[0], s.input.pad.id) : input.touch ? '⟳' : keyName(keyMap(set.keys).load[0])) }
// What is missing before someone can play.
function needs(s) {
  const p = s.input.pad
  if (xbox && !p.used && !here().some(o => o.input.pad.used)) return 'Press a button on the controller. If nothing happens: pause, then Controller setup'
  if (s.input.port !== -1 || !s.i && !xbox) return ''
  return `${s.me.name}: ${pads().length ? 'connect another controller' : 'press a button on a controller'}`
}

function bot(g, team) {
  const used = new Set(g.soldiers.map(p => p.name)), names = NAMES.filter(n => !used.has(n)), p = g.add({ name: names[g.dice() * names.length | 0] || 'Bot', bot: true, team, kit: botKit(g.dice), look: g.dice() * 8 | 0 })
  p.brain = g.rules.horde ? new Buddy(p, settle(g.map), 2) : new Brain(p, settle(g.map), g.level)
  return p
}
// Bots fill up what people leave free, and make teams even.
function fill(g) {
  const people = g.soldiers.filter(p => !p.bot).length, want = Math.max(set.count, people)
  if (g.rules.horde) {
    // Mates only, and fewer of them the more people there are.
    const mates = g.people.filter(p => p.bot), n = clamp(set.split + set.mates - people, 0, 3)
    while (mates.length > n) g.remove(mates.pop())
    for (let i = mates.length; i < n; i++) bot(g, 1)
    return
  }
  const bots = () => g.soldiers.filter(p => p.bot), of = t => g.soldiers.filter(p => p.team === t).length
  if (!sided(g.rules)) {
    while (g.soldiers.length > want && bots().length) g.remove(bots()[0])
    while (g.soldiers.length < want) bot(g)
    return
  }
  // As many on both sides, also when more people than that are on one.
  const half = Math.max(Math.ceil(want / 2), ...[1, 2].map(t => g.soldiers.filter(p => !p.bot && p.team === t).length))
  for (const t of [1, 2]) {
    while (of(t) > half && bots().some(p => p.team === t)) g.remove(bots().find(p => p.team === t))
    while (of(t) < half) bot(g, t)
  }
}

// The place and layout of the coming match. A new one each time, that nobody has
// played before: see shelf.js.
const shelf = new Shelf({ version: window.rigVersion || 'workshop', store: (() => { try { return localStorage } catch { return null } })() })
let place = '', making = null
function choose(site = set.site) {
  const all = sitesFor(set.mode)
  if (!all.includes(site)) site = 'any'
  const free = all.filter(k => k !== place)
  // Rather one that is ready than one to wait for.
  if (site === 'any') { const l = free.filter(k => shelf.has(k, set.no).length), from = l.length ? l : free; site = from[Math.random() * from.length | 0] }
  place = site
  next = null
  const mine = making = shelf.take(site, set.no).then(o => { if (making === mine) { next = o; making = null } }, e => { console.error(e); if (making === mine) { making = null; note('That did not work. Reload the page.') } })
  return mine
}
// Somebody knows which one it shall be.
function takes(o) { making = null; next = o; place = o.site }
// Until there is one. It may change its mind on the way.
async function chosen() { if (!next && !making) choose(); while (making) await making; return next }
// More of them, while nobody plays.
function stock() {
  const all = sitesFor(set.mode), rest = all.filter(k => k !== place).sort(() => Math.random() - .5)
  shelf.stock(game && !ended || guest() ? [] : set.site === 'any' ? [...rest, place].filter(k => all.includes(k)) : [place], set.no)
}
// Builds it, for the match or to be seen behind the menu.
const soon = () => new Promise(r => setTimeout(r, 30))
async function build(o) {
  const time = o.time ?? set.time
  // A slow phone does not wait for all of the light, it comes in on the way.
  const lit = () => Promise.race([view.loading, new Promise(r => setTimeout(r, 6000))])
  if (view.map?.site === o.site && view.map.seed === o.seed && view.map.time === time) { await lit(); return view.map }
  await soon()
  const map = Object.assign(prepare(o.site, o.seed), { time })
  view.load(map)
  await lit()
  return map
}
async function show() {
  if (game && !ended) return
  if (!game) { busy = true; buttons() }
  const n = await chosen()
  // Another one was asked for meanwhile: that one is shown, by who asked.
  if (n !== next) return
  try { if (n) { lobby(); if (!game) await build(n) } } finally { if (next === n || game) busy = false; buttons() }
  stock()
}

// Before a match on a TV: is the controller one, or still a mouse?
function asks(then) {
  if (!(xbox || maybe && !set.plays) || wire.sure || wire.skipped) return false
  wire.show(false, then)
  return true
}
async function start() {
  unlock()
  if (!ready || busy) return
  if (guest()) return
  if (asks(start)) return
  seize(!input.touch && !xbox)
  busy = true
  buttons()
  let map
  try { const n = await chosen(); if (!n) return; map = await build(n); settle(map) } finally { busy = false; buttons() }
  next = null
  shelf.stock([])
  const horde = MODES[set.mode].horde, o = { map, mode: set.mode, goal: set.goal[set.mode], level: set.level, healing: set.healing, arms: MODES[set.mode].horde || MODES[set.mode].bare ? 'all' : set.arms }
  // Fewer at once where there is more to draw, or less to draw it with.
  const g = openMatch(horde ? { ...o, crowd: view.weak || set.split > 2 ? 18 : phone || set.split > 1 ? 24 : 32 } : { ...o, limit: 600 })
  const team = mine()
  g.me = g.add({ ...team[0], team: horde || MODES[set.mode].single ? 1 : set.team })
  g.mine = [g.me, ...team.slice(1).map(o => g.add({ ...o, team: beside(g, g.me, o) }))]
  g.mine.forEach((p, i) => { p.here = true; p.seat = i })
  if (room) for (const l of others()) admit(g, l)
  fill(g)
  g.step({ x: 0, z: 0, yaw: 0, pitch: 0 })
  for (const p of g.soldiers) { p.back = 0 }
  g.step({ x: 0, z: 0, yaw: 0, pitch: 0 })
  g.events.length = 0
  begin(g)
  if (room) for (const l of others()) l.send(welcome(g, l.soldiers.map(p => p.id)))
  lobby()
}
// All who play at this screen, and the team of who comes with someone.
const mine = () => [{ name: set.name || (set.split > 1 ? 'Player 1' : 'You'), kit: set.kit, look: set.look }, ...set.others.slice(0, set.split - 1).map(({ name, kit, look, side }) => ({ name, kit, look, side }))]
const beside = (g, p, o) => g.rules.horde || g.rules.single ? 1 : g.rules.teams ? o.side === 'other' ? 3 - p.team : p.team : 0
function admit(g, l) {
  const room = MOST - g.soldiers.filter(p => !p.bot).length
  l.soldiers = []
  for (const o of l.party.slice(0, Math.max(1, room))) {
    const p = g.add({ ...o, team: l.soldiers.length ? beside(g, l.soldiers[0], o) : g.rules.horde ? 1 : o.team, bot: false })
    p.link = l
    // Comes in when their phone has built the map.
    p.away = true
    p.carry = carry
    l.soldiers.push(p)
  }
}

function quit() {
  game = null
  ended = 0
  for (const s of seats) { s.input.active = false; s.me = null }
  paused = false
  awake()
  if (document.pointerLockElement) document.exitPointerLock()
  view.clear()
  document.body.classList.add('menu')
  document.body.classList.remove('over')
  $('hud').hidden = $('touch').hidden = $('table').hidden = true
  for (const s of seats) { s.hud.at.scope.hidden = true; s.hud.at.blood.style.opacity = 0; s.hud.box.classList.remove('down') }
  arrange()
  $('menu').hidden = false
  if (room?.host) { for (const l of others()) l.soldiers = null; room.tell({ t: 'menu' }) }
  open(page === 'score' ? 'match' : page)
  if (guest()) lobby(); else { next = null; show() }
}

// For finding out what holds a device up.
const took = { n: 0, ms: 0, own: 0 }
function speed(ms, own) {
  took.n++; took.ms += ms; took.own += own
  if (took.ms < 500) return
  const a = view.about
  $('speed').textContent = `${Math.round(1000 * took.n / took.ms)} fps · page ${(took.own / took.n).toFixed(1)} ms${a.chip ? ` · chip ${a.chip.toFixed(1)} ms` : ''} · ${a.calls} draws · ${a.size} · ${a.name}`
  took.n = took.ms = took.own = 0
}
function pause(yes) {
  if (!game || yes === paused || ended && !yes) return
  paused = yes
  shutAll()
  for (const s of here()) { s.input.active = !yes; s.input.rest() }
  $('menu').hidden = !yes
  $('touch').hidden = yes
  $('hud').hidden = yes
  $('table').hidden = true
  if (yes) { if (document.pointerLockElement) document.exitPointerLock(); open('score') }
  else { unlock(); seize(!input.touch && !xbox && !menu.uses) }
  awake()
}

function finish() {
  ended = performance.now()
  shutAll()
  document.body.classList.add('over')
  for (const s of here()) { s.input.active = false; s.input.rest() }
  const o = game.over, none = sided(game.rules) ? !o.team : !o.p
  play('over')
  if (!guest()) choose().then(stock)
  if (game.rules.horde) {
    const n = game.score[1]
    if (n > (set.best[game.map.site] || 0)) { set.best = { ...set.best, [game.map.site]: n }; save() }
    for (const s of here()) s.hud.call(...endOf(game, s.me.team))
  } else for (const s of here()) s.hud.call(none ? 'Draw' : (sided(game.rules) ? o.team === s.me.team : o.p === s.me.id) ? 'Victory' : sided(game.rules) ? 'Defeat' : `${game.find(o.p)?.name || 'Someone'} wins`)
  const g = game
  setTimeout(() => {
    if (game !== g) return
    paused = true
    if (document.pointerLockElement) document.exitPointerLock()
    $('menu').hidden = false; $('hud').hidden = $('touch').hidden = true
    for (const s of seats) s.hud.at.scope.hidden = true
    open('score')
  }, 2600)
}

// What the ear and the eye get to know.
const CALLS = { 2: 'Double kill', 3: 'Triple kill', 4: 'Four in a row' }, ROWS = { 5: 'On fire', 8: 'Unstoppable', 12: 'Rig boss' }
function happen(e) {
  const g = game, p = g.find(e.p), own = !!p && here().some(s => s.me === p), all = f => { for (const s of here()) f(s, s.me) }
  view.event(g, e)
  if (g.rules.horde && called(g, e, { all, play, own: q => here().some(s => s.me === q) })) return
  if (briefed(g, e, { all, play, own: q => here().some(s => s.me === q) })) return
  if (e.e === 'shot') {
    // Loudest is what is a danger: a foe who shoots this way, then the other
    // foes, then friends.
    const [hx, hy, hz] = e.h[0] || e.o, aim = [hx - e.o[0], hy - e.o[1], hz - e.o[2]], far = Math.hypot(...aim) || 1
    const past = me => { const a = [me.x - e.o[0], me.y + 1.2 - e.o[1], me.z - e.o[2]], t = clamp((a[0] * aim[0] + a[1] * aim[1] + a[2] * aim[2]) / far, 0, far + 4); return Math.hypot(a[0] - aim[0] / far * t, a[1] - aim[1] / far * t, a[2] - aim[2] / far * t) }
    const foe = here().filter(s => g.foes(s.me, p || s.me))
    play(e.w, own ? .8 : foe.some(s => past(s.me) < 5) ? 1 : foe.length ? .7 : .42, own ? null : { x: e.o[0], y: e.o[1], z: e.o[2], up: 0 }, e.p)
    // One hears that the magazine is almost empty.
    if (own) { const w = WEAPONS[e.w], left = p.guns?.[p.held]?.mag; if (w && w.mag > 9 && left <= w.mag * .25) play('low', 1.3 - left / w.mag * 3) }
    const [x, y, z, kind] = e.h[0], d = [x - e.o[0], y - e.o[1], z - e.o[2]], l = Math.hypot(...d) || 1
    // Where others hit is only of use close by.
    if (kind === 1 && l > 1.5 && (own || here().some(s => Math.hypot(x - s.me.x, y - s.me.y - 1, z - s.me.z) < 7))) play('hit-' + struck(x, y, z, d.map(v => v / l)), own ? .6 : .9, { x: x - d[0] / l * .2, y: y - d[1] / l * .2, z: z - d[2] / l * .2, up: 0 })
    all((s, me) => {
      if (me === p || !me.alive || !g.foes(me, p || me)) return
      const a = [me.x - e.o[0], me.y + 1.5 - e.o[1], me.z - e.o[2]], t = clamp((a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / l, 0, l)
      if (t > 3 && Math.hypot(e.o[0] + d[0] / l * t - me.x, e.o[1] + d[1] / l * t - me.y - 1.5, e.o[2] + d[2] / l * t - me.z) < 1.8) play('near', 1, { x: e.o[0] + d[0] / l * t, y: e.o[1] + d[1] / l * t, z: e.o[2] + d[2] / l * t, up: 0 })
    })
  } else if (e.e === 'nade' && p) play('pin', own ? .8 : 1, own ? null : p)
  else if (e.e === 'stab') play('stab', 1, own ? null : p)
  else if (e.e === 'boom') play('boom', 1.4, e)
  else if (e.e === 'tink') play('tink', 1, e)
  else if (e.e === 'splash') play('splash', 1, { x: e.x, y: -10, z: e.z })
  else if (e.e === 'hurt') all((s, me) => {
    if (me === p) { play('hurt'); if (set.shakes && input.touch) navigator.vibrate?.(e.d > 40 ? 60 : 25); s.input.rumble(clamp(e.d / 60, .3, 1), 120); const by = g.find(e.by); if (by && by !== me) s.hud.harm(by) }
    else if (e.by === me.id) { s.hud.hit(e.head, e.hp <= 0); play(e.head ? 'headhit' : 'hit') }
  })
  else if (e.e === 'kill') {
    if (!here().some(s => s.me.id === e.p || s.me.id === e.by)) play('die', .5, p)
    all((s, me) => {
      s.hud.fell(g, e)
      if (me === p) { me.killer = e.by; me.drowned = e.w === 'sea'; play('die'); s.input.rumble(1, 260); fallen(s, e) }
      else if (e.by === me.id) {
        play(e.multi > 1 || ROWS[e.row] ? 'multi' : 'kill', 1, null, 0, e.multi > 1 ? 2 ** (Math.min(e.multi - 2, 4) / 6) : 1)
        if (set.shakes && input.touch) navigator.vibrate?.([20, 40, 30])
        s.hud.call(ROWS[e.row] || CALLS[Math.min(4, e.multi)] || (e.head ? 'Headshot' : ''))
      }
    })
  } else if (e.e === 'spawn') all((s, me) => {
    if (me !== p) return
    const i = s.input
    i.yaw = e.yaw; i.pitch = 0; me.pitch = 0; i.aims = i.lows = false; i.show(); s.hud.at.dead.hidden = true; play('swap')
  })
  else if (e.e === 'took') all((s, me) => { if (me === p) play('take') })
  else if (e.e === 'load') reload(WEAPONS[e.w], own ? .7 : .8, own ? null : p, e.p)
  else if (e.e === 'dry' || e.e === 'swap') play(e.e, own ? 1 : .7, own ? null : p)
  else if (e.e === 'hold') { if (e.t === 1 || e.t === 2) play('tap') }
  else if (e.e === 'over') finish()
}

function fallen(s, e) {
  const me = s.me, by = game.find(e.by), p = s.hud.at.dead.querySelector('p')
  const told = how(game, e)
  p.textContent = told ? told[0].toUpperCase() + told.slice(1) : e.w === 'sea' ? 'Overboard' : e.w === 'fall' ? 'A long way down' : by === me ? 'Your own grenade' : `${by?.name || 'Someone'} · ${e.w === 'nade' ? 'Grenade' : WEAPONS[e.w].name}${e.head ? ', headshot' : ''}${by?.alive ? ` · ${Math.ceil(by.hp)} health left` : ''}`
  offer(s)
  s.hud.at.dead.hidden = false
}
// The first guns one may have in this match.
const choices = () => game.rules.bare ? [] : ARMS[game.arms || 'all'].main
// The guns to choose from while one waits.
function offer(s) {
  s.hud.at.again.replaceChildren(...choices().map(k => { const b = el('button', { textContent: WEAPONS[k].name, className: k === given(game.arms, s.kit)[0] ? 'on' : '' }); b.addEventListener('pointerdown', ev => { ev.preventDefault(); equip(s, 0, k); offer(s) }); return b }))
}
// Counts from the next time that one comes in.
function equip(s, slot, key) {
  s.kit = slot ? [s.kit[0], key] : [key, s.kit[1]]
  save()
  play('tap')
  if (s.me && game) { if (guest()) room.tell({ t: 'kit', kit: s.kit, ...s.i && { s: s.i } }); else s.me.kit = s.kit }
  else if (guest()) introduce()
}

// ---- time

let then = 0, lag = 0, sent = 0, steps = 0, feet = 0
function frame(now) {
  requestAnimationFrame(frame)
  wire.frame()
  if (wire.open) menu.live = false
  else if (!$('menu').hidden || !$('together').hidden) menu.frame(now); else menu.live = false
  // Who plays with a controller has no use for buttons on the screen.
  if (input.touch && input.pad.used && performance.now() - input.pressedAt < 200) { input.touch = false; input.on.touch() }
  if (!ready) return
  const ms = now - then, dt = clamp(ms / 1000, 0, .1)
  // Behind the menu every second picture is enough.
  if (!game && ms < 30 && !view.stale) return
  then = now
  const began = performance.now()
  const g = game, runs = g && !((paused || view.back.lost) && alone()) && !(guest() && away)
  if (runs) {
    deal()
    for (const s of here()) {
      const i = s.input, me = s.me
      if (i.active) i.gamepad(dt); else if (s.own.isOpen) s.own.frame(i.mine(), now)
      if (paused && alone()) break
      i.zoom = me.alive ? 1 + (g.gun(me).zoom - 1) * me.aim : 1
      if (i.active) i.assist(g, me, dt)
      const o = [me.x, me.y + eye(me), me.z], d = ahead(i.yaw + me.kx, i.pitch + me.ky), w = g.gun(me)
      i.onTarget = null
      if (me.alive) { const far = g.world.ray(...o, ...d, w.pellets > 1 ? 22 : 110), hit = g.meets(me, o, d, far); if (hit) i.onTarget = hit.p }
    }
    if (guest()) g.look()
    lag = Math.min(lag + dt, .12)
    while (lag >= STEP) {
      lag -= STEP
      steps++
      for (const p of g.soldiers) if (!guest() || p.here) { p.ox = p.x; p.oy = p.y; p.oz = p.z; if (p.here) { p.okx = p.kx; p.oky = p.ky; p.olow = p.low; p.oaim = p.aim } }
      const l = here()
      for (const { me, input: i } of l) { me.want = i.active ? i.want(g, me) : { x: 0, z: 0, yaw: i.yaw, pitch: i.pitch }; me.flew = !me.ground }
      g.step(g.me.want)
      for (const { me } of l) if (me.flew && me.ground && me.fell > 4) { play('land', clamp(me.fell / 12, .2, 1)); me.lift = (me.lift || 0) - me.fell * .012 }
      if (room?.host && steps % EVERY === 0) broadcast(g)
      if (game !== g) return
    }
    if (g.events.length) { const l = g.events; g.events = []; if (room?.host) queue.push(...l); for (const e of l) { happen(e); if (game !== g) return } }
    sounds(g)
    for (const { me, hud } of here()) if (!me.alive && !g.over) hud.at.dead.querySelector('b').textContent = me.back === Infinity ? g.mode === 'one' ? 'No lives left' : 'You are back in the next round' : me.back > .1 ? `Back in ${Math.ceil(me.back)}` : 'Coming in…'
    if (guest() && now - heardAt > 3500 && !away) hud.news('Waiting for the host…', 800)
  }
  const l = here()
  view.frame(g, l.length ? l.map(s => s.input) : [input], g && !guest() || runs ? lag / STEP : 1, dt)
  if (g) {
    listen(view.cams.map((c, i) => ({ x: c.camera.position.x, y: c.camera.position.y, z: c.camera.position.z, yaw: l[i]?.input.yaw || 0 })))
    if (!paused) l.forEach((s, i) => { s.hud.fov = view.cams[i].camera.fov * Math.PI / 180; s.hud.frame(g, s.input, dt); s.hud.need(g.over ? '' : needs(s) || lies(g, s)); s.hud.does(doing(g, s.me)) })
  }
  if (set.sharp === 'auto' && !document.hidden) view.keepUp(ms)
  if (set.speed) speed(ms, performance.now() - began)
}
view.onGate = (g, on) => { if (!game) return; const b = g.boxes[0] || g.trap, at = { x: (b.x1 + b.x2) / 2, y: b.y1 ?? b.y, z: (b.z1 + b.z2) / 2 }; if (!g.trap) play('gate', 1.6, at); else if (!on) play('fire', 1, at) }
// Steps of everyone, by how far they went.
let beat = 0
function sounds(g) {
  feel(g.world)
  // Little health: the heart, faster the less there is.
  const low = Math.min(...here().map(s => s.me.alive ? s.me.hp : 100))
  if (low < 25 && !g.over && (g.time > beat || beat - g.time > 2)) { play('heart', .3 + (25 - low) / 80); beat = g.time + .62 + low / 80 }
  ticks(g, play)
  if (g.rules.horde || g.rules.single) moans(g, here().map(s => s.me), play)
  for (const p of g.soldiers) {
    // Whatever stops the loading stops the sound of it.
    if (p.load > 0 && p.alive) p.heard = true; else if (p.heard) { p.heard = false; hush(p.id) }
    if (!p.alive || !p.ground) { p.walked = 0; continue }
    const v = Math.hypot(p.vx, p.vz)
    p.walked = (p.walked || 0) + v * .0167
    if (p.walked > 2.1) { p.walked = 0; if (v > 2.8 && !(p.low > .5)) play('step-' + ground(p), p.here ? .28 : p.zed ? .45 : g.foes(g.me, p) ? 1 : .5, p.here ? null : p) }
  }
}

// ---- friends

const queue = []
let heardAt = 0
function broadcast(g) {
  const s = state(g), ev = queue.splice(0)
  for (const l of others()) {
    if (!l.soldiers) continue
    const e = ev.length && told(ev, l.soldiers.map(p => p.id))
    if (e) l.send(e)
    l.quick(s)
  }
}
function note(text) { $('note').textContent = text; $('note').hidden = !text }
function introduce() { const [me, ...more] = mine(); room.tell({ t: 'hi', ...me, name: set.name || 'Guest', team: set.team, with: more }) }

function host() {
  if (room) return
  room = new Room(null, {
    ready: () => invite(), state: t => invite(t), ended: t => { room = null; note(t); lobby(); invite() }, join() { },
    leave(l) {
      if (l.soldiers && game) { for (const p of l.soldiers) game.remove(p); fill(game) }
      lobby()
    },
    message(l, m) {
      if (m.t === 'hi') {
        l.party = partyOf(m)
        const names = [...mine(), ...others().filter(o => o !== l).flatMap(o => o.party)].map(o => o.name)
        for (const o of l.party) { for (let i = 2, n = o.name; names.includes(o.name); i++) o.name = `${n.slice(0, 10)} ${i}`; names.push(o.name) }
        if (game && !l.soldiers) {
          if (game.over) { l.send('{"t":"wait"}') } else {
            // In place of a bot.
            const o = l.party[0], bots = game.soldiers.filter(p => p.bot && !p.zed && (game.rules.horde || !sided(game.rules) || !o.team || p.team === o.team))
            if (bots.length && (game.rules.horde || game.soldiers.length >= set.count)) { const b = bots[bots.length - 1]; if (sided(game.rules)) o.team = b.team; game.remove(b) }
            admit(game, l)
            for (const p of l.soldiers) p.back = 0
            fill(game)
            l.send(welcome(game, l.soldiers.map(p => p.id)))
          }
        }
        lobby()
      } else if (m.t === 'built') { if (game && m.key === codeOf(game.map)) for (const p of l.soldiers || []) if (p.away) { p.away = false; p.back = 0 } }
      else if (game && l.soldiers?.[m.s | 0]) heard(game, l.soldiers[m.s | 0], m)
    }
  })
  lobby()
}

function join(code) {
  pending = null
  if (room) room.close()
  if (game) quit()
  note('')
  room = new Room(code, {
    state: t => { lobbyText = t; party([], t) }, join() { heardAt = performance.now(); introduce() }, leave() { if (game) hud.news('Connecting again…', 4000) },
    ended(t) { room = null; if (game) quit(); note(t); lobby() },
    message(l, m) {
      heardAt = performance.now()
      if (m.t === 'start') {
        pending = [m]
        if (ready) enter()
      } else if (m.t === 'lobby') { party(m.list.map(n => String(n).slice(0, 14)), String(m.text).slice(0, 200)); const o = mapOf(m.map); if (o && ready && !game && !pending) build({ ...o, time: String(m.time) }).catch(() => { }) }
      else if (m.t === 'menu') { pending = null; if (game) quit(); party([], 'The host is choosing the next match') }
      else if (m.t === 'wait') party([], 'This match just ended, the next one is yours too')
      else if (m.t === 'away') { away = !!m.yes; if (game && away) hud.news('The host is away for a moment', 60000); else if (game) hud.news('The host is back', 1200) }
      else if (pending) { if (m.t === 'e') pending.push(m) }
      else if (game instanceof Mirror) game.hear(m)
    }
  })
  history.replaceState(null, '', location.pathname)
  party([], 'Connecting…')
}
let pending = null
async function enter() {
  const mine = pending, m = mine[0]
  away = false
  if (!SITES[m.site] || !Number.isInteger(m.seed)) { pending = null; return }
  if (game) quit()
  note('')
  party([], `Building the ${SITES[m.site].name.toLowerCase()}…`)
  try {
    const map = await build({ site: m.site, seed: m.seed, time: String(m.time) })
    if (pending !== mine || !room) return
    pending = null
    come(m, map)
    for (const e of mine.slice(1)) game?.hear(e)
    room.tell({ t: 'built', key: codeOf(map) })
  } catch (e) { console.error(e); pending = null; room?.close(); room = null; note('That did not work. Reload the page on both phones.'); lobby() }
}
function come(m, map) {
  const g = new Mirror(m, t => { for (const l of room?.links || []) l.send(t) }, t => { for (const l of room?.links || []) l.quick(t) }, map)
  if (!g.me) throw Error('no soldier')
  const was = game
  begin(g)
  if (was) paused = false
}

function lobby() {
  if (!room) { party(null); buttons(); return }
  if (room.host) {
    const list = [set.name || 'Host', ...mine().slice(1).map(o => o.name), ...others().flatMap(l => l.party.map(o => o.name))], text = game ? 'In a match' : `The host starts the match: ${MODES[set.mode].name}${next ? ` on the ${SITES[next.site].name.toLowerCase()}` : ''}, ${MODES[set.mode].horde ? '' : 'bots '}${LEVELS[set.level].toLowerCase()}`
    for (const l of others()) l.send(JSON.stringify({ t: 'lobby', list, text, map: next && codeOf(next), time: set.time }))
    party(list, others().length ? 'You start the match' : 'Room open, no one here yet')
  }
  buttons()
}
function party(list, text) {
  $('party').hidden = !list
  if (list) { $('party').querySelector('ul').replaceChildren(...list.map(n => el('li', { textContent: n }))); $('party').querySelector('p').textContent = text || '' }
  $('closeRoom').textContent = room?.host ? 'Close room' : 'Leave'
  buttons()
}
function closeRoom() { const r = room; room = null; r?.close(); if (game && r && !r.host) quit(); lobby(); invite() }

const link = () => room?.host && room.up ? `${location.origin}${location.pathname}#${room.code}` : ''
function invite(text) {
  const l = link(), rows = l && qr(l)
  $('code').textContent = l ? room.code : '·····'
  $('copy').disabled = !l; $('share').disabled = !l || !navigator.share
  $('roomState').textContent = text || (l ? 'Scan it, open the link or type the code. Friends can come in at any time, up to eight devices, and several people can share one.' : 'Opening a room…')
  $('qr').replaceChildren()
  if (!rows) return
  const { size, d } = qrPath(rows), path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  $('qr').setAttribute('viewBox', `0 0 ${size} ${size}`); path.setAttribute('d', d); $('qr').append(path)
}

// ---- menus

function buttons() {
  const b = $('play')
  b.disabled = !ready || busy || guest() && !game || guest() && !!ended
  b.textContent = !ready ? 'Loading' : busy ? 'Building' : game && !ended ? 'Continue' : guest() ? 'Host starts' : ended ? 'Next match' : 'Play'
  $('leave').hidden = !game || guest()
  $('friends').hidden = guest()
}

const PAGES = [['match', 'Match'], ['score', 'Score'], ['guns', 'Loadout'], ['seats', 'Split screen'], ['controls', 'Controls'], ['more', 'Settings']]
function open(name) {
  if (name === 'match' && game && !ended) name = 'score'
  if (name === 'score' && !game) name = 'match'
  document.querySelector('.binds .waits')?.stop()
  page = name
  $('tabs').replaceChildren(...PAGES.filter(([k]) => k === 'score' ? game : k === 'match' ? !game || ended && !guest() : true).map(([k, t]) => { const b = el('button', { textContent: t, role: 'tab' }); b.setAttribute('aria-selected', k === page); b.addEventListener('click', () => { play('tap'); open(k) }); return b }))
  $('tabs').setAttribute('role', 'tablist')
  $('pages').replaceChildren(MAKE[name]())
  buttons()
}
const changed = () => { save(); if (room?.host && !game) lobby() }

function choice(label, key, options, { note: text, wide: w, then: f, get = () => set[key], put = v => { set[key] = v } } = {}) {
  const box = el('div', { className: 'pick', role: 'group', 'aria-label': label }), draw = () => box.replaceChildren(...options.map(([v, t]) => { const b = el('button', { textContent: t }); b.setAttribute('aria-pressed', get() === v); b.addEventListener('click', () => { put(v); play('tap'); changed(); draw(); f?.(v) }); return b }))
  draw()
  return el('div', { className: `field${w ? ' wide' : ''}` }, el('span', { textContent: label }), box, ...text ? [el('small', { textContent: text })] : [])
}
const yes = (label, key, more) => choice(label, key, [[true, 'On'], [false, 'Off']], more)
function range(label, key, min, max, step, show = v => v.toFixed(2).replace(/0$/, ''), f) {
  const i = el('input', { type: 'range', min, max, step, id: 'r-' + key }), o = el('output', { textContent: show(set[key]) })
  i.value = set[key]
  i.addEventListener('input', () => { set[key] = +i.value; o.textContent = show(set[key]); save(); f?.() })
  return el('div', { className: 'field' }, el('label', { textContent: label, htmlFor: 'r-' + key }), el('div', { className: 'slide' }, i, o))
}
const pageOf = (two, ...kids) => el('div', { className: `page${two ? ' two' : ''}` }, ...kids)

const strength = w => [['Damage', w.dmg * w.pellets ** .7 * .95], ['Rate', w.rpm / 9], ['Reach', w.far[0] * 1.05 + 14]]
// A picture of a gun, from its own model.
const pictures = {}
function picture(key) {
  if (!pictures[key]) pictures[key] = view.portrait(key)
  const c = el('canvas', { width: pictures[key].width, height: pictures[key].height })
  c.getContext('2d').drawImage(pictures[key], 0, 0)
  c.setAttribute('aria-hidden', 'true')
  return c
}
function arms(slot, keys) {
  const box = el('div', { className: 'guns' }), draw = () => box.replaceChildren(...keys.map(k => {
    const w = WEAPONS[k], bar = v => el('dd', {}, el('i', { style: `width:${clamp(v, 5, 100)}%` }))
    const b = el('button', {}, ...ready ? [picture(k)] : [], el('span', { textContent: w.name }), el('small', { textContent: `${w.kind}. ${w.about}` }),
      el('dl', {}, ...strength(w).flatMap(([t, v]) => [el('dt', { textContent: t }), bar(v)])))
    b.setAttribute('aria-pressed', set.kit[slot] === k)
    b.addEventListener('click', () => { equip(seats[0], slot, k); draw() })
    return b
  }))
  draw()
  return box
}

// The coming layout: its code, another one, or one that a friend told.
function layout(draw) {
  const s = SITES[place], i = el('input', { id: 'layout', value: next ? codeOf(next) : '', placeholder: '·······', maxLength: 9, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'done' }), b = el('button', { textContent: next ? 'New layout' : 'Making one', disabled: !next })
  const go = () => { play('tap'); show().then(draw); draw() }
  const text = el('small', { textContent: `${next ? `${s.plans[planOf(next.site, next.seed)].name}. ` : ''}${s.name}, ${s.size.toLowerCase()}. ${s.about}. Every match gets a layout that was never there before, the code brings one back.${set.best[place] ? ` Your best: ${set.best[place]} rounds.` : ''}` })
  b.addEventListener('click', () => { choose(place); go() })
  i.addEventListener('change', async () => {
    const o = mapOf(i.value), was = next, back = t => { i.value = next ? codeOf(next) : ''; if (t) text.textContent = t }
    if (!o) return back('There is no layout with this code.')
    if (!sitesFor(set.mode).includes(o.site)) return back(`${SITES[o.site].name} is a place for ${SITES[o.site].horde ? 'a survival' : 'the other modes'}.`)
    if (was && o.site === was.site && o.seed === was.seed) return
    i.disabled = true; text.textContent = 'Looking at it…'
    const good = await shelf.works(o).catch(() => false)
    i.disabled = false
    if (next !== was || !i.isConnected) return
    if (!good) return back('This code is from another version of the game.')
    takes(o); go()
  })
  return el('div', { className: 'field wide' }, el('label', { textContent: 'Layout', htmlFor: 'layout' }), el('div', { className: 'code' }, i, b), text)
}
// Which kinds of a place may come. One can leave out any of them, but not all.
function kinds(draw) {
  const site = set.site, all = Object.entries(SITES[site].plans).map(([k, p]) => [`${site}/${k}`, p.name])
  return el('div', { className: 'field wide' }, el('span', { textContent: 'Kinds of layouts' }), el('div', { className: 'pick', role: 'group', 'aria-label': 'Kinds of layouts' }, ...all.map(([k, name]) => {
    const b = el('button', { textContent: name })
    b.setAttribute('aria-pressed', !set.no.includes(k))
    b.addEventListener('click', () => {
      play('tap')
      set.no = set.no.includes(k) ? set.no.filter(v => v !== k) : [...set.no, k]
      // The last one: then all the others are in again.
      if (all.every(([v]) => set.no.includes(v))) set.no = set.no.filter(v => v === k || !all.some(([w]) => w === v))
      save()
      // What is there already may stay, unless it was just left out.
      if (next?.site === site && !set.no.includes(`${site}/${planOf(site, next.seed)}`)) stock()
      else { choose(site); show().then(draw) }
      draw()
    })
    return b
  })))
}

let kind = null
const learn = () => { for (const s of seats) s.input.learn() }
// What does what. A click on one waits for another button or key.
function table2(rows, map, name, from, put) {
  const box = el('div', { className: 'binds' })
  box.append(...rows.map(([k, text]) => {
    const show = () => map[k].map(name).join(', ') || 'None', b = el('button', { textContent: show() })
    b.setAttribute('aria-label', `${text}: ${show()}`)
    b.addEventListener('click', () => {
      box.querySelector('.waits')?.stop()
      b.classList.add('waits')
      b.textContent = from === 'pad' ? 'Press a button' : 'Press a key'
      const end = v => { b.stop(); if (v !== undefined) { put(k, v); learn(); save(); play('tap') } const at = $('pages').scrollTop, n = [...box.querySelectorAll('button')].indexOf(b); open('controls'); $('pages').scrollTop = at; $('pages').querySelectorAll('.binds button')[n]?.focus({ preventScroll: true }) }
      const key = e => { if (e.repeat) return; e.preventDefault(); e.stopPropagation(); if (from === 'pad' || e.code === 'Escape' && k !== 'pause') end(); else end(e.code) }
      // The left button counts on this field only: elsewhere it means something else.
      const mouse = e => { if (!e.button && !b.contains(e.target) || from === 'pad') { b.stop(true); return } e.preventDefault(); e.stopPropagation(); end('Mouse' + e.button) }
      const none = e => { e.preventDefault(); e.stopPropagation() }
      const more = ['click', 'contextmenu', 'auxclick']
      addEventListener('keydown', key, true); addEventListener('mousedown', mouse, true)
      if (from !== 'pad') for (const t of more) addEventListener(t, none, true)
      if (from === 'pad') menu.grab = end
      // The click that belongs to the answer is still on its way.
      b.stop = now => {
        menu.grab = null; b.classList.remove('waits'); b.textContent = show()
        removeEventListener('keydown', key, true); removeEventListener('mousedown', mouse, true)
        const off = () => { for (const t of more) removeEventListener(t, none, true) }
        if (now) off(); else setTimeout(off, 250)
      }
    })
    return el('div', {}, el('span', { textContent: text }), b)
  }))
  return box
}

const MAKE = {
  match() {
    const modes = el('div', { className: 'modes', role: 'group', 'aria-label': 'Mode' }), rest = el('div', { className: 'page two', style: 'grid-column:1/-1' })
    const draw = () => {
      modes.replaceChildren(...Object.entries(MODES).map(([k, m]) => { const b = el('button', { textContent: m.name }); b.setAttribute('aria-pressed', set.mode === k); b.addEventListener('click', () => { const was = MODES[set.mode].horde; set.mode = k; play('tap'); if (was !== m.horde) { set.site = 'any'; choose(); show().then(draw) } changed(); draw() }); return b }), el('small', { textContent: MODES[set.mode].about }))
      const m = MODES[set.mode]
      rest.replaceChildren(
        choice('Map', 'site', [['any', 'Any'], ...sitesFor(set.mode).map(k => [k, SITES[k].name])], { wide: true, then: () => { choose(); show().then(draw) } }), layout(draw), ...set.site !== 'any' ? [kinds(draw)] : [], ...timesOf(place).length > 1 ? [choice('Time of day', 'time', timesOf(place).map(k => [k, TIMES[k]]), { wide: true, then: () => show().then(draw), get: () => timesOf(place).includes(set.time) ? set.time : 'any' })] : [],
        ...m.goals.length ? [choice(m.horde ? 'Difficulty' : m.asks ? m.asks : m.single ? 'Rounds' : `${m.unit[0].toUpperCase()}${m.unit.slice(1)} to win`, 'goal', m.goals.map((v, i) => [v, m.horde ? `${['Normal', 'Hard', 'Extreme'][i]} · ${v} rounds` : v]), { get: () => set.goal[set.mode], put: v => { set.goal[set.mode] = v } })] : [],
        m.horde ? choice('Bot mates', 'mates', [0, 1, 2, 3].map(v => [v, v || 'None']), { note: 'Friends who join take their place.' }) : choice('Players', 'count', [2, 4, 6, 8, 10, 12].map(v => [v, v]), {}),
        ...m.horde ? [] : [choice('Bots', 'level', LEVELS.map((t, i) => [i, t]))],
        choice('Auto-heal', 'healing', HEALING.map((h, i) => [i, h.name]), { wide: true, note: 'How soon and how fast health comes back without a hit. The same for everyone in the match, bots too.' }),
        ...m.horde || m.bare ? [] : [choice('Guns', 'arms', Object.entries(ARMS).map(([k, a]) => [k, a.name]), { wide: true })],
        ...sided(m) && !m.horde ? [choice('Your team', 'team', [[0, 'Any'], [1, 'Blue'], [2, 'Red']])] : [])
    }
    draw()
    return guest() ? pageOf(false, el('p', { textContent: 'The host chooses the match. Pick your guns under Loadout meanwhile.' })) : pageOf(true, modes, rest)
  },
  score() {
    const kids = []
    if (ended) { const o = game.over, t = sided(game.rules); kids.push(el('p', { className: 'result', textContent: game.rules.horde ? `${endOf(game, 1).filter(Boolean).join('. ')}. Your best here: ${set.best[game.map.site] || 0}` : t ? o.team ? `${TEAMS[o.team].name} wins, ${game.score[o.team]} to ${game.score[3 - o.team]}` : 'Draw' : o.p ? `${game.find(o.p)?.name || 'Someone'} wins` : 'Draw' })) }
    return pageOf(false, ...kids, el('ol', { className: 'table' }, ...table(game)))
  },
  guns: () => pageOf(false, arms(0, PRIMARY), el('span', { textContent: 'Second gun', style: 'color:var(--dim)' }), arms(1, SIDE), ...game ? [el('small', { textContent: 'A new choice counts from the next time you come in.', style: 'color:var(--dim)' })] : []),
  // Who else plays at this screen.
  seats() {
    const box = el('div', { className: 'seats' }), n = () => set.split
    const has = i => { const k = pads().length, keys = k < n() && !xbox; return !i && keys ? input.touch ? 'Touch' : 'Keyboard and mouse' : pads()[keys ? i - 1 : i] ? `Controller ${keys ? i : i + 1}` : 'Press a button on a controller' }
    const other = (label, i, key, l, more = {}) => choice(label, '', l, { get: () => set.others[i][key], put: v => { set.others[i][key] = v }, then: () => { if (guest() && !game) introduce() }, ...more })
    const gun = (label, i, slot, keys) => other(label, i, 'kit', keys.map(k => [k, WEAPONS[k].name]), { get: () => set.others[i].kit[slot], put: v => { equip(seats[i + 1], slot, v) }, then: null, wide: true })
    const draw = () => {
      box.replaceChildren(...n() < 2 ? [] : [el('div', { className: 'player' }, el('h3', {}, set.name || 'Player 1', el('span', { textContent: has(0) }))), ...set.others.slice(0, n() - 1).map((o, i) => {
        const name = el('input', { id: 'name' + i, maxLength: 12, value: o.name, autocomplete: 'off', enterKeyHint: 'done' }), speed = el('input', { type: 'range', id: 'speed' + i, min: .3, max: 2.5, step: .05 }), out = el('output', { textContent: o.sens.toFixed(2) })
        speed.value = o.sens
        speed.addEventListener('input', () => { o.sens = +speed.value; out.textContent = o.sens.toFixed(2); save() })
        name.addEventListener('change', () => { o.name = name.value.trim() || `Player ${i + 2}`; changed(); if (guest() && !game) introduce() })
        return el('div', { className: 'player' }, el('h3', {}, `Player ${i + 2}`, el('span', { textContent: has(i + 1) })),
          el('div', { className: 'field' }, el('label', { textContent: 'Name', htmlFor: name.id }), name),
          other('Team', i, 'side', [['same', 'With player 1'], ['other', 'Against']]),
          el('div', { className: 'field' }, el('label', { textContent: 'Turning speed', htmlFor: speed.id }), el('div', { className: 'slide' }, speed, out)),
          other('Invert up and down', i, 'invert', [[true, 'On'], [false, 'Off']]),
          other('Buttons', i, 'buttons', [...Object.entries(PADS).map(([k, p]) => [k, p.name]), ['own', 'Own']], { then: learn, wide: true }),
          gun('Gun', i, 0, PRIMARY), gun('Second gun', i, 1, SIDE))
      })])
    }
    draw()
    const more = () => { draw(); if (guest() && !game) introduce() }
    return pageOf(true,
      choice('Players here', 'split', [1, 2, 3, 4].map(v => [v, v]), { then: more, ...game && !ended && { note: 'Counts from the next match.' } }),
      choice('Two players', 'wide', [[false, 'Stacked'], [true, 'Side by side']], { wide: false, then: () => { if (game && !ended) { view.wide = set.wide; view.resize(); arrange() } } }),
      box, el('small', { textContent: 'Everyone needs a controller. On a computer one can use the keyboard and the mouse. It works alone with bots, and online with friends too, as host or as guest.', style: 'color:var(--dim);grid-column:1/-1' }))
  },
  controls() {
    kind ??= input.touch ? 'touch' : xbox || menu.uses || pads().length ? 'pad' : 'keys'
    const top = choice('Controls for', '', [...input.touch ? [['touch', 'Touch']] : [], ['pad', 'Controller'], ['keys', 'Keyboard and mouse']], { wide: true, get: () => kind, put: v => { kind = v }, then: () => open('controls') })
    if (kind === 'pad') return pageOf(true, top,
      choice('Buttons', 'buttons', [...Object.entries(PADS).map(([k, p]) => [k, p.name]), ['own', 'Own']], { wide: true, then: () => { learn(); open('controls') }, note: PADS[set.buttons]?.about }),
      table2(DOES, padMap(set.buttons, set.own), b => buttonName(b, pads()[0]?.id), 'pad', (what, b) => { set.own = bind(padMap(set.buttons, set.own), what, b); set.buttons = 'own' }),
      range('Turning speed', 'sens', .3, 2.5, .05), range('In the sights', 'adsSens', .3, 2, .05),
      choice('Stick response', 'curveOf', Object.entries(CURVES).map(([k, c]) => [k, c.name]), { note: 'Standard is fine near the middle. Dynamic starts quicker. Linear is even.' }),
      range('Dead zone', 'dead', .02, .35, .01, v => Math.round(v * 100) + '%'),
      choice('Aim help', 'assist', [[0, 'Off'], [1, 'Low'], [2, 'Mid'], [3, 'High']]), choice('Sights', 'padTap', [[false, 'Hold'], [true, 'Press']]),
      yes('Run by itself', 'padSprint', { note: 'Runs when the stick is pushed all the way ahead.' }), yes('Swap the sticks', 'swapSticks'), yes('Invert up and down', 'invert'), yes('Vibration', 'shakes'))
    if (kind === 'keys') return pageOf(true, top,
      range('Mouse speed', 'mouse', .2, 3, .05), range('In the sights', 'adsSens', .3, 2, .05), yes('Invert up and down', 'invert'),
      choice('Sights', 'mouseTap', [[false, 'Hold'], [true, 'Press']]), choice('Crouch', 'lowTap', [[false, 'Hold'], [true, 'Press']]),
      table2([...WALKS, ...DOES], keyMap(set.keys), keyName, 'keys', (what, c) => { set.keys = bind(keyMap(set.keys), what, c) }),
      (() => { const b = el('button', { textContent: 'Usual keys' }); b.addEventListener('click', () => { set.keys = {}; learn(); save(); play('tap'); open('controls') }); return el('div', { className: 'field wide' }, b) })())
    return pageOf(true, top,
      choice('Shooting', 'shooting', [['button', 'By button'], ['auto', 'By itself']], { note: 'By itself: shoots when someone is in the cross. The button works too.' }),
      choice('Aim help', 'assist', [[0, 'Off'], [1, 'Low'], [2, 'Mid'], [3, 'High']], { note: 'The view slows down on others and follows them a little.' }),
      range('Turning speed', 'sens', .3, 2.5, .05), range('In the sights', 'adsSens', .3, 2, .05),
      yes('Quick swipes', 'curve', { note: 'Quick swipes turn farther, slow ones are finer.' }),
      choice('Sights button', 'aim', [['tap', 'Tap'], ['hold', 'Hold']]),
      yes('Sights on shooting', 'sights'), yes('Sniper on release', 'release', { note: 'Hold the red button to look through the scope, let go to shoot.' }),
      choice('Stick', 'stick', [['floating', 'Under thumb'], ['fixed', 'Fixed']]), range('Stick distance', 'reach', .5, 2, .05, v => Math.round(v * 100) + '%', () => input.place()), yes('Run when pushed up', 'sprint', { note: 'Off: runs only when pushed far beyond the ring.' }),
      yes('Left red button', 'fire2', { then: () => input.place() }), choice('Walk with', 'hand', [['right', 'Left hand'], ['left', 'Right hand']], { then: () => input.place() }),
      choice('Turn the phone', 'gyro', [['off', 'Off'], ['aim', 'In sights'], ['always', 'Always']], { note: 'Aims by turning the phone itself, on top of the thumb.', then: async v => { if (v !== 'off' && !await input.tilt()) { set.gyro = 'off'; save(); open('controls'); note('This phone does not let the page feel how it is turned.') } } }),
      range('Phone speed', 'gyroSens', .2, 4, .1), yes('Phone up and down reversed', 'tiltInvert'), range('How visible', 'opacity', .2, 1, .05, v => Math.round(v * 100) + '%', () => input.place()), yes('Vibration', 'shakes'),
      el('div', { className: 'field wide' }, (() => { const b = el('button', { textContent: 'Move and resize the buttons' }); b.addEventListener('click', edit); return b })()))
  },
  more: () => pageOf(true,
    (() => { const i = el('input', { id: 'name', maxLength: 12, value: set.name, placeholder: 'You', autocomplete: 'nickname', enterKeyHint: 'done' }); i.addEventListener('change', () => { set.name = i.value.trim(); save(); if (guest()) introduce(); else lobby() }); return el('div', { className: 'field' }, el('label', { textContent: 'Your name', htmlFor: 'name' }), i) })(),
    yes('Sound', 'sound', { then: tune }), range('Loudness', 'loud', 0, 1, .05, v => Math.round(v * 100) + '%', tune), range('Field of view', 'fov', 60, 110, 1, v => v + '°', () => { view.fov = set.fov }),
    ...canWide && !installed ? [yes('Full screen on Play', 'full')] : installed ? [] : [help([['Full screen', 'On an iPhone: Share, then Add to Home Screen, and start it from there']])],
    yes('Names of foes', 'names', { then: tune }), yes('Show the speed', 'speed', { then: () => tune() }),
    choice('Picture', 'sharp', [['auto', 'Auto'], ['low', 'Fast'], ['high', 'Sharp']], { then: tune, note: 'Auto takes simpler bodies and fewer pixels when the device cannot keep up. Sharp never does. Smooth edges on a console start with Sharp and a reload.' }),
    help([['Sliding', 'Crouch while running'], ['Ledges', 'Jump towards one to climb it, up to about your own height'], ['Yellow crates', 'In the middle of the map: more health than usual and all bullets. A new one comes after half a minute'], ['Packs', 'Whoever falls leaves one: bullets, a grenade and some health'], ['Health', 'Comes back by itself after a while without a hit. How soon and how fast is up to Auto-heal under Match'], ['Knife', 'One stab in the back is enough'], ['Ladders', 'Walk against one to go up, away from it to go down'], ['Falls', 'More than one storey hurts'], ['Night Shift', 'Whoever falls is back in the next round. Red packs heal, green ones are for the gun in your hand, yellow ones for all. When a part of the map is lost, the yellow dot on the radar is where to go'], ['Friends', 'The one who opens the room has to stay. Bots make room for people.']]),
    el('small', { className: 'wide', textContent: `Version ${window.rigVersion || 'of the workshop'}` }))
}
const help = l => el('dl', { className: 'help' }, ...l.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))))

function tune() {
  sound.on = set.sound; sound.level = set.loud * .9
  mix(!!game, game?.map.site)
  view.measures = set.speed
  Hud.names = set.names
  budget()
  $('speed').hidden = !set.speed
  view.best = set.sharp === 'low' ? .6 : 1
  view.scale = set.sharp === 'low' ? .6 : set.sharp === 'high' ? 1 : Math.min(view.scale, 1)
  view.resize()
}

// ---- own places for the buttons

function edit() {
  let pick = null
  const layer = $('touch'), all = [...layer.querySelectorAll('[data-b]'), $('stick')], key = e => e.dataset.b || 'stick'
  const choose = e => { pick = e; for (const o of all) o.classList.toggle('picked', o === e) }
  const saveIt = (k, o) => { set.layout = { ...set.layout, [k]: { ...set.layout[k], ...o } }; save(); input.place() }
  const down = ev => {
    const e = ev.target.closest('[data-b],#stick')
    if (!e) return
    ev.preventDefault()
    choose(e)
    const box = e.getBoundingClientRect(), ox = ev.clientX - box.left - box.width / 2, oy = ev.clientY - box.top - box.height / 2, css = getComputedStyle(document.documentElement), inset = n => parseFloat(css.getPropertyValue(n)) || 0
    const move = m => {
      const left = !!LAYOUT[key(e)].left !== (set.hand === 'left'), u = unit(), x = m.clientX - ox, y = m.clientY - oy
      saveIt(key(e), { x: clamp(((left ? x : innerWidth - x) - inset(left ? '--l' : '--r')) / u, 20, innerWidth / u - 20), y: clamp((innerHeight - y - inset('--b')) / u, 20, innerHeight / u - 20) })
    }
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }
  const act = ev => {
    const what = ev.target.dataset.do
    if (!what) return
    if (what === 'reset') { set.layout = {}; save(); input.place() }
    else if (what === 'done') {
      layer.removeEventListener('pointerdown', down); $('edit').removeEventListener('click', act)
      choose(null)
      $('edit').hidden = true; layer.hidden = true; $('menu').hidden = false
      document.body.classList.remove('edits')
    } else if (pick) { const k = key(pick), s = set.layout[k]?.s ?? LAYOUT[k].s; saveIt(k, { s: clamp(s + (what === 'more' ? 6 : -6), 34, 190) }) }
  }
  input.active = false
  $('menu').hidden = true; layer.hidden = false; $('edit').hidden = false
  document.body.classList.add('edits')
  input.place()
  choose(layer.querySelector('[data-b=fire]'))
  layer.addEventListener('pointerdown', down); $('edit').addEventListener('click', act)
}

// Full screen, if one wants it, and if the browser lets us: it asks for a real
// click or key, and a gamepad is none to it. Then the next click does it.
const root = document.documentElement, whole = () => !!(document.fullscreenElement || document.webkitFullscreenElement)
const canWide = !!(root.requestFullscreen || root.webkitRequestFullscreen), installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone
let wants = false
// The mouse first: full screen uses the click up, and the mouse needs one too.
async function seize(mouse) {
  if (mouse) await input.capture()
  await wide(true)
}
addEventListener('keydown', e => {
  if (e.code !== 'Escape' || e.repeat || e.defaultPrevented || !paused || ended || e.target.closest?.('input')) return
  e.preventDefault()
  if (!$('together').hidden) $('together').hidden = true
  else pause(false)
})
async function wide(on) {
  if (!canWide || installed || on && (!set.full || whole())) return
  wants = false
  try {
    if (!on) return void await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else root.webkitRequestFullscreen()
  } catch { wants = !!on; return }
  if (input.touch) try { await screen.orientation?.lock?.('landscape') } catch { }
  // Escape then only pauses, and Ctrl with W does not close the page.
  try { await navigator.keyboard?.lock?.(xbox ? undefined : ['Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'KeyR', 'KeyF', 'KeyG', 'KeyQ']) } catch { }
}
for (const t of ['pointerdown', 'keydown']) addEventListener(t, e => { if (wants && game && e.isTrusted && e.code !== 'Escape') wide(true) }, true)
function widened() {
  if (!whole()) navigator.keyboard?.unlock?.()
  $('full').textContent = whole() ? 'Leave full screen' : 'Full screen'
  $('grow').hidden = !canWide || installed || whole()
  view.resize()
}
for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, widened)

// Who plays with a gamepad does not touch the screen, and it would go dark.
let lamp = null
async function awake() {
  const on = !!game && !paused && !document.hidden
  if (!on) { lamp?.release?.().catch(() => { }); lamp = null; return }
  if (!lamp || lamp.released) try { lamp = await navigator.wakeLock?.request('screen') } catch { }
}

// ---- buttons

$('play').addEventListener('click', () => { unlock(); if (game && !ended) pause(false); else start() })
$('pause').addEventListener('click', () => pause(true))
$('leave').addEventListener('click', () => { if (guest()) closeRoom(); else quit() })
$('friends').addEventListener('click', () => { note(''); unlock(); host(); invite(); $('together').hidden = false })
$('closeTogether').addEventListener('click', () => { $('together').hidden = true })
$('closeRoom').addEventListener('click', closeRoom)
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy link' }, 1500) } catch { $('roomState').textContent = link() } })
$('share').addEventListener('click', () => navigator.share({ title: 'Rig Ops', url: link() }).catch(() => { }))
$('joinForm').addEventListener('submit', e => { e.preventDefault(); const c = tidy($('joinCode').value); if (!valid(c)) { $('roomState').textContent = 'A code has five letters.'; return } $('together').hidden = true; if (room?.host) closeRoom(); join(c) })
for (const id of ['full', 'grow']) $(id).addEventListener('click', () => { const on = !whole(); set.full = on; save(); wide(on); if (page === 'more' && !$('menu').hidden) open('more') })
$('full').hidden = !canWide || installed
widened()
// A new size makes the whole picture anew, which takes a moment. Zooming, or bars
// that come and go, would do that many times in a row: only the last one counts.
let sized = 0, size = ''
addEventListener('resize', () => {
  clearTimeout(sized)
  sized = setTimeout(() => {
    const now = [innerWidth, innerHeight, devicePixelRatio].join()
    if (now === size) return
    size = now
    document.documentElement.style.setProperty('--u', unit()); view.resize(); arrange(); input.place()
  }, 180)
})
document.addEventListener('visibilitychange', () => {
  if (room?.host) room.tell({ t: 'away', yes: document.hidden })
  if (document.hidden && game && !ended && alone()) pause(true)
  then = performance.now()
  awake()
})
addEventListener('pagehide', () => room?.close())
document.addEventListener('pointerdown', unlock, { capture: true })
addEventListener('gamepadconnected', () => { if (game && !paused) hud.news('Controller connected'); if (page === 'seats' && !$('menu').hidden) open('seats') })
addEventListener('gamepaddisconnected', e => {
  if (page === 'seats' && !$('menu').hidden) open('seats')
  if (!game || paused || ended || !here().some(s => s.input.last === e.gamepad.index && s.input.pad.used)) return
  if (alone()) pause(true); else hud.news('A controller is gone', 3000)
})
const wire = new Setup($('wire'), {
  version: window.rigVersion || 'workshop',
  tv: () => xbox, round: () => !!game, playing: () => !!game && !paused && !ended,
  lost() { if (alone()) pause(true) },
  full: () => { wide(true); if (!whole()) wants = true },
  done(yes) {
    if (yes) plays(wire.sure || pads().length ? 'pad' : maybe ? 'other' : '')
    document.body.classList.toggle('touch', input.touch)
    arrange()
    if (wire.sure) menu.used(true)
    $('play').focus({ preventScroll: true })
  }
})
$('wireOpen').hidden = phone
$('wireOpen').addEventListener('click', () => { wire.skipped = false; wire.show() })
const menu = new Menu({
  root: () => $('together').hidden ? $('menu') : $('together'),
  back() { if (!$('together').hidden) $('together').hidden = true; else if (game && !ended) pause(false) },
  go() { if (!$('together').hidden) $('together').hidden = true; else if (!$('play').disabled) $('play').click() },
  turn(by) { const l = [...$('tabs').children]; if ($('together').hidden) l[(l.findIndex(b => b.getAttribute('aria-selected') === 'true') + by + l.length) % l.length]?.click() }
})
$('letters').append(...[...LETTERS, '⌫'].map(c => { const b = el('button', { textContent: c, type: 'button' }); if (c === '⌫') b.setAttribute('aria-label', 'Delete'); b.addEventListener('click', () => { const i = $('joinCode'); i.value = c === '⌫' ? i.value.slice(0, -1) : (i.value + c).slice(0, 5) }); return b }))

// Another version came out while the page was open: not in the middle of a match.
window.rigIdle = start => !game && (!room || start && !room.host)
// ---- here it begins

choose()
open('match')
document.documentElement.style.setProperty('--u', unit())
arrange()
const code = tidy(location.hash.slice(1))
if (valid(code)) join(code)
chosen().then(n => view.load(Object.assign(prepare(n.site, n.seed), { time: set.time }))).then(() => {
  ready = true
  tune()
  buttons()
  open(page)
  stock()
  if (pending && room) enter()
  requestAnimationFrame(t => { then = t; frame(t) })
  if (xbox) asks()
}).catch(e => { console.error(e); note('This browser cannot show 3D pictures. Another one may.'); $('play').textContent = 'Not possible' })
// For looking at things from the console, and for the tests in a browser.
window.rig = { view, input, wire, get game() { return game }, get room() { return room }, seats, set }
