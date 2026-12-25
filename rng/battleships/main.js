import * as R from './rules.js'
import * as Bots from './bots.js'
import { Net, randomKey, VERSION } from './net.js'
import { View } from './view.js'

// --- Who this phone is, over reloads. A second tab is someone else.
const read = (area, k) => { try { return JSON.parse(area.getItem(k)) } catch { return null } }
const write = (area, k, v) => { try { area.setItem(k, JSON.stringify(v)) } catch { /* private browsing */ } }
const ME = 'ships-me', ROOM = 'ships-room', LOOK = 'ships-look'
let self = read(sessionStorage, ME)
if (!self?.id) {
  const last = read(localStorage, ME)
  self = last?.id && Date.now() - last.at > 5000 ? last : { id: randomKey(16), token: randomKey(16) }
}
const beat = at => write(localStorage, ME, { ...self, at })
write(sessionStorage, ME, self)
beat(Date.now())
setInterval(() => beat(Date.now()), 2000)
addEventListener('pagehide', () => beat(0))
const me = self.id

const invited = /^#([a-z0-9]{10})$/.exec(location.hash)?.[1]
const saved = [read(sessionStorage, ROOM), read(localStorage, ROOM)].find(r => r?.v === VERSION && r.me === me && r.key === invited && r.S?.players)

let S = saved?.S ?? null, picks = {}, endsAt = 0, total = 0, patience = 0, net
// The picture and colour from last time.
const look = { pic: '', ...read(localStorage, LOOK) }
if (!R.COLORS[look.face]) look.face = Math.floor(Math.random() * R.COLORS.length)
const keep = () => write(localStorage, LOOK, look)
const now = () => performance.now()
const host = () => net.isHost
const quick = { news: 2400, sail: 300, fire: 1500 }

const view = new View({
  me,
  pick: m => act({ t: 'pick', ...m }),
  place: m => act({ t: 'place', ...m }),
  face: face => { look.face = face; keep(); act({ t: 'face', face }) },
  draw: pic => { look.pic = pic; keep(); act({ t: 'draw', pic }) },
  option: key => { if (host()) { R.nextOption(S, key); share() } },
  bot: id => {
    if (!host() || S.phase !== 'lobby') return
    if (id) S.players = S.players.filter(p => p.id !== id || !p.bot)
    else if (S.players.length < R.MAX_PLAYERS) Object.assign(R.join(S, 'bot-' + randomKey(), Math.floor(Math.random() * R.COLORS.length)), { bot: true, pic: Bots.portrait() })
    share()
  },
  count: len => { if (host()) { R.nextCount(S, len); share() } },
  start: () => { if (host() && ['lobby', 'end'].includes(S.phase) && R.start(S)) enter('place') },
  lobby: () => { if (host() && S.phase === 'end') toLobby() },
  stop: () => { if (host()) enter('end') },
  share: async () => {
    const url = address()
    try {
      if (navigator.share) return await navigator.share({ title: '🚢', url })
      await navigator.clipboard.writeText(url)
      view.copied()
    } catch { /* closed again */ }
  }
})
const address = () => location.origin + location.pathname + '#' + net.key

function save() { const r = { v: VERSION, me, key: net.key, gen: net.gen, host: net.isHost, S }; write(sessionStorage, ROOM, r); write(localStorage, ROOM, r) }
function show(left) { view.hosting = host(); view.set(structuredClone(S), left, total) } // a copy: it compares with the last one
function act(m) { host() ? handle(me, m) : net.send(m) }

// --- The host runs the game
function share() {
  const left = Math.max(0, endsAt - now())
  net.all({ t: 'state', S, left, total })
  save()
  show(left)
}
function enter(phase, ms) {
  S.phase = phase
  picks = {}
  for (const p of S.players) {
    p.ready = !!p.bot && p.alive && ['place', 'move', 'aim'].includes(phase)
    if (!p.ready || phase === 'place') continue
    const a = Bots[phase](S, p)
    if (R.valid(S, p.id, { ...a, game: S.game, round: S.round, phase })) picks[p.id] = a
  }
  total = ms ?? (phase === 'place' ? R.placeTime(S) : ['move', 'aim'].includes(phase) ? S.cfg.t * 1000 : 0)
  endsAt = now() + total
  share()
}
function toLobby() {
  S.players = S.players.filter(p => p.on)
  enter('lobby')
}
function next() {
  if (S.phase === 'place') enter('move')
  else if (S.phase === 'move') { R.move(S, picks); if (R.alive(S).some(p => S.moves.some(m => m.id === p.id && m.from !== m.want))) enter('sail', R.SAIL); else enter('aim') }
  else if (S.phase === 'sail') enter('aim')
  else if (S.phase === 'aim') { R.fire(S, picks); enter('fire', R.fireTime(S)) }
  else if (S.phase === 'fire') { if (R.news(S)) enter('news', quick.news); else go() }
  else if (S.phase === 'news') go()
}
const go = () => enter(R.over(S) ? 'end' : 'move')

