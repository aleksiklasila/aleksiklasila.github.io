"use strict";

// ============================================================
// GRID & MAP INITIALIZATION
// ============================================================
// Cells: per-tile columns (wasm heap where it is up: kernels read them), the
// grid's cells views over them (grid[y][x].type, .owner, .areaId read and
// write the columns; .item comes from the structure table on a tabled tile). (MAIN_THREAD_SERIAL_PLAN.md, world model.)
let cellType = new Uint8Array(0), cellOwner = new Int8Array(0), cellArea = new Int32Array(0);
// The presentation page needs map generation too, but has no simulation
// heap. It runs the same WASM exports in a small, separate map heap. There
// is no JavaScript topology implementation on either thread.
let _pageMapHeap = null;
function _mapArray(T, n) {
    if (simWasmInit()) return simSharedArray(T, n);
    let H = _pageMapHeap;
    if (!H) {
        const memory = new WebAssembly.Memory({ initial: 256, maximum: 65536, shared: true });
        const module = new WebAssembly.Module(_simWasmDecode(SIM_WASM_BIN));
        const exports = new WebAssembly.Instance(module, { env: { memory } }).exports;
        const args = Math.ceil(Number(exports.__heap_base.value) / 64) * 64;
        H = _pageMapHeap = { memory, exports, args, top: args + 8192 };
    }
    const at = H.top; H.top = Math.ceil((at + Math.max(1, n) * T.BYTES_PER_ELEMENT) / 64) * 64;
    if (H.top > H.memory.buffer.byteLength) H.memory.grow(Math.ceil((H.top - H.memory.buffer.byteLength) / 65536));
    return new T(H.memory.buffer, at, n);
}
function _mapKernel(name, arrays, params) {
    if (simWasmInit()) return simRustDirect(name, arrays, params);
    const H = _pageMapHeap, I = new Int32Array(H.memory.buffer, H.args, 1024);
    for (let i = 0; i < arrays.length; i++) I[512 + i] = arrays[i].byteOffset;
    new Float64Array(H.memory.buffer, H.args + 4096, 512).set(params);
    H.exports[name](H.args, 0);
}
let _mapAreas = null;
// Tile handles are one-based so existing bounds guards reject zero. Items
// have a single authority: the structure table (or the page's tile index).
// No per-tile object or second retained item reference exists.
function cellItemGet(cell) {
    if (!cell) return null;
    const t = cell - 1, e = getTileEntityRef(t % GRID_W, Math.floor(t / GRID_W));
    return e && !e._stMine && e._stCode !== 0x22 && e._kind !== 0 && e._kind !== 4 && e._kind !== 5 ? e : null;
}
// Rendering accepts both live handles and historical UI records.
function renderCellItem(cell) { return typeof cell === 'number' ? cellItemGet(cell) : cell && cell.item; }
function renderCellValue(cell, field) {
    if (typeof cell !== 'number') return cell && cell[field];
    return (field === 'type' ? cellType : field === 'owner' ? cellOwner : cellArea)[cell - 1];
}
// A cell item's owner: its own (the structure table's, set as it is placed), else its cell's. (The cell's alone came
// a few ticks after a new building on the page: a house drawn in that gap kept the no-owner white until its panel
// changed.)
function renderCellItemOwner(cell) {
    const item = renderCellItem(cell), owner = item ? item.owner : undefined;
    return Number.isInteger(owner) && owner >= 0 ? owner : renderCellValue(cell, 'owner');
}
function _cellColumn(T, n, name) {
    const heap = typeof simSharedArray === 'function' && typeof _simHeapAlloc !== 'undefined' && _simHeapAlloc !== null;
    const a = _mapArray(T, n);
    if (heap && typeof simParallelBind === 'function') simParallelBind(name, a);
    return a;
}
function initGrid() {
    _pageMapHeap = null; _mapAreas = null;
    mapVoidReset(); mapVoidVersion++;
    grid = [];
    areaIdGrid = [];
    workerReservedTiles = workerReservedTable();
    const n = GRID_W * GRID_H;
    if (typeof simHeapHas === 'function') for (const a of [cellType, cellOwner, cellArea]) if (a.length && simHeapHas(a)) simHeapFree(a);
    cellType = _cellColumn(Uint8Array, n, 'cell.type'); cellOwner = _cellColumn(Int8Array, n, 'cell.owner'); cellArea = _cellColumn(Int32Array, n, 'cell.area');
    const handles = _mapArray(Int32Array, n);
    // The heap allocator owns the parent view; row subarrays alone do not
    // keep its allocation registered against finalizer-driven reuse.
    grid._handles = handles;
    _mapKernel('k_map_init', [cellType, cellOwner, cellArea, handles], [n, TYPE_FLOOR]);
    for (let y = 0; y < GRID_H; y++) {
        grid.push(handles.subarray(y * GRID_W, (y + 1) * GRID_W));
        areaIdGrid.push(cellArea.subarray(y * GRID_W, (y + 1) * GRID_W));
    }
}
// After a worker restart, or a page taking over from a failed worker (a new
// simulation heap; the map was made in the page's map heap): the cell columns
// and the area tables move into it. (Only with that heap: elsewhere each call
// would copy them again.)
function cellColumnsRehome() {
    if (typeof simHeapHas !== 'function' || !simWasmInit()) return;
    const n = cellType.length;
    if (!n || simHeapHas(cellType)) return;
    const t = _cellColumn(Uint8Array, n, 'cell.type'), o = _cellColumn(Int8Array, n, 'cell.owner'), a = _cellColumn(Int32Array, n, 'cell.area');
    t.set(cellType); o.set(cellOwner); a.set(cellArea);
    cellType = t; cellOwner = o; cellArea = a;
    // (areaIdGrid's rows are views of cellArea; the area lists views of the tables.)
    if (Array.isArray(areas) && areas.length) rebuildAreaDistanceCachesFromAreas();
}

function generateAreas() {
    const n = GRID_W * GRID_H;
    const off = _mapArray(Int32Array, n + 1), tiles = _mapArray(Int32Array, n);
    const bounds = _mapArray(Int32Array, n * 4), visited = _mapArray(Uint8Array, n);
    // The flood emits at most twelve cells; at most four neighbours a cell
    // are queued. This is a proven storage bound, not a gameplay budget.
    const queue = _mapArray(Int32Array, 49), result = _mapArray(Uint32Array, 2);
    _mapKernel('k_map_generate', [cellType, cellArea, off, tiles, bounds, visited, queue, result], [GRID_W, GRID_H, rng.getState()]);
    rng.setState(result[1]);
    const count = result[0];
    _mapAreas = { off, tiles, bounds, count };
    areas = new Array(count);
    for (let id = 0; id < count; id++) areas[id] = {
        id, type: cellType[tiles[off[id]]], cells: tiles.subarray(off[id], off[id + 1]),
        active: false, multiplierLevel: 0,
        minGx: bounds[id * 4], minGy: bounds[id * 4 + 1], maxGx: bounds[id * 4 + 2], maxGy: bounds[id * 4 + 3]
    };
    if (simWasmInit()) { simHeapFree(visited); simHeapFree(queue); simHeapFree(result); }
    rebuildAreaDistanceCachesFromAreas();
    _areaColorCache = null; _areaOutlinePathCache = null;
    _markCombinedBgFullDirty();
}

