// survival.js — Day/night cycle, temperature, snowstorms, what grows and burns
const Survival = {
    time: 0,             // Seconds since the game began. It does not stop at midnight.
    timeOfDay: 0.3,      // 0=midnight, 0.5=noon, 1=midnight
    dayLength: 300,      // seconds per full day
    dayCount: 1,
    isNight: false,

    stormActive: false,
    stormTimer: 0,
    stormCooldown: 60,
    stormIntensity: 0,

    init() {
        this.time = 0;
        this.timeOfDay = 0.24; // Start in morning
        this.dayCount = 1;
        this.isNight = this._night = false;
        this._moon = null;
        this._told = this._dawned = this._rose = 0;
        this.stormActive = false;
        this.stormIntensity = 0;
        this.stormTimer = 0;
        this.stormCooldown = 80 + Math.random() * 50;
        this.syncTimer = 0;
        this.initSnow();
    },

    // What the host tells the others, and what is saved
    clock() {
        const { time, timeOfDay, dayCount, stormActive, stormIntensity, stormTimer, stormCooldown } = this;
        return { time, timeOfDay, dayCount, stormActive, stormIntensity, stormTimer, stormCooldown };
    },
    // What changes with the hour is only noticed by update, also when the clock
    // of the host is a little ahead. quiet: one comes into the middle of it.
    setClock(d, quiet = false) {
        Object.assign(this, d);
        this.isNight = this.nightAt(this.timeOfDay);
        if (quiet) { this._night = this.isNight; this._moon = Moons.now(); this._told = this.dayCount; }
    },

    nightAt(t) { return t < 0.2 || t > 0.8; },
    // The clock is the same everywhere, but the nights are longer the farther east one is
    darkAt(x) { return Climate.dark(this.timeOfDay, x); },
    get isDark() { return this.darkAt(Player.x); },
    // The hour as the sky shows it to who plays
    get sky() { return Climate.sky(this.timeOfDay, Player.x); },
    update(dt) {
        this.time += dt;
        // The night is short when everyone sleeps
        const all = SpatialSyncDB.players.filter(p => !p.dead && !p.away);
        this.fast = all.length > 0 && all.every(p => p.state === 'sleeping');
        this.timeOfDay += dt / this.dayLength * (this.fast ? 9 : 1);
        if (this.timeOfDay >= 1) {
            this.timeOfDay -= 1;
            this.dayCount++;
            if (Network.isHost) this.midnight(); else Lake.midnight();
        }
        // Each of these once, even if the clock is set back a little
        if (this.dayCount > (this._told || 1)) { this._told = this.dayCount; Seats.each(() => Game.showMessage(`Day ${this.dayCount}`, 3)); }
        const wasNight = this._night, moon = this._moon;
        this.isNight = this._night = this.nightAt(this.timeOfDay);
        this._moon = Moons.now();
        if (this._moon && !moon && this._rose !== Moons.evening()) { this._rose = Moons.evening(); Moons.rise(this._moon); }
        if (wasNight && !this.isNight && this._dawned !== this.dayCount) { this._dawned = this.dayCount; if (moon) Moons.set(moon); this.dawn(); }

        if (Network.isHost) {
            if (!this.stormActive) { this.stormCooldown -= dt; if (this.stormCooldown <= 0) this.startStorm(); }
            else { this.stormTimer -= dt; if (this.stormTimer <= 0) this.endStorm(); }
            // Sync time every 5 seconds to correct drift
            this.syncTimer += dt;
            if (this.syncTimer > 5) { this.syncTimer = 0; Network.tell({ t: 'time', time: this.clock() }); }
        }
        this.updateSnow(dt);
        Sound.hold('wind', Math.max(...Seats.list.map(s => s.open ?? 1)) * (this.stormActive ? 0.05 + this.stormIntensity * 0.12 : 0.02), this.stormActive ? 420 + Math.sin(this.time) * 160 : 260 + Math.sin(this.time * 0.4) * 60);
    },

    dawn() {
        if (Network.isHost) Town.dawn();
        Save.write();
        Save.guest();
    },

    // ---- one who plays

    // How far one is out in the open: 1 above, 0 from some steps down the ladder
    // on. It never jumps, so that one does not step into another world at once.
    DEEP: 140,
    openTo(x, y, under) { return under ? Math.max(0, Math.min(1, 1 - (World.getSurfaceY(x) - y) / this.DEEP)) : 1; },
    air(s, dt) {
        const to = this.openTo(Player.x, Player.y, Player.under), far = s._air && Math.hypot(Player.x - s._air.x, Player.y - s._air.y) > 400;
        s.open = s.open === undefined || !s._air || far ? to : s.open + (to - s.open) * (1 - Math.exp(-dt * 5));
        s._air = { x: Player.x, y: Player.y };
    },

    seat(dt) {
        this.temperature();
        // Clothes wear out slowly
        if (Inventory.clothing && !Player.isDead && !Creative.endless) Inventory.wear(Inventory.clothing, dt * 0.06, () => { Inventory.clothing = null; });
        // Drain ANY lit torch in the inventory
        const burn = (item, gone) => {
            if (item?.id !== 'torch' || !item.lit) return;
            if (!Creative.endless) item.durability -= dt * 0.55;
            if (item.durability <= 0) { gone(); Game.showMessage('A lit torch burned out!', 2); }
        };
        for (const l of [Inventory.hotbar, Inventory.bag]) for (let i = 0; i < l.length; i++) burn(l[i], () => { l[i] = null; });
        burn(Inventory.secondHand, () => { Inventory.secondHand = null; });
    },

    temperature() {
        // From -15 at night to +5 at noon in the town. In the desert it changes the most.
        const warm = Climate.warm(Player.x), day = -5 - Math.cos(this.sky * Math.PI * 2) * (warm > 25 ? 15 : 10), worse = Math.min(6, Moons.stage());
        // Below it is always the same, and there is no wind. On the way down the one goes over into the other.
        const below = -6 + warm * 0.6 - worse * 0.6 - (Player.dungeon?.theme === 'ice' ? 4 : 0), above = day + warm - worse - (Moons.has('cold') ? 12 : 0);
        const open = Seats.cur.open ?? this.openTo(Player.x, Player.y, Player.under);
        Player.currentTemp = below + (above - below) * open;
        Player.feelsLikeTemp = Player.currentTemp - (this.stormActive ? this.stormIntensity * (4 + 11 * Climate.snow(Player.x)) * open : 0);
    },

    // ---- on the host

    midnight() {
        const nearSomeone = (x, r) => SpatialSyncDB.players.some(p => Math.abs(p.x - x) < r);
        Shop.restock();
        // Holes far away freeze over
        for (const h of [...World.fishingHoles]) if (!nearSomeone(h.x, 800)) World.fishingHoles.remove(h);
        // Within the shield there is only what there is
        const some = (col, f) => { for (const e of [...col]) if (Math.random() < 0.4 && !Story.within(e.x)) { f(e); col.remove(e); } };
        some(World.treeEggs, e => {
            const old = World.trees.near(e.x - 1, e.x + 1).find(t => !t.alive);
            if (old) { old.alive = true; old.felled = -99; } else World.trees.push({ x: e.x, groundCol: Math.round(e.x / World.TILE_SIZE), type: e.type || 0, alive: true });
        });
        some(World.rockEggs, e => {
            const old = World.rocks.near(e.x - 1, e.x + 1).find(r => !r.alive);
            if (old) old.alive = true; else World.rocks.push({ x: e.x, groundCol: Math.round(e.x / World.TILE_SIZE), alive: true });
        });
        some(World.polarBearEggs, e => NPCs.spawn(NPCs.local('polar_bear', e.x), e.x, World.getSurfaceY(e.x)));
        some(World.fishEggs, e => Lake.hatch(e.x));
        // What lay on the ground for days is under the snow
        for (const g of [...World.groundItems]) if (g.day === undefined) g.day = this.dayCount; else if (this.dayCount - g.day > 3) World.groundItems.remove(g);
        NPCs.entities.filter(n => NPCs.kin(n) === 'wolf' && !nearSomeone(n.x, 1500)).forEach(n => NPCs.entities.remove(n));
    },

    // The farthest of the players has the worst weather
    startStorm(long = 0) {
        const level = Moons.stage() * 0.7 + Math.max(0, ...SpatialSyncDB.players.map(p => Difficulty.getLevel(p.x)));
        this.stormActive = true;
        this.stormTimer = 15 + level * 5 + Math.random() * (25 + level * 5);
        if (long) this.stormTimer = long;
        this.stormIntensity = Math.min(1, Math.min(1, 0.4 + level * 0.1) + Math.random() * Math.max(0.1, 0.6 - level * 0.05));
        World.tell('A storm is coming!', 3);
        Network.tell({ t: 'time', time: this.clock() });
    },
    endStorm() {
        const level = Math.max(0, ...SpatialSyncDB.players.map(p => Difficulty.getLevel(p.x))), wait = Math.max(20, 60 - level * 5);
        this.stormActive = false;
        this.stormCooldown = wait + Math.random() * wait;
        this.stormIntensity = 0;
        World.tell('The storm has passed.', 2);
        Network.tell({ t: 'time', time: this.clock() });
    },

    // ---- snow and dark

    SNOW: 260,
    initSnow() {
        this.snow = Array.from({ length: this.SNOW }, () => ({ x: Math.random(), y: Math.random(), size: 1 + Math.random() * 2.4, sx: -0.3 + Math.random() * 0.6, sy: 0.5 + Math.random() * 1.5, o: 0.3 + Math.random() * 0.7 }));
        this.blowX = this.blowY = 0;
    },
    updateSnow(dt) {
        const wind = this.stormActive ? -3 * this.stormIntensity : -0.3, fast = this.stormActive ? 2 + this.stormIntensity * 3 : 1;
        for (const p of this.snow) { p.x += (p.sx + wind) * fast * 60 * dt / 1300; p.y += p.sy * fast * 60 * dt / 800; }
    },
    // Snow, and in the warmth rain or sand
    falls(x) { return Creative.on && Creative.falls || (Climate.snow(x) > 0.3 ? 'snow' : Climate.col(x) < Climate.SEA[1] ? 'sand' : 'rain'); },
    renderSnow(ctx, view) {
        // In the warmth only in a storm
        const kind = this.falls(view.camera.x), white = kind === 'snow', sand = kind === 'sand', set = Creative.on && Creative.falls, snow = set ? 1 : Climate.snow(view.camera.x);
        if (!white && !this.stormActive && !set || !Creative.draws('snow')) return;
        const n = this.stormActive ? this.SNOW : this.SNOW * 0.28 * snow | 0, W = 1300, H = 800, base = view.height * 0.6 + view.camera.y;
        ctx.fillStyle = white ? '#fff' : sand ? '#e8c684' : '#9fc4e6';
        const mod = (a, b) => ((a % b) + b) % b;
        for (let i = 0; i < n; i++) {
            // It stays where it is in the world when the view moves
            const p = this.snow[i], x = mod(p.x * W - view.camera.x, W), y = mod(p.y * H + view.camera.y, H);
            for (let X = x; X < view.width; X += W) for (let Y = y; Y < view.height; Y += H) {
                if (Y > base - World.groundY(view.camera.x + X - view.width / 2)) continue;
                ctx.globalAlpha = p.o * (this.stormActive ? 1 : 0.5);
                if (white) ctx.fillRect(X, Y, p.size, p.size); else if (sand) ctx.fillRect(X, Y, p.size * 5, p.size * 0.7); else ctx.fillRect(X, Y, 1.2, 9 + p.size * 3);
            }
        }
        ctx.globalAlpha = 1;
    },

    renderOverlays(ctx, view) {
        const { width: w, height: h } = view, land = this.skyline(view);
        // What is in the air ends at the surface, from wherever one looks: the
        // sky and the ground each stay what they are on the way
        const veil = (color, a) => { if (land) { ctx.fillStyle = `rgba(${color},${a})`; ctx.fill(land); } };
        const night = this.isDark ? 0.4 + 0.2 * (1 - Math.abs(this.sky - 0.5) * 2) : Math.max(0, 0.3 - Math.sin(this.sky * Math.PI) * 0.4);
        if (night > 0.05 && Creative.draws('dark')) veil(Moons.now() ? Moons.now().tint : '5,5,25', night * 0.45);
        // Fires glow through the dark: those above by night, those below near the floor one is on
        ctx.globalCompositeOperation = 'lighter';
        const x0 = view.camera.x - w / 2 - 100, x1 = view.camera.x + w / 2 + 100;
        for (const [col, r, up] of [[World.campfires, 100, 15], [World.torches, 60, 20]]) for (const f of col.near(x0, x1)) {
            const a = !f.lit ? 0 : f.y > World.groundY(f.x) - 30 ? night > 0.05 ? 1 : 0 : Math.max(0, Math.min(1, (150 - Math.abs(f.y - Player.y)) / 75)), s = a && Game.worldToScreen(f.x, f.y + up);
            if (!a || s.y < -r || s.y > h + r) continue;
            ctx.globalAlpha = Creative.draws('glow') ? 0.4 * a : 0;
            World.glow(ctx, s.x, s.y, r, f.isBlue ? '60,150,255' : '255,150,50');
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        if (this.stormActive && Creative.draws('fog')) veil(this.falls(view.camera.x) === 'sand' ? '214,176,110' : '200,210,220', this.stormIntensity * (this.isDark ? 0.12 : 0.3));
        if (!land) return;
        this.renderSnow(ctx, view);
        if (this.stormActive && Creative.draws('edges')) { ctx.save(); ctx.clip(land); Game.edges(ctx, view, 'white', (0.25 + this.stormIntensity * 0.4) * (this.isDark ? 0.4 : 1)); ctx.restore(); }
    },

    // The part of the view over the surface, or null if it is out of sight
    skyline(view) {
        const { width: w, height: h, camera: c } = view, base = h * 0.6 + c.y, line = [];
        for (let x = 0; x < w + 20; x += 20) line.push([x, base - World.getSurfaceY(c.x + x - w / 2)]);
        if (line.every(([, y]) => y < 0)) return null;
        const top = Math.min(0, ...line.map(p => p[1])), sky = new Path2D();
        for (const [x, y] of [[0, top], ...line, [line[line.length - 1][0], top]]) sky.lineTo(x, y);
        sky.closePath();
        return sky;
    }
};
