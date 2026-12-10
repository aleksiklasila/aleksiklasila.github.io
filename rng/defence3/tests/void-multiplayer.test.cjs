// Void in multiplayer: two peers (simulation workers) on void maps, random
// orders (moves, attack moves, places) for a while, then the guest taking the
// match again from the host (a full sync: the void from the snapshot): no
// throw, no divergence, the same void on both, no ground unit on void.
//   node tests/void-multiplayer.test.cjs [type ...]
'use strict';
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const TYPES = process.argv.slice(2).length ? process.argv.slice(2) : ['random', 'arena', 'island', 'islands', 'solar_system', 'crossroads', 'circle', 'maze', 'rivers'];
(async () => {
    for (const type of TYPES) {
        const world = new H.World({ seed: 7 });
        const { host, guests } = await H.startHostedMatch(world, {
            guests: 1, controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '48', 'cfg-map-type': type, 'cfg-void-density': '30', 'cfg-gold-count': '170', 'cfg-astar-mine-count': '170' }
        });
        const peers = [host, ...guests];
        world.simWorker = true;
        await H.playFor(world, peers, 20000, { stepMs: 250, chance: 0.6, seed: 3 });
        const g = guests[0], before = g.snapshotsApplied, gp = g.eval('myPeerId');
        host.eval(`hostSendFullMatchSync(connections.find(c => c.peer === ${JSON.stringify(gp)}), 'playing')`);
        assert.ok(await world.runUntil(() => g.snapshotsApplied > before && g.eval('gameStarted && !lockstepResyncPauseActive'), 30000, 50), type + ': the guest took the match again');
        await H.playFor(world, peers, 10000, { stepMs: 250, chance: 0.6, seed: 4 });
        H.checkHealthy(world, peers, { label: type });
        const views = peers.map(p => JSON.parse(p.eval(`JSON.stringify((() => {
            let h = 2166136261, voids = 0, onVoid = 0;
            for (let t = 0; t < cellType.length; t++) { h = Math.imul(h ^ (cellType[t] === TYPE_VOID ? 1 : 0), 16777619); if (cellType[t] === TYPE_VOID) voids++; }
            for (const u of units) { if (u.dead || u.isFlying) continue; const gx = Math.floor(u.x / TILE), gy = Math.floor(u.y / TILE); if (cellType[gy * GRID_W + gx] === TYPE_VOID) onVoid++; }
            return { h: h >>> 0, voids, onVoid, units: units.length, tick: gameTime };
        })())`)));
        console.log(type, JSON.stringify(views));
        assert(views[0].voids > 0, type + ': the map has void');
        assert.equal(views[0].h, views[1].h, type + ': the same void on both peers');
        for (const v of views) assert.equal(v.onVoid, 0, type + ': no ground unit on void');
    }
    console.log('PASS: void maps in multiplayer');
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
