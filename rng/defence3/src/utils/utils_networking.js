"use strict";

// Per-player startup status map: peerId -> 'preparing'|'loading'|'ready'. Null when no startup in progress.
let _matchStartPlayerStatuses = null;
// Countdown timer for the all-ready launch sequence.
let _matchStartCountdownHandle = null;
let _matchStartCountdownRemaining = 0;

// ============================================================
// MULTIPLAYER (PeerJS)
// ============================================================
function normalizeLobbyColor(color) {
    let c = String(color || '').toLowerCase();
    if (!TEAM_PRESET_COLORS.includes(c)) return TEAM_PRESET_COLORS[0];
    return c;
}

function defaultLobbyName(peerId) {
    let pid = String(peerId || '').trim();
    if (pid && myPeerId && pid === myPeerId && localPreferredName) return localPreferredName;
    if (!peerId) return 'Player';
    return `Player-${String(peerId).slice(0, 4)}`;
}

// A player's profile id is public (every lobby state lists it); a slot of a
// disconnected player was given to anyone joining with it. So the id is made
// from a key only this browser keeps (localStorage), and a join shows the key
// (to the host alone): profileUidFromKey(key) must be the id it claims. Any
// host checks it from the id, a new one after a migration too: no secret
// is stored or passed on.
const LS_PLAYER_KEY_KEY = 'defence3_player_key';
let localProfileKey = '';
function profileUidFromKey(key) { return 'k' + _sha256Hex('defence3-profile:' + String(key || '')).slice(0, 32); }
// A peer joined without a proven profile stands under its connection's id,
// apart from every profile id (a peer id is the joiner's choice, and one
// equal to a profile id passed for that profile).
const TRANSPORT_UID_PREFIX = 'peer:';
function _transportUid(pid) { return pid ? TRANSPORT_UID_PREFIX + pid : ''; }
function _isTransportUid(uid) { return String(uid || '').startsWith(TRANSPORT_UID_PREFIX); }
function loadOrCreateLocalIdentity() {
    let storedId = '';
    let storedName = '';
    let storedKey = '';
    try {
        storedId = String(localStorage.getItem(LS_PLAYER_UID_KEY) || '').trim();
        storedName = String(localStorage.getItem(LS_PLAYER_NAME_KEY) || '').trim();
        storedKey = String(localStorage.getItem(LS_PLAYER_KEY_KEY) || '').trim();
    } catch { }
    // (A profile from before keys: a key and its id now, once.)
    if (!storedKey || storedId !== profileUidFromKey(storedKey)) {
        if (!storedKey) {
            let bytes = new Uint8Array(16);
            try { crypto.getRandomValues(bytes); } catch { for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256); }
            storedKey = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
            try { localStorage.setItem(LS_PLAYER_KEY_KEY, storedKey); } catch { }
        }
        storedId = profileUidFromKey(storedKey);
        try { localStorage.setItem(LS_PLAYER_UID_KEY, storedId); } catch { }
    }
    localProfileKey = storedKey;
    localPersistentPeerId = storedId;
    let fallbackName = defaultLobbyName(storedId);
    localPreferredName = (storedName || fallbackName).slice(0, 24);
    try { localStorage.setItem(LS_PLAYER_NAME_KEY, localPreferredName); } catch { }
}

// SHA-256 of a string's UTF-8 bytes, as hex (synchronous: joins are handled
// as their messages come).
const _SHA256_K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
    0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function _sha256Hex(text) {
    const bytes = new TextEncoder().encode(String(text)), n = bytes.length, blocks = Math.ceil((n + 9) / 64);
    const m = new Uint8Array(blocks * 64);
    m.set(bytes); m[n] = 0x80;
    const bits = n * 8, dv = new DataView(m.buffer);
    dv.setUint32(m.length - 8, Math.floor(bits / 4294967296)); dv.setUint32(m.length - 4, bits >>> 0);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
    const r = (x, k) => (x >>> k) | (x << (32 - k));
    for (let b = 0; b < blocks; b++) {
        for (let i = 0; i < 16; i++) W[i] = dv.getUint32(b * 64 + i * 4);
        for (let i = 16; i < 64; i++) {
            const a = W[i - 15], c = W[i - 2];
            W[i] = (W[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + W[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) >>> 0;
        }
        let [a, bb, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + _SHA256_K[i] + W[i]) >>> 0;
            const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
            h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
        }
        H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    return Array.from(H, v => v.toString(16).padStart(8, '0')).join('');
}

function setLocalPreferredName(name) {
    let n = String(name || '').trim().slice(0, 24);
    if (!n) n = defaultLobbyName(localPersistentPeerId || myPeerId || '');
    localPreferredName = n;
    try { localStorage.setItem(LS_PLAYER_NAME_KEY, n); } catch { }
    return n;
}

function getTeamIdForPeer(peerId) {
    let setup = computeTeamSetupFromLobby();
    let tid = setup.teamByPeer[String(peerId || '')];
    return Number.isFinite(tid) ? tid : -1;
}

function setMatchRoleForTeam(teamId, role, options = {}) {
    let normalizedRole = normalizeMatchRole(role, '');
    let tid = Number.isFinite(teamId) ? Math.floor(teamId) : Math.floor(Number(teamId));
    if (!normalizedRole || !Number.isFinite(tid) || tid < 0) return false;

    let setup = computeTeamSetupFromLobby();
    let touched = false;
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId) continue;
        if (setup.teamByPeer[lp.peerId] !== tid) continue;
        matchRoleByPeerId[lp.peerId] = normalizedRole;
        let uid = getPeerProfileUid(lp.peerId) || String(lp.uid || '').trim();
        if (uid) matchRoleByUid[uid] = normalizedRole;
        touched = true;
    }

    if (myPeerId && setup.teamByPeer[myPeerId] === tid) {
        matchRoleByPeerId[myPeerId] = normalizedRole;
        let myUid = getPeerProfileUid(myPeerId) || String(localPersistentPeerId || '').trim();
        if (myUid) matchRoleByUid[myUid] = normalizedRole;
        touched = true;
    }

    if (isHost && touched && options.broadcast !== false) {
        broadcastLobbyState();
        renderOnlineLobby();
    }
    return touched;
}

function ensureMatchLoadOverlayElement() {
    let el = document.getElementById('match-load-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'match-load-overlay';
    el.style.position = 'fixed';
    el.style.left = '0';
    el.style.top = '0';
    el.style.width = '100vw';
    el.style.height = '100vh';
    el.style.display = 'none';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.background = 'rgba(8, 12, 18, 0.86)';
    el.style.zIndex = '14000';
    el.innerHTML = '<div style="min-width:280px;max-width:480px;padding:20px 24px;border-radius:14px;background:linear-gradient(145deg,#1d2633,#141b25);border:1px solid rgba(255,255,255,0.12);box-shadow:0 10px 36px rgba(0,0,0,0.45);color:#eaf2ff;font-family:\'Segoe UI\',\'Trebuchet MS\',sans-serif;text-align:center;">'
        + '<div id="match-load-overlay-title" style="font-size:22px;font-weight:700;letter-spacing:0.2px;margin-bottom:8px;">Loading Match</div>'
        + '<div id="match-load-overlay-detail" style="font-size:14px;line-height:1.45;opacity:0.92;">Preparing game state...</div>'
        + '<div id="match-load-overlay-players" style="display:none;margin-top:14px;text-align:left;border-top:1px solid rgba(255,255,255,0.1);padding-top:12px;"></div>'
        + '</div>';
    document.body.appendChild(el);
    return el;
}

function _startMatchCountdown(totalSeconds) {
    _stopMatchCountdown();
    // Keep strict lockstep paused for host and guests until START_GAME_ALL_READY.
    matchStartWaitingForReady = true;
    _matchStartCountdownRemaining = Math.max(1, Math.floor(totalSeconds));
    _tickMatchCountdown();
    _matchStartCountdownHandle = setInterval(() => {
        _matchStartCountdownRemaining--;
        if (_matchStartCountdownRemaining <= 0) {
            _stopMatchCountdown();
            if (isHost) {
                matchStartWaitingForReady = false;
                _hostStartSent = null;
                _matchStartPlayerStatuses = null;
                setMatchLoadOverlay(false);
                broadcastStartGameAllReady();
            }
            // Clients close their overlay when START_GAME_ALL_READY arrives.
        } else {
            _tickMatchCountdown();
        }
    }, 1000);
}

// Guest: the match its start was released for (ALL_READY, or the host's first ticks): a countdown of it that comes
// later is late (audit row 102).
let _guestStartReleased = '';
function guestReleaseMatchStart() {
    if (isHost) return;
    _guestStartReleased = String(matchStartSessionId || '');
    _stopMatchCountdown();
    matchStartWaitingForReady = false;
    _matchStartPlayerStatuses = null;
    setMatchLoadOverlay(false);
}
function _stopMatchCountdown() {
    if (_matchStartCountdownHandle) { clearInterval(_matchStartCountdownHandle); _matchStartCountdownHandle = null; }
    _matchStartCountdownRemaining = 0;
}

function _tickMatchCountdown() {
    setMatchLoadOverlay(true, 'All Players Ready!', 'Starting in\u00a0' + _matchStartCountdownRemaining + '\u2026');
}

function _updateMatchLoadOverlayPlayers() {
    ensureMatchLoadOverlayElement();
    let btnEl = document.getElementById('btn-start-online');
    let listEl = document.getElementById('match-load-overlay-players');
    if (!listEl) return;
    let statuses = _matchStartPlayerStatuses;
    if (!statuses || Object.keys(statuses).length === 0) {
        listEl.style.display = 'none';
        return;
    }
    listEl.style.display = 'block';
    let allPlayers = (lobbyPlayers && lobbyPlayers.length > 0) ? lobbyPlayers : [];
    let pids = Object.keys(statuses);
    let html = '';
    for (let pid of pids) {
        let status = statuses[pid];
        let lp = allPlayers.find(p => p && p.peerId === pid);
        let name = lp ? (lp.name || defaultLobbyName(pid)).slice(0, 28) : defaultLobbyName(pid).slice(0, 28);
        let isMe = pid === myPeerId;
        let icon, color, label;
        if (status === 'ready') { icon = '&#10003;'; color = '#6fcf6f'; label = 'Ready'; }
        else if (status === 'loading') { icon = '&#8943;'; color = '#faa43a'; label = 'Loading…'; }
        else { icon = '&#8943;'; color = '#8ab4d0'; label = 'Preparing…'; }
        html += `<div style="display:flex;align-items:center;gap:8px;padding:4px 2px;font-size:13px;">`
            + `<span style="width:18px;text-align:center;font-size:15px;color:${color};font-weight:700;">${icon}</span>`
            + `<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${_escapeHtml(name)}${isMe ? ' <span style="opacity:0.55;font-size:11px;">(you)</span>' : ''}</span>`
            + `<span style="font-size:12px;color:${color};white-space:nowrap;">${label}</span>`
            + `</div>`;
    }
    listEl.innerHTML = html;
    if (btnEl) {
        if (isHost && _matchStartPlayerStatuses) {
            let allReady = Object.values(statuses).every(s => s === 'ready');
            btnEl.style.display = 'block';
            btnEl.disabled = !allReady;
            btnEl.style.opacity = allReady ? '1' : '0.45';
            btnEl.style.cursor = allReady ? 'pointer' : 'not-allowed';
            btnEl.textContent = allReady ? '\u25BA Start Game' : 'Waiting for players…';
        } else {
            btnEl.style.display = 'none';
        }
    }
}

// Run real initialization ticks, one at a time across all peers. Readiness
// compares work with work, never with network waits or a target TPS.
const MATCH_INIT_WORK_SAMPLES = 8;
// (At most this many initialization ticks: a world whose tick cost repeats a spike (a lane committing every 8th
// tick) never met the settled test, and every peer stayed on "Initializing simulation" with its ticks running.)
const MATCH_INIT_MAX_TICKS = 64;
let _matchLoadInputBlocked = false;
let _matchInit = null;
function matchInitializationReset() {
    _matchInit = { released: false, started: false, tick: -1, allowed: 0,
        samples: [], ready: false, count: 0, peers: {}, exempt: {}, sentAt: -Infinity, releaseTick: -1, held: [] };
}
// A command given while the start's initialization blocks input (a hotkey
// under the loading overlay): kept and queued at the release, not dropped
// (audit row 120: an order the first second of a match was lost).
function matchInitializationHoldAction(action) {
    if (!_matchInit || !action) return;
    if (_matchInit.held.length < 4096) _matchInit.held.push(action);
}
matchInitializationReset();
// (Active only once a new match's start began it: a path that never runs the
// barrier (a restored scene, a resumed match) must not keep gameplay at dk=1
// with the adaptive pace off; it did for restored scenes, 2026-11-10.)
function matchInitializationActive() { return !!_matchInit && _matchInit.started && !_matchInit.released; }
// Two adjacent windows must have comparable mean cost, with no remaining
// outlier in the most recent window. A slow but settled world can start.
function matchInitializationWorkSettled(samples) {
    if (samples.length < MATCH_INIT_WORK_SAMPLES) return false;
    const n = samples.length, half = MATCH_INIT_WORK_SAMPLES / 2;
    let previous = 0, recent = 0, peak = 0;
    for (let i = n - half * 2; i < n - half; i++) previous += samples[i];
    for (let i = n - half; i < n; i++) { recent += samples[i]; peak = Math.max(peak, samples[i]); }
    previous = Math.max(1, previous / half); recent = Math.max(1, recent / half);
    return recent >= previous * 0.8 && recent <= previous * 1.25 && peak <= recent * 1.5;
}
function matchInitializationNoteTick(now, workMs) {
    const s = _matchInit;
    if (!s || s.released || !gameStarted || gameOver) return;
    const c = typeof _simClient !== 'undefined' && _simClient && _simClient.active ? _simClient : null;
    const tick = c ? c.appliedTick : currentTick;
    // A committed bundle can reach a guest before ALL_READY on an unordered
    // link. Record that first completion even before its overlay poll starts.
    // (Guests only: elsewhere the barrier is started by the match start.)
    if (!s.started) { if (!isMultiplayer || isHost) return; s.started = true; s.allowed = tick; s.tick = tick - 1; }
    if (tick <= s.tick) return;
    s.tick = tick;
    s.samples.push(Math.max(0, Number(workMs) || 0));
    if (s.samples.length > MATCH_INIT_WORK_SAMPLES) s.samples.shift();
    s.count++;
    s.ready = s.count >= MATCH_INIT_MAX_TICKS || matchInitializationWorkSettled(s.samples);
    s.sentAt = -Infinity;
}
function matchInitializationCanRunTick(tick) {
    const s = _matchInit;
    if (!s || !s.started || s.released) return true;
    // A guest can only run the host's sealed bundle, and cannot queue ahead
    // of its own completed tick. Hosts seal only the globally granted tick.
    return tick <= (isMultiplayer && !isHost ? s.tick + 1 : s.allowed);
}
function _matchInitializationRelease(tick) {
    _matchInit.released = true;
    _matchInit.releaseTick = tick;
    // Initialization's barrier/network waits are not gameplay capacity.
    // Start gameplay at dk=1; the ordinary adaptive controller takes over.
    netResetSimulationPace();
    // (Nor are its round trips and stalls the link's: the input delay starts from the link, utils_net_quality.js.)
    if (typeof netMatchInitReleased === 'function') netMatchInitReleased();
    // (The commands held meanwhile, in their order.)
    const held = _matchInit.held.splice(0);
    for (const a of held) { try { queueAction(a); } catch (e) { console.warn('held start command:', e); } }
}
// What this page still draws under the loading overlay (renderer.js: the first selection, the view sweep's screens). The
// barrier waits for every player's: released before, the match ran behind a player's overlay, its first seconds' input
// on the overlay (browser-mp-actions, 2026-12-18). No tick is granted meanwhile once the work has settled.
function _matchInitializationDrawing() {
    return (typeof selectionPrewarmBusy === 'function' && selectionPrewarmBusy()) || (typeof viewSweepBusy === 'function' && viewSweepBusy())
        || (typeof simRehearsalBusy === 'function' && simRehearsalBusy());
}
function _matchInitializationPoll(now) {
    const s = _matchInit;
    if (s.released || !s.started) return;
    if (isMultiplayer && !isHost) {
        if (now - s.sentAt >= 250) {
            s.sentAt = now;
            const c = netGetHostConnection();
            if (c) try { c.send({ type: 'START_SIM_STATUS', startSessionId: matchStartSessionId,
                tick: s.tick, ready: s.ready, drawing: _matchInitializationDrawing() }); } catch { }
        }
        return;
    }
    if (s.tick < s.allowed) return;
    let ready = s.ready, drawing = _matchInitializationDrawing();
    for (const pid of isMultiplayer ? getActiveMatchPeerIds() : []) {
        // (A player who joined the running match meanwhile (a reload, a full sync) reports nothing: its join
        // marked its barrier done. Waited for, it froze every peer's start: resyncHostScheduleJoin.)
        if (pid === myPeerId || s.exempt[pid]) continue;
        // (Nor one with no link: a lost host after a migration, a player gone while it loads. It never reports;
        // waited for, the start stood for good. Back, it joins the running match: exempt above.)
        if (!connections.some(c => c && c.peer === pid && c.open !== false)) continue;
        // (Past this tick counts as this tick completed: a peer ahead of the barrier (one begun late, a promotion)
        // never reports this tick, and waited for exactly, the start stood for good.)
        const r = s.peers[pid];
        if (!r || r.tick < s.tick) return;
        ready = ready && r.ready;
        drawing = drawing || r.drawing;
    }
    if (!ready) { s.allowed = s.tick + 1; return; }
    if (drawing) return;
    _matchInitializationRelease(s.tick + 1);
    if (isMultiplayer) for (const c of connections) if (c) try {
        c.send({ type: 'START_SIM_RELEASE', startSessionId: matchStartSessionId, tick: s.releaseTick });
    } catch { }
}
// A guest that became the host (a migration) during the initialization: the barrier is its own now, granted from
// the tick it completed. (Its `allowed` was a guest's (the start tick): every player's status, for a later tick,
// was dropped as ahead of it; only the migration's resync, while it lasted, let the barrier past them.)
function matchInitializationOnPromotion() {
    const s = _matchInit;
    if (!s || !s.started || s.released) return;
    s.allowed = Math.max(s.allowed, s.tick);
    s.peers = {};
}
function _matchInitializationMessage(conn, data) {
    if (!gameStarted || !matchStartSessionId || data.startSessionId !== matchStartSessionId) return;
    if (!Number.isSafeInteger(data.tick) || data.tick < -1) return;
    if (data.type === 'START_SIM_RELEASE') {
        if (!_matchInit.released) _matchInitializationRelease(data.tick);
        return;
    }
    if (!isHost || !conn || !getActiveMatchPeerIds().includes(conn.peer)) return;
    if (_matchInit.released) {
        try { conn.send({ type: 'START_SIM_RELEASE', startSessionId: matchStartSessionId, tick: _matchInit.releaseTick }); } catch { }
        return;
    }
    // (A status for a tick past the barrier's grant is kept too: that peer completed the granted tick.)
    const old = _matchInit.peers[conn.peer];
    // (One for the same tick: its drawing done meanwhile.)
    if (old && data.tick < old.tick) return;
    _matchInit.peers[conn.peer] = { tick: data.tick, ready: data.ready === true, drawing: data.drawing === true };
}
// Only during a new match's initialization (its barrier begun, not released):
// a reload, resync or recovery mid-match also shows the overlay, and a
// command given meanwhile is queued for a later tick, not dropped.
function matchInitializationBlocksInput() {
    return gameStarted && !gameOver && _matchLoadInputBlocked && !!_matchInit && _matchInit.started && !_matchInit.released;
}
function _matchInitializationProgress() {
    const c = typeof _simClient !== 'undefined' && _simClient && _simClient.active ? _simClient : null;
    const ready = !c || simClientWorldReady();
    return { ready, pending: !ready || !_matchInit.released, drawing: ready && _matchInit.ready };
}
let _matchLoadOverlaySeq = 0;
function setMatchLoadOverlay(visible, title = 'Loading Match', detail = 'Preparing game state...') {
    const seq = ++_matchLoadOverlaySeq;
    // Ready/countdown only releases lockstep. Keep the world covered while
    // its startup ticks build lazy simulation state, on every peer.
    // (Before the prewarms' wait below: the initialization's barrier begins at the start's tick. Begun after the
    // view sweep (seconds), the host ran ~150 ticks unbarriered, then granted from the start's tick: every guest's
    // status was for a later tick, dropped, and the start never released, 2026-12-13.)
    if (!visible && gameStarted && !gameOver && _matchInitializationProgress().pending) {
        _matchLoadOverlayUntilRunning();
        return;
    }
    // (Its hide waits for the first selection's prewarm, a few frames under it (renderer.js _maybePrewarmSelection);
    // dropped if the overlay was set again meanwhile.)
    if (!visible && _matchInitializationDrawing()) {
        setTimeout(() => { if (seq === _matchLoadOverlaySeq) setMatchLoadOverlay(false, title, detail); }, 30);
        return;
    }
    _matchLoadInputBlocked = !!visible;
    let el = ensureMatchLoadOverlayElement();
    let t = document.getElementById('match-load-overlay-title');
    let d = document.getElementById('match-load-overlay-detail');
    if (t) t.textContent = String(title || 'Loading Match');
    if (d) d.textContent = String(detail || 'Preparing game state...');
    el.style.display = visible ? 'flex' : 'none';
    if (visible) _updateMatchLoadOverlayPlayers();
}

// Host: its own row in the start popup says 'loading' until its simulation
// worker has the world, then 'ready'.
function _hostShowOwnLoadStatus(sessionId) {
    if (!isHost || matchStartSessionId !== sessionId || !_matchStartPlayerStatuses || !myPeerId) return;
    if (_matchStartPlayerStatuses[myPeerId] === 'ready') return;
    if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) { setTimeout(() => _hostShowOwnLoadStatus(sessionId), 100); return; }
    _matchStartPlayerStatuses[myPeerId] = 'ready';
    _updateMatchLoadOverlayPlayers();
}

// Host: the countdown once every peer said ready and this host's own
// simulation has the world (checked again until it has).
function _hostMaybeStartCountdown() {
    if (!isHost || !matchStartWaitingForReady || _matchStartCountdownHandle || !areAllMatchStartPeersReady()) return;
    if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) {
        if (_matchStartPlayerStatuses && myPeerId) { _matchStartPlayerStatuses[myPeerId] = 'loading'; _updateMatchLoadOverlayPlayers(); }
        setTimeout(_hostMaybeStartCountdown, 100);
        return;
    }
    let allStatuses = {};
    for (let p of (matchStartLobbyPlayers || [])) if (p && p.peerId) allStatuses[p.peerId] = 'ready';
    if (myPeerId) allStatuses[myPeerId] = 'ready';
    if (_matchStartPlayerStatuses) Object.assign(_matchStartPlayerStatuses, allStatuses);
    let cdPayload = { type: 'START_GAME_COUNTDOWN', seconds: 3, statuses: allStatuses, startSessionId: matchStartSessionId };
    connections.forEach(c => { if (c && c.peer) try { c.send(cdPayload); } catch { } });
    _startMatchCountdown(3);
}
// Host: the start goes on once every player still expected is ready: after
// one is ready, or one left or was dropped. (A player disconnecting while
// loading, the others ready, left the match at tick 0 for good: only a
// start with nobody left expected went on, and the start timeout found
// nobody unready to drop: audit 2026-10-17, 47.)
function _hostStartWaitReevaluate() {
    if (!isHost || !gameStarted || !matchStartWaitingForReady || _matchStartCountdownHandle || !areAllMatchStartPeersReady()) return;
    if ((matchStartExpectedReadyPeerIds || []).length > 0) { _hostMaybeStartCountdown(); return; }
    matchStartWaitingForReady = false;
    _hostStartSent = null;
    _matchStartPlayerStatuses = null;
    setMatchLoadOverlay(false);
    broadcastStartGameAllReady();
}
// A guest promoted to host while the start still waited for players to load (the old host lost after the worlds
// came, before the countdown ended): the wait is its own now. A guest kept no list of whom to wait for (the old
// host's), and nothing asked the start to go on: every page stood at tick 0 for good (audit row 86). Every other
// player of the match is expected again; the loaded ones say so within a beat (their start beat repeats
// START_GAME_READY to whoever hosts), the others are dropped at the start's deadlines as ever.
function hostTakeOverStartWait() {
    if (!isHost || !gameStarted || !matchStartWaitingForReady) return;
    _stopMatchCountdown();
    const sid = String(matchStartSessionId || '');
    matchStartExpectedReadyPeerIds = getActiveMatchPeerIds().filter(pid => pid && pid !== myPeerId && !isPeerExplicitlyRemoved(pid)
        && normalizeMatchRole(matchRoleByPeerId[pid], 'playing') === 'playing'
        // (One with no link (the old host, until back or dropped) is not waited for: it comes back by a join.)
        && connections.some(c => c && c.peer === pid && c.open !== false));
    matchStartReadyByPeerId = {};
    if (!_matchStartPlayerStatuses) _matchStartPlayerStatuses = {};
    for (const pid of matchStartExpectedReadyPeerIds) { if (_matchStartPlayerStatuses[pid] !== 'ready') _matchStartPlayerStatuses[pid] = 'loading'; _matchStartHeardAt[pid] = performance.now(); }
    _guestStartLoadingBeat(null, false);
    _armMatchStartReadyTimeout(sid);
    updateHostMatchStartReadyUi();
    _hostStartWaitReevaluate();
}
function areAllMatchStartPeersReady() {
    if (!Array.isArray(matchStartExpectedReadyPeerIds) || matchStartExpectedReadyPeerIds.length <= 0) return true;
    for (let pid of matchStartExpectedReadyPeerIds) {
        if (!matchStartReadyByPeerId[pid]) return false;
    }
    return true;
}

function updateHostMatchStartReadyUi() {
    _updateMatchLoadOverlayPlayers();
}

function broadcastStartGameAllReady() {
    let payload = { type: 'START_GAME_ALL_READY', startSessionId: matchStartSessionId };
    for (let c of connections) {
        if (!c) continue;
        try { c.send(payload); } catch { }
    }
    // Retry a few times in case one packet drops during heavy startup.
    setTimeout(() => {
        for (let c of connections) {
            if (!c) continue;
            try { c.send(payload); } catch { }
        }
    }, 200);
    setTimeout(() => {
        for (let c of connections) {
            if (!c) continue;
            try { c.send(payload); } catch { }
        }
    }, 700);
}

function canonicalPeerId(peerId) {
    let pid = String(peerId || '').trim();
    if (!pid) return '';
    if (myPeerId) {
        if (pid === myPeerId) return myPeerId;
        if (isHost && wsHostId && pid === wsHostId) return myPeerId;
    }
    return pid;
}

function isLocalPeerAlias(peerId) {
    let pid = String(peerId || '').trim();
    if (!pid) return false;
    if (myPeerId && pid === myPeerId) return true;
    if (isHost && wsHostId && pid === wsHostId) return true;
    return false;
}

function getPeerProfileUid(peerId) {
    let pid = canonicalPeerId(peerId);
    if (!pid) return '';
    if (pid === myPeerId) return localPersistentPeerId || pid;
    return String(peerUidByPeerId[pid] || _transportUid(pid));
}

function migratePeerIdByUid(uid, newPeerId) {
    let profileUid = String(uid || '').trim();
    let targetPeerId = canonicalPeerId(newPeerId);
    if (!profileUid || !targetPeerId) return { hasActiveDuplicate: false, migrated: false };

    let matchingSet = new Set();
    for (let pid of Object.keys(peerUidByPeerId)) {
        if (pid !== targetPeerId && peerUidByPeerId[pid] === profileUid) matchingSet.add(pid);
    }
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId) continue;
        if (lp.peerId !== targetPeerId && String(lp.uid || '') === profileUid) matchingSet.add(lp.peerId);
    }
    for (let mp of (matchStartLobbyPlayers || [])) {
        if (!mp || !mp.peerId) continue;
        if (mp.peerId !== targetPeerId && String(mp.uid || '') === profileUid) matchingSet.add(mp.peerId);
    }

    let matchingPeerIds = Array.from(matchingSet);
    let activePeerIds = matchingPeerIds.filter(pid => peerPresenceById[pid] !== false);
    if (activePeerIds.length > 0) return { hasActiveDuplicate: true, activePeerIds, migrated: false };

    let migrated = false;
    let fallbackName = '';
    let fallbackColor = '';
    for (let oldPeerId of matchingPeerIds) {
        peerPresenceById[oldPeerId] = false;
        // (A player of the match's start, back under another peer id.)
        if (_matchStartPlayerIds.has(oldPeerId)) { _matchStartPlayerIds.delete(oldPeerId); _matchStartPlayerIds.add(targetPeerId); }
        clearPeerRemovedFromMatch(oldPeerId);
        if (matchRoleByPeerId[oldPeerId] && !matchRoleByPeerId[targetPeerId]) {
            matchRoleByPeerId[targetPeerId] = matchRoleByPeerId[oldPeerId];
        }
        delete matchRoleByPeerId[oldPeerId];
        delete peerUidByPeerId[oldPeerId];
        // (Its commands the host took late and carries into its next packets: they go with it. Left under the old
        // id, which sends no packets any more, they never ran: main.js _hostWithCarriedCommands.)
        if (typeof lockstepHostCarryByPeer !== 'undefined' && lockstepHostCarryByPeer && Array.isArray(lockstepHostCarryByPeer[oldPeerId])) {
            let from = lockstepHostCarryByPeer[oldPeerId], to = lockstepHostCarryByPeer[targetPeerId] || (lockstepHostCarryByPeer[targetPeerId] = []);
            let seen = to._ids || (to._ids = new Set());
            if (from._ids) for (let id of from._ids) seen.add(id);
            // (The old id's first: they were taken earlier.)
            let mine = to.splice(0);
            for (let a of from) to.push(a);
            for (let a of mine) to.push(a);
            delete lockstepHostCarryByPeer[oldPeerId];
        }

        for (let lp of (lobbyPlayers || [])) {
            if (lp && lp.peerId === oldPeerId) {
                fallbackName = fallbackName || String(lp.name || '');
                fallbackColor = fallbackColor || normalizeLobbyColor(lp.color);
                lp.peerId = targetPeerId;
                lp.uid = profileUid;
                migrated = true;
            }
        }
        for (let mp of (matchStartLobbyPlayers || [])) {
            if (mp && mp.peerId === oldPeerId) {
                fallbackName = fallbackName || String(mp.name || '');
                fallbackColor = fallbackColor || normalizeLobbyColor(mp.color);
                mp.peerId = targetPeerId;
                mp.uid = profileUid;
                migrated = true;
            }
        }
    }

    if (!lobbyPlayers.some(lp => lp && lp.peerId === targetPeerId)) {
        lobbyPlayers.push({
            peerId: targetPeerId,
            name: (fallbackName || defaultLobbyName(targetPeerId)).slice(0, 24),
            color: normalizeLobbyColor(fallbackColor || TEAM_PRESET_COLORS[(lobbyPlayers.length) % TEAM_PRESET_COLORS.length]),
            uid: profileUid
        });
        migrated = true;
    }
    if (!matchStartLobbyPlayers.some(lp => lp && lp.peerId === targetPeerId)) {
        matchStartLobbyPlayers.push({
            peerId: targetPeerId,
            name: (fallbackName || defaultLobbyName(targetPeerId)).slice(0, 24),
            color: normalizeLobbyColor(fallbackColor || TEAM_PRESET_COLORS[(matchStartLobbyPlayers.length) % TEAM_PRESET_COLORS.length]),
            uid: profileUid
        });
    }
    clearPeerRemovedFromMatch(targetPeerId);
    peerUidByPeerId[targetPeerId] = profileUid;

    return { hasActiveDuplicate: false, migrated };
}

function generateGameSessionId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }
    return `${generateSocketId()}-${generateSocketId()}`;
}

// Host: its recoveries are numbered in order (g), so a guest tells an old
// one's messages (late, resent) from the current one's: a replayed old
// snapshot rolled a guest back (tick 425 to 386) and paused it, an old
// resume ended a newer recovery's pause (audit 2026-10-16, 22). From the
// clock: a host page reloaded under the same id goes on above its old
// numbers. Every message of a recovery carries its number and its match.
let _hostResyncGen = 0, _hostResyncCurrentGen = 0;
function _hostNextResyncGen() { _hostResyncGen = Math.max(_hostResyncGen + 1, Date.now()); return _hostResyncGen; }
function _resyncPauseMsg(active, sessionId, reason = '', gen = _hostResyncCurrentGen) {
    return {
        type: 'LOCKSTEP_RESYNC_PAUSE',
        active: !!active,
        sessionId: String(sessionId || ''),
        reason: String(reason || ''),
        g: gen,
        m: matchStartSessionId || undefined
    };
}

function _broadcastResyncPauseState(active, sessionId, reason = '', gen = _hostResyncCurrentGen) {
    let payload = _resyncPauseMsg(active, sessionId, reason, gen);
    for (let c of connections) {
        if (!c || !c.peer) continue;
        try { c.send(payload); } catch { }
    }
}

