"use strict";
// ============================================================
// RUST/WASM KERNELS AND THE SHARED HEAP THEY READ
//
// The kernels are Rust (wasm/src/lib.rs, mv.rs; built by wasm/build.cjs into
// sim_wasm_bin.js): there are no JavaScript versions. They work on the
// game's own typed arrays in place: the arrays kernels read are allocated in
// one shared WebAssembly.Memory (simHeapArray / simSharedArray,
// sim_parallel.js), and every thread of the simulation (the simulation
// worker and each helper) instantiates the module over that memory, each
// with a stack of its own. A kernel call passes the arrays' addresses
// (simParallelBind records them, _simWPtrs reads them). A kernel that cannot
// run (no module, an array outside the heap) is an error (_simNoWasm).
//
// Load after sim_parallel.js (it installs that file's heap hooks) and
// sim_wasm_bin.js.
// ============================================================

// false before a match: every array in plain shared memory, JS kernels only.
// (Diagnostics, off unless the global SIM_HEAP_SITES_ON is set (the test
// harness: SIM_HEAP_SITES=1): the heap's allocations by call site,
// _simHeapSiteTotals, and at each new peak (every 128 MB more) the live
// bytes of the biggest sites then, _simHeapPeakSnaps.)
const SIM_HEAP_SITES = typeof globalThis !== 'undefined' && !!globalThis.SIM_HEAP_SITES_ON;
const _simHeapSiteOf = new Map(), _simHeapSiteTotals = new Map(), _simHeapPeakSnaps = [];
let _simHeapPeakSnapAt = 256 << 20;
// Allocations during play (simHeapPlayMark: from the match's first tick):
// every array is made at the match's start (the 4 GiB wasm32 budget), so
// any counted here is a budget bug. sites: by call site when on
// (simHeapPlayMark(true)), else counts only. grown: memory pages grown.
const _simHeapPlay = { on: false, sites: null, n: 0, bytes: 0, grown: 0 };
// Every page of the wasm heap in use written once (its value kept), at the match's start (simMatchReserve): the
// operating system commits a page at its first write, which in play was a cold first use (a q / e's first
// commit 1.5-2x the next's). Nothing runs beside it. Returns the pages touched.
// Ranges written as they come into use (data_state.js: the structure tables' rows past those in use): the prefault
// leaves their pages alone, so they are resident only once used. By the array's address: [from, end) in bytes.
const _simHeapLazy = new Map();
function simHeapLazyRange(a, fromBytes) {
    if (!_simHeapPtrOf) return;
    const p = _simHeapPtrOf(a);
    if (!(p >= 0)) return;
    _simHeapLazy.set(p, [p + Math.max(0, fromBytes | 0), p + a.byteLength]);
}
// (Pages are touched once: a later call (a restore's reservation) touches the pages past the last call's end and
// the pages it skipped then that are no longer in a lazy range. A whole pass over a 2 GiB heap was 63 ms of cache
// misses per restore at 200k units.)
const _simHeapPf = { mem: null, end: 0, skipped: [] };
function simHeapPrefault() {
    const H = _simHeap;
    if (!H || !H.memory) return 0;
    const u = new Uint8Array(H.memory.buffer), end = Math.min(u.length, H.hw || H.top || u.length), F = _simHeapPf;
    if (F.mem !== H.memory) { F.mem = H.memory; F.end = 0; F.skipped = []; }
    // (Whole pages inside a lazy range skipped.)
    const L = [..._simHeapLazy.values()].filter(([a, b]) => b - a >= 8192).sort((x, y) => x[0] - y[0]);
    let n = 0;
    const skipped = [];
    const run = (a, b) => {
        let k = 0;
        while (k < L.length && L[k][1] <= a) k++;
        let s0 = -1;
        for (let p = a; p < b; p += 4096) {
            while (k < L.length && L[k][1] <= p) k++;
            if (k < L.length && L[k][0] <= p && p + 4096 <= L[k][1]) { if (s0 < 0) s0 = p; continue; }
            if (s0 >= 0) { skipped.push([s0, p]); s0 = -1; }
            u[p] = u[p]; n++;
        }
        if (s0 >= 0) skipped.push([s0, b]);
    };
    for (const [a, b] of F.skipped) if (a < end) run(a, Math.min(b, end));
    const from = Math.ceil(Math.min(F.end, end) / 4096) * 4096;
    run(from, end);
    F.end = Math.max(F.end, end);
    // (Neighbouring skipped pages joined.)
    skipped.sort((x, y) => x[0] - y[0]);
    const J = [];
    for (const r of skipped) { const l = J[J.length - 1]; if (l && l[1] >= r[0]) l[1] = Math.max(l[1], r[1]); else J.push(r); }
    F.skipped = J;
    return n;
}
function simHeapPlayMark(sites = false) { const P = _simHeapPlay; P.on = true; P.n = 0; P.bytes = 0; P.grown = 0; P.sites = sites ? new Map() : null; }
function simHeapPlayStats(top = 40) {
    const P = _simHeapPlay, s = P.sites ? [...P.sites].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, top).map(([k, v]) => [v.n, Math.round(v.bytes / 1024), k]) : null;
    return { on: P.on, n: P.n, kb: Math.round(P.bytes / 1024), grownMB: Math.round(P.grown / 1048576), sites: s };
}
function _simHeapPlayNote(bytes) {
    const P = _simHeapPlay; P.n++; P.bytes += bytes;
    if (P.sites === null) return;
    // (Function names only: the same key in a browser and in the tests' vm.)
    const st = String(new Error().stack).split('\n').slice(3, 9).map(l => l.trim().replace(/^at /, '').split(' (')[0]).filter(f => !/^(simSharedArray|simHeapArray|simHeapArrayAuto|_simHeapAllocAutoImpl)$/.test(f)).slice(0, 4).join(' < ');
    const e = P.sites.get(st) || { n: 0, bytes: 0 }; e.n++; e.bytes += bytes; P.sites.set(st, e);
}
let SIM_WASM_ENABLED = true;
const SIM_HEAP_ALIGN = 64;
// Bytes past each array's end: the SIMD loops read whole vectors.
const SIM_HEAP_PAD = 64;
// A freed array's memory is reused once every background chain in flight
// when it was freed is done (a tier job may still read it), at least
// SIM_HEAP_FREE_TICKS ticks later (code of that tick may still hold it),
// and only once no name binds it.
const SIM_HEAP_FREE_TICKS = 2;
const SIM_HEAP_PAGE = 65536;
// Bound speculative growth on large heaps. Actual announced allocations
// and twice the recent largest take can still request more headroom.
const SIM_HEAP_GROW_HEADROOM = 64 * 1024 * 1024;
// 4 GiB under wasm32; 16 GiB with the memory64 build (SIM_WASM64).
let SIM_HEAP_MAX_PAGES = 65536;
// The 32-bit build (sim_wasm_bin.js) is the default everywhere (browsers and
// tests alike): V8 bounds-checks every memory64 access explicitly, ~10% of a
// tick at 200k (the movement kernel +26%; Node 24 and Edge 155 alike). The
// memory64 build (sim_wasm64_bin.js, wasm/build.cjs --wasm64: the heap past
// 4 GiB) only on request: ?wasm64=1 on the page (sent to the simulation
// worker with its load message), WASM64=1 in the test harness. Big matches
// are to fit the 4 GiB heap (MEMORY_OPTIMIZATION_PROGRESS.md).
let SIM_WASM64 = false;
let SIM_WASM64_ENABLED = typeof self !== 'undefined' && self && self.SIM_WASM64_OPT !== undefined ? !!self.SIM_WASM64_OPT
    : typeof location !== 'undefined' && !!location && /[?&]wasm64=1\b/.test(String(location.search || ''));
