"use strict";

// ============================================================
// MAP EDITOR (experimental; the main menu's)
// ============================================================
// Draws a map (custom_map.js: floor, void, energy and star mines, starts) on a canvas of a pixel a tile, seen through
// a zoom. Saved by name in this browser it is one of the menu's map types; a file takes it to another. A new one
// starts blank or from the game's own map types. Only on the menu: nothing of it is there in a match.
const _med = {
    w: 64, h: 64, tiles: null, spawns: [], name: '', tool: 1, size: 3, mirror: '', undo: [], redo: [], dirty: false,
    zoom: 1, x: 0, y: 0, cv: null, ctx: null, pic: null, image: null, px: null, stroke: null, hover: null, pointers: new Map(), frame: 0, ready: false
};
// (Tools: the first four are the tiles by their numbers in a drawn map.)
const MED_TOOLS = [['Floor', '1'], ['Void', '2'], ['Energy mine', '3'], ['★ mine', '4'], ['Start', '5'], ['Fill', '6']];
const MED_START = 4, MED_FILL = 5;
const MED_COLORS = [0xff3b3732, 0xff120d0a, 0xff2fc4ff, 0xffe9e0d2]; // (ABGR)
const MED_SIDES = [16, 32, 64, 128, 256];

function _medBuild() {
    const el = _menuEl('map-editor'), side = id => `<select id="${id}">${MED_SIDES.map(v => `<option${v === 64 ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
    el.innerHTML = `<div class="med-bar">
<b id="med-title">Map Editor</b>
<div class="med-group" role="radiogroup" aria-label="Tool">${MED_TOOLS.map(([t, k], i) => `<button type="button" role="radio" data-tool="${i}" title="${t} (${k})">${i < 4 ? `<i style="background:#${[MED_COLORS[i] & 255, MED_COLORS[i] >> 8 & 255, MED_COLORS[i] >> 16 & 255].map(v => v.toString(16).padStart(2, '0')).join('')}"></i>` : ''}${t}</button>`).join('')}</div>
<label title="[ and ] or Shift + mouse wheel">Brush <input id="med-size" type="range" min="1" max="21" step="1" value="3"><output id="med-size-out">3</output></label>
<label title="What is drawn on one side is drawn on the other: a fair map">Mirror <select id="med-mirror"><option value="">Off</option><option value="x">Left and right</option><option value="y">Top and bottom</option><option value="xy">Both</option><option value="r">Turned half round</option></select></label>
<div class="med-group"><button type="button" data-med="undo" title="Ctrl + Z">Undo</button><button type="button" data-med="redo" title="Ctrl + Y">Redo</button><button type="button" data-med="fit" title="The whole map (0)">Fit</button></div>
<button type="button" data-med="close" class="med-close">Close</button></div>
<div class="med-main"><div class="med-side">
<h4>New</h4><div class="med-row">${side('med-w')}<span>×</span>${side('med-h')}</div>
<div class="med-row"><select id="med-from" aria-label="Start from"><option value="">Blank</option>${Object.entries(BAN_MAP_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button type="button" data-med="new" title="Void and mine density as in the menu; another one every time">Make</button></div>
<h4>Saved maps</h4><div class="med-row"><select id="med-saved" aria-label="Saved maps"></select></div><div class="med-row"><button type="button" data-med="open">Open</button><button type="button" data-med="delete">Delete</button></div>
<h4>This map</h4><div class="med-row"><input id="med-name" type="text" maxlength="32" placeholder="Name" aria-label="Name of the map" autocomplete="off"></div>
<div class="med-row"><button type="button" data-med="save" class="med-main-btn">Save</button><button type="button" data-med="use" title="Save it and choose it as the map type">Save and use</button></div>
<div class="med-row"><button type="button" data-med="export">Export file</button><button type="button" data-med="import">Import file</button><input id="med-file" type="file" accept="application/json,.json" hidden></div>
<div id="med-state" role="status"></div>
<p class="med-help">Left button draws, right button puts floor back. Middle button or Space and drag: move. Wheel: zoom. Touch: one finger draws, two move and zoom.</p>
</div><canvas id="med-canvas" tabindex="0" aria-label="The map"></canvas></div>`;
    const M = _med;
    M.cv = _menuEl('med-canvas'); M.ctx = M.cv.getContext('2d'); M.pic = document.createElement('canvas');
    el.addEventListener('click', ev => {
        const t = ev.target.closest('[data-tool]'), b = ev.target.closest('[data-med]');
        if (t) _medTool(Number(t.dataset.tool));
        else if (b) _MED_DO[b.dataset.med]();
    });
    _menuEl('med-size').addEventListener('input', ev => _medSize(Number(ev.target.value)));
    _menuEl('med-mirror').addEventListener('change', ev => { M.mirror = ev.target.value; ev.target.blur(); _medDraw(); });
    _menuEl('med-file').addEventListener('change', async ev => {
        const f = ev.target.files[0];
        if (!f) return;
        try { const map = normalizeCustomMap(JSON.parse(await f.text())); if (!map) throw new Error('not a map of this game'); if (_medLeave()) _medLoad(map); }
        catch (err) { showUiBanner('The map could not be read: ' + err.message, 'error', 4000); }
    });
    M.cv.addEventListener('contextmenu', ev => ev.preventDefault());
    M.cv.addEventListener('pointerdown', _medDown); M.cv.addEventListener('pointermove', _medMove);
    M.cv.addEventListener('pointerup', _medUp); M.cv.addEventListener('pointercancel', _medUp);
    M.cv.addEventListener('pointerleave', () => { M.hover = null; _medDraw(); });
    M.cv.addEventListener('wheel', ev => {
        ev.preventDefault();
        if (ev.shiftKey) { _medSize(M.size + (ev.deltaY + ev.deltaX < 0 ? 1 : -1)); return; }
        const p = _medPoint(ev); _medZoom(ev.deltaY < 0 ? 1.2 : 1 / 1.2, p.x, p.y);
    }, { passive: false });
    el.addEventListener('keydown', _medKey);
    el.addEventListener('keyup', ev => { if (ev.code === 'Space') M.space = false; });
    el.addEventListener('close', () => { M.stroke = null; M.pointers.clear(); M.space = false; });
    new ResizeObserver(() => { if (el.open) _medFit(); }).observe(M.cv);
    M.ready = true;
    _medNew(64, 64, '');
}
function openMapEditor() {
    const el = _menuEl('map-editor'), chosen = menuCustomMap();
    if (!_med.ready) _medBuild();
    el.showModal();
    _medSavedFill();
    // (The chosen map to go on with, unless one is being drawn.)
    if (chosen && !_med.dirty && _med.name !== chosen.name) _medLoad(chosen);
    _medTool(_med.tool); _medFit(); _med.cv.focus();
}
const _MED_DO = {
    undo: () => _medUndo(_med.undo, _med.redo), redo: () => _medUndo(_med.redo, _med.undo), fit: () => _medFit(),
    // (What is being drawn stays for the next time it opens.)
    close: () => _menuEl('map-editor').close(),
    new: () => { if (_medLeave()) _medNew(Number(_menuEl('med-w').value), Number(_menuEl('med-h').value), _menuEl('med-from').value); },
    open: () => { const m = customMapsSaved().get(_menuEl('med-saved').value); if (m && _medLeave()) _medLoad(m); },
    delete: () => { const n = _menuEl('med-saved').value; if (n && confirm(`Delete the map "${n}"?`)) { customMapDelete(n); _medSavedFill(); _menuMapsFill(); menuChanged(true); } },
    save: () => _medSave(), use: () => { if (_medSave()) { _menuEl('cfg-map-type').value = 'custom:' + _med.name; menuChanged(true); _menuEl('map-editor').close(); } },
    export: () => { const m = _medMap(); if (m) downloadJsonExport(new Blob([JSON.stringify(m)], { type: 'application/json' }), 'defence3-map-' + m.name.replace(/[^\w-]+/g, '-'), false); },
    import: () => { const f = _menuEl('med-file'); f.value = ''; f.click(); }
};
const _medLeave = () => !_med.dirty || confirm('The map drawn here is not saved. Leave it?');

// ---- maps in and out ----
function _medSet(w, h, tiles, spawns, name) {
    const M = _med;
    M.w = w; M.h = h; M.tiles = tiles; M.spawns = spawns; M.name = name; M.undo = []; M.redo = []; M.dirty = false;
    M.pic.width = w; M.pic.height = h; M.image = M.pic.getContext('2d').createImageData(w, h); M.px = new Uint32Array(M.image.data.buffer);
    _menuEl('med-name').value = name; _menuEl('med-w').value = String(w); _menuEl('med-h').value = String(h);
    _medPaintAll(); _medState(); _medFit();
}
function _medLoad(map) { _medSet(map.w, map.h, customMapDecode(map.cells, map.w * map.h), map.spawns.map(s => s.slice()), map.name); }
// Blank, or one of the game's map types with the menu's void and mines: made by the match's own generator, on this page's
// (idle) world, whose size and type are the menu's again after.
function _medNew(w, h, type) {
    const n = w * h, tiles = new Uint8Array(n), spawns = [];
    if (type) {
        const was = [GRID_W, GRID_H, MAP_TYPE, VOID_DENSITY, RESOURCE_MINE_DENSITY, GOLD_MINE_COUNT, ASTAR_MINE_COUNT, rng];
        try {
            GRID_W = w; GRID_H = h; WORLD_W = w * TILE; WORLD_H = h * TILE; MAP_TYPE = type;
            VOID_DENSITY = normalizeVoidDensity(_menuNum('cfg-void-density', 40));
            const mines = Math.floor(n * normalizeResourceMineDensity(_menuNum('cfg-mine-density', 30)) / 200);
            GOLD_MINE_COUNT = ASTAR_MINE_COUNT = mines;
            resetWorldState();
            rng = mulberry32(Math.floor(Math.random() * 2147483647));
            generateVoid(2); generateAreas(); _popBudgetApply(2);
            let sp = pickPlayerSpawns(2);
            generateResourceMinesMixed(sp);
            sp = settleSpawnsNearResources(sp);
            for (let t = 0; t < n; t++) if (cellType[t] === TYPE_VOID) tiles[t] = CUSTOM_VOID;
            for (const m of goldMines) tiles[m.gy * w + m.gx] = CUSTOM_ENERGY;
            for (const m of astarMines) tiles[m.gy * w + m.gx] = CUSTOM_STAR;
            for (const s of sp) spawns.push([s.gx, s.gy]);
        } finally {
            [GRID_W, GRID_H, MAP_TYPE, VOID_DENSITY, RESOURCE_MINE_DENSITY, GOLD_MINE_COUNT, ASTAR_MINE_COUNT, rng] = was;
            WORLD_W = GRID_W * TILE; WORLD_H = GRID_H * TILE;
            resetWorldState();
        }
    } else spawns.push([Math.floor(w / 8), Math.floor(h / 8)], [w - 1 - Math.floor(w / 8), h - 1 - Math.floor(h / 8)]);
    _medSet(w, h, tiles, spawns, '');
}
// (The map as it is saved: null, and why, when it cannot be played.)
function _medMap() {
    const M = _med, map = normalizeCustomMap({ name: _menuEl('med-name').value, w: M.w, h: M.h, cells: customMapEncode(M.tiles), spawns: M.spawns });
    if (!map) showUiBanner('A map needs two starts at least, on floor.', 'error', 3000);
    return map;
}
function _medSave() {
    const M = _med, map = _medMap(), name = _menuEl('med-name').value.trim();
    if (!map) return false;
    if (!name) { _menuEl('med-name').focus(); showUiBanner('Give the map a name first.', 'info', 2500); return false; }
    if (map.name !== M.name && customMapsSaved().has(map.name) && !confirm(`Replace the saved map "${map.name}"?`)) return false;
    try { customMapSave(map); } catch { showUiBanner('The map could not be saved: this browser\'s storage is full or switched off. Export it to a file instead.', 'error', 6000); return false; }
    M.name = map.name; M.dirty = false;
    if (_menu.online && _menu.online.name === map.name) _menu.online = null;
    _medSavedFill(); _menuMapsFill(); menuChanged(true);
    showUiBanner(`Map "${map.name}" saved.`, 'success', 1800);
    return true;
}
function _medSavedFill() {
    const el = _menuEl('med-saved'), maps = [...customMapsSaved().values()];
    el.replaceChildren(...maps.map(m => { const o = document.createElement('option'); o.value = m.name; o.textContent = `${m.name} (${m.w}×${m.h})`; return o; }));
    if (maps.some(m => m.name === _med.name)) el.value = _med.name;
    el.disabled = !maps.length;
    for (const b of document.querySelectorAll('#map-editor :is([data-med="open"], [data-med="delete"])')) b.disabled = !maps.length;
}

// ---- drawing ----
function _medTool(i) { _med.tool = i; for (const b of document.querySelectorAll('#map-editor [data-tool]')) b.setAttribute('aria-checked', String(Number(b.dataset.tool) === i)); _medDraw(); }
function _medSize(v) { const M = _med; M.size = Math.max(1, Math.min(21, Math.round(v))); _menuEl('med-size').value = String(M.size); _menuEl('med-size-out').textContent = String(M.size); _medDraw(); }
function _medKeep() { const M = _med; M.undo.push({ tiles: M.tiles.slice(), spawns: M.spawns.map(s => s.slice()) }); if (M.undo.length > 60) M.undo.shift(); M.redo = []; M.dirty = true; }
function _medUndo(from, to) {
    const M = _med, was = from.pop();
    if (!was) return;
    to.push({ tiles: M.tiles, spawns: M.spawns });
    M.tiles = was.tiles; M.spawns = was.spawns; M.dirty = true;
    _medPaintAll(); _medState();
}
// (A tile and its mirrors.)
function _medEach(x, y, fn) {
    const M = _med, X = M.w - 1 - x, Y = M.h - 1 - y, m = M.mirror;
    fn(x, y);
    if (m === 'x' || m === 'xy') fn(X, y);
    if (m === 'y' || m === 'xy') fn(x, Y);
    if (m === 'xy' || m === 'r') fn(X, Y);
}
function _medTile(x, y, v) { const M = _med; if (x < 0 || y < 0 || x >= M.w || y >= M.h) return; const t = y * M.w + x; M.tiles[t] = v; M.px[t] = MED_COLORS[v]; }
function _medDab(x, y, v) {
    const r = (_med.size - 1) / 2, c = _med.size % 2 ? 0 : 0.5;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++)
        if ((dx - c) * (dx - c) + (dy - c) * (dy - c) <= (r + 0.35) * (r + 0.35)) _medEach(x + dx, y + dy, (a, b) => _medTile(a, b, v));
}
function _medLine(x0, y0, x1, y1, v) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) _medDab(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), v); }
function _medFillFrom(x, y) {
    const M = _med, v = M.fill, start = (a, b) => {
        const was = M.tiles[b * M.w + a];
        if (was === v) return;
        const q = [b * M.w + a];
        _medTile(a, b, v);
        while (q.length) {
            const t = q.pop(), tx = t % M.w, ty = (t - tx) / M.w;
            for (const [nx, ny] of [[tx - 1, ty], [tx + 1, ty], [tx, ty - 1], [tx, ty + 1]]) if (nx >= 0 && ny >= 0 && nx < M.w && ny < M.h && M.tiles[ny * M.w + nx] === was) { _medTile(nx, ny, v); q.push(ny * M.w + nx); }
        }
    };
    _medEach(x, y, start);
}
// A start set, or the one there taken away. (Each clears itself a little room.)
function _medStart(x, y) {
    const M = _med, near = M.spawns.findIndex(s => Math.max(Math.abs(s[0] - x), Math.abs(s[1] - y)) <= 1);
    if (near >= 0) { const [sx, sy] = M.spawns[near]; _medEach(sx, sy, (a, b) => { M.spawns = M.spawns.filter(s => s[0] !== a || s[1] !== b); }); return; }
    _medEach(x, y, (a, b) => {
        if (M.spawns.length >= CUSTOM_MAP_SPAWNS_MAX) { showUiBanner(`${CUSTOM_MAP_SPAWNS_MAX} starts are the most.`, 'info', 2000); return; }
        if (M.spawns.some(s => s[0] === a && s[1] === b)) return;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 10) _medTile(a + dx, b + dy, CUSTOM_FLOOR);
        M.spawns.push([a, b]);
    });
}
function _medPaintAll() { const M = _med; for (let t = 0; t < M.tiles.length; t++) M.px[t] = MED_COLORS[M.tiles[t]]; _medDraw(true); }
// (Starts drawn over: gone with their floor.)
function _medSpawnsCheck() { const M = _med; M.spawns = M.spawns.filter(([x, y]) => M.tiles[y * M.w + x] === CUSTOM_FLOOR); }