// Host: whether a resync waits for a peer's acknowledgement. Not for one
// without the match (in the lobby only: a visitor; one that left it): it
// ignores the snapshot, and waiting for it froze a migration's recovery for
// its 20 s timeout (audit 2026-10-15, 21). Such a peer says so when the
// pause reaches it (RESYNC_NO_MATCH), and is passed over until it is sent the
// match (resyncHostScheduleJoin, a resync's full sync for it).
const _hostPeersWithoutMatch = new Set();
function _resyncPeerTakesPart(pid, fullSyncByPeer = null) {
    if (fullSyncByPeer && fullSyncByPeer[pid]) return true;
    return !_hostPeersWithoutMatch.has(pid);
}
// (The recovery count when each peer was last sent the match: a no-match reply to a pause from before that is late.)
const _hostPeerGotMatchGen = new Map();
function hostNotePeerHasMatch(pid) { pid = String(pid || ''); _hostPeersWithoutMatch.delete(pid); _hostPeerGotMatchGen.set(pid, _hostResyncGen); }
function _hostNoteResyncNoMatch(conn, data) {
    let pid = String((conn && conn.peer) || '');
    if (!pid || !gameStarted) return;
    let cache = lockstepResyncSnapshotCache;
    // (One being sent the match with this resync has none yet.)
    if (cache && cache.fullSyncByPeer && cache.fullSyncByPeer[pid]) return;
    // (Only a reply to the pause running now, from a peer not sent the match since it began: a late one (the visitor
    // had joined as a spectator meanwhile) marked it as in the lobby, and the next pause passed it over: it stood
    // while the players ran on, audit row 111.)
    let sid = String((data && data.sessionId) || '');
    if (!lockstepResyncPauseActive || (sid && lockstepResyncSessionId && sid !== lockstepResyncSessionId)) return;
    if ((_hostPeerGotMatchGen.get(pid) ?? -1) >= _hostResyncCurrentGen) return;
    _hostPeersWithoutMatch.add(pid);
    if (!lockstepResyncPendingAckByPeer || !Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, pid)) return;
    delete lockstepResyncPendingAckByPeer[pid];
    netCounters.resyncNoMatchPeers = (netCounters.resyncNoMatchPeers | 0) + 1;
    if (_isHostResyncPauseComplete()) _finishHostResyncPause('peers without the match');
}

function _isHostResyncPauseComplete() {
    if (!lockstepResyncPauseActive) return true;
    let map = (lockstepResyncPendingAckByPeer && typeof lockstepResyncPendingAckByPeer === 'object')
        ? lockstepResyncPendingAckByPeer
        : {};
    let keys = Object.keys(map);
    if (keys.length <= 0) return true;
    for (let pid of keys) if (!map[pid]) return false;
    return true;
}

function _finishHostResyncPause(reason = '') {
    if (!lockstepResyncPauseActive) return;
    lockstepResyncPauseActive = false;
    lockstepResyncPendingAckByPeer = {};
    lockstepResyncSnapshotCache = null;
    lockstepResyncDeadlineAt = 0;
    lockstepResyncRequestedAt = 0;
    let sessionId = String(lockstepResyncSessionId || '');
    lockstepResyncSessionId = '';
    waitingForRemoteSince = 0;
    _broadcastResyncPauseState(false, sessionId, reason, _hostResyncCurrentGen);
    // Everyone restarts from the snapshot tick; seal it right away.
    _hostAdvanceBundles(performance.now());
}

function _sendResyncSnapshotTo(conn) {
    let cache = lockstepResyncSnapshotCache;
    if (!conn || !cache || !cache.payload) return false;
    let pid = String(conn.peer || '');
    // Tracked per connection: a peer that reconnected needs it again. A link
    // still opening would drop it; it is sent when the link opens.
    if (cache.sentTo.has(conn)) return true;
    if (conn.open === false) return false;
    cache.sentTo.add(conn);
    let fullSync = cache.fullSyncByPeer[pid];
    let payload = netSnapshotPayloadForPeer(pid, cache.payload, cache.text);
    try {
        if (fullSync) {
            // A client without a running match gets the settings and world
            // together with the snapshot, in one message.
            conn.send({ ...fullSync, snapshotPayload: payload, resyncSessionId: cache.sessionId, resyncGen: cache.gen });
        } else {
            conn.send({ type: 'MATCH_STATE_SNAPSHOT', payload, sessionId: cache.sessionId, tick: cache.tick, g: cache.gen, m: matchStartSessionId || undefined });
        }
    } catch { }
    return true;
}

// Pause the match, restore the host from the snapshot text it sends, and wait
// until every connected peer applied the same text. `fullSync` maps a peer id
// to a START_GAME/START_SPECTATE message for peers joining mid-match.
function _startHostResyncPause(reason = '', includeConfig = false, options = {}) {
    if (!isHost || !gameStarted) return;
    if (lockstepStrictDebugMode) {
        stopLockstepDebugMatch('resync requested in exact lockstep mode', { tick: currentTick, reason: String(reason || '') });
        return;
    }
    let fullSyncByPeer = (options && options.fullSync) || {};
    if (lockstepResyncPauseActive && lockstepResyncSnapshotCache) {
        // A resync is running: late requesters just get the same snapshot.
        // A peer asking again lost it (or the pause notice), so it gets both
        // again rather than being ignored until the resync times out.
        let cache = lockstepResyncSnapshotCache;
        let requester = String((options && options.requester) || '');
        for (let pid of Object.keys(fullSyncByPeer)) cache.fullSyncByPeer[pid] = fullSyncByPeer[pid];
        let pauseMsg = _resyncPauseMsg(true, cache.sessionId, reason, cache.gen);
        for (let c of connections) {
            if (!c || !c.peer || isPeerExplicitlyRemoved(c.peer)) continue;
            let pid = String(c.peer);
            let isNew = !Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, pid);
            if (isNew && pid !== requester && !_resyncPeerTakesPart(pid, cache.fullSyncByPeer)) continue;
            if (pid === requester) {
                cache.sentTo.delete(c);
                lockstepResyncPendingAckByPeer[pid] = false;
            } else if (isNew) {
                lockstepResyncPendingAckByPeer[pid] = false;
            }
            if ((pid === requester || isNew) && !cache.sentTo.has(c)) { try { c.send(pauseMsg); } catch { } }
            _sendResyncSnapshotTo(c);
        }
        lockstepResyncDeadlineAt = performance.now() + 20000;
        return;
    }

    let now = performance.now();
    let sessionId = generateGameSessionId();
    let gen = _hostNextResyncGen();
    let t0 = performance.now();
    // Peers joining from scratch generated their own map; send the host's.
    // (With the simulation worker the state is the worker's, as text from
    // there: simClientSnapshotText.)
    let inWorker = typeof simClientActive === 'function' && simClientActive();
    let snapshot = buildHostAuthoritativeStateSnapshot({
        includeConfig,
        includeStaticMapState: Object.keys(fullSyncByPeer).length > 0,
        includeGridTypes: true,
        withoutState: inWorker
    });

    let ackMap = {};
    for (let c of connections) {
        if (c && c.peer && !isPeerExplicitlyRemoved(c.peer) && _resyncPeerTakesPart(String(c.peer), fullSyncByPeer)) ackMap[String(c.peer)] = false;
    }
    // Paused from here: no tick runs until every peer restored the snapshot.
    // (Set again once the host restored it: a restore resets the lockstep.)
    let cache = { sessionId, gen, tick: currentTick, payload: null, text: null, sentTo: new Set(), fullSyncByPeer: { ...fullSyncByPeer } };
    let pause = () => {
        lockstepResyncPauseActive = true;
        lockstepResyncSessionId = sessionId;
        _hostResyncCurrentGen = gen;
        lockstepResyncPendingAckByPeer = ackMap;
        lockstepResyncRequestedAt = now;
        lockstepResyncDeadlineAt = now + 20000;
        waitingForRemoteSince = now;
        lockstepResyncSnapshotCache = cache;
    };
    pause();
    _broadcastResyncPauseState(true, sessionId, reason, gen);

    let restore = text => {
        if (lockstepResyncSnapshotCache !== cache) return;
        cache.text = text;
        netCounters.snapshotBuildMs = performance.now() - t0;
        // The host restores from the exact text the peers receive, so everyone
        // starts from identical state, including anything the snapshot rounds.
        let applyStart = performance.now();
        applyAuthoritativeStateSnapshot(snapParse(text));
        pause();
        netCounters.snapshotApplyMs = performance.now() - applyStart;
        netCounters.hardResyncs++;
        netCounters.lastSnapshotAt = now;
        // (The match's state everyone restores: the checkpoint, utils_checkpoint.js.)
        if (typeof netCheckpointNote === 'function') netCheckpointNote(matchStartSessionId, currentTick, text);
        logLockstepWarning('Host resynchronizing match', { tick: currentTick, reason: String(reason || ''), bytes: text.length });
        netEncodeSnapshotText(text).then(payload => {
            let cache = lockstepResyncSnapshotCache;
            if (!cache || cache.sessionId !== sessionId) return;
            cache.payload = payload;
            netCounters.snapshotBytes = netSnapshotPayloadBytes(payload);
            for (let c of connections) {
                if (c && c.peer && Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, String(c.peer))) _sendResyncSnapshotTo(c);
            }
        });
        if (_isHostResyncPauseComplete()) {
            _finishHostResyncPause('no remote peers pending');
        }
    };
    // With the simulation worker, the simulation state is the worker's (once
    // the ticks already dispatched ran).
    if (inWorker) simClientSnapshotText(snapshot).then(restore, () => { });
    else restore(snapJson(snapshot));
}

function _markHostResyncAck(peerId, sessionId) {
    if (!isHost || !lockstepResyncPauseActive) return;
    let sid = String(sessionId || '');
    if (sid && lockstepResyncSessionId && sid !== lockstepResyncSessionId) return;
    let pid = String(peerId || '');
    if (!pid) return;
    if (lockstepResyncPendingAckByPeer && Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, pid)) {
        lockstepResyncPendingAckByPeer[pid] = true;
        // (A joiner that restored this newer state drops its older join (_guestStartCurrent): that join is done, not
        // silent and sent again 45 s on, audit row 103.)
        if (typeof resyncHostJoining !== 'undefined') { const j = resyncHostJoining.get(pid); if (j && !j.applied && j.g < _hostResyncCurrentGen) resyncHostJoining.delete(pid); }
    }
    if (_isHostResyncPauseComplete()) {
        _finishHostResyncPause('all peers acknowledged snapshot');
    }
}

// ---- the match's result: the host's ----
// The win check runs on every peer; a guest whose state diverged reached an
// end the host's did not (a false victory left it standing at its tick, the
// host playing on, no repair asked for), or missed the host's (audit
// 2026-10-15, 20). The host tells its result (MATCH_RESULT); a guest shows
// its own end once the host's has the same winner, and asks for the match
// (REQUEST_MATCH_SYNC: after the end, the final state) when they differ:
// the host's ended and its own not by then, or its own ended while the host
// seals on past it (or says nothing for GUEST_RESULT_WAIT_MS).
const GUEST_RESULT_WAIT_MS = 6000;
let _hostMatchResult = null, _guestLocalResult = null, _guestResultShown = false, _guestResultRepairAt = 0;
// (h: the host's newest tick hash, its end's tick: a guest with the same winner but another final world (a
// difference in the last steps) took its end for confirmed and kept it: audit row 98.)
function hostMatchResultMessage() {
    const msg = { type: 'MATCH_RESULT', t: gameTime, winner, m: matchStartSessionId || undefined };
    const r = typeof snapNewestTickHash === 'function' ? snapNewestTickHash() : null;
    if (r) msg.h = [r.tick, r.sum >>> 0];
    return msg;
}
// (Sent once the tick that ended the match is through: its hash is recorded after the win check that calls this,
// in the same tick (page) or the same result (worker).)
function hostBroadcastMatchResult() {
    if (!isHost || !isMultiplayer) return;
    const session = String(matchStartSessionId || '');
    setTimeout(() => { if (String(matchStartSessionId || '') === session) _hostBroadcastMatchResultNow(); }, 0);
}
function _hostBroadcastMatchResultNow() {
    if (!isHost || !isMultiplayer) return;
    // (The hashes up to the end first: the end's own is among them.)
    if (typeof resyncHostFlushHashes === 'function') { _resyncHostHashesSentAt = 0; resyncHostFlushHashes(performance.now()); }
    let msg = hostMatchResultMessage();
    for (let c of connections) { if (c && c.peer) { try { c.send(msg); } catch { } } }
    if (gameOver && typeof resyncHostFlushJoinsAtEnd === 'function') resyncHostFlushJoinsAtEnd();
}
function _guestTakeMatchResult(data) {
    if (!netMatchTagOk(data && data.m)) return;
    const h = Array.isArray(data.h) && data.h.length === 2 && Number.isFinite(Number(data.h[0])) ? [Math.floor(Number(data.h[0])), Number(data.h[1]) >>> 0] : null;
    _hostMatchResult = { t: Math.floor(Number(data.t) || 0), winner: Math.floor(Number(data.winner)), at: performance.now(), session: String(matchStartSessionId || ''), h };
    guestReviewMatchResult(performance.now());
}
function guestReviewMatchResult(now) {
    if (isHost || !isMultiplayer || !gameStarted) return;
    let H = _hostMatchResult && _hostMatchResult.session === String(matchStartSessionId || '') ? _hostMatchResult : null;
    let L = null;
    if (gameOver) L = _guestLocalResult || (_guestLocalResult = { t: gameTime, winner: Math.floor(Number(winner)), at: now });
    else { _guestLocalResult = null; _guestResultShown = false; }
    if (L && H) {
        if (L.winner === H.winner && !_guestFinalStateAgrees(H)) { _guestRepairResult(now, 'the final state differs from the host'); return; }
        if (L.winner === H.winner) { if (!_guestResultShown) { _guestResultShown = true; showGameOver(); } return; }
        _guestRepairResult(now, 'the host has another winner');
        return;
    }
    if (H) {
        if (gameTime >= H.t - 2 && now - H.at > 1500) _guestRepairResult(now, 'the match ended on the host');
        // (Short of the host's end with no bundle to run next: the finished host seals none and answers no request
        // for one past its last tick; the guest asked for its next bundle for good. The final state instead.)
        else if (now - H.at > 5000 && !lockstepBundleByTick[currentTick] && !lockstepPendingBundleByTick[currentTick]) _guestRepairResult(now, 'the match ended on the host; no more ticks');
        return;
    }
    if (L) {
        let pastEnd = Object.keys(lockstepBundleByTick || {}).some(k => Number(k) > currentTick) || Object.keys(lockstepPendingBundleByTick || {}).some(k => Number(k) > currentTick);
        if (pastEnd || now - L.at > GUEST_RESULT_WAIT_MS) _guestRepairResult(now, 'the match did not end on the host');
    }
}
// Whether this peer's end of the match is final: the host's own, or a
// guest's that the host's result confirmed (the same winner). A guest's own
// end alone may be its divergence: losing the host, the match moves on past
// it (host migration took it as final: a false victory, then the host lost,
// and the guest stood at tick 6 for good, reconnecting to the gone host;
// audit 2026-10-17, 48).
function netMatchEndFinal() {
    if (!gameOver) return false;
    if (isHost || !isMultiplayer) return true;
    let H = _hostMatchResult && _hostMatchResult.session === String(matchStartSessionId || '') ? _hostMatchResult : null;
    return !!H && H.winner === Math.floor(Number(winner)) && _guestFinalStateAgrees(H);
}
// Guest: its world at the host's end is the host's: the host's hash of that tick equals its own (a host that sent
// none: the winner alone, as before), or it has the host's final state itself (its own hashes went with the restore).
let _guestFinalFromHost = '';
function _guestFinalStateAgrees(H) {
    if (!H || !H.h) return true;
    if (_guestFinalFromHost && _guestFinalFromHost === String(matchStartSessionId || '')) return true;
    const r = typeof snapGetTickHash === 'function' ? snapGetTickHash(H.h[0]) : null;
    return !!r && (r.sum >>> 0) === H.h[1];
}
function _guestRepairResult(now, reason) {
    if (now - _guestResultRepairAt < 5000) return;
    // (A match being loaded (the host's answer to the last ask): not asked again meanwhile; each answer started a
    // newer load that dropped the one decoding, and with a decode over 5 s none ever applied: audit row 94.)
    if (_guestJoinLoadingTimer) return;
    let conn = netGetHostConnection();
    if (!conn) return;
    _guestResultRepairAt = now;
    netCounters.resultRepairs = (netCounters.resultRepairs | 0) + 1;
    logLockstepWarning('Match result differs from the host; asking for the match', { reason, tick: currentTick });
    try { conn.send({ type: 'REQUEST_MATCH_SYNC', tick: currentTick, reason: 'match result: ' + reason, m: matchStartSessionId || undefined }); } catch { }
}
// Host: the teams its own state has out of the match (its win check, the
// worker's): their peers spectate. (A guest's own win check no longer says
// so: that was its state only.)
let _hostTeamsOut = new Set();
function noteTeamsDefeated(list) {
    localSeatsNoteOut(list);
    if (!isMultiplayer || !isHost || !gameStarted || !Array.isArray(list)) return;
    let changed = false;
    for (let t of list) {
        let tid = Math.floor(Number(t));
        if (!(tid >= 0) || _hostTeamsOut.has(tid)) continue;
        // (The host's own, while others play on at its device: it goes on sending their orders.)
        if (localSeatsOn() && tid === seatTeams[0] && localSeatsAlive().length) continue;
        _hostTeamsOut.add(tid);
        if (setMatchRoleForTeam(tid, 'spectating')) changed = true;
    }
    if (changed) { broadcastLobbyState(true); renderOnlineLobby(); }
}

// The simulation worker was lost mid-match (sim_client.js
// _simClientWorkerLost), the match's state with it (audit 2026-10-15, 19).
// Once a new worker loaded (at most a few seconds; else the page simulates
// the match), a guest asks its host for the whole match, as a reload gets it
// (REQUEST_MATCH_SYNC); a host hands the match to a player and joins it
// (hostHandOverMatch). Asked again every 8 s until the match is back (its
// reload: startGame ends the hold), unless a load of it is under way. Alone
// (solo, a host without players) there is nobody to get it from.
function netRecoverLostSimulation(reason) {
    if (typeof setMatchLoadOverlay === 'function') setMatchLoadOverlay(true, 'Recovering Match', 'The simulation stopped; getting the match again...');
    // (Kept by the match, not the link: a reconnect starts a new network epoch, and the loop ended there with
    // the world still lost; the guest stood at its tick for good. Audit row 122.)
    let session = String(matchStartSessionId || ''), loadGen = _matchLoadGen;
    let still = () => gameStarted && !gameOver && String(matchStartSessionId || '') === session
        && typeof simClientLostPending === 'function' && simClientLostPending();
    let stopped = text => { if (typeof setMatchLoadOverlay === 'function') setMatchLoadOverlay(true, 'Simulation stopped', text); };
    let ask = () => {
        if (!still()) return;
        if (!isMultiplayer) { stopped('The simulation failed (' + reason + ').'); return; }
        if (_matchLoadGen !== loadGen) { loadGen = _matchLoadGen; setTimeout(ask, 8000); return; }
        if (isHost && typeof netCheckpointRestoring === 'function' && netCheckpointRestoring()) { setTimeout(ask, 8000); return; }
        if (isHost) {
            // (Nobody to hand it to: the match again from this page's checkpoint, utils_checkpoint.js.)
            if (!hostHandoverActive() && !hostHandOverMatch(reason) && !netCheckpointRestoreSelf(reason)) stopped('No other player can take the match over; waiting for one.');
        } else {
            let hostConn = netGetHostConnection();
            netCounters.lostSimulationRequests = (netCounters.lostSimulationRequests | 0) + 1;
            if (hostConn) { try { hostConn.send({ type: 'REQUEST_MATCH_SYNC', reason: 'simulation lost: ' + reason, tick: currentTick, m: matchStartSessionId || undefined }); } catch { } }
        }
        setTimeout(ask, 8000);
    };
    (typeof simClientWhenLoaded === 'function' ? simClientWhenLoaded(5000) : Promise.resolve()).then(ask);
}

// Host: give a peer that has no running match (page reload, late spectator)
// the full match through a resync.
function hostSendFullMatchSync(conn, role) {
    if (!isHost || !conn || !conn.peer) return;
    // (After the end no tick runs: a join scheduled for a later tick was never sent (a player reloading after the
    // last tick waited for good). The final state now, and the result after it: resyncHostSendFinalState.)
    if (gameOver) { resyncHostSendFinalState(conn); return; }
    // The others play on while this peer loads the match and catches up.
    resyncHostScheduleJoin(conn, role);
}

function normalizeIncomingLobbyPlayers(players) {
    let list = Array.isArray(players) ? players : [];
    let byPeer = new Map();
    for (let p of list) {
        let pid = canonicalPeerId(p && p.peerId);
        if (!pid) continue;
        byPeer.set(pid, {
            peerId: pid,
            name: String((p && p.name) || '').slice(0, 24),
            color: normalizeLobbyColor(p && p.color),
            uid: String((p && p.uid) || '')
        });
    }
    return Array.from(byPeer.values());
}

function notePeerLatency(peerId, rttMs) {
    let pid = canonicalPeerId(peerId);
    if (!pid || !Number.isFinite(rttMs) || rttMs < 0) return;
    netNoteRttSample(pid, rttMs);
    let link = netGetLinkStats(pid);
    peerLatencyByPeerId[pid] = link && Number.isFinite(link.srtt) ? Math.round(link.srtt) : Math.round(rttMs);
    peerLatencyUpdatedAtByPeerId[pid] = performance.now();
}

function getPeerLatencyMs(peerId) {
    let pid = canonicalPeerId(peerId);
    if (!pid) return null;

    if (pid === myPeerId && isHost) return 0;

    let localMs = Number(peerLatencyByPeerId[pid]);
    let localAt = Number(peerLatencyUpdatedAtByPeerId[pid]);
    let now = performance.now();
    if (Number.isFinite(localMs) && Number.isFinite(localAt) && (now - localAt) <= NETWORK_LATENCY_STALE_MS) {
        return Math.max(0, Math.round(localMs));
    }

    let remoteMs = Number(remoteLatencyByPeerId[pid]);
    if (Number.isFinite(remoteMs) && remoteMs >= 0) {
        return Math.max(0, Math.round(remoteMs));
    }

    if (!isHost && pid === myPeerId) {
        let hostPeer = canonicalPeerId(wsHostId || (connections[0] && connections[0].peer));
        let hostMs = Number(peerLatencyByPeerId[hostPeer]);
        let hostAt = Number(peerLatencyUpdatedAtByPeerId[hostPeer]);
        if (Number.isFinite(hostMs) && Number.isFinite(hostAt) && (now - hostAt) <= NETWORK_LATENCY_STALE_MS) {
            return Math.max(0, Math.round(hostMs));
        }
    }

    return null;
}

function getPeerLatencyLabel(peerId) {
    let ms = getPeerLatencyMs(peerId);
    return Number.isFinite(ms) ? `${ms} ms` : '--';
}

// Pings carry the sender's clock, so any number may be in flight, and a
// self-report (input delay, stalls) the host shows in the network panel.
function sendNetworkPings(now = performance.now()) {
    if (connections.length === 0) return;
    let interval = (gameStarted && isMultiplayer) ? NET_PING_INTERVAL_IN_MATCH_MS : NETWORK_PING_INTERVAL_MS;
    if ((now - lastNetworkPingSweepAt) < interval) return;
    lastNetworkPingSweepAt = now;
    let report = (gameStarted && isMultiplayer) ? netLocalReport(now) : null;
    for (let c of connections) {
        if (!c || !c.peer) continue;
        let seq = nextNetworkPingSeq++;
        try { c.send({ type: 'NET_PING', seq, t: now, report }); } catch { }
    }
}

function buildHostLatencySnapshot() {
    let map = {};
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId) continue;
        let pid = canonicalPeerId(lp.peerId);
        if (!pid) continue;
        let ms = getPeerLatencyMs(pid);
        if (Number.isFinite(ms)) map[pid] = Math.round(ms);
    }
    if (myPeerId && map[myPeerId] === undefined) map[myPeerId] = 0;
    return map;
}

function normalizeMatchRole(role, fallback = '') {
    let r = String(role || '').toLowerCase();
    if (r === 'playing' || r === 'spectating') return r;
    return fallback;
}

// Match settings for a client joining a running match. The state itself
// arrives as a snapshot (see hostSendFullMatchSync); tick history is kept
// only for a bounded window, so it is never replayed from the start.
function buildHostMatchSyncPayload() {
    return {
        seed: gameSeed,
        startSessionId: matchStartSessionId,
        lobbyPlayers: matchStartLobbyPlayers.length ? matchStartLobbyPlayers : lobbyPlayers,
        // (The match's teams: the roster also holds those who joined after the
        // start, and a spectator's colour is no team.)
        teams: Array.isArray(activeTeamIds) ? activeTeamIds.slice() : undefined,
        cfg: matchStartConfig,
        currentTick,
        roleByPeer: buildHostRoleSnapshot(),
        presenceByPeer: buildHostPresenceSnapshot(),
        latencyByPeer: buildHostLatencySnapshot(),
        sp: hostMatchStartPlayersWire()
    };
}
// The players the match started with (_matchStartPlayerIds: a rematch's), as [peer id, uid]: every peer keeps them,
// so a successor's rematch has them too. It rebuilt them from those playing at the migration: one who resigned and
// spectated on was left in the lobby (audit row 105).
function hostMatchStartPlayersWire() {
    return [..._matchStartPlayerIds].map(pid => {
        let lp = (matchStartLobbyPlayers || []).find(p => p && p.peerId === pid) || (lobbyPlayers || []).find(p => p && p.peerId === pid);
        let uid = String(peerUidByPeerId[pid] || (lp && lp.uid) || (pid === myPeerId ? localPersistentPeerId : '') || '');
        return [pid, uid];
    });
}
// Guest: the newest of them from its host, for its match.
let _guestStartPlayers = { match: '', list: null };
function _guestNoteStartPlayers(data) {
    if (!data || !Array.isArray(data.sp)) return;
    _guestStartPlayers = { match: String(data.startSessionId || matchStartSessionId || ''), list: data.sp.filter(e => Array.isArray(e) && e[0]).map(e => [String(e[0]), String(e[1] || '')]) };
}
// Successor: the match's start players, each under its current peer id (its uid's, when it came back under
// another); null when the host sent none for this match.
function guestMatchStartPlayerIds() {
    let k = _guestStartPlayers;
    if (!k.list || k.match !== String(matchStartSessionId || '')) return null;
    let out = new Set();
    for (let [pid, uid] of k.list) {
        let now = uid && uid === String(localPersistentPeerId || '') ? myPeerId : '';
        if (!now && uid) { let lp = (lobbyPlayers || []).find(p => p && p.peerId && (String(p.uid || '') === uid || String(peerUidByPeerId[p.peerId] || '') === uid)); if (lp) now = lp.peerId; }
        out.add(String(now || pid));
    }
    return out;
}

function buildHostRoleSnapshot() {
    let map = {};
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId) continue;
        let role = normalizeMatchRole(matchRoleByPeerId[lp.peerId], gameStarted ? 'spectating' : 'playing');
        map[lp.peerId] = role || (gameStarted ? 'spectating' : 'playing');
    }
    if (myPeerId && !map[myPeerId]) {
        map[myPeerId] = (gameStarted && (localDefeated || spectateMode !== 'none')) ? 'spectating' : 'playing';
    }
    return map;
}

function buildHostPresenceSnapshot() {
    let map = {};
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId) continue;
        map[lp.peerId] = lp.peerId === myPeerId ? true : (peerPresenceById[lp.peerId] !== false);
    }
    if (myPeerId && map[myPeerId] === undefined) map[myPeerId] = true;
    return map;
}

function cloneSnapshotValue(value, ancestors = new Set()) {
    if (value === undefined || value === null) return value;
    if (typeof value !== 'object') return value;
    if (typeof value === 'function') return undefined;

    // Detect and break cycles using a recursion stack (ancestors set).
    // This allows duplicate references in different branches but prevents infinite recursion.
    if (ancestors.has(value)) return null;
    ancestors.add(value);

    let out;
    try {
        if (Array.isArray(value)) {
            out = [];
            for (let i = 0; i < value.length; i++) {
                out[i] = cloneSnapshotValue(value[i], ancestors);
            }
        } else {
            out = {};
            // For class instances (Unit, Tower), we only want to clone their data properties.
            for (let k of Object.keys(value)) {
                // Skip internal/private properties
                if (k.startsWith('_')) continue;
                out[k] = cloneSnapshotValue(value[k], ancestors);
            }
        }
    } finally {
        ancestors.delete(value);
    }
    return out;
}


function makeSnapshotEntityRef(target) {
    if (!target || typeof target !== 'object') return null;
    if (target instanceof Unit) {
        return { kind: 'unit', id: Math.floor(Number(target.id) || 0) };
    }
    if (target instanceof Tower) {
        return {
            kind: 'tower',
            owner: Math.floor(Number(target.owner) || 0),
            gx: Math.floor(Number(target.gx) || 0),
            gy: Math.floor(Number(target.gy) || 0),
            type: String(target.type || '')
        };
    }
    if (target instanceof Barrack) {
        return {
            kind: 'barrack',
            owner: Math.floor(Number(target.owner) || 0),
            gx: Math.floor(Number(target.gx) || 0),
            gy: Math.floor(Number(target.gy) || 0),
            unitType: String(target.unitType || '')
        };
    }
    if (isSpawnerEntity(target)) {
        return {
            kind: 'spawner',
            owner: Math.floor(Number(target.owner) || 0),
            gx: Math.floor(Number(target.gx) || 0),
            gy: Math.floor(Number(target.gy) || 0),
            type: String(target.type || '')
        };
    }
    if (Number.isFinite(target.gx) && Number.isFinite(target.gy) && Number.isFinite(target.gold)) {
        return {
            kind: 'mine',
            gx: Math.floor(Number(target.gx) || 0),
            gy: Math.floor(Number(target.gy) || 0)
        };
    }
    if (Number.isFinite(target.gx) && Number.isFinite(target.gy) && Number.isFinite(target.astar)) {
        return {
            kind: 'astarMine',
            gx: Math.floor(Number(target.gx) || 0),
            gy: Math.floor(Number(target.gy) || 0)
        };
    }
    if (Number.isFinite(target.gx) && Number.isFinite(target.gy) && target.type) {
        return {
            kind: 'gridItem',
            owner: Math.floor(Number(target.owner) || 0),
            gx: Math.floor(Number(target.gx) || 0),
            gy: Math.floor(Number(target.gy) || 0),
            type: String(target.type || '')
        };
    }
    return null;
}

function resolveSnapshotEntityRef(ref, context) {
    if (!ref || typeof ref !== 'object' || !context) return null;
    let kind = String(ref.kind || '');
    if (kind === 'unit') {
        return context.unitsById.get(Math.floor(Number(ref.id) || 0)) || null;
    }
    if (kind === 'tower' || kind === 'barrack' || kind === 'spawner') {
        // Indexed once per restore: thousands of unit references otherwise
        // scan every building each.
        let key = (e, typeField) => Math.floor(Number(e.owner) || 0) + '|' + Math.floor(Number(e.gx) || 0) + '|' + Math.floor(Number(e.gy) || 0) + '|' + String(e[typeField] || '');
        if (!context.buildingIndex) {
            let index = new Map();
            let add = (list, prefix, typeField) => {
                for (let e of (list || [])) {
                    if (!e) continue;
                    let k = prefix + key(e, typeField);
                    if (!index.has(k)) index.set(k, e);
                }
            };
            add(context.towers, 'tower|', 'type');
            add(context.barracks, 'barrack|', 'unitType');
            add(context.spawners, 'spawner|', 'type');
            context.buildingIndex = index;
        }
        let typeField = kind === 'barrack' ? 'unitType' : 'type';
        return context.buildingIndex.get(kind + '|' + key(ref, typeField)) || null;
    }
    if (kind === 'mine') {
        let gx = Math.floor(Number(ref.gx) || 0);
        let gy = Math.floor(Number(ref.gy) || 0);
        if (!context.goldMinesByTile) {
            let byTile = new Map();
            for (let mine of (context.goldMines || [])) {
                if (!mine) continue;
                let mx = Math.floor(Number(mine.gx) || 0);
                let my = Math.floor(Number(mine.gy) || 0);
                byTile.set(mx + ',' + my, mine);
            }
            context.goldMinesByTile = byTile;
        }
        return context.goldMinesByTile.get(gx + ',' + gy) || null;
    }
    if (kind === 'astarMine') {
        let gx = Math.floor(Number(ref.gx) || 0);
        let gy = Math.floor(Number(ref.gy) || 0);
        if (!context.astarMinesByTile) {
            let byTile = new Map();
            for (let mine of (context.astarMines || [])) {
                if (!mine) continue;
                let mx = Math.floor(Number(mine.gx) || 0);
                let my = Math.floor(Number(mine.gy) || 0);
                byTile.set(mx + ',' + my, mine);
            }
            context.astarMinesByTile = byTile;
        }
        return context.astarMinesByTile.get(gx + ',' + gy) || null;
    }
    if (kind === 'gridItem') {
        let gx = Math.floor(Number(ref.gx) || 0);
        let gy = Math.floor(Number(ref.gy) || 0);
        if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return null;
        let cell = grid[gy] && grid[gy][gx];
        let item = cell ? cellItemGet(cell) : null;
        if (!item) return null;
        if (Math.floor(Number(cellOwner[(cell) - 1]) || 0) !== Math.floor(Number(ref.owner) || 0)) return null;
        if (String(item.type || '') !== String(ref.type || '')) return null;
        return item;
    }
    return null;
}

function _serializeUiSelectionGroupState(group) {
    if (!group || typeof group !== 'object') return null;
    return {
        unitRefs: Array.isArray(group.units) ? group.units.map(makeSnapshotEntityRef).filter(Boolean) : [],
        entityRefs: Array.isArray(group.entities) ? group.entities.map(makeSnapshotEntityRef).filter(Boolean) : [],
        activeSubGroups: { ...(group.activeSubGroups || {}) }
    };
}

