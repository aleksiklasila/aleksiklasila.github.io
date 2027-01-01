// The view of one who plays here: where the eye is, and the own gun in the own
// hands. With a split screen there is one for each.
import { Scene, PerspectiveCamera, Mesh, MeshBasicMaterial, DirectionalLight, HemisphereLight, Group, Vector3, SphereGeometry, Sprite, SpriteMaterial, AdditiveBlending } from './lib/three.js'
import { eye } from './physics.js'
import { gunMesh, gunShape } from './guns.js'
import { Clay } from './models.js'
import { armShape, clawShape, COARSE } from './arms.js'
import { Ink, lined } from './ink.js'
import { clamp, lerp, ahead, turn, yawTo } from './shared.js'

let brass = null
const shell = () => brass ??= new Clay().rod(0, 0, 0, .0056, .036, '#c9973e', { sides: 8 }).done()

// How far a ship leans over, more with every round, and it rolls in the sea.
const heel = (view, f) => view.map.heels && f.stage ? view.map.heels * (.012 + Math.min(.075, f.stage.n * .0055)) + Math.sin(view.time * .55) * .018 : 0

export class Cam {
  constructor(view) {
    this.view = view
    this.camera = new PerspectiveCamera(75, 1, .1, 1400)
    this.own = new Scene()
    this.ownCamera = new PerspectiveCamera(54, 1, .01, 8)
    this.own.add(this.sun = new DirectionalLight('#ffe2b8', 2.6), this.dome = new HemisphereLight('#c5dcea', '#6b6f6a', 2.2), this.hands = new Group())
    this.sun.position.set(-.5, 1, .6)
    this.dot = new Mesh(new SphereGeometry(.0017, 8, 6), new MeshBasicMaterial({ color: '#ff3a22', toneMapped: false, depthTest: false }))
    this.dot.renderOrder = 9
    this.flash = new Sprite(new SpriteMaterial({ map: view.glow_ ??= view.glowMap(), blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }))
    this.flash.visible = false
    this.v = new Vector3()
    this.w = this.h = 1
    this.reset()
  }

  // Nothing is left of the last match.
  reset() {
    this.me = this.held = null
    this.shake = this.bob = this.kick = this.swing = this.flashFor = this.shotFor = this.run = this.over = 0
    this.sway = { x: 0, y: 0 }
    this.lastYaw = this.lastPitch = undefined
  }
  weather(m) { this.sun.color.set(m.glow); this.dome.color.set(m.above); this.dome.groundColor.set(m.below) }