// The tiles a shape takes first (the mines', the void's): the free tiles
// (floor, `margin` in from the edge, not skip(gx, gy)) with a finite
// order(gx, gy), the `count` lowest, ties in tile order; those with a
// negative order whatever the count. order is called row by row, so its
// random jitter is the same on every peer. whole: the count rounded to the
// nearer end of the tie group it ends in (whole rings, whole wall layers).
// The tiles (Int32Array, y * GRID_W + x) by order.
function mapTakeByOrder(order, count, margin = 0, skip = null, whole = false) {
    const W = GRID_W, keys = new Float64Array(W * GRID_H), idx = new Int32Array(W * GRID_H);
    let m = 0, must = 0;
    for (let gy = margin; gy < GRID_H - margin; gy++) for (let gx = margin; gx < W - margin; gx++) {
        const t = gy * W + gx;
        if (cellType[t] !== TYPE_FLOOR || (skip && skip(gx, gy))) continue;
        const o = order(gx, gy);
        if (!(o < Infinity)) continue;
        keys[t] = o; idx[m++] = t;
        if (o < 0) must++;
    }
    const sel = idx.subarray(0, m).sort((a, b) => keys[a] - keys[b] || a - b);
    let k = Math.min(m, Math.max(must, Math.floor(count)));
    if (whole && k > 0 && k < m) {
        const v = keys[sel[k - 1]];
        let lo = k - 1, hi = k;
        while (lo > 0 && keys[sel[lo - 1]] === v) lo--;
        while (hi < m && keys[sel[hi]] === v) hi++;
        k = lo > must && k - lo < hi - k ? lo : hi;
    }
    return sel.subarray(0, k);
}

// Smooth value noise in [0, 1): random values on a lattice `scale` tiles
// apart, two octaves, eased between. (Its lattice from rng, made at once.)
function mapNoise(scale) {
    const s = Math.max(1, scale), lw = Math.ceil(GRID_W / s) + 2, lh = Math.ceil(GRID_H / s) + 2;
    const v = new Float64Array(lw * lh * 2);
    for (let i = 0; i < v.length; i++) v[i] = rng();
    const ease = f => f * f * (3 - 2 * f);
    const at = (x, y, o) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy), b = o * lw * lh;
        const a = v[b + iy * lw + ix], c = v[b + iy * lw + ix + 1], d = v[b + (iy + 1) * lw + ix], e = v[b + (iy + 1) * lw + ix + 1];
        return a + (c - a) * fx + (d - a) * fy + (a - c - d + e) * fx * fy;
    };
    // (The second octave at twice the frequency, wrapped onto its own lattice.)
    return (gx, gy) => (at(gx / s, gy / s, 0) * 2 + at((gx / s * 2) % (lw - 1), (gy / s * 2) % (lh - 1), 1)) / 3;
}

// ============================================================
// VOID
// ============================================================
// Void (data_static.js VOID_DENSITY, TYPE_VOID): laid out once a match, before
// the areas (an area is all void or all floor) and the mines, never changed
// after. Each map type has a shape of it, taken as the mines' are
// (mapTakeByOrder): the density's share of the map's tiles; then every floor
// tile reachable on foot from every other (mapVoidConnect). The mines' density
// is a share of the tiles left (mapMineCounts). The shapes follow the map's
// own: its spawns and its mines' bodies are laid out first (pickPlayerSpawns
// and generateResourceMinesMixed take them from here), and the void keeps
// off them.
//   share    the floor's share of the map's tiles
//   circleR  the circle map's radius (its floor's), tiles
//   spawns   the spawns laid out with the void (the maze's rooms by its edge)
//   pitch    the maze's cells' size
//   bodies   the islands' islets, the solar system's sun and planets
//   ringOut  the island's lagoon's outer radius (its spawns beyond it)
// A map longer than it is wide (or the other way): the round shapes stretched to it. How much longer each side is than
// the shorter one: 1 and 1 on a square map (the same numbers as without it, to the bit).
function mapStretchX() { return GRID_W > GRID_H ? GRID_W / GRID_H : 1; }
function mapStretchY() { return GRID_H > GRID_W ? GRID_H / GRID_W : 1; }
// The distance to the map's centre in those shapes' own measure (tiles of the shorter side).
function mapCentreDist(cx, cy) {
    const sx = mapStretchX(), sy = mapStretchY();
    return (gx, gy) => detHypot((gx - cx) / sx, (gy - cy) / sy);
}
// (The most a body of mines grows to, of the shorter side: more on a longer map, which has more of them.)
function mapBodyMost(share, cap) { return Math.min(share * Math.sqrt(mapStretchX() * mapStretchY()), cap); }

function mapVoidReset() { MAP_VOID = { share: 1, circleR: 0, spawns: null, pitch: 0, bodies: null, ringOut: 0 }; }
let MAP_VOID = null;
mapVoidReset();
// Bumped whenever a tile becomes void or stops being void (a new map, a
// restored one): the static layers drawn from the void (renderer.js) follow it.
let mapVoidVersion = 0;

function mapMineCounts() {
    const s = Math.max(0, Math.min(1, MAP_VOID.share));
    return [Math.floor(Math.max(0, Math.floor(GOLD_MINE_COUNT || 0)) * s), Math.floor(Math.max(0, Math.floor(ASTAR_MINE_COUNT || 0)) * s)];
}

