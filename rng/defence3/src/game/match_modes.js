"use strict";

// ============================================================
// GAME MODES
// ============================================================
// The two old modes (destroy everything, kill king) are their win checks (player.js). The arena (match_arena.js) is
// here as a match: two armies or more, bought before it, and a zone that closes in. Its armies are the match's
// starting units, made while it loads as any start's; in a tick it is a look at the teams' population four times a
// second, the zone a quarter of it a tick (the traps' kernel over the tiles outside it), and nothing in the old modes.
// Everything is from the match's state and its rules, the same on every peer.
// (what: what a player sees at once, one short line; more: with Ctrl over it.)
const MATCH_MODES = {
    destroy: { label: 'Destroy Everything', what: 'Destroy everything.', more: '' },
    killking: { label: 'Kill King', what: 'Kill the king.', more: '' },
    arena: { label: 'Arena', experimental: true, what: 'Buy an army. Fight. First to 3 wins.', more: 'Everyone gets the same \u26a1 every round. What you do not spend you start the fight with, for upkeep and boosts. The zone closes in and burns whoever is outside.' }
};
// (A mode's line, with the match's own number of rounds.)
function modeLine(id, wins = MODE_SETUP.wins) { const M = MATCH_MODES[id]; return !M ? '' : id === 'arena' ? M.what.replace('3', String(Math.max(1, Math.floor(Number(wins)) || 3))) : M.what; }

// The menu's choices for the arena (their controls: cfg-arena-*, cfg-unit-level). Kept in the editable config.
// size: an army's worth, in Norms; density: the part of the floor that all units together stand on.
const MODE_SETUP_DEFAULT = { size: 5000, army: 'buy', wins: 3, zone: 2, density: 30, level: 1, research: 'random', researchMax: 3 };
let MODE_SETUP = { ...MODE_SETUP_DEFAULT };
// The running match's rules, made from those by who starts it (matchModePrepare): { id, seed,
// round, wins, need, armies, money, level, research, zoneSeconds }. Null in the old modes.
let MODE = null;
// The mode's state, part of the match's (snapshots, hashes, frames): small, plain numbers.
let modeState = null;
// (Made from those where the match is simulated: the zone's tiles.)
let _zoneGeo = null;
perMatch(() => { modeState = null; _zoneGeo = null; });

// At a match's start, by who makes it (alone, or the host), after the menu is read: the rules, and the settings they
// need. shop: the arena's round and what everyone bought (match_draft.js).
function matchModePrepare(teams, shop = null) {
    MODE = null;
    if (gameMode === 'arena') arenaPrepare(teams, shop);
    setMatchBans(MATCH_BANS);
}
// From the editable config, on every peer and in the simulation's worker.
function modeConfigSnapshot() { return { setup: { ...MODE_SETUP }, match: MODE ? JSON.parse(JSON.stringify(MODE)) : null }; }
function modeConfigApply(raw) {
    const s = raw && typeof raw === 'object' && raw.setup && typeof raw.setup === 'object' ? raw.setup : {}, out = { ...MODE_SETUP_DEFAULT };
    for (const k in out) if (typeof s[k] === typeof out[k] && (typeof s[k] !== 'number' || Number.isFinite(s[k]))) out[k] = s[k];
    MODE_SETUP = out;
    MODE = raw && raw.match && typeof raw.match === 'object' && MATCH_MODES[raw.match.id] ? JSON.parse(JSON.stringify(raw.match)) : null;
}

// What a team starts with (startGame), as startingResourcesConfig: its units, and the research.
function modeStartCounts(pid) {
    if (!MODE) return startingResourcesConfig.spawnCounts || {};
    const A = MODE.armies[pid] || {}, out = {};
    for (const k in A) out['unit:' + k] = { [MODE.level]: A[k] };
    return out;
}
function modeStartResearch() { return (MODE ? MODE.research : startingResourcesConfig.researchLevels) || {}; }