// A shared memory of these sizes in pages (memory64: BigInt sizes).
function _simWasmMemory(initial, maximum) {
    if (!SIM_WASM64) return new WebAssembly.Memory({ initial, maximum, shared: true });
    return new WebAssembly.Memory({ initial: BigInt(initial), maximum: BigInt(maximum), address: 'i64', shared: true });
}
function _simWasmGrow(memory, pages) { return SIM_WASM64 ? Number(memory.grow(BigInt(pages))) : memory.grow(pages); }
// The memory64 build's bytes where this engine compiles it and makes its
// memory with the standard API (BigInt sizes), else null. (Node's older
// memory64, the index option, would not grow past the first pages; an
// engine without memory64 ignores the option and makes a 32-bit memory.)
function _simWasm64Bytes() {
    if (typeof SIM_WASM64_BIN !== 'string' || !SIM_WASM64_ENABLED) return null;
    let bytes;
    try { bytes = _simWasmDecode(SIM_WASM64_BIN); if (!WebAssembly.validate(bytes)) return null; } catch (err) { return null; }
    try { new WebAssembly.Memory({ initial: 1n, maximum: 2n, address: 'i64', shared: true }); return bytes; } catch (err) { return null; }
}
// The exports, with the memory64 build's i64 parameters (pointers, usize)
// taken as numbers (SIM_WASM64_I64, from the module's types).
function _simWasmExports(exp, table = typeof SIM_WASM64_I64 === 'object' ? SIM_WASM64_I64 : null) {
    if (!SIM_WASM64 || !table) return exp;
    const out = {};
    for (const k of Object.keys(exp)) out[k] = exp[k];
    for (const name of Object.keys(table)) {
        const fn = exp[name];
        if (typeof fn !== 'function') continue;
        const big = new Set(table[name]), args = Array.from({ length: fn.length }, (_, i) => 'a' + i);
        out[name] = new Function('f', 'return function (' + args.join(', ') + ') { return f(' + args.map((a, i) => big.has(i) ? 'BigInt(' + a + ')' : a).join(', ') + '); };')(fn);
    }
    return out;
}
// Each helper's stack (the module's own, at the memory's start, is the
// simulation thread's).
const SIM_WASM_STACK = 256 * 1024;
// Each thread's scratch for kernels' work arrays (a flow field's row search).
const SIM_WASM_SCRATCH = 4 * 1024 * 1024;
// Each thread's argument block (sim_parallel.js _simWasmArgs): 4 KB of
// addresses, 4 KB of doubles.
const SIM_WASM_ARGS = 8192;
function _simWasmArgsAt(p) {
    _simWasmArgs = p; _simWasmArgsW = _simWEnc(p);
    _simWasmArgI = p > 0 ? new Int32Array(_simWasmMem.buffer, p, 1024) : null;
    _simWasmArgF = p > 0 ? new Float64Array(_simWasmMem.buffer, p + 4096, 512) : null;
}
const _simHeap = {
    tried: false, ready: false, memory: null, module: null, top: 0,
    // The highest address ever handed out: memory above it has never been
    // written since the memory grew (zero), so a take from there is not
    // cleared again (clearing it only made the system commit every page:
    // ~100 ms for a navigation rebuild's fields at 400k a team); fresh: the
    // first such address of the last take.
    hw: 0, fresh: 0,
    // Free blocks [ptr, size, ...] by address; freed arrays waiting
    // { arr, p, s, t, waits: [lane, chains posted then, ...] }.
    free: [], pending: [], clock: 0, frees: 0,
    ptr: new WeakMap(), size: new WeakMap(), live: 0, peak: 0, arrays: 0, error: null
};

