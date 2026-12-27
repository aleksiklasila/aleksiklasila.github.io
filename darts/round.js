// Putting a round right by hand: a tap on a player opens that player's last round, a tap on a dart the round that is being played.
// On top is what the dart could be instead, so that most corrections are two taps: the dart, and the right field. That closes it.
// The keys are the app's own, so no keyboard comes over what is being written.
// What is put in here (hand: true) is not changed by the camera or by the open microphone.
const Round = (() => {
    const WAYS = 6; // how many fields are offered
    // { who, turns, game, live, darts, slot, one: a dart was chosen and it alone is put right, sum, ring, fresh, gap: a dart comes in between here, ways }
    let at = null, closing = 0;
    const turnsOf = (p) => (p.turnLogs || []).length;
    const find = () => at && players.findIndex(p => p.name === at.who);
    const copy = (darts) => darts.map(d => ({ ...d }));
    const none = () => emptyDarts()[0];
    const typed = () => at.darts[0].total !== undefined;
    const empty = (darts) => bullOff ? -1 : darts.findIndex(d => !isThrown(d));

    // The round as darts that can be put back in; with their places on the board where they are known.
    function lastOf(i) {
        const log = (players[i].turnLogs || []).slice(-1)[0], entry = undoStack[entryOf(i)];
        if(!log) return null;
        if(entry && entry.darts) return copy(entry.darts);
        if(typedTotal(log) !== null) return [{ ...none(), total: typedTotal(log), n: 3 }, none(), none()];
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
    const lastRound = (i) => !bullOff && canFix(i) && lastOf(i);

    function openLast(i) {
        const p = players[i];
        if(!p || Online.isPending() || !Online.controls(i)) return;
        const darts = lastRound(i);
        if(darts) show({ who: p.name, live: false, darts, slot: Math.max(0, darts[0].total === undefined ? empty(darts) : 0) });
        else if(i === currentPlayerIndex && canThrow()) openNow();
        else editPlayerScore(i);
    }

    // slot: the dart that was tapped, none when it is the whole round.
    function openNow(slot = null) {
        if(!canThrow() || (bullOff && slot > 0)) return;
        show({ who: players[currentPlayerIndex].name, live: true, darts: copy(dartState), slot: slot || 0, one: slot !== null });
    }

    function show(s) {
        const p = players.find(o => o.name === s.who);
        if(at) letGo();
        at = { ...s, turns: turnsOf(p), game: currentGameId, sum: s.darts[0].total !== undefined, ring: 1, fresh: true, held: -1 };
        clearTimeout(closing);
        byId('round-modal').classList.remove('closing');
        byId('round-modal').style.display = 'flex';
        settle();
        hold();
        render();
    }

    // Its place takes taps for a moment longer, so that the second one of a double tap does not throw a dart on what is under it.
    function close() {
        if(!at) return;
        letGo();
        at = null;
        byId('round-modal').classList.add('closing');
        clearTimeout(closing);
        closing = setTimeout(() => { byId('round-modal').style.display = 'none'; }, 250);
    }

    // The dart that is open here can be said as well: "kakstoista" is enough (voice.js). One that lands meanwhile goes to its own place.
    function hold() {
        const slot = at.live && at.one && !at.sum && !at.gap && isThrown(at.darts[at.slot]) ? at.slot : null;
        if(slot === null) { letGo(); return; }
        at.held = slot;
        if(selectedSlot === slot) return;
        selectedSlot = slot;
        if(!following) updateGameState();
    }
    function letGo() {
        const mine = at.held >= 0 && selectedSlot === at.held;
        at.held = -1;
        if(!mine) return;
        selectedSlot = null;
        if(following) return;
        following = true; // or it would be picked again at once
        try { updateGameState(); } finally { following = false; }
    }

    // An empty place is always the first empty one.
    function settle() {
        const k = at.sum || typed() ? -1 : empty(at.darts);
        if(k !== -1 && !isThrown(at.darts[at.slot])) at.slot = k;
    }

    // The game goes on behind it: the round may end while it is being put right, and then it is the last one.
    let following = false;
    function follow() {
        if(!at || following) return;
        following = true;
        try { keepUp(); } finally { following = false; }
    }
    function keepUp() {
        const p = players[find()];
        if(!p || at.game !== currentGameId || (bullOff && !at.live)) { close(); return; }
        const more = turnsOf(p) - at.turns, was = at.darts[at.slot];
        if(at.live && !more && players[currentPlayerIndex] === p && gameActive) {
            at.darts = copy(dartState);
            if(!at.sum && hasTotal()) at.sum = true;
            const d = at.darts[at.slot];
            if(at.gap && empty(at.darts) === -1) at.gap = false; // no room any more
            if(!at.sum && !typed() && !at.gap && !sameDart(was, d)) {
                if(!isThrown(was) && isThrown(d)) { // the camera or somebody's word has filled it
                    if(empty(at.darts) === -1) { close(); return; }
                    at.slot = empty(at.darts);
                } else if(at.held >= 0 && !d.hand && d.val && d.x === undefined) { close(); return; } // it was said
            }
            hold();
        }
        else if(at.live && more === 1) { at.live = false; at.held = -1; at.gap = false; at.turns++; at.darts = lastOf(find()) || at.darts; }
        else if(at.live || more) { close(); return; }
        settle();
        render();
    }

    const waiting = () => !at || (at.live && !canThrow()); // closed already, or the turn is on its way to the host
    const pick = (slot) => { at.slot = at.gap && slot > at.slot ? slot - 1 : slot; at.gap = false; at.ring = 1; at.one = true; settle(); hold(); render(); };
    const ring = (n) => { at.ring = at.ring === n ? 1 : n; render(); };
    const useSum = (on) => { at.sum = on; at.fresh = true; at.one = at.gap = false; at.slot = 0; settle(); letGo(); render(); };
    // This round or the one before, of the player who is throwing.
    const turn = (live) => { const i = find(); if(live !== at.live) live ? openNow() : openLast(i); };
    const readsOf = (slot) => at.live && !at.gap ? Online.readings()[slot] || [] : [];

    // The darts as they are shown: with the place that has been made between two.
    const shown = () => !at.gap ? at.darts : [...at.darts.slice(0, at.slot), none(), ...at.darts.slice(at.slot)].slice(0, 3);

    // spot: where on the board it is, if that is known.
    function put(val, mult, spot = null) {
        if(waiting()) return;
        mult = mult || (val > 20 || !val ? 1 : at.ring);
        const slot = at.slot, darts = typed() ? emptyDarts() : shown().slice(), was = darts[slot], f = { val, mult };
        darts[slot] = { ...f, missed: !val, ...(spot || Likely.spotOf(was, readsOf(slot), f)), hand: true };
        // One dart put right is all. An empty round goes on to the next dart, but not over the camera, which sees it by itself.
        const alone = at.one && (isThrown(was) || at.gap || (at.live && Stand.state.on));
        const next = alone || bullOff ? -1 : at.one ? empty(darts) : slot < 2 ? slot + 1 : -1;
        change(darts, [slot], next, at.gap ? [0, 1, 2].map(k => k < slot ? k : k < 2 ? k + 1 : -1) : null);
    }

    // One of what it could be instead: a field for this dart, or what several darts were heard as.
    function take(k) {
        const w = at.ways && at.ways.list[k];
        if(!w || waiting()) return;
        if(!w.darts) { put(w.val, w.mult, w.x === undefined ? null : { x: w.x, y: w.y }); return; }
        const darts = typed() && w.darts[0].total === undefined ? emptyDarts() : at.darts.slice();
        w.slots.forEach((s, i) => { darts[s] = isThrown(w.darts[i]) ? { ...w.darts[i], hand: true } : none(); });
        change(darts, w.slots);
    }

    // Takes one out, and those after it move up. On an empty place it is the one before that goes.
    function remove() {
        if(waiting() || typed()) return;
        if(at.gap) { between(); return; }
        const here = isThrown(at.darts[at.slot]), k = here ? at.slot : at.slot - 1, full = empty(at.darts) === -1;
        if(!at.darts[k] || !isThrown(at.darts[k])) return;
        const darts = [...at.darts.filter((_, i) => i !== k), none()];
        // Of three, one is still missing now, and that is asked for. Of fewer, it has not been thrown yet.
        const next = !at.live || full || !at.one || !here ? Math.max(0, empty(darts)) : -1;
        change(darts, [], next, [0, 1, 2].map(i => i < k ? i : i === k ? -1 : i - 1));
    }

    // Makes a place before this dart, for one that was not seen; again, and it is gone.
    const canGap = () => !bullOff && !typed() && !isThrown(at.darts[2]) && isThrown(at.darts[at.slot]);
    function between() {
        if(!at.gap && !canGap()) return;
        at.gap = !at.gap; at.one = true; at.ring = 1;
        if(at.gap) letGo(); else hold();
        render();
    }

    function order(k) {
        if(waiting()) return;
        const darts = at.darts.slice();
        [darts[k], darts[k + 1]] = [darts[k + 1], darts[k]];
        change(darts, [], -1, [0, 1, 2].map(i => i === k ? k + 1 : i === k + 1 ? k : i));
    }
    // Two darts change places only where it matters: a bust, a finish or the clock.
    function matters(k) {
        const a = at.darts, b = a.slice(), i = find(), h = players[i].history;
        if(!['x01', 'clock'].includes(gameMode) || bullOff || at.gap || !isThrown(a[k]) || !isThrown(a[k + 1]) || sameDart(a[k], a[k + 1])) return false;
        [b[k], b[k + 1]] = [b[k + 1], b[k]];
        const score = at.live ? players[i].score : h[h.length - 2] + (gameMode === 'clock' ? 1 : 0), before = dartState;
        const [one, other] = [a, b].map(darts => { dartState = darts; const r = calculateScore(score, players[i]); return `${r.rem} ${r.isBust} ${r.isWin} ${r.nextTarget}`; });
        dartState = before;
        return one !== other;
    }

    // slots: the places with something new in them. next: the place that is open after this, -1 when it was the last one.
    // to: where the dart of each place went, when they moved.
    function change(darts, slots, next = -1, to = null) {
        const live = at.live;
        tap();
        at.darts = darts; at.gap = false; at.ring = 1; at.ways = null;
        if(next >= 0) { letGo(); at.slot = next; if(!live) render(); }
        else if(live) close(); else done();
        if(!live || !canThrow()) return;
        dropInstead(to ? undefined : slots);
        dartState = copy(darts);
        if(to) dartsMoved(to);
        selectedSlot = null;
        hideHint();
        afterDartsChanged(to);
        if(slots.length) Stand.said(slots.filter(k => isThrown(dartState[k])));
    }

    function digit(n) {
        if(waiting()) return;
        const old = at.fresh || !typed() ? 0 : Math.max(0, at.darts[0].total), total = n === null ? Math.floor(old / 10) : n < 0 ? n : old * 10 + n;
        if(total > 180) { toast('A round is 180 at most'); return; }
        at.fresh = false;
        change([{ ...none(), total, n: at.darts[0].n || 3, hand: true }, none(), none()], [], 0);
    }
    const tap = () => { if(navigator.vibrate) navigator.vibrate(12); };

    function done() {
        const s = at, i = find();
        if(!s || s.live) { close(); return; }
        if(s.darts[0].total !== undefined && IMPOSSIBLE_TOTALS.includes(s.darts[0].total)) { toast(`${s.darts[0].total} is not possible with three darts`); return; }
        close();
        const same = JSON.stringify(Online.cleanDarts(s.darts)) === JSON.stringify(Online.cleanDarts(lastOf(i)));
        if(same) return;
        if(Online.isGuest()) { Samples.ended(players[i], s.darts, s.turns - 1); Online.act('fix', { name: s.who, turns: s.turns, darts: s.darts }); }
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

    // What it could be instead. Under the finger they stay where they are as long as the dart is the same.
    const nameOf = (d) => !isThrown(d) ? '–' : d.val ? dartLabel({ v: d.val, m: d.mult }) : 'Miss';
    function ways() {
        const d = shown()[at.slot], mine = `${at.sum} ${at.gap} ${at.slot} ${isThrown(d)} ${maybes.length}`, old = at.ways;
        if(old && old.of === mine) {
            // The camera has looked closer and moved it over a wire: the two change places, and the others stay.
            if(!sameDart(old.d, d)) { old.list = old.list.map(w => !w.darts && w.val === d.val && w.mult === d.mult ? { val: old.d.val, mult: old.d.mult } : w); old.d = { ...d }; }
            return old.list;
        }
        const groups = !at.live || at.gap ? [] : maybes.filter(m => at.sum ? m.sum : m.sum || m.slots.includes(at.slot));
        const others = groups.flatMap(m => m.list.slice(1).map(l => ({ slots: m.slots, darts: l, sum: l[0].total !== undefined })));
        const alone = (w) => !w.sum && w.slots.length === 1 && isThrown(w.darts[0]), whole = others.filter(w => !alone(w)).slice(0, 3);
        const list = [...whole, ...(at.sum ? [] : Likely.instead(d, readsOf(at.slot), others.filter(alone).map(w => w.darts[0]), WAYS - whole.length))];
        at.ways = { of: mine, d: { ...d }, list, heard: others.length };
        return list;
    }
    const wayName = (w) => !w.darts ? nameOf({ ...w, missed: !w.val }) : !w.sum ? w.darts.map(nameOf).join(' ') : w.darts[0].total === BUST_TOTAL ? 'Bust' : `= ${w.darts[0].total}`;

    // Only what has changed is written again: a button must not go away from under a finger.
    function write(id, html) {
        const el = byId(id);
        if(el.dataset.was === html) return;
        el.dataset.was = html;
        el.innerHTML = html;
    }

    function render() {
        if(!at) return;
        const { sum, live, slot, gap } = at, darts = shown(), total = typed(), i = find(), n = bullOff ? 1 : 3;
        const key = (label, call, cls = '', more = '') => `<button type="button" class="s-key ${cls}" onclick="Round.${call}" ${more}>${label}</button>`;
        const both = i === currentPlayerIndex && gameActive && canThrow() && lastRound(i), which = (l, t) => `<button type="button" class="${live === l ? 'active' : ''}" onclick="Round.turn(${l})">${t}</button>`;
        byId('round-title').textContent = players[i].name;
        write('round-which', both ? which(true, 'Now') + which(false, 'Last') : live ? 'This round' : 'Last round');
        write('round-now', sum ? `<b class="round-sum">${!total ? '–' : darts[0].total === BUST_TOTAL ? 'Bust' : darts[0].total}</b>`
            : darts.slice(0, n).map((d, k) => `<button type="button" class="turn-slot ${isThrown(d) && !total ? 'filled' : ''} ${k === slot ? 'active' : ''}" onclick="Round.pick(${k})">${total ? '–' : gap && k === slot ? '?' : nameOf(d)}</button>${k < n - 1 && !total && matters(k) ? `<button type="button" class="round-order" onclick="Round.order(${k})" aria-label="Change places">⇄</button>` : ''}`).join('')
            + (totalsFit() && !bullOff ? `<b class="round-total">${total ? '–' : darts.reduce((a, d) => a + d.val * d.mult, 0)}</b>` : ''));
        const list = ways();
        byId('round-ways').style.display = list.length ? '' : 'none';
        write('round-ways', list.map((w, k) => `<button type="button" class="${w.darts || (k === 0 && at.ways.heard) ? 'heard' : ''} ${w.darts && !w.sum ? 'several' : ''}" onclick="Round.take(${k})">${wayName(w)}</button>`).join(''));
        write('round-keys', sum ? `<div class="s-keys round-digits">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(n, `digit(${n})`)).join('')}${gameMode === 'x01' ? key('Bust', 'digit(-1)', 's-side') : '<span></span>'}${key(0, 'digit(0)')}${key('⌫', 'digit(null)', 's-side')}</div>`
            : `<div class="round-rings">${[[1, 'Single'], [2, 'Double'], [3, 'Triple']].map(([n, t]) => `<button type="button" class="${at.ring === n ? 'active' : ''}" onclick="Round.ring(${n})">${t}</button>`).join('')}</div>
            <div class="round-keys">${Array.from({ length: 20 }, (_, n) => key(`${['', '', 'D', 'T'][at.ring]}${n + 1}`, `put(${n + 1})`)).join('')}${key('Miss', 'put(0)', 'side')}${key('25', 'put(25)', 'side')}${key('Bull', 'put(50)', 'side')}${key('Between', 'between()', `side word ${gap ? 'on' : ''}`, gap || canGap() ? '' : 'disabled')}${key('Remove', 'remove()', 'side word')}</div>`);
        write('round-foot', `${totalsFit() && !bullOff ? `<button type="button" onclick="Round.useSum(${!sum})">${sum ? 'Darts' : 'Total'}</button>` : ''}${live ? '' : '<button type="button" onclick="Round.score()">Score</button>'}<button type="button" class="go" onclick="Round.done()">Done</button>`);
    }

    const score = () => { const i = find(); close(); editPlayerScore(i); };

    // A keyboard, if there is one.
    function press(e) {
        if(e.key === 'Enter') { if(e.target.tagName !== 'BUTTON') done(); }
        else if(at.sum && /^[0-9]$/.test(e.key)) digit(Number(e.key));
        else if(e.key === 'Backspace') at.sum ? digit(null) : remove();
    }

    return { openLast, openNow, follow, close, pick, ring, useSum, put, take, remove, between, order, turn, digit, done, score, fix, press, get open() { return !!at; } };
})();
