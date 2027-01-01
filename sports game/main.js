// Menus, whose turn it is, and time. The sports are in events.js and more.js.
import { EVENTS, STEP, LEVELS, RIVALS, MEDALS, eventOf, points, better, show, medal, target, guess, racer, Pacer, Tape, Replay, Turn } from './events.js'
import { View, Cam } from './draw.js'
import { Input, KEYS, nameOf, signsOf, there, pads, far } from './input.js'
import { play, unlock, cheer, murmur, sound } from './sound.js'
import { Setup, phone } from '../3dfps/wire.js'
import { Menu } from '../3dfps/pads.js'
import { qr, qrPath } from '../3dfps/qr.js'
import { Party, Remote, pack, dice, MOST } from './online.js'
import { tidy, valid } from './net.js'
import { thumbsFor } from './thumbs.js'

const $ = id => document.getElementById(id), KEPT = 'sports_game_v1'
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (k.includes('-') || k === 'role') e.setAttribute(k, v); else e[k] = v; e.append(...kids.filter(k => k != null && k !== false)); return e }
const btn = (text, f, o = {}) => { const b = el('button', { type: 'button', textContent: text, ...o }); b.addEventListener('click', () => { play('tap'); f() }); return b }

// The last four only in a room.
const COLORS = ['#2f7fe0', '#e2473d', '#3fa55a', '#f0a020', '#8a4fd0', '#18a5a5', '#e0559a', '#7a5a3c']
const LOOKS = [
  { shirt: '#2f7fe0', short: '#1d3557', skin: '#f0c49c', hair: '#5a3a1e' }, { shirt: '#e2473d', short: '#3a2230', skin: '#a8703f', hair: '#1d1712' },
  { shirt: '#3fa55a', short: '#1f3d2b', skin: '#f3d0ae', hair: '#d9a441' }, { shirt: '#f0a020', short: '#4a3420', skin: '#6d4528', hair: '#14100d' },
  { shirt: '#8a4fd0', short: '#35214f', skin: '#eec1a0', hair: '#2a1a12' }, { shirt: '#18a5a5', short: '#123f4a', skin: '#8f5b36', hair: '#15110e' }, { shirt: '#e0559a', short: '#4d1f38', skin: '#f5d2b8', hair: '#a8552a' }, { shirt: '#7a5a3c', short: '#2c241c', skin: '#c58d5f', hair: '#241810' }]
const RIVAL = [{ shirt: '#8a93a3', short: '#3a4250', skin: '#efc6a2', hair: '#b9b4a8' }, { shirt: '#9b6fc0', short: '#3b2950', skin: '#7a4c2c', hair: '#17110d' }, { shirt: '#4a9a9a', short: '#1f4444', skin: '#d39a6a', hair: '#2b1b12' }]

// ---- what is kept

const LOUD = { all: 70, steps: 70, effects: 70, signals: 70, tunes: 70, crowd: 70, claps: 70, clicks: 70 }
// Who asked their device for less movement gets less of it here too.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const set = { count: 1, mode: 'split', rivals: 'normal', events: EVENTS.map(e => e.id), names: ['Player 1', 'Player 2', 'Player 3', 'Player 4'], sound: true, tv: false, shake: 0, sharp: 'auto',
  vol: { ...LOUD }, bits: true, lively: !calm, blink: !calm, keys: true, words: false, ghosts: true }
let records = {}
try {
  const o = JSON.parse(localStorage.getItem(KEPT)) || {}
  for (const k in set) if (typeof o.set?.[k] === typeof set[k] && Array.isArray(o.set[k]) === Array.isArray(set[k])) set[k] = o.set[k]
  const part = (v, d) => Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d
  set.vol = Object.fromEntries(Object.entries(LOUD).map(([k, d]) => [k, part(o.set?.vol?.[k], d)]))
  // It was only on or off before.
  set.shake = o.set?.shakes === true && o.set.shake === undefined ? 70 : part(set.shake, 0)
  if (!['auto', 'fine', 'light'].includes(set.sharp)) set.sharp = 'auto'
  set.events = set.events.filter(eventOf); set.count = Math.min(4, Math.max(1, set.count | 0))
  if (!['off', ...Object.keys(LEVELS)].includes(set.rivals)) set.rivals = 'normal'
  // A sport that has changed starts with a new record.
  for (const e of EVENTS) if (Number.isFinite(o.records?.[e.id]?.r) && (o.records[e.id].rules || 1) === (e.rules || 1)) records[e.id] = { ...o.records[e.id], name: String(o.records[e.id].name || '') }
} catch { }
const save = () => { try { localStorage.setItem(KEPT, JSON.stringify({ set, records })) } catch { } }
sound.on = set.sound; sound.vol = k => set.vol[k]
const quiet = () => { set.sound = sound.on = !set.sound; save() }

const view = new View($('screen')), input = new Input()
const tv = () => far || set.tv
const thumbs = phone || matchMedia('(pointer: coarse)').matches
let fingers = thumbs
// A slow device draws fewer dots. Where that does not help (a slow screen, not
// a slow device) it is taken back, and not tried again.
const pace = { fine: 1, n: 0, sum: 0, was: 0, off: false }
function keepUp(ms) {
  if (pace.off || ms > 200 || set.sharp !== 'auto') return
  pace.sum += ms
  if (++pace.n < 90) return
  const mean = pace.sum / pace.n; pace.n = pace.sum = 0
  if (pace.was && mean > pace.was * .92) { pace.fine /= .7; pace.off = true; look(); return }
  pace.was = 0
  if (mean > 21 && pace.fine > .3) { pace.was = mean; pace.fine *= .7; look() }
}
function look() { document.documentElement.classList.toggle('tv', tv()); view.most = (tv() ? 1.44e6 : 2.1e6) * { auto: pace.fine, fine: 1, light: .4 }[set.sharp]; view.opt = set; view.far = tv(); view.resize() }
look()

// ---- who has which controls. By itself, until someone chooses.

let devs = [], chosen = false
const choices = () => [...tv() ? [] : Object.keys(KEYS), ...thumbs ? ['touch'] : [], ...pads().map(p => 'p' + p.index)]
function deal() {
  const n = set.count, all = pads().map(p => 'p' + p.index)
  if (chosen) {
    // A controller that is gone makes room for one that nobody has.
    for (let i = 0; i < n; i++) if (!there(devs[i])) devs[i] = all.find(k => !devs.slice(0, n).includes(k)) || (session ? devs[i] : '')
    return
  }
  const keys = tv() ? [] : ['k1', 'k2', 'k3'], many = all.length >= n || tv()
  devs = Array.from({ length: n }, (_, i) => phone && all.length < n ? 'touch' : (many ? all : [...keys.slice(0, Math.min(2, n - all.length)), ...all, ...keys.slice(2)])[i] || '')
}
function other(i) {
  const l = choices(); if (!l.length) return
  const to = l[(l.indexOf(devs[i]) + 1) % l.length], had = devs.findIndex((d, k) => k !== i && k < set.count && d === to && d !== 'touch')
  if (had >= 0) devs[had] = devs[i]
  devs[i] = to; chosen = true
}
const single = () => set.count < 2 || set.mode === 'turns'
const usual = () => input.last && there(input.last) ? input.last : pads().length ? 'p' + pads()[0].index : fingers ? 'touch' : 'k2'

// ---- pages over the game

