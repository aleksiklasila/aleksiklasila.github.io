// town.js — The town around the campfire, which grows, and the trading posts
const Town = {
    // w h: as it is drawn. at: columns from the middle. built: from the beginning.
    KINDS: {
        shop: { name: 'Fishing Shop', w: 140, h: 96, at: -8.5, built: true },
        repair_shop: { name: 'Repair Station', w: 130, h: 108, at: 9, built: true },
        town_hall: { name: 'Town Hall', w: 170, h: 172, at: 15, built: true },
        house_0: { name: 'House', w: 110, h: 98, at: -13, built: true, home: true },
        inn: { name: 'Inn', w: 150, h: 136, at: -17.5, cost: { money: 180, firewood: 25 }, about: 'A warm bed, hot meals and rumours.' },
        garage: { name: 'Garage', w: 150, h: 112, at: -22.5, cost: { money: 220, firewood: 20, rock: 10 }, about: 'Sleds, snowmobiles and a snowcat.' },
        house_1: { name: 'House', w: 110, h: 98, at: -27, home: true, cost: { money: 150, firewood: 20 }, about: 'More people, who pay $30 each day.' },
        watchtower: { name: 'Watchtower', w: 70, h: 176, at: -31, cost: { money: 200, firewood: 20, rock: 25 }, about: 'Shoots at whatever comes near the town.' },
        outfitter: { name: 'Outfitter', w: 136, h: 108, at: 20, cost: { money: 260, firewood: 20, rock: 15 }, about: 'Coats, swords and bandages.' },
        smokehouse: { name: 'Smokehouse', w: 96, h: 104, at: 23.8, cost: { money: 120, firewood: 15, rock: 10 }, about: 'Turns raw fish into smoked fish.' },
        house_2: { name: 'House', w: 110, h: 98, at: 27.4, home: true, cost: { money: 220, firewood: 25, rock: 10 }, about: 'More people, who pay $30 each day.' },
        beacon: { name: 'The Beacon', w: 80, h: 190, at: 5.9, built: true },
        trader: { name: 'Trading Post', w: 130, h: 110, built: true, away: true },
        // Below the ground, once the town is gone. role: what it is like, pic: how it looks
        m_hall: { name: 'Refuge Hall', role: 'hall', pic: 'town_hall', w: 112, h: 113, built: true, away: true, under: true },
        m_home_0: { name: 'Dwelling', pic: 'house_0', w: 100, h: 89, home: true, away: true, under: true, cost: { money: 120, firewood: 20 }, about: 'Room for two more, who pay if they have food.' },
        m_work: { name: 'Workshop', role: 'repair_shop', pic: 'repair_shop', w: 108, h: 90, away: true, under: true, cost: { money: 120, firewood: 15, rock: 20 }, about: 'Repairs and tempers.' },
        m_store: { name: 'Mine Store', role: 'm_store', pic: 'shop', w: 112, h: 77, away: true, under: true, cost: { money: 150, firewood: 20 }, about: 'Buys and sells.' },
        m_inn: { name: 'Mine Inn', role: 'inn', pic: 'inn', w: 110, h: 100, away: true, under: true, cost: { money: 180, firewood: 25 }, about: 'A bed and hot meals. But no water: that is above.' },
        m_home_1: { name: 'Dwelling', pic: 'house_1', w: 100, h: 89, home: true, away: true, under: true, cost: { money: 180, firewood: 20, rock: 10 }, about: 'Room for two more, who pay if they have food.' },
        m_garage: { name: 'Mine Garage', role: 'garage', pic: 'garage', w: 112, h: 84, away: true, under: true, cost: { money: 220, firewood: 20, iron: 6 }, about: 'Vehicles, and someone who fetches them.' },
        m_home_2: { name: 'Dwelling', pic: 'house_2', w: 100, h: 89, home: true, away: true, under: true, cost: { money: 240, firewood: 25, rock: 15 }, about: 'Room for two more, who pay if they have food.' }
    },
    WORK: 25, // Seconds until something is built

    generate(ogX, outposts) {
        const T = World.TILE_SIZE, put = (id, kind, x) => World.buildings.push({ id, kind, x, y: World.groundY(x), state: this.KINDS[kind].built ? 'done' : 'plot', ready: 0, cash: 0 });
        for (const kind in this.KINDS) if (!this.KINDS[kind].away) put('b_' + kind, kind, ogX + this.KINDS[kind].at * T);
        outposts.forEach((x, i) => {
            put('b_trader' + i, 'trader', x);
            World.campfires.push({ id: 'fire_t' + i, x: x + 110, y: World.getSurfaceY(x + 110), fuel: -1, lit: true, permanent: true });
            World.tents.push({ id: 'tent_t' + i, x: x - 120, y: World.getSurfaceY(x - 120), durability: -1, permanent: true });
        });
    },

    get(kind) { return World.buildings.byId('b_' + kind); },
    has(kind) { return this.get(kind)?.state === 'done'; },
    homes() { return World.buildings.filter(b => this.KINDS[b.kind].home && b.state === 'done').length; },
    role(b) { return this.KINDS[b.kind].role || (b.kind === 'town_hall' ? 'hall' : b.kind); },
    // As it is drawn. In the mine the Beacon is smaller.
    size(b) { const k = this.KINDS[b.kind], n = b.kind === 'beacon' && b.under ? 0.66 : 1; return [k.w * n, k.h * n]; },
    // Where a building is or will be
    taken(x, w, under = false) { return World.buildings.near(x - 200, x + 200).some(b => !!b.under === under && b.state !== 'ruin' && Math.abs(b.x - x) < (this.KINDS[b.kind].w + w) / 2 - 8); },

    offers(add) {
        for (const b of World.buildings.near(Player.x - 100, Player.x + 100)) {
            if (!!b.under !== Player.under || b.state === 'ruin') continue;
            const k = this.KINDS[b.kind], role = this.role(b), at = { x: b.x, y: b.y }, more = { last: 14 }, reach = Math.max(46, k.w / 2 - 4);
            if (b.kind === 'beacon' && b.state !== 'work') add(at, 46, 60, 90, 'The Beacon', () => Moons.open(b), more);
            else if (b.state === 'plot') add(at, 46, 60, 60, `Build here: ${k.name}`, () => this.plan(b), more);
            else if (b.state === 'work') add(at, reach, k.w, 70, `${k.name}: ${Math.max(1, Math.ceil(b.ready - Survival.time))} s to go`, () => { }, more);
            else if (!k.home && b.kind !== 'watchtower') add(at, reach, k.w, k.h, role === 'hall' ? `${k.name}${b.cash ? ` ($${b.cash} for you)` : ''}` : `Enter: ${k.name}`, () => this.enter(b), more);
        }
    },

    plan(b) {
        const k = this.KINDS[b.kind];
        Board.open(k.name, k.about, b.x, () => [
            ...Object.keys(k.cost).map(id => { const have = Inventory.countItem(id), n = k.cost[id]; return { icon: id, title: `${n} ${Inventory.ITEMS[id].name}`, detail: `You have ${have}`, good: have >= n, info: true }; }),
            { icon: 'hammer', title: 'BUILD IT', detail: Inventory.canAfford(k.cost) ? 'All of it is here.' : 'Something is missing.', can: Inventory.canAfford(k.cost), act: () => {
                if (b.state !== 'plot' || !Inventory.payCost(k.cost)) return;
                b.ready = Survival.time + this.WORK;
                b.state = 'work';
                Game.closeMenus();
                World.fx('build', b.x, b.y + 20);
                World.tell(`The town builds: ${k.name}!`, 3);
            } }
        ]);
    },

    enter(b) {
        const pay = (money, f) => { if (!Inventory.payCost({ money })) { Game.showMessage(`Not enough money! Need $${money}`, 1.5); Sound.play('no'); return; } Sound.play('coin'); f(); };
        const rich = n => Inventory.hasItem('money', n), up = (k, n) => { Player.stats[k] = Math.min(100, Player.stats[k] + n); };
        const k = this.KINDS[b.kind], role = this.role(b), mine = !!b.under;
        switch (role) {
            case 'shop': case 'outfitter': case 'm_store': Shop.open(role, b.x); break;
            case 'trader': Board.open('TRADING POST', 'Far from the town, and glad about each guest.', b.x, () => [
                { icon: 'money', title: 'Trade', detail: 'Pays the full price', can: true, act: () => { Board.close(); Shop.open('trader', b.x); } },
                { icon: 'hammer', title: 'Repair and temper', detail: 'As in the town', can: true, act: () => { Board.close(); RepairShop.open(b.x); } },
                { icon: 'cooked_fish_large', title: 'Soup  $12', detail: '+45 hunger, +30 thirst, +30 warmth', can: rich(12), act: () => pay(12, () => { up('hunger', 45); up('thirst', 30); up('warmth', 30); Sound.play('eat'); Game.showMessage('That was good!', 1.5); }) }
            ]); break;
            case 'repair_shop': RepairShop.open(b.x); break;
            case 'inn': Board.open(k.name, mine ? 'It is warm down here, but dry.' : 'Come in, it is cold outside.', b.x, () => [
                { icon: 'tent', title: 'A warm bed  $15', detail: 'Full sleep and warmth, and 50 health', can: rich(15), act: () => pay(15, () => { up('sleep', 100); up('warmth', 100); up('health', 50); Game.closeMenus(); Game.showMessage('You feel like new.', 2); }) },
                { icon: 'cooked_fish_large', title: 'Hot meal  $12', detail: mine ? '+55 hunger, +30 warmth. Water is above.' : '+55 hunger, +40 thirst, +30 warmth', can: rich(12), act: () => pay(12, () => { up('hunger', 55); if (!mine) up('thirst', 40); up('warmth', 30); Sound.play('eat'); Game.showMessage('That was good!', 1.5); }) },
                { icon: 'key', title: 'Listen to rumours  $5', detail: 'Where things may be found', can: rich(5), act: () => pay(5, () => this.rumour()) }
            ]); break;
            case 'garage': { const out = mine ? World.originX() + 90 : b.x + 60; Board.open(k.name, mine ? 'Everything that slides. It waits above, at the entrance.' : 'Everything that slides.', b.x, () => [
                ...Object.entries(Vehicles.KINDS).map(([kind, k]) => ({ icon: kind, title: `${k.name}  $${k.price}`, detail: k.about, can: rich(k.price), act: () => pay(k.price, () => { Vehicles.add(kind, out + Math.random() * 50); Game.closeMenus(); Quests.note('buy', 'vehicle', 1); World.fx('gold', b.x + 80, b.y + 20); Game.showMessage(`Your ${k.name.toLowerCase()} stands outside.`, 3); }) })),
                { icon: 'fuel', title: 'Can of fuel  $30', detail: `You have ${Inventory.countItem('fuel')}`, can: rich(30), act: () => pay(30, () => Inventory.addItem('fuel', 1)) },
                { icon: 'snowmobile', title: 'Fetch my vehicles  $20', detail: 'Brings back what stands around far away', can: rich(20) && World.vehicles.some(v => !v.riders.length && Math.abs(v.x - b.x) > 1500), act: () => pay(20, () => { let i = 0; for (const v of World.vehicles) if (!v.riders.length && Math.abs(v.x - b.x) > 1500) { v.x = out + 60 * i++; v.y = World.getSurfaceY(v.x); v.vx = 0; } Game.closeMenus(); Game.showMessage('They stand outside.', 2); }) }
            ]); } break;
            case 'smokehouse': Board.open('SMOKEHOUSE', 'Smoked fish keeps, heals and sells well.', b.x, () => {
                const s = Inventory.countItem('raw_fish'), l = Inventory.countItem('raw_fish_large'), wood = Inventory.countItem('firewood'), row = (id, n, gives) => ({ icon: id, title: `Smoke ${Math.min(n, wood) || 'a'} ${Inventory.ITEMS[id].name}`, detail: `1 wood each, gives ${gives} smoked fish each. You have ${n}.`, can: n > 0 && wood > 0, act: () => { const m = Math.min(n, wood); Inventory.payCost({ [id]: m, firewood: m }); Inventory.addItem('smoked_fish', m * gives); Sound.play('fire'); Quests.note('smoke', 'fish', m); } });
                return [row('raw_fish', s, 1), row('raw_fish_large', l, 2)];
            }); break;
            case 'hall': Board.open(k.name, `${2 + this.homes() * 2} people live here. ${World.buildings.filter(b => b.state === 'plot').length} plots wait to be built on.`, b.x, () => [
                { icon: 'money', title: b.cash ? `Take the rent  $${b.cash}` : 'Rent', detail: this.about(), can: b.cash > 0, act: () => { const n = b.cash; b.cash = 0; Inventory.addItem('money', n); World.fx('gold', b.x, b.y + 20); } },
                ...(mine ? [this.kitchen()] : this.helpers()),
                ...Quests.rows()
            ]); break;
        }
    },

    rumour() {
        const mine = Story.phase === 'mine', way = x => Math.abs(x - World.originX()) < 200 ? 'right below us' : `${Math.round(Math.abs(x - World.originX()) / World.TILE_SIZE)} m ${x < World.originX() ? 'west' : 'east'} of ${mine ? 'here' : 'the town'}`;
        const deep = Dungeons.deep().sort((a, b) => Math.abs(a.worldX - World.originX()) - Math.abs(b.worldX - World.originX())).slice(0, 3);
        const l = [
            ...deep.map(d => `"The seal in ${d.name} can be broken now. It lies ${way(d.worldX)}, and more is behind it."`),
            ...(mine ? ['"Go up when it is quiet. Come down when they stir."', '"There is no water here. Drill a hole above, and bring fish for the hall."', '"Your fires above burn down while you sleep here."'] : []),
            ...Dungeons.dungeons.filter(d => !d.home && !Dungeons.state(d).cleared).sort((a, b) => a.level - b.level).slice(0, 4).map(d => `"${d.name} lies ${way(d.worldX)}. ${d.level < 1.5 ? 'Not too bad for a start.' : 'Take a sword with you.'}"`),
            ...World.buildings.filter(b => b.kind === 'trader').map(b => `"A trader camps ${way(b.x)}. Pays the full price."`),
            '"The Frost King leaps. Do not stand on the ground when he lands!"', '"The Pit Brute? Let it run into the wall, then strike."', '"The Bone Lord throws far. Up close it cannot."', '"Not every chest down there is a chest."', '"Stone that walks laughs at a sword. My brother took his pickaxe to it."', '"An ironclad has no iron on its back."', '"Under the worst moons something shines below the ice. It closes wounds."', '"Burbot wakes when the others sleep."', '"The old pike keeps far from people, and lies deep."', '"The great bat comes down where you stood."', '"Struck, the lost miner is behind you."', '"Ore glitters below. A pickaxe digs through anything but the deepest rock."', '"Moon Shards and relics feed the Beacon. But each moon it breaks calls a worse one."', `"The ${Moons.at(Moons.stage()).name}? ${Moons.at(Moons.stage()).about}"`
        ];
        Game.showMessage(l[Math.floor(Math.random() * l.length)], 7);
    },

    // ---- on the host

    rent() { return Difficulty.pay((this.homes() * 30 + 10) * (1 + Moons.stage() * 0.4)); },
    fee() { return Math.ceil(this.rent() / 2); },
    about() {
        const s = Story.s, r = this.rent();
        if (Story.phase === 'mine') return `$${r} each morning, as long as there is food`;
        if (Difficulty.safe) return `$${r} come in each morning`;
        return s.breach && s.breach === Moons.evening() && Survival.isNight ? 'They got in. Nothing comes in this morning.' : `$${r} in the morning${s.help ? `, half for the helpers` : ''}, if nobody gets in here`;
    },
    // They hold the gates until the first fire, then they only keep the fires, then none come
    helpers() {
        const s = Story.s, stage = Moons.stage(), set = on => { s.help = on; Sound.play('coin'); Game.showMessage(on ? 'They begin at dusk.' : 'They stay at home.', 2); };
        if (stage > 1) return [{ icon: 'torch', title: 'No one helps you any more', detail: '"Look after your own gates!"', info: true }];
        return [{ icon: 'torch', title: s.help ? 'Send the helpers home' : 'Hire helpers for the nights', detail: `Half of the rent ($${this.fee()}). ${stage ? 'They only keep the fires burning: no help under a moon.' : 'They keep the fires, close the gates and shoot.'}`, can: true, act: () => set(!s.help) }];
    },
    // Who lives in the mine eats
    eats() { return 1 + this.homes(); },
    kitchen() {
        const s = Story.s, a = Inventory.countItem('raw_fish'), b = Inventory.countItem('raw_fish_large');
        return { icon: 'raw_fish', title: `Food for ${s.food} meals: they eat ${this.eats()} a day`, detail: a + b ? `Give ${a + b} raw fish (a large one is two meals)` : 'Bring raw fish. Without food they pay nothing.', can: a + b > 0, no: 'You have no raw fish.', act: () => { Inventory.removeItem('raw_fish', a); Inventory.removeItem('raw_fish_large', b); s.food += a + 2 * b; Sound.play('good'); Game.showMessage('They thank you.', 2); } };
    },
    dawn() {
        const s = Story.s;
        Quests.tend();
        if (Story.phase === 'town') {
            const hall = this.get('town_hall'), lost = !Difficulty.safe && s.breach === Moons.evening();
            hall.cash = Math.max(0, Math.min(1800, hall.cash + (lost ? 0 : this.rent()) - (s.help ? this.fee() : 0)));
            for (const g of World.gates) if (s.help && g.durability > 0) g.open = true;
            if (Moons.stage() === 2) Story.exile();
        } else if (Story.phase === 'mine') {
            const hall = this.get('m_hall'), n = this.eats();
            if (s.food >= n) { s.food -= n; hall.cash = Math.min(1800, hall.cash + this.rent()); } else World.tell('The people in the mine are hungry. They need fish.', 4);
        }
    },

    // ---- what comes for the town each night

    // Nobody guards it, so that someone has to
    watch() { return Story.phase === 'town' && Survival.isNight && !Difficulty.safe && !this.warded() && !(Story.s.help && !Moons.stage()) && Story.s.breach !== Moons.evening(); },
    // On a common night a fire at each gate is enough
    warded() { return !Moons.now() && World.campfires.filter(f => f.gate && f.lit).length > 1; },
    breached(n) {
        const s = Story.s;
        World.fx('poof', n.x, n.y + 10);
        if (!n.big) NPCs.entities.remove(n); else n.raid = false;
        if (s.breach === Moons.evening()) return;
        s.breach = Moons.evening();
        World.tell(Difficulty.safe ? 'A monster was in the Town Hall!' : 'They got into the Town Hall! No rent this morning.', 5);
        // They have what they came for
        for (const o of NPCs.entities.filter(o => o.raid && !o.big)) { World.fx('poof', o.x, o.y + 10); NPCs.entities.remove(o); }
    },
    siege(dt) {
        const s = Story.s, t = Survival.timeOfDay, stage = Moons.stage(), moon = Moons.now();
        if (!Survival.isNight) { this._dusk = false; this._raid = 4; return; }
        const gates = [...World.gates], fires = World.campfires.filter(f => f.gate);
        if (s.help && stage < 2) {
            if (!this._dusk) { this._dusk = true; for (const g of gates) if (g.durability > 0) g.open = false; }
            for (const f of fires) { if (!f.lit) { f.lit = true; f.fuel = 100; } else if (f.fuel < 40) f.fuel = 100; }
            if (!stage) for (const g of gates) { if (g.durability < g.maxDurability) { g.durability = Math.min(g.maxDurability, g.durability + 4 * dt); if (!(g.durability < 20) && g.open && g._broke) { g._broke = false; g.open = false; } } if (g.durability <= 0) g._broke = true; this.shoot(g, 110, 42, 0.8, 620, dt, n => !n.big); }
        }
        if (Survival.fast || s.breach === Moons.evening() || t > 0.11 && t < 0.5) return;
        if ((this._raid -= dt) > 0 || NPCs.entities.filter(n => n.raid).length >= 20) return;
        const many = (3 + Math.min(12, Survival.dayCount) * 0.7 + stage * 3) * (0.5 + 0.5 * Difficulty.of('foe')) * (moon ? 1.5 : 0.5);
        this._raid = 90 / many * (0.6 + Math.random() * 0.8);
        // As far out as there is no open water between
        const side = Math.random() < 0.5 ? 1 : -1, from = World.originX() + side * (World.TOWN - 1) * World.TILE_SIZE;
        let far = 0;
        while (far < 560 && !World.isOpenWater(from + side * (far + 80))) far += 40;
        const kinds = moon ? moon.comes : ['zombie'], type = kinds[Math.floor(Math.random() * kinds.length)], x = from + side * far;
        NPCs.spawn(type, x, World.getSurfaceY(x), { raid: true, moon: !!moon, immuneToBlue: !!moon && Math.random() < Math.min(0.5, 0.1 + 0.01 * Survival.dayCount) });
    },
    update(dt) {
        if (!Network.isHost) return;
        Moons.update();
        if (Story.phase === 'town') this.siege(dt);
        for (const b of World.buildings) {
            if (b.state === 'work' && Survival.time >= b.ready) {
                b.state = 'done';
                World.fx('build', b.x, b.y + 30);
                World.fx('gold', b.x, b.y + 60);
                if (b.kind === 'beacon') Moons.broken(b); else World.tell(`${this.KINDS[b.kind].name} is ready!`, 4);
                Sound.play('good', b.x);
                Quests.note('build', 'town', 1);
            }
            if (b.kind !== 'watchtower' || b.state !== 'done') continue;
            this.shoot(b, 140, 20, 1.5, 640, dt);
        }
    },
    // A tower, which gets better along with what it shoots at
    shoot(b, up, much, wait, near, dt, test = null) {
        b._wait = (b._wait || 0) - dt;
        if (b._wait > 0) return;
        b._wait = 0.5;
        let best = null;
        for (const n of NPCs.entities) { const d = Math.abs(n.x - b.x); if (!n.under && n.hp > 0 && d < near && (n.type !== 'polar_bear' || n.aggro || n.moon) && (!test || test(n))) { near = d; best = n; } }
        if (!best) return;
        b._wait = wait;
        const dx = best.x - b.x, dy = best.y + 25 - (b.y + up), l = Math.hypot(dx, dy) || 1, life = l / 1100;
        World.fx('arrow', b.x, b.y + up, { vx: dx / l * 1100, vy: dy / l * 1100, life });
        NPCs.hurt(best, much * (1 + 0.25 * Moons.stage()), 0, false);
    },

    // ---- drawing

    render(ctx, x0, x1) {
        const night = Survival.isDark;
        for (const b of World.buildings.near(x0 - 60, x1 + 60)) {
            const k = this.KINDS[b.kind], { x, y } = Game.worldToScreen(b.x, b.y), [w, h] = this.size(b), pic = (k.pic || b.kind) + (b.under ? '~bare' : '');
            if (b.under && Math.abs(b.y - Game.viewY()) > 900) continue;
            if (b.state === 'ruin') { this.renderRuin(ctx, b, x, y, w, h, pic); continue; }
            if (b.state === 'plot') {
                Assets.draw(ctx, 'plot', x - 17, y - 38, 34, 40);
                // Four pegs show how much room it takes
                ctx.fillStyle = '#7a5030';
                for (const dx of [-k.w / 2 + 4, k.w / 2 - 4]) { const p = Game.worldToScreen(b.x + dx, b.under ? b.y : World.groundY(b.x + dx)); ctx.fillRect(p.x - 2, p.y - 9, 4, 10); }
                continue;
            }
            if (b.state === 'work') {
                // It grows behind the scaffold
                const t = b.level ? 1 : Math.max(0, Math.min(1, 1 - (b.ready - Survival.time) / this.WORK)), up = h * t;
                ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y - up, w, up + 4); ctx.clip();
                Assets.draw(ctx, pic, x - w / 2, y - h + 3, w, h); ctx.restore();
                for (let up = 0; up < h - 20; up += 68) Assets.draw(ctx, 'scaffold', x - w / 2 - 6, y - up - 68, w + 12, 70);
                if (Math.random() < 0.04) { Effects.burst(b.x + (Math.random() - 0.5) * k.w, b.y + up, '#c09060', 2, 60); Sound.play('build', b.x); }
                continue;
            }
            Assets.draw(ctx, pic, x - w / 2, y - h + 4, w, h);
            if (!b.under) if (b.kind === 'inn' || b.kind === 'smokehouse' || k.home) if (Math.random() < 0.02) Effects.puff(b.x + k.w * 0.24, b.y + k.h - 4, 6, 7, '#c8ccd4');
            if (b.kind === 'beacon' && !b.level) { } else if (b.kind === 'beacon') World.glow(ctx, x, y - h + 14, 70 + Math.sin(Survival.time * 2) * 8, '150,225,255');
            else if ((night || b.under) && b.kind !== 'watchtower') World.glow(ctx, x, y - h * 0.3, w * 0.5, '255,190,90');
        }
        this.folk(ctx, x0, x1);
    },

    // What is left of a house: the lower half, burnt, with snow on it
    renderRuin(ctx, b, x, y, w, h, pic) {
        const top = i => h * (0.34 + 0.2 * Math.abs(Math.sin(b.x * 0.013 + i * 2.1)));
        ctx.save(); ctx.beginPath(); ctx.moveTo(x - w / 2, y + 4);
        for (let i = 0; i <= 8; i++) ctx.lineTo(x - w / 2 + w * i / 8, y - top(i));
        ctx.lineTo(x + w / 2, y + 4); ctx.clip();
        Assets.draw(ctx, pic, x - w / 2, y - h + 4, w, h);
        ctx.fillStyle = 'rgba(14,10,12,0.72)'; ctx.fillRect(x - w / 2, y - h, w, h + 4);
        ctx.restore();
        ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.ellipse(x - w * 0.2, y + 2, w * 0.22, 6, 0, Math.PI, 0); ctx.ellipse(x + w * 0.28, y + 2, w * 0.18, 5, 0, Math.PI, 0); ctx.fill();
        if (Math.random() < 0.02) Effects.puff(b.x + (Math.random() - 0.5) * w * 0.6, b.y + h * 0.4, 6, 9, '#50484c');
    },

    // By how often the Beacon was lit. The last ones live in the mine.
    SAYS: [
        ['Cold today, is it not?', 'The ice holds. Mostly.', 'My cousin went into the mine...', 'Stay near the fire at night.', 'Have you been to the Town Hall?', 'A bear ate my lunch once.', 'We could use an inn!', 'Every third night, stay awake.', 'Fish bite best below.'],
        ['That fire of yours... did it help?', 'The moon looks wrong since then.', 'I will not stand at the gate again.', 'My brother says it is your fault.', 'We break one moon, a worse one comes.', 'You should not light it again.'],
        ['You did this!', 'Go away!', 'You call them, with that fire!', 'We were fine before you came.', 'Stay away!', 'Not one more fire!'],
        ['We should not have sent you away.', 'Is it still dark up there?', 'I hear water, but there is none.', 'You brought fish? Bless you.', 'The seals below... they glow.', 'My house was the one with the blue door.', 'Do not let the food run out.']
    ],
    // People walk about by day. Where they are only depends on the time.
    folk(ctx, x0, x1) {
        const below = Story.phase === 'mine', s = Story.s;
        if (Story.phase === 'ruin' || below !== Player.under || !below && (Survival.isNight || Survival.stormActive)) return;
        const mid = below ? s.mineX : World.originX(), wide = below ? 420 : 1000, says = this.SAYS[below ? 3 : Math.min(2, Moons.stage())];
        if (x1 < mid - wide - 500 || x0 > mid + wide + 500) return;
        const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
        for (let i = 0; i < 2 + this.homes() * 2; i++) {
            const t = Survival.time / 16 + i * 0.37, k = Math.floor(t), a = (rnd(i, k) * 2 - 1) * wide, b = (rnd(i, k + 1) * 2 - 1) * wide, need = Math.min(0.95, Math.abs(b - a) / (62 * 16)), f = t - k, walks = f < need;
            // Too far for one go: they take what they can
            const to = Math.abs(b - a) > 62 * 16 * 0.95 ? b : b, x = mid + a + (to - a) * Math.min(1, f / need);
            if (x < x0 || x > x1) continue;
            const s = Game.worldToScreen(x, below ? Story.s.mineY : World.getSurfaceY(x)), frame = walks ? Math.floor(Survival.time * 7 + i) % 6 : 0;
            ctx.save(); ctx.translate(s.x, s.y); ctx.scale(b > a ? 1 : -1, 1);
            Assets.draw(ctx, (walks ? 'player_walk_' : 'player_idle_') + (4 + i % 3), -19, -54, 38, 54, frame);
            ctx.restore();
            if (!walks && Math.abs(Player.x - x) < 70) {
                const text = says[(i * 3 + k) % says.length];
                ctx.font = '11px monospace';
                const w = ctx.measureText(text).width + 14;
                ctx.fillStyle = 'rgba(240,244,250,0.92)'; ctx.fillRect(s.x - w / 2, s.y - 84, w, 19); ctx.fillRect(s.x - 3, s.y - 66, 6, 5);
                ctx.fillStyle = '#203040'; ctx.textAlign = 'center'; ctx.fillText(text, s.x, s.y - 70); ctx.textAlign = 'left';
            }
        }
    }
};

