"use strict";

// The player's screen layout: the panels' sizes (main.js initPanelResizers), the bottom bar's tiles (bottom_bar.js)
// and the research menus' tiles (info_research_static.js), each kept in localStorage. A panel's edge or a tile is
// dragged at any time, unless its lock (#btn-locks in the top bar lists them) is on: #btn-layout-lock for the panels and the research menus'
// tiles, #btn-tiles-lock for the bottom bar's tiles. The settings have the default layout.

const LAYOUT_LOCK_STORE = 'defence3.layoutLocked';
const TILES_LOCK_STORE = 'defence3.tilesLocked';
const LAYOUT_DRAG_PX = 12;      // (a press on a tile that slid less is a click)
let layoutLocked = false, tilesLocked = false;
let _layoutNoticeAt = -Infinity;
let _matchWindowsReady = false; // (the page's, once set up: not the sim worker's)
perMatch(() => { closeMatchWindows(); });
// What belongs to playing a match, closed at its end, at a defeat and when it is left: the research popup stayed open
// over the result, the main menu and the next match.
function closeMatchWindows() {
    if (!_matchWindowsReady) return;
    locksMenuOpen(false);
    setResearchPopupOpen(false);
    setResearchStatMatrixPopupOpen(false);
    setUnitStateHelpPopupOpen(false);
    document.getElementById('game-area').classList.remove('attack-move');
    document.getElementById('btn-resign').title = 'Resign';
}

function _layoutDefault() {
    panelSizesSet({});
    bottomBarLayoutDefault();
    researchLayoutSet({});
    if (typeof mobileUiPanelsDefault === 'function') mobileUiPanelsDefault();
}

// The lock button opens a list under it: each lock and its state, a press on one turns it.
function setLayoutLocked(on) {
    layoutLocked = !!on;
    try { localStorage.setItem(LAYOUT_LOCK_STORE, layoutLocked ? '1' : '0'); } catch (_) { }
    document.body.classList.toggle('layout-locked', layoutLocked);
    _locksShow();
    for (const h of document.querySelectorAll('.panel-resizer')) h.title = layoutEdgeTitle();
}
// The bottom bar's tiles. (Locked, a finger on them scrolls a bar with more rows than it shows; unlocked, it drags them
// any way: mobile_ui.css.)
function setTilesLocked(on, keep = true) {
    tilesLocked = !!on;
    if (keep) try { localStorage.setItem(TILES_LOCK_STORE, tilesLocked ? '1' : '0'); } catch (_) { }
    document.body.classList.toggle('tiles-locked', tilesLocked);
    _locksShow();
}
function _locksShow() {
    const b = document.getElementById('btn-locks');
    if (!b) return;
    b.textContent = layoutLocked && tilesLocked ? '\u{1F512}' : '\u{1F513}';
    b.title = `Layout locks: panels ${layoutLocked ? 'locked' : 'unlocked'}, bottom bar ${tilesLocked ? 'locked' : 'unlocked'}. Click to change them`;
    for (const [id, on] of [['btn-layout-lock', layoutLocked], ['btn-tiles-lock', tilesLocked]]) {
        const row = document.getElementById(id);
        row.setAttribute('aria-checked', String(on));
        row.querySelector('.lock-state').textContent = on ? '\u{1F512} Locked' : '\u{1F513} Unlocked';
    }
}
function locksMenuOpen(on) {
    const b = document.getElementById('btn-locks'), m = document.getElementById('locks-menu');
    if (!b || !m || m.hidden === !on) return;
    m.hidden = !on;
    b.setAttribute('aria-expanded', String(on));
    const f = on ? 'addEventListener' : 'removeEventListener';
    document[f]('pointerdown', _locksOutside, true);
    window[f]('keydown', _locksKey, true);
    window[f]('resize', _locksClose);
    if (!on) return;
    const r = b.getBoundingClientRect();
    m.style.top = r.bottom + 4 + 'px';
    m.style.left = Math.max(4, Math.min(window.innerWidth - m.offsetWidth - 4, r.left + r.width / 2 - m.offsetWidth / 2)) + 'px';
}
function _locksClose() { locksMenuOpen(false); }
function _locksOutside(ev) { if (!(ev.target instanceof Element && ev.target.closest('#locks-menu, #btn-locks'))) _locksClose(); }
function _locksKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); _locksClose(); } }
// (Hover text: with Ctrl or Shift held, hover_text.js.)
function layoutEdgeTitle() {
    return layoutLocked ? 'Layout locked: \u{1F512} in the top bar unlocks it' : 'Drag to resize \u00b7 double click: default size \u00b7 \u{1F513} in the top bar locks it';
}
// Before anything of it is changed: whether it may be. Locked, it says where that is changed (not more than once in a
// few seconds).
function layoutMayChange() {
    if (!layoutLocked) return true;
    _layoutLockedNotice('Layout locked: \u{1F512} in the top bar unlocks it.');
    return false;
}
function tilesMayMove() {
    if (!tilesLocked) return true;
    _layoutLockedNotice('Bottom bar locked: \u{1F512} in the top bar unlocks its tiles.');
    return false;
}
function _layoutLockedNotice(text) {
    const now = performance.now();
    if (now - _layoutNoticeAt >= 6000) { _layoutNoticeAt = now; uiNotice(text); }
}

