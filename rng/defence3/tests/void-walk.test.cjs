'use strict';
// Crowds across a void map: a ground group sent from one maze room to the
// other finds its way round the void and arrives, never standing on void; a
// flying group sent the same way flies straight over it.
//   node tests/void-walk.test.cjs [--type=maze] [--n=80] [--dk=1,4]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const TYPE = arg('type', 'maze'), N = Number(arg('n', 80)), dks = arg('dk', '1,4').split(',').map(Number);

for (const dk of dks) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '96', 'cfg-map-type': TYPE, 'cfg-void-density': '25', 'cfg-max-pop': '4096',
        'cfg-gold-count': '0', 'cfg-astar-mine-count': '0' } });
    const i = world.spawn('voidwalk', { simWorker: false });
    const r = i.eval(`(() => {
        startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
        applyMainMenuControlsToRuntimeState(); startSoloGame();
        const W = GRID_W, isVoid = (x, y) => { const gx = Math.floor(x / TILE), gy = Math.floor(y / TILE); return cellType[gy * W + gx] === TYPE_VOID; };
        // (Floor tiles nearest a point, for the groups' starts.)
        const floorNear = (cx, cy, k) => { const out = []; for (let r = 0; out.length < k && r < W; r++) for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
            if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= W || y >= GRID_H || out.length >= k) continue;
            if (cellType[y * W + x] === TYPE_FLOOR && !getTileEntityRef(x, y)) out.push([x, y]); } return out; };
        const rooms = (MAP_TYPE === 'maze' && MAP_VOID.spawns) || [{ gx: 12, gy: 12 }, { gx: W - 13, gy: GRID_H - 13 }];
        const [a, b] = [rooms[0], rooms[1]];
        const make = (type, tiles) => { const G = []; tiles.forEach(([x, y], k) => { const u = new Unit(type, 0, x * TILE + 16, y * TILE + 16); units.push(u); G.push(u); players[0].popCount++; }); return G.filter(u => !u.dead && u._us); };
        const ground = make('norm', floorNear(a.gx, a.gy, ${N})), fly = make('flying', floorNear(a.gx, a.gy, ${Math.max(8, N >> 3)}));
        for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
        simDk = ${dk};
        const dest = [b.gx * TILE + 16, b.gy * TILE + 16];
        processAction({ action: 'move', unitIds: ground.map(u => u.id), targetX: dest[0], targetY: dest[1] }, 0);
        processAction({ action: 'move', unitIds: fly.map(u => u.id), targetX: dest[0], targetY: dest[1] }, 0);
        let tick = 0, groundOnVoid = 0, flyOverVoid = 0, settled = -1;
        const idle = G => G.filter(u => u.commandState === CMD_IDLE).length;
        while (tick < 6000) {
            for (let t = 0; t * ${dk} < 20; t++) { gameTick(); currentTick++; }
            tick += Math.ceil(20 / ${dk}) * ${dk};
            for (const u of ground) if (!u.dead && isVoid(u.x, u.y)) groundOnVoid++;
            for (const u of fly) if (!u.dead && isVoid(u.x, u.y)) flyOverVoid++;
            if (idle(ground) === ground.length && idle(fly) === fly.length) { settled = tick; break; }
        }
        const dist = G => G.reduce((s, u) => s + Math.hypot(u.x - dest[0], u.y - dest[1]) / TILE, 0) / G.length;
        return { ground: ground.length, fly: fly.length, from: [a.gx, a.gy], to: [b.gx, b.gy], settled, groundOnVoid, flyOverVoid, dg: dist(ground), df: dist(fly), audit: occupancyAudit().ok };
    })()`);
    const errors = i.errors.map(e => String(e.stack || e).slice(0, 300));
    world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    console.log(`${TYPE} dk ${dk}: ${r.ground} ground + ${r.fly} flying from ${r.from} to ${r.to}; settled ${r.settled} ticks; mean from the point ${r.dg.toFixed(2)} / ${r.df.toFixed(2)} tiles; ground samples on void ${r.groundOnVoid}, flying over void ${r.flyOverVoid}`);
    assert.deepEqual(errors, [], 'no errors');
    assert.ok(r.audit, 'occupancy bitmap consistent');
    assert.equal(r.groundOnVoid, 0, 'no ground unit ever on void');
    assert.ok(r.flyOverVoid > 0, 'flying units cross over void');
    assert.ok(r.settled > 0, 'everyone arrives');
    assert.ok(r.dg <= 6 && r.df <= 4, `both groups round the point (${r.dg.toFixed(2)}, ${r.df.toFixed(2)})`);
}
console.log('PASS: ground crowds go round void, flyers over it.');
process.exit(0);
