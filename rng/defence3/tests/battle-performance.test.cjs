const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const renderer = read('src/audio_visual/renderer.js');
const worker = read('src/things/worker.js');
function functionSource(source, name) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf('\nfunction ', start + 1);
    // (Ended by a newline: a last comment line must not swallow the next source.)
    return source.slice(start, end < 0 ? undefined : end) + '\n';
}

// Worker target picks (worker.js _pickDistributedWorkerCandidate): a target
// is exclusive by its reservation slot alone (every live worker's target is
// reserved; a dead holder's slot reads free). Against a reference that finds
// each slot's holder by scanning the units; the pick itself walks no unit
// list. Reservations change between searches within a tick.
let visits = 0;
const allUnits = [], byId = new Map();
const wc = vm.createContext({ perMatch: f => f(),
    TILE: 32, GRID_W: 80, GRID_H: 64, RESOURCE_COLLECTOR_UNIT_KEYS: ['collector', 'astar_collector'],
    units: { *[Symbol.iterator]() { for (const u of allUnits) { visits++; yield u; } } },
    getUnitById: id => byId.get(id) || null
});
vm.runInContext(worker, wc);
vm.runInContext('workerReservedTiles = workerReservedTable();', wc);
const referencePick = vm.runInContext('(' + functionSource(worker, '_pickDistributedWorkerCandidate')
    .replace('_canAssignWorkerTargetExclusive(u, c.target, targetType, conflictCache)', 'referenceExclusive(u, c.target, targetType)') + ')', wc);
const slotOf = (t, type) => wc._getWorkerReservationSlotIndex(t, type);
const RT = () => vm.runInContext('workerReservedTiles', wc);
wc.referenceExclusive = (u, target, type) => {
    if (u.workerTarget === target && (type === null || u.workerTargetType === type)) return true;
    const s = slotOf(target, u.workerType);
    if (s < 0) return true;
    let holder = null;
    for (const o of allUnits) if (o.id === RT()[s] && !o.dead) holder = o;
    if (!holder) return true;
    return holder === u || holder.owner !== u.owner || holder.workerType !== u.workerType;
};
const reserve = (u, t) => { const s = slotOf(t, u.workerType); if (s >= 0 && !(RT()[s] > 0)) wc.workerReservedSet(s, u); };
const release = (u, t) => { const s = slotOf(t, u.workerType); if (s >= 0 && RT()[s] === u.id) wc.workerReservedSet(s, null); };
const candidates = Array.from({ length: 600 }, (_, i) => ({
    target: { gx: i % 80, gy: Math.floor(i / 80), id: i, x: i % 80 * 32, y: Math.floor(i / 80) * 32 },
    targetType: i % 3 ? null : 'queue', dist: (i * 23) % 700
}));
for (let i = 0; i < 1200; i++) {
    const u = { id: i + 2, owner: i % 3, workerType: ['builder', 'healer', 'researcher'][Math.floor(i / 3) % 3],
        dead: i % 19 === 0, workerTarget: i % 7 === 0 ? null : candidates[(i * 7) % candidates.length].target };
    allUnits.push(u); byId.set(u.id, u);
    if (!u.dead && u.workerTarget) reserve(u, u.workerTarget);
}
const searching = { id: 1, owner: 0, workerType: 'builder' };
byId.set(1, searching);
const expected = referencePick(searching, candidates);
visits = 0;
assert.equal(wc._pickDistributedWorkerCandidate(searching, candidates), expected);
for (let i = 0; i < 20; i++) assert.equal(wc._pickDistributedWorkerCandidate(searching, candidates), expected);
assert.equal(visits, 0, 'the pick walks no unit list');
for (let i = 0; i < 40; i++) {
    searching.owner = i % 3;
    searching.workerType = ['builder', 'healer', 'researcher'][i % 3];
    searching.workerTarget = i % 2 ? candidates[i].target : null;
    searching.workerTargetType = candidates[i].targetType;
    const a = allUnits[i];
    a.dead = !a.dead;
    if (!a.dead && a.workerTarget) reserve(a, a.workerTarget);
    const b = allUnits[i + 1];
    if (b.workerTarget) release(b, b.workerTarget);
    b.workerTarget = candidates[599 - i].target;
    if (!b.dead) reserve(b, b.workerTarget);
    wc._invalidateWorkerTargetLoadCache();
    // A slot taken by another worker (same team or not).
    const c = allUnits[i + 2], s = slotOf(candidates[i + 5].target, c.workerType);
    if (s >= 0) wc.workerReservedSet(s, c);
    assert.equal(wc._pickDistributedWorkerCandidate(searching, candidates), referencePick(searching, candidates), 'pick ' + i);
}

