import { Game, THEMES, CRATES, loot, arms } from './sim.js'
import { AIR, ROCK, LOOKS, TEAMS } from './shared.js'
import { WEAPONS, SLOTS, STARTERS } from './weapons.js'
import { CRATE } from './view.js'
import { Pane } from './pane.js'
import { Couch, KEYS, MOST as COUCH } from './couch.js'
import { Input } from './input.js'
import { Pads, mouse, wander, press, A, B, X, Y, LB, LT, MENU, LEFT, RIGHT } from './pads.js'
import { play, sound, unlock } from './sound.js'
import { icon } from './icons.js'
import { Editor } from './editor.js'
import { encode, decode, kept, keep } from './level.js'
import { Room, tidy, valid } from './net.js'
import { Mirror, welcome, news as changes, take, feed, rest, joined, arrive as settled, EVERY, PRESS } from './sync.js'
import { qr, qrPath } from './qr.js'
import { Tv } from './tv.js'
import { tv, phone, maybe, plays, touched } from './wire.js'

const $ = id => document.getElementById(id)
const make = (tag, more = {}, ...inside) => { const el = Object.assign(document.createElement(tag), more); el.append(...inside); return el }
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1])
const KEY = 'mato2d_v2'
const NAMES = ['Kasti', 'Onki', 'Multa', 'Kiemura', 'Liero', 'Luikero', 'Mutka', 'Tahma']

// Every setting with what it can be. goal is one of three, by mode.
const GOALS = { kills: [5, 10, 20], lives: [3, 5, 10], zone: [20, 40, 60], forever: [1e9, 1e9, 1e9] }
const CHOICES = {
  mode: ['Mode', [['kills', 'Kills'], ['lives', 'Lives'], ['zone', 'Zone'], ['forever', 'Forever']]],
  goal: ['Goal', [[0, ''], [1, ''], [2, '']]],
  bots: ['Bots', [0, 1, 2, 3, 4, 5].map(n => [n, String(n)])],
  level: ['Skill', [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']]],
  teams: ['Teams', [[0, 'Off'], [1, 'Two'], [2, 'Against bots']]],
  side: ['Side', [[0, 'Any'], [1, 'Blue'], [2, 'Red']]],
  ground: ['Ground', [['caves', 'Caves'], ['open', 'Open'], ['solid', 'Solid'], ['tunnels', 'Tunnels'], ['islands', 'Islands'], ['mine', 'Own']]],
  size: ['Size', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['huge', 'Huge']]],
  crates: ['Crates', [[0, 'None'], [.5, 'Few'], [1, 'Some'], [2, 'Many'], [3, 'Lots']]],
  look: ['Worm', LOOKS.map((l, k) => [k, l])],
  // The rest is behind More options.
  hp: ['Health', [[50, '50'], [100, '100'], [200, '200'], [400, '400']]],
  reload: ['Reload', [[1.7, 'Slow'], [1, 'Normal'], [.5, 'Fast'], [0, 'None']]],
  gravity: ['Gravity', [[.5, 'Low'], [1, 'Normal'], [1.6, 'High']]],
  respawn: ['Respawn', [[45, 'Quick'], [130, 'Normal'], [300, 'Slow']]],
  lottery: ['Weapons', [[false, 'Picked'], [true, 'Random each life']]],
  friendly: ['Own team', [[false, 'Safe'], [true, 'Can be hit']]],
  refill: ['Refill', [[false, 'Over time'], [true, 'When taken']]],
  mix: ['Crate mix', [['usual', 'Usual'], ['weapons', 'Weapons'], ['boosts', 'Boosts'], ['healthy', 'Health'], ['harsh', 'No health'], ['own', 'Own']]],
  grow: ['Dirt', [[false, 'Stays dug'], [true, 'Grows back']]],
  // The same for forever, where it usually does.
  regrow: ['Dirt', [[false, 'Stays dug'], [true, 'Grows back']]],
  zoom: ['Zoom', [[.75, 'Near'], [1, 'Normal'], [1.35, 'Far']]],
  // For fingers.
  keys: ['Buttons', [[.86, 'Small'], [1, 'Normal'], [1.1, 'Large']]],
  hand: ['Stick', [['left', 'Left'], ['right', 'Right']]],
  buzz: ['Vibration', [[false, 'Off'], [true, 'On']]]
}
const USUAL = { hp: 100, reload: 1, gravity: 1, respawn: 130, lottery: false, friendly: false, refill: false, mix: 'usual', grow: false, regrow: true, zoom: 1, keys: 1, hand: 'left', buzz: false }
// How much of each kind is in the crates, next to the usual.
const AMOUNTS = [[0, 'Off'], [.3, 'Less'], [1, 'Usual'], [3, 'More']]
const blend = (other, more = {}) => ({ ...Object.fromEntries(Object.keys(CRATES).map(k => [k, other])), ...more })
const MIXES = {
  usual: blend(1), weapons: blend(.3, { gun: 3 }), boosts: blend(3, { health: 1, gun: 1, ammo: 1 }),
  healthy: blend(1, { health: 3 }), harsh: blend(1, { health: 0 })
}
const PERSONAL = ['zoom', 'keys', 'hand', 'buzz']
const settings = { mode: 'kills', goal: 1, bots: 2, level: 1, teams: 0, side: 0, ground: 'caves', size: 'normal', crates: 1, ...USUAL, kinds: blend(1), bonus: [], banned: [], look: 0, name: '', own: '', best: 0, sound: true, map: true, weapons: STARTERS.slice(), couch: [1, 2, 3].map(look => ({ look, side: 0, weapons: STARTERS.slice() })) }
// The weapons in a list from outside, five at most.
const named = list => Array.isArray(list) ? [...new Set(list)].filter(k => typeof k === 'string' && Object.hasOwn(WEAPONS, k)).slice(0, SLOTS) : []
try {
  const old = JSON.parse(localStorage.getItem(KEY)) ?? {}
  for (const [key, [, list]] of Object.entries(CHOICES)) if (list.some(([v]) => v === old[key])) settings[key] = old[key]
  for (const key of ['sound', 'map']) if (typeof old[key] === 'boolean') settings[key] = old[key]
  // It was once a list of what is on.
  if (Array.isArray(old.kinds)) {
    for (const k of Object.keys(CRATES)) if (!old.kinds.includes(k)) { settings.kinds[k] = 0; settings.mix = 'own' }
  } else for (const k of Object.keys(CRATES)) if (AMOUNTS.some(([v]) => v === old.kinds?.[k])) settings.kinds[k] = old.kinds[k]
  Object.assign(settings, arms(old))
  settings.name = String(old.name ?? '').slice(0, 12)
  settings.own = String(old.own ?? '')
  if (Number.isInteger(old.best) && old.best > 0) settings.best = old.best
  const kept = named(old.weapons)
  if (kept.length) settings.weapons = kept
  settings.couch.forEach((mine, k) => {
    const o = old.couch?.[k], weapons = named(o?.weapons)
    if (LOOKS[o?.look]) mine.look = o.look
    if (TEAMS[o?.side]) mine.side = o.side
    if (weapons.length) mine.weapons = weapons
  })
} catch { }
settings.name ||= NAMES[Math.random() * NAMES.length | 0]
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { } }

