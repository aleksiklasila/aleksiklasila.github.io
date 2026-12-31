// The same as in 3dfps/wire.js, without its page to set a controller up.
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

export function keep(playing) {
  // Older ones listen to the page about whether a controller is a mouse.
  const game = () => { try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad' } catch { } }
  for (const [t, down] of [['keydown', true], ['keyup', false]]) addEventListener(t, e => {
    const n = keyOf(e)
    if (n >= 0) keyPad.key(n, down)
    if (n >= 0 || far && (/^(BrowserBack|GoBack|Navigation)/.test(e.key) || playing())) { if (e.cancelable) e.preventDefault(); if (n >= 0) e.stopImmediatePropagation() }
  }, true)
  addEventListener('blur', () => keyPad.down.clear())
  for (const t of ['focus', 'pageshow']) addEventListener(t, game)
  game()
}
