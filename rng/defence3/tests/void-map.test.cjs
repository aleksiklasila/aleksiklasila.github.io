// Void tiles (map.js generateVoid, TYPE_VOID) on every map type: about the
// density's share of the map, every other tile reachable on foot from every
// other, nothing standing or built on it, ground units blocked and flying
// ones not, areas all void or all not, the mines a share of the tiles left,
// the same layout from the same seed.
//   node tests/void-map.test.cjs [type ...]
'use strict';
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const TYPES = process.argv.slice(2).length ? process.argv.slice(2) : ['random', 'arena', 'island', 'islands', 'solar_system', 'crossroads', 'circle', 'maze', 'rivers'];
const SIZE = 96, DENSITY = 25, PER = Math.floor(SIZE * SIZE * 0.3 / 2);
const world = new H.World({});
for (const type of TYPES) {
    const inst = world.spawn('void-' + type, {
        simWorker: false,
        controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': String(SIZE), 'cfg-map-type': type, 'cfg-void-density': String(DENSITY),
            'cfg-gold-count': String(PER), 'cfg-astar-mine-count': String(PER), 'cfg-full-vis': 'full' }
    });
    inst.eval('startSoloGame();');
    const r = JSON.parse(inst.eval(`JSON.stringify((() => {
        gameTick();
        const W = GRID_W, n = W * GRID_H;
        let voids = 0, floors = 0;
        for (let t = 0; t < n; t++) { if (cellType[t] === TYPE_VOID) voids++; else if (cellType[t] === TYPE_FLOOR) floors++; }
        // (Every tile not void in one 4-connected piece: mines are walls only until mined.)
        const seen = new Uint8Array(n), q = new Int32Array(n);
        let start = -1; for (let t = 0; t < n; t++) if (cellType[t] !== TYPE_VOID) { start = t; break; }
        let h = 0, tl = 0, reached = 0;
        if (start >= 0) { q[tl++] = start; seen[start] = 1; }
        while (h < tl) {
            const u = q[h++]; reached++;
            const x = u % W;
            for (const v of [x + 1 < W ? u + 1 : -1, x > 0 ? u - 1 : -1, u + W < n ? u + W : -1, u - W])
                if (v >= 0 && !seen[v] && cellType[v] !== TYPE_VOID) { seen[v] = 1; q[tl++] = v; }
        }
        // Areas: all void or all not.
        let mixed = 0;
        for (const a of areas) { if (!a || !a.cells || !a.cells.length) continue; const v0 = cellType[a.cells[0]] === TYPE_VOID; for (const c of a.cells) if ((cellType[c] === TYPE_VOID) !== v0) { mixed++; break; } }
        // Nothing on void.
        let onVoid = 0;
        for (const m of [...goldMines, ...astarMines]) if (cellType[m.gy * W + m.gx] !== TYPE_WALL) onVoid++;
        for (const s of [...towers, ...barracks, ...collectorSpawners]) if (cellType[s.gy * W + s.gx] === TYPE_VOID) onVoid++;
        let unitsOnVoid = 0;
        for (const u of units) { const gx = Math.floor(u.x / TILE), gy = Math.floor(u.y / TILE); if (!u.isFlying && cellType[gy * W + gx] === TYPE_VOID) unitsOnVoid++; }
        // A void tile for each walker, the walls and building.
        let probe = null;
        for (let t = 0; t < n && !probe; t++) if (cellType[t] === TYPE_VOID) {
            const gx = t % W, gy = Math.floor(t / W);
            probe = { ground: canUnitOccupyTile({ owner: 0, isFlying: false }, gx, gy), flying: canUnitOccupyTile({ owner: 0, isFlying: true }, gx, gy),
                builder: canUnitOccupyTile({ owner: 0, workerType: 'builder', isFlying: false }, gx, gy),
                wall: simMoveWallGrid()[t], classWall: _navClassWalls(NAV_PROFILE_BUILD)[t], build: canBuildAt(gx, gy, 0), entity: !!getTileEntityRef(gx, gy) };
        }
        const hashOf = () => { let x = 2166136261; for (let t = 0; t < n; t++) x = Math.imul(x ^ cellType[t], 16777619); return x >>> 0; };
        const counts = mapMineCounts(), mines = goldMines.length + astarMines.length, share = MAP_VOID.share, circleR = MAP_VOID.circleR, rooms = MAP_VOID.spawns && MAP_VOID.spawns.length;
        // The same layout from the same seed.
        const again = () => { rng = mulberry32(99); resetWorldState(); generateVoid(2); return hashOf(); };
        const h1 = again(), h2 = again();
        return { n, voids, floors, reached, notVoid: n - voids, mixed, onVoid, unitsOnVoid, probe, share, counts, mines, h1, h2, circleR, rooms };
    })())`));
    const pct = (100 * r.voids / r.n).toFixed(1);
    console.log(type.padEnd(13), 'void', pct + '%', 'mines', r.mines, '/', r.counts[0] + r.counts[1], 'share', r.share.toFixed(3), type === 'circle' ? 'R ' + r.circleR.toFixed(1) : '', type === 'maze' ? 'rooms ' + r.rooms : '');
    if (type === 'circle') assert(r.voids >= r.n * 0.2, type + ': the corners are void');
    else assert(r.voids > r.n * (DENSITY - 12) / 100 && r.voids < r.n * (DENSITY + 15) / 100, type + ': void near the density (' + pct + '%)');
    assert.equal(r.reached, r.notVoid, type + ': every tile not void reachable from every other');
    assert.equal(r.mixed, 0, type + ': no area both void and not');
    assert.equal(r.onVoid, 0, type + ': no mine or building on void');
    assert.equal(r.unitsOnVoid, 0, type + ': no ground unit starts on void');
    assert.deepEqual(r.probe, { ground: false, flying: true, builder: false, wall: 1, classWall: 1, build: false, entity: false }, type + ': void blocks ground units, not flyers, holds nothing');
    assert(r.mines <= r.counts[0] + r.counts[1] && r.counts[0] + r.counts[1] <= Math.ceil(2 * PER * r.share), type + ': mines a share of the tiles left');
    assert(r.mines > 0, type + ': the map has mines');
    assert.equal(r.h1, r.h2, type + ': the same void from the same seed');
    world.kill && world.kill(inst);
}
// A starting army bigger than the floor near its spawn holds: the units that do not fit are moved to free places
// (sim_occupancy.js occupancySpawn, occ.rs occ_find), never into the void or onto a wall (~8% of them stood in the
// void for good before).
{
    const inst = world.spawn('void-crowd', { simWorker: false, controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-void-density': '40', 'cfg-max-pop': '65536' } });
    const r = JSON.parse(inst.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: { 'unit:norm': { 1: 20000 }, 'unit:flying': { 1: 2000 } }, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        for (let k = 0; k < 5; k++) gameTick();
        const W = GRID_W; let ground = 0, fly = 0, onVoid = 0, onWall = 0;
        for (const u of units) { if (u.dead) continue; if (u.isFlying) { fly++; continue; } ground++; const t = Math.floor(u.y / TILE) * W + Math.floor(u.x / TILE); if (cellType[t] === TYPE_VOID) onVoid++; else if (cellType[t] === TYPE_WALL) onWall++; }
        return JSON.stringify({ ground, fly, onVoid, onWall });
    })()`));
    console.log('crowded start on 40% void:', JSON.stringify(r));
    assert(r.ground > 20000, 'most of the crowded army is made');
    assert.equal(r.onVoid, 0, 'no ground unit of a crowded start on void');
    assert.equal(r.onWall, 0, 'no ground unit of a crowded start on a wall');
}
console.log('PASS: void on every map type');
process.exit(0);
