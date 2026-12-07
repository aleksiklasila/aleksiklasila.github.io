'use strict';
// Two groups walking head-on into each other where they meet on a movement block's edge (the occupancy jobs' 16-tile
// blocks, one phase each): both pass and arrive. Walkers swapped only within their own block, so two streams meeting
// on a block's edge stood there nose to nose for good (2026-12-06, mv.rs traffic_swap). In a corridor: no way round.
// node tests/crowd-block-edge.test.cjs [--dk=1,4] [--n=120] [--ticks=900]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const dks = arg('dk', '1,4').split(',').map(Number), N = Number(arg('n', 120)), TICKS = Number(arg('ticks', 900));

function run(dk) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-max-pop': '20000' } });
    const i = world.spawn('edge', { simWorker: false, url: 'http://localhost/?wasm64=0' });
    const r = i.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        // (A corridor 10 tiles wide (walls at x 56 and 67): no way round the other group.)
        for (let y = 0; y < GRID_H; y++) for (const x of [56, 67]) { cellType[grid[y][x] - 1] = TYPE_WALL; simMoveTileTypeChanged(x, y); }
        // (Group A above the edge at y = 32 tiles, B below it, the same columns; each heads for the other's side.)
        const A = [], B = [], cols = 12, rows = Math.ceil(${N} / cols);
        for (let k = 0; k < ${N}; k++) {
            const x = (58 + (k % cols) * 0.7) * TILE, ya = (24 + Math.floor(k / cols) * 0.7) * TILE, yb = (33 + Math.floor(k / cols) * 0.7) * TILE;
            const a = new Unit('norm', 0, x, ya); units.push(a); A.push(a); players[0].popCount++;
            const b = new Unit('norm', 0, x, yb); units.push(b); B.push(b); players[0].popCount++;
        }
        for (const G of [A, B]) for (let k = G.length - 1; k >= 0; k--) if (G[k].dead || !G[k]._us) G.splice(k, 1);
        for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
        const ta = [62 * TILE, 110 * TILE], tb = [62 * TILE, 4 * TILE];
        processAction({ action: 'move', unitIds: A.map(u => u.id), targetX: ta[0], targetY: ta[1] }, 0);
        processAction({ action: 'move', unitIds: B.map(u => u.id), targetX: tb[0], targetY: tb[1] }, 0);
        simDk = ${dk};
        // (Through: well past where the other group started, short of their points: no arrived crowd's edge in it.)
        const thru = u => !u.dead && (A.includes(u) ? u.y > 42 * TILE : u.y < 22 * TILE), done = G => G.filter(thru).length;
        const at = [];
        for (let t = 0; t * ${dk} < ${TICKS}; t++) { gameTick(); currentTick++; if ((t + 1) * ${dk} % 150 === 0) at.push([(t + 1) * ${dk}, done(A), done(B)]); }
        // (Those not there: where they stand.)
        const left = [...A, ...B].filter(u => !thru(u)).slice(0, 8).map(u => [u.id, (u.x / TILE).toFixed(1), (u.y / TILE).toFixed(1)]);
        return { a: A.length, b: B.length, at, left, audit: occupancyAudit().ok };
    })()`);
    const errors = i.errors.map(e => String(e.stack || e).slice(0, 300));
    world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    return { ...r, errors };
}

for (const dk of dks) {
    const r = run(dk);
    // (Through by the first sample from tick 450 on: ~60% over the walk's pace (13 ticks a tile, 20 tiles).)
    const [, da, db] = r.at.find(([t]) => t >= 450);
    console.log(`dk ${dk}: groups ${r.a} + ${r.b}; arrived by tick: ${r.at.map(([t, a, b]) => t + ' ' + a + '+' + b).join(', ')}${r.left.length ? '; not there: ' + JSON.stringify(r.left) : ''}`);
    assert.deepEqual(r.errors, [], 'no errors');
    assert.ok(r.audit, 'occupancy bitmap consistent');
    assert.ok(da >= r.a * 0.97 && db >= r.b * 0.97, `dk ${dk}: both groups pass each other on the block's edge by tick 450 (${da}/${r.a}, ${db}/${r.b})`);
}
console.log('PASS: two groups meeting head-on on a movement block\'s edge pass each other and arrive.');
process.exit(0);
