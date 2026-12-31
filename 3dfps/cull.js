// Only what a camera can see is drawn. The map is a few large meshes, one for each
// material, as that takes the fewest calls. Here the triangles of each are put in
// order of where they are, and each view draws the runs that it has in sight.
import { Matrix4 } from './lib/three.js'

const WIDE = 9, FEW = 600, MOST = 6
const m = new Matrix4(), planes = new Float64Array(24)
let of = null, turn = -1

// The six sides of what a camera sees, each as a, b, c, d: inside is above zero.
function look(cam) {
  const e = m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements
  for (let i = 0; i < 6; i++) { const k = i >> 1, s = i & 1 ? -1 : 1; for (let j = 0; j < 4; j++) planes[i * 4 + j] = e[j * 4 + 3] + s * e[j * 4 + k] }
}
// Whether a box may be in sight: its corner that is furthest in, for each side.
export function seen(b, p = planes) {
  for (let i = 0; i < 24; i += 4) if (p[i] * (p[i] > 0 ? b[3] : b[0]) + p[i + 1] * (p[i + 1] > 0 ? b[4] : b[1]) + p[i + 2] * (p[i + 2] > 0 ? b[5] : b[2]) + p[i + 3] < 0) return false
  return true
}

// Sorts the index of a mesh and notes the parts: { box, start, count }.
export function parts(s) {
  const n = s.idx.length / 3, cells = new Map()
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [s.idx[t * 3] * 3, s.idx[t * 3 + 1] * 3, s.idx[t * 3 + 2] * 3], x = Math.floor((s.pos[a] + s.pos[b] + s.pos[c]) / 3 / WIDE), z = Math.floor((s.pos[a + 2] + s.pos[b + 2] + s.pos[c + 2]) / 3 / WIDE)
    const k = (x + 512) * 1024 + (x & 1 ? 1023 - z - 512 : z + 512)
    let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(t)
  }
  const idx = new Array(s.idx.length), out = []
  let at = 0
  // Back and forth over the map, so that neighbours are near each other here too.
  for (const k of [...cells.keys()].sort((a, b) => a - b)) {
    const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], start = at
    for (const t of cells.get(k)) for (let i = 0; i < 3; i++) {
      const v = idx[at++] = s.idx[t * 3 + i], p = v * 3
      for (let o = 0; o < 3; o++) { const u = s.pos[p + o]; if (u < box[o]) box[o] = u; if (u > box[o + 3]) box[o + 3] = u }
    }
    out.push({ box, start, count: at - start })
  }
  return { idx, list: out }
}

// Lets a mesh draw only its parts in sight. Shadows take all of them, as the sun
// sees what a camera does not.
export function cull(mesh, list) {
  if (list.length < 2) return
  const g = mesh.geometry, runs = []
  mesh.onBeforeRender = (r, scene, cam) => {
    const now = r.info.render.frame
    if (cam !== of || now !== turn) { of = cam; turn = now; look(cam) }
    runs.length = 0
    let last = null
    for (const p of list) {
      if (!seen(p.box)) continue
      // A small gap costs less than another call.
      if (last && (p.start - last.end < FEW * 3 || runs.length >= MOST)) last.end = p.start + p.count
      else runs.push(last = { start: p.start, end: p.start + p.count })
    }
    g.setDrawRange(runs[0]?.start || 0, runs[0] ? runs[0].end - runs[0].start : 0)
  }
  // The program and the buffers are still in place here.
  mesh.onAfterRender = r => {
    if (runs.length > 1) {
      const gl = r.getContext(), wide = g.index.array.BYTES_PER_ELEMENT
      for (let i = 1; i < runs.length; i++) { const n = runs[i].end - runs[i].start; gl.drawElements(gl.TRIANGLES, n, wide === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, runs[i].start * wide); r.info.render.calls++; r.info.render.triangles += n / 3 }
    }
    g.setDrawRange(0, Infinity)
  }
}
