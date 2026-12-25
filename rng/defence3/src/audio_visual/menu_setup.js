"use strict";

// ============================================================
// THE MAIN MENU'S SETTINGS: saved ones, limits, the experimental ones
// ============================================================
// Everything here runs on a press in the menu or the lobby, or as a match is made: nothing in a match.
// (The simulation's worker loads this file too, with a stand-in page: nothing below touches the page until
// initMenuSetup.)
const _menu = { ready: false, was: {}, maps: new Map(), online: null, defaults: null, key: '', loaded: 'defaults', timer: 0 };
const _menuEl = id => document.getElementById(id);
const _menuNum = (id, none) => { const el = _menuEl(id), v = el && String(el.value).trim() !== '' ? Number(el.value) : NaN; return Number.isFinite(v) ? v : none; };
const _menuOn = id => { const el = _menuEl(id); return !!(el && el.checked); };
const _menuSet = (id, v) => { const el = _menuEl(id); if (!el) return; if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') _setNumericOrText(el, v); else el.value = String(v); };
function _setNumericOrText(el, v) {
    if ([...el.options].some(o => o.value === String(v))) el.value = String(v);
    else { const near = _nearestNumericOption(el, v); if (near !== null) el.value = near; }
}

// ---- the experimental features' settings ----
function menuExperimentalOn() { return _menuOn('cfg-experimental'); }
// Read into the rules (readConfigFromMenu, and a snapshot of the menu). Off: none of them, whatever is set below.
function menuRulesRead() {
    if (!_menu.ready) return;
    EXPERIMENTAL_ON = menuExperimentalOn();
    const items = {};
    for (const v of VOTE_ITEMS) { const it = _howOf((_menuEl('cfg-how-' + v.id) || {}).value); if (it) items[v.id] = it; }
    VOTES = votesNormal({ seconds: _menuNum('cfg-vote-seconds', NaN), out: VOTES.out, items });
    const mode = String((_menuEl('cfg-gamemode') || {}).value || 'destroy'), build = String((_menuEl('cfg-build-mode') || {}).value);
    gameMode = Object.hasOwn(MATCH_MODES, mode) && (EXPERIMENTAL_ON || !MATCH_MODES[mode].experimental) ? mode : 'destroy';
    BUILD_MODE = EXPERIMENTAL_ON && gameMode !== 'arena' && BUILD_MODES.includes(build) ? build : 'visible';
    const D = MODE_SETUP_DEFAULT, research = String((_menuEl('cfg-arena-research') || {}).value || '');
    MODE_SETUP = {
        size: Math.max(1, _menuNum('cfg-arena-size', D.size)), army: String((_menuEl('cfg-arena-army') || {}).value || D.army), wins: _menuNum('cfg-arena-wins', D.wins), zone: _menuNum('cfg-arena-zone', D.zone),
        density: _menuNum('cfg-arena-density', D.density), level: _menuNum('cfg-unit-level', D.level), research: research === 'set' ? 'set' : 'random', researchMax: /^\d+$/.test(research) ? Number(research) : D.researchMax
    };
}
// A setting's "how" control: '' set here; 'random', 'random2' (so many out); 'ban1', 'pick2'; 'list'.
function _howOf(value) {
    const m = /^(random|ban|pick|list)(\d?)$/.exec(String(value || ''));
    return m ? { how: m[1] === 'ban' || m[1] === 'pick' ? 'vote' : m[1], way: m[1] === 'pick' ? 'pick' : 'ban', n: Number(m[2]) || 1 } : null;
}
const _howValue = (it, group) => !it ? '' : it.how === 'vote' ? it.way + it.n : it.how === 'random' ? (group ? 'random' + it.n : 'random') : it.how;
// The rules into their controls (a config applied), and what shows with them.
function menuRulesShown() {
    if (!_menu.ready) return;
    const M = MODE_SETUP;
    _unitLevelsFill();
    for (const [id, v] of [['cfg-experimental', EXPERIMENTAL_ON], ['cfg-vote-seconds', VOTES.seconds], ['cfg-build-mode', BUILD_MODE], ['cfg-arena-size', M.size], ['cfg-arena-army', M.army], ['cfg-arena-wins', M.wins], ['cfg-arena-zone', M.zone],
        ['cfg-arena-density', M.density], ['cfg-unit-level', M.level], ['cfg-arena-research', M.research === 'set' ? 'set' : M.researchMax]]) _menuSet(id, v);
    for (const v of VOTE_ITEMS) _menuEl('cfg-how-' + v.id).value = _howValue(VOTES.items[v.id], v.group);
    menuRefresh();
}
// What there is to draw or vote on of a setting: its control's choices.
function menuVoteChoices(v) {
    const most = Math.floor(_menuNum('cfg-max-thing-level', 20)), out = [];
    for (const o of _menuEl(v.el).options) {
        if (o.hidden || o.disabled || o.value.startsWith('@') || (o.parentElement.tagName === 'OPTGROUP' && o.parentElement.hidden) || (v.only && !v.only.includes(o.value)) || (v.id === 'level' && Number(o.value) > most)) continue;
        out.push({ id: v.id + ':' + o.value, kind: v.id, label: o.textContent.trim(), what: v.id === 'mode' ? (MATCH_MODES[o.value] || {}).what || '' : '', keys: [] });
    }
    return out;
}
// What the menu shows for its settings now: the experimental fields, a mode's own, the limits, the buttons' words.
function menuRefresh() {
    if (!_menu.ready) return;
    const exp = menuExperimentalOn(), modeEl = _menuEl('cfg-gamemode'), group = _menuEl('cfg-gamemode-exp'), mapEl = _menuEl('cfg-map-type');
    group.hidden = group.disabled = !exp;
    if (!exp && (MATCH_MODES[modeEl.value] || {}).experimental) modeEl.value = 'destroy';
    if (!exp && mapEl.value.startsWith('custom:')) mapEl.value = mapEl.querySelector('option[selected]') ? mapEl.querySelector('option[selected]').value : 'islands';
    const how = id => exp ? _menuEl('cfg-how-' + id).value : '', open = how('mode') !== '', mode = modeEl.value, arena = mode === 'arena' && !open;
    modeEl.title = (MATCH_MODES[mode] || {}).what || '';
    // (A mode's own rows: also while the mode is still open.)
    for (const el of document.querySelectorAll('#lobby-settings .exp')) el.hidden = !exp || (!!el.dataset.mode && !open && el.dataset.mode !== mode);
    for (const el of document.querySelectorAll('#lobby-settings [data-not-mode]')) el.hidden = (el.classList.contains('exp') && !exp) || (!open && el.dataset.notMode === mode);
    // A setting that is random or voted on: that instead of its value.
    let voted = false;
    for (const v of VOTE_ITEMS) {
        const h = how(v.id), el = _menuEl('cfg-how-' + v.id);
        if (/^(ban|pick)/.test(h) && !el.closest('.lobby-setting-row').hidden) voted = true;
        if (v.el) {
            const own = _menuEl(v.el), ways = own.querySelector('.vote-ways');
            ways.hidden = ways.disabled = !exp;
            (own.closest('.lobby-pair') || own).hidden = h !== ''; el.hidden = h === '';
            _menu.was[v.id] = own.value;
        }
        else { const b = _menuEl('btn-choose-' + v.id), n = VOTES.out.filter(id => (BAN_GROUPS.find(g => g.id === id) || {}).kind === v.id).length; b.hidden = h !== 'list'; b.textContent = n ? n + ' out' : 'Choose'; }
    }
    _menuEl('vote-seconds-row').hidden = !voted;
    // (The arena's research as set: the same editor.)
    _menuEl('starting-things-row').hidden = arena && _menuEl('cfg-arena-research').value !== 'set';
    // My maps: there with the experimental features; a chosen one brings its size, void and mines.
    const mine = _menuEl('cfg-map-type-mine'), custom = how('map') === '' ? menuCustomMap() : null;
    mine.hidden = mine.disabled = !exp || !mine.children.length;
    for (const id of ['cfg-mapsize', 'cfg-mapheight', 'cfg-void-density', 'cfg-mine-density']) { const el = _menuEl(id); el.disabled = !!custom; el.classList.toggle('is-given', !!custom); }
    if (custom) { _menuEl('cfg-mapsize').value = String(custom.w); _menuEl('cfg-mapheight').value = custom.h === custom.w ? '0' : String(custom.h); }
    // (Who shares a screen sees everything: so does everybody.)
    { const el = _menuEl('cfg-full-vis'), all = exp && lobbyLocals.length > 0; if (all && !el.disabled) { _menu.visWas = el.value; el.value = 'full'; el.disabled = true; } else if (!all && el.disabled) { el.disabled = false; el.value = _menu.visWas; } el.classList.toggle('is-given', all); }
    turnRowsShown(exp && !arena);
    for (const id of ['length', 'wait', 'moves', 'act', 'spend', 'grow']) _menuEl(`cfg-turn-${id}-custom`).hidden = _menuEl('cfg-turn-' + id).value !== 'custom';
    lobbyAiRender();
    menuLimitsShown();
    // (One line of what the mode is; more with Ctrl over it.)
    const line = _menuEl('mode-line');
    if (open) line.hidden = true;
    line.textContent = modeLine(mode, _menuNum('cfg-arena-wins', 3)); line.title = (MATCH_MODES[mode] || {}).more || '';
    const things = startingResourcesConfig || {}, count = o => Object.values(o || {}).reduce((n, m) => n + (Object.values(m).some(v => v > 0) ? 1 : 0), 0);
    const kinds = arena ? 0 : count(things.spawnCounts), levels = count(arena ? Object.fromEntries(Object.entries(things.researchLevels || {}).filter(([id]) => id.startsWith('unit:'))) : things.researchLevels);
    _menuEl('starting-things-label').textContent = arena ? 'Unit Research' : 'Starting Units & Research';
    _menuEl('btn-open-starting-resources').textContent = kinds || levels ? [kinds ? kinds + ' kinds' : '', levels ? levels + ' researched' : ''].filter(Boolean).join(', ') : 'Nothing';
}
// The turns' rows. (On with a second player at this device, off again without: the choice in between is one's own.)
function turnRowsShown(on) {
    const el = _menuEl('cfg-turn-mode'), many = lobbyLocals.length > 0;
    if (many !== !!_menu.turnsMany) { _menu.turnsMany = many; if (many && el.value === 'off') { el.value = 'plan'; _menu.turnsGiven = true; } else if (!many && _menu.turnsGiven) { el.value = 'off'; _menu.turnsGiven = false; } }
    const v = el.value;
    for (const id of ['mode', 'spend', 'grow', 'moves', 'act', 'length', 'wait']) _menuEl(`turn-${id}-row`).hidden = !on || (id !== 'mode' && v === 'off') || (id === 'act' && v === 'live') || (id === 'grow' && _menuEl('cfg-turn-spend').value === '0');
}
// Whether the starting things are the arena's: units' research alone (hud.js renderStartingResourcesPopupContent).
function menuArenaResearch() { return _menu.ready && menuExperimentalOn() && _menuEl('cfg-gamemode').value === 'arena' && _menuEl('cfg-how-mode').value === ''; }
// Every unit's research at random, up to R3; energy stays (data_dynamic.js setStartingResearchLevel).
function randomizeStartingResearch() {
    const most = Math.min(3, Math.floor(_menuNum('cfg-max-research-level', 10)));
    for (const k of Object.keys(BASE_UNIT_STATS)) for (const s of ['energy', ...ARENA_STATS]) if (getResearchStatEntry('unit', k, s)) setStartingResearchLevel(getStartingThingId('unit', k), s, s === 'energy' || !(getThingStatBase(k, 'atk') > 0) ? 0 : Math.floor(Math.random() * (most + 1)));
}
// The unit levels there are: up to Max Level.
function _unitLevelsFill() {
    const el = _menuEl('cfg-unit-level'), most = Math.max(1, Math.min(THING_LEVEL_CAP, Math.floor(_menuNum('cfg-max-thing-level', 20))));
    const own = [...el.children].filter(o => o.tagName === 'OPTION');
    if (own.length === most) return;
    const was = Math.min(most, Number(el.value) || 1);
    for (const o of own) o.remove();
    el.prepend(...Array.from({ length: most }, (_, i) => { const o = document.createElement('option'); o.value = o.textContent = String(i + 1); return o; }));
    el.value = String(was);
}
// Max Research Level: no more than has an effect at this Max Level (data_dynamic.js researchLevelLimit).
function menuLimitsShown() {
    _unitLevelsFill();
    const level = Math.max(1, Math.min(THING_LEVEL_CAP, Math.floor(_menuNum('cfg-max-thing-level', 20)))), most = researchLevelLimit(level), el = _menuEl('cfg-max-research-level');
    el.max = String(most);
    _menuEl('cfg-max-research-range').textContent = '1–' + most;
    el.title = `The highest research level. At Max Level ${level} up to ${most}: past that the numbers no longer fit.`;
    if (Number(el.value) > most) { el.value = String(most); showUiBanner(`Max Research Level is ${most} now: the most at Max Level ${level}.`, 'info', 4000); }
}

// ---- drawn maps in the Map Type list ----
function _menuMapsFill() {
    _menu.maps = customMapsSaved();
    // (A map that came with a config: a host's, a settings file's. Not saved here, listed while it is in use.)
    if (_menu.online && !_menu.maps.has(_menu.online.name)) _menu.maps.set(_menu.online.name, _menu.online);
    const mine = _menuEl('cfg-map-type-mine'), el = _menuEl('cfg-map-type'), was = el.value;
    mine.replaceChildren(...[..._menu.maps.values()].map(m => { const o = document.createElement('option'); o.value = 'custom:' + m.name; o.textContent = `${m.name} (${m.w}×${m.h})`; return o; }));
    if ([...el.options].some(o => o.value === was)) el.value = was;
}
// The drawn map chosen in the menu (null: one of the map types).
function menuCustomMap() {
    if (!_menu.ready || !menuExperimentalOn()) return null;
    const v = String((_menuEl('cfg-map-type') || {}).value || '');
    return v.startsWith('custom:') ? _menu.maps.get(v.slice(7)) || null : null;
}
function menuCustomMapShow(map) {
    if (!_menu.ready || !map) return;
    const have = _menu.maps.get(map.name);
    if (!have || have.cells !== map.cells || have.w !== map.w || JSON.stringify(have.spawns) !== JSON.stringify(map.spawns)) {
        if (have) map = { ...map, name: customMapName(map.name.slice(0, 26) + ' (new)') };
        _menu.online = map;
    }
    _menuMapsFill();
    _menuEl('cfg-map-type').value = 'custom:' + map.name;
}

// ---- settings saved in this browser, by name ----
// (Match settings only: the display and sound ones are kept by themselves. The defaults stay what a page starts with.)
const SAVED_SETTINGS_STORE = 'defence3.settings';
function _savedSettings() { try { const v = JSON.parse(localStorage.getItem(SAVED_SETTINGS_STORE) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } }
function _menuSettingsSnapshot() {
    const data = createMainMenuSettingsSnapshot();
    delete data.ui;
    for (const kind of ['numbers', 'selects', 'checks']) for (const id in data.lobby[kind]) if (!id.startsWith('cfg-')) delete data.lobby[kind][id];
    const C = data.editableConfig.config || {};
    delete C.MATCH_BANS; if (C.MODE) delete C.MODE.match;
    return data;
}
// (The stat tables are most of it, ~200 KB: left out when they are the game's own.)
function _settingsPack(data) { const out = { ...data, editableConfig: { ...data.editableConfig } }; if (JSON.stringify(out.editableConfig.tables) === _menu.tables) delete out.editableConfig.tables; return out; }
function _settingsUnpack(data) { const out = JSON.parse(JSON.stringify(data)); if (out.editableConfig && !out.editableConfig.tables) out.editableConfig.tables = JSON.parse(_menu.tables); return out; }
// What tells one state of the menu from another.
function _menuKey() {
    let key = JSON.stringify(startingResourcesConfig) + JSON.stringify(VOTES.out) + _menu.edits;
    for (const el of document.querySelectorAll('#lobby [id^="cfg-"], #optimization-popup [id^="cfg-"]')) if (el.matches('input, select')) key += '|' + (el.type === 'checkbox' ? el.checked : el.value);
    return key;
}
function _savedSettingsFill() {
    const el = _menuEl('saved-settings'), names = Object.keys(_savedSettings()).sort((a, b) => a.localeCompare(b)), changed = _menuKey() !== _menu.key;
    const label = n => n === 'defaults' ? 'Defaults' : n.slice(2), opts = [['defaults', 'Defaults'], ...names.map(n => ['s:' + n, n])];
    if (changed) opts.unshift(['', label(_menu.loaded) + ' (changed)']);
    if (JSON.stringify(opts) !== el.dataset.opts) {
        el.dataset.opts = JSON.stringify(opts);
        el.replaceChildren(...opts.map(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; if (!v) o.hidden = true; return o; }));
    }
    el.value = changed ? '' : _menu.loaded;
    _menuEl('btn-delete-settings').disabled = _menu.loaded === 'defaults';
}
function _menuLoaded(name) { _menu.loaded = name; _menu.edits = 0; _menu.key = _menuKey(); _savedSettingsFill(); }
function loadSavedSettings(name) {
    const data = name === 'defaults' ? _menu.defaults : _savedSettings()[name.slice(2)];
    if (!data) { _savedSettingsFill(); return false; }
    applyMainMenuSettingsSnapshot(_settingsUnpack(data));
    menuRefresh();
    _menuLoaded(name);
    showUiBanner(name === 'defaults' ? 'The default settings.' : `Settings "${name.slice(2)}" loaded.`, 'success', 1800);
    menuChanged(true);
    return true;
}
function saveSettingsAs(name) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 32);
    if (!name) return false;
    const all = _savedSettings(), had = Object.hasOwn(all, name);
    if (had && _menu.loaded !== 's:' + name && !confirm(`Replace the saved settings "${name}"?`)) return false;
    all[name] = _settingsPack(_menuSettingsSnapshot());
    try { localStorage.setItem(SAVED_SETTINGS_STORE, JSON.stringify(all)); }
    catch { showUiBanner('The settings could not be saved: this browser\'s storage is full or switched off. Export them to a file instead.', 'error', 6000); return false; }
    _menuLoaded('s:' + name);
    showUiBanner(`Settings saved as "${name}".`, 'success', 1800);
    return true;
}
function deleteSavedSettings() {
    const name = _menu.loaded.slice(2);
    if (_menu.loaded === 'defaults' || !confirm(`Delete the saved settings "${name}"?`)) return;
    const all = _savedSettings();
    delete all[name];
    try { localStorage.setItem(SAVED_SETTINGS_STORE, JSON.stringify(all)); } catch { }
    // (The settings themselves stay as they are.)
    _menu.loaded = 'defaults'; _menu.key = '';
    _savedSettingsFill();
}
// (A config edited by hand, the starting units: changes no control tells of.)
function menuSettingsEdited() { if (_menu.ready) { _menu.edits = (_menu.edits || 0) + 1; menuChanged(true); } }
// Something of the menu changed: shown a moment later, once (and told to the lobby by a host).
function menuChanged(refresh = false) {
    if (!_menu.ready || gameStarted) return;
    if (refresh) menuRefresh();
    clearTimeout(_menu.timer);
    _menu.timer = setTimeout(() => {
        if (gameStarted) return;
        _savedSettingsFill();
        if (isHost && connections.length) broadcastLobbyState();
        if ((isHost && connections.length) || lobbyUiMode === 'room') renderOnlineLobby(); else lobbyRulesRender();
    }, 60);
}

