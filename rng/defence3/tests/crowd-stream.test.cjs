'use strict';
// A spawner's stream to its rally point: 200 units of mixed sizes made one every 10 ticks, each sent alone to one
// point 60 tiles away. Every one arrives, pressing into the crowd there until held up beside an arrived one. A unit
// sent alone arrived only at its point's tile or boxed in within 3 tiles of it: once the crowd was wider than that,
// the rest pressed at its edge for good (45 of 200 at dk 1, 7 at dk 4; 2026-12-06, mv.rs move_flow, boxed_near).
// node tests/crowd-stream.test.cjs [--dk=1,4] [--n=200] [--every=10]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const dks = arg('dk', '1,4').split(',').map(Number), N = Number(arg('n', 200)), EVERY = Number(arg('every', 10));
const TYPES = ['norm', 'ice_resistant', 'healer_unit', 'laser_resistant'];

function run(dk) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-max-pop': '20000' } });
    const i = world.spawn('stream', { simWorker: false, url: 'http://localhost/?wasm64=0' });
    const r = i.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
        simDk = ${dk};
        const T = ${JSON.stringify(TYPES)}, G = [], tx = 62 * TILE + 16, ty = 90 * TILE + 16;
        const step = n => { for (let t = 0; t * ${dk} < n; t++) { gameTick(); currentTick++; } };
        for (let k = 0; k < ${N}; k++) {
            const u = new Unit(T[k % T.length], 0, 62 * TILE + ((k * 37) % 7 - 3) * 6, 30 * TILE); units.push(u); players[0].popCount++;
            if (!u.dead && u._us) { G.push(u); processAction({ action: 'move', unitIds: [u.id], targetX: tx, targetY: ty }, 0); }
            step(${EVERY});
        }
        // (The last one's walk: 60 tiles at ~12 ticks a tile, and the crowd's settling.)
        let after = -1;
        for (let t = 0; t < 1500; t += 30) { step(30); if (G.every(u => u.commandState === CMD_IDLE)) { after = t + 30; break; } }
        const moving = G.filter(u => u.commandState !== CMD_IDLE);
        const ds = G.map(u => Math.hypot(u.x - tx, u.y - ty) / TILE);
        return { n: G.length, after, moving: moving.length, at: moving.slice(0, 6).map(u => [u.id, (u.x / TILE).toFixed(1), (u.y / TILE).toFixed(1)]), mean: ds.reduce((a, b) => a + b, 0) / ds.length, audit: occupancyAudit().ok };
    })()`);
    const errors = i.errors.map(e => String(e.stack || e).slice(0, 300));
    world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    return { ...r, errors };
}

for (const dk of dks) {
    const r = run(dk);
    console.log(`dk ${dk}: ${r.n} units, all arrived ${r.after} ticks after the last was sent; mean from the point ${r.mean.toFixed(2)} tiles${r.moving ? '; still moving ' + r.moving + ': ' + JSON.stringify(r.at) : ''}`);
    assert.deepEqual(r.errors, [], 'no errors');
    assert.ok(r.audit, 'occupancy bitmap consistent');
    assert.equal(r.moving, 0, `dk ${dk}: every unit of the stream arrives`);
    assert.ok(r.mean <= 6, `dk ${dk}: the crowd round its point (mean ${r.mean.toFixed(2)} tiles)`);
}
console.log('PASS: a spawner\'s stream of single orders all arrive at its rally point\'s crowd.');
process.exit(0);
