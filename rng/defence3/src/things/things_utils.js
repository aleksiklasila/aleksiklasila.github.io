"use strict";

// ============================================================
// ADJACENCY & LASER CONNECTIONS
// ============================================================
// Laser links and beams: made every tick from the world by the kernels
// (tower.js laserBeamsTick, laser.rs). These hooks of the JavaScript that
// changed them are no-ops now.
function recalculateLaserConnections() { if (typeof laserMapDirty === 'function') laserMapDirty(); }
function markLaserConnectionsDirty() {}
function ensureLaserConnections() {}
function laserListToggle(t) { if (typeof laserLinesTouch === 'function') laserLinesTouch(t, true); }
function _laserTowerList() { const out = []; for (const t of towers) if (t.type === 'laser') out.push(t); return out; }

function _isOperationalAdjacencyEntity(obj) {
    if (!obj) return false;
    if (obj.underConstruction) return false;
    let lvl = (obj.effectiveLevel !== undefined ? obj.effectiveLevel : obj.level);
    if (lvl !== undefined && lvl <= 0) return false;
    return true;
}

function _getCanonicalAreaCellsById(areaId) {
    return gridCellsByArea[Math.floor(Number(areaId))] || [];
}

// Adjacency now (outside a match's ticks: placements before the start,
// tools, a test with the lane off): the lane's post and commit at once, the
// flood on this thread.
function _runAdjacencyRecalculation() {
    if (!_adjacencyNeedsRecalc) return;
    if (typeof simParallelRun !== 'function' || typeof _simWasmX === 'undefined' || !_simWasmX) return;
    // (A post takes every dirty tile.)
    _adjacencyLanePost(true);
    _adjacencyLaneCommit();
}
// (The commit at base tick % 8 === ADJACENCY_BATCH_PHASE, the post half a
// period later: each half on a tier tick of its own, every 4 ticks one of
// them (data_static.js "The tier steps' ticks").)
const ADJACENCY_BATCH_TICKS = 8, ADJACENCY_BATCH_PHASE = 2;

// ---- Adjacency on a helper lane (BRAIN_OFF_MAIN_THREAD_PLAN.md) ----
// The main thread keeps a signature grid current (O(1) per dirty tile at
// the post), posts the flood (SIM_KERNEL_ADJ_FLOOD) every
// ADJACENCY_BATCH_TICKS ticks at phase ADJACENCY_BATCH_PHASE + 4 and takes
// the last post's result at phase ADJACENCY_BATCH_PHASE (four ticks later):
// all its groups' members applied to their rows by one parallel
// kernel (SIM_KERNEL_ADJ_APPLY, ord.rs k_adj_apply: levels, upgrades,
// stacking, energy, the stat entries and descriptors), the JavaScript only
// its events (work sites, traps, vision registrations, lasers); areas'
// active flags at once. Every peer posts and
// commits on the same ticks; a resync drops it all and marks every tile
// (adjacencyLaneReset).
let ADJACENCY_LANE = true;
const ADJ_LANE = typeof SIM_LANE_ADJ === 'number' ? SIM_LANE_ADJ : 8;
// (Members a job of the apply kernel.)
const ADJ_APPLY_PER_JOB = 8192;
const _adjL = { posted: false, passive: false, paths: false, outs: 0, coff: null, ctile: null, cfor: null, mul: null, tabs: null };
function _adjArr(name, Type, n) {
    let a = _simParReg[name];
    if (!a || a.constructor !== Type || a.length < n || !simHeapHas(a)) { const old = a; a = simHeapArray(Type, Math.max(64, n)); simParallelBind(name, a); simHeapFree(old); }
    return a;
}
// The apply's arrays for the match (main.js simMatchReserve): a member per
// structure row at most (B.structs).
function adjacencyReserve(B) {
    const no = Math.max(1, B.structs | 0);
    _adjArr('adj.ctab', Int32Array, 9 * _ADJ_CTAB_COLS.length); _adjArr('adj.ev', Int32Array, 4 * no); _adjArr('adj.evn', Int32Array, 16 * Math.ceil(no / ADJ_APPLY_PER_JOB));
    for (const key in PRECOMPUTED_STATS_MAP?.building) statKeyId(key);
    _adjPlayerStatsRoom((B.players + 1) * _statKeyIds.size);
}
function adjacencyLaneReset() {
    if (typeof simParallelBackgroundWait === 'function') simParallelBackgroundWait(ADJ_LANE);
    _adjL.posted = false; _adjL.cfor = null;
    _adjacencyDirtyAll = true; _adjacencyNeedsRecalc = true;
}
// Static building stat tables (data_dynamic.js PRECOMPUTED_STATS_MAP: per
// building key, level and research level; made once a stat map, never in
// play): stt.mxe the maximum energy (floored, at least 1; NaN none), stt.vis
// / stt.atk the vision and attack range in area steps (-1 none), at
// [(key * L1 + level) * R1 + research level]. Keys in _statKeyIds order.
const _statKeyIds = new Map();
const _adjResearchStats = ['maxLevel', 'maxEnergy', 'visionRange', 'attackRange', 'damage'];
const _adjResearchKeys = [];
function statKeyId(key) {
    let k = _statKeyIds.get(key);
    if (k === undefined) {
        k = _statKeyIds.size;
        _statKeyIds.set(key, k);
        _adjResearchKeys[k] = { key, ids: _adjResearchStats.map(stat => makeResearchLevelId('building', key, stat)) };
    }
    return k;
}
const _stt = { map: null, nk: 0, L1: 0, R1: 0 };
function statTablesStatic() {
    const M = PRECOMPUTED_STATS_MAP && PRECOMPUTED_STATS_MAP.building;
    const L1 = MAX_THING_LEVEL + 1, R1 = MAX_RESEARCH_LEVEL + 1;
    if (_stt.map === M && _stt.nk === _statKeyIds.size && _stt.L1 === L1 && _stt.R1 === R1 && simHeapHas(_stt.mxe)) return _stt;
    for (const key in M) statKeyId(key);
    const nk = _statKeyIds.size;
    const n = Math.max(1, nk * L1 * R1);
    const mxe = _adjArr('stt.mxe', Float64Array, n), vis = _adjArr('stt.vis', Int32Array, n), atk = _adjArr('stt.atk', Int32Array, n), dmg = _adjArr('stt.dmg', Float32Array, n);
    mxe.fill(NaN); vis.fill(-1); atk.fill(-1); dmg.fill(NaN);
    for (const [key, kb] of _statKeyIds) {
        const levels = (M && M[key]) || [];
        for (let lv = 1; lv < L1; lv++) {
            const e = levels[lv] || {};
            for (let r = 0; r < R1; r++) {
                const i = (kb * L1 + lv) * R1 + r;
                // (As _getBuildingPlayerPrecomputedEntryObject makes them.)
                const me = Number(e.maxEnergy ? e.maxEnergy[r] : NaN);
                mxe[i] = Number.isFinite(me) ? Math.fround(Math.max(1, Math.floor(me))) : NaN;
                vis[i] = e.visionRange ? areaSteps(e.visionRange[r]) : -1;
                atk[i] = e.attackRange ? areaSteps(e.attackRange[r]) : -1;
                dmg[i] = e.damage ? Math.fround(Number(e.damage[r])) : NaN;
            }
        }
    }
    Object.assign(_stt, { map: M, nk, L1, R1, mxe, vis, atk, dmg });
    return _stt;
}
// Per owner row (0 none, 1 + the player) and building key: research levels
// of maxEnergy, visionRange, attackRange, damage (adj.rlv, four a pair), boost
// levels of the boosted stats (adj.bl: data_dynamic.js _statBoostLevels as
// levels, boostStepLevels), the researched maximum level (adj.rml:
// getThingResearchedMaxLevel). Refill the reserved columns when their
// inputs change.
const _adjPlayerColumns = { version: -1, np: 0, nk: 0, started: false, rml: null, rlv: null, bl: null, blx: null };
function _adjPlayerStatsRoom(n) {
    const P = _adjPlayerColumns;
    P.rml = _adjArr('adj.rml', Int32Array, n);
    P.rlv = _adjArr('adj.rlv', Int32Array, 4 * n);
    P.bl = _adjArr('adj.bl', Int32Array, n);
    P.blx = _adjArr('adj.blx', Int32Array, 4 * n);
    P.version = -1;
}
function _adjPlayerStats(S) {
    const np = players.length + 1, nk = S.nk;
    const started = typeof gameStarted !== 'undefined' && !!gameStarted;
    const P = _adjPlayerColumns;
    const n = Math.max(1, np * nk);
    if (!P.rml || P.rml.length < n || P.rlv.length < 4 * n || P.bl.length < n || !P.blx || P.blx.length < 4 * n || !simHeapHas(P.rml)) _adjPlayerStatsRoom(n);
    if (P.version === _precomputedBuildingStatsVersion && P.np === np && P.nk === nk && P.started === started) return P;
    const MAXR = Math.max(1, MAX_RESEARCH_LEVEL), MAXL = Math.max(1, MAX_THING_LEVEL);
    P.rml.fill(1, 0, nk); P.rlv.fill(0, 0, 4 * nk); P.bl.fill(0, 0, nk); P.blx.fill(0, 0, 4 * nk);
    for (let o = 0; o < np - 1; o++) {
        const levels = started ? ensurePlayerResearchLevels(o) : null;
        for (let kb = 0; kb < nk; kb++) {
            const { key, ids } = _adjResearchKeys[kb];
            const i = (o + 1) * nk + kb;
            const level = levels ? clampResearchLevel(levels[ids[0]] || 0) : getPlayerResearchLevel(o, 'building', key, 'maxLevel');
            const researched = Math.max(0, Math.floor(level || 0));
            P.rml[i] = Math.max(1, Math.min(MAXL, 1 + Math.round(researched * (MAXL - 1) / MAXR)));
            for (let j = 1; j < _adjResearchStats.length; j++) {
                P.rlv[4 * i + j - 1] = levels ? clampResearchLevel(levels[ids[j]] || 0)
                    : getPlayerResearchLevel(o, 'building', key, _adjResearchStats[j]);
            }
            P.bl[i] = boostStepLevels(_statBoostLevels(o, 'building', key, 'visionRange'));
            for (let j = 1; j < _adjResearchStats.length; j++) P.blx[4 * i + j - 1] = boostStepLevels(_statBoostLevels(o, 'building', key, _adjResearchStats[j]));
        }
    }
    P.version = _precomputedBuildingStatsVersion; P.np = np; P.nk = nk; P.started = started;
    return P;
}
// Per stationary type its building key's id (adj.tykey; -1 none).
function _adjTypeKeys() {
    const n = _stationaryTypes.length, L = _adjL;
    if (L.tyk && L.tykN === n && simHeapHas(L.tyk)) return n;
    const K = L.tyk = _adjArr('adj.tykey', Int32Array, Math.max(1, n));
    for (let ty = 0; ty < n; ty++) {
        const raw = _stationaryTypes[ty];
        let key = _sBuildingStatKeys.get(raw);
        if (key === undefined) { key = normalizeBuildingResearchKey(raw); _sBuildingStatKeys.set(raw, key); }
        const k = _normalizePlayerPrecomputedBuildingKey(key);
        K[ty] = _statKeyIds.has(k) ? _statKeyIds.get(k) : -1;
    }
    L.tykN = n;
    return n;
}
// The columns of the apply kernel's classes (ord.rs ADJ_COLS a class), as
// pointer words in adj.ctab (a class without a table: zeros, never met).
const _ADJ_CTAB_COLS = ['gx', 'gy', 'stacks', 'manualStacks', 'effectiveStacks', 'level', 'effectiveLevel', 'potentialEffectiveLevel', 'isStacking', 'stackingWorkDone',
    'autoUpgradeEnabled', 'isUpgrading', 'effectiveGroupSize', 'effectiveAreaMult', 'autoStackEnabled', '_ow', '_en', '_vsGen', '_vsR', '$tok', 'upgrademaxEnergy',
    '_mxOv', '_ovMx', '_ovVs', '$mxn', 'watched', 'watchedByTeam'].map(k => k === '$tok' ? 'mTok' : k === '$mxn' ? 'mxOvN' : 'c_' + k);