function _restoreUiSelectionGroupState(groupSnapshot, context) {
    if (!groupSnapshot || !context) return null;
    let unitsRestored = Array.isArray(groupSnapshot.unitRefs)
        ? groupSnapshot.unitRefs.map(ref => resolveSnapshotEntityRef(ref, context)).filter(u => u && !u.dead)
        : [];
    let entitiesRestored = Array.isArray(groupSnapshot.entityRefs)
        ? groupSnapshot.entityRefs.map(ref => resolveSnapshotEntityRef(ref, context)).filter(e => e && !(e.energy !== undefined && e.energy <= 0))
        : [];
    if (unitsRestored.length <= 0 && entitiesRestored.length <= 0) return null;
    return {
        units: unitsRestored,
        entities: entitiesRestored,
        activeSubGroups: { ...(groupSnapshot.activeSubGroups || {}) }
    };
}

function _captureSnapshotApplyUiState() {
    let popupEl = document.getElementById('research-popup');
    let popupWasOpen = !!(popupEl && !popupEl.classList.contains('hidden'));
    let controlGroupSnapshots = {};
    for (let key in controlGroups) {
        if (!Object.prototype.hasOwnProperty.call(controlGroups, key)) continue;
        let snap = _serializeUiSelectionGroupState(controlGroups[key]);
        if (snap) controlGroupSnapshots[key] = snap;
    }
    let popupGroupSnapshots = {};
    for (let key in popupControlGroups) {
        if (!Object.prototype.hasOwnProperty.call(popupControlGroups, key)) continue;
        let snap = _serializeUiSelectionGroupState(popupControlGroups[key]);
        if (snap) popupGroupSnapshots[key] = snap;
    }
    return {
        selection: _serializeUiSelectionGroupState({ units: selectedUnits, entities: selectedEntities, activeSubGroups }),
        controlGroups: controlGroupSnapshots,
        popupControlGroups: popupGroupSnapshots,
        activePopupControlGroupKey: String(activePopupControlGroupKey || ''),
        popupWasOpen,
        selectedBuildItem,
        attackMoveMode: !!attackMoveMode
    };
}

function _restoreSnapshotApplyUiState(state, context) {
    if (!state || !context) return;
    let restoredSelection = _restoreUiSelectionGroupState(state.selection, context);
    selectedUnits = restoredSelection ? restoredSelection.units : [];
    selectedEntities = restoredSelection ? restoredSelection.entities : [];
    activeSubGroups = restoredSelection ? { ...(restoredSelection.activeSubGroups || {}) } : {};

    let nextControlGroups = {};
    for (let key in (state.controlGroups || {})) {
        if (!Object.prototype.hasOwnProperty.call(state.controlGroups, key)) continue;
        let restoredGroup = _restoreUiSelectionGroupState(state.controlGroups[key], context);
        if (restoredGroup) nextControlGroups[key] = restoredGroup;
    }
    controlGroups = nextControlGroups;

    let nextPopupControlGroups = {};
    for (let key in (state.popupControlGroups || {})) {
        if (!Object.prototype.hasOwnProperty.call(state.popupControlGroups, key)) continue;
        let restoredGroup = _restoreUiSelectionGroupState(state.popupControlGroups[key], context);
        if (restoredGroup) nextPopupControlGroups[key] = restoredGroup;
    }
    popupControlGroups = nextPopupControlGroups;
    activePopupControlGroupKey = nextPopupControlGroups[state.activePopupControlGroupKey] ? state.activePopupControlGroupKey : '';
    selectedBuildItem = state.selectedBuildItem || null;
    attackMoveMode = !!state.attackMoveMode;

    if (typeof updateControlGroupBar === 'function') updateControlGroupBar();
    if (state.popupWasOpen && activePopupControlGroupKey && typeof setResearchPopupOpen === 'function') {
        setResearchPopupOpen(true);
    }
}

// The simulation's rule switches each page reads from its URL (?occupancy=0, ?traffic=N, ?acq=exact...): the
// host's are the match's (matchStartConfig.simRules), adopted by every guest before its world is made, and part
// of the config hash. (Each page sent its own to its worker, restores included: peers with different ones
// accepted the same snapshot and diverged again in every crowd.)
function netSimRulesOfPage() {
    return {
        occ: typeof SIM_OCCUPANCY_ENABLED !== 'undefined' ? !!SIM_OCCUPANCY_ENABLED : true,
        occPlanes: typeof SIM_OCCUPANCY_PLANES !== 'undefined' ? SIM_OCCUPANCY_PLANES | 0 : 1,
        trMode: typeof SIM_TRAFFIC_MODE !== 'undefined' ? SIM_TRAFFIC_MODE | 0 : 3,
        trResponse: typeof SIM_TRAFFIC_RESPONSE !== 'undefined' ? SIM_TRAFFIC_RESPONSE | 0 : 1,
        trPasses: typeof SIM_TRAFFIC_PASSES !== 'undefined' ? SIM_TRAFFIC_PASSES | 0 : 2,
        trLocal: typeof SIM_TRAFFIC_LOCAL !== 'undefined' ? SIM_TRAFFIC_LOCAL | 0 : 1,
        acqArea: typeof SIM_ACQ_AREA_TARGETS !== 'undefined' ? !!SIM_ACQ_AREA_TARGETS : true,
        acqBudget: typeof SIM_ACQ_SAMPLE_BUDGET !== 'undefined' ? Number(SIM_ACQ_SAMPLE_BUDGET) || 0 : 0
    };
}
function netSimRulesApply(r) {
    if (!r || typeof r !== 'object') return;
    if (typeof SIM_OCCUPANCY_ENABLED !== 'undefined' && r.occ !== undefined) SIM_OCCUPANCY_ENABLED = !!r.occ;
    if (typeof SIM_OCCUPANCY_PLANES !== 'undefined' && r.occPlanes !== undefined) SIM_OCCUPANCY_PLANES = Math.max(1, Math.min(8, r.occPlanes | 0));
    if (typeof SIM_TRAFFIC_MODE !== 'undefined' && r.trMode !== undefined) SIM_TRAFFIC_MODE = Math.max(0, Math.min(3, r.trMode | 0));
    if (typeof SIM_TRAFFIC_RESPONSE !== 'undefined' && r.trResponse !== undefined) SIM_TRAFFIC_RESPONSE = r.trResponse ? 1 : 0;
    if (typeof SIM_TRAFFIC_PASSES !== 'undefined' && r.trPasses !== undefined) SIM_TRAFFIC_PASSES = r.trPasses === 1 ? 1 : 2;
    if (typeof SIM_TRAFFIC_LOCAL !== 'undefined' && r.trLocal !== undefined) SIM_TRAFFIC_LOCAL = r.trLocal ? 1 : 0;
    if (typeof SIM_ACQ_AREA_TARGETS !== 'undefined' && r.acqArea !== undefined) SIM_ACQ_AREA_TARGETS = !!r.acqArea;
    if (typeof SIM_ACQ_SAMPLE_BUDGET !== 'undefined' && r.acqBudget !== undefined) SIM_ACQ_SAMPLE_BUDGET = Math.max(0, Number(r.acqBudget) || 0);
}

function buildRuntimeConfigHashForSnapshot() {
    let cfg = {
        gridW: GRID_W,
        gridH: GRID_H,
        // Input delay is per-peer scheduling and does not affect the state.
        tickRate: TICK_RATE,
        exactLockstep: !!lockstepStrictDebugMode,
        gameMode: gameMode,
        maxPop: CONFIG_MAX_POP,
        maxBuildings: CONFIG_MAX_BUILDINGS,
        maxThingLevel: MAX_THING_LEVEL,
        maxResearchLevel: MAX_RESEARCH_LEVEL,
        mapType: MAP_TYPE,
        voidDensity: VOID_DENSITY,
        fullVisibility: !!matchFullVisibility,
        startingMoney: STARTING_MONEY,
        startingAstar: STARTING_ASTAR,
        startingResources: cloneSnapshotValue(startingResourcesConfig || {}),
        editableConfig: serializeEditableRuntimeConfigForTransport(),
        simRules: netSimRulesOfPage()
    };
    return hashStringLockstep(stableSerializeForLockstep(cfg));
}


function _serializeTickPacketForSnapshot(packet) {
    if (!packet || typeof packet !== 'object') return null;
    let tick = Math.floor(Number(packet.tick));
    let peerId = String(packet.peerId || '');
    if (!Number.isFinite(tick) || tick < 0 || !peerId) return null;
    return {
        tick,
        peerId,
        teamId: Math.floor(Number(packet.teamId) || 0),
        actions: Array.isArray(packet.actions) ? packet.actions.map(a => cloneSnapshotValue(a)) : [],
        checksum: String(packet.checksum || '')
    };
}

function _serializeTickBundleForSnapshot(bundle) {
    if (!bundle || typeof bundle !== 'object') return null;
    let tick = Math.floor(Number(bundle.tick));
    if (!Number.isFinite(tick) || tick < 0) return null;
    let out = {
        tick,
        packets: Array.isArray(bundle.packets) ? bundle.packets.map(_serializeTickPacketForSnapshot).filter(Boolean) : [],
        combinedChecksum: String(bundle.combinedChecksum || '')
    };
    if (bundle.flush) out.flush = 1;
    if (bundle.dk > 1) out.dk = bundle.dk | 0;
    return out;
}

// The whole match state (see utils_snapshot.js) plus the lockstep window:
// every tick the host already sealed, or holds packets for.
function buildHostAuthoritativeStateSnapshot(options = null) {
    let opts = (options && typeof options === 'object') ? options : {};
    let includeConfig = opts.includeConfig !== false;
    let includeStaticMapState = opts.includeStaticMapState !== false;
    let windowStart = Math.max(0, Math.floor(Number(currentTick) || 0));
    let ticksFrom = map => Object.keys(map || {}).map(k => Math.floor(Number(k))).filter(t => Number.isFinite(t) && t >= windowStart).sort((a, b) => a - b);
    let snapshot = {
        currentTick,
        gameTime,
        configHash: buildRuntimeConfigHashForSnapshot(),
        // (withoutState: the simulation worker's goes in, simClientSnapshotText.)
        state: opts.withoutState ? undefined : snapEncodeState(),
        lockstepWindowPackets: ticksFrom(lockstepHostPacketsByTick).map(t => ({
            tick: t,
            packets: Object.values(lockstepHostPacketsByTick[t] || {}).map(_serializeTickPacketForSnapshot).filter(Boolean)
        })),
        lockstepWindowBundles: ticksFrom(lockstepBundleByTick).map(t => _serializeTickBundleForSnapshot(lockstepBundleByTick[t])).filter(Boolean),
        lockstepWindowCommittedTicks: ticksFrom(lockstepCommittedByTick).filter(t => !!lockstepCommittedByTick[t]),
        // Late commands the host took and will put in a guest's next packets
        // (_hostCarryLatePacket): a restore on the host dropped them.
        lockstepCarry: Object.fromEntries(Object.entries(lockstepHostCarryByPeer || {}).filter(([, a]) => Array.isArray(a) && a.length).map(([p, a]) => [p, a.map(x => cloneSnapshotValue(x))]))
    };
    if (includeConfig) snapshot.editableConfig = serializeEditableRuntimeConfigForTransport();
    // (Cells as tile numbers (y * GRID_W + x); no neighbours or bounds needed: the receiver makes them from the tiles,
    // data_state.js rebuildAreaDistanceCachesFromAreas. As {x, y} objects a tile each they were ~2.5x the text.)
    if (includeStaticMapState) snapshot.areas = areas.map(a => ({ ...a, cells: Array.from(a.cells), neighborAreaIds: undefined }));
    return snapshot;
}

function applyAuthoritativeStateSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return false;
    let now = performance.now();
    let uiStateBeforeApply = _captureSnapshotApplyUiState();

    // Commands this peer queued for ticks at or after the snapshot have not
    // run yet anywhere; keep them (and the packets carrying them).
    let snapTickPreview = Math.max(0, Math.floor(Number(snapshot.currentTick) || 0));
    let preservedInput = {};
    for (let k of Object.keys(localInputBuffer || {})) if (Number(k) >= snapTickPreview) preservedInput[k] = localInputBuffer[k];
    // A guest's commands for ticks before the snapshot that have not run and are in no bundle it has: back into the
    // input after the restore, with their ids (the host leaves out a copy of one it had: main.js _hostCommandsOnce).
    // A lagging guest's order queued while the snapshot decoded was dropped, run by nobody (audit row 110).
    let requeueInput = [];
    if (!isHost) {
        for (let k of Object.keys(localInputBuffer || {}).map(Number).filter(t => t < snapTickPreview).sort((a, b) => a - b)) {
            for (let a of localInputBuffer[k] || []) if (a && a.netId && !lockstepCommandRan(a) && !_localCommandSealed(a, k)) requeueInput.push(a);
        }
    }
    let preservedLocalPackets = {};
    for (let k of Object.keys(lockstepLocalPacketByTick || {})) if (Number(k) >= snapTickPreview) preservedLocalPackets[k] = lockstepLocalPacketByTick[k];
    let preservedHostPackets = {};
    if (isHost) {
        for (let k of Object.keys(lockstepHostPacketsByTick || {})) if (Number(k) >= snapTickPreview) preservedHostPackets[k] = { ...lockstepHostPacketsByTick[k] };
    }
    let preservedHighestSent = Math.floor(Number(lockstepHighestSentLocalTick));
    let wasLocalDefeated = !!localDefeated;
    let prevSpectateMode = String(spectateMode || 'none');

    let incomingConfigHash = String((snapshot && snapshot.configHash) || '');
    let localConfigHash = buildRuntimeConfigHashForSnapshot();
    let shouldApplyConfig = !!(snapshot.editableConfig && typeof snapshot.editableConfig === 'object');
    if (!shouldApplyConfig && incomingConfigHash && localConfigHash && incomingConfigHash !== localConfigHash) {
        // Host and guest config hashes differ; request explicit config payload in a follow-up snapshot.
        let hostConn = !isHost ? netGetHostConnection() : null;
        if (hostConn) {
            logLockstepWarning('Config hash differs from host; requesting config', { incomingConfigHash, localConfigHash });
            try { hostConn.send({ type: 'REQUEST_MATCH_SYNC', tick: currentTick, reason: 'config hash mismatch', m: matchStartSessionId || undefined }); } catch { }
        }
    }

    if (shouldApplyConfig) {
        try {
            applyEditableRuntimeConfigObject(snapshot.editableConfig, { fromTransport: true });
        } catch { }
        matchFullVisibility = !!fullVisibility;
        // A spectator keeps seeing everything.
        if (wasLocalDefeated || prevSpectateMode !== 'none') fullVisibility = true;
    }

    waitingForRemoteSince = 0;
    lockstepLastHardResyncRequestAt = now;
    lockstepHardResyncInFlightUntil = 0;
    let postSnapshotGraceMs = Math.max(
        Math.floor(Number(getLockstepPostSnapshotGraceMs()) || 0),
        Math.floor(Number(LOCKSTEP_HARD_RESYNC_MS) || 0) * 3
    );
    lockstepPostSnapshotGraceUntilAt = now + postSnapshotGraceMs;
    lockstepResyncSnapshotCache = null;
    lockstepDesyncDetected = false;
    lockstepExpectedStateHashByTick = {};
    lockstepLocalStateHashByTick = {};
    lockstepExpectedStateDigestByTick = {};
    lockstepLocalStateDigestByTick = {};

    // Static map state first: restored areas are looked up by id.
    if (Array.isArray(snapshot.areas)) {
        areas = cloneSnapshotValue(snapshot.areas);
        rebuildAreaDistanceCachesFromAreas();
    }
    // Every peer that restores drops its history caches; so does the host
    // when it sends a snapshot (see snapFlushHistoryCaches).
    snapFlushHistoryCaches();
    let decoded = snapDecodeState(snapshot.state);
    if (!decoded) {
        logLockstepWarning('Snapshot in an unknown format; asking for another', {});
        let hostConn = !isHost ? netGetHostConnection() : null;
        if (hostConn) { try { hostConn.send({ type: 'REQUEST_MATCH_SYNC', tick: currentTick, reason: 'snapshot format', m: matchStartSessionId || undefined }); } catch { } }
        return false;
    }
    if (decoded.missingRefs > 0) logLockstepWarning('Snapshot left references unresolved', { missing: decoded.missingRefs });
    // Host and guests restore from the same state, so hashes must agree from
    // the snapshot tick on.
    lockstepHashGraceUntilTick = currentTick - 1;
    lockstepResyncResumeTick = currentTick;
    // Defeat and spectating are per-client; the snapshot carries the host's.
    localDefeated = wasLocalDefeated;
    spectateMode = prevSpectateMode;
    if (resignedTeams.has(ownTeamId()) && !localDefeated) {
        localDefeated = true;
        if (spectateMode === 'none') spectateMode = 'defeated';
    }
    recomputePlayerPopCaps();
    let snapshotResolveContext = {
        unitsById: decoded.unitsById, towers, barracks, spawners: collectorSpawners, goldMines, astarMines
    };

    // Recompute gameplay visibility, retaining this client's visual history.
    clearGameplayVisibilityCache();
    visibilityGridByPlayer = Array.from({ length: players.length }, () => []);
    updateVisibility(localPlayerId);
    dirtyGrid = true;
    markAreasDirtyAll();
    invalidateStaticLayerCache();
    pathfindBudget = 0;
    selectionBox = null;
    selectionBoxScreen = null;
    isBoxSelecting = false;
    if (typeof clearRendererTransientVisualCaches === 'function') clearRendererTransientVisualCaches({ preserveTextSprites: true });
    if (typeof updateItemTextCache === 'function') {
        for (let list of [towers, barracks, collectorSpawners]) {
            for (let b of list) {
                if (!b) continue;
                b._levelTextLabel = '';
                updateItemTextCache(b);
            }
        }
    }
    _restoreSnapshotApplyUiState(uiStateBeforeApply, snapshotResolveContext);
    if (typeof requestBuildMenuRefresh === 'function') requestBuildMenuRefresh();
    if (typeof updateInfoPanel === 'function') updateInfoPanel();

    let snapTick = Math.max(0, Math.floor(Number(snapshot.currentTick) || Number(snapshot.tick) || 0));
    // Unsent or unsealed commands survive; everything else restarts at the
    // snapshot tick. Resend timestamps are cleared so packets go out again.
    lockstepLocalPacketByTick = preservedLocalPackets;
    localInputBuffer = preservedInput;
    for (let a of requeueInput) requeueLocalAction(a);
    lockstepHostPacketsByTick = preservedHostPackets;
    lockstepBundleByTick = {};
    lockstepPendingBundleByTick = {};
    lockstepPendingCommitByTick = {};
    lockstepCommittedByTick = {};
    lockstepLastPacketSentAtByTick = {};
    lockstepLastBundleSentAtByTick = {};
    lockstepLastResendRequestAtByTick = {};
    lockstepHistoryByTick = {};
    lockstepSnapshotLastSentAtByPeer = {};
    lockstepHostWaitRequestByPeer = {};
    lockstepHostLateByTick = {};
    // (The late commands the host carries: kept on a host restoring a
    // snapshot, with the snapshot's own (another host's), each id once.)
    let carryKept = isHost ? lockstepHostCarryByPeer : null;
    lockstepHostCarryByPeer = {};
    if (isHost) {
        for (let [pid, list] of Object.entries(carryKept || {})) if (Array.isArray(list) && list.length) lockstepHostCarryByPeer[pid] = list.slice();
        for (let [pid, list] of Object.entries((snapshot && snapshot.lockstepCarry) || {})) {
            if (!Array.isArray(list) || !list.length) continue;
            let mine = lockstepHostCarryByPeer[pid] || (lockstepHostCarryByPeer[pid] = []);
            let ids = new Set(mine.map(a => a && a.netId).filter(Boolean));
            for (let a of list) if (a && !(a.netId && ids.has(a.netId))) { mine.push(cloneSnapshotValue(a)); if (a.netId) ids.add(a.netId); }
        }
    }
    lockstepHostLastOnTimeAt = {};
    lockstepHostLastPacketAt = {};
    lockstepHostLastPacketTick = {};
    lockstepGuestWaitRequest = null;
    lockstepHighestSentLocalTick = Math.max(snapTick - 1, Number.isFinite(preservedHighestSent) ? preservedHighestSent : -1);

    if (Array.isArray(snapshot.lockstepWindowPackets)) {
        for (let tickEntry of snapshot.lockstepWindowPackets) {
            let tick = Math.floor(Number(tickEntry && tickEntry.tick));
            if (!Number.isFinite(tick) || tick < snapTick) continue;
            let packets = Array.isArray(tickEntry && tickEntry.packets) ? tickEntry.packets : [];
            if (packets.length <= 0) continue;
            let packetMap = {};
            for (let packet of packets) {
                let restoredPacket = {
                    tick: Math.floor(Number(packet && packet.tick) || 0),
                    peerId: String((packet && packet.peerId) || ''),
                    teamId: Math.floor(Number(packet && packet.teamId) || 0),
                    actions: Array.isArray(packet && packet.actions) ? packet.actions.map(a => cloneSnapshotValue(a)) : [],
                    checksum: String((packet && packet.checksum) || '')
                };
                if (restoredPacket.tick !== tick || !restoredPacket.peerId) continue;
                if (typeof validateTickPacket === 'function' && !validateTickPacket(restoredPacket)) continue;
                packetMap[restoredPacket.peerId] = restoredPacket;
                if (!isHost && restoredPacket.peerId === String(myPeerId || '')) {
                    // The host holds this packet, so it is sent and final.
                    lockstepLocalPacketByTick[tick] = restoredPacket;
                    if (tick > lockstepHighestSentLocalTick) lockstepHighestSentLocalTick = tick;
                }
            }
            if (Object.keys(packetMap).length > 0) {
                lockstepHostPacketsByTick[tick] = { ...(lockstepHostPacketsByTick[tick] || {}), ...packetMap };
                if (isHost && myPeerId && packetMap[myPeerId]) lockstepLocalPacketByTick[tick] = packetMap[myPeerId];
            }
        }
    }

    if (Array.isArray(snapshot.lockstepWindowBundles)) {
        for (let bundle of snapshot.lockstepWindowBundles) {
            let restoredBundle = {
                tick: Math.floor(Number(bundle && bundle.tick) || 0),
                packets: Array.isArray(bundle && bundle.packets)
                    ? bundle.packets.map(packet => ({
                        tick: Math.floor(Number(packet && packet.tick) || 0),
                        peerId: String((packet && packet.peerId) || ''),
                        teamId: Math.floor(Number(packet && packet.teamId) || 0),
                        actions: Array.isArray(packet && packet.actions) ? packet.actions.map(a => cloneSnapshotValue(a)) : [],
                        checksum: String((packet && packet.checksum) || '')
                    }))
                    : [],
                combinedChecksum: String((bundle && bundle.combinedChecksum) || '')
            };
            if (bundle && bundle.flush) restoredBundle.flush = 1;
            if (bundle && bundle.dk > 1) restoredBundle.dk = Math.min(SIM_DK_MAX, bundle.dk | 0);
            if (!Number.isFinite(restoredBundle.tick) || restoredBundle.tick < snapTick) continue;
            if (typeof validateTickBundle === 'function' && !validateTickBundle(restoredBundle)) continue;
            lockstepBundleByTick[restoredBundle.tick] = restoredBundle;
        }
    }

    if (Array.isArray(snapshot.lockstepWindowCommittedTicks)) {
        for (let tick of snapshot.lockstepWindowCommittedTicks) {
            let restoredTick = Math.floor(Number(tick));
            if (!Number.isFinite(restoredTick) || restoredTick < snapTick) continue;
            lockstepCommittedByTick[restoredTick] = true;
        }
    }

    lockstepResyncResumeTick = snapTick;
    resyncNoteRestored(snapTick);
    // The simulation worker (if on) restores the same state.
    if (typeof simClientAfterSnapshotApplied === 'function') simClientAfterSnapshotApplied(snapshot);

    let st = document.getElementById('lobby-status');
    if (st && !isHost) {
        st.style.color = '#9f9';
    }
    return true;
}

