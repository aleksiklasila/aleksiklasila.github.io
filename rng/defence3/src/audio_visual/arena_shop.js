"use strict";

// ============================================================
// THE ARENA ON SCREEN: the shop before a round, who won it after (match_arena.js)
// ============================================================
// The shop: a row a unit, with what it can do in this round and what it costs; a press on it buys all there is money
// for (again: none), the slider so many, the number just as many. It is a window of the menu: no match runs behind it.
// (match_draft.js holds it and its clock; what is bought goes to the host as it is moved.)
const _shop = { R: null, plan: {}, ready: false, n: 0, toldN: 0, timer: 0, rows: new Map(), over: null, overTimer: 0 };
perMatch(() => { clearTimeout(_shop.overTimer); _shop.overTimer = 0; if (_shop.over) _shop.over.hidden = true; });

const _shopNumber = n => Math.abs(n) < 1e6 ? Math.floor(n).toLocaleString('en-US') : formatBigNumber(n);
const _shopStat = n => n >= 1000 ? formatBigNumber(n) : n >= 100 ? String(Math.round(n)) : String(Number(n.toFixed(1)));
function initArenaShop() {
    const box = _menuEl('shop-popup'), units = _menuEl('shop-units');
    box.addEventListener('cancel', ev => ev.preventDefault());
    box.addEventListener('close', () => { if (_shop.R && !box.open) box.showModal(); });
    // (Enter in a number: that number, not the window's button.)
    box.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.type === 'number') { ev.preventDefault(); ev.target.blur(); } });
    units.addEventListener('click', ev => { const b = ev.target.closest('button[data-unit]'); if (b) { const k = b.dataset.unit; _shopSet(k, _shopMost(k) > (_shop.plan[k] || 0) ? Infinity : 0); } });
    units.addEventListener('input', ev => { const k = ev.target.dataset.of; if (k && ev.target.type === 'range') _shopSet(k, Math.round(_shopAll(k) * Number(ev.target.value) / 1000)); });
    units.addEventListener('change', ev => { const k = ev.target.dataset.of; if (k && ev.target.type === 'number') _shopSet(k, Number(ev.target.value)); if (k) ev.target.blur(); _shopNumbers(); });
    _menuEl('btn-shop-ready').addEventListener('click', () => { _shop.ready = !_shop.ready; _shopSend(); _shopNumbers(); });
    _menuEl('btn-shop-random').addEventListener('click', () => { _shop.plan = arenaRandom(_shop.R); _shop.ready = false; _shopLater(); _shopNumbers(); });
    _menuEl('btn-shop-leave').addEventListener('click', _draftLeave);
}
const _shopAll = k => Math.max(0, Math.min(_shop.R.room, Math.floor(_shop.R.pay / _shop.R.prices[k])));
// (The most of it now: with the rest of the army kept.)
function _shopMost(k) { const P = { ..._shop.plan }; delete P[k]; return Math.max(0, Math.min(_shop.R.room - arenaCount(P), Math.floor((_shop.R.pay - arenaCost(P, _shop.R)) / _shop.R.prices[k]))); }
function _shopSet(k, n) {
    n = Math.max(0, Math.min(_shopMost(k), Math.floor(n) || 0));
    if (n === (_shop.plan[k] || 0)) { _shopNumbers(); return; }
    if (n > 0) _shop.plan[k] = n; else delete _shop.plan[k];
    // (Bought more: not done after all.)
    _shop.ready = false;
    _shopLater();
    _shopNumbers();
}
// (A channel may deliver out of order: the armies are numbered.)
function shopNumber() { return _shop.n = Math.max(_shop.n + 1, Date.now()); }
function _shopLater() { if (!_shop.timer) _shop.timer = setTimeout(_shopSend, 120); }
function _shopSend() {
    clearTimeout(_shop.timer); _shop.timer = 0;
    if (!_shop.R) return;
    const msg = { type: 'LOBBY_ARMY', at: _shop.R.round, n: shopNumber(), plan: _shop.plan, ready: _shop.ready };
    if (lobbyDraft) lobbyArmyTake(myPeerId, msg);
    else if (connections[0]) try { connections[0].send(msg); } catch { }
}
// (A teammate's change of the army both buy.)
function shopPlanTold(data) {
    if (!_shop.R || Number(data.at) !== _shop.R.round || !(Number(data.n) > _shop.toldN)) return;
    _shop.toldN = Number(data.n);
    if (_shop.timer) return;
    _shop.plan = arenaValid(data.plan, _shop.R);
    _shopNumbers();
}
// The shop as told (match_draft.js lobbyDraftShow); null: none.
function shopShow(D) {
    const box = _menuEl('shop-popup');
    if (!D) { _shop.R = null; clearTimeout(_shop.timer); _shop.timer = 0; if (box.open) box.close(); return; }
    const R = D.R;
    if (!_shop.R || _shop.R.round !== R.round || !box.open) {
        // (toldN: another round's host may be another player, whose clock is behind the last one's.)
        _shop.R = R; _shop.plan = {}; _shop.ready = false; _shop.toldN = 0;
        _shopRows(R);
        _menuEl('btn-shop-leave').textContent = lobbyDraft ? 'Cancel' : 'Leave';
        if (!box.open) box.showModal();
        _menuEl('btn-shop-ready').focus();
    }
    const teams = D.teams, me = _draftMe();
    // (Everyone's rounds won, and who is done.)
    const html = teams.map(t => `<span class="mode-team${t === me ? ' is-me' : ''}" style="--c:${_draftColor(t)}" title="${t === me ? 'You' : D.ais.includes(t) ? 'AI' : TEAM_COLOR_NAMES[t] || ''}"><span class="mode-dots">${arenaDots(R.wins[t] || 0, R.need)}</span>${D.ready.includes(t) || D.ais.includes(t) ? ' ✓' : ''}</span>`).join(''), at = _menuEl('shop-teams');
    if (at.dataset.html !== html) { at.dataset.html = html; at.innerHTML = html; }
    _shopNumbers();
}
function arenaDots(n, need) { return need < 6 ? '●'.repeat(Math.min(n, need)) + '○'.repeat(Math.max(0, need - n)) : `${n}/${need}`; }
// The rows, the cheapest first. A researched number is lit, its level beside it.
function _shopRows(R) {
    const units = Object.keys(R.prices).sort((a, b) => R.prices[a] - R.prices[b]), stats = {}, best = { hp: 0, dps: 0, speed: 0 };
    for (const k of units) { stats[k] = arenaStats(k, R.level, R.research); for (const s in best) best[s] = Math.max(best[s], stats[k][s]); }
    const cell = (k, s, title, from) => {
        const r = R.research['unit:' + k] || {}, l = Math.max(0, ...from.map(f => r[f] || 0));
        return `<span class="shop-stat${l ? ' is-up' : ''}" title="${title}${from.filter(f => r[f]).map(f => ` · ${f === 'atkCd' ? 'Attack Cooldown' : f === 'atk' ? 'Attack' : f === 'speed' ? 'Speed' : 'Energy'} R${r[f]}`).join('')}">${_shopStat(stats[k][s])}${l ? `<sup>R${from.map(f => r[f] || 0).reduce((a, b) => a + b, 0)}</sup>` : ''}</span>`;
    };
    const esc = _escapeHtml, row = k => {
        const B = BASE_UNIT_STATS[k], name = esc(getUnitDisplayName(k)), more = [B.description, B.strength && '+ ' + B.strength, B.weakness && '− ' + B.weakness].filter(Boolean).join('\n');
        return `<div class="shop-unit" data-row="${k}"><button type="button" data-unit="${k}" title="${esc(more)}"><img src="${getItemThumbnail(k, 32)}" width="28" height="28" alt=""><b>${name}</b></button>`
            + cell(k, 'hp', 'Energy (what it can take)', ['energy']) + cell(k, 'dps', 'Damage a second', ['atk', 'atkCd']) + cell(k, 'speed', 'Speed', ['speed'])
            + `<span class="shop-price">${_shopNumber(R.prices[k])} ⚡</span><input type="range" min="0" max="1000" step="1" value="0" data-of="${k}" aria-label="${name}"><input type="number" min="0" step="1" value="0" data-of="${k}" aria-label="How many: ${name}"></div>`;
    };
    const box = _menuEl('shop-units');
    box.innerHTML = `<div class="shop-unit shop-head"><span>${R.level > 1 ? 'Level ' + R.level : ''}</span><span title="Energy (what it can take)">Energy</span><span title="Damage a second">Damage</span><span>Speed</span><span>Price</span><span></span><span></span></div>` + units.map(row).join('');
    _shop.rows.clear();
    for (const el of box.children) if (el.dataset.row) _shop.rows.set(el.dataset.row, { row: el, range: el.querySelector('input[type="range"]'), number: el.querySelector('input[type="number"]') });
    box.scrollTop = 0;
}
function _shopNumbers() {
    const R = _shop.R;
    if (!R) return;
    _menuEl('shop-money').textContent = _shopNumber(R.pay - arenaCost(_shop.plan, R)) + ' ⚡';
    for (const [k, r] of _shop.rows) {
        const n = _shop.plan[k] || 0, all = Math.max(1, _shopAll(k)), most = _shopMost(k), at = String(Math.round(n / all * 1000));
        if (r.range.value !== at && document.activeElement !== r.range) r.range.value = at;
        // (Past what is left: the slider stops there.)
        else if (document.activeElement === r.range && n >= most && Number(r.range.value) > Number(at)) r.range.value = at;
        r.range.style.setProperty('--most', (most / all * 100).toFixed(1) + '%');
        if (document.activeElement !== r.number && r.number.value !== String(n)) r.number.value = String(n);
        r.row.classList.toggle('is-bought', n > 0);
        r.row.classList.toggle('is-out', n === 0 && most === 0);
    }
    const go = _menuEl('btn-shop-ready'), text = _shop.ready ? '✓ Ready' : 'Ready';
    if (go.textContent !== text) go.textContent = text;
    go.setAttribute('aria-pressed', String(_shop.ready));
    go.disabled = !_shop.ready && !arenaCount(_shop.plan);
}

