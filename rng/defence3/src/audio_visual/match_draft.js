"use strict";

// ============================================================
// BEFORE A MATCH: the votes in turn, the arena's unit
// ============================================================
// Every start goes through here (lobbyMatchBegin). With nothing to vote on or to show it goes straight on to the match.
// Else the host's page runs it (match_bans.js and match_arena.js have the rules): it holds the turns, the clock and
// who is ready, takes a team's word from any of its players, chooses for a team that is late or gone, and starts
// the match with the outcome. The guests are told the whole of it with every change (LOBBY_STATE), show it, and send
// only their choice with the turn it is for (LOBBY_DRAFT), or that they are ready (LOBBY_READY), so that a late or doubled one
// does nothing. Alone it is held against an opponent who chooses at random. No match runs meanwhile, and its timer runs
// with its window only.
const DRAFT_LATE_MS = 900, DRAFT_SHOW_MS = 3000, DRAFT_SOLO_MS = 1100, UNIT_SECONDS = 20;
// The host's: { S (draftNew), phase: 'turns' | 'done' | 'unit', until, opts, solo, go (the start), R (arenaRules),
// ready: { peer: 1 } }.
let lobbyDraft = null;
// What this page shows: the same, as told; n: the newest one's number (a channel may deliver out of order).
const _draftView = { D: null, n: 0, host: '', until: 0, chosen: '', sentAt: -1, timer: 0, html: '' };
let _draftNumber = 0;

const _draftKind = id => voteItem(id) || { id, label: '', one: '' };
const _draftTeamName = t => t === DRAFT_RANDOM ? 'Random' : t === DRAFT_HOST ? 'Host' : TEAM_COLOR_NAMES[t] || 'Team';
const _draftColor = t => t < 0 ? '#8593a1' : TEAM_PRESET_COLORS[t] || '#8593a1';
const _draftPlayers = () => { const r = lobbyDraft && lobbyDraft.opts && lobbyDraft.opts.roster; return r instanceof Set ? lobbyPlayers.filter(p => r.has(String(p.peerId))) : lobbyPlayers; };
function _draftTeamOf(peerId) { if (lobbyDraft && lobbyDraft.solo) return 0; const s = computeTeamSetupFromPlayers(lobbyPlayers).teamByPeer[peerId]; return s === undefined ? -9 : s; }
function _draftMe() { return _draftView.D && _draftView.D.solo ? 0 : _draftTeamOf(myPeerId); }

