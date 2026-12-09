"use strict";
// ============================================================
// SIMULATION FRAMES: STRUCTURES, PROJECTILES AND STATE
//
// As units (sim_frame.js), the rest of the world reaches the page each tick
// in transferred buffers of typed-array columns indexed by stable slots:
//
// - Structures: towers, barracks, spawners, floor items, mines and dropped
//   items, one table (their kind a column). The page sees them as views
//   (their class's prototype: instanceof and draw as for the real thing),
//   and places them on its tile index when the table's membership changes.
// - Projectiles: a table of their flight.
// - State: players (a plain copy, small), the globals, and the grid cells
//   whose type or owner changed.
//
// Selected structures also get detail records (queues, settings, stats).
// ============================================================

// ---- a slot table: columns by kind, laid out f32, i32, (order), i16, u8 ----
function simTableSpec(cols) {
    let spec = { f32: cols.f32 || [], i32: cols.i32 || [], i16: cols.i16 || [], u8: cols.u8 || [] };
    spec.slotBytes = 4 * (spec.f32.length + spec.i32.length + 1) + 2 * spec.i16.length + spec.u8.length;
    return spec;
}
// (off: where the table starts in buf, a block of the wasm heap's memory.)
function simTableViews(spec, buf, cap, at = 0) {
    let f = { buf, cap, off: at, bytes: cap * spec.slotBytes }, off = at;
    for (let k of spec.f32) { f[k] = new Float32Array(buf, off, cap); off += 4 * cap; }
    for (let k of spec.i32) { f[k] = new Int32Array(buf, off, cap); off += 4 * cap; }
    f.order = new Int32Array(buf, off, cap); off += 4 * cap;
    for (let k of spec.i16) { f[k] = new Int16Array(buf, off, cap); off += 2 * cap; }
    for (let k of spec.u8) { f[k] = new Uint8Array(buf, off, cap); off += cap; }
    return f;
}
// ---- structures ----
const SIM_STRUCT_KINDS = ['t', 'b', 's', 'f', 'g', 'a'];
const SIM_STRUCT_SPEC = simTableSpec({
    f32: ['x', 'y', 'energy', 'maxEnergy', 'spawnTimer', 'spawnCooldown', 'stackWork', 'stackReq', 'angle', 'amount', 'amountMax', 'cd',
        'tx', 'ty', 'resDone', 'resReq', 'rallyX', 'rallyY', 'timer', 'damage'],
    // (Stacks 32-bit: the build level slider orders up to 2^16, past an i16.)
    i32: ['serial', 'flags', 'l0', 'l1', 'l2', 'l3', 'orderTick', 'rallyTargetId', 'label', 'stacks', 'mstacks', 'estacks'],
    i16: ['kind', 'gx', 'gy', 'owner', 'type', 'utype', 'level', 'elevel', 'qlen', 'qtype', 'laser',
        'watchedBy', 'stackCount'],
    // (vision: whole area steps.)
    u8: ['alive', 'flash', 'vision']
});
const SIM_SF_UC = 1, SIM_SF_UPGRADING = 2, SIM_SF_SALVAGE = 4, SIM_SF_STACKING = 8, SIM_SF_WATCHED = 16, SIM_SF_BURNING = 32,
    SIM_SF_POISONED = 64, SIM_SF_FROZEN = 128, SIM_SF_WET = 256, SIM_SF_SANDY = 512, SIM_SF_AUTO_UPGRADE = 1024, SIM_SF_BUILD = 2048,
    SIM_SF_QUEUE = 4096, SIM_SF_AUTO_RESEARCH = 8192, SIM_SF_ATTACK_TARGET = 16384, SIM_SF_RALLY = 32768, SIM_SF_RESEARCH_TASK = 65536,
    SIM_SF_AUTO_STACK = 131072, SIM_SF_RESEARCHING = 262144;
// (A structure slot's class table row, for the metadata kernel (wasm/src/nfs.rs
// k_meta_structs): psrc[slot] = class << 24 | row, -1 none / not tabled.)
const _simMetaCls = [];
function _simMetaClassOf(e) {
    if (!_simMetaCls.length && typeof Tower !== 'undefined') _simMetaCls.push(...[Tower, Barrack, CollectorSpawner, AstarSpawner, typeof SalvagerSpawner !== 'undefined' ? SalvagerSpawner : null,
        typeof BuilderSpawner !== 'undefined' ? BuilderSpawner : null, typeof HealerSpawner !== 'undefined' ? HealerSpawner : null, typeof ResearchSpawner !== 'undefined' ? ResearchSpawner : null,
        typeof FloorItem !== 'undefined' ? FloorItem : null, typeof GoldMine !== 'undefined' ? GoldMine : null, typeof AstarMine !== 'undefined' ? AstarMine : null]);
    const k = _simMetaCls.indexOf(e && e.constructor);
    return k;
}
// The structures' presentation slots, books in the heap: a slot is a tabled structure's, by its meta class and row
// (psrc: class << 24 | row, -1 free; pser its serial, a new one each slot made: the page tells a slot's structures
// apart by it), found by its class's row -> slot table (rs[class], -1 none). H: [0] slots made (high water), [1] free
// ones (the stack free), [2] the membership version (mver), [3] the serial counter, [4] room. The tick's changes are
// a kernel's (wasm/src/nfs.rs k_pslot_changes, sim_presentation.js _simPresentStructureChanges); the metadata
// cycle's and the first frame's passes take slots here. (An entity-keyed slot map before: ~3 ms a second of this
// thread in a battle, its structure objects looked up tile by tile.) A structure without a row has none.
const _simStructSlots = {
    H: null, psrc: null, pser: null, free: null, rs: [], tick: 0, lastOrder: null,
    get n() { return this.H ? this.H[0] : 0; },
    get version() { return this.H ? this.H[2] : 0; },
    // Room for cap slots (kept, copied when larger).
    ensure(cap) {
        cap = Math.max(1024, cap | 0);
        if (this.H && simHeapHas(this.H) && this.psrc.length >= cap && simHeapHas(this.psrc)) return;
        const room = Math.max(cap, this.psrc ? this.psrc.length * 2 : 0), ps = simHeapArray(Int32Array, room), pe = simHeapArray(Int32Array, room), fr = simHeapArray(Int32Array, room);
        ps.fill(-1); pe.fill(0);
        const H = this.H && simHeapHas(this.H) ? this.H : simHeapArray(Int32Array, 8).fill(0);
        if (this.psrc && simHeapHas(this.psrc)) { const m = Math.min(H[0], this.psrc.length); ps.set(this.psrc.subarray(0, m)); pe.set(this.pser.subarray(0, m)); fr.set(this.free.subarray(0, Math.min(H[1], this.free.length))); simHeapFree(this.psrc); simHeapFree(this.pser); simHeapFree(this.free); }
        else { H.fill(0); for (const a of this.rs) if (a && simHeapHas(a)) a.fill(-1); }
        this.psrc = ps; this.pser = pe; this.free = fr; this.H = H; H[4] = room;
    },
    // Class k's row -> slot table, room for table T's rows.
    rsFor(k, T) {
        let a = this.rs[k];
        const need = Math.max(1024, T && T.cap ? T.cap : 0);
        if (a && a.length >= need && simHeapHas(a)) return a;
        const b = simHeapArray(Int32Array, need).fill(-1);
        if (a && simHeapHas(a)) { b.set(a.subarray(0, Math.min(a.length, need))); simHeapFree(a); }
        return this.rs[k] = b;
    },
    // e's slot, made if it has none (-1: no table row).
    slotOf(e) {
        const k = _simMetaClassOf(e), r = e ? e._sr : -1;
        if (k < 0 || !(r >= 0)) return -1;
        if (!this.H) this.ensure(1024);
        const rs = this.rsFor(k, _sTables.get(e.constructor)), id = (k << 24) | r, H = this.H;
        const s0 = rs[r];
        if (s0 >= 0 && s0 < H[0] && this.psrc[s0] === id) return s0;
        if (H[1] === 0 && H[0] >= H[4]) this.ensure(H[4] * 2);
        const s = H[1] > 0 ? this.free[--H[1]] : H[0]++;
        this.psrc[s] = id; this.pser[s] = H[3] = (H[3] + 1) | 0; rs[r] = s; H[2] = (H[2] + 1) | 0;
        return s;
    },
    // (Tests: slot s's structure, null none.)
    ownerOf(s) { const v = this.psrc && s >= 0 && s < this.n ? this.psrc[s] : -1; if (!(v >= 0)) return null; const C = _simMetaCls[v >>> 24], T = C ? _sTables.get(C) : null; return T && T.rowObj ? structRowObj(T, v & 0xFFFFFF) : null; },
    // e's slot if it has one, -1 none.
    slotOfLive(e) {
        const k = _simMetaClassOf(e), r = e ? e._sr : -1, rs = k >= 0 ? this.rs[k] : null;
        if (!rs || !(r >= 0) || r >= rs.length || !this.H) return -1;
        const s = rs[r];
        return s >= 0 && s < this.H[0] && this.psrc[s] === ((k << 24) | r) ? s : -1;
    },
    freeSlot(s) {
        const v = this.psrc ? this.psrc[s] : -1;
        if (!(v >= 0)) return;
        const rs = this.rs[v >>> 24], r = v & 0xFFFFFF;
        if (rs && rs[r] === s) rs[r] = -1;
        this.psrc[s] = -1;
        const H = this.H;
        if (H[1] < this.free.length) this.free[H[1]++] = s;
        H[2] = (H[2] + 1) | 0;
    },
    reset() {
        if (this.H && simHeapHas(this.H)) { this.H[0] = 0; this.H[1] = 0; this.H[2] = (this.H[2] + 1) | 0; this.psrc.fill(-1); }
        for (const a of this.rs) if (a && simHeapHas(a)) a.fill(-1);
        this.lastOrder = null;
    },
    orderChanged(order, n) {
        let last = this.lastOrder, changed = !last || last.length !== n;
        if (!changed) for (let k = 0; k < n; k++) if (last[k] !== order[k]) { changed = true; break; }
        if (changed) { this.lastOrder = order.slice(0, n); if (this.H) this.H[2] = (this.H[2] + 1) | 0; }
        return changed;
    }
};
function _simStructLists() {
    return [towers, barracks, collectorSpawners, _snapFloorItemsView(), goldMines, astarMines];
}

