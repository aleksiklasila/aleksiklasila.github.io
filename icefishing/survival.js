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
    // In the endless night the clock goes on, and its nights are the worse part
    get isDark() { return this.isNight || Story.endless; },
    // The hour as the sky shows it
    get sky() { return Story.endless ? (0.8 + (this.timeOfDay + 0.5) % 1 * 0.4) % 1 : this.timeOfDay; },
    update(dt) {
        this.time += dt;
        // The night is short when everyone sleeps
        const all = SpatialSyncDB.players.filter(p => !p.dead && !p.away);
        // But not while someone has to look after the gates
        this.fast = all.length > 0 && all.every(p => p.state === 'sleeping') && !Town.watch();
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
        // The endless night has waves too
        if (Story.endless && wasNight !== this.isNight && !this._moon && !moon) Seats.each(() => Game.showMessage(this.isNight ? 'They stir in the dark. Those with burning eyes do not fear a common fire.' : 'It grows quiet above. A good time to go up.', 5));
        if (wasNight && !this.isNight && this._dawned !== this.dayCount) { this._dawned = this.dayCount; if (moon) Moons.set(moon); this.dawn(); }

        if (Network.isHost) {
            if (!this.stormActive) { this.stormCooldown -= dt; if (this.stormCooldown <= 0) this.startStorm(); }
            else { this.stormTimer -= dt; if (this.stormTimer <= 0) this.endStorm(); }
            // Sync time every 5 seconds to correct drift
            this.syncTimer += dt;
            if (this.syncTimer > 5) { this.syncTimer = 0; Network.tell({ t: 'time', time: this.clock() }); }
        }
        this.updateSnow(dt);
        Sound.hold('wind', Seats.list.every(s => s.player.under) ? 0 : this.stormActive ? 0.05 + this.stormIntensity * 0.12 : 0.02, this.stormActive ? 420 + Math.sin(this.time) * 160 : 260 + Math.sin(this.time * 0.4) * 60);
    },

    dawn() {
        if (Network.isHost) Town.dawn();
        Save.write();
        Save.guest();
    },

    // ---- one who plays

    seat(dt) {
        this.temperature();
        // Clothes wear out slowly
        if (Inventory.clothing && !Player.isDead) Inventory.wear(Inventory.clothing, dt * 0.06, () => { Inventory.clothing = null; });
        // Drain ANY lit torch in the inventory
        const burn = (item, gone) => {
            if (item?.id !== 'torch' || !item.lit) return;
            item.durability -= dt * 0.55;
            if (item.durability <= 0) { gone(); Game.showMessage('A lit torch burned out!', 2); }
        };
        for (const l of [Inventory.hotbar, Inventory.bag]) for (let i = 0; i < l.length; i++) burn(l[i], () => { l[i] = null; });
        burn(Inventory.secondHand, () => { Inventory.secondHand = null; });
    },

    temperature() {
        // From -15 at night to +5 at noon, and colder the farther out
        const day = -5 - Math.cos(this.sky * Math.PI * 2) * 10, level = Difficulty.getLevel(Player.x);
        if (Player.under) {
            // Below it is always the same, and there is no wind
            const d = Player.dungeon;
            Player.currentTemp = Player.feelsLikeTemp = -6 - level * 1.5 - Math.min(8, Moons.stage()) - (d?.theme === 'ice' ? 4 : 0);
        } else {
            Player.currentTemp = day - level * 3 - Math.min(8, Moons.stage()) * 1.5 - (Moons.has('cold') ? 12 : 0);
            Player.feelsLikeTemp = Player.currentTemp - (this.stormActive ? this.stormIntensity * 15 : 0);
        }
    },

    // ---- on the host

    midnight() {
        const nearSomeone = (x, r) => SpatialSyncDB.players.some(p => Math.abs(p.x - x) < r);
        Shop.restock();
        // Holes far away freeze over
        for (const h of [...World.fishingHoles]) if (!nearSomeone(h.x, 800)) World.fishingHoles.remove(h);
        const some = (col, f) => { for (const e of [...col]) if (Math.random() < 0.4) { f(e); col.remove(e); } };
        some(World.treeEggs, e => {
            const old = World.trees.near(e.x - 1, e.x + 1).find(t => !t.alive);
            if (old) { old.alive = true; old.felled = -99; } else World.trees.push({ x: e.x, groundCol: Math.round(e.x / World.TILE_SIZE), type: e.type || 0, alive: true });
        });
        some(World.rockEggs, e => {
            const old = World.rocks.near(e.x - 1, e.x + 1).find(r => !r.alive);
            if (old) old.alive = true; else World.rocks.push({ x: e.x, groundCol: Math.round(e.x / World.TILE_SIZE), alive: true });
        });
        some(World.polarBearEggs, e => NPCs.spawn('polar_bear', e.x, World.getSurfaceY(e.x)));
        some(World.fishEggs, e => Lake.hatch(e.x));
        // What lay on the ground for days is under the snow
        for (const g of [...World.groundItems]) if (g.day === undefined) g.day = this.dayCount; else if (this.dayCount - g.day > 3) World.groundItems.remove(g);
        NPCs.entities.filter(n => n.type === 'wolf' && !nearSomeone(n.x, 1500)).forEach(n => NPCs.entities.remove(n));
    },

    // The farthest of the players has the worst weather
    startStorm(long = 0) {
        const level = Moons.stage() * 0.7 + Math.max(0, ...SpatialSyncDB.players.map(p => Difficulty.getLevel(p.x)));
        this.stormActive = true;
        this.stormTimer = 15 + level * 5 + Math.random() * (25 + level * 5);
        if (long) this.stormTimer = long;
        this.stormIntensity = Math.min(1, Math.min(1, 0.4 + level * 0.1) + Math.random() * Math.max(0.1, 0.6 - level * 0.05));
        World.tell('A snowstorm is coming!', 3);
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
    renderSnow(ctx, view) {
        const n = this.stormActive ? this.SNOW : this.SNOW * 0.28 | 0, W = 1300, H = 800, base = view.height * 0.6 + view.camera.y;
        ctx.fillStyle = '#fff';
        const mod = (a, b) => ((a % b) + b) % b;
        for (let i = 0; i < n; i++) {
            // It stays where it is in the world when the view moves
            const p = this.snow[i], x = mod(p.x * W - view.camera.x, W), y = mod(p.y * H + view.camera.y, H);
            for (let X = x; X < view.width; X += W) for (let Y = y; Y < view.height; Y += H) {
                if (Y > base - World.groundY(view.camera.x + X - view.width / 2)) continue;
                ctx.globalAlpha = p.o * (this.stormActive ? 1 : 0.5);
                ctx.fillRect(X, Y, p.size, p.size);
            }
        }
        ctx.globalAlpha = 1;
    },

    renderOverlays(ctx, view) {
        const { width: w, height: h } = view, under = Player.under;
        const night = this.isDark ? 0.4 + 0.2 * (1 - Math.abs(this.sky - 0.5) * 2) : Math.max(0, 0.3 - Math.sin(this.timeOfDay * Math.PI) * 0.4);
        if (night > 0.05 && !under) {
            ctx.fillStyle = Moons.now() ? `rgba(${Moons.now().tint},${night * 0.45})` : `rgba(5,5,25,${night * 0.45})`;
            ctx.fillRect(0, 0, w, h);
        }
        // Fires glow through the dark
        if (night > 0.05 || under) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.4;
            const x0 = view.camera.x - w / 2 - 100, x1 = view.camera.x + w / 2 + 100;
            for (const [col, r, up] of [[World.campfires, 100, 15], [World.torches, 60, 20]]) for (const f of col.near(x0, x1)) if (f.lit && (under ? Math.abs(f.y - Player.y) < 75 : f.y > World.groundY(f.x) - 30)) { const s = Game.worldToScreen(f.x, f.y + up); if (s.y > -r && s.y < h + r) World.glow(ctx, s.x, s.y, r, f.isBlue ? '60,150,255' : '255,150,50'); }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
        }
        if (under) return;
        if (this.stormActive) { ctx.fillStyle = `rgba(200,210,220,${this.stormIntensity * (this.isDark ? 0.12 : 0.3)})`; ctx.fillRect(0, 0, w, h); }
        this.renderSnow(ctx, view);
    }
};
