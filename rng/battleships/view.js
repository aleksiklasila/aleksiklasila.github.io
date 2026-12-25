// Draws the state the host sent. Fog is laid here: a phone shows its own zone,
// the ones next to it (diagonally too, if the host allows diagonals), and what a hit gave away.
import { AIM, COLORS, FLIGHT, SAIL, MAX_PLAYERS, SHIPS, fits, fleet, inLine, line,  player, ranking, canStart, reach, script, sees, shipCells, targets, turn, valid } from './rules.js'
import { Pad, url } from './draw.js'
import { qr, qrPath } from './qr.js'

const $ = id => document.getElementById(id)
const el = (cls, text) => { const e = document.createElement('div'); e.className = cls; if (text !== undefined) e.textContent = text; return e }
const color = p => COLORS[p.face], text = (e, s) => { if (e.textContent !== s || e.pic) { e.textContent = s; e.pic = '' } }
const POWER = { torpedo: '🚀', bomb: '💣', rain: '🌧️' }
// The player's own picture, or a pencil while it is being drawn.
const paint = (e, p) => {
  if (!p.pic) return text(e, '✏️')
  if (e.pic === p.pic) return
  const i = new Image()
  i.src = url(p.pic); i.alt = ''; i.draggable = false
  e.replaceChildren(i)
  e.pic = p.pic
}
const show = (id, on) => { $(id).hidden = !on }

// Icon, name, how a value reads, what it does, and what its values mean.
const OPTION_ICONS = {
  n: ['🌊', 'Sea', v => `${v}×${v}`, 'How many zones the sea has.'],
  m: ['⚓', 'Zone', v => `${v}×${v}`, 'How many cells each zone has. 10×10 is the board game. Smaller is quicker.'],
  t: ['⏱️', 'Time', v => v, 'Seconds for each move and each attack.'],
  rounds: ['🔁', 'Rounds', v => v || '∞', 'The game ends after this many rounds. ∞: when one fleet is left.'],
  gift: ['🎁', 'Reward', v => ['✕', '🎲', '🚀', '💣', '🌧️'][v], 'What a good attack earns, to use once.', ['No reward', 'Any of these', 'Whole line, misses don’t stop it', '3×3 cells', 'Your line and 4 random cells']],
  when: ['🏅', 'Earned by', v => ['💥', '🚢', '☠️'][v], 'What you must do for a reward.', ['Hit something', 'Sink a ship', 'Sink a whole fleet']],
  diagonal: ['🧭', 'Directions', v => v ? '✳' : '✚', 'Where fleets can move and shoot.', ['Move to the next zone, shoot along row and column', 'Diagonal too, and shoot at any zone']],
  sight: ['👁️', 'Map', v => ['🌫️', '👥', '💥'][v], 'What everyone sees.', ['Only fleets next to you, and who shoots', 'All fleets', 'All fleets and their hits']]
}
const info = (key, at) => {
  const [icon, name, read, what, values] = OPTION_ICONS[key]
  return { icon, name, what, rows: (values ?? []).map((t, i) => [read(i), t, i === at]) }
}

