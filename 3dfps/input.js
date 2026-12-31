// How people move, look and shoot. For phones: a stick that comes to the left
// thumb, the whole right side to look around, and buttons that also turn the
// view when the thumb moves on them, so that one can shoot and aim with the same
// thumb. Then keys and mouse, a gamepad, and turning the phone itself.
import { clamp, turn, yawTo } from './shared.js'
import { eye, tall } from './physics.js'
import { Tilt } from './tilt.js'
import { padMap, keyMap, stick, Look } from './binds.js'
import { pads, phone } from './wire.js'

// Where the buttons are at first: from the right (or left) edge and from the
// bottom to the middle, and how wide. In units of a phone that is 390 high.
export const LAYOUT = {
  fire: { x: 100, y: 122, s: 88 }, aim: { x: 44, y: 200, s: 62 }, jump: { x: 42, y: 64, s: 60 }, low: { x: 112, y: 42, s: 54 }, load: { x: 180, y: 50, s: 50 },
  swap: { x: 184, y: 116, s: 50 }, nade: { x: 170, y: 184, s: 50 }, stab: { x: 110, y: 216, s: 50 }, fire2: { x: 58, y: 236, s: 62, left: true }, stick: { x: 118, y: 112, s: 100, left: true }
}
// How far the thumb goes on the stick, in parts of its ring: where it begins to
// count, where one walks as fast as one can, runs, and where the run stays on.
export const STICK = { dead: .08, full: .6, run: .76, keep: .66, far: 1.3, lock: 1.75, drag: 1.05 }
export const unit = () => clamp(Math.min(innerWidth, innerHeight) / 390, .82, 1.45)
// How much an aid helps: slows the view on a target, follows it, pulls to it.
const HELP = [{ slow: 0, stay: 0, pull: 0 }, { slow: .25, stay: .25, pull: 1.6 }, { slow: .42, stay: .45, pull: 3 }, { slow: .55, stay: .7, pull: 5 }]

// The gamepads that are there. Browsers only tell of them once a button was pressed.


export class Input {
  // Without a layer for fingers only a gamepad counts: for all but the first of
  // those who share a screen. port: which gamepad, or nothing for any of them.
  constructor(layer, screen, set) {
    this.layer = layer
    this.screen = screen
    this.set = set
    this.yaw = 0; this.pitch = 0
    this.on = {}
    this.active = false
    this.fingers = new Map()
    this.held = {}
    this.stick = { x: 0, y: 0, id: null }
    this.aims = this.lows = this.runs = false
    this.once = {}
    this.pad = { was: [], x: 0, y: 0 }
    this.look = new Look()
    this.learn()
    this.zoom = 1
    this.slow = 1
    this.touch = !!layer && phone
    // Set where a controller plays: what a TV calls a touch is none.
    this.never = false
    this.pressedAt = -1e9
    if (!layer) return
    this.base = layer.querySelector('#stick')
    this.knob = this.base.querySelector('b')
    this.lock = layer.querySelector('#lock')
    this.fingersOn()
    this.keysOn()
  }

  // What the buttons and keys do, from the settings.
  learn() {
    this.map = padMap(this.set.buttons, this.set.own)
    this.codes = {}
    for (const [k, l] of Object.entries(keyMap(this.set.keys))) for (const c of l) this.codes[c] = k
    this.down = {}
  }

  // After a new start or a pause nothing is pressed.
  rest() {
    this.down = {}; this.fingers.clear(); this.held = {}; this.once = {}
    this.padRuns = this.mouseAim = false
    this.aims = this.lows = this.runs = false
    // What was pressed in the menu does not count in the match.
    this.pad = { ...this.pad, was: Array(17).fill(true), x: 0, y: 0, fire: false, aim: false }
    this.look.held = 0
    if (!this.layer) return
    this.letGo()
    for (const b of this.layer.querySelectorAll('.held')) b.classList.remove('held')
    this.show()
  }
  show() {
    if (!this.layer) return
    this.layer.querySelector('[data-b=aim]').classList.toggle('on', this.aims)
    this.layer.querySelector('[data-b=low]').classList.toggle('on', this.lows)
    this.lock.classList.toggle('on', this.runs)
  }

