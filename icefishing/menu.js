// menu.js — Title and pause menu, made of ordinary buttons. A controller goes from one to the next.
const Menu = {
    open: 'title',
    set: { players: 1, rumble: true, sound: true, volume: 0.8, wide: true },
    lobby: null,
    _nav: {},

    init() {
        try { Object.assign(this.set, JSON.parse(localStorage.getItem('icefishing.set'))); } catch { }
        this.set.players = Math.max(1, Math.min(Seats.MAX, this.set.players | 0 || 1));
        Seats.wide = this.set.wide;
        Pads.init();
        document.addEventListener('click', e => {
            const b = e.target.closest('[data-do]');
            if (!b) return;
            Sound.wake();
            Sound.play('tick');
            this.act(b.dataset.do, b);
        });
        document.getElementById('continue-btn').hidden = !Save.read();
        this.write();
        const wait = now => { if (!Game.running) { Controls.frame(now); requestAnimationFrame(wait); } };
        requestAnimationFrame(wait);
        Network.autoJoin();
    },

    keep() { try { localStorage.setItem('icefishing.set', JSON.stringify(this.set)); } catch { } },

    show(what) {
        this.open = what;
        document.getElementById('pause').hidden = what !== 'pause';
        document.getElementById('help').hidden = what !== 'help';
        if (what === 'pause') { Save.write(); Sound.hush(); }
        this.write();
        this.focus(document.querySelector(`#${what === 'title' ? 'title-screen' : what} button:not([hidden]):not(:disabled)`));
    },
    back() {
        if (this.open === 'help') { this.show(this.from || 'title'); return; }
        if (this.open === 'pause') this.close();
    },
    close() {
        this.open = null;
        document.getElementById('pause').hidden = true;
        Game.lastTime = performance.now();
        Game.slowFrom = Game.lastTime + 3000;
        document.activeElement?.blur?.();
    },

    start(saved) {
        if (this._starting) return;
        this._starting = true;
        this.keep();
        this.open = null;
        Network.startSolo(saved);
    },

    act(what, b) {
        const s = this.set;
        if (what === 'new') {
            // The old game would be gone at the next dawn
            if (!document.getElementById('continue-btn').hidden && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'SURE? OLD GAME ENDS'; return; }
            Save.clear();
            this.start(null);
        } else if (what === 'continue') this.start(Save.read());
        else if (what === 'host') { this.keep(); Network.hostGame(); }
        else if (what === 'more' || what === 'less') {
            if (Game.running) { if (what === 'more') Seats.join(); else Seats.leave(); s.players = Seats.list.length; }
            else s.players = Math.max(1, Math.min(Seats.MAX, s.players + (what === 'more' ? 1 : -1)));
        } else if (what === 'split') { s.wide = Seats.wide = !s.wide; if (Game.running) Seats.arrange(); }
        else if (what === 'sound') s.sound = !s.sound;
        else if (what === 'rumble') s.rumble = !s.rumble;
        else if (what === 'resume') this.close();
        else if (what === 'help') { this.from = this.open; this.show('help'); return; }
        else if (what === 'back') this.back();
        else if (what === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => { }); }
        else if (what === 'copy') navigator.clipboard?.writeText(location.href).then(() => { b.textContent = 'COPIED!'; setTimeout(() => this.write(), 1500); }).catch(() => { });
        else if (what === 'title') { Save.write(); this.keep(); location.href = location.pathname; return; }
        this.keep();
        this.write();
    },

    // What stands on the buttons
    write() {
        const s = this.set, put = (name, text) => document.querySelectorAll(`[data-show="${name}"]`).forEach(e => { e.textContent = text; });
        const n = Game.running ? Seats.list.length : s.players;
        put('players', `${n} PLAYER${n > 1 ? 'S' : ''}`);
        put('split', `SPLIT: ${s.wide ? 'BESIDE' : 'STACKED'}`);
        put('sound', `SOUND: ${s.sound ? 'ON' : 'OFF'}`);
        put('rumble', `RUMBLE: ${s.rumble ? 'ON' : 'OFF'}`);
        const pads = Pads.all().length;
        put('pads', n > 1 || pads ? `${pads} controller${pads === 1 ? '' : 's'} found.${n > 1 && pads < n - 1 ? ' Player 1 can use the keyboard, the others need a controller.' : ''}` : '');
        document.querySelectorAll('[data-show="split"]').forEach(e => { e.hidden = n !== 2; });
        document.querySelectorAll('[data-do="copy"]').forEach(e => { e.hidden = !this.lobby; e.textContent = 'COPY INVITE LINK'; });
        document.querySelectorAll('[data-do="more"]').forEach(e => { e.disabled = n >= Seats.MAX; });
        document.querySelectorAll('[data-do="less"]').forEach(e => { e.disabled = n <= 1; });
    },

    focus(e) { if (e) { e.focus({ preventScroll: true }); e.scrollIntoView?.({ block: 'nearest' }); } },

    // Controllers in the menus. Tells whether one is open.
    frame(pads, now) {
        if (!this.open) return false;
        if (pads.length !== this._pads) { this._pads = pads.length; this.write(); }
        const root = document.getElementById(this.open === 'title' ? 'title-screen' : this.open);
        for (const p of pads) {
            const go = Pads.stick(p.axes[0], p.axes[1]), on = p.now, hit = p.hit;
            const list = [...root.querySelectorAll('button, input')].filter(e => !e.disabled && e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { e, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
            if (!list.length) return true;
            let at = list.find(o => o.e === document.activeElement);
            const x = on[15] || go.x > .6 ? 1 : on[14] || go.x < -.6 ? -1 : 0, y = on[13] || go.y > .6 ? 1 : on[12] || go.y < -.6 ? -1 : 0, dir = y ? [0, y] : x ? [x, 0] : null, n = this._nav[p.index] ||= {};
            if (String(dir) !== n.dir) { n.dir = String(dir); n.next = now; n.first = true; }
            if (dir && now >= n.next) {
                n.next = now + (n.first ? 320 : 130); n.first = false;
                const to = at ? Pads.nearest(at, list, ...dir) : list[0];
                if (to) { at = to; this.focus(to.e); Sound.play('tick'); }
            }
            if (hit[0]) { if (at) at.e.click(); else this.focus(list[0].e); return true; }
            if (hit[1]) { this.back(); return true; }
            if (hit[9]) { if (this.open === 'pause') this.close(); else if (this.open === 'title') (at || list[0]).e.click(); else this.back(); return true; }
        }
        return true;
    }
};
