'use strict';
// The tile-ordered cell-item lists kept from the tile journal
// (getCellItemsRowMajor, the snapshot's floor items, the per-type lists)
// drop a removed structure even when they are first read after its row
// expired (STRUCT_ROW_KEEP_TICKS): an expired structure reads no tile, and the
// lists' search went NaN on it and kept it for good. A running peer's lists
// then differed from a restored peer's (fresh) ones: the exact state hash at
// dk 4 differed by 224 structures after a resync, and a host's snapshot could
// list gone floor items.
const assert = require('node:assert/strict'), H = require('./net-harness.cjs');
const w = new H.World({ controls: H.SMALL_MATCH_CONTROLS }), i = w.spawn('cell-items-gone', { simWorker: false });
const out = JSON.parse(i.eval(`(() => {
    startSoloGame();
    const spots = [];
    for (let gy = 3; gy < GRID_H - 3 && spots.length < 40; gy += 2) for (let gx = 3; gx < GRID_W - 3 && spots.length < 40; gx += 2)
        if (!getTileEntityRef(gx, gy) && cellType[(grid[gy][gx]) - 1] !== TYPE_WALL) spots.push([gx, gy]);
    const placed = [];
    for (const [gx, gy] of spots) { placeBuilding(gx, gy, 'house', 0, { ignorePlacementRules: true, silent: true }); const e = getTileEntityRef(gx, gy); if (e && e.type === 'house') placed.push(e); }
    // (Read once with them in: the incremental lists start from here.)
    const n0 = getCellItemsRowMajor().length, f0 = _snapFloorItemsView().length, h0 = _cellItemsOfType('house').length;
    const gone = placed.filter((_, k) => k % 2 === 0);
    for (const b of gone) destroyBuilding(b);
    // (Not read again until the rows expired.)
    gameTime += STRUCT_ROW_KEEP_TICKS + STRUCT_ROW_STAGGER_TICKS; structRowsExpire();
    const expired = gone.filter(b => b._sr < 0 && b.gx === undefined).length;
    const fresh = [];
    for (const it of _activeTileEntities) { const c = grid[it.gy] && grid[it.gy][it.gx]; if (c && cellItemGet(c) === it) fresh.push(it); }
    const fs = new Set(fresh), stale = l => l.filter(e => !fs.has(e)).length;
    const rm = getCellItemsRowMajor(), fl = _snapFloorItemsView(), hs = _cellItemsOfType('house');
    // (A new structure on a tile whose old one expired takes its place.)
    const [rgx, rgy] = [gone[1]._hgx, gone[1]._hgy];
    placeBuilding(rgx, rgy, 'house', 0, { ignorePlacementRules: true, silent: true });
    const nb = getTileEntityRef(rgx, rgy), rm2 = getCellItemsRowMajor();
    return JSON.stringify({ placed: placed.length, gone: gone.length, expired, n0, f0, h0, rm: rm.length, fresh: fresh.length,
        staleRowMajor: stale(rm), staleFloor: stale(fl), staleHouses: stale(hs), houses: hs.length,
        replaced: rm2.includes(nb) && !rm2.includes(gone[1]), rm2: rm2.length,
        ordered: rm2.every((e, k) => k === 0 || (rm2[k - 1].gy * GRID_W + rm2[k - 1].gx) < e.gy * GRID_W + e.gx) });
})()`));
assert.ok(out.placed >= 20, JSON.stringify(out));
assert.equal(out.expired, out.gone, 'the removed houses expired: ' + JSON.stringify(out));
assert.equal(out.staleRowMajor, 0, 'getCellItemsRowMajor dropped the expired houses: ' + JSON.stringify(out));
assert.equal(out.rm, out.fresh, JSON.stringify(out));
assert.equal(out.staleFloor, 0, 'the snapshot floor items dropped them: ' + JSON.stringify(out));
assert.equal(out.staleHouses, 0, 'the house list dropped them: ' + JSON.stringify(out));
assert.equal(out.houses, out.h0 - out.gone, JSON.stringify(out));
assert.ok(out.replaced, 'a new house on the tile of an expired one: ' + JSON.stringify(out));
assert.equal(out.rm2, out.rm + 1);
assert.ok(out.ordered, 'still in tile order');
assert.deepEqual(i.errors, []);
console.log('PASS: cell-item lists drop structures whose rows expired before the next read (' + out.gone + ' of ' + out.placed + ')');