// Reference: a deliberately redundant tile union, and both propagation
// sweeps over every tile of the map (no bounds). Source collection is shared.
const visibility = functionSource(renderer, 'computeVisibilityGridForPlayer');
const unionStart = visibility.indexOf('    // The range caches');
const unionEnd = visibility.indexOf('    // Values fall by one per tile', unionStart);
assert.ok(unionStart >= 0 && unionEnd > unionStart);
const referenceVisibility = visibility.slice(0, unionStart) + `
    for (const [areaId, range] of areaRangeBySourceArea) {
        for (const cell of getGridCellsWithinAreaDistance(areaId, Math.floor(Math.max(0, Number(range) || 0)))) {
            includedTiles[Math.floor(cell / GRID_W)][cell % GRID_W] = 1;
        }
    }
    const inc = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H && includedTiles[y][x];
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
        if (!includedTiles[y][x]) { vis[y][x] = 0; continue; }
        let v = vis[y][x];
        for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) if (inc(x + dx, y + dy)) v = Math.max(v, vis[y + dy][x + dx] - 1);
        vis[y][x] = v;
    }
    for (let y = GRID_H - 1; y >= 0; y--) for (let x = GRID_W - 1; x >= 0; x--) {
        if (!includedTiles[y][x]) { vis[y][x] = 0; continue; }
        let v = vis[y][x];
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (inc(x + dx, y + dy)) v = Math.max(v, vis[y + dy][x + dx] - 1);
        vis[y][x] = v;
    }
}
`;
const areas = Array.from({ length: 64 }, () => []);
for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) areas[Math.floor(y / 8) * 8 + Math.floor(x / 8)].push(y * 64 + x);
const world = {
    TILE: 32, GRID_W: 64, GRID_H: 64, AREA_UNIT_TILE_EQUIVALENT: 4,
    // (Area steps: data_static.js areaSteps / areaStepsVisionTiles.)
    areaSteps: v => { v = Number(v); return v > 0 ? Math.min(63, Math.floor(v + 1e-9)) : 0; }, areaStepsVisionTiles: k => Math.max(0.6, k) * 4,
    units: [], towers: [], barracks: [], collectorSpawners: [], gridCellsByArea: areas,
    grid: Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({}))),
    getEntityEffectiveVisibilityRangeArea: b => b.range ?? b.currentStats?.visionRange ?? b.preComputed?.visionRangeArea ?? .6,
    getAreaIdAtTile(x, y) { return x < 0 || y < 0 || x >= 64 || y >= 64 ? -1 : Math.floor(y / 8) * 8 + Math.floor(x / 8); },
    getAreaIdAtWorld(x, y) { return x < 0 || y < 0 || x >= 2048 || y >= 2048 ? -1 : Math.floor(y / 256) * 8 + Math.floor(x / 256); },
    getAreaIdsWithinDistance(area, range) {
        return areas.map((_, i) => i).filter(i => Math.abs(i % 8 - area % 8) + Math.abs(Math.floor(i / 8) - Math.floor(area / 8)) <= range);
    },
    getGridCellsWithinAreaDistance(area, range) { return this.getAreaIdsWithinDistance(area, range).flatMap(i => areas[i]); }
};
// Global calls do not bind the context as `this` in every VM configuration.
world.getGridCellsWithinAreaDistance = (area, range) => world.getAreaIdsWithinDistance(area, range).flatMap(i => areas[i]);
for (let i = 0; i < 1200; i++) world.units.push({
    owner: i % 3, x: (i * 113) % 2048, y: (i * 73) % 2048,
    watched: i % 2, watchedByTeam: (i + 1) % 3, preComputed: { visionRangeArea: 2 + i % 3 * .5 }
});
world.towers = world.units.slice(0, 200).map(u => ({ ...u, energy: 10, currentStats: { visionRange: 2 } }));
world.barracks = world.units.slice(200, 400).map(u => ({ ...u, energy: 10, range: 1.5 }));
world.collectorSpawners = world.units.slice(400, 600).map(u => ({ ...u, energy: 10, range: 2 }));
for (let i = 0; i < 64; i++) world.grid[i][i] = { owner: i % 3, item: { gx:i, gy:i, energy: 10, watched: i % 2, watchedByTeam: (i + 1) % 3 } };
const vc = vm.createContext({ perMatch: f => f(), ...world }), refVc = vm.createContext({ perMatch: f => f(), ...world });
vm.runInContext("var renderCellItem=c=>c&&c.item,renderCellValue=(c,f)=>c&&c[f],renderCellItemOwner=c=>c&&c.item&&Number.isInteger(c.item.owner)&&c.item.owner>=0?c.item.owner:c&&c.owner,cellItemGet=c=>c&&c.item;",vc); // (Object cells: this fixture's grid.)
vm.runInContext("var renderCellItem=c=>c&&c.item,renderCellValue=(c,f)=>c&&c[f],renderCellItemOwner=c=>c&&c.item&&Number.isInteger(c.item.owner)&&c.item.owner>=0?c.item.owner:c&&c.owner,cellItemGet=c=>c&&c.item;",refVc); // (Object cells: this fixture's grid.)
const sourceAreas = functionSource(read('src/data/data_state.js'), 'addVisibilitySourceAreas');
vm.runInContext(sourceAreas, vc);
vm.runInContext(sourceAreas, refVc);
// Reverse index order, include stale entries and non-floor entities. The
// exhaustive reference must still agree bit-for-bit for every player.
vc._activeTileEntities = new Set(world.grid.map((row,i) => row[i].item).reverse());
vc._activeTileEntities.add({gx:0,gy:0,energy:100});
vc._activeTileEntities.add({gx:12,gy:13,energy:100});
vc._tileEntityVersion = 0;
vm.runInContext('let visibilityIncludedTilesScratch = [], visibilityStampScratch = [], visibilityRowSpanMinScratch = new Int32Array(0), visibilityRowSpanMaxScratch = new Int32Array(0), _cellItemsRowMajor = [], _cellItemsRowMajorVersion = -1, _cellItemsRowMajorSet = null;\n'
    + functionSource(read('src/data/data_state.js'), 'getCellItemsRowMajor')
    + functionSource(renderer, '_getVisibilityFloorItemCandidates') + visibility, vc);