function _adjApplyClasses(CT) {
    const classes = STRUCT_STATUS_CLASSES(), W = _ADJ_CTAB_COLS.length;
    for (let c = 0; c < 9; c++) {
        const C = classes[c], T = C ? _sTables.get(C) : null;
        if (!T || !T.n) { CT.fill(0, c * W, c * W + W); continue; }
        // (Kept while its columns are the arrays they were, data_state.js _sColPtrs: the heap checks on a change only.)
        let E = _sColPtrsKept(T, _ADJ_CTAB_COLS);
        if (!E) {
            if (!_sColsInHeap(T) || !simHeapHas(T.mTok)) _sTableGrow(T, T.cap);
            if (!simHeapHas(T.mxOvN)) { const a = _sColAlloc(Int32Array, 4); a.set(T.mxOvN); T.mxOvN = a; T._colVer++; }
            E = _sColPtrs(T, _ADJ_CTAB_COLS);
        }
        CT.set(E, c * W);
    }
}
// The flood's no members applied (k_adj_apply on the helpers), then its events
// in member order.
function _adjApplyRun(no, passive) {
    const S = statTablesStatic(), X = _adjPlayerStats(S), NT = _adjTypeKeys(), R = _simParReg;
    const CT = _adjArr('adj.ctab', Int32Array, 9 * _ADJ_CTAB_COLS.length), jobs = Math.ceil(no / ADJ_APPLY_PER_JOB);
    const ev = _adjArr('adj.ev', Int32Array, 4 * no), evn = _adjArr('adj.evn', Int32Array, 16 * jobs);
    for (const k of ['code', 'own', 'stab', 'rrow', 'uc', 'brain', 'val']) simParallelBind('st.' + k, _ST[k]);
    _adjApplyClasses(CT);
    const laser = _stationaryTypeIds.get('laser'), vis = typeof _visCover !== 'undefined' && _visCover.syncedTick >= 0 && _visCover.adm === areaNeighborIds;
    const P = _simParams;
    P[0] = no; P[1] = ADJ_APPLY_PER_JOB; P[2] = passive ? 1 : 0; P[3] = GRID_W; P[4] = MAX_THING_LEVEL; P[5] = S.nk; P[6] = X.np; P[7] = 0;
    P[8] = vis ? 1 : 0; P[9] = vis ? _visCover.gen : 0; P[10] = laser === undefined ? -1 : laser; P[11] = S.L1; P[12] = ST_OWNER_NONE; P[13] = NT; P[14] = S.R1;
    simParallelRun(SIM_KERNEL_ADJ_APPLY, jobs);
    const OT = R['adj.otile'], classes = STRUCT_STATUS_CLASSES();
    for (let j = 0; j < jobs; j++) for (let q = 0, n = evn[j * 16], b = j * ADJ_APPLY_PER_JOB; q < n; q++) {
        const e = 4 * (b + q), T = _sTables.get(classes[ev[e]]), obj = T ? structRowObj(T, ev[e + 1]) : null, flags = ev[e + 2], i = ev[e + 3];
        if (!obj) continue;
        if (flags & (2 | 64)) {
            const t = OT[i], gx = t % GRID_W, gy = (t - gx) / GRID_W;
            if (flags & 2) { workSiteDirty(gx, gy); simTrapDirty(gx, gy); }
            // (Its label and levels to the page at the next tick.)
            if ((flags & 64) && typeof simPresentTileDirty === 'function') simPresentTileDirty(gx, gy);
        }
        if (flags & 16) visCoverOnBuildingChanged(obj);
        if ((flags & 32) && obj.laserCheck) obj.laserCheck();
    }
}
// The last post's commit on the batch tick, the next post half a period
// later (a step of more base ticks covering both: the commit first).
function adjacencyLaneStep() {
    const T = ADJACENCY_BATCH_TICKS;
    if (simStepCrosses(-ADJACENCY_BATCH_PHASE, T)) _adjacencyLaneCommit();
    if (simStepCrosses(-(ADJACENCY_BATCH_PHASE + T / 2), T)) { if (_adjL.posted) _adjacencyLaneCommit(); _adjacencyLanePost(false); }
}
// The last post's result (the flood's members applied, the areas' flags).
function _adjacencyLaneCommit() {
    const L = _adjL;
    if (L.posted) {
        if (!L.sync) simParallelBackgroundWait(ADJ_LANE);
        L.posted = false;
        const R = _simParReg, CNT = R['adj.ocnt'], no = CNT[0], na = CNT[2];
        const OT = R['adj.otile'], OG = R['adj.ogrp'], GS = R['adj.gsize'], GM = R['adj.gmul'], OA = R['adj.oarea'], OACT = R['adj.oact'];
        if (no > 0) _adjApplyRun(no, L.passive);
        let changed = false;
        for (let i = 0; i < na; i++) {
            const a = getAreaById(OA[i]);
            if (!a) continue;
            const next = OACT[i] === 1;
            if (!L.passive && !next && a.multiplierLevel > 0) { a.multiplierLevel = 0; if (L.mul && OA[i] < L.mul.length) L.mul[OA[i]] = 0; changed = true; markAreaDirtyId(a.id); }
            else if (!!a.active !== next) { changed = true; markAreaDirtyId(a.id); }
            a.active = next;
        }
        if (changed) dirtyAreas = true;
        if (L.paths) _bumpPathTopologyVersion();
    }
}
// The area tables of the layout (made again when the areas are): its arrays (also at the match's start, main.js
// simMatchPrewarm: they were the first post's, ~17 ms in a 1M match's fifth tick).
function _adjLayoutTables() {
    const L = _adjL, N = GRID_W * GRID_H;
    const A = Array.isArray(areas) ? areas.length : 0;
    if (L.cfor !== gridCellsByArea || !L.coff || L.coff.length < A + 1) {
        L.coff = _adjArr('adj.coff', Int32Array, A + 1); L.ctile = _adjArr('adj.ctile', Int32Array, N);
        L.cfor = gridCellsByArea; L.layoutVer = (L.layoutVer | 0) + 1;
        L.mul = _adjArr('adj.mul', Int32Array, A);
        for (let a = 0; a < A; a++) L.mul[a] = (areas[a] && areas[a].multiplierLevel) | 0;
    }
}
// The next post: the dirty tiles' signatures, the flood on the lane (sync:
// run now on this thread).
function _adjacencyLanePost(sync) {
    const L = _adjL;
    if (!_adjacencyNeedsRecalc) return;
    const N = GRID_W * GRID_H, all = _adjacencyDirtyAll, blocks = (N + 255) >> 8;
    // The area tables (when the layout changed: rare): each area's tiles
    // made by the kernel from the area grid (adj.ag) when the layout's
    // version is new. (The page's pass over its areas' cell lists, cold
    // code at a layout's first post, was 0.3-1.4 s on a 1000x1000 map.)
    const A = Array.isArray(areas) ? areas.length : 0;
    _adjLayoutTables();
    // (Its lane's last job finished before its arrays and params are written: committed already, so done.)
    simParallelBackgroundWait(ADJ_LANE);
    // The signature grid, the seeds (every structure, or the dirty tiles: all
    // of them, their flags cleared) and the cloud portals by the post kernel
    // (ord.rs k_adj_post) on the helpers.
    _adjacencyDirtyTiles.room(N);
    simParallelBind('adj.dflag', _adjacencyDirtyTiles.flag); simParallelBind('adj.dblk', _adjacencyDirtyTiles.blk);
    // (A match without structures yet: no structure made the table.)
    structTableEnsure();
    for (const k of ['code', 'own', 'uc', 'brain', 'stab', 'rrow', 'val']) simParallelBind('st.' + k, _ST[k]);
    // (Seeds as offsets in their 256-tile block; portals a list sized by the
    // towers' table, the second half the flood's sort scratch.)
    const Tw = typeof Tower !== 'undefined' ? _sTables.get(Tower) : null, ccap = Math.max(64, Tw ? Tw.cap : 64);
    _adjArr('adj.sig', Int32Array, N); _adjArr('adj.seed8', Uint8Array, blocks * 256); _adjArr('adj.scnt', Int32Array, blocks);
    _adjArr('adj.cls4', Int32Array, 8 * ccap); _adjArr('adj.cloud', Int32Array, 3 * ccap);
    const CC = _adjArr('adj.ccnt', Int32Array, 4); CC[0] = 0;
    _adjApplyClasses(_adjArr('adj.ctab', Int32Array, 9 * _ADJ_CTAB_COLS.length));
    const TF = _adjTypeFlags(), jobs = Math.ceil(blocks / ADJ_POST_BLOCKS_PER_JOB), PF = _adjArr('adj.pflag', Int32Array, 16 * jobs);
    const P = _simParams;
    P[0] = blocks; P[1] = ADJ_POST_BLOCKS_PER_JOB; P[2] = N; P[3] = all ? 1 : 0; P[4] = ST_OWNER_NONE; P[5] = TF.n; P[6] = ccap;
    simParallelRun(SIM_KERNEL_ADJ_POST, jobs);
    if (CC[0] > ccap) CC[0] = ccap;
    // (The flood's seeds, dense: room for as many as the blocks hold.)
    { const SC = _simParReg['adj.scnt']; let ns = 0; for (let b = 0; b < blocks; b++) ns += SC[b]; _adjArr('adj.seed', Int32Array, Math.max(1, ns)); }
    if (!all) _adjacencyDirtyTiles.takenAll(); else _adjacencyDirtyTiles.clear();
    let paths = all;
    for (let q = 0; q < jobs && !paths; q++) if (PF[q * 16]) paths = true;
    // (A new area grid: the kernel's cells by area made again.)
    const AG = _spatialAreaGridFlat();
    if (L.agFor !== AG) { L.agFor = AG; L.layoutVer = (L.layoutVer | 0) + 1; }
    simParallelBind('adj.ag', AG);
    // (Outputs: up to every tile once.)
    _adjArr('adj.otile', Int32Array, N); _adjArr('adj.ogrp', Int32Array, N); _adjArr('adj.gsize', Int32Array, N); _adjArr('adj.gmul', Float64Array, N);
    _adjArr('adj.oarea', Int32Array, Math.max(1, A)); _adjArr('adj.oact', Uint8Array, Math.max(1, A)); _adjArr('adj.ocnt', Int32Array, 4);
    _adjArr('adj.wk', Int32Array, 8 + 4 * N + 4 * Math.max(1, A));
    const B = _simBgParamsByLane[ADJ_LANE];
    B.fill(0); B[0] = GRID_W; B[1] = GRID_H; B[4] = A; B[5] = L.layoutVer; B[6] = blocks;
    if (sync) { for (let q = 0; q < 8; q++) P[q] = B[q]; simParallelRun(SIM_KERNEL_ADJ_FLOOD, 1); }
    else simParallelBackground(SIM_KERNEL_ADJ_FLOOD, 1, ADJ_LANE);
    L.posted = true; L.sync = !!sync; L.passive = !!_adjacencyPassiveRefreshMode; L.paths = paths;
    _adjacencyNeedsRecalc = _adjacencyDirtyTiles.size > 0;
    _adjacencyDirtyAll = false; _adjacencyPassiveRefreshMode = false;
    _adjacencyLastRecalcTick = gameTime;
}
// Blocks of 256 tiles a job of the post kernel.
const ADJ_POST_BLOCKS_PER_JOB = 64;
// Per stationary type (data_state.js _stationaryTypes): bit 0 a cloud portal,
// bit 1 its structures change paths (clouds, spawners), its pair id + 1 in
// bits 8.. (adj.tyf; made again as types appear).
function _adjTypeFlags() {
    const n = _stationaryTypes.length, L = _adjL;
    if (L.tyf && L.tyfN === n && simHeapHas(L.tyf)) return { n };
    const F = L.tyf = _adjArr('adj.tyf', Int32Array, Math.max(1, n));
    for (let ty = 0; ty < n; ty++) {
        const b = BASE_CARD_TYPES[_stationaryTypes[ty]], cloud = !!(b && b.isCloud);
        const pair = cloud && b.pairId !== undefined && b.pairId !== null ? (Number(b.pairId) | 0) : -1;
        F[ty] = (cloud ? 3 : 0) | ((pair + 1) << 8);
    }
    L.tyfN = n;
    return { n };
}

function recalculateAdjacency(forceFull = false, options = null) {
    if (forceFull && typeof forceFull === 'object') {
        options = forceFull;
        forceFull = !!options.forceFull;
    }
    if (forceFull) _adjacencyDirtyAll = true;
    _adjacencyPassiveRefreshMode = !!(options && options.passiveRefresh);
    _adjacencyNeedsRecalc = true;
    // (The lane: marked; it takes it at its next batch.)
    if (ADJACENCY_LANE && typeof gameStarted !== 'undefined' && gameStarted) return;
    // (During a tick: once, at its end (gameTick); outside one, now.)
    if (_adjacencyLastRecalcTick === gameTime || (typeof _inGameTick !== 'undefined' && _inGameTick)) return;
    _runAdjacencyRecalculation();
}

// Effective stats follow the units around them a few seconds behind: each
// unit's turn comes this many times less often than the configured ticks.
const UNIT_EFFECTIVE_STATS_SLOWDOWN = 5;
function getUnitEffectiveStatsRecalcTicks() {
    return Math.max(1, Math.min(1200, Math.floor(Number(UNIT_EFFECTIVE_STATS_RECALC_TICKS) || 1) * UNIT_EFFECTIVE_STATS_SLOWDOWN));
}

function getUnitCollisionRecalcTicks() {
    return Math.max(1, Math.min(240, Math.floor(Number(UNIT_COLLISION_RECALC_TICKS) || 1)));
}

// (A new unit has its stats from creation: applyUnitLevelScaling gives it
// its level's tables, a stat row of its owner, type and level, and notes it
// current (esVer). Nothing refreshes a unit afterwards: its row is rewritten
// in place when research changes the tables, and its effective level, which
// follows the units around it a few seconds behind, is the share of
// recalculateUnitEffectiveLevel's, from the columns, in the kernels.)
// A restore or a new world: the base entries (tables of the stat maps) may
// be other objects.
function resetNewUnitsForStats() {
    if (typeof _effBaseClear === 'function') _effBaseClear();
}

// A unit's effective-stats range in area steps: its base vision range in areas, in whole steps (0a: its own area, 1a: its own and
// the areas next to it, and so on; a range of 0.6 is 0a, 1.35 is 1a).
const EFF_AREA_STEPS_MAX = 6;
function _effAreaStepsOf(b) {
    const v = b ? Number(b.visionRangeArea) : NaN;
    return Math.min(EFF_AREA_STEPS_MAX, areaSteps(v));
}

// The effective levels' counts: the units each lane (owner * unit types + type) has in each area, a snapshot taken by the kernels
// at the start of each period (the same tick on every peer; at a restore every peer takes a new one on the same tick) and read by
// the evaluations of the period. A unit's stacks go with the units of its type in the areas within its range, so they follow
// the crowd a few ticks behind.
const _effAreaHist = { arr: null, list: null, slots: 0, tick: -1, areas: 0, lanes: 0 };
function effAreaHistReset() { _effAreaHist.tick = -1; }
function _effAreaHistEnsure(tick, step) {
    const H = _effAreaHist, S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    const A = Array.isArray(areaNeighborIds) ? areaNeighborIds.length : 0, L = Math.max(1, spatialUnitsComplexPlayerCount * spatialUnitsComplexUnitTypeCount);
    if (H.arr && H.areas === A && H.lanes === L && H.tick >= 0 && tick - H.tick < step && tick >= H.tick) return H;
    if (!S || !(A > 0) || typeof SIM_KERNEL_EFF_AREA_HIST !== 'number') { H.tick = -1; return null; }
    const n = A * L, slots = S.owners.length;
    // (The keys of the last count's slots (eff.histList, a key + 1 a slot, H.slots of them): zeroed alone; the whole table
    // only when it is new or of another layout.)
    let full = !H.arr || H.arr.length !== n || H.areas !== A || H.lanes !== L || !H.list || !simHeapHas(H.list);
    if (!H.arr || H.arr.length !== n) {
        if (H.arr) simHeapFree(H.arr);
        H.arr = simHeapArray(Int32Array, n); simParallelBind('eff.areaHist', H.arr);
    }
    const P = _simParams;
    P[1] = 65536; P[2] = L; P[3] = A; P[4] = spatialUnitsComplexUnitTypeCount; P[5] = spatialUnitsComplexPlayerCount;
    // (The last count's keys zeroed by its own list (mode 2); the whole table (~77 MB at 120k areas x 8 teams x 20 types,
    // ~28 ms a step) only when it is new or of another layout. A list too short for the slots now (the units' capacity
    // grew in play): zeroed by the old list first, then a longer one.)
    if (!full && (H.slots | 0) > 0) { P[0] = H.slots | 0; P[6] = 2; simParallelRun(SIM_KERNEL_EFF_AREA_HIST, Math.ceil(P[0] / 65536)); }
    if (!H.list || H.list.length < S.cap || !simHeapHas(H.list)) {
        if (H.list) simHeapFree(H.list);
        H.list = simHeapArray(Int32Array, Math.max(1, S.cap)); simParallelBind('eff.histList', H.list);
    }
    H.areas = A; H.lanes = L; H.tick = tick;
    if (full) { P[0] = n; P[6] = 0; P[1] = 65536; simParallelRun(SIM_KERNEL_EFF_AREA_HIST, Math.ceil(n / 65536)); }
    H.slots = slots;
    P[0] = slots; P[1] = 16384; P[6] = 1;
    simParallelRun(SIM_KERNEL_EFF_AREA_HIST, Math.ceil(slots / 16384));
    return H;
}

let _effectiveStatsStamp = 0;

