// Layouts for the next matches. They are made ahead, while someone is in the menu, so
// that nobody has to wait for one, and kept for the next visit. Of those that are
// ready the one is taken that is least like the last ones.
import { SITES, build } from './maps.js'
import { find, check, apart } from './find.js'
import { sum } from './shared.js'

const KEEPS = 3, PAST = 6
const pause = () => new Promise(r => setTimeout(r, 0))

export class Shelf {
  // version: layouts of another one may look different now. store: like localStorage.
  constructor({ version = '', store = null, worker = true } = {}) {
    Object.assign(this, { version, store, ready: {}, past: {}, jobs: [], runs: null, worker: worker && typeof Worker !== 'undefined' ? undefined : null, wants: [], id: 0 })
    try { const o = JSON.parse(store?.rigmade); if (o.version === version) for (const site in SITES) { this.ready[site] = (o.ready[site] || []).filter(e => Number.isInteger(e.seed) && SITES[site].plans[e.kind] && Array.isArray(e.traits)).map(e => ({ ...e, site })); this.past[site] = (o.past[site] || []).filter(e => Array.isArray(e.traits)) } } catch { }
  }
  save() { try { this.store.rigmade = JSON.stringify({ version: this.version, ready: this.ready, past: this.past }) } catch { } }

  has(site, no = []) { return (this.ready[site] || []).filter(e => !no.includes(`${site}/${e.kind}`)) }
  // The kind that comes next: one that is not left out, and was not there lately.
  kind(site, no) {
    const all = Object.keys(SITES[site].plans).filter(k => !no.includes(`${site}/${k}`)), l = all.length ? all : Object.keys(SITES[site].plans)
    const had = [...(this.past[site] || []).map(e => e.kind), ...this.has(site).map(e => e.kind)], ago = k => had.length - had.lastIndexOf(k), most = Math.max(...l.map(k => had.includes(k) ? ago(k) : Infinity)), best = l.filter(k => (had.includes(k) ? ago(k) : Infinity) === most)
    return best[Math.random() * best.length | 0]
  }

  // A layout to play. no: kinds that are left out, as 'yard/cars'.
  async take(site, no = []) {
    let l = this.has(site, no)
    if (!l.length) { const o = await this.ask({ site, kind: this.kind(site, no) }, true); if (!o) throw Error(`no layout for ${site}`); if (!this.ready[site]?.includes(o)) (this.ready[site] ??= []).push(o); l = [o] }
    const past = this.past[site] ??= [], last = past.at(-1)?.kind, other = l.filter(e => e.kind !== last)
    const away = e => Math.min(9, ...past.map((p, i) => apart(e.traits, p.traits) * (p.kind === e.kind ? 1 : 1.5) * (1 + (past.length - 1 - i) * .15)))
    const o = (other.length ? other : l).reduce((a, e) => away(e) > away(a) ? e : a)
    this.ready[site] = this.ready[site].filter(e => e !== o)
    past.push({ seed: o.seed, kind: o.kind, traits: o.traits })
    if (past.length > PAST) past.shift()
    this.save()
    return { site, seed: o.seed }
  }
  // Whether a layout that somebody typed in works.
  async works({ site, seed }) { return !!await this.ask({ site, seed }, true) }

  // Which places to have some ready of, the first one first. None: nothing is made.
  stock(places, no = []) { this.wants = places; this.no = no; this.next() }

  ask(job, soon) { return new Promise((done, fail) => { this.jobs[soon ? 'unshift' : 'push']({ ...job, done, fail }); this.next() }) }
  async next() {
    if (this.runs) return
    let j = this.jobs.shift()
    if (!j) {
      const no = this.no || [], n = s => this.has(s, no).length, l = this.wants.filter((s, i) => n(s) < (i ? 1 : KEEPS))
      if (!l.length) return
      const site = l.find(s => !n(s)) || l[0]
      // If that does not work it is not tried again and again.
      j = { site, kind: this.kind(site, no), done: o => { if (o) { (this.ready[site] ??= []).push(o); this.save() } else this.wants = [] }, fail: () => { this.wants = [] } }
    }
    this.runs = j
    try { const o = await this.run(j); this.runs = null; j.done(o) } catch (e) { this.runs = null; j.fail(e) }
    this.next()
  }
  async run(j) {
    const w = this.help()
    if (w) try {
      const got = await new Promise((done, fail) => {
        const id = ++this.id
        w.onmessage = ({ data }) => { if (data.id === id) data.error ? fail(Error(data.error)) : done(data.got) }
        w.onerror = () => fail(Error('no helper'))
        w.postMessage({ id, site: j.site, kind: j.kind, seed: j.seed })
      })
      // It may still run older files than this page, and then what it says counts for
      // nothing here.
      if (!got || sum(build(got.site, got.seed)) === got.sum) return got
      throw Error('another version')
    } catch { w.terminate(); this.worker = null }
    // Without a helper: here, one try at a time, so that the page goes on in between.
    await pause()
    if (j.seed !== undefined) return check(j.site, j.seed).bad.length ? null : j
    for (let i = 0; i < 80; i++) { const o = find(j.site, j.kind, Math.random, 1); if (o) return o; await pause() }
    return null
  }
  help() {
    if (this.worker === undefined) try { this.worker = new Worker(new URL('./finder.js', import.meta.url), { type: 'module' }) } catch { this.worker = null }
    return this.worker
  }
}
