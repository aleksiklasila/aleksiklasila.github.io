// menu.js — Title and pause menu, made of ordinary buttons. A controller goes from one to the next.
const Menu = {
    open: 'title',
    set: { players: 1, wide: true },
    // The settings: name -> what it is called, its choices as [value, text], and
    // which one it is to begin with
    OPTIONS: {
        volume: { name: 'SOUND', all: [[0, 'OFF'], [0.2, '20%'], [0.4, '40%'], [0.6, '60%'], [0.8, '80%'], [1, '100%']], first: 0.8 },
        vibration: { name: 'VIBRATION', all: [[0, 'OFF'], [0.5, 'LIGHT'], [1, 'STRONG']], first: 0 },
        shake: { name: 'SCREEN SHAKE', all: [[0, 'OFF'], [0.4, 'LITTLE'], [1, 'FULL']], first: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 0 : 1 },
        graphics: { name: 'LIGHTING', all: [['auto', 'AUTOMATIC'], [0, 'BEST'], [1, 'GOOD'], [2, 'SIMPLE'], [3, 'FASTEST']], first: 'auto' },
        hud: { name: 'TEXT SIZE', all: [[0.8, 'SMALL'], [1, 'NORMAL'], [1.25, 'LARGE']], first: 1 },
        hints: { name: 'HINTS AND GOALS', all: [[true, 'ON'], [false, 'OFF']], first: true },
        fps: { name: 'SHOW FPS', all: [[true, 'ON'], [false, 'OFF']], first: true },
        wide: { name: 'TWO PLAYERS', all: [[true, 'BESIDE'], [false, 'STACKED']], first: true }
    },
    OVER: ['pause', 'help', 'settings', 'world', 'online', 'invite', 'gone', 'cheats'],
    _nav: {},

    init() {
        try { Object.assign(this.set, JSON.parse(localStorage.getItem('icefishing.set'))); } catch { }
        if (this.set.sound === false) this.set.volume = 0; // As it was kept before
        delete this.set.sound; delete this.set.rumble;
        for (const k in this.OPTIONS) if (!this.OPTIONS[k].all.some(([v]) => v === this.set[k])) this.set[k] = this.OPTIONS[k].first;
        document.getElementById('options').innerHTML = Object.keys(this.OPTIONS).map(k => `<button data-do="set" data-set="${k}"><span>${this.OPTIONS[k].name}</span><b></b></button>`).join('');
        delete this.set.hard;
        this.set.world = Difficulty.clean(this.set.world || Difficulty.PRESETS.NORMAL);
        document.getElementById('values').innerHTML = [['preset', { name: 'PRESET' }], ...Object.entries(Difficulty.VALUES)].map(([k, v]) => `<button data-do="value" data-value="${k}" title="${v.about || ''}"><span>${v.name}</span><b></b></button>`).join('');
        this.set.name = Guard.text(this.set.name, 12);
        const name = document.getElementById('name');
        name.value = this.set.name;
        name.addEventListener('input', () => { this.set.name = Guard.text(name.value, 12); this.keep(); });
        document.getElementById('join-id').addEventListener('keydown', e => { if (e.key === 'Enter') this.act('join'); });
        document.addEventListener('keydown', e => {
            if (e.code === 'Escape' && !Game.running) this.back();
            const d = { ArrowLeft: -1, ArrowRight: 1 }[e.code], k = document.activeElement?.dataset?.set, v = document.activeElement?.dataset?.value;
            if (d && v && this.open === 'world') { e.preventDefault(); this.value(v, d); }
            if (d && k && this.open === 'settings') { e.preventDefault(); this.step(k, d); }
        });
        this.set.players = Math.max(1, Math.min(Seats.MAX, this.set.players | 0 || 1));
        Pads.init();
        document.addEventListener('click', e => {
            const b = e.target.closest('[data-do]');
            if (!b) return;
            Sound.wake();
            Sound.play('tick');
            this.act(b.dataset.do, b);
        });
        document.getElementById('continue-btn').hidden = !Save.read();
        this.apply();
        this.write();
        Touch.mark();
        const wait = now => { if (!Game.running) { Controls.frame(now); requestAnimationFrame(wait); } };
        requestAnimationFrame(wait);
        this.invited();
    },

    // By a link, or back after the page was loaded again
    invited() {
        const code = new URLSearchParams(location.search).get('lobby');
        let was = '';
        try { was = sessionStorage.icefishingRoom || ''; } catch { }
        if (!code && !was) return;
        document.getElementById('join-id').value = code ? Network.codeIn(code) : was;
        this.show('online');
        if (was && (!code || Network.codeIn(code) === was)) Network.join(was);
        else if (Network.codeIn(code)) Network.setStatus('You are invited! Type your name and press JOIN.');
        else Network.setStatus('That invite is old. Ask for a new one.', true);
        this.write();
    },

    keep() { try { localStorage.setItem('icefishing.set', JSON.stringify(this.set)); } catch { } },

    show(what) {
        this.open = what;
        for (const id of this.OVER) document.getElementById(id).hidden = what !== id;
        if (what === 'pause') { Save.write(); Sound.hush(); }
        this.write();
        // The keyboard of a phone would cover the page
        if (!Touch.likely) this.focus(document.querySelector(`#${what === 'title' ? 'title-screen' : what} button:not([hidden]):not(:disabled)`));
    },
    back() {
        if (this.open === 'help' || this.open === 'settings' || this.open === 'cheats' || this.open === 'world') { this.show(this.from || 'title'); return; }
        if (this.open === 'online') { Network.cancel(); this.show('title'); return; }
        if (this.open === 'pause' || this.open === 'invite') this.close();
    },
    hide() { this.open = null; for (const id of this.OVER) document.getElementById(id).hidden = true; },
    close() {
        this.hide();
        Game.lastTime = performance.now();
        Game.slowFrom = Game.lastTime + 3000;
        document.activeElement?.blur?.();
    },

    start(saved) {
        if (this._starting) return;
        this._starting = true;
        this.keep();
        this.open = null;
        Touch.wide();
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
        else if (what === 'online') { Network.setStatus(''); this.show('online'); return; }
        else if (what === 'host' || what === 'hostsaved') {
            const old = Save.read();
            if (what === 'host' && old && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'SURE? OLD GAME ENDS'; return; }
            Touch.wide();
            Network.hostGame(what === 'hostsaved' ? old : null);
        } else if (what === 'join') { Touch.wide(); Network.join(document.getElementById('join-id').value); }
        else if (what === 'invite') { if (!Network.room) Network.hostGame(); this.show('invite'); return; }
        else if (what === 'again') { location.href = `${location.pathname}?lobby=${Network.code}`; return; }
        else if (what === 'more' || what === 'less') {
            if (Game.running) { if (what === 'more') Seats.join(); else Seats.leave(); s.players = Seats.list.length; }
            else s.players = Math.max(1, Math.min(Seats.MAX, s.players + (what === 'more' ? 1 : -1)));
        } else if (what === 'split') this.step('wide', 1);
        else if (what === 'set') this.step(b.dataset.set, 1);
        else if (what === 'value') { this.value(b.dataset.value, 1); return; }
        else if (what === 'defaults') { for (const k in this.OPTIONS) s[k] = this.OPTIONS[k].first; this.apply(); }
        else if (what === 'mode') s.creative = !s.creative;
        else if (what === 'cheats') { this.from = 'pause'; Creative.build(); this.show(what); return; }
        else if (what === 'cheat') { Creative.act(b.dataset.cheat, b.dataset.arg); return; }
        else if (what === 'resume') this.close();
        else if (what === 'help' || what === 'settings' || what === 'world') { this.from = this.open; this.show(what); return; }
        else if (what === 'back') this.back();
        else if (what === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => { }); }
        else if (what === 'copy' || what === 'share') {
            const url = this.link(), said = t => { b.textContent = t; setTimeout(() => this.write(), 1500); };
            if (what === 'share') navigator.share({ title: 'Ice Fishing', text: `Play with me. The code is ${Network.code}`, url }).catch(() => { });
            else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => said('COPIED!'), () => said('COULD NOT COPY'));
            else said('COULD NOT COPY');
            return;
        }
        else if (what === 'title') {
            Save.write(); Save.guest(); this.keep();
            Network.quit();
            // The others should still hear of it
            setTimeout(() => { location.href = location.pathname; }, Network.online ? 200 : 0);
            return;
        }
        this.keep();
        this.write();
    },

    // The next choice of a setting, or the one before
    step(k, by) {
        const l = this.OPTIONS[k].all, i = l.findIndex(([v]) => v === this.set[k]);
        this.set[k] = l[(i + by + l.length) % l.length][0];
        this.apply();
        this.keep();
        this.write();
        Sound.play('tick');
        // One feels at once what it is like
        if (k === 'vibration') for (const p of Pads.all()) Pads.buzz(p, 0.7, 200);
    },
    // The same for how hard the world is
    value(k, by) {
        const now = Difficulty.now(), turn = (l, v) => l[(l.indexOf(v) + by + l.length) % l.length];
        if (!Difficulty.may()) return;
        if (k === 'preset') { const l = Object.keys(Difficulty.PRESETS), p = Difficulty.preset(); Difficulty.change(Difficulty.PRESETS[l.includes(p) ? turn(l, p) : 'NORMAL']); }
        else Difficulty.change({ [k]: k === 'safe' ? !now.safe : turn(Difficulty.STEPS, now[k]) });
        this.keep();
        this.write();
        Sound.play('tick');
    },
    // Settings that something has to be told about
    apply() {
        Seats.wide = this.set.wide;
        if (this.set.volume === 0) Sound.hush();
        if (!Lighting.canvas) return;
        const g = this.set.graphics;
        if (g !== this._graphics) { this._graphics = g; Lighting.choose(g); Game.res = 1; Game.slowFrom = performance.now() + 3000; }
        Game.resize();
    },

    link() { return `${location.origin}${location.pathname}?lobby=${Network.code}`; },

    // What stands on the buttons
    write() {
        const s = this.set, put = (name, text) => document.querySelectorAll(`[data-show="${name}"]`).forEach(e => { e.textContent = text; });
        const n = Game.running ? Seats.list.length : s.players;
        put('players', `${n} PLAYER${n > 1 ? 'S' : ''}`);
        put('split', `SPLIT: ${s.wide ? 'BESIDE' : 'STACKED'}`);
        document.querySelectorAll('[data-set]').forEach(e => { const o = this.OPTIONS[e.dataset.set]; e.lastElementChild.textContent = `◂ ${o.all.find(([v]) => v === s[e.dataset.set])[1]} ▸`; });
        const world = Difficulty.now(), preset = Difficulty.preset();
        put('mode', `MODE: ${s.creative ? 'CREATIVE' : 'SURVIVAL'}`);
        document.getElementById('cheats-btn').hidden = !(Game.running && Creative.on);
        put('preset', `DIFFICULTY: ${preset}`);
        document.querySelectorAll('[data-value]').forEach(e => { const k = e.dataset.value, v = k === 'preset' ? preset : k === 'safe' ? world.safe ? 'ON' : 'OFF' : world[k] + '%'; e.lastElementChild.textContent = Difficulty.may() ? `◂ ${v} ▸` : v; e.disabled = !Difficulty.may(); });
        document.getElementById('world-about').textContent = Difficulty.may() ? `${Difficulty.FOR[preset]}.` : 'The host chooses this.';
        const pads = Pads.all().length;
        put('pads', n > 1 || pads ? `${pads} controller${pads === 1 ? '' : 's'} found.${n > 1 && pads < n - 1 ? ' Player 1 can use the keyboard, the others need a controller.' : ''}` : '');
        document.querySelectorAll('[data-show="split"]').forEach(e => { e.hidden = n !== 2; });
        // Who plays together
        const code = Network.code, room = Network.online && !!code, guest = Network.isClient, to = (id, on) => { document.getElementById(id).hidden = !on; };
        put('code', code);
        for (const id of ['qr', 'code', 'copy', 'who']) to(id, room);
        to('share', room && !!navigator.share);
        document.getElementById('copy').textContent = 'COPY LINK';
        document.querySelectorAll('[data-do="invite"]').forEach(e => { e.textContent = Network.online ? 'FRIENDS AND INVITE' : 'INVITE FRIENDS'; });
        document.querySelector('#pause [data-do="title"]').textContent = guest ? 'LEAVE' : 'SAVE & QUIT';
        document.getElementById('host-saved').hidden = !Save.read();
        document.querySelectorAll('#online [data-do^="host"], #online [data-do="join"]').forEach(e => { e.disabled = Network.online; });
        if (room && Game.running) {
            const who = document.getElementById('who');
            who.replaceChildren(...SpatialSyncDB.players.map(p => { const e = document.createElement('span'); e.textContent = (p.name || '...') + (Seats.mine(p.id) ? ' (you)' : p.away ? ' (away)' : ''); e.style.color = Seats.COLORS[p.look] || '#fff'; return e; }));
        }
        if (room && this._qr !== code) {
            this._qr = code;
            const { size, d } = qrPath(qr(this.link()));
            document.getElementById('qr').innerHTML = `<svg viewBox="-3 -3 ${size + 6} ${size + 6}" role="img" aria-label="QR code of the invite"><path fill="#fff" d="M-3-3h${size + 6}v${size + 6}h-${size + 6}z"/><path d="${d}"/></svg>`;
        }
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
                if (!y && at?.e.dataset.set) { this.step(at.e.dataset.set, x); continue; }
                if (!y && at?.e.dataset.value) { this.value(at.e.dataset.value, x); continue; }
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
for (const k in Menu.OPTIONS) Menu.set[k] = Menu.OPTIONS[k].first;
