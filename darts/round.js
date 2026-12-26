// Putting a round right by hand: a tap on a player opens that player's last round, a tap on a dart the round that is being played.
// The keys are the app's own, so no keyboard comes over what is being written.
// What is put in here (hand: true) is not changed by the camera or by the open microphone.
const Round = (() => {
    let at = null; // { who, turns, game, live, darts, slot, sum, ring, fresh }
    const turnsOf = (p) => (p.turnLogs || []).length;
    const find = () => at && players.findIndex(p => p.name === at.who);

    // The round as darts that can be put back in; with their places on the board where they are known.
    function lastOf(i) {
        const log = (players[i].turnLogs || []).slice(-1)[0], entry = undoStack[entryOf(i)];
        if(!log) return null;
        if(entry && entry.darts) return entry.darts.map(d => ({ ...d }));
        if(typedTotal(log) !== null) return [{ ...emptyDarts()[0], total: typedTotal(log), n: 3 }, ...emptyDarts().slice(1)];
        return emptyDarts().map((d, k) => log[k] ? { val: log[k].v, mult: log[k].m, missed: !log[k].v } : d);
    }

    function entryOf(i) {
        for(let k = undoStack.length - 1; k >= 0; k--) {
            const e = undoStack[k];
            if(e.bull || e.outs || e.player || !e.darts) return -1; // not over a change of order or of players
            if(e.idx === i) return k;
        }
        return -1;
    }
    // Without the undo data (an old game, or a guest) only the turn that ended last can be opened again.
    const canFix = (i) => Online.isGuest() ? Online.isConnected() : entryOf(i) !== -1 || (!undoStack.length && undoTarget() === i);

    function openLast(i) {
        const p = players[i];
        if(!p || Online.isPending() || !Online.controls(i)) return;
        const darts = !bullOff && canFix(i) && lastOf(i);
        if(darts) show({ who: p.name, live: false, darts, slot: 0 });
        else if(i === currentPlayerIndex && canThrow()) openNow(0);
        else editPlayerScore(i);
    }

    function openNow(slot) {
        if(!canThrow() || (bullOff && slot > 0)) return;
        show({ who: players[currentPlayerIndex].name, live: true, darts: dartState.map(d => ({ ...d })), slot });
    }

    function show(s) {
        const p = players.find(o => o.name === s.who);
        at = { ...s, turns: turnsOf(p), game: currentGameId, sum: s.darts[0].total !== undefined, ring: 1, fresh: true };
        at.single = at.live && isThrown(at.darts[at.slot]); // one dart is put right: then it is done
        byId('round-modal').style.display = 'flex';
        render();
    }

    function close() {
        at = null;
        byId('round-modal').style.display = 'none';
    }

    // The game goes on behind it: the round may end while it is being put right, and then it is the last one.
    function follow() {
        if(!at) return;
        const p = players[find()];
        if(!p || at.game !== currentGameId || (bullOff && !at.live)) { close(); return; }
        const more = turnsOf(p) - at.turns;
        if(at.live && !more && players[currentPlayerIndex] === p && gameActive) { at.darts = dartState.map(d => ({ ...d })); if(!at.sum && hasTotal()) at.sum = true; }
        else if(at.live && more === 1) { at.live = at.single = false; at.turns++; at.darts = lastOf(find()) || at.darts; }
        else if(at.live || more) { close(); return; }
        render();
    }

    const pick = (slot) => { at.slot = slot; at.ring = 1; at.single = false; render(); };
    const ring = (n) => { at.ring = at.ring === n ? 1 : n; render(); };
    const useSum = (on) => { at.sum = on; at.fresh = true; at.single = false; render(); };

    function put(val) {
        if(at.darts[0].total !== undefined) at.darts = emptyDarts();
        at.darts[at.slot] = val === null ? emptyDarts()[0] : { val, mult: val > 20 || !val ? 1 : at.ring, missed: !val, hand: true };
        const done = at.single && val !== null, slot = at.slot;
        at.ring = 1;
        if(val !== null) { at.single = false; at.slot = Math.min(bullOff ? 0 : 2, slot + 1); }
        tap();
        if(!at.live) { render(); return; }
        const last = done || (val !== null && slot === (bullOff ? 0 : 2));
        const darts = at.darts;
        if(last) close();
        enter(darts, slot);
    }

    function digit(n) {
        const old = at.fresh || at.darts[0].total === undefined ? 0 : Math.max(0, at.darts[0].total), total = n === null ? Math.floor(old / 10) : n < 0 ? n : old * 10 + n;
        if(total > 180) { toast('A round is 180 at most'); return; }
        at.fresh = false;
        at.darts = [{ ...emptyDarts()[0], total, n: at.darts[0].n || 3, hand: true }, ...emptyDarts().slice(1)];
        tap();
        if(at.live) enter(at.darts, -1); else render();
    }
    const tap = () => { if(navigator.vibrate) navigator.vibrate(12); };

    // Into the round that is being played, at once.
    function enter(darts, slot) {
        if(!canThrow()) return;
        dropInstead();
        dartState = darts.map(d => ({ ...d }));
        selectedSlot = null;
        hideHint();
        afterDartsChanged();
        if(slot >= 0) Stand.said([slot]);
    }

    function done() {
        const s = at, i = find();
        if(!s || s.live) { close(); return; }
        if(s.darts[0].total !== undefined && IMPOSSIBLE_TOTALS.includes(s.darts[0].total)) { toast(`${s.darts[0].total} is not possible with three darts`); return; }
        close();
        const same = JSON.stringify(Online.cleanDarts(s.darts)) === JSON.stringify(Online.cleanDarts(lastOf(i)));
        if(same) return;
        if(Online.isGuest()) Online.act('fix', { name: s.who, turns: s.turns, darts: s.darts });
        else fix(i, s.darts);
    }

    // Takes the turns back to that one, puts it right and plays the ones after it again.
    function fix(i, darts) {
        const k = entryOf(i);
        if(!canFix(i) || bullOff) return false;
        const later = k === -1 ? [] : undoStack.slice(k + 1).map(e => ({ idx: e.idx, darts: e.darts })), kept = dartState, who = currentPlayerIndex, was = gameActive, old = `${currentGameId}:${gameRev}`;
        const ended = new Map(players.filter(p => p.finished).map(p => [p.name, p.finishTime]));
        Voice.whileFixing(() => {
            for(let n = 0; n <= later.length; n++) undoTurn();
            dartState = darts;
            commitTurn();
            for(const t of later) {
                if(!gameActive || currentPlayerIndex !== t.idx) break;
                dartState = t.darts;
                commitTurn();
            }
            players.forEach(p => { if(p.finished && ended.has(p.name)) p.finishTime = ended.get(p.name); });
            if(gameActive && isOpen('dialog-modal') && players.every(p => !p.finished || ended.has(p.name))) closeDialog(); // that has been asked already
            if(was && gameActive && currentPlayerIndex === who) {
                Stand.renew(old);
                if(kept.some(isThrown)) dartState = kept;
            }
            renderScoreboard();
            afterDartsChanged();
        });
        toast('Round corrected');
        return true;
    }

    function render() {
        if(!at) return;
        const { darts, sum, live, slot } = at, typed = darts[0].total !== undefined, p = players[find()];
        const key = (label, call, cls = '') => `<button type="button" class="s-key ${cls}" onclick="Round.${call}">${label}</button>`;
        const name = (d) => !isThrown(d) ? '–' : d.missed ? 'Miss' : dartLabel({ v: d.val, m: d.mult });
        const total = typed ? (darts[0].total === BUST_TOTAL ? 'Bust' : darts[0].total) : darts.reduce((a, d) => a + d.val * d.mult, 0);
        byId('round-title').textContent = p.name;
        byId('round-which').textContent = live ? 'This round' : 'Last round';
        byId('round-body').innerHTML = `
            <div class="round-now">${sum ? `<b class="round-sum">${typed ? total : '–'}</b>`
                : [0, 1, 2].slice(0, bullOff ? 1 : 3).map(k => `<button type="button" class="turn-slot ${isThrown(darts[k]) && !typed ? 'filled' : ''} ${k === slot ? 'active' : ''}" onclick="Round.pick(${k})">${typed ? '–' : name(darts[k])}</button>`).join('')}
                ${!sum && !bullOff ? `<b class="round-total">${total}</b>` : ''}</div>
            ${sum ? `<div class="s-keys round-digits">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(n, `digit(${n})`)).join('')}${gameMode === 'x01' ? key('Bust', 'digit(-1)', 's-side') : '<span></span>'}${key(0, 'digit(0)')}${key('⌫', 'digit(null)', 's-side')}</div>`
                : `<div class="round-rings">${[[1, 'Single'], [2, 'Double'], [3, 'Triple']].map(([n, t]) => `<button type="button" class="${at.ring === n ? 'active' : ''}" onclick="Round.ring(${n})">${t}</button>`).join('')}</div>
                <div class="round-keys r${at.ring}">${Array.from({ length: 20 }, (_, n) => key(`${['', '', 'D', 'T'][at.ring]}${n + 1}`, `put(${n + 1})`)).join('')}${key('Miss', 'put(0)', 'side')}${key('25', 'put(25)', 'side')}${key('Bull', 'put(50)', 'side')}${key('⌫', 'put(null)', 'side wide')}</div>`}
            <div class="round-foot">
                ${totalsFit() && !bullOff ? `<button type="button" onclick="Round.useSum(${!sum})">${sum ? 'Darts' : 'Total'}</button>` : ''}
                ${live ? '' : '<button type="button" onclick="Round.score()">Score</button>'}
                <button type="button" class="go" onclick="Round.done()">Done</button>
            </div>`;
    }

    const score = () => { const i = find(); close(); editPlayerScore(i); };

    return { openLast, openNow, follow, close, pick, ring, useSum, put, digit, done, score, fix, get open() { return !!at; } };
})();