export class View {
  constructor({ me, pick, place, option, count, bot, face, draw, start, lobby, stop, share }) {
    Object.assign(this, { me, pick, place })
    this.S = null
    this.deadline = this.total = 0
    this.chips = new Map(); this.fleets = new Map(); this.zones = []
    this.pending = new Set()  // shots still in the air
    this.seen = new Map()     // player -> where last seen, and when
    this.timers = []
    this.mine = null          // this phone's choice in this phase
    for (const [key, [icon, label]] of Object.entries(OPTION_ICONS)) {
      const b = document.createElement('button')
      b.append(Object.assign(document.createElement('span'), { textContent: icon }), document.createElement('b'))
      b.setAttribute('aria-label', label); b.title = label; b.dataset.key = key
      b.onclick = () => option(key)
      this.hold(b, () => info(key, this.S.cfg[key]))
      $('options').append(b)
    }
    for (const len of SHIPS) {
      const b = document.createElement('button'), boat = el('hull')
      for (let i = 0; i < len; i++) boat.append(document.createElement('i'))
      b.append(boat, document.createElement('b'))
      b.title = 'Ships of ' + len; b.setAttribute('aria-label', b.title); b.dataset.len = len
      b.onclick = () => count(len)
      this.hold(b, () => ({ icon: '🚢', name: `Ships of ${len}`, what: `How many ships of ${len} cells each player has.`, rows: [] }))
      $('options').append(b)
    }
    this.board = new Pad($('paper'), pic => { draw(pic); $('drawn').disabled = !pic })
    for (const b of document.querySelectorAll('[data-pen]')) b.onclick = () => { this.board.pen = +b.dataset.pen; this.pens() }
    $('hues').append(...COLORS.map((c, i) => {
      const b = document.createElement('button')
      b.style.background = c; b.setAttribute('aria-label', 'Colour ' + (i + 1)); b.onclick = () => face(i)
      return b
    }))
    $('wipe').onclick = () => this.board.clear()
    $('drawn').onclick = () => this.pad(false)
    this.more = Object.assign(document.createElement('button'), { className: 'chip none', textContent: '🤖' })
    this.more.setAttribute('aria-label', 'Add a bot')
    this.onBot = bot
    this.more.onclick = () => bot()
    $('start').onclick = $('replay').onclick = start
    $('setup').onclick = lobby
    $('qr').onclick = share
    $('ready').onclick = () => this.arrange(this.draft.ships, !this.draft.done)
    $('mix').onclick = () => this.arrange(fleet(this.S.cfg))
    $('yard').onpointerdown = e => this.grab(e)
    $('back').onclick = () => this.unzoom()
    $('round').onclick = () => {
      if (!this.hosting) return
      const sure = $('round').classList.toggle('sure')
      clearTimeout(this.sureTimer)
      if (sure) this.sureTimer = setTimeout(() => { $('round').classList.remove('sure'); this.render() }, 2500)
      else stop()
      this.render()
    }
    setInterval(() => this.tick(), 200)
    addEventListener('resize', () => this.size())
  }
  // Held for a moment, a button tells what it is for, and does nothing else.
  hold(b, tell) {
    let timer
    const stop = () => clearTimeout(timer)
    b.addEventListener('pointerdown', () => { b.told = false; stop(); timer = setTimeout(() => { b.told = true; navigator.vibrate?.(15); this.tell(tell()) }, 450) })
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, stop)
    b.addEventListener('contextmenu', e => e.preventDefault())
    b.addEventListener('click', e => { if (b.told) { b.told = false; e.stopImmediatePropagation(); e.preventDefault() } }, true)
  }
  tell({ icon, name, what, rows }) {
    const box = $('info'), card = el('card'), list = el('values')
    for (const [sign, text, on] of rows) { const e = el(on ? 'on' : ''); e.append(el('', sign), el('', text)); list.append(e) }
    card.append(el('head', `${icon} ${name}`), el('', what), ...rows.length ? [list] : [])
    box.replaceChildren(card)
    box.hidden = false
    // The finger that opened it is still down.
    box.onpointerdown = () => { box.hidden = true }
  }
  invite(url) {
    if (this.url === url) return
    this.url = url
    const { size, d } = qrPath(qr(url)), svg = $('qr').querySelector('svg')
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`)
    svg.firstChild.setAttribute('d', d)
  }
  size() { const z = $('sea').clientWidth / (this.S?.cfg.n ?? 3); $('sea').style.setProperty('--z', z + 'px') }

  // --- State
  set(S, left, total) {
    const old = this.S, key = s => [s.game, s.round, s.phase].join()
    const fresh = !old || key(old) !== key(S)
    if (!old || old.game !== S.game) this.seen.clear()
    this.S = S
    this.deadline = performance.now() + left
    this.total = total
    if (fresh) {
      this.timers.forEach(clearTimeout); this.timers = []
      this.pending.clear()
      this.mine = null
      this.power = null
      this.draft = null
      this.held = false
      this.undraw()
      $('yard').onpointermove = $('yard').onpointerup = $('yard').onpointercancel = null
      this.unzoom(true)
      $('fx').replaceChildren()
      this.shown = !!old && old.game === S.game
    }
    if (S.phase === 'fire' && fresh && this.shown) S.shots.forEach((_, i) => this.pending.add(i))
    this.render()
    if (fresh && this.shown) this.play()
  }
  get self() { return player(this.S, this.me) }
  get all() { return !this.self?.alive || this.S.phase === 'end' }
  lit(zone) { return this.all || zone === this.self.zone || sees(zone, this.self.zone, this.S.cfg) }

  // --- Everything on screen follows from the state
  render() {
    const S = this.S
    if (!S) return
    const playing = !['lobby', 'end'].includes(S.phase)
    show('lobby', S.phase === 'lobby'); show('game', playing); show('end', S.phase === 'end')
    this.renderChips()
    if (S.phase === 'lobby') this.renderLobby()
    // Nobody plays without a picture of their own.
    if (this.self && !playing) {
      $('pad').style.setProperty('--c', color(this.self))
      ;[...$('hues').children].forEach((b, i) => {
        const owner = S.players.find(p => p.face === i)
        b.disabled = !!owner; b.className = !owner ? '' : owner === this.self ? 'on' : 'taken'
      })
    }
    if (playing) this.pad(false); else if (this.self && !this.self.pic) this.pad(true)
    if (playing) this.renderGame()
    if (S.phase === 'end') this.renderEnd()
  }
  renderChips() {
    const S = this.S, box = $('chips'), lobby = S.phase === 'lobby'
    show('chips', S.phase !== 'end')
    const places = ranking(S)
    for (const [id, c] of this.chips) if (!player(S, id)) { c.remove(); this.chips.delete(id) }
    for (const p of S.players) {
      let c = this.chips.get(p.id)
      if (!c) {
        c = document.createElement('button')
        c.append(document.createElement('em'), document.createElement('b'))
        c.onclick = () => { if (this.S.phase !== 'lobby') return; if (p.id === this.me) this.pad(true); else if (p.bot && this.hosting) this.onBot(p.id) }
        this.chips.set(p.id, c)
        box.append(c)
      }
      const [em, b] = c.children
      c.className = 'chip' + (p.id === this.me ? ' me' : '') + (p.on ? '' : ' off') + (lobby || p.alive ? '' : ' out')
      c.style.setProperty('--c', color(p))
      p.on ? paint(em, p) : text(em, '📶')
      const pen = c.querySelector('u')
      const badge = !lobby ? '' : p.id === this.me ? '✏️' : p.bot && this.hosting ? '✕' : ''
      if (badge && !pen) c.append(Object.assign(document.createElement('u'), { textContent: badge }))
      if (!badge) pen?.remove()
      b.hidden = lobby
      // What this player has earned; for the dead, the place they made.
      const out = !p.alive && p.zone >= 0
      text(b, out ? '#' + places.find(r => r.p === p).place : p.powers.map(k => POWER[k]).join(''))
      b.className = out ? 'place' : ''
      const done = p.ready && ['place', 'move', 'aim'].includes(S.phase), tick = c.querySelector('i')
      if (done && !tick) c.append(Object.assign(document.createElement('i'), { textContent: '✓' }))
      if (!done) tick?.remove()
    }
    const more = lobby && this.hosting && S.players.length < MAX_PLAYERS
    if (more) box.append(this.more)
    else this.more.remove()
  }
  plus(chip, what) {
    const e = el('plus', what)
    chip.append(e)
    e.animate([{ transform: 'translate(-50%,0) scale(.4)' }, { transform: 'translate(-50%,4px) scale(1.2)', offset: .2 }, { transform: 'translate(-50%,4px)', offset: .8 }, { transform: 'translate(-50%,-6px)', opacity: 0 }], 1500).onfinish = () => e.remove()
  }
  // --- One's own picture
  pad(on) {
    if ($('pad').hidden === !on) return
    show('pad', on)
    if (!on) return
    $('drawn').disabled = !this.self?.pic
    this.board.load(this.self?.pic)
    this.board.pen = 1
    this.pens()
  }
  pens() { for (const b of document.querySelectorAll('[data-pen]')) b.classList.toggle('on', +b.dataset.pen === this.board.pen) }
  renderLobby() {
    const S = this.S
    for (const b of $('options').querySelectorAll('[data-len]')) { text(b.lastChild, '×' + S.cfg.ships[b.dataset.len]); b.classList.toggle('none', !S.cfg.ships[b.dataset.len]) }
    for (const b of $('options').querySelectorAll('[data-key]')) text(b.lastChild, String(OPTION_ICONS[b.dataset.key][2](S.cfg[b.dataset.key])))
    $('options').classList.toggle('fixed', !this.hosting)
    $('start').disabled = !this.hosting || !canStart(S)
    $('start').classList.toggle('wait', !this.hosting)
    text($('start'), this.hosting ? '▶' : '⏳')
  }
  renderGame() {
    const S = this.S, { n, m } = S.cfg, me = this.self, choosing = me?.alive && ['move', 'aim'].includes(S.phase)
    const shape = n + ',' + m
    if (this.shape !== shape) {
      this.shape = shape
      $('sea').style.setProperty('--n', n); $('sea').style.setProperty('--m', m)
      this.zones = Array.from({ length: n * n }, (_, i) => {
        const z = document.createElement('button')
        z.className = 'zone'; z.style.transform = `translate(${i % n * 100}%,${Math.floor(i / n) * 100}%)`
        z.append(document.createElement('u'))
        z.onclick = () => this.tap(i)
        return z
      })
      $('zones').replaceChildren(...this.zones)
      this.fleets.forEach(f => f.remove()); this.fleets.clear()
    }
    this.size()
    this.renderYard()
    this.renderTools()

    for (const [id, f] of this.fleets) if (!player(S, id)) { f.remove(); this.fleets.delete(id) }
    const ghosts = new Map()
    for (const p of S.players) {
      const dying = S.phase === 'news' && S.news.dead.some(d => d.id === p.id)
      const visible = p.zone >= 0 && (dying || p.alive && this.lit(p.zone))
      if (visible) this.seen.set(p.id, { zone: p.zone, round: S.round })
      this.drawFleet(p, visible, dying)
      const last = this.seen.get(p.id)
      if (!visible && p.alive && last && S.round - last.round < 2 && !this.lit(last.zone)) ghosts.set(last.zone, p)
    }
    this.zones.forEach((z, i) => {
      const can = !!choosing && (S.phase === 'move' ? valid(S, me.id, { game: S.game, round: S.round, phase: 'move', zone: i }) : i !== me.zone && inLine(me.zone, i, S.cfg))
      z.className = 'zone' + (this.lit(i) ? ' lit' : '') + (can ? ' can' : '') + (this.mine?.zone === i ? ' mine' : '')
      // One's own fleet can be looked at while aiming.
      z.disabled = !can && !(choosing && S.phase === 'aim' && i === me.zone)
      for (const p of S.players) if (p.alive && p.zone === i) this.fleets.get(p.id).classList.toggle('can', can)
      if (me) z.style.setProperty('--me', color(me))
      const goal = S.phase === 'move' && this.mine?.zone === i && i !== me.zone, ghost = goal ? me : ghosts.get(i)
      let s = z.firstChild.querySelector('s')
      if (!ghost) s?.remove()
      else {
        if (!s) { s = document.createElement('s'); z.firstChild.append(s) }
        s.className = goal ? 'goal' : ''
        s.style.setProperty('--c', color(ghost))
        paint(s, ghost)
      }
    })

    $('fx').querySelectorAll('.mark.aim, .plan').forEach(e => e.remove())
    if (this.mine && this.mine.zone !== me.zone) this.beam($('fx'), me.zone, this.mine.zone, color(me), 'plan')
    if (S.phase === 'aim') for (const cell of this.mine ? targets(this.mine, m) : []) {
      const e = el('mark aim'), [x, y] = this.spot(this.mine.zone, cell)
      e.style.cssText = `--c:${color(me)};left:${x}px;top:${y}px`
      $('fx').append(e)
    }
    const waiting = S.phase === 'place' ? !me?.alive || this.draft.done : !choosing || this.mine
    text($('icon'), S.phase === 'place' ? '⚓' : ['move', 'sail'].includes(S.phase) ? '⛵' : S.phase === 'aim' ? '🎯' : S.phase === 'fire' ? '💥' : '🔁')
    $('icon').className = waiting ? '' : 'go'
    $('time').className = waiting ? 'done' : ''
    text($('round'), $('round').classList.contains('sure') ? '🏁' : S.cfg.rounds ? `${Math.min(S.round, S.cfg.rounds)}/${S.cfg.rounds}` : String(S.round))
    this.tick()
  }
  drawFleet(p, visible, dying) {
    const S = this.S, { n, m } = S.cfg
    let f = this.fleets.get(p.id)
    if (!f) {
      f = el('fleet gone'); f.append(el('in')); f.firstChild.append(el('face'), el('grid'))
      this.fleets.set(p.id, f); $('fleets').append(f)
    }
    // Coming out of the fog it appears; going in, it fades where it was.
    if (visible) {
      f.classList.toggle('jump', f.classList.contains('gone'))
      f.style.transform = `translate(${p.zone % n * 100}%,${Math.floor(p.zone / n) * 100}%)`
    }
    // Unless the host allows more, the map only tells who is there.
    const all = S.cfg.sight > 1, open = all && (p.id === this.me || this.all || dying)
    f.classList.toggle('gone', !visible); f.classList.toggle('open', open); f.classList.toggle('dead', !!dying)
    f.style.setProperty('--c', color(p))
    dying ? text(f.querySelector('.face'), '☠️') : paint(f.querySelector('.face'), p)
    if (!visible) return
    const [hits, misses] = all ? this.known(p) : [[], []], key = JSON.stringify([open && p.ships, hits, misses, m])
    if (f.key === key) return
    const had = f.marks ?? new Set(), marks = new Set([...hits, ...misses]), grid = f.querySelector('.grid')
    f.key = key; f.marks = marks
    grid.replaceChildren()
    const put = (cls, c, w = 1, h = 1) => {
      const e = el(cls)
      e.style.gridArea = `${Math.floor(c / m) + 1}/${c % m + 1}/span ${h}/span ${w}`
      grid.append(e)
    }
    if (open) for (const s of p.ships) put('ship', s.at, s.down ? 1 : s.len, s.down ? s.len : 1)
    for (const c of hits) put('hit' + (had.has(c) ? '' : ' fresh'), c)
    for (const c of misses) put('miss' + (had.has(c) ? '' : ' fresh'), c)
  }
  // What has been found out about a fleet, without the shots still in the air.
  known(p) {
    const { shots } = this.S, air = new Set([...this.pending].map(i => shots[i]).filter(s => s.zone === p.zone && s.fresh).map(s => s.cell))
    shots.forEach((s, i) => { if (s.zone === p.zone && !this.pending.has(i)) air.delete(s.cell) })
    return [p.hits.filter(c => !air.has(c)), p.misses.filter(c => !air.has(c))]
  }
  renderEnd() {
    const S = this.S, list = ranking(S), key = JSON.stringify(list.map(r => [r.p.id, r.place, r.p.pic])) + S.game
    if (this.ended !== key) {
      this.ended = key
      $('ranks').replaceChildren(...list.map(({ p, place }, i) => {
        const e = el('rank' + (place === 1 ? ' win' : '')), s = document.createElement('span')
        e.style.cssText = `--c:${color(p)};animation-delay:${(list.length - i) * .12}s`
        paint(s, p)
        e.append(Object.assign(document.createElement('b'), { textContent: place === 1 ? '🏆' : place }), s,
          Object.assign(document.createElement('small'), { textContent: `💥${p.score}` + (p.kills ? ` ☠️${p.kills}` : '') }))
        return e
      }))
    }
    show('setup', this.hosting)
    $('replay').disabled = !this.hosting || !canStart(S)
    $('replay').classList.toggle('wait', !this.hosting)
    text($('replay'), this.hosting ? '▶' : '⏳')
  }
  tick() {
    const S = this.S
    if (!S || !['place', 'move', 'aim'].includes(S.phase)) { if (S) { $('time').firstElementChild.style.transform = 'scaleX(0)'; text($('time').lastElementChild, '') } return }
    const left = Math.max(0, this.deadline - performance.now()), i = $('time').firstElementChild
    i.style.transition = 'transform .2s linear'
    i.style.transform = `scaleX(${Math.min(1, left / this.total)})`
    text($('time').lastElementChild, String(Math.ceil(left / 1000)))
    $('time').classList.toggle('low', left < 3500 && !this.mine && !this.draft?.done && !!this.self?.alive)
  }

  // --- Arranging the fleet
  renderYard() {
    const S = this.S, me = this.self, on = S.phase === 'place' && !!me?.alive, yard = $('yard'), m = S.cfg.m
    show('place', on)
    if (!on) return
    this.draft ??= { game: S.game, ships: me.ships, done: me.ready }
    if (yard.querySelectorAll('u').length !== m * m) yard.replaceChildren(...Array.from({ length: m * m }, () => document.createElement('u')))
    yard.style.setProperty('--c', color(me))
    yard.classList.toggle('done', this.draft.done); $('ready').classList.toggle('on', this.draft.done)
    const boats = yard.querySelectorAll('.boat')
    if (boats.length !== this.draft.ships.length) {
      boats.forEach(b => b.remove())
      this.draft.ships.forEach((_, i) => { const b = el('boat'); b.dataset.i = i; b.append(document.createElement('i')); yard.append(b) })
    }
    if (!this.held) this.draft.ships.forEach((s, i) => this.moor(i, s))
  }
  moor(i, s, cls = '') {
    const m = this.S.cfg.m, b = $('yard').querySelectorAll('.boat')[i], at = v => v * 100 / m + '%'
    b.className = 'boat ' + cls
    Object.assign(b.style, { left: at(s.at % m), top: at(Math.floor(s.at / m)), width: at(s.down ? 1 : s.len), height: at(s.down ? s.len : 1) })
  }
  arrange(ships, done = false) {
    this.draft = { game: this.S.game, ships, done }
    this.place(this.draft)
    this.render()
  }
  grab(e) {
    const boat = e.target.closest('.boat')
    if (!boat || this.held) return
    e.preventDefault()
    const yard = $('yard'), m = this.S.cfg.m, i = +boat.dataset.i, draft = this.draft
    const s = draft.ships[i], others = draft.ships.filter(o => o !== s), box = yard.getBoundingClientRect(), size = box.width / m
    const cell = Math.floor((e.clientY - box.top) / size) * m + Math.floor((e.clientX - box.left) / size)
    let to = s, moved = false
    this.held = true
    this.moor(i, s, 'held')
    yard.setPointerCapture(e.pointerId)
    yard.onpointermove = v => {
      if (v.pointerId !== e.pointerId) return
      const dx = v.clientX - e.clientX, dy = v.clientY - e.clientY
      if (Math.hypot(dx, dy) > 10) moved = true
      if (!moved) return
      const go = (from, d, len) => Math.max(0, Math.min(m - len, from + Math.round(d / size)))
      to = { ...s, at: go(Math.floor(s.at / m), dy, s.down ? s.len : 1) * m + go(s.at % m, dx, s.down ? 1 : s.len) }
      this.moor(i, to, fits(to, others, m) ? 'held' : 'held bad')
    }
    yard.onpointerup = yard.onpointercancel = v => {
      if (v.pointerId !== e.pointerId) return
      yard.onpointermove = yard.onpointerup = yard.onpointercancel = null
      this.held = false
      // The clock may have run out meanwhile.
      if (this.S.phase !== 'place' || !this.draft || this.draft.game !== draft.game) return
      if (v.type === 'pointercancel' || !fits(to, others, m)) to = s
      else if (!moved) to = turn(s, others, m, cell)
      if (to === s) return this.render()
      this.arrange(draft.ships.map(o => o === s ? to : o))
    }
  }

  // --- Powers: tapped, then used with this round's shot
  renderTools() {
    const S = this.S, box = $('powers'), me = this.self, list = me?.alive && S.phase !== 'place' ? me.powers : []
    const key = list.join() + S.phase + this.power
    if (box.key === key) return
    box.key = key
    box.replaceChildren(...list.map((kind, i) => {
      const b = document.createElement('button')
      b.textContent = POWER[kind]; b.title = kind; b.setAttribute('aria-label', kind); b.dataset.power = kind
      b.disabled = S.phase !== 'aim'
      this.hold(b, () => ({ icon: POWER[kind], name: '', what: OPTION_ICONS.gift[4][2 + Object.keys(POWER).indexOf(kind)], rows: [] }))
      b.classList.toggle('on', S.phase === 'aim' && this.power === kind && list.indexOf(kind) === i)
      b.onclick = () => {
        this.power = this.power === kind ? null : kind
        const { zone, cells } = this.mine ?? {}
        // Already aimed: the same place, the other way.
        if (cells) this.choose({ zone, cells: this.power === 'bomb' ? cells.slice(0, 1) : cells })
        else this.render()
        if (this.zoomed !== undefined) this.repaint?.()
      }
      return b
    }))
  }

  // --- Choosing
  tap(zone) {
    const S = this.S
    if (S.phase === 'move') this.choose({ zone })
    else if (S.phase === 'aim') this.zoom(zone)
  }
  choose(a) {
    const S = this.S
    this.mine = { ...a, power: S.phase === 'aim' ? this.power : null, game: S.game, round: S.round, phase: S.phase }
    navigator.vibrate?.(12)
    this.pick(this.mine)
    this.render()
  }
  zoom(zone) {
    const S = this.S, { m } = S.cfg, box = $('cells')
    const p = S.players.find(p => p.alive && p.zone === zone && this.lit(zone)), [hits, misses] = p ? this.known(p) : [[], []]
    box.replaceChildren(...Array.from({ length: m * m }, (_, c) => {
      const u = document.createElement('u')
      if (hits.includes(c) || misses.includes(c)) { u.className = 'known'; u.append(el(hits.includes(c) ? 'hit' : 'miss')) }
      return u
    }))
    box.onpointerdown = null
    box.classList.toggle('own', !!p && p === this.self)
    if (p && p === this.self) for (const s of p.ships) {
      const b = el('boat'), at = v => v * 100 / m + '%'
      Object.assign(b.style, { left: at(s.at % m), top: at(Math.floor(s.at / m)), width: at(s.down ? 1 : s.len), height: at(s.down ? s.len : 1) })
      b.append(document.createElement('i'))
      box.style.setProperty('--c', color(p))
      box.append(b)
    }
    const mark = cells => {
      const bomb = this.power === 'bomb', all = cells.length ? targets({ cells, power: this.power }, m) : []
      ;[...box.querySelectorAll('u')].forEach((u, c) => {
        const i = all.indexOf(c)
        u.classList.toggle('on', i >= 0)
        u.dataset.nth = i < 0 ? '' : bomb ? '💣' : i + 1
      })
    }
    this.repaint = () => mark(this.mine?.zone === zone ? this.mine.cells : [])
    this.repaint()
    // From the first cell the finger draws a line of shots.
    if (!p || p !== this.self) box.onpointerdown = e => {
      if (this.drawing) return
      e.preventDefault()
      const r = box.getBoundingClientRect(), size = r.width / m, spot = v => Math.max(0, Math.min(m - 1, Math.floor(v / size)))
      const from = spot(e.clientY - r.top) * m + spot(e.clientX - r.left)
      let cells = [from]
      this.drawing = true
      box.setPointerCapture(e.pointerId)
      mark(cells)
      box.onpointermove = v => {
        if (v.pointerId !== e.pointerId) return
        if (this.power === 'bomb') { cells = [spot(v.clientY - r.top) * m + spot(v.clientX - r.left)]; return mark(cells) }
        const x = spot(v.clientX - r.left) - from % m, y = spot(v.clientY - r.top) - Math.floor(from / m), wide = Math.abs(x) >= Math.abs(y)
        cells = line(from, wide ? Math.sign(x) : 0, wide ? 0 : Math.sign(y), Math.min(reach(S.cfg), 1 + Math.max(Math.abs(x), Math.abs(y))), m)
        mark(cells)
      }
      box.onpointerup = box.onpointercancel = v => {
        if (v.pointerId !== e.pointerId) return
        this.undraw()
        // Nothing new to find there.
        if (v.type === 'pointercancel' || targets({ cells, power: this.power }, m).every(c => box.children[c].className.includes('known'))) return this.repaint()
        this.choose({ zone, cells })
        this.timers.push(setTimeout(() => this.unzoom(), 300))
      }
    }
    this.zoomed = zone
    show('zoom', true); show('back', true)
    $('zoom').animate([this.small(zone), { transform: 'none' }], { duration: 170, easing: 'ease-out' })
  }
  undraw() {
    this.drawing = false
    $('cells').onpointermove = $('cells').onpointerup = $('cells').onpointercancel = null
  }
  small(zone) {
    const { n } = this.S.cfg, w = $('sea').clientWidth / n
    return { transform: `translate(${zone % n * w}px,${Math.floor(zone / n) * w}px) scale(${1 / n})` }
  }
  unzoom(now) {
    if (this.zoomed === undefined) return
    const zone = this.zoomed
    this.zoomed = undefined
    show('back', false)
    if (now) return show('zoom', false)
    $('zoom').animate([{ transform: 'none' }, this.small(zone)], { duration: 140, easing: 'ease-in' }).onfinish = () => { if (this.zoomed === undefined) show('zoom', false) }
  }

  // --- Showing what happened
  spot(zone, cell) {
    const { n, m } = this.S.cfg, z = $('fx').clientWidth / n, inner = z - 18
    const at = (a, b) => a * z + 9 + (cell === undefined ? inner / 2 : (b + .5) * inner / m)
    return [at(zone % n, cell % m), at(Math.floor(zone / n), Math.floor(cell / m))]
  }
  after(ms, fn) { this.timers.push(setTimeout(fn, ms)) }
  // A straight path between two zones, drawn from the first.
  beam(layer, from, to, c, cls = '') {
    const [x, y] = this.spot(from), [u, v] = this.spot(to), e = el('beam ' + cls)
    e.style.cssText = `--c:${c};left:${x}px;top:${y}px;width:${Math.hypot(u - x, v - y)}px;transform:rotate(${Math.atan2(v - y, u - x)}rad)`
    layer.append(e)
    return e
  }
  play() {
    const S = this.S
    show('news', false)
    $('wake').replaceChildren()
    if (S.phase === 'sail') this.sail()
    if (S.phase === 'fire') {
      const { lines, shots } = script(S)
      lines.forEach(l => this.after(l.start, () => this.attack(l)))
      S.shots.forEach((s, i) => this.after(shots[i], () => this.shoot(s, i)))
    }
    if (S.phase === 'news') {
      $('news').replaceChildren(...S.news.dead.map(d => {
        const e = el('kill')
        for (const [p, sign] of [...d.by.map(id => [player(S, id)]), [null, '☠️'], [player(S, d.id)]]) {
          const s = document.createElement(p ? 'span' : 'b')
          p ? paint(s, p) : text(s, sign)
          if (p) s.style.setProperty('--c', color(p))
          e.append(s)
        }
        return e
      }))
      show('news', true)
      if (S.news.dead.some(d => d.id === this.me)) navigator.vibrate?.([80, 60, 200])
    }
    // What the last attack earned.
    if (S.phase === 'news' || S.phase === 'move' && S.news && !S.news.dead.length) for (const { id, kind } of S.news.gifts) {
      this.plus(this.chips.get(id), POWER[kind])
      if (id === this.me) this.say(this.self.zone, POWER[kind])
    }
  }
  say(zone, what, time = 1300) {
    const e = el('say', what), [x, y] = this.spot(zone)
    e.style.left = x + 'px'; e.style.top = y + 'px'
    $('fx').append(e)
    const at = 'translate(-50%,-50%) '
    e.animate([{ transform: at + 'scale(0)' }, { transform: at + 'scale(1.25)', offset: .2 }, { transform: at + 'scale(1.1)', offset: .35 }, { transform: at + 'scale(1.1)', offset: .75 }, { transform: at + 'scale(1.1)', opacity: 0 }], time).onfinish = () => e.remove()
  }
  // Everyone sails at once, leaving a wake. Two for one place meet there, and
  // are thrown elsewhere.
  sail() {
    const S = this.S, { n } = S.cfg, at = z => ({ transform: `translate(${z % n * 100}%,${Math.floor(z / n) * 100}%)` })
    for (const { id, from, want } of S.moves) {
      const p = player(S, id), f = this.fleets.get(id)
      if (!p?.alive || !f || from === want || !this.lit(from) || !this.lit(p.zone)) continue
      const stops = p.bumped && this.lit(want) ? [from, want, p.zone] : [from, p.zone]
      const time = SAIL - 300, leg = time / (stops.length - 1)
      f.classList.add('sailing')
      f.animate(stops.map(z => ({ ...at(z), easing: 'ease-in-out' })), time).onfinish = () => f.classList.remove('sailing')
      stops.slice(1).forEach((z, i) => this.after(leg * i, () => {
        const w = this.beam($('wake'), stops[i], z, color(p)), turn = w.style.transform
        w.animate([{ transform: turn + ' scaleX(0)' }, { transform: turn }], { duration: leg, easing: 'ease-in-out' })
        w.animate([{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: leg + 300, fill: 'forwards' })
      }))
      if (stops.length > 2) this.after(leg * .9, () => this.say(want, '🌀'))
    }
  }
  // One attacker: who, at whom, and then what came of it.
  attack(l) {
    const S = this.S, by = player(S, l.by), time = l.length - 100
    const frame = (zone, c) => {
      const e = el('frame'), z = $('fx').clientWidth / S.cfg.n
      e.style.cssText = `--c:${c};width:${z}px;height:${z}px;left:${zone % S.cfg.n * z}px;top:${Math.floor(zone / S.cfg.n) * z}px`
      $('fx').append(e)
      e.animate([{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'none', offset: Math.min(.5, 200 / time) }, { opacity: 1, offset: .85 }, { opacity: 0 }], time).onfinish = () => e.remove()
    }
    // Shooting gives a fleet away, also in the fog.
    this.seen.set(by.id, { zone: by.zone, round: S.round })
    this.render()
    this.fleets.get(by.id)?.firstChild.animate([{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 350)
    const b = this.beam($('fx'), by.zone, l.zone, color(by), 'shot'), turn = b.style.transform
    b.animate([{ transform: turn + ' scaleX(0)' }, { transform: turn }], { duration: AIM - 100, easing: 'ease-out' })
    b.animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: time, fill: 'forwards' }).onfinish = () => b.remove()
    frame(l.zone, color(by))
    this.after(AIM + l.last + FLIGHT + 60, () => this.say(l.zone, l.hits ? '💥' + (l.hits > 1 ? l.hits : '') : '💦', 700))
  }
  shoot(s, i) {
    const S = this.S, by = player(S, s.by), [x, y] = this.spot(s.zone, s.cell), e = el('dot')
    const [fx, fy] = this.spot(by.zone)
    e.style.setProperty('--c', color(by))
    $('fx').append(e)
    e.animate([{ transform: `translate(${fx}px,${fy}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: FLIGHT, easing: 'cubic-bezier(.4,0,.8,.7)' }).onfinish = () => {
      e.remove()
      if (this.S.phase === 'fire') this.land(s, i, x, y)
    }
  }
  land(s, i, x, y) {
    const S = this.S, fx = $('fx'), add = cls => { const e = el(cls); e.style.left = x + 'px'; e.style.top = y + 'px'; fx.append(e); return e }
    const ring = add('ring' + (s.hit ? ' hot' : ''))
    ring.animate([{ transform: 'scale(.2)' }, { transform: `scale(${s.hit ? 1.6 : 1})`, opacity: 0 }], { duration: 380, easing: 'ease-out' }).onfinish = () => ring.remove()
    add('pip' + (s.hit ? ' hot' : ''))
    this.pending.delete(i)
    if (s.hit) {
      this.seen.set(s.on, { zone: s.zone, round: S.round })
      this.fleets.get(s.on)?.firstChild.animate([{ transform: 'translateX(5px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 220)
      if (s.on === this.me) navigator.vibrate?.(60)
    }
    this.render()
  }

  // --- Connection
  net(status, member, action) {
    const box = $('net'), [span, b] = box.children
    $('qr').classList.toggle('wait', status !== 'open')
    // A host sees it on the code; the others have nothing to show without a host.
    box.hidden = status === 'open' || this.hosting
    box.className = status === 'wait' ? 'busy' : ''
    text(span, status === 'version' ? '🆕' : status === 'missing' ? '🚢❓' : '📶')
    b.hidden = status === 'wait'
    text(b, status === 'version' ? '🔄' : '＋')
    b.setAttribute('aria-label', status === 'version' ? 'Reload' : 'New room')
    b.onclick = action
  }
  copied() { text($('share'), '✓'); setTimeout(() => text($('share'), '🔗'), 1200) }
}