let shown = null
function open(id) {
  for (const k of ['menu', 'card', 'pause', 'options']) $(k).hidden = k !== id
  shown = id; menu.live = false; input.live = !id && !!session; input.rest()
  $('stop').hidden = !session || !!id
  if (id) { const f = $(id).querySelector('.main'); if (f && !f.disabled) f.focus({ preventScroll: true }) } else document.activeElement?.blur?.()
  thumbsUp()
}
// Draws a page and keeps what was chosen on it.
function fill(id, ...kids) {
  const card = $(id).firstElementChild, on = document.activeElement, words = on?.textContent.split(' ')[0], had = on?.dataset?.k || (card.contains(on) && words ? 'b' + words : '')
  card.replaceChildren(...kids.filter(Boolean))
  for (const b of card.querySelectorAll('button:not([data-k])')) b.dataset.k = 'b' + b.textContent.split(' ')[0]
  if (had) card.querySelector(`[data-k="${CSS.escape(had)}"]`)?.focus({ preventScroll: true })
  menu?.settle()
}
// Those who still press fast should not skip what comes.
function later(b, ms = 900) { b.disabled = true; setTimeout(() => { b.disabled = false; if (b.isConnected && b.classList.contains('main') && !document.activeElement?.matches('.over button')) b.focus({ preventScroll: true }) }, ms); return b }

const group = (name, options, get, put) => el('div', { className: 'field' }, el('b', { textContent: name }), el('div', { className: 'row', role: 'radiogroup', 'aria-label': name },
  ...options.map(([v, t]) => { const b = btn(t, () => { put(v); save(); home() }, { role: 'radio', 'aria-checked': String(get() === v) }); b.dataset.k = name + v; return b })))
const dot = i => el('i', { className: 'medal', style: `background:${MEDALS[i][2]}`, title: MEDALS[i][0] })

// ---- settings

let from = null
const slider = (name, k, get, put, hear) => {
  const says = el('span', { className: 'much' }), tell = () => { says.textContent = get() ? get() + ' %' : 'Off'; b.setAttribute('aria-valuetext', says.textContent) }
  const b = el('input', { type: 'range', min: 0, max: 100, step: 5, value: get(), 'aria-label': name }); b.dataset.k = 'much' + k
  let last = 0
  b.addEventListener('input', () => { put(+b.value); tell(); save(); if (performance.now() - last > 140) { last = performance.now(); hear() } })
  // Let go of: what it is like now.
  b.addEventListener('change', hear); tell()
  return el('label', { className: 'slide' }, el('span', { textContent: name }), b, says)
}
const flip = (name, k, then) => { const b = el('button', { type: 'button', role: 'switch', className: 'flip', 'aria-checked': String(set[k]) }, el('span', { textContent: name }), el('b', { textContent: set[k] ? 'On' : 'Off' })); b.dataset.k = 'flip' + k; b.addEventListener('click', () => { set[k] = !set[k]; save(); then?.(); play('tap'); options() }); return b }
const shakes = () => pads().length > 0 || thumbs && !!navigator.vibrate
function options() {
  if (shown !== 'options') from = shown
  const loud = (name, k, hear) => slider(name, k, () => set.vol[k], v => { set.vol[k] = v }, hear)
  const field = (name, ...kids) => el('div', { className: 'field' }, el('b', { textContent: name }), ...kids.filter(Boolean))
  const feel = () => { for (const p of pads()) input.rumble('p' + p.index, .6, 160, set.shake / 70); if (!pads().length) input.rumble('touch', .6, 160, set.shake / 70) }
  fill('options',
    el('header', {}, el('h2', { textContent: 'Settings' })),
    el('div', { className: 'cols even' },
      field('Sound', flip('Sound', 'sound', () => { sound.on = set.sound }),
        loud('Everything', 'all', () => play('good')), loud('Start signals', 'signals', () => play('set')), loud('Steps and strokes', 'steps', () => play('step')),
        loud('Throws and landings', 'effects', () => play('thud')), loud('Tunes, medals, fouls', 'tunes', () => play('perfect')),
        loud('Crowd', 'crowd', murmur), loud('Clapping', 'claps', () => play('clap')), loud('Menu clicks', 'clicks', () => play('tap'))),
      el('div', {},
        shakes() && field('Vibration', slider('Strength', 'shake', () => set.shake, v => { set.shake = v }, feel)),
        field('Picture', flip('Confetti, dust and splashes', 'bits'), flip('Moving crowd', 'lively'), flip('Blinking warnings', 'blink'), !far && flip('Large text for a TV', 'tv', look),
          el('div', { className: 'row', role: 'radiogroup', 'aria-label': 'Sharpness' }, ...[['auto', 'Sharpness: auto'], ['fine', 'Fine'], ['light', 'Light']].map(([v, t]) => { const b = btn(t, () => { set.sharp = v; save(); look(); options() }, { role: 'radio', 'aria-checked': String(set.sharp === v) }); b.dataset.k = 'sharp' + v; return b }))),
        field('Help in the game', flip('Which buttons to use', 'keys'), flip('Prompts while you play', 'words'), flip('Earlier players as ghosts', 'ghosts')))),
    el('footer', {}, btn('Reset settings', () => {
      Object.assign(set, { sound: true, tv: false, shake: 0, sharp: 'auto', vol: { ...LOUD }, bits: true, lively: !calm, blink: !calm, keys: true, words: false, ghosts: true })
      sound.on = true; save(); look(); options()
    }), btn('Done', shut, { className: 'main' })))
  if (shown !== 'options') open('options')
}
// Back to where it was opened, with the same button chosen.
function shut() {
  const to = from === 'pause' && session ? 'pause' : 'menu'
  if (to === 'pause') hold(held); else { home(); open('menu') }
  $(to).querySelector('[data-k=bSettings]')?.focus({ preventScroll: true }); menu.settle()
}

