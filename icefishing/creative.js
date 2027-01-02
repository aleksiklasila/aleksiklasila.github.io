// creative.js — Cheats for a world that was begun in creative mode, to try things
// out fast. What one carries and where one is anyone can change for themselves,
// the world and its story only the host.
const Creative = {
    flags: {},
    falls: '',     // What comes down everywhere, or nothing for what the place has
    who: 0,        // Whom it is for, if more play at one screen

    get on() { return !!World.story?.[0]?.creative; },
    get endless() { return this.on && !!this.flags.endless; },
    get peace() { return this.on && !!this.flags.peace; },
    get quick() { return this.on && !!this.flags.quick; },

    FLAGS: { endless: 'INFINITE RESOURCES', god: 'GOD MODE', speed: 'FAST WALKING', bright: 'FULL BRIGHTNESS', peace: 'NO NEW MONSTERS', quick: 'INSTANT BUILDING' },
    // What is drawn of the weather and the light. On at first.
    LAYERS: { rays: 'RAY TRACED LIGHTING', snow: 'SNOW, RAIN AND SAND', fog: 'STORM FOG', edges: 'WHITE EDGES', dark: 'NIGHT TINT', stars: 'STARS AND MOON', glow: 'GLOW OF FIRES' },
    draws(what) { return !this.on || this.flags[what] !== false; },
    // For the host
    HOST: ['peace', 'time', 'day', 'moon', 'weather', 'power', 'drain', 'fall', 'road', 'mine', 'stage', 'plus', 'kill', 'spawn', 'finish', 'folk'],

    // Title of a group -> its buttons: [what it does, with what, text]
    groups() {
        const places = [['FORTRESS', Climate.FORT + 3], ['SEA', Climate.SEA[1] + 6], ['SUMMER CAMP', Climate.CAMP], ['WESTERN POST', 1324], ['TOWN', Climate.TOWN], ...Climate.HOLDS.map((c, i) => [`STRONGHOLD ${i + 1}`, c - 3]), ['FAR EAST', 4980]];
        return {
            ME: [['heal', '', 'HEAL'], ['money', '', '$1000'], ['kit', '', 'BEST GEAR'], ['resources', '', 'RESOURCES']],
            'GO TO': [...places.map(([name, c]) => ['go', c, name]), ['deep', '', 'BOSS OF THE NEAREST DUNGEON']],
            TIME: [['time', 0.3, 'MORNING'], ['time', 0.5, 'NOON'], ['time', 0.79, 'DUSK'], ['time', 0.95, 'NIGHT'], ['day', 1, 'NEXT DAY'], ['moon', '', 'MOON TONIGHT']],
            WEATHER: [['weather', 0, 'CALM'], ['weather', 0.3, 'LIGHT STORM'], ['weather', 0.65, 'STORM'], ['weather', 1, 'HARDEST STORM'], ['falls', '', 'AS THE PLACE HAS IT'], ['falls', 'snow', 'SNOW'], ['falls', 'rain', 'RAIN'], ['falls', 'sand', 'SAND']],
            STORY: [['power', '', 'FILL THE BEACON'], ['drain', '', 'BEACON TO 5%'], ['fall', '', 'THE TOWN FALLS'], ['road', '', 'ALL ARE ON THE ROAD'], ['mine', '', 'SETTLE IN THE MINE'], ['folk', '', '+2 PEOPLE'], ['finish', '', 'BUILD ALL HOUSES'], ['stage', '', 'NEXT STAGE, NEXT MOON'], ['plus', '', 'NEW GAME +']],
            MONSTERS: [['kill', '', 'REMOVE ALL'], ...Object.keys(NPCs.KINDS).map(t => ['spawn', t, NPCs.KINDS[t].name.toUpperCase()])],
            VEHICLES: Object.keys(Vehicles.KINDS).map(k => ['ride', k, Vehicles.KINDS[k].name.toUpperCase()]),
            ITEMS: Object.keys(Inventory.ITEMS).map(id => ['give', id, Inventory.ITEMS[id].name.toUpperCase()])
        };
    },

    // A new world begins without any, and with its light
    init() { this.flags = {}; this.falls = ''; this.who = 0; Lighting.choose(Menu.set.graphics); },

    build() {
        const button = (what, arg, text, flag = false) => `<button data-do="cheat" data-cheat="${what}" data-arg="${arg}"${flag ? ' data-flag' : ''}${Network.isClient && this.HOST.includes(what) ? ' disabled' : ''}>${text}</button>`;
        const flags = list => Object.entries(list).map(([k, t]) => button(k, '', t, true)).join('');
        document.getElementById('cheat-list').innerHTML = (Seats.list.length > 1 ? `<div>${button('who', '', `FOR PLAYER ${this.who + 1}`)}</div>` : '')
            + `<div>${flags(this.FLAGS)}</div>`
            + Object.entries(this.groups()).map(([t, l]) => `<h3>${t}</h3><div>${l.map(a => button(...a)).join('')}</div>${t === 'WEATHER' ? `<div>${flags(this.LAYERS)}</div>` : ''}`).join('');
        this.say('');
        this.mark();
    },
    mark() { document.querySelectorAll('[data-flag]').forEach(e => { const k = e.dataset.cheat; e.textContent = `${this.FLAGS[k] || this.LAYERS[k]}: ${(this.LAYERS[k] ? this.draws(k) : this.flags[k]) ? 'ON' : 'OFF'}`; }); },
    say(text) { document.getElementById('cheat-said').textContent = text || (Network.isClient ? 'The world itself only the host can change.' : 'The game waits while this is open.'); },

    // One button
    act(what, arg = '') {
        if (!this.on || Network.isClient && this.HOST.includes(what)) return;
        this.who = Math.min(this.who, Seats.list.length - 1);
        if (this.FLAGS[what] || this.LAYERS[what]) {
            this.flags[what] = this.LAYERS[what] ? !this.draws(what) : !this.flags[what];
            if (what === 'rays') Lighting.choose(Menu.set.graphics);
            if (what === 'bright') Game.renderMode = this.flags.bright ? 1 : 0;
            Seats.each(() => { Player.godMode = !!this.flags.god; Player.debugSpeed = !!this.flags.speed; });
            this.mark();
            return;
        }
        if (what === 'who') { this.who = (this.who + 1) % Seats.list.length; this.build(); return; }
        Seats.with(Seats.list[this.who], () => this.say(this.run(what, arg) || 'Done.'));
    },
    // For the seat that is on. Tells what has happened.
    run(what, arg) {
        const s = Story.s, x = Player.x, clock = more => { Survival.setClock(more); Network.tell({ t: 'time', time: Survival.clock() }); };
        const leave = () => { Vehicles.leave(); Game.closeMenus(); Fishing.stopFishing(); Player.cancelAction(); };
        switch (what) {
            case 'heal': if (Player.isDead) return 'Too late.'; for (const k in Player.stats) Player.stats[k] = 100; return 'As good as new.';
            case 'money': Inventory.addItem('money', 1000); return '+$1000';
            case 'resources': for (const [id, n] of [['firewood', 30], ['rock', 30], ['iron', 20], ['gem', 10], ['moon_shard', 30], ['relic', 5], ['fuel', 5]]) Inventory.addItem(id, n); return 'What did not fit lies on the ground.';
            case 'kit': for (const id of ['dragon_blade', 'dragon_coat', 'shotgun', 'pickaxe', 'axe', 'hammer', 'torch']) { const i = Inventory.createItem(id); if (/blade|coat|gun/.test(id)) { i.plus = Moons.temper(); i.name += ` +${i.plus}`; } Inventory.give(i); } return 'Put on the coat in the bag.';
            case 'give': { const d = Inventory.ITEMS[arg]; Inventory.addItem(arg, d.stackable ? Math.min(10, d.maxStack) : 1); return `+ ${d.name}`; }
            case 'ride': { const v = !Player.under && Vehicles.add(arg, x + 90); return v ? 'It stands next to you.' : 'Not here.'; }
            case 'go': leave(); Seats.cur._fled = true; Story.place(0, { x: +arg * World.TILE_SIZE, under: false }); return 'There you are.';
            case 'deep': {
                const d = [...Dungeons.dungeons].sort((a, b) => Math.abs(a.worldX - x) - Math.abs(b.worldX - x))[0], r = d.rooms.find(r => r.kind === 'boss'), way = Math.sign(r.x - d.worldX) || 1;
                leave(); Story.place(0, { x: r.x - way * 90, y: r.y + 1, under: true }); return d.name;
            }
            case 'time': clock({ timeOfDay: +arg }); return `It is ${Math.floor(arg * 24)} o'clock.`;
            case 'day': clock({ dayCount: Survival.dayCount + 1, timeOfDay: 0.3 }); return `Day ${Survival.dayCount}`;
            case 'moon': clock({ dayCount: Math.ceil(Survival.dayCount / 3) * 3, timeOfDay: 0.795 }); return `The ${Moons.at(Moons.stage()).name} rises in a moment.`;
            case 'weather': clock({ stormActive: +arg > 0, stormIntensity: +arg, stormTimer: 600, stormCooldown: 600 }); return `${+arg ? 'A storm' : 'It is calm'} for 10 minutes.`;
            case 'falls': this.falls = arg; return arg ? `Only ${arg} comes down now, for you to see.` : 'As it was.';
            case 'power': if (s.phase !== 'town') return 'It is gone.'; s.power = 100; return 'It burns.';
            case 'drain': if (s.phase !== 'town') return 'It is gone.'; s.power = 5; return 'Not for long.';
            case 'fall': if (s.phase !== 'town') return 'It has fallen already.'; Story.fall(); return 'Run west!';
            case 'road': if (s.phase === 'town') { Story.bring(); Story.fall(true); } else if (s.phase === 'fall') Story.onRoad(); else return 'You are on it already.'; return 'To the far west, as soon as this is closed.';
            case 'mine': if (s.phase === 'mine') return 'They live there already.'; if (s.phase !== 'road') Story.fall(true); leave(); Seats.each(seat => { seat._fled = true; seat._phase = 'mine'; }); Story.settle(Dungeons.dungeons.find(d => d.home)); Seats.each(seat => { if (!Player.isDead) Story.place(seat.i, Story.camp(3)); }); return 'Home.';
            case 'folk': s.saved += 2; return `${s.saved + 2} people.`;
            case 'finish': { let n = 0; for (const b of World.buildings) if (b.state !== 'done' && b.state !== 'ruin') { b.state = 'done'; n++; } return `${n} built.`; }
            case 'stage': if (s.phase === 'town') return 'The town has to fall first.'; if (s.stage >= 4) return 'This is the last one.'; s.stage++; return `The ${Moons.at(Moons.stage()).name}. Stronghold ${s.stage} is open.`;
            case 'plus': Story.again(); return 'Another world...';
            case 'kill': { const l = [...NPCs.entities]; for (const n of l) NPCs.entities.remove(n); return `${l.length} gone.`; }
            case 'spawn': {
                // That one, and not the kind of this region
                const k = NPCs.KINDS[arg], at = x + Player.facing * (k.boss ? 190 : 130), under = Player.under;
                if (k.boss && !under) return 'That one only lives below.';
                NPCs.spawn(arg, under ? x + Player.facing * 60 : at, under ? Player.y + 2 : World.getSurfaceY(at), { exact: true, ...(under ? { under: true } : {}) });
                return `${k.name}!`;
            }
        }
    }
};
