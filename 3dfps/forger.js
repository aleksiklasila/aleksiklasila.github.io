// The helper of forge.js: forms bodies on a thread of its own.
import { build } from './forge.js'
import './soldier.js'
import './undead.js'
import './beasts.js'
import './arms.js'

self.onmessage = ({ data: { id, name, args } }) => {
  try { const pack = build(name, args); self.postMessage({ id, pack }, Object.values(pack).map(a => a.buffer)) } catch { self.postMessage({ id }) }
}