// The players at this device, with their names and controls.
function crew() {
  const n = set.count, solo = n < 2, one = party || door ? solo : single()
  return Array.from({ length: n }, (_, i) => {
    const name = el('input', { value: set.names[i], maxLength: 12, 'aria-label': `Name of player ${i + 1}` }); name.dataset.k = 'name' + i
    name.addEventListener('input', () => { set.names[i] = name.value.trim() || `Player ${i + 1}`; save(); callSoon() })
    const b = one ? el('span', { className: 'dim', textContent: i ? '' : solo ? phone ? 'Touch or a controller' : 'Any keys or controller' : 'Pass the controls on' }) : btn(devs[i] ? nameOf(devs[i]) : 'Press a button on a controller', () => { other(i); home() }, { className: devs[i] ? '' : 'none', title: 'Change the controls' })
    if (b.dataset) b.dataset.k = 'dev' + i
    return el('div', { className: 'who' }, el('i', { style: `background:${COLORS[(party?.state && party.mine[i]?.c) ?? i]}` }), name, b)
  })
}
function sportsField() {
  const sports = EVENTS.map(e => {
    const rec = records[e.id], m = rec ? medal(e, rec.r) : -1, b = el('button', { type: 'button', 'aria-pressed': String(set.events.includes(e.id)) }, e.name, m >= 0 ? dot(m) : '', el('small', { textContent: rec ? show(e, rec.r) : `Gold ${show(e, target(e, 0))}` }))
    b.dataset.k = e.id
    b.addEventListener('click', () => { play('tap'); set.events = set.events.includes(e.id) ? set.events.filter(k => k !== e.id) : EVENTS.map(o => o.id).filter(k => k === e.id || set.events.includes(k)); save(); home() })
    return b
  })
  const pick = f => () => { set.events = f(); save(); home() }
  return [el('div', { className: 'field' }, el('b', { textContent: `Sports, ${set.events.length} chosen` }), el('div', { className: 'sports' }, ...sports)),
    el('div', { className: 'row' }, btn('All', pick(() => EVENTS.map(e => e.id))), btn('None', pick(() => [])), btn('Five by chance', pick(() => { const l = EVENTS.map(e => [Math.random(), e.id]).sort().slice(0, 5).map(a => a[1]); return EVENTS.map(e => e.id).filter(k => l.includes(k)) })))]
}
const howMany = () => group('Players' + (party || door ? ' at this device' : ''), [[1, '1'], [2, '2'], [3, '3'], [4, '4']], () => set.count, v => { set.count = v; chosen = false; party?.call(names()) })
const rivalsField = () => group('Computer rivals', [['off', 'None'], ['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], () => set.rivals, v => { set.rivals = v })
const lacks = () => !(party || door ? set.count < 2 : single()) && devs.slice(0, set.count).some(d => !d)
const tools = () => el('div', { className: 'row' }, btn(set.sound ? 'Sound on' : 'Sound off', () => { quiet(); home() }), btn('Settings', options), btn('Full screen', wide))
function home() {
  deal()
  if (party || door) { lobby(); return }
  const n = set.count, lack = lacks(), go = btn('Play', start, { className: 'main', disabled: !set.events.length || lack })
  go.dataset.k = 'go'
  fill('menu',
    el('header', {}, el('h1', { textContent: 'Sports Game' }), tools()),
    notice && el('p', { className: 'need', role: 'status', textContent: notice }),
    el('div', { className: 'cols' },
      el('div', {},
        howMany(),
        n > 1 && group('How', [['split', 'Split screen'], ['turns', 'In turn']], () => set.mode, v => { set.mode = v }),
        el('div', { className: 'field' }, ...crew()),
        el('div', { className: 'field' }, el('b', { textContent: 'Online, each on an own screen' }), el('div', { className: 'row' }, btn('Open a room', () => enter('')), btn('Join a room', () => { door = 'join'; notice = ''; home() }))),
        rivalsField()),
      el('div', {}, ...sportsField())),
    el('footer', {}, el('a', { href: '../', textContent: 'Front page' }), !phone && btn('Controller setup', () => { wire.skipped = false; wire.show() }), lack ? el('span', { className: 'need', textContent: 'A player has no controls yet' }) : !set.events.length && el('span', { className: 'need', textContent: 'Choose a sport' }), go))
}

// ---- the games: one sport after another

let menu = null, had = -1, party = null, door = '', code = '', notice = '', games = null, session = null, paused = false, demo = null, stage = null
const people = () => Array.from({ length: set.count }, (_, i) => ({ i, name: set.names[i], color: COLORS[i], look: LOOKS[i], human: true }))
async function start() {
  unlock()
  if (phone || far) wide(null, true)
  deal()
  if (party) { party.begin(set.events, set.rivals); return }
  notice = ''
  const me = games = { people: people(), rivals: set.rivals === 'off' ? [] : RIVALS.map((r, i) => ({ ...r, color: RIVAL[i].shirt, look: RIVAL[i], i: i + 4 })), list: set.events.map(eventOf), got: [], turns: single() && set.count > 1, single: single() }
  stage = null
  guard(); $('card').firstElementChild.classList.remove('side')
  for (let n = 0; n < me.list.length; n++) {
    let again
    do { me.got[n] = await sport(me, me.list[n], n); again = me.got[n].length ? await results(me, me.list[n], n) : false } while (again)
  }
  await end(me)
}
// Gives what everyone reached.
async function sport(g, e, n) {
  const all = [...g.people, ...g.rivals], got = new Map(g.rivals.map(r => [r, guess(e, set.rivals)])), tapes = []
  g.news = []
  if (!g.single) { if (await intro(g, e, n, null)) await run(g, e, g.people, got, tapes) }
  else for (const p of g.people) if (await intro(g, e, n, p)) await run(g, e, [p], got, tapes)
  // A sport that everyone skipped counts for no one, also not for the computer.
  if (!g.people.some(p => got.has(p))) return []
  return all.map(p => ({ p, r: got.get(p) ?? null, new: g.news.includes(p) }))
}
const keysFor = (name, k, e) => { const s = signsOf(k); return el('div', {}, name && el('b', { className: 'name', textContent: name }), el('kbd', { textContent: s[0] }), el('kbd', { textContent: s[1] }), ` ${e.run}`, e.act ? el('kbd', { textContent: s[2] }) : '', e.act || '') }
function intro(g, e, n, p) {
  return new Promise(done => {
    const go = yes => { open(null); done(yes) }, rec = records[e.id], turn = g.turns
    fill('card',
      el('header', {}, el('h2', { textContent: turn ? `${p.name}: ${e.name}` : e.name }), el('span', { className: 'dim', textContent: `${n + 1} of ${g.list.length}` })),
      el('p', { textContent: e.tip }),
      el('div', { className: 'keys' }, ...(p ? [keysFor('', usual(), e)] : g.people.map(q => keysFor(q.name, devs[q.i], e)))),
      p && pads().length > 0 && el('small', { textContent: 'On a controller also LB and RB, the triggers, the cross or a stick.' }),
      el('div', { className: 'goals' }, ...MEDALS.map((m, i) => el('span', {}, dot(i), ` ${show(e, target(e, i))}`)), rec && el('span', { className: 'record', textContent: `Record ${show(e, rec.r)}, ${rec.name}` })),
      el('footer', {}, btn('Skip', () => go(false)), later(btn(turn ? `${p.name} is ready` : 'Start', () => go(true), { className: 'main' }), 500)))
    open('card')
  })
}
// A sport with those who take part in it at the same time.
function run(g, e, l, got, tapes) {
  return new Promise(done => {
    const race = e.kind === 'race', now = { phase: 'marks', t: 0, set: 1.2 + Math.random() * 1.3 }
    const parts = View.split(l.length)
    const panes = l.map((p, i) => ({ ...p, p, part: parts[i], corner: parts[i][1] === 0 && parts[i][0] + parts[i][2] === 1, act: race ? racer(e) : new Turn(e), cam: new Cam(), tape: race && g.turns ? new Tape() : null, over: 0 }))
    for (const q of panes) if (!race && records[e.id]) q.act.record = e.kind === 'far' ? records[e.id].r : 0
    let lanes = []
    if (race) {
      const o = [...g.rivals.map(p => ({ p, r: new Pacer(e, got.get(p), .13 + Math.random() * .12) })), ...(set.ghosts ? tapes : []).map(t => ({ p: t.p, r: new Replay(e, t.tape, t.r), ghost: true })), ...panes.map(q => ({ p: q.p, r: q.act }))]
      lanes = o.map(k => ({ ...k, name: k.p.name, color: k.p.color, look: k.p.look }))
    }
    session = { g, e, got, race: now, isRace: race, panes, lanes, lag: 0, joy: 0, came: 0,
      finish() { for (const q of panes) { const r = race ? q.act.result : q.act.best; got.set(q.p, r); if (q.tape) tapes.push({ p: q.p, tape: q.tape, r }) } session = null; done() } }
    paused = false
    open(null); arrange(); awake()
    play(race ? 'marks' : 'tap')
  })
}
// What a new result means: told at once.
function reached(s, q) {
  const e = s.e, r = s.isRace ? q.act.result : q.act.best
  q.note = ''
  const at = s.lanes.find(l => l.r === q.act)?.at, place = at && r != null && s.lanes.length > 1 ? ['1st', '2nd', '3rd'][at - 1] || at + 'th' : ''
  q.note = place; q.said = ''
  if (r == null) return
  if (better(e, r, records[e.id]?.r)) { const first = !records[e.id]; records[e.id] = { r, name: q.name, rules: e.rules || 1 }; save(); q.said = first ? 'first record set' : 'new record!'; s.g.news.push(q.p); play('record'); q.cam.burst('paper', cx(q), 0) }
  else { const m = medal(e, r); if (m >= 0) q.said = `${MEDALS[m][0].toLowerCase()} medal` }
  q.note = [place, q.said].filter(Boolean).join(', ')
  q.note = q.note && q.note[0].toUpperCase() + q.note.slice(1)
}
// Who leads apart from this one, and with what.
function toBeat(s, q) {
  if (s.isRace || s.net) return ''
  let top = null
  for (const [p, r] of [...s.got, ...s.panes.map(o => [o.p, o.act.best])]) if (p !== q.p && better(s.e, r, top?.r)) top = { p, r }
  return !top ? '' : better(s.e, q.act.best, top.r) ? 'In the lead' : `${top.p.name} ${show(s.e, top.r)}`
}
const SHAKE = { gun: [.3, 110], clash: [.6, 140], thud: [.6, 160], sand: [.5, 160], shot: [.45, 80], throw: [.3, 90], perfect: [.25, 90], foul: [.4, 220] }
const cx = q => { const a = q.act.now || q.act; return a.thing?.x ?? a.x }

function step(s, dt) {
  let first = true
  if (s.net) {
    // The others do not wait: what was missed behind another tab is made up for.
    const t = performance.now(); if (t <= s.clock) return
    s.lag += Math.min(600, (t - s.clock) / 1000); s.clock = t
  } else s.lag = Math.min(s.lag + dt, .1)
  const quick = s.lag > .4
  while (s.lag >= STEP && session === s) {
    s.lag -= STEP
    const r = s.race
    for (const q of s.panes) { const o = hand(q); q.inp = first ? o.take() : { feet: '', hit: false, held: o.held, let: false } }
    first = false
    r.t += STEP
    if (s.isRace && r.phase === 'marks' && r.t > 1.5) { r.phase = 'set'; r.t = 0; if (!quick) play('set') }
    else if (s.isRace && r.phase === 'set') { for (const q of s.panes) q.act.wait(q.inp); if (r.t > r.set) { r.phase = 'go'; r.t = 0; if (!quick) play('gun'); s.joy = 1 } }
    else if (!s.isRace || r.phase === 'go') {
      for (const q of s.panes) { q.act.step(STEP, q.inp); q.tape?.put(q.act) }
      for (const l of s.lanes) if (!s.panes.some(q => q.act === l.r)) l.r.step(STEP)
      for (const l of s.lanes) if (l.r.done && !l.at) { l.at = ++s.came; l.first = l.at === 1 }
    }
    for (const q of s.panes) { if (quick) (q.act.now || q.act).says.length = 0; hear(s, q) }
    const all = s.panes.every(q => q.act.done)
    if (all) { s.end = (s.end || 0) + STEP; if (s.end > (s.isRace ? 3 : 2) || s.end > .9 && s.panes.some(q => q.inp.hit)) s.finish() }
  }
  if (s.net && session === s) share(s)
}
// The people clap along with a run-up, faster and faster.
function clap(s, dt) {
  const a = !s.isRace && s.panes.map(q => q.act.now).find(a => a.phase === 'run' && a.v > 2 && !a.still && s.e.id !== 'ski')
  if (!a) { s.clap = 0; return }
  s.clap = (s.clap || 0) + dt * (1.4 + a.v * .42)
  if (s.clap >= 1) { s.clap -= 1; play('clap') }
}
function hear(s, q) {
  const o = q.act, a = o.now || o, says = a.says
  if (o.done && !q.over) { q.over = 1; reached(s, q) }
  if (!says.length) return
  for (const k of says) {
    if (SHAKE[k]) input.rumble(s.g.single ? usual() : devs[q.i], ...SHAKE[k], set.shake / 70)
    if (k === 'perfect') { play('perfect'); continue }
    play(k)
    const y = a.y || 0
    if (k === 'sand') q.cam.burst('sand', a.x, y); else if (k === 'splash') q.cam.burst('splash', a.x, 0); else if (k === 'stroke') q.cam.burst('drop', a.x + .4, .1)
    else if (k === 'step' && !a.still && !(y > .05) && s.e.id !== 'lift' && a.phase !== 'bends') q.cam.burst('dust', a.x, 0); else if (k === 'thud' && a.thing) q.cam.burst('dust', a.thing.x, 0)
    if (['good', 'home', 'throw', 'jump', 'clash'].includes(k)) s.joy = 1
  }
  says.length = 0
}
const hand = q => session.g.single ? input.any : input.hand(devs[q.i] === 'touch' ? 'touch' + q.i : devs[q.i])

function paint(s) {
  view.joy = s.joy
  if (s.net) ranks(s)
  const busy = s.net && s.lanes.some(l => !l.r.done) || s.net && !s.isRace && s.others.some(o => !o.done)
  for (const q of s.panes) {
    const k = s.g.single ? usual() : devs[q.i], who = { ...q, signs: signsOf(k), touch: k === 'touch', low: k === 'touch' && s.low || 0, hand: hand(q), learn: view.opt.words, beat: toBeat(s, q) }
    view.begin(q.part, who.low)
    if (s.isRace) view.race(s.e, s.lanes.map(l => ({ ...l, me: l.r === q.act })), q.act, q.cam, s.race, who); else view.field(q.act, q.cam, who)
    if (q.act.done && (s.panes.some(o => !o.act.done) || busy)) who.note = q.note ? `${q.note}, waiting for the others` : 'Waiting for the others'
    view.hud(s.e, who, s.race)
    if (s.net && q === s.panes[0] && (!s.isRace || q.act.done)) view.board(boardOf(s), ['ski', 'tramp', 'hammer'].includes(s.e.id))
    view.end()
  }
  labels(s)
}

// ---- results

function table(l, columns) {
  return el('table', {}, el('thead', {}, el('tr', {}, ...['', '', ...columns.map(c => c[0])].map(t => el('th', { textContent: t })))),
    el('tbody', {}, ...l.map(o => el('tr', { className: o.p.mine ?? o.p.human ? 'me' : '' }, el('td', { textContent: o.place }), el('td', {}, el('i', { style: `background:${o.p.color}` }), o.p.name), ...columns.map(c => { const v = c[1](o); return el('td', {}, ...[v].flat()) })))))
}
// Those with the same result share the place.
const places = (l, same) => { l.forEach((o, i) => { o.place = i && same(o, l[i - 1]) ? l[i - 1].place : i + 1 }); return l }
const total = (g, p, n = g.got.length) => g.got.slice(0, n).reduce((a, l, i) => a + points(g.list[i], l.find(o => o.p === p)?.r), 0)
function results(g, e, n) {
  return new Promise(done => {
    const l = places([...g.got[n]].sort((a, b) => better(e, a.r, b.r) ? -1 : better(e, b.r, a.r) ? 1 : 0), (a, b) => a.r === b.r), last = n === g.list.length - 1
    const go = again => done(again), m = o => o.p.human ? medal(e, o.r) : -1
    fill('card',
      el('header', {}, el('h2', { textContent: e.name }), l.some(o => o.new) && el('span', { className: 'record', textContent: 'New record!' })),
      table(l, [['Result', o => [m(o) >= 0 ? dot(m(o)) : '', ` ${show(e, o.r)}`]], ['Points', o => points(e, o.r)], ...(g.list.length > 1 ? [['Total', o => total(g, o.p, n + 1)]] : [])]),
      g.net ? netFoot(last ? g.list.length > 1 ? 'Final standings' : 'Back to the room' : 'Next sport', () => party.next(), btn('Once more', () => party.sport(n))) : el('footer', {}, btn('Once more', () => go(true)), later(btn(last && g.list.length > 1 ? 'Final standings' : last ? 'Done' : 'Next sport', () => go(false), { className: 'main' }))))
    open('card')
    play(l[0]?.p.mine ?? l[0]?.p.human ? 'home' : 'good')
  })
}
function end(g) {
  return new Promise(() => {
    if (g.list.length < 2) { leave(); return }
    const l = places([...g.people, ...g.rivals].map(p => ({ p, n: total(g, p) })).sort((a, b) => b.n - a.n), (a, b) => a.n === b.n)
    const wins = o => g.got.filter((all, i) => !all.some(k => better(g.list[i], k.r, all.find(q => q.p === o.p)?.r)) && all.find(q => q.p === o.p)?.r != null).length
    stage = { l: l.slice(0, 3).map(o => o.p), cam: new Cam(), next: 0 }
    fill('card', el('h2', { textContent: `${l[0].p.name} wins the games!` }), table(l, [['Wins', wins], ['Points', o => o.n]]), g.net ? netFoot('Back to the room', () => party.back()) : el('footer', {}, btn('Menu', leave), later(btn('Play again', start, { className: 'main' }))))
    open('card')
    $('card').firstElementChild.classList.add('side')
    play('fanfare')
  })
}
function leaveGames() { session = games = stage = null; paused = false; $('card').firstElementChild.classList.remove('side'); awake() }
function leave() { const p = party; party = null; keep(''); door = ''; p?.close(); banner(); leaveGames(); home(); open('menu') }

// ---- pause

function pause(on) {
  if (!session) return
  // In a room the others go on, so the game does as well.
  if (session.net) { if (on) hold('Menu'); else open(null); return }
  if (on === paused) return
  paused = on
  if (!on) { open(null); then = performance.now(); awake(); return }
  hold('Pause')
}
let held = ''
function hold(why) {
  held = why
  const s = session
  fill('pause', el('h2', { textContent: why }), btn('Go on', () => pause(false), { className: 'main' }),
    !s.net && btn('Start this sport again', () => { paused = false; redo(s) }),
    s.net && el('small', { textContent: 'The others go on playing meanwhile.' }),
    s.net && party.host && btn('End this sport now', () => { open(null); party.finish() }),
    btn(set.sound ? 'Sound on' : 'Sound off', () => { quiet(); hold(why) }), btn('Settings', options), !phone && btn('Controller setup', () => { wire.skipped = false; wire.show() }), btn('Full screen', wide), s.net && party.host && btn('Back to the room', () => party.back()), btn(s.net ? party.host ? 'Close the room' : 'Leave the room' : 'End the games', leave))
  open('pause'); awake()
}
// The same people once more, from the first attempt or the start.
function redo(s) {
  for (const q of s.panes) { q.act = s.isRace ? racer(s.e) : new Turn(s.e); if (!s.isRace && s.e.kind === 'far') q.act.record = records[s.e.id]?.r; q.cam = new Cam(); q.over = 0; q.note = ''; if (q.tape) q.tape = new Tape() }
  s.lanes = s.lanes.map(l => { const q = s.panes.find(o => o.p === l.p); return { ...l, at: 0, first: false, r: q ? q.act : l.ghost ? new Replay(s.e, { at: l.r.tape }, l.r.time) : new Pacer(s.e, l.r.time, l.r.late) } })
  Object.assign(s, { lag: 0, end: 0, came: 0, joy: 0 }); Object.assign(s.race, { phase: 'marks', t: 0 })
  open(null); then = performance.now(); play('marks'); awake()
}

// ---- in a room: online.js knows who is in it and what goes on, here it is shown

const names = () => set.names.slice(0, set.count).map((n, i) => n || `Player ${i + 1}`)
let calls = 0
const callSoon = () => { clearTimeout(calls); calls = setTimeout(() => party?.call(names()), 400) }
// Phones load a page again when they like, and then one tap leads back.
function keep(c) { try { if (c) sessionStorage.sportsroom = c; else delete sessionStorage.sportsroom } catch { } }
function enter(to) {
  unlock(); notice = ''; door = ''
  const me = party = new Party(to, names(), {
    change: was => { if (party !== me) return; if (!me.host && me.state) keep(me.code); follow(was) },
    moves: l => { if (session?.net) for (const a of l) session.lanes.find(o => o.p.k === a[0])?.r.hear?.(a) },
    ended: text => { if (party !== me) return; leave(); notice = text; home() }
  })
  home()
}
const link = () => party?.up && party.code ? `${location.origin}${location.pathname}#${party.code}` : ''
function picture(text) {
  const rows = qr(text); if (!rows) return
  const { size, d } = qrPath(rows), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path')
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'The invite as a QR code'); path.setAttribute('d', d); svg.append(path)
  return svg
}
const chips = mark => el('ul', { className: 'chips' }, ...party.state.people.filter(p => p.here).map(p => el('li', { className: p.here > 1 ? 'away' : '' }, el('i', { style: `background:${COLORS[p.c]}` }), p.name, el('small', { textContent: p.here > 1 ? 'connecting' : mark?.(p) ?? (p.dev === party.state.you ? 'you' : p.dev ? '' : 'host') }))))
function roster() {
  const here = party.state?.people.filter(p => p.here).length || 0
  return el('div', { className: 'field', id: 'roster', role: 'status' }, el('b', { textContent: party.state ? `In the room, ${here} of ${MOST}` : 'The room' }), party.state && chips(),
    party.says && el('p', { className: 'dim', textContent: party.says }), party.state && party.mine.length < set.count && el('p', { className: 'need', textContent: 'The room is full: not all of you have a place.' }))
}
// Whoever types a name keeps the keyboard.
function refresh() {
  if (document.activeElement?.matches('#menu input') && $('roster')) $('roster').replaceWith(roster()); else home()
}
function lobby() {
  const out = btn(party ? party.host ? 'Close the room' : 'Leave the room' : 'Back', leave)
  if (!party) {
    const field = el('input', { className: 'code', value: code, maxLength: 9, placeholder: 'ABCDE', autocomplete: 'off', spellcheck: false, 'aria-label': 'Code of the room' }), go = btn('Join', () => { if (phone) wide(null, true); enter(code) }, { className: 'main', disabled: !valid(code) || lacks() })
    field.setAttribute('autocapitalize', 'characters'); field.dataset.k = 'code'
    field.addEventListener('input', () => { code = tidy(field.value); if (field.value !== code) field.value = code; go.disabled = !valid(code) || lacks() })
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) go.click() })
    fill('menu', el('header', {}, el('h1', { textContent: 'Join a room' })),
      el('div', { className: 'cols' }, el('div', {}, el('div', { className: 'field' }, el('b', { textContent: 'The code that the host sees' }), field)), el('div', {}, howMany(), el('div', { className: 'field' }, ...crew()))),
      el('footer', {}, out, lacks() && el('span', { className: 'need', textContent: 'A player has no controls yet' }), go))
    return
  }
  const s = party.state, l = link(), lack = lacks()
  if (party.host) party.choose(set.events, set.rivals)
  const share = l && navigator.share && btn('Share', () => navigator.share({ title: 'Sports Game', url: l }).catch(() => { }))
  const copy = btn('Copy link', async () => { try { await navigator.clipboard.writeText(l); copy.textContent = 'Copied' } catch { copy.textContent = 'Could not copy' } setTimeout(() => { copy.textContent = 'Copy link' }, 1500) }, { disabled: !l })
  copy.dataset.k = 'copy'
  const go = party.host && btn('Start', start, { className: 'main', disabled: !l || !set.events.length || lack }); if (go) go.dataset.k = 'go'
  fill('menu',
    el('header', {}, el('h1', { textContent: 'Play online' }), tools()),
    el('div', { className: 'cols' },
      el('div', {},
        el('div', { className: 'invite' }, l && party.host && picture(l), el('div', {}, el('b', { textContent: 'Code of the room' }), el('strong', { textContent: party.code && party.up ? party.code : '·····' }), el('div', { className: 'row' }, copy, share))),
        roster(), howMany(), el('div', { className: 'field' }, ...crew())),
      party.host ? el('div', {}, rivalsField(), ...sportsField())
        : el('div', {}, s?.list.length > 0 && el('div', { className: 'field' }, el('b', { textContent: `The host has chosen ${s.list.length} sport${s.list.length > 1 ? 's' : ''}` }), el('ul', { className: 'chips' }, ...s.list.map(k => el('li', { textContent: eventOf(k).name })))))),
    el('footer', {}, out, lack ? el('span', { className: 'need', textContent: 'A player has no controls yet' }) : party.host ? !set.events.length && el('span', { className: 'need', textContent: 'Choose a sport' }) : el('span', { className: 'dim', textContent: s ? 'The host starts the games' : '' }), go))
}
// Said over the game when the connection is in trouble.
function banner() { const t = party?.says && games ? party.says : ''; $('says').textContent = t; $('says').hidden = !t }

