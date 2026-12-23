// The arena (match_arena.js), votes and bans (match_bans.js, match_draft.js), build modes, drawn maps (custom_map.js) and maps longer than wide in real
// lockstep matches: every peer agrees on the whole state at every tick with no resync, and each mode does what it says.
//   node tests/multiplayer-modes.test.cjs [arena|given|moved|bans|build|draft|picks|map]
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');

const CONTROLS = { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '32', 'cfg-mapheight': '64', 'cfg-map-type': 'islands', 'cfg-void-density': '20', 'cfg-max-pop': '4096', 'cfg-starting-energy': '200000', 'cfg-starting-astar': '200000' };
async function match({ guests = 1, teams = null, controls = {}, setup = '', everyone = '', network = {}, leaver = '' }) {
    const world = new H.World({ network: { latencyMs: 60, jitterMs: 15, ...network }, controls: { ...CONTROLS, ...controls }, hashEvery: 1, recordParts: true });
    if (everyone) { const spawn = world.spawn.bind(world); world.spawn = (...a) => { const inst = spawn(...a); inst.eval('_draftView.who = ' + JSON.stringify(a[0]) + ';' + everyone); return inst; }; }
    let res; try { res = await H.startHostedMatch(world, { guests, teams, hostSetup: setup, maxMs: leaver ? 90000 : 300000 }); } catch (err) {
        // (One who left before the match is not in it; the rest are.)
        const here = world.instances.filter(i => i.name !== leaver);
        if (leaver && here.every(i => i.eval('gameStarted && _matchInit.released'))) return { world, host: here[0], guests: here.slice(1), all: here };
        for (const i of world.instances || []) for (const e of i.errors) console.error(i.name, e && e.stack || e); throw err; }
    return { world, ...res, all: [res.host, ...res.guests] };
}
function clean(world, all, label) {
    for (const inst of all) assert.deepEqual(inst.errors.map(e => String(e && e.stack || e).slice(0, 500)), [], label + ': ' + inst.name + ' threw');
    const cmp = world.compareHashes(all.filter(i => !i.dead), 0);
    if (cmp.mismatches.length) {
        const m = cmp.mismatches[0], a = all.find(i => i.name === m.a), b = all.find(i => i.name === m.b), pa = a.tickParts.get(m.tick) || {}, pb = b.tickParts.get(m.tick) || {};
        assert.fail(`${label}: diverged at tick ${m.tick} (${m.a}/${m.b}) in [${Object.keys(pa).filter(k => pa[k] !== pb[k])}]`);
    }
    assert.ok(cmp.compared > 100, label + ': compared ' + cmp.compared);
    for (const inst of all) assert.equal(inst.eval('netCounters.desyncsDetected'), 0, label + ': ' + inst.name + ' detected a desync');
    return cmp.compared;
}
const get = (inst, code) => JSON.parse(inst.eval(`JSON.stringify(${code})`));