function generateVoid(teamCount = 2) {
    const W = GRID_W, H = GRID_H, n = W * H, m = Math.min(W, H), cx = (W - 1) / 2, cy = (H - 1) / 2;
    mapVoidReset();
    mapVoidVersion++;
    // (A drawn map: as it was drawn, custom_map.js.)
    if (customMapOn()) { customMapLayVoid(teamCount); return; }
    const density = normalizeVoidDensity(VOID_DENSITY), target = Math.round(n * density / 100);
    // (No void: nothing laid out early, nothing drawn from rng: the map as it
    // was before there was void. The circle keeps its corners.)
    if (target <= 0 && MAP_TYPE !== 'circle') return;
    const dc = mapCentreDist(cx, cy), sx = mapStretchX(), sy = mapStretchY();
    // (The mines' layout by the floor the void will leave: mapMineLayout.)
    MAP_VOID.share = 1 - density / 100;
    const L = mapMineLayout(), [gold, astar] = mapMineCounts();
    // keep: tiles the void never takes (spawns, bodies, causeways), marked
    // before the order is asked (mapVoidKeep*).
    const keep = new Uint8Array(n);
    const keepDisc = (x, y, r) => {
        for (let gy = Math.max(0, Math.floor(y - r)); gy <= Math.min(H - 1, Math.ceil(y + r)); gy++)
            for (let gx = Math.max(0, Math.floor(x - r)); gx <= Math.min(W - 1, Math.ceil(x + r)); gx++)
                if (detHypot(gx - x, gy - y) <= r) keep[gy * W + gx] = 1;
    };
    // (A causeway three tiles wide from a to b.)
    const keepLine = (ax, ay, bx, by) => {
        const len = Math.max(1, detHypot(bx - ax, by - ay));
        for (let s = 0; s <= len; s += 0.5) keepDisc(ax + (bx - ax) * s / len, ay + (by - ay) * s / len, 1.5);
    };
    const keepSpawns = sp => { MAP_VOID.spawns = sp; for (const s of sp) keepDisc(s.gx, s.gy, SPAWN_OPEN + 2); };
    let order, whole = false;
    if (MAP_TYPE === 'circle') {
        // Void beyond the circle the map holds (its corners) whatever the
        // density; more of it: a smaller circle, never under 0.3 of the map.
        const rin = (m - 1) / 2, rmin = m * 0.3;
        order = (gx, gy) => { const d = dc(gx, gy); return d > rin ? -1 : d < rmin ? Infinity : rin - d; };
        whole = true;
    } else if (MAP_TYPE === 'maze') {
        order = mazeVoidOrder(teamCount);
        whole = true;
    } else if (MAP_TYPE === 'rivers') {
        // Rivers winding over the map: along a contour of the noise, wider
        // with more void; fords where mapVoidConnect makes them.
        const nz = mapNoise(Math.max(8, m / 3));
        order = (gx, gy) => Math.abs(nz(gx, gy) - 0.5);
    } else if (MAP_TYPE === 'arena') {
        // Eight pits around the middle, as the mines' wedges are; eight ways
        // between them to the middle whatever the density; clear of the ring
        // of mines and of the players.
        keepSpawns(pickArenaPlayerSpawns(teamCount));
        const ringR = m * 0.22, pits = [];
        for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; pits.push([cx + detCos(a) * ringR * sx, cy + detSin(a) * ringR * sy]); }
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; keepLine(cx, cy, cx + detCos(a) * m * sx, cy + detSin(a) * m * sy); }
        const band = L.arenaRing + 3, nz = mapNoise(Math.max(3, m / 24));
        order = (gx, gy) => {
            if (Math.min(gx, gy, W - 1 - gx, H - 1 - gy) <= band) return Infinity;
            let o = Infinity;
            for (const [x, y] of pits) o = Math.min(o, detHypot((gx - x) / sx, (gy - y) / sy));
            return o + nz(gx, gy) * 2;
        };
    } else if (MAP_TYPE === 'island') {
        // The island a lagoon around it, crossed by a causeway to every
        // player (beyond it), the land a sea around it (in from the corners).
        const rm0 = L.islandR + 2, wmax = Math.max(3, Math.min(6, Math.round(m * 0.045)));
        MAP_VOID.ringOut = rm0 + wmax;
        const sp = pickIslandPlayerSpawns(teamCount);
        keepSpawns(sp);
        for (const s of sp) keepLine(cx, cy, s.gx, s.gy);
        const nz = mapNoise(Math.max(4, m / 10)), coast = m * 0.71;
        order = (gx, gy) => {
            const d = dc(gx, gy);
            if (d < rm0) return Infinity;
            if (d <= rm0 + wmax) return (d - rm0) / 2;
            return d < rm0 + wmax + 3 ? Infinity : Math.max(0, coast - d) + nz(gx, gy) * m * 0.12;
        };
    } else if (MAP_TYPE === 'islands') {
        // Every player's land an island of its own: straits between the
        // players (along the line halfway between them), off their islets,
        // fords where the lines between neighbours cross them.
        const sp = pickIslandsPlayerSpawns(teamCount);
        keepSpawns(sp);
        MAP_VOID.bodies = mapIsletBodies(sp, L, gold, astar);
        for (const b of MAP_VOID.bodies) keepDisc(b.cx, b.cy, Math.min(b.most, b.r * 1.2) + 2);
        const around = sp.slice().sort((a, b) => detAtan2(a.gy - cy, a.gx - cx) - detAtan2(b.gy - cy, b.gx - cx));
        for (let i = 0; i < around.length; i++) {
            const a = around[i], b = around[(i + 1) % around.length];
            if (around.length === 2 && i === 1) break;
            keepLine(a.gx, a.gy, b.gx, b.gy);
            if (around.length === 2) {
                // (Two players: two more fords, to either side.)
                const len = Math.max(1, detHypot(b.gx - a.gx, b.gy - a.gy)), px = -(b.gy - a.gy) / len * m * 0.3, py = (b.gx - a.gx) / len * m * 0.3;
                keepLine(a.gx + px, a.gy + py, b.gx + px, b.gy + py); keepLine(a.gx - px, a.gy - py, b.gx - px, b.gy - py);
            }
        }
        const nz = mapNoise(Math.max(4, m / 8));
        order = (gx, gy) => {
            let d1 = Infinity, d2 = Infinity;
            for (const s of sp) { const d = detHypot(gx - s.gx, gy - s.gy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
            return (d2 - d1) / 2 + nz(gx, gy) * m * 0.08;
        };
    } else if (MAP_TYPE === 'solar_system') {
        // Space: asteroid belts between the orbits, broken (ways through),
        // and deep space in the corners beyond the outer orbit.
        const sp = pickEdgePlayerSpawns(teamCount);
        keepSpawns(sp);
        MAP_VOID.bodies = mapSolarBodies(L, gold, astar);
        for (const b of MAP_VOID.bodies) keepDisc(b.cx, b.cy, Math.min(b.most, b.r * 1.2) + 2);
        const half = Math.max(4, L.mapMin / 2 - L.margin - 1), belts = [0.4, 0.61, 0.82].map(f => f * half), beltMost = half * 0.07;
        const gaps = mapNoise(Math.max(3, m / 10)), nz = mapNoise(Math.max(3, m / 20)), corner = m * 0.71;
        order = (gx, gy) => {
            const d = dc(gx, gy);
            let o = Math.max(0, corner - d) + nz(gx, gy) * m * 0.05;
            if (gaps(gx, gy) > 0.38) for (const b of belts) { const e = Math.abs(d - b); if (e <= beltMost) o = Math.min(o, e + nz(gx, gy)); }
            return o;
        };
    } else if (MAP_TYPE === 'crossroads') {
        // Lakes in the corners, between the fields: the land a cross, the
        // roads of mines down its middle.
        keepSpawns(pickCrossroadsPlayerSpawns(teamCount));
        const arm = L.armHalf + 3, nz = mapNoise(Math.max(4, m / 10));
        order = (gx, gy) => {
            if (Math.min(Math.abs(gx - cx), Math.abs(gy - cy)) <= arm) return Infinity;
            return detHypot(Math.min(gx, W - 1 - gx), Math.min(gy, H - 1 - gy)) + nz(gx, gy) * m * 0.12;
        };
    } else {
        // Random: lakes and ponds of every size anywhere but by the players.
        keepSpawns(pickRandomPlayerSpawns(teamCount));
        const big = mapNoise(Math.max(6, m / 5)), small = mapNoise(Math.max(3, m / 14));
        order = (gx, gy) => Math.min(big(gx, gy), small(gx, gy) + 0.1);
    }
    for (const t of mapTakeByOrder(order, target, 0, (gx, gy) => keep[gy * W + gx] === 1, whole)) cellType[t] = TYPE_VOID;
    mapVoidConnect();
    let free = 0;
    for (let t = 0; t < n; t++) if (cellType[t] === TYPE_FLOOR) free++;
    MAP_VOID.share = n > 0 ? free / n : 1;
    if (MAP_TYPE === 'circle') {
        let r = 0;
        for (let t = 0; t < n; t++) if (cellType[t] === TYPE_FLOOR) r = Math.max(r, dc(t % W, Math.floor(t / W)));
        MAP_VOID.circleR = r;
    }
}

// The maze: a perfect maze on cells about an eighth of the map (randomized
// depth first; a tenth of its other walls then opened: loops, fewer dead
// ends), its walls as thick as the density asks (a tile's order: its distance
// to the nearest wall, by whole layers) while the ways keep room; open rooms
// by its edge, one a player (the spawns), and a plaza in the middle.
function mazeVoidOrder(teamCount) {
    const W = GRID_W, H = GRID_H, m = Math.min(W, H), cx = (W - 1) / 2, cy = (H - 1) / 2;
    const cells = Math.max(4, Math.min(20, Math.round(m / 8)));
    const nx = Math.max(2, Math.round(W * cells / m)), ny = Math.max(2, Math.round(H * cells / m)), nc = nx * ny;
    const px = W / nx, py = H / ny;
    const right = new Uint8Array(nc).fill(1), down = new Uint8Array(nc).fill(1), seen = new Uint8Array(nc), stack = new Int32Array(nc), opts = new Int32Array(4);
    let sp = 0;
    const first = Math.floor(rng() * nc);
    stack[sp++] = first; seen[first] = 1;
    while (sp > 0) {
        const c = stack[sp - 1], x = c % nx, y = (c - x) / nx;
        let k = 0;
        if (x > 0 && !seen[c - 1]) opts[k++] = c - 1;
        if (x + 1 < nx && !seen[c + 1]) opts[k++] = c + 1;
        if (y > 0 && !seen[c - nx]) opts[k++] = c - nx;
        if (y + 1 < ny && !seen[c + nx]) opts[k++] = c + nx;
        if (k === 0) { sp--; continue; }
        const d = opts[Math.floor(rng() * k)];
        if (d === c + 1) right[c] = 0; else if (d === c - 1) right[d] = 0; else if (d === c + nx) down[c] = 0; else down[d] = 0;
        seen[d] = 1; stack[sp++] = d;
    }
    for (let c = 0; c < nc; c++) {
        if (c % nx + 1 < nx && right[c] && rng() < 0.1) right[c] = 0;
        if (c + nx < nc && down[c] && rng() < 0.1) down[c] = 0;
    }
    // (Rooms: big enough for a base (map.js SPAWN_OPEN), toward the corners
    // for four players.)
    const roomR = Math.max(5, Math.min(9, m * 0.12)), plazaR = Math.max(3, m * 0.16), ringR = m / 2 - roomR - 1;
    const rooms = [];
    for (let i = 0; i < Math.max(2, Math.min(8, teamCount)); i++) {
        const ang = Math.PI / 4 + Math.PI * 2 * i / Math.max(2, Math.min(8, teamCount));
        rooms.push({ gx: Math.round(cx + detCos(ang) * (ringR + (W - m) / 2)), gy: Math.round(cy + detSin(ang) * (ringR + (H - m) / 2)) });
    }
    MAP_VOID.spawns = rooms; MAP_VOID.pitch = Math.min(px, py);
    const most = Math.min(px, py) / 2 - 1.25;
    return (gx, gy) => {
        if (detHypot(gx - cx, gy - cy) <= plazaR) return Infinity;
        for (const r of rooms) if (detHypot(gx - r.gx, gy - r.gy) <= roomR) return Infinity;
        const ix = Math.min(nx - 1, Math.floor((gx + 0.5) / px)), iy = Math.min(ny - 1, Math.floor((gy + 0.5) / py)), c = iy * nx + ix;
        const fx = gx + 0.5 - ix * px, fy = gy + 0.5 - iy * py, gx2 = px - fx, gy2 = py - fy;
        let d = Math.min(Math.max(fx, fy), Math.max(gx2, fy), Math.max(fx, gy2), Math.max(gx2, gy2));
        if (ix === 0 || right[c - 1]) d = Math.min(d, fx);
        if (right[c]) d = Math.min(d, gx2);
        if (iy === 0 || down[c - nx]) d = Math.min(d, fy);
        if (down[c]) d = Math.min(d, gy2);
        return d > most ? Infinity : Math.floor(d);
    };
}

// Every floor tile reachable on foot from every other: pockets of a few
// tiles become void; each other piece gets a ford three tiles wide to the
// largest across the least void (a search from the largest through the void).
function mapVoidConnect() {
    const W = GRID_W, H = GRID_H, n = W * H;
    const comp = new Int32Array(n), q = new Int32Array(n), from = new Int32Array(n);
    const nb = (t, d) => d === 0 ? (t % W + 1 < W ? t + 1 : -1) : d === 1 ? (t % W > 0 ? t - 1 : -1) : d === 2 ? (t + W < n ? t + W : -1) : (t >= W ? t - W : -1);
    for (let round = 0; round < n; round++) {
        // The floor's pieces (4-connected), the largest the main one.
        comp.fill(-1);
        let pieces = 0, main = -1, mainSize = 0;
        for (let s = 0; s < n; s++) {
            if (cellType[s] !== TYPE_FLOOR || comp[s] >= 0) continue;
            let h = 0, t = 0;
            q[t++] = s; comp[s] = pieces;
            while (h < t) { const u = q[h++]; for (let d = 0; d < 4; d++) { const v = nb(u, d); if (v >= 0 && comp[v] < 0 && cellType[v] === TYPE_FLOOR) { comp[v] = pieces; q[t++] = v; } } }
            if (t < 9) { for (let i = 0; i < t; i++) cellType[q[i]] = TYPE_VOID; continue; }
            if (t > mainSize) { mainSize = t; main = pieces; }
            pieces++;
        }
        if (pieces <= 1) return;
        // From the main piece through the void to the nearest other piece.
        let h = 0, t = 0, hit = -1, end = -1;
        for (let s = 0; s < n; s++) if (comp[s] === main) { q[t++] = s; from[s] = -1; }
        for (let s = 0; s < n; s++) if (comp[s] !== main) from[s] = -2;
        while (h < t && hit < 0) {
            const u = q[h++];
            for (let d = 0; d < 4 && hit < 0; d++) {
                const v = nb(u, d);
                if (v < 0 || from[v] !== -2 || cellType[v] === TYPE_WALL) continue;
                if (cellType[v] === TYPE_FLOOR) { hit = v; end = u; break; }
                from[v] = u; q[t++] = v;
            }
        }
        if (hit < 0) return;
        // (The path first (q is free now): widening it as it goes would cut it short.)
        let k = 0;
        for (let u = end; u >= 0 && cellType[u] === TYPE_VOID; u = from[u]) q[k++] = u;
        for (let i = 0; i < k; i++) {
            const u = q[i];
            cellType[u] = TYPE_FLOOR;
            for (let d = 0; d < 4; d++) { const v = nb(u, d); if (v >= 0 && cellType[v] === TYPE_VOID) cellType[v] = TYPE_FLOOR; }
        }
    }
}

// Each floor tile's distance (the larger of dx and dy) to the nearest void,
// up to 255 (no void: 255 everywhere).
function mapVoidDistance() {
    const W = GRID_W, n = W * GRID_H, d = new Uint8Array(n).fill(255), q = new Int32Array(n);
    let h = 0, t = 0;
    for (let i = 0; i < n; i++) if (cellType[i] === TYPE_VOID) { d[i] = 0; q[t++] = i; }
    while (h < t) {
        const u = q[h++], x = u % W, y = (u - x) / W, du = d[u] + 1;
        if (du > 255) continue;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= GRID_H) continue;
            const v = ny * W + nx;
            if (d[v] > du) { d[v] = du; q[t++] = v; }
        }
    }
    return d;
}

