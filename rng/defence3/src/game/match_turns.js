"use strict";

// ============================================================
// PLAYERS AT ONE DEVICE, AND TURNS (experimental)
// ============================================================
// LOCAL_TEAMS: the teams played by others at the device that made the match (alone: this one; online: the host's),
// beside its own first player. Orders of theirs go with that device's; to the simulation they are teams as any.
// In the arena they play at once, with keys of their own (audio_visual/local_players.js).
// Turns (any match of the other modes can have them; one with local players does): again and again the world stops, all
// decide, and it goes on for a while without orders but the AIs'. Those at one device decide one after the other, whoever
// is elsewhere meanwhile. Decided here, in the simulation, the same on every peer. Without turns turnState is null.
// Everyone sees all of the map in a match with local players: who shares a screen sees the others' there.
const LOCAL_MOST = 4;
let LOCAL_TEAMS = [];
let LOCAL_NAMES = {}; // (By team.)
// { len: seconds to decide (0: until ended), act: seconds the world goes on, gap: seconds before the next one at the device
// decides (0 where the page waits instead: alone, local_players.js), seats: the teams at that device, two or more ([]: nobody shares one), idle: teams nobody plays, never waited for (alone, without an AI; a loaded scene) }.
let TURNS = null;
const TURN_LENGTH = 60, TURN_ACT = 15, TURN_GAP_SECONDS = 3;
function localTeamsValid(raw) { return aiTeamsValid(raw).slice(0, LOCAL_MOST - 1); }
const _turnInt = (v, a, b, or) => { v = Math.round(Number(v)); return v >= a && v <= b ? v : or; };
function turnsValid(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const seats = aiTeamsValid(raw.seats).slice(0, LOCAL_MOST), idle = aiTeamsValid(raw.idle);
    return { len: _turnInt(raw.len, 0, 3600, TURN_LENGTH), act: _turnInt(raw.act, 1, 3600, TURN_ACT), gap: Math.max(0, Math.min(60, Number(raw.gap) || 0)), seats: seats.length > 1 ? seats : [], ...(idle.length ? { idle } : {}) };
}

// Part of the match's state (snapshots, hashes, frames): { hold: whether the world stands still for decisions, r: the
// round, n: counts every change, c: the turns' own clock, ticks (the world's stands still at times), t: which of the
// device's decides (-1: none), from, to: when it may and when its time is over (to: when the world stops again, while it
// goes on; 0: never), q: those of the device still to come, till: when the others' time is over, done: who ended it,
// out: teams no longer in the match }.
let turnState = null;
perMatch(() => { turnState = null; });
const _turnOut = t => turnState.out.includes(t) || (TURNS.idle !== undefined && TURNS.idle.includes(t)) || resignedTeams.has(t);
// Those elsewhere still deciding.
const _turnOthers = () => activeTeamIds.filter(t => !AI_TEAMS.includes(t) && !TURNS.seats.includes(t) && !_turnOut(t) && !turnState.done.includes(t));
// With the match's world (startGame): it begins with decisions, nobody is overrun before the first.
function turnBuild(teams) {
    turnState = null;
    if (!TURNS || !teams.length) return;
    turnState = { hold: false, r: -1, n: 0, c: 0, t: -1, from: 0, to: 0, q: [], till: 0, done: [], out: [] };
    _turnStop();
}
function _turnStop() {
    const S = turnState, L = TURNS.seats.filter(t => !_turnOut(t));
    S.r++; S.done = [];
    // (Another of the device's begins every round, and every match: the last one has seen the others' decisions.)
    const k = L.length ? (Math.abs(gameSeed | 0) + S.r) % L.length : 0;
    S.q = [...L.slice(k), ...L.slice(0, k)];
    // (AIs alone: it goes on.)
    if (!L.length && !_turnOthers().length) { _turnGo(); return; }
    S.hold = true;
    S.till = TURNS.len > 0 ? S.c + TURNS.len * TICK_RATE : 0;
    _turnSeat(L.length > 1 ? TURNS.gap : 0);
}
function _turnSeat(gap) {
    const S = turnState;
    S.t = -1; S.n++; S.from = S.to = 0;
    while (S.q.length && S.t < 0) { const t = S.q.shift(); if (!_turnOut(t)) S.t = t; }
    if (S.t < 0) return;
    S.from = S.c + Math.round(gap * TICK_RATE);
    S.to = TURNS.len > 0 ? S.from + TURNS.len * TICK_RATE : 0;
}
function _turnGo() { const S = turnState; S.hold = false; S.t = -1; S.n++; S.from = S.c; S.to = S.c + TURNS.act * TICK_RATE; }
// One's decisions made (main.js, the order endTurn).
function turnEnd(t) { const S = turnState; if (S.t === t) _turnSeat(TURNS.gap); else if (!S.done.includes(t)) S.done.push(t); }
// Whether the world stands still now. (Not in a match's first second: it settles.)
function turnHolds() { return turnState !== null && turnState.hold && gameTime >= TICK_RATE && !gameOver; }
// (main.js, a look at some numbers a tick.)
function turnTick() {
    const S = turnState;
    if (gameOver) return;
    S.c += simDk;
    if (!S.hold) { if (S.c >= S.to) _turnStop(); return; }
    if (S.t >= 0 && ((S.to > 0 && S.c >= S.to) || _turnOut(S.t))) _turnSeat(TURNS.gap);
    if (S.t < 0 && ((S.till > 0 && S.c >= S.till) || !_turnOthers().length)) _turnGo();
}
// (player.js checkWinCondition: who is out by the match's own rule.)
function turnNoteOut(list) { if (turnState !== null) turnState.out = list.slice().sort((a, b) => a - b); }
// Whether a team's order counts now. (Leaving the match does at any time.)
function turnAllows(t, action) {
    const S = turnState;
    if (S === null || action === 'resign' || action === 'forceResignTeam') return true;
    if (AI_TEAMS.includes(t)) return !S.hold;
    if (!S.hold) return false;
    return TURNS.seats.includes(t) ? S.t === t && (action === 'endTurn' || S.c >= S.from) : !S.done.includes(t);
}
