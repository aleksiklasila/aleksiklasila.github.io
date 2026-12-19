// Cloud portals over a resync: a host's snapshot taken while crowds wait at the portals, and while the build for a
// portal just lost is under way, restored on two peers (one with other state before it): the same futures to the bit.
//   node tests/cloud-portal-snapshot.test.cjs
'use strict';
const assert = require('node:assert/strict');
process.env.SIM_WORKER = '0';
const { H, lib, controls } = require('./cloud-portal-common.cjs');
(async () => {
    const world = new H.World({ network: { latencyMs: 30, jitterMs: 5 }, controls, hashEvery: 1e9, recordParts: true, exactHashes: true, simWorker: false });
    const { host, guests } = await H.startHostedMatch(world, { guests: 1, controls });
    const all = [host, ...guests];
    const tick = 'lockstepBundleByTick[currentTick] = { tick: currentTick, packets: [], combinedChecksum: "" }; runOneTick();';
    host.eval(`(() => {${lib}
        build(false);
        globalThis.__q = cloud('cloud_1a', 50, 60); cloud('cloud_1b', 78, 60); cloud('cloud_0a', 48, 90); cloud('cloud_0b', 80, 30);
        const west = [], east = [];
        for (let k = 0; k < 90; k++) { west.push(spawn(k % 5 ? 'norm' : 'tank', 34 + k % 10, 52 + Math.floor(k / 10))); east.push(spawn('norm', 90 + k % 10, 52 + Math.floor(k / 10))); }
        settle(); order(west, 95, 70); order(east, 35, 70); step(130);
    })()`);
    const round = (name, before) => {
        if (before) host.eval(before);
        const text = host.eval('JSON.stringify(buildHostAuthoritativeStateSnapshot({ includeConfig: false, includeStaticMapState: true, includeGridTypes: true }))');
        const st = JSON.parse(host.eval('(() => { const C = _simUnitState.columns; let at = 0, by = 0; for (const u of units) { const r = C.mvReady[u._si]; if (r < 0 && (~r & 15) < 8) by++; } return JSON.stringify({ by, job: !!_navJob, links: navPortalLinks(0) !== 0 }); })()'));
        const futures = all.map(i => { i.scratch.snapText = text; return i.eval(`(() => { applyAuthoritativeStateSnapshot(JSON.parse(__scratch.snapText)); const out = [__exactStateHash()]; for (let n = 0; n < 500; n++) { ${tick} if (n % 5 === 0 || n < 40) out.push(__exactStateHash()); } return JSON.stringify({ out, pos: units.map(u => [u.id, u.x, u.y]), audit: (occupancyAudit() || { ok: true }).ok }); })()`); });
        const F = futures.map(f => JSON.parse(f));
        const k = F[0].out.findIndex((h, i) => h !== F[1].out[i]);
        console.log(name, JSON.stringify(st), 'first difference', k, 'audit', F.map(f => f.audit));
        assert.equal(k, -1, name + ': the same futures');
        assert.deepEqual(F[0].pos, F[1].pos);
        assert.ok(F.every(f => f.audit), name + ': occupancy exact');
        return st;
    };
    const a = round('crossing');
    assert.ok(a.by > 10, 'units on their way by portals in the snapshot');
    // A patch's regions: where a unit that differed can be by now, through the portals too (a unit near the partner kept
    // its difference, and the guest asked again: multiplayer-corruption-fuzz towerGone).
    const W = JSON.parse(host.eval(`(() => {
        const r = (x, y) => Math.floor(y / SNAP_REGION_TILES) * 1024 + Math.floor(x / SNAP_REGION_TILES);
        const widen = (x, y, age) => _snapWidenForAge({ ageTicks: age, regions: new Set([r(x, y)]) }).regions;
        const n = widen(47, 60, 20), far = widen(20, 20, 4);
        return JSON.stringify({ ends: navPortalEnds().length, near: n.has(r(50, 60)), partner: n.has(r(78, 60)), beyond: n.has(r(82, 60)), other: n.has(r(80, 8)), far: far.has(r(78, 60)) || far.has(r(80, 30)) });
    })()`));
    console.log('patch regions', JSON.stringify(W));
    assert.deepEqual(W, { ends: 4, near: true, partner: true, beyond: true, other: false, far: false });
    host.eval(`(() => {${lib} order(units.filter(u => u.owner === 0 && u.x > MX * TILE), 35, 70); step(60); })()`);
    const b = round('a portal just lost', `(() => {${lib} lose(getTileEntityRef(50, 60)); })(); for (let i = 0; i < 2; i++) { ${tick} }`);
    assert.ok(b.job, 'a build under way in the snapshot');
    console.log('PASS cloud portals over a resync');
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
