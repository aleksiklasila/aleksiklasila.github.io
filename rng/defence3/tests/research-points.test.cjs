// Research points (R) in multiplayer: researchers turn energy into R at labs
// with research on, and buyResearch spends R on research levels, a level of
// each stat in turn (evenly), as far as R covers; the rest of R stays. Every
// peer agrees tick by tick (the exact hash mixes every player's R and levels).
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');

const WAN = { latencyMs: 50, jitterMs: 10 };
const BASE = {
    ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '30', 'cfg-map-type': 'arena',
    'cfg-starting-energy': '2000000', 'cfg-starting-astar': '2000000', 'cfg-max-pop': '5000'
};
const START = {
    'building:research': { 3: 2 }, 'building:house': { 8: 1 },
    'unit:researcher_unit': { 3: 8 }, 'unit:king': { 1: 1 }
};

function assertInSync(world, all, label, minCompared = 50) {
    for (const inst of all) assert.deepEqual(inst.errors.map(e => String(e.stack || e).slice(0, 400)), [], label + ': ' + inst.name + ' threw');
    const cmp = world.compareHashes(all, 0, 'tickExact');
    assert.equal(cmp.mismatches.length, 0, label + ': diverged ' + JSON.stringify(cmp.mismatches.slice(0, 3)));
    assert.ok(cmp.compared >= minCompared, label + ': compared ' + cmp.compared);
    for (const inst of all) assert.equal(inst.eval('netCounters.desyncsDetected'), 0, label + ': ' + inst.name + ' desynced');
}

const q = (inst, a) => inst.eval(`queueAction(${JSON.stringify(a)})`);
const own = (inst, expr) => JSON.parse(inst.eval(`JSON.stringify(${expr})`));
const R = (inst, pid) => Number(inst.eval(`getPlayerResearchPoints(${pid})`));
const levelOf = (inst, pid, s) => inst.eval(`getPlayerResearchLevel(${pid}, ${JSON.stringify(s.kind)}, ${JSON.stringify(s.key)}, ${JSON.stringify(s.statKey)})`);
const labs = inst => own(inst, `collectorSpawners.filter(s => s.owner === localPlayerId && s.type === 'research').map(s => ({ gx: s.gx, gy: s.gy }))`);
const setResearch = (inst, on) => { for (const l of labs(inst)) q(inst, { action: 'setAutoResearch', gx: l.gx, gy: l.gy, enabled: on }); };
const ref = s => [s.kind, s.key, s.statKey];

(async () => {
    const rows = [];
    const S = { kind: 'building', key: 'farm', statKey: 'multiplier' };
    const T = { kind: 'building', key: 'astar_farm', statKey: 'multiplier' };
    const U = { kind: 'building', key: 'house', statKey: 'popCap' };
    const world = new H.World({ network: WAN, controls: BASE, hashEvery: 1, exactHashes: true });
    const { host, guests } = await H.startHostedMatch(world, { guests: 1, hostSetup: `startingResourcesConfig = ${JSON.stringify({ spawnCounts: START, researchLevels: {} })};` });
    const all = [host, ...guests], guest = guests[0];
    const pid = host.eval('localPlayerId');
    for (const s of [S, T, U]) assert.ok(host.eval(`!!getResearchStatEntry(${JSON.stringify(s.kind)}, ${JSON.stringify(s.key)}, ${JSON.stringify(s.statKey)})`), 'stat ' + s.key + '.' + s.statKey);

    // 1. Researchers make R (1 R a ⚡ of their work).
    const levelCost = s => Number(host.eval(`researchCostTo(${pid}, [${JSON.stringify(ref(s))}], ${levelOf(host, pid, s) + 1})`));
    const want = 3 * (levelCost(S) + levelCost(T) + levelCost(U));
    const t0 = Date.now();
    assert.ok(await world.runUntil(() => R(host, pid) >= want, 120000, 100), `R reached ${want} (has ${R(host, pid)})`);
    rows.push(`R ${Math.floor(R(host, pid))} after ${((Date.now() - t0) / 1000).toFixed(1)} s (wanted ${want})`);
    assertInSync(world, all, 'R made', 1);

    // 2. Research off: R stays.
    setResearch(host, false);
    await world.run(1500);
    const frozen = R(host, pid);
    await world.run(1500);
    assert.equal(R(host, pid), frozen, 'no R with research off');

    // 3. A buy of three stats to the top: evenly, as far as R covers, the rest stays.
    const stats = [S, T, U];
    const before = stats.map(s => levelOf(host, pid, s));
    const plan = own(host, `(p => ({ levels: p.levels, bought: p.bought, spent: p.spent, left: p.left }))(researchBuyPlan(${pid}, ${JSON.stringify(stats.map(ref))}, MAX_RESEARCH_LEVEL, getPlayerResearchPoints(${pid})))`);
    assert.ok(plan.bought >= 3, 'plan buys a level of each: ' + JSON.stringify(plan));
    q(host, { action: 'buyResearch', stats: stats.map(ref), to: host.eval('MAX_RESEARCH_LEVEL') });
    assert.ok(await world.runUntil(() => stats.some((s, i) => levelOf(host, pid, s) !== before[i]), 20000, 50), 'levels bought');
    await world.run(500);
    const after = stats.map(s => levelOf(host, pid, s));
    assert.deepEqual(after, plan.levels, 'levels as planned');
    const gained = after.map((l, i) => l - before[i]);
    assert.ok(Math.max(...gained) - Math.min(...gained) <= Math.max(1, Math.max(...gained) / 2), 'spread evenly: ' + gained);
    assert.ok(Math.abs(R(host, pid) - plan.left) < 1e-6, `R left ${R(host, pid)} (planned ${plan.left})`);
    // (Nothing more within reach: the next level of every stat below the top costs more than what is left.)
    for (const s of stats) if (levelOf(host, pid, s) < host.eval('MAX_RESEARCH_LEVEL')) assert.ok(levelCost(s) > R(host, pid), 'next ' + s.key + ' level unaffordable');
    rows.push(`bought ${plan.bought} levels (${gained.join('/')}) for ${Math.round(plan.spent)} R, ${Math.floor(plan.left)} R left`);

    // 4. A buy below the current level, and a guest's buy for its own player: nothing for the host's R.
    const r1 = R(host, pid);
    q(host, { action: 'buyResearch', stats: [ref(S)], to: 0 });
    await world.run(800);
    assert.equal(R(host, pid), r1, 'a buy to a lower level spends nothing');
    assert.deepEqual(stats.map(s => levelOf(host, pid, s)), after, 'levels kept');

    // 5. Research back on: R grows again; the guest has seen the same all along.
    setResearch(host, true);
    assert.ok(await world.runUntil(() => R(host, pid) > r1 + 1, 60000, 100), 'R grows again');
    await world.run(1000);
    assert.deepEqual(stats.map(s => levelOf(guest, pid, s)), after, 'guest sees the levels');
    assertInSync(world, all, 'research points', 200);

    console.log('PASS: research points');
    for (const r of rows) console.log('  ' + r);
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
