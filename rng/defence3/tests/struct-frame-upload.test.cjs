// The structure frames (presentation_worker.js structFrame, pres_fill.rs
// k_pres_structs) and the renderer's partial uploads of them (renderer3d.js
// _columnStoreUpload / _columnStoreUploadChanged): through random ticks
// (rows changed in random columns of every type, rows added and dropped,
// a bigger table) with the page drawing only some frames and holding some:
//   - every frame's rows equal the simulation's table byte for byte;
//   - its change list is exactly the rows that differ from the frame before
//     (when it chains on to it; the order is a list of slots, not rows);
//   - the GPU buffer holds the drawn frame's values of the drawn columns;
//   - after the start, uploads are a fraction of whole columns.
//   node tests/struct-frame-upload.test.cjs
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const src = path.join(__dirname, '../src');
let seed = 4471;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---- the presentation worker ----
const jobs = [], messages = [];
const W = vm.createContext({ console, performance, setTimeout: fn => jobs.push(fn), postMessage: m => messages.push(m) });
W.self = W;
W.importScripts = (...files) => { for (const f of files) vm.runInContext(fs.readFileSync(path.join(src, 'sim', f.split('?')[0]), 'utf8'), W); };
vm.runInContext(fs.readFileSync(path.join(src, 'sim/presentation_worker.js'), 'utf8'), W);
const send = data => {
    W.onmessage({ data });
    while (jobs.length) jobs.shift()();
    assert.equal(messages.some(m => m.type === 'error'), false, JSON.stringify(messages.filter(m => m.type === 'error')));
};
const SPEC = vm.runInContext('SIM_STRUCT_SPEC', W);
const H = require('./present-sim.cjs')(W, 64, { pixels: true });
for (let s = 0; s < 64; s++) H.C.stIx[s] = s + 1;
H.M.id.fill(-1); H.C.id.fill(-1);
for (let s = 0; s < 8; s++) { H.C.id[s] = H.M.id[s] = s + 1; H.C.live[s] = 1; H.C.x[s] = H.C.prevX[s] = 100 + s * 20; H.C.y[s] = H.C.prevY[s] = 100; H.M.type[s] = 1; }
send(H.bind({ epoch: 1, generation: 1, metaRev: new Int32Array(new SharedArrayBuffer(4)) }));
send({ type: 'strings', strings: [''] });
send({ type: 'ready' });

// ---- the simulation's structure table (in its heap) ----
let T = null, cap = 0, n = 0, rev = 0;
function table(newCap) {
    const b = H.arr(Uint8Array, newCap * SPEC.slotBytes + 16), T2 = W.simTableViews(SPEC, H.memory.buffer, newCap, b.byteOffset);
    if (T) for (const k of [...SPEC.f32, ...SPEC.i32, 'order', ...SPEC.i16, ...SPEC.u8]) T2[k].set(T[k].subarray(0, n));
    T = T2; cap = newCap;
}
const NAMES = [...SPEC.f32, ...SPEC.i32, 'order', ...SPEC.i16, ...SPEC.u8];
function put(s) {
    for (const k of NAMES) {
        const a = T[k];
        a[s] = a instanceof Float32Array ? (rnd() - .5) * 1000 : a instanceof Uint8Array ? Math.floor(rnd() * 3) : Math.floor((rnd() - .5) * 2000);
    }
    T.alive[s] = 1;
}
function change() {
    // (Now and then the order rewritten: a metadata cycle's pass.)
    if (rnd() < .05) { for (let s = 0; s < n; s++) T.order[s] = (s * 7 + Math.floor(rnd() * 3)) % n; return; }
    const s = Math.floor(rnd() * n), k = NAMES[Math.floor(rnd() * NAMES.length)], a = T[k];
    if (a instanceof Float32Array) a[s] = rnd() < .1 ? (Object.is(a[s], -0) ? 0 : -0) : a[s] + 1 + rnd();
    else a[s] = a[s] + 1;
}

