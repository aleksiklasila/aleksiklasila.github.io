"use strict";
// ============================================================
// SIMULATION FRAMES (worker -> page, units)
//
// Each tick the simulation worker writes what the page needs of every unit
// into one buffer: typed-array columns indexed by the unit's render
// slot (stable while the unit lives, reused after it dies), plus the unit
// list's order as slots. With isolation the buffer is shared with helpers
// and the page; otherwise it is transferred. The page owns an immutable
// frame until it hands it back. Helpers finish writing before publication.
// Core fields come directly from authoritative unit columns; reference and
// UI fields are gathered on the simulation thread. No per-unit messages.
//
// Strings (unit and worker types, worker states, attack styles) travel as
// codes; each frame lists the codes it introduces.
//
// The page sees units as PageUnit views: objects bound to a slot whose
// fields read the current frame, so page code (drawing, selection, input,
// panels) reads them as it reads units. Fields a frame does not carry
// (paths, targets, full stats) come in detail records for the units the
// page watches (the selection): see simFrameDetail.
// ============================================================

const SIM_FRAME_F32 = ['x', 'y', 'px', 'py', 'vx', 'vy', 'energy', 'maxEnergy', 'tx', 'ty', 'facing', 'amount', 'phase', 'prate',
    'light', 'sig', 'r', 'cargo'];
const SIM_FRAME_I32 = ['id', 'flags', 'orderDest', 'orderTick'];
const SIM_FRAME_I16 = ['owner', 'watchedBy', 'level', 'blevel', 'type', 'wtype', 'wstate', 'style'];
// (vision: whole area steps, data_static.js areaSteps.)
const SIM_FRAME_U8 = ['mode', 'status', 'flash', 'cmd', 'vision'];
// Bytes per slot: the columns, and the order entry (int32).
// (Rounded up to 4: what follows a frame in its buffer (index, change marks) is read as 4-byte arrays.)
const SIM_FRAME_SLOT_BYTES = Math.ceil((4 * (SIM_FRAME_F32.length + SIM_FRAME_I32.length + 1) + 2 * SIM_FRAME_I16.length + SIM_FRAME_U8.length) / 4) * 4;

// flags
const SIM_UF_FLYING = 1, SIM_UF_SNAKE = 2, SIM_UF_WORKER = 4, SIM_UF_HOLD = 8, SIM_UF_BURNING = 16, SIM_UF_POISONED = 32,
    SIM_UF_FROZEN = 64, SIM_UF_WET = 128, SIM_UF_SANDY = 256, SIM_UF_WATCHED = 512, SIM_UF_HIDDEN = 1024, SIM_UF_ENERGY_BLOCKED = 2048,
    SIM_UF_RESEARCH_MATERIAL = 4096, SIM_UF_TRANSFER = 8192, SIM_UF_ATTACK_TARGET = 16384, SIM_UF_KING = 32768,
    // (Team + history: drawn where it was last seen, frozen; presentation_worker.js.)
    SIM_UF_GHOST = 65536;

const SIM_UNIT_STATUS_NAMES = ['walk', 'angry', 'work', 'sleep'];
const _simUnitStatusCode = { walk: 0, angry: 1, work: 2, sleep: 3 };

// The presentation's metadata table (sim_presentation.js, by unit slot):
// the slow columns a frame copies (presentation_worker.js META_COPY), the
// metadata flags and the id they are for. (In a frame's layout it was 116
// bytes a slot, 70 of them never written: ~0.5 GB at 8M units.)
const SIM_META_I32 = ['id', 'flags', 'orderDest', 'orderTick'], SIM_META_F32 = ['maxEnergy', 'cargo', 'tx', 'ty'],
    SIM_META_I16 = ['type', 'wtype', 'wstate', 'style', 'watchedBy'], SIM_META_U8 = ['vision'];
const SIM_META_SLOT_BYTES = Math.ceil((4 * (SIM_META_I32.length + SIM_META_F32.length) + 2 * SIM_META_I16.length + SIM_META_U8.length) / 4) * 4;
// (off: where in buf it starts, the table in the wasm heap. Each column
// SIM_FRAME_SKEW past the last one's end, as a frame's: simMetaBytes its size.)
const SIM_META_COLUMNS = SIM_META_I32.length + SIM_META_F32.length + SIM_META_I16.length + SIM_META_U8.length;
function simMetaBytes(cap) { return Math.ceil((cap * SIM_META_SLOT_BYTES + SIM_META_COLUMNS * SIM_FRAME_SKEW) / 64) * 64; }
function simMetaViews(buf, cap, off = 0) {
    const v = { buf, cap, off };
    let o = off;
    for (const k of SIM_META_I32) { v[k] = new Int32Array(buf, o, cap); o += 4 * cap + SIM_FRAME_SKEW; }
    for (const k of SIM_META_F32) { v[k] = new Float32Array(buf, o, cap); o += 4 * cap + SIM_FRAME_SKEW; }
    for (const k of SIM_META_I16) { v[k] = new Int16Array(buf, o, cap); o += 2 * cap + SIM_FRAME_SKEW; }
    for (const k of SIM_META_U8) { v[k] = new Uint8Array(buf, o, cap); o += cap + SIM_FRAME_SKEW; }
    return v;
}

