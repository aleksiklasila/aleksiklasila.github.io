// Edge on an Xbox. A controller begins as a mouse there: the right stick zooms,
// B goes back, and a game hears little or nothing of it. Only whoever holds it
// can change that, so this asks for it, notices when it is a mouse again, and
// keeps B and the zoom from ending a round.
import { mouse, A } from './pads.js'
import { tv, maybe, plays, raw, pads, keyPad, keyOf } from './wire.js'

const WINDOW = 1200, ENOUGH = 4, LEAVE = 3000
export class Tv {
  // on: round(), whether one goes on or gets set up. playing(). lost(), the
  // controller is a mouse again. done(), it can go on. leaving(), B was pressed
  // where it would leave the page.
  constructor(root, on) {
    this.root = root
    this.on = on
    this.signs = []
    this.wanted = this.skipped = false
    this.asked = this.tried = -1e9
    this.heard = []
    const $ = s => root.querySelector(s)
    this.steps = [$('#setupFull'), $('#setupMode')]
    this.seen = $('#setupPads')
    this.about = $('#setupAbout')
    $('#setupFullButton').addEventListener('click', () => this.full(true))
    this.says = $('#setupSays')
    this.skip = $('#setupSkip')
    this.skip.addEventListener('click', () => { this.skipped = true; this.close(true) })
    $('#setupClose').addEventListener('click', () => this.close())
    this.watch()
  }

  get open() { return !this.root.hidden }

  // Whether it has to be set up before a round. then: what comes after it.
  asks(then) {
    if (this.sure || this.skipped || !(tv || maybe && !plays())) return false
    this.show(false, then)
    return true
  }
  show(again = false, then = null) {
    if (this.open) return
    this.then = then
    this.again = again
    this.sure = false
    this.root.hidden = false
    this.root.querySelector('h2').textContent = again ? 'The controller is a mouse again' : 'Set up the controller'
    this.root.querySelector('#setupFullButton').focus({ preventScroll: true })
    this.tick()
  }
  // yes: it can go on, as the gamepad is one, or as somebody wants it so.
  close(yes) {
    this.root.hidden = true
    this.signs = []
    const { then } = this
    this.then = null
    if (yes) plays(this.sure || pads().length && !this.typed ? 'pad' : maybe ? 'other' : '')
    this.on.done(yes)
    if (yes) then?.()
  }

  // ---- what kind of controller it is now

  // Signs of a mouse. A few of them at once are no accident.
  sign(weight) {
    const now = performance.now()
    this.pointed = now
    this.signs = this.signs.filter(s => now - s.at < WINDOW)
    this.signs.push({ at: now, weight })
    if (!tv || this.skipped || this.open || this.signs.reduce((n, s) => n + s.weight, 0) < ENOUGH || !this.on.round()) return
    this.sure = false
    this.on.lost()
    this.show(true)
  }

  // A button went down. That it did not click as well proves the mode.
  press(b) {
    const at = performance.now()
    this.full()
    if (b !== A) return
    setTimeout(() => { if (this.pointed > at - 250) return; this.sure = true; if (this.open) this.close(true) }, 220)
  }

