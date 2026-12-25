"use strict";

// ============================================================
// THE ARENA ON SCREEN: the shop before a round, who won it after (match_arena.js)
// ============================================================
// The shop: a row a unit, with what it can do in this round and what it costs; a press on it buys all there is money
// for (again: none), the slider so many, the number just as many. It is a window of the menu: no match runs behind it.
// (match_draft.js holds it and its clock; what is bought goes to the host as it is moved.)
// Several at this device buy at once (seats: this player, then the others): a column each instead of the slider, moved
// with the keys they fight with: up and down a unit, left and right how many, the last two a random army and ready. The
// slider works by hand too.
// (plan and ready are those of the seat worked on: at.)
const _shop = { held: new Map(), holdTimer: 0, last: {}, seats: [{ t: -1, plan: {}, ready: false }], at: 0, get plan() { return this.seats[this.at].plan; }, set plan(v) { this.seats[this.at].plan = v; }, get ready() { return this.seats[this.at].ready; }, set ready(v) { this.seats[this.at].ready = v; },
    R: null, n: 0, toldN: 0, timer: 0, rows: new Map(), over: null, overTimer: 0 };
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
    units.addEventListener('input', ev => { const k = ev.target.dataset.of, i = ev.target.dataset.seat; if (k && i !== undefined) _shopSeat(Number(i), () => { _shop.seats[_shop.at].row = k; _shopSet(k, Math.round(_shopAll(k) * Number(ev.target.value) / 1000)); }); else if (k && ev.target.type === 'range') _shopSet(k, Math.round(_shopAll(k) * Number(ev.target.value) / 1000)); });
    units.addEventListener('change', ev => { const k = ev.target.dataset.of; if (k && ev.target.type === 'number') _shopSet(k, Number(ev.target.value)); if (k) ev.target.blur(); _shopNumbers(); });
    _menuEl('btn-shop-ready').addEventListener('click', () => {
        _shop.ready = !_shop.ready; _shopSend(); _shopNumbers();
    });
    units.addEventListener('click', ev => {
        const b = ev.target.closest('[data-seat-do]');
        if (b) { const [i, what] = b.dataset.seatDo.split('-'); if (what === 'keys') openLocalKeys(null); else _shopSeat(Number(i), () => what === 'ready' ? _shopReadyPress() : _shopRandomPress()); b.blur(); }
    });
    _menuEl('btn-shop-random').addEventListener('click', _shopRandomPress);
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
function _shopRandomPress() { _shop.plan = arenaRandom(_shop.R); _shop.ready = false; _shopLater(); _shopNumbers(); }
function _shopReadyPress() { if (!_shop.ready && !arenaCount(_shop.plan)) _shop.plan = arenaRandom(_shop.R); _shop.ready = !_shop.ready; _shopLater(); _shopNumbers(); }
const _shopMany = () => _shop.R !== null && _shop.seats.length > 1;
// One seat's doing.
function _shopSeat(i, fn) { const was = _shop.at; if (!_shop.seats[i]) return; _shop.at = i; try { fn(); } finally { _shop.at = was; } }
// A key of somebody's while the shop is open (local_players.js; true: it was).
function shopKey(ev, down) {
    if (!_shopMany() || _menuEl('keys-popup').open) return false;
    for (let i = 0; i < _shop.seats.length; i++) {
        const k = _seatKeys[i].indexOf(ev.code);
        if (k < 0) continue;
        ev.preventDefault(); ev.stopImmediatePropagation();
        if (!down || !(ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey)) shopPress(i, k, ev.timeStamp, down);
        return true;
    }
    return false;
}
// Seat i's key k (SEAT_KEYS), or the same of its gamepad.
function shopPress(i, k, now, down) {
    const name = SEAT_KEYS[k], id = i + name;
    if (!down) { _shop.held.delete(id); return; }
    if (k > 3) { _shopSeat(i, name === 'prev' ? _shopRandomPress : _shopReadyPress); return; }
    const S = _shop.seats[i];
    S.tap = S.tap || {};
    _shop.held.set(id, { i, name, at: performance.now() + 260, fast: now - (S.tap[name] || -1e9) < SEAT_DOUBLE_MS });
    S.tap[name] = now;
    _shopStep(i, name, 0.05);
    if (!_shop.holdTimer) _shop.holdTimer = setInterval(_shopHold, 30);
}
// (part: of all one could have of it.)
function _shopStep(i, name, part) {
    _shopSeat(i, () => {
        const S = _shop.seats[i], rows = [..._shop.rows.keys()], at = Math.max(0, rows.indexOf(S.row));
        if (name === 'up' || name === 'down') { S.row = rows[(at + (name === 'up' ? rows.length - 1 : 1)) % rows.length]; _shop.rows.get(S.row).row.scrollIntoView({ block: 'nearest' }); _shopNumbers(); }
        else { const step = Math.max(1, Math.round(_shopAll(S.row) * part)); _shopSet(S.row, (_shop.plan[S.row] || 0) + (name === 'left' ? -step : step)); }
    });
}
function _shopHold() {
    if (!_shop.held.size || !_shopMany()) { clearInterval(_shop.holdTimer); _shop.holdTimer = 0; _shop.held.clear(); return; }
    const now = performance.now();
    for (const h of _shop.held.values()) {
        if (now < h.at) continue;
        const rows = h.name === 'up' || h.name === 'down';
        h.at = rows ? now + (h.fast ? 55 : 110) : now;
        _shopStep(h.i, h.name, h.fast ? 0.04 : 0.02);
    }
}
function shopKeysShown() { if (_shopMany()) { _shopRows(_shop.R); _shopTeams(); _shopNumbers(); } }
// (A channel may deliver out of order: the armies are numbered.)
function shopNumber() { return _shop.n = Math.max(_shop.n + 1, Date.now()); }
function _shopLater() { _shop.seats[_shop.at].dirty = true; if (!_shop.timer) _shop.timer = setTimeout(_shopSend, 120); }
function _shopSend() {
    clearTimeout(_shop.timer); _shop.timer = 0;
    if (!_shop.R) return;
    if (_shopMany()) {
        const at = _shop.R.round;
        for (const [i, S] of _shop.seats.entries()) if (S.dirty && lobbyDraft) { S.dirty = false; lobbyArmyTake(myPeerId, { type: 'LOBBY_ARMY', at, n: shopNumber(), plan: S.plan, ready: S.ready, ...(i > 0 ? { t: S.t } : {}) }); }
        return;
    }
    const msg = { type: 'LOBBY_ARMY', at: _shop.R.round, n: shopNumber(), plan: _shop.plan, ready: _shop.ready };
    if (lobbyDraft) lobbyArmyTake(myPeerId, msg);
    else if (connections[0]) try { connections[0].send(msg); } catch { }
}
// (A teammate's change of the army both buy.)
function shopPlanTold(data) {
    if (!_shop.R || Number(data.at) !== _shop.R.round || !(Number(data.n) > _shop.toldN)) return;
    _shop.toldN = Number(data.n);
    if (_shop.timer) return;
    _shop.seats[0].plan = arenaValid(data.plan, _shop.R);
    _shopNumbers();
}
// The shop as told (match_draft.js lobbyDraftShow); null: none.
function shopShow(D) {
    const box = _menuEl('shop-popup');
    if (!D) { _shop.R = null; clearTimeout(_shop.timer); _shop.timer = 0; if (box.open) box.close(); return; }
    const R = D.R;
    if (!_shop.R || _shop.R.round !== R.round || !box.open) {
        // (toldN: another round's host may be another player, whose clock is behind the last one's.)
        _shop.R = R; _shop.at = 0; _shop.toldN = 0;
        _shop.seats = [_draftMe(), ...(lobbyDraft ? lobbyDraft.locals : [])].map(t => ({ t, plan: {}, ready: false }));
        _shop.held.clear();
        // (The last round's army again, as far as the money goes: to change, or to keep with one key.)
        if (_shopMany()) for (const [i, S] of _shop.seats.entries()) { S.plan = R.round > 1 ? arenaValid(_shop.last[S.t], R) : {}; S.row = Object.keys(S.plan)[0]; if (arenaCount(S.plan)) _shopSeat(i, _shopLater); }
        box.classList.toggle('is-many', _shopMany());
        _shopRows(R);
        _menuEl('btn-shop-leave').textContent = lobbyDraft ? 'Cancel' : 'Leave';
        if (!box.open) box.showModal();
        if (!_shopMany()) _menuEl('btn-shop-ready').focus(); else if (document.activeElement) document.activeElement.blur();
    }
    _shop.D = D;
    _shopTeams();
    _shopNumbers();
}
function _shopTeams() {
    const D = _shop.D, R = _shop.R;
    if (!D || !R) return;
    const me = _draftMe(), teams = _shopMany() ? D.teams.filter(t => !_shop.seats.some(S => S.t === t)) : D.teams;
    // (Everyone's rounds won, and who is done.)
    const html = teams.map(t => `<span class="mode-team${t === me ? ' is-me' : ''}" style="--c:${_draftColor(t)}" title="${t === me ? 'You' : D.ais.includes(t) ? 'AI' : TEAM_COLOR_NAMES[t] || ''}"><span class="mode-dots">${arenaDots(R.wins[t] || 0, R.need)}</span>${D.ready.includes(t) || D.ais.includes(t) ? ' ✓' : ''}</span>`).join(''), at = _menuEl('shop-teams');
    if (at.dataset.html !== html) { at.dataset.html = html; at.innerHTML = html; }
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
        const seats = _shopMany() ? _shop.seats.map((S, i) => `<label class="shop-cell" style="--c:${_draftColor(S.t)}"><input type="range" min="0" max="1000" step="1" value="0" tabindex="-1" data-of="${k}" data-seat="${i}" aria-label="${esc(localLobbyName(S.t))}: ${name}"><span>0</span></label>`).join('') : '';
        if (seats) return `<div class="shop-unit" data-row="${k}"><span class="shop-name" title="${esc(more)}"><img src="${getItemThumbnail(k, 32)}" width="28" height="28" alt=""><b>${name}</b></span>` + cell(k, 'hp', 'Energy (what it can take)', ['energy']) + cell(k, 'dps', 'Damage a second', ['atk', 'atkCd']) + cell(k, 'speed', 'Speed', ['speed']) + `<span class="shop-price">${_shopNumber(R.prices[k])} ⚡</span>${seats}</div>`;
        return `<div class="shop-unit" data-row="${k}"><button type="button" data-unit="${k}" title="${esc(more)}"><img src="${getItemThumbnail(k, 32)}" width="28" height="28" alt=""><b>${name}</b></button>`
            + cell(k, 'hp', 'Energy (what it can take)', ['energy']) + cell(k, 'dps', 'Damage a second', ['atk', 'atkCd']) + cell(k, 'speed', 'Speed', ['speed'])
            + `<span class="shop-price">${_shopNumber(R.prices[k])} ⚡</span><input type="range" min="0" max="1000" step="1" value="0" data-of="${k}" aria-label="${name}"><input type="number" min="0" step="1" value="0" data-of="${k}" aria-label="How many: ${name}"></div>`;
    };
    const box = _menuEl('shop-units');
    box.innerHTML = `<div class="shop-unit shop-head"><span>${R.level > 1 ? 'Level ' + R.level : ''}</span><span title="Energy (what it can take)">Energy</span><span title="Damage a second">Damage</span><span>Speed</span><span>Price</span>${_shopMany() ? _shop.seats.map((S, i) => `<span class="shop-seat" style="--c:${_draftColor(S.t)}"><b>${esc(localLobbyName(S.t))}</b><span class="shop-money"></span>${shopPad(i)}<span class="mode-dots">${arenaDots(R.wins ? R.wins[S.t] || 0 : 0, R.need)}</span></span>`).join('') : '<span></span><span></span>'}</div>` + units.map(row).join('')
        + (_shopMany() ? `<div class="shop-unit shop-foot"><span></span><span></span><span></span><span></span><span></span>${_shop.seats.map((S, i) => `<span class="shop-seat" style="--c:${_draftColor(S.t)}"><button type="button" tabindex="-1" data-seat-do="${i}-random" title="Random"><kbd>${esc(seatHint(i, _shop.seats.length, 4))}</kbd>🎲</button><button type="button" tabindex="-1" data-seat-do="${i}-ready" aria-pressed="false"><kbd>${esc(seatHint(i, _shop.seats.length, 5))}</kbd>Ready</button></span>`).join('')}</div>` : '');
    box.style.setProperty('--seats', _shop.seats.length);
    _shop.rows.clear();
    for (const el of box.children) if (el.dataset.row) _shop.rows.set(el.dataset.row, { row: el, range: el.querySelector('input[type="range"]'), number: el.querySelector('input[type="number"]') });
    box.scrollTop = 0;
}
// (Four keys as they lie on the keyboard; pressed: others.)
function shopPad(i) { if (seatPadOf(i, _shop.seats.length)) return '<span class="shop-pad is-pad" title="Gamepad">🎮</span>'; const K = _seatKeys[i].map(k => _escapeHtml(seatKeyLabel(k))); return `<button type="button" class="shop-pad" tabindex="-1" data-seat-do="${i}-keys" title="Keys" aria-label="Keys"><kbd>${K[0]}</kbd><kbd>${K[1]}</kbd><kbd>${K[2]}</kbd><kbd>${K[3]}</kbd></button>`; }
function _shopNumbers() {
    const R = _shop.R;
    if (!R) return;
    if (_shopMany()) { _shopSeatsNumbers(R); return; }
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

function _shopSeatsNumbers(R) {
    const box = _menuEl('shop-units'), money = box.querySelectorAll('.shop-seat .shop-money'), go = box.querySelectorAll('[data-seat-do$="-ready"]');
    _shop.seats.forEach((S, i) => _shopSeat(i, () => {
        if (!_shop.rows.has(S.row)) S.row = _shop.rows.keys().next().value;
        _shop.last[S.t] = S.plan;
        money[i].textContent = _shopNumber(R.pay - arenaCost(S.plan, R)) + ' ⚡';
        for (const [k, r] of _shop.rows) {
            const cell = r.row.querySelectorAll('.shop-cell')[i], range = cell.firstChild, n = S.plan[k] || 0, all = Math.max(1, _shopAll(k)), at = String(Math.round(n / all * 1000));
            if (range.value !== at) range.value = at;
            range.style.setProperty('--most', (_shopMost(k) / all * 100).toFixed(1) + '%');
            cell.lastChild.textContent = n ? n.toLocaleString('en-US') : '';
            cell.classList.toggle('is-at', S.row === k); cell.classList.toggle('is-bought', n > 0); cell.classList.toggle('is-done', S.ready);
        }
        go[i].setAttribute('aria-pressed', String(S.ready));
    }));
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
    el.innerHTML = `<div>${winner < 0 ? 'Draw' : localSeatsOn() && seatTeams.includes(winner) ? _escapeHtml(watchTeamName(winner)) + ' wins the round' : winner === localPlayerId ? 'You win the round' : `${AI_TEAMS.includes(winner) ? `The ${TEAM_COLOR_NAMES[winner]} AI` : TEAM_COLOR_NAMES[winner] || 'Team'} wins the round`}</div><small>${arenaScoreHtml()}</small>`;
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
