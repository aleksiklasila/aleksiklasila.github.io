// vehicles.js — Sleds and engines for the way out there
//
// Who drives one moves it, on whichever machine that is. Others may sit on it.
const Vehicles = {
    KINDS: {
        kicksled: { name: 'Kicksled', w: 60, h: 40, speed: 285, power: 260, seats: 2, price: 140, about: 'Fast on ice, costs some strength. No fuel.', sit: [[-16, 4], [8, 4]] },
        snowmobile: { name: 'Snowmobile', w: 88, h: 46, speed: 560, power: 420, seats: 2, tank: 100, use: 0.55, price: 900, water: true, about: 'Very fast. At full speed it even crosses water.', sit: [[-6, 16], [-24, 16]] },
        snowcat: { name: 'Snowcat', w: 150, h: 80, speed: 300, power: 230, seats: 4, tank: 160, use: 0.5, price: 2400, cabin: true, store: true, about: 'A warm cabin, room for 40 stacks, and it crushes zombies.', sit: [[24, 20], [2, 20], [-18, 20], [-36, 20]] }
    },

    add(kind, x) {
        const k = this.KINDS[kind];
        return World.vehicles.push({ kind, x, y: World.getSurfaceY(x), vx: 0, vy: 0, facing: 1, fuel: k.tank || 0, riders: [], ...(k.store ? { inventory: new Array(40).fill(null) } : {}) });
    },
    me() { return Seats.idOf(Seats.cur); },
    // The first one drives
    drives(v) { return v.riders[0] === this.me(); },

    offers(v, add) {
        const k = this.KINDS[v.kind], held = Inventory.getHandItem(false), at = { x: v.x, y: v.y };
        if (v.riders.length < k.seats) add(at, k.w / 2 + 20, k.w, k.h, `${v.riders.length ? 'Ride along' : 'Drive'}: ${k.name}`, () => this.enter(v), { last: 2 });
        if (k.tank && v.fuel < k.tank * 0.8 && held?.id === 'fuel') add(at, k.w / 2 + 20, k.w, k.h, 'Fill the tank', () => this.refuel(v, false));
        if (k.store) add({ x: v.x - 62 * v.facing, y: v.y }, 26, 40, k.h, 'Open the storage', () => ChestUI.open(v, false, 'SNOWCAT'));
    },

    enter(v) {
        v.riders = [...v.riders.filter(id => id !== this.me()), this.me()];
        Player.ride = v;
        Player.state = 'riding';
        Player.knock = 0;
        Sound.play('door', v.x);
        if (this.drives(v)) Game.showMessage(`${Controls.label('KeyF')} to get off${this.KINDS[v.kind].tank ? '. Watch the fuel.' : '.'}`, 2);
    },
    leave() {
        const v = Player.ride;
        if (!v) return;
        const mine = this.drives(v);
        Player.ride = null;
        Player.x = v.x; Player.y = World.getSurfaceY(v.x);
        Player.vx = 0; Player.vy = 0; Player.grounded = true;
        if (Player.state === 'riding') Player.state = 'idle';
        v.riders = v.riders.filter(id => id !== this.me());
        if (mine) v.vx = 0;
    },

    refuel(v, second) {
        const k = this.KINDS[v.kind];
        if (v.fuel > k.tank - 5) { Game.showMessage('The tank is full.', 1.5); return; }
        if (!k.tank) return;
        Inventory.consumeHandItem(second, 1);
        v.fuel = Math.min(k.tank, v.fuel + 60);
        Sound.play('splash', v.x);
        Game.showMessage(`Tank: ${Math.round(v.fuel / k.tank * 100)}%`, 1.5);
    },

    // Called for each who sits on one, in place of walking
    drive(dt, keys, just) {
        const v = Player.ride, k = this.KINDS[v.kind], seat = v.riders.indexOf(this.me());
        if (seat < 0 || !World.vehicles.byId(v.id)) { Player.ride = null; Player.state = 'idle'; Player.y = World.getSurfaceY(Player.x); return; }
        Player.state = 'riding';
        if (seat === 0) this.go(v, k, dt, keys, just);
        if (!Player.ride) return;
        Player.x = Smooth.x(v); Player.y = Smooth.y(v); Player.vx = v.vx; Player.facing = v.facing;
        Player.grounded = !v._air;
    },

    go(v, k, dt, keys, just) {
        let axis = Seats.cur.axis;
        const empty = k.tank && v.fuel <= 0, col = World.getColumnAt(v.x), ice = col?.type === 'ice';
        if (empty) axis *= 0.12;
        if (!k.tank && Player.stats.sleep < 8) axis *= 0.3;
        const slope = (World.getSurfaceY(v.x + 14) - World.getSurfaceY(v.x - 14)) / 28, top = k.speed * (v.kind === 'kicksled' ? (ice ? 1.25 : 0.85) : 1);
        if (!v._air) {
            const brake = axis && Math.sign(axis) !== Math.sign(v.vx) && Math.abs(v.vx) > 20;
            if (axis) v.vx += axis * k.power * (brake ? 2.6 : 1) * dt * Math.max(0.15, 1 - Math.abs(v.vx) / top * (Math.sign(axis) === Math.sign(v.vx) ? 1 : 0));
            // Down a hill it runs by itself, up it needs strength
            v.vx -= slope * (v.kind === 'snowcat' ? 200 : v.kind === 'snowmobile' ? 380 : 430) * dt;
            v.vx *= Math.exp(-dt * (axis ? 0.15 : ice ? 0.5 : 1.3) - (keys.KeyS ? dt * 3 : 0));
            if (Math.abs(v.vx) < 6 && !axis) v.vx = 0;
        }
        if (Math.abs(axis) > 0.1 && Math.abs(v.vx) > 8) v.facing = Math.sign(v.vx);
        const speed = Math.abs(v.vx);
        if (k.tank && axis && !empty) {
            if (!Creative.endless) v.fuel = Math.max(0, v.fuel - k.use * dt * (0.4 + speed / k.speed));
            if (v.fuel <= 0) Game.showMessage('Out of fuel! A can of fuel fills it.', 4);
        }
        if (!k.tank && axis) Player.stats.sleep = Math.max(0, Player.stats.sleep - dt * 0.5);
        if (k.tank && Seats.cur) v._hum = speed;

        const nx = Math.max(200, Math.min((World.WORLD_WIDTH - 5) * World.TILE_SIZE, v.x + v.vx * dt)), front = nx + Math.sign(v.vx) * k.w * 0.4;
        const wall = World.blockAt(front);
        if (wall && Math.abs(wall.x - v.x) > 6 && Math.sign(wall.x - v.x) === Math.sign(v.vx)) {
            if (speed > 180) { World.fx('wood', wall.x, v.y + 20); if (wall.kind) Build.hit(wall, speed * 0.12); else wall.durability = Math.max(0, wall.durability - speed * 0.05); if (!k.cabin) Player.hurt(speed * 0.04, 'Crashed', null, 0.5); }
            v.vx *= -0.3;
        } else if (World.isOpenWater(front) && !(k.water && speed > 300)) {
            if (World.isOpenWater(v.x)) this.sink(v); else { v.vx = 0; if (speed > 60 && !(this._said > Survival.time)) { this._said = Survival.time + 3; Game.showMessage(k.water ? 'Open water! It takes more speed.' : 'Open water!', 1.5); } }
        } else v.x = nx;
        if (!Player.ride) return;

        // Up and down, and off the ground where it falls away
        const floor = World.getSurfaceY(v.x);
        if (v._air) {
            v.vy -= 900 * dt; v.y += v.vy * dt;
            if (v.y <= floor) {
                if (v.vy < -320) { World.fx('snow', v.x, floor + 4); Seats.cur.shake = Math.max(Seats.cur.shake, 0.3); Pads.rumble(Seats.cur, 0.5, 120); }
                v._air = false; v.y = floor; v.vy = 0;
            }
        } else {
            const rise = (floor - v.y) / Math.max(dt, 0.004);
            if (floor < v.y - 2 && speed > 220 && v._rise > 40) { v._air = true; v.vy = Math.min(330, v._rise * 0.8); } else { v.y = floor; v._rise = (v._rise || 0) * 0.8 + rise * 0.2; }
            if (just.Space && speed > 120 && v.kind !== 'snowcat') { v._air = true; v.vy = 260; }
        }
        // Snow flies up behind it
        if (!v._air && speed > 100 && Math.random() < dt * speed * 0.12) Effects.add({ kind: 'bit', x: v.x - Math.sign(v.vx) * k.w * 0.45, y: v.y + 3, vx: -v.vx * 0.2, vy: 50 + Math.random() * 90, g: 420, size: 2 + Math.random() * 3, color: World.isOpenWater(v.x) ? '#8ac4ee' : '#ffffff', life: 0.5 });
        if (k.water && World.isOpenWater(v.x) && speed <= 260) this.sink(v);

        // Whoever stands in the way
        if (Player.ride && speed > 110) for (const n of [...NPCs.entities]) {
            if (n.under || n.hp <= 0 || Math.abs(n.x - v.x) > k.w * 0.5 + 8 || Math.abs(n.y - v.y) > 50 || n._run > Survival.time) continue;
            n._run = Survival.time + 0.6;
            NPCs.hurt(n, Math.round(speed * (v.kind === 'snowcat' ? 0.55 : 0.16) * (1 + 0.2 * Moons.stage())), Math.sign(v.vx), false);
            v.vx *= v.kind === 'snowcat' ? 0.92 : 0.6;
        }
    },

    // Back to the shore, wet and cold
    sink(v) {
        World.fx('splash', v.x, 4);
        let x = v.x;
        for (let d = 0; d < 6000; d += 20) { if (!World.isOpenWater(v.x - d)) { x = v.x - d - 50; break; } if (!World.isOpenWater(v.x + d)) { x = v.x + d + 50; break; } }
        v.x = x; v.y = World.getSurfaceY(x); v.vx = 0;
        Player.x = x; Player.y = v.y;
        Player.stats.warmth = Math.max(5, Player.stats.warmth - 35);
        Player.hurt(12, 'Froze in the water', null, 0.5);
        Game.showMessage('Into the ice water! You pull it ashore, soaked.', 3);
    },

    // Riders who left the game are gone from the seat. On the host.
    update(dt) {
        let hum = 0;
        for (const v of World.vehicles) {
            if (Network.isHost && v.riders.length && !(v._look > Survival.time)) {
                // Twice in a row, as news of who sits down comes in two parts
                v._look = Survival.time + 1;
                const off = v.riders.filter(id => !Seats.mine(id) && SpatialSyncDB.players.byId(id)?.ride !== v.id), gone = off.filter(id => v._off?.includes(id));
                if (gone.length) v.riders = v.riders.filter(id => !gone.includes(id));
                v._off = off;
            }
            if (Network.isHost && !v.riders.length && v.vx) { v.vx = 0; v.y = World.getSurfaceY(v.x); }
            const k = this.KINDS[v.kind];
            if (k.tank && v.riders.length && v.fuel > 0 && Seats.list.some(s => Math.abs(s.player.x - v.x) < 500)) hum = Math.max(hum, 60 + Math.abs(v.vx) * 0.22);
        }
        Sound.hold('engine', hum ? 0.035 : 0, hum || 50);
    },

    // ---- drawing

    render(ctx, view) {
        for (const v of World.vehicles) {
            const s = Game.worldToScreen(Smooth.x(v), Smooth.y(v)), k = this.KINDS[v.kind];
            if (s.x < -160 || s.x > view.width + 160 || s.y < -100 || s.y > view.height + 100) continue;
            const slope = v._air ? Math.max(-0.4, Math.min(0.4, (v.vy || 0) * 0.0012 * v.facing)) : Math.atan((World.getSurfaceY(v.x + 16) - World.getSurfaceY(v.x - 16)) / 32) * v.facing;
            const jolt = Math.abs(v.vx) > 40 && !v._air ? Math.sin(Survival.time * 34) * 0.7 : v.riders.length && k.tank && v.fuel > 0 ? Math.sin(Survival.time * 50) * 0.4 : 0;
            v._tilt = (v._tilt || 0) + (slope - (v._tilt || 0)) * 0.25;
            ctx.save();
            ctx.translate(s.x, s.y + jolt);
            ctx.scale(v.facing || 1, 1);
            ctx.rotate(-v._tilt);
            if (k.cabin) Assets.draw(ctx, v.kind, -k.w / 2, -k.h + 3, k.w, k.h);
            // The riders, the driver in front of the others
            [...v.riders].reverse().forEach((id, j) => {
                const i = v.riders.length - 1 - j, p = SpatialSyncDB.players.find(p => p.id === id), [x, y] = k.sit[i] || k.sit[0], look = p ? Seats.sprite(p) : '';
                if (k.cabin) {
                    // Only the heads behind the windows
                    ctx.save(); ctx.beginPath(); ctx.rect(x - 11, -y - 46, 22, 24); ctx.clip();
                    Assets.draw(ctx, 'player_idle' + look, x - 14, -y - 46, 28, 39); ctx.restore();
                    ctx.fillStyle = 'rgba(150,200,240,0.18)'; ctx.fillRect(x - 11, -y - 46, 22, 24);
                } else Assets.draw(ctx, (v.kind === 'kicksled' && i === 0 && Math.abs(v.vx) > 20 ? 'player_walk' : 'player_idle') + look, x - 20, -y - 54, 40, 56, Math.floor(Survival.time * 6) % 6);
            });
            if (!k.cabin) Assets.draw(ctx, v.kind, -k.w / 2, -k.h + 3, k.w, k.h);
            ctx.restore();
            if (k.tank && v.riders.length && v.fuel < k.tank * 0.25) World.bar(ctx, s.x, s.y - k.h - 24, 40, 4, v.fuel / k.tank, ['#ffcc00', '#cc6600', '#cc3300']);
        }
    }
};
