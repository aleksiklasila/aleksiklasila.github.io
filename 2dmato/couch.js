// Who plays on this one screen, up to four: each with a gamepad, or one with
// keys and mouse. Everybody picks a color and weapons here with their own.
import { LOOKS, TEAMS } from './shared.js'
import { WEAPONS, SLOTS } from './weapons.js'
import { icon } from './icons.js'
import { A, B, X, Y, MENU } from './pads.js'
import { tv } from './wire.js'

export const MOST = 4, KEYS = 'keys'
const make = (tag, more = {}, ...inside) => { const el = Object.assign(document.createElement(tag), more); el.append(...inside); return el }
const pick = list => list[Math.random() * list.length | 0]

export class Couch {
  // on: taste(slot), the look, weapons and side of a player, to be changed
  // here. allowed(weapon), teams(), lottery(), room(), how many can play here.
  // changed(seat), start(), close().
  constructor(root, on) {
    this.root = root
    this.on = on
    this.seats = Array(MOST).fill(null)
    // Between lives only the weapons can change.
    this.midway = false
    this.box = root.querySelector('#couchSeats')
    this.hint = root.querySelector('#couchHint')
  }

  get list() { return this.seats.filter(Boolean) }
  get open() { return !this.root.hidden }
  of(pad) { return this.list.find(s => s.pad === pad) }

  show(midway = false) {
    this.midway = midway
    this.settle()
    this.root.hidden = false
    document.activeElement?.blur()
    this.draw()
  }
  hide() { this.root.hidden = true }

  join(pad) {
    const slot = this.seats.indexOf(null)
    if (this.midway || this.of(pad)) return
    if (slot < 0 || this.list.length >= this.on.room()) return this.draw('No more room')
    const seat = this.seats[slot] = { slot, pad, row: 0 }
    this.tidy(seat)
    this.on.changed(seat)
    this.draw()
  }
  leave(seat) {
    if (this.midway) return
    this.seats[seat.slot] = null
    this.on.changed(seat)
    this.draw()
  }
  clear() { this.seats.fill(null) }

  // Something may have been banned meanwhile, or a color taken. The first keep
  // theirs.
  settle() { for (const s of this.list.reverse()) this.tidy(s) }

  // A color of one's own, and as many weapons as there can be.
  tidy(seat) {
    const taste = this.on.taste(seat.slot), used = this.list.filter(s => s !== seat).map(s => this.on.taste(s.slot).look)
    if (used.includes(taste.look)) taste.look = LOOKS.findIndex((_, k) => !used.includes(k))
    const all = Object.keys(WEAPONS).filter(this.on.allowed), kit = taste.weapons.filter(this.on.allowed)
    while (kit.length < Math.min(SLOTS, all.length)) kit.push(pick(all.filter(k => !kit.includes(k))))
    taste.weapons = kit
  }

  rows(seat) { return [...this.midway ? [] : ['look'], ...this.on.lottery() ? [] : this.on.taste(seat.slot).weapons.map((_, k) => k)] }

  // The next color, side or weapon that nobody or nothing else has.
  change(seat, step) {
    const taste = this.on.taste(seat.slot), row = this.rows(seat)[seat.row], next = (list, now, free) => {
      let k = list.indexOf(now)
      do k = (k + step + list.length) % list.length; while (list[k] !== now && !free(list[k]))
      return list[k]
    }
    if (row === undefined) return
    if (row !== 'look') taste.weapons[row] = next(Object.keys(WEAPONS), taste.weapons[row], k => this.on.allowed(k) && !taste.weapons.includes(k))
    else if (this.on.teams() === 1) taste.side = next([0, 1, 2], taste.side, () => true)
    else if (!this.on.teams()) taste.look = next(LOOKS.map((_, k) => k), taste.look, k => !this.list.some(s => s !== seat && this.on.taste(s.slot).look === k))
    this.on.changed(seat)
    this.draw()
  }

  random(seat) {
    if (this.on.lottery()) return
    this.on.taste(seat.slot).weapons = []
    this.tidy(seat)
    this.on.changed(seat)
    this.draw()
  }

  // ---- with a gamepad, or with keys that do the same

