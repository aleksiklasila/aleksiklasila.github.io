// The phone on a stand: every dart is scored as it lands, and pulling the darts out ends the turn.
// The board is watched all the time for movement, which is cheap. Only when something new has come
// to rest on it, the network looks what it is (standStep in vision-worker.js).
const Stand = (() => {
    const SMALL = 128, BLOCK = 8, SIDE = 1100, SOUND_KEY = 'darts_pro_cam_mute';
    let on = null; // { stream, video, box, cal }
    let run = 0, text = '', mute = false, tips = [];
    let placed = new Map(); // dart on the real board -> what was put into the turn for it
    let carry = null; // the darts from before the phone moved

    async function start(stream, video, cal) {
        stop();
        const my = ++run;
        try { mute = !!localStorage.getItem(SOUND_KEY); } catch(e) {}
        on = { stream, video, cal, box: Camera.boardBox(cal, video.videoWidth, video.videoHeight), size: `${video.videoWidth}x${video.videoHeight}` };
        stream.getVideoTracks()[0].addEventListener('ended', () => { if(my === run) { stop(); toast('The camera stopped.'); } });
        placed.clear(); tips = []; carry = null;
        text = 'Looking at the board…';
        bar();
        byId('btn-cam').classList.add('live');
        try { await watch(my); }
        catch(e) { console.error(e); if(my === run) { stop(); toast('The camera scorer stopped.'); } }
    }

    function stop() {
        run++;
        if(!on) return;
        on.stream.getTracks().forEach(t => t.stop());
        on.video.srcObject = null;
        on = null;
        byId('btn-cam').classList.remove('live');
        byId('stand-bar').style.display = 'none';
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
        take(res, true);
        while(my === run) {
            await pause(document.hidden ? 500 : 45);
            if(my !== run) return;
            const { video } = on;
            if(video.readyState < 2) continue;
            if(on.size !== `${video.videoWidth}x${video.videoHeight}`) { reopen(); return; }
            const now = glance();
            view();
            const moved = last ? differs(now, last) : 99;
            last = now;
            const limit = Math.max(5, noise * 2.2);
            if(moved < limit) { calm++; noise += (moved - noise) * 0.05; }
            else { calm = 0; noise = Math.min(noise * 1.01, 12); continue; }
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
        say('Finding the board again…');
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
                if(++tries > 15) say('The board is not in view.');
                await pause(tries > 40 ? 600 : 60);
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
            // Darts found at the start are taken as this round only if it is still empty.
            const idx = canThrow() && !isOpen('camera-modal') ? activeDartIndex() : -1;
            if(idx < 0 || isThrown(dartState[idx])) { placed.set(dart.id, null); continue; }
            throwDart(idx, f.val, f.mult, f.x, f.y);
            placed.set(dart.id, { idx, val: f.val, mult: f.mult });
            heard.push(f);
        }
        // Pulled out while the board was out of sight.
        const pulled = first && carry && [...carry.old.values()].some(Boolean) && !res.tips.length;
        if(first) carry = null;
        tips = res.tips;
        if(heard.length) {
            const over = isTurnOver();
            speak(heard.map(spoken).join(', ') + (over && dartState.every(isThrown) ? `. ${byId('turn-total').textContent}` : ''));
            if(navigator.vibrate) navigator.vibrate(40);
        }
        if(res.cleared || pulled) {
            placed.clear();
            if(canThrow() && dartState.some(isThrown)) manualNext();
            say('Ready for the next darts.');
        } else if(res.state === 'unsure') say('Something new on the board, looking…');
        else if(tips.length) say(isTurnOver() ? 'Pull the darts out to end the turn.' : `${tips.length} on the board.`);
        else say('Ready. Throw!');
    }

    const spoken = (d) => !d.val ? 'miss' : d.val === 50 ? 'bull' : `${['', '', 'double ', 'triple '][d.mult] || ''}${d.val}`;

    function speak(words) {
        if(mute || !window.speechSynthesis) return;
        const u = new SpeechSynthesisUtterance(words);
        u.lang = 'en-GB'; u.rate = 1.15;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
    }

    function toggleSound() {
        mute = !mute;
        store(SOUND_KEY, mute ? '1' : '');
        if(mute && window.speechSynthesis) speechSynthesis.cancel();
        bar();
    }

    function say(t) {
        if(t === text) return;
        text = t;
        const el = byId('stand-text');
        if(el) el.textContent = t;
    }

    function bar() {
        const el = byId('stand-bar');
        el.style.display = 'flex';
        el.innerHTML = `<canvas id="stand-view" width="168" height="168"></canvas><span id="stand-text"></span>
            <button type="button" onclick="Stand.toggleSound()">${mute ? 'Sound off' : 'Sound on'}</button><button type="button" onclick="Stand.stop()">Stop</button>`;
        byId('stand-text').textContent = text;
    }

    function view() {
        const c = byId('stand-view');
        if(!c || !on) return;
        const ctx = c.getContext('2d'), { box, video, cal } = on, k = c.width / Math.max(box.w, box.h);
        ctx.drawImage(video, box.x, box.y, box.w, box.h, 0, 0, box.w * k, box.h * k);
        const m = BoardMath.fit(BoardMath.CAL, cal);
        tips.forEach(t => {
            const [x, y] = BoardMath.at(m, t.p);
            ctx.beginPath(); ctx.arc((x - box.x) * k, (y - box.y) * k, 6, 0, 7);
            ctx.lineWidth = 3; ctx.strokeStyle = '#ff4081'; ctx.stroke();
        });
    }

    return { start, stop, toggleSound, get state() { return { on: !!on, text, tips }; } };
})();
