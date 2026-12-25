// Score from the camera: the board is found by four points on the outer edge of the double ring,
// the darts by where their tips are. The live picture is looked at from several angles while the
// phone is moved (see vision.js); then the sharpest one is shown, where everything can be dragged
// right by hand before it counts. Photos from the phone work the same way.
const Camera = (() => {
    const { CAL, fit, at: mapPoint } = BoardMath;
    const CAL_NAMES = ['5 | 20', '13 | 6', '17 | 3', '8 | 11'];
    const MAX_SIDE = 2400, LIVE_FIND = 1600, LIVE_TRACK = 1400, NEAR_WIRE = 2.5, KEEP_WARM = 90000;
    // The app's board has its bull drawn twice as large as a real one. Radii of a real board,
    // and what they are in the app; between them the distance is stretched evenly.
    const BULL_IN = 6.4, BULL_OUT = 16, TREBLE = 99, APP_BULL_IN = 12.7, APP_BULL_OUT = 31.8;

    const QUICK_SURE = 0.6, FAIR_SURE = 0.5;
    const STAND_KEY = 'darts_pro_cam_stand';
    const T = (en, fi) => Caller.lang === 'en' ? en : fi;
    let onStand = false; // the phone stays put and every dart is scored as it lands (stand.js)
    let mode = ''; // live, paused (page hidden while live), blocked (no camera) or review
    let photo = null; // canvas with the picture, or the live video; all points below are in its pixels
    let view = null; // the part of the photo that is shown
    let cal = [], tips = [], step = '', note = '', run = 0, drag = null;
    let warm = null; // { stream, video, timer }: the camera stays on for the next round
    let live = null; // { stream, video, frame, best, got, read }

    // A function taking four points to four others and everything else along.
    function homography(from, to) {
        const m = fit(from, to);
        return m && (p => mapPoint(m, p));
    }

    const toBoard = () => cal.length === 4 ? homography(cal, CAL) : null;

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

    const fieldOf = (p) => { const [x, y] = toAppBoard(p); return { ...fieldAt(x, y), x, y }; };
    const sameField = (a, b) => a.val === b.val && a.mult === b.mult;
    const label = (d) => d.val ? dartLabel({ v: d.val, m: d.mult }) : 'Miss';

    // Would a hair's breadth change the score?
    function nearWire(p) {
        const d = fieldOf(p);
        return [0, 1, 2, 3, 4, 5, 6, 7].some(i => !sameField(d, fieldOf([p[0] + NEAR_WIRE * Math.sin(i * Math.PI / 4), p[1] + NEAR_WIRE * Math.cos(i * Math.PI / 4)])));
    }

    function readDarts() {
        const map = toBoard();
        return map ? tips.map(t => fieldOf(map(t))) : [];
    }

    // --- LIVE PICTURE ---
    async function open() {
        if(!canThrow()) return;
        stopLive();
        Stand.stop();
        if(warm && warm.stream.getVideoTracks()[0].readyState !== 'live') coolDown();
        const my = ++run, kept = warm;
        if(kept) { clearTimeout(kept.timer); warm = null; byId('btn-cam').classList.remove('live'); }
        mode = 'live'; photo = null; view = null; cal = []; tips = []; drag = null;
        step = `${currentGameId}:${gameRev}`;
        note = T('Starting the camera…', 'Käynnistetään kameraa…');
        show();
        DartVision.load().catch(() => {}); // meanwhile; a failure shows when it is needed
        let stream = null;
        try {
            stream = kept ? kept.stream : await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
            const video = kept ? kept.video : document.createElement('video');
            if(!kept) { video.muted = true; video.playsInline = true; video.srcObject = stream; }
            await video.play();
            if(my !== run) throw new Error('closed');
            live = { stream, video, frame: document.createElement('canvas'), best: null, got: DartVision.collector(true), read: null };
            stream.getVideoTracks()[0].addEventListener('ended', () => { if(my === run && mode === 'live') noCamera(T('The camera stopped.', 'Kamera pysähtyi.')); });
        } catch(e) {
            if(stream) stream.getTracks().forEach(t => t.stop());
            if(my !== run) return;
            noCamera(e.name === 'NotAllowedError' ? T('The camera is blocked. Allow it for this page in the browser’s settings.', 'Kameran käyttö on estetty. Salli se tälle sivulle selaimen asetuksissa.') : T('The camera could not be used.', 'Kameraa ei voitu käyttää.'));
            return;
        }
        photo = live.video;
        note = T('Point the camera at the board.', 'Suuntaa kamera tauluun.');
        paint(my);
        watch(my);
    }

    function noCamera(why) {
        stopLive();
        run++;
        mode = 'blocked'; photo = null;
        note = `${why} ${T('You can also pick photos.', 'Voit myös valita kuvia.')}`;
        show();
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
                if(++fails >= 3) { take(T('The darts could not be looked for.', 'Tikkojen etsiminen epäonnistui.')); return; }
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
            const best = live.best;
            if(best && res.sharp < 0.5 * best.sharp) { note = T('Hold steadier…', 'Pidä puhelin vakaana…'); continue; } // blurred
            if(!best || res.sharp > best.sharp) {
                live.frame = best ? best.canvas : document.createElement('canvas');
                live.best = { canvas: c, cal: near, sharp: res.sharp };
            }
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
            // Rather sure ones too after some more looks, but then it is said which dart to check.
            if(steady >= 4 && least >= FAIR_SURE) { accept(read.tips, read.tips.find(t => t.sure === least)); return; }
            // Fewer than three may mean that one is still hidden, so look for longer.
            if(!read.maybe && steady >= 3 && (n === 3 ? seen >= 14 && read.views >= 2 : n > 0 && read.views >= 3 && seen >= 20)) {
                if(navigator.vibrate) navigator.vibrate(60);
                take();
                return;
            }
        }
    }

    function accept(found, doubt) {
        if(!canThrow() || step !== `${currentGameId}:${gameRev}`) { close(); toast(T('The turn has already changed.', 'Vuoro on jo vaihtunut.')); return; }
        const darts = found.map(t => fieldOf(t.p)), { stream, video } = live;
        live = null;
        close();
        keepWarm(stream, video);
        setDarts(inOrder(darts));
        if(navigator.vibrate) navigator.vibrate(60);
        toast(`${darts.map(label).join(' · ')} = ${darts.reduce((a, d) => a + d.val * d.mult, 0)}${doubt ? `. ${T('Check the', 'Tarkista')} ${label(fieldOf(doubt.p))}!` : '.'} ${T('Tap a dart to correct it.', 'Voit korjata napauttamalla tikkaa.')}`, 4000);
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

    // Ends the live picture and shows its sharpest frame with what was found.
    function take(problem) {
        if(mode !== 'live' || !live) return;
        const { best, read, video } = live;
        let canvas = best && best.canvas;
        if(!canvas) {
            if(!video.videoWidth) return;
            canvas = document.createElement('canvas');
            canvas.width = video.videoWidth; canvas.height = video.videoHeight;
            canvas.getContext('2d').drawImage(video, 0, 0);
        }
        stopLive();
        run++;
        review(canvas, best && best.cal, read, problem);
    }

    // --- THE RESULT ---
    function review(canvas, board, read, problem) {
        mode = 'review'; photo = canvas; drag = null; tips = [];
        view = { x: 0, y: 0, w: photo.width, h: photo.height };
        const byHand = T('Drag the four yellow points to the outer edge of the double ring, then tap each dart’s tip.', 'Vedä neljä keltaista pistettä tuplarenkaan ulkoreunalle ja napauta sitten jokaisen tikan kärkeä.');
        if(board) {
            cal = board;
            const map = homography(CAL, cal), found = read ? read.tips : [];
            tips = found.map(t => map(t.p));
            zoomToBoard();
            const close = found.map((t, i) => nearWire(t.p) ? label(fieldOf(t.p)) : '').filter(Boolean);
            note = T('Check the result: drag what is off, tap to add a dart.', 'Tarkista tulos: vedä väärässä kohdassa oleva tikka paikalleen tai lisää tikka napauttamalla.')
                + (close.length ? ` ${T('Close to a wire:', 'Lähellä rajaa:')} ${close.join(', ')}.` : '')
                + (read && read.views < 2 && (tips.length < 3 || found.some(t => t.sure < 0.5)) ? T(' Seen from one side only, so a flight may hide a tip.', ' Kuvattu vain yhdestä suunnasta, joten sulka voi peittää kärjen.') : '');
        } else {
            placeByHand();
            note = `${problem || T('Board not found.', 'Taulua ei löytynyt.')} ${byHand}`;
        }
        show();
    }

    function placeByHand() {
        const cx = photo.width / 2, cy = photo.height / 2, r = Math.min(cx, cy) * 0.75;
        cal = CAL.map(([x, y]) => [cx + x / 172 * r, cy + y / 172 * r]);
    }

    function setStand(on) {
        onStand = on;
        store(STAND_KEY, on ? '1' : '');
        if(mode === 'live' || mode === 'review' || mode === 'blocked') open();
    }

    function toggleLang() {
        Caller.setLang(Caller.lang === 'fi' ? 'en' : 'fi');
        if(mode === 'live' || mode === 'blocked') open(); else show();
    }

    function show() {
        byId('camera-hand').classList.toggle('active', !onStand);
        byId('camera-stand').classList.toggle('active', onStand);
        byId('camera-modal').style.display = 'flex';
        byId('camera-again').style.display = mode === 'live' ? 'none' : '';
        byId('camera-done').textContent = mode === 'live' ? T('Done', 'Valmis') : T('Use', 'Käytä');
        [['hand', 'In hand', 'Kädessä'], ['stand', 'On a stand', 'Telineessä'], ['cancel', 'Cancel', 'Peruuta'], ['photos', 'Photos', 'Kuvat'], ['again', 'Again', 'Uudelleen'], ['lang', 'FI', 'EN']].forEach(([id, en, fi]) => { byId(`camera-${id}`).textContent = T(en, fi); });
        // On a stand it starts by itself, so there is nothing to press.
        byId('camera-done').style.display = byId('camera-photos').style.display = byId('camera-darts').style.display = onStand && mode === 'live' ? 'none' : '';
        byId('camera-done').disabled = mode === 'blocked';
        refreshModalState();
        requestAnimationFrame(draw);
    }

    // --- PHOTOS FROM THE PHONE ---
    function pick() {
        byId('camera-file').value = '';
        byId('camera-file').click();
    }

    async function toCanvas(file) {
        const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
        const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        img.close();
        return c;
    }

    // Several photos are taken to be of the same round, from different angles.
    async function load(files) {
        files = Array.from(files || []).slice(0, 8);
        if(!files.length || !canThrow()) return;
        stopLive();
        coolDown();
        Stand.stop();
        const my = ++run, got = DartVision.collector();
        let best = null, first = null, problem = '';
        step = `${currentGameId}:${gameRev}`;
        for(const [i, file] of files.entries()) {
            let c;
            try { c = await toCanvas(file); }
            catch(e) { toast(T('This picture could not be opened.', 'Kuvaa ei voitu avata.')); continue; }
            if(my !== run) return;
            if(!first) {
                first = c;
                mode = 'review'; photo = c; tips = []; drag = null;
                view = { x: 0, y: 0, w: c.width, h: c.height };
                placeByHand();
            }
            note = files.length > 1 ? `${T('Looking for the darts…', 'Etsitään tikkoja…')} ${i + 1} / ${files.length}` : T('Looking for the darts…', 'Etsitään tikkoja…');
            show();
            let res = null;
            try { res = await DartVision.look(c, { x: 0, y: 0, w: c.width, h: c.height }, MAX_SIDE, null); }
            catch(e) { console.error(e); problem = T('The darts could not be looked for.', 'Tikkojen etsiminen epäonnistui.'); }
            if(my !== run) return;
            if(!res) continue;
            got.add(res, c.width, c.height);
            if(!best || res.sharp > best.sharp) best = { canvas: c, cal: res.cal, sharp: res.sharp };
        }
        if(best) review(best.canvas, best.cal, got.read());
        else if(first) review(first, null, null, problem);
        else if(mode !== 'review') close();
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
            const isLive = mode === 'live';
            ctx.strokeStyle = 'rgba(0, 230, 118, 0.85)';
            ctx.lineWidth = 1.2;
            (isLive ? [172] : [172, 162, 109, 99, BULL_OUT, BULL_IN]).forEach(r => {
                ctx.beginPath();
                for(let a = 0; a <= 360; a += 5) ctx.lineTo(...at(map([r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)])));
                ctx.stroke();
            });
            ctx.beginPath();
            for(let a = 9; a < 360 && !isLive; a += 18) {
                const s = Math.sin(a * Math.PI / 180), c = -Math.cos(a * Math.PI / 180);
                ctx.moveTo(...at(map([BULL_OUT * s, BULL_OUT * c])));
                ctx.lineTo(...at(map([172 * s, 172 * c])));
            }
            ctx.stroke();
        }
        const dot = (p, colour, name, below) => {
            const [x, y] = at(p);
            ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
            ctx.lineWidth = 2; ctx.strokeStyle = colour; ctx.stroke();
            ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fillStyle = colour; ctx.fill();
            ctx.font = '800 13px sans-serif'; ctx.textAlign = 'center';
            ctx.lineWidth = 3; ctx.strokeStyle = '#000';
            ctx.strokeText(name, x, y + (below ? 25 : -14)); ctx.fillText(name, x, y + (below ? 25 : -14));
        };
        if(mode === 'live') {
            if(map && live && live.read) live.read.tips.forEach(t => dot(map(t.p), '#ff4081', label(fieldOf(t.p)), false));
            return;
        }
        cal.forEach((p, i) => dot(p, '#ffd740', CAL_NAMES[i], i === 2));
        const read = readDarts();
        tips.forEach((p, i) => dot(p, '#ff4081', read[i] ? label(read[i]) : '?', false));
    }

    function draw() {
        if(!isOpen('camera-modal')) return;
        const isLive = mode === 'live', pw = photo && (photo.videoWidth || photo.width), ph = photo && (photo.videoHeight || photo.height);
        if(isLive || !photo) followBoard(pw || 3, ph || 4);
        const { c, w, h, dpr, k, ox, oy } = layout();
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        if(photo && pw) {
            ctx.drawImage(photo, ox, oy, pw * k, ph * k);
            drawOverlay(ctx, k, ox, oy);
        }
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
        setIfNew('camera-note', 'textContent', note);
        const read = isLive ? (live && live.read ? live.read.tips.map(t => fieldOf(t.p)) : []) : readDarts();
        setIfNew('camera-darts', 'innerHTML', [0, 1, 2].map(i => read[i]
            ? `<button type="button" class="turn-slot filled" ${isLive ? 'disabled' : `onclick="Camera.remove(${i})" title="Remove"`}>${label(read[i])}${isLive ? '' : ' ✕'}</button>`
            : `<button type="button" class="turn-slot" disabled>${i + 1}</button>`).join('')
            + `<div class="turn-total"><strong>${read.reduce((a, d) => a + d.val * d.mult, 0)}</strong></div>`);
    }

    const shown = {};
    function setIfNew(id, prop, value) { if(shown[id] !== value) byId(id)[prop] = shown[id] = value; }

    function setupPointers() {
        try { onStand = localStorage.getItem(STAND_KEY) !== ''; } catch(e) {} // unless in hand was chosen
        const c = byId('camera-canvas');
        const at = (e) => {
            const { k, ox, oy } = layout(), r = c.getBoundingClientRect();
            return [(e.clientX - r.left - ox) / k, (e.clientY - r.top - oy) / k];
        };
        c.addEventListener('pointerdown', (e) => {
            if(mode !== 'review' || drag || e.button > 0) return;
            const p = at(e), reach = 26 / layout().k;
            let best = null;
            [tips, cal].forEach(list => list.forEach((q, i) => {
                const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
                if(d < reach && (!best || d < best.d)) best = { list, i, d, off: [q[0] - p[0], q[1] - p[1]] };
            }));
            if(!best) {
                if(tips.length >= 3) { toast(T('That is three darts already. Drag one, or remove it below.', 'Tikkoja on jo kolme. Siirrä yhtä tai poista se alla olevasta luettelosta.')); return; }
                tips.push(p);
                best = { list: tips, i: tips.length - 1, off: [0, 0] };
            }
            run++; // from here on the hand decides, not a late result
            if(/^(Looking|Etsitään)/.test(note)) note = T('Drag what is off, tap to add a dart.', 'Vedä väärässä kohdassa oleva tikka paikalleen tai lisää tikka napauttamalla.');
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
        byId('camera-file').addEventListener('change', (e) => load(e.target.files));
        window.addEventListener('resize', draw);
        document.addEventListener('visibilitychange', () => {
            if(document.hidden) coolDown();
            if(document.hidden && mode === 'live') { stopLive(); run++; mode = 'paused'; photo = null; }
            else if(!document.hidden && mode === 'paused') canThrow() ? open() : close();
        });
    }

    function remove(i) { if(mode !== 'review') return; run++; tips.splice(i, 1); draw(); }

    function use() {
        if(mode === 'live') { // that is all of them
            const found = live && live.read ? live.read.tips : [];
            if(found.length && found.every(t => t.sure >= FAIR_SURE)) accept(found);
            else take();
            return;
        }
        const darts = readDarts(), ok = canThrow() && step === `${currentGameId}:${gameRev}`;
        close();
        if(!ok) { toast(T('The turn has already changed.', 'Vuoro on jo vaihtunut.')); return; }
        if(darts.length) setDarts(inOrder(darts));
    }

    function close() {
        stopLive();
        run++;
        mode = ''; photo = null; drag = null; tips = []; cal = [];
        byId('camera-modal').style.display = 'none';
        refreshModalState();
    }

    return { toggleLang, open, pick, setStand, fieldOf, boardBox, label, load, remove, use, close, setup: setupPointers,
        get state() { return { mode, cal, tips, note, read: live ? live.read : null }; } };
})();