const touch = yes => {
  if (document.body.classList.contains('touch') === yes && document.body.classList.contains('mouse') !== yes) return
  document.body.classList.toggle('touch', yes)
  document.body.classList.toggle('mouse', !yes)
  solo?.view.resize()
}
// What is on screen: one pane, or with a split screen one for each player.
let solo = null, panes = []
touch(phone || maybe && plays() === 'other')
solo = new Pane({ screen: $('screen'), map: $('map'), health: $('health'), slots: $('slots'), news: $('news'), vignette: $('vignette') })
panes = [solo]
const split = () => panes.length > 1
function fit() {
  // A TV is far away.
  const ui = tv ? Math.max(1, Math.min(3, innerHeight / 620)) : 1
  document.body.style.setProperty('--ui', ui)
  for (const p of new Set([solo, ...panes])) { p.view.text = ui; p.view.resize() }
}
document.body.classList.toggle('tv', tv)
mouse(false)
fit()
// A new size makes every picture anew. Zooming would do that many times in a
// row, and only the last one counts.
let sized = 0, size = ''
function resized() {
  clearTimeout(sized)
  sized = setTimeout(() => {
    const now = [innerWidth, innerHeight, devicePixelRatio].join()
    if (now !== size) { size = now; fit() }
  }, 150)
}
const input = new Input($('hud')), pads = new Pads()
addEventListener('keydown', e => {
  // An Xbox may send keys for the gamepad as well.
  if (tv && pads.busy) { e.preventDefault(); e.stopImmediatePropagation() } else unlock()
}, true)
addEventListener('pointerdown', e => { unlock(); if (e.pointerType !== 'touch' || tv) return; touched(); if (phone || plays() === 'other') touch(true) }, true)
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) touch(false) }, true)
addEventListener('resize', resized)
// iOS zooms on a pinch whatever the viewport says.
addEventListener('gesturestart', e => e.preventDefault())

// ---- rounds

// me: the worm of whoever plays here, on a split screen that of the first one.
let game, me = null, state = 'menu', ended = 0

const person = (name, look, weapons, team = 0) => ({ name, look, ...LOOKS[look], weapons, team })

function bot(name, look) {
  // What only moves dirt or worms is no use to a bot.
  const weapons = shuffle(Object.keys(WEAPONS).filter(k => WEAPONS[k].reach !== 0)).slice(0, SLOTS)
  return { ...person(name, look, weapons), bot: true, level: settings.level }
}

function demo() {
  const names = shuffle(NAMES)
  game = new Game({ goal: 1e9, players: [0, 1, 2, 3].map(k => bot(names[k], k)) })
  me = null
  arrange([solo])
  solo.begin(game, null)
}

// The panes that are in use.
function arrange(list) {
  panes = list
  if (!split()) $('panes').replaceChildren()
  $('panes').hidden = !split()
  $('panes').dataset.of = panes.length
  document.body.classList.toggle('split', split())
}

const inside = () => settings.mix === 'own' ? settings.kinds : MIXES[settings.mix]
const rules = () => ({ ...settings, kinds: inside(), grow: settings.mode === 'forever' ? settings.regrow : settings.grow })

const goalText = g => g.mode === 'kills' ? `First ${g.teams ? 'team ' : ''}to ${g.goal} kills` : g.mode === 'lives' ? `${g.goal} lives each` : g.mode === 'zone' ? `Hold the zone for ${g.goal} seconds` : 'No end, just play'

// Everybody gets the color they asked for, or the next free one.
function seating() {
  const used = new Set(here().map(p => p.look))
  return want => {
    const k = LOOKS[want] && !used.has(want) ? want : Math.max(0, LOOKS.findIndex((_, k) => !used.has(k)))
    used.add(k)
    return k
  }
}

// Who plays on this screen. One alone needs no split.
const shared = () => couch.list.length > 1
const here = () => shared() ? couch.list.map(s => ({ ...taste(s.slot), name: `Player ${s.slot + 1}` })) : [{ name: room ? settings.name : 'You', look: settings.look, weapons: settings.weapons, side: settings.side }]

async function start() {
  if (room && !room.host) return
  if (box.asks(start)) return
  if (shared()) couch.settle()
  const { mode } = settings, own = settings.ground === 'mine' ? await chosen() : null
  if (settings.ground === 'mine' && !own) return edit(null)
  const crew = shared() ? couch.list : [], mates = here().map(p => person(p.name, p.look, p.weapons, p.side)), players = mates.slice(), free = shuffle(NAMES), seat = seating()
  const links = guests()
  for (const l of links) players.push(person(l.info.name, seat(l.info.look), l.info.weapons, l.info.side))
  for (let k = 0; k < settings.bots && players.length < LOOKS.length; k++) players.push(bot(free[k], seat(-1)))
  game = new Game({ mode, teams: settings.teams, goal: GOALS[mode][settings.goal], ground: settings.ground, size: settings.size, crates: settings.crates, rules: rules(), level: own, players })
  seats.clear()
  links.forEach((l, k) => settle(l, game.worms[mates.length + k]))
  if (room) game.log = []
  for (const l of links) l.send(welcome(game, game.worms.indexOf(l.worm)))
  enter(game.worms.slice(0, mates.length), crew)
  box.full(true)
}

// On screen, for whoever plays here. crew: their seats, if there are several.
function enter(worms, crew = []) {
  me = worms[0]
  ended = 0
  input.release()
  input.both()
  input.aim = 0
  if (crew.length > 1) {
    $('panes').replaceChildren()
    arrange([])
    $('panes').hidden = false
    $('panes').dataset.of = crew.length
    arrange(crew.map((s, k) => Pane.build($('panes'), s, worms[k].color)))
    // Three leave a corner for a larger map.
    if (crew.length === 3) $('panes').append(make('canvas', { className: 'chart', width: 160, height: 100 }))
    fit()
  } else arrange([solo])
  panes.forEach((p, k) => { p.view.zoom = settings.zoom; p.view.resize(); p.begin(game, worms[k], k ? panes[0] : null) })
  box.hold()
  roster()
  runs.clear()
  top = 0
  $('feed').replaceChildren()
  $('together').hidden = $('editor').hidden = true
  couch.hide()
  mouse(false)
  show('play')
  for (const p of panes) p.news(goalText(game) + (p.worm.team ? `. You are ${TEAMS[p.worm.team].name.toLowerCase()}` : ''))
  if (lost().length) show('pause')
}

function roster() {
  $('scores').replaceChildren(...(game.teams ? [1, 2].map(squadron) : game.worms).map(w => row(w, make('b'))))
}

// Whether somebody here plays it.
const playing = w => panes.some(p => p.worm === w)
const squadron = t => ({ ...TEAMS[t], crew: t })

