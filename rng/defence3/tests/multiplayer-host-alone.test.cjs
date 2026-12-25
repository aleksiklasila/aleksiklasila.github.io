// An online match the host starts with nobody else there (against an AI): it ran no tick. No guest to wait for, the page
// sealed the first tick while its simulation worker still made the world; the finished world cleared the page's bundles,
// the tick stayed taken, and "Initializing simulation: step 0" stood for good. Here the made world comes 3 s late.
//   node tests/multiplayer-host-alone.test.cjs   (worker mode with shared memory always)
'use strict';
process.env.SIM_SHARED = '1';
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const LATE_MS = 3000;
// (The words page and worker share for who took a tick, as in a browser: the harness's clock has no origin.)
const SLOW = `performance.timeOrigin = 0; _simClient.ctlBase = 0; (() => { const f = _simClientOnMessage, held = []; let on = false;
    _simClientOnMessage = function (msg) {
        if (!on && !held.length && msg && msg.type === 'startState') { on = true; __scratch.held = true; setTimeout(() => { on = false; for (const m of held.splice(0)) f(m); }, ${LATE_MS}); }
        if (on) { held.push(msg); return; }
        return f.apply(this, arguments);
    }; })()`;
(async () => {
    const world = new H.World({ controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-experimental': true } });
    world.simWorker = true;
    const { host } = await H.startHostedMatch(world, { guests: 0, maxMs: 60000, hostSetup: `EXPERIMENTAL_ON = true; lobbyAis = [1]; ${SLOW}` });
    assert.ok(host.eval('__scratch.held && simClientActive()'), 'the world came late'); assert.ok(host.eval('!!_simAutoCtl()'), 'ticks are taken by the shared words');
    assert.ok(await world.runUntil(() => host.eval('currentTick > 100 && !matchInitializationActive()'), 30000), 'the match runs: tick ' + host.eval('currentTick'));
    assert.deepEqual(host.errors.map(String), []);
    console.log('PASS multiplayer-host-alone');
    process.exit(0);
})().catch(e => { console.error('FAIL', e && e.message || e); process.exit(1); });