// Guest: start (or join) the host's match from a START_GAME / START_SPECTATE
// message. The world is generated from the shared seed and settings, then
// overwritten by the host's snapshot. A mid-match join (`resyncSessionId`)
// stays paused until the host resumes everyone.
// (Each load's number: leaving the match, or a newer load, ends an older one
// at its next step. A decode finishing after the player had gone back to
// the menu started the old match again there.)
let _matchLoadGen = 0;
// This player's commands not known to have run (made: with their ids), and
// those held while joining (not made yet), taken out of the input. (Sent
// was not enough: one sent while the snapshot decoded and never delivered
// was lost for good, audit 2026-10-16, 27. The host leaves out the copies
// of those it had: main.js _hostCommandsOnce.)
// A host handing its match over (its simulation lost): its own commands in the bundles it sealed from the first tick
// its simulation did not complete, for its rejoin to send again (demoteSelfToGuest; audit row 117).
let _netSealedUnrun = null;
function netNoteSealedUnrunOwnCommands() {
    // (From the lost worker's last result: the page's tick counts ticks dispatched, not run.)
    const L = typeof _simClientLost !== 'undefined' ? _simClientLost : null;
    if (!L || !Number.isFinite(L.appliedTick)) { _netSealedUnrun = null; return; }
    const from = L.appliedTick + 1;
    const list = [], seen = new Set();
    for (const t of Object.keys(lockstepBundleByTick || {}).map(Number).filter(t => t >= from).sort((a, b) => a - b)) {
        const b = lockstepBundleByTick[t];
        for (const p of (b && Array.isArray(b.packets) ? b.packets : [])) {
            if (!p || String(p.peerId) !== String(myPeerId) || !Array.isArray(p.actions)) continue;
            for (const a of p.actions) if (a && a.netId && !seen.has(a.netId)) { seen.add(a.netId); list.push(a); }
        }
    }
    _netSealedUnrun = list.length ? { session: String(matchStartSessionId || ''), list } : null;
}
function _takeUnsentLocalActions() {
    // (Those whose tick ran here without them first: main.js
    // lockstepNoteUnconfirmed.)
    const final = typeof lockstepTakeUnconfirmed === 'function' ? lockstepTakeUnconfirmed() : [], held = [];
    for (const k of Object.keys(localInputBuffer || {}).map(Number).sort((a, b) => a - b)) {
        for (const a of localInputBuffer[k] || []) if (!lockstepCommandRan(a) && !_localCommandSealed(a, k)) final.push(a);
    }
    const g = resyncGuest;
    if (g && Array.isArray(g.heldFinal)) final.push(...g.heldFinal);
    if (_netSealedUnrun && _netSealedUnrun.session === String(matchStartSessionId || '')) final.push(..._netSealedUnrun.list);
    _netSealedUnrun = null;
    if (g && Array.isArray(g.heldActions)) held.push(...g.heldActions);
    return final.length || held.length ? { final, held } : null;
}
// Whether a sealed bundle of `tick` this peer has carries its command `a`
// (the host has it then: it ran there, or its bundle is sent again).
function _localCommandSealed(a, tick) {
    let id = a && a.netId;
    if (!id) return false;
    let b = lockstepBundleByTick[tick] || (lockstepPendingCommitByTick[tick] ? lockstepPendingBundleByTick[tick] : null);
    if (!b || !Array.isArray(b.packets)) return false;
    for (let p of b.packets) {
        if (!p || String(p.peerId) !== String(myPeerId) || !Array.isArray(p.actions)) continue;
        for (let x of p.actions) if (x && x.netId === id) return true;
    }
    return false;
}
// ...back into the input, after a reload of the match (the next ticks they
// may go in).
function _giveBackUnsentLocalActions(c) {
    if (!c) return;
    for (const a of c.final) requeueLocalAction(a);
    for (const a of c.held) queueAction(a);
}
// The commands a reload of the match took (_takeUnsentLocalActions) whose apply then threw: kept for the next
// one of the same match (the failed one's world reset had cleared them from the input; only a successful apply gave
// them back, and a held Hold never ran: audit row 125).
let _netCarriedAside = null;
function _netCarriedMerge(a, b) {
    if (!a) return b; if (!b) return a;
    const ids = new Set(), out = { final: [], held: [] };
    for (const k of ['final', 'held']) for (const x of [...a[k], ...b[k]]) { const id = x && x.netId; if (id && ids.has(id)) continue; if (id) ids.add(id); out[k].push(x); }
    return out;
}
async function applyIncomingMatchSyncPayload(data, role = 'playing', taken = null) {
    let now = performance.now();
    let loadGen = ++_matchLoadGen, loadEpoch = networkSessionEpoch;
    // (Also a start or join that is no longer current: its host changed, its
    // match ended or a newer join came while it decoded: _guestStartCurrent.)
    const stale = () => loadGen !== _matchLoadGen || loadEpoch !== networkSessionEpoch || (!!taken && !_guestStartCurrent(taken));
    let liveJoin = !!(data && Number.isFinite(data.joinTick));
    let midMatchJoin = !!(data && data.resyncSessionId) || liveJoin;
    // (Loading a join: the host hears so until it is applied, and does not
    // wait for this player's input meanwhile: _guestJoinLoadingBeat.)
    if (liveJoin && !isHost) _guestJoinLoadingBeat(loadGen, data.g, () => !stale());
    // (The match this peer plays, before: its unsent commands go on in the
    // same match's reload, see below.)
    let prevSession = gameStarted && isMultiplayer ? String(matchStartSessionId || '') : '';
    gameSeed = data.seed;
    matchStartSessionId = String((data && data.startSessionId) || matchStartSessionId || '');
    // (A new match's load: its round trips are not the link's, utils_net_quality.js netMatchInitReleased.)
    if (!midMatchJoin && typeof netNoteMatchLoading === 'function') netNoteMatchLoading();
    // (A join restores the whole match: recoveries older than it are late.)
    if (liveJoin && !isHost) _guestRecoveryFresh({ g: data.g });
    if (!isHost) {
        matchStartWaitingForReady = !midMatchJoin;
        setMatchLoadOverlay(true, midMatchJoin ? 'Joining Match' : 'Loading Match', 'Applying host state...');
    }
    let snapshotText = null;
    try {
        snapshotText = await netDecodeSnapshotPayload(data.snapshotPayload || (data.stateSnapshot ? { json: JSON.stringify(data.stateSnapshot) } : null));
    } catch (err) {
        logLockstepWarning('Could not decode match snapshot', { error: String(err && err.message || err) });
    }
    if (stale()) {
        // (A join dropped for a newer recovery the page already runs: its "Joining Match" cover, raised above, comes
        // off unless a newer load or recovery holds it: audit row 103.)
        if (liveJoin && !isHost && loadGen === _matchLoadGen && loadEpoch === networkSessionEpoch && gameStarted && !lockstepResyncPauseActive) setMatchLoadOverlay(false);
        return;
    }
    // (Applied once the decode is through and this load still current: a join that turned stale meanwhile (a newer
    // recovery restored) left its resets and the start's menu config (Max Population as picked, not as the match
    // runs it) on the running match, and the next recovery found the config differing: audit row 103.)
    waitingForRemoteSince = 0;
    lockstepLastHardResyncRequestAt = 0;
    lockstepHardResyncInFlightUntil = 0;
    lockstepPostSnapshotGraceUntilAt = now + getLockstepPostSnapshotGraceMs();
    lockstepSnapshotLastSentAtByPeer = {};
    lockstepResyncPauseActive = false;
    lockstepResyncSessionId = '';
    lockstepResyncPendingAckByPeer = {};
    lockstepResyncSnapshotCache = null;
    lockstepResyncResumeTick = -1;
    lockstepResyncRequestedAt = 0;
    lockstepDesyncDetected = false;
    lockstepExpectedStateHashByTick = {};
    lockstepLocalStateHashByTick = {};
    lockstepExpectedStateDigestByTick = {};
    lockstepLocalStateDigestByTick = {};
    removedFromMatchPeerIds = new Set();
    guestReconnectAttempt = 0;
    netHostUnreachable = false;
    if (guestReconnectTimer) {
        clearTimeout(guestReconnectTimer);
        guestReconnectTimer = null;
    }
    lobbyPlayers = normalizeIncomingLobbyPlayers(data.lobbyPlayers);
    matchStartLobbyPlayers = lobbyPlayers.map(p => ({ ...p }));
    _guestNoteStartPlayers(data);
    peerPresenceById = {};
    for (let lp of lobbyPlayers) peerPresenceById[lp.peerId] = true;
    peerPresenceById[myPeerId] = true;
    // This runs after the snapshot is decoded, so a roster broadcast may
    // already have arrived: keep it unless this message carries its own.
    if (data && data.roleByPeer && typeof data.roleByPeer === 'object') remoteRoleByPeerId = { ...data.roleByPeer };
    if (data && data.presenceByPeer && typeof data.presenceByPeer === 'object') remotePresenceByPeerId = { ...data.presenceByPeer };
    if (data && data.latencyByPeer && typeof data.latencyByPeer === 'object') remoteLatencyByPeerId = { ...data.latencyByPeer };
    if (myPeerId) {
        remoteRoleByPeerId[myPeerId] = role;
        remotePresenceByPeerId[myPeerId] = true;
    }
    let setup = computeTeamSetupFromLobby();
    // The match's teams as the host runs them. A late spectator's own colour
    // made a team of it here, a slot more than the snapshot's world has; its
    // world was made for that count and restored into the other.
    const hostTeams = Array.isArray(data.teams) ? data.teams.map(Number).filter(t => Number.isInteger(t) && t >= 0).sort((a, b) => a - b) : [];
    if (hostTeams.length) setup.activeTeamIds = hostTeams;
    activeTeamIds = setup.activeTeamIds;
    teamColorById = setup.teamColorById;
    localPlayerId = resolveLocalPlayerTeamId(setup);
    // (A spectator is none of the teams: it looks through the first's slot, as
    // a player slot beyond the teams does not exist.)
    if (hostTeams.length && !activeTeamIds.includes(localPlayerId)) localPlayerId = activeTeamIds[0];
    isMultiplayer = true;
    if (data.cfg) {
        // Kept: a guest that becomes the host (migration) sends it to the
        // players that join later. Without it a joiner made its grid at the
        // page's map size (80x80) and only then took the match's size from the
        // snapshot: its cells' columns read other tiles (areas, owners).
        if (typeof matchMenuKeep === 'function') matchMenuKeep();
        matchStartConfig = data.cfg;
        let cfgGridW = Math.min(MAP_SIZE_MAX, Math.max(8, Math.floor(Number(data.cfg.gridW) || 80)));
        let cfgGridH = Math.min(MAP_SIZE_MAX, Math.max(8, Math.floor(Number((data.cfg.gridH !== undefined ? data.cfg.gridH : data.cfg.gridW)) || cfgGridW)));
        GRID_W = cfgGridW;
        GRID_H = cfgGridH;
        WORLD_W = GRID_W * TILE; WORLD_H = GRID_H * TILE;
        RESOURCE_MINE_DENSITY = normalizeResourceMineDensity(data.cfg.mineDensity);
        GOLD_MINE_COUNT = data.cfg.goldCount;
        GOLD_MINE_MIN = data.cfg.goldMin;
        GOLD_MINE_MAX = data.cfg.goldMax;
        GOLD_MINE_AREA = data.cfg.goldArea;
        fullVisibility = !!data.cfg.fullVis;
        teamVisibilityHistory = !!data.cfg.teamHistory;
        gameMode = data.cfg.gameMode || 'destroy';
        CONFIG_MAX_POP = Math.max(1, Math.floor(data.cfg.maxPop || 200));
        // (The host's, 0 too: derived from the population, the same on every peer.)
        CONFIG_MAX_BUILDINGS = Math.max(0, Math.floor(Number(data.cfg.maxBuildings) || 0));
        STARTING_MONEY = Math.max(0, Math.floor(data.cfg.startingMoney || 2000));
        STARTING_ASTAR = Math.max(0, Number(data.cfg.startingAstar) || 9000);
        SHRINES_ENABLED = data.cfg.shrines === undefined ? true : !!data.cfg.shrines;
        MANUAL_STACKING_ENABLED = !!data.cfg.manualStacking;
        MAP_TYPE = data.cfg.mapType || 'random';
        VOID_DENSITY = normalizeVoidDensity(data.cfg.voidDensity);
        THING_STATS_RECALC_INTERVAL_SECONDS = Math.max(0.05, Math.min(600, Number(data.cfg.thingStatsRecalcIntervalSeconds) || THING_STATS_RECALC_INTERVAL_SECONDS));
        UNIT_EFFECTIVE_STATS_RECALC_TICKS = Math.max(1, Math.min(240, Math.floor(Number(data.cfg.unitEffectiveStatsRecalcTicks) || UNIT_EFFECTIVE_STATS_RECALC_TICKS)));
        ASTAR_ITER_BUDGET_PER_PLAYER_TICK = Math.max(256, Math.min(500000, Math.floor(Number(data.cfg.astarIterBudgetPerPlayerTick) || ASTAR_ITER_BUDGET_PER_PLAYER_TICK)));
        WORKER_AI_TICK_DELAY = Math.max(1, Math.min(60, Math.floor(Number(data.cfg.workerAiTickDelay) || WORKER_AI_TICK_DELAY)));

        RESEARCH_COST_EXP = Math.max(1, Number(data.cfg.researchCostExp) || 1.85);
        RESEARCH_WORK_EXP = Math.max(1, Number(data.cfg.researchWorkExp) || 1.7);
        RESEARCH_WORK_BASE = Math.max(1, Math.floor(Number(data.cfg.researchWorkBase) || 110));
        MAX_THING_LEVEL = Math.max(1, Math.floor(Number(data.cfg.maxThingLevel) || 20));
        MAX_RESEARCH_LEVEL = Math.max(1, Math.floor(Number(data.cfg.maxResearchLevel) || 10));
        startingResourcesConfig = normalizeStartingResourcesConfig(data.cfg.startingResources || makeDefaultStartingResourcesConfig());
        if (data.cfg.editableConfig && typeof data.cfg.editableConfig === 'object') {
            try {
                applyEditableRuntimeConfigObject(data.cfg.editableConfig, { fromTransport: true });
            } catch {
                // Fall back to standard cfg fields if advanced payload is malformed.
            }
        }
        // Timing last: the editable config carries the host's menu values,
        // while these are what the host actually runs with.
        applyTimingConfig(parseInt(data.cfg.tickRate), parseInt(data.cfg.pipelineDelay));
        lockstepStrictDebugMode = !!data.cfg.exactLockstep;
        // (The host's simulation rule switches: netSimRulesOfPage.)
        netSimRulesApply(data.cfg.simRules);
        // (The AI's teams are no lobby player's.)
        ({ activeTeamIds, teamColorById } = withAiTeams({ activeTeamIds, teamColorById }));
    }

    let _savedSessionId = matchStartSessionId;
    // Bundles that arrived while this was decoding are still needed.
    let earlyBundles = liveJoin ? { ...lockstepPendingBundleByTick } : null;
    let earlyCommits = liveJoin ? { ...lockstepPendingCommitByTick } : null;
    initAudio();
    await prepareMatchStart((liveJoin || midMatchJoin) && !!prevSession && prevSession === String(_savedSessionId || ''));
    if (stale()) return;
    // A reload of the match this peer plays: its commands not sent yet (with
    // their ids), and those held while joining, go on after it; startGame()
    // clears both (one queued while the snapshot decoded was lost).
    let carried = midMatchJoin && prevSession && prevSession === String(_savedSessionId || '') ? _takeUnsentLocalActions() : null;
    // (And those an earlier apply of this match took and then failed: row 125.)
    if (midMatchJoin && _netCarriedAside && _netCarriedAside.session === String(_savedSessionId || '')) carried = _netCarriedMerge(_netCarriedAside.c, carried);
    _netCarriedAside = null;
    // (Until this apply has them in place: kept aside should it throw.)
    if (carried) _netCarriedAside = { session: String(_savedSessionId || ''), c: carried };
    // (The snapshot brings every entity: none made here.)
    startGameSkipStarters = !!snapshotText;
    try { startGame(); } finally { startGameSkipStarters = false; }
    matchStartSessionId = _savedSessionId;
    if (midMatchJoin) matchStartWaitingForReady = false;
    // (A match start: waiting for the host's ALL_READY again, as set above: startGame() (resetWorldState) cleared it,
    // and the start's loading beat stopped while the worker still loaded: the host dropped a loading player after
    // MATCH_START_SILENT_MS. The host sets its own after startGame the same way.)
    else if (!liveJoin && !isHost) matchStartWaitingForReady = true;

    let applyStart = performance.now();
    // A match start (not a join into a running one) with the simulation
    // worker: the page restores the state without units, the worker loads
    // the same text now; this peer is ready once it has (sendReady below).
    let guestWorker = !!snapshotText && !liveJoin && !midMatchJoin && typeof simClientWillTakeMatch === 'function' && simClientWillTakeMatch();
    if (snapshotText) {
        const guestDecode = () => {
            let parsed = snapParse(snapshotText);
            if (guestWorker) simClientStripUnits(parsed.state);
            return applyAuthoritativeStateSnapshot(parsed);
        };
        // (A snapshot the decoder refuses is none: asked for again below.)
        if (!(guestWorker && simClientStartMatch(snapshotText, guestDecode))) { guestWorker = false; if (!guestDecode()) snapshotText = null; }
        // (A join into a running match: its worker starts from the host's text, not the page's: simClientNoteJoinText.)
        if ((liveJoin || midMatchJoin) && typeof simClientNoteJoinText === 'function') simClientNoteJoinText(snapshotText);
        netCounters.snapshotApplyMs = performance.now() - applyStart;
        netCounters.snapshotBytes = netSnapshotPayloadBytes(data.snapshotPayload);
        netCounters.lastSnapshotAt = performance.now();
        // (The host's state at this tick: this page's checkpoint, utils_checkpoint.js.)
        if (snapshotText && typeof netCheckpointNote === 'function') netCheckpointNote(matchStartSessionId, currentTick, snapshotText);
    } else {
        logLockstepWarning('Match start carried no snapshot; requesting one', {});
    }
    // (Applied: every path below gives the carried commands back or holds them.)
    _netCarriedAside = null;
    // After startGame(), which fixes the match visibility for the simulation.
    if (role === 'spectating') { fullVisibility = true; enterSpectateMode('postgame'); }

    let hostConn = netGetHostConnection();
    if (liveJoin || midMatchJoin) _matchInit.released = true; // Existing match: its startup barrier already ran.
    if (liveJoin) {
        _guestJoinLoadingBeat(-1);
        for (let k in earlyBundles) if (+k >= currentTick && !lockstepBundleByTick[k]) lockstepPendingBundleByTick[k] = earlyBundles[k];
        for (let k in earlyCommits) if (+k >= currentTick && !lockstepCommittedByTick[k]) lockstepPendingCommitByTick[k] = earlyCommits[k];
        setMatchLoadOverlay(false);
        // (Named as failed: the host sends another at once, not after its silence check: resyncHostJoinInFlight.)
        if (!snapshotText) { netGuestFailedJoin = Math.floor(Number(data.g)); requestHardLockstepResync(currentTick, 'join without snapshot'); _giveBackUnsentLocalActions(carried); return; }
        netGuestFailedJoin = -1;
        // (The host's final state: this world is the host's end.)
        if (gameOver) _guestFinalFromHost = String(matchStartSessionId || '');
        // (Its worker takes a join's text at the first tick (main.js runOneTick); after the end none runs: the worker
        // kept no world, and the page, whose units come from the worker's frames, showed the end without units. Found
        // validating audit row 104.)
        if (gameOver && typeof simClientEnabled !== 'undefined' && simClientEnabled && !simClientActive() && !_simClientStartedThisMatch) {
            _simClientStartedThisMatch = true;
            simClientStartMatch(simClientTakeJoinText());
        }
        resyncGuestJoined(currentTick, data.g);
        // (Held until the host counts us in, as commands issued now are.)
        if (carried) { resyncGuest.heldFinal = carried.final; for (let a of carried.held) resyncGuestHoldAction(a); }
        return;
    }
    if (midMatchJoin) {
        // Wait paused for the host to resume everyone after this resync.
        let sid = String(data.resyncSessionId || '');
        // (Its recovery's number: older ones' messages change nothing now.)
        _guestRecoveryFresh({ g: data.resyncGen });
        lockstepResyncPauseActive = true;
        lockstepResyncSessionId = sid;
        lockstepReceivedResyncSessionId = sid;
        lockstepAppliedResyncSessionId = '';
        lockstepResyncRequestedAt = performance.now();
        setMatchLoadOverlay(false);
        _giveBackUnsentLocalActions(carried);
        if (!snapshotText) { requestHardLockstepResync(currentTick, 'join without snapshot'); return; }
        // Acknowledged once restored where it is simulated (the worker).
        let restored = typeof simClientRestoreDone === 'function' ? await simClientRestoreDone() : true;
        if (stale() || lockstepReceivedResyncSessionId !== sid) return;
        if (!restored) { lockstepResyncRequestedAt = 0; requestHardLockstepResync(currentTick, 'join not restored'); return; }
        lockstepAppliedResyncSessionId = sid;
        hostConn = netGetHostConnection();
        if (hostConn) {
            try { hostConn.send({ type: 'MATCH_STATE_SNAPSHOT_APPLIED', sessionId: sid, tick: currentTick }); } catch { }
        }
        if (lockstepPendingResumeSessionId && lockstepPendingResumeSessionId === sid) _guestResumeAfterResync(sid);
        return;
    }

    if (!snapshotText) requestHardLockstepResync(currentTick, 'start without snapshot');
    // Ready once this peer's simulation has the world (its worker loaded
    // it), not when the page has the state: the countdown then starts a
    // match every peer can tick at once.
    const sessionAtStart = matchStartSessionId;
    const sendReady = () => {
        if (matchStartSessionId !== sessionAtStart) return;
        if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) {
            setMatchLoadOverlay(true, 'Loading Match', 'Loading units and world into the simulation\u2026');
            setTimeout(sendReady, 100);
            return;
        }
        if (matchStartWaitingForReady) setMatchLoadOverlay(true, 'Waiting for Players', 'Loaded! Waiting for other players\u2026');
        const readyMsg = {
            type: 'START_GAME_READY',
            startSessionId: matchStartSessionId,
            teamId: ownTeamId(),
            role: normalizeMatchRole(role, 'playing')
        };
        // (Said again by the start's beat until the match runs: sent once, a lost one left this loaded player
        // "loading" to the host, dropped at its deadline (audit row 88); a host by migration never had it, row 86.)
        _guestStartReady = { sid: String(matchStartSessionId || ''), msg: readyMsg };
        let conn = netGetHostConnection();
        if (conn) {
            try { conn.send(readyMsg); } catch { }
        }
    };
    sendReady();
}

// Guest: leave the resync pause once the host says everyone is restored.
// Guest: the recovery sessions it resumed from (the last few): a pause of one
// of them that comes after its resume (reordered, or resent) is old, and
// paused a recovered guest again until its 8 s timeout (audit 2026-10-15,
// 17).
const _guestResyncDone = [];
function _guestResyncDoneHas(sessionId) { return !!sessionId && _guestResyncDone.includes(sessionId); }
// Guest: the newest recovery number (g, _hostNextResyncGen) seen from this
// host in this match. A message of an older recovery is late (reordered,
// resent) and changes nothing; a new host, or a new match, counts anew.
let _guestRecovery = { host: '', match: '', gen: 0 };
function _guestRecoveryFresh(data) {
    let host = String(wsHostId || ''), match = String(matchStartSessionId || '');
    let gen = Math.max(0, Math.floor(Number(data && data.g) || 0));
    if (_guestRecovery.host !== host || _guestRecovery.match !== match) _guestRecovery = { host, match, gen: 0 };
    if (gen < _guestRecovery.gen) { netCounters.staleRecoveryDropped = (netCounters.staleRecoveryDropped | 0) + 1; return false; }
    _guestRecovery.gen = gen;
    return true;
}
// Guest: matches the host has moved past, as far as this guest knows (their
// lobby return came, or another match's start). A start or join of one of
// them is late, however it came (reordered, resent): a join of the last
// match replayed after a rematch's start loaded that old match and its id,
// the rematch's ticks were then another match's (guest stuck at tick 11, the
// host at 36: audit 2026-10-17, 42).
const _guestEndedMatches = [];
function _guestNoteMatchEnded(id) {
    id = String(id || '');
    if (!id || _guestEndedMatches.includes(id)) return;
    _guestEndedMatches.push(id);
    if (_guestEndedMatches.length > 32) _guestEndedMatches.shift();
}
function _guestMatchEnded(id) { return !!id && _guestEndedMatches.includes(String(id)); }
// ...and from a start (prepare or START_GAME) of another match on, the
// current one is past.
function _guestNoteMatchStarting(id) {
    id = String(id || '');
    let cur = String(matchStartSessionId || '');
    if (id && cur && cur !== id) _guestNoteMatchEnded(cur);
}
// Guest: the newest live join taken from this host in this match (its
// number g, from the recoveries' count: _hostNextResyncGen). A join no newer
// than it, or older than a recovery seen since, is a copy or late.
let _guestJoinTaken = { host: '', match: '', gen: 0 };
// Whether to take a START_GAME / START_SPECTATE (a start, or a live join);
// a join taken is noted (its copies are late from now). Returns what it is
// of, for _guestStartCurrent after the awaits, or null.
function _guestTakeStart(data) {
    let match = String((data && data.startSessionId) || ''), host = String(wsHostId || '');
    let late = () => { netCounters.staleJoinsDropped = (netCounters.staleJoinsDropped | 0) + 1; return null; };
    if (_guestMatchEnded(match)) return late();
    // (A start this page took already: a copy (a duplicate, a resend after its beat) is not applied again. A running
    // guest went back to tick 0 and caught up from there: audit row 128. Its own apply's retries do not come here.)
    if (!(data && Number.isFinite(data.joinTick)) && match && _guestStartTakenSessionId === match) return late();
    if (!(data && Number.isFinite(data.joinTick))) return { host, match, gen: -1 };
    let gen = Math.max(0, Math.floor(Number(data.g) || 0));
    let t = _guestJoinTaken, r = _guestRecovery;
    if (t.host === host && t.match === match && gen <= t.gen) return late();
    if (r.host === host && r.match === match && gen < r.gen) return late();
    _guestJoinTaken = { host, match, gen };
    return { host, match, gen };
}
// Starts in the order the host made them (n: its start number, START_GAME_PREPARE and START_GAME): an older one
// after a newer one is late (audit row 116). Per host page (another host's numbers are its own clock's).
let _hostStartSeq = 0;
let _guestStartSeq = { host: '', n: 0 };
function _guestStartSeqFresh(data) {
    const n = Math.floor(Number(data && data.n) || 0), host = String(wsHostId || '');
    if (!n) return true;
    if (_guestStartSeq.host === host && n < _guestStartSeq.n) { netCounters.staleJoinsDropped = (netCounters.staleJoinsDropped | 0) + 1; return false; }
    _guestStartSeq = { host, n };
    return true;
}
// ...and whether it still is, after an await: the same host, its match not
// past, no newer join taken, no newer recovery seen (a match-wide one restored while this join decoded: the join's
// older state replaced it, audit row 103).
function _guestStartCurrent(s) {
    if (!s || String(wsHostId || '') !== s.host || _guestMatchEnded(s.match)) return false;
    let t = _guestJoinTaken, r = _guestRecovery;
    if (s.gen >= 0 && r.host === s.host && r.match === s.match && r.gen > s.gen) return false;
    return s.gen < 0 || (t.host === s.host && t.match === s.match && t.gen === s.gen);
}
// ...and whether that recovery is still the newest (after an await).
function _guestRecoveryCurrent(host, match, gen) {
    return String(wsHostId || '') === host && String(matchStartSessionId || '') === match
        && _guestRecovery.host === host && _guestRecovery.match === match && _guestRecovery.gen <= gen;
}
// Guest: a recovery's resume. It ends that recovery alone, once its snapshot
// is restored here (an old resume ended a newer recovery's pause; one
// before the restore resumed from a state the host does not have): until
// then it waits (lockstepPendingResumeSessionId).
function _guestTakeResume(sessionId) {
    if (sessionId && lockstepAppliedResyncSessionId !== sessionId) {
        if (!_guestResyncDoneHas(sessionId)) lockstepPendingResumeSessionId = sessionId;
        return;
    }
    if (sessionId && lockstepResyncPauseActive && lockstepResyncSessionId && lockstepResyncSessionId !== sessionId) return;
    _guestResumeAfterResync(sessionId);
}
function _guestResumeAfterResync(sessionId) {
    if (sessionId && !_guestResyncDone.includes(sessionId)) { _guestResyncDone.push(sessionId); if (_guestResyncDone.length > 32) _guestResyncDone.shift(); }
    lockstepPendingResumeSessionId = '';
    lockstepResyncPauseActive = false;
    lockstepResyncSessionId = '';
    lockstepResyncRequestedAt = 0;
    waitingForRemoteSince = 0;
    lockstepHardResyncInFlightUntil = 0;
    lockstepDesyncDetected = false;
    // Push our pending packets right away; the host is waiting for them.
    if (gameStarted) sendLocalTickPacketWindow(currentTick, true);
}

function updateSpectateButtonVisibility() {
    let btn = document.getElementById('btn-spectate-online');
    if (!btn) return;
    // (Not for a player of the running match: the host brings it back as one (hostRejoinRole), and it resigns the
    // usual way if it wants out.)
    let visible = !duplicateUidBlocked && !isHost && !gameStarted && !!remoteMatchRunning && remoteRoleByPeerId[myPeerId] !== 'playing';
    btn.style.display = visible ? 'inline-block' : 'none';
    btn.disabled = !visible;
}

function requestSpectateCurrentMatch() {
    if (duplicateUidBlocked) return;
    let hostConn = netGetHostConnection();
    if (isHost || gameStarted || !hostConn || pendingJoinAsSpectator) return;
    pendingJoinAsSpectator = true;
    try { hostConn.send({ type: 'REQUEST_SPECTATE' }); } catch { }
    _setLobbyStatus('Requesting to spectate the running match...', '#4af');
    let btn = document.getElementById('btn-spectate-online');
    if (btn) btn.disabled = true;
    setTimeout(() => {
        if (!pendingJoinAsSpectator || gameStarted) return;
        pendingJoinAsSpectator = false;
        _setLobbyStatus('The host did not answer the spectate request. Try again.', '#fa4');
        updateSpectateButtonVisibility();
    }, 15000);
}

// Teams by colour. Once a start is pressed, a match player's team is the
// colour it had then (the start roster, matchStartLobbyPlayers), whatever
// its lobby entry says later: a colour change that reached the host while
// it prepared the start gave the player another team on the host than the
// one it started as, and the host made its commands another team's (they
// did nothing; audit 2026-10-16, 37). Others in the lobby (spectators,
// visitors) keep their colours and make no team then.
function computeTeamSetupFromLobby() {
    const frozen = (gameStarted || _hostMatchStarting) && Array.isArray(matchStartLobbyPlayers) && matchStartLobbyPlayers.length > 0;
    if (!frozen) return computeTeamSetupFromPlayers(lobbyPlayers);
    const setup = computeTeamSetupFromPlayers(matchStartLobbyPlayers);
    for (let lp of lobbyPlayers) {
        if (!lp || !lp.peerId || setup.teamByPeer[lp.peerId] !== undefined) continue;
        let teamId = TEAM_PRESET_COLORS.indexOf(normalizeLobbyColor(lp.color));
        setup.teamByPeer[lp.peerId] = teamId < 0 ? 0 : teamId;
    }
    return gameStarted ? withAiTeams(setup) : setup;
}
function computeTeamSetupFromPlayers(players) {
    let teamByPeer = {};
    let activeSet = new Set();
    let colorByTeam = {};
    for (let lp of players || []) {
        if (!lp) continue;
        let color = normalizeLobbyColor(lp.color);
        let teamId = TEAM_PRESET_COLORS.indexOf(color);
        if (teamId < 0) teamId = 0;
        teamByPeer[lp.peerId] = teamId;
        activeSet.add(teamId);
        colorByTeam[teamId] = color;
    }
    let active = Array.from(activeSet).sort((a, b) => a - b);
    if (active.length === 0) active = [0, 1];
    return { teamByPeer, activeTeamIds: active, teamColorById: colorByTeam };
}
// Host: from Start pressed until the match runs (or the start fails, or the
// lobby is back): teams are fixed (LOBBY_UPDATE_SELF takes no colour).
let _hostMatchStarting = false;
// Host: the peers that started the match as players (followed to a new peer
// id when they rejoin): a rematch's players. (matchStartLobbyPlayers also
// takes in those who join later: spectators, visitors.)
let _matchStartPlayerIds = new Set();

function resolveLocalPlayerTeamId(setup) {
    if (setup && setup.teamByPeer && myPeerId && setup.teamByPeer[myPeerId] !== undefined) {
        return setup.teamByPeer[myPeerId];
    }
    let uid = String(localPersistentPeerId || '').trim();
    if (uid) {
        let match = (lobbyPlayers || []).find(p => p && String(p.uid || '').trim() === uid);
        if (match && setup && setup.teamByPeer && setup.teamByPeer[match.peerId] !== undefined) {
            if (myPeerId) setup.teamByPeer[myPeerId] = setup.teamByPeer[match.peerId];
            return setup.teamByPeer[match.peerId];
        }
    }
    if (setup && Array.isArray(setup.activeTeamIds)) {
        let prevLocalTeam = Math.floor(Number(ownTeamId()));
        if (setup.activeTeamIds.includes(prevLocalTeam)) return prevLocalTeam;
    }
    return (setup && Array.isArray(setup.activeTeamIds) && setup.activeTeamIds.length > 0)
        ? setup.activeTeamIds[0]
        : 0;
}

function dedupeLobbyPlayers() {
    if (!Array.isArray(lobbyPlayers) || lobbyPlayers.length <= 1) return;
    let seen = new Set();
    let out = [];
    for (let i = lobbyPlayers.length - 1; i >= 0; i--) {
        let lp = lobbyPlayers[i];
        if (!lp || !lp.peerId) continue;
        let pid = canonicalPeerId(lp.peerId);
        if (seen.has(pid)) continue;
        seen.add(pid);
        out.push({ peerId: pid, name: String(lp.name || '').slice(0, 24), color: normalizeLobbyColor(lp.color), uid: String(lp.uid || '') });
    }
    lobbyPlayers = out.reverse();
}

function getPeerConnectionState(peerId) {
    if (!peerId || peerId === myPeerId) return true;
    if (!isHost && remotePresenceByPeerId && remotePresenceByPeerId[peerId] !== undefined) return remotePresenceByPeerId[peerId] !== false;
    if (peerPresenceById[peerId] !== undefined) return peerPresenceById[peerId] !== false;
    return connections.some(c => c && c.peer === peerId);
}

function getPeerMatchState(peerId, setup = null) {
    if (!gameStarted) return 'playing';
    let st = setup || computeTeamSetupFromLobby();
    let teamId = st.teamByPeer[peerId];

    if (isPeerExplicitlyRemoved(peerId)) return 'removed';

    if (peerId === myPeerId) {
        if (localDefeated || spectateMode !== 'none' || resignedTeams.has(ownTeamId())) return 'spectator';
        return 'playing';
    }

    if (Number.isFinite(teamId) && resignedTeams.has(teamId)) return 'spectator';

    if (!isHost) {
        let remoteRole = normalizeMatchRole(remoteRoleByPeerId[peerId], '');
        if (remoteRole === 'spectating') return 'spectator';
        if (!getPeerConnectionState(peerId)) return 'left';
        if (remoteRole === 'playing') return 'playing';
    }

    if (!getPeerConnectionState(peerId)) return 'left';
    return 'playing';
}

function bindInfoPanelPlayerStatusControls(panel) {
    if (!panel) return;

    panel.querySelectorAll('.info-section-toggle').forEach(btn => {
        bindInstantPress(btn, () => {
            let sectionKey = btn.getAttribute('data-section-key') || '';
            if (!sectionKey) return;
            _toggleInfoSectionCollapsed(sectionKey);
            updateInfoPanel();
        });
    });

    panel.querySelectorAll('.info-energy-delta-window-btn').forEach(btn => {
        bindInstantPress(btn, () => {
            let metric = btn.getAttribute('data-metric') || '';
            if (!metric) return;
            cycleEnergyDeltaWindowSeconds(metric);
            updateInfoPanel();
        });
    });

    panel.querySelectorAll('.info-astar-window-btn').forEach(btn => {
        bindInstantPress(btn, () => {
            let metric = btn.getAttribute('data-metric') || '';
            if (!metric) return;
            cycleAstarWindowSeconds(metric);
            updateInfoPanel();
        });
    });

    panel.querySelectorAll('.info-player-status-select-btn').forEach(btn => {
        bindInstantPress(btn, ev => {
            let domain = String(btn.getAttribute('data-domain') || '');
            let filter = String(btn.getAttribute('data-filter') || 'total');
            let mode = String(btn.getAttribute('data-mode') || 'all');
            if (!domain) return;
            selectInfoPanelPlayerRoster(domain, filter, mode, localPlayerId, !!(ev && (ev.shiftKey || ev.ctrlKey || ev.metaKey)), true);
        });
    });

    let pingToggle = panel.querySelector('#info-toggle-show-ping');
    if (pingToggle) {
        pingToggle.onchange = () => {
            infoPanelShowPing = !!pingToggle.checked;
            updateInfoPanel();
        };
    }

    let removeToggle = panel.querySelector('#info-toggle-show-remove');
    if (removeToggle) {
        removeToggle.onchange = () => {
            infoPanelShowHostRemoveButtons = !!removeToggle.checked;
            updateInfoPanel();
        };
    }

    panel.querySelectorAll('.host-remove-player-btn').forEach(btn => {
        btn.onclick = () => {
            let peerId = btn.getAttribute('data-peer-id') || '';
            if (!peerId) return;
            let lp = lobbyPlayers.find(p => p.peerId === peerId);
            let name = lp ? (lp.name || defaultLobbyName(peerId)) : defaultLobbyName(peerId);
            if (!window.confirm(`Remove ${name} from the active match?`)) return;
            hostRemovePlayerFromMatch(peerId);
        };
    });
}

function buildInfoPanelPlayerStatusHtml() {
    if (!gameStarted) return '';

    let baseHtml = buildInfoPanelEnergyDeltaHtml(localPlayerId)
        + buildInfoPanelAstarBudgetHtml(localPlayerId)
        + buildInfoPanelIdleWorkersHtml(localPlayerId);
    if (!isMultiplayer || !Array.isArray(lobbyPlayers) || lobbyPlayers.length === 0) return baseHtml;

    let setup = computeTeamSetupFromLobby();
    let rows = '';
    let showHostRemoveToggle = isHost && gameStarted;
    let controls = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 5px 0;color:#9aa;font-size:10px;">`;
    controls += `<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input id="info-toggle-show-ping" type="checkbox" ${infoPanelShowPing ? 'checked' : ''} /> Ping</label>`;
    if (showHostRemoveToggle) {
        controls += `<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input id="info-toggle-show-remove" type="checkbox" ${infoPanelShowHostRemoveButtons ? 'checked' : ''} /> Remove Buttons</label>`;
    }
    controls += `</div>`;

    for (let lp of lobbyPlayers) {
        let teamId = setup.teamByPeer[lp.peerId];
        let teamColor = Number.isFinite(teamId) ? (teamColorById[teamId] || PLAYER_COLORS[teamId] || '#888') : '#888';
        let state = getPeerMatchState(lp.peerId, setup);
        let stateLabel = state === 'spectator' ? 'Spectator' : (state === 'left' ? 'Disconnected' : (state === 'removed' ? 'Removed' : 'Playing'));
        let stateColor = state === 'spectator' ? '#fc8' : (state === 'left' ? '#f88' : (state === 'removed' ? '#f66' : '#9f9'));
        let latencyLabel = getPeerLatencyLabel(lp.peerId);
        let removeBtn = '';
        if (isHost && gameStarted && infoPanelShowHostRemoveButtons && lp.peerId !== myPeerId && !isPeerExplicitlyRemoved(lp.peerId)) {
            removeBtn = `<button class="host-remove-player-btn" data-peer-id="${_escapeHtml(lp.peerId)}" style="cursor:pointer;background:#2a1111;color:#f88;border:1px solid #744;border-radius:3px;font-size:10px;padding:2px 6px">Remove</button>`;
        }
        rows += `<div class="info-row" style="align-items:center;gap:6px">
                    <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${teamColor};border:1px solid #444;flex:0 0 auto"></span>
                    <span class="info-label" style="color:#ddd;flex:1 1 48px;min-width:48px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${_escapeHtml(lp.name || defaultLobbyName(lp.peerId))}">${_escapeHtml(lp.name || defaultLobbyName(lp.peerId))}</span>
                    ${infoPanelShowPing ? `<span class="info-value" style="flex:0 0 auto;color:#8cf;text-align:right;min-width:56px" title="Round trip time">${latencyLabel}</span>` : ''}
                    <span class="info-value" style="flex:0 0 auto;color:${stateColor};text-align:right">${stateLabel}</span>
                    ${removeBtn}
                </div>`;
    }

    return `${baseHtml}<div class="info-title">Online Players</div>${controls}${rows}${buildNetworkInfoPanelHtml()}`;
}

// What command delay the next match will likely have, from the players'
// pings (the host's view; guests see the host's figures).
function lobbyExpectedCommandDelayMs() {
    let worst = 0, known = 0;
    for (let lp of (lobbyPlayers || [])) {
        if (!lp || !lp.peerId || lp.peerId === (isHost ? myPeerId : wsHostId)) continue;
        let ms = getPeerLatencyMs(lp.peerId);
        if (!Number.isFinite(ms)) continue;
        known++;
        worst = Math.max(worst, ms);
    }
    if (known === 0) return null;
    let tickMs = 1000 / Math.max(1, Number(TICK_RATE) || 20);
    let ticks = Math.max(1, Math.ceil((worst * 1.2 + 1000 / 60 + 10) / tickMs)) + 1;
    return { ms: Math.round(ticks * tickMs), worst: Math.round(worst) };
}

function renderLobbyNetEstimate() {
    let el = document.getElementById('lobby-net-estimate');
    if (!el) return;
    let est = lobbyExpectedCommandDelayMs();
    el.textContent = est
        ? `Expected command delay ≈ ${est.ms} ms for everyone (worst ping ${est.worst} ms).`
        : '';
}

