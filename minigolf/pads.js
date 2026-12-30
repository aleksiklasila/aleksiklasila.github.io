// The same as in 3dfps/pads.js, but it scrolls as well.
// The menu with a gamepad: the stick or the cross goes to the next button in
// that direction, A presses it, B goes back, LB and RB change the page.
import { pads } from './wire.js'

const SHOWN = 'button:not(:disabled),input,a[href]'
const mid = e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height } }

// The one that lies nearest in a direction, or null. All are { x, y, w, h }.
export function nearest(from, list, dx, dy) {
  let best = null, top = Infinity
  for (const o of list) {
    const x = o.x - from.x, y = o.y - from.y, on = x * dx + y * dy
    if (o === from || on < 4) continue
    // What is straight ahead comes first, also when it is wide.
    const off = dx ? Math.max(0, Math.abs(y) - (o.h + from.h) / 2 + 4) : Math.max(0, Math.abs(x) - (o.w + from.w) / 2 + 4)
    const v = on + off * 3 + (dx ? Math.abs(y) : Math.abs(x)) * .25
    if (v < top) { top = v; best = o }
  }
  return best
}

export class Menu {
  // on: root() what is open, back(), turn(±1), go()
  constructor(on) {
    this.on = on
    this.was = []
    this.at = null
    this.moved = this.pressed = -1e4
    // On a console the browser may move a pointer with the same gamepad. Then
    // that one is enough.
    addEventListener('mousemove', e => { if (e.isTrusted) this.moved = performance.now() })
    addEventListener('pointerdown', e => { if (e.isTrusted) { this.pressed = performance.now(); this.used(false) } }, true)
  }
  used(yes) { if (yes !== this.uses) { this.uses = yes; document.body.classList.toggle('pads', yes) } }

  frame(now) {
    const all = pads(), b = [], a = [0, 0]
    for (const p of all) { p.buttons.forEach((o, i) => { b[i] ||= o.value > .5 }); for (const i of [0, 1]) if (Math.abs(p.axes[i]) > Math.abs(a[i])) a[i] = p.axes[i] }
    const was = this.was, hit = i => b[i] && !was[i]
    this.was = b
    if (!all.length || !this.live) { this.live = !!all.length; this.dir = ''; return }
    // Someone waits for a button.
    if (this.grab) { const i = b.findIndex((v, n) => v && !was[n]); if (i >= 0) { const f = this.grab; this.grab = null; f(i) } return }
    const x = b[15] || a[0] > .6 ? 1 : b[14] || a[0] < -.6 ? -1 : 0, y = b[13] || a[1] > .6 ? 1 : b[12] || a[1] < -.6 ? -1 : 0, dir = y ? `0,${y}` : x ? `${x},0` : ''
    if (dir !== this.dir) { this.dir = dir; this.next = now + 40; this.first = true }
    if (dir && now >= this.next) {
      this.next = now + (this.first ? 360 : 110)
      this.first = false
      if (now - this.moved > 300) this.go(...dir.split(',').map(Number))
    }
    if (hit(0)) setTimeout(() => { if (performance.now() - this.pressed > 200) this.press() }, 90)
    if (hit(1)) this.on.back()
    if (hit(9)) this.on.go()
    if (hit(4)) this.on.turn(-1)
    if (hit(5)) this.on.turn(1)
    if ([1, 4, 5, 9].some(hit)) this.used(true)
  }

  list() { return [...this.on.root().querySelectorAll(SHOWN)].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden') }
  // The chosen one. After the page was drawn anew, what is in the same place.
  chosen(l) {
    const e = document.activeElement
    if (l.includes(e)) return e
    if (!this.at) return null
    return l.map(o => ({ o, m: mid(o) })).sort((p, q) => Math.hypot(p.m.x - this.at.x, p.m.y - this.at.y) - Math.hypot(q.m.x - this.at.x, q.m.y - this.at.y))[0]?.o
  }
  take(e) { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); this.at = mid(e) }

  go(dx, dy) {
    this.used(true)
    const l = this.list(), e = this.chosen(l)
    if (!e) { const f = l.find(o => o.matches('.main')) || l[0]; if (f) this.take(f); return }
    if (dx && e.type === 'range') {
      const s = +e.step, n = Math.max(1, Math.round((e.max - e.min) / s / 20))
      e.value = +e.value + dx * s * n
      e.dispatchEvent(new Event('input'))
      if (document.activeElement !== e) this.take(e)
      return
    }
    const spots = l.map(o => Object.assign(mid(o), { e: o })), from = spots.find(o => o.e === e), to = nearest(from, spots, dx, dy)
    // Text has nothing to choose, so it is scrolled.
    if (to) this.take(to.e); else if (!dy) this.take(e); else { for (const o of [this.on.root(), this.on.root().firstElementChild]) o?.scrollBy({ top: dy * 140 }) }
  }
  press() {
    const l = this.list(), e = this.chosen(l)
    this.used(true)
    if (!e || document.activeElement !== e) { const f = e || l.find(o => o.matches('.main')) || l[0]; if (f) this.take(f); return }
    this.at = mid(e)
    e.click()
  }
}