function _simWasmDecode(b64) {
    const T = new Uint8Array(128), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    for (let i = 0; i < 64; i++) T[A.charCodeAt(i)] = i;
    let n = b64.length;
    while (n > 0 && b64.charCodeAt(n - 1) === 61) n--;
    const out = new Uint8Array((n * 3) >> 2);
    let o = 0, acc = 0, bits = 0;
    for (let i = 0; i < n; i++) {
        acc = (acc << 6) | T[b64.charCodeAt(i)]; bits += 6;
        if (bits >= 8) { bits -= 8; out[o++] = (acc >> bits) & 255; acc &= (1 << bits) - 1; }
    }
    return out;
}

// The module and the heap in this (the simulation) thread: once, on first
// use; false when not available (no shared memory, no SIMD, no module, or
// a browser's main thread, where compiling it synchronously is refused).
// (A page whose simulation worker failed (to load, or to start a match)
// runs its matches itself: it needs the heap after all.)
function _simWasmWorkerFailed() { return typeof _simClient !== 'undefined' && !!_simClient && !!_simClient.failed; }
function simWasmInit() {
    const H = _simHeap;
    if (H.tried && !(H.workerRefused && _simWasmWorkerFailed())) return H.ready;
    H.tried = true; H.workerRefused = false;
    try {
        if (!SIM_WASM_ENABLED || typeof SIM_WASM_BIN !== 'string' || typeof WebAssembly !== 'object' || typeof SharedArrayBuffer !== 'function') return false;
        // (Only where the ticks run: a page whose simulation runs in its
        // worker (sim_client.js) keeps arrays for presentation only and never
        // ticks, so arrays freed there would never be reused. Its worker
        // failed: the page ticks, see _simWasmWorkerFailed.)
        if (typeof simClientEnabled !== 'undefined' && simClientEnabled && !_simWasmWorkerFailed()) { H.workerRefused = true; return false; }
        const bytes64 = _simWasm64Bytes();
        SIM_WASM64 = !!bytes64;
        SIM_HEAP_MAX_PAGES = SIM_WASM64 ? 262144 : 65536;
        _simWShift = SIM_WASM64 ? 2 : 0;
        const memory = _simWasmMemory(256, SIM_HEAP_MAX_PAGES);
        if (!(memory.buffer instanceof SharedArrayBuffer)) return false;
        const module = new WebAssembly.Module(bytes64 || _simWasmDecode(SIM_WASM_BIN));
        const exp = _simWasmExports(new WebAssembly.Instance(module, { env: { memory } }).exports);
        H.memory = memory; H.module = module;
        H.top = _simHeapRound(Number(exp.__heap_base.value));
        H.hw = H.top;
        const on = new Int32Array(new SharedArrayBuffer(4));
        on[0] = 1;
        _simWasmOn = on;
        _simWasmX = exp;
        _simWasmMem = memory;
        H.ready = true;
        const scratch = _simHeapTake(SIM_WASM_SCRATCH);
        if (scratch > 0) { _simWasmScratch = scratch; _simWasmScratchWords = SIM_WASM_SCRATCH >> 2; }
        const args = _simHeapTake(SIM_WASM_ARGS);
        _simWasmArgsAt(args > 0 ? args : 0);
    } catch (err) { H.ready = false; H.error = String(err && err.message || err); _simWasmX = null; }
    return H.ready;
}
function _simHeapRound(n) { return Math.ceil(n / SIM_HEAP_ALIGN) * SIM_HEAP_ALIGN; }

