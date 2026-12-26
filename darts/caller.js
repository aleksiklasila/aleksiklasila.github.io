// The caller: says out loud what goes into the game, in Finnish, with the voice of the device.
// It watches the game itself, so it does not matter whether a score came from the camera, the voice, a tap or another phone.
// Only the scores, the darts and the names, and how much of that is chosen with its button:
// low: the round and who throws next; mid: also every dart; high: also what is left and how to finish.
const Caller = (() => {
    const SOUND = 'darts_pro_sound', LEVELS = ['off', 'low', 'mid', 'high'];
    const W = {
        tag: 'fi-FI', miss: 'ohi', bull: 'bulli', outer: 'ulkobulli', ring: ['', '', 'tupla ', 'tripla '], none: 'ei pisteitä', bust: 'yli', game: 'peli!', cabin: 'mökki',
        left: (n) => `${n} jäljellä`, marks: (n) => !n ? 'ei merkkejä' : n === 1 ? 'yksi merkki' : `${n} merkkiä`, aim: (n) => n === 21 ? 'seuraavaksi bulli' : `seuraavaksi ${n}`, done: 'valmis'
    };
    const get = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };
    let seen = null, timer = 0, over = ''; // the game as it was last called; the round that has been summed up already
    let waiting = null, talking = 0, until = 0, hushed = 0, waited = 0, unlocked = false;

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
        if(on()) speak(text, true); else toast(text, 4000);
    }

    function upNext(w) {
        const p = players[currentPlayerIndex], name = players.length > 1 ? p.name : '';
        // Only the first dart of the way out: the next one is said after it, and "mitä heitän" gives them all.
        const need = !atLeast('high') || bullOff ? '' : gameMode === 'x01' ? finish(w, false) || w.left(p.score) : gameMode === 'clock' ? w.aim(p.score) : '';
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
        if(!old || old.id !== now.id || old.names !== now.names || old.bull !== now.bull) {
            over = '';
            const begun = old && gameActive && now.turns.every(n => !n) && !dartState.some(isThrown);
            if(begun && players.length > 1 && (old.id === now.id || !bullOff || !bullOff.length)) speak(players[currentPlayerIndex].name);
            return;
        }
        if(bullOff) return;
        const count = (l) => l.reduce((a, b) => a + b, 0), grown = count(now.turns) - count(old.turns);
        if(grown === 1) {
            const p = players[now.turns.findIndex((n, i) => n > old.turns[i])], sum = result(p, w), told = over === `${key0(old)}:${sum}`;
            const won = p.finished && (gameMode !== 'countup' && gameMode !== 'shanghai') && players.filter(o => o.finished).length === 1;
            if(gameActive) { speak([told ? '' : sum, won ? [told ? '' : w.game, p.name].filter(Boolean).join(' ') : p.finished ? w.done : upNext(w)]); return; } // the others may still play on
            const best = getGameWinnerOrder({ gameMode, startScore: startScoreVal, players })[0] || p;
            speak([told ? '' : sum, [told && won ? '' : w.game, best.name].filter(Boolean).join(' ')]);
        } else if(grown < 0 || grown > 1) return; // taken back, or caught up with another phone
        else {
            const i = now.logs.findIndex((l, k) => l !== old.logs[k]);
            if(i !== -1) speak(result(players[i], w)); // a round in the books was put right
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
        const done = isTurnOver(), sum = done ? soFar(w) : atLeast('high') ? finish(w, false) : '', key = `${key0(now)}:${sum.replace(` ${w.game}`, '')}`;
        const news = over !== key;
        over = done ? key : '';
        speak([atLeast('mid') ? list.join(', ') : '', news || !done ? sum : '']);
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
                const [places, bytes] = await Promise.all([fetch('caller/caller.json?v=2').then(r => r.json()), fetch('caller/caller.mp3?v=2').then(r => r.arrayBuffer())]);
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

    let last = { text: '', at: '' }; // the same thing is not said twice of the same state of the game

    function speak(words, again = false) {
        const text = [].concat(words).filter(Boolean).join('. ');
        waiting = null;
        clearTimeout(waited);
        if(!text || !on()) return;
        const at = JSON.stringify(seen);
        if(!again && last.text === text && last.at === at) return;
        last = { text, at };
        spoken = text;
        if(!Voice.giveWay()) { // somebody is speaking to the phone: afterwards, but not for ever in a loud room
            waiting = text;
            waited = setTimeout(() => { if(Voice.listening !== 'asked') resume(true); }, 2500);
            return;
        }
        aloud(text);
    }

    function silence() {
        Own.stop();
        if(!window.speechSynthesis || !(speechSynthesis.speaking || speechSynthesis.pending)) return false;
        speechSynthesis.cancel();
        return true;
    }

    // Only one voice at a time, and the newest is what matters.
    function aloud(text) {
        const w = W, { best } = voice(w.tag), my = ++talking, cut = silence();
        const done = () => { if(my === talking) { talking++; until = performance.now() + 250; } };
        until = Infinity;
        Online.talking(700 + text.length * 80);
        if(!best) {
            Own.load().then(() => { if(my === talking) setTimeout(done, Own.play(text)); }).catch(e => { console.warn('Caller:', e); done(); });
            return;
        }
        const u = new SpeechSynthesisUtterance(text.replace(/!/g, ''));
        u.lang = w.tag; u.rate = 1.15;
        u.voice = best;
        // Some browsers never tell that they are done.
        const late = setTimeout(done, 1500 + text.length * 110);
        u.onend = u.onerror = () => { clearTimeout(late); done(); };
        const go = () => { if(my === talking) speechSynthesis.speak(u); };
        if(cut) setTimeout(go, 60); else go(); // right after a cancel some phones say nothing, or the old text again
    }

    function resume(now = false) {
        if(!waiting) return;
        const text = waiting, at = JSON.stringify(seen);
        waiting = null;
        clearTimeout(waited);
        if(now) aloud(text);
        else setTimeout(() => { if(!waiting && at === JSON.stringify(seen) && last.text === text && on()) aloud(text); }, 100); // unless the game has gone on
    }

    function quiet() {
        talking++; until = 0; waiting = null;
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
        if(p) speak(now === 'low' ? '60' : now === 'mid' ? [`${W.ring[3]}20`, '60'] : now === 'high' ? [`${W.ring[3]}20`, '60', W.left(p.score || 441)] : '', true); // what it is like
        render();
    }

    function render() {
        const b = byId('btn-sound'), l = level(), is = l !== 'off';
        if(is && !Own.ready) setTimeout(() => { if(on() && !voice(W.tag).best) Own.load().catch(() => {}); }, 1000); // so that the first word is not late
        b.classList.toggle('off', !is);
        b.setAttribute('aria-pressed', is);
        b.querySelector('span').textContent = { off: 'Silent', low: 'Round', mid: 'Each dart', high: 'Everything' }[l];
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

    return { look, tell, toggle, quiet, resume, render, hush, get talking() { return performance.now() < Math.max(until, hushed); }, get on() { return on(); } };
})();
