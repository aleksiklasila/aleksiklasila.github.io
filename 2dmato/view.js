// Draws the game in its own big pixels, then scales that up.
import { ZONE } from './shared.js'

const SPRITE = {
  stand: ['..ooo..', '.oowko.', '.oooooo', '..ooo..', '.oolo..', '.oolo..', 'ooooo..'],
  walk: ['..ooo..', '.oowko.', '.oooooo', '..ooo..', '.oolo..', 'ooolo..', '.o.oo..']
}
const TAU = Math.PI * 2
export const CRATE = { health: ['#f4efe9', '#d8372c'], ammo: ['#e5b64a', '#6b4710'], power: ['#ff7a2b', '#fff3c4'], shield: ['#4fc3ff', '#ffffff'], gun: ['#b06bff', '#ffffff'], speed: ['#7cc04f', '#ffffff'], rapid: ['#ff6fae', '#ffffff'], ghost: ['#5d6670', '#ffffff'] }
// Lights: how wide and in what color.
const GLOW = { flame: [9, '255,140,40'], plasma: [12, '80,150,255'], rocket: [11, '255,150,60'], mini: [7, '255,150,60'], nuke: [22, '255,190,80'], buster: [12, '255,150,60'], hole: [26, '150,70,255'], ice: [8, '120,210,255'], leech: [8, '255,60,90'], blink: [12, '90,240,220'], spark: [6, '255,180,70'] }
const calm = matchMedia('(prefers-reduced-motion:reduce)')
const css = c => `rgb(${c & 255},${c >> 8 & 255},${c >> 16 & 255})`

