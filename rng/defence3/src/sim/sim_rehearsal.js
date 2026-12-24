"use strict";

// ============================================================
// THE REHEARSAL: the kernels made fast before a match, in the menu
// ============================================================
// A browser runs a wasm function's first calls in code made quickly, several times slower, and makes the fast code once
// the function has been busy for a while. So the first tick of each kind of work was a spike in every match: the first
// move order of 5,000 units took 30-40 ms where the later ones take 8. The compiled code belongs to the module, not to
// the thread that ran it: the page keeps the first simulation worker's module and gives it to every later one, and once
// in the menu a worker of its own plays eight seconds of a small match (every unit, turret and worker; walking,
// fighting, building), with that module, and is gone. Nothing of it reaches a match: only the module's code is faster.
// A match's start waits for every player's, as for their graphics (simRehearsalBusy).
// (Each worker's own JavaScript starts cold still: a few ms at the first of a thing.)
const SIM_REHEARSAL_WAIT_MS = 700, SIM_REHEARSAL_MOST_MS = 20000, SIM_REHEARSAL_TICKS = 160;
const simRehearsal = { module: null, state: '', ms: 0, from: 0, worker: null };
function _simRehearsalOn() { try { return !/[?&]rehearsal=0(?:&|$)/.test(location.search); } catch { return false; } }

// ---- on the page ----
// A simulation worker has loaded (sim_client.js): its module kept, and the rehearsal a moment later.
function simRehearsalNote(module) {
    if (!module || simRehearsal.state) return;
    if (!simRehearsal.module) simRehearsal.module = module;
    if (!_simRehearsalOn()) return;
    setTimeout(() => {
        const soon = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 3000 }) : f => setTimeout(f, 0);
        soon(simRehearse);
    }, SIM_REHEARSAL_WAIT_MS);
}
// Whether a match's start still waits for it (utils_networking.js _matchInitializationDrawing: it is let go when no
// player's page has anything left to prepare). Begun here if there was no time for it in the menu.
const SIM_REHEARSAL_HOLD_MS = 8000;
function simRehearsalBusy() {
    const R = simRehearsal;
    if (R.state === '' && R.module && _simRehearsalOn()) simRehearse(true);
    return R.state === 'running' && performance.now() - R.from < SIM_REHEARSAL_HOLD_MS;
}
function simRehearse(now = false) {
    const R = simRehearsal;
    // (In the menu; a match being made asks for it itself.)
    if (R.state || !R.module || !now && (gameStarted || typeof _simClient !== 'undefined' && _simClient && (_simClient.active || _simClient.creating))) return;
    let w;
    try { w = new Worker(SIM_CLIENT_WORKER_URL); } catch { R.state = 'failed'; return; }
    const t0 = R.from = performance.now(), end = state => { if (R.worker !== w) return; R.worker = null; R.state = state; R.ms = Math.round(performance.now() - t0); clearTimeout(late); try { w.terminate(); } catch { } };
    const late = setTimeout(() => end('late'), SIM_REHEARSAL_MOST_MS);
    R.state = 'running'; R.worker = w;
    w.onerror = ev => { ev.preventDefault(); end('failed'); };
    w.onmessage = ev => {
        const m = ev.data || {};
        if (m.type === 'loaded') w.postMessage(_simRehearsalMatch());
        else if (m.type === 'rehearsed') end(m.error ? 'failed: ' + m.error : 'done');
    };
    w.postMessage({ type: 'load', scripts: _simClientScriptUrls(), maxHelpers: 0, module: R.module, wasm64: typeof SIM_WASM64_ENABLED !== 'undefined' ? !!SIM_WASM64_ENABLED : false });
}
// Its match: the game's own rules on a small map, the same for everyone who opens the page.
function _simRehearsalMatch() {
    const config = createEditableRuntimeConfigSnapshot(), C = config.config, spawnCounts = {};
    Object.assign(C, { GRID_W: 48, GRID_H: 48, MAP_TYPE: 'arena', VOID_DENSITY: 15, CUSTOM_MAP: undefined, CONFIG_MAX_POP: 2048, GAME_MODE: 'destroy', MODE: null, MATCH_BANS: [], EXPERIMENTAL_ON: false,
        GOLD_MINE_COUNT: 40, ASTAR_MINE_COUNT: 40, STARTING_MONEY: 1e9, STARTING_ASTAR: 1e9, MAP_VISIBILITY: 'history' });
    for (const k of Object.keys(BASE_UNIT_STATS)) spawnCounts['unit:' + k] = { 1: k === 'king' ? 1 : BASE_UNIT_STATS[k].isWorker ? 10 : 30 };
    for (const k of ['pistol', 'sniper', 'fire', 'laser', 'house', 'farm', 'barrack_norm', 'barrack_fast']) if (BASE_CARD_TYPES[k]) spawnCounts['building:' + k] = { 1: 2 };
    return { type: 'rehearse', mode: 'shadow', create: true, controls: {}, ticks: SIM_REHEARSAL_TICKS, globals: {
        assign: { ..._simClientGlobals(), isMultiplayer: false, isHost: false, localPlayerId: 0, gameSeed: 12345, activeTeamIds: [0, 1], gameMode: 'destroy', fullVisibility: false, matchFullVisibility: false, lockstepStrictDebugMode: false },
        editableConfig: encodeFunctionsForTransport(config), startingResources: { researchLevels: {}, spawnCounts } } };
}

// ---- in its worker (sim_worker.js) ----
function simRehearsalRun(msg) {
    let error = '';
    try {
        _simStart(msg);
        const order = (team, action) => {
            const own = [], far = units.find(u => u.owner !== team && !u.dead);
            for (const u of units) if (u.owner === team && !u.dead && !u.workerState) own.push(u.id);
            if (far && own.length) processActions([{ action, teamId: team, unitIds: own, targetX: far.x, targetY: far.y }], team);
        };
        for (let i = 0; i < msg.ticks; i++) {
            simDk = 1;
            // (They meet, part, and meet again; what a fight leaves builds in between.)
            if (i % 40 === 5) { order(0, 'attackMove'); order(1, i < 80 ? 'attackMove' : 'move'); }
            if (i % 40 === 25) { order(0, 'move'); order(1, 'attackMove'); }
            gameTick();
            currentTick++;
            _simEvReset();
            if (gameOver) break;
        }
    } catch (err) { error = String(err && err.message || err).slice(0, 200); }
    _simPost({ type: 'rehearsed', error, ticks: currentTick, units: typeof units !== 'undefined' ? units.length : 0 });
}
