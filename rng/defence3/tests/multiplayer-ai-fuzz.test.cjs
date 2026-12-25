// The computer's teams under everything a match goes through at once: by seed, a map of any kind and size, AIs with any
// settings, players in teams or alone, steps of several ticks, freed memory filled with another byte on every peer, and
// meanwhile commands, a peer that diverges (in the AI's own state too), one that reloads, freezes or lags, a host that
// leaves. After each the match goes on, everyone alike at every tick; no desync but the ones made here.
//   node tests/multiplayer-ai-fuzz.test.cjs [--seeds=1,2,3] [--minutes=2]     (VERBOSE=1: what happens)
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const say = s => { if (process.env.VERBOSE) console.log('    ' + s); };

const repairs = i => i.patchesApplied + i.snapshotsApplied;
const quiet = all => all.filter(i => !i.dead).every(i => i.eval('gameStarted && !lockstepResyncPauseActive && (isHost ? resyncHostPending.size === 0 && resyncHostJoining.size === 0 : (resyncGuest.T < 0 && !resyncGuest.outstanding))'));
function same(world, all, from, label) {
    const live = all.filter(i => !i.dead);
    for (const i of live) assert.deepEqual(i.errors.map(e => String(e && e.stack || e).slice(0, +process.env.ERRLEN || 700)), [], label + ': ' + i.name + ' threw');
    const cmp = world.compareHashes(live, from);
    if (cmp.mismatches.length) {
        const m = cmp.mismatches[0], a = live.find(i => i.name === m.a), b = live.find(i => i.name === m.b), pa = a.tickParts.get(m.tick) || {}, pb = b.tickParts.get(m.tick) || {};
        assert.fail(`${label}: diverged at tick ${m.tick} (${m.a}/${m.b}, from ${from}) in [${Object.keys(pa).filter(k => pa[k] !== pb[k])}]`);
    }
    return cmp.compared;
}

