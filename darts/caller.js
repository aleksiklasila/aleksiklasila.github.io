// The caller: says out loud what goes into the game, in Finnish or English, with the voice of the device.
// It watches the game itself, so it does not matter whether a score came from the camera, the voice, a tap or another phone.
// With the phone on a stand every dart is called; otherwise the round, once it is done.
const Caller = (() => {
    const SOUND = 'darts_pro_sound';
    const W = {
        fi: {
            tag: 'fi-FI', miss: 'ohi', bull: 'bulli', outer: 'ulkobulli', ring: ['', '', 'tupla ', 'tripla '], none: 'ei pisteitä', bust: 'yli', game: 'ja peli!', undone: 'kumottu',
            fixed: 'korjattu', or: (n) => `vai ${n}?`, starts: (n) => `${n} aloittaa`, left: (n) => `${n} jäljellä`, marks: (n) => !n ? 'ei merkkejä' : n === 1 ? 'yksi merkki' : `${n} merkkiä`,
            aim: (n) => n === 21 ? 'seuraavaksi bulli' : `seuraavaksi ${n}`, won: (n) => `${n} voitti!`, average: (n) => `keskiarvo ${n}`, record: 'oma ennätys!', nth: ['ensimmäinen', 'toinen', 'kolmas'], on: 'ääni päällä', done: 'valmis', ready: 'kamera valmis', lost: 'taulu ei näy'
        },
        en: {
            tag: 'en-GB', miss: 'miss', bull: 'bull', outer: 'outer bull', ring: ['', '', 'double ', 'triple '], none: 'no score', bust: 'bust', game: 'and the game!', undone: 'undone',
            fixed: 'corrected', or: (n) => `or ${n}?`, starts: (n) => `${n} to throw first`, left: (n) => `${n} left`, marks: (n) => !n ? 'no marks' : n === 1 ? 'one mark' : `${n} marks`,
            aim: (n) => n === 21 ? 'next the bull' : `next ${n}`, won: (n) => `${n} wins!`, average: (n) => `average ${n}`, record: 'a personal best!', nth: ['first', 'second', 'third'], on: 'sound on', done: 'done', ready: 'camera ready', lost: 'the board is not in view'
        }
    };
    const get = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };
    let seen = null, timer = 0, over = ''; // the game as it was last called; the round that has been summed up already
    let waiting = null, talking = 0, until = 0, waited = 0, warned = false, unlocked = false;

    // Until the button has been used, there is sound only with the phone on a stand.
    const choice = () => get(SOUND) || (get('darts_pro_cam_mute') ? 'off' : '');
    const on = () => !!window.speechSynthesis && (choice() ? choice() === 'on' : Stand.state.on);
    const lang = () => get('darts_pro_voice_lang') || 'fi'; // the same as for listening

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

    // Answers to questions (speech-intent.js, wish).
    function tell(what) {
        if(!players.length) return;
        const w = W[lang()], p = players[currentPlayerIndex], res = calculateScore(p.score, p);
        const target = gameMode === 'clock' ? w.aim(res.nextTarget) : gameMode === 'shanghai' ? w.aim(p.history.length) : '';
        const state = players.map(o => `${o.name} ${gameMode === 'clock' ? (o.finished ? w.done : o.score === 21 ? w.bull : o.score) : o === p && gameActive ? res.rem : o.score}`).join(', ');
        const text = what === 'who' ? p.name : what === 'aim' ? finish(w, true) || target || (gameMode === 'x01' ? `${w.left(res.rem)}, ${w.ring[3]}20` : state) : what === 'left' ? (gameMode === 'x01' ? w.left(res.rem) : target || state) : state;
        if(on()) speak(text); else toast(text, 4000);
    }

    function ready() { const w = W[lang()], p = players[currentPlayerIndex]; if(p) speak([w.ready, gameActive && !dartState.some(isThrown) ? upNext(w) : '']); }
    function lost() { speak(W[lang()].lost); }

    function upNext(w) {
        const p = players[currentPlayerIndex], name = players.length > 1 ? p.name : '';
        const need = gameMode === 'x01' ? finish(w, true) : gameMode === 'clock' ? w.aim(p.score) : '';
        return [name, need].filter(Boolean).join(', ');
    }

    // Called after every change; what belongs together (a turn taken back, put right and closed again) is one change.
    function look() {
        clearTimeout(timer);
        timer = setTimeout(call, 60);
    }

    function call() {
        if(!players.length) { seen = null; return; }
        const old = seen, now = seen = snapshot(), w = W[lang()], key = () => `${now.id}:${now.turns}`;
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
            else if(now.darts !== old.darts && gameActive) darts(JSON.parse(old.darts), w, now);
        }
    }

    const key0 = (s) => `${s.id}:${s.turns}`;

    function darts(before, w, now) {
        const fresh = [], fixed = [];
        if(!hasTotal()) dartState.forEach((d, i) => {
            const b = before[i];
            if(!isThrown(d)) return;
            if(!isThrown(b) || b.total !== undefined) fresh.push(field(d, w));
            else if(b.val !== d.val || b.mult !== d.mult) fixed.push(`${w.nth[i]} ${field(d, w)}`);
        });
        if(!Stand.state.on) return; // entered by hand: the round is called when it is done
        if(dartState.filter(isThrown).length < before.filter(isThrown).length) { speak(w.undone); return; }
        const list = fixed.length ? [w.fixed, ...fixed, ...fresh] : hasTotal() ? [w.fixed] : fresh;
        if(!list.length) return;
        const done = isTurnOver(), sum = done ? soFar(w) : finish(w, false);
        over = done ? `${key0(now)}:${sum.replace(` ${w.game}`, '')}` : '';
        speak([list.join(', '), sum === '180' ? '180!' : sum, Stand.state.ask && Stand.state.ear ? w.or(field(Stand.state.ask.other, w)) : '']);
    }

    // --- THE VOICE ---
    function voice(tag) {
        const all = speechSynthesis.getVoices(), fit = all.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(tag.slice(0, 2)));
        return { all, best: fit.find(v => v.localService) || fit[0] };
    }

    function speak(words) {
        const text = [].concat(words).filter(Boolean).join('. ');
        waiting = null;
        if(!text) return;
        if(!on()) return;
        clearTimeout(waited);
        if(!Voice.giveWay()) { // somebody is speaking to the phone: afterwards, but not for ever in a loud room
            waiting = text;
            waited = setTimeout(() => { if(Voice.listening !== 'asked') resume(true); }, 4000);
            return;
        }
        aloud(text);
    }

    function aloud(text) {
        const w = W[lang()], { all, best } = voice(w.tag), u = new SpeechSynthesisUtterance(text), my = ++talking;
        if(all.length && !best && !warned) { warned = true; toast(lang() === 'fi' ? 'Laitteessa ei ole suomenkielistä ääntä. Voit lisätä sen laitteen puhesynteesiasetuksissa.' : 'This device has no English voice.', 5000); }
        u.lang = w.tag; u.rate = 1.1;
        if(/(^|\. )180!/.test(text)) { u.rate = 0.85; u.pitch = 1.3; } // worth some more voice
        if(best) u.voice = best;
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
        if(window.speechSynthesis) speechSynthesis.cancel();
    }

    // --- BUTTONS ---
    function toggle() {
        const now = !on();
        store(SOUND, now ? 'on' : 'off');
        if(now) speak(W[lang()].on); else quiet();
        render();
    }

    function setLang(l, first = false) {
        if(!first) { Voice.setLang(l, true); warned = false; }
        Finnish.use(l);
        byId('btn-lang').textContent = l === 'fi' ? 'EN' : 'FI';
        if(!first && on()) speak(W[l].on);
    }

    function render() {
        const b = byId('btn-sound'), is = on();
        b.classList.toggle('off', !is);
        b.setAttribute('aria-pressed', is);
        b.title = is ? 'Mute the caller' : 'Let the caller speak';
        b.style.display = window.speechSynthesis ? '' : 'none';
    }

    // Phones let a page speak only after it has once done so at a tap.
    window.addEventListener('click', () => {
        if(unlocked || !window.speechSynthesis) return;
        unlocked = true;
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        speechSynthesis.speak(u);
    }, { capture: true });
    if(window.speechSynthesis) speechSynthesis.getVoices(); // some browsers start loading them only now

    return { look, tell, ready, lost, toggle, setLang, quiet, resume, render, get talking() { return performance.now() < until; }, get on() { return on(); }, get lang() { return lang(); } };
})();
