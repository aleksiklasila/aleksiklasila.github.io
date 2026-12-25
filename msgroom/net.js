// A star over PeerJS. Whoever gets the room's name on the server hosts, everyone
// else connects to them. When the host goes, all start over and one of them gets
// the name. Everything sent is sealed with the room's key, and a connection
// counts only once something sealed has come from it.
const PING = 2000, SILENT = 12000, OPENING = 12000, MOST = 30
// PeerJS's own relays have no address any more. Two strict networks need a
// relay: it would go in here.
const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const now = () => performance.now()

// on: open(c) a connection to talk over, message(c, m) (may be async; the next
// one waits), change() links or status
export class Net {
  constructor(room, on) {
    this.room = room // from keys.js
    this.on = on
    this.links = new Map() // connection -> { heard, out, in, ok }
    this.status = 'wait'   // wait | host | guest
    this.tries = 0
    this.failed = 0        // host found, but no way to it
    this.beaten = now()
    this.timer = setInterval(() => this.beat(), 500)
    this.start()
  }
  set(status) { this.status = status; this.on.change() }
  drop() {
    clearTimeout(this.retry)
    const old = this.peer
    this.peer = this.trying = undefined
    this.links.clear()
    try { old?.destroy() } catch { /* already gone */ }
  }
  stop() { clearInterval(this.timer); this.drop() }
  again() {
    this.drop()
    this.set('wait')
    this.retry = setTimeout(() => this.start(), Math.min(6000, 400 * 2 ** this.tries++) * (.6 + .8 * Math.random()))
  }
  make(name) {
    const o = { config: { iceServers }, ...globalThis.PEER_OPTIONS }
    return this.peer = name ? new Peer(name, o) : new Peer(o)
  }
  start() {
    this.drop()
    const p = this.make(this.room.name)
    this.since = now()
    p.on('open', () => { if (this.peer === p) { this.tries = this.failed = 0; this.set('host') } })
    p.on('connection', c => {
      if (this.peer !== p) return c.close()
      c.on('open', () => { if (this.peer === p) this.link(p, c) })
    })
    // Off the server, newcomers can't find this host. If the name has gone to
    // someone else meanwhile, the error below leads there.
    p.on('disconnected', () => { if (this.peer === p && this.status === 'host') setTimeout(() => this.back(p), 1000) })
    p.on('error', e => {
      if (this.peer !== p) return
      if (e.type === 'unavailable-id') this.status === 'host' ? this.again() : this.join()
      else if (this.status !== 'host') this.again()
    })
  }
  back(p) {
    if (this.peer !== p || !p.disconnected) return
    try { p.destroyed ? this.again() : p.reconnect() } catch { this.again() }
  }
  join() {
    this.drop()
    const p = this.make()
    this.since = now()
    p.on('open', () => {
      if (this.peer !== p || this.trying) return
      const c = this.trying = p.connect(this.room.name, { reliable: true })
      if (!c) return this.again()
      this.since = now()
      c.on('open', () => {
        if (this.peer !== p) return
        this.link(p, c)
      })
      c.on('error', () => { if (this.peer === p) this.again() })
    })
    p.on('error', () => { if (this.peer === p && this.status !== 'guest') this.again() })
  }
  link(p, c) {
    const l = { heard: now(), out: Promise.resolve(), in: Promise.resolve() }
    this.links.set(c, l)
    const here = () => this.peer === p && this.links.get(c) === l
    // Sealing and opening take a moment. One at a time, to keep the order.
    c.on('data', data => {
      l.heard = now()
      l.in = l.in.then(async () => {
        if (!here()) return
        let m
        try { m = await this.room.open(data) } catch { if (here()) this.unlink(c); return }
        if (!here() || !m || typeof m !== 'object') return
        if (m.t === 'full') { this.full = true; return this.again() }
        if (!l.ok) {
          l.ok = true
          if (this.status !== 'host') { this.tries = this.failed = 0; this.full = false; this.status = 'guest' }
          this.on.change()
        }
        if (m.t !== 'ping') await this.on.message(c, m)
      }).catch(e => console.error(e))
    })
    c.on('close', () => { if (here()) this.unlink(c) })
    c.on('error', () => { if (here()) this.unlink(c) })
    if (this.status === 'host' && this.links.size > MOST) {
      this.post(c, { t: 'full' })
      setTimeout(() => { if (here()) this.unlink(c) }, 3000)
    } else this.on.open(c)
  }
  post(c, m) { this.send([c], m) }
  // To all but one, sealed once.
  all(m, except) { this.send([...this.links].filter(([c, l]) => l.ok && c !== except).map(([c]) => c), m) }
  send(to, m) {
    if (!to.length) return
    const sealed = this.room.seal(m)
    for (const c of to) {
      const l = this.links.get(c)
      if (l) l.out = l.out.then(async () => { const data = await sealed; if (c.open) c.send(data) }).catch(() => { /* closing */ })
    }
  }
  unlink(c) {
    if (!this.links.delete(c)) return
    c.close()
    this.status === 'host' ? this.on.change() : this.again()
  }
  beat() {
    const t = now(), slept = t - this.beaten > 4000
    this.beaten = t
    // After a sleep, what the others sent is still in the queue.
    if (slept) { for (const l of this.links.values()) l.heard = t; this.since = t }
    if (this.status === 'wait') {
      // The server may keep the name of a host who left abruptly for a minute.
      if (this.peer && t - this.since > OPENING) { if (this.trying) this.failed++; this.tries = Math.min(this.tries, 2); this.again() }
      return
    }
    if (this.status === 'host') { if (this.peer.disconnected && t - (this.asked ?? -1e9) > 5000) { this.asked = t; this.back(this.peer) } }
    for (const [c, l] of [...this.links]) if (t - l.heard > SILENT) this.unlink(c)
    if (t - (this.pinged ?? 0) > PING) { this.pinged = t; this.all({ t: 'ping' }) }
  }
}
