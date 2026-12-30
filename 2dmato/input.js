// One stick to aim and walk, buttons for the rest, and keys and mouse on a PC.
// Gamepads are in pads.js.
const DEAD = .12

export class Input {
  constructor(hud) {
    this.move = { x: 0, y: 0 }
    this.aim = null
    this.lean = null
    this.does = { walks: true, aims: true }
    this.padFire = this.mouseFire = false
    this.keys = new Set()
    this.mouse = null
    this.on = {}
    this.pads = [
      this.stick(hud.querySelector('#stick')),
      this.button(hud.querySelector('#walks'), () => this.swap('walks')),
      this.button(hud.querySelector('#aims'), () => this.swap('aims')),
      this.button(hud.querySelector('#shoot'), () => { this.padFire = true }, () => { this.padFire = false }),
      this.button(hud.querySelector('#weapon'), () => this.on.next?.(1)),
      this.button(hud.querySelector('#rope'), () => this.on.rope?.()),
      this.button(hud.querySelector('#jump'), () => this.on.jump?.())
    ]
    this.listen()
  }

  // Follows one finger from where it comes down until it goes up again,
  // wherever it goes meanwhile. The return value lets go of it.
  hold(el, { down, moved, up }) {
    let id = null
    const free = () => {
      id = null
      el.classList.remove('held')
      up?.()
    }
    el.addEventListener('pointerdown', e => {
      e.preventDefault()
      if (id !== null) return
      id = e.pointerId
      try { el.setPointerCapture(id) } catch { }
      el.classList.add('held')
      down(e)
    })
    if (moved) el.addEventListener('pointermove', e => { if (e.pointerId === id) moved(e) })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, e => { if (e.pointerId === id) free() })
    el.addEventListener('contextmenu', e => e.preventDefault())
    return free
  }

  // The stick walks, aims or both. Turning off the last one means the other.
  swap(what) {
    const other = what === 'walks' ? 'aims' : 'walks'
    this.does[what] = !this.does[what]
    if (!this.does[what]) this.does[other] = true
    this.show()
  }

  both() {
    this.does = { walks: true, aims: true }
    this.show()
  }

  show() { for (const k of ['walks', 'aims']) document.getElementById(k).setAttribute('aria-pressed', this.does[k]) }

  button(el, down, up) { return this.hold(el, { down, up }) }

  stick(el) {
    const knob = el.querySelector('.knob')
    const follow = e => {
      const box = el.getBoundingClientRect(), travel = (box.width - knob.offsetWidth) / 2 - 3
      const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2, far = Math.hypot(x, y)
      const m = Math.min(1, far / travel), ux = far ? x / far : 0, uy = far ? y / far : 0
      knob.style.transform = `translate(${ux * m * travel}px,${uy * m * travel}px)`
      this.lean = m > DEAD ? Math.atan2(uy, ux) : null
      // Straight up or down has no way to walk, and it takes a steep push to
      // dig down instead of ahead.
      const go = Math.min(1, Math.max(0, (m - DEAD) / .2))
      this.move = {
        x: Math.abs(ux) < .2 ? 0 : Math.sign(ux) * Math.min(1, Math.abs(ux) * 1.4) * go,
        y: (uy > 0 && uy < .6 ? Math.min(.4, uy) : uy) * go
      }
    }
    return this.hold(el, { down: follow, moved: follow, up: () => { knob.style.transform = ''; this.move = { x: 0, y: 0 }; this.lean = null } })
  }

  listen() {
    const screens = [document.getElementById('screen'), document.getElementById('panes')]
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input.text')) return
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.on.pause?.(); return }
      if (!this.on.active?.()) return
      if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'Space') this.on.jump?.()
      if (e.code.startsWith('Shift')) this.on.rope?.()
      if (e.code === 'KeyE') this.on.next?.(1)
      if (e.code === 'KeyQ') this.on.next?.(-1)
      if (/^Digit[1-9]$/.test(e.code)) this.on.slot?.(+e.code[5] - 1)
    })
    addEventListener('keyup', e => this.keys.delete(e.code))
    for (const screen of screens) {
      screen.addEventListener('contextmenu', e => e.preventDefault())
      screen.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY } })
      screen.addEventListener('mousedown', e => {
        if (!this.on.active?.()) return
        e.preventDefault()
        if (e.button === 0) this.mouseFire = true
        if (e.button === 2) this.on.rope?.()
      })
      screen.addEventListener('wheel', e => { if (this.on.active?.()) { e.preventDefault(); this.on.next?.(Math.sign(e.deltaY)) } }, { passive: false })
    }
    addEventListener('mouseup', e => { if (e.button === 0) this.mouseFire = false })
    addEventListener('blur', () => this.release())
  }

  release() {
    this.keys.clear()
    this.mouseFire = false
    for (const free of this.pads) free()
  }

  // What the player's worm is to do now. from: where it is on the screen. pad:
  // how a gamepad leans, if one plays along.
  read(into, from, pad) {
    const k = c => this.keys.has(c) ? 1 : 0
    const x = Math.min(1, k('KeyD') + k('ArrowRight')) - Math.min(1, k('KeyA') + k('ArrowLeft'))
    const y = Math.min(1, k('KeyS') + k('ArrowDown')) - Math.min(1, k('KeyW') + k('ArrowUp'))
    const walks = this.does.walks
    into.x = x || pad?.x || (walks ? this.move.x : 0)
    into.y = y || pad?.y || (walks ? this.move.y : 0)
    if (this.lean !== null && this.does.aims) this.aim = this.lean
    if (pad && pad.aim !== null) { this.aim = pad.aim; this.mouse = null }
    // With the stick, up is a way to aim. Jumping has its button.
    into.hop = !!y
    into.fire = this.padFire || this.mouseFire || !!pad?.fire
    if (this.mouse && !document.body.classList.contains('touch')) this.aim = Math.atan2(this.mouse.y - from.y, this.mouse.x - from.x)
    into.aim = this.aim
  }
}
