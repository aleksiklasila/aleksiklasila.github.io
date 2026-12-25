// The computer's teams (src/ai, experimental) in real lockstep matches: every peer has the same state at every tick, with
// no AI traffic of any kind; one that comes back, a host that leaves, a host alone with AIs, the arena; and a match
// without them, which loads nothing of them.
//   node tests/multiplayer-ai.test.cjs [off|play|many|settings|watch|reload|waiting|early|king|moved|rematch|alone|arena|local|plan|budget|keyboard|crowd|worker]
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
        for (let t = from; t < from + 900; t++) world.atTick(t, "SIM_RELAYOUT_STRESS = true; if (!isHost) simParallelBackgroundWait(SIM_LANE_AI);");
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
        host.evalSim('globalThis.__lost = [0, 0]; { const post = simAi.post; simAi.post = () => { const X = simAi.now; if (X && simStepCrosses(2, 20)) { __lost[0]++; if (X.at < X.n) __lost[1]++; } post(); }; }');
        await world.run(100000);
        assert.ok(host.evalSim('__lost[0]') > 80); assert.equal(host.evalSim('__lost[1]'), 0, 'seconds with orders dropped');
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
    // Two at the host's device, one elsewhere, an AI: turns for all, the same everywhere; orders out of turn count for
    // nobody. One of the host's is out, then the host leaves: whoever sat there goes with it.
    async local() {
        const { world, host, guests, all } = await match({ start: { guests: 2, teams: [0, 1, 4] }, ais: [2], controls: { 'cfg-turn-length': '15', 'cfg-turn-mode': 'live' }, setup: "lobbyLocals = [{ t: 3, name: 'Ann' }];" });
        const at = p => get(p, '[LOCAL_TEAMS, TURNS, matchFullVisibility, activeTeamIds]');
        for (const p of all) assert.deepEqual(at(p), [[3], { mode: 'live', moves: 0, spend: 1000, grow: 25, act: 15, len: '15', gap: 3 }, true, [0, 1, 2, 3, 4]]);
        assert.deepEqual([host.eval('seatTeams.join()'), guests[0].eval('seatTeams.join()'), guests[0].eval('watchTeamName(3)')], ['0,3', '', 'Ann']);
        const seen = new Set();
        // (Of every order taken from anybody: whose turn it was.)
        (host.evalSim || host.eval)("{ const f = turnAllows, by = []; turnAllows = (t, a) => { const on = f(t, a); if (on && a === 'move') by.push([t, turnState.t]); return on; }; turnAllows.by = by; }");
        for (let i = 0; i < 260; i++) {
            await world.run(500); seen.add(host.eval('turnState.t'));
            for (const p of all) p.eval("for (const t of localSeatsOn() ? seatTeams : [localPlayerId]) { const L = units.filter(u => u.owner === t && !u.dead).slice(0, 4).map(u => u.id); if (L.length) seatAct(t, { action: 'move', unitIds: L, targetX: 400 + currentTick % 300, targetY: 500 }); }");
            if (i % 40 === 20) for (const p of all) if (p.eval('ownTeamId() === turnState.t')) p.eval("queueAction({ action: 'endTurn' })");
        }
        assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4]);
        const by = get(host, 'turnAllows.by'); assert.ok(by.some(b => b[0] === 3) && by.every(b => b[0] === b[1]), 'orders in turn: ' + by.length);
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
    // Plans first: the world stands still while each gives its few orders, then all act; one who comes back meanwhile has
    // the same world, and nobody is hurt before everybody had a turn.
    async plan() {
        const { world, host, guests, hostId, all } = await match({ start: { guests: 2, teams: [0, 1, 4] }, ais: [2], controls: { 'cfg-turn-mode': 'plan', 'cfg-turn-spend': '500', 'cfg-turn-length': '30', 'cfg-turn-moves': '5', 'cfg-turn-act': '10', 'cfg-turn-wait': '1' }, setup: "lobbyLocals = [{ t: 3, name: 'Ann' }];" });
        assert.deepEqual(get(host, 'TURNS'), { mode: 'plan', moves: 5, spend: 500, grow: 25, act: 10, len: '30', gap: 1 });
        const seen = [], order = p => p.eval("for (const t of localSeatsOn() ? seatTeams : [localPlayerId]) { const L = units.filter(u => u.owner === t && !u.dead).map(u => u.id); if (L.length) { seatAct(t, { action: 'move', unitIds: L, targetX: 400 + currentTick % 300, targetY: 500 }); seatAct(t, { action: 'hold', unitIds: L.slice(0, 1) }); } if (turnState.t === t && turnState.left === 0) seatAct(t, { action: 'endTurn' }); }");
        let stood = 0, ran = 0;
        for (let i = 0; i < 200; i++) {
            const a = get(host, '[turnState.t, turnState.n, gameTime, turnState.left]'); await world.run(400);
            const b = get(host, '[turnState.t, turnState.n, gameTime, turnState.left]');
            if (a[0] >= 0 && a[1] === b[1] && a[2] >= 20) { assert.equal(b[2], a[2], 'stands still'); stood++; }
            if (a[0] < 0 && b[0] < 0) { assert.ok(b[2] > a[2]); ran++; }
            if (seen[seen.length - 1] !== b[0]) seen.push(b[0]);
            for (const p of all) order(p);
        }
        assert.ok(stood > 10 && ran > 10, `stood ${stood}, ran ${ran}`);
        const rounds = seen.join().split(',-1').map(r => r.split(',').filter(Boolean)).slice(0, -1);
        assert.ok(rounds.length > 2 && rounds.every(r => r.slice().sort().join() === '0,1,3,4'), 'everybody once a round, no AI: ' + seen);
        assert.ok(new Set(rounds.map(r => r[0])).size > 1, 'another first: ' + seen);
        // (The AI has a turn's energy too, and spends it; the others' adds up: 500 and a quarter more each round.)
        const P = get(host, 'turnState.purse'), r = get(host, 'turnState.r'), given = Array.from({ length: r + 1 }, (_, i) => 500 + 125 * i).reduce((a, b) => a + b);
        assert.deepEqual([P[0], P[1], P[3], P[4]], [given, given, given, given]); assert.ok(P[2] >= 0 && P[2] < given, 'the AI spends: ' + P[2]);
        const first = clean(world, all, 'plan');
        // (One comes back while the world stands still, orders just given.)
        assert.ok(await world.runUntil(() => host.eval('turnState.t === 3 && turnState.c > turnState.from'), 90000, 100));
        host.eval("{ const L = units.filter(u => u.owner === 3 && !u.dead).map(u => u.id); seatAct(3, { action: 'move', unitIds: L, targetX: 700, targetY: 700 }); }"); await world.run(400);
        const storage = guests[0].storage; world.kill(guests[0]);
        const fresh = world.spawn('again', { storage, url: `http://localhost/rng/defence3/index.html?game=${hostId}` });
        fresh.eval('loadOrCreateLocalIdentity()'); fresh.eval(`joinGame(${JSON.stringify(hostId)})`);
        assert.ok(await world.runUntil(() => fresh.eval('gameStarted') && !fresh.eval('lockstepResyncPauseActive') && fresh.eval('currentTick') > 0 && !host.eval('lockstepResyncPauseActive || resyncHostJoining.size'), 120000, 100), 'back');
        const from = fresh.eval('currentTick'); await world.run(60000);
        return first + ', ' + clean(world, [host, guests[1], fresh], 'plan again', from);
    },
    // Turns without anybody else at a device: three machines, and what each may spend.
    async budget() {
        const { world, host, guests, all } = await match({ start: { guests: 2, teams: [0, 1, 2] }, controls: { 'cfg-turn-mode': 'plan', 'cfg-turn-spend': 'custom', 'cfg-turn-spend-custom': '100', 'cfg-turn-act': '5', 'cfg-turn-wait': '0' } });
        for (const p of all) assert.deepEqual(get(p, '[TURNS.spend, LOCAL_TEAMS, turnState !== null]'), [100, [], true]);
        const by = [host, ...guests], t = () => host.eval('turnState.t'), end = async () => { const n = host.eval('turnState.n'), q = by[t()]; assert.ok(await world.runUntil(() => q.eval(`turnState.n === ${n} && turnAllows(localPlayerId, 'endTurn')`), 5000, 50), 'its turn there'); q.eval("queueAction({ action: 'endTurn' })"); assert.ok(await world.runUntil(() => host.eval('turnState.n') > n, 20000, 50)); };
        assert.ok(await world.runUntil(() => t() >= 0 && host.eval('gameTime >= TICK_RATE'), 20000, 50));
        const put = async (p, key, n) => { const r = JSON.parse(p.eval(`JSON.stringify((() => { const k = units.find(u => u.owner === localPlayerId), kx = Math.floor(k.x / TILE), ky = Math.floor(k.y / TILE), L = []; for (let r = 1; r < 9; r++) for (let y = ky - r; y <= ky + r; y++) for (let x = kx - r; x <= kx + r; x++) if (Math.max(Math.abs(x - kx), Math.abs(y - ky)) === r && L.length < ${n} && canBuildAt(x, y, localPlayerId, '${key}') && !getTileEntityRef(x, y)) L.push([x, y]); return L; })())`)); for (const [x, y] of r) p.eval(`queueAction({ action: 'place', gx: ${x}, gy: ${y}, itemType: '${key}', autoUpgradeEnabled: true, buildEnabled: true })`); await world.run(600); return r.length; };
        const p = by[t()], id = t(), has = () => host.eval(`playerStructureCount(${id})`), was = has();
        assert.equal(await put(p, 'house', 5), 5);
        assert.equal(has() - was, 3, 'houses of 30 for 100'); assert.equal(host.eval(`turnPurse(${id})`), 10);
        // Queues: as many as the rest pays, given back when taken off.
        const spawner = JSON.parse(p.eval("(() => { for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) { const s = getSpawnerAtTile(x, y); if (s && s.owner === localPlayerId && !s.underConstruction && s.type === 'builder_spawner') return JSON.stringify([x, y]); } })()"));
        p.eval(`queueAction({ action: 'queueWorker', gx: ${spawner[0]}, gy: ${spawner[1]}, count: 5 })`); await world.run(600);
        assert.equal(host.eval(`turnPurse(${id})`), 10, 'a worker of 25 is too dear now');
        while (t() >= 0) await end();
        assert.ok(await world.runUntil(() => t() >= 0, 20000, 50)); while (t() !== id) await end();
        assert.equal(host.eval(`turnPurse(${id})`), 135, 'what was left, and a quarter more');
        const q = () => host.eval(`spawnQueueCount(getSpawnerAtTile(${spawner[0]}, ${spawner[1]}))`), q0 = q();
        p.eval(`queueAction({ action: 'queueWorker', gx: ${spawner[0]}, gy: ${spawner[1]}, count: 9 })`); await world.run(600);
        assert.equal(q() - q0, 5); assert.equal(host.eval(`turnPurse(${id})`), 10);
        p.eval(`queueAction({ action: 'dequeueWorker', gx: ${spawner[0]}, gy: ${spawner[1]}, count: 2 })`); await world.run(600);
        assert.equal(host.eval(`turnPurse(${id})`), 60);
        return clean(world, all, 'budget');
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