// A level label's text from its numbers (the label column: wasm/src/nfs.rs
// k_meta_structs; 0 none): level, effective and potential levels, researched
// maximum, as things_utils.js getLevelLabelText makes it.
function simLabelText(v) {
    if (!(v & (1 << 28))) return 'L1';
    // (A level above the researched maximum, a starting structure's: the cap
    // holds it there, it does not lower it.)
    const cl = v & 127, el = (v >> 7) & 127, pl = (v >> 14) & 127, rm = Math.max(cl, (v >> 21) & 127);
    let shown = Math.max(el, pl);
    if (shown > cl) {
        if (pl > rm) return cl === rm ? 'L' + cl + '->L' + pl + '|BLOCKED' : 'L' + cl + '->L' + rm + '->L' + pl + '|BLOCKED';
        return 'L' + cl + '->L' + Math.min(shown, rm);
    }
    return 'L' + cl;
}

// This tick's structures table. Returns { buf, cap, n, count, mver }.
let _simFrameStructHeap = null, _simFrameTileSlot = null;
function simFrameEncodeStructures() {
    let S = _simStructSlots, tick = ++S.tick, lists = _simStructLists();
    let count = 0;
    for (let k = 0; k < lists.length; k++) for (let e of lists[k]) if (e) { S.slotOf(e); count++; }
    let n = S.n, cap = Math.max(64, n);
    // (The rows by the metadata kernel into a heap table, sim_presentation.js
    // _simMetaStructsRun, then copied into the frame's buffer.)
    if (!_simFrameStructHeap || _simFrameStructHeap.cap < cap || !simHeapHas(_simFrameStructHeap.heap)) { if (_simFrameStructHeap && _simFrameStructHeap.heap && simHeapHas(_simFrameStructHeap.heap)) simHeapFree(_simFrameStructHeap.heap); _simFrameStructHeap = _simStructTableNew(Math.ceil(cap * 1.25 / 64) * 64); }
    const H = _simFrameStructHeap;
    new Uint8Array(H.buf, H.off, H.bytes).fill(0);
    const nt = GRID_W * GRID_H;
    if (!_simFrameTileSlot || _simFrameTileSlot.length !== nt || !simHeapHas(_simFrameTileSlot)) _simFrameTileSlot = simHeapArray(Int32Array, nt);
    _simFrameTileSlot.fill(-1);
    const j = _simMetaStructsRun(null, H, S, _simFrameTileSlot);
    n = S.n; cap = Math.max(64, n);
    const buf = _simFrameAcquire(cap * SIM_STRUCT_SPEC.slotBytes), F = simTableViews(SIM_STRUCT_SPEC, buf, cap);
    for (const k of [...SIM_STRUCT_SPEC.f32, ...SIM_STRUCT_SPEC.i32, ...SIM_STRUCT_SPEC.i16, ...SIM_STRUCT_SPEC.u8, 'order']) F[k].set(H[k].subarray(0, cap));
    S.orderChanged(F.order, j);
    return { buf, cap, n, count: j, mver: S.version };
}

// ---- projectiles ----
const SIM_PROJ_SPEC = simTableSpec({
    f32: ['x', 'y', 'px', 'py', 'vx', 'vy', 'sx', 'sy', 'aim'],
    i32: ['serial'],
    i16: ['type', 'owner', 'life'],
    u8: ['alive']
});
// The shots are the pool's slots (projectile.js), a table slot a pool
// slot, its serial the shot's id; version: the order's (proj.rs k_proj_fill compares it with the last one sent).
// The table is filled in the heap by the kernel (H, the pool's capacity, made once) and copied into the frame's
// column by column; the types' frame codes a table by projectile type (made when the type names are).
const _simProjPres = { version: 0, lastN: -1, H: null, last: null, out: null, codes: null, codesFor: null, P: new Float64Array(4) };
function simProjPresReset() { const S = _simProjPres; S.lastN = -1; S.version++; }
// The shots in flight into table F (n slots): returns how many.
function simProjFill(F, n) {
    const S = _simProjPres, P = _pjEnsure();
    if (!F.heap && (!S.H || S.H.cap < P.cap || !simHeapHas(S.H.order))) {
        const cap = P.cap, H = { cap };
        for (const k of SIM_PROJ_SPEC.f32) H[k] = simSharedArray(Float32Array, cap);
        for (const k of SIM_PROJ_SPEC.i32) H[k] = simSharedArray(Int32Array, cap);
        H.order = simSharedArray(Int32Array, cap);
        for (const k of SIM_PROJ_SPEC.i16) H[k] = simSharedArray(Int16Array, cap);
        for (const k of SIM_PROJ_SPEC.u8) H[k] = simSharedArray(Uint8Array, cap);
        S.H = H;
    }
    if (!S.last || S.last.length < P.cap || !simHeapHas(S.last)) { S.last = simSharedArray(Int32Array, P.cap); S.out = simSharedArray(Int32Array, 4); S.lastN = -1; }
    if (!_projTypeNames) _projTypeId('');
    if (S.codesFor !== _projTypeNames || !S.codes || !simHeapHas(S.codes)) {
        const names = _projTypeNames || [];
        S.codes = simSharedArray(Int32Array, Math.max(1, names.length));
        for (let t = 0; t < names.length; t++) S.codes[t] = _simFrameCode(names[t]);
        S.codesFor = _projTypeNames;
    }
    // (A table in the wasm heap (the presentation's, _simProjTableNew) is written by the kernel itself.)
    const direct = !!F.heap, H = direct ? F : S.H, A = P.a, Q = S.P, m = Math.min(n, H.cap, F.cap);
    Q[0] = m; Q[1] = S.codes.length; Q[2] = Math.max(0, S.lastN);
    simRustDirect('k_proj_fill', [P.hdr, P.live, A.x, A.y, A.px, A.py, A.vx, A.vy, A.sx, A.sy, A.aim, A.id, A.tt, A.own, A.life, S.codes,
        H.x, H.y, H.px, H.py, H.vx, H.vy, H.sx, H.sy, H.aim, H.serial, H.order, H.type, H.owner, H.life, H.alive, S.last, S.out], Q);
    const j = S.out[0];
    if (S.out[1] || S.lastN < 0) { S.lastN = j; S.version++; }
    // (The table's columns into the frame's: the first m slots, the order's first j.)
    if (!direct) {
        for (const k of [...SIM_PROJ_SPEC.f32, ...SIM_PROJ_SPEC.i32, ...SIM_PROJ_SPEC.i16, ...SIM_PROJ_SPEC.u8]) F[k].set(H[k].subarray(0, m));
        F.order.set(H.order.subarray(0, j));
    }
    return j;
}
// A projectile table as one block of the wasm heap, its columns known to the kernels (k_proj_fill writes them).
function _simProjTableNew(cap) {
    const heap = simHeapArray(Uint8Array, cap * SIM_PROJ_SPEC.slotBytes);
    const F = simTableViews(SIM_PROJ_SPEC, heap.buffer, cap, heap.byteOffset);
    for (const k of [...SIM_PROJ_SPEC.f32, ...SIM_PROJ_SPEC.i32, 'order', ...SIM_PROJ_SPEC.i16, ...SIM_PROJ_SPEC.u8]) if (_simHeapViewReg !== null) _simHeapViewReg(heap, F[k], F[k].byteOffset - heap.byteOffset);
    F.heap = heap;
    return F;
}
function simFrameEncodeProjectiles() {
    const n = projHighWater(), cap = Math.max(64, n);
    const buf = _simFrameAcquire(cap * SIM_PROJ_SPEC.slotBytes), F = simTableViews(SIM_PROJ_SPEC, buf, cap);
    const j = simProjFill(F, n);
    return { buf, cap, n, count: j, mver: _simProjPres.version };
}

