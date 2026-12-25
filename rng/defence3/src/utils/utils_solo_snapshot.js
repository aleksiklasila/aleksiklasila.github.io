"use strict";

// Portable scene format: public setup data, never the simulation's recovery
// codec or cached paths. Bounded JSON records avoid giant string allocations
// at millions of units. The first record is the header; the last checks counts.
const SOLO_SNAPSHOT_KIND = 'defence3-scene';
const SOLO_SNAPSHOT_VERSION = 1;
let _soloSnapshotExporting = false, _soloSnapshotImporting = false;

function buildSoloGameSnapshotParts(context) {
    if (!gameStarted || isMultiplayer) throw new Error('Snapshots are available in solo games only.');
    const parts = [], counts = { terrain: 0, areas: 0, mines: 0, buildings: 0, units: 0 };
    const emit = record => parts.push(JSON.stringify(record) + '\n');
    emit({ kind: SOLO_SNAPSHOT_KIND, version: SOLO_SNAPSHOT_VERSION, createdAt: context.createdAt,
        settings: context.settings, seed: gameSeed, width: GRID_W, height: GRID_H,
        teams: activeTeamIds, teamColors: context.teamColors, player: context.player, camera: context.camera,
        ...(simAi !== null && AI_TEAMS.length ? { ais: { teams: AI_TEAMS, setup: AI_SETUP, homes: simAi.state.homes } } : {}),
        ...(context.turns ? { turns: context.turns } : {}), sourceTick: currentTick, players: players.map(p => ({ energy: p.energy, astar: p.astar,
            researchLevels: p.researchLevels,
            researchPoints: Math.max(0, Number(p.researchPoints) || 0) })) });
    const batch = (key, iterable) => {
        let rows = [];
        for (const row of iterable) {
            rows.push(row); counts[key]++;
            if (rows.length === 1024) { emit({ [key]: rows }); rows = []; }
        }
        if (rows.length) emit({ [key]: rows });
    };
    batch('terrain', (function* () {
        for (let y = 0; y < GRID_H; y++) {
            const runs = [];
            for (const c of grid[y]) {
                const n = runs.length;
                if (n && runs[n-4] === cellType[(c) - 1] && runs[n-3] === cellOwner[(c) - 1] && runs[n-2] === cellArea[(c) - 1]) runs[n-1]++;
                else runs.push(cellType[(c) - 1], cellOwner[(c) - 1], cellArea[(c) - 1], 1);
            }
            yield runs;
        }
    })());
    batch('areas', areas.map(a => ({ id: a.id, type: a.type, cells: Array.from(a.cells, t => ({ x: t % GRID_W, y: Math.floor(t / GRID_W) })),
        multiplierLevel: a.multiplierLevel || 0, minGx: a.minGx, minGy: a.minGy, maxGx: a.maxGx, maxGy: a.maxGy })));
    batch('mines', (function* () {
        for (const m of goldMines) yield ['energy', m.gx, m.gy, m.gold, m.maxGold];
        for (const m of astarMines) yield ['astar', m.gx, m.gy, m.astar, m.maxAstar];
    })());
    batch('buildings', (function* () {
        const seen = new Set();
        for (const list of [towers, barracks, collectorSpawners, getCellItemsRowMajor()]) for (const e of list) {
            if (!e || e instanceof GoldMine || e instanceof AstarMine || e.dead || !(e.energy > 0)) continue;
            if (seen.has(e)) continue;
            seen.add(e);
            const x = e.gx, y = e.gy;
            const target = e.rallyTargetUnitId != null ? _unitByIdMap().get(e.rallyTargetUnitId) : null;
            const row = [e.type === 'barrack' ? 'barrack_' + e.unitType : e.type, e.owner, x, y,
                e.manualStacks || e.stacks || 1, e.energy, !!e.underConstruction,
                target ? target.x / TILE : Number.isFinite(e.rallyX) ? e.rallyX / TILE : null,
                target ? target.y / TILE : Number.isFinite(e.rallyY) ? e.rallyY / TILE : null,
                e.autoUpgradeEnabled !== false, e.buildEnabled !== false];
            if(e.markedForSalvage || e.spawnQueue?.length || e.autoResearchEnabled===false || e.queueEnabled===false) row.push({
                markedForSalvage:!!e.markedForSalvage, queueEnabled:e.queueEnabled!==false,
                autoResearchEnabled:e.autoResearchEnabled!==false,
                spawnQueue:(e.spawnQueue||[]).map(q=>{const v=getQueuedSpawnInfo(q,getSpawnerFallbackUnitType(e),getThingBaseLevel(e),e.owner);return [v.unitType,v.level,v.energyPaid];}) });
            yield row;
        }
    })());
    batch('units', (function* () {
        for (const u of units) {
            if (u.dead || !(u.energy > 0)) continue;
            let code = getUnitOrderDestinationCode(u);
            // Attack-move keeps its destination even while engaging a target.
            if (u._attackMoveGx != null) code = -(u._attackMoveGy * GRID_W + u._attackMoveGx + 1);
            const dest = Math.abs(code) - 1;
            yield [u.unitType, u.owner, u.x / TILE, u.y / TILE, u.energy,
                u.baseLevel || u.unitLevel || 1, u.stackCount || 1,
                code ? [code < 0 ? 'attackMove' : 'move', dest % GRID_W, Math.floor(dest / GRID_W)] : null,
                !!u.holdPosition];
        }
    })());
    emit({ end: counts });
    return parts;
}

