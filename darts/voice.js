// Say the round the way you would say it to a friend: "kakskyt, vitonen ja ykkönen", "satanelkyt",
// "ei vaan toka oli tupla kuus", "kumoa".
// Speech becomes text with a neural network on the device itself (speech/), or with the browser's own
// recognition until that has been downloaded. speech-intent.js finds out what the text means for the game.
const Voice = (() => {
    const RATE = 16000, MB = 442, MAX = 15, LONG = 7; // seconds
    const APPLY = 0.6; // how sure the reading must be to go in by itself
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canRun = !!(window.Worker && window.caches && window.AudioWorkletNode && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const saved = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };

    let parts = null; // the darts behind a round that went in as a sum
    let status = '', found = [], step = '', before = null, heardIn = null;
    let back = null, busyBack = false; // the round that was just ended, while it is being put right
    let session = null; // what is listening now: {stop, cancel, level}

    // Two or three words at most: whoever reads this is holding darts.
    const T = {
        none: 'En ymmärtänyt', silent: 'En kuullut mitään', hint: 'Sano ”kakskyt, vitonen, ykkönen”', starting: 'Mikrofoni käynnistyy…', blocked: 'Salli mikrofoni selaimen asetuksissa', net: 'Selain ei tunnista puhetta', other: 'Ei onnistunut', lang: 'Ei toimi tällä laitteella',
        get: `Lataa puheentunnistus (${MB} Mt)`, loading: 'Ladataan', ready: 'Mikrofoni valmis', failed: 'Lataus keskeytyi',
        undone: 'Kumottu', empty: 'Heitä ensin', typed: 'Sano koko kierros', fixed: 'Korjattu'
    };
    const say = (key) => T[key];
    const quoted = (texts) => texts && texts.length && texts[0].text.replace(/^[\s.,]+/, '') ? `”${texts[0].text.replace(/^[\s.,]+/, '')}”` : '';
    const KNOWS = 'darts_pro_voice_used'; // somebody has got a score in by voice here
    let words = ''; // what has been heard so far
    const now = () => `${currentGameId}:${gameRev}`;

    // --- THE NETWORK ---
    const Net = (() => {
        const TRIES = 'darts_pro_voice_tries';
        let worker = null, state = saved('darts_pro_voice_net') ? 'saved' : 'none', share = 0, count = 0, slow = false, late = false; // none, saved, loading, ready
        const waiting = new Map();

        function start() {
            if(worker) return;
            if(state === 'none' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
            const known = state === 'saved';
            state = 'loading';
            // Several cores may be too much for a phone, which may even close the page: after two starts that came to nothing it is one core.
            const tries = Number(saved(TRIES)) || 0;
            if(window.crossOriginIsolated && tries < 2) {
                store(TRIES, tries + 1);
                window.addEventListener('pagehide', () => { if(state === 'loading') store(TRIES, tries); }); // left by choice, not closed by the phone
            }
            worker = new Worker(`speech/worker.js?v=16${tries < 2 ? '' : '&one'}`);
            worker.onmessage = ({ data }) => {
                if(data.is === 'progress') { share = data.share; if(!known) render(); }
                else if(data.is === 'downloaded') store('darts_pro_voice_net', '1');
                else if(data.is === 'ready') {
                    if(tries < 2) store(TRIES, 0);
                    state = 'ready'; slow = data.provider !== 'webgpu'; late = slow && !(data.threads > 2);
                    if(slow && !window.crossOriginIsolated && navigator.serviceWorker) navigator.serviceWorker.register('isolate.js').catch(() => {}); // faster from the next visit on
                    if(!known) toast(say('ready'), 4000);
                    render();
                } else if(data.is === 'heard') { const w = waiting.get(data.id); waiting.delete(data.id); if(w) w.ok(data.texts); }
                else if(data.is === 'failed') fail(data.error, known);
            };
            worker.onerror = (e) => { e.preventDefault(); fail(e.message, known); };
            worker.postMessage({ do: 'load', fetch: !known });
        }

        function fail(error, known) {
            console.warn('Speech network:', error);
            const loaded = state === 'ready';
            if(window.crossOriginIsolated && error !== 'gone' && (loaded || known)) store(TRIES, 2);
            if(worker) worker.terminate();
            worker = null;
            const gone = error === 'gone';
            if(gone) try { localStorage.removeItem('darts_pro_voice_net'); } catch(e) {}
            state = !gone && (loaded || known) ? 'saved' : 'none';
            if(!loaded && !gone) toast(say(known ? 'other' : 'failed'), 5000);
            [...waiting.values()].forEach(w => w.fail(new Error(error)));
            waiting.clear();
            render();
        }

        function hear(audio, before, again = false) {
            start();
            return new Promise((ok, fail) => {
                const id = ++count;
                waiting.set(id, { ok, fail });
                worker.postMessage({ do: 'hear', id, audio, before, again, likely: SpeechIntent.likely(situation()) }, [audio.buffer]);
            });
        }

        function which(audio, words, least) {
            return new Promise((ok, fail) => {
                const id = ++count;
                waiting.set(id, { ok, fail });
                worker.postMessage({ do: 'which', id, audio, words, least }, [audio.buffer]);
            });
        }

        function guess(audio, round) {
            return new Promise((ok, fail) => {
                const id = ++count;
                waiting.set(id, { ok, fail });
                worker.postMessage({ do: 'guess', id, audio, round }, [audio.buffer]);
            });
        }

        return { start, hear, which, guess, get slow() { return slow; }, get late() { return late; }, get state() { return state; }, get share() { return share; }, usable: () => state === 'saved' || state === 'ready' || (state === 'loading' && !!saved('darts_pro_voice_net')) };
    })();

    // --- LISTENING WITH THE NETWORK ---
    const TAP = URL.createObjectURL(new Blob([`registerProcessor('tap', class extends AudioWorkletProcessor {
        constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; }
        process(inputs) {
            const x = inputs[0][0];
            if(x) for(let i = 0; i < x.length; i++) {
                this.buf[this.n++] = x[i];
                if(this.n === 1024) { this.port.postMessage(this.buf.slice()); this.n = 0; }
            }
            return true;
        }
    })`], { type: 'text/javascript' }));

    // Tells speech from the noise of the room by loudness: {speech: any so far, from, to: samples, quiet: seconds since}
    function speechMeter() {
        const levels = [], m = { speech: false, from: 0, to: 0, quiet: 0, level: 0 };
        let at = 0, peak = 0, loud = 0;
        m.add = (chunk) => {
            let sum = 0;
            for(const v of chunk) sum += v * v;
            const rms = Math.sqrt(sum / chunk.length), dt = chunk.length / RATE;
            levels.push(rms);
            if(levels.length > 60) levels.shift(); // about four seconds
            const floor = Math.max(0.0008, Math.min(0.012, ...levels)) , start = Math.max(0.005, floor * 3);
            peak = Math.max(peak * 0.995, rms);
            const on = rms > (m.speech ? Math.max(start * 0.7, peak * 0.1) : start);
            m.level = Math.min(1, rms * 8);
            if(on) {
                loud += dt;
                if(!m.speech && loud < dt * 1.5) m.from = at;
                if(loud > 0.12) m.speech = true;
                m.to = at + chunk.length; m.quiet = 0;
            } else { m.quiet += dt; if(!m.speech) loud = 0; }
            at += chunk.length;
        };
        return m;
    }

    let soon = -Infinity; // when something went in after a very short silence: more may be coming
    let earlier = null; // the last round that was understood, up to four seconds of it

    // --- THE MICROPHONE THAT STAYS OPEN ---
    // With the phone on a stand (stand.js) nobody taps anything: what is said is weighed against what the camera sees.
    // It is deaf while the caller speaks. What is said while the network is thinking waits in kept.
    let open = null; // { stream, ctx, take, kept }
    async function capture(take) {
        const mic = { stream: null, ctx: null, take, kept: [], close() {
            mic.closed = true;
            if(mic.stream) mic.stream.getTracks().forEach(t => t.stop());
            if(mic.ctx && mic.ctx.state !== 'closed') mic.ctx.close().catch(() => {});
        } };
        try {
            mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
            mic.ctx = new AudioContext({ sampleRate: RATE });
            await mic.ctx.audioWorklet.addModule(TAP);
            const tap = new AudioWorkletNode(mic.ctx, 'tap', { numberOfOutputs: 0 });
            tap.port.onmessage = ({ data }) => {
                if(mic.take) { mic.take(data); return; }
                mic.kept.push(data);
                if(mic.kept.length > 80) mic.kept.shift(); // about five seconds
            };
            mic.ctx.createMediaStreamSource(mic.stream).connect(tap);
            await mic.ctx.resume();
            return mic;
        } catch(e) { mic.close(); throw e; }
    }

    let opening = false, refused = false;
    // Called all the time while the phone is on a stand; does nothing when it is listening already.
    async function offer() {
        if(session || opening || refused || !canRun || Net.state !== 'ready' || Net.late || !(canThrow() || ended()) || document.hidden) return;
        if(open && open.stream.getAudioTracks()[0].readyState !== 'live') handsOff();
        if(!open) {
            opening = true;
            try {
                const mic = await capture(null);
                if(Stand.state.ear && Stand.state.on) open = mic; else mic.close();
            } catch(e) { refused = true; toast(say(e.name === 'NotAllowedError' ? 'blocked' : 'other'), 4000); }
            opening = false;
            if(session || !open) return;
        }
        listenWithNet(true);
    }

    const ANSWERS = { joo: 'yes', kyllä: 'yes', ei: 'no', eiollut: 'no' };

    // Nothing came of what was heard. The likeliest thing one says in the game instead counts only if there is a good reason:
    // a command that fits the sound well, or a dart next to one that the camera has seen. Then it was hardly ever wrong.
    const size = (t) => t.toLowerCase().replace(/\d+/g, n => n < 11 ? 'xxxxx' : 'xxxxxxxxx').replace(/[^a-zåäö]/g, '').length; // letters when written out
    function rescued({ texts, gap, free }, auto, round) {
        if(!texts.length || gap < -14 || size(texts[0].text) < 0.6 * size(free)) return [];
        const best = SpeechIntent.understand(texts, { ...situation(), auto })[0], a = best && best.action, ctx = situation();
        if(SpeechIntent.wish(texts[0].text) || (a && (a.do === 'undo' || a.do === 'next')) || /^(ohi|huti|ohi meni)[.!]?$/i.test(texts[0].text)) return gap > -6 && texts[0].p >= 0.6 ? texts : [];
        if(round) return a && a.do !== 'none' && gap > -6 ? texts : [];
        if(!a || !a.darts || best.p < 0.35 || best.heard < 0.4 || !ctx.parts) return [];
        const fits = Object.entries(a.darts).every(([k, d]) => { const n = a.do === 'set' ? Number(k) : Number(k) + 1, was = ctx.parts[n - 1]; return was && ((was.val === d.val && was.mult === d.mult) || nearly(ctx, n, d)); });
        if(fits) return texts;
        // "Tokaali 20" is "toka oli 20", though the camera saw something else: a named dart that fits the sound well.
        // Not one of 1100 bits of everyday talk did. What was there stays in the corner.
        const far = auto && a.do === 'set' && NAMED.test(texts[0].text) && best.p >= 0.5 && texts[0].p >= 0.5; // below APPLY it is only offered
        return far ? Object.assign(texts, { far: true }) : [];
    }

    const unclear = (texts) => { const best = SpeechIntent.understand(texts, situation())[0]; return !best || !isSure(best); };

    function lostWord(texts, auto) {
        if(texts.length && SpeechIntent.previous(texts[0].text, dartState.some(isThrown)) !== null) return false;
        if(SpeechIntent.wished(texts)) return false;
        if(Stand.state.ask && texts.length && SpeechIntent.answer(texts[0].text) !== null) return false;
        const ctx = { ...situation(), auto }, best = SpeechIntent.understand(texts, ctx)[0];
        return !beside(best, texts, ctx) && (!best || best.heard < 0.4 || SpeechIntent.chatter(texts[0].text, ctx));
    }

    function handsOff() {
        refused = false;
        if(session && session.auto) { const old = session; session = null; old.cancel(); }
        if(open) open.close();
        open = null;
        render();
    }

    const canHear = () => canRun && Net.usable() && !Net.late;

    // auto: with the microphone that stays open. When nothing of interest is said, that is not worth a word on the screen.
    function listenWithNet(auto = false) {
        let hushed = Infinity, clipped = false; // samples heard since the phone fell silent
        const me = session = { stop: () => finish(), cancel: () => { over = true; close(); }, level: 0, auto, get spoken() { return meter.speech; } };
        let mic = null, over = false, busy = false, total = 0, asked = { to: -1, at: -1 }, last = null, same = 0, more = false, early = false;
        const chunks = [], meter = speechMeter();
        render();

        const close = () => {
            if(auto) { if(open) open.take = null; } else if(mic) mic.close();
        };
        const cut = () => { // from just before the first word to now
            const from = Math.max(0, meter.from - RATE * 0.4), out = new Float32Array(Math.max(0, total - from));
            let at = 0;
            for(const c of chunks) {
                if(at + c.length > from) out.set(at < from ? c.subarray(from - at) : c, Math.max(0, at - from));
                at += c.length;
            }
            return out;
        };
        const ask = async () => {
            busy = true;
            asked = { to: meter.to, at: total };
            const audio = cut();
            try {
                const texts = await Net.hear(audio, earlier), ours = onPicked(SpeechIntent.ours(texts, situation()));
                if(session !== me) return;
                const text = texts.length ? texts[0].text : '';
                more = asked.to < meter.to || (texts.length && text.length - ours[0].text.length > 4); // somebody went on talking after it
                same = last && text && last[0] && last[0].text === text ? same + 1 : 0;
                last = ours;
                if(!auto && quoted(texts)) { words = quoted(texts); render(); }
                if(auto && more && clear(true)) { early = true; finish(); }
            } finally { busy = false; }
        };
        // A whole round has been said: no need to wait for more.
        const enough = () => {
            if(!last || !last.length || asked.to < meter.to) return false;
            const was = roundBefore(last);
            return was ? was.sure && SpeechIntent.whole(was.about[0].text, was.ctx) : SpeechIntent.whole(last[0].text, situation());
        };
        const clear = (going) => {
            if(!last || !last.length || (!going && asked.to < meter.to)) return false;
            const text = last[0].text, ctx = { ...situation(), auto: true }, was = roundBefore(last, true);
            if(was) return was.sure && !SpeechIntent.open(was.about[0].text, was.ctx) && (SpeechIntent.whole(was.about[0].text, was.ctx) || was.action.do === 'set');
            if(!SpeechIntent.open(text, ctx) && NAMED.test(text) && beside(SpeechIntent.understand(last, ctx)[0], last, ctx)) return true;
            if(SpeechIntent.open(text, ctx) || SpeechIntent.chatter(text, ctx) || /(sata|hundred)[.,!?]*$/i.test(text)) return false; // "sata…" may go on
            if(SpeechIntent.wished(last) || (Stand.state.ask && SpeechIntent.answer(text) !== null)) return true;
            const best = SpeechIntent.understand(last, ctx)[0];
            return !!best && isSure(best) && best.p >= 0.75 && (best.action.do === 'undo' || SpeechIntent.whole(text, ctx) || (best.action.do === 'set' && (NAMED.test(text) || (!!ctx.fix && Object.keys(best.action.darts).every(n => n <= ctx.thrown)))));
        };
        const unfinished = () => !!last && last.length > 0 && (SpeechIntent.open(last[0].text, situation()) || SpeechIntent.previous(last[0].text, dartState.some(isThrown)) === '');
        async function finish() {
            if(over || session !== me) return;
            over = true;
            close();
            me.level = 0;
            if(!meter.speech) { session = null; if(!auto) setStatus(say('silent')); return; }
            try {
                while(busy) await new Promise(ok => setTimeout(ok, 30));
                if(session !== me) return;
                if(!last || (!early && asked.to < meter.to)) await ask(); // something was said after the last look
                if(session !== me) return;
                const round = !auto && !dartState.some(isThrown) && (gameMode !== 'clock' || 'clock'); // a whole round or its sum is likely
                if(!Net.late && meter.to - meter.from < RATE * (round ? 7 : 4) && (lostWord(last || [], auto) || (round && !Net.slow && unclear(last || []))) && !(last && last.length && SpeechIntent.aside(last[0].text))) {
                    const better = Stand.state.ask && meter.to - meter.from < RATE * 1.3 ? await Net.which(cut(), ANSWERS, -3) : await Net.guess(cut(), round).then(g => rescued(g, auto, round)).catch(() => []); // what was heard stays if this fails
                    if(session !== me) return;
                    if(better.length) last = onPicked(better);
                }
                session = null;
                if(auto && meter.quiet < 0.7) soon = performance.now();
                const old = dartState, rev = now(), done = heard(last || [], auto);
                // Badly heard, or the first word may have gone under the phone's own voice: what was there is a tap away.
                if(done && last && (last.far || (clipped && !back)) && rev === now() && canThrow()) offerInstead([dartState, old]);
                if(done) earlier = cut().slice(0, Math.max(0, meter.to - meter.from) + RATE * 0.6).slice(-RATE * 4);
                if(Net.late) return;
                if(done === false && !back) lookAgain(cut(), last);
                else if(done && found.length && !back && (found[0].p < 0.75 || found[0].heard < 0.5)) lookAfter(cut(), last);
            } catch(e) {
                if(session !== me) return;
                session = null;
                if(!auto) otherWay('other', listenWithBrowser, Recognition);
            }
        }

        function take(data) {
            if(over || session !== me) return;
            if(auto && Caller.talking) { // that would be the phone itself
                if(!meter.speech) { hushed = 0; return; }
                if(meter.quiet > 0.3) { finish(); return; }
            }
            if(!chunks.length && !auto) { render(); if(navigator.vibrate) navigator.vibrate(25); }
            chunks.push(data); total += data.length;
            const begun = meter.speech;
            meter.add(data);
            hushed += data.length;
            if(!begun && meter.speech && hushed < RATE * 0.26) clipped = true; // somebody was speaking already when the phone fell silent
            me.level = meter.level;
            byId('btn-mic').style.setProperty('--level', meter.level.toFixed(2));
            const time = total / RATE;
            if(!meter.speech) {
                if(time < 8) return;
                if(open && auto) open.kept = chunks.slice(-6); // a word may just be starting
                finish();
                return;
            }
            // Between people talking there is no need to follow every word: one look at each pause, so that the
            // answer is there when it has been quiet for long enough. What can only mean one thing goes in at once.
            if(auto) {
                // In a room where somebody is always talking there are no pauses: then it looks now and then all the same.
                if(time > LONG || meter.quiet > 0.8 || (meter.quiet > 0.35 && clear())) {
                    if(time > LONG && meter.quiet < 0.3 && !clear(true)) open.kept = chunks.slice(-24); // a score may just be coming
                    finish();
                } else if(!busy && Net.state === 'ready' && asked.to < meter.to && (meter.quiet > 0.28 || (!Net.slow && total - Math.max(asked.at, meter.from) > RATE * 1.2))) ask().catch(() => {});
                return;
            }
            // A slow look tells whether the round is whole, so more may be said until it is done.
            if(Net.slow && busy && asked.to >= meter.to && meter.quiet < 6 && time < MAX) return;
            if(time > MAX || meter.quiet > (enough() || clear() ? 0.5 : unfinished() ? 3 : 1.3)) { finish(); return; }
            // In a loud room there is no silence: done when the words stay the same.
            if(same >= 2 && meter.quiet < 0.35) { finish(); return; }
            if(busy || Net.state !== 'ready') return;
            // The words appear while speaking. Where one look takes seconds, the first one waits for a pause.
            const [pause, every] = Net.slow ? [0.6, 6] : [0.35, 1.2];
            if(asked.to < meter.to && (meter.quiet > pause || total - Math.max(asked.at, meter.from) > RATE * every)) ask().catch(() => {});
        }

        if(auto) {
            const kept = open.kept;
            open.kept = [];
            open.take = take;
            kept.forEach((c, i) => { if(session === me && !over) take(c); else if(open) open.kept.push(...kept.slice(i, i + 1)); });
            return;
        }
        (async () => {
            try {
                Net.start();
                mic = await capture(take);
                if(session !== me) close();
            } catch(e) {
                if(session !== me) return;
                session = null;
                if(e.name === 'NotAllowedError') setStatus(say('blocked')); else otherWay('other', listenWithBrowser, Recognition);
            }
        })();
    }

    // When one way of listening fails, the other one takes over at once, if there is one and it has not failed too.
    let turned = -Infinity;
    function otherWay(why, start, can) {
        const at = performance.now();
        if(!can || at - turned < 15000) { setStatus(say(why)); return; }
        turned = at;
        start();
    }

    // --- LISTENING WITH THE BROWSER ---
    function listenWithBrowser() {
        const r = new Recognition();
        const me = session = { stop: () => r.stop(), cancel: () => r.abort(), level: 0 };
        let texts = null, error = '';
        r.lang = 'fi-FI';
        r.interimResults = true;
        r.maxAlternatives = 5;
        setStatus('');
        r.onresult = (e) => {
            if(session !== me) return;
            // Some phones never send a final result, or send the sentence in parts.
            const parts = [...e.results], last = parts[parts.length - 1];
            const head = parts.slice(0, -1).map(p => p[0].transcript.trim()).filter(t => !last[0].transcript.trim().startsWith(t)).join(' ');
            texts = [...last].map((a, i) => ({ text: `${head} ${a.transcript}`.trim(), p: 0.5 ** i })).filter(t => t.text);
            words = quoted(texts); render();
        };
        r.onerror = (e) => { error = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', network: 'net', 'no-speech': 'silent', 'language-not-supported': 'lang' }[e.error] || 'other'; };
        r.onend = () => {
            if(session !== me) return;
            session = null;
            if(texts && texts.length) heard(onPicked(texts));
            else if(error && error !== 'silent' && error !== 'blocked') otherWay(error, listenWithNet, canRun && Net.usable());
            else setStatus(say(error || 'silent'));
        };
        // Some browsers have the recognition but nothing behind it, and never say so.
        setTimeout(() => { if(session === me && !texts) { session = null; try { r.abort(); } catch(e) {} otherWay('net', listenWithNet, canRun && Net.usable()); } }, 12000);
        try { r.start(); } catch(e) { session = null; otherWay('other', listenWithNet, canRun && Net.usable()); }
    }

    // --- FROM WORDS TO THE GAME ---
    const fieldName = (d) => d.val ? dartLabel({ v: d.val, m: d.mult }) : '0';
    function label(a) {
        const list = (darts) => darts.map(fieldName).join(' · '), end = a.next ? ' ➜' : '';
        if(a.do === 'total') return (a.total === SpeechIntent.BUST ? 'Bust' : `${a.total}`) + end;
        if(a.do === 'darts') return list(a.darts) + end;
        if(a.do === 'add') return `+ ${list(a.darts)}${end}`;
        if(a.do === 'set') return Object.entries(a.darts).map(([n, d]) => `${n}. ${fieldName(d)}`).join(' · ') + end;
        return a.do === 'undo' ? '↶' : '➜';
    }

    // The fields around a dart that the camera has seen, each with its distance in millimetres.
    function withNear(d) {
        const out = { val: d.val, mult: d.mult };
        if(d.x === undefined) return out;
        out.near = {};
        for(const r of [0, 1, 2, 3, 4.5, 6, 8, 11, 14, 18, 24]) for(let k = 0; k < 24; k++) {
            const f = fieldAt(d.x + r * Math.sin(k * Math.PI / 12), d.y + r * Math.cos(k * Math.PI / 12)), key = `${f.val}x${f.mult}`;
            if(out.near[key] === undefined) out.near[key] = r;
        }
        return out;
    }

    // With the phone on a stand, pulling the darts out ends the turn. Until the next dart lands, what is said is still about that round.
    const lastRound = () => Stand.state.on && !dartState.some(isThrown) && canUndo() ? endedRound() : null;
    function endedRound() {
        if(!canThrow() || Online.isGuest() || Online.isPending()) return null;
        const e = undoStack[undoStack.length - 1];
        return e && !e.outs && !e.player && e.darts && players[e.idx] && Online.controls(e.idx) ? e : null;
    }

    // What the words can mean just now.
    function situation(e = lastRound()) {
        if(e) {
            const p = players[e.idx], typed = e.darts[0].total !== undefined, clock = gameMode === 'clock', target = clock ? e.prev.score : gameMode === 'shanghai' ? p.history.length - 1 : 0;
            return { sums: totalsFit(), x01: gameMode === 'x01', double: checkoutRule === 'double', score: e.prev.score, typed, thrown: typed ? 0 : 3, fix: !typed,
                parts: typed ? null : e.darts.map(withNear), clock, target, live: target };
        }
        const typed = hasTotal(), p = players[currentPlayerIndex], thrown = dartState.filter(isThrown), clock = gameMode === 'clock';
        return {
            sums: totalsFit(), x01: gameMode === 'x01', double: checkoutRule === 'double', score: p.score, typed, thrown: typed ? 0 : thrown.length, fix: Stand.state.on && !typed,
            parts: typed ? (parts && parts.total === dartState[0].total && parts.step === now() ? parts.darts : null) : Stand.state.on ? thrown.map(withNear) : thrown,
            clock, target: clock ? p.score : gameMode === 'shanghai' ? p.history.length : 0, live: clock ? calculateScore(p.score, p).nextTarget : 0
        };
    }

    const isSure = (f) => f.p >= APPLY && f.heard >= 0.4;

    // The darts that what was heard is about.
    const subject = (e) => JSON.stringify(e ? e.darts : dartState);

    const ended = () => players.length > 0 && !gameActive && !Online.isPending();

    // Questions to the caller, and another game when this one is over.
    function answered(texts) {
        if(ended() && texts.length && /^([kh]umoa|kumaa|peru|peruuta|undo)( |[.!]|$)/i.test(texts[0].text)) { close(); manualPrev(); return true; } // it was not a win after all
        const wish = SpeechIntent.wished(texts);
        if(!wish) return false;
        if(wish === 'again') {
            if(gameActive && !players.some(p => p.finished)) return false; // not in the middle of a game
            close();
            if(isOpen('dialog-modal')) closeDialog();
            if(gameActive) { if(Online.isGuest()) Online.act('end'); else endGameNow(); }
            if(!gameActive) { if(isOpen('dialog-modal')) closeDialog(); manualNext(); }
            return true;
        }
        close();
        Caller.tell(wish);
        return true;
    }

    // With a dart picked, the field alone is enough: "kakstoista".
    const onPicked = (texts) => selectedSlot === null || !canThrow() ? texts : texts.map(t => ({ ...t, text: SpeechIntent.placed(t.text, selectedSlot) }));

    // Which dart was meant was heard, but not what it is: that dart is picked for a while, so that a tap or a word is enough.
    let pointing = null;
    function point(texts) {
        const slot = texts.length && !back && canThrow() && !hasTotal() ? SpeechIntent.pointed(texts[0].text, dartState.filter(isThrown).length) : -1;
        if(slot < 0 || !isThrown(dartState[slot])) return false;
        unpoint();
        selectedSlot = slot;
        updateGameState();
        const state = dartState, timer = setTimeout(() => { if(pointing && pointing.timer === timer) unpoint(dartState === state && selectedSlot === slot); }, 8000);
        pointing = { slot, timer };
        if(navigator.vibrate) navigator.vibrate(30);
        return true;
    }
    function unpoint(clear) {
        if(!pointing) return;
        clearTimeout(pointing.timer);
        pointing = null;
        if(clear) { selectedSlot = null; updateGameState(); }
    }
    // A tap on a dart that was picked like this keeps it picked.
    function keepPicked(slot) {
        if(!pointing || pointing.slot !== slot || selectedSlot !== slot) return false;
        unpoint();
        return true;
    }

    function heard(texts, auto = false) {
        if(answered(texts)) return;
        if(session === null && Stand.state.on && canThrow()) step = now(); // the darts may have been pulled out while somebody was speaking
        if(!canThrow() || step !== now()) { close(); return; }
        if(texts.length && Stand.state.ask) { // the camera is in doubt and has asked
            const yes = SpeechIntent.answer(texts[0].text);
            if(yes !== null) { Stand.settle(yes); close(); return; }
        }
        const was = roundBefore(texts, auto);
        if(was) return putRight(was, auto);
        let ctx = { ...situation(), auto };
        const typed = ctx.typed;
        let all = SpeechIntent.understand(texts, ctx);
        back = lastRound();
        before = subject(back);
        if(auto && back && !worthIt(all, texts, ctx)) { // not about the round that just ended: the first dart of the next one?
            back = null;
            before = subject(null);
            ctx = { ...situation(null), auto };
            all = SpeechIntent.understand(texts, ctx);
            const a = all[0] && all[0].action;
            if(!a || a.do !== 'set' && a.do !== 'darts' || Object.values(a.darts).filter(d => d.val).length > 1) { render(); return; }
        }
        heardIn = ctx;
        const quote = quoted(texts);
        const isCommand = (f) => f.action.do === 'undo' || f.action.do === 'next';
        if(auto && !worthIt(all, texts, ctx)) { point(texts); render(); return; }
        if(!all.length && point(texts)) { setStatus(''); return; }
        if(!all.length) {
            const single = typed && texts.some(t => SpeechIntent.read(t.text, ctx).length); // "the second was a five" of a round given as one number
            setStatus(quote ? `${say(single ? 'typed' : 'none')}: ${quote}` : say('silent'));
            return;
        }
        const best = all[0], sure = isSure(best) || beside(best, texts, ctx);
        if(isCommand(best)) {
            if(best.p < 0.75 || best.heard < 0.6) { setStatus(`${say('none')}: ${quote}`); return; }
            if(best.action.do === 'undo') { close(); manualPrev(); toast(say('undone')); }
            else if(back) close(); // the turn has ended already
            else if(!dartState.some(isThrown)) setStatus(say('empty'));
            else { close(); manualNext(); }
            return;
        }
        found = all.filter(f => !isCommand(f)).slice(0, 3);
        status = '';
        if(back) { if(sure) again(found[0].action); else render(); return sure; } // that round is not on the screen any more
        // The best guess goes in, and what else it could be is in the corner of the dart (offerInstead).
        // What the open microphone only half heard, or what the camera does not agree with, stays in the corner.
        const old = dartState, states = found.map(f => result(f.action, old));
        if(auto && (!sure || contradicts(best.action, ctx) || tooEarly(best.action))) {
            fade(offerInstead([old, ...states]));
        } else {
            enter(found[0], sure);
            if(!sure) offerInstead([...states, old]);
            else if(best.p < 0.75) offerInstead(states);
        }
        store(KNOWS, '1');
        flash(quote);
        return sure;
    }

    // "Edellinen kierros oli 60" is always about the round before, camera or not, even when this one has begun.
    // Gives what is said about it, null when this round is meant.
    function roundBefore(texts, auto = false) {
        const begun = dartState.some(isThrown);
        if(!texts.length || !SpeechIntent.previous(texts[0].text, begun)) return null;
        const about = texts.map(t => ({ text: SpeechIntent.previous(t.text, begun), p: t.p })).filter(t => t.text), entry = endedRound();
        if(!entry) return { about, sure: false };
        const ctx = { ...situation(entry), auto }, best = SpeechIntent.understand(about, ctx)[0], action = best && best.action;
        const fits = !!action && (!!action.darts || (action.do === 'total' && !IMPOSSIBLE_TOTALS.includes(action.total)));
        return { about, entry, ctx, action, sure: fits && isSure(best) && !(auto && !SpeechIntent.bare(about[0].text)) };
    }

    function putRight(was, auto) {
        if(!was.sure) { if(auto) render(); else setStatus(say('none')); return; }
        before = subject(was.entry);
        if(isSame(was.action)) { close(); return; }
        back = was.entry;
        again(was.action);
        toast(say('fixed'));
        return true;
    }

    // Of what the open microphone hears, only what clearly is about the game counts.
    function worthIt(all, texts, ctx) {
        const best = all[0];
        const seen = beside(best, texts, ctx);
        if(!best || (!seen && (best.heard < 0.4 || SpeechIntent.chatter(texts[0].text, ctx)))) return false;
        const a = best.action;
        if(a.do === 'undo') return !back && dartState.some(isThrown);
        if(a.do === 'next') return !back && isTurnOver();
        if(!a.darts && a.do !== 'total') return false;
        if(best.p >= 0.5 && isSame(a)) { Stand.settle(true); return false; } // the camera and the player agree
        // One dart does not make another round of the last one, when that was given as a number: it is the first of the next.
        if(back && a.do === 'darts' && a.darts.length < 3 && ctx.typed) return false;
        // After the round only what fits its darts: the next player may be talking already.
        return seen || !back || (a.do === 'set' ? isSure(best) && Object.entries(a.darts).every(([n, d]) => NAMED.test(texts[0].text) || nearly(ctx, n, d)) : isSure(best) && !contradicts(a, ctx));
    }
    // Said among other words or not heard well, but right beside what the camera saw: that is about the dart.
    function beside(best, texts, ctx) {
        const a = best && best.action;
        return !!a && a.do === 'set' && best.p >= APPLY && !!ctx.fix && !(ctx.auto && SpeechIntent.idle(texts[0].text)) && Object.entries(a.darts).every(([n, d]) => nearly(ctx, n, d)) && SpeechIntent.scored(texts[0].text);
    }
    const NAMED = /(eka|toka|vika|ensim|toi[sn]|kolma|viime|first|second|third|last|vaan|eikä|but|not) ?/i; // tells which dart is meant
    function nearly(ctx, n, d) {
        const p = ctx.parts && ctx.parts[n - 1];
        return !!p && !!p.near && p.near[`${d.val}x${d.mult}`] <= 8;
    }

    // A field that the camera has not seen, and nothing has moved at the board: somebody says what is aimed at.
    function tooEarly(a) {
        if(a.next || Stand.state.stirred) return false;
        return Object.entries(a.darts || {}).some(([k, d]) => d.val && !isThrown(dartState[a.do === 'set' ? k - 1 : k]));
    }

    // What is on the screen goes away by itself, and so does what was only half heard.
    let fading = 0;
    function fade(slots) {
        const list = found, shown = status, state = JSON.stringify(dartState);
        clearTimeout(fading);
        fading = setTimeout(() => {
            if(found !== list || status !== shown || (session && !session.auto) || Net.state === 'loading') return;
            if(slots && JSON.stringify(dartState) === state) dropInstead(slots);
            close();
        }, 9000);
    }

    // Three darts are in the board, and what was heard is far from all that the camera could have seen: that is asked first.
    function contradicts(a, ctx) {
        if(!ctx.fix || !ctx.parts || ctx.parts.length < 3) return false;
        if(a.do === 'total') return true;
        return a.do === 'darts' && a.darts.filter((d, i) => !nearly(ctx, i + 1, d)).length > 1;
    }

    // The round after an action, starting from the darts that were in.
    function result(a, old) {
        const dart = (d, was) => was && was.x !== undefined && was.val === d.val && was.mult === d.mult ? was : { val: d.val, mult: d.mult, missed: d.val === 0 }; // the camera knows where it is
        const out = emptyDarts();
        if(a.do === 'total') { Object.assign(out[0], { total: a.total, n: 3 }); return out; }
        if(a.do === 'darts') { a.darts.slice(0, 3).forEach((d, i) => { out[i] = dart(d, old[i]); }); return out; }
        if(old[0].total === undefined) old.forEach((d, i) => { out[i] = d; });
        if(a.do === 'set') Object.entries(a.darts).forEach(([n, d]) => { out[n - 1] = dart(d); });
        else a.darts.forEach(d => { const k = out.findIndex(o => !isThrown(o)); if(k >= 0) out[k] = dart(d); });
        return out;
    }

    // Puts a reading into the game. next: whether it may also end the turn, if that was said.
    function enter(f, next) {
        const old = dartState, a = f.action;
        dartState = result(a, old);
        parts = a.do === 'total' && f.parts ? { darts: f.parts, total: a.total, step: now() } : null;
        selectedSlot = null;
        hideHint();
        afterDartsChanged();
        if(a.do === 'total') { if(!inScoreView() && !Stand.state.on) switchMainView(2); }
        else Stand.said([0, 1, 2].filter(k => isThrown(dartState[k]) && dartState[k] !== old[k]));
        if(a.next && next) { toast(label(a)); close(); manualNext(); }
    }

    // It was not sure, so it has something in its corner. If the same sound heard another way gives the same round, that is not needed.
    // Not on one processor core alone: there it would come many seconds later.
    async function lookAgain(audio, texts) {
        const list = found, state = JSON.stringify(dartState), ctx = heardIn;
        try {
            const more = await Net.hear(audio, null, true);
            if(found !== list || session && !session.auto || !canThrow() || step !== now() || JSON.stringify(dartState) !== state || !SpeechIntent.agree(texts, more, ctx, isSure)) return;
            const entered = JSON.stringify(result(list[0].action, JSON.parse(before))) === state;
            if(entered) dropInstead();
            if(entered && list[0].action.next) { close(); manualNext(); }
        } catch(e) {} // the corner stays
    }

    // It went in, but not with much certainty. If the same sound is surely something else another way, that is offered too.
    async function lookAfter(audio, texts) {
        const list = found, state = JSON.stringify(dartState), ctx = heardIn;
        try {
            const more = await Net.hear(audio, null, true);
            if(found !== list || session && !session.auto || !canThrow() || step !== now() || JSON.stringify(dartState) !== state) return;
            const b = SpeechIntent.other(list[0], more, ctx, isSure), old = JSON.parse(before);
            if(b) offerInstead([dartState, result(b.action, old), ...list.slice(1, 2).map(f => result(f.action, old))]);
            else if(!SpeechIntent.twin(more, ctx)) dropInstead();
        } catch(e) {}
    }

    // Takes the round that has just ended back, puts it right and ends it again, all in one go.
    function again(a) {
        if(back !== endedRound()) { close(); return; }
        const who = currentPlayerIndex, kept = dartState, old = now();
        busyBack = true;
        try {
            undoTurn();
            dartState = result(a, dartState);
            afterDartsChanged();
            manualNext();
            if(kept.some(isThrown) && gameActive && currentPlayerIndex === who) { // this round had begun
                dartState = kept;
                Stand.renew(old);
                afterDartsChanged();
            }
        } finally { busyBack = false; }
        close();
    }

    // Whether it says only what is in the game already.
    function isSame(a) {
        const old = JSON.parse(before);
        if(a.do === 'total') return a.total === (old[0].total !== undefined ? old[0].total : old.reduce((s, d) => s + d.val * d.mult, 0));
        const name = (d) => `${d.val}x${d.mult}`, all = (l) => l.map(name).sort().join();
        if(a.do === 'darts') return all(a.darts) === all(old.filter(isThrown));
        return a.do === 'set' && Object.entries(a.darts).every(([n, d]) => { const o = old[n - 1]; return o && isThrown(o) && o.total === undefined && name(o) === name(d); });
    }

    function prepare() { if(canHear()) Net.start(); }

    // Lets the caller speak, unless somebody is saying something.
    function giveWay() {
        if(!session) return true;
        return session.auto && !session.spoken; // the open microphone is deaf meanwhile
    }

    // --- BUTTONS ---
    function toggle() {
        if(session && !session.auto) { session.stop(); return; }
        if(Stand.state.on && canHear()) { Stand.toggleEar(); return; }
        if(!canThrow()) return;
        stopAll();
        Caller.quiet();
        back = null;
        found = []; step = now();
        if(canRun && Net.usable()) listenWithNet();
        else if(Recognition) listenWithBrowser();
        else setStatus(say('net'));
    }

    function stopAll() {
        const old = session;
        session = null;
        if(old) old.cancel();
    }

    function close() {
        if(!session || !session.auto) stopAll();
        status = ''; found = [];
        render();
    }

    // What was heard is on the screen for a moment, so that it is clear why the score is what it is.
    function flash(text) {
        status = text;
        render();
        setTimeout(() => { if(status === text) { status = ''; render(); } }, 3500);
    }

    function setStatus(text) { status = text; render(); if(!session || session.auto) fade(); }

    function render() {
        byId('btn-mic').classList.toggle('live', !!session && !session.auto);
        byId('btn-mic').classList.toggle('ear', !!open);
        if(!session) byId('btn-mic').style.removeProperty('--level');
        // A word or two when nothing was understood. That it listens is seen on its button, and a score where the scores are.
        const bar = byId('voice-bar'), browser = !(canRun && Net.usable()), asked = !!session && !session.auto, getting = canRun && browser && (asked || Net.state === 'loading');
        if(!asked) words = '';
        const starting = !browser && canRun && Net.state === 'loading' && (asked || (Stand.state.on && Stand.state.ear));
        const text = (asked ? words : '') || status || (starting ? say('starting') : asked && !saved(KNOWS) ? say('hint') : '');
        bar.style.display = text || getting ? 'flex' : 'none';
        const offer = !canRun || !browser || !(text || getting) || text === say('blocked') ? '' : Net.state === 'loading'
            ? `<span class="voice-load"><i style="width:${Net.share}%"></i><b>${say('loading')} ${Net.share} %</b></span>`
            : `<button type="button" class="voice-pick voice-get" onclick="Voice.download()">↓ ${say('get')}</button>`;
        bar.innerHTML = (text ? `<span class="voice-text">${escapeHtml(text)}</span>` : '') + offer;
        renderDarts();
        if(!session || !session.spoken) Caller.resume();
    }

    function download() { Net.start(); render(); }

    // A new turn clears what was heard in the last one.
    function turnChanged() {
        if(busyBack || (session && !session.auto && Stand.state.on)) return;
        if(status && step !== now()) close();
    }

    // Without a graphics chip to run it, the network needs several processor cores, and the page has to be loaded once more for them (isolate.js).
    // That happens at once when the page is opened, and only then: after the first touch it waits for the next visit.
    async function severalCores() {
        if(!canRun || window.crossOriginIsolated || !navigator.serviceWorker || !(navigator.hardwareConcurrency > 1) || Number(saved('darts_pro_voice_tries')) >= 2) return;
        let touched = false;
        ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, () => { touched = true; }, { once: true, capture: true }));
        try {
            if(navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })) return;
            await navigator.serviceWorker.register('isolate.js');
            await navigator.serviceWorker.ready;
            if(touched || sessionStorage.getItem('darts_pro_reloaded')) return;
            sessionStorage.setItem('darts_pro_reloaded', '1'); // never twice, should it not help
            location.reload();
        } catch(e) {}
    }
    severalCores();

    // Once downloaded, the network is made ready before it is asked for.
    if(!canRun && !Recognition) window.addEventListener('load', () => { byId('btn-mic').style.display = 'none'; }); // no way to listen here
    if(canRun && Net.state === 'saved') window.addEventListener('load', () => setTimeout(Net.start, 1500));

    return { keepPicked, toggle, close, turnChanged, download, offer, handsOff, canHear, prepare, giveWay, get soon() { return performance.now() - soon < 300; }, get listening() { return !session ? '' : session.auto ? 'open' : 'asked'; } };
})();