// ---- state: players, globals, changed cells ----
let _simStateLast = { globals: '', cellTypes: null, cellOwners: null, w: 0, h: 0 };
function _simPlain(v, depth) {
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    if (depth > 6) return null;
    if (v instanceof Unit) return { __ref: ['u', v.id] };
    if (typeof v.gx === 'number' && typeof v.gy === 'number' && depth > 1) return { __ref: ['b', v.gx, v.gy] };
    if (Array.isArray(v)) return v.map(x => _simPlain(x, depth + 1));
    if (v instanceof Map || v instanceof Set) return null;
    let out = {};
    for (let k in v) { if (k[0] === '_' && k !== '_resourceFixedValues') continue; let x = _simPlain(v[k], depth + 1); if (x !== undefined) out[k] = x; }
    return out;
}
function simFrameResetState() { _simStateLast = { globals: '', cellTypes: null, cellOwners: null, w: 0, h: 0, areas: null }; _simPlayerSent = []; }
// Players' heavy fields as deltas: the research queue (~1,600 tasks a
// player, ~300 KB a tick in a 1M-unit match) and research levels were
// deep-copied and posted every tick, the worker's largest garbage source.
// The queue changes nearly every tick there (tasks finish, the rest shift),
// so it goes as {__qd: [k, j], tail}: drop k from the front, keep j, append
// tail. Levels go as {__lvp: changed, __lvd: removed}. Keys that did not
// change are listed in __same and kept by the page. The checks allocate
// nothing: tasks by identity and their changing numbers, levels against a
// copy of the last values sent.
let _simPlayerSent = [];
const _SIM_TASK_NUMS = ['fromLevel', 'toLevel', 'workDone', 'workRequired', 'cost'];
// (Unrolled: keyed reads by a name from the list were ~400 ns a task.)
function _simTaskSame(N, at, t) {
    if (!t || typeof t !== 'object') return true;
    const o = at * 5;
    return Object.is(N[o], +t.fromLevel) && Object.is(N[o + 1], +t.toLevel) && Object.is(N[o + 2], +t.workDone) && Object.is(N[o + 3], +t.workRequired) && Object.is(N[o + 4], +t.cost);
}
function _simTaskStore(N, at, t) {
    const o = at * 5;
    N[o] = +t.fromLevel; N[o + 1] = +t.toLevel; N[o + 2] = +t.workDone; N[o + 3] = +t.workRequired; N[o + 4] = +t.cost;
}
// A reordered queue (a task moved to the front, others shifted) as runs of
// the last queue sent: {__qr: [start, length, ...], tail, np}, start -1 for
// the next tasks of tail (new ones). np: [new index, numbers...] for kept
// tasks whose numbers changed. null when too few tasks are kept in order
// (then the prefix form: a delta that copies the rest).
const SIM_QUEUE_RUN_MAX = 64;
function _simQueueRuns(R, N, m, q, n) {
    let runs = null, tail = null, np = null, at = 0, pieces = 0, i = 0;
    while (i < n) {
        const t = q[i];
        let r = -1;
        if (at < m && R[at] === t) r = at;
        else for (let x = 0; x < m; x++) if (R[x] === t) { r = x; break; }
        if (++pieces > SIM_QUEUE_RUN_MAX) return null;
        if (r < 0) {
            let len = 0;
            // (New tasks, until the last queue's order resumes; a kept task
            // met before then goes whole too.)
            do {
                (tail || (tail = [])).push(_simPlain(q[i], 2));
                len++; i++;
            } while (i < n && (at >= m || R[at] !== q[i]));
            (runs || (runs = [])).push(-1, len);
            continue;
        }
        let len = 0;
        while (i < n && r + len < m && R[r + len] === q[i]) {
            if (!_simTaskSame(N, r + len, q[i])) { const u = q[i]; (np || (np = [])).push(i, +u.fromLevel, +u.toLevel, +u.workDone, +u.workRequired, +u.cost); }
            len++; i++;
        }
        (runs || (runs = [])).push(r, len);
        at = r + len;
    }
    const enc = { __qr: runs || [], tail: tail || [] };
    if (np) enc.np = np;
    return enc;
}
// The queue's encoding: SAME, a delta, or (fresh) the whole of it.
const _SIM_SAME = { same: true };
function _simQueueEncode(C, q, fresh) {
    const n = Array.isArray(q) ? q.length : -1, W = _SIM_TASK_NUMS.length;
    let enc;
    const had = !fresh && C.qLen >= 0;
    if (n < 0) enc = C.qLen === n && !fresh ? _SIM_SAME : _simPlain(q, 1);
    else if (!had) enc = _simPlain(q, 1);
    else {
        const R = C.qRefs, N = C.qNums, m = C.qLen;
        let k = 0;
        if (n > 0) { while (k < m && R[k] !== q[0]) k++; } else k = m;
        // (Kept tasks whose numbers changed (a finished level moves the
        // levels of the same stat's tasks behind it) go as patches: np,
        // [index, the _SIM_TASK_NUMS values] each.)
        let j = 0, np = null;
        while (k + j < m && j < n && R[k + j] === q[j]) {
            const t = q[j];
            if (!_simTaskSame(N, k + j, t)) (np || (np = [])).push(j, +t.fromLevel, +t.toLevel, +t.workDone, +t.workRequired, +t.cost);
            j++;
        }
        if (k === 0 && j === n && n === m && !np) enc = _SIM_SAME;
        else if (n - j > 32 && (enc = _simQueueRuns(R, N, m, q, n)) !== null) { }
        else {
            const tail = new Array(n - j);
            for (let i = j; i < n; i++) tail[i - j] = _simPlain(q[i], 2);
            enc = { __qd: [k, j], tail };
            if (np) enc.np = np;
        }
    }
    if (n >= 0 && enc !== _SIM_SAME) {
        if (!C.qRefs || C.qRefs.length < n) { const cap = Math.max(64, n * 2); C.qRefs = new Array(cap); C.qNums = new Float64Array(cap * W); }
        const R = C.qRefs, N = C.qNums;
        for (let i = 0; i < n; i++) {
            const t = q[i]; R[i] = t;
            if (t && typeof t === 'object') _simTaskStore(N, i, t);
        }
        for (let i = n; i < C.qLen; i++) R[i] = undefined;
    }
    C.qLen = n;
    return enc;
}
// (Flat maps of numbers sent as their changed keys: the research levels and
// multipliers, ~500 keys each, ~35 KB a tick of multipliers.)
const _SIM_FLAT_KEYS = new Set(['researchLevels', 'researchMultipliers']);
// (A value may be a flat map of numbers itself (researchLevels: thing -> { stat: level }): kept as a
// shallow copy and compared by its keys; a changed one goes whole in the patch, which the page merges by
// key (simFrameApplyState). Before, any object value sent the whole map deep-copied every 10th frame:
// 14-47 ms on those ticks at chaos-1m's research.)
function _simLvSameObj(a, b) {
    let n = 0;
    for (const k in b) { const v = b[k]; if (v !== null && typeof v === 'object') return null; if (!Object.is(a[k], v)) return false; n++; }
    let m = 0; for (const k in a) m++;
    return m === n;
}
function _simLevelsEncode(C, lv, fresh) {
    const plainOk = lv && typeof lv === 'object' && !Array.isArray(lv);
    if (!plainOk) { C.lvPrev = null; return _simPlain(lv, 1); }
    let prev = C.lvPrev, patch = null, dels = null, n = 0;
    const keep = v => v !== null && typeof v === 'object' ? Object.assign({}, v) : v;
    if (fresh || !prev) {
        prev = C.lvPrev = Object.create(null); C.lvN = 0;
        for (const k in lv) { const v = lv[k]; if (v !== null && typeof v === 'object' && (Array.isArray(v) || _simLvSameObj({}, v) === null)) { C.lvPrev = null; return _simPlain(lv, 1); } prev[k] = keep(v); C.lvN++; }
        return _simPlain(lv, 1);
    }
    let added = 0;
    for (const k in lv) {
        const v = lv[k]; n++;
        if (v !== null && typeof v === 'object') {
            if (Array.isArray(v)) { C.lvPrev = null; return _simPlain(lv, 1); }
            const was = prev[k];
            const same = was !== null && typeof was === 'object' ? _simLvSameObj(was, v) : false;
            if (same === null) { C.lvPrev = null; return _simPlain(lv, 1); }
            if (!(k in prev)) added++;
            if (!same) { (patch || (patch = {}))[k] = _simPlain(v, 1); prev[k] = keep(v); }
            continue;
        }
        if (!(k in prev)) { added++; (patch || (patch = {}))[k] = v; prev[k] = v; }
        else if (!Object.is(prev[k], v)) { (patch || (patch = {}))[k] = v; prev[k] = v; }
    }
    // (Keys gone: kept = old count - gone, and n = kept + added.)
    if (C.lvN + added !== n) for (const k in prev) if (!(k in lv)) { (dels || (dels = [])).push(k); delete prev[k]; }
    C.lvN = n;
    if (!patch && !dels) return _SIM_SAME;
    return { __lvp: patch || {}, __lvd: dels || [] };
}
function _simPlayerEncode(p, i) {
    if (!p || typeof p !== 'object') return _simPlain(p, 0);
    // (The research queue's views: data_dynamic.js ensurePlayerResearchQueueState.)
    if (typeof ensurePlayerResearchQueueState === 'function' && players[i] === p) ensurePlayerResearchQueueState(i);
    let C = _simPlayerSent[i];
    const fresh = !C || C.obj !== p;
    if (fresh) C = _simPlayerSent[i] = { obj: p, qLen: -2, qRefs: null, qNums: null, maps: {}, task: undefined, calls: 0 };
    // (The flat maps change with a finished research, which changes the
    // current task and the queue: checked then, else every 10th frame.)
    const qEnc = 'researchQueue' in p ? _simQueueEncode(C, p.researchQueue, fresh) : undefined;
    const due = ++C.calls % 10 === 0, flat = fresh || due || qEnc !== _SIM_SAME || C.task !== p.researchTask;
    C.task = p.researchTask;
    const out = {}, same = [];
    for (const k in p) {
        if (k[0] === '_' && k !== '_resourceFixedValues') continue;
        const x = k === 'researchQueue' ? qEnc : _SIM_FLAT_KEYS.has(k) ? (flat ? _simLevelsEncode(C.maps[k] || (C.maps[k] = { lvPrev: null, lvN: 0 }), p[k], fresh) : _SIM_SAME) : _simPlain(p[k], 1);
        if (x === _SIM_SAME) same.push(k);
        else if (x !== undefined) out[k] = x;
    }
    // (The views of the numbers' queue (not enumerable): as the plain arrays went.)
    if ('researchQueue' in p && !Object.prototype.propertyIsEnumerable.call(p, 'researchQueue')) {
        if (qEnc === _SIM_SAME) same.push('researchQueue'); else if (qEnc !== undefined) out.researchQueue = qEnc;
        out.researchTask = _simPlain(p.researchTask, 1);
    }
    if (same.length) out.__same = same;
    return out;
}
function simFrameEncodeState(includeCells = true) {
    let out = { players: players.map(_simPlayerEncode) };
    if (_simPlayerSent.length > players.length) _simPlayerSent.length = players.length;
    // (Each player's upkeep a second, by thing: the HUD's energy rates. When it changed.)
    // (It is replaced once a second (_upKeepSecond) or resized: stringified
    // only then, not each tick.)
    if (typeof _upKeepRateByPlayer !== 'undefined' && (_simStateLast.ukObj !== _upKeepRateByPlayer || _simStateLast.ukLen !== _upKeepRateByPlayer.length)) {
        _simStateLast.ukObj = _upKeepRateByPlayer; _simStateLast.ukLen = _upKeepRateByPlayer.length;
        let uk = JSON.stringify(_upKeepRateByPlayer);
        if (uk !== _simStateLast.upkeep) { _simStateLast.upkeep = uk; out.upkeep = uk; }
    }
    // The areas' state only when it changed (dirtyAreas: set by the
    // simulation as areas turn on or off or level up; nothing in this
    // worker draws, so it is cleared here): a pass over every area and a
    // list of them each tick, on both threads, cost ~5 ms a tick on a big map.
    // (A new area list goes whole, as out.areas: its active ones; then only
    // the areas whose state changed, as out.areasD, against typed copies of
    // the last state sent: dirtyAreas is set nearly every tick in a big
    // match, and the whole list built and joined was ~1.4 ms a step.)
    const LA = _simStateLast;
    if (dirtyAreas || LA.areas !== areas) {
        const A = areas || [], n = A.length, full = LA.areas !== areas;
        if (full || !LA.aAct || LA.aAct.length < n) {
            const a0 = LA.aAct, l0 = LA.aLvl;
            LA.aAct = new Int8Array(Math.max(64, n * 2)); LA.aLvl = new Int32Array(Math.max(64, n * 2));
            if (!full && a0) { LA.aAct.set(a0); LA.aLvl.set(l0); }
        }
        const act = LA.aAct, lvl = LA.aLvl;
        let d = null;
        const one = i => {
            const ar = A[i];
            if (!ar) return;
            const a = ar.active ? 1 : 0, l = ar.multiplierLevel || 0;
            if (full ? (a || l) : (a !== act[i] || l !== lvl[i])) (d || (d = [])).push([ar.id, a, l]);
            act[i] = a; lvl[i] = l;
        };
        // (Just the areas the simulation marked, when it marked them all
        // (areaDirtyIds; an area's position is its id): the adjacency lane
        // sets dirtyAreas nearly every batch, for a few of ~16k areas.)
        const D = typeof areaDirtyIds !== 'undefined' ? areaDirtyIds : null;
        let listed = !full && D && !D.all && D.n > 0;
        if (listed) for (let j = 0; j < D.n; j++) { const id = D.ids[j], ar = A[id]; if (!ar || ar.id !== id) { listed = false; break; } }
        if (listed) for (let j = 0; j < D.n; j++) one(D.ids[j]);
        else for (let i = 0; i < n; i++) one(i);
        if (D) { D.n = 0; D.all = false; }
        if (full) out.areas = d || [];
        else if (d) out.areasD = d;
        LA.areas = areas;
        dirtyAreas = false;
    }
    let g = { gameTime, gameOver: !!gameOver, winner, resigned: [...resignedTeams], teams: activeTeamIds,
        defeat: typeof _simLocalDefeat === 'string' ? _simLocalDefeat : '',
        // (The teams its win check found out: a host's roles follow them.)
        defeated: typeof _simDefeatedTeams !== 'undefined' ? _simDefeatedTeams : [],
        // (The population caps: made each tick in the simulation, from its
        // houses and their stats; the page's HUD reads them.)
        caps: typeof playerPopCaps !== 'undefined' ? Array.from(playerPopCaps) : null,
        // (Structures per player, for the HUD's building count.)
        builds: typeof structCountByOwner !== 'undefined' ? Array.from(structCountByOwner.subarray(0, Math.max(8, players.length))) : null,
        // (Research labs per player, all and built: the research queue's capacity.)
        labs: typeof structLabCount !== 'undefined' ? Array.from(structLabCount.subarray(0, Math.max(8, players.length))) : null,
        labsBuilt: typeof structLabBuilt !== 'undefined' ? Array.from(structLabBuilt.subarray(0, Math.max(8, players.length))) : null,
        pathBudget: pathfindBudgetByPlayer ? Array.from(pathfindBudgetByPlayer) : null,
        astarBudget: astarNodeBudgetRemainingByPlayer ? Array.from(astarNodeBudgetRemainingByPlayer) : null };
    let gs = JSON.stringify(g);
    if (gs !== _simStateLast.globals) { out.globals = g; _simStateLast.globals = gs; }
    if (!includeCells) return out;
    // Cells whose type or owner changed since the last frame.
    let L = _simStateLast, n = GRID_W * GRID_H;
    if (!L.cellTypes || L.w !== GRID_W || L.h !== GRID_H) { L.cellTypes = new Int16Array(n).fill(-1); L.cellOwners = new Int32Array(n).fill(-9); L.w = GRID_W; L.h = GRID_H; }
    // (From the cell columns, map.js cellType / cellOwner.)
    let cells = [];
    const ct = cellType, co = cellOwner, m = Math.min(n, ct.length, co.length);
    for (let i = 0; i < m; i++) {
        const a = ct[i], b = co[i];
        if (a !== L.cellTypes[i] || b !== L.cellOwners[i]) { L.cellTypes[i] = a; L.cellOwners[i] = b; cells.push(i, a, b); }
    }
    if (cells.length) out.cells = cells;
    return out;
}

