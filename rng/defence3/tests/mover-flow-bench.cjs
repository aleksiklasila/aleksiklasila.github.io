'use strict';
// Runs tests/mover-flow-probe.cjs over scenes x order seeds x dk for one or more kernel builds, one at a time, and
// prints a table (the probe's raw results kept in OUT/). A build: name=path of a sim_wasm_bin.js, or name=current.
// node tests/mover-flow-bench.cjs [OUT=dir] [TICKS=600] [SEEDS=1,2] [DKS=1,4] [SCENES=a,b] base=<bin.js> new=current
const path = require('node:path'), fs = require('node:fs'), cp = require('node:child_process');
const T = __dirname;
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1);
const OUT = arg('OUT') || path.join(T, 'test-runs', 'mover-flow');
const TICKS = Number(arg('TICKS') || 600), SEEDS = (arg('SEEDS') || '1,2').split(',').map(Number), DKS = (arg('DKS') || '1,4').split(',').map(Number);
const SCENES = (arg('SCENES') || 'defence3-scene-2026-12-06T13-00-13-260Z.json,defence3-scene-2026-12-04T19-14-50-870Z.gz,defence3-scene-2026-11-21T13-39-07-046Z.gz').split(',');
const builds = process.argv.slice(2).filter(a => /^[a-z0-9_-]+=/i.test(a) && !/^(OUT|TICKS|SEEDS|DKS|SCENES)=/.test(a)).map(a => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });
if (!builds.length) builds.push(['current', 'current']);
fs.mkdirSync(OUT, { recursive: true });
const rows = [];
for (const sc of SCENES) for (const dk of DKS) for (const seed of SEEDS) for (const [name, bin] of builds) {
    const scene = fs.existsSync(sc) ? sc : fs.existsSync(path.join(T, sc)) ? path.join(T, sc) : path.join(T, 'scenes', sc);
    const tag = `${path.basename(sc).replace(/\.(json|gz)$/, '')}.dk${dk}.s${seed}.${name}`;
    const env = { ...process.env, ORDERS: `40:${seed}:8:20`, JSON: path.join(OUT, tag + '.json') };
    if (bin !== 'current') env.DEFENCE_TEST_SOURCE_OVERRIDES = JSON.stringify({ 'src/sim/sim_wasm_bin.js': path.resolve(bin) });
    else delete env.DEFENCE_TEST_SOURCE_OVERRIDES;
    const t0 = Date.now();
    const r = cp.spawnSync(process.execPath, ['--max-old-space-size=8000', path.join(T, 'mover-flow-probe.cjs'), scene, String(dk), String(TICKS)], { env, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.status !== 0) { console.log(tag, 'FAILED', (r.stderr || '').slice(-500)); continue; }
    const R = JSON.parse(fs.readFileSync(env.JSON, 'utf8'));
    let w = 0, st = 0, lg = 0; for (const b of Object.values(R.by)) { w += b.walk; st += b.stand; lg += b.long; }
    const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : NaN; };
    const arr = R.ord.filter(o => o.arrive >= 0), pace = arr.map(o => o.arrive / (o.d / 32)), fi = R.ord.map(o => o.first < 0 ? TICKS : o.first);
    const row = { scene: path.basename(sc).slice(0, 34), dk, seed, build: name, stand: st / Math.max(1, w) * 100, long: lg / Math.max(1, w) * 100, arrived: arr.length, orders: R.ord.length,
        pace50: q(pace, .5), pace90: q(pace, .9), first90: q(fi, .9), stall90: q(R.ord.map(o => o.maxStall * dk), .9), s: (Date.now() - t0) / 1000 };
    rows.push(row);
    console.log(Object.entries(row).map(([k, v]) => k + ' ' + (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : v)).join('  '));
}
// Means per build over every case.
console.log('\nmeans per build (over scenes, dk, seeds):');
for (const [name] of builds) { const rs = rows.filter(r => r.build === name), m = k => rs.reduce((a, r) => a + (Number.isFinite(r[k]) ? r[k] : 0), 0) / Math.max(1, rs.length);
    console.log(name.padEnd(10), 'stand%', m('stand').toFixed(1), 'long%', m('long').toFixed(1), 'arrived', m('arrived').toFixed(1), 'pace50', m('pace50').toFixed(1), 'pace90', m('pace90').toFixed(1), 'first90', m('first90').toFixed(1), 'stall90', m('stall90').toFixed(1)); }
fs.writeFileSync(path.join(OUT, 'rows-' + Date.now() + '.json'), JSON.stringify(rows));