const TEAM_COLOR_NAMES = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Cyan', 'Pink']; // (as TEAM_PRESET_COLORS)
function renderOnlineLobby() {
    renderLobbyNetEstimate();
    dedupeLobbyPlayers();
    let list = document.getElementById('lobby-players');
    if (!list) return;
    let rows = '';
    // (Alone, nothing online: the player and the AIs.)
    const room = lobbyUiMode === 'room';
    for (let lp of room ? [{ peerId: '', name: localPreferredName, color: TEAM_PRESET_COLORS[0] }] : lobbyPlayers) {
        let isSelf = room || lp.peerId === myPeerId;
        let teamId = TEAM_PRESET_COLORS.indexOf(normalizeLobbyColor(lp.color));
        // (The team is its colour: shown, and for one's own a row of them to pick from.)
        const color = normalizeLobbyColor(lp.color), name = TEAM_COLOR_NAMES[teamId] || 'No';
        const team = isSelf && !room ? `<div class="lobby-colors" role="radiogroup" aria-label="Your team">${TEAM_PRESET_COLORS.map((c, i) => `<button type="button" class="lobby-color" role="radio" aria-checked="${c === color}" data-color="${c}" style="--c:${c}" title="${TEAM_COLOR_NAMES[i]} team" aria-label="${TEAM_COLOR_NAMES[i]} team"></button>`).join('')}</div>`
            : `<span class="lobby-color is-shown" style="--c:${color}" title="${name} team" role="img" aria-label="${name} team"></span>`;
        let latencyLabel = room ? 'You' : getPeerLatencyLabel(lp.peerId);
        rows += `<div style="display:flex;align-items:center;gap:8px;border:1px solid #2b2b2b;background:#141414;padding:6px;border-radius:4px;">
                    ${team}
                    <div style="color:#8cf;font-size:11px;min-width:54px;text-align:right">${latencyLabel}</div>
                    <input class="lobby-name-input" data-peer="${lp.peerId}" value="${_escapeHtml(lp.name || '')}" ${isSelf ? '' : 'disabled'} style="flex:1;min-width:110px;background:#111;color:${isSelf ? '#fff' : '#888'};border:1px solid #444;border-radius:3px;padding:3px 6px" />
                </div>`;
    }
    list.innerHTML = rows || '<div style="color:#777">No players yet.</div>';

    list.querySelectorAll('.lobby-name-input').forEach(inp => {
        inp.onchange = () => {
            if (room) { inp.value = setLocalPreferredName(inp.value.trim().slice(0, 24) || localPreferredName); return; }
            if (inp.dataset.peer !== myPeerId) return;
            let me = lobbyPlayers.find(p => p.peerId === myPeerId);
            if (!me) return;
            me.name = setLocalPreferredName((inp.value || '').trim().slice(0, 24) || defaultLobbyName(myPeerId));
            if (isHost) {
                broadcastLobbyState();
                renderOnlineLobby();
            } else if (connections[0]) {
                connections[0].send({ type: 'LOBBY_UPDATE_SELF', name: me.name, color: me.color });
            }
        };
    });

    list.querySelectorAll('.lobby-colors .lobby-color').forEach(btn => {
        btn.onclick = () => {
            let me = lobbyPlayers.find(p => p.peerId === myPeerId);
            if (!me || normalizeLobbyColor(me.color) === btn.dataset.color) return;
            me.color = normalizeLobbyColor(btn.dataset.color);
            // (Shown at once; a guest's by the host's answer again.)
            btn.blur();
            if (isHost) broadcastLobbyState();
            else if (connections[0]) connections[0].send({ type: 'LOBBY_UPDATE_SELF', name: me.name, color: me.color });
            renderOnlineLobby();
        };
    });
    lobbyRulesRender();

    let setup = computeTeamSetupFromLobby();
    let status = document.getElementById('lobby-status');
    if (room) _setLobbyStatus(lobbyAis.length ? `${lobbyLocals.length ? lobbyLocals.length + 1 + ' players' : 'You'} against ${lobbyAis.length} AI${lobbyAis.length > 1 ? 's' : ''}` : lobbyLocals.length ? `${lobbyLocals.length + 1} players at this device` : 'Add AIs, invite players, or play alone');
    else if (status && status.textContent.indexOf('Starting') === -1 && status.textContent.indexOf('Connecting') === -1 && status.textContent.indexOf('Creating') === -1) {
        // (computeTeamSetupFromLobby counts two teams with nobody there.)
        status.textContent = `${lobbyPlayers.length} player(s), ${setup.activeTeamIds.length + (gameStarted ? 0 : lobbyAis.length + lobbyLocalsShown().length)} team(s)`;
    }
    updateSpectateButtonVisibility();

    let startBtn = document.getElementById('btn-start-online');
    if (startBtn) {
        startBtn.style.display = isHost || room ? 'inline-block' : 'none';
        startBtn.disabled = !room && (!isHost || (!lobbyAis.length && !lobbyLocals.length && (lobbyPlayers.length < 2 || setup.activeTeamIds.length < 2)));
    }
}

let _lobbyPingTimer = null;
let _lastLobbyLatencyRenderAt = 0;

// Refresh the lobby's ping column, but not while the player edits a field
// in the list (rebuilding it would drop their typing).
function _refreshLobbyLatencyLabels() {
    let now = performance.now();
    if ((now - _lastLobbyLatencyRenderAt) < 1000) return;
    let list = document.getElementById('lobby-players');
    let active = document.activeElement;
    if (list && active && typeof list.contains === 'function' && list.contains(active)) return;
    _lastLobbyLatencyRenderAt = now;
    renderOnlineLobby();
}
let _lastLobbyBroadcastAt = 0;
let _lobbyBroadcastTimer = null;

// Membership changes go out at once (`force`); latency refreshes are
// coalesced to one message per second.
function broadcastLobbyState(force = false) {
    if (!isHost) return;
    let now = performance.now();
    if (!force && (now - _lastLobbyBroadcastAt) < 1000) {
        if (!_lobbyBroadcastTimer) {
            _lobbyBroadcastTimer = setTimeout(() => {
                _lobbyBroadcastTimer = null;
                broadcastLobbyState(true);
            }, Math.max(0, 1000 - (now - _lastLobbyBroadcastAt)));
        }
        return;
    }
    _lastLobbyBroadcastAt = now;
    dedupeLobbyPlayers();
    // Profile ids let a guest that takes over as host recognize players who
    // come back under a new peer id.
    let payload = lobbyPlayers.map(p => ({ peerId: p.peerId, name: (p.name || '').slice(0, 24), color: normalizeLobbyColor(p.color), uid: String(p.uid || peerUidByPeerId[p.peerId] || '') }));
    let msg = {
        type: 'LOBBY_STATE', players: payload, gameRunning: !!(gameStarted && !gameOver),
        roleByPeer: buildHostRoleSnapshot(), presenceByPeer: buildHostPresenceSnapshot(), latencyByPeer: buildHostLatencySnapshot(),
        rules: lobbyRulesNow(), draft: lobbyDraftTold(), draftN: _draftNumber
    };
    for (let c of connections) {
        if (!c) continue;
        try { c.send(msg); } catch { }
    }
}

function generateSocketId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    }
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function buildInviteUrl(roomId) {
    const room = String(roomId || wsRoomId || myPeerId || '').trim();
    if (!room) return '';
    const invite = new URL(window.location.href);
    invite.searchParams.set('game', room);
    invite.searchParams.set('room', room);
    invite.searchParams.delete('relay');
    invite.searchParams.delete('ws');
    return invite.toString();
}

function initPeer(opts, cb) {
    networkSessionEpoch++;
    const sessionEpoch = networkSessionEpoch;
    connections = [];
    peerPresenceById = {};
    peerLatencyByPeerId = {};
    peerLatencyUpdatedAtByPeerId = {};
    pendingPingByPeerId = {};
    remoteLatencyByPeerId = {};
    lastNetworkPingSweepAt = 0;
    if (peer) {
        try { peer.destroy(); } catch { }
        peer = null;
    }

    if (typeof window.Peer !== 'function') {
        let st = document.getElementById('lobby-status');
        if (st) {
            st.textContent = 'PeerJS failed to load. Check your network and reload.';
            st.style.color = '#f44';
        }
        return;
    }

    let mode = opts && opts.mode === 'guest' ? 'guest' : 'host';
    let roomId = (opts && opts.roomId) ? String(opts.roomId).trim() : generateSocketId();
    let localId = (opts && opts.peerId) ? String(opts.peerId).trim() : '';

    if (mode === 'host') {
        if (!localId) localId = generateGameSessionId();
        roomId = localId;
        wsHostId = localId;
    } else {
        if (!localId) localId = undefined;
        wsHostId = roomId;
    }
    wsRoomId = roomId;

    // The frame loop only pings during a match; measure the links in the
    // lobby too, so input delay and the lobby's ping column are right from
    // the first tick.
    if (!_lobbyPingTimer) {
        _lobbyPingTimer = setInterval(() => {
            if (!gameStarted && peer && connections.length > 0) sendNetworkPings(performance.now());
        }, NETWORK_PING_INTERVAL_MS / 2);
    }
    let thisPeer = localId ? new window.Peer(localId) : new window.Peer();
    peer = thisPeer;
    let signalingRetry = 0;
    thisPeer.on('open', id => {
        if (sessionEpoch !== networkSessionEpoch) return;
        signalingRetry = 0;
        if (myPeerId === id && thisPeer._openedOnce) return; // signaling reconnect
        thisPeer._openedOnce = true;
        myPeerId = id;
        if (mode === 'host') {
            wsHostId = id;
            wsRoomId = id;
        }
        if (cb) cb(id);
    });
    thisPeer.on('connection', conn => {
        if (sessionEpoch !== networkSessionEpoch) return;
        let meta = (conn && conn.metadata) || {};
        // "Who hosts this match?" is answered by anyone.
        if (meta.hostSeek) { answerHostSeek(conn); return; }
        if (!isHost) {
            // Guests talk to the host only, except when a player moving the
            // match after losing the host picked them as the successor.
            if (gameStarted && isMultiplayer && meta.migrate) { guestHandleMigrationConnection(conn); return; }
            try { conn.close(); } catch { }
            return;
        }
        setupConnection(conn);
    });
    thisPeer.on('error', err => {
        if (sessionEpoch !== networkSessionEpoch) return;
        let type = String((err && err.type) || '');
        if (type === 'peer-unavailable') {
            let missing = peerIdFromUnavailableError(err);
            // Probes asking who hosts the match find some peers gone.
            if (missing && missing !== String(wsHostId || '')) return;
            if (mode !== 'guest' || isHost) return;
            if (gameStarted) {
                // The host's page is gone (closed, crashed, reloaded): no
                // point waiting for it. Move the match, or try the next
                // successor if this was one.
                if (hostMigration) hostMigrationCandidateFailed(missing || wsHostId);
                else if (!guestStartHostMigration('host unavailable')) scheduleGuestAutoReconnect('Host unreachable');
            } else if (!tryRecoverMatchFromRecord(missing || roomId)) {
                _returnToMainMenuWithStatus('Could not find that game. It may have ended, or the link is wrong.', '#f66');
            }
            return;
        }
        if (type === 'unavailable-id' && mode === 'guest' && opts && opts.peerId) {
            // Our old id is still registered after a drop; rejoin under a new
            // one (the host maps it to the same player by profile id).
            setTimeout(() => {
                if (sessionEpoch !== networkSessionEpoch) return;
                joinGame(roomId, { ...(opts.joinOpts || {}), rejoin: true, freshId: true });
            }, 0);
            return;
        }
        // Mid-match these are expected (network loss, signaling hiccups) and
        // handled by reconnecting; do not flood the console.
        if (gameStarted) _lockstepWarnRateLimited('peer-error:' + type, 'Peer error', { type, message: String((err && err.message) || '') });
        else console.error(err);
        if (!gameStarted) _setLobbyStatus((err && err.message) ? err.message : 'Connection failed.', '#f44');
    });

    // Losing the signaling server does not affect open data links; register
    // again so new or reconnecting players can reach us.
    thisPeer.on('disconnected', () => {
        if (sessionEpoch !== networkSessionEpoch) return;
        let delay = Math.min(10000, 1000 * Math.pow(2, signalingRetry++));
        setTimeout(() => {
            if (sessionEpoch !== networkSessionEpoch || thisPeer.destroyed) return;
            try { thisPeer.reconnect(); } catch { }
        }, delay);
    });

    peer.on('close', () => {
        if (sessionEpoch !== networkSessionEpoch) return;
        peer = null;
        let st = document.getElementById('lobby-status');
        if (st && !gameStarted && !duplicateUidBlocked) {
            st.textContent = 'Disconnected from peer network.';
            st.style.color = '#f44';
        }
        if (!isHost && gameStarted && !duplicateUidBlocked) {
            scheduleGuestAutoReconnect('Disconnected from host');
        }
        // (A host's peer gone for good mid-match: every link with it. Its players move the match; this page joins
        // where they go: utils_host_migration.js hostAfterPeerClosed.)
        if (isHost && gameStarted && isMultiplayer && !duplicateUidBlocked && typeof hostAfterPeerClosed === 'function') hostAfterPeerClosed();
    });
}

function setupConnection(conn) {
    if (!conn || !conn.peer) return;
    conn.peer = canonicalPeerId(conn.peer);
    if (!conn.peer || isLocalPeerAlias(conn.peer)) {
        try { conn.close(); } catch { }
        return;
    }
    if (connections.includes(conn)) return;
    let prior = connections.find(c => c && c !== conn && c.peer === conn.peer);
    // Register the new link before closing the one it replaces, so the
    // close handler sees the peer as still connected.
    connections = connections.filter(c => c !== prior);
    connections.push(conn);
    if (prior) {
        try { prior.close(); } catch { }
    }
    if (conn && conn.peer) {
        peerPresenceById[conn.peer] = true;
    }
    conn.on('data', data => {
        if (!connections.includes(conn)) return;
        if (!data || typeof data !== 'object') return;
        netNoteHeard(conn.peer);
        if (!isHost && conn.peer === wsHostId && !hostMigration) guestHostLostAt = 0;
        // One bad message must not break the connection's later ones; lost
        // effects are recovered by resend requests and the state hash check.
        try {
            if (typeof Jukebox !== 'undefined' && Jukebox.handle(conn, data)) return;
            _handleConnectionMessage(conn, data);
        } catch (err) {
            reportRuntimeError('message ' + String(data.type || ''), err);
        }
    });
    conn.on('open', () => {
        if (typeof Jukebox !== 'undefined') Jukebox.connected(conn);
        netNoteHeard(conn.peer);
        // (The simulation worker's own channel on this link: a match's ticks
        // past a stalled page, sim_client.js.)
        if (typeof simClientNetAttach === 'function') simClientNetAttach(conn);
        if (conn && conn.peer) {
            peerPresenceById[conn.peer] = true;
            if (!isHost || conn.peer === wsHostId) {
                clearPeerRemovedFromMatch(conn.peer);
            }
        }
        if (isHost) {
            if (gameStarted && isPeerExplicitlyRemoved(conn.peer)) {
                conn.send({ type: 'PLAYER_REMOVED_FROM_MATCH', peerId: conn.peer, teamId: getTeamIdForPeer(conn.peer), m: matchStartSessionId || undefined });
                return;
            }
            if (gameStarted) {
                // Opened during a resync that counts on it: what was sent
                // while it was still opening was lost.
                let cache = lockstepResyncSnapshotCache;
                if (lockstepResyncPauseActive && cache && Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, String(conn.peer))) {
                    try { conn.send(_resyncPauseMsg(true, cache.sessionId, 'resync', cache.gen)); } catch { }
                    _sendResyncSnapshotTo(conn);
                }
                broadcastLobbyState(true);
                return;
            }
            if (!lobbyPlayers.find(p => p.peerId === conn.peer)) {
                let used = new Set(lobbyPlayers.map(p => normalizeLobbyColor(p.color)));
                let firstFree = TEAM_PRESET_COLORS.find(c => !used.has(c)) || TEAM_PRESET_COLORS[(lobbyPlayers.length) % TEAM_PRESET_COLORS.length];
                lobbyPlayers.push({ peerId: conn.peer, name: defaultLobbyName(conn.peer), color: firstFree });
            }
            _setLobbyStatus('Player joined lobby');
            broadcastLobbyState(true);
            renderOnlineLobby();
        } else if (conn.peer === wsHostId) {
            _clearGuestJoinTimeout();
            if (guestReconnectTimer) {
                clearTimeout(guestReconnectTimer);
                guestReconnectTimer = null;
            }
            if (gameStarted) _setLobbyStatus('Reconnected to host.', '#9f9');
        }
    });
    conn.on('close', () => _handleConnectionClosed(conn));
    conn.on('error', err => {
        _lockstepWarnRateLimited('conn-error:' + conn.peer, 'Data connection error', { peerId: conn.peer, error: String(err && (err.message || err.type) || err) });
    });
}

function _setLobbyStatus(text, color = '') {
    let st = document.getElementById('lobby-status');
    if (!st) return;
    st.textContent = text;
    if (color) st.style.color = color;
}

function _handleConnectionClosed(conn) {
    // Links we already let go of (replaced, torn down, or handed over while
    // re-creating the peer) closing must not act on the current session.
    if (!connections.includes(conn)) return;
    connections = connections.filter(c => c !== conn);
    let leftPeerId = conn && conn.peer ? conn.peer : null;
    if (leftPeerId) peerPresenceById[leftPeerId] = false;
    if (isHost && matchStartWaitingForReady && leftPeerId) {
        // (Still loading the start: out of the match, as a loader gone silent
        // is (_armMatchStartReadyTimeout); kept in, the match that started
        // without it then waited for it as for a player gone mid-match.)
        let loading = (matchStartExpectedReadyPeerIds || []).includes(leftPeerId) && !matchStartReadyByPeerId[leftPeerId];
        matchStartExpectedReadyPeerIds = (matchStartExpectedReadyPeerIds || []).filter(pid => pid !== leftPeerId);
        delete matchStartReadyByPeerId[leftPeerId];
        if (_matchStartPlayerStatuses) delete _matchStartPlayerStatuses[leftPeerId];
        if (loading && gameStarted) {
            logLockstepWarning('A player left while loading the start; starting without it', { peerId: leftPeerId });
            hostRemovePlayerFromMatch(leftPeerId);
        }
        updateHostMatchStartReadyUi();
        _hostStartWaitReevaluate();
    }
    if (leftPeerId) {
        delete pendingPingByPeerId[leftPeerId];
        // A rematch does not wait for someone who left.
        if (isHost) hostNoteLobbyReturned(leftPeerId);
        if (isHost && lockstepResyncPauseActive && lockstepResyncPendingAckByPeer && Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, leftPeerId)) {
            delete lockstepResyncPendingAckByPeer[leftPeerId];
            if (_isHostResyncPauseComplete()) {
                _finishHostResyncPause('peer left during resync');
            }
        }
    }

    if (!isHost && leftPeerId === wsHostId) {
        if (gameStarted) {
            scheduleGuestAutoReconnect('Host disconnected');
        } else if (!_guestLeavingLobby) {
            _returnToMainMenuWithStatus('Lost connection to the host.', '#f66');
        }
    }

    if (isHost) {
        if (!gameStarted) {
            lobbyPlayers = lobbyPlayers.filter(p => p.peerId !== conn.peer);
            if (conn.peer) delete peerUidByPeerId[conn.peer];
            _setLobbyStatus('Player disconnected from lobby');
            broadcastLobbyState(true);
            renderOnlineLobby();
        } else {
            broadcastLobbyState(true);
            updateInfoPanel();
        }
    }
}

// Host: a player stops playing (spectates, resigns, or left the match): its
// team resigns unless a teammate still plays it. The one way a player's
// resignation takes effect (its resign action, its role update and its
// leaving all come here): the outcome no longer depends on which of its
// messages arrives first (a resign action sealed before the role update
// resigned the whole team, teammates still playing: audit 2026-10-16, 36).
// Once a team (the forced resignation queued once).
let _hostTeamsForcedOut = new Set();
// Host: whether a player other than `exceptPid` still plays team `teamId`. (Not the peers whose input the ticks
// wait for (getActiveMatchPeerIds): that list leaves out a teammate loading its join (its team was resigned while
// it reconnected) and always has the host (a resigned host spectating kept its team in the match).)
function hostTeamStillPlayed(teamId, exceptPid) {
    let tid = Math.floor(Number(teamId));
    if (!Number.isFinite(tid) || tid < 0) return false;
    // (An AI's, or a player's at this device: whoever came to the lobby later in its color plays it as little as it leaves it.)
    if (AI_TEAMS.includes(tid) || LOCAL_TEAMS.includes(tid)) return true;
    let except = String(exceptPid || '');
    let ids = new Set();
    for (let list of [matchStartLobbyPlayers, lobbyPlayers]) for (let p of (Array.isArray(list) ? list : [])) if (p && p.peerId) ids.add(String(p.peerId));
    if (myPeerId) ids.add(String(myPeerId));
    for (let pid of ids) {
        if (pid === except || isPeerExplicitlyRemoved(pid) || getTeamIdForPeer(pid) !== tid) continue;
        if (pid === String(myPeerId || '')) {
            if (localDefeated || spectateMode !== 'none') continue;
            if (normalizeMatchRole(matchRoleByPeerId[pid], 'playing') !== 'playing') continue;
            return true;
        }
        if (normalizeMatchRole(matchRoleByPeerId[pid], 'playing') === 'playing') return true;
    }
    return false;
}
function _hostPeerStopsPlaying(pid) {
    matchRoleByPeerId[pid] = 'spectating';
    let uid = getPeerProfileUid(pid);
    if (uid) matchRoleByUid[uid] = 'spectating';
    let teamId = getTeamIdForPeer(pid);
    let teammatesLeft = hostTeamStillPlayed(teamId, pid);
    if (Number.isFinite(teamId) && teamId >= 0 && !resignedTeams.has(teamId) && !teammatesLeft && !_hostTeamsForcedOut.has(teamId) && typeof queueHostAdminAction === 'function') {
        _hostTeamsForcedOut.add(teamId);
        queueHostAdminAction({ action: 'forceResignTeam', targetTeam: teamId });
    }
}
function hostPeerStopsPlaying(pid) { if (isHost && gameStarted && !gameOver) _hostPeerStopsPlaying(String(pid || '')); }

// What only the host says: a guest takes these from its host alone, the
// host never (a guest's RETURN_TO_LOBBY sent the host back to the lobby; a
// guest's PLAYER_REMOVED_FROM_MATCH removed a player on the host).
const NET_HOST_ONLY_MESSAGES = new Set(['TICK_BUNDLE', 'TICK_HASHES', 'TICK_COMMIT', 'TICK_UNAVAILABLE', 'RESYNC_AT', 'RESYNC_PATCH', 'JOIN_LIVE_ACK',
    'NET_STATS', 'START_GAME_PREPARE', 'START_GAME_CANCEL', 'START_GAME', 'START_SPECTATE', 'REJOIN_RESUME', 'HOST_CLOSED_LOBBY', 'HOST_MOVED', 'HOST_HANDOVER', 'MATCH_RESULT', 'LOBBY_STATE',
    'START_SIM_RELEASE', 'START_GAME_COUNTDOWN', 'START_GAME_ALL_READY', 'SPECTATE_UNAVAILABLE', 'MATCH_STATE_SNAPSHOT', 'LOCKSTEP_RESYNC_PAUSE',
    'DUPLICATE_UID_ACTIVE', 'RETURN_TO_LOBBY', 'REMATCH_STATE', 'PLAYER_REMOVED_FROM_MATCH']);
function _netFromHostOk(conn, type) {
    if (!NET_HOST_ONLY_MESSAGES.has(type)) return true;
    // (A host by a handover still hears the old host's retry and its word on where the match went:
    // utils_host_migration.js _handedOverFrom.)
    if (isHost && (type === 'HOST_HANDOVER' || type === 'HOST_MOVED')) return !!conn && typeof _handedOverFrom !== 'undefined' && _handedOverFrom.peer === String(conn.peer || '');
    return !isHost && !!conn && String(conn.peer || '') === String(wsHostId || '');
}