// ---- structure details (the page's selected structures) ----
let _simWatchedStructures = [];
function simFrameWatchStructures(list) { _simWatchedStructures = Array.isArray(list) ? list.slice(0, 256) : []; }
function simFrameStructureDetails() {
    if (!_simWatchedStructures.length) return null;
    let out = [];
    for (let j = 0; j + 1 < _simWatchedStructures.length; j += 2) {
        let gx = _simWatchedStructures[j], gy = _simWatchedStructures[j + 1];
        let cell = grid[gy] && grid[gy][gx];
        let e = getTileEntityRef(gx, gy) || (cell && cellItemGet(cell));
        if (!e) continue;
        let d = { gx, gy };
        for (let k in e) {
            if (k[0] === '_' || SNAP_SKIP_KEYS.has(k)) continue;
            let v = _simPlain(e[k], 1);
            if (v !== undefined) d[k] = v;
        }
        out.push(d);
    }
    return out;
}

// ---- page side ----

const _pageTables = { s: null, p: null };
let _pageStructViews = [];      // by slot
let _pageProjViews = [];        // by slot

// Accessors of structure views over the table's columns.
const _pageStructGone = pageGoneRing();
function _pageStructCol(v, k) { let s = v._s; return s >= 0 ? _pageTables.s[k][s] : pageGoneGet(_pageStructGone, v, v._last, k); }
function _pageStructFlag(v, bit) { return (_pageStructCol(v, 'flags') & bit) !== 0; }
function _pageStructDetail(v, k) { let d = v._det; return d ? d[k] : undefined; }
function _pageNum(v, col) { let x = _pageStructCol(v, col); return x >= 0 ? x : undefined; }
const _PAGE_STRUCT_ACCESSORS = {
    _orderVisualTick: { get() { return _pageStructCol(this, 'orderTick'); } },
    x: { get() { return _pageStructCol(this, 'x'); } },
    y: { get() { return _pageStructCol(this, 'y'); } },
    gx: { get() { return _pageStructCol(this, 'gx'); } },
    gy: { get() { return _pageStructCol(this, 'gy'); } },
    // (Mines and drops have none, as in the simulation.)
    owner: { get() { let o = _pageStructCol(this, 'owner'); return o === -1 && this._kind >= 4 ? undefined : o; } },
    type: { get() { return _pageFrameStrings[_pageStructCol(this, 'type')] || undefined; } },
    unitType: { get() { return _pageFrameStrings[_pageStructCol(this, 'utype')] || undefined; } },
    // (Mines and drops have none either: a mine read as a structure of no
    // energy counted as destroyed, and left the selection as it was clicked.)
    energy: { get() { return this._kind >= 4 ? undefined : _pageStructCol(this, 'energy'); } },
    maxEnergy: { get() { return this._kind >= 4 ? undefined : _pageStructCol(this, 'maxEnergy'); } },
    spawnTimer: { get() { return _pageStructCol(this, 'spawnTimer'); } },
    spawnCooldown: { get() { return _pageStructCol(this, 'spawnCooldown'); } },
    stackingWorkDone: { get() { return _pageStructCol(this, 'stackWork'); } },
    stackingWorkRequired: { get() { return _pageStructCol(this, 'stackReq'); } },
    angle: { get() { return _pageStructCol(this, 'angle'); } },
    cd: { get() { return _pageStructCol(this, 'cd'); } },
    damage: { get() { return _pageStructCol(this, 'damage'); } },
    gold: { get() { return this._kind === 4 ? _pageStructCol(this, 'amount') : undefined; } },
    astar: { get() { return this._kind === 5 ? _pageStructCol(this, 'amount') : undefined; } },
    maxGold: { get() { return this._kind === 4 ? _pageStructCol(this, 'amountMax') : undefined; } },
    maxAstar: { get() { return this._kind === 5 ? _pageStructCol(this, 'amountMax') : undefined; } },
    level: { get() { return _pageNum(this, 'level'); } },
    effectiveLevel: { get() { return _pageNum(this, 'elevel'); } },
    stacks: { get() { return _pageNum(this, 'stacks'); } },
    manualStacks: { get() { return _pageNum(this, 'mstacks'); } },
    effectiveStacks: { get() { return _pageNum(this, 'estacks'); } },
    stackCount: { get() { return _pageNum(this, 'stackCount'); } },
    laserState: { get() { return _pageStructCol(this, 'laser'); } },
    attackFlash: { get() { return _pageStructCol(this, 'flash'); } },
    watchedByTeam: { get() { return _pageNum(this, 'watchedBy'); } },
    underConstruction: { get() { return _pageStructFlag(this, SIM_SF_UC); } },
    isUpgrading: { get() { return _pageStructFlag(this, SIM_SF_UPGRADING); } },
    markedForSalvage: { get() { return _pageStructFlag(this, SIM_SF_SALVAGE); } },
    isStacking: { get() { return _pageStructFlag(this, SIM_SF_STACKING); } },
    autoUpgradeEnabled: { get() { return _pageStructFlag(this, SIM_SF_AUTO_UPGRADE); } },
    autoStackEnabled: { get() { return _pageStructFlag(this, SIM_SF_AUTO_STACK); } },
    buildEnabled: { get() { return _pageStructFlag(this, SIM_SF_BUILD); } },
    queueEnabled: { get() { return _pageStructFlag(this, SIM_SF_QUEUE); } },
    autoResearchEnabled: { get() { return _pageStructFlag(this, SIM_SF_AUTO_RESEARCH); } },
    watched: { get() { let d = _pageStructDetail(this, 'watched'); return d !== undefined ? d : _pageStructFlag(this, SIM_SF_WATCHED) ? 1 : 0; } },
    burning: { get() { let d = _pageStructDetail(this, 'burning'); return d !== undefined ? d : _pageStructFlag(this, SIM_SF_BURNING) ? 1 : 0; } },
    poisoned: { get() { let d = _pageStructDetail(this, 'poisoned'); return d !== undefined ? d : _pageStructFlag(this, SIM_SF_POISONED) ? 1 : 0; } },
    frozen: { get() { let d = _pageStructDetail(this, 'frozen'); return d !== undefined ? d : _pageStructFlag(this, SIM_SF_FROZEN) ? 1 : 0; } },
    wet: { get() { let d = _pageStructDetail(this, 'wet'); return d !== undefined ? d : _pageStructFlag(this, SIM_SF_WET) ? 1 : 0; } },
    sandy: { get() { let d = _pageStructDetail(this, 'sandy'); return d !== undefined ? d : _pageStructFlag(this, SIM_SF_SANDY) ? 1 : 0; } },
    rallyX: { get() { return _pageStructFlag(this, SIM_SF_RALLY) ? _pageStructCol(this, 'rallyX') : undefined; } },
    rallyY: { get() { return _pageStructFlag(this, SIM_SF_RALLY) ? _pageStructCol(this, 'rallyY') : undefined; } },
    rallyTargetUnitId: { get() { if (this._kind === 0) return null; const id = _pageStructCol(this, 'rallyTargetId'); return id >= 0 ? id : null; } },
    // (A tower's preferred target (tower.js preferredTargetSpec): tx its kind, ty a structure's tile, rallyTargetId a unit's id.)
    preferredTargetSpec: { get() {
        if (this._kind !== 0) return null;
        const k = Math.round(_pageStructCol(this, 'tx'));
        if (!(k > 0) || typeof TOWER_TARGET_KINDS === 'undefined' || !TOWER_TARGET_KINDS[k]) return null;
        if (k === 1) { const id = _pageStructCol(this, 'rallyTargetId'); return id >= 0 ? { type: 'unit', id } : null; }
        const v = Math.round(_pageStructCol(this, 'ty'));
        return { type: TOWER_TARGET_KINDS[k], gx: v % GRID_W, gy: Math.floor(v / GRID_W) };
    } },
    attackTarget: { get() {
        if (!_pageStructFlag(this, SIM_SF_ATTACK_TARGET)) return null;
        let t = this._at || (this._at = { x: 0, y: 0 }); t.x = _pageStructCol(this, 'tx'); t.y = _pageStructCol(this, 'ty'); return t;
    } },
    // The selected structure's own queue; else as many entries as queued,
    // of the first entry's type.
    spawnQueue: { get() {
        let d = _pageStructDetail(this, 'spawnQueue');
        if (Array.isArray(d)) return d;
        let n = _pageStructCol(this, 'qlen'), t = _pageStructCol(this, 'qtype');
        let q = this._q;
        if (!q || q.length !== n || this._qt !== t) {
            let entry = { unitType: _pageFrameStrings[t] || this.unitType };
            q = this._q = new Array(n).fill(entry); this._qt = t;
        }
        return q;
    } },
    researchTask: { get() {
        let d = _pageStructDetail(this, 'researchTask');
        if (d !== undefined) return d;
        if (!_pageStructFlag(this, SIM_SF_RESEARCH_TASK)) return null;
        let t = this._rt || (this._rt = {}); t.workDone = _pageStructCol(this, 'resDone'); t.workRequired = _pageStructCol(this, 'resReq'); return t;
    } },
    isResearching: { get() { return _pageStructFlag(this, SIM_SF_RESEARCHING); } },
    connectedLasers: { get() {
        let out = this._links || (this._links = []);
        out.length = 0;
        if (this._s < 0) return out;
        for (let k = 0; k < 4; k++) { let s = _pageTables.s['l' + k][this._s]; if (s >= 0 && _pageStructViews[s]) out.push(_pageStructViews[s]); }
        return out;
    } },
    baseStats: { get() { return _pageStructDetail(this, 'baseStats') || BASE_CARD_TYPES[this.type] || {}; } },
    // (A building's stats: this page's own tables for its owner, type and
    // levels, as the simulation's objects read theirs (data_state.js
    // _sThingStatEntryCompute; boosts and research follow the tables). The
    // stand-in had no range, cooldown or damage: towers showed 0a.)
    currentStats: { get() { return _pageStructDetail(this, 'currentStats') || this._statsOf('base'); } },
    preComputed: { get() { return _pageStructDetail(this, 'preComputed') || this._statsOf('base'); } },
    preComputedBase: { get() { return _pageStructDetail(this, 'preComputedBase') || this._statsOf('base'); } },
    preComputedEffective: { get() { return _pageStructDetail(this, 'preComputedEffective') || this._statsOf('effective'); } },
    basePreComputed: { get() { return _pageStructDetail(this, 'basePreComputed') || this._statsOf('base'); } },
    _statsOf: { value(which) {
        if (this._kind <= 3 && typeof _sThingStatEntryCompute === 'function') {
            try { const st = _sThingStatEntryCompute(this, which); if (st) return st; } catch { }
        }
        return this._statsFallback();
    } },
    _statsFallback: { value() {
        let st = this._fst || (this._fst = {});
        st.maxEnergy = this.maxEnergy; st.visionRangeArea = _pageStructCol(this, 'vision'); st.visionRange = st.visionRangeArea;
        return st;
    } },
    _labelText: { value() { return simLabelText(_pageStructCol(this, 'label')); } },
    _frameView: { value: true },
    _structView: { value: true }
};
// View prototypes per class (their methods, instanceof), made on first use.
const _pageStructProtos = new Map();
function _pageStructProto(kind, type) {
    let Cls = kind === 0 ? Tower : kind === 1 ? Barrack : kind === 2 ? _snapSpawnerClass(type) : null;
    let key = Cls || Object;
    let proto = _pageStructProtos.get(key);
    if (!proto) {
        proto = Object.create(Cls ? Cls.prototype : Object.prototype, _PAGE_STRUCT_ACCESSORS);
        _pageStructProtos.set(key, proto);
    }
    return proto;
}
function _pageNewStructView(kind, type, s, serial) {
    let v = Object.create(_pageStructProto(kind, type));
    v._s = s; v._serial = serial; v._kind = kind; v.dead = false; v._last = -1; v._det = null;
    return v;
}
let _PAGE_STRUCT_GONE_KEYS = null;
function _pageFreezeStruct(v) {
    let F = _pageTables.s, s = v._s, r = -1;
    if (F && s >= 0) {
        if (!_PAGE_STRUCT_GONE_KEYS) _PAGE_STRUCT_GONE_KEYS = [...SIM_STRUCT_SPEC.f32, ...SIM_STRUCT_SPEC.i32, ...SIM_STRUCT_SPEC.i16, ...SIM_STRUCT_SPEC.u8];
        r = pageGonePut(_pageStructGone, F, _PAGE_STRUCT_GONE_KEYS, s, v);
        // (Gone: no energy left, whatever its last frame said.)
        if (_pageStructGone.cols.energy) _pageStructGone.cols.energy[r] = 0;
    }
    v._last = r; v._s = -1; v.dead = true;
}