// ---- made with the match (startGame, by whoever makes its world) ----
// homes: { team: tile }.
function modeBuild(teams, homes) {
    if (!MODE) return;
    const S = modeState = { at: 0 }, c = modeZoneCentre(homes, teams), sx = mapStretchX(), sy = mapStretchY();
    // (walk: the longest straight way to the middle, in seconds; a speed of 1 is some 0.62 tiles a second.)
    let r0 = 0, energy = 0, n = 0, walk = 0;
    for (const [x, y] of [[0, 0], [GRID_W, 0], [0, GRID_H], [GRID_W, GRID_H]]) r0 = Math.max(r0, detHypot((x - c.gx) / sx, (y - c.gy) / sy));
    for (const t of teams) {
        const A = MODE.armies[t] || {}, m = MODE.money[t] || 0;
        _setPlayerResourceValue(t, 'energy', m); _setPlayerResourceValue(t, 'astar', MODE.star || 0);
        for (const k in A) {
            energy += (getUnitStatForOwner(t, k, MODE.level, 'energy') || 1) * A[k]; n += A[k];
            walk = Math.max(walk, detHypot(homes[t].gx - c.gx, homes[t].gy - c.gy) / Math.max(0.3, (getUnitStatForOwner(t, k, MODE.level, 'speed') || 1) * 0.62));
        }
    }
    // (e: an average unit's energy, what the zone's fire goes by.)
    // (On a large map no sooner than the slowest can walk to its middle, ways around included.)
    const to = MODE.zoneSeconds > 0 ? Math.round(Math.max(MODE.zoneSeconds, walk * 1.6 + 30) * TICK_RATE) : 0;
    S.zone = { x: c.gx, y: c.gy, r0, r1: 2.5, from: to > 0 ? Math.round(to / 4) : 2e9, to: to > 0 ? to : 2e9, e: n ? Math.max(1, energy / n) : 100 };
    zoneGeometry();
}
// (The share of floor within r tiles.)
function modeFloorShare(gx, gy, r) {
    let n = 0, all = 0;
    for (let y = gy - r; y <= gy + r; y++) for (let x = gx - r; x <= gx + r; x++) { if ((x - gx) * (x - gx) + (y - gy) * (y - gy) > r * r + r) continue; all++; if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H && cellType[y * GRID_W + x] === TYPE_FLOOR) n++; }
    return n / all;
}
// Places as far from one team as from the next, floor around them, rather in the map's middle, far from each other and
// from every start.
function modeFairTiles(count, homes, r) {
    const step = Math.max(1, Math.round(Math.sqrt(GRID_W * GRID_H) / 64)), cand = [], out = [];
    for (let gy = r + 1; gy < GRID_H - r - 1; gy += step) for (let gx = r + 1; gx < GRID_W - r - 1; gx += step) {
        if (cellType[gy * GRID_W + gx] !== TYPE_FLOOR) continue;
        const share = modeFloorShare(gx, gy, r);
        if (share < 0.55) continue;
        const D = homes.map(h => detHypot(gx - h.gx, gy - h.gy)).sort((a, b) => a - b);
        cand.push({ gx, gy, near: D[0], off: D.length > 1 ? (D[1] - D[0]) / (D[1] + 1) : 0, share });
    }
    if (!cand.length) return [];
    const span = Math.sqrt(GRID_W * GRID_H);
    while (out.length < count && cand.length) {
        let best = null, bestV = -Infinity;
        for (const c of cand) {
            let apart = Infinity;
            for (const o of out) apart = Math.min(apart, detHypot(c.gx - o.gx, c.gy - o.gy));
            if (apart < 2 * r + 3) continue;
            // (The first in the middle of everyone; the others between two teams, off it.)
            const v = -c.off * 3 + c.share * 0.5 + (out.length ? Math.min(apart / span, 0.5) * 2 : 0) + Math.min(c.near / span, 0.3) - detHypot(c.gx - GRID_W / 2, c.gy - GRID_H / 2) / span * 1.5;
            if (v > bestV) { bestV = v; best = c; }
        }
        if (!best) break;
        out.push(best);
    }
    return out;
}
function modeZoneCentre(homes, teams) {
    const r = Math.max(3, Math.round(Math.min(GRID_W, GRID_H) * 0.08)), list = modeFairTiles(3, teams.map(t => homes[t]), r);
    // (One of the fair places, another every match.)
    if (list.length) { const least = Math.min(...list.map(c => c.off)), fair = list.filter(c => c.off <= least + 0.08), c = fair[MODE.seed % fair.length]; return { gx: c.gx, gy: c.gy }; }
    return { gx: GRID_W >> 1, gy: GRID_H >> 1 };
}

