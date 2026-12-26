"use strict";

// ============================================================
// THE ARENA'S CURSORS, AND SEVERAL PLAYERS AT THIS DEVICE (experimental)
// ============================================================
// game/match_turns.js has what the simulation knows of several at one device. Here: who sits at this page (seatTeams),
// whose orders its actions are, the lobby's rows and the window of keys, and the two ways to play:
// - the arena, for everybody, alone, online or several here: each has a cursor, and the army goes to it. The mouse, a
//   finger, four keys or a gamepad moves it. All of the map is in view, with the armies and cursors alone, the top bar
//   over it and a line of numbers under it.
// - the other modes, several here in turns: the page shows the team whose turn it is, with that team's camera and groups.
// Gamepads take the last seats (seatPadOf): the stick or the cross moves.
// (Loaded by the simulation's worker too: seatTeams is empty there.)

// The teams at this device in seat order, this page's own first ([]: nobody shares it).
let seatTeams = [];
// Whose order is made just now, when it is not the shown team's (-1: the shown team's).
let _seatActing = -1;
const SEAT_KEYS = ['up', 'left', 'down', 'right'];
const SEAT_KEY_NAMES = { up: 'Up', left: 'Left', down: 'Down', right: 'Right' };
const SEAT_KEYS_DEFAULT = [
    ['KeyW', 'KeyA', 'KeyS', 'KeyD'],
    ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
    ['KeyI', 'KeyJ', 'KeyK', 'KeyL'],
    ['Numpad8', 'Numpad4', 'Numpad5', 'Numpad6'],
];
const SEAT_KEYS_STORE = 'defence3.localPlayers';
// (A cursor crosses the map's longer side in so many seconds; twice as fast after a double press within so many ms.)
const SEAT_CROSS_SECONDS = 3.5, SEAT_DOUBLE_MS = 300;
// (The view never closer than so many tiles around the zone's middle.)
const SEAT_ZONE_LEAST = 7;
// (An order when the cursor moved so far, tiles; at most one in so many ms, and more for a big army.)
const SEAT_ORDER_TILES = 0.4, SEAT_ORDER_MS = 200;

let _seatKeysKept = false;
let _seatKeys = SEAT_KEYS_DEFAULT.map(k => k.slice());
// cursors: { t, x, y, held, tap, fast, stick, point (where on the screen a mouse or finger has it), by (its pointer), share
// ({ n, i }: with others on the team, whose part of the army it leads), sent }.
const _seats = { masks: 0, cursors: [], out: new Set(), at: 0, statAt: 0, barHtml: '', fit: null, turnN: -1, mineN: -1, held: false, heldTo: 0, views: {}, glide: null, whole: false, hudHtml: '', cardHtml: '' };
perMatch(() => {
    Object.assign(_seats, { cursors: [], out: new Set(), at: 0, statAt: 0, barHtml: '', fit: null, turnN: -1, mineN: -1, held: false, views: {}, glide: null, whole: false, hudHtml: '', cardHtml: '' });
    _seatActing = -1;
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.remove('mode-turns');
    for (const id of ['arena-bar', 'turn-hud', 'turn-card']) { const el = document.getElementById(id); if (el) el.hidden = true; }
});

function localSeatsOn() { return seatTeams.length > 1 && gameStarted && (!isMultiplayer || isHost); }
// Whether the page is played with cursors (the arena), and whose they are: those here, or this player's.
function seatsArena() { return gameStarted && arenaOn(); }
function arenaSeats() { return seatTeams.length ? seatTeams : spectateMode !== 'none' || localDefeated ? [] : [localPlayerId]; }
const _seatOut = t => _seats.out.has(t) || modeTeamOut(t);
const localSeatsAlive = () => seatTeams.filter(t => !_seats.out.has(t) && !resignedTeams.has(t));
// Whether this page stays in the match although the shown team is out.
function localSeatsHold() { return localSeatsOn() && !gameOver && localSeatsAlive().length > 0; }
function localSeatsNoteOut(list) {
    if (!localSeatsOn() || !Array.isArray(list) || !list.length) return;
    let more = false;
    for (const t of list) if (seatTeams.includes(t) && !_seats.out.has(t)) { _seats.out.add(t); more = true; }
    if (!more || gameOver) return;
    if (!localSeatsAlive().length) { if (!localDefeated) enterSpectateMode('defeated', { auto: true }); }
}
// The menu's Resign: the shown team, or at one keyboard everybody at it.
function localSeatResign() {
    for (const t of seatsArena() ? arenaSeats() : [localPlayerId]) {
        if (_seats.out.has(t)) continue;
        if (isMultiplayer) queueHostAdminAction({ action: 'forceResignTeam', targetTeam: t });
        else seatAct(t, { action: 'resign' });
        _seats.out.add(t);
    }
    if (!localSeatsAlive().length) enterSpectateMode('defeated');
    else _seats.held = false;
}
function seatAct(t, action) { const was = _seatActing; _seatActing = t; try { return queueAction(action); } finally { _seatActing = was; } }

// The menu's seconds before the next one at this device decides (Infinity: until pressed).
function menuTurnWait() { const v = _menuEl('cfg-turn-wait').value; return v === 'press' ? Infinity : v === 'custom' ? Math.max(0, Math.min(60, _menuNum('cfg-turn-wait-custom', TURN_GAP_SECONDS))) : v === '' || !(Number(v) >= 0) ? TURN_GAP_SECONDS : Number(v); }
// (A select's number, or the one beside it.)
function _menuPick(id) { const v = _menuEl(id).value; return v === 'custom' ? _menuNum(id + '-custom', NaN) : Number(v); }
// A match about to start (utils_networking.js): main: this page's own team; locals: the others here.
function localMatchPrepare(main, locals, online) {
    LOCAL_TEAMS = locals.slice();
    LOCAL_NAMES = {};
    for (const l of lobbyLocals) if (locals.includes(l.t) && l.name) LOCAL_NAMES[l.t] = l.name;
    seatTeams = locals.length ? [main, ...locals] : [];
    const wait = menuTurnWait();
    TURNS = menuExperimentalOn() && gameMode !== 'arena' && (_menuEl('cfg-turns').checked || locals.length) ? turnsValid({ len: _menuPick('cfg-turn-length'), act: _menuPick('cfg-turn-act'), gap: online ? (wait === Infinity ? TURN_GAP_SECONDS : wait) : 0, seats: seatTeams, idle: online ? [] : activeTeamIds.filter(t => t !== main && !locals.includes(t) && !AI_TEAMS.includes(t)) }) : null;
    _seatWait = wait;
    // (Who shares a screen sees the others' there: so does everybody, or the ones elsewhere were worse off. The arena: all is seen.)
    if (locals.length || gameMode === 'arena') { fullVisibility = true; teamVisibilityHistory = false; }
}

