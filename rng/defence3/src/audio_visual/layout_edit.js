"use strict";

// The player's screen layout: the panels' sizes (main.js initPanelResizers), the bottom bar's tiles (bottom_bar.js)
// and the research menus' tiles (info_research_static.js), each kept in localStorage. All of it is locked while
// playing, so that no press can move it by accident: it is dragged only in the layout mode (F2, or the settings'
// "Edit layout"), which ends with F2, Esc or Done. The match goes on meanwhile. Outside the mode nothing here runs.

let layoutEditOn = false;
let _layoutEditBefore = null;   // the layout when the mode began (Undo)
let _layoutEditBar = null;
let _layoutNoticeAt = -Infinity;
let _matchWindowsReady = false; // (the page's, once set up: not the sim worker's)
perMatch(() => { closeMatchWindows(); });
// What belongs to playing a match, closed at its end, at a defeat and when it is left: the research popup stayed open
// over the result, the main menu and the next match.
function closeMatchWindows() {
    if (!_matchWindowsReady) return;
    if (layoutEditOn) setLayoutEdit(false);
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

function setLayoutEdit(on) {
    on = !!on;
    if (on === layoutEditOn) return;
    if (on && (!gameStarted || (typeof mobileUiOn === 'function' && mobileUiOn()))) return;
    layoutEditOn = on;
    document.body.classList.toggle('layout-edit', on);
    _layoutEditBefore = on ? _layoutTake() : null;
    if (on && !_layoutEditBar) {
        const el = _layoutEditBar = document.createElement('div');
        el.id = 'layout-edit-bar';
        el.setAttribute('role', 'toolbar');
        el.setAttribute('aria-label', 'Edit layout');
        el.innerHTML = '<div class="le-text"><b>Editing the layout.</b> Drag the panel edges and the tiles of the bottom bar '
            + 'and the research menus. Double click an edge to reset it.</div>'
            + '<button type="button" data-le="undo" title="Back to the layout before this edit">Undo changes</button>'
            + '<button type="button" data-le="default" title="Default panel sizes and tile places (Undo changes brings yours back)">Defaults</button>'
            + '<button type="button" class="le-done" data-le="done" title="F2 or Esc">Done</button>';
        el.addEventListener('click', ev => {
            const b = ev.target instanceof Element && ev.target.closest('[data-le]');
            if (!b) return;
            b.blur();
            if (b.dataset.le === 'done') setLayoutEdit(false);
            else _layoutPut(b.dataset.le === 'undo' ? JSON.parse(JSON.stringify(_layoutEditBefore)) : { sizes: {}, bar: {}, research: {} });
        });
        document.body.appendChild(el);
    }
    if (_layoutEditBar) _layoutEditBar.hidden = !on;
    researchLayoutRefresh();
}

// A tile dragged in play: where the layout is changed (not more than once in a few seconds).
function layoutLockedNotice() {
    const now = performance.now();
    if (now - _layoutNoticeAt < 6000) return;
    _layoutNoticeAt = now;
    uiNotice('The layout is locked. F2 (or Settings > Edit layout) unlocks it to move tiles and panel edges.');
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
    window.addEventListener('keydown', ev => {
        if (ev.key !== 'F2' || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || !gameStarted) return;
        ev.preventDefault();
        setLayoutEdit(!layoutEditOn);
    });
    const b = document.getElementById('btn-edit-layout');
    if (b) b.addEventListener('click', () => {
        if (!gameStarted) { uiNotice('Start a match first: the layout is edited in it (F2).'); return; }
        setHelpPopupOpen(false);
        setLayoutEdit(true);
    });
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
// onDrop(cell) at the release over a cell; onClick for a press that did not move; Esc or the right button: nothing.
function gridDragTile(ev, src, grid, G, onDrop, onClick) {
    const x0 = ev.clientX, y0 = ev.clientY, pid = ev.pointerId;
    let ghost = null, mark = null, rect = null, box = null, z = 1, at = -1;
    const end = () => {
        for (const [t, f] of on) window.removeEventListener(t, f, t !== 'blur');
        document.body.classList.remove('bb-dragging');
        src.classList.remove('bb-src-dim');
        if (ghost) ghost.remove();
        if (mark) mark.remove();
    };
    const move = e => {
        if (e.pointerId !== pid) return;
        if (!ghost) {
            if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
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
        e.preventDefault();
        const dragged = !!ghost, to = at;
        end();
        if (!dragged) onClick(e); else if (to >= 0) onDrop(to);
    };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } };
    const down = e => { if (e.button === 2) { e.preventDefault(); e.stopPropagation(); end(); } };
    const on = [['pointermove', move], ['pointerup', up], ['pointercancel', end], ['blur', end], ['keydown', key], ['mousedown', down]];
    // (blur: the window's own, not an element's.)
    for (const [t, f] of on) window.addEventListener(t, f, t !== 'blur');
}
