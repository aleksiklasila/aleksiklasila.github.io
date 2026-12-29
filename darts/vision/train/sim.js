// Plays a video to the app's own stand.js / vision.js / vision-worker.js in virtual time.
// node sim.js <dartsdir> <video> [msPerRun] [out.json]  env: MODEL=path of another darts.onnx, THREADS
const fs = require('fs'), path = require('path'), vm = require('vm'), { spawn } = require('child_process');
const ORT = require('onnxruntime-node');
const [dir, file, msPerRun = '110', outFile, from = '0', till = '1e9'] = process.argv.slice(2), RUN = Number(msPerRun), FPS = 15;
const log = [];

// --- virtual time ---
let clock = 0, seq = 0, real = 0; const events = [];
const later = (at, fn, id = ++seq) => { events.push({ at, id, fn }); return id; };
const setTimeoutV = (fn, ms = 0) => later(clock + Math.max(0, ms), fn), clearV = (id) => { const i = events.findIndex(e => e.id === id); if(i >= 0) events.splice(i, 1); else dead.add(id); };
const dead = new Set();
const setIntervalV = (fn, ms) => { const id = ++seq, step = () => { if(dead.has(id)) return; fn(); later(clock + ms, step, id); }; later(clock + ms, step, id); return id; };
const perf = { now: () => clock };

// --- the video, forwards only ---
const probe = require('child_process').spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', '-select_streams', 'v', file]).stdout.toString();
const st = JSON.parse(probe).streams[0], turned = Math.abs(((st.side_data_list || [])[0] || {}).rotation || 0) % 180 === 90;
const W = turned ? st.height : st.width, H = turned ? st.width : st.height, SIZE = W * H * 4;
const ff = spawn('ffmpeg', ['-v', 'error', '-ss', from, '-i', file, '-vf', `fps=${FPS}`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
let seedN = 7; const rnd = () => { seedN = (seedN * 1664525 + 1013904223) >>> 0; return seedN / 4294967296; };
const DARK = process.env.DARK ? (([g, s, k = 1]) => ({ s, lut: Float32Array.from({ length: 256 }, (_, i) => 255 * k * (i / 255) ** g) }))(process.env.DARK.split(',').map(Number)) : null;
const GRAIN = DARK && Float32Array.from({ length: 3000017 }, () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()));
let index = -1, frame = null, over = false, part = [], got = 0;
const it = ff.stdout[Symbol.asyncIterator]();
let rest = null;
async function nextFrame() {
    const buf = Buffer.allocUnsafe(SIZE); let n = 0;
    while(n < SIZE) {
        if(!rest) { const r = await it.next(); if(r.done) { over = true; return; } rest = r.value; }
        const k = Math.min(rest.length, SIZE - n); rest.copy(buf, n, 0, k); n += k; rest = k < rest.length ? rest.subarray(k) : null;
    }
    if(DARK) { // a dark room, with grain that is new in every frame, as from a camera (a video file freezes it)
        let o = Math.floor(rnd() * GRAIN.length);
        for(let i = 0; i < SIZE; i++) { if((i & 3) === 3) continue; const v = DARK.lut[buf[i]] + GRAIN[o] * DARK.s; buf[i] = v < 0 ? 0 : v > 255 ? 255 : v + 0.5; if(++o === GRAIN.length) o = 0; }
    }
    frame = buf; index++;
}
async function seek(ms) { const want = Math.floor(ms / 1000 * FPS); while(index < want && !over) await nextFrame(); }

const video = { videoWidth: W, videoHeight: H, readyState: 4, paused: false, get currentTime() { return clock / 1000; }, srcObject: null, isVideo: true, play: async () => {} };
function draw(out, ow, oh, sx, sy, sw, sh, most = 4) {
    const kx = sw / ow, ky = sh / oh, nx = Math.max(1, Math.min(most, Math.round(kx))), ny = Math.max(1, Math.min(most, Math.round(ky)));
    for(let y = 0, o = 0; y < oh; y++) for(let x = 0; x < ow; x++, o += 4) {
        let r = 0, g = 0, b = 0;
        for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++) {
            const u = Math.max(0, Math.min(W - 1.001, sx + (x + (i + 0.5) / nx) * kx - 0.5)), v = Math.max(0, Math.min(H - 1.001, sy + (y + (j + 0.5) / ny) * ky - 0.5));
            const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, q = (y0 * W + x0) * 4, w = q + W * 4, a = (1 - fx) * (1 - fy), c = fx * (1 - fy), d = (1 - fx) * fy, e = fx * fy;
            r += frame[q] * a + frame[q + 4] * c + frame[w] * d + frame[w + 4] * e; g += frame[q + 1] * a + frame[q + 5] * c + frame[w + 1] * d + frame[w + 5] * e; b += frame[q + 2] * a + frame[q + 6] * c + frame[w + 2] * d + frame[w + 6] * e;
        }
        const n = nx * ny; out[o] = r / n + 0.5; out[o + 1] = g / n + 0.5; out[o + 2] = b / n + 0.5; out[o + 3] = 255;
    }
}
const canvas = () => { const c = { width: 300, height: 150, style: {}, getContext: () => ({ drawImage: (src, x, y, w, h, X, Y, OW, OH) => { let most = 4; if(OW === undefined) { OW = w; OH = h; x = y = 0; w = W; h = H; most = 14; } c.px = new Uint8ClampedArray(OW * OH * 4); draw(c.px, OW, OH, x, y, w, h, most); }, clearRect() {}, getImageData: () => ({ data: c.px.slice() }) }) }; return c; };

