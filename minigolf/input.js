// One way to play for each device, and they all do the same: turn to where the
// ball should go, say how hard, and strike.
//   Fingers or mouse: drag anywhere to turn, pull back from the ball and let go.
//   Keys: arrows, and Space. Controller: left stick, and A.
// With a free camera the same things move that. Each player who plays at the same
// time has an own one of these, for a part of the screen, the keys, or controllers.
import { clamp } from './shared.js'
import { pads } from './wire.js'

// Two on one keyboard: which keys each one has.
const KEYS = {
  all: { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], fine: ['ShiftLeft', 'ShiftRight'], hit: ['Space', 'Enter'], high: ['KeyE', 'PageUp'], low: ['KeyQ', 'PageDown'], does: { KeyV: 'above', KeyR: 'read', KeyC: 'behind', KeyF: 'free', KeyZ: 'undo', Backspace: 'undo' } },
  left: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fine: ['ShiftLeft'], hit: ['Space'], high: ['KeyE'], low: ['KeyQ'], does: { KeyV: 'above', KeyR: 'read', KeyC: 'behind', KeyF: 'free', KeyZ: 'undo' } },
  right: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fine: ['ShiftRight'], hit: ['Enter'], high: ['PageUp'], low: ['PageDown'], does: { KeyO: 'above', KeyL: 'read', KeyK: 'behind', KeyM: 'free', Backspace: 'undo' } }
}

