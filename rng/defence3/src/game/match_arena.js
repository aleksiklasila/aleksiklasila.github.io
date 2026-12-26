"use strict";

// ============================================================
// ARENA (experimental): everyone the same army of one random unit, first to three round wins
// ============================================================
// A round is a match of its own, from nothing: its unit is drawn and shown first (match_draft.js, arena_unit.js), while
// no match runs; then a map as large as the armies need, and the armies as the match's starting units, all of it made
// while it loads. The units are of the highest level and research there is, but for their energy's research: none, so
// that a fight is short. An army goes where its player's cursor is (local_players.js), and nothing else is played.

// (Units there are to draw: what fights; no workers, king or scout. All of them if every one is banned.)
function arenaUnits() {
    const all = Object.keys(BASE_UNIT_STATS).filter(k => { const s = BASE_UNIT_STATS[k]; return !s.isWorker && k !== 'king' && k !== 'scout' && getThingStatBase(k, 'atk') > 0 && getThingStatBase(k, 'price') > 0; }), left = all.filter(k => !thingBanned('unit', k));
    return left.length ? left : all;
}
function arenaOn() { return MODE !== null && MODE.id === 'arena'; }
const arenaResearch = k => Object.fromEntries(getResearchStatEntriesForThing('unit', k).filter(s => s.statKey !== 'energy').map(s => [s.statKey, MAX_RESEARCH_LEVEL]));
// (Orders of the armies' upkeep and of what they pay to walk: more than any fight takes.)
const ARENA_PLENTY = 1e12;

// A round's rules, by who runs it: { round, need, wins, unit, level, research: { stat: level } }.
function arenaRules(series) {
    const all = arenaUnits(), other = all.filter(k => !series || k !== series.unit), from = other.length ? other : all, unit = from[Math.floor(Math.random() * from.length)];
    return { round: series ? series.round : 1, need: Math.max(1, Math.min(9, Math.floor(MODE_SETUP.wins))), wins: series ? { ...series.wins } : {}, unit, level: MAX_THING_LEVEL, research: arenaResearch(unit) };
}
// (As told by the host: a unit there is, numbers that are.)
function arenaRulesValid(R) {
    if (!R || typeof R !== 'object' || !Object.hasOwn(BASE_UNIT_STATS, String(R.unit))) return null;
    const whole = (v, least) => Math.max(least, Math.floor(Number(v)) || 0), out = { round: whole(R.round, 1), need: whole(R.need, 1), wins: {}, unit: String(R.unit), level: whole(R.level, 1), research: {} };
    for (const t in R.wins || {}) out.wins[Number(t) | 0] = whole(R.wins[t], 0);
    for (const s of getResearchStatEntriesForThing('unit', out.unit)) { const l = whole((R.research || {})[s.statKey], 0); if (l) out.research[s.statKey] = l; }
    return out;
}

// ---- the match of a round (matchModePrepare) ----
// (Tiles a unit stands on: main.js starterUnitFootprintTiles.)
function _arenaTiles(k) {
    const s = BASE_UNIT_STATS[k], d = occupancyFootprintCells(Number(s.collisionR) || Number(s.r) || 8) * (TILE / SIM_OCCUPANCY_SUBCELLS), side = Math.floor(TILE / d);
    return side >= 1 ? 1 / (side * side) : Math.ceil(d / TILE) ** 2;
}
// (How far a unit of the round sees or shoots, tiles: with less between two armies they fight before anybody leads them.)
function _arenaReach(M) { const at = s => getUnitStatFromMap(M.unit, M.level, s, (M.research['unit:' + M.unit] || {})[s] || 0); return Math.ceil(Math.max(at('attackRange'), at('visionRange')) * AREA_UNIT_TILE_EQUIVALENT) + 2; }
// round: { R: the round's rules, votes: the draft it came of }.
function arenaPrepare(teams, round) {
    const R = round ? round.R : arenaRules(null), S = MODE_SETUP, floor = Math.max(0.2, 1 - VOID_DENSITY / 100), density = Math.max(1, Math.min(60, S.density)) / 100, each = _arenaTiles(R.unit);
    // (Rivers leave the armies strips to stand on: more room, or they begin within reach of each other.)
    // (tiles: of floor for one tile under a unit; as much as an army needs on its own side of the map, too.)
    const strips = MAP_TYPE === 'rivers', wide = (strips ? 1.25 : 1) ** 2 * Math.max(1 / density, 1 / 0.35) / floor;
    // (No more than the largest map has room for.)
    const count = Math.max(1, Math.min(Math.floor(S.size), Math.floor(MAP_SIZE_MAX * MAP_SIZE_MAX / (wide * teams.length * each)))), armies = {}, money = {};
    for (const t of teams) { armies[t] = { [R.unit]: count }; money[t] = ARENA_PLENTY; }
    MODE = { id: 'arena', seed: Math.floor(Math.random() * 2147483647), round: R.round, need: R.need, wins: R.wins, unit: R.unit, level: R.level, research: { ['unit:' + R.unit]: R.research },
        armies, money, star: ARENA_PLENTY, zoneSeconds: Math.max(0, Math.round(S.zone * 60)), votes: (round && round.votes) || null };
    // The map: as much floor as all the units take up the set part of, and their reach between them. (A drawn map is as it was drawn.)
    if (MAP_TYPE !== 'custom') {
        GRID_W = GRID_H = Math.max(strips ? 48 : 32, Math.min(MAP_SIZE_MAX, Math.ceil((Math.sqrt(count * each * teams.length * wide) + _arenaReach(MODE)) / 8) * 8));
        WORLD_W = GRID_W * TILE; WORLD_H = GRID_H * TILE;
    }
    GOLD_MINE_COUNT = ASTAR_MINE_COUNT = 0;
    // (Memory for these armies, not for the largest there could be.)
    CONFIG_MAX_POP = Math.max(256, 2 ** Math.ceil(Math.log2(count)));
}

// How many tiles nearer to its own start than to another's an army stands (main.js starterSpawnTilesFirst).
function arenaGap() { const side = Math.sqrt(GRID_W * GRID_H); return Math.max(6, side * 0.18, Math.min(side * 0.45, _arenaReach(MODE))); }

// ---- the rounds ----
// (All that a next round needs is in the match's rules: whoever is the host then can go on with it.)
// The wins as they are once this match is over.
function arenaWins() { const W = { ...MODE.wins }; if (gameOver && winner >= 0) W[winner] = (W[winner] || 0) + 1; return W; }
// The next round (match_draft.js): another unit than this one's.
function arenaNext() { return { round: MODE.round + 1, wins: arenaWins(), votes: MODE.votes, unit: MODE.unit }; }
// Whether another round follows this match.
function arenaGoesOn() { return arenaOn() && gameOver && !Object.values(arenaWins()).some(n => n >= MODE.need); }
