// What stands on the map in some of the modes: the flags, the places for the bomb
// and the bomb itself. The radar gets the same list.
import { Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, CylinderGeometry, BoxGeometry, RingGeometry, PlaneGeometry, Sprite } from './lib/three.js'
import { label } from './textures.js'
import { SOON, WIDE } from './hill.js'
import { TEAMS } from './shared.js'

// On and off, for a place somebody is taking.
const time = () => performance.now() / 260 % 2 < 1
export function marks(f) {
  if (f.flags) return f.flags.flatMap(o => {
    const color = TEAMS[o.team].color, l = [{ id: 'f' + o.team, kind: 'flag', x: o.x, y: o.y, z: o.z, color, text: 'Flag', by: o.by }]
    if (o.away) l.push({ id: 'h' + o.team, kind: 'home', x: o.home.x, y: o.home.y, z: o.home.z, color, quiet: true })
    return l
  })
  if (f.rules?.horde) return f.stage?.n > 20 && f.map.exit ? [{ id: 'exit', kind: 'exit', x: f.map.exit.at[0], y: f.map.exit.at[1], z: f.map.exit.at[2], r: f.map.exit.r, color: time() ? '#8affb0' : '#ffffff', text: 'Out' }] : []
  if (f.tags) return f.tags.map(o => ({ id: 't' + o.id, kind: 'tag', x: o.x, y: o.y, z: o.z, color: TEAMS[o.team].color, small: true }))
  if (f.hills) { const o = f.hill, n = f.then, t = f.holds === 1 || f.holds === 2 ? f.holds : 0, l = [{ id: `z${o.name}${t}`, kind: 'hill', x: o.x, y: o.y, z: o.z, color: t ? TEAMS[t].color : f.holds === 3 && time() ? '#ffffff' : '#ffd54a', text: 'Hold' }]; if (f.moves < SOON) l.push({ id: 'n' + n.name, kind: 'soon', x: n.x, y: n.y, z: n.z, color: '#ffffff', text: 'Next' }); return l }
  // Who has it changes how it looks, so that is part of what it is called.
  if (f.points) return f.points.map(o => ({ id: `p${o.name}${o.team}`, kind: 'point', x: o.x, y: o.y, z: o.z, color: TEAMS[o.team].color, text: o.name, now: o.by && time() ? TEAMS[o.by].color : '' }))
  if (f.mode === 'bomb' && f.sites) return f.bomb ? [{ id: 'bomb', kind: 'bomb', x: f.bomb.x, y: f.bomb.y, z: f.bomb.z, color: '#ff4a35', text: 'Bomb' }] : f.sites.map(s => ({ id: s.name, kind: 'site', x: s.x, y: s.y, z: s.z, color: '#ffd54a', text: s.name }))
  return []
}

