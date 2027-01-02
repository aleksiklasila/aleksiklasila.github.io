// moons.js — The stages of the game. Every third night a moon rises that has a
// power of its own, and its beast with it. The first one shines until the Beacon
// falls. Each later one is kept by the boss of a stronghold: with its death the
// next one rises, new things can be made, and all monsters grow stronger. Who
// begins again behind the last gate meets them all once more, each with one more
// power. What one wears and wields grows along.
const Moons = {
    // comes: who walks that night. champion: the big one that comes once,
    // tough: how many times the health of its kind it has.
    LIST: [
        { name: 'Blood Moon', power: 'rage', about: 'They are fast, strong, and fear only blue fire.', comes: ['zombie'], champion: 'zombie', tough: 5, color: '#ff5040', disc: '#c83a2a', glow: '200,30,20', tint: '60,0,0', light: [1, 0, 0, 1] },
        { name: 'Frost Moon', power: 'cold', about: '12 degrees colder. Fires burn down fast, blows chill.', comes: ['zombie', 'zombie', 'wolf'], champion: 'polar_bear', tough: 5, color: '#80e0ff', disc: '#9fe6ff', glow: '60,180,255', tint: '0,30,70', light: [0.25, 0.7, 1, 0.8] },
        { name: 'Bone Moon', power: 'siege', about: 'The dead tear down walls.', comes: ['zombie'], champion: 'zombie', tough: 9, color: '#e8dcae', disc: '#e8dcae', glow: '220,200,130', tint: '45,40,10', light: [0.9, 0.8, 0.45, 0.6] },
        { name: 'Storm Moon', power: 'storm', about: 'A blizzard all night, and packs in it.', comes: ['zombie', 'wolf', 'wolf'], champion: 'polar_bear', tough: 6, color: '#c090ff', disc: '#b48aff', glow: '140,80,255', tint: '35,5,60', light: [0.6, 0.35, 1, 0.6] },
        { name: 'Black Moon', power: 'dark', about: 'No light in the sky. A giant of the dead walks.', comes: ['zombie', 'zombie', 'wolf'], champion: 'zombie', tough: 14, color: '#b0b0c8', disc: '#08080c', glow: '120,120,160', tint: '0,0,0', light: [0.5, 0.5, 0.7, 0.08] }
    ],
    ALSO: { rage: 'fast and strong', cold: 'bitter cold', siege: 'breaks walls', storm: 'a blizzard', dark: 'no light' },
    // What each stage brings
    NEW: ['', 'the Moon Blade and the Arrow Tower', 'the King\'s Coat, iron walls and the Dragon Blade', 'the Dragon Coat', 'the Moon Lamp'],
    NEAR: 520,

    // Which moon it is, counted through all journeys
    stage() { const s = World.story?.[0]; return s ? s.stage + World.plus * this.LIST.length : 0; },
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
    due() { const e = this.evening(); return e > 0 && e % 3 === 0; },
    // The one that shines now, or null
    now() {
        if (!Survival.isNight || !World.buildings?.byId || !this.due()) return null;
        const s = this.stage();
        return this._now?.stage === s ? this._now : (this._now = { ...this.at(s), stage: s });
    },
    has(power) { return !!this.now()?.powers.has(power); },
    // It will rise this evening
    tonight() { return !Survival.isNight && Survival.timeOfDay > 0.5 && this.due(); },

    // The evening of the next one
    next() { return Survival.isNight ? (Math.floor(this.evening() / 3) + 1) * 3 : Math.ceil(Survival.dayCount / 3) * 3; },
    slain(n) { World.tell(`The beast of the ${this.at(this.stage()).name} is dead!`, 5); },
    // Who has to be at the Beacon, and who is
    people(b) {
        const all = SpatialSyncDB.players.filter(p => !p.dead && !p.away);
        return { all: all.length, here: all.filter(p => !!p.under === !!b.under && Math.abs(p.x - b.x) < this.NEAR && Math.abs(p.y - b.y) < 250).length };
    },

    // What one works for, in one line
    goal() {
        const s = Story.s, m = this.now(), T = World.TILE_SIZE, far = x => `${Math.round(Math.abs(x - Player.x) / T)} m ${x < Player.x ? 'west' : 'east'}`;
        if (s.phase === 'town') return s.power < 35 ? '☾ The Beacon goes out. Feed it!' : m ? `☾ Hold the shield through the ${m.name}` : '☾ Feed the Beacon, and get ready to flee';
        if (s.phase === 'fall') return '☾ RUN! West, out through the gate!';
        if (s.phase === 'road') return `☾ The mine of the lost town: ${far(World.originX())}`;
        if (s.won) return '☾ Go through the gate, if you dare';
        const d = Dungeons.dungeons.find(d => d.hold === Math.min(3, s.stage - 1));
        return `☾ ${d.name}: ${far(d.worldX)}`;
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
        World.tell(`You lived through the ${moon.name}.${n ? ` ${n} Moon Shard${n > 1 ? 's' : ''} fell where you live.` : ''}`, 6);
    },

    seals(level) { const at = Dungeons.dungeons.filter(d => d.parts.some(p => p.need === level)); return !at.length ? '' : at.length === 1 ? ' A seal in the mine of the town can be broken.' : ` Seals break in ${at.length} mines.`; },
    update() {
        if (this.then && Survival.time > this.then.at) { World.tell(this.then.text, 8); this.then = null; }
    }
};
