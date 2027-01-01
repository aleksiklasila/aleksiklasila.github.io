// The signs over the picture: score, bullets, radar, who shot whom.
import { WEAPONS, RACE } from './weapons.js'
import { TEAMS, sided, turn, yawTo, clamp } from './shared.js'
import { ranking } from './sim.js'
import { ZEDS } from './zeds.js'
import { marks } from './marks.js'
import { headline } from './brief.js'
import { how } from './calls.js'

const PACK = { heal: '#ff6a5a', few: '#b8e06a', all: '#ffb84d' }

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }

export class Hud {
  // Whether it says who a foe is: a setting, off at first.
  static names = false
  // over, under: the signs, and what lies below the buttons for fingers.
  constructor(over, under) {
    this.at = {}
    this.box = over; this.under = under
    for (const e of [...over.querySelectorAll('[class]'), ...under.querySelectorAll('[class]')]) this.at[e.classList[0]] ??= e
    this.last = new Map()
    this.radar = this.at.radar
    this.harms = []
    this.size = 1
  }
  // Touches the page only when something is different.
  put(key, value, f) { if (this.last.get(key) !== value) { this.last.set(key, value); f(value) } }

  // Where on the screen it is, in parts of it, and how large the signs are.
  place([x, y, w, h], size) {
    for (const e of [this.box, this.under]) e.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%`
    this.size = size
    this.at.signs.style.zoom = size
    // The buttons in the corner keep their size: the list has to leave them that room.
    this.at.signs.style.setProperty('--room', Math.max(1, 1 / size))
    this.high = innerHeight * h
    this.across = 0
  }

  start(f, me) {
    this.last.clear()
    this.me = me
    this.at.feed.replaceChildren(); this.at.harm.replaceChildren(); this.at.slots.replaceChildren()
    this.harms = []
    if (this.planOf !== f.map) { this.planOf = f.map; this.plan = this.draw(f.map) }
    this.slotsOf = ''
  }

  // The map from above, once: lower floors dark, higher ones light.
  draw(map) {
    const s = 5, x1 = -map.long - 2, z1 = -map.wide - 2, c = el('canvas'), low = map.levels[0]
    c.width = -2 * x1 * s; c.height = -2 * z1 * s
    const g = c.getContext('2d')
    for (const b of map.solids.filter(b => (b.m || !b.thin) && b.y2 < 12 && b.y2 > low - .6).sort((p, q) => p.y2 - q.y2)) {
      const flat = b.y2 - b.y1 < .6, h = b.y2
      g.fillStyle = b.step ? '#8b9da0' : flat || b.ground ? h < -1 ? '#26363d' : h < 1 ? '#41555c' : h < 5 ? '#5d747b' : '#7b9198' : '#1b262b'
      if (b.land) { const k = Math.max(0, Math.min(1, (h + 3) / 8)), v = b.m === 'gravel' ? 26 : 0; g.fillStyle = `rgb(${40 + k * 96 + v},${58 + k * 92 + v},${60 + k * 74 + v})` }
      if (!b.land && !flat && h - b.y1 > 2 && h > 3.4 && h < 3.7) g.fillStyle = '#12191d'
      g.fillRect((b.x1 - x1) * s, (b.z1 - z1) * s, Math.max(1.5, (b.x2 - b.x1) * s), Math.max(1.5, (b.z2 - b.z1) * s))
    }
    return { c, s, x1, z1 }
  }

  map(f, look) {
    const c = this.radar, d = Math.min(2, devicePixelRatio || 1), size = Math.round((this.across ||= c.clientWidth) * this.size * d)
    if (!size) return
    if (c.width !== size) c.width = c.height = size
    const g = c.getContext('2d'), p = this.me, r = size / 2, k = r / 26, { c: plan, s, x1, z1 } = this.plan
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, size, size)
    g.save()
    g.beginPath(); g.arc(r, r, r, 0, 7); g.clip()
    g.translate(r, r); g.rotate(look.yaw); g.scale(k, k); g.translate(-p.x, -p.z)
    g.drawImage(plan, x1, z1, plan.width / s, plan.height / s)
    g.restore()
    if (f.mode === 'hold') { const m = f.map.middle; g.save(); g.beginPath(); g.arc(r, r, r, 0, 7); g.clip(); g.translate(r, r); g.rotate(look.yaw); g.scale(k, k); g.translate(-p.x, -p.z); g.fillStyle = (f.holds === 1 || f.holds === 2 ? TEAMS[f.holds].color : '#ffd54a') + '38'; g.strokeStyle = g.fillStyle.slice(0, 7); g.lineWidth = 2 / k; g.fillRect(-m.x, -m.z, m.x * 2, m.z * 2); g.strokeRect(-m.x, -m.z, m.x * 2, m.z * 2); g.restore() }
    const dot = (q, color, always, text) => {
      let x = q.x - p.x, z = q.z - p.z
      const l = Math.hypot(x, z)
      if (l > 24.5) { if (!always) return; x *= 24.5 / l; z *= 24.5 / l }
      const a = Math.cos(look.yaw), b = Math.sin(look.yaw), sx = r + (x * a - z * b) * k, sy = r + (x * b + z * a) * k, w = 3.2 * d
      g.fillStyle = color; g.strokeStyle = '#000a'; g.lineWidth = d
      if (text === 'Flag') { g.lineWidth = 3 * d; for (const f of [0, 1]) { g.beginPath(); g.moveTo(sx - 3 * d, sy + 7 * d); g.lineTo(sx - 3 * d, sy - 6 * d); g.lineTo(sx + 6 * d, sy - 3 * d); g.lineTo(sx - 3 * d, sy); if (f) { g.fill(); g.lineWidth = 1.5 * d; g.strokeStyle = color } g.stroke() } return }
      if (text && text !== 'Bomb') { g.font = `800 ${11 * d}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3 * d; g.strokeText(text, sx, sy); g.fillText(text, sx, sy); return }
      g.beginPath()
      // Above or below: an arrow up or down.
      const up = q.y - p.y
      if (Math.abs(up) > 2.4) { const o = up > 0 ? -1 : 1; g.moveTo(sx - w, sy - o * w * .7); g.lineTo(sx + w, sy - o * w * .7); g.lineTo(sx, sy + o * w); g.closePath() } else g.arc(sx, sy, w, 0, 7)
      g.fill(); g.stroke()
    }
    for (const m of marks(f)) if (!m.quiet && m.by !== p.id) dot(m, m.color, !m.small, m.kind === 'exit' || m.text === 'Hold' || m.text === 'Next' ? '' : m.text)
    for (const k of f.packs) if (!k.away) dot(k, PACK[k.what] || k.gun && '#7ad0ff' || (k.big ? '#ffb84d' : '#b8e06a'))
    // Where one has to go, when one has to go.
    const to = f.stage && (f.stage.peril(p) || f.stage.leaves(p)) && f.stage.newest().at
    if (to) dot({ x: to[0], y: to[1], z: to[2] }, '#ffe14a', true)
    for (const q of f.soldiers) if (q !== p && (q.alive || f.rules.horde && !q.zed && q.life)) {
      // The last ones are not to be looked for.
      if (q.zed) { if (ZEDS[q.zed].boss || f.left < 4) dot(q, '#ff4a35', true); else if (Math.hypot(q.x - p.x, q.z - p.z) < 15) dot(q, '#ff4a35') ; continue }
      if (!f.foes(p, q)) dot(q, q.alive ? TEAMS[q.team].color : f.time % 1 < .5 ? '#fff' : '#ff4a35', true)
      else if (f.time - q.shotAt < 1.6) dot(q, '#ff4a35', false)
    }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r, r - 6 * d); g.lineTo(r + 4.4 * d, r + 5 * d); g.lineTo(r, r + 2.6 * d); g.lineTo(r - 4.4 * d, r + 5 * d); g.fill()
  }

  frame(f, input, dt) {
    const p = this.me, put = this.put.bind(this), w = f.gun(p), g = p.guns[p.held]
    put('hp', Math.ceil(p.hp), v => { this.at.life.querySelector('b').textContent = v; this.at.life.querySelector('i').style.transform = `scaleX(${Math.min(1, v / (p.turned ? p.most : 100))})`; this.at.life.classList.toggle('low', v < (p.turned ? p.most * .3 : 35)); this.at.life.classList.toggle('more', !p.turned && v > 100); this.at.life.setAttribute('aria-valuenow', v) })
    put('blood', p.alive ? clamp((55 - p.hp / (p.turned ? p.most / 100 : 1)) / 70, 0, .7).toFixed(2) : '.75', v => { this.at.blood.style.opacity = v })
    const line = this.at.ammo.querySelector('p')
    put('mag', w.melee ? '' : g?.mag, v => { line.firstChild.textContent = v; line.classList.toggle('low', !w.melee && v <= w.mag * .25) })
    put('spare', w.melee ? w.name : g?.spare, v => { line.lastChild.textContent = v })
    put('loading', p.load > 0, v => line.classList.toggle('loading', v))
    put('nades', p.nades, v => { this.at.nades.textContent = v; this.at.nades.classList.toggle('none', !v); this.nades?.(v) })
    const slots = p.guns.map(q => q.key).join() + p.held
    if (slots !== this.slotsOf) {
      this.slotsOf = slots
      this.at.slots.replaceChildren(...p.guns.map((q, i) => { const b = el('button', `${i === p.held ? 'on ' : ''}${WEAPONS[q.key].melee ? 'knife' : ''}`, WEAPONS[q.key].name); b.tabIndex = -1; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); input.once.slot = i }); return b }))
    }
    // The cross is as wide as the bullets may go astray.
    const a = p.aim, spread = Math.tan(f.spread(p)) / Math.tan(this.fov / 2) * this.high / 2 / this.size
    put('gap', Math.round(clamp(spread, 3, 90)), v => this.at.cross.style.setProperty('--g', v + 'px'))
    put('cross', a > .5 || w.scope || p.running ? '0' : '1', v => { this.at.cross.style.opacity = v })
    put('foe', !!input.onTarget, v => this.at.cross.classList.toggle('foe', v))
    put('who', Hud.names && input.onTarget ? input.onTarget.name : '', v => { this.at.who.textContent = v })
    put('scope', w.scope && a > .93 && p.alive, v => { this.at.scope.hidden = !v })
    put('down', !p.alive, v => this.box.classList.toggle('down', v))
    // From where it hurts.
    for (const h of this.harms) { h.t += dt; h.e.style.rotate = turn(yawTo(h.x - p.x, h.z - p.z), input.yaw) + 'rad'; h.e.style.opacity = clamp(1.4 - h.t, 0, .9) }
    this.harms = this.harms.filter(h => h.t < 1.4 || (h.e.remove(), false))
    this.score(f)
    if ((this.turn = !this.turn)) this.map(f, input)
  }

  score(f) {
    const p = this.me, left = f.limit ? Math.max(0, Math.ceil(f.limit - f.time)) : 0, clock = `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`
    let key, make
    if (f.rules.horde) {
      const boss = Hud.names && f.soldiers.find(q => q.alive && ZEDS[q.zed]?.boss), lost = f.stage.leaves(p), out = f.stage.peril(p), left = f.rests > 0 ? `0:${String(Math.ceil(f.rests)).padStart(2, '0')}` : `${f.left} left`, hp = boss ? Math.ceil(boss.hp / boss.most * 20) * 5 : ''
      key = `${f.stage.n}|${f.round}|${left}|${hp}|${p.frags}|${lost}|${out}`
      make = () => [el('b', 't1 mine', f.stage.n > 20 && f.map.exit ? f.map.exit.text : `Round ${f.round}/${f.goal}`), el('span', '', f.stage.n > 20 ? `${p.frags} kills` : boss ? `${boss.name} ${hp}% · ${left}` : `${left} · ${p.frags} kills`), ...lost || out ? [el('b', 'lost', out ? '!' : `0:${String(lost).padStart(2, '0')}`)] : []]
    } else if (f.phase || f.mode === 'one') { const l = headline(f, p); key = l.join('|'); make = () => l.map(([c, t]) => el(c ? 'b' : 'span', c, t)) }
    else if (f.rules.teams) { key = `${f.score}|${clock}|${f.holds}`; make = () => { const t = i => el('b', `t${i}${p.team === i ? ' mine' : ''}${f.holds === i ? ' holds' : ''}`, f.score[i]); return [t(1), el('span', '', `${clock} · to ${f.goal}`), t(2)] } }
    else {
      const l = ranking(f), at = l.indexOf(p) + 1, race = f.mode === 'race', best = l[0] === p ? l[1] : l[0]
      key = `${at}|${p.frags}|${best?.frags}|${p.rank}|${best?.rank}|${clock}`
      make = () => [el('b', at === 1 ? 't1 mine' : 't2 mine', race ? `Gun ${Math.min(p.rank + 1, RACE.length)}/${RACE.length}` : p.frags), el('span', '', `${clock} · ${at}${['', 'st', 'nd', 'rd'][at] || 'th'} of ${l.length}${best ? ` · ${best.name} ${race ? Math.min(best.rank + 1, RACE.length) : best.frags}` : ''}${race ? '' : ` · to ${f.goal}`}`)]
    }
    this.put('score', key, () => this.at.score.replaceChildren(...make()))
  }

  hit(head, dead) {
    const m = this.at.mark
    m.className = 'mark'
    void m.offsetWidth
    m.className = `mark on${head ? ' head' : ''}${dead ? ' kill' : ''}`
  }
  harm(q) {
    let h = this.harms.find(o => o.id === q.id)
    if (!h) { h = { id: q.id, e: el('i') }; this.at.harm.append(h.e); this.harms.push(h) }
    h.x = q.x; h.z = q.z; h.t = 0
  }
  call(text) {
    if (!text) return
    const c = this.at.call
    c.className = 'call'
    c.textContent = text
    void c.offsetWidth
    c.className = 'call on'
  }
  // How far along something is: a bar.
  does(v) { this.put('does', v < 0 ? -1 : Math.round(v * 50), v => { this.at.does.hidden = v < 0; this.at.does.firstElementChild.style.scale = `${Math.max(0, v) / 50} 1` }) }
  // Stays until it is not so any more.
  need(text) { this.put('need', text || '', v => { this.at.need.textContent = v; this.at.need.hidden = !v }) }
  news(text, time = 2600) {
    const n = this.at.news
    n.textContent = text
    n.classList.add('on')
    clearTimeout(this.quiet)
    this.quiet = setTimeout(() => n.classList.remove('on'), time)
  }
  fell(f, e) {
    if (e.w !== 'turn' && f.rules.horde && f.find(e.p)?.zed) return
    const a = f.find(e.by), b = f.find(e.p), li = el('li', a === this.me || b === this.me ? 'me' : ''), name = q => { const s = el('span', '', q?.name ?? '?'); s.style.color = f.rules.teams ? TEAMS[q?.team || 0].color : q === this.me ? '#ffd27a' : '#fff'; return s }
    const told = how(f, e)
    const by = el('i', e.head ? 'head' : '', told || (e.w === 'sea' ? 'went overboard' : e.w === 'fall' ? 'fell' : e.w === 'nade' ? 'Grenade' : WEAPONS[e.w].name + (e.head ? ' · head' : '')))
    // Someone did it: their name first.
    const two = a && a !== b && (e.w === 'turn' || e.w === 'claw' && a.turned)
    li.append(...two ? [name(a), by, name(b)] : told || e.w === 'sea' || e.w === 'fall' ? [name(b), by] : a === b ? [name(b), el('i', '', 'own grenade')] : [name(a), by, name(b)])
    this.at.feed.append(li)
    while (this.at.feed.children.length > 4) this.at.feed.firstChild.remove()
    setTimeout(() => li.classList.add('old'), 4500); setTimeout(() => li.remove(), 5000)
  }
}