// A unit's base tables were (re)applied (applyUnitLevelScaling): the
// effective-stats kernel can take it from the columns (esOk) while its
// range does not depend on its effective tables (_effAreaStepsOf: its base ones).
function effStatsUnitBaseChanged(u) {
    const c = u && u._us;
    if (!c) return;
    const s = u._si, b = u.basePreComputed, typeIdx = spatialUnitTypeToIndex[u.unitType];
    const ok = !!(b && Number.isFinite(b.visionRange) && b.visionRange && Number.isFinite(b.maxEnergy)
        && Number.isFinite(typeIdx) && typeIdx >= 0 && Number.isFinite(u.baseLevel));
    c.esOk[s] = ok ? 1 : 0;
    if (!ok) return;
    c.esRad[s] = _effAreaStepsOf(b);
    c.esType[s] = typeIdx;
}
// (A restore or a resync flush does not invalidate them: a unit's kernel
// fields (esOk, esRad, esType) are sent with it (sim_unit_state.js
// SIM_UNIT_KCOL_FIELDS). Invalidated, on the restoring peer and at every
// peer's flush, every unit took the JavaScript full path at its next turn:
// a whole period of ~10x the effective levels' time, 2 -> 50 ms a tick at
// 330k units, decaying over 100+ ticks; and made again from the decoded
// tables, units behind their tables took another range than they had.)
// At a resync, on every peer: each unit's effective level counts as applied
// (a restored peer has no record of what was; the others applied theirs at
// its refresh), so no peer applies its tables again for nothing (that also
// rounds its energy) at a refresh the others make without.
function effStatsAppliedSync() {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    if (!S) return;
    const c = S.columns, n = S.owners.length;
    for (let s = 0; s < n; s++) c._lastAppliedEffectiveLevel[s] = c.effectiveLevel[s];
    // (A restored unit's flag (_statsBehind: -2 behind, -3 current) as a
    // version: behind stays behind, as on the peer it came from.)
    // (From the columns, as _unitStatsVerOf reads a unit: its owner, its type (upT, by name to the spatial index).
    // Through the slots' objects every unit got one made at each resync: ~0.4 s at 200k units.)
    const names = typeof _simUnitTypeNames !== 'undefined' ? _simUnitTypeNames : [], tix = new Int32Array(names.length);
    for (let t = 0; t < names.length; t++) { const i = spatialUnitTypeToIndex[names[t]]; tix[t] = i >= 0 && i < UNIT_STATS_VER_TYPES ? i : -1; }
    const hnd = c.hnd, hslot = c.hslot, own = c.owner, upT = c.upT, es = c.esVer, V = _unitStatsVer;
    for (let s = 0; s < n; s++) {
        const v = es[s];
        if (v !== -2 && v !== -3) continue;
        const h = hnd[s];
        if (v !== -3 || !(h > 0) || !(hslot[h] >= 0)) { es[s] = -2; continue; }
        const o = Math.floor(Number(own[s])), t = upT[s], ti = t >= 0 && t < tix.length ? tix[t] : -1;
        es[s] = !(o >= 0) || ti < 0 || o * UNIT_STATS_VER_TYPES + ti >= V.length ? 0 : V[o * UNIT_STATS_VER_TYPES + ti];
    }
}
// (esVer -1: a new unit, its stats not applied yet; -2: behind, from a
// restore.)
function _unitStatsBehind(u, ver) {
    if (ver === -3) return false;
    if (ver < 0) return true;
    return ver !== _unitStatsVerOf(u);
}


// One unit, the whole way (new units, the selection, units the kernel
// leaves to objects): base stacks and level (its base tables made again
// when they do not fit), the nearby count, effective stacks and level, and
// its effective tables when that level changed.
// Per (owner, unit type) the version of its stat tables (research, resource
// penalties: unitStatsTablesChanged), and per unit (column esVer) the one its
// stats were applied at: a unit behind takes the tables at its next refresh
// (the kernel hands it to _effStatsFullUnit). Peer-local counts: a resync
// marks every unit current on every peer (effStatsAppliedSync).
const UNIT_STATS_VER_TYPES = 64;
let _unitStatsVer = new Int32Array(16 * UNIT_STATS_VER_TYPES);
function _unitStatsVerTable(players) {
    if (_unitStatsVer.length < players * UNIT_STATS_VER_TYPES) { const t = typeof simSharedArray === 'function' ? simSharedArray(Int32Array, players * 2 * UNIT_STATS_VER_TYPES) : new Int32Array(players * 2 * UNIT_STATS_VER_TYPES); t.set(_unitStatsVer); _unitStatsVer = t; }
    // (Into the wasm heap once it is up: the Rust kernels read it.)
    else if (typeof simSharedArray === 'function' && typeof _simHeapPtrOf !== 'undefined' && _simHeapPtrOf !== null && _simHeapPtrOf(_unitStatsVer) < 0) { const t = simSharedArray(Int32Array, _unitStatsVer.length); t.set(_unitStatsVer); _unitStatsVer = t; }
    return _unitStatsVer;
}
function unitStatsTablesChanged(owner, unitType) {
    const o = Math.floor(Number(owner)), ti = typeof spatialUnitTypeToIndex !== 'undefined' ? spatialUnitTypeToIndex[unitType] : undefined;
    if (!(o >= 0)) return;
    const T = _unitStatsVerTable(o + 1);
    if (Number.isFinite(ti) && ti >= 0 && ti < UNIT_STATS_VER_TYPES) T[o * UNIT_STATS_VER_TYPES + ti]++;
    else for (let k = 0; k < UNIT_STATS_VER_TYPES; k++) T[o * UNIT_STATS_VER_TYPES + k]++;
}
function _unitStatsVerOf(u) {
    const o = Math.floor(Number(u.owner)), ti = typeof spatialUnitTypeToIndex !== 'undefined' ? spatialUnitTypeToIndex[u.unitType] : undefined;
    if (!(o >= 0) || !(ti >= 0 && ti < UNIT_STATS_VER_TYPES) || o * UNIT_STATS_VER_TYPES + ti >= _unitStatsVer.length) return 0;
    return _unitStatsVer[o * UNIT_STATS_VER_TYPES + ti];
}
let _effRowObj = [], _effRowN = 0, _effRowCap = 0, _effRowLk = null, _effRowLkDims = '';
const _EFF_ROW_COLS = [['rowVer', Int32Array], ['rSpd', Float32Array], ['rCost', Float32Array], ['rRD', Int32Array], ['rRA', Int32Array], ['rRK', Uint8Array],
    ['rLzW', Uint8Array], ['rCb', Float32Array], ['rCd', Float32Array], ['rDmg', Float32Array], ['rVis', Float32Array], ['rChs', Float32Array],
    // (The visibility cover's steps of a unit with the row, as _visCoverSyncUnit
    // works them out: -1 none, -2 for the JavaScript.)
    ['rVsA', Int8Array],
    // (Its tables' max energy: the presentation's metadata, k_meta_units.)
    ['rMaxE', Float32Array],
    // (A scout's watch from its swoop, ticks: unit.js _unitWatchTicks.)
    ['rWch', Int32Array]];
const _effRowCols = {};
const EFF_HOT_WIDTH = 16;
let _effHot = null;
// The same as numbers, and their key made when they change (every lookup of every unit made an array and a string of them).
let _effDimNP = -1, _effDimNT = -1, _effDimL1 = -1, _effDimKey = '';
function _effDimsRefresh() {
    const NP = spatialUnitsComplexPlayerCount | 0, NT = spatialUnitsComplexUnitTypeCount | 0, L1 = (MAX_THING_LEVEL | 0) + 1;
    if (NP !== _effDimNP || NT !== _effDimNT || L1 !== _effDimL1) { _effDimNP = NP; _effDimNT = NT; _effDimL1 = L1; _effDimKey = NP + ':' + NT + ':' + L1; }
    return _effDimKey;
}
function _effRowLookup() { unitStatTables(); return null; }
// The rows for the match (main.js simMatchReserve): one for each entry of
// the lookup (player, type, level, level) at most.
function effRowsReserve() {
    if (typeof spatialUnitsComplexUnitTypeCount === 'undefined' || !(spatialUnitsComplexUnitTypeCount > 0)) return;
    unitStatTables();
}
// ---- Unit stat tables (wasm heap) ----
// T: every unit type's stats at every level and research level, as the
// stats map holds them (PRECOMPUTED_STATS_MAP.unit), Float64 at ((type * L1 +
// level) * NS + stat) * R1 + research level (types by spatialUnitTypeToIndex,
// stats PRECOMPUTED_UNIT_STAT_KEYS): static for the match. Per player only
// its research level and boost (levels up) of each type's stat (RL, BL, at
// (player * NT + type) * NS + stat), written where they change. The
// kernels' rows per (player, type, level) (eff.* columns, eff.hot, the base
// entries eff.bVer / bRad / bMaxE / bRow) are made from them by
// wasm/src/k.rs k_stat_fill: at the tables' build and for a (player, type)
// whose research or boosts changed (effSharedTablesChanged). A unit's row is
// its index there (unit.statRow: its effective level's, unit.bsRow: its
// base level's); no row is made on demand.
const _ust = { key: '', map: null, T: null, RL: null, BL: null, wk: null, upTy: null, bRad: null, bRow: null, NP: 0, NT: 0, L1: 0, NS: 0, R1: 0, N: 0, P: new Float64Array(16), types: [] };
function unitStatTables() {
    _effDimsRefresh();
    const NP = _effDimNP, NT = _effDimNT, L1 = _effDimL1, NS = PRECOMPUTED_UNIT_STAT_KEYS.length, R1 = MAX_RESEARCH_LEVEL + 1, U = _ust;
    const key = NP + '|' + NT + '|' + L1 + '|' + R1;
    if (U.key === key && U.map === PRECOMPUTED_STATS_MAP && U.T && simHeapHas(U.T)) return U;
    if (!ensurePrecomputedStatsMap()) return U;
    const N = Math.max(1, NP * NT * L1);
    for (const a of [U.T, U.RL, U.BL, U.wk, U.upTy, U.bRad, U.bRow]) if (a && simHeapHas(a)) simHeapFree(a);
    U.T = simSharedArray(Float64Array, Math.max(1, NT * L1 * NS * R1)); U.RL = simSharedArray(Int8Array, Math.max(1, NP * NT * NS)); U.BL = simSharedArray(Int8Array, Math.max(1, NP * NT * NS));
    U.wk = simSharedArray(Uint8Array, Math.max(1, NT)); U.bRad = simSharedArray(Int32Array, N); U.bRow = simSharedArray(Int32Array, N);
    // (Per type: its attack style code (unit.js _hitStyleCode) | turret immune 256 | laser resistant 512.)
    if (U.tys && simHeapHas(U.tys)) simHeapFree(U.tys);
    U.tys = simSharedArray(Int32Array, Math.max(1, NT));
    U.types = [];
    for (const k in spatialUnitTypeToIndex) U.types[spatialUnitTypeToIndex[k]] = k;
    const T = U.T;
    for (let ty = 0; ty < NT; ty++) {
        const name = U.types[ty];
        if (!name) continue;
        const key0 = _normalizePlayerPrecomputedUnitKey(name), levels = PRECOMPUTED_STATS_MAP.unit[key0] || [];
        U.wk[ty] = THING_STATS[key0] && THING_STATS[key0].isWorker ? 1 : 0;
        { const b = BASE_UNIT_STATS[name] || BASE_UNIT_STATS.norm || {}; U.tys[ty] = _hitStyleCode({ attackStyle: b.attackStyle, unitType: name }) | (b.turretImmune ? 256 : 0) | (b.laserResistant ? 512 : 0); }
        for (let lv = 0; lv < L1; lv++) {
            const e = levels[lv] || {};
            for (let st = 0; st < NS; st++) {
                const sk = PRECOMPUTED_UNIT_STAT_KEYS[st], arr = e[sk] || null, base = ((ty * L1 + lv) * NS + st) * R1;
                for (let r = 0; r < R1; r++) T[base + r] = Number(arr ? arr[r] : normalizePrecomputedUnitStatValue(key0, sk, NaN));
            }
        }
    }
    // (Upkeep type, unit.upT, to spatial type: the kernels set a new unit's type from it.)
    const names = typeof _simUnitTypeNames !== 'undefined' ? _simUnitTypeNames : [];
    U.upTy = simSharedArray(Int8Array, Math.max(64, names.length + 8));
    U.upTy.fill(-1);
    for (let i = 0; i < names.length; i++) { const j = spatialUnitTypeToIndex[names[i]]; if (j >= 0) U.upTy[i] = j; }
    // The rows' columns, one per (player, type, level).
    _effHot = simSharedArray(Float32Array, N * EFF_HOT_WIDTH); simParallelBind('eff.hot', _effHot);
    for (const [k, Ty] of _EFF_ROW_COLS) { _effRowCols[k] = simSharedArray(Ty, N); simParallelBind('eff.' + k, _effRowCols[k]); }
    simParallelBind('eff.bVer', _effRowCols.rowVer); simParallelBind('eff.bRad', U.bRad); simParallelBind('eff.bMaxE', _effRowCols.rMaxE); simParallelBind('eff.bRow', U.bRow);
    simParallelBind('eff.upTy', U.upTy);
    Object.assign(U, { key, map: PRECOMPUTED_STATS_MAP, NP, NT, L1, NS, R1, N });
    _effRowN = N; _effRowCap = N;
    for (let p = 0; p < NP; p++) unitStatFill(p, -1);
    return U;
}
// Player p's rows of type ty (-1: every type) from the tables: its research
// and boost levels written, then k_stat_fill.
function unitStatFill(p, ty) {
    const U = _ust;
    // (A page whose simulation runs in its worker has no kernels and no units' rows to fill.)
    if (!U.T || !(p >= 0 && p < U.NP) || _simWasmX === null) return;
    const t0 = ty >= 0 ? ty : 0, t1 = ty >= 0 ? ty + 1 : U.NT, R1 = U.R1;
    for (let t = t0; t < t1; t++) {
        const name = U.types[t];
        if (!name) continue;
        const key0 = _normalizePlayerPrecomputedUnitKey(name);
        for (let st = 0; st < U.NS; st++) {
            const sk = PRECOMPUTED_UNIT_STAT_KEYS[st], i = (p * U.NT + t) * U.NS + st;
            U.RL[i] = Math.max(0, Math.min(R1 - 1, getPlayerResearchLevel(p, 'unit', key0, sk) | 0));
            const steps = _statBoostLevels(p, 'unit', key0, sk);
            U.BL[i] = steps > 0 ? Math.min(127, boostStepLevels(steps)) : 0;
        }
    }
    const P = U.P;
    P.fill(0);
    P[0] = p; P[1] = ty; P[2] = U.NT; P[3] = U.L1; P[4] = U.NS; P[5] = R1; P[6] = TICK_RATE; P[7] = TILE; P[8] = AREA_STEPS_MAX; P[9] = AREA_UNIT_TILE_EQUIVALENT; P[10] = EFF_AREA_STEPS_MAX; P[11] = UNIT_STATS_VER_TYPES;
    const R = _effRowCols;
    simRustDirect('k_stat_fill', [U.T, U.RL, U.BL, U.wk, _unitStatsVerTable(spatialUnitsComplexPlayerCount), R.rowVer, R.rSpd, R.rCost, R.rRD, R.rRA, R.rRK, R.rLzW, R.rCb, R.rCd, R.rDmg, R.rVis, R.rChs, R.rVsA, R.rMaxE, _effHot, U.bRad, U.bRow, R.rWch], P);
}
function _effRowGrow(n) { if (n > _effRowCap) unitStatTables(); }
// (Bumped when the rows are made anew: a row index kept elsewhere, unit.js _spawnStatTemplates, is void then.)
let _effRowEpoch = 0;
function _effBaseLookup() { unitStatTables(); return { ver: _effRowCols.rowVer, rad: _ust.bRad, maxE: _effRowCols.rMaxE, row: _ust.bRow }; }
function _effBaseClear() {}
// Off: units behind their tables take the full path, as before (tests:
// both ways give the same state).
let _effBehindInKernel = 0;

