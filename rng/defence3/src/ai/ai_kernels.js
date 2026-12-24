"use strict";
// The kernels of the computer's teams (ai_wasm.js, made from wasm/ai/src/lib.rs) on a thread of the simulation: its own
// module over the simulation's memory. Run by the simulation's thread and by each helper when a match with an AI starts
// (match_modes.js simAiOn), never else.
const SIM_LANE_AI = 9; // (sim_parallel.js: a lane nothing else uses)
// (The last in line on every helper: the tick waits for nothing of it.)
if (!SIM_PAR_BG_ORDER.includes(SIM_LANE_AI)) SIM_PAR_BG_ORDER.push(SIM_LANE_AI);
const _AI_W = _simWK(['acq.x', 'acq.y', 'acq.own', 'acq.flags', 'acq.cmd', 'acq.id', 'acq.upt', '?ai.none', 'st.code', 'st.own', 'st.uc', 'st.brain', 'ai.tt', 'ai.to', 'ai.uty', 'ai.utv',
    'ai.part', 'ai.reg', 'ai.rst', 'ai.lid', 'ai.lrg', 'ai.lcn', 'vis.nbOff', 'vis.nb', 'vis.cellOff', 'vis.cells', 'vis.areaGrid', 'ai.ct', 'acq.cover', 'ai.ord', 'ai.ods', 'ai.in', 'ai.st', 'ai.out',
    'ai.ids', 'ai.tmp', 'ai.rc', 'ai.rw', 'ai.rl', 'ai.wk', 'ai.kt']);
// (All of it from the moment it was posted: whenever a helper comes to it, that peer's orders are the others'. So the tiles'
// kind, which a tower built or lost changes, is a copy, made by the first stage, done before the next tick begins; and
// the allocator's free counts are not looked at (an empty slab's slots are marked in acq.flags): units move and fall
// meanwhile, on each peer to places of its own, and whoever's slab had emptied by then was not counted there: a desync.)
const SIM_KERNEL_AI_TILES = 197, SIM_KERNEL_AI_CENSUS = 198, SIM_KERNEL_AI_REGION = 199, SIM_KERNEL_AI_THINK = 200;
SIM_KERNELS[SIM_KERNEL_AI_TILES] = function (R, P, chunk) { _aiRust(P, chunk, 'k_ai_tiles'); const t = chunk * P[12]; R['ai.ct'].set(R['cell.type'].subarray(t, Math.min(t + P[12], P[3] * P[4])), t); };
SIM_KERNELS[SIM_KERNEL_AI_CENSUS] = function (R, P, chunk) { _aiRust(P, chunk, 'k_ai_census'); };
SIM_KERNELS[SIM_KERNEL_AI_REGION] = function (R, P, chunk) { _aiRust(P, chunk, 'k_ai_region'); };
SIM_KERNELS[SIM_KERNEL_AI_THINK] = function (R, P, chunk) { _aiRust(P, chunk, 'k_ai_think'); };
let _aiX = null, _aiXMem = null;
// (Made as the match starts, on each thread.)
function _aiReady() {
    if (_aiX === null || _aiXMem !== _simWasmMem) {
        const bytes = Uint8Array.from(atob(AI_WASM_BIN), c => c.charCodeAt(0));
        _aiX = new WebAssembly.Instance(new WebAssembly.Module(bytes), { env: { memory: _simWasmMem } }).exports; _aiXMem = _simWasmMem;
        // (This thread's stack: neither module is inside a call when the other's runs.)
        _aiX.__stack_pointer.value = _simWasmX.__stack_pointer.value;
    }
}
function _aiRust(P, chunk, fn) {
    _aiReady();
    const A = _simWPtrs(_AI_W), I = _simWasmArgI;
    if (A === null) throw new Error(fn + ': missing heap arrays: ' + _AI_W.names.filter((nm, i) => !_simParReg[nm] && !_AI_W.opt[i]).join(' '));
    for (let i = 0; i < A.length; i++) I[SIM_RUST_W0 + i] = _simWEnc(A[i]);
    _simWasmArgF.set(P.length > 64 ? P.subarray(0, 64) : P);
    _aiX[fn](_simWasmArgsW, chunk);
}
// (Between two ticks, on the simulation's thread: lib.rs k_ai_queues.)
const _aiQP = new Float64Array(8);
function _aiQueues(tiles, counts, n) {
    _aiReady();
    const { cls } = _spClsBuild(), P = _aiQP, I = _simWasmArgI, A = [tiles, counts, cls, _ST.ctab, _ST.rrow];
    P[0] = n; P[4] = _spClasses().length; P[5] = GRID_W * GRID_H;
    for (let i = 0; i < A.length; i++) I[SIM_RUST_W0 + i] = _simWEnc(_simHeapPtrOf(A[i]));
    _simWasmArgF.set(P);
    _aiX.k_ai_queues(_simWasmArgsW, 0);
}
if (_simWasmMem !== null && _simWasmX !== null) _aiReady();