// (mineLimit: a drawn map's most mines, the match's memory; the others' counts are within it already.)
function generateResourceMinesMixed(spawns = null, mineLimit = Infinity) {
    let spawnTiles = spawns || [];

    // (The mine lists are views of the structure table in tile order, data_state.js structListView: copies, as
    // clearing a tile changes them.)
    for (let m of [...goldMines, ...astarMines]) {
        if (!m) continue;
        clearTileEntity(Math.floor(Number(m.gx)), Math.floor(Number(m.gy)), m);
    }

    if (customMapOn()) {
        const [at, star] = customMapMines(mineLimit);
        placeMines(at, star);
        return;
    }
    let [totalGold, totalAstar] = mapMineCounts();
    let totalMines = totalGold + totalAstar;
    if (totalMines <= 0) return;

    // Every map type is a shape that holds the mines the host asked for (the
    // density: a share of the map's tiles) and a pattern of the two
    // resources of its own:
    //   order(gx, gy)  the lower, the sooner a tile is taken: the first
    //                  totalMines tiles are the mines, so more of them make
    //                  the shape bigger (thicker arms, a wider ring, bigger
    //                  islands), never denser or sparser;
    //   score(gx, gy)  the higher, the sooner a taken tile is a \u2605 mine:
    //                  the first totalAstar by it are, the rest energy, so
    //                  both counts are exact whatever the pattern.
    // The patterns are the same around the map's centre or around every
    // spawn, so no player starts with only one resource in reach.
    let L = mapMineLayout(), margin = L.margin, centerX = L.cx, centerY = L.cy, centreDist = mapCentreDist(centerX, centerY);
    // (Room for a base around every spawn, whatever the density: more of
    // it on bigger maps.)
    let spawnSafeRadius = Math.max(4, Math.min(8, Math.round(L.mapMin * 0.1)));
    let share = totalAstar / totalMines;
    let jitter = amount => amount * rng();
    // Around bodies (islets, a sun and its planets): a tile belongs to the
    // nearest body by its distance in that body's radii.
    let bodies = null;
    let nearestBody = (gx, gy) => {
        let best = null, bestD = Infinity;
        for (let body of bodies) {
            let d = detHypot(gx - body.cx, gy - body.cy) / body.r;
            if (d < bestD) { bestD = d; best = body; }
        }
        return [best, bestD];
    };
    // (A body grows to its `most` tiles of radius at most.)
    let bodyOrder = (gx, gy) => { let [body, d] = nearestBody(gx, gy); return d * body.r > body.most ? Infinity : d + jitter(0.02); };
    let bodyScore = (gx, gy) => { let [body, d] = nearestBody(gx, gy); let rim = Math.min(1, d) * 0.4; return body.astar ? 1 - rim : rim; };
    let order, score;

    if (MAP_TYPE === 'arena') {
        // A ring along the edge, wider with more mines; around it the two
        // resources in wedges (eight pairs).
        order = (gx, gy) => { let e = Math.min(gx - margin, gy - margin, GRID_W - 1 - margin - gx, GRID_H - 1 - margin - gy); return e > L.ringMost ? Infinity : e + jitter(0.9); };
        score = (gx, gy) => { let t = (detAtan2(gy - centerY, gx - centerX) / (Math.PI * 2) + 1) * 8; return 1 - (t - Math.floor(t)) + jitter(0.01); };
    } else if (MAP_TYPE === 'island') {
        // One island in the middle, bigger with more mines; the resources
        // in rings.
        let band = Math.max(3, Math.round(L.islandR / 4));
        order = (gx, gy) => { let d = centreDist(gx, gy); return d > L.islandMost ? Infinity : d + jitter(0.9); };
        score = (gx, gy) => { let t = centreDist(gx, gy) / band; return 1 - (t - Math.floor(t)) + jitter(0.01); };
    } else if (MAP_TYPE === 'islands') {
        // (The islets laid out with the void, if it was: mapIsletBodies.)
        bodies = MAP_VOID.bodies || mapIsletBodies((spawnTiles && spawnTiles.length > 0) ? spawnTiles : pickEdgePlayerSpawns(2), L, totalGold, totalAstar);
        order = bodyOrder; score = bodyScore;
    } else if (MAP_TYPE === 'solar_system') {
        bodies = MAP_VOID.bodies || mapSolarBodies(L, totalGold, totalAstar);
        order = bodyOrder; score = bodyScore;
    } else if (MAP_TYPE === 'crossroads') {
        // Two roads of mines crossing in the middle, thicker with more
        // mines; along them lines of one resource, then of the other.
        let line = Math.max(2, Math.round(L.armHalf / 3));
        let off = (gx, gy) => Math.min(Math.abs(gx - centerX), Math.abs(gy - centerY));
        order = (gx, gy) => { let o = off(gx, gy); return o > L.armMost ? Infinity : o + jitter(0.9); };
        score = (gx, gy) => { let t = off(gx, gy) / (line * 2); return 1 - (t - Math.floor(t)) + jitter(0.01); };
    } else if (MAP_TYPE === 'circle') {
        // The arena's ring, along the circle's edge (generateVoid).
        let R = MAP_VOID.circleR;
        order = (gx, gy) => { let e = R - centreDist(gx, gy); return e > L.ringMost ? Infinity : e + jitter(0.9); };
        score = (gx, gy) => { let t = (detAtan2(gy - centerY, gx - centerX) / (Math.PI * 2) + 1) * 8; return 1 - (t - Math.floor(t)) + jitter(0.01); };
    } else if (MAP_TYPE === 'maze' || MAP_TYPE === 'rivers') {
        // Along the void's banks (the maze's walls, the rivers), as deep as
        // the density asks while the ways keep room; patches of each resource.
        let dist = mapVoidDistance(), most = MAP_TYPE === 'maze' ? Math.max(1, Math.floor(MAP_VOID.pitch / 4)) : Math.max(2, Math.round(L.mapMin * 0.06));
        let patches = mapNoise(Math.max(4, L.mapMin / 10));
        order = (gx, gy) => { let d = dist[gy * GRID_W + gx]; return d > most ? Infinity : d + jitter(0.9); };
        score = (gx, gy) => patches(gx, gy);
    } else {
        // Random: anywhere, either resource.
        order = () => rng();
        score = () => rng();
    }

    let nearSpawn = MAP_TYPE !== 'arena' && MAP_TYPE !== 'circle' && spawnTiles && spawnTiles.length > 0
        ? (gx, gy) => spawnTiles.some(sp => detHypot(gx - sp.gx, gy - sp.gy) <= spawnSafeRadius) : null;
    let taken = mapTakeByOrder(order, totalMines, margin, nearSpawn);
    let k = taken.length, S = new Float64Array(k);
    for (let i = 0; i < k; i++) S[i] = score(taken[i] % GRID_W, Math.floor(taken[i] / GRID_W));
    // (Fewer tiles than mines asked for: both resources keep their share.)
    let astarCount = k >= totalMines ? totalAstar : Math.round(k * share);
    if (totalGold > 0 && totalAstar > 0 && k >= 2) astarCount = Math.max(1, Math.min(k - 1, astarCount));
    let byScore = new Int32Array(k).map((_, i) => i).sort((i, j) => S[j] - S[i] || taken[i] - taken[j]);
    let isAstar = new Uint8Array(k);
    for (let i = 0; i < astarCount; i++) isAstar[byScore[i]] = 1;
    // (Placed row by row: the mines' lists in the map's order.)
    let rowOrder = new Int32Array(k).map((_, i) => i).sort((i, j) => taken[i] - taken[j]);

    placeMines(rowOrder.map(i => taken[i]), Uint8Array.from(rowOrder, i => isAstar[i]));
}
// Mines on these tiles (a \u2605 mine where star is 1), each with its amount from the settings.
function placeMines(tiles, star) {
    let goldRange = Math.max(0, GOLD_MINE_MAX - GOLD_MINE_MIN);
    let astarRange = Math.max(0, ASTAR_MINE_MAX - ASTAR_MINE_MIN);
    for (let i = 0; i < tiles.length; i++) {
        let t = { gx: tiles[i] % GRID_W, gy: Math.floor(tiles[i] / GRID_W) };
        if (star[i]) {
            let astar = ASTAR_MINE_MIN + Math.floor(rng() * astarRange);
            let mine = Object.assign(new AstarMine(), { gx: t.gx, gy: t.gy, astar, maxAstar: astar, x: t.gx * TILE + 16, y: t.gy * TILE + 16 });
            setTileEntity(t.gx, t.gy, TILE_ENTITY_ASTARMINE, mine);
        } else {
            let gold = GOLD_MINE_MIN + Math.floor(rng() * goldRange);
            let mine = Object.assign(new GoldMine(), { gx: t.gx, gy: t.gy, gold, maxGold: gold, x: t.gx * TILE + 16, y: t.gy * TILE + 16 });
            setTileEntity(t.gx, t.gy, TILE_ENTITY_GOLDMINE, mine);
        }
        cellType[(grid[t.gy][t.gx]) - 1] = TYPE_WALL;
        if (typeof simMoveTileTypeChanged === 'function') simMoveTileTypeChanged(t.gx, t.gy);
    }
}

