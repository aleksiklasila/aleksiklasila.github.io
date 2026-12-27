// The camera scores the darts as they are seen, whether the phone is in a hand or on a stand.
// In a hand, or before the phone has been let go, the board is followed from picture to picture and every
// dart goes in as soon as it is sure (hunt). Once the picture stays still, the board is watched for movement,
// which is cheap; only when something new has come to rest on it, the network looks what it is
// (standStep in vision-worker.js), and pulling the darts out ends the turn (watch).
const Stand = (() => {
    const SMALL = 128, BLOCK = 8, SIDE = 1100, STILL = 700, AWAY = 4000, IDLE = 180000, SETTLED = 15000, HIDDEN = 4000, EAR_KEY = 'darts_pro_stand_ear';
    let on = null; // { stream, video, box, cal }
    let run = 0, ear = false, tips = [];
    let hunting = false, locked = false, since = Infinity, seen = []; // locked: it has been so still for so long that it is on a stand
    let placed = new Map(); // dart on the real board -> what was put into the turn for it
    let carry = null; // the darts from before the phone moved
    let ghosts = new Set(); // what looked like a dart but was not
    let told = new Map(); // slot -> when a dart was put into it by voice; the camera may still find it
    let stirred = 0; // when something last moved at the board

    function start(stream, video) {
        stop();
        ++run;
        try { const v = localStorage.getItem(EAR_KEY); ear = v ? v === '1' : Voice.canHear(); } catch(e) {}
        if(ear) Voice.prepare();
        on = { stream, video, cal: null };
        setBy = [];
        frame = -1; frameAt = performance.now();
        placed.clear(); told.clear(); tips = []; carry = null; locked = recheck = false; since = Infinity;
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
        on = { stream, video, cal: null };
        frame = -1; frameAt = performance.now();
        hunt();
    }

    function stop() {
        run++;
        if(!on) return;
        on.stream.getTracks().forEach(t => t.stop());
        on.video.srcObject = null;
        on = null;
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
        let res = await DartVision.stand(on.video, on.box, SIDE, on.cal);
        if(my !== run) return;
        if(res.state !== 'ok') { hunt(); return; }
        known = glance();
        if(res.cal) on.cal = res.cal;
        take(res, true);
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
            if(!(moved < limit)) {
                calm = 0; stirred = performance.now(); noise = Math.min(noise * 1.01, 12);
                // In a hand, or on a stand that sways, it is never quite still: it looks all the same, and the network follows the board.
                // Something new is made sure of at once, so that a slow phone does not miss it.
                if(stirred - looked < (doubt ? Math.max(200, 1.2 * took) : Math.max(eco ? 1000 : 400, 1.5 * took))) continue;
            } else {
                calm++; noise += (moved - noise) * 0.05;
                if(calm < (eco ? 1 : 2)) continue;
                const since = performance.now() - looked;
                // A look at nothing new now and then keeps up with the light.
                if(!(differs(now, known) > limit && since > 60) && !(again && since > (doubt ? 60 : eco ? 500 : 200)) && since < (eco ? 8000 : 4000)) continue;
            }
            looked = performance.now();
            Samples.frame(on);
            res = await DartVision.stand(video, on.box, SIDE, null);
            took = performance.now() - looked;
            if(my !== run) return;
            again = res.state !== 'ok'; doubt = res.state === 'unsure';
            if(res.state === 'moved') { hunt(); return; }
            if(res.state === 'blocked') { // somebody in front, or the phone was knocked: the search tells
                blocked = blocked || looked;
                if(performance.now() - blocked > HIDDEN) { hunt(); return; }
                known = now;
                continue;
            }
            blocked = 0;
            if(res.cal) {
                on.cal = res.cal;
                const { x, y, w, h } = on.box, xs = on.cal.map(p => p[0]), ys = on.cal.map(p => p[1]), room = 0.15 * (Math.max(...xs) - Math.min(...xs));
                // It has slid to the edge of the part that is looked at.
                if((x > 0 && Math.min(...xs) - x < room) || (y > 0 && Math.min(...ys) - y < room) || (x + w < video.videoWidth && x + w - Math.max(...xs) < room) || (y + h < video.videoHeight && y + h - Math.max(...ys) < room)) { hunt(); return; }
            }
            known = now;
            for(let i = 0; i < 40 && Online.isPending(); i++) await pause(75); // the last turn is on its way to the host
            if(my !== run) return;
            take(res, false);
        }
    }

    // Follows the board from picture to picture. What several looks agree on goes in at once.
    async function hunt() {
        const { stream, video } = on, my = ++run, began = performance.now();
        let near = on.cal, still = [], lost = 0, last = began, sharp = 0, fails = 0;
        let got = DartVision.collector(true), looks = 0, maybe = [];
        const fresh = () => { got = DartVision.collector(true); looks = 0; sharp = 0; maybe = []; };
        if(performance.now() - since > SETTLED) locked = true;
        since = Infinity;
        hunting = true; seen = [];
        while(my === run) {
            if(document.hidden) { last = performance.now(); await pause(500); continue; }
            const w = video.videoWidth, h = video.videoHeight;
            if(!w || video.readyState < 2) { await pause(50); continue; }
            if(on.size && on.size !== `${w}x${h}`) near = null; // the phone was turned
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
            near = on.cal = res && res.sure >= 0.6 ? res.cal : null;
            if(near && res.crisp) on.crisp = (on.crisp || []).concat(res.crisp).slice(-5);
            if(!near) {
                still = [];
                if(++lost === 8) { fresh(); seen = []; }
                if(!locked && now - last > IDLE) { stop(); return; }
                if(now - last < 20000) { await pause(30); continue; }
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
                if(allGone(res)) { fresh(); seen = []; pulledOut(); }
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
        on = { stream, video, crisp: on.crisp, cal: mid, box: Camera.boardBox(mid, video.videoWidth, video.videoHeight), size: on.size };
        // Darts that are still in the board keep their score.
        carry = { old: placed, oldTips: tips };
        placed = new Map(); ghosts = new Set(); tips = [];
        keepOn(++run);
    }

    // In a hand the picture may never come to rest: also there it is seen that the darts have been pulled out.
    // The network misses a dart now and then, so one alone has to be away for longer than two or three.
    let missing = 0, missingSince = 0;
    function allGone(res) {
        const mine = tips.filter(t => placed.get(t.id) && placed.get(t.id).step === step()), { CELL, GRID, HALF } = BoardMath;
        const there = (t) => {
            const x = Math.round((t.p[0] + HALF) / CELL), y = Math.round((t.p[1] + HALF) / CELL), n = Math.ceil(10 / CELL);
            for(let b = Math.max(0, y - n); b <= Math.min(GRID - 1, y + n); b++) for(let a = Math.max(0, x - n); a <= Math.min(GRID - 1, x + n); a++) if(res.heat[b * GRID + a] > 0.12) return true;
            return false;
        };
        if(!mine.length || !res.heat || res.sure < 0.7 || mine.some(there)) { missing = 0; return false; }
        if(!missing++) missingSince = performance.now();
        const sureOf = isTurnOver() && mine.length > 1;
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
    const put = (dart, m) => placed.set(dart.id, { ...m, p: dart.p, sure: dart.sure || 0.6 });
    const mark = (idx) => { const d = dartState[idx]; return { idx, val: d.val, mult: d.mult, x: d.x, y: d.y, step: step() }; };

    // The phone was put away and is pointed at the board again. In a new turn the darts are new ones.
    // In the same turn too, if all three were in: somebody else has thrown, and nobody has touched the phone.
    let recheck = false;
    function cameBack() {
        const mine = [...placed.values()].filter(p => p && p.step === step());
        if(!mine.length) { placed.clear(); tips = []; }
        recheck = mine.length === 3 && isTurnOver();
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
        // Found together: first the ones that are just what was said, so that no other takes their place.
        const spoken = (dart) => { const f = Camera.fieldOf(dart.p); return [0, 1, 2].some(i => byHand(i) && Camera.sameField(dartState[i], f)) ? 0 : 1; };
        const inTurn = [0, 1, 2].some(byHand) ? res.added.slice().sort((a, b) => spoken(a) - spoken(b)) : res.added;
        for(const dart of inTurn) {
            const f = Camera.fieldOf(dart.p);
            if(carry) { // was this one there before the phone moved?
                const o = carry.oldTips.find(t => Math.hypot(t.p[0] - dart.p[0], t.p[1] - dart.p[1]) < 12);
                if(o) { placed.set(dart.id, carry.old.get(o.id) || null); continue; }
            }
            if(first && shady(dart, [...carry.oldTips, ...res.added])) { placed.set(dart.id, null); ghosts.add(dart.id); suggest(dart); continue; }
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
            // Darts found at the start are taken as this round only if it is still empty.
            // One that the player has picked to correct stays picked: this dart goes to the first empty place.
            const picked = selectedSlot, idx = !canThrow() ? -1 : picked === null ? activeDartIndex() : isTurnOver() ? -1 : dartState.findIndex(d => !isThrown(d));
            if(idx < 0 || isThrown(dartState[idx])) { placed.set(dart.id, null); continue; }
            throwDart(idx, f.val, f.mult, f.x, f.y);
            setBy[idx] = mark(idx);
            if(picked !== null) { selectedSlot = picked; updateGameState(); }
            put(dart, mark(idx));
            heard.push(f);
        }
        // It went in as soon as it was seen; closer looks since then may have found it on the other side of a wire.
        if(!Online.eyeOnly() && canThrow() && !hasTotal()) for(const t of res.tips) {
            const was = placed.get(t.id), d = was && was.idx >= 0 && was.step === step() && dartState[was.idx], f = Camera.fieldOf(t.p);
            if(!(t.looks >= 5) || !d || was.said || d.hand || d.val !== was.val || d.mult !== was.mult || d.x !== was.x || d.y !== was.y || Camera.sameField(f, was)) continue;
            // Only when it is clearly there: to and fro over a wire would be worse than either.
            if(![0, 1, 2, 3, 4, 5, 6, 7].every(k => Camera.sameField(f, Camera.fieldOf([t.p[0] + 2 * Math.cos(k * Math.PI / 4), t.p[1] + 2 * Math.sin(k * Math.PI / 4)])))) continue;
            const picked = selectedSlot;
            throwDart(was.idx, f.val, f.mult, f.x, f.y);
            setBy[was.idx] = mark(was.idx);
            if(picked !== null) { selectedSlot = picked; updateGameState(); }
            put(t, mark(was.idx));
        }
        // Pulled out while the board was out of sight.
        const pulled = first && carry && [...carry.old.values()].some(Boolean) && !res.tips.length && (locked || isTurnOver() || !carry.oldTips.some(t => (res.weak || []).some(p => Math.hypot(p[0] - t.p[0], p[1] - t.p[1]) < 15)));
        if(first) { carry = null; hunting = false; since = performance.now(); }
        tips = res.tips;
        if(heard.length) {
            if(navigator.vibrate) navigator.vibrate(40); // caller.js says them
        }
        if(res.cleared || pulled) {
            placed.clear(); told.clear();
            if(canThrow() && dartState.some(isThrown)) manualNext();
        }
        Samples.look(res, mine()); // samples.js: which darts are in that picture
        Online.eyeChanged();
        vote();
        if(res.added.length) Likely.render(); // now that it is known where they are
    }

    // --- SEVERAL CAMERAS ---
    // In a shared game every phone may look at the board. The host gets their darts, puts each beside the one it must be,
    // and takes what they together make the most likely. What a player has said or tapped stays.
    let setBy = []; // slot -> what a camera last put there
    const eyes = new Map(); // device -> { step, tips: [{ id, p, sure, idx }] }
    // The darts of this turn that this camera sees.
    const mine = () => !on ? [] : [...placed].filter(([, m]) => m && m.step === step() && m.p).map(([id, m]) => ({ id: String(id), idx: m.idx, p: m.p, sure: m.sure }));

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
                idx = selectedSlot === null ? activeDartIndex() : isTurnOver() ? -1 : dartState.findIndex(d => !isThrown(d)); // one that is picked to correct is not taken by it
                if(idx < 0 || isThrown(dartState[idx])) continue;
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

    return { renew, moved, start, stop, release, swap, toggleEar, said, readings, look, mine, forget: (dev) => eyes.delete(dev), // What the camera sees, for the picture on the screen (camera.js).
        get eye() {
            if(!on) return null;
            const name = (t) => { const p = placed.get(t.id), d = p && p.step === step() && !hasTotal() && isThrown(dartState[p.idx]) ? dartState[p.idx] : Camera.fieldOf(t.p); return Camera.label(d); };
            return { video: on.video, cal: on.cal, tips: (hunting && seen.length ? seen.map(t => tips.find(o => apart(o, t) < 12) || t) : tips.filter((t, i) => !ghosts.has(t.id) && !(placed.get(t.id) && tips.findIndex(o => placed.get(o.id) === placed.get(t.id)) < i))).map(t => ({ p: t.p, name: name(t) })), still: !hunting, crisp: on.crisp && on.crisp.length ? on.crisp.slice().sort((a, b) => a - b)[on.crisp.length >> 1] : 0, blurred: !!on.crisp && on.crisp.length >= 3 && Math.max(...on.crisp) < 0.12, size: on.cal ? Math.hypot(on.cal[0][0] - on.cal[2][0], on.cal[0][1] - on.cal[2][1]) + Math.hypot(on.cal[1][0] - on.cal[3][0], on.cal[1][1] - on.cal[3][1]) : 0 };
        },
        get state() { return { on: !!on, ear, tips, hunting, locked, stirred: performance.now() - stirred < 5000 }; } };
})();
