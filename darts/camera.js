// The camera and the board: turns points of the picture into fields, opens the camera, and shows what
// the camera sees. Reading the darts is in stand.js.
// The camera never takes the screen or keeps anyone waiting: tapping and saying the darts work all the time.
const Camera = (() => {
    const { CAL, fit, at: mapPoint } = BoardMath;
    // The app's board has its bull drawn twice as large as a real one. Radii of a real board,
    // and what they are in the app; between them the distance is stretched evenly.
    const BULL_IN = 6.4, BULL_OUT = 16, TREBLE = 99, APP_BULL_IN = 12.7, APP_BULL_OUT = 31.8;
    const USED = 'darts_pro_cam_used';
    let opening = 0, tries = 0; // which try is starting the camera now
    let view = null; // the part of the picture that is shown

    // A function taking four points to four others and everything else along.
    function homography(from, to) {
        const m = fit(from, to);
        return m && (p => mapPoint(m, p));
    }

    function toAppBoard([x, y]) {
        const r = Math.hypot(x, y), part = (a, b, c, d) => c + (r - a) / (b - a) * (d - c);
        if(r >= TREBLE || !r) return [x, y];
        const to = r <= BULL_IN ? part(0, BULL_IN, 0, APP_BULL_IN) : r <= BULL_OUT ? part(BULL_IN, BULL_OUT, APP_BULL_IN, APP_BULL_OUT)
            : part(BULL_OUT, TREBLE, APP_BULL_OUT, TREBLE);
        return [x * to / r, y * to / r];
    }

    const fieldOf = (p) => { const [x, y] = toAppBoard(p); return { ...fieldAt(x, y), x, y }; };
    const sameField = (a, b) => a.val === b.val && a.mult === b.mult;
    const label = (d) => d.val ? dartLabel({ v: d.val, m: d.mult }) : '0';

    // Where a dart of the round is on a real board, in millimetres; null if nobody knows.
    function placeOf(d) {
        if(!d || !d.val || d.x === undefined) return null;
        const r = Math.hypot(d.x, d.y), part = (a, b, c, e) => c + (r - a) / (b - a) * (e - c);
        if(r >= TREBLE || !r) return [d.x, d.y];
        const to = r <= APP_BULL_IN ? part(0, APP_BULL_IN, 0, BULL_IN) : r <= APP_BULL_OUT ? part(APP_BULL_IN, APP_BULL_OUT, BULL_IN, BULL_OUT) : part(APP_BULL_OUT, TREBLE, BULL_OUT, TREBLE);
        return [d.x * to / r, d.y * to / r];
    }

    // --- THE CAMERA ---
    const working = (yes) => { byId('btn-cam').classList.toggle('live', yes || Stand.state.on); };

    function toggle() {
        if(opening) { opening = 0; working(false); }
        else if(Stand.state.on) Stand.stop();
        else open();
    }

    // resizeMode: a picture cut to size would leave a part of the board out.
    async function grab(started = () => {}) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: Tools.eco ? 1280 : 1920 }, height: { ideal: Tools.eco ? 960 : 1440 }, frameRate: { ideal: Tools.eco ? 12 : 30 }, resizeMode: { ideal: 'none' }, zoom: true } });
        started(stream);
        const video = document.createElement('video');
        video.muted = true; video.playsInline = true; video.srcObject = stream;
        await video.play();
        return { stream, video };
    }

    async function open() {
        const my = opening = ++tries;
        working(true);
        load(my);
        let stream = null;
        try {
            const got = await grab((s) => { stream = s; });
            if(my !== opening) throw new Error('closed');
            opening = 0;
            store(USED, '1');
            view = null;
            hideHint(); // the picture is in its place
            lens = null;
            if(!begun()) held = 0;
            Stand.start(stream, got.video);
            paint();
        } catch(e) {
            if(stream) stream.getTracks().forEach(t => t.stop());
            if(my !== opening) return;
            opening = 0;
            working(false);
            toast({ NotAllowedError: 'Salli kamera selaimen asetuksissa', NotFoundError: 'Kameraa ei löydy', NotReadableError: 'Toinen sovellus käyttää kameraa' }[e.name] || 'Kamera ei toimi', 5000);
        }
    }

    // The phone has taken the camera or stopped the picture, as it does when another app is opened:
    // it is opened again by itself, and the round goes on where it was.
    let again = 0;
    async function reopen() {
        if(again || opening || !Stand.state.on) return;
        const my = again = ++tries;
        for(let i = 0; my === again && Stand.state.on; i++) {
            if(document.hidden) { await new Promise(r => setTimeout(r, 300)); i--; continue; }
            let stream = null;
            try {
                Stand.release(); // two at a time are too many for some phones
                const got = await grab((s) => { stream = s; });
                if(my !== again || !Stand.state.on) { stream.getTracks().forEach(t => t.stop()); break; }
                lens = null;
                Stand.swap(stream, got.video);
                break;
            } catch(e) {
                console.warn('Camera:', e);
                if(stream) stream.getTracks().forEach(t => t.stop());
                if(i >= 7 || e.name === 'NotAllowedError') { Stand.stop(); toast('Kamera ei toimi', 5000); break; }
                await new Promise(r => setTimeout(r, Math.min(3000, 400 * 2 ** i)));
            }
        }
        if(my === again) again = 0;
    }

    // The first time there is something to download. The game goes on meanwhile.
    function load(my) {
        const slow = setTimeout(() => { if(my === tries && (opening || Stand.state.on)) toast('Ladataan kameraa…', 4000); }, 4000);
        DartVision.load().then(() => { ready = true; }, () => {}).finally(() => clearTimeout(slow));
    }

    // The board and a little around it, inside the picture.
    function boardBox(points, w, h, room = 0.9) {
        const xs = points.map(p => p[0]), ys = points.map(p => p[1]), pad = room * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        const x = Math.max(0, Math.min(...xs) - pad), y = Math.max(0, Math.min(...ys) - pad);
        return { x, y, w: Math.min(w, Math.max(...xs) + pad) - x, h: Math.min(h, Math.max(...ys) + pad) - y };
    }

    // What the camera sees is in the camera view.
    let painting = false, ready = false, shown = '', lostAt = 0;

    // --- ZOOM ---
    // Real zoom of the camera, which on many phones changes to another lens. Where there is none, there are no buttons.
    const ZOOM = 'darts_pro_cam_zoom', zoomBar = () => byId('camera-zoom');
    let lens = null; // { track, unit: what 1x is to the camera, now }
    let held = 0; // the zoom that this game is played with: it does not change under the players, also when the camera has to be opened again
    const begun = () => players.some(p => (p.turnLogs || []).length > 0);
    function findLens(stream) { // some browsers know the range only a moment after the camera has started
        const track = stream && stream.getVideoTracks()[0], range = track && track.getCapabilities && track.getCapabilities().zoom;
        if(!range || !(range.max > range.min)) return;
        const unit = range.min >= 50 ? range.min : 1; // webcams count from 100
        // Not further than 3: beyond the lens it has, a phone only enlarges the picture, and the darts are lost in the blur.
        const levels = [...(range.min < 0.95 ? [range.min] : []), 1, 2, 3].filter(z => z * unit >= range.min && z * unit <= range.max);
        if(levels.length < 2) return;
        lens = { track, unit, levels, now: (track.getSettings().zoom || unit) / unit };
        zoomBar().innerHTML = levels.map(z => `<button type="button" data-zoom="${z}" onclick="Camera.zoom(${z})">${Number(z.toFixed(1))}×</button>`).join('');
        let kept = 0;
        try { kept = Number(localStorage.getItem(ZOOM)); } catch(e) {}
        showZoom();
        if(levels.includes(held)) { lens.settled = true; if(Math.abs(held - lens.now) > 0.05) zoom(held, false); }
        else if(levels.includes(kept)) { lens.settled = true; zoom(kept); }
    }
    const showZoom = () => zoomBar().querySelectorAll('button').forEach(b => b.classList.toggle('active', Math.abs(b.dataset.zoom - lens.now) < 0.05));
    async function zoom(z, own = true) {
        const my = lens;
        if(!my) return;
        if(own) my.settled = true;
        try {
            await my.track.applyConstraints({ advanced: [{ zoom: z * my.unit }] });
            if(my !== lens) return;
            const k = z / lens.now;
            lens.now = z;
            if(my.settled) held = z;
            if(Math.abs(k - 1) > 0.05) Stand.zoomed(k);
            if(own) store(ZOOM, z);
            showZoom();
        } catch(e) { console.warn('Zoom:', e); }
    }

    // Until somebody has chosen, it goes as near as the whole board fits in, once, and comes back if that is no better:
    // the picture must not be blurred, and the board must be found again.
    function getNear(eye) {
        const my = lens, { videoWidth: w, videoHeight: h } = eye.video;
        if(!my || my.settled || !eye.cal || !eye.still) return;
        if(begun()) { my.settled = true; held = my.now; return; } // not in the middle of a game
        if(!(eye.crisp > 0) || eye.tips.length || dartState.some(isThrown)) return;
        my.settled = true;
        held = my.now;
        const m = fit(CAL, eye.cal), edge = m && Array.from({ length: 16 }, (_, i) => mapPoint(m, [230 * Math.cos(i * Math.PI / 8), 230 * Math.sin(i * Math.PI / 8)]));
        if(!edge) return;
        const reach = Math.max(...edge.map(([x, y]) => Math.max(Math.abs(x - w / 2) / (w / 2), Math.abs(y - h / 2) / (h / 2))));
        const best = my.levels.filter(z => z > my.now && z / my.now * reach < 0.9).pop(), was = my.now, crisp = eye.crisp;
        if(!best || eye.size > 700) return; // near enough already
        zoom(best, false);
        // Once the board has been found again; whoever stands in front of it meanwhile does not count.
        let free = 0;
        const check = () => {
            const now = Stand.eye;
            if(my !== lens || my.now !== best || !now || now.tips.length || dartState.some(isThrown)) return;
            if(Stand.state.someone || ++free < 7) { setTimeout(check, 1000); return; }
            // Real detail: a picture that was only enlarged has less of it in the same board.
            if(!now.still || now.crisp < 0.8 * crisp) zoom(was, false);
        };
        setTimeout(check, 1000);
    }

    function paint() {
        const box = byId('camera-view'), caption = byId('camera-text');
        if(!painting) lostAt = performance.now();
        if(painting) return;
        painting = true;
        const step = () => {
            const eye = Stand.eye;
            box.classList.toggle('live', !!eye);
            if(!eye) { caption.textContent = shown = ''; zoomBar().style.display = 'none'; painting = false; return; }
            if(!lens) findLens(eye.video.srcObject);
            zoomBar().style.display = lens ? 'flex' : 'none';
            if(cameraShown() && !document.hidden) draw(byId('camera-eye'), eye);
            if(eye.cal || !ready) lostAt = performance.now();
            // Under about 150 pixels across, or blurred, the darts are not seen for sure.
            getNear(eye);
            const text = !ready ? 'Ladataan…' : !eye.cal ? (performance.now() - lostAt > 4000 ? 'Näytä koko taulu' : 'Etsitään taulua') : eye.tips.length ? '' : eye.size < 280 ? 'Vie lähemmäs' : eye.blurred ? 'Kuva on epätarkka' : 'Taulu näkyy';
            if(text !== shown) caption.textContent = shown = text;
            box.classList.toggle('found', !!eye.cal);
            if(!cameraShown() || document.hidden) setTimeout(step, 400);
            else if(Tools.eco || eye.still) setTimeout(step, Tools.eco ? 250 : 80);
            else requestAnimationFrame(step);
        };
        step();
    }

    // The board and what is around it; the whole picture until the board has been found.
    function draw(c, { video, cal, tips }) {
        const w = video.videoWidth, h = video.videoHeight, cw = c.clientWidth, ch = c.clientHeight;
        if(!w || !h || !(cw > 0 && ch > 0)) return;
        const whole = { x: 0, y: 0, w, h };
        let to = whole;
        if(cal) {
            const xs = cal.map(p => p[0]), ys = cal.map(p => p[1]), pad = 0.22 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
            to = { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + 2 * pad, h: Math.max(...ys) - Math.min(...ys) + 2 * pad };
        }
        if(!view || view.of !== `${w}x${h}`) view = { ...whole, of: `${w}x${h}` };
        for(const i in whole) view[i] += (to[i] - view[i]) * 0.2;
        const part = view;
        const dpr = window.devicePixelRatio || 1;
        if(c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
        const k = Math.min(cw / part.w, ch / part.h), ox = cw / 2 - (part.x + part.w / 2) * k, oy = ch / 2 - (part.y + part.h / 2) * k;
        const ctx = c.getContext('2d'), map = cal && homography(CAL, cal), at = (p) => { const [x, y] = map(p); return [x * k + ox, y * k + oy]; };
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(video, ox, oy, w * k, h * k);
        spot = map && at;
        if(!map) return;
        ctx.strokeStyle = '#00e676';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for(let a = 0; a <= 360; a += 10) ctx.lineTo(...at([172 * Math.sin(a * Math.PI / 180), -172 * Math.cos(a * Math.PI / 180)]));
        ctx.stroke();
        ctx.font = '700 15px sans-serif';
        ctx.textAlign = 'center';
        tips.forEach(t => {
            const [x, y] = at(t.p);
            ctx.fillStyle = '#ff4081';
            ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
            ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
            ctx.strokeText(t.name, x, y - 9); ctx.fillText(t.name, x, y - 9);
        });
    }

    // A tap on a dart in the picture is a tap on that dart of the round.
    let spot = null; // takes a place on the board to the picture as it is on the screen
    function tapped({ offsetX: x, offsetY: y }) {
        if(!spot) return;
        const far = Online.readings().map(list => Math.min(...list.map(t => { const [u, v] = spot(t.p); return Math.hypot(u - x, v - y); }))), near = Math.min(...far);
        if(near < 36) Round.openNow(far.indexOf(near));
    }

    // The picture does not tell which dart came first. Where it matters, the darts are put
    // in the order that makes the round a win, or the numbers in the order they are asked for.
    function inOrder(darts) {
        if(gameMode === 'clock') return darts.slice().sort((a, b) => a.val - b.val);
        const p = players[currentPlayerIndex], before = dartState;
        if(gameMode !== 'x01' || darts.length < 2 || !p) return darts;
        const orders = darts.length === 2 ? [[0, 1], [1, 0]] : [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
        let best = darts;
        for(const o of orders) {
            const list = o.map(i => darts[i]);
            dartState = emptyDarts().map((d, i) => list[i] ? { val: list[i].val, mult: list[i].mult, missed: !list[i].val } : d);
            const res = calculateScore(p.score, p);
            if(res.isWin && res.winningDartIndex === darts.length - 1) { best = list; break; }
        }
        dartState = before;
        return best;
    }

    // Whoever has used the camera will use it again: its network is ready before the button is pressed.
    try { if(localStorage.getItem(USED)) window.addEventListener('load', () => setTimeout(() => DartVision.load().then(() => { ready = true; }, () => {}), 800)); } catch(e) {}

    return { open, reopen, toggle, paint, zoom, tapped, label, fieldOf, sameField, placeOf, boardBox, inOrder };
})();