// u's tables (just applied: preComputed, the effective ones) as its row.
function _effRowAttach(u) {
    const c = u && u._us;
    if (!c || typeof simSharedArray !== 'function') return;
    const U = unitStatTables(), s = u._si, o = c.owner[s], ty = spatialUnitTypeToIndex[u.unitType], bl = Math.max(1, c.baseLevel[s]), el = Math.max(1, c.effectiveLevel[s]);
    if (!(o >= 0 && o < U.NP && ty >= 0 && ty < U.NT && bl < U.L1 && el < U.L1) || bl !== Math.floor(bl) || el !== Math.floor(el)) return;
    c.statRow[mvtM(s)] = (o * U.NT + ty) * U.L1 + el;
    c.bsRow[s] = (o * U.NT + ty) * U.L1 + bl;
    // (Its tables are the rows': no handles of its own.)
    c.jr__pc.clear(s); c.jr__pce.clear(s); c.jr_preComputedBase.clear(s); c.jr_basePreComputed.clear(s);
}


function effSharedTablesChanged(owner, unitType) {
    const U = unitStatTables(), ty = spatialUnitTypeToIndex[unitType];
    if (!(ty >= 0)) return;
    if (_effFillOpen) { _effFillKeys.add(owner * 65536 + ty); return; }
    unitStatFill(owner, ty);
}
// A batch of table changes (the research drain's completions): each (owner, type)'s rows filled once at its end,
// in (owner, type) order. The set is kept (no allocation a drain).
let _effFillOpen = false;
const _effFillKeys = new Set(), _effFillList = [];
function effFillBatchBegin() { _effFillOpen = true; }
function effFillBatchEnd() {
    _effFillOpen = false;
    if (!_effFillKeys.size) return;
    const L = _effFillList; L.length = 0;
    for (const k of _effFillKeys) L.push(k);
    _effFillKeys.clear();
    L.sort((a, b) => a - b);
    for (let i = 0; i < L.length; i++) unitStatFill(Math.floor(L[i] / 65536), L[i] % 65536);
    L.length = 0;
}


// Units' effective level: a share of the units (1/intervalTicks of them a
// tick, a contiguous run of the index; a new unit has its turn like the others; the
// selection too, as in multiplayer: no per-tick pass over it). The
// share runs in the kernels from the columns
// (SIM_KERNEL_EFF_UNITS: stacks, levels, nearby counts); only units whose
// effective level changed (their effective tables), and units the columns
// cannot answer for, are touched as objects, in the share's order.
let _effFlags = null;
function recalculateUnitEffectiveLevel() {
    let intervalTicks = getUnitEffectiveStatsRecalcTicks();
    let tick = Math.max(0, Math.floor(Number(gameTime) || 0));
    let stamp = ++_effectiveStatsStamp;
    // (Changed stat tables: each unit behind takes them at its refresh, see
    // _unitStatsVerOf; not every unit at once.)
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    const taken = u => {
        if (!u || u.dead) return true;
        const c = u._us;
        if (c) { if (c.esTaken[u._si] === stamp) return true; c.esTaken[u._si] = stamp; return false; }
        if (u._effectiveStatsStamp === stamp) return true;
        u._effectiveStatsStamp = stamp;
        return false;
    };
    // The strided share. Units behind their stat tables (a research done:
    // every unit of the type) are taken in the kernel from their (owner, type,
    // base level)'s base entry and their new level's row; the first of a key
    // without them this tick takes the full path, which makes both, and the
    // kernel runs again for the rest (no cap: the whole share this tick; which
    // path takes one decides nothing).
    // (Several base ticks a step: dk 1's share a base tick, so dk's shares a step (stride interval / dk) and each unit
    // refreshed every interval base ticks as at dk 1; its phase the step's count: every unit in turn. The same share a
    // step left levels dk times staler: dk 4 fights at 1.37x dk 1's damage with max research (0.89x with this), no
    // measurable step time at 1M units. By the tick's phase a step's start ticks met only the phases of their
    // multiples (dk 16, interval 100: 25 of 100): three units in four never took their effective level.)
    const interval = Math.max(1, intervalTicks | 0), dk = Math.max(1, simDk | 0);
    const step = dk > 1 ? Math.max(1, Math.round(interval / dk)) : interval, phase = dk > 1 ? Math.floor(tick / dk) % step : tick % step, n = units.length;
    // (The share a contiguous run of the index, the phase's step-th of it: its units' columns read side by side; strided
    // (every step-th unit) each of a unit's ~15 column reads was a line of its own, ~350 ns a unit at 1M.)
    const start = Math.floor(n * phase / step), m = Math.floor(n * (phase + 1) / step) - start;
    if (m > 0 && S) _effUnitsRun(tick, 1, start, m, stamp, interval);
}
// The effective-levels kernel over a share of the units (m entries
// from phase, every step-th: the caller's a contiguous run, step 1), then the new levels' tables and movement
// columns (k_unit_stats_apply).
let _effApplyL = null, _effListH = null;
const _effListP = new Float64Array(4);
const _effApplyP = new Float64Array(8);
function _effUnitsRun(tick, step, phase, m, stamp, interval = step) {
    const S = _simUnitState, hist = _effAreaHistEnsure(tick, interval);
    {
        const slots = _unitSlotMapEnsure(), c = S.columns;
        if (!_effFlags || _effFlags.length < m) { _effFlags = simSharedArray(Uint8Array, Math.max(1024, m * 2)); simParallelBind('eff.flag', _effFlags); }
        simParallelBind('ix.slots', slots); _simAreaCsr();
        const P = _simParams;
        // (64 a job: a unit's counts are a few reads, but its row is costly; 1024 left
        // a few long jobs and most helpers idle, 256 a ~0.15 ms tail.)
        P[0] = m; P[1] = 64; P[2] = step; P[3] = phase; P[5] = hist.areas; P[6] = hist.lanes;
        P[8] = spatialUnitsComplexUnitTypeCount; P[9] = spatialUnitsComplexPlayerCount;
        P[10] = MAX_THING_LEVEL; P[11] = stamp;
        // (Stat rows: the kernel gives a unit of a new level its row.)
        _effRowLookup(); _effRowGrow(1);
        P[18] = _effRowN; P[19] = SIM_MOVE_BOX_STEPS;
        // (-1: no per-unit cover registration; units' sight is the vision kernels' (vis.rs).)
        P[20] = -1; P[21] = 0; P[22] = SIM_SEP_ABSENT;
        simParallelBind('eff.tver', _unitStatsVerTable(spatialUnitsComplexPlayerCount)); P[14] = UNIT_STATS_VER_TYPES;
        _effBaseLookup();
        P[23] = m; P[24] = 0;
        // (The upkeep bins, when kept: main.js _upkU.)
        const UK = typeof _upkU !== 'undefined' && _upkU && _upkU.cols === c && _upkU.cnt === _upkHist ? _upkU : null;
        P[12] = UK ? UK.np : 0; P[13] = UK ? UK.L1 : 0; P[17] = UK && _simParReg['upk.h'] ? _simParReg['upk.h'].length : 0;
        _effPSave.set(P.subarray(0, 32));
        simParallelRun(SIM_KERNEL_EFF_UNITS, Math.ceil(m / 64));
        // The units of a new level: their tables and movement columns (k.rs k_unit_stats_apply).
        const F = _effFlags;
        if (!_effApplyL || _effApplyL.length < m || !simHeapHas(_effApplyL)) _effApplyL = simHeapArray(Int32Array, Math.max(1024, m * 2));
        const L = _effApplyL;
        // (The new levels' slots listed and the behind ones counted: k.rs k_eff_flag_list.)
        if (!_effListH || !simHeapHas(_effListH)) _effListH = simHeapArray(Int32Array, 2);
        const Q = _effListP; Q[0] = m; Q[1] = phase; Q[2] = step;
        simRustDirect('k_eff_flag_list', [F, slots, L, _effListH], Q);
        const nl = _effListH[0]; _effBehindInKernel += _effListH[1];
        if (nl) _effStatsApply(L, nl);
    }
}
// Units' new effective levels applied (their slots, list L of n): k.rs k_unit_stats_apply.
function _effStatsApply(L, n) {
    const S = _simUnitState, c = S.columns, U = unitStatTables(), P = _effApplyP;
    _simMoveAreaBoxes();
    P[0] = n; P[1] = U.NT; P[2] = U.L1; P[3] = U.NP; P[4] = SIM_MOVE_BOX_STEPS;
    simRustDirect('k_unit_stats_apply', [L, c.owner, c.esType, c.baseLevel, c.effectiveLevel, c._lastAppliedEffectiveLevel, null, null, null, c.statRow, c.bsRow,
        c.maxE, c.jMaxE, c.energy, c.r, _effHot, _effRowCols.rMaxE, U.tys, _effRowCols.rWch, c.mvLane, c.mvReachD, c.mvReachA, c.mvShoot, c.mvRangeK, c.lzFlags,
        c.atkSty, c.atkWatch, c.mvOn, c.mvFlags, c.mvReach, c.spArea, _simMoveAreaBoxOk], P);
}
// The units of some owners (a restore's stale tables), but those skipped
// (carried), by the kernel at once: the others marked taken first.
// (owners: the players; skip: the slots of the patch's units, n of them. The marks by a kernel, utils_snapblock.js
// snapUnitsEffTaken: no unit object.)
function effStatsAllUnits(owners, skip, nskip) {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, n = units.length;
    if (!S || !n) return;
    const stamp = ++_effectiveStatsStamp;
    snapUnitsEffTaken(owners, skip, nskip, stamp);
    _effUnitsRun(Math.max(0, Math.floor(Number(gameTime) || 0)), 1, 0, n, stamp);
}
const _effPSave = new Float64Array(32);

// ============================================================
// BUILDING PLACEMENT & DESTRUCTION
// ============================================================
function _areaHasForeignBuildPresence(areaId, playerId) {
    let aId = Math.floor(Number(areaId));
    if (!(aId >= 0)) return false;

    const canonical = Array.isArray(gridCellsByArea) ? gridCellsByArea[aId] : null;
    const hasCanonical = !!canonical && canonical.length > 0;
    const areaCells = hasCanonical ? canonical : getAreaById(aId)?.cells;
    if (!areaCells) return false;
    for (let i = 0; i < areaCells.length; i++) {
        const cellPos = areaCells[i];
        
        let ref = getTileEntityRef((cellPos % GRID_W), Math.floor(cellPos / GRID_W));
        if (!ref) continue;
        if (!Number.isFinite(ref.owner) || ref.owner < 0 || ref.owner === playerId) continue;
        return true;
    }
    return false;
}

function _isBuildAreaContested(gx, gy, playerId) {
    return _areaHasForeignBuildPresence(getAreaIdAtTile(gx, gy), playerId);
}

function canBuildAt(gx, gy, playerId) {
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    if (!isTileActuallyVisibleToPlayer(playerId, gx, gy)) return false;
    if (!(isMultiplayer && gameStarted) && _isBuildAreaContested(gx, gy, playerId)) return false;
    if (cellType[(grid[gy][gx]) - 1] === TYPE_WALL) return false;
    if (cellItemGet(grid[gy][gx])) return false;
    // (A tower under construction stands on a floor tile.)
    if (getTileEntityRef(gx, gy)) return false;
    // Don't allow building on gold mines
    if (getGoldMineAt(gx, gy)) return false;
    if (getAstarMineAt(gx, gy)) return false;
    // Check within 5 tiles of any fully-built owned building
    /*
    // distance thing disabled for now.
    for (let t of towers) { if (t.owner === playerId && !t.underConstruction && Math.abs(t.gx - gx) + Math.abs(t.gy - gy) <= 5) return true; }
    for (let b of barracks) { if (b.owner === playerId && !b.underConstruction && Math.abs(b.gx - gx) + Math.abs(b.gy - gy) <= 5) return true; }
    for (let s of collectorSpawners) { if (s.owner === playerId && !s.underConstruction && Math.abs(s.gx - gx) + Math.abs(s.gy - gy) <= 5) return true; }
    // Check floor items too (exclude under-construction)
    for (let y2 = 0; y2 < GRID_H; y2++) for (let x2 = 0; x2 < GRID_W; x2++) {
        if (grid[y2][x2].item && !grid[y2][x2].item.underConstruction && grid[y2][x2].owner === playerId && Math.abs(x2 - gx) + Math.abs(y2 - gy) <= 5) return true;
    }
    return false;
    */
    return true
}

function canStackAt(gx, gy, itemKey, playerId) {
    // Check if we can stack on an existing same-type building
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    let pid = Math.floor(Number(playerId));
    let isVisible = isTileActuallyVisibleToPlayer(pid, gx, gy);
    if (!isVisible) return false;

    if (!(isMultiplayer && gameStarted) && _isBuildAreaContested(gx, gy, pid)) return false;
    let cardDef = BASE_CARD_TYPES[itemKey];
    if (!cardDef) return false;
    if (cardDef.target === 'wall') {
        let t = getTowerAtTile(gx, gy);
        let ok = !!(t && t.type === itemKey && Math.floor(Number(t.owner)) === pid);
        if (!ok && t && t.type === itemKey && simStepCrosses(0, 20)) {
             console.warn(`canStackAt: owner mismatch for tower. t.owner: ${t.owner}, pid: ${pid}`);
        }
        return ok;
    }
    if (itemKey.startsWith('barrack_')) {
        let unitType = cardDef.unitType || 'norm';
        let b = getBarrackAtTile(gx, gy);
        let ok = !!(b && b.unitType === unitType && Math.floor(Number(b.owner)) === pid);
        if (!ok && b && b.unitType === unitType && simStepCrosses(0, 20)) {
             console.warn(`canStackAt: owner mismatch for barrack. b.owner: ${b.owner}, pid: ${pid}`);
        }
        return ok;
    }
    if (itemKey === 'spawner' || itemKey === 'astar_spawner' || itemKey === 'salvager' || itemKey === 'builder_spawner' || itemKey === 'healer_spawner' || itemKey === 'research') {
        let s = getSpawnerAtTile(gx, gy);
        let ok = !!(s && s.type === itemKey && Math.floor(Number(s.owner)) === pid);
        if (!ok && s && s.type === itemKey && simStepCrosses(0, 20)) {
             console.warn(`canStackAt: owner mismatch for spawner. s.owner: ${s.owner}, pid: ${pid}`);
        }
        return ok;
    }
    // Floor items
    let cell = grid[gy][gx];
    let ok = !!(cellItemGet(cell) && cellItemGet(cell).type === itemKey && Math.floor(Number(cellOwner[(cell) - 1])) === pid);
    if (!ok && cellItemGet(cell) && cellItemGet(cell).type === itemKey && simStepCrosses(0, 20)) {
         console.warn(`canStackAt: owner mismatch for floor item. cell.owner: ${cellOwner[(cell) - 1]}, pid: ${pid}`);
    }
    return ok;
}

