// Bodies take a while to be formed: a helper does it aside, so that no picture has
// to wait for them. Who forms what is said with recipe(); see forger.js for the helper.
import { geometry, packed } from './sculpt.js'

const recipes = {}, done = {}, asked = new Set()
let helpers = null, turn = 0
export const recipe = (name, f) => { recipes[name] = f }
export const build = (name, args) => packed(recipes[name](...args))
const nameOf = (name, args) => `${name}/${args.join('/')}`

function help() {
  if (helpers) return helpers
  helpers = []
  if (typeof Worker === 'undefined' || typeof document === 'undefined') return helpers
  const off = () => { helpers = [] }
  try {
    for (let i = navigator.hardwareConcurrency > 4 ? 2 : 1; i; i--) {
      const w = new Worker(new URL('./forger.js', import.meta.url), { type: 'module' })
      w.onmessage = ({ data: { id, pack } }) => { if (pack) done[id] ??= geometry(pack); else off() }
      // Then it is done right here, when someone needs it.
      w.onerror = off
      helpers.push(w)
    }
  } catch { off() }
  return helpers
}
// To have it later. Without a helper that is nothing.
export function ask(name, args) {
  const id = nameOf(name, args), h = help()
  if (done[id] || asked.has(id) || !h.length) return
  asked.add(id)
  h[turn++ % h.length].postMessage({ id, name, args })
}
// The shape, or nothing when it is still being made. now: it can not wait.
export function get(name, args, now) {
  const id = nameOf(name, args)
  if (done[id]) return done[id]
  if (!now && help().length) { ask(name, args); return null }
  return done[id] = geometry(build(name, args))
}
