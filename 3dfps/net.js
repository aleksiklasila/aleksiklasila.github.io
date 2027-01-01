// A room: one host, and the others connected straight to it with PeerJS. Its
// server only introduces them to each other. From 2dmato/net.js, with a second,
// faster way for what is old a moment later anyway.
export const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const PREFIX = 'rig3d-'
export const PROTOCOL = 2
export const MOST = 7
// The relays that PeerJS brings along are gone, see xrscanner/src/room.ts. Two
// networks that let nothing in would need one here.
const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const PIECE = 12000, SILENCE = 12000, WAITS = 2500

const letters = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => LETTERS[v % LETTERS.length]).join('')
export const tidy = text => String(text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
export const valid = code => code.length === 5 && [...code].every(c => LETTERS.includes(c))

// One data channel. Long messages go in pieces, some browsers need that.
export class Link {
  constructor(c, limit) {
    this.c = c
    this.limit = limit
    this.heard = performance.now()
    this.parts = []
    this.soldier = this.info = null
  }

  // Next to the channel of PeerJS, where nothing is lost and everything waits
  // for what was: one that drops what comes too late. Both sides open it.
  hurry(on) {
    try {
      const f = this.c.peerConnection.createDataChannel('fast', { negotiated: true, id: 99, ordered: false, maxRetransmits: 0 })
      f.onmessage = e => on(e.data)
      f.onopen = () => { this.fast = f }
      f.onclose = () => { this.fast = null }
    } catch { }
  }
  // One message, or the parts of one. Where the last ones still wait, these would
  // only be old when they get there: then none of them go.
  quick(list) {
    const f = this.fast?.readyState === 'open' ? this.fast : null
    if (((f || this.c.dataChannel)?.bufferedAmount || 0) > WAITS) return
    for (const text of [].concat(list)) if (f) try { f.send(text) } catch { } else this.send(text)
  }

  send(text) {
    if (!this.c.open) return
    try {
      if (text.length <= PIECE) return void this.c.send(text)
      for (let i = 0; i < text.length; i += PIECE) this.c.send((i + PIECE < text.length ? '+' : '.') + text.slice(i, i + PIECE))
    } catch { }
  }

  // Undefined until a message is whole.
  read(data) {
    this.heard = performance.now()
    if (typeof data !== 'string') return
    if (data[0] === '+' || data[0] === '.') {
      this.parts.push(data.slice(1))
      if (this.parts.length * PIECE > this.limit) { this.parts = []; return }
      if (data[0] === '+') return
      data = this.parts.join('')
      this.parts = []
    }
    if (data.length > this.limit) return
    try { const m = JSON.parse(data); return m && typeof m.t === 'string' ? m : undefined } catch { }
  }
}

export class Room {
  // on: ready(code), join(link), leave(link), message(link, m), state(text),
  // ended(text)
  constructor(code, on) {
    this.host = !code
    this.code = code || letters(5)
    this.on = on
    this.links = new Set()
    this.closed = false
    this.tries = 0
    this.met = false
    try { this.token = sessionStorage.rig3d ??= letters(16) } catch { this.token = letters(16) }
    this.beat = setInterval(() => this.pulse(), 2000)
    this.open()
  }

  async open() {
    let Peer
    try { ({ Peer } = await import('./lib/peer.js')) } catch { return this.end('Could not load what a room needs. Are you online?') }
    if (this.closed) return
    const peer = this.peer = new Peer(PREFIX + (this.host ? this.code : 'g-' + letters(12)), { config: { iceServers }, debug: 0 })
    const active = () => !this.closed && this.peer === peer
    peer.on('open', () => {
      if (!active()) return
      if (this.host) { this.up = true; this.on.ready(this.code) } else this.call()
    })
    peer.on('connection', c => active() && this.host ? this.answer(c) : c.close())
    // The server is only needed for the next one who comes in.
    peer.on('disconnected', () => { if (active() && this.host) setTimeout(() => { if (active() && peer.disconnected && !peer.destroyed) try { peer.reconnect() } catch { } }, 3000) })
    peer.on('error', e => {
      if (!active()) return
      if (e.type === 'unavailable-id' && this.host && !this.up) { this.code = letters(5); peer.destroy(); this.open() }
      else if (e.type === 'peer-unavailable') {
        if (this.calling) this.calling.over = true
        this.again('There is no such room. Is the host still there?')
      }
      else if (e.type === 'browser-incompatible') this.end('This browser cannot connect to others.')
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !this.links.size) this.on.state('No connection to the room server. Trying again…')
      if (e.fatal || peer.destroyed) this.retry(peer)
    })
    peer.on('close', () => this.retry(peer))
  }

  retry(peer) {
    if (this.closed || this.peer !== peer || peer.waiting) return
    peer.waiting = true
    setTimeout(() => { if (!this.closed && this.peer === peer) { peer.destroy(); this.open() } }, 3000)
  }

  // ---- the host

  answer(c) {
    const no = why => { c.on('open', () => { c.send(JSON.stringify({ t: 'no', why })); setTimeout(() => c.close(), 500) }) }
    if (c.serialization !== 'raw' || c.metadata?.v !== PROTOCOL) return no('Different versions. Reload the page on both phones.')
    const token = String(c.metadata.token).slice(0, 32)
    // Someone who lost the connection and is back.
    for (const old of this.links) if (old.token === token) this.drop(old)
    if (this.links.size >= MOST) return no('The room is full.')
    const link = new Link(c, 20000)
    link.token = token
    this.wire(link)
  }

  // ---- a guest

  call() {
    this.on.state(this.met ? 'Connecting again…' : 'Connecting…')
    const c = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'raw', metadata: { v: PROTOCOL, token: this.token } })
    const link = this.calling = new Link(c, 3e6)
    this.wire(link)
    setTimeout(() => {
      if (this.closed || c.open || this.links.has(link) || link.over) return
      link.over = true
      c.close()
      this.again('The room is there, but these two networks do not reach each other. Try the same Wi-Fi, or a hotspot.')
    }, 12000)
  }

  again(text) {
    if (this.closed || this.host) return
    // The server takes five seconds to say that nobody is there.
    if (++this.tries > (this.met ? 2 : 0)) return this.end(this.met ? 'The connection to the host is gone.' : text)
    setTimeout(() => { if (!this.closed && this.peer?.open && !this.links.size) this.call() }, 2000)
  }

  // ---- both

  wire(link) {
    const { c } = link
    c.on('open', () => {
      if (this.closed || link.over) return c.close()
      link.heard = performance.now()
      this.links.add(link)
      this.tries = 0
      this.met = true
      link.hurry(got)
      this.on.join(link)
    })
    const got = d => { const m = link.read(d); if (m && m.t !== 'p' && this.links.has(link)) this.on.message(link, m) }
    c.on('data', got)
    c.on('close', () => this.drop(link))
    c.on('error', () => this.drop(link))
  }

  drop(link) {
    link.over = true
    link.c.close()
    if (!this.links.delete(link) || this.closed) return
    this.on.leave(link)
    if (!this.host) this.again('The connection to the host is gone.')
  }

  pulse() {
    for (const l of this.links) {
      l.send('{"t":"p"}')
      if (performance.now() - l.heard > SILENCE) this.drop(l)
    }
  }

  tell(m) { const text = JSON.stringify(m); for (const l of this.links) l.send(text) }

  end(text) { if (!this.closed) { this.close(); this.on.ended(text) } }

  close() {
    this.closed = true
    clearInterval(this.beat)
    for (const l of this.links) l.c.close()
    this.links.clear()
    this.peer?.destroy()
  }
}