// Typed-array views of a frame buffer laid out for `cap` slots: the 4-byte
// columns (floats, ints, the order entry), the 2-byte ones, the bytes last
// (every view aligned for any cap). Each column SIM_FRAME_SKEW bytes past
// the last one's end: with a power-of-two cap every column started at a
// multiple of 4 MB (1M slots), all in the same cache sets, and a pass
// reading a slot's columns of two frames (the change marks: 26 of them)
// evicted itself on every slot (~10x slower). simFrameBytes: its size.
const SIM_FRAME_SKEW = 64;
const SIM_FRAME_COLUMNS = SIM_FRAME_F32.length + SIM_FRAME_I32.length + 1 + SIM_FRAME_I16.length + SIM_FRAME_U8.length;
function simFrameBytes(cap) { return Math.ceil((cap * SIM_FRAME_SLOT_BYTES + SIM_FRAME_COLUMNS * SIM_FRAME_SKEW) / 64) * 64; }
// (base: the frame's byte offset in buf; the presentation worker's frames
// are regions of its wasm memory.)
function simFrameViews(buf, cap, base = 0) {
    const v = { buf, cap, base };
    let o = base;
    for (const k of SIM_FRAME_F32) { v[k] = new Float32Array(buf, o, cap); o += 4 * cap + SIM_FRAME_SKEW; }
    for (const k of SIM_FRAME_I32) { v[k] = new Int32Array(buf, o, cap); o += 4 * cap + SIM_FRAME_SKEW; }
    v.order = new Int32Array(buf, o, cap); o += 4 * cap + SIM_FRAME_SKEW;
    for (const k of SIM_FRAME_I16) { v[k] = new Int16Array(buf, o, cap); o += 2 * cap + SIM_FRAME_SKEW; }
    for (const k of SIM_FRAME_U8) { v[k] = new Uint8Array(buf, o, cap); o += cap + SIM_FRAME_SKEW; }
    return v;
}

// ---- worker side ----

// Render slots: a small index per living unit, reused after it dies.
// lastX/lastY: where the unit was in the last frame (its next frame's start).
const _simRenderSlots = { owner: [], free: [], stamp: new Int32Array(0), tick: 0, lastX: new Float32Array(0), lastY: new Float32Array(0), version: 0 };
// String codes: 0 is none (null, undefined or '').
const _simFrameStrings = { codes: new Map(), list: [''], sent: 1 };
// Buffers the page gave back.
const _simFramePool = [];
// Shared buffers return from postMessage as new JS wrappers. A trailer token
// resolves them to the worker's canonical wrapper and persistent helper binding.
// Without this, rebinding on every tick makes helpers miss each new frame job.
const _simSharedFrames = new Map();
let _simSharedFrameId = 0;
function _simFrameBindBuffer(buf) {
    if (!SIM_PAR_SHARED) { simParallelBind('frame.buffer.0', new Uint8Array(buf)); return 0; }
    const trailer = new DataView(buf, buf.byteLength - 4, 4);
    let id = trailer.getUint32(0, true);
    if (!id || !_simSharedFrames.has(id)) {
        id = ++_simSharedFrameId; trailer.setUint32(0, id, true);
        _simSharedFrames.set(id, buf);
        simParallelBind('frame.buffer.' + id, new Uint8Array(buf));
    }
    return id;
}

function simFrameReset() {
    let R = _simRenderSlots;
    for (let u of R.owner) if (u) u._rslot = -1;
    R.owner = []; R.free = []; R.version++;
    _simFrameOrderLast = null;
    _simFrameStrings.sent = 1;   // the page starts over: every code is new to it
}

function _simFrameCode(s) {
    if (s === undefined || s === null || s === '') return 0;
    let S = _simFrameStrings, c = S.codes.get(s);
    if (c === undefined) { c = S.list.length; S.list.push(String(s)); S.codes.set(s, c); }
    return c;
}

// The worker's own unit frames given up: the presentation worker makes the
// page's frames (sim_presentation.js), and this worker made one at the
// start only (and makes one at a restore). Its buffers, their bindings and
// the per-slot inputs (~1 GB at 8M units, held for good before), made again
// by the next simFrameEncode.
function simFrameReleaseBuffers() {
    // (Nothing left to give up: the page returns each frame here, and each
    // release made its lists again: ~0.4 MB a second of this worker's garbage.)
    if (_simFramePool.length === 0 && _simFrameLastViews === null && _simRenderSlots.owner.length === 0 && _simSharedFrames.size === 0 && !_simFrameInput.cap) return;
    _simFramePool.length = 0;
    _simFrameLastViews = null;
    // (Its render slots too: nothing reads them once the presentation worker makes the frames, and every unit that died since stayed in
    // their table, with its detached record: 27k units after seven minutes of a big battle. The next simFrameEncode makes them again.)
    {
        const R = _simRenderSlots;
        for (const u of R.owner) if (u) u._rslot = -1;
        R.owner = []; R.free = []; R.stamp = new Int32Array(0); R.lastX = new Float32Array(0); R.lastY = new Float32Array(0); R.version++;
        _simFrameOrderLast = null;
        simParallelBind('frame.lastX', null); simParallelBind('frame.lastY', null);
    }
    for (const id of _simSharedFrames.keys()) simParallelBind('frame.buffer.' + id, null);
    _simSharedFrames.clear();
    const S = _simFrameInput;
    if (S.cap) {
        for (const k of ['slot', 'targetX', 'targetY', 'still', 'flash']) { S[k] = null; simParallelBind('frame.' + k, null); }
        S.cap = 0;
    }
}
function simFrameReturn(buf) {
    if (!buf || !buf.byteLength) return;
    if (typeof _simPresentation !== 'undefined' && _simPresentation) { simFrameReleaseBuffers(); return; }
    if (typeof SharedArrayBuffer === 'function' && buf instanceof SharedArrayBuffer) {
        const id = new DataView(buf, buf.byteLength - 4, 4).getUint32(0, true);
        buf = _simSharedFrames.get(id);
        if (!buf || _simFramePool.includes(buf)) return;
    }
    if (_simFramePool.length >= 12) {
        const old = _simFramePool.shift();
        if (typeof SharedArrayBuffer === 'function' && old instanceof SharedArrayBuffer) {
            const id = new DataView(old, old.byteLength - 4, 4).getUint32(0, true);
            _simSharedFrames.delete(id); simParallelBind('frame.buffer.' + id, null);
        }
    }
    _simFramePool.push(buf);
}

