// player.js — Player movement, animation, stats, rendering
let Player = {
    x: 0,
    y: 0,          // the feet
    vx: 0,
    vy: 0,
    w: 16,         // for walls under the ground
    h: 44,
    facing: 1,     // 1=right, -1=left
    state: 'idle', // 'idle', 'walking', 'climbing', 'chopping', 'fishing', 'sleeping', 'riding', 'dying'
    animFrame: 0,
    animTimer: 0,

    stats: null,   // Survival stats (0-100), see init

    // Rates per second
    drainRates: { warmth: 1.2, hunger: 0.2, thirst: 0.2, sleep: 0.35 },

    isDead: false,
    deathCause: '',
    speed: 150,
    debugSpeed: false,
    godMode: false,
    currentTemp: 0,
    feelsLikeTemp: 0,

    // What one is busy with
    actionTimer: 0,
    actionTotal: 1,
    actionCallback: null,
    beatTimer: 0,
    swing: 0,      // From 1 to 0 while a tool comes down

    // Under the ground one moves between voxels, up there along the land
    under: false,
    climbing: false,
    grounded: true,
    ride: null,    // The vehicle one is on
    safe: 0,       // For so long nothing hurts
    flash: 0,

    init(worldX) {
        this.x = worldX;
        this.y = World.getSurfaceY(worldX);
        this.stats = { health: 100, warmth: 80, hunger: 70, thirst: 70, sleep: 90 };
        this.vx = this.vy = 0;
        this.isDead = this.under = this.climbing = false;
        this.ride = null;
        this.grounded = true;
        this.actionTimer = 0;
        this.actionCallback = null;
        this.safe = 0;
        this.state = 'idle';
    },

    get dungeon() { return this.under ? Dungeons.at(this.x, this.y) : null; },

    update(dt, keys, just) {
        if (this.isDead) return;
        this.updateStats(dt);
        if (this.isDead) return;
        this.swing = Math.max(0, this.swing - dt * 4);
        this.flash = Math.max(0, this.flash - dt * 4);
        this.safe = Math.max(0, this.safe - dt);

        if (this.ride) { Vehicles.drive(dt, keys, just); return; }

        // Busy, until it is done or one moves
        if (this.actionTimer > 0) {
            this.actionTimer -= dt;
            this.beatTimer -= dt;
            if (this.beatTimer <= 0 && this.actionTimer > 0.1) { this.beatTimer = 0.42; this.swing = 1; this.beat?.(); }
            if (this.actionTimer <= 0) {
                this.actionTimer = 0;
                const f = this.actionCallback;
                this.actionCallback = null;
                this.state = 'idle';
                f?.();
            }
            if (this.under) this.moveUnder(dt, {}, {});
            else { this.vx = 0; this.fall(dt, {}); }
            this.animate(dt);
            return;
        }

        if (this.state === 'fishing') { this.animate(dt); return; }

        if (this.under) this.moveUnder(dt, keys, just);
        else this.moveSurface(dt, keys, just);
        this.animate(dt);
    },

    // How fast one can walk now
    pace(keys) {
        let v = this.speed;
        if (this.debugSpeed) v *= 6;
        if (this.stats.sleep < 25) v *= 0.6; // Slow when sleepy
        this.running = !!keys.ShiftLeft && this.stats.sleep > 10 && Math.abs(Seats.cur.axis) > 0.5;
        if (this.running) v *= 1.45;
        return v;
    },

    moveSurface(dt, keys, just) {
        if (just.KeyS) {
            const d = Dungeons.entranceNear(this.x);
            if (d) { this.enter(d); return; }
        }
        const moving = Math.abs(Seats.cur.axis) > 0.1 || this.knock;
        // Falls asleep when exhausted, or by lying down in a shelter
        if (this.stats.sleep <= 0) this.state = 'sleeping';
        if (this.state === 'sleeping') {
            if (this.stats.sleep >= 5 && (moving || just.Space)) this.state = 'idle';
            else { this.vx = 0; this.fall(dt, {}); return; }
        }
        let v = this.pace(keys);
        // Steep land and the far wilderness slow one down
        const slope = Math.abs(World.getSurfaceY(this.x + 10) - World.getSurfaceY(this.x - 10)) / 20;
        v *= Math.max(0.3, 1 - slope * 0.25) * Math.max(0.6, 1 - Math.max(0, Difficulty.getLevel(this.x)) * 0.03);
        this.steer(v, dt);
        const nextX = this.x + this.vx * dt, checkX = nextX + Math.sign(this.vx) * 12, wall = World.blockAt(checkX);
        // One can always walk out of a wall one stands in
        if (World.isOpenWater(checkX) && !World.isOpenWater(this.x) || wall && Math.abs(wall.x - checkX) < Math.abs(wall.x - this.x)) this.vx = 0;
        else this.x = nextX;
        this.x = Math.max(80, Math.min((World.WORLD_WIDTH - 3) * World.TILE_SIZE, this.x));
        this.fall(dt, just);
        this.state = Math.abs(this.vx) > 12 ? 'walking' : 'idle';
    },

    // Starts and stops smoothly
    steer(v, dt) {
        const want = Seats.cur.axis * v;
        if (this.knock) { this.vx = this.knock; this.knock *= Math.exp(-dt * 9); if (Math.abs(this.knock) < 25) this.knock = 0; return; }
        this.vx += (want - this.vx) * Math.min(1, dt * (want ? 14 : 18));
        if (Math.abs(this.vx) < 3 && !want) this.vx = 0;
        if (Math.abs(Seats.cur.axis) > 0.1) this.facing = Math.sign(want);
    },

    fall(dt, just) {
        const floor = World.getSurfaceY(this.x);
        if (this.grounded && just.Space && this.stats.sleep > 5) { this.vy = 310; this.grounded = false; Sound.play('jump', this.x); }
        if (this.grounded) { this.y = floor; return; }
        this.vy -= Caves.GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.y <= floor) {
            if (this.vy < -250) Effects.burst(this.x, floor + 2, Climate.dust(this.x), 5, 60);
            this.y = floor; this.vy = 0; this.grounded = true;
        }
    },

    enter(d) {
        if (Dungeons.shut(d)) { Game.showMessage(`A seal of moonlight lies on ${d.name}. It breaks when ${d.hold ? `the keeper of stronghold ${d.hold} is dead` : 'the first moon is gone'}.`, 4); return; }
        this.under = true; this.climbing = true; this.grounded = false;
        Seats.cur.slide = this.x - d.worldX;
        this.x = d.worldX; this.y = d.surfaceY - 24;
        this.vx = this.vy = 0;
        Game.showMessage(d.level ? `${d.name} — danger ${'☠'.repeat(1 + Math.min(4, Math.floor(d.level / 1.6)))}` : d.name, 3);
        Sound.play('step', this.x);
    },
    leaveUnder(y) {
        this.under = this.climbing = false; this.grounded = true;
        this.y = y; this.vy = 0;
    },

    // Out in the open, by whatever way: a jump off the ladder or a tunnel dug
    // upwards. Who still counted as below could not do anything up there.
    surfaced() {
        const floor = World.getSurfaceY(this.x);
        if (this.y < floor - 4) return false;
        const { vy } = this;
        this.leaveUnder(Math.max(this.y, floor));
        if (this.y > floor + 1) { this.grounded = false; this.vy = vy; }
        Game.showMessage('Fresh air!', 1);
        return true;
    },

    moveUnder(dt, keys, just) {
        if (this.surfaced()) return;
        if (this.stats.sleep <= 0) this.state = 'sleeping';
        if (this.state === 'sleeping') {
            if (this.stats.sleep < 5 || Math.abs(Seats.cur.axis) < 0.1 && !just.Space) { this.vx = 0; this.vy -= Caves.GRAVITY * dt; Caves.move(this, dt); return; }
        }
        const up = keys.KeyW, down = keys.KeyS;
        // On a ladder
        let ladder = Caves.ladderAt(this.x, this.y);
        if (!ladder && down) ladder = Caves.ladderAt(this.x, this.y - 6);
        if (ladder && (up && this.y < ladder.y + ladder.h - 2 || down && (this.y > ladder.y + 3 || !this.grounded))) this.climbing = true;
        if (this.climbing && (!ladder || just.Space)) { this.climbing = false; if (just.Space && ladder) this.vy = 230; }

        this.steer(this.climbing ? 80 : this.pace(keys), dt);
        if (this.climbing) {
            this.vy = up ? 125 : down ? -150 : 0;
            // To the middle of it, so that the edges do not hold one up
            if (this.vy && Math.abs(Seats.cur.axis) < 0.4) this.x += (ladder.x - this.x) * Math.min(1, dt * 12);
            const top = ladder.y + ladder.h;
            const met = Caves.move(this, dt, { down: true });
            if (up && this.y >= top - 4) {
                const d = Dungeons.entranceNear(this.x);
                if (d && Math.abs(top - d.surfaceY) < 8) { this.leaveUnder(World.getSurfaceY(this.x)); Game.showMessage('Fresh air!', 1); return; }
                this.y = Math.max(this.y, top); this.vy = 0; this.climbing = false; this.grounded = true;
            } else if (met.ground && down) { this.climbing = false; this.grounded = true; }
            this.state = this.climbing ? 'climbing' : 'idle';
            return;
        }
        if (just.Space && (this.grounded || this.coyote > 0)) { this.vy = 340; this.grounded = false; this.coyote = 0; Sound.play('jump', this.x); }
        this.vy = Math.max(-900, this.vy - Caves.GRAVITY * dt);
        const met = Caves.move(this, dt, { down });
        if (met.wall) this.knock = 0;
        if (met.ground && !this.grounded && met.speed > 640) {
            Effects.burst(this.x, this.y + 2, '#b0a090', 10, 90);
            this.hurt((met.speed - 640) * 0.16, 'Fell to death', null, 0.2);
        }
        this.coyote = met.ground ? 0.1 : (this.coyote || 0) - dt;
        this.grounded = met.ground;
        this.state = Math.abs(this.vx) > 12 ? 'walking' : 'idle';
    },

    animate(dt) {
        this.animTimer += dt * (this.state === 'walking' ? Math.max(0.5, Math.abs(this.vx) / 150) : 1);
        if (this.animTimer > 0.13) {
            this.animTimer = 0;
            if (this.state !== 'climbing' || this.vy) this.animFrame = (this.animFrame + 1) % 6;
            if (this.state === 'walking' && this.grounded && this.animFrame % 3 === 0) { Sound.play('step', this.x); if (!this.under && Math.abs(this.vx) > 100) Effects.burst(this.x - this.facing * 6, this.y + 1, '#ffffff', 2, 30); }
        }
        // Breath in the cold
        this.breath = (this.breath ?? 2) - dt;
        if (this.breath < 0) { this.breath = 2.5 + Math.random(); if (this.feelsLikeTemp < -4) Effects.puff(this.x + this.facing * 9, this.y + 43, this.facing * 12, 5); }
    },

    updateStats(dt) {
        const body = Difficulty.of('body'), need = 1 / body;
        const s = this.stats, col = World.getColumnAt(this.x);
        const cabin = this.ride && Vehicles.KINDS[this.ride.kind].cabin;
        const shelter = cabin ? { cold: 0.2 } : World.shelterAt(this.x, this.y), heat = World.heatAt(this.x, this.y);
        this.shelter = shelter;
        const asleep = this.state === 'sleeping';

        // Clothes let one stand more cold before it bites
        const safe = Inventory.safeTemp(), cold = this.feelsLikeTemp;
        if (cold > 10) s.warmth += cold * 0.1 * dt;
        else if (cold < safe && !heat) {
            let k = (safe - cold) * 0.15;
            if (!this.under && (col?.type === 'ice' || col?.type === 'water')) k *= 1.1;
            if (shelter) k *= shelter.cold;
            if (this.running) k *= 0.7;
            s.warmth -= this.drainRates.warmth * k * need * dt;
        } else if (shelter) s.warmth += dt * 1.2;
        s.warmth += heat * dt;

        s.hunger -= this.drainRates.hunger * dt * (this.running ? 1.8 : 1) * need;
        // Heat makes thirsty
        s.thirst -= this.drainRates.thirst * dt * (cold > 24 ? 1.7 : 1) * (this.running ? 1.8 : 1) * need;
        if (asleep) s.sleep += dt * (shelter ? 9 : 5) * body;
        else if (shelter && !cabin) s.sleep += dt * 1.5;
        else s.sleep -= this.drainRates.sleep * dt * (this.running ? 2 : 1) * need;
        if (asleep && s.sleep >= 100) { this.state = 'idle'; Game.showMessage('You feel rested.', 1.5); }

        // Wounds heal while one is well. What is at zero eats the health.
        let cause = null, loss = 0;
        for (const [k, why] of [['warmth', 'Froze to death'], ['hunger', 'Starved to death'], ['thirst', 'Died of dehydration']]) if (s[k] <= 0) { cause ||= why; loss += k === 'warmth' ? 4 : 2; }
        if (cause) s.health -= loss * dt;
        else if (s.hunger > 30 && s.thirst > 30 && s.warmth > 20) s.health += dt * (asleep ? 3 : 0.7) * body;

        if (this.godMode) for (const k in s) s[k] = 100;
        for (const k in s) s[k] = Math.max(0, Math.min(100, s[k]));
        if (s.health <= 0) this.die(cause || this.lastCause || 'Died');
    },

    hurt(much, cause, fromX = null, safe = 0.35) {
        if (this.isDead || this.safe > 0 || this.godMode) return false;
        if (this.ride && Vehicles.KINDS[this.ride.kind].cabin) much *= 0.3;
        much *= Inventory.guard();
        if (Inventory.clothing && !Creative.endless) { Inventory.clothing.durability -= much * 0.12; if (Inventory.clothing.durability <= 0) { Inventory.clothing = null; Game.showMessage('Your clothing was destroyed!', 2); } }
        this.stats.health -= much;
        this.lastCause = cause;
        this.safe = safe;
        this.flash = 1;
        if (fromX !== null && !this.ride) this.knock = (this.x < fromX ? -1 : 1) * 190;
        if (this.state === 'sleeping' || this.state === 'fishing') { if (Fishing.active) Fishing.stopFishing(); this.state = 'idle'; }
        this.cancelAction();
        Seats.cur.shake = Math.max(Seats.cur.shake, Math.min(1, much / 25));
        Pads.rumble(Seats.cur, Math.min(1, 0.3 + much / 30), 180);
        Effects.number(this.x, this.y + 58, Math.round(much), '#ff6655');
        Sound.play('hurt', this.x);
        if (this.stats.health <= 0) this.die(cause);
        return true;
    },

    die(cause) {
        if (this.isDead) return;
        this.stats.health = 0;
        this.isDead = true;
        this.state = 'dying';
        this.deathCause = cause;
        Vehicles.leave();
        Sound.play('die', this.x);
    },

    // beat: what happens each time the tool comes down
    startAction(duration, state, callback, beat = null) {
        this.actionTimer = this.actionTotal = duration;
        this.state = state;
        this.actionCallback = callback;
        this.beat = beat;
        this.beatTimer = 0;
    },

    cancelAction() {
        if (this.actionTimer > 0) {
            this.actionTimer = 0;
            this.actionCallback = null;
            this.state = 'idle';
        }
    },

    // What other screens need to draw this player
    shown() {
        const hand = Inventory.getSelectedItem(), second = Inventory.secondHand, lit = i => i?.id === 'torch' && i.lit && i.durability > 0;
        return {
            x: Math.round(this.x * 10) / 10, y: Math.round(this.y * 10) / 10, facing: this.facing, state: this.state, animFrame: this.animFrame, swing: Math.round(this.swing * 8) / 8,
            hand: hand ? hand.id + (hand.lit ? '*' : '') : '', second: second ? second.id + (second.lit ? '*' : '') : '',
            light: !!(lit(hand) || lit(second)), under: this.under, dead: this.isDead, look: Seats.cur.look ?? Seats.cur.i, ride: this.ride?.id || '', flash: this.flash > 0.3,
            name: Seats.nameOf(Seats.cur), busy: ChestUI.isOpen && ChestUI.currentChest?.id || '', away: Network.online && Game.away
        };
    },

    // ---- drawing, for anyone who plays

    tag(ctx, p, x, y) {
        const name = p.name + (p.away ? ' (away)' : '');
        ctx.font = `bold ${Math.round(12 * Seats.big(Seats.cur))}px monospace`; ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.strokeText(name, x, y);
        ctx.fillStyle = Seats.COLORS[p.look] || '#fff'; ctx.fillText(name, x, y);
        ctx.textAlign = 'left';
    },

    draw(ctx, p) {
        const { x: sx, y: sy } = Game.worldToScreen(Smooth.x(p), Smooth.y(p));
        const view = Seats.cur;
        if (sx < -100 || sx > view.width + 100 || p.dead || p.ride) return;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(p.facing || 1, 1);
        const walks = p.state === 'walking', lies = p.state === 'sleeping' || p.state === 'dying', climbs = p.state === 'climbing';
        const bobY = walks ? Math.abs(Math.sin(p.animFrame * Math.PI / 3)) * 2.5 : 0;
        if (lies) {
            ctx.save();
            ctx.translate(0, -10);
            ctx.rotate(-Math.PI / 2);
            this.body(ctx, p, -20, -28, 40, 56, 0);
            ctx.restore();
            if (p.state === 'sleeping') {
                ctx.scale(p.facing || 1, 1);
                ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace';
                for (let i = 0; i < 3; i++) { const t = (Survival.time * 0.5 + i / 3) % 1; ctx.globalAlpha = Math.sin(t * Math.PI); ctx.fillText('z', 14 + t * 16 + Math.sin(t * 7) * 3, -26 - t * 26); }
            }
        } else {
            // Leans into a blow and into the walk
            const lean = walks ? 0.04 : 0, hit = Math.sin((1 - p.swing) * Math.PI) * (p.swing > 0 ? 0.14 : 0);
            ctx.rotate(lean + hit);
            if (p.second) this.held(ctx, p.second, -5, -24 - bobY, 0.26, p);
            this.body(ctx, p, -20, -56 - bobY, 40, 56, p.animFrame);
            if (p.hand && !climbs) this.held(ctx, p.hand, 10, -24 - bobY, 0.26, p);
        }
        ctx.restore();
    },

    body(ctx, p, x, y, w, h, frame) {
        const look = Seats.sprite(p);
        Assets.draw(ctx, (p.state === 'walking' || p.state === 'climbing' ? 'player_walk' : 'player_idle') + look, x, y, w, h, frame);
        if (p.flash) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; Assets.draw(ctx, (p.state === 'walking' ? 'player_walk' : 'player_idle') + look, x, y, w, h, frame); ctx.restore(); }
    },

    // A tool goes back and comes down while it is used
    held(ctx, what, x, y, turn, p) {
        const lit = what.endsWith('*'), id = lit ? what.slice(0, -1) : what;
        const s = p.swing, blow = s > 0 && p.hand === what ? (s > 0.6 ? -(1 - s) * 3.2 : -1.28 + (0.6 - s) * 4.4) * (id === 'shotgun' ? 0.25 : 1) : 0;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn + (blow > 1 ? 1 : blow));
        const pic = id === 'torch' && !lit ? 'torch_off' : id === 'chest' ? 'item_chest' : id === 'rock' ? 'item_rock' : id;
        Assets.draw(ctx, pic, -4, -20, 24, 24);
        ctx.restore();
    }
};
