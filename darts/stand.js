// The phone on a stand: every dart is scored as it lands, and pulling the darts out ends the turn.
// The board is watched all the time for movement, which is cheap. Only when something new has come
// to rest on it, the network looks what it is (standStep in vision-worker.js).
const Stand = (() => {
    const SMALL = 128, BLOCK = 8, SIDE = 1100, EAR_KEY = 'darts_pro_stand_ear';
    let on = null; // { stream, video, box, cal }
    let run = 0, text = '', ear = false, tips = [];
    let placed = new Map(); // dart on the real board -> what was put into the turn for it
    let carry = null; // the darts from before the phone moved
    let told = new Map(); // slot -> when a dart was put into it by voice; the camera may still find it
    let missing = false; // it was said aloud that the board is not in view
    let stirred = 0; // when something last moved at the board
    let ask = null; // a dart so close to a wire that it is asked about: { idx, is, other, step }
    const T = (en, fi) => Caller.lang === 'en' ? en : fi;

    async function start(stream, video, cal) {
        stop();
        const my = ++run;
        try { const v = localStorage.getItem(EAR_KEY); ear = v ? v === '1' : Voice.canHear(); } catch(e) {}
        if(ear) Voice.prepare();
        on = { stream, video, cal, box: Camera.boardBox(cal, video.videoWidth, video.videoHeight), size: `${video.videoWidth}x${video.videoHeight}` };
        stream.getVideoTracks()[0].addEventListener('ended', () => { if(my === run) { stop(); comeBack(); } });
        placed.clear(); told.clear(); tips = []; carry = null; ask = null; missing = false;
        text = '';
        bar();
        Caller.render();
        byId('btn-cam').classList.add('live');
        try { await watch(my); }
        catch(e) { console.error(e); if(my === run) { stop(); toast(T('The camera scorer stopped.', 'Kameran pistelasku pysähtyi.')); } }
    }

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
        byId('stand-bar').style.display = 'none';
        Caller.render();
    }

    // The board in 16x16 blocks of brightness; much of the camera's noise evens out in them.
    const small = document.createElement('canvas');
    small.width = small.height = SMALL;
    function glance() {
        const ctx = small.getContext('2d', { willReadFrequently: true }), { box, video } = on, n = SMALL / BLOCK;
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
        let last = null, known = null, calm = 0, noise = 4, looked = 0, blocked = 0, again = false;
        let res = await DartVision.stand(on.video, on.box, SIDE, on.cal);
        if(my !== run) return;
        if(res.state !== 'ok') { reopen(); return; }
        known = glance();
        if(missing || (!res.tips.length && !carry)) Caller.ready(); // whoever is at the line cannot see the screen
        missing = false;
        take(res, true);
        while(my === run) {
            await pause(document.hidden ? 500 : 45);
            if(my !== run) return;
            const { video } = on;
            if(video.readyState < 2) continue;
            if(on.size !== `${video.videoWidth}x${video.videoHeight}`) { reopen(); return; }
            const now = glance();
            if(ear) Voice.offer();
            const moved = last ? differs(now, last) : 99;
            last = now;
            const limit = Math.max(5, noise * 2.2);
            if(moved < limit) { calm++; noise += (moved - noise) * 0.05; }
            else { calm = 0; stirred = performance.now(); noise = Math.min(noise * 1.01, 12); continue; }
            if(calm < 2) continue;
            const since = performance.now() - looked;
            // A look at nothing new now and then keeps up with the light.
            if(!(differs(now, known) > limit && since > 60) && !(again && since > 250) && since < 5000) continue;
            looked = performance.now();
            res = await DartVision.stand(video, on.box, SIDE, null);
            if(my !== run) return;
            again = res.state !== 'ok';
            if(res.state === 'moved') { reopen(); return; }
            if(res.state === 'blocked') { // somebody in front, or the phone was knocked: the search tells
                if(++blocked > 2) { reopen(); return; }
                known = now;
                continue;
            }
            blocked = 0;
            known = now;
            take(res, false);
        }
    }

    // The phone or the picture has moved: find the board again, then go on by itself.
    function reopen() {
        const { stream, video } = on;
        const my = ++run;
        say(T('Finding the board again…', 'Etsitään taulua uudelleen…'));
        (async () => {
            let near = on.size === `${video.videoWidth}x${video.videoHeight}` ? on.cal : null, still = -1, tries = 0; // it is mostly not far
            while(my === run) {
                const w = video.videoWidth, h = video.videoHeight;
                let res = null;
                try { res = await DartVision.look(video, { x: 0, y: 0, w, h }, 1600, near, true); } catch(e) { console.error(e); await pause(500); }
                if(my !== run) return;
                const cal = res && res.sure >= 0.6 ? res.cal : null, size = cal && Math.hypot(cal[0][0] - cal[2][0], cal[0][1] - cal[2][1]);
                still = cal && near && cal.every((p, i) => Math.hypot(p[0] - near[i][0], p[1] - near[i][1]) < 0.025 * size) ? still + 1 : 0;
                near = cal;
                if(still >= 2) break;
                if(++tries === 16) { missing = true; Caller.lost(); }
                if(tries > 15) say(T('The board is not in view.', 'Taulu ei näy.'));
                await pause(tries > 40 && !cal ? 600 : 60);
            }
            if(my !== run) return;
            // Same stream, new place. Darts that are still in the board keep their score.
            on = { stream, video, cal: near, box: Camera.boardBox(near, video.videoWidth, video.videoHeight), size: `${video.videoWidth}x${video.videoHeight}` };
            carry = { old: placed, oldTips: tips };
            placed = new Map(); tips = [];
            const mine = ++run;
            watch(mine).catch(e => { console.error(e); if(mine === run) stop(); });
        })();
    }

    function take(res, first) {
        const heard = [];
        for(const dart of res.added) {
            const f = Camera.fieldOf(dart.p);
            if(carry) { // was this one there before the phone moved?
                const o = carry.oldTips.find(t => Math.hypot(t.p[0] - dart.p[0], t.p[1] - dart.p[1]) < 12);
                if(o) { placed.set(dart.id, carry.old.get(o.id) || null); continue; }
            }
            // One that was called out before the camera found it.
            const same = [...told].find(([i, at]) => thrownBySaying(i) && near(f, dartState[i], performance.now() - at));
            if(same) {
                const d = dartState[same[0]];
                told.delete(same[0]);
                placed.set(dart.id, { idx: same[0], val: d.val, mult: d.mult });
                if(d.val === f.val && d.mult === f.mult) { Object.assign(d, { x: Math.round(f.x), y: Math.round(f.y) }); afterDartsChanged(); }
                continue;
            }
            // Darts found at the start are taken as this round only if it is still empty.
            const idx = canThrow() && !isOpen('camera-modal') ? activeDartIndex() : -1;
            if(idx < 0 || isThrown(dartState[idx])) { placed.set(dart.id, null); continue; }
            throwDart(idx, f.val, f.mult, f.x, f.y);
            doubt(idx, f, dart.sure);
            placed.set(dart.id, { idx, val: f.val, mult: f.mult });
            heard.push(f);
        }
        // Pulled out while the board was out of sight.
        const pulled = first && carry && [...carry.old.values()].some(Boolean) && !res.tips.length;
        if(first) carry = null;
        tips = res.tips;
        if(heard.length) {
            if(navigator.vibrate) navigator.vibrate(40); // caller.js says them
        }
        if(res.cleared || pulled) {
            placed.clear(); told.clear(); ask = null;
            if(canThrow() && dartState.some(isThrown)) manualNext();
        }
        say('');
    }

    // --- THE CAMERA AND THE VOICE TOGETHER ---
    const thrownBySaying = (i) => canThrow() && !hasTotal() && isThrown(dartState[i]) && dartState[i].val && dartState[i].x === undefined;

    // The same dart, if it is about where it was said to be, or found right after it was said.
    function near(f, d, ago) {
        if(ago < 4000) return true;
        return [0, 6, 12, 20].some(r => [0, 1, 2, 3, 4, 5, 6, 7].some(k => { const g = fieldAt(f.x + r * Math.sin(k * Math.PI / 4), f.y + r * Math.cos(k * Math.PI / 4)); return g.val === d.val && g.mult === d.mult; }));
    }

    // Slots that were filled or changed by voice.
    function said(slots) {
        if(!on) return;
        if(ask && slots.includes(ask.idx)) ask = null;
        const known = [...placed.values()].filter(Boolean).map(p => p.idx);
        slots.forEach(i => { if(!known.includes(i) && dartState[i].val) told.set(i, performance.now()); });
        // Three misses leave nothing to pull out.
        const step = `${currentGameId}:${gameRev}`, darts = JSON.stringify(dartState);
        if(isTurnOver() && !tips.length) setTimeout(() => {
            if(on && !tips.length && canThrow() && step === `${currentGameId}:${gameRev}` && darts === JSON.stringify(dartState)) manualNext();
        }, 4000);
    }

    // A dart within a hair of a wire, or one that the network is not sure of: what else could it be?
    function doubt(idx, f, sure) {
        ask = null;
        const reach = sure !== undefined && sure < 0.4 ? 4 : 1.2;
        let other = null;
        for(let r = 0.4; r < reach + 0.1 && !other; r += 0.4) for(let k = 0; k < 16 && !other; k++) {
            const g = fieldAt(f.x + r * Math.sin(k * Math.PI / 8), f.y + r * Math.cos(k * Math.PI / 8));
            if(g.val !== f.val || g.mult !== f.mult) other = g;
        }
        if(other) ask = { idx, is: { val: f.val, mult: f.mult }, other, step: `${currentGameId}:${gameRev}` };
        if(other) offerInstead([dartState, dartState.map((d, i) => i === idx ? { val: other.val, mult: other.mult, missed: !other.val, x: d.x, y: d.y } : d)]);
    }

    // yes: it is what the camera took it for.
    function settle(yes) {
        const a = ask;
        ask = null;
        if(!a) return;
        dropInstead([a.idx]);
        const d = dartState[a.idx];
        if(yes || !canThrow() || a.step !== `${currentGameId}:${gameRev}` || hasTotal() || d.val !== a.is.val || d.mult !== a.is.mult) return;
        throwDart(a.idx, a.other.val, a.other.mult, d.x, d.y);
    }

    // The microphone stays open, for whoever wants to say or correct a score.
    function toggleEar() {
        ear = !ear;
        store(EAR_KEY, ear ? '1' : '0');
        if(ear) Voice.prepare(); else Voice.handsOff();
    }

    function say(t) {
        if(t === text) return;
        text = t;
        bar();
    }

    // Something is on the screen only when the board is lost.
    function bar() {
        const el = byId('stand-bar');
        el.style.display = on && text ? 'flex' : 'none';
        el.textContent = text;
        renderDarts(); // the board has moved a little
    }

    return { start, stop, toggleEar, said, settle, get state() { return { on: !!on, ear, text, tips, stirred: performance.now() - stirred < 5000, ask: on ? ask : null }; } };
})();