function _simFrameAcquire(bytes, shared = false) {
    let P = _simFramePool;
    for (let i = P.length - 1; i >= 0; i--) {
        let b = P[i];
        if ((typeof SharedArrayBuffer === 'function' && b instanceof SharedArrayBuffer) === shared
            && b.byteLength >= bytes + (shared ? 4 : 0) && b.byteLength <= bytes * 4 + 65536) { P.splice(i, 1); return b; }
    }
    // (A sixteenth to grow into: a frame is per unit slot; at 8M units a
    // quarter more was ~0.3 GB a buffer.)
    const Type = shared ? SharedArrayBuffer : ArrayBuffer;
    return new Type(Math.ceil(bytes * 1.0625) + 4096);
}

// A pooled buffer of exactly this size (per-tick grids).
function _simFrameAcquireExact(bytes) {
    let P = _simFramePool;
    for (let i = P.length - 1; i >= 0; i--) if (P[i] instanceof ArrayBuffer && P[i].byteLength === bytes) return P.splice(i, 1)[0];
    return new ArrayBuffer(bytes);
}

function _simSignatureHash(u) {
    // Half of the units per tick (by id): a panel change reaches the page at
    // most a tick later.
    let rec0 = u._r3dSig;
    if (rec0 && rec0.hash !== undefined && ((u.id + _simRenderSlots.tick) & 1)) return rec0.hash;
    let sig = get3DExact2DVisualSignature(u, true);
    let rec = u._r3dSig;
    if (rec && rec.hashFor === sig) return rec.hash;
    let h = 2166136261 | 0;
    for (let i = 0; i < sig.length; i++) h = Math.imul(h ^ sig.charCodeAt(i), 16777619);
    // Exact in a float32: 24 bits.
    h = (h >>> 0) & 0xffffff;
    if (rec) { rec.hashFor = sig; rec.hash = h; }
    return h;
}

function _simRenderSlotOf(u) {
    let R = _simRenderSlots, slot = u._rslot;
    if (slot >= 0 && R.owner[slot] === u) return slot;
    slot = R.free.length ? R.free.pop() : R.owner.length;
    R.owner[slot] = u;
    u._rslot = slot;
    R.version++;
    if (R.lastX.length <= slot) {
        let cap = Math.max(1024, (slot + 1) * 2);
        let gx = simSharedArray(Float32Array, cap), gy = simSharedArray(Float32Array, cap);
        gx.set(R.lastX); gy.set(R.lastY);
        R.lastX = gx; R.lastY = gy;
        simParallelBind('frame.lastX', gx); simParallelBind('frame.lastY', gy);
    }
    R.lastX[slot] = u.prevX; R.lastY[slot] = u.prevY;
    return slot;
}

let _simFrameOrderLast = null;
const _simFrameInput = { cap: 0 };
function _simFrameGrowInput(n) {
    const S = _simFrameInput;
    if (S.cap >= n) return S;
    S.cap = Math.max(1024, n, S.cap * 2);
    for (const k of ['slot', 'targetX', 'targetY', 'still', 'flash']) {
        S[k] = simSharedArray(k === 'slot' ? Int32Array : k === 'flash' ? Uint8Array : Float32Array, S.cap);
        simParallelBind('frame.' + k, S[k]);
    }
    return S;
}