// The bodies the islands' and the solar system's mines grow as (their
// centres, radii, resource, most radius), laid out before the void when there
// is void (it keeps off them) and before the mines otherwise.
// (A radius whose discs, n of them, hold `count` tiles together.)
function mapDiscRadius(count, n) { return Math.max(1.2, Math.sqrt(Math.max(1, count) / Math.max(1, n) / Math.PI)); }

// Islands: every player has four islets around a point between its spawn and
// the centre, each of one resource (two and two, across from each other),
// bigger with more mines.
function mapIsletBodies(anchors, L, totalGold, totalAstar) {
    let most = L.mapMin * mapBodyMost(0.13, 0.17);
    let rG = Math.min(mapDiscRadius(totalGold, anchors.length * 2), most), rA = Math.min(mapDiscRadius(totalAstar, anchors.length * 2), most);
    let reach = (rG + rA) * 0.72 + 1.5, bodies = [];
    for (let sp of anchors) {
        // (The same way off for every player, toward the centre: far enough
        // that no islet is cut off by the map's edge, from a corner either,
        // while there is room.)
        let room = (reach + Math.max(rG, rA) + L.margin + 1) * Math.SQRT2, toCentre = detHypot(L.cx - sp.gx, L.cy - sp.gy);
        let along = Math.min(room, toCentre * 0.9) / Math.max(1, toCentre);
        let cx = sp.gx + (L.cx - sp.gx) * along, cy = sp.gy + (L.cy - sp.gy) * along;
        let toward = detAtan2(L.cy - cy, L.cx - cx) + Math.PI / 4;
        for (let i = 0; i < 4; i++) {
            let astar = totalAstar > 0 && (totalGold <= 0 || i % 2 === 1), ang = toward + i * Math.PI / 2;
            bodies.push({ cx: cx + detCos(ang) * reach, cy: cy + detSin(ang) * reach, r: astar ? rA : rG, astar, most });
        }
    }
    return bodies;
}