// A structure view's page list (towers, barracks, ...; cell items have none:
// the grid and the tile index hold them), its place there in v._pli.
function _pageStructList(kind) {
    return kind === 0 ? towers : kind === 1 ? barracks : kind === 2 ? collectorSpawners : kind === 4 ? goldMines : kind === 5 ? astarMines : null;
}
// (The lists' membership versions: caches of them are kept by these, the
// list itself staying the same array.)
function _pageStructListVersion(v) {
    const kind = v._kind;
    if (kind === 0) towerJoinedOrLeft(v);
    else if (kind === 1) barracksChanged();
    else if (kind === 2) collectorSpawnersVersion++;
}
function _pageStructListAdd(v) { const L = _pageStructList(v._kind); if (L) { v._pli = L.length; L.push(v); _pageStructListVersion(v); } }
function _pageStructListRemove(v) {
    const L = _pageStructList(v._kind);
    if (!L) return;
    _pageStructListVersion(v);
    let i = v._pli;
    if (!(i >= 0 && i < L.length && L[i] === v)) i = L.indexOf(v);
    v._pli = -1;
    if (i < 0) return;
    const last = L.pop();
    if (last !== v) { L[i] = last; last._pli = i; }
}
// A view onto its tile (the cell's item, the tile index), and off it.
function _pageStructPlace(v) {
    const kind = v._kind, gx = v.gx, gy = v.gy;
    setTileEntity(gx, gy, _snapTileTypeOf(SIM_STRUCT_KINDS[kind], v), v);
}
function _pageStructUnplace(v) {
    const gx = v.gx, gy = v.gy;
    clearTileEntity(gx, gy, v);
}
// (Probes: how membership changes were applied.)
const pageStructStats = { full: 0, inc: 0, changes: 0, fullWhy: '' };
// (Per slot, whether a live view holds it and its serial: the membership
// pass reads these, not the views.)
let _pageViewHas = new Uint8Array(0), _pageViewSer = new Int32Array(0);
function _pageViewSlot(s, v) {
    if (s >= _pageViewHas.length) {
        const n = Math.ceil((s + 1) * 1.25) + 64, h = new Uint8Array(n), r = new Int32Array(n);
        h.set(_pageViewHas); r.set(_pageViewSer); _pageViewHas = h; _pageViewSer = r;
    }
    _pageStructViews[s] = v;
    _pageViewHas[s] = v && !v.dead ? 1 : 0; _pageViewSer[s] = v ? v._serial | 0 : 0;
}

