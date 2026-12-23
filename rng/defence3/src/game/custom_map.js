"use strict";

// ============================================================
// DRAWN MAPS (the map editor's, audio_visual/map_editor.js)
// ============================================================
// A drawn map: { name, w, h, cells, spawns }. cells: its tiles row by row as runs, a count (none: one) and a letter:
// '.' floor, '#' void, 'e' an energy mine, 's' a star mine. spawns: [[x, y], ...], 2 to 8 of them, each on floor.
// MAP_TYPE 'custom' plays on CUSTOM_MAP; it travels with the editable config, so the simulation's worker and an online
// match's guests make the same map. Read only while a map is made: nothing of it runs in a match.
const CUSTOM_MAP_SIDE_MIN = 16, CUSTOM_MAP_SIDE_MAX = 256, CUSTOM_MAP_SPAWNS_MAX = 8;
const CUSTOM_FLOOR = 0, CUSTOM_VOID = 1, CUSTOM_ENERGY = 2, CUSTOM_STAR = 3;
const CUSTOM_MAP_LETTERS = '.#es';

function customMapEncode(tiles) {
    let out = '';
    for (let i = 0; i < tiles.length;) {
        const v = tiles[i];
        let j = i + 1;
        while (j < tiles.length && tiles[j] === v) j++;
        out += (j - i > 1 ? j - i : '') + CUSTOM_MAP_LETTERS[v];
        i = j;
    }
    return out;
}
// (null: not n tiles, or a letter of no tile.)
function customMapDecode(text, n) {
    const out = new Uint8Array(n);
    let at = 0, count = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        if (c >= 48 && c <= 57) { count = count * 10 + c - 48; if (count > n) return null; continue; }
        const v = CUSTOM_MAP_LETTERS.indexOf(text[i]), run = count || 1;
        if (v < 0 || at + run > n) return null;
        if (v) out.fill(v, at, at + run);
        at += run; count = 0;
    }
    return at === n && !count ? out : null;
}
// A map as saved, imported or received: checked and copied; null when it cannot be played.
function normalizeCustomMap(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const w = Math.floor(Number(raw.w)), h = Math.floor(Number(raw.h));
    for (const side of [w, h]) if (!(side >= CUSTOM_MAP_SIDE_MIN && side <= CUSTOM_MAP_SIDE_MAX)) return null;
    const tiles = typeof raw.cells === 'string' ? customMapDecode(raw.cells, w * h) : null;
    if (!tiles) return null;
    const spawns = [], seen = new Set();
    for (const s of Array.isArray(raw.spawns) ? raw.spawns : []) {
        const x = Math.floor(Number(s && s[0])), y = Math.floor(Number(s && s[1]));
        if (!(x >= 0 && y >= 0 && x < w && y < h) || tiles[y * w + x] !== CUSTOM_FLOOR || seen.has(y * w + x)) continue;
        seen.add(y * w + x); spawns.push([x, y]);
        if (spawns.length === CUSTOM_MAP_SPAWNS_MAX) break;
    }
    if (spawns.length < 2) return null;
    return { name: customMapName(raw.name), w, h, cells: customMapEncode(tiles), spawns };
}
function customMapName(name) { return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 32) || 'My map'; }

function customMapOn() { return MAP_TYPE === 'custom' && !!CUSTOM_MAP && CUSTOM_MAP.w === GRID_W && CUSTOM_MAP.h === GRID_H; }
// The void and who starts where (map.js generateVoid). Fewer players than places: the ones farthest from each other,
// from a place drawn from the match's seed on; and who gets which is drawn too, so a map is not the same start every
// time. (More players than places: map.js pickPlayerSpawns finds the rest.)
function customMapLayVoid(teamCount) {
    const tiles = customMapDecode(CUSTOM_MAP.cells, GRID_W * GRID_H);
    for (let t = 0; t < tiles.length; t++) if (tiles[t] === CUSTOM_VOID) cellType[t] = TYPE_VOID;
    const all = CUSTOM_MAP.spawns.map(([gx, gy]) => ({ gx, gy })), out = [];
    if (all.length) out.push(all.splice(Math.floor(rng() * all.length), 1)[0]);
    while (out.length < teamCount && all.length) {
        let best = 0, bestD = -1;
        for (let i = 0; i < all.length; i++) {
            let d = Infinity;
            for (const o of out) d = Math.min(d, detHypot(all[i].gx - o.gx, all[i].gy - o.gy));
            if (d > bestD) { bestD = d; best = i; }
        }
        out.push(all.splice(best, 1)[0]);
    }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    MAP_VOID.spawns = out;
}
// Its mines as map.js places them: [their tiles in the map's order, which are stars]. No more than `most` (the match's
// memory): spread over the map, both kinds alike.
function customMapMines(most) {
    const tiles = customMapDecode(CUSTOM_MAP.cells, GRID_W * GRID_H), taken = [];
    // (None of a kind that the settings give nothing: as on the other maps.)
    const energy = GOLD_MINE_MAX > 0, stars = ASTAR_MINE_MAX > 0;
    for (let t = 0; t < tiles.length; t++) if (tiles[t] === CUSTOM_ENERGY ? energy : tiles[t] === CUSTOM_STAR && stars) taken.push(t);
    const list = taken.length <= most ? taken : taken.filter((_, i) => Math.floor((i + 1) * most / taken.length) > Math.floor(i * most / taken.length));
    return [Int32Array.from(list), Uint8Array.from(list, t => tiles[t] === CUSTOM_STAR ? 1 : 0)];
}

// ---- the maps saved in this browser ----
const CUSTOM_MAPS_STORE = 'defence3.maps';
function customMapsSaved() {
    const out = new Map();
    try { for (const raw of JSON.parse(localStorage.getItem(CUSTOM_MAPS_STORE) || '[]')) { const map = normalizeCustomMap(raw); if (map) out.set(map.name, map); } } catch { }
    return out;
}
// (Throws when the browser's storage is full or off.)
function customMapsStore(maps) {
    localStorage.setItem(CUSTOM_MAPS_STORE, JSON.stringify([...maps.values()].sort((a, b) => a.name.localeCompare(b.name))));
}
function customMapSave(map) { const maps = customMapsSaved(); maps.set(map.name, map); customMapsStore(maps); }
function customMapDelete(name) { const maps = customMapsSaved(); maps.delete(name); customMapsStore(maps); }
