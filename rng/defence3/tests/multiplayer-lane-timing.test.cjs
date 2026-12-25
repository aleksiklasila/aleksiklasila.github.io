// The background jobs' timing: with helper threads a lane's stages run whenever a helper is free, on every computer at
// another moment of the ticks after the post. Here one peer's lanes run at random moments (as soon as posted, between any
// two jobs of the tick, or as late as they are waited for), its units move about in memory as fast as they can, the other's
// run as late as possible: whatever a job reads must be as it was when posted, or the two diverge. Everything there is on
// the map, commands of every kind, and AIs (one of them left behind the slots' moves, 2026-12-24: a desync a minute).
//   node tests/multiplayer-lane-timing.test.cjs [--seeds=1,2] [--seconds=25] [--lanes=9,1]   (lanes: only those are moved)
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs'), C = require('./multiplayer-chaos-determinism.test.cjs');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const JITTER = (seed, lanes) => `(() => {
    let s = ${seed} * 7919 % 2147483647 || 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647, L = ${lanes ? JSON.stringify(lanes) : 'null'}, on = lane => !L || L.includes(lane);
    const chain = simParallelBackgroundChain, run = simParallelRun; let inside = false; globalThis.__laneMoves = 0;
    const step = lane => { const J = _simBg[lane]; if (!J || !on(lane) || inside) return; inside = true; try { globalThis.__laneMoves++; simParallelBackgroundWaitStage(lane, J.slots[Math.floor(r() * J.slots.length)]); } finally { inside = false; } };
    simParallelBackgroundChain = function (lane, stages, eager) { const v = chain(lane, stages, eager); if (r() < 0.5) step(lane); return v; };
    simParallelRun = function () { if (!inside && r() < 0.15) { const open = []; for (let i = 0; i < _simBg.length; i++) if (_simBg[i]) open.push(i); if (open.length) step(open[Math.floor(r() * open.length)]); } return run.apply(this, arguments); };
    SIM_RELAYOUT_STRESS = true;
})()`;
async function run(seed, seconds, lanes) {
    let s = seed * 48271 % 2147483647; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const ai = seed % 3 !== 0, many = seed % 2 ? 150 : 40;
    const res = C.startingResources(seed); for (const u of ['norm', 'fast', 'flying', 'mole', 'builder_unit', 'healer_unit', 'collector']) res.spawnCounts['unit:' + u] = { 1: many };
    const world = new H.World({ network: { latencyMs: 30, jitterMs: 10 }, hashEvery: 1, recordParts: true, controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-experimental': true, 'cfg-mapsize': '48', 'cfg-map-type': ['random', 'islands', 'maze', 'arena'][seed % 4], 'cfg-void-density': seed % 4 === 1 ? '20' : '0',
        'cfg-gold-count': '40', 'cfg-astar-mine-count': '25', 'cfg-starting-energy': '5000000', 'cfg-starting-astar': '5000000', 'cfg-max-pop': '20000', 'cfg-full-vis': 'history' } });
    const { host, guests } = await H.startHostedMatch(world, { guests: 1, maxMs: 300000, hostSetup: `EXPERIMENTAL_ON = true; lobbyAis = ${ai ? '[2, 4]' : '[]'}; lobbyAiSetup = { 2: { level: 'impossible' }, 4: { level: 'inhuman', style: 'raid' } }; startingResourcesConfig = ${JSON.stringify(res)};` });
    const all = [host, ...guests], g = guests[0];
    g.evalSim(JITTER(seed, lanes));
    const from = host.eval('currentTick');
    for (let ms = 0; ms < seconds * 1000; ms += 250) {
        for (const i of all) if (rnd() < 0.6) i.eval(C.CHAOS_COMMAND + '(' + rnd() + ')');
        if (ms % 5000 === 0) for (const i of all) i.eval("queueAction({ action: 'attackMove', unitIds: units.filter(u => u.owner === localPlayerId && !u.dead && !u.workerState).map(u => u.id), targetX: " + Math.floor(rnd() * 1500) + ", targetY: " + Math.floor(rnd() * 1500) + " })");
        await world.run(250);
        const cmp = world.compareHashes(all, 0);
        if (cmp.mismatches.length) {
            const m = cmp.mismatches[0], a = host.tickParts.get(m.tick) || {}, b = g.tickParts.get(m.tick) || {};
            assert.fail(`seed ${seed}: diverged at tick ${m.tick} (from ${from}) in [${Object.keys(a).filter(k => a[k] !== b[k])}]`);
        }
    }
    for (const i of all) assert.deepEqual(i.errors.map(e => String(e && e.stack || e).slice(0, 900)), [], i.name + ' threw');
    const moves = g.evalSim('globalThis.__laneMoves');
    assert.ok(moves > 200, 'lanes moved: ' + moves);
    return `${world.compareHashes(all, 0).compared} ticks compared, ${moves} jobs at other times, ${g.evalSim('_rl.moved')} units moved in memory`;
}
(async () => {
    const lanes = arg('lanes', '') ? arg('lanes', '').split(',').map(Number) : null;
    for (const seed of arg('seeds', '1,2').split(',').map(Number)) { const t = Date.now(); console.log(`seed ${seed}: ok, ${await run(seed, Number(arg('seconds', 25)), lanes)} (${((Date.now() - t) / 1000).toFixed(0)} s)`); }
    console.log('PASS multiplayer-lane-timing');
    process.exit(0);
})().catch(err => { console.error('FAIL', err && err.stack || err); process.exit(1); });