// This tick's frame. Returns { buf, cap, n, count, mver, strings } (transfer buf).
function simFrameEncode() {
    let R = _simRenderSlots;
    let stampTick = ++R.tick;
    let list = units, count = list.length;
    // Large matches use the GPU's compact shapes at every zoom. Do not
    // spend simulation time making signatures/poses for panels never drawn.
    const compact = count >= 5000;
    // Slots first (a new unit takes one), so the size is known.
    let live = 0;
    for (let i = 0; i < count; i++) { let u = list[i]; if (u._us && !u._us.dead[u._si]) { _simRenderSlotOf(u); live++; } }
    let n = R.owner.length;
    let cap = Math.max(64, n);
    let buf = _simFrameAcquire(simFrameBytes(cap), SIM_PAR_SHARED);
    let F = simFrameViews(buf, cap);
    let input = _simFrameGrowInput(cap);
    if (R.stamp.length < n) { let grown = new Int32Array(Math.max(1024, Math.ceil(n * 1.125 / 4096) * 4096)); grown.set(R.stamp); R.stamp = grown; }
    let order = F.order, k = 0, orderChanged = !_simFrameOrderLast || _simFrameOrderLast.length !== live;
    let flagsA = F.flags;
    for (let i = 0; i < count; i++) {
        let u = list[i];
        const C = u._us, slot = u._si;
        // (Detached and not yet out of the list: units a scene import let go before the first frame.)
        if (!C || C.dead[slot]) continue;
        let s = u._rslot;
        R.stamp[s] = stampTick;
        if (!orderChanged && _simFrameOrderLast[k] !== s) orderChanged = true;
        order[k++] = s;
        input.slot[s] = u._si;
        let pc = u.preComputed;
        F.maxEnergy[s] = pc ? pc.maxEnergy : C.energy[slot];
        let at = u.attackTarget;
        let flags = (u.isFlying ? SIM_UF_FLYING : 0) | (u.isSnake ? SIM_UF_SNAKE : 0) | (u.isWorker ? SIM_UF_WORKER : 0)
            | (u.holdPosition ? SIM_UF_HOLD : 0)
            | (Number.isFinite(u._energyBlockedUntil) && gameTime < u._energyBlockedUntil ? SIM_UF_ENERGY_BLOCKED : 0)
            | (u.researcherHasMaterial ? SIM_UF_RESEARCH_MATERIAL : 0)
            | (at && Number.isFinite(at.x) ? SIM_UF_ATTACK_TARGET : 0) | (u.isKing ? SIM_UF_KING : 0);
        flagsA[s] = flags;
        F.tx[s] = at ? at.x : 0; F.ty[s] = at ? at.y : 0;
        F.orderDest[s] = getUnitOrderDestinationCode(u);
        F.orderTick[s] = currentTick - 1;
        let eff = u.preComputedEffective;
        F.vision[s] = areaSteps(eff && Number.isFinite(eff.visionRangeArea) ? eff.visionRangeArea : getEntityEffectiveVisibilityRangeArea(u));
        F.cargo[s] = Number(u.carryingValue) || 0;
        F.watchedBy[s] = Number.isFinite(u.watchedByTeam) ? u.watchedByTeam : -1;
        F.type[s] = _simFrameCode(u.unitType);
        F.wtype[s] = _simFrameCode(u.workerType);
        F.wstate[s] = _simFrameCode(u.workerState);
        F.style[s] = _simFrameCode(u.attackStyle);
        let flash = C.attackFlash[slot];
        // Numeric status/level/flash fields are gathered by the frame kernel.
        // Calling the generic status accessors here used most of the encoder's
        // time at 100k units, despite the values already living in columns.
        F.light[s] = C.owner[slot] === localPlayerId || (C.stWa[C.stIx[slot]] > 0 && u.watchedByTeam === localPlayerId)
            // (At least the fog's full light: see presentation_worker.js.)
            ? Math.max(VISIBILITY_LIGHT_NORMALIZATION_RANGE, areaStepsVisionTiles(F.vision[s])) : 0;
        // Look: activity, facing, walk phase, status face, own light, panel.
        if (compact) {
            input.still[s] = gameTime; input.flash[s] = 0;
            input.targetX[s] = input.targetY[s] = NaN;
            F.mode[s] = 0; F.amount[s] = 0; F.status[s] = 0;
            F.sig[s] = 0;
            continue;
        }
        let activity = getUnit3DActivity(u);
        if (!u.isSnake && (activity.mode !== 0 || activity.amount > 0 || u._visStill === undefined)) u._visStill = gameTime;
        input.still[s] = u._visStill;
        input.flash[s] = flash;
        const target = activity.target;
        input.targetX[s] = target && Number.isFinite(target.x) && Number.isFinite(target.y) ? target.x : NaN;
        input.targetY[s] = target ? target.y : NaN;
        F.mode[s] = activity.mode; F.amount[s] = activity.amount;
        F.status[s] = _simUnitStatusCode[getUnit3DStatusState(u, activity)] || 0;
        F.sig[s] = _simSignatureHash(u);
    }
    // Slots of units no longer in the list are free again (marked empty).
    for (let slot = 0; slot < n; slot++) {
        if (R.stamp[slot] !== stampTick) {
            F.id[slot] = -1; flagsA[slot] = 0;
            if (R.owner[slot]) { R.owner[slot]._rslot = -1; R.owner[slot] = null; R.free.push(slot); R.version++; }
        }
    }
    if (orderChanged) { _simFrameOrderLast = order.slice(0, live); R.version++; }
    const bufferId = _simFrameBindBuffer(buf);
    const P = _simParams;
    P[0] = cap; P[1] = live; P[2] = 256; P[3] = gameTime; P[4] = TICK_RATE; P[5] = TILE; P[6] = tickAlpha;
    P[7] = RENDERER3D_IDLE_DELAY_SECONDS; P[8] = RENDERER3D_IDLE_SETTLE_SECONDS;
    P[9] = bufferId;
    simParallelRun(SIM_KERNEL_UNIT_FRAME, Math.ceil(live / P[2]));
    _simFrameLastViews = F;
    return { buf, cap, n, count: live, mver: R.version };
}
// The last frame this worker made (by render slot: unit._rslot), until its
// buffer is given up: what the presentation's metadata table starts from
// (sim_presentation.js simPresentationSeedMetadata).
let _simFrameLastViews = null;

// Details the page watches (its selection): what a frame does not carry,
// for these units only. Entities as refs: ['u', id] or ['b', gx, gy].
const SIM_DETAIL_FIELDS = ['pathIndex', 'workerTargetType', 'effectiveStacks', 'stacks', 'stackCount', 'baseLevel',
    'baseLevelAstarCost', 'astarCost', '_astarBudgetBlockedUntil', '_energyBlockedUntil', '_forcedTargetLastSeenX', '_forcedTargetLastSeenY',
    'watched', 'burning', 'poisoned', 'frozen', 'wet', 'sandy', 'teleportHideTicks', 'workerTransferCooldown', 'carryingValue',
    'attackTimer', 'collisionR', 'fireResistant', 'iceResistant', 'laserResistant', 'poisonResistant', 'waterResistant', 'sandResistant',
    'turretImmune', 'manualStacks', 'upKeep'];
