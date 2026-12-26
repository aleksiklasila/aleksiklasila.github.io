"use strict";

// ============================================================
// THE GAME MODES ON SCREEN
// ============================================================
// The closing zone on the map and the minimap; the look of what is banned; the match's own overlays. The zone is an
// outline on the overlay canvas. In a match without a mode: one check a frame, that there is none. (The arena's cursors
// and its line of numbers: local_players.js.)
const _modeView = { style: null };
const _modeTeamColor = t => t >= 0 ? getTeamDisplayColor(t) : '#cfd6de';
const _modeClock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

// An outline on the ground around (x, y), tiles: its points on the canvas (null: some behind the camera).
const _modeRing = [];
function _modeRingPoints(x, y, rx, ry, n) {
    const P = _modeRing;
    P.length = 0;
    for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, p = renderer3dInstance.projectWorldToCanvas(x + Math.cos(a) * rx, 0.05, y + Math.sin(a) * ry);
        if (!p) return null;
        P.push(p);
    }
    return P;
}
function _modeTrace(ctx, P) { ctx.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i].x, P[i].y); ctx.closePath(); }
const _modeZoneSeen = S => !!S.zone && S.zone.to < 1e9;
// Over the world (renderer.js drawInteractionOverlay).
function modeOverlayWanted() { return seatsArena() || modeState !== null && _modeZoneSeen(modeState); }
function modeOverlayDraw(ctx, w, h) {
    const S = modeState;
    if (seatsArena()) seatsCursorsDraw(ctx);
    if (!S || !renderer3dInstance || !_modeZoneSeen(S)) return;
    const Z = S.zone, r = modeZoneRadius(Z, gameTime + tickAlpha), P = r > 0 ? _modeRingPoints(Z.x, Z.y, r * mapStretchX(), r * mapStretchY(), 96) : null;
    if (!P) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); _modeTrace(ctx, P);
    ctx.globalAlpha = gameTime < Z.from ? 0.05 : 0.16; ctx.fillStyle = '#ff5a1f'; ctx.fill('evenodd');
    ctx.beginPath(); _modeTrace(ctx, P);
    ctx.globalAlpha = 0.95; ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
}
// On the minimap (renderer.js drawMinimap, before the view's frame).
function modeMinimapDraw(ctx, scale) {
    const S = modeState;
    if (!S || !_modeZoneSeen(S)) return;
    const Z = S.zone, r = Math.max(0, modeZoneRadius(Z, gameTime)) * scale;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, GRID_W * scale, GRID_H * scale); ctx.ellipse(Z.x * scale, Z.y * scale, r * mapStretchX(), r * mapStretchY(), 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.3; ctx.fillStyle = '#ff5a1f'; ctx.fill('evenodd');
    ctx.beginPath(); ctx.ellipse(Z.x * scale, Z.y * scale, r * mapStretchX(), r * mapStretchY(), 0, 0, Math.PI * 2);
    ctx.globalAlpha = 1; ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
}

const _drawnNow = id => id === 'mode' ? gameMode : id === 'map' ? MAP_TYPE : id === 'size' ? GRID_W : id === 'void' ? VOID_DENSITY : id === 'vis' ? (matchFullVisibility ? 'full' : teamVisibilityHistory ? 'history' : 'team') : id === 'build' ? BUILD_MODE : '';
// At a match's start on the page: banned things' tiles greyed and struck out everywhere they show (the bottom bar, the
// research menus, the touch interface) by one rule of style, so that no code that draws a tile asks; and a word of
// what is out.
function matchViewStart() {
    document.body.classList.toggle('mode-arena', arenaOn());
    overlaySettingsUse(arenaOn());
    // (Nothing to strike out or to tell of there: its window said it.)
    if (!_menu.ready || arenaOn()) return;
    let st = _modeView.style;
    if (!st) { st = _modeView.style = document.createElement('style'); document.head.appendChild(st); }
    const ids = [..._banned].filter(b => b.includes(':')), pick = attr => ids.map(b => `[${attr}="${b}"]`).join(',');
    st.textContent = (ids.length ? `:is(.bb-thing:is(${pick('data-id')}), .mui-tile:is(${pick('data-id')}), .info-research-thing-btn:is(${pick('data-thing-id')})) { filter: grayscale(1) brightness(.55); background-image: linear-gradient(to top right, transparent calc(50% - 1px), #ff6b6b calc(50% - 1px), #ff6b6b calc(50% + 1px), transparent calc(50% + 1px)) !important; }\n` : '')
        + (boostsBanned() ? '.bb-boost { display: none !important; }' : '');
    const drawn = VOTE_ITEMS.filter(v => !v.group && VOTES.items[v.id] && (!v.not || v.not !== gameMode)).map(v => { if (v.id === 'size') return GRID_W + '×' + GRID_H; const o = [..._menuEl(v.el).options].find(o => o.value === String(_drawnNow(v.id))); return o ? o.textContent.trim() : ''; }).filter(Boolean);
    const words = [drawn.join(', '), MATCH_BANS.length ? 'Out: ' + bansText(MATCH_BANS) : ''].filter(Boolean).join('. ');
    if (words) uiNotice(words, 9000);
}
