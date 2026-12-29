// Runs the board and dart network away from the page, so the live picture stays smooth.
// The network takes a 384x384 picture and the one before it (black if there is none), and draws
// six 96x96 maps: one for each calibration point (BoardMath.CAL), one for the tips of darts that
// are not in the picture before, and one that is not used.
// Trained on open photo sets and drawn boards; sources and licences are in vision/README.md.
importScripts('board-math.js?v=1', 'vision/ort.wasm.min.js');
const cpuRuntime = ort;

const { CAL, CELL, GRID, HALF, fit, mul, inv, at } = BoardMath;
const S = 384, N = S / 4, BOARD_MIN = 0.25, BOARD_GOOD = 0.6;
// The board seen straight from the front, as the network likes it best.
const CANON = CAL.map(([x, y]) => [x / 172 * 0.4 * S + S / 2, y / 172 * 0.4 * S + S / 2]);

// As it is, and mirrored for a second opinion.
const VARIANTS = [[1, 0, 0, 1], [-1, 0, 0, 1]].map(([a, b, c, d]) => {
    const m = (S - 1) / 2;
    return [a, b, m - a * m - b * m, c, d, m - c * m - d * m, 0, 0, 1];
});

const MODEL = 'vision/darts.onnx?v=5';
cpuRuntime.env.wasm.wasmPaths = new URL('vision/', location.href).href;
cpuRuntime.env.wasm.numThreads = 1;
let loading = null;
function load() {
    loading = loading || cpuRuntime.InferenceSession.create(MODEL, { executionProviders: ['wasm'] });
    loading.catch(() => { loading = null; }); // may work on the next try
    return loading;
}

// The close-up net: a part of the board just before a dart and now, twice as fine as the first net sees it. It tells for each of 72x72
// places how likely the tip is there, and last how likely there is no new tip. If it cannot be had, the first net's word counts.
// There are two of them, trained on different pictures, that take turns: they seldom imagine the same dart.
const CLOSE = ['vision/close.onnx?v=3', 'vision/close2.onnx?v=1'], C = 144, CG = 72;
const closing = [];
let second = null;
function loadClose(k = 0) {
    closing[k] = closing[k] || cpuRuntime.InferenceSession.create(CLOSE[k], { executionProviders: ['wasm'] });
    closing[k].catch(() => { if(k) setTimeout(() => { closing[k] = null; }, 30000); else closing[k] = null; });
    return closing[k];
}
// Nothing waits for the second one: until it is there the first one does all.
function loadSecond() { if(!second) loadClose(1).then(s => { second = s; }, () => {}); }

// The net that reads the numbers around the board. If it cannot be had, the board is taken as it seems.
let reader = null;
function loadReader() {
    reader = reader || cpuRuntime.InferenceSession.create('vision/numbers.onnx?v=1', { executionProviders: ['wasm'] });
    reader.catch(() => { reader = null; });
    return reader;
}

// The photo in halving sizes, so that shrinking does not skip pixels.
function pyramid(data, w, h) {
    const levels = [{ k: 1, w, h, data }];
    while(Math.max(w, h) >= S * 1.5) {
        const W = w >> 1, H = h >> 1, out = new Uint8ClampedArray(W * H * 4);
        for(let y = 0, o = 0; y < H; y++) for(let x = 0, i = y * 2 * w * 4; x < W; x++, i += 8, o += 4) {
            const j = i + w * 4;
            for(let c = 0; c < 3; c++) out[o + c] = (data[i + c] + data[i + 4 + c] + data[j + c] + data[j + 4 + c] + 2) >> 2;
        }
        data = out; w = W; h = H;
        levels.push({ k: levels[levels.length - 1].k / 2, w, h, data });
    }
    return levels;
}

// Samples the photo at m(x, y) for each pixel of the network's picture.
function picture(levels, m, S = 384) {
    const out = new Float32Array(3 * S * S), n = S * S;
    const a = at(m, [S / 2 - 50, S / 2]), b = at(m, [S / 2 + 50, S / 2]), step = Math.hypot(a[0] - b[0], a[1] - b[1]) / 100;
    const { data, w, h, k } = levels[Math.max(0, Math.min(levels.length - 1, Math.floor(Math.log2(Math.max(step, 1)) + 0.3)))];
    for(let y = 0; y < S; y++) for(let x = 0; x < S; x++) {
        const q = m[6] * x + m[7] * y + m[8];
        const u = ((m[0] * x + m[1] * y + m[2]) / q + 0.5) * k - 0.5, v = ((m[3] * x + m[4] * y + m[5]) / q + 0.5) * k - 0.5;
        if(!(u >= 0 && v >= 0 && u < w - 1 && v < h - 1)) continue;
        const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * w + x0) * 4, j = i + w * 4, o = y * S + x;
        for(let c = 0; c < 3; c++) {
            out[c * n + o] = ((data[i + c] * (1 - fx) + data[i + 4 + c] * fx) * (1 - fy)
                + (data[j + c] * (1 - fx) + data[j + 4 + c] * fx) * fy) / 255;
        }
    }
    if(levels.gain > 1) for(let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i] * levels.gain);
    if(levels.light) lit(out, levels.light);
    return out;
}
// The camera makes the whole picture brighter or darker when somebody walks past. That must not look like a change on the board: such a picture
// is brought to the light of the one before. Gives what each colour is multiplied by and what is added, or null when it is as bright already.
const lit = (p, light) => { const n = p.length / 3; for(let i = 0; i < p.length; i++) if(p[i]) { const [k, o] = light[i / n | 0]; p[i] = Math.max(0, Math.min(1, p[i] * k + o)); } return p; };
// In a dim room the picture is made brighter first: the nets know boards whose white fields are bright. By how many times; 1 is bright enough.
// Less light makes all of it darker by the same share. A curve instead would lift the grain of the black fields most, and darts were lost in it.
function dimmed(p) {
    const n = 384, l = [];
    for(let y = 0; y < n; y += 4) for(let x = 0; x < n; x += 4) if(Math.hypot(x - n / 2, y - n / 2) < 0.4 * n) l.push(Math.max(p[y * n + x], p[n * n + y * n + x], p[2 * n * n + y * n + x]));
    const v = l.sort((a, b) => a - b)[l.length * 0.85 | 0];
    return v < 0.6 ? Math.min(8, 0.7 / Math.max(0.02, v)) : 1;
}
function lighting(p, q) {
    const n = 384, xs = [[], [], []], ys = [[], [], []], middle = (l) => l.sort((a, b) => a - b)[l.length >> 1];
    for(let y = 0; y < n; y += 8) for(let x = 0; x < n; x += 8) {
        if(Math.hypot(x + 4 - n / 2, y + 4 - n / 2) > 0.44 * n) continue;
        for(let c = 0; c < 3; c++) {
            let a = 0, b = 0;
            for(let v = 0; v < 8; v++) for(let u = 0; u < 8; u++) { const i = (c * n + y + v) * n + x + u; a += p[i]; b += q[i]; }
            xs[c].push(a / 64); ys[c].push(b / 64);
        }
    }
    let was = 0, is = 0;
    const light = xs.map((X, c) => {
        const Y = ys[c]; let k = 1, o = 0;
        was += middle(X.map((v, i) => Math.abs(v - Y[i]))) / 3;
        for(let r = 0; r < 12; r++) { // an arm or darts in front count little
            const off = X.map((v, i) => Math.abs(k * v + o - Y[i])), far = Math.max(0.008, 1.5 * middle([...off]));
            let w = 0, x = 0, y = 0, xx = 0, xy = 0;
            X.forEach((v, i) => { const g = 1 / (1 + (off[i] / far) ** 4); w += g; x += g * v; y += g * Y[i]; xx += g * v * v; xy += g * v * Y[i]; });
            const d = w * xx - x * x;
            if(!(d > 1e-6 * w * w)) return [1, 0];
            k = Math.max(0.4, Math.min(2.5, (w * xy - x * y) / d)); o = (y - k * x) / w;
        }
        is += middle(X.map((v, i) => Math.abs(k * v + o - Y[i]))) / 3;
        return [k, o];
    });
    return was > 0.008 && is < 0.6 * was && light.every(([, o]) => Math.abs(o) < 0.3) ? light : null;
}

// The same picture, mirrored if VARIANTS[i] says so; no pixel is mixed with another.
function turned(p, i) {
    const m = inv(VARIANTS[i]).map(Math.round), out = new Float32Array(p.length), n = S * S;
    for(let y = 0, o = 0; y < S; y++) for(let x = 0; x < S; x++, o++) {
        const from = (m[3] * x + m[4] * y + m[5]) * S + m[0] * x + m[1] * y + m[2];
        for(let c = 0; c < 3; c++) out[c * n + o] = p[c * n + from];
    }
    return out;
}

// How crisp the picture is; only worth comparing between pictures of the same board.
function sharpness(p) {
    let sum = 0;
    for(let y = 60; y < S - 60; y += 2) for(let x = 60; x < S - 60; x += 2) {
        const i = S * S + y * S + x, dx = p[i + 1] - p[i - 1], dy = p[i + S] - p[i - S];
        sum += dx * dx + dy * dy;
    }
    return sum;
}

// The same next to how much light and dark there is, which tells of a blurred picture of any board.
function crispness(p) {
    let n = 0, a = 0, b = 0;
    for(let y = 60; y < S - 60; y += 4) for(let x = 60; x < S - 60; x += 4) { const v = p[S * S + y * S + x]; n++; a += v; b += v * v; }
    return sharpness(p) / (4 * n * Math.max(1e-6, b / n - (a / n) ** 2));
}

// The graphics chip is several times faster where there is a good one, but not every driver
// calculates right. So it gets ready beside the processor and takes over only once it has given
// the same answer in clearly less time.
let gpu = null, gpuTried = false;
async function tryGpu(session, both, maps) {
    gpuTried = true;
    try {
        if(!navigator.gpu || (navigator.connection && navigator.connection.saveData)) return;
        const adapter = await navigator.gpu.requestAdapter();
        if(!adapter || (!self.anyGpu && (adapter.isFallbackAdapter || (adapter.info && adapter.info.isFallbackAdapter)))) return;
        importScripts('speech/ort.webgpu.min.js?v=1');
        const lib = ort;
        lib.env.wasm.wasmPaths = new URL('speech/', location.href).href;
        lib.env.wasm.numThreads = 1;
        const fast = await lib.InferenceSession.create(MODEL, { executionProviders: ['webgpu'] });
        const ask = async () => (await fast.run({ image: new lib.Tensor('float32', both, [1, 6, S, S]) })).maps.data;
        await ask(); // builds its programs
        const time = async (f) => { const t = performance.now(); await f(); return performance.now() - t; };
        let mine = null;
        const quick = Math.min(await time(async () => { mine = await ask(); }), await time(ask));
        const slow = await time(() => session.run({ image: new cpuRuntime.Tensor('float32', both, [1, 6, S, S]) }));
        let worst = 0;
        for(let i = 0; i < 5 * N * N; i++) worst = Math.max(worst, Math.abs(mine[i] - maps[i]));
        if(worst < 0.03 && (quick < slow * 0.7 || self.anyGpu)) gpu = { lib, session: fast };
        else fast.release();
    } catch(e) { console.warn('no graphics chip for the darts', e); }
}

async function run(session, input, before) {
    const both = new Float32Array(6 * S * S);
    both.set(input);
    if(before) both.set(before, 3 * S * S);
    if(gpu) {
        // While the page is away the phone may take the chip from it, and then no answer ever comes.
        let late = 0;
        try { return (await Promise.race([gpu.session.run({ image: new gpu.lib.Tensor('float32', both, [1, 6, S, S]) }), new Promise((_, no) => { late = setTimeout(() => no(new Error('the graphics chip does not answer')), 3000); })])).maps.data; }
        catch(e) { console.warn(e); gpu = null; }
        finally { clearTimeout(late); }
    }
    const maps = (await session.run({ image: new cpuRuntime.Tensor('float32', both, [1, 6, S, S]) })).maps.data;
    if(!gpuTried) tryGpu(session, both, maps);
    return maps;
}

// A peak between the map's cells, in pixels of the network's picture.
function peak(m, from, x, y) {
    const v = (a, b) => Math.log(Math.max(1e-6, m[from + b * N + a]));
    const off = (a, b, c) => a + c - 2 * b > -1e-9 ? 0 : Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / (a - 2 * b + c)));
    const dx = x > 0 && x < N - 1 ? off(v(x - 1, y), v(x, y), v(x + 1, y)) : 0;
    const dy = y > 0 && y < N - 1 ? off(v(x, y - 1), v(x, y), v(x, y + 1)) : 0;
    return [(x + dx) * 4 + 1.5, (y + dy) * 4 + 1.5];
}

