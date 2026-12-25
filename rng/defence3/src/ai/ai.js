"use strict";

// ============================================================
// THE AI: teams the computer plays (experimental; off, none of this is ever loaded: match_modes.js simAiOn)
// ============================================================
// Part of the simulation: every peer gets the same orders at the same ticks from the same state, so nothing of it goes
// over the network and a host may leave.
// It thinks on the helpers (wasm/ai/src/lib.rs, one chain on a lane of its own, the last in line), once a second for all the
// AIs at once, from what other jobs made already: the acquisition tier's snapshot of the units, the structures' words,
// the area graph, the cover. The tick posts it (AI_POST), takes what it made some ticks later (AI_TAKE: long done) and
// then gives a few of its orders a tick, as a player would: tiles to build, queues' lengths, a research, where the army
// goes (by a list of ids made and sorted there). Nothing here looks at units, tiles or areas.
// AI_POST: the acquisition's snapshot is taken in the same tick (its phase 2 of 4) and stands for four.
const AI_EVERY = 20, AI_POST = 2, AI_TAKE = 10;
const AI_S = 96, AI_IN = 128, AI_OUT = 8192, AI_PER = 65536, AI_TILES_PER = 65536, AI_LC = 16 + 8 * 64, AI_MOST = 8, AI_STYLE = 95;
globalThis.simAiMake = () => {
let aiState = null;
// (What a match's AIs read, in the wasm heap: made from the map and the rules, never sent. posted: the lane has a chain
// not taken yet; n, at: the orders taken and how many are given.)
let _ai = null;

// ---- made with the match (startGame) ----
const AI_FIGHTERS = ['fast', 'norm', 'tank', 'flying', 'poison_resistant', 'fire_resistant', 'water_resistant', 'ice_resistant', 'laser_resistant', 'boss', 'snake'];
// Research it starts with: what it makes use of, some levels of each.
function _aiHeadStart(t, S, A) {
    const top = S.research === 'r2' ? 2 : S.research === 'r4' ? 4 : 0;
    if (!top) return;
    const own = [A[5], A[6], A[7]].map(k => _simUnitTypeNames[k]);
    researchPublishBatchBegin();
    try { for (const s of _aiStatList()) if (s[5] < 0 || own.includes(_simUnitTypeNames[s[5]])) while (getPlayerResearchLevel(t, s[0], s[1], s[2]) < Math.min(top, MAX_RESEARCH_LEVEL)) applyResearchCompletion(t, { kind: s[0], key: s[1], statKey: s[2] }); }
    finally { researchPublishBatchEnd(); }
}
const AI_TURRETS = [['smg', 'pistol'], ['poison', 'fire', 'ice', 'sniper', 'elements', 'water']];
// Whose homes one can walk between as the match starts (mines are in the way): a number each, the same for those.
function _aiLands(homes) {
    const W = GRID_W, H = GRID_H, seen = new Uint8Array(W * H), q = new Int32Array(W * H), of = {};
    const free = (x, y) => cellType[y * W + x] === TYPE_FLOOR;
    let id = 0;
    for (const t of activeTeamIds) if (homes[t]) {
        const h = homes[t].gy * W + homes[t].gx;
        if (!seen[h]) {
            let i = 0, e = 0;
            q[e++] = h; seen[h] = ++id;
            while (i < e) {
                const c = q[i++], x = c % W, y = (c - x) / W;
                for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) {
                    // (Between two tiles that are in the way nobody gets through corner to corner.)
                    if (seen[b * W + a] || !free(a, b) || (a !== x && b !== y && !(free(a, y) && free(x, b)))) continue;
                    seen[b * W + a] = id; q[e++] = b * W + a;
                }
            }
        }
        of[t] = seen[h];
    }
    return of;
}
// aiState: { homes: { team: tile }, T: { team: its 64 words, lib.rs } }: all there is of it in snapshots and the hash.
function aiBuild(homes) {
    aiTierReset(); _ai = null;
    if (!AI_TEAMS.length) { aiState = null; return; }
    aiState = { homes: {}, T: {} };
    _stationaryTypesSeed();
    for (const t of activeTeamIds) if (homes[t]) aiState.homes[t] = homes[t].gy * GRID_W + homes[t].gx;
    const land = _aiLands(homes);
    for (const t of AI_TEAMS) if (homes[t]) {
        const A = new Array(AI_S).fill(0);
        let r = (gameSeed + t * 7919) | 0;
        const next = n => { r = (Math.imul(r ^ (r >>> 15), 2246822519) + 0x6D2B79F5) | 0; return Math.floor(((r ^ (r >>> 13)) >>> 0) / 4294967296 * n); };
        // (Three kinds of fighters: the quickest made, one that flies (over walls, and over who is in the way), a third.)
        const S = aiSetupOne(AI_SETUP[t]), styles = Object.keys(AI_STYLES), can = k => !thingBanned('building', 'barrack_' + k), kinds = AI_FIGHTERS.filter(can), want = [];
        const list = S.units === 'random' ? [] : S.units !== 'any' ? AI_UNITS[S.units] : S.level === 'inhuman' ? AI_UNITS.best : [['fast', 'norm'][next(2)], ...(next(3) ? ['flying'] : [])];
        for (const k of list) if (can(k)) want.push(k);
        while (want.length < 3 && kinds.length) { const k = kinds.splice(next(kinds.length), 1)[0]; if (!want.includes(k)) want.push(k); }
        // (Somebody it cannot walk to, behind void or mines: most of its own fly; all, when it can walk to nobody.)
        const foes = activeTeamIds.filter(o => o !== t && homes[o]), far = foes.filter(o => land[o] !== land[t]).length;
        if (far && can('flying')) { if (S.units === 'any' && far === foes.length) want.fill('flying'); else { want[2] = 'flying'; if (S.units === 'any') want[0] = 'flying'; } }
        A[AI_STYLE] = 1 + (S.style === 'random' ? next(styles.length) : Math.max(0, styles.indexOf(S.style)));
        for (let i = 0; i < 3; i++) A[5 + i] = i < want.length ? _simUnitTypeNames.indexOf(want[i]) : -1;
        // (One cheap kind, up at once where somebody comes, and a strong one.)
        for (let i = 0; i < 2; i++) { const guns = AI_TURRETS[i].filter(k => !thingBanned('building', k)), k = next(6); if (guns.length) A[28 + i] = _stationaryTypeIds.get(guns[k % guns.length]) + 1; }
        A[0] = r; A[3] = A[17] = A[19] = A[26] = -1;
        aiState.T[t] = A;
        _aiHeadStart(t, S, A);
    }
    _aiMake();
    _aiReady();
}
// How it plays (lib.rs base: ai.in from 40 on), found by letting it play (tests): 0 sites at once, and 1 more a builder (/16);
// 2 how full its houses are (/16) before 3 rather than 4 is their share; 5..8 the first houses, healer spawners, labs, builder
// spawners; 9..13 the shares of those and of barracks (12 the most labs); 14 builders at least, 16 and as many a
// site, 15 more while no more than this share of them stand idle, 17 the most of its people; 18, 21 (a maker of units), 19, 20 the
// same of healers; 22 the most researchers;
// 23 the most of its people kept for all of those; 24 its first attack's fighters, 25 more each time, 26 its strength beside the
// foe's (/16), 27 who follow at once, 28 and more by its people (/256), 29 when it goes back (/16 of who is there; 0 never);
// 30 how full its houses are (/16) before it builds more; 31..40 what research is for (lib.rs research) until it is grown, 41..50 after;
// 51 like beside like (fourths of a step), 52 how many steps count, 53 barracks' wish for a healer spawner near, 54 the workers'
// spawners' to be where none is, 55 and beside barracks;
// 56 how far apart its watch towers are, 57 1 it builds beside what stands;
// 58 how many barracks make it late: 59, 60 the shares of collectors' spawners and farms then, 61 of their research;
// 62 1 idle workers are sent where work is; 63 1 portals to its army; 64 the most it queues in one of its buildings.
const AI_WAY = [4, 29, 10, 9, 2, 4, 2, 1, 2, 2, 2, 5, 24, 3, 4, 2, 12, 5, 4, 2, 6, 34, 2, 32, 14, 6, 20, 17, 10, 6, 5,
    60, 56, 12, 75, 14, 8, 0, 4, 4, 10, 0, 6, 3, 4, 40, 77, 8, 2, 40, 17, 24, 5, 4, 6, 10, 5, 1, 100000, 1, 4, 24, 1, 1, 5,
    1, 100, 0, 99, 1, 2, 3, 6, 24, 20, 0, 6, 0, 100, 12, 0, 0, 400];
