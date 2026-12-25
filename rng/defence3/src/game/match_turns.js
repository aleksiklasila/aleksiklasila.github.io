"use strict";

// ============================================================
// PLAYERS AT ONE DEVICE, AND TURNS (experimental)
// ============================================================
// LOCAL_TEAMS: the teams played by others at the device that made the match (alone: this one; online: the host's),
// beside its own first player. Orders of theirs go with that device's; to the simulation they are teams as any.
// In the arena they play at once, with keys of their own (audio_visual/local_players.js). In the other modes, where one
// needs the mouse and all of the panels, everybody takes turns, whoever plays from elsewhere and the AIs too: the
// world goes on for all, orders are taken from the team whose turn it is alone. That is decided here, in the
// simulation, the same on every peer. A match without local players has none of this: turnState is null.
// Everyone sees all of the map in such a match: who shares a screen sees the others' there.
const LOCAL_MOST = 4;
let LOCAL_TEAMS = [];
let LOCAL_NAMES = {}; // (By team.)
// { len: a key of TURN_LENGTHS, gap: seconds before a turn's orders are taken (0 where the page waits instead: alone, local_players.js) }.
let TURNS = null;
const TURN_LENGTHS = { 15: '15 seconds', 30: '30 seconds', 45: '45 seconds', 60: '1 minute', 90: '1½ minutes', 120: '2 minutes', 180: '3 minutes', 300: '5 minutes', 600: '10 minutes', grow: 'Longer each round', free: 'Until ended' };
const TURN_DEFAULT = '60', TURN_GAP_SECONDS = 3;
// ('grow': the first round's, and so much more every round, up to. 'free': an AI ends its turn after this.)
const TURN_GROW = [20, 10, 180], TURN_FREE_AI = 30;
function localTeamsValid(raw) { return aiTeamsValid(raw).slice(0, LOCAL_MOST - 1); }
// (Any whole seconds too, chosen as Custom.)
const turnLenValid = v => Object.hasOwn(TURN_LENGTHS, String(v)) || (/^\d{1,4}$/.test(String(v)) && Number(v) >= 5 && Number(v) <= 3600);
const turnLenLabel = v => TURN_LENGTHS[v] || Number(v) + ' seconds';
function turnsValid(raw) { return raw && typeof raw === 'object' && turnLenValid(raw.len) ? { len: String(raw.len), gap: Math.max(0, Math.min(60, Number(raw.gap) || 0)) } : null; }

// Part of the match's state (snapshots, hashes, frames): { t: whose turn, n: the turn's number, r: the round, from: the
// tick its orders are taken from, to: the tick it ends at (0: when it is ended), out: teams no longer in the match }.
let turnState = null;
perMatch(() => { turnState = null; });
function turnSeconds(t, round) {
    const L = TURNS.len;
    return L === 'grow' ? Math.min(TURN_GROW[2], TURN_GROW[0] + TURN_GROW[1] * round) : L === 'free' ? (AI_TEAMS.includes(t) ? TURN_FREE_AI : 0) : Number(L);
}
function _turnBegin(t, n, r, out) {
    const from = gameTime + Math.round((AI_TEAMS.includes(t) ? 0 : TURNS.gap) * TICK_RATE), s = turnSeconds(t, r);
    turnState = { t, n, r, from, to: s > 0 ? from + Math.round(s * TICK_RATE) : 0, out };
}
// With the match's world (startGame). (Who begins: another team every match.)
function turnBuild(teams) {
    turnState = null;
    if (!TURNS || !teams.length) return;
    _turnBegin(teams[Math.abs(gameSeed | 0) % teams.length], 0, 0, []);
}
const _turnOut = t => turnState.out.includes(t) || resignedTeams.has(t);
function turnNext() {
    const S = turnState, T = activeTeamIds, at = T.indexOf(S.t), done = S.n + 1;
    // (A round: everybody still in it once.)
    for (let i = 1; i <= T.length; i++) {
        const t = T[(at + i) % T.length];
        if (_turnOut(t)) continue;
        const live = T.filter(o => !_turnOut(o)).length;
        S.done = (S.done || 0) + 1;
        const over = S.done >= live, k = over ? 0 : S.done;
        _turnBegin(t, done, S.r + (over ? 1 : 0), S.out);
        turnState.done = k;
        return;
    }
}
// (main.js, a look at two numbers a tick.)
function turnTick() {
    const S = turnState;
    if (gameOver) return;
    if ((S.to > 0 && gameTime >= S.to) || _turnOut(S.t)) turnNext();
}
// (player.js checkWinCondition: who is out by the match's own rule.)
function turnNoteOut(list) { if (turnState !== null) turnState.out = list.slice().sort((a, b) => a - b); }
// Whether a team's order counts now. (Leaving the match does at any time.)
function turnAllows(t, action) {
    const S = turnState;
    return S === null || action === 'resign' || action === 'forceResignTeam' || (S.t === t && (action === 'endTurn' || gameTime >= S.from));
}