function readBoard(m) {
    let sure = 1;
    const cal = [0, 1, 2, 3].map(c => {
        let best = c * N * N;
        for(let i = best; i < (c + 1) * N * N; i++) if(m[i] > m[best]) best = i;
        sure = Math.min(sure, m[best]);
        const i = best - c * N * N;
        return peak(m, c * N * N, i % N, Math.floor(i / N));
    });
    return { cal, sure };
}

// Puts the tips' map onto the board; m takes millimetres on the board to the network's picture.
function addHeat(heat, maps, m) {
    const from = 4 * N * N;
    for(let j = 0, o = 0; j < GRID; j++) for(let i = 0; i < GRID; i++, o++) {
        const X = i * CELL - HALF, Y = j * CELL - HALF, q = m[6] * X + m[7] * Y + m[8];
        const u = ((m[0] * X + m[1] * Y + m[2]) / q - 1.5) / 4, v = ((m[3] * X + m[4] * Y + m[5]) / q - 1.5) / 4;
        if(!(u >= 0 && v >= 0 && u < N - 1 && v < N - 1)) continue;
        const x = u | 0, y = v | 0, fx = u - x, fy = v - y, k = from + y * N + x;
        heat[o] = ((maps[k] * (1 - fx) + maps[k + 1] * fx) * (1 - fy) + (maps[k + N] * (1 - fx) + maps[k + N + 1] * fx) * fy);
    }
}

// Squares to look for the board in: closer and closer to the middle, where it is mostly aimed,
// then the same over the whole photo.
function windows(w, h) {
    const middle = [], out = [];
    for(const part of [1, 0.6, 0.4, 0.27]) {
        const size = Math.max(w, h) * part;
        const starts = len => {
            const n = len > size ? Math.ceil((len - size) / (size / 2)) + 1 : 1;
            return Array.from({ length: n }, (_, i) => n > 1 ? (len - size) * i / (n - 1) : (len - size) / 2);
        };
        const level = starts(w).flatMap(x => starts(h).map(y => ({ x, y, size })));
        const far = c => Math.hypot(c.x + size / 2 - w / 2, c.y + size / 2 - h / 2);
        level.sort((a, b) => far(a) - far(b));
        middle.push(level[0]);
        out.push(...level.slice(1));
    }
    return { middle, out };
}

// A live picture gets the middle and a few other places at a time; the next one goes on from there.
let place = 0;
function places(w, h, quick) {
    const { middle, out } = windows(w, h);
    // Between two wires the network cannot choose the top one; a tilted look settles it.
    const tilted = roll => middle.map(c => ({ ...c, roll }));
    if(!quick) return [...middle, ...tilted(18), ...tilted(-18), ...out];
    place += 2;
    return [...(place % 4 ? middle : tilted(place % 8 ? 18 : -18)), out[place % out.length], out[(place + 1) % out.length]];
}

// How many of the twenty fields are light or dark as they should be. All are, when the four points
// sit on the right wires; when one has slipped onto the next wire, many are not.
const COLOURS_OK = 16;
function colours(levels, cal, radii = [40, 60, 80, 120, 135, 150], turns = [-5, 0, 5]) {
    const m = fit(CAL, cal), { data, w, h } = levels[0], light = [];
    if(!m) return 0;
    for(let s = 0; s < 20; s++) {
        let sum = 0, n = 0;
        for(const r of radii) for(const e of turns) {
            const t = (s * 18 - 90 + e) * Math.PI / 180, p = at(m, [r * Math.cos(t), r * Math.sin(t)]), x = Math.round(p[0]), y = Math.round(p[1]);
            if(!(x >= 0 && y >= 0 && x < w && y < h)) continue;
            const i = (y * w + x) * 4;
            sum += Math.log(12 + data[i] + data[i + 1] + data[i + 2]); n++;
        }
        light.push(n ? sum / n : null);
    }
    let right = 0;
    light.forEach((v, s) => {
        const a = light[(s + 1) % 20], b = light[(s + 19) % 20];
        if(v === null || a === null || b === null || ((a + b) / 2 > v) === (s % 2 === 0)) right++;
    });
    return right;
}

async function findBoard(session, levels, places) {
    let sure = -1, cal = null, good = -1;
    for(const c of places) {
        const k = c.size / S, a = (c.roll || 0) * Math.PI / 180, cos = k * Math.cos(a), sin = k * Math.sin(a), half = S / 2;
        const m = [cos, -sin, c.x + c.size / 2 - (cos - sin) * half, sin, cos, c.y + c.size / 2 - (sin + cos) * half, 0, 0, 1];
        const b = readBoard(await run(session, picture(levels, m)));
        if(b.sure <= Math.min(sure, BOARD_MIN)) continue;
        const now = b.cal.map(p => at(m, p)), fits = colours(levels, now) >= COLOURS_OK;
        if(b.sure * (fits ? 1 : 0.4) > good) { good = b.sure * (fits ? 1 : 0.4); sure = b.sure; cal = now; }
        if(fits && b.sure >= BOARD_GOOD) break;
    }
    return { cal, sure };
}

// The board is there, but its points are on the wrong wires. Seen from the side each slips by
// itself, so this tries which wires they are on until every field has its colour.
function unslip(levels, cal) {
    let best = COLOURS_OK, out = null;
    const wire = CAL.map((_, i) => [-2, -1, 0, 1, 2].map(n => { const a = (-99 + 90 * i + 18 * n) * Math.PI / 180; return [172 * Math.cos(a), 172 * Math.sin(a)]; }));
    for(let n = 0; n < 625; n++) {
        const pick = [n % 5, (n / 5 | 0) % 5, (n / 25 | 0) % 5, n / 125 | 0], m = fit(wire.map((w, i) => w[pick[i]]), cal);
        if(!m) continue;
        const now = CAL.map(p => at(m, p));
        if(colours(levels, now, [70, 140], [0]) < COLOURS_OK) continue;
        const fits = colours(levels, now);
        if(fits > best) { best = fits; out = now; }
        if(fits === 20) break;
    }
    return out;
}

// The colours look the same after every second number, so a tilted phone can take the board for a
// turned one. The numbers tell: each is read by itself, and the turn that suits them best wins.
const TURN_SURE = 0.6, TALL = 44, WIDE = 64, RING = 960, NEAREST = 172, FARTHEST = 236;
async function upright(levels, cal) {
    const m = fit(CAL, cal);
    if(!m) return cal;
    const on = (r, t) => at(m, [r * Math.cos(t), r * Math.sin(t)]);
    let step = 0;
    for(let i = 0; i < 8; i++) { const t = i * Math.PI / 4, a = on(195, t), b = on(195, t + 0.05); step += Math.hypot(a[0] - b[0], a[1] - b[1]) / 8; }
    step /= 0.05 * RING / (2 * Math.PI);
    const { data, w, h, k } = levels[Math.max(0, Math.min(levels.length - 1, Math.ceil(Math.log2(Math.max(step, 1) / 1.6))))];
    const ring = new Float32Array(TALL * RING).fill(-1);
    for(let y = 0; y < TALL; y++) for(let x = 0; x < RING; x++) {
        const [px, py] = on(NEAREST + (FARTHEST - NEAREST) * y / (TALL - 1), (-99 + (x + 0.5) * 360 / RING) * Math.PI / 180);
        const u = (px + 0.5) * k - 0.5, v = (py + 0.5) * k - 0.5;
        if(!(u >= 0 && v >= 0 && u < w - 1 && v < h - 1)) continue;
        const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * w + x0) * 4, j = i + w * 4;
        const grey = o => 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
        ring[y * RING + x] = (grey(i) * (1 - fx) + grey(i + 4) * fx) * (1 - fy) + (grey(j) * (1 - fx) + grey(j + 4) * fx) * fy;
    }
    const size = TALL * WIDE, seen = [], all = new Float32Array(20 * size);
    for(let s = 0; s < 20; s++) {
        const p = all.subarray(seen.length * size, (seen.length + 1) * size);
        let out = 0, sum = 0, square = 0;
        for(let y = 0, o = 0; y < TALL; y++) for(let x = 0; x < WIDE; x++, o++) {
            const g = ring[y * RING + (s * 48 - 8 + x + RING) % RING];
            if(g < 0) out++;
            p[o] = Math.max(0, g); sum += p[o]; square += p[o] * p[o];
        }
        if(out > 0.3 * size) continue; // outside the photo
        const mean = sum / size, spread = Math.sqrt(Math.max(0, square / size - mean * mean)) + 4;
        for(let o = 0; o < size; o++) p[o] = (p[o] - mean) / spread;
        seen.push(s);
    }
    if(seen.length < 5) return cal;
    const session = await loadReader();
    const out = (await session.run({ patches: new cpuRuntime.Tensor('float32', all.slice(0, seen.length * size), [seen.length, 1, TALL, WIDE]) })).numbers.data;
    const score = Array.from({ length: 10 }, () => 0);
    seen.forEach((s, i) => {
        const row = out.subarray(i * 20, i * 20 + 20), top = Math.max(...row), total = Math.log(row.reduce((a, v) => a + Math.exp(v - top), 0)) + top;
        for(let t = 0; t < 10; t++) score[t] += Math.max(-6, row[(s + 2 * t) % 20] - total) / seen.length;
    });
    const best = score.indexOf(Math.max(...score));
    if(!best || score[best] - score[0] < TURN_SURE) return cal;
    const a = -best * Math.PI / 5, c = Math.cos(a), d = Math.sin(a);
    return CAL.map(([x, y]) => at(m, [x * c - y * d, x * d + y * c]));
}

// Around where the board was: a hand moves it, but not far.
function around(cal) {
    const [x, y] = [0, 1].map(i => cal.reduce((a, p) => a + p[i], 0) / 4), r = Math.max(10, ...cal.map(p => Math.hypot(p[0] - x, p[1] - y)));
    return [3.4, 5.6].map(k => ({ x: x - k * r / 2, y: y - k * r / 2, size: k * r }));
}

// The network says where the board is to a millimetre or two, which beside a wire is the wrong field. So the board is laid
// on its own borders: where black meets white between two numbers, and where the rings begin and end. Red light tells them
// all apart: white and red are bright in it, black and green dark. p is the picture straightened by m (the network's picture to the photo).
const BORDERS = (() => {
    const list = [], bright = (s) => s % 2 === 1; // 20 is black and has red rings
    for(let s = 0; s < 20; s++) {
        const t = (-99 + 18 * s) * Math.PI / 180, c = Math.cos(t), d = Math.sin(t); // between number s - 1 and number s
        for(const r of [30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90, 116, 122, 128, 134, 140, 146, 152]) list.push({ x: r * c, y: r * d, nx: -d, ny: c, up: bright(s) ? 1 : -1, w: 1 });
        for(const e of [-6, -3, 0, 3, 6]) {
            const u = (-90 + 18 * s + e) * Math.PI / 180, a = Math.cos(u), b = Math.sin(u);
            for(const [r, up] of [[99, -1], [109, 1], [162, -1]]) list.push({ x: r * a, y: r * b, nx: a, ny: b, up: bright(s) ? up : -up, w: 1 });
        }
    }
    return list;
})();
const TOMM = 172 / (0.4 * S), REACH = 7, HALFSTEP = 0.5;
function borders(p, h) { // how far each border is from where h (board to picture) puts it, in millimetres
    const out = [], n = 2 * REACH / HALFSTEP + 1, side = 4 / HALFSTEP, v = new Float32Array(n + 2 * side);
    for(const e of BORDERS) {
        let ok = true;
        for(let i = 0; i < v.length && ok; i++) {
            const o = (i - side) * HALFSTEP - REACH, q = at(h, [e.x + e.nx * o, e.y + e.ny * o]), x = q[0] | 0, y = q[1] | 0;
            if(!(q[0] >= 0 && q[1] >= 0 && x < S - 1 && y < S - 1)) { ok = false; break; }
            const fx = q[0] - x, fy = q[1] - y, k = y * S + x;
            v[i] = (p[k] * (1 - fx) + p[k + 1] * fx) * (1 - fy) + (p[k + S] * (1 - fx) + p[k + S + 1] * fx) * fy;
        }
        if(!ok) continue;
        // The step is where one side is most unlike the other; the wire itself (1 mm either way) is left out.
        let best = -1, top = 0, lo = 9, hi = 0; const score = new Float32Array(n);
        for(const z of v) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
        for(let i = 0; i < n; i++) {
            let a = 0, b = 0;
            for(let k = 2; k <= 6; k++) { a += v[i + side - k]; b += v[i + side + k]; }
            score[i] = (b - a) / 5 * e.up;
            if(score[i] > top) { top = score[i]; best = i; }
        }
        if(best < 1 || best > n - 2 || top < 0.08 || top < 0.45 * (hi - lo)) continue;
        const l = score[best - 1], r = score[best + 1], f = l + r - 2 * top;
        out.push({ e, off: (best + (f < 0 ? (l - r) / (2 * f) : 0)) * HALFSTEP - REACH });
    }
    return out;
}
function snap(p, cal) { // cal: the four points in the picture; gives them back moved, or null
    let h = fit(CAL, cal);
    if(!h) return null;
    const first = h;
    let left = 0;
    for(let round = 0; round < 4; round++) {
        const seen = borders(p, h), lim = round ? 1.5 : 3;
        if(seen.length < 150) return null;
        // A small change of the plane, by least squares; what is far off (a dart, a shadow) counts little.
        const A = Array.from({ length: 8 }, () => new Float64Array(9)), R = 172;
        let by = [0, 0, 0, 0, 0, 0, 0, 0];
        for(let it = 0; it < 4; it++) {
            for(const row of A) row.fill(0);
            for(const { e, off } of seen) {
                const X = e.x / R, Y = e.y / R, g = e.nx * X + e.ny * Y, j = [e.nx * X, e.nx * Y, e.nx, e.ny * X, e.ny * Y, e.ny, -g * X, -g * Y];
                const r = off - j.reduce((a, q, k) => a + q * by[k], 0), w = 1 / (1 + (r / lim) ** 2) ** 2;
                for(let s = 0; s < 8; s++) { for(let t = 0; t < 8; t++) A[s][t] += w * j[s] * j[t]; A[s][8] += w * j[s] * off; }
            }
            for(let s = 0; s < 8; s++) A[s][s] += 0.5;
            by = solve(A.map(r => Float64Array.from(r)), 8);
            if(!by) return null;
        }
        // by moves a border from where it was thought to be to where it is, in millimetres on the board.
        const go = [1 + by[0] / R, by[1] / R, by[2], by[3] / R, 1 + by[4] / R, by[5], by[6] / R / R, by[7] / R / R, 1];
        h = mul(h, go);
        left = Math.max(...by.map(Math.abs));
        if(left < 0.05) break;
    }
    const seen = borders(p, h).filter(b => Math.abs(b.off) < 1.5), to = inv(first);
    const out = CAL.map(q => at(h, q)), moved = Math.max(...out.map((q, i) => { const a = at(to, q); return Math.hypot(a[0] - CAL[i][0], a[1] - CAL[i][1]); }));
    return seen.length >= 180 && moved < 12 ? out : null;
}