// ---- the match's menu, with the match ----
// A rematch and an arena's next round are made of the host's menu. The host left: the next one had only its own, and the
// "same match again" was another (its map, its mode, no AIs). So a start tells its menu (matchStartConfig.menu), and a
// guest who has become the host since takes it for its own as the match ends. A guest's own menu (which a match's rules
// are written over) is kept before its first match, and there again back at the main menu.
let _matchMenuMine = '', _menuOwn = null, _aisOwn = null;
function matchMenuKeep() {
    if (!_menu.ready || _menuOwn || isHost) return;
    try { _menuOwn = { menu: _settingsPack(_menuSettingsSnapshot()), loaded: _menu.loaded, changed: _menuKey() !== _menu.key }; } catch (err) { console.warn('[MENU]', err); }
}
function matchMenuText() {
    if (!_menu.ready) return '';
    try { return _matchMenuMine = JSON.stringify({ menu: _settingsPack(_menuSettingsSnapshot()), ais: lobbyAis, aiSetup: aiSetupValid(lobbyAiSetup, lobbyAis) }); }
    catch (err) { console.warn('[MENU] the match goes without its menu', err); return ''; }
}
// (As its match is over, before the lobby is back.)
function matchMenuAdopt() {
    const text = matchStartConfig && matchStartConfig.menu;
    if (!_menu.ready || !isHost || typeof text !== 'string' || !text || text === _matchMenuMine) return;
    try {
        const M = JSON.parse(text);
        applyMainMenuSettingsSnapshot(_settingsUnpack(M.menu));
        lobbyAis = aiTeamsValid(M.ais); lobbyAiSetup = aiSetupValid(M.aiSetup, lobbyAis);
        _matchMenuMine = text;
        menuRefresh(); _savedSettingsFill();
    } catch (err) { console.warn('[MENU] the match\'s menu could not be taken over', err); }
}
// (Back at the main menu: this player's own again.)
function matchMenuDrop() {
    const own = _menuOwn;
    _menuOwn = null; _matchMenuMine = '';
    if (_aisOwn) { lobbyAis = _aisOwn.ais; lobbyAiSetup = _aisOwn.setup; _aisOwn = null; }
    if (!own) return;
    try { applyMainMenuSettingsSnapshot(_settingsUnpack(own.menu)); menuRefresh(); _menuLoaded(own.loaded); if (own.changed) { _menu.key = ''; _savedSettingsFill(); } } catch (err) { console.warn('[MENU]', err); }
}

