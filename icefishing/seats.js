// seats.js — Up to four players at one screen, each with an own view.
//
// Player, Inventory, Shop and the like are written for one player. Each seat has
// its own of them, and Seats.use(seat) puts those of one seat in their place.
// What runs for a player goes through Seats.each().
const Seats = {
    MAX: 4,
    list: [],
    cur: null,
    wide: true, // Two players side by side, or one above the other
    PARTS: ['Player', 'Inventory', 'Shop', 'RepairShop', 'Crafting', 'Anvil', 'ChestUI', 'Fishing', 'Board', 'Build', 'Actions'],
    COLORS: ['#5fd35f', '#ff7060', '#6fa8ff', '#ffd050', '#e08cff', '#50e0d8', '#ff9ac0', '#ffffff'],
    _base: null,

    // The parts as they were written, of which each seat gets its own
    base() {
        return this._base ||= { Player, Inventory, Shop, RepairShop, Crafting, Anvil, ChestUI, Fishing, Board, Build, Actions };
    },

    make(i) {
        const base = this.base(), seat = {
            i, pad: -1, axis: 0, aim: { x: 0, y: 0 }, keys: {}, keysJustPressed: {}, focus: null,
            camera: { x: 0, y: 0 }, safe: { l: 0, t: 0, r: 0, b: 0 }, tall: false, small: false, aimed: false, width: 1280, height: 720, uiW: 1280, uiH: 720, zoom: 1, uiZoom: 1, px: 0, py: 0,
            mouseX: 0, mouseY: 0, uiX: 0, uiY: 0, pointer: !i && Touch.likely ? 'touch' : 'mouse',
            gameOver: false, gameOverButtons: null, messageText: '', messageTimer: 0, tutorialShown: {}, shake: 0
        };
        for (const name of this.PARTS) {
            const o = seat[name] = Object.create(base[name]);
            if (base[name].ui) o.ui = structuredClone(base[name].ui);
        }
        seat.player = seat.Player;
        return seat;
    },

    use(seat) {
        this.cur = seat;
        ({ Player, Inventory, Shop, RepairShop, Crafting, Anvil, ChestUI, Fishing, Board, Build, Actions } = seat);
    },
    // Runs something once for each player here
    each(f) {
        const was = this.cur;
        for (const s of [...this.list]) { this.use(s); f(s); }
        if (was) this.use(was);
    },
    with(seat, f) {
        const was = this.cur;
        this.use(seat);
        const out = f(seat);
        if (was) this.use(was);
        return out;
    },

    start(n) {
        this.list = [];
        for (let i = 0; i < n; i++) this.list.push(this.make(i));
        this.use(this.list[0]);
    },
    // Someone sits down while the game is on
    join() {
        if (this.list.length >= this.MAX) return null;
        const seat = this.make(this.list.length), first = this.list[0];
        if (Network.online && Network.isHost) seat.look = this.freeLook();
        this.list.push(seat);
        this.with(seat, () => {
            Game.outfit();
            // Someone who played before has it all again
            const old = Save.others.shift(), at = first.player;
            Player.init(at.x - 20);
            if (at.under) { Player.under = true; Player.x = at.x; Player.y = at.y; }
            if (old) Save.seat({ ...old, dead: true });
            seat.camera.x = Player.x; seat.camera.y = Player.y;
            Game.showMessage(`Player ${seat.i + 1} is here!`, 3);
        });
        Controls.deal();
        this.arrange();
        return seat;
    },
    leave() {
        if (this.list.length < 2) return;
        const seat = this.list.pop();
        this.use(seat);
        Vehicles.leave();
        // What one had stays there
        Game.drop();
        SpatialSyncDB.removePlayer(this.idOf(seat));
        this.use(this.list[0]);
        this.arrange();
    },

    // How a player looks: each has a colour, and there are seven pictures
    sprite(p) { const n = p.look % 7; return n ? '_' + n : ''; },
    freeLook(id) {
        const taken = SpatialSyncDB.players.filter(p => p.id !== id).map(p => p.look).concat(this.list.map(s => s.look ?? s.i));
        for (let i = 0; i < this.COLORS.length; i++) if (!taken.includes(i)) return i;
        return SpatialSyncDB.players.length % this.COLORS.length;
    },
    nameOf(seat) { return Network.online ? (Menu.set.name || (Network.isClient ? 'Guest' : 'Host')).slice(0, seat.i ? 10 : 12) + (seat.i ? ' ' + (seat.i + 1) : '') : 'P' + (seat.i + 1); },
    idOf(seat) { return seat.i ? `${Network.myId}:${seat.i}` : Network.myId; },
    mine(id) { return this.list.some(s => this.idOf(s) === id); },

    // What the edges of a phone take away, in points of the page
    edge: { l: 0, t: 0, r: 0, b: 0 },
    safe(e) { this.edge = e || { l: 0, t: 0, r: 0, b: 0 }; for (const s of this.list) this.scale(s, s.uiMenu); },

    // Where on the screen each view is
    split(n) {
        return n < 2 ? [[0, 0, 1, 1]] : n === 2 ? this.wide ? [[0, 0, .5, 1], [.5, 0, .5, 1]] : [[0, 0, 1, .5], [0, .5, 1, .5]]
            : n === 3 ? [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]] : [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]];
    },
    arrange() {
        const W = Game.canvas.width, H = Game.canvas.height, n = this.list.length, parts = this.split(n);
        this.list.forEach((s, i) => {
            const [x, y, w, h] = parts[i];
            s.px = Math.round(x * W); s.py = Math.round(y * H);
            s.pw = Math.round((x + w) * W) - s.px; s.ph = Math.round((y + h) * H) - s.py;
            // A view shows about 1280 x 720 of the world, on each screen. On a
            // small one less, so that one sees who one is.
            s.small = Math.min(W, H) / (Game.dots || 1) < 500;
            s.tall = s.pw / s.ph < .8;
            const near = n > 1 || s.small;
            s.zoom = Math.max(.4, Math.min(s.pw / (near ? 1100 : 1280), s.ph / (near ? 560 : 720)), s.tall ? Math.min(s.pw / 680, s.ph / 720) : 0);
            s.width = s.pw / s.zoom; s.height = s.ph / s.zoom;
            this.scale(s, 0);
        });
        Touch.place();
    },
    // How much larger than usual what is written in the world has to be
    big(s) { return s.small ? Math.max(1, 1 / (s.zoom / (Game.dots || 1))) : 1; },
    // Menus have to fit: 1200 for two next to each other, 490 high. What is
    // always there may be larger in a narrow view.
    // menu: 0 none, 1 one, 2 two next to each other
    scale(s, menu) {
        s.uiMenu = menu;
        const size = menu ? 1 : Menu.set.hud, k = Game.dots || 1, e = this.edge, w = s.pw / k - e.l - e.r, h = s.ph / k - e.t - e.b;
        if (menu && s.tall) s.uiZoom = Math.min(s.pw / 580, s.ph / 860, Math.max(1, s.zoom * 1.05));
        else if (s.small && this.list.length < 2) s.uiZoom = k * (menu ? Math.min(w / (menu > 1 ? 1200 : 600), h / 490) : s.tall ? w / 474 : Math.max(.55, Math.min(h / 400, (w - 310) / 474) * Math.min(1, size)));
        else s.uiZoom = Math.max(.35, Math.min(s.pw / (menu ? 1200 : 700 - (size > 1 ? 60 : 0)), s.ph / (490 - (size > 1 ? 40 : 0)), Math.max(1, s.zoom * 1.05) * size));
        for (const d in e) s.safe[d] = e[d] * k / s.uiZoom;
        s.uiW = s.pw / s.uiZoom; s.uiH = s.ph / s.uiZoom;
        if (s.pointer !== 'pad') { s.uiX = s.mouseX * s.zoom / s.uiZoom; s.uiY = s.mouseY * s.zoom / s.uiZoom; }
    }
};
Object.defineProperty(Seats, 'players', { get() { return this.list.map(s => s.player); } });