function row(w, ...cells) {
  const li = make('li', { className: playing(w) || w.crew && panes.some(p => p.worm.team === w.crew) ? 'you' : '' }, make('span', { textContent: w.name }), ...cells)
  li.style.setProperty('--c', w.color)
  return li
}

function show(next) {
  state = next
  $('menu').hidden = next !== 'menu'
  $('paused').hidden = next !== 'pause' && next !== 'over'
  $('hud').hidden = next === 'menu'
  document.body.classList.toggle('playing', next === 'play')
  for (const p of panes) p.el.vignette.style.opacity = 0
  input.release()
  rack(false)
  if (next !== 'pause' && next !== 'over') return
  const over = next === 'over', guest = !!room && !room.host
  $('pausedTitle').textContent = !over ? 'Paused' : game.teams ? panes.every(p => p.worm.team === game.over.team) ? 'Your team won' : `${TEAMS[game.over.team].name} won` : split() ? `${game.over.name} won` : game.over === me ? 'You won' : me.out ? 'You are out' : `${game.over.name} won`
  missing()
  shownAt = performance.now()
  if (over && guest) $('pausedTitle').textContent += '. The host starts the next round'
  $('resume').hidden = over
  $('again').hidden = guest
  $('again').textContent = endless() ? 'End round' : 'New round'
  $('arms').hidden = over || game.rules.lottery
  $('streak').textContent = `Best without dying ${top}, record ${settings.best}`
  $('streak').hidden = !settings.best || split()
  $('quit').textContent = guest ? 'Leave' : 'Menu'
  $('invite').hidden = guest
  $('again').classList.toggle('main', over)
  const cell = (tag, text) => make(tag, { textContent: text })
  const line = w => row(w, cell('b', game.score(w)), cell('small', Math.round(w.dealt)), cell('small', w.deaths))
  const squad = t => {
    const list = game.ranking().filter(w => w.team === t), sum = k => Math.round(list.reduce((n, w) => n + w[k], 0)), head = row(squadron(t), cell('b', game.total(t)), cell('small', sum('dealt')), cell('small', sum('deaths')))
    head.classList.add('team')
    return [head, ...list.map(line)]
  }
  $('table').replaceChildren(
    make('li', { className: 'head' }, cell('span', ''), cell('b', { lives: 'Lives', zone: 'Zone' }[game.mode] ?? 'Kills'), cell('small', 'Damage'), cell('small', 'Deaths')),
    ...game.teams ? (game.total(2) > game.total(1) ? [2, 1] : [1, 2]).flatMap(squad) : game.ranking().map(line))
  $(over ? guest ? 'quit' : 'again' : 'resume').focus({ preventScroll: true })
}

const endless = () => game.mode === 'forever' && !game.over

// The weapons of the menu, in the middle of a round.
function rack(open) {
  $('kitSpot').hidden = !open
  $('arms').setAttribute('aria-expanded', open)
  $(open ? 'kitSpot' : 'kitHome').append($('kit'))
  arsenal()
  if (open) $('about').textContent = 'You get them in your next life'
}

const pause = () => { if (couch.open) closeCouch(); else if (state === 'play') show('pause'); else if (state === 'pause' && !lost().length) show('play') }
let shownAt = 0
const news = text => { for (const p of panes) p.news(text) }

const acts = {
  // Held for a moment, for a tap just before landing.
  jump(p) { if (state === 'play' && p && !p.worm.dead) { p.worm.in.jump = 9; game.press |= PRESS.jump } },
  rope(p) { if (state === 'play' && p && !p.worm.dead) { p.worm.in.rope = 1; game.press |= PRESS.rope } },
  next(p, step) { if (state === 'play' && p) game.pick(p.worm, step) }
}
// Whose keys, mouse and touch buttons these are.
const keyed = () => split() ? panes.find(p => p.seat.pad === KEYS) : solo

Object.assign(input.on, {
  active: () => state === 'play',
  pause,
  jump: () => acts.jump(keyed()),
  rope: () => acts.rope(keyed()),
  next: step => acts.next(keyed(), step),
  slot(k) { const w = keyed()?.worm; if (state === 'play' && w?.slots[k]) game.pick(w, k - w.cur) }
})

// ---- what happened

const TOOK = { health: 'Health', ammo: 'All loaded', power: 'Double damage', shield: 'Shield', speed: 'Quick legs', rapid: 'Rapid fire', ghost: 'Hidden' }
const SHELLS = ['bang', 'tick', 'crack']
// Kills since the last death, for each worm.
const runs = new Map()
let top = 0

function fell(who, by, kind) {
  for (const p of panes) for (const s of p.view.sums) if (s.who === who) s.last = true
  runs.set(who, 0)
  const name = w => { const b = make('b', { textContent: w.name }); b.style.color = w.color; return b }
  const li = make('li', {}, ...by ? [name(by)] : [], ...Object.hasOwn(WEAPONS, kind) ? [make('img', { src: icon(kind), alt: '' })] : ['✕'], name(who))
  $('feed').append(li)
  while ($('feed').children.length > 3) $('feed').firstChild.remove()
  setTimeout(() => li.classList.add('old'), 3600)
  setTimeout(() => li.remove(), 4000)
  const pal = game.pals(by, who), n = by && !pal ? (runs.get(by) ?? 0) + 1 : 0
  if (by && !pal) runs.set(by, n)
  if (by === me && !pal && !split()) {
    top = Math.max(top, n)
    if (n > settings.best) { settings.best = n; save() }
  }
  for (const p of panes) {
    if (who === p.worm) { p.killer = by; p.news(by ? `${by.name} got you` : 'You blew yourself up'); shiver(p, 1, 250) }
    else if (by === p.worm) { p.news(`You got ${who.name}${pal ? ', of your own team' : ''}${n > 2 ? `, ${n} in a row` : ''}`); if (n > 2) play('streak') }
    else if (n === 5) p.news(`${by.name} has 5 in a row`)
  }
}

// Felt in the hands: the phone, or the gamepad if that is what one plays with.
function shiver(p, strong, ms) {
  if (!settings.buzz) return
  const pad = split() ? p.seat.pad : document.body.classList.contains('touch') ? null : pads.last
  if (Number.isInteger(pad)) pads.rumble(pad, strong, ms)
  else if (!split()) navigator.vibrate?.(ms / 3)
}

