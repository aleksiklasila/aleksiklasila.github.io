"use strict";

// ============================================================
// PLAYERS AT ONE DEVICE, AND TURNS (experimental)
// ============================================================
// LOCAL_TEAMS: the teams played by others at the device that made the match (alone: this one; online: the host's),
// beside its own first player. Orders of theirs go with that device's; to the simulation they are teams as any.
// In the arena they play at once, with keys of their own (audio_visual/local_players.js). In the other modes, where one
// needs the mouse and all of the panels, everybody takes turns, whoever plays from elsewhere too (or, turns off, the
// page goes from one to the other as they please). Any match can have turns, one without local players too. They are
// decided here, in the simulation, the same on every peer. Without them turnState is null.
// - plan: the world stands still while one after the other gives so many orders; then it goes on for all at once, some
//   seconds without orders (the AIs' are taken then). Another begins every round.
// - live: the world goes on, orders are taken from the team whose turn it is alone, an AI's too. The first round's
//   turns are planned all the same: nobody is overrun before the first order.
// Everyone sees all of the map in a match with local players: who shares a screen sees the others' there.
const LOCAL_MOST = 4;
let LOCAL_TEAMS = [];
let LOCAL_NAMES = {}; // (By team.)
// { mode: 'plan' or 'live', moves: orders to units a turn (0: any number), spend: energy a turn for
// what is built and trained (0: no limit), grow: % more of it every round, act: seconds the world goes on after a plan round, len: a key
// of TURN_LENGTHS, gap: seconds before a turn's orders are taken (0 where the page waits instead: alone, local_players.js) }.
let TURNS = null;
const TURN_LENGTHS = { 15: '15 seconds', 30: '30 seconds', 45: '45 seconds', 60: '1 minute', 90: '1½ minutes', 120: '2 minutes', 180: '3 minutes', 300: '5 minutes', 600: '10 minutes', grow: 'Longer each round', free: 'Until ended' };
const TURN_DEFAULT = '60', TURN_GAP_SECONDS = 3;
// ('grow': the first round's, and so much more every round, up to. 'free': an AI ends its turn after this.)
const TURN_GROW = [20, 10, 180], TURN_FREE_AI = 30;
function localTeamsValid(raw) { return aiTeamsValid(raw).slice(0, LOCAL_MOST - 1); }
// (Any whole seconds too, chosen as Custom.)
const turnLenValid = v => Object.hasOwn(TURN_LENGTHS, String(v)) || (/^\d{1,4}$/.test(String(v)) && Number(v) >= 5 && Number(v) <= 3600);
const turnLenLabel = v => TURN_LENGTHS[v] || Number(v) + ' seconds';
const TURN_MOVES = 0, TURN_ACT = 15, TURN_SPEND = 1000, TURN_SPEND_GROW = 25;
const _turnInt = (v, a, b, or) => { v = Math.round(Number(v)); return v >= a && v <= b ? v : or; };
function turnsValid(raw) {
    if (!raw || typeof raw !== 'object' || !turnLenValid(raw.len)) return null;
    return { mode: raw.mode === 'live' ? 'live' : 'plan', moves: _turnInt(raw.moves, 0, 999, TURN_MOVES), spend: _turnInt(raw.spend, 0, 1e6, TURN_SPEND), grow: _turnInt(raw.grow, 0, 1000, TURN_SPEND_GROW), act: _turnInt(raw.act, 1, 600, TURN_ACT), len: String(raw.len), gap: Math.max(0, Math.min(60, Number(raw.gap) || 0)) };
}