// Whether the wasm kernels run (every thread of this simulation: the flag
// is shared). The heap stays; only the kernels change, the same results.
function simWasmKernels(on) {
    if (!_simHeap.ready) return false;
    _simWasmOn[0] = on ? 1 : 0;
    return true;
}
function simWasmActive() { return _simHeap.ready && _simWasmX !== null && _simWasmOn[0] === 1; }

// ---- the heap ----
function _simHeapAllocImpl(Type, n, clear = true) {
    if (!simWasmInit()) return simSharedArray(Type, n);
    const H = _simHeap, len = Math.max(1, n | 0), bytes = _simHeapRound(len * Type.BYTES_PER_ELEMENT + SIM_HEAP_PAD);
    const ptr = _simHeapTake(bytes);
    // (The heap full: plain shared memory, which the Rust kernels cannot read.)
    if (ptr < 0) return new Type(new SharedArrayBuffer(Math.max(1, n) * Type.BYTES_PER_ELEMENT));
    const buf = H.memory.buffer;
    _simHeapBufs.add(buf);
    // (Only below the high-water mark; big ones by the helpers too:
    // simParallelZeroHeap.)
    const used = clear ? Math.min(bytes, H.fresh - ptr) : 0;
    if (!clear && SIM_HEAP_POISON >= 0) new Uint8Array(buf, ptr, bytes).fill(SIM_HEAP_POISON);
    if (used > 0) {
        if (typeof simParallelZeroHeap === 'function') simParallelZeroHeap(buf, ptr, used);
        else new Uint8Array(buf, ptr, used).fill(0);
    }
    const arr = new Type(buf, ptr, len);
    H.ptr.set(arr, ptr); H.size.set(arr, bytes);
    H.live += bytes; H.arrays++;
    if (H.live > H.peak) H.peak = H.live;
    if (SIM_HEAP_SITES) _simHeapSiteAlloc(ptr, bytes);
    if (_simHeapPlay.on) _simHeapPlayNote(bytes);
    return arr;
}
// Diagnostics (off): the wasm heap's allocations by call site: bytes allocated, freed, and held now.
function _simHeapSiteAlloc(p, bytes) {
    const st = String(new Error().stack).split('\n').slice(3, 8).map(l => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^ )]*\/([^\/ )?:]+)[^ )]*?:(\d+):\d+\)?/, '$1:$2')).join(' < ');
    const t =_simHeapSiteTotals.get(st) || { n: 0, bytes: 0, freedN: 0, freedBytes: 0 }; t.n++; t.bytes += bytes; _simHeapSiteTotals.set(st, t); _simHeapSiteOf.set(p, [st, bytes]);
    const H = _simHeap;
    if (H.live >= _simHeapPeakSnapAt) {
        _simHeapPeakSnapAt = H.live + (128 << 20);
        const by = new Map();
        for (const [, e] of _simHeapSiteOf) by.set(e[0], (by.get(e[0]) || 0) + e[1]);
        const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([s, b]) => [Math.round(b / 1048576), s]);
        _simHeapPeakSnaps.push({ liveMB: Math.round(H.live / 1048576), memoryMB: Math.round(H.memory.buffer.byteLength / 1048576), tick: typeof currentTick !== 'undefined' ? currentTick : null, top });
    }
}
function _simHeapSiteFree(p) {
    const e = _simHeapSiteOf.get(p); if (!e) return;
    _simHeapSiteOf.delete(p); const t = _simHeapSiteTotals.get(e[0]); if (t) { t.freedN++; t.freedBytes += e[1]; }
}