const AREA_LEVEL_COLORS = ['#888', '#4f4', '#4af', '#c4f', '#f90', '#fd0'];

function getAreaUpgradeCost(currentLevel) {
    return Math.floor(100 * detPow(3, currentLevel));
}

function placeBuilding(gx, gy, itemKey, playerId, defaults = null) {
    let cardDef = BASE_CARD_TYPES[itemKey];
    if (!cardDef) return false;

    // Simulation code must not read this client's UI toggles (they differ
    // between players); the placing player's choice travels in the action.
    let useDefaultAutoUpgrade = true;
    let useDefaultBuild = true;
    let silentPlace = false;
    let ignorePlacementRules = false;
    // The selected build level's stacks (2^(level - 1)): a new structure is
    // ordered with them, one standing here gets its stacks up to them (never
    // fewer than it has).
    let stackTarget = 1;
    if (defaults && typeof defaults === 'object') {
        if (defaults.stacks !== undefined) stackTarget = Math.max(1, Math.floor(Number(defaults.stacks) || 1));
        if (defaults.autoUpgradeEnabled !== undefined) useDefaultAutoUpgrade = !!defaults.autoUpgradeEnabled;
        if (defaults.buildEnabled !== undefined) useDefaultBuild = !!defaults.buildEnabled;
        if (defaults.silent !== undefined) silentPlace = !!defaults.silent;
        if (defaults.ignorePlacementRules !== undefined) ignorePlacementRules = !!defaults.ignorePlacementRules;
    }

    // Area upgrader: special handling (an area's multiplier; the structures: the placement kernel, below, which
    // also checks the building limit and the one cloud of a type)
    if (itemKey === 'area_upgrader') {
        if (!ignorePlacementRules && playerId >= 0 && !getTileEntityRef(gx, gy) && playerStructureCount(playerId) >= getPlayerStructureLimit()) return false;
        let aId = cellArea[(grid[gy][gx]) - 1];
        if (aId === -1) return false;
        if (_areaHasForeignBuildPresence(aId, playerId)) return false;
        let area = getAreaById(aId);
        if (!area) return false;
        let areaCells = _getCanonicalAreaCellsById(aId, area);
        if (areaCells.length <= 0) return false;
        // Check if ALL cells in area are occupied by any building/item (any owner)
        let allFilled = areaCells.every(cp => {
            
            let c = grid[Math.floor(cp / GRID_W)][(cp % GRID_W)];
            if (!c) return false;
            if (cellType[(c) - 1] === TYPE_WALL) {
                let t = getTowerAtTile((cp % GRID_W), Math.floor(cp / GRID_W));
                if (t && !t.underConstruction && getDisplayLevel(t) > 0) return true;
            }
            if (cellItemGet(c) && !cellItemGet(c).underConstruction && getDisplayLevel(cellItemGet(c)) > 0) return true;
            let b = getBarrackAtTile((cp % GRID_W), Math.floor(cp / GRID_W));
            if (b && !b.underConstruction && getDisplayLevel(b) > 0) return true;
            let s = getSpawnerAtTile((cp % GRID_W), Math.floor(cp / GRID_W));
            if (s && !s.underConstruction && getDisplayLevel(s) > 0) return true;
            return false;
        });
        if (!allFilled) return false;
        if ((area.multiplierLevel || 0) >= 5) return false;
        let upgradeCost = getAreaUpgradeCost(area.multiplierLevel || 0);
        addPlayerResource(playerId, 'energy', -upgradeCost);
        recordEnergyDelta(playerId, 'builder', -upgradeCost);
        area.multiplierLevel = (area.multiplierLevel || 0) + 1;
        if (_adjL.mul && area.id >= 0 && area.id < _adjL.mul.length) _adjL.mul[area.id] = area.multiplierLevel;
        markAreaDirtyId(area.id);
        _markCombinedBgAreaDirty(aId, 1);
        for (let cp of areaCells) {
            
            requestAdjacencyRecalc((cp % GRID_W), Math.floor(cp / GRID_W), 0);
        }
        recalculateAdjacency({ passiveRefresh: true });
        if (playerId === localPlayerId && !silentPlace) playSound('place', gx * TILE + 16, gy * TILE + 16);
        return true;
    }

    return _structPlace(gx, gy, itemKey, cardDef, playerId, stackTarget, useDefaultAutoUpgrade, useDefaultBuild, silentPlace, ignorePlacementRules);
}

// A structure placed by the placement kernel (plc.rs k_struct_place): the checks, its row and tile written there, no
// object made (data_state.js structRowObj makes one when it is read). Here the class's arguments and, after it, the
// events of what is not tables yet: list versions, the walk classes, the laser and cloud lists, presentation, sound.
// (Starter buildings and a snapshot's (rules off) too. Another structure on the tile with the rules off: refused.)
const PLACE_COLS = ['c__stT', 'c__ow', 'c__uc', 'c__en', 'c_gx', 'c_gy', 'c_stacks', 'c_manualStacks', 'c_effectiveStacks', 'c_level',
    'c_effectiveLevel', 'c_potentialEffectiveLevel', 'c_isStacking', 'c_stackingWorkDone', 'c_markedForSalvage', 'c_autoUpgradeEnabled',
    'c_buildEnabled', 'c__cdUntil', 'c_angle', 'c_laserState', 'c_laserTimer', 'c__ptK', 'c__ptV', 'c__lzLv', 'c__lzUc', 'c__spt',
    'c_queueEnabled', 'c__qN', 'c_autoResearchEnabled'];
const _plc = { A: [], P: new Float64Array(40), hdr: null, cols: new Map(), pos: { gx: 0, gy: 0 } };
const _PLC_SPAWNER_CLASS = { spawner: 'CollectorSpawner', astar_spawner: 'AstarSpawner', salvager: 'SalvagerSpawner', builder_spawner: 'BuilderSpawner',
    healer_spawner: 'HealerSpawner', research: 'ResearchSpawner' };
function _plcClassOf(itemKey, cardDef) {
    if (cardDef.target === 'wall') return Tower;
    if (itemKey.startsWith('barrack_')) return Barrack;
    const n = _PLC_SPAWNER_CLASS[itemKey];
    return n ? _structClasses()[n] : FloorItem;
}
// (A shared column's pool id for a value, added when new (sim_unit_state.js SimSharedColumn.set's).)
function _plcPoolId(C, v) {
    const P = C.pool, key = Object.is(v, -0) ? P.negativeZero : v;
    let id = P.ids.get(key);
    if (id === undefined) { id = P.values.length; P.values.push(v); P.ids.set(key, id); }
    if (id > (C.data.BYTES_PER_ELEMENT === 1 ? 255 : C.data.BYTES_PER_ELEMENT === 2 ? 65535 : 4294967295)) C._replace(simHeapArray(id > 65535 ? Uint32Array : Uint16Array, C.length).fill(0));
    return id;
}
// (The class's columns' addresses for the kernel, in the heap, made again when a column was replaced.)
function _plcCols(T) {
    let e = _plc.cols.get(T);
    if (e && e.ver === T._colVer && simHeapHas(e.a)) return e.a;
    const enc = _sColPtrs(T, PLACE_COLS);
    if (!e) _plc.cols.set(T, e = { ver: -1, a: null });
    if (!e.a || !simHeapHas(e.a)) e.a = simSharedArray(Int32Array, PLACE_COLS.length);
    e.a.set(enc); e.ver = T._colVer;
    return e.a;
}
function _structPlace(gx, gy, itemKey, cardDef, playerId, stackTarget, auto, build, silent, ignore) {
    if (!(gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H)) return false;
    const C = _plcClassOf(itemKey, cardDef), T = _sTableOf(C);
    if (!T) return false;
    structTableEnsure();
    const ST = _ST;
    if (!simHeapHas(ST.code)) structTablesRehome();
    if (!_sColsInHeap(T)) _sTableGrow(T, T.cap);
    // (The next row's room: the pool grown when full (structTablesReserve's budget is there to avoid it), the
    // defaults of the next block of rows.)
    if (T.nfree === 0) {
        if (T.n >= T.cap) { _sTableGrow(T, Math.ceil(T.cap * 1.5 / 1024) * 1024); structRowStats.grown++; }
        if (!(T.n < T._lz)) _sLazyFill(T, T.n);
    }
    structRallyClasses();
    const ct = _stAllIx.get(C) || 0, unitType = C === Barrack ? (cardDef.unitType || 'norm') : null;
    const raw = C === Barrack ? 'barrack_' + unitType : itemKey;
    _stationaryTypesSeed();
    let ty = _stationaryTypeIds.get(raw);
    if (ty === undefined) { ty = _stationaryTypes.length; _stationaryTypeIds.set(raw, ty); _stationaryTypes.push(raw); }
    const cloud = itemKey.startsWith('cloud_'), laser = itemKey === 'laser';
    if (cloud && !_cloudTablesCurrent()) _rebuildCloudTileCache();
    const vpid = Number.isFinite(Number(playerId)) && Math.floor(Number(playerId)) >= 0 ? Math.floor(Number(playerId)) : localPlayerId;
    const coverOk = !ignore && _visCoverReady() && vpid >= 0 && vpid < _visCover.players && simHeapHas(_visCover.coverFlat);
    const contested = !ignore && !(isMultiplayer && gameStarted);
    // (Each area's tiles, the map's (map.js _mapAreas: offsets and tiles, in the heap since the map was made).)
    const AR = contested && _mapAreas && simHeapHas(_mapAreas.off) && simHeapHas(_mapAreas.tiles) ? _mapAreas : null;
    const AD = _adjacencyDirtyTiles; AD.room(GRID_W * GRID_H);
    const V = _workerWorkTable(), L = _teLogRoom(), J = _wsj, jOk = !J.all && J.flag !== null && simHeapHas(J.flag) && simHeapHas(J.list);
    const due = C === Tower && _towerDue.a && simHeapHas(_towerDue.a) ? _towerDue.a : null;
    if (!_plc.hdr || !simHeapHas(_plc.hdr)) _plc.hdr = simSharedArray(Int32Array, 16);
    const A = _plc.A, P = _plc.P, ut = unitType !== null && T.c_unitType ? T.c_unitType : null;
    const typ = _plcPoolId(T.c_type, C === Barrack ? 'barrack' : itemKey), utyp = ut ? _plcPoolId(ut, unitType) : -1;
    A[0] = ST.code; A[1] = ST.own; A[2] = ST.uc; A[3] = ST.val; A[4] = ST.tim; A[5] = ST.brain; A[6] = ST.rtab; A[7] = ST.stab;
    A[8] = ST.rrow; A[9] = ST.ctab; A[10] = ST.rcnt; A[11] = ST.cnt; A[12] = cellType; A[13] = cellOwner; A[14] = cellArea;
    A[15] = coverOk ? _visCover.cover[vpid] : null; A[16] = AR ? AR.off : null; A[17] = AR ? AR.tiles : null;
    A[18] = AD.flag; A[19] = AD.blk; A[20] = V; A[21] = L; A[22] = jOk ? J.flag : null; A[23] = jOk ? J.list : null;
    A[24] = cloud ? _cloudTileList : null; A[25] = due; A[26] = _plc.hdr;
    A[27] = T.rh; A[28] = T.freeRows; A[29] = _plcCols(T); A[30] = T.mTok; A[31] = T.c_type.data; A[32] = ut ? ut.data : null;
    P[0] = gx; P[1] = gy; P[2] = GRID_W; P[3] = GRID_H; P[4] = playerId; P[5] = ct; P[6] = _stRallyIx.get(C) || 0; P[7] = _stStatusIx.get(C) || 0;
    P[8] = C.prototype._stCode; P[9] = ty; P[10] = typ; P[11] = utyp; P[12] = stackTarget;
    P[13] = (ignore ? 1 : 0) | (auto ? 2 : 0) | (build ? 4 : 0) | (contested ? 8 : 0) | (cloud ? 16 : 0) | (laser ? 32 : 0) | (C === Tower ? 64 : 0)
        | (C !== Tower && C !== FloorItem ? 128 : 0) | (C === _structClasses().ResearchSpawner ? 256 : 0);
    P[14] = gameTime; P[15] = getPlayerStructureLimit(); P[16] = playerStructureCount(playerId);
    P[17] = SNAP_REGION_TILES; P[18] = ST.rw; P[19] = AD.flag.length; P[20] = V.np; P[21] = _WORKER_WORK_TYPES.length; P[22] = V.rw; P[23] = V.rh;
    P[24] = WORKER_WORK_REGION_TILES; P[25] = _teLogEnd; P[26] = L.length; P[27] = _stLabCt(); P[28] = cloud ? _cloudTileN : 0; P[29] = TYPE_WALL;
    P[30] = T.c_type.data.BYTES_PER_ELEMENT; P[31] = ut ? ut.data.BYTES_PER_ELEMENT : 1;
    P[32] = coverOk || ignore ? 1 : isTileActuallyVisibleToPlayer(vpid, gx, gy) ? 1 : 0; P[33] = J.n; P[34] = due ? due.length : 0; P[35] = MAX_THING_LEVEL;
    simRustDirect('k_struct_place', A, P);
    const H = _plc.hdr, res = H[0];
    if (res === 0) return false;
    if (res === 2) {
        // The same structure there: its stacks up to the order's, written by the kernel (manual stacking orders more
        // than one); here the events: the adjacency marks' counters, its derived overrides (rare), its upkeep bin,
        // its build progress (the batch's progress op), presentation.
        if (H[11]) {
            const AD = _adjacencyDirtyTiles;
            if (H[2] > 0) { if (AD.n === 0 || H[4] < AD.min) AD.min = H[4]; AD.n += H[2]; AD.sum = (AD.sum + H[3]) | 0; }
            recalculateAdjacency();
            const r = H[1], e = structRowObj(T, r);
            for (const name of T.derived) { const m = T.unique[name]; if (m.size && m.has(r)) { _sDerivedReconcile(T, e); break; } }
            const pos = _plc.pos; pos.gx = gx; pos.gy = gy;
            upkeepThingDirty(pos);
            refreshThingProgressState(e);
            if (typeof window !== 'undefined' && typeof document !== 'undefined') updateItemTextCache(e);
            if (typeof simPresentTileDirty === 'function') simPresentTileDirty(gx, gy);
            bumpTileOccupancyVersion();
        }
        if (C === Tower) _markCombinedBgTileDirty(gx, gy, 0, true);
        if (playerId === localPlayerId && !silent) playSound('place', gx * TILE + 16, gy * TILE + 16);
        return true;
    }
    // Placed: the counters of the batch, then the events.
    const r = H[1];
    if (r >= T.jsN) _sJsRoom(T, r + 1);
    if (H[8] >= 0) { structCountByOwner[H[8]]++; if (H[9]) structCellCountByOwner[H[8]]++; if (H[10]) structLabCount[H[8]]++; }
    _teLogEnd = H[6]; _teLogBase = Math.max(0, _teLogEnd - L.length);
    J.n = H[7];
    if (H[2] > 0) { if (AD.n === 0 || H[4] < AD.min) AD.min = H[4]; AD.n += H[2]; AD.sum = (AD.sum + H[3]) | 0; }
    _adjacencyNeedsRecalc = true;
    V.sum = (V.sum + H[5]) | 0;
    _tileEntityVersion++;
    if (tileEntityRef && tileEntityRef[gy]) { tileEntityType[gy][gx] = TILE_ENTITY_NONE; tileEntityRef[gy][gx] = null; }
    const kind = _STL_KIND[ct];
    if (kind >= 0) _stlBump(kind);
    if (C === Barrack) barracksChanged(); else if (kind === 2) collectorSpawnersChanged();
    simMoveTileEntityChanged(gx, gy);
    const pos = _plc.pos; pos.gx = gx; pos.gy = gy;
    if (C === Tower) {
        // (Its lists: a laser's and a cloud's by its object; a laser's lines, as its constructor's check marked them.)
        if (laser || cloud) towerJoinedOrLeft(structRowObj(T, r)); else towersVersion++;
        if (laser) laserLinesTouch(pos);
        _markCombinedBgTileDirty(gx, gy, 0, true);
        markLaserConnectionsDirty(gx, gy);
    }
    // (Its stacks ordered at once: its upkeep bin looked at again.)
    if (stackTarget > 1) upkeepThingDirty(pos);
    // (Its level label: the page's own simulation only; a worker's page draws from its views.)
    if (typeof window !== 'undefined' && typeof document !== 'undefined') updateItemTextCache(structRowObj(T, r));
    _bumpPathTopologyVersion();
    if (playerId === localPlayerId && !silent) playSound('place', gx * TILE + 16, gy * TILE + 16);
    return true;
}

