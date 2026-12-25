// A star over PeerJS. The room's name is its key: whoever gets the name on the
// server hosts, everyone else connects to them. When the host goes, all start
// over and one of them gets the name.
// Raise the number with any change to the messages, so versions don't mix.
const PREFIX = 'aleksiklasila-msgroom1-'
const PING = 2000, SILENT = 9000, OPENING = 12000
// PeerJS's own relays have no address any more. Two strict networks need a
// relay: it would go in here.
const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const now = () => performance.now()
export const post = (c, m) => { try { if (c.open) c.send(m) } catch { /* closing */ } }

// on: open(c) a connection to talk over, message(c, m), change() links or status
export class Net {
  constructor(key, on) {
    this.key = key
    this.on = on
    this.links = new Map() // connection -> when it was last heard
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
    const p = this.make(PREFIX + this.key)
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
      const c = this.trying = p.connect(PREFIX + this.key, { reliable: true })
      if (!c) return this.again()
      this.since = now()
      c.on('open', () => {
        if (this.peer !== p) return
        this.tries = this.failed = 0
        this.link(p, c)
        this.set('guest')
      })
      c.on('error', () => { if (this.peer === p) this.again() })
    })
    p.on('error', () => { if (this.peer === p && this.status !== 'guest') this.again() })
  }
  link(p, c) {
    this.links.set(c, now())
    c.on('data', m => {
      if (this.peer !== p || !this.links.has(c) || !m || typeof m !== 'object') return
      this.links.set(c, now())
      if (m.t !== 'ping') this.on.message(c, m)
    })
    c.on('close', () => { if (this.peer === p) this.unlink(c) })
    c.on('error', () => { if (this.peer === p) this.unlink(c) })
    this.on.open(c)
    this.on.change()
  }
  unlink(c) {
    if (!this.links.delete(c)) return
    c.close()
    this.status === 'guest' ? this.again() : this.on.change()
  }
  beat() {
    const t = now(), slept = t - this.beaten > 4000
    this.beaten = t
    // After a sleep, what the others sent is still in the queue.
    if (slept) { for (const c of this.links.keys()) this.links.set(c, t); this.since = t }
    if (this.status === 'wait') {
      // The server may keep the name of a host who left abruptly for a minute.
      if (this.peer && t - this.since > OPENING) { if (this.trying) this.failed++; this.tries = Math.min(this.tries, 2); this.again() }
      return
    }
    if (this.status === 'host') { if (this.peer.disconnected && t - (this.asked ?? -1e9) > 5000) { this.asked = t; this.back(this.peer) } }
    for (const [c, heard] of [...this.links]) if (t - heard > SILENT) this.unlink(c)
    if (t - (this.pinged ?? 0) > PING) { this.pinged = t; this.all({ t: 'ping' }) }
  }
  all(m) { for (const c of [...this.links.keys()]) post(c, m) }
}
