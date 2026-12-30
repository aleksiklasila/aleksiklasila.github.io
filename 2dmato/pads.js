// Gamepads: whose button went down, how the sticks lean, and moving around the
// menus with them. What a browser makes of one is in wire.js.
import { pads as all } from './wire.js'
export const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, MENU = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15

// Edge on an Xbox can make a mouse out of the gamepad. Where it listens to the
// page about that, only the level editor wants it. With nothing said it makes
// sure of the last one.
let pointer = false
export function mouse(yes = pointer) { pointer = yes; try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = yes ? 'mouse' : 'gamepad' } catch { } }

const presses = p => p.buttons.map(b => b.pressed || b.value > .4)
const DELAY = 380, AGAIN = 120
// Held for longer, the menu button is for the browser.
const SHORT = 450
// The left stick only aims for those who leave the right one alone.
const AIMED = 2500

export class Pads {
  constructor() {
    this.seen = new Map()
    // The one used last.
    this.last = null
  }

  get(index) { return all().find(p => p.index === index) ?? null }
  // Whether one is being pressed right now.
  get busy() { return all().some(p => presses(p).includes(true)) }

  // What there is, for showing it.
  get list() { return all().map(p => ({ index: p.index, mapping: p.mapping, buttons: p.buttons.length, axes: p.axes, down: presses(p).includes(true) })) }

  // Once a frame. on: press(index, button), way(index, x, y),
  // gone(index, whether it was the last one used).
  poll(on, now = performance.now()) {
    const list = all()
    for (const index of [...this.seen.keys()]) if (!list.some(p => p.index === index)) {
      const last = this.last === index
      this.seen.delete(index)
      if (last) this.last = null
      on.gone(index, last)
    }
    for (const p of list) {
      let s = this.seen.get(p.index)
      if (!s) this.seen.set(p.index, s = { was: [], way: '', next: 0, menu: 0 })
      const down = presses(p), was = s.was, [lx = 0, ly = 0, rx = 0, ry = 0] = p.axes
      s.was = down
      if (down.includes(true) || Math.max(...[lx, ly, rx, ry].map(Math.abs)) > .5) this.last = p.index
      if (Math.hypot(rx, ry) > .3) s.aimed = now
      down.forEach((d, k) => { if (d && !was[k] && k !== MENU) on.press(p.index, k) })
      if (down[MENU] && !was[MENU]) s.menu = now
      if (!down[MENU] && was[MENU] && now - s.menu < SHORT) on.press(p.index, MENU)
      // A direction goes on while it is held.
      const side = Math.abs(lx) > Math.abs(ly), x = down[RIGHT] - down[LEFT] || (side && Math.abs(lx) > .55 ? Math.sign(lx) : 0), y = x ? 0 : down[DOWN] - down[UP] || (!side && Math.abs(ly) > .55 ? Math.sign(ly) : 0)
      const way = x || y ? `${x},${y}` : ''
      if (way && (way !== s.way || now > s.next)) { s.next = now + (way === s.way ? AGAIN : DELAY); on.way(p.index, x, y) }
      s.way = way
    }
  }

  // The right stick aims, or the left one for those who don't use it.
  lean(index) {
    const p = this.get(index)
    if (!p) return null
    const [lx = 0, ly = 0, rx = 0, ry = 0] = p.axes, down = presses(p), right = Math.hypot(rx, ry) > .3, rests = performance.now() - (this.seen.get(index)?.aimed ?? -1e9) < AIMED, [ax, ay] = right ? [rx, ry] : rests ? [0, 0] : [lx, ly]
    return {
      x: Math.abs(lx) > .25 ? lx : 0, y: Math.abs(ly) > .35 ? ly > 0 && ly < .6 ? .4 : ly : 0,
      fire: down[RT] || down[RB], aim: Math.hypot(ax, ay) > .3 ? Math.atan2(ay, ax) : null
    }
  }

  rumble(index, strong, ms) {
    try { this.get(index)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .6 })?.catch?.(() => { }) } catch { }
  }
}

// ---- menus

const usable = panel => [...panel.querySelectorAll('button,input,a[href]')].filter(el => !el.disabled && el.getClientRects().length)
const apart = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1)

// To the closest thing in a direction.
export function wander(panel, x, y) {
  const list = usable(panel), now = document.activeElement, from = list.includes(now) ? now : last
  // The focus got lost, so first back to where it was.
  if (from !== now || !from) return land(list.includes(from) ? from : list.find(el => el.classList.contains('main')) ?? list[0])
  const a = from.getBoundingClientRect(), mid = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], [ax, ay] = mid(a)
  let best = null, least = Infinity
  for (const el of list) {
    if (el === from) continue
    const b = el.getBoundingClientRect(), [bx, by] = mid(b)
    const along = x ? (bx - ax) * x : (by - ay) * y, gap = x ? apart(a.left, a.right, b.left, b.right) : apart(a.top, a.bottom, b.top, b.bottom), off = x ? apart(a.top, a.bottom, b.top, b.bottom) : apart(a.left, a.right, b.left, b.right)
    // Something next to it is not below it.
    if (along < 4 || !gap && off) continue
    const far = gap + off * (x ? 5 : 1.5) + Math.abs(x ? by - ay : bx - ax) * .1
    if (far < least) { least = far; best = el }
  }
  // Into a row of choices one comes at the one that is on.
  if (y && best?.type === 'radio') best = list.find(el => el.name === best.name && el.checked) ?? best
  land(best)
}
let last = null
function land(el) {
  last = el
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
export function press(panel) {
  const el = document.activeElement
  if (usable(panel).includes(el)) el.click()
  else wander(panel, 0, 1)
}