const SIM_DETAIL_REFS = ['targetUnit', 'targetBuilding', 'attackTarget', 'workerTarget', 'forcedAttackTarget', 'target'];
const SIM_DETAIL_STATS = ['preComputed', 'basePreComputed', 'preComputedEffective', 'preComputedBase'];
let _simWatched = [];
// (A stats object's plain copy once a call: a selection's units of one type
// and level share their table's objects; four for-in copies a unit a tick were
// most of the details' cost.)
const _simPlainStatsMemo = new Map();
function _simPlainStats(o) {
    if (!o || typeof o !== 'object') return null;
    let out = _simPlainStatsMemo.get(o);
    if (out) return out;
    out = {};
    for (let k in o) { let v = o[k]; if (v === null || typeof v !== 'object' && typeof v !== 'function') out[k] = v; }
    _simPlainStatsMemo.set(o, out);
    return out;
}
// (Each watched unit's path as last sent (array, first node): an unchanged one
// is sent as pathKeep and the page keeps its copy (sim_client.js
// _simClientApplyDetails). Forgotten at every new watch list.)
let _simDetailPathSent = new WeakMap();
function simFrameDetails() {
    if (!_simWatched.length) return null;
    let R = typeof _simPresentation !== 'undefined' && _simPresentation ? {owner:_simUnitState.owners} : _simRenderSlots, out = [];
    _simPlainStatsMemo.clear();
    for (let j = 0; j + 1 < _simWatched.length; j += 2) {
        let id = _simWatched[j], slot = _simWatched[j + 1];
        let u = slot >= 0 ? R.owner.at(slot) : null;
        // (Not at its slot (dead, or moved by relayout): by the id index, O(1); a scan of every unit was up to 512 x 480k reads a tick.)
        if (!u || u.id !== id) u = typeof getUnitById === 'function' ? getUnitById(id) : null;
        if (!u || u.dead) continue;
        let d = { id };
        for (let k of SIM_DETAIL_FIELDS) { let v = u[k]; if (v !== undefined && (v === null || typeof v !== 'object')) d[k] = v; }
        for (let k of SIM_DETAIL_REFS) { let v = u[k]; d[k] = v ? _simRef(v) || (Number.isFinite(v.x) ? { x: v.x, y: v.y } : null) : null; }
        for (let k of SIM_DETAIL_STATS) d[k] = _simPlainStats(u[k]);
        let p = typeof unitDisplayPath === 'function' ? unitDisplayPath(u) : u.path;
        if (Array.isArray(p)) {
            let from = Math.max(0, (u.pathIndex | 0) - 1), sent = _simDetailPathSent.get(u);
            if (sent && sent.p === p && sent.from === from && sent.len === p.length) { d.path = null; d.pathKeep = 1; }
            else {
                let pts = new Float32Array(Math.max(0, p.length - from) * 2);
                for (let i = from, q = 0; i < p.length; i++) { pts[q++] = p[i] ? p[i].x : 0; pts[q++] = p[i] ? p[i].y : 0; }
                d.path = pts;
                if (sent) { sent.p = p; sent.from = from; sent.len = p.length; } else _simDetailPathSent.set(u, { p, from, len: p.length });
            }
            d.pathFrom = from; d.pathLength = p.length;
        } else { d.path = null; _simDetailPathSent.delete(u); }
        let pt = u._pendingPathTarget;
        d._pendingPathTarget = pt ? { gx: pt.gx, gy: pt.gy } : null;
        out.push(d);
    }
    return out;
}
function simFrameWatch(list) { _simWatched = Array.isArray(list) ? list.slice(0, 1024) : []; _simDetailPathSent = new WeakMap(); }

// ---- page side ----

// Where the current frame's columns are read from (PageUnit fields).
let _pageFrame; perMatch(() => { _pageFrame = null; });
// (Counts the frames made current: what is made from a frame's positions
// (the renderer's unit layers) is made again when this moves, not when the
// page's tick does: the two change at different moments.)
let _pageFrameSerial; perMatch(() => { _pageFrameSerial = 0; });
let _pageFrameStrings; perMatch(() => { _pageFrameStrings = ['']; });
// (Moves when a code of the table gets another string: renderer.js getColumnLodCatalog.)
let _pageFrameStringsVersion; perMatch(() => { _pageFrameStringsVersion = 0; });

