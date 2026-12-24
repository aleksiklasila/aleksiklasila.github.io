"use strict";

const MAX_CAMERA_ZOOM = 15;
const UPKEEP_FIXED_SCALE = 1024;

// ============================================================
function _stableNumberOr(v, fallback = 0) {
    let n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

function _compareThingsDeterministic(a, b) {
    if (a === b) return 0;
    if (!a) return 1;
    if (!b) return -1;

    let aid = _stableNumberOr(a.id, -1);
    let bid = _stableNumberOr(b.id, -1);
    if (aid !== bid) return aid - bid;

    let ao = _stableNumberOr(a.owner, -1);
    let bo = _stableNumberOr(b.owner, -1);
    if (ao !== bo) return ao - bo;

    let at = String(a.unitType || a.type || '');
    let bt = String(b.unitType || b.type || '');
    if (at !== bt) return at < bt ? -1 : 1;

    let agx = _stableNumberOr(a.gx, Math.floor(_stableNumberOr(a.x, 0) / TILE));
    let bgx = _stableNumberOr(b.gx, Math.floor(_stableNumberOr(b.x, 0) / TILE));
    if (agx !== bgx) return agx - bgx;

    let agy = _stableNumberOr(a.gy, Math.floor(_stableNumberOr(a.y, 0) / TILE));
    let bgy = _stableNumberOr(b.gy, Math.floor(_stableNumberOr(b.y, 0) / TILE));
    if (agy !== bgy) return agy - bgy;

    return 0;
}

// The sorted order of a list (_compareThingsDeterministic), kept per list
// slot. A thing's sort keys (id, owner, type, tile) never change in place
// (a snapshot decode, which can, drops these caches), so the cache stands
// while the list holds the same objects in the same order (references
// compared); a list with things only removed keeps the order of the rest;
// otherwise it is sorted again on numeric keys (types ranked as strings),
// ties kept in list order as the stable comparator sort keeps them.
const _deterministicSortCaches = new Map();
function deterministicSortCachesReset() { _deterministicSortCaches.clear(); }

// (ver: the list's membership version when it has one, towersVersion and
// the like: unchanged, the same list, nothing to compare.)
let _detSortStamp = 0;
function _sortedForDeterministicOrder(slot, list, ver = null) {
    let cache = _deterministicSortCaches.get(slot);
    let n = list.length;
    if (cache && ver !== null && cache.ver === ver && cache.list === list && cache.input.length === n) return cache.sorted;
    if (cache) {
        let input = cache.input, m = input.length;
        if (m === n) {
            let same = true;
            for (let i = 0; i < n; i++) if (list[i] !== input[i]) { same = false; break; }
            if (same) { cache.ver = ver; cache.list = list; return cache.sorted; }
        } else if (n < m) {
            // Only removals (the rest in the same order): the order of the rest.
            let j = 0;
            for (let i = 0; i < m && j < n; i++) if (input[i] === list[j]) j++;
            if (j === n) {
                // (The rest marked with a stamp: no set of every thing.)
                const st = ++_detSortStamp;
                let keepNull = false;
                for (let i = 0; i < n; i++) { const e = list[i]; if (e) e._detSortStamp = st; else keepNull = true; }
                let sorted = cache.sorted.filter(e => e ? e._detSortStamp === st : keepNull);
                _deterministicSortCaches.set(slot, { input: list.slice(), sorted, ver, list });
                return sorted;
            }
        }
    }
    let sorted = _deterministicSortFresh(list);
    _deterministicSortCaches.set(slot, { input: list.slice(), sorted, ver, list });
    return sorted;
}
// list.slice().sort(_compareThingsDeterministic), on numeric keys.
function _deterministicSortFresh(list) {
    let n = list.length;
    let kId = new Float64Array(n), kOwner = new Float64Array(n), kType = new Int32Array(n), kGx = new Float64Array(n), kGy = new Float64Array(n);
    let types = new Map(), idx = [], nulls = [];
    for (let i = 0; i < n; i++) {
        let a = list[i];
        if (!a) { nulls.push(a); continue; }
        idx.push(i);
        kId[i] = _stableNumberOr(a.id, -1);
        kOwner[i] = _stableNumberOr(a.owner, -1);
        let t = String(a.unitType || a.type || '');
        let r = types.get(t);
        if (r === undefined) types.set(t, r = types.size);
        kType[i] = r;
        kGx[i] = _stableNumberOr(a.gx, Math.floor(_stableNumberOr(a.x, 0) / TILE));
        kGy[i] = _stableNumberOr(a.gy, Math.floor(_stableNumberOr(a.y, 0) / TILE));
    }
    // Type strings in code unit order (as `<` compares them).
    let names = [...types.keys()].sort(), rankOf = new Int32Array(types.size);
    for (let k = 0; k < names.length; k++) rankOf[types.get(names[k])] = k;
    for (let i = 0; i < n; i++) kType[i] = rankOf[kType[i]] || 0;
    idx.sort((i, j) => (kId[i] - kId[j]) || (kOwner[i] - kOwner[j]) || (kType[i] - kType[j]) || (kGx[i] - kGx[j]) || (kGy[i] - kGy[j]) || (i - j));
    let sorted = new Array(n);
    for (let k = 0; k < idx.length; k++) sorted[k] = list[idx[k]];
    for (let k = 0; k < nulls.length; k++) sorted[idx.length + k] = nulls[k];
    return sorted;
}

// Units update in a fresh deterministic order each tick, so no unit is
// always first (A* budget contention, who strikes first). The order keeps
// memory locality: the id order is cut into blocks of UNIT_UPDATE_ORDER_BLOCK
// units (allocated, and so stored, close together), the blocks are shuffled,
// and each block is walked from a random start in a random direction. Units
// in different blocks come in either order with even odds, and so do two
// units of one block (a random rotation, averaged over both directions). A
// full per-unit shuffle made every update a cache miss: at 10k units the
// tick ran ~20% slower. Buildings use the same scheme.
const UNIT_UPDATE_ORDER_BLOCK = 64;
let _updateOrderBlocks = new Int32Array(0);
// (out: an array to fill, reused tick after tick.)
function _blockLocalShuffledOrder(sorted, seed, out = null) {
    let n = sorted.length;
    if (n <= 1) { if (!out) return sorted.slice(); out.length = n; if (n) out[0] = sorted[0]; return out; }
    let B = UNIT_UPDATE_ORDER_BLOCK, nb = Math.ceil(n / B);
    if (_updateOrderBlocks.length < nb) _updateOrderBlocks = new Int32Array(Math.max(nb, _updateOrderBlocks.length * 2));
    let blocks = _updateOrderBlocks;
    for (let b = 0; b < nb; b++) blocks[b] = b;
    let s = seed >>> 0;
    for (let i = nb - 1; i > 0; i--) {
        s = ((s * 1664525) + 1013904223) >>> 0;
        let j = s % (i + 1);
        let tmp = blocks[i]; blocks[i] = blocks[j]; blocks[j] = tmp;
    }
    let order = out || new Array(n), k = 0;
    if (out) out.length = n;
    for (let bi = 0; bi < nb; bi++) {
        let b0 = blocks[bi] * B, len = Math.min(B, n - b0);
        s = ((s * 1664525) + 1013904223) >>> 0;
        let start = (s >>> 8) % len, backward = s & 1;
        if (backward) for (let q = 0; q < len; q++) order[k++] = sorted[b0 + (start - q + len) % len];
        else for (let q = 0; q < len; q++) order[k++] = sorted[b0 + (start + q) % len];
    }
    return order;
}

// The simulation's units (Stage E, step 3): the id table _uix, ids
// ascending with their slots (wasm heap: the kernels walk it as ix.slots,
// the order kernels join an order's sorted ids with it, ord.rs
// k_order_admit), the order every peer has without any history. A new unit
// is appended (ids only rise; one out of order is put in its place); a
// removed one leaves a hole (slot -2), squeezed out before the next pass
// reads the rows (unitRows); slot -1: a unit outside the columns (in loose).
// `units` is its view (data_state.js: the objects by row, made when read;
// its length the count, without making it). ver counts every change (the
// prebuilt spatial index's check: _unitSlotMap is the table); epoch every
// replacement (a reset, a restore).
const _uix = { ids: new Int32Array(0), slots: new Int32Array(0), n: 0, holes: 0, ver: 0, epoch: 0, loose: new Map(), ref: null, view: [], viewVer: -1 };
const _unitSlotMap = _uix;
function _uixRoom(n) {
    const inHeap = typeof simHeapHas !== 'function' || simHeapHas(_uix.ids);
    // (Made outside the heap (it was full): kept until it is too short. Made again at every call, each unit a restore
    // added copied the whole table.)
    if (_uix.ids.length >= n && _uix.ids.length && (inHeap || !_uix.inHeap)) return;
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, cap = simReserveCap(Math.max(n, S ? S.cap : 0));
    const ids = simHeapArray(Int32Array, cap), slots = simHeapArray(Int32Array, cap);
    ids.set(_uix.ids.subarray(0, _uix.n)); slots.set(_uix.slots.subarray(0, _uix.n));
    if (_uix.ids.length && inHeap) { simHeapFree(_uix.ids); simHeapFree(_uix.slots); }
    _uix.ids = ids; _uix.slots = slots; _uix.inHeap = typeof simHeapHas !== 'function' || simHeapHas(ids);
}
const _uixSlotOf = u => u && typeof _simUnitState !== 'undefined' && _simUnitState && u._us === _simUnitState.columns && u._si >= 0 ? u._si : -1;
// The table made from a list of units (a reset, a restore, tools): by id.
function _uixFromList(list) {
    const a = [];
    for (let i = 0; i < list.length; i++) { const u = list[i]; if (u) a.push(u); }
    a.sort((x, y) => x.id - y.id);
    _uixRoom(a.length);
    _uix.loose.clear();
    for (let k = 0; k < a.length; k++) { const u = a[k], s = _uixSlotOf(u); _uix.ids[k] = u.id; _uix.slots[k] = s; if (s < 0) _uix.loose.set(u.id, u); }
    _uix.n = a.length; _uix.holes = 0; _uix.ver++; _uix.epoch++;
    _unitById.stale = true; _unitByIdFor = -1; _unitById.loose.clear();
}
// (The table's row of an id, -1 none.)
function _uixFind(id) {
    let lo = 0, hi = _uix.n;
    const A = _uix.ids;
    while (lo < hi) { const m = (lo + hi) >> 1; if (A[m] < id) lo = m + 1; else hi = m; }
    return lo < _uix.n && A[lo] === id ? lo : -1;
}
// A new unit (a birth, a split, a restored one).
function unitAdded(u) {
    if (!u) return;
    const s = _uixSlotOf(u);
    _uixRoom(_uix.n + 1);
    let r = _uix.n;
    if (r && !(u.id > _uix.ids[r - 1])) {
        // (Out of order: in its place.)
        let lo = 0, hi = r;
        while (lo < hi) { const m = (lo + hi) >> 1; if (_uix.ids[m] < u.id) lo = m + 1; else hi = m; }
        if (lo < r && _uix.ids[lo] === u.id) { if (_uix.slots[lo] === -2) _uix.holes--; _uix.slots[lo] = s; if (s < 0) _uix.loose.set(u.id, u); _uix.ver++; unitByIdAdded(u); return; }
        _uix.ids.copyWithin(lo + 1, lo, r); _uix.slots.copyWithin(lo + 1, lo, r);
        r = lo;
    }
    _uix.ids[r] = u.id; _uix.slots[r] = s; _uix.n++; _uix.ver++;
    if (s < 0) _uix.loose.set(u.id, u);
    unitByIdAdded(u);
}
// (Compatibility name of the births' call: they add through unitAdded.)
function unitSlotMapPushed(u) { unitAdded(u); }
// A unit removed outside the retire pass (a team's assets eliminated).
function unitRemoved(u) {
    if (!u) return;
    const k = _uixFind(u.id);
    if (k >= 0 && _uix.slots[k] !== -2) { _uix.slots[k] = -2; _uix.holes++; _uix.loose.delete(u.id); _uix.ver++; }
    unitByIdRemoved(u);
}
// The rows without holes (ids ascending, slots): what the passes read.
const _uixSqP = new Float64Array(2);
function unitRows() {
    _uixRoom(Math.max(1, _uix.n));
    if (_uix.holes > 0) {
        if (typeof _simWasmX !== 'undefined' && _simWasmX !== null && simHeapHas(_uix.ids) && simHeapHas(_uixHdrRoom())) {
            _uixHdr[0] = _uix.n; _uixHdr[1] = _uix.holes; _uixSqP[0] = 0; _uixSqP[1] = 1;
            simRustDirect('k_uix_remove', [_uix.ids, _uix.slots, _uixHdrRoom(), _uixHdr], _uixSqP);
            _uix.n = _uixHdr[0]; _uix.holes = _uixHdr[1];
        } else {
            let w = 0;
            for (let r = 0; r < _uix.n; r++) if (_uix.slots[r] !== -2) { _uix.ids[w] = _uix.ids[r]; _uix.slots[w] = _uix.slots[r]; w++; }
            _uix.n = w; _uix.holes = 0;
        }
        _uix.ver++;
    }
    return _uix;
}
// The units' count (no view made).
function unitCount() { return _uix.n - _uix.holes; }
// The unit at row r of unitRows() (null: none).
function unitAtRow(r) {
    const s = _uix.slots[r];
    if (s >= 0) return _simUnitState.owners.at(s);
    return s === -1 ? _uix.loose.get(_uix.ids[r]) || null : null;
}
// `units` as an array: the objects by row, made again when the table changed.
function unitsView() {
    if (_uix.viewVer === _uix.ver) return _uix.view;
    unitRows();
    const n = _uix.n, v = _uix.view;
    v.length = n;
    let w = 0;
    for (let r = 0; r < n; r++) { const u = unitAtRow(r); if (u) v[w++] = u; }
    v.length = w;
    _uix.viewVer = _uix.ver;
    return v;
}
// The slot of each unit by row (the rows without holes): the kernels' ix.slots.
function _unitSlotMapEnsure() { return unitRows().slots; }
function unitIdIndex() { return unitRows(); }
// Slots moved (a compaction made a new state): read again from the units,
// as the view held them before.
function unitSlotMapInvalidate() {
    const v = _uix.viewVer === _uix.ver ? _uix.view : null;
    if (v) { _uix.loose.clear(); for (let r = 0; r < v.length; r++) { const u = v[r], s = _uixSlotOf(u); _uix.ids[r] = u.id; _uix.slots[r] = s; if (s < 0) _uix.loose.set(u.id, u); } _uix.n = v.length; _uix.holes = 0; }
    else _uixFromList(_uix.view);
    _uix.ver++;
    _unitById.stale = true;
}
_uix.ref = units;
function _uixHdrRoom() { if (!_uixHdr || !simHeapHas(_uixHdr)) _uixHdr = simSharedArray(Int32Array, 2); return _uixHdr; }

// Buildings: the same order scheme, seeded per building type.
const _buildingOrderOut = new Map();
function _buildDeterministicBuildingUpdateOrderForTick(buildings, seedOffset = 0) {
    const ver = buildings === towers ? towersVersion : buildings === barracks ? barracksVersion : buildings === collectorSpawners ? collectorSpawnersVersion : null;
    let out = _buildingOrderOut.get(seedOffset);
    if (!out) _buildingOrderOut.set(seedOffset, out = []);
    return _blockLocalShuffledOrder(_sortedForDeterministicOrder(seedOffset, buildings, ver),
        ((gameTime + 2 + seedOffset) * 1664525) + ((buildings.length + 1) * 1013904223), out);
}


function _createEmptyUpKeepBreakdown() {
    return {
        total: 0,
        units: 0,
        buildings: 0,
        turrets: 0,
        unitTypes: Object.create(null),
        buildingTypes: Object.create(null),
        _totalFixed: 0,
        _unitsFixed: 0,
        _buildingsFixed: 0,
        _turretsFixed: 0,
        _unitTypesFixed: Object.create(null),
        _buildingTypesFixed: Object.create(null),
    };
}

function _fixedToUpKeep(value) {
    return (Math.floor(Number(value) || 0)) / UPKEEP_FIXED_SCALE;
}

function _addUpKeepFixed(row, fixedAmount, bucket) {
    if (!row || !(fixedAmount > 0)) return;
    if (!bucket) {
        row._totalFixed = (Math.floor(Number(row._totalFixed) || 0) + fixedAmount);
        row.total = _fixedToUpKeep(row._totalFixed);
        return;
    }

    if (bucket === 'units') {
        row._unitsFixed = (Math.floor(Number(row._unitsFixed) || 0) + fixedAmount);
        row.units = _fixedToUpKeep(row._unitsFixed);
        return;
    }
    if (bucket === 'buildings') {
        row._buildingsFixed = (Math.floor(Number(row._buildingsFixed) || 0) + fixedAmount);
        row.buildings = _fixedToUpKeep(row._buildingsFixed);
        return;
    }
    if (bucket === 'turrets') {
        row._turretsFixed = (Math.floor(Number(row._turretsFixed) || 0) + fixedAmount);
        row.turrets = _fixedToUpKeep(row._turretsFixed);
    }
}

function _addUpKeepTypeFixed(typeMap, fixedMap, key, fixedAmount) {
    if (!typeMap || !fixedMap || !key || !(fixedAmount > 0)) return;
    let nextFixed = (Math.floor(Number(fixedMap[key]) || 0) + fixedAmount);
    fixedMap[key] = nextFixed;
    typeMap[key] = _fixedToUpKeep(nextFixed);
}

let _upKeepRateByPlayer; perMatch(() => { _upKeepRateByPlayer = []; });

// The second's upkeep, worked out on its last tick from running counts:
// units and buildings are kept in bins (by owner, type and level: a few
// hundred in all), each moved between bins in O(1) where its upkeep may
// change; the second multiplies each bin's count by its price (cached until
// research changes the stats). Upkeep follows a unit's level as of its
// last stats refresh (upkeepUnitRefresh), a building's as of its last
// placement, construction or upgrade. The bins are made anew on every peer
// after a resync (upkeepReset), so they agree everywhere.
function _upKeepSecond() {
    const np = players.length, rows = Array.from({ length: np }, () => _createEmptyUpKeepBreakdown());
    if (_upkPriceVer !== _precomputedStatsVersion) { _upkPriceVer = _precomputedStatsVersion; _upkUPrice = []; if (_upkB) _upkB.price = []; }
    const U = typeof _simUnitState !== 'undefined' && _simUnitState && typeof SIM_KERNEL_UPKEEP === 'number' ? _upkUnitsStep(np) : null;
    if (U) {
        const L1 = U.L1, cnt = U.cnt;
        for (let b = 1, e = Math.min(cnt.length, U.NT * np * L1); b < e; b++) {
            const c = cnt[b];
            if (!c) continue;
            const l = b % L1, q = (b - l) / L1, o = q % np, t = (q - o) / np, type = _simUnitTypeNames[t];
            let f = _upkUPrice[b];
            if (f === undefined) {
                let upKeep = Number(getUnitStatForOwner(o, type, l, 'upKeep'));
                let perSecond = Number.isFinite(upKeep) ? Math.max(0, upKeep) : Math.max(0, Number((BASE_UNIT_STATS[type] || BASE_UNIT_STATS.norm || {}).upKeep) || 1);
                f = _upkUPrice[b] = Math.max(0, Math.floor(Number(perSecond * UPKEEP_FIXED_SCALE) || 0));
            }
            if (!(f > 0)) continue;
            f *= c;
            const row = rows[o];
            _addUpKeepFixed(row, f, null); _addUpKeepFixed(row, f, 'units');
            _addUpKeepTypeFixed(row.unitTypes, row._unitTypesFixed, String(type || 'other'), f);
        }
    } else {
        for (const u of units) if (u && !u.dead) _accumulateUpKeepForThing(rows, u, true);
    }
    // Buildings: their bins (owner, type, level), each priced once.
    const B = _upkBuildingsStep();
    for (let b = 0; b < B.n; b++) {
        const c = B.cnt[b];
        if (!c) continue;
        const owner = B.owner[b], statsType = B.stats[b], type = B.type[b], lvl = B.lvl[b];
        if (owner >= np) continue;
        let p = B.price[b];
        if (p === undefined) {
            let upKeep = Number(getBuildingStatForOwner(owner, statsType, lvl, 'upKeep')), perSecond;
            if (Number.isFinite(upKeep)) perSecond = Math.max(0, upKeep);
            else { let def = BASE_CARD_TYPES[statsType] || {}, base = Number(def.upKeep); perSecond = Number.isFinite(base) ? Math.max(0, base) : (def.target === 'wall' ? 3 : 1); }
            let isTurret = B.tower[b] === 1;
            if (!isTurret && type) { let def = BASE_CARD_TYPES[statsType] || BASE_CARD_TYPES[type] || {}; isTurret = def.target === 'wall'; }
            p = B.price[b] = { f: Math.max(0, Math.floor(Number(perSecond * UPKEEP_FIXED_SCALE) || 0)), tur: isTurret };
        }
        if (!(p.f > 0)) continue;
        const f = p.f * c, row = rows[owner];
        _addUpKeepFixed(row, f, null); _addUpKeepFixed(row, f, 'buildings');
        _addUpKeepTypeFixed(row.buildingTypes, row._buildingTypesFixed, String(statsType || type || 'unknown'), f);
        if (p.tur) _addUpKeepFixed(row, f, 'turrets');
    }
    return rows;
}
// (Prices per bin, until the stats change.)
// (The buildings' prices by their bin: on the bins' object, _upkB.price, made again with it.)
let _upkPriceVer = -1, _upkUPrice = [];
// The units' bins: per slot its bin (unit.upB), per bin how many (upk.h).
let _upkU = null, _upkHist = null;
// The bins' counts for the match (simMatchReserve): every unit type known
// and room for 16 more, each player, each level.
function upkeepReserve(B) {
    const NT = Math.max(1, typeof _simUnitTypeNames !== 'undefined' ? _simUnitTypeNames.length : 0, typeof BASE_UNIT_STATS !== 'undefined' ? Object.keys(BASE_UNIT_STATS).length : 0) + 16;
    const nh = Math.max(4096, NT * Math.max(1, B.players) * (MAX_THING_LEVEL + 1));
    if (!_upkHist || _upkHist.length < nh || !simHeapHas(_upkHist)) { _upkHist = simSharedArray(Int32Array, nh); simParallelBind('upk.h', _upkHist); _upkU = null; }
}
function _upkUnitBin(U, c, s) {
    const ow = c.owner[s], t = c.upT[s];
    if (!(ow >= 0 && ow < U.np) || t < 0) return -1;
    // (getUnitEffectiveLevel, as SIM_KERNEL_UPKEEP.)
    // (Levels Int8, 0 not set.)
    let l = c.effectiveLevel[s];
    if (!(l > 0)) {
        l = c.unitLevel[s];
        if (!(l > 0)) {
            l = c.baseLevel[s];
            if (!(l > 0)) {
                const sc = c.stackCount[s];
                if (sc - sc === 0) { let v = Math.floor(Math.max(1, sc || 1)), k = 0; while (v >= 2) { v = Math.floor(v / 2); k++; } l = k + 1; }
                else l = 1;
            }
        }
    }
    const b = (t * U.np + Math.floor(ow)) * U.L1 + Math.max(1, Math.max(0, Math.min(U.L1 - 1, Math.floor(l))));
    if (b >= U.cnt.length) { const a = simSharedArray(Int32Array, Math.max(b + 1, U.cnt.length * 2)); a.set(U.cnt); U.cnt = _upkHist = a; simParallelBind('upk.h', a); }
    return b;
}
// Where a unit's stats are applied (simUnitMaxE): its bin again.
function upkeepUnitRefresh(u) {
    const U = _upkU, c = u && u._us;
    if (!U || !c || c !== _simUnitState.columns) return;
    const s = u._si, b = _upkUnitBin(U, c, s), o = c.upB[s];
    if (b === o) return;
    if (o >= 0) U.cnt[o]--;
    if (b >= 0) U.cnt[b]++;
    c.upB[s] = b;
}
// A unit removed (gameTick's removals): out of its bin.
function upkeepUnitGone(u) {
    const U = _upkU, c = u && u._us;
    if (!U || !c || c !== _simUnitState.columns) return;
    const o = c.upB[u._si];
    if (o >= 0) U.cnt[o]--;
    c.upB[u._si] = -1;
}
function _upkUnitsStep(np) {
    let U = _upkU;
    if (U && U.np === np && U.L1 === MAX_THING_LEVEL + 1 && U.cols === _simUnitState.columns) { U.NT = _simUnitTypeNames.length; return U; }
    // Made anew: every unit in its bin (SIM_KERNEL_UPKEEP on the helpers).
    const n = units.length, NT = Math.max(1, _simUnitTypeNames.length), L1 = MAX_THING_LEVEL + 1, nh = NT * np * L1;
    if (!_upkHist || _upkHist.length < nh) { _upkHist = simSharedArray(Int32Array, Math.max(4096, nh)); simParallelBind('upk.h', _upkHist); }
    _upkHist.fill(0);
    U = _upkU = { np, L1, NT, cnt: _upkHist, cols: _simUnitState.columns };
    if (n > 0) {
        const slots = _unitSlotMapEnsure(), P = _simParams;
        simParallelBind('ix.slots', slots);
        P[0] = n; P[1] = 8192; P[2] = np; P[3] = NT; P[4] = MAX_THING_LEVEL;
        simParallelRun(SIM_KERNEL_UPKEEP, Math.ceil(n / 8192));
    }
    return U;
}

// The buildings' upkeep bins: a building counts (owned, alive, built) in
// one bin, by owner, stats type, type, base level and whether it is a
// tower; per tile the bin of the building anchored there (-1 none), per bin
// how many. A building moves bins only when it is placed or removed (the
// tile journal), built or its level changes (upkeepThingDirty); research
// changes the bins' prices, which the second works out. Made anew on every
// peer after a resync (upkeepReset; the next second makes it).
let _upkB = null;
function upkeepReset() { _upkB = null; _upkU = null; _upkPriceVer = -1; }
function upkeepThingDirty(e) {
    const B = _upkB;
    if (!B || !e || !(e.gx >= 0) || !(e.gy >= 0) || e.gx >= B.w || e.gy >= B.h) return;
    // (A dirty list fuller than its room: the next step goes over every tile.)
    if (B.dn < B.dirty.length) B.dirty[B.dn++] = e.gy * B.w + e.gx; else B.full = true;
}
// (The bins in the wasm heap, k.rs k_upk_tiles: per tile its bin from the tile table (_ST: owner, energy, construction,
// the stationary type and base level, tower by code), the changed tiles from the journal's ring itself and the dirty
// list. The fields of a bin (owner, stats type, type, level, tower) decoded here once, when it is first seen.)
const _upkP = new Float64Array(12);
const _UPK_NONE = { n: 0, owner: [], stats: [], type: [], lvl: [], tower: [], cnt: new Int32Array(0), price: [] };
function _upkBuildingsStep() {
    // (A thread without the kernels: the page of a simulation worker, whose upkeep and population the worker counts.)
    if (typeof _simWasmX === 'undefined' || _simWasmX === null || typeof _simHeapPtrOf === 'undefined' || _simHeapPtrOf === null) return _UPK_NONE;
    let B = _upkB;
    const T = _ST, tiles = GRID_W * GRID_H;
    _stationaryTypesSeed();
    const NT = _stationaryTypes.length, NP = Math.max(1, players.length), L1 = THING_LEVEL_CAP + 1;
    const ring = _teLog.length === TE_LOG_CAP && simHeapHas(_teLog);
    let full = !B || B.w !== GRID_W || B.h !== GRID_H || B.set !== _activeTileEntities || B.epoch !== _tileEntityEpoch || B.full
        || !ring || B.pos < _teLogBase || NT > B.NT || NP > B.NP || !simHeapHas(B.bin);
    if (full) {
        // (Room for 64 more types than now, every player: a type or player past it makes the bins again.)
        const ntc = NT + 64, dense = NP * ntc * L1 * 2;
        if (B) for (const a of [B.bin, B.comp, B.list, B.cnt, B.hdr, B.dirty]) if (a && simHeapHas(a)) simHeapFree(a);
        B = _upkB = { w: GRID_W, h: GRID_H, set: _activeTileEntities, epoch: _tileEntityEpoch, pos: _teLogEnd, NT: ntc, NP, L1, full: false,
            bin: simHeapArray(Int32Array, tiles), comp: simHeapArray(Int32Array, dense), list: simHeapArray(Int32Array, dense), cnt: simHeapArray(Int32Array, dense),
            hdr: simHeapArray(Int32Array, 4), dirty: simHeapArray(Int32Array, 4096), dn: 0, price: [],
            n: 0, owner: [], stats: [], type: [], lvl: [], tower: [] };
        B.bin.fill(-1); B.comp.fill(-1); B.cnt.fill(0); B.hdr.fill(0);
    }
    if (!T.n || !T.code) { B.pos = _teLogEnd; B.dn = 0; return B; }
    const P = _upkP;
    P[0] = full ? 1 : 0; P[1] = B.pos; P[2] = _teLogEnd; P[3] = TE_LOG_CAP - 1; P[4] = B.dn; P[5] = B.NT; P[6] = L1; P[7] = B.NP; P[8] = tiles; P[9] = ST_OWNER_NONE;
    simRustDirect('k_upk_tiles', [T.code, T.own, T.uc, T.val, T.brain, B.bin, B.comp, B.list, B.cnt, B.hdr, ring ? _teLog : null, B.dirty], P);
    B.pos = _teLogEnd; B.dn = 0;
    // (The bins first seen: their fields from the key.)
    for (let b = B.n, n = B.hdr[0]; b < n; b++) {
        const d = B.list[b], tower = d & 1, q = d >> 1, lv = q % L1, r = (q - lv) / L1, id = r % B.NT, owner = (r - id) / B.NT, raw = _stationaryTypes[id];
        B.owner.push(owner); B.stats.push(raw); B.type.push(raw.startsWith('barrack_') ? 'barrack' : raw); B.lvl.push(lv); B.tower.push(tower);
    }
    B.n = B.hdr[0];
    return B;
}

function _ensureUpKeepRateCacheSize() {
    let targetLen = Array.isArray(players) ? players.length : 0;
    while (_upKeepRateByPlayer.length < targetLen) _upKeepRateByPlayer.push(_createEmptyUpKeepBreakdown());
    if (_upKeepRateByPlayer.length > targetLen) _upKeepRateByPlayer.length = targetLen;
}

function _getPlayerUpKeepBreakdown(owner) {
    let pid = Math.max(0, Math.floor(Number(owner) || 0));
    let b = _upKeepRateByPlayer[pid];
    if (!b) return _createEmptyUpKeepBreakdown();
    return {
        total: Number(b.total) || 0,
        units: Number(b.units) || 0,
        buildings: Number(b.buildings) || 0,
        turrets: Number(b.turrets) || 0,
        unitTypes: { ...(b.unitTypes || {}) },
        buildingTypes: { ...(b.buildingTypes || {}) },
    };
}

function _getThingUpKeepPerSecond(thing) {
    if (!thing) return 0;
    let owner = Number.isFinite(Number(thing.owner)) ? Math.floor(Number(thing.owner)) : -1;
    if (owner < 0 || owner >= players.length) return 0;

    // No upKeep for dead/disabled/under-construction things.
    if (!(Number(thing.energy) > 0)) return 0;
    if (thing.underConstruction) return 0;

    if (thing.unitType) {
        let lvl = Math.max(1, getUnitEffectiveLevel(thing));
        let upKeep = Number(getUnitStatForOwner(owner, thing.unitType, lvl, 'upKeep'));
        if (Number.isFinite(upKeep)) return Math.max(0, upKeep);
        let uDef = BASE_UNIT_STATS[thing.unitType] || BASE_UNIT_STATS.norm || {};
        return Math.max(0, Number(uDef.upKeep) || 1);
    }

    let statsType = typeof getEntityStatsCalcType === 'function' ? getEntityStatsCalcType(thing) : (thing.type || '');
    if (!statsType) return 0;
    let lvl = Math.max(1, getThingBaseLevel(thing));
    let upKeep = Number(getBuildingStatForOwner(owner, statsType, lvl, 'upKeep'));
    if (Number.isFinite(upKeep)) return Math.max(0, upKeep);

    let def = BASE_CARD_TYPES[statsType] || {};
    let baseUpKeep = Number(def.upKeep);
    if (Number.isFinite(baseUpKeep)) return Math.max(0, baseUpKeep);
    return def.target === 'wall' ? 3 : 1;
}

function _accumulateUpKeepForThing(breakdowns, thing, isUnit) {
    if (!thing || !breakdowns) return;
    let owner = Number.isFinite(Number(thing.owner)) ? Math.floor(Number(thing.owner)) : -1;
    if (owner < 0 || owner >= breakdowns.length) return;
    let perSecond = _getThingUpKeepPerSecond(thing);
    if (!(perSecond > 0)) return;
    let perSecondFixed = Math.max(0, Math.floor(Number(perSecond * UPKEEP_FIXED_SCALE) || 0));
    if (!(perSecondFixed > 0)) return;

    let row = breakdowns[owner];
    _addUpKeepFixed(row, perSecondFixed, null);
    if (isUnit) {
        _addUpKeepFixed(row, perSecondFixed, 'units');
        let unitType = String((thing && thing.unitType) || 'other');
        _addUpKeepTypeFixed(row.unitTypes, row._unitTypesFixed, unitType, perSecondFixed);
    } else {
        _addUpKeepFixed(row, perSecondFixed, 'buildings');
        let statsType = typeof getEntityStatsCalcType === 'function' ? getEntityStatsCalcType(thing) : (thing.type || 'unknown');
        let buildingType = String(statsType || thing.type || 'unknown');
        _addUpKeepTypeFixed(row.buildingTypes, row._buildingTypesFixed, buildingType, perSecondFixed);
    }

    let type = thing.type || '';
    let isTurret = thing instanceof Tower;
    if (!isTurret && !isUnit && type) {
        let statsType = typeof getEntityStatsCalcType === 'function' ? getEntityStatsCalcType(thing) : type;
        let def = BASE_CARD_TYPES[statsType] || BASE_CARD_TYPES[type] || {};
        isTurret = def.target === 'wall';
    }
    if (isTurret) _addUpKeepFixed(row, perSecondFixed, 'turrets');
}

// ============================================================
// GAME TICK
// ============================================================
// The upkeep breakdown of the second in progress (see gameTick). Dropped
// with the other cross-tick caches at a resync, on every peer.
let _upKeepAccum; perMatch(() => { _upKeepAccum = null; });


const UNIT_RETIRE_BLOCK = 8192;
let _unitRetireList = new Int32Array(0), _unitRetireCounts = new Int32Array(0);
function unitRetirePrepare() {
    const S = _simUnitState, n = units.length, ns = S ? S.owners.length : n;
    const blocks = Math.ceil(Math.max(n, ns) / UNIT_RETIRE_BLOCK);
    // (The tick's shared phase list: sim_unit_state.js simPhaseList.)
    _unitRetireList = typeof simPhaseList === 'function' ? simPhaseList(blocks * UNIT_RETIRE_BLOCK, 1024) : (_unitRetireList.length < blocks * UNIT_RETIRE_BLOCK ? new Int32Array(blocks * UNIT_RETIRE_BLOCK) : _unitRetireList);
    if (_unitRetireCounts.length < blocks || (typeof simHeapHas === 'function' && !simHeapHas(_unitRetireCounts))) { _unitRetireCounts = simSharedArray(Int32Array, Math.max(16, blocks * 2)); simParallelBind('retire.count', _unitRetireCounts); }
    if (S) {
        simParallelBind('ix.slots', _unitSlotMapEnsure());
        const P = _simParams;
        P[0] = n; P[1] = UNIT_RETIRE_BLOCK; P[2] = ns;
        simParallelRun(SIM_KERNEL_UNIT_RETIRE, blocks);
    } else for (let b = 0; b < blocks; b++) {
        let count = 0, start = b * UNIT_RETIRE_BLOCK;
        for (let i = start; i < Math.min(n, start + UNIT_RETIRE_BLOCK); i++) if (units[i].dead) _unitRetireList[start + count++] = i;
        _unitRetireCounts[b] = count;
    }
    return blocks;
}
function _unitRetireTotal(blocks) { let n = 0; for (let b = 0; b < blocks; b++) n += _unitRetireCounts[b]; return n; }
// The retire pass's plan (wasm/src/nfs.rs k_retire_plan) over the retire
// kernel's lists: heap buffers reserved for the match's slots; idx / sl
// the removed units' list indices and slots, loose the removed without a slot.
const _rp = { cap: 0, ord: null, gone: null, snd: null, hdr: null, idx: null, sl: null, loose: [], P: new Float64Array(4) };
const _retirePlanArgs = new Array(11).fill(null);
const _unitGoneArgs = new Array(53).fill(null);
function _retirePlanReserve(cap) {
    const R = _rp;
    if (R.cap < cap || !simHeapHas(R.ord)) {
        simHeapFree(R.ord); simHeapFree(R.gone); simHeapFree(R.snd); simHeapFree(R.hdr); simHeapFree(R.sl);
        R.ord = simHeapArray(Int32Array, cap * 2); R.gone = simHeapArray(Int32Array, cap); R.snd = simHeapArray(Int32Array, 64);
        R.hdr = simHeapArray(Int32Array, 4); R.idx = new Int32Array(cap); R.sl = simHeapArray(Int32Array, cap); R.cap = cap;
    }
}
function _retirePlan(blocks, S) {
    const R = _rp, total = Math.max(1, _unitRetireTotal(blocks));
    if (R.cap < total || !simHeapHas(R.ord)) _retirePlanReserve(Math.max(1024, total * 2));
    const c = S.columns, P = R.P, king = spatialUnitTypeToIndex.king;
    P[0] = blocks; P[1] = UNIT_RETIRE_BLOCK; P[2] = Number.isFinite(king) ? king : -1; P[3] = 0; // No death sound slots.
    const args = _retirePlanArgs;
    args[0] = _unitRetireList; args[1] = _unitRetireCounts; args[2] = _unitSlotMapEnsure();
    args[3] = c.dead; args[4] = c.jRmNow; args[5] = c.wkS; args[6] = c.spType;
    args[7] = R.ord; args[8] = R.gone; args[9] = R.snd; args[10] = R.hdr;
    try { simRustDirect('k_retire_plan', args, P); } finally { args.fill(null); }
    return R;
}
// The gone kernel's buffers (heap arrays; the list grows only past the most
// deaths a tick seen so far).
let _unitGone = null;
// (512: a battle step removes 2-8k units; 4096 a chunk made 2 jobs, ~3.9 ms with the other helpers idle, 2026-11-13.)
const UNIT_GONE_PER = 512;
function _unitGoneRoom(n) {
    let G = _unitGone;
    if (!G || !simHeapHas(G.cnt)) {
        G = _unitGone = { olist: null, cnt: simSharedArray(Int32Array, 160), tt: simSharedArray(Int32Array, 8), P: new Float64Array(40) };
        // (Worker record types, unit.wbType 1..6: their work type indices.)
        ['', 'collector', 'astar_collector', 'salvager', 'builder', 'healer', 'researcher'].forEach((t, i) => { G.tt[i] = t ? (Math.max(0, _workerTypeToLoadIndex(t)) | (_workerWorkType(t) << 8)) : 0; });
    }
    if (!G.olist || G.olist.length < n || !simHeapHas(G.olist)) {
        const m = simReserveCap(Math.max(n, 1), 4096);
        for (const k of ['olist', 'pol', 'ppf', 'ppw', 'pc']) if (G[k] && simHeapHas(G[k])) simHeapFree(G[k]);
        // (The parallel pass's per-chunk buffers: UNIT_GONE_PER a chunk, 128 words of tallies.)
        G.olist = simHeapArray(Int32Array, m); G.pol = simHeapArray(Int32Array, m); G.ppf = simHeapArray(Int32Array, m); G.ppw = simHeapArray(Int32Array, m);
        G.pc = simHeapArray(Int32Array, (Math.ceil(m / UNIT_GONE_PER) + 1) * 128);
    }
    return G;
}
// The removed units' slots from the retire plan through the gone kernel; then the
// JavaScript's few: their queued orders' entries, the population, the
// occupancy's totals, the work versions' checksum.
function _unitGoneRun(G, list, n, S) {
    if (_spatialCountDefer) throw new Error('unit retire inside the unit pass');
    const arrays = _unitGoneFill(G, list, n, S), P = G.P, c = S.columns, V = _workerWorkTable();
    const O = typeof SIM_OCCUPANCY_ENABLED !== 'undefined' && SIM_OCCUPANCY_ENABLED && typeof _occ !== 'undefined' ? _occ : null;
    if (typeof tickStartChainSettleHostile === 'function') tickStartChainSettleHostile();
    const nch = Math.ceil(n / UNIT_GONE_PER);
    try {
        for (let i = 0; i < 52; i++) simParallelBind('ug.' + i, arrays[i]);
        const Q = _simParams;
        Q.fill(0, 0, 40);
        for (let i = 0; i < 35; i++) Q[i] = P[i];
        Q[35] = 0; Q[36] = UNIT_GONE_PER;
        simParallelRun(SIM_KERNEL_UNIT_GONE, nch);
        P[35] = 1; P[36] = UNIT_GONE_PER; P[37] = nch;
        // (52: the mover table's marks, mvt.rs.)
        arrays[52] = _mvtDirty;
        simRustDirect('k_unit_gone_par', arrays, P);
    } finally { arrays.fill(null); }
    const C = G.cnt;
    for (let k = 0, no = C[0]; k < no; k++) { const s = G.olist[k]; orderQueueUnitGone(s, c.id[s]); }
    for (let o = 0; o < 64 && o < players.length; o++) if (C[72 + o]) players[o].popCount -= C[72 + o];
    if (O) for (let r = 0; r <= 32; r++) if (C[32 + r]) { O.registered -= C[32 + r]; O.expectedBits -= C[32 + r] * O.sizes[r]; }
    V.sum = (V.sum + C[1]) | 0;
    if (C[2]) _wsw = null;
}
// The gone kernel's arrays (_unitGoneArgs, 0-51) and parameters (G.P); also at the match's start (unitGonePrewarm:
// its 52 bindings were the first death tick's).
function _unitGoneFill(G, list, n, S) {
    const c = S.columns, P = G.P, V = _workerWorkTable(), U = unitIdIndex();
    const resKept = _workerResCountFor === workerReservedTiles && !!_workerResCount && simHeapHas(_workerResCount);
    const wsl = _wsw ? _wswResvRoom() : null;
    if (!simHeapHas(workerReservedTiles)) { const t = workerReservedTable(); t.set(workerReservedTiles.subarray(0, Math.min(t.length, workerReservedTiles.length))); workerReservedTiles = t; workerReservedCountsInvalidate(); }
    const O = typeof SIM_OCCUPANCY_ENABLED !== 'undefined' && SIM_OCCUPANCY_ENABLED && typeof _occ !== 'undefined' ? _occ : null;
    const upk = typeof _upkU !== 'undefined' && _upkU && _upkU.cols === c ? _upkU.cnt : null;
    const vis = typeof _visCover !== 'undefined' && _visCover.syncedTick >= 0 && _visCover.adm === areaNeighborIds;
    const arrays = _unitGoneArgs;
    arrays[0] = list; arrays[1] = G.cnt; arrays[2] = G.olist;
    arrays[3] = c.owner; arrays[4] = c.id; arrays[5] = c.x;
    arrays[6] = c.y; arrays[7] = c.spEpoch; arrays[8] = S.sepKey;
    arrays[9] = S.sepLayer; arrays[10] = c.spOwner; arrays[11] = c.spType;
    arrays[12] = c.spTile; arrays[13] = c.spArea; arrays[14] = c.mvOn;
    arrays[15] = c.mvOut; arrays[16] = c.live; arrays[17] = c.statRow;
    arrays[18] = c.vsGen; arrays[19] = c.vsR; arrays[20] = c.vsP1;
    arrays[21] = c.vsP2; arrays[22] = c.vsA; arrays[23] = O ? O.bits : null;
    arrays[24] = O ? O.mask : null; arrays[25] = O ? O.rec : null; arrays[26] = spatialUnitsComplex;
    arrays[27] = spatialTypeCounts; arrays[28] = spatialBlockCounts; arrays[29] = c.upB;
    arrays[30] = upk; arrays[31] = c.ordSq; arrays[32] = c.wkS;
    arrays[33] = c.wkT; arrays[34] = c.wkR; arrays[35] = c.wkIx;
    arrays[36] = c.wbType; arrays[37] = G.tt; arrays[38] = workerReservedTiles;
    arrays[39] = resKept ? _workerResCount : null; arrays[40] = resKept ? _workerResSum : null; arrays[41] = wsl;
    arrays[42] = V; arrays[43] = U.ids; arrays[44] = U.slots;
    arrays[45] = c.mvPath; arrays[46] = S.pathPool ? S.pathPool.fs : null; arrays[47] = c.dead;
    P.fill(0);
    P[0] = n; P[1] = spatialEpoch; P[2] = SIM_SEP_ABSENT; P[3] = spatialUnitsComplexPlayerCount; P[4] = spatialUnitsComplexStridePerChunk; P[5] = CHUNKS_W;
    P[6] = spatialTypeBlocksW; P[7] = SPATIAL_TYPE_BLOCK; P[8] = spatialTypeStridePerBlock; P[9] = spatialUnitsComplexUnitTypeCount;
    P[10] = spatialBlockCols; P[11] = SPATIAL_BLOCK_SIZE; P[12] = spatialBlockCounts.length; P[13] = vis ? 1 : 0; P[14] = vis ? _visCover.gen : 0;
    if (O) { P[15] = O.w; P[16] = O.h; P[17] = O.stride; P[18] = O.cell; P[19] = O.planes; }
    P[20] = GRID_W; P[21] = TILE; P[22] = _WORKER_TARGET_LOAD_TYPE_COUNT; P[23] = SNAP_REGION_TILES; P[24] = Math.ceil(GRID_W / SNAP_REGION_TILES);
    P[25] = _WORKER_WORK_TYPES.length; P[26] = V.rw; P[27] = V.rh; P[28] = V.np; P[29] = WORKER_WORK_REGION_TILES; P[30] = U.n;
    P[31] = workerReservedTiles.length; P[32] = V.length; P[33] = wsl ? wsl.length : 0; P[34] = upk ? upk.length : 0;
    // (In parallel: per chunk, the shared counts atomic, what has an order in
    // the chunk's buffers; then those merged in chunk order, ord.rs k_unit_gone_par.)
    arrays[48] = G.pc; arrays[49] = G.pol; arrays[50] = G.ppf; arrays[51] = G.ppw;
    return arrays;
}
// The gone kernel's buffers and bindings at the match's start (main.js simMatchPrewarm): all but the list (the
// retire plan's, bound on the first deaths).
function unitGonePrewarm(S) {
    const G = _unitGoneRoom(4096);
    const arrays = _unitGoneFill(G, null, 0, S);
    try { for (let i = 1; i < 52; i++) simParallelBind('ug.' + i, arrays[i]); } finally { arrays.fill(null); }
}
// (True while gameTick runs: work requested mid-tick that can wait for the
// tick's end, such as the adjacency recalculation, waits.)
let _inGameTick = false;
function gameTick() {
    if (gameOver) return;
    _inGameTick = true;
    try { _gameTickBody(); } finally { _inGameTick = false; }
}
// How many ticks one pass over the buildings' and floor items' status guard takes.
const THING_STATUS_GUARD_TICKS = 512;
// (Projectiles: projectile.js projectilesAdvance, the pool's step.)

// The retire pass (the tick's dead units out), its own function for the
// phase timings; true when a king died.
function _unitRetirePass(retireBlocks) {
    // Dead units are processed in the same order as ever and removed in one
    // pass afterwards. With the unit columns the decisions are a kernel's
    // (wasm/src/nfs.rs k_retire_plan: the dead in the retire order, the gone
    // list, a king's death), no unit object read; the
    // units without a slot are the JavaScript's. No list moves: the units
    // are the id table (its holes squeezed by unitRows).
    const DS = _simUnitState;
    let kingDied = false;
    if (DS) {
        const R = _retirePlan(retireBlocks, DS), H = R.hdr, ORD = R.ord, owners = DS.owners;
        kingDied = H[3] === 1;
        // (The order, without the units without a slot that are not dead; those that are, as before.)
        // (Their rows: holes in the id table, marked by row, no id search.)
        const rmSl = R.sl, rmRow = R.idx, loose = R.loose;
        let nr = 0, ns = 0;
        loose.length = 0;
        for (let k = 0, no = H[0]; k < no; k++) {
            const i = ORD[2 * k], s = ORD[2 * k + 1];
            if (s >= 0) { rmRow[nr++] = i; rmSl[ns++] = s; continue; }
            const u = unitAtRow(i);
            if (!u || !u.dead) continue;
            rmRow[nr++] = i; loose.push(u);
            if (u._removedNow) { upkeepUnitGone(u); continue; }
            if (u.isKing) kingDied = true;
            upkeepUnitGone(u);
            _clearWorkerTarget(u);
            removeUnitSpatial(u);
            players[u.owner].popCount--;
        }
        if (H[1] > 0) _unitGoneRun(_unitGoneRoom(H[1]), R.gone, H[1], DS);
        if (nr > 0) {
            // (Only when the selection has something: a removed unit in it.)
            if (selectedUnits.length) {
                const sel = _selectionSet();
                let gone = null;
                for (let k = 0; k < ns; k++) { const u = owners.at(rmSl[k]); if (u && sel.has(u)) (gone || (gone = new Set())).add(u); }
                for (const u of loose) if (sel.has(u)) (gone || (gone = new Set())).add(u);
                if (gone) selectedUnits = selectedUnits.filter(su => !gone.has(su));
            }
            // (By id: the table's entries, then the ids' index, by slot: uix.rs;
            // no list to move, the units are the id table.)
            _unitByIdRemovedRows(rmRow, nr, rmSl, ns, loose);
            // (Detached now, at its removal's tick on every peer: no sweep later.)
            simUnitStateDetachGoneMany(DS, rmSl, ns);
        }
    } else {
        const removedUnits = [], selSet = selectedUnits.length ? _selectionSet() : null;
        let removedSet = null;
        for (let b = retireBlocks - 1; b >= 0; b--) for (let j = _unitRetireCounts[b] - 1; j >= 0; j--) {
            const i = _unitRetireList[b * UNIT_RETIRE_BLOCK + j], u = units[i];
            if (!u.dead) continue;
            removedUnits.push(u); if (selSet !== null && selSet.has(u)) (removedSet || (removedSet = new Set())).add(u);
            if (u._removedNow) { upkeepUnitGone(u); continue; }
            if (u.isKing) kingDied = true;
            upkeepUnitGone(u);
            _clearWorkerTarget(u);
            removeUnitSpatial(u);
            players[u.owner].popCount--;
        }
        if (removedSet) selectedUnits = selectedUnits.filter(su => !removedSet.has(su));
        for (const u of removedUnits) unitRemoved(u);
    }
    return kingDied;
}
// Units waiting for their way: those due this tick (see _gameTickBody).
// (One kernel pass: pathfinding.js pendingPathsDue, wasm/src/pp.rs k_pp_due.)
function pendingPathsTick() {
    if (pendingPathWaiting() > 0) pendingPathsDue();
}
function _gameTickBody() {
    if (simAi !== null) simAi.tilesSettle();
    // (Actions left from earlier ticks, on a tick that brought none; then the
    // next tick's action budget.)
    actionBacklogTick();
    // (The step's base ticks: simDk, set by whoever runs the step.)
    gameTime += simDk;
    // (The wasm heap's clock: freed arrays are reused some ticks later.)
    if (typeof simHeapTick === 'function') simHeapTick();
    // (The grid's cell columns in the heap: made before it was there, they move in now.)
    if (typeof cellColumnsRehome === 'function') cellColumnsRehome();
    // (Destroyed structures' rows past their keep: back to the pool, see STRUCT_ROW_KEEP_TICKS.)
    // (Beside the movement's first stage: it touches retired rows only (no tile names them, the kernels reach
    // structures by tile) and the retired objects; unit.js simMoveCompanion.)
    if (typeof structRowsExpire === 'function') { if (typeof simMoveCompanion === 'function') simMoveCompanion(0, structRowsExpire); else structRowsExpire(); }
    // (The unit columns' next size allocated ahead, a share a tick.)
    if (typeof simUnitStatePrepareStep === 'function') simUnitStatePrepareStep();
    // The unit index for this tick's queries and collision pass, from the
    // state as the tick begins (the same on a peer that just restored it).
    spatialIndexRebuild();
    // Queued slices of big orders first (this tick's budget is shared with
    // the orders that came in for it), then a fresh budget for the next.
    runQueuedOrders();
    navTick();
    if (gameTime >= 3 && !_actionSanitizeWarm) actionSanitizeWarm();
    // The substitutes asked for so far (the orders'), for this tick.
    navFieldsFlush();
    // (A build installed this tick: its profile's flow looks listed now, answered through the tick (unit.js flowLooksInstallPost).)
    if (typeof navInstalledAt === 'number' && navInstalledAt === gameTime && typeof flowLooksInstallPost === 'function') flowLooksInstallPost();
    _resetPathfindPerfTick();
    _resetPathBudgetTrackingPerTick();
    _ensureUpKeepRateCacheSize();
    // Upkeep is deducted once per second. The second's breakdown is built
    // over its ticks: each tick adds one TICK_RATE-th of the units and
    // buildings (by their position in the tick's visiting order), so no
    // tick walks them all. Completed on the second's last tick; the info
    // panel shows the latest complete one.
    // (A step of several base ticks: their slices, the second's tick when
    // it is one of them.)
    let upKeepThisTick = simStepPhases(TICK_RATE).includes(0);
    // (How many seconds' boundaries the step crossed: below 20 TPS a step of
    // SIM_DK_MAX base ticks spans several seconds, and each owes its upkeep;
    // once a step charged a fifth of it at 5 TPS: audit 2026-10-30, D.)
    const upKeepSeconds = Math.floor(gameTime / TICK_RATE) - Math.floor((gameTime - simDk) / TICK_RATE);
    _upKeepAccum = null;

    let floorChanged = false;
    // Buildings and floor items: their statuses, and removals.
    {
        // Every structure's statuses (the kernel; renderer.js structStatusTick),
        // then those it found without energy: floor items cleared from their
        // tiles, towers, barracks and spawners destroyed (tile order).
        const st = structStatusTick();
        if (st.floor && st.floor.length) { const L = structDestroyList(st.floor.length); let n = 0; for (const e of st.floor) if (e._stT >= 0) L[n++] = e._stT; if (structDestroyTiles(L, n, false, true) > 0) floorChanged = true; }
        if (st.dead && st.dead.length) { const L = structDestroyList(st.dead.length); let n = 0; for (const e of st.dead) if (e._stT >= 0) L[n++] = e._stT; structDestroyTiles(L, n, true); }
    }
    if (floorChanged) {
        _minimapStaticDirty = true;
        _requestStaticCacheCommit();
        recalculateAdjacency();
    }
    // On the helpers from here to the movement (tower.js tickStartChainPost):
    // the tick's hostile tables and the flow looks' prewarm, after the
    // orders, the fields and the structures' removals of the tick.
    if (typeof tickStartChainPost === 'function') tickStartChainPost();

    recomputePlayerPopCaps();
    healerCandidatesStep();

    // Units waiting for their way (a pending target: the helpers' answer of
    // the closest tile they can reach, or a look again), in id order, by
    // source priority: O(1) each (_tryUpgradeAstarFallbackPath). Only the
    // units due this tick are visited; those still waiting afterwards are
    // scheduled again.
    pendingPathsTick();

    flushPendingMovementAstarSpend();
    resourceTick();
    recalculateUnitEffectiveLevel();

    // Every player's gameplay visibility for this tick, from positions at
    // this point. Computing it here, rather than at whichever query happens
    // to come first, keeps targeting independent of query order and lets
    // scans be skipped freely.
    updateAllPlayerVisibility();

    // Laser beams (the beam map, a helper kernel for the units on them).
    laserBeamsTick();
    // (The closing zone, a mode's: match_modes.js.)
    if (modeState !== null && modeState.zone) modeZoneTick();

    // Towers: those due act (towersTick: cooldowns end at known ticks), in
    // tile order; statuses and removals.
    towersTick();

    // Projectiles: the pool's flight on the helpers, their hits on
    // structures now, on units with the units' hits (unitHitsResolve).
    projectilesAdvance();

    // Units: the movement kernel (simMoveRun: every unit's order, its
    // movement and its attacks, the combat brain's instructions) and what it
    // leaves to this thread, in O(events) (unitEventsRun: workers' AI, mines,
    // ways that are not there). No unit is visited one by one here.
    visCoverHoldBegin();
    statusPrepassRun();
    // The separation's contacts, from where units stand now, run on the
    // helpers during the pass (committed by runUnitSeparationPass).
    separationStart();
    // Workers' searches: posted and committed by the search tier.
    if (typeof workerSearchTierStep === 'function') workerSearchTierStep();
    // (From here to the events' end other units are seen where they were at
    // the start: _unitTickX.)
    unitPassBegin();
    try {
        simMoveRun();
        // (Its companions it did not run: a step without movement.)
        if (typeof simMoveCompanionsFlush === 'function') simMoveCompanionsFlush();
        // The queued move orders the movement took (mv.rs ord_pickup): settled, the few it left the JavaScript's.
        orderPickupFinish();
        // The looks its turns took approximate, made exact on the helpers
        // for the next turns (unit.js flowLooksPost; committed at the next movement's start).
        if (typeof flowLooksPost === 'function') flowLooksPost();
        // (What the kernels left to this thread: unit.js unitEventsRun.)
        unitEventsRun();
    } finally { unitPassEnd(); }
    unitHitsResolve();
    visCoverHoldEnd();
    const retireBlocks = unitRetirePrepare();

    const kingDied = _unitRetirePass(retireBlocks);
    if (kingDied) { checkWinCondition(); if (gameOver) return; if (simAi !== null && gameMode === 'killking') simAi.kings(); }
    simUnitStateCollect();
    runUnitSeparationPass();

    // Barracks and spawners: no tick of their own (production moves on
    // with payments and queue changes, construction with builders): their
    // statuses and removals (spawnerStructuresTick).
    spawnerStructuresTick();
    // (Buildings behind their owner's research: a TICK_RATE-th a tick.)

    processGlobalSpawnerQueue();

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) { if (!particles[i].update()) particles.splice(i, 1); }

    // (Adjacency is not lag-sensitive: its dirty tiles are taken in batches
    // every ADJACENCY_BATCH_TICKS ticks (fixed ticks, every peer): a group
    // dirtied again and again is flooded once per batch.)
    if (ADJACENCY_LANE) adjacencyLaneStep();
    if (modeState !== null) { modeTick(); if (gameOver) return; }
    if (simAi !== null) simAi.tick();
    if (_winCheckDue) { _winCheckDue = false; checkWinCondition(); }
    else if (!ADJACENCY_LANE && _adjacencyNeedsRecalc && simStepCrosses(-ADJACENCY_BATCH_PHASE, ADJACENCY_BATCH_TICKS)) _runAdjacencyRecalculation();

    // Upkeep, once a second: worked out now (_upKeepSecond; the info panel
    // shows it), deducted.
    if (upKeepThisTick) {
        const upKeepBreakdown = _upKeepRateByPlayer = _upKeepSecond();
        for (let pid = 0; pid < upKeepBreakdown.length; pid++) {
            let totalPerSecond = Number(upKeepBreakdown[pid].total) || 0;
            if (!(totalPerSecond > 0)) continue;
            addPlayerResource(pid, 'energy', -(upKeepSeconds > 1 ? totalPerSecond * upKeepSeconds : totalPerSecond));
        }
    }
    // The tick's damage into the shrines, and their drain (see shrineTick).
    shrineTick();
    flushPendingMovementAstarSpend();
    resourceTick();
    // Laser links of the structures placed and removed this tick (the state
    // between ticks has them; hashes and snapshots include them).
    ensureLaserConnections();

    // The fog's presentation (light smoothing, fading, the remembered view)
    // is the page's: the simulation worker keeps the raw grid (gameplay
    // reads only raw grids). It walked every tile, and in Team + history
    // snapshotted what was seen, every tick: ~6% of a tick, and most of one
    // with history.
    if (typeof SIM_IN_WORKER !== 'undefined' && SIM_IN_WORKER) visibilityGrid = getRawVisibilityGridForPlayer(localPlayerId);
    else updateVisibility(localPlayerId);
    _finalizePathfindPerfTick(_countPendingPathBacklog());
    // A staged q / e due now: its new units live and its shares written
    // (before the next unit index, so it holds them).
    if (typeof rzCommitDue === 'function') rzCommitDue();
    // A share of the units into denser slots, in block order (peer-local:
    // sim_unit_state.js simUnitStateRelayoutStep), before the next index.
    const relaidOut = typeof simUnitStateRelayoutStep === 'function' ? simUnitStateRelayoutStep() : 0;
    // The next tick's unit index, on the helpers while the state hash runs.
    if (typeof spatialIndexPrebuild === 'function') spatialIndexPrebuild();
    if (simAi !== null) simAi.post();
    // (Not prebuilt: the index of this tick names the old slots, built again at the next use.)
    if (relaidOut > 0 && typeof _sxPre !== 'undefined' && !_sxPre) _sxDirty = true;
    // (The units by id, made after a match's first tick or a restore, not at
    // the first big order: a peer-local lookup, kept up to date from then.)
    if (_unitByIdFor !== _uix.epoch) _unitByIdMap();
}

// ============================================================
// INPUT HANDLING
// ============================================================
function screenToWorld(sx, sy) {
    let gameArea = document.getElementById('game-area');
    let rect = gameArea.getBoundingClientRect();
    if (renderDimensionMode === '3d' && renderer3dInstance && typeof renderer3dInstance.screenToGround === 'function') {
        let picked = renderer3dInstance.screenToGround(sx, sy, rect);
        if (picked && Number.isFinite(picked.x) && Number.isFinite(picked.y)) {
            return {
                x: picked.x * TILE,
                y: picked.y * TILE,
            };
        }
    }
    let x = (sx - rect.left) / camera.zoom + camera.x;
    let y = (sy - rect.top) / camera.zoom + camera.y;
    return { x, y };
}

function _isCollectorGatherTargetType(targetType) {
    if (!targetType) return false;
    for (let cfg of RESOURCE_TYPE_LIST) {
        if (cfg && (targetType === cfg.mineTileType || targetType === cfg.farmKey)) return true;
    }
    return false;
}

function _getResourceCollectorConfigForSpawnerType(spawnerType) {
    let resourceKey = getResourceTypeByCollectorBuilding(spawnerType);
    return resourceKey ? getResourceTypeConfig(resourceKey) : null;
}


function _getGatherTargetAtForCollectorWorkerType(workerType, gx, gy, owner, preferredType = null) {
    let cfg = getResourceCollectorConfigByWorkerType(workerType);
    return cfg ? _getResourceCollectorGatherTargetAt(gx, gy, owner, cfg, preferredType) : null;
}

function _isValidGatherTargetForCollectorWorkerType(workerType, target, targetType, owner) {
    let cfg = getResourceCollectorConfigByWorkerType(workerType);
    return !!(cfg && _isResourceCollectorTargetValid(target, targetType, owner, cfg));
}

function initInput() {
    let gameArea = document.getElementById('game-area');
    let multiRallyPoints = [];
    let multiUnitCommandPoints = [];
    // (The last point's units, and whether the chain is an attack-move: its later points are too.)
    let _multiUnitChainIds = null, _multiUnitChainAttack = false, _multiRallyChainKeys = null;
    // Whether the things chosen now have nothing to do with those the points so far were set for (a few of each looked
    // for in the other): the points are others' then, and a Shift + right click starts anew. (It sent half of them to
    // the place another group had been sent to before.)
    function _chainOfOthers(before, now) {
        if (!before || before === now || !before.length || !now.length) return false;
        for (const [a, b] of [[now, before], [before, now]]) {
            for (let k = 0, n = Math.min(8, a.length); k < n; k++) if (b.includes(a[Math.floor(k * a.length / n)])) return false;
        }
        return true;
    }
    // Attack-move at this right click: Z was pressed (once: this click uses it up), or it adds a point to an attack-move.
    function takeAttackMove(multi) {
        const on = attackMoveMode || (multi && _multiUnitChainAttack && multiUnitCommandPoints.length > 0);
        attackMoveMode = false;
        syncAttackMoveCursor();
        return on;
    }
    // (The mouse's cross while the next right click is an attack-move.)
    function syncAttackMoveCursor() { gameArea.classList.toggle('attack-move', !!attackMoveMode); }
    let multiTowerTargetPoints = [];
    let multiBuilderAssignTargets = [];
    let multiCollectorAssignTargets = [];
    let multiHealerAssignTargets = [];
    let multiResearcherAssignTargets = [];
    // (A new match: the points of the last one's orders are not added to.)
    perMatch(() => { multiRallyPoints = []; multiUnitCommandPoints = []; multiTowerTargetPoints = []; multiBuilderAssignTargets = []; multiCollectorAssignTargets = []; multiHealerAssignTargets = []; multiResearcherAssignTargets = []; _multiUnitChainIds = _multiRallyChainKeys = null; _multiUnitChainAttack = false; });

    // (Shift or Ctrl, the same everywhere that one of them adds, keeps or saves.)
    function isCtrlMultiCommand(evt) {
        if (!evt) return false;
        // Use only event modifier state here to avoid sticky-key issues when
        // browser context menus swallow keyup events (e.g. Firefox Shift+RMB).
        return !!(evt.shiftKey || evt.ctrlKey || evt.metaKey ||
            (evt.getModifierState && (
                evt.getModifierState('Shift') ||
                evt.getModifierState('Control') ||
                evt.getModifierState('Meta')
            )));
    }

    // Split selected things across ctrl multi-points by proximity: each point
    // an equal share, the nearest pairs first (assign_nearest.js
    // assignNearestXY: by cells of a grid over the things).
    function _assignToNearestPoints(things, points, thingXY, pointXY, fillXY = null) {
        const n = things.length;
        if (points.length <= 1 || n === 0) return new Int32Array(n);
        const xs = new Float32Array(n), ys = new Float32Array(n), has = new Uint8Array(n);
        if (fillXY) fillXY(xs, ys, has);
        else for (let i = 0; i < n; i++) { const a = thingXY(things[i]); if (a) { xs[i] = a.x; ys[i] = a.y; has[i] = 1; } }
        return assignNearestXY(xs, ys, has, points.map(pointXY));
    }

    let _entityWorldXY = e => e ? { x: Number.isFinite(e.x) ? e.x : (e.gx * TILE + 16), y: Number.isFinite(e.y) ? e.y : (e.gy * TILE + 16) } : null;

    // A rally order: which point each building goes to (the nearest split, as
    // units'), then one setRallyMany a point with all of its buildings, as
    // tile keys (tkz: id_codec.js, ~1-2 bytes a building), at once. The page
    // only packs the buildings' tiles and positions (one typed pass over its
    // structure table); a big selection's split and encoding run on
    // assign_worker.js, whose answers come in click order (one worker, its
    // messages in order: a later click's rally, small ones too, goes after
    // them) and are queued as they come. The simulation applies each action
    // whole when it arrives (_rallySetTiles: column writes).
    const RALLY_ASYNC_MIN = 2048;
    let _rallyWorker = null, _rallyWorkerFailed = false, _rallySeq = 0;
    const _rallyJobs = new Map();
    function _rallyQueue(point, keys, tkz) {
        const a = { action: 'setRallyMany', tkz, targetX: point.x, targetY: point.y, targetUnitId: point.targetUnitId ?? null };
        // (Its tiles for this page's pending markers: not sent.)
        Object.defineProperty(a, '_keys', { value: keys, enumerable: false });
        queueAction(a);
    }
    function _rallyAnswer(job, tkz, keys) {
        if (job.generation !== _matchLoadGen || gameOver) return;
        // (One point for all: the selection's one cover, the tick its order goes in.)
        if (job.cover) _rallyCoverOpen = job.cover;
        try { for (let j = 0; j < tkz.length; j++) if (keys[j].length) _rallyQueue(job.points[j], keys[j], tkz[j]); }
        finally { if (job.cover) noteRallyCoverDone(); }
    }
    function _rallyWorkerGet() {
        if (_rallyWorker || _rallyWorkerFailed || typeof Worker === 'undefined') return _rallyWorker;
        try {
            _rallyWorker = new Worker('./src/sim/assign_worker.js?v=20261029-tkz');
            _rallyWorker.onmessage = ev => {
                const m = ev.data || {}, job = _rallyJobs.get(m.seq);
                if (!job) return;
                _rallyJobs.delete(m.seq);
                if (!m.tkz) { reportRuntimeError('rally assignment', new Error(m.error || 'Missing result')); return; }
                _rallyAnswer(job, m.tkz, m.keys);
            };
            _rallyWorker.onerror = err => {
                // (Its jobs are lost: done here instead, in order.)
                const jobs = [..._rallyJobs.values()];
                _rallyWorkerFailed = true; _rallyWorker = null; _rallyJobs.clear();
                reportRuntimeError('rally assignment', err);
                for (const job of jobs) { const r = rallyAssignTiles(job.keys, job.xs, job.ys, job.has, job.points); _rallyAnswer(job, r.tkz, r.keys); }
            };
        } catch (err) { _rallyWorkerFailed = true; _rallyWorker = null; }
        return _rallyWorker;
    }
    // (The buildings' tile keys and positions, from the page's structure
    // table beside the worker: no view getters.)
    function _rallyPack(list) {
        const n = list.length, T = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
        const keys = new Int32Array(n), xs = new Float32Array(n), ys = new Float32Array(n), has = new Uint8Array(n);
        let k = 0;
        for (let i = 0; i < n; i++) {
            const e = list[i];
            if (!e) continue;
            const s = T && e._kind !== undefined ? e._s : -1;
            let gx, gy, x, y;
            if (s >= 0) { gx = T.gx[s]; gy = T.gy[s]; x = T.x[s]; y = T.y[s]; }
            else { gx = e.gx; gy = e.gy; x = Number.isFinite(e.x) ? e.x : gx * TILE + 16; y = Number.isFinite(e.y) ? e.y : gy * TILE + 16; }
            if (!(gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H)) continue;
            keys[k] = gy * GRID_W + gx; xs[k] = x; ys[k] = y; has[k] = 1; k++;
        }
        return k === n ? { keys, xs, ys, has } : { keys: keys.slice(0, k), xs: xs.slice(0, k), ys: ys.slice(0, k), has: has.slice(0, k) };
    }
    function applyRallyTargets(selSpawners, targetX, targetY, appendToMultiRally, targetUnitId = null) {
        if (!selSpawners || selSpawners.length === 0) return;
        const pack = _rallyPack(selSpawners);
        if (_chainOfOthers(_multiRallyChainKeys, pack.keys)) multiRallyPoints = [];
        _multiRallyChainKeys = pack.keys;
        if (appendToMultiRally && multiRallyPoints.length > 0) {
            multiRallyPoints.push({ x: targetX, y: targetY, targetUnitId });
        } else {
            multiRallyPoints = [{ x: targetX, y: targetY, targetUnitId }];
        }
        if (multiRallyPoints.length === 0) multiRallyPoints = [{ x: targetX, y: targetY, targetUnitId }];
        const points = multiRallyPoints.map(p => ({ x: p.x, y: p.y, targetUnitId: p.targetUnitId ?? null }));
        const job = { seq: ++_rallySeq, generation: _matchLoadGen, points, cover: null, ...pack };
        // (One point: all the buildings' pending rally is that one, see
        // renderer.js noteRallyCover; a unit to follow keeps its own keys.)
        if (points.length === 1 && !points[0].targetUnitId && typeof noteRallyCover === 'function') {
            noteRallyCover(selSpawners, points[0].x, points[0].y);
            job.cover = _rallyCoverOpen; noteRallyCoverDone();
        }
        const W = (job.keys.length >= RALLY_ASYNC_MIN || _rallyJobs.size) ? _rallyWorkerGet() : null;
        if (W) {
            _rallyJobs.set(job.seq, job);
            // (Copies kept only while the worker may fail: not transferred then.)
            W.postMessage({ seq: job.seq, rally: true, keys: job.keys, xs: job.xs, ys: job.ys, has: job.has, points });
            return;
        }
        const r = rallyAssignTiles(job.keys, job.xs, job.ys, job.has, points);
        _rallyAnswer(job, r.tkz, r.keys);
    }

    function _findResearchRallyTargetNear(worldX, worldY, owner, radius = 48) {
        let gx = Math.floor(worldX / TILE), gy = Math.floor(worldY / TILE);
        let exact = getTileEntityRef(gx, gy);
        if (_isResearcherTargetBuilding(exact, owner, true)) return exact;
        let best = null;
        let bestDist = Infinity;
        for (let s of collectorSpawners) {
            if (!_isResearcherTargetBuilding(s, owner, true)) continue;
            if (!isTileVisible(s.gx, s.gy)) continue;
            let d = detHypot(s.x - worldX, s.y - worldY);
            if (d > radius || d >= bestDist) continue;
            bestDist = d;
            best = s;
        }
        return best;
    }

    function _findSalvagerRallyTargetNear(worldX, worldY, owner, radius = 22) {
        let best = null;
        let bestDist = Infinity;
        let consider = (item) => {
            if (!item || item.owner !== owner || !item.markedForSalvage) return;
            if (item.energy !== undefined && item.energy <= 0) return;
            if (!Number.isFinite(item.x) || !Number.isFinite(item.y)) return;
            let gx = Math.floor(item.x / TILE), gy = Math.floor(item.y / TILE);
            if (!isTileVisible(gx, gy)) return;
            let d = detHypot(item.x - worldX, item.y - worldY);
            if (d > radius || d >= bestDist) return;
            bestDist = d;
            best = item;
        };

        for (let t of towers) consider(t);
        for (let b of barracks) consider(b);
        for (let s of collectorSpawners) consider(s);
        for (let y = 0; y < GRID_H; y++) {
            for (let x = 0; x < GRID_W; x++) {
                let cell = grid[y][x];
                if (!cell || !cellItemGet(cell)) continue;
                consider(cellItemGet(cell));
            }
        }
        return best;
    }

    function _resolveSpawnerRallyPointForClick(spawner, worldX, worldY, clickedEnemyUnit = null) {
        if (!spawner) return { x: worldX, y: worldY, targetUnitId: null };

        let clickGx = Math.max(0, Math.min(GRID_W - 1, Math.floor(worldX / TILE)));
        let clickGy = Math.max(0, Math.min(GRID_H - 1, Math.floor(worldY / TILE)));
        if (!isGameplayTargetVisibleToPlayer(localPlayerId, clickGx, clickGy)) {
            return { x: worldX, y: worldY, targetUnitId: null };
        }

        if (clickedEnemyUnit && spawner.type === 'barrack') {
            return { x: clickedEnemyUnit.x, y: clickedEnemyUnit.y, targetUnitId: clickedEnemyUnit.id };
        }

        let anchor = null;
        let resourceCollectorCfg = _getResourceCollectorConfigForSpawnerType(spawner.type);
        if (resourceCollectorCfg) {
            let gather = _getResourceCollectorGatherTargetNear(worldX, worldY, localPlayerId, resourceCollectorCfg, 22);
            if (gather && gather.target) anchor = gather.target;
        } else if (spawner.type === 'builder_spawner') {
            anchor = _getBuilderWorkTargetNear(worldX, worldY, localPlayerId, 22, true);
        } else if (spawner.type === 'healer_spawner') {
            let gx = Math.floor(worldX / TILE), gy = Math.floor(worldY / TILE);
            let exact = getTileEntityRef(gx, gy);
            if (_isHealerQueueAnchorTarget(exact, localPlayerId)) anchor = exact;
            if (!anchor) anchor = _getHealerQueueTargetNear(worldX, worldY, localPlayerId, 48, false);
        } else if (spawner.type === 'research') {
            anchor = _findResearchRallyTargetNear(worldX, worldY, localPlayerId, 48);
        } else if (spawner.type === 'salvager') {
            anchor = _findSalvagerRallyTargetNear(worldX, worldY, localPlayerId, 22);
        }

        if (!anchor) anchor = findOwnRallyAnchorNear(worldX, worldY);
        if (anchor && Number.isFinite(anchor.x) && Number.isFinite(anchor.y)) {
            return { x: anchor.x, y: anchor.y, targetUnitId: null };
        }
        return { x: worldX, y: worldY, targetUnitId: null };
    }

    const RALLY_CAPABLE_TYPES = new Set(['barrack', 'spawner', 'astar_spawner', 'salvager', 'builder_spawner', 'healer_spawner', 'research']);
    function isRallyCapableEntity(ent) {
        // (A gone building's view stays in a big selection until it is compacted: hud.js selectionStructCompact.)
        if (!ent || ent.dead || ent.owner !== localPlayerId) return false;
        if (RALLY_CAPABLE_TYPES.has(ent.type)) return true;
        return Number.isFinite(ent.gx) && Number.isFinite(ent.gy) && ('rallyX' in ent) && ('rallyY' in ent);
    }

    // The selected buildings that rally and the own towers among them, found
    // once for a selection: a click is not a pass over thousands of buildings
    // (the rally order and the tower order both asked for it). What a
    // building is, and whose, does not change while it is selected; only the
    // towers' energy is read again.
    let _structSelection = { ents: null, len: -1, off: '', rally: [], towers: [] };
    function activeStructureSelection() {
        const S = _structSelection;
        let off = '';
        for (const key in activeSubGroups) if (activeSubGroups[key] === false) off += key + ';';
        if (!(S.ents === selectedEntities && S.len === selectedEntities.length && S.off === off)) {
            const active = getActiveEntities();
            S.rally = active.filter(isRallyCapableEntity);
            S.allTowers = active.filter(e => e instanceof Tower && !e.dead && e.owner === localPlayerId);
            S.ents = selectedEntities; S.len = selectedEntities.length; S.off = off;
        }
        S.towers = S.allTowers.filter(t => t.energy > 0);
        return S;
    }

    // A right click's marker at once, before the work of finding what it
    // orders (renderer.js noteOrderPing): a rally arrow when buildings that
    // rally are selected, a cross when own units are.
    function noteOrderClickPing(worldX, worldY, attackMove = false) {
        if (typeof noteOrderPing !== 'function') return;
        // (The first few of a selection tell what it is: no pass over it
        // before the marker is drawn.)
        let rally = false, own = false;
        for (let i = 0, n = Math.min(selectedEntities.length, 64); i < n && !rally; i++) rally = isRallyCapableEntity(selectedEntities[i]);
        for (let i = 0, n = Math.min(selectedUnits.length, 8); i < n && !own; i++) { const u = selectedUnits[i]; own = !!u && !u.dead && u.owner === localPlayerId; }
        if (rally) noteOrderPing(worldX, worldY, 'arrow', '#9aa');
        if (own) noteOrderPing(worldX, worldY, 'plus', attackMove ? '#f66' : '#4f4');
    }

    // A big selection's order (a pass over its units, buildings and ids: tens
    // of ms) goes after the click's marker has been shown: the click only
    // draws the marker (noteOrderClickPing), the order follows once the frame
    // with it is out (the next animation frame, then a task), still before
    // any other input is handled (flushDeferredOrders, from a capturing
    // listener on every key and press) and always within ~120 ms (a hidden
    // page has no frames). The simulation takes the order a few ticks after
    // the click anyway (the command lead).
    const ORDER_DEFER_MIN = 2000;
    const deferredOrders = [];
    function flushDeferredOrders() {
        while (deferredOrders.length) {
            const run = deferredOrders.shift();
            try { run(); } catch (err) { reportRuntimeError('order', err); }
        }
    }
    function deferOrderWork(run) {
        deferredOrders.push(run);
        if (deferredOrders.length > 1) return;
        requestAnimationFrame(() => setTimeout(flushDeferredOrders, 0));
        setTimeout(flushDeferredOrders, 120);
    }
    // (Not in the test harness: its clicks expect their orders at once.)
    const deferBigOrders = typeof requestAnimationFrame === 'function' && !/harness/.test(navigator.userAgent || '');
    for (const type of ['mousedown', 'pointerdown', 'keydown', 'touchstart']) document.addEventListener(type, flushDeferredOrders, true);

    function findOwnRallyAnchorNear(worldX, worldY) {
        // (Only the tiles a hit can reach: the click's and its neighbours', not
        // every barracks and spawner of the map.)
        let candidates = [];
        let cgx = Math.floor(worldX / TILE), cgy = Math.floor(worldY / TILE);
        for (let gy = cgy - 1; gy <= cgy + 1; gy++) for (let gx = cgx - 1; gx <= cgx + 1; gx++) {
            let b = getTileEntityRef(gx, gy);
            if (!b || !RALLY_CAPABLE_TYPES.has(b.type) || b.owner !== localPlayerId || b.energy <= 0 || b.underConstruction) continue;
            if (!isTileVisible(b.gx, b.gy)) continue;
            candidates.push({ ref: b, x: b.x, y: b.y, hitShape: { kind: 'rect', hw: 14, hh: 14 }, hitRadius: 20, hitZ: 20 });
        }
        let hit = pickNearestHitCandidate(candidates, worldX, worldY);
        return hit ? hit.ref : null;
    }

    function getUnitClickShape(u) {
        if (!u) return { kind: 'circle', r: 0 };
        let r = Math.max(0, Number(u.r) || 0);
        let vis = u.vis || 'circle';
        if (vis === 'rect') {
            return { kind: 'rect', hw: r, hh: r * 0.7 };
        }
        if (vis === 'mole') {
            return { kind: 'ellipse', rx: r * 0.8, ry: r * 1.1 };
        }
        return { kind: 'circle', r };
    }

    function isPointInsideCandidate(c, dx, dy) {
        if (!c || !c.hitShape) return false;
        let s = c.hitShape;
        if (s.kind === 'rect') {
            let hw = Math.max(0, Number(s.hw) || 0);
            let hh = Math.max(0, Number(s.hh) || 0);
            return Math.abs(dx) <= hw && Math.abs(dy) <= hh;
        }
        if (s.kind === 'ellipse') {
            let rx = Math.max(0.001, Number(s.rx) || 0.001);
            let ry = Math.max(0.001, Number(s.ry) || 0.001);
            let nx = dx / rx, ny = dy / ry;
            return (nx * nx + ny * ny) <= 1;
        }
        let r = Math.max(0, Number(s.r) || 0);
        return (dx * dx + dy * dy) <= (r * r);
    }

    function pick3DHitCandidate(candidates, screenX, screenY) {
        if (!renderer3dInstance || typeof renderer3dInstance.pickRenderedSource !== 'function') return null;
        let bySource = new Map(candidates.map(candidate => [candidate.ref, candidate]));
        let source = renderer3dInstance.pickRenderedSource(screenX, screenY, bySource);
        return bySource.get(source) || null;
    }

    function pickNearestHitCandidate(candidates, worldX, worldY, screenX = NaN, screenY = NaN) {
        if (renderDimensionMode === '3d' && Number.isFinite(screenX) && Number.isFinite(screenY)) {
            return pick3DHitCandidate(candidates, screenX, screenY);
        }
        let bestPointHit = null;
        let bestPointZ = -Infinity;
        let bestPointD2 = Infinity;

        let bestFallback = null;
        let bestFallbackD2 = Infinity;
        for (let c of candidates) {
            if (!c) continue;
            let cx = Number(c.x), cy = Number(c.y), hr = Number(c.hitRadius);
            if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
            let dx = cx - worldX, dy = cy - worldY;
            let d2 = dx * dx + dy * dy;

            // Precise shape hit takes priority, with draw-order style tie-break.
            if (isPointInsideCandidate(c, dx, dy)) {
                let z = Number.isFinite(c.hitZ) ? c.hitZ : 0;
                if (z > bestPointZ || (z === bestPointZ && d2 < bestPointD2)) {
                    bestPointHit = c;
                    bestPointZ = z;
                    bestPointD2 = d2;
                }
            }

            // Fallback: nearest candidate still inside permissive click radius.
            if (Number.isFinite(hr) && hr > 0 && d2 <= hr * hr && d2 < bestFallbackD2) {
                bestFallback = c;
                bestFallbackD2 = d2;
            }
        }
        return bestPointHit || bestFallback;
    }

    // Units within `reach` px of a point (own ones or the others'), from the
    // frame's columns: a click's candidates (every unit's view, twice a
    // click, cost tens of ms at 200k units). Without a frame: every unit.
    const CLICK_UNIT_REACH = TILE * 4;
    // The frame's list positions (k: F.order[k] its slot, units[k] its view)
    // in the render buckets' cells over a world box (presentation_worker.js
    // buildRenderBuckets: cells of 16 tiles, chained by list position),
    // ascending; null without buckets. (A click or a box looks at the cells
    // under it, not at every unit: a pass over millions per input.)
    let _frameCellPos = new Int32Array(1024);
    function _frameListInBox(F, x0, y0, x1, y1) {
        const B = F && F.renderBuckets;
        if (!B || !B.head || !B.next || !(B.columns > 0)) return null;
        const cell = 16 * (B.tile || TILE), cols = B.columns, rows = B.rows, head = B.head, next = B.next;
        // (A cell more around: a frame's drawn positions may have moved off
        // the cell its buckets put them in.)
        const cx0 = Math.max(0, Math.floor(x0 / cell) - 1), cx1 = Math.min(cols - 1, Math.floor(x1 / cell) + 1);
        const cy0 = Math.max(0, Math.floor(y0 / cell) - 1), cy1 = Math.min(rows - 1, Math.floor(y1 / cell) + 1);
        let out = _frameCellPos, m = 0;
        for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
            for (let k = head[cy * cols + cx]; k >= 0; k = next[k]) {
                if (m >= out.length) { const g = new Int32Array(out.length * 2); g.set(out); out = _frameCellPos = g; }
                out[m++] = k;
            }
        }
        const list = out.subarray(0, m);
        list.sort();
        return list;
    }
    function _unitsNearPoint(x, y, reach, own) {
        const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
        if (!F) return units;
        // (The views of the near ones only, by slot: units[k] filled the page's whole list, a view made for every unit,
        // ~200 ms at the first click in a 200k battle, 2026-11-23.)
        const out = [], ord = F.order, X = F.x, Y = F.y, O = F.owner, n = F.count, me = localPlayerId;
        const near = (k) => {
            const s = ord[k];
            if ((O[s] === me) !== own) return;
            const dx = X[s] - x, dy = Y[s] - y;
            if (dx > reach || dx < -reach || dy > reach || dy < -reach) return;
            const v = pageSlotView(s);
            if (v !== undefined) out.push(v);
        };
        const cells = _frameListInBox(F, x - reach, y - reach, x + reach, y + reach);
        if (cells) { for (let i = 0; i < cells.length; i++) if (cells[i] < n) near(cells[i]); }
        else for (let k = 0; k < n; k++) near(k);
        return out;
    }
    // This player's live units inside a world box, on tiles it sees: a box
    // selection, from the frame's columns (through every unit's view the
    // release of a box over 300k units took ~150 ms). Without a frame: the
    // units' own fields.
    let _boxUnitSlots = new Int32Array(0), _boxUnitSlotCount = 0, _boxUnitSlotsFor = null;
    function _ownUnitsInBox(sx, sy, ex, ey) {
        const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
        const out = [];
        if (!F) {
            for (let u of units) {
                if (u.owner !== localPlayerId || u.dead) continue;
                if (!isTileVisible(Math.floor(u.x / TILE), Math.floor(u.y / TILE))) continue;
                if (u.x >= sx && u.x <= ex && u.y >= sy && u.y <= ey) out.push(u);
            }
            return out;
        }
        // (Slot by slot: the columns read in memory order, ~3x faster than
        // in the list's order; the selection is then in slot order. Their
        // slots are kept for the selection's index: selectionIndexAdopt.)
        const X = F.x, Y = F.y, O = F.owner, ID = F.id, n = F.n, me = localPlayerId, full = fullVisibility, it = 1 / TILE;
        let slots = _boxUnitSlots;
        if (slots.length < n) slots = _boxUnitSlots = new Int32Array(Math.max(1024, Math.ceil(n * 1.25)));
        let c = 0;
        // (The cells under the box when the frame has buckets: their slots,
        // sorted, so the selection is in slot order as from the pass. A box
        // over much of the map: the pass, no gathering and two sorts of
        // millions of entries, ~0.5 s for a whole 4M-unit map.)
        const B = F.renderBuckets, cellPx = B && B.columns > 0 ? 16 * (B.tile || TILE) : 0;
        const boxCells = cellPx ? (Math.floor(ex / cellPx) - Math.floor(sx / cellPx) + 3) * (Math.floor(ey / cellPx) - Math.floor(sy / cellPx) + 3) : 0;
        const cells = cellPx && boxCells * 4 < B.columns * B.rows ? _frameListInBox(F, sx, sy, ex, ey) : null;
        if (cells) {
            const ord = F.order;
            let m = 0;
            for (let i = 0; i < cells.length; i++) { const sl = ord[cells[i]]; if (sl >= 0 && sl < n) cells[m++] = sl; }
            const sl = cells.subarray(0, m);
            sl.sort();
            for (let i = 0; i < m; i++) {
                const s = sl[i];
                if (O[s] !== me || ID[s] < 0) continue;
                const x = X[s], y = Y[s];
                if (x < sx || x > ex || y < sy || y > ey) continue;
                if (!full && !isTileVisible(Math.floor(x * it), Math.floor(y * it))) continue;
                const u = pageSlotView(s);
                if (u) { out.push(u); slots[c++] = s; }
            }
        } else for (let s = 0; s < n; s++) {
            if (O[s] !== me || ID[s] < 0) continue;
            const x = X[s], y = Y[s];
            if (x < sx || x > ex || y < sy || y > ey) continue;
            if (!full && !isTileVisible(Math.floor(x * it), Math.floor(y * it))) continue;
            // (A slot with an id holds a live unit's view: the view itself
            // is not read.)
            const u = pageSlotView(s);
            if (u) { out.push(u); slots[c++] = s; }
        }
        _boxUnitSlotCount = c; _boxUnitSlotsFor = out;
        return out;
    }
    const CLICK_STRUCT_REACH_3D = 4, CLICK_STRUCT_REACH_2D = 2;
    // (A structure's kind for picking: a frame view's table kind, else its class.)
    function _clickStructKind(e) {
        if (e._kind !== undefined) return e._kind === 0 ? 'tower' : e._kind === 1 ? 'barrack' : e._kind === 2 ? 'spawner' : null;
        return e instanceof Tower ? 'tower' : e instanceof Barrack ? 'barrack' : isSpawnerEntity(e) ? 'spawner' : null;
    }
    function collectEnemyClickTargetCandidates(worldX, worldY, includeUnits = true) {
        let out = [];
        if (includeUnits) {
            for (let u of _unitsNearPoint(worldX, worldY, CLICK_UNIT_REACH, false)) {
                if (u.owner === localPlayerId || u.dead) continue;
                let ugx = Math.floor(u.x / TILE), ugy = Math.floor(u.y / TILE);
                if (!isGameplayTargetVisibleToPlayer(localPlayerId, ugx, ugy)) continue;
                out.push({
                    kind: 'unit',
                    ref: u,
                    x: u.x,
                    y: u.y,
                    hitShape: getUnitClickShape(u),
                    hitRadius: (Number(u.r) || 0) + 10,
                    hitZ: 30,
                });
            }
        }
        // Structures by their tiles within a few of the click's ground point
        // (a tall one drawn over the point stands at most ~2 tiles behind it
        // at the 3D camera's pitch): every enemy building of the map, an
        // object each, was a right click's cost at a hundred thousand.
        const reach = renderDimensionMode === '3d' ? CLICK_STRUCT_REACH_3D : CLICK_STRUCT_REACH_2D;
        const cgx = Math.floor(worldX / TILE), cgy = Math.floor(worldY / TILE);
        for (let gy = Math.max(0, cgy - reach); gy <= Math.min(GRID_H - 1, cgy + reach); gy++) for (let gx = Math.max(0, cgx - reach); gx <= Math.min(GRID_W - 1, cgx + reach); gx++) {
            const e = getTileEntityRef(gx, gy);
            if (!e || e.gx !== gx || e.gy !== gy || e.owner === localPlayerId || !(e.energy > 0)) continue;
            const kind = _clickStructKind(e);
            if (!kind || !isGameplayTargetVisibleToPlayer(localPlayerId, gx, gy)) continue;
            out.push(kind === 'tower' ? { kind, ref: e, x: e.x, y: e.y, hitShape: { kind: 'rect', hw: 15, hh: 15 }, hitRadius: 20, hitZ: 20 }
                : { kind, ref: e, x: e.x, y: e.y, hitShape: { kind: 'rect', hw: 14, hh: 14 }, hitRadius: 20, hitZ: 20 });
        }
        let addEnemyFloorItem = (cell, gx, gy) => {
            if (cell && cellItemGet(cell) && cellItemGet(cell).energy > 0 && cellOwner[(cell) - 1] !== localPlayerId && isGameplayTargetVisibleToPlayer(localPlayerId, gx, gy)) {
                out.push({
                    kind: 'item',
                    ref: cellItemGet(cell),
                    x: gx * TILE + TILE * 0.5,
                    y: gy * TILE + TILE * 0.5,
                    hitShape: { kind: 'rect', hw: 14, hh: 14 },
                    hitRadius: 20,
                    hitZ: 10,
                    gx,
                    gy,
                });
            }
        };
        let clickGx = Math.floor(worldX / TILE), clickGy = Math.floor(worldY / TILE);
        if (renderDimensionMode === '3d') {
            // (The same few tiles: every visible tile was a million at a zoomed-out view.)
            for (let gy = Math.max(0, clickGy - reach); gy <= Math.min(GRID_H - 1, clickGy + reach); gy++) {
                for (let gx = Math.max(0, clickGx - reach); gx <= Math.min(GRID_W - 1, clickGx + reach); gx++) addEnemyFloorItem(grid[gy] && grid[gy][gx], gx, gy);
            }
        } else if (clickGx >= 0 && clickGx < GRID_W && clickGy >= 0 && clickGy < GRID_H) {
            addEnemyFloorItem(grid[clickGy][clickGx], clickGx, clickGy);
        }
        return out;
    }

    function findNearestOwnedSelectableClickTarget(worldX, worldY, screenX = NaN, screenY = NaN) {
        let candidates = [];
        for (let u of _unitsNearPoint(worldX, worldY, CLICK_UNIT_REACH, true)) {
            if (u.owner !== localPlayerId || u.dead) continue;
            let ugx = Math.floor(u.x / TILE), ugy = Math.floor(u.y / TILE);
            if (!isTileVisible(ugx, ugy)) continue;
            candidates.push({
                kind: 'unit',
                ref: u,
                x: u.x,
                y: u.y,
                hitShape: getUnitClickShape(u),
                hitRadius: (Number(u.r) || 0) + 8,
                hitZ: 30,
            });
        }
        // Structures by their tiles within a few of the click's ground point,
        // as for the enemy's (every own building of the map, an object each,
        // and in 3D every visible tile, were a click's cost: 2026-11-23).
        const reach = renderDimensionMode === '3d' ? CLICK_STRUCT_REACH_3D : CLICK_STRUCT_REACH_2D;
        const cgx = Math.floor(worldX / TILE), cgy = Math.floor(worldY / TILE);
        const gy0 = Math.max(0, cgy - reach), gy1 = Math.min(GRID_H - 1, cgy + reach), gx0 = Math.max(0, cgx - reach), gx1 = Math.min(GRID_W - 1, cgx + reach);
        for (let ty = gy0; ty <= gy1; ty++) for (let tx = gx0; tx <= gx1; tx++) {
            const e = getTileEntityRef(tx, ty);
            if (!e || e.gx !== tx || e.gy !== ty || e.owner !== localPlayerId || !(e.energy > 0)) continue;
            const kind = _clickStructKind(e);
            if (!kind || !isTileVisible(tx, ty)) continue;
            candidates.push(kind === 'tower' ? { kind: 'entity', ref: e, x: e.x, y: e.y, hitShape: { kind: 'rect', hw: 15, hh: 15 }, hitRadius: 20, hitZ: 20 }
                : { kind: 'entity', ref: e, x: e.x, y: e.y, hitShape: { kind: 'rect', hw: 14, hh: 14 }, hitRadius: 20, hitZ: 20 });
        }
        let addOwnedFloorItem = (cell, gx, gy) => {
            if (cellItemGet(cell) && cellOwner[(cell) - 1] === localPlayerId) {
                candidates.push({
                    kind: 'entity',
                    ref: cellItemGet(cell),
                    x: gx * TILE + TILE * 0.5,
                    y: gy * TILE + TILE * 0.5,
                    hitShape: { kind: 'rect', hw: 14, hh: 14 },
                    hitRadius: 20,
                    hitZ: 10,
                    post: () => { cellItemGet(cell)._gx = gx; cellItemGet(cell)._gy = gy; cellItemGet(cell)._cell = cell; }
                });
            }
        };
        let gx = Math.floor(worldX / TILE), gy = Math.floor(worldY / TILE);
        if (renderDimensionMode === '3d') {
            for (let scanGy = gy0; scanGy <= gy1; scanGy++) {
                for (let scanGx = gx0; scanGx <= gx1; scanGx++) {
                    if (!isTileVisible(scanGx, scanGy)) continue;
                    let cell = grid[scanGy] && grid[scanGy][scanGx];
                    if (cell) addOwnedFloorItem(cell, scanGx, scanGy);
                }
            }
        } else if (gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H && isTileVisible(gx, gy)) {
            addOwnedFloorItem(grid[gy][gx], gx, gy);
        }
        for (let m of goldMines) {
            if (!isTileVisible(m.gx, m.gy)) continue;
            candidates.push({
                kind: 'entity',
                ref: m,
                x: m.x,
                y: m.y,
                hitShape: { kind: 'circle', r: 12 },
                hitRadius: 20,
                hitZ: 5,
                pick3DKind: 'mine',
                post: () => { m._isGoldMine = true; }
            });
        }
        for (let m of astarMines) {
            if (!isTileVisible(m.gx, m.gy)) continue;
            candidates.push({
                kind: 'entity',
                ref: m,
                x: m.x,
                y: m.y,
                hitShape: { kind: 'circle', r: 12 },
                hitRadius: 20,
                hitZ: 5,
                pick3DKind: 'mine',
                post: () => { m._isAstarMine = true; }
            });
        }
        return pickNearestHitCandidate(candidates, worldX, worldY, screenX, screenY);
    }

    function createCurrentViewPointTester() {
        if (
            renderDimensionMode === '3d' &&
            renderer3dInstance &&
            typeof renderer3dInstance.buildViewProjection === 'function' &&
            typeof renderer3dInstance.projectWorldToScreenDetailed === 'function'
        ) {
            renderer3dInstance.buildViewProjection(get3DProjectionSnapshot());
            let viewportWidth = Math.max(1, Number(renderer3dInstance.cssWidth) || viewW || 1);
            let viewportHeight = Math.max(1, Number(renderer3dInstance.cssHeight) || viewH || 1);
            return (x, y, pad = 0, lift = 0.12) => {
                if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
                let tileX = x / TILE;
                let tileY = y / TILE;
                let projected = renderer3dInstance.projectWorldToScreenDetailed(tileX, lift, tileY);
                if (!projected || !Number.isFinite(projected.x) || !Number.isFinite(projected.y) ||
                    !Number.isFinite(projected.ndcZ) || projected.ndcZ < -1 || projected.ndcZ > 1) return false;
                let screenPad = 0;
                if (pad > 0 && typeof renderer3dInstance.getScreenPixelsPerTile === 'function') {
                    screenPad = renderer3dInstance.getScreenPixelsPerTile(tileX, lift, tileY) * pad / TILE;
                }
                return projected.x >= -screenPad && projected.x <= viewportWidth + screenPad &&
                    projected.y >= -screenPad && projected.y <= viewportHeight + screenPad;
            };
        }

        let worldViewW = viewW / camera.zoom;
        let worldViewH = viewH / camera.zoom;
        return (x, y, pad = 0) => Number.isFinite(x) && Number.isFinite(y) &&
            x >= camera.x - pad && x <= camera.x + worldViewW + pad &&
            y >= camera.y - pad && y <= camera.y + worldViewH + pad;
    }

    function getVisibleSameTypeUnits(sampleUnit) {
        if (!sampleUnit) return [];
        let typeKey = sampleUnit.unitType;
        let out = [];
        let isPointInView = createCurrentViewPointTester();
        for (let u of units) {
            if (!u || u.dead || u.owner !== localPlayerId) continue;
            if (u.unitType !== typeKey) continue;
            let ugx = Math.floor(u.x / TILE), ugy = Math.floor(u.y / TILE);
            if (!isTileVisible(ugx, ugy)) continue;
            if (!isPointInView(u.x, u.y, Math.max(4, Number(u.r) || 0), 0.28)) continue;
            out.push(u);
        }
        return out;
    }

    function getVisibleSameTypeEntities(sampleEntity) {
        if (!sampleEntity) return [];
        let out = [];
        let isPointInView = createCurrentViewPointTester();

        if (sampleEntity._isGoldMine) {
            for (let m of goldMines) {
                if (!m || !isTileVisible(m.gx, m.gy)) continue;
                if (!isPointInView(m.x, m.y, 12, 0.08)) continue;
                m._isGoldMine = true;
                out.push(m);
            }
            return out;
        }

        if (sampleEntity._isAstarMine) {
            for (let m of astarMines) {
                if (!m || !isTileVisible(m.gx, m.gy)) continue;
                if (!isPointInView(m.x, m.y, 12, 0.08)) continue;
                m._isAstarMine = true;
                out.push(m);
            }
            return out;
        }

        if (barracks.includes(sampleEntity)) {
            for (let b of barracks) {
                if (!b || b.energy <= 0 || b.owner !== localPlayerId) continue;
                if (b.unitType !== sampleEntity.unitType) continue;
                if (!isTileVisible(b.gx, b.gy)) continue;
                if (!isPointInView(b.x, b.y, 14, 0.12)) continue;
                out.push(b);
            }
            return out;
        }

        if (towers.includes(sampleEntity)) {
            for (let t of towers) {
                if (!t || t.energy <= 0 || t.owner !== localPlayerId) continue;
                if (t.type !== sampleEntity.type) continue;
                if (!isTileVisible(t.gx, t.gy)) continue;
                if (!isPointInView(t.x, t.y, 15, 0.18)) continue;
                out.push(t);
            }
            return out;
        }

        if (collectorSpawners.includes(sampleEntity)) {
            for (let s of collectorSpawners) {
                if (!s || s.energy <= 0 || s.owner !== localPlayerId) continue;
                if (s.type !== sampleEntity.type) continue;
                if (!isTileVisible(s.gx, s.gy)) continue;
                if (!isPointInView(s.x, s.y, 14, 0.14)) continue;
                out.push(s);
            }
            return out;
        }

        let sampleType = sampleEntity.type;
        for (let item of getCellItemsRowMajor()) {
            let gx = item.gx, gy = item.gy;
            let cell = grid[gy] && grid[gy][gx];
            if (!cell || cellItemGet(cell) !== item || cellOwner[(cell) - 1] !== localPlayerId || item.energy <= 0) continue;
            if (item.type !== sampleType || !isTileVisible(gx, gy)) continue;
            if (!isPointInView(gx * TILE + TILE * 0.5, gy * TILE + TILE * 0.5, 14, 0.08)) continue;
            item._gx = gx; item._gy = gy; item._cell = cell;
            out.push(item);
        }
        return out;
    }

    function toggleVisibleSameTypeSelectionFromHit(hit) {
        if (!hit || !hit.ref) return;

        if (hit.kind === 'unit') {
            let group = getVisibleSameTypeUnits(hit.ref);
            if (group.length <= 0) return;
            let isSelected = selectedUnits.includes(hit.ref);
            if (isSelected) {
                let groupSet = new Set(group);
                selectedUnits = selectedUnits.filter(u => !groupSet.has(u));
            } else {
                let selected = new Set(selectedUnits);
                for (let u of group) {
                    if (!selected.has(u)) { selectedUnits.push(u); selected.add(u); }
                }
            }
            return;
        }

        if (hit.kind === 'entity') {
            let group = getVisibleSameTypeEntities(hit.ref);
            if (group.length <= 0) return;
            let isSelected = selectedEntities.includes(hit.ref);
            if (isSelected) {
                let groupSet = new Set(group);
                selectedEntities = selectedEntities.filter(ent => !groupSet.has(ent));
            } else {
                let selected = new Set(selectedEntities);
                for (let ent of group) {
                    if (!selected.has(ent)) { selectedEntities.push(ent); selected.add(ent); }
                }
            }
        }
    }

    function findEnemyUnitNear(worldX, worldY, screenX = NaN, screenY = NaN) {
        let cands = collectEnemyClickTargetCandidates(worldX, worldY, true)
            .filter(c => c.kind === 'unit');
        let best = pickNearestHitCandidate(cands, worldX, worldY, screenX, screenY);
        return best ? best.ref : null;
    }

    // The multi-point split's worker (lazily; null without workers).
    const ASSIGN_ASYNC_MIN = 2000;
    let _assignWorker = null, _assignSeq = 0, _assignPending = null, _assignWorkerFailed = false;
    // (A chain's last split sent: its id list (the selection's array), a point per unit, the points then. A chain of
    // Control / Shift clicks re-splits every selected unit at each click (12 clicks of 88k units: 12 whole re-orders
    // in ~1.5 s, steps +10-20 ms each, perf fuzz order.chain 2026-11-18); a click sends only the units whose point
    // changed.)
    let _assignChain = null;
    // (It stays installed: worker.js _queueLocalAction tests the hook once and calls it for each group of an
    // orderMany, so a hook that took itself away made the next group's call throw (perf fuzz 2026-11-18, seed 4242).
    // A later split replaces it.)
    function _assignChainDrop() { _assignChain = null; }
    function _assignWorkerGet() {
        if (_assignWorker || _assignWorkerFailed) return _assignWorker;
        try {
            _assignWorker = new Worker('./src/sim/assign_worker.js?v=20261118-chain');
            _assignWorker.onmessage = ev => {
                const m = ev.data || {}, P = _assignPending;
                if (!P || m.seq !== P.seq) return;
                _assignPending = null;
                localUnitOrderHook = null;
                if (!m.buckets) { console.error('[assign worker]', m.error); return; }
                // (Units ordered since the click: theirs is the later order.)
                const later = P.later.length ? new Set(P.later.flat()) : null;
                // (Each point's ids, split there: an array each for the actions. In a chain only the units whose
                // point changed since the last split sent (the worker's diff against P.prev): the rest keep that
                // order, to the same point.)
                const groups = [];
                for (let i = 0; i < m.buckets.length; i++) {
                    let ids = Array.from(m.buckets[i]);
                    if (later) ids = ids.filter(id => !later.has(id));
                    if (ids.length === 0) continue;
                    groups.push({ unitIds: ids, targetX: P.points[i].x, targetY: P.points[i].y });
                }
                // (The chain's split as sent: the next click's diff. Units ordered otherwise meanwhile: unknown, sent again.)
                if (m.pick) {
                    if (later) { const ids = P.ids; for (let i = 0; i < ids.length; i++) if (later.has(ids[i])) m.pick[i] = -1; }
                    _assignChain = { ids: P.ids, pick: m.pick, n: P.n, points: P.points.length };
                }
                if (groups.length) queueAction({ action: 'orderMany', mode: P.actionName, groups });
                // (Any other unit order before the chain's next click: the chain's split is not what was sent last.)
                if (_assignChain) localUnitOrderHook = _assignChainDrop;
            };
            _assignWorker.onerror = () => { _assignWorkerFailed = true; _assignWorker = null; };
        } catch (err) { _assignWorkerFailed = true; _assignWorker = null; }
        return _assignWorker;
    }
    const _assignSlotCache = { ids: null, slots: new Int32Array(0) };
    function applyUnitCommandTargets(unitIds, targetX, targetY, appendToMultiPoints, actionName = 'move', unitObjs = null) {
        if (!unitIds || unitIds.length === 0) return;
        if (_chainOfOthers(_multiUnitChainIds, unitIds)) multiUnitCommandPoints = [];
        _multiUnitChainIds = unitIds; _multiUnitChainAttack = actionName === 'attackMove';
        if (appendToMultiPoints && multiUnitCommandPoints.length > 0) {
            multiUnitCommandPoints.push({ x: targetX, y: targetY });
        } else {
            multiUnitCommandPoints = [{ x: targetX, y: targetY }];
        }
        if (multiUnitCommandPoints.length === 0) multiUnitCommandPoints = [{ x: targetX, y: targetY }];

        // One point: all of them, in their order (no pass over the ids; a
        // long list is only encoded for the wire, never changed).
        if (multiUnitCommandPoints.length === 1) {
            queueAction({ action: actionName, unitIds: unitIds.length >= 64 ? unitIds : unitIds.slice(), targetX: multiUnitCommandPoints[0].x, targetY: multiUnitCommandPoints[0].y });
            // (A chain's first click: every unit at point 0, the next click's diff.)
            _assignChain = unitIds.length >= ASSIGN_ASYNC_MIN ? { ids: Int32Array.from(unitIds), pick: new Int32Array(unitIds.length), n: unitIds.length, points: 1 } : null;
            if (_assignChain) localUnitOrderHook = _assignChainDrop;
            return;
        }
        // The units' positions by their ids: beside the worker from the frame's
        // columns (its id map is an array; no view getters, no object a unit),
        // else from the units. (Not from a list of views: in a fight the ids
        // and the views of a selection differ by the dead, and a million
        // units took the slow way, a map look-up and an object each.)
        const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
        const n = unitIds.length, xs = new Float32Array(n), ys = new Float32Array(n), has = new Uint8Array(n);
        if (F && typeof _pageUnitsById !== 'undefined') {
            const PU = _pageUnitsById, FID = F.id, FX = F.x, FY = F.y, IDS = typeof _pageIdSlot !== 'undefined' ? _pageIdSlot : null;
            // (Each id's frame slot kept for this id list (the selection's, the same array click after click of a
            // chain): the frame's id column confirms it, a Map look-up only for a unit whose slot changed. Was a
            // look-up a unit a click: ~15 ms of this thread a shift-click with 170k selected, perf fuzz 2026-11-16.)
            let SL = _assignSlotCache.ids === unitIds && _assignSlotCache.slots.length === n ? _assignSlotCache.slots : null;
            if (!SL) { SL = new Int32Array(n).fill(-1); _assignSlotCache.ids = unitIds; _assignSlotCache.slots = SL; }
            for (let i = 0; i < n; i++) {
                const id = unitIds[i];
                let s = SL[i];
                if (s >= 0 && s < FID.length && FID[s] === id) { xs[i] = FX[s]; ys[i] = FY[s]; has[i] = 1; continue; }
                // (The id's slot from the id column, no view: PU.get makes a page view for a unit without one, ~69 ms
                // the first multi-point click with 150k selected, perf fuzz 2026-11-23.)
                s = IDS && id >= 0 && id < IDS.length ? IDS[id] : -1;
                if (s >= 0 && s < FID.length && FID[s] === id) { SL[i] = s; xs[i] = FX[s]; ys[i] = FY[s]; has[i] = 1; continue; }
                const u = PU.get(id);
                s = u ? u._s : -1;
                if (s >= 0 && FID[s] === id) { SL[i] = s; xs[i] = FX[s]; ys[i] = FY[s]; has[i] = 1; }
                else if (u) { SL[i] = -1; const a = _entityWorldXY(u); if (a) { xs[i] = a.x; ys[i] = a.y; has[i] = 1; } }
            }
        } else {
            // (The kept id map: no map of every unit per click.)
            const unitById = typeof _unitByIdMap === 'function' ? _unitByIdMap() : new Map(units.map(u => [u.id, u]));
            for (let i = 0; i < n; i++) { const u = unitById.get(unitIds[i]); if (u) { xs[i] = u.x; ys[i] = u.y; has[i] = 1; } }
        }
        const points = multiUnitCommandPoints.map(p => ({ x: p.x, y: p.y }));
        // A big split runs on a worker (assign_worker.js), the ids split by
        // point there too; the orders go when the answer comes (a later
        // click's answer replaces an earlier one's).
        if (n >= ASSIGN_ASYNC_MIN && _assignWorkerGet()) {
            const seq = ++_assignSeq, ids = Int32Array.from(unitIds);
            // (The same chain: the same selection array and count, points appended to the last split's.)
            // (The last split's ids and points go with it, copied: the worker matches them to these ids by id (the
            // selection's id array is made anew at every selection change, a death in a battle, in slot order). On
            // this thread the match was ~22 ms a click with 209k selected, perf fuzz 2026-11-18.)
            const C = _assignChain, same = appendToMultiPoints && C && C.points < points.length && C.points >= 1;
            const prevIds = same ? C.ids.slice() : null, prevPick = same ? C.pick.slice() : null;
            if (!same) _assignChain = null;
            const pending = _assignPending = { seq, points, actionName, later: [], ids: ids.slice(), unitIds, n };
            localUnitOrderHook = a => { if (_assignPending === pending) pending.later.push(a.unitIds); };
            const tr = [xs.buffer, ys.buffer, has.buffer, ids.buffer];
            if (same) tr.push(prevIds.buffer, prevPick.buffer);
            _assignWorker.postMessage({ seq, xs, ys, has, points, ids, prevIds, prevPick }, tr);
            return;
        }
        _assignChain = null;
        const pick = assignNearestXY(xs, ys, has, points);
        const buckets = Array.from({ length: points.length }, () => []);
        for (let i = 0; i < n; i++) buckets[pick[i]].push(unitIds[i]);

        const groups = [];
        for (let i = 0; i < buckets.length; i++) {
            if (buckets[i].length === 0) continue;
            let rp = multiUnitCommandPoints[i];
            groups.push({ unitIds: buckets[i], targetX: rp.x, targetY: rp.y });
        }
        if (groups.length) queueAction({ action: 'orderMany', mode: actionName, groups });
    }

    function applyTowerTargetAssignments(selTowers, targetSpec, appendToMultiTargets) {
        if (!selTowers || selTowers.length === 0 || !targetSpec) return;
        if (appendToMultiTargets && multiTowerTargetPoints.length > 0) {
            multiTowerTargetPoints.push({ ...targetSpec });
        } else {
            multiTowerTargetPoints = [{ ...targetSpec }];
        }
        if (multiTowerTargetPoints.length === 0) multiTowerTargetPoints = [{ ...targetSpec }];

        let buckets = Array.from({ length: multiTowerTargetPoints.length }, () => []);
        let targetXY = spec => spec.type === 'unit' ? _entityWorldXY(getUnitById(spec.id))
            : (Number.isFinite(spec.gx) ? { x: spec.gx * TILE + 16, y: spec.gy * TILE + 16 } : null);
        let pick = _assignToNearestPoints(selTowers, multiTowerTargetPoints, _entityWorldXY, targetXY);
        for (let i = 0; i < selTowers.length; i++) buckets[pick[i]].push(selTowers[i]);

        for (let i = 0; i < buckets.length; i++) {
            if (buckets[i].length === 0) continue;
            let target = multiTowerTargetPoints[i];
            let towerCoords = buckets[i].map(t => ({ gx: t.gx, gy: t.gy }));
            queueAction({ action: 'towerTarget', towerCoords, target });
        }
    }

    function applyWorkerAssignTargets(workerUnits, targetType, targetGx, targetGy, appendToMultiTargets) {
        if (!workerUnits || workerUnits.length === 0) return;
        let multiTargets = targetType === 'build'
            ? multiBuilderAssignTargets
            : _isCollectorGatherTargetType(targetType)
                ? multiCollectorAssignTargets
                : (targetType === 'research')
                    ? multiResearcherAssignTargets
                    : multiHealerAssignTargets;
        if (appendToMultiTargets && multiTargets.length > 0) {
            multiTargets.push({ targetType, targetGx, targetGy });
        } else {
            multiTargets.length = 0;
            multiTargets.push({ targetType, targetGx, targetGy });
        }
        if (multiTargets.length === 0) multiTargets.push({ targetType, targetGx, targetGy });

        let unitIds = workerUnits.map(u => u.id);
        let buckets = Array.from({ length: multiTargets.length }, () => []);
        let pick = _assignToNearestPoints(workerUnits, multiTargets, _entityWorldXY,
            t => ({ x: t.targetGx * TILE + 16, y: t.targetGy * TILE + 16 }));
        for (let i = 0; i < unitIds.length; i++) {
            buckets[pick[i]].push(unitIds[i]);
        }

        const groups = [];
        for (let i = 0; i < buckets.length; i++) {
            if (buckets[i].length === 0) continue;
            let target = multiTargets[i];
            groups.push({
                unitIds: buckets[i],
                targetType: target.targetType,
                targetGx: target.targetGx,
                targetGy: target.targetGy
            });
        }
        if (groups.length) queueAction({ action: 'orderMany', mode: 'workerAssign', groups });
    }

    function screenToWorldClamped(sx, sy) {
        let rect = gameArea.getBoundingClientRect();
        let clampedX = Math.max(rect.left, Math.min(rect.right - 1, sx));
        let clampedY = Math.max(rect.top, Math.min(rect.bottom - 1, sy));
        return screenToWorld(clampedX, clampedY);
    }

    // The tile of the drag's last mouse event (see tryBuildPlacementDragAtClient).
    let buildPlacementDragLastTile = null;
    function stopBuildPlacementDrag() {
        buildPlacementDragActive = false;
        buildPlacementDragVisitedTiles = null;
        buildPlacementDragLastTile = null;
    }

    function canPlaceSelectedBuildItemAt(gx, gy, purchaseCount) {
        if (!selectedBuildItem) return false;
        if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return false;
        let _cd = BASE_CARD_TYPES[selectedBuildItem];
        if (selectedBuildItem === 'area_upgrader') {
            let aId = cellArea[(grid[gy][gx]) - 1];
            if (_areaHasForeignBuildPresence(aId, localPlayerId)) return false;
            let area = getAreaById(aId);
            if (!area) return false;
            let areaCells = _getCanonicalAreaCellsById(aId, area);
            if (areaCells.length <= 0) return false;
            let filledCount = 0;
            for (let cp of areaCells) {
                let c = grid[Math.floor(cp / GRID_W)][(cp % GRID_W)];
                if (cellType[(c) - 1] === TYPE_WALL && getTowerAtTile((cp % GRID_W), Math.floor(cp / GRID_W))) filledCount++;
                else if (cellItemGet(c)) filledCount++;
                else if (getBarrackAtTile((cp % GRID_W), Math.floor(cp / GRID_W))) filledCount++;
                else if (getSpawnerAtTile((cp % GRID_W), Math.floor(cp / GRID_W))) filledCount++;
            }
            return filledCount === areaCells.length && (area.multiplierLevel || 0) < 5;
        }
        return _cd &&
            (canStackAt(gx, gy, selectedBuildItem, localPlayerId) || canBuildAt(gx, gy, localPlayerId, selectedBuildItem));
    }

    function tryPlaceSelectedBuildAt(gx, gy) {
        if (!selectedBuildItem) return false;
        if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H || !isTileActuallyVisibleToPlayer(localPlayerId, gx, gy)) {
            return false;
        }
        let purchaseCount = buildStackCount();
        let canPlace = canPlaceSelectedBuildItemAt(gx, gy, purchaseCount);
        if (!canPlace) {
            return false;
        }
        const tick = queueAction({ action: 'place', gx, gy, itemType: selectedBuildItem, autoUpgradeEnabled: defaultAutoUpgradeEnabled, buildEnabled: defaultAutoBuildEnabled, count: purchaseCount });
        // (Shown at once on the tile: the order takes a few ticks to come back
        // as a building; until the simulation has run its tick.)
        if (typeof mobileNotePlaced === 'function') mobileNotePlaced(gx, gy);
        if (typeof notePendingBuildGhost === 'function') notePendingBuildGhost(gx, gy, selectedBuildItem, tick);
        requestBuildMenuRefresh();
        return true;
    }

    function tryBuildPlacementDragAtClient(clientX, clientY) {
        if (!buildPlacementDragActive || !selectedBuildItem || !buildPlacementDragVisitedTiles) return;
        let world = screenToWorldClamped(clientX, clientY);
        let gx = Math.floor(world.x / TILE), gy = Math.floor(world.y / TILE);
        if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) return;
        // Every tile the mouse passed since its last event, not only the one
        // it is on now: a fast drag moves more than a tile between two mouse
        // events and left holes in the row.
        let last = buildPlacementDragLastTile || { gx, gy };
        buildPlacementDragLastTile = { gx, gy };
        let steps = Math.max(1, Math.abs(gx - last.gx), Math.abs(gy - last.gy));
        for (let k = steps > 96 ? steps : 1; k <= steps; k++) {
            let x = Math.round(last.gx + (gx - last.gx) * k / steps), y = Math.round(last.gy + (gy - last.gy) * k / steps);
            let tileKey = `${x},${y}`;
            if (buildPlacementDragVisitedTiles.has(tileKey)) continue;
            buildPlacementDragVisitedTiles.add(tileKey);
            tryPlaceSelectedBuildAt(x, y);
        }
    }

    gameArea.addEventListener('mousedown', (e) => {
        if (!gameStarted || gameOver) return;
        if (renderDimensionMode === '3d' && e.button === 1) {
            renderer3dRotateDrag = { clientX: e.clientX, clientY: e.clientY };
            e.preventDefault();
            return;
        }
        let rect = gameArea.getBoundingClientRect();
        let world = screenToWorld(e.clientX, e.clientY);
        let clickScreenX = e.clientX - rect.left;
        let clickScreenY = e.clientY - rect.top;

        if (e.button === 0) { // Left click
            if (selectedBuildItem) {
                if (localDefeated) {
                    selectedBuildItem = null;
                    requestBuildMenuRefresh();
                    stopBuildPlacementDrag();
                    return;
                }
                let gx = Math.floor(world.x / TILE), gy = Math.floor(world.y / TILE);
                let shiftHeld = isCtrlMultiCommand(e);
                let dragPlace = shouldShiftDragBuildPlace(shiftHeld);
                let keepSelected = shouldKeepBuildSelectionAfterLeftClick(shiftHeld);

                if (dragPlace) {
                    buildPlacementDragActive = true;
                    buildPlacementDragVisitedTiles = new Set();
                    buildPlacementDragVisitedTiles.add(`${gx},${gy}`);
                    buildPlacementDragLastTile = { gx, gy };
                    tryPlaceSelectedBuildAt(gx, gy);
                } else {
                    stopBuildPlacementDrag();
                    tryPlaceSelectedBuildAt(gx, gy);
                }
                // (The ordered tile drawn now, not with the next frame.)
                if (typeof redrawBuildPreviewNow === 'function') redrawBuildPreviewNow(true);

                if (!keepSelected) {
                    selectedBuildItem = null;
                    requestBuildMenuRefresh();
                    stopBuildPlacementDrag();
                }
                return;
            }
            // Start box selection
            isBoxSelecting = true;
            selectionBox = { sx: world.x, sy: world.y, ex: world.x, ey: world.y };
            selectionBoxScreen = {
                sx: e.clientX - rect.left,
                sy: e.clientY - rect.top,
                ex: e.clientX - rect.left,
                ey: e.clientY - rect.top,
            };
        } else if (e.button === 2) { // Right click
            e.preventDefault();
            if (localDefeated) return;
            if (selectedBuildItem) { selectedBuildItem = null; requestBuildMenuRefresh(); stopBuildPlacementDrag(); return; }
            let isCtrlMulti = isCtrlMultiCommand(e);
            const attackMove = takeAttackMove(isCtrlMulti);
            const issueOrders = () => {
            let clickGx = Math.max(0, Math.min(GRID_W - 1, Math.floor(world.x / TILE)));
            let clickGy = Math.max(0, Math.min(GRID_H - 1, Math.floor(world.y / TILE)));
            let clickTileVisible = isGameplayTargetVisibleToPlayer(localPlayerId, clickGx, clickGy);
            let clickedEnemyUnit = clickTileVisible ? findEnemyUnitNear(world.x, world.y, clickScreenX, clickScreenY) : null;
            let issuedStructureCommand = false;
            // Set rally for active selected barracks and spawners
            let selSpawners = activeStructureSelection().rally;
            if (selSpawners.length > 0) {
                let seed = _resolveSpawnerRallyPointForClick(selSpawners[0], world.x, world.y, clickedEnemyUnit);
                applyRallyTargets(selSpawners, seed.x, seed.y, isCtrlMulti, seed.targetUnitId || null);
                issuedStructureCommand = true;
            } else if (!isCtrlMulti) {
                multiRallyPoints = [];
            }
            // Set preferred target for selected own towers
            let selTowers = activeStructureSelection().towers;
            if (selTowers.length > 0) {
                // Pick nearest clicked enemy target (unit/building/item) by center distance.
                let towerTarget = null;
                let targetHit = pickNearestHitCandidate(collectEnemyClickTargetCandidates(world.x, world.y, true), world.x, world.y, clickScreenX, clickScreenY);
                if (targetHit) {
                    if (targetHit.kind === 'unit') towerTarget = { type: 'unit', id: targetHit.ref.id };
                    else if (targetHit.kind === 'tower') towerTarget = { type: 'tower', gx: targetHit.ref.gx, gy: targetHit.ref.gy };
                    else if (targetHit.kind === 'barrack') towerTarget = { type: 'barrack', gx: targetHit.ref.gx, gy: targetHit.ref.gy };
                    else if (targetHit.kind === 'spawner') towerTarget = { type: 'spawner', gx: targetHit.ref.gx, gy: targetHit.ref.gy };
                    else if (targetHit.kind === 'item') towerTarget = { type: 'item', gx: targetHit.gx, gy: targetHit.gy };
                }
                if (towerTarget) {
                    applyTowerTargetAssignments(selTowers, towerTarget, isCtrlMulti);
                    issuedStructureCommand = true;
                } else {
                    // Right-click on ground: clear preferred target for selected towers
                    let towerCoords = selTowers.map(t => ({ gx: t.gx, gy: t.gy }));
                    queueAction({ action: 'towerTarget', towerCoords, target: null });
                    if (!isCtrlMulti) multiTowerTargetPoints = [];
                    issuedStructureCommand = true;
                }
            }
            const SC = getActiveUnitClasses(true);
            // (Counts and ids, not the unit lists: they are made only when asked for.)
            const activeCount = SC.count;
            if (issuedStructureCommand && activeCount === 0) {
                requestInfoPanelRefresh();
                return;
            }

            // Non-visible tiles must always use direct location commands (no target snapping).
            // (An attack-move too: into the dark it was a plain move, and Z stayed on for the click after it.)
            if (!clickTileVisible && activeCount > 0) {
                if (attackMove && SC.combatCount > 0) {
                    applyUnitCommandTargets(SC.combatIds, world.x, world.y, isCtrlMulti, 'attackMove', () => SC.combat);
                    if (SC.workerCount > 0) queueAction({ action: 'move', unitIds: SC.workerIds, targetX: world.x, targetY: world.y });
                } else applyUnitCommandTargets(SC.allIds, world.x, world.y, isCtrlMulti, 'move', () => SC.active);
                requestInfoPanelRefresh();
                return;
            }

            // Right-click own barrack to queue unit (only if no workers or combat units selected)
            if (selSpawners.length === 0 && activeCount === 0) {
                let ownBarrackHits = [];
                for (let b of barracks) {
                    if (b.owner !== localPlayerId || b.energy <= 0 || b.underConstruction) continue;
                    if (!isTileVisible(b.gx, b.gy)) continue;
                    ownBarrackHits.push({ ref: b, x: b.x, y: b.y, hitShape: { kind: 'rect', hw: 14, hh: 14 }, hitRadius: 20, hitZ: 20 });
                }
                let clickedBarrack = pickNearestHitCandidate(ownBarrackHits, world.x, world.y, clickScreenX, clickScreenY);
                if (clickedBarrack) {
                    queueAction({ action: 'queueUnit', gx: clickedBarrack.ref.gx, gy: clickedBarrack.ref.gy, count: queuePurchaseMultiplier });
                    return;
                }
            }
            if (activeCount > 0) {
                let forceManualWorkerMove = issuedStructureCommand;
                // --- Worker targeting logic ---
                let builderUnits = SC.of('builder');
                let collectorUnitGroups = RESOURCE_TYPE_LIST.map(cfg => {
                    return cfg ? {
                        resourceKey: cfg.key,
                        cfg,
                        units: SC.of(cfg.collectorUnitKey)
                    } : null;
                }).filter(group => group && group.units.length > 0);
                let salvagerUnits = SC.of('salvager');
                let healerUnits = SC.of('healer');
                let researcherUnits = SC.of('researcher');
                // (The kinds given a work order below; the selection's other workers move to the click, with the
                // combat units when there are some. An early return after the first kind's order left the others
                // with no order at all (the Idle button's selection, a right click on a site: only builders went),
                // and the combat units' move to the click took the assigned workers too.)
                const assignedKinds = new Set();
                let workerIds = SC.workerCount > 0 ? SC.workerIds : [];
                const unassignedWorkerIds = () => {
                    if (!assignedKinds.size) return workerIds;
                    const out = [];
                    for (const k of _WORKER_KINDS_IN_ORDER()) if (!assignedKinds.has(k)) for (const u of SC.of(k)) out.push(u.id);
                    return out;
                };

                if (!forceManualWorkerMove && builderUnits.length > 0) {
                    // Generic builder-targeting for any placeable object that can be built/upgraded.
                    let buildTarget = _getBuilderWorkTargetNear(world.x, world.y, localPlayerId, 22, true);
                    if (buildTarget) {
                        applyWorkerAssignTargets(builderUnits, 'build', buildTarget.gx, buildTarget.gy, isCtrlMulti);
                        assignedKinds.add('builder');
                    }
                } else if (!isCtrlMulti) {
                    multiBuilderAssignTargets = [];
                }

                if (!forceManualWorkerMove && collectorUnitGroups.length > 0) {
                    let issuedCollectorAssign = false;
                    let clickGx = Math.floor(world.x / TILE);
                    let clickGy = Math.floor(world.y / TILE);
                    for (let group of collectorUnitGroups) {
                        let workerType = group.cfg.collectorUnitKey;
                        let gatherTarget = _getGatherTargetAtForCollectorWorkerType(workerType, clickGx, clickGy, localPlayerId);
                        if (!gatherTarget) continue;
                        applyWorkerAssignTargets(group.units, gatherTarget.type, gatherTarget.target.gx, gatherTarget.target.gy, isCtrlMulti);
                        assignedKinds.add(workerType);
                        issuedCollectorAssign = true;
                    }
                } else if (!isCtrlMulti) {
                    multiCollectorAssignTargets = [];
                }

                if (!forceManualWorkerMove && healerUnits.length > 0) {
                    let queueTarget = _getHealerQueueTargetNear(world.x, world.y, localPlayerId, 22, false);
                    if (queueTarget) {
                        applyWorkerAssignTargets(healerUnits, 'queue', queueTarget.gx, queueTarget.gy, isCtrlMulti);
                        assignedKinds.add('healer');
                    }
                } else if (!isCtrlMulti) {
                    multiHealerAssignTargets = [];
                }

                if (!forceManualWorkerMove && researcherUnits.length > 0) {
                    let researchTarget = null;
                    let researchBestDist = Infinity;
                    for (let s of collectorSpawners) {
                        if (!_isResearcherTargetBuilding(s, localPlayerId, true)) continue;
                        if (!isTileVisible(s.gx, s.gy)) continue;
                        let d = detHypot(s.x - world.x, s.y - world.y);
                        if (d > 22 || d >= researchBestDist) continue;
                        researchBestDist = d;
                        researchTarget = s;
                    }
                    if (researchTarget) {
                        applyWorkerAssignTargets(researcherUnits, 'research', researchTarget.gx, researchTarget.gy, isCtrlMulti);
                        assignedKinds.add('researcher');
                    }
                } else if (!isCtrlMulti) {
                    multiResearcherAssignTargets = [];
                }

                // --- Normal combat unit targeting ---
                const combatUnits = () => SC.combat;
                if (assignedKinds.size) workerIds = unassignedWorkerIds();
                if (SC.combatCount > 0) {
                    let targetUnit = null, targetBuilding = null;
                    let targetBuildingGx = null, targetBuildingGy = null;
                    let combatHit = pickNearestHitCandidate(collectEnemyClickTargetCandidates(world.x, world.y, true), world.x, world.y, clickScreenX, clickScreenY);
                    if (combatHit) {
                        if (combatHit.kind === 'unit') targetUnit = combatHit.ref;
                        else {
                            targetBuilding = combatHit.ref;
                            if (combatHit.kind === 'item') {
                                targetBuildingGx = combatHit.gx;
                                targetBuildingGy = combatHit.gy;
                            } else {
                                targetBuildingGx = combatHit.ref.gx;
                                targetBuildingGy = combatHit.ref.gy;
                            }
                        }
                    }
                    let unitIds = SC.combatIds;
                    if (targetUnit) {
                        if (isCtrlMulti) {
                            // Allow enemy clicks to be part of multi-point command chains.
                            applyUnitCommandTargets(unitIds, targetUnit.x, targetUnit.y, true, 'attackMove', combatUnits);
                        } else {
                            queueAction({ action: 'attack', unitIds, targetId: targetUnit.id, targetX: targetUnit.x, targetY: targetUnit.y });
                            multiUnitCommandPoints = [];
                        }
                        if (workerIds.length > 0) {
                            // Keep mixed selections moving; workers cannot attack unit targets directly.
                            queueAction({ action: 'move', unitIds: workerIds, targetX: targetUnit.x, targetY: targetUnit.y });
                        }
                    } else if (targetBuilding) {
                        let targetBuildingX = Number.isFinite(targetBuilding.x) ? targetBuilding.x : (targetBuildingGx * TILE + TILE * 0.5);
                        let targetBuildingY = Number.isFinite(targetBuilding.y) ? targetBuilding.y : (targetBuildingGy * TILE + TILE * 0.5);
                        if (isCtrlMulti) {
                            // Allow enemy clicks to be part of multi-point command chains.
                            applyUnitCommandTargets(unitIds, targetBuildingX, targetBuildingY, true, 'attackMove', combatUnits);
                        } else {
                            queueAction({ action: 'attackBuilding', unitIds, targetGx: targetBuildingGx, targetGy: targetBuildingGy });
                            multiUnitCommandPoints = [];
                        }
                        if (workerIds.length > 0) {
                            // Keep mixed selections moving; workers cannot attack building targets directly.
                            queueAction({ action: 'move', unitIds: workerIds, targetX: targetBuildingX, targetY: targetBuildingY });
                        }
                    } else if (attackMove) {
                        applyUnitCommandTargets(unitIds, world.x, world.y, isCtrlMulti, 'attackMove', combatUnits);
                        // (Workers do not attack: they go there, as with an enemy clicked.)
                        if (workerIds.length > 0) queueAction({ action: 'move', unitIds: workerIds, targetX: world.x, targetY: world.y });
                    } else {
                        // Workers also move to the position if no special target found (those not given work above)
                        if (!assignedKinds.size) applyUnitCommandTargets(SC.allIds, world.x, world.y, isCtrlMulti, 'move', () => SC.active);
                        else {
                            const ids = SC.combatIds.concat(workerIds);
                            applyUnitCommandTargets(ids, world.x, world.y, isCtrlMulti, 'move', () => { const s = new Set(ids); return SC.active.filter(u => s.has(u.id)); });
                        }
                    }
                } else if (workerIds.length > 0) {
                    // Only workers selected: those given no work order above move there
                    applyUnitCommandTargets(workerIds, world.x, world.y, isCtrlMulti, 'move', () => { if (!assignedKinds.size) return SC.workers; const s = new Set(workerIds); return SC.workers.filter(u => s.has(u.id)); });
                }
            } else if (!isCtrlMulti) {
                multiUnitCommandPoints = [];
            }
            requestInfoPanelRefresh();
            };
            whenSelectionReady(() => {
                noteOrderClickPing(world.x, world.y, attackMove);
                if (deferBigOrders && selectedUnits.length + selectedEntities.length >= ORDER_DEFER_MIN) deferOrderWork(issueOrders);
                else issueOrders();
            });
        }
    });

    gameArea.addEventListener('mousemove', (e) => {
        if (renderer3dRotateDrag && renderDimensionMode === '3d' && renderer3dInstance && typeof renderer3dInstance.adjustOrbit === 'function') {
            let dx = e.clientX - renderer3dRotateDrag.clientX;
            let dy = e.clientY - renderer3dRotateDrag.clientY;
            renderer3dRotateDrag.clientX = e.clientX;
            renderer3dRotateDrag.clientY = e.clientY;
            renderer3dInstance.adjustOrbit(-dx * 0.008, dy * 0.006);
        }
        let rect = gameArea.getBoundingClientRect();
        let world = screenToWorldClamped(e.clientX, e.clientY);
        mouseWorldX = world.x; mouseWorldY = world.y;
        mouseScreenX = e.clientX; mouseScreenY = e.clientY;
        tryBuildPlacementDragAtClient(e.clientX, e.clientY);
        // (The build preview at the mouse's own rate: renderer.js.)
        if (selectedBuildItem && typeof redrawBuildPreviewNow === 'function') redrawBuildPreviewNow();
        if (isBoxSelecting && selectionBox) {
            selectionBox.ex = world.x; selectionBox.ey = world.y;
            if (selectionBoxScreen) {
                selectionBoxScreen.ex = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                selectionBoxScreen.ey = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
            }
        }
    });

    window.addEventListener('mousemove', (e) => {
        // A drag whose button is no longer held lost its mouseup (a native
        // drag and drop, an OS dialog, a release outside the window): end it
        // here, or the selection box/orbit/placement follows the bare mouse.
        if (!(e.buttons & 4)) renderer3dRotateDrag = null;
        if (!(e.buttons & 1) && (isBoxSelecting || buildPlacementDragActive)) {
            stopBuildPlacementDrag();
            if (isBoxSelecting) gameArea.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey }));
        }
        if (renderer3dRotateDrag && renderDimensionMode === '3d' && renderer3dInstance && typeof renderer3dInstance.adjustOrbit === 'function') {
            let dx = e.clientX - renderer3dRotateDrag.clientX;
            let dy = e.clientY - renderer3dRotateDrag.clientY;
            renderer3dRotateDrag.clientX = e.clientX;
            renderer3dRotateDrag.clientY = e.clientY;
            renderer3dInstance.adjustOrbit(-dx * 0.008, dy * 0.006);
        }
        tryBuildPlacementDragAtClient(e.clientX, e.clientY);
        if (!isBoxSelecting || !selectionBox) return;
        let rect = gameArea.getBoundingClientRect();
        let world = screenToWorldClamped(e.clientX, e.clientY);
        mouseWorldX = world.x; mouseWorldY = world.y;
        selectionBox.ex = world.x; selectionBox.ey = world.y;
        if (selectionBoxScreen) {
            selectionBoxScreen.ex = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
            selectionBoxScreen.ey = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
        }
    });

    gameArea.addEventListener('mouseup', (e) => {
        if (e.button === 1) renderer3dRotateDrag = null;
        if (e.button === 0) stopBuildPlacementDrag();
        if (e.button === 0 && isBoxSelecting) {
            isBoxSelecting = false;
            let boxSelected = false;
            let unchangedBoxSelection = false;
            if (selectionBox) {
                let sx = Math.min(selectionBox.sx, selectionBox.ex);
                let sy = Math.min(selectionBox.sy, selectionBox.ey);
                let ex = Math.max(selectionBox.sx, selectionBox.ex);
                let ey = Math.max(selectionBox.sy, selectionBox.ey);
                let w = ex - sx, h = ey - sy;
                let screenW = selectionBoxScreen ? Math.abs(selectionBoxScreen.ex - selectionBoxScreen.sx) : w;
                let screenH = selectionBoxScreen ? Math.abs(selectionBoxScreen.ey - selectionBoxScreen.sy) : h;

                if (screenW < 5 && screenH < 5) {
                    // Click select: choose nearest hit among units/buildings/items/mines.
                    let clickHit = findNearestOwnedSelectableClickTarget(
                        selectionBox.sx,
                        selectionBox.sy,
                        selectionBoxScreen ? selectionBoxScreen.sx : NaN,
                        selectionBoxScreen ? selectionBoxScreen.sy : NaN
                    );
                    if (clickHit && clickHit.post) clickHit.post();
                    let isCtrlLeftClick = !!(e.ctrlKey || e.metaKey || (e.getModifierState && (e.getModifierState('Control') || e.getModifierState('Meta'))));
                    if (isCtrlLeftClick && clickHit) {
                        toggleVisibleSameTypeSelectionFromHit(clickHit);
                    } else if (clickHit && clickHit.kind === 'unit') {
                        let clicked = clickHit.ref;
                        if (e.shiftKey) {
                            let idx = selectedUnits.indexOf(clicked);
                            if (idx >= 0) selectedUnits.splice(idx, 1);
                            else selectedUnits.push(clicked);
                        } else { selectedUnits = [clicked]; selectedEntities = []; }
                    } else if (clickHit && clickHit.kind === 'entity') {
                        let clickedEntity = clickHit.ref;
                        if (e.shiftKey) {
                            let idx = selectedEntities.indexOf(clickedEntity);
                            if (idx >= 0) selectedEntities.splice(idx, 1);
                            else selectedEntities.push(clickedEntity);
                        } else { selectedEntities = [clickedEntity]; selectedUnits = []; }
                    } else {
                        if (!isCtrlMultiCommand(e)) { selectedUnits = []; selectedEntities = []; }
                    }
                } else {
                    // Box select - pick up units AND buildings
                    boxSelected = true;
                    let newUnits = [];
                    let newEntities = [];
                    let projectedSlots = null, projectedSlotCount = 0;
                    // (The packer thread finds every unit and structure in the
                    // box, 3D or 2D (info_panel_static.js infoPackBoxSelect); its
                    // slots come back a few ms later to boxSelectionApply.)
                    if (typeof infoPackBoxSelect === 'function' && infoPackBoxSelect(selectionBoxScreen, isCtrlMultiCommand(e), { sx, sy, ex, ey })) {
                        selectionBox = null;
                        selectionBoxScreen = null;
                        return;
                    }
                    if (renderDimensionMode === '3d' && selectionBoxScreen) {
                        let projectedSelection = get3DBoxSelection(selectionBoxScreen);
                        newUnits = projectedSelection.units;
                        newEntities = projectedSelection.entities;
                        projectedSlots = projectedSelection.unitSlots; projectedSlotCount = projectedSelection.unitSlotCount;
                    } else {
                        newUnits = _ownUnitsInBox(sx, sy, ex, ey);
                        for (let b of barracks) {
                            if (b.energy > 0 && b.owner === localPlayerId && isTileVisible(b.gx, b.gy) && b.x >= sx && b.x <= ex && b.y >= sy && b.y <= ey) newEntities.push(b);
                        }
                        for (let t of towers) {
                            if (t.energy > 0 && t.owner === localPlayerId && isTileVisible(t.gx, t.gy) && t.x >= sx && t.x <= ex && t.y >= sy && t.y <= ey) newEntities.push(t);
                        }
                        for (let s of collectorSpawners) {
                            if (s.energy > 0 && s.owner === localPlayerId && isTileVisible(s.gx, s.gy) && s.x >= sx && s.x <= ex && s.y >= sy && s.y <= ey) newEntities.push(s);
                        }
                        let minGx = Math.max(0, Math.floor(sx / TILE)), maxGx = Math.min(GRID_W - 1, Math.floor(ex / TILE));
                        let minGy = Math.max(0, Math.floor(sy / TILE)), maxGy = Math.min(GRID_H - 1, Math.floor(ey / TILE));
                        let seenItems = new Set(newEntities);
                        let items = getCellItemsRowMajor();
                        for (let i = findCellItemRowStart(items, minGy); i < items.length; i++) {
                            let item = items[i], gx = item.gx, gy = item.gy;
                            if (gy > maxGy) break;
                            if (gx < minGx || gx > maxGx || seenItems.has(item)) continue;
                            let cell = grid[gy] && grid[gy][gx];
                            if (!cell || cellItemGet(cell) !== item || cellOwner[(cell) - 1] !== localPlayerId || !isTileVisible(gx, gy)) continue;
                            item._gx = gx; item._gy = gy; item._cell = cell;
                            newEntities.push(item);
                            seenItems.add(item);
                        }
                        for (let m of goldMines) {
                            if (!isTileVisible(m.gx, m.gy)) continue;
                            if (m.x >= sx && m.x <= ex && m.y >= sy && m.y <= ey) { m._isGoldMine = true; newEntities.push(m); }
                        }
                        for (let m of astarMines) {
                            if (!isTileVisible(m.gx, m.gy)) continue;
                            if (m.x >= sx && m.x <= ex && m.y >= sy && m.y <= ey) { m._isAstarMine = true; newEntities.push(m); }
                        }
                    }
                    if (isCtrlMultiCommand(e)) {
                        let haveUnits = new Set(selectedUnits), haveEntities = new Set(selectedEntities);
                        for (let u of newUnits) { if (!haveUnits.has(u)) selectedUnits.push(u); }
                        for (let ent of newEntities) { if (!haveEntities.has(ent)) selectedEntities.push(ent); }
                    } else {
                        // Repeating the same drag should retain panel nodes and
                        // their listeners. A fresh subgroup object forces a full
                        // panel rebuild even when nothing actually changed.
                        unchangedBoxSelection = selectedUnits.length === newUnits.length
                            && selectedEntities.length === newEntities.length
                            && selectedUnits.every((u, i) => u === newUnits[i])
                            && selectedEntities.every((e, i) => e === newEntities[i])
                            && !Object.values(activeSubGroups).some(value => value === false);
                        if (!unchangedBoxSelection) {
                            selectedUnits = newUnits;
                            selectedEntities = newEntities;
                            // (Its slots are known already: no pass over its units for them.)
                            if (_boxUnitSlotsFor === newUnits) selectionIndexAdopt(newUnits, _boxUnitSlots, _boxUnitSlotCount);
                            else if (projectedSlots) selectionIndexAdopt(newUnits, projectedSlots, projectedSlotCount);
                        }
                    }
                }
                if (!unchangedBoxSelection) activeSubGroups = {};
                selectionBox = null;
                selectionBoxScreen = null;
            }
            // A box selection's panel (hundreds of things: tens of ms of
            // markup and layout) is built on the next frame, so the frame
            // right after the release already shows the new selection, and
            // quick repeated drags build the panel once.
            // (All of a type at once, Ctrl + click: the same.)
            if (boxSelected || selectedUnits.length + selectedEntities.length > 64) requestInfoPanelRefreshAfterFrame();
            else updateInfoPanel();
        }
    });

    window.addEventListener('mouseup', (e) => {
        if (e.button === 1) renderer3dRotateDrag = null;
        if (e.button === 0) stopBuildPlacementDrag();
        if (e.button !== 0 || !isBoxSelecting) return;
        let syntheticUp = new MouseEvent('mouseup', { button: 0, clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
        gameArea.dispatchEvent(syntheticUp);
    });

    gameArea.addEventListener('contextmenu', e => e.preventDefault());
    // In a match, a stray right click anywhere (side panels, bars, popups) must
    // not open the browser menu. Text fields and links keep theirs for copy/paste.
    document.addEventListener('contextmenu', (e) => {
        if (!gameStarted) return;
        let t = e.target instanceof Element ? e.target : null;
        if (t && t.closest('input, textarea, select, a[href], [contenteditable="true"]')) return;
        e.preventDefault();
    });
    gameArea.addEventListener('auxclick', (e) => {
        if (e.button === 1) e.preventDefault();
    });

    gameArea.addEventListener('wheel', (e) => {
        // Postgame spectating keeps the camera active after the match ends.
        if (!gameStarted || (gameOver && spectateMode === 'none') || !Number.isFinite(e.deltaY) || e.deltaY === 0) return;
        e.preventDefault();
        let minZoom = getMinCameraZoom();
        let from = _cameraZoomAnim ? _cameraZoomAnim.target : camera.zoom;
        let nextZoom = e.deltaY < 0 ? Math.min(MAX_CAMERA_ZOOM, from * 1.2) : Math.max(minZoom, from / 1.2);
        // Trackpads keep emitting at the limit.
        if (nextZoom === from) return;
        _cameraZoomAnim = { target: nextZoom, clientX: e.clientX, clientY: e.clientY, applied: camera.zoom };
    }, { passive: false });

    minimapCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Minimap click / command
    minimapCanvas.addEventListener('mousedown', (e) => {
        let rect = minimapCanvas.getBoundingClientRect();
        let gx = Math.max(0, Math.min(GRID_W - 1, Math.floor((e.clientX - rect.left) / rect.width * GRID_W)));
        let gy = Math.max(0, Math.min(GRID_H - 1, Math.floor((e.clientY - rect.top) / rect.height * GRID_H)));
        let worldX = gx * TILE + TILE / 2;
        let worldY = gy * TILE + TILE / 2;

        if (e.button === 2) {
            e.preventDefault();
            if (!gameStarted || gameOver) return;
            if (localDefeated) return;
            if (selectedBuildItem) { selectedBuildItem = null; requestBuildMenuRefresh(); stopBuildPlacementDrag(); return; }

            let isCtrlMulti = isCtrlMultiCommand(e);
            const attackMove = takeAttackMove(isCtrlMulti);
            const issueOrders = () => {
            let selSpawners = activeStructureSelection().rally;
            if (selSpawners.length > 0) {
                applyRallyTargets(selSpawners, worldX, worldY, isCtrlMulti);
            } else if (!isCtrlMulti) {
                multiRallyPoints = [];
            }

            const SC = getActiveUnitClasses(true);
            if (SC.count > 0) {
                // (One order for all of them: two, of the combat units and of the workers, added the point twice.)
                if (attackMove && SC.combatCount > 0) {
                    applyUnitCommandTargets(SC.combatIds, worldX, worldY, isCtrlMulti, 'attackMove');
                    if (SC.workerCount > 0) queueAction({ action: 'move', unitIds: SC.workerIds, targetX: worldX, targetY: worldY });
                } else applyUnitCommandTargets(SC.allIds, worldX, worldY, isCtrlMulti, 'move');
            } else if (!isCtrlMulti) {
                multiUnitCommandPoints = [];
            }

            requestInfoPanelRefresh();
            };
            whenSelectionReady(() => {
                noteOrderClickPing(worldX, worldY, attackMove);
                if (deferBigOrders && selectedUnits.length + selectedEntities.length >= ORDER_DEFER_MIN) deferOrderWork(issueOrders);
                else issueOrders();
            });
            return;
        }

        // Left click centers camera; held, the camera follows the pointer (listened to only then).
        if (e.button !== 0) return;
        const center = ev => {
            const r = minimapCanvas.getBoundingClientRect();
            camera.x = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * GRID_W * TILE - viewW / camera.zoom / 2;
            camera.y = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)) * GRID_H * TILE - viewH / camera.zoom / 2;
            clampCamera();
        };
        const move = ev => { if (ev.buttons & 1) center(ev); else end(); };
        const end = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', end); };
        center(e);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);
    });

    // Keyboard
    // Space: short press team colours, held 2D <-> 3D (at once when held
    // long enough, not at the release).
    let ctrlRTold = false; // (said once)
    let spaceTimer = 0, spaceLong = false, spaceDown = false;
    // (A slider or a checkbox keeps the focus after a click: no text goes there, the keys are the game's.)
    const typingTarget = t => !!(t && t.closest) && !!t.closest('input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"]), textarea, select, [contenteditable="true"]');
    const padLocked = e => !!e.code && e.code.startsWith('Numpad') && !!e.getModifierState && e.getModifierState('NumLock');
    document.addEventListener('keydown', (e) => {
        const typing = typingTarget(e.target);
        // The popups that open over the main menu too: closed by Esc there as in a match. (In a text field first out of it.)
        if ((e.key === 'Escape' || (e.key === '§' && !typing)) && !e.defaultPrevented) {
            if (typing && e.target.closest('#config-popup, #optimization-popup, #starting-resources-popup')) { e.target.blur(); return; }
            if (setStatsMapPopupOpen(false) || setConfigPopupOpen(false) || setOptimizationPopupOpen(false)) return;
            if (!gameStarted) { if (!setResearchStatMatrixPopupOpen(false) && !setStartingResourcesPopupOpen(false)) setHelpPopupOpen(false); return; }
        }
        if (e.code === 'Space' && gameStarted && !typing && !e.altKey) {
            // (Not a focused button's click either.)
            e.preventDefault();
            if (e.repeat || spaceDown) return;
            spaceDown = true; spaceLong = false;
            clearTimeout(spaceTimer);
            spaceTimer = setTimeout(() => { if (spaceDown) { spaceLong = true; toggleRenderDimension(); } }, 400);
            return;
        }
        // (What is typed in a field is not the game's.)
        if (typing && e.key !== 'Escape') return;
        // (The arrows move the camera, not the slider clicked last.)
        if (gameStarted && e.key.startsWith('Arrow') && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); }
        // (Not an arrow that is Shift + a digit of the number pad: a group, below.)
        if (!(e.key.startsWith('Arrow') && padLocked(e))) {
            let wasDown = !!keysDown[e.key.toLowerCase()];
            keysDown[e.key.toLowerCase()] = true;
            if (!wasDown) noteCameraPanInput(e.timeStamp);
        }
        if (!gameStarted) return;
        // § is an alias for Esc that never leaves fullscreen (except while typing).
        let escAlias = e.key === '§';
        if (escAlias) {
            e.preventDefault();
            let jukebox = document.getElementById('jukebox-panel');
            if (jukebox && jukebox.open) { jukebox.close(); return; }
        }
        if (e.key === 'Escape' || escAlias) {
            if (researchThingLevelDropdown) {
                closeResearchThingLevelDropdown();
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            if (setResearchStatMatrixPopupOpen(false)) return;
            if (setResearchPopupOpen(false)) return;
            if (setStartingResourcesPopupOpen(false)) return;
            if (setUnitStateHelpPopupOpen(false)) return;
            if (setHelpPopupOpen(false)) return;
            if (layoutAnswer('no')) return;
            // One layer at a time: the left panel's thing (its menu and the building picked to place), then the
            // selection.
            const hadThing = typeof closeBottomBarMenus === 'function' && closeBottomBarMenus();
            if (hadThing || selectedBuildItem) { stopBuildPlacementDrag(); selectedBuildItem = null; updateSelectedBuildDescription(); requestBuildMenuRefresh(); return; }
            stopBuildPlacementDrag();
            if (attackMoveMode) { attackMoveMode = false; syncAttackMoveCursor(); return; }
            selectedUnits = []; selectedEntities = []; activeSubGroups = {}; requestBuildMenuRefresh(); updateInfoPanel();
            return;
        }
        // (With Ctrl held, as with Shift, the keys stay the game's: those that page_guards.js took from the browser.
        // Ctrl+Shift+R, the developer tools and a copy of selected text are the browser's.)
        const ctrlHeld = e.ctrlKey || e.metaKey;
        if (e.altKey || (ctrlHeld && !e.defaultPrevented)) return;
        // (A key held down gives its order once. The result is shown: nothing to order; R opened the research over it.)
        if (e.repeat || (gameOver && spectateMode !== 'postgame')) return;
        const saves = e.shiftKey || ctrlHeld;

        let popupGroupKey = String(e.key || '').toLowerCase();
        if (POPUP_CONTROL_GROUP_KEYS.includes(popupGroupKey)) {
            whenSelectionReady(() => handlePopupControlGroupKey(popupGroupKey, saves));
            if (ctrlHeld && popupGroupKey === 'r' && !ctrlRTold && (selectedUnits.length || selectedEntities.length)) {
                ctrlRTold = true;
                uiNotice('Ctrl+R saves group R, as Shift+R does. Ctrl+Shift+R reloads the page.', 5000);
            }
            return;
        }

        if (e.key === 'z' || e.key === 'Z') whenSelectionReady(() => { if (selectedUnits.length > 0) attackMoveMode = true; syncAttackMoveCursor(); });
        if (e.key === 'x' || e.key === 'X') whenSelectionReady(() => { if (!selectedUnits.length) return; let au = getActiveUnits(); if (au.length) queueAction({ action: 'stop', unitIds: au.map(u => u.id) }); });
        if (e.key === 'c' || e.key === 'C') whenSelectionReady(() => { let au = getActiveUnits(); if (au.length) queueAction({ action: 'hold', unitIds: au.map(u => u.id) }); });
        if (e.key === 'f' || e.key === 'F') {
            cycleLevelVisibilityMode();
        }
        // Control groups
        let num = null, padShift = false;
        if (e.code && e.code.startsWith('Digit')) {
            let d = e.code.slice(5);
            if (d >= '1' && d <= '9') num = d;
        } else if (e.code && e.code.startsWith('Numpad')) {
            // (With the number lock on; off, the pad's arrows move the camera. Shift turns the pad's digits into those
            // arrows and hides itself: a digit's key that is not a digit then is Shift + it.)
            let d = e.code.slice(6);
            if (d >= '1' && d <= '9' && (e.key === d || padLocked(e))) { num = d; padShift = e.key !== d; }
        } else if (e.key >= '1' && e.key <= '9') {
            num = e.key;
        }
        if (num) {
            whenSelectionReady(() => handleControlGroupKey(num, saves || padShift));
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.code === 'Space' && spaceDown) {
            e.preventDefault();
            spaceDown = false; clearTimeout(spaceTimer);
            if (!spaceLong && gameStarted) toggleRenderTeamColors();
            return;
        }
        keysDown[e.key.toLowerCase()] = false; noteCameraPanInput(e.timeStamp);
    });
    window.addEventListener('blur', () => { keysDown = {}; spaceDown = false; clearTimeout(spaceTimer); noteCameraPanInput(); renderer3dRotateDrag = null; stopBuildPlacementDrag(); });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            keysDown = {};
            renderer3dRotateDrag = null;
            stopBuildPlacementDrag();
        }
    });

    // HUD Settings
    const goldMineTextToggle = document.getElementById('setting-gold-mine-text');
    const rallyLineTypeSelect = document.getElementById('setting-rally-line-type');
    const rallyLineScopeSelect = document.getElementById('setting-show-rally-lines');
    const selectionOutlineScopeSelect = document.getElementById('setting-show-selection-outlines');
    const selectionOutlineTypeSelect = document.getElementById('setting-selection-outline-type');
    const selectionOutlineSeeThroughToggle = document.getElementById('setting-selection-outline-see-through');
    if (selectionOutlineSeeThroughToggle) {
        selectionOutlineSeeThroughToggle.checked = selectionOutlineSeeThrough;
        selectionOutlineSeeThroughToggle.addEventListener('change', () => {
            selectionOutlineSeeThrough = selectionOutlineSeeThroughToggle.checked;
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }
    // Settings > Rendering > Graphics. The preset select mirrors the
    // individual options ('custom' when they match no preset).
    const gfxControls = {
        aa: document.getElementById('setting-gfx-aa'),
        shadows: document.getElementById('setting-gfx-shadows'),
        ao: document.getElementById('setting-gfx-ao'),
        outline: document.getElementById('setting-gfx-outline'),
        bloom: document.getElementById('setting-gfx-bloom'),
        grade: document.getElementById('setting-gfx-grade'),
        sharpen: document.getElementById('setting-gfx-sharpen'),
        resolution: document.getElementById('setting-gfx-resolution')
    };
    const cameraSlideToggle = document.getElementById('setting-camera-slide');
    if (cameraSlideToggle) {
        cameraSlideToggle.checked = cameraSlideEnabled;
        cameraSlideToggle.addEventListener('change', () => {
            setCameraSlideEnabled(cameraSlideToggle.checked);
            saveUiSettingsToStorage();
        });
    }
    const renderMaxHeightSelect = document.getElementById('setting-render-max-height');
    if (renderMaxHeightSelect) {
        renderMaxHeightSelect.value = String(renderMaxHeight);
        renderMaxHeightSelect.addEventListener('change', () => {
            setRenderMaxHeight(renderMaxHeightSelect.value);
            renderMaxHeightSelect.value = String(renderMaxHeight);
            saveUiSettingsToStorage();
        });
    }
    const cursorSelect = document.getElementById('setting-cursor');
    if (cursorSelect) {
        cursorSelect.value = String(cursorSize);
        applyCursorSize();
        cursorSelect.addEventListener('change', () => {
            cursorSize = Number(cursorSelect.value) || 0;
            applyCursorSize();
            saveUiSettingsToStorage();
        });
    }
    const pixelSnapToggle = document.getElementById('setting-pixel-snap');
    if (pixelSnapToggle) {
        pixelSnapToggle.checked = pixelSnapCamera;
        pixelSnapToggle.addEventListener('change', () => {
            pixelSnapCamera = pixelSnapToggle.checked;
            saveUiSettingsToStorage();
        });
    }
    const fpsTargetSelect = document.getElementById('setting-fps-target');
    if (fpsTargetSelect) {
        fpsTargetSelect.innerHTML = '<option value="auto">Auto</option>'
            + FPS_TARGET_CHOICES.map(v => `<option value="${v}">${v}</option>`).join('');
        refreshFpsTargetAutoLabel();
        fpsTargetSelect.addEventListener('change', () => {
            setFpsTargetSetting(fpsTargetSelect.value);
            fpsTargetSelect.value = String(getFpsTargetSetting());
            saveUiSettingsToStorage();
        });
        // The window may have moved to another display since.
        let btnSettings = document.getElementById('btn-help');
        if (btnSettings) btnSettings.addEventListener('click', refreshFpsTargetAutoLabel);
    }
    const gfxPresetSelect = document.getElementById('setting-gfx-preset');
    const syncGraphicsControls = () => {
        for (let key in gfxControls) {
            let el = gfxControls[key];
            if (!el) continue;
            if (el.type === 'checkbox') el.checked = !!graphicsOptions[key];
            else el.value = String(graphicsOptions[key]);
        }
        if (gfxPresetSelect) gfxPresetSelect.value = matchGraphicsPreset(graphicsOptions);
    };
    const setGraphicsOptions = next => {
        graphicsOptions = normalizeGraphicsOptions(next);
        syncGraphicsControls();
        saveUiSettingsToStorage();
    };
    for (let key in gfxControls) {
        let el = gfxControls[key];
        if (!el) continue;
        el.addEventListener('change', () => {
            let value = el.type === 'checkbox' ? el.checked : (key === 'resolution' ? Number(el.value) : el.value);
            // Sharpen: 'false' / 'true' select values are the booleans.
            if (key === 'sharpen') value = value === 'true' ? true : value === 'false' ? false : value;
            setGraphicsOptions({ ...graphicsOptions, [key]: value });
        });
    }
    if (gfxPresetSelect) {
        gfxPresetSelect.addEventListener('change', () => {
            let preset = GRAPHICS_PRESETS[gfxPresetSelect.value];
            // 'custom' keeps the current options.
            if (preset) setGraphicsOptions({ ...preset });
            else syncGraphicsControls();
        });
    }
    syncGraphicsControls();
    if (goldMineTextToggle) {
        goldMineTextToggle.checked = !!showGoldMineAmountText;
        goldMineTextToggle.addEventListener('change', () => {
            showGoldMineAmountText = goldMineTextToggle.checked;
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }
    if (rallyLineTypeSelect) {
        rallyLineTypeSelect.value = rallyLineType;
        rallyLineTypeSelect.addEventListener('change', () => {
            rallyLineType = rallyLineTypeSelect.value === OVERLAY_LINE_SOLID ? OVERLAY_LINE_SOLID : OVERLAY_LINE_DOTTED;
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }
    if (rallyLineScopeSelect) {
        rallyLineScopeSelect.value = rallyLineScope;
        rallyLineScopeSelect.addEventListener('change', () => {
            let v = String(rallyLineScopeSelect.value || OVERLAY_SCOPE_BUILDINGS);
            if (v !== OVERLAY_SCOPE_BUILDINGS && v !== OVERLAY_SCOPE_BUILDINGS_UNITS && v !== OVERLAY_SCOPE_NONE) v = OVERLAY_SCOPE_BUILDINGS;
            rallyLineScope = v;
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }
    if (selectionOutlineScopeSelect) {
        selectionOutlineScopeSelect.value = selectionOutlineScope;
        selectionOutlineScopeSelect.addEventListener('change', () => {
            let v = String(selectionOutlineScopeSelect.value || OVERLAY_SCOPE_BUILDINGS_UNITS);
            if (v !== OVERLAY_SCOPE_UNITS && v !== OVERLAY_SCOPE_BUILDINGS_UNITS && v !== OVERLAY_SCOPE_NONE) v = OVERLAY_SCOPE_BUILDINGS_UNITS;
            selectionOutlineScope = v;
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }
    if (selectionOutlineTypeSelect) {
        selectionOutlineTypeSelect.value = selectionOutlineType;
        selectionOutlineTypeSelect.addEventListener('change', () => {
            selectionOutlineType = selectionOutlineTypeSelect.value === OVERLAY_LINE_SOLID ? OVERLAY_LINE_SOLID : OVERLAY_LINE_DOTTED;
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }

    updateControlGroupBar();

    // Fullscreen
    const btnFs = document.getElementById('btn-fullscreen');
    function syncFullscreenUi() {
        let isNativeFullscreen = !!document.fullscreenElement;
        appFullscreen = false;
        document.body.classList.remove('app-fullscreen');
        if (btnFs) btnFs.textContent = isNativeFullscreen ? '\uD83D\uDDD6 FS' : '\u26F6 FS';
        // Chromium: while fullscreen, Esc reaches the game (cancel build,
        // close popups) instead of leaving fullscreen; holding Esc still leaves.
        // Ctrl+W, T and N too: no closed tab for a W pressed with Ctrl held.
        let keyboard = navigator.keyboard;
        let canLockEsc = !!(keyboard && typeof keyboard.lock === 'function');
        if (btnFs) {
            btnFs.title = canLockEsc
                ? 'Fullscreen. Esc works in game while fullscreen; hold Esc (or click FS) to leave. § also works as Esc. Ctrl+W, T and N stay in game too.'
                : 'Fullscreen. In this browser Esc always leaves fullscreen: use § instead of Esc, '
                    + 'or use browser fullscreen, where Esc stays in game: F11 (on laptops often Fn + F11), '
                    + 'or the ⤢ button in the browser menu (☰). Leave it the same way.';
        }
        if (canLockEsc) {
            if (isNativeFullscreen) keyboard.lock(['Escape', 'KeyW', 'KeyT', 'KeyN']).catch(() => { });
            else if (typeof keyboard.unlock === 'function') keyboard.unlock();
        }
        window.dispatchEvent(new Event('resize'));
    }
    document.addEventListener('fullscreenchange', syncFullscreenUi);
    if (btnFs) {
        btnFs.addEventListener('click', () => {
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => { });
                return;
            }
            let root = document.documentElement;
            if (root && root.requestFullscreen) {
                root.requestFullscreen().catch(() => {
                    appFullscreen = false;
                    document.body.classList.remove('app-fullscreen');
                    btnFs.textContent = '\u26F6 FS';
                    window.dispatchEvent(new Event('resize'));
                });
            } else {
                appFullscreen = false;
                document.body.classList.remove('app-fullscreen');
                btnFs.textContent = '\u26F6 FS';
                window.dispatchEvent(new Event('resize'));
            }
        });
        syncFullscreenUi();
    }

    const btnView2d = document.getElementById('btn-view-2d');
    const btnView3d = document.getElementById('btn-view-3d');
    if (btnView2d) btnView2d.addEventListener('click', () => setRenderDimensionMode('2d'));
    if (btnView3d) btnView3d.addEventListener('click', () => setRenderDimensionMode('3d'));
    for (const id of ['btn-view-2d5', 'btn-view-3d5']) {
        const b = document.getElementById(id);
        if (b) b.addEventListener('click', () => setRenderDimensionMode(b.dataset.viewMode));
    }
    syncRenderModeUi();

    const btnLevelVisibility = document.getElementById('btn-level-visibility');
    if (btnLevelVisibility) {
        updateLevelVisibilityButton();
        btnLevelVisibility.addEventListener('change', () => {
            levelVisibilityMode = Number(btnLevelVisibility.value);
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }

    const rangeTeam = document.getElementById('setting-range-team');
    if (rangeTeam) {
        rangeTeam.value = renderRangeAllTeam ? 'team' : 'selected';
        rangeTeam.addEventListener('change', () => { renderRangeAllTeam = rangeTeam.value === 'team'; saveUiSettingsToStorage(); applyVisualSettingChange(); });
    }
    const rangeThrough = document.getElementById('setting-range-through');
    if (rangeThrough) {
        rangeThrough.value = String(renderRangeSeeThrough);
        rangeThrough.addEventListener('change', () => { renderRangeSeeThrough = rangeThrough.value === 'true'; saveUiSettingsToStorage(); applyVisualSettingChange(); });
    }
    const btnRenderRange = document.getElementById('btn-render-range');
    if (btnRenderRange) {
        updateRenderRangeButton();
        btnRenderRange.addEventListener('change', () => {
            renderRangeMode = Number(btnRenderRange.value);
            saveUiSettingsToStorage(); applyVisualSettingChange();
        });
    }

    const btnBuildPlaceMode = document.getElementById('btn-build-place-mode');
    if (btnBuildPlaceMode) {
        updateBuildPlacementModeButton();
        btnBuildPlaceMode.addEventListener('click', () => {
            cycleBuildPlacementMode();
        });
    }

    const btnDefaultBuild = document.getElementById('btn-default-build');
    if (btnDefaultBuild) {
        btnDefaultBuild.addEventListener('click', () => {
            defaultAutoBuildEnabled = !defaultAutoBuildEnabled;
            updateDefaultToggleButtons();
        });
    }

    const btnDefaultAutoUpgrade = document.getElementById('btn-default-auto-upgrade');
    if (btnDefaultAutoUpgrade) {
        btnDefaultAutoUpgrade.addEventListener('click', () => {
            defaultAutoUpgradeEnabled = !defaultAutoUpgradeEnabled;
            updateDefaultToggleButtons();
        });
    }

    updateDefaultToggleButtons();
    updateIgnoreLevelButton();
    updatePurchaseMultiplierBars();

    const btnHelp = document.getElementById('btn-help');
    const btnHelpClose = document.getElementById('btn-help-close');
    const btnResearchClose = document.getElementById('btn-research-close');
    const btnOpenStartingResources = document.getElementById('btn-open-starting-resources');
    const btnStartingResourcesClose = document.getElementById('btn-starting-resources-close');
    const btnOpenOptimization = document.getElementById('btn-open-optimization');
    const btnOptimizationClose = document.getElementById('btn-optimization-close');
    const btnOpenConfig = document.getElementById('btn-open-config');
    const btnConfigClose = document.getElementById('btn-config-close');
    const btnConfigApply = document.getElementById('btn-config-apply');
    const btnConfigReset = document.getElementById('btn-config-reset');
    const btnExportSettings = document.getElementById('btn-export-settings');
    initSoloSnapshotControls();
    const btnImportSettings = document.getElementById('btn-import-settings');
    const inputImportSettings = document.getElementById('input-import-settings');
    const btnShowStatsMap = document.getElementById('btn-show-statsmap');
    const btnRefreshStatsMap = document.getElementById('btn-refresh-statsmap');
    const btnStatsMapClose = document.getElementById('btn-statsmap-close');
    const btnResearchMatrixClose = document.getElementById('btn-research-matrix-close');
    const btnUnitStateHelpClose = document.getElementById('btn-unit-state-help-close');
    const helpPopup = document.getElementById('help-popup');
    const unitStateHelpPopup = document.getElementById('unit-state-help-popup');
    const researchPopup = document.getElementById('research-popup');
    const startingResourcesPopup = document.getElementById('starting-resources-popup');
    const statsMapPopup = document.getElementById('statsmap-popup');
    const researchMatrixPopup = document.getElementById('research-matrix-popup');
    const optimizationPopup = document.getElementById('optimization-popup');
    const configPopup = document.getElementById('config-popup');
    const btnResign = document.getElementById('btn-resign');
    const goBtnSpectate = document.getElementById('go-btn-spectate');
    const goBtnGraph = document.getElementById('go-btn-graph');
    const goBtnPlayAgain = document.getElementById('go-btn-play-again');
    const goGraphWrap = document.getElementById('go-graph-wrap');
    if (btnHelp) {
        btnHelp.addEventListener('click', () => {
            setHelpPopupOpen(true);
        });
    }
    if (btnShowStatsMap) {
        btnShowStatsMap.addEventListener('click', () => {
            setStatsMapPopupOpen(true);
        });
    }
    if (btnOpenStartingResources) {
        btnOpenStartingResources.addEventListener('click', () => {
            setStartingResourcesPopupOpen(true);
        });
    }
    if (btnOpenOptimization) {
        btnOpenOptimization.addEventListener('click', () => {
            setOptimizationPopupOpen(true);
        });
    }
    if (btnOptimizationClose) {
        btnOptimizationClose.addEventListener('click', () => {
            setOptimizationPopupOpen(false);
        });
    }
    if (btnOpenConfig) {
        btnOpenConfig.addEventListener('click', () => {
            setConfigPopupOpen(true);
        });
    }
    if (btnConfigApply) {
        btnConfigApply.addEventListener('click', () => {
            applyConfigEditorChanges();
        });
    }
    if (btnConfigReset) {
        btnConfigReset.addEventListener('click', () => {
            resetConfigEditorToDefaults();
        });
    }
    if (btnConfigClose) {
        btnConfigClose.addEventListener('click', () => {
            setConfigPopupOpen(false);
        });
    }
    if (btnStartingResourcesClose) {
        btnStartingResourcesClose.addEventListener('click', () => {
            setStartingResourcesPopupOpen(false);
        });
    }
    if (btnExportSettings) {
        btnExportSettings.addEventListener('click', () => {
            showExportOptions(btnExportSettings, downloadMainMenuSettings);
        });
    }
    if (btnImportSettings && inputImportSettings) {
        btnImportSettings.addEventListener('click', () => {
            inputImportSettings.value = '';
            let opened = false;
            if (typeof inputImportSettings.showPicker === 'function') {
                try {
                    inputImportSettings.showPicker();
                    opened = true;
                } catch { }
            }
            if (!opened) inputImportSettings.click();
        });
        inputImportSettings.addEventListener('change', () => {
            let file = inputImportSettings.files && inputImportSettings.files[0] ? inputImportSettings.files[0] : null;
            importMainMenuSettingsFromFile(file);
        });
    }
    if (btnRefreshStatsMap) {
        btnRefreshStatsMap.addEventListener('click', () => {
            refreshStatsMapPopupText();
        });
    }
    if (btnResign) {
        btnResign.addEventListener('click', () => {
            let el = document.getElementById('game-over');
            if (gameOver) {
                if (spectateMode === 'postgame' && el && el.style.display === 'none') {
                    el.style.display = 'flex';
                }
                return;
            }
            // (Out already: what there is to do now, again.)
            if (gameStarted && localDefeated) { showLocalDefeat(); return; }
            if (!gameStarted) return;
            if (!confirm('Resign and become a spectator?')) return;
            resignLocalPlayer();
        });
    }
    if (goBtnSpectate) {
        goBtnSpectate.addEventListener('click', () => {
            if (!gameOver) { if (localDefeated) hideLocalDefeat(); return; }
            enterSpectateMode('postgame');
            btnResign.title = 'Back to the result';
            let el = document.getElementById('game-over');
            if (el) el.style.display = 'none';
        });
    }
    if (goBtnGraph) {
        goBtnGraph.addEventListener('click', () => {
            if (!goGraphWrap) return;
            goGraphWrap.style.display = goGraphWrap.style.display === 'none' ? 'block' : 'none';
            if (goGraphWrap.style.display !== 'none') renderGameGraph(graphMetric);
        });
    }
    if (goBtnPlayAgain) {
        goBtnPlayAgain.addEventListener('click', () => {
            if (!gameOver || !isHost || !isMultiplayer) return;
            hostPlayAgain();
        });
    }
    let goBtnRematch = document.getElementById('go-btn-rematch');
    if (goBtnRematch) {
        goBtnRematch.addEventListener('click', () => {
            if (!gameOver && !(localDefeated && !isMultiplayer)) return;
            if (!isMultiplayer) { leaveMultiplayerToMainMenu(''); startSoloGame(); return; }
            if (isHost) hostRematch();
            else guestToggleRematchVote();
        });
    }
    let goBtnMainMenu = document.getElementById('go-btn-main-menu');
    if (goBtnMainMenu) {
        goBtnMainMenu.addEventListener('click', () => {
            if (isMultiplayer && gameStarted && !gameOver && !localDefeated && !confirm('Leave the match and return to the main menu?')) return;
            leaveMultiplayerToMainMenu('');
        });
    }
    syncNetAutoMenuState();
    document.querySelectorAll('.go-graph-metric').forEach(btn => {
        btn.addEventListener('click', () => {
            let metric = btn.dataset.metric || 'units';
            renderGameGraph(metric);
        });
    });
    if (btnHelpClose) {
        btnHelpClose.addEventListener('click', () => {
            setHelpPopupOpen(false);
        });
    }
    if (btnUnitStateHelpClose) {
        btnUnitStateHelpClose.addEventListener('click', () => {
            setUnitStateHelpPopupOpen(false);
        });
    }
    if (btnResearchClose) {
        btnResearchClose.addEventListener('click', () => {
            setResearchPopupOpen(false);
        });
    }
    if (btnStatsMapClose) {
        btnStatsMapClose.addEventListener('click', () => {
            setStatsMapPopupOpen(false);
        });
    }
    if (btnResearchMatrixClose) {
        btnResearchMatrixClose.addEventListener('click', () => {
            setResearchStatMatrixPopupOpen(false);
        });
    }
    if (helpPopup) {
        helpPopup.addEventListener('click', (e) => {
            let tabBtn = e.target.closest('.help-tab-btn');
            if (tabBtn && tabBtn.dataset.tab) setHelpTab(tabBtn.dataset.tab);
        });
        helpPopup.addEventListener('mousedown', (e) => {
            if (e.target === helpPopup) setHelpPopupOpen(false);
        });
    }
    if (unitStateHelpPopup) {
        unitStateHelpPopup.addEventListener('mousedown', (e) => {
            if (e.target === unitStateHelpPopup) setUnitStateHelpPopupOpen(false);
        });
    }
    if (researchPopup) {
        researchPopup.addEventListener('mousedown', (e) => {
            if (e.target === researchPopup) setResearchPopupOpen(false);
        });
    }
    if (startingResourcesPopup) {
        startingResourcesPopup.addEventListener('mousedown', (e) => {
            if (e.target === startingResourcesPopup) setStartingResourcesPopupOpen(false);
        });
    }
    if (statsMapPopup) {
        statsMapPopup.addEventListener('mousedown', (e) => {
            if (e.target === statsMapPopup) setStatsMapPopupOpen(false);
        });
    }
    if (researchMatrixPopup) {
        researchMatrixPopup.addEventListener('mousedown', (e) => {
            if (e.target === researchMatrixPopup) setResearchStatMatrixPopupOpen(false);
        });
    }
    if (optimizationPopup) {
        optimizationPopup.addEventListener('mousedown', (e) => {
            if (e.target === optimizationPopup) setOptimizationPopupOpen(false);
        });
    }
    if (configPopup) {
        configPopup.addEventListener('mousedown', (e) => {
            if (e.target === configPopup) setConfigPopupOpen(false);
        });
    }

    ensureDefaultEditableRuntimeConfigSnapshot();

    // Minimap toggle
    const btnMap = document.getElementById('btn-minimap');
    const mapCont = document.getElementById('minimap-container');
    const statsCont = document.getElementById('shop-stats-container');
    if (btnMap && mapCont) {
        btnMap.addEventListener('click', () => {
            let isCollapsed = btnMap.innerText === '\u25B2';
            btnMap.innerText = isCollapsed ? '\u25BC' : '\u25B2';
            let showPanel = btnMap.innerText === '\u25BC';
            mapCont.style.display = showPanel ? 'block' : 'none';
            if (statsCont) statsCont.style.display = 'none';
        });
    }

    // Touch events for gameArea
    let activeTouches = {};
    let touchDistInitial = 0;
    let touchCenterInitial = null;
    let cameraZoomInitial = 1;
    let cameraXInitial = 0;
    let cameraYInitial = 0;
    let singleTouchId = null;
    let longPressTimer = null;
    let longPressFired = false;
    let touchStartX = 0;
    let touchStartY = 0;

    // What the touch interface (audio_visual/mobile_ui.js) asks of the game view: a point on the screen, as a click there.
    // With it on, it has the view's touches; without it, those below (a finger as the mouse).
    const mobileClickAt = (cx, cy) => { const r = gameArea.getBoundingClientRect(), w = screenToWorld(cx, cy); return [w.x, w.y, cx - r.left, cy - r.top]; };
    globalThis.mobileInput = {
        ownHit: (cx, cy) => { const h = findNearestOwnedSelectableClickTarget(...mobileClickAt(cx, cy)); if (h && h.post) h.post(); return h || null; },
        enemyHit: (cx, cy) => {
            const [x, y, sx, sy] = mobileClickAt(cx, cy);
            return isGameplayTargetVisibleToPlayer(localPlayerId, Math.floor(x / TILE), Math.floor(y / TILE))
                ? pickNearestHitCandidate(collectEnemyClickTargetCandidates(x, y, true), x, y, sx, sy) || null : null;
        },
        selectKindInView: toggleVisibleSameTypeSelectionFromHit,
        canRally: ents => ents.some(isRallyCapableEntity),
        canOrder: ents => ents.some(e => isRallyCapableEntity(e) || (e instanceof Tower && !e.dead && e.owner === localPlayerId)),
        // Whether a right click there gives the selected workers work.
        isWork: (cx, cy, SC) => {
            const [x, y] = mobileClickAt(cx, cy), gx = Math.floor(x / TILE), gy = Math.floor(y / TILE);
            if (SC.of('builder').length && _getBuilderWorkTargetNear(x, y, localPlayerId, 22, true)) return true;
            if (SC.of('healer').length && _getHealerQueueTargetNear(x, y, localPlayerId, 22, false)) return true;
            if (RESOURCE_TYPE_LIST.some(c => c && SC.of(c.collectorUnitKey).length && _getGatherTargetAtForCollectorWorkerType(c.collectorUnitKey, gx, gy, localPlayerId))) return true;
            return SC.of('researcher').length > 0 && collectorSpawners.some(s => detHypot(s.x - x, s.y - y) <= 22 && _isResearcherTargetBuilding(s, localPlayerId, true));
        },
        place: tryPlaceSelectedBuildAt,
        stopPlacing: stopBuildPlacementDrag,
    };
    const mobileHasTouches = () => typeof mobileUiOn === 'function' && mobileUiOn();

    gameArea.addEventListener('touchstart', (e) => {
        if (mobileHasTouches()) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            activeTouches[e.changedTouches[i].identifier] = e.changedTouches[i];
        }
        let keys = Object.keys(activeTouches);

        if (keys.length === 1) {
            let t = activeTouches[keys[0]];
            singleTouchId = t.identifier;
            longPressFired = false;
            touchStartX = t.clientX;
            touchStartY = t.clientY;

            let syntheticDown = new MouseEvent('mousedown', { button: 0, clientX: t.clientX, clientY: t.clientY });
            gameArea.dispatchEvent(syntheticDown);

            if (longPressRallyEnabled) {
                longPressTimer = setTimeout(() => {
                    longPressTimer = null;
                    longPressFired = true;
                    isBoxSelecting = false;
                    selectionBox = null;
                    let syntheticRight = new MouseEvent('mousedown', { button: 2, clientX: t.clientX, clientY: t.clientY });
                    gameArea.dispatchEvent(syntheticRight);
                }, 300);
            }
        } else if (keys.length === 2) {
            if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
            isBoxSelecting = false;
            selectionBox = null;
            let t1 = activeTouches[keys[0]], t2 = activeTouches[keys[1]];
            let dx = t1.clientX - t2.clientX;
            let dy = t1.clientY - t2.clientY;
            touchDistInitial = detHypot(dx, dy);
            touchCenterInitial = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
            cameraZoomInitial = camera.zoom;
            cameraXInitial = camera.x;
            cameraYInitial = camera.y;
        }
    }, { passive: false });

    gameArea.addEventListener('touchmove', (e) => {
        if (mobileHasTouches()) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            activeTouches[e.changedTouches[i].identifier] = e.changedTouches[i];
        }
        let keys = Object.keys(activeTouches);

        if (keys.length === 1 && keys[0] == singleTouchId) {
            let t = activeTouches[keys[0]];

            if (longPressTimer) {
                let limit = Math.min(gameArea.clientWidth, gameArea.clientHeight) * 0.10;
                let dx = t.clientX - touchStartX;
                let dy = t.clientY - touchStartY;
                if (detHypot(dx, dy) > limit) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            }

            if (!longPressFired) {
                let syntheticMove = new MouseEvent('mousemove', { clientX: t.clientX, clientY: t.clientY });
                gameArea.dispatchEvent(syntheticMove);
            }
        } else if (keys.length === 2 && touchCenterInitial) {
            let t1 = activeTouches[keys[0]], t2 = activeTouches[keys[1]];
            let dx = t1.clientX - t2.clientX;
            let dy = t1.clientY - t2.clientY;
            let dist = detHypot(dx, dy);
            let cx = (t1.clientX + t2.clientX) / 2;
            let cy = (t1.clientY + t2.clientY) / 2;

            // Zoom
            let zoomRatio = dist / touchDistInitial;
            let minZoom = getMinCameraZoom();
            camera.zoom = Math.max(minZoom, Math.min(MAX_CAMERA_ZOOM, cameraZoomInitial * zoomRatio));

            if (renderDimensionMode !== '3d') {
                // Keep 2D pinch zoom centered on the gesture focus.
                let rect = gameArea.getBoundingClientRect();
                let worldBeforeX = cameraXInitial + (touchCenterInitial.x - rect.left) / cameraZoomInitial;
                let worldBeforeY = cameraYInitial + (touchCenterInitial.y - rect.top) / cameraZoomInitial;

                camera.x = worldBeforeX - (cx - rect.left) / camera.zoom;
                camera.y = worldBeforeY - (cy - rect.top) / camera.zoom;
            }

            clampCamera();
        }
    }, { passive: false });

    gameArea.addEventListener('touchend', (e) => {
        if (mobileHasTouches()) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            delete activeTouches[e.changedTouches[i].identifier];
        }
        let keys = Object.keys(activeTouches);

        if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }

        if (keys.length === 0) {
            if (!longPressFired) {
                let t = e.changedTouches[0];
                let syntheticUp = new MouseEvent('mouseup', { button: 0, clientX: t.clientX, clientY: t.clientY });
                gameArea.dispatchEvent(syntheticUp);
            }

            touchCenterInitial = null;
            singleTouchId = null;
            longPressFired = false;
        }
    }, { passive: false });

    gameArea.addEventListener('touchcancel', (e) => {
        if (mobileHasTouches()) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            delete activeTouches[e.changedTouches[i].identifier];
        }
        if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
        isBoxSelecting = false;
        selectionBox = null;
        touchCenterInitial = null;
        singleTouchId = null;
        longPressFired = false;
    }, { passive: false });

    let longPressToggle = document.getElementById('setting-long-press');
    if (longPressToggle) {
        longPressToggle.checked = longPressRallyEnabled;
        longPressToggle.addEventListener('change', (e) => {
            longPressRallyEnabled = e.target.checked;
        });
    }
}

// A unit waits at most this many ticks for its group's shared search, then
// searches on its own (u._awaitGroupPath holds the tick it waits until).
const GROUP_PATH_WAIT_TICKS = 20;
let _groupPathSearchTick = -1;


// Whether a unit on tile (gx, gy) can walk into path region `region`: its
// tile is in it, or (standing on a blocked tile, which it may leave) a
// neighbouring tile is.
function _pathStartInRegion(labels, region, gx, gy) {
    let k = gy * GRID_W + gx, l = labels[k];
    if (l >= 0) return l === region;
    return (gx > 0 && labels[k - 1] === region) || (gx < GRID_W - 1 && labels[k + 1] === region)
        || (gy > 0 && labels[k - GRID_W] === region) || (gy < GRID_H - 1 && labels[k + GRID_W] === region);
}

// Units by id with their index in the units array, rebuilt when the array
// changed: actions look up their selected units instead of scanning every
// unit per action.
// Units by id, kept as the list changes (a unit added: unitSlotMapPushed;
// removed: the dead-unit pass, eliminateTeamAssets) and made anew when the
// list is replaced (a new match, a restore). It may still hold a unit that
// died (callers skip dead ones), never one of another list.
// The table: unit slots in the wasm heap by a hash of their id (linear
// probing; an entry is a slot, its id the slot's id column, so a slot taken
// by another unit since is passed over), sized a power of two, at least twice
// the slots, made again when it fills (entries a slot's later unit left
// behind are dropped then). No objects: the GC traces none of it. Units
// without a slot (the page's views, units tests made by hand) in a Map.
class UnitIdIndex {
    constructor() { this.t = null; this.inHeap = false; this.mask = 0; this.used = 0; this.size = 0; this.S = null; this.stale = false; this.loose = new Map(); }
    static _h(id) { return Math.imul(id | 0, 2654435761) >>> 0; }
    _ok() {
        const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        // (A table made in the heap that is no longer in it: a new heap. One made outside it, the heap full, stays: made again
        // here at every call, each set of a restore's 435k units rebuilt the table from every unit, O(n^2): the 1M scene's
        // restore did not finish in 50 min, 2026-11-05.)
        if (this.t !== null && (this.stale || this.S !== S || (this.inHeap && typeof simHeapHas === 'function' && !simHeapHas(this.t)))) this._refill();
        return this.t !== null;
    }
    // (Slots moved (a relayout), another state (a restore), a new heap: made
    // again from the units list, the slotted ones.)
    _refill() {
        this.stale = false;
        const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        this.dispose();
        if (!S) return;
        this.S = S; this._make();
        // (The units without a slot too, from the same list: kept from before, a whole restore's old units (let go before
        // the restored ones are made, simUnitStateReleaseAll) stayed reachable from here for the rest of the match, ~700 MB at 524k.)
        this.loose.clear(); let n = 0;
        for (const u of units) { if (!u) continue; if (u._us === S.columns && u._si >= 0) { if (this._at(u.id) < 0) { this._put(u.id, u._si); n++; } } else if (!this.loose.has(u.id)) { this.loose.set(u.id, u); n++; } }
        this.size = n;
    }
    // Removed units (the retire pass, their slots and ids still theirs): those
    // with a slot out of the table in one kernel call (uix.rs k_uid_delete).
    deleteMany(list) {
        const m = list.length, S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        if (!m) return;
        const kern = this._ok() && S && typeof _simWasmX !== 'undefined' && _simWasmX !== null && simHeapHas(this.t) && simHeapHas(S.columns.id);
        if (!kern) { for (let k = 0; k < m; k++) { const u = list[k]; if (u && this.get(u.id) === u) this.delete(u.id); } return; }
        if (!_uidDel || _uidDel.length < m || !simHeapHas(_uidDel)) { _uidDel = simSharedArray(Int32Array, Math.max(1024, m * 2)); _uidOut = simSharedArray(Int32Array, 2); }
        let w = 0;
        for (let k = 0; k < m; k++) {
            const u = list[k];
            if (!u) continue;
            if (u._us === S.columns && u._si >= 0) _uidDel[w++] = u._si;
            else if (this.loose.size && this.loose.get(u.id) === u) { this.loose.delete(u.id); this.size--; }
        }
        if (!w) return;
        _uidP[0] = w; _uidP[1] = this.t.length;
        simRustDirect('k_uid_delete', [this.t, S.columns.id, _uidDel, _uidOut], _uidP);
        this.used -= _uidOut[0]; this.size -= _uidOut[0];
    }
    // The same by slot (their ids still in the id column), and units without one.
    deleteSlots(sl, m, loose) {
        const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        for (const u of loose) if (u && this.loose.size && this.loose.get(u.id) === u) { this.loose.delete(u.id); this.size--; }
        if (!m || !this._ok() || !S) return;
        if (!_uidDel || _uidDel.length < m || !simHeapHas(_uidDel)) { _uidDel = simSharedArray(Int32Array, Math.max(1024, m * 2)); _uidOut = simSharedArray(Int32Array, 2); }
        _uidDel.set(sl.subarray(0, m));
        _uidP[0] = m; _uidP[1] = this.t.length;
        simRustDirect('k_uid_delete', [this.t, S.columns.id, _uidDel, _uidOut], _uidP);
        this.used -= _uidOut[0]; this.size -= _uidOut[0];
    }
    dispose() { if (this.t && typeof simHeapHas === 'function' && simHeapHas(this.t)) simHeapFree(this.t); this.t = null; this.used = 0; }
    // (Emptied for a whole restore's n units: its table kept when it is the size _make would take (no heap taken in play).)
    reset(n) {
        const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        this.loose.clear(); this.size = 0; this.stale = false;
        let cap = 1024;
        while (cap < 2 * Math.max(S ? S.cap : 0, n + 1)) cap *= 2;
        if (this.t !== null && this.inHeap && typeof simHeapHas === 'function' && simHeapHas(this.t) && this.t.length === cap) { this.t.fill(-1); this.used = 0; this.mask = cap - 1; this.S = S; return; }
        this.dispose(); this.S = S; this._make(n);
    }
    // (Made again for the current slots: room for twice them.)
    _make(extra = 0) {
        const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, old = this.t, oldS = this.S;
        let cap = 1024;
        while (cap < 2 * Math.max(S ? S.cap : 0, this.size + extra + 1)) cap *= 2;
        const t = typeof simSharedArray === 'function' && typeof _simHeapAlloc !== 'undefined' && _simHeapAlloc !== null ? simSharedArray(Int32Array, cap) : new Int32Array(cap);
        t.fill(-1);
        this.t = t; this.mask = cap - 1; this.used = 0; this.S = S; this.inHeap = typeof simHeapHas === 'function' && simHeapHas(t);
        if (old && oldS === S && S) { const C = S.columns; for (let i = 0; i < old.length; i++) { const sl = old[i], h = sl >= 0 ? C.hnd[sl] : 0; if (h > 0 && C.hslot[h] === sl && this._at(C.id[sl]) < 0) this._put(C.id[sl], sl); } }
        if (old && typeof simHeapHas === 'function' && simHeapHas(old)) simHeapFree(old);
    }
    _put(id, sl) {
        const t = this.t, m = this.mask;
        let h = UnitIdIndex._h(id) & m;
        while (t[h] !== -1) h = (h + 1) & m;
        t[h] = sl; this.used++;
    }
    // (The place holding id's slot, -1 none.)
    _at(id) {
        if (this.t === null) return -1;
        const t = this.t, m = this.mask, C = this.S.columns;
        let h = UnitIdIndex._h(id) & m;
        for (let sl; (sl = t[h]) !== -1; h = (h + 1) & m) if (C.id[sl] === id && C.hnd[sl] > 0) return h;
        return -1;
    }
    get(id) {
        if (this._ok()) { const h = this._at(id); if (h >= 0) return this.S.owners.at(this.t[h]); }
        return this.loose.size ? this.loose.get(id) : undefined;
    }
    set(id, unit) {
        const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        if (S && unit && unit._us === S.columns && unit._si >= 0) {
            if (!this._ok() || (this.used + 1) * 2 > this.t.length) this._make(1);
            if (this._at(id) >= 0) return this;
            this._put(id, unit._si); this.size++;
            return this;
        }
        if (!this.loose.has(id)) this.size++;
        this.loose.set(id, unit);
        return this;
    }
    delete(id) {
        if (this._ok()) {
            let h = this._at(id);
            if (h >= 0) {
                // (Backward shift: the entries after it that hash at or before
                // its place move up, no tombstones.)
                const t = this.t, m = this.mask, C = this.S.columns;
                let j = h;
                for (;;) {
                    j = (j + 1) & m;
                    const sl = t[j];
                    if (sl === -1) break;
                    const k = UnitIdIndex._h(C.id[sl]) & m;
                    if ((j > h && (k <= h || k > j)) || (j < h && k <= h && k > j)) { t[h] = sl; h = j; }
                }
                t[h] = -1; this.used--; this.size--;
                return true;
            }
        }
        if (this.loose.delete(id)) { this.size--; return true; }
        return false;
    }
}
let _uidDel = null, _uidOut = null;
const _uidP = new Float64Array(2);
let _unitById = new UnitIdIndex(), _unitByIdFor = -1;
function _unitByIdMap() {
    // (The page beside a simulation worker: its units are the frame's views,
    // kept by id as frames come. A map made here was made again after every
    // birth or death: 600k entries.)
    if (typeof simClientCurrentUnitVis === 'function' && simClientCurrentUnitVis()) return _pageUnitsById;
    // (Kept as units are added and retired; a unit put into the list another
    // way (tools, tests) shows as a size that does not match: made again.)
    if (_unitByIdFor !== _uix.epoch || _unitById.size !== unitCount()) {
        _unitById.dispose(); _unitById = new UnitIdIndex();
        const v = unitsView();
        for (let i = 0; i < v.length; i++) { const u = v[i]; if (u) _unitById.set(u.id, u); }
        _unitByIdFor = _uix.epoch;
    }
    return _unitById;
}
function unitByIdAdded(u) { if (_unitByIdFor === _uix.epoch && u) _unitById.set(u.id, u); }
// (The id table's squeeze header: unitRows.)
let _uixHdr = null;
// The selection as a set, made again when the selection is another array or
// its length changed (the retire pass asks whether a removed unit was in it).
let _selSetOf = null, _selSetLen = -1, _selSetV = null;
function _selectionSet() {
    if (_selSetOf !== selectedUnits || _selSetLen !== selectedUnits.length) { _selSetV = new Set(selectedUnits); _selSetOf = selectedUnits; _selSetLen = selectedUnits.length; }
    return _selSetV;
}
// The retire pass's removed units by their rows of the id table (as
// unitRows gave them to the retire kernels) and slots: holes at the rows;
// the ids' map by slot (uix.rs k_uid_delete).
function _unitByIdRemovedRows(rows, nr, sl, m, loose) {
    if (_unitByIdFor === _uix.epoch) _unitById.deleteSlots(sl, m, loose);
    for (const u of loose) _uix.loose.delete(u.id);
    const SL = _uix.slots;
    let h = 0;
    for (let k = 0; k < nr; k++) { const r = rows[k]; if (SL[r] !== -2) { SL[r] = -2; h++; } }
    if (h) { _uix.holes += h; _uix.ver++; }
}
function unitByIdRemoved(u) { if (_unitByIdFor === _uix.epoch && u && _unitById.get(u.id) === u) _unitById.delete(u.id); }
function getUnitById(id) {
    const u = _unitByIdMap().get(id);
    return u === undefined ? null : u;
}
// An action's selected units that exist, in the units array's order (the
// list is in id order: units are added with rising ids and removed in
// place, and a restore keeps the order).
function _actionUnits(a) {
    const map = _unitByIdMap(), out = [];
    if (a[_actionImmediate]) {
        const ids = a.unitIds;
        for (let i = 0; i < ids.length; i++) {
            const u = map.get(ids[i]);
            if (u !== undefined) out.push(u);
        }
        return _unitsInIdOrder(out);
    }
    const ids = a.unitIdSet || new Set(a.unitIds || []);
    if (Object.getPrototypeOf(ids) === Set.prototype) {
        // Set iteration can allocate an iterator result for each selected unit.
        ids.forEach(id => {
            const u = map.get(id);
            if (u !== undefined) out.push(u);
        });
    } else for (const id of ids) {
        const u = map.get(id);
        if (u !== undefined) out.push(u);
    }
    return _unitsInIdOrder(out);
}
// (Selections are mostly in id order already: sorted only when not.)
function _unitsInIdOrder(list) {
    for (let i = 1; i < list.length; i++) if (list[i - 1].id > list[i].id) { list.sort((x, y) => x.id - y.id); break; }
    return list;
}

// The units of a move order: the destination's flow, each following it
// from its columns. Units that cannot reach it (another component of the
// navigation: O(1) a unit) head for the closest tile they can reach,
// their order kept (a pending target, _makeFallbackPathForUnit).
// (members: the units, their tiles from their positions: no object per
// unit, a click's 158k of them made garbage enough for several scavenges.)
const NAV_GROUP_MIN = 8;
// Move orders written straight to the unit columns (see _issueGroupMoveOrder;
// off: every unit through its setters, for checks: tests/order-fast.test.cjs).
let _ordFastOn = true;
// (The digest keys of the fields an order sets.)
let _ordK = null;
function _ordKeys() {
    if (_ordK) return _ordK;
    const k = _simHKey;
    _ordK = { ppt: k('_pendingPathTarget'), pfa: k('pathIsFallbackAstar') };
    _ordK.pptNull = _simHTerm(_ordK.ppt, null); _ordK.pfaFalse = _simHTerm(_ordK.pfa, false);
    return _ordK;
}
// (A digest field set to v, its term tv: the digest's change.)
function _ordSet(a, s, key, v, tv) { const o = a.set(s, v); if (o === v) return 0; return (tv - _simHTerm(key, o)) | 0; }
// A move order's first writes to a unit of the columns (no worker, so its
// command is the order's), as targetUnit = null ... _pendingPathTarget =
// null, pathIsFallbackAstar = false make them. Its route key is set with
// its route (_issueFlowOrder).
function _ordClearFast(c, s, K, cmd, amGx, amGy, tAmx, tAmy, targetPos, tTp) {
    let h = c.hObj[s];
    c.tuS[s] = -1; c.tuId[s] = 0; c.tbT[s] = -1; c.acqB[s] = 0; c.fatF[s] = 0;
    c.fLsX[s] = NaN; c.fLsY[s] = NaN;
    if (c.commandState[s] !== cmd) { c.mvOn[mvtM(s)] = 0; c.commandState[s] = cmd; }
    c.amGx[s] = amGx === null ? -1 : amGx; c.amGy[s] = amGy === null ? -1 : amGy;
    c.mvTgX[s] = targetPos.x; c.mvTgY[s] = targetPos.y;
    c.agWait[s] = 0;
    c.hObj[s] = h | 0;
    simPendingClear(c, s);
}
// A worker's own part of a player's move order (interruptWorkerForManualMove's;
// the order's fields _ordClearFast wrote): its task let go, MANUAL_MOVE.
function _ordWorkerManual(u) {
    _clearWorkerTarget(u, 'manual_rally_change');
    clearWorkerTaskMemoryForFreeRetarget(u);
    u.path = null; u.pathIndex = 0;
    u._manualMoveIssuedTick = gameTime;
    u.workerState = 'MANUAL_MOVE';
}
// A group member's distance to its destination tile's middle (mvNavLD, as
// the movement kernel's flow look keeps it within 64 tiles; -1 further):
// set with the order, so its first look already sees whether it stands at
// its destination's crowd (the crowd scan stamps only units with one).
function _ordNavLD(c, s, destKey) {
    const dx = destKey % GRID_W, dy = (destKey - dx) / GRID_W, x = c.x[s] * 0.125, y = c.y[s] * 0.125;
    if (Math.abs(dx - Math.floor(x / TILE)) > 64 || Math.abs(dy - Math.floor(y / TILE)) > 64) return -1;
    const ex = dx * TILE + 16 - x, ey = dy * TILE + 16 - y;
    return Math.sqrt(ex * ex + ey * ey);
}
// (The members' route fields (path, pathIndex, _routeEnd, _routeSegEnd) are
// written here, once each: _issueGroupMoveOrder leaves them.)
function _issueFlowOrder(playerId, cmd, dest, members, applyPath, profile) {
    navEnsure(profile);
    const destTile = dest.y * GRID_W + dest.x;
    // (The destination's open tile: the flow's.)
    const to = navApproachTile(profile, dest.y * GRID_W + dest.x);
    let reachable = [], outliers = null;
    for (let u of members) (to >= 0 && navReachable(profile, Math.floor(u.y / TILE) * GRID_W + Math.floor(u.x / TILE), to, playerId) ? reachable : (outliers ||= [])).push(u);
    if (reachable.length) {
        dest = { x: to % GRID_W, y: (to - to % GRID_W) / GRID_W };
        // A group (NAV_GROUP_MIN units or more): its units may arrive short of
        // the tile in their own crowd; a few go all the way (no crowd settling
        // beside idle units of their own). (On the atlas: ready at once.)
        const group = reachable.length >= NAV_GROUP_MIN;
        const destKey = to;
        // (One path for the order's units: paths are replaced, never changed
        // in place.)
        const navPath = [group ? { x: dest.x, y: dest.y, nav: profile + 1, w: 1, ready: 0 } : { x: dest.x, y: dest.y, nav: profile + 1, ready: 0 }];
        const K = _ordFastOn ? _ordKeys() : null, pk = ((profile * 16777216 + destKey) * 2) + (group ? 1 : 0);
        const flying = profile === NAV_PROFILE_AIR;
        for (let u of reachable) {
            const c = u._us, s = u._si;
            // (A unit of the columns, no worker or one the player sent
            // (MANUAL_MOVE: all the way, handed back there): the setters'
            // writes below, as they make them, straight to its columns.)
            const ws = K && c ? (c.wkS[s] & 31) : null;
            if (K && c && (!ws || ws === SIM_WS_MANUAL)) {
                const wk = !!ws;
                c.rkF[s] = 1;
                c.rtEnd[mvtM(s)] = destKey; c.nvProf[s] = profile; c.navRdy[s] = 0;
                if (c.pathIndex[s] !== 0) { c.mvOn[mvtM(s)] = 0; c.pathIndex[s] = 0; }
                const at = Math.floor(c.y[s] * 0.125 / TILE) * GRID_W + Math.floor(c.x[s] * 0.125 / TILE) === destKey;
                c.nvPK[s] = at ? -1 : pk;
                simUnitPathRelease(c, s);
                // (The group's one path array: stored once, its units' handles, sim_unit_state.js simPathStore.)
                { const h = at ? 0 : simPathStore(navPath); simPathRelease(c.pthH, s); c.pthH[s] = h; }
                c.mvOn[mvtM(s)] = 0; c.mvSteer[mvtS(s * SIM_STEER_W)] = -1;
                c.rsEnd[s] = at ? -1 : destKey;
                c.mvNavLD[s] = group && !at && !wk ? _ordNavLD(c, s, destKey) : -1;
                if (!at) simFlowArm(c, s, destKey, wk ? CMD_MOVING : cmd, flying, wk || !group, wk ? 2 : 0, profile);
                // (A group's unit on the destination tile has arrived: only lone
                // units and workers go to its middle.)
                if (at && group && !wk) simFlowArrive(u);
                continue;
            }
            u._routeKey = NAV_ROUTE_KEY; u._routeEnd = destKey; u._navReady = 0; u.pathIndex = 0;
            if (Math.floor(u.y / TILE) * GRID_W + Math.floor(u.x / TILE) === destKey) { u.path = null; u._routeSegEnd = -1; if (u._us) u._us.mvNavLD[u._si] = -1; if (group && !u.workerState) simFlowArrive(u); continue; }
            // Its way: one nav node to the end (as continueUnitRoute gives),
            // walked by the kernel from its columns.
            u.path = navPath; u._routeSegEnd = destKey;
            if (u._us) u._us.mvNavLD[u._si] = group && !u.workerState ? _ordNavLD(u._us, u._si, destKey) : -1;
            // (A worker goes all the way and is looked at on its check ticks,
            // as simMoveTryArm arms it.)
            simFlowArm(u._us, u._si, destKey, u.workerState ? CMD_MOVING : cmd, profile === NAV_PROFILE_AIR, !!u.workerState || !group, _simWorkerKind(u), profile);
        }
    }
    if (outliers) for (let u of outliers) {
        // (Off any earlier flow: the fast pass, _ordClearFast, leaves it.)
        u._routeKey = null;
        const ugx = Math.floor(u.x / TILE), ugy = Math.floor(u.y / TILE);
        u._routeSegEnd = -1; u._routeEnd = destTile;
        applyPath(u, ugx, ugy, null);
    }
}

// Move and attack-move orders: every unit on the destination's flow (the
// flow navigation; flying ones on the air one); a unit the kernel cannot
// arm (held, not indexed) a nav node of its own (Unit.update follows it).
// No search: O(1) a unit. Unit order and every tie-break are deterministic.
// The order's units by the kernel (SIM_KERNEL_ORDER_MOVE, _orderMoveSlots):
// their slots, the units it leaves to the JavaScript (_issueGroupMoveOrderList).
// (Jobs of 4096: an 80k-unit order is 20 jobs, every helper's share; 16384
// left most of 11 helpers idle.)
const ORDER_KERNEL_PER_JOB = 4096;
let _ordSlots = null, _ordOut = null, _ordCnt = null; let _ordTmp = null;
// An order for units by id: queued, taken by the next movement (the queue's
// admission, _orderAdmit; the movement kernel's pickup).
function _issueGroupMoveOrder(a, playerId, cmd) {
    const ids = a.unitIdSet && !a.distinct ? Array.from(a.unitIdSet) : (a.unitIds || []);
    _orderAdmit(ids, ids.length, playerId, cmd, cmd === CMD_ATTACK_MOVING ? 'attackMove' : 'move', a.targetX, a.targetY, currentTick);
    return ids.length;
}
// The JavaScript's part of a move order: units the kernel left (workers,
// held, a pending way...), in id order.
function _issueGroupMoveOrderList(list, playerId, cmd, targetX, targetY) {
    const targetGx = Math.floor(targetX / TILE), targetGy = Math.floor(targetY / TILE);
    // (One target position for the order's units: never changed in place,
    // only replaced.)
    const targetPos = { x: targetGx * TILE + 16, y: targetGy * TILE + 16 };
    let applyPath = (u, ugx, ugy, path) => {
        if (path && path.length > 0) {
            u.path = path;
            u.pathIndex = (path.length > 1 && path[0].x === ugx && path[0].y === ugy) ? 1 : 0;
            u._pendingPathTarget = null;
        } else {
            u.path = _makeFallbackPathForUnit(u, ugx, ugy, targetGx, targetGy, u.workerState ? CMD_MOVING : cmd, 'player_commands');
            u.pathIndex = (u.path && u.path.length > 1 && u.path[0].x === ugx && u.path[0].y === ugy) ? 1 : 0;
        }
    };
    let flowDest = [null, null], flowMembers = [null, null];
    const fallbackDest = { x: 0, y: 0 };
    let lastReachablePath = null;
    const K = _ordFastOn ? _ordKeys() : null, amGx = cmd === CMD_ATTACK_MOVING ? targetGx : null, amGy = cmd === CMD_ATTACK_MOVING ? targetGy : null;
    const tAmx = 0, tAmy = 0, tTp = 0;
    for (let u of list) {
        const c = u._us, s = u._si;
        // A unit of the columns, no worker, not held, indexed (the common
        // case): what the setters below write, straight to its columns, its
        // digest moved once (~25 accessor calls a unit were most of an
        // order's cost).
        // Workers too: their order fields the same (a move, no attack-move
        // tile), their own part (_ordWorkerManual) through their setters.
        if (K && c && c.owner[s] === playerId && c.dead[s] !== 1 && !c.oc_holdPosition.get(s) && c.spEpoch[s] === spatialEpoch) {
            if ((c.wkS[s] & 31)) { _ordClearFast(c, s, K, CMD_MOVING, null, null, tAmx, tAmy, targetPos, tTp); _ordWorkerManual(u); }
            else _ordClearFast(c, s, K, cmd, amGx, amGy, tAmx, tAmy, targetPos, tTp);
            const ugx = Math.floor(c.x[s] * 0.125 / TILE), ugy = Math.floor(c.y[s] * 0.125 / TILE);
            const profile = navProfileOf(u);
            if (!flowDest[profile]) flowDest[profile] = findNearestWalkable(targetGx, targetGy, ugx, ugy, u);
            (flowMembers[profile] ||= []).push(u);
            continue;
        }
        if (u.owner !== playerId || u.dead) continue;
        u.targetUnit = null; u.targetBuilding = null; u.forcedAttackTarget = false;
        u._forcedTargetLastSeenX = null; u._forcedTargetLastSeenY = null;
        // (Workers only move: MANUAL_MOVE keeps them moving, set here at
        // once, as their flow is armed.)
        const ucmd = u.workerState ? CMD_MOVING : cmd;
        u.commandState = ucmd;
        // Attack-move resumes toward this tile after each engagement.
        u._attackMoveGx = ucmd === CMD_ATTACK_MOVING ? targetGx : null;
        u._attackMoveGy = ucmd === CMD_ATTACK_MOVING ? targetGy : null;
        if (u.workerState) interruptWorkerForManualMove(u);
        u.targetPos = targetPos;
        u._awaitGroupPath = 0;
        // Off any earlier flow (a route below sets it again).
        u._routeKey = null;
        let ugx = Math.floor(u.x / TILE), ugy = Math.floor(u.y / TILE);
        // Units follow the destination's flow (in the movement kernel): no
        // path or search of their own. See simFlowArm. So do workers sent by
        // the player (MANUAL_MOVE: they arrive where the flow ends, as at a
        // path's end; a group route each, a reverse search over the map,
        // cost 30-120 ms a tick with a few thousand workers ordered around).
        if ((!u.workerState || u.workerState === 'MANUAL_MOVE') && !u.holdPosition && u._us && u._spatialEpoch === spatialEpoch) {
            // (By navigation profile: ground, air, a walk class: workers that
            // may walk over mines or their own buildings, navProfileOf.)
            let profile = navProfileOf(u);
            let fdest = flowDest[profile] || (flowDest[profile] = findNearestWalkable(targetGx, targetGy, ugx, ugy, u));
            u._pendingPathTarget = null; u.pathIsFallbackAstar = false;
            (flowMembers[profile] ||= []).push(u);
            continue;
        }
        const dest = findNearestWalkable(targetGx, targetGy, ugx, ugy, u, fallbackDest);
        const path = navPathReach(u, ugx, ugy, dest.x, dest.y, lastReachablePath);
        if (path) lastReachablePath = path;
        applyPath(u, ugx, ugy, path);
    }
    for (let p = 0; p < flowMembers.length; p++) if (flowMembers[p]) _issueFlowOrder(playerId, cmd, flowDest[p], flowMembers[p], applyPath, p);
    return list.length;
}
// The queued move orders' table for the movement kernel's pickup (mv.rs
// ord_pickup): a row per order with units of it to take (16 doubles: seq,
// player, command, attack-move tile, issued position, destination by
// profile, wide by profile), their counts (4 words a row), the units it
// leaves (slot, row: from each movement chunk's first slot; counts by chunk),
// the header ([0] rows, [1] / [2] the pending way's digest keys, [3] index
// epoch, [4] grid width). Heap arrays made once a size.
const ORD_TAB_W = 16;
const _ordPick = { tab: null, tcnt: null, left: null, leftr: null, lcnt: null, hdr: null, rows: 0, list: [] };
function _ordPickArrays() {
    const T = _ordPick, S = _simUnitState, cap = Math.max(65536, S ? S.cap : 0);
    if (!T.tab || !simHeapHas(T.tab)) {
        T.tab = simSharedArray(Float64Array, ORDER_ENTRIES_MAX * ORD_TAB_W); T.tcnt = simSharedArray(Int32Array, ORDER_ENTRIES_MAX * 4); T.hdr = simSharedArray(Int32Array, 8);
        simParallelBind('ord.tab', T.tab); simParallelBind('ord.tcnt', T.tcnt); simParallelBind('ord.hdr', T.hdr);
    }
    if (!T.left || T.left.length < cap || !simHeapHas(T.left)) {
        T.left = simSharedArray(Int32Array, cap); T.leftr = simSharedArray(Int32Array, cap); T.lcnt = simSharedArray(Int32Array, Math.ceil(cap / 64) + 64);
        simParallelBind('ord.left', T.left); simParallelBind('ord.leftr', T.leftr); simParallelBind('ord.lcnt', T.lcnt);
    }
    return T;
}
// An entry's row (once, at the tick it is taken): each navigation's
// destination as _issueFlowOrder's, from its first unit (the admission's:
// the first id of the layer, the same on every peer) and its tile; wide
// when NAV_GROUP_MIN or more of the order's units are of the layer.
function _ordPickPublish(e, row) {
    const T = _ordPick, S = _simUnitState, c = S.columns, map = _unitByIdMap(), R = T.tab, b = row * ORD_TAB_W;
    const targetGx = Math.floor(e.targetX / TILE), targetGy = Math.floor(e.targetY / TILE);
    R.fill(0, b, b + ORD_TAB_W);
    R[b] = e.seq; R[b + 1] = e.playerId; R[b + 2] = e.cmd;
    R[b + 3] = e.cmd === CMD_ATTACK_MOVING ? targetGx : -1; R[b + 4] = e.cmd === CMD_ATTACK_MOVING ? targetGy : -1;
    R[b + 5] = targetGx * TILE + 16; R[b + 6] = targetGy * TILE + 16; R[b + 7] = -1; R[b + 8] = -1;
    for (let p = 0; p < 2; p++) {
        if (!(e.kc[p] > 0)) continue;
        const profile = p === 1 ? NAV_PROFILE_AIR : NAV_PROFILE_GROUND, u = e.kf[p] >= 0 ? map.get(e.kf[p]) : undefined;
        const s = u !== undefined && u._us === c ? u._si : -1;
        navEnsure(profile);
        const ugx = s >= 0 ? Math.floor(c.x[s] * 0.125 / TILE) : targetGx, ugy = s >= 0 ? Math.floor(c.y[s] * 0.125 / TILE) : targetGy;
        const fd = findNearestWalkable(targetGx, targetGy, ugx, ugy, u);
        const to = navApproachTile(profile, fd.y * GRID_W + fd.x);
        if (to < 0) continue;
        const wide = e.kc[p] >= NAV_GROUP_MIN;
        R[b + 7 + p] = to; R[b + 9 + p] = wide ? 1 : 0;
    }
    T.tcnt.fill(0, row * 4, row * 4 + 4);
}
// After the movement (main.js gameTick): the rows' units taken (their
// entries' live counts and sums), the units the pickup left given the order
// by the JavaScript (in id order, per order), the taken orders done.
function orderPickupFinish() {
    const T = _ordPick, rows = T.rows;
    if (!rows) return;
    T.rows = 0; T.hdr[0] = 0;
    const S = _simUnitState, ran = typeof _simMoveRanTick !== 'undefined' && _simMoveRanTick === gameTime;
    const left = ran ? new Array(rows).fill(null) : null;
    if (ran && S) {
        const per = simMovePick.per, jobs = simMovePick.jobs;
        for (let k = 0; k < jobs; k++) for (let i = k * per, e = i + T.lcnt[k]; i < e; i++) { const u = S.owners.at(T.left[i]); if (u) (left[T.leftr[i]] ||= []).push(u); }
    }
    for (let r = 0; r < rows; r++) {
        const e = T.list[r];
        e.live -= T.tcnt[r * 4]; e.sum = (e.sum - T.tcnt[r * 4 + 1]) | 0;
        if (left && left[r]) { try { _issueGroupMoveOrderList(_unitsInIdOrder(left[r]), e.playerId, e.cmd, e.targetX, e.targetY); } catch (err) { reportRuntimeError('queued order', err); } }
    }
    // (Every unit of a taken order the movement's: the order done. A stamp it left is cleared by the next pickup.)
    for (const e of T.list) { const qi = _orderQueue.indexOf(e); if (qi >= 0) _orderDone(qi); }
    T.list.length = 0;
}

// Actions come from other players' machines. Malformed fields are dropped or
// clamped the same way on every peer, so a bad action can neither throw
// halfway, loop for long, nor act for another team.
const ACTION_MAX_COUNT = 100;
// A build order's count is the stacks it orders up to (no loop per stack):
// the build level slider's L17 is 65536; at most an Int32 stacks column's.
const ACTION_MAX_PLACE_COUNT = 1 << 30;
const LOCKSTEP_MAX_ACTIONS_PER_PACKET = 256;
// The match's commands only the host gives (worker.js queueHostAdminAction):
// a guest's are dropped (_hostSanitizeTickPacket); the host's go in its
// packet also while it does not play (maybeBuildHostBundle).
const HOST_ADMIN_ACTIONS = new Set(['forceResignTeam']);
// (No real limit: a selection is one command whatever its size.)
const ACTION_MAX_UNIT_IDS = 1 << 30;
const ACTION_MAX_TOWER_COORDS = 5000;
// Buildings per setRallyMany action (coords: gx, gy, ...).
const ACTION_MAX_RALLY_COORDS = 5000;

function _actionInt(v) {
    return (typeof v === 'number' && Number.isFinite(v)) ? Math.floor(v) : null;
}

function _actionNum(v) {
    return (typeof v === 'number' && Number.isFinite(v)) ? v : null;
}

// Never a name objects inherit ('__proto__', 'constructor'...): these strings
// index lookup tables. A fixed list, not `in Object.prototype`, which differs
// between browsers and would make peers disagree.
const ACTION_RESERVED_STRINGS = new Set(['__proto__', 'constructor', 'prototype', 'hasOwnProperty', 'isPrototypeOf',
    'propertyIsEnumerable', 'toLocaleString', 'toString', 'valueOf', '__defineGetter__', '__defineSetter__',
    '__lookupGetter__', '__lookupSetter__', 'toSource', 'watch', 'unwatch']);

function _actionStr(v) {
    return (typeof v === 'string' && !ACTION_RESERVED_STRINGS.has(v)) ? v.slice(0, 64) : null;
}

// An action's ids' duplicate stamps (sanitizeAction): per slot, the unit
// columns' idStp (allocated with the slots, never by unit id: ids grow
// without bound). Peer-local scratch.
let _actionIdStampNow = 0;
function _actionIdStampNext() {
    if (++_actionIdStampNow >= 0x7fffffff) { const c = _orderCols(); if (c) c.idStp.fill(0); _actionIdStampNow = 1; }
    return _actionIdStampNow;
}
// (The unit columns, or null: before the match's units.)
function _orderCols() { const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null; return S && S.cap > 0 ? S.columns : null; }

// Big orders' id loops warmed up (compiled) early in a match, not at its
// first big order: a select-all ctrl click's first admission was ~280 ms
// cold, ~50 warm. On the match's own shapes: its units' ids as a click sends
// them (uidz, parsed as a packet's lists are), a rally's tile keys over its
// buildings. For no player (-1000): nothing stamped or written.
let _actionSanitizeWarm = false;
function actionSanitizeWarm() {
    if (_actionSanitizeWarm) return;
    _actionSanitizeWarm = true;
    const real = [];
    for (let i = 0; i < units.length && real.length < 20000; i++) { const u = units[i]; if (u && !u.dead) real.push(u.id); }
    if (real.length) {
        const raw = JSON.parse(JSON.stringify({ action: 'move', uidz: actionIdsEncode(real), targetX: 0, targetY: 0 }));
        const hold = JSON.parse(JSON.stringify({ action: 'hold', unitIds: real.slice(0, 5000) }));
        // (For no player: nothing stamped, no entry; the ids' copy and join warmed.)
        for (let k = 0; k < 8; k++) { const x = sanitizeAction(raw); const q = _orderSeq; _orderAdmit(x.unitIds, x.unitIds.length, -1000, CMD_MOVING, 'move', 0, 0, 0); _orderSeq = q; sanitizeAction(hold); }
    }
    const keys = [];
    for (const list of [barracks, collectorSpawners]) for (const b of list) { if (keys.length >= 20000) break; if (b && b.gx >= 0) keys.push(b.gy * GRID_W + b.gx); }
    if (keys.length) {
        keys.sort((x, y) => x - y);
        const r = JSON.parse(JSON.stringify({ action: 'setRallyMany', tkz: actionIdsEncode(keys), targetX: 0, targetY: 0 }));
        for (let k = 0; k < 8; k++) _rallySetTiles(sanitizeAction(r), -1000);
    }
}
// The distinct ids of a list in the order given, at most ACTION_MAX_UNIT_IDS
// (sanitizeAction: a stamp per unit's slot, no set of them), of units there
// are: an id no unit has does nothing in any action, so it is dropped (a unit
// outside the columns keeps its id, its duplicates by a set: rare).
const _actionCleanP = new Float64Array(4);
function _actionCleanIds(ids) {
    const clean = [];
    _actionCleanIdsInto(ids, clean);
    return clean;
}
// (A move order's clean ids: grown to the largest order, _processRawAction.)
let _actionMoveIds = new Float64Array(65536);
let _actionMoveIdsBusy = false;
const _actionMoveIdCount = Symbol('borrowed move ID count');
function _actionCleanIdsInto(ids, clean) {
    const now = _actionIdStampNext(), map = _unitByIdMap(), c = _orderCols(), st = c ? c.idStp : null;
    let written = 0;
    // Large selections: validate JS values once, then probe/deduplicate on
    // the existing numeric tables. No object lookup or per-ID heap check.
    // Loose units/page views keep the scalar path, including arbitrary IDs.
    if (ids.length >= 256 && st && map instanceof UnitIdIndex && !map.loose.size && map._ok() && map.S.columns === c
        && typeof _simWasmX?.k_uid_clean === 'function') {
        const Q = orderQueueReserve(), P = _actionCleanP;
        P[1] = map.mask; P[2] = now;
        for (let i = 0; i < ids.length && written < ACTION_MAX_UNIT_IDS;) {
            let n = 0;
            for (; i < ids.length && n < Q.ids.length; i++) {
                const id = ids[i];
                if (typeof id === 'number' && Number.isInteger(id) && id >= -2147483648 && id <= 2147483647) Q.ids[n++] = id;
            }
            if (!n) continue;
            P[0] = n; P[3] = ACTION_MAX_UNIT_IDS - written;
            simRustDirect('k_uid_clean', [Q.ids, map.t, c.id, c.live, st, Q.out, Q.cnt], P);
            // The kernel reports how many IDs survived. Size the JS result
            // once per batch instead of growing its backing store with push.
            const count = Q.cnt[0];
            if (clean !== _actionMoveIds) clean.length = written + count;
            for (let j = 0; j < count; j++) clean[written++] = Q.out[j];
        }
        return written;
    }
    let odd = null;
    for (let i = 0; i < ids.length && written < ACTION_MAX_UNIT_IDS; i++) {
        const id = ids[i];
        if (!(typeof id === 'number' && Number.isInteger(id))) continue;
        const u = map.get(id);
        if (u === undefined) continue;
        if (st && u._us === c && u._si >= 0) { const s = u._si; if (st[s] === now) continue; st[s] = now; }
        else if ((odd || (odd = new Set())).has(id)) continue;
        else odd.add(id);
        clean[written++] = id;
    }
    return written;
}
// (The ids' wire form, actionIdsEncode / actionIdsDecode: utils/id_codec.js.)
const _actionTileFields = ['gx', 'gy', 'targetGx', 'targetGy'];
const _actionIntFields = ['targetId', 'unitId', 'targetUnitId', 'targetTeam', 'unitLevel', 'fromIndex', 'toIndex'];
const _actionStringFields = ['itemType', 'kind', 'key', 'statKey', 'targetType', 'mode', 'unitType'];
const _actionIdSetValue = { value: null, writable: true, configurable: true };
function _actionStoreIdSet(action, set) {
    _actionIdSetValue.value = set;
    Object.defineProperty(action, 'unitIdSet', _actionIdSetValue);
    _actionIdSetValue.value = null;
}
const _actionIdSetAccessor = {
    configurable: true, enumerable: false,
    get() { const set = new Set(this.unitIds); _actionStoreIdSet(this, set); return set; },
    set(value) { _actionStoreIdSet(this, value); }
};
const _actionHiddenValue = { value: null, enumerable: false, configurable: true };
const _actionRawRallyCoords = Symbol('raw rally coordinates');
const _actionImmediate = Symbol('immediate action');
// Preparation: what a command's apply needs that reads no game state (its
// ids decoded, its tiles packed), made when its tick reaches the simulation
// (sim_worker.js, the tick stream: before the tick runs, outside it), kept
// by the command's object. Its apply reads the state (which units, which
// towers there are) only. Without it (a command applied as it comes) the
// apply makes the same.
const _actionPrep = new WeakMap(), _actionPrepared = Symbol('prepared action');
function actionPrepare(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.action !== 'string' || _actionPrep.has(raw)) return;
    const p = {};
    // (Ids sent compactly, but a move order's: its admission decodes those straight into its scratch.)
    if (typeof raw.uidz === 'string' && !Array.isArray(raw.unitIds) && raw.action !== 'move' && raw.action !== 'attackMove') p.ids = _actionIdsDecodeW(raw.uidz);
    if (raw.action === 'towerTarget' && Array.isArray(raw.towerCoords)) p.tiles = _actionTowerTiles(raw.towerCoords);
    if (_UNIT_CMD_OPS[raw.action] || raw.action === 'resizeUnitGroup' || ((Array.isArray(raw.unitIds) || p.ids) && raw.action !== 'move' && raw.action !== 'attackMove')) p.ids32 = _actionIds32(p.ids || raw.unitIds, raw.unitId);
    if (raw.action === 'setRallyMany' || raw.action === 'setRally' || raw.action === 'setToggleMany') p.tiles = _actionRallyTiles(raw);
    if (raw.action === 'spawnCounts' && typeof raw.tkz === 'string') p.keys = _actionIdsDecodeW(raw.tkz);
    _actionPrep.set(raw, p);
}
// (A wire list decoded by the wasm decoder (k_ids_decode) into the order
// queue's scratch, copied out: an Int32Array. Without the kernels: JS.)
function _actionIdsDecodeW(s) {
    if (typeof s !== 'string') return new Int32Array(0);
    if (typeof _simWasmX === 'undefined' || !_simWasmX || typeof _idsDecode !== 'function') return Int32Array.from(actionIdsDecode(s));
    const n = _idsDecode(s, 1 << 30, true, false);
    return orderQueueReserve().ids.slice(0, n);
}
function actionsPrepare(list) { if (Array.isArray(list)) for (const a of list) actionPrepare(a); }
// (A rally order's tiles, on the map: its tile keys (tkz), its coordinate
// pairs, or its one building's tile.)
function _actionRallyTiles(raw) {
    const W = GRID_W, H = GRID_H, N = W * H;
    if (typeof raw.tkz === 'string') {
        const k = _actionIdsDecodeW(raw.tkz), t = new Int32Array(k.length);
        let n = 0;
        for (let i = 0; i < k.length; i++) { const v = k[i]; if (v >= 0 && v < N && v === Math.floor(v)) t[n++] = v; }
        return t.subarray(0, n);
    }
    const c = raw.action === 'setRally' ? [raw.gx, raw.gy] : Array.isArray(raw.coords) ? raw.coords : [];
    const t = new Int32Array(c.length >> 1);
    let n = 0;
    for (let i = 0; i + 1 < c.length; i += 2) {
        const gx = _actionInt(c[i]), gy = _actionInt(c[i + 1]);
        if (gx !== null && gy !== null && gx >= 0 && gy >= 0 && gx < W && gy < H) t[n++] = gy * W + gx;
    }
    return t.subarray(0, n);
}
// (A unit command's ids as whole numbers, Int32: a kill's one unitId first.)
function _actionIds32(ids, one) {
    // (Decoded from the wire already (_actionIdsDecodeW): whole Int32s, used as they are.)
    if (ids instanceof Int32Array && !Number.isInteger(one)) return ids;
    const list = Array.isArray(ids) || ArrayBuffer.isView(ids) ? ids : [], extra = Number.isInteger(one) ? 1 : 0, t = new Int32Array(list.length + extra);
    let n = 0;
    if (extra) t[n++] = one;
    for (let i = 0; i < list.length; i++) { const v = list[i]; if (typeof v === 'number' && Number.isInteger(v) && v >= -2147483648 && v <= 2147483647) t[n++] = v; }
    return n === t.length ? t : t.subarray(0, n);
}
// (A tower order's tiles: -1 a pair not whole numbers or off the map.)
function _actionTowerTiles(coords) {
    const n = Array.isArray(coords) ? coords.length : 0, t = new Int32Array(n);
    for (let i = 0; i < n; i++) {
        const c = coords[i], gx = c && _actionInt(c.gx), gy = c && _actionInt(c.gy);
        t[i] = gx === null || gy === null || gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H ? -1 : gy * GRID_W + gx;
    }
    return t;
}
const _actionEmptyIds = Object.freeze([]);
function _actionDefineHidden(action, key, value) {
    _actionHiddenValue.value = value;
    Object.defineProperty(action, key, _actionHiddenValue);
    _actionHiddenValue.value = null;
}
function sanitizeAction(raw, immediate = false, moveIds = null) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.action !== 'string') return null;
    let a = { ...raw };
    const prep = _actionPrep.get(raw);
    if (prep) _actionDefineHidden(a, _actionPrepared, prep);
    // (Ids sent compactly: the list they stand for.)
    // (A move order's: kept as it came, decoded by the queue's admission
    // straight into its scratch (_queueGroupMoveOrder; the kernel takes each
    // unit once, the player's own only); others' as a list.)
    if (typeof a.uidz === 'string') {
        if (!Array.isArray(a.unitIds) && (a.action === 'move' || a.action === 'attackMove')) { _actionDefineHidden(a, '_uidz', a.uidz); a.unitIds = []; }
        else if (!Array.isArray(a.unitIds)) a.unitIds = prep && prep.ids ? prep.ids : actionIdsDecode(a.uidz);
        delete a.uidz;
    }
    for (let i = 0; i < _actionTileFields.length; i++) { const k = _actionTileFields[i]; if (k in a) a[k] = _actionInt(a[k]) ?? -1; }
    // World positions stay on the map (paths and tiles are looked up there).
    if ('targetX' in a) { let v = _actionNum(a.targetX); a.targetX = v === null ? null : Math.max(0, Math.min(GRID_W * TILE - 1, v)); }
    if ('targetY' in a) { let v = _actionNum(a.targetY); a.targetY = v === null ? null : Math.max(0, Math.min(GRID_H * TILE - 1, v)); }
    for (let i = 0; i < _actionIntFields.length; i++) { const k = _actionIntFields[i]; if (k in a) a[k] = _actionInt(a[k]); }
    for (let i = 0; i < _actionStringFields.length; i++) { const k = _actionStringFields[i]; if (k in a) a[k] = _actionStr(a[k]); }
    if ('itemType' in a && !(a.itemType && Object.prototype.hasOwnProperty.call(BASE_CARD_TYPES, a.itemType))) a.itemType = null;
    if ('count' in a) a.count = Math.max(1, Math.min(a.action === 'place' ? ACTION_MAX_PLACE_COUNT : ACTION_MAX_COUNT, _actionInt(a.count) ?? 1));
    // (Each id once, in the order given.)
    const rawIds = Array.isArray(a.unitIds) ? a.unitIds : null;
    const clean = moveIds || (rawIds && (!immediate || rawIds.length)
        ? _actionCleanIds(rawIds) : immediate ? _actionEmptyIds : []);
    if (moveIds) a[_actionMoveIdCount] = rawIds ? _actionCleanIdsInto(rawIds, moveIds) : 0;
    a.unitIds = clean;
    // (Distinct now: the order queue takes them as they are.)
    _actionDefineHidden(a, '_idsDistinct', clean);
    // Membership tests against every unit: a set, not a scan of the ids
    // (made at its first use: a move order needs none).
    if (immediate) _actionDefineHidden(a, _actionImmediate, true);
    else Object.defineProperty(a, 'unitIdSet', _actionIdSetAccessor);
    if ('towerCoords' in a && !(immediate && a.action === 'towerTarget')) {
        let coords = Array.isArray(a.towerCoords) ? a.towerCoords : [];
        a.towerCoords = [];
        for (let i = 0; i < coords.length && a.towerCoords.length < ACTION_MAX_TOWER_COORDS; i++) {
            let c = coords[i];
            let gx = c && _actionInt(c.gx), gy = c && _actionInt(c.gy);
            if (gx !== null && gy !== null) a.towerCoords.push({ gx, gy });
        }
    }
    // (A rally's tile keys: a string, decoded as it is applied, at most a
    // key a tile: _rallySetTiles.)
    if ('tkz' in a && typeof a.tkz !== 'string') delete a.tkz;
    if ('coords' in a) {
        let coords = Array.isArray(a.coords) ? a.coords : [];
        if (immediate && a.action === 'setRallyMany' && coords.length >= 64) {
            // The immediate dispatch validates and packs these into its
            // reserved tile buffer. The packet array stays read-only.
            _actionDefineHidden(a, _actionRawRallyCoords, true);
        } else {
            a.coords = [];
            for (let i = 0; i + 1 < coords.length; i += 2) {
                let gx = _actionInt(coords[i]), gy = _actionInt(coords[i + 1]);
                if (gx !== null && gy !== null) a.coords.push(gx, gy);
            }
        }
    }
    if ('target' in a) {
        let t = a.target;
        a.target = (t && typeof t === 'object' && typeof t.type === 'string')
            ? { type: t.type, id: _actionInt(t.id), gx: _actionInt(t.gx) ?? -1, gy: _actionInt(t.gy) ?? -1 }
            : null;
    }
    return a;
}

// Actions are never deferred: each whole at its tick, in order. A backlog
// comes only from an older snapshot (its actions then, whole, at once);
// each action has its arrival (a sequence, state).
let _actionBacklog = [], _actionArrival = 0;
// (In a snapshot: the arrival; older ones' marks are not read.)
function actionEarlySnapshot() { return { arrival: _actionArrival, marks: [], lives: [], v: 3 }; }
function actionEarlyRestore(v) { _actionArrival = v && Number.isFinite(v.arrival) ? v.arrival : 0; }
// (seq: its arrival, -1 unknown (an old snapshot's).)
function _processRawAction(raw, playerId, seq = -1) {
    const borrow = !_actionMoveIdsBusy && Array.isArray(raw?.unitIds)
        && (raw.action === 'move' || raw.action === 'attackMove');
    if (borrow) { _actionMoveIdsBusy = true; if (raw.unitIds.length > _actionMoveIds.length) _actionMoveIds = new Float64Array(1 << Math.ceil(Math.log2(raw.unitIds.length))); }
    try {
        _dispatchRawAction(raw, playerId, borrow ? _actionMoveIds : null);
    } finally {
        if (borrow) _actionMoveIdsBusy = false;
    }
}
function _dispatchRawAction(raw, playerId, moveIds) {
    let a = sanitizeAction(raw, true, moveIds);
    if (!a) return;
    // One bad action must not take the rest of the tick's actions with
    // it (it throws the same way on every peer).
    try { processAction(a, playerId); } catch (err) { reportRuntimeError('action ' + a.action, err); }
    // (A building's order: its new state shown at the next tick, not the
    // presentation's next pass over every structure. Presentation only.)
    if (a && Number.isFinite(a.gx) && Number.isFinite(a.gy) && typeof simPresentTileDirty === 'function') simPresentTileDirty(a.gx, a.gy);
}
// (A backlog only from an older snapshot: every action of it now, in order.)
function _actionBacklogDrain() {
    if (!_actionBacklog.length) return;
    const B = _actionBacklog;
    _actionBacklog = [];
    for (const e of B) _processRawAction(e[1], e[0], e[2]);
}
function processActions(actions, playerId) {
    if (!Array.isArray(actions)) return;
    const t0 = performance.now();
    try { _processActions(actions, playerId); } finally { simOrderStats.actionsMs += performance.now() - t0; }
}
// Every action whole at its tick, in its order (no budget: what an action
// costs is its preparation's and its kernels', not a reason to defer it).
function _processActions(actions, playerId) {
    // (The unit index built after the last tick, and what of it reads live
    // state, done before an action changes anything.)
    if (typeof spatialIndexPrebuildSettle === 'function') spatialIndexPrebuildSettle();
    if (simAi !== null) simAi.tilesSettle();
    structProgressBatchBegin();
    try {
        _actionBacklogDrain();
        for (let raw of actions) _processRawAction(raw, playerId, _actionArrival++);
    } finally { structProgressFlush(); }
}
// At gameTick's start: an older snapshot's backlog, whole.
function actionBacklogTick() {
    if (_actionBacklog.length) {
        if (typeof spatialIndexPrebuildSettle === 'function') spatialIndexPrebuildSettle();
        _actionBacklogDrain();
    }
}
function actionBacklogSnapshot() { return _actionBacklog.map(e => [e[0], e[1], e[2]]); }
function actionBacklogRestore(rows) {
    _actionBacklog = Array.isArray(rows) ? rows.filter(r => Array.isArray(r) && (r.length === 2 || r.length === 3)).map(r => [r[0] | 0, r[1], Number.isFinite(r[2]) ? r[2] : -1]) : [];
}
// (The state hash's share: each waiting action's player and content, in
// order (its kind and size alone, summed, missed a changed destination and
// a changed order: audit 2026-10-15). Each action's digest is made once.)
const _actionDigests = new WeakMap();
function _actionDigest(raw) {
    if (!raw || typeof raw !== 'object') return 0;
    let d = _actionDigests.get(raw);
    if (d !== undefined) return d;
    // (Its own fields as a snapshot carries them: not the ones processing
    // adds (_..., unitIdSet), which a restored copy lacks.)
    let h = 2166136261 | 0;
    for (const k of Object.keys(raw).sort()) {
        if (k.charCodeAt(0) === 95 || k === 'unitIdSet') continue;
        const v = raw[k];
        if (typeof v === 'function' || v === undefined) continue;
        h = _lsHashStr(h, k);
        h = _lsHashValue(Math.imul(h ^ 58, 16777619), v);
    }
    d = h | 0;
    _actionDigests.set(raw, d);
    return d;
}
function actionBacklogChecksum() {
    let h = Math.imul(_actionBacklog.length + 1, 2654435761) | 0;
    for (const [p, raw, seq] of _actionBacklog) {
        h = Math.imul(h ^ (p | 0), 16777619);
        h = Math.imul(h ^ _actionDigest(raw), 2246822519);
        h = Math.imul(h ^ (seq | 0), 16777619);
    }
    h = Math.imul(h ^ (_actionArrival | 0), 2246822519);
    return h | 0;
}

// Move and attack-move orders go into a queue at once (_queueGroupMoveOrder)
// and their units are applied over at most ORDER_DRAIN_STEPS steps
// (_runQueuedOrders): an order of up to ORDER_NOW units at once, a bigger one
// spread evenly over the steps to its deadline (e.due). A later order (or any
// other order) for a unit takes it from the queued ones, so the latest order
// always wins. Admission and take are kernels over the unit columns
// (wasm/src/ord.rs); the queue is simulation state (snapshotted with the
// globals). A select-all ctrl click's 290k units took ~50 steps at the
// per-tick budgets this replaced.
const ORDER_DRAIN_STEPS = 4, ORDER_NOW = 4096;
let _orderQueue = [];
// Per player, each unit's latest order (its queue entry's seq, or a drop's):
// a queued unit is applied only by the entry that ordered it last, so a new
// order supersedes the queued ones by stamping its own units (no pass over
// everything queued: ten ctrl-click orders over 56k queued units scanned
// 560k ids). Cleared when the queue empties. An applied unit's stamp is
// cleared (0), and each entry counts its units still to apply (live, less
// those ordered again since): an entry whose units were all ordered again
// is dropped at once, not walked id by id (a click's 158k superseded ids
// cost ~9 ms a tick).
let _orderSeq = 0, _orderBySeq = new Map();
// (A unit's stamp changing from `old`: that entry has one live unit less.
// The last entry looked up is kept: a new order's units mostly come from
// one earlier order.)
let _orderSupSeq = 0, _orderSupEntry = null;
function _orderStampSuperseded(old, id) {
    if (!(old > 0)) return;
    if (old !== _orderSupSeq) { _orderSupSeq = old; _orderSupEntry = _orderBySeq.get(old) || null; }
    if (_orderSupEntry) { _orderSupEntry.live--; _orderSupEntry.sum = (_orderSupEntry.sum - _orderIdH(id)) | 0; }
}
// (A queued unit's share of its entry's sum: the entry's units still to
// apply, order-free, kept as they are applied or ordered again; the state
// hash reads it, orderQueueChecksum.)
function _orderIdH(id) { const x = Math.imul((id | 0) ^ 0x5bd1e995, 2654435761); return (x ^ (x >>> 15)) | 0; }
// The stamps: per slot, the unit columns' ordSq (allocated with the slots,
// zeroed with one; never by unit id: ids grow without bound). One table for
// every player: a player's order stamps its own units only (another's do
// nothing for it), and reads 0 for others'. T: the player's view, { p }.
const _orderSeqViews = [];
function _unitOrderSeqOf(p) { return _orderSeqViews[p] || (_orderSeqViews[p] = { p }); }
// (The slot of the player's unit with that id, -1 none.)
function _orderStampSlot(T, id, map = _unitByIdMap(), c = _orderCols()) {
    const u = map.get(id);
    return c && u !== undefined && u._us === c && u._si >= 0 && c.owner[u._si] === T.p ? u._si : -1;
}
// (A unit's queued order: its entry, null none; pathfinding.js order codes.)
function orderQueuedOf(u) { const c = u && u._us; return c && u._si >= 0 && c.ordSq ? _orderBySeq.get(c.ordSq[u._si]) || null : null; }
function _orderSeqNext() {
    if (_orderSeq >= 0x7ffffff0) { const c = _orderCols(); if (c) c.ordSq.fill(0); _orderSeq = 0; }
    return ++_orderSeq;
}
// A command's units off their queued move orders by the kernel (wasm/src/ord.rs
// k_order_drop): its prepared ids (else its ids), the entries' counts back.
function _orderDropKernel(a, playerId) {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, c = S && S.columns, map = _unitByIdMap();
    if (!c || !(_simWasmX && _simWasmX.k_order_drop) || !(map instanceof UnitIdIndex) || map.loose.size || !map._ok() || map.S.columns !== c) return false;
    const pre = a[_actionPrepared], ids = pre && pre.ids32 ? pre.ids32 : _actionIds32(a.unitIds, a.unitId), n = ids.length;
    if (!n) return true;
    if (!_unitCmdScr) unitCmdReserve({ slots: S.cap });
    if (!_unitCmdIds || _unitCmdIds.length < n || !simHeapHas(_unitCmdIds)) {
        const m = Math.max(65536, 1 << Math.ceil(Math.log2(n)));
        _unitCmdIds = simHeapArray(Int32Array, m); _unitCmdOut = simHeapArray(Int32Array, m); _unitCmdPaths = simHeapArray(Int32Array, m);
    }
    _unitCmdIds.set(ids);
    const Q = orderQueueReserve(), E = Math.min(_orderQueue.length, ORDER_ENTRIES_MAX);
    for (let k = 0; k < E; k++) { Q.eseq[k] = _orderQueue[k].seq; Q.edl[k] = 0; Q.eds[k] = 0; }
    const P = _unitCmdP;
    P.fill(0); P[0] = n; P[1] = map.mask; P[2] = playerId; P[3] = E;
    simRustDirect('k_order_drop', [_unitCmdIds, map.t, c.id, c.live, c.owner, c.ordSq, Q.eseq, Q.edl, Q.eds], P);
    for (let k = 0; k < E; k++) if (Q.edl[k]) { const e = _orderQueue[k]; e.live += Q.edl[k]; e.sum = (e.sum + Q.eds[k]) | 0; }
    return true;
}
// A worker order onto a work target (workerAssign: a site to build, a gather
// target, a healer's queue, a lab), as a spawner's rally to it (wai.rs
// rally): one of the order's workers of that kind takes the target (the one
// holding it already, else the nearest: ord.rs k_assign_pick), the others
// walk there as a player's move (the move order's kernel, k_order_workers)
// and look for work about it when they arrive (its area's other sites,
// sources, queues). No target there for them (built meanwhile, gone): all of
// them walk there. (Each worker used to take the target in turn and let go of
// the one before it (_releaseManualWorkerAssignmentConflicts): the last kept
// it, the others stood idle where they were.)
const _WA_WB = ['', 'collector', 'astar_collector', 'salvager', 'builder', 'healer', 'researcher'];
let _waIds = null, _waOut = null;
const _waCnt = { a: null }, _waP = new Float64Array(12);
function _workerAssignOrder(a, playerId) {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, c = S && S.columns, map = _unitByIdMap();
    if (!c || !(map instanceof UnitIdIndex) || !map._ok() || map.S.columns !== c) throw new Error('workerAssign: no unit id table');
    const gx = a.targetGx, gy = a.targetGy, tt = a.targetType;
    // Its kind of worker (one a collector type gathering there) and the target for it.
    let types = [], target = null, gather = null;
    if (tt === 'build') {
        types = ['builder'];
        target = _getBuilderWorkTargetAt(gx, gy, playerId, true);
    } else if (_isCollectorGatherTargetType(tt)) {
        for (const cfg of RESOURCE_TYPE_LIST) if (cfg && (tt === cfg.mineTileType || tt === cfg.farmKey)) types.push(cfg.collectorUnitKey);
        // (The first type with a valid target there takes it; the others' workers walk there.)
        for (const wt of types) {
            const g = _getGatherTargetAtForCollectorWorkerType(wt, gx, gy, playerId, tt);
            if (g && _isValidGatherTargetForCollectorWorkerType(wt, g.target, g.type, playerId)) { gather = g; target = g.target; types = [wt].concat(types.filter(t => t !== wt)); break; }
        }
    } else if (tt === 'queue') {
        types = ['healer'];
        const q = getTileEntityRef(gx, gy);
        target = q && q.owner === playerId && ((q instanceof Barrack) || isSpawnerEntity(q)) && _isHealerQueueAnchorTarget(q, playerId) ? q : null;
    } else if (tt === 'research') {
        types = ['researcher'];
        const r = getTileEntityRef(gx, gy);
        target = _isResearcherTargetBuilding(r, playerId) ? r : null;
    } else return;
    let tmask = 0;
    for (const wt of types) { const i = _WA_WB.indexOf(wt); if (i > 0) tmask |= 1 << i; }
    // The one to take it of that type only (types[0]: the target's).
    const wt = types[0], rtype = tt === 'build' ? null : tt === 'queue' ? 'queue' : tt === 'research' ? 'research' : (gather ? gather.type : null);
    const slot = target ? _getWorkerReservationSlotIndex(target, wt) : -1, other = slot >= 0 ? workerReservedAt(slot) : null;
    const holder = other && !other.dead && other.owner === playerId && other.workerType === wt ? other : null;
    const pre = a[_actionPrepared], ids = pre && pre.ids32 ? pre.ids32 : _actionIds32(a.unitIds, a.unitId), n = ids.length;
    if (!n) return;
    if (!_waIds || _waIds.length < n + 1 || !simHeapHas(_waIds)) {
        const m = Math.max(1024, 1 << Math.ceil(Math.log2(n + 1)));
        _waIds = simHeapArray(Int32Array, m); _waOut = simHeapArray(Int32Array, m);
    }
    if (!_waCnt.a || !simHeapHas(_waCnt.a)) _waCnt.a = simHeapArray(Int32Array, 4);
    _waIds.set(ids);
    const P = _waP, C = _waCnt.a, wb = _WA_WB.indexOf(wt);
    // (The one taking it of the target's type (P[8]), the others of the order's types (P[3]) listed for the walk.)
    P.fill(0); P[0] = n; P[1] = map.mask; P[2] = playerId; P[3] = tmask; P[4] = target ? 1 : 0;
    P[5] = gx * TILE + TILE / 2; P[6] = gy * TILE + TILE / 2; P[7] = holder ? holder.id : 0; P[8] = target && wb > 0 ? 1 << wb : 0;
    simRustDirect('k_assign_pick', [_waIds, map.t, c.id, c.live, c.owner, c.dead, c.isWk, c.wkIx, c.wbType, c.x, c.y, _waOut, C], P);
    let m = C[0];
    const pickId = C[1] >= 0 ? C[2] : 0, u = pickId ? getUnitById(pickId) : null;
    if (u && !_workerAssignTake(u, target, wt, rtype, gather, holder, playerId)) _waOut[m++] = u.id;
    if (m > 0) _orderAdmit(_waOut, m, playerId, CMD_MOVING, 'move', gx * TILE + TILE / 2, gy * TILE + TILE / 2, currentTick + ORDER_DRAIN_STEPS - 1);
}
// The order's one worker taking its target (workerAssign's, one unit): false
// when it cannot (it then walks there with the others).
function _workerAssignTake(u, target, wt, rtype, gather, holder, playerId) {
    const myGx = Math.floor(u.x / TILE), myGy = Math.floor(u.y / TILE);
    // (A collector holding it keeps it (its load under way); a builder, healer
    // or researcher holding it lets go of it for the player's choice.)
    if (holder && holder !== u) {
        if (gather) return false;
        _releaseManualWorkerAssignmentConflicts(u, target, rtype);
    }
    if (!_canAssignWorkerTargetExclusive(u, target, rtype)) return false;
    if (wt === 'builder') {
        // (The player's order builds it even with auto-build off for it.)
        target.buildEnabled = true;
        _clearWorkerTarget(u);
        _builderAssignTarget(u, target, myGx, myGy);
    } else if (gather) {
        _clearWorkerTarget(u);
        _setResourceCollectorPinnedTarget(u, gather.target, gather.type);
        _resourceCollectorAssignTarget(u, gather.target, gather.type, getResourceCollectorConfigByWorkerType(u.workerType));
    } else if (wt === 'healer') {
        _clearWorkerTarget(u);
        u._healerPinnedQueueTarget = target;
        if (_isHealerQueueTarget(target, playerId)) _setHealerQueueCommit(u, target);
        else _clearHealerQueueCommit(u);
        _healerFindTarget(u, myGx, myGy);
    } else if (wt === 'researcher') {
        _clearWorkerTarget(u);
        if (!_setWorkerTarget(u, target, 'research')) return false;
        u.workerState = 'MOVING_TO_RESEARCH';
        u._workerNextIdleRetargetTick = gameTime;
        u._researchSpawnerTarget = null;
        const path = _requestWorkerPath(u, myGx, myGy, target.gx, target.gy, null, null);
        if (path && path.length > 0) { u.path = path; u.pathIndex = 0; u.commandState = CMD_MOVING; }
        else u.commandState = CMD_IDLE;
    } else return false;
    return true;
}
function _dropQueuedOrderUnits(idSet, playerId) {
    if (!_orderQueue.length || !(idSet?.size ?? idSet?.length)) return;
    const T = _unitOrderSeqOf(playerId), map = _unitByIdMap(), c = _orderCols();
    const drop = id => {
        const s = _orderStampSlot(T, id, map, c);
        if (s < 0) return;
        _orderStampSuperseded(c.ordSq[s], id);
        c.ordSq[s] = 0;
    };
    if (Array.isArray(idSet)) {
        for (let i = 0; i < idSet.length; i++) drop(idSet[i]);
    } else if (Object.getPrototypeOf(idSet) === Set.prototype) {
        idSet.forEach(drop);
    } else {
        for (const id of idSet) drop(id);
    }
}
// The queue's buffers (wasm heap, bound for the order kernels), allocated at
// the match's start (orderQueueReserve), sized from the settings so every
// peer's are alike: an action's ids at most (ACTION_MAX_UNIT_IDS), the
// entries' slots (ord.ring: twice the units the budget reserves, the queued
// orders' slots in id order, entry after entry; compacted when full, the
// oldest order applied whole when even that has no room).
const ORDER_ENTRIES_MAX = 16384;
const _orderEntryPool = new Array(ORDER_ENTRIES_MAX);
let _orderEntryFree = 0;
let _orderEntryPoolReady = false;
function _newOrderEntry() {
    // (kc / kf: the movement's units of it by layer, ground and flying: how many, the first id; pub: its row this tick.)
    return { playerId: 0, cmd: 0, action: '', targetX: 0, targetY: 0, ro: 0, rn: 0, next: 0, seq: 0, live: 0, sum: 0, due: 0, kc: [0, 0], kf: [-1, -1], pub: false };
}
let _oq = null;
// Every work array the ticks use, made at the match's start (a new match,
// a whole restore) at its bound from the match's settings: the population
// the budget holds (units), the structure rows (structs), the map's tiles.
// Nothing is allocated during play: the wasm32 heap has 4 GiB, and a growth
// mid-match could find no room (sim_wasm.js simHeapPlayStats counts any).
// The simulation's only (the page runs startGame too).
// The population as the memory budget holds it (data_static.js
// memoryBudgetPop); a change remakes the stat tables, whose population-limit
// caps read it (a house's pop cap): tables made before with the menu's value
// differed from a peer's made after (a resync), a desync.
function _popBudgetApply(teamCount) {
    const before = CONFIG_MAX_POP;
    CONFIG_MAX_POP = memoryBudgetPop(CONFIG_MAX_POP, teamCount, GRID_W * GRID_H);
    if (CONFIG_MAX_POP !== before && typeof rebuildPrecomputedStatsMap === 'function') { PRECOMPUTED_STATS_READY = false; rebuildPrecomputedStatsMap(); }
}
function simMatchReserve() {
    if (typeof damageFlashReserve === 'function') damageFlashReserve(players.length);
    // (Where the ticks run: the wasm heap is up there; a page whose simulation
    // runs in its worker has none, simWasmInit.)
    if (typeof simWasmInit !== 'function' || !simWasmInit()) return;
    const teams = typeof activeTeamIds !== 'undefined' && Array.isArray(activeTeamIds) && activeTeamIds.length ? activeTeamIds.length : 2;
    const tiles = GRID_W * GRID_H, B = {
        units: memoryBudgetUnits(getConfiguredMaxPop(), teams, tiles), slots: typeof _simUnitState !== 'undefined' && _simUnitState ? _simUnitState.cap : 0,
        structs: typeof structOwnedRowsTotal === 'function' ? structOwnedRowsTotal() : tiles,
        mines: typeof structReserveRowsTotal === 'function' && typeof structOwnedRowsTotal === 'function' ? structReserveRowsTotal()-structOwnedRowsTotal() : 0,
        tiles, players: typeof players !== 'undefined' && players ? players.length : teams };
    _retirePlanReserve(Math.max(1024, B.slots));
    _unitGoneRoom(Math.max(1024, B.slots));
    simUnitFreeQueueReserve(_simUnitState);
    for (const f of [typeof navSubReserve === 'function' ? navSubReserve : null, typeof workerBrainReserve === 'function' ? workerBrainReserve : null,
        typeof workerAiReserve === 'function' ? workerAiReserve : null,
        typeof simSpawnBatchReserve === 'function' ? simSpawnBatchReserve : null, typeof simTileChangesReserve === 'function' ? simTileChangesReserve : null,
        typeof spawnerProductionReserve === 'function' ? spawnerProductionReserve : null, typeof workerSitesReserve === 'function' ? workerSitesReserve : null,
        typeof healerCandidatesReserve === 'function' ? healerCandidatesReserve : null, typeof adjacencyReserve === 'function' ? adjacencyReserve : null,
        typeof effRowsReserve === 'function' ? effRowsReserve : null, typeof simPresentStructReserve === 'function' ? simPresentStructReserve : null, typeof structRowsFreeReserve === 'function' ? structRowsFreeReserve : null, typeof pendingPathsReserve === 'function' ? pendingPathsReserve : null, typeof cloudTilesReserve === 'function' ? cloudTilesReserve : null, upkeepReserve, rzReserve, unitCmdReserve]) if (f) f(B);
    // (The navigation's build slots: flownav.js navReserve.)
    if (typeof navReserve === 'function') navReserve();
    // (The area index for range queries, per layout: unit.js areaRangeIndexEnsure.)
    if (typeof areaRangeIndexEnsure === 'function' && typeof areaNeighborIds !== 'undefined' && areaNeighborIds.length) areaRangeIndexEnsure();
    // (Last: every page of the heap made so far committed now, not at its first write in play.)
    if (typeof simHeapPrefault === 'function') simHeapPrefault();
}
// Finish world-dependent caches while the match/restore is still loading.
// Reservations run before entities exist; these need the completed world.
// No tick, command, production or worker decision is advanced here.
function simMatchPrepare() {
    if (typeof _simWasmX === 'undefined' || !_simWasmX) return;
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    if (S && S.unitsRef !== _simUnitsEpoch()) simUnitStateCollect();
    _unitByIdMap();
    _upkBuildingsStep();
    if (typeof _simMoveWalls === 'function') _simMoveWalls();
    if (typeof _simMoveAreaBoxes === 'function') _simMoveAreaBoxes();
    // The completed world's query index is derived state. Build and bind it
    // before multiplayer starts ticking, rather than on the first query.
    if (typeof spatialIndexEnsure === 'function') spatialIndexEnsure();
    // Build the actual world caches here, rather than merely executing a
    // warm-up pass whose answers would be discarded by the first tick.
    if (typeof _simMoveStructs === 'function') _simMoveStructs();
    if (typeof _wswStep === 'function') _wswStep(0, false);
    if (typeof _laserMapBuild === 'function') _laserMapBuild();
    if (typeof _navProfilesInUse === 'function') for (const p of _navProfilesInUse()) navEnsure(p);
    // (The acquisition's arrays at their match sizes, their pages written: unit.js acqReserve.)
    if (typeof acqReserve === 'function') acqReserve();
    // (The worker brains' sites and distance fields of the loaded world: worker.js workerBrainsPrewarm.)
    if (typeof workerBrainsPrewarm === 'function') workerBrainsPrewarm();
    simMatchPrewarm();
    // (The pages of the heap made since simMatchReserve's prefault (the world's caches above, a scene's or restore's
    // arrays: ~590 MB at chaos-300k-32k) written now too, not at their first use in play: the first restore's
    // reservation found them unwritten (55 ms of its decode). Incremental: pages already written are not touched.)
    if (typeof simHeapPrefault === 'function') simHeapPrefault();
}
// The arrays and bindings the tiers' first posts made in the match's first ticks (15-80 ms each in a 1M match), made
// now: the towers' acquisition snapshot, the worker search's requests, adjacency's layout tables, the hits'.
function simMatchPrewarm() {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    if (!S || !S.cap) return;
    if (typeof towerAcqPrewarm === 'function') towerAcqPrewarm(S.cap);
    if (typeof wsPrewarm === 'function') wsPrewarm();
    if (typeof _adjLayoutTables === 'function') _adjLayoutTables();
    if (typeof _hitArrays === 'function') { _hitArrays(S.cap, S.cap); _hitStArrays(16384); }
    unitGonePrewarm(S);
}
function orderQueueReserve() {
    if (!_orderEntryPoolReady) {
        for (let i = 0; i < ORDER_ENTRIES_MAX; i++) _orderEntryPool[i] = _newOrderEntry();
        _orderEntryFree = ORDER_ENTRIES_MAX;
        _orderEntryPoolReady = true;
    }
    const teams = typeof activeTeamIds !== 'undefined' && Array.isArray(activeTeamIds) && activeTeamIds.length ? activeTeamIds.length : 2;
    // (A command's ids: the match's units at most, its unit budget: no other limit.)
    const U = Math.max(65536, memoryBudgetUnits(getConfiguredMaxPop(), teams, GRID_W * GRID_H));
    const ring = 4 * U;
    // (An action's ids or a rally's tile keys: a player's structures at most;
    // their wire form's bytes: two a tile at most, ~14 an id.)
    const keys = Math.max(U, memoryBudgetBuildings(getConfiguredMaxPop(), teams, GRID_W * GRID_H)), bytes = Math.max(14 * U, 2 * GRID_W * GRID_H);
    // (Kept while the wasm heap holds them: a heap made since (the match's
    // first, a restarted worker's) gets them anew, the queued slots carried.)
    const inHeap = !_oq || typeof simHeapHas !== 'function' || simHeapHas(_oq.ring);
    if (_oq && _oq.ring.length === ring && _oq.ids.length === keys && _oq.bytes.length === bytes && inHeap) return _oq;
    const I = n => simSharedArray(Int32Array, n), m = U, was = _oq;
    // (The admission's and take's lists by job: each job's from its first
    // place, job * ORDER_KERNEL_PER_JOB; jc their counts, 8 words a job.)
    const per = ORDER_KERNEL_PER_JOB, jcJobs = Math.ceil(Math.max(keys, ring) / per) + 2;
    _oq = { ids: I(keys), keysOut: I(keys), bytes: simSharedArray(Uint8Array, bytes), out: I(keys), out2: I(m + per), loose: I(keys), eseq: I(ORDER_ENTRIES_MAX), edl: I(ORDER_ENTRIES_MAX), eds: I(ORDER_ENTRIES_MAX), cnt: I(8), jc: I(8 * jcJobs), jcCopy: new Int32Array(8 * jcJobs), ring: I(ring), top: 0 };
    for (const [k, v] of [['q.ids', _oq.ids], ['q.bytes', _oq.bytes], ['q.out', _oq.out], ['q.out2', _oq.out2], ['q.loose', _oq.loose], ['q.eseq', _oq.eseq], ['q.edl', _oq.edl], ['q.eds', _oq.eds], ['q.cnt', _oq.cnt], ['q.jc', _oq.jc], ['ord.ring', _oq.ring]]) simParallelBind(k, v);
    if (was) { _oq.top = Math.min(was.top, ring); _oq.ring.set(was.ring.subarray(0, _oq.top)); }
    // (The order move kernel's list: an entry's take at most.)
    if (_ordSlots && typeof simHeapHas === 'function' && !simHeapHas(_ordSlots)) _ordSlots = null;
    _ordSlotsRoom(m);
    // (The worker kernel's order lists too, sized as out2: made at the first order they were 8 MB in play.)
    _ordWReady(_oq.out2.length);
    return _oq;
}
function _ordSlotsRoom(n) {
    if (_ordSlots && _ordSlots.length >= n) return;
    _ordSlots = simSharedArray(Int32Array, simReserveCap(n, 16384)); _ordOut = simSharedArray(Int32Array, _ordSlots.length + ORDER_KERNEL_PER_JOB);
    // (The take's sort scratch: k_order_take.)
    _ordTmp = simSharedArray(Int32Array, _ordSlots.length);
    simParallelBind('ord.slots', _ordSlots); simParallelBind('ord.out', _ordOut); simParallelBind('ord.tmp', _ordTmp);
}
// Room for k more slots at the ring's top: the entries' slots still to apply
// moved to its start (in queue order), then, while that is not enough, the
// oldest order applied whole.
function _orderRingRoom(k) {
    const Q = _oq, R = Q.ring;
    if (Q.top + k <= R.length) return;
    let top = 0;
    for (const e of _orderQueue) { const n = e.rn - e.next; R.copyWithin(top, e.ro + e.next, e.ro + e.rn); e.ro = top; e.rn = n; e.next = 0; top += n; }
    Q.top = top;
    // (Still no room: the oldest orders' workers and held units applied now, their ring parts freed.)
    for (let qi = 0; Q.top + k > R.length && qi < _orderQueue.length; qi++) {
        const e = _orderQueue[qi];
        if (e.live > 0 && e.next < e.rn) { _orderTake(e); _orderRingRoom(0); }
    }
}
function _orderDone(qi) {
    const e = _orderQueue[qi];
    for (let i = qi + 1; i < _orderQueue.length; i++) _orderQueue[i - 1] = _orderQueue[i];
    _orderQueue.pop();
    _orderBySeq.delete(e.seq);
    if (_orderSupSeq === e.seq) { _orderSupSeq = 0; _orderSupEntry = null; }
    if (!_orderQueue.length) _oq.top = 0;
    if (_orderEntryFree < ORDER_ENTRIES_MAX) _orderEntryPool[_orderEntryFree++] = e;
}
// An order's ids (a list of integers; null: already in the queue's scratch,
// q.ids) made its units' latest order (the admission kernel): a new entry with
// their slots, due at `due`; units outside the columns (rare) ordered at once.
function _orderAdmit(ids, n, playerId, cmd, action, targetX, targetY, due) {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    if (!S || !S.cap || !(n > 0)) return null;
    const Q = orderQueueReserve(), A = Q.ids;
    n = Math.min(n, A.length);
    // (A typed list: one copy; then sorted, in place, when it is not.)
    if (ids === null) { } else if (ids !== _actionMoveIds && ArrayBuffer.isView(ids)) A.set(ids.subarray(0, n)); else for (let i = 0; i < n; i++) A[i] = ids[i];
    // (Decoded by the kernel: ascending already, _idsDecode.)
    if (ids !== null) {
        let sorted = true;
        for (let i = 1; i < n && sorted; i++) if (A[i] < A[i - 1]) sorted = false;
        if (!sorted) A.subarray(0, n).sort();
    }
    const U = unitIdIndex(), E = Math.min(_orderQueue.length, ORDER_ENTRIES_MAX);
    for (let k = 0; k < E; k++) { Q.eseq[k] = _orderQueue[k].seq; Q.edl[k] = 0; Q.eds[k] = 0; }
    // (Bound again only when they are other arrays: a binding reaches every helper.)
    if (Q.um !== U.ids) { simParallelBind('um.ids', U.ids); simParallelBind('um.slots', U.slots); Q.um = U.ids; }
    const seq = _orderSeqNext(), P = _simParams, per = ORDER_KERNEL_PER_JOB, jobs = Math.max(1, Math.ceil(n / per));
    P[0] = n; P[1] = U.n; P[2] = playerId; P[3] = seq; P[4] = E; P[5] = per;
    simParallelRun(SIM_KERNEL_ORDER_ADMIT, jobs);
    for (let k = 0; k < E; k++) if (Q.edl[k]) { const e = _orderQueue[k]; e.live += Q.edl[k]; e.sum = (e.sum + Q.eds[k]) | 0; }
    // (The jobs' counts kept: a full ring's room below takes an older order, which reuses q.jc.)
    const J = Q.jcCopy;
    J.set(Q.jc.subarray(0, 8 * jobs));
    // (Per job: listed (workers, held), loose, sum, the movement's by layer and their first ids (the first job's: id order).)
    let nt = 0, nl = 0, sum = 0, c0 = 0, c1 = 0, f0 = -1, f1 = -1;
    for (let k = 0; k < jobs; k++) {
        const b = 8 * k;
        nt += J[b]; nl += J[b + 1]; sum = (sum + J[b + 2]) | 0; c0 += J[b + 3]; c1 += J[b + 4];
        if (f0 < 0) f0 = J[b + 5];
        if (f1 < 0) f1 = J[b + 6];
    }
    if (nl) {
        const map = _unitByIdMap(), loose = [];
        for (let k = 0; k < jobs; k++) for (let i = k * per, e = i + J[8 * k + 1]; i < e; i++) { const u = map.get(U.ids[Q.loose[i]]); if (u !== undefined && u.owner === playerId) loose.push(u); }
        if (loose.length) _issueGroupMoveOrderList(loose, playerId, cmd, targetX, targetY);
    }
    if (!(nt + c0 + c1)) return null;
    _orderRingRoom(nt);
    const ro = Q.top;
    for (let k = 0; k < jobs; k++) { const c = J[8 * k]; if (c) { Q.ring.set(Q.out.subarray(k * per, k * per + c), Q.top); Q.top += c; } }
    const e = _orderEntryFree ? _orderEntryPool[--_orderEntryFree] : _newOrderEntry();
    e.playerId = playerId; e.cmd = cmd; e.action = action; e.targetX = targetX; e.targetY = targetY;
    e.ro = ro; e.rn = nt; e.next = 0; e.seq = seq; e.live = nt + c0 + c1; e.sum = sum; e.due = due;
    e.kc[0] = c0; e.kc[1] = c1; e.kf[0] = f0; e.kf[1] = f1; e.pub = false;
    _orderQueue.push(e); _orderBySeq.set(seq, e);
    return e;
}
// An order's ids or a rally's tile keys from their wire form (id_codec.js)
// into the queue's q.ids by the decode kernel (ord.rs k_ids_decode): how many,
// at most max; sorted ascending when sort; only counted when !write.
const _idsEnc = typeof TextEncoder === 'function' ? new TextEncoder() : null;
const _idsP = new Float64Array(4);
let _idsScratch = null;
function _idsDecode(s, max, write = true, sort = false) {
    if (typeof s !== 'string' || !(max > 0)) return 0;
    const Q = orderQueueReserve();
    // (The wire form is ASCII: a character a byte. Longer than the buffer:
    // cut there, as on every peer.)
    // (Browsers encode into unshared memory only: a scratch buffer as long
    // as the heap's, made once, copied over.)
    if (!_idsScratch || _idsScratch.length !== Q.bytes.length) _idsScratch = new Uint8Array(Q.bytes.length);
    const len = _idsEnc.encodeInto(s, _idsScratch).written;
    Q.bytes.set(_idsScratch.subarray(0, len));
    const D = _idsP;
    D[0] = len; D[1] = Math.min(max, Q.ids.length); D[2] = write ? 1 : 0; D[3] = sort ? 1 : 0;
    // (On this thread, no job posted: a click decodes several actions' ids.)
    simRustDirect('k_ids_decode', [Q.bytes, Q.ids, Q.cnt, Q.keysOut], D);
    return Q.cnt[4];
}
function _queueGroupMoveOrder(a, playerId, cmd) {
    const due = currentTick + ORDER_DRAIN_STEPS - 1;
    if (typeof a._uidz === 'string') {
        const Q = orderQueueReserve();
        _orderAdmit(null, _idsDecode(a._uidz, Math.min(ACTION_MAX_UNIT_IDS, Q.out.length), true, true), playerId, cmd, a.action, a.targetX, a.targetY, due);
        return;
    }
    const ids = a.unitIds || [];
    _orderAdmit(ids, a[_actionMoveIdCount] ?? ids.length, playerId, cmd, a.action, a.targetX, a.targetY, due);
}
// The workers of a move order (q.out2[0..n], slots) by the workers' order
// kernel (ord.rs k_order_workers): their tasks let go and the order's flow
// armed, each navigation profile's destination worked out once here (as
// _issueFlowOrder's, from its first worker). Returns the units it left to
// the JavaScript (not the player's, held, not indexed, shooters, a profile
// with no way there). (Its buffers: heap arrays made once a size.)
let _ordW = null;
// The worker order kernel's arrays (wasm/src/ord.rs k_order_workers): the
// list first; the pending target's columns and the digest after (stop, mode 2).
function _orderWorkerArgs(list, S, W, V, U, resKept, wsl) {
    const c = S.columns;
    return [list, W.out, null, W.cnt, W.pd,
        c.owner, c.dead, c.isWk, c.holdF, c.spEpoch, c.x, c.y, S.sepLayer, S.sepKey, c.id,
        c.tuS, c.tuId, c.tbT, c.acqB, c.fatF, c.fLsX, c.fLsY, c.commandState, c.mvOn, c.amGx, c.amGy, c.mvTgX, c.mvTgY, c.agWait, c.mvPP, c.mvPF,
        c.wkS, c.wkT, c.wkR, c.wkN, c.idleFV, null, c.wkIdle, c.wsKind, c.wkIx, c.wbType,
        c.rkF, c.rtEnd, c.nvProf, c.navRdy, c.pathIndex, c.nvPK, c.mvPath, S.pathPool.fs, c.mvSteer, c.rsEnd, c.mvNavLD,
        c.mvFlags, c.mvReach, c.mvFlow, c.mvFGen, c.mvDest, c.mvReady, c.mvNP, c.mvSteer, c.mvWk, c.mvSpent, c.mvShoot,
        workerReservedTiles, resKept ? _workerResCount : null, resKept ? _workerResSum : null, wsl, V, U.ids, U.slots, W.tt,
        c.wmPin, c.wmPinTy, c.wmWx, c.wmWy, c.wmWgx, c.wmWgy, c.wmWty, c.wmSp, c.wmDrop, c.wmMine, c.wmMineTy, c.wmQc, c.wmQr, c.wmQp, c.wmTrip, c.wmTw, c.wmReady, c.wmMan, c.ptSt, c.ptGx, c.ptGy, c.hObj, c.pthH, simPathArena().a, SIM_PATH.free];
}
// (The worker kernel's lists and tables, sized to the order queue's.)
function _ordWReady(m) {
    if (!_ordW || _ordW.out.length !== m || !simHeapHas(_ordW.out)) {
        const I = k => simSharedArray(Int32Array, k);
        _ordW = { out: I(m), cnt: I(32), pd: I(3 * 11), tt: I(8), P: new Float64Array(28), ft: I(m), wt: I(m), pt: I(m), cc: I(32 * Math.max(1, Math.ceil(m / ORDER_WORKERS_PER))) };
        // (Worker record types, unit.wbType 1..6: their reservation load and work type indices.)
        ['', 'collector', 'astar_collector', 'salvager', 'builder', 'healer', 'researcher'].forEach((t, i) => { _ordW.tt[i] = t ? (Math.max(0, _workerTypeToLoadIndex(t)) | (_workerWorkType(t) << 8)) : 0; });
    }
    return _ordW;
}
// Stopped workers (k_unit_cmd's list, n slots): k_order_workers mode 2.
function _stopWorkersKernel(list, n, playerId) {
    const S = _simUnitState, Q = orderQueueReserve(), W = _ordWReady(Q.out2.length), P = W.P, V = _workerWorkTable(), U = unitIdIndex();
    const resKept = _workerResCountFor === workerReservedTiles && !!_workerResCount && simHeapHas(_workerResCount);
    const wsl = _wsw ? _wswResvRoom() : null;
    if (!simHeapHas(workerReservedTiles)) { const t = workerReservedTable(); t.set(workerReservedTiles.subarray(0, Math.min(t.length, workerReservedTiles.length))); workerReservedTiles = t; workerReservedCountsInvalidate(); }
    _simPptKeys();
    P.fill(0);
    P[0] = 2; P[1] = n; P[2] = playerId; P[3] = spatialEpoch; P[4] = gameTime;
    P[7] = GRID_W; P[8] = TILE; P[9] = _WORKER_TARGET_LOAD_TYPE_COUNT; P[10] = SNAP_REGION_TILES; P[11] = Math.ceil(GRID_W / SNAP_REGION_TILES);
    P[12] = _WORKER_WORK_TYPES.length; P[13] = V.rw; P[14] = V.rh; P[15] = V.np; P[16] = WORKER_WORK_REGION_TILES; P[17] = U.n;
    P[18] = CMD_IDLE; P[19] = SIM_SEP_ABSENT; P[20] = workerReservedTiles.length; P[21] = V.length; P[22] = wsl ? wsl.length : 0; P[23] = _simPptK;
    // (Many: in chunks as a move order's (_orderWorkers), merged in order by mode 6: the path store's releases too.)
    const arrays = _orderWorkerArgs(list, S, W, V, U, resKept, wsl), jobs = Math.ceil(n / ORDER_WORKERS_PER);
    const par = jobs > 1 && n <= W.ft.length && typeof simRustParallel === 'function';
    // (P[27] 1: their first look as idle workers spread over three ticks by id, parked till then: ord.rs mode 2.)
    arrays.push(W.cc, W.ft, W.wt, W.pt, S.columns.mvWake);
    P[25] = par ? ORDER_WORKERS_PER : 0; P[26] = jobs; P[27] = 1;
    if (par) { simRustParallel(SIM_BLOCK_ORDER_WORKERS, arrays, P, jobs); P[0] = 6; }
    simRustDirect('k_order_workers', arrays, P);
    V.sum = (V.sum + W.cnt[2]) | 0;
    if (W.cnt[3]) _wsw = null;
}
// (A move order's workers a job of the workers' kernel (k_order_workers), from twice as many over the helpers.)
let ORDER_WORKERS_PER = 1024;
function _orderWorkers(n, playerId, targetGx, targetGy, S) {
    const Q = _oq, c = S.columns, m = Q.out2.length;
    _ordWReady(m);
    const W = _ordW, P = W.P, V = _workerWorkTable(), U = unitIdIndex();
    const resKept = _workerResCountFor === workerReservedTiles && !!_workerResCount && simHeapHas(_workerResCount);
    const wsl = _wsw ? _wswResvRoom() : null;
    if (!simHeapHas(workerReservedTiles)) { const t = workerReservedTable(); t.set(workerReservedTiles.subarray(0, Math.min(t.length, workerReservedTiles.length))); workerReservedTiles = t; workerReservedCountsInvalidate(); }
    _simPptKeys();
    const arrays = _orderWorkerArgs(Q.out2, S, W, V, U, resKept, wsl);
    P.fill(0);
    P[1] = n; P[2] = playerId; P[3] = spatialEpoch; P[4] = gameTime; P[5] = targetGx * TILE + 16; P[6] = targetGy * TILE + 16;
    P[7] = GRID_W; P[8] = TILE; P[9] = _WORKER_TARGET_LOAD_TYPE_COUNT; P[10] = SNAP_REGION_TILES; P[11] = Math.ceil(GRID_W / SNAP_REGION_TILES);
    P[12] = _WORKER_WORK_TYPES.length; P[13] = V.rw; P[14] = V.rh; P[15] = V.np; P[16] = WORKER_WORK_REGION_TILES; P[17] = U.n;
    P[18] = CMD_MOVING; P[19] = SIM_SEP_ABSENT; P[20] = workerReservedTiles.length; P[21] = V.length; P[22] = wsl ? wsl.length : 0;
    P[23] = _simPptK; P[24] = _simPfaK;
    // (Many workers: chunks of ORDER_WORKERS_PER over the helpers (without them on this thread: the same), merged in order: ord.rs modes 4 and 5.)
    const jobs = Math.ceil(n / ORDER_WORKERS_PER), par = jobs > 1 && n <= W.ft.length && typeof simRustParallel === 'function';
    arrays.push(W.cc, W.ft, W.wt, W.pt, null);
    P[25] = par ? ORDER_WORKERS_PER : 0; P[26] = jobs;
    P[0] = 0;
    if (par) { simRustParallel(SIM_BLOCK_ORDER_WORKERS, arrays, P, jobs); P[0] = 4; simRustDirect('k_order_workers', arrays, P); }
    else simRustDirect('k_order_workers', arrays, P);
    // Each profile's destination and whether wide (its first worker's; the route on its atlas).
    const C = W.cnt, pd = W.pd;
    pd.fill(0);
    for (let p = 0; p < 11; p++) {
        const count = C[8 + p], q = C[20 + p];
        if (!count || q < 0) continue;
        navEnsure(p);
        const u = S.owners.at(q), ugx = Math.floor(c.x[q] * 0.125 / TILE), ugy = Math.floor(c.y[q] * 0.125 / TILE);
        const fd = findNearestWalkable(targetGx, targetGy, ugx, ugy, u);
        const to = navApproachTile(p, fd.y * GRID_W + fd.x);
        if (to < 0) continue;
        pd[3 * p] = to; pd[3 * p + 1] = count >= NAV_GROUP_MIN ? 1 : 0; pd[3 * p + 2] = 1;
    }
    P[0] = 1;
    if (par) { simRustParallel(SIM_BLOCK_ORDER_WORKERS, arrays, P, jobs); P[0] = 5; simRustDirect('k_order_workers', arrays, P); }
    else simRustDirect('k_order_workers', arrays, P);
    V.sum = (V.sum + C[2]) | 0;
    if (C[3]) _wsw = null;
    const left = [];
    for (let i = 0, no = C[0]; i < no; i++) { const u = S.owners.at(W.out[i]); if (u) left.push(u); }
    return left;
}
// An entry's next `need` units (the take kernel): those of the kernel to its
// order move kernel, the rest (workers, held, a pending way) the JavaScript's.
function _orderTake(e) {
    const Q = orderQueueReserve(), P = _simParams, per = ORDER_KERNEL_PER_JOB, len = e.rn - e.next, jobs = Math.max(1, Math.ceil(len / per));
    if (!(len > 0)) return;
    P[0] = e.ro + e.next; P[1] = len; P[2] = 0; P[3] = e.seq; P[4] = e.playerId; P[5] = per;
    simParallelRun(SIM_KERNEL_ORDER_TAKE, jobs);
    // (Per job: its units (workers, held) and their sum; in one list, ring order: the workers' kernel's.)
    const J = Q.jc;
    let nw = 0, sum = 0;
    for (let k = 0; k < jobs; k++) {
        const b = 8 * k, c2 = J[b];
        if (c2 && nw !== k * per) Q.out2.copyWithin(nw, k * per, k * per + c2);
        nw += c2; sum = (sum + J[b + 1]) | 0;
    }
    e.next += len; e.live -= nw; e.sum = (e.sum - sum) | 0;
    simOrderStats.units += nw;
    if (!nw) return;
    orderAppliedTick = gameTime;
    const S = _simUnitState, targetGx = Math.floor(e.targetX / TILE), targetGy = Math.floor(e.targetY / TILE);
    const left = _orderWorkers(nw, e.playerId, targetGx, targetGy, S);
    if (left.length) { try { _issueGroupMoveOrderList(_unitsInIdOrder(left), e.playerId, e.cmd, e.targetX, e.targetY); } catch (err) { reportRuntimeError('queued order', err); } }
}
// Applies queued orders, oldest first: each order's share of its units by
// its deadline (all of a small one). Units ordered again since are passed over.
// (Diagnostics: the time and units of the queued orders applied, the
// actions' time; reset by whoever reads them.)
const simOrderStats = globalThis.simOrderStats = { ms: 0, units: 0, calls: 0, actionsMs: 0 };
// (The last tick that applied queued orders' units: peer-local upkeep (the slot
// relayout) stays off it, sim_unit_state.js simUnitStateRelayoutStep.)
let orderAppliedTick = -1;
function runQueuedOrders() {
    const t0 = performance.now();
    try { _runQueuedOrders(); } finally { simOrderStats.ms += performance.now() - t0; simOrderStats.calls++; }
}
function _runQueuedOrders() {
    // (Rows of an earlier tick not settled (no movement ran): settled now.)
    if (_ordPick.rows) orderPickupFinish();
    const T = _orderQueue.length ? _ordPickArrays() : _ordPick;
    let rows = 0;
    for (let qi = 0; qi < _orderQueue.length; qi++) {
        const e = _orderQueue[qi];
        if (e.live > 0 && e.next < e.rn) {
            // (Its workers and held units whole at once: the kernels'.)
            try { _orderTake(e); } catch (err) { reportRuntimeError('queued order', err); }
        }
        // (The rest the movement's: a row of the table, settled after it, orderPickupFinish.)
        if (e.live > 0 && (e.kc[0] + e.kc[1]) > 0 && rows < ORDER_ENTRIES_MAX) {
            try { _ordPickPublish(e, rows); } catch (err) { reportRuntimeError('queued order', err); }
            T.list[rows++] = e; e.pub = true;
            simOrderStats.units += e.kc[0] + e.kc[1];
            orderAppliedTick = gameTime;
            continue;
        }
        if (e.live <= 0 || e.next >= e.rn) { _orderDone(qi); qi--; }
    }
    if (rows) {
        _simPptKeys();
        T.rows = rows; T.list.length = rows;
        T.hdr[0] = rows; T.hdr[1] = _simPptK; T.hdr[2] = _simPfaK; T.hdr[3] = spatialEpoch; T.hdr[4] = GRID_W;
    }
}
// A unit removed (main.js gameTick's retire pass): no longer its queued
// order's (its live count and sum), its stamp cleared. The same tick on every
// peer: a restored one's entries (from a snapshot, units alive) match.
function orderQueueUnitGone(s, id) {
    const c = _orderCols(), q = c ? c.ordSq[s] : 0;
    if (!(q > 0)) return;
    c.ordSq[s] = 0;
    const e = _orderBySeq.get(q);
    if (e) { e.live--; e.sum = (e.sum - _orderIdH(id)) | 0; }
}
// (Slots moved by a compaction, simUnitStateCompact: the queued ones too;
// -1 a unit gone, passed over.)
function orderQueueRemapSlots(map) {
    if (!_oq) return;
    const R = _oq.ring;
    for (const e of _orderQueue) for (let i = e.ro + e.next, end = e.ro + e.rn; i < end; i++) { const s = R[i]; R[i] = s >= 0 && s < map.length ? map[s] : -1; }
}
function resetOrderQueue() {
    _ordPick.rows = 0; _ordPick.list.length = 0; if (_ordPick.hdr) _ordPick.hdr[0] = 0;
    for (let i = 0; i < _orderQueue.length && _orderEntryFree < ORDER_ENTRIES_MAX; i++) _orderEntryPool[_orderEntryFree++] = _orderQueue[i];
    _orderQueue.length = 0; _orderRowsHeld = null;
    if (_oq) _oq.top = 0;
    const c = _orderCols();
    if (c) c.ordSq.fill(0);
    _orderBySeq.clear(); _orderSupSeq = 0; _orderSupEntry = null; _orderSeq = 0;
    _actionBacklog = []; _actionArrival = 0;
}
// The queue as state (snapshots): each entry's units still to apply that
// it ordered last, in its order (its slots' units, by id), entries with none
// left out. A restore admits them again: the same order (ascending ids, as
// the admission made it).
function orderQueueSnapshot() {
    if (_orderRowsHeld) return _orderRowsHeld;
    const out = [], S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    if (!S || !_oq || !_orderQueue.length) return out;
    // (Its units by their stamps, every slot once: the movement's are in no
    // list (the ring holds the workers and held units only). Rare: snapshots.)
    const c = S.columns, n = S.owners.length, by = new Map();
    for (const e of _orderQueue) if (e.live > 0) by.set(e.seq, []);
    for (let s = 0; s < n; s++) { const q = c.ordSq[s]; if (q > 0) { const l = by.get(q); if (l) l.push(c.id[s]); } }
    for (const e of _orderQueue) {
        const ids = by.get(e.seq);
        if (ids && ids.length) { ids.sort((x, y) => x - y); out.push([e.playerId, e.cmd, e.action, e.targetX, e.targetY, ids, e.due]); }
    }
    return out;
}
// (A page whose simulation runs in its worker has no kernel to admit them: held as they came, for a worker started from
// this page's state. It threw, and a join whose snapshot had orders waiting, an AI's or one of thousands of units, failed.)
let _orderRowsHeld = null;
function orderQueueRestore(rows) {
    resetOrderQueue();
    if (typeof snapPageOnly === 'function' && snapPageOnly()) { _orderRowsHeld = Array.isArray(rows) && rows.length ? rows : null; return; }
    orderQueueReserve();
    // (The admission counts the units by layer (unit.sepLayer, the spatial
    // index's: chunk.js updateUnitSpatial). The restore admits before the
    // units are in the index (a restored slot's layer 0: every unit ground,
    // and a restored peer's flying units of a queued order went to the
    // JavaScript order, not the movement's pickup: a desync), so the ordered
    // units' layers are set here, as the index sets them.)
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, map = rows && rows.length && S ? _unitByIdMap() : null;
    if (map) for (const r of rows) for (const id of (Array.isArray(r[5]) ? r[5] : [])) {
        const u = map.get(id);
        if (u !== undefined && u._us === S.columns && u._si >= 0) S.sepLayer[u._si] = u.isFlying ? 1 : (u.unitType === 'mole' ? 2 : 0);
    }
    for (const r of rows || []) {
        const ids = Array.isArray(r[5]) ? r[5] : [];
        _orderAdmit(ids, ids.length, r[0] | 0, r[1] | 0, r[2], r[3], r[4], Number.isFinite(r[6]) ? r[6] : currentTick + ORDER_DRAIN_STEPS - 1);
    }
}

// (The state hash's share: each queued order in turn, its player, kind,
// target, and its units still to apply (their count and order-free sum: the
// same for a peer restored from a snapshot, which carries those alone) and
// its deadline. It was not hashed: a pending move order showed nowhere.)
function orderQueueChecksum() {
    // (Entries with none left are passed over: a restored peer has none.)
    let h = 2654435761 | 0;
    for (const e of _orderQueue) {
        if (!(e.live > 0)) continue;
        h = Math.imul(h ^ (e.playerId | 0), 16777619);
        h = Math.imul(h ^ (e.cmd | 0), 16777619);
        h = _lsHashStr(h, String(e.action || ''));
        h = _lsHashValue(h, e.targetX); h = _lsHashValue(h, e.targetY);
        h = Math.imul(h ^ (e.live | 0), 16777619);
        h = Math.imul(h ^ (e.sum | 0), 2246822519);
        h = Math.imul(h ^ (e.due | 0), 16777619);
    }
    return h | 0;
}

// A rally order's buildings (setRally: its tile; setRallyMany: tkz, their
// tile keys, id_codec.js, or coords, gx, gy pairs): the player's barracks and
// spawners there get the point, written straight to their rows' columns
// (data_state.js 'N' fields; the setters for a building out of its table),
// and to the presentation's table (simPresentRally). Whole, at once: ~25 ns
// a building, 250k in a few ms; no budget, no backlog (a later rally
// action is later in the tick's order, so the latest wins as it is).
const _rallyAt = { p: -1, x: NaN, y: NaN, tid: NaN, C: null, ok: false, T: null, present: false, n: 0 };
function _rallySetTile(key) {
    const R = _rallyAt;
    if (!(key >= 0 && key < GRID_W * GRID_H)) return;
    const gx = key % GRID_W, gy = (key - gx) / GRID_W, b = getTileEntityRef(gx, gy);
    if (!b) return;
    // (Barrack or spawner: by its class, looked up once a class.)
    if (b.constructor !== R.C) { R.C = b.constructor; R.ok = (b instanceof Barrack) || isSpawnerEntity(b); R.T = R.ok && typeof _sTables !== 'undefined' ? _sTables.get(R.C) || null : null; }
    if (!R.ok) return;
    const T = R.T, r = b._sr;
    if (T && r >= 0 && T.rowObj[r] === b) {
        // (Its owner: the row's column, no accessor.)
        if (T.c__ow[r] !== R.p) return;
        T.c_rallyX[r] = R.x; T.c_rallyY[r] = R.y; T.c_rallyTargetUnitId[r] = R.tid;
        T.c__rallyLastSeenX[r] = R.x; T.c__rallyLastSeenY[r] = R.y; T.c__pendingRallyDetach[r] = 1;
    } else {
        if (b.owner !== R.p) return;
        const x = R.x === R.x ? R.x : null, y = R.y === R.y ? R.y : null;
        b.rallyX = x; b.rallyY = y; b.rallyTargetUnitId = R.tid === R.tid ? R.tid : null;
        b._rallyLastSeenX = x; b._rallyLastSeenY = y; b._pendingRallyDetach = false;
    }
    R.n++;
    if (R.present) simPresentRally(b, R.x, R.y, R.tid);
}
// A rally's tile keys (tkz) by the kernels: decoded (k_ids_decode), the
// player's rally structures' rows written (k_rally_tiles, over every rally
// class's table: data_state.js _ST_RALLY_CLASSES, the tiles' tables and
// rows _ST.rtab / _ST.rrow), the presentation's cells for those it wrote.
const _rallyP = new Float64Array(8);
function _rallyKernel(tkz) {
    const R = _rallyAt, Q = orderQueueReserve(), ST = typeof _ST !== 'undefined' ? _ST : null;
    if (!ST || !ST.rtab) return;
    const n = _idsDecode(tkz, Q.ids.length, true, false);
    if (!n) return;
    _rallyKernelRun(n);
}
// The kernel over the n tile keys in the order queue's ids (Q.ids).
function _rallyKernelRun(n) {
    const R = _rallyAt, Q = orderQueueReserve(), ST = _ST;
    // (A heap made since (a restarted worker's): the tables moved into it.)
    if (!simHeapHas(ST.rtab)) structTablesRehome();
    const arrays = [Q.ids, ST.rtab, ST.rrow, Q.keysOut, Q.cnt];
    for (const C of structRallyClasses()) { const T = C ? _sTables.get(C) : null; arrays.push(T ? T.c__ow : null, T ? T.c_rallyX : null, T ? T.c_rallyY : null, T ? T.c_rallyTargetUnitId : null, T ? T.c__rallyLastSeenX : null, T ? T.c__rallyLastSeenY : null, T ? T.c__pendingRallyDetach : null); }
    const P = _rallyP;
    P[0] = n; P[1] = R.p; P[2] = R.x; P[3] = R.y; P[4] = R.tid; P[5] = GRID_W * GRID_H;
    simRustDirect('k_rally_tiles', arrays, P);
    const m = Q.cnt[6];
    R.n += m;
    if (R.present) simPresentRallyTiles(Q.keysOut, m, R.x, R.y, R.tid);
}
function _rallySetTiles(a, playerId) {
    const R = _rallyAt;
    R.p = playerId; R.n = 0; R.C = null;
    R.x = Number.isFinite(a.targetX) ? a.targetX : NaN; R.y = Number.isFinite(a.targetY) ? a.targetY : NaN;
    R.tid = Number.isFinite(a.targetUnitId) ? a.targetUnitId : NaN;
    R.present = typeof simPresentRallyTiles === 'function' && typeof _simPresentation !== 'undefined' && !!_simPresentation;
    const ST0 = typeof _ST !== 'undefined' ? _ST : null;
    if (ST0 && ST0.rtab) {
        const pre = a[_actionPrepared], tiles = pre && pre.tiles ? pre.tiles : _actionRallyTiles(a);
        const Q = orderQueueReserve(), room = Q.ids.length;
        for (let i = 0; i < tiles.length; i += room) { const m = Math.min(room, tiles.length - i); Q.ids.set(tiles.subarray(i, i + m)); _rallyKernelRun(m); }
    }
    else if (typeof a.tkz === 'string') _rallyKernel(a.tkz);
    else if (a[_actionRawRallyCoords] === true) {
        const c = a.coords;
        const Q = typeof _ST !== 'undefined' && _ST && _ST.rtab ? orderQueueReserve() : null;
        const ids = Q && Q.ids.length >= ACTION_MAX_RALLY_COORDS ? Q.ids : null;
        let count = 0, n = 0;
        for (let i = 0; i + 1 < c.length; i += 2) {
            const gx = _actionInt(c[i]), gy = _actionInt(c[i + 1]);
            if (gx === null || gy === null) continue;
            count++;
            if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) continue;
            const tile = gy * GRID_W + gx;
            if (ids) ids[n++] = tile;
            else _rallySetTile(tile);
        }
        if (n) _rallyKernelRun(n);
    }
    else {
        const c = a.action === 'setRally' ? [a.gx, a.gy] : (a.coords || []);
        // (Many coordinates: their tile keys through the kernel, as tkz's are.
        // One building at a time through the table object's columns (a hash
        // lookup each: the table is in dictionary mode) cost ~7 ms in the
        // chaos benchmark's command bursts.)
        const Q = c.length >= 64 && typeof _ST !== 'undefined' && _ST && _ST.rtab ? orderQueueReserve() : null;
        if (Q && (c.length >> 1) <= Q.ids.length) {
            const ids = Q.ids;
            let n = 0;
            for (let k = 0; k + 1 < c.length; k += 2) if (c[k] >= 0 && c[k + 1] >= 0 && c[k] < GRID_W && c[k + 1] < GRID_H) ids[n++] = c[k + 1] * GRID_W + c[k];
            if (n) _rallyKernelRun(n);
        } else for (let k = 0; k + 1 < c.length; k += 2) if (c[k] >= 0 && c[k + 1] >= 0 && c[k] < GRID_W && c[k + 1] < GRID_H) _rallySetTile(c[k + 1] * GRID_W + c[k]);
    }
    R.C = null; R.T = null;
    return R.n;
}

// One building's queue / dequeue command by the group kernel (true: done).
function _spawnOneKernel(a, playerId) {
    if (!(SPAWN_COUNTS_KERNEL && _spProdOn() && _simWasmX.k_spawn_counts) || !(a.gx >= 0 && a.gy >= 0 && a.gx < GRID_W && a.gy < GRID_H)) return false;
    const worker = a.action === 'queueWorker' || a.action === 'dequeueWorker', d = Math.max(1, Math.floor(a.count || 1)) * (a.action.startsWith('de') ? -1 : 1);
    const T = _towerTargetTiles(1), C = _spawnCountsBuf(1);
    T[0] = a.gy * GRID_W + a.gx; C[0] = Math.max(-100, Math.min(100, d));
    if (spawnCountsKernel(T, C, 1, playerId, worker) > 0 && typeof workSiteDirty === 'function') workSiteDirty(a.gx, a.gy);
    return true;
}
// (false: the queue functions per building, an A/B switch for tests.)
let SPAWN_COUNTS_KERNEL = true;
// (spawnCounts' counts for its kernel.)
let _spawnCountsArr = null;
function _spawnCountsBuf(n) { if (!_spawnCountsArr || _spawnCountsArr.length < n || !simHeapHas(_spawnCountsArr)) _spawnCountsArr = simHeapArray(Int32Array, Math.max(4096, n)); return _spawnCountsArr; }
// (towerTarget's tiles for its kernel: heap, grown to the largest order.)
let _towerTargetTileBuf = null;
const _towerTargetP = new Float64Array(8);
function _towerTargetTiles(n) {
    if (!_towerTargetTileBuf || _towerTargetTileBuf.length < n || !simHeapHas(_towerTargetTileBuf)) _towerTargetTileBuf = simHeapArray(Int32Array, Math.max(4096, n));
    return _towerTargetTileBuf.subarray(0, n);
}
// setToggleMany's flags: the column (a), the one cleared with it when off
// (b: auto-upgrade off stops an upgrade), set ones only (need: a salvage
// mark on the classes that have one), and what follows a change.
const _ACTION_TOGGLES = {
    autoUpgrade: { a: 'autoUpgradeEnabled', b: 'isUpgrading', progress: true },
    autoStack: { a: 'autoStackEnabled', progress: true },
    build: { a: 'buildEnabled' },
    queue: { a: 'queueEnabled', production: true },
    research: { a: 'autoResearchEnabled' },
    salvage: { a: 'markedForSalvage', need: true, salvage: true },
};
const _toggleP = new Float64Array(8);
let _toggleBuf = null;
function _toggleOut(n) {
    if (!_toggleBuf || _toggleBuf.ops.length < 3 * n || !simHeapHas(_toggleBuf.ops)) _toggleBuf = { ops: simHeapArray(Int32Array, Math.max(3 * 4096, 3 * n)), cnt: _toggleBuf && simHeapHas(_toggleBuf.cnt) ? _toggleBuf.cnt : simHeapArray(Int32Array, 4) };
    return _toggleBuf;
}
// The unit commands done by k_unit_cmd (wasm/src/uix.rs): their op codes.
const _UNIT_CMD_OPS = { hold: 1, stop: 2, attack: 3, attackBuilding: 4, killUnit: 5 };
const _unitCmdP = new Float64Array(24);
let _unitCmdIds = null, _unitCmdOut = null, _unitCmdPaths = null, _unitCmdCnt = null, _unitCmdKeys = null, _unitCmdScr = null, _unitCmdScrN = null;
const _unitCmdA = [], UNIT_CMD_PER = 4096;
// (let: tests/unit-cmd-kernel.test.cjs runs the parallel path at any size.)
let UNIT_CMD_PAR_MIN = 8192;
// (An order's buffers for a selection of every slot: made at the match's start, simMatchReserve.)
function unitCmdReserve(B) {
    const m = Math.max(65536, B.slots || 0);
    if (_unitCmdIds && _unitCmdIds.length >= m && simHeapHas(_unitCmdIds)) return;
    for (const a of [_unitCmdIds, _unitCmdOut, _unitCmdPaths, _unitCmdScr, _unitCmdScrN]) if (a && simHeapHas(a)) simHeapFree(a);
    const nch = Math.ceil(m / UNIT_CMD_PER) + 1;
    _unitCmdIds = simHeapArray(Int32Array, m); _unitCmdOut = simHeapArray(Int32Array, m); _unitCmdPaths = simHeapArray(Int32Array, m);
    _unitCmdScr = simHeapArray(Int32Array, 2 * nch * UNIT_CMD_PER); _unitCmdScrN = simHeapArray(Int32Array, 4 * nch);
}
// Command a's units by op: true when the kernel did it (target: the attack's
// unit or structure). Workers a stop leaves to the JavaScript (their task).
function _unitCmdKernel(a, playerId, op, target) {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, c = S && S.columns, map = _unitByIdMap();
    if (!c || !(_simWasmX && _simWasmX.k_unit_cmd) || !(map instanceof UnitIdIndex) || map.loose.size || !map._ok() || map.S.columns !== c || !c.oc_holdPosition || !simHeapHas(c.oc_holdPosition.data)) return false;
    const pre = a[_actionPrepared], ids = pre && pre.ids32 ? pre.ids32 : _actionIds32(a.unitIds, a.unitId), n = ids.length;
    if (!n) return true;
    if (!_unitCmdIds || _unitCmdIds.length < n || !simHeapHas(_unitCmdIds)) {
        const m = Math.max(65536, 1 << Math.ceil(Math.log2(n)));
        _unitCmdIds = simHeapArray(Int32Array, m); _unitCmdOut = simHeapArray(Int32Array, m); _unitCmdPaths = simHeapArray(Int32Array, m);
    }
    if (!_unitCmdCnt || !simHeapHas(_unitCmdCnt)) _unitCmdCnt = simHeapArray(Int32Array, 4);
    if (!_unitCmdScr) unitCmdReserve({ slots: S.cap });
    _unitCmdIds.set(ids);
    if (!_unitCmdKeys) _unitCmdKeys = { hold: _simHKey('holdPosition') };
    _simPptKeys();
    // (holdPosition's value ids: undefined, false and true in its pool.)
    const H = c.oc_holdPosition, pid = v => { let id = H.pool.ids.get(v); if (id === undefined) { id = H.pool.values.length; H.pool.values.push(v); H.pool.ids.set(v, id); } return id; };
    const hf = pid(false), ht = pid(true), hu = pid(undefined);
    if (H.pool.values.length > (H.data.BYTES_PER_ELEMENT === 1 ? 256 : H.data.BYTES_PER_ELEMENT === 2 ? 65536 : Infinity)) return false;
    const P = _unitCmdP;
    P.fill(0);
    P[0] = n; P[1] = map.mask; P[2] = _actionIdStampNext(); P[3] = op; P[4] = playerId; P[5] = CMD_IDLE; P[6] = CMD_ATTACKING;
    P[7] = _unitCmdKeys.hold; P[8] = _simPptK; P[9] = _simPfaK; P[10] = hu; P[11] = hf; P[12] = ht;
    if (target) { P[13] = target.slot; P[14] = target.id; P[15] = target.x; P[16] = target.y; P[17] = target.tile; }
    P[18] = simUnitTypeIndex('king'); P[19] = 1; P[20] = H.data.BYTES_PER_ELEMENT;
    const fs = S.pathPool ? S.pathPool.fs : null;
    const A = _unitCmdA;
    A.length = 0;
    A.push(_unitCmdIds, map.t, c.id, c.live, c.idStp, _unitCmdOut, _unitCmdCnt, c.owner, c.dead, c.isWk, c.upT, c.commandState, c.mvOn, c.holdF, H.data, c.hObj,
        c.tuS, c.tuId, c.tbT, c.acqB, c.fatF, c.fLsX, c.fLsY, c.amGx, c.amGy, c.mvTgX, c.mvTgY, c.rkF, c.nvPK, c.pathIndex, c.mvPath, fs, c.mvSteer, c.cmMode, c.mvWk,
        c.ptSt, c.ptGx, c.ptGy, c.mvPP, c.mvPF, c.energy, _unitCmdPaths, c.pthH, simPathArena().a, SIM_PATH.free, _unitCmdScr, _unitCmdScrN);
    if (n < UNIT_CMD_PAR_MIN) simRustDirect('k_unit_cmd', A, P);
    else {
        // (In parallel: the per-unit writes in chunks, then the shared stacks (paths, workers) in id order: the serial kernel's.)
        // (Its arrays and parameters in the block's heap words (simRustParallel): no binding a command (47 names bound each
        // time were ~2.6 ms of this thread at 88k units). Through _simParams before (it once ran on the last job's words:
        // a command on 8192+ units did nothing or probed the id table forever: perf fuzz 2026-11-16).)
        const nch = Math.ceil(n / UNIT_CMD_PER);
        P[21] = 0; P[22] = UNIT_CMD_PER;
        simRustParallel(SIM_BLOCK_UNIT_CMD, A, P, nch);
        P[21] = 1; P[23] = nch;
        simRustDirect('k_unit_cmd_par', A, P);
    }
    A.fill(null);
    const C = _unitCmdCnt, left = C[0], np = C[1];
    // Stopped workers: their tasks let go in the worker kernel (mode 2).
    if (left > 0) _stopWorkersKernel(_unitCmdOut, left, playerId);
    if (op === 5 && C[2] > 0 && typeof _inGameTick !== 'undefined' && !_inGameTick && typeof _sxPre !== 'undefined' && _sxPre) spatialIndexInvalidate();
    return true;
}
// q / e (resizeUnitGroup), staged (wasm/src/birth.rs, UNIT_BIRTH_WASM_PLAN.md
// "Staged q / e"): the tick that applies it does flat parallel writes only.
// - The action's tick (_rzStart): the selection grouped by subgroup (type,
//   and base level unless merged) in parallel passes over the ids (look:
//   each unit's slot, key, position, footprint; plan; scatter: by group, the
//   x2 templates with their type data captured), the occupancy bits and the
//   walls copied, whole empty slabs reserved for the new units.
// - Lane SIM_LANE_RZ, from the snapshot alone (the same result with or
//   without helpers): block placement in two rounds, the new units' slots
//   in block order, every new slot zeroed and its row's core written (not
//   live yet: the reserved slabs read as empty to the passes over slots).
// - The end of the next tick (_rzCommitDue, the same tick on every peer,
//   before the next unit index): each new unit's footprint checked against
//   the live occupancy and marked (block jobs), the ones that stood made
//   live (id, handle, the template's type columns, id table, id hash,
//   footprint record, spatial entry, upkeep bin), every unit's shares
//   (stacks, levels, maxEnergy, energy; units that died since left alone),
//   d2's kills, the reserved slabs given back to the books.
// One resize at a time; others wait their turn in order (started at the
// commit before them).
// q / e (x2 / /2 of a selection's units, resizeUnitGroup) is off for now: no keys, no buttons, the
// action ignored by the simulation, its buffers not reserved. The staged implementation below stays
// (UNIT_BIRTH_WASM_PLAN.md) for when it comes back.
const UNIT_RESIZE_ENABLED = false;
const RZ_PER = 4096;
// (The lane's placement of this many births a tick: a job's commit starts a tick later for each, the same on every peer.)
const RZ_TICK_BIRTHS = 65536;
let _rz = null, _rzJob = null;
// (Tick ends seen (rzCommitDue, once a gameTick): a job is due at the end of the tick after its action's.)
let _rzTickEnds = 0;
const _rzQueue = [];
const _rzP = new Float64Array(16);
function _rzReady(n, km, nb, words, tiles) {
    const R = _rz;
    if (R && R.n >= n && R.km >= km && R.nb >= nb && R.words >= words && R.tiles >= tiles && simHeapHas(R.ids)) return R;
    if (R) for (const k in R) if (ArrayBuffer.isView(R[k]) && simHeapHas(R[k]) && k !== 'idsU') simHeapFree(R[k]);
    const m = Math.max(4096, 1 << Math.ceil(Math.log2(Math.max(1, n)))), K = Math.max(km, R ? R.km : 0), NB = Math.max(nb, R ? R.nb : 0);
    const W = Math.max(words, R ? R.words : 0), T = Math.max(tiles, R ? R.tiles : 0);
    const nch = Math.ceil(m / RZ_PER), I = k => simHeapArray(Int32Array, k), F = k => simHeapArray(Float64Array, k);
    const Z = { n: m, km: K, nb: NB, words: W, tiles: T, ids: I(m), slot: I(m), key: I(m), list: I(m), flag: I(nch), hist: I(nch * K), sums: F(nch * K * 2), grp: I(6 * K), gsp: I(K), kg: I(K), cnt: I(4),
        ex: I(m), ey: I(m), emeta: I(m), spw: I(m), tg: I(m), tx: I(m), ty: I(m), tmeta: I(m), tup: I(m), tr: simHeapArray(Float32Array, m), tcr: simHeapArray(Float32Array, m), tcp: simHeapArray(Uint8Array, 64 * m),
        pos: I(2 * m), tb: I(m), bhist: I(nch * NB), jobs0: I(3 * NB), jobs1: I(3 * NB), bcnt: I(4), tord0: I(m), tord1: I(m),
        bt: I(m), bs: I(m), rows: F(12 * m), cj: I(4 * (2 * NB + 8)), aout: I(8), rsl: I(m + 8), rmask: simHeapArray(Uint32Array, 2 * m + 16), rhome: I(m + 8), rslot: I(m + 64), rout: I(4),
        ok: simHeapArray(Uint8Array, m), brk: I(m), bn: I(m), gofs: I(K), newl: I(m), gsh: F(8 * K), out: I(8), oa: I(m), ob: I(m), rh: I(nch * 256),
        bsnap: simHeapArray(Uint32Array, W), wsnap: simHeapArray(Uint8Array, T) };
    Z.idsU = simHeapView(Z.ids, Uint32Array, 0, m);
    for (const k in Z) if (ArrayBuffer.isView(Z[k])) simParallelBind('rz.' + k, Z[k]);
    return _rz = Z;
}
// q / e's buffers for the match (simMatchReserve): a selection of a player's
// whole population, every block and occupancy word, made and bound before
// play (a resize's first use made and bound ~40 arrays, its first passes
// left to the simulation thread while the helpers took the bindings).
function rzReserve(B) {
    if (!UNIT_RESIZE_ENABLED) return;
    const O = typeof occupancyEnsure === 'function' ? occupancyEnsure() : null;
    if (!O || typeof unitStatTables !== 'function') return;
    const n = Math.max(4096, Math.min(Number(getConfiguredMaxPop()) || 0, B.slots || 0));
    const bw = Math.ceil((O.w + 32) / 64) + 1, bh = Math.ceil((O.h + 32) / 64) + 1;
    _rzReady(n, Math.max(1, unitStatTables().NT) * 64, bw * bh, O.bits.length, GRID_W * GRID_H);
    _rzCopyList(_simUnitState);
}
function _unitResizeKernel(a, playerId, byLevel) {
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null, c = S && S.columns, map = _unitByIdMap();
    if (!c || !(_simWasmX && _simWasmX.k_rz_look) || !(map instanceof UnitIdIndex) || map.loose.size || !map._ok() || map.S.columns !== c || !players[playerId]) return false;
    const pre = a[_actionPrepared], ids = pre && pre.ids32 ? pre.ids32 : _actionIds32(a.unitIds, null);
    if (!ids.length) return true;
    // (Its ids kept: an action's are its own.)
    const job = { ids: ids.slice(), playerId, byLevel: !!byLevel, half: a.mode === 'd2' };
    if (_rzJob) _rzQueue.push(job); else _rzStart(job);
    return true;
}
function _rzStart(job) {
    const S = _simUnitState, c = S.columns, map = _unitByIdMap(), playerId = job.playerId;
    if (!map._ok() || !players[playerId]) return;
    const n = job.ids.length, NT = Math.max(1, unitStatTables().NT), km = NT * 64, O = occupancyEnsure(), half = job.half;
    const bw = Math.ceil((O.w + 32) / 64) + 1, bh = Math.ceil((O.h + 32) / 64) + 1;
    const R = _rzReady(n, km, bw * bh, O.bits.length, GRID_W * GRID_H), P = _simParams;
    R.ids.set(job.ids);
    if (R.idt !== map.t) { simParallelBind('rz.idt', map.t); R.idt = map.t; }
    const nch = Math.ceil(n / RZ_PER);
    const look = ordered => {
        P.fill(0, 0, 16); P[0] = n; P[1] = RZ_PER; P[2] = map.mask; P[3] = playerId; P[4] = simUnitTypeIndex('king'); P[5] = job.byLevel ? 1 : 0; P[6] = km;
        simParallelBind('rz.order', ordered ? R.oa : null);
        simParallelRun(SIM_KERNEL_RZ_LOOK, nch);
    };
    look(false);
    let sorted = true;
    for (let i = 0; i < nch && sorted; i++) if (R.flag[i]) sorted = false;
    if (!sorted) { _rzSortIds(R, n); look(true); }
    _rzP.fill(0); _rzP[1] = nch; _rzP[2] = km; _rzP[3] = half ? 1 : 0; _rzP[4] = Math.max(0, Math.min(getPlayerPopCap(playerId) - (players[playerId].popCount | 0), _rzSlotRoom(S)));
    simRustDirect('k_rz_plan', [R.hist, R.sums, R.grp, R.gsp, R.kg, R.cnt], _rzP);
    const ng = R.cnt[0], ns = R.cnt[1];
    _rzCopyList(S);
    P.fill(0, 0, 16); P[0] = n; P[1] = RZ_PER; P[2] = km; P[3] = half ? 1 : 0; P[4] = 1; P[5] = _rzCp.n;
    simParallelRun(SIM_KERNEL_RZ_SCATTER, nch);
    // (Its first commit step at the end of the tick after next: the lane has a whole tick and the rest of this one.)
    Object.assign(job, { due: _rzTickEnds + 3 + Math.floor(ns / RZ_TICK_BIRTHS), ng, ns, nsl: 0, bw, bh });
    // (What the commit's kernels read bound now, at the action's tick: bound at the first commit step, the helpers took the
    // bindings there and left its jobs to this thread (2-4x the next steps').)
    if (!half && ns > 0) _rzCommitBind(S, map, ns);
    _rzJob = job;
    if (half || ns <= 0) return;
    // Slabs for the births, the occupancy and walls as of now; the lane's chain.
    const sl = S.sl;
    if (!simHeapHas(sl.hdr)) { const h = simHeapArray(Int32Array, 8); h.set(sl.hdr); sl.hdr = h; }
    sl.hdr[7] = S.owners.length;
    _rzP.fill(0); _rzP[0] = ns; _rzP[1] = Math.min(S.cap, sl.sfree.length * SIM_SLAB);
    simRustDirect('k_rz_reserve', [sl.bits, sl.sfree, sl.home, sl.cur, sl.heads, sl.entries, sl.used, sl.ever, sl.hdr, R.rsl, R.rout, R.rmask, R.rhome, R.rslot], _rzP);
    S.owners.length = sl.hdr[7];
    job.nsl = R.rout[0]; job.nslots = R.rout[1];
    simParallelCopyHeap([R.bsnap.subarray(0, O.bits.length), O.bits]);
    R.wsnap.set(simMoveWallGrid());
    const ncht = Math.ceil(ns / RZ_PER), nb = bw * bh, L = SIM_LANE_RZ;
    const stages = [];
    const st = (kernel, total, fill) => { const Q = simParallelStageParams(L, stages.length); Q.fill(0); fill(Q); stages.push([kernel, total]); };
    for (let round = 0; round < 2; round++) {
        const off = round ? 32 : 0;
        st(SIM_KERNEL_RZ_BHIST, ncht, Q => { Q[0] = ns; Q[1] = RZ_PER; Q[2] = Math.log2(O.cell); Q[4] = bw; Q[5] = nb; Q[6] = round; Q[7] = off; });
        st(round ? SIM_KERNEL_RZ_BPLAN1 : SIM_KERNEL_RZ_BPLAN0, 1, Q => { Q[1] = ncht; Q[2] = nb; Q[3] = round; });
        st(round ? SIM_KERNEL_RZ_BSCATTER1 : SIM_KERNEL_RZ_BSCATTER0, ncht, Q => { Q[0] = ns; Q[1] = RZ_PER; Q[5] = nb; });
        st(round ? SIM_KERNEL_RZ_PLACE1 : SIM_KERNEL_RZ_PLACE0, Math.ceil(nb / 64), Q => { Q[1] = O.w; Q[2] = O.h; Q[3] = O.stride; Q[4] = O.cell; Q[5] = O.planes; Q[6] = GRID_W; Q[7] = SIM_OCCUPANCY_SUBCELLS; Q[8] = 32; Q[9] = bw; Q[10] = off; Q[11] = round; });
    }
    st(SIM_KERNEL_RZ_ASSIGN, 1, Q => { Q[0] = job.nslots; Q[1] = ns; Q[3] = playerId; });
    const Z = _simSlotZeroTable(S);
    if (!Z) throw new Error('q / e: unit columns not in the heap');
    _spbKind(Z);
    if (_spb.prog === null || !simHeapHas(_spb.prog)) _spbProgRoom(0);
    simParallelBind('spw.kind', _spb.kind); simParallelBind('spw.prog', _spb.prog);
    // (The reserved slots are fresh: slots go back on the books only so, simUnitStateReleaseFreed.)
    R.pos.fill(-1, 0, 2 * ns);
    simParallelBackgroundChain(L, stages);
}
// The pending resize at its tick ends (main.js gameTick, before the next
// unit index; the same ticks on every peer): from its due tick, one step a
// tick: its births in RZ_COMMIT_PARTS sub-commits by block (each: the
// footprints checked against the occupancy now and claimed, the ones that
// stood made live), then the final step (every unit's shares, d2's kills,
// the reserved slots' books, the upkeep bins). The next waiting resize
// starts after it.
const RZ_COMMIT_PARTS = 4;
function rzCommitDue() {
    _rzTickEnds++;
    const job = _rzJob;
    if (job === null || _rzTickEnds < job.due) return;
    if (job.parts === undefined) { simParallelBackgroundWait(SIM_LANE_RZ); _rzCommitPlan(job); }
    if (job.cs < job.parts.length) { _rzSubCommit(job, job.parts[job.cs]); job.cs++; return; }
    _rzJob = null;
    _rzCommitFinal(job);
    while (_rzJob === null && _rzQueue.length) _rzStart(_rzQueue.shift());
}
// The sub-commits: the lane's block jobs (cj) cut into RZ_COMMIT_PARTS runs
// of about equal births (a part: [job from, job to, birth from, birth to]).
function _rzCommitPlan(job) {
    const R = _rz, ng = job.ng;
    job.cs = 0; job.parts = []; job.rdone = job.rdone | 0;
    job.planned = job.planned || Array.from(R.grp.subarray(0, 6 * ng).filter((v, i) => i % 6 === 2));
    if (job.half || !(job.ns > 0) || !(R.aout[0] > 0)) { for (let g = 0; g < ng; g++) R.grp[g * 6 + 2] = 0; return; }
    for (let g = 0; g < ng; g++) R.grp[g * 6 + 2] = 0;
    const nb = R.aout[0], nj = R.aout[1], parts = nb >= 4096 ? RZ_COMMIT_PARTS : 1;
    let j = 0;
    for (let p = 0; p < parts && j < nj; p++) {
        const want = Math.ceil(nb * (p + 1) / parts), j0 = j;
        while (j < nj && (R.cj[4 * j + 1] <= want || p === parts - 1)) j++;
        if (j === j0) j++;
        job.parts.push([j0, j, R.cj[4 * j0], R.cj[4 * (j - 1) + 1]]);
    }
}
function _rzCommitBind(S, map, ns) {
    const R = _rz;
    _uixRoom(_uix.n + ns);
    if (R.hfree !== S.hfree) { simParallelBind('rz.hfree', S.hfree); R.hfree = S.hfree; }
    if (R.uids !== _uix.ids) { simParallelBind('rz.uids', _uix.ids); simParallelBind('rz.uslots', _uix.slots); R.uids = _uix.ids; }
    if (R.idt !== map.t) { simParallelBind('rz.idt', map.t); R.idt = map.t; }
    simParallelBind('rz.used', S.sl.used); simParallelBind('rz.ever', S.sl.ever);
}
function _rzSubCommit(job, part) {
    const S = _simUnitState, c = S.columns, R = _rz, P = _simParams, O = occupancyEnsure(), ng = job.ng, playerId = job.playerId;
    const [j0, j1, b0, b1] = part, nj0 = R.aout[2];
    const map = _unitByIdMap();
    map._ok();
    // Footprints against the occupancy now (block jobs; a part's round-0 and round-1 blocks apart: they overlap).
    simMoveWallGrid();
    const fill = Q => { Q.fill(0, 0, 16); Q[1] = O.w; Q[2] = O.h; Q[3] = O.stride; Q[4] = O.cell; Q[5] = O.planes; Q[6] = job.bw; Q[7] = GRID_W; Q[8] = SIM_OCCUPANCY_SUBCELLS; Q[9] = 8; };
    const r0 = Math.min(j1, Math.max(j0, nj0));
    if (r0 > j0) { fill(P); P[0] = j0; simParallelRun(SIM_KERNEL_RZ_CPLACE, r0 - j0); }
    if (j1 > r0) { fill(P); P[0] = r0; simParallelRun(SIM_KERNEL_RZ_CPLACE, j1 - r0); }
    const before = Array.from({ length: ng }, (_, g) => R.grp[g * 6 + 2]);
    _rzP.fill(0); _rzP[0] = b1; _rzP[1] = ng; _rzP[2] = 0; _rzP[3] = b0; _rzP[4] = b1;
    simRustDirect('k_rz_crank', [R.ok, R.bt, R.tg, R.brk, R.grp, R.newl, R.out, R.gofs, R.bs, R.rows], _rzP);
    const born = R.out[0];
    for (let g = 0; g < ng; g++) { const m = R.grp[g * 6 + 2] - before[g]; if (m > 0) O.expectedBits += O.sizes[R.tmeta[R.gsp[g]] & 255] * m; }
    // The core columns of the part's slots (their last units' until now: stale references read them), then the units made live.
    _spbRowsRun(R.rows, b1 - b0, SIM_KERNEL_RZ_SPAWN_WRITE, b0);
    if (born > 0) {
        _uixRoom(_uix.n + born);
        _simHandleGrow(S, S.hnext + born + 1);
        if (!simHeapHas(S.hfree)) { const h = simHeapArray(Int32Array, Math.max(1024, S.hfree.length)); h.set(S.hfree); S.hfree = h; }
        if (R.hfree !== S.hfree) { simParallelBind('rz.hfree', S.hfree); R.hfree = S.hfree; }
        if (R.uids !== _uix.ids) { simParallelBind('rz.uids', _uix.ids); simParallelBind('rz.uslots', _uix.slots); R.uids = _uix.ids; }
        if (R.idt !== map.t) { simParallelBind('rz.idt', map.t); R.idt = map.t; }
        _rzCopyList(S);
        const sl = S.sl;
        simParallelBind('rz.used', sl.used); simParallelBind('rz.ever', sl.ever);
        P.fill(0, 0, 16); P[0] = b1 - b0; P[1] = 4096; P[2] = nextUnitId; P[3] = S.hfreeN; P[4] = S.hnext; P[5] = _rzCp.n; P[6] = _uix.n; P[7] = map.mask; P[8] = b0;
        simParallelRun(SIM_KERNEL_RZ_CFILL, Math.ceil((b1 - b0) / 4096));
        const fromFree = Math.min(born, S.hfreeN);
        S.hfreeN -= fromFree; S.hnext += born - fromFree;
        if (S.objs.length < S.hnext) { const L0 = S.objs.length; S.objs.length = S.hnext; S.objs.fill(null, L0); }
        nextUnitId += born;
        _uix.n += born; _uix.ver++;
        map.used += born; map.size += born;
        players[playerId].popCount += born;
        O.spawns += born; O.registered += born;
        _rzSpatial(R.bs, b1 - b0, b0);
        _rzUpkeep(R.bs, b1 - b0, c, b0);
    }
}
function _rzCommitFinal(job) {
    const S = _simUnitState, c = S.columns, R = _rz, P = _simParams, ng = job.ng, playerId = job.playerId;
    let nl = 0;
    if (!job.half && job.ns > 0 && job.parts.length) {
        const nb = R.aout[0];
        _rzP.fill(0); _rzP[0] = nb; _rzP[1] = ng; _rzP[2] = 1;
        simRustDirect('k_rz_crank', [R.ok, R.bt, R.tg, R.brk, R.grp, R.newl, R.out, R.gofs, R.bs, R.rows], _rzP);
        nl = R.out[1];
        // The reserved slots back to the books.
        const sl = S.sl;
        _rzP.fill(0); _rzP[0] = job.nsl; _rzP[1] = nb; _rzP[2] = TILE * 8; _rzP[3] = sl.kw; _rzP[4] = sl.kh; _rzP[5] = job.rdone;
        simRustDirect('k_rz_cslabs', [sl.bits, sl.sfree, sl.home, sl.cur, sl.heads, sl.entries, sl.used, sl.ever, sl.hdr, R.rsl, R.bs, R.ok, c.x, c.y, R.rmask, R.rhome, R.rslot], _rzP);
        sl.layout = 0;
    }
    // Every unit's shares (a plan per group, the units in parallel), d2's kills, the upkeep bins.
    const U = unitStatTables();
    _rzSharesBind(c, U);
    _rzP.fill(0); _rzP[0] = 0; _rzP[1] = RZ_PER; _rzP[2] = U.NT; _rzP[3] = U.L1; _rzP[4] = playerId;
    simRustDirect('k_rz_shares', _rzSharesArgs(R, c, U), _rzP);
    if (R.cnt[3] > 0) { P.fill(0, 0, 16); P[0] = 1; P[1] = 8192; P[2] = U.NT; P[3] = U.L1; P[4] = playerId; simParallelRun(SIM_KERNEL_RZ_SHARES, Math.ceil(R.cnt[3] / 8192)); }
    if (job.half && R.cnt[2] > 0) { P.fill(0, 0, 16); P[0] = R.cnt[2]; P[1] = 8192; simParallelRun(SIM_KERNEL_RZ_KILL, Math.ceil(R.cnt[2] / 8192)); }
    _rzUpkeep(R.list, R.cnt[2], c, 0);
    if (nl > 0) _rzUpkeep(R.newl, nl, c, 0);
}
// New units into the spatial index (birth.rs k_spawn_spatial_par: unit.js
// _spbSpatialList's, in parallel).
function _rzSpatial(list, n, from = 0) {
    const S = _simUnitState, c = S.columns;
    if (CHUNK_SIZE !== 1) throw new Error('q / e: the spatial entries take chunks of one tile');
    const P = _simParams;
    _spbSpatialTables();
    if (!simHeapHas(cellArea) && typeof cellColumnsRehome === 'function') cellColumnsRehome();
    simParallelBind('rz.spTy', _spbTy); simParallelBind('rz.spLayer', _spbLayer); simParallelBind('rz.cellArea', cellArea);
    simParallelBind('rz.spCplx', spatialUnitsComplex); simParallelBind('rz.spTypes', spatialTypeCounts); simParallelBind('rz.spBlocks', spatialBlockCounts);
    if (typeof tickStartChainSettleHostile === 'function') tickStartChainSettleHostile();
    P.fill(0, 0, 20);
    P[0] = n; P[1] = GRID_W; P[2] = GRID_H; P[3] = TILE * 8; P[4] = spatialEpoch; P[5] = spatialUnitsComplexStridePerChunk; P[6] = spatialTypeStridePerBlock; P[7] = spatialUnitsComplexUnitTypeCount;
    P[8] = spatialUnitsComplexPlayerCount; P[9] = spatialNormUnitTypeIndex; P[10] = CHUNKS_W; P[11] = SPATIAL_TYPE_BLOCK; P[12] = spatialTypeBlocksW; P[13] = SPATIAL_BLOCK_SIZE; P[14] = spatialBlockCols; P[16] = 8192; P[17] = from;
    if (_spatialCountDefer) throw new Error('q / e: spatial entries during the unit pass');
    simParallelRun(SIM_KERNEL_RZ_SPATIAL, Math.ceil(n / 8192));
}
// A staged q / e in a snapshot (utils_snapshot.js; a resync's, a join's):
// the job not committed yet by ids (its slots are this peer's), its plan, its
// groups' template data, its templates' placed positions and the lane's
// order of the births (its block jobs), and the resizes waiting after it.
// (The lane done first: the placements are what every peer commits.)
function rzSnapshot() {
    const q = _rzQueue.map(j => [j.playerId, j.half ? 1 : 0, j.byLevel ? 1 : 0, Array.from(j.ids)]);
    const job = _rzJob;
    if (job === null) return q.length ? { q } : null;
    simParallelBackgroundWait(SIM_LANE_RZ);
    const R = _rz, c = _simUnitState.columns, ng = job.ng, ns = job.ns, idOf = s => s >= 0 ? c.id[s] : -1;
    const o = { q, left: job.due - _rzTickEnds, p: job.playerId, half: job.half ? 1 : 0, bl: job.byLevel ? 1 : 0, ng, ns, grp: Array.from(R.grp.subarray(0, 6 * ng)), gsp: Array.from(R.gsp.subarray(0, ng)),
        list: Array.from(R.list.subarray(0, R.cnt[2]), idOf) };
    // (In its commit steps: the plan's spawns, the parts and how many are done; the births done so far by their units' ids, -1 none.)
    if (job.parts !== undefined) {
        o.planned = job.planned; o.parts = job.parts; o.cs = job.cs;
        const done = job.cs > 0 ? job.parts[job.cs - 1][3] : 0;
        o.done = done;
        o.dok = Array.from(R.ok.subarray(0, done));
        o.did = Array.from(R.bs.subarray(0, done), s => s >= 0 ? c.id[s] : -1);
    }
    const planned = job.parts !== undefined ? job.planned : null;
    if (!job.half && ns > 0) {
        const g0 = Array.from(R.gsp.subarray(0, ng));
        o.gt = g0.map((t, g) => (planned ? planned[g] : R.grp[6 * g + 2]) > 0 ? [R.tmeta[t], R.tup[t], R.tr[t], R.tcr[t], Array.from(R.tcp.subarray(t * 64, t * 64 + 64))] : null);
        o.spw = Array.from(R.spw.subarray(0, ns), idOf);
        o.pos = Array.from(R.pos.subarray(0, 2 * ns));
        o.bt = Array.from(R.bt.subarray(0, R.aout[0]));
        o.cj = Array.from(R.cj.subarray(0, 4 * R.aout[1]));
        o.aout = [R.aout[0], R.aout[1], R.aout[2]];
    }
    return o;
}
// Whether a staged q / e holds reserved slots (the slot relayout waits).
function rzHoldsSlots() { return _rzJob !== null && _rzJob.nsl > 0; }
// A decode replaces this peer's pending resize (utils_snapshot.js, before it
// touches the units): the lane waited for, the slots reserved for births not
// made yet given back (none stood), the job and the queue dropped (the
// snapshot's come with rzRestore).
function rzCancel() {
    const job = _rzJob;
    _rzJob = null; _rzQueue.length = 0;
    if (job === null) return;
    simParallelBackgroundWait(SIM_LANE_RZ);
    if (!(job.nsl > 0)) return;
    const S = _simUnitState, c = S.columns, R = _rz, sl = S.sl, nb = R.aout[0];
    const done = job.parts !== undefined && job.cs > 0 ? job.parts[job.cs - 1][3] : job.rdone | 0;
    R.ok.fill(0, done, Math.max(done, nb));
    _rzP.fill(0); _rzP[0] = job.nsl; _rzP[1] = nb; _rzP[2] = TILE * 8; _rzP[3] = sl.kw; _rzP[4] = sl.kh; _rzP[5] = job.rdone | 0;
    simRustDirect('k_rz_cslabs', [sl.bits, sl.sfree, sl.home, sl.cur, sl.heads, sl.entries, sl.used, sl.ever, sl.hdr, R.rsl, R.bs, R.ok, c.x, c.y, R.rmask, R.rhome, R.rslot], _rzP);
}
// The same restored (utils_snapshot.js, after the units): this peer's slots
// by the ids, its own reserved slots, the births' rows and the lane's zeroing
// by the same kernels; the commit at the same tick as the encoding peer's.
function rzRestore(o) {
    _rzJob = null; _rzQueue.length = 0;
    if (!o) return;
    for (const r of o.q || []) _rzQueue.push({ playerId: r[0] | 0, half: !!r[1], byLevel: !!r[2], ids: Int32Array.from(r[3] || []) });
    if (!Number.isFinite(o.ns)) return;
    const S = _simUnitState, c = S.columns, map = _unitByIdMap();
    map._ok();
    const O = occupancyEnsure(), NT = Math.max(1, unitStatTables().NT);
    const bw = Math.ceil((O.w + 32) / 64) + 1, bh = Math.ceil((O.h + 32) / 64) + 1, ng = o.ng | 0, ns = o.ns | 0;
    const R = _rzReady(Math.max(o.list.length, ns, 1), NT * 64, bw * bh, O.bits.length, GRID_W * GRID_H);
    const slotOf = id => { if (!(id >= 0)) return -1; const u = map.get(id); return u && u._us === c ? u._si : -1; };
    R.grp.set(o.grp); R.gsp.set(o.gsp);
    R.cnt[0] = ng; R.cnt[1] = ns; R.cnt[2] = o.list.length;
    for (let i = 0; i < o.list.length; i++) R.list[i] = slotOf(o.list[i]);
    const job = { ids: new Int32Array(0), playerId: o.p | 0, half: !!o.half, byLevel: !!o.bl, due: _rzTickEnds + (o.left | 0), ng, ns, nsl: 0, nslots: 0, bw, bh };
    if (o.parts) { job.planned = o.planned; job.parts = o.parts; job.cs = o.cs | 0; }
    const done = o.done | 0;
    if (!job.half && ns > 0 && o.gt) {
        for (let g = 0; g < ng; g++) {
            const d = o.gt[g], t0 = R.gsp[g], m = o.planned ? o.planned[g] : R.grp[6 * g + 2];
            if (!d) continue;
            for (let t = t0; t < t0 + m; t++) { R.tg[t] = g; R.tmeta[t] = d[0]; R.tup[t] = d[1]; R.tr[t] = d[2]; R.tcr[t] = d[3]; }
            R.tcp.set(d[4], t0 * 64);
        }
        for (let i = 0; i < ns; i++) R.spw[i] = slotOf(o.spw[i]);
        R.pos.set(o.pos);
        R.aout[0] = o.aout[0]; R.aout[1] = o.aout[1]; R.aout[2] = o.aout[2];
        R.bt.set(o.bt); R.cj.set(o.cj);
        // (This peer's slots for the births not made yet, in the same order; their rows; the lane's zeroing.
        // Those made before the snapshot: units already, their slots by their ids, after the zeroing.)
        const nb = o.aout[0], sl = S.sl;
        R.bs.fill(-1, 0, done);
        if (!simHeapHas(sl.hdr)) { const h = simHeapArray(Int32Array, 8); h.set(sl.hdr); sl.hdr = h; }
        sl.hdr[7] = S.owners.length;
        _rzP.fill(0); _rzP[0] = nb - done; _rzP[1] = Math.min(S.cap, sl.sfree.length * SIM_SLAB);
        simRustDirect('k_rz_reserve', [sl.bits, sl.sfree, sl.home, sl.cur, sl.heads, sl.entries, sl.used, sl.ever, sl.hdr, R.rsl, R.rout, R.rmask, R.rhome, R.rslot], _rzP);
        S.owners.length = sl.hdr[7];
        job.nsl = R.rout[0]; job.nslots = R.rout[1]; job.rdone = done;
        if (job.nslots < nb - done) throw new Error('q / e restore: ' + job.nslots + ' slots for ' + (nb - done) + ' units');
        _rzCopyList(S);
        _rzP.fill(0); _rzP[0] = nb; _rzP[1] = ns; _rzP[3] = job.playerId; _rzP[4] = done;
        simRustDirect('k_rz_rows', [R.bt, R.pos, R.rslot, R.bs, R.rows, R.tup, R.tr, R.tcr], _rzP);
        if (done > 0) { R.ok.set(o.dok); R.bs.set(Int32Array.from(o.did, slotOf)); }
    }
    _rzJob = job;
}
// New units the slots hold (the free ones and the slabs not opened yet):
// the columns are the match's, sized at its start, never grown by q / e.
function _rzSlotRoom(S) { const sl = S.sl; return Math.max(0, sl.nfree + Math.max(0, Math.min(S.cap, sl.sfree.length * SIM_SLAB) - sl.slabs * SIM_SLAB) - 64 * SIM_SLAB); }
// (The share kernel's arrays: k_rz_shares' order; the helpers' by name.)
function _rzSharesArgs(R, c, U) { return [R.grp, R.cnt, R.gsh, R.list, R.newl, c.stackCount, c.effectiveStacks, c.unitLevel, c.baseLevel, c.effectiveLevel, c._lastAppliedEffectiveLevel, _effRowCols.rMaxE,
    c.maxE, c.jMaxE, U.bRad, c.esRad, c.statRow, c.bsRow, c.energy, c.dead]; }
function _rzSharesBind(c, U) { simParallelBind('rz.bmx', _effRowCols.rMaxE); simParallelBind('rz.brad', U.bRad); }
// The ids in ascending order (R.oa: their order) by the radix kernels, 8 bits a pass.
function _rzSortIds(R, n) {
    const P = _simParams, parts = Math.ceil(n / RZ_PER);
    for (let pass = 0; pass < 4; pass++) {
        P.fill(0, 0, 16); P[0] = n; P[1] = RZ_PER; P[2] = pass * 8; P[3] = pass === 0 ? 1 : 0; P[4] = pass & 1; P[6] = 8; P[7] = 1;
        simParallelRun(SIM_KERNEL_RZ_RADIX_HIST, parts);
        simParallelRun(SIM_KERNEL_RZ_RADIX_SCATTER, parts);
    }
}
// The upkeep bins of a list of slots (birth.rs k_upk_bins_par).
function _rzUpkeep(list, n, c, from = 0) {
    const U = _upkU;
    if (!U || U.cols !== c || !(n > 0)) return;
    const P = _simParams;
    simParallelBind('rz.upk', U.cnt);
    P.fill(0, 0, 8); P[0] = n; P[1] = U.np; P[2] = U.L1; P[3] = U.cnt.length; P[4] = 8192; P[5] = from;
    simParallelRun(list === _rz.newl ? SIM_KERNEL_RZ_UPK_NEW : list === _rz.bs ? SIM_KERNEL_RZ_UPK_BS : SIM_KERNEL_RZ_UPK_LIST, Math.ceil(n / 8192));
}
// The slot-zero table without the columns a stale reference to a reserved
// slot's last unit reads (its id, owner, position, flags: the core the
// commit writes, _SPB_CORE / _SPB_FINAL, and live / tmOn): the lane zeroes
// the rest while the tick runs, the commit writes these.
const _rzZt = { tab: null, n: 0, src: null };
function _rzZeroTable(Z) {
    if (_rzZt.src === Z.tab && _rzZt.tab && simHeapHas(_rzZt.tab)) return _rzZt;
    const ix = _spbColIx(), skip = new Set();
    for (const [k] of [..._SPB_CORE, ..._SPB_FINAL, ['live'], ['tmOn']]) { const e = ix.get(k); if (e !== undefined) skip.add(e[0]); }
    const keep = [];
    for (let i = 0; i < Z.n; i++) if (!skip.has(i)) keep.push(i);
    if (_rzZt.tab && simHeapHas(_rzZt.tab)) { simHeapFree(_rzZt.tab); simHeapFree(_rzZt.defs); }
    const tab = simHeapArray(Int32Array, keep.length * 3), defs = simHeapArray(Float64Array, keep.length * 2);
    keep.forEach((c, i) => { tab[3 * i] = Z.tab[3 * c]; tab[3 * i + 1] = Z.tab[3 * c + 1]; tab[3 * i + 2] = Z.tab[3 * c + 2]; defs[2 * i] = Z.defs[2 * c]; defs[2 * i + 1] = Z.defs[2 * c + 1]; });
    Object.assign(_rzZt, { tab, defs, n: keep.length, src: Z.tab });
    simParallelBind('rz.ztab', tab); simParallelBind('rz.zdefs', defs);
    return _rzZt;
}
// The columns a new unit takes from its template (the same owner and type:
// what its type's stats and effective tables give it; its levels, rows,
// maxEnergy and energy are the shares kernel's, the rest its slot's
// defaults and its row's core), captured at the action's tick: Z table
// entries and their byte offsets in a template's 64-byte capture.
const RZ_COPY_COLUMNS = ['esOk', 'esType', 'esVer', 'jFly', 'lzFlags', 'mvLane', 'mvReachD', 'mvReachA', 'mvShoot', 'mvRangeK', 'atkSty', 'atkWatch'];
const _rzCp = { Z: null, a: null, n: 0 };
function _rzCopyList(S) {
    const Z = _simSlotZeroTable(S);
    if (!Z) throw new Error('q / e: unit columns not in the heap');
    if (_rzCp.Z === Z.tab && _rzCp.a && simHeapHas(_rzCp.a)) return;
    const ix = _spbColIx(), L = [];
    let off = 0;
    for (const k of RZ_COPY_COLUMNS) {
        const e = ix.get(k);
        if (e === undefined) continue;
        const bytes = Z.tab[3 * e[0] + 1] * Z.tab[3 * e[0] + 2];
        if (off + bytes > 64) throw new Error('q / e: the type columns pass 64 bytes');
        L.push(e[0], off); off += bytes;
    }
    if (!_rzCp.a || !simHeapHas(_rzCp.a)) { _rzCp.a = simHeapArray(Int32Array, 64); simParallelBind('rz.cp', _rzCp.a); }
    _rzCp.a.set(L); _rzCp.n = L.length / 2; _rzCp.Z = Z.tab;
}
function processAction(a, playerId) {
    {
        // An order may give the player's idle workers something to do. (Not
        // move, attack or rally orders: they make no work; the workers they
        // take let go of theirs where it was, k_order_workers. Every idle
        // worker of the player searched again after a select-all click:
        // ~90 ms.)
        { const k = a.action; if (k !== 'move' && k !== 'attackMove' && k !== 'attack' && k !== 'attackBuilding' && k !== 'setRally' && k !== 'setRallyMany' && k !== 'towerTarget') workerWorkChanged(playerId); }
        // Any order for units supersedes queued move orders for them.
        const immediate = a[_actionImmediate];
        if (_orderQueue.length && a.action !== 'move' && a.action !== 'attackMove') {
            if (!_orderDropKernel(a, playerId)) _dropQueuedOrderUnits(immediate ? a.unitIds : a.unitIdSet, playerId);
        }
        if (a.action === 'place') {
            // count: the selected build level's stacks; a structure gets its
            // stacks up to them (placeBuilding), not that many more.
            // (Manual stacking off: L1 whatever an order says, the same on every peer.)
            if (thingBanned('building', a.itemType)) return;
            if (BUILD_MODE !== 'visible' && a.itemType !== 'area_upgrader' && !getTileEntityRef(a.gx, a.gy) && !buildModeAllows(a.gx, a.gy, a.itemType, playerId)) return;
            let count = MANUAL_STACKING_ENABLED ? Math.max(1, Math.floor(a.count || 1)) : 1;
            const opts = { autoUpgradeEnabled: a.autoUpgradeEnabled, buildEnabled: a.buildEnabled, stacks: count };
            // (An area's multiplier goes to 5 at most: one try a level.)
            if (a.itemType === 'area_upgrader') for (let i = 0; i < Math.min(count, 5); i++) placeBuilding(a.gx, a.gy, a.itemType, playerId, opts);
            else placeBuilding(a.gx, a.gy, a.itemType, playerId, opts);
        } else if (a.action === 'move' || a.action === 'attackMove') {
            if (!Number.isFinite(a.targetX) || !Number.isFinite(a.targetY)) return;
            _queueGroupMoveOrder(a, playerId, a.action === 'move' ? CMD_MOVING : CMD_ATTACK_MOVING);
        } else if (a.action === 'attack') {
            let target = getUnitById(a.targetId);
            const S0 = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
            if (target && S0 && target._us === S0.columns && target._si >= 0 && _unitCmdKernel(a, playerId, 3, { slot: target._si, id: target.id | 0, x: target.x, y: target.y, tile: -1 })) {
            } else if (target) {
                const attackers = _actionUnits(a);
                let position = null;
                for (let i = 0; i < attackers.length; i++) {
                    const u = attackers[i];
                    // (Not workers: they do not attack, and a target left on one would stay after it is gone.)
                    if ((immediate || a.unitIdSet.has(u.id)) && u.owner === playerId && !u.dead && !u.workerState) {
                        // (The movement kernel's attack order, mv.rs forced: it closes in by the atlas, no way of its own.)
                        unitAttackOrder(u);
                        u.targetUnit = target; u.targetBuilding = null; u.forcedAttackTarget = true;
                        // The target does not move while this action is applied.
                        position ||= { x: target.x, y: target.y };
                        u._forcedTargetLastSeenX = position.x; u._forcedTargetLastSeenY = position.y;
                        u.targetPos = position;
                    }
                }
            } else if (Number.isFinite(a.targetX) && Number.isFinite(a.targetY)) {
                // Target vanished before processing: continue toward last known position.
                // (Now, within this action: not through the tick's budget.)
                _processRawAction({ action: 'attackMove', unitIds: a.unitIds, targetX: a.targetX, targetY: a.targetY }, playerId);
            }
        } else if (a.action === 'attackBuilding') {
            let tb = getTileEntityRef(a.targetGx, a.targetGy);
            if (!(tb && tb.energy > 0)) tb = null;
            if (tb && Number.isInteger(tb.gx) && Number.isInteger(tb.gy) && _unitCmdKernel(a, playerId, 4, { slot: -1, id: 0, x: tb.x, y: tb.y, tile: tb.gy * GRID_W + tb.gx })) {
            } else if (tb) {
                const attackers = _actionUnits(a);
                let position = null;
                for (let i = 0; i < attackers.length; i++) {
                    const u = attackers[i];
                    if ((immediate || a.unitIdSet.has(u.id)) && u.owner === playerId && !u.dead && !u.workerState) {
                        unitAttackOrder(u);
                        u.targetBuilding = tb; u.targetUnit = null; u.forcedAttackTarget = false;
                        u._forcedTargetLastSeenX = null; u._forcedTargetLastSeenY = null;
                        position ||= { x: tb.x, y: tb.y };
                        u.targetPos = position;
                    }
                }
            }
        } else if (a.action === 'stop') {
            if (!_unitCmdKernel(a, playerId, 2, null)) for (let u of _actionUnits(a)) {
                if ((immediate || a.unitIdSet.has(u.id)) && u.owner === playerId) {
                    // Releasing hold resumes the unit's current orders
                    // (route, rally, worker task). Only free units stop.
                    if (u.holdPosition) { u.holdPosition = false; simMoveDisarm(u); continue; }
                    u.commandState = CMD_IDLE; u.path = null; u.targetUnit = null; u.targetBuilding = null; u._pendingPathTarget = null; u.forcedAttackTarget = false; u._forcedTargetLastSeenX = null; u._forcedTargetLastSeenY = null;
                    u._attackMoveGx = u._attackMoveGy = null;
                    if (u.workerState) {
                        _clearWorkerTarget(u);
                        clearWorkerTaskMemoryForFreeRetarget(u);
                        u.workerState = 'IDLE';
                    }
                }
            }
        } else if (a.action === 'hold') {
            if (!_unitCmdKernel(a, playerId, 1, null)) for (let u of _actionUnits(a)) {
                // Hold only disables movement. Orders, routes, targets and
                // worker tasks are kept, and new orders queue up while held.
                if ((immediate || a.unitIdSet.has(u.id)) && u.owner === playerId) { u.holdPosition = true; simMoveDisarm(u); }
            }
        } else if ((a.action === 'queueUnit' || a.action === 'queueWorker' || a.action === 'dequeueUnit' || a.action === 'dequeueWorker') && _spawnOneKernel(a, playerId)) {
            // (One building's queue: the group kernel's, wasm/src/spr.rs k_spawn_counts.)
        } else if (a.action === 'queueUnit') {
            let b = getBarrackAtTile(a.gx, a.gy);
            if (!(b && b.owner === playerId)) b = null;
            if (b && b.energy > 0 && !b.underConstruction) {
                let count = Math.max(1, Math.floor(a.count || 1));
                spawnQueuePush(b, Math.max(0, Math.min(count, 20 - spawnQueueCount(b))));
                if (typeof workSiteDirty === 'function') workSiteDirty(b.gx, b.gy);
                spawnerProductionChanged(b);
            }
        } else if (a.action === 'queueWorker') {
            let s = getSpawnerAtTile(a.gx, a.gy);
            if (!(s && s.owner === playerId)) s = null;
            if (s && s.energy > 0 && !s.underConstruction) {
                let count = Math.max(1, Math.floor(a.count || 1));
                spawnQueuePush(s, Math.max(0, Math.min(count, 10 - spawnQueueCount(s))));
                if (typeof workSiteDirty === 'function') workSiteDirty(s.gx, s.gy);
                spawnerProductionChanged(s);
            }
        } else if (a.action === 'buyResearch') {
            // Research bought with the player's R (stats: [[kind, key, statKey], ...], each toward level `to`, the R
            // spread evenly over them, the rest kept: data_dynamic.js researchBuy). Needs a built lab of the player's.
            if (hasOwnedActiveResearchLab(playerId) && Array.isArray(a.stats)) researchBuy(playerId, a.stats, a.to);
        } else if (a.action === 'workerAssign') {
            if (!(a.targetGx >= 0 && a.targetGy >= 0 && a.targetGx < GRID_W && a.targetGy < GRID_H)) return;
            _workerAssignOrder(a, playerId);
        } else if (a.action === 'setRally' || a.action === 'setRallyMany') {
            _rallySetTiles(a, playerId);
        } else if (a.action === 'resign') {
            resignedTeams.add(playerId);
            if (playerId === ownTeamId()) enterSpectateMode('defeated');
            checkWinCondition();
        } else if (a.action === 'forceResignTeam') {
            let targetTeam = Number.isFinite(a.targetTeam) ? Math.floor(a.targetTeam) : null;
            if (targetTeam !== null) {
                resignedTeams.add(targetTeam);
                if (targetTeam === ownTeamId()) enterSpectateMode('defeated');
                checkWinCondition();
            }
        } else if (a.action === 'orderMany') {
            // A multi-point order, one command: each point's units (ids or
            // their wire form) as that order, in the order of the points.
            const mode = a.mode === 'attackMove' || a.mode === 'workerAssign' ? a.mode : 'move', groups = Array.isArray(a.groups) ? a.groups : [];
            for (const g of groups) {
                if (!g || typeof g !== 'object') continue;
                const sub = { action: mode };
                for (const k of ['unitIds', 'uidz', 'targetX', 'targetY', 'targetType', 'targetGx', 'targetGy']) if (k in g) sub[k] = g[k];
                _processRawAction(sub, playerId);
            }
        } else if (a.action === 'spawnCounts') {
            // A group's queue changes, one command: per building (its tile
            // key, tkz) its count, + queued, - taken off (worker: spawners);
            // set: the count is the length to have (a slider's setting: the
            // difference taken when it runs; as changes, two teammates' 3 and
            // 7 at once made 10).
            const pre = a[_actionPrepared], keys = pre && pre.keys ? pre.keys : typeof a.tkz === 'string' ? _actionIdsDecodeW(a.tkz) : [];
            const counts = Array.isArray(a.counts) ? a.counts : [], N = GRID_W * GRID_H, cap = a.worker ? 10 : 20;
            if (SPAWN_COUNTS_KERNEL && _spProdOn() && _simWasmX.k_spawn_counts) {
                // (The kernel: wasm/src/spr.rs k_spawn_counts; changed tiles back.)
                const n = Math.min(keys.length, counts.length), T = _towerTargetTiles(n), C = _spawnCountsBuf(n);
                T.set(ArrayBuffer.isView(keys) ? keys.subarray(0, n) : keys.slice(0, n));
                for (let i = 0; i < n; i++) { const d = _actionInt(counts[i]); C[i] = a.set ? (d === null ? -1 : Math.max(0, Math.min(cap, d))) : d === null ? 0 : Math.max(-100, Math.min(100, d)); }
                // (A set's unreadable count: its building skipped.)
                if (a.set) for (let i = 0; i < n; i++) if (C[i] < 0) T[i] = -1;
                const m = spawnCountsKernel(T, C, n, playerId, !!a.worker, !!a.set), out = _spp.cout;
                const site = typeof workSiteDirty === 'function', dirty = typeof simPresentTileDirty === 'function';
                for (let i = 0; i < m; i++) { const t = out[i], gx = t % GRID_W, gy = (t - gx) / GRID_W; if (site) workSiteDirty(gx, gy); if (dirty) simPresentTileDirty(gx, gy); }
                return;
            }
            for (let i = 0; i < keys.length && i < counts.length; i++) {
                const t = keys[i], v = _actionInt(counts[i]);
                if (!(t >= 0 && t < N) || v === null) continue;
                const b0 = a.set ? (a.worker ? getSpawnerAtTile(t % GRID_W, (t - t % GRID_W) / GRID_W) : getBarrackAtTile(t % GRID_W, (t - t % GRID_W) / GRID_W)) : null;
                const d = a.set ? (b0 ? Math.max(0, Math.min(cap, v)) - spawnQueueCount(b0) : 0) : v;
                if (!d) continue;
                const gx = t % GRID_W, gy = (t - gx) / GRID_W, b = a.worker ? getSpawnerAtTile(gx, gy) : getBarrackAtTile(gx, gy);
                if (!(b && b.owner === playerId)) continue;
                if (d > 0) {
                    if (!(b.energy > 0) || b.underConstruction) continue;
                    spawnQueuePush(b, Math.max(0, Math.min(d, cap - spawnQueueCount(b))));
                    if (typeof workSiteDirty === 'function') workSiteDirty(b.gx, b.gy);
                } else spawnQueueDrop(b, -d);
                spawnerProductionChanged(b);
                if (typeof simPresentTileDirty === 'function') simPresentTileDirty(gx, gy);
            }
        } else if (a.action === 'dequeueUnit') {
            let b = getBarrackAtTile(a.gx, a.gy);
            if (!(b && b.owner === playerId)) b = null;
            if (b) {
                let count = Math.max(1, Math.floor(a.count || 1));
                spawnQueueDrop(b, count);
                spawnerProductionChanged(b);
            }
        } else if (a.action === 'dequeueWorker') {
            let s = getSpawnerAtTile(a.gx, a.gy);
            if (!(s && s.owner === playerId)) s = null;
            if (s) {
                let count = Math.max(1, Math.floor(a.count || 1));
                spawnQueueDrop(s, count);
                spawnerProductionChanged(s);
            }
        } else if (a.action === 'setToggleMany') {
            // A flag of a selection's buildings (their tile keys, tkz): the
            // kernel writes it by tile (wasm/src/ord.rs k_struct_flags); what
            // follows a change is per changed building.
            const spec = _ACTION_TOGGLES[a.toggle], ST = _ST;
            if (!spec || !ST || !ST.ctab || !(_simWasmX && _simWasmX.k_struct_flags)) return;
            const pre = a[_actionPrepared], keys = pre && pre.tiles ? pre.tiles : _actionRallyTiles(a), n = keys.length;
            if (!n) return;
            const tiles = _towerTargetTiles(n);
            tiles.set(keys);
            structRallyClasses();
            const cls = _stAllCls, T = _toggleOut(n), arrays = [tiles, ST.ctab, ST.rrow, ST.own, T.ops, T.cnt];
            for (const C of cls) { const Tb = C ? _sTables.get(C) : null; arrays.push(Tb ? Tb['c_' + spec.a] || null : null, Tb && spec.b ? Tb['c_' + spec.b] || null : null); }
            const P = _toggleP, on = !!a.enabled;
            P.fill(0); P[0] = n; P[1] = _stOwnerWord(playerId); P[2] = on ? 2 : 1; P[3] = spec.b && !on ? 1 : 0; P[4] = cls.length; P[5] = GRID_W * GRID_H; P[6] = spec.need ? 1 : 0; P[7] = spec.progress ? 4 : -1;
            simRustDirect('k_struct_flags', arrays, P);
            const m = T.cnt[0], L = T.ops;
            if (!m) return;
            if (spec.progress) structProgressOpsList(L, m);
            if (spec.production) for (let i = 0; i < m; i++) { const t = L[3 * i], gx = t % GRID_W; spawnerProductionChanged(getTileEntityRef(gx, (t - gx) / GRID_W)); }
            if (spec.salvage && typeof salvageMarksChanged === 'function') salvageMarksChanged();
            const dirty = typeof simPresentTileDirty === 'function', site = spec.salvage && typeof workSiteDirty === 'function';
            for (let i = 0; i < m; i++) { const t = L[3 * i], gx = t % GRID_W, gy = (t - gx) / GRID_W; if (dirty) simPresentTileDirty(gx, gy); if (site) workSiteDirty(gx, gy); }
        } else if (a.action === 'markSalvage') {
            // Toggle salvage mark on a building at gx,gy
            let target = getTileEntityRef(a.gx, a.gy);
            if (target && target.owner === playerId && target.markedForSalvage !== undefined) {
                target.markedForSalvage = !target.markedForSalvage;
                if (typeof salvageMarksChanged === 'function') salvageMarksChanged();
                if (typeof workSiteDirty === 'function') workSiteDirty(target.gx, target.gy);
            }
        } else if (a.action === 'setSalvage') {
            let target = getTileEntityRef(a.gx, a.gy);
            if (target && target.owner === playerId && target.markedForSalvage !== undefined) {
                target.markedForSalvage = !!a.marked;
                if (typeof salvageMarksChanged === 'function') salvageMarksChanged();
                if (typeof workSiteDirty === 'function') workSiteDirty(target.gx, target.gy);
            }
        } else if (a.action === 'setAutoUpgrade') {
            let target = getTileEntityRef(a.gx, a.gy);
            if (!(target && target.owner === playerId)) target = null;
            if (target) {
                target.autoUpgradeEnabled = !!a.enabled;
                if (!target.autoUpgradeEnabled) {
                    target.isUpgrading = false;
                }
                refreshThingProgressState(target);
            }
        } else if (a.action === 'setAutoStack') {
            let target = getTileEntityRef(a.gx, a.gy);
            if (!(target && target.owner === playerId)) target = null;
            if (target) {
                target.autoStackEnabled = !!a.enabled;
                refreshThingProgressState(target);
            }
        } else if (a.action === 'setBuildEnabled') {
            let target = getTileEntityRef(a.gx, a.gy);
            if (!(target && target.owner === playerId)) target = null;
            if (target) {
                target.buildEnabled = !!a.enabled;
            }
        } else if (a.action === 'setQueueEnabled') {
            let target = getTileEntityRef(a.gx, a.gy);
            if (!(target && target.owner === playerId && ((target instanceof Barrack) || isSpawnerEntity(target)))) target = null;
            if (target) {
                target.queueEnabled = !!a.enabled;
                spawnerProductionChanged(target);
            }
        } else if (a.action === 'setAutoResearch') {
            let target = getSpawnerAtTile(a.gx, a.gy);
            if (!(target && target.owner === playerId && target.type === 'research')) target = null;
            if (target) {
                // (Its task and whether it researches: derived from the player's queue.)
                target.autoResearchEnabled = !!a.enabled;
            }
        } else if (a.action === 'setBoost') {
            // A thing's energy or ★ boost (data_dynamic.js BOOSTS).
            if (!boostsBanned()) setPlayerThingBoost(playerId, a.kind, a.key, a.res, a.steps);
        } else if (a.action === 'shrineDrain') {
            // Where the player's shrine drains to: 1 energy, 2 \u2605, 3 both, 0 neither
            // (shrines off: no draining, the order is ignored).
            // A button's order is one target on or off (bit, on): two teammates turning
            // off one each at once keep both (as the whole mode, the later undid the other).
            if (SHRINES_ENABLED && players[playerId]) {
                const p = players[playerId];
                if (a.bit !== undefined) { const bit = (Math.floor(Number(a.bit)) || 0) & 3, cur = getPlayerShrineDrainMode(playerId); p.shrineDrain = a.on ? cur | bit : cur & ~bit; }
                else p.shrineDrain = (Math.floor(Number(a.drain)) || 0) & 3;
            }
        } else if (a.action === 'killUnit') {
            // One unit (unitId) or a group's (unitIds: one order, not one per
            // unit, each found by a scan of every unit: a 50k group's kill
            // was 50k orders of 600k compares). By the id map.
            // gameTick's dead-unit sweep releases the population slot.
            if (!_unitCmdKernel(a, playerId, 5, null)) {
                const byId = _unitByIdMap();
                const kill = u => { if (u && u.owner === playerId && !u.dead && !u.isKing) { u.energy = 0; u.dead = true; } };
                if (a.unitId !== undefined && a.unitId !== null) kill(byId.get(a.unitId));
                for (const id of a.unitIds) kill(byId.get(id));
            }
        } else if (a.action === 'resizeUnitGroup') {
            // (q / e (x2 / /2) is off for now: UNIT_RESIZE_ENABLED. The action does nothing, on every peer.)
            if (UNIT_RESIZE_ENABLED) {
            let subgroupFilter = {
                unitType: a.unitType || null,
                unitLevel: Number.isFinite(a.unitLevel) ? a.unitLevel : null
            };
            // (The kernel: its subgroups (type, and base level unless merged),
            // wasm/src/k.rs k_unit_resize; an old command's one subgroup the same.)
            if (!_unitResizeKernel(a, playerId, a.bySub ? !!a.byLevel : Number.isFinite(a.unitLevel))) resizeUnitSubgroup(playerId, a.unitIds || [], a.mode, subgroupFilter);
            }
        } else if (a.action === 'towerTarget') {
            // Resolve and encode the requested target once for all towers.
            const target = a.target;
            let kind = target ? TOWER_TARGET_KINDS.indexOf(target.type) : 0, value = -1;
            if (kind === 1) {
                const u = getUnitById(target.id);
                if (u && !u.dead && u.owner !== playerId && Number.isFinite(u.id)) value = Math.floor(u.id);
                else kind = 0;
            } else if (kind > 1 && Number.isFinite(target.gx) && Number.isFinite(target.gy)
                && _towerHostileStructureAt(kind, target.gx, target.gy, playerId)) {
                value = Math.floor(target.gy) * GRID_W + Math.floor(target.gx);
            } else {
                kind = 0;
            }
            const coords = a.towerCoords, n = Array.isArray(coords) ? coords.length : 0;
            // Every selected tower of the player takes the target (a unit by
            // id, a structure by tile, or none): its row's columns and the
            // preferred bit of its brain word, by the tile table (its class,
            // owner and row), in the kernel (wasm/src/tower.rs
            // k_tower_target); no tower object read. A target gone or out of
            // sight later is cleared by the towers' turns (k_tower_fire).
            structRallyClasses();
            const ST = _ST, TT = _sTables.get(Tower), tct = _stAllIx.get(Tower) || 0;
            if (!n || !TT || !tct || !ST.ctab || !simHeapHas(TT.c__ptK) || !simHeapHas(ST.brain)) return;
            const pre = a[_actionPrepared], ready = pre && pre.tiles ? pre.tiles : null;
            const tiles = _towerTargetTiles(n);
            tiles.set(ready && ready.length === n ? ready : _actionTowerTiles(coords));
            const P = _towerTargetP;
            P[0] = Math.min(n, tiles.length); P[1] = tct; P[2] = _stOwnerWord(playerId); P[3] = kind; P[4] = value;
            simRustDirect('k_tower_target', [tiles, ST.ctab, ST.rrow, ST.own, ST.brain, TT.c__ptK, TT.c__ptV], P);
            // (Shown at the next tick, not at the metadata cycle's end: their rows again.)
            if (typeof simPresentTileDirty === 'function') for (let i = 0; i < P[0]; i++) { const t = tiles[i], gx = t % GRID_W; simPresentTileDirty(gx, (t - gx) / GRID_W); }
        }
    }
}

// ============================================================
// CAMERA CONTROLS
// ============================================================
// The view's centre stays on the map: up to half a view past each edge, so
// edges and corners can be centred, zoomed into and worked at.
function cameraRange() {
    let vw = viewW / camera.zoom, vh = viewH / camera.zoom;
    return { minX: -vw / 2, maxX: WORLD_W - vw / 2, minY: -vh / 2, maxY: WORLD_H - vh / 2 };
}
function clampCamera() {
    let r = cameraRange();
    camera.x = Math.max(r.minX, Math.min(r.maxX, camera.x));
    camera.y = Math.max(r.minY, Math.min(r.maxY, camera.y));
}

// Settings > Target FPS: the Auto option shows the rate it currently uses.
// Also shows this display's choice (the window may have moved displays).
function refreshFpsTargetAutoLabel() {
    let select = document.getElementById('setting-fps-target');
    let opt = select && select.querySelector('option[value="auto"]');
    if (!opt) return;
    let text = `Auto (${getDisplayRefreshRate()} Hz)`;
    if (opt.textContent !== text) opt.textContent = text;
    let value = String(getFpsTargetSetting());
    if (select.value !== value) select.value = value;
}

function getMinCameraZoom() {
    return Math.max(.001, Math.min(viewW / WORLD_W, viewH / WORLD_H) * .9);
}

// Camera motion is time based, from the frame clock (see _runLoopFrame):
// every frame moves by exactly its share of time, whatever the frame rate.
// Keyboard panning: 1440 screen px/s (12 px per frame at 120 FPS), eased
// out over a few frames. Wheel zoom: 1.2x per notch, eased toward the
// target around the cursor.
const CAMERA_PAN_SPEED = 1440;
let cameraPanSpeedMultiplier = 0.4;

// Settings > Mouse cursor: the system's (0), or an arrow of this many pixels, white with a dark edge, over all of the page
// (the browser draws it as it draws the system's: no cost, no lag). The attack-move's cross and the hand that drags the
// layout stay theirs, the cross as large.
let cursorSize = 0;
function applyCursorSize() {
    let el = document.getElementById('cursor-style');
    if (!el) { el = document.createElement('style'); el.id = 'cursor-style'; document.head.appendChild(el); }
    const px = cursorSize;
    if (!px) { el.textContent = ''; return; }
    const svg = (box, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${px}' height='${px}' viewBox='0 0 ${box} ${box}'>${body}</svg>`)}")`;
    const arrow = svg(24, "<path d='M2 1.5v17.5l4.6-4.2 3 7 3.4-1.5-3-6.8h6.3z' fill='#fff' stroke='#000' stroke-width='1.6' stroke-linejoin='round'/>");
    const lines = "<circle cx='12.5' cy='12.5' r='7'/><path d='M12.5 2v6M12.5 17v6M2 12.5h6M17 12.5h6'/>";
    const cross = svg(25, `<g fill='none' stroke-linecap='round'><g stroke='#000' stroke-width='4'>${lines}</g><g stroke='#ff5a4a' stroke-width='2'>${lines}</g></g>`);
    const at = Math.round(px * 2 / 24), mid = Math.round(px / 2);
    el.textContent = `html, body:not(.layout-edit) *:not(input[type="text"], input[type="number"], textarea) { cursor: ${arrow} ${at} ${at}, default !important; }`
        + ` body:not(.layout-edit) #game-area.attack-move, body:not(.layout-edit) #game-area.attack-move * { cursor: ${cross} ${mid} ${mid}, crosshair !important; }`;
}

// A top bar slider's thumb and value at a position (0..100), the end label it would lie on hidden.
function placeTopSlider(control, position) {
    control.style.setProperty('--position', position + '%');
    control.dataset.labelSide = position < 40 ? 'after' : 'before';
    control.dataset.edge = position <= 20 ? 'min' : position >= 83 ? 'max' : '';
}

function initCameraSpeedControl() {
    const input = document.getElementById('camera-speed');
    if (!input) return;
    const control = input.parentElement;
    const output = control.querySelector('output');
    const sync = () => {
        input.value = String(cameraPanSpeedMultiplier);
        const text = cameraPanSpeedMultiplier.toFixed(1) + '×';
        output.textContent = text + ' 📷';
        input.setAttribute('aria-valuetext', text);
        placeTopSlider(control, (cameraPanSpeedMultiplier - 0.1) / 0.9 * 100);
    };
    sync();
    input.addEventListener('input', () => {
        const value = Number(input.value);
        if (!Number.isFinite(value)) return;
        cameraPanSpeedMultiplier = Math.max(0.1, Math.min(1, Math.round(value * 10) / 10));
        sync();
        noteCameraPanInput();
        saveUiSettingsToStorage();
    });
}
// The top bar's brightness: a power of two of the picture's gain (-1..1, 0 the
// middle: the picture as drawn, 50% to 200%), 2D and 3D alike (renderer3d.js
// viewExposure: the final pass's gain, white stays white).
let displayBrightness = 0;

function initBrightnessControl() {
    const input = document.getElementById('brightness');
    if (!input) return;
    const control = input.parentElement;
    const output = control.querySelector('output');
    const sync = () => {
        input.value = String(displayBrightness);
        const text = Math.round(Math.pow(2, displayBrightness) * 100) + '%';
        output.textContent = text + ' ☀';
        input.setAttribute('aria-valuetext', text);
        placeTopSlider(control, (displayBrightness + 1) / 2 * 100);
    };
    sync();
    input.addEventListener('input', () => {
        const value = Number(input.value);
        if (!Number.isFinite(value)) return;
        displayBrightness = Math.max(-1, Math.min(1, Math.round(value * 20) / 20));
        sync();
        saveUiSettingsToStorage();
    });
    // (Double click: back to the middle.)
    input.addEventListener('dblclick', () => { displayBrightness = 0; sync(); saveUiSettingsToStorage(); });
}
// The top bar's zoom (0.5..1.5): CSS zoom on the top bar and the side and bottom panels (style.css --ui-zoom); the
// game view keeps its own size and resolution. A page cannot set the browser's own zoom, so Ctrl + mouse wheel
// (outside the game view, where it zooms the camera) and Ctrl + / Ctrl - / Ctrl 0 step this one instead, at the
// browser's steps, and the slider follows. Applied as the slider moves (it and the clock are not zoomed: it stays
// under the pointer).
let uiZoom = 1;
const UI_ZOOM_STEPS = [0.5, 0.65, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
let _uiZoomRaf = 0, _uiZoomShow = null;
// (The top bar's own: no larger than its parts fit beside each other in the window: its right half is 527px, and beside
// it the clock's half and the zoom slider.)
function _applyHudZoom() {
    const z = String(Math.round(Math.max(0.5, Math.min(uiZoom, (window.innerWidth / 2 - 139) / 527)) * 1000) / 1000), s = document.documentElement.style;
    if (s.getPropertyValue('--hud-zoom') !== z) s.setProperty('--hud-zoom', z);
}
function _applyUiZoom() {
    document.documentElement.style.setProperty('--ui-zoom', String(uiZoom));
    _applyHudZoom();
    // (The game view's size changed with the panels: the canvases follow, as after a window resize; once a frame.)
    if (!_uiZoomRaf) _uiZoomRaf = requestAnimationFrame(() => { _uiZoomRaf = 0; window.dispatchEvent(new Event('resize')); });
}
function setUiZoom(v, save = true) {
    v = Math.max(0.5, Math.min(1.5, Math.round(v * 100) / 100));
    if (_uiZoomShow) _uiZoomShow(v);
    if (v === uiZoom) return;
    uiZoom = v;
    _applyUiZoom();
    if (save) saveUiSettingsToStorage();
}
function stepUiZoom(dir) {
    const next = dir > 0 ? UI_ZOOM_STEPS.find(s => s > uiZoom + 1e-6) : [...UI_ZOOM_STEPS].reverse().find(s => s < uiZoom - 1e-6);
    if (next !== undefined) setUiZoom(next);
}
function initUiZoomControl() {
    const input = document.getElementById('ui-zoom');
    if (!input) return;
    const control = input.parentElement, output = control.querySelector('output');
    const show = v => {
        input.value = String(v);
        const text = Math.round(v * 100) + '%';
        output.textContent = text + ' 🔍';
        input.setAttribute('aria-valuetext', text);
        placeTopSlider(control, (v - 0.5) * 100);
    };
    const read = () => { const v = Number(input.value); return Number.isFinite(v) ? v : uiZoom; };
    _uiZoomShow = show;
    show(uiZoom);
    if (uiZoom !== 1) _applyUiZoom(); else _applyHudZoom();
    window.addEventListener('resize', _applyHudZoom);
    input.addEventListener('input', () => setUiZoom(read(), false));
    input.addEventListener('change', () => { setUiZoom(read(), false); saveUiSettingsToStorage(); });
    input.addEventListener('dblclick', () => setUiZoom(1));
    // Ctrl + wheel outside the game view (there it zooms the camera): a step a notch (a touchpad's small deltas added up).
    let acc = 0;
    document.addEventListener('wheel', ev => {
        if (!ev.ctrlKey || (ev.target instanceof Element && ev.target.closest('#game-area'))) return;
        ev.preventDefault();
        acc += ev.deltaY;
        if (Math.abs(acc) < 40 && Math.abs(ev.deltaY) < 40) return;
        stepUiZoom(acc < 0 ? 1 : -1);
        acc = 0;
    }, { passive: false, capture: true });
    // Ctrl + / Ctrl - / Ctrl 0 (the browser's zoom keys).
    window.addEventListener('keydown', ev => {
        if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
        const k = ev.key, c = ev.code;
        const dir = k === '+' || k === '=' || c === 'NumpadAdd' ? 1 : k === '-' || k === '_' || c === 'NumpadSubtract' ? -1 : k === '0' || c === 'Numpad0' ? 0 : null;
        if (dir === null) return;
        ev.preventDefault();
        if (dir === 0) setUiZoom(1); else stepUiZoom(dir);
    }, true);
}
// The side panels' widths and the bottom bar's height: their edges dragged (layout_edit.js asks to keep it; locked, the
// edges take no press), kept in localStorage; a double click on an edge: its default back. The game view's canvases
// follow each change, as after a window resize.
let panelSizes = {};
const PANEL_SIZES_STORE = 'defence3.panelSizes';
const PANEL_LIMITS = { left: [140, 640], right: [160, 760], bottom: [44, 640] };
function _panelEl(k) { return document.getElementById(k === 'left' ? 'left-panel' : k === 'right' ? 'right-panel' : 'bottom-bar'); }
function _panelApply(k, v) {
    const el = _panelEl(k);
    if (!el) return;
    if (k === 'bottom') { el.style.height = v ? v + 'px' : ''; el.classList.toggle('bb-sized', !!v); }
    else el.style.width = v ? v + 'px' : '';
}
let _panelResizeRaf = 0;
function _panelResized() { if (!_panelResizeRaf) _panelResizeRaf = requestAnimationFrame(() => { _panelResizeRaf = 0; window.dispatchEvent(new Event('resize')); }); }
function _panelSizesSave() { try { localStorage.setItem(PANEL_SIZES_STORE, JSON.stringify(panelSizes)); } catch (_) { } }
function _panelSizeOk(k, v) { return Number.isFinite(v) ? Math.max(PANEL_LIMITS[k][0], Math.min(PANEL_LIMITS[k][1], Math.round(v))) : 0; }
// All of them at once (a missing one: its default).
function panelSizesSet(sizes) {
    panelSizes = {};
    for (const k of Object.keys(PANEL_LIMITS)) { const v = _panelSizeOk(k, sizes[k]); if (v) panelSizes[k] = v; _panelApply(k, v); }
    _panelSizesSave();
    _panelResized();
}
function initPanelResizers() {
    try { const v = JSON.parse(localStorage.getItem(PANEL_SIZES_STORE) || '{}'); if (v && typeof v === 'object') panelSizes = v; } catch (_) { }
    for (const k of ['left', 'right', 'bottom']) {
        const el = _panelEl(k);
        if (!el) continue;
        if (Number.isFinite(panelSizes[k])) _panelApply(k, _panelSizeOk(k, panelSizes[k]));
        const h = document.createElement('div');
        h.className = 'panel-resizer panel-resizer-' + k;
        h.title = 'Drag to resize · double click: default size';
        el.appendChild(h);
        h.addEventListener('pointerdown', ev => {
            if (ev.button !== 0) return;
            ev.preventDefault(); ev.stopPropagation();
            if (!layoutChangeBegin()) return;
            h.setPointerCapture(ev.pointerId);
            h.classList.add('active');
            // (Sizes in the panel's own pixels: its zoom divided out of the pointer's.)
            const r = el.getBoundingClientRect(), z = (k === 'bottom' ? r.height / Math.max(1, el.offsetHeight) : r.width / Math.max(1, el.offsetWidth)) || 1;
            const start = k === 'bottom' ? el.offsetHeight : el.offsetWidth, x0 = ev.clientX, y0 = ev.clientY;
            const move = e => {
                const d = k === 'left' ? e.clientX - x0 : k === 'right' ? x0 - e.clientX : y0 - e.clientY;
                const v = _panelSizeOk(k, start + d / z);
                if (v === panelSizes[k] || !d) return;
                panelSizes[k] = v; _panelApply(k, v); _panelResized();
            };
            const up = () => {
                h.classList.remove('active');
                h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
                _panelSizesSave();
                layoutChangeEnd();
            };
            h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
        });
        h.addEventListener('dblclick', () => {
            if (!layoutChangeBegin()) return;
            delete panelSizes[k]; _panelApply(k, 0); _panelResized();
            _panelSizesSave();
            layoutChangeEnd();
        });
    }
}
// Start promptly from rest, but ease velocity through direction changes.
// Both rendered frames and the compositor slide integrate this same curve.
// Releasing every key keeps the shorter glide to a stop.
const CAMERA_PAN_START_EASE_MS = 0;
const CAMERA_PAN_TURN_EASE_MS = 45;
// A press from rest counts from this much before the key (at most from the
// last drawn frame): the first frame after the key, and the slide at once,
// show a whole step, however shortly before that frame the key came. (At its
// own time a key 1 ms before a frame moved 1.4 px in it: nothing to see
// until the frame after, 8 ms later at 120 Hz, 17 ms at 60.)
const CAMERA_PAN_HEAD_START_MS = 12;
const CAMERA_PAN_EASE_MS = 20;
const CAMERA_ZOOM_EASE_MS = 45;
let _cameraFrameTime = 0;
let _cameraPanVel = { x: 0, y: 0 };
// Velocity the pan eases toward (from the keys held), world px per second.
let _cameraPanTarget = { x: 0, y: 0 };
let _cameraZoomAnim = null; // { target, clientX, clientY, applied }

// Sets the zoom keeping the world point under (clientX, clientY) in place.
function setCameraZoomAt(zoom, clientX, clientY) {
    let gameArea = document.getElementById('game-area');
    if (!gameArea || !(zoom > 0)) return;
    let rect = gameArea.getBoundingClientRect();
    let screenX = clientX - rect.left;
    let screenY = clientY - rect.top;
    let worldBeforeX = camera.x + screenX / camera.zoom;
    let worldBeforeY = camera.y + screenY / camera.zoom;
    let r3 = renderDimensionMode === '3d' && renderer3dInstance
        && typeof renderer3dInstance.buildViewProjection === 'function' && typeof renderer3dInstance.screenToGround === 'function'
        ? renderer3dInstance : null;
    let worldBefore3D = null;
    if (r3) {
        r3.buildViewProjection(get3DProjectionSnapshot());
        let picked = r3.screenToGround(clientX, clientY, rect);
        if (picked && Number.isFinite(picked.x) && Number.isFinite(picked.y)) worldBefore3D = { x: picked.x * TILE, y: picked.y * TILE };
    }
    camera.zoom = zoom;
    if (!r3) {
        camera.x = worldBeforeX - screenX / camera.zoom;
        camera.y = worldBeforeY - screenY / camera.zoom;
    } else if (worldBefore3D) {
        r3.buildViewProjection(get3DProjectionSnapshot());
        let picked = r3.screenToGround(clientX, clientY, rect);
        if (picked && Number.isFinite(picked.x) && Number.isFinite(picked.y)) {
            camera.x += worldBefore3D.x - picked.x * TILE;
            camera.y += worldBefore3D.y - picked.y * TILE;
        }
    }
    clampCamera();
}

// Target pan velocity (world px per second) for the keys held now.
function getCameraPanTargetVelocity() {
    let moveX = 0;
    let moveY = 0;
    let up = keysDown['arrowup'] || keysDown['w'];
    let down = keysDown['arrowdown'] || keysDown['s'];
    let right = keysDown['arrowright'] || keysDown['d'];
    let left = keysDown['arrowleft'] || keysDown['a'];
    if (renderDimensionMode === '3d' && renderer3dInstance && typeof renderer3dInstance.getGroundMovementBasis === 'function') {
        let basis = renderer3dInstance.getGroundMovementBasis();
        if (up) { moveX += basis.forwardX; moveY += basis.forwardZ; }
        if (down) { moveX -= basis.forwardX; moveY -= basis.forwardZ; }
        if (right) { moveX += basis.rightX; moveY += basis.rightZ; }
        if (left) { moveX -= basis.rightX; moveY -= basis.rightZ; }
    } else {
        if (up) moveY -= 1;
        if (down) moveY += 1;
        if (left) moveX -= 1;
        if (right) moveX += 1;
    }
    let moveLen = detHypot(moveX, moveY);
    let speed = CAMERA_PAN_SPEED * cameraPanSpeedMultiplier / camera.zoom;
    return { x: moveLen > 0 ? moveX / moveLen * speed : 0, y: moveLen > 0 ? moveY / moveLen * speed : 0 };
}

// Pan key changes since the camera last moved, with the time they happened
// (the event's own time, even when the page was busy when it was pressed):
// the camera turns at that moment, not at the next frame. The camera slide
// is rebuilt at once, so the picture turns without waiting for a frame.
let _cameraPanInputs = [];
function noteCameraPanInput(time) {
    if (!gameStarted) return;
    let target = getCameraPanTargetVelocity();
    let last = _cameraPanInputs.length ? _cameraPanInputs[_cameraPanInputs.length - 1] : _cameraPanTarget;
    if (target.x === last.x && target.y === last.y) return;
    let t = Number.isFinite(time) && time > 0 ? Math.min(time, performance.now()) : performance.now();
    if (last.x === 0 && last.y === 0 && _cameraPanVel.x === 0 && _cameraPanVel.y === 0) t -= CAMERA_PAN_HEAD_START_MS;
    // Never rewrite motion already drawn, or reorder delayed key events.
    t = Math.max(t, _cameraFrameTime, _cameraPanInputs.length ? _cameraPanInputs[_cameraPanInputs.length - 1].t : 0);
    _cameraPanInputs.push({ t, x: target.x, y: target.y });
    if (typeof refreshCameraSlideForInput === 'function') refreshCameraSlideForInput();
}

// Pan motion over `sec` seconds from time t0 (ms): velocity (v0x, v0y) eases
// toward the target (tx, ty), easing turns and stops but starting promptly
// from rest. The
// target switches at each input's time. Returns the distance moved (world
// px) and the velocity and target at the end. Inputs from before t0 already
// apply at t0.
// (out: an object written and returned, for callers that run it many times a frame (renderer.js _buildCameraSlide):
// no garbage. Its x, y, vx, vy, tx, ty as the returned object's.)
function cameraPanTravel(v0x, v0y, tx, ty, t0, sec, inputs, out) {
    const S = out || { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, t: 0 };
    S.x = 0; S.y = 0; S.vx = v0x; S.vy = v0y; S.tx = tx; S.ty = ty; S.t = t0;
    const end = t0 + sec * 1000;
    for (let i = 0; i < inputs.length; i++) {
        const input = inputs[i];
        if (input.t > S.t) {
            if (input.t > end) break;
            _cameraPanTravelStep(S, input.t);
        }
        S.tx = input.x; S.ty = input.y;
    }
    _cameraPanTravelStep(S, end);
    return S;
}
function _cameraPanTravelStep(S, to) {
    const s = (to - S.t) / 1000;
    if (!(s > 0)) return;
    const tau = (S.tx !== 0 || S.ty !== 0
        ? S.vx !== 0 || S.vy !== 0 ? CAMERA_PAN_TURN_EASE_MS : CAMERA_PAN_START_EASE_MS
        : CAMERA_PAN_EASE_MS) / 1000;
    if (!(tau > 0)) { S.x += S.tx * s; S.y += S.ty * s; S.vx = S.tx; S.vy = S.ty; S.t = to; return; }
    const k = Math.exp(-s / tau);
    S.x += S.tx * s + (S.vx - S.tx) * (1 - k) * tau;
    S.y += S.ty * s + (S.vy - S.ty) * (1 - k) * tau;
    S.vx = S.tx + (S.vx - S.tx) * k;
    S.vy = S.ty + (S.vy - S.ty) * k;
    S.t = to;
}

function updateCamera(frameTime) {
    let t = Number.isFinite(frameTime) ? frameTime : performance.now();
    let dt = _cameraFrameTime ? t - _cameraFrameTime : 0;
    _cameraFrameTime = t;
    // Long stalls (hidden tab, loading) must not fling the camera, but
    // ordinary hitches must be covered in full: a camera that drops time
    // during a hitch visibly slows down and speeds up again.
    dt = Math.max(0, Math.min(250, dt));

    let zoomAnim = _cameraZoomAnim;
    if (zoomAnim) {
        if (zoomAnim.applied !== camera.zoom) {
            // Something else set the zoom (pinch, minimap, tools): it wins.
            _cameraZoomAnim = null;
        } else {
            let k = 1 - Math.exp(-dt / CAMERA_ZOOM_EASE_MS);
            let z = Math.exp(Math.log(camera.zoom) + (Math.log(zoomAnim.target) - Math.log(camera.zoom)) * k);
            if (Math.abs(z / zoomAnim.target - 1) < 0.002) z = zoomAnim.target;
            z = Math.max(getMinCameraZoom(), Math.min(MAX_CAMERA_ZOOM, z));
            setCameraZoomAt(z, zoomAnim.clientX, zoomAnim.clientY);
            zoomAnim.applied = camera.zoom;
            if (z === zoomAnim.target || camera.zoom !== z) _cameraZoomAnim = null;
        }
    }

    // Pan: the eased motion through this frame's key changes (see
    // cameraPanTravel), so every frame moves by exactly its share of time.
    let vel = _cameraPanVel;
    let inputs = _cameraPanInputs;
    // An input handled before this callback can still be newer than its RAF
    // timestamp. Keep it for the next frame and for the compositor forecast.
    _cameraPanInputs = inputs.filter(input => input.t > t);
    if (dt > 0) {
        let r = cameraPanTravel(vel.x, vel.y, _cameraPanTarget.x, _cameraPanTarget.y, t - dt, dt / 1000, inputs);
        camera.x += r.x;
        camera.y += r.y;
        vel.x = r.vx;
        vel.y = r.vy;
        _cameraPanTarget.x = r.tx;
        _cameraPanTarget.y = r.ty;
    }
    // The keys held now (zoom or 3D rotation may also have changed the speed).
    // Do not apply future key states retroactively to this frame. With no
    // pending events, refresh the target for zoom/speed/orbit changes too.
    let target = _cameraPanInputs.length ? _cameraPanTarget : getCameraPanTargetVelocity();
    _cameraPanTarget.x = target.x;
    _cameraPanTarget.y = target.y;
    if (Math.abs(vel.x) < 1 && target.x === 0) vel.x = 0;
    if (Math.abs(vel.y) < 1 && target.y === 0) vel.y = 0;

    clampCamera();
}

// ============================================================
// GAME INIT & MAIN LOOP
// ============================================================
let _simShadowStartedThisMatch = false;
let _simShadowMatchTick = -1;
let _simClientStartedThisMatch = false;

function startGame() {
    GRID_W = Math.min(MAP_SIZE_MAX, GRID_W); GRID_H = Math.min(MAP_SIZE_MAX, GRID_H);
    WORLD_W = GRID_W * TILE; WORLD_H = GRID_H * TILE;
    _simShadowStartedThisMatch = false;
    _simClientStartedThisMatch = false;
    if (typeof simClientStop === 'function') simClientStop();
    document.getElementById('lobby').style.display = 'none';
    let go = document.getElementById('game-over');
    if (go) go.style.display = 'none';

    resetWorldState();
    if (typeof selectionPrewarmReset === 'function') selectionPrewarmReset();
    if (typeof viewSweepReset === 'function') viewSweepReset();
    resetOrderMarkers();
    matchFullVisibility = !!fullVisibility;

    rebuildPrecomputedStatsMap();

    resetMapDamageAlerts();
    controlGroupAlertState = {};
    controlGroups = {};
    popupControlGroups = {};
    activePopupControlGroupKey = '';
    localDefeated = false;
    localDefeatAuto = false;
    spectateMode = 'none';
    resignedTeams = new Set();
    graphMetric = 'units';
    gameStatsHistory = [];
    researchPanelOpenState = {};

    for (let p of players) {
        p.energy = STARTING_MONEY;
        p.astar = STARTING_ASTAR;
        p.resourceMaxValues = {};
        p.popCount = 0;
        p.researchLevels = {};
        p.researchMultipliers = {};
        p.researchPoints = 0;
        p.shrine = 0;
        p.shrineDrain = SHRINE_DRAIN_DEFAULT;
        p.boosts = {};
        p.boostOn = { energy: true, astar: true };
        if (p._resourceFixedValues) p._resourceFixedValues.shrine = 0;
    }
    shrineResetPending();
    for (let playerId = 0; playerId < players.length; playerId++) {
        _ensurePlayerResourceState(playerId);
    }

    rng = mulberry32(gameSeed);
    visualRng = mulberry32(gameSeed ^ 0xDEADBEEF); // separate RNG for visual effects
    // (A restored scene brings its own terrain, areas and mines (applySoloScene):
    // a generated map only to be replaced left ~250 MB of old-generation garbage
    // at 1M units, collected mid-game in 37-65 ms major GCs. Only the rows the
    // scene's terrain is written into.)
    let teams = (activeTeamIds && activeTeamIds.length > 0) ? activeTeamIds : [0, 1];
    if (startGameSkipMap) { mapVoidReset(); areas = []; areaIdGrid = Array.from({ length: GRID_H }, () => new Int32Array(GRID_W).fill(-1)); }
    // (The void before the areas: an area is all void or all floor. map.js.)
    else { generateVoid(teams.length); generateAreas(); }
    // Apply capacities before resource generation creates any structure rows.
    _popBudgetApply(teams.length);
    const mineLimit = memoryBudgetMines(CONFIG_MAX_POP, teams.length, GRID_W * GRID_H);
    const requestedMines = GOLD_MINE_COUNT + ASTAR_MINE_COUNT;
    if (requestedMines > mineLimit) {
        GOLD_MINE_COUNT = Math.floor(GOLD_MINE_COUNT * mineLimit / requestedMines);
        ASTAR_MINE_COUNT = mineLimit - GOLD_MINE_COUNT;
    }
    let spawns = pickPlayerSpawns(teams.length);
    if (!startGameSkipMap) {
        generateResourceMinesMixed(spawns, mineLimit);
        // (Every player starts within reach of both resources: map.js.)
        spawns = settleSpawnsNearResources(spawns);
    }

    let teamSpawnPos = {};
    let teamStarterSpawnState = {};

    startingResourcesConfig = normalizeStartingResourcesConfig(startingResourcesConfig);

    // The nearest buildable tile to `origin`: least Manhattan distance, ties
    // by row then column (the origin itself excluded). Tiles only fill up
    // while the match is set up, so each origin keeps a cursor into that
    // order and the next search resumes where the last one stopped: all the
    // starting buildings of a base cost one pass over the tiles they cover.
    let starterBuildCursors = new Map();
    let findStarterBuildSpot = (origin) => {
        let isBuildableStarterTile = (gx, gy) => {
            if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
            let cell = grid[gy][gx];
            if (!cell || cellType[(cell) - 1] !== TYPE_FLOOR || cellItemGet(cell) || getTileEntityRef(gx, gy)) return false;
            if (getGoldMineAt(gx, gy) || getAstarMineAt(gx, gy)) return false;
            return true;
        };
        let ox = origin.gx, oy = origin.gy;
        let key = ox + ',' + oy;
        // Position in the order: ring r, row offset dy, and side (0: -dx, 1: +dx).
        let cur = starterBuildCursors.get(key);
        if (!cur) { cur = { r: 1, dy: -1, side: 0 }; starterBuildCursors.set(key, cur); }
        let maxR = GRID_W + GRID_H;
        for (; cur.r <= maxR; cur.r++, cur.dy = -cur.r, cur.side = 0) {
            let r = cur.r;
            // Rows of the ring that lie on the map.
            if (cur.dy < -r) cur.dy = -r;
            if (oy + cur.dy < 0) { cur.dy = -oy; cur.side = 0; }
            let dyEnd = Math.min(r, GRID_H - 1 - oy);
            for (; cur.dy <= dyEnd; cur.dy++, cur.side = 0) {
                let adx = r - Math.abs(cur.dy);
                for (; cur.side < 2; cur.side++) {
                    if (cur.side === 1 && adx === 0) continue;
                    let fx = ox + (cur.side === 0 ? -adx : adx), fy = oy + cur.dy;
                    if (isBuildableStarterTile(fx, fy)) return { gx: fx, gy: fy };
                }
            }
        }
        return null;
    };

    let applyWorkerDefaults = (u) => {
        if (!u) return;
        let resourceCollectorKey = getResourceTypeByCollectorUnit(u.unitType);
        if (resourceCollectorKey) {
            u.workerState = 'IDLE'; u.workerType = u.unitType; u.carryingValue = 0; _clearWorkerTarget(u);
        } else if (u.unitType === 'salvager_unit') {
            u.workerState = 'IDLE'; u.workerType = 'salvager'; u.carryingValue = 0; _clearWorkerTarget(u);
        } else if (u.unitType === 'builder_unit') {
            u.workerState = 'IDLE'; u.workerType = 'builder'; u.carryingValue = 0; _clearWorkerTarget(u); u.builderHasMaterial = false;
        } else if (u.unitType === 'healer_unit') {
            u.workerState = 'IDLE'; u.workerType = 'healer'; u.carryingValue = 0; _clearWorkerTarget(u); u.healerHasMaterial = false;
        } else if (u.unitType === 'researcher_unit') {
            u.workerState = 'IDLE'; u.workerType = 'researcher'; u.carryingValue = 0; _clearWorkerTarget(u); u.researcherHasMaterial = false;
        }
    };

    let completeStarterBuilding = (item, itemKey, owner, level) => {
        if (!item) return;
        let lvl = Math.max(1, clampThingLevel(level || 1));
        let stacks = getRequiredStacksForLevel(lvl);
        item.stacks = stacks;
        item.manualStacks = stacks;
        item.effectiveStacks = stacks;
        item.level = lvl;
        item.effectiveLevel = lvl;
        item.potentialEffectiveLevel = lvl;
        item.underConstruction = false;
        structureWallSync(item);
        upkeepThingDirty(item);
        item.isUpgrading = false;

        if (item instanceof Tower) {
            item.updateStats();
        } else {
            let calcType = itemKey;
            if (item.type === 'barrack') calcType = `barrack_${item.unitType}`;
            let stats = calculateItemStats(calcType, lvl, owner);
            if (Number.isFinite(stats.maxEnergy)) {
                item.maxEnergy = Math.max(1, Math.floor(stats.maxEnergy));
                item.energy = item.maxEnergy;
            }
            if (Number.isFinite(stats.damage)) item.damage = stats.damage;
            if (item.spawnCooldown !== undefined) {
                let fallbackType = getSpawnerFallbackUnitType(item);
                let buildingKey = (item.type === 'barrack') ? `barrack_${item.unitType}` : item.type;
                item.spawnCooldown = Math.round(getBarrackSpawnCooldown(fallbackType, lvl, owner, buildingKey) * TICK_RATE);
            }
        }
        updateItemTextCache(item);
        // Built at once: it sees from now (visibility coverage).
        if (typeof visCoverOnBuildingChanged === 'function') visCoverOnBuildingChanged(item);
    };

    let getPlacedBuildingEntityAt = (gx, gy, itemKey, owner) => {
        if ((BASE_CARD_TYPES[itemKey] || {}).target === 'wall') {
            let t = getTowerAtTile(gx, gy);
            return (t && t.owner === owner && t.type === itemKey) ? t : null;
        }
        if (itemKey.startsWith('barrack_')) {
            let unitType = (BASE_CARD_TYPES[itemKey] || {}).unitType || 'norm';
            let b = getBarrackAtTile(gx, gy);
            return (b && b.owner === owner && b.unitType === unitType) ? b : null;
        }
        if (itemKey === 'spawner' || itemKey === 'salvager' || itemKey === 'builder_spawner' || itemKey === 'healer_spawner' || itemKey === 'research') {
            let s = getSpawnerAtTile(gx, gy);
            return (s && s.owner === owner && s.type === itemKey) ? s : null;
        }
        return (grid[gy] && grid[gy][gx]) ? cellItemGet(grid[gy][gx]) : null;
    };

    let spawnStartingBuilding = (pid, origin, itemKey, level) => {
        if (playerStructureCount(pid) >= getPlayerStructureLimit()) return null;
        let spot = findStarterBuildSpot(origin);
        if (!spot) return null;
        let ok = placeBuilding(spot.gx, spot.gy, itemKey, pid, {
            autoUpgradeEnabled: true,
            buildEnabled: true,
            silent: true,
            ignorePlacementRules: true,
        });
        if (!ok) return null;
        let placed = getPlacedBuildingEntityAt(spot.gx, spot.gy, itemKey, pid);
        if (!placed) return null;
        completeStarterBuilding(placed, itemKey, pid, level);
        return placed;
    };

    // Free tiles by distance from `origin` (BFS). The search passes through
    // buildings (a base can wall its own middle in), not terrain walls.
    // With `floorItems`, walkable tiles holding a floor item count too.
    // Only tiles clearly nearer this team's spawn than any other team's
    // (1.2x: a neutral band between the armies), so a starting army never
    // begins among its enemies.
    // (The arena's armies, whatever their sizes: so many tiles nearer, match_arena.js arenaGap.)
    // The first `limit` such tiles (typed arrays; it stops there).
    const armyGap = MODE !== null ? arenaGap() : 0;
    let starterSpawnTilesFirst = (origin, limit, floorItems, others) => {
        const W = GRID_W, H = GRID_H, n = W * H, out = [];
        const seen = new Uint8Array(n), q = new Int32Array(n);
        const startGx = Math.max(0, Math.min(W - 1, Math.floor(origin.gx))), startGy = Math.max(0, Math.min(H - 1, Math.floor(origin.gy)));
        let qh = 0, qt = 0;
        q[qt++] = startGy * W + startGx; seen[startGy * W + startGx] = 1;
        while (qh < qt && out.length < limit) {
            const t = q[qh++], gx = t % W, gy = (t - gx) / W;
            if (gx !== startGx || gy !== startGy) {
                let own = (gx - startGx) * (gx - startGx) + (gy - startGy) * (gy - startGy), foreign = false;
                for (let o of others) if ((gx - o.gx) * (gx - o.gx) + (gy - o.gy) * (gy - o.gy) <= (armyGap > 0 ? (Math.sqrt(own) + armyGap) * (Math.sqrt(own) + armyGap) : own * 1.44)) { foreign = true; break; }
                if (foreign) continue;
            }
            const cell = grid[gy] ? grid[gy][gx] : null;
            const isFloorTile = !!cell && cellType[(cell) - 1] === TYPE_FLOOR;
            if (isFloorTile && (!cellItemGet(cell) || floorItems) && !getGoldMineAt(gx, gy)) out.push({ gx, gy });
            if (!isFloorTile && !(cell && getTileEntityRef(gx, gy))) continue;
            if (gx + 1 < W && !seen[t + 1]) { seen[t + 1] = 1; q[qt++] = t + 1; }
            if (gx > 0 && !seen[t - 1]) { seen[t - 1] = 1; q[qt++] = t - 1; }
            if (gy + 1 < H && !seen[t + W]) { seen[t + W] = 1; q[qt++] = t + W; }
            if (gy > 0 && !seen[t - W]) { seen[t - W] = 1; q[qt++] = t - W; }
        }
        if (out.length <= 0) {
            let fallback = findNearestWalkable(startGx, startGy, startGx, startGy);
            out.push({ gx: fallback.x, gy: fallback.y });
        }
        return out;
    };

    // Starting units spread over enough free tiles for at most
    // STARTER_UNITS_PER_TILE each (the area grows with the army), dealt out
    // round robin; units sharing a tile stand at distinct offsets in it, so
    // no two start on the same point. With occupancy the area is the units'
    // own footprints (starterUnitTilesByTeam): three to a tile packed more
    // than it holds, and the units it could not place were never made (the
    // 200k fixture started with 168k).
    const STARTER_UNITS_PER_TILE = 3;
    let starterUnitCountByTeam = {}, starterUnitTilesByTeam = {}, starterRejectedByTeam = {};
    const STARTER_TILE_OFFSETS = [[0, 0], [-9, -9], [9, 9], [9, -9], [-9, 9], [0, -11], [0, 11], [-11, 0], [11, 0]];
    // A unit's exclusive footprint in tiles: occupancy holds a square of
    // occupancyFootprintCells(R) cells, dealt on the tiles' grid (a 32 px
    // square takes a whole 32 px tile, a 16 px one a quarter); a tenth more
    // for the relocation's slack (sim_occupancy.js occupancySpawn).
    let starterUnitFootprintTiles = (unitType) => {
        let st = BASE_UNIT_STATS[unitType] || BASE_UNIT_STATS.norm || {};
        let cell = TILE / SIM_OCCUPANCY_SUBCELLS, cells = occupancyFootprintCells(Number(st.collisionR) || Number(st.r) || 8);
        let d = cells * cell, side = Math.floor(TILE / d);
        return 1.1 * (side >= 1 ? 1 / (side * side) : Math.ceil(d / TILE) ** 2);
    };
    let starterOccupancy = () => typeof SIM_OCCUPANCY_ENABLED !== 'undefined' && SIM_OCCUPANCY_ENABLED;
    let starterUnitWeightByTeam = {};
    let starterUnitWeight = (unitType) => starterOccupancy() ? starterUnitFootprintTiles(unitType) : 1;
    let getNextStarterUnitSpawnTile = (pid, origin, unitType) => {
        let state = teamStarterSpawnState[pid];
        if (!state) {
            let want = starterOccupancy() && starterUnitTilesByTeam[pid] > 0 ? Math.ceil(starterUnitTilesByTeam[pid])
                : Math.ceil(Math.max(1, starterUnitCountByTeam[pid] || 0) / STARTER_UNITS_PER_TILE);
            let others = [];
            for (let other in teamSpawnPos) if (Number(other) !== Number(pid) && teamSpawnPos[other]) others.push(teamSpawnPos[other]);
            // The nearest tiles (BFS order) that hold the army; a small army
            // still takes a tile per unit. One traversal that stops once it
            // has them (the search grown by 8 tiles and redone from the start
            // until it did was ~9 s a team at 1M units); with floor items too
            // when the free tiles are too few.
            let count = Math.max(1, starterUnitCountByTeam[pid] || 0);
            let keep = Math.max(want, Math.min(count, 64));
            let tiles = starterSpawnTilesFirst(origin, keep, false, others);
            if (tiles.length < want) tiles = starterSpawnTilesFirst(origin, keep, true, others);
            if (tiles.length > keep) tiles.length = keep;
            state = { tiles, pos: 0, fill: new Int32Array(tiles.length) };
            teamStarterSpawnState[pid] = state;
        }
        if (!state.tiles || state.tiles.length <= 0) {
            let fallback = findNearestWalkable(origin.gx, origin.gy, origin.gx, origin.gy);
            return { gx: fallback.x, gy: fallback.y, ox: 0, oy: 0 };
        }
        // (Each group of units takes its own run of neighbouring tiles, in
        // the order they are placed, no longer dealt round robin over all of
        // them, which mixed every kind through the whole army. A unit moves
        // the position on by its share of the tiles: its weight over the
        // army's, so the army ends where the tiles do; a small army still
        // has a tile for each.)
        let n = state.tiles.length;
        let total = starterUnitWeightByTeam[pid] || 0;
        let step = total > 0 ? n * starterUnitWeight(unitType) / total : 1;
        let index = Math.floor(state.pos) % n;
        let slot = state.fill[index]++;
        state.pos = (state.pos + step) % n;
        let tile = state.tiles[index];
        let off = STARTER_TILE_OFFSETS[slot % STARTER_TILE_OFFSETS.length];
        return { gx: tile.gx, gy: tile.gy, ox: off[0], oy: off[1] };
    };

    // (A start snapshot replaces every entity at once: the simulation
    // worker's start makes none; startGameSkipStarters.)
    let spawnStartingUnit = (pid, origin, unitType, level) => {
        // (Occupancy found no room within its search of the dealt tile: the
        // next tiles; once many found none, the area is full (more units than
        // the map holds) and each further try would be a failed search.)
        let rejected = starterRejectedByTeam[pid] || 0;
        let u = null, tries = rejected < Math.max(256, (starterUnitCountByTeam[pid] || 0) >> 6) ? 8 : 1;
        for (let k = 0; k < tries; k++) {
            let spawnTile = getNextStarterUnitSpawnTile(pid, origin, unitType);
            u = simSpawnUnit(unitType, pid, spawnTile.gx * TILE + 16 + spawnTile.ox, spawnTile.gy * TILE + 16 + spawnTile.oy, Math.max(1, clampThingLevel(level || 1)), applyWorkerDefaults);
            if (!u.dead) break;
            starterRejectedByTeam[pid] = ++rejected;
        }
        if (u.dead) return null;
        u.energy = u.preComputed.maxEnergy;
        unitAdded(u);
        players[pid].popCount++;
        return u;
    };

    for (let pid of teams) {
        let researchByThing = modeStartResearch();
        for (let thingId in researchByThing) {
            let parsed = parseStartingThingId(thingId);
            if (!parsed) continue;
            let levelMap = researchByThing[thingId];
            if (!levelMap || typeof levelMap !== 'object') continue;
            for (let statKey in levelMap) {
                if (!getResearchStatEntry(parsed.kind, parsed.key, statKey)) continue;
                let lvl = Math.max(0, Math.min(MAX_RESEARCH_LEVEL, Math.floor(Number(levelMap[statKey]) || 0)));
                if (lvl <= 0) continue;
                let id = makeResearchLevelId(parsed.kind, parsed.key, statKey);
                players[pid].researchLevels[id] = lvl;
                players[pid].researchMultipliers[id] = detPow(getResearchBonusExpForStat(parsed.kind, statKey, parsed.key), lvl);
            }
        }
    }

    rebuildPrecomputedStatsMapPlayer();

    for (let i = 0; i < teams.length; i++) {
        let pid = teams[i];
        let pos = spawns[i] || spawns[0];
        teamSpawnPos[pid] = pos;
    }

    // (The population as the memory budget holds it on this map with these
    // teams, the same on every peer: data_static.js memoryBudgetPop.)
    if (typeof memoryBudgetPop === 'function') _popBudgetApply(teams.length);
    // (The structure rows' pool for the whole match: see structTablesReserve.)
    if (typeof structTablesReserve === 'function') structTablesReserve();
    // (The order queue's buffers, from the same settings.)
    orderQueueReserve();
    // (Room for every starting unit at once: see simUnitStateReserve.)
    if (!startGameSkipStarters && typeof simUnitStateReserve === 'function') {
        // (The largest start of a team: the modes give each its own, match_modes.js.)
        let perTeam = 0;
        for (let pid of teams) { let spawnByThing = modeStartCounts(pid), n = 0; for (let thingId in spawnByThing) {
            let parsed = parseStartingThingId(thingId), levelMap = spawnByThing[thingId];
            if (!parsed || parsed.kind === 'building' || !levelMap || typeof levelMap !== 'object') continue;
            for (let levelText in levelMap) n += normalizeStartingSpawnCount(levelMap[levelText]);
        } perTeam = Math.max(perTeam, n); }
        // (And the whole population's slots from the start: no growth later,
        // see simUnitPopulationSlots.)
        simUnitStateReserve(Math.min(perTeam, getConfiguredMaxPop()) * teams.length,
            typeof simUnitPopulationSlots === 'function' ? simUnitPopulationSlots() : 0);
        // Any permitted unit can be a worker later, even if none starts so.
        if (typeof simUnitWkReserve === 'function') {
            simUnitWkReserve(getConfiguredMaxPop() * teams.length);
        }
        if (typeof simUnitStReserve === 'function') simUnitStReserve(getConfiguredMaxPop() * teams.length);
    }
    // (The ticks' work arrays for the whole match, sized by the slots just
    // reserved: simMatchReserve.)
    simMatchReserve();
    for (let pid of (startGameSkipStarters ? [] : teams)) {
        let pos = teamSpawnPos[pid];
        let spawnByThing = modeStartCounts(pid);
        // Buildings first, then units on the tiles left free.
        let unitCount = 0, unitTiles = 0, unitWeight = 0;
        for (let thingId in spawnByThing) {
            let parsed = parseStartingThingId(thingId), levelMap = spawnByThing[thingId];
            if (!parsed || parsed.kind === 'building' || !levelMap || typeof levelMap !== 'object') continue;
            let n = 0;
            for (let levelText in levelMap) n += normalizeStartingSpawnCount(levelMap[levelText]);
            unitCount += n;
            unitWeight += n * starterUnitWeight(parsed.key);
            if (starterOccupancy()) unitTiles += n * starterUnitFootprintTiles(parsed.key);
        }
        starterUnitCountByTeam[pid] = Math.min(unitCount, getConfiguredMaxPop());
        starterUnitWeightByTeam[pid] = unitCount > 0 ? unitWeight * starterUnitCountByTeam[pid] / unitCount : 0;
        starterUnitTilesByTeam[pid] = unitCount > 0 ? unitTiles * starterUnitCountByTeam[pid] / unitCount : 0;
        // (Units: the population cap takes them in the listed order; with
        // occupancy the largest footprints are placed first, the small ones
        // then fill the gaps between them. Listed order, small types came
        // first and left only holes too small for the big ones: 11k of the
        // 200k fixture's tanks and bosses were not made.)
        let unitJobs = [], popLeft = Math.max(0, getConfiguredMaxPop() - players[pid].popCount);
        for (let pass = 0; pass < 2; pass++) for (let thingId in spawnByThing) {
            let parsed = parseStartingThingId(thingId);
            if (!parsed) continue;
            if ((parsed.kind === 'building') !== (pass === 0)) continue;
            let levelMap = spawnByThing[thingId];
            if (!levelMap || typeof levelMap !== 'object') continue;
            if (parsed.kind === 'building' && (BASE_CARD_TYPES[parsed.key] || {}).notBuildable) continue;
            // (Banned: out of this match, a start with it too.)
            if (thingBanned(parsed.kind, parsed.key)) continue;
            for (let levelText in levelMap) {
                let lvl = Math.max(1, Math.min(MAX_THING_LEVEL, Math.floor(Number(levelText) || 1)));
                let count = normalizeStartingSpawnCount(levelMap[levelText]);
                if (parsed.kind === 'unit') {
                    count = Math.min(count, popLeft); popLeft -= count;
                    if (count > 0) unitJobs.push({ key: parsed.key, lvl, count, order: unitJobs.length,
                        size: starterOccupancy() ? starterUnitFootprintTiles(parsed.key) : 0 });
                    continue;
                }
                for (let i = 0; i < count; i++) if (!spawnStartingBuilding(pid, pos, parsed.key, lvl)) break;
            }
        }
        // (Up to 64 units each has a tile of its own: the listed order, as
        // it always was; small scenarios keep their layouts and ids.)
        if (starterUnitCountByTeam[pid] > 64) unitJobs.sort((a, b) => b.size - a.size || a.order - b.order);
        for (let job of unitJobs) {
            let count = Math.min(job.count, Math.max(0, getConfiguredMaxPop() - players[pid].popCount));
            for (let i = 0; i < count; i++) spawnStartingUnit(pid, pos, job.key, job.lvl);
        }
    }

    if (!startGameSkipStarters) { modeBuild(teams, teamSpawnPos); if (AI_TEAMS.length) simAiOn().build(teamSpawnPos); }
    recomputePlayerPopCaps();

    // Center camera on own base
    let localSpawn = teamSpawnPos[localPlayerId] || spawns[0];
    camera.x = localSpawn.gx * TILE - viewW / 2;
    camera.y = localSpawn.gy * TILE - viewH / 2;
    clampCamera();

    recalculateAdjacency();
    dirtyGrid = true; markAreasDirtyAll();
    if (!startGameSkipStarters) simMatchPrepare();
    if (typeof simHeapSetupDone === 'function') simHeapSetupDone();
    gameStarted = true;
    // (The match's manual stacking setting: the build level slider shown or not.)
    updatePurchaseMultiplierBars();
    matchViewStart();
    const snapshotButton = document.getElementById('btn-export-snapshot');
    if (snapshotButton) snapshotButton.style.display = isMultiplayer ? 'none' : '';
    requestBuildMenuRefresh();
    updateControlGroupBar();
    startBackgroundMusic();

    if (isMultiplayer) {
        lockstepLocalPacketByTick = {};
        lockstepHostPacketsByTick = {};
        lockstepBundleByTick = {};
        lockstepPendingBundleByTick = {};
        lockstepPendingCommitByTick = {};
        lockstepCommittedByTick = {};
        lockstepLastPacketSentAtByTick = {};
        lockstepLastBundleSentAtByTick = {};
        lockstepLastResendRequestAtByTick = {};
        lockstepHighestSentLocalTick = -1;
        lockstepHostWaitRequestByPeer = {};
        lockstepHostLateByTick = {};
        lockstepHostCarryByPeer = {};
        lockstepHostLastOnTimeAt = {};
        lockstepHostLastPacketAt = {};
        lockstepHostLastPacketTick = {};
        lockstepGuestWaitRequest = null;
        lockstepFatalStopActive = false;
        lockstepFatalStopReason = '';
        lockstepFatalStopDetails = null;
        LOCKSTEP_DEBUG_HASH_DETAILS = !!lockstepStrictDebugMode;
        lockstepLastHardResyncRequestAt = 0;
        lockstepHardResyncInFlightUntil = 0;
        lockstepPostSnapshotGraceUntilAt = 0;
        lockstepSnapshotLastSentAtByPeer = {};
        lockstepExpectedStateHashByTick = {};
        lockstepLocalStateHashByTick = {};
        lockstepExpectedStateDigestByTick = {};
        lockstepLocalStateDigestByTick = {};
        lockstepDesyncDetected = false;
    }

    // (Where the simulation runs: the visibility cover kept from the start,
    // made at its first query (_visCoverReady), so the first tick's command
    // checks read it, not the JavaScript grid.)
    if (typeof _simWasmX !== 'undefined' && _simWasmX !== null && typeof _visCoverSimContext !== 'undefined') _visCoverSimContext = true;
    // Start unified game loop
    _lastTickTime = performance.now();
    _tickAccumulator = 0;
    _tpsTickCount = 0;
    _tpsDisplay = 0;
    _tpsLastTime = _lastTickTime;
    startMainThreadLoops();
    prewarmItemThumbnails();
    // (The info panel's elements: made now, not at the first selection.)
    if (typeof infoPanelMatchStart === 'function') infoPanelMatchStart();
}

// Set while a start that a whole-world snapshot follows runs startGame (the
// simulation worker's): the starting units and buildings are not made (the
// snapshot brings them; at 200k units they were seconds of work thrown away).
let startGameSkipStarters = false;
// (A scene restore: no generated terrain, areas or mines; the scene's replace them.)
let startGameSkipMap = false;

let _lastTickTime = 0;
let _tickAccumulator = 0;
let _simulationFrameHandle = 0;
let _renderFrameHandle = 0;

function stableSerializeForLockstep(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number' || typeof v === 'boolean') return JSON.stringify(v);
    if (typeof v === 'string') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stableSerializeForLockstep).join(',') + ']';
    if (typeof v === 'object') {
        let keys = Object.keys(v).sort();
        return '{' + keys.map(k => JSON.stringify(k) + ':' + stableSerializeForLockstep(v[k])).join(',') + '}';
    }
    return JSON.stringify(String(v));
}

function normalizeLockstepPayload(v) {
    if (v === null || v === undefined) return null;
    let t = typeof v;
    if (t === 'number') return Number.isFinite(v) ? v : null;
    if (t === 'string' || t === 'boolean') return v;
    if (Array.isArray(v)) {
        const out = new Array(v.length);
        for (let i = 0; i < v.length; i++) { const e = v[i]; out[i] = typeof e === 'number' ? (Number.isFinite(e) ? e : null) : normalizeLockstepPayload(e); }
        return out;
    }
    if (t === 'object') {
        let out = {};
        for (let k of Object.keys(v)) {
            let vv = v[k];
            if (vv === undefined || typeof vv === 'function' || typeof vv === 'symbol') continue;
            out[k] = normalizeLockstepPayload(vv);
        }
        return out;
    }
    return null;
}

function hashStringLockstep(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}

// hashStringLockstep(stableSerializeForLockstep(v)) without the string: the
// same characters fed to the same hash as they would be written (an order
// of 20000 unit ids made ~20000 strings and their joins per checksum, the
// most garbage of a click's tick on every peer).
function hashStableLockstep(v) {
    return (_lsHashValue(2166136261 | 0, v) >>> 0).toString(16).padStart(8, '0');
}
function _lsHashStr(h, s) { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; }
const _lsDigits = new Uint8Array(24);
function _lsHashValue(h, v) {
    if (v === null || v === undefined) return _lsHashStr(h, 'null');
    const t = typeof v;
    if (t === 'number') {
        // (Whole numbers below 1e21: JSON writes their digits; -0 as 0.)
        if (Number.isInteger(v) && Math.abs(v) < 1e21) {
            let n = v;
            if (n < 0) { h = Math.imul(h ^ 45, 16777619); n = -n; }
            if (n < 4294967296) {
                let k = 0;
                do { const q = Math.floor(n / 10); _lsDigits[k++] = n - q * 10; n = q; } while (n > 0);
                while (k > 0) h = Math.imul(h ^ (48 + _lsDigits[--k]), 16777619);
                return h;
            }
            return _lsHashStr(h, JSON.stringify(n));
        }
        return _lsHashStr(h, JSON.stringify(v));
    }
    if (t === 'boolean') return _lsHashStr(h, v ? 'true' : 'false');
    if (t === 'string') return _lsHashStr(h, JSON.stringify(v));
    if (Array.isArray(v) || ArrayBuffer.isView(v)) {
        if (!Array.isArray(v)) return _lsHashStr(h, stableSerializeForLockstep(v));
        h = Math.imul(h ^ 91, 16777619);
        for (let i = 0; i < v.length; i++) { if (i) h = Math.imul(h ^ 44, 16777619); h = _lsHashValue(h, v[i]); }
        return Math.imul(h ^ 93, 16777619);
    }
    if (t === 'object') {
        const keys = Object.keys(v).sort();
        h = Math.imul(h ^ 123, 16777619);
        for (let i = 0; i < keys.length; i++) {
            if (i) h = Math.imul(h ^ 44, 16777619);
            h = _lsHashStr(h, JSON.stringify(keys[i]));
            h = Math.imul(h ^ 58, 16777619);
            h = _lsHashValue(h, v[keys[i]]);
        }
        return Math.imul(h ^ 125, 16777619);
    }
    return _lsHashStr(h, JSON.stringify(String(v)));
}

function computeTickPacketChecksum(tick, peerId, teamId, actions) {
    return hashStableLockstep({
        tick: Math.floor(tick),
        peerId: String(peerId || ''),
        teamId: Math.floor(Number(teamId) || 0),
        actions: Array.isArray(actions) ? actions : []
    });
}

// The packets of a bundle run in its order: peer ids by UTF-16 code units,
// the same on every peer (localeCompare's order is the locale's: peers of
// different languages sorted, and checked, differently).
function tickPacketOrder(a, b) {
    const x = String(a.peerId), y = String(b.peerId);
    return x < y ? -1 : x > y ? 1 : 0;
}
// (In the bundle's order, the order its commands run in: sorted here, two
// packets swapped kept the checksum and changed what happened.)
function computeTickBundleChecksum(tick, packets, flush = 0, dk = 1) {
    let list = (Array.isArray(packets) ? packets : [])
        .map(p => ({
            tick: Math.floor(Number(p.tick) || 0),
            peerId: String(p.peerId || ''),
            teamId: Math.floor(Number(p.teamId) || 0),
            actions: Array.isArray(p.actions) ? p.actions : [],
            checksum: String(p.checksum || '')
        }));
    let body = { tick: Math.floor(tick), packets: list };
    // A resync tick: every peer drops its history caches before running it.
    if (flush) body.flush = 1;
    // (The step's base ticks, simDk: covered too. One, the common case, is
    // left out: the checksums of bundles from before step sizes stand.)
    if (dk > 1) body.dk = dk | 0;
    return hashStableLockstep(body);
}

let runtimeErrorCount = 0;
let _runtimeErrorLastLogAt = {};

// Logged, but at most once per second per kind so a repeating error does not
// flood the console and slow the game further.
function reportRuntimeError(kind, err) {
    runtimeErrorCount++;
    let now = performance.now();
    if ((now - (_runtimeErrorLastLogAt[kind] || -Infinity)) < 1000) return;
    _runtimeErrorLastLogAt[kind] = now;
    try { console.error('[' + kind + ' error, tick ' + currentTick + ', total ' + runtimeErrorCount + ']', err); } catch { }
}

function logLockstepWarning(reason, details = {}) {
    try {
        console.warn('[LOCKSTEP]', reason, details);
    } catch { }
}

function isPeerExplicitlyRemoved(peerId) {
    let pid = String(peerId || '').trim();
    return !!pid && removedFromMatchPeerIds.has(pid);
}

function markPeerRemovedFromMatch(peerId) {
    let pid = String(peerId || '').trim();
    if (!pid) return;
    removedFromMatchPeerIds.add(pid);
    delete lockstepHostWaitRequestByPeer[pid];
}

function clearPeerRemovedFromMatch(peerId) {
    let pid = String(peerId || '').trim();
    if (!pid) return;
    removedFromMatchPeerIds.delete(pid);
}

function hostRemovePlayerFromMatch(peerId) {
    let pid = String(peerId || '').trim();
    if (!isHost || !pid || pid === myPeerId) return;
    let teamId = getTeamIdForPeer(pid);
    let uid = getPeerProfileUid(pid);
    markPeerRemovedFromMatch(pid);
    delete matchRoleByPeerId[pid];
    if (uid) delete matchRoleByUid[uid];
    delete peerUidByPeerId[pid];
    delete netDisconnectedSinceByPeer[pid];
    delete netWaitingSinceByPeer[pid];
    lobbyPlayers = lobbyPlayers.filter(p => p && p.peerId !== pid);
    matchStartLobbyPlayers = matchStartLobbyPlayers.filter(p => p && p.peerId !== pid);
    peerPresenceById[pid] = false;
    let removedMsg = { type: 'PLAYER_REMOVED_FROM_MATCH', peerId: pid, teamId, m: matchStartSessionId || undefined };
    connections.forEach(c => {
        if (!c) return;
        try { c.send(removedMsg); } catch { }
        if (c.peer === pid) { try { c.close(); } catch { } }
    });
    // A resync still waiting for this peer can finish without it.
    if (lockstepResyncPauseActive && lockstepResyncPendingAckByPeer && Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, pid)) {
        delete lockstepResyncPendingAckByPeer[pid];
        if (_isHostResyncPauseComplete()) _finishHostResyncPause('removed peer');
    }
    // A team with other players still in the match keeps playing.
    // (Teammates loading a join count; a resigned host does not: utils_networking.js hostTeamStillPlayed.)
    let teammatesLeft = hostTeamStillPlayed(teamId, pid);
    if (teamId >= 0 && !resignedTeams.has(teamId) && !teammatesLeft) {
        queueHostAdminAction({ action: 'forceResignTeam', targetTeam: teamId });
    }
    broadcastLobbyState(true);
    renderOnlineLobby();
    updateInfoPanel();
}

function scheduleGuestAutoReconnect(reason = 'Connection lost') {
    if (isHost || !isMultiplayer || !gameStarted || !wsHostId) return;
    if (duplicateUidBlocked) return;
    if (isPeerExplicitlyRemoved(myPeerId)) return;
    // Lost the successor we were moving to: try the next one.
    if (hostMigration) { hostMigrationCandidateFailed(wsHostId); return; }
    if (guestReconnectTimer) return;
    // Host gone for long enough: move the match to another player.
    if (guestShouldMigrate() && guestStartHostMigration(reason)) return;
    if (guestReconnectAttempt >= GUEST_RECONNECT_MAX_ATTEMPTS) {
        netHostUnreachable = true;
        return;
    }
    let st = document.getElementById('lobby-status');
    if (st) {
        st.textContent = `${reason}. Reconnecting...`;
        st.style.color = '#fa4';
    }
    // Short gaps: an attempt made while the route is still down costs little,
    // and the next one should come soon after it recovers.
    let waitMs = Math.min(2000, 300 + guestReconnectAttempt * 400);
    guestReconnectTimer = setTimeout(() => {
        guestReconnectTimer = null;
        guestReconnectAttempt++;
        netCounters.reconnectAttempts++;
        joinGame(wsHostId, { rejoin: true });
    }, waitMs);
}

function getActiveMatchPeerIds() {
    if (gameStarted) {
        let ids = [];
        let sourcePlayers = (Array.isArray(matchStartLobbyPlayers) && matchStartLobbyPlayers.length > 0)
            ? matchStartLobbyPlayers
            : lobbyPlayers;
        if (Array.isArray(sourcePlayers) && sourcePlayers.length > 0) {
            for (let p of sourcePlayers) {
                let pid = String((p && p.peerId) || '');
                if (!pid) continue;
                if (normalizeMatchRole(matchRoleByPeerId[pid], 'playing') !== 'playing') continue;
                if (isPeerExplicitlyRemoved(pid)) continue;
                if (isHost && resyncHostIsJoining(pid)) continue;
                if (!ids.includes(pid)) ids.push(pid);
            }
        } else {
            for (let pid of Object.keys(matchRoleByPeerId || {})) {
                if (normalizeMatchRole(matchRoleByPeerId[pid], '') !== 'playing') continue;
                if (isPeerExplicitlyRemoved(pid)) continue;
                ids.push(pid);
            }
        }
        if (myPeerId && !ids.includes(myPeerId) && !isPeerExplicitlyRemoved(myPeerId)) {
            ids.push(myPeerId);
        }
        if (ids.length > 0) {
            ids.sort();
            return ids;
        }
    }
    let ids = [];
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId) continue;
        if (isPeerExplicitlyRemoved(lp.peerId)) continue;
        ids.push(lp.peerId);
    }
    if (myPeerId && !ids.includes(myPeerId)) ids.push(myPeerId);
    ids.sort();
    return ids;
}

function buildLocalTickPacket(tick) {
    let t = Math.floor(Number(tick));
    if (!Number.isFinite(t) || t < 0 || !myPeerId) return null;
    let actions = (localInputBuffer[t] || []).map(a => normalizeLockstepPayload({ ...a, teamId: ownTeamId() }));
    let packet = {
        tick: t,
        peerId: myPeerId,
        teamId: ownTeamId(),
        actions
    };
    packet = normalizeLockstepPayload(packet) || packet;
    packet.checksum = computeTickPacketChecksum(packet.tick, packet.peerId, packet.teamId, packet.actions);
    lockstepLocalPacketByTick[t] = packet;
    return packet;
}

function validateTickPacket(packet) {
    if (!packet || typeof packet !== 'object') return false;
    let t = Math.floor(Number(packet.tick));
    if (!Number.isFinite(t) || t < 0) return false;
    let peerId = String(packet.peerId || '');
    if (!peerId) return false;
    let teamId = Math.floor(Number(packet.teamId) || 0);
    let actions = Array.isArray(packet.actions) ? packet.actions : [];
    let expected = computeTickPacketChecksum(t, peerId, teamId, actions);
    return String(packet.checksum || '') === expected;
}

// Wire form of a sealed bundle: packets without what the receiver rebuilds
// (their tick and checksum), and without empty action lists. The combined
// checksum still covers everything.
function packTickBundleForWire(b) {
    let p = [];
    for (let pk of b.packets) {
        let row = [pk.peerId, pk.teamId];
        if (Array.isArray(pk.actions) && pk.actions.length > 0) row.push(pk.actions);
        p.push(row);
    }
    let w = { t: b.tick, c: b.combinedChecksum, p };
    if (b.flush) w.f = 1;
    if (b.dk > 1) w.k = b.dk;
    if (matchStartSessionId) w.m = matchStartSessionId;
    return w;
}
// Tick messages carry their match (its session id, w.m / m): a rematch
// counts its ticks from 0 again, and a late bundle of the previous match was
// taken as this one's (divergence). Untagged ones (no session) pass.
function netMatchTagOk(m) {
    return m === undefined || m === null || String(m) === String(matchStartSessionId || '');
}

// A repeated earlier bundle: when no one sent a command in it and the same
// players took part as in `current`, a tick and checksum are enough.
function packRepeatedTickBundleForWire(b, current) {
    let same = b.packets.length === current.packets.length;
    for (let i = 0; same && i < b.packets.length; i++) {
        let a = b.packets[i], c = current.packets[i];
        if (a.peerId !== c.peerId || a.teamId !== c.teamId || (Array.isArray(a.actions) && a.actions.length > 0)) same = false;
    }
    if (!same) return packTickBundleForWire(b);
    let w = { t: b.tick, c: b.combinedChecksum, s: 1 };
    if (b.flush) w.f = 1;
    if (b.dk > 1) w.k = b.dk;
    if (matchStartSessionId) w.m = matchStartSessionId;
    return w;
}

// Bundles rebuilt from the wire have checksums computed here, not received.
const _rebuiltTickBundles = new WeakSet();

function unpackTickBundleFromWire(w, current = null) {
    if (!w || typeof w !== 'object') return null;
    let t = Math.floor(Number(w.t));
    if (!Number.isFinite(t) || t < 0) return null;
    let rows = w.s ? (current ? current.packets.map(p => [p.peerId, p.teamId]) : null) : w.p;
    if (!Array.isArray(rows)) return null;
    let packets = [];
    for (let row of rows) {
        if (!Array.isArray(row)) return null;
        let peerId = String(row[0] || ''), teamId = Math.floor(Number(row[1]) || 0);
        let actions = Array.isArray(row[2]) ? row[2] : [];
        packets.push({ tick: t, peerId, teamId, actions, checksum: computeTickPacketChecksum(t, peerId, teamId, actions) });
    }
    let b = { tick: t, packets, combinedChecksum: String(w.c || '') };
    if (w.f) b.flush = 1;
    if (w.k > 1) b.dk = Math.min(SIM_DK_MAX, w.k | 0);
    _rebuiltTickBundles.add(b);
    return b;
}

function validateTickBundle(bundle) {
    if (!bundle || typeof bundle !== 'object') return false;
    let t = Math.floor(Number(bundle.tick));
    if (!Number.isFinite(t) || t < 0) return false;
    let packets = Array.isArray(bundle.packets) ? bundle.packets : [];
    if (!_rebuiltTickBundles.has(bundle)) {
        for (let p of packets) {
            if (!validateTickPacket(p)) return false;
        }
    }
    let expected = computeTickBundleChecksum(t, packets, bundle.flush ? 1 : 0, bundle.dk | 0);
    return String(bundle.combinedChecksum || '') === expected;
}

function _lockstepWarnRateLimited(key, reason, details = {}, intervalMs = 3000) {
    let now = performance.now();
    let last = Number(lockstepLastWarnAtByKey[key]) || 0;
    if (last && (now - last) < intervalMs) return;
    lockstepLastWarnAtByKey[key] = now;
    logLockstepWarning(reason, details);
}

// Data channels are reliable, so a resend only matters across a reconnect or
// when a message was refused while the channel was reopening.
function getLockstepPacketSafetyResendMs() {
    let link = isHost ? null : netGetHostLinkStats();
    let rtt = (link && Number.isFinite(link.srtt)) ? link.srtt + 4 * link.rttvar : 300;
    return Math.max(700, Math.floor(rtt * 2 + 250));
}

// How long a peer waits for missing lockstep data before asking for it.
function getLockstepResendRequestDelayMs(peerId = null) {
    let link = peerId ? netGetLinkStats(peerId) : (isHost ? null : netGetHostLinkStats());
    let rtt = (link && Number.isFinite(link.srtt)) ? link.srtt + 4 * link.rttvar : 250;
    return Math.max(150, Math.floor(rtt + 2 * TICK_MS));
}

// Guest: send packets for every tick up to the input-delay horizon. A packet,
// once sent, is never changed (see queueAction), so the host may seal it at
// any time.
function sendLocalTickPacketWindow(tick, force = false) {
    if (!isMultiplayer || isHost) return;
    let hostConn = netGetHostConnection();
    if (!hostConn || hostConn.open === false) return;
    let baseTick = Math.floor(Number(tick));
    if (!Number.isFinite(baseTick) || baseTick < 0) return;
    baseTick = Math.max(baseTick, resyncPacketHorizonTick());
    let lead = Math.max(0, Math.floor(Number(LOCKSTEP_PIPELINE_TICKS) || 0));
    let completedTick = netCompletedSimulationTick();
    // Anchor the future input window to the same visible tick as commands.
    // Keep any additional resync horizon, but not the worker's unshown ticks.
    let horizonTick = baseTick - (currentTick - completedTick);
    let horizon = Math.max(baseTick, horizonTick + lead);
    let endTick = Math.max(horizon, lockstepHighestSentLocalTick);
    let now = performance.now();
    let resendMs = getLockstepPacketSafetyResendMs();
    let batch = [];
    for (let t = baseTick; t <= endTick; t++) {
        if (lockstepCommittedByTick[t]) continue;
        let last = Number(lockstepLastPacketSentAtByTick[t]) || 0;
        if (!last && t > horizon && t > lockstepHighestSentLocalTick) continue;
        if (!force && last && (now - last) < resendMs) continue;
        let packet = lockstepLocalPacketByTick[t] || buildLocalTickPacket(t);
        if (!packet) continue;
        if (last) netCounters.packetsResent++;
        batch.push(packet);
        lockstepLastPacketSentAtByTick[t] = now;
        if (t > lockstepHighestSentLocalTick) lockstepHighestSentLocalTick = t;
    }
    if (batch.length === 0) return;
    // The last packets sent, again: one lost message then costs a tick, not
    // a retransmission timeout.
    let first = batch[0].tick;
    for (let t = first - 1, n = 0; n < NET_TICK_REDUNDANCY && t >= baseTick; t--) {
        if (lockstepCommittedByTick[t] || !lockstepLastPacketSentAtByTick[t]) continue;
        let packet = lockstepLocalPacketByTick[t];
        if (!packet) continue;
        batch.unshift(packet);
        n++;
    }
    try {
        hostConn.send({ type: 'TICK_PACKETS', packets: batch, m: matchStartSessionId || undefined });
        netCounters.messagesOut++;
    } catch { }
}

// Guest: the host asked for packets it is waiting on. Ticks beyond the
// current horizon are sent too, which lets the host continue while this
// client catches up (its later commands then land after them).
function resendLocalTickPackets(fromTick, count) {
    if (isHost) return;
    let hostConn = netGetHostConnection();
    if (!hostConn) return;
    let start = Math.max(0, Math.floor(Number(fromTick) || 0));
    let n = Math.max(1, Math.min(64, Math.floor(Number(count) || 1)));
    let now = performance.now();
    let batch = [];
    for (let t = start; t < start + n; t++) {
        if (t < currentTick || lockstepCommittedByTick[t]) continue;
        let packet = lockstepLocalPacketByTick[t] || buildLocalTickPacket(t);
        if (!packet) continue;
        batch.push(packet);
        lockstepLastPacketSentAtByTick[t] = now;
        if (t > lockstepHighestSentLocalTick) lockstepHighestSentLocalTick = t;
    }
    if (batch.length === 0) return;
    netCounters.packetsResent += batch.length;
    try { hostConn.send({ type: 'TICK_PACKETS', packets: batch, m: matchStartSessionId || undefined }); } catch { }
}

function handleIncomingTickPacket(conn, data) {
    if (!isHost) return;
    _hostAcceptTickPacket(conn, data && data.packet ? data.packet : null);
    _hostAdvanceBundles(performance.now());
}

function handleIncomingTickPackets(conn, data) {
    if (!isHost) return;
    if (!data || !netMatchTagOk(data.m)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
    let list = data && Array.isArray(data.packets) ? data.packets : [];
    for (let packet of list) _hostAcceptTickPacket(conn, packet);
    _hostAdvanceBundles(performance.now());
}

function _hostAcceptTickPacket(conn, rawPacket) {
    let packet = rawPacket;
    if (!packet || typeof packet !== 'object') return;
    let connPeerId = String((conn && conn.peer) || '');
    if (!connPeerId || isPeerExplicitlyRemoved(connPeerId)) return;
    lockstepHostLastPacketAt[connPeerId] = performance.now();
    let pt = Math.floor(Number(packet.tick));
    if (Number.isFinite(pt) && !(lockstepHostLastPacketTick[connPeerId] >= pt)) lockstepHostLastPacketTick[connPeerId] = pt;
    packet.tick = Math.floor(Number(packet.tick));
    if (!Number.isFinite(packet.tick) || packet.tick < 0) return;
    // Late packets for sealed ticks are expected after resends; ignore them,
    // unless the tick was sealed without this one (it came too late): then
    // its commands run on the guest's next open tick.
    if (packet.tick < currentTick || lockstepCommittedByTick[packet.tick] || lockstepBundleByTick[packet.tick]) {
        let late = lockstepHostLateByTick[packet.tick];
        if (late && late.has(connPeerId)) _hostCarryLatePacket(connPeerId, packet, late);
        else if (resyncHostIsJoining(connPeerId)) _hostCarryJoiningCommands(connPeerId, packet);
        return;
    }
    packet.teamId = Math.floor(Number(packet.teamId) || 0);
    packet.actions = Array.isArray(packet.actions) ? packet.actions.map(a => normalizeLockstepPayload(a)) : [];
    packet = normalizeLockstepPayload(packet) || packet;

    if (String(packet.peerId || '') !== connPeerId || !validateTickPacket(packet)) {
        // A guest that reconnected under a new peer id rebuilds its packets;
        // anything else is corrupt and is simply requested again.
        _lockstepWarnRateLimited('bad-packet:' + connPeerId, 'Rejected tick packet; requesting resend', {
            tick: packet.tick, packetPeerId: String(packet.peerId || ''), fromPeer: connPeerId
        });
        try { conn.send({ type: 'TICK_RESEND_REQUEST', tick: packet.tick, count: 1, packetPeerId: connPeerId, rebuild: true, m: matchStartSessionId || undefined }); } catch { }
        return;
    }

    _hostSanitizeTickPacket(packet);

    if (!lockstepHostPacketsByTick[packet.tick]) lockstepHostPacketsByTick[packet.tick] = {};
    lockstepHostPacketsByTick[packet.tick][packet.peerId] = packet;
    lockstepHostLastOnTimeAt[packet.peerId] = currentTick;
    let req = lockstepHostWaitRequestByPeer[packet.peerId];
    if (req && req.tick <= packet.tick) delete lockstepHostWaitRequestByPeer[packet.peerId];
}

// This player resigns (the Resign button). Alone: its team resigns (the
// resign action). In multiplayer the player stops playing, and its team
// resigns only once no teammate plays it: the host decides that
// (utils_networking.js hostPeerStopsPlaying), from the guest's resign
// action or its role update, whichever comes first.
function resignLocalPlayer() {
    if (!gameStarted || localDefeated || gameOver) return;
    if (!isMultiplayer) { queueAction({ action: 'resign' }); enterSpectateMode('defeated'); return; }
    if (!isHost) queueAction({ action: 'resign' });
    // (Host: hostPeerStopsPlaying(myPeerId); guest: MATCH_ROLE_UPDATE.)
    enterSpectateMode('defeated');
}

// Host: a guest packet as the host seals it: the guest's own team, no
// host-only actions, no more than a player could send in a tick (a flood
// would stall every peer). A resign action is the player stopping
// (hostPeerStopsPlaying), not sealed: it resigned the whole team, teammates
// still playing, when it came before the role update (audit 2026-10-16, 36).
function _hostSanitizeTickPacket(packet) {
    let setup = computeTeamSetupFromLobby();
    let enforcedTeamId = setup.teamByPeer[packet.peerId] ?? packet.teamId;
    let actions = packet.actions;
    if (actions.some(a => a && a.action === 'resign') && typeof hostPeerStopsPlaying === 'function') hostPeerStopsPlaying(packet.peerId);
    let filtered = actions.filter(a => !(a && (HOST_ADMIN_ACTIONS.has(a.action) || a.action === 'resign'))).slice(0, LOCKSTEP_MAX_ACTIONS_PER_PACKET);
    for (let i = 0; i < filtered.length; i++) {
        let a = filtered[i];
        if (a && Array.isArray(a.unitIds) && a.unitIds.length > ACTION_MAX_UNIT_IDS) filtered[i] = { ...a, unitIds: a.unitIds.slice(0, ACTION_MAX_UNIT_IDS) };
    }
    if (packet.teamId !== enforcedTeamId || filtered.length !== actions.length || filtered.some((a, i) => a !== actions[i]) || actions.some(a => Math.floor(Number(a && a.teamId) || 0) !== enforcedTeamId)) {
        packet.teamId = enforcedTeamId;
        packet.actions = filtered.map(a => normalizeLockstepPayload({ ...(a || {}), teamId: enforcedTeamId }));
        packet.checksum = computeTickPacketChecksum(packet.tick, packet.peerId, packet.teamId, packet.actions);
    }
    return packet;
}

// Host: the packet of a tick that was sealed without it. Its commands join
// the guest's next open tick (once: later copies find the mark gone).
function _hostCarryLatePacket(peerId, rawPacket, late) {
    let packet = rawPacket;
    packet.teamId = Math.floor(Number(packet.teamId) || 0);
    packet.actions = Array.isArray(packet.actions) ? packet.actions.map(a => normalizeLockstepPayload(a)) : [];
    packet = normalizeLockstepPayload(packet) || packet;
    if (String(packet.peerId || '') !== peerId || !validateTickPacket(packet)) return;
    _hostSanitizeTickPacket(packet);
    late.delete(peerId);
    if (packet.actions.length === 0) return;
    let carry = lockstepHostCarryByPeer[peerId] || (lockstepHostCarryByPeer[peerId] = []);
    for (let a of packet.actions) {
        if (lockstepCommandRan(a)) { netCounters.ranCommandsDropped = (netCounters.ranCommandsDropped | 0) + 1; continue; }
        carry.push(a);
        netCounters.lateCommandsCarried = (netCounters.lateCommandsCarried || 0) + 1;
    }
}

// Host: commands of a peer the match is being reloaded on (resyncHostIsJoining:
// left out of the bundles until it says it is live). Sent before it knew,
// they were dropped; carried (each id once: packets are resent), they run
// in its first packets once it is live (_hostWithCarriedCommands).
function _hostCarryJoiningCommands(peerId, rawPacket) {
    let packet = rawPacket;
    if (!packet || typeof packet !== 'object' || !Array.isArray(packet.actions) || packet.actions.length === 0) return;
    if (String(packet.peerId || '') !== peerId) return;
    packet.actions = packet.actions.map(a => normalizeLockstepPayload(a));
    if (!validateTickPacket(packet)) return;
    _hostSanitizeTickPacket(packet);
    let carry = lockstepHostCarryByPeer[peerId] || (lockstepHostCarryByPeer[peerId] = []);
    let seen = carry._ids || (carry._ids = new Set());
    for (let a of packet.actions) {
        let id = a && a.netId;
        if (id && seen.has(id)) continue;
        // (A copy of a packet that was in a sealed tick before the reload: a
        // resend or a delay. Its commands ran.)
        if (lockstepCommandRan(a)) { netCounters.ranCommandsDropped = (netCounters.ranCommandsDropped | 0) + 1; continue; }
        if (id) seen.add(id);
        carry.push(a);
        netCounters.lateCommandsCarried = (netCounters.lateCommandsCarried || 0) + 1;
    }
}

// Every peer: the ids of the commands in the ticks sealed (host) or run, for
// LOCKSTEP_RAN_KEEP_TICKS (on every peer: a successor host has them too).
// A command is run once: a copy of a sealed tick's packet that reaches the
// host late (a resend, a delay) while its sender rejoins is not carried on
// to run again (audit 2026-10-15, 16). (Ids are unique over a guest's
// reloads: worker.js queueAction, _localActionEpoch.)
const LOCKSTEP_RAN_KEEP_TICKS = 2400;
let _lockstepRan = { match: '', ids: new Map(), byTick: new Map(), unconfirmed: [] };
function _lockstepRanOfMatch() {
    let R = _lockstepRan, m = String(matchStartSessionId || '');
    if (R.match !== m) R = _lockstepRan = { match: m, ids: new Map(), byTick: new Map(), unconfirmed: [] };
    return R;
}
// Guest: its commands whose tick ran without them (the host sealed it
// without its packet: late, lost, or while its match reloads), kept until
// they run (the host carries on the ones it gets) for a reload to send
// again (utils_networking.js _takeUnsentLocalActions; the host leaves out
// copies of what it had: _hostCommandsOnce). A command sent while a reload
// decoded, never delivered, was lost (audit 2026-10-16, 27).
const LOCKSTEP_UNCONFIRMED_MAX = 512;
function lockstepNoteUnconfirmed(list, tick) {
    if (!Array.isArray(list) || list.length === 0) return;
    let R = _lockstepRanOfMatch();
    for (let a of list) if (a && a.netId && !lockstepCommandRan(a)) R.unconfirmed.push({ a, tick });
    if (R.unconfirmed.length > LOCKSTEP_UNCONFIRMED_MAX) R.unconfirmed.splice(0, R.unconfirmed.length - LOCKSTEP_UNCONFIRMED_MAX);
}
function lockstepTakeUnconfirmed() {
    let R = _lockstepRanOfMatch(), out = [];
    for (let e of R.unconfirmed) if (!lockstepCommandRan(e.a) && e.tick > currentTick - LOCKSTEP_RAN_KEEP_TICKS) out.push(e.a);
    R.unconfirmed = [];
    return out;
}
function lockstepNoteRanCommands(packets, tick) {
    if (!Array.isArray(packets)) return;
    let R = _lockstepRanOfMatch(), list = R.byTick.get(tick);
    for (let p of packets) {
        if (!p || !Array.isArray(p.actions)) continue;
        for (let a of p.actions) {
            let id = a && a.netId;
            if (typeof id !== 'string' || !id || R.ids.has(id)) continue;
            R.ids.set(id, tick);
            (list || (R.byTick.set(tick, list = []), list)).push(id);
        }
    }
    // (The window: the oldest ticks' ids leave.)
    if (R.byTick.size > LOCKSTEP_RAN_KEEP_TICKS) {
        for (let [t, ids] of R.byTick) {
            if (t > tick - LOCKSTEP_RAN_KEEP_TICKS) break;
            for (let id of ids) if (R.ids.get(id) === t) R.ids.delete(id);
            R.byTick.delete(t);
        }
    }
}
function lockstepCommandRan(a) {
    let id = a && a.netId;
    return typeof id === 'string' && !!id && _lockstepRanOfMatch().ids.has(id);
}

// Host: an empty packet for a guest whose own did not come in time.
function _hostLatePlaceholderPacket(tick, peerId) {
    let setup = computeTeamSetupFromLobby();
    let teamId = Math.floor(Number(setup.teamByPeer[peerId]) || 0);
    let packet = { tick, peerId, teamId, actions: [] };
    packet.checksum = computeTickPacketChecksum(tick, peerId, teamId, packet.actions);
    return packet;
}

// Host: a guest's packet for this tick with its carried commands in front
// (as many as fit in one packet; the rest wait for the next tick).
function _hostWithCarriedCommands(tick, peerId, packet) {
    let carry = lockstepHostCarryByPeer[peerId];
    if (!carry || carry.length === 0) return packet;
    let room = LOCKSTEP_MAX_ACTIONS_PER_PACKET - packet.actions.length;
    if (room <= 0) return packet;
    let moved = carry.splice(0, room).filter(a => !lockstepCommandRan(a));
    if (carry.length === 0) delete lockstepHostCarryByPeer[peerId];
    if (moved.length === 0) return packet;
    let merged = { tick, peerId, teamId: packet.teamId, actions: moved.concat(packet.actions) };
    merged.checksum = computeTickPacketChecksum(tick, peerId, merged.teamId, merged.actions);
    return merged;
}

// Host: its own packet as it goes in while it does not play: its
// administrative commands alone (null: none).
function _hostAdminPacket(packet) {
    let actions = Array.isArray(packet && packet.actions) ? packet.actions : [];
    let admin = actions.filter(a => a && HOST_ADMIN_ACTIONS.has(a.action));
    if (admin.length === 0) return null;
    if (admin.length === actions.length) return packet;
    let p = { tick: packet.tick, peerId: packet.peerId, teamId: packet.teamId, actions: admin };
    p.checksum = computeTickPacketChecksum(p.tick, p.peerId, p.teamId, p.actions);
    return p;
}

// Host, sealing: a packet without the commands that ran already (an id in
// lockstepCommandRan), that are in this bundle already (`seen`), or that
// still wait in the sender's carry (they run from there). A peer's commands
// are kept over a reload of its match until known to have run, with their
// ids (utils_networking.js _takeUnsentLocalActions): one sent but never
// delivered was lost, and the copies of delivered ones are left out here
// (audit 2026-10-16, 27).
function _hostCommandsOnce(pid, packet, seen) {
    let actions = packet && Array.isArray(packet.actions) ? packet.actions : null;
    if (!actions || actions.length === 0) return packet;
    let carry = lockstepHostCarryByPeer[pid], waiting = null;
    if (carry && carry.length) { waiting = new Set(); for (let a of carry) if (a && a.netId) waiting.add(a.netId); }
    let kept = null;
    for (let i = 0; i < actions.length; i++) {
        let a = actions[i], id = a && a.netId;
        let dup = typeof id === 'string' && !!id && (seen.has(id) || lockstepCommandRan(a) || (waiting && waiting.has(id)));
        if (typeof id === 'string' && id) seen.add(id);
        if (dup) { if (!kept) kept = actions.slice(0, i); netCounters.ranCommandsDropped = (netCounters.ranCommandsDropped | 0) + 1; }
        else if (kept) kept.push(a);
    }
    if (!kept) return packet;
    let p = { tick: packet.tick, peerId: packet.peerId, teamId: packet.teamId, actions: kept };
    p.checksum = computeTickPacketChecksum(p.tick, p.peerId, p.teamId, p.actions);
    return p;
}

// Host: whether a guest delivered a packet in time since the given tick.
function lockstepHostOnTimeSince(peerId, tick) {
    let at = lockstepHostLastOnTimeAt[peerId];
    return Number.isFinite(at) && at >= tick;
}

// Host: a guest silent this long is having an outage, not a late packet.
const HOST_LATE_SEAL_MAX_SILENCE_MS = 1000;

// Host: how long a due tick waits for a late guest packet before it is
// sealed without it. A lag spike or a silent guest then delays only that
// guest's commands instead of freezing every peer.
function hostLateSealGraceMs() {
    return Math.max(TICK_MS, 40);
}
// Host, ticks dispatched ahead to the simulation worker: a tick still
// missing a packet is sealed without it once the worker has this many ticks
// left to run (of its lead of SIM_CLIENT_LEAD_TICKS): early enough that
// neither this peer's worker nor the others', which get the bundle a
// transit later, run a tick late for it.
const HOST_LATE_SEAL_LEAD_TICKS = 2;

function maybeBuildHostBundle(tick, participants = null, sealLate = false) {
    if (!isHost) return null;
    if (lockstepResyncPauseActive || matchStartWaitingForReady) return null;
    let t = Math.floor(Number(tick));
    if (!Number.isFinite(t) || t < 0) return null;
    if (!matchInitializationCanRunTick(t)) return null;
    if (lockstepBundleByTick[t]) return lockstepBundleByTick[t];
    if (!lockstepHostPacketsByTick[t]) lockstepHostPacketsByTick[t] = {};
    if (myPeerId && !lockstepHostPacketsByTick[t][myPeerId]) {
        let own = lockstepLocalPacketByTick[t] || buildLocalTickPacket(t);
        if (own) lockstepHostPacketsByTick[t][myPeerId] = own;
    }

    let ids = participants || getActiveMatchPeerIds();
    let pmap = lockstepHostPacketsByTick[t];
    // (A peer the match is being reloaded on is not in the bundles: its
    // commands here are carried to its first ticks once it is live.)
    for (let pid in pmap) if (pid !== myPeerId && !ids.includes(pid) && resyncHostIsJoining(pid)) { _hostCarryJoiningCommands(pid, pmap[pid]); delete pmap[pid]; }
    let missing = null;
    for (let pid of ids) {
        if (pmap[pid]) continue;
        if (!sealLate) return null;
        (missing || (missing = [])).push(pid);
    }
    // (The host's simulation worker seals ticks itself while this page is
    // stalled: then this one is its, and its note brings the bundle,
    // lockstepAdoptAutoSeal.)
    if (typeof simClientSealClaim === 'function' && !simClientSealClaim(t)) return null;
    if (missing) {
        let late = lockstepHostLateByTick[t] || (lockstepHostLateByTick[t] = new Set());
        for (let pid of missing) { pmap[pid] = _hostLatePlaceholderPacket(t, pid); late.add(pid); }
        netCounters.lateSeals = (netCounters.lateSeals || 0) + 1;
    }
    for (let pid in lockstepHostCarryByPeer) if (pmap[pid]) pmap[pid] = _hostWithCarriedCommands(t, pid, pmap[pid]);
    // (A host that does not play (it resigned, it spectates) still runs the
    // match: its administrative commands go in, in a packet of its own with
    // those alone.)
    let sealIds = ids;
    if (myPeerId && !ids.includes(myPeerId) && pmap[myPeerId]) {
        let own = _hostAdminPacket(pmap[myPeerId]);
        if (own) { pmap[myPeerId] = own; sealIds = [...ids, myPeerId]; }
    }
    // (Each command once: a copy of one that ran, or is in this bundle or
    // waits in its sender's carry, is left out.)
    let seen = new Set();
    let packets = sealIds.map(pid => pmap[pid] = _hostCommandsOnce(pid, pmap[pid], seen)).sort(tickPacketOrder);
    let flush = resyncHostFlushTicks.has(t) ? 1 : 0;
    // (The step's base ticks: from the match's pace as it is now.)
    let dk = netStepTicks();
    let combinedChecksum = computeTickBundleChecksum(t, packets, flush, dk);
    let bundle = { tick: t, packets, combinedChecksum };
    if (flush) bundle.flush = 1;
    if (dk > 1) bundle.dk = dk;
    // Building a bundle seals and commits the tick in one step.
    lockstepBundleByTick[t] = bundle;
    lockstepCommittedByTick[t] = true;
    lockstepNoteRanCommands(packets, t);
    // (The simulation worker holds it from now on, and sends it to the
    // guests' workers: its ticks run whatever the pages are doing.)
    if (typeof simClientNoteSealed === 'function') {
        let msg = netHostCtlStamp({ type: 'TICK_BUNDLE', w: packTickBundleForWire(bundle), c: 1 });
        if (missing) msg.l = missing;
        simClientNoteSealed(t, { msg });
    }
    return bundle;
}

// A bundle without anyone's commands, for a tick sealed without waiting for
// them: a stalled host page's simulation worker seals these (sim_worker.js),
// and the page builds the same from its note. participants: [peer, team].
function buildEmptyTickBundle(tick, participants, dk = 1) {
    let packets = participants.map(([peerId, teamId]) => {
        let p = { tick, peerId, teamId, actions: [] };
        p.checksum = computeTickPacketChecksum(tick, peerId, teamId, p.actions);
        return p;
    }).sort(tickPacketOrder);
    const b = { tick, packets, combinedChecksum: computeTickBundleChecksum(tick, packets, 0, dk) };
    if (dk > 1) b.dk = dk;
    return b;
}

// How far the simulation worker may go by itself while this page is stalled
// (sim_client.js simClientAutoArm): the first tick it must leave to the page
// (one with work before it: a resync patch, a join, a flush), none while the
// match is not simply running.
function lockstepAutoLimit() {
    if (matchInitializationActive()) return 0;
    if (!gameStarted || gameOver) return 0;
    if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) return 0;
    if (!isMultiplayer) return _lockstepOwnOrderTick();
    if (lockstepFatalStopActive || lockstepResyncPauseActive || matchStartWaitingForReady) return 0;
    let limit = 0x7fffffff;
    if (isHost) {
        limit = _lockstepOwnOrderTick();
        for (let [, p] of resyncHostPending) if (p.T < limit) limit = p.T;
        for (let t of resyncHostFlushTicks) if (t >= currentTick && t < limit) limit = t;
    } else {
        if (lockstepDesyncDetected || hostMigration) return 0;
        if (resyncGuest && resyncGuest.T >= 0 && resyncGuest.T < limit) limit = resyncGuest.T;
    }
    return Math.max(0, limit);
}
// The first tick this player has an order for: the page's to run (alone) or to seal (a host). (A page drawing slower
// than about 14 frames a second is always "stalled": the worker took every tick before the page came to it, and an
// order went on to the next one each time, for as long as the frames were slow.)
function _lockstepOwnOrderTick() {
    let first = 0x7fffffff;
    for (const k in localInputBuffer) { const t = +k; if (t >= currentTick && t < first && localInputBuffer[k].length > 0) first = t; }
    return first;
}
// What the worker needs for it: the pace, and a host's bundle of nobody's
// commands (who plays, on which team; whose links must have a worker's
// channel for it: everyone following the match).
function lockstepAutoInfo() {
    let tickMs = netSimulationTickMs();
    let dk = netStepTicks();
    if (!isMultiplayer) return { role: 'solo', tickMs, dk };
    if (!isHost) return { role: 'guest', tickMs, host: String(wsHostId || '') };
    let ids = getActiveMatchPeerIds(), setup = computeTeamSetupFromLobby();
    return {
        role: 'host', tickMs, d: netMatchInputDelay, pace: tickMs, q: netHostCtlVersion(netMatchInputDelay, tickMs), dk,
        participants: ids.map(pid => [pid, pid === myPeerId ? ownTeamId() : Math.floor(Number(setup.teamByPeer[pid]) || 0)]),
        peers: connections.filter(c => c && c.peer).map(c => String(c.peer)).sort()
    };
}
// Host: the worker sealed `tick` without anyone's commands (this page was
// stalled; the guests have its bundle from the worker). The page's lockstep
// takes the bundle as a tick sealed without every packet: commands that
// were here for it, or come for it later, run on a later tick.
const _lockstepAutoSealedTicks = new Set();
function lockstepAdoptAutoSeal(tick, msg) {
    if (!isHost || !isMultiplayer || lockstepBundleByTick[tick]) return;
    let bundle = unpackTickBundleFromWire(msg && msg.w);
    if (!bundle || bundle.tick !== tick) return;
    let pmap = lockstepHostPacketsByTick[tick] || {};
    let late = new Set();
    for (let p of bundle.packets) {
        let pid = String(p.peerId);
        // (Its own: what was queued for this tick.)
        let have = pid === myPeerId ? (lockstepLocalPacketByTick[tick] || ((localInputBuffer[tick] || []).length > 0 ? buildLocalTickPacket(tick) : null)) : pmap[pid];
        if (!have) { if (pid !== myPeerId) late.add(pid); continue; }
        if (!Array.isArray(have.actions) || have.actions.length === 0) continue;
        let carry = lockstepHostCarryByPeer[pid] || (lockstepHostCarryByPeer[pid] = []);
        for (let a of have.actions) carry.push(a);
        netCounters.lateCommandsCarried = (netCounters.lateCommandsCarried || 0) + have.actions.length;
    }
    // (A host that does not play has no packet in it: its administrative
    // commands queued for this tick go on to the next it seals.)
    if (myPeerId && !bundle.packets.some(p => String(p.peerId) === myPeerId)) {
        let own = _hostAdminPacket({ tick, peerId: myPeerId, teamId: ownTeamId(), actions: localInputBuffer[tick] || [] });
        if (own) {
            let carry = lockstepHostCarryByPeer[myPeerId] || (lockstepHostCarryByPeer[myPeerId] = []);
            for (let a of own.actions) carry.push(a);
        }
    }
    delete localInputBuffer[tick];
    delete lockstepLocalPacketByTick[tick];
    lockstepHostPacketsByTick[tick] = {};
    for (let p of bundle.packets) lockstepHostPacketsByTick[tick][p.peerId] = p;
    if (late.size > 0) lockstepHostLateByTick[tick] = late;
    lockstepBundleByTick[tick] = bundle;
    lockstepCommittedByTick[tick] = true;
    lockstepNoteRanCommands(bundle.packets, tick);
    _lockstepAutoSealedTicks.add(tick);
    for (let t of _lockstepAutoSealedTicks) if (t < tick - 600) _lockstepAutoSealedTicks.delete(t);
    netCounters.autoSeals = (netCounters.autoSeals || 0) + 1;
    // (Over the page's links too: a peer whose worker has no channel, or
    // missed it.)
    sendHostBundle(tick);
}
// The worker ran `tick` by itself (this page was stalled): the page's
// lockstep moves on as if it had dispatched it. Commands of this player
// that were queued for it and did not make it run on a later tick.
let _lockstepAdoptingTick = null;
function lockstepAdoptAutoTick(tick, dueAbs) {
    if (tick !== currentTick) { logLockstepWarning('The simulation worker ran a tick out of the page\'s order', { tick, currentTick }); return; }
    if (!isMultiplayer) {
        let acts = localInputBuffer[tick];
        if (acts && acts.length) { localInputBuffer[tick + 1] = acts.concat(localInputBuffer[tick + 1] || []); delete localInputBuffer[tick]; }
    } else if (isHost) {
        if (!lockstepBundleByTick[tick]) logLockstepWarning('The simulation worker ran a tick the page has no bundle of', { tick });
    } else {
        // (The host tells from its own marks whether it sealed the tick
        // without them: a copy of a packet it had in time is ignored.)
        let bundle = lockstepBundleByTick[tick] || lockstepPendingBundleByTick[tick] || null;
        let hostConn = netGetHostConnection();
        if (bundle) _guestResendIfSealedWithout(tick, bundle, hostConn);
        else if (hostConn) {
            let own = lockstepLocalPacketByTick[tick] || ((localInputBuffer[tick] || []).length > 0 ? buildLocalTickPacket(tick) : null);
            if (own && Array.isArray(own.actions) && own.actions.length > 0) { try { hostConn.send({ type: 'TICK_PACKETS', packets: [own], m: matchStartSessionId || undefined }); netCounters.messagesOut++; } catch { } }
        }
    }
    netCounters.autoTicks = (netCounters.autoTicks || 0) + 1;
    _lockstepAdoptingTick = { due: dueAbs };
    try { runOneTick(); } finally { _lockstepAdoptingTick = null; }
    // (Requests that waited for the page to hear of the worker's ticks: sim_client.js simClientFlushDeferred.)
    if (typeof simClientFlushDeferred === 'function') simClientFlushDeferred();
    // (Its slot of the tick clock is taken; the page may dispatch ahead
    // again at once.)
    let tickMs = netSimulationTickMs();
    if (typeof _tickAccumulator === 'number') _tickAccumulator = Math.max(_tickAccumulator - tickMs, -tickMs);
    if (typeof _hiddenTickAccumulator === 'number') _hiddenTickAccumulator = Math.max(_hiddenTickAccumulator - tickMs, -tickMs);
    waitingForRemoteSince = 0;
}

// Host: the match's input delay and pace as its messages carry them, with
// their version (q): one more each time either changes. Guests take them
// from a message no older than the newest version seen (_guestCtlFresh):
// the channel is unordered and resends, the bundles' copies and the
// worker's own seals (its values as armed) come late, and applied as they
// came an old one put back a stale delay or pace (audit 2026-10-30, E).
const _netHostCtl = { d: NaN, pace: NaN, v: 0 };
function netHostCtlVersion(d, pace) {
    if (d !== _netHostCtl.d || pace !== _netHostCtl.pace) { _netHostCtl.d = d; _netHostCtl.pace = pace; _netHostCtl.v++; }
    return _netHostCtl.v;
}
function netHostCtlStamp(msg) {
    const d = netMatchInputDelay, pace = netSimulationTickMs();
    msg.d = d; msg.pace = pace; msg.q = netHostCtlVersion(d, pace);
    return msg;
}
// Guest: whether a host message's delay and pace are current (q no older
// than the newest seen from this host in this match; a new host or match
// counts anew; a message without q, from an older host, is taken).
let _guestCtl = { host: '', match: '', q: 0 };
function _guestCtlFresh(q) {
    const host = String(wsHostId || ''), match = String(matchStartSessionId || '');
    if (_guestCtl.host !== host || _guestCtl.match !== match) _guestCtl = { host, match, q: 0 };
    if (!Number.isFinite(q)) return true;
    if (q < _guestCtl.q) { netCounters.staleCtlDropped = (netCounters.staleCtlDropped | 0) + 1; return false; }
    _guestCtl.q = q;
    return true;
}

function sendHostBundle(tick, force = false) {
    if (!isHost) return;
    let t = Math.floor(Number(tick));
    let bundle = lockstepBundleByTick[t];
    if (!bundle) return;
    if (!force && lockstepLastBundleSentAtByTick[t]) return;
    lockstepLastBundleSentAtByTick[t] = performance.now();
    let msg = netHostCtlStamp({ type: 'TICK_BUNDLE', w: packTickBundleForWire(bundle), c: 1 });
    // Whose packet this tick was sealed without (they lengthen their lead).
    let late = lockstepHostLateByTick[t];
    if (late && late.size > 0) msg.l = Array.from(late);
    // (One the host's worker sealed while this page was stalled: nobody's
    // packet was late for it.)
    if (_lockstepAutoSealedTicks.has(t)) msg.auto = 1;
    let prev = [];
    for (let k = NET_TICK_REDUNDANCY; k >= 1; k--) {
        let b = lockstepBundleByTick[t - k] || lockstepHistoryByTick[t - k];
        if (b) prev.push(packRepeatedTickBundleForWire(b, bundle));
    }
    if (prev.length > 0) msg.prev = prev;
    let hashes = resyncTakeHostHashes();
    if (hashes) msg.h = hashes;
    for (let c of connections) {
        if (!c) continue;
        try { c.send(msg); } catch { }
    }
    netCounters.messagesOut += connections.length;
}

// Host: seal and send every tick in the prebuild window whose packets are in.
function _hostAdvanceBundles(now) {
    if (!isHost || !isMultiplayer || !gameStarted || gameOver) return;
    if (lockstepResyncPauseActive || matchStartWaitingForReady) return;
    let participants = getActiveMatchPeerIds();
    let end = currentTick + Math.max(0, Math.floor(Number(LOCKSTEP_HOST_PREBUILD_TICKS) || 0));
    // The current tick is due and still missing a guest's packet: after a
    // short grace it goes without it; at once while that guest is still
    // behind (the tick before went without it too, and nothing came since).
    // A guest that has sent nothing for a while, or only packets for ticks
    // long past (stuck, or far behind), is gone for now (an outage, a
    // reload): then every peer waits for it, as its units cannot be
    // commanded meanwhile.
    let sealLate = false;
    // With ticks dispatched ahead to the simulation worker, the tick is
    // needed before it is due: once the worker has one tick or none left to
    // run, waiting any longer for a packet costs every peer a late tick. The
    // lead up to there is the packet's grace (no tick waits for it).
    let ahead = typeof simClientDispatchAhead === 'function' && simClientDispatchAhead() && simClientWorldReady() && simClientTickFree(currentTick);
    let needed = ahead && simClientWorkerAhead() <= Math.min(HOST_LATE_SEAL_LEAD_TICKS, simClientLeadTicks() - 1);
    if (!lockstepBundleByTick[currentTick] && (waitingForRemoteSince > 0 || ahead)) {
        let pmap = lockstepHostPacketsByTick[currentTick] || {};
        let missing = participants.filter(pid => pid !== myPeerId && !pmap[pid]);
        let behindLimit = Math.ceil(HOST_LATE_SEAL_MAX_SILENCE_MS / netSimulationTickMs());
        let alive = pid => (now - (lockstepHostLastPacketAt[pid] || 0)) < HOST_LATE_SEAL_MAX_SILENCE_MS
            && (currentTick - (Number.isFinite(lockstepHostLastPacketTick[pid]) ? lockstepHostLastPacketTick[pid] : -Infinity)) <= behindLimit;
        if (missing.length > 0 && missing.every(alive)) {
            sealLate = needed || (waitingForRemoteSince > 0 && (now - waitingForRemoteSince) >= hostLateSealGraceMs());
            if (!sealLate) {
                // (Still behind: the bundles go out as early as ever, so the
                // other peers keep their whole lead while this one is away.)
                let prev = lockstepHostLateByTick[currentTick - 1];
                sealLate = !!prev && missing.every(pid => prev.has(pid) && !lockstepHostOnTimeSince(pid, currentTick - 1));
            }
        }
    }
    for (let pt = currentTick; pt <= end; pt++) {
        if (!maybeBuildHostBundle(pt, participants, sealLate && pt === currentTick)) break;
        sendHostBundle(pt);
    }
    // Late marks only matter while a copy of the packet may still come.
    if (sealLate || (currentTick & 63) === 0) {
        for (let k in lockstepHostLateByTick) if (+k < currentTick - 600) delete lockstepHostLateByTick[k];
    }
}

// Host: ask guests for packets it has been waiting on for a while. Requests
// back off so a slow link is not flooded.
function _hostRequestMissingPackets(t, now) {
    let pmap = lockstepHostPacketsByTick[t] || {};
    for (let pid of getActiveMatchPeerIds()) {
        if (pid === myPeerId || pmap[pid]) continue;
        let conn = connections.find(c => c && c.peer === pid);
        if (!conn) continue;
        let req = lockstepHostWaitRequestByPeer[pid];
        if (!req || req.tick !== t) {
            lockstepHostWaitRequestByPeer[pid] = { tick: t, at: now, n: 0 };
            continue;
        }
        let delay = getLockstepResendRequestDelayMs(pid) * detPow(2, Math.min(4, req.n));
        if ((now - req.at) < delay) continue;
        req.at = now;
        req.n++;
        netCounters.resendRequestsSent++;
        try { conn.send({ type: 'TICK_RESEND_REQUEST', tick: t, count: 1 + Math.max(0, Math.floor(Number(LOCKSTEP_HOST_PREBUILD_TICKS) || 0)), packetPeerId: pid, m: matchStartSessionId || undefined }); } catch { }
    }
}

function handleIncomingTickBundle(conn, data) {
    if (isHost) return;
    // (Another match's: dropped, its hashes too.)
    if (!data || !netMatchTagOk(data.w ? data.w.m : data.m)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
    if (data && data.h) resyncGuestReceiveHashes(data.h);
    if (_guestCtlFresh(Number(data.q))) {
        if (Number.isFinite(data.d)) netMatchInputDelay = Math.max(0, Math.min(NET_MAX_INPUT_DELAY_TICKS, Math.floor(data.d)));
        if (Number.isFinite(data.pace) && data.pace >= TICK_MS) netMatchTickMs = data.pace;
    }
    if (data && Array.isArray(data.l) && myPeerId && data.l.includes(myPeerId) && !data.auto) netNoteOwnPacketLate();
    let bundle = data && data.bundle ? data.bundle : unpackTickBundleFromWire(data && data.w);
    if (!bundle || typeof bundle !== 'object') return;
    // Guests normally wait for START_GAME_ALL_READY; ticks from the host mean
    // the match is running, so never stay blocked if that message was lost.
    // (The start's overlay and countdown with it: one come late covered the running match: audit row 102.)
    if (matchStartWaitingForReady || _matchStartCountdownHandle) guestReleaseMatchStart();
    // Copies of the previous bundles ride along, so a message that is lost
    // (and retransmitted much later) does not hold this peer up.
    if (Array.isArray(data.prev)) {
        for (let w of data.prev) {
            let t = Math.floor(Number(w && w.t));
            if (!w || !netMatchTagOk(w.m) || !(t >= currentTick) || (lockstepCommittedByTick[t] && lockstepBundleByTick[t]) || lockstepPendingBundleByTick[t]) continue;
            _guestAcceptBundle(unpackTickBundleFromWire(w, bundle), !!data.c);
        }
    }
    _guestAcceptBundle(bundle, !!data.c);
}

function _guestAcceptBundle(bundle, sealed) {
    if (!bundle || typeof bundle !== 'object') return;
    let t = Math.floor(Number(bundle.tick));
    if (!Number.isFinite(t) || t < currentTick) return;
    bundle.tick = t;
    if (lockstepCommittedByTick[t] && lockstepBundleByTick[t]) return;
    if (lockstepPendingBundleByTick[t] && lockstepPendingBundleByTick[t].combinedChecksum === bundle.combinedChecksum) return;
    lockstepPendingBundleByTick[t] = bundle;
    if (sealed) lockstepPendingCommitByTick[t] = String(bundle.combinedChecksum || '');
}

function handleIncomingTickBundleAck(conn, data) {
    // Kept so older clients do not trip over the message; the host no longer
    // needs acknowledgements because bundles travel on a reliable channel.
}

function handleIncomingTickCommit(conn, data) {
    if (isHost) return;
    let t = Math.floor(Number(data && data.tick));
    if (!Number.isFinite(t) || t < currentTick) return;
    lockstepPendingCommitByTick[t] = String(data.combinedChecksum || '');
}

function quantizeLockstepNumber(v) {
    let n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 1000) / 1000;
}

function quantizeLockstepUnitPosition(v) {
    let n = Number(v);
    if (!Number.isFinite(n)) return 0;
    // Unit pathing/interaction logic is tile-based; quarter-pixel precision is enough for desync diagnostics.
    return Math.round(n * 4) / 4;
}

// House pop caps for every player in one grid pass (same per-owner summation
// order as a per-owner scan).
function _computeLockstepPopCaps() {
    let cfgCap = Math.max(1, Math.floor(CONFIG_MAX_POP || 200));
    let housePop = new Array(players.length).fill(0);
    // The houses themselves (kept up to date as tiles change, in the grid
    // scan's row-major order): O(houses), not O(map).
    let houses = typeof _cellItemsOfType === 'function' ? _cellItemsOfType('house') : getCellItemsRowMajor().filter(i => i.type === 'house');
    for (let i = 0; i < houses.length; i++) {
        let item = houses[i];
        let cell = grid[item.gy] && grid[item.gy][item.gx];
        if (!cell || cellItemGet(cell) !== item) continue;
        let owner = Math.floor(Number(cellOwner[(cell) - 1]) || 0);
        if (!(owner >= 0 && owner < housePop.length)) continue;
        if (!(Number(item.energy) > 0) || !!item.underConstruction) continue;
        let lvl = Math.max(1, Math.floor(getThingBaseLevel(item) || 1));
        housePop[owner] += getHousePopCapContribution(owner, lvl);
    }
    return housePop.map(pop => Math.min(cfgCap, pop));
}

// The periodic lockstep state hash. It covers the same fields as
// computeLockstepStateDigest in the same sorted order, but mixes integers
// directly instead of serializing a JSON-like string (~5ms per check with
// hundreds of units and thousands of mines). Every peer runs this same code.
// With `partsOut`, the same pass also hashes each subsystem on its own so a
// mismatch report can say which part of the state diverged.
function computeLockstepStateHashFast(tick, partsOut = null) {
    let h = 2166136261 >>> 0;
    let hp = 2166136261 >>> 0;
    let partName = '';
    let beginPart = (name) => {
        if (!partsOut) return;
        if (partName) partsOut[partName] = (hp >>> 0).toString(16).padStart(8, '0');
        partName = name;
        hp = 2166136261 >>> 0;
    };
    let mixInt = partsOut
        ? (v) => {
            v = v | 0;
            h = Math.imul(h ^ (v & 0xff), 16777619);
            h = Math.imul(h ^ ((v >>> 8) & 0xff), 16777619);
            h = Math.imul(h ^ ((v >>> 16) & 0xff), 16777619);
            h = Math.imul(h ^ (v >>> 24), 16777619);
            hp = Math.imul(hp ^ (v & 0xff), 16777619);
            hp = Math.imul(hp ^ ((v >>> 8) & 0xff), 16777619);
            hp = Math.imul(hp ^ ((v >>> 16) & 0xff), 16777619);
            hp = Math.imul(hp ^ (v >>> 24), 16777619);
        }
        : (v) => {
            v = v | 0;
            h = Math.imul(h ^ (v & 0xff), 16777619);
            h = Math.imul(h ^ ((v >>> 8) & 0xff), 16777619);
            h = Math.imul(h ^ ((v >>> 16) & 0xff), 16777619);
            h = Math.imul(h ^ (v >>> 24), 16777619);
        };
    // Quantized values can exceed 32 bits: mix both halves.
    let mixNum = (n) => {
        if (!Number.isFinite(n)) n = 0;
        let hi = Math.floor(n / 4294967296);
        mixInt(n - hi * 4294967296);
        mixInt(hi);
    };
    let q3 = v => { let n = Number(v); return Number.isFinite(n) ? Math.round(n * 1000) : 0; };
    let q4 = v => { let n = Number(v); return Number.isFinite(n) ? Math.round(n * 4) : 0; };
    let strCodes = new Map();
    let mixStr = (str) => {
        str = String(str || '');
        let code = strCodes.get(str);
        if (code === undefined) {
            code = 2166136261 >>> 0;
            for (let i = 0; i < str.length; i++) code = Math.imul(code ^ str.charCodeAt(i), 16777619);
            strCodes.set(str, code);
        }
        mixInt(code);
    };
    let int = v => Math.floor(Number(v) || 0);
    let watchedTeam = e => Number.isFinite(Number(e.watchedByTeam)) ? Math.floor(Number(e.watchedByTeam)) : -1;
    let t = Math.floor(Number(tick));
    beginPart('time');
    mixNum(Number.isFinite(t) ? t : currentTick);
    mixNum(gameTime);
    beginPart('players');
    let popCaps = _computeLockstepPopCaps();
    mixInt(players.length);
    for (let idx = 0; idx < players.length; idx++) {
        let p = players[idx];
        mixNum(q3(p && p.money)); mixNum(q3(p && p.energy)); mixNum(q3(p && p.astar));
        mixInt(int(p && p.popCount)); mixInt(int(popCaps[idx]));
    }
    beginPart('units');
    let live = units.filter(u => u && !u.dead).sort((a, b) => int(a.id) - int(b.id));
    mixInt(live.length);
    for (let u of live) {
        mixInt(int(u.id)); mixInt(int(u.owner)); mixStr(u.unitType);
        mixNum(q4(u.x)); mixNum(q4(u.y)); mixNum(q3(u.energy));
        mixInt(int(u.commandState)); mixStr(u.workerState); mixStr(u.workerType);
        mixInt(int(u.stackCount || 1)); mixInt(Math.max(0, int(u.watched))); mixInt(watchedTeam(u));
    }
    let byTile = (a, b) => (int(a.gy) - int(b.gy)) || (int(a.gx) - int(b.gx)) || (int(a.owner) - int(b.owner));
    let mixBuilding = (list, kindKey) => {
        let sorted = list.filter(x => !!x).sort(byTile);
        mixInt(sorted.length);
        for (let b of sorted) {
            mixInt(int(b.gx)); mixInt(int(b.gy)); mixInt(int(b.owner)); mixStr(b[kindKey]);
            mixInt(Math.floor(Number(b.level) || 1)); mixNum(q3(b.energy));
            if (kindKey !== 'type' || list !== towers) mixInt(spawnQueueCount(b));
            mixInt(b.underConstruction ? 1 : 0); mixInt(b.isUpgrading ? 1 : 0);
            mixInt(Math.max(0, int(b.watched))); mixInt(watchedTeam(b));
        }
    };
    beginPart('towers');
    mixBuilding(towers, 'type');
    beginPart('barracks');
    mixBuilding(barracks, 'unitType');
    beginPart('spawners');
    mixBuilding(collectorSpawners, 'type');
    beginPart('floor');
    for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
            let cell = grid[gy][gx];
            if (!cell || !cellItemGet(cell)) continue;
            let item = cellItemGet(cell);
            if ((item instanceof Tower) || (item instanceof Barrack) || isSpawnerEntity(item)) continue;
            mixInt(gx); mixInt(gy); mixInt(int(cellOwner[(cell) - 1])); mixStr(item.type);
            mixInt(Math.floor(Number(item.level) || 1)); mixNum(q3(item.energy));
            mixInt(item.underConstruction ? 1 : 0); mixInt(item.isUpgrading ? 1 : 0);
            mixInt(Math.max(0, int(item.watched))); mixInt(watchedTeam(item));
        }
    }
    let mixMines = (list, key) => {
        let sorted = list.slice().sort((a, b) => (int(a.gy) - int(b.gy)) || (int(a.gx) - int(b.gx)));
        mixInt(sorted.length);
        for (let m of sorted) { mixInt(int(m.gx)); mixInt(int(m.gy)); mixNum(int(m[key])); }
    };
    beginPart('mines');
    mixMines(goldMines, 'gold');
    mixMines(astarMines, 'astar');
    beginPart('');
    return (h >>> 0).toString(16).padStart(8, '0');
}

function computeLockstepStateDigest(tick) {
    let t = Math.floor(Number(tick));
    let popCaps = _computeLockstepPopCaps();
    let computePopCapFromGrid = (pid) => popCaps[Math.floor(Number(pid) || 0)] || 0;

    let digest = {
        tick: Number.isFinite(t) ? t : currentTick,
        gameTime,
        players: players.map((p, idx) => ({
            idx,
            money: quantizeLockstepNumber(p && p.money),
            energy: quantizeLockstepNumber(p && p.energy),
            astar: quantizeLockstepNumber(p && p.astar),
            popCount: Math.floor(Number((p && p.popCount) || 0)),
            popCap: Math.floor(Number(computePopCapFromGrid(idx) || 0))
        })),
        units: units
            .filter(u => u && !u.dead)
            .map(u => ({
                id: Math.floor(Number(u.id) || 0),
                owner: Math.floor(Number(u.owner) || 0),
                type: String(u.unitType || ''),
                x: quantizeLockstepUnitPosition(u.x),
                y: quantizeLockstepUnitPosition(u.y),
                energy: quantizeLockstepNumber(u.energy),
                cmd: Math.floor(Number(u.commandState) || 0),
                workerState: String(u.workerState || ''),
                workerType: String(u.workerType || ''),
                stack: Math.floor(Number(u.stackCount || 1)),
                watched: Math.max(0, Math.floor(Number(u.watched) || 0)),
                watchedByTeam: Number.isFinite(Number(u.watchedByTeam)) ? Math.floor(Number(u.watchedByTeam)) : -1
            }))
            .sort((a, b) => a.id - b.id),
        towers: towers
            .filter(tw => !!tw)
            .map(tw => ({
                gx: Math.floor(Number(tw.gx) || 0),
                gy: Math.floor(Number(tw.gy) || 0),
                owner: Math.floor(Number(tw.owner) || 0),
                type: String(tw.type || ''),
                level: Math.floor(Number(tw.level) || 1),
                energy: quantizeLockstepNumber(tw.energy),
                underConstruction: !!tw.underConstruction,
                isUpgrading: !!tw.isUpgrading,
                watched: Math.max(0, Math.floor(Number(tw.watched) || 0)),
                watchedByTeam: Number.isFinite(Number(tw.watchedByTeam)) ? Math.floor(Number(tw.watchedByTeam)) : -1
            }))
            .sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx) || (a.owner - b.owner)),
        barracks: barracks
            .filter(b => !!b)
            .map(b => ({
                gx: Math.floor(Number(b.gx) || 0),
                gy: Math.floor(Number(b.gy) || 0),
                owner: Math.floor(Number(b.owner) || 0),
                unitType: String(b.unitType || ''),
                level: Math.floor(Number(b.level) || 1),
                energy: quantizeLockstepNumber(b.energy),
                queueLen: spawnQueueCount(b),
                underConstruction: !!b.underConstruction,
                isUpgrading: !!b.isUpgrading,
                watched: Math.max(0, Math.floor(Number(b.watched) || 0)),
                watchedByTeam: Number.isFinite(Number(b.watchedByTeam)) ? Math.floor(Number(b.watchedByTeam)) : -1
            }))
            .sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx) || (a.owner - b.owner)),
        spawners: collectorSpawners
            .filter(s => !!s)
            .map(s => ({
                gx: Math.floor(Number(s.gx) || 0),
                gy: Math.floor(Number(s.gy) || 0),
                owner: Math.floor(Number(s.owner) || 0),
                type: String(s.type || ''),
                level: Math.floor(Number(s.level) || 1),
                energy: quantizeLockstepNumber(s.energy),
                queueLen: spawnQueueCount(s),
                underConstruction: !!s.underConstruction,
                isUpgrading: !!s.isUpgrading,
                watched: Math.max(0, Math.floor(Number(s.watched) || 0)),
                watchedByTeam: Number.isFinite(Number(s.watchedByTeam)) ? Math.floor(Number(s.watchedByTeam)) : -1
            }))
            .sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx) || (a.owner - b.owner)),
        floorItems: [],
        mines: goldMines
            .map(m => ({
                gx: Math.floor(Number(m.gx) || 0),
                gy: Math.floor(Number(m.gy) || 0),
                gold: Math.floor(Number(m.gold) || 0)
            }))
            .sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx)),
        astarMines: astarMines
            .map(m => ({
                gx: Math.floor(Number(m.gx) || 0),
                gy: Math.floor(Number(m.gy) || 0),
                astar: Math.floor(Number(m.astar) || 0)
            }))
            .sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx))
    };

    for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
            let cell = grid[gy][gx];
            if (!cell || !cellItemGet(cell)) continue;
            if ((cellItemGet(cell) instanceof Tower) || (cellItemGet(cell) instanceof Barrack) || isSpawnerEntity(cellItemGet(cell))) continue;
            digest.floorItems.push({
                gx,
                gy,
                owner: Math.floor(Number(cellOwner[(cell) - 1]) || 0),
                type: String(cellItemGet(cell).type || ''),
                level: Math.floor(Number(cellItemGet(cell).level) || 1),
                energy: quantizeLockstepNumber(cellItemGet(cell).energy),
                underConstruction: !!cellItemGet(cell).underConstruction,
                isUpgrading: !!cellItemGet(cell).isUpgrading,
                watched: Math.max(0, Math.floor(Number(cellItemGet(cell).watched) || 0)),
                watchedByTeam: Number.isFinite(Number(cellItemGet(cell).watchedByTeam)) ? Math.floor(Number(cellItemGet(cell).watchedByTeam)) : -1
            });
        }
    }

    return digest;
}


// Exact-lockstep debug mode: freeze the match at the first inconsistency so
// it can be inspected, instead of recovering.
function stopLockstepDebugMatch(reason, details = {}) {
    if (lockstepFatalStopActive) return;
    lockstepFatalStopActive = true;
    lockstepFatalStopTick = Math.floor(Number(currentTick) || 0);
    lockstepFatalStopReason = String(reason || 'lockstep mismatch');
    lockstepFatalStopDetails = details || null;
    try { console.error('[LOCKSTEP] Exact lockstep stopped the match:', lockstepFatalStopReason, details); } catch { }
    // (Detailed: names what differs. A plain notice arriving later must not
    // replace it: the channel is unordered.)
    let detailed = !!(details && ((Array.isArray(details.differs) && details.differs.length > 0) || details.detailed));
    if (lockstepFatalStopDetails) lockstepFatalStopDetails.detailed = detailed;
    if (isHost) {
        for (let c of connections) {
            if (!c) continue;
            try { c.send({ type: 'LOCKSTEP_FATAL_STOP', reason: lockstepFatalStopReason, tick: lockstepFatalStopTick, detailed }); } catch { }
        }
    } else {
        let hostConn = netGetHostConnection();
        if (hostConn) { try { hostConn.send({ type: 'LOCKSTEP_FATAL_STOP', reason: lockstepFatalStopReason, tick: lockstepFatalStopTick }); } catch { } }
    }
}

// Guest: ask the host for a full state snapshot. The guest stays paused until
// it arrives; the request repeats if the host never answers.
function requestHardLockstepResync(tick, reason = 'tick timeout', now = performance.now()) {
    if (isHost || !isMultiplayer || !gameStarted) return false;
    let conn = netGetHostConnection();
    if (!conn) return false;
    let t = Math.floor(Number(tick));
    if (!Number.isFinite(t) || t < 0) return false;
    if (lockstepStrictDebugMode) {
        stopLockstepDebugMatch(String(reason || 'resync requested'), { tick: t });
        return false;
    }
    if (lockstepResyncRequestedAt && (now - lockstepResyncRequestedAt) < 4000) return false;

    lockstepLastHardResyncRequestAt = now;
    lockstepResyncRequestedAt = now;
    lockstepResyncPauseActive = true;
    waitingForRemoteSince = now;
    logLockstepWarning('Requesting full match sync', {
        tick: t,
        reason: String(reason || 'tick timeout')
    });
    // (failedJoin: a join it got and could not use; the host does not take this for a repeat of it.)
    let failedJoin = typeof netGuestFailedJoin === 'number' && netGuestFailedJoin >= 0 ? netGuestFailedJoin : undefined;
    try { conn.send({ type: 'REQUEST_MATCH_SYNC', tick: t, reason: String(reason || 'tick timeout'), failedJoin, m: matchStartSessionId || undefined }); } catch { }
    return true;
}


// Guest: validate and commit the bundles the host sent.
function processDeferredGuestLockstepWindow(now, tick) {
    if (isHost) return;
    let baseTick = Math.floor(Number(tick));
    if (!Number.isFinite(baseTick) || baseTick < 0) return;
    let hostConn = netGetHostConnection();

    for (let key of Object.keys(lockstepPendingBundleByTick)) {
        let t = Math.floor(Number(key));
        let pendingBundle = lockstepPendingBundleByTick[key];
        delete lockstepPendingBundleByTick[key];
        if (!Number.isFinite(t) || t < baseTick || !pendingBundle) continue;
        if (!validateTickBundle(pendingBundle)) {
            _lockstepWarnRateLimited('bad-bundle', 'Bundle checksum mismatch; requesting resend', {
                tick: t,
                combinedChecksum: String(pendingBundle.combinedChecksum || '')
            });
            if (hostConn) { try { hostConn.send({ type: 'TICK_RESEND_REQUEST', tick: t, count: 1 }); } catch { } }
            delete lockstepPendingCommitByTick[t];
            continue;
        }
        lockstepBundleByTick[t] = pendingBundle;
    }

    for (let key of Object.keys(lockstepPendingCommitByTick)) {
        let t = Math.floor(Number(key));
        if (!Number.isFinite(t) || t < baseTick) { delete lockstepPendingCommitByTick[key]; continue; }
        let bundle = lockstepBundleByTick[t];
        if (!bundle) continue;
        let commitChecksum = lockstepPendingCommitByTick[key];
        delete lockstepPendingCommitByTick[key];
        if (String(bundle.combinedChecksum || '') !== String(commitChecksum || '')) {
            _lockstepWarnRateLimited('bad-commit', 'Commit checksum mismatch; requesting resend', { tick: t });
            delete lockstepBundleByTick[t];
            if (hostConn) { try { hostConn.send({ type: 'TICK_RESEND_REQUEST', tick: t, count: 1 }); } catch { } }
            continue;
        }
        lockstepCommittedByTick[t] = true;
        // (The simulation worker holds it from now on: it runs on time
        // whatever this page is doing.)
        if (typeof simClientNoteSealed === 'function') simClientNoteSealed(t, { actions: (bundle.packets || []).flatMap(p => Array.isArray(p.actions) ? p.actions : []), flush: !!bundle.flush, dk: bundle.dk | 0 || 1 });
        _guestResendIfSealedWithout(t, bundle, hostConn);
    }
}

// Guest: the host sealed this tick without our commands for it (our packet
// came too late, or was lost with a dropped link). Send the packet again:
// the host runs its commands on our next open tick (once, however many
// copies reach it).
function _guestResendIfSealedWithout(t, bundle, hostConn) {
    if (!hostConn) return;
    // (Commands queued while the link was down may not have a packet yet.)
    let own = lockstepLocalPacketByTick[t] || ((localInputBuffer[t] || []).length > 0 ? buildLocalTickPacket(t) : null);
    if (!own || !Array.isArray(own.actions) || own.actions.length === 0) return;
    let sealed = (bundle.packets || []).find(p => p && String(p.peerId) === String(myPeerId));
    let ids = new Set(((sealed && sealed.actions) || []).map(a => a && a.netId));
    if (own.actions.every(a => a && ids.has(a.netId))) return;
    try { hostConn.send({ type: 'TICK_PACKETS', packets: [own], m: matchStartSessionId || undefined }); netCounters.messagesOut++; } catch { }
}

// Guest: the next tick has not arrived. On a live channel it is only late,
// so wait; ask again with backoff in case it was lost over a reconnect.
function _guestRequestMissingBundle(t, now) {
    let hostConn = netGetHostConnection();
    if (!hostConn) return;
    let req = lockstepGuestWaitRequest;
    if (!req || req.tick !== t) {
        lockstepGuestWaitRequest = { tick: t, at: now, n: 0 };
        return;
    }
    let delay = getLockstepResendRequestDelayMs() * detPow(2, Math.min(4, req.n));
    if ((now - req.at) < delay) return;
    req.at = now;
    req.n++;
    netCounters.resendRequestsSent++;
    let count = 1 + Math.max(0, Math.floor(Number(LOCKSTEP_PIPELINE_TICKS) || 0));
    try { hostConn.send({ type: 'TICK_RESEND_REQUEST', tick: t, count }); } catch { }
    // Our own packets may be what the host is missing.
    sendLocalTickPacketWindow(t, true);
}

function getHostResendBundleForTick(tick) {
    let t = Math.floor(Number(tick));
    if (!Number.isFinite(t) || t < 0) return null;

    let liveBundle = lockstepBundleByTick[t];
    if (liveBundle) {
        return {
            bundle: liveBundle,
            committed: !!lockstepCommittedByTick[t]
        };
    }

    let historyBundle = lockstepHistoryByTick[t];
    if (!historyBundle || !Array.isArray(historyBundle.packets)) return null;
    let bundle = {
        tick: t,
        packets: historyBundle.packets,
        combinedChecksum: String(historyBundle.combinedChecksum || '')
    };
    // A patch's flush tick: the checksum covers the mark (and the step size).
    if (historyBundle.flush) bundle.flush = 1;
    if (historyBundle.dk > 1) bundle.dk = historyBundle.dk;
    return { bundle, committed: true };
}

function getHostOldestHistoryTick() {
    let oldest = Infinity;
    for (let key in lockstepHistoryByTick) {
        let t = Number(key);
        if (t < oldest) oldest = t;
    }
    return Number.isFinite(oldest) ? oldest : currentTick;
}

// (Host, after the end: when it last told each peer its result again, for a request past its last tick.)
let _hostEndResentAt = {};
function handleIncomingTickResendRequest(conn, data) {
    let t = Math.floor(Number(data && data.tick));
    if (!Number.isFinite(t) || t < 0) return;
    let count = Math.max(1, Math.min(64, Math.floor(Number(data && data.count) || 1)));

    if (isHost) {
        // Legacy form: a guest asking the host to relay another peer's packet.
        if (data && data.packetPeerId && String(data.packetPeerId) !== String(conn && conn.peer)) return;
        netCounters.resendRequestsServed++;
        // (A finished host seals nothing past its last tick: a guest asking for one missed the end (its MATCH_RESULT
        // lost) and asked for good. The result again (once a second per peer), which brings its final state:
        // utils_networking.js guestReviewMatchResult. Audit row 96.)
        if (gameOver && t >= currentTick) {
            const pid = String(conn && conn.peer || ''), now = performance.now();
            if (!_hostEndResentAt[pid] || now - _hostEndResentAt[pid] >= 1000) {
                _hostEndResentAt[pid] = now;
                try { conn.send(hostMatchResultMessage()); } catch { }
            }
            return;
        }
        for (let tt = t; tt < t + count; tt++) {
            let resend = getHostResendBundleForTick(tt);
            if (!resend) {
                if (tt < currentTick) {
                    // Older than the kept history: only a snapshot can help.
                    try { conn.send({ type: 'TICK_UNAVAILABLE', tick: tt, oldest: getHostOldestHistoryTick() }); } catch { }
                }
                break;
            }
            try { conn.send({ type: 'TICK_BUNDLE', w: packTickBundleForWire(resend.bundle), c: 1 }); } catch { }
        }
        return;
    }

    let packetPeerId = data && data.packetPeerId ? String(data.packetPeerId) : '';
    if (packetPeerId && packetPeerId !== myPeerId) return;
    // (Another match's (a rematch reuses the link and starts at tick 0): its old tick numbers made packets far
    // ahead, every later command queued behind them.)
    if (!netMatchTagOk(data && data.m)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
    // (A tick this peer already ran: it ran the host's sealed bundle of it, so the host had our packet when it
    // sealed; the request crossed that bundle on the way. Before: a full match reload for nothing (running the
    // tick drops its commit mark). The ticks after it are still answered.)
    if (t < currentTick) {
        netCounters.staleResendRequests = (netCounters.staleResendRequests | 0) + 1;
        count -= currentTick - t;
        if (count <= 0) return;
        t = currentTick;
    }
    if (data && data.rebuild) {
        for (let tt = t; tt < t + count; tt++) {
            if (!lockstepCommittedByTick[tt]) delete lockstepLocalPacketByTick[tt];
        }
    }
    netCounters.resendRequestsServed++;
    resendLocalTickPackets(t, count);
}

function driveStrictLockstep(now, tick) {
    if (!isMultiplayer) return;
    if (lockstepFatalStopActive) return;
    let t = Math.floor(Number(tick));
    if (!Number.isFinite(t) || t < 0) return;
    if (isHost) {
        if (lockstepResyncPauseActive) {
            if (!waitingForRemoteSince) waitingForRemoteSince = now;
            if (lockstepResyncDeadlineAt && now > lockstepResyncDeadlineAt) {
                logLockstepWarning('Resync acknowledgements timed out; resuming', { pending: Object.keys(lockstepResyncPendingAckByPeer || {}).filter(pid => !lockstepResyncPendingAckByPeer[pid]) });
                _finishHostResyncPause('ack timeout');
            }
            return;
        }
        if (matchStartWaitingForReady) {
            if (!waitingForRemoteSince) waitingForRemoteSince = now;
            return;
        }
        _hostAdvanceBundles(now);
        if (!lockstepBundleByTick[t]) _hostRequestMissingPackets(t, now);
        return;
    }

    if (lockstepResyncPauseActive) {
        if (!waitingForRemoteSince) waitingForRemoteSince = now;
        // Waiting for a snapshot that never came (lost request, host busy).
        // (Not while the simulation worker restores one: acknowledged once
        // it has, however long that takes.)
        if (!lockstepResyncRequestedAt) lockstepResyncRequestedAt = now;
        else if (typeof simClientLoading === 'function' && simClientLoading()) lockstepResyncRequestedAt = now;
        else if ((now - lockstepResyncRequestedAt) > 8000) {
            lockstepResyncRequestedAt = 0;
            requestHardLockstepResync(t, 'resync timeout', now);
        }
        return;
    }
    if (matchStartWaitingForReady) {
        if (!waitingForRemoteSince) waitingForRemoteSince = now;
        // Pre-send the first ticks during the start countdown so the host
        // can seal them the moment the match begins.
        if (gameStarted) {
            processDeferredGuestLockstepWindow(now, t);
            sendLocalTickPacketWindow(t);
        }
        return;
    }
    if (lockstepDesyncDetected) {
        requestHardLockstepResync(t, 'state hash mismatch', now);
        return;
    }

    processDeferredGuestLockstepWindow(now, t);
    sendLocalTickPacketWindow(t);
    if (!lockstepCommittedByTick[t]) _guestRequestMissingBundle(t, now);
}

function isStrictTickReady(tick) {
    if (!isMultiplayer) return true;
    if (lockstepFatalStopActive) return false;
    if (lockstepResyncPauseActive) return false;
    if (matchStartWaitingForReady) return false;
    if (!isHost && lockstepDesyncDetected) return false;
    let t = Math.floor(Number(tick));
    if (!Number.isFinite(t) || t < 0) return false;
    return !!lockstepCommittedByTick[t] && !!lockstepBundleByTick[t];
}

// Guest: ticks sealed by the host but not yet run. Normally a few; more
// means this client fell behind and should run faster for a while.
function getLockstepBufferedTicks(limit = 400) {
    let n = 0;
    while (n < limit && lockstepCommittedByTick[currentTick + n] && lockstepBundleByTick[currentTick + n]) n++;
    return n;
}

let _researchPopupRefreshRequested = false;

function requestResearchPopupRefresh() {
    _researchPopupRefreshRequested = true;
}

function flushTickUiRequests() {
    if (!_researchPopupRefreshRequested) return;
    _researchPopupRefreshRequested = false;
    let researchPopup = document.getElementById('research-popup');
    if (researchPopup && !researchPopup.classList.contains('hidden')) {
        renderResearchPopupContent();
    }
}

function runOneTick() {
    // Simulation worker check (?simworker=shadow): the worker starts from the
    // same snapshot, restored on the page too (as a multiplayer host does).
    if (typeof simShadowEnabled !== 'undefined' && simShadowEnabled && _simShadowMatchTick !== currentTick && !_simShadowStartedThisMatch) {
        _simShadowStartedThisMatch = true;
        let text = snapJson(buildHostAuthoritativeStateSnapshot({ includeConfig: false, includeStaticMapState: true, includeGridTypes: true }));
        applyAuthoritativeStateSnapshot(snapParse(text));
        simShadowStartMatch(text);
    }
    // Simulation worker (?simworker=1): it starts from the page's state at
    // the match's first tick.
    if (typeof simClientEnabled !== 'undefined' && simClientEnabled && !simClientActive() && !_simClientStartedThisMatch) {
        _simClientStartedThisMatch = true;
        // (A join's: the host's own text, sim_client.js simClientNoteJoinText.)
        simClientStartMatch(typeof simClientTakeJoinText === 'function' ? simClientTakeJoinText() : null);
    }
    let inWorker = typeof simClientActive === 'function' && simClientActive();
    // Reset pathfinding budget before processing actions
    pathfindBudget = 0;
    let processedTick = currentTick;
    let tickWorkStart = performance.now();

    if (isHost && isMultiplayer) {
        // Sealed bundles are never mutated, so the history keeps the object
        // itself. Only a bounded window is kept for resends and soft rejoins.
        let b = lockstepBundleByTick[currentTick];
        if (b && Array.isArray(b.packets)) lockstepHistoryByTick[currentTick] = b;
        delete lockstepHistoryByTick[currentTick - getLockstepHistoryKeepTicks()];
    }

    // A resync tick: every peer starts it without history caches, like the
    // peer that is restored from a patch.
    let flushTick = !!(isMultiplayer && lockstepBundleByTick[currentTick] && lockstepBundleByTick[currentTick].flush);
    if (flushTick && !inWorker) snapFlushHistoryCaches();
    // The step's base ticks: the sealed bundle's in a match, this machine's
    // pace alone.
    let stepDk = isMultiplayer
        ? Math.max(1, (lockstepBundleByTick[currentTick] && lockstepBundleByTick[currentTick].dk) | 0)
        : netStepTicks();
    // (Its commands' budgets are the step's: simDk before them.)
    if (!inWorker) simDk = stepDk;

    // Process deterministic combined actions for this tick.
    let allActs = isMultiplayer
        ? ((lockstepBundleByTick[currentTick] && Array.isArray(lockstepBundleByTick[currentTick].packets))
            ? lockstepBundleByTick[currentTick].packets.flatMap(p => Array.isArray(p.actions) ? p.actions : [])
            : [])
        : (localInputBuffer[currentTick] || []);
    if (isMultiplayer && lockstepBundleByTick[currentTick]) lockstepNoteRanCommands(lockstepBundleByTick[currentTick].packets, currentTick);
    let teams = (activeTeamIds && activeTeamIds.length > 0) ? [...activeTeamIds].sort((a, b) => a - b) : [0, 1];
    // Commands of the same tick that compete (the same tile, the same
    // target) go to each team in turn: the first team to act rotates.
    let firstTeam = processedTick % teams.length;
    for (let k = 0; k < teams.length && !inWorker; k++) {
        let teamId = teams[(firstTeam + k) % teams.length];
        let acts = allActs.filter(a => (a.teamId ?? 0) === teamId);
        if (acts.length > 0) {
            try { processActions(acts, teamId); } catch (err) { reportRuntimeError('actions', err); resyncNoteTickFailed(processedTick, 'actions'); }
        }
    }

    if (isMultiplayer && !isHost) lockstepNoteUnconfirmed(localInputBuffer[currentTick], currentTick);
    // (The match's ticks since its last whole state, kept outside the simulation: utils_checkpoint.js.)
    if (isMultiplayer && typeof netCheckpointNoteTick === 'function') netCheckpointNoteTick(currentTick, lockstepBundleByTick[currentTick]);
    delete localInputBuffer[currentTick];
    delete lockstepLocalPacketByTick[currentTick];
    delete lockstepHostPacketsByTick[currentTick];
    delete lockstepBundleByTick[currentTick];
    delete lockstepPendingBundleByTick[currentTick];
    delete lockstepPendingCommitByTick[currentTick];
    delete lockstepCommittedByTick[currentTick];
    delete lockstepLastPacketSentAtByTick[currentTick];
    delete lockstepLastBundleSentAtByTick[currentTick];
    delete lockstepLastResendRequestAtByTick[currentTick];

    // A bug in one tick must not stop the game (or, in multiplayer, everyone
    // waiting on this peer). The tick still completes: a deterministic error
    // happens identically on every peer, anything else shows up in the state
    // hash and is repaired by a resync. A guest's failed tick (part of it ran)
    // asks for a full repair at once (resyncNoteTickFailed), not only when a
    // hash shows it.
    if (inWorker) {
        // The worker runs it; the page applies the result when it comes
        // (sim_client.js), including the per-tick page work below. (One the
        // worker ran by itself, lockstepAdoptAutoTick: only noted.)
        if (_lockstepAdoptingTick) simClientNoteAutoTick(processedTick, _lockstepAdoptingTick.due);
        else simClientRunTick(processedTick, allActs, teams, flushTick, stepDk);
    } else {
        simDk = stepDk;
        try { gameTick(); } catch (err) { reportRuntimeError('tick', err); resyncNoteTickFailed(processedTick, 'gameTick'); }
        // (The step ran: whatever follows it fails alone. A throw here left currentTick where it was and the step
        // ran again on the next call, a host's game time two steps on (audit row 85).)
        try {
            netNoteSimulationTick(performance.now(), performance.now() - tickWorkStart);
            if (typeof simShadowEnabled !== 'undefined' && simShadowEnabled) simShadowAfterTick(processedTick, allActs, teams, flushTick, stepDk);
        } catch (err) { reportRuntimeError('tick', err); }
        try {
            gameStatsStep(currentTick);
            if (currentTick % TICK_RATE === 0) sampleGameStats();
            requestResearchPopupRefresh();
        } catch (err) { reportRuntimeError('stats', err); }

        // Every peer hashes a slice of the state each tick; guests compare
        // with the host's (see utils_resync.js).
        if (isMultiplayer) { try { resyncAfterTick(processedTick); } catch (err) { reportRuntimeError('tick', err); } }
    }

    _tpsTickCount++;
    let tpsNow = performance.now();
    if (tpsNow - _tpsLastTime >= 1000) {
        _tpsDisplay = Math.round(_tpsTickCount * 1000 / (tpsNow - _tpsLastTime));
        _tpsTickCount = 0;
        _tpsLastTime = tpsNow;
    }

    currentTick++;
}

Object.assign(globalThis, {
    gameTick,
    screenToWorld,
    initInput,
    startGame,
    runOneTick,
    getPlayerUpKeepBreakdown: _getPlayerUpKeepBreakdown,
});

// A box selection's result from the packer thread (info_panel_static.js
// _infoPackBoxDone): as the mouse-up's own box selection applies it.
function boxSelectionApply(newUnits, newEntities, slots, slotCount, shift) {
    let unchanged = false;
    if (shift) {
        let haveUnits = new Set(selectedUnits), haveEntities = new Set(selectedEntities);
        for (let u of newUnits) { if (!haveUnits.has(u)) selectedUnits.push(u); }
        for (let ent of newEntities) { if (!haveEntities.has(ent)) selectedEntities.push(ent); }
    } else {
        unchanged = selectedUnits.length === newUnits.length
            && selectedEntities.length === newEntities.length
            && selectedUnits.every((u, i) => u === newUnits[i])
            && selectedEntities.every((e, i) => e === newEntities[i])
            && !Object.values(activeSubGroups).some(value => value === false);
        if (!unchanged) {
            selectedUnits = newUnits;
            selectedEntities = newEntities;
            if (slots) selectionIndexAdopt(newUnits, slots, slotCount);
        }
    }
    if (!unchanged) activeSubGroups = {};
    requestInfoPanelRefreshAfterFrame();
}
