// The links' costs and choices (wasm/src/cld.rs) against a plain search of the whole map with the same step costs:
// random walls, four pairs, two players. The way chosen costs about what the best one does, never a way there is none
// of, and a unit that came out is never sent back in.
//   node tests/cloud-portal-links.test.cjs
'use strict';
const assert = require('node:assert/strict');
const { match } = require('./cloud-portal-common.cjs');
const r = match(`
    const W = GRID_W, N = W * GRID_H, out = { n: 0, portal: 0, only: 0, none: 0, bad: [], back: 0, ratios: [], errs: [] };
    let sd = 7; const R = n => (sd = sd * 16807 % 2147483647) % n;
    build(true);
    for (let k = 0; k < 60; k++) { const x = x0 + R(x1 - x0 - 12), y = y0 + R(y1 - y0 - 12), len = 4 + R(22), v = R(2); for (let i = 0; i < len; i++) { const a = v ? x : x + i, b = v ? y + i : y; if (a < x1 && b < y1) setWall(a, b, true); } }
    // (An island: reached only by a portal.)
    for (let y = 80; y <= 92; y++) for (let x = 90; x <= 104; x++) setWall(x, y, y === 80 || y === 92 || x === 90 || x === 104);
    const at = [['cloud_0a', 14, 14], ['cloud_0b', 110, 108], ['cloud_1a', 20, 100], ['cloud_1b', 96, 86], ['cloud_2a', 56, 40], ['cloud_2b', 74, 44], ['cloud_3a', 30, 60], ['cloud_3b', 100, 20]];
    for (const [t, x, y] of at) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) setWall(x + a, y + b, false); cloud(t, x, y, 0); }
    for (const [t, x, y] of at.slice(0, 2)) { setWall(x + 3, y + 3 > y1 ? y - 3 : y + 3, false); cloud(t, x + 3 > x1 ? x - 3 : x + 3, y + 3 > y1 ? y - 3 : y + 3, 1); }
    settle(); settle();
    const nav = _nav[0], cost = nav.cost, wall = nav.wall;
    // The costs of every tile's way to dest: through the portals of player o (null: on foot), by a bucket queue.
    const field = (dest, o) => {
        const D = new Int32Array(N).fill(1e9), B = [[dest]]; D[dest] = 0;
        const P = o === null ? null : Array.from(nav.portals.subarray(o * 8, o * 8 + 8));
        const gate = new Map(); if (P) P.forEach((t, a) => { if (t >= 0 && P[a ^ 1] >= 0) for (const d of [-W, W, -1, 1]) if (!wall[t + d]) { const u = P[a ^ 1]; const l = gate.get(t + d) || []; for (const e of [-W, W, -1, 1]) if (!wall[u + e]) l.push(u + e); gate.set(t + d, l); } });
        for (let d = 0; d < B.length; d++) for (let i = 0; B[d] && i < B[d].length; i++) {
            const t = B[d][i]; if (D[t] !== d) continue;
            const c = cost[t];
            for (const e of [-W, W, -1, 1]) { const n = t + e; if (n < 0 || n >= N || (Math.abs(e) === 1 && ((n / W) | 0) !== ((t / W) | 0)) || wall[n]) continue; if (d + c < D[n]) { D[n] = d + c; (B[d + c] ||= []).push(n); } }
            for (const n of gate.get(t) || []) if (d + 2 < D[n]) { D[n] = d + 2; (B[d + 2] ||= []).push(n); }
        }
        return D;
    };
    const L = navPortalLinks(0), open = () => { for (;;) { const x = x0 + R(x1 - x0), y = y0 + R(y1 - y0); if (!wall[y * W + x]) return y * W + x; } };
    for (let k = 0; k < 40; k++) {
        const dest = k % 8 ? open() : (82 + R(9)) * W + 92 + R(11);
        if (wall[dest]) continue;
        for (const o of [0, 1]) {
            const foot = field(dest, null), all = field(dest, o);
            for (let j = 0; j < 60; j++) {
                const t = open(); out.n++;
                const c = _simWasmX.cld_costs(L, o, t, dest), a = _simWasmX.cld_choice(L, o, t, dest), f = foot[t], b = all[t];
                const j2 = navReachable(0, t, dest, o);
                if (j2 !== b < 1e9) out.errs.push(['reach', t, dest, o, j2, b]);
                if (b >= 1e9) { out.none++; if (a >= 0) out.errs.push(['a way there is none of', t, dest, o]); continue; }
                if (f >= 1e9) { out.only++; if (a < 0) out.errs.push(['the only way missed', t, dest, o]); }
                if (a >= 0) {
                    out.portal++;
                    // What its choice costs: to the portal on foot, across, and the best from there.
                    const p = nav.portals[o * 8 + a], q = nav.portals[o * 8 + (a ^ 1)];
                    let to = 1e9; const fp = field(t, null); for (const d of [-W, W, -1, 1]) if (!wall[p + d]) to = Math.min(to, fp[p + d]);
                    let on = 1e9; for (const d of [-W, W, -1, 1]) if (!wall[q + d]) on = Math.min(on, all[q + d]);
                    out.ratios.push((to + 2 + on) / Math.max(1, b));
                    if (to + 2 + on > b * 1.3 + 14) out.bad.push([t, dest, o, a, to + 2 + on, b]);
                } else if (f > b * 1.3 + 14) out.bad.push([t, dest, o, 'walk', f, b]);
            }
            // Out of any portal (chosen for this destination), never straight back in.
            for (let a = 0; a < 8; a++) { const q = nav.portals[o * 8 + a]; if (q < 0) continue; for (const d of [-W, W, -1, 1]) { const t = q + d; if (wall[t]) continue; const c = _simWasmX.cld_choice(L, o, t, dest, a + 1); if (c !== a) continue; const p2 = nav.portals[o * 8 + (a ^ 1)]; let back = false; for (const e of [-W, W, -1, 1]) if (!wall[p2 + e] && _simWasmX.cld_choice(L, o, p2 + e, dest, (a ^ 1) + 1) === (a ^ 1)) back = true; if (back) { out.back++; if (out.back <= 4) (out.backs ||= []).push({ o, a, t, dest, comps: [t, p2 - W, p2 + W, p2 - 1, p2 + 1, dest].map(x => wall[x] ? -1 : navCompOf(0, x)), ch: [t, p2 - W, p2 + W, p2 - 1, p2 + 1].map(x => _simWasmX.cld_choice(L, o, x, dest)), costs: [t, p2 - W, p2 + W, p2 - 1, p2 + 1].map(x => { const v = _simWasmX.cld_costs(L, o, x, dest); return [v >>> 16, v & 65535, foot[x], all[x]]; }) }); } } }
        }
    }
    out.ratios.sort((a, b) => a - b); out.mean = out.ratios.reduce((a, b) => a + b, 0) / out.ratios.length; out.p99 = out.ratios[Math.floor(out.ratios.length * .99)]; delete out.ratios;
    return out;`);
console.log(JSON.stringify({ ...r, bad: r.bad.length, errs: r.errs.length }), JSON.stringify(r.bad.slice(0, 6)), JSON.stringify(r.errs.slice(0, 6)), JSON.stringify(r.backs || ''));
assert.ok(r.portal > 200 && r.only > 20, 'the mix has both');
assert.deepEqual(r.errs, [], 'reach and only ways exact');
assert.equal(r.back, 0, 'no unit sent back and forth');
assert.ok(r.bad.length <= r.n * .01, 'choices near the best: ' + r.bad.length + ' of ' + r.n);
assert.ok(r.mean < 1.06, 'mean cost against the best: ' + r.mean);
console.log('PASS cloud portal links against a full search');
process.exit(0);
