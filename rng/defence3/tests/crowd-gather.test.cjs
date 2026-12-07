'use strict';
// A group of mixed sizes (8- to 24-px footprints) sent to one point, through a gap in a wall or over open ground:
// every unit arrives, and the crowd fills out round its point. Group members used to arrive at their crowd's edge
// (within 8 tiles, at a crowd as full as a 3x3 tiles' unit count said; further out they waited and tried again): the
// crowd grew back along the way they came (a column 7 tiles wide, 13 deep at 160 units), 24-px units never saw it
// full, and through a 2-tile gap some never settled. Now they press on until held up beside an arrived one of their
// crowd (2026-12-06, mv.rs boxed_near).
// node tests/crowd-gather.test.cjs [--dk=1,4] [--gap=2,40] [--n=160] [--ticks=1350]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const dks = arg('dk', '1,4').split(',').map(Number), gaps = arg('gap', '2,40').split(',').map(Number);
const N = Number(arg('n', 160)), TICKS = Number(arg('ticks', 1350));
const TYPES = ['norm', 'ice_resistant', 'healer_unit', 'laser_resistant'];

function run(dk, gap) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-max-pop': '20000' } });
    const i = world.spawn('gather', { simWorker: false, url: 'http://localhost/?wasm64=0' });
    const r = i.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        // (A wall across y = 64 but for a gap round x = 62.)
        const g0 = 62 - (${gap} >> 1);
        for (let x = 20; x < 108; x++) if (x < g0 || x >= g0 + ${gap}) { cellType[grid[64][x] - 1] = TYPE_WALL; simMoveTileTypeChanged(x, 64); }
        const T = ${JSON.stringify(TYPES)}, G = [];
        for (let k = 0; k < ${N}; k++) {
            const u = new Unit(T[k % T.length], 0, (44 + (k % 24) * 1.5) * TILE, (40 + Math.floor(k / 24) * 1.5) * TILE);
            units.push(u); G.push(u); players[0].popCount++;
        }
        for (let k = G.length - 1; k >= 0; k--) if (G[k].dead || !G[k]._us) G.splice(k, 1);
        for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
        const tx = 62 * TILE + 16, ty = 90 * TILE + 16;
        processAction({ action: 'move', unitIds: G.map(u => u.id), targetX: tx, targetY: ty }, 0);
        simDk = ${dk};
        let settled = -1;
        for (let t = 0; t * ${dk} < ${TICKS}; t++) {
            gameTick(); currentTick++;
            if (settled < 0 && G.every(u => u.commandState === CMD_IDLE)) settled = (t + 1) * ${dk};
        }
        const ds = G.map(u => Math.hypot(u.x - tx, u.y - ty) / TILE).sort((a, b) => a - b);
        const moving = G.filter(u => u.commandState !== CMD_IDLE).slice(0, 8).map(u => [u.id, (u.x / TILE).toFixed(1), (u.y / TILE).toFixed(1)]);
        return { n: G.length, settled, mean: ds.reduce((a, b) => a + b, 0) / ds.length, max: ds[ds.length - 1], moving, audit: occupancyAudit().ok };
    })()`);
    const errors = i.errors.map(e => String(e.stack || e).slice(0, 300));
    world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    return { ...r, errors };
}

for (const gap of gaps) for (const dk of dks) {
    const r = run(dk, gap);
    console.log(`gap ${gap} dk ${dk}: ${r.n} units, all arrived by tick ${r.settled}, from the point: mean ${r.mean.toFixed(2)} max ${r.max.toFixed(2)} tiles${r.moving.length ? '; still moving: ' + JSON.stringify(r.moving) : ''}`);
    assert.deepEqual(r.errors, [], 'no errors');
    assert.ok(r.audit, 'occupancy bitmap consistent');
    assert.ok(r.settled > 0, `gap ${gap} dk ${dk}: every unit arrives by tick ${TICKS}`);
    // (Mixed sizes: ~58 tiles of footprints. Round its point at about 2/3 full: a radius of ~5.5 tiles, mean ~3.7.
    // At the crowd's edge they were 5.2-5.8 on average (open ground, the gap), 9-13 tiles at most.)
    assert.ok(r.mean <= 4.5, `gap ${gap} dk ${dk}: the crowd round its point (mean ${r.mean.toFixed(2)} tiles)`);
    assert.ok(r.max <= 11, `gap ${gap} dk ${dk}: none far out (max ${r.max.toFixed(2)} tiles)`);
}
console.log('PASS: a mixed group gathers round its point, through a gap and over open ground.');
process.exit(0);