// ---- the lobby: the host's rules, in a few words ----
let lobbyRules = null;
function lobbyRulesNow() {
    if (!_menu.ready) return null;
    menuRulesRead();
    const has = how => !EXPERIMENTAL_ON ? [] : VOTE_ITEMS.filter(v => { const it = VOTES.items[v.id]; return it && it.how === how && (VOTES.items.mode || ((!v.mode || v.mode === gameMode) && (!v.not || v.not !== gameMode))); }).map(v => v.id);
    return { mode: gameMode, wins: MODE_SETUP.wins, votes: has('vote'), random: has('random'), ais: lobbyAis.slice(), aiSetup: aiSetupValid(lobbyAiSetup, lobbyAis),
        ...(lobbyLocals.length ? { locals: lobbyLocals.map(l => ({ t: l.t, name: localLobbyName(l.t) })), turn: menuTurnLen() } : {}) };
}
function lobbyRulesTake(rules) { lobbyRules = rules && typeof rules === 'object' ? rules : null; if (lobbyRules) { _aisOwn = _aisOwn || { ais: lobbyAis, setup: lobbyAiSetup }; lobbyAis = aiTeamsValid(lobbyRules.ais); lobbyAiSetup = aiSetupValid(lobbyRules.aiSetup, lobbyAis); } }
function lobbyRulesRender() {
    const box = _menu.ready ? _menuEl('lobby-rules') : null;
    if (!box) return;
    const R = isHost ? lobbyRulesNow() : connections.length ? lobbyRules : null, M = R && Object.hasOwn(MATCH_MODES, String(R.mode)) ? MATCH_MODES[R.mode] : null;
    const list = v => (Array.isArray(v) ? v : []).filter(voteItem), names = v => list(v).map(id => voteItem(id).label).join(', ');
    let html = '';
    if (M) {
        if (![...list(R.votes), ...list(R.random)].includes('mode')) html += `<b title="${_escapeHtml(M.more)}">${M.label}</b><span title="${_escapeHtml(M.more)}">${modeLine(R.mode, R.wins)}</span>`;
        if (list(R.votes).length) html += `<span title="In turns, before the match.">Vote: <b>${names(R.votes)}</b></span>`;
        if (list(R.random).length) html += `<span>Random: <b>${names(R.random)}</b></span>`;
    }
    // (Somebody shares the host's screen: turns, but in the arena.)
    if (M && Array.isArray(R.locals) && R.locals.length && R.mode !== 'arena' && turnLenValid(R.turn)) html += `<span>Turns: <b>${turnLenLabel(R.turn)}</b></span>`;
    if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
    box.hidden = !html;
    lobbyAiRender();
}