// ---- a saved scene ---- (utils_solo_snapshot.js: who plays at this device, and the turns.)
function turnsSaved() {
    if (!TURNS) return null;
    const seats = localSeatsOn() ? localSeatsAlive() : [], many = seats.length > 1;
    if (many) _seatKeep();
    const V = _seats.views;
    return { len: TURNS.len, act: TURNS.act, seats: many ? seats : [], names: many ? { ...LOCAL_NAMES } : {},
        views: many ? Object.fromEntries(seats.filter(t => V[t]).map(t => [t, { x: V[t].x / TILE, y: V[t].y / TILE, zoom: V[t].zoom }])) : {} };
}
function turnsLoad(h) {
    LOCAL_TEAMS = []; LOCAL_NAMES = {}; seatTeams = []; TURNS = null;
    const T = h.turns;
    if (!T || !menuExperimentalOn()) return;
    EXPERIMENTAL_ON = true;
    TURNS = turnsValid({ len: T.len, act: T.act, gap: 0, seats: (Array.isArray(T.seats) ? T.seats : []).filter(t => h.teams.includes(t)) });
    const played = TURNS.seats.length ? TURNS.seats : [h.player];
    TURNS = turnsValid({ ...TURNS, idle: h.teams.filter(t => !played.includes(t) && !AI_TEAMS.includes(t)) });
    if (!TURNS.seats.length) return;
    seatTeams = TURNS.seats.slice(); LOCAL_TEAMS = seatTeams.slice(1); localPlayerId = seatTeams[0];
    for (const t of LOCAL_TEAMS) if (T.names && T.names[t]) LOCAL_NAMES[t] = String(T.names[t]).slice(0, 24);
    _seatWait = menuTurnWait();
    fullVisibility = true; teamVisibilityHistory = false;
}
function seatViewsLoad(h) {
    for (const t of seatTeams) { const v = h.turns.views && h.turns.views[t]; if (v && v.zoom > 0 && Number.isFinite(v.x) && Number.isFinite(v.y)) _seats.views[t] = { x: v.x * TILE, y: v.y * TILE, zoom: v.zoom }; }
    const v = _seats.views[localPlayerId];
    if (seatTeams.length && v) { camera.x = v.x; camera.y = v.y; camera.zoom = v.zoom; }
}

// ---- in the lobby ----
// [{ t: team, name }], beside this page's own player.
let lobbyLocals = [];
// (As the host tells them, on a guest's page.)
function lobbyLocalsShown() { return lobbyUiMode !== 'guest' ? lobbyLocals : lobbyRules && Array.isArray(lobbyRules.locals) ? lobbyRules.locals.filter(l => l && Object.hasOwn(TEAM_PRESET_COLORS, l.t)).slice(0, LOCAL_MOST - 1).map(l => ({ t: Number(l.t), name: String(l.name || '').slice(0, 24) })) : []; }
const localLobbyName = t => { const l = lobbyLocals.find(l => l.t === t); return (l && l.name) || TEAM_COLOR_NAMES[t] || 'Player'; };
// Each on a team of its own. (Without the experimental features: nobody.)
function lobbyLocalsSettle(taken) {
    if (!lobbyLocals.length) return;
    if (!menuExperimentalOn()) { lobbyLocals = []; return; }
    const used = new Set(taken), out = [];
    for (const l of lobbyLocals) {
        let t = l.t;
        if (used.has(t)) t = TEAM_PRESET_COLORS.findIndex((_, i) => !used.has(i) && !lobbyLocals.some(o => o.t === i));
        if (t < 0) continue;
        used.add(t); out.push({ t, name: l.name });
    }
    lobbyLocals = out;
}
function lobbyLocalsHtml(mine, free) {
    return lobbyLocalsShown().map((l, i) => {
        const team = TEAM_COLOR_NAMES[l.t], keys = _seatKeys[i + 1].map(seatKeyLabel), pad = mine && seatPadOf(i + 1, lobbyLocals.length + 1);
        return `<div class="lobby-ai lobby-local"><${mine ? `button type="button" data-local-color="${l.t}"` : 'span'} class="lobby-color is-shown" style="--c:${TEAM_PRESET_COLORS[l.t]}" title="${team} team${mine && free > 0 ? ': press for another' : ''}" aria-label="Local player: ${team} team"></${mine ? 'button' : 'span'}>`
            + (mine ? `<input type="text" maxlength="24" data-local-name="${l.t}" placeholder="${team}" aria-label="Name of the ${team} player">` : `<b>${_escapeHtml(l.name || team)}</b>`)
            + (mine && _menuEl('cfg-gamemode').value === 'arena' ? `<button type="button" class="lobby-ai-set" data-local-keys="${i + 1}" title="${pad ? 'Gamepad' : 'Its keys in the arena: ' + _escapeHtml(keys.join(' '))}" aria-label="Keys of the ${team} player">${pad ? '🎮' : '⌨ ' + _escapeHtml(keys.join(' '))}</button>` : '')
            + (mine ? `<button type="button" data-local-out="${l.t}" title="Take out" aria-label="Take the ${team} player out">✕</button>` : '') + '</div>';
    }).join('');
}
// (Names are set, not written into the html: a name typed never makes the row anew.)
function lobbyLocalNamesPut() { for (const el of document.querySelectorAll('[data-local-name]')) { const l = lobbyLocals.find(l => l.t === Number(el.dataset.localName)); if (l && document.activeElement !== el) el.value = l.name; } }
function _lobbyLocalsChanged() { lobbyAiSet(lobbyAis); menuRefresh(); }
function _lobbyLocalPress(b, next) {
    if (b.id === 'btn-add-local') {
        const t = next(-1);
        if (t >= 0 && lobbyLocals.length < LOCAL_MOST - 1) { lobbyLocals = [...lobbyLocals, { t, name: '' }]; _lobbyLocalsChanged(); }
        const again = _menuEl('btn-add-local'); if (again) again.focus();
    } else if (b.dataset.localKeys) openLocalKeys(null);
    else if (b.dataset.localOut) { lobbyLocals = lobbyLocals.filter(l => l.t !== Number(b.dataset.localOut)); _lobbyLocalsChanged(); }
    else if (b.dataset.localColor) { const was = Number(b.dataset.localColor), t = next(was); if (t >= 0) { lobbyLocals = lobbyLocals.map(l => l.t === was ? { t, name: l.name } : l); _lobbyLocalsChanged(); } }
    else return false;
    return true;
}