// --- the worker ---
let runs = 0;
const sessions = new Map();
const ortShim = (base) => ({ env: { wasm: {} }, Tensor: ORT.Tensor, InferenceSession: { create: async (p) => {
    let f = path.join(base, p.replace(/\?.*/, '')); if(process.env.MODEL && /darts\.onnx/.test(p)) f = process.env.MODEL; if(process.env.CLOSE && /close\.onnx/.test(p)) f = process.env.CLOSE;
    if(!sessions.has(f)) sessions.set(f, await ORT.InferenceSession.create(f, { intraOpNumThreads: Number(process.env.THREADS || 2), interOpNumThreads: 1 }));
    const s = sessions.get(f), part = /close/.test(p) ? (fs.statSync(f).size > 3e6 ? 0.59 : 0.37) : 1; return { run: (x) => { runs += globalThis.free ? 0 : part; return s.run(x); }, release() {} };
} } });
class WorkerV {
    constructor(name) {
        const f = path.join(dir, name.replace(/\?.*/, '')), me = this;
        const g = { console, Math, Float32Array, Float64Array, Uint8ClampedArray, Array, Object, Number, Promise, Error, Map, Set, URL, performance: perf, setTimeout: setTimeoutV, clearTimeout: clearV, navigator: {}, location: { href: 'http://x/' }, ort: ortShim(dir) };
        g.self = g; g.importScripts = (...l) => l.forEach(s => { s = s.replace(/\?.*/, ''); if(!/ort\./.test(s)) vm.runInContext(fs.readFileSync(path.join(dir, s), 'utf8'), g, { filename: s }); });
        g.free = (v) => { globalThis.free = v; }; // looks for the trace only take no time
        g.postMessage = (data) => { if(process.env.DBG && data.res) { const r = data.res, st = g.stand; console.log('   ', (clock / 1000 + Number(from)).toFixed(1), r.state || 'look', 'sure', (r.sure || 0).toFixed(2), 'tips', (r.tips || []).length, 'gone', (r.gone || []).length, st ? 'odd ' + st.odd + ' dim ' + st.dim + ' away ' + st.tips.map(t => t.away || 0) + ' cands ' + (st.cands || []).map(c => c.sure.toFixed(2) + '/' + c.first.toFixed(2) + '/' + c.n + '@' + vm.runInContext('onBoard', g)(c.p).map(Math.round)).join(' ') : ''); } const cost = 25 + (runs - me.was) * RUN; real--; later(Math.max(clock, me.free) + cost, () => { me.free = clock; me.onmessage && me.onmessage({ data }); }); };
        if(process.env.DUMP) { let nd = 0; g.dump = (x, c, sure) => { const t = clock / 1000 + Number(from); if(t < Number(process.env.DUMP.split('-')[0]) || t > Number(process.env.DUMP.split('-')[1])) return; fs.writeFileSync(`${process.env.DUMPTO}/${t.toFixed(2)}-${nd++}-${c.map(Math.round)}-${sure.toFixed(2)}.f32`, Buffer.from(x.buffer)); }; }
        vm.createContext(g);
        vm.runInContext(fs.readFileSync(f, 'utf8').replace('let stand = null;', 'var stand = null;'), g, { filename: f });
        this.g = g; this.free = 0;
    }
    postMessage(data) { real++; this.was = runs; this.g.onmessage({ data }); }
    terminate() {}
}

