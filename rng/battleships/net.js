// A star over PeerJS. The room's name is its key and a generation: if the host
// is gone, a guest carries the room on under the next one, and all meet there.
const PREFIX = 'aleksiklasila-ships-'
export const VERSION = 12
const PING = 2000, SILENT = 8000, OPENING = 9000
const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'
export const randomKey = (n = 10) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => CHARS[v % CHARS.length]).join('')
const nameOf = (key, gen) => PREFIX + key + '-' + gen
const now = () => performance.now()
const post = (c, m) => { try { if (c?.open) c.send(m) } catch { /* closing */ } }

// on: joined(id, hello), left(id), message(id, m), state(m), change(), host(fresh)
//     guest(), rank() -> this guest's place in line to take over, or -1
export class Net {
  constructor(on, { key, gen = 0, id, token, host, resumed = false }) {
    Object.assign(this, { on, key, gen, id, token, isHost: host })
    this.links = new Map() // host: guest id -> { c, heard }
    this.member = resumed  // was in the room, so may carry it on
    this.known = resumed
    this.status = 'wait'   // wait | open | missing | version
    this.epoch = 0
    this.tries = 0
    this.timer = setInterval(() => this.beat(), 500)
    this.wake = () => { if (document.visibilityState !== 'hidden') { this.retryAt = Math.min(this.retryAt ?? 0, now() + 200); this.beat() } }
    addEventListener('online', this.wake)
    document.addEventListener('visibilitychange', this.wake)
    host ? this.openHost() : this.openGuest()
  }
  set(status) { if (this.status !== status) { this.status = status; this.on.change() } }
  drop() {
    this.epoch++
    this.retry = undefined
    clearTimeout(this.probing)
    for (const l of this.links.values()) l.c.close()
    this.links.clear()
    this.link = undefined
    this.trying = undefined
    const old = this.peer
    this.peer = undefined
    try { old?.destroy() } catch { /* already gone */ }
  }
  later(fn) {
    this.retry = fn
    this.retryAt = now() + Math.min(5000, 600 * 2 ** Math.min(4, this.tries++)) * (.8 + .4 * Math.random())
  }
  make(name, options) {
    const o = { config: { iceServers }, ...options, ...globalThis.PEER_OPTIONS }
    const p = this.peer = name ? new Peer(name, o) : new Peer(o)
    // Open links live on without the server; only newcomers need it.
    p.on('disconnected', () => {
      if (this.peer === p) this.later(() => { if (p.destroyed) this.reopen(); else if (p.disconnected) try { p.reconnect() } catch { this.reopen() } })
    })
    return p
  }
  reopen() { this.isHost ? this.openHost() : this.openGuest() }

  // --- Host
  openHost() {
    this.drop()
    this.isHost = true
    const p = this.make(nameOf(this.key, this.gen), { token: this.token })
    p.on('open', () => {
      if (this.peer !== p) return
      const back = this.known
      this.known = true; this.tries = 0; this.retry = undefined
      this.set('open')
      if (back) this.probe()
    })
    p.on('connection', c => this.peer === p ? this.accept(c) : c.close())
    p.on('error', e => {
      if (this.peer !== p) return
      if (e.type === 'unavailable-id') {
        if (this.known) this.demote(this.gen)
        else { this.key = randomKey(); this.on.host(); this.openHost() }
      } else if (!p.open && !p.disconnected && e.type !== 'peer-unavailable') this.later(() => this.openHost())
    })
  }
  accept(c) {
    let id
    c.on('data', m => {
      if (!m || typeof m !== 'object') return
      if (m.t === 'probe') { post(c, { t: 'here' }); return }
      if (m.t === 'hello' && !id) {
        if (m.v !== VERSION) { post(c, { t: 'version' }); return }
        if (typeof m.id !== 'string' || !m.id || m.id.length > 40 || m.id === this.id) return c.close()
        id = m.id
        const old = this.links.get(id)
        this.links.set(id, { c, heard: now() })
        old?.c.close()
        this.on.joined(id, m)
        return
      }
      const l = this.links.get(id)
      if (l?.c !== c) return
      l.heard = now()
      if (m.t !== 'ping') this.on.message(id, m)
    })
    const gone = () => this.unlink(id, c)
    c.on('close', gone)
    c.on('error', gone)
  }
  unlink(id, c) {
    if (this.links.get(id)?.c !== c) return
    this.links.delete(id)
    c.close()
    this.on.left(id)
  }
  // Did the others go on without this phone while it was away?
  probe() {
    if (!this.peer?.open) return
    this.probedAt = now()
    const p = this.peer, c = p.connect(nameOf(this.key, this.gen + 1), { reliable: true })
    if (!c) return
    c.on('open', () => post(c, { t: 'probe' }))
    c.on('data', m => { if (this.peer === p && this.isHost && m?.t === 'here') this.demote(this.gen + 1) })
    c.on('error', () => {})
    this.probing = setTimeout(() => c.close(), OPENING)
  }
  demote(gen) {
    this.gen = gen
    this.isHost = false
    this.member = true
    this.lostAt = undefined
    this.set('wait')
    this.on.guest()
    this.openGuest()
  }
  all(m) { for (const l of this.links.values()) post(l.c, m) }

