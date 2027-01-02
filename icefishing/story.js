// story.js — What happens, from the last town to the end of winter.
//
//   town   the Beacon holds a shield over the town, as long as it is fed
//   fall   it went out. Who crosses the line of the gates gets away, far to the west
//   road   from the summer back east, to what is left of the town
//   mine   those who are left live in the mine below it, and others are brought there
//
// East of the town the strongholds lie one behind the other. The boss of each
// keeps a moon: with its death the next one rises (stage). Behind the last one
// a gate leads to a new world, with all one carries (World.plus).
// All of it is one thing that everyone has, World.story[0].
const Story = {
    // What the Beacon gets out of a piece of each
    FEED: { firewood: 1, rock: 0.8, iron: 4, fuel: 8, moon_shard: 12, gem: 25, relic: 50 },
    camps: [],

    get s() { return World.story?.[0]; },
    get phase() { return this.s?.phase || 'town'; },
    // Those who got lost wait for someone once the town is gone
    get lostShown() { return this.phase === 'road' || this.phase === 'mine'; },

    generate() {
        const won = World.plus > 0;
        World.story.push({
            id: 'story', phase: won ? 'road' : 'town', stage: won ? 1 : 0, plus: World.plus, power: 100, reach: won ? 1 : 0, mineX: 0, mineY: 0,
            champ: 0, help: false, go: false, food: 0, saved: 0, won: false, creative: !Network.isClient && !!Menu.set.creative, ...Difficulty.clean(Menu.set.world)
        });
    },

    // The places on the way that are not of the town. Part of the world, so the same on each machine.
    land() {
        const T = World.TILE_SIZE, { FORT, CAMP } = Climate, y = x => World.getSurfaceY(x), rng = World.random(World.seed + 99);
        const fire = (id, x) => World.campfires.push({ id: 'fire_' + id, x, y: y(x), fuel: -1, lit: true, permanent: true });
        const tent = (id, x) => World.tents.push({ id: 'tent_' + id, x, y: y(x), durability: -1, permanent: true });
        const house = (kind, x) => World.buildings.push({ id: 'b_' + kind, kind, x, y: y(x), state: 'done', ready: 0, cash: 0 });
        const chest = (id, x, items, more = {}) => World.chests.push({ id: 'chest_' + id, x, y: y(x), inventory: items, ...more });
        const f = FORT * T, c = CAMP * T;
        house('fort', f - 200); house('market', f + 330);
        fire('fort', f + 90); tent('fort', f + 170); chest('fort', f - 560, Dungeons.loot(rng, 1.5), { loot: true });
        fire('camp', c + 40); tent('camp', c - 60);
        chest('camp', c - 130, [['axe'], ['fishing_rod'], ['scoop'], ['flint_steel'], ['hammer'], ['pickaxe'], ['bait', 10], ['firewood', 12], ['cooked_fish', 4], ['bandage', 2], ['torch']].map(a => Inventory.createItem(...a)).concat(new Array(29).fill(null)));
        // One wakes up at the nearest of these one has reached
        const traders = World.buildings.filter(b => b.kind === 'trader').map(b => b.x - 60);
        this.camps = [[f + 120, 'DESERT FORTRESS'], [c, 'SUMMER CAMP'], [traders[0], 'WESTERN POST'], [World.originX(), 'THE MINE'], ...traders.slice(1).map((x, i) => [x, `CAMP ${i + 1}`])].map(([x, name]) => ({ x, name }));
        for (let i = 700; i < 4650; i += 210) {
            const at = i + Math.floor(rng() * 120), col = World.columns[at];
            if (col.type === 'ground' && Math.abs(at - Climate.TOWN) > World.WALL + 20) World.people.push({ id: 'lost_' + at, x: at * T, y: y(at * T), look: Math.floor(rng() * 3) });
        }
        if (World.plus) this.wreck();
    },

    // ---- where one belongs

    camp(i) {
        const c = this.camps[i], s = this.s;
        return i === 3 ? { ...c, x: s.mineX, y: s.mineY, under: true } : { ...c, y: World.getSurfaceY(c.x), under: false };
    },
    reached() { return this.camps.map((c, i) => i).filter(i => this.s.reach & 1 << i); },
    home(x = Player.x) {
        const o = World.originX();
        if (this.phase === 'town') return { x: o + 40, y: World.getSurfaceY(o + 40), under: false, name: 'TOWN' };
        const l = this.reached().map(i => this.camp(i));
        return l.length ? l.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a) : this.camp(1);
    },
    // Puts whoever plays there
    place(i = 0, h = this.home()) {
        Player.x = h.x + i * 24; Player.vx = Player.vy = 0; Player.knock = 0;
        Player.under = h.under; Player.climbing = false; Player.grounded = true;
        Player.y = h.under ? h.y : World.getSurfaceY(Player.x);
        if (Player.state !== 'dying') Player.state = 'idle';
        const c = Seats.cur.camera;
        c.x = Player.x; c.y = Player.y;
    },
    // For money from one camp to the next
    rides(x) {
        return this.phase === 'town' || this.phase === 'fall' ? [] : this.reached().map(i => this.camp(i)).filter(c => Math.abs(c.x - x) > 1500).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, 5).map(c => {
            const money = 10 + Math.round(Math.abs(c.x - x) / World.TILE_SIZE / 100) * 5;
            return { icon: 'snowmobile', title: `A ride: ${c.name}  $${money}`, detail: `${Math.round(Math.abs(c.x - x) / World.TILE_SIZE)} m ${c.x < x ? 'west' : 'east'}. Your vehicles stay here.`, can: Inventory.hasItem('money', money), no: 'Not enough money.', act: () => { if (!Inventory.payCost({ money })) return; Game.closeMenus(); this.place(Seats.cur.i, c); Game.showMessage(`You are at: ${c.name}`, 3); } };
        });
    },

    // ---- the shield

    edge() { return World.WALL * World.TILE_SIZE + 20; },
    // Inside of the gates, before the fall
    within(x) { return this.phase === 'town' && Math.abs(x - World.originX()) < this.edge(); },
    // What a day takes out of the Beacon, in percent. Each day more.
    drain(day = Survival.dayCount) { return 20 * Math.pow(1.28, day - 1) * (0.5 + 0.5 * Difficulty.of('foe')); },
    // Something beats against the shield
    hit(n, x) {
        const s = this.s;
        s.power -= (n.big ? 0.35 : 0.045) * (Moons.now() ? 1.3 : 1);
        World.fx('shield', x, n.y + 24);
        if (!(this._warned > Survival.time)) { this._warned = Survival.time + 20; World.tell('They beat against the shield!', 2); }
    },
    feed(id, n) {
        n = Math.min(n, Creative.endless ? n : Inventory.countItem(id));
        if (n < 1 || !Inventory.payCost({ [id]: n })) return;
        this.s.power = Math.min(100, this.s.power + n * this.FEED[id]);
        const b = Town.get('beacon');
        World.fx('gold', b.x, b.y + 60);
        Quests.note('feed', 'beacon', n * this.FEED[id]);
    },
    // The menu at the Beacon
    open(b) {
        Board.open('The Beacon', 'Feed it, and its shield holds. Each day it needs more.', b.x, () => {
            const s = this.s, day = this.drain(), who = Moons.people(b), together = who.here >= who.all;
            return [
                { icon: 'torch', title: `Power ${Math.ceil(s.power)}%`, detail: `It burns ${Math.round(day)}% today, mostly at night. Tomorrow ${Math.round(day * 1.28)}%.`, info: true, good: s.power > 35 },
                ...Object.keys(this.FEED).filter(id => Inventory.hasItem(id)).slice(0, 6).map(id => {
                    const most = this.FEED[id] < 3 ? 10 : 1, n = Creative.endless ? most : Math.min(most, Inventory.countItem(id));
                    return { icon: id, title: `Feed ${n} ${Inventory.ITEMS[id].name}  +${Math.round(n * this.FEED[id])}%`, detail: `You have ${Inventory.countItem(id)}`, can: s.power < 99, no: 'It can not take more now.', act: () => this.feed(id, n) };
                }),
                { icon: 'snowmobile', title: 'LEAVE THE TOWN FOR GOOD', detail: together ? 'To the summer in the far west, with your vehicles.' : `Everyone has to be here: ${who.here}/${who.all}`, can: together, no: 'Call the others.', act: () => {
                    if (this._sure > Survival.time) { this.s.go = true; Game.closeMenus(); } else { this._sure = Survival.time + 6; Game.showMessage('There is no way back. Once more if you are sure.', 4); }
                } }
            ];
        });
    },

    update(dt) {
        const s = this.s, o = World.originX();
        Seats.each(seat => {
            const zone = Climate.zone(Player.x), was = seat._phase || s.phase, drives = !Player.ride || Vehicles.drives(Player.ride), far = Math.abs(Player.x - o);
            if (seat._zone && seat._zone !== zone && !Player.under) Game.showMessage(Climate.NAMES[zone], 3);
            seat._zone = zone; seat._phase = s.phase;
            if (s.phase === 'town') seat._fled = false;
            if (Player.isDead || seat._fled || !drives || seat.fresh && Network.isClient) return;
            if (s.phase === 'fall' && !Player.under && far > this.edge() + 30 && far < this.edge() + 4000 || s.phase === 'road' && (was === 'town' || was === 'fall')) this.flee(seat);
        });
        if (!Network.isHost) return;
        if (s.phase === 'town') {
            // Told to the others only now and then
            this._burnt = (this._burnt || 0) + (dt / Survival.dayLength * (Survival.fast ? 9 : 1) * this.drain() * (Survival.isNight ? 1.6 : 0.6) * (Moons.now() ? 1.4 : 1));
            if (this._burnt > 0.2) { s.power -= this._burnt; this._burnt = 0; }
            if (s.power > 100) s.power = 100;
            for (const at of [50, 25, 10]) if (s.power < at && !(this._low <= at)) { this._low = at; World.tell(`The Beacon is down to ${at}%! It needs wood, stone, iron...`, 5); }
            if (s.power > 55) this._low = 99;
            if (s.go) { this.bring(); this.fall(true); } else if (s.power <= 0) this.fall();
            return;
        }
        if (s.phase === 'fall') {
            this._since = (this._since || 0) + dt;
            if (this._since > 1 && !SpatialSyncDB.players.some(p => !p.dead && !p.away && Math.abs(p.x - o) < this.edge() + 30)) this.onRoad();
            return;
        }
        if (Game.tick % 20) return;
        const all = SpatialSyncDB.players.filter(p => !p.dead);
        this.camps.forEach((c, i) => {
            if (i === 3 || s.reach & 1 << i || !all.some(p => !p.under && Math.abs(p.x - c.x) < 350)) return;
            s.reach |= 1 << i;
            World.tell(`${c.name}: from now on you wake up here.`, 4);
        });
        if (s.phase === 'road') {
            const d = Dungeons.dungeons.find(d => d.home);
            if (all.some(p => p.under && p.x > d.x0 && p.x < d.x1 && p.y > d.parts[0].y0 && p.y < d.surfaceY - 100)) this.settle(d);
        }
    },

    // Far to the west, with what one carries and drives
    flee(seat) {
        const c = this.camp(1), v = Player.ride;
        seat._fled = true;
        Game.closeMenus(); Fishing.stopFishing(); Player.cancelAction();
        if (v) { v.x = c.x + 160 + seat.i * 110; v.y = World.getSurfaceY(v.x); v.vx = 0; Player.x = v.x; Player.y = v.y; seat.camera.x = v.x; seat.camera.y = v.y; }
        else this.place(seat.i, c);
        Game.showMessage('Days later, far in the west. It is warm here, and green. The way back leads east.', 9);
    },

    // ---- on the host

    // The Beacon is out. leave: they went before that.
    fall(leave = false) {
        const s = this.s, o = World.originX();
        s.stage = Math.max(1, s.stage); s.power = 0; s.go = s.help = false; s.reach |= 2;
        this._since = 0;
        this.wreck();
        for (const n of NPCs.entities.filter(n => n.raid)) NPCs.entities.remove(n);
        if (leave) { this.onRoad(); return; }
        s.phase = 'fall';
        World.fx('boom', Town.get('beacon').x, World.groundY(o) + 120);
        World.tell('THE BEACON IS OUT! The shield breaks. Run WEST, out through the gate!', 9);
        // From the east mostly, so that the way out is open
        for (let i = 0; i < 7 + Survival.dayCount; i++) { const x = o + (i % 4 ? 1 : -0.5) * (1100 + Math.random() * 2400); NPCs.spawn('zombie', x, World.getSurfaceY(x), { horde: true, aggro: true }); }
    },
    onRoad() {
        this.s.phase = 'road';
        for (const n of NPCs.entities.filter(n => n.horde)) NPCs.entities.remove(n);
        World.tell(`The town is lost. A new moon rises: the ${Moons.at(Moons.stage()).name}.`, 7);
    },
    // What stood there is burnt. What was put into chests waits for who comes back.
    wreck() {
        const o = World.originX(), a = o - this.edge() - 200, b = o + this.edge() + 200, up = e => e.y > World.groundY(e.x) - 40;
        for (const g of [...World.gates]) World.gates.remove(g);
        for (const col of ['campfires', 'tents', 'torches']) for (const e of World[col].near(a, b)) if (!e.dun && up(e)) World[col].remove(e);
        for (const h of World.buildings.near(a, b)) if (h.under) continue; else if (h.state === 'done') h.state = 'ruin'; else World.buildings.remove(h);
    },
    // The vehicles that stand in the town
    bring() {
        const c = this.camp(1);
        let i = 0;
        for (const v of World.vehicles) if (!v.riders.length && Math.abs(v.x - World.originX()) < this.edge() + 800) { v.x = c.x + 400 + 110 * i++; v.y = World.getSurfaceY(v.x); v.vx = 0; }
    },

    // ---- a new home

    // The people live on the upper floors of the mine, a house in each room that
    // has no ladder. The first ones are there already.
    settle(d) {
        const s = this.s, part = d.parts[0];
        Dungeons.empty(d, part);
        for (const n of NPCs.entities.filter(n => n.dun === d.id && n.y > part.y0)) NPCs.entities.remove(n);
        const rooms = d.rooms.filter(r => r.part === part), ladder = r => d.shafts.some(t => (t.top === r.y || t.bottom === r.y) && Math.abs(t.x - r.x) < 110), free = rooms.filter(r => !ladder(r)).sort((a, b) => b.y - a.y || Math.abs(a.x - d.worldX) - Math.abs(b.x - d.worldX));
        const fire = free.shift();
        World.campfires.push({ id: 'fire_mine', x: fire.x + 22, y: fire.y, fuel: -1, lit: true, permanent: true });
        World.tents.push({ id: 'tent_mine', x: fire.x - 30, y: fire.y, durability: -1, permanent: true });
        for (const r of rooms) World.torches.push({ id: 'torch_m' + r.id, x: r.x0 + 8, y: r.y + 30, fuel: -1, lit: true, permanent: true });
        Object.entries(Town.KINDS).filter(([, k]) => k.under).forEach(([kind, k], i) => { const r = free[i]; if (r) World.buildings.push({ id: 'b_' + kind, kind, x: r.x, y: r.y, under: true, state: k.built ? 'done' : 'plot', ready: 0, cash: 0 }); });
        s.mineX = fire.x; s.mineY = fire.y; s.food = 2; s.reach |= 8;
        s.phase = 'mine';
        Quests.tend();
        World.tell('"You... you came back." Those who are left hide here. Build the mine up, floor by floor, and bring the lost ones home.', 12);
    },
    // How many live with them. More only if there are houses.
    folk() { return this.phase === 'mine' ? Math.min(2 + this.s.saved, 2 + Town.homes() * 2) : 2 + Town.homes() * 2; },
    save(p) { Network.take(World.people, p, () => { this.s.saved += 1; Sound.play('good'); Quests.note('save', 'someone', 1); Game.showMessage(`"Thank you!" They go to the mine below the town.${this.phase === 'mine' && this.s.saved > Town.homes() * 2 ? ' But there is no house for them yet.' : ''}`, 4); }); },
    // Someone was kept down there
    freed(x) { this.s.saved += 1; World.tell('Someone was held here. They are free, and go to the mine below the town.', 4); Quests.note('save', 'someone', 1); },

    // The boss of a stronghold is dead
    held(d, r) {
        const s = this.s, k = d.hold;
        if (k < 3 && s.stage < k + 2) {
            const old = Moons.at(Moons.stage()).name;
            s.stage = k + 2;
            const what = Moons.NEW[s.stage];
            World.tell(`${d.name} has fallen! The ${old} is broken. But a ${Moons.at(Moons.stage()).name} rises...`, 8);
            Moons.then = { at: Survival.time + 8, text: `${what ? `You can now craft ${what}. ` : ''}Things can be tempered up to +${Moons.temper()}.${Moons.seals(s.stage)} The next stronghold stands open, ${Math.round((Climate.HOLDS[k + 1] - Climate.HOLDS[k]))} m farther east.` };
        } else if (k === 3 && !s.won) {
            s.won = true;
            World.buildings.push({ id: 'b_portal', kind: 'portal', x: r.x, y: r.y, under: true, state: 'done', ready: 0, cash: 0 });
            World.tell('THE WINTER IS BROKEN! Where the dragon lay a gate stands open. Behind it lies another world, and a harder one.', 12);
        }
    },

    // ---- and again

    gate(b) {
        Board.open('The Gate', `Another world. This would be your ${Moons.roman(World.plus + 2)}. journey.`, b.x, () => {
            const who = Moons.people(b), can = who.here >= who.all;
            return [
                { icon: 'relic', title: 'You keep what you carry', detail: 'And the vehicles that stand above, with what is in them.', info: true, good: true },
                { icon: 'moon_blade', title: 'All of it is harder there', detail: 'Stronger monsters, deeper dungeons, and better things in them.', info: true, good: false },
                { icon: 'torch', title: 'STEP THROUGH: NEW GAME +' + (World.plus + 1), detail: can ? 'You begin in the desert, in the far west.' : `Everyone has to be here: ${who.here}/${who.all}`, can: can && Network.isHost, no: Network.isHost ? 'Call the others.' : 'The host has to do this.', act: () => this.again() }
            ];
        });
    },
    again() {
        Game.closeMenus();
        const seats = Save.seats().map(s => ({ ...s, dead: true })), at = World.originX();
        const vehicles = World.vehicles.map(v => SpatialSyncDB.plain(v)).sort((a, b) => Math.abs(b.x - at) - Math.abs(a.x - at)).slice(0, 8);
        const next = { seed: (Math.random() * 100000 | 0) + 1, plus: World.plus + 1, seats, vehicles, creative: this.s.creative, world: null };
        Menu.set.players = Seats.list.length;
        // Not in the middle of a picture
        setTimeout(() => { Save.clear(); Game.startNewGame(next); Save.write(); }, 0);
    },
    // In the new world
    arrive(saved) {
        this.s.creative = !!saved.creative;
        const c = this.camp(0);
        (saved.vehicles || []).forEach((v, i) => { const x = c.x + 320 + 120 * i; World.vehicles.push({ ...v, x, y: World.getSurfaceY(x), vx: 0, vy: 0, riders: [] }); });
    },

    // ---- drawing

    // Two curtains of light, where the shield meets the ground
    renderShield(ctx, view) {
        if (this.phase !== 'town' || Player.under) return;
        const k = Math.max(0, this.s.power) / 100;
        for (const side of [-1, 1]) {
            const x = World.originX() + side * (this.edge() + 10), s = Game.worldToScreen(x, World.groundY(x));
            if (s.x < -200 || s.x > view.width + 200) continue;
            const a = (0.16 + 0.3 * k) * (k < 0.25 ? 0.6 + 0.4 * Math.sin(Survival.time * 9) : 0.9 + 0.1 * Math.sin(Survival.time * 2)), g = ctx.createLinearGradient(s.x - side * 90, 0, s.x + side * 6, 0);
            g.addColorStop(0, 'rgba(120,210,255,0)'); g.addColorStop(0.9, `rgba(130,215,255,${a})`); g.addColorStop(1, `rgba(220,245,255,${Math.min(1, a * 1.8)})`);
            ctx.fillStyle = g; ctx.fillRect(Math.min(s.x - side * 90, s.x + side * 6), 0, 96, s.y + 4);
        }
    }
};
