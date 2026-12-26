// The caller: says out loud what goes into the game, in Finnish, with the voice of the device.
// It watches the game itself, so it does not matter whether a score came from the camera, the voice, a tap or another phone.
// With the phone on a stand every dart is called; otherwise the round, once it is done.
const Caller = (() => {
    const SOUND = 'darts_pro_sound';
    const W = {
        tag: 'fi-FI', miss: 'ohi', bull: 'bulli', outer: 'ulkobulli', ring: ['', '', 'tupla ', 'tripla '], none: 'ei pisteitä', bust: 'yli', game: 'ja peli!', undone: 'kumottu',
        fixed: 'korjattu', or: (n) => `vai ${n}?`, starts: (n) => `${n} aloittaa`, left: (n) => `${n} jäljellä`, marks: (n) => !n ? 'ei merkkejä' : n === 1 ? 'yksi merkki' : `${n} merkkiä`,
        aim: (n) => n === 21 ? 'seuraavaksi bulli' : `seuraavaksi ${n}`, won: (n) => `${n} voitti!`, average: (n) => `keskiarvo ${n}`, record: 'oma ennätys!', nth: ['ensimmäinen', 'toinen', 'kolmas'], on: 'ääni päällä', done: 'valmis', ready: 'kamera valmis', lost: 'taulu ei näy'
    };
    const get = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };
    let seen = null, timer = 0, over = ''; // the game as it was last called; the round that has been summed up already
    let waiting = null, talking = 0, until = 0, waited = 0, unlocked = false;

    // Until the button has been used, there is sound only with the phone on a stand.
    const choice = () => get(SOUND) || (get('darts_pro_cam_mute') ? 'off' : '');
    const on = () => choice() ? choice() === 'on' : Stand.state.on;

    // --- THE GAME IN WORDS ---
    const field = (d, w) => !d.val ? w.miss : d.val === 50 ? w.bull : d.val === 25 ? (d.mult === 2 ? w.bull : w.outer) : `${w.ring[d.mult] || ''}${d.val}`;
    const turns = () => players.map(p => (p.turnLogs || []).length);
    const lastLog = (p) => JSON.stringify((p.turnLogs || []).slice(-1));

    function snapshot() {
        return { id: currentGameId, names: players.map(p => p.name).join(), turns: turns(), logs: players.map(lastLog), darts: JSON.stringify(dartState), who: currentPlayerIndex, active: gameActive };
    }

    // The sum of a round that is in the books.
    function result(p, w) {
        const log = (p.turnLogs || []).slice(-1)[0], h = p.history;
        if(!log) return '';
        if(gameMode === 'cricket' || gameMode === 'clock') return '';
        if(gameMode === 'shanghai') return `${h[h.length - 1] - h[h.length - 2] || w.none}`;
        const sum = log.reduce((a, d) => a + (d.t !== undefined ? d.t : d.v * d.m), 0);
        if(gameMode === 'x01' && !p.finished && h[h.length - 1] === h[h.length - 2] && sum !== 0) return w.bust;
        return `${sum || w.none}`;
    }

    // The same while the darts are still in the board.
    function soFar(w) {
        const p = players[currentPlayerIndex], res = calculateScore(p.score, p);
        if(res.isBust) return w.bust;
        const sum = hasTotal() ? dartState[0].total : dartState.reduce((a, d) => a + d.val * d.mult, 0);
        const points = gameMode === 'cricket' ? w.marks(res.turnMarks) : gameMode === 'clock' ? (res.isWin ? '' : w.aim(res.nextTarget)) : `${(gameMode === 'shanghai' ? res.turnPts : sum) || w.none}`;
        return res.isWin && gameMode !== 'countup' && (gameMode !== 'shanghai' || res.isShanghai) ? `${points} ${w.game}` : points;
    }

    // The winner, how well it went, and whether it never went better.
    function winner(p, w) {
        if(gameMode !== 'x01' && gameMode !== 'countup') return w.won(p.name);
        const of = (g) => computePlayerGameStats(g, p.name).threeDartAvg, avg = of({ gameMode, startScore: startScoreVal, players });
        const before = gameHistory.filter(g => g.id !== currentGameId && g.finished && (g.gameMode || 'x01') === gameMode && (g.players || []).some(o => o.name === p.name && (gameMode !== 'x01' || o.finished))).map(of);
        return [w.won(p.name), w.average(Math.round(avg)), before.length >= 3 && avg > Math.max(...before) ? w.record : ''].filter(Boolean).join('. ');
    }

    // "T20" in words.
    const spot = (label, w) => /^[TD]/.test(label) ? `${w.ring[label[0] === 'T' ? 3 : 2]}${label.slice(1)}` : label === 'Bull' ? w.bull : label === '25' ? w.outer : label;

    // What finishes the game from here, if that can be done with the darts that are left.
    function finish(w, whole) {
        if(gameMode !== 'x01' || hasTotal()) return '';
        const p = players[currentPlayerIndex], rem = calculateScore(p.score, p).rem, way = getCheckoutHint(rem, dartState.filter(d => !isThrown(d)).length, checkoutRule);
        return way ? [w.left(rem), ...(whole ? way : way.slice(0, 1)).map(l => spot(l, w))].join(', ') : '';
    }

    let spoken = ''; // what was said last, for "sano uudestaan"

    // Answers to questions (speech-intent.js, wish).
    function tell(what) {
        if(!players.length) return;
        const w = W, p = players[currentPlayerIndex], res = calculateScore(p.score, p);
        const target = gameMode === 'clock' ? w.aim(res.nextTarget) : gameMode === 'shanghai' ? w.aim(p.history.length) : '';
        const state = players.map(o => `${o.name} ${gameMode === 'clock' ? (o.finished ? w.done : o.score === 21 ? w.bull : o.score) : o === p && gameActive ? res.rem : o.score}`).join(', ');
        const text = what === 'repeat' && spoken ? spoken : what === 'who' ? p.name : what === 'aim' ? finish(w, true) || target || (gameMode === 'x01' ? `${w.left(res.rem)}, ${w.ring[3]}20` : state) : what === 'left' ? (gameMode === 'x01' ? w.left(res.rem) : target || state) : state;
        if(on()) speak(text); else toast(text, 4000);
    }

    function ready() { const w = W, p = players[currentPlayerIndex]; if(p) speak([w.ready, gameActive && !dartState.some(isThrown) ? upNext(w) : '']); }
    function lost() { speak(W.lost); }

    function upNext(w) {
        const p = players[currentPlayerIndex], name = players.length > 1 ? p.name : '';
        // Only the first dart of the way out: the next one is said after it, and "mitä heitän" gives them all.
        const need = gameMode === 'x01' ? finish(w, false) : gameMode === 'clock' ? w.aim(p.score) : '';
        return [name, need].filter(Boolean).join(', ');
    }

    let held = null; // a correction that is not said yet: {before, timer}. Whoever put one dart right may go on to the next.

    // Called after every change; what belongs together (a turn taken back, put right and closed again) is one change.
    function look() {
        clearTimeout(timer);
        timer = setTimeout(call, 60);
    }

    function call() {
        if(!players.length) { seen = null; return; }
        const old = seen, now = seen = snapshot(), w = W, first = held;
        if(held) { clearTimeout(held.timer); held = null; }
        const key = () => `${now.id}:${now.turns}`;
        if(!old || old.id !== now.id || old.names !== now.names) {
            over = '';
            if(old && gameActive && now.turns.every(n => !n) && players.length > 1 && !dartState.some(isThrown)) speak(w.starts(players[currentPlayerIndex].name));
            return;
        }
        const count = (l) => l.reduce((a, b) => a + b, 0), grown = count(now.turns) - count(old.turns);
        if(grown === 1) {
            const p = players[now.turns.findIndex((n, i) => n > old.turns[i])], sum = result(p, w), told = over === `${key0(old)}:${sum}`;
            if(gameActive && p.finished) { speak([told ? '' : sum, players.filter(o => o.finished).length === 1 ? winner(p, w) : `${p.name}, ${w.done}`]); return; } // the others may still play on
            speak([told ? '' : sum === '180' ? '180!' : sum, gameActive ? upNext(w) : winner(getGameWinnerOrder({ gameMode, startScore: startScoreVal, players })[0] || p, w)]);
        } else if(grown < 0) speak(w.undone);
        else if(grown > 1) return; // caught up with another phone
        else {
            const i = now.logs.findIndex((l, k) => l !== old.logs[k]);
            if(i !== -1) speak([w.fixed, result(players[i], w), gameActive ? upNext(w) : '']);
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
            else if(b.val !== d.val || b.mult !== d.mult) fixed.push(`${w.nth[i]} ${field(d, w)}`);
        });
        if(!Stand.state.on) return; // entered by hand: the round is called when it is done
        if(dartState.filter(isThrown).length < before.filter(isThrown).length) { speak(w.undone); return; }
        const list = fixed.length ? [...fixed, ...fresh] : hasTotal() ? [w.fixed] : fresh;
        if(!list.length) return;
        if(fixed.length && !ripe && Voice.soon) { hold(before, now, w); return; }
        const done = isTurnOver(), sum = done ? soFar(w) : finish(w, false);
        over = done ? `${key0(now)}:${sum.replace(` ${w.game}`, '')}` : '';
        speak([list.join(', '), sum === '180' ? '180!' : sum, Stand.state.ask && Stand.state.ear ? w.or(field(Stand.state.ask.other, w)) : '']);
    }

    // --- THE VOICE ---
    function voice(tag) {
        if(!window.speechSynthesis) return {};
        const all = speechSynthesis.getVoices(), fit = all.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(tag.slice(0, 2)));
        return { all, best: fit.find(v => v.localService) || fit[0] };
    }

    // Where the device has no Finnish voice, the app's own is used: numbers and words from one recording (caller/).
    const Own = (() => {
        let ctx = null, sound = null, at = null, loading = null, playing = [];
        const wake = () => { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if(ctx.state === 'suspended') ctx.resume().catch(() => {}); };
        function load() {
            wake();
            return loading = loading || (async () => {
                const [places, bytes] = await Promise.all([fetch('caller/caller.json?v=1').then(r => r.json()), fetch('caller/caller.mp3?v=1').then(r => r.arrayBuffer())]);
                sound = await new Promise((ok, fail) => ctx.decodeAudioData(bytes, ok, fail));
                at = new Map(Object.entries(places).map(([k, v]) => [k.replace('!', ''), v]));
            })().catch(e => { loading = null; throw e; });
        }
        // The words that there are, the longest first; a name is "pelaaja 2".
        function pieces(text) {
            players.map((p, i) => [p.name, i]).filter(([n]) => n).sort((a, b) => b[0].length - a[0].length).forEach(([n, i]) => { text = text.split(n).join(players.length > 1 ? ` pelaaja ${i + 1} ` : ' '); });
            const out = [];
            for(const part of text.toLowerCase().split(/[.,!?]+/)) {
                const words = part.trim().split(/\s+/);
                for(let i = 0; i < words.length;) {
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
                out.push('');
            }
            return out;
        }
        // Gives how long it takes, in milliseconds.
        function play(text) {
            stop(); wake();
            let t = ctx.currentTime + 0.03;
            const from = t;
            for(const k of pieces(text)) {
                if(!k) { t += 0.12; continue; }
                const [start, long] = at.get(k), s = ctx.createBufferSource();
                s.buffer = sound; s.connect(ctx.destination); s.start(t, start, long);
                playing.push(s);
                t += Math.max(0.1, long - 0.05);
            }
            return (t - from) * 1000;
        }
        function stop() { playing.forEach(s => { try { s.stop(); } catch(e) {} }); playing = []; }
        return { load, play, stop, wake, get ready() { return !!sound; } };
    })();

    function speak(words) {
        const text = [].concat(words).filter(Boolean).join('. ');
        waiting = null;
        if(!text) return;
        if(!on()) return;
        spoken = text;
        clearTimeout(waited);
        if(!Voice.giveWay()) { // somebody is speaking to the phone: afterwards, but not for ever in a loud room
            waiting = text;
            waited = setTimeout(() => { if(Voice.listening !== 'asked') resume(true); }, 4000);
            return;
        }
        aloud(text);
    }

    function aloud(text) {
        const w = W, { best } = voice(w.tag), my = ++talking;
        if(!best) {
            until = Infinity;
            const done = () => { if(my === talking) { talking++; until = performance.now() + 250; } };
            Own.load().then(() => { if(my === talking) setTimeout(done, Own.play(text)); }).catch(e => { console.warn('Caller:', e); done(); });
            return;
        }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = w.tag; u.rate = 1.1;
        if(/(^|\. )180!/.test(text)) { u.rate = 0.85; u.pitch = 1.3; } // worth some more voice
        u.voice = best;
        // Some browsers never tell that they are done.
        const end = () => { clearTimeout(late); if(my === talking) { talking++; until = performance.now() + 250; } }, late = setTimeout(end, 1500 + text.length * 110);
        u.onend = u.onerror = end;
        until = Infinity;
        speechSynthesis.cancel(); // the newest is what matters
        speechSynthesis.speak(u);
    }

    function resume(now = false) {
        if(!waiting) return;
        const text = waiting;
        waiting = null;
        clearTimeout(waited);
        if(now) aloud(text);
        else setTimeout(() => { if(!waiting) speak(text); }, 100);
    }

    function quiet() {
        talking++; until = 0; waiting = null;
        Own.stop();
        if(window.speechSynthesis) speechSynthesis.cancel();
    }

    // --- BUTTONS ---
    function toggle() {
        const now = !on();
        store(SOUND, now ? 'on' : 'off');
        if(now) speak(W.on); else quiet();
        render();
    }

    function render() {
        const b = byId('btn-sound'), is = on();
        if(is && !Own.ready) setTimeout(() => { if(on() && !voice(W.tag).best) Own.load().catch(() => {}); }, 1000); // so that the first word is not late
        b.classList.toggle('off', !is);
        b.setAttribute('aria-pressed', is);
        b.title = is ? 'Mute the caller' : 'Let the caller speak';
    }

    // Phones let a page speak only after it has once done so at a tap.
    window.addEventListener('click', () => {
        if(unlocked) return;
        unlocked = true;
        if(!voice(W.tag).best) try { Own.wake(); } catch(e) {}
        if(!window.speechSynthesis) return;
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        speechSynthesis.speak(u);
    }, { capture: true });
    if(window.speechSynthesis) speechSynthesis.getVoices(); // some browsers start loading them only now

    return { look, tell, ready, lost, toggle, quiet, resume, render, get talking() { return performance.now() < until; }, get on() { return on(); } };
})();
