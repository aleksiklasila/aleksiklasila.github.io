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

    // A dart within a hair of a wire, or one that the network is not sure of: what else could it be?
    function otherField(f, sure) {
        const reach = sure !== undefined && sure < 0.4 ? 4 : 1.2;
        for(let r = 0.4; r < reach + 0.1; r += 0.4) for(let k = 0; k < 16; k++) {
            const g = fieldAt(f.x + r * Math.sin(k * Math.PI / 8), f.y + r * Math.cos(k * Math.PI / 8));
            if(!sameField(f, g)) return g;
        }
        return null;
    }

    // It goes to the corner of the slot, where a tap swaps the two.
    function offerOther(idx, f, sure) {
        const other = otherField(f, sure);
        if(other) offerInstead([dartState, dartState.map((d, i) => i === idx ? { val: other.val, mult: other.mult, missed: !other.val, x: d.x, y: d.y } : d)]);
        return other;
    }

    // --- THE CAMERA ---
    const working = (yes) => { byId('btn-cam').classList.toggle('live', yes || Stand.state.on); };

    function toggle() {
        if(opening) { opening = 0; working(false); }
        else if(Stand.state.on) Stand.stop();
        else open();
    }

    async function open() {
        const my = opening = ++tries;
        working(true);
        load(my);
        let stream = null;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 }, zoom: true } });
            const video = document.createElement('video');
            video.muted = true; video.playsInline = true; video.srcObject = stream;
            await video.play();
            if(my !== opening) throw new Error('closed');
            opening = 0;
            store(USED, '1');
            view = null;
            hideHint(); // the picture is in its place
            lens = null;
            Stand.start(stream, video);
            paint();
        } catch(e) {
            if(stream) stream.getTracks().forEach(t => t.stop());
            if(my !== opening) return;
            opening = 0;
            working(false);
            toast({ NotAllowedError: 'Salli kamera selaimen asetuksissa', NotFoundError: 'Kameraa ei löydy', NotReadableError: 'Toinen sovellus käyttää kameraa' }[e.name] || 'Kamera ei toimi', 5000);
        }
    }

    // The first time there is something to download. The game goes on meanwhile.
    function load(my) {
        let told = false;
        const slow = setTimeout(() => { if(my === tries && (opening || Stand.state.on)) { told = true; toast('Ladataan kameraa…', 4000); } }, 4000);
        DartVision.load().then(() => { ready = true; if(told && Stand.state.on) toast('Kamera valmis'); }, () => {}).finally(() => clearTimeout(slow));
    }

    // The board and a little around it, inside the picture.
    function boardBox(points, w, h) {
        const xs = points.map(p => p[0]), ys = points.map(p => p[1]), pad = 0.9 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        const x = Math.max(0, Math.min(...xs) - pad), y = Math.max(0, Math.min(...ys) - pad);
        return { x, y, w: Math.min(w, Math.max(...xs) + pad) - x, h: Math.min(h, Math.max(...ys) + pad) - y };
    }

    // What the camera sees is a tile beside the players for as long as it is on, out of the way of the board.
    // A tap makes it large or small again.
    let painting = false, large = false, ready = false, shown = '', lostAt = 0;
    let box, canvas, caption, zoomBar; // found when first needed: the page's own script comes after this one
    function place() {
        const home = large ? document.body : byId('score-row');
        if(box.parentNode !== home) home.prepend(box);
        box.classList.toggle('large', large);
        zoomBar.style.display = large && lens ? 'flex' : 'none';
        if(!large) box.style.cssText = 'display:block';
        byId('score-row').classList.toggle('cam', !large);
    }

    // --- ZOOM ---
    // Real zoom of the camera, which on many phones changes to another lens. Where there is none, there are no buttons.
    const ZOOM = 'darts_pro_cam_zoom';
    let lens = null; // { track, unit: what 1x is to the camera, now }
    function findLens(stream) { // some browsers know the range only a moment after the camera has started
        const track = stream && stream.getVideoTracks()[0], range = track && track.getCapabilities && track.getCapabilities().zoom;
        if(!range || !(range.max > range.min)) return;
        const unit = range.min >= 50 ? range.min : 1; // webcams count from 100
        const levels = [...(range.min < 0.95 ? [range.min] : []), 1, 2, 3, 5].filter(z => z * unit >= range.min && z * unit <= range.max);
        if(levels.length < 2) return;
        lens = { track, unit, now: (track.getSettings().zoom || unit) / unit };
        zoomBar.innerHTML = levels.map(z => `<button type="button" data-zoom="${z}" onclick="Camera.zoom(${z})">${Number(z.toFixed(1))}×</button>`).join('');
        let kept = 0;
        try { kept = Number(localStorage.getItem(ZOOM)); } catch(e) {}
        showZoom();
        if(levels.includes(kept)) zoom(kept);
    }
    const showZoom = () => zoomBar.querySelectorAll('button').forEach(b => b.classList.toggle('active', Math.abs(b.dataset.zoom - lens.now) < 0.05));
    async function zoom(z) {
        const my = lens;
        if(!my) return;
        try {
            await my.track.applyConstraints({ advanced: [{ zoom: z * my.unit }] });
            if(my !== lens) return;
            lens.now = z;
            store(ZOOM, z);
            showZoom();
        } catch(e) { console.warn('Zoom:', e); }
    }

    function paint() {
        [box, canvas, caption, zoomBar] = ['camera-view', 'camera-eye', 'camera-text', 'camera-zoom'].map(byId);
        large = false; lostAt = performance.now();
        if(painting) return;
        painting = true;
        const step = () => {
            const eye = Stand.eye;
            if(!eye) { painting = false; zoomBar.style.display = 'none'; box.style.display = 'none'; byId('score-row').classList.remove('cam'); return; }
            place();
            if(!lens) findLens(eye.video.srcObject);
            draw(canvas, eye);
            if(eye.cal || !ready) lostAt = performance.now();
            // Under about 150 pixels across, or blurred, the darts are not seen for sure.
            const text = !ready ? 'Ladataan…' : !eye.cal ? (performance.now() - lostAt > 4000 ? 'Näytä koko taulu' : 'Etsitään taulua') : eye.tips.length ? eye.tips.map(t => t.name).join('  ') : eye.size < 280 ? 'Vie lähemmäs' : eye.blurred ? 'Kuva on epätarkka' : 'Taulu näkyy';
            if(text !== shown) caption.textContent = shown = text;
            box.classList.toggle('found', !!eye.cal);
            eye.still && !large ? setTimeout(step, 80) : requestAnimationFrame(step);
        };
        step();
    }
    function resize() { large = !large; place(); }

    function draw(c, { video, cal, tips }) {
        const w = video.videoWidth, h = video.videoHeight;
        if(!w || !h) return;
        const room = byId('view-slider').getBoundingClientRect(), k0 = large ? Math.min((room.width - 16) / w, (room.height - 16) / h) : 0;
        const cw = large ? Math.round(w * k0) : box.clientWidth, ch = large ? Math.round(h * k0) : box.clientHeight;
        if(!cw || !ch) return;
        if(large) box.style.cssText = `display:block;width:${cw}px;height:${ch}px;left:${room.left + (room.width - cw) / 2}px;top:${room.top + 8}px`;
        if(large) { zoomBar.style.left = `${room.left + room.width / 2}px`; zoomBar.style.top = `${room.top + 16}px`; }
        const whole = { x: 0, y: 0, w, h }, to = cal && !large ? boardBox(cal, w, h) : whole;
        if(!view || view.of !== `${w}x${h}`) view = { ...whole, of: `${w}x${h}` };
        for(const i in whole) view[i] += (to[i] - view[i]) * 0.2;
        const dpr = window.devicePixelRatio || 1;
        if(c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
        const k = large ? Math.min(cw / view.w, ch / view.h) : Math.max(cw / view.w, ch / view.h), ox = cw / 2 - (view.x + view.w / 2) * k, oy = ch / 2 - (view.y + view.h / 2) * k;
        const ctx = c.getContext('2d'), map = cal && homography(CAL, cal), at = (p) => { const [x, y] = map(p); return [x * k + ox, y * k + oy]; };
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(video, ox, oy, w * k, h * k);
        if(!map) return;
        ctx.strokeStyle = '#00e676';
        ctx.lineWidth = large ? 3 : 2;
        ctx.beginPath();
        for(let a = 0; a <= 360; a += 10) ctx.lineTo(...at([172 * Math.sin(a * Math.PI / 180), -172 * Math.cos(a * Math.PI / 180)]));
        ctx.stroke();
        ctx.font = `700 ${large ? 15 : 11}px sans-serif`;
        ctx.textAlign = 'center';
        tips.forEach(t => {
            const [x, y] = at(t.p);
            ctx.fillStyle = '#ff4081';
            ctx.beginPath(); ctx.arc(x, y, large ? 5 : 3.5, 0, 7); ctx.fill();
            if(!large) return; // the names are under the picture
            ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
            ctx.strokeText(t.name, x, y - 9); ctx.fillText(t.name, x, y - 9);
        });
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

    return { open, toggle, resize, zoom, label, fieldOf, sameField, offerOther, boardBox, inOrder };
})();