// Best fit among the free blocks, else from the top (growing the memory).
function _simHeapTake(bytes) {
    const H = _simHeap, F = H.free;
    let best = -1;
    for (let i = 0; i < F.length; i += 2) if (F[i + 1] >= bytes && (best < 0 || F[i + 1] < F[best + 1])) best = i;
    if (best >= 0) {
        const p = F[best];
        if (F[best + 1] === bytes) F.splice(best, 2);
        else { F[best] += bytes; F[best + 1] -= bytes; }
        H.fresh = p + bytes;
        return p;
    }
    const p = H.top, end = p + bytes, have = H.memory.buffer.byteLength;
    if (end > have) {
        const cur = have / SIM_HEAP_PAGE, need = Math.ceil((end - have) / SIM_HEAP_PAGE);
        if (cur + need > SIM_HEAP_MAX_PAGES) return -1;
        // (In steps of an eighth, at least 16 MB: growing is a commit.)
        const step = Math.min(SIM_HEAP_MAX_PAGES - cur, Math.max(need, Math.min(Math.ceil(cur / 8), SIM_HEAP_GROW_HEADROOM / SIM_HEAP_PAGE), 256));
        const had = H.memory.buffer.byteLength;
        try { _simWasmGrow(H.memory, step); } catch (err) { try { _simWasmGrow(H.memory, need); } catch (err2) { return -1; } }
        if (_simHeapPlay.on) _simHeapPlay.grown += H.memory.buffer.byteLength - had;
    }
    H.top = end;
    H.fresh = Math.max(p, H.hw);
    if (end > H.hw) H.hw = end;
    // (The big takes of late, fading: the room grown ahead covers two.)
    H.takeMax = Math.max(bytes, (H.takeMax || 0) * 0.95);
    _simHeapGrowAhead();
    return p;
}
// Less than an eighth left past the top: the memory grown a step on a helper
// (SIM_KERNEL_HEAP_GROW on SIM_LANE_GROW), so the allocations to come find
// it grown (a commit of 100+ MB was ~10 ms on this thread, at an
// allocation in the tick). Only when nothing else runs: never in a kernel
// run, never a second one before the first is done.
function _simHeapGrowAhead() {
    const H = _simHeap, have = H.memory.buffer.byteLength;
    let expect = 0;
    if (H.expects) for (const b of H.expects.values()) expect += b;
    // (An eighth of the heap, the allocations announced, and two of the big
    // takes of late: a small heap's eighth (a small map's match, whose units'
    // reservation is small) was less than one of them, and the next grew
    // the memory on this thread.)
    const want = Math.max(Math.min(have / 8, SIM_HEAP_GROW_HEADROOM), expect, 2 * (H.takeMax || 0));
    if (have - H.top >= want || typeof SIM_KERNEL_HEAP_GROW !== 'number' || typeof _simPool === 'undefined' || !_simPool || _simParRunning) return;
    // (Nothing waits for the growth lane: its job taken back here once done,
    // else it would stay pending, and no growth be posted again.)
    if (simParallelBackgroundPending(SIM_LANE_GROW)) { if (!simParallelBackgroundDone(SIM_LANE_GROW)) return; simParallelBackgroundWait(SIM_LANE_GROW); }
    const cur = have / SIM_HEAP_PAGE, short = Math.ceil((want - (have - H.top)) / SIM_HEAP_PAGE);
    const target = Math.min(SIM_HEAP_MAX_PAGES, cur + Math.max(256, Math.min(Math.ceil(cur / 8), SIM_HEAP_GROW_HEADROOM / SIM_HEAP_PAGE), short));
    if (target <= cur) return;
    const B = _simBgParamsByLane[SIM_LANE_GROW];
    B.fill(0); B[0] = target;
    simParallelBackground(SIM_KERNEL_HEAP_GROW, 1, SIM_LANE_GROW);
}
// Allocations of about `bytes` to come under `key` (a navigation window's
// pools): the memory grown ahead for them as well, on a helper, until
// simHeapExpectDone(key) (made, or not needed any more). (Counted down by
// any big allocation, the expectation was spent by others' before the
// window opened.)
function simHeapExpect(key, bytes) {
    const H = _simHeap;
    if (!H || !H.memory) return;
    (H.expects || (H.expects = new Map())).set(key, Math.max(0, Number(bytes) || 0));
    _simHeapGrowAhead();
}
function simHeapExpectDone(key) { const H = _simHeap; if (H && H.expects) H.expects.delete(key); }
// Whether `bytes` more fit the heap (its free blocks, the room past its top,
// the memory grown now as needed); true without a heap (plain arrays then).
// For big optional allocations (a population's reservation): an array the
// heap cannot hold is made outside it, where no Rust kernel can read it,
// and every kernel over it failed each tick from then on.
function simHeapRoom(bytes) {
    if (!simWasmInit()) return true;
    const H = _simHeap, F = H.free;
    let free = 0;
    for (let i = 1; i < F.length; i += 2) free += F[i];
    const have = H.memory.buffer.byteLength, room = have - H.top + free;
    if (room >= bytes) return true;
    const cur = have / SIM_HEAP_PAGE, need = Math.ceil((bytes - room) / SIM_HEAP_PAGE);
    if (cur + need > SIM_HEAP_MAX_PAGES) return false;
    try { _simWasmGrow(H.memory, need); return true; } catch (err) { return false; }
}
// Whether arr is in the wasm heap (the Rust kernels can read it); true
// without a heap.
function simHeapHas(arr) { return !_simHeap.ready || !!(arr && _simHeap.ptr.has(arr)); }
function _simHeapReleaseImpl(arr) {
    const H = _simHeap;
    if (!arr || _simHeapAuto.has(arr)) return;
    const p = H.ptr.get(arr);
    if (p === undefined) return;
    const s = H.size.get(arr);
    H.ptr.delete(arr); H.size.delete(arr);
    _simHeapQueue(arr, p, s);
}
// (simHeapFreeAuto: an auto array no longer the collector's, given back as
// simHeapFree's; a view, of no block of its own, never.)
function _simHeapReleaseAutoImpl(arr) {
    const H = _simHeap;
    if (!arr || !H.size.has(arr)) return;
    if (_simHeapAuto.has(arr)) { _simHeapAuto.delete(arr); if (_simHeapAutoGone) _simHeapAutoGone.unregister(arr); }
    const p = H.ptr.get(arr), s = H.size.get(arr);
    if (p === undefined) return;
    H.ptr.delete(arr); H.size.delete(arr);
    _simHeapQueue(arr, p, s);
}
// A block to give back once nothing can read it (arr: its array while
// alive, for the binding check; null when the collector took it).
function _simHeapQueue(arr, p, s) {
    const H = _simHeap;
    // (Counted: an address kept for an array holds while nothing was freed, worker.js _waiParallel.)
    H.frees++;
    // (The chains in flight now: each lane's posted count.)
    const waits = [];
    // (Not the growth lane: its kernel reads no array.)
    for (let lane = 0; lane < SIM_PAR_BG_LANES; lane++) if (lane !== SIM_LANE_GROW && simParallelBackgroundPending(lane)) waits.push(lane, _simBgPosted[lane]);
    if (SIM_HEAP_SITES) _simHeapSiteFree(p);
    H.pending.push({ arr, p, s, t: H.clock, waits });
}
// Arrays the collector gives back (simHeapArrayAuto): when one is
// collected, nothing on this thread reaches it any more (no name binds it
// either); a helper's copy is read only by a job, which the queue waits for.
const _simHeapAuto = new WeakSet();
const _simHeapAutoGone = typeof FinalizationRegistry === 'function' ? new FinalizationRegistry(h => { if ((SIM_HEAP_GC_FREE & 4) && (!SIM_HEAP_GC_FREE_SITES || new RegExp(SIM_HEAP_GC_FREE_SITES).test(h.site))) _simHeapQueue(null, h.p, h.s); }) : null;
function _simHeapAllocAutoImpl(Type, n, clear = true) {
    const arr = _simHeapAllocImpl(Type, n, clear), H = _simHeap, p = H.ptr.get(arr);
    if (p === undefined || !_simHeapAutoGone) return arr;
    _simHeapAuto.add(arr);
    // (arr its own unregister token: simHeapFreeAuto.)
    _simHeapAutoGone.register(arr, { p, s: H.size.get(arr), site: SIM_HEAP_GC_FREE_SITES ? String(new Error().stack).split('\n')[3] || '' : '' }, arr);
    return arr;
}
// Once per tick (gameTick): freed arrays that nothing can still read go
// back to the free blocks.
function simHeapSetupDone() {
    if (!_simHeap.ready) return;
    if (typeof simParallelBackgroundWaitAll === 'function') simParallelBackgroundWaitAll();
    // Setup can replace large tables several times before any tick runs.
    // At this quiescent boundary retire those old allocations before play,
    // rather than holding both copies through the first gameplay ticks.
    for (let k = 0; k < SIM_HEAP_FREE_TICKS; k++) simHeapTick();
}
function simHeapTick() {
    const H = _simHeap;
    H.clock++;
    const Q = H.pending;
    if (!Q.length) return;
    let bound = null, w = 0;
    for (let i = 0; i < Q.length; i++) {
        const e = Q[i];
        let done = H.clock - e.t >= SIM_HEAP_FREE_TICKS;
        // (A chain is done once its lane is not pending or has a newer one.)
        for (let j = 0; done && j < e.waits.length; j += 2) if (simParallelBackgroundPending(e.waits[j]) && _simBgPosted[e.waits[j]] === e.waits[j + 1]) done = false;
        if (done) {
            if (!bound) { bound = new Set(); for (const k in _simParReg) if (_simParReg[k]) bound.add(_simParReg[k]); }
            if (e.arr === null || !bound.has(e.arr)) { _simHeapGive(e.p, e.s); continue; }
        }
        Q[w++] = e;
    }
    Q.length = w;
}
// (Debug, tests: a byte (0-255) freed blocks and uncleared allocations are
// filled with, different on each peer, so that a read of memory no longer
// or not yet owned shows as a desync. -1: off.)
let SIM_HEAP_POISON = -1;
// (Debug: which collector-driven frees run (bits: 1 unit columns, 2 path
// pools, 4 auto arrays); 7: all, as normally.)
let SIM_HEAP_GC_FREE = 7;
// (Debug: only auto arrays allocated at a matching call site (a RegExp
// source against the allocating stack line) go back when collected.)
let SIM_HEAP_GC_FREE_SITES = '';
function _simHeapGive(p, s) {
    const H = _simHeap, F = H.free;
    if (SIM_HEAP_POISON >= 0 && H.memory) new Uint8Array(H.memory.buffer, p, s).fill(SIM_HEAP_POISON);
    H.live -= s; H.arrays--;
    let i = 0;
    while (i < F.length && F[i] < p) i += 2;
    F.splice(i, 0, p, s);
    // (Joined with the blocks on either side.)
    if (i + 2 < F.length && F[i] + F[i + 1] === F[i + 2]) { F[i + 1] += F[i + 3]; F.splice(i + 2, 2); }
    if (i > 0 && F[i - 2] + F[i - 1] === F[i]) { F[i - 1] += F[i + 1]; F.splice(i, 2); i -= 2; }
    // (The last block: back to the top.)
    if (F.length && F[F.length - 2] + F[F.length - 1] === H.top) { H.top = F[F.length - 2]; F.length -= 2; }
}
function _simHeapPtrImpl(arr) {
    const p = arr ? _simHeap.ptr.get(arr) : undefined;
    if (p !== undefined) return p;
    // (A view into the heap's memory: its offset. Each growth gives the
    // memory a new buffer object; the ones handed out are remembered.)
    return arr && arr.buffer && _simHeapBufs.has(arr.buffer) ? arr.byteOffset : -1;
}
const _simHeapBufs = new WeakSet();
function simHeapStats() {
    const H = _simHeap;
    let freeBytes = 0;
    for (let i = 1; i < H.free.length; i += 2) freeBytes += H.free[i];
    return { ready: H.ready, kernels: simWasmActive(), wasm64: SIM_WASM64, hash: SIM_WASM64 ? SIM_WASM64_HASH : typeof SIM_WASM_HASH === 'string' ? SIM_WASM_HASH : null, error: H.error,
        memoryMB: H.memory ? Math.round(H.memory.buffer.byteLength / 1048576) : 0, liveMB: Math.round(H.live / 1048576), peakMB: Math.round(H.peak / 1048576),
        freeMB: Math.round(freeBytes / 1048576), arrays: H.arrays, pendingFrees: H.pending.length };
}