function react() {
  // Without a player there is nobody to hear it.
  const list = game.events.splice(0)
  if (!me) return
  for (const e of list) {
    const ears = panes.map(p => ({ p, w: p.worm, far: Math.hypot(e.x - p.worm.x, e.y - p.worm.y), mine: e.who === p.worm })), ours = ears.some(o => o.mine)
    // As loud as for whoever is closest.
    const v = ours || e.type === 'zone' || e.type === 'over' ? 1 : Math.max(0, 1 - Math.min(...ears.map(o => o.far)) / 300) * .7
    if (ours || !['loaded', 'pick', 'point'].includes(e.type)) play(e.type === 'fire' ? e.sound : e.type, e.type === 'boom' ? v * Math.min(1.6, .5 + e.r / 28) : v)
    if (e.type === 'fire' && SHELLS.includes(e.sound)) game.bit(e.x, e.y - 2, -Math.sign(Math.cos(e.who.aim ?? 0)) * (.4 + Math.random() * .5), -.8 - Math.random() * .5, 45, 0, 'shell')
    if (e.type === 'blink') for (let k = 0; k < 14; k++) game.bit(e.x, e.y, Math.cos(k) * .9, Math.sin(k) * .9, 26, 0, 'mote')
    if (e.type === 'zone' && game.tick > 30) news('The zone moved')
    for (const { p, w, far, mine } of ears) {
      const { view } = p
      if (e.type === 'boom') {
        view.shake = Math.max(view.shake, e.r * .45 * Math.max(0, 1 - far / 180))
        if (e.r > 28) view.flash = Math.max(view.flash, .75 * Math.max(0, 1 - far / 400))
      }
      if (e.type === 'pick' && mine) view.label = { text: w.slots[w.cur].def.name, until: game.tick + 55 }
      if (e.type === 'hurt' && e.by === w && !mine) { play('hit'); view.sum(e.who, e.amount) }
      if (e.type === 'hurt' && mine && e.amount > 8) {
        view.shake = Math.max(view.shake, 4)
        shiver(p, Math.min(1, e.amount / 45), 75)
        p.el.vignette.animate?.([{ opacity: Math.min(.8, e.amount / 45) }, { opacity: 0 }], 420)
      }
      if (e.type === 'take' && mine) view.label = { text: TOOK[e.kind] ?? w.slots.at(-1).def.name, until: game.tick + 70 }
    }
    if (e.type === 'die') fell(e.who, e.by, e.kind)
  }
}

let shown = null
function hud() {
  const left = panes.map(p => p.hud(state === 'play'))[0]
  if ($('scores').children.length !== (game.teams ? 2 : game.worms.length)) roster()
  if (game.teams) [1, 2].forEach((t, k) => { $('scores').children[k].lastChild.textContent = game.total(t) })
  else game.worms.forEach((w, k) => {
    const li = $('scores').children[k]
    li.lastChild.textContent = game.score(w)
    li.classList.toggle('out', w.out)
    li.hidden = w.gone
  })
  if (split()) return
  // The buttons for thumbs.
  const s = me.slots[me.cur]
  $('shoot').firstChild.style.transform = `scaleY(${left})`
  $('shoot').classList.toggle('loading', !!s.load)
  $('weapon').classList.toggle('loan', !!s.loan)
  if (shown !== s) { shown = s; $('weapon').firstChild.src = icon(s.key); $('weapon').setAttribute('aria-label', `${s.def.name}. Next weapon`) }
  $('rope').classList.toggle('roped', !!me.rope)
}

// ---- gamepads

const couch = new Couch($('couch'), {
  taste: k => taste(k), allowed: k => allowed(k), teams: () => settings.teams, lottery: () => settings.lottery,
  room: () => Math.min(COUCH, LOOKS.length - guests().length),
  changed(s) {
    if (!s.slot) { choose('look', settings.look); choose('side', settings.side) }
    save()
    // In the middle of a round they come with the next life.
    const p = me && panes.find(p => p.seat === s)
    if (p) p.worm.next = taste(s.slot).weapons.slice()
    seated()
    said()
  },
  start: () => start(),
  close: () => closeCouch()
})
// The first one has the same worm and weapons as when playing alone.
const taste = slot => slot ? settings.couch[slot - 1] : settings
function seated() {
  $('split').textContent = `Split screen${shared() ? `: ${couch.list.length}` : ''}`
  if (room?.host) room.most = LOOKS.length - here().length
}
function openCouch(pad) {
  if (room && !room.host) return
  note('')
  box.hold()
  couch.show(!!me)
  if (pad !== undefined && !me) couch.join(pad)
}
function closeCouch() {
  couch.hide()
  if (state === 'menu') $('start').focus({ preventScroll: true })
  else $('arms').focus({ preventScroll: true })
}
// The panes that lost their gamepad.
const lost = () => split() ? panes.filter(p => p.seat.pad === null) : []
function missing() {
  const list = lost()
  $('lost').hidden = !list.length
  $('lost').textContent = `${list.map(p => `Player ${p.seat.slot + 1}`).join(' and ')} lost the gamepad. Press any button on the one to go on with.`
  if (state === 'pause') $('resume').disabled = !!list.length
}
const panel = () => ['setup', 'couch', 'together', 'editor', 'paused', 'menu'].map($).find(el => !el.hidden)

const padded = {
  press(index, b) {
    unlock()
    touch(false)
    document.body.classList.add('padded')
    box.hold()
    box.press(b)
    if (box.open) return
    // Any free one takes the place of one that is gone.
    const alone = lost()[0]
    if (alone && !couch.of(index)) { alone.seat.pad = index; missing(); return alone.news('Here again') }
    if (state === 'play') {
      const p = split() ? panes.find(p => p.seat.pad === index) : solo
      if (!p) return
      if (b === MENU) pause()
      else if (b === A) acts.jump(p)
      else if (b === LT || b === LB) acts.rope(p)
      else if (b === Y || b === RIGHT) acts.next(p, 1)
      else if (b === X || b === LEFT) acts.next(p, -1)
      return
    }
    // Whoever still jumps when the round ends does not mean the menu.
    if (state === 'over' && performance.now() - shownAt < 900) return
    if (couch.open) return couch.press(index, b)
    const at = panel()
    if (b === A) { asking = index; press(at); asking = undefined }
    else if (b === MENU) { if (state === 'pause') pause(); else if (at === $('menu')) start() }
    else if (b === B) {
      if (at === $('together')) $('closeTogether').click()
      else if (at === $('paused') && !$('kitSpot').hidden) { rack(false); $('arms').focus({ preventScroll: true }) }
      else if (state === 'pause') pause()
    }
  },
  way(index, x, y) {
    if (state === 'play' || box.open) return
    if (couch.open) couch.way(index, x, y)
    else wander(panel(), x, y)
  },
  gone(index, last) {
    const seat = couch.of(index), p = split() && panes.find(p => p.seat === seat)
    if (!seat) { if (state === 'play' && !split() && last && !document.body.classList.contains('touch')) show('pause'); return }
    if (!me || !p) { couch.leave(seat); return }
    seat.pad = null
    if (state === 'play') show('pause')
    else missing()
    if (couch.open) couch.draw()
  }
}
// The gamepad that is pressing a button of a menu right now.
let asking

// What an Xbox needs on top.
const box = new Tv($('setup'), {
  round: () => !!me || couch.open,
  playing: () => state === 'play',
  lost() { if (state === 'play') show('pause') },
  // Without a cursor there is nothing else to say where one is.
  done(yes) {
    if (yes) { document.body.classList.toggle('tv', tv); touch(!tv && (phone || maybe)); fit() }
    if (!couch.open) $(state === 'pause' ? 'resume' : 'start').focus({ preventScroll: true })
  },
  leaving: () => note('Press B once more to leave the game')
})