// --- the page around it: as much of the game as the camera needs ---
const src = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const func = (name) => { const i = src.indexOf(`function ${name}(`); let d = 0, k = src.indexOf('{', i); const s = i; for(;; k++) { if(src[k] === '{') d++; if(src[k] === '}' && !--d) break; } return src.slice(s, k + 1); };
const el = () => new Proxy({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, matches: () => false, querySelectorAll: () => [], addEventListener() {}, dataset: {} }, { get: (t, k) => k in t ? t[k] : undefined, set: (t, k, v) => { t[k] = v; return true; } });
const g = { Samples: new Proxy({}, { get: () => () => {} }), console, Math, Float32Array, Uint8ClampedArray, Array, Object, Number, JSON, Promise, Error, Map, Set, String, Infinity, isFinite, performance: perf, setTimeout: setTimeoutV, clearTimeout: clearV, setInterval: setIntervalV, clearInterval: clearV,
    requestAnimationFrame: (f) => setTimeoutV(f, 33), Worker: WorkerV, navigator: {}, localStorage: { getItem: () => null, setItem() {} }, document: { hidden: false, createElement: (t) => t === 'canvas' ? canvas() : el(), addEventListener() {}, getElementById: () => el() }, addEventListener() {}, LOG: log, DBGJ: !!process.env.DBGJ, /*JDG*/
    Voice: { canHear: () => false, prepare() {}, keep() {}, handsOff() {}, on: false }, Caller: { render() {}, talking: false }, Tools: { eco: false }, Online: { eyeChanged() {}, eyeOnly: () => false, isPending: () => false, isGuest: () => false, controls: () => true, readings: () => [[], [], []] }, byId: () => el(), toast() {}, store() {} };
