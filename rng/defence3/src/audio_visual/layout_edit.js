"use strict";

// The player's screen layout: the panels' sizes (main.js initPanelResizers), the bottom bar's tiles (bottom_bar.js)
// and the research menus' tiles (info_research_static.js), each kept in localStorage. A panel's edge or a tile is
// dragged at any time; let go, the change is shown and the player asked whether to keep it (so that a slip of the hand
// changes nothing): Decline, Always decline, Allow, Always allow. After "Always decline" nothing can be dragged until
// the settings' "Layout changes" says otherwise; there too: the default layout.

const LAYOUT_CHANGE_STORE = 'defence3.layoutChanges';
const LAYOUT_DRAG_PX = 12;      // (a press on a tile that slid less is a click)
let layoutChanges = 'ask';      // 'ask' | 'allow' | 'decline'
let _layoutBefore = null;       // the layout before the change asked about (Decline)
let _layoutAskEl = null;
let _layoutNoticeAt = -Infinity;
let _matchWindowsReady = false; // (the page's, once set up: not the sim worker's)
perMatch(() => { closeMatchWindows(); });
// What belongs to playing a match, closed at its end, at a defeat and when it is left: the research popup stayed open
// over the result, the main menu and the next match.
function closeMatchWindows() {
    if (!_matchWindowsReady) return;
    setResearchPopupOpen(false);
    setResearchStatMatrixPopupOpen(false);
    setUnitStateHelpPopupOpen(false);
    document.getElementById('game-area').classList.remove('attack-move');
    document.getElementById('btn-resign').title = 'Resign';
}

function _layoutTake() {
    return JSON.parse(JSON.stringify({ sizes: panelSizes, bar: bb.saved || {}, research: researchLayoutSaved() }));
}
function _layoutPut(L) {
    panelSizesSet(L.sizes);
    bottomBarLayoutSet(L.bar);
    researchLayoutSet(L.research);
}

function layoutChangesSet(mode) {
    layoutChanges = mode === 'allow' || mode === 'decline' ? mode : 'ask';
    try { localStorage.setItem(LAYOUT_CHANGE_STORE, layoutChanges); } catch (_) { }
    document.body.classList.toggle('layout-locked', layoutChanges === 'decline');
    const el = document.getElementById('setting-layout-changes');
    if (el) el.value = layoutChanges;
}
const layoutAskOpen = () => !!_layoutAskEl && !_layoutAskEl.hidden;
// Before anything of it is changed. Returns whether it may be.
function layoutChangeBegin() {
    if (layoutChanges === 'decline') { _layoutLockedNotice(); return false; }
    // (Another change while the last is asked about: one question for both.)
    if (layoutChanges === 'ask' && !layoutAskOpen()) _layoutBefore = _layoutTake();
    return true;
}
// After it: asked about, unless nothing is different.
function layoutChangeEnd() {
    if (layoutChanges !== 'ask' || !_layoutBefore) return;
    _layoutAskShow(JSON.stringify(_layoutTake()) !== JSON.stringify(_layoutBefore));
}
function _layoutAskShow(on) {
    if (on && !_layoutAskEl) {
        const el = _layoutAskEl = document.createElement('div');
        el.id = 'layout-ask'; el.hidden = true;
        el.setAttribute('role', 'alertdialog');
        el.setAttribute('aria-label', 'Keep the layout change?');
        el.innerHTML = '<b>Keep this layout change?</b><div>'
            + '<button type="button" data-la="no" title="Back to how it was (Esc)">Decline</button>'
            + '<button type="button" data-la="never" title="Back to how it was, and locked: Settings > Layout changes unlocks it">Always decline</button>'
            + '<button type="button" class="la-yes" data-la="yes">Allow</button>'
            + '<button type="button" class="la-yes" data-la="always" title="Kept, and not asked again">Always allow</button></div>';
        el.addEventListener('click', ev => {
            const b = ev.target instanceof Element && ev.target.closest('[data-la]');
            if (b) { b.blur(); layoutAnswer(b.dataset.la); }
        });
        document.body.appendChild(el);
    }
    if (!_layoutAskEl || _layoutAskEl.hidden === !on) return;
    _layoutAskEl.hidden = !on;
    // (Left unanswered with the page: as it was.)
    if (on) window.addEventListener('pagehide', _layoutLeft); else { window.removeEventListener('pagehide', _layoutLeft); _layoutBefore = null; }
}
function _layoutLeft() { layoutAnswer('no'); }
// Returns whether there was a question.
function layoutAnswer(a) {
    if (!layoutAskOpen()) return false;
    const before = _layoutBefore;
    _layoutAskShow(false);
    if (a === 'no' || a === 'never') _layoutPut(before);
    if (a === 'never') { layoutChangesSet('decline'); uiNotice('Layout locked. Settings > Layout changes unlocks it.', 5000); }
    if (a === 'always') layoutChangesSet('allow');
    return true;
}

// A drag while it is locked: where that is changed (not more than once in a few seconds).
function _layoutLockedNotice() {
    const now = performance.now();
    if (now - _layoutNoticeAt < 6000) return;
    _layoutNoticeAt = now;
    uiNotice('The layout is locked. Settings > Layout changes unlocks it.');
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
    let mode = null;
    try { mode = localStorage.getItem(LAYOUT_CHANGE_STORE); } catch (_) { }
    layoutChangesSet(mode);
    const sel = document.getElementById('setting-layout-changes'), def = document.getElementById('btn-layout-default');
    if (sel) sel.addEventListener('change', () => layoutChangesSet(sel.value));
    // (Pressed there on purpose: not asked about.)
    if (def) def.addEventListener('click', () => { _layoutAskShow(false); _layoutPut({ sizes: {}, bar: {}, research: {} }); uiNotice('Default layout.'); });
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