  // ---- fingers

  place() {
    if (!this.layer) return
    const u = unit(), own = this.set.layout || {}, flip = this.set.hand === 'left'
    for (const [k, d] of Object.entries(LAYOUT)) {
      const el = k === 'stick' ? this.base : this.layer.querySelector(`[data-b=${k}]`), o = { ...d, ...own[k] }, left = !!d.left !== flip, size = o.s * u * (k === 'stick' ? this.set.reach : 1)
      // Safe areas count, or a button would be under the notch.
      el.style.cssText = `width:${size}px;height:${size}px;bottom:calc(${o.y * u - size / 2}px + env(safe-area-inset-bottom));${left ? 'left' : 'right'}:calc(${o.x * u - size / 2}px + env(safe-area-inset-${left ? 'left' : 'right'}))`
    }
    this.layer.style.setProperty('--see', this.set.opacity)
    this.layer.querySelector('[data-b=fire2]').hidden = !this.set.fire2
    this.letGo()
  }

  fingersOn() {
    const l = this.layer
    // Without this Safari scrolls, zooms or selects.
    for (const t of ['touchstart', 'touchmove', 'touchend']) l.addEventListener(t, e => { if (this.active && e.cancelable) e.preventDefault() }, { passive: false })
    for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => { if (this.active || t === 'gesturestart') e.preventDefault() })
    l.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !this.active || this.never) return
      if (!this.touch) { this.touch = true; this.on.touch?.() }
      const el = e.target.closest('[data-b]'), b = el?.dataset.b, side = e.clientX < innerWidth * .44 !== (this.set.hand === 'left')
      const f = { b, el, x: e.clientX, y: e.clientY, t: e.timeStamp, stick: !b && side }
      if (f.stick && this.stick.id !== null) f.stick = false
      this.fingers.set(e.pointerId, f)
      // Fingers are followed also over other buttons and past the edge.
      try { l.setPointerCapture(e.pointerId) } catch { }
      if (b) { el.classList.add('held'); this.press(b, true) }
      if (f.stick) this.take(e)
    })
    l.addEventListener('pointermove', e => {
      const f = this.fingers.get(e.pointerId)
      if (!f) return
      if (f.stick) return this.push(e.clientX, e.clientY)
      const dx = e.clientX - f.x, dy = e.clientY - f.y, dt = Math.max(1, e.timeStamp - f.t)
      f.x = e.clientX; f.y = e.clientY; f.t = e.timeStamp
      this.swipe(dx, dy, dt)
    })
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) l.addEventListener(t, e => {
      const f = this.fingers.get(e.pointerId)
      if (!f) return
      this.fingers.delete(e.pointerId)
      if (f.stick) this.letGo()
      if (f.b && ![...this.fingers.values()].some(o => o.b === f.b)) { f.el.classList.remove('held'); this.press(f.b, false) }
    })
  }

  press(b, down) {
    if (b === 'fire' || b === 'fire2') { this.held[b] = down; if (down) { this.runs = false; this.show() } }
    else if (b === 'aim') {
      if (this.set.aim === 'hold') this.aims = down
      else if (down) this.aims = !this.aims
      if (down) { this.runs = false; this.pulls = .22 }
    } else if (b === 'low') { if (down) { this.lows = !this.lows; this.runs = false; this.lowAt = performance.now() } }
    else if (b === 'jump') { if (down) { const up = !this.lows || this.slides; this.lows = false; if (up) this.once.jump = true } this.held.jump = down }
    else if (down) this.once[b] = true
    this.show()
    if (down && this.set.shakes) navigator.vibrate?.(8)
  }

  // The stick is where the thumb comes down, or always in one place.
  take(e) {
    const s = this.stick, box = this.base.getBoundingClientRect()
    s.id = e.pointerId
    s.r = box.width / 2
    if (this.runs) { this.runs = false; this.show() }
    this.home ??= { x: box.left + s.r, y: box.top + s.r }
    s.cx = this.home.x; s.cy = this.home.y
    if (this.set.stick !== 'fixed') { s.cx = clamp(e.clientX, s.r * .8, innerWidth - s.r * .8); s.cy = clamp(e.clientY, s.r, innerHeight - s.r * .8) }
    this.base.classList.add('held')
    this.push(e.clientX, e.clientY)
  }
  push(x, y) {
    const s = this.stick, floats = this.set.stick !== 'fixed'
    let dx = x - s.cx, dy = y - s.cy
    // It comes along when the thumb goes too far, so that the way back is short,
    // but not ahead: there it runs.
    if (floats) {
      const far = s.r * STICK.drag
      if (Math.abs(dx) > far) s.cx += dx - Math.sign(dx) * far
      if (dy > far) s.cy += dy - far
      dx = x - s.cx; dy = y - s.cy
    }
    const len = Math.hypot(dx, dy), t = clamp((len / s.r - STICK.dead) / (STICK.full - STICK.dead), 0, 1)
    // It moves off at once, not at a crawl.
    const m = t && .25 + .75 * t
    s.x = len ? dx / len * m : 0; s.y = len ? -dy / len * m : 0
    // A little less is enough to go on running than to begin with it.
    s.runs = Math.abs(dx) < -dy && -dy > s.r * (this.set.sprint ? s.runs ? STICK.keep : STICK.run : STICK.far)
    s.locks = -dy > s.r * STICK.lock && Math.abs(dx) < -dy * .8
    const shown = Math.min(len, s.r) / (len || 1)
    this.base.style.transform = `translate(${s.cx - this.home.x}px,${s.cy - this.home.y}px)`
    this.knob.style.transform = `translate(${dx * shown}px,${dy * shown}px)`
    this.base.classList.toggle('runs', s.runs)
    this.lock.classList.toggle('near', s.locks)
    this.lock.style.transform = `translate(${s.cx}px,${s.cy - s.r * (STICK.lock + .25)}px) translate(-50%,-50%)`
  }
  letGo() {
    const s = this.stick
    if (s.id !== null && s.locks) { this.runs = true; this.show() }
    Object.assign(s, { id: null, x: 0, y: 0, runs: false, locks: false })
    this.base.classList.remove('held', 'runs')
    this.lock.classList.remove('near')
    this.base.style.transform = this.knob.style.transform = ''
    this.home = null
  }

  // Slow moves of the thumb are finer, quick ones turn farther.
  swipe(dx, dy, dt) {
    const v = Math.hypot(dx, dy) / dt / unit(), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
    const curve = this.set.curve ? .72 + .28 * ease(v / .4) + .85 * ease((v - .7) / 2.2) : 1
    const k = .006 * this.set.sens * curve * this.fine() * this.slow / unit()
    this.turn(-dx * k, -dy * k * .78)
    this.moved = performance.now()
  }
  fine() { return this.zoom > 1.02 ? this.set.adsSens / this.zoom ** .9 : 1 }
  turn(a, b) { this.yaw += a; this.pitch = clamp(this.pitch + (this.set.invert ? -b : b), -1.5, 1.5) }

  // ---- the phone itself

  // Has to be asked for again after each start of the page, and iPhones only let
  // one ask when something was tapped. False if it does not work.
  async tilt() {
    if (this.tilting || this.set.gyro === 'off') return true
    if (!window.DeviceMotionEvent) return false
    try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') return false } catch { return false }
    if (this.tilting) return true
    this.tilting = true
    const tilt = new Tilt()
    let last = 0
    this.feels = false
    addEventListener('devicemotion', e => {
      const dt = last ? clamp((e.timeStamp - last) / 1000, 0, .05) : 0
      last = e.timeStamp
      const t = tilt.turn(e.rotationRate, e.accelerationIncludingGravity, window.orientation ?? screen.orientation?.angle ?? 0, dt)
      if (!t) return
      this.feels = true
      if (!this.active || this.set.gyro === 'off' || this.set.gyro === 'aim' && this.zoom < 1.05) return
      // A bit more than the phone was turned, or one would have to turn around.
      const k = 1.5 * this.set.gyroSens * this.slow / Math.max(1, this.zoom * .6)
      this.yaw += t.left * k; this.pitch = clamp(this.pitch + (this.set.tiltInvert ? -t.up : t.up) * k, -1.5, 1.5)
    })
    // Phones without the sensor say nothing, or nothing of use.
    setTimeout(() => { if (!this.feels) this.on.deaf?.() }, 2500)
    return true
  }

  // ---- keys, mouse, gamepad

  // A key or a button of the mouse. False if it means nothing.
  key(code, on) {
    const what = this.codes[code], o = this.once
    if (!what) return false
    this.down[code] = on
    if (what === 'score') this.on.table?.(on)
    if (!on) return true
    if (what === 'load' || what === 'nade' || what === 'stab' || what === 'swap' || what === 'jump') o[what] = true
    else if (what === 'pause') this.on.pause?.()
    else if (/^gun/.test(what)) o.slot = what[3] - 1
    else if (what === 'aim' && this.set.mouseTap) this.mouseAim = !this.mouseAim
    else if (what === 'low' && this.set.lowTap) { this.lows = !this.lows; this.lowAt = performance.now() }
    if (what === 'jump' && this.set.lowTap && this.lows && !this.slides) { this.lows = false; o.jump = false }
    return true
  }
  // Whether something is held on the keys or the mouse.
  does(what) { for (const c in this.down) if (this.down[c] && this.codes[c] === what) return 1; return 0 }

  keysOn() {
    const typing = e => e.target.closest?.('input')
    addEventListener('keydown', e => {
      if (!this.active || typing(e) || !this.codes[e.code]) return
      // Not the menus of the browser, and no scrolling.
      if (!e.metaKey) e.preventDefault()
      if (e.repeat) return
      this.typed = true
      this.key(e.code, true)
    })
    addEventListener('keyup', e => this.key(e.code, false))
    addEventListener('blur', () => { this.down = {} })
    // The layer for fingers is above the picture, so both can be clicked.
    for (const el of [this.screen, this.layer]) el.addEventListener('mousedown', e => {
      if (!this.active || this.touch && !matchMedia('(pointer: fine)').matches) return
      if (this.touch) { this.touch = false; this.on.touch?.() }
      e.preventDefault()
      if (document.pointerLockElement !== this.screen) { this.capture(); return }
      this.typed = true
      this.key('Mouse' + e.button, true)
    })
    // The buttons at the side would leave the page.
    addEventListener('mouseup', e => { if (this.active && e.button > 2) e.preventDefault(); this.key('Mouse' + e.button, false) })
    addEventListener('mousemove', e => {
      if (!this.active || document.pointerLockElement !== this.screen || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return
      const k = .0021 * this.set.mouse * (this.zoom > 1.02 ? this.set.adsSens / this.zoom : 1)
      this.turn(-e.movementX * k, -e.movementY * k)
    })
    addEventListener('wheel', e => { if (this.active && document.pointerLockElement) this.once.wheel = e.deltaY > 0 ? 'next' : 'prev' }, { passive: true })
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.active && this.locked) this.on.pause?.(); this.locked = !!document.pointerLockElement })
  }
  // The bare moves of the mouse, without what the system adds to them, where the
  // browser can do that.
  async capture() {
    if (document.pointerLockElement === this.screen) return
    if (!this.plain) try { return await this.screen.requestPointerLock({ unadjustedMovement: true }) } catch (e) { if (e?.name !== 'NotSupportedError') return; this.plain = true }
    try { await this.screen.requestPointerLock() } catch { }
  }

  // The gamepad of this one.
  mine() {
    const all = pads()
    return this.port === undefined ? all.find(g => g.buttons.some(b => b.pressed)) || all.find(g => g.index === this.last) || all[0] : all.find(g => g.index === this.port)
  }
  gamepad(dt) {
    const p = this.mine(), o = this.pad, set = this.set, map = this.map
    o.x = o.y = 0
    if (!p) { o.fire = o.aim = false; this.padRuns = false; return }
    o.id = p.id
    // A trigger counts early, and lets go a little later than it began.
    const b = p.buttons.map((v, i) => v.value > (o.was[i] ? .12 : .2) || v.pressed && i !== 6 && i !== 7)
    if (this.last !== p.index) { this.last = p.index; o.was = b }
    const was = o.was, on = k => map[k].some(i => b[i]), hit = k => map[k].some(i => b[i] && !was[i]), [L, R] = set.swapSticks ? [2, 0] : [0, 2]
    const go = stick(p.axes[L], p.axes[L + 1], set.dead)
    o.x = go.x * go.m; o.y = -go.y * go.m
    const v = this.look.turn(p.axes[R], p.axes[R + 1], set.dead, set.curveOf, dt, this.zoom > 1.02 || !!this.target), k = dt * set.sens * this.fine() * this.slow
    if (v.m) { this.turn(-v.x * k, -v.y * k); this.moved = performance.now() }
    // Both sticks pause too: the browser of an Xbox may keep the menu button.
    if (hit('pause') || b[10] && b[11] && !(was[10] && was[11])) { o.was = b; this.padRuns = false; this.on.pause?.(); return }
    if (hit('jump')) { if (this.lows && !this.slides) this.lows = false; else { this.lows = false; this.once.jump = true } }
    this.held.jumpPad = on('jump')
    if (hit('low')) { this.lows = !this.lows; this.lowAt = performance.now() }
    for (const a of ['load', 'swap', 'nade', 'stab']) if (hit(a)) this.once[a] = true
    for (const n of [0, 1, 2]) if (hit('gun' + (n + 1))) this.once.slot = n
    // Runs as long as the stick is pushed ahead.
    if (hit('run')) { this.padRuns = !this.padRuns; if (this.padRuns && this.lows && !this.slides) this.lows = false }
    if (o.y < .55) this.padRuns = false
    if (on('score') !== !!o.score) { o.score = on('score'); this.on.table?.(o.score) }
    for (const [i, by] of [[14, -1], [15, 1]]) if (b[i] && !was[i]) this.on.pick?.(by)
    if (hit('aim')) { this.pulls = .22; this.padRuns = false }
    if (set.padTap) { if (hit('aim')) o.taps = !o.taps } else o.taps = false
    o.fire = on('fire'); o.aim = set.padTap ? o.taps : on('aim')
    o.used ||= b.some(v => v) || !!(v.m || go.m)
    if (b.some(v => v)) this.pressedAt = performance.now()
    o.was = b
  }
  rumble(much, time) {
    if (!this.set.shakes || !this.pad.used || this.last === undefined) return
    try { pads().find(g => g.index === this.last)?.vibrationActuator?.playEffect('dual-rumble', { duration: time, strongMagnitude: much, weakMagnitude: Math.min(1, much * 1.5) })?.catch?.(() => { }) } catch { }
  }

  // ---- help with aiming, for thumbs only

  assist(f, p, dt) {
    const h = HELP[this.set.assist], thumbs = this.touch || this.pad.used
    this.slow = 1
    this.target = null
    if (!thumbs || !p.alive) return
    const y = p.y + eye(p), w = f.gun(p), pitch = this.pitch + p.ky, yaw = this.yaw + p.kx
    let best = null, top = Infinity
    for (const q of f.soldiers) {
      if (!q.alive || !f.foes(p, q)) continue
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz)
      if (d > 90 || d < .3) continue
      const a = turn(yaw, yawTo(dx, dz)), h = tall(q) * (q.size || 1), low = Math.atan2(q.y + h * .3 - y, d), high = Math.atan2(q.y + h - .15 - y, d), b = pitch < low ? low - pitch : pitch > high ? high - pitch : 0
      const size = Math.atan2(.42, d), off = Math.hypot(a * Math.cos(pitch), b)
      if (off < size * 2.2 + .045 && off < top) { top = off; best = { q, a, b, d, off, size } }
    }
    if (best) {
      const { q } = best, now = performance.now()
      if (this.seenId !== q.id || now - this.seenAt > 110) { this.seenId = q.id; this.seenAt = now; this.sees = f.world.sees(p.x, y, p.z, q.x, q.y + tall(q) * .7, q.z) || f.world.sees(p.x, y, p.z, q.x, q.y + tall(q) - .15, q.z) }
      if (!this.sees) best = null
    }
    if (!best) { this.follow = null; return }
    this.target = best.q
    const { q, a, b, d, off, size } = best, close = 1 - clamp((off - size) / (size * 1.2 + .045), 0, 1)
    this.slow = 1 - h.slow * close
    // Goes along with someone who moves, but only while the thumbs do something.
    const at = yawTo(q.x - p.x, q.z - p.z), busy = this.stick.id !== null || this.pad.x || this.pad.y || this.held.fire || this.held.fire2 || this.pad.fire || performance.now() - (this.moved || 0) < 160
    if (this.follow?.id === q.id && busy) { const m = turn(this.follow.at, at); if (Math.abs(m) < .12) this.yaw += m * h.stay * close }
    this.follow = { id: q.id, at }
    // The moment the sights come up, or a trigger is held: a gentle pull.
    this.pulls = Math.max(0, (this.pulls || 0) - dt)
    const pull = h.pull * (this.pulls > 0 && !w.melee ? 2.4 : this.held.fire || this.held.fire2 || this.pad.fire ? .8 : 0) * close
    if (pull) { const k = 1 - Math.exp(-pull * dt); this.yaw += Math.sign(a) * Math.max(0, Math.abs(a) - size * .35) * k; this.pitch = clamp(this.pitch + b * k, -1.5, 1.5) }
  }

  // ---- all of it together, for one step of the game

  want(f, p) {
    const o = this.once, s = this.stick, w = f.gun(p), does = k => this.does(k)
    let x = s.x + this.pad.x + does('right') - does('left'), z = s.y + this.pad.y + does('ahead') - does('back')
    if (this.runs) { if (z < -.2) { this.runs = false; this.show() } else z = 1 }
    let fire = !!(this.held.fire || this.held.fire2 || does('fire') || this.pad.fire), aim = !!(this.aims || (this.set.mouseTap ? this.mouseAim : does('aim')) || this.pad.aim)
    const thumb = this.held.fire || this.held.fire2
    // With a scope: hold to look through it, let go to shoot.
    if (w.scope && this.touch && this.set.release && !aim) {
      if (thumb) { this.scoping = true; aim = true; fire = false }
      else if (this.scoping) {
        aim = true
        if (p.aim > .88 && p.wait <= 0) { fire = true; this.after = .12 }
        else if ((this.after ?? 0) <= 0 && p.aim < .5) this.scoping = false
        if (p.wait > 0) { this.after -= 1 / 60; if (this.after <= 0) this.scoping = false }
      }
    } else this.scoping = false
    if (this.set.sights && this.touch && thumb && !w.scope && !w.melee && w.pellets === 1) aim = true
    // Shoots by itself when someone is in the sights.
    if (this.set.shooting === 'auto' && this.touch && this.onTarget && (!w.scope || p.aim > .9) && (w.auto || Math.floor(performance.now() / 90) % 2)) fire = true
    this.slides = p.slide > 0
    const run = this.runs || s.runs || does('run') || this.padRuns || this.set.padSprint && this.pad.y > .92
    const want = {
      x, z, yaw: this.yaw, pitch: this.pitch, jump: !!o.jump || p.climbs && !!(this.held.jump || this.held.jumpPad || does('jump')), low: this.lows || !this.set.lowTap && !!does('low'),
      sprint: !!run && !aim, fire, aim, load: !!o.load, throws: !!o.nade, stab: !!o.stab, swap: o.slot ?? (o.wheel || (o.swap ? 'swap' : undefined))
    }
    if (want.swap === 'swap') want.swap = p.held === 0 ? Math.min(1, p.guns.length - 1) : 0
    if (want.swap !== undefined || !p.alive) { this.aims = this.mouseAim = this.pad.taps = false; this.show() }
    if (this.lows && run && z > .9 && !(p.slide > 0) && performance.now() - (this.lowAt || 0) > 350) { this.lows = false; this.show() }
    this.once = {}
    return want
  }
}