// A page without its windows: shown the draft, it chooses after a while of its own (each its own chance), or sleeps.
const DRAFTER = (shop = '') => `_menu.ready = true; showGameOver = () => { if (MODE !== null) arenaRoundOver(); }; matchViewStart = () => {}; modeHudUpdate = () => {}; _menuSettingsSnapshot = () => ({}); menuChanged = () => {}; menuRefresh = () => {}; menuRulesShown = () => {}; lobbyRulesRender = () => {}; menuRulesRead = () => { const l = Number((document.getElementById('cfg-unit-level') || {}).value); if (l) MODE_SETUP.level = l; };
    lobbyRulesNow = () => ({ mode: gameMode });
    menuVoteChoices = v => (v.id === 'map' ? ['random', 'arena', 'islands', 'maze', 'rivers', 'circle'] : v.id === 'level' ? ['1', '3', '5'] : v.id === 'void' ? ['0', '20', '30'] : []).map(o => ({ id: v.id + ':' + o, kind: v.id, label: o, what: '', keys: [] }));
    _draftView.test = { n: 0, last: null, at: -1, round: 0 };
    shopPlanTold = d => { if (d.n > (_draftView.test.toldN || 0)) { _draftView.test.toldN = d.n; _draftView.test.told = d.plan; } };
    lobbyDraftShow = (D, n) => {
        if (n < _draftView.test.n) return;
        _draftView.test.n = n; D = _draftValid(D);
        if (!D) return;
        const send = msg => { msg.n = shopNumber(); if (isHost) { if (msg.type === 'LOBBY_ARMY') lobbyArmyTake(myPeerId, msg); else lobbyDraftChoice(myPeerId, msg.at, msg.id); } else if (connections[0]) connections[0].send(msg); };
        if (D.phase === 'shop') {
            if (_draftView.test.round === D.R.round) return;
            _draftView.test.round = D.R.round; _draftView.test.R = D.R;
            const who = _draftView.who, R = D.R, at = R.round;
            ${shop}
            return;
        }
        _draftView.test.last = D;
        if (/guest2/.test(_draftView.who)) return;
        if (D.phase !== 'turns' || D.S.turns[D.S.at].t !== _draftTeamOf(myPeerId) || _draftView.test.at === D.S.at) return;
        const at = _draftView.test.at = D.S.at, free = draftFree(D.S, D.S.turns[at].k), id = free[Math.floor(Math.random() * free.length)];
        setTimeout(() => { send({ type: 'LOBBY_DRAFT', at, id }); send({ type: 'LOBBY_DRAFT', at, id }); }, 200 + Math.random() * 2500);
    };`;