// ---- AI players: on the free teams, added by the host (or alone) ----
let lobbyAis = [];
let lobbyAiSetup = {}; // (By team: match_modes.js AI_OPTIONS.)
// (The teams that players have: an AI in the way of one takes another, or goes.)
function _lobbyPlayersTaken() { return new Set(isHost || connections.length ? lobbyPlayers.map(p => Math.max(0, TEAM_PRESET_COLORS.indexOf(normalizeLobbyColor(p.color)))) : [0]); }
function lobbyAiTaken() { return new Set([..._lobbyPlayersTaken(), ...lobbyLocalsShown().map(l => l.t)]); }
function lobbyAiSettle(taken = _lobbyPlayersTaken()) {
    const out = [];
    lobbyLocalsSettle(taken);
    taken = new Set([...taken, ...lobbyLocals.map(l => l.t)]);
    if (!menuExperimentalOn()) return lobbyAis = out;
    for (let t of lobbyAis) { if (taken.has(t) || out.includes(t)) t = TEAM_PRESET_COLORS.findIndex((_, i) => !taken.has(i) && !lobbyAis.includes(i) && !out.includes(i)); if (t >= 0) out.push(t); }
    // (One that had to take another team keeps its settings.)
    { const was = lobbyAis.filter(t => !out.includes(t)); for (const t of out) if (!lobbyAis.includes(t) && was.length) lobbyAiSetup[t] = lobbyAiSetup[was.shift()]; }
    lobbyAis = out.sort((a, b) => a - b);
    return lobbyAis;
}
function lobbyAiSet(list) {
    lobbyAis = list;
    lobbyAiSettle();
    if (isHost && connections.length) broadcastLobbyState(true);
    renderOnlineLobby();
    lobbyAiRender();
}
function lobbyAiRender() {
    const box = _menu.ready ? _menuEl('lobby-ais') : null;
    if (!box) return;
    const mine = lobbyUiMode !== 'guest';
    if (mine) lobbyAiSettle();
    if (lobbyAis.length) aiFilesWarm();
    const taken = lobbyAiTaken(), free = TEAM_PRESET_COLORS.length - taken.size - lobbyAis.length;
    const words = t => _escapeHtml(aiSetupWords(aiSetupOne(lobbyAiSetup[t])).join(' · '));
    const html = (!menuExperimentalOn() && mine) || lobbyUiMode === 'main' ? '' : lobbyLocalsHtml(mine, free) + lobbyAis.map(t => { const c = TEAM_PRESET_COLORS[t], name = TEAM_COLOR_NAMES[t]; return `<div class="lobby-ai"><${mine ? `button type="button" data-ai-color="${t}"` : 'span'} class="lobby-color is-shown" style="--c:${c}" title="${name} team${mine && free > 0 ? ': press for another' : ''}" aria-label="AI: ${name} team"></${mine ? 'button' : 'span'}><b>AI</b>${mine ? `<button type="button" class="lobby-ai-set" data-ai-set="${t}" title="How it plays" aria-label="Set how the ${name} AI plays">${words(t)} <i>⚙</i></button>` : `<span>${words(t)}</span>`}${mine ? `<button type="button" data-ai-out="${t}" title="Take it out" aria-label="Take the ${name} AI out">✕</button>` : ''}</div>`; }).join('')
        + (mine && free > 0 ? `<button type="button" id="btn-add-ai" title="A computer player on a free team">+ Add AI</button>` : '') + (mine && free > 0 && lobbyLocals.length < LOCAL_MOST - 1 ? `<button type="button" id="btn-add-local">+ Add Local Player</button>` : '');
    if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
    lobbyLocalNamesPut();
}
function _lobbyAiPress(ev) {
    const b = ev.target.closest('button');
    if (!b || lobbyUiMode === 'guest' || lobbyDraft) return;
    const taken = lobbyAiTaken(), next = from => { for (let i = 1; i <= TEAM_PRESET_COLORS.length; i++) { const t = (from + i) % TEAM_PRESET_COLORS.length; if (!taken.has(t) && !lobbyAis.includes(t)) return t; } return -1; };
    if (_lobbyLocalPress(b, next)) return;
    if (b.id === 'btn-add-ai') { const t = next(-1); if (t >= 0) { const last = lobbyAis[lobbyAis.length - 1]; lobbyAiSetup[t] = aiSetupOne(lobbyAiSetup[last]); lobbyAiSet([...lobbyAis, t]); } const again = _menuEl('btn-add-ai'); if (again) again.focus(); }
    else if (b.dataset.aiSet) openAiSetup(Number(b.dataset.aiSet));
    else if (b.dataset.aiOut) lobbyAiSet(lobbyAis.filter(t => t !== Number(b.dataset.aiOut)));
    else if (b.dataset.aiColor) { const was = Number(b.dataset.aiColor), t = next(was); if (t >= 0) lobbyAiSetup[t] = aiSetupOne(lobbyAiSetup[was]); if (t >= 0) lobbyAiSet(lobbyAis.map(x => x === was ? t : x)); }
}