  watch() {
    const passive = { capture: true, passive: false }
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) { this.note('mouse moves'); this.sign(.5) } }, true)
    addEventListener('pointerdown', e => { if (!e.isTrusted) return; this.note(`${e.pointerType || 'pointer'} click`); this.sign(1); this.hold() }, true)
    // The right stick: zooming stays off everywhere, scrolling while playing.
    addEventListener('wheel', e => {
      this.note(e.ctrlKey ? 'zoom' : 'wheel')
      if (!tv && !this.open) return
      if (e.cancelable && (e.ctrlKey || this.on.playing())) e.preventDefault()
      // The wheel of a real mouse changes the weapon. This is none.
      if (this.on.playing() && !this.skipped) e.stopImmediatePropagation()
      this.sign(e.ctrlKey ? 2 : 1)
    }, passive)
    for (const type of ['gesturestart', 'gesturechange']) addEventListener(type, e => e.preventDefault(), passive)
    visualViewport?.addEventListener('resize', () => { if (visualViewport.scale > 1.02) { this.note('zoomed'); this.sign(2) } })
    for (const [type, down] of [['keydown', true], ['keyup', false]]) addEventListener(type, e => {
      const n = keyOf(e), back = /^(BrowserBack|GoBack|Navigation)/.test(e.key)
      // Never what somebody types.
      if (e.key?.length > 1) this.note(`key ${e.key} ${e.keyCode}`); else if (e.isTrusted && n < 0) this.typed = true
      if (n >= 0) keyPad.key(n, down)
      if (n >= 0 || back) { e.preventDefault(); e.stopImmediatePropagation() }
      // In a round nothing is left for the browser.
      else if (tv && (this.on.playing() || e.key === 'Backspace') && !e.target.matches?.('input.text')) e.preventDefault()
    }, true)
    // Whatever takes the page away, the controller should be one on return.
    for (const type of ['focus', 'pageshow']) addEventListener(type, () => mouse())
    addEventListener('blur', () => { keyPad.down.clear(); if (tv) setTimeout(() => { if (!document.hasFocus() && this.on.playing()) { this.note('blur'); this.on.lost() } }, 400) })
    addEventListener('beforeunload', e => { if (tv && this.on.round()) e.preventDefault() })
    addEventListener('popstate', e => this.back(e))
  }

  // ---- B

  // One step more to go back. Going back to where nobody pressed anything
  // skips it, so it is made right after a press.
  hold() { if (tv && !history.state?.hold) history.pushState({ hold: true }, '') }
  back(e) {
    if (!tv || e.state?.hold) return
    this.note('back')
    const now = performance.now()
    if (!this.on.round() && !this.open) {
      if (now - this.asked < LEAVE) return history.back()
      this.asked = now
      this.on.leaving()
    }
    history.forward()
  }

  // ---- full screen

  // Without the bars of the browser there is less to end up in. Edge may want
  // a click for it, so it is tried again at later presses.
  full(asked = false) {
    if (!tv && !this.open) return
    this.wanted ||= asked
    if (!this.wanted || document.fullscreenElement || !asked && performance.now() - this.tried < LEAVE) return
    this.tried = performance.now()
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => navigator.keyboard?.lock?.()).catch(() => { })
  }

  // ---- on screen

  note(what) { if (this.heard.at(-1) !== what) this.heard = [...this.heard, what].slice(-4) }

  // Once a frame, while it is open.
  tick(list = []) {
    if (!this.open) return
    this.steps[0].classList.toggle('did', !!document.fullscreenElement)
    // Each controller that is heard, with its sticks and whether it is pressed.
    while (this.seen.children.length > list.length) this.seen.lastChild.remove()
    list.forEach((p, k) => {
      let el = this.seen.children[k]
      if (!el) {
        this.seen.append(el = document.createElement('li'))
        el.append(document.createElement('i'), document.createElement('i'), document.createElement('span'))
      }
      el.classList.toggle('on', p.down)
      el.lastChild.textContent = `Controller ${p.index + 1}`
      for (const [n, x, y] of [[0, p.axes[0], p.axes[1]], [1, p.axes[2], p.axes[3]]]) el.children[n].style.setProperty('--at', `${(x || 0) * 8}px ${(y || 0) * 8}px`)
    })
    const pointed = performance.now() - this.pointed < 4000, says = list.length ? pointed ? 'The game hears the controller, but the browser also makes a mouse of it. Do step 2, or play anyway.' : 'The game hears the controller. Press A to go on.' : pointed ? 'So far the browser only makes a mouse of it.' : 'No controller heard yet.', skip = list.length ? 'Play anyway' : 'Skip, I use touch or a mouse'
    if (this.says.textContent !== says) this.says.textContent = says
    if (this.skip.textContent !== skip) this.skip.textContent = skip
    // For telling what an Xbox does, if this does not help.
    const text = [document.getElementById('version').textContent, `${innerWidth}×${innerHeight} ×${devicePixelRatio}`, navigator.userAgent.replace(/^Mozilla\/5\.0 /, ''), `touch ${navigator.maxTouchPoints}`, raw().map(p => `${p.mapping || 'other'} ${p.buttons.length}/${p.axes.length} ${p.id}`).join(', ') || 'getGamepads empty', 'gamepadInputEmulation' in navigator ? navigator.gamepadInputEmulation : '', ...this.heard].filter(Boolean).join(' · ')
    if (this.about.textContent !== text) this.about.textContent = text
  }
}