  get coarse() { return this.view.cams.length > 1 || this.view.slim_ ? COARSE : 1 }
  // The own gun, held by the own hands.
  gunner(f, p, dt, turned) {
    const view = this.view
    if (p.turned) { this.claws(f, p, dt, turned); return }
    const key = p.guns[p.held]?.key || 'knife', at = gunShape(key), coarse = this.coarse, who = `${key}/${p.team}/${p.look}/${coarse}`
    if (this.held !== who) {
      this.held = who
      this.hands.clear()
      const skin = this.skin = this.ink ??= view.ink.hands()
      this.gun = gunMesh(key, skin)
      this.right = new Mesh(armShape(p.team, p.look, 'grip', coarse), skin)
      this.left = new Mesh(armShape(p.team, p.look, at.small ? 'over' : 'under', coarse), skin)
      this.gun.add(this.right)
      if (at.left) this.gun.add(this.left)
      if (at.hole) { this.dot.position.set(...at.hole); this.gun.add(this.dot) }
      this.flash.position.set(...at.muzzle)
      this.gun.add(this.flash)
      lined(this.gun, view.ink.handLine())
      this.hands.add(this.gun)
      this.shots = p.shots
      this.shotFor = 9; this.round = this.rounds = 0
    }
    const w = f.gun(p), speed = p.ground ? Math.hypot(p.vx, p.vz) : 0
    this.bob += dt * (speed * 1.75 + .9)
    if (p.shots !== this.shots) {
      this.shots = p.shots
      this.kick = Math.min(1.5, this.kick + (w.melee ? 0 : .55 + w.kick[0] * .3))
      if (!w.melee && !w.limit && !w.hush) { this.flashFor = .045; this.flash.material.rotation = Math.random() * 6; this.flash.scale.setScalar((w.pellets > 1 || w.scope ? .5 : .32) * (.8 + Math.random() * .4)) }
      this.shotFor = 0; this.rounds++
      if (at.out && !at.pump && !at.turn) this.eject(at)
    }
    this.shotFor = (this.shotFor || 0) + dt
    this.kick *= Math.exp(-dt * 15)
    this.swing = Math.max(0, (this.swing || 0) - dt * 3.4)
    this.flashFor = (this.flashFor || 0) - dt
    this.flash.visible = this.flashFor > 0
    this.sway.x += (clamp(turned.x * 1.4, -.05, .05) - this.sway.x) * Math.min(1, dt * 12)
    this.sway.y += (clamp(turned.y * 1.4, -.05, .05) - this.sway.y) * Math.min(1, dt * 12)
    const t = this.sight, a = t * t * (3 - 2 * t), g = this.gun, b = (1 - a * .93), m = Math.min(1, speed / 5.2) * b
    const run = this.run = lerp(this.run || 0, p.running ? 1 : 0, Math.min(1, dt * 10)), up = clamp(p.up / w.draw, 0, 1), up2 = up * up
    const load = p.load > 0 ? 1 - p.load / w.reload : 0, dip = p.load > 0 ? Math.min(1, load * 7, (1 - load) * 6) : 0
    const narrow = this.w < this.h ? .07 : 0
    g.position.set(
      lerp(at.small ? .15 : .155, 0, a) - narrow * (1 - a) + Math.cos(this.bob) * .009 * m - this.sway.x * b * .5 - run * .04,
      lerp(at.small ? -.15 : -.165, -at.sight, a) + Math.abs(Math.sin(this.bob)) * -.011 * m + this.sway.y * b * .5 - up2 * .3 - dip * .05 - run * .06 - (p.lift || 0) * .1,
      lerp(at.small ? -.42 : -.36, -at.eye, a) + this.kick * .035)
    g.rotation.set(this.kick * .05 * (1 - a * .75) - up2 * .7 + dip * .34 - run * .3 + this.sway.y * b, this.sway.x * b + run * .75 - dip * .2, -dip * .42 + run * .1 + Math.cos(this.bob) * .012 * m)
    if (this.swing > 0) { const s = Math.sin((1 - this.swing) * Math.PI); g.position.z -= s * .26; g.position.x -= s * .15; g.position.y += s * .07; g.rotation.y += s * .7; g.rotation.x += s * .1 }
    if (at.left) {
      // The left hand fetches the magazine, or slides the pump.
      const l = at.small ? [0, 0, 0] : at.left, out = load > .16 && load < .6 ? Math.sin((load - .16) / .44 * Math.PI) : 0, goes = p.load > 0 && !at.pump ? clamp(Math.min(load * 9, (1 - load) * 6), 0, 1) : 0, s = this.shotFor
      const pump = !at.pump ? 0 : p.load > 0 ? 0 : s > .2 && s < .55 ? Math.sin((s - .2) / .35 * Math.PI) * at.slide : 0, feed = at.pump && p.load > 0 ? Math.abs(Math.sin(load * 13)) * dip : 0
      const to = at.small ? [-.01, -.1, .0] : [0, -.1, -.13]
      this.left.position.set(lerp(l[0], to[0], goes) - feed * .02, lerp(l[1], to[1], goes) - out * .17 - feed * .05, lerp(l[2], to[2], goes) + out * .1 + pump + feed * .2)
      this.left.rotation.z = -out * .3
      if (g.mag) {
        if (at.pump) g.mag.position.z = pump
        else if (at.breaks) { const [, y, z] = at.breaks, o = clamp(Math.min(load * 7, (1 - load) * 7), 0, 1) * .75, c = Math.cos(o), n = Math.sin(o); g.mag.rotation.x = -o; g.mag.position.set(0, y - y * c - z * n, z - z * c + y * n) }
        else if (at.drum) {
          // The cylinder turns by one with each shot, and swings out to be filled.
          this.round += (this.rounds * 1.0472 - this.round) * Math.min(1, dt * 22)
          const c = Math.cos(this.round), n = Math.sin(this.round), y = at.drum[1], open = clamp(out * 2.2, 0, 1)
          g.mag.rotation.z = this.round; g.mag.position.set(n * y - open * .042, y - c * y - open * .012, 0)
        } else { g.mag.position.set(0, -out * .2, out * .05); g.mag.rotation.x = -out * .35 }
      }
    }
    this.moves(at, p, load, dt)
    this.dot.visible = !!at.hole && a > .55
    this.hands.visible = !(w.scope && a > .93)
    this.shade(p, dt)
  }
  // In the shade the gun is in the shade too.
  shade(p, dt) {
    const view = this.view
    if (!(view.frames % 6)) this.lit = view.world.ray(p.x, p.y + 1.5, p.z, ...view.air.sun.value.toArray(), 90) >= 90 ? 1 : 0
    this.sun.intensity += ((this.lit ? view.mood.power * .75 : .2) - this.sun.intensity) * Math.min(1, dt * 7)
    this.dome.intensity += (view.mood.fill * .8 * (.68 + .32 * view.roomy(p)) - this.dome.intensity) * Math.min(1, dt * 4)
    Ink.hold(this.ink, this.sun, this.dome)
  }