// How one AI plays: its window.
let _aiSetupOf = -1;
function openAiSetup(t) {
    _aiSetupOf = t;
    _aiSetupRender();
    if (!_menuEl('ai-popup').open) _menuEl('ai-popup').showModal();
}
function _aiSetupRender() {
    const t = _aiSetupOf, S = aiSetupOne(lobbyAiSetup[t]);
    _menuEl('ai-title').innerHTML = `<span class="lobby-color is-shown" style="--c:${TEAM_PRESET_COLORS[t]}"></span> ${TEAM_COLOR_NAMES[t]} AI`;
    _menuEl('ai-options').innerHTML = AI_OPTIONS.map(o => `<label title="${_escapeHtml(o.what)}"><span>${o.label}</span><select data-ai-option="${o.id}">${(o.order || Object.keys(o.of).sort((a, b) => o.id === 'people' ? b - a : 0)).map(v => `<option value="${v}"${S[o.id] === v ? ' selected' : ''}>${o.of[v]}</option>`).join('')}</select></label>${o.says ? `<small id="ai-says-${o.id}">${o.says[S[o.id]] || ''}</small>` : ''}`).join('');
    _menuEl('btn-ai-all').hidden = lobbyAis.length < 2;
}
function _aiSetupChange(ev) {
    const id = ev.target.dataset.aiOption;
    if (!id) return;
    ev.stopPropagation();
    lobbyAiSetup[_aiSetupOf] = aiSetupOne({ ...lobbyAiSetup[_aiSetupOf], [id]: ev.target.value });
    const o = AI_OPTIONS.find(o => o.id === id), says = _menuEl('ai-says-' + id);
    if (says) says.textContent = o.says[ev.target.value] || '';
    lobbyAiSet(lobbyAis);
}

