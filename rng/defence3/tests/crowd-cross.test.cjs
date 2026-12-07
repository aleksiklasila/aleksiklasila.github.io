'use strict';
// Groups sent far, crossing, and through another group's crowd: all arrive round their points.
// cross: A (from x 20) heads 88 tiles east, B (from y 16) 92 tiles south; they cross at (64, 64). A group's unit
// sent from further than 64 tiles (STEER_CROWD_TILES) kept its first steer's endless window (no end tick out of its
// destination's reach) and no distance (unit.mvNavLD -1) all the way in: never one of its crowd (k_combat_scan),
// it pressed on to its point, and the last of 240 settled 800 ticks after the rest (2026-12-06, mv.rs move_flow).
// through: A gathers at (62, 64); then B is sent from the north to (62, 100), its way through A's crowd.
// node tests/crowd-cross.test.cjs [--dk=1,4] [--n=120]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const dks = arg('dk', '1,4').split(',').map(Number), N = Number(arg('n', 120));
const TYPES = ['norm', 'ice_resistant', 'healer_unit', 'laser_resistant'];

function run(mode, dk) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-max-pop': '20000' } });
    const i = world.spawn('cross', { simWorker: false, url: 'http://localhost/?wasm64=0' });
    const r = i.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        const T = ${JSON.stringify(TYPES)}, C = _simUnitState.columns;
        const make = (x0, y0, cols) => { const G = []; for (let k = 0; k < ${N}; k++) { const u = new Unit(T[k % T.length], 0, (x0 + (k % cols) * 1.5) * TILE, (y0 + Math.floor(k / cols) * 1.5) * TILE); units.push(u); G.push(u); players[0].popCount++; } return G.filter(u => !u.dead && u._us); };
        const P = (x, y) => [x * TILE + 16, y * TILE + 16];
        const order = (G, p) => processAction({ action: 'move', unitIds: G.map(u => u.id), targetX: p[0], targetY: p[1] }, 0);
        const cross = ${JSON.stringify(mode)} === 'cross';
        const A = cross ? make(20, 58, 8) : make(50, 56, 16), B = cross ? make(58, 16, 10) : make(50, 20, 16);
        for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
        simDk = ${dk};
        let tick = 0;
        const step = n => { for (let t = 0; t * ${dk} < n; t++) { gameTick(); currentTick++; } tick += Math.ceil(n / ${dk}) * ${dk}; };
        const idle = G => G.filter(u => u.commandState === CMD_IDLE).length;
        const pa = cross ? P(108, 64) : P(62, 64), pb = cross ? P(64, 108) : P(62, 100);
        // (Within 30 tiles of its point on its way and no distance kept: not one of its crowd.)
        let unmarked = 0;
        const mark = (G, p) => { for (const u of G) if (u.commandState !== CMD_IDLE && Math.hypot(u.x - p[0], u.y - p[1]) < 30 * TILE && C.mvNavLD[u._si] === -1) unmarked++; };
        if (cross) { order(A, pa); order(B, pb); }
        else { order(A, pa); step(30); while (idle(A) < A.length && tick < 1500) step(30); order(B, pb); }
        const t0 = tick;
        let settled = -1;
        while (tick - t0 < 2400) {
            step(30); mark(A, pa); mark(B, pb);
            if (idle(A) + idle(B) === A.length + B.length) { settled = tick - t0; break; }
        }
        const dist = (G, p) => G.reduce((a, u) => a + Math.hypot(u.x - p[0], u.y - p[1]) / TILE, 0) / G.length;
        return { a: A.length, b: B.length, settled, unmarked, da: dist(A, pa), db: dist(B, pb), audit: occupancyAudit().ok };
    })()`);
    const errors = i.errors.map(e => String(e.stack || e).slice(0, 300));
    world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    return { ...r, errors };
}

for (const mode of ['cross', 'through']) for (const dk of dks) {
    const r = run(mode, dk);
    console.log(`${mode} dk ${dk}: ${r.a} + ${r.b} units, all arrived ${r.settled} ticks after B's order; mean from the points ${r.da.toFixed(2)} / ${r.db.toFixed(2)} tiles; unmarked samples ${r.unmarked}`);
    assert.deepEqual(r.errors, [], 'no errors');
    assert.ok(r.audit, 'occupancy bitmap consistent');
    assert.equal(r.unmarked, 0, `${mode} dk ${dk}: every unit near its point is one of its crowd (mvNavLD kept)`);
    // (cross: ~90 tiles at ~12 ticks a tile, the last ~150 ticks after the first; through: 36 tiles.)
    assert.ok(r.settled > 0 && r.settled <= (mode === 'cross' ? 1900 : 1600), `${mode} dk ${dk}: all arrive (${r.settled})`);
    assert.ok(r.da <= 4.5 && r.db <= 4.5, `${mode} dk ${dk}: both crowds round their points (${r.da.toFixed(2)}, ${r.db.toFixed(2)})`);
}
console.log('PASS: groups sent far, crossing and through another\'s crowd arrive round their points.');
process.exit(0);