// A short line at the top of the game view, gone after a few seconds.
let _uiNoticeEl = null, _uiNoticeTimer = 0;
function uiNotice(text, ms = 3500) {
    if (typeof mobileUiOn === 'function' && mobileUiOn() && typeof _muiToast === 'function') { _muiToast(text); return; }
    if (!_uiNoticeEl) {
        _uiNoticeEl = document.createElement('div');
        _uiNoticeEl.id = 'ui-notice';
        _uiNoticeEl.setAttribute('role', 'status');
        document.body.appendChild(_uiNoticeEl);
    }
    _uiNoticeEl.textContent = text;
    _uiNoticeEl.hidden = false;
    clearTimeout(_uiNoticeTimer);
    _uiNoticeTimer = setTimeout(() => { _uiNoticeEl.hidden = true; }, ms);
}

// A button whose press cannot be taken back (kill): the first press asks (its text and colour, a few seconds or until
// the pointer leaves it), the second does it. Returns whether to do it. (The touch interface asks itself.)
function pressAsksTwice(btn, askText) {
    if (typeof mobileUiOn === 'function' && mobileUiOn()) return true;
    const now = performance.now(), A = btn._ask;
    if (A) {
        // (A double click's second press is not an answer.)
        if (now - A.at < 250) return false;
        A.end();
        return true;
    }
    const text = btn.textContent;
    const end = () => { clearTimeout(btn._ask.timer); btn._ask = null; btn.classList.remove('press-ask'); btn.textContent = text; btn.removeEventListener('pointerleave', end); };
    btn._ask = { at: now, end, timer: setTimeout(end, 3000) };
    btn.classList.add('press-ask');
    btn.textContent = askText;
    btn.addEventListener('pointerleave', end);
    return false;
}

function initLayoutEdit() {
    _matchWindowsReady = true;
    let on = false;
    try { on = localStorage.getItem(LAYOUT_LOCK_STORE) === '1'; } catch (_) { }
    setLayoutLocked(on);
    // (Never set: as the layout's lock, which was the tiles' too; on a touch screen locked, a slide there scrolls the bar.)
    let tiles = null;
    try { tiles = localStorage.getItem(TILES_LOCK_STORE); } catch (_) { }
    setTilesLocked(tiles === null ? on || (typeof touchUi !== 'undefined' && touchUi.wanted()) : tiles === '1', false);
    const b = document.getElementById('btn-locks'), def = document.getElementById('btn-layout-default');
    if (b) {
        b.addEventListener('click', () => { b.blur(); locksMenuOpen(document.getElementById('locks-menu').hidden); });
        const p = document.getElementById('btn-layout-lock'), t = document.getElementById('btn-tiles-lock');
        p.addEventListener('click', () => { p.blur(); setLayoutLocked(!layoutLocked); });
        t.addEventListener('click', () => { t.blur(); setTilesLocked(!tilesLocked); });
    }
    // (Pressed there on purpose: locked too.)
    if (def) def.addEventListener('click', () => { _layoutDefault(); uiNotice('Default layout.'); });
}

