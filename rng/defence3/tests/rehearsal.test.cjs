// The rehearsal (src/sim/sim_rehearsal.js: the kernels made fast before a match): done in the menu when there is time,
// else behind the match's start, which waits for every player's; the match after it runs in step as ever.
//   SIM_WORKER=1 node tests/rehearsal.test.cjs
process.env.SIM_WORKER = '1';
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const CONTROLS = { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '32', 'cfg-starting-energy': '100000', 'cfg-starting-astar': '100000' };
const quiet = (all, label) => { for (const i of all) assert.deepEqual(i.errors.map(e => String(e && e.stack || e).slice(0, 500)), [], label + ': ' + i.name + ' threw'); };
(async () => {
    const state = i => i.eval('simRehearsal.state'), out = [];
    // In the menu, long before.
    {
        const world = new H.World({ controls: CONTROLS }), p = world.spawn('menu', { controls: CONTROLS });
        assert.ok(await world.runUntil(() => state(p) === 'done', 60000), 'the rehearsal ends: ' + state(p));
        assert.equal(p.eval('simRehearsal.worker'), null, 'its worker is gone'); assert.equal(p.eval('gameStarted'), false); quiet([p], 'menu');
    }
    // A match started at once by three who just came; another one after it.
    const world = new H.World({ network: { latencyMs: 50, jitterMs: 10 }, controls: CONTROLS, hashEvery: 1 });
    const { host, guests } = await H.startHostedMatch(world, { guests: 2, maxMs: 60000 }), all = [host, ...guests];
    assert.deepEqual(all.map(state), ['done', 'done', 'done'], 'let go when everyone\'s is done');
    await H.playFor(world, all, 30000, { seed: 11 });
    await world.run(2000);
    quiet(all, 'match');
    const cmp = world.compareHashes(all, 0);
    assert.deepEqual(cmp.mismatches.slice(0, 1), []); assert.ok(cmp.compared > 400, 'compared ' + cmp.compared);
    for (const i of all) assert.equal(i.eval('netCounters.desyncsDetected'), 0);
    console.log(`PASS: rehearsal\n  in the menu; behind the start of a match of three, ${cmp.compared} ticks compared`);
    process.exit(0);
})().catch(err => { console.error('FAIL', err && err.stack || err); process.exit(1); });