  // The own hands of an infected: one after the other goes across.
  claws(f, p, dt, turned) {
    const view = this.view, who = `claws/${p.look % 3}/${this.coarse}`
    if (this.held !== who) {
      this.held = who
      this.hands.clear()
      const skin = this.skin = this.ink ??= view.ink.hands()
      this.hand = [-1, 1].map(s => { const m = new Mesh(clawShape(p.look % 3, s, this.coarse), skin); this.hands.add(lined(m, view.ink.handLine())); return m })
      this.gun = new Group()
      this.swing = 0
    }
    const speed = p.ground ? Math.hypot(p.vx, p.vz) : 0, m = Math.min(1, speed / 5.5), t = this.swing = Math.max(0, (this.swing || 0) - dt * 2.6)
    this.bob += dt * (speed * 1.5 + 1.1)
    const back = t > .72 ? (1 - t) / .28 : t > 0 ? 1 : 0, hit = t > 0 && t <= .72 ? Math.sin((.72 - t) / .72 * Math.PI) : 0, narrow = this.w < this.h ? .07 : 0
    this.hand.forEach((h, i) => {
      const s = i ? 1 : -1, on = (i === 1) === !!this.side, a = on ? back * (t > .72 ? 1 : 0) : 0, b = on ? hit : 0, w = Math.sin(this.bob + i * Math.PI)
      h.position.set(s * (.17 - narrow + a * .08 - b * .24) + Math.cos(this.bob * .5) * .006, -.19 + w * .022 * m + a * .1 + b * .05 - (p.lift || 0) * .1 + (1 - m) * Math.sin(this.bob + i) * .006, -.42 - w * .035 * m - b * .16 + a * .06)
      h.rotation.set(.18 + a * .5 - b * .55 + w * .05 * m, s * (.12 + b * .75), s * (-.2 - a * .5 + b * .7))
    })
    this.flash.visible = this.dot.visible = false
    this.hands.visible = true
    this.shade(p, dt)
  }