const curve = m => m * m * .75 + m * .25
export class Input {
  // on: turn(da), tilt(d), zoom(k), look(x, y), power(p), more(d), strike(),
  // pull({x, y} or null), key(what); ball(): where it is on the screen;
  // free(): whether one can aim now, roams(): whether the free camera is on,
  // fly(on, side, up) and gaze(da, dp) for that one.
  // own: inside(x, y) and area() which part of the screen, keys() 'all', 'left', 'right' or
  // null, pads() which controllers.
  constructor(layer, on, set, own = {}) {
    const { signal } = this.off_ = new AbortController(), addEventListener = (t, f) => globalThis.addEventListener(t, f, { signal })
    Object.assign(this, { layer, on, set, own: { inside: () => true, area: () => ({ y: 0, h: innerHeight }), keys: () => 'all', pads, ...own }, keys: new Set(), was: [], held: 0, ticks: {}, fingers: new Map(), pulling: null, quick: false, kind: 'mouse' })
    layer.addEventListener('pointerdown', e => { if (this.own.inside(e.clientX, e.clientY)) this.down(e) }, { signal }); layer.addEventListener('pointermove', e => this.move(e), { signal })
    for (const t of ['pointerup', 'pointercancel']) layer.addEventListener(t, e => this.up(e, t === 'pointercancel'), { signal })
    layer.addEventListener('contextmenu', e => e.preventDefault(), { signal })
    layer.addEventListener('wheel', e => { if (!this.own.inside(e.clientX, e.clientY)) return; e.preventDefault(); const d = clamp(e.deltaY, -80, 80); if (on.roams()) on.fly(-d * .012, 0, 0); else on.zoom(Math.exp(d * .0025)) }, { passive: false, signal })
    addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false))
    addEventListener('blur', () => { this.keys.clear(); this.fingers.clear(); this.cancel(); this.quick = false })
  }
  close() { this.cancel(); this.off_.abort() }
  cancel() { if (this.pulling) { this.pulling = null; this.on.pull(null) } }

  down(e) {
    if (e.button === 2 && this.pulling) { this.cancel(); return }
    this.kind = e.pointerType === 'touch' ? 'touch' : 'mouse'
    try { this.layer.setPointerCapture(e.pointerId) } catch { }
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (this.on.skip()) return
    if (this.on.roams()) { this.pinch = this.fingers.size > 1 ? this.wide() : 0; return }
    if (!this.on.free()) { this.quick = true; return }
    // A second finger means the camera, not a stroke.
    if (this.fingers.size > 1) { this.cancel(); this.pinch = this.wide(); return }
    const b = this.on.ball(), near = Math.max(e.pointerType === 'touch' ? 74 : 52, Math.min(innerWidth, innerHeight) * .11)
    if (e.button === 0 && Math.hypot(e.clientX - b.x, e.clientY - b.y) < near) { this.pulling = { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0 }; this.on.pull({ x: e.clientX, y: e.clientY, p: 0, a: 0 }) }
  }
  wide() { const [a, b] = [...this.fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  move(e) {
    const f = this.fingers.get(e.pointerId)
    if (!f) return
    const dx = e.clientX - f.x, dy = e.clientY - f.y
    f.x = e.clientX; f.y = e.clientY
    if (this.on.roams()) {
      // One finger looks around. Two move: together to the sides, apart to go on.
      if (this.fingers.size > 1) { const w = this.wide(); this.on.fly(this.pinch ? (w - this.pinch) * .018 : 0, -dx * .006, dy * .006); this.pinch = w }
      else this.on.gaze(dx * .0042 * this.set.sens, -dy * .0042 * this.set.sens * (this.set.flip ? -1 : 1))
      return
    }
    if (!this.on.free()) return
    if (this.fingers.size > 1) { const w = this.wide(); if (this.pinch) this.on.zoom(this.pinch / Math.max(20, w)); this.pinch = w; return }
    const p = this.pulling
    if (p) {
      if (p.id !== e.pointerId) return
      const x = f.x - p.x, y = f.y - p.y, l = Math.hypot(x, y), { y: top, h } = this.own.area(), room = clamp(Math.min(h * .36, top + h - p.y - 12), 110, 330)
      p.p = clamp((l - 14) / (room - 14), 0, 1)
      // Pulled aside it goes to the other side. Straight down stays straight.
      let a = l > 22 ? Math.atan2(-x, Math.max(y, 1e-3)) : 0
      a = Math.sign(a) * Math.max(0, Math.abs(a) - .07)
      p.a = clamp(a, -1.2, 1.2)
      this.on.pull({ x: f.x, y: f.y, p: p.p, a: p.a })
      return
    }
    const k = .0042 * this.set.sens
    this.on.turn(dx * k * (Math.abs(dx) < 2 ? .5 : 1)); this.on.tilt(dy * .004 * (this.set.flip ? -1 : 1))
  }
  up(e, lost) {
    this.fingers.delete(e.pointerId)
    if (!this.fingers.size) this.quick = false
    this.pinch = 0
    const p = this.pulling
    if (!p || p.id !== e.pointerId) return
    this.pulling = null
    const go = !lost && p.p > .015 && this.on.free()
    this.on.pull(null, go ? p : null)
  }

  key(e, down) {
    if (!this.on.playing() || e.target.matches?.('input')) return
    const c = e.code, mine = KEYS[this.own.keys()]
    if (!mine) return
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace', 'PageUp', 'PageDown'].includes(c)) e.preventDefault()
    if (down && !e.repeat) {
      if (Object.values(mine).some(l => Array.isArray(l) && l !== mine.fine && l.includes(c))) this.kind = 'keys'
      if (mine.hit.includes(c)) { if (this.on.roams()) this.on.key('free'); else if (!this.on.skip()) { if (this.on.free()) this.on.strike(); else this.quick = true } }
      const does = { ...mine.does, Escape: 'pause', KeyP: 'pause', Tab: 'card' }[c]
      if (does) this.on.key(does)
    }
    if (!down && mine.hit.includes(c)) this.quick = false
    if (down) this.keys.add(c); else this.keys.delete(c)
  }

  // Once for each picture. The same turn on a slow and on a fast screen.
  frame(dt) {
    const k = this.keys, mine = KEYS[this.own.keys()], has = n => +!!mine?.[n].some(c => k.has(c)), free = this.on.free()
    const kx = has('right') - has('left'), ky = has('up') - has('down'), fine = has('fine')
    if (this.on.roams()) { const v = dt * (fine ? 11 : 4); if (kx || ky || has('high') || has('low')) this.on.fly(ky * v, kx * v, (has('high') - has('low')) * v * .7); this.pad(dt, false); return }
    this.slide = kx || ky ? Math.min(1, (this.slide || 0) + dt * 1.6) : 0
    if (free && kx) this.on.turn(kx * dt * (fine ? .06 : .12 + 1.5 * this.slide ** 2) * this.set.sens)
    if (free && ky) this.on.more(ky * dt * (fine ? .07 : .12 + .6 * this.slide))
    this.pad(dt, free)
  }
  pad(dt, free) {
    const all = this.own.pads(), b = [], a = [0, 0, 0, 0]
    for (const p of all) { p.buttons.forEach((o, i) => { b[i] = Math.max(b[i] || 0, o.value) }); for (let i = 0; i < 4; i++) if (Math.abs(p.axes[i] || 0) > Math.abs(a[i])) a[i] = p.axes[i] }
    const was = this.was, hit = i => b[i] > .5 && !(was[i] > .5)
    this.was = b
    // A button that is still down from the menu does not count.
    if (!all.length || !this.on.playing()) { this.lone = true; return }
    if (this.lone) { if (b.some(v => v > .5)) return; this.lone = false }
    if (b.some(v => v > .5) || a.some(v => Math.abs(v) > .4)) this.kind = 'pad'
    if (hit(9)) return this.on.key('pause')
    if (this.on.roams()) {
      if (hit(0) || hit(1) || hit(10)) { this.on.key('free'); return }
      const D = this.set.dead, ax = v => Math.abs(v) < D ? 0 : Math.sign(v) * curve((Math.abs(v) - D) / (1 - D)), v = dt * 6
      this.on.fly(-ax(a[1]) * v, ax(a[0]) * v, ((b[7] || 0) - (b[6] || 0)) * v * .7); this.on.gaze(ax(a[2]) * dt * 2.4, -ax(a[3]) * dt * 1.7 * (this.set.flip ? -1 : 1))
      return
    }
    if (hit(10)) return this.on.key('free')
    if (hit(0) || hit(7)) { if (!this.on.skip()) { if (free && !this.back) this.on.strike(); else if (!free) this.held = 1 } }
    if (this.held && !(b[0] > .5 || b[7] > .5)) this.held = 0
    if (hit(3)) this.on.key('above')
    if (hit(2)) this.on.key('read')
    if (hit(8)) this.on.key('card')
    if (hit(11)) this.on.key('behind')
    if (hit(1)) this.on.key('back')
    const D = this.set.dead, axis = (x, y) => { const l = Math.hypot(x, y); if (l < D) return [0, 0]; const m = clamp((l - D) / (.96 - D), 0, 1); return [x / l * m, y / l * m] }
    let [x, y] = axis(a[0], a[1]), [rx, ry] = axis(a[2], a[3])
    // To aim and to set the power do not get in each other's way: a stick that
    // points mostly to one side does only that.
    const side = Math.abs(x) > Math.abs(y) * (this.lock === 'y' ? 1.8 : .75)
    this.lock = x || y ? side ? 'x' : 'y' : null
    if (side) y = 0; else x = 0
    const slow = b[6] > .3 ? .16 : 1
    this.push = Math.abs(x) > .95 ? Math.min(1, (this.push || 0) + dt / .8) : 0
    if (free) {
      if (x) this.on.turn(Math.sign(x) * curve(Math.abs(x)) * dt * (.75 + this.push) * slow * this.set.sens)
      if (y) this.on.more(-Math.sign(y) * curve(Math.abs(y)) * dt * .75 * slow)
      this.tick(b, 14, dt, () => this.on.turn(-.0045)); this.tick(b, 15, dt, () => this.on.turn(.0045))
      this.tick(b, 12, dt, () => this.on.more(.01)); this.tick(b, 13, dt, () => this.on.more(-.01))
      if (hit(5)) this.on.more(.1); if (hit(4)) this.on.more(-.1)
      // The other way to strike: pull the right stick back, and let it go.
      if (this.set.swing) {
        if (this.back && b[1] > .5) { this.back = 0; this.past = []; this.off = true }
        const m = !this.off && ry > 0 && Math.abs(ry) > Math.abs(rx) ? ry : 0
        if (this.off && Math.abs(ry) < .1) this.off = false
        this.past = [...(this.past || []), { at: performance.now(), m }].filter(o => performance.now() - o.at < 130)
        const top = Math.max(...this.past.map(o => o.m))
        if (this.back && m < .25) { this.on.power(this.back = top || this.back); this.back = 0; this.past = []; this.on.strike() }
        else if (m > .3 || this.back) { if (m >= .3) this.back = m; this.on.power(m) }
        if (this.back || m || this.off) { rx = ry = 0 }
      }
    } else this.back = 0
    this.on.look(rx, this.set.flip ? -ry : ry, dt)
  }
  tick(b, i, dt, f) {
    if (!(b[i] > .5)) { this.ticks[i] = 0; return }
    if (!this.ticks[i]) f()
    this.ticks[i] += dt
    if (this.ticks[i] > .38) { this.ticks[i] -= .045; f() }
  }
  get fast() { return this.quick || !!this.held }
}
// kind: what one plays with. A phone in the hands shakes itself, if it can.
export function shake(strong, ms, kind, list = pads()) {
  if (kind === 'touch') { try { navigator.vibrate?.(Math.round(ms * clamp(.3 + strong, .3, 1))) } catch { } return }
  for (const p of list) try { p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: Math.min(1, strong * 1.4) })?.catch?.(() => { }) } catch { }
}
