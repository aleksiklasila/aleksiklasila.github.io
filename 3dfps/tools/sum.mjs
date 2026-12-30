// One number for all that is solid in a layout.
export function sum(map) {
  let h = 2166136261
  for (const b of map.solids) for (const k of ['x1', 'y1', 'z1', 'x2', 'y2', 'z2']) h = Math.imul(h ^ Math.round(b[k] * 1000), 16777619)
  return h >>> 0
}