// (Behaviours beside each other: tests/ai-league.cjs.)
// What its difficulty and its behaviour change of that (match_modes.js AI_OPTIONS). 65 it acts every so many seconds, 66 its
// share of the people, 67 no attack before, 68 how far from its land it goes (regions; 99 anywhere, 0 it attacks nobody), 69 its share of turrets,
// 70 groups at once, 71 raids at once, 72 of how many at least, 73 what an attack needs beside who stands there (/16), 74 a
// defence, 75 a wave every so many seconds, 76 workers once it is full, 77 collectors from so many people on (0 full), 78 how
// much of the way across the map it builds (percent), 79 the most places at once, 80 so many people more a minute, 81 and
// again more each minute (/4), 0 no such limit, 82 no turrets before so many people unless
// somebody comes.
const AI_LEVELS = {
    easy: { 0: 1, 1: 12, 62: 0, 63: 0, 64: 2, 65: 6, 67: 360, 70: 1, 71: 0, 79: 2, 80: 6, 81: 2 },
    medium: { 0: 2, 1: 20, 63: 0, 64: 3, 65: 3, 67: 240, 70: 1, 71: 1, 79: 4, 80: 15, 81: 12 },
    hard: { 0: 3, 65: 2, 67: 90, 71: 2, 79: 8, 80: 50, 81: 80 },
    impossible: { }, inhuman: { }
};
const AI_STYLES = {
    optimal: { },
    defend: { 24: 10, 25: 0, 26: 0, 27: 6, 28: 0, 29: 12, 68: 0, 69: 4, 70: 1, 71: 0, 78: 60, 82: 40 },
    rush: { 13: 4, 24: 4, 25: 1, 26: 2, 27: 4, 28: 2, 29: 0, 71: 3, 72: 3 },
    waves: { 24: 10, 25: 5, 26: 0, 29: 0, 71: 0, 75: 150 },
    raid: { 63: 0, 70: 0, 71: 4, 72: 5 },
    boom: { 1: 32, 3: 12, 12: 32, 24: 160, 25: 60, 26: 18, 27: 30, 28: 12, 67: 330, 70: 2, 71: 0, 82: 60 },
    creep: { 24: 12, 25: 3, 26: 6, 27: 5, 28: 4, 29: 10, 68: 5, 69: 2, 70: 2, 71: 2, 82: 60 },
    swarm: { 13: 5, 24: 8, 25: 0, 26: 0, 27: 2, 28: 0, 29: 0, 70: 2, 71: 4, 72: 3, 73: 10 }
};
const AI_UNITS = { best: ['fast', 'flying', 'norm'], air: ['flying', 'scout', 'flying'], heavy: ['tank', 'norm', 'boss'], fire: ['fire_resistant', 'fast', 'fire_resistant'], ice: ['ice_resistant', 'fast', 'ice_resistant'], water: ['water_resistant', 'fast', 'water_resistant'],
    poison: ['poison_resistant', 'fast', 'poison_resistant'], laser: ['laser_resistant', 'fast', 'laser_resistant'], snake: ['fast', 'snake', 'norm'], mole: ['mole', 'fast', 'mole'] };