// The structures of a new frame: views, lists and the tile index when the
// membership changed; label sprites of structures whose label changed.
// A membership change (a building placed or gone: every tick of a build
// burst or a battle) is applied by slot, O(changes) besides a typed pass
// over the table: the views, lists, tile index and drawn tiles of the slots
// whose structure changed. Everything is made anew only for the first frame,
// a new grid, or a change of most of the table.
let _pageGoneSlots = new Int32Array(256);
// A table's list of changed slots, each once, ascending (_pageChgN of them).
let _pageChgSorted = new Int32Array(256), _pageChgSeen = new Uint32Array(0), _pageChgStamp = 0, _pageChgN = 0;
function _pageStructChgSlots(L, F) {
    const cap = Math.max(F.cap, _pageStructViews.length);
    if (_pageChgSeen.length < cap) _pageChgSeen = new Uint32Array(Math.ceil(cap * 1.25));
    if (_pageChgSorted.length < L.length) _pageChgSorted = new Int32Array(L.length * 2);
    const seen = _pageChgSeen, st = _pageChgStamp = (_pageChgStamp + 1) >>> 0 || (seen.fill(0), 1), out = _pageChgSorted;
    let k = 0;
    for (let i = 0; i < L.length; i++) { const s = L[i]; if (s >= 0 && s < seen.length && seen[s] !== st) { seen[s] = st; out[k++] = s; } }
    _pageChgN = k;
    out.subarray(0, k).sort();
    return out;
}
function pageApplyStructures(table, c) {
    let F = simTableViews(SIM_STRUCT_SPEC, table.buf, table.cap, table.off || 0);
    F.n = table.n;
    // (Turret angles live, not as the table was copied: sim_presentation.js
    // _simPresentAngles. angleRev moves when any turned.)
    if (table.angles && table.angles.length >= F.cap) { F.angle = table.angles; F.angleRev = table.angleRev || null; }
    let old = _pageTables.s;
    let changed = table.mver !== c.structMver || !old;
    let relabel = [];
    // (The slots this table changed since the one applied last, when the presentation's list chains on to it
    // (presentation_worker.js structChg*, sim_presentation.js _simPresentStructureChanges): the membership and label
    // passes look at those only, in slot order. A pass over every slot was ~0.7 ms a table at 40k structures.)
    const CL = old && table.chg && table.sstream !== undefined && table.sstream === c.structStream && table.sseqFrom === c.structSseq ? _pageStructChgSlots(table.chg, F) : null;
    c.structStream = table.sstream; c.structSseq = table.sseq;
    if (changed && old && c.structGrid === grid) {
        // Which slots hold which structure now: by each slot's alive byte, not
        // the order list (the metadata cycle rewrites that in place over many
        // ticks: a frame copied meanwhile missed some structures and listed
        // others twice, and their views were made anew frame after frame).
        const n = Math.max(F.n, old.n, _pageStructViews.length), live = Math.min(F.n, F.cap);
        if (_pageViewHas.length < n) _pageViewSlot(n - 1, _pageStructViews[n - 1] || null);
        const H = _pageViewHas, SER = _pageViewSer, alive = F.alive, serial = F.serial;
        let gone = null, added = null;
        for (let i = 0, m = CL ? _pageChgN : n; i < m; i++) {
            const s = CL ? CL[i] : i;
            if (s >= n) continue;
            const has = H[s] === 1, now = s < live && alive[s] === 1;
            if (!has && !now) continue;
            const same = has && now && SER[s] === serial[s];
            if (same) continue;
            if (has) (gone ||= []).push(_pageStructViews[s]);
            if (now) (added ||= []).push(s);
        }
        const nGone = gone ? gone.length : 0, nAdded = added ? added.length : 0;
        pageStructStats.last = [nGone, nAdded, live];
        if (nGone + nAdded <= Math.max(256, live >> 2)) {
            pageStructStats.inc++; pageStructStats.changes += nGone + nAdded;
            // (Off their tiles while their last frame is still the table: a
            // reused slot's view reads the new one.)
            // (The detail split's index of them by the same changes: renderer.js structSpatialPatch.)
            const goneSlots = _pageGoneSlots.length >= nGone ? _pageGoneSlots : (_pageGoneSlots = new Int32Array(nGone * 2));
            if (gone) for (let i = 0; i < nGone; i++) goneSlots[i] = gone[i]._s;
            if (typeof structSpatialPatch === 'function') structSpatialPatch(F, goneSlots, nGone, added, nAdded, c.structMver, table.mver);
            if (gone) for (const v of gone) {
                const s = v._s;
                // (A selected one leaves the selection's slot index: hud.js selectionStructGone.)
                if (typeof selectionStructGone === 'function') selectionStructGone(v, s);
                _pageFreezeStruct(v);
                _pageStructUnplace(v);
                _pageStructListRemove(v);
                if (s >= 0 && _pageStructViews[s] === v) _pageViewSlot(s, null);
                _markCombinedBgTileDirty(v.gx, v.gy, 0, false);
                if (typeof minimapStaticTileChanged === 'function') minimapStaticTileChanged(v.gx, v.gy);
            }
            _pageTables.s = F;
            if (added) for (const s of added) {
                const v = _pageNewStructView(F.kind[s], _pageFrameStrings[F.type[s]], s, serial[s]);
                _pageViewSlot(s, v);
                relabel.push(v);
                _pageStructListAdd(v);
                _pageStructPlace(v);
                _markCombinedBgTileDirty(v.gx, v.gy, 0, false);
                if (typeof minimapStaticTileChanged === 'function') minimapStaticTileChanged(v.gx, v.gy);
            }
            if (typeof selectionStructGoneDone === 'function') selectionStructGoneDone();
            c.structMver = table.mver;
            c.structViews = null;
            if (nGone + nAdded) _simClientStructuresChanged();
            changed = false;
        }
    }
    if (changed) {
        pageStructStats.full++; pageStructStats.fullWhy = !old ? 'first' : c.structGrid !== grid ? 'grid' : 'many';
        let lists = [[], [], [], [], [], []], seen = new Set(), replaced = [];
        for (let s = 0, live = Math.min(F.n, F.cap); s < live; s++) {
            if (F.alive[s] !== 1) continue;
            let kind = F.kind[s], v = _pageStructViews[s];
            if (!v || v._serial !== F.serial[s] || v.dead) {
                if (v && !v.dead) replaced.push(v);
                v = _pageNewStructView(kind, _pageFrameStrings[F.type[s]], s, F.serial[s]);
                _pageStructViews[s] = v;
                relabel.push(v);
            }
            seen.add(v);
            v._pli = lists[kind].length;
            lists[kind].push(v);
        }
        for (let v of replaced) _pageFreezeStruct(v);
        for (let s = 0; s < _pageStructViews.length; s++) { let v = _pageStructViews[s]; if (v && !seen.has(v)) { if (!v.dead) _pageFreezeStruct(v); _pageStructViews[s] = null; } }
        // (The slots' typed mirror, whole.)
        _pageViewHas.fill(0); _pageViewSer.fill(0);
        for (let s = _pageStructViews.length - 1; s >= 0; s--) if (_pageStructViews[s]) _pageViewSlot(s, _pageStructViews[s]);
        c.structViews = null;
        c.structMver = table.mver;
        c.structGrid = grid;
        _pageTables.s = F;
        structListsSetView([lists[0], lists[1], lists[2], lists[4], lists[5]]);
        // The tile index and the cells' items.
        initTileEntityLookup();
        for (let kind = 0; kind <= 5; kind++) {
            let list = SIM_STRUCT_KINDS[kind];
            for (let v of lists[kind]) {
                let row = grid[v.gy];
                setTileEntity(v.gx, v.gy, _snapTileTypeOf(list, v), v);
            }
        }
        if (typeof recalculateLaserConnections === 'function') { /* links come from the frame */ }
        _simClientMapChanged();
    } else {
        _pageTables.s = F;
    }
    // Labels: where the code changed.
    if (old && !changed) {
        let n = Math.min(F.n, old.n), a = F.label, b = old.label;
        if (CL) { for (let i = 0; i < _pageChgN; i++) { const s = CL[i]; if (s < n && a[s] !== b[s] && F.alive[s] && _pageStructViews[s]) relabel.push(_pageStructViews[s]); } }
        else for (let s = 0; s < n; s++) if (a[s] !== b[s] && F.alive[s] && _pageStructViews[s]) relabel.push(_pageStructViews[s]);
    } else if (old) {
        let n = Math.min(F.n, old.n);
        for (let s = 0; s < n; s++) { let v = _pageStructViews[s]; if (v && F.label[s] !== old.label[s] && !relabel.includes(v)) relabel.push(v); }
    }
    if (typeof updateItemTextCache === 'function') for (let v of relabel) if (v._kind <= 3) updateItemTextCache(v);
    return old;
}