export class View {
  constructor(canvas, map) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: false })
    this.small = document.createElement('canvas')
    this.low = this.small.getContext('2d', { alpha: false })
    this.map = map
    map.width = 160; map.height = 100
    this.mapCtx = map.getContext('2d', { alpha: false })
    this.cam = { x: 320, y: 200 }
    this.zoom = this.big = this.text = 1
    // CSS pixels at the bottom that something else covers.
    this.under = 0
    this.flash = 0
    this.lights = new Map()
    this.shake = 0
    this.label = null
    this.sums = []
    this.sprites = new Map()
    this.resize()
  }

  // from: another view of the same game. They share the picture of the ground.
  load(game, from) {
    this.game = game
    const { w, h } = game
    this.flash = 0
    this.sums = []
    if (from) return void Object.assign(this, { image: from.image, ground: from.ground, gctx: from.gctx })
    this.image = new ImageData(new Uint8ClampedArray(game.px.buffer), w, h)
    if (this.ground?.width !== w) {
      this.ground = Object.assign(document.createElement('canvas'), { width: w, height: h })
      this.gctx = this.ground.getContext('2d')
    }
    game.dirty = [0, 0, w, h]
  }

  resize() {
    const wide = this.canvas.clientWidth || innerWidth, high = this.canvas.clientHeight || innerHeight, dpr = Math.min(3, devicePixelRatio || 1), touch = document.body.classList.contains('touch')
    this.canvas.width = Math.round(wide * dpr)
    this.canvas.height = Math.round(high * dpr)
    // About the same area for every shape of screen.
    this.scale = Math.max(1, Math.round(Math.sqrt(wide * high) / ((touch ? 215 : 270) * this.zoom) * dpr))
    this.dpr = dpr
    this.vw = this.canvas.width / this.scale
    this.vh = this.canvas.height / this.scale
    this.small.width = Math.ceil(this.vw) + 2
    this.small.height = Math.ceil(this.vh) + 2
    // Room below the ground, so that thumbs never cover the worm.
    this.below = touch ? Math.min(this.vh * .3, 190 * this.big * dpr / this.scale) : this.under * this.text * dpr / this.scale
  }

  // From the game to CSS pixels.
  where(x, y) {
    const k = this.scale / this.dpr
    return { x: (x - this.cam.x + this.vw / 2) * k, y: (y - this.cam.y + this.vh / 2) * k }
  }

  follow(w, quick = .14) {
    const look = w.dead ? 0 : Math.min(this.vw, this.vh) * .12, high = this.below * .35
    const x = w.x + Math.cos(w.aim) * look, y = w.y + Math.sin(w.aim) * look + high
    const fit = (v, half, size, more) => half * 2 >= size + more ? (size + more) / 2 : Math.max(half, Math.min(size + more - half, v))
    this.cam.x += (fit(x, this.vw / 2, this.game.w, 0) - this.cam.x) * quick
    this.cam.y += (fit(y, this.vh / 2, this.game.h, this.below) - this.cam.y) * quick
  }

  // Light on what is around. Drawn once for each kind.
  shine(x, y, size, ink, k = 1) {
    let c = this.lights.get(ink)
    if (!c) {
      c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 })
      const g = c.getContext('2d'), f = g.createRadialGradient(16, 16, 0, 16, 16, 16)
      f.addColorStop(0, `rgba(${ink},.55)`); f.addColorStop(.4, `rgba(${ink},.2)`); f.addColorStop(1, `rgba(${ink},0)`)
      g.fillStyle = f
      g.fillRect(0, 0, 32, 32)
      this.lights.set(ink, c)
    }
    this.low.globalAlpha = Math.max(0, Math.min(1, k))
    this.low.drawImage(c, x - size, y - size, size * 2, size * 2)
    this.low.globalAlpha = 1
  }

  sprite(w, frame) {
    const key = w.color + frame + w.face
    let c = this.sprites.get(key)
    if (c) return c
    c = document.createElement('canvas')
    c.width = 9; c.height = 9
    const g = c.getContext('2d'), rows = SPRITE[frame]
    const each = f => rows.forEach((row, y) => [...row].forEach((p, x) => { if (p !== '.') f(p, 1 + (w.face > 0 ? x : 6 - x), y + 1) }))
    g.fillStyle = '#120c09'
    each((p, x, y) => { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3) })
    each((p, x, y) => { g.fillStyle = p === 'w' ? '#fff' : p === 'k' ? '#111' : p === 'l' ? w.light : w.color; g.fillRect(x, y, 1, 1) })
    this.sprites.set(key, c)
    return c
  }

  draw(me) {
    const g = this.game, c = this.low
    if (g.dirty) {
      const [a, b, d, e] = g.dirty
      this.gctx.putImageData(this.image, 0, 0, a, b, d - a, e - b)
      g.dirty = null
    }
    const kick = this.shake > .1 && !calm.matches ? this.shake : 0
    this.shake *= .86
    const left = this.cam.x - this.vw / 2 + (Math.random() - .5) * kick, top = this.cam.y - this.vh / 2 + (Math.random() - .5) * kick
    const ox = Math.floor(left), oy = Math.floor(top)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#1b1614'
    c.fillRect(0, 0, this.small.width, this.small.height)
    c.translate(-ox, -oy)
    c.drawImage(this.ground, 0, 0)
    const dot = (x, y, s, ink) => { c.fillStyle = ink; c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s) }

    if (g.zone) this.ring(g.zone, g.tick)
    // A trap is drawn like the real thing. Whoever left it sees a red dot.
    for (const k of [...g.crates, ...g.shots.filter(s => s.def.look === 'trap').map(s => ({ x: s.x, y: s.y - 3, kind: 'health' }))]) {
      const x = Math.round(k.x) - 4, y = Math.round(k.y) - 4
      c.fillStyle = '#120c09'; c.fillRect(x, y, 9, 9)
      const [box, sign] = CRATE[k.kind]
      c.fillStyle = box; c.fillRect(x + 1, y + 1, 7, 7)
      c.fillStyle = sign
      if (k.kind === 'health') { c.fillRect(x + 4, y + 2, 1, 5); c.fillRect(x + 2, y + 4, 5, 1) }
      else if (k.kind === 'ammo') for (const u of [2, 4, 6]) c.fillRect(x + u, y + 3, 1, 4)
      else if (k.kind === 'power') { c.fillRect(x + 4, y + 2, 2, 2); c.fillRect(x + 3, y + 4, 3, 1); c.fillRect(x + 3, y + 5, 2, 2) }
      else if (k.kind === 'gun') { c.fillRect(x + 2, y + 3, 5, 2); c.fillRect(x + 2, y + 5, 2, 1) }
      else if (k.kind === 'speed') for (const u of [2, 5]) { c.fillRect(x + u, y + 2, 1, 5); c.fillRect(x + u + 1, y + 3, 1, 3); c.fillRect(x + u + 2, y + 4, 1, 1) }
      else if (k.kind === 'rapid') for (const v of [2, 4, 6]) c.fillRect(x + 2, y + v, 5, 1)
      else if (k.kind === 'ghost') { c.fillRect(x + 2, y + 2, 5, 4); for (const u of [2, 4, 6]) c.fillRect(x + u, y + 6, 1, 1); c.fillStyle = box; c.fillRect(x + 3, y + 3, 1, 1); c.fillRect(x + 5, y + 3, 1, 1) }
      else { c.fillRect(x + 2, y + 2, 5, 3); c.fillRect(x + 3, y + 5, 3, 1); c.fillRect(x + 4, y + 6, 1, 1) }
    }
    if (me && !g.over) for (const s of g.shots) if (s.def.look === 'trap' && (s.owner === me || g.pals(s.owner, me))) dot(s.x, s.y - 7, 1, '#ff8268')

    for (const s of g.shots) if (s.def.look === 'harpoon' && s.owner && !s.owner.dead) this.line(s.owner.x, s.owner.y, s.x, s.y, '#8a8178', 1)
    for (const w of g.worms) if (w.rope) this.line(w.x, w.y, w.rope.x, w.rope.y, '#d9c08c', 1)
    for (const w of g.worms) if (w.rope) dot(w.rope.x, w.rope.y, 3, '#f3e3bd')

    for (const w of g.worms) {
      if (w.dead || w.safe && g.tick % 10 < 4) continue
      const x = Math.round(w.x), y = Math.round(w.y)
      // Others see somebody hidden only when they shoot or get hurt.
      const seen = !w.ghost ? 1 : w === me || g.pals(w, me) ? .45 : w.flash || w.hurt ? .5 : .04
      if (w.speed && Math.abs(w.vx) > .5) for (let k = 1; k < 4; k++) dot(w.x - w.vx * k * 3, w.y + (g.tick + k) % 5 - 2, 1, '#b7e88f')
      c.globalAlpha = seen
      c.drawImage(this.sprite(w, w.ground && w.step % 8 > 4 ? 'walk' : 'stand'), x - 4, y - 5)
      if (seen < .1) { c.globalAlpha = 1; continue }
      c.globalAlpha = 1
      if (w.cold) { c.globalAlpha = .5; c.fillStyle = '#8fdcff'; c.fillRect(x - 3, y - 4, 7, 8); c.globalAlpha = 1; dot(w.x + Math.sin(g.tick * .1 + w.id) * 5, w.y - 5 + g.tick % 20 / 2, 1, '#e6faff') }
      if (w.flash) { dot(w.x + Math.cos(w.aim) * 8, w.y + Math.sin(w.aim) * 8, 4, '#ffd98a'); dot(w.x + Math.cos(w.aim) * 9, w.y + Math.sin(w.aim) * 9, 2, '#fff') }
      if (w.shield && (w.shield > 120 || g.tick % 12 < 7)) { c.strokeStyle = '#4fc3ff'; c.lineWidth = 1; c.beginPath(); c.arc(x + .5, y + .5, 7.5, 0, TAU); c.stroke() }
      if (w.power && (w.power > 120 || g.tick % 12 < 7)) for (let k = 0; k < 3; k++) dot(w.x + Math.cos(g.tick * .16 + k * 2.1) * 7, w.y + Math.sin(g.tick * .16 + k * 2.1) * 7, 2, '#ff7a2b')
      if (w.hurt > 4) { c.globalAlpha = .55; c.fillStyle = '#fff'; c.fillRect(x - 2, y - 3, 5, 7); c.globalAlpha = 1 }
      for (let k = 1; k < 7; k++) dot(w.x + Math.cos(w.aim) * k, w.y + .5 + Math.sin(w.aim) * k, k < 4 ? 2 : 1, k < 4 ? '#37322f' : '#a8a29c')
    }

    for (const s of g.shots) this.shot(s, dot)
    for (const b of g.beams) {
      const k = 1 - b.t / b.life
      c.globalAlpha = k
      if (b.kind === 2) this.bolt(b)
      else this.line(b.x0, b.y0, b.x1, b.y1, b.kind ? '#7fe9ff' : '#ff3d5a', b.kind && k > .5 ? 2 : 1)
      dot(b.x1, b.y1, 3, b.kind ? '#fff' : '#ffd6dc')
      c.globalAlpha = 1
    }
    for (const b of g.bits) {
      const k = b.life / b.full
      if (b.kind === 'smoke') { c.globalAlpha = Math.min(.75, k * 1.2); dot(b.x, b.y, k > .6 ? 2 : 3, k > .5 ? '#b9b2ab' : '#6b645e'); c.globalAlpha = 1 }
      else if (b.kind === 'dust') { c.globalAlpha = k * .7; dot(b.x, b.y, 2, '#b08a5c'); c.globalAlpha = 1 }
      else if (b.kind === 'glint') dot(b.x, b.y, 1, k > .5 ? '#fff6cf' : '#ffb648')
      else if (b.kind === 'shell') dot(b.x, b.y, 1, '#e0b04a')
      else if (b.kind === 'fire') dot(b.x, b.y, k > .4 ? 3 : 2, k > .7 ? '#fff2b0' : k > .4 ? '#ffb13b' : '#c8441b')
      else if (b.kind === 'mote') dot(b.x, b.y, 1, k > .4 ? '#b06bff' : '#e6d2ff')
      else dot(b.x, b.y, b.kind === 'gib' ? 2 : 1, css(b.ink))
    }
    for (const b of g.booms) {
      const r = b.r * Math.min(1, .5 + b.t / 9)
      c.beginPath(); c.arc(b.x, b.y, r, 0, TAU)
      if (b.t < 5) { c.fillStyle = b.t < 2 ? '#fffbe0' : '#ffb648'; c.fill() }
      else { c.strokeStyle = '#e8742a'; c.lineWidth = 1.5; c.stroke() }
      if (b.r > 12) { c.globalAlpha = .5 * (1 - b.t / 12); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y, b.r * (.8 + b.t / 9), 0, TAU); c.stroke(); c.globalAlpha = 1 }
    }
    c.globalCompositeOperation = 'lighter'
    for (const s of g.shots) { const l = GLOW[s.def.look]; if (l) this.shine(s.x, s.y, l[0], l[1], s.def.look === 'flame' ? .5 : 1) }
    for (const b of g.booms) this.shine(b.x, b.y, b.r * 3, '255,170,80', 1.4 * (1 - b.t / 12))
    for (const b of g.beams) if (b.kind) this.shine(b.x1, b.y1, 18, '110,220,255', 1 - b.t / b.life)
    for (const w of g.worms) if (w.flash && !w.dead) this.shine(w.x + Math.cos(w.aim) * 9, w.y + Math.sin(w.aim) * 9, 14, '255,200,110')
    c.globalCompositeOperation = 'source-over'
    if (this.flash > .03 && !calm.matches) { c.globalAlpha = this.flash; c.fillStyle = '#fff6df'; c.fillRect(ox, oy, this.small.width, this.small.height); c.globalAlpha = 1 }
    this.flash *= .84
    if (me && !me.dead && !g.over) this.cross(me, dot)

    const big = this.ctx, s = this.scale
    big.imageSmoothingEnabled = false
    big.drawImage(this.small, Math.round((ox - left) * s), Math.round((oy - top) * s), this.small.width * s, this.small.height * s)
    this.names(me)
    this.tally(Math.max(0, Math.min(6, g.tick - (this.seen ?? g.tick))))
    this.seen = g.tick
    if (g.tick % 6 === 0) this.chart(me)
  }

  line(x0, y0, x1, y1, ink, size) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
    this.low.fillStyle = ink
    for (let k = 0; k <= n; k++) this.low.fillRect(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), size, size)
  }

  bolt(b) {
    const n = Math.max(2, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 9 | 0)
    let x = b.x0, y = b.y0
    for (let k = 1; k <= n; k++) {
      const u = k < n ? (Math.random() - .5) * 9 : 0, v = k < n ? (Math.random() - .5) * 9 : 0, to = [b.x0 + (b.x1 - b.x0) * k / n + u, b.y0 + (b.y1 - b.y0) * k / n + v]
      this.line(x, y, ...to, k % 2 ? '#e8fbff' : '#8fdcff', 1);
      [x, y] = to
    }
  }

  // The place to hold, and by its color who does.
  ring(z, tick) {
    const c = this.low, ink = z.owner ? z.owner.color : z.busy ? '#ff8268' : '#ffffff'
    c.globalAlpha = .1
    c.fillStyle = ink
    c.beginPath(); c.arc(z.x, z.y, ZONE, 0, TAU); c.fill()
    c.globalAlpha = 1
    for (let k = 0; k < 36; k++) {
      if ((k + (tick / 12 | 0)) % 4 > 1) continue
      const a = k / 36 * TAU
      c.fillRect(Math.round(z.x + Math.cos(a) * ZONE), Math.round(z.y + Math.sin(a) * ZONE), 1, 1)
    }
  }

  cross(w, dot) {
    const s = w.slots[w.cur], ink = w.struck ? '#ff4a35' : s.load ? '#a39a92' : '#fff'
    for (const d of [16, 23]) dot(w.x + Math.cos(w.aim) * d, w.y + Math.sin(w.aim) * d, 1, ink)
    const x = Math.round(w.x + Math.cos(w.aim) * 32), y = Math.round(w.y + Math.sin(w.aim) * 32), c = this.low
    c.fillStyle = ink
    for (const [u, v] of [[-3, 0], [-2, 0], [2, 0], [3, 0], [0, -3], [0, -2], [0, 2], [0, 3]]) c.fillRect(x + u, y + v, 1, 1)
  }

  shot(s, dot) {
    const { x, y } = s, look = s.def.look, v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v, t = s.t
    if (look === 'shot') { dot(x - ux * 2, y - uy * 2, 1, '#b98f3b'); dot(x, y, 1, '#ffe89a') }
    else if (look === 'long') this.line(x - ux * 9, y - uy * 9, x, y, '#fff3c4', 1)
    else if (look === 'rocket') { for (let k = 0; k < 5; k++) dot(x - ux * k, y - uy * k, 2, k ? '#dcd6cf' : '#e0442f'); dot(x - ux * 6, y - uy * 6, 2, t % 4 < 2 ? '#ffd75e' : '#ff8a2b') }
    else if (look === 'flame') dot(x, y, t < 18 ? 2 : 3, t < 10 ? '#fff2b0' : t < 28 ? '#ffa32e' : '#d1481c')
    else if (look === 'mine') { dot(x, y - .5, 5, '#120c09'); dot(x, y - .5, 3, '#59636b'); if (t > s.def.arm && t % 40 < 20) dot(x, y - 1, 1, '#ff3b30') }
    else if (look === 'trap') return
    else if (look === 'plasma') { dot(x, y, 4, '#4f9dff'); dot(x, y, 2, '#e4fbff') }
    else if (look === 'ricochet') { this.line(x - ux * 6, y - uy * 6, x, y, '#8fcfff', 1); dot(x, y, 2, '#fff') }
    else if (look === 'sticky') { dot(x, y, 5, '#120c09'); dot(x, y, 3, s.def.fuse - t < 45 && t % 8 < 4 ? '#fff' : '#b06bff') }
    else if (look === 'saw') { dot(x, y, 7, '#5d6670'); dot(x, y, 5, '#c8d0d6'); const a = t * .7; for (let k = 0; k < 4; k++) dot(x + Math.cos(a + k * TAU / 4) * 4, y + Math.sin(a + k * TAU / 4) * 4, 2, '#e6ebef'); dot(x, y, 1, '#333') }
    else if (look === 'hole') {
      const c = this.low, r = s.still ? 7 + Math.sin(t * .3) : 3
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#08040f'; c.fill(); c.strokeStyle = '#b06bff'; c.lineWidth = 1; c.stroke()
      if (s.still) for (let k = 0; k < 6; k++) { const a = t * .12 + k * TAU / 6; dot(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 1, '#d7b3ff') }
    }
    else if (look === 'nuke') { for (let k = 0; k < 9; k++) dot(x - ux * k, y - uy * k, 4, k < 2 ? '#ffd65c' : k % 4 === 0 ? '#ffd65c' : '#4b7d34'); dot(x - ux * 11, y - uy * 11, 3, t % 4 < 2 ? '#ffd75e' : '#ff8a2b') }
    else if (look === 'puff') { this.low.globalAlpha = .5; dot(x, y, 3 + t / 8 | 0, '#dff4ff'); this.low.globalAlpha = 1 }
    else if (look === 'drill') { dot(x - ux * 3, y - uy * 3, 5, '#5d6670'); dot(x, y, 3, '#e6ebef') }
    else if (look === 'spikes') { dot(x, y, 5, '#5d6670'); for (const [u, v] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) dot(x + u, y + v, 1, '#e6ebef') }
    else if (look === 'napalm') { dot(x, y, 5, '#120c09'); dot(x, y, 3, t % 6 < 3 ? '#ff9a3c' : '#ffd65c') }
    else if (look === 'mini') { this.line(x - ux * 3, y - uy * 3, x, y, '#dcd6cf', 1); dot(x - ux * 4, y - uy * 4, 1, t % 4 < 2 ? '#ffd75e' : '#ff8a2b') }
    else if (look === 'flak') { dot(x, y, 3, '#37322f'); dot(x, y, 1, '#ffb648') }
    else if (look === 'banana') { const a = t * .25; for (let k = -2; k < 3; k++) dot(x + Math.cos(a + k * .55) * 3, y + Math.sin(a + k * .55) * 3, 2, k === -2 || k === 2 ? '#8a6420' : '#ffdf4f') }
    else if (look === 'buster') { for (let k = 0; k < 7; k++) dot(x - ux * k, y - uy * k, 3, k < 2 ? '#98a2ab' : '#a5562e'); dot(x - ux * 8, y - uy * 8, 2, t % 4 < 2 ? '#ffd75e' : '#ff8a2b') }
    else if (look === 'ice') { this.line(x - ux * 4, y - uy * 4, x, y, '#8fdcff', 1); dot(x, y, 2, '#f2fdff') }
    else if (look === 'gas') { dot(x, y, 5, '#120c09'); dot(x, y, 3, '#9bd13c') }
    else if (look === 'fume') { this.low.globalAlpha = Math.min(.34, (s.def.life - t) / 200, t / 40 + .1); dot(x, y, 9 + Math.sin(t * .05 + s.id) * 2 | 0, '#8fbf34'); dot(x, y, 5, '#c5e86a'); this.low.globalAlpha = 1 }
    else if (look === 'blink') { dot(x, y, 4, '#2fbfae'); dot(x, y, 2, '#dffff9') }
    else if (look === 'harpoon') { this.line(x - ux * 7, y - uy * 7, x, y, '#c8d0d6', 1); dot(x, y, 3, '#e6ebef') }
    else if (look === 'leech') { dot(x - ux * 2, y - uy * 2, 1, '#8c1f35'); dot(x, y, 2, '#ff4a68') }
    else if (look === 'turret') {
      dot(x, y - .5, 5, '#120c09'); dot(x, y - .5, 3, '#59636b')
      if (s.still) { const a = s.look ?? -.5; for (let k = 0; k < 6; k++) dot(x + Math.cos(a) * k, y - 4 + Math.sin(a) * k, 2, '#98a2ab'); dot(x, y - 4, 3, s.owner?.color ?? '#fff') }
    }
    else if (look === 'frog') { const v = s.still ? 0 : 1; dot(x, y - 1, 5, '#120c09'); dot(x, y - 1 - v, 4, '#6fc24a'); dot(x + (s.vx < 0 ? -2 : 2), y - 3 - v, 1, '#fff'); if (t > s.def.fuse - 60 && t % 10 < 5) dot(x, y - 1 - v, 2, '#ff5a3c') }
    else if (look === 'dirt') dot(x, y, 4, '#8d5d32')
    else if (look === 'spark') dot(x, y, t % 4 < 2 ? 2 : 1, '#ffc24a')
    else {
      const blink = s.def.fuse - t < 40 && t % 8 < 4
      dot(x, y, look === 'bomblet' ? 3 : 5, '#120c09')
      dot(x, y, look === 'bomblet' ? 1 : 3, blink ? '#fff' : look === 'grenade' ? '#6fb04a' : '#d9843b')
    }
  }

  // The damage one does. What hits the same worm quickly adds up.
  sum(w, amount) {
    const old = this.sums.find(s => s.who === w && s.t < 30 && !s.last)
    if (old) { old.v += amount; old.t = Math.min(old.t, 12) }
    else this.sums.push({ who: w, v: amount, x: w.x, y: w.y - 16, t: 0 })
  }

  // Letters stay sharp, on top of the big pixels.
  names(me) {
    const big = this.ctx, d = this.dpr, t = d * this.text
    big.font = `600 ${11 * t}px system-ui,sans-serif`
    big.textAlign = 'center'
    if (me && !me.dead && this.label && this.game.tick < this.label.until) {
      const p = this.where(me.x, me.y - 11)
      big.lineWidth = 3 * d
      big.lineJoin = 'round'
      big.strokeStyle = '#000b'
      big.strokeText(this.label.text, p.x * d, p.y * d)
      big.fillStyle = '#fff'
      big.fillText(this.label.text, p.x * d, p.y * d)
    }
    for (const w of this.game.worms) {
      if (w === me || w.dead || w.ghost && !w.hurt && !this.game.pals(w, me)) continue
      const p = this.where(w.x, w.y - 9), x = p.x * d, y = p.y * d, wide = 26 * t
      if (x < -50 || y < -20 || x > this.canvas.width + 50 || y > this.canvas.height + 20) continue
      big.fillStyle = '#000a'
      big.fillRect(x - wide / 2 - d, y - 4 * d, wide + 2 * d, 5 * d)
      big.fillStyle = w.color
      big.fillRect(x - wide / 2, y - 3 * d, wide * Math.max(0, w.hp) / this.game.full, 3 * d)
      big.lineWidth = 3 * d
      big.lineJoin = 'round'
      big.strokeStyle = '#000b'
      big.strokeText(w.name, x, y - 8 * t)
      big.fillStyle = '#fff'
      big.fillText(w.name, x, y - 8 * t)
    }
  }

  tally(steps) {
    for (const s of this.sums) s.t += steps
    this.sums = this.sums.filter(s => s.t < 55)
    const big = this.ctx, d = this.dpr
    big.font = `800 ${13 * d * this.text}px system-ui,sans-serif`
    big.textAlign = 'center'
    big.lineWidth = 3 * d
    big.lineJoin = 'round'
    for (const s of this.sums) {
      const p = this.where(s.x + 7, s.y - s.t * .16)
      big.globalAlpha = Math.min(1, (55 - s.t) / 15)
      big.strokeStyle = '#000b'
      big.strokeText(Math.round(s.v), p.x * d, p.y * d)
      big.fillStyle = '#ffcf61'
      big.fillText(Math.round(s.v), p.x * d, p.y * d)
    }
    big.globalAlpha = 1
  }

  chart(me, c = this.mapCtx) {
    const k0 = 160 / this.game.w
    c.imageSmoothingEnabled = true
    c.drawImage(this.ground, 0, 0, 160, 100)
    const z = this.game.zone
    if (z) { c.strokeStyle = z.owner ? z.owner.color : '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(z.x * k0, z.y * k0, ZONE * k0, 0, TAU); c.stroke() }
    for (const k of this.game.crates) { c.fillStyle = CRATE[k.kind][0]; c.fillRect(k.x * k0 - 1, k.y * k0 - 1, 3, 3) }
    for (const w of this.game.worms) {
      if (w.dead || w.ghost && w !== me && !this.game.pals(w, me)) continue
      const s = w === me ? 7 : 5
      c.fillStyle = w === me ? '#fff' : '#000'
      c.fillRect(w.x * k0 - s / 2, w.y * k0 - s / 2, s, s)
      c.fillStyle = w.color
      c.fillRect(w.x * k0 - s / 2 + 1, w.y * k0 - s / 2 + 1, s - 2, s - 2)
    }
  }
}