function _aiWayOf(t) {
    const S = aiSetupOne(AI_SETUP[t]), W = AI_WAY.slice(), put = o => { for (const k in o) W[k] = o[k]; }, style = aiState.T[t][AI_STYLE] - 1;
    const B = AI_STYLES[Object.keys(AI_STYLES)[style]] || {}, L = AI_LEVELS[S.level];
    put(B); put(L);
    // (Fewer of both: a level's no attack before, a rush's sooner; no more raids and turrets than the behaviour has.)
    for (const k of [70, 71]) if (B[k] !== undefined && L[k] !== undefined) W[k] = Math.min(B[k], L[k]);
    if (style >= 0 && Object.keys(AI_STYLES)[style] === 'rush') W[67] = Math.floor(W[67] / 3);
    W[67] = Math.max(W[67], Number(S.peace) * 60);
    W[66] = Number(S.people);
    if (S.turrets !== 'normal') { W[69] = { none: 0, few: 1, many: 5 }[S.turrets]; W[82] = S.turrets === 'many' ? 20 : W[82]; }
    return W;
}
// The stats it may research: [kind, key, stat, class, gain (hundredths of a doubling a level), unit type].
function _aiStatList() {
    const L = [['building', 'house', 'maxLevel', 0, 136], ['building', 'house', 'popCap', 0, 11], ['unit', 'researcher_unit', 'researcherDps', 1, 100], ['building', 'research', 'efficiency', 1, 11],
        ['unit', 'builder_unit', 'builderDps', 2, 100], ['unit', 'healer_unit', 'healerDps', 3, 100], ['unit', 'builder_unit', 'speed', 9, 14], ['unit', 'healer_unit', 'speed', 9, 14],
        ['unit', 'builder_unit', 'transferCooldown', 9, 21], ['unit', 'healer_unit', 'transferCooldown', 9, 21], ['building', 'healer_spawner', 'spawnCd', 7, 23], ['building', 'builder_spawner', 'spawnCd', 7, 23],
        ['unit', 'collector', 'gatherPerTrip', 10, 100], ['unit', 'collector', 'transferCooldown', 10, 21], ['unit', 'collector', 'speed', 10, 14], ['building', 'farm', 'multiplier', 10, 11], ['building', 'farm', 'maxLevel', 10, 20],
        ['building', 'healer_spawner', 'upKeep', 6, 32], ['building', 'builder_spawner', 'upKeep', 6, 32], ['building', 'house', 'upKeep', 6, 32]];
    const own = [...AI_FIGHTERS, 'mole', 'scout'];
    for (const k of own) L.push(['unit', k, 'atk', 4, 100], ['unit', k, 'energy', 8, 100], ['unit', k, 'atkCd', 4, 45], ['unit', k, 'speed', 4, 8], ['unit', k, 'upKeep', 6, 100], ['building', 'barrack_' + k, 'maxLevel', 5, 90], ['building', 'barrack_' + k, 'spawnCd', 5, 21], ['building', 'barrack_' + k, 'upKeep', 6, 32]);
    return L.filter(s => !thingBanned(s[0], s[1]) && getResearchStatEntry(s[0], s[1], s[2])).map(s => [...s.slice(0, 5), own.includes(s[1].replace('barrack_', '')) ? _simUnitTypeNames.indexOf(s[1].replace('barrack_', '')) : -1]);
}
function _aiArr(name, Type, n) {
    let a = _simParReg[name];
    if (!a || a.constructor !== Type || a.length < n || !simHeapHas(a)) { const old = a; a = simHeapArray(Type, Math.max(16, n)); a.fill(0); simParallelBind(name, a); if (old && simHeapHas(old)) simHeapFree(old); }
    return a;
}
// Its tables for the match: at the match's start, or the first post after a restore.
function _aiMake() {
    const teams = AI_TEAMS.filter(t => aiState.T[t]), nai = teams.length, A = _visibilityKernelAreas(), np = Math.max(1, players.length);
    const rs = Math.max(8, Math.ceil(Math.max(GRID_W, GRID_H) / 32)), rw = Math.ceil(GRID_W / rs), rh = Math.ceil(GRID_H / rs), stats = _aiStatList(), wk = 19 * rw * rh + 12 * A + 128;
    _aiArr('ai.tt', Uint8Array, GRID_W * GRID_H); _aiArr('ai.to', Uint8Array, GRID_W * GRID_H); _aiArr('ai.ct', Uint8Array, GRID_W * GRID_H);
    _aiArr('ai.reg', Int32Array, rw * rh * np * 4); _aiArr('ai.rst', Int32Array, rw * rh * np * 2);
    _aiArr('ai.ord', Int32Array, nai * (A + 1)); _aiArr('ai.ods', Int32Array, nai * A); _aiArr('ai.wk', Int32Array, nai * wk);
    _aiArr('ai.in', Int32Array, nai * AI_IN); _aiArr('ai.st', Int32Array, nai * AI_S); _aiArr('ai.out', Int32Array, nai * AI_OUT);
    const ty = _aiArr('ai.uty', Uint8Array, 32).fill(0), tv = _aiArr('ai.utv', Int32Array, 32).fill(0), kt = _aiArr('ai.kt', Int32Array, 64).fill(-1);
    _stationaryTypesSeed();
    const type = k => thingBanned('building', k) || !_stationaryTypeIds.has(k) ? -1 : _stationaryTypeIds.get(k) + 1;
    ['house', 'healer_spawner', 'builder_spawner', 'research', 'watch_tower', 'spawner', 'farm'].forEach((k, i) => { kt[i] = type(k); });
    ['0a', '0b', '1a', '1b', '2a', '2b', '3a', '3b'].forEach((k, i) => { kt[8 + i] = type('cloud_' + k); });
    ['healer_unit', 'builder_unit', 'researcher_unit', 'collector'].forEach((k, i) => { kt[17 + i] = _simUnitTypeNames.indexOf(k); });
    _simUnitTypeNames.forEach((k, i) => {
        if (i >= 32) return;
        const b = BASE_UNIT_STATS[k] || {}, fights = k !== 'king' && !k.endsWith('_unit') && !k.endsWith('collector');
        ty[i] = k === 'king' ? 3 : fights ? 2 : { builder_unit: 4, healer_unit: 5, collector: 6 }[k] || 1;
        // (What a fighter is worth beside the others: its health by its damage a second.)
        tv[i] = fights ? Math.max(1, Math.round(4 * Math.sqrt(Math.max(1, Number(b.energy) || 1) * Math.max(0.1, (Number(b.atk) || 0.1) / Math.max(0.05, Number(b.atkCd) || 1))))) : 1;
        kt[32 + i] = fights ? type('barrack_' + k) : -1;
    });
    const rc = _aiArr('ai.rc', Float32Array, stats.length * 16).fill(0), rw4 = _aiArr('ai.rw', Int32Array, stats.length * 4);
    stats.forEach((s, i) => {
        // (No level past the table's sixteen: what lies behind it is another stat's, or nobody's memory, on every peer other.)
        rw4.set([s[3], s[4], s[5], Math.min(16, MAX_RESEARCH_LEVEL)], i * 4);
        for (let l = 0; l < Math.min(16, MAX_RESEARCH_LEVEL); l++) rc[i * 16 + l] = getResearchCost(s[0], s[1], s[2], l);
    });
    const rl = _aiArr('ai.rl', Uint8Array, nai * stats.length);
    teams.forEach((t, i) => stats.forEach((s, j) => { rl[i * stats.length + j] = getPlayerResearchLevel(t, s[0], s[1], s[2]); }));
    _ai = { teams, nai, A, np, rs, rw, rh, stats, wk, posted: false, n: 0, at: 0, way: {}, set: Object.fromEntries(teams.map(t => [t, aiSetupOne(AI_SETUP[t])])), own: Object.fromEntries(teams.map(t => [t, _aiWayOf(t)])), WAY: AI_WAY, tame: 0, order: _aiOrder, on: [], seen: [] };
}