vm.runInContext('let visibilityIncludedTilesScratch = [], visibilityStampScratch = [], visibilityRowSpanMinScratch = new Int32Array(0), visibilityRowSpanMaxScratch = new Int32Array(0);\n' + referenceVisibility, refVc);
const grid = () => Array.from({ length: 64 }, () => new Float32Array(64));
for (let step = 0; step < 18; step++) {
    const a = grid(), b = grid();
    vc.computeVisibilityGridForPlayer(step % 3, a);
    refVc.computeVisibilityGridForPlayer(step % 3, b);
    assert.deepEqual(a, b, 'area deduplication must preserve every Float32 visibility value');
    world.units[step].dead = true;
    world.units[step + 20].x += 64;
    world.units[step + 40].watched = 0;
    world.towers[step].underConstruction = true;
    world.grid[step][step].item.underConstruction = true;
    world.grid[step + 20][step + 20].owner = step % 3;
    // Placing a new cell item bumps the tile entity index version.
    if (step === 9) {
        const placed = { gx: 30, gy: 31, energy: 10, watched: 0 };
        world.grid[31][30] = { owner: 1, item: placed };
        vc._activeTileEntities.add(placed);
        vc._tileEntityVersion++;
    }
}

// A visible set above the cache budget (RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX) must settle, rather than continuously rasterize.
let rasterizations = 0;
const tc = vm.createContext({ perMatch: f => f(),
    RENDERER3D_TOP_TEXTURE_SIZE: 96, TILE: 32, gameTime: 5,
    shouldShowBuildingLevels: () => false, shouldShowUnitLevels: () => false,
    get3DUnitStatusGlyph: () => null, performance: { now: () => 0 },
    document: { createElement() { return { getContext() { return { setTransform() {}, clearRect() {}, save() {}, restore() {} }; } }; } }
});
vm.runInContext(renderer.slice(renderer.indexOf('let renderer3dExact2DTextureCache'), renderer.indexOf('function get3DExact2DFloorTexture')), tc);
const cacheMax = vm.runInContext('RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX', tc), panelCount = cacheMax + 476;
const panels = Array.from({ length: panelCount }, (_, i) => ({
    x: 32, y: 32, r: 8, owner: 0, unitType: 'norm', color: '#' + i.toString(16).padStart(6, '0'),
    energy: 10, preComputed: { maxEnergy: 10 }, attackFlash: 0,
    attackTarget: { x: 40, y: 40 }, draw() { rasterizations++; }
}));
const renderPanels = visiblePanels => {
    tc.begin3DTextureFrame();
    vm.runInContext('renderer3dExactUnitTextureBuildsRemaining = 1e9; renderer3dExactUnitTextureTimeRemaining = 1000;', tc);
    return visiblePanels.map(p => tc.get3DExact2DTexture(p, true));
};
const firstFrame = renderPanels(panels);
for (let frame = 0; frame < 5; frame++) {
    for (const p of panels) p.attackTarget.x += 8;
    assert.deepEqual(renderPanels(panels), firstFrame);
}
assert.equal(rasterizations, panelCount, 'no repeated rasterization for the visible set, even with moving remembered targets');
// Attacks are GPU effects, not part of a unit's panel: attacking (and
// turning to a new target) must not re-rasterize it every tick.
panels[0].attackFlash = 8;
const attackFrame = renderPanels(panels);
assert.equal(attackFrame[0], firstFrame[0], 'an attack keeps the displayed panel');
panels[0].attackTarget.x += 16;
assert.equal(renderPanels(panels)[0], attackFrame[0], 'attack direction does not invalidate the panel');
assert.equal(rasterizations, panelCount, 'attacks cause no rasterization');
for (let frame = 0; frame < 4; frame++) renderPanels(panels.slice(0, 10));
assert.equal(vm.runInContext('renderer3dExact2DTextureCache.size', tc), cacheMax, 'inactive panels return to the normal cache budget');
console.log(`PASS: worker target picks by reservation (no unit list walked, 41 searches against the scan reference); 18 visibility comparisons; ${panelCount} stable panels rasterize once across 6 frames.`);
