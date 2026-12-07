'use strict';
// How well units in a scene's crowds follow their orders: every non-worker mover's standing share (no motion on a
// step while walking, mvOn 1) and long stalls, plus ORDERS: units picked inside crowds, each sent alone to a point
// some tiles away (a player's move / rally click), timed to their first motion and their arrival.
// node --max-old-space-size=8000 tests/mover-flow-probe.cjs <scene.json|.gz> [dk=1] [ticks=600] [warm=20] [helpers=0]
// Env: ORDERS=n[:seed[:dmin[:dmax]]] (default 40:1:8:20 tiles; 0 none), CROWD=k (neighbours within 1.5 tiles to count
// as in a crowd, default 5), TRACE=id (each step), DUMP=id@step[,id@step] (its neighbours then), ALL=1 (orders also to
// workers), OWNER=o (only that owner's units ordered), JSON=file (raw results).
const path = require('node:path'), fs = require('node:fs'), zlib = require('node:zlib');
globalThis.self = { crossOriginIsolated: true };
const T = __dirname;
const H = require(path.join(T, 'net-harness.cjs'));
const [sceneArg, dkArg, ticksArg, warmArg, helpersArg] = process.argv.slice(2);
const dk = Number(dkArg) || 1, TICKS = Number(ticksArg) || 600, WARM = Number(warmArg) || 20, HELPERS = Number(helpersArg) || 0;
const [oN, oSeed, oMin, oMax] = (process.env.ORDERS || '40').split(':').map(Number);
(async () => {
    const controls = { ...H.SMALL_MATCH_CONTROLS };
    const world = new H.World({ controls, hashEvery: 1e9 });
    const host = world.spawn('host', { controls, simWorker: false });
    const raw = fs.readFileSync(path.resolve(sceneArg));
    const text = raw[0] === 0x1f ? zlib.gunzipSync(raw).toString() : raw.toString();
    const trimmed = text.trimStart();
    host.scratch.records = trimmed[0] === '[' ? JSON.parse(trimmed) : trimmed.split('\n').filter(Boolean).map(l => JSON.parse(l));
    host.scratch.scene = host.eval('(() => { const r = soloSceneReader(); for (const a of __scratch.records) r.line(JSON.stringify(a)); return r.finish(); })()');
    host.scratch.records = null;
    host.eval('document.getElementById("starting-resources-popup").classList.add("hidden")');
    let done = false, error;
    host.eval('restoreSoloGameSnapshot(__scratch.scene)').then(() => done = true, e => { done = true; error = e; });
    while (!done) await world.run(20);
    if (error) throw error;
    if (HELPERS > 0) { host.scratch.Worker = require(path.join(T, 'real-sim-helper.cjs')); host.eval(`Worker = __scratch.Worker; navigator.hardwareConcurrency = 32; simParallelInit('', ${HELPERS})`); }
    host.eval('simDk=' + dk + ';netStepTicks=()=>' + dk);
    const g0 = Number(host.eval('gameTime'));
    while (Number(host.eval('gameTime')) < g0 + WARM) host.eval('gameTick()');
    host.scratch.cfg = { n: oN || 0, seed: oSeed || 1, dmin: oMin || 8, dmax: oMax || 20, crowd: Number(process.env.CROWD || 5), all: !!process.env.ALL, group: Number(process.env.GROUP || 1),
        owner: process.env.OWNER != null ? Number(process.env.OWNER) : -1, trace: Number(process.env.TRACE || -1), dbgs: !!process.env.DBGS,
        dump: (process.env.DUMP || '').split(',').filter(Boolean).map(t => t.split('@').map(Number)) };
    // Orders: units with at least `crowd` others within 1.5 tiles, in a seeded random order; each a point dmin..dmax
    // tiles away on an open tile (no wall for ground units).
    console.log(host.eval(`(() => { const C = __scratch.cfg, c = _simUnitState.columns, own = _simUnitState.owners, n = own.length, k8 = 0.125;
        let r = C.seed >>> 0; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
        const cell = new Map(), key = (x, y) => (Math.floor(y / TILE) * 4096 + Math.floor(x / TILE));
        for (let s = 0; s < n; s++) { const u = own.at(s); if (!u || c.dead[s]) continue; const k = key(c.x[s] * k8, c.y[s] * k8); let a = cell.get(k); if (!a) cell.set(k, a = []); a.push(s); }
        const pick = [];
        for (let s = 0; s < n; s++) { const u = own.at(s); if (!u || c.dead[s] || !(c.energy[s] > 0)) continue; if (!C.all && c.isWk[s]) continue; if (C.owner >= 0 && c.owner[s] !== C.owner) continue;
            const tn = _simUnitTypeNames[c.upT[s]]; if (tn === 'king') continue;
            const x = c.x[s] * k8, y = c.y[s] * k8, gx = Math.floor(x / TILE), gy = Math.floor(y / TILE); let m = 0;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const a = cell.get((gy + dy) * 4096 + gx + dx); if (!a) continue; for (const q of a) if (q !== s && Math.hypot(c.x[q] * k8 - x, c.y[q] * k8 - y) < TILE * 1.5) m++; }
            if (m >= C.crowd) pick.push(s); }
        for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = pick[i]; pick[i] = pick[j]; pick[j] = t; }
        const W = simMoveWallGrid(), out = []; const used = new Set();
        for (const s of pick) { if (out.length >= C.n) break; const u = own.at(s), x = c.x[s] * k8, y = c.y[s] * k8; let tx = -1, ty = -1;
            for (let tries = 0; tries < 60; tries++) { const a = rnd() * Math.PI * 2, d = C.dmin + rnd() * (C.dmax - C.dmin); const gx = Math.floor(x / TILE + Math.cos(a) * d), gy = Math.floor(y / TILE + Math.sin(a) * d);
                if (gx < 1 || gy < 1 || gx >= GRID_W - 1 || gy >= GRID_H - 1 || W[gy * GRID_W + gx]) continue; tx = gx; ty = gy; break; }
            if (tx < 0 || used.has(u.id)) continue; used.add(u.id);
            // (GROUP=k: with its k - 1 nearest own movers (within 4 tiles, not yet ordered), one order for all, as a box
            // selection's; each listed as an order of its own.)
            const grp = [s];
            if (C.group > 1) { const gx = Math.floor(x / TILE), gy = Math.floor(y / TILE), near = [];
                for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const a = cell.get((gy + dy) * 4096 + gx + dx); if (!a) continue;
                    for (const q of a) { const v = own.at(q); if (q === s || !v || c.dead[q] || !(c.energy[q] > 0) || c.owner[q] !== c.owner[s] || used.has(v.id) || (!C.all && c.isWk[q]) || _simUnitTypeNames[c.upT[q]] === 'king') continue;
                        near.push([Math.hypot(c.x[q] * k8 - x, c.y[q] * k8 - y), q]); } }
                near.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
                for (const [, q] of near.slice(0, C.group - 1)) { grp.push(q); used.add(own.at(q).id); } }
            processAction(sanitizeAction({ action: 'move', unitIds: grp.map(q => own.at(q).id), targetX: tx * TILE + TILE / 2, targetY: ty * TILE + TILE / 2 }), c.owner[s]);
            for (const q of grp.slice(1)) { const qx = c.x[q] * k8, qy = c.y[q] * k8;
                out.push({ id: own.at(q).id, s: q, tn: _simUnitTypeNames[c.upT[q]], x0: qx, y0: qy, tx: tx * TILE + TILE / 2, ty: ty * TILE + TILE / 2, d: Math.hypot(tx * TILE + TILE / 2 - qx, ty * TILE + TILE / 2 - qy), first: -1, arrive: -1, stand: 0, walk: 0, maxStall: 0, stall: 0, px: x, py: y, path: 0 }); }
            out.push({ id: u.id, s, tn: _simUnitTypeNames[c.upT[s]], x0: x, y0: y, tx: tx * TILE + TILE / 2, ty: ty * TILE + TILE / 2, d: Math.hypot(tx * TILE + TILE / 2 - x, ty * TILE + TILE / 2 - y), first: -1, arrive: -1, stand: 0, walk: 0, maxStall: 0, stall: 0, px: x, py: y, path: 0 }); }
        __scratch.ord = out; __scratch.st = { steps: 0, by: {} };
        return 'orders ' + out.length + ' (of ' + pick.length + ' crowd units)'; })()`));
    const steps = Math.max(1, Math.round(TICKS / dk)), t0 = Date.now();
    for (let i = 0; i < steps; i++) {
        host.eval('gameTick()');
        host.eval(`(() => { const C = __scratch.cfg, c = _simUnitState.columns, own = _simUnitState.owners, n = own.length, S = __scratch.st, k8 = 0.125;
            S.steps++;
            const P = S.prev || (S.prev = new Map()), by = S.by;
            for (let s = 0; s < n; s++) { const u = own.at(s); if (!u || c.dead[s] || c.isWk[s]) continue; const id = u.id, x = c.x[s] * k8, y = c.y[s] * k8; let p = P.get(id);
                if (!p) { P.set(id, p = { x, y, st: 0 }); continue; }
                if (c.mvOn[s] === 1) { const tn = _simUnitTypeNames[c.upT[s]]; const b = by[tn] || (by[tn] = { walk: 0, stand: 0, long: 0 }); b.walk++;
                    const mv = Math.hypot(x - p.x, y - p.y); if (mv < 0.5) { b.stand++; p.st++; if (p.st * simDk >= 60) b.long++; } else p.st = 0; } else p.st = 0;
                p.x = x; p.y = y; }
            for (const o of __scratch.ord) { if (o.arrive >= 0) continue; let s = o.s, u = own.at(s); if (!u || u.id !== o.id) { o.s = -1; for (let q = 0; q < n; q++) { const v = own.at(q); if (v && v.id === o.id && !c.dead[q]) { o.s = q; break; } } s = o.s; u = s >= 0 ? own.at(s) : null; } /* (slots move: the online relayout) */ if (!u || c.dead[s]) { o.arrive = -2; continue; }
                const x = c.x[s] * k8, y = c.y[s] * k8, step = Math.hypot(x - o.px, y - o.py); o.path += step;
                if (o.first < 0 && Math.hypot(x - o.x0, y - o.y0) > 8) o.first = S.steps * simDk;
                if (c.mvOn[s] === 1) { o.walk++; if (step < 0.5) { o.stand++; o.stall++; if (o.stall > o.maxStall) o.maxStall = o.stall; } else o.stall = 0; }
                if (Math.hypot(x - o.tx, y - o.ty) < TILE * 1.5 || (c.mvOn[s] !== 1 && c.commandState[s] === 0)) { o.arrive = S.steps * simDk; o.end = Math.hypot(x - o.tx, y - o.ty); }
                o.px = x; o.py = y; }
            if (C.trace >= 0) for (let s = 0; s < n; s++) { const u = own.at(s); if (!u || u.id !== C.trace) continue; const st = c.mvSteer, b = s * SIM_STEER_W;
                (S.tr || (S.tr = [])).push([S.steps, (c.x[s] * k8 / TILE).toFixed(2), (c.y[s] * k8 / TILE).toFixed(2), 'v', c.vx[s].toFixed(2), c.vy[s].toFixed(2), 'on', c.mvOn[s], 'fl', c.mvFlags[s], 'dest', c.mvDest[s] % GRID_W, (c.mvDest[s] / GRID_W) | 0, 'cv', st[b + SIM_ST_CVX].toFixed(2), st[b + SIM_ST_CVY].toFixed(2), 'sig', c.occSig ? (c.occSig[s] >>> 0).toString(16) : '-', 'ev', c.mvEv ? c.mvEv[s] : '-', 'gt', gameTime, ...(C.dbgs ? ['dbgs', Array.from(new Uint32Array(_simWasmMem.buffer, _simWasmArgs + 1700 * 4, 28)).join(',')] : [])].join(' ')); if (C.dbgs) { new Uint32Array(_simWasmMem.buffer, _simWasmArgs + 1700 * 4, 28).fill(0); new Uint32Array(_simWasmMem.buffer, _simWasmArgs + 1699 * 4, 1)[0] = s + 1; } }
            for (const [id, at] of C.dump) if (at === S.steps) { let me = -1; for (let s = 0; s < n; s++) { const u = own.at(s); if (u && u.id === id) me = s; } if (me < 0) continue;
                const mx = c.x[me] * k8, my = c.y[me] * k8, lines = ['dump ' + id + ' step ' + at + ' at ' + (mx / TILE).toFixed(2) + ',' + (my / TILE).toFixed(2)];
                for (let s = 0; s < n; s++) { const u = own.at(s); if (!u || c.dead[s]) continue; const x = c.x[s] * k8, y = c.y[s] * k8, d = Math.hypot(x - mx, y - my); if (d > 48) continue; const st = c.mvSteer, b = s * SIM_STEER_W;
                    lines.push(['  ', u.id, _simUnitTypeNames[c.upT[s]], 'own', c.owner[s], 'rel', ((x - mx)).toFixed(1), ((y - my)).toFixed(1), 'r', c.r[s], 'on', c.mvOn[s], 'fl', c.mvFlags[s], 'cm', c.cmMode ? c.cmMode[s] : '-', 'dest', c.mvDest[s] % GRID_W, (c.mvDest[s] / GRID_W) | 0, 'v', c.vx[s].toFixed(2), c.vy[s].toFixed(2), 'cv', ...(() => { const fv = new Float32Array(st.buffer, st.byteOffset, st.length), iv = new Int32Array(st.buffer, st.byteOffset, st.length), sh = Math.max(0, 32 - Math.clz32(Math.max(GRID_W, GRID_H) * TILE) - 15), cn = iv[b + SIM_ST_CN]; return [fv[b + SIM_ST_CVX].toFixed(2), fv[b + SIM_ST_CVY].toFixed(2), 'tg', cn === -1 ? '-' : (((cn & 0xffff) << sh) / TILE).toFixed(2) + ',' + ((((cn >>> 16) & 0xffff) << sh) / TILE).toFixed(2), 'std', iv[b + SIM_ST_STEADY]]; })(), 'sig', c.occSig ? (c.occSig[s] >>> 0).toString(16) : '-', 'cmd', c.commandState[s], 'rte', c.rtEnd ? (c.rtEnd[s] < 0 ? -1 : (c.rtEnd[s] % GRID_W) + ',' + ((c.rtEnd[s] / GRID_W) | 0)) : '-', 'cw', c.cwNear ? c.cwNear[s] + '@' + (c.cwTick[s] - gameTime) : '-', 'nld', c.mvNavLD ? c.mvNavLD[s] : '-', 'stk', (_occ.rec[s * 4 + 2] >>> 24) & 63, 'ow', _occ.rec[s * 4 + 2] & 255,'ws', c.wkS ? SIM_WS_NAMES[c.wkS[s] & 31] : '-'].join(' ')); }
                // (The ground plane's cells around it, 4 px each: X taken, o its own footprint, # a wall tile, . free.)
                const O = _occ, MY = typeof SIM_OCCUPANCY_MARGIN_ROWS !== 'undefined' ? SIM_OCCUPANCY_MARGIN_ROWS : 0, lay = (O.rec[me * 4 + 2] >> 8) & 255, wv = O.rec[me * 4 + 2] & 255, cq = O.cell;
                const ax = Math.floor((O.rec[me * 4] - ((wv - 1) * cq >> 1)) / cq), ay = Math.floor((O.rec[me * 4 + 1] - ((wv - 1) * cq >> 1)) / cq), WG = simMoveWallGrid(), cpt = SIM_OCCUPANCY_SUBCELLS;
                const plane = O.stride * (O.h + 2 * MY);
                for (let yy = ay - 10; yy < ay + wv + 10; yy++) { let l = '   '; for (let xx = ax - 10; xx < ax + wv + 10; xx++) {
                    const bit = (O.bits[lay * plane + (yy + MY) * O.stride + (xx >> 5)] >>> (xx & 31)) & 1, mine = xx >= ax && xx < ax + wv && yy >= ay && yy < ay + wv, wall = WG[Math.floor(yy / cpt) * GRID_W + Math.floor(xx / cpt)];
                    l += mine ? 'o' : bit ? 'X' : wall ? '#' : '.'; } lines.push(l); }
                (S.tr || (S.tr = [])).push(lines.join(String.fromCharCode(10))); }
        })()`);
    }
    const TILE = Number(host.eval('TILE'));
    const R = JSON.parse(host.eval(`JSON.stringify({ by: __scratch.st.by, ord: __scratch.ord.map(o => ({ id: o.id, tn: o.tn, d: o.d, first: o.first, arrive: o.arrive, stand: o.stand, walk: o.walk, maxStall: o.maxStall, path: o.path, end: o.end })), tr: __scratch.st.tr || [],
        hash: (() => { const c = _simUnitState.columns, own = _simUnitState.owners; let h = 0; for (let s = 0; s < own.length; s++) { const u = own.at(s); if (!u || c.dead[s]) continue; h = (Math.imul(h, 31) + c.x[s] * 7 + c.y[s] * 13 + u.id) | 0; } return h >>> 0; })() })`));
    for (const l of R.tr) console.log(l);
    // STALLED=n: the movers standing the longest at the end (where, their destination, how far from it).
    if (process.env.STALLED) console.log(host.eval(`(() => { const c = _simUnitState.columns, own = _simUnitState.owners, P = __scratch.st.prev, out = [];
        for (let s = 0; s < own.length; s++) { const u = own.at(s); if (!u || c.dead[s] || c.isWk[s] || c.mvOn[s] !== 1) continue; const p = P.get(u.id); if (!p || p.st * simDk < 60) continue;
            const x = c.x[s] * 0.125 / TILE, y = c.y[s] * 0.125 / TILE, dx = c.mvDest[s] % GRID_W, dy = (c.mvDest[s] / GRID_W) | 0;
            out.push([p.st * simDk, u.id, _simUnitTypeNames[c.upT[s]], x.toFixed(1) + ',' + y.toFixed(1), 'dest', dx + ',' + dy, 'd', Math.hypot(dx + .5 - x, dy + .5 - y).toFixed(1), 'cm', c.cmMode[s], 'fl', c.mvFlags[s]]); }
        out.sort((a, b) => b[0] - a[0]); const g = {}; for (const o of out) { const k = o[5]; g[k] = (g[k] || 0) + 1; }
        return 'stalled >= 60 ticks: ' + out.length + ' by destination ' + JSON.stringify(g) + String.fromCharCode(10) + out.slice(0, ${Number(process.env.STALLED)}).map(o => o.join(' ')).join(String.fromCharCode(10)); })()`));
    console.log(`dk ${dk}, ${steps} steps, ${((Date.now() - t0) / steps).toFixed(1)} ms/step, position hash ${R.hash}`);
    console.log('movers (non-workers, mvOn 1):'.padEnd(30), 'walk-steps', 'standing%', 'stalled>=60t%');
    let tw = 0, ts = 0, tl = 0;
    for (const [tn, b] of Object.entries(R.by).sort()) { tw += b.walk; ts += b.stand; tl += b.long; console.log('  ' + tn.padEnd(28), String(b.walk).padStart(10), (b.stand / b.walk * 100).toFixed(1).padStart(9), (b.long / b.walk * 100).toFixed(1).padStart(13)); }
    console.log('  ' + 'all'.padEnd(28), String(tw).padStart(10), (ts / Math.max(1, tw) * 100).toFixed(1).padStart(9), (tl / Math.max(1, tw) * 100).toFixed(1).padStart(13));
    if (R.ord.length) {
        const q = (a, p) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
        const fi = R.ord.map(o => o.first < 0 ? TICKS : o.first), arr = R.ord.filter(o => o.arrive >= 0), late = R.ord.filter(o => o.arrive === -1);
        // (Ticks a tile of the straight distance: its pace against the type's own speed on open ground.)
        const pace = arr.map(o => o.arrive / (o.d / TILE));
        const stand = R.ord.reduce((a, o) => a + o.stand, 0) / Math.max(1, R.ord.reduce((a, o) => a + o.walk, 0));
        console.log(`orders ${R.ord.length}: first motion p50 ${q(fi, .5)} p90 ${q(fi, .9)} max ${Math.max(...fi)} ticks; arrived ${arr.length}, not by the end ${late.length}; ticks a tile p50 ${q(pace, .5).toFixed(1)} p90 ${q(pace, .9).toFixed(1)}; standing ${(stand * 100).toFixed(1)}% of walking steps; longest stall p50 ${q(R.ord.map(o => o.maxStall * dk), .5)} p90 ${q(R.ord.map(o => o.maxStall * dk), .9)} ticks`);
        if (process.env.LIST) for (const o of R.ord) console.log('  ', o.id, o.tn, 'd', (o.d / TILE).toFixed(1), 'first', o.first, 'arrive', o.arrive, 'stand', o.stand, '/', o.walk, 'maxStall', o.maxStall * dk);
    }
    if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(R));
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