addEventListener('keydown', e => { if (couch.open && !e.ctrlKey && !e.metaKey && !e.altKey) couch.key(e) })

// ---- the loop

// What each worm here is to do in this step.
function steer() {
  for (const p of panes) {
    const { worm, seat } = p
    if (state !== 'play') rest(worm)
    else if (split() && seat.pad !== KEYS) {
      const pad = pads.lean(seat.pad)
      if (pad?.aim != null) p.aim = pad.aim
      Object.assign(worm.in, { x: pad?.x ?? 0, y: pad?.y ?? 0, fire: !!pad?.fire, hop: false, aim: p.aim })
    } else {
      const at = p.view.where(worm.x, worm.y), box = p.el.screen.getBoundingClientRect()
      if (tv && pads.last !== null) input.mouse = null
      input.read(worm.in, { x: at.x + box.left, y: at.y + box.top }, split() ? null : pads.lean(pads.last))
    }
  }
}

const STEP = 1000 / 60
let last = performance.now(), owed = 0
function frame(now) {
  requestAnimationFrame(frame)
  let passed = Math.min(100, now - last)
  last = now
  pads.poll(padded, now)
  if (box.open) box.tick(pads.list)
  // With others in the room it goes on behind the menu.
  if (state !== 'pause' || others()) {
    // A 60 Hz screen is never quite on time. One step a frame looks calmer.
    if (Math.abs(passed - STEP) < 2) passed = STEP
    owed += passed
    while (owed >= STEP - .01) {
      owed -= STEP
      if (me) steer()
      if (state === 'pause' && !others()) break
      game.step()
      if (me && room) after()
      if (me) { game.veil?.(1); for (const p of panes) p.follow(); game.veil?.(-1) }
      else solo.view.follow(game.worms[0], .03)
      if (game.over && ++ended === 100) show('over')
    }
    react()
  }
  if (me) hud()
  game.veil?.(1)
  for (const p of panes) p.view.draw(p.worm)
  game.veil?.(-1)
  if (panes.length === 3 && game.tick % 6 === 0) panes[0].view.chart(null, $('panes').lastChild.getContext('2d'))
}

// ---- menu

const fields = {}
const levels = make('div', { id: 'levels', hidden: true }, make('div', { id: 'levelList' }), make('div', { id: 'levelTools' }))
for (const [key, [title, list]] of Object.entries(CHOICES)) {
  const box = make('div', { className: `choice${key === 'ground' || key === 'mix' ? ' six' : ''}` })
  for (const [value, text] of list) {
    const el = make('input', { type: 'radio', name: key, checked: settings[key] === value }), sign = make('span', { textContent: text.color ? '' : text })
    if (text.color) { const dot = make('i'); dot.style.setProperty('--c', text.color); sign.append(dot); el.setAttribute('aria-label', `Color ${value + 1}`) }
    el.addEventListener('change', () => { if (key === 'mix' && value === 'own') begin(); settings[key] = value; save(); goals(); said() })
    box.append(make('label', {}, el, sign))
  }
  fields[key] = make('fieldset', {}, make('legend', { textContent: title }), box)
  fields[key].dataset.setting = key
  $(key in USUAL ? 'extra' : 'settings').append(fields[key])
  if (key === 'ground') $('settings').append(levels)
}
// An own mix begins as the one picked before it, unless there already is one.
function begin() {
  const same = m => Object.keys(CRATES).every(k => m[k] === settings.kinds[k])
  if (settings.mix !== 'own' && Object.values(MIXES).some(same)) settings.kinds = { ...MIXES[settings.mix] }
}
// How much of each kind there is, and what each weapon is.
const mixer = make('div', { id: 'mixer', className: 'more', hidden: true }), guns = make('div', { id: 'guns' }), gunsHint = make('p', { role: 'status' }), gunsAll = make('button', { textContent: 'All available' })
const gunsOpen = make('button', { id: 'gunsOpen', className: 'fold' }), gunsBox = make('div', { id: 'gunsBox', className: 'more', hidden: true }, make('div', { className: 'about' }, gunsHint, gunsAll), guns)
const STATES = { menu: ['Available', 'to pick, and in crates'], bonus: ['Bonus', 'only in crates'], banned: ['Banned', 'out of the round'] }
const stateOf = (key, { bonus, banned }) => banned.includes(key) ? 'banned' : bonus.includes(key) ? 'bonus' : 'menu'
{
  const names = { ...TOOK, ammo: 'Reload', gun: 'Weapon', power: 'Damage' }
  const changed = () => { save(); goals(); said() }
  for (const kind of Object.keys(CRATES)) {
    const box = make('div', { className: 'choice' }), dot = make('i', { className: 'crate' })
    dot.style.setProperty('--c', CRATE[kind][kind === 'health' ? 1 : 0])
    for (const [value, text] of AMOUNTS) {
      const el = make('input', { type: 'radio', name: `much-${kind}`, value })
      el.addEventListener('change', () => { settings.kinds[kind] = value; changed() })
      box.append(make('label', {}, el, make('span', { textContent: text })))
    }
    const line = make('fieldset', {}, make('legend', {}, dot, names[kind]), box, make('output'))
    line.dataset.kind = kind
    mixer.append(line)
  }
  mixer.dataset.setting = 'mixer'
  fields.mix.after(mixer)
  for (const [key, w] of Object.entries(WEAPONS)) {
    const b = make('button', { title: w.name }, make('img', { src: icon(key), alt: '' }))
    b.dataset.gun = key
    b.addEventListener('click', () => {
      const order = Object.keys(STATES), was = stateOf(key, settings), next = order[(order.indexOf(was) + 1) % 3]
      if (was === 'menu' && settings.bonus.length + settings.banned.length === Object.keys(WEAPONS).length - 1) return gunsHint.replaceChildren('One weapon has to stay available')
      for (const k of ['bonus', 'banned']) settings[k] = settings[k].filter(o => o !== key).concat(next === k ? key : [])
      changed()
      gunsHint.replaceChildren(make('b', { textContent: `${w.name}: ${STATES[next][0].toLowerCase()}` }), `, ${STATES[next][1]}`)
    })
    guns.append(b)
  }
  gunsAll.addEventListener('click', () => { settings.bonus = []; settings.banned = []; changed() })
  gunsOpen.setAttribute('aria-controls', 'gunsBox')
  gunsOpen.addEventListener('click', () => { gunsBox.hidden = !gunsBox.hidden; gunsOpen.setAttribute('aria-expanded', !gunsBox.hidden) })
  gunsOpen.setAttribute('aria-expanded', false)
  fields.guns = make('fieldset', {}, make('legend', { textContent: 'Allowed' }), gunsOpen)
  fields.guns.dataset.setting = gunsBox.dataset.setting = 'guns'
  fields.lottery.after(fields.guns, gunsBox)
  const b = make('button', { id: 'defaults', textContent: 'Reset these' })
  b.addEventListener('click', () => {
    for (const [k, v] of Object.entries(USUAL)) choose(k, v)
    settings.kinds = blend(1)
    settings.bonus = []
    settings.banned = []
    changed()
  })
  $('extra').append(b)
}
function blended() {
  const list = loot(inside()), sum = list.reduce((n, [, much]) => n + much, 0)
  for (const line of mixer.querySelectorAll('[data-kind]')) {
    const { kind } = line.dataset, much = list.find(([k]) => k === kind)?.[1] ?? 0
    for (const el of line.querySelectorAll('input')) el.checked = +el.value === settings.kinds[kind]
    line.querySelector('output').textContent = `${much ? Math.max(1, Math.round(much / sum * 100)) : 0}%`
  }
}
function sorted() {
  const n = settings.bonus.length, out = settings.banned.length
  for (const b of guns.children) {
    const state = stateOf(b.dataset.gun, settings)
    b.dataset.state = state
    b.setAttribute('aria-label', `${b.title}: ${STATES[state][0]}`)
  }
  gunsOpen.textContent = n || out ? [n && `${n} bonus`, out && `${out} banned`].filter(Boolean).join(', ') : 'All weapons'
  gunsHint.textContent = 'Tap for bonus (only in crates), again for banned'
  gunsAll.hidden = !n && !out
}
$('more').addEventListener('click', () => {
  $('extra').hidden = !$('extra').hidden
  $('more').setAttribute('aria-expanded', !$('extra').hidden)
})
function goals() {
  if (settings.teams === 2 && !settings.bots) return choose('bots', 1)
  fields.side.hidden = (room && !room.host ? asked : settings.teams) !== 1
  // Everybody of a team has its color.
  fields.look.hidden = (room && !room.host ? asked : settings.teams) > 0
  fields.friendly.hidden = !settings.teams
  document.body.classList.toggle('righty', settings.hand === 'right')
  document.body.style.setProperty('--big', settings.keys)
  const { view } = solo
  if (view.zoom !== settings.zoom || view.big !== settings.keys) { view.zoom = settings.zoom; view.big = settings.keys; view.resize() }
  // Forever refills by itself, and an own level has its size.
  fields.refill.hidden = !settings.crates || settings.mode === 'forever'
  fields.mix.hidden = !settings.crates
  mixer.hidden = !settings.crates || settings.mix !== 'own'
  if (!mixer.hidden) blended()
  sorted()
  arsenal()
  fields.grow.hidden = settings.mode === 'forever'
  fields.regrow.hidden = !fields.grow.hidden
  fields.size.hidden = settings.ground === 'mine'
  fields.goal.querySelectorAll('span').forEach((el, k) => { el.textContent = GOALS[settings.mode][k] + (settings.mode === 'zone' ? ' s' : '') })
  fields.goal.hidden = settings.mode === 'forever'
  // Those that do nothing right now don't count.
  const other = Object.keys(USUAL).filter(k => settings[k] !== USUAL[k] && !fields[k].hidden).length + (settings.bonus.length + settings.banned.length > 0)
  $('more').replaceChildren('More options', ...other ? [make('b', { textContent: `${other} changed` })] : [])
  $('defaults').hidden = !other
  levels.hidden = settings.ground !== 'mine'
  if (!levels.hidden) shelf()
}