async function captureSoloGameSnapshotParts() {
    if (!gameStarted || isMultiplayer) throw new Error('Snapshots are available in solo games only.');
    if (simClientActive() && !simClientWorldReady()) throw new Error('The match is still loading.');
    const settings = createMainMenuSettingsSnapshot();
    settings.editableConfig = serializeEditableRuntimeConfigForTransport();
    const turns = turnsSaved();
    const context = { createdAt: new Date().toISOString(), settings, turns, player: turns && turns.seats.length ? turns.seats[0] : localPlayerId,
        teamColors: { ...teamColorById }, camera: { x: camera.x / TILE, y: camera.y / TILE, zoom: camera.zoom,
            // (The view as seen: its mode and the 3D camera's angles, so an exported scene shows what was on screen.)
            mode: typeof renderDimensionMode !== 'undefined' ? (renderDimensionMode === '3d' ? '3' : '2') + (typeof renderTeamColorsOnly !== 'undefined' && renderTeamColorsOnly ? '.5d' : 'd') : undefined,
            pitch: typeof renderer3dInstance !== 'undefined' && renderer3dInstance ? renderer3dInstance.orbitPitch : undefined,
            yaw: typeof renderer3dInstance !== 'undefined' && renderer3dInstance ? renderer3dInstance.orbitYaw : undefined } };
    return simClientActive() ? simClientRequest('soloSnapshot', context) : buildSoloGameSnapshotParts(context);
}