// ---- a tick ----
const ZONE_EVERY = 4;
function modeTick() {
    const S = modeState;
    if (!MODE || !S || gameOver) return;
    // (Someone's last unit: the win check, as at a building's end.)
    if (simStepCrosses(3, 5)) {
        let check = false;
        for (const t of activeTeamIds) if (!(S.out && S.out[t]) && modeTeamOut(t)) { (S.out = S.out || {})[t] = 1; check = true; }
        if (check) { checkWinCondition(); if (gameOver) return; }
    }
}
// Whether a team is out in a mode (its own rule): no unit of it is left.
function modeTeamOut(pid) { return resignedTeams.has(pid) || !(players[pid] && players[pid].popCount > 0); }

// ---- the closing zone ----
// Outside it units burn: the floor traps' own kernel (tfx.rs k_tile_effects) over the tiles outside, as if lava of
// nobody's lay there, which the units' index names the units on; the status kernel does the damage, as any fire. The
// tiles are in one order, the farthest from the zone's middle first: outside is its first so many. A quarter of them a
// tick, every fourth of the order (four lists), so that no tick has all of an army's.
function modeZoneRadius(Z, tick) { const f = Math.max(0, Math.min(1, (tick - Z.from) / Math.max(1, Z.to - Z.from))); return Z.r0 + (Z.r1 - Z.r0) * f; }
function zoneGeometry() {
    const Z = modeState && modeState.zone;
    if (!Z) return null;
    const N = GRID_W * GRID_H;
    if (_zoneGeo && _zoneGeo.N === N && _zoneGeo.Z === Z.x + ',' + Z.y) return _zoneGeo;
    const sx = mapStretchX(), sy = mapStretchY(), Q = 8, top = Math.ceil(Z.r0 * Q) + 2, dist = new Int32Array(N), at = new Int32Array(top + 2);
    for (let y = 0, t = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++, t++) { const d = Math.min(top, Math.floor(detHypot((x + 0.5 - Z.x) / sx, (y + 0.5 - Z.y) / sy) * Q)); dist[t] = d; at[top - d + 1]++; }
    for (let i = 1; i < at.length; i++) at[i] += at[i - 1];
    // (outside[q]: how many tiles lie q eighths of a tile or more from the middle: at[] before the list is filled.)
    const lists = [0, 1, 2, 3].map(() => simSharedArray(Int32Array, Math.ceil(N / ZONE_EVERY))), next = at.slice();
    for (let t = 0; t < N; t++) { const i = next[top - dist[t]]++; lists[i % ZONE_EVERY][Math.floor(i / ZONE_EVERY)] = t; }
    const G = _zoneGeo = { N, Z: Z.x + ',' + Z.y, lists, at, top, Q, kind: simSharedArray(Uint8Array, N), level: simSharedArray(Uint8Array, N), own: simSharedArray(Int32Array, N),
        time: simSharedArray(Int32Array, 192), dps: simSharedArray(Float32Array, 192), lhdr: simSharedArray(Int32Array, 4), hdr: simSharedArray(Int32Array, 4), out: simSharedArray(Int32Array, 4),
        none: simSharedArray(Uint8Array, 256), P: new Float64Array(24), B: new Float64Array(8) };
    // (Fire, level 1, of owner 15: nobody's. Nobody resists it.)
    G.kind.fill(1); G.level.fill(1); G.own.fill(15); G.lhdr.fill(0); G.none.fill(0); G.time.fill(0); G.dps.fill(0);
    return G;
}
function modeZoneTick() {
    const Z = modeState && modeState.zone;
    if (!Z || gameTime < Z.from) return;
    const S = _simUnitState, X = _sxPar;
    if (!S || !_sxBySlot || !X) return;
    const G = zoneGeometry(), q = Math.max(0, Math.ceil(modeZoneRadius(Z, gameTime) * G.Q)), n = q > G.top ? 0 : G.at[G.top - q + 1];
    // (A step of several base ticks: their quarters.)
    if (n > 0) for (let k = 0; k < ZONE_EVERY; k++) if (simStepCrosses(k, ZONE_EVERY)) _modeZoneBurn(Z, G, S, X, k, Math.ceil((n - k) / ZONE_EVERY));
}
function _modeZoneBurn(Z, G, S, X, part, n) {
    if (!(n > 0)) return;
    const list = G.lists[part];
    G.B[0] = n; G.B[1] = _sxEpoch;
    simRustDirect('k_trap_bound', [list, X.stamp, X.cnt, G.hdr], G.B);
    if (!(G.hdr[3] > 0)) return;
    simUnitStReserve(G.hdr[3]);
    const C = S.columns, T = S.st, P = G.P, names = _simUnitTypeNames.length, i = (15 * 6 + 1) * 2 + 1;
    // (A thirtieth of an average unit's energy a second at first, all of it in about two at the end.)
    const f = Math.max(0, Math.min(1, (gameTime - Z.from) / Math.max(1, Z.to - Z.from)));
    G.time[i] = Math.max(ZONE_EVERY * 2, Math.round(TICK_RATE / 2)); G.dps[i] = Z.e * detPow(2, f * 4) / 30;
    P.fill(0);
    P[4] = GRID_W; P[10] = simDk; P[11] = gameTime; P[12] = LASER_REPORT_TICKS; P[13] = _sxEpoch; P[14] = n; P[15] = 16; P[16] = 2; P[17] = Math.min(256, names);
    const K = _structHitsRun('k_tile_effects', [null, null, null, null, null, null, G.lhdr, null, G.own, list, G.kind, G.level, G.time, G.dps], P, MAX_THING_LEVEL + 2,
        [X.stamp, X.start, X.cnt, _sxESlot, C.dead, C.owner, C.energy, C.id, C.lzFlags, C.lzAcc, C.lzBeam, C.lzEv, null, C.upT, G.none, C.stIx, T ? T.hdr : null, T ? T.free : null,
            C.stBu, C.stBd, C.stPo, C.stPd, C.stFr, C.stId, C.stWe, C.stSa, G.out, null, null]);
    if (K && T) simUnitStSettle();
}