for (const [key, w] of Object.entries(WEAPONS)) {
  const b = make('button', { title: w.name }, make('img', { src: icon(key), alt: '' }))
  b.dataset.weapon = key
  b.setAttribute('aria-label', w.name)
  b.addEventListener('click', () => {
    // Those that aren't available make room first.
    const list = settings.weapons = mine(), at = list.indexOf(key)
    if (at < 0) { list.push(key); if (list.length > SLOTS) list.shift() }
    else if (list.length > 1) list.splice(at, 1)
    save()
    arsenal(key)
    armed()
  })
  $('arsenal').append(b)
}
// The host's own come here, a guest's go to the host.
function armed() {
  if (me && !(room && !room.host)) me.next = settings.weapons.slice()
  said()
}
// What can be picked. For a guest the host decides.
const allowed = key => stateOf(key, room && !room.host ? hostArms : settings) === 'menu'
const mine = () => settings.weapons.filter(allowed)
function arsenal(key) {
  const list = mine(), most = Math.min(SLOTS, Object.keys(WEAPONS).filter(allowed).length)
  for (const b of $('arsenal').children) { b.disabled = !allowed(b.dataset.weapon); b.setAttribute('aria-pressed', list.includes(b.dataset.weapon)) }
  const n = list.length, lost = n < settings.weapons.length
  $('about').replaceChildren(...key ? [make('b', { textContent: WEAPONS[key].name }), ` ${WEAPONS[key].about}`] : [n < most ? `Pick ${most - n} more${lost ? ', or get random ones' : ''}` : 'Tap to swap weapons'])
}
$('random').addEventListener('click', () => { settings.weapons = shuffle(Object.keys(WEAPONS).filter(allowed)).slice(0, SLOTS); save(); arsenal(); armed() })

const tools = {
  help: b => { $('help').hidden = !$('help').hidden; b.setAttribute('aria-expanded', !$('help').hidden); if (!$('help').hidden) $('help').scrollIntoView({ block: 'nearest' }) },
  sound: () => { settings.sound = !settings.sound },
  map: () => { settings.map = !settings.map },
  full: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }) }
}
function apply() {
  sound.on = settings.sound
  $('map').classList.toggle('off', !settings.map)
  for (const b of document.querySelectorAll('[data-tool=sound],[data-tool=map]')) b.setAttribute('aria-pressed', settings[b.dataset.tool])
}
for (const b of document.querySelectorAll('[data-tool]')) {
  if (b.dataset.tool === 'full') b.hidden = !document.documentElement.requestFullscreen
  b.addEventListener('click', () => { tools[b.dataset.tool](b); save(); apply() })
}
$('start').addEventListener('click', start)
$('again').addEventListener('click', () => {
  if (!endless()) return start()
  game.finish()
  show('play')
})
$('split').addEventListener('click', () => openCouch(asking))
$('couchClose').addEventListener('click', closeCouch)
$('couchStart').addEventListener('click', start)
$('arms').addEventListener('click', () => split() ? openCouch() : rack($('kitSpot').hidden))
$('resume').addEventListener('click', pause)
$('pause').addEventListener('click', pause)
$('quit').addEventListener('click', () => {
  if (room && !room.host) return leave()
  demo()
  show('menu')
  lobby()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'play') show('pause')
  // A hidden page stands still, and so does its room.
  if (room?.host) room.tell({ t: 'away', yes: document.hidden })
})

// ---- levels