// Part of the match's state (snapshots, hashes, frames): { t: whose turn (-1: the world goes on, no one's), n: the
// turn's number, r: the round, c: the turns' own clock, ticks (the world's stands still at times), from: when its orders are
// taken, to: when it ends (0: when it is ended), left: orders left (-1: any number), at: when one was last counted, q: the teams
// still to come in this round, out: teams no longer in the match, purse: what each may spend still, by team (null: no
// limit; what is left stays for its next turn, so that what costs more can be saved for) }.
let turnState = null;
perMatch(() => { turnState = null; });
function turnSeconds(t, round) {
    const L = TURNS.len;
    return L === 'grow' ? Math.min(TURN_GROW[2], TURN_GROW[0] + TURN_GROW[1] * round) : L === 'free' ? (AI_TEAMS.includes(t) ? TURN_FREE_AI : 0) : Number(L);
}
const _turnPlanned = r => TURNS.mode === 'plan' || r === 0;
const _turnOut = t => turnState.out.includes(t) || resignedTeams.has(t);
function _turnBegin(t) {
    const S = turnState, ai = AI_TEAMS.includes(t), s = t < 0 ? TURNS.act : turnSeconds(t, S.r);
    S.t = t; S.n++;
    S.from = S.c + Math.round((ai || t < 0 ? 0 : TURNS.gap) * TICK_RATE);
    S.to = s > 0 ? S.from + Math.round(s * TICK_RATE) : 0;
    S.left = t < 0 || ai || !TURNS.moves ? -1 : TURNS.moves; S.at = -1;
}
// A round's teams in order. (Planned: without the AIs, they think as the world goes on; and another first every round,
// the last to plan has seen the others'.)
function _turnRound(r) {
    const plan = _turnPlanned(r), person = t => !AI_TEAMS.includes(t), T = TURNS.mode === 'plan' ? activeTeamIds.filter(person) : activeTeamIds, k = T.length ? (Math.abs(gameSeed | 0) + (TURNS.mode === 'plan' ? r : 0)) % T.length : 0;
    const L = [...T.slice(k), ...T.slice(0, k)];
    return plan ? L.filter(person) : L;
}
// With the match's world (startGame). (Who begins: another team every match.)
function turnBuild(teams) {
    turnState = null;
    if (!TURNS || !teams.length) return;
    turnState = { t: -1, n: -1, r: 0, c: 0, from: 0, to: 0, left: -1, at: -1, q: _turnRound(0), out: [], purse: null };
    if (TURNS.spend > 0) { turnState.purse = {}; for (const t of activeTeamIds) turnState.purse[t] = 0; _turnPurse(0); }
    turnNext(true);
}
function _turnPurse(r) { const P = turnState.purse; if (P !== null) for (const t of Object.keys(P)) P[t] += Math.round(TURNS.spend * (1 + TURNS.grow / 100 * r)); }
function turnNext(first = false) {
    const S = turnState, from = S.t;
    // (After everybody's plans the world goes on.)
    for (let k = 0; k < 3; k++) {
        while (S.q.length) { const t = S.q.shift(); if (!_turnOut(t)) { _turnBegin(t); return; } }
        if (TURNS.mode === 'plan' && from >= 0) { _turnBegin(-1); return; }
        if (!first) { S.r++; _turnPurse(S.r); }
        S.q = _turnRound(S.r);
        first = false;
    }
    // (Nobody left to plan: AIs alone.)
    _turnBegin(-1);
}
// Whether the world stands still now. (Not in a match's first second: it settles.)
function turnHolds() { return turnState !== null && turnState.t >= 0 && _turnPlanned(turnState.r) && gameTime >= TICK_RATE && !gameOver; }
// (main.js, a look at some numbers a tick.)
function turnTick() {
    const S = turnState;
    if (gameOver) return;
    S.c += simDk;
    if ((S.to > 0 && S.c >= S.to) || (S.t >= 0 && _turnOut(S.t))) turnNext();
}
// (player.js checkWinCondition: who is out by the match's own rule.)
function turnNoteOut(list) { if (turnState !== null) turnState.out = list.slice().sort((a, b) => a - b); }
// Whether a team's order counts now. (Leaving the match does at any time.)
function turnAllows(t, action) {
    const S = turnState;
    if (S === null || action === 'resign' || action === 'forceResignTeam') return true;
    if (S.t < 0) return AI_TEAMS.includes(t);
    return S.t === t && (action === 'endTurn' || (S.c >= S.from && (S.left !== 0 || S.at === S.c || !TURN_COUNTED.has(action))));
}
// ---- what is spent ----
// (At the order, by its price: workers bring the energy as the world goes on.)
const turnPurse = t => turnState !== null && turnState.purse !== null && t in turnState.purse ? turnState.purse[t] : Infinity;
function turnSpend(t, n) { if (turnPurse(t) < Infinity) turnState.purse[t] -= n; }
function turnPlacePrice(t, key, gx, gy, stacks) {
    if (key === 'area_upgrader') { const a = getAreaById(cellArea[grid[gy][gx] - 1]); return a ? getAreaUpgradeCost(a.multiplierLevel || 0) : 0; }
    const e = getTileEntityRef(gx, gy), s = calculateItemStats(key, 1, t);
    return s && s.maxEnergy > 0 ? Math.floor(s.maxEnergy) * Math.max(0, stacks - (e && e.stacks > 0 ? e.stacks : 0)) : 0;
}
const turnPlacePriceOver = (t, key, gx, gy) => turnPurse(t) < Infinity && turnPlacePrice(t, key, gx, gy, 1) > turnPurse(t);
// (placeBuilding, with the price: false when it is too much.)
function turnPlace(gx, gy, key, t, opts) {
    if (turnPurse(t) === Infinity) return placeBuilding(gx, gy, key, t, opts);
    const n = turnPlacePrice(t, key, gx, gy, opts.stacks);
    if (n > turnPurse(t) || placeBuilding(gx, gy, key, t, opts) === false) return false;
    turnSpend(t, n);
}
// The changes C (or, set, the lengths) of the queues at tiles T: as many as can be paid, in their order; what is taken off is given back.
function turnQueues(T, C, n, t, worker, set) {
    if (turnPurse(t) === Infinity) return;
    for (let i = 0; i < n; i++) {
        const q = T[i];
        if (!(q >= 0 && q < GRID_W * GRID_H) || (!set && !C[i])) continue;
        const gx = q % GRID_W, gy = (q - gx) / GRID_W, b = worker ? getSpawnerAtTile(gx, gy) : getBarrackAtTile(gx, gy);
        if (!b || b.owner !== t) continue;
        const has = spawnQueueCount(b), cap = worker ? 10 : 20;
        let d = Math.max(0, Math.min(cap, set ? C[i] : has + C[i])) - has;
        if (d > 0 && (!(b.energy > 0) || b.underConstruction)) continue;
        const c = getUnitStatForOwner(t, spawnQueueUnitType(b), Math.max(1, getThingBaseLevel(b) || 1), 'energy'), price = Math.max(1, Math.floor(Number.isFinite(c) ? c : 1));
        if (d > 0) d = Math.min(d, Math.max(0, Math.floor(turnPurse(t) / price)));
        turnSpend(t, d * price);
        C[i] = set ? has + d : d;
    }
}

// The orders counted: those to units. (What is built and trained has its price.) What one press
// gives comes in one tick, workers and fighters apart: one.
const TURN_COUNTED = new Set(['move', 'attackMove', 'attack', 'attackBuilding', 'hold', 'orderMany', 'workerAssign']);
function turnCount(t, action) { const S = turnState; if (S.t === t && S.left > 0 && S.at !== S.c && TURN_COUNTED.has(action)) { S.left--; S.at = S.c; } }
