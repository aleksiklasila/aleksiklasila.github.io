// guard.js — What comes from other machines is looked at before it gets into
// the world: numbers that are numbers, things that exist, nothing too large.
const Guard = {
    // What a guest may add, and what about it has to be right
    ADD: {
        fishingHoles: null, campfires: null, tents: null, torches: null, groundItems: e => !!e.item, fishEggs: null, treeEggs: null, rockEggs: null, polarBearEggs: null,
        bridges: e => e.endCol >= e.startCol && e.endCol - e.startCol < 400, chests: e => !!e.inventory, tombstones: e => !!e.inventory, elevators: e => e.h > 0 && e.h <= 200,
        structures: e => Object.hasOwn(Build.KINDS, e.kind) && e.hp <= e.maxHp && e.maxHp <= 1000, vehicles: e => Object.hasOwn(Vehicles.KINDS, e.kind) && Array.isArray(e.riders),
        digs: e => e.w > 0 && e.h > 0 && e.w <= 80 && e.h <= 80, quests: e => Number.isInteger(e.n) && !!Quests.LIST[e.n] && e.need > 0
    },
    // Of these only some things can be changed
    ONLY: { story: ['help', 'go'], stock: [], npcs: ['push', 'aggro', 'chill'], quests: [], buildings: ['state', 'ready'], dungeonStates: [] },
    // Two may change these at once, so how much is sent, and not what is left
    DELTA: { npcs: ['hp'], quests: ['done'], structures: ['hp'], gates: ['durability'], buildings: ['cash'], story: ['food', 'power', 'saved'] },
    // Of a shop each kind of thing has its own number
    delta(name, k) { return !!this.DELTA[name]?.includes(k) || name === 'stock' && typeof k === 'string' && k.startsWith('c_'); },
    FX: ['slam', 'poof', 'wood', 'stone', 'build', 'blood', 'gold', 'snow', 'splash', 'boom', 'shot'],
    STATES: ['idle', 'walking', 'climbing', 'chopping', 'fishing', 'sleeping', 'riding', 'dying'],

    num(v, a = -1e7, b = 1e7) { return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a > 0 ? a : 0; },
    id(v) { return typeof v === 'string' && /^[\w-]{1,32}$/.test(v) && !/^(__proto__|constructor|prototype)$/.test(v); },
    text(v, most) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, most) : ''; },

    // Made anew from what such an item is here
    item(o) {
        const def = o && typeof o === 'object' && typeof o.id === 'string' && Object.hasOwn(Inventory.ITEMS, o.id) && Inventory.ITEMS[o.id];
        if (!def) return null;
        const out = { ...def, count: Math.round(this.num(o.count, 1, def.maxStack || 1)) };
        if (Number.isFinite(o.durability)) out.durability = this.num(o.durability, -1, Math.max(100, def.maxDurability || 0));
        else if (def.maxDurability) out.durability = def.maxDurability;
        if (typeof o.lit === 'boolean') out.lit = o.lit;
        if (o.plus) out.plus = Math.round(this.num(o.plus, 0, 99));
        return out;
    },
    // One thing that is known about something. Undefined if it can not be.
    value(key, v) {
        if (key === 'inventory') return Array.isArray(v) && v.length <= 40 ? v.map(i => this.item(i)) : undefined;
        if (key === 'item') return this.item(v) || undefined;
        if (key === 'riders') return Array.isArray(v) && v.length <= 8 && v.every(id => typeof id === 'string' && /^\w{1,12}(:\d)?$/.test(id)) ? [...v] : undefined;
        if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) < 1e7 ? v : undefined;
        if (typeof v === 'string') return v.length <= 40 ? v : undefined;
        return typeof v === 'boolean' || v === null ? v : undefined;
    },
    key(k) { return /^[a-zA-Z]\w{0,24}$/.test(k) && !/^(constructor|prototype)$/.test(k); },

    // Something new, or null
    entity(name, o) {
        if (!Object.hasOwn(this.ADD, name) || !o || typeof o !== 'object' || !this.id(o.id)) return null;
        const out = {}, keys = Object.keys(o);
        if (keys.length > 24) return null;
        for (const k of keys) { const v = this.key(k) ? this.value(k, o[k]) : undefined; if (v === undefined) return null; out[k] = v; }
        if (name !== 'quests' && !(typeof out.x === 'number' && out.x >= 0 && out.x <= World.WORLD_WIDTH * World.TILE_SIZE) || out.permanent) return null;
        if (out.y !== undefined && typeof out.y !== 'number') return null;
        return !this.ADD[name] || this.ADD[name](out) ? out : null;
    },
    // What is left of a change to e
    patch(name, e, changes) {
        const out = {}, only = this.ONLY[name];
        if (!changes || typeof changes !== 'object') return out;
        for (const k of Object.keys(changes).slice(0, 24)) {
            const v = changes[k];
            if (this.delta(name, k)) {
                // Only so much is there to take, and no more than whole
                if (Number.isFinite(v?.by) && Number.isFinite(e[k])) out[k] = Math.max(0, Math.min(e.maxHp ?? e.maxDurability ?? e.need ?? 1e4, e[k] + v.by));
                continue;
            }
            if (!this.key(k) || ['id', 'kind', 'type', 'permanent'].includes(k) || only && !only.includes(k)) continue;
            const clean = this.value(k, v);
            if (clean === undefined || e[k] !== undefined && e[k] !== null && typeof e[k] !== typeof clean) continue;
            if (k === 'x' && !(clean >= 0 && clean <= World.WORLD_WIDTH * World.TILE_SIZE)) continue;
            if (name === 'buildings' && k === 'state' && !(clean === 'work' && e.state !== 'work')) continue;
            out[k] = clean;
        }
        return out;
    },
    // How someone looks and where they are
    player(d) {
        d = d && typeof d === 'object' ? d : {};
        const hand = v => typeof v === 'string' && /^[a-z_]{0,24}\*?$/.test(v) ? v : '';
        return {
            x: this.num(d.x, 0, World.WORLD_WIDTH * World.TILE_SIZE), y: this.num(d.y, -2000, 2000), facing: d.facing < 0 ? -1 : 1, state: this.STATES.includes(d.state) ? d.state : 'idle',
            animFrame: Math.floor(this.num(d.animFrame, 0, 9)), swing: this.num(d.swing, 0, 1), hand: hand(d.hand), second: hand(d.second), light: !!d.light, under: !!d.under, dead: !!d.dead,
            ride: this.id(d.ride) ? d.ride : '', busy: this.id(d.busy) ? d.busy : '', flash: !!d.flash, away: !!d.away, name: this.text(d.name, 12)
        };
    },
    fx(d) {
        if (!d || !this.FX.includes(d.what) || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return null;
        const out = { what: d.what, x: d.x, y: d.y };
        for (const k of ['dx', 'dy', 'n']) if (d[k] !== undefined) out[k] = this.num(d[k], -9999, 9999);
        if (d.crit) out.crit = true;
        if (/^#[0-9a-f]{3,8}$/i.test(d.color)) out.color = d.color;
        return out;
    }
};