// The last values of gone views (units, structures), kept for whatever still
// holds the view: a ring of typed columns of the source table's kinds, made
// once and written in turn (an object of ~40 values for every unit that died
// was 60% of the page's garbage in a battle, ~40 MB a second, and its GC
// pauses). A view keeps its record's index (_last); the record names its view,
// so a view whose record was written over since (gone long ago) reads 0.
const PAGE_GONE_RING = 1 << 16;
function pageGoneRing() { return { mask: PAGE_GONE_RING - 1, at: 0, keys: null, cols: null, owner: null }; }
function pageGonePut(G, T, keys, s, view) {
    if (!G.cols) {
        G.cols = {}; G.keys = keys; G.owner = new Array(PAGE_GONE_RING).fill(null);
        for (let i = 0; i < keys.length; i++) G.cols[keys[i]] = new T[keys[i]].constructor(PAGE_GONE_RING);
        G.dst = keys.map(k => G.cols[k]); G.src = new Array(keys.length).fill(null); G.srcT = null;
        // (The columns by element type, each copied in its own loop: one loop over all of them read and wrote
        // four kinds of typed array at one place, ~40 ns an element, ~4 us a unit for its 35 columns: ~1.5 ms a tick
        // of a battle's ~400 deaths, 2026-11-23.)
        const by = C => keys.map((k, i) => i).filter(i => G.dst[i] instanceof C);
        G.f32 = by(Float32Array); G.i32 = by(Int32Array); G.i16 = by(Int16Array); G.u8 = by(Uint8Array);
        const known = new Set([...G.f32, ...G.i32, ...G.i16, ...G.u8]);
        G.other = keys.map((k, i) => i).filter(i => !known.has(i));
    }
    const r = G.at, K = G.keys, D = G.dst, S = G.src, n = K.length;
    // (The source table's columns as arrays, looked up by name once a table: a name look-up two a column a unit was
    // ~29 ms a second of the page in a battle (perf fuzz 2026-11-18). A table whose arrays were replaced (a pooled
    // frame given new buffers, a grown table) is looked up again: its first and last column checked.)
    if (G.srcT !== T || S[0] !== T[K[0]] || S[n - 1] !== T[K[n - 1]]) { G.srcT = T; for (let i = 0; i < n; i++) S[i] = T[K[i]]; }
    G.at = (r + 1) & G.mask;
    let L = G.f32; for (let j = 0; j < L.length; j++) { const i = L[j]; D[i][r] = S[i][s]; }
    L = G.i32; for (let j = 0; j < L.length; j++) { const i = L[j]; D[i][r] = S[i][s]; }
    L = G.i16; for (let j = 0; j < L.length; j++) { const i = L[j]; D[i][r] = S[i][s]; }
    L = G.u8; for (let j = 0; j < L.length; j++) { const i = L[j]; D[i][r] = S[i][s]; }
    L = G.other; for (let j = 0; j < L.length; j++) { const i = L[j]; D[i][r] = S[i][s]; }
    G.owner[r] = view;
    return r;
}
// Many at once (count views, their slots in ascending order): their records from the ring's head, copied a column at
// a time. (One unit at a time read its 35 columns at a slot far from the last one's: a cache miss each, ~3 us a unit,
// ~1.8 ms a tick of a battle's ~500 deaths, 2026-11-23.) Returns the first record; view j's is (that + j) & mask.
function pageGonePutMany(G, T, keys, slots, views, count) {
    if (!(count > 0)) return G.at;
    if (!G.cols) pageGonePut(G, T, keys, slots[0], views[0]), G.at = (G.at - 1) & G.mask;
    const K = G.keys, D = G.dst, S = G.src, n = K.length, mask = G.mask, r0 = G.at;
    if (G.srcT !== T || S[0] !== T[K[0]] || S[n - 1] !== T[K[n - 1]]) { G.srcT = T; for (let i = 0; i < n; i++) S[i] = T[K[i]]; }
    let L = G.f32; for (let k = 0; k < L.length; k++) { const d = D[L[k]], c = S[L[k]]; for (let j = 0; j < count; j++) d[(r0 + j) & mask] = c[slots[j]]; }
    L = G.i32; for (let k = 0; k < L.length; k++) { const d = D[L[k]], c = S[L[k]]; for (let j = 0; j < count; j++) d[(r0 + j) & mask] = c[slots[j]]; }
    L = G.i16; for (let k = 0; k < L.length; k++) { const d = D[L[k]], c = S[L[k]]; for (let j = 0; j < count; j++) d[(r0 + j) & mask] = c[slots[j]]; }
    L = G.u8; for (let k = 0; k < L.length; k++) { const d = D[L[k]], c = S[L[k]]; for (let j = 0; j < count; j++) d[(r0 + j) & mask] = c[slots[j]]; }
    L = G.other; for (let k = 0; k < L.length; k++) { const d = D[L[k]], c = S[L[k]]; for (let j = 0; j < count; j++) d[(r0 + j) & mask] = c[slots[j]]; }
    for (let j = 0; j < count; j++) G.owner[(r0 + j) & mask] = views[j];
    G.at = (r0 + count) & mask;
    return r0;
}
// Units' views frozen together (PageUnit _freeze, each bound to its slot in _pageFrame: slots ascending).
function pageUnitsFreeze(views, slots, count) {
    const F = _pageFrame;
    if (!F) { for (let j = 0; j < count; j++) { views[j]._last = -1; views[j]._s = -1; } return; }
    const r0 = pageGonePutMany(_pageUnitGone, F, _PAGE_UNIT_GONE_KEYS, slots, views, count), mask = _pageUnitGone.mask;
    for (let j = 0; j < count; j++) { views[j]._last = (r0 + j) & mask; views[j]._s = -1; }
}
function pageGoneGet(G, view, r, k) { return r >= 0 && G.owner && G.owner[r] === view ? G.cols[k][r] : 0; }
let _pageUnitGone; perMatch(() => { _pageUnitGone = pageGoneRing(); });
const _PAGE_UNIT_GONE_KEYS = [...SIM_FRAME_F32, ...SIM_FRAME_I32, ...SIM_FRAME_I16, ...SIM_FRAME_U8];