g.window = g; g.self = g; vm.createContext(g);
const run = (code, name) => vm.runInContext(code, g, { filename: name });
const numbers = src.match(/const (sectors|SECTORS|numbers|boardNumbers|order)\s*=\s*\[20[^\n]*/);
run(`var players = [{ name: 'A', score: 501, turnLogs: [], history: [] }], currentPlayerIndex = 0, gameActive = true, gameMode = 'countup', bullOff = false, selectedSlot = null, currentGameId = 1, gameRev = 0, maybes = [];
var emptyDarts = () => [0, 1, 2].map(() => ({ val: 0, mult: 1, missed: false })), dartState = emptyDarts(), isThrown = (d) => !!d.val || !!d.missed || d.total !== undefined, hasTotal = () => false;
var isTurnOver = () => dartState.every(isThrown), canThrow = () => true, activeDartIndex = () => isTurnOver() ? -1 : dartState.findIndex(d => !isThrown(d));
var updateGameState = () => {}, afterDartsChanged = () => {}, offerInstead = () => {}, nudgeNext = () => {}, dartsMoved = (to) => Stand.moved(to), dropInstead = () => {}, cameraShown = () => false, calculateScore = () => ({}), dartLabel = (d) => ['', '', 'D', 'T'][d.m] + (d.v === 50 ? 'Bull' : d.v);
function throwDart(idx, val, mult, x, y) { if(idx < 0) return; const was = dartState[idx]; dartState[idx] = { val, mult, missed: val === 0, ...(val ? { x: Math.round(x), y: Math.round(y) } : {}) }; LOG.push({ t: performance.now(), what: isThrown(was) ? 'fix' : 'dart', slot: idx, name: val ? dartLabel({ v: val, m: mult }) : '0' }); }
function manualNext() { LOG.push({ t: performance.now(), what: 'next', round: dartState.map(d => !isThrown(d) ? '-' : d.val ? dartLabel({ v: d.val, m: d.mult }) : '0') }); dartState = emptyDarts(); gameRev++; players[0].turnLogs.push({}); }`, 'page');
for(const n of ['getBoardCoordinates', 'fieldAt']) run(func(n), n);
for(const line of src.split('\n')) if(/^\s*const (boardOrder|BOARD|DART_ORDER|RADII|[a-zA-Z]*[nN]umbers|[a-zA-Z]*[oO]rder|SEGMENTS|segments)\b.*\[\s*20/.test(line)) run(line.replace('const', 'var'), 'numbers');
for(const f of ['board-math.js', 'vision.js', 'turn.js', 'camera.js', 'stand.js', 'likely.js']) if(fs.existsSync(path.join(dir, f))) run(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^const (\w+) = \(\(\) =>/m, 'var $1 = (() =>').replace('c.shown = true; out.miss.push(c);', 'c.shown = true; out.miss.push(c); if(DBGJ) console.log("   miss", (t / 1000).toFixed(1), JSON.stringify(c), sure(c).toFixed(2));'), f);

(async () => {
    await seek(0);
    const track = { readyState: 'live', muted: false, stop() {} };
    g.stream = { getVideoTracks: () => [track], getTracks: () => [track] }; g.video = video;
    await run('DartVision.load()', 'load').catch?.(() => {}) || 0;
})();
(async () => {
    await new Promise(r => setTimeout(r, 1500));
    while(!g.stream) await new Promise(r => setTimeout(r, 200)); // a busy machine
    run('Stand.start(stream, video)', 'start');
    const flush = async () => { do { await new Promise(r => setImmediate(r)); } while(real > 0); await new Promise(r => setImmediate(r)); };
    await flush();
    let shown = 0;
    while(events.length && !over && clock < Number(till) * 1000) {
        let k = 0; for(let i = 1; i < events.length; i++) if(events[i].at < events[k].at || (events[i].at === events[k].at && events[i].id < events[k].id)) k = i;
        const e = events.splice(k, 1)[0]; clock = Math.max(clock, e.at);
        await seek(clock); if(over) break;
        try { e.fn(); } catch(err) { console.error('at', clock, err); }
        await flush();
        for(; shown < log.length; shown++) { const l = log[shown]; if(!process.env.QUIET) console.log((l.t / 1000 + Number(from)).toFixed(1), l.what, l.slot !== undefined ? l.slot + 1 + ':' + l.name : l.round.join(' ')); }
    }
    const state = run('dartState.map(d => !isThrown(d) ? "-" : d.val ? dartLabel({ v: d.val, m: d.mult }) : "0")', 'end');
    log.push({ t: clock, what: 'end', round: state });
    if(outFile) fs.writeFileSync(outFile, JSON.stringify(log));
    console.log('runs', runs, 'time', (clock / 1000).toFixed(0), 'rest', state.join(' '));
    process.exit(0);
})();