// The state as the pages that are also there without a room want it.
function netGames() {
  const s = party.state, mine = party.mine, was = games?.net && games.run === s.run ? games.news : []
  const people = s.people.map(p => ({ k: p.k, i: mine.indexOf(p), dev: p.dev, mine: p.dev === s.you, name: p.name + (p.here ? '' : ' (left)'), color: COLORS[p.c], look: LOOKS[p.c], human: true }))
  const seen = new Set([...s.rivals.map(r => r[0]), ...s.got.flat().filter(a => a[0] < 0).map(a => -1 - a[0])])
  const rivals = RIVALS.map((r, i) => ({ ...r, k: -1 - i, color: RIVAL[i].shirt, look: RIVAL[i], i: i + 4, mine: false })).filter((_, i) => seen.has(i)), all = [...people, ...rivals]
  const g = { net: true, run: s.run, people, rivals, list: s.list.map(eventOf), turns: false, single: mine.length < 2, news: was }
  g.got = s.got.map((l, i) => l.map(([k, r]) => ({ p: all.find(p => p.k === k), r, new: i === s.n && was.some(p => p.k === k) })))
  return g
}
function netFoot(text, go, more) {
  if (party.host) return el('footer', {}, text !== 'Back to the room' && btn('Back to the room', () => party.back()), more, later(btn(text, go, { className: 'main' })))
  return el('footer', {}, btn('Leave', leave), el('span', { className: 'dim', textContent: 'The host goes on' }))
}
function follow(was) {
  const s = party.state; banner()
  if (!s) { if (shown === 'menu') home(); return }
  if (party.mark === was && !party.fresh) { same(s); return }
  const first = party.fresh && !party.host, e = eventOf(s.list[s.n])
  const g = s.phase === 'lobby' ? null : netGames()
  leaveGames(); games = g; banner()
  if (s.phase === 'lobby') { home(); open('menu') }
  else if (s.phase === 'intro') { netIntro(s); open('card') }
  else if (s.phase === 'play') {
    const mine = party.mine.filter(p => s.take.includes(p.k)), on = mine.filter(p => !s.now.some(a => a[0] === p.k && a[2]))
    if (!first && on.length) { netRun(s, on.map(p => p.k)); return }
    // Who loaded the page again in the middle of it can not go on with it.
    if (on.length) party.reach(on.map(p => [p.k, null, true]))
    waits(s); open('card')
  }
  else if (s.phase === 'results') { if (g.got[s.n]?.length) results(g, e, s.n); else { waits(s); open('card') } }
  else end(g)
}
function same(s) {
  if (s.phase === 'lobby') { if (shown === 'menu') refresh() }
  else if (s.phase === 'intro') { games = netGames(); netIntro(s) }
  else if (s.phase === 'play') { if (session?.net) absorb(session, s); else waits(s) }
}
function netIntro(s) {
  const e = eventOf(s.list[s.n]), g = games, mine = g.people.filter(p => p.i >= 0), rec = records[e.id], ready = s.ready, guests = new Set(s.people.filter(p => p.here && p.dev).map(p => p.dev)), sat = mine.length && mine.every(p => s.now.some(a => a[0] === p.k && a[2])), am = ready.includes(s.you)
  const go = party.host ? btn(guests.size > ready.length ? `Start, ${ready.length} of ${guests.size} ready` : 'Start', () => { if (phone) wide(null, true); party.go() }, { className: 'main' })
    : btn(sat ? 'You sit this one out' : am ? 'Waiting for the host' : 'Ready', () => { unlock(); if (phone) wide(null, true); party.ready() }, { className: 'main', disabled: !!sat || am })
  go.dataset.k = 'go'
  // Those who still press fast should not skip what comes.
  if (!go.disabled && !$('card').querySelector(`[data-run="${s.run}"]`)) later(go, 500)
  go.dataset.run = s.run
  fill('card',
    el('header', {}, el('h2', { textContent: e.name }), el('span', { className: 'dim', textContent: `${s.n + 1} of ${s.list.length}` })),
    el('p', { textContent: e.tip }),
    el('div', { className: 'keys' }, ...(mine.length < 2 ? [keysFor('', usual(), e)] : mine.map(q => keysFor(q.name, devs[q.i], e)))),
    el('div', { className: 'goals' }, ...MEDALS.map((m, i) => el('span', {}, dot(i), ` ${show(e, target(e, i))}`)), rec && el('span', { className: 'record', textContent: `Record ${show(e, rec.r)}, ${rec.name}` })),
    chips(p => s.now.some(a => a[0] === p.k && a[2]) ? 'sits out' : !p.dev ? 'host' : ready.includes(p.dev) ? '✓ ready' : '…'),
    el('footer', {}, party.host ? btn('Back to the room', () => party.back()) : btn('Leave', leave),
      party.host ? btn('Skip', () => party.skip()) : !sat && !am && btn('Sit out', () => party.reach(mine.map(p => [p.k, null, true, true]))), go))
}
// A sport is on, and nobody here takes part in it.
function waits(s) {
  const e = eventOf(s.list[s.n]), g = games = netGames(), all = [...g.people, ...g.rivals], late = !party.mine.some(p => s.take.includes(p.k))
  const l = [...s.take.map(k => { const a = s.now.find(a => a[0] === k); return { p: all.find(p => p.k === k), r: a?.[1] ?? null, done: a?.[2] } }), ...s.rivals.map(([i, r]) => ({ p: all.find(p => p.k === -1 - i), r: e.kind === 'race' && !s.now.some(a => a[2]) ? null : r, done: true }))].filter(o => o.p).sort((a, b) => better(e, a.r, b.r) ? -1 : better(e, b.r, a.r) ? 1 : 0)
  fill('card', el('header', {}, el('h2', { textContent: e.name }), el('span', { className: 'dim', textContent: `${s.n + 1} of ${s.list.length}` })),
    el('p', { textContent: late ? 'This sport is on already. You come in at the next one.' : 'The others are still at it.' }),
    table(places(l, (a, b) => a.r === b.r).map(o => o.r == null ? { ...o, place: '' } : o), [['Result', o => o.r == null ? o.done ? '–' : '…' : show(e, o.r) + (o.done ? '' : ' …')]]),
    el('footer', {}, party.host ? btn('End this sport now', () => party.finish()) : btn('Leave', leave), el('span', { className: 'dim', textContent: 'Waiting for the others' })))
}
function netRun(s, mine) {
  const g = games, e = eventOf(s.list[s.n]), race = e.kind === 'race', l = g.people.filter(p => mine.includes(p.k)), r = dice(s.seed), parts = View.split(l.length)
  // The same clays and the same wind for everyone.
  const panes = l.map((p, i) => ({ ...p, p, part: parts[i], act: race ? racer(e) : new Turn(e, dice(s.seed)), cam: new Cam(), tape: null, over: 0 }))
  for (const q of panes) if (!race && records[e.id]) q.act.record = e.kind === 'far' ? records[e.id].r : 0
  const got = new Map(s.rivals.map(([i, v]) => [g.rivals.find(p => p.k === -1 - i), v])), others = g.people.filter(p => s.take.includes(p.k) && !mine.includes(p.k)).map(p => ({ p, best: null, done: false }))
  const lanes = race ? [...g.rivals.filter(p => got.has(p)).map(p => ({ p, r: new Pacer(e, got.get(p), .13 + r() * .12) })), ...others.map(o => ({ p: o.p, r: new Remote(e) })), ...panes.map(q => ({ p: q.p, r: q.act }))].map(k => ({ ...k, name: k.p.name, color: k.p.color, look: k.p.look })) : []
  session = { net: true, g, e, got, race: { phase: 'marks', t: 0, set: s.set }, isRace: race, panes, lanes, others, lag: 0, joy: 0, came: 0, clock: s.at - party.skew, told: 0, said: '', finish() { } }
  absorb(session, s); paused = false
  open(null); arrange(); awake()
  play(race ? 'marks' : 'tap')
}
// What came in about the others while one plays.
function absorb(a, s) {
  for (const o of a.others) {
    const n = s.now.find(k => k[0] === o.p.k), gone = !s.people.find(p => p.k === o.p.k)?.here
    if (n) { o.best = n[1]; o.done = n[2] }
    if (gone) { o.done = true; o.gone = true }
    const lane = a.lanes.find(l => l.p === o.p)
    if (lane && o.done) { lane.r.end(o.best); if (gone && o.best == null) lane.ghost = true }
  }
}
// What the others have to know of those here.
function share(s) {
  const l = s.panes.map(q => [q.k, s.isRace ? q.act.result : q.act.best, q.act.done]), text = JSON.stringify(l), now = performance.now()
  if (text !== s.said) { const first = !s.said; s.said = text; if (!first || l.some(a => a[2])) party.reach(l) }
  if (s.isRace && s.race.phase === 'go' && now - s.told > 80) { s.told = now; const on = s.panes.filter(q => !q.act.done); if (on.length) party.move(on.map(q => pack(q.k, q.act))) }
}
// Who is where by the results, as they do not come in the order they were made.
function ranks(s) {
  const l = s.lanes.filter(l => l.r.done && l.r.result != null).sort((a, b) => a.r.result - b.r.result)
  for (const o of s.lanes) { o.at = l.indexOf(o) + 1; o.first = o.at === 1 }
  for (const q of s.panes) if (q.act.done) { const n = s.isRace && s.lanes.find(l => l.r === q.act)?.at, t = [n && s.lanes.length > 1 ? ['1st', '2nd', '3rd'][n - 1] || n + 'th' : '', q.said].filter(Boolean).join(', '); q.note = t && t[0].toUpperCase() + t.slice(1) }
}
function boardOf(s) {
  const all = s.isRace ? s.lanes.map(l => ({ p: l.p, r: l.r.result, done: l.r.done, gone: l.ghost })) : [...[...s.got].map(([p, r]) => ({ p, r, done: true })), ...s.others.map(o => ({ p: o.p, r: o.best, done: o.done, gone: o.gone })), ...s.panes.map(q => ({ p: q.p, r: q.act.best, done: q.act.done }))]
  const l = places(all.sort((a, b) => better(s.e, a.r, b.r) ? -1 : better(s.e, b.r, a.r) ? 1 : 0), (a, b) => a.r === b.r).map(o => ({ place: o.r == null ? '–' : o.place, name: o.p.name, color: o.p.color, me: o.p.mine, busy: !o.done, text: o.gone ? 'left' : o.r == null ? o.done ? '–' : '…' : show(s.e, o.r) }))
  // The best five, and always those at this device.
  return l.filter((o, i) => i < 5 || o.me)
}
// A page that is not looked at gets no pictures, but its people are still in the sport.
setInterval(() => { if (document.hidden && session?.net) step(session, 0) }, 250)