// Structures destroyed (world model W5): the tiles in list[0..n) (a heap
// Int32Array: the hit kernels' dead lists), in its order; deadOnly: only those
// out of energy. The tables' side (the per-tile structure table, cells, walls
// becoming ground, adjacency marks, work versions, the journal, the movement
// kernel's codes, trap marks) by one kernel over the batch (dst.rs
// k_struct_destroy, which also retires the rows: _sRowQueueInsert, _stT);
// here only the objects' lists (from the rows the kernel hands back), the
// events of systems not yet kernels (walls, walk classes, reservations) and
// presentation, then once a batch the versions and checks.
const _dst = { cap: 0, tiles: null, inp: null, rows: null, hdr: null, walls: null, resv: null, ocnt: null, one: null, tabs: [], args: [], P: new Float64Array(32) };
function _dstRoom(n) {
    const D = _dst;
    if (D.cap < n || !simHeapHas(D.tiles)) {
        const cap = Math.max(1024, n * 2);
        D.tiles = simSharedArray(Int32Array, cap); D.inp = simSharedArray(Int32Array, cap); D.rows = simSharedArray(Int32Array, cap * 2); D.walls = simSharedArray(Int32Array, cap);
        D.resv = simSharedArray(Int32Array, cap * 2 * _WORKER_TARGET_LOAD_TYPE_COUNT);
        D.hdr = simSharedArray(Int32Array, 16); D.ocnt = simSharedArray(Int32Array, 256); D.one = simSharedArray(Int32Array, 1);
        D.cap = cap;
    }
    return D;
}
// (quiet: floor items cleared, the status tick's: no explosion or sound, no
// route or win changes.)
function structDestroyTiles(list, n, deadOnly = false, quiet = false) {
    if (!(n > 0)) return 0;
    const D = _dstRoom(n), T = _ST;
    if (T.n !== GRID_W * GRID_H || !T.ctab) return 0;
    if (!simHeapHas(T.code)) structTablesRehome();
    let inp = list;
    if (!simHeapHas(list)) {
        for (let i = 0; i < Math.min(n, list.length); i++) D.inp[i] = list[i];
        inp = D.inp;
    }
    const AD = _adjacencyDirtyTiles; AD.room(GRID_W * GRID_H);
    const V = _workerWorkTable(), L = _teLogRoom();
    const mvOk = !!_simMoveStruct && !!_simMoveStructBlocks && _simMoveStructP === spatialUnitsComplexPlayerCount && _simMoveStructC === spatialBlockCols && _simMoveStructW === GRID_W && _simMoveStructH === GRID_H;
    const trapOk = !!_trap.dirty && simHeapHas(_trap.dirty);
    const P = D.P;
    P[0] = n; P[1] = GRID_W; P[2] = GRID_H; P[3] = SNAP_REGION_TILES; P[4] = T.rw; P[5] = TYPE_WALL; P[6] = TYPE_FLOOR; P[7] = AD.flag.length;
    P[8] = V.np; P[9] = _WORKER_WORK_TYPES.length; P[10] = V.rw; P[11] = V.rh; P[12] = WORKER_WORK_REGION_TILES; P[13] = _teLogEnd;
    P[14] = spatialUnitsComplexPlayerCount; P[15] = spatialBlockCols; P[16] = SPATIAL_BLOCK_SIZE * CHUNK_SIZE; P[17] = trapOk ? (_trap.all ? -1 : _trap.nd) : -1;
    P[18] = _WORKER_TARGET_LOAD_TYPE_COUNT; P[19] = n * _WORKER_TARGET_LOAD_TYPE_COUNT; P[20] = L.length; P[21] = trapOk ? _trap.dirty.length : 0;
    structRallyClasses();
    P[0] = n; P[22] = gameTime; P[23] = deadOnly ? 1 : 0; P[24] = _stAllCls.length; P[25] = _stLabCt();
    const resvOk = simHeapHas(workerReservedTiles) && workerReservedTiles.length === GRID_W * GRID_H * _WORKER_TARGET_LOAD_TYPE_COUNT;
    const A = D.args;
    A[0] = inp; A[1] = T.code; A[2] = T.own; A[3] = T.uc; A[4] = T.val;
    A[5] = T.tim; A[6] = T.brain; A[7] = T.rtab; A[8] = T.stab; A[9] = T.rrow;
    A[10] = T.ctab; A[11] = T.rcnt; A[12] = T.cnt; A[13] = cellType; A[14] = cellOwner;
    A[15] = AD.flag; A[16] = AD.blk; A[17] = V; A[18] = L;
    A[19] = mvOk ? _simMoveStruct : null; A[20] = mvOk ? _simStructCls : null;
    A[21] = mvOk ? _simMoveStructBlocks : null; A[22] = trapOk ? _trap.dirty : null;
    A[23] = resvOk ? workerReservedTiles : null;
    A[24] = D.hdr; A[25] = D.walls; A[26] = D.resv; A[27] = D.ocnt; A[28] = D.rows; A[29] = D.tiles;
    _dstClassArgs(D, 30);
    // (It writes mv.struct / mv.scls: unit.js _simMoveStructVer.)
    if (mvOk) _simMoveStructVer = (_simMoveStructVer + 1) | 0;
    simRustDirect('k_struct_destroy', A, P);
    const H = D.hdr, m = H[8];
    if (m === 0) return 0;
    structRowStats.retired += H[9];
    // The lists are views of the table (structListView): their versions;
    // a tower's cloud / laser lists by its object.
    let adj = false, kinds = 0;
    for (let i = 0; i < m; i++) {
        const ct = D.rows[2 * i], k = _STL_KIND[ct], t = D.tiles[i], gx = t % GRID_W;
        if (k >= 0) { kinds |= 1 << k; adj = adj || k <= 1; }
        // (The table rows are cleared already: the tile journaled for the collectors' groups, data_state.js _wsjMark.)
        _wsjMark(t);
        if (k === 0) { const Tb = D.tabs[ct], e = Tb ? structRowObj(Tb, D.rows[2 * i + 1]) : null; if (e && (e.type === 'laser' || (e.baseStats && e.baseStats.isCloud))) towerJoinedOrLeft(e); }
    }
    for (let k = 0; k < 3; k++) if (kinds & (1 << k)) _stlBump(k);
    // The batch's counters.
    _tileEntityVersion++;
    _teLogEnd = H[6]; _teLogBase = Math.max(0, _teLogEnd - L.length);
    V.sum = (V.sum + H[4]) | 0;
    if (H[1] > 0) { if (AD.n === 0 || H[3] < AD.min) AD.min = H[3]; AD.n += H[1]; AD.sum = (AD.sum + H[2]) | 0; }
    _adjacencyNeedsRecalc = true;
    if (trapOk) { if (H[5] < 0) _trap.all = true; else _trap.nd = H[5]; }
    for (let o = 0; o < 64; o++) { if (D.ocnt[o]) structCountByOwner[o] += D.ocnt[o]; if (D.ocnt[64 + o]) structLabCount[o] += D.ocnt[64 + o]; if (D.ocnt[128 + o]) structLabBuilt[o] += D.ocnt[128 + o]; if (D.ocnt[192 + o]) structCellCountByOwner[o] += D.ocnt[192 + o]; }
    // Events of the systems that are not tables yet.
    for (let r = 0, nr = H[7]; r < nr; r++) {
        const slot = D.resv[r * 2], u = workerReservedAt(slot);
        if (u) u._workerReservedTileIndex = -1;
        workerReservedSet(slot, null);
    }
    // (The walk tables in one batch: unit.js simTileChangesFlush.)
    for (let i = 0; i < m; i++) _tchAdd(D.tiles[i], 1);
    for (let i = 0, nw = H[0]; i < nw; i++) { const t = D.walls[i], gx = t % GRID_W; simMoveTileTypeChanged(gx, (t - gx) / GRID_W, true); }
    simTileChangesFlush();
    for (let i = 0; i < m; i++) {
        const t = D.tiles[i], gx = t % GRID_W, gy = (t - gx) / GRID_W;
        _markCombinedBgTileDirty(gx, gy, 0, D.rows[2 * i] === 1);
        if (quiet) continue;
        const x = gx * TILE + TILE * 0.5, y = gy * TILE + TILE * 0.5;
        createExplosion(x, y, '#f44', 10);
        playSound('building_destroyed', x, y);
    }
    if (adj || quiet) recalculateAdjacency();
    if (quiet) return m;
    // A freed tile: walls, builder passage and routes change.
    _bumpPathTopologyVersion();
    // (Once a tick, at its end: a scan of the assets per destroyed building
    // was O(buildings) each.)
    if (typeof _inGameTick !== 'undefined' && _inGameTick) _winCheckDue = true; else checkWinCondition();
    return m;
}
// The class tables' retire queues, _stT and energy columns (dst.rs: seven
// arrays a class, by ctab), in the heap; D.tabs[ctab] the table.
function _dstClassArgs(D, offset) {
    const A = D.args;
    for (let j = 0; j < _stAllCls.length; j++) {
        const T = _stAllCls[j] ? _sTables.get(_stAllCls[j]) : null;
        D.tabs[j + 1] = T || null;
        if (T && !_sColsInHeap(T)) _sTableGrow(T, T.cap);
        const ok = T && simHeapHas(T.ret) && simHeapHas(T.qhdr) && simHeapHas(T.c__stT);
        A[offset++] = ok ? T.ret : null;
        A[offset++] = ok ? T.rt : null;
        A[offset++] = ok ? T.rp : null;
        A[offset++] = ok ? T.rn : null;
        A[offset++] = ok ? T.qhdr : null;
        A[offset++] = ok ? T.c__stT : null;
        A[offset++] = ok && T.c__en && simHeapHas(T.c__en) ? T.c__en : null;
    }
    A.length = offset;
}
// A list for callers that gather tiles (not the batch's own).
let _dstExt = null;
function structDestroyList(n) {
    if (!_dstExt || _dstExt.length < n || !simHeapHas(_dstExt)) _dstExt = simSharedArray(Int32Array, Math.max(256, n * 2));
    return _dstExt;
}
function destroyBuilding(building) {
    if (!building || !(building._stT >= 0)) return;
    const D = _dstRoom(1);
    D.one[0] = building._stT;
    structDestroyTiles(D.one, 1);
}
let _winCheckDue = false;


// ============================================================
// ITEM STATS
// ============================================================
function getUpgrademaxEnergy(item, nextLevel) {
    if (item.type === 'barrack' || (item.type && item.type.startsWith('barrack'))) {
        let bType = item.unitType ? ('barrack_' + item.unitType) : 'barrack_norm';
        return calculateItemStats(bType, nextLevel, item.owner).maxEnergy;
    }
    if (item.type === 'spawner' || item.type === 'astar_spawner' || item.type === 'salvager' || item.type === 'builder_spawner' || item.type === 'healer_spawner' || item.type === 'research') return calculateItemStats(item.type, nextLevel, item.owner).maxEnergy;
    if (item instanceof Tower) return calculateItemStats(item.type, nextLevel, item.owner).maxEnergy;
    return calculateItemStats(item.type || 'farm', nextLevel, item.owner).maxEnergy;
}

function getThingResearchBuildingKey(item) {
    if (!item || !item.type) return '';
    if (item.type === 'barrack') return `barrack_${item.unitType || 'norm'}`;
    return String(item.type || '');
}

function getThingResearchedMaxLevel(item) {
    if (!item) return Math.max(1, MAX_THING_LEVEL);
    let key = getThingResearchBuildingKey(item);
    if (!key) return Math.max(1, MAX_THING_LEVEL);
    let owner = Number.isFinite(item.owner) ? Math.floor(item.owner) : -1;
    if (owner < 0 || typeof getPlayerResearchLevel !== 'function') return 1;
    let researchedLevel = Math.max(0, Math.floor(getPlayerResearchLevel(owner, 'building', key, 'maxLevel') || 0));
    return Math.max(1, Math.min(MAX_THING_LEVEL, 1 + Math.round(researchedLevel * (MAX_THING_LEVEL - 1) / Math.max(1, MAX_RESEARCH_LEVEL))));
}

// An upgrade to level nextLevel begun: the structures' progress kernel
// (wai.rs p_begin: its flags, target maximum energy, energy).
function beginUpgradeProgress(item, nextLevel) {
    if (!item) return;
    structProgressOps(item, 5, Math.floor(Number(nextLevel) || 1));
}