// ---- a round's end ----
// Its winner across the view for a few seconds, then the next shop: who runs the match goes there, the others with it.
// (hud.js showGameOver. False: the match is over, its own window comes. late: nobody went on.)
const ARENA_OVER_MS = 4500, ARENA_OVER_LATE_MS = 20000;
function arenaScoreHtml() { const W = arenaWins(); return activeTeamIds.map(t => `<span style="color:${_modeTeamColor(t)}">${arenaDots(W[t] || 0, MODE.need)}</span>`).join(' '); }
function arenaRoundOver() {
    if (!arenaGoesOn() || _shop.overTimer < 0) return false;
    let el = _shop.over;
    if (!el) { el = _shop.over = document.createElement('div'); el.id = 'arena-over'; el.setAttribute('role', 'status'); document.getElementById('game-area').appendChild(el); }
    el.style.color = el.style.borderColor = winner < 0 ? '#ffffff' : _modeTeamColor(winner);
    el.innerHTML = `<div>${winner < 0 ? 'Draw' : winner === localPlayerId ? 'You win the round' : `${AI_TEAMS.includes(winner) ? `The ${TEAM_COLOR_NAMES[winner]} AI` : TEAM_COLOR_NAMES[winner] || 'Team'} wins the round`}</div><small>${arenaScoreHtml()}</small>`;
    el.hidden = false;
    clearTimeout(_shop.overTimer);
    const lead = !isMultiplayer || isHost;
    _shop.overTimer = setTimeout(() => {
        if (!gameStarted || !gameOver) return;
        if (!lead) { _shop.overTimer = -1; el.hidden = true; showGameOver(); return; }
        const series = arenaNext();
        if (isMultiplayer) hostRematch(series); else { leaveMultiplayerToMainMenu(''); startSoloGame({ series }); }
    }, lead ? ARENA_OVER_MS : ARENA_OVER_LATE_MS);
    return true;
}
