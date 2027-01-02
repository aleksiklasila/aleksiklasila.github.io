// npcs.js - Zombies, polar bears, wolves and what lives below.
//
// The host moves them. When one of them strikes it counts up npc.strike, and
// each screen looks whether that hits someone who plays there.
const NPCs = {
    entities: null,
    spawnWait: 0,

    // w h: size, at: how near it has to be, dmg, cool: seconds between blows
    KINDS: {
        zombie: { name: 'Zombie', w: 24, h: 50, hp: 80, speed: 42, at: 34, dmg: 9, cool: 1.1, pic: [40, 56], cause: 'Eaten by a zombie', blood: '#5a8a4a' },
        // Other zombies, who come with the moons. plate: so much of a blow from the front goes through
        ironclad: { name: 'Ironclad', w: 26, h: 52, hp: 90, speed: 36, at: 34, dmg: 13, cool: 1.3, pic: [42, 59], cause: 'Beaten down by an ironclad', blood: '#8a8078', plate: 0.35, dead: true },
        frozen_zombie: { name: 'Frozen Zombie', w: 24, h: 50, hp: 74, speed: 34, at: 36, dmg: 8, cool: 1.2, pic: [40, 56], cold: 9, cause: 'Frozen by the dead', blood: '#a8e0ff', dead: true },
        polar_bear: { name: 'Polar Bear', w: 64, h: 54, hp: 130, speed: 112, at: 46, dmg: 20, cool: 1.3, pic: [80, 60], cause: 'Mauled by a polar bear' },
        wolf: { name: 'Wolf', w: 50, h: 34, hp: 42, speed: 185, at: 40, dmg: 9, cool: 1, pic: [66, 37], cause: 'Torn apart by wolves' },
        zombie_bat: { name: 'Zombie Bat', w: 30, h: 24, hp: 28, speed: 96, at: 26, dmg: 6, cool: 0.9, pic: [42, 34], fly: true, cause: 'Drained by a zombie bat', blood: '#8050a0' },
        skeleton: { name: 'Skeleton', w: 22, h: 48, hp: 52, speed: 68, at: 36, dmg: 11, cool: 1.2, pic: [40, 56], jump: 330, cause: 'Slain by a skeleton', blood: '#e0dcc8' },
        frost_slime: { name: 'Frost Slime', w: 32, h: 26, hp: 38, speed: 120, at: 26, dmg: 8, cool: 1, pic: [40, 32], hop: 270, cold: 8, cause: 'Frozen by a slime', blood: '#80d0f0' },
        cave_spider: { name: 'Cave Spider', w: 36, h: 24, hp: 34, speed: 128, at: 30, dmg: 8, cool: 0.9, pic: [48, 31], jump: 380, cause: 'Bitten by a cave spider', blood: '#a0b050' },
        // The rare ones
        lost_miner: { name: 'Lost Miner', w: 24, h: 50, hp: 66, speed: 54, at: 30, dmg: 7, cool: 1.4, pic: [42, 60], fly: true, cold: 14, cause: 'Taken by the lost miner', blood: '#b0e8f8' },
        ore_golem: { name: 'Ore Golem', w: 52, h: 70, hp: 210, speed: 30, at: 54, dmg: 24, cool: 2, pic: [72, 78], cause: 'Crushed by an ore golem', blood: '#b08a6a' },
        mimic: { name: 'Mimic', w: 36, h: 30, hp: 120, speed: 105, at: 36, dmg: 19, cool: 0.9, pic: [50, 47], jump: 350, cause: 'Eaten by a chest', blood: '#c04060' },
        frost_king: { name: 'Frost King', w: 48, h: 86, hp: 420, speed: 62, at: 62, dmg: 20, cool: 1.7, pic: [80, 112], jump: 420, cold: 10, cause: 'Crushed by the Frost King', blood: '#a0e0ff', boss: true, shine: [0.4, 0.75, 1], glow: '90,190,255' },
        bone_lord: { name: 'Bone Lord', w: 44, h: 84, hp: 380, speed: 58, at: 58, dmg: 17, cool: 1.5, pic: [80, 112], jump: 420, cause: 'Slain by the Bone Lord', blood: '#e8e0c0', boss: true, shine: [1, 0.85, 0.5], glow: '240,210,130' },
        pit_brute: { name: 'Pit Brute', w: 50, h: 82, hp: 500, speed: 52, at: 60, dmg: 22, cool: 1.8, pic: [88, 112], jump: 420, cause: 'Trampled by the Pit Brute', blood: '#d08050', boss: true, shine: [1, 0.5, 0.3], glow: '255,110,60' }
    },

    init() {
        this.entities = SpatialSyncDB.createCollection('npcs', []);
        this.spawnWait = 5;
    },

    spawn(type, x, y, more = {}) {
        const k = this.KINDS[type], level = (more.level ?? (Difficulty.getLevel(x) || 0)) + Moons.extra();
        const hp = Math.round((more.big || k.boss ? Difficulty.of('boss') : Difficulty.of('foe')) * (more.tough || 1) * k.hp * (1 + level * 0.14) * (type === 'zombie' ? 1 + Math.min(1, (Survival.dayCount - 1) * 0.04) : 1));
        return this.entities.push({ type, x, y, vx: 0, vy: 0, w: k.w, h: k.h, hp, maxHp: hp, facing: Math.random() < 0.5 ? 1 : -1, strike: 0, wind: 0, push: 0, aggro: false, ...more, level });
    },

    // How hard it strikes, as it was chosen
    power(boss) { return boss ? 0.5 + 0.5 * Difficulty.of('boss') : Difficulty.of('foe'); },

    isActive(n) { return n.hp > 0; },

    update(dt) {
        // Blows on those who play here
        for (const n of this.entities) {
            if (n._strike === undefined) n._strike = n.strike;
            if (n._strike !== n.strike) { n._strike = n.strike; this.land(n); }
        }
        if (!Network.isHost) return;
        const all = SpatialSyncDB.players.filter(p => !p.dead && !p.away);
        this.come(dt, all);
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const n = this.entities[i];
            if (!n) continue;
            if (n.hp <= 0) { this.die(n); this.entities.remove(n); continue; }
            let near = null, dist = 1e9;
            for (const p of all) {
                if (!!p.under !== !!n.under) continue;
                const d = Math.abs(p.x - n.x) + (n.under ? Math.abs(p.y - n.y) : 0);
                if (d < dist) { dist = d; near = p; }
            }
            if (dist > 1800 && !n.raid) {
                if (n.type === 'zombie' || n.type === 'wolf' || n.moon && !n.big) { n._lost = (n._lost || 0) + dt; if (n._lost > 20) this.entities.remove(n); }
                continue;
            }
            n._lost = 0;
            this.think(n, this.KINDS[n.type], near, dist, dt);
        }
    },

    // Zombies at night, wolves in the wild
    come(dt, all) {
        this.spawnWait -= dt;
        const moon = Moons.now(), stage = Moons.stage();
        const above = all.filter(p => !p.under);
        if (this.spawnWait > 0 || !above.length) return;
        this.spawnWait = (1.2 + Math.random() * 1.5) / (1 + Math.min(1, stage * 0.1));
        const p = above[Math.floor(Math.random() * above.length)], side = Math.random() < 0.5 ? 1 : -1, count = t => { let c = 0; for (const n of this.entities) if (n.type === t && !n.under) c++; return c; };
        let x = Math.max(200, Math.min((World.WORLD_WIDTH - 5) * World.TILE_SIZE, p.x + side * (780 + Math.random() * 260)));
        // Not out of the ground within the gates
        const gate = (World.TOWN + 4) * World.TILE_SIZE, mid = World.originX();
        if (Story.phase === 'town' && Math.abs(x - mid) < gate) x = mid + (Math.abs(p.x - mid) > 300 ? Math.sign(p.x - mid) : side) * (gate + Math.random() * 300);
        const lull = Story.endless && !Survival.isNight, many = 0.5 + 0.5 * Difficulty.of('foe');
        const walkers = () => { let c = 0; for (const n of this.entities) if ((n.type === 'zombie' || n.moon) && !n.under && !n.raid) c++; return c; };
        if (Survival.isDark && !World.isOpenWater(x) && walkers() < (moon ? 1.2 * Math.min(26 + Math.min(16, stage * 2), 2 + Survival.dayCount * 2) : lull ? 2 : Math.min(12, 2 + Survival.dayCount)) * many) {
            // What lives below only comes up under its own moon
            const l = moon ? moon.comes : ['zombie'], type = l[Math.floor(Math.random() * l.length)];
            this.spawn(type, x, World.getSurfaceY(x) + (this.KINDS[type].fly ? 90 : 0), { moon: type !== 'zombie' || !!moon, immuneToBlue: Math.random() < Math.min(0.5, 0.1 + 0.01 * Survival.dayCount), aggro: type !== 'zombie', lull });
        }
        // Soon the big one comes, near someone who is up here. Without it dead the Beacon does not burn.
        if (moon && !World.isOpenWater(x) && Story.s.champ !== Moons.evening() && (Survival.timeOfDay > 0.84 || Survival.timeOfDay < 0.14)) {
            Story.s.champ = Moons.evening();
            const c = moon.champion;
            this.spawn(c, x, World.getSurfaceY(x) + (this.KINDS[c].fly ? 90 : 0), { moon: true, big: true, tough: moon.tough, name: `Beast of the ${moon.name}`, immuneToBlue: true, aggro: true, raid: Story.phase === 'town' && Math.abs(p.x - mid) < gate + 900 });
            World.fx('howl', x, 0);
            World.tell(`The beast of the ${moon.name} is here! Kill it before dawn.`, 5);
        }
        if (Difficulty.getDistance(x) > 90 && count('wolf') < 4 * many && Math.random() < (Survival.isDark ? 0.12 : 0.025) && !World.isOpenWater(x)) {
            for (let i = 0; i < 2 + Math.random() * 2; i++) this.spawn('wolf', x + i * 40 * side, World.getSurfaceY(x), {});
            World.fx('howl', x, 0);
        }
    },

    // What it wants
    think(n, k, p, dist, dt) {
        n._cool = (n._cool ?? 0.4) - dt;
        n._turn = (n._turn || 0) - dt;
        if (n.push) { n._kick = n.push; n.push = 0; }
        if (Math.abs(n._kick || 0) > 12) { n._kick *= Math.exp(-dt * 8); } else n._kick = 0;
        const moon = Moons.now(), blood = !!moon, rage = n.moon && Moons.has('rage'), speed = (n.chill > Survival.time ? 0.45 : 1) * k.speed * (rage && n.type !== 'zombie' ? 1.2 : 1) * (n.type === 'zombie' ? (1 + Math.min(1.5, (Survival.dayCount - 1) * 0.1)) * (rage ? 1.5 : 1) : 1 + Math.min(0.5, n.level * 0.05));
        let go = 0, target = null;
        if (n.moon && !n.lull && !Survival.isNight && !n.under) { World.fx('poof', n.x, n.y + 10); this.entities.remove(n); return; }
        if (this.odd(n, k, p, dist, dt)) return;
        // A blow takes a moment, so that one can step back
        if (n.wind > 0) {
            n.wind -= dt;
            if (n.wind <= 0) { n.wind = 0; n.strike++; n._cool = k.cool * (rage ? 0.8 : 1); }
            this.move(n, k, 0, dt);
            return;
        }
        if (n.type === 'zombie') {
            if (!Survival.isNight && !n.lull && !n.under) { World.fx('poof', n.x, n.y + 10); this.entities.remove(n); return; }
            const dark = this.fear(n, blood, p, dist);
            if (dark) go = dark; else if (dist < (n.raid ? 320 : 900)) target = p;
        } else if (n.moon) {
            const dark = n.big ? 0 : this.fear(n, blood, p, dist);
            if (dark) go = dark; else if (dist < (n.big ? 900 : n.raid ? 320 : 1500)) target = p;
        } else if (n.type === 'polar_bear') {
            const fish = !n.aggro && World.groundItems.near(n.x - 600, n.x + 600).filter(g => /fish/.test(g.item.id) && Math.abs(g.y - World.getSurfaceY(g.x)) < 30).sort((a, b) => Math.abs(a.x - n.x) - Math.abs(b.x - n.x))[0];
            if (fish) {
                go = Math.sign(fish.x - n.x);
                if (Math.abs(fish.x - n.x) < 30) { World.groundItems.remove(fish); n.hp = Math.min(n.maxHp, n.hp + 20); n._rest = 6; go = 0; }
            } else if (n._rest > 0 && !n.aggro) n._rest -= dt;
            else if (n.aggro || dist < 330) target = p;
            if (n.aggro && dist > 1300 && !n.big) n.aggro = false;
        } else if (n.under) {
            // Down there they see one from the same room, or when hurt
            if (p && (n.aggro || dist < 420 && Math.abs(p.y - n.y) < 90 || n._seen > 0)) { target = p; if (dist < 420) n._seen = 4; }
            n._seen = (n._seen || 0) - dt;
        } else if (dist < 620 || n.aggro) target = p;

        // Who came for the town goes on to its hall
        if (n.raid && !target && !go) {
            const hall = Town.get('town_hall');
            go = Math.sign(hall.x - n.x) || 1;
            if (Math.abs(hall.x - n.x) < 45) { Town.breached(n); return; }
        }

        if (target) {
            const dx = target.x - n.x, dy = target.y - n.y;
            if (k.boss && this.boss(n, k, target, dist, dt)) return;
            // Hurt, the beast calls two of those that came with it
            if (n.big && !k.boss) this.call(n, n.type === 'polar_bear' ? 'wolf' : n.type, `The ${n.name} calls for help!`);
            const high = Math.abs(dy + (k.fly ? 14 : 0)) < (k.fly ? 36 : 54);
            if (Math.abs(dx) < k.at + (n.big ? 14 : 0) && high) {
                if (n._cool <= 0) { n.wind = k.boss || n.type === 'ore_golem' ? 0.55 : n.type === 'zombie_bat' ? 0.16 : 0.3; n.facing = Math.sign(dx) || 1; }
                if (Math.abs(dx) > k.w / 2) n.facing = Math.sign(dx);
            } else go = Math.sign(dx);
            if (k.fly) { this.fly(n, k, target, speed, dt); return; }
        } else if (!go) {
            n._wander = (n._wander || 0) - dt;
            if (n._wander <= 0) { n._go = Math.random() < 0.35 ? 0 : Math.random() < 0.5 ? -0.4 : 0.4; n._wander = 2 + Math.random() * 4; }
            go = n._go || 0;
            if (k.fly) { this.fly(n, k, null, speed * 0.5, dt); return; }
        }
        if (go && k.fly) { n._go = go * 0.6; this.fly(n, k, null, speed, dt); return; }
        // It does not turn around at once
        // (by the way it walked itself: who is thrown back comes on again)
        if (go && n._way && Math.sign(go) !== n._way && n._turn > 0) go = n._way * Math.abs(go);
        else if (go && Math.sign(go) !== n._way) n._turn = n.type === 'wolf' ? 0.25 : 0.5;
        n._way = Math.sign(go);
        this.move(n, k, go * speed, dt, target);
    },

    // What the strange ones below do before all else. True: nothing more this time.
    odd(n, k, p, dist, dt) {
        const near = p && dist < 420 && Math.abs(p.y - n.y) < 90;
        if (n.mood === 'hang') {
            // On the roof, until someone is below it
            if (!n.aggro && !(near && Math.abs(p.x - n.x) < 46 && p.y < n.y)) return true;
            this.mood(n, '', 0); n.aggro = true; n._cool = 0.5;
            World.fx('growl', n.x, n.y);
        } else if (n.mood === 'rest') {
            if (!n.aggro && !(near && Math.abs(p.x - n.x) < 84)) { this.move(n, k, 0, dt); return true; }
            this.mood(n, '', 0); n.aggro = true; n._cool = 1;
            World.fx('stone', n.x, n.y + 40); World.fx('slam', n.x, n.y);
        } else if (n.mood === 'chest') {
            if (!n.aggro) { this.move(n, k, 0, dt); return true; }
            this.mood(n, '', 0); n._cool = 0; n.wind = 0.28;
            if (p) n.facing = Math.sign(p.x - n.x) || 1;
            World.fx('slam', n.x, n.y); World.fx('growl', n.x, n.y);
        } else if (n.type === 'cave_spider' && near && !n._air && dist > 60 && dist < 150 && (n._leapAt || 0) < Survival.time) {
            n._leapAt = Survival.time + 1.6 + Math.random(); n.vy = 235; n.y += 2;
        } else if (n.type === 'lost_miner') {
            n._home ??= n.y;
            if (dist > 480) n.aggro = false;
            // Struck, it is gone, and stands behind one
            if (n._kick && p) {
                n._kick = 0; n.wind = 0; n._cool = 0.45;
                World.fx('poof', n.x, n.y + 10);
                n.x = p.x + (Math.sign(p.x - n.x) || 1) * 62;
                n.facing = Math.sign(p.x - n.x) || 1;
                return true;
            }
            if (n.wind > 0) return false;
            // No wall stops it, but it stays on its floor
            const go = (n.aggro || near) && Math.abs(p.y - n._home) < 90, dx = go ? p.x - n.x : 0;
            n.vx = go && Math.abs(dx) > k.at - 8 ? Math.sign(dx) * k.speed : 0;
            n.x += n.vx * dt; n.y = n._home + 5 + Math.sin(Survival.time * 2 + n.x * 0.01) * 4;
            if (go) { n.facing = Math.sign(dx) || 1; if (Math.abs(dx) < k.at && Math.abs(p.y - n.y) < 40 && n._cool <= 0) n.wind = 0.4; }
            return true;
        } else if (n.big && k.fly && p && dist < 900) return this.dive(n, k, p, dt);
        return false;
    },

    // The great bat stays out of reach, and comes down on one. Who steps aside
    // has it lying on the ground for a moment.
    dive(n, k, p, dt) {
        this.call(n, n.type, `The ${n.name} calls for help!`);
        const ground = World.getSurfaceY(n.x) + 12, to = (x, y, v) => {
            const dx = x - n.x, dy = y - n.y, d = Math.hypot(dx, dy) || 1, s = Math.min(d, v * dt);
            n.vx = d > 6 ? dx / d * v : 0; n.x += dx / d * s; n.y = Math.max(World.getSurfaceY(n.x) + 12, n.y + dy / d * s);
        };
        n._kick = 0; n.wind = 0;
        n._mood = (n._mood ?? 1.5) - dt;
        if (n.mood === 'stun') {
            n.vx = 0; n.y = Math.max(ground, n.y - 300 * dt);
            if (n._mood <= 0) this.mood(n, '', n.hp < n.maxHp * 0.5 ? 1 : 1.7);
        } else if (n.mood === 'aim') {
            n.vx = 0; n.facing = Math.sign(p.x - n.x) || 1;
            if (n._mood <= 0) {
                // Past where one stands now
                const dx = p.x - n.x, dy = p.y + 14 - n.y, d = Math.hypot(dx, dy) || 1;
                n._to = [n.x + dx * 1.1, p.y + 14]; n._ran = false;
                this.mood(n, 'run', d * 1.1 / 470 + 0.05);
            }
        } else if (n.mood === 'run') {
            to(...n._to, 470);
            if (!n._ran && Math.abs(p.x - n.x) < k.at && Math.abs(p.y + 14 - n.y) < 40) { n._ran = true; n.strike++; }
            if (n._mood <= 0) { if (n._ran) this.mood(n, '', 1.7); else { this.mood(n, 'stun', 1.1); World.fx('snow', n.x, n.y); World.fx('slam', n.x, n.y); } }
        } else {
            n._side ??= Math.sign(n.x - p.x) || 1;
            to(p.x + n._side * 170, p.y + 135, 260);
            n.facing = -n._side;
            if (n._mood <= 0 && Math.abs(n.x - p.x - n._side * 170) < 60) { n._side = -n._side; this.mood(n, 'aim', 0.5); World.fx('growl', n.x, n.y); }
        }
        return true;
    },

    // Light keeps them away. Under a moon only a blue fire or a moon lamp does.
    fear(n, blood, p, dist) {
        // Light does not shine through the ground
        let from = null, near = 300;
        // Who comes for the town passes lamps and torches, but no fire, unless there is a moon
        const shy = !blood && !n.raid && (n.moon || !n.aggro), see = (o, ok) => { const d = Math.abs(o.x - n.x); if (ok && d < near && Math.abs((o.y ?? 0) - n.y) < 200 && o.y < World.groundY(o.x) - 40 === !!n.under) { near = d; from = o; } };
        for (const f of World.campfires.near(n.x - 300, n.x + 300)) see(f, f.lit && (shy || n.raid && !blood || f.isBlue && !n.immuneToBlue));
        for (const s of World.structures.near(n.x - 300, n.x + 300)) see(s, s.kind === 'moon_lamp' && !n.immuneToBlue);
        if (shy) {
            for (const t of World.torches.near(n.x - 300, n.x + 300)) see(t, t.lit);
            for (const s of World.structures.near(n.x - 300, n.x + 300)) see(s, s.kind === 'lamp');
            if (p?.light && dist < near) from = p;
        }
        return from ? Math.sign(n.x - from.x) || 1 : 0;
    },

    move(n, k, vx, dt, target = null) {
        const kick = n._kick || 0;
        if (n.under) {
            n.vx = kick || (k.hop ? (n._air ? n.vx : 0) : vx);
            n.vy = Math.max(-800, n.vy - Caves.GRAVITY * dt);
            if (k.hop && !n._air && !kick && vx && (n._hop = (n._hop || 0) - dt) <= 0) { n.vy = k.hop; n.vx = vx; n._hop = 0.35 + Math.random() * 0.5; n.y += 1; }
            const o = { x: n.x, y: n.y, vx: n.vx, vy: n.vy, w: Math.min(k.w, 30), h: k.h }, met = Caves.move(o, dt);
            n.x = o.x; n.y = o.y; n.vy = o.vy;
            n._air = !met.ground;
            if (k.jump && met.ground && met.wall && vx) n.vy = k.jump;
            if (n._leap && met.ground) { n._leap = false; this.pound(n); }
        } else {
            n.vx = kick || vx;
            const nx = n.x + n.vx * dt, wall = World.blockAt(nx + Math.sign(n.vx) * k.w / 4);
            if (n.vx && wall && Math.abs(wall.x - nx) < Math.abs(wall.x - n.x) + 1 && Math.abs(wall.x - n.x) > 4) {
                n.vx = 0;
                if ((target || n.aggro || n.raid) && n._cool <= 0 && !wall.shut) {
                    n._cool = 1; n.wind = 0;
                    const much = (n.type === 'polar_bear' || n.big ? 14 : 6) * (1 + 0.15 * Moons.stage()) * (n.moon && Moons.has('siege') ? 2 : 1);
                    if (wall.kind) Build.hit(wall, much);
                    else {
                        wall.durability = Math.max(0, wall.durability - much);
                        World.fx('wood', wall.x, wall.y + 30);
                        if (wall.durability <= 0) { wall.open = true; World.tell('A gate was broken!', 3); } else if (!(this._warned > Survival.time)) { this._warned = Survival.time + 12; World.tell('A gate is being attacked!', 2); }
                    }
                }
            } else if (n.vx && !World.isOpenWater(nx)) n.x = Math.max(80, Math.min((World.WORLD_WIDTH - 3) * World.TILE_SIZE, nx));
            else n.vx = 0;
            n.y = World.getSurfaceY(n.x) + (k.hop && n.vx ? Math.abs(Math.sin(Survival.time * 6 + n.x * 0.01)) * 18 : 0);
            // Stakes
            for (const s of World.structures.near(n.x - 26, n.x + 26)) if (s.kind === 'stakes' && Math.abs(s.y - n.y) < 40 && !(n._stung > Survival.time)) { n._stung = Survival.time + 0.7; this.hurt(n, 14 * (1 + 0.25 * Moons.stage()), 0, false); n.x -= n.vx * dt * 0.6; Build.hit(s, 1.2); break; }
        }
        if (Math.abs(n.vx) > 2 && !kick) n.facing = n.vx > 0 ? 1 : -1;
    },

    fly(n, k, target, speed, dt) {
        const kick = n._kick || 0;
        n._flap = (n._flap || Math.random() * 9) + dt;
        let vx = 0, vy = 0;
        if (target) {
            const dx = target.x - n.x, dy = target.y + 22 - n.y, d = Math.hypot(dx, dy) || 1;
            if (d > 14) { vx = dx / d * speed; vy = dy / d * speed; }
            // Round a corner: down to where the passages are
            if (n._stuck > 0) { n._stuck -= dt; vy = -speed; vx = Math.sign(dx) * speed * 0.5; }
        } else vx = (n._go || 0) * speed * 2;
        n.vx = kick || vx; n.vy = vy + Math.sin(n._flap * 5) * 26;
        if (!n.under) {
            // In the open they come over every wall
            const nx = Math.max(80, Math.min((World.WORLD_WIDTH - 3) * World.TILE_SIZE, n.x + n.vx * dt));
            n.x = nx;
            n.y = Math.max(World.getSurfaceY(nx) + 12, Math.min(World.getSurfaceY(nx) + 170, n.y + n.vy * dt));
            if (Math.abs(vx) > 8) n.facing = vx > 0 ? 1 : -1;
            return;
        }
        const o = { x: n.x, y: n.y, vx: n.vx, vy: n.vy, w: 22, h: 20 }, met = Caves.move(o, dt, { fly: true });
        n.x = o.x; n.y = o.y;
        if (met.wall) { if (target) n._stuck = 0.4; else n._go = -(n._go || 0.4); }
        if (Math.abs(vx) > 8) n.facing = vx > 0 ? 1 : -1;
    },

    // Each boss has a way of its own. True: it is busy with that.
    boss(n, k, target, dist, dt) {
        if (n.type === 'bone_lord') return this.lord(n, k, target, dist, dt);
        if (n.type === 'pit_brute') return this.brute(n, k, target, dist, dt);
        return this.king(n, k, target, dist, dt);
    },
    call(n, type, text) {
        if (n.called || n.hp >= n.maxHp * 0.55) return;
        n.called = true;
        World.tell(text, 2.5, n.x);
        for (const s of [-1, 1]) this.spawn(type, n.x + s * 40, n.y + 6, { under: n.under, moon: n.moon, dun: n.dun, room: n.room, level: n.level - Moons.extra(), aggro: true });
    },
    mood(n, mood, time) { if (n.mood !== mood) n.mood = mood; n._mood = time; },

    // The Bone Lord lifts its arm and throws bones in an arc: step in or jump
    lord(n, k, target, dist, dt) {
        this.call(n, 'skeleton', 'The Bone Lord wakes its servants!');
        n._mood = (n._mood ?? 2.5) - dt;
        if (n.mood === 'aim') {
            this.move(n, k, 0, dt);
            if (n._mood > 0) return true;
            this.mood(n, '', n.hp < n.maxHp * 0.5 ? 1.5 : 2.4);
            for (const far of [0.75, 1, 1.3]) {
                const dx = (target.x - n.x) * far, t = 0.55 + Math.abs(dx) / 700, y = n.y + 62;
                World.fx('bone', n.x, y, { vx: dx / t, vy: (target.y + 24 - y) / t + 210 * t, dmg: Math.round(13 * (1 + n.level * 0.08) * this.power(true)) });
            }
            return true;
        }
        if (n._mood <= 0 && dist > 70 && dist < 420 && Math.abs(target.y - n.y) < 70) { this.mood(n, 'aim', 0.6); n.facing = Math.sign(target.x - n.x) || 1; return true; }
        return false;
    },

    // The Pit Brute runs at one. Against the wall it is dazed for a while.
    brute(n, k, target, dist, dt) {
        n._mood = (n._mood ?? 3) - dt;
        if (n.mood === 'stun') { this.move(n, k, 0, dt); if (n._mood <= 0) this.mood(n, '', 2.6); return true; }
        if (n.mood === 'aim') {
            this.move(n, k, 0, dt);
            if (n._mood <= 0) { this.mood(n, 'run', 1.6); n._ran = false; }
            return true;
        }
        if (n.mood === 'run') {
            const x = n.x, r = Dungeons.dungeons.find(d => d.id === n.dun)?.rooms.find(r => r.id === n.room), way = n.facing;
            n._kick = 0;
            this.move(n, k, way * (300 + Math.min(80, n.level * 6)), dt);
            if (!n._ran && Math.abs(target.x - n.x) < k.at && Math.abs(target.y - n.y) < 40) { n._ran = true; n.strike++; }
            const end = r && (way > 0 ? n.x > r.x1 - 26 : n.x < r.x0 + 26);
            if (end || Math.abs(n.x - x) < 0.5) { this.mood(n, 'stun', 1.9); this.pound(n); } else if (n._mood <= 0) this.mood(n, '', 2.2);
            return true;
        }
        if (n._mood <= 0 && dist > 50 && dist < 300 && Math.abs(target.y - n.y) < 40) { this.mood(n, 'aim', 0.65); n.facing = Math.sign(target.x - n.x) || 1; World.fx('growl', n.x, n.y); return true; }
        return false;
    },

    // The Frost King leaps, calls for help and shakes ice off the roof
    king(n, k, target, dist, dt) {
        n._leaps = (n._leaps ?? 4) - dt;
        this.call(n, n.under ? 'frost_slime' : 'frozen_zombie', 'The Frost King calls for help!');
        if (n._leap) { n.vy -= Caves.GRAVITY * dt; const o = { x: n.x, y: n.y, vx: n._lvx, vy: n.vy, w: 30, h: k.h }, met = Caves.move(o, dt); n.x = o.x; n.y = o.y; n.vy = o.vy; if (met.ground) { n._leap = false; this.pound(n); } return true; }
        if (n.under && n._leaps <= 0 && dist < 260 && !n._air) {
            n._leaps = n.hp < n.maxHp * 0.5 ? 3 : 4.6;
            n._leap = true; n.vy = 120 + Math.random() * 60; n._lvx = Math.max(-260, Math.min(260, (target.x - n.x) * 2.4)); n.y += 2;
            n.facing = Math.sign(target.x - n.x) || 1;
            return true;
        }
        return false;
    },
    pound(n) {
        n.pounds = (n.pounds || 0) + 1;
        World.fx('pound', n.x, n.y, { by: n.id });
        const d = Dungeons.dungeons.find(d => d.id === n.dun), r = d?.rooms.find(r => r.id === n.room);
        if (r) for (let i = 0; i < 3; i++) World.props.push({ kind: 'icicle', brief: true, dun: d.id, x: r.x0 + 20 + (r.x1 - r.x0 - 40) * Math.random(), y: r.y + r.h - 6, floor: r.y, down: Survival.time });
    },
    // Who stands on the ground feels it. Called on each screen.
    quake(x, y) {
        Seats.each(() => { if (Player.under && Player.grounded && Math.abs(Player.y - y) < 30 && Math.abs(Player.x - x) < 125) Player.hurt(13 * this.power(true), 'Crushed as the ground shook', x, 0.6); });
    },

    land(n) {
        const k = this.KINDS[n.type];
        Seats.each(() => {
            if (Player.isDead || Player.under !== !!n.under) return;
            const dx = Player.x - n.x, cabin = Player.ride && Vehicles.KINDS[Player.ride.kind].cabin;
            if (Math.abs(dx) > k.at + 16 + (n.big ? 14 : 0) || Math.abs(Player.y - n.y) > (k.fly ? 50 : 62) || !k.fly && dx * n.facing < -18 || cabin && !k.boss && n.type !== 'polar_bear') return;
            if (Player.hurt(Math.round((n.big ? Math.max(12, k.dmg) : k.dmg) * this.power(k.boss || n.big) * (1 + n.level * 0.08) * (n.big ? 1.4 : 1) * (n.moon && Moons.has('rage') ? 1.4 : 1)), k.cause, n.x)) Player.stats.warmth = Math.max(0, Player.stats.warmth - (k.cold || 0) - (n.moon && Moons.has('cold') ? 6 : 0));
        });
        if (n.type === 'polar_bear' || n.type === 'wolf') Sound.play('growl', n.x);
    },

    // From a blow, a shot, a trap
    hurt(n, much, dir, crit) {
        if (n.hp <= 0) return;
        // Dazed, it feels more
        if (n.mood === 'stun') { much *= 1.6; crit = true; }
        const k = this.KINDS[n.type];
        // Iron in front: go round it, or jump over. Stone only minds a pickaxe (see Actions.strike).
        if (k.plate && dir && dir !== n.facing) { much = Math.max(1, much * k.plate); crit = false; World.fx('stone', n.x + n.facing * 12, n.y + k.h * 0.6); }
        if (n.type === 'ore_golem') much = Math.max(1, much * 0.4);
        n.hp = n.hp - much;
        n.aggro = true;
        if (dir) n.push = dir * (this.KINDS[n.type].boss ? 40 : n.big ? 70 : n.type === 'ore_golem' ? 0 : n.type === 'mimic' ? 80 : n.type === 'polar_bear' || k.plate ? 120 : 260);
        n._flash = Survival.time + 0.12;
        World.fx('blood', n.x, n.y + this.KINDS[n.type].h * 0.6, { n: Math.round(much), crit, color: this.KINDS[n.type].blood });
    },

    damageInLine(x, y, dx, dy, dist, damage, under) {
        let best = null, near = dist;
        for (const n of this.entities) {
            if (n.hp <= 0 || !!n.under !== !!under) continue;
            const k = this.KINDS[n.type], cy = n.y + k.h / 2, along = (n.x - x) * dx + (cy - y) * dy;
            if (along < -10 || along > near) continue;
            // The farther, the wider the shot
            if (Math.abs((n.x - x) * dy - (cy - y) * dx) > Math.max(k.w, k.h) / 2 + 4 + along * 0.05) continue;
            if (under && !Caves.clear(x, y, n.x, cy)) continue;
            best = n; near = along;
        }
        if (best) this.hurt(best, damage * Math.max(0.25, 1 - near / dist), Math.sign(dx) || 1, near < 70);
        return best;
    },

    die(n) {
        const k = this.KINDS[n.type];
        const drop = (id, count = 1, dx = 0) => (count = Inventory.ITEMS[id].stackable ? Math.min(Inventory.ITEMS[id].maxStack, Difficulty.gain(count)) : count) && World.addGroundItem(n.x + dx, Inventory.createItem(id, count), n.under ? Caves.floorBelow(n.x + dx, n.y + 4, 400) ?? n.y : null), r = Math.random(), rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
        World.fx('poof', n.x, n.y + 10);
        if (n.big) { drop('moon_shard', 2 + Math.floor(Moons.stage() / 2)); drop('gem', 1 + Math.floor(Moons.stage() / 3), 14); Moons.slain(n); }
        else if (n.moon && Moons.now() && Math.random() < 0.26) drop('moon_shard', 1, -12);
        if (n.type === 'frozen_zombie') World.fx('shatter', n.x, n.y + 20, { under: !!n.under });
        if (n.type === 'ironclad' && r > 0.6) drop('iron');
        if (n.type === 'zombie' || k.dead) { if (r < 0.45) { const q = Math.random(); if (q < 0.3) drop('firewood', rnd(1, 2)); else if (q < 0.5) drop('rock', rnd(1, 3)); else if (q < 0.8) drop('money', rnd(4, 14)); else if (q < 0.9) drop('bait', 2); else drop('raw_fish'); } }
        else if (n.type === 'zombie_bat') { if (r < 0.35) drop(r < 0.2 ? 'bait' : 'money', rnd(1, 5)); }
        else if (n.type === 'skeleton') { if (r < 0.5) drop(r < 0.3 ? 'money' : r < 0.42 ? 'iron' : 'bandage', r < 0.3 ? rnd(5, 15) : 1); }
        else if (n.type === 'frost_slime') { if (r < 0.35) drop(r < 0.28 ? 'bait' : 'gem', 1); }
        else if (n.type === 'cave_spider') { if (r < 0.4) drop(r < 0.25 ? 'bait' : 'bandage', 1); }
        else if (n.type === 'lost_miner') { drop('money', rnd(25, 60)); drop(r < 0.5 ? 'key' : 'gem', 1, 14); }
        else if (n.type === 'ore_golem') { drop('iron', rnd(3, 5)); drop('gem', rnd(1, 2), 14); drop('rock', rnd(4, 8), -14); }
        else if (n.type === 'mimic') { drop('money', rnd(40, 90)); drop('gem', rnd(1, 2), 14); drop('bandage', 1, -14); }
        else if (n.type === 'wolf') { if (r < 0.3) drop('hide'); }
        else if (n.type === 'polar_bear') {
            drop('hide');
            // Far away a new one grows up
            const x = Math.random() * (World.WORLD_WIDTH - 10) * World.TILE_SIZE;
            if (Difficulty.getDistance(x) > 90) World.polarBearEggs.push({ x, y: World.getSurfaceY(x) });
        }
        if (n.dun) Dungeons.slain(n);
        Quests.note('kill', k.dead ? 'zombie' : n.type, 1);
        if (this.KINDS[n.type].boss) Quests.note('kill', 'boss', 1);
    },

    // ---- drawing

    render(ctx, view) {
        const now = Date.now();
        for (const n of this.entities) {
            const { x: sx, y: sy } = Game.worldToScreen(Smooth.x(n), Smooth.y(n));
            if (sx < -100 || sx > view.width + 100 || sy < -60 || sy > view.height + 140) continue;
            const k = this.KINDS[n.type], [w, h] = k.pic.map(v => n.big ? v * (k.boss ? 1.2 : 1.6) : v), moving = Math.abs(n.vx) > 3 || k.fly;
            const frame = moving ? Math.floor(now / (n.type === 'wolf' ? 85 : k.fly ? 90 : 140) + (n._f ??= Math.random() * 6)) % 6 : 0;
            // It looks like any other chest, or nearly
            if (n.mood === 'chest') {
                const c = now / 1000 + n._f * 3, twitch = c % 7 < 0.25 ? Math.sin(c * 50) * 1.2 : 0;
                Assets.draw(ctx, 'item_chest', sx - 20 + twitch, sy - 27, 40, 28);
                continue;
            }
            ctx.save();
            ctx.translate(sx, sy);
            if (n.mood === 'hang') {
                ctx.strokeStyle = 'rgba(220,225,235,0.5)'; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, -h - 12); ctx.stroke();
                ctx.translate(0, -h); ctx.scale(1, -1);
            }
            if (n.type === 'lost_miner') { World.glow(ctx, 0, -32, 46, '130,220,255'); ctx.globalAlpha = 0.65 + Math.sin(now / 300 + n._f) * 0.2; }
            if (k.boss) World.glow(ctx, 0, -50, n.mood === 'aim' ? 120 : 90, n.mood === 'aim' ? '255,40,30' : k.glow);
            else if (n.moon && Moons.now()) World.glow(ctx, 0, -h * 0.6, n.big ? 80 : 34, Moons.now().glow);
            ctx.scale(n.facing || 1, 1);
            // Leans back before a blow, then forward
            if (n.mood === 'aim') { ctx.rotate(-0.2); ctx.translate(Math.sin(now / 25) * 1.5, 0); }
            else if (n.mood === 'run') ctx.rotate(0.28);
            else if (n.mood === 'stun') ctx.rotate(Math.sin(now / 130) * 0.1);
            if (n.wind > 0) ctx.rotate(-0.16);
            else if (n._strike !== undefined && n._seenStrike !== n.strike) { n._seenStrike = n.strike; n._hitAt = Survival.time; }
            if (Survival.time - (n._hitAt ?? -9) < 0.18) { ctx.rotate(0.2); ctx.translate(6, 0); }
            if (k.hop) { const s = n._air || n.vy > 20 ? 1.15 : 1 + Math.sin(now / 200 + n._f) * 0.06; ctx.scale(2 - s, s); }
            const bob = moving && !k.fly && !k.hop ? Math.abs(Math.sin(now / 150)) * 2.5 : 0;
            Assets.draw(ctx, n.type, -w / 2, -h - bob, w, h + 1, frame);
            if (n._flash > Survival.time) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; Assets.draw(ctx, n.type, -w / 2, -h - bob, w, h + 1, frame); }
            ctx.restore();
            if (n.mood === 'stun') { ctx.fillStyle = '#ffe070'; for (let i = 0; i < 3; i++) { const a = now / 220 + i * 2.1; ctx.fillRect(sx + Math.cos(a) * 20 - 2, sy - h - 4 + Math.sin(a) * 5, 4, 4); } }
            if (n.hp < n.maxHp && !(k.boss && n.under)) World.bar(ctx, sx, sy - h - 12, k.fly ? 30 : 40, 4, n.hp / n.maxHp, ['#ff3030', '#ff3030', '#ff3030']);
        }
    },

    // A large bar for a boss who is near
    bossNear() {
        if (!Player.under) return this.entities.find(n => n.big && !n.under && Math.abs(n.x - Player.x) < 700) || null;
        for (const n of this.entities) if (this.KINDS[n.type].boss && Math.abs(n.x - Player.x) < 330 && Math.abs(n.y - Player.y) < 130) return n;
        return null;
    }
};