function getDisplayLevel(item) {
    if (!item) return 1;
    if (item.underConstruction) return 0;
    if (item.effectiveLevel !== undefined) return clampThingLevel(item.effectiveLevel);
    if (item.level !== undefined) return clampThingLevel(item.level);
    return stackCountToLevel(item.stacks || 1);
}

function getRequiredStacksForLevel(level) {
    let lvl = Math.max(1, clampThingLevel(Math.floor(Number(level) || 1)));
    return Math.max(1, Math.round(detPow(2, lvl - 1)));
}

function getThingStackedStacks(item) {
    if (!item) return 1;
    return Math.max(1, Math.floor(Number(item.stacks) || 1));
}

function getThingManualStacks(item) {
    if (!item) return 1;
    let stacked = getThingStackedStacks(item);
    let manual = Number.isFinite(item.manualStacks) ? Math.floor(item.manualStacks) : stacked;
    return Math.max(stacked, Math.max(1, manual));
}

function getThingRemainingStacks(item) {
    return Math.max(0, getThingManualStacks(item) - getThingStackedStacks(item));
}

function getThingStackingProgressRatio(item) {
    let stacked = getThingStackedStacks(item);
    let total = getThingManualStacks(item);
    if (total <= 0) return 1;
    let stackCost = getThingStackingEnergyCost(item);
    let partial = 0;
    if (stackCost > 0) {
        let work = Math.max(0, Number(item && item.stackingWorkDone) || 0);
        partial = Math.max(0, Math.min(1, work / stackCost));
    }
    let progressStacks = Math.min(total, stacked + partial);
    return Math.max(0, Math.min(1, progressStacks / total));
}

function getThingStackingRemainingEnergy(item) {
    if (!item) return 0;
    let remainingStacks = getThingRemainingStacks(item);
    if (remainingStacks <= 0) return 0;
    let stackCost = getThingStackingEnergyCost(item);
    let done = Math.max(0, Number(item.stackingWorkDone) || 0);
    return Math.max(0, remainingStacks * stackCost - done);
}

function getThingStackingEnergyCost(item) {
    if (!item) return 1;
    let baseEnergy = getUpgrademaxEnergy(item, 1);
    if (!Number.isFinite(baseEnergy) || baseEnergy <= 0) baseEnergy = item.maxEnergy || 1;
    return Math.max(1, Math.floor(baseEnergy));
}

// Its stacks, stacking or an upgrade begun, the builders' reservation of it
// let go when nothing is left to build (wai.rs p_refresh).
function refreshThingProgressState(item) {
    if (!item) return;
    structProgressOps(item, 4, 0);
}
// Structure item's progress op (wai.rs p_op: 0 construction done, 1
// upgraded to level v, 2 stacked, 3 maxEnergy v, 4 its state again, 5 an
// upgrade to level v begun) on its class columns: the worker kernel's mode 2,
// the same functions its builders use. Hooks of systems not yet tables are
// the callers'.
function structProgressOps(item, op, v) {
    const t = item._stT;
    if (!(t >= 0) || item._stMine) return;
    // (A tick's commands: listed, run together at their end, structProgressFlush.)
    if (_structProgBatch.on) {
        const B = _structProgBatch;
        if (3 * (B.n + 1) > B.L.length) { const g = new Int32Array(Math.max(3 * 1024, B.L.length * 2)); g.set(B.L); B.L = g; }
        B.L[3 * B.n] = t; B.L[3 * B.n + 1] = op; B.L[3 * B.n + 2] = v | 0; B.n++;
        return;
    }
    const L = _waiArr('progOps', Int32Array, 3);
    L[0] = t; L[1] = op; L[2] = v | 0;
    playerResourceBatchBegin();
    try { waiRun(L, 1, null, 2); } finally { playerResourceBatchEnd(); }
}
// Progress ops collected while on (main.js processActions: a burst's toggles
// were a worker kernel pass each, ~150 us), then run in one pass, in order.
const _structProgBatch = { on: false, n: 0, L: new Int32Array(3 * 1024) };
// (Ops [tile, op, v] x n, from a kernel: listed while on, else run now.)
function structProgressOpsList(L, n) {
    if (!(n > 0)) return;
    const B = _structProgBatch;
    if (B.on) {
        if (3 * (B.n + n) > B.L.length) { const g = new Int32Array(Math.max(3 * (B.n + n), B.L.length * 2)); g.set(B.L); B.L = g; }
        B.L.set(L.subarray(0, 3 * n), 3 * B.n); B.n += n;
        return;
    }
    const W = _waiArr('progOps', Int32Array, 3 * n);
    W.set(L.subarray(0, 3 * n));
    playerResourceBatchBegin();
    try { waiRun(W, n, null, 2); } finally { playerResourceBatchEnd(); }
}
function structProgressBatchBegin() { _structProgBatch.on = true; _structProgBatch.n = 0; }
function structProgressFlush() {
    const B = _structProgBatch;
    B.on = false;
    if (!B.n) return;
    const n = B.n, L = _waiArr('progOps', Int32Array, 3 * n);
    L.set(B.L.subarray(0, 3 * n));
    B.n = 0;
    playerResourceBatchBegin();
    try { waiRun(L, n, null, 2); } finally { playerResourceBatchEnd(); }
}

// (Stacks ordered on a standing structure: the placement kernel, plc.rs k_struct_place.)


function getThingBaseLevel(item, fallback = 1) {
    if (!item) return Math.max(1, clampThingLevel(fallback));
    if (Number.isFinite(item.level)) return Math.max(1, clampThingLevel(item.level));
    if (Number.isFinite(item.stacks)) return stackCountToLevel(item.stacks || 1);
    return Math.max(1, clampThingLevel(fallback));
}

function getThingEffectiveLevel(item, fallback = 1) {
    if (!item) return Math.max(1, clampThingLevel(fallback));
    if (Number.isFinite(item.effectiveLevel)) return Math.max(1, clampThingLevel(item.effectiveLevel));
    return getThingBaseLevel(item, fallback);
}

function getThingPotentialLevel(item, fallback = 1) {
    let lvl = getThingEffectiveLevel(item, fallback);
    if (!item) return lvl;
    if (Number.isFinite(item.potentialEffectiveLevel)) lvl = Math.max(lvl, Math.max(1, clampThingLevel(item.potentialEffectiveLevel)));
    if (Number.isFinite(item.level)) lvl = Math.max(lvl, Math.max(1, clampThingLevel(item.level)));
    if (Number.isFinite(item.stacks)) lvl = Math.max(lvl, stackCountToLevel(item.stacks || 1));
    if (Number.isFinite(item.manualStacks)) lvl = Math.max(lvl, stackCountToLevel(item.manualStacks || 1));
    return lvl;
}

function getUnitBaseLevel(unit, fallback = 1) {
    if (!unit) return Math.max(1, clampThingLevel(fallback));
    if (Number.isFinite(unit.unitLevel)) return Math.max(1, clampThingLevel(unit.unitLevel));
    if (Number.isFinite(unit.baseLevel)) return Math.max(1, clampThingLevel(unit.baseLevel));
    if (Number.isFinite(unit.stackCount)) return stackCountToLevel(unit.stackCount || 1);
    return Math.max(1, clampThingLevel(fallback));
}

function getUnitEffectiveLevel(unit, fallback = 1) {
    if (!unit) return Math.max(1, clampThingLevel(fallback));
    if (Number.isFinite(unit.effectiveLevel)) return Math.max(1, clampThingLevel(unit.effectiveLevel));
    return getUnitBaseLevel(unit, fallback);
}

function getConfiguredMaxPop() {
    return Math.max(1, Math.floor(CONFIG_MAX_POP || 200));
}

function getHousePopCapContribution(ownerId, level) {
    let lvl = Math.max(1, clampThingLevel(Math.floor(Number(level) || 1)));
    let mapped = getBuildingStatForOwner(ownerId, 'house', lvl, 'popCap');
    if (Number.isFinite(mapped)) return Math.max(1, Math.floor(mapped));
    return Math.max(1, Math.floor(detPow(1.6, lvl)));
}

function recomputePlayerPopCaps() {
    let cfgCap = getConfiguredMaxPop();
    if (_popCapScratchByOwner.length !== players.length) _popCapScratchByOwner = new Int32Array(players.length);
    else _popCapScratchByOwner.fill(0);
    let popByOwner = _popCapScratchByOwner;

    // The houses: the buildings' bins (main.js _upkBuildingsStep: by owner,
    // type and level, kept from placements, removals, construction and
    // upgrades), each house bin counted once (integer sums).
    if (typeof _upkBuildingsStep === 'function') {
        const B = _upkBuildingsStep();
        for (let b = 0; b < B.n; b++) {
            const c = B.cnt[b], owner = B.owner[b];
            if (!c || B.type[b] !== 'house' || owner >= players.length) continue;
            popByOwner[owner] += c * getHousePopCapContribution(owner, B.lvl[b]);
        }
    } else for (let item of (typeof _cellItemsOfType === 'function' ? _cellItemsOfType('house') : getCellItemsRowMajor())) {
        let cell = grid[item.gy] && grid[item.gy][item.gx];
        if (!cell || cellItemGet(cell) !== item || item.type !== 'house') continue;
        let owner = cellOwner[(cell) - 1];
        if (owner < 0 || owner >= players.length) continue;
        if (item.energy <= 0 || item.underConstruction) continue;
        let level = Math.max(1, Math.floor(getThingBaseLevel(item) || 1));
        popByOwner[owner] += getHousePopCapContribution(owner, level);
    }

    for (let pid = 0; pid < players.length; pid++) {
        playerPopCaps[pid] = Math.min(cfgCap, popByOwner[pid] || 0);
    }
}


function getEntityVisibilityRangeArea(e) {
    if (!e) return null;
    if (e.preComputed && Number.isFinite(e.preComputed.visionRangeArea)) return e.preComputed.visionRangeArea;
    if (e.currentStats && Number.isFinite(e.currentStats.visionRangeArea)) return e.currentStats.visionRangeArea;
    if (e.basePreComputed && Number.isFinite(e.basePreComputed.visionRangeArea)) return e.basePreComputed.visionRangeArea;
    if (e.currentStats && Number.isFinite(e.currentStats.visionRange)) return e.currentStats.visionRange;
    if (e.preComputed && Number.isFinite(e.preComputed.visionRange)) return Number(e.preComputed.visionRange) / AREA_UNIT_TILE_EQUIVALENT;
    if (e.basePreComputed && Number.isFinite(e.basePreComputed.visionRange)) return Number(e.basePreComputed.visionRange) / AREA_UNIT_TILE_EQUIVALENT;
    return null;
}

function getEntityVisibilityRangeTiles(e) {
    let area = getEntityVisibilityRangeArea(e);
    return Number.isFinite(area) ? areaStepsVisionTiles(areaSteps(area)) : null;
}

function getEntityStatsCalcType(e) {
    if (!e) return '';
    if (e.type === 'barrack' && e.unitType) return 'barrack_' + e.unitType;
    return e.type || '';
}

function getEntityBaseVisibilityRangeArea(e) {
    if (!e) return null;
    if (e.basePreComputed && Number.isFinite(e.basePreComputed.visionRangeArea)) return e.basePreComputed.visionRangeArea;
    let statsType = getEntityStatsCalcType(e);
    let baseLevel = getThingBaseLevel(e, stackCountToLevel((e.stacks || 1)));
    if (statsType) {
        let s = calculateItemStats(statsType, baseLevel, e.owner);
        if (s && Number.isFinite(s.visionRange)) return s.visionRange;
        if (typeof getBuildingStatForOwner === 'function') {
            let statVision = Number(getBuildingStatForOwner(e.owner, statsType, baseLevel, 'visionRange'));
            if (Number.isFinite(statVision)) return statVision;
        }
        let defVision = Number(BASE_CARD_TYPES && BASE_CARD_TYPES[statsType] && BASE_CARD_TYPES[statsType].visionRange);
        if (Number.isFinite(defVision)) return defVision;
    }
    return getEntityVisibilityRangeArea(e);
}

function getEntityBaseVisibilityRangeTiles(e) {
    let area = getEntityBaseVisibilityRangeArea(e);
    return Number.isFinite(area) ? areaStepsVisionTiles(areaSteps(area)) : null;
}

function getEntityEffectiveVisibilityRangeArea(e) {
    if (!e) return null;
    if (e.preComputedEffective && Number.isFinite(e.preComputedEffective.visionRangeArea)) return e.preComputedEffective.visionRangeArea;
    if (e.preComputedEffective && Number.isFinite(e.preComputedEffective.visionRange)) {
        return e.preComputedEffective.visionRange / (e.unitType && !e.type ? AREA_UNIT_TILE_EQUIVALENT : 1);
    }
    if (!e.type && e.preComputed && Number.isFinite(e.preComputed.visionRangeArea)) return e.preComputed.visionRangeArea;
    let statsType = getEntityStatsCalcType(e);
    let baseLevel = getThingBaseLevel(e, stackCountToLevel((e.stacks || 1)));
    let effLevel = getThingEffectiveLevel(e, baseLevel);
    if (statsType) {
        let s = calculateItemStats(statsType, effLevel, e.owner);
        if (s && Number.isFinite(s.visionRange)) return s.visionRange;
        if (typeof getBuildingStatForOwner === 'function') {
            let statVision = Number(getBuildingStatForOwner(e.owner, statsType, effLevel, 'visionRange'));
            if (Number.isFinite(statVision)) return statVision;
        }
        let defVision = Number(BASE_CARD_TYPES && BASE_CARD_TYPES[statsType] && BASE_CARD_TYPES[statsType].visionRange);
        if (Number.isFinite(defVision)) return defVision;
    }
    return getEntityVisibilityRangeArea(e);
}

function getEntityEffectiveVisibilityRangeTiles(e) {
    let area = getEntityEffectiveVisibilityRangeArea(e);
    return Number.isFinite(area) ? areaStepsVisionTiles(areaSteps(area)) : null;
}

function getEntityBaseEnergyMax(e) {
    if (!e) return 0;
    if (e.basePreComputed && Number.isFinite(e.basePreComputed.maxEnergy)) {
        return Math.max(1, Math.floor(e.basePreComputed.maxEnergy));
    }
    if (e.preComputedBase && Number.isFinite(e.preComputedBase.maxEnergy)) {
        return Math.max(1, Math.floor(e.preComputedBase.maxEnergy));
    }
    let statsType = getEntityStatsCalcType(e);
    let baseLevel = getThingBaseLevel(e, stackCountToLevel((e.stacks || 1)));
    if (statsType) {
        let s = calculateItemStats(statsType, baseLevel, e.owner);
        if (s && Number.isFinite(s.maxEnergy)) return Math.max(1, Math.floor(s.maxEnergy));
    }
    return 1;
}