// ---- thumbs

function arrange() {
  const s = session; if (!s) return
  const l = View.split(s.panes.length); s.panes.forEach((q, i) => { q.part = l[i]; q.corner = l[i][1] === 0 && l[i][0] + l[i][2] === 1 })
  thumbsUp()
}
function thumbsUp() {
  const s = session, box = $('touch'); box.replaceChildren()
  if (!s || shown) return
  // A button that goes while it is held would never be let go.
  for (const q of s.panes) input.rest('touch' + q.i)
  s.pads = []; s.low = 0
  for (const q of s.panes) {
    if ((s.g.single ? usual() : devs[q.i]) !== 'touch') continue
    // Upright there is room for three in a row, with the one to act in the
    // middle. Lying down it stands next to the right one.
    const [x, y, w, h] = q.part, key = 'touch' + q.i, W = innerWidth * w, H = innerHeight * h, tall = W < 560 && H > W * .55, size = Math.max(44, Math.min(112, W * (tall ? .27 : .2), H * (s.panes.length < 2 ? .34 : tall ? .3 : .4))), names = thumbsFor(s.e.id, q.act, s.race), pad = { q }
    if (tall) s.low = (size + 20) * view.k
    s.pads.push(pad)
    const d = el('div', { className: tall ? 'tall' : '', style: `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%;--s:${size}px` })
    for (const [k, what, t] of [['l', 'l', names[0]], ['r', 'r', names[1]], ['act', 'act', names[2]]]) {
      if (k === 'act' && !s.e.act) continue
      const b = el('button', { type: 'button', className: k, textContent: t, tabIndex: -1 })
      pad[k] = b
      const go = on => ev => { ev.preventDefault(); if (on) b.setPointerCapture?.(ev.pointerId); b.classList.toggle('on', on); if (input.live) { if (on || what === 'act') input.press(key, what, on, 'touch') } }
      b.addEventListener('pointerdown', go(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, go(false))
      b.addEventListener('contextmenu', ev => ev.preventDefault())
      d.append(b)
    }
    box.append(d)
  }
}

// What the buttons do changes on the way.
function labels(s) {
  for (const p of s.pads || []) { const t = thumbsFor(s.e.id, p.q.act, s.race); for (const [i, k] of ['l', 'r', 'act'].entries()) if (p[k] && p[k].textContent !== t[i]) { p[k].textContent = t[i]; p[k].classList.toggle('none', !t[i]) } }
}
// No zoom, no magnifier and no menu from fast or long presses.
$('touch').addEventListener('touchstart', e => e.preventDefault(), { passive: false })
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => { if (session && !shown) e.preventDefault() }, { passive: false })