// ---- what the host leaves out by hand, of a list ----
const banIcons = c => c.keys && c.keys.length ? `<span class="ban-icons">${c.keys.slice(0, 6).map(k => `<img src="${getItemThumbnail(k, 20)}" width="20" height="20" alt="">`).join('')}</span>` : '';
let _chooseKind = '';
function openChooseDialog(kind) {
    _chooseKind = kind;
    _chooseRender();
    if (!_menuEl('choose-popup').open) _menuEl('choose-popup').showModal();
}
function _chooseRender() {
    _menuEl('choose-title').textContent = voteItem(_chooseKind).label;
    _menuEl('choose-things').innerHTML = voteGroups(_chooseKind).map(c => { const out = VOTES.out.includes(c.id); return `<button type="button" class="ban-tile${out ? ' is-banned' : ''}" data-ban="${c.id}" title="${c.what || ''}" aria-pressed="${out}">${banIcons(c)}<b>${c.label}</b></button>`; }).join('');
}
function _choosePress(id) {
    const out = VOTES.out.includes(id) ? VOTES.out.filter(b => b !== id) : [...VOTES.out, id];
    if (voteGroups(_chooseKind).every(g => out.includes(g.id))) { showUiBanner('One of these has to stay in the match.', 'info', 2500); return; }
    VOTES.out = out;
    menuChanged(true);
    _chooseRender();
    const b = _menuEl('choose-things').querySelector(`[data-ban="${id}"]`);
    if (b) b.focus();
}
// A setting that can be left open has the ways in its own list, under its values: chosen, a list of the ways (cfg-how-*)
// stands in its place, with "Set" to go back. A list of things has only the ways.
function _howControls() {
    const n = [1, 2, 3], option = ([value, text]) => { const o = document.createElement('option'); o.value = value; o.textContent = text; return o; };
    const ways = [['random', 'Random'], ...n.map(i => ['ban' + i, `Ban ${i} each`]), ...n.map(i => ['pick' + i, `Pick ${i} each`])];
    for (const v of VOTE_ITEMS) {
        const el = document.createElement('select'), own = v.group ? _menuEl('btn-choose-' + v.id) : _menuEl(v.el), row = own.closest('.lobby-setting-row');
        el.id = 'cfg-how-' + v.id; el.className = 'vote-how'; el.setAttribute('aria-label', v.label);
        el.title = (v.group ? 'Random: so many are left out.' : 'Random: drawn at the start.') + ' Ban, Pick: before the match the teams take turns, so many each' + (v.group ? '.' : '; then it is drawn from what is left, or picked.');
        el.append(...(v.group ? [['', 'All'], ['list', 'Choose…'], ...n.map(i => ['random' + i, `Random, ${i} out`]), ...ways.slice(1)] : [['', 'Set'], ...ways]).map(option));
        row.append(el);
        if (v.group) continue;
        const more = document.createElement('optgroup');
        more.label = 'Or'; more.className = 'vote-ways'; more.append(...ways.map(([value, text]) => option(['@' + value, text])));
        own.append(more);
    }
    // (Before anything reads the control: its value stays what it was.)
    document.addEventListener('change', ev => {
        const el = ev.target;
        if (!el || !el.id || el.tagName !== 'SELECT') return;
        const v = VOTE_ITEMS.find(v => v.el === el.id);
        if (v && el.value.startsWith('@')) {
            const how = _menuEl('cfg-how-' + v.id);
            how.value = el.value.slice(1);
            el.value = _menu.was[v.id];
            menuRefresh();
            how.focus();
        } else if (el.id.startsWith('cfg-how-') && el.value === '' && !v) { menuRefresh(); const i = voteItem(el.id.slice(8)); if (i && i.el) _menuEl(i.el).focus(); }
    }, true);
}

