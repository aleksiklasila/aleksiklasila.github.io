// Say the round the way you would say it to a friend, in English or Finnish: "kakskyt, vitonen ja ykkönen",
// "two triple twenties and a miss", "satanelkyt", "no wait, the second was a double six", "undo that".
// Speech becomes text with a neural network on the device itself (speech/), or with the browser's own
// recognition until that has been downloaded. speech-intent.js finds out what the text means for the game.
const Voice = (() => {
    const RATE = 16000, MB = 442, MAX = 15; // seconds
    const APPLY = 0.6; // how sure the reading must be to go in by itself
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canRun = !!(window.Worker && window.caches && window.AudioWorkletNode && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const saved = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };

    let lang = saved('darts_pro_voice_lang') || (/^fi/i.test(navigator.language) ? 'fi' : 'en');
    let parts = null; // the darts behind a round that went in as a sum
    let status = '', found = [], chosen = -1, step = '', before = null, heardIn = null;
    let session = null; // what is listening now: {stop, cancel, level}

    const T = {
        en: {
            wait: 'One moment…', listen: 'Listening… say the round your own way', think: 'Working it out…', right: 'Is this right?', none: 'I could not find a score in that.', silent: 'Nothing heard.', which: 'Which one?',
            blocked: 'Allow the microphone for this page.', net: 'Speech recognition needs a connection.', other: 'Speech recognition failed. Try again.', lang: 'This device cannot listen to this language.',
            unsupported: 'This browser cannot listen. Try Chrome.', get: `Better listening (${MB} MB)`, loading: 'Downloading better listening', ready: 'Better listening is ready.', failed: 'The download failed. Try again on a good connection.',
            undone: 'Undone', empty: 'Say or throw the round first.', typed: 'This round was given as one number. Say the whole round again.'
        },
        fi: {
            wait: 'Hetki…', listen: 'Kuuntelen… sano kierros omin sanoin', think: 'Mietin…', right: 'Onko tämä oikein?', none: 'En löytänyt tuosta pisteitä.', silent: 'En kuullut mitään.', which: 'Kumpi?',
            blocked: 'Salli mikrofoni tälle sivulle.', net: 'Puheentunnistus vaatii yhteyden.', other: 'Puheentunnistus ei onnistunut. Yritä uudelleen.', lang: 'Laite ei tunnista tätä kieltä.',
            unsupported: 'Tämä selain ei osaa kuunnella. Kokeile Chromea.', get: `Parempi kuuntelu (${MB} Mt)`, loading: 'Ladataan parempaa kuuntelua', ready: 'Parempi kuuntelu on valmis.', failed: 'Lataus ei onnistunut. Yritä uudelleen hyvällä yhteydellä.',
            undone: 'Peruttu', empty: 'Sano tai heitä kierros ensin.', typed: 'Kierros annettiin yhtenä lukuna. Sano koko kierros uudelleen.'
        }
    };
    const say = (key) => T[lang][key];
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
            worker = new Worker(`speech/worker.js?v=10${tries < 2 ? '' : '&one'}`);
            worker.onmessage = ({ data }) => {
                if(data.is === 'progress') { share = data.share; if(!known) render(); }
                else if(data.is === 'downloaded') store('darts_pro_voice_net', '1');
                else if(data.is === 'ready') {
                    if(tries < 2) store(TRIES, 0);
                    state = 'ready'; slow = data.provider !== 'webgpu'; late = slow && !(data.threads > 2);
                    if(slow && !window.crossOriginIsolated && navigator.serviceWorker) navigator.serviceWorker.register('isolate.js').catch(() => {}); // faster from the next visit on
                    if(!known) { toast(say('ready'), 4000); render(); }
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
                worker.postMessage({ do: 'hear', id, audio, before, again, finnish: lang === 'fi' }, [audio.buffer]);
            });
        }

        return { start, hear, get slow() { return slow; }, get late() { return late; }, get state() { return state; }, get share() { return share; }, usable: () => state === 'saved' || state === 'ready' || (state === 'loading' && !!saved('darts_pro_voice_net')) };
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

    let earlier = null; // the last round that was understood, up to four seconds of it
    function listenWithNet() {
        const me = session = { stop: () => finish(), cancel: () => { over = true; close(); }, level: 0 };
        let stream = null, ctx = null, over = false, busy = false, total = 0, asked = { to: -1, at: -1 }, last = null, same = 0;
        const chunks = [], meter = speechMeter();
        setStatus(say('wait'));

        const close = () => {
            if(stream) stream.getTracks().forEach(t => t.stop());
            if(ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
            stream = ctx = null;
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
                const texts = await Net.hear(audio, earlier);
                if(session !== me) return;
                const text = texts.length ? texts[0].text : '';
                same = last && text && last[0] && last[0].text === text ? same + 1 : 0;
                last = texts;
                if(!over && text) setStatus(`“${text}”`);
            } finally { busy = false; }
        };
        // A whole round has been said: no need to wait for more.
        const enough = () => !!last && last.length > 0 && asked.to >= meter.to && SpeechIntent.whole(last[0].text, situation());
        const unfinished = () => !!last && last.length > 0 && SpeechIntent.open(last[0].text, situation());
        async function finish() {
            if(over || session !== me) return;
            over = true;
            close();
            me.level = 0;
            if(!meter.speech) { session = null; setStatus(say('silent')); return; }
            if(!last || asked.to < meter.to) setStatus(say('think'));
            try {
                while(busy) await new Promise(ok => setTimeout(ok, 30));
                if(session !== me) return;
                if(!last || asked.to < meter.to) await ask(); // something was said after the last look
                if(session !== me) return;
                session = null;
                const done = heard(last || []);
                if(done) earlier = cut().slice(0, Math.max(0, meter.to - meter.from) + RATE * 0.6).slice(-RATE * 4);
                if(lang !== 'fi' || Net.late) return;
                if(done === false) lookAgain(cut(), last);
                else if(done && chosen === 0 && (found[0].p < 0.75 || found[0].heard < 0.5)) lookAfter(cut(), last);
            } catch(e) {
                if(session !== me) return;
                session = null;
                setStatus(say('other'));
            }
        }

        (async () => {
            try {
                Net.start();
                stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
                if(session !== me) { close(); return; }
                ctx = new AudioContext({ sampleRate: RATE });
                await ctx.audioWorklet.addModule(TAP);
                if(session !== me) { close(); return; }
                const tap = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0 });
                tap.port.onmessage = ({ data }) => {
                    if(over || session !== me) return;
                    if(!chunks.length) { setStatus(say('listen')); if(navigator.vibrate) navigator.vibrate(25); }
                    chunks.push(data); total += data.length;
                    meter.add(data);
                    me.level = meter.level;
                    byId('btn-mic').style.setProperty('--level', meter.level.toFixed(2));
                    const time = total / RATE;
                    if(!meter.speech) { if(time > 8) finish(); return; }
                    // A slow look tells whether the round is whole, so more may be said until it is done.
                    if(Net.slow && busy && asked.to >= meter.to && meter.quiet < 6 && time < MAX) { if(meter.quiet > 1.5) setStatus(say('think')); return; }
                    if(time > MAX || meter.quiet > (enough() ? 0.9 : unfinished() ? 3 : 1.5)) { finish(); return; }
                    // In a loud room there is no silence: done when the words stay the same.
                    if(same >= 2 && meter.quiet < 0.35) { finish(); return; }
                    if(busy || Net.state !== 'ready') return;
                    // The words appear while speaking. Where one look takes seconds, the first one waits for a pause.
                    const [pause, every] = Net.slow ? [0.6, 6] : [0.35, 1.2];
                    if(asked.to < meter.to && (meter.quiet > pause || total - Math.max(asked.at, meter.from) > RATE * every)) ask().catch(() => {});
                };
                ctx.createMediaStreamSource(stream).connect(tap);
                await ctx.resume();
            } catch(e) {
                close();
                if(session !== me) return;
                session = null;
                setStatus(say(e.name === 'NotAllowedError' ? 'blocked' : 'other'));
            }
        })();
    }

    // --- LISTENING WITH THE BROWSER ---
    function listenWithBrowser() {
        const r = new Recognition();
        const me = session = { stop: () => r.stop(), cancel: () => r.abort(), level: 0 };
        let texts = null, error = '';
        r.lang = lang === 'fi' ? 'fi-FI' : 'en-US';
        r.interimResults = true;
        r.maxAlternatives = 5;
        setStatus(say('listen'));
        r.onresult = (e) => {
            if(session !== me) return;
            // Some phones never send a final result, or send the sentence in parts.
            const parts = [...e.results], last = parts[parts.length - 1];
            const head = parts.slice(0, -1).map(p => p[0].transcript.trim()).filter(t => !last[0].transcript.trim().startsWith(t)).join(' ');
            texts = [...last].map((a, i) => ({ text: `${head} ${a.transcript}`.trim(), p: 0.5 ** i })).filter(t => t.text);
            if(texts.length) setStatus(`“${texts[0].text}”`);
        };
        r.onerror = (e) => { error = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', network: 'net', 'no-speech': 'silent', 'language-not-supported': 'lang' }[e.error] || 'other'; };
        r.onend = () => {
            if(session !== me) return;
            session = null;
            if(texts && texts.length) heard(texts);
            else setStatus(say(error || 'silent'));
        };
        try { r.start(); } catch(e) { session = null; setStatus(say('other')); }
    }

    // --- FROM WORDS TO THE GAME ---
    const fieldName = (d) => d.val ? dartLabel({ v: d.val, m: d.mult }) : 'Miss';
    function label(a) {
        const list = (darts) => darts.map(fieldName).join(' · '), end = a.next ? ' ➜' : '';
        if(a.do === 'total') return (a.total === SpeechIntent.BUST ? 'Bust' : `${a.total}`) + end;
        if(a.do === 'darts') return list(a.darts) + end;
        if(a.do === 'add') return `+ ${list(a.darts)}${end}`;
        if(a.do === 'set') return Object.entries(a.darts).map(([n, d]) => `${n}. ${fieldName(d)}`).join(' · ') + end;
        return a.do === 'undo' ? '↶' : '➜';
    }

    // What the words can mean just now.
    function situation() {
        const typed = hasTotal(), p = players[currentPlayerIndex], thrown = dartState.filter(isThrown), clock = gameMode === 'clock';
        return {
            sums: totalsFit(), x01: gameMode === 'x01', double: checkoutRule === 'double', score: p.score, typed, thrown: typed ? 0 : thrown.length,
            parts: typed ? (parts && parts.total === dartState[0].total && parts.step === now() ? parts.darts : null) : thrown,
            clock, target: clock ? p.score : gameMode === 'shanghai' ? p.history.length : 0, live: clock ? calculateScore(p.score, p).nextTarget : 0
        };
    }

    const isSure = (f) => f.p >= APPLY && f.heard >= 0.4;

    function heard(texts) {
        if(!canThrow() || step !== now()) { close(); return; }
        const ctx = situation(), typed = ctx.typed;
        const all = SpeechIntent.understand(texts, ctx);
        before = JSON.stringify(dartState);
        heardIn = ctx;
        const quote = texts.length && texts[0].text ? `“${texts[0].text}”` : '';
        const isCommand = (f) => f.action.do === 'undo' || f.action.do === 'next';
        if(!all.length) {
            const single = typed && texts.some(t => SpeechIntent.read(t.text, ctx).length); // "the second was a five" of a round given as one number
            setStatus(quote ? `${quote} – ${say(single ? 'typed' : 'none')}` : say('silent'));
            return;
        }
        const best = all[0], sure = isSure(best);
        if(isCommand(best)) {
            if(best.p < 0.75 || best.heard < 0.6) { setStatus(`${quote} – ${say('none')}`); return; }
            if(best.action.do === 'undo') { close(); manualPrev(); toast(say('undone')); }
            else if(!dartState.some(isThrown)) setStatus(`${quote} – ${say('empty')}`);
            else { close(); manualNext(); }
            return;
        }
        found = all.filter(f => !isCommand(f)).slice(0, 4).map(f => ({ ...f, label: label(f.action) }));
        if(sure) { status = quote; choose(0); }
        else setStatus(`${quote} ${say('which')}`);
        return sure;
    }

    // The choices are on the screen already. If the same sound heard another way puts the first one first too, it goes in.
    // Not on one processor core alone: there it would come many seconds later.
    async function lookAgain(audio, texts) {
        const list = found, still = () => found === list && chosen === -1 && !session && canThrow() && step === now() && JSON.stringify(dartState) === before;
        try {
            const more = await Net.hear(audio, null, true);
            if(still() && SpeechIntent.agree(texts, more, situation(), isSure)) { status = `“${texts[0].text}”`; choose(0); }
        } catch(e) {} // the choices stay
    }

    // It went in, but not with much certainty. If the same sound is surely something else another way, that is offered too.
    async function lookAfter(audio, texts) {
        const list = found, at = step, now0 = JSON.stringify(dartState), ctx = heardIn;
        try {
            const more = await Net.hear(audio, null, true);
            if(found !== list || chosen !== 0 || session || !canThrow() || at !== now() || JSON.stringify(dartState) !== now0) return;
            const b = SpeechIntent.other(list[0], more, ctx, isSure);
            if(!b) return;
            const name = label(b.action);
            if(!list.some(f => f.label === name)) found = [list[0], { ...b, label: name }, ...list.slice(1, 3)];
            setStatus(`“${texts[0].text}” ${say('right')}`);
        } catch(e) {}
    }

    function choose(i) {
        // The turn may have moved on since this was said.
        if(!found[i] || !canThrow() || step !== now()) { close(); return; }
        const a = found[i].action;
        chosen = i;
        dartState = JSON.parse(before); // another reading replaces the first one, not adds to it
        if(a.do === 'total') {
            setTotal(a.total);
            parts = found[i].parts ? { darts: found[i].parts, total: a.total, step: now() } : null;
            if(!inScoreView()) switchMainView(2);
        } else if(a.do === 'darts') setDarts(a.darts);
        else {
            const slots = a.do === 'set' ? Object.entries(a.darts).map(([n, d]) => [n - 1, d])
                : dartState.map((d, k) => isThrown(d) ? -1 : k).filter(k => k >= 0).slice(0, a.darts.length).map((k, j) => [k, a.darts[j]]);
            slots.forEach(([k, d]) => { dartState[k] = { val: d.val, mult: d.mult, missed: d.val === 0 }; });
            selectedSlot = null;
            hideHint();
            afterDartsChanged();
        }
        if(a.next) { toast(found[i].label); close(); manualNext(); }
        else render();
    }

    // --- BUTTONS ---
    function toggle() {
        if(session) { session.stop(); return; }
        if(!canThrow()) return;
        found = []; chosen = -1; step = now();
        if(canRun && Net.usable()) listenWithNet();
        else if(Recognition) listenWithBrowser();
        else setStatus(say(canRun ? 'get' : 'unsupported'));
    }

    function setLang(l) {
        lang = l;
        store('darts_pro_voice_lang', l);
        stopAll();
        toggle();
    }

    function stopAll() {
        const old = session;
        session = null;
        if(old) old.cancel();
    }

    function close() {
        stopAll();
        status = ''; found = []; chosen = -1;
        render();
    }

    function setStatus(text) { status = text; render(); }

    function render() {
        byId('btn-mic').classList.toggle('live', !!session);
        if(!session) byId('btn-mic').style.removeProperty('--level');
        const bar = byId('voice-bar'), browser = !(canRun && Net.usable());
        bar.style.display = status ? 'flex' : 'none';
        const offer = !status || !canRun || !browser ? '' : Net.state === 'loading'
            ? `<span class="voice-load"><i style="width:${Net.share}%"></i><b>${say('loading')} ${Net.share} %</b></span>`
            : `<button type="button" class="voice-pick voice-get" onclick="Voice.download()">↓ ${say('get')}</button>`;
        bar.innerHTML = !status ? '' : `
            <span class="voice-text">${escapeHtml(status)}</span>
            ${found.length > 1 || (found.length && chosen < 0) ? found.map((f, i) => `<button type="button" class="voice-pick ${i === chosen ? 'active' : ''}" onclick="Voice.choose(${i})">${escapeHtml(f.label)}</button>`).join('') : ''}
            ${browser && Recognition ? `<button type="button" class="voice-pick voice-lang" onclick="Voice.setLang('${lang === 'fi' ? 'en' : 'fi'}')" title="Switch language">${lang === 'fi' ? 'FI ⇄ EN' : 'EN ⇄ FI'}</button>` : ''}
            ${offer}
            <button type="button" class="voice-pick" onclick="Voice.close()" aria-label="Close">✕</button>`;
        renderDarts();
    }

    function download() { Net.start(); render(); }

    // A new turn clears what was heard in the last one.
    function turnChanged() {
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
    if(canRun && Net.state === 'saved') window.addEventListener('load', () => setTimeout(Net.start, 1500));

    return { toggle, choose, setLang, close, turnChanged, download };
})();