// ---- the host's side ----
// From startHostedGame and startSoloGame once a start is possible. go({ S, round }) starts the match (here at once, or
// when all of it is done). opts.series: the arena's next round (arenaNext).
function lobbyMatchBegin(teams, opts, solo, go) {
    if (lobbyDraft) return;
    if (!_menu.ready) return go({ S: null, round: null });
    menuRulesRead();
    const series = opts && opts.series, S = series && series.votes ? draftAgain(series.votes) : draftNew(teams, !series);
    // (ais: the teams with no player to ask: they choose as an AI does.)
    lobbyDraft = { S, phase: '', until: 0, opts, solo, go, teams: teams.slice(), locals: lobbyLocals.map(l => l.t).filter(t => teams.includes(t)), ais: solo ? teams.filter(t => t !== 0 && !lobbyLocals.some(l => l.t === t)) : lobbyAis.slice(), R: null, ready: {} };
    return _draftNext();
}
// To what comes next: a turn, a moment to read the outcome, the arena's unit, the match.
function _draftNext() {
    const L = lobbyDraft, S = L.S;
    if (S.at < S.turns.length) { L.phase = 'turns'; L.until = performance.now() + S.seconds * 1000; }
    else if (L.phase === 'turns') { L.phase = 'done'; L.until = performance.now() + DRAFT_SHOW_MS; }
    else if (L.phase !== 'unit' && _unitBegin(L)) { L.phase = 'unit'; L.until = L.solo ? Infinity : performance.now() + UNIT_SECONDS * 1000; }
    else return _draftFinish();
    _draftView.timer = _draftView.timer || setInterval(_draftTick, 200);
    _draftTell();
}
// The menu as it is with this draft's outcome in it.
function draftReadConfig(S) {
    const was = [], put = (id, v) => { const el = _menuEl(id); if (el) { was.push([el, el.value]); el.value = v; } };
    if (S) for (const v of VOTE_ITEMS) if (!v.group && S.drawn[v.id]) { put(v.el, S.drawn[v.id]); if (v.id === 'size') put('cfg-mapheight', '0'); }
    try { readConfigFromMenu(); } finally { for (const [el, v] of was) el.value = v; if (was.length) refreshResourceAbundanceMenu(); }
    MODE = null;
    setMatchBans(S ? draftBans(S) : []);
}
// Whether the match is a round of the arena; its rules.
function _unitBegin(L) {
    draftReadConfig(L.S);
    if (gameMode !== 'arena') return false;
    rebuildPrecomputedStatsMap();
    L.R = arenaRules(L.opts && L.opts.series);
    return true;
}
function _draftFinish() {
    const L = lobbyDraft;
    lobbyDraft = null;
    if (_draftView.D) _draftTell();
    return L.go({ S: L.S, round: L.R && { R: L.R, votes: L.S } });
}
function lobbyDraftCancel(why = '') {
    if (!lobbyDraft) return;
    const solo = lobbyDraft.solo;
    lobbyDraft = null;
    setMatchBans([]);
    _draftTell();
    if (!solo && why) _setLobbyStatus(why);
}
// (The lobby is gone.)
function lobbyDraftDrop() { lobbyDraft = null; lobbyRules = null; lobbyDraftShow(null, Infinity, ''); }
// What the guests are told, in every LOBBY_STATE.
function lobbyDraftTold() {
    const L = lobbyDraft;
    if (!L || !L.phase) return null;
    const S = L.S, out = { phase: L.phase, left: L.until === Infinity ? -1 : Math.max(0, Math.round(L.until - performance.now())), solo: L.solo, teams: L.teams, ais: L.ais };
    // (who: the players of a series. Who came to the lobby since waits for its end.)
    if (L.phase === 'unit') return { ...out, R: L.R, ready: _readyTeams(L), who: L.solo ? null : _draftPlayers().map(p => String(p.peerId)) };
    return { ...out, S: { teams: S.teams, mode: S.mode, seconds: S.seconds, items: S.items, choices: S.choices, turns: S.turns, at: S.at, picks: S.picks, drawn: S.drawn } };
}
function _draftTell() {
    _draftNumber = Math.max(_draftNumber + 1, Date.now());
    if (isHost && connections.length) broadcastLobbyState(true);
    lobbyDraftShow(lobbyDraftTold(), _draftNumber, 'me');
}
// A choice of `peerId`'s for turn `at`.
function lobbyDraftChoice(peerId, at, id) {
    const L = lobbyDraft;
    if (!L || L.phase !== 'turns' || Number(at) !== L.S.at || (_draftTeamOf(peerId) !== L.S.turns[L.S.at].t && !(peerId === myPeerId && L.locals.includes(L.S.turns[L.S.at].t)))) return;
    if (draftTake(L.S, String(id))) _draftNext();
}
// `peerId` has seen the unit of round `at`.
function lobbyReadyTake(peerId, at) {
    const L = lobbyDraft;
    if (!L || L.phase !== 'unit' || Number(at) !== L.R.round || L.ready[peerId] || !(L.solo || _draftPlayers().some(p => p.peerId === peerId))) return;
    L.ready[peerId] = 1;
    _draftTell();
}
// The teams that are ready: all of their players say so; those at this device with this page's own.
function _readyTeams(L) {
    const mine = L.ready[myPeerId] ? L.locals : [];
    if (L.solo) return L.ready[myPeerId] ? [0, ...mine] : [];
    const open = new Set(), all = new Set(mine);
    for (const p of _draftPlayers()) { const t = _draftTeamOf(p.peerId); all.add(t); if (!L.ready[p.peerId]) open.add(t); }
    return [...all].filter(t => !open.has(t)).sort((a, b) => a - b);
}
// Five times a second while one is held: the clock, whoever is gone, and on this page the seconds.
function _draftTick() {
    const L = lobbyDraft, now = performance.now();
    if (L) {
        const players = [...(L.solo ? [0] : new Set(_draftPlayers().map(p => _draftTeamOf(p.peerId)))), ...L.locals];
        if (!L.solo && (!isHost || players.length + L.ais.length < 2)) { lobbyDraftCancel('A player left: the start is off.'); return; }
        if (L.phase === 'turns') {
            const t = L.S.turns[L.S.at].t, late = now > L.until + DRAFT_LATE_MS;
            if (late || (L.ais.includes(t) ? now > L.until - L.S.seconds * 1000 + DRAFT_SOLO_MS : !players.includes(t))) { draftTake(L.S); _draftNext(); }
        } else if (L.phase === 'unit') { if (now > L.until + DRAFT_LATE_MS || _readyTeams(L).length >= new Set(players).size) _draftNext(); }
        else if (now > L.until) _draftNext();
    }
    if (_draftView.D) _draftClock();
    else if (!lobbyDraft && _draftView.timer) { clearInterval(_draftView.timer); _draftView.timer = 0; }
}

