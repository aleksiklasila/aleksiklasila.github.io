'use strict';
// Out of a packed crowd's middle: a group of 160 (8- to 24-px footprints) gathers round a point; then the 16 units
// nearest its middle are sent alone, one after another, 20 tiles out each way; then the rest as a group. Every one
// gets out of the crowd and arrives. A 24-px unit among 16-px ones never fitted a swap (only the partner's place,
// shifted back by half the widths' difference, was tried for it): it slept in the crowd's middle for good
// (2026-12-06, occ.rs swap).
// node tests/crowd-exit.test.cjs [--dk=1,4] [--n=160] [--k=16]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const dks = arg('dk', '1,4').split(',').map(Number), N = Number(arg('n', 160)), K = Number(arg('k', 16));
const TYPES = ['norm', 'ice_resistant', 'healer_unit', 'laser_resistant'];

function run(dk) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-max-pop': '20000' } });
    const i = world.spawn('exit', { simWorker: false, url: 'http://localhost/?wasm64=0' });
    const r = i.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        const T = ${JSON.stringify(TYPES)}, G = [];
        for (let k = 0; k < ${N}; k++) { const u = new Unit(T[k % T.length], 0, (44 + (k % 24) * 1.5) * TILE, (30 + Math.floor(k / 24) * 1.5) * TILE); units.push(u); if (!u.dead && u._us) G.push(u); players[0].popCount++; }
        for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
        simDk = ${dk};
        let tick = 0;
        const step = n => { for (let t = 0; t * ${dk} < n; t++) { gameTick(); currentTick++; } tick += Math.ceil(n / ${dk}) * ${dk}; };
        const P = (x, y) => [x * TILE + 16, y * TILE + 16], pc = P(62, 64);
        processAction({ action: 'move', unitIds: G.map(u => u.id), targetX: pc[0], targetY: pc[1] }, 0);
        step(30); while (G.some(u => u.commandState !== CMD_IDLE) && tick < 2000) step(30);
        const gathered = tick;
        step(60);
        const mid = G.slice().sort((a, b) => Math.hypot(a.x - pc[0], a.y - pc[1]) - Math.hypot(b.x - pc[0], b.y - pc[1])).slice(0, ${K});
        const dirs = [[20, 0], [-20, 0], [0, 20], [0, -20], [14, 14], [-14, 14], [14, -14], [-14, -14]];
        const res = [];
        for (let k = 0; k < mid.length; k++) {
            const u = mid[k], d = dirs[k % dirs.length], p = P(62 + d[0], 64 + d[1]);
            processAction({ action: 'move', unitIds: [u.id], targetX: p[0], targetY: p[1] }, 0);
            let out = -1, arrive = -1;
            for (let t = 0; t < 600; t += ${dk}) {
                step(${dk});
                if (out < 0 && Math.hypot(u.x - pc[0], u.y - pc[1]) > 8 * TILE) out = t + ${dk};
                if (u.commandState === CMD_IDLE && t > 10) { arrive = t + ${dk}; break; }
            }
            res.push([u.id, _simUnitTypeNames[_simUnitState.columns.upT[u._si]], out, arrive]);
        }
        const rest = G.filter(u => !mid.includes(u)), pr = P(62, 100);
        processAction({ action: 'move', unitIds: rest.map(u => u.id), targetX: pr[0], targetY: pr[1] }, 0);
        let all = -1;
        for (let t = 0; t < 1500; t += 30) { step(30); if (rest.every(u => u.commandState === CMD_IDLE)) { all = t + 30; break; } }
        return { gathered, res, all, audit: occupancyAudit().ok };
    })()`);
    const errors = i.errors.map(e => String(e.stack || e).slice(0, 300));
    world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    return { ...r, errors };
}

for (const dk of dks) {
    const r = run(dk);
    const outs = r.res.map(e => e[2]), worst = Math.max(...outs.map(o => o < 0 ? 1e9 : o));
    console.log(`dk ${dk}: gathered by ${r.gathered}; out of the crowd (8 tiles) after ${outs.join(' ')} ticks; the rest arrived ${r.all} ticks after their order`);
    assert.deepEqual(r.errors, [], 'no errors');
    assert.ok(r.audit, 'occupancy bitmap consistent');
    for (const [id, tn, out, arrive] of r.res) {
        // (8 tiles at ~12 ticks a tile, through a packed crowd: ~100-150.)
        assert.ok(out > 0 && out <= 300, `dk ${dk}: ${tn} ${id} gets out of the crowd's middle (${out})`);
        assert.ok(arrive > 0, `dk ${dk}: ${tn} ${id} arrives`);
    }
    assert.ok(r.all > 0, `dk ${dk}: the rest arrive as a group`);
}
console.log('PASS: units in a packed crowd\'s middle get out and arrive.');
process.exit(0);
