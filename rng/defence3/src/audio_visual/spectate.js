"use strict";

// ============================================================
// OUT OF THE MATCH, OR WATCHING IT
// ============================================================
// A player whose team is destroyed (or who resigned) sees that at once, and may leave or go on watching, whoever is left:
// players or AIs. Who watches sees everything, and any team as that team sees itself: its resources, people, buildings and
// research are in the same panels as one's own were. (localPlayerId is what the page shows; ownTeamId() whose player this
// is. The simulation knows nothing of it.) Costs a player in the match one check a frame.
const _watch = { own: -1, el: null, key: '', follow: false, at: 0, to: null };
perMatch(() => { _watch.own = -1; _watch.key = ''; _watch.follow = false; _watch.to = null; if (_watch.el) _watch.el.hidden = true; });
function ownTeamId() { return _seatActing >= 0 ? _seatActing : _watch.own >= 0 ? _watch.own : localPlayerId; }
function watchingMatch() { return gameStarted && (localDefeated || spectateMode !== 'none'); }
// Back to one's own team (a repair found it alive).
function watchEnd() {
    if (_watch.own >= 0) localPlayerId = _watch.own;
    _watch.own = -1; _watch.key = ''; _watch.follow = false;
    if (_watch.el) _watch.el.hidden = true;
}
function watchTeam(t) {
    if (!watchingMatch() || !activeTeamIds.includes(t)) return;
    if (localPlayerId !== t) {
        if (_watch.own < 0) _watch.own = localPlayerId;
        localPlayerId = t;
        selectedUnits = []; selectedEntities = []; activeSubGroups = {};
        if (typeof _hudCache === 'object' && _hudCache) for (const k of Object.keys(_hudCache)) delete _hudCache[k];
        requestBuildMenuRefresh();
        updateInfoPanel();
    }
    _watch.follow = false; _watch.key = '';
    const at = _watchPlace((n, t2) => t2 === t ? n : 0);
    if (at) { _watch.to = null; _watchCamera(at.x, at.y); }
}
function _watchCamera(x, y) {
    camera.x = x - viewW / camera.zoom / 2;
    camera.y = y - viewH / camera.zoom / 2;
    clampCamera();
}
// Where most is, in squares of 8 tiles: score(units there, their team) added up; pairs true: where two teams' meet.
let _watchCells = null;
function _watchPlace(score, meet = false) {
    const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null, w = Math.ceil(GRID_W / 8), h = Math.ceil(GRID_H / 8), np = Math.max(...activeTeamIds) + 1, k = 1 / (8 * TILE);
    if (!_watchCells || _watchCells.length !== w * h * np) _watchCells = new Int32Array(w * h * np); else _watchCells.fill(0);
    const C = _watchCells, add = (x, y, o) => { const cx = Math.floor(x * k), cy = Math.floor(y * k); if (o >= 0 && o < np && cx >= 0 && cy >= 0 && cx < w && cy < h) C[(cy * w + cx) * np + o]++; };
    if (F) { const X = F.x, Y = F.y, O = F.owner, D = F.order; for (let i = 0, n = F.count; i < n; i++) { const s = D[i]; add(X[s], Y[s], O[s]); } }
    else for (const u of units) if (!u.dead) add(u.x, u.y, u.owner);
    let best = 0, at = -1;
    for (let c = 0; c < w * h; c++) {
        let v = 0;
        if (meet) { let a = 0, b = 0; for (let t = 0; t < np; t++) { const n = C[c * np + t]; if (n > a) { b = a; a = n; } else if (n > b) b = n; } v = b; }
        else for (let t = 0; t < np; t++) v += score(C[c * np + t], t);
        if (v > best) { best = v; at = c; }
    }
    // (Nobody there: a building of the team's.)
    if (at < 0) return null;
    return { x: (at % w * 8 + 4) * TILE, y: (Math.floor(at / w) * 8 + 4) * TILE };
}
const watchTeamName = t => {
    if (AI_TEAMS.includes(t)) return typeof aiTeamLabel === 'function' ? aiTeamLabel(t) : 'AI';
    if (LOCAL_TEAMS.includes(t) || (seatTeams.length && t === seatTeams[0])) return LOCAL_NAMES[t] || TEAM_COLOR_NAMES[t] || 'Player';
    const P = isMultiplayer ? (matchStartLobbyPlayers.length ? matchStartLobbyPlayers : lobbyPlayers).filter(p => p && getTeamIdForPeer(p.peerId) === t).map(p => p.name || 'Player') : [];
    return P.length ? P.join(', ').slice(0, 28) : t === ownTeamId() ? 'You' : TEAM_COLOR_NAMES[t] || 'Team';
};
// (hud.js updateHUD, once a frame of it.)
function watchHud() {
    if (!watchingMatch()) { if (_watch.key) watchEnd(); return; }
    const now = performance.now();
    if (_watch.follow) {
        if (now > _watch.at) { _watch.at = now + 2500; const at = _watchPlace(null, true); if (at) _watch.to = at; }
        if (_watch.to) { const cx = camera.x + viewW / camera.zoom / 2, cy = camera.y + viewH / camera.zoom / 2; _watchCamera(cx + (_watch.to.x - cx) * .06, cy + (_watch.to.y - cy) * .06); }
    }
    if (modeState !== null) return;
    const alive = t => players[t] && !resignedTeams.has(t) && playerStructureCount(t) > 0;
    const key = Math.floor(now / 500) + '|' + localPlayerId + '|' + _watch.follow;
    if (_watch.key === key) return;
    _watch.key = key;
    let el = _watch.el;
    if (!el) {
        el = _watch.el = document.createElement('div');
        el.id = 'watch-hud'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Watching');
        document.getElementById('game-area').appendChild(el);
        for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel']) el.addEventListener(type, ev => ev.stopPropagation(), { passive: true });
        el.addEventListener('click', ev => {
            const b = ev.target.closest('button');
            ev.stopPropagation();
            if (!b) return;
            if (b.dataset.team !== undefined) watchTeam(Number(b.dataset.team));
            else { _watch.follow = !_watch.follow; _watch.at = 0; _watch.key = ''; }
            b.blur();
        });
    }
    el.style.top = document.querySelector('#game-area > #turn-hud:not([hidden])') ? '40px' : ''; // (Under the turns' line, where it is not in the top bar.)
    let most = 1;
    for (const t of activeTeamIds) most += players[t].popCount;
    const html = activeTeamIds.map(t => `<button type="button" class="mode-team${t === localPlayerId ? ' is-me' : ''}${alive(t) ? '' : ' is-out'}" data-team="${t}" aria-pressed="${t === localPlayerId}" style="--c:${getTeamDisplayColor(t)};--share:${Math.round(players[t].popCount / most * 100)}%" title="${alive(t) ? 'Watch' : 'Destroyed'}: ${_escapeHtml(watchTeamName(t))}">${_escapeHtml(watchTeamName(t))} <b>${players[t].popCount.toLocaleString('en-US')}</b></button>`).join('')
        + `<button type="button" class="watch-follow${_watch.follow ? ' is-on' : ''}" aria-pressed="${_watch.follow}" title="The camera goes where the fight is">Follow fight</button>`;
    if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
    el.hidden = false;
}

// ---- out: said at once ----
function showLocalDefeat() {
    if (!gameStarted || gameOver || MODE !== null || !document.getElementById('game-over')) return;
    const el = document.getElementById('game-over'), title = document.getElementById('go-title');
    title.textContent = 'DEFEAT'; title.style.color = '#f44';
    document.getElementById('go-stats').textContent = 'The match goes on.';
    const wrap = document.getElementById('go-graph-wrap');
    if (wrap) wrap.style.display = 'none';
    for (const [id, on] of [['go-btn-play-again', false], ['go-btn-rematch', !isMultiplayer]]) { const b = document.getElementById(id); if (b) b.style.display = on ? 'inline-block' : 'none'; }
    const again = document.getElementById('go-btn-rematch');
    if (again && !isMultiplayer) { again.textContent = 'Play Again'; again.title = 'A new match with the settings of the main menu'; }
    document.getElementById('go-rematch-status').textContent = '';
    el.style.display = 'flex';
}
function hideLocalDefeat() { const el = document.getElementById('game-over'); if (el && !gameOver) el.style.display = 'none'; }