// Parse a line at a time both from files and worker transport. No file.text(),
// giant JSON.parse or recovery-format / simulation-version dependency.
// Rows are packed into typed columns as they are read: no record is kept, so
// the page holds no millions of small arrays, and the worker gets the scene as
// transferred buffers instead of a structured clone (that clone was ~500 MB of
// the worker's JS heap after a 1M-unit load, freed by major GCs during play).
const SCENE_UNIT_W = 11, SCENE_BUILDING_W = 11, SCENE_MINE_W = 5, SCENE_AREA_W = 3;
function soloSceneReader() {
    const scene = { header: null, cols: null }, counts = { terrain: 0, areas: 0, mines: 0, buildings: 0, units: 0 };
    let ended = false;
    const fail = () => { throw new Error('The scene snapshot is incomplete or damaged.'); };
    const col = (T, w) => ({ T, w, a: new T(1024 * w), n: 0 });
    const add = c => { const at = c.n * c.w; if (at + c.w > c.a.length) { const b = new c.T(c.a.length * 2); b.set(c.a); c.a = b; } c.n++; return at; };
    const put = (c, v) => { const at = add(c); c.a[at] = v; };
    const C = { terrain: col(Int32Array, 1), terrainEnd: col(Int32Array, 1), areaMeta: col(Int32Array, SCENE_AREA_W), areaEnd: col(Int32Array, 1),
        areaTiles: col(Int32Array, 1), mines: col(Float64Array, SCENE_MINE_W), buildings: col(Float64Array, SCENE_BUILDING_W), units: col(Float64Array, SCENE_UNIT_W) };
    const uTypes = [], bTypes = [], uType = new Map(), bType = new Map(), bWork = [];
    const typeIndex = (map, list, name) => { let i = map.get(name); if (i === undefined) { i = list.length; list.push(name); map.set(name, i); } return i; };
    const pack = (key, row) => {
        const W = scene.header.width;
        if (key === 'terrain') {
            for (let i = 0; i < row.length; i++) put(C.terrain, row[i]);
            put(C.terrainEnd, C.terrain.n);
        } else if (key === 'areas') {
            const o = add(C.areaMeta), M = C.areaMeta.a;
            M[o] = row.id; M[o + 1] = row.type | 0; M[o + 2] = row.multiplierLevel | 0;
            for (const c of row.cells) put(C.areaTiles, c.y * W + c.x);
            put(C.areaEnd, C.areaTiles.n);
        } else if (key === 'mines') {
            const o = add(C.mines), M = C.mines.a;
            M[o] = row[0] === 'energy' ? 0 : 1; M[o + 1] = row[1]; M[o + 2] = row[2]; M[o + 3] = row[3]; M[o + 4] = row[4];
        } else if (key === 'buildings') {
            const i = C.buildings.n, o = add(C.buildings), B = C.buildings.a;
            B[o] = typeIndex(bType, bTypes, row[0]); B[o + 1] = row[1]; B[o + 2] = row[2]; B[o + 3] = row[3]; B[o + 4] = row[4]; B[o + 5] = row[5];
            B[o + 6] = row[6] ? 1 : 0; B[o + 7] = row[7] != null ? row[7] : NaN; B[o + 8] = row[7] != null ? row[8] : NaN;
            B[o + 9] = row[9] === false ? 0 : 1; B[o + 10] = row[10] === false ? 0 : 1;
            if (row[11]) bWork.push(i, row[11]);
        } else {
            const o = add(C.units), U = C.units.a, ord = row[7];
            U[o] = typeIndex(uType, uTypes, row[0]); U[o + 1] = row[1]; U[o + 2] = row[2]; U[o + 3] = row[3]; U[o + 4] = row[4]; U[o + 5] = row[5]; U[o + 6] = row[6];
            U[o + 7] = row[8] ? 1 : 0; U[o + 8] = ord ? (ord[0] === 'attackMove' ? 1 : 0) : -1; U[o + 9] = ord ? ord[1] : 0; U[o + 10] = ord ? ord[2] : 0;
        }
    };
    return {
        line(line) {
            if (!line.trim()) return;
            let r;
            try { r = JSON.parse(line); } catch { throw new Error('The scene snapshot contains invalid JSON.'); }
            if (ended || !r || typeof r !== 'object' || Array.isArray(r)) fail();
            if (!scene.header) {
                if (r.kind !== SOLO_SNAPSHOT_KIND) throw new Error('Choose a portable scene snapshot, not a settings export or an old exact save.');
                if (r.version !== SOLO_SNAPSHOT_VERSION) throw new Error('This scene file version is not supported.');
                if (r.width > MAP_SIZE_MAX || r.height > MAP_SIZE_MAX) throw new Error('The maximum supported map size is ' + MAP_SIZE_MAX + ' × ' + MAP_SIZE_MAX + '.');
                if (!Number.isSafeInteger(r.width) || !Number.isSafeInteger(r.height) || r.width < 8 || r.height < 8
                    || r.width > 4096 || r.height > 4096 || !Number.isFinite(r.seed) || !r.settings
                    || !Array.isArray(r.players) || !r.players.length || r.players.length > 8
                    || !Array.isArray(r.teams) || !r.teams.length || !r.teams.every(p => Number.isInteger(p) && p >= 0 && p < r.players.length)
                    || !r.teams.includes(r.player) || !r.camera || !['x','y','zoom'].every(k => Number.isFinite(r.camera[k])) || r.camera.zoom <= 0) fail();
                for (const p of r.players) {
                    if (!p || !Number.isFinite(p.energy) || !Number.isFinite(p.astar)) fail();
                    if(p.researchPoints!=null && !(Number.isFinite(p.researchPoints)&&p.researchPoints>=0)) fail();
                    if(p.researchOrders!=null && (!Array.isArray(p.researchOrders)||p.researchOrders.length>100000||!p.researchOrders.every(t=>t&&['unit','building'].includes(t.kind)&&typeof t.key==='string'&&typeof t.statKey==='string'&&Number.isFinite(t.workDone||0)&&(t.workDone||0)>=0))) fail();
                }
                scene.header = r; return;
            }
            const keys = Object.keys(r), key = keys[0], h = scene.header;
            if (keys.length !== 1) fail();
            if (key === 'end') {
                if (!r.end || Object.keys(counts).some(k => counts[k] !== r.end[k]) || counts.terrain !== h.height) fail();
                ended = true; return;
            }
            if (!Object.hasOwn(counts, key) || !Array.isArray(r[key])) fail();
            const tile = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < h.width && y < h.height;
            for (const row of r[key]) {
                if (key === 'areas') {
                    if (!row || !Number.isInteger(row.id) || row.id < 0 || !Array.isArray(row.cells)
                        || !row.cells.every(c => c && tile(c.x, c.y))) fail();
                } else {
                    if (!Array.isArray(row)) fail();
                    if (key === 'terrain') {
                        if (row.length % 4) fail();
                        let n = 0;
                        for (let i = 0; i < row.length; i += 4) {
                            if (![row[i],row[i+1],row[i+2],row[i+3]].every(Number.isSafeInteger) || row[i+3] <= 0) fail();
                            n += row[i+3];
                        }
                        if (n !== h.width) fail();
                    } else if (key === 'mines') {
                        if (!['energy','astar'].includes(row[0]) || !tile(row[1],row[2]) || !Number.isFinite(row[3]) || !Number.isFinite(row[4])) fail();
                    } else {
                        if (typeof row[0] !== 'string' || !h.teams.includes(row[1])) fail();
                        if (key === 'buildings') {
                            if (!tile(row[2],row[3]) || !Number.isFinite(row[4]) || row[4] < 1 || !Number.isFinite(row[5])) fail();
                            if (row[7] != null && (!Number.isFinite(row[7]) || !Number.isFinite(row[8]))) fail();
                            const work=row[11];
                            if(work!=null && (typeof work!=='object'||Array.isArray(work)||['markedForSalvage','queueEnabled','autoResearchEnabled'].some(k=>work[k]!=null&&typeof work[k]!=='boolean')||
                                (work.spawnQueue!=null&&(!Array.isArray(work.spawnQueue)||work.spawnQueue.length>20||!work.spawnQueue.every(q=>Array.isArray(q)&&typeof q[0]==='string'&&Number.isInteger(q[1])&&q[1]>=1&&Number.isFinite(q[2])&&q[2]>=0))))) fail();
                        } else {
                            // Continuous positions can lie just beyond an edge during
                            // crowd movement. Preserve them; spatial indexing clamps
                            // its tile lookup separately, as it does in a live game.
                            if (!Number.isFinite(row[2]) || !Number.isFinite(row[3])
                                || !Number.isFinite(row[4]) || !Number.isFinite(row[5]) || row[5] < 1 || !Number.isFinite(row[6]) || row[6] < 1) fail();
                            if (row[7] && (!Array.isArray(row[7]) || !['move','attackMove'].includes(row[7][0]) || !tile(row[7][1],row[7][2]))) fail();
                        }
                    }
                }
                pack(key, row);
                counts[key]++;
            }
        },
        finish() {
            if (!ended) fail();
            if (!scene.cols) {
                const cols = { uTypes, bTypes, bWork };
                for (const k of Object.keys(C)) cols[k] = C[k].a.slice(0, C[k].n * C[k].w);
                scene.cols = cols;
            }
            return scene;
        }
    };
}
function parseSoloGameSnapshotParts(parts) {
    const reader = soloSceneReader();
    for (const part of parts) for (const line of part.split('\n')) reader.line(line);
    return reader.finish();
}
async function readSoloGameSnapshotFile(file) {
    const input = await openJsonFileStream(file);
    const reader = soloSceneFileReader(), decoder = new TextDecoder(), stream = input.getReader();
    try {
        for (;;) {
            const { done, value } = await stream.read();
            reader.push(decoder.decode(value, { stream: !done }));
            if (done) break;
        }
        return reader.finish();
    } catch (error) {
        await stream.cancel(error).catch(() => {});
        throw error;
    } finally { stream.releaseLock(); }
}

