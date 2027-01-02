// story.js — What becomes of the town, with each fire on the Beacon.
//
//   town   helpers guard it, then they only keep the fires, and it grows uneasy
//   exile  the morning after the second fire they throw the players out
//   ruin   the third fire: the sun does not come back, and the town is gone
//   mine   the players have found those who are left, in the mine below it
//
// All of it is one thing that everyone has, World.story[0]. The Beacon is
// always where one wakes up after one has died.
const Story = {
    get s() { return World.story?.[0]; },
    get phase() { return this.s?.phase || 'town'; },
    // The sun is gone
    get endless() { return this.phase === 'ruin' || this.phase === 'mine'; },

    generate() {
        World.story.push({ id: 'story', phase: 'town', side: 1, campX: 0, mineX: 0, mineY: 0, beaten: 0, champ: 0, help: false, breach: 0, food: 0, ...Difficulty.clean(Menu.set.world) });
    },

    // ---- where one belongs

    home() {
        const s = this.s, o = World.originX();
        if (this.phase === 'mine') return { x: s.mineX, y: s.mineY, under: true, name: 'THE MINE' };
        if (this.phase !== 'town') return { x: s.campX, y: World.getSurfaceY(s.campX), under: false, name: 'CAMP' };
        return { x: o + 40, y: World.getSurfaceY(o + 40), under: false, name: 'TOWN' };
    },
    // Puts whoever plays there
    place(i = 0) {
        const h = this.home();
        Player.x = h.x + i * 24; Player.vx = Player.vy = 0; Player.knock = 0;
        Player.under = h.under; Player.climbing = false; Player.grounded = true;
        Player.y = h.under ? h.y : World.getSurfaceY(Player.x);
        if (Player.state !== 'dying') Player.state = 'idle';
        const c = Seats.cur.camera;
        c.x = Player.x; c.y = Player.y;
    },

    // In exile the town is closed, and with it the land behind it
    line() { const s = this.s; return World.originX() + s.side * ((World.TOWN - 1) * World.TILE_SIZE + 50); },
    // How far beyond the gate something is, where it may not be
    beyond(x) { return this.phase === 'exile' ? Math.max(0, (this.line() - x) * this.s.side) : 0; },

    update() {
        if (this.phase === 'exile') {
            Seats.each(s => {
                if (Player.isDead) return;
                const far = this.beyond(Player.x), v = Player.ride;
                if (!far) return;
                if (far < 150) { if (v) { if (Vehicles.drives(v)) { v.x = this.line(); v.vx = 0; } } else { Player.x = this.line(); Player.vx = 0; } return; }
                Game.closeMenus(); Fishing.stopFishing(); Player.cancelAction(); Vehicles.leave();
                this.place(s.i);
            });
            if (Network.isHost) this.bring();
        }
        if (Network.isHost && this.phase === 'ruin') {
            const d = Dungeons.dungeons.find(d => d.home), low = d.parts[0].y0;
            if (SpatialSyncDB.players.some(p => p.under && !p.dead && p.x > d.x0 && p.x < d.x1 && p.y > low && p.y < d.surfaceY - 60)) this.settle(d);
        }
    },

    // ---- on the host: thrown out

    // Some 60 m outside of the gate, where the ground is firm and most even
    spot(side) {
        const mid = Math.floor(World.WORLD_WIDTH / 2), want = World.TOWN + 60;
        let best = want, least = Infinity;
        for (let i = World.TOWN + 35; i < World.TOWN + 130; i++) {
            const c = mid + side * i, y = World.columns[c].surfaceY;
            if (Dungeons.dungeons.some(d => Math.abs(d.worldX / World.TILE_SIZE - c) < 9)) continue;
            let bad = Math.abs(i - want) * 0.7;
            for (let j = -4; j <= 5; j++) { const o = World.columns[c + j]; bad += Math.abs(o.surfaceY - y) * 0.3 + (o.type === 'ground' ? 0 : j < -2 || j > 4 ? 15 : 200); }
            if (bad < least) { least = bad; best = i; }
        }
        return (mid + side * best) * World.TILE_SIZE;
    },
    exile() {
        const s = this.s, side = Math.random() < 0.5 ? 1 : -1, x = this.spot(side), y = x => World.getSurfaceY(x);
        s.side = side; s.campX = x; s.help = false;
        for (const t of World.trees.near(x - 170, x + 170)) if (t.alive) { t.alive = false; t.felled = -99; }
        World.campfires.push({ id: 'fire_camp', x: x + 40, y: y(x + 40), fuel: -1, lit: true, permanent: true });
        World.tents.push({ id: 'tent_camp', x: x - 60, y: y(x - 60), durability: -1, permanent: true });
        this.beacon(x + 130, y(x + 130), false);
        for (const g of World.gates) { g.durability = g.maxDurability; g.open = false; g.shut = true; }
        for (const n of NPCs.entities.filter(n => n.raid || !n.under && Math.abs(n.x - x) < 900)) NPCs.entities.remove(n);
        s.phase = 'exile';
        let i = 0;
        for (const t of World.tombstones) if (this.beyond(t.x)) { t.x = x - 130 - 50 * i++; t.y = y(t.x); }
        this.bring();
        World.tell('"Each fire brings a worse moon. OUT!" The town has thrown you out, with what you carry. The Beacon stands at your camp now.', 12);
    },
    // Their vehicles, they want those as little
    bring() {
        for (const v of World.vehicles) {
            if (v.riders.length || !this.beyond(v.x)) continue;
            const n = World.vehicles.filter(o => o !== v && Math.abs(o.x - this.s.campX) < 700).length;
            v.x = this.s.campX + this.s.side * (230 + 90 * n); v.y = World.getSurfaceY(v.x); v.vx = 0;
        }
    },
    beacon(x, y, under) {
        const b = Town.get('beacon');
        b.x = x; b.y = y; b.under = under;
    },

    // ---- the sun does not come back

    ruin() {
        const o = World.originX(), a = o - (World.TOWN + 4) * World.TILE_SIZE, b = o + (World.TOWN + 4) * World.TILE_SIZE, up = e => e.y > World.groundY(e.x) - 40;
        if (this.phase === 'town') this.exile();
        for (const col of ['structures', 'chests', 'campfires', 'tents', 'torches', 'gates', 'tombstones']) for (const e of World[col].near(a, b)) if (!e.dun && (up(e) || col === 'torches' && e.y > World.groundY(e.x))) World[col].remove(e);
        for (const h of World.buildings.near(a, b)) {
            if (h.kind === 'beacon' || h.under) continue;
            if (h.state === 'done') h.state = 'ruin'; else World.buildings.remove(h);
        }
        this.s.phase = 'ruin';
    },

    // ---- a new home

    // What stands in the large cave. The first ones are there already.
    settle(d) {
        const s = this.s, f = d.floors[1], part = d.parts[0], all = [];
        Dungeons.empty(d, part);
        for (const n of NPCs.entities.filter(n => n.dun === d.id && n.y > part.y0)) NPCs.entities.remove(n);
        for (let c = f.lo; c <= f.hi; c++) all.push(d.worldX + c * Dungeons.ROOM_W - 60, d.worldX + c * Dungeons.ROOM_W + 60);
        const mid = d.worldX + (f.lo + f.hi) / 2 * Dungeons.ROOM_W;
        all.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
        const [fire, beacon, ...rest] = all;
        World.campfires.push({ id: 'fire_mine', x: fire + 22, y: f.y, fuel: -1, lit: true, permanent: true });
        World.tents.push({ id: 'tent_mine', x: fire - 24, y: f.y, durability: -1, permanent: true });
        for (const r of d.rooms) if (r.part === part) World.torches.push({ id: 'torch_m' + r.id, x: r.x0 + 12, y: r.y + 30, fuel: -1, lit: true, permanent: true });
        Object.entries(Town.KINDS).filter(([, k]) => k.under).forEach(([kind, k], i) => World.buildings.push({ id: 'b_' + kind, kind, x: rest[i], y: f.y, under: true, state: k.built ? 'done' : 'plot', ready: 0, cash: 0 }));
        this.beacon(beacon, f.y, true);
        s.mineX = fire; s.mineY = f.y;
        s.food = 2;
        s.phase = 'mine';
        Quests.tend();
        World.tell('"You... you came back." Those who are left hide here. The mine is your home now. Nothing from above comes down.', 12);
    }
};
