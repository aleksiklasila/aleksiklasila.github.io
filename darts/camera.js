// Score from a photo: the board is found by four points on the outer edge of the double ring,
// the darts by where their tips are. Everything can be dragged right by hand before it counts.
const Camera = (() => {
    // Clockwise degrees from the 20 to the wires 5|20, 13|6, 17|3 and 8|11, on the double's outer edge.
    const CAL = [-9, 81, 171, 261].map(a => a * Math.PI / 180).map(a => [Math.sin(a) * 172, -Math.cos(a) * 172]);
    const CAL_NAMES = ['5 | 20', '13 | 6', '17 | 3', '8 | 11'];
    const MAX_SIDE = 2400;
    // The app's board has its bull drawn twice as large as a real one. Radii of a real board,
    // and what they are in the app; between them the distance is stretched evenly.
    const BULL_IN = 6.4, BULL_OUT = 16, TREBLE = 99, APP_BULL_IN = 12.7, APP_BULL_OUT = 31.8;

    let photo = null; // canvas with the picture, all points below are in its pixels
    let view = null; // the part of the photo that is shown
    let cal = [], tips = [], step = '', note = '', run = 0, drag = null;

    // Homography taking four points to four others.
    function homography(from, to) {
        const A = [];
        from.forEach(([x, y], i) => {
            const [u, v] = to[i];
            A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
        });
        for(let c = 0; c < 8; c++) {
            let p = c;
            for(let r = c + 1; r < 8; r++) if(Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
            if(Math.abs(A[p][c]) < 1e-9) return null;
            [A[c], A[p]] = [A[p], A[c]];
            for(let r = 0; r < 8; r++) if(r !== c) {
                const f = A[r][c] / A[c][c];
                for(let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
            }
        }
        const h = A.map((row, i) => row[8] / row[i]);
        return ([x, y]) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
    }

    const toBoard = () => homography(cal, CAL);

    function toAppBoard([x, y]) {
        const r = Math.hypot(x, y), part = (a, b, c, d) => c + (r - a) / (b - a) * (d - c);
        if(r >= TREBLE || !r) return [x, y];
        const to = r <= BULL_IN ? part(0, BULL_IN, 0, APP_BULL_IN) : r <= BULL_OUT ? part(BULL_IN, BULL_OUT, APP_BULL_IN, APP_BULL_OUT)
            : part(BULL_OUT, TREBLE, APP_BULL_OUT, TREBLE);
        return [x * to / r, y * to / r];
    }

    // Shows the board with its numbers and a little around it, not the whole room.
    function zoomToBoard() {
        const map = homography(CAL, cal);
        if(!map) return;
        const p = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).map(a => map([245 * Math.sin(a), -245 * Math.cos(a)]));
        const xs = p.map(q => q[0]).concat(tips.map(q => q[0])), ys = p.map(q => q[1]).concat(tips.map(q => q[1]));
        const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys));
        const w = Math.min(photo.width, Math.max(...xs)) - x, h = Math.min(photo.height, Math.max(...ys)) - y;
        if(w > 20 && h > 20) view = { x, y, w, h };
    }

    function readDarts() {
        const map = toBoard();
        if(!map) return [];
        return tips.map(t => { const [x, y] = toAppBoard(map(t)); return { ...fieldAt(x, y), x, y }; });
    }

    function open() {
        if(!canThrow()) return;
        byId('camera-file').value = '';
        byId('camera-file').click();
    }

    async function load(file) {
        if(!file || !canThrow()) return;
        let img;
        try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
        catch(e) { toast('This picture could not be opened.'); return; }
        const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        photo = document.createElement('canvas');
        photo.width = Math.round(img.width * k);
        photo.height = Math.round(img.height * k);
        photo.getContext('2d').drawImage(img, 0, 0, photo.width, photo.height);
        img.close();
        const cx = photo.width / 2, cy = photo.height / 2, r = Math.min(cx, cy) * 0.75;
        cal = CAL.map(([x, y]) => [cx + x / 172 * r, cy + y / 172 * r]);
        tips = [];
        view = { x: 0, y: 0, w: photo.width, h: photo.height };
        step = `${currentGameId}:${gameRev}`;
        byId('camera-modal').style.display = 'flex';
        refreshModalState();
        requestAnimationFrame(draw);
        detect();
    }

    async function detect() {
        const my = ++run;
        const byHand = 'Drag the four yellow points to the outer edge of the double ring, then tap each dart’s tip.';
        note = byHand;
        if(typeof DartVision !== 'undefined') {
            note = 'Looking for the darts…';
            draw();
            let res = null;
            try { res = await DartVision.detect(photo); } catch(e) { console.error(e); }
            if(my !== run || !photo) return;
            if(res && res.cal) cal = res.cal;
            if(res) tips = res.tips.slice(0, 3);
            if(res && res.cal) zoomToBoard();
            note = !res || !res.cal ? `Board not found. ${byHand}`
                : `Check the result: drag what is off, tap to add a dart.`;
        }
        draw();
    }

    // Where the picture sits in the view.
    function layout() {
        const c = byId('camera-canvas'), w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
        if(c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        const k = Math.min(w / view.w, h / view.h);
        return { c, w, h, dpr, k, ox: w / 2 - (view.x + view.w / 2) * k, oy: h / 2 - (view.y + view.h / 2) * k };
    }

    function drawOverlay(ctx, k, ox, oy) {
        const at = ([x, y]) => [x * k + ox, y * k + oy];
        const map = homography(CAL, cal);
        if(map) {
            ctx.strokeStyle = 'rgba(0, 230, 118, 0.85)';
            ctx.lineWidth = 1.2;
            [172, 162, 109, 99, BULL_OUT, BULL_IN].forEach(r => {
                ctx.beginPath();
                for(let a = 0; a <= 360; a += 5) ctx.lineTo(...at(map([r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)])));
                ctx.stroke();
            });
            ctx.beginPath();
            for(let a = 9; a < 360; a += 18) {
                const s = Math.sin(a * Math.PI / 180), c = -Math.cos(a * Math.PI / 180);
                ctx.moveTo(...at(map([BULL_OUT * s, BULL_OUT * c])));
                ctx.lineTo(...at(map([172 * s, 172 * c])));
            }
            ctx.stroke();
        }
        const dot = (p, colour, label, below) => {
            const [x, y] = at(p);
            ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
            ctx.lineWidth = 2; ctx.strokeStyle = colour; ctx.stroke();
            ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fillStyle = colour; ctx.fill();
            ctx.font = '800 13px sans-serif'; ctx.textAlign = 'center';
            ctx.lineWidth = 3; ctx.strokeStyle = '#000';
            ctx.strokeText(label, x, y + (below ? 25 : -14)); ctx.fillText(label, x, y + (below ? 25 : -14));
        };
        cal.forEach((p, i) => dot(p, '#ffd740', CAL_NAMES[i], i === 2));
        const read = readDarts();
        tips.forEach((p, i) => dot(p, '#ff4081', read[i] ? (read[i].val ? dartLabel({ v: read[i].val, m: read[i].mult }) : 'Miss') : '?', false));
    }

    function draw() {
        if(!photo || !isOpen('camera-modal')) return;
        const { c, w, h, dpr, k, ox, oy } = layout();
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(photo, ox, oy, photo.width * k, photo.height * k);
        drawOverlay(ctx, k, ox, oy);
        if(drag) {
            // Close-up of the point being moved; on the left, like on the board.
            const p = drag.list[drag.i], R = 65, z = k * 3, x = R + 10, y = p[1] * k + oy < 170 && p[0] * k + ox < 170 ? h - R - 10 : R + 10;
            ctx.save();
            ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = '#000'; ctx.fill(); ctx.clip();
            ctx.drawImage(photo, x - p[0] * z, y - p[1] * z, photo.width * z, photo.height * z);
            drawOverlay(ctx, z, x - p[0] * z, y - p[1] * z);
            ctx.restore();
            ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.strokeStyle = '#00e676'; ctx.lineWidth = 3; ctx.stroke();
        }
        byId('camera-note').textContent = note;
        const read = readDarts();
        byId('camera-darts').innerHTML = [0, 1, 2].map(i => read[i]
            ? `<button type="button" class="turn-slot filled" onclick="Camera.remove(${i})" title="Remove">${read[i].val ? dartLabel({ v: read[i].val, m: read[i].mult }) : 'Miss'} ✕</button>`
            : `<button type="button" class="turn-slot" disabled>${i + 1}</button>`).join('')
            + `<div class="turn-total"><strong>${read.reduce((a, d) => a + d.val * d.mult, 0)}</strong></div>`;
    }

    function setupPointers() {
        const c = byId('camera-canvas');
        const at = (e) => {
            const { k, ox, oy } = layout(), r = c.getBoundingClientRect();
            return [(e.clientX - r.left - ox) / k, (e.clientY - r.top - oy) / k];
        };
        c.addEventListener('pointerdown', (e) => {
            if(!photo || drag || e.button > 0) return;
            const p = at(e), reach = 26 / layout().k;
            let best = null;
            [tips, cal].forEach(list => list.forEach((q, i) => {
                const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
                if(d < reach && (!best || d < best.d)) best = { list, i, d, off: [q[0] - p[0], q[1] - p[1]] };
            }));
            if(!best) {
                if(tips.length >= 3) { toast('That is three darts already. Drag one, or remove it below.'); return; }
                tips.push(p);
                best = { list: tips, i: tips.length - 1, off: [0, 0] };
            }
            run++; // from here on the hand decides, not a late result
            if(/^Looking/.test(note)) note = 'Drag what is off, tap to add a dart.';
            drag = { ...best, id: e.pointerId };
            try { c.setPointerCapture(e.pointerId); } catch(err) {}
            draw();
        });
        c.addEventListener('pointermove', (e) => {
            if(!drag || e.pointerId !== drag.id) return;
            const p = at(e);
            drag.list[drag.i] = [
                Math.max(0, Math.min(photo.width, p[0] + drag.off[0])), Math.max(0, Math.min(photo.height, p[1] + drag.off[1]))];
            draw();
        });
        const end = (e) => { if(drag && e.pointerId === drag.id) { drag = null; draw(); } };
        c.addEventListener('pointerup', end);
        c.addEventListener('pointercancel', end);
        byId('camera-file').addEventListener('change', (e) => load(e.target.files[0]));
        window.addEventListener('resize', draw);
    }

    function remove(i) { run++; tips.splice(i, 1); draw(); }

    function use() {
        const darts = readDarts(), ok = canThrow() && step === `${currentGameId}:${gameRev}`;
        close();
        if(!ok) { toast('The turn has already changed.'); return; }
        if(darts.length) setDarts(darts);
    }

    function close() {
        run++;
        photo = null; drag = null; tips = [];
        byId('camera-modal').style.display = 'none';
        refreshModalState();
    }

    return { open, load, remove, use, close, setup: setupPointers, homography, CAL,
        get state() { return { cal, tips, note }; } };
})();