// A unit as the page sees it: bound to its frame slot while it lives;
// afterwards (dead) its last values. Page-only state (render caches,
// flashes) is set on it as on a unit.
class PageUnit {
    // (Its own field, defined, not set: Unit's accessor of the same name
    // would take a set, and a read through it cost ~30 ns a unit: 10 ms for
    // a pass over 300k selected units.)
    dead = false;
    // (Its id and the rest the same way: own fields, defined (Unit.prototype has accessors of some of these names, _det's
    // setter a defineProperty: that and the id's defineProperty were most of making a view; views are made when first
    // read now, a big selection's at once).)
    id = 0;
    _s = -1;
    _last = -1;     // its gone record, once dead (pageGonePut)
    _det = null;    // detail record (watched units)
    _detSeq = 0;    // the details message it last had one in (sim_client.js _simClientApplyDetails)
    _at = null;    // attackTarget's point, made at its first read
    _ox = undefined; _oy = undefined;
    constructor(id, slot) {
        this.id = id;
        this._s = slot;
    }
    _col(k) { let s = this._s; return s >= 0 ? _pageFrame[k][s] : pageGoneGet(_pageUnitGone, this, this._last, k); }
    _flag(bit) { return (this._col('flags') & bit) !== 0; }
    _str(k) { return _pageFrameStrings[this._col(k)] || undefined; }
    _detail(k) { let d = this._det; return d ? d[k] : undefined; }
    // Its values now, kept when it dies.
    _freeze() {
        let s = this._s, F = _pageFrame;
        this._last = s >= 0 && F ? pageGonePut(_pageUnitGone, F, _PAGE_UNIT_GONE_KEYS, s, this) : -1;
        this._s = -1;
    }
    // A position set on the page (the 2D pass draws units at their
    // interpolated position, then sets it back): kept until set back to
    // the frame's value.
    get x() { return this._ox !== undefined ? this._ox : this._col('x'); }
    get y() { return this._oy !== undefined ? this._oy : this._col('y'); }
    set x(v) { this._ox = v === this._col('x') ? undefined : v; }
    set y(v) { this._oy = v === this._col('y') ? undefined : v; }
    get prevX() { return this._col('px'); }
    get prevY() { return this._col('py'); }
    get vx() { return this._col('vx'); }
    get vy() { return this._col('vy'); }
    get energy() { return this._col('energy'); }
    get maxEnergy() { return this._col('maxEnergy'); }
    get r() { return this._col('r'); }
    get owner() { return this._col('owner'); }
    get watchedByTeam() { let v = this._col('watchedBy'); return v >= 0 ? v : undefined; }
    get effectiveLevel() { let v = this._col('level'); return v >= 0 ? v : undefined; }
    get unitLevel() { let v = this._col('blevel'); return v >= 0 ? v : undefined; }
    get unitType() { return this._str('type'); }
    get workerType() { return this._str('wtype'); }
    get workerState() { return this._str('wstate'); }
    get attackStyle() { return this._str('style'); }
    get attackFlash() { return this._col('flash'); }
    get commandState() { return this._col('cmd'); }
    get _orderDestination() { return this._col('orderDest'); }
    get _orderVisualTick() { return this._col('orderTick'); }
    get carryingValue() { return this._col('cargo'); }
    get isFlying() { return this._flag(SIM_UF_FLYING); }
    get isSnake() { return this._flag(SIM_UF_SNAKE); }
    get isWorker() { return this._flag(SIM_UF_WORKER); }
    get isKing() { return this._flag(SIM_UF_KING); }
    get holdPosition() { return this._flag(SIM_UF_HOLD); }
    get burning() { let d = this._detail('burning'); return d !== undefined ? d : this._flag(SIM_UF_BURNING) ? 1 : 0; }
    get poisoned() { let d = this._detail('poisoned'); return d !== undefined ? d : this._flag(SIM_UF_POISONED) ? 1 : 0; }
    get frozen() { let d = this._detail('frozen'); return d !== undefined ? d : this._flag(SIM_UF_FROZEN) ? 1 : 0; }
    get wet() { let d = this._detail('wet'); return d !== undefined ? d : this._flag(SIM_UF_WET) ? 1 : 0; }
    get sandy() { let d = this._detail('sandy'); return d !== undefined ? d : this._flag(SIM_UF_SANDY) ? 1 : 0; }
    get watched() { let d = this._detail('watched'); return d !== undefined ? d : this._flag(SIM_UF_WATCHED) ? 1 : 0; }
    get teleportHideTicks() { return this._flag(SIM_UF_HIDDEN) ? 1 : 0; }
    get workerTransferCooldown() { let d = this._detail('workerTransferCooldown'); return d !== undefined ? d : this._flag(SIM_UF_TRANSFER) ? 1 : 0; }
    get researcherHasMaterial() { return this._flag(SIM_UF_RESEARCH_MATERIAL); }
    get _energyBlockedUntil() { return this._flag(SIM_UF_ENERGY_BLOCKED) ? gameTime + 1 : undefined; }
    get attackTarget() {
        if (!this._flag(SIM_UF_ATTACK_TARGET)) return null;
        let t = this._at || (this._at = { x: 0, y: 0 }); t.x = this._col('tx'); t.y = this._col('ty'); return t;
    }
    get vis() { let s = BASE_UNIT_STATS[this.unitType]; return s ? s.vis : undefined; }
    get color() { let s = BASE_UNIT_STATS[this.unitType]; return s ? s.color : undefined; }
    get collisionR() { let d = this._detail('collisionR'); return d !== undefined ? d : this.r; }
    // Stats: the watched unit's own, else what the frame has.
    get preComputed() { return this._detail('preComputed') || this._effStats(); }
    get preComputedEffective() { return this._detail('preComputedEffective') || this._effStats(); }
    get basePreComputed() { return this._detail('basePreComputed') || this._frameStats(); }
    // Effective stats unwatched: the frame's energy and vision over the table's.
    _effStats() {
        let base = this._frameStats(), st = this._fest;
        if (!st || Object.getPrototypeOf(st) !== base) st = this._fest = Object.create(base);
        st.visionRangeArea = this._col('vision'); st.maxEnergy = this._col('maxEnergy');
        return st;
    }
    // Unwatched: its owner's stats for its type at its level (the page's
    // copy of the stat tables), else the little the frame has.
    _frameStats() {
        let map = typeof PRECOMPUTED_STATS_MAP_PLAYER !== 'undefined' ? PRECOMPUTED_STATS_MAP_PLAYER[this.owner] : null;
        if (map && map.unit) {
            let key = typeof _normalizePlayerPrecomputedUnitKey === 'function' ? _normalizePlayerPrecomputedUnitKey(this.unitType) : this.unitType;
            let byLevel = map.unit[key], lvl = Math.max(1, this._col('level'));
            let entry = byLevel ? (byLevel[lvl] || byLevel[1]) : null;
            if (entry) return entry;
        }
        let st = this._fst || (this._fst = {});
        st.maxEnergy = this.maxEnergy; st.visionRangeArea = this._col('vision');
        return st;
    }
    // Watched units: paths, targets and the rest from their detail record.
    get path() {
        let d = this._det;
        if (!d || !d.path) return null;
        if (d._pathArr && d._pathFor === d.path) return d._pathArr;
        let arr = new Array(d.pathLength), p = d.path;
        for (let i = 0, q = 0; i < d.pathLength; i++) arr[i] = i < d.pathFrom ? null : { x: p[q++], y: p[q++] };
        d._pathArr = arr; d._pathFor = d.path;
        return arr;
    }
    get pathIndex() { let d = this._detail('pathIndex'); return d !== undefined ? d : 0; }
    get _pendingPathTarget() { return this._detail('_pendingPathTarget') || null; }
    get targetUnit() { return _pageResolveDetailRef(this, 'targetUnit'); }
    get targetBuilding() { return _pageResolveDetailRef(this, 'targetBuilding'); }
    get workerTarget() { return _pageResolveDetailRef(this, 'workerTarget'); }
    get forcedAttackTarget() { return _pageResolveDetailRef(this, 'forcedAttackTarget'); }
    get target() { return _pageResolveDetailRef(this, 'target'); }
    get workerTargetType() { return this._detail('workerTargetType'); }
    get effectiveStacks() { return this._detail('effectiveStacks'); }
    get stacks() { return this._detail('stacks'); }
    get stackCount() { return this._detail('stackCount'); }
    get baseLevel() { return this._detail('baseLevel'); }
    get astarCost() { return this._detail('astarCost'); }
    get baseLevelAstarCost() { return this._detail('baseLevelAstarCost'); }
    get _astarBudgetBlockedUntil() { return this._detail('_astarBudgetBlockedUntil'); }
    get _forcedTargetLastSeenX() { return this._detail('_forcedTargetLastSeenX'); }
    get _forcedTargetLastSeenY() { return this._detail('_forcedTargetLastSeenY'); }
    get upKeep() { return this._detail('upKeep'); }
    get gx() { return Math.floor(this.x / TILE); }
    get gy() { return Math.floor(this.y / TILE); }
    // Resistances and immunities: the unit type's.
    get fireResistant() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.fireResistant); }
    get iceResistant() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.iceResistant); }
    get laserResistant() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.laserResistant); }
    get poisonResistant() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.poisonResistant); }
    get waterResistant() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.waterResistant); }
    get sandResistant() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.sandResistant); }
    get turretImmune() { let s = BASE_UNIT_STATS[this.unitType]; return !!(s && s.turretImmune); }
    // Its activity as the worker read it (getUnit3DActivity).
    _activity() {
        let a = this._act || (this._act = { mode: 0, amount: 0, target: null });
        a.mode = this._col('mode'); a.amount = this._col('amount');
        a.target = a.mode === 1 ? this.attackTarget : null;
        return a;
    }
}
PageUnit.prototype._frameView = true;
// A view is a unit to the page's code (instanceof Unit, its methods such as
// draw), with every field it reads coming from the frame.
if (typeof Unit === 'function') Object.setPrototypeOf(PageUnit.prototype, Unit.prototype);

