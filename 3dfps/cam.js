// The view of one who plays here: where the eye is, and the own gun in the own
// hands. With a split screen there is one for each.
import { Scene, PerspectiveCamera, Mesh, MeshBasicMaterial, DirectionalLight, HemisphereLight, Group, Vector3, SphereGeometry, Sprite, SpriteMaterial, AdditiveBlending } from './lib/three.js'
import { eye } from './physics.js'
import { gunMesh, gunShape, armShape } from './models.js'
import { Lean } from './lean.js'
import { clamp, lerp, ahead, turn, yawTo } from './shared.js'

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

  // The own gun, held by the own hands.
  gunner(f, p, dt, turned) {
    const view = this.view
    const key = p.guns[p.held]?.key || 'knife', at = gunShape(key), who = `${key}/${p.team}/${p.look}`
    if (this.held !== who) {
      this.held = who
      this.hands.clear()
      const skin = this.skin = view.light_ ? this.lean ??= view.lean.hands() : view.skin
      this.gun = gunMesh(key, skin)
      this.right = new Mesh(armShape(p.team, p.look, false), skin)
      this.left = new Mesh(armShape(p.team, p.look, true), skin)
      this.gun.add(this.right)
      if (at.left) this.gun.add(this.left)
      if (at.hole) { this.dot.position.set(...at.hole); this.gun.add(this.dot) }
      this.flash.position.set(...at.muzzle)
      this.gun.add(this.flash)
      this.hands.add(this.gun)
      this.shots = p.shots
    }
    const w = f.gun(p), speed = p.ground ? Math.hypot(p.vx, p.vz) : 0
    this.bob += dt * (speed * 1.75 + .9)
    if (p.shots !== this.shots) {
      this.shots = p.shots
      this.kick = Math.min(1.5, this.kick + (w.melee ? 0 : .55 + w.kick[0] * .3))
      if (!w.melee) { this.flashFor = .045; this.flash.material.rotation = Math.random() * 6; this.flash.scale.setScalar((w.pellets > 1 || w.scope ? .5 : .32) * (.8 + Math.random() * .4)) }
      this.shotFor = 0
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
      const l = at.left, out = load > .18 && load < .62 ? Math.sin((load - .18) / .44 * Math.PI) : 0, goes = p.load > 0 && !at.pump ? clamp(Math.min(load * 9, (1 - load) * 6), 0, 1) : 0
      const pump = at.pump && !p.load && this.shotFor > .2 && this.shotFor < .55 ? Math.sin((this.shotFor - .2) / .35 * Math.PI) * .09 : at.pump && p.load > 0 ? Math.abs(Math.sin(load * 22)) * .05 : 0
      this.left.position.set(lerp(l[0], 0, goes), lerp(l[1], -.14, goes) - out * .17, lerp(l[2], -.12, goes) + out * .1 + pump)
      if (g.mag) { g.mag.position.y = at.pump ? 0 : -out * .2; g.mag.position.z = at.pump ? pump : out * .05 }
    }
    this.dot.visible = !!at.hole && a > .55
    this.hands.visible = !(w.scope && a > .93)
    // In the shade the gun is in the shade too.
    if (!(view.frames % 6)) this.lit = view.world.ray(p.x, p.y + 1.5, p.z, ...view.air.sun.value.toArray(), 90) >= 90 ? 1 : 0
    this.sun.intensity += ((this.lit ? view.mood.power * .75 : .2) - this.sun.intensity) * Math.min(1, dt * 7)
    this.dome.intensity += (view.mood.fill * .8 * (.45 + .55 * view.roomy(p)) - this.dome.intensity) * Math.min(1, dt * 4)
    if (this.skin === this.lean) Lean.hold(this.lean, this.sun, this.dome)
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
        cam.rotation.set(look.pitch + ky + (Math.random() - .5) * this.shake, look.yaw + kx + (Math.random() - .5) * this.shake, 0, 'YXZ')
        this.over = 0
        this.gunner(f, p, dt, { x: turn(this.lastYaw ?? look.yaw, look.yaw), y: look.pitch - (this.lastPitch ?? look.pitch) })
        this.lastYaw = look.yaw; this.lastPitch = look.pitch
        this.deathYaw = look.yaw
      } else {
        // From behind and above, turning to who it was.
        const by = f.find(p.killer)
        if (by && by !== p) this.deathYaw += turn(this.deathYaw, yawTo(by.x - x, by.z - z)) * Math.min(1, dt * 3)
        this.over = Math.min(1, (this.over || 0) + dt * 2)
        const [ax, , az] = ahead(this.deathYaw || 0, 0), h = Math.max(y, view.map.drowned) + 1.2, d = [-ax * .8, .6, -az * .8], far = Math.max(.3, view.world.ray(x, h, z, ...d, 3.6 * this.over + .4) - .25)
        cam.position.set(x + d[0] * far, h + d[1] * far, z + d[2] * far)
        cam.rotation.set(-.42, this.deathYaw || 0, 0, 'YXZ')
      }
    } else {
      // Behind the menu: around the map.
      const a = view.time * .035 + 2.2, m = view.map
      // From inside where there is no outside: one room after the other.
      if (m.inside) { const t = view.time / 11, l = m.regions, [x, y, z] = l[(t | 0) % l.length].at; cam.position.set(x, y + 2.2, z); cam.rotation.set(-.12, t * 1.6, 0, 'YXZ') } else {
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
