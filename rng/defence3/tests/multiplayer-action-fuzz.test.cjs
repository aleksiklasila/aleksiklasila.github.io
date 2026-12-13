// A hostile or broken guest: its packets (with valid checksums, as a
// modified client would send them) carry commands against other teams and
// malformed payloads of every kind. No peer may throw, stall or diverge, and
// no other team's units or buildings may be touched.
// Then (3) every player plays every command kind the GUI can give, well formed, at its corners: sliders at their
// top and bottom (queue counts past the cap, research levels past the R there is, boosts past their steps), every
// flag on and off, rally points and orders off the map, targets of every kind: no error, no divergence, no repair,
// the pace kept.
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');

const ACTIONS = ['place', 'move', 'attackMove', 'attack', 'attackBuilding', 'stop', 'hold', 'queueUnit', 'queueWorker', 'buyResearch',
    'workerAssign', 'setRally', 'resign', 'forceResignTeam', 'dequeueUnit', 'dequeueWorker',
    'markSalvage', 'setSalvage', 'setAutoUpgrade', 'setAutoStack', 'setBuildEnabled', 'setQueueEnabled', 'setAutoResearch',
    'killUnit', 'resizeUnitGroup', 'towerTarget', 'setToggleMany', 'orderMany', 'spawnCounts', 'shrineDrain', 'setBoost', 'setRallyMany',
    'link', 'explode', '', '__proto__', 'constructor', 'toString'];

function makeGarbage(seed, ctx) {
    let s = (seed * 7919 + 13) % 2147483647 || 1;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const deep = n => (n <= 0 ? 1 : { a: deep(n - 1), b: [deep(n - 1)] });
    const junk = () => pick([undefined, null, true, false, -1, 0, 3.5, 1e9, -1e9, 1e300, '5', 'x', '__proto__', 'constructor', {}, [], [1, 'a', null], { gx: 'a' }, deep(3)]);
    const coord = () => pick([...ctx.coords, -1, 1e6, 3.5, '2', null, undefined, {}]);
    const ids = () => pick([undefined, 'abc', 42, [1, 'x', null, {}, 2.5], ctx.enemyIds, ctx.ownIds, Array.from({ length: 30000 }, (_, i) => i), [...ctx.enemyIds, ...ctx.ownIds]]);
    const out = [];
    const n = Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) {
        const a = { action: pick(ACTIONS) };
        if (a.action === 'resign') a.action = 'forceResignTeam';
        for (const f of ['gx', 'gy', 'targetGx', 'targetGy']) if (rnd() < 0.7) a[f] = coord();
        for (const f of ['targetX', 'targetY']) if (rnd() < 0.6) a[f] = pick([junk(), rnd() * 4000, -50, 1e12]);
        if (rnd() < 0.8) a.unitIds = ids();
        if (rnd() < 0.5) a.count = pick([-5, 0, 1, 7, 1e9, 'lots', 3.7, null]);
        for (const f of ['targetId', 'unitId', 'targetUnitId', 'targetTeam', 'unitLevel', 'fromIndex', 'toIndex']) if (rnd() < 0.3) a[f] = pick([...ctx.enemyIds.slice(0, 3), junk(), 0, 1, 2, -1]);
        for (const f of ['itemType', 'kind', 'key', 'statKey', 'targetType', 'mode', 'unitType']) if (rnd() < 0.3) a[f] = pick([...ctx.strings, junk()]);
        if (rnd() < 0.2) a.towerCoords = pick(['x', [{ gx: 'a' }], ctx.coordPairs, Array.from({ length: 9000 }, () => ({ gx: 1, gy: 1 }))]);
        if (rnd() < 0.2) a.target = pick(['x', null, { type: 5 }, { type: 'unit', id: ctx.enemyIds[0] }, { type: 'tower', gx: coord(), gy: coord() }]);
        for (const f of ['enabled', 'marked', 'fromActive', 'toActive', 'autoUpgradeEnabled', 'buildEnabled']) if (rnd() < 0.2) a[f] = junk();
        if (rnd() < 0.3) a.teamId = pick([0, 1, 2, -1, 'x']);
        // (The newer commands' fields: tile keys in wire form (tkz), counts, a toggle's name, research stats, a
        // boost's resource and steps, a drain bit, multi-point groups.)
        if (rnd() < 0.3) a.tkz = pick([ctx.enemyTkz, ctx.ownTkz, '', 'x!', junk(), 'A'.repeat(5000)]);
        if (rnd() < 0.3) a.counts = pick([[1e9], [-1e9], ['x', null, 3.5], [], Array.from({ length: 5000 }, () => 20), junk()]);
        if (rnd() < 0.3) a.toggle = pick(['autoUpgrade', 'autoStack', 'build', 'queue', 'research', 'salvage', 'x', '__proto__', junk()]);
        if (rnd() < 0.3) a.stats = pick([ctx.stats, [['unit', 'norm', 'x']], [[1, 2, 3]], 'x', [null], junk()]);
        if (rnd() < 0.3) a.to = pick([1e9, -1, 'x', 3.5, null, 99]);
        for (const fld of ['res', 'steps', 'bit', 'on', 'set', 'worker', 'link']) if (rnd() < 0.2) a[fld] = pick(['astar', 'energy', 1, 2, 3, 1e9, -5, true, junk()]);
        if (rnd() < 0.2) a.groups = pick([[{ unitIds: ctx.enemyIds, targetX: 5, targetY: 5 }], [null, 'x', {}], junk(), Array.from({ length: 3000 }, () => ({ unitIds: ctx.ownIds }))]);
        out.push(a);
    }
    if (rnd() < 0.02) for (let k = 0; k < 400; k++) out.push({ action: 'stop', unitIds: ctx.ownIds });
    return out;
}

