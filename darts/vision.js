// Finds the board and the dart tips in a photo with a small neural network, on the device itself.
// The network draws six 96x96 maps for a 384x384 picture: one for each calibration point
// (see camera.js), one for dart tips and one for flights (only a training aid). It looks for the
// board in the whole photo, then in closer parts of it if needed, and then twice more at the board
// seen straight from the front.
// Trained on open photo sets and drawn boards; sources and licences are in vision/README.md.
const DartVision = (() => {
    const S = 384, N = S / 4, DIR = 'vision/';
    const CANON = Camera.CAL.map(([x, y]) => [x / 172 * 0.4 * S + S / 2, y / 172 * 0.4 * S + S / 2]);
    const TIP_MIN = 0.5, BOARD_MIN = 0.25, BOARD_GOOD = 0.6;
    let loading = null;

    function load() {
        loading = loading || (async () => {
            await new Promise((ok, fail) => {
                const s = document.createElement('script');
                s.src = `${DIR}ort.wasm.min.js`;
                s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('runtime not loaded')); };
                document.head.appendChild(s);
            });
            ort.env.wasm.wasmPaths = new URL(DIR, location.href).href;
            ort.env.wasm.numThreads = 1;
            return ort.InferenceSession.create(`${DIR}darts.onnx?v=2`, { executionProviders: ['wasm'] });
        })();
        loading.catch(() => { loading = null; }); // may work on the next try
        return loading;
    }

    // The photo in halving sizes, so that shrinking does not skip pixels.
    function pyramid(photo) {
        const levels = [];
        for(let c = photo, k = 1; ; k /= 2) {
            levels.push({ k, w: c.width, h: c.height, data: c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data });
            if(Math.max(c.width, c.height) < S * 1.5) return levels;
            const half = document.createElement('canvas');
            half.width = c.width >> 1; half.height = c.height >> 1;
            half.getContext('2d').drawImage(c, 0, 0, half.width, half.height);
            c = half;
        }
    }

    // Samples the photo at map(x, y) for each pixel of the network's picture.
    function picture(levels, map) {
        const out = new Float32Array(3 * S * S);
        const a = map([S / 2 - 50, S / 2]), b = map([S / 2 + 50, S / 2]), step = Math.hypot(a[0] - b[0], a[1] - b[1]) / 100;
        const L = levels[Math.max(0, Math.min(levels.length - 1, Math.floor(Math.log2(Math.max(step, 1)) + 0.3)))];
        const { data, w, h, k } = L;
        for(let y = 0; y < S; y++) for(let x = 0; x < S; x++) {
            const p = map([x, y]), u = (p[0] + 0.5) * k - 0.5, v = (p[1] + 0.5) * k - 0.5;
            if(!(u >= 0 && v >= 0 && u < w - 1 && v < h - 1)) continue;
            const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * w + x0) * 4, j = i + w * 4, o = y * S + x;
            for(let c = 0; c < 3; c++) {
                out[c * S * S + o] = ((data[i + c] * (1 - fx) + data[i + 4 + c] * fx) * (1 - fy)
                    + (data[j + c] * (1 - fx) + data[j + 4 + c] * fx) * fy) / 255;
            }
        }
        return out;
    }

    async function run(session, input) {
        const res = await session.run({ image: new ort.Tensor('float32', input, [1, 3, S, S]) });
        return res.maps.data;
    }

    // A peak between the map's cells, in pixels of the network's picture.
    function peak(m, at, x, y) {
        const v = (a, b) => Math.log(Math.max(1e-6, m[at + b * N + a]));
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

    function readTips(m) {
        const at = 4 * N * N, found = [];
        for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) {
            const v = m[at + y * N + x];
            if(v < TIP_MIN) continue;
            let top = true;
            for(let b = Math.max(0, y - 1); b <= Math.min(N - 1, y + 1); b++) for(let a = Math.max(0, x - 1); a <= Math.min(N - 1, x + 1); a++) {
                if(m[at + b * N + a] > v) top = false;
            }
            if(top) found.push({ v, x, y, p: peak(m, at, x, y) });
        }
        const tips = [];
        for(const f of found.sort((a, b) => b.v - a.v)) { // one tip per spot
            if(tips.length < 3 && tips.every(t => Math.hypot(t.x - f.x, t.y - f.y) > 1.6)) tips.push(f);
        }
        return tips.map(t => t.p);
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

    async function detect(photo) {
        const session = await load(), levels = pyramid(photo);
        let board = { sure: -1 }, cal = null, tips = [];
        for(const c of windows(photo.width, photo.height)) {
            const map = ([x, y]) => [c.x + x * c.size / S, c.y + y * c.size / S];
            const b = readBoard(await run(session, picture(levels, map)));
            if(b.sure > board.sure) { board = b; cal = b.cal.map(map); }
            if(b.sure >= BOARD_GOOD) break;
        }
        for(let i = 0; i < 2; i++) {
            const map = Camera.homography(CANON, cal);
            if(!map) return { cal: null, tips: [] };
            const m = await run(session, picture(levels, map));
            board = readBoard(m);
            cal = board.cal.map(map);
            tips = readTips(m).map(map);
        }
        return board.sure < BOARD_MIN || cal.flat().some(v => !Number.isFinite(v)) ? { cal: null, tips: [] } : { cal, tips };
    }

    return { detect, load };
})();
