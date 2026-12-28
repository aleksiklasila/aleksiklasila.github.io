// Say the round the way you would say it to a friend: "kakskyt, vitonen ja ykkönen", "satanelkyt",
// "ei vaan toka oli tupla kuus". "Kumoa" takes back the last thing, "palauta" brings it back, "seuraava" ends the turn, "tyhjennä" empties the round.
// Speech becomes text with a neural network on the device itself (speech/), or with the browser's own
// recognition until that has been downloaded. speech-intent.js finds out what the text means for the game.
const Voice = (() => {
    const RATE = 16000, MB = 96, MAX = 15, LONG = 7; // seconds
    const APPLY = 0.6; // how sure a reading must be
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canRun = !!(window.Worker && window.caches && window.AudioWorkletNode && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const saved = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };

    let parts = null; // the darts behind a round that went in as a sum
    let status = '', found = [], step = '';
    let back = null, busyBack = false; // the round that was just ended, while it is being put right
    let session = null; // what is listening now: {stop, cancel, level, auto: the microphone that stays open}
    let stay = false; // the microphone was turned on with its button: it listens until it is turned off there
    let crashes = 0; // of the network, since the microphone was turned on
    let quick = 0; // times in a row the browser's recognition ended as soon as it had begun
    let works = false; // the browser's recognition has answered something
    const wanted = () => stay || (Stand.state.on && Stand.state.ear);
    const lasting = () => !!session && (session.auto || stay); // goes on whatever happens in the game

    // Two or three words at most: whoever reads this is holding darts.
    const T = {
        none: 'En ymmärtänyt', silent: 'En kuullut mitään', hint: 'Sano ”kakskyt, vitonen, ykkönen”', starting: 'Mikrofoni käynnistyy…', blocked: 'Salli mikrofoni selaimen asetuksissa', net: 'Selain ei tunnista puhetta', other: 'Ei onnistunut', lang: 'Ei toimi tällä laitteella',
        get: `Lataa puheentunnistus (${MB} Mt)`, loading: 'Ladataan', ready: 'Mikrofoni valmis', failed: 'Lataus keskeytyi',
        empty: 'Heitä ensin', typed: 'Sano koko kierros', fixed: 'Korjattu', undone: 'Kumottu', redone: 'Palautettu', cleared: 'Tyhjennetty', paused: 'Kuulo tauolla', resumed: 'Kuuntelen'
    };
    const say = (key) => T[key];
    const quoted = (texts) => texts && texts.length && texts[0].text.replace(/^[\s.,]+/, '') ? `”${texts[0].text.replace(/^[\s.,]+/, '')}”` : '';
    const KNOWS = 'darts_pro_voice_used'; // somebody has got a score in by voice here
    let words = ''; // what has been heard so far
    let lately = ''; // the last words that were heard, for the camera view
    const showHeard = (text) => { lately = text; if(byId('heard').textContent !== text) byId('heard').textContent = text; };
    const now = () => `${currentGameId}:${gameRev}`;

    // --- THE NETWORK ---
    const Net = (() => {
        const TRIES = 'darts_pro_voice_tries';
        let worker = null, state = saved('darts_pro_voice_net') ? 'saved' : 'none', share = 0, count = 0, pace = 0; // none, saved, loading, ready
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
            worker = new Worker(`speech/worker.js?v=22${tries < 2 ? '' : '&one'}`);
            worker.onmessage = ({ data }) => {
                if(data.is === 'progress') { share = data.share; if(!known) render(); }
                else if(data.is === 'downloaded') store('darts_pro_voice_net', '1');
                else if(data.is === 'ready') {
                    if(tries < 2) store(TRIES, 0);
                    state = 'ready'; pace = data.pace;
                    if(pace > 0.3 && !window.crossOriginIsolated && navigator.serviceWorker) navigator.serviceWorker.register('isolate.js').catch(() => {}); // faster from the next visit on
                    if(!known) toast(say('ready'), 4000);
                    render();
                } else if(data.is === 'heard') { pace = Math.min(pace, data.pace || pace); const w = waiting.get(data.id); waiting.delete(data.id); if(w) w.ok(data.texts); }
                else if(data.is === 'failed') fail(data.error, known);
            };
            worker.onerror = (e) => { e.preventDefault(); fail(e.message, known); };
            worker.postMessage({ do: 'load', fetch: !known });
        }

        function fail(error, known) {
            console.warn('Speech network:', error);
            const loaded = state === 'ready';
            crashes++;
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

        function hear(audio, tail, again = false) { // tail: the last seconds just as they were, for the small net of the orders
            start();
            return new Promise((ok, fail) => {
                const id = ++count;
                waiting.set(id, { ok, fail });
                worker.postMessage({ do: 'hear', id, audio, tail, again, names: players.map(p => p.name), round: !dartState.some(isThrown) && (gameMode !== 'clock' || 'clock') }, [audio.buffer]);
            });
        }

        return { start, hear, get slow() { return pace > 0.3; }, get late() { return pace > 0.9; }, // too slow for the open microphone, until it has once been quicker
             get state() { return state; }, get share() { return share; }, usable: () => state === 'saved' || state === 'ready' || (state === 'loading' && !!saved('darts_pro_voice_net')) };
    })();

    // --- LISTENING WITH THE NETWORK ---
    const TAP = URL.createObjectURL(new Blob([`registerProcessor('tap', class extends AudioWorkletProcessor {
        constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; this.step = sampleRate / 16000; this.at = 0; this.sum = 0; this.count = 0; }
        put(v) {
            this.buf[this.n++] = v;
            if(this.n === 1024) { this.port.postMessage(this.buf.slice()); this.n = 0; }
        }
        process(inputs) {
            const x = inputs[0][0];
            if(x) for(let i = 0; i < x.length; i++) {
                if(this.step === 1) { this.put(x[i]); continue; }
                this.sum += x[i]; this.count++; this.at++;
                while(this.at >= this.step) { this.at -= this.step; this.put(this.count ? this.sum / this.count : x[i]); if(this.at < this.step) this.sum = this.count = 0; }
            }
            return true;
        }
    })`], { type: 'text/javascript' }));

    const TAIL = 2.3 * RATE;
    let acted = -Infinity; // when what was said last was done: it must not be heard again in the sound before the next words
    const fresh = () => performance.now() - acted > TAIL / RATE * 1000 + 700;
    let soon = -Infinity; // when something went in after a very short silence: more may be coming

    // --- THE MICROPHONE THAT STAYS OPEN ---
    // Nobody taps anything: speech/meter.js follows the sound all the time and tells speech from darts that land. The network is asked only
    // about what somebody has said, once they pause: the camera needs the same processor. SpeechIntent.decide says what to do with it.
    // It is deaf while the caller speaks.
    let open = null; // { stream, ctx, take, at: when it last gave sound }
    async function capture(take) {
        const mic = { stream: null, ctx: null, take, at: performance.now(), close() {
            mic.closed = true;
            if(mic.stream) mic.stream.getTracks().forEach(t => t.stop());
            if(mic.ctx && mic.ctx.state !== 'closed') mic.ctx.close().catch(() => {});
        } };
        try {
            // The phone's own noise removal takes away somebody a few metres off as well; the network does better without it.
            mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
            const listen = async (options) => {
                mic.ctx = new AudioContext(options);
                await mic.ctx.audioWorklet.addModule(TAP);
                return mic.ctx.createMediaStreamSource(mic.stream);
            };
            let source;
            // Some browsers cannot change the rate of a microphone: then it is done in TAP.
            try { source = await listen({ sampleRate: RATE }); } catch(e) { if(mic.ctx) mic.ctx.close().catch(() => {}); source = await listen(); }
            const tap = new AudioWorkletNode(mic.ctx, 'tap', { numberOfOutputs: 0 });
            tap.port.onmessage = ({ data }) => {
                mic.at = performance.now();
                if(mic.take) mic.take(data);
            };
            source.connect(tap);
            await mic.ctx.resume();
            mic.at = performance.now();
            return mic;
        } catch(e) { mic.close(); throw e; }
    }

    let opening = false, refused = false, failed = 0, tryAt = 0;
    // Called all the time (stand.js): whenever the microphone should be on and is not listening, it starts again.
    let endedAt = -Infinity;
    function keep() {
        if(session && !session.auto) endedAt = performance.now();
        pulse();
        if(!wanted()) return;
        if(document.hidden) { if(open) handsOff(); return; }
        // A call, another app or the phone's own voice may silence it for good without a word.
        if(open && performance.now() - open.at > 4000) handsOff();
        if(canHear()) {
            if(Net.state === 'saved') {
                if(crashes < 3) Net.start();
                else { if(open) handsOff(); if(stay) giveUp('other'); }
            }
            offer();
        } else if(stay && !session && canThrow() && !Caller.talking && performance.now() - endedAt > 400) listenOnce(); // the pause lets the caller begin
    }
    function giveUp(why) { stay = false; if(why) setStatus(say(why)); else render(); }

    async function offer() {
        if(session || opening || refused || performance.now() < tryAt || !canRun || Net.state !== 'ready' || Net.late || !(canThrow() || ended()) || document.hidden) return;
        if(open && open.stream.getAudioTracks()[0].readyState !== 'live') handsOff();
        if(!open) {
            opening = true;
            try {
                const mic = await capture(null);
                failed = 0;
                if(wanted() && !document.hidden) open = mic; else mic.close();
            } catch(e) {
                // Right after another app the microphone may not be free yet.
                if(e.name !== 'NotAllowedError' && ++failed < 6) { tryAt = performance.now() + 700 * failed; opening = false; return; }
                failed = 0; refused = true; stay = false; render(); toast(say(e.name === 'NotAllowedError' ? 'blocked' : 'other'), 4000); }
            opening = false;
            if(session || !open) return;
        }
        follow(open);
    }

    function handsOff() {
        refused = paused = false;
        if(session && session.auto) { const old = session; session = null; old.cancel(); }
        if(open) open.close();
        open = null;
        render();
    }

    const canHear = () => canRun && Net.usable() && !Net.late;

    // What has happened at the board lately: when the turn changed, when a dart went in, and the thuds of this turn.
    const board = { step: '', n: 0, turned: -Infinity, put: -Infinity, thuds: [], moved: false };
    function pulse() {
        const at = performance.now(), step = now(), n = dartState.filter(isThrown).length;
        if(board.step !== step) { if(board.step) board.turned = at; Object.assign(board, { step, n: 0, thuds: [], moved: false, put: -Infinity }); }
        if(n > board.n) { board.put = at; if(paused) pauseEar(false); }
        board.n = n;
        if(Stand.state.stirred && at - board.turned > 6000) board.moved = true;
    }
    function thud(strength) {
        const at = performance.now();
        if(at - (board.thuds[board.thuds.length - 1] || -1000) > 700) board.thuds.push(at);
        if(Stand.thud) Stand.thud({ at, strength });
    }
    function moment(clear = 1) {
        pulse();
        const at = performance.now(), ago = (t) => (at - t) / 1000, last = board.thuds[board.thuds.length - 1], stirred = Stand.state.on && Stand.state.stirred;
        return {
            landed: Math.min(last ? ago(last) : Infinity, stirred && ago(board.turned) > 6 ? 2.5 : Infinity), owed: Math.max(0, board.thuds.length - board.n), put: ago(board.put), turned: ago(board.turned),
            camera: Stand.state.on && !Stand.state.hunting, clear, names: players.map(p => p.name), half: half && { what: half.what, ago: ago(half.at) }
        };
    }
    const thudded = () => performance.now() - (board.thuds[board.thuds.length - 1] || -Infinity) < 8000;
    let half = null; // what was only half heard, or only offered: said again it counts. { what, at }
    let paused = false; // "tauko": it hears only that it goes on, until then or until the next dart
    function pauseEar(on) { if(paused === on) return; paused = on; toast(say(on ? 'paused' : 'resumed')); render(); }

    function follow(mic) {
        const KEPT = 20 * RATE, ring = new Float32Array(KEPT), ear = speechMeter();
        let total = 0, start = 0; // samples; what was said before start is done with
        let busy = false, asked = -1, last = null, talk = 0; // the last look: until where, what was read; how many looks in a row were only talk
        const me = session = { auto: true, level: 0, stop() {}, cancel() { if(open === mic) mic.take = null; }, get spoken() { return ear.speech && !paused; } };
        const done = () => { start = ear.to; last = null; asked = -1; ear.next(); };
        const listening = () => session === me && open === mic;

        mic.take = (data) => {
            for(let i = 0; i < data.length; i++) ring[(total + i) % KEPT] = data[i];
            total += data.length;
            const was = ear.speech, hits = ear.thuds.length;
            ear.add(data);
            if(ear.thuds.length > hits) thud(ear.hit);
            if(Caller.talking) { // that is the phone itself
                if(ear.speech && start < ear.from && ear.voiced > 0.25 && !busy) look(true);
                start = total; last = null; ear.next();
                return;
            }
            me.level = ear.level;
            byId('btn-mic').style.setProperty('--level', ear.level.toFixed(2));
            if(was && !ear.speech) Caller.resume();
            if(!ear.speech || busy || Net.state !== 'ready' || !(canThrow() || ended())) return;
            if(last && asked >= ear.to) { // it has been read: is there more to come?
                if(ear.quiet > (last.open ? 1.6 : 0.75)) { act(last.texts); done(); Caller.resume(); }
                return;
            }
            // Among people who talk all the time it waits for a longer pause.
            if(ear.quiet > (talk > 2 ? 0.45 : 0.25) || total - Math.max(start, ear.from) > LONG * RATE) look();
        };

        async function look(late = false) {
            const to = ear.to, from = Math.max(start, ear.from - 0.35 * RATE, to - 10 * RATE), end = Math.min(total, to + 0.25 * RATE), long = to - from > (LONG - 0.5) * RATE;
            const sound = ear.clean(Float32Array.from({ length: Math.max(0, end - from) }, (_, i) => ring[(from + i) % KEPT]), from);
            const tail = fresh() && Float32Array.from({ length: Math.min(end, TAIL) }, (_, i) => ring[(end - Math.min(end, TAIL) + i) % KEPT]);
            busy = true;
            try {
                let texts = await Net.hear(sound.slice(), tail), plan = foresee(texts);
                if(listening() && plan.half && !plan.sure) { // something was half heard: it hears it differently a little faster
                    texts = mixed([texts, await Net.hear(sound, tail, true)]);
                    plan = foresee(texts);
                }
                if(!listening()) return;
                talk = plan.do === 'none' && !plan.half ? talk + 1 : 0;
                if(late) { act(texts); return; }
                const text = texts.length ? texts[0].text : '', more = SpeechIntent.open(text, situation()) || /(sata|hundred)[.,!?]*$/i.test(text);
                const past = () => { if(ear.to > to) { start = to; last = null; asked = -1; } else done(); Caller.resume(); };
                asked = to; last = { texts, open: more };
                // What is clear is done at once, and what comes after it is heard by itself. "Tripla…" waits for the rest, and what is in doubt for a longer pause.
                if((!more && (plan.sure || plan.do === 'none')) || long) { act(texts); past(); }
            } catch(e) { console.warn('Voice:', e); last = { texts: [], open: false }; asked = to; }
            finally { busy = false; }
        }
        render();
    }

    // Two readings of the same sound, both with a say.
    function mixed(lists) {
        const all = new Map(), some = lists.filter(l => l.length);
        some.forEach(l => l.forEach(({ text, p, clear }) => { const o = all.get(text) || { text, p: 0, clear }; o.p += p / some.length; o.clear = Math.max(o.clear, clear); all.set(text, o); }));
        return [...all.values()].sort((a, b) => b.p - a.p);
    }

    // One time only, with a tap on the microphone, where the network is too slow to follow all that is said (stay: over and over).
    function listenWithNet() {
        const me = session = { stop: () => finish(), cancel: () => { over = true; if(mic) mic.close(); }, level: 0, get spoken() { return meter.speech; } };
        let mic = null, over = false, busy = false, total = 0, asked = { to: -1, at: -1 }, last = null, same = 0;
        const chunks = [], meter = speechMeter();
        render();

        const cut = (from = Math.max(0, meter.from - RATE * 0.4)) => { // from just before the first word to now
            const out = new Float32Array(Math.max(0, total - from));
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
            try {
                const texts = await Net.hear(meter.clean(cut(), Math.max(0, meter.from - RATE * 0.4)), fresh() && cut(Math.max(0, total - TAIL)));
                if(session !== me) return;
                same = last && last.length && texts.length && last[0].text === texts[0].text ? same + 1 : 0;
                last = texts;
                if(quoted(texts)) { showHeard(quoted(texts)); words = quoted(texts); render(); }
            } finally { busy = false; }
        };
        async function finish() {
            if(over || session !== me) return;
            over = true;
            if(mic) mic.close();
            me.level = 0;
            if(!meter.speech) { session = null; if(!stay) setStatus(say('silent')); else render(); return; }
            try {
                while(busy) await new Promise(ok => setTimeout(ok, 30));
                if(session !== me) return;
                if(!last || asked.to < meter.to) await ask(); // something was said after the last look
                if(session !== me) return;
                session = null;
                act(last || []);
            } catch(e) {
                if(session !== me) return;
                session = null;
                otherWay('other', listenWithBrowser, Recognition);
            }
        }

        function take(data) {
            if(over || session !== me) return;
            if(!chunks.length) { render(); if(!stay && navigator.vibrate) navigator.vibrate(25); }
            chunks.push(data); total += data.length;
            const hits = meter.thuds.length;
            meter.add(data);
            if(meter.thuds.length > hits) thud(meter.hit);
            me.level = meter.level;
            byId('btn-mic').style.setProperty('--level', meter.level.toFixed(2));
            const time = total / RATE;
            if(!meter.speech) { if(time > 8) finish(); return; }
            // A slow look tells whether the round is whole, so more may be said until it is done.
            if(busy && asked.to >= meter.to && meter.quiet < 6 && time < MAX) return;
            const read = !!last && last.length > 0 && asked.to >= meter.to, text = read ? last[0].text : '';
            const wait = read && foresee(last).sure ? 0.5 : read && (SpeechIntent.open(text, situation()) || SpeechIntent.previous(text, dartState.some(isThrown)) === '') ? 3 : 1.3;
            // In a loud room there is no silence: done when the words stay the same.
            if(time > MAX || meter.quiet > wait || (same >= 2 && meter.quiet < 0.35)) { finish(); return; }
            // The words appear while speaking. Where one look takes seconds, the first one waits for a pause.
            const [pause, every] = Net.slow ? [0.6, 6] : [0.35, 1.2];
            if(!busy && Net.state === 'ready' && asked.to < meter.to && (meter.quiet > pause || total - Math.max(asked.at, meter.from) > RATE * every)) ask().catch(() => {});
        }

        (async () => {
            try {
                Net.start();
                mic = await capture(take);
                if(session !== me) mic.close();
            } catch(e) {
                if(session !== me) return;
                session = null;
                if(e.name === 'NotAllowedError') giveUp('blocked'); else otherWay('other', listenWithBrowser, Recognition);
            }
        })();
    }

    // When one way of listening fails, the other one takes over at once, if there is one and it has not failed too.
    let turned = -Infinity;
    function otherWay(why, start, can) {
        const at = performance.now();
        if(!can || at - turned < 15000) { giveUp(why); return; }
        turned = at;
        start();
    }

    // --- LISTENING WITH THE BROWSER ---
    function listenWithBrowser() {
        const r = new Recognition();
        const me = session = { stop: () => r.stop(), cancel: () => r.abort(), level: 0, get spoken() { return !!texts; } };
        const began = performance.now();
        let texts = null, error = '';
        r.lang = 'fi-FI';
        r.interimResults = true;
        r.maxAlternatives = 5;
        if(stay) render(); else setStatus('');
        r.onresult = (e) => {
            if(session !== me) return;
            works = true;
            // Some phones never send a final result, or send the sentence in parts.
            const parts = [...e.results], last = parts[parts.length - 1];
            const head = parts.slice(0, -1).map(p => p[0].transcript.trim()).filter(t => !last[0].transcript.trim().startsWith(t)).join(' ');
            texts = [...last].map((a, i) => ({ text: `${head} ${a.transcript}`.trim(), p: 0.5 ** i })).filter(t => t.text);
            words = quoted(texts); render();
        };
        r.onerror = (e) => { if(e.error === 'no-speech') works = true; error = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', network: 'net', 'no-speech': 'silent', 'language-not-supported': 'lang' }[e.error] || 'other'; };
        r.onend = () => {
            if(session !== me) return;
            session = null;
            quick = !texts && performance.now() - began < 500 ? quick + 1 : 0;
            if(texts && texts.length) act(texts);
            else if(stay && (!error || error === 'silent' || (error === 'other' && works)) && quick < 6) render(); // it only paused: keep() goes on
            else if(stay && error === 'blocked') giveUp(error);
            else if(error && error !== 'silent' && error !== 'blocked') otherWay(error, listenWithNet, canRun && Net.usable());
            else giveUp(error || 'silent');
        };
        // Some browsers have the recognition but nothing behind it, and never say so.
        setTimeout(() => { if(session === me && !texts) { session = null; try { r.abort(); } catch(e) {} if(stay && works) render(); else otherWay('net', listenWithNet, canRun && Net.usable()); } }, 12000);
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
        return '➜';
    }

    // The fields around a dart that the camera has seen, each with its distance in millimetres.
    function withNear(d) {
        const out = { val: d.val, mult: d.mult, hand: !!d.hand };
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
        return e && !e.outs && !e.bull && !e.player && e.darts && players[e.idx] && Online.controls(e.idx) ? e : null;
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
            sums: totalsFit(), x01: gameMode === 'x01', double: checkoutRule === 'double', score: p.score, typed, thrown: typed ? 0 : thrown.length, fix: Stand.state.on && !typed, still: Stand.state.on && !Stand.state.stirred && !thudded(),
            parts: typed ? (parts && parts.total === dartState[0].total && parts.step === now() ? parts.darts : null) : Stand.state.on ? thrown.map(withNear) : thrown,
            clock, target: clock ? p.score : gameMode === 'shanghai' ? p.history.length : 0, live: clock ? calculateScore(p.score, p).nextTarget : 0
        };
    }

    const isSure = (f) => f.p >= APPLY && f.heard >= 0.4;

    const ended = () => players.length > 0 && !gameActive && !Online.isPending();

    // Questions to the caller, and another game when this one is over.
    function answered(texts) {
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

    // What would come of it, without doing it yet.
    function foresee(texts) {
        if(!texts.length) return { do: 'none' };
        const parts = apart(texts).map(t => reading(t).plan);
        return { do: (parts.find(p => p.do !== 'none') || parts[0]).do, half: parts.some(p => p.half), sure: parts.every(p => p.sure) };
    }
    const apart = (texts) => { const m = moment(); return SpeechIntent.apart(texts, m.names, m.owed); };
    // more: it was said in the same breath as the dart before it.
    function reading(texts, more = false) {
        const ctx = { ...situation(), auto: true, now: { ...moment(texts[0].clear), more }, back: !!lastRound() }, ours = onPicked(SpeechIntent.ours(texts, ctx)), as = (plan) => ({ ctx, ours, plan });
        if(paused) { const o = SpeechIntent.decide(texts, ctx); return as(o.order === 'resume' ? o : { do: 'none' }); }
        const was = roundBefore(ours, true);
        if(was && was.sure) return as({ do: 'before', was, sure: true });
        const plan = SpeechIntent.decide(ours, ctx);
        if(plan.do !== 'order' && SpeechIntent.wished(ours)) return as({ do: 'wish', sure: true });
        if(!plan.next || ctx.now.turned < 4) return as(plan.next ? { do: 'none' } : plan); // nobody has thrown so soon
        const fresh = { ...situation(null), auto: true, now: ctx.now }; // not about the round that has just ended, but the first dart of the next one?
        return { ctx: fresh, ours, plan: SpeechIntent.decide(ours, fresh) };
    }

    // Does what was said. The same rules hold however it was heard.
    function act(all) {
        const asked = !session || !session.auto, quote = quoted(all);
        if(quote) showHeard(quote);
        let some = false, more = false;
        if(all.length) for(const texts of apart(all)) {
            const { ctx, ours, plan } = reading(texts, more);
            if(ended()) { if(plan.order === 'undo') obey('undo'); else answered(ours); some = true; continue; }
            if(!canThrow()) break;
            step = now();
            half = plan.half ? { what: plan.half, at: performance.now() } : plan.do === 'none' ? half : null;
            some = some || plan.do !== 'none';
            more = false;
            // With a dart opened to be put right (round.js) a field alone is about it. A dart of this round is picked there (onPicked).
            const box = Round.open && selectedSlot === null, sum = box && !!byId('round-now').querySelector('.round-sum'), field = box ? SpeechIntent.calls(ours[0].text) : null;
            if(sum && plan.bare) continue; // no dart is meant there
            if(!sum && field && field.length === 1 && (!(texts[0].clear < 0.4) || plan.do === 'enter')) { Round.put(field[0].val, field[0].mult); some = true; }
            else if(plan.do === 'order') obey(plan.order, plan.who, asked);
            else if(plan.do === 'before') putRight(plan.was, true);
            else if(plan.do === 'wish') answered(ours);
            else if(plan.do === 'enter' || plan.do === 'offer') { more = plan.bare && plan.do === 'enter'; put(plan, ctx, asked); }
            else if(plan.do === 'none' && point(ours)) some = true;
        }
        if(some) { acted = performance.now(); store(KNOWS, '1'); if(quote) flash(quote); }
        else if(asked) setStatus(quote ? `${say(hasTotal() ? 'typed' : 'none')}: ${quote}` : say('silent'));
        render();
    }

    function put(plan, ctx, asked) {
        const f = { action: plan.action, parts: plan.parts }, old = dartState;
        back = ctx.back ? lastRound() : null;
        // What was put in by hand is changed only by somebody who clearly puts it right.
        const can = !overHand(plan.action, back ? back.darts : old) || (plan.marked && plan.sure);
        // In a shared game another phone may have heard the same.
        if(!can || (plan.action.do === 'add' && Online.justCame(plan.action.darts))) return;
        // Asked for, and nothing is in yet: the best guess goes in.
        if(plan.do === 'offer' && !(asked && !old.some(isThrown))) { if(!back) { found = [f]; fade(offerInstead([old, result(f.action, old)])); } }
        else if(back) again(plan.action);
        else {
            soon = performance.now();
            enter(f, true, !(asked || plan.marked));
            if(!plan.sure || plan.doubt) offerInstead([dartState, old]);
        }
        back = null;
    }

    // --- ORDERS ---
    const shape = () => `${now()}:${JSON.stringify(dartState)}`, copy = () => JSON.parse(JSON.stringify(dartState));
    let did = null, gone = null; // { darts, at }: the round before the last change by voice, and what was taken back; both only as long as nothing else has happened

    function obey(what, who = -1, asked = false) {
        const any = dartState.some(isThrown), full = copy(), set = (darts) => { selectedSlot = null; dartState = darts; afterDartsChanged(); };
        if(what === 'pause' || what === 'resume') { if(!asked) pauseEar(what === 'pause'); return; }
        close();
        if(what === 'undo') {
            if(!canUndo()) return;
            if(did && did.at === shape()) set(did.darts); else manualPrev();
            gone = { darts: full, turn: !any, at: shape() };
            did = null;
            toast(say('undone'));
        } else if(what === 'clear') {
            if(!any) return;
            set(emptyDarts());
            gone = { darts: full, at: shape() };
            toast(say('cleared'));
        } else if(what === 'redo') {
            if(!gone || gone.at !== shape()) return;
            if(gone.turn) manualNext(); else set(gone.darts);
            gone = null;
            toast(say('redone'));
        } else if(what === 'next') {
            // The camera has often changed the turn already when it is said: then it is only told whose turn it is.
            const since = performance.now() - board.turned;
            if(!any && (who === currentPlayerIndex || since < 12000 || !(board.thuds.length || board.moved || since > 25000))) { if(asked) setStatus(say('empty')); return; }
            if(any && who === currentPlayerIndex && players.length > 1) return;
            manualNext();
        }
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
        if(!was.sure) { if(!auto) setStatus(say('none')); return; }
        if(isSame(was.action, was.entry.darts)) { close(); return; }
        back = was.entry;
        again(was.action);
        toast(say('fixed'));
        return true;
    }

    // What is on the screen goes away by itself, and so does what was only half heard.
    let fading = 0;
    function fade(slots) {
        const list = found, shown = status, state = JSON.stringify(dartState);
        clearTimeout(fading);
        fading = setTimeout(() => {
            if(found !== list || status !== shown || (session && !lasting()) || Net.state === 'loading') return;
            if(slots && JSON.stringify(dartState) === state) dropInstead(slots);
            close();
        }, 9000);
    }

    // The round after an action, starting from the darts that were in.
    function result(a, old) {
        const dart = (d, was) => was && (was.x !== undefined || was.hand) && was.val === d.val && was.mult === d.mult ? was : { val: d.val, mult: d.mult, missed: d.val === 0 }; // the camera knows where it is
        const out = emptyDarts();
        if(a.do === 'total') { Object.assign(out[0], { total: a.total, n: 3 }); return out; }
        if(a.do === 'darts') { (merged(a.darts, old) || a.darts.slice(0, 3)).forEach((d, i) => { out[i] = dart(d, old[i]); }); return out; }
        if(old[0].total === undefined) old.forEach((d, i) => { out[i] = d; });
        if(a.do === 'set') Object.entries(a.darts).forEach(([n, d]) => { out[n - 1] = dart(d, out[n - 1]); });
        else a.darts.forEach(d => { const k = out.findIndex(o => !isThrown(o)); if(k >= 0) out[k] = dart(d); });
        return out;
    }

    // "Tupla kakskyt, viis", and the camera has a one and a five: it was the one in between that it had missed.
    function merged(said, old) {
        const seen = old.filter(isThrown);
        if(!Stand.state.on || seen.length > 2 || said.length > 2 || old[0].total !== undefined || seen.some(d => d.x === undefined)) return null;
        const like = (a, b) => (a.val === b.val && a.mult === b.mult) || withNear(b).near[`${a.val}x${a.mult}`] <= 8, out = [];
        let i = 0, both = 0;
        for(const d of said) {
            const k = seen.findIndex((o, n) => n >= i && like(d, o));
            if(k >= 0) { out.push(...seen.slice(i, k)); i = k + 1; both++; }
            out.push(d);
        }
        out.push(...seen.slice(i));
        return both && out.length === 3 ? out : null;
    }

    // Puts a reading into the game. next: whether it may also end the turn, if that was said.
    function enter(f, next, auto = false) {
        const old = dartState, a = f.action;
        did = { darts: copy() };
        dartState = result(a, old);
        parts = a.do === 'total' && f.parts ? { darts: f.parts, total: a.total, step: now() } : null;
        selectedSlot = null;
        hideHint();
        afterDartsChanged();
        did.at = shape();
        if(a.do === 'total') { if(!inScoreView() && !cameraShown() && !Stand.state.on) switchMainView(2); }
        else Stand.said([0, 1, 2].filter(k => isThrown(dartState[k]) && dartState[k] !== old[k]), auto);
        if(a.next && next) { toast(label(a)); close(); manualNext(); }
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

    const overHand = (a, old) => { const now = result(a, old); return old.some((d, i) => d.hand && !sameDart(d, now[i])); };
    const whileFixing = (go) => { busyBack = true; try { go(); } finally { busyBack = false; } close(); };

    // Whether it says only what is in the game already.
    function isSame(a, old) {
        if(a.do === 'total') return a.total === (old[0].total !== undefined ? old[0].total : old.reduce((s, d) => s + d.val * d.mult, 0));
        const name = (d) => `${d.val}x${d.mult}`, all = (l) => l.map(name).sort().join();
        if(a.do === 'darts') return all(a.darts) === all(old.filter(isThrown));
        return a.do === 'set' && Object.entries(a.darts).every(([n, d]) => { const o = old[n - 1]; return o && isThrown(o) && o.total === undefined && name(o) === name(d); });
    }

    function prepare() { if(canHear()) Net.start(); }

    // Lets the caller speak, unless somebody is saying something.
    function giveWay() {
        if(!session) return true;
        if(stay && !session.auto && !session.spoken) { stopAll(); return true; } // it listens again after the caller
        return session.auto && !session.spoken; // the open microphone is deaf meanwhile
    }

    // --- BUTTONS ---
    function toggle() {
        if(isOn()) {
            stay = false;
            if(Stand.state.on && Stand.state.ear && canHear()) Stand.toggleEar(); // turns everything off
            else if(session && !session.auto && session.spoken) session.stop(); // what was just said still counts
            else { stopAll(); handsOff(); }
            render();
            return;
        }
        crashes = quick = 0; refused = false;
        if(Stand.state.on && canHear()) { if(!Stand.state.ear) Stand.toggleEar(); render(); return; }
        if(!canThrow()) return;
        Caller.quiet();
        stay = true;
        if(canHear()) { Net.start(); if(!saved(KNOWS)) toast(say('hint'), 5000); render(); }
        else listenOnce();
    }

    const isOn = () => stay || (!!session && !session.auto) || (Stand.state.on && Stand.state.ear && canHear() && !refused);

    function listenOnce() {
        stopAll();
        back = null;
        found = []; step = now();
        if(canRun && Net.usable()) listenWithNet();
        else if(Recognition) listenWithBrowser();
        else giveUp('net');
    }

    function stopAll() {
        const old = session;
        session = null;
        if(old) old.cancel();
    }

    function close() {
        if(!lasting()) stopAll();
        status = ''; found = [];
        render();
    }

    // What was heard is on the screen for a moment, so that it is clear why the score is what it is.
    function flash(text) {
        status = text;
        render();
        setTimeout(() => { if(status === text) { status = ''; render(); } }, 3500);
    }

    function setStatus(text) { status = text; render(); if(!session || lasting()) fade(); }

    function render() {
        byId('btn-mic').classList.toggle('live', stay || (!!session && !session.auto));
        byId('btn-mic').classList.toggle('ear', !!open && !paused);
        showHeard(lately);
        if(!session) byId('btn-mic').style.removeProperty('--level');
        // A word or two when nothing was understood. That it listens is seen on its button, and a score where the scores are.
        const bar = byId('voice-bar'), browser = !(canRun && Net.usable()), asked = !!session && !session.auto, getting = canRun && browser && (asked || Net.state === 'loading');
        if(!asked) words = '';
        const starting = !browser && canRun && Net.state === 'loading' && (asked || wanted());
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
        if(busyBack || (session && !session.auto && (Stand.state.on || stay))) return;
        if(status && step !== now()) close();
    }

    // The network needs several processor cores, and the page has to be loaded once more for them (isolate.js).
    // That happens at once when the page is opened, and only then: after the first touch it waits for the next visit.
    async function severalCores() {
        if(!canRun || window.crossOriginIsolated || !navigator.serviceWorker || !(navigator.hardwareConcurrency > 1) || Number(saved('darts_pro_voice_tries')) >= 2) return;
        let touched = false;
        ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, () => { touched = true; }, { once: true, capture: true }));
        try {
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

    return { whileFixing, toggle, close, turnChanged, download, keep, get on() { return isOn(); }, handsOff, canHear, prepare, giveWay, get soon() { return performance.now() - soon < 300; }, get listening() { return !session ? '' : session.auto ? 'open' : 'asked'; } };
})();
