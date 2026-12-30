// Connects a team's browsers to each other with PeerJS. One of them hosts and passes things on, the
// rest connect to it: whoever gets the meeting point's name on the connection server is the host. When
// the host goes, the others start over and one of them gets the name. The idea is msgroom's, from
// aleksiklasila.github.io. This file moves bytes only; team.js encrypts them and decides who belongs.
import { ICE_SERVERS } from './config.js';

// Raise the number with any change to what is sent, so versions do not mix.
const PREFIX = 'area-research-map-1-';
const PING_MS = 2500;
const SILENT_MS = 12000;
const OPENING_MS = 12000;
const DOWN_MS = 7000; // that long without an answer from the connection server is worth telling
const PING = 'ping';

/**
 * on: opened(link), closed(link), frame(link, bytes), status().
 * status: 'connecting' | 'host' | 'guest'. down: the connection server does not answer, so nobody new gets in. unreachable counts how often a host was there but no way to it.
 */
export class Net {
  constructor(id, on) {
    this.name = PREFIX + id;
    this.on = on;
    this.links = new Map(); // link -> when it was last heard
    this.status = 'connecting';
    this.tries = 0;
    this.unreachable = 0;
    this.unanswered = null; // since when the server has been silent
    this.down = false;
    this.beaten = performance.now();
    this.timer = setInterval(() => this.beat(), 500);
    this.start();
  }

  set(status) {
    this.status = status;
    this.on.status();
  }

  drop() {
    clearTimeout(this.retry);
    const old = this.peer;
    this.peer = this.trying = null;
    const links = [...this.links.keys()];
    this.links.clear();
    old?.destroy();
    links.forEach((link) => this.on.closed(link));
  }

  stop() {
    clearInterval(this.timer);
    this.drop();
  }

  again() {
    this.drop();
    this.set('connecting');
    this.retry = setTimeout(() => this.start(), Math.min(6000, 400 * 2 ** this.tries++) * (0.6 + 0.8 * Math.random()));
  }

  open(name) {
    // Tests point MAP_PEER_OPTIONS at a server of their own.
    const options = { config: { iceServers: ICE_SERVERS }, ...globalThis.MAP_PEER_OPTIONS };
    this.since = performance.now();
    this.peer = name ? new globalThis.Peer(name, options) : new globalThis.Peer(options);
    return this.peer;
  }

  start() {
    this.drop();
    this.unanswered ??= performance.now();
    const peer = this.open(this.name);
    const current = () => this.peer === peer;
    peer.on('open', () => {
      if (!current()) return;
      this.tries = this.unreachable = 0;
      this.answered();
      this.set('host');
    });
    peer.on('connection', (link) => {
      if (!current()) return link.close();
      return link.on('open', () => current() && this.keep(peer, link));
    });
    // Off the connection server, newcomers cannot find this host. Those already here stay.
    peer.on('disconnected', () => {
      if (!current() || this.status !== 'host') return;
      this.unanswered ??= performance.now();
      setTimeout(() => this.reconnect(peer), 1000);
    });
    peer.on('error', (error) => {
      if (!current()) return;
      if (error.type === 'unavailable-id') {
        this.answered();
        if (this.status === 'host') this.again();
        else this.join();
      } else if (this.status !== 'host') this.again();
    });
  }

  answered() {
    this.unanswered = null;
    this.down = false;
  }

  reconnect(peer) {
    if (this.peer !== peer || !peer.disconnected) return;
    this.asked = performance.now();
    if (peer.destroyed) this.again();
    else peer.reconnect();
  }

  join() {
    this.drop();
    const peer = this.open();
    const current = () => this.peer === peer;
    peer.on('open', () => {
      if (!current() || this.trying) return;
      const link = this.trying = peer.connect(this.name, { reliable: true });
      if (!link) { this.again(); return; }
      this.since = performance.now();
      link.on('open', () => {
        if (!current()) return;
        this.keep(peer, link);
        this.set('guest');
      });
      link.on('error', () => current() && this.again());
    });
    peer.on('error', () => { if (current() && this.status !== 'guest') this.again(); });
  }

  keep(peer, link) {
    this.links.set(link, performance.now());
    link.on('data', (data) => {
      if (this.peer !== peer || !this.links.has(link)) return;
      this.links.set(link, performance.now());
      if (data !== PING) this.on.frame(link, data);
    });
    link.on('close', () => this.peer === peer && this.close(link));
    link.on('error', () => this.peer === peer && this.close(link));
    this.on.opened(link);
  }

  close(link) {
    if (!this.links.delete(link)) return;
    link.close();
    this.on.closed(link);
    if (this.status === 'guest') this.again();
  }

  /** The other side has shown that it belongs to the team. */
  confirmed() { this.tries = this.unreachable = 0; }

  beat() {
    const now = performance.now();
    const slept = now - this.beaten > 4000;
    this.beaten = now;
    if (slept) {
      // What the others sent meanwhile is still in the queue.
      for (const link of this.links.keys()) this.links.set(link, now);
      this.since = now;
      if (this.unanswered !== null) this.unanswered = now;
    }
    const down = this.unanswered !== null && now - this.unanswered > DOWN_MS;
    if (down !== this.down) {
      this.down = down;
      this.on.status();
    }
    if (this.status === 'connecting') {
      if (!this.peer || now - this.since < OPENING_MS) return;
      if (this.trying) this.unreachable++;
      this.tries = Math.min(this.tries, 2);
      this.again();
      return;
    }
    if (this.status === 'host' && this.peer.disconnected && now - (this.asked ?? -Infinity) > 5000) this.reconnect(this.peer);
    for (const [link, heard] of [...this.links]) if (now - heard > SILENT_MS) this.close(link);
    if (now - (this.pinged ?? -Infinity) > PING_MS) {
      this.pinged = now;
      for (const link of this.links.keys()) this.send(link, PING);
    }
  }

  send(link, data) {
    try {
      if (link.open) link.send(data);
    } catch (error) {
      console.warn('Sending to a teammate failed', error);
    }
  }
}
