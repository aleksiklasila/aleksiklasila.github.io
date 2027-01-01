// room.js — A room: one host, and the others connected straight to it with
// PeerJS. Its server only introduces them to each other. From 3dfps/net.js.
const Room = (() => {
    const PREFIX = 'icefish-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PROTOCOL = 1;
    // Two networks that let nothing in would need a relay here, and there is none.
    const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
    const PIECE = 12000, SILENCE = 12000, PATIENCE = 90000, GONE = 40000;
    const APART = 'The room is there, but these two networks do not reach each other. Try the same Wi-Fi, or a hotspot.';
    const letters = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => LETTERS[v % LETTERS.length]).join('');

    // One data channel. Long messages go in pieces, some browsers need that.
    class Link {
        constructor(c, limit) { Object.assign(this, { c, limit, heard: performance.now(), parts: [], size: 0, away: false }); }
        get open() { return !!this.c.open; }
        // What the network has not taken yet, in bytes
        get waiting() { return this.c.dataChannel?.bufferedAmount || 0; }
        send(m) { this.text(JSON.stringify(m)); }
        text(t) {
            if (!this.c.open) return;
            try {
                if (t.length <= PIECE) { this.c.send(t); return; }
                for (let i = 0; i < t.length; i += PIECE) this.c.send((i + PIECE < t.length ? '+' : '.') + t.slice(i, i + PIECE));
            } catch { }
        }
        // Undefined until a message is whole
        read(data) {
            this.heard = performance.now();
            if (typeof data !== 'string') return;
            if (data[0] === '+' || data[0] === '.') {
                this.size += data.length;
                if (this.size > this.limit) this.parts = []; else this.parts.push(data.slice(1));
                if (data[0] === '+') return;
                data = this.parts.join('');
                const over = this.size > this.limit;
                this.parts = []; this.size = 0;
                if (over) return;
            }
            try { const m = JSON.parse(data); return m && typeof m.t === 'string' ? m : undefined; } catch { }
        }
    }

    return class Room {
        static MOST = 7; // Who can join, each with up to four on one screen
        static tidy(text) { return String(text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); }
        static valid(code) { return code.length === 5 && [...code].every(c => LETTERS.includes(c)); }

        // on: ready(code), join(link), leave(link), message(link, m), state(text), ended(text)
        constructor(code, name, on) {
            Object.assign(this, { host: !code, code: code || letters(5), name, on, links: new Set(), closed: false, met: false, lost: 0 });
            // Who loads the page again is still the same one
            try { this.token = sessionStorage.icefishing ??= letters(16); } catch { this.token = letters(16); }
            this.beat = setInterval(() => this.pulse(), 2000);
            this.open();
        }

        async open() {
            let Peer;
            try { ({ Peer } = await import('./lib/peer.js')); } catch { this.end('Could not load what a room needs. Are you online?'); return; }
            if (this.closed) return;
            const peer = this.peer = new Peer(PREFIX + (this.host ? this.code : 'g-' + letters(12)), { config: { iceServers }, debug: 0 }), active = () => !this.closed && this.peer === peer;
            peer.on('open', () => {
                if (!active()) return;
                if (!this.host) { if (!this.links.size) this.call(); return; }
                if (!this.up) { this.up = true; this.on.ready(this.code); }
            });
            peer.on('connection', c => active() && this.host ? this.answer(c) : c.close());
            // The server is only needed for the next one who comes in
            peer.on('disconnected', () => { if (active() && this.host) setTimeout(() => { if (active() && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch { } }, 3000); });
            peer.on('error', e => {
                if (!active()) return;
                if (e.type === 'unavailable-id' && this.host && !this.up) { this.code = letters(5); peer.destroy(); this.open(); return; }
                if (e.type === 'peer-unavailable') { if (this.calling) this.calling.over = true; this.again('There is no such room. Is the host still there?', GONE); }
                else if (e.type === 'browser-incompatible') this.end('This browser cannot connect to others.');
                else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !this.links.size) this.on.state('The room server does not answer. Trying again...');
                if (peer.destroyed) this.retry(peer);
            });
            peer.on('close', () => this.retry(peer));
        }
        retry(peer) {
            if (this.closed || this.peer !== peer || peer.waiting) return;
            peer.waiting = true;
            setTimeout(() => { if (!this.closed && this.peer === peer) { peer.destroy(); this.open(); } }, 3000);
        }

        // ---- the host

        answer(c) {
            const no = why => c.on('open', () => { c.send(JSON.stringify({ t: 'no', why })); setTimeout(() => c.close(), 500); });
            if (c.serialization !== 'raw' || c.metadata?.v !== PROTOCOL) { no('Different versions. Reload the page on both devices.'); return; }
            const token = String(c.metadata.token).slice(0, 32);
            // Someone who lost the connection and is back
            for (const old of this.links) if (old.token === token) this.drop(old);
            if (this.links.size >= Room.MOST) { no('The room is full.'); return; }
            const link = new Link(c, 400000);
            link.token = token;
            link.name = c.metadata.name;
            this.wire(link);
        }

        // ---- a guest

        call() {
            this.on.state(this.met ? 'Connecting again...' : 'Connecting...');
            const c = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'raw', metadata: { v: PROTOCOL, token: this.token, name: this.name } });
            if (!c) { this.again('The room server does not answer.'); return; }
            const link = this.calling = new Link(c, 2e7);
            this.wire(link);
            setTimeout(() => {
                if (this.closed || c.open || this.links.has(link) || link.over) return;
                link.over = true;
                c.close();
                this.again(APART);
            }, 12000);
        }
        // Who was in tries for a while: a phone may only have been in a pocket
        // Less long if the room server does not know the host any more
        again(text, most = PATIENCE) {
            if (this.closed || this.host) return;
            this.lost ||= performance.now();
            if (!this.met || performance.now() - this.lost > most) { this.end(this.met ? 'The connection to the host is gone.' : text); return; }
            clearTimeout(this.next);
            this.next = setTimeout(() => {
                // The one that is under way says itself when it fails
                if (this.closed || this.links.size || this.calling && !this.calling.over) return;
                if (this.peer?.open) this.call();
                else if (this.peer?.disconnected && !this.peer.destroyed) { try { this.peer.reconnect(); } catch { } this.again(text); }
                else this.again(text);
            }, 2000);
        }

        // ---- both

        wire(link) {
            const { c } = link;
            c.on('open', () => {
                if (this.closed || link.over) { c.close(); return; }
                link.heard = performance.now();
                this.links.add(link);
                this.met = true; this.lost = 0;
                this.on.join(link);
            });
            c.on('data', d => { const m = link.read(d); if (m && m.t !== 'p' && !this.closed && (this.links.has(link) || m.t === 'no')) this.on.message(link, m); });
            c.on('close', () => this.drop(link));
            c.on('error', () => this.drop(link));
        }
        drop(link) {
            const was = link.over;
            link.over = true;
            link.c.close();
            const there = this.links.delete(link);
            if (this.closed) return;
            // Failed before it was there
            if (!there) { if (!was && link === this.calling) this.again(APART); return; }
            this.on.leave(link);
            if (!this.host) this.again('The connection to the host is gone.');
        }
        // A page in the background is allowed to be quiet for longer
        pulse() {
            const now = performance.now(), slept = now - (this.beaten || now) > 5000;
            this.beaten = now;
            for (const l of this.links) {
                l.text('{"t":"p"}');
                // This machine itself was asleep: give the others a chance to be heard
                if (slept) l.heard = now;
                else if (now - l.heard > (l.away ? 60000 : SILENCE)) this.drop(l);
            }
        }
        tell(m) { const t = JSON.stringify(m); for (const l of this.links) l.text(t); }
        end(text) { if (!this.closed) { this.close(); this.on.ended(text); } }
        close() {
            this.closed = true;
            clearInterval(this.beat); clearTimeout(this.next);
            for (const l of this.links) l.c.close();
            this.links.clear();
            this.peer?.destroy();
        }
    };
})();
