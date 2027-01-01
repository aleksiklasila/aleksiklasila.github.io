// Layouts to try things on: the first ones that work, of any kind or of one.
import { planOf } from '../maps.js'
import { check } from '../find.js'

const had = {}
export function seeds(site, n = 1, kind) {
  const o = had[`${site}/${kind}`] ??= { at: 0, l: [] }
  for (; o.l.length < n; o.at++) { if (o.at > 4000) throw Error(`no good layouts: ${site} ${kind}`); if ((!kind || planOf(site, o.at) === kind) && !check(site, o.at).bad.length) o.l.push(o.at) }
  return o.l.slice(0, n)
}
