// The camera scores the darts as they are seen, whether the phone is in a hand or on a stand.
// In a hand, or before the phone has been let go, the board is followed from picture to picture and every
// dart goes in as soon as it is sure (hunt). Once the picture stays still, the board is watched for movement,
// which is cheap; only when something new has come to rest on it, the network looks what it is
// (standStep in vision-worker.js), and pulling the darts out ends the turn (watch).
const Stand = (() => {
    const SMALL = 128, BLOCK = 8, SIDE = 1100, STILL = 700, AWAY = 4000, IDLE = 180000, SETTLED = 15000, RESTLESS = 1200, EAR_KEY = 'darts_pro_stand_ear';
    let on = null; // { stream, video, box, cal }
    let run = 0, ear = false, tips = [];
    let greeted = false, hunting = false, locked = false, since = Infinity, seen = []; // locked: it has been so still for so long that it is on a stand
    let placed = new Map(); // dart on the real board -> what was put into the turn for it
    let carry = null; // the darts from before the phone moved
    let ghosts = new Set(); // what looked like a dart but was not
    let told = new Map(); // slot -> when a dart was put into it by voice; the camera may still find it
    let missing = false; // it was said aloud that the board is not in view
    let stirred = 0; // when something last moved at the board
    let ask = null; // a dart so close to a wire that it is asked about: { idx, is, other, step }

    function start(stream, video) {
        stop();
        ++run;
        try { const v = localStorage.getItem(EAR_KEY); ear = v ? v === '1' : Voice.canHear(); } catch(e) {}
        if(ear) Voice.prepare();
        on = { stream, video, cal: null };
        stream.getVideoTracks()[0].addEventListener('ended', () => { if(on && on.stream === stream) { stop(); comeBack(); } });
        placed.clear(); told.clear(); tips = []; carry = null; ask = null; missing = locked = recheck = greeted = false; since = Infinity;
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

    // A phone call or another app has taken the camera: go on by itself once the page is on the screen again.
    function comeBack() {
        const at = run, go = () => {
            if(document.hidden) return;
            document.removeEventListener('visibilitychange', go);
            if(at === run) Camera.open();
        };
        document.addEventListener('visibilitychange', go);
        go();
    }

    function stop() {
        run++;
        if(!on) return;
        on.stream.getTracks().forEach(t => t.stop());
        on.video.srcObject = null;
        on = null; ask = null;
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
        let last = null, known = null, calm = 0, noise = 4, looked = 0, blocked = 0, again = false, rough = 0;
        let res = await DartVision.stand(on.video, on.box, SIDE, on.cal);
        if(my !== run) return;
        if(res.state !== 'ok') { hunt(); return; }
        known = glance();
        if(missing || (!greeted && !res.tips.length)) Caller.ready(); // whoever is at the line cannot see the screen
        missing = false; greeted = true;
        take(res, true);
        while(my === run) {
            await pause(document.hidden ? 500 : 45);
            if(my !== run) return;
            const { video } = on;
            if(video.readyState < 2) continue;
            if(on.size !== `${video.videoWidth}x${video.videoHeight}`) { hunt(); return; }
            const now = glance();
            const moved = last ? differs(now, last) : 99;
            last = now;
            const limit = Math.max(5, noise * 2.2);
            if(moved < limit) { calm++; noise += (moved - noise) * 0.05; }
            else {
                calm = 0; stirred = performance.now(); noise = Math.min(noise * 1.01, 12);
                if(!rough) rough = stirred;
                if(!locked && stirred - rough > RESTLESS) { hunt(); return; } // it is in a hand after all
                continue;
            }
            if(calm < 2) continue;
            rough = 0;
            const since = performance.now() - looked;
            // A look at nothing new now and then keeps up with the light.
            if(!(differs(now, known) > limit && since > 60) && !(again && since > 250) && since < 5000) continue;
            looked = performance.now();
            res = await DartVision.stand(video, on.box, SIDE, null);
            if(my !== run) return;
            again = res.state !== 'ok';
            if(res.state === 'moved') { hunt(); return; }
            if(res.state === 'blocked') { // somebody in front, or the phone was knocked: the search tells
                if(++blocked > 2) { hunt(); return; }
                known = now;
                continue;
            }
            blocked = 0;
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
                if(locked && lost === 16) { missing = true; Caller.lost(); }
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
                const read = got.read();
                seen = read.tips;
                maybe = settleTips(read, maybe);
                if(looks >= 25) got = DartVision.collector(true), looks = 0; // so that a new dart does not drown in old pictures
            }
            // Let go: the picture has stayed the same for a while.
            const size = Math.hypot(near[0][0] - near[2][0], near[0][1] - near[2][1]);
            if(!still.length || near.some((p, i) => Math.hypot(p[0] - still[0].cal[i][0], p[1] - still[0].cal[i][1]) > 0.025 * size)) still = [];
            still.push({ cal: near, at: now });
            const open = maybe.some(t => !tips.some(o => apart(o, t) < 12)); // a dart is just being made sure of
            if(still.length >= 3 && now - still[0].at >= (open ? 4 * STILL : STILL)) break;
            await pause(isTurnOver() && !recheck && !open ? 250 : 15);
        }
        if(my !== run) return;
        const mid = near.map((_, i) => [0, 1].map(k => still.map(s => s.cal[i][k]).sort((a, b) => a - b)[still.length >> 1]));
        on = { stream, video, crisp: on.crisp, cal: mid, box: Camera.boardBox(mid, video.videoWidth, video.videoHeight), size: on.size };
        // Darts that are still in the board keep their score.
        carry = { old: placed, oldTips: tips };
        placed = new Map(); ghosts = new Set(); tips = [];
        keepOn(++run);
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
            if(d && t.sure >= 0.6 && canThrow() && !hasTotal() && d.val === was.val && d.mult === was.mult && d.x === was.x && d.y === was.y && !was.said && !Camera.sameField(t.f, was)) {
                throwDart(was.idx, t.f.val, t.f.mult, t.f.x, t.f.y);
                placed.set(o.id, mark(was.idx));
                o.p = t.p;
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
            // One that was said or tapped before the camera found it.
            const known = [...placed.values()].filter(p => p && p.step === step()).map(p => p.idx);
            const like = (d) => Camera.sameField(d, f) ? 0 : d.val === f.val ? 1 : near(f, d, Infinity) ? 2 : 3;
            const same = [0, 1, 2].filter(i => byHand(i) && !known.includes(i) && near(f, dartState[i], performance.now() - (told.get(i) || -Infinity)))
                .sort((a, b) => like(dartState[a]) - like(dartState[b]))[0];
            if(same !== undefined) {
                const d = dartState[same];
                told.delete(same);
                placed.set(dart.id, { ...mark(same), said: true }); // what a player said is not changed by another look
                if(d.x === undefined && d.val === f.val && d.mult === f.mult) { Object.assign(d, { x: Math.round(f.x), y: Math.round(f.y) }); afterDartsChanged(); }
                continue;
            }
            // Darts found at the start are taken as this round only if it is still empty.
            // One that the player has picked to correct stays picked: this dart goes to the first empty place.
            const picked = selectedSlot, idx = !canThrow() ? -1 : picked === null ? activeDartIndex() : isTurnOver() ? -1 : dartState.findIndex(d => !isThrown(d));
            if(idx < 0 || isThrown(dartState[idx])) { placed.set(dart.id, null); continue; }
            throwDart(idx, f.val, f.mult, f.x, f.y);
            if(picked !== null) { selectedSlot = picked; updateGameState(); }
            doubt(idx, f, dart.sure);
            placed.set(dart.id, mark(idx));
            heard.push(f);
        }
        // Pulled out while the board was out of sight.
        const pulled = first && carry && (locked || isTurnOver()) && [...carry.old.values()].some(Boolean) && !res.tips.length;
        if(first) { carry = null; hunting = false; since = performance.now(); }
        tips = res.tips;
        if(heard.length) {
            if(navigator.vibrate) navigator.vibrate(40); // caller.js says them
        }
        if(res.cleared || pulled) {
            placed.clear(); told.clear(); ask = null;
            if(canThrow() && dartState.some(isThrown)) manualNext();
        }
    }

    // --- THE CAMERA AND THE VOICE TOGETHER ---
    const byHand = (i) => canThrow() && !hasTotal() && isThrown(dartState[i]) && dartState[i].val;

    // The same dart, if it is about where it was said to be, or found right after it was said.
    function near(f, d, ago) {
        if(ago < 4000) return true;
        return [0, 6, 12, 20].some(r => [0, 1, 2, 3, 4, 5, 6, 7].some(k => { const g = fieldAt(f.x + r * Math.sin(k * Math.PI / 4), f.y + r * Math.cos(k * Math.PI / 4)); return g.val === d.val && g.mult === d.mult; }));
    }

    // Slots that were filled or changed by voice.
    function said(slots) {
        if(!on) return;
        if(ask && slots.includes(ask.idx)) ask = null;
        const known = [...placed.values()].filter(p => p && p.step === step()).map(p => p.idx);
        slots.forEach(i => { if(!known.includes(i) && dartState[i].val) told.set(i, performance.now()); });
        // Three misses leave nothing to pull out.
        const at = step(), darts = JSON.stringify(dartState);
        if(isTurnOver() && !tips.length) setTimeout(() => {
            if(on && !tips.length && canThrow() && at === step() && darts === JSON.stringify(dartState)) manualNext();
        }, 4000);
    }

    // A dart within a hair of a wire, or one that the network is not sure of: what else could it be?
    function doubt(idx, f, sure) {
        ask = null;
        const other = Camera.offerOther(idx, f, sure);
        if(other) ask = { idx, is: { val: f.val, mult: f.mult }, other, step: step() };
    }

    // yes: it is what the camera took it for.
    function settle(yes) {
        const a = ask;
        ask = null;
        if(!a) return;
        dropInstead([a.idx]);
        const d = dartState[a.idx];
        if(yes || !canThrow() || a.step !== step() || hasTotal() || d.val !== a.is.val || d.mult !== a.is.mult) return;
        throwDart(a.idx, a.other.val, a.other.mult, d.x, d.y);
    }

    // The microphone stays open, for whoever wants to say or correct a score.
    function toggleEar() {
        ear = !ear;
        store(EAR_KEY, ear ? '1' : '0');
        if(ear) Voice.prepare(); else Voice.handsOff();
    }

    return { renew, start, stop, toggleEar, said, settle, // What the camera sees, for the picture on the screen (camera.js).
        get eye() {
            if(!on) return null;
            const name = (t) => { const p = placed.get(t.id), d = p && p.step === step() && !hasTotal() && isThrown(dartState[p.idx]) ? dartState[p.idx] : Camera.fieldOf(t.p); return Camera.label(d); };
            return { video: on.video, cal: on.cal, tips: (hunting && seen.length ? seen.map(t => tips.find(o => apart(o, t) < 12) || t) : tips.filter((t, i) => !ghosts.has(t.id) && !(placed.get(t.id) && tips.findIndex(o => placed.get(o.id) === placed.get(t.id)) < i))).map(t => ({ p: t.p, name: name(t) })), still: !hunting, blurred: !!on.crisp && on.crisp.length >= 3 && Math.max(...on.crisp) < 0.12, size: on.cal ? Math.hypot(on.cal[0][0] - on.cal[2][0], on.cal[0][1] - on.cal[2][1]) + Math.hypot(on.cal[1][0] - on.cal[3][0], on.cal[1][1] - on.cal[3][1]) : 0 };
        },
        get state() { return { on: !!on, ear, tips, hunting, locked, stirred: performance.now() - stirred < 5000, ask: on ? ask : null }; } };
})();
