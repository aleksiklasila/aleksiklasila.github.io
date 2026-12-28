// Finds the board and the dart tips in pictures, on the device itself (see vision-worker.js).
// A dart's tip is on the board, so it stays on the same spot from every angle, while its flight
// moves about. Looks at several moments and from several angles are therefore added up on the board: a tip hidden behind
// its flight in one is seen in another, and what was mistaken for a tip fades away.
const DartVision = (() => {
    const { CAL, CELL, GRID, HALF, fit, at } = BoardMath;
    const TIP_MIN = 0.3, TIP_MAYBE = 0.18, TIP_APART = 8, VIEW_APART = 9;
    let worker = null, calls = new Map(), next = 0;

    let answered = false; // before that it may still be downloading
    function drop(why) { // the next call starts a new one
        const waiting = calls;
        worker.terminate(); worker = null; calls = new Map(); answered = false;
        waiting.forEach(c => c.fail(new Error(why)));
    }
    // One that never answers is started again. Time in the background does not count.
    let tick = performance.now();
    setInterval(() => {
        const now = performance.now(), slept = document.hidden || now - tick > 3000;
        tick = now;
        if(slept) calls.forEach(c => { c.at = now; });
        else if(worker && answered && [...calls.values()].some(c => now - c.at > 12000)) drop('vision worker does not answer');
    }, 1000);

    function ask(msg, transfer = []) {
        if(!worker) {
            worker = new Worker('vision-worker.js?v=23');
            worker.onmessage = ({ data }) => {
                const c = calls.get(data.id);
                calls.delete(data.id);
                answered = true;
                if(c) data.error ? c.fail(new Error(data.error)) : c.ok(data.res);
            };
            worker.onerror = (e) => drop(e.message || 'vision worker failed');
        }
        const id = ++next;
        return new Promise((ok, fail) => { calls.set(id, { ok, fail, at: performance.now() }); worker.postMessage({ ...msg, id }, transfer); });
    }

    const load = () => ask({});

    let shelf = null; // reused for reading pixels
    // Looks at the part { x, y, w, h } of a picture, at most `side` pixels long. Points are in the whole picture's pixels.
    async function look(source, box, side, near, quick = false) {
        const { data, w, h, kx, ky } = pixels(source, box, side);
        const res = await ask({ look: { data, w, h, quick, near: near && near.map(([x, y]) => [(x - box.x) * kx, (y - box.y) * ky]) } }, [data.buffer]);
        if(res) res.cal = res.cal.map(([x, y]) => [x / kx + box.x, y / ky + box.y]);
        return res;
    }

    // One step of the phone on a stand; cal starts it over. The box must stay the same in between.
    // idle: tips that are no darts of this round, so that they do not use up its three.
    async function stand(source, box, side, cal, idle = []) {
        const { data, w, h, kx, ky } = pixels(source, box, side);
        const res = await ask({ stand: { data, w, h, idle, cal: cal && cal.map(([x, y]) => [(x - box.x) * kx, (y - box.y) * ky]) } }, [data.buffer]);
        if(res.cal) res.cal = res.cal.map(([x, y]) => [x / kx + box.x, y / ky + box.y]); // the board now: a phone in a hand slides
        return res;
    }

    function pixels(source, box, side) {
        const k = Math.min(1, side / Math.max(box.w, box.h)), w = Math.max(2, Math.round(box.w * k)), h = Math.max(2, Math.round(box.h * k));
        shelf = shelf || document.createElement('canvas');
        if(shelf.width !== w || shelf.height !== h) { shelf.width = w; shelf.height = h; }
        const ctx = shelf.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(source, box.x, box.y, box.w, box.h, 0, 0, w, h);
        return { data: ctx.getImageData(0, 0, w, h).data, w, h, kx: w / box.w, ky: h / box.h };
    }

    // The direction the board is seen from, as a unit vector. The lens is guessed, which is close enough here.
    function direction(cal, w, h) {
        const m = fit(CAL, cal), f = 0.8 * Math.max(w, h);
        const col = i => [(m[i] - w / 2 * m[i + 6]) / f, (m[i + 3] - h / 2 * m[i + 6]) / f, m[i + 6]];
        const a = col(0), b = col(1), t = col(2), n = (Math.hypot(...a) + Math.hypot(...b)) / 2;
        const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map(v => v / n);
        const d = [a, b, c].map(r => -(r[0] * t[0] + r[1] * t[1] + r[2] * t[2])), len = Math.hypot(...d);
        return d.map(v => v / len);
    }
    const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;

    // Adds looks up. Each direction counts once, however many looks came from there.
    // moving: the looks follow each other, so the direction can be evened out over them.
    function collector(moving = false) {
        const views = [];
        let looks = 0, spread = 0, last = null;

        function add(res, w, h) {
            let dir = direction(res.cal, w, h);
            if(moving && last) {
                dir = dir.map((v, i) => last[i] * 0.75 + v * 0.25);
                const len = Math.hypot(...dir);
                dir = dir.map(v => v / len);
            }
            last = dir;
            let v = null;
            views.forEach(o => { const d = angle(o.dir, dir); spread = Math.max(spread, d); if(d < VIEW_APART && (!v || d < v.d)) v = Object.assign(o, { d }); });
            if(!v) views.push(v = { dir, n: 0, heat: new Float32Array(GRID * GRID) });
            v.n++; looks++;
            for(let i = 0; i < v.heat.length; i++) v.heat[i] += (res.heat[i] - v.heat[i]) / v.n;
        }

        // The tips in millimetres on the board, surest first; maybe: there could be one more.
        function read() {
            const m = new Float32Array(GRID * GRID);
            let all = 0;
            views.forEach(v => { const part = Math.min(v.n, 3); all += part; for(let i = 0; i < m.length; i++) m[i] += v.heat[i] * part; });
            const found = [];
            for(let y = 1; y < GRID - 1; y++) for(let x = 1; x < GRID - 1; x++) {
                const i = y * GRID + x, v = m[i];
                if(v < TIP_MAYBE * all || v < m[i - 1] || v < m[i + 1] || v < m[i - GRID] || v < m[i + GRID]
                    || v < m[i - GRID - 1] || v < m[i - GRID + 1] || v < m[i + GRID - 1] || v < m[i + GRID + 1]) continue;
                // The middle of the peak, between the cells.
                let s = 0, sx = 0, sy = 0;
                for(let b = -1; b <= 1; b++) for(let a = -1; a <= 1; a++) { const q = m[i + b * GRID + a]; s += q; sx += q * a; sy += q * b; }
                found.push({ sure: v / all, p: [(x + sx / s) * CELL - HALF, (y + sy / s) * CELL - HALF] });
            }
            const kept = [];
            for(const f of found.sort((a, b) => b.sure - a.sure)) {
                if(kept.every(t => Math.hypot(t.p[0] - f.p[0], t.p[1] - f.p[1]) > TIP_APART)) kept.push(f);
            }
            const tips = kept.filter(t => t.sure >= TIP_MIN).slice(0, 3);
            return { tips, maybe: tips.length < 3 && kept.length > tips.length, looks, views: views.length, spread };
        }

        return { add, read };
    }

    return { load, look, stand, collector };
})();
