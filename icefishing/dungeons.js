// dungeons.js — Mines, crypts and ice caves under the ground.
//
// A dungeon has floors. Each floor is a row of rooms with passages between, and
// ladders lead down. The way to the boss is on the lowest one. All of it comes
// from the seed of the world, so each player builds the same one. Monsters come
// when someone is there, and some days after a boss was beaten it fills again.
const Dungeons = {
    ROOM_W: 240,
    FLOOR_H: 130,
    HIGH: 150,        // The same where houses or dragons need room
    REFILL_DAYS: 3,
    dungeons: [],

    // small: the young dragon that comes where it is dangerous
    THEMES: {
        sand: { boss: 'pit_brute', wall: 'SANDSTONE', back: 'SAND_BG', names: ['Sunken Vault', 'Dry Well', 'Buried Market', 'Tomb of Dust', 'Scorched Halls'], monsters: ['mummy', 'sand_slime', 'zombie_bat'] },
        grove: { boss: 'pit_brute', wall: 'MOSS', back: 'MOSS_BG', names: ['Root Cellar', 'Green Hollow', 'Moss Halls', 'Badger\'s Deep', 'Rotten Burrow'], monsters: ['moss_slime', 'moss_slime', 'skeleton'] },
        mine: { boss: 'pit_brute', wall: 'GROUND', back: 'CAVE_BG', names: ['Old Mine', 'Deep Shaft', 'Lost Diggings', 'Coal Hollow', 'Miner\'s Grave'], monsters: ['zombie_bat', 'zombie_bat', 'skeleton'] },
        crypt: { boss: 'bone_lord', wall: 'BRICK', back: 'STONE_BG', names: ['Silent Crypt', 'Frozen Tombs', 'Hall of Bones', 'Buried Chapel', 'King\'s Rest'], monsters: ['skeleton', 'skeleton', 'zombie_bat'] },
        ice: { boss: 'frost_king', wall: 'BLUE_ICE', back: 'ICE_BG', names: ['Ice Caverns', 'Blue Depths', 'Glass Halls', 'Frost Maw', 'Winter\'s Heart'], monsters: ['frost_slime', 'frost_slime', 'zombie_bat', 'skeleton'] }
    },

    // The strongholds in the east, one behind the other. The boss of each keeps a moon.
    HOLDS: [
        { name: 'Snowdrake Keep', theme: 'ice', boss: 'snow_dragon' },
        { name: 'The Bone Citadel', theme: 'crypt', boss: 'bone_lord' },
        { name: 'The King\'s Glacier', theme: 'ice', boss: 'frost_king' },
        { name: 'The End of Winter', theme: 'ice', boss: 'ice_dragon' }
    ],
    // Its monsters, by where it lies. Below a certain depth the young dragons come along.
    monsters(d, level) {
        const c = d.worldX / World.TILE_SIZE, l = this.THEMES[d.theme].monsters.map(t => t === 'skeleton' && c > 3000 ? 'skeleton_frozen' : t);
        return level + World.plus * 4 >= 4 || d.hold !== undefined ? [...l, c < 850 ? 'sand_whelp' : c < 3000 ? 'snow_whelp' : 'ice_whelp'] : l;
    },
    boss(d, part) { return part.k ? this.THEMES[d.theme].boss : d.boss || this.THEMES[d.theme].boss; },

    init() {
        this.dungeons = [];
    },

    // The lowest ground above a stretch
    lowest(x0, x1) {
        let low = Infinity;
        for (let i = Math.floor(x0 / World.TILE_SIZE); i <= Math.ceil(x1 / World.TILE_SIZE); i++) {
            const c = World.columns[i];
            if (!c || i < 3 || i > World.WORLD_WIDTH - 4) return -Infinity;
            low = Math.min(low, c.surfaceY);
        }
        return low;
    },

    build(worldX) {
        const idx = this.dungeons.length, rng = World.random(World.seed * 31 + Math.round(worldX));
        const col = Math.round(worldX / World.TILE_SIZE), home = col === Climate.TOWN, fort = col === Climate.FORT + 42, holdAt = Climate.HOLDS.indexOf(col), hold = holdAt < 0 ? undefined : holdAt;
        const level = home ? 0 : Math.max(0, Math.min(9, 0.4 + Climate.danger(worldX) * 0.65)), zone = Climate.zoneOf(col), pick = { desert: ['sand'], summer: ['grove', 'mine'], autumn: ['grove', 'mine', 'crypt'], winter: ['mine', 'crypt', 'ice'], deep: ['ice', 'crypt', 'ice'] }[zone];
        const chance = rng(), themeName = home ? 'mine' : holdAt >= 0 ? this.HOLDS[holdAt].theme : pick[Math.floor(chance * pick.length)], theme = this.THEMES[themeName];
        const surfaceY = World.getSurfaceY(worldX);
        const d = { id: 'dun_' + idx, idx, worldX, surfaceY, home, level, theme: themeName, name: theme.names[Math.floor(rng() * theme.names.length)], floors: [], parts: [], rooms: [], shafts: [], decor: [] };
        if (home) d.name = 'Old Mine';
        if (fort) { d.name = 'The Sand Halls'; d.boss = 'sand_dragon'; }
        if (holdAt >= 0) { d.hold = hold; d.name = this.HOLDS[holdAt].name; d.boss = this.HOLDS[holdAt].boss; }
        // So many floors have high rooms: in the mine people will live there
        const plus = Math.min(2, World.plus), HOME = 4, high = home ? HOME : fort || holdAt >= 0 ? 9 : 0;
        const floorY = f => Math.round((surfaceY - 160 - f * this.FLOOR_H - Math.min(f, high) * (this.HIGH - this.FLOOR_H)) / Voxels.SIZE) * Voxels.SIZE; // at the edge of a voxel
        const free = (c, f, deep = false) => {
            const x = worldX + c * this.ROOM_W, y = floorY(f);
            return y > (deep || high > 4 ? -1215 : -650 - plus * 130) && this.lowest(x - 135, x + 135) > y + 150;
        };
        // The first part is open to all. Farther down a seal opens with a later
        // moon. Each part has a boss at its end.
        const plan = [[0, home ? HOME : holdAt >= 0 ? Math.min(5, 3 + holdAt) + plus : (fort ? 3 : level < 1 ? 2 : Math.min(5, 2 + Math.floor(rng() * 2 + level * .7))) + plus], ...(home ? [[2, 2], [3, 2], [4, 2]] : holdAt >= 0 ? [] : [[level < 3 ? 2 : 3, 2 + plus]])];
        let from = 0, f = 0;
        build: for (const [need, most] of plan) {
            const deep = need > 0, part = { k: d.parts.length, need, id: `${d.id}_p${d.parts.length}`, floors: 0 };
            for (let i = 0; i < most; i++, f++) {
                if (f && !free(from, f, deep)) break build;
                const dir = rng() < .5 ? -1 : 1, cells = [from], lived = home && !need;
                const run = (way, n) => { let c = from; while (n-- > 0 && Math.abs(c + way) < 12 && free(c + way, f, deep)) cells.push(c += way); return c; };
                let end, way = dir;
                // Where people will live the floors are as wide as the town, one below the other
                if (lived) { if (from) { way = -Math.sign(from); end = run(way, 4); } else { end = run(way, 2); run(-way, 2); } }
                else {
                    end = run(dir, 1 + Math.floor(rng() * (2 + level * .4)));
                    // Behind a seal there is only one way
                    const other = deep && !i ? end === from ? run(way = -dir, 2) : from : home && !f ? from : run(-dir, (rng() < .75 ? 1 : 0) + Math.floor(rng() * (1 + level * .4)));
                    if (end === from) end = other;
                }
                if (deep && end === from && !i) break build;
                if (!part.floors++) d.parts.push(part);
                cells.sort((a, b) => a - b);
                const floor = { f, y: floorY(f), from, end, lo: cells[0], hi: cells[cells.length - 1], part, seal: deep && !i, lived };
                d.floors.push(floor);
                // The next floor starts below the far end
                if (i < most - 1 && !free(end, f + 1, deep)) { const c = cells.filter(c => c !== from && free(c, f + 1, deep)); if (!c.length && !free(from, f + 1, deep)) { f++; from = end; break; } end = floor.end = c.length ? c[0] : from; }
                from = end;
            }
        }
        for (const p of d.parts) { const l = d.floors.filter(fl => fl.part === p); l[l.length - 1].last = true; p.y1 = l[0].y + (l[0].f ? 118 : 400); p.y0 = l[l.length - 1].y - 8; }

        // Rooms
        for (const fl of d.floors) for (let c = fl.lo; c <= fl.hi; c++) {
            const boss = fl.last && c === fl.end && (c !== fl.from || fl.lo === fl.hi) && fl.f > 0;
            const half = fl.lived ? 102 : boss ? high ? 116 : 110 : 84 + rng() * 22, tall = fl.f < high, x = worldX + c * this.ROOM_W;
            d.rooms.push({ id: `${d.id}_r${fl.f}_${c}`, f: fl.f, c, x, x0: x - half, x1: x + half, y: fl.y, h: fl.lived || boss && tall ? 118 : boss ? 98 : 74 + rng() * 22, part: fl.part, level: level + (fl.part.need ? fl.part.need + 1 : 0), kind: boss ? 'boss' : fl.f === 0 && c === 0 ? 'entry' : 'hall' });
        }
        // Ways down. The first comes in from above.
        d.shafts.push({ x: worldX, top: surfaceY, bottom: d.floors[0].y, ladder: true });
        d.floors.slice(1).forEach((fl, i) => {
            // Not below the ladder one came by, if it is the same room
            const up = d.floors[i], x = worldX + fl.from * this.ROOM_W + (up.from === fl.from ? (i % 2 ? -62 : 62) : 0);
            d.shafts.push({ x, top: up.y, bottom: fl.y, ladder: true });
            // Sometimes a second one, whose ladder is gone
            // Never behind the door of the next floor, where one would be shut in
            const way = Math.sign(fl.end - fl.from), both = d.rooms.filter(r => r.f === up.f && r.c !== fl.from && r.kind === 'hall' && !(way && (r.c - fl.end) * way >= 0) && d.rooms.some(o => o.f === fl.f && o.c === r.c && o.kind === 'hall'));
            if (both.length && !fl.seal && !fl.lived && rng() < .55) { const r = both[Math.floor(rng() * both.length)]; d.shafts.push({ x: r.x + 40, top: up.y, bottom: fl.y, ladder: false }); }
        });
        d.x0 = Math.min(...d.rooms.map(r => r.x0)) - 40; d.x1 = Math.max(...d.rooms.map(r => r.x1)) + 40; d.y0 = d.floors[d.floors.length - 1].y - 20;
        this.kinds(d, rng);
        this.dungeons.push(d);
        for (const s of d.shafts) if (s.ladder) World.elevators.push({ id: `${d.id}_l${Math.round(s.x)}_${Math.round(s.bottom)}`, x: s.x, y: s.bottom, h: s.top - s.bottom });
        for (const p of d.parts) { World.dungeonStates.push({ id: p.id, x: worldX, cleared: 0, round: 0, slain: {}, seen: false }); this.fill(d, p, 0); }
        return d;
    },

    room(d, f, c) { return d.rooms.find(r => r.f === f && r.c === c); },
    state(d, part = d.parts[0]) { return World.dungeonStates.byId(part.id); },
    // Whether one may go in: the strongholds open one after the other
    shut(d) { return d.hold !== undefined && Story.s.stage < d.hold + 1; },
    // People live there, so that no monster comes back
    lived(d, part) { return d.home && !part.k && Story.phase === 'mine'; },

    // What the rooms are for, and which passages are shut
    kinds(d, rng) {
        d.doors = [];
        for (const fl of d.floors) {
            const way = Math.sign(fl.end - fl.from);
            for (const r of d.rooms.filter(r => r.f === fl.f && r.kind === 'hall')) {
                const onWay = way && (r.c - fl.from) * way >= 0 && (fl.end - r.c) * way >= 0, start = r.c === fl.from, tip = r.c === fl.lo || r.c === fl.hi;
                if (!onWay && tip) r.kind = 'treasure';
                else if (start || r.c === fl.end) r.kind = rng() < .5 ? 'camp' : 'hall';
                else r.kind = rng() < .3 + d.level * .03 ? 'ambush' : rng() < .55 ? 'trap' : 'guard';
            }
            if (!way) continue;
            if (fl.seal) d.doors.push({ id: `${d.id}_s${fl.f}`, x: d.worldX + (fl.from + way * .5) * this.ROOM_W, y: fl.y, f: fl.f, side: way, end: fl.from + way, kind: 'beacon', need: fl.part.need, part: fl.part });
            if (fl.seal && Math.abs(fl.end - fl.from) < 2) continue;
            // The passage before the end of the floor. What opens it is on the
            // near side: on this floor or higher up, where one has been already.
            const boss = fl.last && d.rooms.some(r => r.f === fl.f && r.kind === 'boss');
            if (!boss && rng() > (d.home ? .5 : .6)) continue;
            const kind = boss ? 'key' : rng() < .5 ? 'lever' : 'key';
            const near = d.rooms.filter(r => r.part === fl.part && (r.f < fl.f || r.f === fl.f && (fl.end - r.c) * way > 0) && r.kind !== 'entry');
            const holder = near.length ? near[Math.floor((1 - rng() * rng()) * near.length * .999)] : this.room(d, fl.f, fl.from);
            const door = { id: `${d.id}_d${fl.f}`, x: d.worldX + (fl.end - way * .5) * this.ROOM_W, y: fl.y, f: fl.f, side: way, end: fl.end, kind, boss, part: fl.part };
            d.doors.push(door);
            (holder.holds ||= []).push({ what: kind, door: door.id });
        }
    },

    // ---- into the ground

    carve(d) {
        const S = Voxels.SIZE, back = Voxels[this.THEMES[d.theme].back], wall = Voxels[this.THEMES[d.theme].wall];
        const clear = (x0, x1, y0, y1, rough) => {
            const a = Voxels.worldToVoxel(x0, y1), b = Voxels.worldToVoxel(x1 - 1, y0 + 1);
            for (let vx = a.vx; vx <= b.vx; vx++) {
                // The floor is even, the roof is not
                const n = rough ? Math.round(Perlin.fbm(vx / 7, y0 / 40, 2, 2, .5) * 4 + 1) : 0;
                for (let vy = a.vy + n; vy <= b.vy; vy++) Voxels.put(vx, vy, back);
                if (wall !== Voxels.GROUND) for (const [vy, way] of [[a.vy + n - 1, -1], [b.vy + 1, 1]]) for (let i = 0; i < 3; i++) if (Voxels.isSolid(Voxels.get(vx, vy + way * i)) && !Voxels.isTop(Voxels.get(vx, vy + way * i))) Voxels.put(vx, vy + way * i, wall);
            }
            if (wall !== Voxels.GROUND) for (let vy = a.vy - 2; vy <= b.vy + 2; vy++) for (let i = 1; i <= 3; i++) for (const vx of [a.vx - i, b.vx + i]) { const t = Voxels.get(vx, vy); if (t === Voxels.GROUND || t === Voxels.SANDSTONE || t === Voxels.LAKEBED || t === Voxels.ORE || t === Voxels.CRYSTAL) Voxels.put(vx, vy, wall); }
        };
        const bend = x => S * Math.round(x / S);
        for (const r of d.rooms) clear(bend(r.x0), bend(r.x1), r.y, r.y + r.h, r.h < 118);
        for (const r of d.rooms) if (this.room(d, r.f, r.c + 1)) clear(r.x1 - 8, this.room(d, r.f, r.c + 1).x0 + 8, r.y, r.y + 60, false);
        for (const s of d.shafts) clear(s.x - 24, s.x + 24, s.bottom, s.top + (s === d.shafts[0] ? 8 : 4), false);
        // Room for the head of those who jump over a hole
        for (const s of d.shafts) if (!s.ladder) clear(bend(s.x - 48), bend(s.x + 48), s.top, s.top + 80, false);
        // Where the land rises beside the entrance, it would be in the way of one's head
        for (let vx = Voxels.worldToVoxel(d.worldX - 24, 0).vx; vx <= Voxels.worldToVoxel(d.worldX + 23, 0).vx; vx++) for (let y = d.surfaceY; y < d.surfaceY + 90; y += S) { const { vy } = Voxels.worldToVoxel(d.worldX, y); if (Voxels.isSolid(Voxels.get(vx, vy))) Voxels.put(vx, vy, back); }
        if (d.theme === 'mine') {
            // Wooden props hold the roof
            for (const r of d.rooms) for (const x of [r.x0 + 22, r.x1 - 26]) d.decor.push({ what: 'beam', x, y: r.y, h: r.h, w: 0 });
        }
    },

    // ---- what is in it

    // From the seed the first time, later from the day
    fill(d, part, round) {
        const rng = World.random(World.seed * 17 + d.idx * 1009 + part.k * 131 + round * 7919), id = (what, x, y) => `${d.id}_${round}_${what}_${Math.round(x)}_${Math.round(y)}`;
        const props = World.props, push = (kind, x, y, more = {}) => props.push({ id: id(kind + (more.n || ''), x, y), kind, x, y, dun: d.id, ...more });
        const pick = l => l[Math.floor(rng() * l.length)];
        for (const door of d.doors) if (door.part === part) push('door', door.x, door.y, { lock: door.kind, open: false, door: door.id, side: door.side, ...(door.need ? { need: door.need } : {}) });
        d.decor = d.decor.filter(o => o.what === 'beam' || o.part !== part);
        for (const r of d.rooms) {
            if (r.part !== part) continue;
            const w = r.x1 - r.x0, at = t => r.x0 + 26 + (w - 52) * t, taken = d.shafts.filter(s => s.top === r.y || s.bottom === r.y).map(s => s.x);
            const spot = () => { for (let i = 0; i < 12; i++) { const x = at(rng()); if (taken.every(t => Math.abs(t - x) > 40)) { taken.push(x); return x; } } return null; };
            const put = (kind, more) => { const x = spot(); if (x !== null) push(kind, x, r.y, more); return x; };
            const chest = rich => {
                const x = spot() ?? r.x + 8;
                World.chests.push({ id: id('chest', x, r.y), x, y: r.y, loot: true, dun: d.id, inventory: this.loot(rng, rich + (part.need ? .5 : 0)) });
                return x;
            };
            for (const h of r.holds || []) {
                if (h.what === 'lever') push('lever', spot() ?? r.x, r.y, { on: false, door: h.door });
                else { const x = chest(0), c = World.chests.near(x - 1, x + 1).find(c => c.dun === d.id && c.y === r.y); c.inventory[7] = Inventory.createItem('key'); }
            }
            const torch = { entry: true, camp: true, boss: true, treasure: false }[r.kind] ?? rng() < .4;
            if (torch) World.torches.push({ id: id('torch', r.x0 + 14, r.y), x: r.x0 + 14, y: r.y + 26, fuel: -1, lit: true, permanent: true, dun: d.id });
            if (r.kind === 'treasure') { chest(1 + r.level * .3); if (rng() < .5) put('barrel'); }
            if (r.kind === 'camp') { World.campfires.push({ id: id('fire', r.x, r.y), x: spot() ?? r.x, y: r.y, fuel: -1, lit: rng() < .35, permanent: true, dun: d.id }); put('barrel'); }
            if (r.kind === 'trap') {
                put('spikes', { phase: rng() * 3 });
                for (let i = 0; i < 2 + r.level / 3; i++) push('icicle', at(rng()), r.y + r.h - 6, { n: i, down: 0, floor: r.y });
            }
            if (r.kind === 'ambush') { r.gates = []; for (const [n, x] of [[0, r.x0 - 14], [1, r.x1 + 14]]) if (this.room(d, r.f, r.c + (n ? 1 : -1))) push('door', x, r.y, { n, lock: 'ambush', open: true, room: r.id }); }
            if (r.kind === 'guard' || r.kind === 'hall') for (let i = 0; i < 2; i++) if (rng() < .6) put('barrel', { n: i });
            for (let i = 0; i < 2; i++) if (rng() < .4) d.decor.push({ part, what: d.theme === 'ice' ? 'crystals' : 'bones', x: at(rng()), y: r.y, w: d.theme === 'ice' ? 44 : 40, h: d.theme === 'ice' ? 34 : 14 });
        }
    },

    loot(rng, rich) {
        const inv = new Array(40).fill(null), n = 2 + Math.floor(rng() * 2 + rich);
        const list = [['money', 20 + rng() * 40 * (1 + rich)], ['iron', 1 + rng() * 3], ['bandage', 1 + rng() * 2], ['firewood', 3 + rng() * 5], ['bait', 2 + rng() * 5], ['torch', 1], ['cooked_fish', 1 + rng() * 2], ['fuel', 1]];
        const good = [['gem', 1 + rng() * 2], ['sword', 1], ['coat', 1], ['shotgun', 1], ...(World.plus ? [['moon_blade', 1], ['king_coat', 1], ['dragon_scale', 1]] : [])];
        for (let i = 0; i < n; i++) {
            const [what, count] = rng() < rich * .25 ? good[Math.floor(rng() * rng() * good.length)] : list[Math.floor(rng() * list.length)];
            const item = inv[i] = Inventory.createItem(what, Math.floor(count));
            // Won once, the world has better things
            if (World.plus && (Actions.DAMAGE[what] || item.category === 'clothing' || what === 'shotgun')) { item.plus = World.plus * 3 + Math.floor(rng() * 3); item.name += ` +${item.plus}`; }
            if (item.stackable) item.count = Math.max(1, Math.min(item.maxStack, Math.round(item.count * Difficulty.of('inc'))));
        }
        return inv;
    },

    // ---- while playing, on the host

    // Which one a place is in
    at(x, y) {
        return this.dungeons.find(d => x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.surfaceY + 40);
    },
    roomAt(d, x, y) {
        return d.rooms.find(r => x > r.x0 - 4 && x < r.x1 + 4 && y >= r.y - 6 && y < r.y + r.h);
    },
    entranceNear(x) {
        return this.dungeons.find(d => Math.abs(d.worldX - x) < 44);
    },

    update(dt) {
        this.updateProps(dt);
        if (!Network.isHost) return;
        for (const d of this.dungeons) {
            const here = SpatialSyncDB.players.filter(p => p.under && !p.dead && p.x > d.x0 && p.x < d.x1 && p.y > d.y0 && p.y < d.surfaceY);
            if (here.length) { this.life(d, here); d._empty = 0; }
            else if (d._awake && (d._empty = (d._empty || 0) + dt) > 20) {
                // Nobody there: what is alive waits for the next visit
                d._awake = false;
                for (const n of NPCs.entities.filter(n => n.dun === d.id)) NPCs.entities.remove(n);
                for (const p of World.props.near(d.x0, d.x1)) if (p.dun === d.id && p.lock === 'ambush') p.open = true;
            }
        }
    },

    life(d, here) {
        const first = this.state(d), home = this.lived(d, d.parts[0]), wakes = !d._awake;
        d._awake = true;
        if (wakes && !first.seen) { first.seen = true; Quests.note('find', 'dungeon', 1); }
        for (const part of d.parts) {
            // Where people live someone is always there, so the rest fills while nobody looks
            if (this.lived(d, part) || !wakes && (!home || Game.tick % 60 || here.some(p => p.y < part.y1 + 60 && p.y > part.y0))) continue;
            const s = this.state(d, part), due = s.cleared && (Survival.dayCount >= s.cleared + this.REFILL_DAYS || (s.stage || 0) < Moons.stage());
            if (due) this.refill(d, part, s);
            if (wakes || due) for (const r of d.rooms) if (r.part === part && !s.slain[r.id]) this.people(d, r);
        }
        for (const p of World.props.near(d.x0, d.x1)) if (p.brief && Survival.time - p.down > 3) World.props.remove(p);
        for (const r of d.rooms) {
            if (r.kind !== 'ambush' || this.lived(d, r.part)) continue;
            const s = this.state(d, r.part);
            if (s.slain[r.id]) continue;
            const inside = here.filter(p => p.x > r.x0 + 24 && p.x < r.x1 - 24 && Math.abs(p.y - r.y) < 60);
            const doors = () => World.props.near(r.x0 - 40, r.x1 + 40).filter(p => p.room === r.id);
            if (!r._shut && inside.length) {
                r._shut = true;
                const l = this.monsters(d, r.level), pick = () => l[Math.floor(Math.random() * l.length)];
                for (const o of doors()) o.open = false;
                World.fx('slam', r.x, r.y);
                World.tell('It is a trap! Beat them all!', 2.5, r.x);
                for (let i = 0; i < 2 + Math.min(4, r.level / 2); i++) NPCs.spawn(pick(), r.x0 + 30 + (r.x1 - r.x0 - 60) * Math.random(), r.y + 2, { under: true, dun: d.id, room: r.id, level: r.level, aggro: true });
            } else if (r._shut) {
                const left = NPCs.entities.some(n => n.room === r.id), alive = inside.length || here.some(p => p.x > r.x0 && p.x < r.x1 && Math.abs(p.y - r.y) < 60);
                if (!left || !alive) {
                    r._shut = false;
                    for (const o of doors()) o.open = true;
                    if (!left) {
                        s.slain = { ...s.slain, [r.id]: 1 };
                        World.chests.push({ x: r.x, y: r.y, loot: true, dun: d.id, inventory: this.loot(Math.random, 1.2 + Moons.stage() * .2) });
                        World.fx('poof', r.x, r.y + 10);
                        World.tell('The doors open. A chest is left behind.', 2.5, r.x);
                    } else for (const n of NPCs.entities.filter(n => n.room === r.id)) NPCs.entities.remove(n);
                }
            }
        }
    },

    // Who lives in a room
    people(d, r) {
        const more = { under: true, dun: d.id, room: r.id, level: r.level }, kinds = this.monsters(d, r.level), any = () => kinds[Math.floor(Math.random() * kinds.length)];
        const n = { guard: 2 + Math.floor(r.level / 3), hall: 1, trap: 1, treasure: r.level > 1 ? 1 : 0 }[r.kind] || 0;
        for (let i = 0; i < n; i++) NPCs.spawn(any(), r.x0 + 30 + (r.x1 - r.x0 - 60) * Math.random(), r.y + 2, more);
        if (r.kind === 'boss') NPCs.spawn(this.boss(d, r.part), r.x + 40 * Math.sign(r.x - d.worldX || 1), r.y + 2, d.hold === undefined || r.part.k ? more : { ...more, tough: 1.2 + d.hold * 0.2, hold: d.hold });
    },

    // Called for each that dies
    slain(npc) {
        const d = this.dungeons.find(d => d.id === npc.dun), r = d?.rooms.find(r => r.id === npc.room), s = r && this.state(d, r.part);
        if (!s || NPCs.entities.some(n => n !== npc && n.room === npc.room && n.hp > 0)) return;
        if (r.kind !== 'ambush') s.slain = { ...s.slain, [npc.room]: 1 };
        if (!NPCs.KINDS[npc.type].boss) return;
        s.cleared = Survival.dayCount;
        s.stage = Moons.stage();
        const inv = this.loot(Math.random, 2.5 + Math.min(4, Moons.stage() * .3));
        // The mine of the town is too near to live of: one relic for each moon
        if (!d.home || r.part.k || s.relic !== Moons.stage() + 1) inv[8] = Inventory.createItem('relic');
        if (d.home) s.relic = Moons.stage() + 1;
        inv[9] = Inventory.createItem('gem', Math.min(10, Math.max(1, Difficulty.gain(1 + Math.floor(r.level / 2))))); inv[10] = Inventory.createItem('money', Math.min(1000, Difficulty.pay(120 + (r.level + Moons.extra()) * 80)));
        World.chests.push({ x: npc.x, y: r.y, loot: true, dun: d.id, inventory: inv });
        World.tell(r.part.need ? `The deep of ${d.name} is cleared!` : `${d.name} is cleared!`, 5);
        Quests.note('clear', 'dungeon', 1);
        if (!d.home && !s.freed) { s.freed = true; Story.freed(npc.x); }
        if (d.hold !== undefined) Story.held(d, r);
        if (r.part.need) Quests.note('clear', 'deep', 1);
    },

    // Takes out all that came with it
    empty(d, part) {
        for (const col of [World.props, World.torches, World.campfires, World.chests]) for (const e of col.near(d.x0 - 40, d.x1 + 40)) if (e.dun === d.id && e.y > part.y0 && e.y < part.y1) col.remove(e);
    },
    refill(d, part, s) {
        this.empty(d, part);
        s.round++; s.cleared = 0; s.slain = {};
        this.fill(d, part, s.round);
        World.tell(`Something stirs again in ${d.name}...`, 4, d.worldX);
    },

    // ---- things that move

    // How far the spikes are out, from 0 to 1. The same on each screen.
    spikesOut(p) {
        const t = (Survival.time + p.phase) % 3;
        return t < 1.5 ? 0 : t < 1.75 ? (t - 1.5) * .6 : t < 1.85 ? .15 + (t - 1.75) * 8.5 : t < 2.8 ? 1 : (3 - t) * 5;
    },

    updateProps(dt) {
        // Icicles fall when someone comes below. Each screen looks after its own.
        Seats.each(seat => {
            if (!Player.under || Player.isDead) return;
            for (const p of World.props.near(Player.x - 60, Player.x + 60)) {
                const dx = Math.abs(p.x - Player.x);
                if (p.kind === 'icicle') {
                    if (!p.down && dx < 24 && Player.y < p.y && Player.y > p.floor - 20) p.down = Survival.time;
                } else if (p.kind === 'spikes' && dx < 26 && Math.abs(Player.y - p.y) < 10 && this.spikesOut(p) > .7) Player.hurt(14 * NPCs.power(), 'Impaled by a trap', p.x, .9);
            }
        });
        for (const seat of Seats.list) for (const p of World.props.near(seat.player.x - 900, seat.player.x + 900)) {
            if (p.kind !== 'icicle' || !p.down) continue;
            // It shakes first, then it falls
            if (p._t === undefined || p._down !== p.down) { p._t = 0; p._down = p.down; p._y = p.y; p._v = 0; }
            if (p._tick === Game.tick) continue;
            p._tick = Game.tick;
            p._t += dt;
            if (p._t < .45 || p._y === null) { if (p._y === null && p._t > 25 && Network.isHost) p.down = 0; continue; }
            p._v += 900 * dt; p._y -= p._v * dt;
            Seats.each(() => { if (Math.abs(Player.x - p.x) < 16 && p._y - 34 < Player.y + 44 && p._y > Player.y) { Player.hurt(16 * NPCs.power(), 'Hit by an icicle', p.x, .5); p._y = -1e9; } });
            if (p._y - 34 <= p.floor) { p._y = null; Effects.burst(p.x, p.floor + 6, '#bfe6ff', 12, 130); Sound.play('ice', p.x); }
        }
    },

    pull(lever) {
        lever.on = true;
        Sound.play('lever', lever.x);
        const d = this.dungeons.find(d => d.id === lever.dun);
        for (const p of World.props.near(d.x0, d.x1)) if (p.door === lever.door && p.kind === 'door') { p.open = true; World.fx('slam', p.x, p.y); }
        Game.showMessage('Something heavy moves. A way is open.', 2.5);
    },

    // Where something behind a seal can be reached now, and has not been
    deep() { return this.dungeons.filter(d => d.parts.some(p => p.need && p.need <= Story.s.stage && !this.state(d, p).cleared)); },
    // The rock around what is sealed can not be dug either
    sealed(x, y) { const at = this.at(x, y); return at && this.shut(at) || this.dungeons.some(d => Math.abs(d.worldX - x) < 4000 && d.floors.some(fl => fl.seal && fl.part.need > Story.s.stage && y < fl.y + 105)); },

    // Who came around some other way is not shut in
    behind(door) { return !!door.side && (Player.x - door.x) * door.side > 0; },
    unlock(door) {
        if (this.behind(door)) { door.open = true; World.fx('slam', door.x, door.y); Game.showMessage('It opens from this side.', 1.5); return; }
        if (door.lock === 'lever') { Game.showMessage('It has no lock. There must be a lever somewhere.', 2.5); return; }
        if (door.lock === 'beacon') {
            if (Story.s.stage < door.need) { Game.showMessage(`A seal of moonlight. It breaks under moon ${door.need + 1}, when the keeper of stronghold ${door.need - 1} is dead.`, 3); Sound.play('no'); return; }
            door.open = true; World.fx('slam', door.x, door.y); Game.showMessage('The seal is broken.', 2); return;
        }
        if (door.lock === 'ambush') { Game.showMessage('It will not move while they live!', 2); return; }
        if (!Inventory.hasItem('key')) { Game.showMessage('Locked. Look for a key in the chests.', 2.5); return; }
        Inventory.removeItem('key', 1);
        door.open = true;
        Sound.play('door', door.x);
        Game.showMessage('The key turns. The door is open.', 2);
    },

    smash(barrel) {
        World.props.remove(barrel);
        World.fx('wood', barrel.x, barrel.y + 14);
        const r = Math.random(), what = r < .3 ? ['money', 3 + Math.floor(Math.random() * 12)] : r < .5 ? ['firewood', 2] : r < .62 ? ['bait', 2] : r < .72 ? ['bandage', 1] : r < .8 ? ['iron', 1] : null;
        if (what) World.addGroundItem(barrel.x, Inventory.createItem(...what), barrel.y);
    },

    // ---- drawing

    renderEntrance(ctx, d, sx, sy) {
        if (d.hold !== undefined) {
            Assets.draw(ctx, 'hold_entrance', sx - 120, sy - 156, 240, 160);
            if (this.shut(d)) World.glow(ctx, sx, sy - 30, 60 + Math.sin(Survival.time * 2) * 6, '120,200,255');
            return;
        }
        Assets.draw(ctx, { mine: 'mine_entrance', sand: 'sand_entrance', grove: 'grove_entrance' }[d.theme] || 'crypt_entrance', sx - 60, sy - 90, 120, 92);
    },

    render(ctx, view) {
        const x0 = view.camera.x - view.width / 2 - 80, x1 = view.camera.x + view.width / 2 + 80;
        for (const d of this.dungeons) {
            if (d.x1 < x0 || d.x0 > x1) continue;
            for (const o of d.decor) {
                if (o.what === 'bones' && this.lived(d, o.part)) continue;
                if (o.x < x0 || o.x > x1) continue;
                const s = Game.worldToScreen(o.x, o.y);
                if (o.what === 'beam') {
                    ctx.fillStyle = '#5c3a20'; ctx.fillRect(s.x, s.y - o.h + 4, 7, o.h - 4);
                    ctx.fillStyle = '#7d5230'; ctx.fillRect(s.x, s.y - o.h + 4, 2, o.h - 4); ctx.fillRect(s.x - 12, s.y - o.h + 4, 31, 6);
                } else Assets.draw(ctx, o.what, s.x - o.w / 2, s.y - o.h + 1, o.w, o.h);
            }
        }
    },

    renderProp(ctx, p, sx, sy) {
        if (p.kind === 'door') {
            // Slides up into the roof
            p._up = p._up === undefined ? (p.open ? 1 : 0) : p._up + Math.sign((p.open ? 1 : 0) - p._up) * Math.min(Math.abs((p.open ? 1 : 0) - p._up), (p.open ? .04 : .12));
            if (p._up >= 1) return;
            ctx.save(); ctx.beginPath(); ctx.rect(sx - 12, sy - 60, 24, 61); ctx.clip();
            Assets.draw(ctx, p.lock === 'key' ? 'iron_door' : 'portcullis', sx - 9, sy - 60 - p._up * 58, 18, 60);
            ctx.restore();
            if (p.lock === 'beacon') World.glow(ctx, sx, sy - 30, 46 + Math.sin(Survival.time * 2) * 5, '150,200,255');
        } else if (p.kind === 'lever') Assets.draw(ctx, p.on ? 'lever_on' : 'lever_off', sx - 11, sy - 26, 22, 26);
        else if (p.kind === 'barrel') Assets.draw(ctx, 'barrel', sx - 14, sy - 31, 28, 32);
        else if (p.kind === 'spikes') {
            const o = this.spikesOut(p);
            ctx.fillStyle = '#23202a'; ctx.fillRect(sx - 25, sy - 2, 50, 4);
            if (o > .02) { ctx.save(); ctx.beginPath(); ctx.rect(sx - 26, sy - 24, 52, 24); ctx.clip(); Assets.draw(ctx, 'trap_spikes', sx - 24, sy - 20 * o, 48, 20); ctx.restore(); }
        } else if (p.kind === 'icicle') {
            if (p.down && p._y === null) return;
            const y = p.down && p._y !== undefined ? sy + (p.y - p._y) : sy, shake = p.down && p._t < .45 ? Math.sin(Survival.time * 70) * 1.5 : 0;
            if (y < sy + 500) Assets.draw(ctx, 'icicle', sx - 8 + shake, y, 16, 34);
        }
    }
};
