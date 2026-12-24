"use strict";

// ============================================================
// ARENA (experimental): buy an army, fight, first to three round wins
// ============================================================
// A round is a match of its own, from nothing: the shop first (match_draft.js, arena_shop.js), while no match runs;
// then a map as large as the armies need, and the armies as the match's starting units, all of it made while it loads.
// Everyone gets the same energy; what is not spent is the player's in the fight. What a unit costs follows from what it
// can do in this round: its level and its research, which is another every round.

// (Units there are to buy: what fights; no workers, king or scout. all: the banned ones too.)
function arenaUnits(all = false) {
    return Object.keys(BASE_UNIT_STATS).filter(k => { const s = BASE_UNIT_STATS[k]; return !s.isWorker && k !== 'king' && k !== 'scout' && getThingStatBase(k, 'atk') > 0 && getThingStatBase(k, 'price') > 0 && (all || !thingBanned('unit', k)); });
}
function arenaOn() { return MODE !== null && MODE.id === 'arena'; }

// ---- what a unit can do, and what it costs ----
// (Units in one army, at most.)
const ARENA_ROOM = 131072;
const ARENA_STATS = ['atk', 'atkCd', 'speed'];
// At level 1, unresearched. (Not the prices of the usual game, where a unit is paid for in time and upkeep too: for the
// same money Fast beat ten of the eleven others and Snake none.) These and the powers below are fitted to 670 battles of
// two armies for the same money, any unit against any other, at levels 1 to 20 and research to R3: an army worth a
// third more leaves about half of itself standing.
const ARENA_PRICES = { mole: 280, flying: 390, laser_resistant: 400, water_resistant: 460, norm: 500, fast: 510, ice_resistant: 555, poison_resistant: 590, fire_resistant: 645, tank: 790, boss: 1560, snake: 2700 };
// How a unit's price grows with its damage a second, its energy and its speed.
const ARENA_VALUE = { dps: 0.42, hp: 0.36, speed: 0.1 };
// (level; research: { 'unit:norm': { atk: 2 } }. The game's own tables: the numbers the units then have.)
function arenaStats(k, level, research) {
    const R = (research && research['unit:' + k]) || {}, get = s => Number(getUnitStatFromMap(k, level, s, R[s] || 0)) || 0;
    return { hp: get('energy'), dps: get('atk') / Math.max(0.01, get('atkCd')), speed: get('speed') };
}
const _arenaRound3 = n => { const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 2)); return Math.max(1, Math.round(n / e) * e); };
function arenaPriceAt(k, level, research) {
    const a = arenaStats(k, 1, null), b = arenaStats(k, level, research);
    return _arenaRound3((ARENA_PRICES[k] || Math.max(1, getThingStatBase(k, 'price') || 1)) * Math.pow(b.dps / a.dps, ARENA_VALUE.dps) * Math.pow(b.hp / a.hp, ARENA_VALUE.hp) * Math.pow(b.speed / a.speed, ARENA_VALUE.speed));
}
// A round's rules, by who runs it: { round, need, wins, level, research, pay, room (units at most), prices }.
function arenaRules(series) {
    const S = MODE_SETUP, level = Math.max(1, Math.min(MAX_THING_LEVEL, Math.floor(S.level))), research = {};
    if (S.research === 'random') {
        const most = Math.max(1, Math.min(MAX_RESEARCH_LEVEL, Math.floor(S.researchMax)));
        for (const k of arenaUnits()) { const R = {}; for (const s of ARENA_STATS) { const l = Math.floor(Math.random() * (most + 1)); if (l > 0) R[s] = l; } if (Object.keys(R).length) research['unit:' + k] = R; }
    } else for (const id in startingResourcesConfig.researchLevels || {}) if (id.startsWith('unit:')) { research[id] = { ...startingResourcesConfig.researchLevels[id] }; delete research[id].energy; }
    const prices = {};
    for (const k of arenaUnits()) prices[k] = arenaPriceAt(k, level, research);
    // (As much as so many Norms cost: by what research did to the prices of all, so that armies are as large every round.)
    const units = Object.keys(prices), up = Math.exp(units.reduce((n, k) => n + Math.log(prices[k] / arenaPriceAt(k, level, null)), 0) / Math.max(1, units.length));
    return { round: series ? series.round : 1, need: Math.max(1, Math.min(9, Math.floor(S.wins))), wins: series ? { ...series.wins } : {}, level, research,
        pay: _arenaRound3(Math.max(1, Math.floor(S.size)) * arenaPriceAt('norm', level, null) * up), room: ARENA_ROOM, prices };
}
// (As told by the host: only units there are, numbers that are.)
function arenaRulesValid(R) {
    if (!R || typeof R !== 'object') return null;
    const whole = (v, least) => Math.max(least, Math.floor(Number(v)) || 0), out = { round: whole(R.round, 1), need: whole(R.need, 1), level: whole(R.level, 1), pay: whole(R.pay, 1), room: whole(R.room, 1), wins: {}, prices: {}, research: {} };
    for (const t in R.wins || {}) out.wins[Number(t) | 0] = whole(R.wins[t], 0);
    for (const k in R.prices || {}) if (Object.hasOwn(BASE_UNIT_STATS, k)) { out.prices[k] = whole(R.prices[k], 1); const r = (R.research || {})['unit:' + k]; if (r && typeof r === 'object') { const o = out.research['unit:' + k] = {}; for (const s of ['energy', ...ARENA_STATS]) if (r[s] > 0) o[s] = whole(r[s], 0); } }
    return Object.keys(out.prices).length ? out : null;
}
const arenaCost = (plan, R) => { let sum = 0; for (const k in plan) sum += plan[k] * R.prices[k]; return sum; };
const arenaCount = plan => { let n = 0; for (const k in plan) n += plan[k]; return n; };
// An army made valid: units there are, as many as `pay` buys and `room` holds, in the order given.
function arenaValid(raw, R, pay = R.pay, room = R.room) {
    const out = {};
    for (const k of Object.keys(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).slice(0, 64)) {
        if (!Object.hasOwn(R.prices, k)) continue;
        const n = Math.min(Math.floor(Number(raw[k])) || 0, room, Math.floor(pay / R.prices[k]));
        if (n > 0) { out[k] = n; pay -= n * R.prices[k]; room -= n; }
    }
    return out;
}
// A random army for it: one to three kinds (or so many).
function arenaRandom(R, pay = R.pay, room = R.room, kinds = 0) {
    const units = Object.keys(R.prices).filter(k => R.prices[k] <= pay), out = {}, all = pay;
    kinds = Math.min(units.length, kinds || 1 + Math.floor(Math.random() * 3));
    for (let i = 0; i < kinds; i++) {
        const k = units.splice(Math.floor(Math.random() * units.length), 1)[0], n = Math.min(room, Math.floor((i === kinds - 1 ? pay : Math.min(pay, all * (0.3 + Math.random() * 0.3))) / R.prices[k]));
        if (n > 0) { out[k] = n; pay -= n * R.prices[k]; room -= n; }
    }
    return out;
}
// Everybody's same army when nobody buys: the chosen unit, a random one, or a random mix.
function arenaGiven(R) { const a = MODE_SETUP.army; return a !== 'mix' && a !== 'same' && Object.hasOwn(R.prices, a) ? arenaValid({ [a]: Infinity }, R) : arenaRandom(R, R.pay, R.room, a === 'mix' ? 3 : 1); }