function getEntityEffectiveEnergyMax(e) {
    if (!e) return 0;
    if (e.preComputedEffective && Number.isFinite(e.preComputedEffective.maxEnergy)) {
        return Math.max(1, Math.floor(e.preComputedEffective.maxEnergy));
    }
    if (e.preComputed && Number.isFinite(e.preComputed.maxEnergy)) {
        return Math.max(1, Math.floor(e.preComputed.maxEnergy));
    }
    if (e.currentStats && Number.isFinite(e.currentStats.maxEnergy)) {
        return Math.max(1, Math.floor(e.currentStats.maxEnergy));
    }
    let statsType = getEntityStatsCalcType(e);
    let baseLevel = getThingBaseLevel(e, stackCountToLevel((e.stacks || 1)));
    let effLevel = getThingEffectiveLevel(e, baseLevel);
    if (statsType) {
        let s = calculateItemStats(statsType, effLevel, e.owner);
        if (s && Number.isFinite(s.maxEnergy)) return Math.max(1, Math.floor(s.maxEnergy));
    }
    return Math.max(1, getEntityBaseEnergyMax(e));
}

function getEntityPotentialEnergyMax(e) {
    if (!e) return 0;
    if (e.preComputedPotential && Number.isFinite(e.preComputedPotential.maxEnergy)) {
        return Math.max(1, Math.floor(e.preComputedPotential.maxEnergy));
    }
    let statsType = getEntityStatsCalcType(e);
    let baseLevel = getThingBaseLevel(e, stackCountToLevel((e.stacks || 1)));
    let potentialLevel = getThingPotentialLevel(e, getThingEffectiveLevel(e, baseLevel));
    if (statsType) {
        let s = calculateItemStats(statsType, potentialLevel, e.owner);
        if (s && Number.isFinite(s.maxEnergy)) return Math.max(1, Math.floor(s.maxEnergy));
    }
    return Math.max(1, getEntityEffectiveEnergyMax(e));
}

function getUnitRenderActionRangeArea(u) {
    if (!u) return 0;
    if (u.workerType === 'collector' || u.workerType === 'astar_collector' || u.workerType === 'salvager' || u.workerType === 'builder' || u.workerType === 'healer' || u.workerType === 'researcher') {
        return (24 / TILE) / AREA_UNIT_TILE_EQUIVALENT;
    }
    return Math.max(0, Number(u.preComputed && u.preComputed.attackRangeArea) || 0);
}

function getUnitRenderActionRangePx(u) {
    let area = getUnitRenderActionRangeArea(u);
    return area > 0 ? (Number(area) * AREA_UNIT_TILE_EQUIVALENT * TILE) : 0;
}

function getAreaRangeCellsAtWorld(wx, wy, rangeArea) {
    let sources = getSourceAreaIdsAtWorld(wx, wy);
    if (sources.length === 0) return [];
    // Coordinate records belong only to the canvas overlay boundary.
    return Array.from(getGridCellsWithinDistanceOfSources(sources, Math.floor(Math.max(0, Number(rangeArea) || 0))), t => ({ x: t % GRID_W, y: Math.floor(t / GRID_W) }));
}

// A structure's tile wall follows its construction: wall-type things
// (towers, clouds: BASE_CARD_TYPES target 'wall') block their tile only once
// built; under construction any unit walks over them, as over the floor
// things (which never block). The grid type is what every walk check reads
// (the movement kernel's walls, the navigation, A*); a tile turning into a
// wall pushes whoever stands on it off (unit.js _simWallPushOut).
function structureWallSync(item) {
    if (!item || !(typeof Tower === 'function' && item instanceof Tower)) return;
    const gx = item.gx, gy = item.gy;
    if (!(gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H) || getTileEntityRef(gx, gy) !== item) return;
    const cell = grid[gy][gx], want = item.underConstruction ? TYPE_FLOOR : TYPE_WALL;
    if (cellType[(cell) - 1] === want) return;
    cellType[(cell) - 1] = want;
    simMoveTileTypeChanged(gx, gy);
    // (Indexes kept from the tile journal see it: the laser beam map's
    // blocking walls, tower.js laserBeamsTick.)
    if (typeof noteTileEntityChanged === 'function') noteTileEntityChanged(gx, gy);
    _markCombinedBgTileDirty(gx, gy, 0, true);
    if (typeof markLaserConnectionsDirty === 'function') markLaserConnectionsDirty(gx, gy);
}

// Construction done: its state by the progress kernel (wai.rs p_complete:
// built, levels at least 1, its progress state), then the hooks.
function markConstructionComplete(item) {
    if (!item) return;
    structProgressOps(item, 0, 0);
    structCompleteHooks(item);
    recalculateAdjacency();
}
// What a completion tells the systems that are not tables yet (the worker
// kernel's completions run these after its pass, worker.js _waiBuilt).
function structCompleteHooks(item) {
    structureWallSync(item);
    // Built: it joins its group (under construction it had no adjacency
    // signature), so its tile and neighbours seed the next flood: the whole
    // group's size and effective levels counted again. (The caller runs
    // recalculateAdjacency once.)
    _requestAdjacencyRecalcForThing(item, 1);
    // (Its hammer off at the next tick: presentation only.)
    if (typeof simPresentTileDirty === 'function') simPresentTileDirty(item.gx, item.gy);
    if (item.updateTextCache) item.updateTextCache();
    else updateItemTextCache(item);
    // Built: it sees from now (visibility coverage).
    if (typeof visCoverOnBuildingChanged === 'function') visCoverOnBuildingChanged(item);
    if (typeof workSiteBuilt === 'function') workSiteBuilt(item);
    // (A trap working from now: the movement kernel's trap table.)
    if (typeof simTrapDirty === 'function' && Number.isFinite(item.gx)) simTrapDirty(item.gx, item.gy);
    if (typeof upkeepThingDirty === 'function') upkeepThingDirty(item);
    if (typeof spawnerProductionChanged === 'function' && hasSpawnQueue(item)) spawnerProductionChanged(item);
    if (typeof Tower === 'function' && item instanceof Tower) {
        item.laserCheck();
        // (Built: the due kernel looks at it again; the worker kernel wrote st.uc itself, wai.rs p_complete.)
        if (typeof towerDueReset === 'function') towerDueReset(item._sr);
    }
}

function isAutoUpgradeEnabled(item) {
    return item && item.autoUpgradeEnabled !== false;
}

function isBuildEnabled(item) {
    return item && item.buildEnabled !== false;
}

function isAutoStackEnabled(item) {
    return item && item.autoStackEnabled !== false;
}

function isQueueEnabled(item) {
    return item && item.queueEnabled !== false;
}

function isAutoResearchEnabled(item) {
    if (!item || item.type !== 'research') return true;
    return item.autoResearchEnabled !== false;
}


function getLevelLabelText(item) {
    if (!item) return 'L1';
    // A structure view (sim_frame_world.js): the simulation's label.
    if (item._structView) return item._labelText();
    let currentLevel = item.underConstruction
        ? 0
        : Math.max(1, Math.floor(getThingBaseLevel(item) || 1));
    let effectiveLevel = item.underConstruction
        ? Math.max(0, Math.floor(getThingEffectiveLevel(item, currentLevel || 1) || 0))
        : Math.max(1, Math.floor(getThingEffectiveLevel(item, currentLevel) || currentLevel));
    let potentialLevel = item.underConstruction
        ? Math.max(0, Math.floor(getThingPotentialLevel(item, Math.max(0, effectiveLevel)) || effectiveLevel))
        : Math.max(effectiveLevel, Math.floor(getThingPotentialLevel(item, effectiveLevel) || effectiveLevel));
    // (A level above the researched maximum, a starting structure's: the cap
    // holds it there, it does not lower it.)
    let researchedMax = Math.max(currentLevel, (typeof getThingResearchedMaxLevel === 'function') ? getThingResearchedMaxLevel(item) : MAX_THING_LEVEL);
    let shownLevel = Math.max(effectiveLevel, potentialLevel);
    
    if (shownLevel > currentLevel) {
        // If potential exceeds research max, show differently
        if (potentialLevel > researchedMax) {
            // If current is already at max, just show current->potential with blocked marker
            if (currentLevel === researchedMax) {
                return `L${currentLevel}->L${potentialLevel}|BLOCKED`;
            }
            // Otherwise show current->max->potential with blocked marker
            return `L${currentLevel}->L${researchedMax}->L${potentialLevel}|BLOCKED`;
        }
        // Otherwise cap shown level to researched max
        shownLevel = Math.min(shownLevel, researchedMax);
        return `L${currentLevel}->L${shownLevel}`;
    }
    return `L${currentLevel}`;
}

function getUnitLevelLabelText(unit) {
    let lvl = getUnitEffectiveLevel(unit, getUnitBaseLevel(unit));
    return `L${lvl}`;
}

// How large a world point is drawn, as a 2D-equivalent zoom (screen pixels
// per world pixel). In 2D this is the camera zoom. In 3D it is the on-screen
// scale at that point, i.e. its distance to the camera: zoom, tilt and where
// the point is on the map all count, so the far end of a tilted view is
// "zoomed out" even when the camera is zoomed in.
function getViewZoomAt(worldX, worldY) {
    let r = typeof renderer3dInstance !== 'undefined' ? renderer3dInstance : null;
    if (r && r.enabled && r.lodProjectionScale > 0 && typeof renderDimensionMode !== 'undefined' && renderDimensionMode === '3d'
        && Number.isFinite(worldX) && Number.isFinite(worldY)) {
        return r.pixelsPerWorldAt(worldX / TILE, 0, worldY / TILE) / TILE;
    }
    return camera && Number.isFinite(camera.zoom) ? camera.zoom : 1;
}

// Level labels appear once a thing is drawn large enough. With an entity the
// size is measured where it is (see getViewZoomAt); in 3D a 5% band keeps a
// label from flickering while the camera moves across the threshold.
const _levelLabelShown = new WeakMap();
function _isDrawnLargeEnough(entity, threshold) {
    if (!entity) return !camera || !Number.isFinite(camera.zoom) || camera.zoom >= threshold;
    let zoom = getViewZoomAt(Number(entity.x), Number(entity.y));
    if (renderDimensionMode !== '3d') return zoom >= threshold;
    let shown = _levelLabelShown.get(entity);
    let next = shown ? zoom >= threshold * 0.95 : zoom >= threshold * 1.05;
    if (next !== shown) _levelLabelShown.set(entity, next);
    return next;
}

function shouldShowBuildingLevels(entity = null) {
    if (!(levelVisibilityMode === LEVEL_VISIBILITY_ALL || levelVisibilityMode === LEVEL_VISIBILITY_BUILDINGS)) return false;
    return _isDrawnLargeEnough(entity, 0.62);
}

function shouldShowUnitLevels(entity = null) {
    if (levelVisibilityMode !== LEVEL_VISIBILITY_ALL) return false;
    return _isDrawnLargeEnough(entity, 0.7);
}

function getLevelVisibilityButtonText() {
    if (levelVisibilityMode === LEVEL_VISIBILITY_ALL) return 'Levels: Everything';
    if (levelVisibilityMode === LEVEL_VISIBILITY_BUILDINGS) return 'Levels: Buildings';
    return 'Levels: Off';
}

function updateLevelVisibilityButton() {
    let btn = document.getElementById('btn-level-visibility');
    if (!btn) return;
    btn.value = String(levelVisibilityMode);
}

function cycleLevelVisibilityMode() {
    levelVisibilityMode = (levelVisibilityMode + 1) % 3;
    updateLevelVisibilityButton();
    saveUiSettingsToStorage();
}

function getRenderRangeButtonText() {
    if (renderRangeMode === RENDER_RANGE_TURRETS) return 'Render range: Turrets';
    if (renderRangeMode === RENDER_RANGE_TURRETS_AND_UNITS) return 'Render range: Turrets + Units';
    if (renderRangeMode === RENDER_RANGE_ALL) return 'Render range: All things';
    if (renderRangeMode === RENDER_RANGE_UNITS) return 'Render range: Units';
    if (renderRangeMode === RENDER_RANGE_BUILDINGS) return 'Render range: Buildings';
    return 'Render range: None';
}

function updateRenderRangeButton() {
    let btn = document.getElementById('btn-render-range');
    if (!btn) return;
    btn.value = String(renderRangeMode);
}

function cycleRenderRangeMode() {
    renderRangeMode = (renderRangeMode + 1) % 6;
    updateRenderRangeButton();
    saveUiSettingsToStorage();
}

function getBuildPlacementModeButtonText() {
    return `Build place: ${buildPlacementMode + 1}`;
}

function getBuildPlacementModeDescription() {
    if (buildPlacementMode === BUILD_PLACE_MODE_DRAG_KEEP) {
        return 'Left Click: place + keep selected | Shift + Left Click: place + drag place + keep selected';
    }
    if (buildPlacementMode === BUILD_PLACE_MODE_SHIFT_KEEP) {
        return 'Left Click: place + unselect | Shift + Left Click: place + keep selected';
    }
    return 'Left Click: place + unselect | Shift + Left Click: place + keep selected + drag place';
}

function updateBuildPlacementModeButton() {
    let btn = document.getElementById('btn-build-place-mode');
    if (btn) btn.textContent = getBuildPlacementModeButtonText();
    let desc = document.getElementById('build-place-mode-desc');
    if (desc) desc.textContent = getBuildPlacementModeDescription();
}

function cycleBuildPlacementMode() {
    buildPlacementMode = (buildPlacementMode + 1) % 3;
    updateBuildPlacementModeButton();
    saveUiSettingsToStorage();
}

function shouldShiftDragBuildPlace(shiftHeld) {
    if (!shiftHeld) return false;
    return buildPlacementMode === BUILD_PLACE_MODE_DRAG_KEEP || buildPlacementMode === BUILD_PLACE_MODE_SHIFT_DRAG;
}

function shouldKeepBuildSelectionAfterLeftClick(shiftHeld) {
    if (buildPlacementMode === BUILD_PLACE_MODE_DRAG_KEEP) return true;
    if (!shiftHeld) return false;
    return buildPlacementMode === BUILD_PLACE_MODE_SHIFT_KEEP || buildPlacementMode === BUILD_PLACE_MODE_SHIFT_DRAG;
}

// Areas, to a hundredth (ranges are fractional: 1.5a).
// (Whole areas: 0a the thing's own area, 1a and those next to it, ...)
function formatAreaDistanceStat(v) {
    return Number.isFinite(v) ? `${Math.floor(Math.max(0, v) + 1e-9)}a` : '-';
}
// A blast's radius: a splash about the hit, in tiles (not areas: a fraction of one).
function formatBlastRadiusStat(v) {
    return Number.isFinite(v) ? `${Math.round(Math.max(0, v) * AREA_UNIT_TILE_EQUIVALENT * 10) / 10} tiles` : '-';
}

function formatRangeStatTiles(v) {
    return Number.isFinite(v) ? formatAreaDistanceStat(v / AREA_UNIT_TILE_EQUIVALENT) : '-';
}

// Shared stat rows store the canonical range in areas, plus a derived pixel
// distance for consumers that need world coordinates.
function getStatAttackRangeArea(stats) {
    // (Areas are whole: 0 its own, 1 the adjacent ones...)
    if (Number.isFinite(stats && stats.attackRangeArea)) return Math.max(0, Math.floor(stats.attackRangeArea));
    return 0;
}