// The page's unit views by id: a Map's interface over an array indexed by id
// (ids are dense, from 1: a Map of 8M views was ~20 bytes an entry more, and
// a hash table the size of the army for the collector to walk).
// A unit's drawn position (its frame's motion at alpha) by id, into
// out[0], out[1]; false when it is not drawn (gone, no frame).
function pageUnitDrawnAt(id, alpha, out) {
    const F = _pageFrame;
    if (!F || !(id > 0)) return false;
    // (By the id's slot: no view made for it.)
    const s = id < _pageIdSlot.length ? _pageIdSlot[id] : -1;
    if (!(s >= 0 && s < F.n && F.id[s] === id)) return false;
    const px = F.px[s], py = F.py[s];
    out[0] = px + (F.x[s] - px) * alpha; out[1] = py + (F.y[s] - py) * alpha;
    return true;
}
// Views are made when first read (sim_client.js pageSlotView): get(id) makes the view of a unit the current frame has
// and none was made for yet (by _pageIdSlot); view(id) is only one made already; size, values() and the rest count and
// walk the made ones.
class PageUnitIdMap {
    constructor() { this.a = []; this.size = 0; }
    get(id) {
        const v = id >= 0 ? this.a[id] : undefined;
        if (v !== undefined || !(id >= 0)) return v;
        const s = id < _pageIdSlot.length ? _pageIdSlot[id] : -1;
        return s >= 0 && typeof pageSlotView === 'function' ? pageSlotView(s, id) : undefined;
    }
    view(id) { return id >= 0 ? this.a[id] : undefined; }
    has(id) { return this.get(id) !== undefined; }
    // (The array grown dense, by doubling, before a write past its end: a first view at a high id (lazy views,
    // 2026-11-23) left it in dictionary mode, every get and set a hash look-up: `set` +45 ms making a 150k
    // selection's views.)
    set(id, v) {
        if (!(id >= 0)) return this;
        const a = this.a;
        if (id >= a.length) { let n = Math.max(1024, a.length * 2); while (n <= id) n *= 2; for (let i = a.length; i < n; i++) a.push(undefined); }
        if (a[id] === undefined) this.size++;
        a[id] = v; return this;
    }
    delete(id) { if (!(id >= 0) || this.a[id] === undefined) return false; this.a[id] = undefined; this.size--; return true; }
    clear() { this.a = []; this.size = 0; }
    *values() { const a = this.a; for (let i = 0; i < a.length; i++) if (a[i] !== undefined) yield a[i]; }
    *keys() { const a = this.a; for (let i = 0; i < a.length; i++) if (a[i] !== undefined) yield i; }
    *entries() { const a = this.a; for (let i = 0; i < a.length; i++) if (a[i] !== undefined) yield [i, a[i]]; }
    [Symbol.iterator]() { return this.entries(); }
    forEach(f) { const a = this.a; for (let i = 0; i < a.length; i++) if (a[i] !== undefined) f(a[i], i, this); }
}
// Detail refs resolve to what the page has: a unit view or a structure.
let _pageUnitsById; perMatch(() => { _pageUnitsById = new PageUnitIdMap(); });
// Each unit id's slot in the current frame (-1: none), kept by the membership pass (sim_client.js
// _simClientUpdateStableSlots, typed writes for the changed slots only); ids are dense from 1.
let _pageIdSlot; perMatch(() => { _pageIdSlot = new Int32Array(0); });
function pageIdSlotEnsure(id) {
    if (id < _pageIdSlot.length) return _pageIdSlot;
    let n = Math.max(1024, _pageIdSlot.length);
    while (n <= id) n *= 2;
    const a = new Int32Array(n).fill(-1);
    a.set(_pageIdSlot);
    return _pageIdSlot = a;
}
function _pageResolveDetailRef(u, k) {
    let d = u._det;
    let ref = d ? d[k] : null;
    if (!ref) return null;
    if (!Array.isArray(ref)) return ref;   // a position
    if (ref[0] === 'u') return _pageUnitsById.get(ref[1]) || null;
    let gx = ref[1], gy = ref[2];
    let cell = grid[gy] && grid[gy][gx];
    return (typeof getTileEntityRef === 'function' ? getTileEntityRef(gx, gy) : null) || (cell && cellItemGet(cell)) || null;
}