const LEGIT_KINDS = ['place', 'queueUnit', 'queueWorker', 'spawnCounts', 'setToggleMany', 'setRallyMany', 'buyResearch', 'setBoost', 'shrineDrain',
    'setAutoResearch', 'setAutoUpgrade', 'setAutoStack', 'setBuildEnabled', 'setQueueEnabled', 'towerTarget', 'orderMany', 'move', 'attackMove',
    'attack', 'attackBuilding', 'hold', 'stop', 'killUnit', 'resizeUnitGroup', 'setSalvage', 'workerAssign'];
const LEGIT = `(r, r2, r3) => {
    if (!gameStarted || gameOver) return null;
    const kinds = ${JSON.stringify(LEGIT_KINDS)};
    const kind = kinds[Math.floor(r * kinds.length) % kinds.length];
    const pick = (a, x) => a.length ? a[Math.floor(x * a.length) % a.length] : null;
    const me = localPlayerId, B = [...towers, ...barracks, ...collectorSpawners];
    const mine = B.filter(b => b && b.owner === me), theirs = B.filter(b => b && b.owner !== me);
    const myUnits = units.filter(u => u && !u.dead && u.owner === me), foes = units.filter(u => u && !u.dead && u.owner !== me);
    const key = b => b.gy * GRID_W + b.gx, tkz = list => actionIdsEncode(list.map(key));
    // (A corner or an ordinary value: off the map, on its edge, inside.)
    const at = x => x < 0.15 ? -500 : x < 0.3 ? GRID_W * TILE + 500 : x < 0.4 ? 0 : 16 + x * (GRID_W - 1) * TILE;
    const some = (list, x) => list.slice(0, 1 + Math.floor(x * Math.min(40, list.length)));
    const ids = list => list.map(u => u.id);
    let a = null;
    switch (kind) {
        case 'place': { const types = Object.keys(BASE_CARD_TYPES); a = { action: 'place', gx: Math.floor(r2 * GRID_W), gy: Math.floor(r3 * GRID_H), itemType: pick(types, r2), autoUpgradeEnabled: r3 < 0.5, buildEnabled: r2 < 0.5, count: pick([1, 5, 999], r3) }; break; }
        case 'queueUnit': case 'queueWorker': { const b = pick(kind === 'queueUnit' ? barracks.filter(b => b.owner === me) : collectorSpawners.filter(b => b.owner === me), r2); if (b) a = { action: kind, gx: b.gx, gy: b.gy, count: pick([1, 20, 999], r3) }; break; }
        case 'spawnCounts': { const list = some(mine, r2); a = { action: 'spawnCounts', worker: r3 < 0.5, set: r2 < 0.7, tkz: tkz(list), counts: list.map((_, k) => pick([0, 1, 10, 20, 99, -100, 100], r3 + k * 0.137)) }; break; }
        case 'setToggleMany': a = { action: 'setToggleMany', toggle: pick(['autoUpgrade', 'autoStack', 'build', 'queue', 'research', 'salvage'], r2), enabled: r3 < 0.5, tkz: tkz(some(mine, r3)) }; break;
        case 'setRallyMany': { const tu = r3 < 0.3 ? pick(foes, r2) : r3 < 0.5 ? pick(myUnits, r2) : null; a = { action: 'setRallyMany', tkz: tkz(some(mine, r2)), targetX: at(r2), targetY: at(r3), targetUnitId: tu ? tu.id : null }; break; }
        case 'buyResearch': { const th = pick(RESEARCH_THINGS, r2); if (th) a = { action: 'buyResearch', stats: (th.stats || []).filter((_, k) => r3 < 0.5 || k === 0).map(s => [th.kind, th.key, s.statKey]), to: pick([1, MAX_RESEARCH_LEVEL, MAX_RESEARCH_LEVEL + 5, 0], r3) }; break; }
        case 'setBoost': { const th = pick(RESEARCH_THINGS, r2); if (th) a = { action: 'setBoost', kind: th.kind, key: th.key, res: r3 < 0.5 ? 'energy' : 'astar', steps: pick([0, 1, BOOST_MAX_STEPS, BOOST_MAX_STEPS + 3], r2 * 7) }; break; }
        case 'shrineDrain': a = { action: 'shrineDrain', bit: r2 < 0.5 ? 1 : 2, on: r3 < 0.5 }; break;
        case 'setAutoResearch': case 'setAutoUpgrade': case 'setAutoStack': case 'setBuildEnabled': case 'setQueueEnabled': case 'setSalvage': {
            const b = pick(mine, r2); if (b) a = kind === 'setSalvage' ? { action: kind, gx: b.gx, gy: b.gy, marked: r3 < 0.3 } : { action: kind, gx: b.gx, gy: b.gy, enabled: r3 < 0.5 }; break; }
        case 'towerTarget': {
            const tw = some(towers.filter(t => t && t.owner === me), r2), u = pick(foes, r3), e = pick(theirs, r3), g = pick(mine, r2);
            const target = r3 < 0.3 && u ? { type: 'unit', id: u.id } : r3 < 0.6 && e ? { type: e.type === 'tower' || towers.includes(e) ? 'tower' : barracks.includes(e) ? 'barrack' : 'spawner', gx: e.gx, gy: e.gy } : r3 < 0.8 && g ? { type: 'item', gx: g.gx, gy: g.gy } : null;
            if (tw.length) a = { action: 'towerTarget', towerCoords: tw.map(t => ({ gx: t.gx, gy: t.gy })), target }; break; }
        case 'orderMany': { const n = 1 + Math.floor(r3 * 4), groups = []; for (let k = 0; k < n; k++) groups.push({ unitIds: ids(some(myUnits, (r2 + k * 0.31) % 1)), targetX: at((r2 + k * 0.17) % 1), targetY: at((r3 + k * 0.29) % 1) }); a = { action: 'orderMany', mode: pick(['move', 'attackMove', 'workerAssign'], r2), groups }; break; }
        case 'move': case 'attackMove': a = { action: kind, unitIds: ids(some(myUnits, r2)), targetX: at(r2), targetY: at(r3) }; break;
        case 'attack': { const u = pick(foes, r3); if (u) a = { action: 'attack', unitIds: ids(some(myUnits, r2)), targetId: u.id, targetX: u.x, targetY: u.y }; break; }
        case 'attackBuilding': { const e = pick(r3 < 0.8 ? theirs : mine, r2); if (e) a = { action: 'attackBuilding', unitIds: ids(some(myUnits, r3)), targetGx: e.gx, targetGy: e.gy }; break; }
        case 'workerAssign': { const e = pick(mine, r2); if (e) a = { action: 'workerAssign', unitIds: ids(some(myUnits.filter(u => u.workerType), r3)), targetType: pick(['build', 'repair', 'collect'], r3), targetGx: e.gx, targetGy: e.gy }; break; }
        case 'hold': case 'stop': a = { action: kind, unitIds: ids(some(myUnits, r2)) }; break;
        case 'killUnit': { const u = r3 < 0.5 ? pick(myUnits, r2) : null; if (u) a = { action: 'killUnit', unitId: u.id }; else return null; break; }
        case 'resizeUnitGroup': { const u = pick(myUnits, r2); if (u) a = { action: 'resizeUnitGroup', unitIds: ids(myUnits.filter(x => x.unitType === u.unitType).slice(0, 12)), mode: r3 < 0.5 ? 'd2' : 'm2', unitType: u.unitType, unitLevel: u.unitLevel }; break; }
    }
    if (!a) return null;
    queueAction(a);
    return kind;
}`;