function handle(id, m) {
  const p = R.player(S, id)
  if (m.t === 'join' && !p && R.join(S, id, m.face)) { R.draw(S, id, m.pic); share() }
  if (m.t === 'draw' && R.draw(S, id, m.pic)) share()
  if (m.t === 'face' && R.paint(S, id, m.face)) share()
  if (m.t === 'place' && p) {
    const was = p.ready
    // Moving a ship around is no news to the others.
    if (R.place(S, id, m)) was === p.ready ? save() : share()
  }
  if (m.t === 'pick' && p && R.valid(S, id, m)) {
    picks[id] = { zone: m.zone, cells: m.cells, power: m.power }
    const was = p.ready
    p.ready = true
    if (!was) share()
  }
}
setInterval(() => {
  if (!net || !host() || !S) return
  if (S.phase === 'lobby') {
    const gone = S.players.filter(p => !p.on && now() - (away.get(p.id) ?? 0) > 5000)
    if (gone.length) { S.players = S.players.filter(p => !gone.includes(p)); share() }
    return
  }
  if (S.phase === 'end') return
  if (['place', 'move', 'aim'].includes(S.phase)) {
    // Wait for everyone who is here; after a restart, for those on their way.
    const list = R.alive(S).filter(p => p.on || now() < patience)
    if (list.length && list.every(p => p.ready)) endsAt = Math.min(endsAt, now() + 400)
  }
  if (now() >= endsAt) next()
}, 100)
const away = new Map()

// This phone holds the room now: a new one, its own after a reload, or one
// whose host is gone.
function lead(over) {
  if (!S) { S = R.lobby(me); R.join(S, me, look.face); R.draw(S, me, look.pic) }
  else if (over) {
    S.host = me
    for (const p of S.players) { p.on = p.id === me || !!p.bot; away.set(p.id, now()) }
    patience = now() + 8000
    enter(S.phase, quick[S.phase])
  }
  history.replaceState(null, '', '#' + net.key)
  view.invite(address())
}

const awake = () => { if (document.visibilityState !== 'hidden') navigator.wakeLock?.request('screen').catch(() => {}) }
awake()
document.addEventListener('visibilitychange', awake)
document.addEventListener('pointerdown', awake, { once: true })
addEventListener('hashchange', () => { if (location.hash.slice(1) !== net.key) location.reload() })

const status = () => {
  view.hosting = host()
  view.net(net.status, net.member, () => { if (net.status === 'missing') history.replaceState(null, '', location.pathname + location.search); location.reload() })
}
const on = {
  change: () => { status(); if (S) view.render() },
  host: over => { lead(over); status() },
  guest: () => { S = null; status() },
  missing: () => S.players.some(p => !p.on),
  rank: () => S && R.player(S, me) ? S.players.filter(p => p.on && !p.bot && p.id !== S.host).findIndex(p => p.id === me) : -1,
  joined: (id, m) => { R.join(S, id, Number.isInteger(m.face) ? m.face : 0); R.draw(S, id, m.pic); share() },
  left: id => { const p = R.player(S, id); if (p) { p.on = false; away.set(id, now()); share() } },
  message: handle,
  state: m => {
    if (m.t !== 'state' || !m.S) return
    S = m.S; total = m.total
    save()
    show(m.left)
    view.invite(address())
    // The host may have restarted, or the choice got lost on the way.
    const p = R.player(S, me), a = view.mine, d = S.phase === 'place' && view.draft
    // The room was full when this phone came. Maybe there is a seat by now.
    if (!p && S.phase === 'lobby') net.send({ t: 'join', ...look })
    if (d && p && (p.ready !== d.done || JSON.stringify(p.ships) !== JSON.stringify(d.ships))) net.send({ t: 'place', ...d })
    if (a && p && !p.ready && R.valid(S, me, a)) net.send({ t: 'pick', ...a })
  }
}
const hosting = !invited || !!saved?.host
net = new Net(on, { key: invited ?? randomKey(), gen: saved?.gen, id: me, token: self.token, host: hosting, resumed: !!saved })
net.hello = look
if (hosting) { lead(!!saved); share() }
status()