// ---- the match of a round (matchModePrepare) ----
// (Tiles a unit stands on: main.js starterUnitFootprintTiles.)
function _arenaTiles(k) {
    const s = BASE_UNIT_STATS[k], d = occupancyFootprintCells(Number(s.collisionR) || Number(s.r) || 8) * (TILE / SIM_OCCUPANCY_SUBCELLS), side = Math.floor(TILE / d);
    return side >= 1 ? 1 / (side * side) : Math.ceil(d / TILE) ** 2;
}
// shop: { R: the round's rules, plans: { team: army }, votes: the draft it came of }.
function arenaPrepare(teams, shop) {
    const R = shop ? shop.R : arenaRules(null), S = MODE_SETUP, given = S.army === 'buy' ? null : arenaGiven(R), armies = {}, money = {};
    // (A team that bought nothing: a random army, as an AI's.)
    for (const t of teams) {
        const A = given || arenaValid(shop && shop.plans[t], R);
        armies[t] = arenaCount(A) ? A : arenaRandom(R);
        money[t] = Math.max(0, R.pay - arenaCost(armies[t], R));
    }
    // (star: what walking takes, for about as long as a fight.)
    MODE = { id: 'arena', seed: Math.floor(Math.random() * 2147483647), round: R.round, need: R.need, wins: R.wins,
        level: R.level, research: R.research, armies, money, star: R.pay * 20, zoneSeconds: Math.max(0, Math.round(S.zone * 60)), votes: (shop && shop.votes) || null };
    // The map: as much floor as all the units take up the set part of. (A drawn map is as it was drawn.)
    // (And as much as the largest of them needs on its own side of it.)
    let tiles = 0, most = 1, wide = 0;
    for (const t of teams) { let own = 0; for (const k in armies[t]) own += _arenaTiles(k) * armies[t][k]; tiles += own; wide = Math.max(wide, own); most = Math.max(most, arenaCount(armies[t])); }
    if (MAP_TYPE !== 'custom') {
        // (Rivers leave the armies strips to stand on: more room, or they begin within reach of each other.)
        const strips = MAP_TYPE === 'rivers', side = (strips ? 1.25 : 1) * Math.sqrt(Math.max(tiles / (Math.max(1, Math.min(60, S.density)) / 100), wide * teams.length / 0.35) / Math.max(0.2, 1 - VOID_DENSITY / 100));
        GRID_W = GRID_H = Math.max(strips ? 48 : 32, Math.min(MAP_SIZE_MAX, Math.ceil(side / 8) * 8));
        WORLD_W = GRID_W * TILE; WORLD_H = GRID_H * TILE;
    }
    GOLD_MINE_COUNT = ASTAR_MINE_COUNT = 0;
    // (Memory for these armies, not for the largest there could be.)
    CONFIG_MAX_POP = Math.max(256, 2 ** Math.ceil(Math.log2(most)));
}

// How many tiles nearer to its own start than to another's an army stands (main.js starterSpawnTilesFirst).
function arenaGap() { return Math.max(6, Math.sqrt(GRID_W * GRID_H) * 0.18); }

// ---- the rounds ----
// (All that a next round needs is in the match's rules: whoever is the host then can go on with it.)
// The wins as they are once this match is over.
function arenaWins() { const W = { ...MODE.wins }; if (gameOver && winner >= 0) W[winner] = (W[winner] || 0) + 1; return W; }
// The next round, for its shop (match_draft.js).
function arenaNext() { return { round: MODE.round + 1, wins: arenaWins(), votes: MODE.votes }; }
// Whether another round follows this match.
function arenaGoesOn() { return arenaOn() && gameOver && !Object.values(arenaWins()).some(n => n >= MODE.need); }