// A menu of lines, for each place where one talks to someone
let Board = {
    isOpen: false,
    rowsOf: null,
    ui: { x: 0, y: 0, w: 0, h: 0, rows: [] },
    ROW: 44,

    init() { this.isOpen = false; },
    open(title, about, at, rowsOf) {
        Object.assign(this, { title, about, at, rowsOf, isOpen: true });
        Seats.cur.focus = null;
        Sound.play('door', at);
    },
    close() { this.isOpen = false; },
    move(by) { },

    handleMouseDown(x, y) {
        const row = this.ui.rows.find(r => UIMenu.inside(r, x, y));
        if (row) { if (row.can) row.act(); else if (!row.info) { Sound.play('no'); Game.showMessage(row.no || 'That is not possible now.', 1.5); } return; }
        if (!UIMenu.inside(this.ui, x, y)) this.close();
    },
    spots() { return this.ui.rows.map((r, i) => UIMenu.spot('row' + i, r, { first: !!r.can && !this.ui.rows.slice(0, i).some(o => o.can) })); },

    render(ctx, canvasW, canvasH) {
        if (!this.isOpen) return;
        const rows = this.rowsOf(), w = 560, h = 82 + rows.length * this.ROW, x = (canvasW - w) / 2, y = Math.max(8, (canvasH - 70 - h) / 2);
        Object.assign(this.ui, { x, y, w, h });
        ctx.fillStyle = UIMenu.colors.bg; ctx.strokeStyle = UIMenu.colors.border; ctx.lineWidth = 3;
        ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
        ctx.textAlign = 'center';
        ctx.fillStyle = UIMenu.colors.title; ctx.font = 'bold 20px monospace'; ctx.fillText(this.title.toUpperCase(), x + w / 2, y + 28);
        ctx.fillStyle = '#9ab0c8'; ctx.font = '12px monospace'; ctx.fillText(this.about, x + w / 2, y + 50);
        ctx.textAlign = 'left';
        this.ui.rows = rows.map((r, i) => {
            const b = { ...r, x: x + 14, y: y + 66 + i * this.ROW, w: w - 28, h: this.ROW - 6 }, s = Seats.cur, over = r.can && (s.pointer === 'pad' ? s.focus?.key === 'row' + i : UIMenu.inside(b, s.uiX, s.uiY));
            ctx.fillStyle = r.info ? 'rgba(20,30,50,0.6)' : over ? 'rgba(70,95,135,0.95)' : 'rgba(40,50,70,0.8)'; ctx.fillRect(b.x, b.y, b.w, b.h);
            if (!r.info) { ctx.strokeStyle = over ? '#ffcc00' : UIMenu.colors.slotBorder; ctx.lineWidth = 1; ctx.strokeRect(b.x, b.y, b.w, b.h); }
            const v = Vehicles.KINDS[r.icon], pw = v ? 40 : 30, ph = v ? 40 * v.h / v.w : 30;
            ctx.globalAlpha = r.can || r.info ? 1 : 0.45;
            if (r.icon) { if (v) Assets.draw(ctx, r.icon, b.x + 6, b.y + 19 - ph / 2, pw, ph); else Inventory.renderItemIcon(ctx, { id: r.icon, lit: true }, b.x + 11, b.y + 4, 30); }
            ctx.fillStyle = r.info ? r.good ? '#a3e0a0' : '#ff9070' : '#fff'; ctx.font = 'bold 14px monospace'; ctx.fillText(r.title, b.x + 56, b.y + 16);
            ctx.fillStyle = '#9ab0c8'; ctx.font = `${Seats.cur.small ? 13 : 11}px monospace`; ctx.fillText(r.detail || '', b.x + 56, b.y + 31);
            ctx.globalAlpha = 1;
            return b;
        });
    }
};

