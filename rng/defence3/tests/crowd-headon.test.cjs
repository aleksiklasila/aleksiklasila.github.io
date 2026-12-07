'use strict';
// Two own groups sent head-on through a one-tile gap in a wall (OPTIMIZATION_PROGRESS.md, 2026-12-06 round 3, fixes 19
// and 20): every unit gets to the far side, and no ground unit's centre is ever inside a wall tile. Without fix 20 the
// two crowds pressed into each other in the gap for good (mixed sizes: no swap fits); without fix 19 units at the
// gap's corners slid a pixel or two into the wall beside it. The last case is a corridor (the gap 6 tiles long, 120 a
// side): before fix 22 (clear_lane) both sides' fronts stood in it for good, 122 of 240 across.
const assert = require('assert');
const H = require('./net-harness.cjs');

function run(dk, n, seed, thick) {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-max-pop': '20000' } });
    const i = world.spawn('ho', { simWorker: false, url: 'http://localhost/?wasm64=0' });
    try {
        return i.eval(`(() => {
            startingResourcesConfig = normalizeStartingResourcesConfig({ spawnCounts: {}, researchLevels: {} });
            applyMainMenuControlsToRuntimeState(); startSoloGame();
            for (let x = 20; x < 108; x++) if (x !== 62) for (let y = 64; y < 64 + ${thick}; y++) { cellType[grid[y][x] - 1] = TYPE_WALL; simMoveTileTypeChanged(x, y); }
            const T = ['norm', 'ice_resistant', 'healer_unit', 'laser_resistant'], SEED = ${seed};
            const make = (y0, sx) => { const G = []; for (let k = 0; k < ${n}; k++) { const u = new Unit(T[(k + SEED) % T.length], 0, (50 + sx + (k % 16) * 1.5) * TILE, (y0 + Math.floor(k / 16) * 1.5) * TILE); units.push(u); G.push(u); players[0].popCount++; } return G.filter(u => !u.dead && u._us); };
            const A = make(44, (SEED * 7 % 5) * 0.37), B = make(76, (SEED * 3 % 5) * 0.41);
            for (let t = 0; t < NAV_BUILD_TICKS + 5; t++) gameTick();
            processAction({ action: 'move', unitIds: A.map(u => u.id), targetX: 62 * TILE + 16, targetY: 90 * TILE + 16 }, 0);
            processAction({ action: 'move', unitIds: B.map(u => u.id), targetX: 62 * TILE + 16, targetY: 38 * TILE + 16 }, 0);
            simDk = ${dk};
            const all = A.concat(B), C = _simUnitState.columns;
            const inWall = u => { if (C.mvFlags[u._si] & 32) return false; const tx = Math.floor(u.x / TILE), ty = Math.floor(u.y / TILE); return cellType[grid[ty][tx] - 1] === TYPE_WALL; };
            let wall = 0, done = -1;
            for (let t = 0; t * ${dk} < 4000 && done < 0; t++) {
                gameTick(); currentTick++;
                for (const u of all) if (inWall(u)) wall++;
                if (all.every(u => A.includes(u) ? u.y > (65 + ${thick}) * TILE : u.y < 62 * TILE)) done = (t + 1) * ${dk};
            }
            const across = A.filter(u => u.y > (65 + ${thick}) * TILE).length + B.filter(u => u.y < 62 * TILE).length;
            return { n: all.length, across, done, wall, audit: occupancyAudit().ok };
        })()`);
    } finally {
        world.instances.forEach(x => { try { x.kill({ silent: true }); } catch { } });
    }
}

for (const [dk, n, seed, thick] of [[1, 40, 0, 1], [4, 40, 0, 1], [1, 80, 1, 1], [4, 80, 1, 1], [1, 120, 2, 6]]) {
    const r = run(dk, n, seed, thick);
    console.log(`dk ${dk}, ${n} a side, layout ${seed}, wall ${thick} thick: ${r.across} of ${r.n} across${r.done >= 0 ? ' by tick ' + r.done : ''}; centres in a wall ${r.wall}`);
    assert.ok(r.audit, 'occupancy audit');
    assert.strictEqual(r.wall, 0, `dk ${dk} n ${n}: no ground unit's centre in a wall tile`);
    assert.ok(r.done >= 0, `dk ${dk} n ${n}: every unit across the gap by tick 4000 (${r.across} of ${r.n})`);
}
console.log('PASS: two groups pass each other head-on through a one-tile gap and corridor, none in the wall.');
process.exit(0);
