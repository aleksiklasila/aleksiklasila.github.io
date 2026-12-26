"use strict";

// The touch interface (phones, tablets), in one of two layouts (Settings > Touch layout):
//
// "Like on a PC" (body.mui-desk, the default): the desktop's own top bar, side panels and bottom bar, each at its place
// over a game view as large as the screen (_muiFit, mobile_ui.css), for a phone on its side; a panel's edge dragged to
// the side of the screen puts it away (mobileUiPanelDrag). Besides them only what a finger has no key or mouse button for: a row of buttons at its bottom (Box, Idle, the selection's orders, the build tools).
//
// "Full map" (body.mui-full): the game view fills the screen; the desktop's top bar, side panels and bottom bar are out
// of the way, and everything played often sits at a fixed place under the thumbs:
// - top: one thin line of resources (a tap: the menu, with the desktop top bar in it), the minimap under it (a tap or
//   drag: the camera; held: an order there), control groups down the left edge;
// - bottom left: Box, Idle, Units, Structures; bottom right: Build, Research;
// - between them (upright: above them): what is selected, by kind, and its orders; while building, the build tools.
// Units / Structures / Build / Research open a sheet: every kind always in the same place, its count on it.
//
// Numbers (queues, research levels, build levels): the desktop's own sliders (count_bars.js), as tall as a finger. Drag:
// slides (the finger away from the bar: slower, for one exact step); a tap: every level to pick from, or a keypad.
//
// The game view, one finger: drag moves the camera; a tap selects, or orders what is selected (as a right click);
// held then dragged: a box selection; held then let go: an order there whatever is under the finger; a double tap on
// an own thing: all of its kind in view. Two fingers: zoom and move (3D: turning them turns the view), also while
// building, where one finger places. The same in both layouts.
//
// It drives the game through the same calls and mouse events as the desktop (main.js initInput), and it borrows the
// desktop's elements (minimap, thing menu, top bar, resources) while it is on, so they are made in one place only.
// On by itself on touch screens; Settings > Touch controls, or ?mobile=1 / ?mobile=0. Page UI only: the simulation
// knows nothing of it.
//
// Loaded only where it is on (index.html): a PC has none of it, no script, style, listener or timer. Turned off again,
// its listeners and its timer are gone too (_muiApply). What it does five times a second (_muiTick) must not grow with
// the army or the base: what is counted is counted from the frame's and the structure table's columns, once for a
// selection and again only now and then, the rarer the longer it takes (_muiEvery).

const MUI_REFRESH_MS = 200, MUI_COUNT_MS = 450;
const MUI_TAP_SLOP = 9, MUI_HOLD_MS = 300, MUI_DOUBLE_MS = 320;
const MUI_FILL_MAX = 256, MUI_RECENT_MAX = 8, MUI_GROUPS = 4;
const MUI_BIG_ARMY = 20000, MUI_QUEUE_SAMPLE = 1024;
const mui = {
    on: false, off: null, timer: 0, els: null,
    sheet: null,                                  // 'units' | 'blds' | 'build' | 'research' | 'detail' | 'info' | 'menu'
    scope: 'screen', add: false,                  // what a kind's tile selects
    box: '', points: false, orderSel: null,       // box: '' | 'once' | 'held'
    buildTool: 'paint', panHeld: false,           // 'paint' | 'fill' | 'pan'
    recent: [], research: [], rAdd: false,         // research: the kinds whose stats are shown
    slide: null, pad: null, qStep: 10, linesTook: 0,             // the slider under a finger, the open number pad, what + adds to a queue
    counts: null, countsAt: 0, countsTook: 0, mapSize: 'small', sizeKey: '',
    borrowed: [],
    pc: true, fold: {}, seen: null, x: 0, y: 0,   // the layout, the panels folded, the game view's place on the screen
};
perMatch(() => Object.assign(mui, { orderSel: null, idleAt: 0, idleStep: 0, counts: null, countsAt: 0, slide: null, pad: null, ahead: new Map(), busy: [], linesAt: 0, attackLock: false, half: null, salvage: null, strokes: [], alerts: [], alertAt: 0, kill: null }));

function mobileUiOn() { return mui.on; }
function mobileUiFullMap() { return mui.on && !mui.pc; }
// A tile of the bottom bar held (bottom_bar.js): every one of it.
function mobileUiTileHeld(id) {
    const info = _bbThingInfo(id);
    if (!info.count) { _muiToast(`No ${_bbThingLabel(info.kind, info.key)} yet`); return; }
    _muiPickBuild(null); _muiBuzz(12);
    _bbSelect(info, 'all', mui.add, true);
    _muiToast(`${_bbThingLabel(info.kind, info.key)}: ${info.count}`);
}

// An order takes a while to come back: a tick alone, the command delay (up to a second or two on a bad link) online. What
// it will do is shown at once and counted on: queues (count_bars.js spawnBarAhead), research levels and the R they cost
// (mui.ahead), idle units given something to do (mui.busy: Idle goes on to the others); all until the simulation has run
// the order's tick, whatever the delay is.

// ---------------------------------------------------------------- icons