// Projectiles: views by slot (stable for a projectile's flight).
const _PAGE_PROJ_ACCESSORS = {
    x: { get() { return this._ox !== undefined ? this._ox : _pageProjCol(this, 'x'); }, set(v) { this._ox = v === _pageProjCol(this, 'x') ? undefined : v; } },
    y: { get() { return this._oy !== undefined ? this._oy : _pageProjCol(this, 'y'); }, set(v) { this._oy = v === _pageProjCol(this, 'y') ? undefined : v; } },
    prevX: { get() { return _pageProjCol(this, 'px'); }, set(v) { } },
    prevY: { get() { return _pageProjCol(this, 'py'); }, set(v) { } },
    vx: { get() { return _pageProjCol(this, 'vx'); } },
    vy: { get() { return _pageProjCol(this, 'vy'); } },
    startX: { get() { return _pageProjCol(this, 'sx'); } },
    startY: { get() { return _pageProjCol(this, 'sy'); } },
    aimDist: { get() { return _pageProjCol(this, 'aim'); } },
    life: { get() { return _pageProjCol(this, 'life'); } },
    type: { get() { return _pageFrameStrings[_pageProjCol(this, 'type')] || undefined; } },
    sourceOwner: { get() { return _pageProjCol(this, 'owner'); } },
    _frameView: { value: true }
};
function _pageProjCol(v, k) { let s = v._s; return s >= 0 ? _pageTables.p[k][s] : (v._last ? v._last[k] : 0); }
// (The 2D renderer draws each.)
const _PAGE_PROJ_BASE = {
    draw(ctx) {
        ctx.fillStyle = BASE_CARD_TYPES[this.type] ? BASE_CARD_TYPES[this.type].color : '#fff';
        ctx.beginPath(); ctx.arc(this.x, this.y, 4, 0, 6.28); ctx.fill();
    }
};
let _pageProjProto = null;
function pageApplyProjectiles(table, c, shown) {
    let F = simTableViews(SIM_PROJ_SPEC, table.buf, table.cap);
    F.n = table.n;
    let old = _pageTables.p;
    // Continuing flights start where they are drawn.
    if (old && shown < 1) {
        let n = Math.min(F.n, old.n);
        for (let s = 0; s < n; s++) {
            if (!F.alive[s] || F.serial[s] !== old.serial[s]) continue;
            F.px[s] = old.px[s] + (old.x[s] - old.px[s]) * shown;
            F.py[s] = old.py[s] + (old.y[s] - old.py[s]) * shown;
        }
    }
    if (!_pageProjProto) _pageProjProto = Object.create(_PAGE_PROJ_BASE, _PAGE_PROJ_ACCESSORS);
    if (table.mver !== c.projMver || !old) {
        let list = new Array(table.count);
        for (let k = 0; k < table.count; k++) {
            let s = F.order[k], v = _pageProjViews[s];
            if (!v || v._serial !== F.serial[s]) { v = Object.create(_pageProjProto); v._s = s; v._serial = F.serial[s]; v._last = null; _pageProjViews[s] = v; }
            list[k] = v;
        }
        projectiles = list;
        c.projMver = table.mver;
    }
    _pageTables.p = F;
    return old;
}