// Standard JSON array of records. Parse one record at a time, independent of
// whitespace/pretty-printing, retaining support for the earlier JSON Lines files.
function soloSceneFileReader() {
    const reader = soloSceneReader();
    let format = null, state = 'value', depth = 0, quoted = false, escaped = false, parts = [];
    const fail = () => { throw new Error('The scene snapshot contains invalid or incomplete JSON.'); };
    return {
        push(text) {
            let start = depth ? 0 : -1;
            for (let i = 0; i < text.length; i++) {
                const c = text[i];
                if (depth) {
                    if (quoted) {
                        if (escaped) escaped = false;
                        else if (c === '\\') escaped = true;
                        else if (c === '"') quoted = false;
                    } else if (c === '"') quoted = true;
                    else if (c === '{' || c === '[') depth++;
                    else if (c === '}' || c === ']') {
                        depth--;
                        if (!depth) {
                            parts.push(text.slice(start, i + 1)); reader.line(parts.join('')); parts = []; start = -1;
                            state = format === 'array' ? 'comma' : 'value';
                        }
                    }
                    continue;
                }
                if (c === ' ' || c === '\n' || c === '\r' || c === '\t') continue;
                if (!format) {
                    format = c === '[' ? 'array' : 'lines';
                    if (format === 'array') continue;
                }
                if (state === 'done') fail();
                if (format === 'array' && c === ']' && (state === 'comma' || state === 'value')) { state = 'done'; continue; }
                if (state === 'comma') {
                    if (c !== ',') fail();
                    state = 'required'; continue;
                }
                if (c !== '{') fail();
                start = i; depth = 1;
            }
            if (start >= 0) parts.push(text.slice(start));
        },
        finish() {
            if (depth || (format === 'array' && state !== 'done')) fail();
            return reader.finish();
        }
    };
}