const MUI_ICONS = {
    box: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M10.5 4h3M10.5 20h3M4 10.5v3M20 10.5v3"/>',
    idle: '<path d="M4 6h7l-7 8h7M14 11h6l-6 7h6"/>',
    units: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-4 2.5-6.4 6-6.4s6 2.4 6 6.4M15.5 5.2a3 3 0 0 1 0 5.7M17 14c2.7.7 4 2.9 4 6"/>',
    blds: '<path d="M3 20h18M5 20V10l5-4v14M10 20V9h9v11M13 13h3M13 16.5h3"/>',
    build: '<path d="M4 20l9-9M11 6l3-3 7 7-3 3zM14.5 9.5l-3 3"/>',
    research: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3M7.5 15h9"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    points: '<path d="M6 21V4h9l-2 3.5L15 11H6M18.5 14v6M15.5 17h6"/>',
    go: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.2v.6"/>',
    attack: '<path d="M4 4l11 11M20 4L9 15M6 13l5 5M18 13l-5 5M7 17l-3 3M17 17l3 3"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
    hold: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',
    pan: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    paint: '<path d="M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3"/>',
    fill: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    half: '<path d="M12 3v18"/><path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5"/>',
    salvage: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
    alert: '<path d="M12 3.5L2.5 20h19zM12 10v5M12 17.3v.4"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    minus: '<path d="M6 12h12"/>',
    map: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
};
function _muiIcon(k) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${MUI_ICONS[k]}</svg>`; }

// ---------------------------------------------------------------- the help window
// Its first tab says the touch controls while they are on; the keyboard's and the mouse's a tap away (a tablet's keyboard).
const MUI_KEYS = [
    ['Camera', [
        ['Drag', 'Move the camera. Let go while moving: it slides on'],
        ['Two fingers', 'Zoom and move, also while building. 3D: turn them to turn the view'],
        ['Minimap', 'Tap or drag: the camera goes there. Hold: an order to there. The arrows beside it: larger, folded'],
    ]],
    ['Select', [
        ['Tap', 'Select a unit or a building'],
        ['Double tap', 'All of that kind in view'],
        ['Hold, then drag', 'Box select'],
        ['box:Select', 'The next drag is a box: what is in it is selected. Held with one thumb: box with the other'],
        ['idle:Idle', 'Idle workers; again: the next idle kind. Held: pick a kind'],
        ['units:Units', 'Every kind with its count: tap one to select it. In view, all, or only idle'],
        ['blds:Struct', 'The same for buildings'],
        ['add:Add', 'What is tapped next is added, or taken out again'],
        ['half:Half', 'Keeps every second one of each kind selected. Held: the other half'],
        ['Kinds above the buttons', 'Tap one: only that kind stays. Held: that kind is left out'],
        ['1 to 4, left edge', 'Control groups. An empty one: saves the selection. A full one: selects it. Held: replaces it'],
    ]],
    ['Orders', [
        ['Tap', 'With something selected: move, attack, gather, build, or set the rally point'],
        ['Hold', 'An order right there, whatever is under the finger'],
        ['points:Spread', 'Every tap adds a place; the units or rally points split between them'],
        ['attack:Attack', 'The next tap is an attack-move. Held: every tap'],
        ['stop:Stop', 'Stop'], ['hold:Hold', 'Hold position'],
        ['go:Center', 'The camera goes to the selection'],
    ]],
    ['Build', [
        ['build:Build', 'Pick a building. Held: the last one again'],
        ['paint:Place', 'Tap or drag to place. At the edge of the view the camera goes on'],
        ['fill:Area', 'Drag an area: it is filled'],
        ['pan:Camera', 'One finger moves the camera. Held with one thumb: drag with the other'],
        ['undo:Undo', 'Takes back what the last touch placed'],
        ['salvage:Salvage', 'Hold: salvages the selected buildings. Tap: keeps them'],
    ]],
    ['Queues, research, details', [
        ['Slider', 'Drag to set it; the finger away from the bar: slower, for an exact number. Tap: type the number'],
        ['+10', 'That many more to the queues. The number pad sets how many'],
        ['research:Research', 'Tap a kind, then a stat to buy a level'],
        ['Hold a kind in a list', 'Its details, stats and boosts'],
        ['info:Info', 'Everything about the selection'],
    ]],
];
// (Like on a PC: what is said above of buttons that are not there goes, the tiles and the panels come first.)
const MUI_KEYS_PC_NOT = ['units:Units', 'blds:Struct', 'Kinds above the buttons', '1 to 4, left edge', 'build:Build', '+10', 'research:Research', 'Hold a kind in a list', 'info:Info'];
const MUI_KEYS_PC = [
    ['Tiles and panels', [
        ['Tap a tile', 'Its menu at the left: stats, boosts, research. A building is placed by the next taps on the map; Done ends it'],
        ['Hold a tile', 'Selects all of that kind'],
        ['Drag a tile', 'Scrolls the bar. With the bottom bar unlocked (\u{1F512} under ⋯ in the top bar): moves the tile, put it anywhere in the bar; at the bar\'s edge the rows go on'],
        ['Drag the grip at an edge', 'Resizes the panel or the tiles. To the side of the screen: puts it away; from there: brings it back. The panels\' lock (\u{1F512} under ⋯ in the top bar) stops this'],
        ['units:Units', 'The right panel, also with nothing selected; again: away'],
        ['more:More', 'Add, Half and Spread'],
        ['⋯, top right', 'View, sound, brightness, zoom, locks, resign'],
        ['Numbers, right edge', 'Control groups, while the right panel is away: tap selects, held replaces it by the selection'],
        ['Hold a top bar button', 'Says what it does'],
    ]],
];
function _muiKeys() {
    if (!mui.pc) return MUI_KEYS;
    return MUI_KEYS_PC.concat(MUI_KEYS.map(([t, rows]) => [t, rows.filter(r => !MUI_KEYS_PC_NOT.includes(r[0]))
        .map(r => r[0] === 'Minimap' ? [r[0], 'Tap or drag: the camera goes there. Hold: an order to there'] : r)]));
}
const MUI_TIPS = [['minimap right-click', 'Hold on the minimap to set distant rallies and orders instantly.'], ['in the right panel', 'Auto-upgrade and salvage, in Info for the selected buildings, help macro-management.']];
function _muiHelp(on) {
    const tab = document.querySelector('.help-tab-btn[data-tab="keybinds"]'), panel = document.querySelector('[data-tab-panel="keybinds"]');
    if (!tab || !panel) return;
    tab.textContent = on ? 'Controls' : 'Keybinds';
    // (The tips that name a mouse or the desktop's panel.)
    for (const li of document.querySelectorAll('#help-popup .help-list li')) {
        if (on && li._pc === undefined) { const t = MUI_TIPS.find(t => li.textContent.includes(t[0])); if (t) { li._pc = li.textContent; li.textContent = t[1]; } }
        else if (!on && li._pc !== undefined) { li.textContent = li._pc; delete li._pc; }
    }
    let el = document.getElementById('mui-keys');
    if (!on) { if (el) el.remove(); panel.classList.remove('pc'); return; }
    if (el) return;
    el = document.createElement('div');
    el.id = 'mui-keys';
    el.innerHTML = _muiKeys().map(([title, rows]) => `<div class="help-subtitle">${title}</div><table class="mui-keys"><tbody>${rows.map(([key, text]) => {
        const at = key.indexOf(':');
        return `<tr><td>${at < 0 ? `<b>${key}</b>` : `<span>${_muiIcon(key.slice(0, at))}${key.slice(at + 1)}</span>`}</td><td>${text}</td></tr>`;
    }).join('')}</tbody></table>`).join('') + '<button type="button" class="mui-pc">Keyboard and mouse</button>';
    panel.prepend(el);
    el.querySelector('.mui-pc').addEventListener('click', ev => { ev.target.textContent = panel.classList.toggle('pc') ? 'Hide keyboard and mouse' : 'Keyboard and mouse'; });
}

// ---------------------------------------------------------------- on / off

function _muiWanted() { return touchUi.wanted(); }

function setMobileUiMode(mode) { touchUi.set(mode); _muiApply(); }
// How long what took so long stands: at most a fortieth of the time goes to it.
const _muiEvery = (ms, took) => Math.max(ms, took * 40);

// The desktop's element used here, its place kept to give it back.
function _muiBorrow(id, into) {
    const el = document.getElementById(id);
    if (!el || !into) return;
    const mark = document.createComment(id);
    el.replaceWith(mark);
    into.appendChild(el);
    mui.borrowed.push([el, mark]);
}

const MUI_LAYOUT_STORE = 'defence3.touchLayout', MUI_FOLD_STORE = 'defence3.touchFold2';
function _muiApply(want = _muiWanted()) {
    if (want === mui.on) return;
    mui.on = want;
    if (!want) mui.foldSig = '';
    const sel = document.getElementById('setting-touch-layout');
    if (want) {
        try { mui.pc = localStorage.getItem(MUI_LAYOUT_STORE) !== 'full'; } catch (_) { }
        try { const v = JSON.parse(localStorage.getItem(MUI_FOLD_STORE) || '{}'); if (v && typeof v === 'object') mui.fold = v; } catch (_) { }
        if (sel) sel.value = mui.pc ? 'pc' : 'full';
    }
    document.body.classList.toggle('mui', want);
    document.body.classList.toggle('mui-desk', want && mui.pc);
    document.body.classList.toggle('mui-full', want && !mui.pc);
    if (want) _muiListen(); else _muiUnlisten();
    _muiHelp(want);
    if (want) {
        const E = _muiDom();
        if (!mui.pc) {
            _muiBorrow('minimap-wrap', E.map);
            _muiBorrow('hud', E.menuHud);
            _muiBorrow('left-footer', E.menuRes);
            _muiBorrow('build-multiplier-bar', E.level);
            _muiBorrow('bb-menu-host', E.detail);
            _muiBorrow('build-selected-desc', E.detail);
            _muiBorrow('right-panel', E.info);
        }
        if (mui.pc) _muiHudMake(true);
        selectedBuildItem = null;
        mui.foldSig = '';
        _muiFoldShow();
        _muiRecentLoad();
        _muiTick();
    } else {
        _muiSheet(null);
        for (const [el, mark] of mui.borrowed.reverse()) mark.replaceWith(el);
        mui.borrowed = [];
        _muiHudMake(false);
        _muiTouchReset();
        document.body.classList.remove('mui-play');
        for (const k of MUI_FOLDS) document.body.classList.remove('mui-fold-' + k);
        document.body.classList.remove('mui-bar-long', 'mui-menu-open', 'mui-side');
        if (typeof bottomBarRefreshNow === 'function') bottomBarRefreshNow();
    }
    window.dispatchEvent(new Event('resize'));
}
function setMobileUiLayout(layout) {
    try { localStorage.setItem(MUI_LAYOUT_STORE, layout === 'full' ? 'full' : 'pc'); } catch (_) { }
    if (!mui.on) return;
    // (Off and on again: everything borrowed goes back first.)
    _muiApply(false); _muiApply(true);
}

// Like on a PC: the top bar has what is needed all the time, the touch buttons between (#mui-hud-tools keeps their place,
// _muiViewPlace), and the rest of it under its last button.
const MUI_HUD_REST = ['hud-fps', 'view-mode-toggle', 'brightness-control', 'ui-zoom-control', 'jukebox-open', 'btn-default-build', 'btn-default-auto-upgrade', 'btn-locks', 'btn-export-snapshot', 'btn-resign'];
function _muiHudMake(on) {
    for (const el of mui.hudParts || []) el.remove();
    mui.hudParts = null;
    if (!on) return;
    const hud = document.getElementById('hud'), right = hud.querySelector('.hud-right'), make = (tag, id) => Object.assign(document.createElement(tag), { id });
    const tools = make('div', 'mui-hud-tools'), more = make('button', 'btn-hud-more'), box = make('div', 'mui-hud-more');
    more.type = 'button'; more.className = 'hud-btn hud-icon'; more.title = 'More: view, sound, brightness, zoom, locks, resign'; more.textContent = '⋯';
    more.setAttribute('aria-haspopup', 'true'); more.setAttribute('aria-controls', box.id);
    const show = v => { box.hidden = !v; more.setAttribute('aria-expanded', String(v)); };
    right.before(tools); right.append(more); hud.append(box);
    for (const id of MUI_HUD_REST) _muiBorrow(id, box);
    show(false);
    more.addEventListener('click', () => show(box.hidden));
    const signal = mui.off.signal;
    window.addEventListener('pointerdown', ev => { if (!box.hidden && ev.target instanceof Element && !ev.target.closest('#mui-hud-more, #btn-hud-more, #locks-menu')) show(false); }, { capture: true, signal });
    box.addEventListener('click', ev => { if (ev.target.closest('#btn-resign, #jukebox-open')) show(false); }, { signal });
    mui.hudParts = [tools, more, box];
    mui.seen.observe(tools);
}

// ---------------------------------------------------------------- like on a PC: the panels around the game view

// The game view is all of the screen under the top bar; over it the PC's panels at their places: the left one (menu, map,
// resources; as tall as what it shows) and the right one while something is selected or Units is on, the tiles between
// them (two rows on a phone; more scroll). An edge dragged resizes; to the side of the screen, it puts the panel away,
// and back from there. Always on its side: a phone held upright is turned (_muiTurn).
// The scales, from the screen (times the zoom slider's).
function _muiFit() {
    if (!mui.on || !mui.pc) return;
    const w = document.getElementById('main-row').clientWidth, S = document.body.style;
    const set = (k, v) => { v = String(Math.round(v * 1000) / 1000); if (S.getPropertyValue(k) !== v) S.setProperty(k, v); };
    mui.scale = { side: Math.max(0.5, Math.max(0.6, Math.min(1, w / 1125)) * uiZoom), bottom: Math.max(0.6, Math.max(0.76, Math.min(1.1, w / 1050)) * uiZoom) };
    set('--mz', mui.scale.side); set('--mbz', mui.scale.bottom);
    set('--mhz', Math.max(0.6, Math.min(1, w / 900)));
}
const mobileUiPanels = () => mui.on && mui.pc;
// An edge's drag (main.js initPanelResizers). What it starts from, for a panel put away: nothing, at its scale.
function mobileUiPanelSize(k) {
    return mobileUiPanels() && mui.fold[k] ? { size: 0, z: k === 'bottom' ? mui.scale.bottom : mui.scale.side } : null;
}
// Dragged to this size: much less than the least there is puts it away. Returns whether it is.
function mobileUiPanelDrag(k, size) {
    if (!mobileUiPanels()) return false;
    const away = size < PANEL_LIMITS[k][0] * 0.6;
    if (away !== !!mui.fold[k]) {
        mui.fold[k] = away;
        if (k === 'right') mui.roster = !away; // (Brought back: it stays, whatever is selected.)
        try { localStorage.setItem(MUI_FOLD_STORE, JSON.stringify(mui.fold)); } catch (_) { }
        _muiFoldShow(); _muiBuzz(8);
        if (away) _muiToast('Put away: drag the grip at the screen\'s edge to bring it back', 2500);
    }
    return away;
}
// What of the game view is seen between the panels: what is over it (#mui) keeps to that.
function _muiViewPlace() {
    if (!mui.on || !mui.els) return;
    const S = mui.els.root.style, B = document.body.style;
    if (!mui.pc) { mui.x = mui.y = 0; mui.inset = null; for (const k of ['--l', '--r', '--t', '--b']) S.removeProperty(k); return; }
    const rect = id => document.getElementById(id).getBoundingClientRect();
    const g = rect('game-area'), l = rect('left-panel').width, r = rect('right-panel').width, b = rect('bottom-bar').height;
    mui.x = g.left; mui.y = g.top;
    mui.inset = { l, r, b };
    const put = (E, k, v) => { v = Math.round(v * 10) / 10 + 'px'; if (E.getPropertyValue(k) !== v) E.setProperty(k, v); };
    put(B, '--lw', l); put(B, '--rw', r);
    put(S, '--l', g.left + l); put(S, '--r', window.innerWidth - g.right + r); put(S, '--t', g.top); put(S, '--b', window.innerHeight - g.bottom + b);
    const T = mui.hudParts && mui.hudParts[0].getBoundingClientRect();
    if (T) { put(S, '--tx', T.left); put(S, '--ty', T.top); put(S, '--tw', T.width); put(S, '--th', T.height); }
    const wrap = document.querySelector('.bb-things-wrap');
    _muiMark(document.body, 'mui-bar-long', wrap.scrollHeight > wrap.clientHeight + 2);
}
const MUI_FOLDS = ['left', 'right', 'bottom'];
function _muiFoldShow() {
    const pc = mobileUiPanels(), menu = pc && !!(bb.menu || selectedBuildItem), side = pc && (!!mui.roster || selectedUnits.length + selectedEntities.length > 0), sig = [pc, menu, side, ...MUI_FOLDS.map(k => !!mui.fold[k])].join();
    if (!mui.els || sig === mui.foldSig) return;
    mui.foldSig = sig;
    document.body.classList.toggle('mui-menu-open', menu); document.body.classList.toggle('mui-side', side);
    for (const k of MUI_FOLDS) document.body.classList.toggle('mui-fold-' + k, pc && !!mui.fold[k]);
    _muiViewPlace();
}
// (Settings > Default layout.)
function mobileUiPanelsDefault() {
    mui.fold = {};
    try { localStorage.removeItem(MUI_FOLD_STORE); } catch (_) { }
    if (mui.on) _muiFoldShow();
}

// The game is played on its side. A browser turns the page itself only in full screen (Android; an iPhone not at all):
// asked for with the press that starts a match; what is still upright in one is covered until it is turned.
const _muiCanTurn = () => !!(document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock);
const _muiUpright = () => mobileUiPanels() && window.innerHeight > window.innerWidth;
function _muiTurnShow() {
    const on = _muiUpright() && document.body.classList.contains('mui-play'), el = mui.els.turn;
    if (el.hidden !== on) return;
    el.hidden = !on;
    el.querySelector('button').hidden = !_muiCanTurn();
}
function _muiLandscape() { return _muiCanTurn() ? screen.orientation.lock('landscape').then(() => true, () => false) : Promise.resolve(false); }
async function _muiTurn() {
    if (!_muiCanTurn()) return;
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch (_) { }
    if (!await _muiLandscape()) mui.els.turn.querySelector('button').hidden = true;
}

// ---------------------------------------------------------------- DOM

function _muiBtn(id, icon, label, extra = '') {
    return `<button type="button" class="mui-btn" data-mui="${id}" aria-label="${label}"${extra}>${_muiIcon(icon)}<span class="mui-l">${label}</span><b class="mui-n" hidden></b></button>`;
}

function _muiDom() {
    if (mui.els) return mui.els;
    const root = document.createElement('div');
    root.id = 'mui';
    root.innerHTML = '<button type="button" id="mui-top" data-mui="menu" aria-label="Resources, menu">'
        + '<span class="mui-r" data-r="e"></span><span class="mui-r" data-r="a"></span><span class="mui-r" data-r="r"></span>'
        + '<span class="mui-r" data-r="p"></span><span class="mui-r" data-r="b"></span><span class="mui-r" data-r="t"></span></button>'
        + `<button type="button" id="mui-menu" data-mui="menu" aria-label="Menu">${_muiIcon('menu')}</button>`
        + `<button type="button" id="mui-full" data-mui="full" aria-label="Full screen" hidden>${_muiIcon('full')}</button>`
        + `<div id="mui-map"><button type="button" id="mui-map-size" data-mui="map" aria-label="Minimap size">${_muiIcon('map')}</button></div>`
        + `<button type="button" id="mui-alert" data-mui="alert" aria-label="Under attack: go there" hidden>${_muiIcon('alert')}</button>`
        + '<div id="mui-groups"></div>'
        + '<svg id="mui-quad" hidden><polygon/></svg><div id="mui-rect" hidden><span></span></div><div id="mui-ring" hidden></div>'
        + '<div id="mui-bottom">'
        + '<div id="mui-sheet" hidden><div class="mui-head"></div>'
        + '<div class="mui-body"><div class="mui-grid"></div><div class="mui-rs"></div></div>'
        + '<div class="mui-page" data-page="detail"></div><div class="mui-page" data-page="info"></div>'
        + '<div class="mui-page" data-page="menu"><div class="mui-menu-hud"></div>'
        + '<button type="button" class="mui-wide mui-keys-open">Touch controls</button><div class="mui-menu-res"></div></div>'
        + '</div>'
        + '<div class="mui-row">'
        + `<div class="mui-dock mui-dock-l">${_muiBtn('box', 'box', 'Select')}${_muiBtn('idle', 'idle', 'Idle')}${_muiBtn('units', 'units', 'Units')}${_muiBtn('blds', 'blds', 'Struct')}</div>`
        + '<div id="mui-ctx"><div class="mui-chips"></div><div class="mui-lines"></div><div class="mui-level"></div><div class="mui-acts">'
        + _muiBtn('clear', 'x', 'Deselect') + _muiBtn('attack', 'attack', 'Attack') + _muiBtn('stop', 'stop', 'Stop') + _muiBtn('hold', 'hold', 'Hold')
        + _muiBtn('salvage', 'salvage', 'Salvage') + _muiBtn('go', 'go', 'Center') + _muiBtn('more', 'more', 'More')
        // (Like on a PC: over the row, once More is pressed; else in it.)
        + '<div class="mui-acts2">' + _muiBtn('addsel', 'add', 'Add') + _muiBtn('half', 'half', 'Half') + _muiBtn('points', 'points', 'Spread') + '</div>'
        + _muiBtn('info', 'info', 'Info')
        + '</div>'
        + '<div class="mui-build">' + _muiBtn('done', 'x', 'Done') + _muiBtn('paint', 'paint', 'Place') + _muiBtn('fill', 'fill', 'Area') + _muiBtn('pan', 'pan', 'Camera') + _muiBtn('undo', 'undo', 'Undo')
        + '<div class="mui-recent"></div></div></div>'
        + `<div class="mui-dock mui-dock-r">${_muiBtn('build', 'build', 'Build')}${_muiBtn('research', 'research', 'Research')}</div>`
        + '</div></div><div id="mui-hint" role="status" hidden></div><div id="mui-toast" role="status"></div>'
        + '<div id="mui-tip" hidden><b>Touch controls</b><span><b>Tap</b> select, or order what is selected</span><span><b>Drag</b> move the camera, <b>two fingers</b> zoom</span>'
        + '<span><b>Hold, then drag</b> box select</span><span class="mui-tip-more"></span><button type="button">Got it</button></div>';
    document.body.appendChild(root);
    // (Over everything, the main menu's popups too: their sliders are the same.)
    const over = document.createElement('div');
    over.id = 'mui-over';
    over.innerHTML = '<div id="mui-pad" hidden><div class="mui-pad"></div></div><div id="mui-read" hidden></div>'
        + '<div id="mui-turn" hidden><div><b>Turn the phone sideways</b><span>The game is played in landscape. If the screen does not turn, switch the phone\'s rotation lock off</span><button type="button">Turn the screen</button></div></div>';
    document.body.appendChild(over);
    const $ = s => root.querySelector(s) || over.querySelector(s);
    const E = mui.els = {
        root, top: $('#mui-top'), map: $('#mui-map'), groups: $('#mui-groups'), rect: $('#mui-rect'), quad: $('#mui-quad'), ring: $('#mui-ring'), toast: $('#mui-toast'), hint: $('#mui-hint'),
        sheet: $('#mui-sheet'), head: $('.mui-head'), body: $('.mui-body'), grid: $('.mui-grid'), rs: $('.mui-rs'),
        detail: $('[data-page="detail"]'), info: $('[data-page="info"]'), menu: $('[data-page="menu"]'), menuHud: $('.mui-menu-hud'), menuRes: $('.mui-menu-res'),
        ctx: $('#mui-ctx'), chips: $('.mui-chips'), acts: $('.mui-acts'), build: $('.mui-build'), recent: $('.mui-recent'), lines: $('.mui-lines'), level: $('.mui-level'), pad: $('#mui-pad'), padBox: $('.mui-pad'), read: $('#mui-read'), turn: $('#mui-turn'),
        btn: {}, res: {},
    };
    for (const b of root.querySelectorAll('[data-mui]')) if (!E.btn[b.dataset.mui]) E.btn[b.dataset.mui] = b;
    for (const s of root.querySelectorAll('[data-r]')) E.res[s.dataset.r] = s;
    let g = '';
    for (let i = 1; i <= MUI_GROUPS; i++) g += `<button type="button" class="mui-group" data-group="${i}" aria-label="Control group ${i}"><i>${i}</i><img alt="" hidden><b></b></button>`;
    E.groups.innerHTML = g;

    E.turn.querySelector('button').addEventListener('click', _muiTurn);
    // Fixed buttons act at the press, not the release.
    const act = {
        menu: () => _muiSheet('menu'), map: _muiMapCycle,
        units: () => { if (!mui.pc) _muiSheet('units'); else if (mui.fold.right) mobileUiPanelDrag('right', Infinity); else { mui.roster = !mui.roster; _muiFoldShow(); } }, blds: () => _muiSheet('blds'), build: _muiBuildButton, research: () => _muiSheet('research'), info: () => _muiSheet('info'),
        clear: _muiClear, points: () => { mui.points = !mui.points; _muiSay(mui.points ? 'Each tap adds a point' : 'One point again'); }, go: _muiGoToSelection,
        full: () => { const b = document.getElementById('btn-fullscreen'); if (b) b.click(); },
        addsel: () => { mui.add = !mui.add; if (mui.add) _muiSay('Taps, boxes and kinds add to the selection'); },
        more: () => { mui.more = !mui.more; },
        stop: () => _muiUnitOrder('stop'), hold: () => _muiUnitOrder('hold'),
        done: () => { _muiPickBuild(null); if (mui.pc) closeBottomBarMenus(); }, paint: () => { mui.buildTool = 'paint'; }, undo: _muiUndo, alert: _muiGoToAlert, fill: () => { mui.buildTool = 'fill'; _muiSay('Drag a rectangle to fill it'); },
    };
    for (const b of root.querySelectorAll('[data-mui]')) {
        const id = b.dataset.mui;
        if (['box', 'pan', 'idle', 'attack', 'half', 'salvage', 'full', 'build'].includes(id)) continue;
        _muiPress(b, () => { act[id](); _muiTick(); });
    }
    root.querySelector('.mui-keys-open').addEventListener('click', () => { _muiSheet(null); setHelpPopupOpen(true); });
    _muiPress(E.btn.idle, () => { _muiIdle(); _muiTick(); }, () => { mui.scope = 'idle'; if (mui.sheet !== 'units') _muiSheet('units'); _muiTick(); });
    // Build: the list; held: the last building again, at once.
    _muiPress(E.btn.build, () => { act.build(); _muiTick(); }, () => { const l = _muiLastBuild(); if (l) { _muiSheet(null); _muiPickBuild(l); _muiToast(getBuildingDisplayName(l)); } _muiTick(); });
    // Attack: the next order; held: every order, until pressed again.
    _muiPress(E.btn.attack, () => { attackMoveMode = !(attackMoveMode || mui.attackLock); mui.attackLock = false; if (attackMoveMode) _muiSay('Tap where to attack-move'); _muiTick(); },
        () => { attackMoveMode = mui.attackLock = true; _muiSay('Every order is an attack-move'); _muiTick(); });
    // Half: every second one of each kind; again: a quarter; held: the ones left out instead.
    _muiPress(E.btn.half, () => { _muiHalf(false); _muiTick(); }, () => { _muiHalf(true); _muiTick(); });
    // Salvage: held, not by a slip of the thumb; a tap takes it back.
    _muiPress(E.btn.salvage, () => { if (_muiSalvaging()) _muiSalvage(false); else _muiToast('Hold to salvage what is selected'); _muiTick(); }, () => { _muiSalvage(true); _muiTick(); });
    // (Full screen only from a click: a press is not one to every browser.)
    E.btn.full.addEventListener('click', act.full);
    E.tip = $('#mui-tip');
    E.tip.querySelector('button').addEventListener('click', _muiTipClose);
    // Box and Move: a tap switches; held, on for as long as it is held (the other hand's finger drags meanwhile).
    _muiHoldSwitch(E.btn.box, down => { if (down) _muiPickBuild(null); mui.box = down ? 'held' : ''; }, () => { mui.box = 'once'; _muiSheet(null); _muiSay('Drag a box'); }, () => mui.box === 'once');
    _muiHoldSwitch(E.btn.pan, down => { mui.panHeld = down; }, () => { mui.buildTool = 'pan'; }, () => mui.buildTool === 'pan', () => { mui.buildTool = mui.lastTool || 'paint'; });
    for (const b of E.groups.children) _muiPress(b, () => _muiGroup(b.dataset.group, false), () => _muiGroup(b.dataset.group, true));

    // Lists that scroll: a tap at the release, a hold for the details.
    _muiList(E.grid, '.mui-tile', t => _muiTileTap(t.dataset.id), t => _muiOpenDetail(t.dataset.id));
    _muiList(E.recent, '.mui-tile', t => { _muiPickBuild(t.dataset.key); _muiTick(); }, t => _muiOpenDetail('building:' + t.dataset.key));
    _muiList(E.chips, '.mui-chip', t => _muiChip(t.dataset.id, false), t => _muiChip(t.dataset.id, true));
    _muiList(E.rs, 'button', t => _muiResearchButton(t));
    _muiList(E.head, 'button', t => _muiHeadButton(t.dataset.h));
    _muiList(E.lines, 'button', t => _muiQueueAdd(t.dataset.w === '1', mui.qStep), t => { const c = t.parentElement.querySelector('input'); if (c) _muiPadOpen(c); });
    _muiSliders(root);
    const presets = document.getElementById('starting-resources-popup');
    if (presets) _muiSliders(presets);
    over.addEventListener('contextmenu', ev => ev.preventDefault());
    // Hosting or joining: who is there, the invite and Start come first; seen, wherever the menu was scrolled to.
    const wait = document.getElementById('lobby-waiting');
    if (wait) new MutationObserver(() => { if (mui.on && wait.style.display !== 'none') document.getElementById('lobby').scrollTop = 0; }).observe(wait, { attributes: true, attributeFilter: ['style'] });
    _muiList(E.padBox, 'button', _muiPadButton);
    // (Beside the pad: closed. At the release, so the tap goes no further.)
    E.pad.addEventListener('pointerup', ev => { if (ev.target === E.pad) _muiPadClose(); });
    _muiMinimapTouch(E.map);
    // (Panels' own touches never reach the page: no pull to refresh, no double-tap zoom.)
    root.addEventListener('contextmenu', ev => ev.preventDefault());
    return E;
}

function _muiPress(el, tap, hold) {
    let timer = 0, held = false, id = -1;
    const end = () => { clearTimeout(timer); timer = 0; el.classList.remove('down'); };
    el.addEventListener('pointerdown', ev => {
        if (ev.button) return;
        ev.preventDefault();
        id = ev.pointerId; held = false;
        el.classList.add('down');
        if (!hold) { tap(); return; }
        timer = setTimeout(() => { timer = 0; held = true; _muiBuzz(12); hold(); }, 380);
    });
    el.addEventListener('pointerup', ev => {
        if (ev.pointerId !== id) return;
        id = -1; end();
        // (Slid off the button: thought better of it.)
        const r = el.getBoundingClientRect(), off = ev.clientX < r.left - 14 || ev.clientX > r.right + 14 || ev.clientY < r.top - 14 || ev.clientY > r.bottom + 14;
        if (hold && !held && !off) tap();
    });
    el.addEventListener('pointercancel', () => { id = -1; end(); });
}
// set(true/false) while held; a short press: on() (off: off(), when isOn()).
function _muiHoldSwitch(el, set, on, isOn, off) {
    let at = 0, was = false, id = -1;
    el.addEventListener('pointerdown', ev => {
        if (ev.button) return;
        ev.preventDefault();
        id = ev.pointerId; at = performance.now(); was = isOn(); el._muiUsed = false;
        el.classList.add('down');
        set(true); _muiTick();
    });
    const end = ev => {
        if (ev.pointerId !== id) return;
        id = -1; el.classList.remove('down');
        set(false);
        // (Used with the other hand meanwhile, or held long: only for that.)
        if (ev.type === 'pointerup' && !el._muiUsed && performance.now() - at < 400) { if (!was) on(); else if (off) off(); }
        _muiTick();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
}
function _muiList(host, sel, tap, hold) {
    let t = null, x = 0, y = 0, timer = 0, held = false;
    const at = ev => ev.target instanceof Element ? ev.target.closest(sel) : null;
    const drop = () => { clearTimeout(timer); timer = 0; if (t) t.classList.remove('down'); };
    host.addEventListener('pointerdown', ev => {
        if (ev.button) return;
        drop(); t = at(ev); held = false; x = ev.clientX; y = ev.clientY;
        if (!t) return;
        t.classList.add('down');
        if (hold) timer = setTimeout(() => { timer = 0; held = true; _muiBuzz(12); if (t && t.isConnected) { t.classList.remove('down'); hold(t); } }, 420);
    });
    host.addEventListener('pointermove', ev => { if (t && Math.hypot(ev.clientX - x, ev.clientY - y) > 10) { drop(); t = null; } });
    host.addEventListener('pointercancel', () => { drop(); t = null; });
    host.addEventListener('pointerup', () => { const e = t; drop(); t = null; if (e && !held) tap(e); });
}
function _muiBuzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) { } }
let _muiToastTimer = 0;
// What the tool that is on waits for, as long as it is on (like on a PC; in the full map a toast says it once).
function _muiSay(text) { if (!mui.pc) _muiToast(text); }
function _muiHintText() {
    if (selectedBuildItem) {
        const name = getBuildingDisplayName(selectedBuildItem);
        if (mui.panHeld || mui.buildTool === 'pan') return 'Camera: drag the map. Place goes on building';
        return mui.buildTool === 'fill' ? `${name}: drag an area to fill it` : `${name}: tap or drag on the map to place it`;
    }
    if (mui.box) return 'Select: drag a box around units or buildings';
    if (mui.attackLock) return 'Attack stays on: every tap is an attack. Press Attack to end it';
    if (attackMoveMode) return 'Attack: tap a target or a place, they fight on the way';
    if (mui.points) return 'Spread: tap several places, the selection splits between them';
    if (mui.add) return 'Add: tap or box what to add; tap it again to take it out';
    return '';
}
function _muiToast(text, ms = 1500) {
    const el = mui.els && mui.els.toast;
    if (!el) return;
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(_muiToastTimer);
    _muiToastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

// ---------------------------------------------------------------- what is there

const _muiIsWorker = key => !!(BASE_UNIT_STATS[key] || {}).isWorker;
function _muiThings(kind) { return _bbDefaultIds().filter(id => id.startsWith(kind + ':')); }
function _muiThumb(key) { return getItemThumbnail(key, 40); }

// Whether a world point is in view: the view's corners on the ground (a rectangle in 2D, a quad in 3D).
function _muiInView() {
    const r = document.getElementById('game-area').getBoundingClientRect();
    const P = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]].map(p => screenToWorld(p[0], p[1]));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    if (renderDimensionMode !== '3d') return (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    let area = 0;
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) & 3]; area += a.x * b.y - b.x * a.y; }
    const s = area < 0 ? -1 : 1;
    return (x, y) => {
        if (x < x0 || x > x1 || y < y0 || y > y1) return false;
        for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) & 3]; if (s * ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) < 0) return false; }
        return true;
    };
}
const _muiFrame = () => typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
const _muiXY = e => ({ x: Number.isFinite(e.x) ? e.x : (e._gx ?? e.gx) * TILE + TILE / 2, y: Number.isFinite(e.y) ? e.y : (e._gy ?? e.gy) * TILE + TILE / 2 });

// The player's things in view by kind ('unit:norm' -> n). Only while a sheet shows it, twice a second.
function _muiViewCounts() {
    const inView = _muiInView(), out = new Map(), me = localPlayerId, F = _muiFrame(), names = _pageFrameStrings.length;
    const add = (id, n = 1) => out.set(id, (out.get(id) || 0) + n);
    if (F) {
        const n = new Uint32Array(names), O = F.owner, E = F.energy, T = F.type, X = F.x, Y = F.y, order = F.order;
        for (let i = 0; i < F.count; i++) { const s = order[i]; if (O[s] === me && E[s] > 0 && inView(X[s], Y[s])) n[T[s]]++; }
        for (let t = 0; t < n.length; t++) if (n[t]) add('unit:' + _pageFrameStrings[t], n[t]);
    } else for (const u of units) if (u && !u.dead && u.owner === me && inView(u.x, u.y)) add('unit:' + u.unitType);
    const S = typeof _pageTables !== 'undefined' ? _pageTables.s : null;
    if (S && S.kind && S.owner) {
        // (By type, barracks by what they train after those: the names once, below.)
        const n = new Uint32Array(names * 2), K = S.kind, O = S.owner;
        for (let s = 0; s < S.n; s++) {
            const k = K[s];
            if (O[s] !== me || k > 3 || !S.alive[s] || !(S.energy[s] > 0 || (S.flags[s] & 1))) continue;
            if (inView(S.gx[s] * TILE + TILE / 2, S.gy[s] * TILE + TILE / 2)) n[k === 1 ? names + S.utype[s] : S.type[s]]++;
        }
        for (let t = 0; t < n.length; t++) if (n[t]) add('building:' + (t >= names ? 'barrack_' + _pageFrameStrings[t - names] : _pageFrameStrings[t]), n[t]);
    } else for (const e of _getOwnedInfoPanelBuildings(me)) { const p = _muiXY(e); if (inView(p.x, p.y)) add('building:' + getEntityStatsCalcType(e)); }
    return out;
}

// The player's units that want(type) says, in view / idle only.
function _muiFindUnits(want, inViewOnly, idleOnly) {
    const inView = inViewOnly ? _muiInView() : null, me = localPlayerId, F = _muiFrame(), units_ = [];
    if (F && typeof pageSlotView === 'function') {
        const ok = Uint8Array.from(_pageFrameStrings, s => s && want(s) ? 1 : 0), idle = _pageFrameStrings.indexOf('IDLE'), slots = new Int32Array(F.count);
        for (let i = 0; i < F.count; i++) {
            const s = F.order[i];
            if (F.owner[s] !== me || !(F.energy[s] > 0) || !ok[F.type[s]]) continue;
            if (inView && !inView(F.x[s], F.y[s])) continue;
            if (idleOnly && (!_muiIdleSlot(F, s, idle) || _muiIsBusy(F.id[s], s))) continue;
            const u = pageSlotView(s);
            if (u && !u.dead) { slots[units_.length] = s; units_.push(u); }
        }
        return { units: units_, slots };
    }
    for (const u of units) {
        if (!u || u.dead || u.owner !== me || !want(u.unitType) || (inView && !inView(u.x, u.y)) || (idleOnly && (!_isInfoPanelUnitIdleLike(u) || _muiIsBusy(u.id, -1)))) continue;
        units_.push(u);
    }
    return { units: units_, slots: null };
}
const _muiIdleSlot = (F, s, idle) => !!(F.flags[s] & 8) || (F.wtype[s] ? F.wstate[s] === idle : F.cmd[s] === CMD_IDLE);
// The selection's idle units, just ordered somewhere: not idle for the Idle button from now on.
function _muiNoteBusy() {
    const at = performance.now(), sel = selectedUnits;
    // (A big army's, a pass over it: not in the tap's own frame.)
    if (sel.length > MUI_BIG_ARMY) setTimeout(() => { if (mui.on && selectedUnits === sel) _muiNoteBusyNow(at); }, 60);
    else if (sel.length) _muiNoteBusyNow(at);
}
function _muiNoteBusyNow(at) {
    const F = _muiFrame(), X = typeof selectionIndex === 'function' ? selectionIndex() : null;
    // (By the frame's slots, each with its unit's id: a slot may be another unit's later.)
    let workers = 0, n = 0, slot = null, ids = null;
    if (F && X && X.framed) {
        const idle = _pageFrameStrings.indexOf('IDLE');
        for (let i = 0; i < X.n; i++) {
            const s = X.slots[i];
            if (!_muiIdleSlot(F, s, idle) || _muiIsBusy(F.id[s], s)) continue;
            if (!slot) slot = new F.id.constructor(F.id.length).fill(-1);
            slot[s] = F.id[s]; n++; if (F.wtype[s]) workers++;
        }
    } else {
        ids = new Set();
        for (const u of selectedUnits) if (u && !u.dead && _isInfoPanelUnitIdleLike(u) && !_muiIsBusy(u.id, -1)) { ids.add(u.id); n++; if (u.workerType) workers++; }
    }
    if (!n) return;
    const b = { slot, ids, workers, at, tick: lastLocalOrderTick, done: 0 };
    mui.busy.push(b);
    // (A big selection's order goes out a little after its tap: main.js deferOrderWork, the split's worker.)
    if (selectedUnits.length >= 1000) for (const ms of [150, 500]) setTimeout(() => { b.tick = Math.max(b.tick, lastLocalOrderTick); }, ms);
}
function _muiIsBusy(id, s) { for (const b of mui.busy) if (b.slot && s >= 0 ? b.slot[s] === id : b.ids && b.ids.has(id)) return true; return false; }
// (Kept until the order ran and the counts, made twice a second, are from after it.)
function _muiBusyExpire() {
    const now = performance.now();
    mui.busy = mui.busy.filter(b => { if (!b.done && now - b.at > 300 && localOrderArrived(b.tick)) b.done = now; return !(b.done && now - b.done > 800) && now - b.at < 20000; });
}
function _muiFindBuildings(key, inViewOnly, idleOnly) {
    let list = _getOwnedInfoPanelBuildingsFromTable(localPlayerId, String(key).toLowerCase());
    if (!list) list = _getOwnedInfoPanelBuildings(localPlayerId).filter(e => _getInfoPanelBuildingFilterKeys(e).has(String(key).toLowerCase()));
    if (idleOnly) list = list.filter(_isInfoPanelBuildingIdleLike);
    if (inViewOnly) { const v = _muiInView(); list = list.filter(e => { const p = _muiXY(e); return v(p.x, p.y); }); }
    return list;
}
function _muiSelect(us, slots, es, add) {
    _muiPickBuild(null);
    if (!us.length && !es.length) return false;
    boxSelectionApply(us, es, slots, us.length, !!add);
    _muiBuzz(6);
    return true;
}

// ---------------------------------------------------------------- sheets

function _muiSheet(name) {
    const E = mui.els;
    if (!E) return;
    const next = name === mui.sheet ? null : name;
    const was = mui.sheet;
    mui.sheet = next;
    if (was === 'detail' && next !== 'detail' && typeof closeBottomBarMenus === 'function') closeBottomBarMenus();
    E.sheet.hidden = !next;
    if (!next) return;
    if (mui.pad) _muiPadClose();
    if (next === 'research') _muiResearchPick();
    if (next === 'info' && typeof updateInfoPanel === 'function') updateInfoPanel();
    E.sheet.dataset.sheet = next;
    E.body.hidden = !['units', 'blds', 'build', 'research'].includes(next);
    for (const p of [E.detail, E.info, E.menu]) { p.hidden = p.dataset.page !== next; p.scrollTop = 0; }
    mui.countsAt = 0; mui.rsAt = 0; E.grid._shown = ''; E.rs._html = ''; E.head._html = '';
    _muiRenderSheet();
    E.grid.scrollTop = 0; E.rs.scrollTop = 0;
}

function _muiHeadHtml() {
    const seg = (id, text, on) => `<button type="button" class="${on ? 'on' : ''}" data-h="${id}">${text}</button>`;
    const S = mui.sheet, x = '<button type="button" class="mui-close" data-h="close" aria-label="Close">✕</button>';
    if (S === 'units' || S === 'blds') return `<span class="mui-seg">${seg('screen', 'In view', mui.scope === 'screen')}${seg('all', 'All', mui.scope === 'all')}${seg('idle', 'Idle', mui.scope === 'idle')}</span>`
        + (S === 'units' ? seg('army', 'Army', false) + seg('workers', 'Workers', false) : '') + seg('add', '+ Add', mui.add) + x;
    if (S === 'research') return `<span class="mui-title">Research <span class="r-res">${formatCompactNumber(Math.floor(_muiR()))} R</span></span>`
        + seg('radd', '+ Add', mui.rAdd) + seg('rowned', 'All owned', false) + x;
    const title = S === 'build' ? 'Build' : S === 'info' ? 'Selection' : S === 'menu' ? 'Menu' : 'Details';
    return `<span class="mui-title">${title}</span>` + x;
}
function _muiHeadButton(h) {
    if (h === 'close') _muiSheet(null);
    else if (h === 'add') mui.add = !mui.add;
    else if (h === 'radd') mui.rAdd = !mui.rAdd;
    else if (h === 'rowned') { mui.research = _muiResearchIds().filter(id => bb.things && bb.things.get(id) && bb.things.get(id).count > 0); mui.rsAt = 0; }
    else if (h === 'army' || h === 'workers') {
        const w = h === 'workers', want = k => _muiIsWorker(k) === w;
        let r = _muiFindUnits(want, mui.scope === 'screen', mui.scope === 'idle');
        if (!r.units.length && mui.scope === 'screen') r = _muiFindUnits(want, false, false);
        if (_muiSelect(r.units, r.slots, [], mui.add)) { _muiToast(`${w ? 'Workers' : 'Army'}: ${r.units.length}`); if (!mui.add) _muiSheet(null); } else _muiToast(w ? 'No such workers' : 'No such units');
    } else if (h === 'screen' || h === 'all' || h === 'idle') mui.scope = h;
    mui.countsAt = 0;
    _muiTick();
}

function _muiCount(id) {
    if (mui.scope === 'screen') return (mui.counts && mui.counts.get(id)) || 0;
    const i = bb.things && bb.things.get(id);
    return i ? (mui.scope === 'idle' ? i.idle : i.count) : 0;
}

// Every kind at the same place each time; its number written on it.
function _muiRenderSheet() {
    const E = mui.els, S = mui.sheet;
    if (!S) return;
    const head = _muiHeadHtml();
    if (E.head._html !== head && !E.head.querySelector('.down')) { E.head.innerHTML = head; E.head._html = head; }
    if (E.body.hidden) return;
    const now = performance.now();
    if ((S === 'units' || S === 'blds') && mui.scope === 'screen' && now - mui.countsAt > _muiEvery(MUI_COUNT_MS, mui.countsTook)) { mui.counts = _muiViewCounts(); mui.countsAt = now; mui.countsTook = performance.now() - now; }
    const ids = S === 'units' ? _muiThings('unit') : S === 'blds' ? _muiThings('building')
        : S === 'build' ? Object.keys(BUILD_CATEGORIES).flatMap(t => BUILD_CATEGORIES[t]).filter(k => BASE_CARD_TYPES[k]).map(k => 'building:' + k)
            : _muiResearchIds();
    const sig = S + '|' + ids.length;
    if (E.grid._shown !== sig) {
        E.grid._shown = sig;
        E.grid.innerHTML = ids.map(id => {
            const [kind, key] = id.split(':'), cat = BB_CATEGORY[_bbThingCategory(kind, key)];
            return `<button type="button" class="mui-tile${kind === 'unit' ? ' unit' : ''}" data-id="${id}" style="--cat:${cat.color}" aria-label="${_bbEscape(_bbThingLabel(kind, key))}"><img src="${_muiThumb(key)}" alt="" draggable="false"><b></b><i>${_bbEscape(_muiShort(_bbThingLabel(kind, key)))}</i></button>`;
        }).join('');
    }
    const energy = Math.floor((players[localPlayerId] || {}).energy || 0), R = S === 'research' ? _muiR() : 0;
    const stacks = buildStackCount();
    for (const t of E.grid.children) {
        const id = t.dataset.id, [kind, key] = id.split(':'), info = bb.things && bb.things.get(id), owned = info ? info.count : 0;
        let text, cls;
        if (S === 'build') {
            const cost = getBuildMenuEnergyCost(key, stacks);
            text = formatCompactNumber(cost); cls = (cost > energy || !isBuildItemAvailable(key) ? 'dim' : '') + (selectedBuildItem === key ? ' sel' : '');
        } else if (S === 'research') {
            const r = _muiResearchState(kind, key, R);
            text = 'R' + r.min; cls = (owned ? '' : 'dim') + (r.can ? ' can' : '') + (mui.research.includes(id) ? ' sel' : '');
        } else {
            const n = _muiCount(id);
            text = n ? formatCompactNumber(n) : ''; cls = n ? 'have' : owned ? 'dim' : 'none';
        }
        if (t._cls !== cls) { t._cls = cls; t.className = 'mui-tile' + (kind === 'unit' ? ' unit' : '') + ' ' + cls; }
        const b = t.children[1];
        if (b._t !== text) { b._t = text; b.textContent = text; }
    }
    E.rs.hidden = S !== 'research';
    if (S === 'research') _muiRenderResearch(R);
}
// (The part of a name that tells it from its neighbours.)
// (Its picture says the rest: "Barracks" goes from a kind trained there; what two kinds share a name by, their sign, stays.)
const MUI_SHORT = [[/^Barracks?\s*[:(-]\s*/i, ''], [/\s*(Barracks|Resistant|Turret|Spawner)\)?$/i, ''], [/ Res Brk$/, ' Brk'], [/ Puddle$/, ' Pud'], [/^Watch Tower$/, 'Watch'], [/^Researcher$/, 'Resear.'], [/^([^\p{L}\d\s]+)\s*Collector$/u, '$1 Collect'], [/^([^\p{L}\d\s]+)\s*/u, '$1 ']];
const _muiShorts = new Map();
function _muiShort(name) {
    let s = _muiShorts.get(name);
    if (s === undefined) { s = String(name); for (const [a, b] of MUI_SHORT) s = s.replace(a, b); _muiShorts.set(name, s = s || String(name)); }
    return s;
}

function _muiTileTap(id) {
    const [kind, key] = id.split(':'), S = mui.sheet;
    if (S === 'build') { _muiPickBuild(key); _muiSheet(null); _muiTick(); return; }
    if (S === 'research') {
        if (!mui.rAdd) mui.research = [id];
        else if (!mui.research.includes(id)) mui.research = [...mui.research, id];
        else if (mui.research.length > 1) mui.research = mui.research.filter(x => x !== id);
        mui.rsAt = 0; _muiRenderSheet();
        return;
    }
    // (None of it in view or idle: all of it.)
    let view = mui.scope === 'screen', idle = mui.scope === 'idle', us = [], slots = null, es = [];
    const find = () => { if (kind === 'unit') { const r = _muiFindUnits(k => k === key, view, idle); us = r.units; slots = r.slots; } else es = _muiFindBuildings(key, view, idle); return us.length + es.length; };
    let n = find();
    if (!n && (view || idle)) { view = idle = false; n = find(); }
    if (!n) { _muiToast(`No ${_bbThingLabel(kind, key)} yet`); return; }
    _muiSelect(us, slots, es, mui.add);
    _muiToast(`${_bbThingLabel(kind, key)}: ${n}${view ? '' : idle ? ' idle' : ' (all)'}`);
    if (!mui.add) _muiSheet(null);
    _muiTick();
}

function _muiOpenDetail(id) {
    if (mui.sheet !== 'detail') _muiSheet('detail');
    _bbOpenMenu({ type: 'thing', id });
    mui.els.detail.scrollTop = 0;
}

// ---------------------------------------------------------------- research

const _muiHasStats = id => { const [kind, key] = id.split(':'), t = getResearchThing(kind, key); return !!(t && t.stats && t.stats.length); };
function _muiResearchIds() { return [..._muiThings('unit'), ..._muiThings('building')].filter(_muiHasStats); }
// A stat's level and the player's R with the levels bought but not yet run: taps in a row add up, whatever the delay.
function _muiLevel(kind, key, statKey) {
    const level = getPlayerResearchLevel(localPlayerId, kind, key, statKey);
    if (!mui.ahead.size) return level;
    const id = kind + ':' + key + ':' + statKey, a = mui.ahead.get(id);
    if (!a) return level;
    if (a.to <= level || !localOrderShownAhead(a.at, a.tick, RESEARCH_AHEAD_MS)) { mui.ahead.delete(id); return level; }
    return a.to;
}
function _muiR() {
    let R = getPlayerResearchPoints(localPlayerId);
    for (const id of [...mui.ahead.keys()]) {
        const [kind, key, statKey] = id.split(':'), to = _muiLevel(kind, key, statKey);
        for (let l = getPlayerResearchLevel(localPlayerId, kind, key, statKey); l < to; l++) R -= getResearchCost(kind, key, statKey, l);
    }
    return Math.max(0, R);
}
// What buying these stats up to a level will come to: a level of each in turn while the R lasts, as the simulation does
// (data_dynamic.js researchBuyPlan), from the levels and the R shown.
function _muiPlanBuy(stats, to) {
    const levels = stats.map(s => _muiLevel(s.kind, s.key, s.statKey)), was = levels.slice();
    let R = _muiR(), bought = 0;
    for (let more = true; more;) {
        more = false;
        for (let i = 0; i < stats.length; i++) {
            if (levels[i] >= to || levels[i] >= MAX_RESEARCH_LEVEL) continue;
            const s = stats[i], c = getResearchCost(s.kind, s.key, s.statKey, levels[i]);
            if (!(c > 0) || c > R) continue;
            R -= c; levels[i]++; bought++; more = true;
        }
    }
    return { stats, levels, was, bought };
}
function _muiNoteBuy(plan) {
    const at = performance.now(), tick = lastLocalOrderTick;
    plan.stats.forEach((s, i) => { if (plan.levels[i] > plan.was[i]) mui.ahead.set(s.kind + ':' + s.key + ':' + s.statKey, { to: plan.levels[i], at, tick }); });
    // (Every slider shown that has these stats, not only the one used.)
    for (const row of mui.research.length ? _muiResearchRows() : []) {
        const target = Math.min(...row.stats.map(s => _muiLevel(s.kind, s.key, s.statKey)));
        if (target > Math.min(...row.stats.map(s => getPlayerResearchLevel(localPlayerId, s.kind, s.key, s.statKey)))) researchAhead.set(_researchAheadKey(row.stats), { target, at, tick });
    }
}
function _muiResearchState(kind, key, R) {
    let min = MAX_RESEARCH_LEVEL, can = false;
    for (const s of getResearchThing(kind, key).stats) {
        const l = _muiLevel(kind, key, s.statKey);
        if (l < min) min = l;
        if (!can && l < MAX_RESEARCH_LEVEL && getResearchCost(kind, key, s.statKey, l) <= R) can = true;
    }
    return { min, can };
}
// Opened with something selected: those kinds, all of them.
function _muiResearchPick() {
    const sel = _muiSelectionKinds().map(k => k.id).filter(_muiHasStats);
    if (sel.length) mui.research = sel;
    mui.research = mui.research.filter(_muiHasStats);
    if (!mui.research.length) { const ids = _muiResearchIds(); mui.research = [ids.find(id => bb.things && bb.things.get(id) && bb.things.get(id).count > 0) || ids[0]].filter(Boolean); }
}
// The picked kinds' stats, one row a stat, for all the kinds that have it (as the desktop's research selection).
function _muiResearchRows() {
    const rows = new Map(), all = [];
    for (const id of mui.research) {
        const [kind, key] = id.split(':'), t = getResearchThing(kind, key);
        if (!t) continue;
        for (const s of t.stats) {
            const stat = { kind, key, statKey: s.statKey };
            let row = rows.get(s.statKey);
            if (!row) rows.set(s.statKey, row = { id: s.statKey, label: s.label || RESEARCH_STAT_LABELS[s.statKey] || s.statKey, stats: [] });
            row.stats.push(stat); all.push(stat);
        }
    }
    return [{ id: 'all', label: '', stats: all }, ...rows.values()];
}
const _muiShownLevel = stats => { let v = MAX_RESEARCH_LEVEL; for (const s of stats) v = Math.min(v, _muiLevel(s.kind, s.key, s.statKey)); return v; };
const _muiCheapest = stats => { let c = Infinity; for (const s of stats) { const l = _muiLevel(s.kind, s.key, s.statKey); if (l < MAX_RESEARCH_LEVEL) c = Math.min(c, getResearchCost(s.kind, s.key, s.statKey, l)); } return c; };
// (To a level from the levels shown.)
const _muiCostTo = (stats, to) => { let n = 0; for (const s of stats) for (let l = _muiLevel(s.kind, s.key, s.statKey); l < to; l++) n += getResearchCost(s.kind, s.key, s.statKey, l); return n; };
function _muiRenderResearch(R) {
    const el = mui.els.rs, now = performance.now();
    // (Its sliders' reach is a pass over every stat's levels: twice a second, and at once after a press.)
    if (mui.slide || now - (mui.rsAt || 0) < (mui.rsEvery || 500) || el.querySelector('.down')) return;
    mui.rsAt = now;
    let html;
    if (!hasOwnedActiveResearchLab(localPlayerId)) html = '<p>Levels are bought with R. Researchers at a research lab make it.</p><button type="button" class="mui-wide" data-rs="lab">Place a research lab</button>';
    else if (!mui.research.length) html = '';
    else {
        const M = MAX_RESEARCH_LEVEL, one = mui.research.length === 1 ? mui.research[0].split(':') : null, rows = _muiResearchRows();
        html = '';
        for (const row of rows) {
            const lo = _muiShownLevel(row.stats), all = row.id === 'all', cost = lo < M ? _muiCostTo(row.stats, lo + 1) : 0;
            let name, sub = '';
            if (all) {
                name = one ? _bbEscape(_bbThingLabel(one[0], one[1])) : `${mui.research.length} kinds`;
                sub = 'every stat';
            } else {
                name = _bbEscape(row.label);
                if (one) { const v = l => formatResearchStatValue(row.id, getResearchStatValueAtLevel(one[0], one[1], row.id, l)); sub = _bbEscape(v(lo)) + (lo < M ? ' → ' + _bbEscape(v(lo + 1)) : ''); } else if (row.stats.length < mui.research.length) sub = `${row.stats.length} of ${mui.research.length}`;
            }
            const can = _muiCheapest(row.stats) <= R;
            html += `<div class="mui-rs-row${all ? ' mui-rs-all' : ''}"><div><span><b>${name}</b><small>${sub}</small></span>${researchCountBar(localPlayerId, null, row.stats)}</div>`
                + (lo < M ? `<button type="button" class="mui-buy${can ? ' can' : ''}" data-rs="up" data-row="${row.id}">+1<small>${formatCompactNumber(cost)}</small></button>` : '<span class="mui-done">Max</span>') + '</div>';
        }
        if (one) html += '<button type="button" class="mui-wide" data-rs="detail">Boosts, queue and stats</button>';
    }
    // (Many kinds picked, many levels: less often, a twentieth of the time at most.)
    mui.rsEvery = Math.max(500, (performance.now() - now) * 20);
    if (el._html === html) return;
    const at = el.scrollTop;
    el._html = html; el.innerHTML = html; el.scrollTop = at;
}
function _muiResearchButton(b) {
    b.classList.remove('down');
    const what = b.dataset.rs;
    if (what === 'lab') { _muiPickBuild('research'); _muiSheet(null); _muiTick(); return; }
    if (what === 'detail') { _muiOpenDetail(mui.research[0]); return; }
    const row = _muiResearchRows().find(r => r.id === b.dataset.row);
    if (row) _muiCommit({ type: 'research', owner: localPlayerId, stats: row.stats }, _muiShownLevel(row.stats) + 1);
}

// ---------------------------------------------------------------- sliders and exact numbers

// A slider's value set (count_bars.js: queue spread over the buildings, levels bought with the R there is, ...).
function _muiCommit(spec, value) {
    const plan = spec.type === 'research' ? _muiPlanBuy(spec.stats, value) : null;
    if (plan && !plan.bought) { _muiToast('Not enough R'); return false; }
    if (spec.type === 'spawn' && spec.coordsRef && spec.coordsRef.startsWith('@g:mui:')) { setSpawnBarCount({ coords: _muiCoords(spec), worker: spec.worker }, value); requestInfoPanelRefresh(0); }
    else commitCountBar({ dataset: { countSpec: JSON.stringify(spec), min: '0', max: '' }, value: String(value) });
    if (plan) _muiNoteBuy(plan);
    if (mui.pc || mui.els.info.hidden === false || bb.menu) { refreshCountControlPanels(); syncCountSliderValues(mui.els.root); if (mui.pc) for (const id of ['left-panel', 'right-panel']) syncCountSliderValues(document.getElementById(id)); }
    _muiBuzz(6);
    mui.rsAt = 0; mui.linesAt = 0;
    _muiTick();
    return true;
}

// Every .count-control in here, the borrowed panels' too, driven by the finger (its own <input> takes no touches: a
// tap would set it where a thumb happened to land, spending R; and phones differ in what a tap on one does).
function _muiSliders(root, signal) {
    const end = ev => {
        const s = mui.slide;
        if (!s || ev.pointerId !== s.id) return;
        mui.slide = null;
        mui.els.read.hidden = true;
        if (!s.input.isConnected) return;
        if (ev.type === 'pointercancel') { if (s.on && s.input.dataset.countSpec) countBarSettle(s.input); return; }
        if (s.on || !s.input.dataset.countSpec) {
            if (!s.on) { s.f = _muiFractionAt(s, ev.clientX); _muiSlideTo(s); }
            const spec = s.input.dataset.countSpec ? JSON.parse(s.input.dataset.countSpec) : null, plan = spec && spec.type === 'research' ? _muiPlanBuy(spec.stats, Number(s.input.value)) : null;
            s.input.dispatchEvent(new Event('change', { bubbles: true }));
            if (plan && plan.bought) _muiNoteBuy(plan); else if (plan) _muiToast('Not enough R');
            _muiBuzz(6); mui.rsAt = 0; mui.linesAt = 0; _muiTick();
        } else _muiPadOpen(s.input);
    };
    root.addEventListener('pointerdown', ev => {
        if (!mui.on || ev.button || mui.slide || !(ev.target instanceof Element)) return;
        const ctl = ev.target.closest('.count-control'), input = ctl && ctl.querySelector('input[type="range"]');
        if (!input || input.disabled) return;
        mui.slide = { ctl, input, id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, on: false, f: 0, fine: false };
    }, { signal });
    root.addEventListener('pointermove', ev => {
        const s = mui.slide;
        if (!s || ev.pointerId !== s.id) return;
        if (!s.on) {
            if (Math.abs(ev.clientX - s.x0) < 6) return;
            s.on = true; s.f = _muiFractionAt(s, ev.clientX);
            try { s.ctl.setPointerCapture(ev.pointerId); } catch (_) { }
        } else {
            const r = s.ctl.getBoundingClientRect();
            s.fine = Math.abs(ev.clientY - (r.top + r.height / 2)) > 60;
            s.f = Math.max(0, Math.min(1, s.f + (ev.clientX - s.x) / Math.max(1, r.width - 2 * Math.min(10, r.width / 10)) * (s.fine ? 0.12 : 1)));
        }
        s.x = ev.clientX;
        _muiSlideTo(s);
    }, { signal });
    root.addEventListener('pointerup', end, { signal });
    root.addEventListener('pointercancel', end, { signal });
}
// (The first and last few pixels are the ends themselves: 0 and full are easy to hit.)
function _muiFractionAt(s, x) { const r = s.ctl.getBoundingClientRect(), e = Math.min(10, r.width / 10); return Math.max(0, Math.min(1, (x - r.left - e) / Math.max(1, r.width - 2 * e))); }
function _muiSlideTo(s) {
    const i = s.input, min = Number(i.min), max = Number(i.max), step = Number(i.step) || 1;
    const v = Math.max(i.dataset.floor ? Number(i.dataset.floor) : min, Math.min(max, min + Math.round((max - min) * s.f / step) * step));
    if (String(v) !== i.value) { i.value = String(v); i.dispatchEvent(new Event('input', { bubbles: true })); }
    if (!i.dataset.countSpec) return;
    // (Its value above the finger, which covers the bar's own.)
    const b = mui.els.read, r = s.ctl.getBoundingClientRect(), w = window.innerWidth;
    b.innerHTML = _muiValueHtml(s.spec || (s.spec = JSON.parse(i.dataset.countSpec)), v, max) + (s.fine ? ' <small>slow</small>' : '');
    b.hidden = false;
    b.style.left = Math.max(80, Math.min(w - 80, r.left + r.width * s.f)) + 'px';
    b.style.top = Math.max(4, r.top - 46) + 'px';
}
function _muiValueHtml(spec, v, max) {
    if (spec.type === 'research') {
        const cost = _muiCostTo(spec.stats, v), R = _muiR();
        return `R${v} <small class="${cost > R ? 'over' : ''}">${formatCompactNumber(cost)} / ${formatCompactNumber(Math.floor(R))} R</small>`;
    }
    if (spec.type === 'build') return `L${v} <small>${(2 ** (v - 1)).toLocaleString('en-US')} stacks</small>`;
    if (spec.type === 'preset-research') return 'R' + v;
    return `${v.toLocaleString('en-US')} <small>/ ${Number(max).toLocaleString('en-US')}</small>`;
}

// The pad: a short range (levels, one building's queue): every value, one tap. A long one: a keypad; Set makes it that
// many, Add adds that many (and + beside the slider then adds as many again); +10 ... +10K at once.
const MUI_PAD_LIST_MAX = 24;
function _muiPadOpen(input) {
    if (!input.dataset.countSpec || input.disabled) return;
    const spec = JSON.parse(input.dataset.countSpec);
    mui.pad = { spec, value: Number(input.value), prefix: input.dataset.prefix || '', max: Number(input.max), floor: input.dataset.floor ? Number(input.dataset.floor) : Number(input.min), text: '' };
    mui.els.pad.hidden = false;
    _muiPadRender();
}
function _muiPadClose() { mui.pad = null; mui.els.pad.hidden = true; }
function _muiPadNow() {
    const s = mui.pad.spec;
    if (s.type === 'research') return _muiShownLevel(s.stats);
    if (s.type === 'build') return Math.floor(Math.log2(buildPurchaseMultiplier)) + 1;
    if (s.type !== 'spawn') return mui.pad.value;
    return _muiQueueCount(mui.pad.coords || (mui.pad.coords = _muiCoords(s)), s.worker);
}
function _muiPadRender() {
    const P = mui.pad, el = mui.els.padBox;
    if (!P || el.querySelector('.down')) return;
    const type = P.spec.type, now = _muiPadNow(), fmt = n => Number(n).toLocaleString('en-US'), b = (k, text, cls = '') => `<button type="button" data-k="${k}" class="${cls}">${text}</button>`;
    const title = type === 'research' ? `Level <span class="r-res">${formatCompactNumber(Math.floor(_muiR()))} R</span>` : type === 'build' ? 'Build level' : type === 'spawn' ? 'Queue' : type === 'preset-research' ? 'Starting level' : 'Starting count';
    let html = `<div class="mui-pad-head"><span>${title}</span><b>${P.text ? fmt(P.text) : P.prefix + fmt(now)}</b><small>of ${fmt(P.max)}</small>${b('close', '✕')}</div>`;
    if (P.max - P.floor <= MUI_PAD_LIST_MAX) {
        const R = _muiR();
        html += '<div class="mui-pad-list">';
        for (let v = type === 'research' ? Math.min(P.max, now + 1) : P.floor; v <= P.max; v++) {
            const cost = type === 'research' ? _muiCostTo(P.spec.stats, v) : 0;
            html += b('v' + v, type === 'research' ? `R${v}<small>${formatCompactNumber(cost)}</small>` : type === 'build' ? `L${v}<small>${formatCompactNumber(2 ** (v - 1))}×</small>` : P.prefix + v, (v === now ? 'on' : '') + (type === 'research' && cost > R ? ' dim' : ''));
        }
        html += '</div>';
    } else {
        const q = type === 'spawn';
        html += '<div class="mui-pad-keys' + (q ? ' wide' : '') + '">' + [
            ['7', '8', '9', ['del', '⌫']], ['4', '5', '6', ['K', 'K']], ['1', '2', '3', ['M', 'M']], ['0', '00', ['clr', 'C'], ['max', 'Max']]].map((row, i) =>
            row.map(k => Array.isArray(k) ? b(k[0], k[1], 'fn') : b(k, k)).join('') + (q ? [['+10', '+100'], ['+1000', '+10000'], ['zero', 'half'], ['add', 'set']][i].map(k => b(k, { '+1000': '+1K', '+10000': '+10K', zero: '0 all', half: 'Half', add: 'Add', set: 'Set' }[k] || k, k === 'add' || k === 'set' ? 'go' + (P.text ? '' : ' dim') : 'fn')).join('') : i === 3 ? b('set', 'Set', 'go full' + (P.text ? '' : ' dim')) : '')).join('') + '</div>';
    }
    if (el._html === html) return;
    el._html = html; el.innerHTML = html;
}
function _muiPadButton(btn) {
    btn.classList.remove('down');
    const P = mui.pad, k = btn.dataset.k;
    if (!P) return;
    const set = (v, close = true) => { _muiCommit(P.spec, Math.max(P.floor, Math.min(P.max, Math.floor(v)))); if (close) _muiPadClose(); };
    const add = (n, close) => { mui.qStep = n; _muiQueueAdd(P.spec.worker, n, _muiCoords(P.spec)); if (close) _muiPadClose(); };
    if (k === 'close') _muiPadClose();
    else if (k[0] === 'v') set(Number(k.slice(1)));
    else if (k[0] === '+') { P.text = ''; add(Number(k.slice(1)), false); }
    else if (k === 'max') set(P.max);
    else if (k === 'half') set(P.max / 2);
    else if (k === 'zero') set(0);
    else if (k === 'clr') P.text = '';
    else if (k === 'del') P.text = P.text.slice(0, -1);
    else if (k === 'set') { if (P.text) set(Number(P.text)); }
    else if (k === 'add') { if (Number(P.text) > 0) add(Number(P.text), true); }
    else { const t = k === 'K' || k === 'M' ? (P.text || '1') + (k === 'K' ? '000' : '000000') : P.text + k; P.text = String(Math.min(1e9, Number(t))); }
    if (mui.pad) _muiPadRender();
}

// ---------------------------------------------------------------- the selection

let _muiKinds = { units: null, ents: null, un: -1, at: 0, took: 0, out: [] };
// The selected buildings, for all that asks: how many of each kind, the own ones that train fighters and workers, how
// many are the own, some of those, whether any of them takes a right click's order. Their table slots are taken once
// for a selection; again now and then (they die, are finished, change hands) only those slots are looked at, and the
// lists are made anew only when one of them changed.
let _muiEntsNow; perMatch(() => { _muiEntsNow = { sel: null, n: -1, off: '', at: 0, took: 0, sig: '', kinds: new Map(), army: [], work: [], own: 0, some: [], order: false, seq: 0, slots: null, serial: null, from: null, m: 0, rest: [] }; });
function _muiEnts() {
    const P = _muiEntsNow, now = performance.now(), sel = selectedEntities;
    let off = '';
    for (const k in activeSubGroups) if (activeSubGroups[k] === false) off += k + ';';
    const fresh = P.sel !== sel || P.n !== sel.length || P.off !== off;
    if (!fresh && now - P.at < _muiEvery(1000, P.took)) return P;
    const S = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null, me = localPlayerId;
    if (fresh) {
        P.sel = sel; P.n = sel.length; P.off = off; P.sig = ''; P.m = 0; P.rest = [];
        P.slots = new Int32Array(sel.length); P.serial = new Int32Array(sel.length); P.from = new Int32Array(sel.length);
        const active = off ? new Set(getActiveEntities()) : null;
        P.active = active ? new Uint8Array(sel.length) : null;
        for (let i = 0; i < sel.length; i++) {
            const e = sel[i];
            if (!e) continue;
            if (active && active.has(e)) P.active[i] = 1;
            const s = S && e._structView ? e._s : -1;
            if (s >= 0) { P.slots[P.m] = s; P.serial[P.m] = S.serial[s]; P.from[P.m++] = i; } else if (!e.dead) P.rest.push(i);
        }
    }
    // (By type, barracks by what they train after those. A kind's traits, from its first of the own: 1 trains workers, 2 takes orders, 4 known.)
    const names = _pageFrameStrings.length, count = new Uint32Array(names * 2), traits = new Uint8Array(names * 2), kinds = new Map(), A = P.active;
    const trait = e => 4 | (e.type !== 'barrack' && getSpawnedUnitTypeForBuildingKey(getEntityStatsCalcType(e)) ? 1 : 0) | (mobileInput.canOrder([e]) ? 2 : 0);
    let own = 0, order = false, mines = 0, sum = 0;
    // (What each is now, for the lists: 0 nothing of them, 1 own, 3 trains fighters, 5 workers.)
    const what = new Uint8Array(sel.length), { slots, serial, from, m } = P;
    for (let j = 0; j < m; j++) {
        const s = slots[j], k = S.kind[s], i = from[j];
        if (!S.alive[s] || S.serial[s] !== serial[j]) continue;
        if (k > 3) { mines++; continue; }
        const uc = S.flags[s] & SIM_SF_UC, full = S.energy[s] > 0;
        if (!full && !uc) continue;
        const c = k === 1 ? names + S.utype[s] : S.type[s];
        count[c]++;
        if (S.owner[s] !== me || (A && !A[i])) continue;
        const tr = traits[c] || (traits[c] = trait(sel[i]));
        if (tr & 2) order = true;
        const w = what[i] = uc || !full ? 1 : k === 1 ? 3 : k === 2 && (tr & 1) ? 5 : 1;
        own++; sum = (Math.imul(sum, 31) + i * 8 + w) | 0;
    }
    for (const i of P.rest) {
        const e = sel[i];
        if (e.dead) continue;
        if (e._isGoldMine || e._isAstarMine) { mines++; continue; }
        const id = 'building:' + getEntityStatsCalcType(e);
        kinds.set(id, (kinds.get(id) || 0) + 1);
        if (e.owner !== me || (A && !A[i])) continue;
        const tr = trait(e);
        if (tr & 2) order = true;
        const w = what[i] = !(e.energy > 0) || e.underConstruction ? 1 : e.type === 'barrack' ? 3 : (tr & 1) && getSpawnerAtTile(e.gx, e.gy) === e ? 5 : 1;
        own++; sum = (Math.imul(sum, 31) + i * 8 + w) | 0;
    }
    for (let c = 0; c < count.length; c++) if (count[c]) { const id = 'building:' + (c >= names ? 'barrack_' + _pageFrameStrings[c - names] : _pageFrameStrings[c]); kinds.set(id, (kinds.get(id) || 0) + count[c]); }
    if (mines) kinds.set('mine:mine', mines);
    P.kinds = kinds; P.own = own; P.order = order;
    const sig = own + ':' + sum;
    if (P.sig !== sig) {
        P.sig = sig; P.seq++; P.army = []; P.work = []; P.some = [];
        for (let i = 0; i < what.length; i++) {
            const w = what[i];
            if (!w) continue;
            if (P.some.length < 64) P.some.push(sel[i]);
            if (w === 3) P.army.push(sel[i]); else if (w === 5) P.work.push(sel[i]);
        }
    }
    P.at = now; P.took = performance.now() - now;
    return P;
}
// The queue bar of these producers: its count from some of them when they are many, the tiles by a token (count_bars.js
// _spawnSpecCoords reads it when the bar is let go), not as text: made and read for 100k producers it was tens of ms.
function _muiQueueBar(list, worker) {
    const token = `@g:mui:${worker ? 1 : 0}:${_muiEntsNow.seq}`;
    if (!_infoLazyCoords.has(token)) {
        // (Those of earlier selections go, unless one is under a finger or in the open pad.)
        if (!mui.slide && !mui.pad) for (const k of _infoLazyCoords.keys()) if (k.startsWith('@g:mui:') && !k.endsWith(':' + _muiEntsNow.seq)) _infoLazyCoords.delete(k);
        _infoLazyCoords.set(token, () => list.filter(e => !e.dead));
    }
    return countBarHtml(_muiQueueCount(list, worker), 0, list.length * (worker ? 10 : 20), { type: 'spawn', coordsRef: token, worker }, worker ? 'Worker queue count' : 'Unit queue count', '', false);
}
// A bar's producers: ours as they are, the desktop's from its text.
function _muiCoords(spec) {
    const all = spec.coordsRef && spec.coordsRef.startsWith('@g:mui:') ? _infoLazyCoords.get(spec.coordsRef) : null;
    return all ? all() : _spawnSpecCoords(spec);
}
// What is selected, by kind, the most first.
function _muiSelectionKinds() {
    const K = _muiKinds, now = performance.now(), P = selectedEntities.length ? _muiEnts().kinds : null;
    if (K.units === selectedUnits && K.ents === P && K.un === selectedUnits.length && now - K.at < _muiEvery(1000, K.took)) return K.out;
    const n = new Map(P), F = _muiFrame(), X = typeof selectionIndex === 'function' && selectedUnits.length ? selectionIndex() : null;
    if (F && X && X.framed) {
        const c = new Uint32Array(_pageFrameStrings.length), T = F.type, L = X.slots;
        for (let i = 0; i < X.n; i++) c[T[L[i]]]++;
        for (let t = 0; t < c.length; t++) if (c[t]) n.set('unit:' + _pageFrameStrings[t], c[t]);
    } else for (const u of selectedUnits) if (u && !u.dead) { const id = 'unit:' + u.unitType; n.set(id, (n.get(id) || 0) + 1); }
    K.units = selectedUnits; K.ents = P; K.un = selectedUnits.length; K.at = now;
    K.out = [...n].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
    K.took = performance.now() - now;
    return K.out;
}
// The selected units in two, by `first(type, k)` (the k-th of its type): from the frame's columns, their slots with them
// (what is selected next needs no index made again), or from the units themselves.
function _muiSplit(first) {
    const F = _muiFrame(), X = selectedUnits.length && typeof selectionIndex === 'function' ? selectionIndex() : null, a = [], b = [], n = new Map();
    if (F && X && X.framed && X.sel === selectedUnits && typeof pageSlotView === 'function') {
        const slots = new Int32Array(X.n), c = new Uint32Array(_pageFrameStrings.length);
        for (let i = 0; i < X.n; i++) {
            const s = X.slots[i], u = X.mask[s] ? pageSlotView(s) : null;
            if (!u || u.dead) continue;
            const t = F.type[s];
            if (first(_pageFrameStrings[t], c[t]++)) { slots[a.length] = s; a.push(u); } else b.push(u);
        }
        return { a, b, slots };
    }
    for (const u of selectedUnits) { if (!u || u.dead) continue; const k = n.get(u.unitType) || 0; n.set(u.unitType, k + 1); (first(u.unitType, k) ? a : b).push(u); }
    return { a, b, slots: null };
}
// A kind's chip: only it stays selected (held: it alone goes). The only kind: its research.
function _muiChip(id, drop) {
    const [kind, key] = id.split(':');
    if (!drop && _muiSelectionKinds().length < 2) { if (kind !== 'mine') { mui.sheet === 'research' || _muiSheet('research'); } return; }
    const ent = e => (e._isGoldMine || e._isAstarMine ? 'mine:mine' : 'building:' + getEntityStatsCalcType(e)) === id;
    let us = drop ? selectedUnits : [], slots = null, es = drop ? selectedEntities : [];
    if (kind === 'unit') ({ a: us, slots } = _muiSplit(t => (t === key) !== drop)); else es = selectedEntities.filter(e => ent(e) !== drop);
    if (!us.length && !es.length) _muiClear(); else boxSelectionApply(us, es, slots, us.length, false);
    _muiTick();
}
function _muiClear() {
    _muiPickBuild(null);
    selectedUnits = []; selectedEntities = []; activeSubGroups = {}; attackMoveMode = false; mui.attackLock = false; mui.points = false; mui.add = false; mui.orderSel = null;
    requestBuildMenuRefresh(); updateInfoPanel();
}
// Every second one of each kind (of each: both halves are mixed alike). other: those the last halving left out.
function _muiHalf(other) {
    const H = mui.half, mine = H && H.units === selectedUnits && H.ents === selectedEntities;
    let us, es, slots = null, restU = [], restE = [];
    if (other) {
        if (!mine) { _muiToast('Half first, then hold for the other half'); return; }
        us = H.restU.filter(u => u && !u.dead); es = H.restE.filter(e => e && !e.dead); restU = selectedUnits; restE = selectedEntities;
    } else {
        if (selectedUnits.length + selectedEntities.length < 2) return;
        const n = new Map();
        ({ a: us, b: restU, slots } = _muiSplit((t, k) => !(k & 1)));
        es = selectedEntities.filter(e => { if (!e || e.dead) return false; const k = getEntityStatsCalcType(e), c = n.get(k) || 0; n.set(k, c + 1); if (!(c & 1)) return true; restE.push(e); return false; });
    }
    if (!us.length && !es.length) return;
    boxSelectionApply(us, es, slots, us.length, false);
    mui.half = { units: selectedUnits, ents: selectedEntities, restU, restE };
    _muiToast(`${other ? 'The other half' : 'Half'}: ${us.length + es.length}`);
}
const _muiOwnBuildings = () => getActiveEntities().filter(e => e && !e.dead && e.owner === localPlayerId && !e._isGoldMine && !e._isAstarMine);
// (As asked, until the order has run: then as it is.)
function _muiSalvaging() {
    const S = mui.salvage;
    if (S && S.ents !== selectedEntities) mui.salvage = null;
    if (S && S.ents === selectedEntities && localOrderShownAhead(S.at, S.tick, 1500)) return S.on;
    const list = _muiEnts().some;
    return list.length > 0 && list.every(e => e.markedForSalvage);
}
function _muiSalvage(on) {
    const list = _muiOwnBuildings();
    if (!list.length) return;
    queueToggleMany('salvage', list.map(e => ({ gx: e._gx ?? e.gx, gy: e._gy ?? e.gy })), on);
    mui.salvage = { ents: selectedEntities, on, at: performance.now(), tick: lastLocalOrderTick };
    _muiToast(on ? `Salvaging ${list.length} (tap to keep them)` : 'Kept');
    requestInfoPanelRefresh(0);
}
function _muiUnitOrder(action) {
    const C = getActiveUnitClasses(true);
    if (C.count) { queueAction({ action, unitIds: C.allIds.slice() }); _muiToast(action === 'stop' ? 'Stopped' : 'Holding position'); _muiBuzz(6); }
}
// Attacks on the player's things out of view: a button that goes there (again: the next place), for some seconds after.
const MUI_ALERT_MS = 9000, MUI_ALERT_NEAR = 12;
function _muiAlertsTick() {
    const now = performance.now(), L = mui.alerts, near = TILE * MUI_ALERT_NEAR;
    // (The minimap's own alerts, those of the last two seconds; one place for all that are near each other.)
    for (const a of mapAlerts) {
        let p = null;
        for (const q of L) if (Math.abs(q.x - a.x) < near && Math.abs(q.y - a.y) < near) { p = q; break; }
        if (!p) { if (L.length > 11) L.shift(); L.push(p = { x: a.x, y: a.y, at: now, king: false, start: -1, seen: 0 }); }
        if (a.start > p.start) { p.start = a.start; p.at = now; p.x = a.x; p.y = a.y; }
        if (a.kind === 'king') p.king = true;
    }
    mui.alerts = L.filter(p => now - p.at < MUI_ALERT_MS && p.start <= gameTime);
    const inView = mui.alerts.length ? _muiInView() : null, out = mui.alerts.filter(p => !inView(p.x, p.y));
    _muiShow(mui.els.btn.alert, out.length > 0);
    _muiMark(mui.els.btn.alert, 'king', out.some(p => p.king));
    return out;
}
function _muiGoToAlert() {
    // (The king first, then those not visited the longest.)
    const out = _muiAlertsTick().sort((a, b) => a.seen - b.seen || (b.king ? 1 : 0) - (a.king ? 1 : 0) || b.at - a.at)[0];
    if (!out) return;
    out.seen = performance.now();
    _muiCenter(out.x, out.y);
}
function _muiGoToSelection() {
    const list = selectedUnits.length ? selectedUnits : selectedEntities, step = Math.max(1, Math.floor(list.length / 500));
    let x = 0, y = 0, n = 0;
    for (let i = 0; i < list.length; i += step) { const e = list[i]; if (!e || e.dead) continue; const p = _muiXY(e); if (!Number.isFinite(p.x)) continue; x += p.x; y += p.y; n++; }
    if (n) _muiCenter(x / n, y / n);
}
// What is in the middle of the game view goes to the middle of what is seen between the panels.
function mobileUiCenterShift() {
    const v = mui.on && mui.inset;
    if (!v) return;
    camera.x -= (v.l - v.r) / 2 / camera.zoom; camera.y += v.b / 2 / camera.zoom;
    clampCamera();
}
function _muiCenter(x, y) {
    _muiFling = null;
    const r = document.getElementById('game-area').getBoundingClientRect(), v = mui.inset || { l: 0, r: 0, b: 0 }, at = screenToWorld(r.left + (r.width + v.l - v.r) / 2, r.top + (r.height - v.b) / 2);
    camera.x += x - at.x; camera.y += y - at.y;
    clampCamera();
}

// The selected buildings that make units: [{ gx, gy }] by queue kind (as the panel's queue sliders).

// How many wait in these buildings' queues (a big group: from some of them, scaled), and that many more: the shortest
// queues first (count_bars.js setSpawnBarCount).
function _muiQueueCount(coords, worker) {
    let some = coords;
    if (coords.length > MUI_QUEUE_SAMPLE) { const step = coords.length / MUI_QUEUE_SAMPLE; some = new Array(MUI_QUEUE_SAMPLE); for (let i = 0; i < some.length; i++) some[i] = coords[Math.floor(i * step)]; }
    return some.length ? Math.round(spawnBarOptions(some, worker).reduce((a, o) => a + o.len, 0) * coords.length / some.length) : 0;
}
// How many wait in all of them, to the one: from the table when nothing is on its way.
function _muiQueueExact(coords, worker) {
    const S = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
    if (!S || !S.qlen || spawnBarAhead.size || !coords.every(e => e._structView && e._s >= 0)) return spawnBarOptions(coords, worker).reduce((a, o) => a + o.len, 0);
    let n = 0;
    for (const e of coords) n += S.qlen[e._s];
    return n;
}
function _muiQueueAdd(worker, n, coords = null) {
    coords = coords || (worker ? _muiEnts().work : _muiEnts().army).filter(e => !e.dead);
    if (!coords.length) return;
    const cap = coords.length * (worker ? 10 : 20), now = _muiQueueExact(coords, worker), to = Math.max(0, Math.min(cap, now + n));
    if (to === now) { _muiToast(n > 0 ? 'The queues are full' : 'Nothing is queued'); return; }
    setSpawnBarCount({ coords, worker }, to);
    _muiToast(`Queued ${(to - now).toLocaleString('en-US')} more`);
    _muiBuzz(6);
    requestInfoPanelRefresh(0);
    mui.linesAt = 0;
    _muiTick();
}

// Idle workers; again soon after: the next kind of them, then idle fighters.
function _muiIdle() {
    const now = performance.now(), T = bb.things || new Map(), kinds = _muiThings('unit').map(id => id.slice(5)).filter(k => (T.get('unit:' + k) || {}).idle > 0);
    const work = kinds.filter(_muiIsWorker), steps = [];
    if (work.length) steps.push(['Idle workers', _muiIsWorker]);
    if (work.length > 1) for (const k of work) steps.push(['Idle: ' + getUnitDisplayName(k), t => t === k]);
    if (kinds.length > work.length) steps.push(['Idle fighters', t => !_muiIsWorker(t)]);
    if (!steps.length) { _muiToast('Nothing is idle'); return; }
    mui.idleStep = now - mui.idleAt < 2500 ? (mui.idleStep + 1) % steps.length : 0;
    mui.idleAt = now;
    // (A step whose units are all ordered already: the next one.)
    for (let k = 0; k < steps.length; k++) {
        const [text, want] = steps[mui.idleStep], r = _muiFindUnits(want, false, true);
        if (_muiSelect(r.units, r.slots, [], false)) { _muiToast(`${text}: ${r.units.length}`); return; }
        mui.idleStep = (mui.idleStep + 1) % steps.length;
    }
    _muiToast('Nothing is idle');
}

function _muiGroup(n, replace) {
    const g = controlGroups[n], full = g && ((g.units || []).length || (g.entities || []).length), have = selectedUnits.length || selectedEntities.length;
    if (replace || !full) {
        if (!have) { _muiToast('Select something, then tap to save it here'); return; }
        handleControlGroupKey(String(n), true);
        _muiToast(`Group ${n} saved`);
    } else {
        const again = mui.groupLast === n && performance.now() - mui.groupAt < 450;
        _muiPickBuild(null);
        handleControlGroupKey(String(n), false);
        // (Twice: there.)
        if (again) _muiGoToSelection();
        mui.groupLast = n; mui.groupAt = performance.now();
    }
    _muiTick();
}

// ---------------------------------------------------------------- building

function _muiPickBuild(key) {
    if (typeof buildPlacementDragActive !== 'undefined' && buildPlacementDragActive) mobileInput.stopPlacing();
    if (!key) { if (selectedBuildItem) { selectedBuildItem = null; updateBuildMenu(); } return; }
    if (!isBuildItemAvailable(key)) { _muiToast(thingBanned('building', key) ? 'Banned in this match' : 'Only one of it at a time'); return; }
    selectedBuildItem = key; mui.lastBuild = key;
    if (mui.buildTool === 'pan') mui.buildTool = mui.lastTool || 'paint';
    // (The last ones used, at the places they had: a new one takes the oldest's.)
    const R = mui.recent, at = R.findIndex(r => r.key === key), now = performance.now();
    if (at >= 0) R[at].at = now;
    else if (R.length < MUI_RECENT_MAX) R.push({ key, at: now });
    else { let o = 0; R.forEach((r, i) => { if (r.at < R[o].at) o = i; }); R[o] = { key, at: now }; }
    updateBuildMenu();
    try { localStorage.setItem(MUI_RECENT_STORE, JSON.stringify(R.map(x => x.key))); } catch (_) { }
}
function _muiBuildButton() { _muiSheet('build'); }
// The buildings used last, kept on this device: there from a match's start, each at its place. (None yet: what a start needs.)
const MUI_RECENT_STORE = 'defence3.touchRecent';
function _muiRecentLoad() {
    let keys = null;
    try { const v = JSON.parse(localStorage.getItem(MUI_RECENT_STORE) || 'null'); if (Array.isArray(v)) keys = v; } catch (_) { }
    const all = Object.values(BUILD_CATEGORIES).flat();
    keys = (keys || [...RESOURCE_COLLECTOR_BUILDING_KEYS, 'house', 'barrack_norm', 'pistol', 'research']).filter((k, i, a) => typeof k === 'string' && all.includes(k) && a.indexOf(k) === i).slice(0, MUI_RECENT_MAX);
    mui.recent = keys.map(key => ({ key, at: 0 }));
}
function _muiLastBuild() { let b = null; for (const x of mui.recent) if (!b || x.at > b.at) b = x; return b && b.at > 0 ? b.key : null; }

// Each touch's new buildings (main.js tryPlaceSelectedBuildAt tells of each), and Undo: the last touch's marked for
// salvage (builders leave them alone from then on, a salvager clears them: the game's only way to take a site back).
// Only tiles that were empty: never what a stack was put on.
function mobileNotePlaced(gx, gy) {
    if (!mui.on || _tileHoldsStructure(gx, gy)) return;
    if (!mui.strokes.length || mui.strokeNew) { mui.strokes.push([]); mui.strokeNew = false; if (mui.strokes.length > 30) mui.strokes.shift(); }
    mui.strokes[mui.strokes.length - 1].push({ gx, gy, key: selectedBuildItem });
}
function _muiUndo() {
    const S = mui.strokes.pop();
    if (!S) { _muiToast('Nothing to undo'); return; }
    queueToggleMany('salvage', S, true);
    const T = bb.things && bb.things.get('unit:salvager_unit');
    _muiToast(`${S.length} marked for salvage${T && T.count > 0 ? '' : ': a salvager clears them'}`);
    _muiBuzz(6);
}

// Every tile of the rectangle, a few a frame (each is an order).
function _muiFill(a, b) {
    const x0 = Math.max(0, Math.min(a.gx, b.gx)), x1 = Math.min(GRID_W - 1, Math.max(a.gx, b.gx)), y0 = Math.max(0, Math.min(a.gy, b.gy)), y1 = Math.min(GRID_H - 1, Math.max(a.gy, b.gy));
    const tiles = [], item = selectedBuildItem;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push([x, y]);
    const cut = tiles.length > MUI_FILL_MAX;
    tiles.length = Math.min(tiles.length, MUI_FILL_MAX);
    let n = 0;
    mui.strokeNew = true;
    const step = () => {
        const end = performance.now() + 5;
        while (tiles.length && performance.now() < end) {
            const [x, y] = tiles.shift();
            if (selectedBuildItem !== item) { tiles.length = 0; break; }
            if (mobileInput.place(x, y)) n++;
        }
        if (tiles.length) requestAnimationFrame(step); else _muiToast(cut ? `${n} placed (${MUI_FILL_MAX} tiles at a time)` : n ? `${n} placed` : 'Nothing fits there');
    };
    step();
}

// ---------------------------------------------------------------- the game view's touches

const _muiT = { pts: new Map(), mode: '', timer: 0, tapAt: 0, tapX: 0, tapY: 0, a: null, pinch: null, moved: null };
let _muiFling = null;

function _muiMouse(type, x, y, button = 0, extra = null) {
    document.getElementById('game-area').dispatchEvent(new MouseEvent(type, Object.assign({ button, buttons: type === 'mouseup' ? 0 : button === 2 ? 2 : 1, clientX: x, clientY: y }, extra)));
}
function _muiTouchReset() {
    const T = _muiT;
    clearTimeout(T.timer); T.timer = 0;
    if (buildPlacementDragActive) mobileInput.stopPlacing();
    if (T.mode === 'box') { isBoxSelecting = false; selectionBox = null; selectionBoxScreen = null; }
    T.mode = ''; T.pinch = null; T.a = null; T.from = null; T.edge = null;
    // (No finger, no pointer: the building's preview does not stay where one was.)
    if (selectedBuildItem) { mouseWorldX = mouseWorldY = -1e7; if (typeof redrawBuildPreviewNow === 'function') redrawBuildPreviewNow(true); }
    if (mui.els) { mui.els.rect.hidden = true; mui.els.quad.setAttribute('hidden', ''); mui.els.ring.hidden = true; }
}
const _muiBuilding = () => !!selectedBuildItem && !mui.panHeld && mui.buildTool !== 'pan';

function _muiTouchStart(ev) {
    ev.preventDefault();
    const T = _muiT;
    if (!gameStarted) return;
    _muiFling = null;
    // (Beside a list or a menu: it closes, and a tap does no more than that. Selection and Research stay open, the game goes on.)
    if (T.pts.size === 0) T.dismiss = false;
    if (mui.sheet && mui.sheet !== 'research' && mui.sheet !== 'info') { _muiSheet(null); T.dismiss = true; }
    for (const t of ev.changedTouches) T.pts.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY });
    if (T.pts.size === 1) {
        const p = [...T.pts.values()][0];
        T.a = { x: p.x, y: p.y, ts: ev.timeStamp };
        T.moved = [];
        if (gameOver || localDefeated) { T.mode = 'pan'; return; }
        if (_muiBuilding()) {
            // (Placed as it moves or lifts, not at the touch: it may be the first of two fingers. Resting: its tile shown.)
            T.mode = 'place?';
            T.timer = setTimeout(() => { if (T.mode === 'place?') _muiMouse('mousemove', T.a.x, T.a.y); }, 70);
        } else if (selectedBuildItem) T.mode = 'pan'; // (Move, while building: the camera and nothing else, no tap places or orders.)
        else if (mui.box) _muiBoxStart(p);
        else {
            T.mode = 'tap?';
            T.timer = setTimeout(() => {
                if (T.mode !== 'tap?') return;
                T.mode = 'held'; _muiBuzz(12);
                const R = mui.els.ring; R.style.transform = `translate(${T.a.x}px,${T.a.y}px)`; R.hidden = false;
            }, MUI_HOLD_MS);
        }
    } else if (T.pts.size === 2) {
        const building = T.mode === 'place?' || T.mode === 'paint' || T.mode === 'fill';
        _muiTouchReset();
        T.mode = 'pinch';
        T.fromBuild = building;
        T.pinch = _muiPinchState();
        T.twist = 0;
    }
}
function _muiPinchState() {
    const [a, b] = [..._muiT.pts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), r: Math.atan2(b.y - a.y, b.x - a.x) };
}
function _muiBoxStart(p) {
    const T = _muiT;
    T.mode = 'box';
    mui.els.ring.hidden = true;
    mui.els.btn.box._muiUsed = true;
    _muiMouse('mousedown', T.a.x, T.a.y);
    if (p.x !== T.a.x || p.y !== T.a.y) _muiMouse('mousemove', p.x, p.y);
}
function _muiPlaceStart() {
    const T = _muiT;
    if (T.mode !== 'place?') return;
    clearTimeout(T.timer); T.timer = 0;
    if (mui.buildTool === 'fill') { T.mode = 'fill'; mouseWorldX = mouseWorldY = -1e7; _muiFillShow(T.a); return; }
    T.mode = 'paint'; mui.strokeNew = true;
    _muiMouse('mousemove', T.a.x, T.a.y);
    _muiMouse('mousedown', T.a.x, T.a.y);
}
const _muiTile = p => { const w = screenToWorld(p.x, p.y); return { gx: Math.floor(w.x / TILE), gy: Math.floor(w.y / TILE) }; };
function _muiFillShow(p) {
    // (From the tile it began on: the camera may have moved since, at the view's edge.)
    const R = mui.els.rect, T = _muiT, g = T.from || (T.from = _muiTile(T.a)), h = _muiTile(p), a = T.a;
    R.hidden = false;
    // (On whole tiles in 2D: just what it will fill.)
    const px = (x, y, w, h) => { R.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; }, z = TILE * camera.zoom;
    if (renderDimensionMode === '3d') {
        // (Its tiles on the ground, as they lie in the view.)
        const X = [Math.min(g.gx, h.gx), Math.max(g.gx, h.gx) + 1], Y = [Math.min(g.gy, h.gy), Math.max(g.gy, h.gy) + 1], pad = renderer3dInstance.viewPad || 0;
        const c = [[X[0], Y[0]], [X[1], Y[0]], [X[1], Y[1]], [X[0], Y[1]]].map(q => renderer3dInstance.projectWorldToCanvas(q[0], 0.05, q[1]));
        const ok = c.every(Boolean), xs = ok ? c.map(q => q.x - pad + mui.x) : [a.x, p.x], ys = ok ? c.map(q => q.y - pad + mui.y) : [a.y, p.y];
        mui.els.quad.toggleAttribute('hidden', !ok);
        if (ok) mui.els.quad.firstChild.setAttribute('points', xs.map((x, i) => x + ',' + ys[i]).join(' '));
        R.classList.toggle('bare', ok);
        px(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    }
    else px(mui.x + Math.min(g.gx, h.gx) * z - camera.x * camera.zoom, mui.y + Math.min(g.gy, h.gy) * z - camera.y * camera.zoom, (Math.abs(g.gx - h.gx) + 1) * z, (Math.abs(g.gy - h.gy) + 1) * z), R.classList.remove('bare');
    R.firstChild.textContent = `${Math.abs(g.gx - h.gx) + 1} × ${Math.abs(g.gy - h.gy) + 1}`;
}
// The ground stays under the finger.
function _muiPan(x0, y0, x1, y1) {
    const a = screenToWorld(x0, y0), b = screenToWorld(x1, y1), lim = 4 * Math.max(viewW, viewH) / camera.zoom;
    const dx = Math.max(-lim, Math.min(lim, a.x - b.x)), dy = Math.max(-lim, Math.min(lim, a.y - b.y));
    if (Number.isFinite(dx) && Number.isFinite(dy)) { camera.x += dx; camera.y += dy; clampCamera(); }
}

// Placing or boxing with the finger at the view's edge: the camera goes on that way (2D; a box is a shape on the
// screen in 3D). Only once the finger has been away from the edges: a row begun beside one does not run off.
const MUI_EDGE_PX = 34;
function _muiEdge(p) {
    const T = _muiT, W = viewW, H = viewH, px = p.x - mui.x, py = p.y - mui.y;
    if (T.edgeOk !== T.a) { if (Math.min(px, W - px, py, H - py) > MUI_EDGE_PX * 1.6) T.edgeOk = T.a; T.edge = null; return; }
    const at = (v, max) => v < MUI_EDGE_PX ? (v - MUI_EDGE_PX) / MUI_EDGE_PX : v > max - MUI_EDGE_PX ? (v - max + MUI_EDGE_PX) / MUI_EDGE_PX : 0;
    const x = at(px, W), y = at(py, H), was = T.edge;
    T.edge = x || y ? { x, y, p } : null;
    if (T.edge && !was) { T.edgeT = performance.now(); requestAnimationFrame(_muiEdgeStep); }
}
function _muiEdgeStep(now) {
    const T = _muiT, E = T.edge;
    if (!E || !['paint', 'fill', 'box'].includes(T.mode) || renderDimensionMode === '3d') { T.edge = null; return; }
    const k = 520 * Math.max(0, Math.min(50, now - T.edgeT)) / 1000 / camera.zoom, x0 = camera.x, y0 = camera.y;
    T.edgeT = now;
    camera.x += E.x * k; camera.y += E.y * k; clampCamera();
    const dx = (camera.x - x0) * camera.zoom, dy = (camera.y - y0) * camera.zoom;
    if (T.mode === 'box') { if (selectionBoxScreen) { selectionBoxScreen.sx -= dx; selectionBoxScreen.sy -= dy; } } else T.a.x -= dx, T.a.y -= dy;
    if (T.mode === 'fill') _muiFillShow(E.p); else _muiMouse('mousemove', E.p.x, E.p.y);
    requestAnimationFrame(_muiEdgeStep);
}

function _muiTouchMove(ev) {
    if (ev.cancelable) ev.preventDefault();
    const T = _muiT;
    for (const t of ev.changedTouches) { const p = T.pts.get(t.identifier); if (p) { p.px = p.x; p.py = p.y; p.x = t.clientX; p.y = t.clientY; } }
    if (!gameStarted || !T.pts.size) return;
    if (T.mode === 'pinch') {
        if (T.pts.size < 2) return;
        const P = T.pinch, N = _muiPinchState();
        _muiPan(P.x, P.y, N.x, N.y);
        const z = Math.max(getMinCameraZoom(), Math.min(MAX_CAMERA_ZOOM, camera.zoom * N.d / P.d));
        if (z !== camera.zoom) setCameraZoomAt(z, N.x, N.y);
        if (renderDimensionMode === '3d' && renderer3dInstance && typeof renderer3dInstance.adjustOrbit === 'function') {
            let r = N.r - P.r;
            if (r > Math.PI) r -= 2 * Math.PI; else if (r < -Math.PI) r += 2 * Math.PI;
            // (Only once clearly turning: a pinch always turns a little.)
            T.twist += r;
            if (T.turning || Math.abs(T.twist) > 0.25) { T.turning = true; renderer3dInstance.adjustOrbit(r, 0); }
        }
        T.pinch = N;
        return;
    }
    const p = [...T.pts.values()][0];
    const far = Math.hypot(p.x - T.a.x, p.y - T.a.y) > MUI_TAP_SLOP;
    if (T.mode === 'place?' && far) _muiPlaceStart();
    // (Held, by the touches' own times: on a busy page the timer runs before a quick drag's moves are handled.)
    if (T.mode === 'held' && ev.timeStamp - T.a.ts < MUI_HOLD_MS) { T.mode = 'tap?'; mui.els.ring.hidden = true; }
    if (T.mode === 'tap?' && far) { clearTimeout(T.timer); T.timer = 0; T.mode = 'pan'; p.px = T.a.x; p.py = T.a.y; }
    if (T.mode === 'held' && far) { _muiBoxStart(p); return; }
    if (T.mode === 'paint' || T.mode === 'fill' || T.mode === 'box') _muiEdge(p);
    if (T.mode === 'paint' || T.mode === 'box') _muiMouse('mousemove', p.x, p.y);
    else if (T.mode === 'fill') _muiFillShow(p);
    else if (T.mode === 'pan' && p.px !== undefined) {
        _muiPan(p.px, p.py, p.x, p.y);
        if (mui.panHeld) mui.els.btn.pan._muiUsed = true;
        const now = performance.now();
        T.moved.push([now, p.x, p.y]);
        while (T.moved.length > 2 && now - T.moved[0][0] > 90) T.moved.shift();
    }
}

function _muiTouchEnd(ev) {
    if (ev.cancelable) ev.preventDefault();
    const T = _muiT;
    let p = null;
    for (const t of ev.changedTouches) { const q = T.pts.get(t.identifier); if (q) { p = q; p.x = t.clientX; p.y = t.clientY; T.pts.delete(t.identifier); } }
    if (!p) return;
    if (ev.type === 'touchcancel') { T.pts.clear(); _muiTouchReset(); return; }
    if (T.mode === 'pinch') {
        T.turning = false;
        // (One finger left: it goes on moving the camera.)
        if (T.pts.size === 1) { const q = [...T.pts.values()][0]; q.px = q.x; q.py = q.y; T.a = { x: q.x, y: q.y, ts: 0 }; T.moved = []; T.mode = 'pan'; T.pinch = null; }
        else if (!T.pts.size) _muiTouchReset();
        return;
    }
    if (T.pts.size) return;
    if (T.mode === 'held' && ev.timeStamp - T.a.ts < MUI_HOLD_MS) T.mode = 'tap?';
    if (T.dismiss && (T.mode === 'tap?' || T.mode === 'place?')) { T.dismiss = false; _muiTouchReset(); return; }
    const mode = T.mode, a = T.a;
    if (mode === 'place?') { _muiPlaceStart(); }
    if (T.mode === 'paint') { _muiMouse('mouseup', p.x, p.y); T.mode = ''; }
    else if (T.mode === 'fill') { const from = T.from || _muiTile(a), to = _muiTile(p); mui.els.rect.hidden = true; mui.els.quad.setAttribute('hidden', ''); T.mode = ''; _muiFill(from, to); }
    else if (mode === 'box') {
        _muiMouse('mouseup', p.x, p.y, 0, { shiftKey: mui.add });
        if (mui.box === 'once') mui.box = '';
        T.mode = '';
    } else if (mode === 'tap?') _muiTap(a.x, a.y, false, ev.timeStamp);
    else if (mode === 'held') { if (selectedUnits.length || selectedEntities.length) _muiOrder(a.x, a.y); else _muiTap(a.x, a.y, true); }
    else if (mode === 'pan' && T.moved && T.moved.length > 1) {
        const m0 = T.moved[0], m1 = T.moved[T.moved.length - 1], dt = performance.now() - m0[0];
        const vx = (m1[1] - m0[1]) / Math.max(16, dt), vy = (m1[2] - m0[2]) / Math.max(16, dt);
        if (performance.now() - m1[0] < 50 && Math.hypot(vx, vy) > 0.35) _muiFlingStart(p.x, p.y, vx, vy);
    }
    _muiTouchReset();
    setTimeout(_muiTick, 0);
}
// A flick: the camera glides to a stop.
function _muiFlingStart(x, y, vx, vy) {
    const f = _muiFling = { t: performance.now() };
    const step = now => {
        if (_muiFling !== f || !mui.on) return;
        const dt = Math.max(0, Math.min(50, now - f.t)); f.t = now;
        _muiPan(x, y, x + vx * dt, y + vy * dt);
        const k = Math.exp(-dt / 170); vx *= k; vy *= k;
        if (Math.hypot(vx, vy) > 0.03) requestAnimationFrame(step); else _muiFling = null;
    };
    requestAnimationFrame(step);
}

function _muiHas(entity) { return entity.kind === 'unit' ? selectedUnits.includes(entity.ref) : selectedEntities.includes(entity.ref); }
const _muiIsMine = h => !!h && h.kind === 'entity' && !!(h.ref._isGoldMine || h.ref._isAstarMine);

// (at: the touch's own time: on a busy page two quick taps are handled late.)
function _muiTap(x, y, kindInView = false, at = performance.now()) {
    const T = _muiT, now = at;
    const twice = kindInView || (now - T.tapAt < MUI_DOUBLE_MS && Math.hypot(x - T.tapX, y - T.tapY) < 28);
    T.tapAt = twice ? 0 : now; T.tapX = x; T.tapY = y;
    let hit = mobileInput.ownHit(x, y);
    // Twice: all of that kind in view.
    if (twice && hit && !_muiIsMine(hit)) {
        if (!mui.add) { selectedUnits = []; selectedEntities = []; } else if (_muiHas(hit)) { if (hit.kind === 'unit') selectedUnits = selectedUnits.filter(u => u !== hit.ref); else selectedEntities = selectedEntities.filter(e => e !== hit.ref); }
        mobileInput.selectKindInView(hit);
        activeSubGroups = {};
        updateInfoPanel(); _muiBuzz(6);
        return;
    }
    const units_ = getActiveUnitClasses(true), ents = getActiveEntities();
    const orders = units_.count > 0 || mobileInput.canOrder(ents);
    if (orders && !(mui.add && hit && !_muiIsMine(hit))) {
        const enemy = mobileInput.enemyHit(x, y);
        const own = hit && !_muiIsMine(hit) ? hit : null;
        if (own && !enemy && !mui.points && selectedUnits.length + selectedEntities.length === 1 && _muiHas(own)) return;
        // A thing that is not selected is selected, unless it is work for the selected workers, an enemy is there too, or points
        // are being set or an attack-move asked for (then every tap is an order).
        if (!own || enemy || mui.points || attackMoveMode || mui.attackLock || _muiHas(own) || (own.kind === 'entity' && units_.workerCount > 0 && mobileInput.isWork(x, y, units_))) {
            if (!own && !enemy && !units_.count && !mobileInput.canRally(ents)) { _muiClear(); return; }
            _muiOrder(x, y);
            return;
        }
    }
    // (Nothing right under the finger: near it.)
    if (!hit) for (const [dx, dy] of [[0, -14], [14, 0], [-14, 0], [0, 14], [18, 18], [-18, 18], [18, -18], [-18, -18]]) { hit = mobileInput.ownHit(x + dx, y + dy); if (hit) { x += dx; y += dy; break; } }
    _muiMouse('mousedown', x, y);
    _muiMouse('mouseup', x, y, 0, { shiftKey: mui.add });
}

// The selection's order to a point (a right click); while points are set, each adds one to the last order's.
function _muiOrder(x, y) { _muiOrdered(shiftKey => _muiMouse('mousedown', x, y, 2, { shiftKey })); }
function _muiOrdered(send) {
    const same = mui.orderSel && mui.orderSel[0] === selectedUnits && mui.orderSel[1] === selectedEntities;
    if (mui.attackLock) attackMoveMode = true;
    const attack = attackMoveMode && (mui.points || mui.attackLock);
    send(!!(mui.points && same));
    mui.orderSel = [selectedUnits, selectedEntities];
    _muiNoteBusy();
    // (An attack-move is for one order; while points are set, for all of them. A big selection's order runs a little later.)
    if (attack) { const re = () => { if ((mui.points || mui.attackLock) && selectedUnits.length) attackMoveMode = true; }; re(); setTimeout(re, 160); }
    _muiBuzz(6);
}

function _muiMinimapTouch(host, signal) {
    let timer = 0, held = false, x0 = 0, y0 = 0;
    const canvas = () => document.getElementById('minimapCanvas');
    const send = (t, button, shiftKey = false) => canvas().dispatchEvent(new MouseEvent('mousedown', { button, clientX: t.clientX, clientY: t.clientY, shiftKey }));
    host.addEventListener('touchstart', ev => {
        if (ev.target !== canvas()) return;
        ev.preventDefault();
        const t = ev.changedTouches[0];
        held = false; x0 = t.clientX; y0 = t.clientY; _muiFling = null;
        const any = selectedUnits.length || selectedEntities.length;
        if (any && mui.points) { held = true; _muiOrdered(s => send(t, 2, s)); return; }
        if (any && !selectedBuildItem) timer = setTimeout(() => { held = true; _muiBuzz(12); _muiOrdered(s => send(t, 2, s)); _muiToast('Ordered there'); }, 350);
        else send(t, 0);
    }, { passive: false, signal });
    host.addEventListener('touchmove', ev => {
        if (ev.target !== canvas() || held) return;
        ev.preventDefault();
        const t = ev.changedTouches[0];
        if (timer && Math.hypot(t.clientX - x0, t.clientY - y0) < 6) return;
        clearTimeout(timer); timer = 0;
        send(t, 0);
    }, { passive: false, signal });
    host.addEventListener('touchend', ev => {
        if (ev.target !== canvas()) return;
        ev.preventDefault();
        if (timer) { clearTimeout(timer); timer = 0; if (!held) send(ev.changedTouches[0], 0); }
    }, { passive: false, signal });
    host.addEventListener('touchcancel', () => { clearTimeout(timer); timer = 0; }, { signal });
}
function _muiMapCycle() {
    mui.mapSize = mui.mapSize === 'small' ? 'large' : mui.mapSize === 'large' ? 'off' : 'small';
    mui.els.root.dataset.map = mui.mapSize;
}

// ---------------------------------------------------------------- refresh

function _muiText(el, html) { if (el._t !== html) { el._t = html; el.innerHTML = html; } }
function _muiShow(el, on) { if (el.hidden === on) el.hidden = !on; }
function _muiMark(el, cls, on) { if (el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on); }

// Online: the delay an order has now (the desktop's top bar says it too).
function _muiNetHtml() {
    if (!isMultiplayer || gameOver) return '';
    const ms = Math.round(netCommandLeadTicks() * TICK_MS);
    return `<small class="${ms > 400 ? 'warn' : ''}">${ms} ms</small>`;
}
function _muiTick() {
    const E = mui.els;
    if (!mui.on || !E) return;
    const play = !!(gameStarted && players[localPlayerId]);
    _muiMark(document.body, 'mui-play', play);
    _muiTurnShow();
    // (A match starts with its base in the middle of the screen: from there to the middle of what is seen of it.)
    if (!play) mui.shifted = false;
    else if (!mui.shifted && mui.inset && mui.inset.b > 0 && !matchInitializationBlocksInput()) { mui.shifted = true; mobileUiCenterShift(); }
    if (!play) { if (mui.sheet) _muiSheet(null); _muiSleep(); return; }
    if (!mui.tipDone && !arenaOn() && !matchInitializationBlocksInput()) _muiTip();
    if (mui.pc) _muiFoldShow();
    const watch = !!(gameOver || localDefeated);
    _muiMark(E.root, 'watch', watch);
    const p = players[localPlayerId], rates = bb.rates, r = (v, res) => rates ? `<small style="color:${getDeltaRateColor(v, res)}">${_bbFmtRateShort(v)}</small>` : '';
    _muiText(E.res.e, `<i>⚡</i><span class="${p.energy < 0 ? 'warn' : ''}">${formatCompactNumber(Math.floor(p.energy))}</span>${r(rates && rates.energyTotal, 'energy')}`);
    const astar = Math.floor(_getPlayerAstarBudgetRemaining(localPlayerId));
    _muiText(E.res.a, `<i>★</i><span class="${astar < 0 ? 'warn' : ''}">${formatCompactNumber(astar)}</span>${r(rates && rates.astarTotal, 'astar')}`);
    _muiText(E.res.r, `<i class="r-res">R</i>${formatCompactNumber(Math.floor(_muiR()))}`);
    const cap = getPlayerPopCap(localPlayerId), pc = cap > 0 ? Math.round(p.popCount / cap * 100) : 0;
    _muiText(E.res.p, `<i>🧍</i><span class="${pc >= 95 ? 'warn' : ''}">${Math.min(pc, 999)}%</span>`);
    const lim = getPlayerStructureLimit(), bc = lim > 0 ? Math.round(playerStructureCount(localPlayerId) / lim * 100) : 0;
    _muiText(E.res.b, `<i>🏠</i><span class="${bc >= 95 ? 'warn' : ''}">${bc}%</span>`);
    _muiMark(E.res.b, 'near', bc >= 80);
    const secs = Math.floor(gameTime / TICK_RATE);
    _muiText(E.res.t, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}${_muiNetHtml()}`);
    if (watch) { if (gameOver) _muiSleep(); if (mui.pad) _muiPadClose(); if (mui.sheet && mui.sheet !== 'menu' && mui.sheet !== 'info') _muiSheet(null); return; }

    _muiShow(E.btn.full, !document.fullscreenElement && !!document.documentElement.requestFullscreen);
    _muiAwake();
    // The dock.
    let idle = 0;
    if (bb.things) for (const t of bb.things.values()) if (t.isUnit && t.idle && _muiIsWorker(t.key)) idle += t.idle;
    if (mui.busy.length) { _muiBusyExpire(); for (const b of mui.busy) idle = Math.max(0, idle - b.workers); }
    const n = E.btn.idle.querySelector('.mui-n');
    _muiShow(n, idle > 0); _muiText(n, formatCompactNumber(idle));
    for (const k of ['units', 'blds', 'build', 'research']) _muiMark(E.btn[k], 'on', mui.sheet === k || (k === 'units' && mui.pc && !!mui.roster) || (k === 'build' && !!selectedBuildItem));
    _muiMark(E.btn.box, 'on', !!mui.box);

    if (mui.pc) { const h = _muiHintText(); if (h) _muiText(E.hint, h); _muiShow(E.hint, !!h); }
    // What is selected and its orders, or the build tools.
    const building = !!selectedBuildItem, kinds = building ? [] : _muiSelectionKinds(), some = kinds.length > 0;
    _muiMark(E.ctx, 'open', building || some);
    // The queues of the selected buildings, fighters' and workers' apart; the build level (manual stacking).
    const ents = some && selectedEntities.length ? _muiEnts() : null, prod = ents, both = prod && prod.army.length && prod.work.length;
    const queues = prod ? [[prod.army, false], [prod.work, true]].filter(x => x[0].length) : [];
    _muiShow(E.lines, queues.length > 0 && !mui.pc); _muiShow(E.level, building && MANUAL_STACKING_ENABLED && !mui.pc);
    const nowMs = performance.now(), lines = mui.linesOf !== prod?.seq || nowMs - mui.linesAt > _muiEvery(MUI_COUNT_MS, mui.linesTook);
    if (queues.length && lines && !mui.pc && !mui.slide && !E.lines.querySelector('.down')) { mui.linesAt = nowMs; mui.linesOf = prod.seq; _muiText(E.lines, queues.map(([list, w]) =>
        `<div class="mui-line"><i>${both ? (w ? 'Workers' : 'Fighters') : 'Queue'}</i>${_muiQueueBar(list, w)}<button type="button" class="mui-step" data-w="${w ? 1 : 0}" aria-label="Queue ${mui.qStep} more">+${formatCompactNumber(mui.qStep).replace('.0', '')}</button></div>`).join('')); mui.linesTook = performance.now() - nowMs; }
    if (building && MANUAL_STACKING_ENABLED && !mui.pc && !E.level.querySelector('.count-control')) updatePurchaseMultiplierBars();
    if (mui.pad && !mui.pc && !some && !building && mui.sheet !== 'research' && mui.sheet !== 'detail' && mui.sheet !== 'info') _muiPadClose();
    if (mui.pad) _muiPadRender();
    _muiShow(E.build, building); _muiMark(E.btn.undo, 'none', !mui.strokes.length); _muiShow(E.acts, some); _muiShow(E.chips, some);
    if (!some) { mui.points = false; mui.attackLock = false; mui.more = false; }
    _muiMark(E.acts, 'more', !!mui.more); _muiMark(E.btn.more, 'on', !!mui.more || mui.add || mui.points);
    _muiMark(E.btn.idle, 'none', !idle);
    // (What was kept of an earlier selection goes: an army's arrays are not held by it.)
    if (mui.half && (mui.half.units !== selectedUnits || mui.half.ents !== selectedEntities)) mui.half = null;
    if (mui.orderSel && (mui.orderSel[0] !== selectedUnits || mui.orderSel[1] !== selectedEntities)) mui.orderSel = null;
    // (Picked in the bottom bar: to place, whatever the last one ended with.)
    if (mui.pc && mui.picked !== selectedBuildItem) { mui.picked = selectedBuildItem; if (building && mui.buildTool === 'pan') mui.buildTool = mui.lastTool || 'paint'; }
    if (building) {
        for (const k of ['paint', 'fill', 'pan']) _muiMark(E.btn[k], 'on', mui.panHeld ? k === 'pan' : mui.buildTool === k);
        if (mui.buildTool !== 'pan') mui.lastTool = mui.buildTool;
        const energy = p.energy, st = buildStackCount();
        // (The row is made again only when something in it changed: its pictures are in it as text.)
        const costs = mui.recent.map(x => getBuildMenuEnergyCost(x.key, st)), sig = mui.recent.map((x, i) => x.key + costs[i] + (costs[i] > energy)).join() + selectedBuildItem;
        if (E.recent._sig !== sig && !E.recent.querySelector('.down')) { E.recent._sig = sig; E.recent.innerHTML = mui.recent.map((x, i) => {
            const cost = costs[i];
            return `<button type="button" class="mui-tile${x.key === selectedBuildItem ? ' sel' : ''}${cost > energy ? ' dim' : ''}" data-key="${x.key}" aria-label="${_bbEscape(getBuildingDisplayName(x.key))}"><img src="${_muiThumb(x.key)}" alt=""><b>${formatCompactNumber(cost)}</b><i>${_bbEscape(_muiShort(getBuildingDisplayName(x.key)))}</i></button>`;
        }).join(''); }
        // (Picked from the list: shown, wherever the row was scrolled to.)
        if (mui.recentAt !== selectedBuildItem) { mui.recentAt = selectedBuildItem; const t = E.recent.querySelector('.sel'); if (t) E.recent.scrollLeft = t.offsetLeft - 60; }
    } else if (some) {
        mui.recentAt = null;
        const C = getActiveUnitClasses(true);
        const sig = kinds.slice(0, 14).map(k => k.id + '=' + k.count).join() + kinds.length;
        if (E.chips._sig !== sig && !E.chips.querySelector('.down')) { E.chips._sig = sig; E.chips.innerHTML = kinds.slice(0, 14).map(k => {
            const [kind, key] = k.id.split(':'), name = kind === 'mine' ? 'Mine' : _bbThingLabel(kind, key);
            return `<button type="button" class="mui-chip${kind === 'unit' ? ' unit' : ''}" data-id="${k.id}" aria-label="${_bbEscape(name)}">${kind === 'mine' ? '⛏' : `<img src="${_muiThumb(key)}" alt="">`}<b>${formatCompactNumber(k.count)}</b>${kinds.length === 1 ? `<span>${_bbEscape(name)}</span>` : ''}</button>`;
        }).join(''); }
        _muiShow(E.btn.attack, C.combatCount > 0); if (!C.combatCount) mui.attackLock = false; _muiShow(E.btn.half, selectedUnits.length + selectedEntities.length > 1);
        const own = C.count === 0 && !!ents && ents.own > 0;
        _muiShow(E.btn.salvage, own); if (own) _muiMark(E.btn.salvage, 'on', _muiSalvaging());
        _muiMark(E.btn.addsel, 'on', mui.add); _muiMark(E.btn.attack, 'lock', mui.attackLock); _muiShow(E.btn.stop, C.count > 0); _muiShow(E.btn.hold, C.count > 0);
        _muiShow(E.btn.points, C.count > 0 || (!!ents && ents.order));
        _muiMark(E.btn.points, 'on', mui.points); _muiMark(E.btn.attack, 'on', attackMoveMode); _muiMark(E.btn.info, 'on', mui.sheet === 'info');
    }
    _muiAlertsTick();
    // Control groups: the empty ones only while there is something to save.
    for (const b of E.groups.children) {
        const g = controlGroups[b.dataset.group], us = (g && g.units) || [], es = (g && g.entities) || [], c = us.length + es.length;
        const first = us.find(u => u && !u.dead) || es.find(e => e && !e.dead);
        const st = controlGroupAlertState[b.dataset.group];
        _muiMark(b, 'hit', !!st && st.damageUntil > gameTime);
        _muiMark(b, 'full', c > 0 && !!first); _muiMark(b, 'free', !(c > 0 && first) && some);
        const key = first ? (us.includes(first) ? first.unitType : getEntityStatsCalcType(first)) : '';
        const img = b.children[1];
        if (b._key !== key) { b._key = key; img.hidden = !key; if (key) img.src = _muiThumb(key); }
        _muiText(b.children[2], first ? formatCompactNumber(c) : '');
    }
    if (mui.sheet) _muiRenderSheet();
}

