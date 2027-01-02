// moons.js — The stages of the game. Every third night a moon rises that has a
// power of its own. Who has faced it can light the Beacon: that breaks it, new
// things can be made, and a worse one follows. But first the beast of that moon
// has to die: that counts for everyone (Story.s.beaten). After the fifth they come again,
// each time with one more power. What one wears and wields grows along.
const Moons = {
    // comes: who walks that night. champion: the big one that comes once,
    // tough: how many times the health of its kind it has.
    LIST: [
        { name: 'Blood Moon', power: 'rage', about: 'They are fast, strong, and fear only blue fire.', comes: ['zombie'], champion: 'zombie', tough: 5, color: '#ff5040', disc: '#c83a2a', glow: '200,30,20', tint: '60,0,0', light: [1, 0, 0, 1] },
        { name: 'Frost Moon', power: 'cold', about: '12 degrees colder. Fires burn down fast, blows chill.', comes: ['frozen_zombie', 'frozen_zombie', 'zombie', 'wolf'], champion: 'polar_bear', tough: 5, color: '#80e0ff', disc: '#9fe6ff', glow: '60,180,255', tint: '0,30,70', light: [0.25, 0.7, 1, 0.8] },
        { name: 'Iron Moon', power: 'siege', about: 'Dead miners in plate walk, and tear down walls.', comes: ['ironclad', 'ironclad', 'zombie'], champion: 'ironclad', tough: 6.5, color: '#e0a070', disc: '#c08a62', glow: '210,130,70', tint: '45,25,8', light: [0.9, 0.62, 0.4, 0.6] },
        { name: 'Storm Moon', power: 'storm', about: 'A blizzard all night, and wings in it.', comes: ['zombie_bat', 'zombie_bat', 'zombie', 'wolf'], champion: 'zombie_bat', tough: 28, color: '#c090ff', disc: '#b48aff', glow: '140,80,255', tint: '35,5,60', light: [0.6, 0.35, 1, 0.6] },
        { name: 'Black Moon', power: 'dark', about: 'No light in the sky. The Frost King walks.', comes: ['ironclad', 'frozen_zombie', 'zombie', 'zombie_bat'], champion: 'frost_king', tough: 2, color: '#b0b0c8', disc: '#08080c', glow: '120,120,160', tint: '0,0,0', light: [0.5, 0.5, 0.7, 0.08] }
    ],
    ALSO: { rage: 'fast and strong', cold: 'bitter cold', siege: 'breaks walls', storm: 'a blizzard', dark: 'no light' },
    // What each stage brings
    NEW: ['', 'the Moon Blade and the Arrow Tower', 'the King\'s Coat and iron walls', '', 'the Moon Lamp'],
    // What the Beacon does to the town
    WARN: ['', 'The people are afraid. They may turn on you.', 'The sun will not come back, and the town is lost.'],
    NEAR: 520,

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

    // The beast of the moon of this stage is dead
    beaten() { return Story.s.beaten > this.stage(); },
    // The evening of the next one
    next() { return Survival.isNight ? (Math.floor(this.evening() / 3) + 1) * 3 : Math.ceil(Survival.dayCount / 3) * 3; },
    slain(n) {
        World.tell(this.beaten() ? 'The beast is down!' : `The beast of the ${this.at(this.stage()).name} is dead! The Beacon can break this moon now.`, 6);
        if (n.moon) Story.s.beaten = this.stage() + 1;
    },
    // Who has to be at the Beacon, and who is
    people(b) {
        const all = SpatialSyncDB.players.filter(p => !p.dead && !p.away);
        return { all: all.length, here: all.filter(p => !!p.under === !!b.under && Math.abs(p.x - b.x) < this.NEAR && Math.abs(p.y - b.y) < 250).length };
    },

    // What one works for, in one line
    goal() {
        const s = this.stage(), b = Town.get('beacon'), m = this.at(s), cost = this.cost(), have = id => Inventory.countItem(id);
        if (Story.phase === 'ruin') return '☾ Look in the mine below the town';
        if (b?.state === 'work') return '☾ The Beacon is made ready';
        if (this.now()) return this.beaten() ? `☾ Live through the ${m.name}!` : Story.s.champ === this.evening() ? '☾ Kill the beast of this moon!' : '☾ The beast comes to who is above ground';
        const part = (id, name) => have(id) < cost[id] ? `${name} ${have(id)}/${cost[id]}` : '';
        if (!this.beaten()) return `☾ Get ready: ${m.name} on night ${this.next()}`;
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
    // With a safe income something falls from it for whoever lived
    set(moon) {
        if (!Network.isHost) return;
        const n = Difficulty.safe ? Difficulty.gain(2 + Math.floor(moon.stage / 2)) : 0, h = Story.home();
        // One lot for all
        if (n) World.addGroundItem(h.x + 60, Inventory.createItem('moon_shard', Math.min(30, n)), h.y);
        World.tell(`You lived through the ${moon.name}.${n ? ` ${n} Moon Shard${n > 1 ? 's' : ''} fell where you live.` : ''}${this.beaten() ? '' : ' But its beast got away. It comes again in three nights.'}`, 6);
    },

    // On the host, when the fire on the Beacon burns
    broken(b) {
        const old = this.at(b.level || 0).name;
        b.lit = Math.max(1, this.evening());
        b.level = (b.level || 0) + 1;
        World.tell(`THE BEACON BURNS! The ${old} is broken. But a ${this.at(b.level).name} is on its way...`, 8);
        const what = this.NEW[b.level];
        if (b.level === 3) Story.ruin();
        this.then = { at: Survival.time + 8, text: b.level === 3 ? 'The sky goes dark, and the sun does not come back. Smoke rises over the town. Someone may live, in the Old Mine below it.' : `${what ? `You can now craft ${what}. ` : ''}Things can be tempered up to +${this.temper()}.${this.seals(b.level)}` };
    },
    seals(level) { const at = Dungeons.dungeons.filter(d => d.parts.some(p => p.need === level)); return !at.length ? '' : at.length === 1 ? ' A seal in the mine of the town can be broken.' : ` Seals break in ${at.length} mines.`; },
    update() {
        if (this.then && Survival.time > this.then.at) { World.tell(this.then.text, 8); this.then = null; }
    },

    // The menu at the Beacon
    open(b) {
        Board.open('The Beacon', this.stage() ? `Lit ${this.stage()} time${this.stage() > 1 ? 's' : ''}. Each fire breaks a moon, and wakes the next.` : 'Its fire breaks the moon that haunts the town.', b.x, () => {
            const s = this.stage(), cost = this.cost(), paid = Inventory.canAfford(cost), m = this.at(s), who = this.people(b), beaten = this.beaten(), can = paid && beaten && who.here >= who.all && !this.now() && Story.phase !== 'ruin';
            const need = (...ids) => ids.filter(id => cost[id]), some = ids => ({ icon: ids[0], info: true, good: ids.every(id => Inventory.countItem(id) >= cost[id]), title: ids.map(id => id === 'money' ? `$${Inventory.countItem(id)}/${cost[id]}` : `${({ moon_shard: 'Shards', relic: 'Relics', iron: 'Iron', firewood: 'Wood', rock: 'Rock' })[id]} ${Inventory.countItem(id)}/${cost[id]}`).join('  ') });
            return [
                { icon: 'moon_shard', title: `${m.name}: every third night`, detail: m.about, info: true, good: true },
                { icon: 'moon_blade', title: beaten ? 'Its beast is dead' : 'Its beast still lives', detail: beaten ? 'This moon can be broken.' : 'It comes soon after dark, to who is above ground.', info: true, good: beaten },
                { ...some(need('moon_shard', 'relic')), detail: 'Beasts and bosses drop them.' },
                { ...some(need('iron', 'firewood', 'rock', 'money')), detail: 'One of you has to carry it all.' },
                { icon: 'campfire_on', title: who.all > 1 ? `Everyone has to be here: ${who.here}/${who.all}` : 'You are here', detail: this.WARN[s] || 'A worse moon will follow.', info: true, good: who.here >= who.all && !this.WARN[s] },
                { icon: 'gem', title: `Brings: ${[this.NEW[s + 1], `tempering to +${2 * (s + 2)}`].filter(Boolean).join(', ')}`.replace('the ', ''), detail: [this.seals(s + 1).trim(), s < 1 ? 'The rent grows.' : ''].filter(Boolean).join(' ') || 'Monsters grow stronger, and so can you.', info: true, good: true },
                { icon: 'torch', title: `BREAK THE ${m.name.toUpperCase()}`, detail: can ? s === 1 || s === 2 ? 'You keep only what you carry and drive. What is in chests is lost. Ready?' : 'Are you ready?' : Story.phase === 'ruin' ? 'First find those who are left, below the town.' : this.now() ? 'Not while it shines.' : !beaten ? 'Kill its beast first.' : paid ? 'Call the others.' : 'Something is missing.', can, act: () => {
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