  // What slides back with each shot, and by hand when a new magazine is in.
  moves(at, p, load, dt) {
    const b = this.gun.bolt, s = this.shotFor
    if (b && at.slide) {
      let back = 0, up = 0
      if (at.pump) back = p.load > 0 ? 0 : s > .2 && s < .55 ? Math.sin((s - .2) / .35 * Math.PI) : 0
      else if (at.turn) { const t = clamp((s - .28) / .75, 0, 1); up = clamp(Math.min(t * 6, (1 - t) * 6), 0, 1); back = clamp(Math.min((t - .16) * 5, (.84 - t) * 5), 0, 1); if (p.load > 0) { up = clamp(Math.min(load * 9, (1 - load) * 9), 0, 1); back = clamp(Math.min((load - .1) * 9, (.9 - load) * 9), 0, 1) } }
      else back = Math.max(s < .025 ? 1 : 1 - (s - .025) * 22, 0, load > .68 && load < .86 ? Math.sin((load - .68) / .18 * Math.PI) : 0, at.small && load > .1 && load < .74 ? .9 : 0)
      b.position.z = back * at.slide
      if (at.turn) { const c = Math.cos(up * .9), n = Math.sin(up * .9); b.rotation.z = up * .9; b.position.x = n * .064; b.position.y = .064 - c * .064 }
      if ((at.pump || at.turn) && this.wasBack < .5 && back >= .5 && !(p.load > 0)) this.eject(at)
      this.wasBack = back
    }
    // Empty cases fly to the right.
    for (const c of this.cases || []) {
      if (!c.visible) continue
      c.for += dt; c.go.y -= dt * 6.5
      c.position.addScaledVector(c.go, dt); c.rotation.x += dt * 21; c.rotation.y += dt * 13
      if (c.for > .6) c.visible = false
    }
  }
  eject(at) {
    this.cases ??= Array.from({ length: 6 }, () => { const m = new Mesh(shell(), this.skin); m.visible = false; m.go = new Vector3(); this.own.add(m); return m })
    const c = this.cases[this.next = ((this.next || 0) + 1) % this.cases.length], r = Math.random
    this.own.updateMatrixWorld(true)
    c.material = this.skin; c.visible = true; c.for = 0
    this.gun.localToWorld(c.position.set(...at.out))
    c.go.set(1.1 + r() * .5, .9 + r() * .5, .25 + r() * .3)
    c.scale.setScalar(at.pump ? 1.9 : at.small ? .8 : 1)
  }

  // Over the shoulder of someone else.
  watch(q, k, dt) {
    const x = lerp(q.ox ?? q.x, q.x, k), y = lerp(q.oy ?? q.y, q.y, k) + 1.75 - q.low * .5, z = lerp(q.oz ?? q.z, q.z, k)
    if (this.behind !== q) { this.behind = q; this.watchYaw = q.yaw; this.watchPitch = 0 }
    this.watchYaw += turn(this.watchYaw, q.yaw) * Math.min(1, dt * 7); this.watchPitch += (q.pitch * .6 - .08 - this.watchPitch) * Math.min(1, dt * 7)
    const [dx, dy, dz] = ahead(this.watchYaw, this.watchPitch), far = Math.max(.35, this.view.world.ray(x, y, z, -dx, -dy, -dz, 3) - .25)
    this.camera.position.set(x - dx * far, y - dy * far, z - dz * far)
    this.camera.rotation.set(this.watchPitch, this.watchYaw, 0, 'YXZ')
  }