// ---- the renderer, on a GPU that keeps its buffers' bytes ----
const r3 = vm.createContext({ window: {}, console, performance, AREA_UNIT_TILE_EQUIVALENT: 5 });
vm.runInContext(fs.readFileSync(path.join(src, 'audio_visual/renderer3d.js'), 'utf8'), r3);
const R = Object.create(r3.window.Defence3Renderer3D.prototype);
const bound = {}, up = { bytes: 0, whole: 0 };
R.gl = {
    ARRAY_BUFFER: 1, DYNAMIC_DRAW: 4, FLOAT: 5, INT: 6, SHORT: 7, UNSIGNED_BYTE: 8,
    createBuffer: () => ({ data: new Uint8Array(0) }), createVertexArray: () => ({}), bindVertexArray() { },
    bindBuffer(t, b) { bound[t] = b; },
    bufferData(t, size) { bound[t].data = new Uint8Array(size); },
    bufferSubData(t, dst, a, from = 0, length = a.length - from) {
        const bytes = new Uint8Array(a.buffer, a.byteOffset + from * a.BYTES_PER_ELEMENT, length * a.BYTES_PER_ELEMENT);
        assert.ok(dst >= 0 && dst + bytes.length <= bound[t].data.length, 'upload inside the buffer');
        bound[t].data.set(bytes, dst); up.bytes += bytes.length;
    },
    enableVertexAttribArray() { }, disableVertexAttribArray() { }, vertexAttrib1f() { }, vertexAttribPointer() { }
};
R.columnStores = [{}, {}];
const GPU_COLS = ['x', 'y', 'energy', 'owner', 'flags', 'alive', 'kind', 'angle', 'type', 'utype', 'vision', 'amount'];
// (As sim_frame_world.js pageApplyStructures makes the page's table.)
function pageTable(t) {
    const F = W.simTableViews(SPEC, t.buf, t.cap, t.off);
    F.n = t.n;
    const D = t.dirty;
    F.dirty = { seq: D.seq, stream: D.stream, block: D.block, nb: D.nb, cols: D.cols, stamps: new Int32Array(F.buf, D.offset, D.cols.length * D.nb) };
    return F;
}
const bits = a => a.BYTES_PER_ELEMENT === 4 ? new Int32Array(a.buffer, a.byteOffset, a.length) : a;
const snap = F => { const o = { n: F.n }; for (const k of NAMES) o[k] = bits(F[k]).slice(0, F.n); return o; };

let frames = 0, drawn = 0, chained = 0, listed = 0, lastSseq = -1, last = null;
const held = [];
table(1999);
n = 900;
for (let s = 0; s < n; s++) put(s);
for (let tick = 1; tick <= 400; tick++) {
    const k = rnd() < .1 ? 0 : Math.floor(rnd() * 30);
    for (let i = 0; i < k; i++) change();
    if (rnd() < .06 && n + 150 <= cap) { for (let s = n; s < n + 150; s++) put(s); n += 150; }
    if (rnd() < .04 && n > 400) { for (let s = n - 100; s < n; s++) T.alive[s] = 0; n -= 100; }
    if (tick === 250) table(3001);
    send({ type: 'structures', table: { buf: H.memory.buffer, off: T.x.byteOffset, bytes: cap * SPEC.slotBytes, cap, n, count: n, mver: 1 }, revision: ++rev });
    send({ type: 'tick', epoch: 1, tick, time: tick, rate: 20, player: 0, areaUnit: 2, n: 8 });
    for (const m of messages.splice(0)) {
        if (m.type !== 'presentation') continue;
        if (m.world.units) send({ type: 'release', rid: m.world.units.rid, gen: m.world.units.gen });
        if (!m.world.structures) continue;
        const t = m.world.structures;
        frames++;
        assert.ok(t.rid > 0 && t.buf === vm.runInContext('pm.mem.buffer', W), 'a region of the worker\'s memory');
        const F = pageTable(t), now = snap(F);
        // The rows as the simulation's table.
        for (const k of NAMES) { const a = bits(T[k]), b = now[k]; for (let s = 0; s < n; s++) if (a[s] !== b[s]) assert.fail(`tick ${tick} row ${s} ${k}: ${b[s]} for ${a[s]}`); }
        // Its changes: exactly the rows that differ from the frame before.
        if (t.chg && last && t.sseqFrom === lastSseq) {
            chained++;
            const want = [];
            for (let s = 0; s < F.n; s++) { let d = s >= last.n; for (const k of NAMES) if (k !== 'order' && !d && now[k][s] !== last[k][s]) d = true; if (d) want.push(s); }
            assert.deepEqual([...t.chg], want, `tick ${tick}: the rows listed`);
            listed += want.length;
        }
        last = now; lastSseq = t.sseq;
        if (rnd() < .65) {
            const before = up.bytes;
            R._columnStoreUpload(0, F);
            drawn++;
            const S = R.columnStores[0], data = S.buffer.data;
            for (const name of GPU_COLS) {
                const a = bits(F[name]), off = S.offsets.get(name), g = new a.constructor(data.buffer, data.byteOffset + off, F.n);
                for (let s = 0; s < F.n; s++) if (g[s] !== a[s]) assert.fail(`tick ${tick} row ${s} ${name}: the GPU holds ${g[s]} for ${a[s]}`);
                if (tick > 5) up.whole += F.n * F[name].BYTES_PER_ELEMENT;
            }
            if (tick <= 5) up.bytes = before;
        }
        held.push(t);
        while (held.length > 1 + (rnd() < .3 ? 1 : 0)) { const h = held.shift(); send({ type: 'release', rid: h.rid, gen: h.gen }); }
    }
}
assert.ok(frames > 350 && drawn > 200, `frames ${frames}, drawn ${drawn}`);
assert.ok(chained > 300, `change lists chained: ${chained}`);
assert.ok(up.bytes < up.whole * .5, `uploaded ${up.bytes} of ${up.whole} bytes`);
console.log(`PASS struct-frame-upload: ${frames} frames equal the table, ${chained} change lists exact (${listed} rows), ${drawn} drawn matched on the GPU; uploaded ${(up.bytes / up.whole * 100).toFixed(1)}% of whole columns`);