// ---- once, with the menu ----
function initMenuSetup() {
    if (_menu.ready || !_menuEl('lobby-experimental') || typeof HTMLElement === 'undefined') return;
    _menu.ready = true; _menu.edits = 0;
    ensureMainMenuPrecomputedStateReady();
    _howControls();
    _unitLevelsFill();
    _menuMapsFill();
    _menu.defaults = _menuSettingsSnapshot();
    _menu.tables = JSON.stringify(_menu.defaults.editableConfig.tables);
    _menu.defaults = _settingsPack(_menu.defaults);
    menuRefresh();
    _menuEl('lobby').classList.add('is-ready');
    _menuLoaded('defaults');
    const press = (id, fn) => _menuEl(id).addEventListener('click', fn);
    document.addEventListener('change', ev => {
        const el = ev.target;
        if (!el || !el.id || !el.id.startsWith('cfg-')) return;
        menuChanged(true);
        // (Chosen by hand: at once to what.)
        const v = el.id.startsWith('cfg-how-') && el.value === 'list' && el.id.slice(8);
        if (v) openChooseDialog(v);
    });
    _menuEl('saved-settings').addEventListener('change', ev => loadSavedSettings(ev.target.value));
    const form = _menuEl('save-settings-form'), name = _menuEl('save-settings-name'), rows = open => { form.hidden = !open; _menuEl('saved-settings').parentElement.hidden = open; };
    press('btn-save-settings', () => { rows(true); name.value = _menu.loaded === 'defaults' ? '' : _menu.loaded.slice(2); name.focus(); name.select(); });
    press('btn-save-settings-cancel', () => rows(false));
    name.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); rows(false); _menuEl('btn-save-settings').focus(); } });
    form.addEventListener('submit', ev => { ev.preventDefault(); if (saveSettingsAs(name.value)) rows(false); else name.focus(); });
    press('btn-delete-settings', deleteSavedSettings);
    for (const v of VOTE_ITEMS) if (v.group) press('btn-choose-' + v.id, () => openChooseDialog(v.id));
    press('btn-choose-close', () => _menuEl('choose-popup').close());
    _menuEl('choose-things').addEventListener('click', ev => { const b = ev.target.closest('[data-ban]'); if (b) _choosePress(b.dataset.ban); });
    _menuEl('lobby-ais').addEventListener('click', _lobbyAiPress);
    initLocalPlayers();
    _menuEl('ai-options').addEventListener('change', _aiSetupChange);
    press('btn-ai-close', () => _menuEl('ai-popup').close());
    press('btn-ai-all', () => { for (const t of lobbyAis) lobbyAiSetup[t] = aiSetupOne(lobbyAiSetup[_aiSetupOf]); lobbyAiSet(lobbyAis); _menuEl('ai-popup').close(); });
    _menuEl('ai-popup').addEventListener('mousedown', ev => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); });
    lobbyAiRender();
    initMatchDraft();
    // (Beside the window: closed.)
    _menuEl('choose-popup').addEventListener('mousedown', ev => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); });
    press('btn-open-map-editor', () => openMapEditor());
}