  press(pad, button) {
    const seat = this.of(pad)
    if (button === MENU && (seat || this.midway)) return this.midway ? this.on.close() : this.on.start()
    if (!seat) {
      if (button === A) this.join(pad)
      else if (button === B) this.on.close()
    } else if (button === A) this.change(seat, 1)
    else if (button === X) this.random(seat)
    else if (button === Y) this.on.close()
    else if (button === B) { if (this.midway) this.on.close(); else this.leave(seat) }
  }
  way(pad, x, y) {
    const seat = this.of(pad)
    if (!seat) return
    if (x) return this.change(seat, x)
    const n = this.rows(seat).length
    if (n) seat.row = (seat.row + y + n) % n
    this.draw()
  }
  key(e) {
    const seat = this.of(KEYS), way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[e.code]
    if (way && seat) this.way(KEYS, ...way)
    // On a button, Enter is for that.
    else if (e.code === 'Enter' && !e.repeat && !e.target.closest?.('button')) { if (seat) this.press(KEYS, MENU); else this.join(KEYS) }
    else if (e.code === 'KeyR' && seat && !e.repeat) this.random(seat)
    else if (e.code === 'Backspace' && seat && !e.repeat) this.leave(seat)
    else return
    e.preventDefault()
  }

  // ---- on screen

  draw(text) {
    const n = this.list.length, free = this.midway ? -1 : this.seats.indexOf(null), full = n >= this.on.room()
    this.box.replaceChildren(...this.seats.map((s, k) => s ? this.card(s) : make('div', { className: 'seat free' },
      make('p', { textContent: this.midway || full ? '' : 'Press A to join' }),
      ...k === free && !full && !tv && !this.of(KEYS) ? [this.button('Keyboard and mouse', () => this.join(KEYS))] : [])))
    const pads = this.list.some(s => s.pad !== KEYS)
    this.root.querySelector('#couchTitle').textContent = this.midway ? 'Weapons' : 'Split screen'
    this.root.querySelector('#couchStart').hidden = this.midway
    this.root.querySelector('#couchStart').disabled = !n
    this.root.querySelector('#couchClose').textContent = this.midway ? 'Done' : 'Settings'
    this.hint.textContent = text ?? (this.midway ? 'You get them in your next life' : !n && tv ? 'Nothing happens? Hold ☰ on the controller and pick “Use game controls”'
      : n === 1 ? 'Alone you get the whole screen. Others can join now' : n ? pads ? 'X picks random weapons, Y opens the settings, B leaves, ☰ starts' : 'Arrows pick, R takes random weapons, Enter starts' : 'Two to four players, each with a gamepad. One can have keys and mouse')
  }

  button(text, act, more) {
    const b = make('button', { textContent: text, ...more })
    b.addEventListener('click', () => { b.blur(); act() })
    return b
  }

  card(seat) {
    const taste = this.on.taste(seat.slot), teams = this.on.teams(), side = teams === 2 ? 1 : teams ? taste.side : 0
    const li = make('div', { className: 'seat' }, make('h3', { textContent: `Player ${seat.slot + 1}` }), make('small', { textContent: seat.pad === KEYS ? 'Keys and mouse' : seat.pad === null ? 'No gamepad' : `Gamepad ${seat.pad + 1}` }))
    li.style.setProperty('--c', side ? TEAMS[side].color : teams ? '#8a8178' : LOOKS[taste.look].color)
    this.rows(seat).forEach((row, k) => {
      const inside = row === 'look' ? [make('i'), teams ? side ? TEAMS[side].name : 'Any team' : 'Color'] : [make('img', { src: icon(taste.weapons[row]), alt: '' }), WEAPONS[taste.weapons[row]].name]
      const b = this.button('', () => { seat.row = k; this.change(seat, 1) }, { className: k === seat.row ? 'on' : '' })
      b.append(...inside)
      li.append(b)
    })
    if (this.on.lottery()) li.append(make('p', { textContent: 'Random weapons in each life' }))
    if (!this.midway) li.append(this.button('Leave', () => this.leave(seat), { className: 'out' }))
    return li
  }
}