  // Puts the eye where it belongs. look: { yaw, pitch } of the one who plays,
  // k: how far between two steps. True when the own hands are to be seen.
  aim(f, look, k, dt) {
    const view = this.view, cam = this.camera, p = this.me
    let zoom = 1, hands = false
    this.shake *= Math.exp(-dt * 7)
    if (p && p.life && f) {
      const x = lerp(p.ox ?? p.x, p.x, k), y = lerp(p.oy ?? p.y, p.y, k), z = lerp(p.oz ?? p.z, p.z, k)
      p.lift = (p.lift || 0) * Math.exp(-dt * 13)
      if (Math.abs(p.lift) > 1) p.lift = 0
      if (p.alive) {
        hands = true
        const w = f.gun(p), t = this.sight = lerp(p.oaim ?? p.aim, p.aim, k), a = t * t * (3 - 2 * t), m = Math.min(1, Math.hypot(p.vx, p.vz) / 5) * (p.ground ? 1 : 0) * (1 - a)
        // All of it between two steps, or a fast screen would show the steps.
        const low = lerp(p.olow ?? p.low, p.low, k), kx = lerp(p.okx ?? p.kx, p.kx, k), ky = lerp(p.oky ?? p.ky, p.ky, k)
        zoom = lerp(1, w.zoom, a)
        cam.position.set(x, y + eye({ low }) - p.lift + Math.sin(this.bob * 2) * .014 * m, z)
        cam.rotation.set(look.pitch + ky + (Math.random() - .5) * this.shake, look.yaw + kx + (Math.random() - .5) * this.shake, heel(view, f) * Math.sin(look.yaw), 'YXZ')
        this.over = this.gone = 0
        this.gunner(f, p, dt, { x: turn(this.lastYaw ?? look.yaw, look.yaw), y: look.pitch - (this.lastPitch ?? look.pitch) })
        this.lastYaw = look.yaw; this.lastPitch = look.pitch
        this.deathYaw = look.yaw
      } else {
        // Who has to wait for the next round sees through behind a mate.
        this.gone = (this.gone || 0) + dt
        const mate = p.back === Infinity && this.gone > 2.6 && (this.mate?.alive && f.soldiers.includes(this.mate) ? this.mate : this.mate = f.soldiers.find(q => q !== p && q.alive && q.team === p.team && !(q.zed && !q.turned)) || f.soldiers.find(q => q !== p && q.alive && !(q.zed && !q.turned)))
        if (mate) this.watch(mate, k, dt)
        else {
        // From behind and above, turning to who it was.
        const by = f.find(p.killer)
        if (by && by !== p) this.deathYaw += turn(this.deathYaw, yawTo(by.x - x, by.z - z)) * Math.min(1, dt * 3)
        this.over = Math.min(1, (this.over || 0) + dt * 2)
        const [ax, , az] = ahead(this.deathYaw || 0, 0), h = Math.max(y, view.map.drowned) + 1.2, d = [-ax * .8, .6, -az * .8], far = Math.max(.3, view.world.ray(x, h, z, ...d, 3.6 * this.over + .4) - .25)
        cam.position.set(x + d[0] * far, h + d[1] * far, z + d[2] * far)
        cam.rotation.set(-.42, this.deathYaw || 0, 0, 'YXZ')
        }
      }
    } else {
      // Behind the menu: around the map.
      const a = view.time * .035 + 2.2, m = view.map
      // From inside where there is no outside: one room after the other.
      if (m.inside) { const t = view.time / 11, l = m.rooms || m.regions.map(o => o.at), [x, y, z] = l[(t | 0) % l.length]; cam.position.set(x, y + 2.2, z); cam.rotation.set(-.12, t * 1.6, 0, 'YXZ') } else {
      cam.position.set(Math.sin(a) * (m.long * .82 + 8), 17 + Math.sin(a * 2.3) * 4, Math.cos(a) * (m.wide * .8 + (m.site === 'bridge' ? 4 : 14)))
      cam.lookAt(0, m.site === 'bridge' ? -1 : 2, 0)
      }
    }
    // By the width, but neither very narrow nor very wide parts of a screen.
    const base = view.fov * Math.PI / 180, asp = cam.aspect, tall = 2 * Math.atan(Math.tan(base / 2) / clamp(asp, .62, 2.2))
    cam.fov = 2 * Math.atan(Math.tan(Math.min(tall, 1.75) / 2) / zoom) * 180 / Math.PI
    cam.updateProjectionMatrix()
    this.ownCamera.fov = this.w < this.h ? 68 : 52
    this.ownCamera.updateProjectionMatrix()
    return hands
  }
}
