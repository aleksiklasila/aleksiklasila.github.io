'use strict';
// Rally points that are crowded or out of reach (spr.rs k_spawn_births): 99
// barracks, a third each rallied to
//   A: open ground in a big crowd of held units,
//   B: the middle of a solid block of structures (no open tile within the
//      approach's six rings: a click there has no tile to head for),
//   C: open ground inside a closed ring of structures (an open tile, but out
//      of reach),
// spawning in rounds. A birth's rally is an order like a player's click: every
// newborn has one (its way, or a pending target), and it gets as close as it
// can (to the crowd's edge, the block's or the ring's side; its pending target
// and the closest tile it can reach: pp.rs, the move kernel's no-way event).
// A group the player orders to the same points by clicking ends the same way.
//   node tests/rally-crowded-unreachable.test.cjs
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const CONTROLS = { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-max-pop': '4096' };
(async () => {
    const world = new H.World({ controls: CONTROLS });
    const host = world.spawn('host', { controls: CONTROLS, simWorker: false });
    host.eval('startSoloGame();');
    await world.run(1500);
    const setup = JSON.parse(host.eval(`(() => {
        matchFullVisibility = true;
        const open = (gx, gy) => { const c = grid[gy] && grid[gy][gx]; return c && cellType[(c) - 1] === 0 && !cellItemGet(c) && !getTileEntityRef(gx, gy); };
        const place = (key, gx, gy) => { if (!open(gx, gy) || !placeBuilding(gx, gy, key, 0, { ignorePlacementRules: true, silent: true })) return null; const b = getTileEntityRef(gx, gy); if (b && b.underConstruction) markConstructionComplete(b); if (b) b.energy = b.maxEnergy; return b; };
        const S = { A: [64, 100], B: [26, 26], C: [100, 26] };
        // B: a solid 17 x 17 block of towers around its point.
        let nB = 0;
        for (let y = S.B[1] - 8; y <= S.B[1] + 8; y++) for (let x = S.B[0] - 8; x <= S.B[0] + 8; x++) if (place('watch_tower', x, y)) nB++;
        // C: a closed ring (15 x 15, two thick) around its point.
        let nC = 0;
        for (let y = S.C[1] - 7; y <= S.C[1] + 7; y++) for (let x = S.C[0] - 7; x <= S.C[0] + 7; x++)
            if (Math.max(Math.abs(x - S.C[0]), Math.abs(y - S.C[1])) >= 6 && place('watch_tower', x, y)) nC++;
        S.wallB = nB; S.wallC = nC;
        // A: 400 held units around its point.
        let crowd = 0;
        for (let i = 0; crowd < 400 && i < 4000; i++) {
            const x = S.A[0] - 10 + (i % 21), y = S.A[1] - 10 + Math.floor(i / 21) % 21;
            if (!open(x, y)) continue;
            for (let k = 0; k < 2 && crowd < 400; k++) { const u = simSpawnUnit('norm', 0, x * TILE + 8 + 16 * k, y * TILE + 16, 1); unitAdded(u); u.holdPosition = true; crowd++; }
        }
        S.crowd = crowd;
        // 99 barracks in rows between them; rallies A, B, C in turn.
        const rallies = [S.A, S.B, S.C], bars = [];
        for (let gy = 50; gy <= 82 && bars.length < 99; gy += 5) for (let gx = 6; gx <= 122 && bars.length < 99; gx += 5) {
            const b = place('barrack_norm', gx, gy);
            if (!b) continue;
            const r = rallies[bars.length % 3];
            b.rallyX = r[0] * TILE + 16; b.rallyY = r[1] * TILE + 16;
            bars.push({ id: b.id, gx, gy, r: bars.length % 3 });
        }
        S.bars = bars.length;
        __scratch.bars = bars; __scratch.S = S; __scratch.born = [];
        // A clicked group for each point: 12 units each, from the barracks' rows.
        __scratch.click = [[], [], []];
        for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
            const x = 20 + r * 40 + (i % 4), y = 46 + Math.floor(i / 4);
            if (!open(x, y)) continue;
            const u = simSpawnUnit('norm', 0, x * TILE + 16, y * TILE + 16, 1); unitAdded(u); __scratch.click[r].push(u.id);
        }
        for (let r = 0; r < 3; r++) { const p = rallies[r]; processAction({ action: 'attackMove', unitIds: __scratch.click[r], targetX: p[0] * TILE + 16, targetY: p[1] * TILE + 16 }, 0); }
        return JSON.stringify(S);
    })()`));
    console.log('setup', JSON.stringify(setup));
    assert.ok(setup.wallB >= 280 && setup.wallC >= 100, 'the block and the ring are built');
    assert.ok(setup.crowd >= 350, 'the crowd stands');
    assert.ok(setup.bars >= 90, 'the barracks are placed');
    // A round: one unit queued (paid) at every barrack, the queue run; the newborns, each with its rally (r) and
    // birth place, and whether it has an order (its way, or a pending target) at once.
    const round = () => JSON.parse(host.eval(`(() => {
        const S = __scratch.S, bars = __scratch.bars;
        players[0].popCount = 0; playerPopCaps[0] = 100000;
        for (const e of bars) { const b = getTileEntityRef(e.gx, e.gy); if (!b) continue; spawnQueuePush(b, 1); b._qPaid = b._qReq; }
        const n0 = nextUnitId;
        processGlobalSpawnerQueue();
        let noOrder = 0;
        const byBar = new Map(bars.map(e => [e.gx + ',' + e.gy, e.r]));
        for (let id = n0; id < nextUnitId; id++) {
            const u = getUnitById(id);
            if (!u || u.owner !== 0) continue;
            // (Its barrack: the nearest one; they stand 5 tiles apart.)
            let best = null, bd = 1e9;
            for (const e of bars) { const d = Math.hypot(e.gx + 0.5 - u.x / TILE, e.gy + 0.5 - u.y / TILE); if (d < bd) { bd = d; best = e; } }
            if (!best) continue;
            const has = (u.path && u.path.length > 0) || !!u._pendingPathTarget;
            if (!has) noOrder++;
            __scratch.born.push({ id, r: best.r, bx: u.x / TILE, by: u.y / TILE });
        }
        return JSON.stringify({ born: nextUnitId - n0, noOrder });
    })()`));
    let born = 0;
    for (let i = 0; i < 4; i++) {
        const r = round();
        console.log('round', i, JSON.stringify(r));
        assert.equal(r.noOrder, 0, 'every newborn has its rally order (a way or a pending target)');
        born += r.born;
        await world.run(2000);
    }
    assert.ok(born >= 300, 'the barracks spawned');
    const look = () => JSON.parse(host.eval(`(() => {
        const S = __scratch.S, P = [S.A, S.B, S.C], out = { born: [[], [], []], click: [[], [], []], idleFar: [0, 0, 0] };
        const dist = (u, p) => Math.hypot(u.x / TILE - (p[0] + 0.5), u.y / TILE - (p[1] + 0.5));
        for (const b of __scratch.born) {
            const u = getUnitById(b.id);
            if (!u || u.dead) continue;
            const p = P[b.r], d = dist(u, p), d0 = Math.hypot(b.bx - (p[0] + 0.5), b.by - (p[1] + 0.5));
            out.born[b.r].push([+d.toFixed(1), +d0.toFixed(1)]);
            // (Still by its barrack, idle, with no order and no pending target.)
            if (d > d0 - 3 && !(u.path && u.path.length) && !u._pendingPathTarget) out.idleFar[b.r]++;
        }
        for (let r = 0; r < 3; r++) for (const id of __scratch.click[r]) { const u = getUnitById(id); if (u && !u.dead) out.click[r].push(+dist(u, P[r]).toFixed(1)); }
        return JSON.stringify(out);
    })()`));
    for (let i = 0; i < 25; i++) await world.run(2000);
    const t = look();
    const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
    const names = ['A crowd', 'B block', 'C ring'];
    // As close as they get: A in the crowd (held units give way); B at the block's side (8.5 from its middle) around the
    // one closest tile, 132 of them (a crowd of their own some 10 deep); C outside the ring (7.5), the same. At their
    // barracks they are some 55 tiles away.
    const reach = [12, 24, 20];
    for (let r = 0; r < 3; r++) {
        const b = t.born[r], d = b.map(x => x[0]), d0 = b.map(x => x[1]);
        const sd = d.slice().sort((x, y) => x - y), pc = q => sd[Math.min(sd.length - 1, Math.floor(q * sd.length))];
        console.log(names[r], 'distance p10/50/90/max', pc(0.1), pc(0.5), pc(0.9), sd[sd.length - 1]);
        const near = d.filter(v => v <= reach[r]).length / Math.max(1, d.length);
        console.log(names[r], 'births', b.length, 'mean distance', mean(d0).toFixed(1), '->', mean(d).toFixed(1), 'within', reach[r], (near * 100).toFixed(0) + '%',
            'idle at birth place', t.idleFar[r], '| clicked mean', mean(t.click[r]).toFixed(1), 'max', Math.max(...t.click[r]).toFixed(1));
        assert.ok(b.length >= 80, names[r] + ': its births alive');
        assert.equal(t.idleFar[r], 0, names[r] + ': no birth left idle by its barrack');
        assert.ok(near >= 0.95, names[r] + ': the births got as close as they can (' + (near * 100).toFixed(0) + '%)');
        assert.ok(t.click[r].length >= 8 && Math.max(...t.click[r]) <= reach[r], names[r] + ': the clicked group got as close as it can');
        assert.ok(Math.abs(mean(d) - mean(t.click[r])) <= 6, names[r] + ': births end like the clicked group');
    }
    console.log('ok: rallies to crowded and unreachable points');
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
