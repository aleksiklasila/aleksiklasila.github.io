// fishing.js — Fishing system integrated into normal gameplay
// The fish belong to everyone, the rod to one who plays.
const Lake = {
    fish: [],

    // Fish types. w h: how large it is drawn, gives: so many of the item, far: only so many metres
    // from the town, night: how much keener it is in the dark than by day, moon: only under one
    TYPES: [
        { id: 'small_perch', name: 'Perch', minDepth: 20, maxDepth: 60, rarity: 0.4, size: 1, resistance: 15, speed: 30, item: 'raw_fish', w: 24, h: 13, night: 0.4 },
        { id: 'pike', name: 'Pike', minDepth: 40, maxDepth: 90, rarity: 0.25, size: 2, resistance: 35, speed: 25, item: 'raw_fish_large', w: 46, h: 14, night: 0.7 },
        { id: 'whitefish', name: 'Whitefish', minDepth: 30, maxDepth: 70, rarity: 0.3, size: 1, resistance: 20, speed: 35, item: 'raw_fish', w: 26, h: 12, night: 0.7 },
        { id: 'burbot', name: 'Burbot', minDepth: 60, maxDepth: 100, rarity: 0.15, size: 2, resistance: 40, speed: 20, item: 'raw_fish_large', w: 42, h: 15, night: 2.2 },
        { id: 'trout', name: 'Lake Trout', minDepth: 50, maxDepth: 95, rarity: 0.1, size: 2, resistance: 45, speed: 22, item: 'raw_fish_large', w: 38, h: 17, night: 1 },
        { id: 'old_pike', name: 'Old Pike', minDepth: 72, maxDepth: 100, rarity: 0.05, size: 2, resistance: 62, speed: 16, item: 'raw_fish_large', w: 84, h: 25, night: 1, far: 110, gives: 3, kg: [12, 9] },
        { id: 'moonfish', name: 'Moonfish', minDepth: 45, maxDepth: 85, rarity: 0, size: 2, resistance: 50, speed: 44, item: 'moonfish', w: 34, h: 28, night: 1, moon: true, kg: [3, 3] }
    ],

    wet(i) { const c = World.columns[i]; return !!c && (c.type === 'ice' || c.type === 'water'); },

    // Called after World.generate() — spawn fish across all ice/water regions
    generate() {
        this.fish = [];
        this.waters = [];
        this._moon = false;
        this.caught = [];
        this._near = null;
        let start = -1;
        for (let i = 0; i <= World.WORLD_WIDTH; i++) {
            const wet = this.wet(i);
            if (wet && start === -1) start = i;
            else if (!wet && start !== -1) {
                const x0 = start * World.TILE_SIZE, x1 = i * World.TILE_SIZE;
                // About 1 fish per 4 tiles, capped at 15 per region
                const count = Math.max(2, Math.min(15, Math.floor((i - start) / 4)));
                for (let j = 0; j < count; j++) this.spawn(x0, x1);
                if (i - start >= 8) this.waters.push([x0, x1]);
                start = -1;
            }
        }
    },

    // The farther from the town, the more of the large ones
    spawn(x0, x1, x = x0 + Math.random() * (x1 - x0), type = null) {
        const far = Difficulty.getDistance(x), much = f => far < (f.far || 0) ? 0 : f.rarity * (f.size > 1 ? 1 + Math.min(1.5, far / 200) : 1);
        let r = Math.random() * this.TYPES.reduce((sum, f) => sum + much(f), 0);
        if (!type) for (const f of this.TYPES) { r -= much(f); if (r <= 0) { type = f; break; } }
        type ||= this.TYPES[0];
        const vx = (Math.random() - 0.5) * type.speed, vy = (Math.random() - 0.5) * type.speed * 0.004;
        this.fish.push({ x, y: (type.minDepth + Math.random() * (type.maxDepth - type.minDepth)) / 100, vx, vy, targetVx: vx, targetVy: vy, type, x0, x1, dirTimer: 1 + Math.random() * 2, facing: vx >= 0 ? 1 : -1 });
    },
    // One more in the water around x
    hatch(x) {
        let a = Math.round(x / World.TILE_SIZE), b = a;
        if (!this.wet(a)) return;
        while (this.wet(a - 1)) a--;
        while (this.wet(b + 1)) b++;
        this.spawn(a * World.TILE_SIZE, (b + 1) * World.TILE_SIZE, x);
    },

    // Each screen has its own fish. Those a guest caught come back as on the host.
    caught: [],
    midnight() { this.caught = this.caught.filter(x => Math.random() > 0.4 || (this.hatch(x), false)); },

    // Only those that someone could see
    update(dt) {
        // What only comes up under a moon, and goes with it. It glows, so one sees it through the ice.
        const moon = !!Moons.now();
        if (moon !== this._moon) {
            this._moon = moon; this._near = null;
            this.fish = this.fish.filter(f => !f.type.moon);
            if (moon) for (const [x0, x1] of this.waters) if (Math.random() < 0.6) this.spawn(x0, x1, undefined, this.TYPES.find(t => t.moon));
        }
        // Who is near changes slowly
        if (Game.tick % 20 === 0 || !this._near) this._near = this.fish.filter(f => Seats.list.some(s => Math.abs(s.player.x - f.x) < 1300));
        for (const f of this._near) {
            f.x += f.vx * dt; f.y += f.vy * dt;
            if (Math.abs(f.vx) > 1) f.facing = f.vx > 0 ? 1 : -1;
            f.dirTimer -= dt;
            if (f.dirTimer <= 0) {
                f.targetVx = (Math.random() - 0.5) * f.type.speed;
                f.targetVy = (Math.random() - 0.5) * f.type.speed * 0.006;
                f.dirTimer = 2 + Math.random() * 4;
            }
            // Bait nearby is interesting
            for (const s of Seats.list) { const r = s.Fishing; if (r.active && !r.hooked && r.hole) { const dx = r.hole.x - f.x, dy = r.baitDepth / 100 - f.y; if (Math.abs(dx) < 130 * (Survival.isNight ? f.type.night : 1) && Math.abs(dy) < 0.22 && dy + f.y > f.type.minDepth / 100 - 0.04 && dy + f.y < f.type.maxDepth / 100 + 0.04) { f.targetVx = Math.sign(dx) * f.type.speed; f.targetVy = Math.max(-0.08, Math.min(0.08, dy)); } } }
            const k = 2 * dt;
            f.vx += (f.targetVx - f.vx) * k; f.vy += (f.targetVy - f.vy) * k;
            // Within their water, and as deep as they like it
            if (f.x < f.x0 + 30) f.targetVx = Math.abs(f.targetVx); else if (f.x > f.x1 - 30) f.targetVx = -Math.abs(f.targetVx);
            f.x = Math.max(f.x0, Math.min(f.x1, f.x));
            const lo = f.type.minDepth / 100, hi = f.type.maxDepth / 100;
            if (f.y < lo + 0.05) f.targetVy = 0.04; else if (f.y > hi - 0.05) f.targetVy = -0.04;
            f.y = Math.max(lo, Math.min(hi, f.y));
        }
    },

    render(ctx, view) {
        for (const f of this.fish) {
            const s = Game.worldToScreen(f.x, -6 - f.y * World.getWaterDepth(f.x));
            if (s.x > -50 && s.x < view.width + 50) this.draw(ctx, s.x, s.y, f);
        }
    },
    draw(ctx, x, y, f, hooked = false) {
        const { w, h } = f.type;
        if (f.type.moon) World.glow(ctx, x, y, 46, '170,190,255');
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(f.facing || 1, 1);
        // The tail beats
        ctx.transform(1, Math.sin(Date.now() / (hooked ? 50 : 160) + f.x0) * 0.09, 0, 1, 0, 0);
        if (hooked) ctx.rotate(-1);
        Assets.draw(ctx, 'fish_' + f.type.id, -w / 2, -h / 2, w, h);
        ctx.restore();
    }
};