// What the map has, and what is wrong with it: starts that nobody walks between.
function _medState() {
    const M = _med, n = [0, 0, 0, 0], el = _menuEl('med-state');
    for (const v of M.tiles) n[v]++;
    const seen = new Uint8Array(M.tiles.length), q = [];
    if (M.spawns.length) { const t = M.spawns[0][1] * M.w + M.spawns[0][0]; seen[t] = 1; q.push(t); }
    while (q.length) { const t = q.pop(), x = t % M.w, y = (t - x) / M.w; for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < M.w && b < M.h && !seen[b * M.w + a] && M.tiles[b * M.w + a] === CUSTOM_FLOOR) { seen[b * M.w + a] = 1; q.push(b * M.w + a); } }
    const cut = M.spawns.filter(([x, y]) => !seen[y * M.w + x]).length, notes = [];
    if (M.spawns.length < 2) notes.push('It needs two starts at least.');
    if (cut) notes.push('Not all starts can be walked between: only flying units and portals get across.');
    if (!n[CUSTOM_ENERGY] || !n[CUSTOM_STAR]) notes.push(`No ${!n[CUSTOM_ENERGY] ? 'energy' : '★'} mines.`);
    el.innerHTML = `<div>${M.w}×${M.h} · ${M.spawns.length} starts</div><div>${Math.round(n[CUSTOM_VOID] / M.tiles.length * 100)}% void · ${n[CUSTOM_ENERGY].toLocaleString('en-US')} ⚡ · ${n[CUSTOM_STAR].toLocaleString('en-US')} ★</div>${notes.map(t => `<div class="med-warn">${t}</div>`).join('')}`;
}

