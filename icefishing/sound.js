// sound.js — Sounds made from noise and tones, so there is nothing to load
const Sound = {
    ctx: null,
    // name: [kind, from Hz, to Hz, seconds, loud] and more of them
    LIST: {
        tick: [['square', 900, 700, .03, .05]],
        no: [['square', 200, 140, .12, .08]],
        step: [['noise', 900, 500, .06, .05]],
        jump: [['noise', 500, 1200, .1, .06]],
        chop: [['noise', 1600, 300, .09, .3], ['triangle', 190, 90, .09, .3]],
        mine: [['noise', 4200, 2000, .06, .2], ['square', 1500, 900, .05, .08]],
        build: [['triangle', 420, 160, .07, .3], ['noise', 2500, 800, .04, .15]],
        built: [['triangle', 300, 300, .08, .25], ['triangle', 450, 450, .14, .25, .08]],
        hit: [['noise', 900, 200, .1, .3], ['triangle', 160, 70, .1, .3]],
        hurt: [['sawtooth', 260, 120, .16, .14], ['noise', 700, 200, .1, .2]],
        die: [['sawtooth', 220, 50, .7, .16]],
        swing: [['noise', 900, 2600, .1, .09]],
        shot: [['noise', 3000, 120, .35, .6], ['triangle', 120, 40, .25, .5]],
        pound: [['triangle', 90, 30, .4, .7], ['noise', 400, 80, .35, .4]],
        door: [['noise', 500, 150, .25, .3], ['triangle', 110, 60, .2, .3]],
        lever: [['square', 300, 180, .06, .12], ['noise', 1200, 300, .2, .2, .08]],
        ice: [['noise', 6000, 2500, .16, .25], ['triangle', 2400, 1200, .1, .1]],
        poof: [['noise', 1400, 300, .3, .14]],
        coin: [['square', 1000, 1000, .06, .07], ['square', 1500, 1500, .16, .07, .06]],
        good: [['triangle', 520, 520, .12, .2], ['triangle', 660, 660, .12, .2, .11], ['triangle', 780, 780, .3, .2, .22]],
        break: [['noise', 3500, 500, .2, .25], ['square', 400, 100, .15, .1]],
        eat: [['noise', 1300, 600, .07, .15], ['noise', 1200, 500, .07, .15, .13]],
        splash: [['noise', 2600, 400, .35, .25]],
        fire: [['noise', 700, 1900, .4, .16]],
        howl: [['sawtooth', 260, 520, .5, .05], ['sawtooth', 520, 330, .7, .05, .5]],
        growl: [['sawtooth', 90, 60, .4, .12]],
        reel: [['square', 1300, 1200, .02, .04]],
        engine: [['sawtooth', 60, 75, .3, .1]]
    },

    // A browser lets sound begin only once someone has pressed something
    wake() {
        if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        try {
            this.ctx = new C();
            this.out = this.ctx.createGain();
            this.out.connect(this.ctx.destination);
            this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
            const d = this.noise.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        } catch { this.ctx = null; }
    },

    _last: {},
    play(name, x = null) {
        const c = this.ctx;
        if (!c || c.state !== 'running' || !Menu.set.sound) return;
        // From afar it is quiet
        let loud = 1, pan = 0;
        if (x !== null) {
            const near = Seats.list.reduce((a, s) => Math.abs(s.player.x - x) < Math.abs(a) ? x - s.player.x : a, 1e9);
            loud = Math.max(0, 1 - Math.abs(near) / 900);
            pan = Seats.list.length > 1 ? 0 : Math.max(-.7, Math.min(.7, near / 600));
        }
        const now = c.currentTime;
        if (loud <= .02 || now - (this._last[name] || -1) < .035) return;
        this._last[name] = now;
        const bend = .92 + Math.random() * .16;
        for (const [kind, f0, f1, time, vol, wait = 0] of this.LIST[name] || []) {
            const t = now + wait, g = c.createGain();
            let from;
            if (kind === 'noise') {
                from = c.createBufferSource(); from.buffer = this.noise; from.loop = true;
                const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8;
                f.frequency.setValueAtTime(f0 * bend, t); f.frequency.exponentialRampToValueAtTime(f1 * bend, t + time);
                from.connect(f); f.connect(g);
            } else {
                from = c.createOscillator(); from.type = kind;
                from.frequency.setValueAtTime(f0 * bend, t); from.frequency.exponentialRampToValueAtTime(f1 * bend, t + time);
                from.connect(g);
            }
            g.gain.setValueAtTime(vol * loud * Menu.set.volume, t);
            g.gain.exponentialRampToValueAtTime(.0008, t + time);
            if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out);
            from.start(t, kind === 'noise' ? Math.random() * .5 : 0);
            from.stop(t + time + .02);
        }
    },

    // Wind and engines go on and on: one sound each, louder and softer
    _on: {},
    hold(name, loud, pitch) {
        const c = this.ctx;
        if (!c || c.state !== 'running') return;
        let o = this._on[name];
        if (!o) {
            if (loud < .01) return;
            o = this._on[name] = { gain: c.createGain(), filter: c.createBiquadFilter() };
            o.gain.gain.value = 0;
            if (name === 'wind') { o.from = c.createBufferSource(); o.from.buffer = this.noise; o.from.loop = true; } else { o.from = c.createOscillator(); o.from.type = 'sawtooth'; }
            o.filter.type = 'lowpass'; o.filter.frequency.value = 300;
            o.from.connect(o.filter); o.filter.connect(o.gain); o.gain.connect(this.out); o.from.start();
        }
        o.gain.gain.setTargetAtTime(Menu.set.sound ? loud * Menu.set.volume : 0, c.currentTime, .2);
        (name === 'wind' ? o.filter.frequency : o.from.frequency).setTargetAtTime(pitch, c.currentTime, .15);
    },
    hush() { for (const n in this._on) this.hold(n, 0, 100); }
};