// Solar system: a sun of energy in the middle and planets on four orbits,
// each of one resource (★ and energy in turn along an orbit), all bigger
// with more mines.
function mapSolarBodies(L, totalGold, totalAstar) {
    let half = Math.max(4, L.mapMin / 2 - L.margin - 1), sx = mapStretchX(), sy = mapStretchY();
    let orbits = [[0.3, 4], [0.5, 6], [0.72, 8], [0.92, 10]];
    let planets = 0; for (let [, n] of orbits) planets += n;
    let astarPlanets = totalAstar > 0 ? (totalGold > 0 ? planets / 2 : planets) : 0, goldPlanets = planets - astarPlanets;
    let sunGold = totalGold > 0 ? Math.round(totalGold * (goldPlanets > 0 ? 0.45 : 1)) : 0;
    let rSun = mapDiscRadius(sunGold > 0 ? sunGold : totalAstar * 0.3, 1);
    let rG = mapDiscRadius(totalGold - sunGold, goldPlanets), rA = mapDiscRadius(sunGold > 0 ? totalAstar : totalAstar * 0.7, astarPlanets);
    let bodies = [{ cx: L.cx, cy: L.cy, r: rSun, astar: totalGold <= 0, most: L.mapMin * mapBodyMost(0.16, 0.26) }];
    for (let [at, n] of orbits) {
        let phase = rng() * Math.PI * 2;
        for (let i = 0; i < n; i++) {
            let astar = totalAstar > 0 && (totalGold <= 0 || i % 2 === 0), ang = phase + i * Math.PI * 2 / n;
            bodies.push({ cx: L.cx + detCos(ang) * half * at * sx, cy: L.cy + detSin(ang) * half * at * sy, r: astar ? rA : rG, astar, most: L.mapMin * mapBodyMost(0.07, 0.12) });
        }
    }
    return bodies;
}

// Every player starts near both resources (when the map has both): each
// spawn moves to the nearest free tile, with a little room around it, that
// has an energy mine and a ★ mine within a few tiles (the fewest tiles
// that any tile of the map offers, from SPAWN_RESOURCE_REACH up), keeping
// its distance to the other players' spawns. The same rule for every
// player, on patterns that are the same around the centre or around each
// spawn: nobody starts in a corner of nothing.
// (Room for a base: SPAWN_CLEAR free tiles every way, and most of the
// tiles within SPAWN_OPEN free: beside the mines, not in a pocket of them.)
const SPAWN_RESOURCE_REACH = 6, SPAWN_CLEAR = 3, SPAWN_OPEN = 8, SPAWN_OPEN_SHARE = 0.62;
function settleSpawnsNearResources(spawns) {
    if (customMapOn()) return spawns;
    if (!Array.isArray(spawns) || spawns.length === 0 || goldMines.length === 0 || astarMines.length === 0) return spawns;
    const W = GRID_W, H = GRID_H, n = W * H;
    // Distance (in tiles, the larger of dx and dy) to the nearest mine of each kind, up to a cap.
    const CAP = Math.max(8, Math.min(48, Math.floor(Math.min(W, H) / 3)));
    const dist = mines => {
        const d = new Uint8Array(n).fill(CAP + 1);
        let frontier = [];
        for (const m of mines) { const i = m.gy * W + m.gx; if (d[i] !== 0) { d[i] = 0; frontier.push(i); } }
        for (let step = 1; step <= CAP && frontier.length; step++) {
            const next = [];
            for (const i of frontier) {
                const x = i % W, y = (i - x) / W;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    const nx = x + dx, ny = y + dy;
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                    const j = ny * W + nx;
                    if (d[j] > step) { d[j] = step; next.push(j); }
                }
            }
            frontier = next;
        }
        return d;
    };
    const dG = dist(goldMines), dA = dist(astarMines);
    // (Free tiles in any box: a summed table.)
    const sum = new Int32Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) for (let x = 0, run = 0; x < W; x++) {
        const c = grid[y] && grid[y][x];
        run += c && cellType[(c) - 1] === TYPE_FLOOR ? 1 : 0;
        sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + run;
    }
    const open = (gx, gy) => {
        const x0 = Math.max(0, gx - SPAWN_OPEN), y0 = Math.max(0, gy - SPAWN_OPEN), x1 = Math.min(W, gx + SPAWN_OPEN + 1), y1 = Math.min(H, gy + SPAWN_OPEN + 1);
        const free = sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0];
        return free >= SPAWN_OPEN_SHARE * (2 * SPAWN_OPEN + 1) * (2 * SPAWN_OPEN + 1);
    };
    const clear = (gx, gy) => {
        for (let dy = -SPAWN_CLEAR; dy <= SPAWN_CLEAR; dy++) for (let dx = -SPAWN_CLEAR; dx <= SPAWN_CLEAR; dx++) {
            const x = gx + dx, y = gy + dy;
            if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
            const c = grid[y] && grid[y][x];
            if (!c || cellType[(c) - 1] !== TYPE_FLOOR) return false;
        }
        return true;
    };
    // (Apart: most of what the original spawns were, never under a few tiles.)
    let apart = Infinity;
    for (let i = 0; i < spawns.length; i++) for (let j = i + 1; j < spawns.length; j++) apart = Math.min(apart, detHypot(spawns[i].gx - spawns[j].gx, spawns[i].gy - spawns[j].gy));
    apart = Number.isFinite(apart) ? Math.max(6, apart * 0.6) : 0;
    const out = [];
    for (let k = 0; k < spawns.length; k++) {
        const sp = spawns[k];
        let best = null, bestNeed = Infinity, bestD = Infinity;
        for (let gy = 1 + SPAWN_CLEAR; gy < H - 1 - SPAWN_CLEAR; gy++) for (let gx = 1 + SPAWN_CLEAR; gx < W - 1 - SPAWN_CLEAR; gx++) {
            const i = gy * W + gx, need = Math.max(SPAWN_RESOURCE_REACH, dG[i], dA[i]);
            if (need > CAP || need > bestNeed) continue;
            const d = detHypot(gx - sp.gx, gy - sp.gy);
            if (need === bestNeed && d >= bestD) continue;
            if (!open(gx, gy) || !clear(gx, gy)) continue;
            let ok = true;
            for (let j = 0; ok && j < spawns.length; j++) {
                if (j === k) continue;
                const o = j < k ? out[j] : spawns[j];
                if (detHypot(gx - o.gx, gy - o.gy) < apart) ok = false;
            }
            if (!ok) continue;
            best = { gx, gy }; bestNeed = need; bestD = d;
        }
        out.push(best || sp);
    }
    return out;
}

