"use strict";

// Bottom bar between the side panels: every thing type as a tile in a grid
// of fixed cells (all shown, no scrolling), each at the same cell from match
// to match: a fixed layout, the player's own once they drag a tile to another
// cell (unless locked, layout_edit.js; in localStorage; a free cell takes it, a taken one swaps). Things
// the player has: a green border; none: grey. Click: its menu in the left
// panel (rates, production queue, upgrades bought with R, selection, boosts)
// with its stats, and its building (a unit's spawner) picked to place. Right
// click: select every one of it.
// The bottom-left corner shows the player's research points (R).

const BB_REFRESH_MS = 250;
const BB_WORKER_ENERGY_SOURCE = {
    collector: 'collect', salvager_unit: 'salvage', researcher_unit: 'research', builder_unit: 'builder', healer_unit: 'healer'
};
const bb = {
    els: null,
    order: [],              // every thing id, by cell (_bbLayout)
    cell: new Map(),        // id -> its cell (row * cols + col)
    cols: 0, rows: 1, layoutVer: 0,
    press: null,            // pointer press / drag state
    menu: null,             // { type: 'thing', id, el, html, pressed } (el: #bb-menu-host)
};
// (The match's: what it shows of it. The elements, the layout and an open menu are the page's.)
perMatch(() => Object.assign(bb, {
    rates: null,            // per-thing and total ⚡/s and ★/s, refreshed with the bar
    owner: -1,
    lastGameTime: -1,
    lastRefresh: 0, waits: 0,
    things: new Map(),      // id -> { id, kind, key, isUnit, count, idle }
    thingsSig: '',
    rLabelR: NaN, rLabelRate: '',
    boostPending: null
}));

