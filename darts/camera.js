// Score from the camera: the board is found by four points on the outer edge of the double ring,
// the darts by where their tips are. In hand, the live picture is looked at from several angles while
// the phone is moved (see vision.js), and what was found goes in. On a stand, stand.js takes over.
// Nothing is ever put right in the picture: tapping the board or saying it is faster. So when the
// camera cannot do it, it gets out of the way.
const Camera = (() => {
    const { CAL, fit, at: mapPoint } = BoardMath;
    const LIVE_FIND = 1600, LIVE_TRACK = 1400, KEEP_WARM = 90000, LIMIT = 12000; // tapping the darts takes less
    // The app's board has its bull drawn twice as large as a real one. Radii of a real board,
    // and what they are in the app; between them the distance is stretched evenly.
    const BULL_IN = 6.4, BULL_OUT = 16, TREBLE = 99, APP_BULL_IN = 12.7, APP_BULL_OUT = 31.8;

    const QUICK_SURE = 0.6, FAIR_SURE = 0.5;
    const STAND_KEY = 'darts_pro_cam_stand';
    const T = (en, fi) => Caller.lang === 'en' ? en : fi;
    let onStand = false; // the phone stays put and every dart is scored as it lands (stand.js)
    let mode = ''; // live, or paused (page hidden while live)
    let photo = null; // the live video; all points below are in its pixels
    let view = null; // the part of the photo that is shown
    let cal = [], step = '', note = '', run = 0;
    let warm = null; // { stream, video, timer }: the camera stays on for the next round
    let live = null; // { stream, video, frame, sharp, got, read }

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
    const label = (d) => d.val ? dartLabel({ v: d.val, m: d.mult }) : 'Miss';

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

    // --- LIVE PICTURE ---
    async function open() {
        if(!canThrow()) return;
        stopLive();
        Stand.stop();
        if(warm && warm.stream.getVideoTracks()[0].readyState !== 'live') coolDown();
        const my = ++run, kept = warm;
        if(kept) { clearTimeout(kept.timer); warm = null; byId('btn-cam').classList.remove('live'); }
        mode = 'live'; photo = null; view = null; cal = [];
        step = `${currentGameId}:${gameRev}`;
        note = T('Starting the camera…', 'Käynnistetään kameraa…');
        show();
        let loaded = false;
        const loading = DartVision.load().then(() => { loaded = true; }, () => {}); // meanwhile; a failure shows when it is needed
        let stream = null;
        try {
            stream = kept ? kept.stream : await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
            const video = kept ? kept.video : document.createElement('video');
            if(!kept) { video.muted = true; video.playsInline = true; video.srcObject = stream; }
            await video.play();
            if(my !== run) throw new Error('closed');
            live = { stream, video, frame: document.createElement('canvas'), sharp: 0, got: DartVision.collector(true), read: null };
            stream.getVideoTracks()[0].addEventListener('ended', () => { if(my === run && mode === 'live') giveUp(T('The camera stopped.', 'Kamera pysähtyi.')); });
        } catch(e) {
            if(stream) stream.getTracks().forEach(t => t.stop());
            if(my !== run) return;
            giveUp(e.name === 'NotAllowedError' ? T('The camera is blocked. Allow it for this page in the browser’s settings.', 'Kameran käyttö on estetty. Salli se tälle sivulle selaimen asetuksissa.') : T('The camera could not be used.', 'Kameraa ei voitu käyttää.'));
            return;
        }
        photo = live.video;
        note = T('Point the camera at the board.', 'Suuntaa kamera tauluun.');
        paint(my);
        watch(my);
        setTimeout(() => {
            if(my !== run || mode !== 'live') return;
            if(!loaded) { // the first time, on a slow connection
                giveUp(T('The camera scorer is still loading.', 'Kameran pistelaskua ladataan vielä.'));
                loading.then(() => { if(loaded) toast(T('The camera scorer is ready.', 'Kameran pistelasku on valmis.'), 4000); });
            } else if(!onStand) use();
        }, LIMIT);
    }

    // Back to the board, where the darts can be tapped or said.
    function giveUp(why) {
        close();
        toast(why, 5000);
    }

    function stopLive() {
        if(!live) return;
        live.stream.getTracks().forEach(t => t.stop());
        live.video.srcObject = null;
        live = null;
    }

    function paint(my) {
        if(my !== run || mode !== 'live') return;
        draw();
        requestAnimationFrame(() => paint(my));
    }

    // The board and a little around it, inside the picture.
    function boardBox(points, w, h) {
        const xs = points.map(p => p[0]), ys = points.map(p => p[1]), pad = 0.9 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        const x = Math.max(0, Math.min(...xs) - pad), y = Math.max(0, Math.min(...ys) - pad);
        return { x, y, w: Math.min(w, Math.max(...xs) + pad) - x, h: Math.min(h, Math.max(...ys) + pad) - y };
    }

    // The live view closes in on the board once it is found.
    function followBoard(w, h) {
        const whole = { x: 0, y: 0, w, h };
        if(!view || view.of !== `${w}x${h}`) { view = { ...whole, of: `${w}x${h}` }; return; }
        const to = cal.length === 4 ? boardBox(cal, w, h) : whole;
        for(const i in whole) view[i] += (to[i] - view[i]) * 0.08;
    }

    async function watch(my) {
        const still = [];
        let near = null, w = 0, h = 0, seen = 0, steady = 0, fails = 0, lost = 0;
        while(my === run && mode === 'live') {
            const { video, got } = live, c = live.frame;
            if(!video.videoWidth || video.readyState < 2) { await new Promise(r => setTimeout(r, 50)); continue; }
            if(w !== video.videoWidth || h !== video.videoHeight) near = null; // the phone was turned
            w = video.videoWidth; h = video.videoHeight;
            if(c.width !== w || c.height !== h) { c.width = w; c.height = h; }
            c.getContext('2d').drawImage(video, 0, 0);
            let res = null;
            const box = near ? boardBox(near, w, h) : { x: 0, y: 0, w, h };
            try {
                res = await DartVision.look(c, box, near ? LIVE_TRACK : LIVE_FIND, near, true);
                fails = 0;
            } catch(e) {
                console.error(e);
                if(my !== run || mode !== 'live') return;
                if(++fails >= 3) { giveUp(T('The camera scorer does not work right now.', 'Kameran pistelasku ei toimi juuri nyt.')); return; }
                await new Promise(r => setTimeout(r, 500));
                continue;
            }
            if(my !== run || mode !== 'live') return;
            near = res && res.sure >= 0.6 ? res.cal : null;
            if(!near) {
                if(++lost > 1) { cal = []; note = T('Point the camera at the board.', 'Suuntaa kamera tauluun.'); }
                continue;
            }
            lost = 0;
            cal = near;
            if(onStand) { // wait until the phone is let go
                note = T('Put the phone on a stand where it sees the whole board, a little from the side.', 'Aseta puhelin telineeseen hieman sivuun niin, että koko taulu näkyy.');
                still.push(near);
                const size = Math.hypot(near[0][0] - near[2][0], near[0][1] - near[2][1]);
                if(still.length > 5) still.shift();
                if(still.length === 5 && still.every(s => s.every((p, i) => Math.hypot(p[0] - near[i][0], p[1] - near[i][1]) < 0.025 * size))) {
                    const mid = near.map((_, i) => [0, 1].map(k => still.map(s => s[i][k]).sort((a, b) => a - b)[2]));
                    const { stream } = live;
                    live = null; run++; mode = ''; photo = null; cal = [];
                    byId('camera-modal').style.display = 'none';
                    refreshModalState();
                    Stand.start(stream, video, mid);
                    return;
                }
                continue;
            }
            if(res.sharp < 0.5 * live.sharp) { note = T('Hold steadier…', 'Pidä puhelin vakaana…'); continue; } // blurred
            live.sharp = Math.max(live.sharp, res.sharp);
            got.add(res, w, h);
            seen++;
            const read = got.read(), old = live.read;
            const same = old && old.tips.length === read.tips.length
                && read.tips.every(t => old.tips.some(o => sameField(fieldOf(o.p), fieldOf(t.p)) && Math.hypot(o.p[0] - t.p[0], o.p[1] - t.p[1]) < 6));
            steady = same ? steady + 1 : 0;
            live.read = read;
            const n = read.tips.length;
            const across = Math.max(Math.hypot(near[0][0] - near[2][0], near[0][1] - near[2][1]), Math.hypot(near[1][0] - near[3][0], near[1][1] - near[3][1]));
            note = across < 0.22 * Math.min(w, h) ? T('Come closer to the board.', 'Tule lähemmäs taulua.') : read.views < 2 ? T('Move the phone slowly to one side, keeping the board in view.', 'Liikuta puhelinta hitaasti sivulle ja pidä taulu näkyvissä.')
                : T(`${n} dart${n === 1 ? '' : 's'} found. Keep moving slowly${n < 3 ? ', or tap Done' : ''}.`, `${n} ${n === 1 ? 'tikka' : 'tikkaa'} löytyi. Liikuta hitaasti${n < 3 ? ' tai napauta Valmis' : ''}.`);
            // Three sure ones are the round, without asking. They can be corrected like any others.
            const least = n === 3 ? Math.min(...read.tips.map(t => t.sure)) : 0;
            if(steady >= 1 && least >= QUICK_SURE) { accept(read.tips); return; }
            // Rather sure ones too after some more looks.
            if(steady >= 4 && least >= FAIR_SURE) { accept(read.tips); return; }
            // Fewer than three may mean that one is still hidden, so look for longer.
            if(!read.maybe && steady >= 3 && (n === 3 ? seen >= 14 && read.views >= 2 : n > 0 && read.views >= 3 && seen >= 20)) { accept(read.tips); return; }
        }
    }

    // What was found goes in. Another field that a dart may be in is offered in its slot, and the one least sure is named.
    function accept(found) {
        if(!canThrow() || step !== `${currentGameId}:${gameRev}`) { close(); toast(T('The turn has already changed.', 'Vuoro on jo vaihtunut.')); return; }
        const least = found.reduce((a, t) => t.sure < a.sure ? t : a), { stream, video } = live;
        const darts = inOrder(found.map(t => ({ ...fieldOf(t.p), sure: t.sure })));
        live = null;
        close();
        keepWarm(stream, video);
        setDarts(darts);
        darts.forEach((d, i) => offerOther(i, d, d.sure));
        if(navigator.vibrate) navigator.vibrate(60);
        if(least.sure < QUICK_SURE) toast(`${T('Check the', 'Tarkista')} ${label(fieldOf(least.p))}`, 4000);
    }

    // For the next round there is no wait for the camera. Its button blinks meanwhile.
    function keepWarm(stream, video) {
        warm = { stream, video, timer: setTimeout(coolDown, KEEP_WARM) };
        byId('btn-cam').classList.add('live');
    }

    function coolDown() {
        if(!warm) return;
        clearTimeout(warm.timer);
        warm.stream.getTracks().forEach(t => t.stop());
        warm.video.srcObject = null;
        warm = null;
        byId('btn-cam').classList.remove('live');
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

    function setStand(on) {
        onStand = on;
        store(STAND_KEY, on ? '1' : '');
        if(mode === 'live') open();
    }

    function show() {
        byId('camera-hand').classList.toggle('active', !onStand);
        byId('camera-stand').classList.toggle('active', onStand);
        byId('camera-modal').style.display = 'flex';
        [['hand', 'In hand', 'Kädessä'], ['stand', 'On a stand', 'Telineessä'], ['cancel', 'Cancel', 'Peruuta'], ['done', 'Done', 'Valmis']].forEach(([id, en, fi]) => { byId(`camera-${id}`).textContent = T(en, fi); });
        // On a stand it starts by itself, so there is nothing to press.
        byId('camera-done').style.display = byId('camera-darts').style.display = onStand ? 'none' : '';
        refreshModalState();
        requestAnimationFrame(draw);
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
        const map = cal.length === 4 ? homography(CAL, cal) : null;
        if(map) {
            ctx.strokeStyle = 'rgba(0, 230, 118, 0.85)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for(let a = 0; a <= 360; a += 5) ctx.lineTo(...at(map([172 * Math.sin(a * Math.PI / 180), -172 * Math.cos(a * Math.PI / 180)])));
            ctx.stroke();
        }
        const dot = (p, colour, name) => {
            const [x, y] = at(p);
            ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
            ctx.lineWidth = 2; ctx.strokeStyle = colour; ctx.stroke();
            ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fillStyle = colour; ctx.fill();
            ctx.font = '800 13px sans-serif'; ctx.textAlign = 'center';
            ctx.lineWidth = 3; ctx.strokeStyle = '#000';
            ctx.strokeText(name, x, y - 14); ctx.fillText(name, x, y - 14);
        };
        if(map && live && live.read) live.read.tips.forEach(t => dot(map(t.p), '#ff4081', label(fieldOf(t.p))));
    }

    function draw() {
        if(!isOpen('camera-modal')) return;
        const pw = photo && photo.videoWidth, ph = photo && photo.videoHeight;
        followBoard(pw || 3, ph || 4);
        const { c, w, h, dpr, k, ox, oy } = layout();
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        if(photo && pw) {
            ctx.drawImage(photo, ox, oy, pw * k, ph * k);
            drawOverlay(ctx, k, ox, oy);
        }
        setIfNew('camera-note', 'textContent', note);
        const read = live && live.read ? live.read.tips.map(t => fieldOf(t.p)) : [];
        setIfNew('camera-darts', 'innerHTML', [0, 1, 2].map(i => `<button type="button" class="turn-slot ${read[i] ? 'filled' : ''}" disabled>${read[i] ? label(read[i]) : i + 1}</button>`).join(''));
    }

    const shown = {};
    function setIfNew(id, prop, value) { if(shown[id] !== value) byId(id)[prop] = shown[id] = value; }

    function setup() {
        try { onStand = localStorage.getItem(STAND_KEY) !== ''; } catch(e) {} // unless in hand was chosen
        window.addEventListener('resize', draw);
        document.addEventListener('visibilitychange', () => {
            if(document.hidden) coolDown();
            if(document.hidden && mode === 'live') { stopLive(); run++; mode = 'paused'; photo = null; }
            else if(!document.hidden && mode === 'paused') canThrow() ? open() : close();
        });
    }

    // That is all of them.
    function use() {
        const found = live && live.read ? live.read.tips : [];
        if(found.length) accept(found); else giveUp(T('No darts were found.', 'Tikkoja ei löytynyt.'));
    }

    function close() {
        stopLive();
        run++;
        mode = ''; photo = null; cal = [];
        byId('camera-modal').style.display = 'none';
        refreshModalState();
    }

    return { open, setStand, fieldOf, offerOther, boardBox, label, use, close, setup,
        get state() { return { mode, cal, note, read: live ? live.read : null }; } };
})();