// Send `fn(tick)`'s actions in every packet the guest builds (the same ones
// for a tick, however often it is rebuilt).
function armHostile(guest, fn) {
    guest.scratch.hostile = fn;
    guest.eval(`(() => {
        const orig = buildLocalTickPacket;
        buildLocalTickPacket = function (tick) {
            const p = orig.apply(this, arguments);
            const extra = __scratch.hostile ? __scratch.hostile(tick) : null;
            if (!p || !extra || !extra.length) return p;
            p.actions = p.actions.concat(extra.map(a => normalizeLockstepPayload(a)).filter(Boolean));
            p.checksum = computeTickPacketChecksum(p.tick, p.peerId, p.teamId, p.actions);
            lockstepLocalPacketByTick[tick] = p;
            return p;
        };
    })()`);
}

(async () => {
    const rows = [];
    const world = new H.World({ network: { latencyMs: 60, jitterMs: 10 }, controls: H.SMALL_MATCH_CONTROLS });
    const { host, guests } = await H.startHostedMatch(world, { guests: 2, teams: [0, 1, 2] });
    const all = [host, ...guests];
    const evil = guests[1];
    await H.playFor(world, all, 4000, { seed: 3 });

    // 1. Targeted: every command, aimed at the host's team.
    const victim = JSON.parse(host.eval(`JSON.stringify({
        units: units.filter(u => u.owner === 0 && !u.dead).map(u => u.id),
        buildings: [...towers, ...barracks, ...collectorSpawners].filter(b => b.owner === 0).map(b => ({ gx: b.gx, gy: b.gy })),
        tkz: actionIdsEncode([...towers, ...barracks, ...collectorSpawners].filter(b => b.owner === 0).map(b => b.gy * GRID_W + b.gx)),
    })`));
    assert.ok(victim.units.length > 0 && victim.buildings.length > 0);
    const snapshotVictim = () => host.eval(`JSON.stringify({
        units: units.filter(u => u.owner === 0).map(u => [u.id, !!u.holdPosition, u.commandState, u.forcedAttackTarget]).sort((a, b) => a[0] - b[0]),
        buildings: [...towers, ...barracks, ...collectorSpawners].filter(b => b.owner === 0).map(b => [b.gx, b.gy, !!b.markedForSalvage, b.autoUpgradeEnabled, b.autoStackEnabled, b.buildEnabled, b.queueEnabled, b.rallyX, b.rallyY, (b.spawnQueue || []).length, b.preferredTargetSpec ? 1 : 0]),
        research: JSON.stringify(players[0].researchLevels || null), resigned: [...resignedTeams]
    })`);
    const before = snapshotVictim();
    const b0 = victim.buildings;
    const attackTick = world.atNextSafeTick('', 20);
    armHostile(evil, tick => tick !== attackTick ? [] : [
        { action: 'killUnit', unitId: victim.units[0] },
        ...victim.units.slice(0, 5).map(id => ({ action: 'killUnit', unitId: id })),
        { action: 'stop', unitIds: victim.units }, { action: 'hold', unitIds: victim.units },
        { action: 'move', unitIds: victim.units, targetX: 10, targetY: 10 }, { action: 'attackMove', unitIds: victim.units, targetX: 10, targetY: 10 },
        { action: 'resizeUnitGroup', unitIds: victim.units, mode: 'd2' }, { action: 'resizeUnitGroup', unitIds: victim.units, mode: 'm2' },
        { action: 'workerAssign', unitIds: victim.units, targetType: 'build', targetGx: b0[0].gx, targetGy: b0[0].gy },
        ...b0.flatMap(b => [
            { action: 'setSalvage', gx: b.gx, gy: b.gy, marked: true }, { action: 'markSalvage', gx: b.gx, gy: b.gy },
            { action: 'setAutoUpgrade', gx: b.gx, gy: b.gy, enabled: false }, { action: 'setAutoStack', gx: b.gx, gy: b.gy, enabled: false },
            { action: 'setBuildEnabled', gx: b.gx, gy: b.gy, enabled: false }, { action: 'setQueueEnabled', gx: b.gx, gy: b.gy, enabled: false },
            { action: 'setRally', gx: b.gx, gy: b.gy, targetX: 5, targetY: 5 }, { action: 'dequeueUnit', gx: b.gx, gy: b.gy, count: 99 },
            { action: 'dequeueWorker', gx: b.gx, gy: b.gy, count: 99 }, { action: 'buyResearch', stats: [['unit', 'norm', 'atk']], to: 99 },
            { action: 'setAutoResearch', gx: b.gx, gy: b.gy, enabled: false }, { action: 'queueUnit', gx: b.gx, gy: b.gy, count: 5 },
            { action: 'buyResearch', stats: [['unit', 'fast', 'speed'], 7, null, ['x']], to: 'x' }
        ]),
        { action: 'towerTarget', towerCoords: b0, target: { type: 'unit', id: victim.units[0] } },
        // (The commands by tile keys and groups, at the host's buildings and units.)
        ...['autoUpgrade', 'autoStack', 'build', 'queue', 'research', 'salvage'].flatMap(toggle => [true, false].map(enabled => ({ action: 'setToggleMany', toggle, enabled, tkz: victim.tkz }))),
        { action: 'spawnCounts', worker: false, set: true, tkz: victim.tkz, counts: b0.map(() => 20) }, { action: 'spawnCounts', worker: true, set: true, tkz: victim.tkz, counts: b0.map(() => 0) },
        { action: 'spawnCounts', worker: false, tkz: victim.tkz, counts: b0.map(() => -100) },
        { action: 'setRallyMany', tkz: victim.tkz, targetX: 5, targetY: 5, targetUnitId: null },
        { action: 'orderMany', mode: 'attackMove', groups: [{ unitIds: victim.units, targetX: 10, targetY: 10 }] },
        { action: 'orderMany', mode: 'workerAssign', groups: [{ unitIds: victim.units, targetType: 'build', targetGx: b0[0].gx, targetGy: b0[0].gy }] },
        { action: 'forceResignTeam', targetTeam: 0 }, { action: 'forceResignTeam', targetTeam: 1 }
    ]);
    await world.runUntil(() => all.every(i => i.eval('currentTick') > attackTick + 1), 10000, 10);
    const after = snapshotVictim();
    const [vb, va] = [JSON.parse(before), JSON.parse(after)];
    // Compare what only a command sets (units and buildings may also die, or
    // queues run, meanwhile).
    const holdBefore = new Map(vb.units.map(u => [u[0], u[1]]));
    for (const u of va.units) if (holdBefore.has(u[0])) assert.equal(u[1], holdBefore.get(u[0]), 'hold of victim unit ' + u[0]);
    const bBefore = new Map(vb.buildings.map(b => [b[0] + ',' + b[1], b]));
    for (const b of va.buildings) {
        const old = bBefore.get(b[0] + ',' + b[1]);
        if (!old) continue;
        assert.deepEqual([...b.slice(0, 9), b[10]], [...old.slice(0, 9), old[10]], 'victim building ' + b[0] + ',' + b[1] + ' untouched');
    }
    assert.deepEqual(va.resigned, [], 'no team resigned by another');
    for (const id of victim.units.slice(0, 5)) assert.equal(host.eval(`(units.find(u => u.id === ${id}) || { dead: true, energy: 0 }).energy > 0 || !!(units.find(u => u.id === ${id}) || {}).dead`), true);
    assert.equal(host.eval(`units.filter(u => ${JSON.stringify(victim.units.slice(0, 5))}.includes(u.id) && u.dead && u.energy === 0).length`), 0, 'no victim unit killed by a command');
    rows.push(`targeted: ${b0.length} of the host's buildings and ${victim.units.length} units attacked with every command kind: untouched`);

    // 2. Random malformed payloads for 30 s, with normal play around them.
    const ctx = JSON.parse(host.eval(`JSON.stringify({
        coords: [...towers, ...barracks, ...collectorSpawners].slice(0, 20).flatMap(b => [b.gx, b.gy]),
        coordPairs: [...towers, ...barracks, ...collectorSpawners].slice(0, 20).map(b => ({ gx: b.gx, gy: b.gy })),
        enemyIds: units.filter(u => u.owner !== 2).slice(0, 40).map(u => u.id),
        ownIds: units.filter(u => u.owner === 2).slice(0, 40).map(u => u.id),
        strings: ['tower', 'pistol', 'barrack_norm', 'unit', 'building', 'norm', 'maxEnergy', 'attackDamage', 'd2', 'm2', 'build', 'queue', 'research', 'gold'],
        enemyTkz: actionIdsEncode([...towers, ...barracks, ...collectorSpawners].filter(b => b.owner !== 2).slice(0, 40).map(b => b.gy * GRID_W + b.gx)),
        ownTkz: actionIdsEncode([...towers, ...barracks, ...collectorSpawners].filter(b => b.owner === 2).slice(0, 40).map(b => b.gy * GRID_W + b.gx)),
        stats: RESEARCH_THINGS.slice(0, 6).flatMap(th => (th.stats || []).slice(0, 2).map(s => [th.kind, th.key, s.statKey]))
    })`));
    armHostile(evil, tick => makeGarbage(tick, ctx));
    const t0 = world.now, tick0 = host.eval('currentTick');
    await H.playFor(world, all, 30000, { seed: 9 });
    await world.run(2000);
    const tps = (host.eval('currentTick') - tick0) / ((world.now - t0) / 1000);
    for (const i of all) {
        assert.equal(i.eval('runtimeErrorCount'), 0, i.name + ' raised errors: ' + JSON.stringify(i.errors.slice(0, 2).map(e => String(e && e.stack || e).slice(0, 1500))));
        assert.deepEqual(i.errors, [], i.name + ' threw');
    }
    assert.ok(tps > host.eval('TICK_RATE') * 0.9, 'match kept its pace: ' + tps.toFixed(1));
    H.checkHealthy(world, all, { minCompared: 100, fromTick: tick0, label: 'fuzzed actions' });
    for (const i of all) assert.equal(i.patchesApplied + i.snapshotsApplied, 1, i.name + ' needed no repair');
    rows.push(`30s of malformed commands from one guest: no errors, no divergence, ${tps.toFixed(1)} TPS`);

    // 3. Every player, every command kind the GUI gives, well formed, at its corners.
    armHostile(evil, () => []);
    // (Towers of every player's own, for their targets: pistols around its first building.)
    for (const i of all) i.eval(`(() => { const b = [...barracks, ...collectorSpawners].find(b => b.owner === localPlayerId); if (!b) return; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3]]) queueAction({ action: 'place', gx: b.gx + dx, gy: b.gy + dy, itemType: 'pistol', autoUpgradeEnabled: true, buildEnabled: true }); })()`);
    await world.run(3000);
    assert.ok(all.every(i => i.eval('towers.some(t => t && t.owner === localPlayerId)')), 'every player has a tower');
    const kinds = {};
    const t1 = world.now, tick1 = host.eval('currentTick');
    let seed = 77;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    while (world.now < t1 + 30000) {
        for (const i of all) if (rand() < 0.7) { const k = i.eval(`(${LEGIT})(${rand()}, ${rand()}, ${rand()})`); if (k) kinds[k] = (kinds[k] || 0) + 1; }
        await world.run(200);
    }
    await world.run(2000);
    const tps3 = (host.eval('currentTick') - tick1) / ((world.now - t1) / 1000);
    for (const i of all) {
        assert.equal(i.eval('runtimeErrorCount'), 0, i.name + ' raised errors (corners): ' + JSON.stringify(i.errors.slice(0, 2).map(e => String(e && e.stack || e).slice(0, 1500))));
        assert.deepEqual(i.errors, [], i.name + ' threw (corners)');
    }
    const missing = LEGIT_KINDS.filter(k => !kinds[k]);
    assert.deepEqual(missing, [], 'every command kind given at least once: ' + JSON.stringify(kinds));
    assert.ok(tps3 > host.eval('TICK_RATE') * 0.9, 'match kept its pace (corners): ' + tps3.toFixed(1));
    H.checkHealthy(world, all, { minCompared: 100, fromTick: tick1, label: 'every command at its corners' });
    for (const i of all) assert.equal(i.patchesApplied + i.snapshotsApplied, 1, i.name + ' needed no repair (corners)');
    rows.push(`30s of every command kind at its corners from every player (${Object.values(kinds).reduce((a, b) => a + b, 0)} commands): no errors, no divergence, ${tps3.toFixed(1)} TPS`);

    console.log('PASS: action fuzz\n  ' + rows.join('\n  '));
    process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