export class Marks {
  constructor(view) { this.view = view; this.all = new Map() }
  clear() { for (const m of this.all.values()) this.drop(m); this.all.clear() }
  drop(m) { this.view.scene.remove(m); m.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose() }) }
  make(o) {
    const m = new Group(), look = (c, k = .3) => new MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k, side: 2 })
    if (o.kind === 'flag' || o.kind === 'point') {
      const pole = new Mesh(new CylinderGeometry(.022, .03, 2.3, 8), look('#c9ced0', .1)), top = new Mesh(new CylinderGeometry(0, .05, .12, 8), look('#d9b45a', .3)), g = new PlaneGeometry(1.15, .72, 10, 4)
      g.translate(.6, 0, 0); pole.position.y = 1.15; top.position.y = 2.35
      m.cloth = new Mesh(g, look(o.color, .28)); m.cloth.position.y = 1.9
      m.still = Float32Array.from(g.attributes.position.array)
      m.add(pole, top, m.cloth)
    }
    if (o.kind === 'site' || o.kind === 'home' || o.kind === 'flag' || o.kind === 'point' || o.kind === 'hill' || o.kind === 'soon' || o.kind === 'exit') {
      const [r1, r2] = { site: [1.72, 1.9], point: [3.02, 3.2], hill: [WIDE - .2, WIDE], soon: [WIDE - .1, WIDE], exit: [(o.r || 2) - .15, o.r || 2] }[o.kind] || [.8, .92], r = new Mesh(new RingGeometry(r1, r2, 48), new MeshBasicMaterial({ color: o.color, transparent: true, opacity: .75, depthWrite: false }))
      r.rotation.x = -Math.PI / 2; r.position.y = .03; r.renderOrder = 2
      m.ring = r; m.add(r)
    }
    // A wall of light around the place that counts, as high as someone.
    if (o.kind === 'hill' || o.kind === 'exit') { const R = o.r || WIDE, w = new Mesh(new CylinderGeometry(R, R, o.r ? 2.6 : 1.5, 48, 1, true), new MeshBasicMaterial({ color: o.color, transparent: true, opacity: .13, depthWrite: false, side: 2 })); w.position.y = .75; w.renderOrder = 3; m.wall = w; m.add(w) }
    // Two plates on a chain, turning.
    if (o.kind === 'tag') {
      const t = new Group(), plate = (x, z, a) => { const q = new Mesh(new CylinderGeometry(.13, .13, .025, 14), look(o.color, .55)), n = new Mesh(new CylinderGeometry(.03, .03, .03, 8), look('#1b1d1e', 0)); q.scale.z = 1.5; q.rotation.set(Math.PI / 2, 0, a, 'ZXY'); n.position.z = -.075; q.add(n); q.position.set(x, 0, z); t.add(q) }
      plate(-.03, .02, .16); plate(.04, -.02, -.2)
      const c = new Mesh(new RingGeometry(.1, .115, 20, 1), look('#d5dadc', .3)); c.position.y = .24; t.add(c); t.position.y = .62; m.spin = t; m.add(t)
    }
    if (o.kind === 'bomb') {
      const b = (w, h, d, x, y, z, c, k) => { const q = new Mesh(new BoxGeometry(w, h, d), look(c, k)); q.position.set(x, y, z); m.add(q); return q }
      b(.46, .2, .3, 0, .1, 0, '#4b4f3c', .08); b(.2, .05, .2, -.08, .22, 0, '#1b1d1e', .05); b(.16, .012, .08, -.08, .25, -.03, '#8fe08a', .9)
      for (const x of [.09, .14, .19]) b(.035, .16, .24, x, .2, 0, '#a8372c', .15)
      m.blink = b(.03, .03, .03, -.08, .26, .06, '#ff3a22', 2)
    }
    if (o.text) { const s = m.name_ = new Sprite(this.view.tag(label(o.text, o.color))); s.scale.set(.19, .0475, 1); s.renderOrder = 8; s.position.y = o.kind === 'flag' || o.kind === 'point' ? 2.75 : 1.5; m.add(s) }
    this.view.scene.add(m)
    return m
  }
  frame(f, time) {
    const l = marks(f), cams = this.view.cams
    for (const [id, m] of this.all) if (!l.some(o => o.id === id)) { this.drop(m); this.all.delete(id) }
    for (const o of l) {
      let m = this.all.get(o.id)
      if (!m) this.all.set(o.id, m = this.make(o))
      const q = o.by && f.find(o.by)
      // On the back of who has it.
      if (q) { const x = (q.ox ?? q.x), s = Math.sin(q.yaw), c = Math.cos(q.yaw); m.position.set((x + q.x) / 2 + s * .28, q.y + .25 - q.low * .4, (q.oz ?? q.z) / 2 + q.z / 2 + c * .28); m.rotation.y = q.yaw - Math.PI / 2 }
      else { m.position.set(o.x, o.y, o.z); m.rotation.y = 0 }
      if (m.ring) { m.ring.visible = !q; if (m.spin) { m.spin.rotation.y = time * 2.2 + o.x; m.spin.position.y = .62 + Math.sin(time * 2.6 + o.z) * .06 }
      if (m.wall) m.wall.material.color.set(o.color)
      if (o.kind === 'point' || o.kind === 'hill') m.ring.material.color.set(o.now || o.color) }
      // Not in the own eyes, when one runs with it.
      m.visible = !(q && cams.length < 2 && cams[0].me === q && q.alive)
      if (m.blink) m.blink.visible = time * 3 % 1 < .5
      if (m.cloth && m.visible) {
        const a = m.cloth.geometry.attributes.position, p = m.still
        for (let i = 0; i < a.count; i++) { const x = p[i * 3], k = x / 1.2; a.array[i * 3 + 2] = Math.sin(x * 5.4 - time * 6.5) * .1 * k; a.array[i * 3 + 1] = p[i * 3 + 1] - k * k * .1 + Math.sin(x * 4 - time * 5) * .02 * k }
        a.needsUpdate = true
      }
    }
  }
}