// ---------------------------------------------------------------- the phone

// The screen stays on while a match runs (locked, the page stops and an online match loses the player).
let _muiWake = null, _muiWakeAsked = 0;
function _muiAwake() {
    if (_muiWake || !navigator.wakeLock || document.hidden || performance.now() - _muiWakeAsked < 5000) return;
    _muiWakeAsked = performance.now();
    navigator.wakeLock.request('screen').then(w => { _muiWake = w; w.addEventListener('release', () => { _muiWake = null; }); }, () => { });
}
function _muiSleep() { if (_muiWake) { const w = _muiWake; _muiWake = null; w.release().catch(() => { }); } }
// The gestures, said once on this device.
const MUI_TIP_STORE = 'defence3.touchTip';
function _muiTip() {
    let seen = true;
    try { seen = localStorage.getItem(MUI_TIP_STORE) === '1'; } catch (_) { }
    mui.tipDone = true;
    if (seen) return;
    mui.els.tip.querySelector('.mui-tip-more').innerHTML = mui.pc ? '<b>Tap a tile</b> to build it or see it, <b>hold</b> it to select all of them<br>The rest: \u2699 in the top bar, Controls' : 'Everything else: \u2630 menu, Touch controls';
    mui.els.tip.hidden = false;
}
function _muiTipClose() {
    mui.els.tip.hidden = true;
    try { localStorage.setItem(MUI_TIP_STORE, '1'); } catch (_) { }
}

