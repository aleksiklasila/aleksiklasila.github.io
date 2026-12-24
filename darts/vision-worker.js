// Runs the board and dart network away from the page, so the live picture stays smooth.
// The network draws six 96x96 maps for a 384x384 picture: one for each calibration point
// (BoardMath.CAL), one for dart tips and one for flights (only a training aid).
// Trained on open photo sets and drawn boards; sources and licences are in vision/README.md.
importScripts('board-math.js?v=1', 'vision/ort.wasm.min.js');

const { CAL, CELL, GRID, HALF, fit, mul, inv, at } = BoardMath;
const S = 384, N = S / 4, BOARD_MIN = 0.25, BOARD_GOOD = 0.6;
// The board seen straight from the front, as the network likes it best.
const CANON = CAL.map(([x, y]) => [x / 172 * 0.4 * S + S / 2, y / 172 * 0.4 * S + S / 2]);

// A true tip is found however the picture is turned; a false one mostly is not.
const VARIANTS = [[1, 0, 0, 1], [-1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]].map(([a, b, c, d]) => {
    const m = S / 2;
    return [a, b, m - a * m - b * m, c, d, m - c * m - d * m, 0, 0, 1];
});

ort.env.wasm.wasmPaths = new URL('vision/', location.href).href;
ort.env.wasm.numThreads = 1;
let loading = null;
function load() {
    loading = loading || ort.InferenceSession.create('vision/darts.onnx?v=2', { executionProviders: ['wasm'] });
    loading.catch(() => { loading = null; }); // may work on the next try
    return loading;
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
function picture(levels, m) {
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

async function run(session, input) {
    const res = await session.run({ image: new ort.Tensor('float32', input, [1, 3, S, S]) });
    return res.maps.data;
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

// Adds the tips' map to the heat map; m takes millimetres on the board to the network's picture.
function addHeat(heat, maps, m, part) {
    const from = 4 * N * N;
    for(let j = 0, o = 0; j < GRID; j++) for(let i = 0; i < GRID; i++, o++) {
        const X = i * CELL - HALF, Y = j * CELL - HALF, q = m[6] * X + m[7] * Y + m[8];
        const u = ((m[0] * X + m[1] * Y + m[2]) / q - 1.5) / 4, v = ((m[3] * X + m[4] * Y + m[5]) / q - 1.5) / 4;
        if(!(u >= 0 && v >= 0 && u < N - 1 && v < N - 1)) continue;
        const x = u | 0, y = v | 0, fx = u - x, fy = v - y, k = from + y * N + x;
        heat[o] += part * ((maps[k] * (1 - fx) + maps[k + 1] * fx) * (1 - fy) + (maps[k + N] * (1 - fx) + maps[k + N + 1] * fx) * fy);
    }
}

// Squares to look for the board in: the whole photo, then closer and closer, the middle first.
function windows(w, h) {
    const out = [];
    for(const part of [1, 0.6, 0.4, 0.27]) {
        const size = Math.max(w, h) * part;
        const starts = len => {
            const n = len > size ? Math.ceil((len - size) / (size / 2)) + 1 : 1;
            return Array.from({ length: n }, (_, i) => n > 1 ? (len - size) * i / (n - 1) : (len - size) / 2);
        };
        const level = starts(w).flatMap(x => starts(h).map(y => ({ x, y, size })));
        const far = c => Math.hypot(c.x + size / 2 - w / 2, c.y + size / 2 - h / 2);
        out.push(...level.sort((a, b) => far(a) - far(b)));
    }
    return out;
}

async function findBoard(session, levels, places) {
    let sure = -1, cal = null;
    for(const c of places) {
        const m = [c.size / S, 0, c.x, 0, c.size / S, c.y, 0, 0, 1];
        const b = readBoard(await run(session, picture(levels, m)));
        if(b.sure > sure) { sure = b.sure; cal = b.cal.map(p => at(m, p)); }
        if(sure >= BOARD_GOOD) break;
    }
    return cal;
}

// Around where the board was: a hand moves it, but not far.
function around(cal) {
    const [x, y] = [0, 1].map(i => cal.reduce((a, p) => a + p[i], 0) / 4), r = Math.max(10, ...cal.map(p => Math.hypot(p[0] - x, p[1] - y)));
    return [3.4, 5.6].map(k => ({ x: x - k * r / 2, y: y - k * r / 2, size: k * r }));
}

// near: where the board was a moment ago, if known. looks: numbers of the variants to run.
async function look({ data, w, h, near, looks }) {
    const session = await load(), levels = pyramid(data, w, h);
    let cal = near, sure = 0, sharp = 0, first = null;
    // Straightens the picture by what is known and reads the board again, more exactly.
    const refine = async () => {
        const m = cal && fit(CANON, cal);
        if(!m) return false;
        const p = picture(levels, m), maps = await run(session, p), b = readBoard(maps);
        sure = b.sure;
        cal = b.cal.map(q => at(m, q));
        sharp = sharpness(p);
        first = { maps, m };
        return true;
    };
    if(!near || !await refine() || sure < BOARD_GOOD) {
        cal = await findBoard(session, levels, near ? around(near) : windows(w, h));
        if(!await refine() || (!near && !await refine())) return null;
    }
    const toPhoto = fit(CAL, cal);
    if(sure < BOARD_MIN || !toPhoto || cal.flat().some(v => !Number.isFinite(v))) return null;
    const heat = new Float32Array(GRID * GRID), part = 1 / (looks.length + 1);
    addHeat(heat, first.maps, mul(inv(first.m), toPhoto), part);
    const canon = fit(CANON, cal);
    for(const i of looks) {
        const m = mul(canon, inv(VARIANTS[i]));
        addHeat(heat, await run(session, picture(levels, m)), mul(inv(m), toPhoto), part);
    }
    return { cal, sure, sharp, heat };
}

let queue = Promise.resolve();
onmessage = ({ data: msg }) => {
    queue = queue.then(async () => {
        try {
            const res = msg.look ? await look(msg.look) : (await load(), true);
            postMessage({ id: msg.id, res }, res && res.heat ? [res.heat.buffer] : []);
        } catch(e) { postMessage({ id: msg.id, error: String(e && e.message || e) }); }
    });
};
