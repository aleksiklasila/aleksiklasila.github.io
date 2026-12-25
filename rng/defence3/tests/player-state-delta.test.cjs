// The players' state the simulation worker sends the page each tick goes as
// deltas (research levels and multipliers: changed and removed keys, checked
// when a level was bought (researchLevelsVersion) or every 10th frame;
// unchanged ones in __same). Random mutations of levels, multipliers, R and
// energy, encoded and applied, must leave the page's players equal to the
// simulation's.
//   node tests/player-state-delta.test.cjs
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../src/sim/sim_frame_world.js'), 'utf8');
function instance() {
    const ctx = { Unit: class Unit { }, players: [], console, Math, Object, Array, JSON, Float64Array, Int32Array, Map, Set, WeakMap, Number, String, dirtyAreas: false, areas: [], gameTime: 0, gameOver: false, winner: null, resignedTeams: new Set(), activeTeamIds: [], pathfindBudgetByPlayer: null, astarNodeBudgetRemainingByPlayer: null, localDefeated: false };
    vm.createContext(Object.assign(ctx, { perMatch: f => f(), modeState: null, turnState: null }));
    // (sim_frame.js first, as the page and the worker load them: its gone-unit rings.)
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/sim/sim_frame.js'), 'utf8'), ctx);
    vm.runInContext(src, ctx);
    return ctx;
}
const sim = instance(), page = instance();
page.rebuildPrecomputedStatsMapPlayer = undefined;
let seed = 12345;
const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
function newPlayer() { const lv = {}; for (let i = 0; i < 20; i++) lv['unit:k' + i + ':s0'] = i % 4; const mu = {}; for (let i = 0; i < 20; i++) mu['unit:k' + i + ':s0'] = 1 + i / 7; return { energy: 100, researchPoints: 0, researchLevels: lv, researchMultipliers: mu }; }
sim.players.push(newPlayer(), newPlayer());
const mkAreas = () => Array.from({ length: 300 }, (_, id) => ({ id, active: false, multiplierLevel: 0 }));
sim.areas = mkAreas(); page.areas = mkAreas();
sim.areaDirtyIds = { ids: new Int32Array(4), n: 0, all: true };
const plain = v => JSON.parse(JSON.stringify(v));
const canon = o => JSON.stringify(Object.keys(o || {}).sort().map(k => [k, o[k]]));
let deltas = 0, sames = 0;
const lastEq = [0, 0];
for (let tick = 0; tick < 3000; tick++) {
    for (const p of sim.players) {
        if (rnd() < 0.3) p.researchPoints = Math.floor(rnd() * 1e6);
        const s = rnd();
        // (A bought level: researchLevelsVersion bumped, as data_dynamic.js applyResearchCompletion does.)
        if (s < 0.2) { const k = 'unit:k' + Math.floor(rnd() * 30) + ':s' + Math.floor(rnd() * 3); p.researchLevels[k] = (p.researchLevels[k] || 0) + 1; sim.researchLevelsVersion = (sim.researchLevelsVersion || 0) + 1; }
        else if (s < 0.23) { const ks = Object.keys(p.researchLevels); if (ks.length) delete p.researchLevels[ks[Math.floor(rnd() * ks.length)]]; }
        else if (s < 0.24) p.researchLevels = Object.assign({}, p.researchLevels);
        if (rnd() < 0.3) p.researchMultipliers['unit:k' + Math.floor(rnd() * 30) + ':s1'] = rnd() * 3;
        p.energy = Math.floor(rnd() * 1000);
    }
    if (rnd() < 0.5) { const ar = sim.areas[Math.floor(rnd() * sim.areas.length)]; if (rnd() < 0.5) ar.active = !ar.active; else ar.multiplierLevel = Math.floor(rnd() * 4); sim.dirtyAreas = true; const D = sim.areaDirtyIds; if (D.n < D.ids.length) D.ids[D.n++] = ar.id; else D.all = true; }
    if (tick === 1500) sim.players[1] = newPlayer();
    if (tick === 2000) { sim.areas = mkAreas(); sim.areas[3].active = true; }
    const st = plain(sim.simFrameEncodeState(false));
    for (const e of st.players) { if (e.__same) sames++; for (const k of ['researchLevels', 'researchMultipliers']) if (e[k] && e[k].__lvp) deltas++; }
    page.pageApplyState(st);
    for (let i = 0; i < sim.players.length; i++) {
        const a = sim.players[i], b = page.players[i];
        // (The flat maps may lag up to 10 frames when the task and queue did not change.)
        const eq = canon(b.researchLevels) === canon(a.researchLevels) && canon(b.researchMultipliers) === canon(a.researchMultipliers);
        if (eq) lastEq[i] = tick; else assert.ok(tick - lastEq[i] < 10, 'flat maps lag at tick ' + tick + ' player ' + i);
        assert.strictEqual(b.energy, a.energy);
        assert.strictEqual(b.researchPoints, a.researchPoints, 'R tick ' + tick + ' player ' + i);
    }
    for (let i = 0; i < sim.areas.length; i++) assert.ok(!!page.areas[i].active === !!sim.areas[i].active && (page.areas[i].multiplierLevel || 0) === sim.areas[i].multiplierLevel, 'area ' + i + ' tick ' + tick);
}
assert.ok(deltas > 500 && sames > 500, 'deltas ' + deltas + ' sames ' + sames);
console.log('player-state-delta ok: deltas', deltas, 'unchanged', sames);