  // --- Guest
  openGuest() {
    this.drop()
    this.isHost = false
    this.lostAt ??= now()
    this.offset = 0
    this.absent = new Set()
    const p = this.make()
    p.on('open', () => { if (this.peer === p) { this.tries = 0; this.retry = undefined; if (!this.link) this.reach() } })
    p.on('error', e => {
      if (this.peer !== p) return
      if (e.type === 'peer-unavailable') this.nobody()
      else if (!p.open && !p.disconnected) this.later(() => this.openGuest())
    })
  }
  reach() {
    const p = this.peer
    if (!p?.open || this.link) return
    this.trying?.c.close()
    const gen = this.gen + this.offset, c = p.connect(nameOf(this.key, gen), { reliable: true })
    if (!c) return
    const mine = this.trying = { c, at: now(), gen }
    c.on('open', () => post(c, { t: 'hello', v: VERSION, id: this.id, ...this.hello }))
    c.on('data', m => {
      if (this.peer !== p || !m || typeof m !== 'object') return
      if (this.trying === mine) {
        if (m.t === 'version') { c.close(); this.drop(); this.set('version'); return }
        this.trying = undefined
        this.link = { c, heard: now() }
        this.gen = gen; this.offset = 0; this.lostAt = undefined; this.member = true
        this.absent.clear()
        this.set('open')
      }
      if (this.link?.c !== c) return
      this.link.heard = now()
      if (m.t !== 'ping') this.on.state(m)
    })
    const gone = () => {
      if (this.link?.c === c) this.lost()
      else if (this.trying === mine) { this.trying = undefined; this.next = now() + 700 }
    }
    c.on('close', gone)
    c.on('error', gone)
  }
  lost() {
    const c = this.link?.c
    this.link = undefined
    c?.close()
    this.lostAt = now()
    this.offset = 0
    this.absent = new Set()
    this.next = now() + 300
    this.set('wait')
  }
  // The server knows nobody under that name.
  nobody() {
    const t = this.trying
    if (!t || this.link) return
    this.trying = undefined
    t.c.close()
    this.absent.add(this.offset)
    this.next = now() + 500
    this.offset = (this.offset + 1) % (this.member ? 2 : 4)
    if (this.offset) { this.next = now(); return }
    if (!this.member) { if (now() - this.lostAt > 6000) this.set('missing'); return }
    // A reload takes a few seconds; the host may be just back.
    const rank = this.on.rank()
    if (rank < 0 && now() - this.lostAt > 20000) this.set('missing')
    if (rank >= 0 && this.absent.size > 1 && now() - this.lostAt > 5000 + rank * 4000) this.promote()
  }
  promote() {
    this.gen++
    this.isHost = true
    this.known = true
    this.lostAt = undefined
    this.on.host(true)
    this.openHost()
  }
  send(m) { post(this.link?.c, m) }

  // --- Both
  beat() {
    const t = now(), slept = t - (this.beatAt ?? t) > SILENT
    this.beatAt = t
    // After a sleep everyone looks silent. Let them speak first.
    if (slept) {
      for (const l of this.links.values()) l.heard = t
      if (this.link) this.link.heard = Math.max(this.link.heard, t - SILENT + 2500)
    }
    if (this.retry && t > this.retryAt) { const fn = this.retry; this.retry = undefined; fn() }
    const ping = t - (this.pingAt ?? 0) > PING
    if (ping) this.pingAt = t
    if (this.isHost) {
      for (const [id, l] of [...this.links]) if (t - l.heard > SILENT) this.unlink(id, l.c)
      if (ping) this.all({ t: 'ping' })
      if (this.known && this.on.missing() && t - (this.probedAt ?? 0) > 10000) this.probe()
      return
    }
    if (this.link) {
      if (t - this.link.heard > SILENT) this.lost()
      else if (ping) this.send({ t: 'ping' })
    } else if (this.peer?.open) {
      if (this.trying && t - this.trying.at > OPENING) { const c = this.trying.c; this.trying = undefined; c.close() }
      if (!this.trying && t > (this.next ?? 0)) this.reach()
    }
  }
}