// ---- the view ----
function _medFit() {
    const M = _med, r = M.cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!(r.width > 0) || !M.tiles) return;
    M.cv.width = Math.round(r.width * dpr); M.cv.height = Math.round(r.height * dpr);
    M.zoom = Math.min(M.cv.width / (M.w + 2), M.cv.height / (M.h + 2));
    M.x = (M.cv.width - M.w * M.zoom) / 2; M.y = (M.cv.height - M.h * M.zoom) / 2;
    _medDraw();
}
function _medZoom(f, x, y) { const M = _med, z = Math.max(1, Math.min(64, M.zoom * f)); f = z / M.zoom; M.x = x - (x - M.x) * f; M.y = y - (y - M.y) * f; M.zoom = z; _medDraw(); }
function _medPoint(ev) { const r = _med.cv.getBoundingClientRect(), k = _med.cv.width / r.width; return { x: (ev.clientX - r.left) * k, y: (ev.clientY - r.top) * k }; }
const _medAt = p => [Math.floor((p.x - _med.x) / _med.zoom), Math.floor((p.y - _med.y) / _med.zoom)];
function _medDown(ev) {
    const M = _med;
    ev.preventDefault(); M.cv.focus({ preventScroll: true }); M.cv.setPointerCapture(ev.pointerId);
    const p = _medPoint(ev);
    M.pointers.set(ev.pointerId, p);
    // (A second finger: the first was not drawing.)
    if (ev.pointerType === 'touch' && M.pointers.size === 2) { if (M.stroke && M.stroke.kept) { _medUndo(M.undo, M.redo); M.redo.pop(); } M.stroke = null; return; }
    if (ev.button === 1 || M.space) { M.stroke = { pan: true, p }; return; }
    if (ev.button !== 0 && ev.button !== 2) return;
    const [x, y] = _medAt(p), on = x >= 0 && y >= 0 && x < M.w && y < M.h, erase = ev.button === 2;
    if (M.tool >= MED_START && !erase) {
        if (!on) return;
        _medKeep();
        if (M.tool === MED_START) _medStart(x, y); else { M.fill = M.tiles[y * M.w + x] === M.lastTile ? CUSTOM_FLOOR : M.lastTile === undefined ? CUSTOM_VOID : M.lastTile; _medFillFrom(x, y); }
        M.stroke = { kept: true, done: true };
    } else {
        _medKeep();
        const v = erase ? CUSTOM_FLOOR : M.tool;
        if (!erase) M.lastTile = v;
        M.stroke = { kept: true, v, x, y };
        _medDab(x, y, v);
    }
    _medDraw(true);
}
function _medMove(ev) {
    const M = _med, p = _medPoint(ev), was = M.pointers.get(ev.pointerId);
    if (was && M.pointers.size === 2 && ev.pointerType === 'touch') {
        const [a, b] = [...M.pointers.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        M.pointers.set(ev.pointerId, p);
        const [c, d] = [...M.pointers.values()], d1 = Math.hypot(c.x - d.x, c.y - d.y);
        M.x += (c.x + d.x) / 2 - cx; M.y += (c.y + d.y) / 2 - cy;
        _medZoom(d1 / Math.max(1, d0), (c.x + d.x) / 2, (c.y + d.y) / 2);
        return;
    }
    if (was) M.pointers.set(ev.pointerId, p);
    const S = M.stroke;
    if (S && S.pan) { M.x += p.x - S.p.x; M.y += p.y - S.p.y; S.p = p; }
    else if (S && S.v !== undefined) { const [x, y] = _medAt(p); if (x !== S.x || y !== S.y) { _medLine(S.x, S.y, x, y, S.v); S.x = x; S.y = y; _medDraw(true); } }
    M.hover = _medAt(p);
    _medDraw();
}
function _medUp(ev) {
    const M = _med, S = M.stroke;
    M.pointers.delete(ev.pointerId);
    if (S && S.kept) { _medSpawnsCheck(); _medState(); _medDraw(true); }
    M.stroke = null;
}
function _medKey(ev) {
    const M = _med, typing = ev.target.closest('input[type="text"]'), k = ev.key.toLowerCase();
    // (Not the menu's or the game's keys.)
    ev.stopPropagation();
    if (typing) { if (k === 'enter') _medSave(); return; }
    if ((ev.ctrlKey || ev.metaKey) && (k === 'z' || k === 'y')) { ev.preventDefault(); if (k === 'y' || ev.shiftKey) _MED_DO.redo(); else _MED_DO.undo(); return; }
    if ((ev.ctrlKey || ev.metaKey) && k === 's') { ev.preventDefault(); _medSave(); return; }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.code === 'Space' && ev.target === M.cv) { ev.preventDefault(); M.space = true; return; }
    if (k >= '1' && k <= String(MED_TOOLS.length)) _medTool(Number(k) - 1);
    else if (k === '[') _medSize(M.size - 1);
    else if (k === ']') _medSize(M.size + 1);
    else if (k === '0') _medFit();
}
// (Once a frame at most; tiles: they changed.)
function _medDraw(tiles = false) {
    const M = _med;
    if (tiles) M.changed = true;
    if (M.frame || !M.tiles) return;
    M.frame = requestAnimationFrame(() => {
        M.frame = 0;
        if (M.changed) { M.changed = false; M.pic.getContext('2d').putImageData(M.image, 0, 0); }
        const c = M.ctx, z = M.zoom;
        c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#05070a'; c.fillRect(0, 0, M.cv.width, M.cv.height);
        c.imageSmoothingEnabled = false;
        c.drawImage(M.pic, M.x, M.y, M.w * z, M.h * z);
        c.strokeStyle = '#4a6076'; c.lineWidth = 1; c.strokeRect(M.x - 0.5, M.y - 0.5, M.w * z + 1, M.h * z + 1);
        if (z >= 10) { c.strokeStyle = 'rgba(255,255,255,.05)'; c.beginPath(); for (let x = 1; x < M.w; x++) { c.moveTo(M.x + x * z, M.y); c.lineTo(M.x + x * z, M.y + M.h * z); } for (let y = 1; y < M.h; y++) { c.moveTo(M.x, M.y + y * z); c.lineTo(M.x + M.w * z, M.y + y * z); } c.stroke(); }
        c.strokeStyle = 'rgba(140,190,255,.35)'; c.setLineDash([6, 6]); c.beginPath();
        if (M.mirror.includes('x') || M.mirror === 'r') { c.moveTo(M.x + M.w * z / 2, M.y); c.lineTo(M.x + M.w * z / 2, M.y + M.h * z); }
        if (M.mirror.includes('y') || M.mirror === 'r') { c.moveTo(M.x, M.y + M.h * z / 2); c.lineTo(M.x + M.w * z, M.y + M.h * z / 2); }
        c.stroke(); c.setLineDash([]);
        const r = Math.max(7, z * 1.3);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold ${Math.round(r * 1.2)}px sans-serif`;
        M.spawns.forEach(([x, y], i) => { const X = M.x + (x + 0.5) * z, Y = M.y + (y + 0.5) * z; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fillStyle = PLAYER_COLORS[i] || '#4da6ff'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#000'; c.fillText(String(i + 1), X, Y + 1); });
        if (M.hover && M.tool !== MED_FILL) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1; const R = M.tool === MED_START ? z * 3.3 : M.size / 2 * z, o = M.size % 2 || M.tool === MED_START ? 0.5 : 1; _medEach(M.hover[0], M.hover[1], (a, b) => { c.beginPath(); c.arc(M.x + (a + o) * z, M.y + (b + o) * z, R, 0, 7); c.stroke(); }); }
    });
}
