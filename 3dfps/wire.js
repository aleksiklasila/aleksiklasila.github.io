// What a browser makes of a controller. Most give a list of buttons and sticks
// in one order. Some use another order, some send keys instead, and the one of
// an Xbox makes a mouse of it until one tells it not to.
const agent = `${navigator.userAgent} ${navigator.userAgentData?.platform || ''}`
export const far = /\bxbox\b|playstation/i.test(agent) || 'gamepadInputEmulation' in navigator || new URLSearchParams(globalThis.location?.search).has('tv')
// Only these have a screen for thumbs for sure. Others may say that they have
// one, also a TV.
export const phone = !far && (/android|iphone|ipad|ipod|mobile/i.test(agent) || /mac/i.test(agent) && navigator.maxTouchPoints > 1)

const button = v => typeof v === 'object' ? v : { value: v, pressed: v > .5 }
// Everything in the usual order: A B X Y LB RB LT RT View Menu, the sticks
// pushed in, up down left right. Axes: left stick, right stick.
export function usual(g) {
  if (g.mapping === 'standard') return g
  const a = g.axes, b = [...g.buttons].map(button), out = { index: g.index, id: g.id, connected: true, mapping: '', vibrationActuator: g.vibrationActuator }
  // The triggers lie between the sticks, and the cross counts as a stick.
  if (a.length >= 8 && b.length < 16) {
    const pull = v => button(Math.max(0, (v + 1) / 2 * (v !== 0))), cross = v => button(v ? 1 : 0), [A, B, X, Y, LB, RB, view, menu, , L, R] = b, none = button(0)
    const home = b.length < 11
    return { ...out, axes: [a[0], a[1], a[3], a[4]], buttons: [A, B, X, Y, LB, RB, pull(a[2]), pull(a[5]), view || none, menu || none, (home ? b[8] : L) || none, (home ? b[9] : R) || none, cross(a[7] < -.5), cross(a[7] > .5), cross(a[6] < -.5), cross(a[6] > .5)] }
  }
  while (b.length < 16) b.push(button(0))
  return { ...out, axes: [0, 1, 2, 3].map(i => a[i] || 0), buttons: b }
}

// Keys that a browser sends for a controller, with their numbers: from 195 on.
const KEYS = ['A', 'B', 'X', 'Y', 'RightShoulder', 'LeftShoulder', 'LeftTrigger', 'RightTrigger', 'DPadUp', 'DPadDown', 'DPadLeft', 'DPadRight', 'Menu', 'View', 'LeftThumbstick', 'RightThumbstick', 'LeftThumbstickUp', 'LeftThumbstickDown', 'LeftThumbstickRight', 'LeftThumbstickLeft', 'RightThumbstickUp', 'RightThumbstickDown', 'RightThumbstickRight', 'RightThumbstickLeft']
const PLACE = [0, 1, 2, 3, 5, 4, 6, 7, 12, 13, 14, 15, 9, 8, 10, 11], WAY = [[1, -1], [1, 1], [0, 1], [0, -1], [3, -1], [3, 1], [2, 1], [2, -1]]
export const keyOf = e => {
  const n = KEYS.indexOf(/^Gamepad(.+)/.exec(e.key || '')?.[1] ?? '')
  return n >= 0 ? n : e.keyCode >= 195 && e.keyCode <= 218 ? e.keyCode - 195 : -1
}
// A controller made of such keys.
export class KeyPad {
  constructor() { this.down = new Set(); this.seen = false }
  key(n, on) { this.seen = true; if (on) this.down.add(n); else this.down.delete(n) }
  get pad() {
    const buttons = Array.from({ length: 17 }, () => button(0)), axes = [0, 0, 0, 0]
    for (const n of this.down) if (n < 16) buttons[PLACE[n]] = button(1); else { const [i, v] = WAY[n - 16]; axes[i] += v }
    return { index: 9, id: 'keys', connected: true, mapping: 'standard', buttons, axes }
  }
}

export const keyPad = new KeyPad()
// Other things have buttons too, so one in another order has to be pressed once.
const sure = new Set()
let known = [], asked = -1
export function raw() { try { return [...navigator.getGamepads?.() || []].filter(g => g?.connected !== false && g) } catch { return [] } }
// Asked for once for each picture, as each question makes new copies of them all.
export function pads(now = performance.now()) {
  if (now - asked < 3) return known
  asked = now
  known = raw().filter(g => {
    if (g.mapping === 'standard') return true
    if (g.buttons.length < 9 || g.axes.length < 2) return false
    if (g.buttons.some(b => button(b).pressed)) sure.add(g.index)
    return sure.has(g.index)
  }).map(usual)
  if (!known.length && keyPad.seen) known = [keyPad.pad]
  return known
}

const NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'left stick', 'right stick', 'up', 'down', 'left', 'right', 'home']
const TIME = 1200, ENOUGH = 4
// Asks for a controller that is one, and shows what arrives of it.
export class Setup {
  // on: tv() whether this is played from far away, round() whether a match is
  // on, lost() it is a mouse again, done(yes), full(), version
  constructor(root, on) {
    this.root = root; this.on = on
    this.signs = []; this.heard = []; this.was = []
    this.pointed = this.pressed = -1e9
    this.skipped = this.sure = false
    const $ = s => root.querySelector(s)
    this.list = $('#wirePads'); this.says = $('#wireSays'); this.about = $('#wireAbout'); this.first = $('#wireFull')
    this.first.addEventListener('click', () => { window.focus(); on.full() })
    this.skip = $('#wireSkip')
    this.skip.addEventListener('click', () => { this.skipped = true; this.close(true) })
    $('#wireClose').addEventListener('click', () => this.close(false))
    const early = { capture: true, passive: false }
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) { this.note('mouse moves'); this.sign(.5) } }, true)
    addEventListener('pointerdown', e => { if (e.isTrusted) { this.note(`${e.pointerType || 'pointer'} click`); this.pointed = performance.now(); this.sign(1) } }, true)
    // The right stick of a mouse mode zooms or scrolls: not in a match.
    addEventListener('wheel', e => { this.note(e.ctrlKey ? 'zooms' : 'scrolls'); if (e.cancelable && (e.ctrlKey || on.playing())) e.preventDefault(); this.sign(e.ctrlKey ? 2 : 1) }, early)
    for (const [t, down] of [['keydown', true], ['keyup', false]]) addEventListener(t, e => {
      const n = keyOf(e)
      if (n >= 0) { this.note(`key ${e.key} ${e.keyCode}`); keyPad.key(n, down) }
      else if (down && e.key?.length > 1) this.note(`key ${e.key}`)
      // Also what comes on top of a button that has been heard already.
      if (n >= 0 || /^(BrowserBack|GoBack|Navigation)/.test(e.key) || on.tv() && this.busy) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation() }
      // While playing nothing is left for the browser.
      else if (on.tv() && on.playing()) e.preventDefault()
    }, true)
    addEventListener('blur', () => { keyPad.down.clear(); if (on.tv() && on.playing()) setTimeout(() => { if (!document.hasFocus() && on.playing()) { this.note('page left'); on.lost() } }, 400) })
    for (const t of ['focus', 'pageshow']) addEventListener(t, () => this.game())
    this.game()
  }
  // Older ones listen to the page about this.
  game() { try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad' } catch { } }
  get open() { return !this.root.hidden }
  get busy() { return pads().some(p => p.buttons.some(b => b.pressed)) }
  note(what) { if (this.heard.at(-1) !== what) this.heard = [...this.heard, what].slice(-5) }

  // Signs of a mouse. A few of them at once are no accident.
  sign(weight) {
    const now = performance.now()
    this.pointed = now
    this.signs = this.signs.filter(s => now - s.at < TIME)
    this.signs.push({ at: now, weight })
    if (this.skipped || this.open || !this.on.tv() || !this.on.playing() || this.signs.reduce((n, s) => n + s.weight, 0) < ENOUGH) return
    this.sure = false
    this.on.lost()
    this.show(true)
  }

  show(again = false, then = null) {
    this.then = then
    this.was = pads().map(() => true)
    this.root.querySelector('h2').textContent = again ? 'The controller is a mouse again' : 'Set up the controller'
    this.root.hidden = false
    this.first.focus({ preventScroll: true })
  }
  close(yes) {
    this.root.hidden = true
    this.signs = []
    const f = this.then
    this.then = null
    this.on.done(yes)
    if (yes) f?.()
  }

  // Once for each picture.
  frame() {
    const l = pads(), down = l.some(p => p.buttons[0].pressed), now = performance.now()
    // That A did not click as well shows that it is no mouse.
    if (down && !this.a) { const at = now; setTimeout(() => { if (this.pointed > at - 250) { this.sure = false; return } this.sure = true; if (this.open) this.close(true) }, 220) }
    this.a = down
    if (!this.open) return
    this.first.parentNode.classList.toggle('did', !!document.fullscreenElement)
    while (this.list.children.length > l.length) this.list.lastChild.remove()
    l.forEach((p, k) => {
      let e = this.list.children[k]
      if (!e) { e = document.createElement('li'); e.append(document.createElement('i'), document.createElement('i'), document.createElement('span')); this.list.append(e) }
      for (const n of [0, 1]) e.children[n].style.setProperty('--at', `${p.axes[n * 2] * 9}px ${p.axes[n * 2 + 1] * 9}px`)
      const on = p.buttons.map((b, i) => b.pressed || b.value > .3 ? NAMES[i] || i : '').filter(Boolean).join(', '), text = `Controller ${k + 1}: ${on || 'nothing pressed'}`
      if (e.lastChild.textContent !== text) e.lastChild.textContent = text
    })
    const skip = l.length ? 'Play anyway' : 'Skip, I use touch or a mouse'
    if (this.skip.textContent !== skip) this.skip.textContent = skip
    const mouse = now - this.pointed < 4000, says = l.length && !mouse ? 'The game hears the controller. Press A to go on.' : l.length ? 'The game hears the controller, but the browser also makes a mouse of it. Do step 2, or play anyway.' : mouse ? 'So far the browser only makes a mouse of it.' : 'No controller heard yet.'
    if (this.says.textContent !== says) this.says.textContent = says
    const all = raw(), text = [this.on.version, navigator.userAgent.replace(/^Mozilla\/5\.0 /, ''), `touch ${navigator.maxTouchPoints}${matchMedia('(pointer: coarse)').matches ? ' coarse' : ''}${matchMedia('(any-pointer: fine)').matches ? ' fine' : ''}`, all.map(p => `${p.mapping || 'other'} ${p.buttons.length}/${p.axes.length} ${p.id}`).join(', ') || 'getGamepads empty', ...this.heard].join(' · ')
    if (this.about.textContent !== text) this.about.textContent = text
  }
}
