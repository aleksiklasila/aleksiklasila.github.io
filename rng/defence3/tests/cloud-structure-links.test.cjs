// Structures joined by cloud portals: the groups beside a working pair's two ends are one (its size and effective
// levels); not by a portal under construction, another pair's or another player's; two pairs make a chain; finished
// by its builder's event they join, destroyed they part.
//   node tests/cloud-structure-links.test.cjs
'use strict';
const assert = require('node:assert/strict');
const { match } = require('./cloud-portal-common.cjs');
const r = match(`
    build(true);
    const idle = () => { for (let t = 0; t < 600; t++) { step(1); if (!_adjacencyNeedsRecalc && !_adjL.posted) { step(2 * ADJACENCY_BATCH_TICKS); return; } } };
    const row = (x, y, n, key = 'house', owner = 0) => { const a = []; for (let i = 0; i < n; i++) { if (!placeBuilding(x + i, y, key, owner, { ignorePlacementRules: true, silent: true })) throw new Error(key + ' ' + x); const e = getTileEntityRef(x + i, y) || cellItemGet(grid[y][x + i]); finish(e); a.push(e); } return a; };
    const A = row(20, 20, 3), B = row(90, 100, 4), C = row(90, 40, 5), E = row(20, 100, 2, 'house', 1), F = row(30, 60, 2, 'farm');
    const size = () => [A, B, C, E, F].map(g => g.map(e => e.effectiveGroupSize));
    const levels = () => [A, B, C].map(g => g[0].effectiveLevel);
    const out = {}, at = k => { idle(); out[k] = size(); out[k + 'L'] = levels(); };
    at('apart');
    const a0 = cloud('cloud_0a', 23, 20); at('oneEnd');
    const b0 = cloud('cloud_0b', 94, 100, 0, false); at('building');
    b0.energy = b0.maxEnergy; structProgressOps(b0, 0, 0); _waiBuilt(b0.gy * GRID_W + b0.gx, 0, 0); if (_wai.adjDue) { _wai.adjDue = false; recalculateAdjacency(); }
    at('finished');
    out.link = navPortalLinks(0) !== 0 || (settle(), navPortalLinks(0) !== 0);
    cloud('cloud_1a', 95, 40); at('otherPair');
    cloud('cloud_1a', 22, 100, 1); cloud('cloud_1b', 95, 44, 1); at('otherPlayer');
    const b1 = cloud('cloud_1b', 89, 100); at('chain');
    // (Another kind of structure beside a portal joins nothing but its own.)
    cloud('cloud_2a', 32, 60); cloud('cloud_2b', 19, 20); at('otherKind');
    lose(b0); at('lostOne');
    lose(b1); at('lostBoth');
    return out;`);
for (const k in r) console.log(k, JSON.stringify(r[k]));
const is = (k, a, b, c) => assert.deepEqual(r[k].slice(0, 3), [Array(3).fill(a), Array(4).fill(b), Array(5).fill(c)], k);
is('apart', 3, 4, 5); is('oneEnd', 3, 4, 5); is('building', 3, 4, 5);
is('finished', 7, 7, 5); is('otherPair', 7, 7, 5); is('otherPlayer', 7, 7, 5); is('chain', 12, 12, 12); is('otherKind', 12, 12, 12);
is('lostOne', 3, 9, 9); is('lostBoth', 3, 4, 5);
for (const k of ['apart', 'finished', 'chain', 'otherKind', 'lostBoth']) { assert.deepEqual(r[k][3], [2, 2], k + ": the other player's"); assert.deepEqual(r[k][4], [2, 2], k + ': the farms'); }
assert.ok(r.link, 'the same event gives the units their way');
assert.ok(r.finishedL[0] > r.apartL[0] || r.chainL[0] > r.apartL[0] || r.chainL[0] === r.chainL[2], 'levels follow the group');
console.log('PASS cloud portals join structure groups');
process.exit(0);