// ---------------------------------------------------------------- tiles in a grid
// Things at the cells they want (want: [column, row] by index) in a grid of C columns and R rows: there when that cell
// is in the grid and free, else at the free cell nearest to it (those that wanted higher rows first).
function gridPlaceTiles(ids, want, C, R) {
    const cell = new Map(), taken = new Set(), left = [];
    ids.forEach((id, k) => {
        const [c, r] = want[k], i = r * C + c;
        if (c < C && r < R && !taken.has(i)) { taken.add(i); cell.set(id, i); } else left.push(k);
    });
    left.sort((x, y) => want[x][1] - want[y][1] || want[x][0] - want[y][0] || x - y);
    for (const k of left) {
        const c = Math.min(want[k][0], C - 1), r = Math.min(want[k][1], R - 1);
        let best = -1, bd = Infinity;
        for (let i = 0; i < R * C; i++) {
            if (taken.has(i)) continue;
            const dc = i % C - c, dr = Math.floor(i / C) - r, d = dc * dc + dr * dr;
            if (d < bd) { bd = d; best = i; }
        }
        taken.add(best); cell.set(ids[k], best);
    }
    return cell;
}
function gridCellSaved(p) {
    return Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]) && p[0] >= 0 && p[1] >= 0 && p[1] < 256 && p[0] < 4096;
}
// After a drop (cell: the tiles as they are now): the tiles moved saved at their cells in S, and so is any never saved
// or whose saved cell another has now (it gave that cell up). The rest keep their saved cells (a tile moved aside by a
// narrower grid comes back when it grows).
function gridSaveTiles(S, cell, C, moved) {
    const holder = new Map();
    for (const [id, i] of cell) holder.set(i, id);
    for (const [id, i] of cell) {
        const p = S[id], ok = gridCellSaved(p);
        const lost = ok && p[0] < C && holder.has(p[1] * C + p[0]) && holder.get(p[1] * C + p[0]) !== id;
        if (moved.includes(id) || !ok || lost) S[id] = [i % C, Math.floor(i / C)];
    }
}
// A tile dropped on a cell: moved there (a free one) or swapped with the one there. Returns the tiles moved.
function gridDropTile(cell, id, to) {
    const from = cell.get(id);
    if (!(to >= 0) || from === undefined || to === from) return null;
    const moved = [id];
    for (const [o, i] of cell) if (i === to) { cell.set(o, from); moved.push(o); break; }
    cell.set(id, to);
    return moved;
}
// A tile pressed in a grid (G: w, h, gap, cols, rows): its copy follows the pointer, the cell under it is marked.
// onStart() as it begins to move: G, or null where nothing may be moved. onDrop(cell) at the release over a cell, then
// onEnd() however a drag ended: Esc, the right button, or let go beside the grid: no drop.
function gridDragTile(ev, src, grid, onStart, onDrop, onEnd) {
    const x0 = ev.clientX, y0 = ev.clientY, pid = ev.pointerId;
    let G = null, ghost = null, mark = null, rect = null, box = null, z = 1, at = -1;
    const end = () => {
        for (const [t, f] of on) window.removeEventListener(t, f, t !== 'blur');
        document.body.classList.remove('bb-dragging');
        src.classList.remove('bb-src-dim');
        if (ghost) ghost.remove();
        if (mark) mark.remove();
        if (ghost) onEnd();
    };
    const move = e => {
        if (e.pointerId !== pid) return;
        if (!ghost) {
            if (Math.hypot(e.clientX - x0, e.clientY - y0) < LAYOUT_DRAG_PX) return;
            G = onStart();
            if (!G) { end(); return; }
            rect = src.getBoundingClientRect(); box = grid.getBoundingClientRect();
            z = box.width / Math.max(1, grid.offsetWidth);
            ghost = src.cloneNode(true);
            ghost.classList.add('bb-ghost'); ghost.removeAttribute('title');
            ghost.style.cssText = `left:0;top:0;width:${rect.width}px;height:${rect.height}px`;
            document.body.appendChild(ghost);
            document.body.classList.add('bb-dragging');
            src.classList.add('bb-src-dim');
        }
        e.preventDefault();
        ghost.style.transform = `translate(${rect.left + e.clientX - x0}px, ${rect.top + e.clientY - y0}px) scale(1.08)`;
        const c = Math.floor((e.clientX - box.left) / ((G.w + G.gap) * z)), r = Math.floor((e.clientY - box.top) / ((G.h + G.gap) * z));
        at = c >= 0 && c < G.cols && r >= 0 && r < G.rows ? r * G.cols + c : -1;
        ghost.classList.toggle('bb-ghost-cancel', at < 0);
        if (at < 0) { if (mark) { mark.remove(); mark = null; } return; }
        if (!mark) { mark = document.createElement('div'); mark.className = 'bb-drop-mark'; grid.appendChild(mark); }
        mark.style.gridArea = `${r + 1} / ${c + 1}`;
    };
    const up = e => {
        if (e.pointerId !== pid) return;
        if (ghost) e.preventDefault();
        if (ghost && at >= 0) onDrop(at);
        end();
    };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } };
    const down = e => { if (e.button === 2) { e.preventDefault(); e.stopPropagation(); end(); } };
    const on = [['pointermove', move], ['pointerup', up], ['pointercancel', end], ['blur', end], ['keydown', key], ['mousedown', down]];
    // (blur: the window's own, not an element's.)
    for (const [t, f] of on) window.addEventListener(t, f, t !== 'blur');
}