// ---------------------------------------------------------------- start

// Every finger up: nothing is pressed any more. (A list drawn again or closed under a finger never hears of its release;
// left marked, it would not be drawn again: the lists wait while something in them is pressed.)
const _muiFingers = new Set();
function _muiFingerDown(ev) { _muiFingers.add(ev.pointerId); }
function _muiFingerUp(ev) {
    _muiFingers.delete(ev.pointerId);
    if (_muiFingers.size || !mui.on) return;
    setTimeout(() => {
        if (_muiFingers.size) return;
        for (const el of document.querySelectorAll('#mui .down, #mui-over .down')) el.classList.remove('down');
        if (mui.slide) { mui.slide = null; mui.els.read.hidden = true; }
        if (mui.panHeld || mui.box === 'held') { mui.panHeld = false; if (mui.box === 'held') mui.box = ''; _muiTick(); }
    }, 0);
}
let _muiTouchedAt = -1e9;
function _muiNoteTouch() { _muiTouchedAt = performance.now(); }
function _muiDropEcho(ev) {
    if (!mui.on || !ev.isTrusted || performance.now() - _muiTouchedAt > 1000) return;
    if (ev.target instanceof Element && ev.target.closest('#game-area') && !ev.target.closest('#turn-hud, #turn-card')) { ev.stopImmediatePropagation(); ev.preventDefault(); }
}