// The numbers of a map's layout that its mines and its spawns share: how
// wide the arena's ring, how big the island, how thick the crossroads' arms
// have to be for the mines the host asked for (their density).
function mapMineLayout() {
    let [gold, astar] = mapMineCounts(), total = gold + astar;
    let margin = 1, mapMin = Math.min(GRID_W, GRID_H), iw = GRID_W - 2 * margin, ih = GRID_H - 2 * margin;
    let most = Math.max(1, Math.floor(mapMin / 2) - 2);
    let ring = 1;
    while (ring < most && iw * ih - Math.max(0, iw - 2 * ring) * Math.max(0, ih - 2 * ring) < total) ring++;
    let arm = 0;
    while (arm < most && (2 * arm + 1) * (iw + ih) - (2 * arm + 1) * (2 * arm + 1) < total) arm++;
    return {
        total, margin, mapMin, cx: (GRID_W - 1) / 2, cy: (GRID_H - 1) / 2,
        // The most each shape grows to, whatever the density asks for (the
        // mines past it are left out): the arena keeps its middle, the
        // island a shore around it, the crossroads their four fields.
        ringMost: Math.max(2, Math.floor(mapMin * 0.3)), islandMost: Math.max(3, mapMin * 0.36), armMost: Math.max(1, Math.floor(mapMin * 0.2)),
        arenaRing: Math.max(2, Math.min(ring, Math.floor(mapMin * 0.3))), armHalf: Math.max(1, Math.min(arm, Math.floor(mapMin * 0.2))),
        islandR: Math.max(3, Math.min(most, mapMin * 0.36, Math.ceil(Math.sqrt(total / Math.PI / (mapStretchX() * mapStretchY())))))
    };
}

function pickRandomPlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let margin = 2;
    let minSpawnSeparation = Math.max(8, Math.floor((GRID_W + GRID_H) / 2 * (teamCount <= 3 ? 0.28 : 0.18)));

    function randomFloorTile() {
        for (let i = 0; i < 120; i++) {
            let gx = margin + Math.floor(rng() * Math.max(1, GRID_W - margin * 2));
            let gy = margin + Math.floor(rng() * Math.max(1, GRID_H - margin * 2));
            if (gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H && cellType[(grid[gy][gx]) - 1] === TYPE_FLOOR) {
                return { gx, gy };
            }
        }
        return null;
    }

    for (let att = 0; att < 240; att++) {
        let picks = [];
        let ok = true;
        for (let i = 0; i < teamCount; i++) {
            let tile = randomFloorTile();
            if (!tile) { ok = false; break; }
            let tooClose = picks.some(p => (Math.abs(p.gx - tile.gx) + Math.abs(p.gy - tile.gy)) < minSpawnSeparation);
            if (tooClose) { ok = false; break; }
            picks.push(tile);
        }
        if (ok && picks.length === teamCount) return picks;
    }

    let fallback = [];
    for (let i = 0; i < teamCount; i++) {
        let t = i / teamCount;
        let gx = Math.max(1, Math.min(GRID_W - 2, Math.floor((GRID_W - 2) * t) + 1));
        let gy = (i % 2 === 0) ? Math.max(1, Math.min(GRID_H - 2, 3)) : Math.max(1, Math.min(GRID_H - 2, GRID_H - 4));
        fallback.push({ gx, gy });
    }
    return fallback;
}

// (On a longer map, where the first spawn came down by chance decides more: each in turn moved to the tile farthest
// from the others, so that they end up at its ends and not one in its middle. A square map: as they are.)
function mapSpreadSpawns(picks, candidates) {
    if (GRID_W === GRID_H) return picks;
    for (let k = 0; k < picks.length; k++) {
        let best = picks[k], bestD = -1;
        for (const c of candidates) {
            let d = Infinity;
            for (let j = 0; j < picks.length; j++) if (j !== k) d = Math.min(d, detHypot(c.gx - picks[j].gx, c.gy - picks[j].gy));
            if (d > bestD) { bestD = d; best = c; }
        }
        picks[k] = best;
    }
    return picks;
}

function pickEdgePlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let margin = 2;
    let candidates = [];
    for (let gy = margin; gy < GRID_H - margin; gy++) {
        for (let gx = margin; gx < GRID_W - margin; gx++) {
            if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) continue;
            let edgeDist = Math.min(gx - margin, gy - margin, (GRID_W - 1 - margin) - gx, (GRID_H - 1 - margin) - gy);
            if (edgeDist <= 1) candidates.push({ gx, gy });
        }
    }
    if (!candidates.length) return pickRandomPlayerSpawns(teamCount);

    let picks = [];
    let first = candidates[Math.floor(rng() * candidates.length)];
    picks.push(first);
    while (picks.length < teamCount) {
        let best = null;
        let bestScore = -1;
        for (let c of candidates) {
            if (picks.some(p => p.gx === c.gx && p.gy === c.gy)) continue;
            let nearest = Infinity;
            for (let p of picks) {
                let d = detHypot(c.gx - p.gx, c.gy - p.gy);
                if (d < nearest) nearest = d;
            }
            if (nearest > bestScore) {
                bestScore = nearest;
                best = c;
            }
        }
        if (!best) break;
        picks.push(best);
    }

    if (picks.length < teamCount) return pickRandomPlayerSpawns(teamCount);
    return mapSpreadSpawns(picks, candidates);
}

function pickIslandPlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let centerX = (GRID_W - 1) / 2;
    let centerY = (GRID_H - 1) / 2;
    // (Outside the island, however big the density made it.)
    // (And beyond the lagoon round it, generateVoid.)
    let radius = Math.max(6, Math.floor(Math.min(GRID_W, GRID_H) * 0.34), Math.min(Math.floor(Math.min(GRID_W, GRID_H) / 2) - 3, Math.max(mapMineLayout().islandR + 5, MAP_VOID.ringOut + SPAWN_CLEAR + 3)));
    let picks = [];
    for (let i = 0; i < teamCount; i++) {
        let ang = (Math.PI * 2 * i) / teamCount + (GRID_H > GRID_W ? Math.PI / 2 : 0);
        let gx = Math.round(centerX + detCos(ang) * radius * mapStretchX());
        let gy = Math.round(centerY + detSin(ang) * radius * mapStretchY());
        gx = Math.max(1, Math.min(GRID_W - 2, gx));
        gy = Math.max(1, Math.min(GRID_H - 2, gy));
        if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) {
            let n = findNearestWalkable(gx, gy, centerX, centerY);
            gx = n.x; gy = n.y;
        }
        picks.push({ gx, gy });
    }
    return picks;
}

function pickIslandsPlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let margin = 1;
    let candidates = [];
    for (let gy = margin; gy < GRID_H - margin; gy++) {
        for (let gx = margin; gx < GRID_W - margin; gx++) {
            if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) continue;
            let edgeDist = Math.min(gx - margin, gy - margin, (GRID_W - 1 - margin) - gx, (GRID_H - 1 - margin) - gy);
            if (edgeDist <= 1) candidates.push({ gx, gy });
        }
    }
    if (!candidates.length) return pickEdgePlayerSpawns(teamCount);

    let picks = [];
    let first = candidates[Math.floor(rng() * candidates.length)];
    picks.push(first);
    while (picks.length < teamCount) {
        let best = null;
        let bestScore = -1;
        for (let c of candidates) {
            if (picks.some(p => p.gx === c.gx && p.gy === c.gy)) continue;
            let nearest = Infinity;
            for (let p of picks) {
                let d = detHypot(c.gx - p.gx, c.gy - p.gy);
                if (d < nearest) nearest = d;
            }
            if (nearest > bestScore) {
                bestScore = nearest;
                best = c;
            }
        }
        if (!best) break;
        picks.push(best);
    }

    if (picks.length < teamCount) return pickEdgePlayerSpawns(teamCount);
    return mapSpreadSpawns(picks, candidates);
}

function pickArenaPlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let margin = 1;
    // (Just inside the ring of mines, as wide as the density made it.)
    // (Never nearer the edge than a sixth of the map: where they stood
    // before the ring followed the density.)
    let ringWidth = Math.min(Math.max(2, Math.floor(Math.min(GRID_W, GRID_H) / 2) - 4), mapMineLayout().arenaRing);
    let targetEdgeDist = Math.max(ringWidth + 2, Math.max(2, Math.floor(Math.min(GRID_W, GRID_H) * 0.16)) + 1);
    let candidates = [];

    for (let gy = margin; gy < GRID_H - margin; gy++) {
        for (let gx = margin; gx < GRID_W - margin; gx++) {
            if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) continue;
            let edgeDist = Math.min(gx, gy, GRID_W - 1 - gx, GRID_H - 1 - gy);
            if (edgeDist === targetEdgeDist) candidates.push({ gx, gy });
        }
    }

    if (!candidates.length) {
        for (let gy = margin; gy < GRID_H - margin; gy++) {
            for (let gx = margin; gx < GRID_W - margin; gx++) {
                if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) continue;
                let edgeDist = Math.min(gx, gy, GRID_W - 1 - gx, GRID_H - 1 - gy);
                if (Math.abs(edgeDist - targetEdgeDist) <= 1) candidates.push({ gx, gy });
            }
        }
    }

    if (!candidates.length) return pickEdgePlayerSpawns(teamCount);

    let picks = [];
    let first = candidates[Math.floor(rng() * candidates.length)];
    picks.push(first);
    while (picks.length < teamCount) {
        let best = null;
        let bestScore = -1;
        for (let c of candidates) {
            if (picks.some(p => p.gx === c.gx && p.gy === c.gy)) continue;
            let nearest = Infinity;
            for (let p of picks) {
                let d = detHypot(c.gx - p.gx, c.gy - p.gy);
                if (d < nearest) nearest = d;
            }
            if (nearest > bestScore) {
                bestScore = nearest;
                best = c;
            }
        }
        if (!best) break;
        picks.push(best);
    }

    if (picks.length < teamCount) return pickEdgePlayerSpawns(teamCount);
    return mapSpreadSpawns(picks, candidates);
}

// Crossroads: between the roads, every player as far from them as the next
// (around the centre, from a diagonal on).
function pickCrossroadsPlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let L = mapMineLayout(), half = L.mapMin / 2 - 2;
    let off = Math.min(half - 2, L.armHalf + 2 + Math.max(0, half - L.armHalf - 4) * 0.5);
    let picks = [];
    for (let i = 0; i < teamCount; i++) {
        let ang = Math.PI / 4 + (Math.PI * 2 * i) / teamCount;
        // (On the square through the diagonals' points: the same distance
        // from the nearer road for two and for four players.)
        let c = detCos(ang), sn = detSin(ang), k = off / Math.max(Math.abs(c), Math.abs(sn), 1e-6) * Math.SQRT1_2 * Math.SQRT2;
        let gx = Math.max(2, Math.min(GRID_W - 3, Math.round(L.cx + c * k * mapStretchX())));
        let gy = Math.max(2, Math.min(GRID_H - 3, Math.round(L.cy + sn * k * mapStretchY())));
        if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) { let n = findNearestWalkable(gx, gy, L.cx, L.cy); gx = n.x; gy = n.y; }
        picks.push({ gx, gy });
    }
    return picks;
}

// Circle: just inside the ring of mines along the circle's edge, as the
// arena's are inside its ring; evenly around the centre.
function pickCirclePlayerSpawns(teamCount = 2) {
    teamCount = Math.max(2, Math.min(8, Math.floor(teamCount || 2)));
    let L = mapMineLayout(), inset = Math.max(L.arenaRing + 2, Math.floor(L.mapMin * 0.16) + 1);
    let radius = Math.max(3, MAP_VOID.circleR - inset), phase = rng() * Math.PI * 2, picks = [];
    // (A longer one: from near its ends.)
    if (GRID_W !== GRID_H) phase = (GRID_H > GRID_W ? Math.PI / 2 : 0) + (phase / Math.PI - 1) * 0.3;
    for (let i = 0; i < teamCount; i++) {
        let ang = phase + (Math.PI * 2 * i) / teamCount;
        let gx = Math.max(1, Math.min(GRID_W - 2, Math.round(L.cx + detCos(ang) * radius * mapStretchX())));
        let gy = Math.max(1, Math.min(GRID_H - 2, Math.round(L.cy + detSin(ang) * radius * mapStretchY())));
        if (cellType[(grid[gy][gx]) - 1] !== TYPE_FLOOR) { let n = findNearestWalkable(gx, gy, L.cx, L.cy); gx = n.x; gy = n.y; }
        picks.push({ gx, gy });
    }
    return picks;
}

// (Each added: the floor tile farthest from the others, a little off the map's edge.)
function mapMoreSpawns(spawns, teamCount) {
    const out = spawns.map(s => ({ gx: s.gx, gy: s.gy }));
    while (out.length < teamCount) {
        let best = null, bestD = -1;
        for (let gy = 2; gy < GRID_H - 2; gy++) for (let gx = 2; gx < GRID_W - 2; gx++) {
            if (cellType[gy * GRID_W + gx] !== TYPE_FLOOR) continue;
            let d = Infinity;
            for (const o of out) d = Math.min(d, (gx - o.gx) * (gx - o.gx) + (gy - o.gy) * (gy - o.gy));
            if (d > bestD) { bestD = d; best = { gx, gy }; }
        }
        out.push(best || { ...out[0] });
    }
    return out;
}

function pickPlayerSpawns(teamCount = 2) {
    // (Laid out with the void, which kept off them: generateVoid.)
    if (MAP_VOID.spawns && MAP_VOID.spawns.length >= teamCount) return MAP_VOID.spawns.slice(0, teamCount).map(r => ({ gx: r.gx, gy: r.gy }));
    // (A drawn map with fewer places than there are players: the rest anywhere on its floor.)
    if (customMapOn()) return mapMoreSpawns(MAP_VOID.spawns || [], teamCount);
    if (MAP_TYPE === 'circle') return pickCirclePlayerSpawns(teamCount);
    if (MAP_TYPE === 'crossroads') return pickCrossroadsPlayerSpawns(teamCount);
    if (MAP_TYPE === 'arena') return pickArenaPlayerSpawns(teamCount);
    if (MAP_TYPE === 'solar_system') return pickEdgePlayerSpawns(teamCount);
    if (MAP_TYPE === 'islands') return pickIslandsPlayerSpawns(teamCount);
    if (MAP_TYPE === 'island') return pickIslandPlayerSpawns(teamCount);
    return pickRandomPlayerSpawns(teamCount);
}
