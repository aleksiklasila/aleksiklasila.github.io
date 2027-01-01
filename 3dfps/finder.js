// The helper of shelf.js: finds layouts on a thread of its own.
import { find, check } from './find.js'
import { sum } from './shared.js'

self.onmessage = ({ data: { id, site, kind, seed } }) => {
  try {
    if (seed === undefined) return self.postMessage({ id, got: find(site, kind) })
    const { bad, map } = check(site, seed)
    self.postMessage({ id, got: bad.length ? null : { site, seed, kind: map.kind, sum: sum(map) } })
  } catch (e) { self.postMessage({ id, error: String(e) }) }
}
