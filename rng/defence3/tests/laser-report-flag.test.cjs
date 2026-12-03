// A unit's laser report flag (unit.lzEv: one report a unit a tick) is cleared the tick it is set (laser.rs
// k_laser_report), so none is left between ticks. It was cleared at the next tick by the last tick's reporting slots:
// a unit the online relayout moved in between kept its flag and never reported again (its owner's shrine income gone
// on that peer; a restored peer, every flag clear, reported: a desync after every resync in lines of lasers).
//   node tests/laser-report-flag.test.cjs
'use strict';
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');

const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '60', 'cfg-map-type': 'arena' } });
const inst = world.spawn('laserflag', { simWorker: false });
inst.eval('startSoloGame();');
(async () => {
    await world.run(1500);
    const r = JSON.parse(inst.eval(`JSON.stringify((() => {
    for (const t of towers.slice()) destroyBuilding(t);
    // Lasers of owner 0 in a grid (their beams along rows and columns); owner 1's units on every other tile there.
    const placed = [];
    for (let row = 0; row < 6; row++) {
        const gy = 10 + row * 3;
        for (const gx of [8, 12, 16]) {
            if (!placeBuilding(gx, gy, 'laser', 0, { ignorePlacementRules: true, silent: true })) continue;
            const e = getTileEntityRef(gx, gy);
            if (!e) continue;
            e.underConstruction = false; if (typeof structureWallSync === 'function') structureWallSync(e);
            e.effectiveLevel = 5; placed.push(e);
        }
    }
    let made = 0;
    for (let gy = 10; gy <= 25; gy++) for (let gx = 8; gx <= 16; gx++) {
        if (getTileEntityRef(gx, gy)) continue;
        const u = new Unit('norm', 1, gx * TILE + TILE / 2, gy * TILE + TILE / 2);
        units.push(u); unitAdded(u); made++;
    }
    globalThis.__lf = { reports: 0, left: 0, ticks: 0, firstLeft: '' };
    const f = laserBeamsTick;
    laserBeamsTick = function () {
        const out = f.apply(this, arguments);
        const L = globalThis.__lf, C = _simUnitState.columns, ev = C.lzEv, n = _simUnitState.owners.length;
        L.ticks++; L.reports += _laserMap.out ? _laserMap.out[0] : 0;
        for (let s = 0; s < n; s++) if (ev[s]) { L.left++; if (!L.firstLeft) L.firstLeft = 'tick ' + gameTime + ' slot ' + s; }
        return out;
    };
    return { lasers: placed.length, made };
})())`));
assert.ok(r.lasers >= 10, 'lasers placed: ' + r.lasers);
{
    await world.run(3000);
    const L = JSON.parse(inst.eval('JSON.stringify(globalThis.__lf)'));
    console.log(JSON.stringify({ ...r, ...L }));
    assert.ok(L.ticks > 20 && L.reports > 0, 'units on the beams reported: ' + JSON.stringify(L));
    assert.equal(L.left, 0, 'no report flag left after a tick: ' + JSON.stringify(L));
    assert.deepEqual(inst.errors.map(e => String(e.message || e).slice(0, 200)), [], 'no errors');
    console.log('PASS laser-report-flag');
}
})().catch(e => { console.error(e); process.exit(1); });