// Players, globals and changed cells.
function _pageResolveRefs(v) {
    if (v === null || typeof v !== 'object') return v;
    if (v.__ref) return v.__ref[0] === 'u' ? (_pageUnitsById.get(v.__ref[1]) || null) : _simClientResolve(v.__ref);
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = _pageResolveRefs(v[i]); return v; }
    for (let k in v) v[k] = _pageResolveRefs(v[k]);
    return v;
}
const _pageLvChanged = [], _PAGE_LV_ALL = new Array(33).fill('');
function _pageBoostSig(p) { try { return JSON.stringify([p.boosts || null, p.boostOn || null]); } catch { return ''; } }
// A boost change as the simulation applies it (data_dynamic.js setPlayerThingBoost / boostTick: rebuildPlayerThingBoost
// of each thing whose steps changed, or of every boosted thing of a resource that went on or off), not the player's
// whole table (24-46 ms of the page at each boost click of a 300k battle). false: rebuild whole (no earlier state).
function _pageBoostRebuild(pid, oldSig, p) {
    if (!oldSig || typeof rebuildPlayerThingBoost !== 'function') return false;
    let ob, oo;
    try { [ob, oo] = JSON.parse(oldSig); } catch { return false; }
    ob = ob || {}; oo = oo || {};
    const nb = p.boosts || {}, no = p.boostOn || {}, ids = new Set();
    for (const id of new Set([...Object.keys(ob), ...Object.keys(nb)])) {
        const a = ob[id] || [0, 0], c = nb[id] || [0, 0];
        if ((a[0] || 0) !== (c[0] || 0) || (a[1] || 0) !== (c[1] || 0)) ids.add(id);
    }
    for (const [res, w] of [['energy', 0], ['astar', 1]]) {
        if ((oo[res] === false) === (no[res] === false)) continue;
        for (const id of new Set([...Object.keys(ob), ...Object.keys(nb)])) if ((ob[id] && ob[id][w] > 0) || (nb[id] && nb[id][w] > 0)) ids.add(id);
    }
    for (const id of [...ids].sort()) { const cut = id.indexOf(':'); if (cut > 0) rebuildPlayerThingBoost(pid, id.slice(0, cut), id.slice(cut + 1)); }
    return true;
}
function pageApplyState(st) {
    if (!st) return;
    if (typeof st.upkeep === 'string' && typeof _upKeepRateByPlayer !== 'undefined') { try { _upKeepRateByPlayer = JSON.parse(st.upkeep); } catch { } }
    if (st.players) {
        // (What the stat tables follow: each player's boosts, compared after the apply, and the research levels that
        // changed: the patch's keys (simFrameEncodeState), a whole object compared only when one is sent whole. A copy
        // of every player's levels and a pass over all of them each tick was ~0.4 ms of a tick in a battle.)
        const before = players.map(p => p && typeof p === 'object' ? { boost: _pageBoostSig(p) } : null);
        const lvChanged = _pageLvChanged; lvChanged.length = st.players.length;
        for (let i = 0; i < st.players.length; i++) {
            let raw = st.players[i], same = raw && raw.__same;
            if (same) delete raw.__same;
            let p = _pageResolveRefs(raw);
            // (The deltas of the research queue and levels: simFrameEncodeState.)
            const cur = players[i] && typeof players[i] === 'object' ? players[i] : null;
            const q = p && p.researchQueue;
            if (q && q.__qd) {
                const old = cur && Array.isArray(cur.researchQueue) ? cur.researchQueue : [];
                const nq = old.slice(q.__qd[0], q.__qd[0] + q.__qd[1]);
                const np = q.np, W = _SIM_TASK_NUMS.length;
                if (np) for (let a = 0; a + W < np.length + 1; a += W + 1) {
                    const t = nq[np[a]];
                    if (t && typeof t === 'object') for (let w = 0; w < W; w++) { const key = _SIM_TASK_NUMS[w], v = np[a + 1 + w]; if (!(v !== v && t[key] === undefined)) t[key] = v; }
                }
                p.researchQueue = nq.concat(q.tail);
            } else if (q && q.__qr) {
                // (Runs of the last queue, start -1 the next of tail: _simQueueRuns.)
                const old = cur && Array.isArray(cur.researchQueue) ? cur.researchQueue : [];
                const nq = [], runs = q.__qr, tail = q.tail || [];
                let ti = 0;
                for (let a = 0; a + 1 < runs.length; a += 2) {
                    const start = runs[a], len = runs[a + 1];
                    for (let b = 0; b < len; b++) nq.push(start < 0 ? tail[ti++] : old[start + b]);
                }
                const np = q.np, W = _SIM_TASK_NUMS.length;
                if (np) for (let a = 0; a + W < np.length + 1; a += W + 1) {
                    const t = nq[np[a]];
                    if (t && typeof t === 'object') for (let w = 0; w < W; w++) { const key = _SIM_TASK_NUMS[w], v = np[a + 1 + w]; if (!(v !== v && t[key] === undefined)) t[key] = v; }
                }
                p.researchQueue = nq;
            }
            lvChanged[i] = null;
            if (p && p.researchLevels && typeof p.researchLevels === 'object') {
                const lv = p.researchLevels, was = (cur && cur.researchLevels) || {}, ch = [];
                if (lv.__lvp) {
                    for (const k in lv.__lvp) if (lv.__lvp[k] !== was[k]) ch.push(k);
                    for (const k of lv.__lvd) if (k in was) ch.push(k);
                } else {
                    for (const k in lv) if (lv[k] !== was[k]) ch.push(k);
                    for (const k in was) if (!(k in lv)) ch.push(k);
                }
                lvChanged[i] = ch;
            }
            // (Levels dropped whole (a restore): the whole table again.)
            else if (p && cur && cur.researchLevels && !('researchLevels' in p) && !(same && same.includes('researchLevels'))) lvChanged[i] = _PAGE_LV_ALL;
            if (p) for (const key of _SIM_FLAT_KEYS) {
                const lv = p[key];
                if (!lv || !lv.__lvp) continue;
                const next = Object.assign({}, cur && cur[key], lv.__lvp);
                for (const k of lv.__lvd) delete next[k];
                p[key] = next;
            }
            if (players[i] && typeof players[i] === 'object') {
                for (let k of Object.keys(players[i])) if (k[0] !== '_' && !(k in p) && !(same && same.includes(k))) delete players[i][k];
                Object.assign(players[i], p);
            } else players[i] = p;
        }
        players.length = st.players.length;
        // Stat tables follow research: a finished research level remakes
        // that one stat's rows (rebuildPrecomputedStatsMapPlayerThingStat, as
        // the simulation does at the completion); boosts, a new player or a
        // big change (a restore) the player's whole table. (The whole table
        // at every level was ~3.5 of 26 s of the page in a research-heavy
        // 1M-unit match.)
        if (typeof rebuildPrecomputedStatsMapPlayer === 'function') for (let pid = 0; pid < players.length; pid++) {
            const p = players[pid], b = before[pid];
            if (!p || typeof p !== 'object') continue;
            if (!b || b.boost !== _pageBoostSig(p)) { if (!_pageBoostRebuild(pid, b && b.boost, p)) rebuildPrecomputedStatsMapPlayer(pid); continue; }
            const changed = lvChanged[pid];
            if (!changed || !changed.length) continue;
            if (changed.length > 32) { rebuildPrecomputedStatsMapPlayer(pid); continue; }
            for (const id of changed) {
                const a = id.indexOf(':'), z = id.lastIndexOf(':');
                if (a > 0 && z > a) rebuildPrecomputedStatsMapPlayerThingStat(pid, id.slice(0, a), id.slice(a + 1, z), id.slice(z + 1));
            }
        }
    }
    let g = st.globals;
    if (g) {
        gameTime = g.gameTime;
        gameOver = g.gameOver;
        // The simulation's win check found this player defeated: spectate.
        // (Automatic: a repair there that shows the team alive undoes it.)
        if (g.defeat && !localDefeated && !g.gameOver && typeof enterSpectateMode === 'function') enterSpectateMode(g.defeat, { auto: true });
        else if (!g.defeat && localDefeated && typeof reviewLocalDefeat === 'function') reviewLocalDefeat(true);
        if (Array.isArray(g.defeated) && g.defeated.length && typeof noteTeamsDefeated === 'function') noteTeamsDefeated(g.defeated);
        winner = g.winner;
        resignedTeams = new Set(g.resigned || []);
        if (Array.isArray(g.teams) && g.teams.length) activeTeamIds = g.teams;
        if (Array.isArray(g.caps) && typeof playerPopCaps !== 'undefined') for (let i = 0; i < g.caps.length; i++) playerPopCaps[i] = g.caps[i];
        if (Array.isArray(g.builds) && typeof structCountByOwner !== 'undefined') for (let i = 0; i < g.builds.length && i < structCountByOwner.length; i++) structCountByOwner[i] = g.builds[i];
        if (Array.isArray(g.labs) && typeof structLabCount !== 'undefined') for (let i = 0; i < g.labs.length && i < 64; i++) structLabCount[i] = g.labs[i];
        if (Array.isArray(g.labsBuilt) && typeof structLabBuilt !== 'undefined') for (let i = 0; i < g.labsBuilt.length && i < 64; i++) structLabBuilt[i] = g.labsBuilt[i];
        if (g.pathBudget) for (let i = 0; i < g.pathBudget.length; i++) pathfindBudgetByPlayer[i] = g.pathBudget[i];
        if (g.astarBudget) for (let i = 0; i < g.astarBudget.length; i++) astarNodeBudgetRemainingByPlayer[i] = g.astarBudget[i];
    }
    // (Only when the areas changed: see simFrameEncodeState.)
    if (st.areas) {
        let now = new Map(st.areas.map(e => [e[0], e]));
        for (let ar of (areas || [])) {
            if (!ar) continue;
            let e = now.get(ar.id), active = !!(e && e[1]), level = e ? e[2] : 0;
            if (ar.active !== active || (ar.multiplierLevel || 0) !== level) {
                ar.active = active; ar.multiplierLevel = level; dirtyAreas = true;
                if (typeof _markCombinedBgAreaDirty === 'function') _markCombinedBgAreaDirty(ar.id, 1);
            }
        }
    }
    // (The areas that changed since the last frame.)
    if (st.areasD && areas) {
        for (const e of st.areasD) {
            let ar = areas[e[0]];
            if (!ar || ar.id !== e[0]) ar = areas.find(a => a && a.id === e[0]);
            if (!ar) continue;
            const active = !!e[1], level = e[2];
            if (ar.active !== active || (ar.multiplierLevel || 0) !== level) {
                ar.active = active; ar.multiplierLevel = level; dirtyAreas = true;
                if (typeof _markCombinedBgAreaDirty === 'function') _markCombinedBgAreaDirty(ar.id, 1);
            }
        }
    }
    if (st.cells) {
        let redrawn = 0;
        for (let j = 0; j + 2 < st.cells.length; j += 3) {
            let idx = st.cells[j], row = grid[Math.floor(idx / GRID_W)];
            if (!row) continue;
            let cell = row[idx % GRID_W], type = st.cells[j + 1], owner = st.cells[j + 2];
            // (Its piece of the cached background again: a wall or a mine
            // that became floor, a tile that changed hands. The flag below
            // alone redraws nothing: a mined-out mine kept its rock.)
            if (cellType[(cell) - 1] !== type || cellOwner[(cell) - 1] !== owner) {
                ++redrawn;
                if (redrawn <= 256) {
                    if (typeof _markCombinedBgTileDirty === 'function') _markCombinedBgTileDirty(idx % GRID_W, Math.floor(idx / GRID_W), 0, cellType[(cell) - 1] !== type);
                    // (The tile indexes follow the tile, by the journal.)
                    noteTileEntityChanged(idx % GRID_W, Math.floor(idx / GRID_W));
                } else if (redrawn === 257 && typeof _markCombinedBgFullDirty === 'function') _markCombinedBgFullDirty();
            }
            // (Void comes once, with the map: the static void layers made again.)
            if ((cellType[(cell) - 1] === TYPE_VOID) !== (type === TYPE_VOID)) mapVoidVersion++;
            cellType[(cell) - 1] = type; cellOwner[(cell) - 1] = owner;
        }
        if (redrawn) {
            _tileEntityVersion++;
            // (Many tiles: every index made anew, the whole map drawn again.)
            if (redrawn > 256) { if (typeof tileEntityIndexesReset === 'function') tileEntityIndexesReset(); _simClientMapChanged(); }
            else _simClientStructuresChanged();
        }
    }
}

function pageApplyStructureDetails(details, c) {
    for (let v of c.detailedStructs || []) {
        v._det = null;
        for (let k of v._detKeys || []) delete v[k];
        v._detKeys = null;
    }
    c.detailedStructs = [];
    if (!details) return;
    for (let d of details) {
        let cell = grid[d.gy] && grid[d.gy][d.gx];
        let v = getTileEntityRef(d.gx, d.gy) || (cell && cellItemGet(cell));
        if (!v || !v._structView) continue;
        _pageResolveRefs(d);
        v._det = d;
        // Fields views have no accessor for: set on it while selected.
        let keys = [];
        for (let k in d) if (!(k in _PAGE_STRUCT_ACCESSORS) && k !== 'gx' && k !== 'gy' && !(k in v && !Object.prototype.hasOwnProperty.call(v, k) && typeof v[k] === 'function')) { v[k] = d[k]; keys.push(k); }
        v._detKeys = keys;
        c.detailedStructs.push(v);
    }
}

function pageResetWorldTables(c) {
    if (_pageTables.s) for (let v of _pageStructViews) if (v && !v.dead) _pageFreezeStruct(v);
    _pageStructViews = []; _pageProjViews = [];
    _pageViewHas.fill(0); _pageViewSer.fill(0);
    let bufs = [];
    if (_pageTables.s) bufs.push(_pageTables.s.buf);
    if (_pageTables.p) bufs.push(_pageTables.p.buf);
    _pageTables.s = null; _pageTables.p = null;
    // (The structure lists the table's views again: the page's own world.)
    if (typeof structListsSetView === 'function') structListsSetView(null);
    if (c) { c.structViews = []; c.structMver = -1; c.projMver = -1; c.detailedStructs = []; }
    return bufs;
}
