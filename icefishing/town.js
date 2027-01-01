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
        house_1: { name: 'House', w: 110, h: 98, at: -27, home: true, cost: { money: 150, firewood: 20 }, about: 'More people, who pay $15 each day.' },
        watchtower: { name: 'Watchtower', w: 70, h: 176, at: -31, cost: { money: 200, firewood: 20, rock: 25 }, about: 'Shoots at whatever comes near the town.' },
        outfitter: { name: 'Outfitter', w: 136, h: 108, at: 20, cost: { money: 260, firewood: 20, rock: 15 }, about: 'Coats, swords and bandages.' },
        smokehouse: { name: 'Smokehouse', w: 96, h: 104, at: 23.8, cost: { money: 120, firewood: 15, rock: 10 }, about: 'Turns raw fish into smoked fish.' },
        house_2: { name: 'House', w: 110, h: 98, at: 27.4, home: true, cost: { money: 220, firewood: 25, rock: 10 }, about: 'More people, who pay $15 each day.' },
        beacon: { name: 'The Beacon', w: 80, h: 190, at: 31.3 },
        trader: { name: 'Trading Post', w: 130, h: 110, built: true, away: true }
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
    // Where a building is or will be
    taken(x, w) { return World.buildings.near(x - 200, x + 200).some(b => Math.abs(b.x - x) < (this.KINDS[b.kind].w + w) / 2 - 8); },

    offers(add) {
        for (const b of World.buildings.near(Player.x - 100, Player.x + 100)) {
            const k = this.KINDS[b.kind], at = { x: b.x, y: b.y }, more = { last: 14 }, reach = Math.max(46, k.w / 2 - 4);
            if (b.kind === 'beacon' && b.state !== 'work') add(at, 46, 60, 90, b.level ? 'The Beacon' : 'Build here: The Beacon', () => Moons.open(b), more);
            else if (b.state === 'plot') add(at, 46, 60, 60, `Build here: ${k.name}`, () => this.plan(b), more);
            else if (b.state === 'work') add(at, reach, k.w, 70, `${k.name}: ${Math.max(1, Math.ceil(b.ready - Survival.time))} s to go`, () => { }, more);
            else if (!k.home && b.kind !== 'watchtower') add(at, reach, k.w, k.h, b.kind === 'town_hall' ? `Town Hall${b.cash ? ` ($${b.cash} for you)` : ''}` : `Enter: ${k.name}`, () => this.enter(b), more);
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
        switch (b.kind) {
            case 'shop': case 'outfitter': case 'trader': Shop.open(b.kind, b.x); break;
            case 'repair_shop': RepairShop.open(b.x); break;
            case 'inn': Board.open('INN', 'Come in, it is cold outside.', b.x, () => [
                { icon: 'tent', title: 'A warm bed  $15', detail: 'Full sleep and warmth, and 50 health', can: rich(15), act: () => pay(15, () => { up('sleep', 100); up('warmth', 100); up('health', 50); Game.closeMenus(); Game.showMessage('You feel like new.', 2); }) },
                { icon: 'cooked_fish_large', title: 'Hot meal  $12', detail: '+55 hunger, +40 thirst, +30 warmth', can: rich(12), act: () => pay(12, () => { up('hunger', 55); up('thirst', 40); up('warmth', 30); Sound.play('eat'); Game.showMessage('That was good!', 1.5); }) },
                { icon: 'key', title: 'Listen to rumours  $5', detail: 'Where things may be found', can: rich(5), act: () => pay(5, () => this.rumour()) }
            ]); break;
            case 'garage': Board.open('GARAGE', 'Everything that slides.', b.x, () => [
                ...Object.entries(Vehicles.KINDS).map(([kind, k]) => ({ icon: kind, title: `${k.name}  $${k.price}`, detail: k.about, can: rich(k.price), act: () => pay(k.price, () => { Vehicles.add(kind, b.x + 60 + Math.random() * 50); Game.closeMenus(); Quests.note('buy', 'vehicle', 1); World.fx('gold', b.x + 80, b.y + 20); Game.showMessage(`Your ${k.name.toLowerCase()} stands outside.`, 3); }) })),
                { icon: 'fuel', title: 'Can of fuel  $30', detail: `You have ${Inventory.countItem('fuel')}`, can: rich(30), act: () => pay(30, () => Inventory.addItem('fuel', 1)) },
                { icon: 'snowmobile', title: 'Fetch my vehicles  $20', detail: 'Brings back what stands around far away', can: rich(20) && World.vehicles.some(v => !v.riders.length && Math.abs(v.x - b.x) > 1500), act: () => pay(20, () => { let i = 0; for (const v of World.vehicles) if (!v.riders.length && Math.abs(v.x - b.x) > 1500) { v.x = b.x + 60 + 50 * i++; v.y = World.getSurfaceY(v.x); v.vx = 0; } Game.closeMenus(); Game.showMessage('They stand outside.', 2); }) }
            ]); break;
            case 'smokehouse': Board.open('SMOKEHOUSE', 'Smoked fish keeps, heals and sells well.', b.x, () => {
                const s = Inventory.countItem('raw_fish'), l = Inventory.countItem('raw_fish_large'), wood = Inventory.countItem('firewood'), row = (id, n, gives) => ({ icon: id, title: `Smoke ${Math.min(n, wood) || 'a'} ${Inventory.ITEMS[id].name}`, detail: `1 wood each, gives ${gives} smoked fish each. You have ${n}.`, can: n > 0 && wood > 0, act: () => { const m = Math.min(n, wood); Inventory.payCost({ [id]: m, firewood: m }); Inventory.addItem('smoked_fish', m * gives); Sound.play('fire'); Quests.note('smoke', 'fish', m); } });
                return [row('raw_fish', s, 1), row('raw_fish_large', l, 2)];
            }); break;
            case 'town_hall': Board.open('TOWN HALL', `${2 + this.homes() * 2} people live here. ${World.buildings.filter(b => b.state === 'plot').length} plots wait to be built on.`, b.x, () => [
                { icon: 'money', title: b.cash ? `Take the rent  $${b.cash}` : 'Rent', detail: `$${this.rent()} come in each morning`, can: b.cash > 0, act: () => { const n = b.cash; b.cash = 0; Inventory.addItem('money', n); World.fx('gold', b.x, b.y + 20); } },
                ...Quests.rows()
            ]); break;
        }
    },

    rumour() {
        const way = x => `${Math.round(Math.abs(x - World.originX()) / World.TILE_SIZE)} m ${x < World.originX() ? 'west' : 'east'} of the town`;
        const l = [
            ...Dungeons.dungeons.filter(d => !d.home && !Dungeons.state(d).cleared).sort((a, b) => a.level - b.level).slice(0, 4).map(d => `"${d.name} lies ${way(d.worldX)}. ${d.level < 1.5 ? 'Not too bad for a start.' : 'Take a sword with you.'}"`),
            ...World.buildings.filter(b => b.kind === 'trader').map(b => `"A trader camps ${way(b.x)}. Pays the full price."`),
            '"The Frost King leaps. Do not stand on the ground when he lands!"', '"The Pit Brute? Let it run into the wall, then strike."', '"The Bone Lord throws far. Up close it cannot."', '"Ore glitters below. A pickaxe digs through anything but the deepest rock."', '"Moon Shards and relics feed the Beacon. But each moon it breaks calls a worse one."', `"The ${Moons.at(Moons.stage()).name}? ${Moons.at(Moons.stage()).about}"`
        ];
        Game.showMessage(l[Math.floor(Math.random() * l.length)], 7);
    },

    // ---- on the host

    rent() { return Math.round((this.homes() * 15 + 5) * (1 + Moons.stage() * 0.4)); },
    dawn() {
        const hall = this.get('town_hall');
        if (hall) hall.cash = Math.min(900, hall.cash + this.rent());
    },
    update(dt) {
        if (!Network.isHost) return;
        Moons.update();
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
    shoot(b, up, much, wait, near, dt) {
        b._wait = (b._wait || 0) - dt;
        if (b._wait > 0) return;
        b._wait = 0.5;
        let best = null;
        for (const n of NPCs.entities) { const d = Math.abs(n.x - b.x); if (!n.under && n.hp > 0 && d < near && (n.type !== 'polar_bear' || n.aggro)) { near = d; best = n; } }
        if (!best) return;
        b._wait = wait;
        const dx = best.x - b.x, dy = best.y + 25 - (b.y + up), l = Math.hypot(dx, dy) || 1, life = l / 1100;
        World.fx('arrow', b.x, b.y + up, { vx: dx / l * 1100, vy: dy / l * 1100, life });
        NPCs.hurt(best, much * (1 + 0.25 * Moons.stage()), 0, false);
    },

    // ---- drawing

    render(ctx, x0, x1) {
        const night = Survival.isNight;
        for (const b of World.buildings.near(x0 - 60, x1 + 60)) {
            const k = this.KINDS[b.kind], { x, y } = Game.worldToScreen(b.x, b.y);
            if (b.state === 'plot') {
                Assets.draw(ctx, 'plot', x - 17, y - 38, 34, 40);
                // Four pegs show how much room it takes
                ctx.fillStyle = '#7a5030';
                for (const dx of [-k.w / 2 + 4, k.w / 2 - 4]) { const p = Game.worldToScreen(b.x + dx, World.groundY(b.x + dx)); ctx.fillRect(p.x - 2, p.y - 9, 4, 10); }
                continue;
            }
            if (b.state === 'work') {
                // It grows behind the scaffold
                const t = b.level ? 1 : Math.max(0, Math.min(1, 1 - (b.ready - Survival.time) / this.WORK)), h = k.h * t;
                ctx.save(); ctx.beginPath(); ctx.rect(x - k.w / 2, y - h, k.w, h + 4); ctx.clip();
                Assets.draw(ctx, b.kind, x - k.w / 2, y - k.h + 3, k.w, k.h); ctx.restore();
                for (let up = 0; up < k.h - 20; up += 68) Assets.draw(ctx, 'scaffold', x - k.w / 2 - 6, y - up - 68, k.w + 12, 70);
                if (Math.random() < 0.04) { Effects.burst(b.x + (Math.random() - 0.5) * k.w, b.y + h, '#c09060', 2, 60); Sound.play('build', b.x); }
                continue;
            }
            Assets.draw(ctx, b.kind, x - k.w / 2, y - k.h + 4, k.w, k.h);
            if (b.kind === 'inn' || b.kind === 'smokehouse' || k.home) if (Math.random() < 0.02) Effects.puff(b.x + k.w * 0.24, b.y + k.h - 4, 6, 7, '#c8ccd4');
            if (b.kind === 'beacon') World.glow(ctx, x, y - k.h + 14, 70 + Math.sin(Survival.time * 2) * 8, '150,225,255');
            else if (night && b.kind !== 'watchtower') World.glow(ctx, x, y - k.h * 0.3, k.w * 0.5, '255,190,90');
        }
        this.folk(ctx, x0, x1);
    },

    SAYS: ['Cold today, is it not?', 'The ice holds. Mostly.', 'My cousin went into the mine...', 'Stay near the fire at night.', 'Have you been to the Town Hall?', 'A bear ate my lunch once.', 'We could use an inn!', 'Every third night, stay awake.', 'We break one moon, a worse one comes.', 'Fish bite best below.'],
    // People walk about by day. Where they are only depends on the time.
    folk(ctx, x0, x1) {
        const mid = World.originX();
        if (x1 < mid - 1500 || x0 > mid + 1500 || Survival.isNight || Survival.stormActive) return;
        const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
        for (let i = 0; i < 2 + this.homes() * 2; i++) {
            const t = Survival.time / 16 + i * 0.37, k = Math.floor(t), a = rnd(i, k) * 2000 - 1000, b = rnd(i, k + 1) * 2000 - 1000, need = Math.min(0.95, Math.abs(b - a) / (62 * 16)), f = t - k, walks = f < need;
            // Too far for one go: they take what they can
            const to = Math.abs(b - a) > 62 * 16 * 0.95 ? b : b, x = mid + a + (to - a) * Math.min(1, f / need);
            if (x < x0 || x > x1) continue;
            const s = Game.worldToScreen(x, World.getSurfaceY(x)), frame = walks ? Math.floor(Survival.time * 7 + i) % 6 : 0;
            ctx.save(); ctx.translate(s.x, s.y); ctx.scale(b > a ? 1 : -1, 1);
            Assets.draw(ctx, (walks ? 'player_walk_' : 'player_idle_') + (4 + i % 3), -19, -54, 38, 54, frame);
            ctx.restore();
            if (!walks && Math.abs(Player.x - x) < 70 && !Player.under) {
                const text = this.SAYS[(i * 3 + k) % this.SAYS.length];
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
        { kind: 'fetch', what: 'gem', need: 2, pay: 420, text: n => `Bring ${n} ice gems`, icon: 'gem', from: 3 }
    ],

    generate() {
        const rng = World.random(World.seed + 5);
        for (let i = 0; i < 3; i++) this.add(i, 0, rng);
    },
    add(i, level, rng = Math.random) {
        const l = this.LIST.map((q, n) => n).filter(n => (this.LIST[n].from || 0) <= level && !World.quests.some(q => q.n === n));
        const n = l[Math.floor(rng() * l.length)], q = this.LIST[n], more = q.need > 1 ? 1 + Math.min(1, level * 0.12) : 1;
        World.quests.push({ id: 'quest_' + i + '_' + level, i, level, n, need: Math.round(q.need * more), done: 0, pay: Math.round(q.pay * (more + level * 0.05) / 5) * 5 });
    },

    // Something was done that may count
    note(kind, what, n = 1) {
        for (const o of World.quests || []) {
            const q = this.LIST[o.n];
            if (q.kind !== kind || q.what && q.what !== what || o.done >= o.need) continue;
            o.done = Math.min(o.need, o.done + n);
            if (o.done >= o.need) { World.tell(`Done: ${q.text(o.need)}. Get your pay at the Town Hall!`, 4); Sound.play('good'); }
        }
    },
    ready(o) { const q = this.LIST[o.n]; return q.kind === 'fetch' ? Inventory.countItem(q.what) >= o.need : o.done >= o.need; },

    rows() {
        return [...World.quests].sort((a, b) => a.i - b.i).map(o => {
            const q = this.LIST[o.n], have = q.kind === 'fetch' ? Math.min(o.need, Inventory.countItem(q.what)) : o.done;
            return { icon: q.icon, title: `${q.text(o.need)}  $${o.pay}`, detail: this.ready(o) ? 'Done! Take your pay.' : `${have} / ${o.need}`, can: this.ready(o), no: 'That is not done yet.', act: () => this.claim(o) };
        });
    },
    claim(o) {
        const q = this.LIST[o.n];
        if (!this.ready(o) || !World.quests.byId(o.id)) return;
        if (q.kind === 'fetch') Inventory.removeItem(q.what, o.need);
        const { i, level } = o;
        World.quests.remove(o);
        this.add(i, level + 1);
        Inventory.addItem('money', o.pay);
        if (q.gives) Inventory.addItem(...q.gives);
        World.fx('gold', Player.x, Player.y + 30);
        Game.showMessage(`+$${o.pay}. The town thanks you!`, 2.5);
    }
};