async function run(seed, minutes) {
    let s = (seed * 48271 + 11) % 2147483647;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pick = a => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const controls = { ...H.SMALL_MATCH_CONTROLS, 'cfg-experimental': true, 'cfg-mapsize': String(pick([32, 48, 64])), 'cfg-map-type': pick(['islands', 'maze', 'rivers', 'circle', 'arena', 'random']), 'cfg-void-density': String(pick([0, 20, 40])),
        'cfg-max-pop': String(pick([256, 2048, 4096])), 'cfg-gamemode': pick(['destroy', 'destroy', 'killking']) };
    const world = new H.World({ network: { latencyMs: int(10, 120), jitterMs: int(0, 30) }, controls, hashEvery: 1, recordParts: true });
    const guests = int(1, 2), teams = guests === 1 ? [0, 1] : pick([[0, 1, 1], [0, 1, 3], [0, 0, 1]]), free = [2, 4, 5, 6, 7], ais = [];
    for (let n = int(1, 3); n > 0; n--) ais.push(free.splice(int(0, free.length - 1), 1)[0]);
    // (The options by a page's own list, so that a new one is tried as soon as it is there.)
    const probe = world.spawn('options'), O = JSON.parse(probe.eval('JSON.stringify(AI_OPTIONS.map(o => [o.id, Object.keys(o.of)]))'));
    world.kill(probe); world.instances.splice(world.instances.indexOf(probe), 1);
    const aiSetup = Object.fromEntries(ais.map(t => [t, Object.fromEntries(O.map(([id, of]) => [id, rnd() < 0.5 ? pick(of) : of[0]]))]));
    for (const t of ais) if (rnd() < 0.5) aiSetup[t].level = pick(['impossible', 'inhuman']);
    const r = await H.startHostedMatch(world, { guests, teams, maxMs: 300000, guestOptions: Array.from({ length: guests }, () => ({ simWorker: rnd() < 0.5 })),
        hostSetup: `EXPERIMENTAL_ON = true; lobbyAis = ${JSON.stringify(ais)}; lobbyAiSetup = ${JSON.stringify(aiSetup)};` });
    let host = r.host, all = [host, ...r.guests], names = 0, from = 0, compared = 0;
    const log = [], poison = i => i.evalSim(`SIM_HEAP_POISON = ${int(1, 255)}`);
    all.forEach(poison);
    say(`seed ${seed}: ${controls['cfg-map-type']} ${controls['cfg-mapsize']}, teams ${teams}, AIs ${JSON.stringify(aiSetup)}`);
    const live = () => all.filter(i => !i.dead), tick = () => Math.max(...live().map(i => i.eval('currentTick'))), over = () => live().every(i => i.eval('gameOver'));
    const settle = async (label, ms = 60000) => { assert.ok(await world.runUntil(() => quiet(all) || over(), ms), label + ': never settled: ' + JSON.stringify(live().map(i => [i.name, i.eval('JSON.stringify({ t: currentTick, h: isHost, p: lockstepResyncPauseActive, g: resyncGuest })')]))); };
    const play = async ms => { await H.playFor(world, live().filter(i => i.eval('gameStarted && !gameOver')), ms, { seed: int(1, 1e6), chance: 0.25 }); };
    const count = label => { const f = from; from = tick(); compared += same(world, all, f, label); };
    const EVENTS = {
        async play() { await play(int(5000, 20000)); },
        async steps() { const k = int(1, 8); host.eval(`SIM_ADAPTIVE_STEPS = ${k > 1}; netStepTicks = () => ${k};`); await play(int(5000, 12000)); host.eval('netStepTicks = () => 1;'); await play(3000); },
        // (Some state on one peer only, the AI's too: repaired, and alike from then on.)
        async diverge() {
            const who = pick(live()), all0 = live().map(repairs), what = pick(['ai', 'ai2', 'unit', 'player']);
            // (Not while a second's thinking is under way: its answer goes over the difference in the next tick, on every peer.)
            if (what === 'ai') assert.ok(await world.runUntil(() => over() || who.evalSim('!simAi.now || !simAi.now.posted'), 10000, 50), 'between two thoughts');
            who.evalSim(what === 'ai' ? '(() => { const T = Object.values(simAi.state.T)[0]; T[0] ^= 77; T[2] += 1; return 0; })()' : what === 'ai2' ? '(() => { const T = Object.values(simAi.state.T)[0]; T[26] = 3; T[64] = 5; return 0; })()'
                : what === 'unit' ? '(() => { const u = units.find(u => !u.dead); if (u) { u.energy = Math.max(1, u.energy - 3); u.x += 7; } return 0; })()' : `(addPlayerResource(${ais[0]}, 'energy', -123), 0)`);
            // (Where its groups were sent is worked out anew every second or few: gone by itself, as good as repaired.)
            assert.ok(await world.runUntil(() => over() || live().some((i, k) => repairs(i) > all0[k]), 30000) || what === 'ai2', 'a divergence in ' + what + ' of ' + who.name + ' is seen');
            await settle('repair of ' + what); from = tick() + 40; await play(8000);
            log.push(what);
        },
        async reload() {
            const g = pick(live().filter(i => i !== host)); if (!g) return;
            const storage = g.storage, id = host.eval('myPeerId'); world.kill(g, { silent: rnd() < 0.3 }); await play(int(200, 9000));
            const f = world.spawn('again' + ++names, { storage, simWorker: rnd() < 0.5, url: `http://localhost/rng/defence3/index.html?game=${id}` });
            f.eval('loadOrCreateLocalIdentity()'); f.eval(`joinGame(${JSON.stringify(id)})`);
            assert.ok(await world.runUntil(() => over() || (f.eval('gameStarted && !lockstepResyncPauseActive && currentTick > 0') && !host.eval('lockstepResyncPauseActive || resyncHostJoining.size')), 90000), 'back in the match');
            all = all.filter(i => i !== g).concat(f); poison(f); await settle('reload'); from = tick() + 40; await play(6000);
        },
        async freeze() { const g = pick(live()); world.setHidden(g, true); g.frameMs = 1000; await play(int(1000, 8000)); g.frameMs = 16; world.setHidden(g, false); await play(4000); },
        async lag() { world.net.setProfile({ latencyMs: int(100, 400), jitterMs: int(20, 120) }); await play(int(3000, 9000)); world.net.setProfile({ latencyMs: 40, jitterMs: 10 }); await play(3000); },
        async offline() { const g = pick(live().filter(i => i !== host)); if (!g) return; world.setOffline(g, true); await world.run(int(500, 6000)); world.setOffline(g, false); await settle('offline', 90000); await play(4000); },
        async leave() {
            if (live().length < 3) return EVENTS.play();
            world.kill(host); const rest = live();
            assert.ok(await world.runUntil(() => rest.some(p => p.eval('isHost')) && rest.every(p => p.eval('connections.length > 0')), 120000, 200), 'another host');
            host = rest.find(p => p.eval('isHost')); host.eval('for (const id of Object.keys(matchRoleByPeerId)) if (id !== myPeerId && !connections.some(c => c.peer === id)) hostRemovePlayerFromMatch(id);');
            await settle('another host'); await play(5000);
        }
    };
    const end = world.now + minutes * 60000;
    await EVENTS.play();
    while (world.now < end && !over()) {
        const name = pick(['play', 'steps', 'diverge', 'diverge', 'reload', 'reload', 'freeze', 'lag', 'offline', 'leave']), t = tick();
        await EVENTS[name](); log.push(name); say(`${name} t${t}..${tick()}, ${live().map(i => i.name + ' ' + repairs(i))}`);
        count(`seed ${seed} [${log}]`);
        assert.ok(over() || tick() > t, `seed ${seed} [${log}]: it goes on`);
    }
    await world.run(3000); if (!over()) await settle('the end'); count(`seed ${seed} [${log}]`);
    const now = JSON.parse(live()[0].evalSim('JSON.stringify([currentTick, activeTeamIds.map(t => players[t].popCount), activeTeamIds.map(t => playerStructureCount(t))])'));
    assert.ok(compared > 300, 'compared ' + compared);
    return `t${now[0]}, people ${now[1]}, buildings ${now[2]}${over() ? ', over' : ''}; ${compared} ticks compared; ${log}`;
}
(async () => {
    for (const seed of arg('seeds', '1,2,3').split(',').map(Number)) { const t0 = Date.now(); console.log(`seed ${seed}: ok, ${await run(seed, Number(arg('minutes', 2)))} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
    console.log('PASS multiplayer-ai-fuzz');
    process.exit(0);
})().catch(err => { console.error('FAIL', err && err.stack || err); process.exit(1); });
