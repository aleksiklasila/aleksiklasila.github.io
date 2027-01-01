// Who presses what. Every device gives the same: feet in the order they were
// pressed, and one button to act. What a browser makes of a controller is in
// wire.js of Rig Ops, which this game shares.
import { pads, far } from '../3dfps/wire.js'
export { pads, far }

export const KEYS = {
  k1: { name: 'Keys A D W', l: ['KeyA'], r: ['KeyD'], act: ['KeyW', 'KeyS', 'Space'], signs: ['A', 'D', 'W'] },
  k2: { name: 'Arrow keys', l: ['ArrowLeft'], r: ['ArrowRight'], act: ['ArrowUp', 'ArrowDown', 'Enter', 'ShiftRight'], signs: ['←', '→', '↑'] },
  k3: { name: 'Keys J L I', l: ['KeyJ'], r: ['KeyL'], act: ['KeyI', 'KeyK'], signs: ['J', 'L', 'I'] }
}
// X and B, the shoulders, the triggers, the cross or a stick: whatever is the
// fastest for one. A, Y or up acts.
const LEFT = [2, 4, 6, 14], RIGHT = [1, 5, 7, 15], ACT = [0, 3, 12]
const sony = id => /054c|dualsense|dualshock|playstation/i.test(id || '')

class Hand {
  constructor() { this.feet = ''; this.hit = this.let = false; this.down = new Set(); this.lit = { l: 0, r: 0 } }
  get held() { return this.down.size > 0 }
  foot(f) { if (this.feet.length < 8) this.feet += f; this.lit[f] = performance.now() }
  act(on, from = '') {
    const was = this.held
    if (on) this.down.add(from); else this.down.delete(from)
    if (this.held && !was) this.hit = true
    if (!this.held && was) this.let = true
  }
  take() { const o = { feet: this.feet, hit: this.hit, held: this.held, let: this.let }; this.feet = ''; this.hit = this.let = false; return o }
}

export class Input {
  constructor() {
    this.hands = new Map(); this.was = new Map(); this.any = new Hand(); this.last = ''; this.on = {}
    this.live = false
    const key = (e, on) => {
      if (e.target.matches?.('input')) return
      if (on && !e.repeat && this.live && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); this.on.pause?.(); return }
      for (const [k, m] of Object.entries(KEYS)) {
        const what = m.l.includes(e.code) ? 'l' : m.r.includes(e.code) ? 'r' : m.act.includes(e.code) ? 'act' : ''
        if (!what) continue
        if (this.live) e.preventDefault()
        if (e.repeat || on && !this.live) return
        if (on) this.last = k
        this.press(k, what, on, e.code)
      }
    }
    addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false))
    addEventListener('blur', () => this.rest())
  }
  hand(k) { if (!this.hands.has(k)) this.hands.set(k, new Hand()); return this.hands.get(k) }
  press(k, what, on, from) {
    for (const h of [this.hand(k), this.any]) if (what === 'act') h.act(on, k + from); else if (on) h.foot(what)
  }
  // Nothing is pressed any more, also what was not looked at yet.
  rest(k) { for (const h of k ? [this.any, this.hand(k)] : [this.any, ...this.hands.values()]) { h.down.clear(); h.take(); h.let = false } }
  // Only where someone asked for it.
  rumble(k, much, time, share = 1) {
    if (!share) return
    // A phone knows only how long, not how strong.
    if (k === 'touch' || k?.startsWith('touch')) { try { navigator.vibrate?.(Math.round(time * .4 * share)) } catch { } return }
    if (k?.[0] !== 'p') return
    much = Math.min(1, much * share)
    try { pads().find(p => 'p' + p.index === k)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: time, strongMagnitude: much, weakMagnitude: Math.min(1, much * 1.4) })?.catch?.(() => { }) } catch { }
  }
  // Once for each picture. A trigger counts early and lets go a little later.
  frame() {
    for (const p of pads()) {
      const was = this.was.get(p.index) || null, k = 'p' + p.index
      const b = p.buttons.map((o, i) => o.pressed && i !== 6 && i !== 7 || o.value > (was?.[i] ? .25 : .4))
      for (const [n, a] of [[20, 0], [22, 2]]) { const v = p.axes[a] || 0; b[n] = v < -(was?.[n] ? .35 : .55); b[n + 1] = v > (was?.[n + 1] ? .35 : .55) }
      this.was.set(p.index, b)
      // What was held when it came is no press.
      if (!was) continue
      const hit = i => b[i] && !was[i]
      if (b.some((v, i) => v && !was[i])) this.last = k
      if (!this.live) continue
      if (hit(9) || b[10] && b[11] && !(was[10] && was[11])) { this.on.pause?.(); continue }
      for (const i of [...LEFT, 20, 22]) if (hit(i)) this.press(k, 'l', true)
      for (const i of [...RIGHT, 21, 23]) if (hit(i)) this.press(k, 'r', true)
      for (const i of ACT) if (!!b[i] !== !!was[i]) this.press(k, 'act', b[i], i)
    }
  }
}

export const nameOf = k => !k ? 'None' : k === 'touch' ? 'Touch' : KEYS[k]?.name || `Controller ${pads().findIndex(p => 'p' + p.index === k) + 1 || '(gone)'}`
export const signsOf = k => KEYS[k]?.signs || (k === 'touch' ? ['L', 'R', '●'] : sony(pads().find(p => 'p' + p.index === k)?.id) ? ['□', '○', '✕'] : ['X', 'B', 'A'])
export const there = k => !!k && (k[0] !== 'p' || pads().some(p => 'p' + p.index === k))