function soloGameSnapshotJsonParts(parts) {
    const json = ['[\n'];
    for (let i = 0; i < parts.length; i++) json.push((i ? ',\n' : '') + parts[i].trimEnd());
    json.push('\n]\n');
    return json;
}

async function compressSoloGameSnapshot(parts) {
    return makeJsonExportBlob(soloGameSnapshotJsonParts(parts), true);
}

// Called on a fresh map with starters suppressed, on the simulation worker
// when available. Rebuild entities through today's constructors and orders.
function applySoloScene(scene) {
    const h = scene.header;
    if (GRID_W !== h.width || GRID_H !== h.height) throw new Error('The scene map dimensions do not match its settings.');
    // (The scene's typed columns, soloSceneReader: rows by index, no row objects.)
    const S = scene.cols, U = S.units, B = S.buildings, M = S.mines;
    const nU = U.length / SCENE_UNIT_W, nB = B.length / SCENE_BUILDING_W, nM = M.length / SCENE_MINE_W;
    const population = new Map(), structures = new Map(), popLimit = getConfiguredMaxPop(), structureLimit = getPlayerStructureLimit();
    for (let i = 0; i < nU; i++) { const o = U[i * SCENE_UNIT_W + 1]; population.set(o, (population.get(o) || 0) + 1); }
    for (let i = 0; i < nB; i++) { const o = B[i * SCENE_BUILDING_W + 1]; structures.set(o, (structures.get(o) || 0) + 1); }
    for (const [owner, count] of population) if (count > popLimit)
        throw new Error('Scene team ' + owner + ' has ' + count + ' units; this match permits ' + popLimit + ' per team within the WASM32 memory budget.');
    for (const [owner, count] of structures) if (count > structureLimit)
        throw new Error('Scene team ' + owner + ' has ' + count + ' buildings; this match permits ' + structureLimit + ' per team within the WASM32 memory budget.');
    let energyMines = 0, starMines = 0;
    for (let i = 0; i < nM; i++) { if (M[i * SCENE_MINE_W] === 0) energyMines++; else starMines++; }
    const mineLimit = memoryBudgetMines(popLimit, _structTeams(), GRID_W * GRID_H);
    if (energyMines + starMines > mineLimit)
        throw new Error('Scene has ' + (energyMines + starMines) + ' resource mines; this match permits ' + mineLimit + ' within the WASM32 memory budget.');
    GOLD_MINE_COUNT = energyMines; ASTAR_MINE_COUNT = starMines;
    structTablesReserve();
    for (const t of S.uTypes) if (!Object.hasOwn(BASE_UNIT_STATS, t)) throw new Error('Unknown scene unit type: ' + t);
    for (const t of S.bTypes) if (!Object.hasOwn(BASE_CARD_TYPES, t)) throw new Error('Unknown scene building type: ' + t);
    initTileEntityLookup();
    const terrainRuns = _mapArray(Int32Array, GRID_W * 4);
    for (let y = 0, at = 0; y < S.terrainEnd.length; y++) {
        const end = S.terrainEnd[y];
        terrainRuns.set(S.terrain.subarray(at, end));
        _mapKernel('k_map_terrain', [cellType, cellOwner, cellArea, terrainRuns], [y * GRID_W, end - at, GRID_W * GRID_H]);
        at = end;
    }
    if (simWasmInit()) simHeapFree(terrainRuns);
    mapVoidVersion++;
    // (Cells as views of the scene's tile column: rebuildAreaDistanceCachesFromAreas copies them into the map's own.)
    const AM = S.areaMeta, AE = S.areaEnd, nA = AE.length;
    areas = new Array(nA);
    for (let i = 0, at = 0; i < nA; i++) {
        const o = i * SCENE_AREA_W, end = AE[i];
        areas[i] = { id: AM[o], type: AM[o + 1], cells: S.areaTiles.subarray(at, end), active: false, multiplierLevel: AM[o + 2], minGx: 0, minGy: 0, maxGx: 0, maxGy: 0 };
        at = end;
    }
    _areaById = []; for (const a of areas) _areaById[a.id] = a;
    rebuildAreaDistanceCachesFromAreas();
    // (A file of eight slots, a match of fewer: the slots of the teams.)
    const slots = Math.min(h.players.length, players.length);
    for (let pid = 0; pid < slots; pid++) {
        const saved = h.players[pid], p = players[pid];
        addPlayerResource(pid, 'energy', saved.energy - p.energy);
        addPlayerResource(pid, 'astar', saved.astar - p.astar);
        p.researchLevels = { ...saved.researchLevels }; p.researchMultipliers = {};
        for (const [id, level] of Object.entries(p.researchLevels)) {
            const [kind, key, stat] = id.split(':');
            if (getResearchStatEntry(kind, key, stat)) p.researchMultipliers[id] = detPow(getResearchBonusExpForStat(kind, stat, key), level);
        }
    }
    rebuildPrecomputedStatsMapPlayer();
    for (let i = 0; i < nM; i++) {
        const o = i * SCENE_MINE_W, energy = M[o] === 0, gx = M[o + 1], gy = M[o + 2], amount = M[o + 3], max = M[o + 4];
        const m = Object.assign(energy ? new GoldMine() : new AstarMine(), { gx, gy, x: gx*TILE+16, y: gy*TILE+16 });
        if (energy) { m.gold = amount; m.maxGold = max; }
        else { m.astar = amount; m.maxAstar = max; }
        setTileEntity(gx, gy, energy ? TILE_ENTITY_GOLDMINE : TILE_ENTITY_ASTARMINE, m);
    }
    for (let i = 0, w = 0; i < nB; i++) {
        const o = i * SCENE_BUILDING_W, type = S.bTypes[B[o]], owner = B[o + 1], gx = B[o + 2], gy = B[o + 3];
        if (!placeBuilding(gx, gy, type, owner, { silent: true, ignorePlacementRules: true, autoUpgradeEnabled: B[o + 9] !== 0, buildEnabled: B[o + 10] !== 0 }))
            throw new Error('Could not place scene building: ' + type);
        const e = getTileEntityRef(gx, gy) || cellItemGet(grid[gy][gx]);
        e.stacks = e.manualStacks = e.effectiveStacks = B[o + 4]; e.level = e.effectiveLevel = stackCountToLevel(B[o + 4]);
        e.underConstruction = B[o + 6] !== 0;
        if (typeof e.updateStats === 'function') e.updateStats();
        e.energy = B[o + 5];
        if (B[o + 7] === B[o + 7]) { e.rallyX = B[o + 7]*TILE; e.rallyY = B[o + 8]*TILE; }
        if (w < S.bWork.length && S.bWork[w] === i) {
            const work = S.bWork[w + 1]; w += 2;
            e.markedForSalvage=!!work.markedForSalvage;
            // (Only where the class has them: on others they were JavaScript fields of the object, outside the columns.)
            if(e._stTimer) e.queueEnabled=work.queueEnabled!==false;
            if(e.type==='research') e.autoResearchEnabled=work.autoResearchEnabled!==false;
            if(work.spawnQueue?.length) {
                if(!Array.isArray(e.spawnQueue)) throw new Error('This scene building cannot queue units: '+type);
                e.spawnQueue=work.spawnQueue.map(q=>{
                    if(!Object.hasOwn(BASE_UNIT_STATS,q[0]) || q[1]>MAX_THING_LEVEL) throw new Error('Invalid scene production queue.');
                    return getQueuedSpawnInfo({unitType:q[0],level:q[1],energyPaid:q[2]},getSpawnerFallbackUnitType(e),getThingBaseLevel(e),e.owner);
                });
                spawnerProductionChanged(e);
            }
            if(typeof workSiteDirty==='function') workSiteDirty(e.gx,e.gy);
        }
    }
    if(typeof salvageMarksChanged==='function') salvageMarksChanged();
    for(let pid=0;pid<slots;pid++) {
        // (The player's R; an older scene's research orders (a queue) are not kept.)
        const rp=Number(h.players[pid].researchPoints);
        if(players[pid]) players[pid].researchPoints=Number.isFinite(rp)&&rp>0?rp:0;
    }
    simMoveWallsDirty(); simMoveStructsReset(); navReset();
    // (The unit columns made for every unit at once: each growth made a new set of every column and gave the old one
    // back, ~4.3 GB allocated and 2.9 GB of it freed at 2.3M units, a heap of 3.3 GB committed and unused.)
    if (typeof simUnitStateReserve === 'function') {
        // (Also with no unit in the scene: the population's slots, as a new match reserves them (main.js). Skipped, a
        // scene of buildings alone had no unit columns, and the presentation failed to start: nothing drawn.)
        simUnitStateReserve(nU, simUnitPopulationSlots());
        const capacity = getConfiguredMaxPop() * activeTeamIds.length;
        if (typeof simUnitWkReserve === 'function') simUnitWkReserve(capacity);
        if (typeof simUnitStReserve === 'function') simUnitStReserve(capacity);
        simMatchReserve();
    }
    // (Their slots planned by block before any is made: units of a block in
    // neighbouring slots, see sim_unit_state.js. Ids and the list stay in the file's order.)
    let slotPlan = null, planAt = 0;
    if (typeof simUnitStatePlanSlots === 'function') {
        const xs = new Float64Array(nU), ys = new Float64Array(nU);
        for (let i = 0; i < nU; i++) { xs[i] = U[i * SCENE_UNIT_W + 2]*TILE; ys[i] = U[i * SCENE_UNIT_W + 3]*TILE; }
        slotPlan = simUnitStatePlanSlots(xs, ys, nU); simUnitStatePlanBegin();
    }
    const groups = new Map();
    for (let i = 0; i < nU; i++) {
        const o = i * SCENE_UNIT_W;
        if (slotPlan !== null) simUnitStateWantSlot(slotPlan[planAt++]);
        const u = simSpawnUnit(S.uTypes[U[o]], U[o + 1], U[o + 2]*TILE, U[o + 3]*TILE);
        // (No footprint for it (a scene packed for other unit sizes): made dead and let go; not listed. Listed with
        // no slot it made the first tick's unit index the serial build (~550 ms at checker-300k) and the first
        // frame's encode read its null state.)
        if (u.dead) continue;
        configureWorkerUnitFromType(u); u.baseLevel = U[o + 5]; u.stackCount = U[o + 6]; applyUnitLevelScaling(u, U[o + 5]);
        u.energy = U[o + 4]; u.holdPosition = U[o + 7] !== 0;
        unitAdded(u); players[u.owner].popCount++;
        const act = U[o + 8];
        if (act >= 0 && !u.holdPosition) {
            // (One group a team, action and destination tile, in first-seen order.)
            const tx = U[o + 9], ty = U[o + 10], key = ((u.owner * 2 + act) * GRID_H + ty) * GRID_W + tx, group = groups.get(key);
            if (group) group.unitIds.push(u.id);
            else groups.set(key, { owner: u.owner, action: act ? 'attackMove' : 'move', targetX: (tx+.5)*TILE, targetY: (ty+.5)*TILE, unitIds: [u.id], distinct: true });
        }
    }
    if (slotPlan !== null) simUnitStatePlanEnd();
    recomputePlayerPopCaps(); recalculateAdjacency(true);
    clearGameplayVisibilityCache(); updateVisibility(localPlayerId);
    // The world is complete before any saved destination becomes a new order.
    // Use the live command queue (including its normal per-tick budget), not
    // private route initialization against a partially restored spatial index.
    spatialIndexInvalidate(); spatialIndexEnsure();
    // Process them on live ticks, after startup/navigation preparation, exactly
    // like newly issued player commands. The normal backlog budgets large maps.
    for(const a of groups.values()) _actionBacklog.push([a.owner,{action:a.action,targetX:a.targetX,targetY:a.targetY,unitIds:a.unitIds}]);
    _markCombinedBgFullDirty();
    turnBuild(activeTeamIds);
    if (AI_TEAMS.length) {
        const homes = {};
        for (const t of activeTeamIds) { const at = Number(h.ais.homes && h.ais.homes[t]); if (Number.isInteger(at) && at >= 0 && at < GRID_W * GRID_H) homes[t] = { gx: at % GRID_W, gy: Math.floor(at / GRID_W) }; }
        simAiOn().build(homes);
    }
    if (typeof simMatchPrepare === 'function') simMatchPrepare();
    if (typeof simHeapSetupDone === 'function') simHeapSetupDone();
}