// ---- helpers ----
// What a new helper needs (simParallelInit): the module, the memory, its stack.
function simWasmHelperPayload() {
    if (!_simHeap.ready) return null;
    const p = _simHeapTake(SIM_WASM_STACK);
    if (p < 0) return null;
    const scratch = _simHeapTake(SIM_WASM_SCRATCH), args = _simHeapTake(SIM_WASM_ARGS);
    return { module: _simHeap.module, memory: _simHeap.memory, stackTop: p + SIM_WASM_STACK, on: _simWasmOn, w64: SIM_WASM64, i64: SIM_WASM64 ? SIM_WASM64_I64 : null,
        scratch: scratch > 0 ? scratch : 0, scratchWords: scratch > 0 ? SIM_WASM_SCRATCH >> 2 : 0, args: args > 0 ? args : 0 };
}
// In a helper: its instance (none if it fails: its chunks run in JS).
function simWasmHelperInit(w) {
    try {
        SIM_WASM64 = !!w.w64; _simWShift = SIM_WASM64 ? 2 : 0; SIM_HEAP_MAX_PAGES = SIM_WASM64 ? 262144 : 65536;
        const exp = _simWasmExports(new WebAssembly.Instance(w.module, { env: { memory: w.memory } }).exports, w.i64);
        exp.__stack_pointer.value = SIM_WASM64 ? BigInt(w.stackTop) : w.stackTop;
        _simWasmOn = w.on;
        _simWasmMem = w.memory;
        // Byte addresses can exceed both the signed and unsigned 32-bit
        // ranges in memory64. Keep them as numbers until _simWEnc encodes
        // word addresses for the kernels.
        _simWasmScratch = w.scratch; _simWasmScratchWords = w.scratchWords | 0;
        _simWasmArgsAt(w.args);
        _simWasmX = exp;
    } catch (err) { _simWasmX = null; console.error('[sim helper] wasm kernels unavailable, JS kernels run here:', err && err.message || err); }
}

_simHeapAlloc = _simHeapAllocImpl;
_simHeapAllocAuto = _simHeapAllocAutoImpl;
_simHeapRelease = _simHeapReleaseImpl;
_simHeapReleaseAuto = _simHeapReleaseAutoImpl;
_simHeapPtrOf = _simHeapPtrImpl;
_simHeapViewReg = (arr, v, off) => { const p = _simHeap.ptr.get(arr); if (p !== undefined) _simHeap.ptr.set(v, p + off); };
