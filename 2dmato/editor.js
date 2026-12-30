// Draws a level: dirt, rock and air, where worms start and where crates fall.
import { Game } from './sim.js'
import { SIZES, AIR, DIRT, ROCK } from './shared.js'

const KINDS = { dirt: DIRT, rock: ROCK, air: AIR }
const UNDO = 25
// Right after a quick stroke a browser takes no tap for a click, so these
// listen for the finger itself. A key still comes as a click.
function press(el, act) {
  let mine = null
  el.addEventListener('pointerdown', e => { mine = e.pointerId })
  el.addEventListener('pointerup', e => { if (e.pointerId === mine && !el.disabled) act(); mine = null })
  el.addEventListener('pointercancel', () => { mine = null })
  el.addEventListener('click', e => { if (!e.detail) act() })
}
const MARKS = { starts: { most: 8, ink: '#7df0c4' }, spots: { most: 12, ink: '#ffcf61' } }

export class Editor {
  // done(level or null, play)
  constructor(root, done) {
    this.root = root
    this.canvas = root.querySelector('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.sheet = document.createElement('canvas')
    this.tool = 'dirt'
    this.size = 11
    this.mirror = false
    const $ = s => root.querySelector(s)
    for (const b of root.querySelectorAll('[data-draw]')) press(b, () => { this.tool = b.dataset.draw; this.show() })
    for (const b of root.querySelectorAll('[data-size]')) press(b, () => { this.size = +b.dataset.size; this.show() })
    press($('[data-do=mirror]'), () => { this.mirror = !this.mirror; this.show() })
    press($('[data-do=undo]'), () => this.undo())
    press($('[data-do=color]'), () => this.build(this.ground.cells, (this.ground.theme + 1) % 5))
    press($('[data-do=random]'), () => { this.keep(); this.build(new Game({ players: [], size: this.scale, ground: ['caves', 'open', 'solid'][Math.random() * 3 | 0] }).cells) })
    press($('[data-do=scale]'), () => { const all = Object.keys(SIZES); this.keep(); this.stretch(all[(all.indexOf(this.scale) + 1) % all.length]); this.show() })
    press($('[data-do=clear]'), () => this.flood(AIR))
    press($('[data-do=solid]'), () => this.flood(DIRT))
    $('[data-do=done]').addEventListener('click', () => done(this.result(), false))
    $('[data-do=play]').addEventListener('click', () => done(this.result(), true))
    this.name = $('input')
    this.name.addEventListener('keydown', e => e.stopPropagation())
    this.draw()
  }

  open(level) {
    this.past = []
    this.starts = level ? level.starts.map(p => [...p]) : []
    this.spots = level ? level.spots.map(p => [...p]) : []
    this.name.value = level?.name ?? ''
    this.scale = Object.keys(SIZES).find(k => SIZES[k][0] === level?.w) ?? 'normal'
    const [w, h] = SIZES[this.scale]
    // A floor to begin with, so that an empty level isn't just a pit.
    this.build(level?.cells ?? Uint8Array.from({ length: w * h }, (_, i) => i >= w * (h - 60) ? DIRT : AIR), level?.theme ?? 0)
    this.show()
  }

  // The same picture in another size.
  stretch(scale) {
    const { w: w0, h: h0, cells } = this.ground, [w, h] = SIZES[scale], out = new Uint8Array(w * h), k = w0 / w
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = cells[Math.min(h0 - 1, y * k | 0) * w0 + Math.min(w0 - 1, x * k | 0)]
    // The rock around the edge stays as thin as it was.
    const at = (x, y) => out[y * w + x], e = Math.ceil(3 / k)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.min(x, y, w - 1 - x, h - 1 - y) < e) out[y * w + x] = at(Math.max(e, Math.min(w - 1 - e, x)), Math.max(e, Math.min(h - 1 - e, y)))
    for (const key of Object.keys(MARKS)) this[key] = this[key].map(([x, y]) => [Math.round(x / k), Math.round(y / k)])
    this.scale = scale
    this.build(out)
  }

  build(cells, theme = this.ground.theme) {
    const [w, h] = SIZES[this.scale]
    this.ground = new Game({ players: [], crates: 0, seed: 7, level: { w, h, cells, theme, starts: [], spots: [] } })
    this.image = new ImageData(new Uint8ClampedArray(this.ground.px.buffer), w, h)
    if (this.canvas.width !== w) for (const c of [this.canvas, this.sheet]) { c.width = w; c.height = h }
    this.paint()
  }

  flood(kind) { this.keep(); this.build(new Uint8Array(this.ground.w * this.ground.h).fill(kind)) }

  keep() {
    this.past.push([this.ground.cells.slice(), this.starts.map(p => [...p]), this.spots.map(p => [...p]), this.scale])
    if (this.past.length > UNDO) this.past.shift()
    this.show()
  }

  undo() {
    const last = this.past.pop()
    if (!last) return
    this.starts = last[1]; this.spots = last[2]
    this.scale = last[3]
    this.build(last[0])
    this.show()
  }