// ---- a tick (main.js) ----
// (Before anything of the world changes after a tick's end: the chain's first stage reads the structures in place.)
function aiTilesSettle() { if (_ai !== null && _ai.posted) simParallelBackgroundWaitStage(SIM_LANE_AI, 0); }
// (Before the acquisition's snapshot is written again.)
function aiSnapSettle() { if (_ai !== null && _ai.posted) simParallelBackgroundWait(SIM_LANE_AI); }
// (Before units moved in memory move in that snapshot too: only some of its columns do (nfs.rs k_acq_replay), and a
// count made after it, on a peer whose helpers were busy, was of other units: a desync.)
function aiCountSettle() { if (_ai !== null && _ai.posted) simParallelBackgroundWaitStage(SIM_LANE_AI, 1); }
// (A resync: what is under way is dropped, on every peer at the same tick.)
function aiTierReset() {
    if (_ai !== null && _ai.posted) simParallelBackgroundWait(SIM_LANE_AI);
    _ai = null;
}
// Kill King, a king has fallen: who has none is out of the match, as a player is. It gives no more orders, and nobody goes
// for what is left of it. (Its home is the mark: in the state, so the same on every peer and after a restore.)
function aiKings() {
    const with1 = new Set();
    for (const u of units) if (u.isKing && !u.dead) with1.add(u.owner);
    for (const t of Object.keys(aiState.homes)) if (!with1.has(Number(t))) delete aiState.homes[t];
}
function aiTick() {
    if (gameOver || _ai === null) return;
    if (_ai.posted && simStepCrosses(AI_TAKE, AI_EVERY)) _aiTake();
    if (_ai.at < _ai.n) _aiGive(simDk);
}
// The step's end, when nothing changes the world any more.
function aiPost() {
    if (gameOver || !simStepCrosses(AI_POST, AI_EVERY) || _acqStage !== 1 || _acqStepTick !== gameTime) return;
    if (_ai === null) _aiMake();
    const X = _ai;
    if (!X.nai) return;
    simParallelBackgroundWait(SIM_LANE_AI);
    const n = _acqN, jobs = Math.max(1, Math.ceil(n / AI_PER)), NT = GRID_W * GRID_H, cap = simReserveCap(n);
    _aiArr('ai.part', Int32Array, jobs * X.rw * X.rh * X.np * 4); _aiArr('ai.lcn', Int32Array, jobs * AI_LC);
    for (const k of ['ai.lid', 'ai.lrg', 'ai.ids', 'ai.tmp']) if (!_simParReg[k] || _simParReg[k].length < n) _aiArr(k, Int32Array, cap);
    if (!simHeapHas(_ST.code)) structTablesRehome();
    for (const k of ['code', 'own', 'uc', 'brain']) if (_simParReg['st.' + k] !== _ST[k]) simParallelBind('st.' + k, _ST[k]);
    if (_simParReg['cell.type'] !== cellType) simParallelBind('cell.type', cellType);
    const I = _simParReg['ai.in'], ST = _simParReg['ai.st'];
    X.people = activeTeamIds.reduce((n, t) => n + (!AI_TEAMS.includes(t) && !resignedTeams.has(t) && aiState.homes[t] !== undefined && playerStructureCount(t) > 0 ? 1 : 0), 0);
    X.teams.forEach((t, i) => {
        // (Turns: only in its own does it think, so it takes none for given that is not. Its clock stands meanwhile.)
        const b = i * AI_IN, p = players[t], on = X.on[i] = turnAllows(t, ''), live = on && p && !resignedTeams.has(t) && aiState.homes[t] !== undefined;
        I[b] = live ? t : -1;
        I[b + 1] = p.popCount; I[b + 2] = Math.min(playerPopCaps[t] || 0, 1e9); I[b + 3] = Math.min(1e9, Math.floor(p.researchPoints || 0)); I[b + 4] = p.energy >= 0 ? 1 : 0;
        I[b + 5] = aiState.homes[t]; I[b + 6] = X.seen[i] ? 0 : 1; I[b + 7] = playerStructureCount(t);
        I[b + 8] = boostsBanned() ? 0 : Math.max(-1e9, Math.min(1e9, Math.floor(p.energy / 1000)));
        for (let q = 0; q < 16; q++) I[b + 16 + q] = aiState.homes[q] !== undefined && q < X.np && !resignedTeams.has(q) ? aiState.homes[q] : -1;
        I.set(X.way[t] || X.own[t], b + 40);
        // (Nobody left but others like it: it comes after all.)
        if (I[b + 40 + 68] === 0 && X.people === 0) { I[b + 40 + 68] = 99; I[b + 40 + 70] = 2; }
        if (X.set[t].research === 'none') I[b + 3] = 0;
        I[b + 32] = X.set[t].goes === 'any' ? 0 : activeTeamIds.reduce((m, q) => q !== t && q < 31 && aiState.homes[q] !== undefined && !resignedTeams.has(q) && AI_TEAMS.includes(q) === (X.set[t].goes === 'ais') ? m | 1 << q : m, 0); I[b + 39] = X.tame;
        if (on) X.seen[i] = true;
        ST.set(aiState.T[t], i * AI_S);
    });
    const Z = modeState !== null && modeState.zone ? modeState.zone : null;
    const P = [n, AI_PER, X.np, GRID_W, GRID_H, X.rs, X.rw, X.rh, jobs, TILE, X.nai, X.A, AI_TILES_PER, CMD_IDLE, TYPE_FLOOR, 0, getConfiguredMaxPop(), X.stats.length, MODE !== null ? 1 : 0,
        Z ? Math.floor(Z.x) : 0, Z ? Math.floor(Z.y) : 0, Z ? Math.floor(Z.r) : -1, getPlayerStructureLimit(), X.wk, MAX_RESEARCH_LEVEL, BUILD_MODE === 'visible' ? 0 : 1];
    for (let k = 0; k < 4; k++) simParallelStageParams(SIM_LANE_AI, k).set(P);
    simParallelBackgroundChain(SIM_LANE_AI, [[SIM_KERNEL_AI_TILES, Math.ceil(NT / AI_TILES_PER)], [SIM_KERNEL_AI_CENSUS, jobs], [SIM_KERNEL_AI_REGION, X.rh], [SIM_KERNEL_AI_THINK, X.nai]]);
    X.posted = true; X.n = X.at = 0;
}
// One that adapts (its behaviour: adapt): now and then it looks at how it stands beside the others, by their people, and goes
// on as another: digs in while it is far behind, comes at once while it is ahead, else one thing after another, so that
// nobody gets used to it. Its behaviour of now is in its state (T[AI_STYLE], T[AI_SINCE] since when).
const AI_SINCE = 94, AI_MOOD_SECONDS = 60, AI_EVEN = ['optimal', 'raid', 'boom', 'waves', 'swarm'];
function _aiAdapt(t, T) {
    const sec = T[1], behind = T[17] >= 0 || T[22] !== 0;
    if (sec < 120 || sec - T[AI_SINCE] < (behind ? AI_MOOD_SECONDS / 2 : AI_MOOD_SECONDS)) return;
    let most = 0, least = Infinity;
    for (const o of activeTeamIds) if (o !== t && !resignedTeams.has(o) && playerStructureCount(o) > 0) { most = Math.max(most, players[o].popCount); least = Math.min(least, players[o].popCount); }
    const me = players[t].popCount, names = Object.keys(AI_STYLES), now = names[T[AI_STYLE] - 1];
    T[AI_SINCE] = sec;
    let to = most > me * 2 && behind ? 'defend' : me > least * 1.5 ? 'rush' : AI_EVEN[((T[0] >>> 8) + Math.floor(sec / AI_MOOD_SECONDS)) % AI_EVEN.length];
    // (A boom is for the first minutes: grown, there is nothing to wait for.)
    if (to === 'boom' && sec > 420) to = 'optimal';
    if (to === now) return;
    T[AI_STYLE] = names.indexOf(to) + 1;
    _ai.own[t] = _aiWayOf(t);
}
// Its answers taken: each AI's new state, and all their orders, one AI's after the other's in turn.
function _aiTake() {
    const X = _ai;
    simParallelBackgroundWait(SIM_LANE_AI);
    X.posted = false;
    const O = X.O = _simParReg['ai.out'];
    let most = 0;
    X.teams.forEach((t, i) => { if (!X.on[i]) return; const T = aiState.T[t], b = i * AI_OUT; for (let k = 0; k < AI_S; k++) T[k] = O[b + k]; most = Math.max(most, O[b + AI_S]); if (X.set[t].style === 'adapt') _aiAdapt(t, T); });
    X.n = most; X.at = 0;
}
// (All given before the next post: AI_TAKE - AI_POST ticks later (the phases count back, simStepCrosses), and in both of
// those ticks. Shared out over more, the last of them were dropped: where the army goes, in every seventh second.)
function _aiGive(dk) {
    const X = _ai, k = Math.ceil(X.n / (AI_TAKE - AI_POST + 1)) * dk, end = Math.min(X.n, X.at + k);
    for (; X.at < end; X.at++) X.teams.forEach((t, i) => {
        const b = i * AI_OUT, o = b + AI_S + 1 + X.at * 5;
        if (X.on[i] && X.at < X.O[b + AI_S] && !resignedTeams.has(t) && aiState.homes[t] !== undefined) X.order(t, i, X.O[o], X.O[o + 1], X.O[o + 2], X.O[o + 3], X.O[o + 4], b);
    });
}
const _aiOpts = { autoUpgradeEnabled: true, buildEnabled: true, stacks: 1 };
function _aiOrder(t, i, op, a, at, n, v, b) {
    const O = _ai.O;
    if (op === 1) {
        // Buildings of type a on n tiles from O[at]. One that cannot stand there: not asked for again for a while.
        const key = _stationaryTypes[a];
        for (let k = 0; k < n; k++) {
            const tile = O[b + at + k], gx = tile % GRID_W, gy = (tile - gx) / GRID_W;
            if (canBuildAt(gx, gy, t, key) && turnPlace(gx, gy, key, t, _aiOpts) !== false) { if (typeof simPresentTileDirty === 'function') simPresentTileDirty(gx, gy); continue; }
            // (Too dear for this turn: asked for again.)
            if (turnPlacePriceOver(t, key, gx, gy)) continue;
            const T = aiState.T[t];
            T[9 + (T[8] & 7)] = tile + 1; T[8] = (T[8] + 1) & 7;
        }
        workerWorkChanged(t);
    } else if (op === 2) {
        // The queues of n of its spawners (a 1) or barracks to v units.
        const T = _towerTargetTiles(n), C = _spawnCountsBuf(n);
        T.set(O.subarray(b + at, b + at + n)); C.fill(v, 0, n);
        _aiQueues(T, C, n);
        turnQueues(T, C, n, t, a === 1, true);
        const m = spawnCountsKernel(T, C, n, t, a === 1, true), out = _spp.cout;
        for (let k = 0; k < m; k++) { const q = out[k], gx = q % GRID_W, gy = (q - gx) / GRID_W; workSiteDirty(gx, gy); if (typeof simPresentTileDirty === 'function') simPresentTileDirty(gx, gy); }
        if (m > 0) workerWorkChanged(t);
    } else if (op === 3) {
        const s = _ai.stats[a], l = getPlayerResearchLevel(t, s[0], s[1], s[2]);
        if (hasOwnedActiveResearchLab(t)) researchBuy(t, [[s[0], s[1], s[2]]], l + 1);
        _simParReg['ai.rl'][i * _ai.stats.length + a] = getPlayerResearchLevel(t, s[0], s[1], s[2]);
    } else if (op === 7) {
        _processRawAction({ action: 'killUnit', unitIds: Array.from(_simParReg['ai.ids'].subarray(at, at + n)) }, t);
    } else if (op === 6) {
        if (!boostsBanned()) setPlayerThingBoost(t, 'unit', _simUnitTypeNames[a], 'energy', at);
    } else if (op === 4 || op === 5) {
        // n units (their ids, sorted, from ai.ids[at]) to tile a.
        const Q = orderQueueReserve(), m = Math.min(n, Q.ids.length), gx = a % GRID_W, gy = (a - gx) / GRID_W;
        Q.ids.set(_simParReg['ai.ids'].subarray(at, at + m));
        _orderAdmit(null, m, t, op === 4 ? CMD_ATTACK_MOVING : CMD_MOVING, op === 4 ? 'attackMove' : 'move', gx * TILE + TILE / 2, gy * TILE + TILE / 2, currentTick + ORDER_DRAIN_STEPS - 1);
    }
}
// What the simulation knows of it (main.js, unit.js, match_modes.js, utils_snapshot.js: `simAi`, null in a match without).
return {
    get state() { return aiState; },
    // (Tests: a team's own way to play.)
    get now() { return _ai; },
    // (A restored match's: made ready at its next post, as on every peer after a resync.)
    restore(s) { aiTierReset(); aiState = JSON.parse(JSON.stringify(s)); },
    build: aiBuild, tick: aiTick, post: aiPost, tilesSettle: aiTilesSettle, snapSettle: aiSnapSettle, countSettle: aiCountSettle, kings: aiKings, reset: aiTierReset
};
};