// ---- the screen

const root = document.documentElement, whole = () => !!(document.fullscreenElement || document.webkitFullscreenElement)
function wide(_, only) { try { if (!whole()) (root.requestFullscreen || root.webkitRequestFullscreen)?.call(root)?.catch?.(() => { }); else if (!only) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document) } catch { } }
let lamp = null
async function awake() {
  if (!session || paused || document.hidden) { lamp?.release?.().catch(() => { }); lamp = null; return }
  if (!lamp || lamp.released) try { lamp = await navigator.wakeLock?.request('screen') } catch { }
}
// B on a gamepad is also "back" in the browser of an Xbox: not out of the games.
function guard() { if (tv() && !history.state?.sports) history.pushState({ sports: 1 }, '') }
addEventListener('popstate', () => { if (games) guard() })

const wire = new Setup($('wire'), {
  version: 'Sports Game', tv, round: () => !!session, playing: () => !!session && !paused,
  lost() { pause(true) },
  full: () => wide(null, true),
  done(yes) { if (yes && !phone && (wire.sure || pads().length)) { set.tv = far || set.tv; save() } look(); if (shown === 'menu') home(); $(shown || 'menu').querySelector('.main')?.focus({ preventScroll: true }) }
})
// What lies in the same row or column comes before what is only near.
class Ways extends Menu {
  // After the page was drawn anew the chosen one may lie elsewhere.
  settle() { const e = document.activeElement; if (e?.matches('.over button, .over input')) { const b = e.getBoundingClientRect(); this.at = { x: b.left + b.width / 2, y: b.top + b.height / 2 } } }
  go(dx, dy) { this.way = [dx, dy]; try { super.go(dx, dy) } finally { this.way = null } }
  list() {
    const l = super.list(), e = document.activeElement
    if (!this.way || !l.includes(e)) return l
    const [dx, dy] = this.way, a = e.getBoundingClientRect(), same = l.filter(o => {
      const b = o.getBoundingClientRect()
      return dx ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 8 && (b.left - a.left) * dx > 4 : Math.min(a.right, b.right) - Math.max(a.left, b.left) > 8 && (b.top - a.top) * dy > 4
    })
    return same.length ? [e, ...same] : l
  }
}
menu = new Ways({
  root: () => $(shown || 'menu'),
  back() { if (shown === 'pause') pause(false); else if (shown === 'options') shut() },
  go() { $(shown)?.querySelector('.main:not(:disabled)')?.click() },
  turn() { }
})
input.on.pause = () => pause(true)
$('stop').addEventListener('click', () => pause(true))

