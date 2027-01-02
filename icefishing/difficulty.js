// difficulty.js — How hard it is: by how far east one is, and by what
// those who play have chosen. What is chosen belongs to the world: the host
// sets it, everyone gets it, and it is saved with it.
const Difficulty = {
    originX: 0, // Set by Game.startNewGame()

    // In percent. safe: moons leave shards at dawn.
    VALUES: {
        inc: { name: 'INCOME', about: 'Rent, pay, drops and what you gather' },
        body: { name: 'SURVIVAL', about: 'How slowly you tire and how fast you recover' },
        foe: { name: 'MONSTERS', about: 'How strong and how many' },
        boss: { name: 'BOSSES', about: 'How strong' },
        safe: { name: 'MOON GIFTS', about: 'Shards fall where you live after each moon' }
    },
    STEPS: [25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500],
    PRESETS: {
        RELAXED: { inc: 100, body: 150, foe: 75, boss: 75, safe: true },
        NORMAL: { inc: 100, body: 100, foe: 100, boss: 100, safe: false },
        HARD: { inc: 100, body: 75, foe: 125, boss: 150, safe: false },
        BRUTAL: { inc: 100, body: 50, foe: 150, boss: 250, safe: false }
    },
    FOR: { RELAXED: 'For a first time', NORMAL: 'For one who knows games like this', HARD: 'For veterans, or two or three together', BRUTAL: 'For a group of veterans', CUSTOM: 'As you like it' },

    clean(o) {
        const out = { ...this.PRESETS.NORMAL };
        for (const k in out) if (k === 'safe') out.safe = !!o?.safe; else if (this.STEPS.includes(o?.[k])) out[k] = o[k];
        return out;
    },
    // Of the world one is in, or for the next one
    now() { return Game.running && World.story?.[0] || Menu.set.world || this.PRESETS.NORMAL; },
    of(k) { return (World.story?.[0]?.[k] ?? 100) / 100; },
    preset() { const o = this.now(); return Object.keys(this.PRESETS).find(n => Object.keys(this.VALUES).every(k => this.PRESETS[n][k] === o[k])) || 'CUSTOM'; },
    may() { return !Network.isClient; },
    change(values) {
        if (!this.may()) return;
        const o = this.clean({ ...this.now(), ...values });
        Menu.set.world = o;
        if (!Game.running) return;
        const was = this.preset();
        Object.assign(World.story[0], o);
        if (was !== this.preset()) World.tell(`Difficulty: ${this.preset().toLowerCase()}`, 2.5);
    },

    get safe() { return !!World.story?.[0]?.safe; },
    // So much of something instead of n. Parts of one come by chance.
    gain(n) { const v = n * this.of('inc'), low = Math.floor(v); return low + (Math.random() < v - low ? 1 : 0); },
    pay(n) { return Math.round(n * this.of('inc')); },

    // 0 in the town, up to 14 in the far east, down to -3 in the far west
    getLevel(worldX) { return Climate.danger(worldX); },

    // Returns distance from origin in meters (columns)
    getDistance(worldX) {
        return Math.abs(worldX - this.originX) / World.TILE_SIZE;
    },

    // Returns terrain multiplier for world generation (column-based, no player dependency)
    getTerrainMultiplier(colIndex) { return 1 + Math.max(0, Climate.line('danger', colIndex)) * 0.45; }
};
