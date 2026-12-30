// Which button or key does what, and what a stick means. The buttons are where
// most shooters on consoles have them.
import { clamp } from './shared.js'

export const DOES = [['fire', 'Shoot'], ['aim', 'Sights'], ['jump', 'Jump, climb'], ['low', 'Crouch, slide'], ['run', 'Run'], ['load', 'Reload'], ['swap', 'Change the gun'], ['nade', 'Grenade'], ['stab', 'Knife'], ['gun1', 'First gun'], ['gun2', 'Second gun'], ['gun3', 'Knife in hand'], ['score', 'Score'], ['pause', 'Pause']]
export const WALKS = [['ahead', 'Ahead'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right']]

const usual = { fire: [7], aim: [6], jump: [0], low: [1], load: [2], swap: [3], nade: [5, 4], stab: [11], run: [10], gun1: [14], gun2: [15], gun3: [13], score: [8], pause: [9] }
// own: whatever one has chosen, see mapping().
export const PADS = {
  usual: { name: 'Standard', map: usual },
  tactical: { name: 'Tactical', about: 'Crouch and slide with the right stick, knife with B', map: { ...usual, low: [11], stab: [1] } },
  jumper: { name: 'Bumper jump', about: 'Jump with LB, so the thumb stays on the stick', map: { ...usual, jump: [4], nade: [5], swap: [3], stab: [11], low: [1], gun3: [13, 0] } },
  lefty: { name: 'Lefty', about: 'Shoot with LT, sights with RT', map: { ...usual, fire: [6], aim: [7] } }
}
export const KEYS = {
  ahead: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  fire: ['Mouse0'], aim: ['Mouse2'], jump: ['Space'], low: ['KeyC', 'ControlLeft'], run: ['ShiftLeft', 'ShiftRight'], load: ['KeyR'], swap: ['KeyQ'], nade: ['KeyG', 'Mouse4'], stab: ['KeyV', 'KeyF', 'Mouse3'],
  gun1: ['Digit1'], gun2: ['Digit2'], gun3: ['Digit3'], score: ['Tab'], pause: ['Escape', 'KeyP']
}

const lists = (o, first, good) => Object.fromEntries(Object.entries(first).map(([k, v]) => [k, Array.isArray(o?.[k]) ? o[k].filter(good).slice(0, 4) : v]))
// What was saved may be old, or nonsense.
export const padMap = (name, own) => name === 'own' ? lists(own, usual, b => Number.isInteger(b) && b >= 0 && b < 17) : (PADS[name] || PADS.usual).map
export const keyMap = own => lists(own, KEYS, c => typeof c === 'string')
// A new button for something. What it did before, it does no more.
export function bind(map, what, b) {
  const out = Object.fromEntries(Object.entries(map).map(([k, l]) => [k, l.filter(v => v !== b)]))
  out[what] = [b]
  return out
}

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick', 'Right stick', 'Up', 'Down', 'Left', 'Right', 'Home']
const SONY = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'PS']
export const buttonName = (b, id = '') => (/054c|dualsense|dualshock|playstation/i.test(id) ? SONY : XBOX)[b] ?? `Button ${b}`
export const keyName = c => ({ Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse back', Mouse4: 'Mouse forward', Escape: 'Esc', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl' })[c] || c.replace(/^(Key|Digit)/, '').replace(/^Arrow(.*)/, '$1 arrow')

// A stick rests in a circle and not in a cross: both directions count together,
// or slow moves aslant would stick to one of them. Gives where to and how far.
export function stick(x, y, dead, edge = .95) {
  const l = Math.hypot(x, y)
  if (!(l > dead)) return { x: 0, y: 0, m: 0 }
  return { x: x / l, y: y / l, m: clamp((l - dead) / (edge - dead), 0, 1) }
}
// From how far the stick is pushed to how fast one turns.
export const CURVES = {
  usual: { name: 'Standard', f: m => m ** 1.9 },
  dynamic: { name: 'Dynamic', f: m => .5 * m + .5 * (.5 + 4 * (m - .5) ** 3) * Math.min(1, m * 6) },
  linear: { name: 'Linear', f: m => m }
}
// The view with the right stick, in radians per second for a speed of one. Held
// to the edge it gets faster, to turn around.
export class Look {
  constructor() { this.held = 0 }
  turn(x, y, dead, curve, dt, calm) {
    const s = stick(x, y, dead), v = (CURVES[curve] || CURVES.usual).f(s.m)
    this.held = s.m > .97 && Math.abs(s.x) > .8 && !calm ? Math.min(1, this.held + dt / .3) : 0
    return { x: s.x * v * (3.4 + 1.7 * this.held), y: s.y * v * 2.3, m: s.m }
  }
}
