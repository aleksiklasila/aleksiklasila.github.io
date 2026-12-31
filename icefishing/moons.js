// moons.js — The stages of the game. Every third night a moon rises that has a
// power of its own. Who has faced it can light the Beacon: that breaks it, new
// things can be made, and a worse one follows. After the fifth they come again,
// each time with one more power. What one wears and wields grows along.
const Moons = {
    // comes: who walks that night. champion: the big one that comes once.
    LIST: [
        { name: 'Blood Moon', power: 'rage', about: 'They are fast, strong, and fear only blue fire.', comes: ['zombie'], champion: 'zombie', color: '#ff5040', disc: '#c83a2a', glow: '200,30,20', tint: '60,0,0', light: [1, 0, 0, 1] },
        { name: 'Frost Moon', power: 'cold', about: '12 degrees colder. Fires burn down fast, blows chill.', comes: ['zombie', 'frost_slime', 'wolf'], champion: 'polar_bear', color: '#80e0ff', disc: '#9fe6ff', glow: '60,180,255', tint: '0,30,70', light: [0.25, 0.7, 1, 0.8] },
        { name: 'Bone Moon', power: 'siege', about: 'The dead of the crypts come up and tear down walls.', comes: ['skeleton', 'skeleton', 'zombie'], champion: 'skeleton', color: '#e8dcae', disc: '#e8dcae', glow: '220,200,130', tint: '45,40,10', light: [0.9, 0.8, 0.45, 0.6] },
        { name: 'Storm Moon', power: 'storm', about: 'A blizzard all night, and wings in it.', comes: ['zombie_bat', 'zombie_bat', 'zombie', 'wolf'], champion: 'zombie_bat', color: '#c090ff', disc: '#b48aff', glow: '140,80,255', tint: '35,5,60', light: [0.6, 0.35, 1, 0.6] },
        { name: 'Black Moon', power: 'dark', about: 'No light in the sky. The Frost King walks.', comes: ['skeleton', 'zombie', 'zombie_bat', 'frost_slime'], champion: 'frost_king', color: '#b0b0c8', disc: '#08080c', glow: '120,120,160', tint: '0,0,0', light: [0.5, 0.5, 0.7, 0.08] }
    ],
    ALSO: { rage: 'fast and strong', cold: 'bitter cold', siege: 'breaks walls', storm: 'a blizzard', dark: 'no light' },
    // What each stage brings
    NEW: ['', 'the Moon Blade', 'the King\'s Coat and iron walls', 'the Arrow Tower', 'the Moon Lamp'],

    // How often the Beacon was lit
    stage() { return World.buildings?.byId && Town.get('beacon')?.level || 0; },
    // How much stronger monsters are for it, in levels of 100 m. The best gear
    // of a stage keeps up with most of this, never with all.
    extra() { return this.stage() * 2; },
    // How often things can be tempered
    temper() { return 2 * (this.stage() + 1); },

    at(stage) {
        const n = this.LIST.length, round = Math.floor(stage / n), l = this.LIST[stage % n];
        const powers = new Set([l.power]);
        for (let i = 1; i <= Math.min(round, n - 1); i++) powers.add(this.LIST[(stage + i) % n].power);
        const more = powers.size > 3 ? `the powers of ${powers.size - 1} others` : [...powers].slice(1).map(p => this.ALSO[p]).join(', ');
        return { ...l, name: l.name + (round ? ' ' + this.roman(round + 1) : ''), powers, about: more ? `${l.about.split('.')[0]}. Also: ${more}.` : l.about };
    },
    roman(n) { let s = ''; for (const [v, r] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; },

    // The day whose evening began this night
    evening() { return Survival.timeOfDay < 0.5 ? Survival.dayCount - 1 : Survival.dayCount; },
    // The one of this night, by its number
    due() { const e = this.evening(); return e > 0 && e % 3 === 0 && e > (Town.get('beacon')?.lit || 0); },
    // The one that shines now, or null
    now() {
        if (!Survival.isNight || !World.buildings?.byId || !this.due()) return null;
        const s = this.stage();
        return this._now?.stage === s ? this._now : (this._now = { ...this.at(s), stage: s });
    },
    has(power) { return !!this.now()?.powers.has(power); },
    // It will rise this evening
    tonight() { return !Survival.isNight && Survival.timeOfDay > 0.5 && this.due(); },

    // What the next lighting takes
    cost() {
        const s = this.stage();
        return { moon_shard: Math.min(30, 4 + 3 * s), relic: Math.min(8, 2 + s), iron: Math.min(40, 10 + 5 * s), firewood: 30, rock: 40, ...(s ? { money: Math.min(2000, 250 * s) } : {}) };
    },

    // What one works for, in one line
    goal() {
        const s = this.stage(), b = Town.get('beacon'), m = this.at(s), cost = this.cost(), have = id => Inventory.countItem(id);
        if (this.now()) return `☾ Live through the ${m.name}!`;
        if (b?.state === 'work') return '☾ The Beacon is made ready';
        const part = (id, name) => have(id) < cost[id] ? `${name} ${have(id)}/${cost[id]}` : '';
        if (!s && !have('moon_shard') && Survival.dayCount < 4) return `☾ Get ready: ${m.name} on night 3`;
        const most = [part('moon_shard', 'shards'), part('relic', 'relics')].filter(Boolean), rest = [part('iron', 'iron'), part('firewood', 'wood'), part('rock', 'rock'), part('money', '$')].filter(Boolean);
        return most.length ? `☾ For the Beacon: ${most.join(', ')}` : rest.length ? `☾ Beacon: ${rest.slice(0, 2).join(', ')}` : '☾ Go and light the Beacon!';
    },

    rise(moon) {
        if (Network.isHost && moon.powers.has('storm')) Survival.startStorm(Survival.dayLength * 0.4);
        Seats.each(() => Game.showMessage(`The ${moon.name} rises... ${moon.about}`, 7));
        Sound.play('howl');
        // No one sleeps under it
        Seats.each(() => { if (Player.state === 'sleeping') Player.state = 'idle'; });
    },
    // Whoever lived through it finds what fell from it
    set(moon) {
        const n = 2 + Math.floor(moon.stage / 2);
        Seats.each(() => {
            if (Player.isDead) return;
            Inventory.addItem('moon_shard', n);
            Game.showMessage(`You lived through the ${moon.name}. +${n} Moon Shard${n > 1 ? 's' : ''}`, 5);
        });
    },

    // On the host, when the fire on the Beacon burns
    broken(b) {
        const old = this.at(b.level || 0).name;
        b.lit = Math.max(1, this.evening());
        b.level = (b.level || 0) + 1;
        World.tell(`THE BEACON BURNS! The ${old} is broken. But a ${this.at(b.level).name} is on its way...`, 8);
        const what = this.NEW[b.level];
        this.then = { at: Survival.time + 8, text: `${what ? `You can now craft ${what}. ` : ''}The Repair Station tempers up to +${this.temper()}.` };
    },
    update() {
        if (this.then && Survival.time > this.then.at) { World.tell(this.then.text, 8); this.then = null; }
    },

    // The menu at the Beacon
    open(b) {
        Board.open('The Beacon', this.stage() ? `Lit ${this.stage()} time${this.stage() > 1 ? 's' : ''}. Each fire breaks a moon, and wakes the next.` : 'Its fire breaks the moon that haunts the town.', b.x, () => {
            const cost = this.cost(), can = Inventory.canAfford(cost), m = this.at(this.stage());
            return [
                { icon: 'moon_shard', title: `${m.name}: every third night`, detail: m.about, info: true, good: true },
                ...Object.keys(cost).map(id => { const have = Inventory.countItem(id); return { icon: id, title: `${cost[id]} ${Inventory.ITEMS[id].name}`, detail: `You have ${have}${id === 'moon_shard' ? '. They fall on nights of the moon.' : id === 'relic' ? '. Bosses below keep them.' : ''}`, good: have >= cost[id], info: true }; }),
                { icon: 'torch', title: `BREAK THE ${m.name.toUpperCase()}`, detail: can ? 'A worse one will follow. Are you ready?' : 'Something is missing.', can, act: () => {
                    if (b.state === 'work' || !Inventory.payCost(cost)) return;
                    b.ready = Survival.time + Town.WORK;
                    b.state = 'work';
                    Game.closeMenus();
                    World.fx('build', b.x, b.y + 20);
                    World.tell('The Beacon is made ready!', 3);
                } }
            ];
        });
    }
};
