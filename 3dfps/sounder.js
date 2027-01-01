// The helper of sound.js: works the sounds out on a thread of its own.
import { render } from './noises.js'

self.onmessage = ({ data: l }) => {
  for (const [kind, n] of l) { const d = render(kind, n); self.postMessage({ kind, n, d }, d.map(a => a.buffer)) }
  self.postMessage({ done: true })
}