// ---- the keys ----
const _keyNames = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=', IntlBackslash: '<', NumpadAdd: 'N+', NumpadSubtract: 'N-', NumpadMultiply: 'N*', NumpadDivide: 'N/', NumpadDecimal: 'N.' };
const _keyLayout = {}; // (What the keyboard's own layout has there, where the browser tells.)
function seatKeyLabel(code) { return _keyNames[code] || _keyLayout[code] || String(code).replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'N').replace(/([a-z])([A-Z])/g, '$1 $2'); }
function _seatKeysLoad() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(SEAT_KEYS_STORE)); } catch { }
    // (Once there were two more a player, after these.)
    const kept = raw && Array.isArray(raw.keys) ? raw.keys.map(k => Array.isArray(k) ? k.slice(0, SEAT_KEYS.length) : []) : [], flat = kept.flat();
    if (kept.length === LOCAL_MOST && flat.length === LOCAL_MOST * SEAT_KEYS.length && new Set(flat).size === flat.length && flat.every(k => typeof k === 'string' && /^\w{1,24}$/.test(k))) { _seatKeys = kept; _seatKeysKept = true; }
}
function _seatKeysSave() { _seatKeysKept = true; try { localStorage.setItem(SEAT_KEYS_STORE, JSON.stringify({ keys: _seatKeys })); } catch { } }
// asking: { p: player, k: which key, all: on to the next } while a key is waited for.
const _keysWin = { asking: null, go: null };
function openLocalKeys(go) {
    _keysWin.go = go; _keysWin.asking = null;
    _keysRender();
    const el = _menuEl('keys-popup');
    if (!el.open) el.showModal();
    _menuEl('btn-keys-start').focus();
}
function _keysRender() {
    const A = _keysWin.asking, n = Math.max(2, lobbyLocals.length + 1), key = (p, k) => `<button type="button" class="seat-key${A && A.p === p && A.k === k ? ' is-asked' : ''}" data-key="${p}-${k}" title="${SEAT_KEY_NAMES[SEAT_KEYS[k]]}" aria-label="${SEAT_KEY_NAMES[SEAT_KEYS[k]]}: ${_escapeHtml(seatKeyLabel(_seatKeys[p][k]))}">${A && A.p === p && A.k === k ? '?' : _escapeHtml(seatKeyLabel(_seatKeys[p][k]))}</button>`;
    let html = '';
    for (let p = 0; p < n; p++) {
        const t = p === 0 ? (isHost && isMultiplayer ? computeTeamSetupFromLobby().teamByPeer[myPeerId] ?? 0 : 0) : lobbyLocals[p - 1] ? lobbyLocals[p - 1].t : -1;
        html += `<div class="seat-keys" style="--c:${t < 0 ? '#8593a1' : TEAM_PRESET_COLORS[t]}"><b>${t < 0 ? 'Player ' + (p + 1) : _escapeHtml(localLobbyName(t))}</b><div class="seat-pad">${key(p, 0)}${key(p, 1)}${key(p, 2)}${key(p, 3)}</div><button type="button" data-keys-all="${p}">Set all</button></div>`;
    }
    _menuEl('keys-players').innerHTML = html;
    _menuEl('btn-keys-start').textContent = _keysWin.go ? 'Start' : 'Done';
}
function _keysPress(ev) {
    const A = _keysWin.asking;
    if (!A || !_menuEl('keys-popup').open) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (ev.repeat) return;
    if (ev.code !== 'Escape' && ev.code) {
        // (Another's key: that one gets this one's.)
        const was = _seatKeys[A.p][A.k];
        for (const K of _seatKeys) { const i = K.indexOf(ev.code); if (i >= 0) K[i] = was; }
        _seatKeys[A.p][A.k] = ev.code;
        _seatKeysSave();
        _keysWin.asking = A.all && A.k + 1 < SEAT_KEYS.length ? { p: A.p, k: A.k + 1, all: true } : null;
    } else _keysWin.asking = null;
    _keysRender();
    if (!_keysWin.asking) _menuEl('btn-keys-start').focus();
}
// Before a match in the arena: everybody's keys, to change or to keep. True: this window goes on with the start.
function localKeysFirst(opts, go) {
    if (!lobbyLocals.length || (opts && (opts.start || opts.keysSet || opts.series)) || !_menu.ready) return false;
    if (_menuEl('cfg-gamemode').value !== 'arena' && !_menuEl('cfg-how-mode').value) return false;
    // (Once: the lobby has them too.)
    if (_seatKeysKept) return false;
    _seatKeysSave();
    openLocalKeys(go);
    return true;
}
function initLocalPlayers() {
    _seatKeysLoad();
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(m => { for (const [code, k] of m) if (/^(Key|Digit|Bracket|Semi|Quote|Back|Slash|Minus|Equal|Intl|Comma|Period)/.test(code)) _keyLayout[code] = k.toUpperCase(); lobbyAiRender(); }).catch(() => { });
    const el = _menuEl('keys-popup');
    window.addEventListener('keydown', _keysPress, true);
    el.addEventListener('click', ev => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.key) { const [p, k] = b.dataset.key.split('-').map(Number); _keysWin.asking = { p, k }; _keysRender(); }
        else if (b.dataset.keysAll) { _keysWin.asking = { p: Number(b.dataset.keysAll), k: 0, all: true }; _keysRender(); }
        else if (b.id === 'btn-keys-reset') { _seatKeys = SEAT_KEYS_DEFAULT.map(k => k.slice()); _seatKeysSave(); _keysWin.asking = null; _keysRender(); }
        else if (b.id === 'btn-keys-close') { _keysWin.go = null; el.close(); }
        else if (b.id === 'btn-keys-start') { const go = _keysWin.go; _keysWin.go = null; el.close(); if (go) go(); }
    });
    el.addEventListener('close', () => { _keysWin.go = null; _keysWin.asking = null; lobbyAiRender(); });
    _menuEl('lobby-ais').addEventListener('input', ev => { const l = lobbyLocals.find(l => l.t === Number(ev.target.dataset.localName)); if (l) l.name = ev.target.value.trim().slice(0, 24); });
    _menuEl('lobby-ais').addEventListener('change', ev => { if (ev.target.dataset.localName && isHost && connections.length) broadcastLobbyState(true); });
    window.addEventListener('keydown', _seatKeyDown, true);
    window.addEventListener('keyup', _seatKeyUp, true);
    if (navigator.getGamepads) for (const type of ['gamepadconnected', 'gamepaddisconnected']) window.addEventListener(type, _padsChanged);
    window.addEventListener('blur', () => { for (const c of _seats.cursors) { c.held = {}; c.fast = ''; } });
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) window.addEventListener(type, _seatPointer, true);
    // (Nothing else is done in the view there: no selection, no orders by hand. The middle button still turns it.)
    for (const type of ['mousedown', 'click', 'dblclick', 'wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, ev => { if (_seatOnView(ev) && !(type === 'mousedown' && ev.button === 1)) ev.stopImmediatePropagation(); }, { capture: true, passive: true });
}

// ---- the arena ----
const _seatOnView = ev => seatsArena() && ev.target instanceof Element && !!ev.target.closest('#game-area') && !ev.target.closest('button');
// (At the release too: a quick tap is over before a slow frame.)
function _seatTo(c) { const w = screenToWorld(c.point.x, c.point.y); c.x = w.x; c.y = w.y; }
// The mouse, or a finger: alone the cursor is where it is; of several here a press takes the nearest one, until released.
function _seatPointer(ev) {
    const C = _seats.cursors;
    if (!C.length || !seatsArena()) return;
    let c = C.find(c => c.by === ev.pointerId);
    if (ev.type === 'pointerup' || ev.type === 'pointercancel') { if (c) { c.by = null; if (c.point) _seatTo(c); if (C.length > 1 || ev.pointerType !== 'mouse') c.point = null; } return; }
    if (!c) {
        if (gameOver || !_seatOnView(ev)) return;
        if (ev.type === 'pointerdown') {
            if (ev.button !== 0) return;
            const w = screenToWorld(ev.clientX, ev.clientY), d = c => Math.hypot(c.x - w.x, c.y - w.y);
            c = C.filter(c => c.by === null && !_seatOut(c.t)).sort((a, b) => d(a) - d(b))[0];
            if (c) c.by = ev.pointerId;
        } else if (C.length === 1 && ev.pointerType === 'mouse') c = C[0];
        if (!c) return;
    }
    c.point = { x: ev.clientX, y: ev.clientY };
}
const _seatTyping = ev => (ev.target && ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable]')) || document.querySelector('dialog[open]');
function _seatKeyDown(ev) {
    if (_seats.held && !_seatTyping(ev) && (ev.code === 'Enter' || ev.code === 'Space')) { ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) seatTurnBegin(); return; }
    if (ev.code === 'Enter' && turnState !== null && !gameOver && !_seatTyping(ev) && _turnMine()) { ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) queueAction({ action: 'endTurn' }); return; }
    if (!seatsArena() || gameOver || _seatTyping(ev) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const [i, k] = _seatKeyOf(ev.code);
    if (i >= 0) {
        ev.preventDefault(); ev.stopImmediatePropagation();
        // (When it was pressed: not when a slow frame came to it.)
        if (!ev.repeat) _seatPress(i, k, ev.timeStamp);
        return;
    }
    // (The game's other keys are for what the arena does not have.)
    if (ev.key.length === 1 || ev.key.startsWith('Arrow') || ev.key === 'Enter') { ev.stopImmediatePropagation(); if (ev.code === 'Space') ev.preventDefault(); }
}
// Whose key it is, and which: [-1, -1]: nobody's. (Alone: the first two players' both.)
function _seatKeyOf(code) {
    const n = _seats.cursors.length;
    for (let p = 0; p < (n === 1 ? 2 : n); p++) { const k = _seatKeys[p].indexOf(code); if (k >= 0) return [n === 1 ? 0 : p, k]; }
    return [-1, -1];
}
function _seatPress(i, k, now) {
    const c = _seats.cursors[i], name = SEAT_KEYS[k];
    if (!c) return;
    if (now - (c.tap[name] || -1e9) < SEAT_DOUBLE_MS) c.fast = name;
    c.tap[name] = now; c.held[name] = true; c.point = null;
}
function _seatRelease(i, k) { const c = _seats.cursors[i]; if (c) { delete c.held[SEAT_KEYS[k]]; if (c.fast === SEAT_KEYS[k]) c.fast = ''; } }
function _seatKeyUp(ev) {
    if (!seatsArena()) return;
    const [i, k] = _seatKeyOf(ev.code);
    if (i >= 0) { _seatRelease(i, k); ev.preventDefault(); ev.stopImmediatePropagation(); }
}
// ---- gamepads ----
// (Read by a timer while there are any: they have no events, and a frame may be long.)
const _pads = { list: [], down: new Map(), timer: 0 };
const PAD_BUTTONS = [12, 14, 13, 15]; // (By SEAT_KEYS.)
// The gamepad of seat i of n here: the last seats have them, the keyboard is the others'.
function seatPadOf(i, n) { return _pads.list[i - Math.max(0, n - _pads.list.length)] || null; }
function _padsChanged() {
    _pads.list = [...navigator.getGamepads()].filter(p => p && p.connected);
    _pads.down.clear();
    for (const c of _seats.cursors) { c.held = {}; c.fast = ''; c.stick = null; }
    if (_pads.list.length && !_pads.timer) _pads.timer = setInterval(_padsRead, 16);
    else if (!_pads.list.length) { clearInterval(_pads.timer); _pads.timer = 0; }
    lobbyAiRender();
}
function _padsRead() {
    const C = _seats.cursors, n = C.length;
    if (!n || !seatsArena() || gameOver) return;
    const now = performance.now(), all = navigator.getGamepads(), busy = !!document.querySelector('dialog[open]');
    for (let i = 0; i < n; i++) {
        const was = seatPadOf(i, n), p = was && all[was.index];
        if (!p) continue;
        const x = p.axes[0] || 0, y = p.axes[1] || 0, m = Math.min(1, Math.hypot(x, y));
        // (The stick says how fast too: all the way, as after a double press.)
        C[i].stick = m > 0.2 && !busy ? { x: x / m * m * m * 2, y: y / m * m * m * 2 } : null;
        if (C[i].stick) C[i].point = null;
        const D = _pads.down.get(p.index) || []; _pads.down.set(p.index, D);
        PAD_BUTTONS.forEach((b, k) => {
            const down = !busy && !!p.buttons[b] && p.buttons[b].pressed;
            if (down === !!D[k]) return;
            D[k] = down;
            if (down) _seatPress(i, k, now); else _seatRelease(i, k);
        });
    }
}
// Each team's units: how many, their health, where. One pass, some times a second.
function _seatsCount() {
    const F = simClientCurrentUnitVis(), by = {};
    for (const t of activeTeamIds) by[t] = { n: 0, hp: 0, max: 0, x: 0, y: 0 };
    const add = (o, e, m, x, y) => { const S = by[o]; if (!S) return; S.n++; S.hp += e; S.max += m; S.x += x; S.y += y; };
    if (F) for (let i = 0, n = F.count, D = F.order; i < n; i++) { const s = D[i]; add(F.owner[s], F.energy[s], F.maxEnergy[s], F.x[s], F.y[s]); }
    else for (const u of units) if (!u.dead) add(u.owner, u.energy, u.maxEnergy || u.energy, u.x, u.y);
    return by;
}
// Several players on one team, each at a page: a part of the army each, by the units' ids. (One who left: shared anew.)
function _seatShare(t) {
    if (!isMultiplayer || seatTeams.length) return null;
    const by = computeTeamSetupFromLobby().teamByPeer, all = getActiveMatchPeerIds().filter(id => by[id] === t).sort(), i = all.indexOf(String(myPeerId));
    return i >= 0 && all.length > 1 ? { n: all.length, i } : null;
}
const _seatLeads = (S, id) => S === null || (Math.imul(id, 0x9E3779B1) >>> 16) % S.n === S.i;
function _seatOrder(c, now) {
    const F = simClientCurrentUnitVis(), ids = [];
    if (F) for (let i = 0, n = F.count, D = F.order; i < n; i++) { const s = D[i]; if (F.owner[s] === c.t && F.id[s] >= 0 && _seatLeads(c.share, F.id[s])) ids.push(F.id[s]); }
    else for (const u of units) if (!u.dead && u.owner === c.t && _seatLeads(c.share, u.id)) ids.push(u.id);
    c.sent = { x: c.x, y: c.y, at: now, wait: SEAT_ORDER_MS + ids.length / 100 };
    if (ids.length) seatAct(c.t, { action: 'attackMove', unitIds: ids, targetX: c.x, targetY: c.y });
}
// (Once a frame, from the camera's place in it.)
function _seatsFrame() {
    const now = performance.now(), dt = Math.min(0.1, (now - _seats.at) / 1000);
    _seats.at = now;
    if (matchInitializationBlocksInput()) return;
    if (!_seats.cursors.length) {
        const seats = arenaSeats();
        if (!seats.length || gameOver) return;
        const by = _seatsCount();
        if (!seats.some(t => by[t] && by[t].n)) return;
        _seats.cursors = seats.map(t => { const S = by[t], x = S && S.n ? S.x / S.n : WORLD_W / 2, y = S && S.n ? S.y / S.n : WORLD_H / 2; return { t, x, y, held: {}, tap: {}, fast: '', stick: null, point: null, by: null, share: null, sent: { x, y, at: now, wait: 0 } }; });
    }
    if (gameOver) return;
    const B = renderDimensionMode === '3d' && renderer3dInstance && renderer3dInstance.getGroundMovementBasis ? renderer3dInstance.getGroundMovementBasis() : { forwardX: 0, forwardZ: -1, rightX: 1, rightZ: 0 };
    const Q = _seatsRect(), v = Math.max(Q.x1 - Q.x0, Q.y1 - Q.y0) / SEAT_CROSS_SECONDS * dt, edge = TILE / 2, into = (v, a, b) => Math.max(a + edge, Math.min(b - edge, v));
    for (const c of _seats.cursors) {
        if (_seatOut(c.t)) continue;
        let f = (c.held.up ? 1 : 0) - (c.held.down ? 1 : 0), r = (c.held.right ? 1 : 0) - (c.held.left ? 1 : 0);
        if (f || r) {
            const k = v * (c.fast ? 2 : 1) / Math.hypot(f, r);
            c.x += (B.forwardX * f + B.rightX * r) * k; c.y += (B.forwardZ * f + B.rightZ * r) * k;
        }
        else if (c.stick) { c.x += (B.rightX * c.stick.x - B.forwardX * c.stick.y) * v; c.y += (B.rightZ * c.stick.x - B.forwardZ * c.stick.y) * v; }
        else if (c.point) _seatTo(c);
        // (In view always: the closing zone takes a cursor along, and its army.)
        c.x = into(c.x, Q.x0, Q.x1); c.y = into(c.y, Q.y0, Q.y1);
        const s = c.sent;
        if (!s || (now - s.at >= s.wait && Math.hypot(c.x - s.x, c.y - s.y) >= SEAT_ORDER_TILES * TILE)) _seatOrder(c, now);
    }
}
// What the view holds, in the world's pixels: the map, and once the zone is smaller, what is left of it.
function _seatsRect() {
    const Z = modeState && modeState.zone;
    if (!Z || !_modeZoneSeen(modeState)) return { x0: 0, y0: 0, x1: WORLD_W, y1: WORLD_H };
    // (A little beyond its edge, and never closer than some tiles.)
    const r = Math.max(SEAT_ZONE_LEAST, modeZoneRadius(Z, gameTime + tickAlpha) * 1.06), rx = r * mapStretchX(), ry = r * mapStretchY();
    return { x0: Math.max(0, Z.x - rx) * TILE, y0: Math.max(0, Z.y - ry) * TILE, x1: Math.min(GRID_W, Z.x + rx) * TILE, y1: Math.min(GRID_H, Z.y + ry) * TILE };
}
// All of it in view, whatever the view's angle: from where its corners are drawn. (While the zone closes in, a step
// from the last frame's.)
function seatsFitCamera() { _seatsFit(); _seatsFrame(); }
function _seatsFit() {
    if (!(viewW > 0 && viewH > 0)) return;
    const R = renderer3dInstance, three = renderDimensionMode === '3d' && R && R.projectWorldToCanvas && R.buildViewProjection, Q = _seatsRect();
    const view = [viewW, viewH, WORLD_W, WORLD_H, three ? R.orbitYaw + ',' + R.orbitPitch : ''].join('|'), key = view + '|' + [Q.x0, Q.y0, Q.x1, Q.y1].join();
    let F = _seats.fit;
    if (!F || F.key !== key) {
        let cx = (Q.x0 + Q.x1) / 2, cy = (Q.y0 + Q.y1) / 2;
        const put = () => { camera.x = cx - viewW / camera.zoom / 2; camera.y = cy - viewH / camera.zoom / 2; };
        if (!three || !F || F.view !== view) { camera.zoom = Math.min(viewW / (Q.x1 - Q.x0), viewH / (Q.y1 - Q.y0)) * 0.98; put(); }
        else { camera.zoom = F.zoom; camera.x = F.x; camera.y = F.y; cx = F.x + viewW / F.zoom / 2; cy = F.y + viewH / F.zoom / 2; }
        if (three) {
            const pad = getRenderViewPad(), at = (x, y) => R.projectWorldToCanvas(x / TILE, 0.05, y / TILE);
            for (let i = 0; i < 24; i++) {
                R.buildViewProjection(get3DProjectionSnapshot());
                const P = [at(Q.x0, Q.y0), at(Q.x1, Q.y0), at(Q.x1, Q.y1), at(Q.x0, Q.y1)], o = at(cx, cy), a = at(cx + TILE, cy), b = at(cx, cy + TILE);
                if (P.some(p => !p) || !o || !a || !b) { camera.zoom *= 0.7; put(); continue; }
                const X = P.map(p => p.x - pad), Y = P.map(p => p.y - pad), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
                const k = Math.min(viewW * 0.97 / (x1 - x0), viewH * 0.97 / (y1 - y0)), dx = (x0 + x1) / 2 - viewW / 2, dy = (y0 + y1) / 2 - viewH / 2;
                if (Math.abs(k - 1) < 0.0008 && Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4) break;
                // (So many pixels off: in tiles, by what a tile each way moves on the screen here.)
                const ax = a.x - o.x, ay = a.y - o.y, bx = b.x - o.x, by = b.y - o.y, det = ax * by - ay * bx;
                if (Math.abs(det) > 1e-6) { cx += (dx * by - dy * bx) / det * TILE; cy += (ax * dy - ay * dx) / det * TILE; }
                camera.zoom *= Math.max(0.5, Math.min(2, k));
                put();
            }
        }
        F = _seats.fit = { key, view, zoom: camera.zoom, x: camera.x, y: camera.y };
    }
    camera.zoom = F.zoom; camera.x = F.x; camera.y = F.y;
}
// What is drawn over the world, for each player here: the outline of whom the cursor leads, and
// what else the arena's own set of overlays has on (utils_storage.js arenaOverlays; Settings > Rendering).
function seatsOverlays(snapshot) {
    if (!snapshot || !snapshot.overlays) return;
    const O = snapshot.overlays = { worldTileSize: snapshot.overlays.worldTileSize || TILE, flatSiteMarks: snapshot.overlays.flatSiteMarks, lines: [], rangeLines: [], rings: [], rects: [], areaTiles: [], markers: [], bars: [], texts: [], siteMarks: [], rangeVisibility: null, selectionMask: null, selectionMasks: [], rangeAreas: null, siteMarkInst: null };
    snapshot.buildPreview = null; snapshot.lavaLight = 0.45;
    const F = simClientCurrentUnitVis();
    if (!F) return;
    const outlines = showSelectionOutlinesForUnits(), rally = showRallyLinesForUnits(), ranges = renderRangeMode !== RENDER_RANGE_NONE;
    if (ranges) O.rangeAreas = [];
    if (!outlines && !rally && !ranges) return;
    // (Whom each leads, by the frame's slots: again with every frame of the simulation, one pass for all.)
    const old = [];
    for (const c of _seats.cursors) {
        if (_seatOut(c.t) || c.maskOf === F) continue;
        if (!c.mask || c.mask.length < F.cap) c.mask = new Uint8Array(F.cap); else c.mask.fill(0);
        c.maskOf = F; c.maskVersion = ++_seats.masks; c.led = null;
        old[c.t] = { mask: c.mask, c, x: 0, y: 0, n: 0 };
    }
    if (old.length) for (let i = 0, D = F.order; i < F.count; i++) { const s = D[i], o = old[F.owner[s]]; if (o !== undefined && _seatLeads(o.c.share, F.id[s])) { o.mask[s] = 1; o.x += F.x[s]; o.y += F.y[s]; o.n++; } }
    for (const o of old) if (o && o.n) o.c.led = { x: o.x / o.n, y: o.y / o.n };
    for (const c of _seats.cursors) {
        if (_seatOut(c.t)) continue;
        const color = getTeamDisplayColor(c.t);
        if (outlines && c.led) O.selectionMasks.push({ units: F, mask: c.mask, maskVersion: c.maskVersion, buildings: null, buildingCount: 0, alpha: tickAlpha, tile: TILE, color: _seatLight(color) });
        if (rally && c.led) O.lines.push({ x1: c.led.x / TILE, z1: c.led.y / TILE, x2: c.x / TILE, z2: c.y / TILE, color, dashed: rallyLineType === OVERLAY_LINE_DOTTED });
        if (ranges) { const R = rangeAreaOverlayOf(c, c.t, () => units.filter(u => u.owner === c.t && c.mask[u._s] === 1)); if (R) O.rangeAreas.push({ ...R, color }); }
    }
}
// (Lighter than the units it goes around.)
const _seatLight = hex => { const n = parseInt(String(hex).slice(1), 16), up = v => Math.round(v + (255 - v) * 0.55); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => up(v).toString(16).padStart(2, '0')).join(''); };
function seatsCursorsDraw(ctx) {
    if (!renderer3dInstance || !renderer3dInstance.projectWorldToCanvas) return;
    const drawn = [], now = performance.now();
    for (const c of _seats.cursors) {
        // (Knocked out: its cursor bursts.)
        if (_seatOut(c.t)) {
            const k = (now - (c.outAt = c.outAt || now)) / 900, o = k < 1 && renderer3dInstance.projectWorldToCanvas(c.x / TILE, 0.05, c.y / TILE);
            if (o) { ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = getTeamDisplayColor(c.t); for (const [w, r] of [[5, 90], [3, 50]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(o.x, o.y, 11 + r * Math.sqrt(k), 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); }
            continue;
        }
        const p = renderer3dInstance.projectWorldToCanvas(c.x / TILE, 0.05, c.y / TILE);
        if (!p) continue;
        const col = getTeamDisplayColor(c.t), r = 11 + 7 * drawn.filter(o => Math.hypot(o.x - p.x, o.y - p.y) < 14).length; // (At one place: around each other.)
        drawn.push(p);
        ctx.save();
        ctx.translate(p.x, p.y);
        // (Dark under its colour: seen on its own army too.)
        for (const [w, s] of [[6, 'rgba(0,0,0,.75)'], [3, col]]) {
            ctx.lineWidth = w; ctx.strokeStyle = s;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
            for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); }
            ctx.stroke();
        }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }
}
// Under the view, one line: the unit, and of every team its rounds won, how many are left and how well they are; the
// time until the zone closes in.
function _seatsBar(now) {
    const el = document.getElementById('arena-bar');
    if (!el || now < _seats.statAt || matchInitializationBlocksInput()) return;
    _seats.statAt = now + 250 + (F => F ? F.count / 200 : 0)(simClientCurrentUnitVis());
    for (const c of _seats.cursors) c.share = _seatShare(c.t);
    const by = _seatsCount(), W = arenaWins(), Z = modeState && modeState.zone, clock = Z && Z.to < 1e9 && gameTime < Z.to ? Math.ceil((Z.to - gameTime) / TICK_RATE) : 0, name = _escapeHtml(getUnitDisplayName(MODE.unit)), mine = arenaSeats();
    // (A scene saved when armies were bought has no one unit.)
    const html = (MODE.unit ? `<span class="arena-unit" title="${name}, level ${MODE.level}"><img src="${getItemThumbnail(MODE.unit, 24)}" width="24" height="24" alt=""><b>${name}</b></span>` : '')
        + activeTeamIds.map(t => { const S = by[t], k = S.max > 0 ? Math.round(Math.max(0, Math.min(1, S.hp / S.max)) * 100) : 0, who = AI_TEAMS.includes(t) && !seatTeams.includes(t) ? 'AI' : _escapeHtml(watchTeamName(t)); return `<div class="seat${!S.n ? ' is-out' : ''}${mine.length === 1 && t === mine[0] ? ' is-me' : ''}" style="--c:${getTeamDisplayColor(t)}"><div class="seat-top"><b>${who}</b><span class="mode-dots">${arenaDots(W[t] || 0, MODE.need)}</span><span class="seat-n">${S.n.toLocaleString('en-US')}</span></div><i class="seat-hp" title="Health"><i style="width:${k}%"></i></i></div>`; }).join('')
        + (clock ? `<span class="arena-zone" title="The zone closes in">◎ ${_modeClock(clock)}</span>` : '');
    if (_seats.barHtml !== html) { _seats.barHtml = html; el.innerHTML = html; }
    el.hidden = false;
}

