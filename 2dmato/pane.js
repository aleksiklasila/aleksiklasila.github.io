// One player's part of the screen: the view of its worm, and what it needs to
// know. Alone it is all of the screen.
import { View } from './view.js'
import { icon } from './icons.js'

const make = (tag, className, ...inside) => { const el = Object.assign(document.createElement(tag), { className }); el.append(...inside); return el }

export class Pane {
  // el: screen, map, health, slots, news and vignette. seat: who plays here,
  // on a split screen.
  constructor(el, seat = null) {
    this.el = el
    this.seat = seat
    this.view = new View(el.screen, el.map)
    this.aim = 0
    this.newsAt = 0
    this.worm = this.killer = this.spied = null
  }

  // For a split screen.
  static build(home, seat, color) {
    const el = {
      screen: make('canvas', 'screen'), map: make('canvas', 'map'), health: make('div', 'health', make('i', '')),
      slots: make('div', 'slots'), news: make('p', 'news'), vignette: make('div', 'vignette')
    }
    const box = make('section', 'pane', el.screen, el.vignette, make('div', 'me', el.health, el.map), el.news, el.slots)
    box.style.setProperty('--c', color)
    box.setAttribute('aria-label', `Player ${seat.slot + 1}`)
    home.append(box)
    const pane = new Pane(el, seat)
    pane.view.under = 56
    return pane
  }

  // from: another one of the same round, to share its picture of the ground.
  begin(game, worm, from) {
    Object.assign(this, { game, worm, killer: null, spied: null, idle: 0, aim: 0, shown: null, kit: '', counting: false })
    this.view.label = null
    this.view.load(game, from?.view)
    if (worm) this.view.follow(worm, 1)
  }

  news(text) {
    this.el.news.textContent = text
    this.el.news.classList.add('on')
    this.newsAt = performance.now() + 2000
  }

  // Whoever is out watches the others, their own team first.
  spy() {
    const { game, worm, spied, killer } = this
    if (spied && !spied.dead) return spied
    const list = game.worms.filter(w => !w.dead)
    this.spied = list.find(w => game.pals(w, worm)) ?? (list.includes(killer) ? killer : list[0]) ?? null
    if (this.spied) this.news(`Watching ${this.spied.name}`)
    return this.spied
  }

  follow() {
    const { worm, killer, game } = this
    // While dead, one watches whoever did it.
    const dead = worm.dead && worm.dead < 95 && killer && !killer.dead
    this.idle = worm.out ? this.idle + 1 : 0
    const other = this.idle > 70 && !game.over ? this.spy() : dead ? killer : null
    this.view.follow(other ?? worm, other ? .06 : .14)
  }

  hud(playing) {
    const { game, worm, el } = this, hp = Math.ceil(worm.hp / game.full * 100), low = hp < 35 && !worm.dead
    const full = s => s.load ? 1 - s.load / (game.loading(s.def) || 1) : s.ammo / s.def.clip
    el.health.firstChild.style.transform = `scaleX(${hp / 100})`
    el.health.setAttribute('aria-valuenow', hp)
    el.health.classList.toggle('low', low)
    if (playing) el.vignette.style.opacity = low ? .28 : 0
    const kit = worm.slots.map(s => s.key).join()
    if (kit !== this.kit) {
      this.kit = kit
      el.slots.replaceChildren(...worm.slots.map(s => { const box = make('div', '', make('i', ''), Object.assign(make('img', ''), { src: icon(s.key), alt: s.def.name })); box.title = s.def.name; return box }))
    }
    worm.slots.forEach((o, k) => {
      const box = el.slots.children[k]
      box.firstChild.style.transform = `scaleX(${full(o)})`
      box.className = (k === worm.cur ? 'on ' : '') + (o.load ? 'loading ' : '') + (o.loan ? 'loan' : '')
    })
    if (this.newsAt && performance.now() > this.newsAt) { el.news.classList.remove('on'); this.newsAt = 0 }
    const wait = !!worm.dead && !worm.out && !game.over && !this.newsAt
    if (wait) el.news.textContent = `Back in ${Math.ceil(worm.dead / 60)}`
    if (wait !== this.counting && !this.newsAt) el.news.classList.toggle('on', wait)
    this.counting = wait
    return full(worm.slots[worm.cur])
  }
}
