// The caller: says out loud what goes into the game, in Finnish, with the voice of the device.
// It watches the game itself, so it does not matter whether a score came from the camera, the voice, a tap or another phone.
// Only the scores, the darts and the names, and how much of that is chosen with its button:
// low: the round and who throws next; mid: also every dart; high: also what is left and the way out:
// "Pelaaja Aleksi. 100. Tripla 20, tupla 20." - "20." - "5." - "1. 26. Jäljellä 74." - "Pelaaja Anselmi. 40. Tupla 20."
const Caller = (() => {
    const SOUND = 'darts_pro_sound', LEVELS = ['off', 'low', 'mid', 'high'];
    const W = {
        tag: 'fi-FI', miss: 'ohi', bull: 'bulli', outer: 'ulkobulli', ring: ['', '', 'tupla ', 'tripla '], none: 'ei pisteitä', bust: 'yli', game: 'peli!', cabin: 'mökki',
        player: 'pelaaja', left: (n) => `jäljellä ${n}`, marks: (n) => !n ? 'ei merkkejä' : n === 1 ? 'yksi merkki' : `${n} merkkiä`, aim: (n) => n === 21 ? 'seuraavaksi bulli' : `seuraavaksi ${n}`, done: 'valmis'
    };
    const get = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };
    let seen = null, timer = 0, over = ''; // the game as it was last called; the round that has been summed up already
    let waiting = false, talking = 0, until = 0, hushed = 0, waited = 0, unlocked = false;

    // Until the button has been used, there is sound only with the camera on. In a shared game the host's phone speaks,
    // and another one only if that is chosen there.
    let here = ''; // chosen on a guest's phone in a shared game
    const following = () => Online.coop && Online.isGuest();
    function level() {
        if(following()) return here || 'off';
        const v = get(SOUND) || (get('darts_pro_cam_mute') ? 'off' : '');
        return v === 'on' ? 'mid' : LEVELS.includes(v) ? v : Stand.state.on || Online.coop ? 'mid' : 'off';
    }
    const on = () => level() !== 'off', atLeast = (l) => LEVELS.indexOf(level()) >= LEVELS.indexOf(l);

    // --- THE GAME IN WORDS ---
    const field = (d, w) => !d.val ? w.miss : d.val === 50 ? w.bull : d.val === 25 ? (d.mult === 2 ? w.bull : w.outer) : `${w.ring[d.mult] || ''}${d.val}`;
    const turns = () => players.map(p => (p.turnLogs || []).length);
    const lastLog = (p) => JSON.stringify((p.turnLogs || []).slice(-1));

    function snapshot() {
        return { id: currentGameId, names: players.map(p => p.name).join(), turns: turns(), logs: players.map(lastLog), darts: JSON.stringify(dartState), who: currentPlayerIndex, active: gameActive, bull: bullOff ? bullOff.length : -1 };
    }

    // The sum of a round that is in the books.
    function result(p, w) {
        const log = (p.turnLogs || []).slice(-1)[0], h = p.history;
        if(!log) return '';
        if(gameMode === 'cricket' || gameMode === 'clock') return '';
        if(gameMode === 'shanghai') return `${h[h.length - 1] - h[h.length - 2] || w.none}`;
        const sum = log.reduce((a, d) => a + (d.t !== undefined ? d.t : d.v * d.m), 0);
        if(gameMode === 'x01' && !p.finished && h[h.length - 1] === h[h.length - 2] && sum !== 0) return w.bust;
        return isCabin(log.map(d => ({ val: d.v, mult: d.m }))) ? w.cabin : `${sum || w.none}`;
    }

    // 5, 20 and 1: the commonest round of all has a name of its own.
    const isCabin = (darts) => (gameMode === 'x01' || gameMode === 'countup') && darts.length === 3 && darts.every(d => d.mult === 1) && darts.map(d => d.val).sort((a, b) => a - b).join() === '1,5,20';

    // The same while the darts are still in the board.
    function soFar(w) {
        const p = players[currentPlayerIndex], res = calculateScore(p.score, p);
        if(res.isBust) return w.bust;
        const sum = hasTotal() ? dartState[0].total : dartState.reduce((a, d) => a + d.val * d.mult, 0);
        const points = gameMode === 'cricket' ? w.marks(res.turnMarks) : gameMode === 'clock' ? (res.isWin ? '' : w.aim(res.nextTarget)) : isCabin(dartState) ? w.cabin : `${(gameMode === 'shanghai' ? res.turnPts : sum) || w.none}`;
        return res.isWin && gameMode !== 'countup' && (gameMode !== 'shanghai' || res.isShanghai) ? `${points} ${w.game}` : points;
    }

    // "T20" in words.
    const spot = (label, w) => /^[TD]/.test(label) ? `${w.ring[label[0] === 'T' ? 3 : 2]}${label.slice(1)}` : label === 'Bull' ? w.bull : label === '25' ? w.outer : label;

    // What is said comes in parts, each with its kind, so that the less important ones can be left out when the game goes on.
    const P = (k, t) => t ? { k, t } : null;

    // What finishes the game from here, if that can be done with the darts that are left.
    function finish(w, whole) {
        if(gameMode !== 'x01' || hasTotal()) return '';
        const p = players[currentPlayerIndex], rem = calculateScore(p.score, p).rem, way = getCheckoutHint(rem, dartState.filter(d => !isThrown(d)).length, checkoutRule);
        const route = way && way.map(l => spot(l, w)).join(', ');
        return !way ? '' : whole ? `${w.left(rem)}. ${route}` : [P('left', `${rem}`), P('way', route)];
    }

    let spoken = ''; // what was said last, for "sano uudestaan"

    // Answers to questions (speech-intent.js, wish).
    function tell(what) {
        if(!players.length) return;
        const w = W, p = players[currentPlayerIndex], res = calculateScore(p.score, p);
        const target = gameMode === 'clock' ? w.aim(res.nextTarget) : gameMode === 'shanghai' ? w.aim(p.history.length) : '';
        const state = players.map(o => `${o.name} ${gameMode === 'clock' ? (o.finished ? w.done : o.score === 21 ? w.bull : o.score) : o === p && gameActive ? res.rem : o.score}`).join(', ');
        const text = what === 'repeat' && spoken ? spoken : what === 'who' ? p.name : what === 'aim' ? finish(w, true) || target || (gameMode === 'x01' ? `${w.left(res.rem)}, ${w.ring[3]}20` : state) : what === 'left' ? (gameMode === 'x01' ? w.left(res.rem) : target || state) : state;
        if(on()) speak(text, true); else toast(text, 4000);
    }

    // Whose turn it is, from what, and how to finish.
    function upNext(w) {
        const p = players[currentPlayerIndex], high = atLeast('high') && !bullOff, x01 = gameMode === 'x01';
        const need = !high ? '' : x01 ? finish(w, false) || (players.length > 1 ? P('left', `${p.score}`) : '') : gameMode === 'clock' ? P('way', w.aim(p.score)) : '';
        return [players.length > 1 ? P('who', `${w.player} ${p.name}`) : '', need].flat().filter(Boolean);
    }

    // What is left after a round.
    const after = (n, w) => atLeast('high') && gameMode === 'x01' && n > 0 ? P('left', w.left(n)) : '';

    let held = null; // a correction that is not said yet: {before, timer}. Whoever put one dart right may go on to the next.

    // Called after every change; what belongs together (a turn taken back, put right and closed again) is one change.
    function look() {
        clearTimeout(timer);
        timer = setTimeout(call, 60);
    }

    function call() {
        if(!players.length) { seen = null; return; }
        if(on()) learn();
        const old = seen, now = seen = snapshot(), w = W, first = held;
        if(held) { clearTimeout(held.timer); held = null; }
        if(!old || old.id !== now.id || old.names !== now.names || old.bull !== now.bull) {
            over = '';
            const begun = (old || performance.now() > 1500) && gameActive && now.turns.every(n => !n) && !dartState.some(isThrown);
            if(begun && players.length > 1 && ((old && old.id === now.id) || !bullOff || !bullOff.length)) speak(upNext(w));
            return;
        }
        if(bullOff) return;
        const count = (l) => l.reduce((a, b) => a + b, 0), grown = count(now.turns) - count(old.turns);
        if(grown === 1) {
            const p = players[now.turns.findIndex((n, i) => n > old.turns[i])], sum = result(p, w), told = over === `${key0(old)}:${sum}`;
            const won = p.finished && (gameMode !== 'countup' && gameMode !== 'shanghai') && players.filter(o => o.finished).length === 1;
            if(gameActive) { speak([told ? '' : P('sum', sum), told || p.finished || sum === w.bust ? '' : after(p.score, w), won ? P('sum', [told ? '' : w.game, p.name].filter(Boolean).join(' ')) : p.finished ? P('sum', w.done) : upNext(w)]); return; } // the others may still play on
            const best = getGameWinnerOrder({ gameMode, startScore: startScoreVal, players })[0] || p;
            speak([told ? '' : P('sum', sum), P('sum', [told && won ? '' : w.game, best.name].filter(Boolean).join(' '))]);
        } else if(grown < 0 || grown > 1) return; // taken back, or caught up with another phone
        else {
            const i = now.logs.findIndex((l, k) => l !== old.logs[k]);
            if(i !== -1) speak([P('fix', result(players[i], w)), after(players[i].score, w)]); // a round in the books was put right
            else if(now.darts !== old.darts && gameActive) darts(JSON.parse(old.darts), w, now, first);
            else if(first && now.darts === old.darts) hold(first.before, now, w);
        }
    }

    const key0 = (s) => `${s.id}:${s.turns}`;

    function hold(before, now, w) { held = { before, timer: setTimeout(() => { held = null; darts(before, w, now, null, true); }, 450) }; }

    function darts(before, w, now, first = null, ripe = false) {
        if(first) before = first.before;
        const fresh = [], fixed = [];
        if(!hasTotal()) dartState.forEach((d, i) => {
            const b = before[i];
            if(!isThrown(d)) return;
            if(!isThrown(b) || b.total !== undefined) fresh.push(field(d, w));
            else if(b.val !== d.val || b.mult !== d.mult) fixed.push(field(d, w));
        });
        // The darts one by one with the camera on, or where every dart is asked for; otherwise the round when it is done.
        if(!Stand.state.on && !Online.coop && !get(SOUND)) return;
        const list = [...fixed, ...fresh];
        if(!list.length || dartState.filter(isThrown).length < before.filter(isThrown).length) return;
        if(fixed.length && !ripe && Voice.soon) { hold(before, now, w); return; }
        const done = isTurnOver(), sum = done ? soFar(w) : '', key = `${key0(now)}:${sum.replace(` ${w.game}`, '')}`;
        const news = over !== key, p = players[currentPlayerIndex], res = done ? calculateScore(p.score, p) : null;
        over = done ? key : '';
        if(done && res.isBust) { if(news) speak(P('sum', w.bust)); return; } // one word says it all
        speak([atLeast('mid') ? list.map((t, i) => P(i < fixed.length ? 'fix' : 'dart', t)) : '', news ? P('sum', sum) : '', news && done && !res.isWin ? after(res.rem, w) : '']);
    }

    // --- THE VOICE ---
    function voice(tag) {
        if(!window.speechSynthesis) return {};
        const all = speechSynthesis.getVoices(), fit = all.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(tag.slice(0, 2)));
        return { all, best: fit.find(v => v.localService) || fit[0] };
    }

    // Where the device has no Finnish voice, the app's own is used: numbers and words from one recording (caller/).
    const Own = (() => {
        let ctx = null, sound = null, at = null, loading = null, playing = [], out = null;
        const wake = () => { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if(ctx.state === 'suspended') ctx.resume().catch(() => {}); };
        function load() {
            wake();
            return loading = loading || (async () => {
                const [places, bytes] = await Promise.all([fetch('caller/caller.json?v=3').then(r => r.json()), fetch('caller/caller.mp3?v=3').then(r => r.arrayBuffer())]);
                sound = await new Promise((ok, fail) => ctx.decodeAudioData(bytes, ok, fail));
                at = new Map(Object.entries(places).map(([k, v]) => [k.replace('!', ''), v]));
            })().catch(e => { loading = null; throw e; });
        }
        // --- NAMES ---
        // Made on the device by a small network, once for each name, and kept (caller/names.js).
        const names = new Map(); // name -> { sound, from } or null while it is not there
        let maker = null, idle = 0;
        function learn() {
            if(!ctx || !sound) return;
            const list = [...new Set([...players.map(p => p.name), ...(isOpen('setup-modal') ? setupPlayers : [])])].filter(n => n && !names.has(n)); // also those that are only being picked
            if(!list.length) return;
            list.forEach(n => names.set(n, null));
            if(!maker) {
                maker = new Worker('caller/names.js?v=1');
                maker.onmessage = ({ data }) => {
                    clearTimeout(idle);
                    idle = setTimeout(() => { if(maker) maker.terminate(); maker = null; }, 20000); // its memory is not needed after the names are there
                    if(!data.sound) { console.warn('Caller:', data.id, data.error || 'cannot be said'); if(data.error) setTimeout(() => names.delete(data.id), 60000); return; }
                    const buffer = ctx.createBuffer(1, data.sound.length, 22050);
                    buffer.getChannelData(0).set(data.sound);
                    names.set(data.id, { buffer, from: data.from });
                };
                maker.onerror = (e) => { console.warn('Caller:', e.message); maker = null; };
            }
            list.forEach(n => maker.postMessage({ id: n, text: n }));
        }

        // The words that there are, the longest first. A name that is not there yet is "pelaaja 2".
        const NAME = '\u0001';
        function pieces(text) {
            const known = players.map((p, i) => [p.name, i]).filter(([n]) => n).sort((a, b) => b[0].length - a[0].length);
            known.forEach(([n, i]) => { text = text.split(n).join(` ${NAME}${i}${NAME} `); });
            const out = [];
            for(const part of text.toLowerCase().match(/[^.,!?]+[.,!?]*/g) || []) {
                const words = part.replace(/[.,!?]+$/, '').trim().split(/\s+/);
                for(let i = 0; i < words.length;) {
                    if(words[i][0] === NAME) {
                        const k = Number(words[i].slice(1, -1)), made = names.get(players[k].name), called = out[out.length - 1] === W.player;
                        if(made) { if(called) out.pop(); out.push({ buffer: made.buffer, from: called ? 0 : made.from }); } // "pelaaja Aleksi" was said in one go
                        else if(players.length > 1) out.push(...(called ? [] : [W.player]), `${k + 1}`);
                        i++;
                        continue;
                    }
                    const n = [3, 2, 1].find(n => i + n <= words.length && at.has(words.slice(i, i + n).join(' ')));
                    if(n) out.push(words.slice(i, i + n).join(' '));
                    else if(/^\d{3,4}$/.test(words[i]) && words[i] < 2000) {
                        const v = Number(words[i]), big = v >= 1000 ? 1000 : v - v % 100, rest = v - big;
                        out.push(`${big}`);
                        if(rest >= 200) out.push(`${rest - rest % 100}`);
                        const last = rest >= 200 ? rest % 100 : rest;
                        if(last) out.push(`${last}`);
                    }
                    i += n || 1;
                }
                out.push(/,$/.test(part.trim()) ? 0.1 : 0); // a breath
            }
            return out;
        }
        // Gives how long it takes, in milliseconds.
        function play(text, rate = 1) {
            stop(); wake();
            out = ctx.createGain(); out.connect(ctx.destination);
            let t = ctx.currentTime + 0.03;
            const from = t;
            for(const k of pieces(text)) {
                if(typeof k === 'number') { t += k; continue; }
                const [start, long] = k.buffer ? [k.from, k.buffer.duration - k.from] : at.get(k), s = ctx.createBufferSource();
                s.buffer = k.buffer || sound; s.playbackRate.value = rate; s.connect(out); s.start(t, start, long);
                playing.push(s);
                t += Math.max(0.1, long / rate - 0.06); // the end of a clip has died away already; it is not cut
            }
            return (t - from) * 1000;
        }
        // Fades out in a moment; a sound that just ends clicks.
        function stop() { if(out) { out.gain.setTargetAtTime(0, ctx.currentTime, 0.012); out = null; } playing.forEach(s => { try { s.stop(ctx.currentTime + 0.06); } catch(e) {} }); playing = []; }
        // The first time a name is called it may take a moment; after that nobody waits.
        const waited = new Set();
        async function wait(text) {
            learn();
            const missing = players.map(p => p.name).filter(n => n && text.includes(n) && !waited.has(n) && names.get(n) === null);
            missing.forEach(n => waited.add(n));
            for(let i = 0; i < 30 && maker && missing.some(n => !names.get(n)); i++) await new Promise(ok => setTimeout(ok, 50));
        }
        return { load, learn, await: wait, play, stop, wake, get ready() { return !!sound; } };
    })();

    // The names are made ready before they are needed.
    const learn = () => { if(!voice(W.tag).best) Own.load().then(() => Own.learn()).catch(() => {}); };

    let last = { text: '', at: '' }; // the same thing is not said twice of the same state of the game

    // What is still to be said, one part after another. The game does not wait for the caller:
    // the sum of a round comes first, its darts if there is time, then who is next, and what is left and the way out only if no dart comes first.
    // Once the next player has thrown, nothing is said of the round before.
    let line = [], saying = null, turn = '', stopIt = null;
    function speak(words, again = false) {
        const parts = [words].flat(3).filter(Boolean).map(p => p.k ? p : { k: 'say', t: p }), text = parts.map(p => p.t).join('. ');
        if(!text || !on()) return;
        const at = JSON.stringify(seen);
        if(!again && last.text === text && last.at === at) return;
        last = { text, at };
        spoken = text;
        const mine = seen ? `${seen.id}:${seen.turns}` : '', same = mine === turn, is = (k) => parts.some(p => p.k === k), dart = is('dart') || is('fix');
        turn = mine;
        line = line.filter(p => !again && !is('fix') && (same || !dart) && (p.k === 'sum' || (p.k === 'dart' && is('dart')))).concat(parts);
        clearTimeout(waited);
        waiting = !Voice.giveWay(); // somebody is speaking to the phone: afterwards, but not for ever in a loud room
        if(waiting) { waited = setTimeout(() => { if(Voice.listening !== 'asked') resume(true); }, 1500); return; }
        if(saying && (again || (dart && !['dart', 'sum'].includes(saying.k)))) stopIt();
        aloud();
    }

    async function aloud() {
        if(saying || !line.length) return;
        const my = ++talking;
        until = Infinity;
        Online.talking(700 + line.reduce((a, p) => a + p.t.length, 0) * 80);
        while(line.length && my === talking) {
            saying = line.shift();
            try { await one(saying.t); } catch(e) { console.warn('Caller:', e); }
            if(my !== talking) return;
            if(line.length) await new Promise(ok => setTimeout(ok, line[0].k === 'dart' ? 30 : line[0].k === 'who' ? 260 : 130)); // a clear step to the next player
            if(my !== talking) return;
        }
        saying = null;
        talking++; until = performance.now() + 250;
    }

    function one(text) {
        const { best } = voice(W.tag);
        return new Promise(resolve => {
            let over = false, late = 0;
            const done = (ms = 0) => { if(over) return; clearTimeout(late); late = setTimeout(() => { over = true; resolve(); }, ms); };
            stopIt = () => { if(over) return; over = true; clearTimeout(late); const own = !silence(); setTimeout(resolve, own ? 40 : 60); }; // right after a cancel some phones say nothing, or the old text again
            if(!best) {
                Own.load().then(() => Own.await(text)).then(() => { if(!over) done(Own.play(text, line.length > 2 ? 1.12 : 1)); }).catch(e => { console.warn('Caller:', e); done(); });
                return;
            }
            const u = new SpeechSynthesisUtterance(text.replace(/!/g, ''));
            u.lang = W.tag; u.rate = line.length > 2 ? 1.3 : 1.15;
            u.voice = best;
            u.onend = u.onerror = () => done();
            speechSynthesis.speak(u);
            late = setTimeout(() => done(), 1500 + text.length * 110); // some browsers never tell that they are done
        });
    }

    function silence() {
        Own.stop();
        if(!window.speechSynthesis || !(speechSynthesis.speaking || speechSynthesis.pending)) return false;
        speechSynthesis.cancel();
        return true;
    }

    function resume(now = false) {
        if(!waiting) return;
        waiting = false;
        clearTimeout(waited);
        if(now) aloud(); else setTimeout(() => { if(!waiting && on()) aloud(); }, 60);
    }

    function quiet() {
        talking++; until = 0; waiting = false; line = []; saying = null;
        clearTimeout(waited);
        silence();
    }

    // Another phone of a shared game is speaking.
    const hush = (ms) => { hushed = performance.now() + Math.min(8000, ms); };

    // --- BUTTONS ---
    // off, low, mid, high and round again.
    function toggle() {
        const now = LEVELS[(LEVELS.indexOf(level()) + 1) % LEVELS.length];
        if(following()) here = now; else store(SOUND, now);
        quiet();
        const p = players[currentPlayerIndex];
        if(p) speak(now === 'low' ? '60' : now === 'mid' ? [`${W.ring[3]}20`, '60'] : now === 'high' ? [`${W.ring[3]}20`, '60', gameMode === 'x01' ? W.left(p.score || 441) : ''] : '', true); // what it is like
        render();
    }

    function render() {
        const b = byId('btn-sound'), l = level(), is = l !== 'off';
        if(is && !Own.ready) setTimeout(() => { if(on()) learn(); }, 1000); // so that the first word is not late
        b.classList.toggle('off', !is);
        b.setAttribute('aria-pressed', is);
        b.querySelector('span').textContent = { off: 'Silent', low: 'Round', mid: 'Each dart', high: 'Everything' }[l];
    }

    // Phones let a page speak only after it has once done so at a tap.
    window.addEventListener('click', () => {
        if(on()) setTimeout(learn, 50);
        if(unlocked) return;
        unlocked = true;
        if(!voice(W.tag).best) try { Own.wake(); } catch(e) {}
        if(!window.speechSynthesis) return;
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        speechSynthesis.speak(u);
    }, { capture: true });
    if(window.speechSynthesis) speechSynthesis.getVoices(); // some browsers start loading them only now

    return { look, tell, toggle, quiet, resume, render, hush, get talking() { return performance.now() < Math.max(until, hushed); }, get on() { return on(); } };
})();