function sketch(level) {
  const c = make('canvas', { width: 80, height: 50 }), g = c.getContext('2d'), t = THEMES[level.theme], rock = t.rock.map(v => v * 125), of = v => `rgb(${v.map(Math.round).join()})`
  g.fillStyle = of(t.back)
  g.fillRect(0, 0, 80, 50)
  for (let y = 0; y < 50; y++) for (let x = 0; x < 80; x++) {
    const s = level.w / 80, v = level.cells[((y + .5) * s | 0) * level.w + ((x + .5) * s | 0)]
    if (v !== AIR) { g.fillStyle = of(v === ROCK ? rock : t.dirt); g.fillRect(x, y, 1, 1) }
  }
  return c
}
async function chosen() {
  const l = kept().find(l => l.id === settings.own) ?? kept()[0]
  try { return l ? { ...await decode(l.data), id: l.id, data: l.data } : null } catch { return null }
}
let shelves = 0
async function shelf() {
  const turn = ++shelves, list = kept(), tiles = []
  if (list.length && !list.some(l => l.id === settings.own)) settings.own = list[0].id
  let now = null
  for (const l of list) {
    let level = null
    try { level = await decode(l.data) } catch { continue }
    const b = make('button', {}, sketch(level)), on = l.id === settings.own
    b.setAttribute('aria-label', level.name)
    b.setAttribute('aria-pressed', on)
    b.addEventListener('click', () => { settings.own = l.id; save(); shelf() })
    if (on) now = { ...level, id: l.id, data: l.data }
    tiles.push(b)
  }
  if (turn !== shelves) return
  const add = make('button', { textContent: '+' })
  add.setAttribute('aria-label', 'New level')
  add.addEventListener('click', () => edit(null))
  $('levelList').replaceChildren(...tiles, add)
  const tool = (text, act) => { const b = make('button', { textContent: text }); b.addEventListener('click', () => act(b)); return b }
  let sure = false
  $('levelTools').replaceChildren(...now ? [make('span', { textContent: now.name }), tool('Edit', () => edit(now)),
    tool('Copy link', b => copy(`${location.href.split('#')[0]}#map=${now.data}`, b)),
    tool('Delete', b => { if (!sure) { sure = true; b.textContent = 'Sure?'; return } keep(kept().filter(l => l.id !== now.id)); shelf() })] : [make('span', { textContent: 'Draw a level of your own' })])
}

const editor = new Editor($('editor'), async (level, play) => {
  const list = kept(), id = editing ?? Math.random().toString(36).slice(2, 10), entry = { id, data: await encode(level) }, at = list.findIndex(l => l.id === id)
  if (at >= 0) list[at] = entry; else list.push(entry)
  $('editor').hidden = true
  mouse(false)
  if (!keep(list)) { note('No room for another level. Delete one first.'); $('editor').hidden = false; mouse(true); return }
  settings.own = id
  choose('ground', 'mine')
  if (play) start()
})
let editing = null
function edit(level) {
  if (!level && kept().length > 11) return note('Twelve levels are the most. Delete one first.')
  editing = level?.id ?? null
  $('editor').hidden = false
  // Drawing takes a pointer.
  mouse(true)
  editor.open(level)
}
function choose(key, value) {
  settings[key] = value
  save()
  fields[key].querySelectorAll('input').forEach((el, k) => { el.checked = CHOICES[key][1][k][0] === value })
  goals()
}

function note(text) { $('note').textContent = text; $('note').hidden = !text }

async function copy(text, b) {
  let ok = true
  try { await navigator.clipboard.writeText(text) } catch {
    const t = make('textarea', { value: text })
    document.body.append(t)
    t.select()
    try { ok = document.execCommand('copy') } catch { ok = false }
    t.remove()
  }
  const was = b.dataset.text ??= b.textContent
  b.textContent = ok ? 'Copied' : 'Not copied'
  setTimeout(() => { b.textContent = was }, 1500)
}

// ---- together

const seats = new Map()
// asked: the teams that a guest's host has set. hostArms: its bonus and banned weapons.
let asked = 0, hostArms = arms()
let room = null, away = false, silent = 0
const guests = () => room?.host ? [...room.links].filter(l => l.info) : []
const others = () => !!room && (!room.host || guests().length > 0) && !!me
const settle = (l, w) => { settled(l, w); w.far = () => feed(l, game); seats.set(l.token, w) }
const address = () => `${location.href.split('#')[0]}#${room.code}`

function host() {
  if (room) return
  room = new Room(null, {
    ready: () => together(),
    state: text => { $('roomState').textContent = text },
    join() { },
    leave(l) {
      if (!l.info) return
      if (l.worm && me) {
        game.leave(l.worm)
        l.worm.far = null
        news(`${l.info.name} left`)
        // A bot that made room comes back.
        const b = game.worms.find(w => w.bot && w.gone && (game.mode !== 'lives' || w.lives > 0))
        if (b && !game.over) { b.gone = b.out = false; game.spawn(b) }
      }
      lobby()
    },
    message(l, m) {
      if (m.t === 'i') { if (l.worm && game) take(l, m, game) } else if (m.t === 'me') meet(l, m)
    },
    ended: text => { room = null; game.log = null; together(text); lobby() }
  })
  seated()
  together()
}

// What a guest says about itself is only a wish.
function meet(l, m) {
  const first = !l.info, weapons = [...new Set(Array.isArray(m.weapons) ? m.weapons : [])].filter(k => typeof k === 'string' && Object.hasOwn(WEAPONS, k)).slice(0, SLOTS)
  l.info = { name: String(m.name ?? '').trim().slice(0, 12) || 'Worm', look: Number.isInteger(m.look) && LOOKS[m.look] ? m.look : 1, weapons: weapons.length ? weapons : STARTERS, side: TEAMS[m.side] ? m.side : 0 }
  lobby()
  if (l.worm) l.worm.next = l.info.weapons
  if (!first || !me || game.over) return
  // In the middle of a round.
  if (me.name === 'You') { me.name = settings.name; roster() }
  const { info } = l, old = seats.get(l.token)
  game.log ??= []
  if (old && game.worms.includes(old)) { Object.assign(old, { gone: false, out: game.mode === 'lives' && old.lives <= 0 }); settle(l, old) }
  else {
    // Eight at most, so a bot makes room.
    const here = game.worms.filter(w => !w.gone), extra = here.length >= LOOKS.length && here.find(w => w.bot)
    if (extra) game.leave(extra)
    const used = new Set(game.worms.filter(w => !w.gone).map(w => w.look)), look = !used.has(info.look) ? info.look : Math.max(0, LOOKS.findIndex((_, k) => !used.has(k)))
    settle(l, game.add(person(info.name, look, info.weapons, info.side)))
    joined(game, l.worm)
  }
  if (!l.worm.out) game.spawn(l.worm)
  changes(game, guests().filter(o => o !== l && o.worm))
  l.send(welcome(game, game.worms.indexOf(l.worm)))
  news(`${info.name} joined`)
}