// ---- turns ----
// (Alone the world stands still so long between two players here, seconds; Infinity: until pressed.)
let _seatWait = 3;
function localTurnHeld() {
    if (_seats.held && performance.now() >= _seats.heldTo) seatTurnBegin();
    return _seats.held && gameStarted && !gameOver && !isMultiplayer;
}
function seatTurnBegin() { _seats.held = false; }
const _turnMine = () => !localDefeated && turnAllows(ownTeamId(), 'endTurn');
function turnRefused(ms = 350) {
    // (Whose turn it is flashes.)
    const el = document.querySelector('#turn-hud .turn-line');
    if (el && el.animate) el.animate([{ transform: 'scale(1.18)', filter: 'brightness(2)' }, { transform: 'none', filter: 'none' }], ms);
}
// While the world goes on nobody here orders: out to the whole map, for all to watch (their own hand on the view ends it).
const SEAT_GLIDE_MS = 700;
function _seatsWatch() {
    _restoreRenderCameraSnap();
    _seatKeep();
    const a = { x: camera.x, y: camera.y, zoom: camera.zoom };
    _seats.fit = null; _seatsFit(); _seats.fit = null;
    _seats.glide = { at: performance.now(), a, b: { x: camera.x, y: camera.y, zoom: camera.zoom }, last: a };
    camera.x = a.x; camera.y = a.y; camera.zoom = a.zoom;
    _seats.whole = true;
    _seatDrop(); updateInfoPanel();
}
// (main.js updateCamera, once a frame while it lasts.)
function seatsGlide() {
    const { at, a, b, last } = _seats.glide, k = Math.min(1, (performance.now() - at) / SEAT_GLIDE_MS), e = k * k * (3 - 2 * k);
    if (camera.x !== last.x || camera.y !== last.y || camera.zoom !== last.zoom) { _seats.glide = null; return; }
    // (The width in view steadily, and its middle.)
    const w = (1 - e) / a.zoom + e / b.zoom, mid = (p, v) => (p[v[0]] + v[1] / p.zoom / 2), X = ['x', viewW], Y = ['y', viewH];
    camera.zoom = k < 1 ? 1 / w : b.zoom;
    camera.x = mid(a, X) * (1 - e) + mid(b, X) * e - viewW / camera.zoom / 2; camera.y = mid(a, Y) * (1 - e) + mid(b, Y) * e - viewH / camera.zoom / 2;
    if (k < 1) _seats.glide.last = { x: camera.x, y: camera.y, zoom: camera.zoom }; else _seats.glide = null;
}
// (The one's view as they left it; not the whole map's.)
function _seatKeep() { const V = _seats.views, at = (_seats.whole && V[localPlayerId]) || camera; V[localPlayerId] = { x: at.x, y: at.y, zoom: at.zoom, groups: controlGroups, popup: popupControlGroups }; }
// (Nothing in hand: not the last one's plans for all to see either.)
function _seatDrop() { selectedUnits = []; selectedEntities = []; activeSubGroups = {}; selectedBuildItem = null; attackMoveMode = false; }
// The page to another team at this device: its camera and groups, nothing of the last one's.
function _seatShow(t) {
    const V = _seats.views, was = localPlayerId;
    // (Within a frame's drawing: its camera's rounding undone first, or its end put the last one's view back.)
    _restoreRenderCameraSnap();
    if (localPlayerId !== t) {
        _seatKeep();
        localPlayerId = t;
        _seatDrop(); _pendingCommandMarkers.length = 0;
        controlGroups = (V[t] && V[t].groups) || {}; popupControlGroups = (V[t] && V[t].popup) || {};
        if (typeof _hudCache === 'object' && _hudCache) for (const k of Object.keys(_hudCache)) delete _hudCache[k];
        localOrdersReset();
        requestBuildMenuRefresh();
        updateInfoPanel();
        simClientSyncGlobals();
    }
    if ((was !== t || _seats.whole) && V[t]) { camera.zoom = V[t].zoom; camera.x = V[t].x; camera.y = V[t].y; clampCamera(); }
    _seats.whole = false; _seats.glide = null;
}
// (Each one's first view: its own base. main.js startGame.)
function seatViewsPlace(at) { for (const t of seatTeams) if (at[t]) _seats.views[t] = { x: at[t].gx * TILE - viewW / 2 / camera.zoom, y: at[t].gy * TILE - viewH / 2 / camera.zoom, zoom: camera.zoom }; }
// Whose turn, its clock and End Turn: in the top bar. (Touch, full map: that bar is in the menu there, so over the view.)
// Who begins next: over the view.
function _turnEl(id, host, press) {
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement('div');
        el.id = id; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Turns');
        el.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { b.blur(); press(); } });
        for (const type of ['mousedown', 'pointerdown', 'mouseup', 'pointerup', 'dblclick', 'touchstart', 'touchmove', 'touchend', 'touchcancel']) el.addEventListener(type, ev => ev.stopPropagation());
    }
    if (el.parentNode !== host) host.appendChild(el);
    return el;
}
// (hud.js updateHUD; not once in a match without turns or local players.)
function localHud() {
    const now = performance.now();
    if (seatsArena()) _seatsBar(now);
    const S = turnState;
    if (S === null) return;
    const seat = localSeatsOn() && seatTeams.includes(S.t);
    if (_seats.turnN !== S.n && !matchInitializationBlocksInput()) {
        _seats.turnN = S.n;
        if (seat && !localDefeated) {
            _seatShow(S.t);
            _seats.held = !isMultiplayer && !gameOver && localSeatsAlive().length > 1 && _seatWait > 0;
            _seats.heldTo = now + _seatWait * 1000;
        } else if (!S.hold && !_seats.whole && !gameOver && localSeatsOn() && localSeatsAlive().length > 1) _seatsWatch();
    }
    const area = document.getElementById('game-area'), full = document.body.classList.contains('mui-full');
    const el = _turnEl('turn-hud', full ? area : document.querySelector('#hud .hud-center'), () => { if (turnState !== null) queueAction({ action: 'endTurn' }); }), card = _turnEl('turn-card', area, seatTurnBegin);
    document.body.classList.toggle('mode-turns', !gameOver);
    const own = ownTeamId(), mine = _turnMine(), shared = TURNS.seats.includes(own), secs = to => Math.max(0, Math.ceil((to - S.c) / TICK_RATE));
    // (The device's: whose go it is. Elsewhere: the time until the world goes on at the latest.)
    const wait = shared && S.t >= 0 ? secs(S.from) : 0, left = !S.hold ? secs(S.to) : TURNS.len < 1 ? -1 : shared && S.t >= 0 ? Math.min(TURNS.len, secs(S.to)) : Math.max(secs(S.till), S.t < 0 ? 0 : secs(S.to) + S.q.length * (TURNS.gap + TURNS.len));
    const who = !S.hold ? -1 : shared && S.t >= 0 ? S.t : mine ? own : -1, col = who < 0 ? '#dce7f2' : getTeamDisplayColor(who), name = who < 0 ? (S.hold ? '❚❚' : '▶') : _escapeHtml(watchTeamName(who));
    const others = S.hold ? _turnOthers() : [], teams = activeTeamIds.filter(t => !_turnOut(t)).map(t => `<i class="turn-team${!S.hold || t === S.t || others.includes(t) ? ' is-on' : ''}" style="--c:${getTeamDisplayColor(t)}" title="${_escapeHtml(watchTeamName(t))}"></i>`).join('');
    const html = gameOver ? '' : `<div class="turn-line" style="--c:${col}">${teams}<b>${name}</b><span class="turn-clock${mine && left >= 0 && left <= 5 && !wait ? ' is-late' : ''}"></span>${mine && !_seats.held ? '<button type="button" id="btn-turn-end" title="Enter">End Turn</button>' : ''}</div>`;
    const cardHtml = _seats.held && !gameOver ? `<div style="--c:${getTeamDisplayColor(S.t)}"><b>${name}</b><button type="button" id="btn-turn-begin"></button></div>` : '';
    if (_seats.hudHtml !== html) { _seats.hudHtml = html; el.innerHTML = html; }
    if (_seats.cardHtml !== cardHtml) { _seats.cardHtml = cardHtml; card.innerHTML = cardHtml; }
    el.hidden = !html; card.hidden = !cardHtml;
    // (The numbers alone, each second: a button made anew under a press lost it.)
    const put = (sel, v) => { const e = document.querySelector(sel); if (e && e.textContent !== v) e.textContent = v; };
    put('#turn-hud .turn-clock', String(wait > 0 ? wait : left >= 0 ? _modeClock(left) : ''));
    put('#btn-turn-begin', _seatWait < Infinity ? String(Math.max(1, Math.ceil((_seats.heldTo - now) / 1000))) : 'Begin');
    // (One's own turn: the line flashes, for whoever looked elsewhere.)
    if (mine && !gameOver && _seats.mineN !== (shared ? S.n : S.r)) { _seats.mineN = shared ? S.n : S.r; turnRefused(700); }
}