// Everyone and what they did, best first.
export function table(f) {
  const rows = [], head = t => { const li = el('li', 'table-row top'); li.append(el('span', '', t), el('span', '', f.mode === 'race' ? 'Gun' : ['flag', 'bomb', 'quarantine', 'point', 'tags'].includes(f.mode) ? 'Points' : 'Kills'), el('span', '', 'Deaths')); return li }
  const line = p => { const li = el('li', `table-row${p === f.me || p.here ? ' me' : ''}`), n = el('span', '', p.name); if (p.bot) n.append(el('em', '', 'bot')); li.style.setProperty('--c', p.team ? TEAMS[p.team].color : '#0000'); li.append(n, el('span', '', f.mode === 'race' ? Math.min(p.rank + 1, RACE.length) : p.frags), el('span', '', p.deaths)); return li }
  const l = ranking(f)
  if (f.rules.horde) rows.push(head(`Round ${f.round} of ${f.goal}`), ...l.map(line))
  else if (sided(f.rules)) for (const t of f.me && f.me.team === 2 ? [2, 1] : [1, 2]) rows.push(head(`${TEAMS[t].name} · ${f.score[t]}`), ...l.filter(p => p.team === t).map(line))
  else rows.push(head(f.rules.name), ...l.map(line))
  return rows
}