// near: where the board was a moment ago, if known.
// quick: a live picture, where the next one comes at once and evens out what this one lacks.
async function look({ data, w, h, near, quick }) {
    const session = await load(), levels = pyramid(data, w, h);
    let cal = near, sure = 0, sharp = 0, crisp = 0, first = null, found = false;
    // Straightens the picture by what is known and reads the board again, more exactly.
    const refine = async () => {
        const m = cal && fit(CANON, cal);
        if(!m) return false;
        const p = picture(levels, m), maps = await run(session, p), b = readBoard(maps);
        sure = b.sure;
        cal = b.cal.map(q => at(m, q));
        sharp = sharpness(p); crisp = crispness(p);
        first = { maps, m, p };
        return true;
    };
    if(!near || !await refine() || sure < BOARD_GOOD) {
        found = true;
        const best = await findBoard(session, levels, near ? around(near) : places(w, h, quick));
        cal = best.cal;
        if(cal && best.sure > BOARD_MIN && colours(levels, cal) < 20) cal = unslip(levels, cal) || cal;
        if(!await refine() || (!near && (!quick || sure < 0.8) && !await refine())) return null;
    }
    // Seen from the side, a point can sit on the wrong wire at first. It mostly finds its place
    // when the picture is straightened by it again.
    for(let i = 0; i < 4 && sure < BOARD_GOOD && sure > 0.1; i++) if(!await refine()) return null;
    if(sure < BOARD_MIN || cal.flat().some(v => !Number.isFinite(v))) return null;
    if(found && colours(levels, cal) < COLOURS_OK) {
        cal = unslip(levels, cal);
        if(!cal || !await refine() || sure < BOARD_MIN || colours(levels, cal) < COLOURS_OK) return null;
    }
    if(found) try { cal = await upright(levels, cal); } catch(e) { console.warn('the numbers were not read', e); }
    const on = inv(first.m), snapped = snap(first.p, cal.map(q => at(on, q)));
    if(snapped) cal = snapped.map(q => at(first.m, q));
    const toPhoto = fit(CAL, cal);
    if(!toPhoto) return null;
    const heat = new Float32Array(GRID * GRID);
    addHeat(heat, first.maps, mul(inv(first.m), toPhoto));
    return { cal, sure, sharp, crisp, heat };
}

// --- THE PHONE ON A STAND ---
// The camera does not move, so what is new on the board since the last look is the dart just thrown.
// Everything is kept in the network's picture of the board seen straight from the front.
const NEXT = 1000; // ms: nobody throws the next dart that soon. In the test games it came 1.3 s later at the earliest
const BARREL = 34; // px from a tip to the end of its barrel: two faint guesses closer than that are the same dart
const SLID = 4, CHANGED = 0.1, CLEARLY = 0.25, NEW_MIN = 0.5, NEW_SURE = 0.6, OFF_BOARD = 0.75, IN_BOARD = 0.4 * N * 1.3;
let stand = null; // { m, fix, n, ref, empty, tips, next, odd, moved, dim, seen: looks at a dart that has just landed, base: ref when the last dart went in, quiet }

// The picture in 96x96 blocks, each colour compared to the light around it, so shadows count little.
function blocks(p, dim = stand && stand.gain > 1.55) { // dim: a picture made brighter is grainy, which goes away when neighbours are added up; a dart does not
    const out = new Float32Array(3 * N * N), sum = new Float32Array((N + 1) * (N + 1)), R = 10;
    for(let c = 0; c < 3; c++) for(let y = 0; y < S; y++) for(let x = 0; x < S; x++) out[c * N * N + (y >> 2) * N + (x >> 2)] += p[c * S * S + y * S + x] / 16;
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) {
        const i = y * N + x, v = (out[i] + out[N * N + i] + out[2 * N * N + i]) / 3;
        sum[(y + 1) * (N + 1) + x + 1] = v + sum[y * (N + 1) + x + 1] + sum[(y + 1) * (N + 1) + x] - sum[y * (N + 1) + x];
    }
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) {
        const a = Math.max(0, x - R), b = Math.min(N, x + R + 1), t = Math.max(0, y - R), u = Math.min(N, y + R + 1);
        const light = (sum[u * (N + 1) + b] - sum[t * (N + 1) + b] - sum[u * (N + 1) + a] + sum[t * (N + 1) + a]) / ((b - a) * (u - t)) + 0.03;
        for(let c = 0; c < 3; c++) out[c * N * N + y * N + x] /= light;
    }
    if(dim) {
        const fine = out.slice();
        for(let c = 0; c < 3; c++) for(let y = 1; y < N - 1; y++) for(let x = 1; x < N - 1; x++) { let v = 0; for(let b = -1; b < 2; b++) for(let a = -1; a < 2; a++) v += fine[c * N * N + (y + b) * N + x + a]; out[c * N * N + y * N + x] = v / 9; }
    }
    return out;
}

const grow = (m) => m.map((_, i) => { // the most in the 3x3 cells around
    const x = i % N, y = (i - x) / N;
    let v = 0;
    for(let b = Math.max(0, y - 1); b <= Math.min(N - 1, y + 1); b++) for(let a = Math.max(0, x - 1); a <= Math.min(N - 1, x + 1); a++) v = Math.max(v, m[b * N + a]);
    return v;
});

// What has changed from b to a. Where light meets dark, a picture that lies one pixel off differs a lot as well,
// so there it takes more. One pixel is a quarter of a block.
const PIXEL = 0.3;
function change(a, b) {
    const d = new Float32Array(N * N);
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) {
        const i = y * N + x, l = x ? i - 1 : i, r = x < N - 1 ? i + 1 : i, u = y ? i - N : i, o = y < N - 1 ? i + N : i;
        for(let c = 0, k = 0; c < 3; c++, k += N * N) {
            const v = b[k + i], edge = Math.max(Math.abs(v - b[k + l]), Math.abs(v - b[k + r])) + Math.max(Math.abs(v - b[k + u]), Math.abs(v - b[k + o]));
            d[i] = Math.max(d[i], Math.abs(a[k + i] - v) - PIXEL * edge);
        }
    }
    return grow(d);
}

// Has anything clearly changed around the cell? The needle itself is too thin to tell, the dart is not.
// A dart that is surely seen needs less: a dark one on a dark field changes little. But it does so in many blocks.
const MANY = 14;
function changedBy(d, x, y, sure) {
    const least = sure > 0.5 ? CHANGED : CLEARLY;
    let n = 0;
    for(let b = Math.max(0, y - 9); b <= Math.min(N - 1, y + 9); b++) for(let a = Math.max(0, x - 9); a <= Math.min(N - 1, x + 9); a++) { const v = d[b * N + a]; if(v > least || (v > CHANGED && ++n > MANY)) return true; }
    return false;
}

// What a dart itself has changed as it went in: the cells around its tip that differ from the picture before it, as they were and as they are now.
function marksOf(p, before, now) {
    const x = Math.round((p[0] - 1.5) / 4), y = Math.round((p[1] - 1.5) / 4), cells = [];
    for(let b = Math.max(0, y - 12); b <= Math.min(N - 1, y + 12); b++) for(let a = Math.max(0, x - 12); a <= Math.min(N - 1, x + 12); a++) {
        const i = b * N + a;
        if([0, 1, 2].reduce((v, c) => v + Math.abs(now[c * N * N + i] - before[c * N * N + i]), 0) > 2 * CLEARLY) cells.push(i);
    }
    const of = (q) => cells.map(i => [q[i], q[N * N + i], q[2 * N * N + i]]);
    return { cells, bare: of(before), dart: of(now) };
}
// Do those cells still look like the dart, or like the board without it? The share of them that speak for the dart. The tip alone does not tell:
// a dark one in a dark field cannot be seen there. Cells that look like neither, behind an arm or another dart, do not count.
function stillThere(m, now, empty) {
    let yes = 0, no = 0;
    m.cells.forEach((i, k) => {
        const v = [0, 1, 2].map(c => now[c * N * N + i]), far = (q) => Math.abs(v[0] - q[0]) + Math.abs(v[1] - q[1]) + Math.abs(v[2] - q[2]), all = [0, 1, 2].reduce((n, c) => n + Math.abs(m.dart[k][c] - m.bare[k][c]), 0);
        const dart = far(m.dart[k]), bare = Math.min(far(m.bare[k]), empty ? far([empty[i], empty[N * N + i], empty[2 * N * N + i]]) : Infinity);
        if(Math.min(dart, bare) > 0.5 * all) return;
        if(dart < bare) yes++; else no++;
    });
    return yes > 7 ? yes / (yes + no) : 0;
}

// How many cells around a tip have clearly changed.
function clearlyNear(d, p) {
    const x = Math.round((p[0] - 1.5) / 4), y = Math.round((p[1] - 1.5) / 4); let n = 0;
    for(let b = Math.max(0, y - 10); b <= Math.min(N - 1, y + 10); b++) for(let a = Math.max(0, x - 10); a <= Math.min(N - 1, x + 10); a++) if(d[b * N + a] > CLEARLY && Math.hypot(a - x, b - y) <= 10) n++;
    return n;
}

function shareChanged(d) {
    let all = 0, n = 0;
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(Math.hypot(x - N / 2, y - N / 2) < IN_BOARD) { all++; if(d[y * N + x] > CLEARLY) n++; }
    return n / all;
}

// How many blocks on and around the board look clearly different.
function muchChanged(d) {
    let n = 0;
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(d[y * N + x] > CLEARLY && Math.hypot(x - N / 2, y - N / 2) < 0.46 * N) n++;
    return n;
}

// Adds what the network makes of the picture turned as in VARIANTS[i] to a 96x96 tip map.
async function standLook(session, i, heat, p, before) {
    const v = VARIANTS[i], maps = await run(session, turned(p, i), before && turned(before, i)), from = 4 * N * N;
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) {
        const [px, py] = at(v, [x * 4 + 1.5, y * 4 + 1.5]);
        heat[y * N + x] += maps[from + Math.round((py - 1.5) / 4) * N + Math.round((px - 1.5) / 4)];
    }
}

// Grey, in half or quarter size, with the light and the contrast evened out.
function grey(p, k) {
    const n = S / k, out = new Float32Array(n * n), q = S * S;
    for(let y = 0; y < S; y++) for(let x = 0; x < S; x++) { const i = y * S + x; out[(y / k | 0) * n + (x / k | 0)] += (p[i] + p[q + i] + p[2 * q + i]) / (3 * k * k); }
    let a = 0, b = 0;
    for(const v of out) { a += v; b += v * v; }
    a /= out.length;
    const spread = Math.sqrt(Math.max(1e-6, b / out.length - a * a));
    return out.map(v => (v - a) / spread);
}