// Work that the Town Hall gives out. Three at a time.
const Quests = {
    LIST: [
        { kind: 'fish', what: null, need: 3, pay: 70, text: n => `Catch ${n} fish`, icon: 'raw_fish' },
        { kind: 'fish', what: 'large', need: 2, pay: 110, text: n => `Catch ${n} large fish`, icon: 'raw_fish_large' },
        { kind: 'kill', what: 'zombie', need: 5, pay: 100, text: n => `Put ${n} zombies to rest`, icon: 'torch' },
        { kind: 'kill', what: 'wolf', need: 3, pay: 130, text: n => `Drive off ${n} wolves in the wild`, icon: 'hide', from: 1 },
        { kind: 'kill', what: 'skeleton', need: 4, pay: 140, text: n => `Beat ${n} skeletons below`, icon: 'sword', from: 1 },
        { kind: 'kill', what: 'zombie_bat', need: 4, pay: 90, text: n => `Chase ${n} bats out of the mines`, icon: 'torch' },
        { kind: 'kill', what: 'boss', need: 1, pay: 400, text: () => 'Beat a boss below', icon: 'relic', from: 3, gives: ['gem', 1] },
        { kind: 'find', what: 'dungeon', need: 1, pay: 90, text: () => 'Go down into a place nobody has seen', icon: 'key' },
        { kind: 'chop', what: 'tree', need: 5, pay: 50, text: n => `Fell ${n} trees`, icon: 'axe' },
        { kind: 'cook', what: 'fish', need: 4, pay: 60, text: n => `Cook ${n} fish at a fire`, icon: 'cooked_fish' },
        { kind: 'earn', what: 'money', need: 200, pay: 60, text: n => `Sell things for $${n}`, icon: 'money' },
        { kind: 'open', what: 'chest', need: 3, pay: 120, text: n => `Open ${n} treasure chests`, icon: 'chest' },
        { kind: 'build', what: 'cabin', need: 1, pay: 120, text: () => 'Build a log cabin', icon: 'hammer', from: 1 },
        { kind: 'build', what: 'town', need: 1, pay: 150, text: () => 'Build something on a plot of the town', icon: 'hammer' },
        { kind: 'fetch', what: 'iron', need: 6, pay: 200, text: n => `Bring ${n} iron`, icon: 'iron' },
        { kind: 'fetch', what: 'smoked_fish', need: 4, pay: 200, text: n => `Bring ${n} smoked fish`, icon: 'smoked_fish', from: 1 },
        { kind: 'fetch', what: 'gem', need: 2, pay: 420, text: n => `Bring ${n} ice gems`, icon: 'gem', from: 3 },
        // Only for those in the mine. New ones go at the end: a save knows them by number.
        { kind: 'kill', what: 'zombie', need: 12, pay: 220, text: n => `Clear ${n} zombies from above`, icon: 'moon_blade', mine: true },
        { kind: 'kill', what: 'skeleton', need: 8, pay: 240, text: n => `Beat ${n} skeletons`, icon: 'sword', mine: true },
        { kind: 'fetch', what: 'firewood', need: 25, pay: 130, text: n => `Bring ${n} firewood from above`, icon: 'firewood', mine: true },
        { kind: 'fetch', what: 'hide', need: 2, pay: 260, text: n => `Bring ${n} hides, it is cold here`, icon: 'hide', mine: true },
        { kind: 'clear', what: 'deep', need: 1, pay: 500, text: () => 'Clear a place behind a seal', icon: 'relic', mine: true, gives: ['gem', 2] }
    ],

    // Whether it can be done now, where the people live
    possible(q) {
        const mine = Story.phase === 'mine';
        if (q.mine && !mine) return false;
        if (q.what === 'town') return World.buildings.some(b => b.state === 'plot');
        if (q.what === 'smoked_fish') return !mine;
        if (q.what === 'deep') return Dungeons.deep().length > 0;
        if (q.what === 'dungeon') return Dungeons.dungeons.some(d => !Dungeons.state(d).seen);
        return true;
    },
    // On the host: work that can not be done any more makes room
    tend() { for (const o of [...World.quests]) if (o.done < o.need && !this.possible(this.LIST[o.n])) { World.quests.remove(o); this.add(o.i, o.level + 0.5); } },

    generate() {
        const rng = World.random(World.seed + 5);
        for (let i = 0; i < 3; i++) this.add(i, 0, rng);
    },
    add(i, level, rng = Math.random) {
        const l = this.LIST.map((q, n) => n).filter(n => (this.LIST[n].from || 0) <= level && this.possible(this.LIST[n]) && !World.quests.some(q => q.n === n));
        // In the mine first what belongs there
        if (Story.phase === 'mine') { const own = l.filter(n => this.LIST[n].mine); if (own.length && rng() < 0.6) l.splice(0, l.length, ...own); }
        const n = l[Math.floor(rng() * l.length)], q = this.LIST[n], more = q.need > 1 ? 1 + Math.min(1, level * 0.12) : 1;
        World.quests.push({ id: 'quest_' + i + '_' + level, i, level, n, need: Math.round(q.need * more), done: 0, pay: Math.round(q.pay * (more + level * 0.05) / 5) * 5 });
    },

    // Something was done that may count
    note(kind, what, n = 1) {
        for (const o of World.quests || []) {
            const q = this.LIST[o.n];
            if (q.kind !== kind || q.what && q.what !== what || o.done >= o.need) continue;
            o.done = Math.min(o.need, o.done + n);
            if (o.done >= o.need) { World.tell(`Done: ${q.text(o.need)}. Get your pay at the ${Story.phase === 'mine' ? 'Refuge' : 'Town'} Hall!`, 4); Sound.play('good'); }
        }
    },
    ready(o) { const q = this.LIST[o.n]; return q.kind === 'fetch' ? Inventory.countItem(q.what) >= o.need : o.done >= o.need; },

    rows() {
        return [...World.quests].sort((a, b) => a.i - b.i).map(o => {
            const q = this.LIST[o.n], have = q.kind === 'fetch' ? Math.min(o.need, Inventory.countItem(q.what)) : o.done;
            return { icon: q.icon, title: `${q.text(o.need)}  $${Difficulty.pay(o.pay)}`, detail: this.ready(o) ? 'Done! Take your pay.' : `${have} / ${o.need}`, can: this.ready(o), no: 'That is not done yet.', act: () => this.claim(o) };
        });
    },
    claim(o) {
        const q = this.LIST[o.n];
        if (!this.ready(o) || !World.quests.byId(o.id)) return;
        if (q.kind === 'fetch') Inventory.removeItem(q.what, o.need);
        const { i, level } = o;
        World.quests.remove(o);
        this.add(i, level + 1);
        const pay = Difficulty.pay(o.pay);
        Inventory.addItem('money', pay);
        if (q.gives) Inventory.addItem(...q.gives);
        World.fx('gold', Player.x, Player.y + 30);
        Game.showMessage(`+$${pay}. They thank you!`, 2.5);
    }
};
