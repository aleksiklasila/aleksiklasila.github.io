// pads.js — What a browser makes of a controller. Most give a list of buttons
// and sticks in one order. Some use another order, some send keys instead, and
// the one of an Xbox makes a mouse of it until one tells it not to. As in 3dfps.
const Pads = {
    // Played from the sofa
    far: /\bxbox\b|playstation/i.test(`${navigator.userAgent} ${navigator.userAgentData?.platform || ''}`) || 'gamepadInputEmulation' in navigator || new URLSearchParams(location.search).has('tv'),
    XBOX: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'Home'],
    SONY: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'PS'],
    DEAD: .2,

    _known: [], _asked: -1, _sure: new Set(), _keys: new Set(), _heard: false,

    // Keys that a browser sends for a controller, with their numbers: from 195 on
    KEYS: ['A', 'B', 'X', 'Y', 'RightShoulder', 'LeftShoulder', 'LeftTrigger', 'RightTrigger', 'DPadUp', 'DPadDown', 'DPadLeft', 'DPadRight', 'Menu', 'View', 'LeftThumbstick', 'RightThumbstick', 'LeftThumbstickUp', 'LeftThumbstickDown', 'LeftThumbstickRight', 'LeftThumbstickLeft', 'RightThumbstickUp', 'RightThumbstickDown', 'RightThumbstickRight', 'RightThumbstickLeft'],
    PLACE: [0, 1, 2, 3, 5, 4, 6, 7, 12, 13, 14, 15, 9, 8, 10, 11],
    WAY: [[1, -1], [1, 1], [0, 1], [0, -1], [3, -1], [3, 1], [2, 1], [2, -1]],

    init() {
        const game = () => { try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad'; } catch { } };
        for (const t of ['focus', 'pageshow']) addEventListener(t, game);
        game();
        for (const [t, down] of [['keydown', true], ['keyup', false]]) addEventListener(t, e => {
            const named = this.KEYS.indexOf(/^Gamepad(.+)/.exec(e.key || '')?.[1] ?? ''), n = named >= 0 ? named : e.keyCode >= 195 && e.keyCode <= 218 ? e.keyCode - 195 : -1;
            if (n >= 0) { this._heard = true; if (down) this._keys.add(n); else this._keys.delete(n); }
            // Also what comes on top of a button that has been heard already
            if (n >= 0 || /^(BrowserBack|GoBack|Navigation)/.test(e.key)) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);
        addEventListener('blur', () => this._keys.clear());
        // B on a gamepad is also "back" in the browser of an Xbox: not out of the game
        if (this.far) {
            const guard = () => { if (!history.state?.ice) history.pushState({ ice: 1 }, ''); };
            addEventListener('popstate', guard);
            addEventListener('click', guard);
            document.documentElement.classList.add('tv');
        }
    },

    button: v => typeof v === 'object' ? v : { value: v, pressed: v > .5 },

    // Everything in the usual order: A B X Y LB RB LT RT View Menu, the sticks
    // pushed in, up down left right. Axes: left stick, right stick.
    usual(g) {
        if (g.mapping === 'standard') return g;
        const button = this.button, a = g.axes, b = [...g.buttons].map(button), out = { index: g.index, id: g.id, vibrationActuator: g.vibrationActuator };
        // The triggers lie between the sticks, and the cross counts as a stick
        if (a.length >= 8 && b.length < 16) {
            const pull = v => button(Math.max(0, (v + 1) / 2 * (v !== 0))), cross = v => button(v ? 1 : 0), [A, B, X, Y, LB, RB, view, menu, , L, R] = b, none = button(0), home = b.length < 11;
            return { ...out, axes: [a[0], a[1], a[3], a[4]], buttons: [A, B, X, Y, LB, RB, pull(a[2]), pull(a[5]), view || none, menu || none, (home ? b[8] : L) || none, (home ? b[9] : R) || none, cross(a[7] < -.5), cross(a[7] > .5), cross(a[6] < -.5), cross(a[6] > .5)] };
        }
        while (b.length < 16) b.push(button(0));
        return { ...out, axes: [0, 1, 2, 3].map(i => a[i] || 0), buttons: b };
    },
    keyPad() {
        const buttons = Array.from({ length: 17 }, () => this.button(0)), axes = [0, 0, 0, 0];
        for (const n of this._keys) if (n < 16) buttons[this.PLACE[n]] = this.button(1); else { const [i, v] = this.WAY[n - 16]; axes[i] += v; }
        return { index: 9, id: 'keys', buttons, axes };
    },

    // Asked for once for each picture, as each question makes new copies of them
    all() {
        const now = performance.now();
        if (now - this._asked < 3) return this._known;
        this._asked = now;
        let raw = [];
        try { raw = [...navigator.getGamepads?.() || []].filter(g => g && g.connected !== false); } catch { }
        // Other things have buttons too, so one in another order has to be pressed once
        this._known = raw.filter(g => {
            if (g.mapping === 'standard') return true;
            if (g.buttons.length < 9 || g.axes.length < 2) return false;
            if (g.buttons.some(b => this.button(b).pressed)) this._sure.add(g.index);
            return this._sure.has(g.index);
        }).map(g => this.usual(g));
        if (!this._known.length && this._heard) this._known = [this.keyPad()];
        return this._known;
    },
    get(index) { return this.all().find(p => p.index === index); },
    name(b, pad) { return (/054c|dualsense|dualshock|playstation/i.test(pad?.id || '') ? this.SONY : this.XBOX)[b]; },

    // A stick rests in a circle: both directions count together
    stick(x, y) {
        const l = Math.hypot(x, y);
        if (!(l > this.DEAD)) return { x: 0, y: 0, m: 0 };
        const m = Math.min(1, (l - this.DEAD) / (.95 - this.DEAD));
        return { x: x / l * m, y: y / l * m, m };
    },

    rumble(seat, much, time) {
        // A phone knows only how long, not how strong
        if (seat.pointer === 'touch' && Menu.set.vibration) { try { navigator.vibrate?.(Math.round(time * .4 * Menu.set.vibration)); } catch { } return; }
        if (seat.pointer === 'pad') this.buzz(this.get(seat.pad), much, time);
    },
    buzz(pad, much, time) {
        much *= Menu.set.vibration;
        if (!much) return;
        try { pad?.vibrationActuator?.playEffect('dual-rumble', { duration: time, strongMagnitude: much, weakMagnitude: Math.min(1, much * 1.5) })?.catch?.(() => { }); } catch { }
    },

    // The one that lies nearest in a direction, or null. All are { x, y, w, h }
    // with x and y in the middle.
    nearest(from, list, dx, dy) {
        let best = null, top = Infinity;
        for (const o of list) {
            const x = o.x - from.x, y = o.y - from.y, on = x * dx + y * dy;
            if (o === from || on < 4) continue;
            const off = dx ? Math.max(0, Math.abs(y) - (o.h + from.h) / 2 + 4) : Math.max(0, Math.abs(x) - (o.w + from.w) / 2 + 4);
            const v = on + off * 3 + (dx ? Math.abs(y) : Math.abs(x)) * .25;
            if (v < top) { top = v; best = o; }
        }
        return best;
    }
};
