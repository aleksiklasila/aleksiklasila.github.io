// The computer's teams (src/ai, experimental) in real lockstep matches: every peer has the same state at every tick, with
// no AI traffic of any kind; one that comes back, a host that leaves, a host alone with AIs, the arena; and a match
// without them, which loads nothing of them.
//   node tests/multiplayer-ai.test.cjs [off|play|many|settings|watch|reload|waiting|early|king|moved|rematch|alone|arena|local|together|saved|keyboard|crowd|worker]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');

const CONTROLS = { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '48', 'cfg-map-type': 'islands', 'cfg-void-density': '20', 'cfg-max-pop': '2048', 'cfg-experimental': true };
const CONTROLS_ON = o => (o.controls || {})['cfg-experimental'] !== false;
const NET = { latencyMs: 60, jitterMs: 15 };
const SEES = `({ on: simAi !== null, made: typeof globalThis.simAiMake, teams: activeTeamIds, ais: AI_TEAMS, pop: activeTeamIds.map(t => players[t].popCount), built: activeTeamIds.map(t => playerStructureCount(t)) })`;
const get = (inst, code) => JSON.parse(inst.evalSim ? inst.evalSim(`JSON.stringify(${code})`) : inst.eval(`JSON.stringify(${code})`));
function clean(world, all, label, from = 0) {
    for (const inst of all) assert.deepEqual(inst.errors.map(e => String(e && e.stack || e).slice(0, 700)), [], label + ': ' + inst.name + ' threw');
    const cmp = world.compareHashes(all.filter(i => !i.dead), from);
    if (cmp.mismatches.length) {
        const m = cmp.mismatches[0], a = all.find(i => i.name === m.a), b = all.find(i => i.name === m.b), pa = a.tickParts.get(m.tick) || {}, pb = b.tickParts.get(m.tick) || {};
        assert.fail(`${label}: diverged at tick ${m.tick} (${m.a}/${m.b}) in [${Object.keys(pa).filter(k => pa[k] !== pb[k])}]`);
    }
    assert.ok(cmp.compared > 100, label + ': compared ' + cmp.compared);
    for (const inst of all) assert.equal(inst.eval('netCounters.desyncsDetected'), 0, label + ': ' + inst.name + ' detected a desync');
    return cmp.compared + ' ticks compared';
}
async function match(o = {}) {
    const world = new H.World({ network: { ...NET, ...o.network }, controls: { ...CONTROLS, ...o.controls }, hashEvery: 1, recordParts: true });
    const r = await H.startHostedMatch(world, { guests: 1, maxMs: 300000, ...o.start, hostSetup: `EXPERIMENTAL_ON = ${CONTROLS_ON(o)}; lobbyAis = [${o.ais || [2]}]; lobbyAiSetup = ${JSON.stringify(o.aiSetup || Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map(t => [t, { level: 'impossible' }])))}; ${o.setup || ''}` });
    return { world, ...r, all: [r.host, ...r.guests] };
}
const TESTS = {
    // Without the checkbox: a list of AIs in the config changes nothing, and nothing of theirs is there.
    async off() {
        const { world, host, all } = await match({ controls: { 'cfg-experimental': false } });
        await world.run(12000);
        for (const p of all) { const s = get(p, SEES); assert.deepEqual([s.on, s.made, s.teams, s.ais], [false, 'undefined', [0, 1], []]); }
        assert.equal(host.eval("'AI_TEAMS' in createEditableRuntimeConfigSnapshot()"), false);
        return clean(world, all, 'off');
    },
    async play() {
        const { world, host, all } = await match();
        await H.playFor(world, all, 150000, { seed: 3, chance: 0.15 });
        const s = get(host, SEES);
        assert.deepEqual(s.ais, [2]); assert.ok(s.built[2] > 60 && s.pop[2] > 50, 'it builds and trains: ' + JSON.stringify(s));
        return `${s.built[2]} buildings, ${s.pop[2]} people, ${clean(world, all, 'play')}`;
    },
    // Several, against each other too, on a map of their own kind.
    async many() {
        const { world, host, all } = await match({ ais: [2, 3, 5], controls: { 'cfg-map-type': 'maze', 'cfg-mapsize': '64' } });
        await world.run(200000);
        const s = get(host, SEES);
        assert.deepEqual(s.ais, [2, 3, 5]);
        return `pop ${s.pop}, ${clean(world, all, 'many')}`;
    },
    // A page reloaded in the middle: the AI goes on from the snapshot as everywhere else, at every phase of its second.
    async reload() {
        const { world, host, guests, hostId } = await match({ start: { guests: 2, teams: [0, 1, 1] }, ais: [2] });
        await world.run(60000);
        const others = [host, guests[1]];
        let last = guests[0];
        const out = [];
        for (let k = 0; k < 4; k++) {
            const storage = last.storage;
            world.kill(last);
            await world.run(2000 + 330 * k);
            const fresh = world.spawn('again' + k, { storage, url: `http://localhost/rng/defence3/index.html?game=${hostId}` });
            fresh.eval('loadOrCreateLocalIdentity()'); fresh.eval(`joinGame(${JSON.stringify(hostId)})`);
            assert.ok(await world.runUntil(() => fresh.eval('gameStarted') && !fresh.eval('lockstepResyncPauseActive') && fresh.eval('currentTick') > 0 && !host.eval('lockstepResyncPauseActive || resyncHostJoining.size'), 60000), 'back in the match');
            const from = fresh.eval('currentTick');
            await world.run(15000);
            out.push(clean(world, [...others, fresh], 'reload ' + k, from));
            last = fresh;
        }
        return out.join(', ');
    },
    // One comes back to a match whose snapshot has orders waiting (an AI's always wait a tick or more): its page, which only
    // draws, holds them for its worker.
    async waiting() {
        const { world, host, guests, hostId } = await match({ start: { guests: 2, teams: [0, 1, 3], guestOptions: [{ simWorker: true }, {}] }, ais: [2] });
        await world.run(20000);
        const from = host.eval('currentTick') + 20;
        for (let t = from; t < from + 700; t++) world.atTick(t, `{ const L = units.filter(u => !u.dead && u.owner === 2).map(u => u.id).sort((a, b) => a - b); if (L.length) _orderAdmit(L, L.length, 2, CMD_MOVING, 'move', (3 + currentTick % 9) * TILE, 5 * TILE, currentTick + 3); }`);
        await world.run(2000);
        assert.ok(get(host, 'orderQueueSnapshot().length') > 0, 'orders wait');
        const storage = guests[0].storage; world.kill(guests[0]); await world.run(1500);
        const fresh = world.spawn('again', { storage, simWorker: true, url: `http://localhost/rng/defence3/index.html?game=${hostId}` });
        fresh.eval('loadOrCreateLocalIdentity()'); fresh.eval(`joinGame(${JSON.stringify(hostId)})`);
        assert.ok(await world.runUntil(() => fresh.eval('gameStarted && !lockstepResyncPauseActive && currentTick > 0') && !host.eval('lockstepResyncPauseActive || resyncHostJoining.size'), 60000), 'back in the match');
        const t = fresh.eval('currentTick');
        await world.run(12000);
        return clean(world, [host, guests[1], fresh], 'waiting', t);
    },
    // Its thinking done at once on one computer (idle helpers), at the last moment on another (busy ones), while its units
    // move to other places in memory and fall: the same orders.
    async early() {
        const { world, host, guests, all } = await match({ ais: [2, 4], controls: { 'cfg-max-pop': '8192', 'cfg-map-type': 'arena', 'cfg-void-density': '0' }, setup: "startingResourcesConfig.spawnCounts['unit:norm'] = { 1: 500 };" });
        const from = host.eval('currentTick') + 20;
        for (let t = from; t < from + 900; t++) world.atTick(t, "SIM_RELAYOUT_STRESS = true; if (!isHost) simParallelBackgroundWait(9 /* SIM_LANE_AI */);");
        await world.run(40000);
        const moved = guests[0].evalSim('_rl.moved');
        assert.ok(moved > 1000, 'units moved in memory: ' + moved);
        return `${moved} moves in memory, ${clean(world, all, 'early')}`;
    },
    // Kill King: an AI whose king has fallen is out: no more orders, and nobody's aim any more; the other goes on.
    async king() {
        const { world, host, all } = await match({ ais: [2, 4], controls: { 'cfg-gamemode': 'killking' } });
        await world.run(60000);
        const t = world.atNextSafeTick("{ const k = units.find(u => u.owner === 2 && u.isKing && !u.dead); if (k) { k.energy = 0; k.dead = true; } }");
        assert.ok(await world.runUntil(() => host.eval('currentTick') > t + 40, 20000), 'on');
        const built = () => get(host, '[2, 4].map(t => playerStructureCount(t))'), a = built();
        assert.deepEqual(get(host, '[Object.keys(simAi.state.homes).includes("2"), Object.keys(simAi.state.homes).includes("4"), gameOver]'), [false, true, false]);
        await world.run(40000);
        const b = built();
        assert.ok(b[0] <= a[0] && b[1] > a[1], 'it stops, the other grows: ' + [a, b]);
        return `${a} -> ${b}, ${clean(world, all, 'king')}`;
    },
    // The host leaves: the AI is everyone's, nobody notices.
    async moved() {
        const { world, host, guests } = await match({ start: { guests: 2, teams: [0, 1, 3] }, ais: [2] });
        await world.run(60000);
        world.kill(host);
        assert.ok(await world.runUntil(() => guests.some(p => p.eval('isHost')) && guests.every(p => p.eval('connections.length > 0')), 120000, 200), 'another host');
        const next = guests.find(p => p.eval('isHost'));
        next.eval('for (const id of Object.keys(matchRoleByPeerId)) if (id !== myPeerId && !connections.some(c => c.peer === id)) hostRemovePlayerFromMatch(id);');
        const t = next.eval('currentTick');
        await world.run(60000);
        const s = get(next, SEES);
        assert.ok(next.eval('currentTick') > t + 600, 'it goes on'); assert.ok(s.built[s.teams.indexOf(2)] > 10);
        return clean(world, guests, 'moved');
    },
    // Everybody gives up: the AI has won. Then the same again, with it.
    async rematch() {
        const { world, host, all } = await match();
        await world.run(20000);
        for (const p of all) p.eval("queueAction({ action: 'resign' })");
        assert.ok(await world.runUntil(() => all.every(p => p.eval('gameOver')), 20000), 'over once nobody else is left');
        assert.equal(host.eval('winner'), 2);
        host.eval('hostRematch()');
        assert.ok(await world.runUntil(() => all.every(i => i.eval('gameStarted && !gameOver && !matchStartWaitingForReady')) && host.eval('currentTick > 20 && currentTick < 400'), 40000), 'again');
        const from = host.eval('currentTick');
        await world.run(60000);
        const s = get(host, SEES);
        assert.deepEqual([s.on, s.teams, s.ais], [true, [0, 1, 2], [2]]); assert.ok(s.built[2] > 10, JSON.stringify(s));
        return clean(world, all, 'rematch', from);
    },
    // An online game nobody came to, with two AIs.
    async alone() {
        const { world, host } = await match({ start: { guests: 0 }, ais: [1, 4] });
        // (What a second's thinking ordered is all given before the next one's.)
        host.evalSim('globalThis.__lost = [0, 0]; { const post = simAi.post; simAi.post = () => { const X = simAi.now; if (X && simStepCrosses(2, 20)) { globalThis.__lost[0]++; if (X.at < X.n) globalThis.__lost[1]++; } post(); }; }');
        await world.run(100000);
        assert.ok(host.evalSim('globalThis.__lost[0]') > 80); assert.equal(host.evalSim('globalThis.__lost[1]'), 0, 'seconds with orders dropped');
        const s = get(host, SEES);
        assert.deepEqual(s.teams, [0, 1, 4]); assert.ok(s.built[1] > 10 && s.built[2] > 10, JSON.stringify(s));
        assert.deepEqual(host.errors, []);
        return JSON.stringify(s.pop);
    },
    // Each with settings of its own: every peer has them, and they do what they say.
    async settings() {
        const aiSetup = { 2: { level: 'easy', units: 'air' }, 3: { level: 'inhuman', style: 'defend', research: 'r4', people: '50' }, 4: { level: 'hard', style: 'waves', goes: 'players', peace: '5' }, 5: { level: 'medium', style: 'random', units: 'random', research: 'none' } };
        const { world, host, all } = await match({ ais: [2, 3, 4, 5], aiSetup, controls: { 'cfg-map-type': 'circle', 'cfg-mapsize': '64' } });
        await world.run(170000);
        for (const p of all) assert.deepEqual(JSON.parse(p.eval('JSON.stringify(AI_SETUP)')), JSON.parse(host.eval(`JSON.stringify(aiSetupValid(${JSON.stringify(aiSetup)}, [2, 3, 4, 5]))`)), p.name);
        const s = get(host, SEES), lv = t => host.eval(`Object.values(players[${t}].researchLevels).reduce((a, b) => a + b, 0)`);
        assert.ok(s.pop[2] > 5 && s.pop[2] < 60 && s.pop[3] > s.pop[2] * 2 && s.pop[0] > 0, 'easy is easy: ' + JSON.stringify(s));
        assert.ok(lv(3) > 100 && lv(5) === 0, 'research: ' + [lv(3), lv(5)]);
        return `${s.pop} people, ${clean(world, all, 'settings')}`;
    },
    // A player out of it watches other teams, a host too: the match goes on for all, in step, and ends with one left.
    async watch() {
        const { world, host, guests, all } = await match({ ais: [2] });
        await world.run(4000);
        const g = guests[0], team = p => p.eval('[localPlayerId, ownTeamId(), localDefeated, gameOver].join()'), own = [host, g].map(p => p.eval('localPlayerId'));
        g.eval('resignLocalPlayer()'); await world.run(2000);
        g.eval('watchTeam(2)'); assert.equal(team(g), `2,${own[1]},true,false`);
        assert.equal(team(host), `${own[0]},${own[0]},false,false`, 'only the guest is out');
        await world.run(8000); g.eval(`watchTeam(${own[0]})`); g.eval("queueAction({ action: 'resign' })"); await world.run(4000);
        assert.equal(host.eval('localDefeated'), false, 'the host plays on, whoever watches it');
        host.eval('resignLocalPlayer()'); await world.run(4000);
        for (const p of all) assert.equal(p.eval('gameOver + " " + winner'), 'true 2', p.name + ': the AI is left');
        return clean(world, all, 'watch');
    },
    async arena() {
        const { world, host, all } = await match({ controls: { 'cfg-gamemode': 'arena' }, setup: 'gameMode = "arena"; MODE_SETUP = { ...MODE_SETUP_DEFAULT, size: 200, army: "mix", wins: 1 };' });
        assert.ok(await world.runUntil(() => all.every(p => p.eval('gameOver')), 200000, 200), 'it goes for two who stand still, until one army is left');
        return clean(world, all, 'arena');
    },
    // Two at the host's device, two elsewhere, an AI: the world stops, those at the device decide one after the other, the
    // others meanwhile, then it goes on for all; the same everywhere. Orders at another time count for nobody. One
    // resigns: the other plays on; the host gone: its players too.
    async local() {
        const { world, host, guests, all } = await match({ start: { guests: 2, teams: [0, 1, 4] }, ais: [2], controls: { 'cfg-turn-length': 'custom', 'cfg-turn-length-custom': '8', 'cfg-turn-act': '5', 'cfg-turn-wait': '1' }, setup: "lobbyLocals = [{ t: 3, name: 'Ann' }];" });
        const at = p => get(p, '[LOCAL_TEAMS, TURNS, matchFullVisibility, activeTeamIds]');
        for (const p of all) assert.deepEqual(at(p), [[3], { len: 8, act: 5, gap: 1, seats: [0, 3] }, true, [0, 1, 2, 3, 4]]);
        assert.deepEqual([host.eval('seatTeams.join()'), guests[0].eval('seatTeams.join()'), guests[0].eval('watchTeamName(3)')], ['0,3', '', 'Ann']);
        // (Of every order taken from anybody: whose go it was.)
        (host.evalSim || host.eval)("{ const f = turnAllows, by = []; turnAllows = (t, a) => { const on = f(t, a); if (on && a === 'move') by.push([t, turnState.t, turnState.hold]); return on; }; turnAllows.by = by; }");
        const seen = []; let stood = 0, ran = 0;
        for (let i = 0; i < 260; i++) {
            const a = get(host, '[turnState.hold, turnState.n, gameTime]'); await world.run(400);
            const b = get(host, '[turnState.hold, turnState.n, gameTime, turnState.t]');
            if (a[1] === b[1] && a[0] && a[2] >= 20) { assert.equal(b[2], a[2], 'stands still'); stood++; }
            if (a[1] === b[1] && !a[0]) { assert.ok(b[2] > a[2]); ran++; }
            const now = b[0] ? b[3] : 'go'; if (seen[seen.length - 1] !== now) seen.push(now);
            for (const p of all) p.eval("for (const t of localSeatsOn() ? seatTeams : [localPlayerId]) { const L = units.filter(u => u.owner === t && !u.dead).map(u => u.id); if (L.length) { seatAct(t, { action: 'move', unitIds: L, targetX: 400 + currentTick % 300, targetY: 500 }); seatAct(t, { action: 'hold', unitIds: L.slice(0, 1) }); } }");
        }
        assert.ok(stood > 20 && ran > 20, `stood ${stood}, ran ${ran}`);
        assert.match(seen.join(), /^(0,3,go,3,0,go,|3,0,go,0,3,go,)/, 'both a round, another first every time');
        const by = get(host, 'turnAllows.by'); assert.ok([0, 1, 3, 4].every(t => by.some(b => b[0] === t)) && by.every(b => b[2] && (b[0] === b[1] || b[0] === 1 || b[0] === 4)), 'orders while it stands: ' + by.length);
        const first = clean(world, all, 'local');
        host.eval('localPlayerId = 0; resignLocalPlayer()'); await world.run(4000);
        assert.deepEqual([host.eval('localDefeated'), host.eval('gameOver'), host.eval('localSeatsAlive().join()')], [false, false, '3'], 'the other plays on');
        world.kill(host);
        assert.ok(await world.runUntil(() => guests.some(p => p.eval('isHost')) && guests.every(p => p.eval('connections.length > 0')), 120000, 200), 'another host');
        guests.find(p => p.eval('isHost')).eval('for (const id of Object.keys(matchRoleByPeerId)) if (id !== myPeerId && !connections.some(c => c.peer === id)) hostRemovePlayerFromMatch(id);');
        await world.run(20000);
        assert.ok(guests.every(p => p.eval('resignedTeams.has(3)')), 'gone with its device');
        const t = guests[0].eval('turnState.n'); await world.run(40000); assert.ok(guests[0].eval('turnState.n') > t);
        return first + ', ' + clean(world, guests, 'local');
    },
    // Turns without anybody else at a device: all decide at the same time, and it goes on once all have ended theirs. One
    // who comes back while the world stands still has the same world.
    async together() {
        const { world, host, guests, hostId, all } = await match({ start: { guests: 2, teams: [0, 1, 4] }, ais: [2], controls: { 'cfg-turns': true, 'cfg-turn-length': '0', 'cfg-turn-act': '10' } });
        for (const p of all) assert.deepEqual(get(p, '[TURNS, LOCAL_TEAMS]'), [{ len: 0, act: 10, gap: 3, seats: [] }, []]);
        const holds = () => host.eval('turnState.hold && gameTime >= TICK_RATE'), done = p => p.eval("queueAction({ action: 'endTurn' })"), order = p => p.eval("for (const t of localSeatsOn() ? seatTeams : [localPlayerId]) { const L = units.filter(u => u.owner === t && !u.dead).map(u => u.id); if (L.length) { seatAct(t, { action: 'move', unitIds: L, targetX: 400 + currentTick % 300, targetY: 500 }); seatAct(t, { action: 'hold', unitIds: L.slice(0, 1) }); } }");
        const still = async () => { const t = host.eval('gameTime'); for (const p of all) order(p); await world.run(3000); assert.equal(host.eval('gameTime'), t); };
        for (let r = 0; r < 3; r++) {
            assert.ok(await world.runUntil(holds, 30000, 50)); await still();
            const t = host.eval('gameTime'); done(host); done(guests[0]); await still(); done(guests[1]);
            assert.ok(await world.runUntil(() => host.eval('!turnState.hold'), 5000, 50), 'all have ended'); assert.ok(await world.runUntil(() => host.eval('turnState.hold'), 30000, 50));
            const went = host.eval('gameTime') - t; assert.ok(Math.abs(went - 200) <= 2, 'ten seconds: ' + went);
        }
        const first = clean(world, all, 'together');
        for (const p of all) order(p); await world.run(400);
        const storage = guests[0].storage; world.kill(guests[0]);
        const fresh = world.spawn('again', { storage, url: `http://localhost/rng/defence3/index.html?game=${hostId}` });
        fresh.eval('loadOrCreateLocalIdentity()'); fresh.eval(`joinGame(${JSON.stringify(hostId)})`);
        assert.ok(await world.runUntil(() => fresh.eval('gameStarted') && !fresh.eval('lockstepResyncPauseActive') && fresh.eval('currentTick') > 0 && !host.eval('lockstepResyncPauseActive || resyncHostJoining.size'), 120000, 100), 'back');
        assert.ok(holds()); const from = fresh.eval('currentTick'); await world.run(9000);
        for (const p of [host, guests[1], fresh]) done(p);
        await world.run(30000); assert.ok(host.eval('turnState.r') >= 4);
        // One is taken out while all decide: nobody waits for them.
        const again2 = clean(world, [host, guests[1], fresh], 'together again', from);
        assert.ok(await world.runUntil(holds, 30000, 50)); done(host); done(guests[1]); await world.run(2000); assert.ok(holds(), 'for one still');
        host.eval(`hostRemovePlayerFromMatch(${JSON.stringify(fresh.eval('myPeerId'))})`);
        assert.ok(await world.runUntil(() => host.eval('!turnState.hold') && guests[1].eval('!turnState.hold'), 10000, 50), 'for nobody');
        return first + ', ' + again2;
    },
    // Alone against an AI, saved and loaded: it plays on.
    async saved() {
        const settle = async (world, p) => { let v, e, d = false; p.then(r => { v = r; d = true; }, r => { e = r; d = true; }); assert.ok(await world.runUntil(() => d, 60000, 10)); if (e) throw e; return v; };
        for (const worker of [false, true]) {
            const world = new H.World({ controls: { ...CONTROLS } }); world.simWorker = worker;
            const a = world.spawn('a'); await world.run(200); a.eval('EXPERIMENTAL_ON = true; lobbyAis = [1]; lobbyAiSetup = { 1: { level: "hard" } }; startSoloGame()'); await world.run(40000);
            const was = get(a, SEES), parts = await settle(world, a.eval('captureSoloGameSnapshotParts()'));
            const b = world.spawn('b'); await world.run(200); b.scratch.parts = parts; await settle(world, b.eval('restoreSoloGameSnapshot(parseSoloGameSnapshotParts(__scratch.parts))'));
            await world.run(100); const at = get(b, SEES); assert.deepEqual([at.on, at.ais], [true, [1]]); assert.equal(b.eval('AI_SETUP[1].level'), 'hard'); assert.equal(at.built[1], was.built[1]);
            await world.run(60000); const now = get(b, SEES); assert.ok(now.built[1] > at.built[1] + 5, JSON.stringify([at, now]));
            for (const i of [a, b]) assert.deepEqual(i.errors.map(String), []);
        }
        return 'plays on';
    },
    // The arena with two at the host's keyboard: no turns, both armies are the host's to order.
    async keyboard() {
        const { world, host, all } = await match({ controls: { 'cfg-gamemode': 'arena' }, ais: [], setup: 'lobbyLocals = [{ t: 2, name: "" }]; gameMode = "arena"; MODE_SETUP = { ...MODE_SETUP_DEFAULT, size: 200, army: "mix", wins: 1 };' });
        for (const p of all) assert.deepEqual(get(p, '[TURNS, turnState, fullVisibility]'), [null, null, true]);
        for (let i = 0; i < 40; i++) { await world.run(400); host.eval(`for (const t of seatTeams) seatAct(t, { action: 'attackMove', unitIds: units.filter(u => u.owner === t && !u.dead).map(u => u.id), targetX: 300 + ${i} * 8, targetY: 400 })`); }
        assert.ok(await world.runUntil(() => all.every(p => p.eval('gameOver')), 200000, 200), 'until one army is left');
        return clean(world, all, 'keyboard');
    },
    // A full house: four at the host's keyboard, one elsewhere, an AI.
    async crowd() {
        const { world, host, guests, all } = await match({ controls: { 'cfg-gamemode': 'arena' }, start: { teams: [0, 1] }, ais: [5], setup: 'lobbyLocals = [2, 3, 4].map(t => ({ t, name: "P" + t })); gameMode = "arena"; MODE_SETUP = { ...MODE_SETUP_DEFAULT, size: 200, army: "mix", wins: 1 };' });
        for (const p of all) assert.deepEqual(get(p, '[activeTeamIds, LOCAL_TEAMS, AI_TEAMS]'), [[0, 1, 2, 3, 4, 5], [2, 3, 4], [5]]);
        assert.deepEqual([host.eval('seatTeams.join()'), guests[0].eval('seatTeams.join()')], ['0,2,3,4', '']);
        for (let i = 0; i < 40; i++) { await world.run(400); for (const p of all) p.eval(`for (const t of localSeatsOn() ? seatTeams : [localPlayerId]) seatAct(t, { action: 'attackMove', unitIds: units.filter(u => u.owner === t && !u.dead).map(u => u.id), targetX: 300 + ${i} * 8, targetY: 400 })`); }
        assert.ok(await world.runUntil(() => all.every(p => p.eval('gameOver')), 200000, 200), 'until one army is left');
        assert.equal(host.eval('winner'), guests[0].eval('winner'));
        return clean(world, all, 'crowd');
    },
    // The simulation in its worker on one side, in the page on the other.
    async worker() {
        const { world, host, all } = await match({ start: { guestOptions: [{ simWorker: true, search: '?simworker=1' }] } });
        await world.run(90000);
        return clean(world, all, 'worker');
    }
};
(async () => {
    const only = process.argv.slice(2);
    for (const [name, fn] of Object.entries(TESTS)) {
        if (only.length && !only.includes(name)) continue;
        const t0 = Date.now();
        console.log(`${name}: ok, ${await fn()} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
    console.log('PASS multiplayer-ai');
    process.exit(0);
})().catch(err => { console.error('FAIL', err && err.stack || err); process.exit(1); });