function _bbEscape(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Whole numbers, compact above 1000 (4 -> "4", 12345 -> "12.3K").
function _bbFmtInt(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    return formatCompactNumber(n);
}

function _bbFmtEnergy(n) {
    return '⚡' + formatCompactNumber(Math.max(0, Number(n) || 0));
}

function _bbThingLabel(kind, key) {
    return kind === 'unit' ? getUnitDisplayName(key) : getBuildingDisplayName(key);
}

// Outline colour by category, so kinds read at a glance.
const BB_CATEGORY = {
    unit: { color: '#ff9f43', label: 'Combat unit' },
    worker: { color: '#48dbfb', label: 'Worker unit' },
    barrack: { color: '#ff6b6b', label: 'Barrack' },
    turret: { color: '#b18cff', label: 'Turret' },
    producer: { color: '#3ddc84', label: 'Worker building' },
    floor: { color: '#d4a373', label: 'Floor' },
    other: { color: '#f6e05e', label: 'Building' },
};

function _bbThingCategory(kind, key) {
    if (kind === 'unit') return (BASE_UNIT_STATS[key] || {}).isWorker ? 'worker' : 'unit';
    if (key.startsWith('barrack_')) return 'barrack';
    if (BUILD_CATEGORIES.towers.includes(key)) return 'turret';
    if (BUILD_CATEGORIES.floor.includes(key)) return 'floor';
    if (getSpawnedUnitTypeForBuildingKey(key)) return 'producer';
    return 'other';
}


// ---------------------------------------------------------------- data

function _bbCollectThings(owner) {
    let map = new Map();
    let add = (kind, key, idle) => {
        if (!key) return;
        let id = `${kind}:${key}`;
        let info = map.get(id);
        if (!info) {
            info = { id, kind, key, isUnit: kind === 'unit', count: 0, idle: 0 };
            map.set(id, info);
        }
        info.count++;
        if (idle) info.idle++;
    };
    const groups = typeof getFrameUnitSummary === 'function' ? getFrameUnitSummary(owner) : null;
    if (groups) {
        for (const [key, n] of groups) {
            const id = 'unit:' + key;
            map.set(id, {id,kind:'unit',key,isUnit:true,count:n.total,idle:n.idle});
        }
    } else for (let u of units) {
        if (!u || u.dead || u.owner !== owner) continue;
        add('unit', String(u.unitType || ''), _isInfoPanelUnitIdleLike(u));
    }
    const buildings=typeof getFrameBuildingSummary==='function'?getFrameBuildingSummary(owner):null;
    if(buildings)for(const [key,n] of buildings.stats){
        const id='building:'+key;map.set(id,{id,kind:'building',key,isUnit:false,count:n.total,idle:n.idle});
    }
    else for (let e of _getOwnedInfoPanelBuildings(owner)) {
        add('building', String(getEntityStatsCalcType(e) || ''), _isInfoPanelBuildingIdleLike(e));
    }
    if (SHRINES_ENABLED && BASE_CARD_TYPES.shrine) add('building', 'shrine', false);
    return map;
}

// Every thing in the default order: the shrine, the shop's buildings by tab, other researchable buildings, then
// the units.
function _bbDefaultIds() {
    let out = [], seen = new Set();
    let push = id => { if (!seen.has(id)) { seen.add(id); out.push(id); } };
    if (SHRINES_ENABLED && BASE_CARD_TYPES.shrine) push('building:shrine');
    for (let tab of Object.keys(BUILD_CATEGORIES)) for (let key of BUILD_CATEGORIES[tab]) if (BASE_CARD_TYPES[key]) push(`building:${key}`);
    for (let t of RESEARCH_THINGS) if (t.kind === 'building') push(`building:${t.key}`);
    for (let key of RESEARCH_THINGS.filter(t => t.kind === 'unit').map(t => t.key).sort(_compareInfoPanelUnitTypes)) push(`unit:${key}`);
    return out;
}
// The grid: fixed cells, as many columns as fit the bar's width (never wider: no horizontal scroll bar); rows: as
// many as fit its height when the player sized it, more (a vertical scroll bar) only when the things do not fit
// in those; else as many as the things and the cells they want take. Each thing wants its saved cell (the player's, localStorage) or its
// default one (the default order, row by row in BB_DEFAULT_ROWS rows: the same at any bar size): there when that
// cell is in the grid and free, else at the free cell nearest to it (the things that wanted higher rows first), so
// they fill the room and stay about where the player put them. (bb.fitCols / fitRows: from a ResizeObserver on the
// bar, no layout reads here.)
// (A touch screen's bar has fewer columns: the default order row by row there, and its own saved places: a tile moved
// there leaves a PC's as they are.)
const BB_LAYOUT_STORE = 'defence3.bottomBarLayout';
const _bbStore = () => BB_LAYOUT_STORE + (bb.touch || '');
const BB_CELL_W = 38, BB_CELL_H = 36, BB_GAP = 2, BB_DEFAULT_ROWS = 3;
function _bbLoadSaved() {
    let saved = {};
    try { const v = JSON.parse(localStorage.getItem(_bbStore()) || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) saved = v; } catch (_) { }
    bb.saved = saved;
}
function _bbLayout() {
    const touch = typeof mobileUiPanels === 'function' && mobileUiPanels() ? 'Touch' : '';
    if (touch !== (bb.touch || '')) { bb.touch = touch; _bbLoadSaved(); }
    const ids = _bbDefaultIds();
    for (const id of bb.things.keys()) if (!ids.includes(id)) ids.push(id);
    const n = ids.length, C = Math.max(1, bb.fitCols || 19), saved = bb.saved || {}, D = touch ? C : Math.ceil(n / BB_DEFAULT_ROWS);
    const want = ids.map((id, k) => gridCellSaved(saved[id]) ? saved[id] : [k % D, Math.floor(k / D)]);
    // (Rows the things may take: those that fit the sized bar, else those of the cells wanted that are in the grid; as
    // many as the things need at least. No more: at a narrow window those without a cell made row upon row of a few.)
    const R = Math.max(bb.fitRows > 0 ? bb.fitRows : want.reduce((m, p) => p[0] < C ? Math.max(m, p[1] + 1) : m, 1), Math.ceil(n / C));
    bb.cols = C;
    bb.cell = gridPlaceTiles(ids, want, C, R);
    _bbLayoutDerive();
}
function _bbLayoutDerive() {
    bb.order = [...bb.cell.keys()].sort((a, b) => bb.cell.get(a) - bb.cell.get(b));
    let max = 0;
    for (const v of bb.cell.values()) if (v > max) max = v;
    bb.rows = Math.max(bb.fitRows || 0, Math.floor(max / bb.cols) + 1);
    bb.layoutVer++;
}
// The things the player moved (and any never saved, at their cells now) kept for later matches.
// After a drop (bb.cell as it is now), layout_edit.js gridSaveTiles. Laid out again from that at once: what shows is
// what a reload lays out.
function _bbLayoutSave(moved) {
    gridSaveTiles(bb.saved || (bb.saved = {}), bb.cell, bb.cols, moved);
    bottomBarLayoutSet(bb.saved);
}
function bottomBarLayoutSet(saved) {
    bb.saved = saved;
    try { localStorage.setItem(_bbStore(), JSON.stringify(saved)); } catch (_) { }
    _bbLayout();
    _bbForceRerender();
}
// Every tile at its default place, on every kind of screen.
function bottomBarLayoutDefault() {
    try { for (const t of ['', 'Touch']) localStorage.removeItem(BB_LAYOUT_STORE + t); } catch (_) { }
    bottomBarLayoutSet({});
}
// A thing outside the defaults (not expected): laid out again with it.
function _bbSyncOrder(map) {
    for (let id of map.keys()) if (!bb.cell.has(id)) { _bbLayout(); return; }
}
// The bar's room changed (its ResizeObserver): the grid laid out again when its columns or rows would differ.
function _bbFitTo(w, h) {
    const P = BB_CELL_W + BB_GAP, Q = BB_CELL_H + BB_GAP;
    const cols = Math.max(1, Math.floor((w + BB_GAP) / P));
    const rows = bb.els.bar.classList.contains('bb-sized') ? Math.max(1, Math.floor((h + BB_GAP) / Q)) : 0;
    if (cols === bb.fitCols && rows === bb.fitRows) return;
    bb.fitCols = cols; bb.fitRows = rows;
    if (!bb.saved || bb.press) return;
    _bbLayout();
    _bbForceRerender();
}

function _bbThingInfo(id) {
    let info = bb.things.get(id);
    if (info) return info;
    let [kind, key] = String(id).split(':');
    return { id, kind, key, isUnit: kind === 'unit', count: 0, idle: 0 };
}

// Producers of a thing: the buildings that spawn it (a unit) or the building
// type itself when it spawns something.
function _bbProducerKeysForThing(info) {
    if (!info.isUnit) return getSpawnedUnitTypeForBuildingKey(info.key) ? [info.key] : [];
    let out = [];
    for (let key in BASE_CARD_TYPES) {
        if (getSpawnedUnitTypeForBuildingKey(key) === info.key) out.push(key);
    }
    return out;
}

function _bbShopKeyForThing(info) {
    let inShop = (key) => Object.keys(BUILD_CATEGORIES).some(tab => BUILD_CATEGORIES[tab].includes(key));
    if (!info.isUnit) return inShop(info.key) ? info.key : null;
    return _bbProducerKeysForThing(info).find(inShop) || null;
}

function _bbProducerQueueState(info, owner) {
    let keys = _bbProducerKeysForThing(info);
    if (keys.length <= 0) return null;
    let isWorker = !keys[0].startsWith('barrack_');
    let pool = isWorker
        ? collectorSpawners.filter(s => s && s.owner === owner && keys.includes(s.type))
        : barracks.filter(b => b && b.owner === owner && keys.includes(getEntityStatsCalcType(b)));
    let ready = pool.filter(p => p.energy > 0 && !p.underConstruction);
    let queued = 0;
    for (let p of ready) queued += (p.spawnQueue || []).length;
    let count = Math.max(1, Math.floor(queuePurchaseMultiplier || 1));
    let unitCost = ready.length > 0 && typeof ready[0].getUnitCost === 'function' ? ready[0].getUnitCost() : 0;
    return {
        isWorker,
        ready,
        coords: ready.map(p => ({ gx: p.gx, gy: p.gy })),
        queued,
        cap: ready.length * (isWorker ? 10 : 20),
        cost: unitCost * count,
        count,
        progress: getSpawnerGroupEnergyProgress(ready),
        producerLabel: getBuildingDisplayName(keys[0]),
    };
}

// (★ sums by unit type, reused: _bbComputeRates.)
let _bbAstarSums; perMatch(() => { _bbAstarSums = { index: new Map(), names: [], sums: new Float64Array(32), seen: new Uint8Array(32) }; });
// Every thing's ⚡/s and ★/s plus the totals, in one pass over the logs.
// Units: work income (workers) minus upkeep, and ★ used moving. Buildings: upkeep.
function _bbComputeRates(owner) {
    let sec = ENERGY_DELTA_DEFAULT_WINDOW_SECONDS;
    let upkeep = typeof getPlayerUpKeepBreakdown === 'function' ? getPlayerUpKeepBreakdown(owner) : { total: 0, unitTypes: {}, buildingTypes: {} };
    let bySource = Object.create(null);
    for (let src of new Set(Object.values(BB_WORKER_ENERGY_SOURCE))) bySource[src] = getPlayerEnergyDeltaRate(owner, src, sec);
    let astarByUnit = Object.create(null);
    let astarTotal = 0;
    let cutoff = gameTime - Math.max(1, Math.floor(TICK_RATE * sec));
    // (Sums by unit type in a typed array: a double added to an object's
    // property is a new heap number each time, thousands of log rows a
    // refresh in a battle: ~250 KB of garbage a second.)
    const A = _bbAstarSums, DL = typeof _deltaList === 'function' && _DELTA_STORE_ON ? _deltaList('a', owner) : null, log = DL ? [] : _ensureAstarLogPlayer(owner) || [];
    A.sums.fill(0, 0, A.names.length); A.seen.fill(0, 0, A.names.length);
    // (By the running sums: a series per unit type and source, hud.js _deltaStore.)
    if (DL) {
        const w = Math.max(1, Math.floor(TICK_RATE * sec));
        for (let i = 0; i < DL.length; i++) {
            const s = DL[i], d = _deltaWindow(s, s.c, w);
            if (d === 0) continue; // (a type with none: read as 0 either way)
            let k = A.index.get(s.unitType);
            if (k === undefined) {
                k = A.names.length; A.index.set(s.unitType, k); A.names.push(s.unitType);
                if (k >= A.sums.length) { const x = new Float64Array(A.sums.length * 2), f = new Uint8Array(x.length); x.set(A.sums); f.set(A.seen); A.sums = x; A.seen = f; }
            }
            A.sums[k] += d; A.seen[k] = 1; astarTotal += d;
        }
    }
    // (Newest back to the window's start: the log is in tick order.)
    for (let i = log.length - 1; i >= 0; i--) {
        const ev = log[i];
        if (!ev) continue;
        if (!(ev.tick >= cutoff)) break;
        let d = Number.isFinite(Number(ev.delta)) ? Number(ev.delta) : -(Math.max(0, Number(ev.used) || 0));
        let k = A.index.get(ev.unitType);
        if (k === undefined) {
            k = A.names.length; A.index.set(ev.unitType, k); A.names.push(ev.unitType);
            if (k >= A.sums.length) { const s = new Float64Array(A.sums.length * 2), f = new Uint8Array(s.length); s.set(A.sums); f.set(A.seen); A.sums = s; A.seen = f; }
        }
        A.sums[k] += d; A.seen[k] = 1;
        astarTotal += d;
    }
    for (let k = 0; k < A.names.length; k++) if (A.seen[k]) astarByUnit[A.names[k]] = A.sums[k] / sec;
    // The totals (the bottom-left corner): over the windows the right
    // panel's totals use (its 1s/10s/30s/60s buttons), so both say the same.
    let energySec = typeof getEnergyDeltaWindowSeconds === 'function' ? getEnergyDeltaWindowSeconds('total') : sec;
    let astarSec = typeof getAstarWindowSeconds === 'function' ? getAstarWindowSeconds('total') : sec;
    if (astarSec !== sec && DL) {
        astarTotal = 0;
        const w = Math.max(1, Math.floor(TICK_RATE * astarSec));
        for (let i = 0; i < DL.length; i++) astarTotal += _deltaWindow(DL[i], DL[i].c, w);
    } else if (astarSec !== sec) {
        astarTotal = 0;
        let from = gameTime - Math.max(1, Math.floor(TICK_RATE * astarSec));
        const L = _ensureAstarLogPlayer(owner) || [];
        for (let i = L.length - 1; i >= 0; i--) {
            const ev = L[i];
            if (!ev) continue;
            if (!(ev.tick >= from)) break;
            astarTotal += Number.isFinite(Number(ev.delta)) ? Number(ev.delta) : -(Math.max(0, Number(ev.used) || 0));
        }
    }
    return {
        sec, upkeep, bySource, astarByUnit, energySec, astarSec,
        energyTotal: getPlayerEnergyDeltaRate(owner, '', energySec) - (Number(upkeep.total) || 0),
        astarTotal: astarTotal / astarSec,
    };
}

function _bbThingRates(info, out = { energy: 0, astar: null, sec: 0 }) {
    let R = bb.rates;
    out.energy = 0; out.astar = null; out.sec = R ? R.sec : ENERGY_DELTA_DEFAULT_WINDOW_SECONDS;
    if (!R) return out;
    if (info.isUnit) {
        let src = BB_WORKER_ENERGY_SOURCE[info.key];
        out.energy = (src ? (R.bySource[src] || 0) : 0) - (Number(R.upkeep.unitTypes[info.key]) || 0);
        out.astar = R.astarByUnit[info.key] || 0;
    } else out.energy = -(Number(R.upkeep.buildingTypes[info.key]) || 0);
    return out;
}
let _bbRatesScratch; perMatch(() => { _bbRatesScratch = { energy: 0, astar: null, sec: 0 }; });

// Compact signed rate: "-0.5", "+12", "-1.2K"; "0" when negligible.
function _bbFmtRateShort(v) {
    if (!Number.isFinite(v) || Math.abs(v) < 0.05) return '0';
    let a = Math.abs(v);
    let body = formatCompactNumber(a);
    return (v > 0 ? '+' : '-') + body;
}

function _bbRateClass(v) {
    return !Number.isFinite(v) || Math.abs(v) < 0.05 ? 'bb-r0' : v > 0 ? 'bb-rpos' : 'bb-rneg';
}

// ---------------------------------------------------------------- DOM

function _bbEnsureDom() {
    if (bb.els) return bb.els;
    let bar = document.getElementById('bottom-bar');
    if (!bar) return null;
    bb.els = {
        bar,
        things: document.getElementById('bb-things'),
        researchLabel: document.getElementById('bb-research-label'),
        thingsLabel: document.getElementById('bb-things-label'),
    };
    bar.addEventListener('pointerdown', _bbOnPointerDown);
    bar.addEventListener('contextmenu', ev => ev.preventDefault());
    // (The bar's room for the grid: after layout, never read in a frame.)
    bb.els.wrap = bb.els.things.parentElement;
    if (typeof ResizeObserver === 'function') new ResizeObserver(es => { const r = es[es.length - 1].contentRect; _bbFitTo(r.width, r.height); }).observe(bb.els.wrap);
    return bb.els;
}

function _bbResetForNewMatch() {
    bb.things = new Map();
    _bbLoadSaved();
    _bbLayout();
    bb.thingsSig = '';
    bb.rLabelR = NaN;
    closeBottomBarMenus();
}

// (busy: another UI write had this frame: the refresh waits for the next one, two at most: at a few frames a second
// every frame had one, and the bar stayed empty. Returns whether it refreshed.)
function updateBottomBar(now, busy = false) {
    let els = _bbEnsureDom();
    if (!els) return;
    if (!gameStarted || !players[localPlayerId]) return;
    if (bb.owner !== localPlayerId || gameTime < bb.lastGameTime) {
        _bbResetForNewMatch();
        bb.owner = localPlayerId;
    }
    bb.lastGameTime = gameTime;

    if (now - bb.lastRefresh < BB_REFRESH_MS) return false;
    if (busy && ++bb.waits < 3) return false;
    bb.waits = 0;
    bb.lastRefresh = now;

    // (The counts walk every unit and building: twice a second at most, and
    // at once for another player or map.)
    if (bb.thingsOwner !== localPlayerId || bb.thingsGrid !== grid || ((bb.thingsTick !== gameTime || bb.thingsUnits !== units) && !(now - (bb.thingsAt || -Infinity) < 500))) {
        bb.thingsAt = now;
        bb.things = _bbCollectThings(localPlayerId);
        bb.thingsTick = gameTime; bb.thingsOwner = localPlayerId; bb.thingsUnits = units; bb.thingsGrid = grid;
    }
    _bbSyncOrder(bb.things);
    bb.rates = _bbComputeRates(localPlayerId);
    _bbRenderTotals();
    _bbRenderResearchLabel();

    // Never swap the DOM under a press: the press may still become a click or drag.
    // (Nor where the bar is not shown: the touch interface's full map.)
    if (!bb.press && !(typeof mobileUiFullMap === 'function' && mobileUiFullMap())) {
        _bbRenderThings();
    }
    if (bb.menu) _bbRenderMenu();
    return true;
}

function _bbRenderTotals() {
    // (The totals now live in the bottom-left stack, updateHUD.)
    if (!bb.els.thingsLabel) return;
    let R = bb.rates;
    let row = (v, glyph, res) => `<span class="bb-lv ${_bbRateClass(v)}" style="color:${getDeltaRateColor(v, res)}">${_bbFmtRateShort(v)}</span><span class="bb-lu">${glyph}<span class="bb-per">/s</span></span>`;
    let html = row(R.energyTotal, '<span class="bb-glyph">⚡</span>', 'energy') + row(R.astarTotal, '<span class="bb-glyph bb-star">★</span>', 'astar');
    if (bb.els.thingsLabel.innerHTML !== html) bb.els.thingsLabel.innerHTML = html;
}

// ---------------------------------------------------------------- boosts
// Two rows of slots at the bottom of a thing's menu: the ★ boost (units
// only) over the energy boost; a slot is a step, a thing level (data_dynamic.js
// BOOSTS). A click on a slot sets the boost to it (on the last filled one:
// one less). What the simulation holds is shown filled; an order on its way
// shows at once, and filled slots brighten over the time the thing's units
// and buildings take to follow (their staggered refresh). A resource in debt:
// its boosts are off, the slots hollow.
const BB_BOOST_APPLY_MS = 2500;
function _bbBoostState(info, res) {
    let branch = info.kind === 'building' ? 'building' : 'unit';
    let key = typeof _boostThingKey === 'function' ? _boostThingKey(branch, info.key) : info.key;
    let steps = typeof getPlayerThingBoost === 'function' ? getPlayerThingBoost(localPlayerId, branch, key, res) : 0;
    let id = info.id + '/' + res, pending = bb.boostPending && bb.boostPending[id], now = performance.now();
    // (An order sent: shown until the simulation has it, or its tick has run and a few seconds passed.)
    if (pending && (pending.steps === steps || !localOrderShownAhead(pending.at, pending.tick, 3000))) { delete bb.boostPending[id]; pending = null; }
    let shown = pending ? pending.steps : steps;
    let seen = bb.boostSeen || (bb.boostSeen = {});
    if (!seen[id] || seen[id].steps !== shown) seen[id] = { steps: shown, at: seen[id] ? now : -Infinity };
    return { steps: shown, on: typeof isPlayerBoostOn !== 'function' || isPlayerBoostOn(localPlayerId, res), age: now - seen[id].at, at: seen[id].at };
}
// (A step's levels: +L1, +L2, +L4, +L8.)
function _bbBoostLevels(steps) { return typeof boostStepLevels === 'function' ? boostStepLevels(steps) : steps; }
function _bbBoostMult(steps) { return '+L' + _bbBoostLevels(steps); }
// The stat names a boost leaves alone (energy boost) or raises (★ boost) for a thing (data_dynamic.js
// BOOST_EXEMPT_STATS, BOOST_ASTAR_STATS; a building's speed and ★ / tile take no boost), by the thing's stats.
function _bbBoostStatNames(info, res) {
    const thing = getResearchThing(info.kind, info.key);
    const keys = thing && Array.isArray(thing.stats) ? thing.stats.map(s => s.statKey) : ['energy', 'speed', 'astarCost'];
    const name = k => (typeof RESEARCH_STAT_LABELS !== 'undefined' && RESEARCH_STAT_LABELS[k]) || k;
    if (res === 'astar') return keys.filter(k => BOOST_ASTAR_STATS.has(k)).map(name);
    return keys.filter(k => BOOST_EXEMPT_STATS.has(k) || BOOST_ASTAR_STATS.has(k)).map(name);
}
// One slot's own words (its hover text).
function _bbBoostSlotText(info, res, step, st) {
    const glyph = res === 'astar' ? '★' : '⚡', n = _bbBoostLevels(step);
    if (step <= 0) return `${glyph} no boost${st.steps === 0 ? ' (now)' : ': click to remove the boost'}`;
    let s;
    if (res === 'astar') s = `${glyph} +L${n}: Increase ${_bbBoostStatNames(info, res).join(' and ') || 'Speed and ★ / tile'} level by ${n}`;
    else {
        const exc = _bbBoostStatNames(info, res);
        s = `${glyph} +L${n}: Increase every stat level by ${n}` + (exc.length ? `\nExceptions: ${exc.join(', ')}` : '');
    }
    s += res === 'astar' ? `\nCost: ★ / tile as ${n} level${n > 1 ? 's' : ''} higher; needs ★ above 0` : `\nCost: upkeep as ${n} level${n > 1 ? 's' : ''} higher; needs ⚡ above 0`;
    if (step === st.steps) s += st.on ? '\n(now)' : `\n(chosen; off while ${glyph} is below 0)`;
    return s;
}
// (The rows by what they show: made once, the same string after. Made
// anew for every tile each quarter second in a battle, with each slot's
// escaped hover text, they were the bar's largest garbage.)
const _bbBoostHtmlCache = new Map();
function _bbBoostHtml(info) {
    let max = typeof BOOST_MAX_STEPS === 'number' ? BOOST_MAX_STEPS : 4;
    let state = res => {
        let st = _bbBoostState(info, res);
        // (The same text for the whole time it is taken up: the row is
        // only made again when what it shows changes.)
        let fresh = st.steps > 0 && st.on && st.age < BB_BOOST_APPLY_MS ? ` data-since="${Math.round(st.at)}"` : '';
        return { st, fresh, key: st.steps + (st.on ? '' : '!') + fresh };
    };
    let row = (res, S) => {
        let st = S.st, fresh = S.fresh;
        let cls = 'bb-boost-row bb-boost-' + (res === 'astar' ? 'a' : 'e') + (st.on ? '' : ' bb-boost-off') + (st.steps > 0 ? ' bb-boost-set' : '');
        let html = `<div class="${cls}${fresh ? ' bb-boost-applying' : ''}"${fresh}>`;
        // (The first slot is x1, no boost: always there, always filled.)
        for (let i = 0; i <= max; i++) html += `<i class="${i <= st.steps ? 'on' : ''}${i === 0 ? ' bb-boost-x1' : ''}" data-bb-boost="${res}" data-step="${i}" title="${_bbEscape(_bbBoostSlotText(info, res, i, st))}"></i>`;
        return html + '</div>';
    };
    let a = info.isUnit ? state('astar') : null, e = state('energy');
    let key = info.id + '|' + max + '|' + (a ? a.key : '-') + '|' + e.key;
    let html = _bbBoostHtmlCache.get(key);
    if (html !== undefined) return html;
    // (A thing without a ★ boost: its one row as tall as two.)
    html = `<div class="bb-boost">${a ? row('astar', a) : ''}${row('energy', e)}</div>`;
    if (_bbBoostHtmlCache.size >= 256) _bbBoostHtmlCache.clear();
    _bbBoostHtmlCache.set(key, html);
    return html;
}
// A click on a slot: the order, shown at once.
function _bbOnBoostClick(slot) {
    let box = slot.closest('[data-bb-thing]');
    if (!box || !gameStarted || gameOver) return;
    let info = _bbThingInfo(box.dataset.bbThing), res = slot.dataset.bbBoost === 'astar' ? 'astar' : 'energy';
    let steps = Math.max(0, Math.floor(Number(slot.dataset.step) || 0));
    const previous = _bbBoostState(info, res).steps;
    if (steps === previous) return;
    const pending = (bb.boostPending || (bb.boostPending = {}))[info.id + '/' + res] = { steps, at: performance.now(), tick: -1 };
    const tick = queueAction({ action: 'setBoost', kind: info.kind === 'building' ? 'building' : 'unit', key: info.key, res, steps });
    if (Number.isFinite(tick)) pending.tick = tick;
    bb.thingsSig = '';
    if (!bb.press) _bbRenderThings();
    if (bb.menu) _bbRenderMenu(true);
}

function _bbThingClass(info, id) {
    const open = bb.menu && bb.menu.type === 'thing' && bb.menu.id === id;
    return 'bb-thing' + (info.isUnit ? ' bb-unit' : '') + (info.count <= 0 ? ' bb-none' : '') + (open ? ' bb-open' : '');
}
function _bbThingTitle(info, rates, energyText, astarText) {
    const cat = BB_CATEGORY[_bbThingCategory(info.kind, info.key)].label;
    return `${_bbThingLabel(info.kind, info.key)} (${cat}): ${info.count > 0 ? `${info.count}, ${info.idle} idle` : 'none owned'}\n`
        + `⚡ ${energyText}/s · ★ ${astarText}/s (last ${rates.sec}s)\n`
        + 'Click: menu (upgrades, boosts) and place · Right click: select all (Shift or Ctrl: add) · Drag: move it';
}
// A whole tile's markup (the grid laid out anew).
function _bbThingHtml(id) {
    let info = _bbThingInfo(id);
    let rates = _bbThingRates(info);
    let astarText = rates.astar === null ? '–' : _bbFmtRateShort(rates.astar);
    return { id, cls: _bbThingClass(info, id), title: _bbThingTitle(info, rates, _bbFmtRateShort(rates.energy), astarText), body: _bbThingBodyHtml(info, rates, astarText), key: info.key, rates, astarText };
}
function _bbThingBodyHtml(info, rates, astarText) {
    return `<img src="${getItemThumbnail(info.key, 20)}" width="20" height="20" alt="" draggable="false">`
        + `<span class="bb-rate bb-rate-e ${_bbRateClass(rates.energy)}" style="color:${getDeltaRateColor(rates.energy, 'energy')}">${_bbFmtRateShort(rates.energy)}<span class="bb-glyph">⚡</span></span>`
        + `<span class="bb-rate bb-rate-a ${rates.astar === null ? 'bb-r0' : _bbRateClass(rates.astar)}"${rates.astar === null ? '' : ` style="color:${getDeltaRateColor(rates.astar, 'astar')}"`}>${astarText}<span class="bb-glyph bb-star">★</span></span>`;
}
function _bbCellArea(i) { return `grid-area:${Math.floor(i / bb.cols) + 1} / ${i % bb.cols + 1}`; }
function _bbThingPartsHtml(p) {
    return `<div class="${p.cls}" data-id="${_bbEscape(p.id)}" title="${_bbEscape(p.title)}" style="${_bbCellArea(bb.cell.get(p.id))}"><span class="bb-thing-body">${p.body}</span></div>`;
}

function _bbRenderThings() {
    let els = bb.els;
    // (What colours or opens the tiles: all of them written when it changed.)
    const sig = bb.layoutVer + '#' + (bb.menu && bb.menu.type === 'thing' ? bb.menu.id : '')
        + '#' + formatCompactNumber(getPlayerDeltaFlowScale(localPlayerId, 'energy')) + '/' + formatCompactNumber(getPlayerDeltaFlowScale(localPlayerId, 'astar'));
    const all = sig !== bb.thingsSig;
    bb.thingsSig = sig;
    // (Per tile what it shows, kept: count, idle and the rates' texts. A tile whose values changed is written in
    // place; its markup, a key and a rates object were made for every tile at every refresh, only to be compared.)
    const T = bb.tileShown || (bb.tileShown = new Map()), order = bb.order;
    if (bb.shownLayout !== bb.layoutVer) {
        bb.shownLayout = bb.layoutVer;
        let html = '';
        for (let i = 0; i < order.length; i++) {
            const p = _bbThingHtml(order[i]), info = _bbThingInfo(order[i]);
            html += _bbThingPartsHtml(p);
            T.set(order[i], { count: info.count, idle: info.idle, et: _bbFmtRateShort(p.rates.energy), at: p.astarText, title: p.title });
        }
        // (The free cells, after the tiles: the tiles stay the first children.)
        const taken = new Set(bb.cell.values());
        for (let i = 0; i < bb.rows * bb.cols; i++) if (!taken.has(i)) html += `<div class="bb-cell-free" data-cell="${i}" style="${_bbCellArea(i)}"></div>`;
        els.things.style.setProperty('--bb-cols', bb.cols);
        els.things.innerHTML = html;
        return;
    }
    const kids = els.things.children, rates = _bbRatesScratch;
    for (let i = 0; i < order.length; i++) {
        const id = order[i], el = kids[i], info = _bbThingInfo(id);
        if (!el) break;
        _bbThingRates(info, rates);
        const et = _bbFmtRateShort(rates.energy), at = rates.astar === null ? '–' : _bbFmtRateShort(rates.astar);
        let st = T.get(id);
        if (!st) T.set(id, st = { count: NaN, idle: NaN, et: '', at: '', title: '' });
        if (!all && st.count === info.count && st.idle === info.idle && st.et === et && st.at === at) continue;
        st.count = info.count; st.idle = info.idle; st.et = et; st.at = at;
        const cls = _bbThingClass(info, id);
        if (el.className !== cls) el.className = cls;
        const title = _bbThingTitle(info, rates, et, at);
        if (st.title !== title) { if (hoverTextOf(el) !== title) el.setAttribute('title', title); st.title = title; }
        _bbWriteThingBody(el.lastElementChild, info, rates, et, at);
    }
}

// A tile's rates written into its spans (text, class, colour): no markup
// parsed or nodes replaced at a refresh (a template and replaceChildren per
// changed tile was ~40 ms of a frame after a big selection was let go).
const _BB_RATE_E_CLS = { 'bb-r0': 'bb-rate bb-rate-e bb-r0', 'bb-rpos': 'bb-rate bb-rate-e bb-rpos', 'bb-rneg': 'bb-rate bb-rate-e bb-rneg' };
const _BB_RATE_A_CLS = { 'bb-r0': 'bb-rate bb-rate-a bb-r0', 'bb-rpos': 'bb-rate bb-rate-a bb-rpos', 'bb-rneg': 'bb-rate bb-rate-a bb-rneg' };
function _bbWriteThingBody(body, info, r, et, astarText) {
    const img = body.children[0], e = body.children[1], a = body.children[2];
    if (!img || !e || !a || img.tagName !== 'IMG' || !e.firstChild || e.firstChild.nodeType !== 3 || !a.firstChild || a.firstChild.nodeType !== 3) { _bbPatchThingBody(body, _bbThingBodyHtml(info, r, astarText)); return; }
    // (The URL written last, kept: reading the attribute back copied the ~1.6 KB data: URL at every compare.)
    const src = getItemThumbnail(info.key, 20);
    if (img._bbSrc !== src) { if (img.getAttribute('src') !== src) img.setAttribute('src', src); img._bbSrc = src; }
    const ec = _BB_RATE_E_CLS[_bbRateClass(r.energy)], ecol = getDeltaRateColor(r.energy, 'energy');
    if (e.firstChild.nodeValue !== et) e.firstChild.nodeValue = et;
    if (e.className !== ec) e.className = ec;
    if (e._col !== ecol) { e.style.color = ecol; e._col = ecol; }
    const ac = _BB_RATE_A_CLS[r.astar === null ? 'bb-r0' : _bbRateClass(r.astar)], acol = r.astar === null ? '' : getDeltaRateColor(r.astar, 'astar');
    if (a.firstChild.nodeValue !== astarText) a.firstChild.nodeValue = astarText;
    if (a.className !== ac) a.className = ac;
    if (a._col !== acol) { a.style.color = acol; a._col = acol; }
}
// Replace a tile's rates but keep its thumbnail element. A new <img> with a
// data: URL is decoded again at raster time: with a few hundred tiles every
// quarter second, that blocked the compositor for ~75 ms and stuttered the
// camera slide.
function _bbPatchThingBody(body, html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const fresh = tpl.content.firstElementChild, old = body.firstElementChild;
    if (old && fresh && old.tagName === 'IMG' && fresh.tagName === 'IMG' && old.getAttribute('src') === fresh.getAttribute('src')) fresh.replaceWith(old);
    body.replaceChildren(...tpl.content.childNodes);
}

// The bottom-left corner: the player's research points (R), its rate (the
// researchers' energy, 1 R a ⚡) in the hover text.
function _bbRenderResearchLabel() {
    const el = bb.els.researchLabel;
    if (!el) return;
    const R = Math.floor(getPlayerResearchPoints(localPlayerId));
    const rate = bb.rates ? -(Number(bb.rates.bySource.research) || 0) : 0;
    // (Its spans made once, then their text written: the markup parsed again at each change of R was new nodes
    // a quarter second, the page's Blink heap garbage.)
    if (!el._bbCount) {
        el.innerHTML = '<span class="bb-lcount"></span><span class="bb-lcap r-res" aria-hidden="true">R</span><span class="lf-tip" role="tooltip"></span>';
        el._bbCount = el.firstChild.appendChild(document.createTextNode(''));
        el._bbTip = el.lastChild.appendChild(document.createTextNode(''));
        bb.rLabelR = NaN; bb.rLabelRate = '';
    }
    const rateText = _bbFmtRateShort(rate);
    if (bb.rLabelR === R && bb.rLabelRate === rateText) return;
    if (bb.rLabelR !== R) { el._bbCount.nodeValue = _bbFmtInt(R); el.setAttribute('aria-label', `Research points ${R}`); }
    bb.rLabelR = R; bb.rLabelRate = rateText;
    el._bbTip.nodeValue = `Research points: ${formatBigNumber(R, 0)} R, ${rateText} R/s. Researchers turn energy into R; slide a research level up to buy it.`;
}

// ---------------------------------------------------------------- drag and drop

function _bbOnPointerDown(ev) {
    // (Right: every one of it selected, at the press.)
    if (ev.button === 2) {
        const tile = ev.target instanceof Element ? ev.target.closest('.bb-thing') : null;
        if (tile) { ev.preventDefault(); _bbSelect(_bbThingInfo(tile.dataset.id), 'all', ev.shiftKey || ev.ctrlKey || ev.metaKey, true); }
        return;
    }
    if (ev.button !== 0) return;
    let el = ev.target instanceof Element ? ev.target.closest('.bb-thing') : null;
    if (!el) return;
    ev.preventDefault();
    bb.press = {
        type: 'thing',
        id: el.dataset.id,
        src: el,
        startX: ev.clientX,
        startY: ev.clientY,
        x: ev.clientX,
        y: ev.clientY,
        dragging: false,
        ghost: null,
        mark: null,
        markCell: -1,
        dropCell: -1,
        pointerId: ev.pointerId,
    };
    // (A finger has no right button: held, every one of it selected; at the release if the tiles may be moved, it may be
    // about to drag it.)
    if (ev.pointerType === 'touch') {
        const press = bb.press;
        press.hold = setTimeout(() => { if (bb.press !== press || press.dragging) return; if (!tilesLocked) { press.held = true; return; } _bbEndPress(); mobileUiTileHeld(press.id); }, 420);
    }
    document.addEventListener('pointermove', _bbOnPointerMove, true);
    document.addEventListener('pointerup', _bbOnPointerUp, true);
    document.addEventListener('pointercancel', _bbOnPointerCancel, true);
    window.addEventListener('keydown', _bbOnPressKey, true);
}

function _bbOnPointerMove(ev) {
    let press = bb.press;
    if (!press || ev.pointerId !== press.pointerId) return;
    press.x = ev.clientX;
    press.y = ev.clientY;
    if (!press.dragging) {
        const d = Math.hypot(ev.clientX - press.startX, ev.clientY - press.startY);
        if (d < LAYOUT_DRAG_PX) return;
        clearTimeout(press.hold);
        // (Locked, layout_edit.js: a press that slid is a click, below.)
        if (press.locked || !tilesMayMove()) { press.locked = true; return; }
        _bbStartDrag();
    }
    ev.preventDefault();
    _bbUpdateDrag();
}

function _bbStartDrag() {
    let press = bb.press;
    press.dragging = true;
    let rect = press.src.getBoundingClientRect();
    // (The grid's place, read once a drag: the cell under the pointer from it.)
    press.gridRect = bb.els.things.getBoundingClientRect();
    press.gridZoom = press.gridRect.width / Math.max(1, bb.els.things.offsetWidth);
    press.offX = press.startX - rect.left;
    press.offY = press.startY - rect.top;
    let ghost = press.src.cloneNode(true);
    ghost.classList.add('bb-ghost');
    ghost.classList.remove('bb-open');
    ghost.removeAttribute('title');
    ghost.style.width = rect.width + 'px';
    ghost.style.height = rect.height + 'px';
    ghost.style.left = '0px'; ghost.style.top = '0px';
    ghost.style.transform = `translate(${press.startX - press.offX}px, ${press.startY - press.offY}px) scale(1.08)`;
    document.body.appendChild(ghost);
    press.ghost = ghost;
    document.body.classList.add('bb-dragging');
    press.src.classList.add('bb-src-dim');
}

// The cell under a point (-1: outside the grid).
function _bbCellAt(x, y, r, z = 1) {
    const c = Math.floor((x - r.left) / ((BB_CELL_W + BB_GAP) * z)), w = Math.floor((y - r.top) / ((BB_CELL_H + BB_GAP) * z));
    return c >= 0 && c < bb.cols && w >= 0 && w < bb.rows ? w * bb.cols + c : -1;
}

function _bbUpdateDrag() {
    let press = bb.press;
    let els = bb.els;
    // (Moved by its transform: left / top made the page's layout dirty at every move.)
    press.ghost.style.transform = `translate(${press.x - press.offX}px, ${press.y - press.offY}px) scale(1.08)`;
    const cell = _bbCellAt(press.x, press.y, press.gridRect, press.gridZoom || 1);
    press.ghost.classList.toggle('bb-ghost-cancel', cell < 0);
    if (cell >= 0) {
        if (!press.mark || press.mark.parentNode !== els.things) {
            press.mark = document.createElement('div');
            press.mark.className = 'bb-drop-mark';
            els.things.appendChild(press.mark);
        }
        if (press.markCell !== cell) { press.mark.style.gridArea = _bbCellArea(cell).slice(10); press.markCell = cell; }
    } else if (press.mark) { press.mark.remove(); press.mark = null; press.markCell = -1; }
    press.dropCell = cell;
    _bbDragScroll(press);
}
// A tile held at the top or bottom edge of a bar with more rows than it shows: the rows go on under it.
function _bbDragScroll(press) {
    const wrap = bb.els.things.parentElement, r = wrap.getBoundingClientRect(), up = press.y < r.top + 12, down = press.y > r.bottom - 12;
    if (press.scroll || !(up || down) || press.y < r.top - 24) return;
    press.scroll = setTimeout(() => {
        press.scroll = 0;
        if (bb.press !== press) return;
        const was = wrap.scrollTop;
        wrap.scrollTop += up ? -8 : 8;
        if (wrap.scrollTop === was) return;
        press.gridRect = bb.els.things.getBoundingClientRect();
        _bbUpdateDrag();
    }, 30);
}

function _bbEndPress() {
    document.removeEventListener('pointermove', _bbOnPointerMove, true);
    document.removeEventListener('pointerup', _bbOnPointerUp, true);
    document.removeEventListener('pointercancel', _bbOnPointerCancel, true);
    window.removeEventListener('keydown', _bbOnPressKey, true);
    document.body.classList.remove('bb-dragging');
    let press = bb.press;
    bb.press = null;
    if (!press) return;
    clearTimeout(press.hold);
    if (press.ghost) press.ghost.remove();
    if (press.mark) press.mark.remove();
    if (press.src) press.src.classList.remove('bb-src-dim');
}

function _bbOnPointerCancel() {
    let press = bb.press;
    _bbEndPress();
    if (press && press.dragging) _bbForceRerender();
}

// (Esc while a tile is dragged: back to its cell.)
function _bbOnPressKey(ev) {
    if (ev.key !== 'Escape' || !bb.press || !bb.press.dragging) return;
    ev.preventDefault(); ev.stopPropagation();
    _bbOnPointerCancel();
}

function _bbForceRerender() {
    bb.thingsSig = '';
    bb.lastRefresh = 0;
}

function _bbOnPointerUp(ev) {
    let press = bb.press;
    if (!press || ev.pointerId !== press.pointerId) return;
    ev.preventDefault();
    if (!press.dragging) {
        // A click: the thing's menu in the left panel (again: closed). (Let go off its tile: nothing.)
        const r = press.src.getBoundingClientRect(), on = ev.clientX >= r.left && ev.clientX < r.right && ev.clientY >= r.top && ev.clientY < r.bottom;
        _bbEndPress();
        if (!on) return;
        if (press.held) { mobileUiTileHeld(press.id); return; }
        _bbToggleClickMenu(press);
        return;
    }
    const cell = press.dropCell;
    _bbEndPress();
    // Dropped on a cell: moved there (a free one) or swapped with the thing there.
    const moved = Number.isInteger(cell) ? gridDropTile(bb.cell, press.id, cell) : null;
    if (moved) _bbLayoutSave(moved);
    _bbForceRerender();
}

// A click toggles the thing's menu.
function _bbToggleClickMenu(press) {
    if (bb.menu && bb.menu.id === press.id) {
        const k = _bbShopKeyForThing(_bbThingInfo(press.id));
        closeBottomBarMenus();
        if (k && selectedBuildItem === k) { selectedBuildItem = null; if (typeof stopBuildPlacementDrag === 'function') stopBuildPlacementDrag(); requestBuildMenuRefresh(); }
        return;
    }
    _bbOpenMenu({ type: 'thing', id: press.id });
    _bbSelectInShop(_bbShopKeyForThing(_bbThingInfo(press.id)));
}

// ---------------------------------------------------------------- selection / shop

function _bbSelect(info, mode, additive = false, afterFrame = false) {
    if (!info) return false;
    return selectInfoPanelPlayerRoster(info.isUnit ? 'units' : 'buildings', info.key, mode, localPlayerId, additive, afterFrame);
}

// The building to place (null: none, as for a thing nothing in the shop makes).
function _bbSelectInShop(key) {
    if (typeof stopBuildPlacementDrag === 'function') stopBuildPlacementDrag();
    if (key && thingBanned('building', key)) uiNotice(getBuildingDisplayName(key) + ' is banned in this match.');
    selectedBuildItem = key && isBuildItemAvailable(key) ? key : null;
    updateBuildMenu();
    return !!selectedBuildItem;
}
// The open thing's building (its own, or a unit's spawner), for the left panel's stats (hud.js).
function bottomBarMenuShopKey() {
    return bb.menu ? _bbShopKeyForThing(_bbThingInfo(bb.menu.id)) : null;
}

// ---------------------------------------------------------------- menus

function closeBottomBarMenus() {
    if (!bb.menu) return false;
    const el = bb.menu.el;
    bb.menu = null;
    el.innerHTML = '';
    el.hidden = true;
    bb.thingsSig = '';
    if (typeof updateSelectedBuildDescription === 'function') updateSelectedBuildDescription();
    return true;
}

// The left panel's menu host (#bb-menu-host), its listeners bound once.
function _bbMenuHost() {
    const el = document.getElementById('bb-menu-host');
    if (!el || el._bbBound) return el;
    el._bbBound = true;
    el.addEventListener('pointerdown', ev => {
        if (bb.menu) bb.menu.pressed = true;
        // (A boost slot: at the press.)
        const slot = ev.button === 0 && ev.target instanceof Element ? ev.target.closest('[data-bb-boost]') : null;
        if (slot) { ev.preventDefault(); _bbOnBoostClick(slot); }
    });
    el.addEventListener('pointerup', () => { setTimeout(() => { if (bb.menu) bb.menu.pressed = false; }, 0); });
    el.addEventListener('click', _bbOnMenuClick);
    bindResearchPopupControls(el);
    return el;
}

// The match's bar drawn once as a player first uses it, while the match loads (renderer.js _maybePrewarmSelection):
// a building type's and a unit type's selection (right click), and a menu (click) of each category's first owned
// thing (their sections differ). A surface's first paint compiles the GPU raster's pipelines for what it draws (Skia
// Graphite on Dawn / D3D11, in the GPU process): in play, 165-205 ms frames at the first menu and at its close,
// 60-80 ms at the first type selected, 70 ms at a barrack's first menu after a shrine's.
function bottomBarPrewarmTargets() {
    let building = null, unit = null;
    const menus = new Map();
    for (const id of bb.order || []) {
        const info = bb.things && bb.things.get(id);
        if (!info || info.count <= 0) continue;
        if (info.isUnit) { if (!unit) unit = id; } else if (!building) building = id;
        const cat = _bbThingCategory(info.kind, info.key);
        if (!menus.has(cat)) menus.set(cat, id);
    }
    // (Every category's menu, owned or not: the counts come with the info pack's first summary, often after this; with
    // owned things only, a match's load opened the shrine's alone and a barrack's and a tower's first menus were 48 ms.)
    for (const id of bb.order || []) {
        const info = bb.things && bb.things.get(id);
        if (!info) continue;
        const cat = _bbThingCategory(info.kind, info.key);
        if (!menus.has(cat)) menus.set(cat, id);
    }
    return { building, unit, menus: [...menus.values()] };
}
function bottomBarPrewarmSelect(id) { return !!_bbSelect(_bbThingInfo(id), 'all'); }
function bottomBarPrewarmMenu(id) { if (id) _bbOpenMenu({ type: 'thing', id }); else closeBottomBarMenus(); return !id || !!bb.menu; }

function _bbOpenMenu(spec) {
    closeBottomBarMenus();
    const el = _bbMenuHost();
    if (!el) return;
    el.hidden = false;
    bb.menu = { type: spec.type, id: spec.id || null, el, parts: null, pressed: false };
    _bbForceRerender();
    if (!bb.press) _bbRenderThings();
    _bbRenderMenu(true);
    el.scrollTop = 0;
    if (typeof updateSelectedBuildDescription === 'function') updateSelectedBuildDescription();
}

function _bbFmtRate(v, glyph, res) {
    if (v === null || v === undefined) return `<span class="bb-muted">– ${glyph}/s</span>`;
    let color = getDeltaRateColor(v, res);
    let text = Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : ''}${formatCompactNumber(v)}`;
    return `<span style="color:${color}">${text} ${glyph}/s</span>`;
}

function _bbMenuHeadHtml(kind, key, subHtml) {
    let isUnitCls = kind === 'unit' ? ' bb-unit' : '';
    let cat = BB_CATEGORY[_bbThingCategory(kind, key)];
    return `<div class="bb-menu-head">`
        + `<span class="bb-menu-icon${isUnitCls}"><img src="${getItemThumbnail(key, 20)}" width="20" height="20" alt=""></span>`
        + `<span class="bb-menu-title">${_bbEscape(_bbThingLabel(kind, key))}</span>`
        + `<span class="bb-menu-sub">${subHtml}</span>`
        + `</div>`;
}

// The menu's sections, in order (_bbRenderMenu writes each into its own child, when it changed).
function _bbThingMenuHtml() {
    let owner = localPlayerId;
    let info = _bbThingInfo(bb.menu.id);
    const out = [];
    let html = _bbMenuHeadHtml(info.kind, info.key, `x${_bbFmtInt(info.count)}`);
    if (info.count <= 0) {
        html += `<div class="bb-menu-stats"><span class="bb-muted">None owned yet</span></div>`;
    } else {
        let rates = _bbThingRates(info);
        let idlePct = Math.round(100 * info.idle / info.count);
        html += `<div class="bb-menu-stats" title="Rates over the last ${rates.sec}s">`
            + `<span>Idle <b>${info.idle}/${info.count}</b> <span class="bb-muted">${idlePct}%</span></span>`
            + _bbFmtRate(rates.energy, '⚡', 'energy')
            + _bbFmtRate(rates.astar, '<span class="bb-star">★</span>', 'astar')
            + `</div>`;
    }

    out.push(html); html = '';
    // Production queue, as for all of these selected.
    let q = _bbProducerQueueState(info, owner);
    if (q) {
        let can = q.ready.length > 0;
        let pct = Math.max(0, Math.min(1, Number(q.progress.pct) || 0));
        html += `<div class="bb-menu-queue" title="${_bbEscape(`${q.producerLabel}: ${q.ready.length} ready`)}">`
            + `<span class="bb-menu-queue-label">Queue</span>`
            + `<span></span>`
            + spawnCountBar(q.coords, q.isWorker)
            + `<div class="bb-menu-queue-bar"><div style="width:${(pct * 100).toFixed(1)}%"></div>`
            + `<span>${q.progress.hasQueue ? `${_bbFmtEnergy(q.progress.paid)}/${_bbFmtEnergy(q.progress.required)}` : (can ? 'idle' : `no ready ${_bbEscape(q.producerLabel)}`)}</span></div>`
            + `</div>`;
    }

    out.push(html); html = '';
    // Upgrades: its research levels, bought with R (count_bars.js researchCountBar; the R is in the corner).
    let thing = getResearchThing(info.kind, info.key);
    if (thing && Array.isArray(thing.stats) && thing.stats.length > 0) {
        html += `<div class="bb-menu-upgrades">`;
        if (!hasOwnedActiveResearchLab(owner)) html += `<div class="bb-menu-note">Build a research lab to upgrade.</div>`;
        else html += _renderResearchSingleThingStatsPanel(owner, 'bb', null, thing, false, false);
        html += `</div>`;
    }
    out.push(html); html = '';

    let safeId = _bbEscape(info.id);
    if (info.count > 0) {
        html += `<div class="bb-menu-actions"><span class="bb-muted">Select:</span>`
            + `<button type="button" class="bb-menu-btn" data-bb-act="select" data-mode="one" data-id="${safeId}">One</button>`
            + `<button type="button" class="bb-menu-btn${info.idle > 0 ? '' : ' bb-off'}" data-bb-act="select" data-mode="idle" data-id="${safeId}">Idle <span class="bb-muted">${info.idle}</span></button>`
            + `<button type="button" class="bb-menu-btn" data-bb-act="select" data-mode="all" data-id="${safeId}">All <span class="bb-muted">${info.count}</span></button>`
            + `</div>`;
    }
    out.push(html);

    // Its boosts, last: the slots (a click sets it; each slot's hover text says what it does).
    out.push(`<div class="bb-menu-boost" data-bb-thing="${safeId}">${_bbBoostHtml(info)}</div>`);
    return out;
}

function _bbRenderMenu(force = false) {
    let menu = bb.menu;
    if (!menu || countBarBusy(menu.el)) return;
    if (!force && (menu.pressed || researchThingLevelDropdown)) return;
    // (Not under a slider's Ctrl tooltip: made again, the slider would go and the tooltip with it.)
    if (!force && typeof countTooltipInput !== 'undefined' && countTooltipInput && menu.el.contains(countTooltipInput)) return;
    // (A count just changed by a click stays until the simulation's can differ.)
    if (!force && bb.menuHoldUntil && performance.now() < bb.menuHoldUntil) return;
    const parts = _bbThingMenuHtml();
    if (parts === null) { closeBottomBarMenus(); return; }
    // (A section a child, written only when its markup changed: rewritten whole every refresh, the hovered boost
    // slot was a new element each time and its hover text flickered.)
    const el = menu.el, scroll = el.scrollTop;
    if (el.children.length !== parts.length || !menu.parts) {
        el.innerHTML = parts.map(() => '<div class="bb-menu-sec"></div>').join('');
        menu.parts = parts.map(() => null);
    }
    for (let i = 0; i < parts.length; i++) if (menu.parts[i] !== parts[i]) {
        el.children[i].innerHTML = parts[i];
        el.children[i].hidden = !parts[i];
        menu.parts[i] = parts[i];
    }
    if (el.scrollTop !== scroll) el.scrollTop = scroll;
}

// The rows made again with the next frame (an order was just given).
function bottomBarRefreshNow() {
    bb.lastRefresh = 0; bb.rLabelR = NaN;
}

function _bbRefreshSoon() {
    // Actions land after the input delay; refresh a little later.
    for (let ms of [60, 260]) setTimeout(() => { bb.lastRefresh = 0; }, ms);
}

function _bbOnMenuClick(ev) {
    let btn = ev.target instanceof Element ? ev.target.closest('[data-bb-act]') : null;
    if (!btn || btn.disabled || btn.classList.contains('bb-off')) return;
    let act = btn.dataset.bbAct;
    // (The menu stays: it lives in the left panel until Esc or another thing.)
    if (act === 'select') {
        _bbSelect(_bbThingInfo(btn.dataset.id), btn.dataset.mode);
        return;
    }
    _bbRefreshSoon();
}

Object.assign(globalThis, { updateBottomBar, closeBottomBarMenus, bottomBarRefreshNow, bottomBarMenuShopKey });
