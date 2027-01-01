// controls.js — Keys, mouse and controllers, for each seat.
//
// A controller presses the keys of a keyboard, so the game only knows keys:
// KeyA KeyD walk, KeyW KeyS up and down, Space jump, KeyF do what is offered,
// Use and Use2 the hands, KeyE bag, KeyB build, Back.
const Controls = {
    // What the buttons do while playing
    PAD: { 0: 'Space', 1: 'Back', 2: 'KeyF', 3: 'KeyE', 6: 'Use2', 7: 'Use', 8: 'KeyB', 10: 'ShiftLeft', 11: 'KeyG' },
    typed: {}, typedNow: {},   // The keyboard: what is down, what came since
    held: { left: false, right: false },
    was: {},                   // Buttons of each controller a picture ago
    _nav: new Map(),

    init(canvas) {
        const mine = e => !Menu.open && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '');
        addEventListener('keydown', e => {
            if (e.code === 'Escape' || e.code === 'KeyP' && mine(e)) { e.preventDefault(); if (!e.repeat) this.escape(); return; }
            if (!mine(e) || e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey || /^F\d/.test(e.code)) return;
            if (!e.repeat) this.typedNow[e.code] = true;
            this.typed[e.code] = true;
            if (Seats.list[0]) Seats.list[0].pointer = 'mouse';
            e.preventDefault();
        });
        addEventListener('keyup', e => { this.typed[e.code] = false; });
        addEventListener('blur', () => { this.typed = {}; this.held.left = this.held.right = false; });
        addEventListener('wheel', e => { if (!Menu.open && Seats.list.length) Seats.with(Seats.list[0], () => this.turn(e.deltaY > 0 ? 1 : -1)); }, { passive: true });
        canvas.addEventListener('contextmenu', e => e.preventDefault());
        canvas.addEventListener('mousemove', e => this.point(e));
        canvas.addEventListener('mousedown', e => {
            Sound.wake();
            this.pressed = true;
            if (e.button !== 0 && e.button !== 2 || Menu.open) return;
            this.point(e);
            Seats.with(Seats.list[0], s => { if (this.press(s.uiX, s.uiY, e.button, e.shiftKey, e.ctrlKey)) return; this.held[e.button ? 'right' : 'left'] = true; Actions.click(e.button); });
        });
        addEventListener('mouseup', e => {
            if (e.button === 2) this.held.right = false;
            // Not for what a browser makes of a finger on a button
            if (!this.pressed) return;
            this.pressed = false;
            if (e.button !== 0 || !Seats.list.length) return;
            this.held.left = false;
            this.point(e);
            Seats.with(Seats.list[0], s => this.release(s.uiX, s.uiY));
        });
        Touch.init(canvas);
    },

    point(e) {
        const s = Seats.list[0];
        if (!s) return;
        const r = Game.canvas.getBoundingClientRect(), k = Game.canvas.width / r.width;
        const x = (e.clientX - r.left) * k - s.px, y = (e.clientY - r.top) * k - s.py;
        if (e.type.startsWith('mouse') && (Math.abs(e.movementX) + Math.abs(e.movementY) > 0 || e.type !== 'mousemove')) s.pointer = 'mouse';
        s.mouseX = x / s.zoom; s.mouseY = y / s.zoom;
        s.uiX = x / s.uiZoom; s.uiY = y / s.uiZoom;
        s.inside = x >= 0 && y >= 0 && x < s.pw && y < s.ph;
    },

    // Where a mouse or a finger points into the world, if one does
    aims(s) { return s.pointer === 'mouse' ? s.inside : s.pointer === 'touch' && !!s.aimed; },

    // Out of what is open, or to the pause menu
    escape() {
        if (Menu.open) { Menu.back(); return; }
        if (!Game.running) return;
        const s = Seats.list[0];
        const closed = s && Seats.with(s, () => { if (Game.menuOpen()) { Game.closeMenus(); return true; } if (Build.active) { Build.stop(); return true; } if (Fishing.active) { Fishing.stopFishing(); return true; } return false; });
        if (!closed) Menu.show('pause');
    },

    // Who has which controller. Nobody's is taken away as long as it is there.
    deal() {
        const all = Pads.all().map(p => p.index), l = Seats.list;
        for (const s of l) if (!all.includes(s.pad)) s.pad = -1;
        const free = () => all.find(k => !l.some(s => s.pad === k)) ?? -1;
        // The first can do without, others can not. The one in use alone is moved on.
        if (l.length > 1 && all.length < l.length && !Pads.far && l[0].pad >= 0 && l.some(s => s.pad < 0 && s.i)) l[0].pad = -1;
        const enough = all.length >= l.length || Pads.far;
        for (const s of enough ? l : [...l.slice(1), l[0]]) if (s && s.pad < 0) s.pad = free();
    },

    // Once for each picture
    frame(now) {
        this.deal();
        Touch.frame();
        const pads = Pads.all();
        for (const p of pads) {
            const was = this.was[p.index] || [], b = p.buttons.map((v, i) => v.value > (was[i] ? .25 : .4) || v.pressed && i !== 6 && i !== 7);
            p.now = b; p.hit = b.map((v, i) => v && !was[i] && this.was[p.index]);
            this.was[p.index] = b;
            if (p.hit.some(v => v)) Sound.wake();
        }
        if (Menu.frame(pads, now)) { for (const s of Seats.list) { s.keys = {}; s.keysJustPressed = {}; s.axis = 0; } this.typedNow = {}; return; }
        if (!Game.running) return;

        // A controller nobody has: its owner may join
        for (const p of pads) if (p.hit[9] && !Seats.list.some(s => s.pad === p.index)) { const s = Seats.join(); if (s) { s.pad = p.index; s.pointer = 'pad'; Menu.set.players = Seats.list.length; } p.hit[9] = false; }

        for (const s of Seats.list) {
            const keys = {}, just = {};
            s.axis = 0; s.aim = { x: 0, y: 0 };
            if (s.i === 0) {
                Object.assign(keys, this.typed); Object.assign(just, this.typedNow);
                if (keys.ArrowLeft) keys.KeyA = true;
                if (keys.ArrowRight) keys.KeyD = true;
                if (keys.ArrowUp) keys.KeyW = true;
                if (keys.ArrowDown) keys.KeyS = true;
                for (const [a, k] of [['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD'], ['ArrowUp', 'KeyW'], ['ArrowDown', 'KeyS']]) if (just[a]) just[k] = true;
                if (this.held.left) keys.Use = true;
                if (this.held.right) keys.Use2 = true;
                s.axis = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
                Touch.give(s, keys, just);
            }
            const p = pads.find(p => p.index === s.pad);
            if (p) Seats.with(s, () => this.pad(s, p, keys, just, now));
            s.keys = keys; s.keysJustPressed = just;
        }
        this.typedNow = {};
    },

    pad(s, p, keys, just, now) {
        const go = Pads.stick(p.axes[0], p.axes[1]), aim = Pads.stick(p.axes[2] || 0, p.axes[3] || 0), hit = p.hit, on = p.now;
        if (go.m || aim.m || on.some(v => v)) s.pointer = 'pad';
        if (hit[9] || on[10] && on[11] && (hit[10] || hit[11])) { Menu.show('pause'); return; }
        if (s.gameOver) { if (hit[0]) Game.continueGame(); else if (hit[3] && Seats.list.length < 2) Game.startNewGame(); return; }
        if (Game.menuOpen()) { this.browse(s, p, go, now); return; }

        s.aim = aim;
        if (Math.abs(go.x) > .15 && Math.abs(go.x) > s.axis) { s.axis = go.x; }
        if (go.x < -.15) { keys.KeyA = true; s.axis = go.x; } else if (go.x > .15) { keys.KeyD = true; s.axis = go.x; }
        const was = s._stick || {}, up = go.y < -.55 || on[12], down = go.y > .55 || on[13];
        if (up) { keys.KeyW = true; if (!was.up) just.KeyW = true; }
        if (down) { keys.KeyS = true; if (!was.down) just.KeyS = true; }
        s._stick = { up, down };
        for (const b in this.PAD) { if (on[b]) keys[this.PAD[b]] = true; if (hit[b]) just[this.PAD[b]] = true; }
        if (hit[4] || hit[14]) this.turn(-1);
        if (hit[5] || hit[15]) this.turn(1);
        if (hit[7]) { s.keysJustPressed = just; Actions.use(false); }
        if (hit[6]) Actions.use(true);
    },

    turn(by) {
        if (Fishing.active) return;
        if (Board.isOpen) { Board.move(by); return; }
        Inventory.scrollSlot(by);
    },

    // ---- menus with a controller: from slot to slot

    browse(s, p, go, now) {
        const spots = Game.spots(), hit = p.hit, on = p.now;
        if (!spots.length) return;
        let at = s.focus && spots.find(o => o.key === s.focus.key);
        if (!at) at = s.focus ? spots.reduce((a, b) => Math.hypot(b.x - s.focus.x, b.y - s.focus.y) < Math.hypot(a.x - s.focus.x, a.y - s.focus.y) ? b : a) : spots.find(o => o.first) || spots[0];
        const x = on[15] || go.x > .6 ? 1 : on[14] || go.x < -.6 ? -1 : 0, y = on[13] || go.y > .6 ? 1 : on[12] || go.y < -.6 ? -1 : 0, dir = y ? `0,${y}` : x ? `${x},0` : '';
        const n = this._nav.get(s) || {};
        if (dir !== n.dir) { n.dir = dir; n.next = now; n.first = true; }
        if (dir && now >= n.next) {
            n.next = now + (n.first ? 320 : 105); n.first = false;
            const to = Pads.nearest(at, spots, ...dir.split(',').map(Number));
            if (to) { at = to; Sound.play('tick'); }
        }
        this._nav.set(s, n);
        s.focus = at; s.uiX = at.x; s.uiY = at.y;
        if (hit[0]) { if (Inventory.dragItem) this.release(at.x, at.y); else this.press(at.x, at.y, 0, on[4], on[5]); }
        else if (hit[2] && !Inventory.dragItem) Inventory.quickMove(at);
        else if (hit[7] && !Inventory.dragItem) this.press(at.x, at.y, 2);
        else if (hit[11] && Inventory.dragItem) Inventory.dropDragged();
        if (hit[8] && ChestUI.isOpen && !Inventory.dragItem) { ChestUI.takeAll(); return; }
        if (hit[1] || hit[3] || hit[8]) { if (Inventory.dragItem) Inventory.putBack(); else Game.closeMenus(); }
    },

    // A click in the menus. Tells whether something was there.
    press(x, y, button, shift = false, ctrl = false) {
        const s = Seats.cur, w = s.uiW, h = s.uiH;
        if (s.gameOver) { if (button === 0) Game.clickGameOver(x, y); return true; }
        if (Board.isOpen) { Board.handleMouseDown(x, y); return true; }
        for (const m of [ChestUI, Shop, RepairShop, Crafting, Anvil, Inventory]) if ((m.isOpen || m === Inventory) && m.handleMouseDown(x, y, w, h, shift, ctrl, button)) return true;
        return Game.menuOpen();
    },
    release(x, y) {
        const s = Seats.cur, w = s.uiW, h = s.uiH;
        if (!Inventory.dragItem) return;
        for (const m of [Shop, RepairShop, Anvil, ChestUI, Inventory]) if ((m.isOpen || m === Inventory) && m.handleMouseUp(x, y, w, h)) return;
        Inventory.dropDragged();
    },

    // How a key is called for who sits here
    label(key) {
        const s = Seats.cur;
        if (s.pointer === 'touch') return { KeyF: 'DO', KeyE: 'BAG', KeyB: 'BUILD', Use: 'USE', Use2: '2ND', Space: 'JUMP', Back: 'STOP', KeyG: 'DROP', KeyW: '▲', KeyS: '▼' }[key] || key;
        if (s.pointer !== 'pad') return { KeyF: 'F', KeyE: 'E', KeyB: 'B', Use: 'CLICK', Use2: 'R-CLICK', Space: 'SPACE', Back: 'ESC', KeyG: 'G', KeyW: 'W', KeyS: 'S' }[key] || key;
        if (key === 'KeyW' || key === 'KeyS') return key === 'KeyW' ? '↑' : '↓';
        const b = Object.keys(this.PAD).find(b => this.PAD[b] === key);
        return b ? Pads.name(b, Pads.get(s.pad)) : key;
    }
};