function solve(A, n) { // rows with the answer last
    for(let c = 0; c < n; c++) {
        let p = c;
        for(let r = c + 1; r < n; r++) if(Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
        if(Math.abs(A[p][c]) < 1e-9) return null;
        [A[c], A[p]] = [A[p], A[c]];
        for(let r = 0; r < n; r++) if(r !== c) { const f = A[r][c] / A[c][c]; for(let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
    }
    return A.map((row, i) => row[n] / row[i]);
}

// Moves stand.m a little, so that the picture lies exactly on the one before. The four points alone sway by a pixel or so,
// which is enough to make every wire look changed. What does not fit (a new dart, a hand) counts little.
function settle(levels, before) {
    const p = picture(levels, stand.m);
    let h = [1, 0, 0, 0, 1, 0, 0, 0, 1]; // both sides from -1 to 1
    for(const [k, rounds] of [[4, 6], [2, 5]]) {
        const n = S / k, was = grey(before, k), now = grey(p, k), c = (n - 1) / 2;
        for(let i = 0; i < rounds; i++) {
            const A = Array.from({ length: 8 }, () => new Float64Array(9)), j = new Float64Array(8);
            for(let y = 1; y < n - 1; y++) for(let x = 1; x < n - 1; x++) {
                const X = (x - c) / c, Y = (y - c) / c;
                if(X * X + Y * Y > 0.9) continue;
                const q = h[6] * X + h[7] * Y + 1, U = (h[0] * X + h[1] * Y + h[2]) / q, V = (h[3] * X + h[4] * Y + h[5]) / q, u = U * c + c, v = V * c + c;
                if(!(u >= 1 && v >= 1 && u < n - 2 && v < n - 2)) continue;
                const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, o = y0 * n + x0;
                const a = now[o], b = now[o + 1], d = now[o + n], e = now[o + n + 1];
                const gx = ((b - a) * (1 - fy) + (e - d) * fy) * c / q, gy = ((d - a) * (1 - fx) + (e - b) * fx) * c / q;
                const r = was[y * n + x] - ((a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy), w = 1 / (1 + (r / 0.35) ** 2);
                j[0] = gx * X; j[1] = gx * Y; j[2] = gx; j[3] = gy * X; j[4] = gy * Y; j[5] = gy; j[6] = -(gx * U + gy * V) * X; j[7] = -(gx * U + gy * V) * Y;
                for(let s = 0; s < 8; s++) { const g = w * j[s]; for(let t = s; t < 8; t++) A[s][t] += g * j[t]; A[s][8] += g * r; }
            }
            for(let s = 0; s < 8; s++) { for(let t = 0; t < s; t++) A[s][t] = A[t][s]; A[s][s] = A[s][s] * 1.0001 + 1e-6; }
            const by = solve(A, 8);
            if(!by || by.some(v => !(Math.abs(v) < 0.2))) return;
            h = h.map((v, s) => s < 8 ? v + by[s] : v);
            if(Math.hypot(...by) < 2e-4) break;
        }
    }
    const half = (S - 1) / 2, go = [half, 0, half, 0, half, half, 0, 0, 1], m = mul(stand.m, mul(go, mul(h, inv(go))));
    if([[60, 60], [324, 60], [324, 324], [60, 324]].some(c => { const a = at(inv(stand.m), at(m, c)); return !(Math.hypot(a[0] - c[0], a[1] - c[1]) < 25); })) return; // that is not the same board
    stand.m = m.map(v => v / m[8]);
}

const cellOf = (p) => Math.max(0, Math.min(N - 1, Math.round((p[1] - 1.5) / 4))) * N + Math.max(0, Math.min(N - 1, Math.round((p[0] - 1.5) / 4)));

const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 11;

// How far the nearest wire is, in millimetres.
function toWire([x, y]) {
    const r = Math.hypot(x, y), turn = ((Math.atan2(x, -y) * 180 / Math.PI + 369) % 18 + 18) % 18;
    return Math.min(...[6.4, 16, 99, 109, 162, 172].map(w => Math.abs(r - w)), r > 16 ? r * Math.sin(Math.min(turn, 18 - turn) * Math.PI / 180) : 99);
}

// Millimetres on the board; the small error of the first fix is evened out over all looks.
const onBoard = (p) => at(fit(CANON.map((c, i) => [c[0] + stand.fix[i][0], c[1] + stand.fix[i][1]]), CAL), p);

// --- THE CLOSE-UP ---
// c: the middle, in the network's picture. Gives the logarithms of what the net makes of each place, and of no tip at all.
const placeOf = (c, i) => [c[0] + ((i % CG) * 2 + 0.5 - (C - 1) / 2) / 2, c[1] + ((i / CG | 0) * 2 + 0.5 - (C - 1) / 2) / 2];
// turn: which look at the same place this is. Each shows the net the picture turned or mirrored another way, else they would all share the same mistake.
const TURNS = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, 1], [0, 1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0], [1, 0, 0, -1], [0, -1, -1, 0]];
async function closeUp(levels, m, ref, c, turn = 0) {
    let session;
    const net = second ? turn % 2 : 0;
    try { session = net ? second : await loadClose(); } catch(e) { return null; }
    loadSecond();
    const q = TURNS[turn % 8], half = (C - 1) / 2, part = [q[0] / 2, q[1] / 2, c[0] - (q[0] + q[1]) * half / 2, q[2] / 2, q[3] / 2, c[1] - (q[2] + q[3]) * half / 2, 0, 0, 1], x = new Float32Array(6 * C * C);
    x.set(picture(ref.levels, mul(ref.m, part), C)); x.set(picture(levels, mul(m, part), C), 3 * C * C);
    const out = (await session.run({ pair: new cpuRuntime.Tensor('float32', x, [1, 6, C, C]) })).logits.data;
    let top = -Infinity, sum = 0;
    for(const v of out) top = Math.max(top, v);
    for(const v of out) sum += Math.exp(v - top);
    const logs = new Float32Array(out.length), g = (CG - 1) / 2;
    logs[CG * CG] = Math.max(-14, out[CG * CG] - top - Math.log(sum));
    for(let v = 0, i = 0; v < CG; v++) for(let u = 0; u < CG; u++, i++) { // back to how the picture lies
        const a = u - g, b = v - g;
        logs[Math.round(q[2] * a + q[3] * b + g) * CG + Math.round(q[0] * a + q[1] * b + g)] = Math.max(-14, out[i] - top - Math.log(sum));
    }
    logs.net = net;
    return logs;
}

// The points the board is known by leave the wires a millimetre off here and there. Around a dart the fields themselves tell more:
// each colour is most even where they lie right. Gives how far to the right and down they are of where they were thought to be, in the
// network's pixels, as the picture from before the dart shows it. [0, 0] when that changes little.
const SHIFT = 6;
function offAt(ref, c) {
    const part = [0.5, 0, c[0] - (C - 1) / 4, 0, 0.5, c[1] - (C - 1) / 4, 0, 0, 1], x = picture(ref.levels, mul(ref.m, part), C), n = C * C, W = C + 2 * SHIFT, kinds = new Int8Array(W * W).fill(-1);
    const h = fit(CANON.map((c, i) => [c[0] + stand.fix[i][0], c[1] + stand.fix[i][1]]), CAL);
    for(let v = 0; v < W; v++) for(let u = 0; u < W; u++) {
        const [a, b] = at(h, [c[0] + (u - SHIFT - (C - 1) / 2) / 2, c[1] + (v - SHIFT - (C - 1) / 2) / 2]), r = Math.hypot(a, b), k = Math.floor((Math.atan2(a, -b) * 180 / Math.PI + 369) % 360 / 18) & 1;
        if(r < 215) kinds[v * W + u] = r > 172 ? 0 : r < 6.4 ? 2 : r < 16 ? 3 : (r > 99 && r < 109) || r > 162 ? 2 + k : k; // black, white, red, green
    }
    const cost = [], side = 2 * SHIFT + 1;
    for(let dy = -SHIFT; dy <= SHIFT; dy++) for(let dx = -SHIFT; dx <= SHIFT; dx++) {
        const N0 = [0, 0, 0, 0], sum = new Float64Array(12), sq = new Float64Array(12);
        let all = 0, spread = 0;
        for(let v = 1; v < C; v += 2) for(let u = 1; u < C; u += 2) {
            const k = kinds[(v + SHIFT - dy) * W + u + SHIFT - dx], i = v * C + u;
            if(k < 0) continue;
            N0[k]++; all++;
            for(let q = 0; q < 3; q++) { const z = Math.sqrt(x[q * n + i]); sum[k * 3 + q] += z; sq[k * 3 + q] += z * z; }
        }
        for(let j = 0; j < 12; j++) if(N0[j / 3 | 0]) spread += sq[j] - sum[j] ** 2 / N0[j / 3 | 0];
        cost.push(all > 900 ? spread / all : 1);
    }
    const best = cost.indexOf(Math.min(...cost)), bx = best % side, by = best / side | 0;
    if(!bx || !by || bx === side - 1 || by === side - 1 || cost[SHIFT * side + SHIFT] < 1.01 * cost[best]) return [0, 0];
    const low = (a, b, d) => { const f = a + d - 2 * b; return f > 1e-9 ? (a - d) / (2 * f) : 0; };
    return [(bx - SHIFT + low(cost[best - 1], cost[best], cost[best + 1])) / 2, (by - SHIFT + low(cost[best - side], cost[best], cost[best + side])) / 2];
}
// A place beside a dart in millimetres, by the fields as they are there.
const onField = (t, p) => onBoard(t.off ? [p[0] - t.off[0], p[1] - t.off[1]] : p);

// Which field a place on the board is in, as a number: 100 x ring + place around the board.
const RADII = [6.4, 16, 99, 109, 162, 172];
function fieldNumber([x, y]) {
    const r = Math.hypot(x, y), ring = RADII.findIndex(w => r <= w);
    return ring < 0 ? -1 : ring < 2 ? ring * 100 : ring * 100 + Math.floor((Math.atan2(x, -y) * 180 / Math.PI + 369) % 360 / 18);
}

// Several looks at one dart, added up. Looks one after the other share their faults, so each counts a part. The later ones count more:
// a dart that has just landed trembles, and the camera takes a moment to show it sharp. sum: the weight of all looks together.
// Whether there is a tip and where it is are added up apart: else a tip that moves by a pixel from look to look would speak for none at all.
const SHARE = 0.6, FADE = 0.75;
function addLook(t, log) {
    let there = 0;
    for(let i = 0; i < CG * CG; i++) there += Math.exp(log[i]);
    const odds = Math.max(-5, Math.min(5, Math.log(Math.max(1e-6, there) / Math.max(1e-6, 1 - there))));
    t.last = there; t.by = t.by || []; t.by[log.net] = log.slice(0, CG * CG);
    if(!t.log) { t.log = log.slice(0, CG * CG); t.odds = odds; t.n = t.sum = 1; return; }
    for(let i = 0; i < CG * CG; i++) t.log[i] = t.log[i] * FADE + log[i];
    t.odds = t.odds * FADE + odds; t.n++; t.sum = t.sum * FADE + 1;
}
// A dart that is in already is looked at again after the next one has landed: what is closer to that one tells nothing about it.
function ownHalf(tip, log) {
    const others = stand.tips.filter(o => o !== tip && Math.hypot(o.p[0] - tip.t.c[0], o.p[1] - tip.t.c[1]) < 60);
    if(!others.length) return true;
    let own = 0, all = 0;
    for(let i = 0; i < CG * CG; i++) {
        const q = placeOf(tip.t.c, i), v = Math.exp(log[i]), far = Math.hypot(q[0] - tip.p[0], q[1] - tip.p[1]);
        all += v;
        if(others.some(o => Math.hypot(q[0] - o.p[0], q[1] - o.p[1]) < far)) log[i] = -14; else own += v;
    }
    return own > 0.3 * all;
}
// How sure it is that there is a tip; the fields it may be in with how likely each is; and its place in the likeliest one.
// Has each of the two nets last seen the tip about where they place it together?
function agreed(t) {
    return t.by.every(log => { let own = 0; for(let i = 0; i < CG * CG; i++) { const q = placeOf(t.c, i); if(Math.hypot(q[0] - t.p[0], q[1] - t.p[1]) < 10) own += Math.exp(log[i]); } return own > 0.3; });
}
function verdict(t) {
    const k = (1 + SHARE * (t.sum - 1)) / t.sum, w = new Float64Array(CG * CG), fields = new Map();
    let top = -Infinity, there = 0, best = 0;
    for(const v of t.log) top = Math.max(top, v * k);
    for(let i = 0; i < w.length; i++) { w[i] = Math.exp(t.log[i] * k - top); there += w[i]; if(w[i] > w[best]) best = i; }
    const peak = placeOf(t.c, best);
    for(let i = 0; i < CG * CG; i++) {
        if(w[i] < 1e-5 * there) continue;
        const q = placeOf(t.c, i), mm = onField(t, q), f = fieldNumber(mm), o = fields.get(f) || { w: 0, x: 0, y: 0, top: 0, at: null };
        // The place is the middle of what is near the strongest one.
        const near = Math.hypot(q[0] - peak[0], q[1] - peak[1]) < 5 ? w[i] : w[i] * 0.02;
        o.w += w[i]; o.x += q[0] * near; o.y += q[1] * near; o.near = (o.near || 0) + near;
        if(w[i] > o.top) { o.top = w[i]; o.at = q; }
        fields.set(f, o);
    }
    const list = [...fields].map(([f, o]) => { const mid = [o.x / o.near, o.y / o.near]; return { q: fieldNumber(onField(t, mid)) === f ? mid : o.at, w: o.w / Math.max(1e-9, there) }; }).sort((a, b) => b.w - a.w).slice(0, 6);
    return { sure: 1 / (1 + Math.exp(-k * t.odds)), p: list.length ? list[0].q : peak, fields: list };
}
// Have the looks at this dart also spoken for that place? Then what is seen there is the same dart.
function mayBe(tip, p) {
    if(!tip.t || !tip.t.log) return false;
    const k = (1 + SHARE * (tip.t.sum - 1)) / tip.t.sum, top = Math.max(...tip.t.log);
    let here = 0, all = 0;
    tip.t.log.forEach((v, i) => { const w = Math.exp((v - top) * k), q = placeOf(tip.t.c, i), far = Math.hypot(q[0] - p[0], q[1] - p[1]); all += w; if(far < 5 && far < Math.hypot(q[0] - tip.p[0], q[1] - tip.p[1])) here += w; });
    return here > 0.08 * all;
}
// Next to the empty board the darts that are in already show as well: their tips are not asked about.
function leaveOut(log, c, ref) {
    if(ref !== stand.empty || ref === stand.ref) return;
    const known = stand.tips.filter(t => Math.hypot(t.p[0] - c[0], t.p[1] - c[1]) < 60);
    if(known.length) for(let i = 0; i < CG * CG; i++) { const q = placeOf(c, i); if(known.some(t => Math.hypot(q[0] - t.p[0], q[1] - t.p[1]) < 7)) log[i] = -14; }
}
// Around a guess, and once more when the tip is far from it or beside the edge. Gives { p, sure, fields, log, c, n } or null.
async function measure(levels, m, ref, guess) {
    let t = { c: guess }, v = null;
    for(let i = 0; i < 2; i++) {
        const log = await closeUp(levels, m, ref, t.c);
        if(!log) return null;
        leaveOut(log, t.c, ref);
        t = { c: t.c }; addLook(t, log); v = verdict(t);
        if(v.sure < 0.3 || Math.hypot(v.p[0] - t.c[0], v.p[1] - t.c[1]) < 14) break;
        if(!i) t = { c: v.p };
    }
    return Object.assign(t, v);
}

// A board looks the same turned by two fields. So the picture itself, turned, can stand in for one without the dart.
function byTwo(m, k) {
    const c = at(fit(CAL, CANON.map((c, i) => [c[0] + stand.fix[i][0], c[1] + stand.fix[i][1]])), [0, 0]), a = k * Math.PI / 5, x = Math.cos(a), y = Math.sin(a);
    return mul(m, [x, -y, c[0] - x * c[0] + y * c[1], y, x, c[1] - y * c[0] - x * c[1], 0, 0, 1]);
}
// A close look at a place with nothing but this picture. which: there are two turns to choose from, those that bring no dart near the place.
// In the middle of the board that is half a turn. Gives a dart that has looks of its own, or null.
async function byItself(levels, p, others, which) {
    const all = [p, ...others], clear = (k) => { const m = inv(byTwo([1, 0, 0, 0, 1, 0, 0, 0, 1], k)); return Math.min(60, ...all.map(o => { const q = at(m, o); return Math.hypot(q[0] - p[0], q[1] - p[1]); })); };
    const k = [1, -1, 2, -2, 3, -3, 4, -4, 5].map(k => [k, clear(k)]).sort((a, b) => b[1] - a[1])[which][0], t = { c: p, ref: { levels, m: byTwo(stand.m, k) }, there: [] };
    for(let n = 0; n < 2; n++) {
        const log = await closeUp(levels, stand.m, t.ref, p, n);
        if(!log) return null;
        for(let i = 0; i < CG * CG; i++) { const q = placeOf(p, i), own = Math.hypot(q[0] - p[0], q[1] - p[1]); if(others.some(o => Math.hypot(q[0] - o[0], q[1] - o[1]) < own)) log[i] = -14; }
        addLook(t, log); t.there.push(t.last);
    }
    t.off = offAt(t.ref, p); Object.assign(t, verdict(t));
    return t.sure > 0.9 && Math.hypot(t.p[0] - p[0], t.p[1] - p[1]) < 8 ? { p: t.p, t, left: 2 } : null;
}

// A dart as the page gets it: millimetres on the board, and the fields it may be in, each with a place in it and how likely it is.
const tell = (t) => ({ id: t.id, here: t.here, sure: t.sure, p: onField(t.t || t, t.p), looks: t.t ? (t.t.there ? Math.max(3, t.t.n) : t.t.n) : 0, done: !t.left, fields: t.t ? t.t.fields.map(f => ({ p: onField(t.t, f.q).map(v => Math.round(v * 10) / 10), w: Math.round(f.w * 1000) / 1000 })) : undefined });

// cal: starts over with the board there. Otherwise looks for what has changed.
async function standStep({ data, w, h, cal, idle = [] }) {
    const session = await load(), levels = pyramid(data, w, h), start = !!cal;
    let kept = null; // the empty board from before it was lost from sight, and how the board lay on it
    if(start) {
        const m = fit(CANON, cal);
        if(!m) return { state: 'moved' };
        kept = stand && (stand.empty ? { empty: stand.empty, fix: stand.fix, n: stand.n } : stand.spare) || null;
        stand = { m, fix: CANON.map(() => [0, 0]), n: 0, ref: null, empty: null, tips: [], next: 1, odd: 0, moved: 0, dim: 0, spare: kept };
    }
    if(!stand) return { state: 'moved' };
    stand.time = (stand.time || 0) + 1; stand.now = performance.now();
    let before = stand.ref && stand.ref.p; const there = stand.tips.concat(stand.lost || []).filter(t => !idle.includes(t.id)).length; // darts of this round, also one that another hides
    let p, maps, b, off, drift;
    const see = async () => {
        p = picture(levels, stand.m); maps = await run(session, p, before); b = readBoard(maps);
        off = b.cal.map((c, i) => [c[0] - CANON[i][0], c[1] - CANON[i][1]]);
        drift = off.reduce((a, o, i) => a + Math.hypot(o[0] - stand.fix[i][0], o[1] - stand.fix[i][1]), 0) / 4;
    };
    levels.gain = start ? stand.gain = kept ? kept.empty.levels.gain || 1 : dimmed(picture(levels, stand.m)) : stand.gain || 1;
    levels.light = null;
    // Only when so much has changed that somebody would be in front: matching the light costs a little sharpness.
    const relight = async (was) => {
        if(shareChanged(change(blocks(p), was.blocks)) < 0.1 && b.sure >= 0.4) return;
        let light = null, best = 0.1;
        for(const w of [stand.empty, was]) {
            const l = w && lighting(p, w.p), share = l ? shareChanged(change(blocks(lit(p.slice(), l)), was.blocks)) : 1;
            if(share < best) { best = share; light = l; }
        }
        if(light) { levels.light = light; settle(levels, before); await see(); }
    };
    if(before) settle(levels, before);
    await see();
    if(!start && stand.ref) await relight(stand.ref);
    // A phone that sways has moved on since the board was found: it starts from where the board is in this picture.
    if(start) for(let i = 0; i < 2 && b.sure >= 0.5 && drift > 0.7 && drift < 60; i++) {
        const old = stand.m, m = fit(CANON, b.cal.map(q => at(old, q)));
        if(!m) break;
        stand.m = m; await see();
    }
    // Found again: next to the empty board all darts in it are new ones, and what has landed meanwhile is not lost.
    if(kept && b.sure >= 0.5 && drift < 4) {
        const m = stand.m, was = kept.empty;
        before = was.p; stand.fix = kept.fix; stand.n = kept.n; settle(levels, before); await see(); await relight(was);
        if(b.sure >= 0.5 && drift < 4 && shareChanged(change(blocks(p), was.blocks)) < 0.12) stand.empty = was;
        else { kept = before = levels.light = null; stand.m = m; stand.fix = CANON.map(() => [0, 0]); stand.n = 0; await see(); }
    } else kept = null;
    // In a hand, or leaning on something, the phone slides little by little: the board is followed.
    if(!start && b.sure >= 0.5 && drift > SLID && drift < 60) {
        const old = stand.m, m = fit(CANON.map((c, k) => [c[0] + stand.fix[k][0], c[1] + stand.fix[k][1]]), b.cal.map(q => at(old, q)));
        if(m) { stand.m = m; if(before) settle(levels, before); await see(); }
    }
    const now = blocks(p), d = stand.ref ? change(now, stand.ref.blocks) : null;
    // This picture next to the empty board, which may be from a brighter or darker moment: then it is brought to the light of that one.
    let empty = null;
    const asEmpty = () => {
        if(empty) return empty;
        empty = { d: change(now, stand.empty.blocks), p, levels };
        const light = shareChanged(empty.d) > 0.1 && lighting(p, stand.empty.p);
        if(!light) return empty;
        const q = lit(p.slice(), light), e = change(blocks(q), stand.empty.blocks), to = levels.slice(), had = levels.light;
        if(shareChanged(e) > 0.7 * shareChanged(empty.d)) return empty;
        to.gain = levels.gain; to.light = light.map(([k, o], c) => had ? [k * had[c][0], k * had[c][1] + o] : [k, o]);
        return empty = { d: e, p: q, levels: to };
    };
    // Flights can hide the points the board is known by. When little else has changed and it stays so,
    // nobody is in front: the board is where it was.
    const hidden = b.sure < 0.4;
    stand.dim = hidden ? stand.dim + 1 : 0;
    if(!start && d && !hidden && shareChanged(d) <= 0.1) stand.same = true;
    // Somebody steps in front while a dart is still being made sure of. Two calm looks that agree have to do then: of 30 such darts all were real,
    // and by the time the board is seen again they have been pulled out.
    const covered = () => {
        const { t, marks, ref } = stand.hang || {};
        if(!t) return { state: 'blocked' };
        stand.hang = stand.cands = stand.seen = null; stand.ref = ref;
        stand.tips.push({ p: t.p, sure: t.sure, t, left: 4, id: stand.next++, at: stand.time, landed: t.seen || stand.now, marks });
        return { state: 'blocked', added: [tell(stand.tips[stand.tips.length - 1])], gone: [], sure: b.sure, tips: stand.tips.map(tell) };
    };
    if(hidden && !(d && stand.tips.length && stand.dim > 1 && shareChanged(d) < 0.25)) return covered();
    // It lies exactly on the picture from before, but the board is read elsewhere: the phone has not moved, the board was taken in wrong.
    const same = d && !hidden && shareChanged(d) < 0.06;
    if(!start && !hidden && drift > 4 && !same) return { state: ++stand.moved > 1 ? 'moved' : 'blocked' };
    stand.moved = 0;
    // From low down three darts and their shadows cover a good part of the board: with them gone it looks like the empty one again.
    const bare = d && stand.empty && stand.tips.length && shareChanged(d) > 0.1 && shareChanged(asEmpty().d) < Math.min(0.1, 0.6 * shareChanged(d));
    if(d && !bare && shareChanged(d) > 0.1) { // somebody in front, or the light was switched: a dart changes a fiftieth
        stand.seen = null;
        // Somebody stood in front when the board was taken: nothing has looked like that since. As soon as it is still again, it begins anew.
        stand.still = stand.last && b.sure >= 0.6 && shareChanged(change(now, stand.last)) < 0.01 ? (stand.still || 0) + 1 : 0; stand.last = now;
        if(++stand.odd < 16 && !(!stand.same && stand.still > 2)) return covered();
        return { state: 'moved' };
    }
    // A dart that missed can hang in front of the board and become a part of the empty one. When it is pulled out, the board is like an earlier empty one.
    const older = !start && !hidden && d && !stand.tips.length && muchChanged(d) > 5 && (stand.olds || []).find(o => muchChanged(change(now, o.blocks)) < 0.4 * muchChanged(d));
    if(older) {
        stand.olds = stand.olds.filter(o => o !== older); stand.ref = stand.empty = stand.base = older; stand.cands = stand.seen = null; stand.odd = 0;
        return { state: 'unsure', added: [], gone: [], sure: b.sure, tips: [] };
    }
    if(!hidden && (drift < 2.5 || same)) {
        if(drift >= 2.5) stand.n = Math.min(stand.n, 2);
        const on = snap(p, b.cal); // on its own borders, where they are seen
        if(on) off = on.map((c, i) => [c[0] - CANON[i][0], c[1] - CANON[i][1]]);
        stand.n = Math.min(stand.n + 1, 40); stand.fix = stand.fix.map((f, i) => f.map((v, k) => v + (off[i][k] - v) / stand.n)); }

    let heat = maps.slice(4 * N * N, 5 * N * N), looks = 1;
    const more = async (...list) => { for(const i of list) await standLook(session, i, heat, p, before); looks += list.length; };
    const fresh = (heat, looks, d) => { // the surest new spots
        const found = [];
        for(let y = 1; y < N - 1; y++) for(let x = 1; x < N - 1; x++) {
            const i = y * N + x, v = heat[i];
            if(v < 0.15 * looks || (d && !changedBy(d, x, y, v / looks)) || [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1].some(o => heat[i + o] > v)) continue;
            const q = peak(heat, 0, x, y);
            // Holes in the wall and numbers. A new one just past the edge may be in a double: that is for the close-up to say.
            const r = Math.hypot(...onBoard(q)), off = r > 172 && v < OFF_BOARD * looks;
            if(off && (start || !d || v < 0.3 * looks || r > 180)) continue;
            if(stand.tips.every(t => Math.hypot(t.p[0] - q[0], t.p[1] - q[1]) > (d ? 2.5 : 5))) found.push({ p: q, sure: v / looks, off });
        }
        return found.sort((a, b) => b.sure - a.sure);
    };
    let found = fresh(heat, looks, d);
    if(start || (found.length && found[0].sure < NEW_SURE)) { await more(1); found = fresh(heat, looks, d); }
    // The close-up net has the last word on where a new dart is, and on whether it is one. Every guess is followed over the pictures
    // that come, also when the first net does not see it in one of them.
    // A dart also differs from the empty board. What only differs from the picture before it was an arm or a shadow in that one.
    // What has changed since that picture.
    const from = (ref) => {
        if(!ref || ref === stand.ref) return d;
        if(ref === stand.empty) return asEmpty().d;
        if(ref.seen !== stand.time) { ref.seen = stand.time; ref.diff = change(now, ref.blocks); }
        return ref.diff;
    };
    const bareAt = (p, ref) => {
        if(!stand.empty || stand.empty === ref) return false;
        const x = Math.round((p[0] - 1.5) / 4), y = Math.round((p[1] - 1.5) / 4);
        const same = (e) => {
            for(let v = Math.max(0, y - 2); v <= Math.min(N - 1, y + 2); v++) for(let u = Math.max(0, x - 2); u <= Math.min(N - 1, x + 2); u++) if(e[v * N + u] > CHANGED) return false;
            return true;
        };
        if(!same(asEmpty().d)) return false;
        if(ref.next !== stand.empty) { ref.next = stand.empty; ref.had = change(ref.blocks, stand.empty.blocks); }
        if(same(ref.had)) return false; // nothing was there to be pulled out: a dark tip on a dark field changes little
        // Around a dart that was pulled out, all that has changed looks like the empty board again. Around one that has just landed it does not.
        const c = from(ref), e = asEmpty().d; let other = 0, again = 0;
        for(let v = Math.max(0, y - 9); v <= Math.min(N - 1, y + 9); v++) for(let u = Math.max(0, x - 9); u <= Math.min(N - 1, x + 9); u++) if(c[v * N + u] > CLEARLY) e[v * N + u] > CHANGED ? other++ : again++;
        return !(other > 7 && other > 2 * again);
    };
    // Does the close-up see a tip there next to the empty board? It shares out what it sees between all the darts there: what belongs to the others is left out.
    const stillAt = async (p) => {
        // Darts were in from the start: there is no picture of the empty board yet. Then the turned one has to do.
        if(!stand.empty) return !!await byItself(levels, p, stand.tips.map(t => t.p).filter(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > 2), 0);
        const log = await closeUp(asEmpty().levels, stand.m, stand.empty, p), others = stand.tips.filter(t => Math.hypot(t.p[0] - p[0], t.p[1] - p[1]) > 2);
        if(!log) return false;
        let own = 0, all = Math.exp(log[CG * CG]);
        for(let i = 0; i < CG * CG; i++) {
            const q = placeOf(p, i), far = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if(others.some(t => Math.hypot(q[0] - t.p[0], q[1] - t.p[1]) < Math.min(far, 8))) continue;
            all += Math.exp(log[i]); if(far < 8) own += Math.exp(log[i]);
        }
        return own > 0.4 * all;
    };
    // A dart changes 2 % of the picture, 7 % at most. More is somebody who has just been in front: the picture is still blurred, and a net sees
    // in it what is not there. A faint guess then waits for calm ones. While it looks like the empty board again the darts are being pulled out.
    const much = d ? shareChanged(d) : 0, calm = much < 0.06 || (much < 0.1 && Math.abs(much - stand.much) < 0.015); // in the dark all pictures differ a little: then it does not change from look to look
    const jump = much - (stand.much || 0) > 0.008; // something has come since the look before
    stand.much = much;
    if(d && calm && stand.after && !stand.after.blocks) stand.after.blocks = now; // the first quiet picture after a round
    // Has all that lies between two places changed? For one or two of twelve steps it need not show: a grey barrel on a grey shadow.
    const joined = (a, b) => {
        let n = 0;
        for(let i = 0; i <= 12; i++) {
            const [x, y] = a.map((v, k) => Math.round((v + (b[k] - v) * i / 12 - 1.5) / 4));
            let top = 0;
            for(let q = Math.max(0, y - 2); q <= Math.min(N - 1, y + 2); q++) for(let r = Math.max(0, x - 2); r <= Math.min(N - 1, x + 2); r++) top = Math.max(top, d[q * N + r]);
            if(top > CHANGED) n++;
        }
        return n > 10;
    };
    // What has changed there only brings back how it looked a little before, or on an earlier empty board: that is no new dart, but one that
    // was pulled out, or one that was just flying by as the picture it is compared with was taken.
    const asEarlier = (t) => {
        if(!t.ref || !t.ref.blocks) return false;
        const { cells, dart, bare } = marksOf(t.p, t.ref.blocks, now), far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
        return cells.length > 3 && [...(stand.refs || []), ...(stand.olds || [])].some(o => o.at < t.ref.at && cells.filter((i, k) => far(dart[k], [o.blocks[i], o.blocks[N * N + i], o.blocks[2 * N * N + i]]) < 0.35 * far(dart[k], bare[k])).length > 0.7 * cells.length);
    };
    let shaking = false; // a dart that has just landed is seen in another place, and nothing else is new
    const closely = async (list, ref, more = false) => { // more: other guesses in the same picture
        const known = (stand.cands || []).filter(t => t.ref === ref || t.old), out = [], apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        if(!more) for(const t of known) {
            const f = list.find(f => Math.min(apart(f.p, t.p), apart(f.p, t.c)) < 16), log = await closeUp(levels, stand.m, t.ref, t.c, t.n);
            if(log) { const was = t.p; leaveOut(log, t.c, t.ref); addLook(t, log); Object.assign(t, verdict(t)); t.jump = apart(was, t.p) > 10 && fieldNumber(onField(t, was)) !== fieldNumber(onField(t, t.p)); /* it has just been in another field */ t.calm = (t.calm || 0) + (calm ? 1 : 0); }
            if(f) t.first = Math.max(t.first, f.sure);
            // Still unclear after some looks, as a black tip in a black field is: what is really there shows just as well next to the turned board.
            // One such look will do when the first net has seen something too, else both have to show it.
            if(!start && calm && !t.real && !t.proof && (t.n === 3 || t.n === 4) && t.sure > 0.2) {
                const o = await byItself(levels, t.p, stand.tips.concat(known.filter(o => o !== t && o.sure > 0.5)).map(o => o.p), t.n - 3);
                if(o && Math.hypot(o.p[0] - t.p[0], o.p[1] - t.p[1]) < 5 && Math.min(...o.t.there) > 0.85) t.shown = (t.shown || 0) + 1;
                t.proof = t.shown >= (t.first < 0.3 ? 2 : 1); t.asked = true;
            }
            if(t.proof) t.sure = Math.max(t.sure, 0.97);
        }
        for(const f of list.slice(0, 4)) {
            if(known.some(t => Math.min(apart(f.p, t.p), apart(f.p, t.c)) < 16)) continue;
            const t = await measure(levels, stand.m, ref, f.p);
            if(!t) return list.filter(f => !f.off); // the net is not there
            t.ref = ref; t.first = f.sure; t.born = stand.time; t.seen = stand.now; t.calm = calm ? 1 : 0; t.still = !start && !!d && shareChanged(d) < 0.003; known.push(t);
            if(t.sure > 0.1) { t.off = offAt(ref, t.p); Object.assign(t, verdict(t)); }
        }
        // A thin dark dart may change the coarse picture too little: the close-up is asked too before a sure one is thrown away.
        for(const t of known) t.bare = asEarlier(t) || !t.real && bareAt(t.p, t.ref) && !(t.sure > 0.9 && t.first >= NEW_MIN && (t.real = await stillAt(t.p)));
        // One that is clearly past the edge scores nothing, but it is what has changed: a faint guess on the board is then its shadow.
        if(known.some(t => t.sure > 0.9 && t.ref === stand.ref && Math.hypot(...onBoard(t.p)) > 171)) stand.past = stand.time;
        // First those that both nets are sure of: a faint spot on the barrel can look just as good to the close-up.
        const both = (t) => t.first >= NEW_MIN && t.sure > 0.9;
        known.sort((a, b) => both(b) - both(a) || b.sure - a.sure).forEach((t, i) => {
            // Two that came in the same look with nothing but changes from one to the other are one dart: where its barrel begins can look like a tip too.
            const of = d && t.first < 0.8 && known.slice(0, i).find(o => o.born === t.born && o.ref === t.ref && o.first > t.first && !o.part && apart(o.p, t.p) > 14 && joined(o.p, t.p));
            if(of) t.part = of; else if(known.includes(t.part)) t.part = null; // the other one looks less like a tip by now
            // Two just as clear ones with one change between them: a few more looks tell which one is the tip, or that there are two.
            t.rival = !!d && t.n < 4 && known.some(o => o !== t && Math.abs(o.born - t.born) < 2 && o.ref === t.ref && o.sure > 0.5 && t.sure > 0.5 && apart(o.p, t.p) > 14 && apart(o.p, t.p) < 60 && joined(o.p, t.p));
            // Whatever shows right beside a dart that has just landed is that dart: it trembles, or its black tip is taken for a little further up now.
            if(stand.tips.some(o => stand.now - o.landed < NEXT && apart(o.p, t.p) < BARREL)) { shaking = true; return; }
            // Later too, when only the close-up sees it.
            if(t.sure < (t.n > 1 ? 0.3 : 0.1) || t.n > 7 || t.bare || (t.first < 0.15 && stand.tips.some(o => stand.time - o.at < 7 && apart(o.p, t.p) < BARREL)) || out.some(o => near(o.p, t.p) || (t.first < NEW_MIN && apart(o.p, t.p) < BARREL)) || (t.first < 0.3 && Math.hypot(...onBoard(t.p)) > 171) || stand.tips.some(o => apart(o.p, t.p) < 2 || (apart(o.p, t.p) < 14 && mayBe(o, t.p)) || (t.ref !== stand.ref && (o.past || []).some(q => apart(q, t.p) < 8)))) return; // a dart that is in can show again, also where it was first taken to be
            out.push(t);
        });
        stand.cands = out;
        // A second dart right beside one that is in looks like that one seen again. The change it has made stays.
        const beside = known.find(t => t.sure > 0.9 && agreed(t) && !t.bare && t.ref === stand.ref && Math.hypot(...onBoard(t.p)) < 165 && stand.tips.some(o => apart(o.p, t.p) < 14));
        if(beside && calm) stand.beside = stand.beside && stand.beside.ref === stand.ref && apart(stand.beside.t.p, beside.p) < 5 ? { ...stand.beside, t: beside, n: stand.beside.n + (stand.beside.time < stand.time ? 1 : 0), time: stand.time } : { ref: stand.ref, t: beside, n: 1, time: stand.time };
        return out.map(t => ({ p: t.p, sure: t.sure, t }));
    };
    // Enough to count as a dart? One the first net hardly saw, one between two fields and a second one at the same time need more.
    // A black tip in a black field is never quite sure: it counts when four looks say the same and the first net has seen something too.
    // The last look must show it too: one that hit and fell was there for a moment. While the others are being pulled out nothing faint is new.
    // A faint one that came in the same look as a clear one is that one's flight: two do not land in the same moment.
    const flight = (t, of) => t.first < NEW_MIN && of && of !== t && t.born === of.born;
    const shows = (t) => t.first >= 0.15 || changedBy(stand.empty && stand.empty !== stand.ref ? asEmpty().d : d, ...t.p.map(v => Math.round((v - 1.5) / 4)), 0);
    // A dart always changes something on the board, also a dark one on a dark field: never less than a five hundredth in 1300 darts.
    const since = (t) => from(t.ref); // one that landed together with another is compared with the picture before both
    // At the double ring the wires shine now this way, now that, and the nets take it for a faint dart. A real one changes much more, and right there: 18 cells or more in 430 darts, the wires 10 at most.
    const wires = (t) => { const r = Math.hypot(...onBoard(t.p)); return t.first < NEW_MIN && r > 150 && r < 176 && clearlyNear(since(t), t.p) < 14; };
    const nothing = (t) => wires(t) || (Math.hypot(...onBoard(t.p)) < 172 && shareChanged(since(t)) < (t.first < NEW_MIN ? 0.0015 : 0.001));
    // A faint spot beside a dart that is in, which came up while nothing was new on the board, is the flight or the shadow of that one, or where its
    // barrel begins. That never showed more than 0.57 at first; a real one 18 mm from another showed 0.74.
    const ghost = (t) => t.still && t.first < (t.proof ? NEW_MIN : 0.65) && stand.tips.some(o => Math.hypot(o.p[0] - t.p[0], o.p[1] - t.p[1]) < BARREL);
    // The camera may have been started with darts in that it did not see. Pulled out they leave a change too, which only the close-up takes for a dart.
    // But that one is there from the first quiet picture after the round on: a new dart has changed something since.
    const old = (t) => !t.proof && t.first < 0.15 && t.ref === stand.empty && !!stand.after && !!stand.after.blocks && clearlyNear(from(stand.after), t.p) < 3;
    const fine = (t, i) => (t.last > 0.4 || t.proof) && !t.jump && !old(t) && !nothing(t) && !ghost(t) && !t.rival && (t.proof || agreed(t)) && !bare && (t.first >= NEW_MIN || (calm && t.calm > 1)) && !(t.part && (stand.tips.some(o => o.t === t.part) || (stand.cands || []).includes(t.part))) && !(t.first < 0.3 && stand.time - stand.past < 10) && shows(t) && !flight(t, i && found[0].t) && !((t.first < NEW_MIN || Math.hypot(...onBoard(t.p)) > 172) && stand.tips.some(o => o.away));
    const enough = (t, i) => fine(t, i) && ((t.sure > (t.first < 0.4 ? 0.995 : t.first < NEW_MIN ? 0.98 : i ? 0.9 : 0.6) && t.n >= (i ? 4 : t.first < NEW_MIN || t.fields[0].w < 0.6 ? 3 : 2)) || (!i && t.first >= 0.3 && t.sure > 0.85 && t.n > 3));
    // Where the picture has changed but no tip was found: both ends and the middle of the change.
    const ends = () => {
        const list = [], e = stand.empty && stand.empty !== stand.ref ? asEmpty().d : d; // where one was pulled out it is like the empty board again
        for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(d[y * N + x] > CLEARLY && e[y * N + x] > CLEARLY && Math.hypot(x - N / 2, y - N / 2) < 0.46 * N) list.push([x, y]);
        if(list.length < 5) return [];
        // A dart with its shadow is in one place. Bits all around the rim are a board that lies a little differently than before.
        const half = [0, 1].map(k => list.map(q => q[k]).sort((a, b) => a - b)[list.length >> 1]);
        if(list.filter(([x, y]) => Math.hypot(x - half[0], y - half[1]) < 28).length < 0.75 * list.length) return [];
        if(!stand.odd && Math.hypot(...onBoard(half.map(v => 4 * v + 1.5))) > 150) return []; // a small change at the rim is mostly the board itself
        const mean = [0, 1].map(k => list.reduce((a, q) => a + q[k], 0) / list.length);
        let xx = 0, xy = 0, yy = 0;
        list.forEach(([x, y]) => { x -= mean[0]; y -= mean[1]; xx += x * x; xy += x * y; yy += y * y; });
        const a = Math.atan2(2 * xy, xx - yy) / 2, along = list.map(([x, y]) => [(x - mean[0]) * Math.cos(a) + (y - mean[1]) * Math.sin(a), x, y]).sort((a, b) => a[0] - b[0]);
        return [along[along.length * 0.05 | 0], along[along.length * 0.95 | 0], along[along.length >> 1]].map(([, x, y]) => ({ p: [x * 4 + 1.5, y * 4 + 1.5], sure: 0.1 }));
    };
    if(kept) found = await closely(found, kept.empty);
    if(!start && d) {
        found = await closely(found, stand.ref);
        // Nothing there: the first net may have pointed at the flight, too far from the tip for the close-up.
        if(!found.length && (stand.odd || muchChanged(d) > 7) && there < 3 && shareChanged(d) <= 0.06) found = await closely(ends(), stand.ref);
        // Still not clear after some looks: they may all be at the barrel. The tip is at one end of what has changed.
        else if(found.length && found[0].t && [3, 5].includes(found[0].t.n) && !enough(found[0].t, 0) && shareChanged(d) <= 0.06) found = await closely(ends(), stand.ref, true);
    }
    // Something has been different for a while, but no dart was found: one may have landed while a hand or a blurred picture was in the way.
    // Next to the empty board it is seen again.
    if(!start && stand.odd === 3 && stand.empty && !(found.length && found[0].sure >= NEW_MIN)) {
        const all = (await run(session, asEmpty().p, stand.empty.p)).slice(4 * N * N, 5 * N * N), missed = (await closely(fresh(all, 1, asEmpty().d), stand.empty)).filter(f => f.sure >= NEW_SURE);
        if(missed.length) { found = missed; (stand.cands || []).forEach(t => { t.old = true; }); } // the next looks go on with these
    }

    // One that landed in a blurred or half hidden picture may have become a part of what is compared with. Now and then
    // the board is therefore compared with what it was like when the last dart went in.
    if(!start && d && !found.length && !stand.odd && stand.base && stand.base !== stand.ref && there < 3 && (++stand.quiet === 3 || stand.quiet % 12 === 0)) {
        const then = change(now, stand.base.blocks);
        if(shareChanged(then) < 0.1 && fresh((await run(session, p, stand.base.p)).slice(4 * N * N, 5 * N * N), 1, then).some(f => f.sure >= NEW_MIN && !f.off)) {
            stand.ref = stand.base;
            return { state: 'unsure', added: [], gone: [], sure: b.sure, tips: stand.tips.map(tell) };
        }
    }

    // One may have landed before the one before it was made sure of, and so be in the picture that is compared with. Next to the empty board
    // it is seen: right after each new dart, and now and then.
    if(!start && d && !found.length && !stand.odd && stand.empty && stand.empty !== stand.ref && stand.tips.length && there < 3 && (stand.check || ++stand.idle % 6 === 0)) {
        stand.check = Math.max(0, (stand.check || 0) - 1);
        const all = (await run(session, asEmpty().p, stand.empty.p)).slice(4 * N * N, 5 * N * N), f = fresh(all, 1, asEmpty().d).filter(f => stand.tips.every(t => Math.hypot(t.p[0] - f.p[0], t.p[1] - f.p[1]) > 14));
        if(f.length) {
            const list = (await closely(f.slice(0, 1), stand.empty)).filter(f => f.t && f.sure >= NEW_SURE);
            if(list.length) { found = list; (stand.cands || []).forEach(t => { t.old = true; }); } else stand.cands = null;
        }
    }

    // What belongs to a dart that is in does not take the place of a new one.
    if(!start && found.length > 1) found = found.filter(f => !(f.t && ghost(f.t))).concat(found.filter(f => f.t && ghost(f.t)));
    // Just like the empty board again: whatever still looks like a dart is only what one that was pulled out has left behind.
    if(!start && d && stand.empty && stand.ref !== stand.empty && stand.tips.length && found.length && shareChanged(asEmpty().d) < 0.0015) { found = []; stand.cands = null; }
    // Darts are gone where the board looks like the empty one again and the network agrees.
    // A clear new dart comes first: it can hide the others.
    let gone = [], moved = false;
    // With three in there is no fourth: then the others have been pulled out and the next player has thrown already.
    // But a faint one does not count while one of the others is going, so it does not hold that one up either.
    const holds = found.length && found[0].sure >= NEW_SURE && !(found[0].t && found[0].t.first < NEW_MIN && stand.tips.some(t => t.away));
    // Not one of the others is there any more: they are just being pulled out, and what looks new was only half gone. For three looks at most, then it is new.
    let left = !(holds && d && stand.empty && stand.tips.length && found[0].t && enough(found[0].t, 0));
    if(!left) { const e = asEmpty().d; left = stand.tips.some(t => e[cellOf(t.p)] >= CHANGED * 1.5 || changedBy(e, ...t.p.map(v => Math.round((v - 1.5) / 4)), 0)); }
    stand.held = left ? 0 : (stand.held || 0) + 1;
    left = left || stand.held > 3;
    if(stand.tips.length && d && (there > 2 || !holds || !left)) {
        const dEmpty = stand.empty && asEmpty().d;
        gone = stand.tips.filter(t => (!dEmpty || dEmpty[cellOf(t.p)] < CHANGED * 1.5) && !(t.marks && stillThere(t.marks, now, stand.empty && stand.empty.blocks) > 0.7));
        if(gone.length) {
            const seen = grow((await run(session, stand.empty ? asEmpty().p : p, stand.empty && stand.empty.p)).slice(4 * N * N, 5 * N * N));
            gone = gone.filter(t => seen[cellOf(t.p)] < 0.12);
            // The first net can miss a dart that is still there; next to the empty board the close-up shows it. Its barrel and flight must show too.
            for(const t of stand.empty ? gone.filter(t => changedBy(dEmpty, ...t.p.map(v => Math.round((v - 1.5) / 4)), 0)) : []) if(await stillAt(t.p)) gone.splice(gone.indexOf(t), 1);
        }
        // One blurred picture is not enough.
        // While they are being pulled out the last one can be seen and not seen in turns, when the light is poor.
        const pulled = (stand.lost || []).length > 0;
        stand.tips.forEach(t => { t.away = gone.includes(t) ? (t.away || 0) + 1 : pulled ? Math.max(0, (t.away || 0) - 0.5) : 0; });
        gone = gone.filter(t => t.away > (pulled ? 1.4 : 1));
        // A clear new one although three have been thrown, and the close-up sees none of the others: the next player has begun.
        const next = found[0] && found[0].t;
        if(!gone.length && there > 2 && next && (next.first >= NEW_MIN || next.proof) && next.sure > 0.99 && next.n > 2 && !next.jump && stand.tips.every(t => Math.hypot(t.p[0] - next.p[0], t.p[1] - next.p[1]) > BARREL)) {
            let left = false;
            for(const t of stand.tips) left = left || await stillAt(t.p);
            if(!left) gone = stand.tips.slice();
            // They are still there, and nobody has four: one of them was none. What lies beside the board is the least certain, a shadow or a mark
            // on the wall. When the turned board proves the new one, it takes that place.
            const wrong = left && Math.hypot(...onBoard(next.p)) < 170 && stand.tips.filter(t => !idle.includes(t.id) && Math.hypot(...onBoard(t.p)) > 172).sort((a, b) => a.sure - b.sure)[0];
            if(wrong && (next.proof || next.n > 4 || await byItself(levels, next.p, stand.tips.map(o => o.p), 0))) {
                Object.assign(wrong, { p: next.p, sure: next.sure, t: next, left: 4, away: 0, landed: next.seen, marks: next.ref.blocks ? marksOf(next.p, next.ref.blocks, now) : null });
                found = []; stand.cands = null; moved = true;
            }
        }
    }
    const by = stand.beside;
    if(by && by.time === stand.time && by.n > 4 && by.ref === stand.ref && !found.length && !gone.length && muchChanged(d) > 20 && there < 3) { found = [{ p: by.t.p, sure: by.t.sure, t: Object.assign(by.t, { n: 9, first: 1 }) }]; stand.beside = null; }
    // Started with darts in, so there is no picture of the empty board yet. When the turned one shows neither the new dart nor any of the others,
    // those have been pulled out while somebody was in front, and what looks new is what they have left behind.
    const lone = !start && !stand.empty && !gone.length && stand.tips.length && found[0] && found[0].t;
    if(lone && lone.asked && !lone.proof && enough(lone, 0)) {
        let left = false;
        for(const t of stand.tips) for(const k of [0, 1]) left = left || !!await byItself(levels, t.p, stand.tips.filter(o => o !== t).map(o => o.p), k);
        if(!left) { gone = stand.tips.slice(); stand.cands = null; }
    }
    // One of an earlier round, far from the others or never really there, that the close-up has not seen for a while. The board is taken as it is now.
    let renew = false;
    if(stand.tips.length && !gone.length && !found.length && calm && d && stand.empty && stand.tips.every(t => idle.includes(t.id)) && stand.time % 3 === 0) {
        let there = false;
        for(const t of stand.tips) there = there || await stillAt(t.p);
        stand.stale = there ? 0 : (stand.stale || 0) + 1;
        if(stand.stale > 2) { gone = stand.tips.slice(); renew = true; stand.stale = 0; }
    }
    // Found again, and a faint spot where the board is as it was when it was empty: that is no dart.
    const asBefore = (t) => !!t && !!stand.empty && t.ref === stand.empty && t.first < NEW_MIN && (wires(t) || clearlyNear(asEmpty().d, t.p) < 6);
    let added = gone.length || !left ? [] : found.filter((f, i) => f.sure >= NEW_MIN && (start ? f.sure > 0.55 && !asBefore(f.t) && !(f.t && f.t.first < NEW_MIN) : i === 0 || f.sure >= NEW_SURE)).slice(0, 3 - Math.min(3, there));
    // Two at once are two darts only when they are apart: a wide spot is one.
    if(!start && added.length > 1) added = added.filter((f, i) => added.slice(0, i).every(o => { const a = onBoard(o.p), b = onBoard(f.p); return Math.hypot(a[0] - b[0], a[1] - b[1]) > 8; }));
    const pending = !start && !gone.length && !moved && there < 3 && found[0] && found[0].t;
    stand.hang = pending && pending.ref && pending.ref.blocks && pending.n > 1 && pending.calm > 1 && pending.sure > 0.97 && pending.last > 0.6 && fine(pending, 0)
        ? { t: pending, marks: marksOf(pending.p, pending.ref.blocks, now), ref: { blocks: now, p, levels, m: stand.m.slice(), at: stand.now } } : null;
    const wait = () => ({ state: 'unsure', added: [], gone: [], sure: b.sure, tips: stand.tips.map(tell) });
    if(!start && added.length && added[0].t) {
        // Looks add up until it is clear. The dart counts then, and a few more looks follow while it is in the game already.
        stand.seen = null;
        const sure = added.filter((f, i) => enough(f.t, i));
        if(!sure.length && added[0].t.n < 6) return wait();
        added = sure.map(f => ({ ...f, left: f.t.fields[0].w < 0.97 ? 6 : 4 }));
    } else if(!start && added.length) {
        // A dart that has just landed trembles, and one look is a millimetre or two off. It counts when it is seen again,
        // at the middle of the looks.
        const list = stand.seen && near(stand.seen[0].p, added[0].p) ? stand.seen.concat(added[0]) : [added[0]], mean = [0, 1].map(k => list.reduce((a, f) => a + f.p[k], 0) / list.length);
        stand.seen = list;
        if(list.length < (toWire(onBoard(mean)) < 2 ? 3 : 2)) return wait();
        added[0] = { p: mean, sure: list.reduce((a, f) => a + f.sure, 0) / list.length };
    }
    if(kept) added = added.map(f => f.t ? { ...f, left: 4 } : f);
    if(start) (stand.cands || []).forEach(t => { if(added.every(f => f.t !== t) && t.sure > 0.9) t.old = true; }); // faint, but the next looks go on with it
    if(start) added = added.map(f => f.t ? f : { ...f, once: 2 }); // there is no picture from before these: they get their closer look below
    if(added.length) {
        // One that is not clear yet does not become a part of the board when the next dart lands: it is still compared with its own picture from before.
        const open = (stand.cands || []).filter(t => t.ref && t.sure > (t.n > 1 ? 0.4 : 0.9) && t.first >= 0.15 && added.every(f => f.t !== t && !flight(t, f.t) && Math.hypot(f.p[0] - t.p[0], f.p[1] - t.p[1]) > BARREL));
        open.forEach(t => { t.old = true; });
        stand.seen = null; stand.cands = open.length ? open : null;
    }
    // One that was hidden by another dart was taken for gone; seen again while the others are still there it is the same one.
    // Only while others of the same round are: else it would hide a new dart that lands where one was rounds ago.
    const past = (t) => idle.includes(t.id);
    stand.lost = (stand.lost || []).filter(l => stand.tips.some(t => past(t) === past(l) && Math.abs(t.id - l.id) < 3) && !(past(l) && stand.now - l.lostAt > 15000));
    const back = [];
    added = added.filter(f => { const l = (stand.lost || []).find(l => Math.hypot(l.p[0] - f.p[0], l.p[1] - f.p[1]) < BARREL); if(l) { stand.lost = stand.lost.filter(o => o !== l); back.push({ ...l, away: 0, left: 0 }); } return !l; });
    // Nothing has changed just now, and yet there is a tip next to the empty board, close to a dart whose own tip is not seen where it was put:
    // that is the same dart, and this is where it is. A dark tip in a black field can be a centimetre off at first.
    if(!start && d && stand.empty && stand.ref !== stand.empty && shareChanged(d) < 0.003) for(const f of added.slice()) {
        const o = f.t && f.t.ref === stand.empty && stand.tips.find(o => !past(o) && !gone.includes(o) && o.t && Math.hypot(o.p[0] - f.p[0], o.p[1] - f.p[1]) < BARREL && asEmpty().d[cellOf(o.p)] < CHANGED * 1.5);
        if(!o || await stillAt(o.p)) continue;
        added.splice(added.indexOf(f), 1); moved = true;
        Object.assign(o, { p: f.p, sure: f.sure, t: f.t, left: f.left, away: 0, marks: f.t.ref.blocks ? marksOf(f.p, f.t.ref.blocks, now) : o.marks });
    }
    // The first look has nothing to compare with and sees some darts only faintly. Next to the turned board, in later and quiet pictures,
    // those show clearly, and shadows and barrels do not. Two of three such looks have to agree.
    if(start) stand.faint = kept ? [] : fresh(heat, looks, d).filter(f => f.sure > 0.2 && added.every(o => Math.hypot(o.p[0] - f.p[0], o.p[1] - f.p[1]) > BARREL)).slice(0, 4).map(f => ({ ...f, n: 0, yes: 0 }));
    else if(gone.length || (d && !calm) || there > 2) stand.faint = [];
    const f = !start && calm && !added.length && !back.length && !found.length && (stand.faint || [])[0];
    if(f) {
        let o = await byItself(levels, f.p, stand.tips.map(t => t.p), f.n++);
        if(o && Math.min(...o.t.there) < 0.85) o = null;
        if(o && ++f.yes === 1) f.o = o;
        if(f.yes > 1 || f.n > 2 || f.n - f.yes > 1) stand.faint.shift();
        if(f.yes > 1 && Math.hypot(o.p[0] - f.o.p[0], o.p[1] - f.o.p[1]) < 5 && stand.tips.every(t => Math.hypot(t.p[0] - o.p[0], t.p[1] - o.p[1]) > 5)) {
            added = [{ ...o, sure: f.sure, faint: true }];
            if(stand.empty === stand.ref) stand.empty = null; // that was no empty board
        }
    }
    added = added.map(f => ({ ...f, id: stand.next++, at: stand.time, landed: start || f.faint ? -Infinity : (f.t && f.t.seen) || stand.now, // when it was first seen: a dark one can take seconds to be sure
        marks: f.t && f.t.ref && f.t.ref.blocks ? marksOf(f.p, f.t.ref.blocks, now) : null }));
    // Are those that were in still there as the new one lands? If one is, nobody has pulled any out in between.
    if(added.length && d) for(const t of stand.tips) t.here = (!stand.empty || changedBy(asEmpty().d, ...t.p.map(v => Math.round((v - 1.5) / 4)), 0)) && (await stillAt(t.p) || !!await byItself(levels, t.p, stand.tips.filter(o => o !== t).concat(added).map(o => o.p), 0));
    stand.tips = stand.tips.filter(t => !gone.includes(t)).concat(back, added);
    const cleared = gone.length > 0 && !stand.tips.length, came = added.length + back.length;
    if(cleared) stand.after = {};
    if(came) stand.hang = null;
    gone.forEach(t => { t.lostAt = stand.now; });
    stand.lost = stand.tips.length ? (stand.lost || []).concat(gone) : [];

    // Closer looks at one that is in: they put it right when it was a millimetre or two on the wrong side of a wire.
    const again = !f && !came && !gone.length && !found.length && stand.tips.find(t => t.left);
    if(again) {
        again.left--;
        const log = await closeUp(levels, stand.m, again.t.ref, again.t.c, again.t.n);
        if(log && ownHalf(again, log)) { addLook(again.t, log); const v = verdict(again.t); if(v.sure > 0.5) { if(Math.hypot(v.p[0] - again.p[0], v.p[1] - again.p[1]) > 6) again.past = [...(again.past || []), again.p]; again.t.fields = v.fields; again.t.p = again.p = v.p; } }
        if(!again.left) again.t.ref = null;
    }
    // One that was in at the start is looked at next to the turned board. The start itself does not wait for it: the next one may be on its way.
    const early = !start && !f && !again && calm && !came && !gone.length && !found.length && stand.tips.find(t => t.once);
    if(early) { const o = await byItself(levels, early.p, stand.tips.filter(t => t !== early).map(t => t.p), 2 - early.once); early.once = o ? 0 : early.once - 1; if(o) Object.assign(early, o); }
    // Something has changed that is not understood: look again before taking it for granted.
    let odd = 0;
    if(d && !came && !gone.length) for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(d[y * N + x] > CLEARLY && Math.hypot(x - N / 2, y - N / 2) < 0.42 * N) odd++;
    if(shaking && !came && !(stand.cands || []).length && shareChanged(d) < 0.006) stand.base = null; else shaking = false; // from here on it is compared with the dart as it is now
    const strange = !kept && !came && !moved && !shaking && (odd > 14 || (!gone.length && !came && found.length && found[0].sure > 0.3) || (stand.seen && stand.seen.length > 1) || (stand.cands && stand.cands.length > 0) || stand.tips.some(t => t.away));
    stand.odd = strange ? stand.odd + 1 : 0;
    // A clear new one that is not counted yet must not become a part of what is compared with.
    const open = !came && found[0] && found[0].t && found[0].t.first >= NEW_MIN && found[0].t.sure > 0.9 && found[0].t.n < 6 && stand.odd < 12;
    if(!strange || (stand.odd > 6 && !open) || (cleared && stand.empty)) { // all pulled out: from here on it is compared with the empty board, whoever is still in the way
        if(start || came || gone.length || strange) { stand.base = null; stand.quiet = stand.idle = 0; }
        if(came) stand.check = 1;
        stand.refs = gone.length || cleared || !stand.ref ? [] : [{ blocks: stand.ref.blocks, at: stand.ref.at }, ...(stand.refs || [])].slice(0, 3);
        // Nothing came of what has changed for so long. But what has come only just now is not a part of that: it is compared with the look before.
        stand.ref = cleared && stand.empty && !renew ? stand.empty : strange && jump && stand.prior ? stand.prior : { blocks: now, p, levels, m: stand.m.slice(), at: stand.now }; stand.odd = 0; stand.seen = null;
        if(cleared) stand.cands = null;
        stand.base = stand.base || stand.ref;
        if(!stand.tips.length && !(kept && found.length)) {
            if(strange && stand.empty && stand.empty !== stand.ref) stand.olds = [stand.empty, ...(stand.olds || [])].slice(0, 2);
            stand.empty = stand.ref;
        }
    }
    stand.prior = { blocks: now, p, levels, m: stand.m.slice(), at: stand.now };
    return { state: strange || (!start && ((stand.faint || []).length || stand.tips.some(t => t.left || t.once))) ? 'unsure' : 'ok', open: !came && !!found[0] && !!found[0].t && found[0].t.sure > 0.6 && found[0].t.n < 6, cleared: cleared && !renew, weak: start ? found.filter(f => f.sure > 0.25).map(f => onBoard(f.p)) : undefined, cal: stand.fix.map((f, i) => at(stand.m, [CANON[i][0] + f[0], CANON[i][1] + f[1]])), gone: gone.map(t => t.id), sure: b.sure,
        added: added.map(tell), tips: stand.tips.map(tell) };
}

let queue = Promise.resolve();
onmessage = ({ data: msg }) => {
    queue = queue.then(async () => {
        try {
            const res = msg.look ? await look(msg.look) : msg.stand ? await standStep(msg.stand) : (await load(), loadClose().then(loadSecond, () => {}), true);
            postMessage({ id: msg.id, res }, res && res.heat ? [res.heat.buffer] : []);
        } catch(e) { postMessage({ id: msg.id, error: String(e && e.message || e) }); }
    });
};
