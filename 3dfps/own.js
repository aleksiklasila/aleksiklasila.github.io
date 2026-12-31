// The menu of one person who shares the screen: guns and controls, in their own
// part of the picture, while the match goes on for everybody else.
const HOLD = 360, NEXT = 110, SLIDE = 55

// What a gamepad asks for, held directions again and again: [dx, dy] and which
// buttons went down. What was held at first does not count.
export class Steps {
  constructor() { this.rest() }
  rest() { this.was = Array(17).fill(true); this.dir = null; this.first = false }
  // fast: whether left and right move along something long.
  read(p, now, fast) {
    const b = p.buttons.map(o => o.value > .5 || o.pressed), a = p.axes, was = this.was
    this.was = b
    const x = b[15] || a[0] > .6 ? 1 : b[14] || a[0] < -.6 ? -1 : 0, y = b[13] || a[1] > .6 ? 1 : b[12] || a[1] < -.6 ? -1 : 0, dir = y ? `0,${y}` : `${x},0`
    let go = null
    if (this.dir === null) { if (dir === '0,0') this.dir = dir }
    else {
      if (dir !== this.dir) { this.dir = dir; this.next = now; this.first = true }
      if (dir !== '0,0' && now >= this.next) { this.next = now + (this.first ? HOLD : fast && x ? SLIDE : NEXT); this.first = false; go = dir.split(',').map(Number) }
    }
    return { go, hit: b.flatMap((v, i) => v && !was[i] ? [i] : []), both: !!(b[10] && b[11] && !(was[10] && was[11])) }
  }
}

const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }

export class Own {
  // on: rows() what there is to change, shut() when it closed. A row has a label
  // and either act(), or show() and by(±1), and may have about(): { text, bars }.
  constructor(box, on) {
    this.box = box; this.on = on
    this.steps = new Steps()
    this.at = 0
    this.isOpen = false
  }
  open() {
    if (this.isOpen) return
    this.isOpen = true
    this.at = 0
    this.steps.rest()
    this.draw()
    this.box.hidden = false
    this.box.parentElement.classList.add('owns')
  }
  // Only the panel: the rest is up to whoever closes it.
  hide() { this.isOpen = false; this.box.hidden = true; this.box.replaceChildren(); this.box.parentElement.classList.remove('owns') }
  close() { if (!this.isOpen) return; this.hide(); this.on.shut() }

  draw() {
    const top = this.box.querySelector('ul')?.scrollTop || 0
    this.rows = this.on.rows()
    this.at = Math.min(this.at, this.rows.length - 1)
    const list = el('ul')
    this.rows.forEach((r, i) => {
      const li = el('li', i === this.at ? 'on' : ''), tap = (e, f) => e.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); this.at = i; f() })
      if (r.act) { const b = el('button', '', r.label); tap(b, () => this.go(1, 0, true)); li.className += ' act'; li.append(b) }
      else {
        const less = el('button', '', '‹'), more = el('button', '', '›')
        less.setAttribute('aria-label', `${r.label}: less`); more.setAttribute('aria-label', `${r.label}: more`)
        tap(less, () => this.go(-1, 0)); tap(more, () => this.go(1, 0))
        li.append(el('span', '', r.label), less, el('b', '', r.show()), more)
      }
      list.append(li)
    })
    this.box.replaceChildren(list)
    const a = this.rows[this.at].about?.()
    if (a) {
      const p = el('p', '', a.text)
      for (const [name, v] of a.bars || []) { const s = el('span', '', name), i = el('i'), fill = el('i'); fill.style.width = `${Math.max(5, Math.min(100, v))}%`; i.append(fill); s.append(i); p.append(s) }
      this.box.append(p)
    }
    list.scrollTop = top
    list.children[this.at].scrollIntoView({ block: 'nearest' })
  }
  go(dx, dy, press) {
    const n = this.rows.length, r = this.rows[this.at]
    if (dy) this.at = (this.at + dy + n) % n
    else if (r.act) { if (press) r.act(); if (!this.isOpen || !press) return }
    else r.by(dx)
    this.draw()
  }

  // p: the gamepad of the one it belongs to, or nothing.
  frame(p, now) {
    if (!this.isOpen || !p) return
    const { go, hit, both } = this.steps.read(p, now, this.rows[this.at].long)
    if (hit.includes(1) || hit.includes(9) || both) return this.close()
    if (hit.includes(0)) return this.go(1, 0, true)
    if (go) this.go(...go)
  }
  // True if the key meant something here.
  key(code) {
    if (code === 'Escape' || code === 'KeyP') this.close()
    else if (code === 'Enter' || code === 'Space') this.go(1, 0, true)
    else if (KEYS[code]) this.go(...KEYS[code])
    else return false
    return true
  }
}
