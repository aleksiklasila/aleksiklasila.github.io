// The units' column uploads while the camera moves (renderer3d.js _columnStoreUploadNear): with every unit moving each
// tick and six views drawn a tick (flicks, slow turns, pans, zooms, tilts, jumps), every unit on screen, by the frame
// or by what the GPU holds of it, has the drawn frame's values in the buffer; and a moving camera uploads with the
// tick's first view what the later ones come to (uploadAhead), so those upload next to nothing.
//   node tests/upload-ahead.test.cjs
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const TILE = 32, MAP = 512, CAP = 32768, BLOCK = 64, NB = CAP / BLOCK;
const r3 = vm.createContext({ window: {}, console, performance, AREA_UNIT_TILE_EQUIVALENT: 5, TILE });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/audio_visual/renderer3d.js'), 'utf8'), r3);
const Renderer = r3.window.Defence3Renderer3D;
const TYPES = { id: Int32Array, owner: Int16Array, flags: Int32Array, type: Uint8Array, vision: Uint8Array, mode: Uint8Array };
const NAMES = ['x', 'y', 'px', 'py', 'r', 'energy', 'owner', 'flags', 'id', 'type', 'facing', 'phase', 'prate', 'vision', 'mode', 'amount', 'maxEnergy'];

function run(uploadAhead, motion) {
    Renderer.uploadAhead = uploadAhead;
    let seed = 4711; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const R = Object.create(Renderer.prototype), bound = {}, gpu = { calls: 0 };
    Object.assign(R, { columnStores: [{}, {}], tmpProjection: new Float32Array(16), tmpView: new Float32Array(16), tmpViewProjection: new Float32Array(16), tmpInverseViewProjection: new Float32Array(16), orbitYaw: 0, orbitPitch: .9, cssHeight: 600 });
    R.gl = {
        ARRAY_BUFFER: 1, DYNAMIC_DRAW: 4, FLOAT: 5, INT: 6, SHORT: 7, UNSIGNED_BYTE: 8,
        createBuffer: () => ({ data: new Uint8Array(0) }), createVertexArray: () => ({}), bindVertexArray() { }, bindBuffer(t, b) { bound[t] = b; },
        bufferData(t, size) { bound[t].data = new Uint8Array(size); },
        bufferSubData(t, dst, a, from = 0, length = a.length - from) { bound[t].data.set(new Uint8Array(a.buffer, a.byteOffset + from * a.BYTES_PER_ELEMENT, length * a.BYTES_PER_ELEMENT), dst); gpu.calls++; },
        enableVertexAttribArray() { }, disableVertexAttribArray() { }, vertexAttrib1f() { }, vertexAttribPointer() { }
    };
    // (A block's units close together, as the slot allocator deals them.)
    const A = {}; for (const k of NAMES) A[k] = new (TYPES[k] || Float32Array)(CAP);
    for (let b = 0; b < NB; b++) { const bx = rnd() * (MAP - 12), by = rnd() * (MAP - 12); for (let s = b * BLOCK; s < (b + 1) * BLOCK; s++) { A.id[s] = s + 1; A.x[s] = (bx + rnd() * 12) * TILE; A.y[s] = (by + rnd() * 12) * TILE; } }
    const stamps = new Int32Array(NAMES.length * NB), cam = { centerX: MAP / 2, centerZ: MAP / 2, visibleWidth: 60, visibleHeight: 30 };
    const out = { firstCalls: 0, laterCalls: 0, laterViews: 0, laterUploading: 0, onScreen: 0 };
    for (let tick = 1, frame = 0; tick <= 60; tick++) {
        for (let s = 0; s < CAP; s++) { A.px[s] = A.x[s]; A.py[s] = A.y[s]; A.x[s] += (rnd() - .5) * 8; A.y[s] += (rnd() - .5) * 8; A.energy[s] = tick; }
        for (const k of ['x', 'y', 'px', 'py', 'energy']) stamps.fill(tick, NAMES.indexOf(k) * NB, (NAMES.indexOf(k) + 1) * NB);
        const F = { cap: CAP, n: CAP, renderMotionPad: 8 }; for (const k of NAMES) F[k] = A[k].slice();
        const C = MAP / 16, head = new Int32Array(C * C).fill(-1);
        for (let s = 0; s < CAP; s++) head[Math.min(C - 1, Math.max(0, Math.floor(F.y[s] / TILE / 16))) * C + Math.min(C - 1, Math.max(0, Math.floor(F.x[s] / TILE / 16)))] = s;
        F.renderBuckets = { columns: C, rows: C, tile: TILE, head, motion: new Float32Array(C * C) };
        F.dirty = { seq: tick, stream: 1, block: BLOCK, nb: NB, cols: NAMES, stamps: stamps.slice() };
        for (let v = 0; v < 6; v++, frame++) {
            motion(frame / 120, R, cam);
            R.buildViewProjection({ camera: cam, viewportWidth: 1200, viewportHeight: 600, worldWidth: MAP, worldHeight: MAP });
            const c0 = gpu.calls; R._columnStoreUpload(1, F); const calls = gpu.calls - c0;
            if (tick > 6) { if (v === 0) out.firstCalls += calls; else { out.laterCalls += calls; out.laterViews++; if (calls) out.laterUploading++; } }
            const S = R.columnStores[1], G = {}, M = R.tmpViewProjection;
            for (const k of NAMES) G[k] = new F[k].constructor(S.buffer.data.buffer, S.offsets.get(k), CAP);
            const on = (x, y) => { x /= TILE; y /= TILE; const w = M[3] * x + M[11] * y + M[15]; return w > 0 && Math.abs(M[0] * x + M[8] * y + M[12]) <= w && Math.abs(M[1] * x + M[9] * y + M[13]) <= w; };
            for (let s = 0; s < CAP; s++) {
                if (!on(F.x[s], F.y[s]) && !on(F.px[s], F.py[s]) && !on(G.x[s], G.y[s]) && !on(G.px[s], G.py[s])) continue;
                out.onScreen++;
                for (const k of NAMES) if (!Renderer.MODEL_ONLY_COLUMNS.includes(k) && G[k][s] !== F[k][s]) assert.fail(`tick ${tick} view ${v} slot ${s} ${k}: the GPU holds ${G[k][s]}, the frame ${F[k][s]}`);
            }
        }
    }
    assert.ok(R.columnUploadStats.near >= 55, `the near pass at every tick, not whole-map uploads: ${R.columnUploadStats.near}`);
    out.mb = R.columnUploadStats.bytes / 1e6;
    return out;
}
const CASES = {
    flick: (t, R) => { R.orbitYaw = 1.6 * Math.sin(t * 5 * Math.PI); },
    turn: (t, R) => { R.orbitYaw = t * .6; },
    tilt: (t, R) => { R.orbitPitch = .9 + .35 * Math.sin(t * 3); },
    pan: (t, R, c) => { c.centerX = MAP / 2 + 120 * Math.sin(t * 1.5); c.centerZ = MAP / 2 + 80 * Math.sin(t * 2.1); },
    zoom: (t, R, c) => { const k = 1 + .5 * Math.sin(t * 3); c.visibleWidth = 60 * k; c.visibleHeight = 30 * k; },
    jumps: (t, R, c) => { c.centerX = 60 + (Math.floor(t * 9) * 137) % (MAP - 120); R.orbitYaw = Math.floor(t * 7) * 2.4; },
    still: () => { }
};
for (const [name, motion] of Object.entries(CASES)) {
    const a = run(false, motion), b = run(true, motion), share = x => (x.laterUploading / x.laterViews * 100).toFixed(0) + '%';
    console.log(`${name.padEnd(6)} later views uploading: ${share(a)} -> ${share(b)}; calls in them ${a.laterCalls} -> ${b.laterCalls}, in the first views ${a.firstCalls} -> ${b.firstCalls}; MB ${a.mb.toFixed(0)} -> ${b.mb.toFixed(0)}; ${b.onScreen} units on screen current`);
    if (name === 'still') { assert.equal(b.laterCalls, 0); assert.equal(b.firstCalls, a.firstCalls, 'a still camera uploads what it did'); }
    else if (name !== 'jumps') assert.ok(b.laterUploading <= Math.max(a.laterUploading * .25, b.laterViews * .03), `${name}: few views between ticks upload`);
}
console.log('PASS upload-ahead');