// ---- snapshots, hashes, frames ----
function modeStateSnapshot() {
    const out = simAi !== null ? { s: modeState, ai: simAi.state } : modeState ? { s: modeState } : null;
    return turnState !== null ? { ...(out || { s: null }), turn: turnState } : out;
}
function modeStateRestore(raw) {
    modeState = raw && raw.s ? JSON.parse(JSON.stringify(raw.s)) : null;
    turnState = raw && raw.turn ? JSON.parse(JSON.stringify(raw.turn)) : null;
    if (raw && raw.ai) simAiOn().restore(raw.ai);
    // (The zone's tiles while the match loads, where it is simulated.)
    if (modeState && modeState.zone && _simHeap.ready) zoneGeometry();
}

// ============================================================
// THE COMPUTER'S TEAMS (src/ai, experimental)
// ============================================================
// A match with none knows nothing of them: simAi is null, and its files (their own wasm module among them) are never
// fetched. With one, they are fetched and run by the simulation as the match starts or is restored, and by its helpers.
let simAi = null;
perMatch(() => { simAi = null; });
const AI_FILES = ['ai_wasm.js?v=20261223-tur1', 'ai_kernels.js?v=20261224-c', 'ai.js?v=20261225-local8'];
// (In a lobby with an AI: the browser has them by the match's start.)
let _aiFilesAsked = false;
function aiFilesWarm() {
    if (_aiFilesAsked || typeof fetch !== 'function') return;
    _aiFilesAsked = true;
    for (const f of AI_FILES) fetch(new URL(f, new URL('src/ai/', document.baseURI)).href).then(r => r.arrayBuffer()).catch(() => { _aiFilesAsked = false; });
}
function simAiOn() {
    if (simAi !== null) return simAi;
    if (typeof globalThis.simAiMake !== 'function') {
        const inWorker = typeof SIM_IN_WORKER !== 'undefined' && SIM_IN_WORKER, base = inWorker ? new URL('../ai/', location.href) : new URL('src/ai/', document.baseURI);
        const urls = AI_FILES.map(f => new URL(f, base).href);
        // (Once more, and again: one lost answer here is a player who cannot be in the match.)
        if (inWorker) for (const u of urls) for (let n = 0; ; n++) { try { importScripts(u); break; } catch (err) { if (n >= 2 || !err || err.name !== 'NetworkError') throw err; } }
        // (A page that simulates itself, without a worker: read at once, as the match is about to start.)
        else (0, eval)(urls.map(u => { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); if (x.status && x.status !== 200) throw new Error('AI: ' + u + ' ' + x.status); return x.responseText; }).join('\n;\n'));
        simParallelScripts(urls.slice(0, 2));
    }
    return simAi = globalThis.simAiMake();
}
// Teams the computer plays: a list of them made valid (a config's, a lobby's).
function aiTeamsValid(raw) { return [...new Set((Array.isArray(raw) ? raw : []).map(Number).filter(t => Number.isInteger(t) && t >= 0 && t < TEAM_PRESET_COLORS.length))].sort((a, b) => a - b).slice(0, 8); }
// What the host sets for each: [its choices, value: name], the first the default. what: said on hover.
const AI_OPTIONS = [
    { id: 'level', label: 'Difficulty', of: { medium: 'Medium', easy: 'Easy', hard: 'Hard', impossible: 'Impossible', inhuman: 'Inhuman' }, order: ['easy', 'medium', 'hard', 'impossible', 'inhuman'],
        what: 'How fast it grows, how often it acts, how soon it comes. Easy is for a first match; Impossible does not hold back; Inhuman also picks the best units.' },
    { id: 'style', label: 'Behaviour', of: { optimal: 'Optimal', defend: 'Defend', rush: 'Rush', waves: 'Waves', raid: 'Raid', boom: 'Boom', creep: 'Creep', swarm: 'Swarm', adapt: 'Adapts', random: 'Random' },
        // (what: on hover; says: under the choice, of the one chosen.)
        what: 'What it is after, and when it comes.',
        says: { optimal: 'Grows, then comes to win.', defend: 'Stays on its land, behind turrets.', rush: 'Attacks early and does not stop.', waves: 'Everyone at once, every few minutes.', raid: 'Small groups, everywhere.', boom: 'Grows in peace, then comes with all it has.', creep: 'Takes more and more land around it.', swarm: 'One small group after another, always.', adapt: 'Changes with how the match goes.', random: 'One of the others. You will see.' } },
    { id: 'units', label: 'Units', of: { any: 'Its choice', best: 'Fast mix', air: 'Air', heavy: 'Heavy', fire: 'Fire', ice: 'Ice', water: 'Water', poison: 'Poison', laser: 'Laser', snake: 'Snakes', mole: 'Moles', random: 'Random' }, what: 'What it trains most.' },
    { id: 'turrets', label: 'Turrets', of: { normal: 'As it likes', none: 'None', few: 'Few', many: 'Many' }, what: 'How much of what it builds are turrets.' },
    { id: 'goes', label: 'Attacks', of: { any: 'Anyone', players: 'Players first', ais: 'AIs first' }, what: 'Whom it goes for when it can choose.' },
    { id: 'peace', label: 'First Attack', of: { 0: 'Any time', 3: 'After 3 min', 5: 'After 5 min', 10: 'After 10 min', 20: 'After 20 min' }, what: 'Until then it only defends itself.' },
    { id: 'people', label: 'Max People', of: { 100: 'As everyone', 50: 'Half', 25: 'A quarter', 10: 'A tenth' }, what: 'How many it may have at most.' },
    { id: 'research', label: 'Research', of: { normal: 'As everyone', none: 'None', r2: 'Starts at R2', r4: 'Starts at R4' }, what: 'A weakness, or a head start.' }
];
const aiOptionDefault = o => Object.keys(o.of).find(v => v === (o.id === 'people' ? '100' : o.id === 'peace' ? '0' : Object.keys(o.of)[0]));
function aiSetupOne(raw) { const out = {}; for (const o of AI_OPTIONS) { const v = raw && String(raw[o.id]); out[o.id] = Object.hasOwn(o.of, v) ? v : aiOptionDefault(o); } return out; }
function aiSetupValid(raw, teams) { const out = {}; for (const t of teams) out[t] = aiSetupOne(raw && typeof raw === 'object' ? raw[t] : null); return out; }
// An AI in a word or two: its difficulty, and what is not as usual.
function aiSetupWords(S) { return AI_OPTIONS.filter(o => o.id === 'level' || S[o.id] !== aiOptionDefault(o)).map(o => ['peace', 'research', 'people', 'turrets'].includes(o.id) ? `${o.label}: ${o.of[S[o.id]]}` : o.of[S[o.id]]); }
function aiTeamLabel(t) { const S = AI_SETUP[t]; return S ? `AI ${AI_OPTIONS[0].of[S.level]}` : 'AI'; }
// A match's teams with theirs among them, and those of players at the host's device (no lobby player has those).
function withAiTeams(setup, ais = [...AI_TEAMS, ...LOCAL_TEAMS]) {
    if (!ais.length) return setup;
    const teamColorById = { ...(setup.teamColorById || {}) };
    for (const t of ais) if (!teamColorById[t]) teamColorById[t] = TEAM_PRESET_COLORS[t];
    return { ...setup, activeTeamIds: [...new Set([...setup.activeTeamIds, ...ais])].sort((a, b) => a - b), teamColorById };
}