let Fishing = {
    active: false,
    hole: null,
    baitDepth: 50,       // 0=surface, 100=deep (in percentage)
    hooked: false,
    fish: null,          // The one on the line
    hookedDepth: 0,      // depth (0..1) where the fish was hooked
    reelProgress: 0,     // 0=in water, 100=caught
    tension: 0,          // At 1 the line breaks
    pull: 0,             // How hard the fish pulls now
    BITE_RADIUS: 13,

    init() {
        this.active = this.hooked = false;
        this.hole = this.fish = null;
    },

    startFishing(hole) {
        if (!Inventory.hasItem('fishing_rod')) { Game.showMessage('You need a fishing rod!', 1.5); return false; }
        if (!Inventory.hasItem('bait', 1)) { Game.showMessage('No bait! Dig some up with a shovel, or buy it.', 2); return false; }
        Inventory.removeItem('bait', 1);
        this.active = true;
        this.hole = hole;
        this.baitDepth = 30;
        this.hooked = false;
        this.fish = null;
        Player.state = 'fishing';
        Player.vx = 0;
        Player.facing = Math.sign(hole.x - Player.x) || Player.facing;
        Sound.play('splash', hole.x);
        Game.showMessage(`Fishing! ${Controls.label('KeyW')}/${Controls.label('KeyS')} to set depth.`, 2);
        return true;
    },
    stopFishing() {
        this.active = this.hooked = false;
        if (this.fish) { this.fish.dirTimer = 0; Lake.fish.push(this.fish); }
        this.fish = null;
        if (Player.state === 'fishing') Player.state = 'idle';
    },

    update(dt, keys, just) {
        if (!this.active) return;
        if (just.KeyE || just.Back || just.KeyF || just.KeyA || just.KeyD || Player.isDead) { this.stopFishing(); just.KeyE = just.KeyF = just.Back = false; return; }
        if (this.hooked) { this.reel(dt, keys); return; }

        // 60 pixels a second, wherever
        const step = 60 / Math.max(10, World.getWaterDepth(this.hole.x)) * 100 * dt;
        if (keys.KeyW) { this.baitDepth -= step; if (this.baitDepth <= 0) { this.stopFishing(); return; } }
        if (keys.KeyS) this.baitDepth = Math.min(100, this.baitDepth + step);

        const depth = World.getWaterDepth(this.hole.x);
        for (let i = Lake.fish.length - 1; i >= 0; i--) {
            const f = Lake.fish[i];
            if (Math.abs(f.x - this.hole.x) > this.BITE_RADIUS || Math.hypot(f.x - this.hole.x, (f.y - this.baitDepth / 100) * depth) > this.BITE_RADIUS) continue;
            Lake.fish.splice(i, 1);
            this.hooked = true;
            this.fish = f;
            this.hookedDepth = Math.max(0.05, f.y);
            this.reelProgress = 0;
            this.tension = 0.35;
            this.pull = 0; this.pullFor = 1; this.slack = 0;
            Pads.rumble(Seats.cur, 0.7, 220);
            Sound.play('splash', this.hole.x);
            Game.showMessage(`${f.type.name} on the line! Hold ${Seats.cur.pointer === 'touch' ? 'REEL' : Controls.label('KeyW') + ' to reel'}, let go while it pulls!`, 3);
            return;
        }
    },

    // Reeling in tightens the line, most of all while the fish pulls
    reel(dt, keys) {
        const hard = this.fish.type.resistance / 45, px = Math.max(20, this.hookedDepth * World.getWaterDepth(this.hole.x)), reeling = keys.KeyW || keys.Use || keys.Space;
        this.pullFor -= dt;
        if (this.pullFor <= 0) { this.pull = this.pull ? 0 : 1; this.pullFor = this.pull ? 0.5 + Math.random() * (0.5 + hard) : 0.9 + Math.random() * 1.6; if (this.pull) Pads.rumble(Seats.cur, 0.4, 250); }
        if (reeling) {
            this.reelProgress += (this.pull ? 24 : 105 - hard * 35) / px * 100 * dt;
            this.tension += (this.pull ? 0.75 + hard * 0.5 : 0.09 + hard * 0.08) * dt;
            this.slack = 0;
            Sound.play('reel', this.hole.x);
        } else {
            this.reelProgress -= (this.pull ? 26 + hard * 22 : 6) / px * 100 * dt;
            this.tension -= 0.6 * dt;
            this.slack += dt;
        }
        this.tension = Math.max(0, this.tension);
        this.reelProgress = Math.max(0, this.reelProgress);
        this.baitDepth = this.hookedDepth * 100 * (1 - this.reelProgress / 100);
        if (this.reelProgress >= 100) {
            const t = this.fish.type, kg = (t.kg ? t.kg[0] + Math.random() * t.kg[1] : t.size === 2 ? 2 + Math.random() * 6 : 0.3 + Math.random() * 1.4).toFixed(1);
            this.fish = null;
            this.active = this.hooked = false;
            Player.state = 'idle';
            Inventory.addItem(t.item, t.gives || 1);
            Inventory.damageItemById('fishing_rod', 1);
            if (t.moon) { } else if (Network.isClient) Lake.caught.push(this.hole.x); else World.fishEggs.push({ x: this.hole.x, y: 0 });
            World.fx('splash', this.hole.x, 8);
            Quests.note('fish', t.size === 2 ? 'large' : 'small', 1);
            Game.showMessage(`Caught a ${t.name}, ${kg} kg!`, t.kg ? 4 : 2.5);
        } else if (this.tension >= 1 || this.slack > 6) {
            Game.showMessage(this.tension >= 1 ? 'The line snapped!' : 'The fish got away!', 2);
            Sound.play('no');
            Inventory.damageItemById('fishing_rod', 1);
            this.fish = null;
            this.stopFishing();
        }
    },

    // The line, the bait and the fish on it
    render(ctx) {
        if (!this.active || !this.hole) return;
        const top = Game.worldToScreen(this.hole.x, 0), depth = World.getWaterDepth(this.hole.x), y = top.y + 6 + this.baitDepth / 100 * depth, x = top.x + (this.hooked ? Math.sin(Date.now() / 90) * (this.pull ? 7 : 3) : 0);
        const hand = Game.worldToScreen(Player.x + Player.facing * 26, Player.y + 40);
        ctx.strokeStyle = this.hooked && this.tension > 0.7 ? '#ff8866' : '#aaa';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(top.x, top.y - 5); ctx.lineTo(x, y); ctx.stroke();
        if (this.hooked) Lake.draw(ctx, x, y + 6, this.fish, true);
        ctx.fillStyle = '#d4956a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y + 4, 3, 0, Math.PI); ctx.stroke();
    },

    // What has to be read, on top of the dark
    renderHints(ctx) {
        if (!this.active || !this.hole) return;
        const s = Game.worldToScreen(this.hole.x, 0), y = s.y + 6 + this.baitDepth / 100 * World.getWaterDepth(this.hole.x);
        ctx.fillStyle = 'rgba(150,200,255,0.8)'; ctx.font = '10px monospace';
        ctx.fillText(`${(this.baitDepth / 100 * World.getWaterDepth(this.hole.x) / 20).toFixed(1)}m`, s.x + 12, y + 3);
        ctx.textAlign = 'center';
        const big = Seats.big(Seats.cur);
        ctx.save(); ctx.translate(s.x, s.y - 66); ctx.scale(big, big); ctx.translate(-s.x, 66 - s.y);
        if (this.hooked) {
            const w = 90, x = s.x - w / 2, bar = (y, part, color, label) => {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 2, y - 2, w + 4, 12);
                ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.min(1, part), 8);
                ctx.strokeStyle = '#aaa'; ctx.lineWidth = 1; ctx.strokeRect(x - 2, y - 2, w + 4, 12);
                ctx.textAlign = 'right'; ctx.fillStyle = '#ccc'; ctx.font = '10px monospace'; ctx.fillText(label, x - 6, y + 8); ctx.textAlign = 'center';
            };
            bar(s.y - 82, this.reelProgress / 100, this.reelProgress > 70 ? '#44cc44' : '#4488cc', 'FISH');
            bar(s.y - 67, this.tension, this.tension > 0.7 ? '#ff4030' : this.tension > 0.45 ? '#ffb030' : '#80c060', 'LINE');
            ctx.font = 'bold 12px monospace';
            ctx.fillStyle = this.pull ? '#ff7040' : '#90ff90';
            ctx.fillText(this.pull ? 'IT PULLS! LET GO!' : 'REEL!', s.x, s.y - 90);
        } else {
            ctx.fillStyle = 'rgba(190,215,235,0.8)';
            ctx.fillText(`${Controls.label('KeyW')}/${Controls.label('KeyS')} depth  ${Controls.label(Seats.cur.pointer === 'touch' ? 'Back' : 'KeyF')} stop`, s.x, s.y - 74);
        }
        ctx.restore();
        ctx.textAlign = 'left';
    }
};
