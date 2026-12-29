// The camera scores the darts as they are seen, whether the phone is in a hand or on a stand.
// In a hand, or before the phone has been let go, the board is followed from picture to picture and every
// dart goes in as soon as it is sure (hunt). Once the picture stays still, the board is watched for movement,
// which is cheap; only when something new has come to rest on it, the network looks what it is
// (standStep in vision-worker.js), and pulling the darts out ends the turn (watch).
// Darts that miss the board leave other traces, and turn.js tells from them whose turn it is.
const Stand = (() => {
    const SMALL = 128, BLOCK = 8, SIDE = 1500, STILL = 700, AWAY = 4000, IDLE = 180000, SETTLED = 15000, HIDDEN = 4000, FREE = 25000, EAR_KEY = 'darts_pro_stand_ear';
    let on = null; // { stream, video, box, cal }
    let run = 0, ear = false, tips = [];
    let hunting = false, locked = false, since = Infinity, seen = []; // locked: it has been so still for so long that it is on a stand
    let placed = new Map(); // dart on the real board -> what was put into the turn for it
    let carry = null; // the darts from before the phone moved
    let ghosts = new Set(); // what looked like a dart but was not
    let told = new Map(); // slot -> when a dart was put into it by voice; the camera may still find it
    let stirred = 0; // when something last moved at the board
    let newer = 0; // when it began to look different from what is known

    function start(stream, video) {
        stop();
        ++run;
        try { const v = localStorage.getItem(EAR_KEY); ear = v ? v === '1' : Voice.canHear(); } catch(e) {}
        if(ear) Voice.prepare();
        on = { stream, video, cal: null };
        setBy = [];
        frame = -1; frameAt = performance.now();
        placed.clear(); told.clear(); tips = []; carry = null; locked = recheck = false; since = Infinity;
        view = Turn.eye(); wall = Turn.wall(); judge = Turn.judge(); guesses.clear(); round = null; plan = null; someone = false; lastSeen = performance.now(); strays = [];
        Caller.render();
        byId('btn-cam').classList.add('live');
        hunt();
    }

    // If the camera scorer trips, it starts again by itself; meanwhile the voice goes on.
    function keepOn(my) {
        watch(my).catch(async e => {
            console.error(e);
            await pause(500);
            if(my === run) hunt();
        });
    }

    // The ear does not wait for the eye: with the board out of sight the darts can still be said.
    // The same goes for the microphone without a camera.
    setInterval(() => Voice.keep(), 45);

    // A phone call or another app has taken the camera, or its picture has stopped without a word: it is opened again (camera.js).
    let frame = -1, frameAt = 0, tick = 0;
    function alive() {
        const now = performance.now();
        if(!on || document.hidden || now - tick > 3000) { frameAt = tick = now; return; }
        tick = now;
        const { video, stream } = on, track = stream.getVideoTracks()[0];
        if(video.paused) video.play().catch(() => {});
        if(video.currentTime !== frame && track.readyState === 'live' && !track.muted) { frame = video.currentTime; frameAt = now; }
        else if(now - frameAt > (track.readyState === 'live' ? 2000 : 0)) { frameAt = now + 3000; Camera.reopen(); }
    }
    setInterval(alive, 500);

    const release = () => { if(on) on.stream.getTracks().forEach(t => t.stop()); };
    // Another picture of the same game: the darts that are in stay as they are.
    function swap(stream, video) {
        release();
        on.video.srcObject = null;
        on = { stream, video, cal: on.cal, size: on.size }; // it has hardly moved meanwhile
        frame = -1; frameAt = performance.now();
        hunt();
    }

    // The lens has gone nearer or farther: the board is k times as large around the middle.
    function zoomed(k) {
        if(!on || !on.cal) return;
        const mid = [on.video.videoWidth / 2, on.video.videoHeight / 2];
        on.cal = on.cal.map(p => p.map((v, i) => mid[i] + (v - mid[i]) * k));
        view = Turn.eye(); wall.forget();
        hunt();
    }

    function stop() {
        run++;
        if(!on) return;
        on.stream.getTracks().forEach(t => t.stop());
        on.video.srcObject = null;
        on = null;
        closing(0);
        Online.eyeChanged();
        Voice.handsOff();
        byId('btn-cam').classList.remove('live');
        Caller.render();
    }

    // The board in 16x16 blocks of brightness; much of the camera's noise evens out in them.
    const small = document.createElement('canvas');
    small.width = small.height = SMALL;
    function glance(box = on.box) {
        const ctx = small.getContext('2d', { willReadFrequently: true }), { video } = on, n = SMALL / BLOCK;
        ctx.drawImage(video, box.x, box.y, box.w, box.h, 0, 0, SMALL, SMALL);
        const d = ctx.getImageData(0, 0, SMALL, SMALL).data, out = new Float32Array(n * n * 4);
        // Four quarters of each block are kept apart, so that a thin dart still shows.
        for(let y = 0; y < SMALL; y++) for(let x = 0; x < SMALL; x++) {
            const i = (y * SMALL + x) * 4, h = BLOCK / 2;
            out[(y / h | 0) * n * 2 + (x / h | 0)] += (d[i] + d[i + 1] * 2 + d[i + 2]) / (4 * h * h);
        }
        return out;
    }

    // The largest change of any block, leaving out what the whole picture did (exposure).
    function differs(a, b) {
        let mean = 0, top = 0;
        for(let i = 0; i < a.length; i++) mean += a[i] - b[i];
        mean /= a.length;
        for(let i = 0; i < a.length; i++) top = Math.max(top, Math.abs(a[i] - b[i] - mean));
        return top;
    }

    const pause = (ms) => new Promise(r => setTimeout(r, ms));

    async function watch(my) {
        let last = null, known = null, calm = 0, noise = 4, looked = 0, blocked = 0, again = false, doubt = false, took = 0; // doubt: there may be a new dart
        Samples.frame(on); // samples.js: the picture that is looked at now
        const began = performance.now();
        let was = glance(), res = await DartVision.stand(on.video, on.box, SIDE, on.cal);
        // One that is only half seen: another picture often shows it, and that is much quicker than to find the board again.
        // The darts that are in are taken from one look, so nothing may move in it: a dart that is just flying in would be in two places.
        // Two looks that agree will do too: somebody may be on the way to the board. On a slow phone the next dart lands meanwhile: there one look has to do.
        let once = null; const same = () => !!once && once.length === res.tips.length && once.every(t => res.tips.some(o => apart(o, t) < 8));
        for(let i = 0; i < 3 && my === run && (res.state === 'unsure' || (i < 2 && (performance.now() - began) / (i + 1) < 900 && res.state === 'ok' && res.tips.length && !same() && differs(glance(), was) > 12)); i++) { once = res.state === 'ok' ? res.tips : null; await pause(60); if(my === run) { was = glance(); res = await DartVision.stand(on.video, on.box, SIDE, res.cal || on.cal); } }
        if(my !== run) return;
        if(res.state !== 'ok') { hunt(); return; }
        known = glance(); newer = 0;
        if(res.cal) on.cal = res.cal;
        take(res, true);
        judge.board(began, res.tips.length);
        while(my === run) {
            const eco = Tools.eco;
            await pause(document.hidden ? 500 : eco ? 140 : 45);
            if(my !== run) return;
            const { video } = on;
            if(video.readyState < 2) continue;
            if(on.size !== `${video.videoWidth}x${video.videoHeight}`) { hunt(); return; }
            const now = glance();
            const moved = last ? differs(now, last) : 99;
            last = now;
            const limit = Math.max(5, noise * 2.2);
            if(!newer && differs(now, known) > limit) newer = performance.now();
            if(!(moved < limit)) {
                calm = 0; stirred = performance.now(); noise = Math.min(noise * 1.01, 12);
                // In a hand, or on a stand that sways, it is never quite still: it looks all the same, and the network follows the board.
                // Something new is made sure of at once, so that a slow phone does not miss it.
                if(stirred - looked < (doubt ? Math.max(200, 1.2 * took) : Math.max(eco ? 1000 : 400, 1.5 * took))) continue;
            } else {
                calm++; noise += (moved - noise) * 0.05;
                if(calm < (eco ? 1 : 2)) continue;
                const since = performance.now() - looked;
                // A look at nothing new now and then keeps up with the light. In the middle of a round more often: a dark dart on a dark field hardly shows in the small picture.
                const idle = eco ? 8000 : !isTurnOver() && performance.now() - stirred < 12000 ? Math.max(900, 4 * took) : 4000;
                if(!(differs(now, known) > limit && since > 60) && !(again && since > (doubt ? 60 : eco ? 500 : 200)) && since < idle && !(since > 300 && judge.wants(performance.now()))) continue;
            }
            looked = performance.now();
            Samples.frame(on);
            res = await DartVision.stand(video, on.box, SIDE, null, [...placed].filter(([, m]) => !m).map(([id]) => id));
            took = performance.now() - looked;
            if(my !== run) return;
            again = res.state !== 'ok'; doubt = res.state === 'unsure';
            if(res.open) doubted = performance.now();
            if(res.state === 'moved' || res.state === 'blocked') {
                // Somebody in front hides the board for as long as they like; it is where it was, and what has come or gone is seen
                // against the picture from before. Only when nobody is there, or it is seen in another place, the phone has moved.
                blocked = blocked || looked;
                const t = performance.now(), hid = t - blocked, free = someone ? 0 : Math.min(hid, t - lastSeen);
                // Nobody there and nothing moves, but it looks different: the light, or the phone has been pushed.
                if((res.state === 'moved' && (!settled() || free > 600)) || free > (settled() && quiet > 600 ? 1500 : HIDDEN)) { hunt(); return; }
                if(hid > HIDDEN && await elsewhere(my)) { hunt(); return; }
                if(my !== run) return;
                known = now;
                if(res.added && res.added.length) take(res, false); // one that was all but sure as somebody stepped in front of it
                continue;
            }
            blocked = 0; strays = [];
            if(res.cal) {
                on.cal = res.cal;
                const { x, y, w, h } = on.box, xs = on.cal.map(p => p[0]), ys = on.cal.map(p => p[1]), room = 0.15 * (Math.max(...xs) - Math.min(...xs));
                // It has slid to the edge of the part that is looked at.
                if((x > 0 && Math.min(...xs) - x < room) || (y > 0 && Math.min(...ys) - y < room) || (x + w < video.videoWidth && x + w - Math.max(...xs) < room) || (y + h < video.videoHeight && y + h - Math.max(...ys) < room)) { hunt(); return; }
            }
            known = now;
            for(let i = 0; i < 40 && Online.isPending(); i++) await pause(75); // the last turn is on its way to the host
            if(my !== run) return;
            const sure = res.state === 'ok' || res.gone.length;
            if(sure) judge.board(looked, res.tips.length - res.added.length, res.gone.length);
            take(res, false);
            if(sure) judge.board(looked, res.tips.length);
            if(res.state === 'ok') newer = 0;
        }
    }

    // --- WHOSE TURN IT IS ---
    // Some pictures a second of all that the camera sees, very small: who comes to the board, what flies by. When nothing moves, a larger one: darts in the wall.
    let view = Turn.eye(), wall = Turn.wall(), judge = Turn.judge(), someone = false, lastSeen = 0, stale = false, walled = 0, plan = null, round = null, soon = 0;
    const guesses = new Map(); // a throw that nothing was seen of on the board -> the slot of its 0
    const scene = document.createElement('canvas');
    function shrink(side) {
        const { video } = on, k = side / Math.max(video.videoWidth, video.videoHeight), w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
        if(scene.width !== w || scene.height !== h) { scene.width = w; scene.height = h; }
        const ctx = scene.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingQuality = 'medium'; // otherwise single pixels are picked, and a dart in flight drowns in the grain
        ctx.drawImage(video, 0, 0, w, h);
        const d = ctx.getImageData(0, 0, w, h).data, out = new Float32Array(w * h * 3);
        for(let i = 0, j = 0; i < d.length; i += 4) { out[j++] = d[i]; out[j++] = d[i + 1]; out[j++] = d[i + 2]; }
        return { out, w, h, k };
    }

    // The same round for as long as the same player has as many rounds behind him, also when an earlier one is put right.
    const count = () => players.reduce((a, p) => a + (p.turnLogs || []).length, 0);
    function follow(t) {
        const p = players[currentPlayerIndex], now = `${currentGameId}:${currentPlayerIndex}:${p ? (p.turnLogs || []).length : 0}`, n = count();
        if(round && round.key === now) return;
        judge.turn(t, !!round && round.game === currentGameId && n < round.n); wall.turn();
        round = { key: now, n, game: currentGameId, at: t };
        guesses.clear(); closing(0);
    }
    const isGuess = (i) => [...guesses.values()].includes(i) && dartState[i].missed && !dartState[i].hand;
    function slots() {
        const thrown = hasTotal() ? 3 : dartState.filter(isThrown).length, guessed = hasTotal() ? 0 : [0, 1, 2].filter(isGuess).length;
        return { sure: thrown - guessed, guessed };
    }

    function glimpse() {
        if(!on || document.hidden || on.video.readyState < 2 || !on.video.videoWidth || !players.length) return;
        const t = performance.now(), { out, w, h, k } = shrink(96), cal = on.cal;
        if(cal && (!plan || plan.w !== w || plan.h !== h || !plan.cal || cal.some((p, i) => Math.hypot(p[0] - plan.cal[i][0], p[1] - plan.cal[i][1]) > 0.02 * width(cal)))) {
            const at = Turn.place(cal.map(p => p.map(v => v * k)), w, h, BoardMath);
            plan = at ? { cal, w, h, board: Uint8Array.from({ length: w * h }, (_, i) => Math.hypot(...at.mm(i % w, i / w | 0)) < 215 ? 1 : 0) } : null;
        }
        const s = view.see(out, w, h, t, plan && plan.w === w && plan.h === h ? plan.board : null);
        if(s.here && !someone) judge.here(s.visit ? t : t - 100);
        else if(!s.here && someone) { if(s.visit) judge.visit(s.visit); else judge.away(); }
        someone = s.here;
        if(someone || s.cover > 0.03 || s.renewed) lastSeen = t;
        quiet = s.calm;
        if(s.visit) stale = true;
        if(s.renewed) wall.forget();
        if(s.flash) judge.flash(s.flash.at);
        follow(t);
        // The wall is looked at when everything is still again.
        if(!someone && !hunting && cal && s.calm > 250 && t - walled > (stale || wall.busy ? 250 : t - lastMove < 2500 ? 400 : 2000)) {
            walled = t;
            const big = shrink(240), at = Turn.place(cal.map(p => p.map(v => v * big.k)), big.w, big.h, BoardMath);
            if(at) {
                const w = wall.look(big.out, big.w, big.h, t, at, stale);
                for(const l of w.landed) judge.landed(l.since, l.r);
                if(!stale && w.gone) judge.visit({ from: t - 2600, to: t - 600, busy: 2000, reach: 0.1, top: 0.1 }); // nobody was noticed, but the darts were taken
                if(stale || w.gone) judge.things(w);
                stale = false;
            }
        }
        if(s.move > 0.0004) lastMove = t;
        decide(t);
    }
    let doubted = -Infinity; // when the camera last saw something that may be a new dart
    let lastMove = 0, quiet = 0, eyed = 0, cost = 0; // cost: how long it takes this phone, ms
    setInterval(() => {
        const t = performance.now();
        if(t - eyed < (Tools.eco || cost > 15 ? 135 : 0)) return;
        eyed = t;
        glimpse();
        cost += (performance.now() - t - cost) * 0.05;
    }, 70);

    function decide(t) {
        // In a hand the whole picture moves, and that tells nothing.
        if(!canThrow() || bullOff || Online.eyeOnly() || !settled() || Voice.listening === 'asked') { judge.hold(); closing(0); return; }
        const d = judge.read(t, slots(), t - doubted < 1500);
        if(d.over) { next(); return; }
        for(const c of d.miss) {
            const i = hasTotal() || isTurnOver() ? -1 : dartState.findIndex(o => !isThrown(o)), picked = selectedSlot;
            if(i < 0) continue;
            throwDart(i, 0, 1);
            guesses.set(c.id, i);
            if(picked !== null) { selectedSlot = picked; updateGameState(); }
        }
        closing(d.soon, d.hint);
    }

    // Whoever knows better taps: anywhere but on Next, and it goes on as it was.
    function next() {
        closing(0);
        placed.forEach((p, id) => { if(p && p.step === step()) placed.set(id, null); });
        told.clear();
        manualNext();
        follow(performance.now());
    }

    // While it is likely but not sure, the Next button fills up, and then goes on by itself.
    let filling = null, hinted = false;
    function closing(share, hint = false) {
        soon = share;
        if(hint && !hinted) nudgeNext();
        hinted = hint;
        if(share && !filling) {
            const light = 'linear-gradient(rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.55))', b = byId('btn-next'), look = { backgroundImage: light, backgroundRepeat: 'no-repeat' };
            filling = b.animate ? b.animate([{ ...look, backgroundSize: '0% 100%' }, { ...look, backgroundSize: '100% 100%' }], { duration: Turn.SOON, fill: 'forwards' }) : { cancel() {} };
        } else if(!share && filling) { filling.cancel(); filling = null; }
    }
    let kept = -Infinity;
    window.addEventListener('pointerdown', (e) => {
        if(!soon || byId('btn-next').contains(e.target)) return;
        judge.no(); closing(0); kept = performance.now();
    }, true);
    // Undo pressed meanwhile takes back only that.
    window.addEventListener('click', (e) => { if(performance.now() - kept < 700 && byId('btn-prev').contains(e.target)) { kept = -Infinity; e.stopImmediatePropagation(); e.preventDefault(); } }, true);

    // On a stand, not in a hand.
    const settled = () => locked || performance.now() - since > SETTLED;
    const width = (cal) => (Math.hypot(cal[0][0] - cal[2][0], cal[0][1] - cal[2][1]) + Math.hypot(cal[1][0] - cal[3][0], cal[1][1] - cal[3][1])) / 2;
    // The same board in about the same place: neither much larger or smaller nor turned.
    function alike(a, b, much = 0.12) {
        const k = width(a) / width(b), turn = (c) => Math.atan2(c[2][1] - c[0][1], c[2][0] - c[0][0]), d = turn(a) - turn(b);
        return k > 1 - much && k < 1 / (1 - much) && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 2 * much && a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < 2 * much * width(b));
    }

    // While somebody is in front: is the board to be seen in another place? Two looks must agree on where.
    let strays = [], strayed = 0;
    async function elsewhere(my) {
        const { video } = on, w = video.videoWidth, h = video.videoHeight;
        if(performance.now() - strayed < 1500) return false;
        const res = await DartVision.look(video, { x: 0, y: 0, w, h }, 1600, null, true).catch(() => null);
        strayed = performance.now();
        if(my !== run || !res || res.sure < 0.7) { strays = []; return false; }
        if(alike(res.cal, on.cal)) { strays = []; return false; }
        strays = strays.filter(c => alike(c, res.cal, 0.05)).concat([res.cal]);
        if(strays.length < 2) return false;
        on.cal = res.cal; strays = [];
        return true;
    }

    // Follows the board from picture to picture. What several looks agree on goes in at once.
    async function hunt() {
        const { stream, video } = on, my = ++run, began = performance.now();
        let near = on.cal, still = [], lost = 0, last = began, sharp = 0, fails = 0;
        let got = DartVision.collector(true), looks = 0, maybe = [];
        const fresh = () => { got = DartVision.collector(true); looks = 0; sharp = 0; maybe = []; };
        if(performance.now() - since > SETTLED) locked = true;
        since = Infinity;
        hunting = true; seen = []; newer = 0;
        // Where the board was stays the place to look at, and on the screen, until the phone itself has surely moved.
        const place = locked && on.cal;
        let free = 0, guess = null, same = 0;
        while(my === run) {
            if(document.hidden) { last = performance.now(); await pause(500); continue; }
            const w = video.videoWidth, h = video.videoHeight;
            if(!w || video.readyState < 2) { await pause(50); continue; }
            if(on.size && on.size !== `${w}x${h}`) { near = on.cal = null; free = Infinity; } // the phone was turned
            on.size = `${w}x${h}`;
            let res = null;
            try { res = await DartVision.look(video, near ? Camera.boardBox(near, w, h) : { x: 0, y: 0, w, h }, near ? 1400 : 1600, near, true); fails = 0; }
            catch(e) {
                console.error(e);
                if(my !== run) return;
                if(++fails >= 3 && !locked) { stop(); toast('Kamera ei toimi', 5000); return; }
                await pause(500);
            }
            if(my !== run) return;
            const now = performance.now();
            let there = res && res.sure >= 0.6 ? res.cal : null;
            if(place && there && free < FREE && !alike(there, on.cal || place, 0.2)) { // another size or another place: only if it stays there
                same = guess && alike(there, guess, 0.05) ? same + 1 : 0;
                guess = there;
                if(same < 2) there = null;
            }
            if(there) { near = on.cal = there; guess = null; same = free = 0; }
            else if(place && on.cal) {
                // Whoever is in front goes away again. With a free view it is looked for everywhere now and then.
                if(!someone) free += now - (on.missed || now);
                on.missed = now;
                near = guess || (lost % 4 === 3 && !someone ? null : on.cal);
                if(free > FREE) near = on.cal = null;
            } else { near = null; if(now - last > 2500) on.cal = null; }
            if(there) on.missed = 0;
            if(there && res.crisp) on.crisp = (on.crisp || []).concat(res.crisp).slice(-5);
            if(!there) {
                still = [];
                if(++lost === 8) { fresh(); seen = []; }
                if(!locked && now - last > IDLE) { stop(); return; }
                if(now - last < 20000 || (place && on.cal)) { await pause(someone ? 200 : 30); continue; }
                // Put away for longer: it looks less often, but at once when the phone is raised.
                const whole = { x: 0, y: 0, w, h }, was = glance(whole);
                await pause(200);
                for(let i = 0; i < 4 && my === run && differs(glance(whole), was) < 25; i++) await pause(100);
                continue;
            }
            if(!locked && now - last > AWAY) { fresh(); cameBack(); }
            lost = 0; last = now;
            if(!res.sharp || res.sharp >= 0.5 * sharp) { // not blurred
                sharp = Math.max(sharp, res.sharp || 0);
                if(res.heat) { got.add(res, w, h); looks++; }
                if(allGone(res, maybe)) { fresh(); seen = []; pulledOut(); }
                const read = got.read();
                seen = read.tips;
                maybe = settleTips(read, maybe);
                if(looks >= 25) got = DartVision.collector(true), looks = 0; // so that a new dart does not drown in old pictures
            }
            // Let go: the picture has stayed the same for a while.
            const size = Math.hypot(near[0][0] - near[2][0], near[0][1] - near[2][1]);
            if(!still.length || near.some((p, i) => Math.hypot(p[0] - still[0].cal[i][0], p[1] - still[0].cal[i][1]) > 0.06 * size)) still = [];
            still.push({ cal: near, at: now });
            const open = maybe.some(t => !tips.some(o => apart(o, t) < 12)); // a dart is just being made sure of
            if(still.length >= 3 && now - still[0].at >= (open ? 4 * STILL : STILL)) break;
            await pause(isTurnOver() && !recheck && !open ? 250 : Tools.eco ? 200 : 15);
        }
        if(my !== run) return;
        const mid = near.map((_, i) => [0, 1].map(k => still.map(s => s.cal[i][k]).sort((a, b) => a - b)[still.length >> 1]));
        on = { stream, video, crisp: on.crisp, cal: mid, box: Camera.boardBox(mid, video.videoWidth, video.videoHeight, 0.6), size: on.size };
        if(place && !alike(mid, place, 0.05)) { judge.moved(); wall.forget(); }
        // Darts that are still in the board keep their score, also when the look after the last search came to nothing.
        carry = { old: new Map([...(carry ? carry.old : []), ...placed]), oldTips: tips.concat(carry ? carry.oldTips.filter(t => !tips.some(o => apart(o, t) < 12)) : []) };
        placed = new Map(); ghosts = new Set(); tips = [];
        keepOn(++run);
    }

    // In a hand the picture may never come to rest: also there it is seen that the darts have been pulled out.
    // The network misses a dart now and then, so one alone has to be away for longer than two or three.
    let missing = 0, missingSince = 0;
    function allGone(res, maybe) {
        const mine = tips.filter(t => placed.get(t.id) && placed.get(t.id).step === step()), { CELL, GRID, HALF } = BoardMath;
        const there = (t) => {
            const x = Math.round((t.p[0] + HALF) / CELL), y = Math.round((t.p[1] + HALF) / CELL), n = Math.ceil(10 / CELL);
            for(let b = Math.max(0, y - n); b <= Math.min(GRID - 1, y + n); b++) for(let a = Math.max(0, x - n); a <= Math.min(GRID - 1, x + n); a++) if(res.heat[b * GRID + a] > 0.12) return true;
            return false;
        };
        if(!mine.length || !res.heat || res.sure < 0.7 || mine.some(there)) { missing = 0; return false; }
        if(!missing++) missingSince = performance.now();
        // Somebody has been at the board since they went in, and there is a dart in another place now.
        const others = !someone && mine.every(t => lastSeen > placed.get(t.id).at) && maybe.some(o => o.n > 1 && mine.every(t => apart(o, t) > 25));
        const sureOf = others || (isTurnOver() && mine.length > 1);
        return missing >= (sureOf ? 3 : 8) && performance.now() - missingSince > (sureOf ? 400 : 2000);
    }
    function pulledOut() {
        missing = 0; tips = []; placed.clear(); told.clear();
        if(!Online.eyeOnly() && canThrow() && !Online.isPending() && dartState.some(isThrown)) manualNext();
        Online.eyeChanged();
    }

    const step = () => `${currentGameId}:${gameRev}`;
    let found = 0;
    // How many looks in a row must agree before a dart goes in.
    const enough = (t, views) => t.sure >= 0.6 ? 2 : t.sure >= 0.45 ? 4 : views > 1 ? 8 : 14;

    // Tips that have been in the same field for long enough go in; returns those that are being followed.
    function settleTips(read, before) {
        const list = read.tips.map(t => {
            const f = Camera.fieldOf(t.p), o = before.find(o => Camera.sameField(o.f, f) && apart(o, t) < 6);
            return { p: t.p, sure: t.sure, f, n: o ? o.n + 1 : 1 };
        });
        const ready = list.filter(t => t.n >= enough(t, read.views));
        const added = ready.filter(t => {
            const o = tips.find(o => apart(o, t) < 12);
            if(!o) return true;
            // Seen better now, from another side.
            const was = placed.get(o.id), d = was && was.step === step() && dartState[was.idx];
            if(d && t.sure >= 0.6 && canThrow() && !hasTotal() && d.val === was.val && d.mult === was.mult && d.x === was.x && d.y === was.y && !was.said && !d.hand && !Camera.sameField(t.f, was)) {
                throwDart(was.idx, t.f.val, t.f.mult, t.f.x, t.f.y);
                o.p = t.p; o.sure = t.sure;
                put(o, mark(was.idx));
            }
            return false;
        }).map(t => ({ id: `h${++found}`, p: t.p, sure: t.sure }));
        if(recheck && ready.length > added.length + 1) recheck = false; // the same darts as before
        const doubtful = added.filter(a => shady(a, [...tips, ...added]));
        doubtful.forEach(a => { added.splice(added.indexOf(a), 1); suggest(a); });
        if(Online.isPending()) return list; // the last turn is on its way to the host: at the next look
        if(added.length === 0 || (recheck && added.length < 2)) return list; // one odd dart does not make another round
        // The order cannot be seen, so when it matters, the best one counts.
        const empty = !dartState.some(isThrown), order = empty ? Camera.inOrder(added.map(a => ({ ...Camera.fieldOf(a.p), a }))).map(f => f.a) : added;
        take({ added: order, tips: tips.concat(order), cleared: false }, false);
        judge.board(performance.now(), tips.length);
        return list;
    }

    // An unsure one right beside another dart is a shadow about as often as it is a dart (10 of 18 in the test photos).
    // It does not go in, but a tap on the corner of the next place puts it there.
    const shady = (t, others) => t.sure < 0.6 && others.some(o => o !== t && !(o.sure < t.sure) && apart(o, t) < 16);
    let suggested = [];
    function suggest(t) {
        if(!canThrow() || hasTotal() || isTurnOver() || suggested.some(o => o.step === step() && apart(o, t) < 8)) return;
        suggested = suggested.filter(o => o.step === step()).concat({ p: t.p, step: step() });
        const f = Camera.fieldOf(t.p), idx = dartState.findIndex(d => !isThrown(d));
        setTimeout(() => { if(canThrow() && !hasTotal() && dartState[idx] && !isThrown(dartState[idx])) offerInstead([dartState, dartState.map((d, i) => i === idx ? { val: f.val, mult: f.mult, missed: !f.val, x: f.x, y: f.y } : d)]); }, 0);
    }

    const apart = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
    // The round before was put right in between: the darts of this one are still the same.
    const renew = (old) => { placed.forEach(p => { if(p && p.step === old) p.step = step(); }); };
    const put = (dart, m) => placed.set(dart.id, { ...m, born: (placed.get(dart.id) || {}).born || performance.now(), p: dart.p, sure: dart.sure || 0.6, fields: dart.fields }); // born: when it was first seen
    const mark = (idx) => { const d = dartState[idx]; return { idx, val: d.val, mult: d.mult, x: d.x, y: d.y, step: step(), at: performance.now() }; };

    // The phone was put away and is pointed at the board again. In a new turn the darts are new ones.
    // In the same turn too, if all three were in: somebody else has thrown, and nobody has touched the phone.
    let recheck = false;
    function cameBack() {
        const mine = [...placed.values()].filter(p => p && p.step === step());
        if(!mine.length) { placed.clear(); tips = []; }
        recheck = mine.length === 3 && isTurnOver();
    }

    // How many darts of this round are still in the board. One could have been pulled out just now, but not one that was looked for and found.
    const stays = (list) => list.length + (list.some(t => t.here) ? 1 : 0);
    // A new dart: the round before may have ended unnoticed, and a throw that was taken for a miss may be this one. Gives the place of that miss, or -1.
    function guessFor(since, own = true, stay = 0) { // own: seen by this phone
        follow(performance.now());
        const was = judge.dart(performance.now(), slots(), since, stay);
        if(was.over && settled()) { if(own) next(); return -1; }
        const i = guesses.has(was.instead) ? guesses.get(was.instead) : isTurnOver() && !hasTotal() ? [2, 1, 0].find(isGuess) : -1;
        if(!(i >= 0 && isGuess(i))) return -1;
        guesses.forEach((k, c) => { if(k === i) guesses.delete(c); });
        return i;
    }

    // Just found again: somebody has been at the board since the darts of this round went in, and none of them is there, nor anything like one.
    function fetched(res) {
        const mine = carry.oldTips.filter(t => { const m = carry.old.get(t.id); return m && m.step === step() && m.idx >= 0 && !m.said; });
        return mine.length > 0 && mine.every(t => lastSeen > carry.old.get(t.id).at && res.tips.every(o => apart(o, t) > 25) && (res.weak || []).every(q => Math.hypot(q[0] - t.p[0], q[1] - t.p[1]) > 15));
    }

    function take(res, first) {
        const heard = [];
        const others = !recheck ? 0 : first ? res.added.filter(t => !carry.oldTips.some(o => apart(o, t) < 12)).length : res.added.length;
        if(recheck) recheck = false;
        if(others >= 2 && res.added.length - others < 2) { // the board has other darts than the round that is waiting
            placed.clear(); told.clear(); carry = null;
            res.tips = res.added.slice();
            if(canThrow()) manualNext();
        }
        // All that this round had on the board is gone and there is a new one: that is the next player's.
        const ours = (m) => m && m.step === step() && m.idx >= 0, was = first ? carry && carry.oldTips.filter(t => ours(carry.old.get(t.id)) && !res.tips.some(o => apart(o, t) < 12)).length : [...placed].filter(([id, m]) => ours(m) && !dropped.some(o => o.m === m) && !res.tips.some(t => t.id === id)).length;
        const stay = first ? carry && carry.oldTips.some(t => ours(carry.old.get(t.id)) && res.tips.some(o => apart(o, t) < 12)) : [...placed].some(([id, m]) => ours(m) && res.tips.some(t => t.id === id));
        if(was && !stay && res.added.length && canThrow() && !Online.eyeOnly() && !bullOff && (isTurnOver() || (settled() && judge.visits.length) || (first && fetched(res)))) next();
        // Found together: first the ones that are just what was said, so that no other takes their place.
        const spoken = (dart) => { const f = Camera.fieldOf(dart.p); return [0, 1, 2].some(i => byHand(i) && Camera.sameField(dartState[i], f)) ? 0 : 1; };
        const inTurn = [0, 1, 2].some(byHand) ? res.added.slice().sort((a, b) => spoken(a) - spoken(b)) : res.added;
        for(const dart of inTurn) {
            const f = Camera.fieldOf(dart.p);
            if(carry) { // was this one there before the phone moved?
                const o = carry.oldTips.find(t => Math.hypot(t.p[0] - dart.p[0], t.p[1] - dart.p[1]) < 12);
                if(o) { placed.set(dart.id, carry.old.get(o.id) || null); continue; }
            }
            // Lost from sight for a moment, and found again.
            const again = dropped.find(o => o.m.step === step() && o.m.idx >= 0 && apart(o, dart) < 8 && isThrown(dartState[o.m.idx]));
            if(again) { dropped.splice(dropped.indexOf(again), 1); placed.set(dart.id, again.m); continue; }
            if(first && shady(dart, [...carry.oldTips, ...res.added])) { placed.set(dart.id, null); ghosts.add(dart.id); suggest(dart); continue; }
            // Beside the board and nothing else thrown: when the board has just been found that is more often a hole or an old dart than a miss.
            if((first || hunting) && !f.val && !dartState.some(isThrown) && !res.added.some(t => Camera.fieldOf(t.p).val)) { placed.set(dart.id, null); ghosts.add(dart.id); suggest(dart); continue; }
            if(Online.eyeOnly()) { put(dart, { idx: -1, step: step() }); continue; } // the host counts what all the cameras see
            // Whose dart is nearest to the bull: the next player's dart may land beside the one before.
            if(bullOff && canThrow() && isThrown(dartState[0])) manualNext();
            // One that was said or tapped before the camera found it.
            const known = [...placed.values()].filter(p => p && p.step === step()).map(p => p.idx);
            const like = (d) => Camera.sameField(d, f) ? 0 : d.val === f.val ? 1 : near(f, d, Infinity) ? 2 : 3;
            const same = [0, 1, 2].filter(i => byHand(i) && !known.includes(i) && near(f, dartState[i], performance.now() - (told.get(i) || -Infinity)))
                .sort((a, b) => like(dartState[a]) - like(dartState[b]))[0];
            if(same !== undefined) {
                const d = dartState[same];
                const picked = told.has(same) && overheard.has(same);
                told.delete(same);
                // A word picked up from the room against a dart that is clearly seen in quite another field: the dart counts.
                if(picked && !d.hand && like(d) === 3 && dart.sure >= 0.6 && canThrow()) {
                    const other = dartState.map(o => ({ ...o }));
                    throwDart(same, f.val, f.mult, f.x, f.y);
                    put(dart, mark(same));
                    offerInstead([dartState, other]);
                    continue;
                }
                put(dart, { ...mark(same), said: true }); // what a player said is not changed by another look
                if(d.x === undefined && d.val === f.val && d.mult === f.mult) { Object.assign(d, { x: Math.round(f.x), y: Math.round(f.y) }); afterDartsChanged(); }
                continue;
            }
            const before = step(), late = canThrow() && !bullOff ? guessFor(first ? 0 : newer, true, stays(res.tips.filter(t => !res.added.includes(t) && ours(placed.get(t.id))))) : -1;
            if(before !== step()) res.tips = res.tips.filter(t => res.added.includes(t) || !placed.has(t.id));
            // Darts found at the start are taken as this round only if it is still empty.
            // One that the player has picked to correct stays picked: this dart goes to the first empty place.
            const picked = selectedSlot, idx = late >= 0 ? late : !canThrow() ? -1 : picked === null ? activeDartIndex() : isTurnOver() ? -1 : dartState.findIndex(d => !isThrown(d));
            if(idx < 0 || (isThrown(dartState[idx]) && late < 0)) {
                // The round is full, but one in it was only a word picked up from the room, and nothing like it has been seen: this dart takes its place.
                const word = canThrow() && !hasTotal() && !bullOff && picked === null && dart.sure >= 0.6 ? [0, 1, 2].findIndex(i => byHand(i) && !dartState[i].hand && told.has(i) && overheard.has(i) && !known.includes(i)) : -1;
                if(word < 0) { placed.set(dart.id, null); continue; }
                const other = dartState.map(o => ({ ...o }));
                takeOut(word);
                throwDart(2, f.val, f.mult, f.x, f.y);
                setBy[2] = mark(2);
                put(dart, mark(2));
                offerInstead([dartState, other]);
                heard.push(f);
                continue;
            }
            throwDart(idx, f.val, f.mult, f.x, f.y);
            setBy[idx] = mark(idx);
            if(picked !== null) { selectedSlot = picked; updateGameState(); }
            put(dart, mark(idx));
            heard.push(f);
        }
        // It went in as soon as it was seen; closer looks since then may have found it on the other side of a wire.
        if(!Online.eyeOnly() && canThrow() && !hasTotal()) for(const t of res.tips) {
            const was = placed.get(t.id); if(was && t.fields) Object.assign(was, { p: t.p, fields: t.fields });
            const d = was && was.idx >= 0 && was.step === step() && dartState[was.idx], f = Camera.fieldOf(t.p);
            if(!(t.looks >= (t.fields ? 3 : 5)) || !d || was.said || d.hand || d.val !== was.val || d.mult !== was.mult || d.x !== was.x || d.y !== was.y || Camera.sameField(f, was)) continue;
            // Only when it is clearly there: to and fro over a wire would be worse than either. While more looks are coming it must be clearer still.
            if(t.fields ? t.fields[0].w < (t.done ? 0.65 : 0.85) : ![0, 1, 2, 3, 4, 5, 6, 7].every(k => Camera.sameField(f, Camera.fieldOf([t.p[0] + 2 * Math.cos(k * Math.PI / 4), t.p[1] + 2 * Math.sin(k * Math.PI / 4)])))) continue;
            const picked = selectedSlot;
            throwDart(was.idx, f.val, f.mult, f.x, f.y);
            setBy[was.idx] = mark(was.idx);
            if(picked !== null) { selectedSlot = picked; updateGameState(); }
            put(t, mark(was.idx));
        }
        // Right at a wire, and the field next to it is nearly as likely: that one shows in the corner of the dart, a tap away.
        // About one dart in twenty, and among them nearly half of all that are put in the wrong field.
        if(!Online.eyeOnly() && canThrow() && !hasTotal()) for(const t of res.tips) {
            const was = placed.get(t.id), d = was && was.idx >= 0 && was.step === step() && dartState[was.idx], [a, b] = t.fields || [];
            if(!d || !b || !t.done || a.w >= 0.7 || b.w < 0.2 || was.said || d.hand || maybes.some(m => m.slots.includes(was.idx))) continue;
            const f = [a, b].map(o => Camera.fieldOf(o.p)).find(o => !Camera.sameField(o, d));
            if(f) offerInstead([dartState, dartState.map((o, i) => i === was.idx ? { val: f.val, mult: f.mult, missed: !f.val, x: f.x, y: f.y } : o)]);
        }
        // Pulled out while the board was out of sight.
        const pulled = first && carry && carry.oldTips.some(t => carry.old.get(t.id)) && !res.tips.length && (locked || isTurnOver() || !carry.oldTips.some(t => (res.weak || []).some(p => Math.hypot(p[0] - t.p[0], p[1] - t.p[1]) < 15)));
        if(first && carry && (res.tips.length || !pulled) && !Online.eyeOnly()) sortOut(res.tips);
        if(first) { carry = null; hunting = false; since = performance.now(); }
        // The others are gone right after this one has landed, and were not seen any more as it did: they had been pulled out before,
        // and this is the first dart of the next player.
        const own = (id) => { const m = placed.get(id); return m && m.step === step() && m.idx >= 0 && !m.said ? m : null; };
        const out = res.cleared ? [] : (res.gone || []).filter(own), last = res.tips.filter(t => own(t.id));
        if(out.length && last.length === 1 && canThrow() && !Online.eyeOnly() && !bullOff && !hasTotal() && !tips.some(t => t.here && out.includes(t.id)) && performance.now() - own(last[0].id).born < 2000
            && dartState.every((d, i) => !isThrown(d) || (!d.hand && [...out, last[0].id].some(id => own(id).idx === i)))) {
            const f = Camera.fieldOf(last[0].p);
            takeOut(own(last[0].id).idx);
            next();
            throwDart(0, f.val, f.mult, f.x, f.y);
            setBy[0] = mark(0);
            put(last[0], mark(0));
        }
        tips = res.tips;
        if(heard.length) {
            if(navigator.vibrate) navigator.vibrate(40); // caller.js says them
        }
        if(!res.cleared) for(const id of res.gone || []) if(res.gone.length > 1 || !twin(id, res.tips)) drop(id);
        if(res.cleared && fell(res)) { /* it is on the floor, and the round goes on */ }
        else if(res.cleared || pulled) {
            // Nobody throws, walks there and pulls out in five seconds: what was seen since the turn changed was a dart of the one before, or one that fell at once.
            const old = round && performance.now() - round.at < 5000 && canThrow() && !hasTotal() && dartState.every((d, i) => !isThrown(d) || (!d.hand && !told.has(i) && [...placed.values()].some(m => m && m.step === step() && m.idx === i && !m.said)));
            placed.clear(); told.clear();
            if(old && dartState.some(isThrown)) { dartState = emptyDarts(); guesses.clear(); afterDartsChanged(); }
            else if(canThrow() && dartState.some(isThrown)) next();
        }
        Samples.look(res, mine()); // samples.js: which darts are in that picture
        Online.eyeChanged();
        vote();
        if(res.added.length) Likely.render(); // now that it is known where they are
    }

    // One dart is gone and nobody has been near: it has dropped out. Right after it landed it is a miss, later it counts.
    function fell(res) {
        if(Online.eyeOnly() || res.gone.length !== 1 || performance.now() - lastSeen < 7000 || !settled()) return false;
        const p = placed.get(res.gone[0]), d = p && p.step === step() && dartState[p.idx];
        if(d && !p.said && !d.hand && p.at && performance.now() - p.at < 5000 && d.val === p.val && d.mult === p.mult && canThrow() && !hasTotal()) {
            const old = dartState.map(o => ({ ...o }));
            throwDart(p.idx, 0, 1);
            offerInstead([dartState, old]);
        }
        drop(res.gone[0]);
        return true;
    }
    // While the phone moved, one dart may have gone in twice, some millimetres apart. Now that it stands still, only one is there.
    function sortOut(now) {
        const seen = (t) => now.some(o => apart(o, t) < 12), of = (t) => { const m = carry.old.get(t.id); return m && m.step === step() && m.idx >= 0 && !m.said ? m : null; };
        for(const t of carry.oldTips) {
            const m = of(t), d = m && dartState[m.idx];
            if(!m || seen(t) || !isThrown(d) || d.hand) continue;
            const twin = carry.oldTips.some(o => o !== t && of(o) && seen(o) && apart(o, t) < 30 && dartState[of(o).idx].val === d.val && dartState[of(o).idx].mult === d.mult);
            if(!twin || !canThrow() || hasTotal() || performance.now() - m.at > 15000) { dropped.push({ p: t.p, m }); continue; }
            takeOut(m.idx);
        }
    }
    function takeOut(out) {
        const to = [0, 1, 2].map(i => i < out ? i : i === out ? -1 : i - 1);
        dartState = dartState.filter((_, i) => i !== out).concat(emptyDarts()[0]);
        dartsMoved(to);
        afterDartsChanged(to);
    }
    // While it lands a dart may be seen in two places. One of them is soon gone, and it alone: it was never there. Nobody throws two in that time.
    function twin(id, now) {
        const m = placed.get(id), mineToo = (m) => m && m.step === step() && m.idx >= 0 && isThrown(dartState[m.idx]);
        if(Online.eyeOnly() || !mineToo(m) || m.said || performance.now() - m.born > 5000 || dartState[m.idx].hand || !canThrow() || hasTotal()) return false;
        if(!now.some(t => { const o = placed.get(t.id); return mineToo(o) && o.idx !== m.idx && apart(o, m) < 30 && Math.abs(o.born - m.born) < 1800; })) return false;
        placed.set(id, null); // the camera does not count it as one of the three
        takeOut(m.idx);
        return true;
    }
    let dropped = []; // { p, m } darts of this round that are not seen any more
    function drop(id) { const m = placed.get(id); dropped = dropped.filter(o => o.m.step === step()); if(m && m.p && m.step === step() && m.idx >= 0) { dropped.push({ p: m.p, m }); } }

    // --- SEVERAL CAMERAS ---
    // In a shared game every phone may look at the board. The host gets their darts, puts each beside the one it must be,
    // and takes what they together make the most likely. What a player has said or tapped stays.
    let setBy = []; // slot -> what a camera last put there
    const eyes = new Map(); // device -> { step, tips: [{ id, p, sure, idx }] }
    // The darts of this turn that this camera sees.
    const mine = () => !on ? [] : [...placed].filter(([, m]) => m && m.step === step() && m.p).map(([id, m]) => ({ id: String(id), idx: m.idx, p: m.p, sure: m.sure, fields: m.fields }));

    function look(dev, list) {
        const old = eyes.get(dev), known = old && old.step === step() ? old.tips : [], tips = [];
        eyes.set(dev, { step: step(), tips });
        if(!canThrow() || hasTotal()) return;
        for(const t of list) {
            const f = Camera.fieldOf(t.p), was = known.find(o => o.id === t.id), taken = tips.map(o => o.idx);
            const far = (i) => { const q = Camera.placeOf(dartState[i]); return q ? Math.hypot(q[0] - t.p[0], q[1] - t.p[1]) : near(f, dartState[i], Infinity) ? 10 : 99; };
            let idx = was ? was.idx : [0, 1, 2].filter(i => isThrown(dartState[i]) && !taken.includes(i) && far(i) < 20).sort((a, b) => far(a) - far(b))[0];
            if(idx === undefined) {
                if(bullOff && isThrown(dartState[0])) continue;
                const late = on && !bullOff ? guessFor(0, false) : -1;
                idx = late >= 0 ? late : selectedSlot === null ? activeDartIndex() : isTurnOver() ? -1 : dartState.findIndex(d => !isThrown(d)); // one that is picked to correct is not taken by it
                if(idx < 0 || (isThrown(dartState[idx]) && late < 0)) continue;
                throwDart(idx, f.val, f.mult, f.x, f.y);
                setBy[idx] = mark(idx);
            }
            tips.push({ ...t, idx });
        }
        vote();
        Likely.render();
    }

    // Darts were taken out or changed places by hand (round.js): to[i] = where the one in place i is now, -1 when it was no dart.
    function moved(to) {
        const go = (i) => i >= 0 ? to[i] : i, old = setBy, since = told, half = overheard;
        placed.forEach((m, id) => {
            if(!m || m.step !== step() || m.idx < 0) return;
            m.idx = to[m.idx];
            if(m.idx < 0) { placed.set(id, null); ghosts.add(id); }
        });
        eyes.forEach(e => { if(e.step === step()) e.tips.forEach(t => { t.idx = go(t.idx); }); });
        guesses.forEach((i, c) => { if(to[i] >= 0) guesses.set(c, to[i]); else guesses.delete(c); });
        setBy = []; told = new Map(); overheard = new Set();
        to.forEach((k, i) => {
            if(k < 0) return;
            if(old[i]) setBy[k] = { ...old[i], idx: k };
            if(since.has(i)) told.set(k, since.get(i));
            if(half.has(i)) overheard.add(k);
        });
    }

    // What the cameras have seen of the darts in the slots: [[{ p, sure }], ...]
    function readings() {
        const out = [[], [], []];
        [mine(), ...[...eyes.values()].filter(e => e.step === step()).map(e => e.tips)].forEach(tips => tips.forEach(t => { if(out[t.idx]) out[t.idx].push({ p: t.p, sure: t.sure }); }));
        return out;
    }

    function vote() {
        if(!eyes.size || !canThrow() || hasTotal()) return;
        readings().forEach((list, i) => {
            const b = setBy[i], d = dartState[i];
            if(list.length < 2 || !b || b.step !== step() || b.val !== d.val || b.mult !== d.mult || !isThrown(d) || d.hand) return;
            const best = Likely.rank(list)[0], all = list.reduce((a, t) => a + t.sure, 0), at = Camera.fieldOf([0, 1].map(k => list.reduce((a, t) => a + t.p[k] * t.sure, 0) / all));
            if(!best || Camera.sameField(best, d)) return;
            const picked = selectedSlot;
            throwDart(i, best.val, best.mult, at.x, at.y);
            selectedSlot = picked;
            setBy[i] = mark(i);
        });
    }

    // --- THE CAMERA AND THE VOICE TOGETHER ---
    const byHand = (i) => canThrow() && !hasTotal() && isThrown(dartState[i]) && dartState[i].val;

    // The same dart, if it is about where it was said to be, or found right after it was said.
    function near(f, d, ago) {
        if(ago < 4000) return true;
        return [0, 6, 12, 20].some(r => [0, 1, 2, 3, 4, 5, 6, 7].some(k => { const g = fieldAt(f.x + r * Math.sin(k * Math.PI / 4), f.y + r * Math.cos(k * Math.PI / 4)); return g.val === d.val && g.mult === d.mult; }));
    }

    // Slots that were filled or changed by voice.
    let overheard = new Set(); // of those, what the open microphone picked up by itself
    function said(slots, auto = false) {
        if(!on) return;
        follow(performance.now());
        // "Ohi" about the one that was taken for a miss already, or what it really hit: that is not another dart.
        if(slots.length === 1 && isThrown(dartState[slots[0]]) && !dartState[slots[0]].hand) {
            const i = guesses.get(judge.known(performance.now())), k = slots[0];
            if(i !== undefined && i < k && isGuess(i)) { dartState[i] = dartState[k]; dartState[k] = emptyDarts()[0]; guesses.clear(); slots = [i]; afterDartsChanged(); }
        }
        const known = [...placed.values()].filter(p => p && p.step === step()).map(p => p.idx);
        slots.forEach(i => { if(!known.includes(i) && dartState[i].val) told.set(i, performance.now()); if(auto) overheard.add(i); else overheard.delete(i); });
        // Three misses leave nothing to pull out.
        const at = step(), darts = JSON.stringify(dartState);
        if(isTurnOver() && !tips.length) setTimeout(() => {
            if(on && !tips.length && canThrow() && at === step() && darts === JSON.stringify(dartState)) manualNext();
        }, 4000);
    }

    // The microphone stays open, for whoever wants to say or correct a score.
    function toggleEar() {
        ear = !ear;
        store(EAR_KEY, ear ? '1' : '0');
        if(ear) Voice.prepare(); else Voice.handsOff();
    }

    // A dart was heard to hit something. at: when, as performance.now(); strength: how loud it was, 0-1.
    function thud({ at = performance.now(), strength = 0.5 } = {}) { if(on && Number.isFinite(at) && Number.isFinite(strength)) { follow(performance.now()); judge.thud(at, strength); } }

    return { renew, moved, start, stop, release, swap, zoomed, thud, toggleEar, said, readings, look, mine, forget: (dev) => eyes.delete(dev), // What the camera sees, for the picture on the screen (camera.js).
        get eye() {
            if(!on) return null;
            const name = (t) => { const p = placed.get(t.id), d = p && p.step === step() && !hasTotal() && isThrown(dartState[p.idx]) ? dartState[p.idx] : Camera.fieldOf(t.p); return Camera.label(d); };
            return { video: on.video, cal: on.cal, tips: (hunting && seen.length ? seen.map(t => tips.find(o => apart(o, t) < 12) || t) : tips.filter((t, i) => !ghosts.has(t.id) && !(placed.get(t.id) && tips.findIndex(o => placed.get(o.id) === placed.get(t.id)) < i))).map(t => ({ p: t.p, name: name(t) })), still: !hunting, crisp: on.crisp && on.crisp.length ? on.crisp.slice().sort((a, b) => a - b)[on.crisp.length >> 1] : 0, blurred: !!on.crisp && on.crisp.length >= 3 && Math.max(...on.crisp) < 0.12, size: on.cal ? Math.hypot(on.cal[0][0] - on.cal[2][0], on.cal[0][1] - on.cal[2][1]) + Math.hypot(on.cal[1][0] - on.cal[3][0], on.cal[1][1] - on.cal[3][1]) : 0 };
        },
        // soon: the turn is about to end by itself, 0-1. thrown: something has been thrown in this round, seen or not.
        get state() { return { on: !!on, ear, tips, hunting, locked, someone, soon, thrown: !!on && (judge.throws.length > 0 || judge.visits.length > 0), stirred: performance.now() - stirred < 5000 }; } };
})();