// ---- on every page ----
// (host: whose it is; another host's numbers start anew.)
function lobbyDraftShow(D, n, host) {
    const V = _draftView;
    if (V.host !== host) { V.host = host; V.n = 0; }
    if (!(n >= V.n)) return;
    V.n = n;
    if (!_menu.ready) return;
    D = _draftValid(D);
    const was = V.D, box = _menuEl('draft-popup');
    if (gameStarted && !gameOver) D = null;
    const votes = D && D.phase !== 'unit';
    V.D = D; if (D) V.until = D.left < 0 ? Infinity : performance.now() + D.left;
    if (!votes) { V.html = ''; if (box.open) box.close(); }
    arenaUnitShow(D && D.phase === 'unit' ? D : null);
    if (!D) return;
    if (!V.timer) V.timer = setInterval(_draftTick, 200);
    // (One window at a time: another of the menu's would lie over it.)
    if (!was) for (const el of document.querySelectorAll('dialog[open]')) if (el !== box && el.id !== 'unit-popup') el.close();
    if (votes) {
        if (!was || !was.S || was.S.at !== D.S.at || was.phase !== D.phase) {
            V.sentAt = -1;
            // (A choice made ahead of one's turn stays while it can be had.)
            if (V.chosen && !(D.phase === 'turns' && draftFree(D.S, D.S.turns[D.S.at].k).includes(V.chosen))) V.chosen = '';
        }
        _draftRender();
        if (!box.open) box.showModal();
    }
    _draftClock();
}
function _draftValid(D) {
    if (!D || typeof D !== 'object' || !['turns', 'done', 'unit'].includes(D.phase)) return null;
    const whole = v => Math.floor(Number(v) || 0), out = { phase: D.phase, left: Number(D.left) < 0 ? -1 : Math.min(600000, Number(D.left) || 0), solo: !!D.solo, teams: aiTeamsValid(D.teams), ais: aiTeamsValid(D.ais) };
    if (D.phase === 'unit' && Array.isArray(D.who) && !D.who.includes(String(myPeerId))) return null;
    if (D.phase === 'unit') { const R = arenaRulesValid(D.R); return R && { ...out, R, ready: Array.isArray(D.ready) ? D.ready.map(whole) : [] }; }
    const S = D.S && typeof D.S === 'object' && Array.isArray(D.S.turns) && Array.isArray(D.S.picks) && Array.isArray(D.S.choices) ? D.S : null;
    if (!S) return null;
    const kinds = new Set(VOTE_ITEMS.map(v => v.id)), text = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n);
    out.S = { teams: whole(S.teams), mode: text(S.mode, 20), seconds: Math.max(1, whole(S.seconds)), at: Math.max(0, whole(S.at)), items: votesNormal({ items: S.items }).items, drawn: {},
        choices: S.choices.slice(0, 300).map(c => ({ id: text(c && c.id, 80), kind: text(c && c.kind, 20), label: text(c && c.label, 60), what: text(c && c.what, 200), keys: (c && Array.isArray(c.keys) ? c.keys : []).filter(k => BASE_CARD_TYPES[k]) })).filter(c => kinds.has(c.kind)),
        turns: S.turns.slice(0, 200).map(t => ({ t: whole(t && t.t), k: text(t && t.k, 20) })).filter(t => kinds.has(t.k)) };
    const known = new Set(out.S.choices.map(c => c.id));
    out.S.picks = S.picks.slice(0, 200).map(p => ({ id: text(p && p.id, 80), k: text(p && p.k, 20), t: whole(p && p.t) })).filter(p => known.has(p.id));
    for (const k of kinds) if (S.drawn && typeof S.drawn[k] === 'string') out.S.drawn[k] = S.drawn[k].slice(0, 60);
    if (D.phase === 'turns' && out.S.at >= out.S.turns.length) return null;
    return out;
}
function _draftMyTurn() { const D = _draftView.D; return !!D && D.phase === 'turns' && (D.S.turns[D.S.at].t === _draftMe() || _draftLocal(D.S.turns[D.S.at].t)); }
const _draftLocal = t => !!lobbyDraft && lobbyDraft.locals.includes(t);
function _draftSend() {
    const V = _draftView, D = V.D;
    if (!V.chosen || !_draftMyTurn() || V.sentAt === D.S.at) return;
    V.sentAt = D.S.at;
    // (Shown as sent at once; the host's answer turns the page.)
    if (lobbyDraft) lobbyDraftChoice(myPeerId, D.S.at, V.chosen);
    else if (connections[0]) { try { connections[0].send({ type: 'LOBBY_DRAFT', at: D.S.at, id: V.chosen }); } catch { } _draftRender(); }
}
function _draftRender() {
    const V = _draftView, D = V.D, S = D.S, turn = D.phase === 'turns' ? S.turns[S.at] : null, way = k => (S.items[k] && S.items[k].way) || 'ban', pick = !!turn && way(turn.k) === 'pick', mine = _draftMyTurn(), sent = turn && V.sentAt === S.at;
    const esc = _escapeHtml, nameOf = id => (S.choices.find(c => c.id === id) || {}).label || '';
    _menuEl('draft-title').textContent = turn ? (pick ? 'Pick ' : 'Ban ') + _draftKind(turn.k).one : 'This match';
    // The turns, by setting, each with what it took. (A skipped one has none.)
    const taken = S.picks.slice(), take = (t, k) => { const i = taken.findIndex(p => p.t === t && p.k === k); return i < 0 ? null : taken.splice(i, 1)[0]; };
    let strip = '';
    for (const K of VOTE_ITEMS) {
        if (!S.items[K.id] || !draftFits(S, K.id)) continue;
        const chips = [], cls = way(K.id) === 'pick' && S.items[K.id].how === 'vote' ? ' is-in' : ' is-gone';
        for (const t of [DRAFT_HOST, DRAFT_RANDOM]) for (let p; (p = take(t, K.id));) chips.push(`<span class="draft-chip${cls}" style="--c:${_draftColor(t)}" title="${_draftTeamName(t)}">${esc(nameOf(p.id))}</span>`);
        S.turns.forEach((u, i) => {
            if (u.k !== K.id) return;
            const p = i < S.at ? take(u.t, u.k) : null;
            chips.push(`<span class="draft-chip${i === S.at && turn ? ' is-now' : ''}${p ? cls : ' is-open'}" style="--c:${_draftColor(u.t)}" title="${_draftTeamName(u.t)}">${p ? esc(nameOf(p.id)) : i < S.at ? '–' : _draftTeamName(u.t)}</span>`);
        });
        const drawn = S.drawn[K.id] ? `<b>→ ${esc(nameOf(K.id + ':' + S.drawn[K.id]))}</b>` : '';
        if (chips.length || drawn) strip += `<div class="draft-kind"><small>${K.label}</small>${chips.join('')}${drawn}</div>`;
    }
    const strips = _menuEl('draft-turns');
    if (strips.dataset.html !== strip) { strips.dataset.html = strip; strips.innerHTML = strip; const now = strips.querySelector('.is-now'); if (now) now.scrollIntoView({ block: 'nearest' }); }
    const names = turn && !D.solo && !D.ais.includes(turn.t) ? lobbyPlayers.filter(p => _draftTeamOf(p.peerId) === turn.t).map(p => p.name || 'Player').join(', ') : '';
    _menuEl('draft-text').textContent = !turn ? '' : sent ? 'Sent' : mine ? (lobbyDraft && lobbyDraft.locals.length ? localLobbyName(turn.t) + ': your turn' : 'Your turn') : names || (D.ais.includes(turn.t) ? 'AI' : _draftTeamName(turn.t));
    _menuEl('draft-text').style.setProperty('--c', turn ? _draftColor(turn.t) : '#c9d2dc');
    _menuEl('draft-text').classList.toggle('is-mine', mine && !sent);
    let html = '';
    if (turn) for (const c of S.choices) {
        if (c.kind !== turn.k) continue;
        const by = S.picks.find(p => p.id === c.id);
        html += `<button type="button" class="ban-tile${by ? (pick ? ' is-picked' : ' is-banned') : ''}${V.chosen === c.id ? ' is-chosen' : ''}" data-draft="${esc(c.id)}" title="${by ? _draftTeamName(by.t) : esc(c.what)}" aria-pressed="${V.chosen === c.id}" ${!by && !sent ? '' : 'disabled'}${by ? ` style="--c:${_draftColor(by.t)}"` : ''}>${banIcons(c)}<b>${esc(c.label)}</b></button>`;
    }
    const things = _menuEl('draft-things');
    if (V.html !== html) { const at = things.scrollTop; V.html = html; things.innerHTML = html; things.scrollTop = turn ? at : 0; }
    things.hidden = !turn;
    const go = _menuEl('btn-draft-take');
    go.hidden = !turn;
    go.disabled = !mine || !V.chosen || sent;
    go.textContent = (pick ? 'Pick ' : 'Ban ') + (V.chosen ? nameOf(V.chosen) : '…');
    _menuEl('btn-draft-leave').textContent = lobbyDraft ? 'Cancel' : 'Leave';
}
// The seconds left, and at their end the choice made so far.
function _draftClock() {
    const V = _draftView, D = V.D, left = Math.max(0, V.until - performance.now()), unit = D.phase === 'unit', el = _menuEl(unit ? 'unit-clock' : 'draft-clock'), text = D.phase === 'done' || left === Infinity ? '' : String(Math.ceil(left / 1000));
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('is-short', D.phase !== 'done' && left < 6000);
    if (left <= 0 && D.phase === 'turns') _draftSend();
}
function _draftLeave() { if (lobbyDraft) lobbyDraftCancel('The start was cancelled.'); else { lobbyDraftShow(null, Infinity, ''); leaveOnlineLobby(); } }
function initMatchDraft() {
    const V = _draftView, box = _menuEl('draft-popup');
    // (Escape does not close it: it is the match's start.)
    box.addEventListener('cancel', ev => ev.preventDefault());
    box.addEventListener('close', () => { if (V.D && V.D.phase !== 'unit' && !box.open) box.showModal(); });
    // (On the press, not its release: another's choice in between makes the tiles anew. By key: the click.)
    for (const type of ['mousedown', 'click']) _menuEl('draft-things').addEventListener(type, ev => {
        if (type === 'click' ? ev.detail > 0 : ev.button !== 0) return;
        const b = ev.target.closest('[data-draft]');
        if (!b || b.disabled || !V.D || V.D.phase !== 'turns') return;
        const id = b.dataset.draft;
        V.chosen = V.chosen === id ? '' : id;
        _draftRender();
        // (Made anew: the keys go on from it.)
        const again = type === 'click' && [..._menuEl('draft-things').children].find(o => o.dataset.draft === id);
        if (again) again.focus();
    });
    _menuEl('btn-draft-take').addEventListener('click', _draftSend);
    _menuEl('btn-draft-leave').addEventListener('click', _draftLeave);
    initArenaUnit();
}