// A top bar button held: what it does (a mouse's hover text), and it is not pressed.
function _muiHudHold(hud, signal) {
    let timer = 0, said = null;
    const stop = () => { clearTimeout(timer); timer = 0; };
    hud.addEventListener('pointerdown', ev => {
        stop(); said = null;
        const b = ev.target instanceof Element && ev.target.closest('button'), text = b && (hoverTextOf(b) || b.getAttribute('aria-label'));
        if (text) timer = setTimeout(() => { said = b; _muiBuzz(12); _muiToast(text, 3500); }, 450);
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) hud.addEventListener(type, stop, { signal });
    hud.addEventListener('click', ev => { if (said && said.contains(ev.target)) { ev.stopImmediatePropagation(); ev.preventDefault(); } said = null; }, { capture: true, signal });
    hud.addEventListener('contextmenu', ev => ev.preventDefault(), { signal });
}

// While it is on only: off, nothing of it listens or runs.
function _muiListen() {
    const signal = (mui.off = new AbortController()).signal, area = document.getElementById('game-area');
    for (const [type, fn] of [['touchstart', _muiTouchStart], ['touchmove', _muiTouchMove], ['touchend', _muiTouchEnd], ['touchcancel', _muiTouchEnd]])
        area.addEventListener(type, fn, { passive: false, signal });
    const info = document.getElementById('right-panel');
    // The selection's panel is the desktop's: its buttons act as a finger lands on them. Here a finger landing there may be
    // about to scroll: they get the mouse press that the browser makes of a tap. What kills asks once more.
    info.addEventListener('touchstart', ev => { if (!ev.target.closest('.count-control, .control-group-btn')) ev.stopPropagation(); }, { capture: true, passive: true, signal });
    info.addEventListener('mousedown', ev => {
        const b = ev.target.closest('.info-kill-group-btn'), now = performance.now();
        if (!b) return;
        if (mui.kill && mui.kill.ids === b.dataset.ids && now - mui.kill.at < 3000) { mui.kill = null; return; }
        ev.stopPropagation(); ev.preventDefault();
        mui.kill = { ids: b.dataset.ids, at: now };
        _muiBuzz(12); _muiToast('This kills them: tap again to do it');
    }, { capture: true, signal });
    info.addEventListener('mousedown', () => setTimeout(() => { const b = document.getElementById('unit-state-help-body'); if (b && b.textContent.includes('Press X')) b.textContent = b.textContent.replaceAll('Press X', 'Tap Stop'); }, 0), { signal });
    // The panels at their own places: their sliders and the minimap for a finger too.
    if (mui.pc) {
        for (const id of ['left-panel', 'right-panel', 'hud']) _muiSliders(document.getElementById(id), signal);
        _muiMinimapTouch(document.getElementById('minimap-wrap'), signal);
        mui.seen = new ResizeObserver(_muiViewPlace);
        for (const id of ['game-area', 'bottom-bar', 'left-panel', 'right-panel']) mui.seen.observe(document.getElementById(id));
        window.addEventListener('resize', () => { _muiFit(); _muiTurnShow(); }, { signal });
        // (Full screen: on its side, where the browser can.)
        document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) _muiLandscape(); }, { signal });
        document.getElementById('lobby-buttons').addEventListener('click', () => { if (_muiUpright()) _muiTurn(); }, { signal });
        document.getElementById('ui-zoom').addEventListener('input', _muiFit, { signal });
        _muiFit();
    }
    if (mui.pc) _muiHudHold(document.getElementById('hud'), signal);
    document.getElementById('setting-touch-layout').addEventListener('change', ev => setMobileUiLayout(ev.target.value), { signal });
    // (iOS zooms the page by a pinch over the panels, whatever the viewport says.)
    document.addEventListener('gesturestart', ev => ev.preventDefault(), { passive: false, signal });
    window.addEventListener('pointerdown', _muiFingerDown, { capture: true, signal });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, _muiFingerUp, { capture: true, signal });
    // The mouse events a browser makes of a tap, after it: a sheet that closed at the tap would let them through to the game
    // view under it (the kind just picked was deselected again). The touches above have done all there is to do there.
    window.addEventListener('touchstart', _muiNoteTouch, { capture: true, passive: true, signal });
    window.addEventListener('touchend', _muiNoteTouch, { capture: true, passive: true, signal });
    for (const type of ['mousedown', 'mouseup', 'mousemove', 'click', 'dblclick']) window.addEventListener(type, _muiDropEcho, { capture: true, signal });
    document.addEventListener('visibilitychange', () => { _muiT.pts.clear(); _muiTouchReset(); mui.panHeld = false; if (mui.box === 'held') mui.box = ''; }, { signal });
    // (The gear: the settings.)
    document.getElementById('btn-help').addEventListener('click', () => { setHelpTab('settings'); }, { signal });
    mui.timer = setInterval(() => { if (!document.hidden) _muiTick(); }, MUI_REFRESH_MS);
    // A selection the dead have left is a new array (hud.js selectionCompactDead, selectionStructCompact), the same
    // selection: its points and its other half go on.
    const was = infoPackSelectionCompacted;
    infoPackSelectionCompacted = (a, b) => {
        was(a, b);
        for (const o of [mui.half, mui.salvage]) if (o) { if (o.units === a) o.units = b; if (o.ents === a) o.ents = b; }
        if (mui.orderSel) for (const i of [0, 1]) if (mui.orderSel[i] === a) mui.orderSel[i] = b;
    };
    mui.compacted = was;
}
function _muiUnlisten() {
    if (mui.off) mui.off.abort();
    if (mui.seen) { mui.seen.disconnect(); mui.seen = null; }
    clearInterval(mui.timer);
    if (mui.compacted) infoPackSelectionCompacted = mui.compacted;
    mui.off = mui.compacted = null; mui.timer = 0; _muiFingers.clear();
}

Object.assign(globalThis, { mobileUiOn, mobileUiFullMap, mobileUiCenterShift, mobileUiPanelSize, mobileUiPanelDrag, mobileUiPanels, mobileUiPanelsDefault, mobileUiTileHeld, setMobileUiMode, mobileNotePlaced, mobileUiApply: () => _muiApply() });