async function restoreSoloGameSnapshot(scene) {
    if (gameStarted || isMultiplayer || _soloStartPreparation) throw new Error('Return to the main menu before importing a snapshot.');
    const h = scene.header;
    applyMainMenuSettingsSnapshot(h.settings);
    // (The population at least the power of two that holds the scene's largest team: an old export's saved value
    // (its advanced config's 200000, floored to 131072) refused its own 248k-unit team.)
    // The saved population is kept when it holds both the largest team's units and buildings; otherwise the
    // smallest that holds the units (a larger one leaves fewer building rows: attack-200k-8teams' 9104 buildings
    // a team were refused at its saved 32768 per team, limit 8192). A saved building cap below the need is lifted.
    {
        const most = (A, w) => {
            if (!A || !A.length) return 0;
            const per = new Map(); let m = 0;
            for (let i = 1; i < A.length; i += w) { const v = (per.get(A[i]) || 0) + 1; per.set(A[i], v); if (v > m) m = v; }
            return m;
        };
        const mostU = most(scene.cols && scene.cols.units, SCENE_UNIT_W), mostB = most(scene.cols && scene.cols.buildings, SCENE_BUILDING_W);
        const teams = Math.max(1, h.teams.length), tiles = h.width * h.height;
        let need = 8; while (need < mostU) need *= 2;
        const fits = p => p >= need && memoryBudgetBuildings(p, teams, tiles) >= mostB;
        if (!fits(CONFIG_MAX_POP)) {
            CONFIG_MAX_POP = need;
            const el = document.getElementById('cfg-max-pop');
            if (el && [...el.options].some(o => o.value === String(need))) el.value = String(need);
        }
        if (CONFIG_MAX_BUILDINGS > 0 && CONFIG_MAX_BUILDINGS < mostB) CONFIG_MAX_BUILDINGS = 0;
    }
    await prepareMatchStart();
    try {
        isHost = false; isMultiplayer = false; gameSeed = h.seed; localPlayerId = h.player;
        activeTeamIds = h.teams.slice(); teamColorById = { ...h.teamColors };
        // (A scene has units and buildings, not a mode's scores, waves and rounds.)
        if (MODE) { MODE = null; gameMode = 'destroy'; }
        // (The AIs it was played with play on: from their homes, by what stands there.)
        AI_TEAMS = h.ais && menuExperimentalOn() ? aiTeamsValid(h.ais.teams).filter(t => h.teams.includes(t) && t !== h.player) : [];
        AI_SETUP = aiSetupValid(h.ais && h.ais.setup, AI_TEAMS);
        if (AI_TEAMS.length) EXPERIMENTAL_ON = true;
        turnsLoad(h);
        initAudio(); startGameSkipStarters = true; startGameSkipMap = true;
        try { startGame(); } finally { startGameSkipStarters = false; startGameSkipMap = false; }
        // (A running match restored: no new match's initialization barrier.)
        _matchInit.released = true;
        const made = simClientCreateMatch({ scene });
        if (made) { setMatchLoadOverlay(true, 'Importing scene…'); await made; }
        else applySoloScene(scene);
        Object.assign(camera, { x: h.camera.x*TILE, y: h.camera.y*TILE, zoom: h.camera.zoom }); seatViewsLoad(h); clampCamera();
        if (typeof h.camera.mode === 'string' && typeof setRenderDimensionMode === 'function') setRenderDimensionMode(h.camera.mode);
        if (typeof renderer3dInstance !== 'undefined' && renderer3dInstance) {
            if (Number.isFinite(h.camera.pitch)) renderer3dInstance.orbitPitch = h.camera.pitch;
            if (Number.isFinite(h.camera.yaw)) renderer3dInstance.orbitYaw = h.camera.yaw;
        }
        _tickAccumulator = 0; _lastTickTime = performance.now();
        setMatchLoadOverlay(false); requestBuildMenuRefresh(); updateInfoPanel();
        showUiBanner('Scene imported. Paths and simulation state rebuilt.', 'success');
    } catch (error) {
        simClientStop(); _returnToMainMenuWithStatus('Snapshot import failed: ' + error.message, '#f66'); throw error;
    }
}