// The round in a few words, for those who can't change it.
function terms() {
  const name = key => CHOICES[key][1].find(([v]) => v === settings[key])[1].toLowerCase(), list = [CHOICES.mode[1].find(([v]) => v === settings.mode)[1]]
  if (settings.mode !== 'forever') list[0] += ` ${GOALS[settings.mode][settings.goal]}`
  if (settings.teams) list.push(settings.teams === 2 ? 'against bots' : 'two teams')
  if (settings.size !== 'normal' && settings.ground !== 'mine') list.push(`${name('size')} map`)
  if (settings.crates !== 1) list.push(settings.crates ? `${name('crates')}${settings.crates > 2 ? ' of' : ''} crates` : 'no crates')
  for (const key of Object.keys(USUAL)) if (settings[key] !== USUAL[key] && !PERSONAL.includes(key) && !fields[key].hidden) list.push(`${CHOICES[key][0].toLowerCase()} ${name(key)}`)
  if (settings.bonus.length) list.push(`${settings.bonus.length} only in crates`)
  if (settings.banned.length) list.push(`${settings.banned.length} banned`)
  return list.join(', ')
}

// Who is here, for everybody's menu.
function lobby() {
  if (room?.host) seated()
  const seat = seating(), team = side => settings.teams === 2 ? 1 : settings.teams ? side || -1 : 0, list = [...here().map(p => [p.name, p.look, team(p.side)]), ...guests().map(l => [l.info.name, seat(l.info.look), team(l.info.side)])]
  if (room?.host) room.tell({ t: 'lobby', list, teams: settings.teams, arms: arms(settings), playing: !!me, text: terms() })
  party(room?.host && list.length > 1 ? list : null, 'You start the round.')
}
function party(list, text) {
  $('party').hidden = !list && !text || !room
  $('partyState').textContent = text ?? ''
  $('partyList').replaceChildren(...(list ?? []).slice(0, 8).map(([name, look, team]) => {
    const li = make('li', { textContent: String(name).slice(0, 12) })
    li.style.setProperty('--c', team === -1 ? '#8a8178' : (TEAMS[team] ?? LOOKS[look])?.color ?? '#fff')
    return li
  }))
  $('leaveRoom').textContent = room?.host ? 'Close room' : 'Leave'
  document.body.classList.toggle('guest', !!room && !room.host)
}

let speak = 0
function said() {
  // Settings changed: the others see it a moment later.
  clearTimeout(speak)
  if (room) speak = setTimeout(() => { if (!room) return; if (room.host) lobby(); else introduce() }, 250)
}
const introduce = () => room.tell({ t: 'me', name: settings.name, look: settings.look, weapons: settings.weapons, side: settings.side })

function join(code) {
  room?.close()
  // A guest has the screen alone.
  couch.clear()
  couch.hide()
  seated()
  if (me) { demo(); show('menu') }
  $('together').hidden = true
  note('')
  // So that a reload comes back here.
  history.replaceState(history.state, '', '#' + code)
  room = new Room(code, {
    state: text => { if (me) news(text); party(null, text) },
    join() { silent = performance.now(); away = false; introduce() },
    leave() { if (me) news('Connection lost') },
    message(l, m) {
      silent = performance.now()
      if (m.t === 'no') return room.end(String(m.why).slice(0, 120))
      if (m.t === 'away') { away = m.yes === true; return }
      try {
        if (m.t === 'lobby') {
          const theirs = arms(m.arms)
          if (asked !== m.teams || String([theirs.bonus, '/', theirs.banned]) !== String([hostArms.bonus, '/', hostArms.banned])) { asked = m.teams; hostArms = theirs; goals() }
          party(m.list, m.playing ? 'Joining…' : `The host starts the round. ${String(m.text).slice(0, 200)}`)
          if (!m.playing && me) { demo(); show('menu') }
        } else if (m.t === 'start') { game = new Mirror(m); enter([game.me]) } else if ((m.t === 's' || m.t === 'o') && me) game.apply(m)
      } catch { room.end('Something went wrong with the round. Join again.') }
    },
    ended: text => leave(text)
  })
  goals()
  party(null, 'Connecting…')
}

function leave(text = '') {
  const guest = room && !room.host
  room?.close()
  room = null
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search)
  if (guest || !me) { demo(); show('menu') }
  party(null)
  asked = 0
  hostArms = arms()
  goals()
  note(text)
}

// After each step of the round.
let hush = 0
function after() {
  if (room.host) {
    const links = guests().filter(l => l.worm)
    if (links.length && game.tick % EVERY === 0) changes(game, links)
    else if (!links.length && game.log) game.log = null
    return
  }
  if (game.seq % 2 === 0) { const text = JSON.stringify(game.pack()); for (const l of room.links) l.quick(text) }
  if ((away || performance.now() - silent > 3000) && ++hush % 120 === 1) news(away ? 'The host is away for a moment' : 'Waiting for the host…')
}

// The panel with the invite.
let drawn = ''
function together(text) {
  const up = !!room?.up
  $('copy').disabled = $('share').disabled = !up
  $('share').hidden = !navigator.share
  $('code').textContent = up ? room.code : '·····'
  $('name').value = settings.name
  $('roomState').textContent = text ?? (up ? 'Scan the code, or send the link. Friends can join at any time.' : 'Opening a room…')
  const link = up ? address() : ''
  if (link === drawn) return
  drawn = link
  const rows = link && qr(link)
  $('qr').replaceChildren()
  if (!rows) return
  const { size, d } = qrPath(rows), path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  $('qr').setAttribute('viewBox', `0 0 ${size} ${size}`)
  path.setAttribute('d', d)
  $('qr').append(path)
}
for (const id of ['friends', 'invite']) $(id).addEventListener('click', () => { note(''); host(); together(); $('together').hidden = false })
$('closeTogether').addEventListener('click', () => { $('together').hidden = true })
$('leaveRoom').addEventListener('click', () => leave())
$('copy').addEventListener('click', () => copy(address(), $('copy')))
$('share').addEventListener('click', () => navigator.share({ title: '2D Mato', text: 'Join my round of 2D Mato', url: address() }).catch(() => { }))
$('name').addEventListener('input', () => { settings.name = $('name').value.trim().slice(0, 12) || 'Worm'; save(); said() })
$('joinForm').addEventListener('submit', e => {
  e.preventDefault()
  const code = tidy($('joinCode').value)
  if (!valid(code)) { $('roomState').textContent = 'A code has five letters or digits.'; return }
  join(code)
})

// A link can bring one to a room, or bring a level.
async function arrive() {
  const hash = location.hash.slice(1)
  if (!hash) return
  if (hash.startsWith('map=')) {
    history.replaceState(history.state, '', location.pathname + location.search)
    try {
      const level = await decode(hash.slice(4)), list = kept(), data = hash.slice(4), old = list.find(l => l.data === data)
      const id = old?.id ?? Math.random().toString(36).slice(2, 10)
      if (!old && !keep([...list, { id, data }])) return note('No room for the level. Delete one and open the link again.')
      settings.own = id
      choose('ground', 'mine')
      note(`Got the level ${level.name}`)
    } catch { note('That level link is broken.') }
  } else if (valid(tidy(hash))) join(tidy(hash))
}
addEventListener('hashchange', arrive)
addEventListener('pagehide', () => room?.close())

goals()
arsenal()
apply()
demo()
seated()
if (tv) box.asks()
$('setupOpen').hidden = phone
$('setupOpen').addEventListener('click', () => { box.skipped = false; box.show() })
arrive()
requestAnimationFrame(frame)
