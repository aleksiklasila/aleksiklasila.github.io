// build.js — Placing what was chosen in the crafting menu, and mending it
let Build = {
    active: false,
    kind: null,        // What is placed: a recipe, or 'fix'
    spot: null,        // { x, y, ok, why, more }

    KINDS: {
        wall_wood: { name: 'Wooden Wall', w: 24, h: 62, hp: 60, wall: true, mend: { firewood: 1 } },
        wall_stone: { name: 'Stone Wall', w: 24, h: 62, hp: 190, wall: true, mend: { rock: 1 } },
        door: { name: 'Door', w: 24, h: 62, hp: 70, wall: true, mend: { firewood: 1 } },
        stakes: { name: 'Stakes', w: 46, h: 18, hp: 50, mend: { firewood: 1 } },
        cabin: { name: 'CABIN', w: 96, h: 80, hp: 200, shelter: 0.1, mend: { firewood: 2 } },
        ice_hut: { name: 'ICE HUT', w: 76, h: 62, hp: 90, shelter: 0.2, mend: { firewood: 1 } },
        rack: { name: 'Drying Rack', w: 56, h: 44, hp: 40, mend: { firewood: 1 } },
        lamp: { name: 'Lamp', w: 20, h: 70, hp: 40, mend: { iron: 1 } },
        wall_iron: { name: 'Iron Wall', w: 24, h: 62, hp: 560, wall: true, mend: { iron: 1 } },
        post: { name: 'Arrow Tower', w: 42, h: 104, hp: 120, mend: { firewood: 2 } },
        moon_lamp: { name: 'Moon Lamp', w: 20, h: 70, hp: 60, mend: { iron: 1 } }
    },
    // The others, as they are drawn
    SIZES: { campfire: [48, 48], campfire_blue: [48, 48], chest: [40, 28], simple_bridge: [48, 24], ladder: [28, 40] },
    pictureSize(id) { const k = this.KINDS[id]; return k ? [k.w, k.h] : this.SIZES[id] || [40, 40]; },

    // Whether it is in the way
    blocks(s) { return this.KINDS[s.kind].wall && !s.open; },

    get recipe() { return Crafting.recipes.find(r => r.id === this.kind); },

    start(kind) {
        this.active = true;
        this.kind = kind;
        this.spot = null;
        this.reach = 46;
        Seats.cur.aimed = this.free = false;
        Game.showMessage(kind === 'fix' ? `${Seats.cur.pointer === 'touch' ? 'Tap what you built' : Controls.label('Use') + ' repairs, ' + Controls.label('Use2') + ' takes it down'}` : `${Seats.cur.pointer === 'touch' ? 'Drag it where it should stand, then PLACE' : `${Controls.label('Use')} to build, ${Controls.label('Back')} to stop`}`, 2.5);
    },
    stop() {
        this.active = false;
        this.spot = null;
    },

    // Where it would go now, and whether it may
    aim() {
        const s = Seats.cur, under = Player.under;
        let x;
        if (Controls.aims(s)) x = s.camera.x + s.mouseX - s.width / 2;
        else {
            // A stick moves it nearer or farther
            this.reach = Math.max(-150, Math.min(150, this.reach + s.aim.x * 4 * (s.aim.x ? 1 : 0)));
            x = Player.x + (s.aim.x || this.free ? this.reach : Player.facing * 46);
            if (s.aim.x) this.free = true;
            if (Math.abs(s.axis) > 0.3) { this.free = false; this.reach = Player.facing * 46; }
        }
        const far = Math.abs(x - Player.x) > 160;
        x = Player.x + Math.max(-160, Math.min(160, x - Player.x));
        if (this.kind === 'fix') {
            let best = null;
            for (const o of World.structures.near(x - 60, x + 60)) if (Math.abs(o.y - Player.y) < 90 && (!best || Math.abs(o.x - x) < Math.abs(best.x - x))) best = o;
            return { x, y: best ? best.y : Player.y, target: best, ok: !!best, why: 'Nothing built is here.' };
        }
        const kind = this.KINDS[this.kind], id = this.kind;
        // Walls stand in line with others
        const step = kind?.wall ? 24 : 10;
        x = Math.round(x / step) * step;
        const out = { x, y: 0, ok: true, why: '' }, no = why => { if (out.ok) { out.ok = false; out.why = why; } };
        if (id === 'simple_bridge') {
            for (let d = 0; d <= 100; d += 20) for (const way of [x > Player.x ? 1 : -1, 0]) {
                const b = !World.isOpenWater(x + d * way) ? null : World.addBridge(x + d * way, true);
                if (b) return { x: (b.startCol + b.endCol) / 2 * World.TILE_SIZE, y: 6, ok: Math.min(Math.abs(b.startCol * 40 - Player.x), Math.abs(b.endCol * 40 - Player.x)) < 200, why: 'Go nearer to the water.', w: (b.endCol - b.startCol + 1) * World.TILE_SIZE + 24, at: x + d * way };
            }
            return { x, y: World.getSurfaceY(x), ok: false, why: 'Bridges go over open water.' };
        }
        out.y = under ? Caves.floorBelow(x, Player.y + 20, 120) ?? Player.y : World.getSurfaceY(x);
        const [w, h] = this.pictureSize(id), col = World.getColumnAt(x);
        if (id === 'ladder') {
            if (!under) no('Ladders are for under the ground.');
            else {
                // Up to the next roof, or as high as one can reach
                let top = out.y + 8;
                while (top < out.y + 132 && !Voxels.solidAt(x, top)) top += 4;
                out.h = Math.min(132, top - out.y);
                if (World.elevators.near(x - 26, x + 26).some(l => l.y < out.y + out.h && l.y + l.h > out.y + 8)) no('There is a ladder already.');
            }
            return out;
        }
        if (!col || !under && World.isOpenWater(x)) no("You can't build on water!");
        if (under) {
            if (Voxels.solidAt(x, out.y + 12) || !Voxels.solidAt(x, out.y - 3)) no('It does not fit here.');
            if (kind && (kind.shelter || /lamp|post/.test(id)) && Voxels.solidAt(x, out.y + h - 6)) no('There is no room for it.');
            if (kind && Story.phase === 'mine' && Town.taken(x, w, true) && Math.abs(out.y - Story.s.mineY) < 60) no('The people here need this place.');
            if (Dungeons.at(x, out.y) && World.props.near(x - 24, x + 24).some(p => p.kind === 'door' && Math.abs(p.y - out.y) < 20)) no('Not in a doorway.');
        } else {
            if (id === 'ice_hut' && col?.type !== 'ice') no('An ice hut stands on ice.');
            if (id === 'cabin' && col?.type === 'ice') no('A cabin needs firm ground.');
            if (w > 30 && Math.abs(World.getSurfaceY(x + w / 2) - World.getSurfaceY(x - w / 2)) > (kind?.shelter ? 26 : 50)) no('The ground is too steep.');
            if (Dungeons.dungeons.some(d => Math.abs(d.worldX - x) < 60 + w / 2)) no('Keep the way into the ground free.');
            if (kind && Town.taken(x, w)) no('The town needs this place.');
        }
        const near = (list, gap, test) => list.near(x - 120, x + 120).some(o => Math.abs((o.y ?? 0) - out.y) < 60 && Math.abs(o.x - x) < (typeof gap === 'function' ? gap(o) : gap) && (!test || test(o)));
        if (kind) {
            if (near(World.structures, o => kind.wall && this.KINDS[o.kind].wall ? 22 : (kind.shelter || id === 'rack') || !kind.wall ? (this.KINDS[o.kind].w + w) / 2 - 6 : 12, o => !(kind.wall && this.KINDS[o.kind].shelter) && !(kind.shelter && this.KINDS[o.kind].wall))) no('Something stands here already.');
        } else if (id === 'chest' ? near(World.chests, 38) : near(World.campfires, 44)) no('Something stands here already.');
        if (far) no('That is too far away.');
        return out;
    },

    update(dt) {
        if (!this.active) return;
        const s = Seats.cur;
        if (s.keysJustPressed.Back || Player.isDead || Player.ride || Fishing.active) { this.stop(); return; }
        if (this.kind !== 'fix' && !Inventory.hasItem('hammer')) { this.stop(); return; }
        this.spot = this.aim();
    },

    // A click while something is chosen
    use(second) {
        const at = this.aim();
        if (Player.actionTimer > 0) return;
        if (this.kind === 'fix') {
            if (!at.ok) { Game.showMessage(at.why, 1.2); return; }
            if (second) this.takeDown(at.target); else this.mend(at.target);
            return;
        }
        if (second) { this.stop(); return; }
        const r = this.recipe;
        if (!at.ok) { Game.showMessage(at.why, 1.5); Sound.play('no'); return; }
        if (!Inventory.canAfford(r.cost)) { Game.showMessage('Not enough materials!', 1.5); this.stop(); return; }
        if (at.x !== Player.x) Player.facing = Math.sign(at.x - Player.x);
        Player.startAction({ cabin: 3, ice_hut: 2, wall_stone: 1.4 }[r.id] || 0.9, 'chopping', () => {
            if (!Inventory.canAfford(r.cost) || !this.place(r.id, at)) { Game.showMessage("Can't build here!", 1.5); return; }
            Inventory.payCost(r.cost);
            Inventory.damageItemById('hammer', 1);
            World.fx('build', at.x, at.y + 10);
            Quests.note('build', r.id, 1);
            if (!Inventory.canAfford(r.cost)) this.stop();
        }, () => { Sound.play('build', at.x); Effects.burst(at.x, at.y + 12, r.cost.rock && !r.cost.firewood ? '#a0a0a8' : '#c09060', 4, 70); });
    },

    place(id, at) {
        if (id === 'simple_bridge') return World.addBridge(at.at);
        if (id === 'ladder') return World.elevators.push({ x: at.x, y: at.y, h: at.h, built: true });
        if (id === 'chest') return World.addChest(at.x, at.y);
        if (id.startsWith('campfire')) {
            const f = World.addCampfire(at.x, at.y, id === 'campfire_blue');
            if (Inventory.hasItem('flint_steel')) { f.lit = true; f.fuel = 100; Inventory.damageItemById('flint_steel', 1); Sound.play('fire', at.x); }
            else Game.showMessage('Light it with Flint & Steel.', 2);
            return f;
        }
        const k = this.KINDS[id];
        return World.structures.push({ kind: id, x: at.x, y: at.y, hp: k.hp, maxHp: k.hp, under: Player.under, open: false, born: Survival.time });
    },

    mend(o) {
        const k = this.KINDS[o.kind];
        if (o.hp >= o.maxHp) { Game.showMessage(`${k.name}: as good as new.`, 1.2); return; }
        if (!Inventory.canAfford(k.mend)) { Game.showMessage(`Needs ${Object.keys(k.mend).map(m => `${k.mend[m]} ${Inventory.ITEMS[m].name}`)}.`, 1.5); return; }
        Player.startAction(0.5, 'chopping', () => {
            Inventory.payCost(k.mend);
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.34);
            World.fx('build', o.x, o.y + 20);
        }, () => Sound.play('build', o.x));
    },
    // Half of it comes back
    takeDown(o) {
        Player.startAction(0.8, 'chopping', () => {
            if (!World.structures.remove(o)) return;
            const cost = Crafting.recipes.find(r => r.id === o.kind).cost;
            for (const m in cost) { const n = Math.floor(cost[m] / 2 * (o.hp / o.maxHp)); if (n) Inventory.addItem(m, n); }
            for (let i = 0; i < (o.fish || 0); i++) Inventory.addItem('raw_fish', 1);
            World.fx('wood', o.x, o.y + 20);
        }, () => Sound.play('chop', o.x));
    },

    // A monster or a vehicle hits it. On the host.
    hit(o, much) {
        o.hp -= much;
        World.fx('wood', o.x, o.y + 24);
        if (o.hp > 0) return;
        World.structures.remove(o);
        World.fx('poof', o.x, o.y + 20);
        World.tell(`${this.KINDS[o.kind].name} was destroyed!`, 2, o.x);
    },

    // Racks dry fish, stakes sting. On the host.
    tick(dt) {
        for (const s of World.structures) {
            if (s.kind === 'post' && !s.under) Town.shoot(s, 88, 17, 1.6, 480, dt);
            if (s.kind !== 'rack' || !s.fish) continue;
            s._dry = (s._dry || 0) + dt;
            if (s._dry < 25) continue;
            s._dry = 0; s.fish--; s.done = (s.done || 0) + 1;
        }
    },

    // ---- drawing

    renderStructure(ctx, s, x, y) {
        const k = this.KINDS[s.kind], shake = s._hp > s.hp ? (s._shake = Survival.time + 0.25) : s._shake;
        s._hp = s.hp;
        const dx = shake > Survival.time ? Math.sin(Survival.time * 80) * 2 : 0;
        Assets.draw(ctx, s.kind === 'door' ? s.open ? 'door_open' : 'door_closed' : s.kind, x - k.w / 2 + dx, y - k.h + 2, k.w, k.h);
        if (s.kind === 'lamp') World.glow(ctx, x, y - 58, 34 + Math.sin(Survival.time * 3 + s.x), '255,200,110');
        if (s.kind === 'moon_lamp') World.glow(ctx, x, y - 58, 44 + Math.sin(Survival.time * 2 + s.x) * 2, '190,130,255');
        if (s.kind === 'rack') {
            for (let i = 0; i < Math.min(5, (s.fish || 0) + (s.done || 0)); i++) {
                ctx.save(); ctx.translate(x - 19 + i * 9.5, y - 27); ctx.rotate(Math.PI / 2 + Math.sin(Survival.time * 1.4 + i) * 0.08);
                Assets.draw(ctx, i < (s.done || 0) ? 'smoked_fish' : 'raw_fish', -8, -6, 16, 12); ctx.restore();
            }
        }
        if (s.hp < s.maxHp) World.bar(ctx, x, y - k.h - 8, 30, 4, s.hp / s.maxHp);
    },

    // The shape of what one is about to build
    render(ctx) {
        const at = this.active && this.spot;
        if (!at) return;
        const s = Game.worldToScreen(at.x, at.y);
        if (this.kind === 'fix') {
            if (!at.target) return;
            const k = this.KINDS[at.target.kind], t = Game.worldToScreen(at.target.x, at.target.y);
            ctx.strokeStyle = '#ffcc44'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
            ctx.strokeRect(t.x - k.w / 2 - 4, t.y - k.h - 3, k.w + 8, k.h + 7);
            ctx.setLineDash([]);
            return;
        }
        let [w, h] = this.pictureSize(this.kind);
        if (at.w) w = at.w;
        if (at.h) h = at.h;
        ctx.save();
        ctx.globalAlpha = 0.6 + Math.sin(Survival.time * 6) * 0.12;
        if (this.kind === 'ladder') for (let y = 0; y < h; y += 20) Assets.draw(ctx, 'ladder', s.x - 14, s.y - y - 20, 28, 20);
        else if (this.kind === 'simple_bridge') for (let x = 0; x < w; x += 160) Assets.draw(ctx, 'simple_bridge', s.x - w / 2 + x, s.y - 12, Math.min(160, w - x), 24);
        else Assets.draw(ctx, this.recipe.icon, s.x - w / 2, s.y - h + 2, w, h);
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = at.ok ? '#50ff70' : '#ff4040';
        ctx.fillRect(s.x - w / 2, s.y - h + 2, w, h);
        ctx.globalAlpha = 0.9;
        ctx.fillRect(s.x - w / 2, s.y + 3, w, 3);
        ctx.restore();
    }
};