  result() { return { name: this.name.value.trim() || 'Level', w: this.ground.w, h: this.ground.h, theme: this.ground.theme, cells: this.ground.cells, starts: this.starts, spots: this.spots } }

  show() {
    for (const b of this.root.querySelectorAll('[data-draw]')) b.setAttribute('aria-pressed', b.dataset.draw === this.tool)
    for (const b of this.root.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed', +b.dataset.size === this.size)
    this.root.querySelector('[data-do=mirror]').setAttribute('aria-pressed', this.mirror)
    this.root.querySelector('[data-do=scale]').textContent = `Size ${{ small: 'S', normal: 'M', large: 'L', huge: 'XL' }[this.scale]}`
    this.root.querySelector('[data-do=undo]').disabled = !this.past.length
  }

  draw() {
    let id = null, last = null
    const at = e => { const b = this.canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * this.ground.w, (e.clientY - b.top) / b.height * this.ground.h] }
    this.canvas.addEventListener('pointerdown', e => {
      e.preventDefault()
      if (id !== null || e.button) return
      const p = at(e)
      this.keep()
      if (MARKS[this.tool]) return this.mark(...p)
      id = e.pointerId
      this.canvas.setPointerCapture(id)
      last = p
      this.stroke(p, p)
    })
    this.canvas.addEventListener('pointermove', e => {
      this.over = e.pointerType === 'mouse' || id !== null ? at(e) : null
      if (e.pointerId !== id) return this.paint()
      // A fast finger skips a lot, the browser remembers what was between.
      for (const m of e.getCoalescedEvents?.() ?? []) { const p = at(m); this.stroke(last, p); last = p }
      const p = at(e)
      this.stroke(last, p)
      last = p
    })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.canvas.addEventListener(type, e => { if (e.pointerId === id || type === 'pointerleave') { if (e.pointerId === id && type !== 'pointerleave') id = null; this.over = null; this.paint() } })
    this.canvas.addEventListener('contextmenu', e => e.preventDefault())
  }

  // One sign stands for one place. A tap on it takes it away.
  mark(x, y) {
    const { w: W, h: H } = this.ground, k = W / 640, list = this[this.tool], old = list.findIndex(([u, v]) => Math.hypot(u - x, v - y) < 14 * k)
    if (old >= 0) list.splice(old, 1)
    else {
      const add = (x, y) => { if (list.length < MARKS[this.tool].most) list.push([Math.max(10, Math.min(W - 10, Math.round(x))), Math.max(10, Math.min(H - 10, Math.round(y)))]) }
      add(x, y)
      if (this.mirror && Math.abs(x - W / 2) > 14 * k) add(W - x, y)
    }
    this.paint()
  }

  // The brush is as wide on the screen whatever the size of the level.
  get brush() { return this.size * this.ground.w / 640 }

  stroke([x0, y0], [x1, y1]) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, this.brush / 3)))
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n
      this.dab(x, y)
      if (this.mirror) this.dab(this.ground.w - 1 - x, y)
    }
    this.paint()
  }

  dab(cx, cy) {
    const g = this.ground, { w: W, h: H } = g, r = this.brush, kind = KINDS[this.tool]
    // The border stays rock.
    const x0 = Math.max(3, Math.floor(cx - r)), x1 = Math.min(W - 4, Math.ceil(cx + r)), y0 = Math.max(3, Math.floor(cy - r)), y1 = Math.min(H - 4, Math.ceil(cy + r))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) g.cells[y * W + x] = kind
    if (x1 >= x0 && y1 >= y0) g.tint(x0 - 2, y0 - 2, x1 + 2, y1 + 2)
  }

  paint() {
    const c = this.ctx, d = this.ground.dirty, { w: W, h: H } = this.ground, u = W / 640
    if (d) this.sheet.getContext('2d').putImageData(this.image, 0, 0, d[0], d[1], d[2] - d[0], d[3] - d[1])
    this.ground.dirty = null
    c.drawImage(this.sheet, 0, 0)
    for (const [key, m] of Object.entries(MARKS)) for (const [x, y] of this[key]) {
      const box = (a, b, w, h, ink) => { c.fillStyle = ink; c.fillRect(x + a * u, y + b * u, w * u, h * u) }
      box(-9, -9, 18, 18, '#120c09')
      if (key === 'spots') { box(-6, -6, 12, 12, m.ink); box(-6, -1, 12, 2, '#6b4710') }
      else { box(-5, -7, 2, 14, m.ink); box(-3, -7, 9, 7, m.ink) }
    }
    if (this.mirror) { c.fillStyle = '#ffffff40'; c.fillRect(W / 2 - u / 2, 0, u, H) }
    if (this.over && !MARKS[this.tool]) { c.lineWidth = u; c.strokeStyle = '#fff'; c.beginPath(); c.arc(...this.over, this.brush, 0, Math.PI * 2); c.stroke() }
  }
}