function _handleConnectionMessage(conn, data) {
    let type = data.type;
    if (!_netFromHostOk(conn, type)) { netCounters.notFromHostDropped = (netCounters.notFromHostDropped | 0) + 1; return; }
    if (type === 'START_SIM_STATUS' || type === 'START_SIM_RELEASE') {
        _matchInitializationMessage(conn, data);
    } else if (type === 'TICK_PACKETS') {
        handleIncomingTickPackets(conn, data);
    } else if (type === 'TICK_BUNDLE') {
        handleIncomingTickBundle(conn, data);
    } else if (type === 'TICK_HASHES' && !isHost) {
        // (Another match's: dropped, main.js netMatchTagOk.)
        if (netMatchTagOk(data.m)) resyncGuestReceiveHashes(data.h);
    } else if (type === 'RESYNC_REQUEST' && isHost) {
        resyncHostHandleRequest(conn, data);
    } else if (type === 'RESYNC_AT' && !isHost) {
        resyncGuestHandleAt(data);
    } else if (type === 'RESYNC_PATCH' && !isHost) {
        resyncGuestHandlePatch(data);
    } else if (type === 'JOIN_APPLIED' && isHost) {
        resyncHostHandleJoinApplied(conn, data);
    } else if (type === 'JOIN_LIVE' && isHost) {
        resyncHostHandleJoinLive(conn, data);
    } else if (type === 'JOIN_LOADING' && isHost) {
        resyncHostNoteJoinLoading(conn, data);
    } else if (type === 'JOIN_LIVE_ACK' && !isHost) {
        resyncGuestHandleJoinLiveAck(data);
    } else if (type === 'RESYNC_PATCH_APPLIED' && isHost) {
        let changed = Array.isArray(data.changed) ? data.changed.slice(0, 20).map(String) : [];
        if (changed.length > 0) logLockstepWarning('Guest patched diverged state', { peerId: conn.peer, tick: data.tick, applyMs: data.ms, fields: changed });
    } else if (type === 'NET_PING') {
        try { conn.send({ type: 'NET_PONG', seq: Number(data.seq) || 0, t: data.t, report: (gameStarted && isMultiplayer) ? netLocalReport() : null }); } catch { }
        if (data.report) netNoteRemoteReport(conn.peer, data.report);
    } else if (type === 'NET_PONG') {
        let sentAt = Number(data.t);
        // (Not a ping out while the start's world was built: utils_net_quality.js netRttTrustFrom.)
        if (Number.isFinite(sentAt) && sentAt >= netRttTrustFrom) notePeerLatency(conn.peer, performance.now() - sentAt);
        if (data.report) netNoteRemoteReport(conn.peer, data.report);
        if (isHost && !gameStarted) broadcastLobbyState();
        if (!gameStarted) _refreshLobbyLatencyLabels();
    } else if (type === 'NET_STATS' && !isHost) {
        let byPeer = data.byPeer && typeof data.byPeer === 'object' ? data.byPeer : {};
        for (let pid of Object.keys(byPeer)) {
            if (pid === myPeerId) continue;
            netNoteRemoteReport(pid, byPeer[pid]);
        }
        if (data.latencyByPeer && typeof data.latencyByPeer === 'object') remoteLatencyByPeerId = { ...data.latencyByPeer };
    } else if (type === 'TICK_PACKET') {
        handleIncomingTickPacket(conn, data);
    } else if (type === 'TICK_BUNDLE_ACK' && isHost) {
        handleIncomingTickBundleAck(conn, data);
    } else if (type === 'TICK_RESEND_REQUEST') {
        handleIncomingTickResendRequest(conn, data);
    } else if (type === 'TICK_COMMIT') {
        handleIncomingTickCommit(conn, data);
    } else if (type === 'TICK_UNAVAILABLE' && !isHost) {
        logLockstepWarning('Host no longer has a needed tick; requesting snapshot', { tick: data.tick, oldest: data.oldest });
        requestHardLockstepResync(currentTick, 'tick history unavailable');
    } else if (type === 'LOCKSTEP_FATAL_STOP') {
        if (!lockstepStrictDebugMode) return;
        // The host's account names what differs; it replaces a guest's own.
        // (Not a plain notice over a detailed one: they can arrive in any order.)
        if (lockstepFatalStopActive && !isHost && data.reason) {
            let have = !!(lockstepFatalStopDetails && lockstepFatalStopDetails.detailed);
            if (data.detailed || !have) {
                lockstepFatalStopReason = String(data.reason).slice(0, 2000);
                if (data.detailed) lockstepFatalStopDetails = { ...(lockstepFatalStopDetails || {}), detailed: true };
            }
        }
        else stopLockstepDebugMatch(String(data.reason || 'peer stopped the match').slice(0, 2000), { tick: data.tick, fromPeer: conn.peer, detailed: !!data.detailed });
    } else if (type === 'START_GAME_PREPARE' && !isHost) {
        // PREPARE is only meaningful before gameplay starts.
        // Late/retried PREPARE packets can interfere with startup flow and lockstep gating.
        if (gameStarted) return;
        let prepSessionId = String((data && (data.sessionId || data.startSessionId)) || '');
        // (Arriving after its START_GAME, which is still being applied, it
        // set the rules and statuses back to before the world came.)
        if (prepSessionId && prepSessionId === _guestStartTakenSessionId) return;
        if (_guestMatchEnded(prepSessionId)) { netCounters.staleJoinsDropped = (netCounters.staleJoinsDropped | 0) + 1; return; }
        if (!_guestStartSeqFresh(data)) return;
        lobbyDraftShow(null, _draftView.n, _draftView.host);
        _clearGuestJoinTimeout();
        _guestNoteMatchStarting(prepSessionId);
        if (typeof netNoteMatchLoading === 'function') netNoteMatchLoading();
        if (prepSessionId) matchStartSessionId = prepSessionId;
        // (Loading from now: the host waits while it hears so.)
        _guestStartLoadingBeat(prepSessionId, true);
        let prepPlayers = normalizeIncomingLobbyPlayers(data.lobbyPlayers);
        if (prepPlayers.length > 0) lobbyPlayers = prepPlayers;
        // The model views for the match's teams, made now while the host
        // makes the world (the start's own preparation then finds them
        // made): they were made only once the world came, ~30 s more
        // before this player was ready.
        if (prepPlayers.length > 0 && typeof prepareRendererLodAssets === 'function') {
            const setup = computeTeamSetupFromPlayers(prepPlayers);
            activeTeamIds = setup.activeTeamIds; teamColorById = setup.teamColorById;
            if (typeof matchMenuKeep === 'function') matchMenuKeep();
            if (data.editableConfig && typeof data.editableConfig === 'object') { try { applyEditableRuntimeConfigObject(data.editableConfig, { fromTransport: true }); ({ activeTeamIds, teamColorById } = withAiTeams({ activeTeamIds, teamColorById })); } catch { } }
            try { const p = prepareRendererLodAssets(false); if (p && p.catch) p.catch(() => { }); } catch { }
        }
        _matchStartPlayerStatuses = {};
        for (let p of lobbyPlayers) {
            if (p && p.peerId) _matchStartPlayerStatuses[p.peerId] = p.peerId === myPeerId ? 'loading' : 'preparing';
        }
        setMatchLoadOverlay(true, 'Match Starting', 'Waiting for host to generate world…');
    } else if (type === 'START_GAME_CANCEL' && !isHost) {
        // (The host's start failed before its world came: this prepare is over.)
        let sid = String((data && data.startSessionId) || '');
        // (Over even when its prepare has not come yet (reordered): that prepare, late, is then dropped. It came after
        // the retry's, was taken for a new match, and the retry's start was dropped as ended: audit row 116.)
        if (sid && sid !== _guestStartTakenSessionId) _guestNoteMatchEnded(sid);
        if (gameStarted || !sid || sid !== String(matchStartSessionId || '') || sid === _guestStartTakenSessionId) return;
        _guestStartLoadingBeat(null, false);
        _matchStartPlayerStatuses = null;
        setMatchLoadOverlay(false);
        _setLobbyStatus('The host could not start the match.', '#fa4');
    } else if (type === 'START_GAME' && !isHost) {
        if (data.rules !== undefined && data.rules !== SIM_RULES_REVISION) { _returnToMainMenuWithStatus('Version mismatch: the host runs simulation rules ' + data.rules + ', this page ' + SIM_RULES_REVISION + '. Reload the page.', '#fa4'); return; }
        // (Of a match the host moved past, or a join already taken: late.)
        if (!Number.isFinite(data.joinTick) && !_guestStartSeqFresh(data)) return;
        let taken = _guestTakeStart(data);
        if (!taken) return;
        _clearGuestJoinTimeout();
        _guestNoteMatchStarting(data.startSessionId);
        let midMatchJoin = !!data.resyncSessionId || Number.isFinite(data.joinTick);
        if (!midMatchJoin && data.startSessionId) { _guestStartTakenSessionId = String(data.startSessionId); _guestStartLoadingBeat(_guestStartTakenSessionId, true); }
        if (!midMatchJoin && !_matchStartPlayerStatuses) {
            // Fallback: if START_GAME_PREPARE was missed, set up statuses from this packet.
            let prepPlayers = normalizeIncomingLobbyPlayers(data.lobbyPlayers);
            if (prepPlayers.length > 0) lobbyPlayers = prepPlayers;
            _matchStartPlayerStatuses = {};
            for (let p of lobbyPlayers) {
                if (p && p.peerId) _matchStartPlayerStatuses[p.peerId] = p.peerId === myPeerId ? 'loading' : 'preparing';
            }
        }
        // Host just sent us the world, so they are ready.
        if (!midMatchJoin && conn && conn.peer && _matchStartPlayerStatuses) _matchStartPlayerStatuses[String(conn.peer)] = 'ready';
        setMatchLoadOverlay(true, midMatchJoin ? 'Joining Match' : 'Loading Match', 'Receiving host world state…');
        // Yield once so the loading overlay appears before heavy snapshot/startup work.
        const startSid = String(data.startSessionId || ''), startEpoch = networkSessionEpoch;
        const applyStart = () => {
            if (!_guestStartCurrent(taken)) return;
            applyIncomingMatchSyncPayload(data, 'playing', taken).then(() => {
                if (midMatchJoin) {
                    netCounters.reconnects++;
                    return;
                }
                if (_matchStartPlayerStatuses && myPeerId) _matchStartPlayerStatuses[myPeerId] = 'ready';
                if (matchStartWaitingForReady) setMatchLoadOverlay(true, 'Waiting for Players', 'Loaded! Waiting for other players…');
            }).catch(err => {
                console.error('[NET] Failed to apply match start', err);
                // (A match start (not a join): the same start again a second later, while it is still this page's
                // start. It asked a repair, which a page with no running match does not send, and its start beat
                // kept saying it loaded: the host waited ten minutes, dropped it and won, audit row 115.)
                if (!midMatchJoin && startSid && _guestStartTakenSessionId === startSid) {
                    netCounters.startApplyRetries = (netCounters.startApplyRetries | 0) + 1;
                    // (Its match id may be cleared by the failed apply's own world reset (a failure after it never
                    // retried, audit row 123): the same start and network session decide, and no other match.)
                    setTimeout(() => {
                        const sid = String(matchStartSessionId || '');
                        if (_guestStartTakenSessionId === startSid && networkSessionEpoch === startEpoch && (!sid || sid === startSid)
                            && !(_guestStartReady && _guestStartReady.sid === startSid)) applyStart();
                    }, 1000);
                    return;
                }
                _guestJoinApplyFailed(data, taken);
                requestHardLockstepResync(currentTick, 'start apply failed');
            });
        };
        setTimeout(applyStart, 0);
    } else if (type === 'REJOIN_RESUME' && !isHost) {
        // The host still has every tick since we dropped: just continue.
        _clearGuestJoinTimeout();
        guestReconnectAttempt = 0;
        netHostUnreachable = false;
        netCounters.reconnects++;
        netCounters.softRejoins++;
        if (Array.isArray(data.lobbyPlayers)) lobbyPlayers = normalizeIncomingLobbyPlayers(data.lobbyPlayers);
        if (data.roleByPeer && typeof data.roleByPeer === 'object') remoteRoleByPeerId = { ...data.roleByPeer };
        if (data.presenceByPeer && typeof data.presenceByPeer === 'object') remotePresenceByPeerId = { ...data.presenceByPeer };
        if (myPeerId) remotePresenceByPeerId[myPeerId] = true;
        // Unsealed packets may carry an old peer id after a reconnect.
        for (let key of Object.keys(lockstepLocalPacketByTick)) {
            let p = lockstepLocalPacketByTick[key];
            if (p && p.peerId !== myPeerId && !lockstepCommittedByTick[key]) delete lockstepLocalPacketByTick[key];
        }
        lockstepLastPacketSentAtByTick = {};
        lockstepGuestWaitRequest = null;
        _setLobbyStatus('Reconnected to host. Lockstep resumed.', '#9f9');
        sendLocalTickPacketWindow(currentTick, true);
    } else if (type === 'LOBBY_JOIN' && isHost) {
        _hostHandleLobbyJoin(conn, data);
    } else if (type === 'LOBBY_LEAVE' && isHost) {
        if (!gameStarted) {
            lobbyPlayers = lobbyPlayers.filter(p => p.peerId !== conn.peer);
            broadcastLobbyState(true);
            renderOnlineLobby();
        } else if (!gameOver && conn && conn.peer && normalizeMatchRole(matchRoleByPeerId[conn.peer], 'playing') === 'playing') {
            // Leaving mid-match is resigning. Its MATCH_ROLE_UPDATE is sent
            // first but the channel is unordered: arriving after this close it
            // was lost, and the match waited for the leaver for good.
            _hostPeerStopsPlaying(conn.peer);
            broadcastLobbyState(true);
            renderOnlineLobby();
        }
        try { conn.close(); } catch { }
    } else if (type === 'HOST_CLOSED_LOBBY' && !isHost) {
        // The host left a running match: another player takes over.
        if (data.migrate && gameStarted && !netMatchEndFinal() && conn.peer === wsHostId && guestStartHostMigration('host left', { hostLeft: true })) return;
        _returnToMainMenuWithStatus(String(data.reason || 'The host closed the lobby.'), '#fa4');
    } else if (type === 'HOST_SEEK_REPLY' && !isHost) {
        hostMigrationHandleReply(conn, data);
    } else if (type === 'HOST_MOVED' && isHost) {
        // (A successor of a handover that another player's answer won: utils_host_migration.js.)
        if (typeof hostHandoverMovedElsewhere === 'function') hostHandoverMovedElsewhere(conn, data);
    } else if (type === 'HOST_MOVED' && !isHost) {
        if (conn.peer === wsHostId && String(data.sessionId || '') === String(matchStartSessionId || '')) guestFollowHostMove(data.hostId);
    } else if (type === 'LOBBY_UPDATE_SELF' && isHost) {
        let lp = lobbyPlayers.find(p => p.peerId === conn.peer);
        if (lp) {
            lp.name = (data.name || lp.name || defaultLobbyName(conn.peer)).slice(0, 24);
            // A color is a team: it cannot change once a start is pressed
            // (_hostMatchStarting) or the match runs.
            if (!gameStarted && !_hostMatchStarting && !lobbyDraft) lp.color = normalizeLobbyColor(data.color || lp.color);
            broadcastLobbyState(true);
            renderOnlineLobby();
        }
    } else if (type === 'LOBBY_DRAFT' && isHost) {
        // (A choice for a turn of the draft: match_draft.js.)
        if (!gameStarted && !_hostMatchStarting) lobbyDraftChoice(String(conn.peer), data.at, data.id);
    } else if (type === 'LOBBY_ARMY') {
        // (An army for the next round: a guest's own to the host; a teammate's from the host.)
        if (!isHost) { if (String(conn.peer || '') === String(wsHostId || '')) shopPlanTold(data); }
        else if (!gameStarted && !_hostMatchStarting) lobbyArmyTake(String(conn.peer), data);
    } else if (type === 'LOBBY_STATE' && !isHost) {
        lobbyRulesTake(data.rules);
        _clearGuestJoinTimeout();
        // The successor took us in: the move is done.
        if (hostMigration && conn.peer === wsHostId) hostMigration = null;
        lobbyPlayers = normalizeIncomingLobbyPlayers(data.players);
        remoteMatchRunning = !!data.gameRunning;
        remoteRoleByPeerId = (data && data.roleByPeer && typeof data.roleByPeer === 'object') ? { ...data.roleByPeer } : {};
        remotePresenceByPeerId = (data && data.presenceByPeer && typeof data.presenceByPeer === 'object') ? { ...data.presenceByPeer } : {};
        remoteLatencyByPeerId = (data && data.latencyByPeer && typeof data.latencyByPeer === 'object') ? { ...data.latencyByPeer } : {};
        if (myPeerId) remotePresenceByPeerId[myPeerId] = true;
        if (!gameStarted) {
            let st = document.getElementById('lobby-status');
            if (st && /Connect|Reconnect/.test(st.textContent)) _setLobbyStatus(remoteMatchRunning ? 'Match in progress. You can spectate.' : 'Connected! Waiting for host to start...', '#4af');
        }
        renderOnlineLobby();
        if (typeof lobbyDraftShow === 'function' && !_guestLeavingLobby) lobbyDraftShow(data.draft, Number(data.draftN) || 0, String(conn.peer || ''));
    } else if (type === 'REQUEST_SPECTATE' && isHost) {
        if (!gameStarted || gameOver) {
            conn.send({ type: 'SPECTATE_UNAVAILABLE', reason: 'No active match to spectate.' });
            return;
        }
        // (A member of the match is brought back by its join, as hostRejoinRole says: a player as a player, its
        // team out as a spectator. Its page shows no Spectate button; one asking anyway (a click before the
        // host's word came) gets the match the same way, once. Before: a player asking was made a spectator, its
        // team neither played nor resigned, and it could not come back as a player.)
        let pid = String(conn.peer || '');
        if (typeof resyncHostJoinInFlight === 'function' && resyncHostJoinInFlight(pid, performance.now(), conn)) return;
        let back = hostRejoinRole(pid);
        if (back === 'playing') {
            hostSendFullMatchSync(conn, 'playing');
            broadcastLobbyState(true);
            renderOnlineLobby();
            return;
        }
        matchRoleByPeerId[conn.peer] = 'spectating';
        let uid = getPeerProfileUid(conn.peer);
        if (uid) matchRoleByUid[uid] = 'spectating';
        hostSendFullMatchSync(conn, 'spectating');
        broadcastLobbyState(true);
        renderOnlineLobby();
    } else if (type === 'REQUEST_MATCH_SYNC' && isHost) {
        if (!gameStarted) return;
        // (Asked in a match the peer has since left for this one (it sent this match's packets, or was ready for its
        // start): late; a rematch it ran fine was reloaded, audit row 112. One still in the old match asks on.)
        { const rm = String((data && data.m) || ''), pid = String((conn && conn.peer) || '');
          if (rm && rm !== String(matchStartSessionId || '') && pid && (matchStartReadyByPeerId[pid] || lockstepHostLastPacketAt[pid])) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; } }
        // (After the end: a guest whose state did not end as ours, the
        // final state for it now; no tick runs any more.)
        // (Its result too: a guest that came after it was told, as after a
        // host migration, waited for it for good.)
        if (gameOver) {
            if (conn && conn.peer) {
                try { conn.send(hostMatchResultMessage()); } catch { }
                resyncHostSendFinalState(conn, data && data.failedJoin);
            }
            return;
        }
        if (lockstepStrictDebugMode) {
            stopLockstepDebugMatch('match sync requested in exact lockstep mode', {
                tick: Math.floor(Number((data && data.tick) || currentTick) || 0),
                fromPeer: String((conn && conn.peer) || ''),
                reason: String((data && data.reason) || '')
            });
            return;
        }
        // (The match already on its way to it: a repeat while it waits, not a new join; resyncHostJoinInFlight.)
        if (conn && conn.peer && typeof resyncHostJoinInFlight === 'function' && resyncHostJoinInFlight(String(conn.peer), performance.now(), conn, data && data.failedJoin)) {
            netCounters.repeatMatchSyncIgnored = (netCounters.repeatMatchSyncIgnored | 0) + 1;
            return;
        }
        // Only that peer reloads the match (and catches up); the others play on.
        logLockstepWarning('Guest asked for the full match', { peerId: String(conn && conn.peer || ''), reason: String((data && data.reason) || '') });
        // (A recovery waiting for it no longer does: it could not restore
        // the snapshot, or never got it; it gets the whole match instead.)
        let pid = String((conn && conn.peer) || '');
        if (lockstepResyncPauseActive && pid && lockstepResyncPendingAckByPeer && lockstepResyncPendingAckByPeer[pid] === false) {
            delete lockstepResyncPendingAckByPeer[pid];
            if (_isHostResyncPauseComplete()) _finishHostResyncPause('peer reloads the match');
        }
        hostSendFullMatchSync(conn, normalizeMatchRole(matchRoleByPeerId[conn.peer], 'playing'));
    } else if (type === 'START_SPECTATE' && !isHost) {
        let taken = _guestTakeStart(data);
        if (!taken) return;
        _clearGuestJoinTimeout();
        _guestNoteMatchStarting(data.startSessionId);
        pendingJoinAsSpectator = false;
        setMatchLoadOverlay(true, 'Joining Match', 'Receiving host world state…');
        setTimeout(() => {
            if (!_guestStartCurrent(taken)) return;
            applyIncomingMatchSyncPayload(data, 'spectating', taken).then(() => {
                _setLobbyStatus('Spectating current match.', '#9f9');
            }).catch(err => {
                console.error('[NET] Failed to apply spectate state', err);
                // (As a player's: it only logged, and the spectator stood on the loading screen with its beat going:
                // audit row 106.)
                _guestJoinApplyFailed(data, taken);
                requestHardLockstepResync(currentTick, 'spectate apply failed');
            });
        }, 0);
    } else if (type === 'START_GAME_LOADING' && isHost) {
        hostNoteStartLoading(conn && conn.peer, data && data.startSessionId, data && data.has);
    } else if (type === 'START_GAME_READY' && isHost) {
        let incomingSessionId = String((data && data.startSessionId) || '');
        if (incomingSessionId && matchStartSessionId && incomingSessionId !== matchStartSessionId) return;
        let pid = String((conn && conn.peer) || '');
        if (!pid) return;
        matchStartReadyByPeerId[pid] = true;
        if (_matchStartPlayerStatuses) _matchStartPlayerStatuses[pid] = 'ready';
        updateHostMatchStartReadyUi();
        if (!matchStartWaitingForReady) {
            // The countdown already finished: let this client in right away.
            try { conn.send({ type: 'START_GAME_ALL_READY', startSessionId: matchStartSessionId }); } catch { }
            return;
        }
        // When all clients (and this host's own simulation) are ready,
        // broadcast a countdown and start it locally.
        _hostMaybeStartCountdown();
    } else if (type === 'START_GAME_COUNTDOWN' && !isHost) {
        let incomingSessionId = String((data && data.startSessionId) || '');
        if (incomingSessionId && matchStartSessionId && incomingSessionId !== matchStartSessionId) return;
        if (!gameStarted) return;
        // (The start already released (ALL_READY, or the host's ticks): a countdown come late covered the running match
        // for good: audit row 102.)
        if (_guestStartReleased && _guestStartReleased === String(matchStartSessionId || '')) return;
        matchStartWaitingForReady = true;
        // Update all player statuses so the list shows everyone as ready.
        if (data.statuses && typeof data.statuses === 'object') {
            if (!_matchStartPlayerStatuses) _matchStartPlayerStatuses = {};
            for (let pid in data.statuses) _matchStartPlayerStatuses[pid] = data.statuses[pid];
            _updateMatchLoadOverlayPlayers();
        }
        _startMatchCountdown(Math.max(1, Math.floor(Number((data && data.seconds) || 3))));
    } else if (type === 'START_GAME_ALL_READY' && !isHost) {
        let incomingSessionId = String((data && data.startSessionId) || '');
        if (incomingSessionId && matchStartSessionId && incomingSessionId !== matchStartSessionId) return;
        guestReleaseMatchStart();
    } else if (type === 'SPECTATE_UNAVAILABLE' && !isHost) {
        pendingJoinAsSpectator = false;
        _setLobbyStatus(data.reason || 'Spectate unavailable right now.', '#fa4');
    } else if (type === 'MATCH_STATE_SNAPSHOT' && !isHost) {
        _guestReceiveSnapshot(conn, data);
    } else if (type === 'MATCH_RESULT' && !isHost) {
        _guestTakeMatchResult(data);
    } else if (type === 'HOST_HANDOVER') {
        guestTakeHandedOverMatch(conn, data);
    } else if (type === 'HOST_HANDOVER_REFUSED' && isHost) {
        hostHandoverRefused(conn, data);
    } else if (type === 'HOST_HANDOVER_DONE' && isHost) {
        hostHandoverDone(conn, data);
    } else if (type === 'RESYNC_NO_MATCH' && isHost) {
        _hostNoteResyncNoMatch(conn, data);
    } else if (type === 'MATCH_STATE_SNAPSHOT_APPLIED' && isHost) {
        _markHostResyncAck(conn && conn.peer ? conn.peer : '', data && data.sessionId ? String(data.sessionId) : '');
    } else if (type === 'LOCKSTEP_RESYNC_PAUSE' && !isHost) {
        let active = !!(data && data.active);
        let sessionId = String((data && data.sessionId) || '');
        // (No match here: the host need not wait for us.)
        if (active && !gameStarted) { try { conn.send({ type: 'RESYNC_NO_MATCH', sessionId }); } catch { } return; }
        // (Another match's, or an older recovery's: changes nothing.)
        if (!netMatchTagOk(data && data.m)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
        if (!_guestRecoveryFresh(data)) return;
        if (active) {
            if (_guestResyncDoneHas(sessionId)) { netCounters.lateResyncPausesDropped = (netCounters.lateResyncPausesDropped | 0) + 1; return; }
            lockstepResyncPauseActive = true;
            if (sessionId) lockstepResyncSessionId = sessionId;
            if (!lockstepResyncRequestedAt) lockstepResyncRequestedAt = performance.now();
            waitingForRemoteSince = performance.now();
        } else {
            _guestTakeResume(sessionId);
        }
    } else if (type === 'MATCH_ROLE_UPDATE' && isHost) {
        let role = normalizeMatchRole(data.role, '');
        // (Of this match only, untagged ones neither: a resignation delayed
        // past a rematch's start resigned the guest's team in the new match
        // and its opponent won: audit 2026-10-17, 46.)
        if (!matchStartSessionId || String((data && data.m) || '') !== String(matchStartSessionId)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
        if (gameStarted && role && conn && conn.peer) {
            // Treat explicit switch to spectating as an authoritative resignation signal.
            // This keeps resign working even if the client's lockstep resign action packet
            // is delayed or dropped during resync/tick-stall conditions.
            if (role === 'spectating') _hostPeerStopsPlaying(conn.peer);
            else {
                matchRoleByPeerId[conn.peer] = role;
                let uid = getPeerProfileUid(conn.peer);
                if (uid) matchRoleByUid[uid] = role;
            }

            broadcastLobbyState(true);
            renderOnlineLobby();
        }
    } else if (type === 'DUPLICATE_UID_ACTIVE' && !isHost) {
        _clearGuestJoinTimeout();
        let reason = String(data.reason || 'This profile is already connected in another tab/window.');
        if (gameStarted) {
            // Mid-match the "other" connection is most likely our own old
            // one; the host drops it once it stays silent, so try again.
            try { conn.close(); } catch { }
            connections = connections.filter(c => c !== conn);
            scheduleGuestAutoReconnect(reason);
        } else {
            _returnToMainMenuWithStatus(reason, '#f66');
        }
    } else if (type === 'RETURN_TO_LOBBY') {
        // (Of another match than the one this peer plays or loads: late, the
        // next one already here; it took this guest out of its rematch.)
        if (data.m && matchStartSessionId && String(data.m) !== String(matchStartSessionId)) { netCounters.lateLobbyReturnsDropped = (netCounters.lateLobbyReturnsDropped | 0) + 1; return; }
        if (!isHost) _guestNoteMatchEnded(data.m || matchStartSessionId);
        if (Array.isArray(data.lobbyPlayers)) {
            lobbyPlayers = normalizeIncomingLobbyPlayers(data.lobbyPlayers);
        }
        returnToOnlineLobby(false, data.rematch ? String(data.status || 'Rematch starting…').slice(0, 60) : (data.status || 'Returned to host lobby. Waiting for host to start...'));
        // Tell the host we are ready for the next match.
        if (data.rematch) { try { conn.send({ type: 'LOBBY_RETURNED' }); } catch { } }
    } else if (type === 'LOBBY_RETURNED' && isHost) {
        hostNoteLobbyReturned(conn.peer);
    } else if (type === 'REMATCH_VOTE' && isHost) {
        hostNoteRematchVote(conn.peer, !!data.on);
    } else if (type === 'REMATCH_STATE' && !isHost) {
        rematchVotePeerIds = new Set(Array.isArray(data.votes) ? data.votes.map(String) : []);
        rematchVoteTotal = Math.max(0, Math.floor(Number(data.total) || 0));
        refreshGameOverRematchUi();
    } else if (type === 'PLAYER_REMOVED_FROM_MATCH') {
        let removedPeerId = String(data.peerId || '').trim();
        if (!removedPeerId) return;
        // (Another match's: late past a rematch's start (the channel is unordered), it took that player out of the
        // new match here, this page itself into spectating.)
        if (!netMatchTagOk(data.m)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
        markPeerRemovedFromMatch(removedPeerId);
        if (removedPeerId === myPeerId) {
            _setLobbyStatus('Host removed you from this match.', '#f66');
            if (guestReconnectTimer) { clearTimeout(guestReconnectTimer); guestReconnectTimer = null; }
            if (gameStarted && !gameOver) {
                if (!localDefeated) enterSpectateMode('defeated');
                netHostUnreachable = false;
            }
        }
        updateInfoPanel();
    }
}

// Guest: a resync snapshot arrived; decode, apply, acknowledge.
function _guestReceiveSnapshot(conn, data) {
    if (!gameStarted) { try { conn.send({ type: 'RESYNC_NO_MATCH', sessionId: String((data && data.sessionId) || '') }); } catch { } return; }
    if (lockstepStrictDebugMode) {
        stopLockstepDebugMatch('match snapshot received in exact lockstep mode', { tick: currentTick, sessionId: String((data && data.sessionId) || '') });
        return;
    }
    pendingJoinAsSpectator = false;
    // (Another match's, or an older recovery's: a replayed old snapshot
    // rolled a guest back and paused it.)
    if (!netMatchTagOk(data && data.m)) { netCounters.otherMatchDropped = (netCounters.otherMatchDropped | 0) + 1; return; }
    if (!_guestRecoveryFresh(data)) return;
    let sid = String((data && data.sessionId) || '');
    if (sid && sid === lockstepAppliedResyncSessionId) {
        // Sent again (we asked, or the host could not tell we had it):
        // acknowledge without restoring a second time.
        try { conn.send({ type: 'MATCH_STATE_SNAPSHOT_APPLIED', sessionId: sid, tick: currentTick }); } catch { }
        return;
    }
    if (_guestResyncDoneHas(sid)) { netCounters.staleRecoveryDropped = (netCounters.staleRecoveryDropped | 0) + 1; return; }
    // (A copy of the one decoding now: one restore. Two copies decoding at
    // once, the slower restored the recovery's state again after it had
    // finished and the guest played on: back from tick 65 to 7, audit
    // 2026-10-17, 43.)
    if (sid && _guestSnapshotDecoding === sid) { netCounters.duplicateSnapshotsDropped = (netCounters.duplicateSnapshotsDropped | 0) + 1; return; }
    lockstepReceivedResyncSessionId = sid;
    lockstepResyncPauseActive = true;
    if (sid) lockstepResyncSessionId = sid;
    if (!lockstepResyncRequestedAt) lockstepResyncRequestedAt = performance.now();
    let payload = data.payload || (data.snapshot ? { json: JSON.stringify(data.snapshot) } : null);
    // (What it is of: this host, this match, this recovery. A host change or
    // a newer recovery while it decodes makes it obsolete.)
    let host = String(wsHostId || ''), match = String(matchStartSessionId || ''), gen = _guestRecovery.gen;
    // (...and not restored meanwhile, from another copy.)
    const current = () => lockstepReceivedResyncSessionId === sid && gameStarted && !isHost && _guestRecoveryCurrent(host, match, gen)
        && !(sid && (lockstepAppliedResyncSessionId === sid || _guestResyncDoneHas(sid)));
    // A restore the decoder refused, or the simulation worker could not
    // make: neither counted nor acknowledged as applied (the host was told
    // so, and counted a successful resync); still paused, the match asked
    // for again (the host stops waiting for us then: REQUEST_MATCH_SYNC).
    const refused = (why, asked = false) => {
        netCounters.snapshotsRefused = (netCounters.snapshotsRefused | 0) + 1;
        logLockstepWarning('A resync snapshot was not applied; asking for the match', { sessionId: sid, why });
        // (The decoder's refusal asked already: applyAuthoritativeStateSnapshot.)
        if (asked) { lockstepResyncPauseActive = true; lockstepResyncRequestedAt = performance.now(); return; }
        lockstepResyncRequestedAt = 0;
        requestHardLockstepResync(currentTick, 'snapshot not applied: ' + why);
    };
    _guestSnapshotDecoding = sid;
    const settled = () => { if (_guestSnapshotDecoding === sid) _guestSnapshotDecoding = ''; };
    netDecodeSnapshotPayload(payload).then(text => {
        // A newer resync superseded this one while it decoded.
        if (!current()) return;
        if (!text) throw new Error('empty snapshot');
        let t0 = performance.now();
        if (!applyAuthoritativeStateSnapshot(snapParse(text))) { refused('format', true); return; }
        netCounters.snapshotApplyMs = performance.now() - t0;
        const ckTick = currentTick;
        // (With the simulation worker: once it restored the same.)
        return (typeof simClientRestoreDone === 'function' ? simClientRestoreDone() : Promise.resolve(true)).then(ok => {
            if (!current()) return;
            if (!ok) { refused('simulation'); return; }
            netCounters.snapshotBytes = netSnapshotPayloadBytes(payload);
            netCounters.lastSnapshotAt = performance.now();
            netCounters.hardResyncs++;
            // (The host's state at that tick: this page's checkpoint, as the host's and a join's are. Without it, the
            // ticks it skipped left a gap that cleared the old one, and a successor whose worker was then lost had
            // nothing to run the match again from: audit row 109.)
            if (typeof netCheckpointNote === 'function') netCheckpointNote(match, ckTick, text);
            lockstepAppliedResyncSessionId = sid;
            lockstepResyncRequestedAt = performance.now();
            let hostConn = netGetHostConnection();
            if (hostConn && sid) {
                try { hostConn.send({ type: 'MATCH_STATE_SNAPSHOT_APPLIED', sessionId: sid, tick: currentTick }); } catch { }
            }
            if (!sid || lockstepPendingResumeSessionId === sid) _guestResumeAfterResync(sid);
        });
    }).catch(err => {
        if (!current()) return;
        refused(String(err && err.message || err));
    }).finally(settled);
}
// Guest: the recovery whose snapshot is decoding or restoring now.
let _guestSnapshotDecoding = '';

// Host: the same profile is joining under a new peer id while its old peer
// still looks connected. That is either a second tab, or the same player back
// after a crash or network switch whose old connection the browser has not
// noticed is dead yet (WebRTC can take ~30s). A live peer keeps talking (pings,
// tick packets), so probe the old ones and decide once they had time to answer.
const DUPLICATE_JOIN_PROBE_MS = 2500;
let _duplicateJoinProbeByPeer = {};

function _hostResolveDuplicateJoin(conn, data, oldPeerIds) {
    let reject = () => {
        try { conn.send({ type: 'DUPLICATE_UID_ACTIVE', reason: 'This profile is already connected in another tab/window.' }); } catch { }
        setTimeout(() => { try { conn.close(); } catch { } }, 200);
    };
    if (!conn || !conn.peer || oldPeerIds.includes(myPeerId)) { reject(); return; }
    if (_duplicateJoinProbeByPeer[conn.peer]) return;
    let epoch = networkSessionEpoch;
    let probeAt = performance.now();
    _duplicateJoinProbeByPeer[conn.peer] = true;
    for (let pid of oldPeerIds) {
        for (let c of connections) {
            if (c && c.peer === pid) { try { c.send({ type: 'NET_PING', seq: nextNetworkPingSeq++, t: probeAt, report: null }); } catch { } }
        }
    }
    setTimeout(() => {
        delete _duplicateJoinProbeByPeer[conn.peer];
        if (epoch !== networkSessionEpoch || !isHost || !connections.includes(conn)) return;
        // Messages already in flight when the old peer died land early in the
        // window; a live peer keeps sending through its second half as well.
        let liveAfter = probeAt + DUPLICATE_JOIN_PROBE_MS * 0.5;
        let live = oldPeerIds.some(pid => {
            if (!connections.some(c => c && c.peer === pid)) return false;
            let link = netGetLinkStats(pid);
            return !!link && link.lastHeardAt > liveAfter;
        });
        if (live) { reject(); return; }
        for (let pid of oldPeerIds) {
            logLockstepWarning('Replacing a silent connection of a rejoining player', { oldPeerId: pid, newPeerId: conn.peer });
            let stale = connections.filter(c => c && c.peer === pid);
            connections = connections.filter(c => !stale.includes(c));
            peerPresenceById[pid] = false;
            delete pendingPingByPeerId[pid];
            if (lockstepResyncPauseActive && lockstepResyncPendingAckByPeer && Object.prototype.hasOwnProperty.call(lockstepResyncPendingAckByPeer, pid)) {
                delete lockstepResyncPendingAckByPeer[pid];
                if (_isHostResyncPauseComplete()) _finishHostResyncPause('stale peer replaced');
            }
            for (let c of stale) { try { c.close(); } catch { } }
        }
        _hostHandleLobbyJoin(conn, data);
    }, DUPLICATE_JOIN_PROBE_MS);
}

// Host: a client (re)joined the lobby, or a running match.
// The role a member of the running match comes back with (a reload, a reconnect, a new peer id): its own, by peer
// id or else its profile; a player back as a player, unless its team is out of the match meanwhile (defeated,
// resigned): then spectating. '' for a stranger (it may ask to spectate).
function hostRejoinRole(pid, uid = '') {
    let id = String(pid || ''), u = String(uid || getPeerProfileUid(id) || '');
    let role = normalizeMatchRole(matchRoleByPeerId[id], '') || (u ? normalizeMatchRole(matchRoleByUid[u], '') : '');
    if (role !== 'playing') return role;
    let tid = getTeamIdForPeer(id);
    if (tid >= 0 && (resignedTeams.has(tid) || _hostTeamsOut.has(tid))) return 'spectating';
    return role;
}
function _hostHandleLobbyJoin(conn, data) {
    // (Other simulation rules: refused before it joins anything.)
    if (Number(data && data.rules) !== SIM_RULES_REVISION) {
        try { conn.send({ type: 'HOST_CLOSED_LOBBY', reason: 'Version mismatch: the host runs simulation rules ' + SIM_RULES_REVISION + ', this page ' + (data && data.rules !== undefined ? data.rules : 'an older version') + '. Reload the page.' }); } catch { }
        return;
    }
    if (conn && conn.peer) peerPresenceById[conn.peer] = true;
    if (conn && conn.peer) netNotePeerCapabilities(conn.peer, data && data.caps);
    // (A profile id is taken with its key alone, profileUidFromKey: anyone can
    // read the ids in a lobby state, and a disconnected player's slot went to
    // whoever joined with one. Every claim, also one equal to the joiner's
    // own peer id (a peer id is the joiner's choice: one equal to a
    // disconnected player's public id took that player's slot and team
    // without the key, audit 2026-10-16, 25). Without it the joiner is its
    // own peer, under an id no profile id can equal (TRANSPORT_UID_PREFIX).)
    let pid = String(conn.peer || '');
    let claimedUid = String((data && data.uid) || '').trim();
    let keyless = !(data && data.uidKey) && claimedUid === pid;
    if (claimedUid && !keyless && profileUidFromKey(data && data.uidKey) !== claimedUid) {
        logLockstepWarning('A join claimed a profile id without its key; joined as itself', { peerId: pid });
        netCounters.profileClaimsRefused = (netCounters.profileClaimsRefused | 0) + 1;
    }
    let provenUid = claimedUid && !keyless && profileUidFromKey(data && data.uidKey) === claimedUid ? claimedUid : '';
    // (A peer id once joined under a profile is that profile's: a peer id
    // is free again once its player is gone, and another joining under it
    // took the slot with it.)
    let boundUid = String(peerUidByPeerId[pid] || '');
    if (boundUid && !_isTransportUid(boundUid) && boundUid !== provenUid) {
        logLockstepWarning('A join came under the peer id of another profile; refused', { peerId: pid });
        netCounters.profileClaimsRefused = (netCounters.profileClaimsRefused | 0) + 1;
        try { conn.send({ type: 'HOST_CLOSED_LOBBY', reason: 'This connection id belongs to another player. Reload the page.' }); } catch { }
        setTimeout(() => { try { conn.close(); } catch { } }, 200);
        return;
    }
    let joiningUid = provenUid || _transportUid(pid);
    if (pid) {
        if (provenUid) {
            let migration = migratePeerIdByUid(joiningUid, conn.peer);
            if (migration.hasActiveDuplicate) {
                _hostResolveDuplicateJoin(conn, data, migration.activePeerIds);
                return;
            }
        }
        peerUidByPeerId[conn.peer] = joiningUid;
    }
    if (gameStarted && isPeerExplicitlyRemoved(conn.peer)) {
        conn.send({ type: 'PLAYER_REMOVED_FROM_MATCH', peerId: conn.peer, teamId: getTeamIdForPeer(conn.peer), m: matchStartSessionId || undefined });
        return;
    }
    if (gameStarted) {
        let knownRole = hostRejoinRole(conn.peer, joiningUid);
        if (knownRole) {
            matchRoleByPeerId[conn.peer] = knownRole;
            if (joiningUid) matchRoleByUid[joiningUid] = knownRole;
            delete netDisconnectedSinceByPeer[conn.peer];
            let resumeTick = Math.floor(Number(data && data.resumeTick));
            let sameMatch = String((data && data.sessionId) || '') === String(matchStartSessionId || '');
            if (sameMatch && data && data.migrate && resumeTick >= 0) {
                // Its bundles came from another host: a snapshot of ours
                // replaces them and lines it up with everyone else.
                _startHostResyncPause('host migration: ' + conn.peer, false, { requester: conn.peer });
                broadcastLobbyState(true);
                renderOnlineLobby();
                return;
            }
            let canResume = sameMatch && Number.isFinite(resumeTick) && resumeTick >= 0 && !lockstepResyncPauseActive
                && resumeTick <= currentTick + 1 + LOCKSTEP_HOST_PREBUILD_TICKS
                && (resumeTick >= currentTick || !!lockstepHistoryByTick[resumeTick]);
            // A client ahead of us must have run only ticks we sealed: we
            // would wait forever for its packets for the others.
            for (let t = currentTick; canResume && t < resumeTick; t++) {
                if (!lockstepBundleByTick[t]) canResume = false;
            }
            if (canResume) {
                // Soft rejoin: the client still has the match; replay the
                // sealed ticks it missed instead of a full snapshot.
                netCounters.softRejoins++;
                conn.send({
                    type: 'REJOIN_RESUME',
                    tick: resumeTick,
                    lobbyPlayers: lobbyPlayers.map(p => ({ peerId: p.peerId, name: p.name, color: normalizeLobbyColor(p.color), uid: p.uid || '' })),
                    roleByPeer: buildHostRoleSnapshot(),
                    presenceByPeer: buildHostPresenceSnapshot()
                });
                for (let t = resumeTick; ; t++) {
                    let resend = getHostResendBundleForTick(t);
                    if (!resend) break;
                    try { conn.send({ type: 'TICK_BUNDLE', w: packTickBundleForWire(resend.bundle), c: 1 }); } catch { }
                }
            } else {
                hostSendFullMatchSync(conn, knownRole);
            }
            broadcastLobbyState(true);
            renderOnlineLobby();
            return;
        }
        let used = new Set(lobbyPlayers.map(p => normalizeLobbyColor(p.color)));
        let firstFree = TEAM_PRESET_COLORS.find(c => !used.has(c)) || TEAM_PRESET_COLORS[(lobbyPlayers.length) % TEAM_PRESET_COLORS.length];
        let existing = lobbyPlayers.find(p => p.peerId === conn.peer);
        if (existing) {
            existing.name = (data.name || existing.name || defaultLobbyName(conn.peer)).slice(0, 24);
            existing.color = normalizeLobbyColor(data.color || existing.color || firstFree);
            if (joiningUid) existing.uid = joiningUid;
        } else {
            lobbyPlayers.push({ peerId: conn.peer, name: (data.name || defaultLobbyName(conn.peer)).slice(0, 24), color: normalizeLobbyColor(data.color || firstFree), uid: joiningUid });
        }
        matchRoleByPeerId[conn.peer] = 'spectating';
        if (joiningUid) matchRoleByUid[joiningUid] = 'spectating';
        broadcastLobbyState(true);
        renderOnlineLobby();
        return;
    }
    let used = new Set(lobbyPlayers.filter(p => p.peerId !== conn.peer).map(p => normalizeLobbyColor(p.color)));
    let firstFree = TEAM_PRESET_COLORS.find(c => !used.has(c)) || TEAM_PRESET_COLORS[(lobbyPlayers.length) % TEAM_PRESET_COLORS.length];
    let existing = lobbyPlayers.find(p => p.peerId === conn.peer);
    if (existing) {
        existing.name = (data.name || existing.name || defaultLobbyName(conn.peer)).slice(0, 24);
        existing.color = normalizeLobbyColor(data.color || existing.color || firstFree);
        if (joiningUid) existing.uid = joiningUid;
    } else {
        lobbyPlayers.push({ peerId: conn.peer, name: (data.name || defaultLobbyName(conn.peer)).slice(0, 24), color: normalizeLobbyColor(data.color || firstFree), uid: joiningUid });
    }
    _setLobbyStatus('Lobby updated');
    broadcastLobbyState(true);
    renderOnlineLobby();
}

// (ask: shown to copy by hand where it cannot be.)
function copyGameLink(ask = true) {
    if (!myPeerId) return;
    let url = buildInviteUrl(wsRoomId || myPeerId);
    if (!url) return;
    navigator.clipboard.writeText(url).then(() => {
        let msg = document.getElementById('invite-msg');
        msg.style.display = 'block'; setTimeout(() => msg.style.display = 'none', 2000);
    }).catch(() => { if (ask) prompt("Copy this URL:", url); });
}

function setLobbyMode(mode) {
    let lobby = document.getElementById('lobby');
    let settings = document.getElementById('lobby-settings');
    let buttons = document.getElementById('lobby-buttons');
    let waiting = document.getElementById('lobby-waiting');
    let copyBtn = document.getElementById('btn-copy-link');
    let startBtn = document.getElementById('btn-start-online');
    let spectateBtn = document.getElementById('btn-spectate-online');
    let onlineBtn = document.getElementById('btn-online');

    if (!lobby || !settings || !buttons || !waiting) return;

    lobby.style.display = 'flex';
    lobbyUiMode = mode;
    // (The settings are the host's: a guest has none to turn on.)
    const experimental = document.getElementById('lobby-experimental');
    if (experimental) experimental.style.display = mode === 'guest' ? 'none' : '';
    lobbyAiRender();
    let leaveBtn = document.getElementById('btn-lobby-leave');
    if (leaveBtn) {
        leaveBtn.style.display = mode === 'main' ? 'none' : 'inline-block';
        leaveBtn.textContent = mode === 'host' ? 'Close Lobby' : mode === 'room' ? 'Back' : 'Leave';
    }
    const inviteBtn = document.getElementById('btn-invite');
    if (inviteBtn) inviteBtn.style.display = mode === 'room' ? 'inline-block' : 'none';
    if (mode === 'main') {
        settings.style.display = 'flex';
        buttons.style.display = 'flex';
        waiting.style.display = 'none';
        if (onlineBtn) onlineBtn.disabled = false;
        if (spectateBtn) spectateBtn.style.display = 'none';
        return;
    }

    waiting.style.display = 'block';
    buttons.style.display = 'none';
    if (mode === 'host' || mode === 'room') {
        // Host uses the exact same settings panel as the main menu.
        settings.style.display = 'flex';
        if (copyBtn) copyBtn.style.display = mode === 'host' ? 'inline-block' : 'none';
        if (startBtn) startBtn.style.display = 'inline-block';
        if (spectateBtn) spectateBtn.style.display = 'none';
    } else {
        settings.style.display = 'none';
        if (copyBtn) copyBtn.style.display = 'none';
        if (startBtn) startBtn.style.display = 'none';
        updateSpectateButtonVisibility();
    }
}

function resetWorldState() {
    if (typeof watchEnd === 'function') watchEnd();
    // (The page's drawing state, made anew: utils_common.js perMatch.)
    newMatchState();
    if (typeof netCheckpointReset === 'function') netCheckpointReset();
    matchInitializationReset();
    fitPlayersToTeams();
    simUnitStateReset();
    visibilityHistoryState = null;
    resyncResetState();
    // Clear all world/runtime objects so no match state carries over.
    // (The match's outcome too: a simulation worker making a rematch kept
    // the last match's end, and the rematch stood at tick 0, over.)
    gameOver = false;
    winner = -1;
    structListsReplaced();
    unitsReplaced([]);
    projectiles = [];
    if (typeof projPoolClear === 'function') projPoolClear();
    particles = [];
    if (typeof clearCombatFx === 'function') clearCombatFx();
    collectors = [];
    if (typeof _sTablesReset === 'function') _sTablesReset();
    initTileEntityLookup();
    areas = [];
    resetAreaDistanceCaches();
    grid = [];
    visibilityGrid = [];
    visibilityGridByPlayer = Array.from({ length: players.length }, () => []);
    visibilityVersion = 0;
    if (typeof visibilityGridRawByPlayerCache !== 'undefined' && visibilityGridRawByPlayerCache && typeof visibilityGridRawByPlayerCache.clear === 'function') {
        visibilityGridRawByPlayerCache.clear();
    }
    visibilityCacheTick = -1;

    selectedUnits = [];
    selectedEntities = [];
    selectionBox = null;
    isBoxSelecting = false;
    activeSubGroups = {};
    controlGroups = {};
    popupControlGroups = {};
    activePopupControlGroupKey = '';
    resetMapDamageAlerts();
    controlGroupAlertState = {};

    localInputBuffer = {};
    lockstepLocalPacketByTick = {};
    lockstepHostPacketsByTick = {};
    lockstepBundleByTick = {};
    lockstepCommittedByTick = {};
    lockstepBundleAckByTick = {};
    lockstepLastPacketSentAtByTick = {};
    lockstepLastBundleSentAtByTick = {};
    lockstepLastFinalizeSentAtByTick = {};
    lockstepLastResendRequestAtByTick = {};
    lockstepHostHardResyncRequestedByTick = {};
    nextLocalActionSeq = 1;
    _localActionEpoch = _newLocalActionEpoch();
    if (typeof localOrdersReset === 'function') localOrdersReset();
    _hostPeersWithoutMatch.clear();
    _hostPeerGotMatchGen.clear();
    _hostTeamsOut = new Set();
    _hostTeamsForcedOut = new Set();
    _guestLocalResult = null;
    _guestResultShown = false;
    if (typeof simClientLostClear === 'function') simClientLostClear();
    waitingForRemoteSince = 0;
    lockstepLastHardResyncRequestAt = 0;
    lockstepHardResyncInFlightUntil = 0;
    lockstepPostSnapshotGraceUntilAt = 0;
    lockstepSnapshotLastSentAtByPeer = {};
    lockstepResyncPauseActive = false;
    lockstepResyncSessionId = '';
    lockstepResyncPendingAckByPeer = {};
    lockstepResyncSnapshotCache = null;
    lockstepResyncResumeTick = -1;
    lockstepResyncRequestedAt = 0;
    lockstepResyncDeadlineAt = 0;
    lockstepReceivedResyncSessionId = '';
    lockstepAppliedResyncSessionId = '';
    lockstepPendingResumeSessionId = '';
    lockstepHighestSentLocalTick = -1;
    lockstepHostWaitRequestByPeer = {};
    lockstepHostLateByTick = {};
    lockstepHostCarryByPeer = {};
    lockstepHostLastOnTimeAt = {};
    lockstepHostLastPacketAt = {};
    lockstepHostLastPacketTick = {};
    lockstepGuestWaitRequest = null;
    lockstepPendingBundleByTick = {};
    lockstepPendingCommitByTick = {};
    lockstepFatalStopActive = false;
    // Presence, roles and latency describe the session, not the world: a
    // match start keeps them (link measurements feed the input delay).
    lockstepHistoryByTick = {};
    lockstepExpectedStateHashByTick = {};
    lockstepLocalStateHashByTick = {};
    lockstepExpectedStateDigestByTick = {};
    lockstepLocalStateDigestByTick = {};
    lockstepDesyncDetected = false;
    lockstepHashGraceUntilTick = -1;
    matchStartSessionId = '';
    matchStartWaitingForReady = false;
    _hostStartSent = null;
    matchStartExpectedReadyPeerIds = [];
    matchStartReadyByPeerId = {};
    currentTick = 0;
    gameTime = 0;
    nextUnitId = 1;
    pathfindBudget = 0;
    pendingPathResolveCursor = 0;
    if (typeof resetPendingPathUnits === 'function') resetPendingPathUnits();
    if (typeof resetOrderQueue === 'function') resetOrderQueue();
    // (The last match's flow looks still to commit: none.)
    if (typeof flowLooksDrop === 'function') flowLooksDrop();
    if (typeof navReset === 'function') navReset();
    if (typeof resetWorkerWorkVersions === 'function') resetWorkerWorkVersions();
    if (typeof resetNewUnitsForStats === 'function') resetNewUnitsForStats();
    pathTopologyVersion = 1;
    sharedPathCache.clear();
    resetSimulationTickCaches();
    resetEnergyDeltaTracking();
    resetNetCounters();
    netResetSimulationPace();
    resetHostMigrationState();
    netDisconnectedSinceByPeer = {};
    netWaitingSinceByPeer = {};
    netStallStartedAt = 0;
    netStallSamples = [];
    netAutoExtraTicks = 0;
    netHostUnreachable = false;
    netUpdateWaitingOverlay(0, true);

    initSpatialHash();
    initGrid();
    dirtyGrid = true;
    markAreasDirtyAll();
    invalidateStaticLayerCache();
    setMatchLoadOverlay(false);
}

function returnToOnlineLobby(asHost, statusText) {
    if (typeof simClientRenew === 'function') simClientRenew();
    // (A match still loading here does not start after this.)
    _matchLoadGen++;
    _guestStartLoadingBeat(null, false);
    _hostMatchStarting = false;
    rematchVotePeerIds = new Set();
    rematchVoteTotal = 0;
    gameStarted = false;
    gameOver = false;
    winner = -1;
    localDefeated = false;
    spectateMode = 'none';
    selectedBuildItem = null;
    selectedUnits = [];
    selectedEntities = [];
    activeSubGroups = {};
    attackMoveMode = false;
    removedFromMatchPeerIds = new Set();
    guestReconnectAttempt = 0;
    if (guestReconnectTimer) {
        clearTimeout(guestReconnectTimer);
        guestReconnectTimer = null;
    }
    remoteMatchRunning = false;
    pendingJoinAsSpectator = false;
    matchRoleByPeerId = {};
    matchRoleByUid = {};
    // Keep profile ids of players still connected; reconnects rely on them.
    let keptUids = {};
    for (let c of connections) if (c && c.peer && peerUidByPeerId[c.peer]) keptUids[c.peer] = peerUidByPeerId[c.peer];
    if (myPeerId && peerUidByPeerId[myPeerId]) keptUids[myPeerId] = peerUidByPeerId[myPeerId];
    peerUidByPeerId = keptUids;
    matchStartSessionId = '';
    matchStartWaitingForReady = false;
    matchStartExpectedReadyPeerIds = [];
    matchStartReadyByPeerId = {};
    if (asHost) {
        duplicateUidBlocked = false;
        duplicateUidBlockReason = '';
    }
    resetWorldState();
    if (asHost && typeof matchMenuAdopt === 'function') matchMenuAdopt();
    let go = document.getElementById('game-over');
    if (go) go.style.display = 'none';
    setLobbyMode(asHost ? 'host' : 'guest');
    let st = document.getElementById('lobby-status');
    if (st) st.textContent = statusText || (asHost ? 'Lobby ready. Configure settings and start when ready.' : 'Waiting for host to start...');
    renderOnlineLobby();
    requestBuildMenuRefresh();
    updateInfoPanel();
    updateSpectateButtonVisibility();
}

function hostPlayAgain() {
    if (!isHost || !isMultiplayer) return;
    _hostRematchPending = null;
    let payloadPlayers = lobbyPlayers.map(p => ({ peerId: p.peerId, name: p.name, color: normalizeLobbyColor(p.color) }));
    connections.forEach(c => c.send({ type: 'RETURN_TO_LOBBY', lobbyPlayers: payloadPlayers, status: 'Host returned everyone to lobby.', m: matchStartSessionId || undefined }));
    returnToOnlineLobby(true, 'Returned to lobby. Configure settings and press Start Game.');
}

// ---------------------------------------------------------------------------
// Rematch: the same match again (same players, teams and settings) in one
// click. Guests can ask for one; everyone sees who did.
// ---------------------------------------------------------------------------
let rematchVotePeerIds = new Set();
let rematchVoteTotal = 0;
let _hostRematchPending = null;
const REMATCH_WAIT_MS = 4000;

// (series: the arena's next round, match_arena.js arenaNext.)
function hostRematch(series = null) {
    if (!isHost || !isMultiplayer) return;
    let waiting = new Set(connections.filter(c => c && c.peer && c.open !== false).map(c => String(c.peer)));
    let session = { series };
    _hostRematchPending = session;
    let payloadPlayers = lobbyPlayers.map(p => ({ peerId: p.peerId, name: p.name, color: normalizeLobbyColor(p.color) }));
    // (The match it ends: a guest already in the next one, this message late,
    // stays there; it left that match for the lobby: audit 2026-10-16, 38.)
    let ended = String(matchStartSessionId || '');
    connections.forEach(c => { try { c.send({ type: 'RETURN_TO_LOBBY', lobbyPlayers: payloadPlayers, rematch: 1, status: series ? `Round ${series.round}` : undefined, m: ended || undefined }); } catch { } });
    // The same match again: its players play, spectators and visitors stay
    // spectators (they were made players: audit 2026-10-16, 39).
    session.roster = new Set(_matchStartPlayerIds);
    if (myPeerId) session.roster.add(String(myPeerId));
    returnToOnlineLobby(true, series ? `Round ${series.round}` : 'Starting rematch…');
    session.waiting = waiting;
    // Whoever is not back by then misses the start (and can join as usual).
    setTimeout(() => { if (_hostRematchPending === session) _hostStartRematch(); }, REMATCH_WAIT_MS);
    if (waiting.size === 0) _hostStartRematch();
}

function hostNoteLobbyReturned(peerId) {
    let pending = _hostRematchPending;
    if (!pending || !pending.waiting) return;
    pending.waiting.delete(String(peerId || ''));
    if (pending.waiting.size === 0) _hostStartRematch();
}

function _hostStartRematch() {
    let session = _hostRematchPending;
    _hostRematchPending = null;
    if (!isHost || gameStarted) return;
    startHostedGame({ roster: session && session.roster && session.roster.size ? session.roster : null, series: (session && session.series) || null });
}

function guestToggleRematchVote() {
    if (isHost) return;
    let hostConn = netGetHostConnection();
    let on = !rematchVotePeerIds.has(String(myPeerId || ''));
    if (on) rematchVotePeerIds.add(String(myPeerId || '')); else rematchVotePeerIds.delete(String(myPeerId || ''));
    if (hostConn) { try { hostConn.send({ type: 'REMATCH_VOTE', on }); } catch { } }
    refreshGameOverRematchUi();
}

function hostNoteRematchVote(peerId, on) {
    if (!isHost || !gameOver) return;
    let pid = String(peerId || '');
    if (!pid) return;
    if (on) rematchVotePeerIds.add(pid); else rematchVotePeerIds.delete(pid);
    rematchVoteTotal = connections.filter(c => c && c.peer && c.open !== false).length;
    let msg = { type: 'REMATCH_STATE', votes: [...rematchVotePeerIds], total: rematchVoteTotal };
    for (let c of connections) { if (c) { try { c.send(msg); } catch { } } }
    refreshGameOverRematchUi();
}

function refreshGameOverRematchUi() {
    let btn = document.getElementById('go-btn-rematch');
    let status = document.getElementById('go-rematch-status');
    let show = isMultiplayer && gameOver;
    if (btn) btn.style.display = show ? 'inline-block' : 'none';
    if (!show) {
        if (status) status.textContent = '';
        // (Solo: a new match with the main menu's settings.)
        if (btn && gameOver) { btn.style.display = 'inline-block'; btn.textContent = 'Play Again'; btn.title = 'A new match with the settings of the main menu'; }
        return;
    }
    if (btn) btn.title = 'Start the same match again, with the same players and settings';
    let votes = rematchVotePeerIds.size;
    let names = [...rematchVotePeerIds].map(pid => {
        let lp = (lobbyPlayers || []).find(p => p && p.peerId === pid);
        return lp ? String(lp.name || '').slice(0, 24) : '';
    }).filter(Boolean);
    if (isHost) {
        if (btn) btn.textContent = votes > 0 ? `Rematch (${votes} want one)` : 'Rematch';
        if (status) status.textContent = names.length ? `${names.join(', ')} ${names.length === 1 ? 'wants' : 'want'} a rematch.` : 'Rematch starts the same match again; Lobby lets you change settings first.';
    } else {
        let mine = rematchVotePeerIds.has(String(myPeerId || ''));
        if (btn) btn.textContent = mine ? 'Rematch requested ✓' : 'Ask for rematch';
        if (status) status.textContent = (names.length ? `Rematch requested by ${names.join(', ')}. ` : '') + 'Waiting for the host to start a new match…';
    }
}

// The network timing is always automatic (set from measured ping and
// stability during the match): its fields are shown greyed out.
function syncNetAutoMenuState() {
    for (let id of ['cfg-tick-rate', 'cfg-pipeline-delay']) {
        let el = document.getElementById(id);
        if (!el) continue;
        el.disabled = true;
        if (el.style) el.style.opacity = '0.45';
        el.title = 'Automatic: set from measured ping and stability during the match.';
        let row = typeof el.closest === 'function' ? el.closest('.lobby-setting-row') : null;
        if (row && row.style) row.style.opacity = '0.6';
    }
}

// "Play", with the experimental features: a lobby of one's own, nothing online yet. AIs are added there, players
// invited (hostOnlineGame: from then on it is a host's lobby), or neither.
let _lobbyRoomKept = false; // (Open again after its match; not once left by Back.)
function openLobbyRoom() {
    isHost = false;
    _lobbyRoomKept = true;
    _setLobbyStatus('', '#4af');
    setLobbyMode('room');
    renderOnlineLobby();
    const start = document.getElementById('btn-start-online');
    if (start) start.focus();
}
function lobbyStart() { if (lobbyUiMode === 'room') startSoloGame(); else startHostedGame(); }

// (copy: the invite link copied once there is one, where the browser lets it.)
function hostOnlineGame({ copy = false } = {}) {
    isHost = true;
    duplicateUidBlocked = false;
    duplicateUidBlockReason = '';
    remoteMatchRunning = false;
    _clearGuestJoinTimeout();
    setLobbyMode('host');
    document.getElementById('lobby-status').textContent = 'Creating game...';
    document.getElementById('btn-online').disabled = true;
    let startBtn = document.getElementById('btn-start-online');
    startBtn.style.display = 'inline-block';
    startBtn.disabled = true;
    initPeer({ mode: 'host', peerId: generateGameSessionId() }, id => {
        let myName = setLocalPreferredName(localPreferredName || defaultLobbyName(id));
        lobbyPlayers = [{ peerId: id, name: myName, color: TEAM_PRESET_COLORS[0], uid: (localPersistentPeerId || id) }];
        peerPresenceById = { [id]: true };
        peerUidByPeerId[id] = localPersistentPeerId || id;
        // Update URL with game ID (without reloading)
        const inviteUrl = buildInviteUrl(id);
        if (inviteUrl) {
            window.history.replaceState({}, '', inviteUrl);
        }
        document.getElementById('lobby-status').textContent = 'Lobby created. Waiting for players...';
        document.getElementById('btn-copy-link').style.display = 'inline-block';
        renderOnlineLobby();
        if (copy) copyGameLink(false);
    });
}

// (opts.roster: who plays, by peer id (a rematch: the last match's players);
// everyone else connected stays in the lobby and may spectate.)
function startHostedGame(opts = null) {
    // (With an AI to play against, nobody else has to be there; who comes later may watch.)
    if (!isHost || (connections.length === 0 && !lobbyAis.length && !lobbyLocals.length)) return;
    let connectedPeerIds = connections
        .filter(c => c && c.peer)
        .map(c => String(c.peer));
    let lobbyPeerSet = new Set((lobbyPlayers || []).map(p => String((p && p.peerId) || '')));
    let missingPeers = connectedPeerIds.filter(pid => !!pid && !lobbyPeerSet.has(pid));
    if (missingPeers.length > 0) {
        document.getElementById('lobby-status').textContent = 'Still syncing lobby players. Please wait a moment and press Start again.';
        return;
    }
    let roster = opts && opts.roster instanceof Set ? opts.roster : null;
    let connectedSet = new Set(connectedPeerIds);
    let startPlayers = lobbyPlayers.filter(p => p && (p.peerId === myPeerId || (connectedSet.has(String(p.peerId)) && (!roster || roster.has(String(p.peerId))))));
    let preSetup = computeTeamSetupFromPlayers(startPlayers);
    const ais = lobbyAiSettle(new Set(startPlayers.map(p => preSetup.teamByPeer[p.peerId])));
    const locals = lobbyLocals.map(l => l.t);
    preSetup = withAiTeams(preSetup, [...ais, ...locals]);
    if (preSetup.activeTeamIds.length < 2) {
        document.getElementById('lobby-status').textContent = 'Need at least 2 different team colors to start, or an AI.';
        return;
    }
    // (Votes and the arena's shop come first: match_draft.js; it calls this again with their outcome.)
    if (localKeysFirst(opts, () => startHostedGame({ ...(opts || {}), keysSet: true }))) return;
    if (!(opts && opts.start)) { lobbyMatchBegin(preSetup.activeTeamIds, opts, false, start => startHostedGame({ ...(opts || {}), start })); return; }
    let startBtn = document.getElementById('btn-start-online');
    let prepareSent = '', startSent = false;
    const startFailed = err => {
        _hostMatchStarting = false;
        console.error('[STARTUP] Failed to start hosted game', err);
        // (Once START_GAME went out the match is the guests' too: a later failure is the match's, not the start's.)
        if (startSent) return;
        // (Guests told to prepare wait for this start: told it is off. Before: they stayed on "Waiting for host to
        // generate world" until another start or the session's end. Also after this page's own startGame ran: the
        // start text failed to build (audit row 89), the host waited at tick 0 in a match nobody else had.)
        const sid = prepareSent;
        if (sid) connections.forEach(c => { if (c && c.peer) try { c.send({ type: 'START_GAME_CANCEL', startSessionId: sid }); } catch { } });
        prepareSent = '';
        _matchStartPlayerStatuses = null;
        if (gameStarted && sid && String(matchStartSessionId || '') === sid) { try { returnToOnlineLobby(true, 'Failed to start game. Check console and try again.'); } catch (e) { console.error(e); } }
        setMatchLoadOverlay(false);
        startBtn.disabled = false;
        let st = document.getElementById('lobby-status');
        if (st) {
            st.textContent = 'Failed to start game. Check console and try again.';
            st.style.color = '#f66';
        }
    };
    startBtn.disabled = true;
    document.getElementById('lobby-status').textContent = 'Starting game...';
    _hostMatchStarting = true;
    // The match's rules, read from the menu now: the prepare below carries
    // them (it carried this page's rules from before the menu was read).
    let menuText = '';
    try {
        menuText = typeof matchMenuText === 'function' ? matchMenuText() : '';
        draftReadConfig(opts.start.S);
        AI_TEAMS = ais.slice(); AI_SETUP = aiSetupValid(lobbyAiSetup, AI_TEAMS);
        localMatchPrepare(preSetup.teamByPeer[myPeerId], locals, true);
        matchModePrepare(preSetup.activeTeamIds, opts.start.shop);
        // Run the host's config through the same transport path guests
        // use, so both sides normalize it identically.
        let menuTickRate = TICK_RATE, menuPipeline = LOCKSTEP_PIPELINE_MIN, menuStrict = lockstepStrictDebugMode;
        applyEditableRuntimeConfigObject(serializeEditableRuntimeConfigForTransport(), { fromTransport: true });
        applyTimingConfig(menuTickRate, menuPipeline);
        lockstepStrictDebugMode = menuStrict;
    } catch (err) { startFailed(err); return; }

    // Initialize session/player metadata immediately so we can broadcast a prepare signal to clients
    // before the heavy world-generation work begins.
    matchStartSessionId = generateGameSessionId();
    if (typeof netNoteMatchLoading === 'function') netNoteMatchLoading();
    // (This start's number: increasing on this host page. A guest drops a start older than one it saw: audit row 116.)
    _hostStartSeq = Math.max(_hostStartSeq + 1, Date.now());
    _matchStartPlayerIds = new Set(startPlayers.map(p => String(p.peerId)));
    matchStartLobbyPlayers = startPlayers.map(p => ({
        peerId: p.peerId, name: p.name,
        color: normalizeLobbyColor(p.color),
        uid: String((p && p.uid) || getPeerProfileUid(p && p.peerId) || '')
    }));

    // Build per-player status map. Host starts as 'preparing'; clients are 'preparing' until they load.
    _matchStartPlayerStatuses = {};
    for (let p of matchStartLobbyPlayers) {
        if (p && p.peerId) _matchStartPlayerStatuses[p.peerId] = 'preparing';
    }

    // Show the overlay on the host immediately.
    setMatchLoadOverlay(true, 'Preparing Match', 'Generating world and synchronizing data\u2026');

    // Tell clients to show their overlay right away (before the snapshot even arrives).
    let preparePayload = {
        type: 'START_GAME_PREPARE',
        sessionId: matchStartSessionId,
        n: _hostStartSeq,
        startSessionId: matchStartSessionId,
        lobbyPlayers: matchStartLobbyPlayers,
        // (The match's rules: a guest makes its model views for them while
        // this host makes the world.)
        editableConfig: typeof serializeEditableRuntimeConfigForTransport === 'function' ? serializeEditableRuntimeConfigForTransport() : null
    };
    let sendPreparePayload = () => {
        connections.forEach(c => { if (c && c.peer) try { c.send(preparePayload); } catch { } });
    };
    sendPreparePayload();
    prepareSent = String(matchStartSessionId || '');

    // Yield once so the loading overlay can paint before heavy world generation begins.
    setTimeout(async () => {
        try {
            activeTeamIds = preSetup.activeTeamIds;
            teamColorById = preSetup.teamColorById;
            await prepareMatchStart();
            // (While it prepared, its network peer closed, or every other player of the start left: no start. It
            // started alone, waited for the absent guest, and won: audit row 118.)
            {
                const others = matchStartLobbyPlayers.map(p => String((p && p.peerId) || '')).filter(pid => pid && pid !== myPeerId);
                const linked = others.filter(pid => connections.some(c => c && c.peer === pid && c.open !== false));
                if (!peer || peer.destroyed || (others.length > 0 && linked.length === 0)) { startFailed(new Error('the other players left before the match was made')); return; }
            }
            gameSeed = Date.now();
            // matchStartSessionId and matchStartLobbyPlayers already set above.
            removedFromMatchPeerIds = new Set();
            lockstepHistoryByTick = {};
            matchRoleByPeerId = {};
            matchRoleByUid = {};
            for (let p of matchStartLobbyPlayers) {
                if (!p || !p.peerId) continue;
                matchRoleByPeerId[p.peerId] = 'playing';
                let uid = getPeerProfileUid(p.peerId);
                if (uid) matchRoleByUid[uid] = 'playing';
            }
            matchStartExpectedReadyPeerIds = matchStartLobbyPlayers
                .map(p => (p && p.peerId) ? String(p.peerId) : '')
                .filter(pid => !!pid && pid !== myPeerId && normalizeMatchRole(matchRoleByPeerId[pid], '') === 'playing');
            matchStartReadyByPeerId = {};
            for (let pid of matchStartExpectedReadyPeerIds) matchStartReadyByPeerId[pid] = false;
            // matchStartWaitingForReady is set AFTER startGame() because resetWorldState() (called
            // inside startGame()) clears it back to false. Setting it here would be overwritten.
            matchStartConfig = {
                // (What this match is made again of, by whoever is the host then: menu_setup.js matchMenuAdopt.)
                menu: menuText || undefined,
                gridW: GRID_W,
                gridH: GRID_H,
                mineDensity: RESOURCE_MINE_DENSITY,
                goldCount: GOLD_MINE_COUNT,
                goldMin: GOLD_MINE_MIN,
                goldMax: GOLD_MINE_MAX,
                goldArea: GOLD_MINE_AREA,
                fullVis: fullVisibility,
                teamHistory: teamVisibilityHistory,
                gameMode: gameMode,
                maxPop: CONFIG_MAX_POP,
                maxBuildings: CONFIG_MAX_BUILDINGS,
                startingMoney: STARTING_MONEY,
                startingAstar: STARTING_ASTAR,
                shrines: !!SHRINES_ENABLED,
                manualStacking: !!MANUAL_STACKING_ENABLED,
                mapType: MAP_TYPE,
                voidDensity: VOID_DENSITY,
                tickRate: TICK_RATE,
                pipelineDelay: LOCKSTEP_PIPELINE_MIN,
                exactLockstep: !!lockstepStrictDebugMode,
                thingStatsRecalcIntervalSeconds: THING_STATS_RECALC_INTERVAL_SECONDS,
                unitEffectiveStatsRecalcTicks: UNIT_EFFECTIVE_STATS_RECALC_TICKS,
                astarIterBudgetPerPlayerTick: ASTAR_ITER_BUDGET_PER_PLAYER_TICK,
                workerAiTickDelay: WORKER_AI_TICK_DELAY,
                researchCostExp: RESEARCH_COST_EXP,
                researchWorkExp: RESEARCH_WORK_EXP,
                researchWorkBase: RESEARCH_WORK_BASE,
                maxThingLevel: MAX_THING_LEVEL,
                maxResearchLevel: MAX_RESEARCH_LEVEL,
                startingResources: cloneStartingResourcesConfig(),
                editableConfig: serializeEditableRuntimeConfigForTransport(),
                simRules: netSimRulesOfPage(),
            };
            let setup = preSetup;
            activeTeamIds = setup.activeTeamIds;
            teamColorById = setup.teamColorById;
            localPlayerId = resolveLocalPlayerTeamId(setup);
            isMultiplayer = true;

            // Save the startup tracking vars before startGame(), because resetWorldState() (called
            // inside startGame()) clears matchStartSessionId, matchStartExpectedReadyPeerIds,
            // matchStartReadyByPeerId, and matchStartWaitingForReady.
            let _savedSessionId = matchStartSessionId;
            let _savedExpectedPeerIds = matchStartExpectedReadyPeerIds.slice();
            let _savedReadyByPeerId = { ...matchStartReadyByPeerId };

            // With the simulation worker the page makes the map only and the
            // worker makes the match (sim_client.js simClientCreateMatch),
            // the start text for the guests too.
            let hostWorker = typeof simClientWillTakeMatch === 'function' && simClientWillTakeMatch();
            // Restore the startup tracking state that resetWorldState() wiped.
            const restoreTracking = () => {
                matchStartSessionId = _savedSessionId;
                matchStartExpectedReadyPeerIds = _savedExpectedPeerIds.slice();
                matchStartReadyByPeerId = { ..._savedReadyByPeerId };
                matchStartWaitingForReady = _savedExpectedPeerIds.length > 0;
            };

            initAudio();
            startGameSkipStarters = hostWorker;
            try { startGame(); } finally { startGameSkipStarters = false; }
            restoreTracking();

            // Host world is generated: ready once its simulation has it too
            // (the worker loads the start text below; _hostShowOwnLoadStatus).
            if (_matchStartPlayerStatuses && myPeerId) _matchStartPlayerStatuses[myPeerId] = 'loading';

            // Terrain travels too: guests must not depend on generating the
            // exact same map (floating-point differences between browsers).
            // Guests restore this snapshot over their generated world; the host
            // restores the same text so the match starts identical everywhere
            // (fields the snapshot rebuilds would otherwise differ on the host).
            // (The page's own match: no worker, or one that could not make it.)
            const pageStart = remake => {
                if (remake) { startGame(); restoreTracking(); }
                let text = snapJson(buildHostAuthoritativeStateSnapshot({
                    includeConfig: false,
                    includeStaticMapState: true,
                    includeGridTypes: true
                }));
                applyAuthoritativeStateSnapshot(snapParse(text));
                return text;
            };
            let startSessionId = matchStartSessionId;
            let matchPeerIds = new Set(matchStartLobbyPlayers.map(p => String(p.peerId || '')));
            const sendStart = startSnapshotText => {
                if (!gameStarted || matchStartSessionId !== startSessionId) return;
                // (No start text: its build failed, the start is off on every side, startFailed.)
                if (!startSnapshotText) { startFailed(new Error('no start snapshot')); return; }
                _hostShowOwnLoadStatus(matchStartSessionId);
                netEncodeSnapshotText(startSnapshotText).catch(err => { startFailed(err); return null; }).then(payload => {
                    if (!payload || !gameStarted || matchStartSessionId !== startSessionId) return;
                    startSent = true;
                    if (typeof netCheckpointNoteStart === 'function') netCheckpointNoteStart(startSessionId, startSnapshotText);
                    netCounters.snapshotBytes = netSnapshotPayloadBytes(payload);
                    let msg = {
                        type: 'START_GAME', seed: gameSeed, rules: SIM_RULES_REVISION,
                        startSessionId, n: _hostStartSeq,
                        lobbyPlayers: matchStartLobbyPlayers,
                        roleByPeer: buildHostRoleSnapshot(),
                        presenceByPeer: buildHostPresenceSnapshot(),
                        sp: hostMatchStartPlayersWire(),
                        cfg: matchStartConfig,
                        snapshotPayload: payload
                    };
                    // (Kept while the start waits: sent again to a player whose beat says it has none, row 127.)
                    _hostStartSent = { sid: startSessionId, msg, payload, text: startSnapshotText, at: performance.now(), resentTo: {} };
                    for (let c of connections) {
                        // Players who joined after the start was pressed stay in
                        // the lobby and may spectate.
                        if (!c || !c.peer || !matchPeerIds.has(String(c.peer))) continue;
                        try { c.send({ ...msg, snapshotPayload: netSnapshotPayloadForPeer(c.peer, payload, startSnapshotText) }); } catch { }
                    }
                    broadcastLobbyState(true);
                });
                // (From the guests' start on: the worker's making of the match is
                // not theirs to wait out.)
                _armMatchStartReadyTimeout(startSessionId);
            };
            // (Every way the start text can fail ends in startFailed: a throw in a promise's callback went nowhere.)
            const pageStartSafe = remake => { try { return pageStart(remake); } catch (err) { startFailed(err); return null; } };
            const made = hostWorker && simClientCreateMatch({ startText: true, onFail: () => { const t = pageStartSafe(true); if (t) sendStart(t); } });
            if (made) made.then(t => { try { sendStart(t); } catch (err) { startFailed(err); } }, () => { });
            else { const t = pageStartSafe(hostWorker); if (t) sendStart(t); }
            if (!made) hostWorker = false;
            // (The match runs: gameStarted keeps the teams from here.)
            _hostMatchStarting = false;

            if (matchStartWaitingForReady) {
                // Show the player-list overlay; host clicks "Start Game" when all are ready.
                setMatchLoadOverlay(true, 'Waiting for Players', 'Waiting for players to load\u2026');
            } else {
                // Solo — nobody to wait for, start immediately (once its
                // simulation has the world).
                _matchStartPlayerStatuses = null;
                if (hostWorker) _matchLoadOverlayUntilRunning(); else setMatchLoadOverlay(false);
            }
        } catch (err) {
            startFailed(err);
        }
    }, 0);
}

function joinGame(hostId, opts = null) {
    seatTeams = [];
    if (!hostId) return;
    if (duplicateUidBlocked) {
        setLobbyMode('guest');
        let st = document.getElementById('lobby-status');
        if (st) {
            st.textContent = duplicateUidBlockReason || 'This profile is already connected in another tab/window.';
            st.style.color = '#f66';
        }
        updateSpectateButtonVisibility();
        return;
    }
    let rejoin = !!(opts && opts.rejoin);
    isHost = false;
    // The silence watchdog measures from this join, not from whenever we
    // last heard this peer (possibly in another role).
    let joinLink = netLinkStatsByPeer[String(hostId)];
    if (joinLink) joinLink.lastHeardAt = performance.now();
    _guestLeavingLobby = false;
    if (!rejoin) {
        pendingJoinAsSpectator = false;
        remoteMatchRunning = false;
        setLobbyMode('guest');
        document.getElementById('btn-copy-link').style.display = 'none';
        document.getElementById('btn-start-online').style.display = 'none';
    }
    _setLobbyStatus(rejoin ? 'Reconnecting to host...' : 'Connecting to host...', '#4af');
    let previousPeerId = myPeerId;
    let reuseId = rejoin && !(opts && opts.freshId) ? myPeerId : undefined;
    _armGuestJoinTimeout(hostId, rejoin);
    initPeer({ mode: 'guest', roomId: hostId, peerId: reuseId, joinOpts: opts }, () => {
        let me = (lobbyPlayers || []).find(p => p && (p.peerId === myPeerId || (previousPeerId && p.peerId === previousPeerId)));
        if (!rejoin || !me) {
            lobbyPlayers = [{ peerId: myPeerId, name: setLocalPreferredName(localPreferredName || defaultLobbyName(myPeerId)), color: '' }];
            me = lobbyPlayers[0];
        } else if (me.peerId !== myPeerId) {
            me.peerId = myPeerId;
        }
        peerPresenceById = { ...peerPresenceById, [myPeerId]: true };
        clearPeerRemovedFromMatch(myPeerId);
        if (!gameStarted) renderOnlineLobby();
        // A reloaded page may know the match moved (or that it hosted it).
        if (!rejoin && joinWithMatchRecord(hostId)) return;
        // (fullSync: this page has no state of the match to resume from, its
        // simulation lost: the whole match, as a reload gets it.)
        let fullSync = !!(opts && opts.fullSync);
        let migrate = !!(opts && opts.migrate) && !fullSync;
        // Moving the match: say which successors we found unreachable.
        let failed = migrate && hostMigration ? hostMigration.candidates.slice(0, hostMigration.index) : [];
        let conn = peer.connect(hostId, { metadata: { migrate, sessionId: gameStarted ? matchStartSessionId : '', failed } });
        setupConnection(conn);
        let sendLobbyJoin = () => {
            if (!conn.open) return;
            let desiredRole = (gameStarted && (localDefeated || spectateMode !== 'none')) ? 'spectating' : 'playing';
            conn.send({
                type: 'LOBBY_JOIN', name: me.name, color: me.color || null, desiredRole, uid: localPersistentPeerId || myPeerId,
                // (Its key: the id stands only with it, see profileUidFromKey.)
                uidKey: localPersistentPeerId ? localProfileKey : '',
                caps: netLocalCapabilities(),
                rules: SIM_RULES_REVISION,
                migrate,
                // A client that still runs the match can resume from its tick. (Not one whose simulation was
                // lost: it has no world at that tick; the whole match, audit row 122.)
                resumeTick: gameStarted && !fullSync && !(typeof simClientLostPending === 'function' && simClientLostPending()) ? currentTick : -1,
                sessionId: gameStarted ? matchStartSessionId : ''
            });
        };
        conn.on('open', () => {
            sendLobbyJoin();
            if (guestReconnectTimer) {
                clearTimeout(guestReconnectTimer);
                guestReconnectTimer = null;
            }
            if (!gameStarted) _setLobbyStatus('Connected! Waiting for host to start...', '#4af');
            updateSpectateButtonVisibility();
        });
    });
}

let _guestJoinTimeoutHandle = null;
let _guestLeavingLobby = false;
let lobbyUiMode = 'main';

function _clearGuestJoinTimeout() {
    if (_guestJoinTimeoutHandle) clearTimeout(_guestJoinTimeoutHandle);
    _guestJoinTimeoutHandle = null;
}

// A link to a game that no longer exists must not leave the player stuck on
// "Connecting...": give up after a while and go back to the menu.
function _armGuestJoinTimeout(hostId, rejoin) {
    _clearGuestJoinTimeout();
    _guestJoinTimeoutHandle = setTimeout(() => {
        _guestJoinTimeoutHandle = null;
        if (isHost || String(wsHostId || '') !== String(hostId || '')) return;
        let hostConn = netGetHostConnection();
        if (hostConn && hostConn.open !== false && (gameStarted || lobbyPlayers.length > 1)) return;
        if (gameStarted) {
            // Mid-match: let the reconnect loop keep trying. Untracked first,
            // so closing it does not count as a second failure.
            connections = connections.filter(c => c !== hostConn);
            try { if (hostConn) hostConn.close(); } catch { }
            scheduleGuestAutoReconnect('Host not reachable');
            return;
        }
        if (tryRecoverMatchFromRecord(hostId)) return;
        _returnToMainMenuWithStatus('Could not reach the game host. The game may have ended or the link is wrong.', '#f66');
    }, rejoin ? _guestRejoinTimeoutMs() : 15000);
}

// A reconnect attempt that has not opened by now went into a dead route.
// Opening takes a few round trips (signaling, ICE, DTLS), so slow links get
// longer before the attempt is abandoned for a fresh one.
function _guestRejoinTimeoutMs() {
    let link = netGetLinkStats(wsHostId);
    let rtt = link ? netRttBudgetMs(link) : NaN;
    return Number.isFinite(rtt) ? Math.max(3000, Math.min(10000, rtt * 8)) : 5000;
}

function _clearInviteParamsFromUrl() {
    try {
        let url = new URL(window.location.href);
        if (!url.searchParams.has('game') && !url.searchParams.has('room')) return;
        url.searchParams.delete('game');
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
    } catch { }
}

// Tear down the online session and show the main menu (play solo / online).
function _returnToMainMenuWithStatus(statusText = '', color = '#fa4') {
    overlaySettingsUse(false);
    lobbyDraftDrop();
    _matchLoadGen++;
    _clearGuestJoinTimeout();
    _stopMatchCountdown();
    _matchStartPlayerStatuses = null;
    if (guestReconnectTimer) { clearTimeout(guestReconnectTimer); guestReconnectTimer = null; }
    guestReconnectAttempt = 0;
    networkSessionEpoch++;
    let oldPeer = peer;
    peer = null;
    let oldConnections = connections;
    connections = [];
    for (let c of oldConnections) { try { c.close(); } catch { } }
    try { if (oldPeer) oldPeer.destroy(); } catch { }
    let wasInMatch = gameStarted;
    isHost = false;
    isMultiplayer = false;
    lobbyPlayers = [];
    matchStartLobbyPlayers = [];
    peerPresenceById = {};
    remotePresenceByPeerId = {};
    remoteRoleByPeerId = {};
    remoteLatencyByPeerId = {};
    remoteMatchRunning = false;
    pendingJoinAsSpectator = false;
    wsHostId = null;
    wsRoomId = null;
    resetNetQualityState();
    if (wasInMatch) {
        gameStarted = false;
        gameOver = false;
        winner = -1;
        localDefeated = false;
        spectateMode = 'none';
        resetWorldState();
        if (typeof stopBackgroundMusic === 'function') { try { stopBackgroundMusic(); } catch { } }
    }
    if (typeof simClientRenew === 'function') simClientRenew();
    setMatchLoadOverlay(false);
    let go = document.getElementById('game-over');
    if (go) go.style.display = 'none';
    _clearInviteParamsFromUrl();
    if (typeof matchMenuDrop === 'function') matchMenuDrop();
    setLobbyMode('main');
    let waiting = document.getElementById('lobby-waiting');
    if (statusText && waiting) {
        // Keep the reason visible above the main menu buttons.
        waiting.style.display = 'block';
        let players = document.getElementById('lobby-players');
        if (players) players.innerHTML = '';
        ['btn-copy-link', 'btn-invite', 'btn-start-online', 'btn-spectate-online', 'btn-lobby-leave'].forEach(id => {
            let el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
    }
    _setLobbyStatus(statusText || '', color);
    // (Its lobby is where the next match is made: settings, AIs, players, Start.)
    if (wasInMatch && !statusText && _lobbyRoomKept && menuExperimentalOn()) openLobbyRoom();
    if (typeof updateInfoPanel === 'function') updateInfoPanel();
}

// Lobby "Leave"/"Close Lobby" button.
function leaveOnlineLobby() {
    _lobbyRoomKept = false;
    if (lobbyUiMode === 'room') { setLobbyMode('main'); return; }
    clearMatchRecord();
    if (isHost) {
        for (let c of connections) {
            try { c.send({ type: 'HOST_CLOSED_LOBBY', reason: 'The host closed the lobby.' }); } catch { }
        }
    } else {
        _guestLeavingLobby = true;
        let hostConn = netGetHostConnection();
        if (hostConn) { try { hostConn.send({ type: 'LOBBY_LEAVE' }); } catch { } }
    }
    // Give the goodbye message a moment before the links close.
    let epoch = networkSessionEpoch;
    setTimeout(() => {
        if (epoch !== networkSessionEpoch) return;
        _returnToMainMenuWithStatus('');
    }, 150);
    connections = connections.slice();
}

// Leave a running (or finished) match and return to the main menu.
function leaveMultiplayerToMainMenu(statusText = '') {
    clearMatchRecord();
    if (!isMultiplayer) {
        _returnToMainMenuWithStatus(statusText);
        return;
    }
    if (isHost) {
        for (let c of connections) {
            try { c.send({ type: 'HOST_CLOSED_LOBBY', reason: gameStarted && !gameOver ? 'The host left the match.' : 'The host closed the lobby.', migrate: !!(gameStarted && !gameOver) }); } catch { }
        }
    } else {
        _guestLeavingLobby = true;
        let hostConn = netGetHostConnection();
        if (hostConn && gameStarted && !gameOver && !localDefeated) {
            // Leaving counts as resigning, so the match can continue.
            try { hostConn.send({ type: 'MATCH_ROLE_UPDATE', role: 'spectating', m: matchStartSessionId || undefined }); } catch { }
        }
        if (hostConn) { try { hostConn.send({ type: 'LOBBY_LEAVE' }); } catch { } }
    }
    let epoch = networkSessionEpoch;
    setTimeout(() => {
        if (epoch !== networkSessionEpoch) return;
        _returnToMainMenuWithStatus(statusText);
    }, 150);
}

// Host: players who never report "loaded" are dropped so the rest can start.
// Host: players still loading the start are waited for while they say so
// (START_GAME_LOADING, every 2 s while they load: _guestStartLoadingBeat);
// one silent for MATCH_START_SILENT_MS (or loading past
// MATCH_START_MAX_MS) starts without the match. It dropped every player
// not ready 45 s after the start, however busy it was loading: the host's
// own model views take ~30-60 s, the guests' theirs after that, and on a
// slower machine (or three tabs on one) they were taken out of their own
// match, their teams resigned.
const MATCH_START_SILENT_MS = 45000, MATCH_START_MAX_MS = 600000;
let _matchStartHeardAt = {};
// Host: the start it sent while the start waits for its players (null otherwise).
let _hostStartSent = null;
// (has === false: the guest's beat says its START_GAME never came (a send that failed, a lost message). Its beat
// alone kept the host waiting ten minutes, then the player was dropped: audit row 127. The start again, at most every
// 4 s per player, once 4 s passed since it went.)
function hostNoteStartLoading(pid, sessionId, has) {
    if (!isHost || !pid || (sessionId && matchStartSessionId && String(sessionId) !== String(matchStartSessionId))) return;
    const now = performance.now();
    _matchStartHeardAt[String(pid)] = now;
    const s = _hostStartSent;
    if (has !== false || !s || !matchStartWaitingForReady || s.sid !== String(matchStartSessionId || '') || now - s.at < 4000) return;
    if (now - (s.resentTo[pid] || 0) < 4000) return;
    const c = connections.find(c => c && c.peer === String(pid) && c.open !== false);
    if (!c) return;
    s.resentTo[pid] = now;
    netCounters.startResends = (netCounters.startResends | 0) + 1;
    logLockstepWarning('A player has no match start; sending it again', { peerId: String(pid) });
    try { c.send({ ...s.msg, roleByPeer: buildHostRoleSnapshot(), presenceByPeer: buildHostPresenceSnapshot(), snapshotPayload: netSnapshotPayloadForPeer(c.peer, s.payload, s.text) }); } catch { }
}
function _armMatchStartReadyTimeout(sessionId) {
    const startedAt = performance.now();
    const check = () => {
        if (!isHost || !gameStarted || !matchStartWaitingForReady || matchStartSessionId !== sessionId) return;
        const now = performance.now();
        let missing = (matchStartExpectedReadyPeerIds || []).filter(pid => !matchStartReadyByPeerId[pid]
            && (now - Math.max(startedAt, _matchStartHeardAt[pid] || 0) > MATCH_START_SILENT_MS || now - startedAt > MATCH_START_MAX_MS));
        if (missing.length) logLockstepWarning('Players did not finish loading; starting without them', { missing });
        for (let pid of missing) {
            matchStartExpectedReadyPeerIds = matchStartExpectedReadyPeerIds.filter(x => x !== pid);
            delete matchStartReadyByPeerId[pid];
            if (_matchStartPlayerStatuses) delete _matchStartPlayerStatuses[pid];
            hostRemovePlayerFromMatch(pid);
        }
        // (Also with nobody to drop: everyone left may be ready.)
        _hostStartWaitReevaluate();
        if (matchStartWaitingForReady && !_matchStartCountdownHandle) setTimeout(check, 2000);
    };
    setTimeout(check, 2000);
}
// Guest: while it loads a start (from START_GAME_PREPARE until it says it is
// ready), it tells the host every 2 s.
let _guestStartLoadingTimer = 0;
// Guest: the start whose START_GAME came (its prepare arriving later is old).
let _guestStartTakenSessionId = '';
// Guest: its START_GAME_READY once loaded (by start): the beat says that from then on.
let _guestStartReady = null;
function _guestStartLoadingBeat(sessionId, on) {
    if (_guestStartLoadingTimer) { clearInterval(_guestStartLoadingTimer); _guestStartLoadingTimer = 0; }
    if (!on || isHost) return;
    const until = performance.now() + MATCH_START_MAX_MS;
    const beat = () => {
        // (Until its match runs, another start comes, or ten minutes.)
        const mine = String(matchStartSessionId || '') === String(sessionId || '');
        if (isHost || performance.now() > until || (mine && gameStarted && !matchStartWaitingForReady)) { _guestStartLoadingBeat(null, false); return; }
        const c = netGetHostConnection();
        const ready = _guestStartReady && mine && _guestStartReady.sid === String(sessionId || '') ? _guestStartReady.msg : null;
        // (has: whether its START_GAME came: the host sends it again when not, row 127.)
        if (c) { try { c.send(ready || { type: 'START_GAME_LOADING', startSessionId: sessionId, has: _guestStartTakenSessionId === String(sessionId || '') }); } catch { } }
    };
    beat();
    _guestStartLoadingTimer = setInterval(beat, 2000);
}

// Guest: while it loads a live join (from its START_GAME until it says
// JOIN_APPLIED), it tells the host every 2 s (JOIN_LOADING, with the join's
// number): the host does not wait for its input meanwhile, however long the
// load takes (it did after 30 s: audit 2026-10-17, 45). Until applied, this
// load ends (another, leaving), or ten minutes.
let _guestJoinLoadingTimer = 0;
// Guest: the number of a join it got but could not use (-1: none), named in its requests for the match
// (main.js requestHardLockstepResync) until a join takes.
let netGuestFailedJoin = -1;
// Guest: a live join it could not restore, with no match running to ask a repair from (its reload's first join):
// the match asked for again every 4 s (naming the failed join), until another load starts, or ten tries.
// Guest: a live join (playing or spectating) whose restore threw: no longer loading (its beat kept the failed join
// alive at the host, which took every request for a repeat of it: ten minutes lost, audit row 91), and named as
// failed in the request, so the host sends another at once: resyncHostJoinInFlight.
function _guestJoinApplyFailed(data, taken) {
    if (!(data && Number.isFinite(data.joinTick)) || !_guestStartCurrent(taken)) return;
    _guestJoinLoadingBeat(-1);
    netGuestFailedJoin = Math.floor(Number(data.g));
    lockstepResyncRequestedAt = 0;
    // (A page with no match (a reload's first join) asks no repair the usual way (gameStarted): asked here until a
    // load starts.)
    _guestAskAfterFailedJoin(_matchLoadGen);
}
function _guestAskAfterFailedJoin(loadGen, tries = 0) {
    if (isHost || _matchLoadGen !== loadGen || tries >= 10 || gameStarted) return;
    const c = netGetHostConnection();
    if (c) { try { c.send({ type: 'REQUEST_MATCH_SYNC', tick: currentTick, reason: 'join failed', failedJoin: netGuestFailedJoin >= 0 ? netGuestFailedJoin : undefined, m: matchStartSessionId || undefined }); } catch { } }
    setTimeout(() => _guestAskAfterFailedJoin(loadGen, tries + 1), 4000);
}
function _guestJoinLoadingBeat(loadGen, gen, still = null) {
    if (_guestJoinLoadingTimer) { clearInterval(_guestJoinLoadingTimer); _guestJoinLoadingTimer = 0; }
    if (!(loadGen >= 0) || isHost) return;
    const until = performance.now() + MATCH_START_MAX_MS;
    const beat = () => {
        if (isHost || _matchLoadGen !== loadGen || performance.now() > until || (still && !still())) { _guestJoinLoadingBeat(-1); return; }
        const c = netGetHostConnection();
        if (c) { try { c.send({ type: 'JOIN_LOADING', j: Math.max(0, Math.floor(Number(gen) || 0)) }); } catch { } }
    };
    beat();
    _guestJoinLoadingTimer = setInterval(beat, 2000);
}

function readConfigFromMenu() {
    refreshResourceAbundanceMenu();
    // Zero is a valid resource configuration. Only missing/invalid input uses
    // the fallback; truthiness silently restored mines and starting resources.
    let readResource = (id, fallback, integer = true) => {
        let el = document.getElementById(id);
        let raw = el ? String(el.value).trim() : '';
        let value = raw === '' ? NaN : Number(raw);
        return Number.isFinite(value) ? Math.max(0, integer ? Math.floor(value) : value) : fallback;
    };
    [GRID_W, GRID_H] = menuMapSize(80);
    WORLD_W = GRID_W * TILE; WORLD_H = GRID_H * TILE;
    RESOURCE_MINE_DENSITY = normalizeResourceMineDensity((document.getElementById('cfg-mine-density') || {}).value);
    GOLD_MINE_COUNT = readResource('cfg-gold-count', 18);
    GOLD_MINE_MIN = readResource('cfg-gold-min', 500);
    GOLD_MINE_MAX = Math.max(GOLD_MINE_MIN, readResource('cfg-gold-max', 1500));
    ASTAR_MINE_COUNT = readResource('cfg-astar-mine-count', ASTAR_MINE_COUNT);
    ASTAR_MINE_MIN = readResource('cfg-astar-mine-min', ASTAR_MINE_MIN);
    ASTAR_MINE_MAX = Math.max(ASTAR_MINE_MIN, readResource('cfg-astar-mine-max', ASTAR_MINE_MAX));
    fullVisibility = document.getElementById('cfg-full-vis').value === 'full';
    teamVisibilityHistory = document.getElementById('cfg-full-vis').value === 'history';
    gameMode = document.getElementById('cfg-gamemode').value || 'destroy';
    CONFIG_MAX_POP = Math.max(1, Math.floor(parseInt(document.getElementById('cfg-max-pop').value) || 200));
    // (The menu's: from the population's memory budget, data_static.js configuredMaxBuildings.)
    CONFIG_MAX_BUILDINGS = 0;
    STARTING_MONEY = readResource('cfg-starting-energy', 2000);
    STARTING_ASTAR = readResource('cfg-starting-astar', STARTING_ASTAR, false);
    { let el = document.getElementById('cfg-shrines'); if (el) SHRINES_ENABLED = !!el.checked; }
    { let el = document.getElementById('cfg-manual-stacking'); if (el) MANUAL_STACKING_ENABLED = !!el.checked; }
    MAP_TYPE = document.getElementById('cfg-map-type').value || 'random';
    { const map = menuCustomMap(); if (map) { MAP_TYPE = 'custom'; CUSTOM_MAP = map; } else if (MAP_TYPE === 'custom') MAP_TYPE = 'random'; }
    VOID_DENSITY = normalizeVoidDensity((document.getElementById('cfg-void-density') || {}).value);
    THING_STATS_RECALC_INTERVAL_SECONDS = Math.max(0.05, Math.min(600, Number((document.getElementById('cfg-thing-stats-seconds') || {}).value) || THING_STATS_RECALC_INTERVAL_SECONDS));
    UNIT_EFFECTIVE_STATS_RECALC_TICKS = Math.max(1, Math.min(240, Math.floor(Number(document.getElementById('cfg-unit-eff-stats-ticks').value) || 5)));
    UNIT_COLLISION_RECALC_TICKS = Math.max(1, Math.min(240, Math.floor(Number((document.getElementById('cfg-unit-collision-ticks') || {}).value) || 5)));
    ASTAR_ITER_BUDGET_PER_PLAYER_TICK = Math.max(256, Math.min(500000, Math.floor(Number((document.getElementById('cfg-astar-iter-budget-per-player') || {}).value) || ASTAR_ITER_BUDGET_PER_PLAYER_TICK)));
    WORKER_AI_TICK_DELAY = Math.max(1, Math.min(60, Math.floor(Number((document.getElementById('cfg-worker-ai-tick-delay') || {}).value) || WORKER_AI_TICK_DELAY)));
    lockstepStrictDebugMode = !!((document.getElementById('cfg-exact-lockstep') || {}).checked);

    let menuPipelineDelay = parseInt(document.getElementById('cfg-pipeline-delay').value);
    // The tick rate is the game's reference rate, and each guest's input
    // delay follows its measured link during the match.
    applyTimingConfig(netChooseAutoTickRate(), menuPipelineDelay);

    MAX_THING_LEVEL = Math.min(THING_LEVEL_CAP, Math.max(1, Math.floor(Number(document.getElementById('cfg-max-thing-level').value) || 20)));
    MAX_RESEARCH_LEVEL = Math.min(researchLevelLimit(MAX_THING_LEVEL), Math.max(1, Math.floor(Number(document.getElementById('cfg-max-research-level').value) || 10)));
    menuRulesRead();
    startingResourcesConfig = normalizeStartingResourcesConfig(startingResourcesConfig);
}

// A number typed in the menu: into its range at once, and an empty or unreadable one back to the default, so that what
// shows is what the match starts with.
function initMenuNumberLimits() {
    document.addEventListener('change', ev => {
        const el = ev.target;
        if (!el || el.type !== 'number' || !/^cfg-/.test(el.id)) return;
        let v = el.value.trim() === '' ? NaN : Number(el.value);
        if (!Number.isFinite(v)) v = Number(el.defaultValue);
        if (el.min !== '') v = Math.max(Number(el.min), v);
        if (el.max !== '') v = Math.min(Number(el.max), v);
        if (el.step === '1') v = Math.floor(v);
        if (Number.isFinite(v) && String(v) !== el.value) el.value = String(v);
    }, true);
}

function initLobbySettingsCarousel() {
    initResourceAbundanceMenu();
    let wrap = document.getElementById('lobby-settings');
    if (!wrap || wrap.dataset.carouselInit === '1') return;
    wrap.dataset.carouselInit = '1';
    initMenuNumberLimits();
    initMenuSetup();

    let slides = Array.from(wrap.querySelectorAll('.lobby-column'));
    if (!slides.length) return;

    let prevBtn = document.getElementById('btn-lobby-prev');
    let nextBtn = document.getElementById('btn-lobby-next');
    let dots = Array.from(document.querySelectorAll('.lobby-ind-dot'));
    let currentIndex = 1;

    function isMobileLayout() {
        return !document.body.classList.contains('mui') && window.matchMedia('(max-width: 800px)').matches;
    }

    function getSlideWidth() {
        if (slides.length < 2) return slides[0].offsetWidth;
        return slides[1].offsetLeft - slides[0].offsetLeft;
    }

    function updateNavState() {
        dots.forEach((d, i) => d.classList.toggle('active', i === currentIndex));
        if (prevBtn) prevBtn.disabled = currentIndex <= 0;
        if (nextBtn) nextBtn.disabled = currentIndex >= slides.length - 1;
    }

    function scrollToIndex(idx, smooth = true) {
        currentIndex = Math.max(0, Math.min(slides.length - 1, idx));
        if (isMobileLayout()) {
            let slideWidth = getSlideWidth() || wrap.clientWidth;
            wrap.scrollTo({ left: currentIndex * slideWidth, behavior: smooth ? 'smooth' : 'auto' });
        } else {
            wrap.scrollTo({ left: 0, behavior: 'auto' });
            currentIndex = 1;
        }
        updateNavState();
    }

    function snapFromScroll() {
        if (!isMobileLayout()) {
            currentIndex = 1;
            updateNavState();
            return;
        }
        let slideWidth = getSlideWidth() || wrap.clientWidth;
        if (slideWidth <= 0) return;
        currentIndex = Math.max(0, Math.min(slides.length - 1, Math.round(wrap.scrollLeft / slideWidth)));
        updateNavState();
    }

    if (prevBtn) prevBtn.addEventListener('click', () => scrollToIndex(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => scrollToIndex(currentIndex + 1));
    dots.forEach((dot, i) => dot.addEventListener('click', () => scrollToIndex(i)));
    wrap.addEventListener('scroll', snapFromScroll, { passive: true });

    window.addEventListener('resize', () => {
        if (!isMobileLayout()) {
            wrap.scrollLeft = 0;
            currentIndex = 1;
            updateNavState();
            return;
        }
        scrollToIndex(currentIndex, false);
    });

    scrollToIndex(1, false);
}

let _soloStartPreparation=null;
// What every match start waits for (alone, a host, a guest, a scene): the model views, and a simulation worker that
// has run no match (made when the last one was left; another match's start with none left in between makes it here).
// rejoin: the match this peer is in, again (a recovery): no new match, its worker stays and takes the host's state.
// (One still loading takes the match once loaded: the page cannot make one, it has no kernels.)
function prepareMatchStart(rejoin = false) {
    if (!rejoin && typeof simClientRenew === 'function') simClientRenew();
    const loading = typeof simClientWorkerLoading === 'function' && simClientWorkerLoading();
    const views = prepareRendererLodAssets(true);
    return loading ? Promise.resolve(views).then(() => simClientWhenLoaded()) : views;
}
// (The other teams alone: the AIs added in the menu, or a second one that does nothing.)
function soloAiTeams() { const list = [...lobbyAiSettle(new Set([0])), ...lobbyLocals.map(l => l.t)].sort((a, b) => a - b); return list.length ? list : [1]; }
function startSoloGame(opts = null) {
    if(_soloStartPreparation)return _soloStartPreparation;
    // (Votes and the arena's shop come first: match_draft.js; it calls this again with their outcome.)
    if (localKeysFirst(opts, () => startSoloGame({ ...(opts || {}), keysSet: true }))) return;
    if (!(opts && opts.start)) return lobbyMatchBegin([0, ...soloAiTeams()], opts, true, start => startSoloGame({ ...(opts || {}), start }));
    draftReadConfig(opts.start.S);
    localPlayerId = 0; activeTeamIds = [0, ...soloAiTeams()];
    AI_TEAMS = lobbyAis.slice(); AI_SETUP = aiSetupValid(lobbyAiSetup, AI_TEAMS);
    localMatchPrepare(0, lobbyLocals.map(l => l.t), false);
    teamColorById = withAiTeams({ activeTeamIds, teamColorById: { 0: TEAM_PRESET_COLORS[0] } }).teamColorById;
    matchModePrepare(activeTeamIds, opts.start.shop);
    const begin=()=>{
        isMultiplayer=false;
        gameSeed=Date.now();
        localPlayerId=0;
        initAudio();
        // With the simulation worker the page makes the map only; the worker
        // makes the match (sim_client.js simClientCreateMatch). One it cannot
        // make, the page makes, starters and all.
        const worker=typeof simClientWillTakeMatch==='function' && simClientWillTakeMatch();
        startGameSkipStarters=worker;
        try{startGame();}finally{startGameSkipStarters=false;}
        const onPage=()=>{startGame();setMatchLoadOverlay(false);};
        if(worker && simClientCreateMatch({onFail:onPage}))_matchLoadOverlayUntilRunning();
        else if(worker)onPage();
        else setMatchLoadOverlay(false);
    };
    const preparation=prepareMatchStart();
    if(!preparation){begin();return;}
    return _soloStartPreparation=preparation.then(begin).finally(()=>{_soloStartPreparation=null;});
}

// Keep startup behind loading until the initial warmup steps are presented.
// This also covers page simulation and multiplayer's post-countdown tick.
let _matchFirstTickWait = 0;
function _matchLoadOverlayUntilRunning() {
    const c = typeof _simClient !== 'undefined' && _simClient && _simClient.active ? _simClient : null;
    if (!_matchInit.started) {
        _matchInit.started = true;
        _matchInit.allowed = c ? c.startTick : currentTick;
        _matchInit.tick = _matchInit.allowed - 1;
    }
    const gen = ++_matchFirstTickWait, loadGen = _matchLoadGen;
    let stage = null;
    const wait = () => {
        // (A restore during the initialization (a host migration's resync) moves the worker's epoch: this loop, the
        // one that grants the initialization ticks, went on; ended there, every peer stopped at that tick. It ends
        // with the match, or the worker gone.)
        if (gen !== _matchFirstTickWait || loadGen !== _matchLoadGen || (c && (!c.active || _simClient !== c)) || !gameStarted) return;
        if (!gameOver) _matchInitializationPoll(performance.now());
        const { ready, pending, drawing } = _matchInitializationProgress();
        if (!gameOver && pending) {
            const want = ready ? _matchInit.tick + 1 + (drawing ? 0.5 : 0) : -1;
            if (stage !== want) {
                stage = want;
                setMatchLoadOverlay(true, 'Loading Match', drawing ? (isMultiplayer ? 'Preparing graphics for all players\u2026' : 'Preparing graphics\u2026') : ready ? `Initializing simulation — step ${want}\u2026` : 'Loading units and world into the simulation\u2026');
            }
            setTimeout(wait, 50);
            return;
        }
        setMatchLoadOverlay(false);
    };
    wait();
}

// ============================================================
