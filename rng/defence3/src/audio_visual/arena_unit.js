"use strict";

// ============================================================
// THE ARENA ON SCREEN: the unit before a round, who won it after (match_arena.js)
// ============================================================
// The unit drawn, with all its numbers as they are in this round. It is a window of the menu: no match runs behind it.
// (match_draft.js holds it, its clock and who is ready. Alone it waits for the player.)
const _unitView = { D: null, html: '', over: null, overTimer: 0, pad: true, padTimer: 0 };
perMatch(() => { clearTimeout(_unitView.overTimer); _unitView.overTimer = 0; if (_unitView.over) _unitView.over.hidden = true; });

function initArenaUnit() {
    const box = _menuEl('unit-popup');
    // (Escape does not close it: it is the match's start.)
    box.addEventListener('cancel', ev => ev.preventDefault());
    box.addEventListener('close', () => { if (_unitView.D && !box.open) box.showModal(); });
    _menuEl('btn-unit-ready').addEventListener('click', _unitReady);
    _menuEl('btn-unit-leave').addEventListener('click', _draftLeave);
}
function _unitReady() {
    const D = _unitView.D;
    if (!D) return;
    if (lobbyDraft) lobbyReadyTake(myPeerId, D.R.round);
    else if (connections[0]) { try { connections[0].send({ type: 'LOBBY_READY', at: D.R.round }); } catch { } }
    _menuEl('btn-unit-ready').disabled = true;
}
// (match_draft.js: with every change of it; null: over.)
function arenaUnitShow(D) {
    const V = _unitView, box = _menuEl('unit-popup'), was = V.D;
    V.D = D;
    clearInterval(V.padTimer); V.padTimer = 0;
    if (!D) { V.html = ''; if (box.open) box.close(); return; }
    const R = D.R, me = _draftMe(), html = _unitCardHtml(R);
    if (V.html !== html) { V.html = html; _menuEl('unit-card').innerHTML = html; }
    _menuEl('unit-teams').innerHTML = D.teams.map(t => `<span class="mode-team${t === me ? ' is-me' : ''}" style="--c:${_draftColor(t)}" title="${t === me ? 'You' : D.ais.includes(t) ? 'AI' : TEAM_COLOR_NAMES[t] || ''}"><span class="mode-dots">${arenaDots(R.wins[t] || 0, R.need)}</span>${D.ready.includes(t) || D.ais.includes(t) ? ' ✓' : ''}</span>`).join('');
    const go = _menuEl('btn-unit-ready');
    if (!was || was.R.round !== R.round || D.ready.includes(me)) go.disabled = D.ready.includes(me);
    go.textContent = go.disabled ? '✓ Ready' : 'Ready';
    if (!box.open) { box.showModal(); go.focus(); V.pad = true; }
    // (Any button of a gamepad: ready. One still held from before is not a press.)
    if (_pads.list.length) V.padTimer = setInterval(() => {
        const down = [...navigator.getGamepads()].some(p => p && p.connected && p.buttons.some(b => b.pressed));
        if (down && !V.pad && !go.disabled) _unitReady();
        V.pad = down;
    }, 50);
}
const _unitNumber = n => n >= 1e6 ? formatBigNumber(n) : n >= 100 ? Math.round(n).toLocaleString('en-US') : String(Number(n.toFixed(2)));
// All that can be researched, and the damage a second of two of them.
function _unitCardHtml(R) {
    const k = R.unit, B = BASE_UNIT_STATS[k], esc = _escapeHtml, at = s => getUnitStatFromMap(k, R.level, s, R.research[s] || 0), rows = [];
    const show = (s, v) => s === 'attackRange' || s === 'visionRange' ? formatAreaDistanceStat(v) : _unitNumber(v) + (s === 'atkCd' ? ' s' : s === 'upKeep' ? ' ⚡/s' : '');
    for (const { statKey: s } of getResearchStatEntriesForThing('unit', k)) {
        if (s === 'maxLevel') continue;
        rows.push([statLabel(s), show(s, at(s)), R.research[s] || 0]);
        if (s === 'atkCd') rows.push(['DPS', _unitNumber(at('atk') / Math.max(0.01, at('atkCd'))), -1]);
    }
    return `<img src="${getItemThumbnail(k, 96)}" width="96" height="96" alt=""><div class="unit-about"><h3 id="unit-title">${esc(getUnitDisplayName(k))}</h3><small>Round ${R.round} · Level ${R.level}</small><p>${esc(B.description || '')}</p>`
        + (B.strength ? `<p class="unit-plus">+ ${esc(B.strength)}</p>` : '') + (B.weakness ? `<p class="unit-minus">− ${esc(B.weakness)}</p>` : '') + '</div>'
        + `<dl class="unit-stats">${rows.map(([l, v, r]) => `<div><dt>${esc(l)}</dt><dd>${v}</dd><small>${r < 0 ? '' : 'R' + r}</small></div>`).join('')}</dl>`;
}
function arenaDots(n, need) { return need < 6 ? '●'.repeat(Math.min(n, need)) + '○'.repeat(Math.max(0, need - n)) : `${n}/${need}`; }

// ---- a round's end ----
// Its winner across the view for a few seconds, then the next unit: who runs the match goes there, the others with it.
// (hud.js showGameOver. False: the match is over, its own window comes. Late: nobody went on.)
const ARENA_OVER_MS = 4500, ARENA_OVER_LATE_MS = 20000;
function arenaScoreHtml() { const W = arenaWins(); return activeTeamIds.map(t => `<span style="color:${_modeTeamColor(t)}">${arenaDots(W[t] || 0, MODE.need)}</span>`).join(' '); }
function arenaRoundOver() {
    if (!arenaGoesOn() || _unitView.overTimer < 0) return false;
    let el = _unitView.over;
    if (!el) { el = _unitView.over = document.createElement('div'); el.id = 'arena-over'; el.setAttribute('role', 'status'); document.getElementById('game-area').appendChild(el); }
    el.style.color = el.style.borderColor = winner < 0 ? '#ffffff' : _modeTeamColor(winner);
    el.innerHTML = `<div>${winner < 0 ? 'Draw' : localSeatsOn() && seatTeams.includes(winner) ? _escapeHtml(watchTeamName(winner)) + ' wins the round' : winner === localPlayerId ? 'You win the round' : `${AI_TEAMS.includes(winner) ? `The ${TEAM_COLOR_NAMES[winner]} AI` : TEAM_COLOR_NAMES[winner] || 'Team'} wins the round`}</div><small>${arenaScoreHtml()}</small>`;
    el.hidden = false;
    clearTimeout(_unitView.overTimer);
    const lead = !isMultiplayer || isHost;
    _unitView.overTimer = setTimeout(() => {
        if (!gameStarted || !gameOver) return;
        if (!lead) { _unitView.overTimer = -1; el.hidden = true; showGameOver(); return; }
        const series = arenaNext();
        if (isMultiplayer) hostRematch(series); else { leaveMultiplayerToMainMenu(''); startSoloGame({ series }); }
    }, lead ? ARENA_OVER_MS : ARENA_OVER_LATE_MS);
    return true;
}
