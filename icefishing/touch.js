// touch.js — Fingers, for whoever sits first. Buttons on the screen press keys
// like a controller does, and in the menus and the world a finger points.
const Touch = {
    // Mostly used with fingers, until someone moves a mouse
    likely: !Pads.far && !!window.matchMedia?.('(pointer: coarse)')?.matches,
    box: null,
    keys: {}, just: {}, axis: 0,
    safe: { l: 0, t: 0, r: 0, b: 0 }, // Where a phone is round or has a camera
    run: false, half: false, second: false,
    fingers: new Map(),  // Those on the picture, by their id
    lets: [],            // To let go of each button
    DEAD: .22,

    BUTTONS: { jump: 'Space', do: 'KeyF', use: 'Use', use2: 'Use2', bag: 'KeyE', build: 'KeyB', drop: 'KeyG' },

    // The page looks a little different for fingers
    mark() { document.documentElement.classList.toggle('touch', this.likely); },

    init(canvas) {
        const box = this.box = document.createElement('div');
        box.id = 'touch';
        box.hidden = true;
        box.innerHTML = '<div class="play"><div class="stick"><i></i></div>' + [...Object.keys(this.BUTTONS), 'run', 'pause'].map(k => `<button type="button" tabindex="-1" class="${k}"></button>`).join('')
            + '</div><div class="menus">' + ['half', 'second', 'close'].map(k => `<button type="button" tabindex="-1" class="${k}"></button>`).join('') + '</div><div class="safe"></div>';
        document.body.append(box);
        this.at = k => this._at[k] ||= box.querySelector('.' + k);
        this._at = {};
        for (const k in this.BUTTONS) this.button(k, on => {
            const key = this._as?.[k] || this.BUTTONS[k];
            if (on) { this.keys[key] = this.just[key] = true; } else { for (const o of [key, this.BUTTONS[k], 'Back']) delete this.keys[o]; }
        });
        this.button('run', on => { if (on) this.run = !this.run; });
        this.button('pause', on => { if (on) Menu.show('pause'); });
        this.button('half', on => { if (on) { this.half = !this.half; this.second = false; } });
        this.button('second', on => { if (on) { this.second = !this.second; this.half = false; } });
        this.button('close', on => { if (on && Seats.list[0]) Seats.with(Seats.list[0], () => { if (Inventory.dragItem) Inventory.putBack(); Game.closeMenus(); }); });
        this.text('pause', 'II'); this.text('half', 'HALF'); this.text('close', 'CLOSE');
        this.stick(box.querySelector('.stick'));

        canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') this.down(e); });
        canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') this.move(e); });
        for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (e.pointerType !== 'mouse') this.up(e, t === 'pointerup'); });
        // Without this a browser would make a click of a mouse from each touch as well
        for (const o of [canvas, box]) o.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
        // A mouse over a button is a mouse too
        box.addEventListener('mousemove', e => Controls.point(e));
        box.addEventListener('contextmenu', e => e.preventDefault());
        document.addEventListener('gesturestart', e => e.preventDefault());
        addEventListener('pointerup', () => Sound.wake());
        addEventListener('blur', () => this.rest());
    },

    button(k, f) {
        const b = this.at(k);
        let id = null;
        b.addEventListener('pointerdown', e => {
            e.preventDefault();
            if (id !== null) return;
            id = e.pointerId;
            try { b.setPointerCapture(id); } catch { }
            b.classList.add('on');
            this.used();
            f(true);
        });
        const end = () => { if (id === null) return; id = null; b.classList.remove('on'); f(false); };
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => { if (e.pointerId === id) end(); });
        // A button that goes away under the finger may never hear that it is let go
        this.lets.push(end);
    },
    // The stick stands where the thumb comes down
    stick(pad) {
        const knob = pad.firstElementChild;
        let id = null, x0 = 0, y0 = 0;
        const go = e => {
            const r = pad.clientWidth * .36, x = (e.clientX - x0) / r, y = (e.clientY - y0) / r, l = Math.hypot(x, y), m = l > 1 ? 1 / l : 1;
            knob.style.translate = `${x * m * r}px ${y * m * r}px`;
            this.steer(x * m, y * m);
        };
        pad.addEventListener('pointerdown', e => {
            e.preventDefault();
            if (id !== null) return;
            id = e.pointerId;
            try { pad.setPointerCapture(id); } catch { }
            this.used();
            // Not farther from the middle than one sees
            const b = pad.getBoundingClientRect(), mx = b.x + b.width / 2, my = b.y + b.height / 2, far = b.width * .16;
            x0 = mx + Math.max(-far, Math.min(far, e.clientX - mx)); y0 = my + Math.max(-far, Math.min(far, e.clientY - my));
            pad.classList.add('on');
            go(e);
        });
        pad.addEventListener('pointermove', e => { if (e.pointerId === id) go(e); });
        const end = e => { if (e && e.pointerId !== id) return; id = null; knob.style.translate = ''; pad.classList.remove('on'); this.steer(0, 0); };
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, end);
        this.let = () => { id = null; end(); };
    },
    steer(x, y) {
        const k = this.keys, set = (key, on) => { if (on) { if (!k[key]) this.just[key] = true; k[key] = true; } else delete k[key]; };
        // Up and down only if it is meant: walking on is easier to do than to aim
        const high = Math.abs(y) > .5 && Math.abs(y) > Math.abs(x) * .8;
        set('KeyW', high && y < 0); set('KeyS', high && y > 0);
        this.axis = Math.abs(x) < this.DEAD ? 0 : Math.sign(x) * Math.min(1, (Math.abs(x) - this.DEAD) / .55);
    },
    used() {
        const s = Seats.list[0];
        if (!this.likely) { this.likely = true; this.mark(); }
        if (s && s.pointer !== 'touch') { s.pointer = 'touch'; s.focus = null; s.uiMenu = null; }
    },
    // Nothing is pressed any more
    rest() {
        for (const end of this.lets) end();
        this.keys = {}; this.just = {}; this.axis = 0;
        this.let?.();
        for (const f of this.fingers.values()) clearTimeout(f.timer);
        this.fingers.clear();
    },

    // Into the keys of the first seat, once for each picture
    give(s, keys, just) {
        if (s.pointer !== 'touch') { this.just = {}; return; }
        Object.assign(keys, this.keys); Object.assign(just, this.just);
        this.just = {};
        if (this.run) keys.ShiftLeft = true;
        // A thumb is never quite straight: that should not end the fishing
        if (!Seats.with(s, () => Fishing.active)) {
            s.axis = this.axis || s.axis;
            if (this.axis < -.25) keys.KeyA = true; else if (this.axis > .25) keys.KeyD = true;
        }
        if (s.axis) s.aimed = false;
        if (just.Use || just.Use2) Seats.with(s, () => { s.keys = keys; s.keysJustPressed = just; if (just.Use) Actions.use(false); if (just.Use2) Actions.use(true); });
    },

    // ---- on the picture

    down(e) {
        const s = Seats.list[0];
        e.preventDefault();
        if (!s || Menu.open || !Game.running) return;
        this.used();
        Controls.point(e);
        const f = { x: e.clientX, y: e.clientY, at: performance.now(), far: false };
        this.fingers.set(e.pointerId, f);
        Seats.with(s, () => {
            if (s.gameOver) { f.what = 'over'; return; }
            if (Game.menuOpen()) { f.what = 'menu'; f.spot = this.near(s); f.held = !!Inventory.dragItem; return; }
            const slot = Slots.at(Inventory.barSlots(s.uiW, s.uiH), s.uiX, s.uiY);
            if (slot) {
                f.what = 'bar';
                // The selected one changes places with the one in the other hand
                if (slot.key === 'second') { const a = Inventory.getSelectedItem() || null; Inventory.hotbar[Inventory.selectedSlot] = Inventory.secondHand; Inventory.secondHand = a; } else Inventory.selectedSlot = +slot.key.slice(3);
                Inventory.named = 2;
                Sound.play('tick');
                return;
            }
            f.what = Build.active ? 'aim' : Fishing.active ? 'reel' : 'world';
            s.aimed = true;
            if (f.what === 'reel') this.keys.Use = true;
            // Held down it goes on working, as a mouse does
            if (f.what === 'world') f.timer = setTimeout(() => { if (Menu.open || f.far) return; f.what = 'hold'; this.keys.Use = true; this.click(s); }, 280);
        });
    },
    move(e) {
        const s = Seats.list[0], f = this.fingers.get(e.pointerId);
        if (!s || !f) return;
        if (!f.far && Math.hypot(e.clientX - f.x, e.clientY - f.y) > 10) f.far = true;
        if (!['menu', 'aim', 'hold', 'world'].includes(f.what)) return;
        const pick = f.what === 'menu' && f.far && !f.held && !f.drag;
        if (pick && f.spot?.slot?.get()) Seats.with(s, () => { f.drag = true; s.focus = null; this.take(s, f.spot); });
        Controls.point(e);
    },
    up(e, good) {
        const s = Seats.list[0], f = this.fingers.get(e.pointerId);
        if (!f) return;
        this.fingers.delete(e.pointerId);
        clearTimeout(f.timer);
        if (f.what === 'reel' || f.what === 'hold') delete this.keys.Use;
        if (!s) return;
        if (!good) { if (f.drag) Seats.with(s, () => Inventory.putBack()); return; }
        Sound.wake();
        Controls.point(e);
        if (f.what === 'world' && !f.far) this.click(s);
        else if (f.what === 'over') Seats.with(s, () => Game.clickGameOver(s.uiX, s.uiY));
        else if (f.what === 'menu') Seats.with(s, () => this.tap(s, f));
    },
    click(s) { Seats.with(s, () => { s.aimed = true; Actions.click(0); if (!Build.active) s.aimed = false; }); },

    // ---- in the menus: drag something, or tap it and then where it goes

    // A finger is wide: the nearest place counts
    near(s) {
        let best = null, dist = 14;
        for (const o of Game.spots()) {
            const d = Math.hypot(Math.max(0, Math.abs(o.x - s.uiX) - o.w / 2), Math.max(0, Math.abs(o.y - s.uiY) - o.h / 2));
            if (d < dist) { dist = d; best = o; }
        }
        return best;
    },
    take(s, spot) {
        Controls.press(spot.x, spot.y, this.second ? 2 : 0, this.half);
        this.half = this.second = false;
    },
    tap(s, f) {
        if (!Game.menuOpen()) return;
        const spot = this.near(s), now = performance.now(), again = spot && s.focus?.key === spot.key && now - (this._last || 0) < 6000, quick = again && now - (this._last || 0) < 380;
        if (f.drag || Inventory.dragItem) {
            const x = spot ? spot.x : s.uiX, y = spot ? spot.y : s.uiY;
            // Twice on the same: to where it is wanted
            if (!f.drag && quick && spot.slot && Inventory.dragSource?.slot?.key === spot.key) { Inventory.putBack(); const here = Game.spots().find(o => o.key === spot.key); if (here) Inventory.quickMove(here); }
            else if (!f.drag && !spot && !this.inside(s)) Inventory.putBack();
            else Controls.release(x, y);
            s.focus = spot;
            return;
        }
        if (!spot) { Controls.press(s.uiX, s.uiY, 0); s.focus = null; return; }
        s.focus = spot; s.uiX = spot.x; s.uiY = spot.y;
        this._last = now;
        if (spot.slot) { if (spot.slot.get()) this.take(s, spot); return; }
        // What costs something tells about itself first
        if (spot.buy !== undefined) { if (again) Shop.buy(spot.buy); return; }
        if (spot.recipe && !again) return;
        Controls.press(spot.x, spot.y, this.second ? 2 : 0);
        this.second = false;
    },
    inside(s) { return [Board, ChestUI, Shop, RepairShop, Crafting, Anvil].some(m => m.isOpen && UIMenu.inside(m.ui, s.uiX, s.uiY)) || Inventory.inside(s.uiX, s.uiY, s.uiW, s.uiH); },

    // ---- how it looks

    text(k, t) { const b = this.at(k); if (b._text !== t) { b._text = t; b.textContent = t; } },
    show(k, on, lit = false) { const b = this.at(k); if (b._on !== on) { b._on = on; b.hidden = !on; } if (b._lit !== lit) { b._lit = lit; b.classList.toggle('lit', lit); } },

    frame() {
        if (!this.box) return;
        const s = Seats.list[0], on = !!s && s.pointer === 'touch' && Game.running && !Menu.open && !s.gameOver, menus = on && Seats.with(s, () => Game.menuOpen());
        const mode = !on ? '' : menus ? 'menus' : 'play';
        if (mode !== this.mode) {
            this.mode = mode;
            this.rest();
            this.half = this.second = false;
            this.box.hidden = !mode;
            this.box.dataset.mode = mode;
        }
        if (mode === 'menus') Seats.with(s, () => {
            const things = !Board.isOpen;
            this.show('half', things, this.half); this.show('second', things, this.second);
            this.text('second', '2ND HAND');
        });
        if (mode !== 'play') return;
        Seats.with(s, () => {
            const fish = Fishing.active, build = Build.active, fix = build && Build.kind === 'fix', rides = !!Player.ride, sleeps = Player.state === 'sleeping', stop = fish || build;
            this._as = stop ? { do: 'Back' } : null;
            this.text('jump', sleeps ? 'WAKE UP' : 'JUMP');
            this.text('do', stop ? 'STOP' : rides ? 'GET OFF' : 'DO');
            this.text('use', fish ? 'REEL' : fix ? 'REPAIR' : build ? 'PLACE' : 'USE');
            this.text('use2', fix ? 'TAKE DOWN' : '2ND');
            this.text('bag', 'BAG'); this.text('build', 'BUILD'); this.text('drop', 'DROP'); this.text('run', 'RUN');
            this.show('jump', !fish && !(rides && Player.ride.kind === 'snowcat'));
            this.show('do', true, stop || !!Actions.near);
            this.show('use', !fish || Fishing.hooked, fish && !Fishing.pull || build && !!Build.spot?.ok);
            this.show('use2', !fish && (!build || fix) && (fix || !!Inventory.secondHand));
            this.show('bag', !fish); this.show('build', !fish && !rides); this.show('drop', !stop && !rides && !!Inventory.getSelectedItem());
            this.show('run', !fish && !rides, this.run);
        });
    },

    // Over the view of the first seat, and clear of its row of things
    place() {
        if (!this.box || !Seats.list.length) return;
        const s = Seats.list[0], k = Game.dots || 1, c = getComputedStyle(this.box.querySelector('.safe')), n = Seats.list.length;
        this.safe = { l: parseFloat(c.paddingLeft) || 0, t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0 };
        Seats.safe(n === 1 ? this.safe : null);
        const w = s.pw / k, h = s.ph / k, bar = Seats.with(s, () => Inventory.barSlots(s.uiW, s.uiH)), side = Math.min(bar[0].x, s.uiW - bar[bar.length - 1].x - 48) * s.uiZoom / k - Math.max(this.safe.l, this.safe.r), u = Math.max(40, Math.min(66, Math.min(w, h) * .155)), up = side < u * 2.4 + 8;
        Object.assign(this.box.style, { left: s.px / k + 'px', top: s.py / k + 'px', width: w + 'px', height: h + 'px' });
        this.box.style.setProperty('--u', u + 'px');
        this.box.style.setProperty('--up', (up ? 66 * s.uiZoom / k : 0) + 'px');
    },

    // A phone should not go dark while one waits for a fish
    async awake() {
        if (!this.likely || !Game.running || document.hidden) return;
        try { if (!this._lamp || this._lamp.released) this._lamp = await navigator.wakeLock?.request('screen'); } catch { }
    },
    // Phones have little room for what belongs to the browser
    wide() {
        if (!this.likely || document.fullscreenElement || Math.min(innerWidth, innerHeight) > 600) return;
        try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => { }); } catch { }
    }
};