const attack = p => p.eval('queueAction({ action: "attackMove", unitIds: units.filter(u => u.owner === localPlayerId && !u.dead).map(u => u.id), targetX: modeState.zone.x * TILE + 16, targetY: modeState.zone.y * TILE + 16 })');
const TESTS = {
    // Rounds of the arena, each a match of its own after its shop, until someone has two: two against one, so that a
    // team's players buy one army; more than there is money for; units there are not.
    async arena() {
        const { world, host, all } = await match({ guests: 2, teams: [0, 1, 0], everyone: DRAFTER(`
                if (who === 'host') setTimeout(() => { send({ type: 'LOBBY_ARMY', at, plan: { norm: 1e9 } }); send({ type: 'LOBBY_ARMY', at, plan: { norm: 40, tank: 10 } }); }, 500);
                if (who === 'guest1') setTimeout(() => { send({ type: 'LOBBY_ARMY', at, plan: { king: 5, nothing: 3, fast: 1e9 } }); send({ type: 'LOBBY_ARMY', at, plan: { king: 5, fast: 1e9 }, ready: true }); }, 900);
                if (who === 'guest2') setTimeout(() => send({ type: 'LOBBY_ARMY', at, plan: { ..._draftView.test.told, mole: 25 }, ready: true }), 2500);
                if (who === 'host') setTimeout(() => send({ type: 'LOBBY_ARMY', at, plan: { ..._draftView.test.told }, ready: true }), 4000);`),
            controls: { 'cfg-gamemode': 'arena' }, setup: 'gameMode = "arena"; EXPERIMENTAL_ON = true; VOTES = votesNormal({ items: { map: { how: "random" }, level: { how: "random" } } }); MODE_SETUP = { ...MODE_SETUP_DEFAULT, size: 600, wins: 2, zone: 1 };' });
        const log = [];
        let compared = 0;
        for (let round = 1; ; round++) {
            assert.ok(await world.runUntil(() => all.every(p => p.eval(`gameStarted && !gameOver && MODE && MODE.round === ${round} && _matchInit.released`)), 200000, 100), 'round ' + round + ' begins: ' + JSON.stringify(all.map(p => [p.eval('gameStarted'), p.eval('JSON.stringify(MODE && MODE.round)'), p.errors.slice(0, 1).map(e => e.stack)])));
            const M = get(host, 'MODE'), R = get(host, '_draftView.test.R');
            for (const p of all) assert.deepEqual(get(p, 'MODE'), M);
            assert.deepEqual(M.armies[0], { norm: 40, tank: 10, mole: 25 }); assert.deepEqual(M.armies[1], { fast: Math.floor(R.pay / R.prices.fast) });
            assert.equal(M.money[1], R.pay - M.armies[1].fast * R.prices.fast);
            assert.ok(Object.values(M.research).every(r => !r.energy) && Object.keys(M.research).length > 3, 'research of the round: ' + JSON.stringify(M.research));
            const s = get(host, '{ pop: activeTeamIds.map(t => players[t].popCount), lv: [...new Set(units.map(u => u._us.unitLevel[u._si]))], size: GRID_W, map: MAP_TYPE, tick: gameTime, near: units.filter(u => u.owner === 1).reduce((d, b) => Math.min(d, units.reduce((e, a) => a.owner === 0 ? Math.min(e, Math.hypot(a.x - b.x, a.y - b.y)) : e, 1e9)), 1e9) / TILE, up: getPlayerResearchLevel(0, "unit", "norm", "atk") }');
            assert.deepEqual(s.pop, [75, M.armies[1].fast], 'as bought, from the first tick: ' + JSON.stringify(s)); assert.deepEqual(s.lv, [M.level]);
            assert.equal(s.up, (M.research['unit:norm'] || {}).atk || 0);
            for (const p of all) attack(p);
            assert.ok(await world.runUntil(() => all.every(p => p.eval('gameOver')), 120000, 200), 'the fight ends');
            const w = all.map(p => p.eval('winner')), goes = host.eval('arenaGoesOn()'), wins = get(host, 'arenaWins()');
            assert.equal(new Set(w).size, 1); assert.equal(goes, !Object.values(wins).some(n => n >= 2));
            log.push(`L${M.level} ${s.size} ${s.map} → ${w[0]}`);
            compared += clean(world, all, 'arena round ' + round);
            for (const i of all) i.hashes && i.hashes.clear && i.hashes.clear();
            if (!goes) break;
        }
        return `${log.join(', ')}; ${compared} ticks compared`;
    },
    // Everybody's same army: no shop. One leaves in a round: the other two go on.
    async given() {
        const { world, host, all } = await match({ guests: 2, teams: [0, 1, 2], everyone: DRAFTER(), controls: { 'cfg-gamemode': 'arena' }, setup: 'EXPERIMENTAL_ON = true; MODE_SETUP = { ...MODE_SETUP_DEFAULT, size: 60, wins: 2, zone: 1, army: "mix", level: 3 };' });
        const M = get(host, 'MODE');
        assert.deepEqual(M.armies[0], M.armies[1]); assert.deepEqual(M.armies[0], M.armies[2]);
        const gone = all[2], rest = all.slice(0, 2);
        const goneId = gone.eval('myPeerId');
        world.kill(gone);
        await world.run(9000);
        host.eval(`hostRemovePlayerFromMatch(${JSON.stringify(goneId)})`);
        for (const p of rest) attack(p);
        assert.ok(await world.runUntil(() => rest.every(p => p.eval('gameStarted && MODE && MODE.round === 2 && _matchInit.released')), 400000, 200), 'the next round, without the one who left: ' + JSON.stringify(rest.map(p => [p.eval('gameStarted'), p.eval('gameOver'), p.eval('JSON.stringify(MODE && [MODE.round, MODE.wins])'), p.eval('JSON.stringify([activeTeamIds, gameTime, matchStartWaitingForReady, players.map(q => q.popCount), modeState.zone, modeState.out, [...resignedTeams]])'), p.eval('(document.getElementById("lobby-status")||{}).textContent')])));
        assert.deepEqual(get(rest[0], 'activeTeamIds'), [0, 1]);
        await world.run(5000);
        return `${JSON.stringify(M.armies[0])}, ${clean(world, rest, 'given')} ticks compared`;
    },
    // The host leaves in the first round: whoever runs the match after it goes on with the rounds.
    async moved() {
        const buy = `setTimeout(() => send({ type: 'LOBBY_ARMY', at, plan: { norm: 30 }, ready: true }), 300);`;
        const { world, host, guests } = await match({ guests: 2, teams: [0, 1, 2], everyone: DRAFTER(buy), controls: { 'cfg-gamemode': 'arena' }, setup: 'EXPERIMENTAL_ON = true; MODE_SETUP = { ...MODE_SETUP_DEFAULT, size: 60, wins: 2, zone: 1 };' });
        const rest = guests, was = get(host, 'MODE');
        world.kill(host);
        assert.ok(await world.runUntil(() => rest.some(p => p.eval('isHost')) && rest.every(p => p.eval('connections.length > 0')), 120000, 200), 'another host');
        const next = rest.find(p => p.eval('isHost'));
        next.eval('for (const id of Object.keys(matchRoleByPeerId)) if (id !== myPeerId && !connections.some(c => c.peer === id)) hostRemovePlayerFromMatch(id);');
        for (const p of rest) attack(p);
        assert.ok(await world.runUntil(() => rest.every(p => p.eval('gameStarted && MODE && MODE.round === 2 && _matchInit.released')), 400000, 200), 'the next round, from another host: ' + JSON.stringify(rest.map(p => [p.eval('isHost'), p.eval('gameStarted'), p.eval('gameOver'), p.eval('JSON.stringify(MODE && [MODE.round, MODE.wins])'), p.eval('gameTime'), p.errors.slice(0, 1).map(e => e.stack)])));
        const M = get(next, 'MODE');
        assert.deepEqual(M, get(rest.find(p => p !== next), 'MODE')); assert.deepEqual([M.need, M.zoneSeconds, Object.keys(M.armies)], [2, 60, ['1', '2']]);
        assert.ok(M.star > was.star / 8 && M.star < was.star * 8, 'the same size of a round: ' + [was.star, M.star]);
        await world.run(5000);
        return `wins ${JSON.stringify(M.wins)}, ${clean(world, rest, 'moved')} ticks compared`;
    },
    // Only beside what stands; clouds anywhere in sight.
    async build() {
        const out = [];
        for (const mode of ['connected', 'clouds']) {
            const { world, host, all } = await match({ controls: { 'cfg-map-type': 'arena', 'cfg-void-density': '0' }, setup: `BUILD_MODE = '${mode}'; startingResourcesConfig.spawnCounts = { "unit:king": { 1: 1 }, "unit:builder": { 5: 6 }, "building:house": { 3: 1 } };` });
            assert.ok(all.every(p => p.eval('BUILD_MODE') === mode));
            const ask = JSON.parse(host.eval(`(() => {
                const h = cellType.findIndex((t, i) => { const e = getTileEntityRef(i % GRID_W, Math.floor(i / GRID_W)); return e && !e._stMine && e.owner === localPlayerId; }), hx = h % GRID_W, hy = Math.floor(h / GRID_W), free = [];
                for (let r = 1; r < 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && canBuildAt(hx + dx, hy + dy, localPlayerId)) free.push([hx + dx, hy + dy, r]);
                const by = free.find(f => f[2] === 1), off = free.filter(f => f[2] > 2);
                const put = (t, type) => queueAction({ action: 'place', gx: t[0], gy: t[1], itemType: type, autoUpgradeEnabled: true, buildEnabled: true });
                put(by, 'pistol'); put(off[0], 'pistol'); put(off[1], 'cloud_0a');
                return JSON.stringify({ by, off: off.slice(0, 2), can: [canBuildAt(by[0], by[1], localPlayerId, 'pistol'), canBuildAt(off[0][0], off[0][1], localPlayerId, 'pistol'), canBuildAt(off[1][0], off[1][1], localPlayerId, 'cloud_0a')] });
            })()`));
            assert.deepEqual(ask.can, [true, false, mode === 'clouds']);
            await world.run(8000);
            assert.deepEqual([ask.by, ...ask.off].map(t => all.map(p => p.eval(`!!getTileEntityRef(${t[0]}, ${t[1]})`))), [[true, true], [false, false], [mode === 'clouds', mode === 'clouds']], mode);
            out.push(`${mode} ${clean(world, all, 'build ' + mode)}`);
            for (const i of world.instances) i.dead = true;
        }
        return out.join(', ') + ' ticks compared';
    },
    async bans() {
        const { world, host, all } = await match({ everyone: DRAFTER(), setup: 'EXPERIMENTAL_ON = true; VOTES = votesNormal({ out: ["boosts", "air", "portals"], items: { units: { how: "list" }, other: { how: "list" }, turrets: { how: "random", n: 2 } } });' });
        const b = all.map(p => get(p, 'MATCH_BANS'));
        assert.deepEqual(b[0], b[1]); assert.equal(b[0].length, 5, 'three of the host, two drawn: ' + b[0]);
        assert.ok(all.every(p => p.eval('thingBanned("unit", "flying") && thingBanned("building", "cloud_0a") && !isBuildItemAvailable("cloud_0a")')));
        const tile = type => `(() => { const k = units.find(u => u.owner === localPlayerId && u.isKing), kx = Math.floor(k.x / TILE), ky = Math.floor(k.y / TILE); for (let r = 2; r < 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const gx = kx + dx, gy = ky + dy; if (gx > 0 && gy > 0 && gx < GRID_W - 1 && gy < GRID_H - 1 && cellType[gy * GRID_W + gx] === TYPE_FLOOR && !getTileEntityRef(gx, gy) && isTileActuallyVisibleToPlayer(localPlayerId, gx, gy)) { queueAction({ action: 'place', gx, gy, itemType: '${type}', autoUpgradeEnabled: true, buildEnabled: true }); return; } } })()`;
        host.eval(tile('cloud_0a')); host.eval('queueAction({ action: "setBoost", kind: "unit", key: "king", res: "energy", steps: 2 })');
        await world.run(3000);
        assert.equal(host.eval('towers.filter(t => t.type === "cloud_0a").length'), 0, 'no portal, whatever the page sends');
        assert.equal(host.eval('getPlayerThingBoost(localPlayerId, "unit", "king", "energy")'), 0, 'no boost');
        host.eval(tile(b[0].includes('guns') ? 'sniper' : 'pistol'));
        await world.run(6000);
        assert.ok(host.eval('towers.length') > 0, 'the rest is built as ever');
        return `${b[0]}, ${clean(world, all, 'bans')} ticks compared`;
    },
    // The draft between Start and the match: turns by team in a snake, teammates choosing at once, one asleep.
    async draft() {
        const { world, host, all } = await match({ guests: 3, teams: [0, 1, 0, 1], everyone: DRAFTER(), network: { latencyMs: 120, jitterMs: 80 },
            setup: 'EXPERIMENTAL_ON = true; VOTES = votesNormal({ seconds: 6, items: { map: { how: "vote", way: "ban", n: 1 }, void: { how: "random" }, level: { how: "vote", way: "ban", n: 1 }, units: { how: "vote", way: "ban", n: 1 }, turrets: { how: "vote", way: "ban", n: 2 }, other: { how: "vote", way: "ban", n: 1 } } });' });
        const D = get(host, '_draftView.test.last.S'), b = all.map(p => get(p, '{ out: MATCH_BANS, map: MAP_TYPE, v: VOID_DENSITY }'));
        for (const x of b) assert.deepEqual(x, b[0]);
        const a = D.turns[0].t, o = 1 - a;
        // (The unit level is the arena's: its turns are passed over.)
        assert.deepEqual(D.turns.map(t => t.t), [a, o, o, a, a, o, o, a, a, o, o, a], 'a snake');
        assert.deepEqual(D.turns.map(t => t.k).join(), 'map,map,level,level,units,units,turrets,turrets,turrets,turrets,other,other');
        D.turns = D.turns.filter(t => t.k !== 'level');
        assert.equal(b[0].out.length, 8, 'eight turns of groups: ' + b[0].out);
        assert.equal(D.drawn.map, b[0].map); assert.equal(Number(D.drawn.void), b[0].v);
        assert.ok(!D.picks.some(p => p.id === 'map:' + b[0].map), 'the map is one that is left: ' + b[0].map);
        await world.run(8000);
        for (const t of D.turns) assert.equal(D.picks.filter(p => p.t === t.t && p.k === t.k).length, D.turns.filter(u => u.t === t.t && u.k === t.k).length);
        assert.ok(all.every(p => p.eval('_draftView.test.last.S.picks.length') === D.picks.length), 'everyone saw all of it');
        return `${D.picks.map(p => p.t + ':' + p.id)}, ${clean(world, all, 'draft')} ticks compared`;
    },
    // Picks, a player who never answers and one who leaves in the middle.
    async picks() {
        const { world, host, guests } = await match({ guests: 3, teams: [0, 1, 1, 2], everyone: DRAFTER(), network: { latencyMs: 40 }, leaver: 'guest3',
            setup: `EXPERIMENTAL_ON = true; VOTES = votesNormal({ seconds: 5, items: { map: { how: 'vote', way: 'pick', n: 1 }, units: { how: 'vote', way: 'pick', n: 1 }, turrets: { how: 'vote', way: 'pick', n: 1 } } });
                setTimeout(() => { const p = lobbyPlayers.find(p => normalizeLobbyColor(p.color) === TEAM_PRESET_COLORS[2]); connections.find(c => c.peer === p.peerId).close(); }, 7000);` });
        const all = [host, ...guests].filter(i => i.eval('gameStarted')), S = get(host, '_draftView.test.last.S'), out = get(host, 'MATCH_BANS');
        const units = S.picks.filter(p => p.k === 'units').map(p => p.id);
        assert.equal(units.length, 3);
        assert.ok(S.picks.some(p => p.id === 'map:' + S.drawn.map), 'the map is one that was picked');
        assert.equal(out.filter(id => ['air', 'heavy', 'light', 'moles', 'resistant'].includes(id)).length, 2, 'units: only the picked: ' + out);
        assert.ok(!out.includes('research') && !out.includes('portals'), 'what is not picked from stays');
        assert.deepEqual(get(host, 'activeTeamIds'), [0, 1], 'two teams left');
        assert.ok(all.length >= 3 && all.every(p => p.eval('JSON.stringify(MATCH_BANS)') === JSON.stringify(out)));
        await world.run(8000);
        return `${S.picks.map(p => p.t + ':' + p.id)}, ${clean(world, all, 'picks')} ticks compared`;
    },
    async map() {
        const cells = '...#'.repeat(16) + '.'.repeat(64 * 10) + ('20.4#16.4#20.').repeat(3) + '64.'.repeat(5) + '10.6e6s42.' + '64.'.repeat(12);
        const setup = `CUSTOM_MAP = normalizeCustomMap({ name: 'Drawn', w: 64, h: 32, cells: ${JSON.stringify(cells)}, spawns: [[5, 6], [58, 25]] }); if (!CUSTOM_MAP) throw new Error('the map is not valid'); menuCustomMap = () => CUSTOM_MAP;`;
        const { world, host, all } = await match({ setup });
        const s = all.map(p => get(p, '{ size: [GRID_W, GRID_H], type: MAP_TYPE, voids: cellType.reduce((n, t) => n + (t === TYPE_VOID ? 1 : 0), 0), gold: goldMines.length, astar: astarMines.length, kings: units.filter(u => u.isKing).map(u => [Math.floor(u.x / TILE), Math.floor(u.y / TILE)]).sort((a, b) => a[0] - b[0]) }'));
        assert.deepEqual(s[0], s[1]); assert.deepEqual(s[0].size, [64, 32]);
        assert.deepEqual([s[0].voids, s[0].gold, s[0].astar], [16 + 24, 6, 6]);
        assert.ok(Math.hypot(s[0].kings[0][0] - 5, s[0].kings[0][1] - 6) < 4 && Math.hypot(s[0].kings[1][0] - 58, s[0].kings[1][1] - 25) < 4, 'starts as drawn: ' + JSON.stringify(s[0].kings));
        await H.playFor(world, all, 20000, { seed: 5 });
        return `${clean(world, all, 'map')} ticks compared`;
    }
};
(async () => {
    const only = process.argv.slice(2);
    for (const [name, fn] of Object.entries(TESTS)) {
        if (only.length && !only.includes(name)) continue;
        const t0 = Date.now();
        console.log(`${name}: ok, ${await fn()} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
    console.log('PASS multiplayer-modes');
    process.exit(0);
})().catch(err => { console.error('FAIL', err && err.stack || err); process.exit(1); });
