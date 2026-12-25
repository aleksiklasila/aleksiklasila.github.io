// A player's own picture: 32 by 32 points, each clear (the player's colour
// shows through), black or white. Three points make one character.
export const SIZE = 32
const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const LENGTH = Math.ceil(SIZE * SIZE / 3)
export const isPic = s => typeof s === 'string' && (s === '' || s.length === LENGTH && /^[\w-]+$/.test(s))
export function pack(dots) {
  if (!dots.some(Boolean)) return ''
  let s = ''
  for (let i = 0; i < SIZE * SIZE; i += 3) s += CODE[dots[i] | (dots[i + 1] ?? 0) << 2 | (dots[i + 2] ?? 0) << 4]
  return s
}
export function unpack(s) {
  const dots = new Uint8Array(SIZE * SIZE)
  for (let i = 0; s && i < dots.length; i++) dots[i] = (CODE.indexOf(s[Math.floor(i / 3)]) >> i % 3 * 2 & 3) % 3
  return dots
}
export function put(canvas, dots) {
  canvas.width = canvas.height = SIZE
  const c = canvas.getContext('2d'), image = c.createImageData(SIZE, SIZE)
  dots.forEach((d, i) => { if (d) image.data.set(d === 1 ? [20, 20, 24, 255] : [255, 255, 255, 255], i * 4) })
  c.putImageData(image, 0, 0)
}
const urls = new Map()
export function url(pic) {
  if (!urls.has(pic)) {
    if (urls.size > 60) urls.clear()
    const canvas = document.createElement('canvas')
    put(canvas, unpack(pic))
    urls.set(pic, canvas.toDataURL())
  }
  return urls.get(pic)
}

// The pad. changed(pic) after every stroke, so the others can watch.
export class Pad {
  constructor(canvas, changed) {
    Object.assign(this, { canvas, changed, pen: 1 })
    this.load('')
    canvas.onpointerdown = e => {
      if (this.finger !== undefined) return
      e.preventDefault()
      this.finger = e.pointerId
      canvas.setPointerCapture(e.pointerId)
      this.last = undefined
      this.to(e)
    }
    canvas.onpointermove = e => { if (e.pointerId === this.finger) this.to(e) }
    canvas.onpointerup = canvas.onpointercancel = e => {
      if (e.pointerId !== this.finger) return
      this.finger = undefined
      changed(pack(this.dots))
    }
  }
  load(pic) { this.dots = unpack(pic); put(this.canvas, this.dots) }
  clear() { this.load(''); this.changed('') }
  to(e) {
    const r = this.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * SIZE, y = (e.clientY - r.top) / r.height * SIZE
    const [a, b] = this.last ?? [x, y], steps = Math.ceil(Math.hypot(x - a, y - b) * 2) || 1
    for (let i = 0; i <= steps; i++) this.dab(a + (x - a) * i / steps, b + (y - b) * i / steps)
    this.last = [x, y]
    put(this.canvas, this.dots)
  }
  dab(x, y) {
    const wide = this.pen ? 1.2 : 2.2 // the rubber is wider
    for (let v = Math.floor(y - wide); v <= y + wide; v++) for (let u = Math.floor(x - wide); u <= x + wide; u++)
      if (u >= 0 && v >= 0 && u < SIZE && v < SIZE && Math.hypot(u + .5 - x, v + .5 - y) <= wide) this.dots[v * SIZE + u] = this.pen
  }
}
