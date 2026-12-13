// The 3D renderer's structure groups (renderer3d.js _sgkCopy / _sgkSame / _sgkGroups over wasm/src/sgr.rs
// k_struct_groups / k_struct_same) against a plain reference: each style's structures, in chunks, with their runs,
// owners, eligible bits and the towers that can sink, on random structure tables (mines' two models, unknown
// types, skipped kinds, a map edge), then the same-members check.
//   node tests/struct-groups-kernel.test.cjs
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const c = vm.createContext({ window: {}, console, AREA_UNIT_TILE_EQUIVALENT: 5, GRID_W: 300, GRID_H: 200, performance: { now: () => 0 } });
vm.runInContext(read('src/audio_visual/renderer3d.js'), c);
vm.runInContext(read('src/audio_visual/renderer.js').match(/function _cmBaseHeight[\s\S]*?\r?\n}\r?\n/)[0], c);
const ctx = {}; vm.runInNewContext(read('src/sim/sim_wasm_bin.js') + ';this.bin=SIM_WASM_BIN', ctx);
const memory = new WebAssembly.Memory({ initial: 1024, maximum: 2048, shared: true });
const inst = new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(ctx.bin, 'base64')), { env: { memory } });
const CS = 32, GW = 300, GH = 200, cap = 4096, cells = Math.ceil(GW / CS) * Math.ceil(GH / CS);
// (The stack under 1 MB, the argument block, the block from 2 MB.)
c.structKernelInstall(inst, memory, { stackTop: 1 << 20, args: (1 << 20) + 65536 }, 2 << 20, cap, cells);
assert.ok(c.structKernelLayout(cap, cells).bytes + (2 << 20) < memory.buffer.byteLength, 'block fits');

// A catalog of 6 rows x W codes: some keys with a style (two keys share one), a portal and a farm (no sinking).
const W = 7, stride = 9, styles = [], lookup = new Float32Array((6 + 8) * W * 4), figureOf = [];
const keyStyle = new Map();
const addStyle = (row, code, figure, share) => {
    let index = share !== undefined ? share : styles.length;
    if (share === undefined) { styles.push({ modelKey: 'm' + index, scaleX: 1, scaleY: 1, bakeHeight: 1, _lodFigure: figure }); figureOf.push(figure); }
    lookup[(row * W + code) * 4] = index * stride + 1;
    keyStyle.set(row * W + code, index);
    return index;
};
addStyle(0, 1, 'tower'); addStyle(0, 2, 'portal'); const shared = addStyle(0, 3, 'tower:fire'); addStyle(0, 5, 'tower:fire', shared);
addStyle(1, 0, 'barrack'); addStyle(1, 4, 'barrack:castle'); addStyle(2, 2, 'item'); addStyle(3, 1, 'farm'); addStyle(3, 2, 'item:house');
addStyle(4, 0, 'mine'); addStyle(4, 1, 'mine:empty'); addStyle(5, 0, 'astar'); /* (5, 1): none */
const A = { catalog: { width: W, lookup, styles, stride }, panels: styles.map(() => ({})) };
const R = Object.create(c.window.Defence3Renderer3D.prototype);
R.gl = {}; R.getFigureMesh = () => ({});