// Where letters are for the name.
const TYPED = 'input:not([type=range])'
addEventListener('keydown', e => {
  unlock()
  if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches(TYPED)) {
    if (e.code === 'KeyF') wide()
    if (e.code === 'KeyM') { quiet(); if (shown === 'menu') home(); else if (shown === 'pause') hold(held); else if (shown === 'options') options() }
  }
  // The one that has just paused the game does not go on with it as well.
  if (!shown || e.defaultPrevented) return
  // Held since the game: that is no wish to go on.
  if (e.repeat && ['Enter', 'Space'].includes(e.code)) { e.preventDefault(); return }
  if (wire.open) return
  if (e.code === 'Escape' || e.code === 'KeyP' && !e.target.matches('input')) { if (shown === 'pause') pause(false); else if (shown === 'options' && e.code === 'Escape') shut(); return }
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]
  if (!d || e.target.matches('input') && d[0]) return
  e.preventDefault(); menu.go(...d)
})
addEventListener('pointerdown', e => { unlock(); if (e.pointerType === 'touch' && !fingers) { fingers = true; input.last = ''; thumbsUp() } else if (e.pointerType === 'touch') input.last = '' }, true)
addEventListener('gamepadconnected', () => { if (shown === 'menu') home(); else if (shown === 'options') options(); else if (games) { deal(); thumbsUp() } })
addEventListener('gamepaddisconnected', e => {
  if (shown === 'menu') { home(); return }
  if (!session) { if (games) deal(); return }
  const k = 'p' + e.gamepad.index
  if (session.g.single ? input.last === k : devs.slice(0, set.count).includes(k)) { chosen = true; deal(); if (session.net) hold('A controller is gone'); else if (!paused) { paused = true; hold('A controller is gone') } }
})
document.addEventListener('visibilitychange', () => { if (document.hidden) { input.rest(); if (!session?.net) pause(true); cheer(0) } then = performance.now(); awake() })
let sized = 0
addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { view.resize(); arrange() }, 150) })