async function downloadSoloGameSnapshot(compressed = true) {
    if (_soloSnapshotExporting) return;
    _soloSnapshotExporting = true;
    const button = document.getElementById('btn-export-snapshot');
    if (button) { button.disabled = true; button.textContent = 'Exporting…'; }
    try {
        const parts = await captureSoloGameSnapshotParts();
        const blob = await makeJsonExportBlob(soloGameSnapshotJsonParts(parts), compressed);
        downloadJsonExport(blob, 'defence3-scene', compressed);
        showUiBanner('Scene snapshot download started.', 'success');
    } catch (error) { console.error('Scene snapshot export failed', error); showUiBanner('Snapshot export failed: ' + error.message, 'error', 15000); }
    finally { _soloSnapshotExporting = false; if (button) { button.disabled = false; button.textContent = 'Export Snapshot'; } }
}
function initSoloSnapshotControls() {
    const save = document.getElementById('btn-export-snapshot'), open = document.getElementById('btn-play-offline'), load = document.getElementById('btn-load-scene'), input = document.getElementById('input-import-snapshot');
    if (save) save.addEventListener('click', () => showExportOptions(save, downloadSoloGameSnapshot));
    if (!open || !input) return;
    const choose = () => { input.value = ''; input.click(); };
    open.addEventListener('click', () => showMenuActions(open, [
        { label: 'New', run: () => startSoloGame() },
        { label: 'Load', run: choose }
    ]));
    // (With the experimental features: its own button, beside Play.)
    if (load) load.addEventListener('click', choose);
    const loading = on => { open.disabled = on; open.textContent = on ? 'Loading…' : 'Play Offline'; if (load) { load.disabled = on; load.textContent = on ? 'Loading…' : 'Load'; } };
    input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        if (!file || _soloSnapshotImporting) return;
        _soloSnapshotImporting = true; loading(true);
        try { await restoreSoloGameSnapshot(await readSoloGameSnapshotFile(file)); }
        catch (error) { console.error('Scene snapshot import failed', error); showUiBanner('Snapshot import failed: ' + error.message, 'error', 15000); }
        finally { _soloSnapshotImporting = false; loading(false); input.value = ''; }
    });
}