// The reference: as the JavaScript regroup did it.
function reference(F) {
    const groups = new Map(), elig = new Uint8Array(F.n), occ = [];
    const groupOf = (row, code) => { if (!(code >= 0 && code < W)) return null; const si = keyStyle.get(row * W + code); return si === undefined ? null : si; };
    const add = (si, s) => { let g = groups.get(si); if (!g) groups.set(si, g = { slots: [], owners: 0 }); g.slots.push(s); g.owners |= 1 << Math.max(0, Math.min(8, F.owner[s] + 1)); };
    for (let s = 0; s < F.n; s++) {
        const k = F.kind[s];
        if (k === 6 || !(k >= 0 && k <= 5)) continue;
        if (k === 4 || k === 5) { const a = groupOf(k, 0), b = groupOf(k, 1); if (a !== null) { add(a, s); elig[s] |= 1; } if (b !== null) { add(b, s); elig[s] |= 2; } continue; }
        const si = groupOf(k, k === 1 ? F.utype[s] : F.type[s]); if (si === null) continue;
        add(si, s); elig[s] = 1;
        const fig = figureOf[si], row = [...keyStyle].find(([key, v]) => v === si)[0] / W | 0;
        if ((row === 0 && fig !== 'portal') || (row === 3 && !fig.startsWith('farm'))) occ.push(F.gy[s] * GW + F.gx[s] + ':' + s);
    }
    return { groups, elig, occ };
}
let seed = 12345; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
function table(n) {
    const F = { n, cap: n + 16 };
    for (const k of ['kind', 'type', 'utype', 'owner', 'gx', 'gy']) F[k] = new Int16Array(F.cap);
    for (let s = 0; s < n; s++) {
        F.kind[s] = rnd() < .05 ? 6 : rnd() < .03 ? -1 : Math.floor(rnd() * 6);
        F.type[s] = Math.floor(rnd() * (W + 2)) - 1; F.utype[s] = Math.floor(rnd() * W);
        F.owner[s] = Math.floor(rnd() * 10) - 1;
        F.gx[s] = rnd() < .02 ? GW - 1 : Math.floor(rnd() * GW); F.gy[s] = rnd() < .02 ? GH - 1 : Math.floor(rnd() * GH);
    }
    return F;
}
const chunkOfTile = (gx, gy) => Math.floor(gy / CS) * 100 + Math.floor(gx / CS);
let checked = 0;
for (const n of [0, 1, 7, 8, 9, 500, 4096]) {
    const F = table(n);
    const L = { groups: new Map(), eligible: new Uint8Array(F.cap), occN: 0, occK: null, occS: null };
    assert.equal(R._sgkCopy(F), true, 'copied');
    assert.equal(R._sgkGroups(L, F, A), true, 'grouped');
    const ref = reference(F);
    assert.deepEqual(Array.from(L.eligible.subarray(0, n)), Array.from(ref.elig), `eligible bits (n ${n})`);
    const got = new Map(); for (const G of L.groups.values()) if (G.n) got.set(G.styleIndex, G);
    assert.deepEqual([...got.keys()].sort((a, b) => a - b), [...ref.groups.keys()].sort((a, b) => a - b), `groups (n ${n})`);
    for (const [si, g] of ref.groups) {
        const G = got.get(si);
        assert.equal(G.n, g.slots.length, `group ${si} count`);
        assert.equal(G.owners, g.owners, `group ${si} owners`);
        const slots = Array.from(G.slots.subarray(0, G.n));
        assert.deepEqual([...slots].sort((a, b) => a - b), g.slots, `group ${si} members`);
        // Runs: contiguous, each one chunk (its corner), chunks ascending and distinct, slots ascending in a run.
        let at = 0, lastChunk = -1;
        for (let r = 0; r < G.nruns; r++) {
            const ch = G.runs[3 * r], first = G.runs[3 * r + 1], count = G.runs[3 * r + 2];
            assert.equal(first, at, 'runs are contiguous'); assert.ok(count > 0 && ch > lastChunk, 'chunks ascend');
            lastChunk = ch; at += count;
            const cx = L.chunkX[ch], cz = L.chunkZ[ch];
            for (let j = first; j < first + count; j++) {
                const s = slots[j];
                assert.equal(Math.floor(F.gx[s] / CS) * CS, cx, 'slot in its chunk (x)'); assert.equal(Math.floor(F.gy[s] / CS) * CS, cz, 'slot in its chunk (z)');
                if (j > first) assert.ok(slots[j - 1] < s, 'slots ascend in a chunk');
            }
        }
        assert.equal(at, G.n, 'runs cover the group');
        // (A chunk once per group.)
        const seen = new Set(); for (const s of slots) seen.add(chunkOfTile(F.gx[s], F.gy[s]));
        assert.equal(seen.size, G.nruns, 'a run a chunk');
    }
    const occ = []; for (let i = 0; i < L.occN; i++) occ.push(L.occK[i] + ':' + L.occS[i]);
    assert.deepEqual(occ.sort(), ref.occ.sort(), `towers that can sink (n ${n})`);
    assert.equal(L.vis.length, L.chunkX.length); assert.equal(L.reach.length, L.chunkX.length);
    // Same members: the same columns again; then one value changed (each column, the last slot and one past 8s).
    if (n > 0) {
        assert.equal(R._sgkCopy(F), true); assert.equal(R._sgkSame(n), true, 'same columns are the same');
        for (const col of ['kind', 'type', 'utype', 'owner', 'gx', 'gy']) for (const s of new Set([n - 1, Math.min(n - 1, 8), 0])) {
            const G = { ...F, [col]: F[col].slice() }; G[col][s] ^= 1;
            assert.equal(R._sgkCopy(G), true); assert.equal(R._sgkSame(n), false, `${col}[${s}] changed is not the same`);
        }
        assert.equal(R._sgkCopy(F), true); assert.equal(R._sgkSame(n), true, 'the last regroup\'s columns stay the reference');
    }
    checked++;
}
// A table past the block: no room (asked again), the groups kept.
const big = table(cap + 1);
assert.equal(R._sgkCopy(big), false, 'a table past the block is refused');
console.log(`PASS struct-groups-kernel: ${checked} tables matched the reference (groups, runs, chunks, owners, eligible bits, sinking towers, same members)`);