// ---- time

// Behind the menu some run for ever.
function idle(dt) {
  if (!demo || demo.t > 14) demo = { e: eventOf('sprint'), t: 0, cam: new Cam(), lanes: [...RIVAL, ...LOOKS].slice(0, 6).map((look, i) => ({ look, name: '', color: look.shirt, r: new Pacer(eventOf('sprint'), 10.4 + Math.random() * 1.6) })) }
  demo.t += dt
  for (const l of demo.lanes) l.r.step(dt)
  view.joy = .4; view.begin([0, 0, 1, 1])
  view.race(demo.e, demo.lanes, demo.lanes.reduce((a, l) => l.r.x > a.r.x ? l : a).r, demo.cam, { phase: 'go', t: demo.t })
  view.end()
}
let then = 0, wasOn = ''
function frame(now) {
  requestAnimationFrame(frame)
  const ms = now - then, dt = Math.min(.1, Math.max(0, ms / 1000))
  input.frame(); wire.frame()
  if (wire.open) menu.live = false; else if (shown) menu.frame(now); else menu.live = false
  // Controllers that need a button first are known only from here on.
  const n = pads().length
  if (n !== had) { had = n; if (shown === 'menu' && document.activeElement?.tagName !== 'INPUT') home() }
  // Who takes the keys in the hand has no use for buttons on the screen.
  const on = session && !shown ? usual() : ''
  if (session?.g.single && on !== wasOn) { wasOn = on; thumbsUp() }
  then = now
  const s = session
  if (s && !paused) keepUp(ms)
  if (s && !paused) { step(s, dt); clap(s, dt) }
  if (session) {
    session.joy = Math.max(.15, session.joy - dt * .35)
    if (!paused) for (const q of session.panes) q.cam.step(dt)
    cheer(paused ? 0 : .02 + session.joy * .09)
    paint(session)
  } else if (stage) {
    stage.next -= dt; if (stage.next < 0) { stage.next = .7; stage.cam.burst('paper', 0, 0) }
    stage.cam.step(dt); view.joy = 1; cheer(.08)
    view.begin([0, 0, innerWidth > 900 ? .62 : 1, 1]); view.podium(stage.l, stage.cam); view.end()
    if (innerWidth > 900) { view.c.fillStyle = '#1b4f8a'; view.c.fillRect(view.canvas.width * .62, 0, view.canvas.width, view.canvas.height) }
  } else { cheer(0); idle(dt) }
}
// For the tests in a browser.
if (new URLSearchParams(location.search).has('test')) window.sports = { get session() { return session }, get party() { return party }, get shown() { return shown }, input, set, devs: () => devs, view, menu, pace, keepUp }
// An invite: one look at the names, then in.
function invited() { let c = tidy(location.hash.slice(1)); try { if (!valid(c)) c = tidy(sessionStorage.sportsroom ?? '') } catch { } if (!valid(c) || party) return; history.replaceState(null, '', location.pathname + location.search); code = c; door = 'join'; leaveGames(); home(); open('menu') }
addEventListener('hashchange', invited)
// A room ends with the page of its host. A guest who loads it again comes back.
addEventListener('pagehide', () => { if (party?.host) party.room.tell({ t: 'bye' }) })
home(); open('menu'); invited()
requestAnimationFrame(t => { then = t; frame(t) })
