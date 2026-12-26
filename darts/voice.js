// Say the round the way you would say it to a friend: "kakskyt, vitonen ja ykkönen", "satanelkyt",
// "ei vaan toka oli tupla kuus". Nothing is taken back by voice: that went off by accident too easily.
// Speech becomes text with a neural network on the device itself (speech/), or with the browser's own
// recognition until that has been downloaded. speech-intent.js finds out what the text means for the game.
const Voice = (() => {
    const RATE = 16000, MB = 96, MAX = 15, LONG = 7; // seconds
    const APPLY = 0.6; // how sure the reading must be to go in by itself
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canRun = !!(window.Worker && window.caches && window.AudioWorkletNode && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const saved = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };

    let parts = null; // the darts behind a round that went in as a sum
    let status = '', found = [], step = '', before = null, heardIn = null;
    let back = null, busyBack = false; // the round that was just ended, while it is being put right
    let session = null; // what is listening now: {stop, cancel, level}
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
        empty: 'Heitä ensin', typed: 'Sano koko kierros', fixed: 'Korjattu'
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
            worker = new Worker(`speech/worker.js?v=20${tries < 2 ? '' : '&one'}`);
            worker.onmessage = ({ data }) => {
                if(data.is === 'progress') { share = data.share; if(!known) render(); }
                else if(data.is === 'downloaded') store('darts_pro_voice_net', '1');
                else if(data.is === 'ready') {
                    if(tries < 2) store(TRIES, 0);
                    state = 'ready'; slow = data.pace > 0.3; late = data.pace > 0.9;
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

        function hear(audio, again = false) {
            start();
            return new Promise((ok, fail) => {
                const id = ++count;
                waiting.set(id, { ok, fail });
                worker.postMessage({ do: 'hear', id, audio, again, round: !dartState.some(isThrown) && (gameMode !== 'clock' || 'clock') }, [audio.buffer]);
            });
        }

        return { start, hear, get slow() { return slow; }, get late() { return late; }, get state() { return state; }, get share() { return share; }, usable: () => state === 'saved' || state === 'ready' || (state === 'loading' && !!saved('darts_pro_voice_net')) };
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

    let thudAt = -Infinity, thuds = 0, thudStep = ''; // darts heard to hit something: when, and how many in this turn
    let soon = -Infinity; // when something went in after a very short silence: more may be coming

    // --- THE MICROPHONE THAT STAYS OPEN ---
    // With the phone on a stand (stand.js) nobody taps anything: what is said is weighed against what the camera sees.
    // It is deaf while the caller speaks. What is said while the network is thinking waits in kept.
    let open = null; // { stream, ctx, take, kept, at: when it last gave sound }
    async function capture(take) {
        const mic = { stream: null, ctx: null, take, kept: [], at: performance.now(), close() {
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
                if(mic.take) { mic.take(data); return; }
                mic.kept.push(data);
                if(mic.kept.length > 80) mic.kept.shift(); // about five seconds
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
        listenWithNet(true);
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
            return meter.clean(out, from);
        };
        const ask = async () => {
            busy = true;
            asked = { to: meter.to, at: total };
            const audio = cut();
            try {
                const texts = await Net.hear(audio), ours = onPicked(SpeechIntent.ours(texts, situation()));
                if(session !== me) return;
                const text = texts.length ? texts[0].text : '';
                more = asked.to < meter.to || (texts.length && text.length - ours[0].text.length > 4); // somebody went on talking after it
                same = last && text && last[0] && last[0].text === text ? same + 1 : 0;
                last = ours;
                if(quoted(texts)) showHeard(quoted(texts));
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
            if(SpeechIntent.wished(last)) return true;
            const best = known(last, ctx)[0];
            return !!best && isSure(best) && best.p >= 0.75 && (SpeechIntent.whole(text, ctx) || (best.action.do === 'set' && (NAMED.test(text) || (!!ctx.fix && Object.keys(best.action.darts).every(n => n <= ctx.thrown)))));
        };
        const unfinished = () => !!last && last.length > 0 && (SpeechIntent.open(last[0].text, situation()) || SpeechIntent.previous(last[0].text, dartState.some(isThrown)) === '');
        async function finish() {
            if(over || session !== me) return;
            over = true;
            close();
            me.level = 0;
            if(!meter.speech) { session = null; if(!auto && !stay) setStatus(say('silent')); else render(); return; }
            try {
                while(busy) await new Promise(ok => setTimeout(ok, 30));
                if(session !== me) return;
                if(!last || (!early && asked.to < meter.to)) await ask(); // something was said after the last look
                if(session !== me) return;
                session = null;
                if(auto && meter.quiet < 0.7) soon = performance.now();
                const old = dartState, rev = now(), done = heard(last || [], auto);
                // The first word may have gone under the phone's own voice: what was there is a tap away.
                if(done && last && clipped && !back && rev === now() && canThrow()) offerInstead([dartState, old]);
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
            if(!chunks.length && !auto) { render(); if(!stay && navigator.vibrate) navigator.vibrate(25); }
            chunks.push(data); total += data.length;
            const begun = meter.speech, hits = meter.thuds.length;
            meter.add(data);
            if(meter.thuds.length > hits) {
                thudAt = performance.now();
                if(thudStep !== now()) { thudStep = now(); thuds = 0; }
                thuds++;
            }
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
                } else if(!busy && Net.state === 'ready' && asked.to < meter.to && (meter.quiet > 0.28 || (!Net.slow && !Tools.eco && total - Math.max(asked.at, meter.from) > RATE * 1.2))) ask().catch(() => {});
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
            if(texts && texts.length) heard(onPicked(texts));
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

    // The darts that what was heard is about.
    const subject = (e) => JSON.stringify(e ? e.darts : dartState);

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
    // A tap on a dart that was picked like this keeps it picked.
    function keepPicked(slot) {
        if(!pointing || pointing.slot !== slot || selectedSlot !== slot) return false;
        unpoint();
        return true;
    }

    // What the words mean, without taking back: "peru" and "kumoa" are still understood, so that they are not taken for something else.
    const known = (texts, ctx) => { const all = SpeechIntent.understand(texts, ctx); return all.length && all[0].action.do === 'undo' ? [] : all.filter(f => f.action.do !== 'undo'); };

    function heard(texts, auto = false) {
        if(answered(texts)) return;
        if(session === null && (Stand.state.on || auto || stay) && canThrow()) step = now(); // the darts may have been pulled out while somebody was speaking
        if(!canThrow() || step !== now()) { close(); return; }
        const was = roundBefore(texts, auto);
        if(was) return putRight(was, auto);
        let ctx = { ...situation(), auto };
        const typed = ctx.typed;
        let all = known(texts, ctx);
        back = lastRound();
        before = subject(back);
        // The round that was just pulled out is still being talked about.
        if(auto && back && all[0] && all[0].p >= 0.5 && (thudStep !== now() || !thuds) && (isSame(all[0].action) || wasIn(all[0].action, back))) { render(); return; }
        if(auto && back && !worthIt(all, texts, ctx)) { // not about the round that just ended: the first dart of the next one?
            back = null;
            before = subject(null);
            ctx = { ...situation(null), auto };
            all = known(texts, ctx);
            const a = all[0] && all[0].action;
            if(!a || a.do !== 'set' && a.do !== 'darts' || Object.values(a.darts).filter(d => d.val).length > 1) { render(); return; }
        }
        heardIn = ctx;
        const quote = quoted(texts);
        const isCommand = (f) => f.action.do === 'next';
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
            if(back) close(); // the turn has ended already
            else if(!dartState.some(isThrown)) setStatus(say('empty'));
            else { close(); manualNext(); }
            return;
        }
        // In a shared game another phone may have heard the same.
        if(best.action.do === 'add' && Online.justCame(best.action.darts)) { close(); return true; }
        // Three darts that were said one by one stay darts, so that one of them can still be put right.
        found = all.filter(f => !isCommand(f)).slice(0, 4).map(f => ctx.fix && f.action.do === 'total' && f.parts && f.parts.length === 3 ? { ...f, action: { do: 'darts', darts: f.parts } } : f);
        status = '';
        // What was put in by hand is not changed by the open microphone.
        if(auto && overHand(found[0].action, back ? back.darts : dartState)) { render(); return; }
        if(back) { if(sure) again(found[0].action); else render(); return sure; } // that round is not on the screen any more
        // The best guess goes in, and what else it could be is in the corner of the dart (offerInstead).
        // What the open microphone only half heard, or what the camera does not agree with, stays in the corner.
        const old = dartState, states = found.map(f => result(f.action, old));
        if(auto && (!sure || contradicts(best, ctx) || doubted(best, texts, ctx) || tooEarly(best.action))) {
            fade(offerInstead([old, ...states]));
        } else {
            enter(found[0], sure, auto);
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
        if(auto && overHand(was.action, was.entry.darts)) { render(); return; }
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
        if(a.do === 'next') return !back && isTurnOver();
        if(!a.darts && a.do !== 'total') return false;
        if(best.p >= 0.5 && isSame(a)) return false; // the camera and the player agree
        // "Okei, tripla neljätoista" sounds like "toka", but that dart is in already, and the second one is far from it.
        if(!back && a.do === 'set' && ctx.fix && !PUTS_RIGHT.test(` ${texts[0].text.toLowerCase().replace(/[.,!?]/g, ' ')} `) && Object.entries(a.darts).every(([n, d]) => !nearly(ctx, n, d) && dartState.some((o, i) => i !== n - 1 && o.x !== undefined && o.val === d.val && o.mult === d.mult))) return false;
        // One dart does not make another round of the last one, when that was given as a number: it is the first of the next.
        if(back && a.do === 'darts' && a.darts.length < 3 && ctx.typed) return false;
        // After the round only what fits its darts: the next player may be talking already.
        return seen || !back || (a.do === 'set' ? isSure(best) && Object.entries(a.darts).every(([n, d]) => NAMED.test(texts[0].text) || nearly(ctx, n, d)) : isSure(best) && !contradicts(best, ctx));
    }
    // Said among other words or not heard well, but right beside what the camera saw: that is about the dart.
    function beside(best, texts, ctx) {
        const a = best && best.action;
        return !!a && a.do === 'set' && best.p >= APPLY && !!ctx.fix && !(ctx.auto && SpeechIntent.idle(texts[0].text)) && Object.entries(a.darts).every(([n, d]) => nearly(ctx, n, d)) && SpeechIntent.scored(texts[0].text);
    }
    const PUTS_RIGHT = / (oli|olikin|on|meni|ei|eiku|eikun|eikä|vaan|väärin|korjaa|was|is|not|no) /;
    const NAMED = /(eka|toka|vika|ensim|toi[sn]|kolma|viime|first|second|third|last|vaan|eikä|but|not) ?/i; // tells which dart is meant
    function nearly(ctx, n, d) {
        const p = ctx.parts && ctx.parts[n - 1];
        return !!p && !!p.near && p.near[`${d.val}x${d.mult}`] <= 8;
    }

    // What the camera has seen well is not wiped away by a mere "ohi", which noise is often heard as,
    // nor by several darts that are nothing like it while the round is still going on.
    const MEANT = / (oli|olikin|on|meni|eiku|eikun|vaan|väärin|korjaa|was|is) /; // "ei ohi" alone is talk
    function doubted({ action: a, parts: three }, texts, ctx) {
        const text = ` ${texts[0].text.toLowerCase().replace(/[.,!?]/g, ' ')} `;
        // "Eikö tripla seiska?" before anything has landed is about the round before.
        if(Stand.state.on && !dartState.some(isThrown) && / eikö /.test(text)) return true;
        if(!ctx.fix || !ctx.parts) return false;
        const seen = ctx.parts.filter(d => d.near && d.val), worth = (d) => d.val * d.mult;
        if(a.do === 'set') return !MEANT.test(text) && !NAMED.test(text) && Object.entries(a.darts).some(([n, d]) => { const p = ctx.parts[n - 1]; return !d.val && p && p.near && p.val; });
        // A bare number does not take the place of darts that have been seen: "seitsemän, viisi" while they land is no 75,
        // and "kaksikymmentä, viisi" of three that are in no 25. A sum that is called one, or that is too much for one dart or two of these, is.
        if(a.do === 'total') {
            if(!seen.length || (three && three.length === 3) || / (yhteensä|summa|total) /.test(text)) return false;
            const all = seen.reduce((n, d) => n + worth(d), 0);
            return ctx.parts.length < 3 || a.total <= 60 || (!MEANT.test(text) && seen.some(d => all - worth(d) === a.total));
        }
        return a.do === 'darts' && ctx.parts.length < 3 && a.darts.length > 1 && seen.some(p => !a.darts.some(d => p.near[`${d.val}x${d.mult}`] <= 8));
    }

    const thudded = () => performance.now() - thudAt < 8000;

    // A field that the camera has not seen, and nothing has moved at the board: somebody says what is aimed at.
    function tooEarly(a) {
        if(a.next || !Stand.state.on) return false;
        const at = (k) => a.do === 'set' ? k - 1 : a.do === 'add' ? 0 : Number(k), news = a.do === 'add' ? a.darts : Object.entries(a.darts || {}).filter(([k]) => !isThrown(dartState[at(k)])).map(([, d]) => d);
        const thud = thudded();
        if(!news.length || (!Stand.state.stirred && !thud && news.some(d => d.val))) return news.length > 0;
        if(Stand.state.hunting) return false;
        // The camera is watching and sees nothing new: a miss is heard as it hits the wall, and three darts are heard more than once.
        if(news.every(d => !d.val) && !thud) return true;
        return news.length > 1 && (thudStep === now() ? thuds : 0) + Stand.state.tips.length < news.length - 1;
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

    // Three darts are in the board, and what was heard is far from all that the camera could have seen: that is asked first.
    function contradicts(f, ctx) {
        const a = f.action;
        if(!ctx.fix || !ctx.parts || ctx.parts.length < 3) return false;
        // The whole round, or a sum that no single dart makes, said clearly: the player knows better.
        if(f.p >= 0.75 && f.heard >= 0.6 && (a.do === 'total' ? a.total > 20 : a.darts && a.darts.length === 3)) return false;
        if(a.do === 'total') return true;
        return a.do === 'darts' && a.darts.filter((d, i) => !nearly(ctx, i + 1, d)).length > 1;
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
        dartState = result(a, old);
        parts = a.do === 'total' && f.parts ? { darts: f.parts, total: a.total, step: now() } : null;
        selectedSlot = null;
        hideHint();
        afterDartsChanged();
        if(a.do === 'total') { if(!inScoreView() && !cameraShown() && !Stand.state.on) switchMainView(2); }
        else Stand.said([0, 1, 2].filter(k => isThrown(dartState[k]) && dartState[k] !== old[k]), auto);
        if(a.next && next) { toast(label(a)); close(); manualNext(); }
    }

    // It was not sure, so it has something in its corner. If the same sound heard another way gives the same round, that is not needed.
    // Not on one processor core alone: there it would come many seconds later.
    async function lookAgain(audio, texts) {
        const list = found, state = JSON.stringify(dartState), ctx = heardIn;
        try {
            const more = await Net.hear(audio, true);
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
            const more = await Net.hear(audio, true);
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

    const overHand = (a, old) => { const now = result(a, old); return old.some((d, i) => d.hand && !sameDart(d, now[i])); };
    const whileFixing = (go) => { busyBack = true; try { go(); } finally { busyBack = false; } close(); };

    const wasIn = (a, e) => (a.do === 'darts' || a.do === 'set') && e.darts[0].total === undefined && Object.values(a.darts).every(d => e.darts.some(o => o.val === d.val && o.mult === d.mult));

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
        byId('btn-mic').classList.toggle('ear', !!open);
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

    return { keepPicked, whileFixing, toggle, close, turnChanged, download, keep, get on() { return isOn(); }, handsOff, canHear, prepare, giveWay, get soon() { return performance.now() - soon < 300; }, get listening() { return !session ? '' : session.auto ? 'open' : 'asked'; } };
})();
