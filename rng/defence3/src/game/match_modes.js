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
// The running match's rules, made from those by who starts it (matchModePrepare): { id, seed, ai (its team, -1 none),
// round, wins, need, armies, money, level, research, zoneSeconds }. Null in the old modes.
let MODE = null;
// The mode's state, part of the match's (snapshots, hashes, frames): small, plain numbers.
let modeState = null;
// (Made from those where the match is simulated: the zone's tiles, an AI army's ids.)
let _zoneGeo = null, _modeAiIds = null;
perMatch(() => { modeState = null; _zoneGeo = null; _modeAiIds = null; });

// At a match's start, by who makes it (alone, or the host), after the menu is read: the rules, and the settings they
// need. shop: the arena's round and what everyone bought (match_draft.js).
function matchModePrepare(teams, solo = false, shop = null) {
    MODE = null;
    if (gameMode === 'arena') arenaPrepare(teams, solo, shop);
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
    if (MODE.ai >= 0 && simStepCrosses(5, 2 * TICK_RATE)) modeArmyAiOrder(S);
}
// Whether a team is out in a mode (its own rule): no unit of it is left.
function modeTeamOut(pid) { return resignedTeams.has(pid) || !(players[pid] && players[pid].popCount > 0); }

// An AI's army (alone against it): every two seconds a third of its units attack-moves to where the most of the
// player's units are.
function modeArmyAiOrder(S) {
    const ai = MODE.ai;
    if (!_modeAiIds) {
        const ids = [];
        for (const u of units) if (u.owner === ai && !u.dead) ids.push(u.id);
        _modeAiIds = [0, 1, 2].map(p => ids.filter((_, i) => Math.floor(i * 3 / ids.length) === p));
    }
    // (Blocks of eight tiles: the units' counts by tile.)
    const C = spatialUnitsComplex, stride = spatialUnitsComplexStridePerChunk, np = Math.min(stride, players.length), B = 8, bw = Math.ceil(GRID_W / B), sum = new Float64Array(bw * Math.ceil(GRID_H / B));
    for (let y = 0, t = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++, t++) for (let p = 0; p < np; p++) if (p !== ai) sum[(y >> 3) * bw + (x >> 3)] += C[t * stride + p];
    const turn = Math.floor(gameTime / (2 * TICK_RATE)) % 3, ids = _modeAiIds[turn];
    if (!ids.length) return;
    const goals = [];
    for (let i = 0; i < 3; i++) { let b = 0; for (let j = 1; j < sum.length; j++) if (sum[j] > sum[b]) b = j; if (sum[b] > 0) goals.push(b); sum[b] = 0; }
    if (!goals.length) return;
    const g = goals[turn % goals.length];
    let gx = Math.min(GRID_W - 1, (g % bw) * B + 4), gy = Math.min(GRID_H - 1, Math.floor(g / bw) * B + 4);
    // (Not out of the zone after someone.)
    if (S.zone) { const r = modeZoneRadius(S.zone, gameTime) * 0.8, dx = (gx - S.zone.x) / mapStretchX(), dy = (gy - S.zone.y) / mapStretchY(), d = detHypot(dx, dy); if (d > r) { gx = Math.round(S.zone.x + dx * r / d * mapStretchX()); gy = Math.round(S.zone.y + dy * r / d * mapStretchY()); } }
    _processRawAction({ action: 'attackMove', unitIds: ids, targetX: gx * TILE + TILE / 2, targetY: gy * TILE + TILE / 2 }, ai);
}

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
function modeStateSnapshot() { return modeState ? { s: modeState } : null; }
function modeStateRestore(raw) {
    modeState = raw && raw.s ? JSON.parse(JSON.stringify(raw.s)) : null;
    _modeAiIds = null;
    // (The zone's tiles while the match loads, where it is simulated.)
    if (modeState && modeState.zone && _simHeap.ready) zoneGeometry();
}
