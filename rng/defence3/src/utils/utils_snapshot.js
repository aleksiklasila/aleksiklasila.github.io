"use strict";

// ============================================================
// MATCH STATE: SNAPSHOTS, DELTAS AND THE ROLLING STATE HASH
//
// Snapshot: the whole simulation state between two ticks. Restoring one
// gives a world that evolves exactly like the one it was taken from, so a
// resync only touches the peer that diverged. (Caches whose hits change
// outcomes are dropped by every peer on the resync tick instead of being
// sent: see snapFlushHistoryCaches.)
//
// Regions: entities are grouped by the map region they are in (units by
// position, so a divergence spreading to nearby entities stays in nearby
// regions). Players, projectiles, globals, the grid and each list's order
// are parts of their own.
//
// Rolling state hash (snapTickHash): every SNAP_HASH_EVERY ticks, each peer
// hashes the entities of one slice of the regions (the fields that drive
// behaviour) and the small parts, so every entity is checked every
// SNAP_HASH_SLICES * SNAP_HASH_EVERY ticks at a small, steady cost. When a guest's hash differs from the host's, it sends
// its last rotation of hashes; the host compares them with its own and sends
// back the entities of the differing regions and the regions around them
// (snapEncodeState({ buckets })), which the guest patches in place.
//
// Encoding, built to stay cheap with thousands of entities:
// - Entities are rows listing only the fields that differ from a template
//   (the first entity of the same type and property layout, stored in full).
// - Per property layout, encoders and writers are generated once.
// - Everything derivable stays out: stat tables are pointers into the
//   per-player stat map (rebuilt only for players whose research changed),
//   definitions are pointers, indexes (tiles, spatial hash, drop grid, laser
//   links, worker reservations) are rebuilt, and a unit's path is sent from
//   its current step on (earlier steps are never read again).
//
// Values: numbers, strings, booleans and null are themselves; strings that
// start with '~' carry the rest:
//   ~          undefined          ~N ~I ~J ~Z   NaN, Infinity, -Infinity, -0
//   ~~text     a string starting with '~'
//   ~u<id>     unit               ~t / ~b / ~s <gx>,<gy>  tower / barrack / spawner
//   ~f / ~g / ~a / ~d <gx>,<gy>  floor item / gold mine / A* mine / dropped item
//   ~p<i> ~P<i>  projectile / player      ~o<i>  pooled object (keeps identity)
//   ~M<player>,<u|b>,<key>,<level>  stat map entry     ~Ku<key> ~Kb<key>  definition
// Pooled objects hold every other object: arrays, plain objects, maps, sets,
// entities no longer in their list.
// ============================================================

const SNAP_FORMAT = 9;
// The simulation's numeric rules (storage precision, rounding points): peers
// of different revisions cannot stay in lockstep, so joins, match starts and
// snapshots carry it and a mismatch is refused before any simulation. A
// snapshot without one (older saves) is accepted: its values are normalized
// by the stores into the current columns (Float32 gameplay quantities).
// 2: Float32 unit quantities, rounded stats.
// 3: the movement kernels hand units back on hostile trap tiles only, and
// units whose flow look finds no way re-route on their own tick of
// SIM_REROUTE_TICKS.
// 4: every kernel in Rust (native f32, not JavaScript's numbers); a hash
// every SNAP_HASH_EVERY ticks; units waiting for their way parked in the
// kernel; the steady step; stat rows; re-routes every 32 ticks.
// 5: the separation's pushes applied in the movement kernel's epilogue
// (where each unit moved, before the unit pass); the state hash from the
// unit columns and the object fields' digest.
// 6: unit positions Int32 eighths of a pixel (steps, chases and pushes
// added as whole eighths, tiles by shifts).
// 7: structures hashed from the structure table (owner, energy,
// construction; mines' amounts); a flow unit's steady window no longer ends
// on its second's tick (the floor's look taken in the steady step).
// 8: stat tables follow the penalty multipliers they were built with
// (a research rebuild too), which snapshots carry (statMult).
// 9: a navigation build's install writes the slots no batch was given (live
// ones made, ones let go but still made keep their content).
// 10: a tower that finds no unit to shoot looks again on a tick of its own
// (towerIdleCooldown); a kill order may carry a group's units (unitIds).
// 11: the separation's share of a push (UNIT_SEPARATION_TIER_GAIN 0.8); a
// patch that removes a unit takes it out of the count planes, and one that
// rebuilds a player's stat tables refreshes that player's units at once.
// 12: a stockpile in debt scales no stat; boosts (a thing's stats read a few
// levels up its tables: data_dynamic.js BOOSTS).
// 13: a navigation rebuild remakes its own profile's fields only, in a
// 30-tick window; adjacency applies 600 members a tick, a batch's leftovers
// after the next's; the worker search hands out its results within a cost
// budget a tick (a post skipped while some are left); move orders apply
// 2500 units a tick (2000 a player); a tick's actions within a cost budget,
// the rest waiting in order (the backlog, snapshotted and hashed); big
// research tables hashed a slice a tick.
// 14: a building research refreshes only its own key's buildings (bResKey);
// laser links remade along the changed rows and columns; a research
// queue's move, removal or insertion remakes the touched stats' tasks
// only (and costs the action budget less); action costs per kind as
// measured, and a unit order over the budget left splits (attack, hold,
// stop, kill: the units it pays for, the rest first in the backlog);
// the adjacency flood's area tables from the area grid; new units over
// the stats list's cap (a big starting army) no longer lose their first
// stats pass; the effective stats' refresh tells the movement columns once
// (not of the base level between); held units with an order out of range
// look on their acquisition ticks (parked between); a worker's arrival
// within its own update (from the tick's worker events); a bundle's packets
// in peer id order by code units (was the locale's), its checksum over them
// in that order.
// 15: recoveries numbered by their host (g) and tagged with their match
// (m); a host seals a command id once (copies of one that ran, or waits in
// its sender's carry, are left out); a host that does not play puts its
// administrative commands (a team resigned for a leaving player) in a
// packet of its own. Also the state hash: a field's term mixed before
// the sum (units in the kernel, their object digest, the structures'
// fields), where a bit flipped in two fields cancelled out.
// 16: live joins numbered (g) and their messages tagged with that number,
// the joiner's loading heard (JOIN_LOADING); role updates tagged with their
// match (m), untagged ones refused.
// 18: long-step movement integrates bounded separation pressure and inward
// resistance; crowds still separating keep their staggered contact checks.
// 19: separation clearance scales with body radius and includes a small skin.
// 20: body-sized density pressure is a velocity integrated with simDk.
// 21: density contact reaction limits navigation through compressed bodies.
// 22: coincident pairs choose a shared axis and opposite force signs.
// 23: flow-relative contacts (closing response from committed movement,
// local flow, obstruction brake, relaxation by elapsed ticks, resting
// sleep); same-destination crowd arrival; group units on the destination
// tile arrive (CROWD_SEPARATION_PROGRESS.md).
// 24: a manual worker move keeps the path installed by a fallback upgrade.
// 30: the players list has the slots of the teams playing (the highest team
// id + 1, at least 2), not eight: every per-player table of the simulation
// is as long as it.
// 31: a unit has its stats from creation (stat row, current version); no
// first-tick refresh, and its effective level comes at its turn of the
// strided share like every unit's (recalculateUnitEffectiveLevel).
// 32: a unit's effective stacks count the units of its type in its area and the
// areas within its range (floor of its vision range in areas: 0a its own area,
// 1a and those next to it...), from a snapshot of each period; not the 4x4-tile
// blocks of a tile-radius window.
// 33: idle and attack-moving units take hostile structures by the combat brain's
// structure instruction (cmMode 16: stand and fire in range, else walk to it, the
// order kept underneath), not by Unit.update; units holding position get no chase
// from the brain; the kernel's structure attacks land in the order of their
// attackers' ids.
// 34: no Unit.update: every unit's order is the movement kernel's (mv.rs ctl:
// attack orders, scouts, arrivals, attack-move resumes), what it cannot do an
// event handled after it in the order of a hash of the tick and the unit's id
// (unit.js unitEventsRun: workers' AI without a step of their own, mines, ways
// that are not there, waits that ended); attack orders close in by the atlas.
// 35: area distances (attack range, vision, work distance) are whole areas in
// the stat tables (their whole part), not fractions; an attack-mover whose
// target fell stands for the brain's next word; head-on movers keep right.
// 36: only two area stats, range and vision (a worker's range its work reach),
// a vision of 0 its own area (0a); a placement goes ahead of waiting actions
// that do not touch its tile.
// 37: a tower blocks its tile only once built (under construction every unit
// walks over it; units on it when it is done are pushed off); moving shooters
// drive-by fire at hostile structures (turrets, traps, buildings) when no unit
// is in reach.
// 38: f32 SIMD tower distance ranking; resources reduced in fixed-point
// batches; retired debt-penalty snapshot state is no longer applied.
// 39: interleaved navigation-profile builds retain their own graph/field
// bindings; older builds could publish another profile's geometry.
// Builder searches also resume queued stacks unlocked by max-level research.
// Worker-failure fallback restores collision occupancy and navigation too.
// 40: shared movement looks invalidate for wall edits beyond the source
// neighborhood, so cache warmth and helper scheduling cannot change routes.
// 41: expired status damage is cleared independently of visual-report
// retention; weaker subsequent effects cannot inherit a peer-local value.
// 42: worker return-site brains read a shared snapshot at the start of the
// event phase. Newly completed spawners become candidates next brain batch.
// 43: full player/type stat rebuilds publish native effective rows and
// invalidate unit stat versions, as individual research updates do.
// 46: rally orders (setRallyMany tkz tile keys) apply whole on arrival, never
// budgeted or backlogged; rally fields are nullable number columns.
// 47: move orders queue by kernels (wasm ord.rs: admission, take), applied
// over at most ORDER_DRAIN_STEPS steps, no per-tick unit budgets; order
// stamps, arrival marks and duplicate stamps per slot (unit columns).
// 48: a queued order's units in id order, workers among the others (the
// drain spreads the workers over its steps); gone structures' kept tiles
// in snapshots (_goneTile).
// 49: a worker's task in columns (wkS/wkT/wkR/wkN: state and target type
// codes, the target by kind and tile or unit id, read back from the world),
// hashed from them; rallies and order ids by kernels.
// 50: workers' move orders by a kernel (k_order_workers: task release,
// flow arm; role memory cleared at first use), reservations an id table;
// move, attack and rally orders bump no work versions.
// 51: structure statuses and hits by kernels (k_struct_status,
// k_struct_hits); projectiles a heap pool (projectile.js): their unit hits
// with the unit hits (sums), structure hits by shot id, the snapshot's
// records in id order with the next id.
// 52: towers all by kernels (k_tower_due over the tower table, k_tower_fire:
// shots into the pool, cooldowns, preferred targets as the _ptK / _ptV
// columns, custom rows); shot ids from the tick and the tower's tile.
// 53: workers' targets exclusive by the reservation table alone (no conflict
// index); nearest spawners and the collectors' groups from heap indexes
// (k_spawner_index / k_spawner_nearest, k_ws_candidates).
// 54: removed units let go by a kernel (k_unit_gone): a dead worker's
// reservation always freed (a returning one's was kept), a dead unit
// target's region not woken; death sounds the first few a tick; towers,
// barracks and spawners out of energy destroyed in tile order.
// 56: a unit's effective stats kernel fields (esOk, esRad, esType) are sent
// (a unit behind its tables keeps its old range); a restore and a resync
// flush no longer send every unit through the full path; the worker
// search commits its requests in id order (k_ws_order), not slot order.
// 57: lockstep initialization completion barrier.
// 58: a scalar move's tile-step charge by its stored (quantized, checked) position, as the vector lanes' (mv.rs
// commit_step): the charge no longer depends on the unit's slot (a restore's layout charged otherwise).
// 59: research queue moves and inserts name their tasks ([kind, key, statKey, toLevel]: moveResearch task /
// before, queueResearch before), not places (a task finished before the order landed shifted every place);
// reorderResearch and the place forms gone.
// 60: setResearchTarget (a research slider's command): the stat's target set, its difference taken when it runs.
// 61: spawnCounts set: a slider's counts are queue lengths to have, the difference taken when it runs.
// 62: shrineDrain bit / on: a drain button's one target on or off.
// 63: a research move takes the task's stat's tasks between with it (ord.rs k_rq_op 2): to the front with the
// levels it needs first, to the back with the ones after it (one stat id moved alone moved its last level);
// a unit pushed off a new wall jumps (occupancyTeleport), not two swept moves that left one of a crowd on it;
// a unit on its way to the closest tile it can reach looks again at its recheck under a newer build (pp.rs ptVer -build).
// 64: slot-layout independence (a restored peer's dense slots vs a running one's): an acquisition run's snapshot
// columns and lazy-fallback marks follow units the relayout moved (nfs.rs k_acq_replay); a birth's occupancy record
// starts with no blocked steps (occ.rs occ_mark, birth.rs), not its slot's last unit's; swap candidates of equal
// score by id (mv.rs traffic_swap).
// 65: the idle workers' search backoff cap by the units (unitCount), not the slots' high-water mark (worker.js
// _wsPost: a restored peer at 420k units had 420k slots, the running one the 1M it started with).
// 67: no research queue: researchers convert energy into R (players[o].researchPoints, one energy a point);
// buyResearch spends R on research levels (data_dynamic.js researchBuy); queueResearch / setResearchTarget /
// dequeueResearch / moveResearch gone.
// 68: game modes (match_modes.js: modeState), bans (match_bans.js) and drawn maps (custom_map.js), stats at most
// STAT_VALUE_MAX.
// 75: the AIs' count of the units and the tiles' kind are of the moment it was asked for (ai_kernels.js), their research
// ends at the levels their table has and knows moles and scouts.
// 76: more behaviours of the AIs (ai.js AI_STYLES, _aiAdapt). 77: their turrets, an option.
// 78: Kill King: one without its king is out (aiKings). 79: none of their orders dropped (_aiGive).
// 80: turns (match_turns.js: turnState), the endTurn order.
const SIM_RULES_REVISION = 82;
// (A unit's role memory fields, unit.js UNIT_ROLE_FIELDS: prototype accessors, unset by undefined.)
let _SNAP_ROLE_FIELDS = null;
const SNAP_TILDE = 126;
const SNAP_REGION_TILES = 4;
// Each hash covers one slice (regions, grid rows) of the world. The resync
// waits one rotation after a divergence (utils_resync.js), so a rotation
// (SNAP_HASH_ROTATION_TICKS) is also the detection delay in ticks.
const SNAP_HASH_SLICES = 20;
// A hash every this many ticks (the strict debug mode: every tick); its
// slice and rotations by the hash's index (tick / SNAP_HASH_EVERY), so the
// hashed ticks still visit every slice. 1 with 20 slices: every region's
// units checked within 1 s at 20 ticks a second, an even share each tick
// (every other tick with 10 slices doubled the hashed ticks' cost).
const SNAP_HASH_EVERY = 1;
const SNAP_HASH_ROTATION_TICKS = SNAP_HASH_SLICES * SNAP_HASH_EVERY;
// Whether tick's state is hashed (every peer alike).
function snapHashDue(tick) {
    return (typeof lockstepStrictDebugMode !== 'undefined' && lockstepStrictDebugMode) || Math.floor(tick) % SNAP_HASH_EVERY === 0;
}

// Render, audio and index bookkeeping: rebuilt or irrelevant after restore.
const SNAP_SKIP_KEYS = new Set([
    'textCtx', 'textCanvas', '_textCanvasScale', '_levelTextLabel', 'prevX', 'prevY',
    '_statsVer', '_spatialKey', '_spatialMember', '_spatialAreaId', '_spatialAreaOwner', '_spatialUnitTypeIdx', '_spatialLastVisScaled', '_spatialTile', '_spatialOwner', '_spatialEpoch',
    '_damageFlashStart', '_damageFlashUntil', '_damageFlashStrength', '_damageFlashColor', '_ambientSoundTicks',
    '_historyGhost', '_historyTick', '_droppedIndex', '_areaBucketId', '_laserLinkLevel', '_r3d', '_r3dSig', '_r3dTex', '_visStill', '_r3dStatic', '_rslot', '_sslot', '_pslot', '_fpPath', '_fpTile', '_fpIdx', '_fpVer',
    '_detSortStamp', '_laserDmgSeen', '_mli',
    '_vsGen', '_vsR', '_vsA', '_vsP1', '_vsP2', '_vsAreas', '_vsListId', '_okTile', '_okVer', '_okNodeTile', '_okNodeVer', '_pendingDueStamp', '_thingStatsRefreshStamp', '_effectiveStatsStamp',
    // (Charges already made this tick: nothing between ticks.)
    '_astarLastChargedTick', '_astarLastChargedFromKey', '_astarLastChargedToKey'
]);

// Lists: P players, u units, t towers, b barracks, s spawners, f floor
// items, g gold mines, a A* mines, d dropped items, p projectiles.
const SNAP_LISTS = ['P', 'u', 't', 'b', 's', 'f', 'g', 'a', 'p'];
const SNAP_LIST_CODE = { P: 0, u: 1, t: 2, b: 3, s: 4, f: 5, g: 6, a: 7, d: 8, p: 9 };
const SNAP_REGION_LISTS = ['u', 't', 'b', 's', 'f', 'g', 'a'];
const SNAP_ORDER_LISTS = ['u', 't', 'b', 's', 'g', 'a'];
// Hash codes: part * 2^24 + index. Regions are part 0.
const SNAP_CODE_SHIFT = 16777216;
const SNAP_PART_REGION = 0;
const SNAP_PART_PLAYERS = 1;
const SNAP_PART_PROJECTILES = 2;
const SNAP_PART_GLOBALS = 3;
const SNAP_PART_GRID = 4;
const SNAP_PART_ORDER = 5;

// ---------------------------------------------------------------------------
// Entity lists, keys and regions
// ---------------------------------------------------------------------------
function _snapIsBuilding(e) {
    return e instanceof Tower || e instanceof Barrack || isSpawnerEntity(e);
}

// The floor items (cell items that are not buildings) in tile order. Callers
// of _snapFloorItems get a fresh copy: some keep or reorder the list.
let _snapFloorItemsFor = null, _snapFloorItemsList = null, _snapFloorSet = null;
const _snapFloorCursor = { epoch: -1, pos: 0 };
function _snapFloorItems() { return _snapFloorItemsView().slice(); }
function _snapFloorItemAtTile(t) { const item = _cellItemAtTile(t); return item && !_snapIsBuilding(item) ? item : null; }
// The same list, read only: replaced (never changed) when a floor item
// changes, by the tile journal's changed tiles; for readers that do not keep
// or change it. (Rebuilt from the row-major list on every tile change, it was
// ~0.5 MB a tick of garbage at 65k structures, the hash's and presentation's.)
function _snapFloorItemsView() {
    const journal = typeof tileEntityChangesSince === 'function' && typeof _tileOrderedReplaceMany === 'function';
    if (journal && _snapFloorItemsList !== null && _snapFloorSet === _activeTileEntities) {
        const changes = tileEntityChangesSince(_snapFloorCursor);
        if (changes !== null) {
            if (changes.length) _snapFloorItemsList = _tileOrderedReplaceMany(_snapFloorItemsList, changes, _snapFloorItemAtTile);
            return _snapFloorItemsList;
        }
    } else if (journal) tileEntityChangesSince(_snapFloorCursor);
    // (Here with the journal: the first list, or the journal asked for a
    // rebuild; the cursor is at now. Without it: by the row-major list.)
    let rows = getCellItemsRowMajor();
    if (journal || _snapFloorItemsFor !== rows || _snapFloorItemsList === null) {
        _snapFloorSet = _activeTileEntities;
        let out = [];
        for (let item of rows) {
            if (!item || _snapIsBuilding(item)) continue;
            let cell = grid[item.gy] && grid[item.gy][item.gx];
            if (!cell || cellItemGet(cell) !== item) continue;
            out.push(item);
        }
        _snapFloorItemsFor = rows; _snapFloorItemsList = out;
    }
    return _snapFloorItemsList;
}

function _snapListEntities(list) {
    switch (list) {
        case 'u': return _unitsPageView !== null ? _unitsPv() : unitsView();
        case 't': return towers;
        case 'b': return barracks;
        case 's': return collectorSpawners;
        // (The tick hash's reader only: read, not kept.)
        case 'f': return _snapFloorItemsView();
        case 'g': return goldMines;
        case 'a': return astarMines;
        // (The shots: records made from the pool, projectile.js.)
        case 'p': return projSnapshotRecords();
        case 'P': return players;
    }
    return [];
}

// Identity key of an entity: the same on every peer.
function _snapEntityKey(list, e, index) {
    if (list === 'u') return e.id;
    if (list === 'p' || list === 'P') return index;
    return e.gx + ',' + e.gy;
}

function _snapRegion(gx, gy) {
    return Math.floor(gy / SNAP_REGION_TILES) * 1024 + Math.floor(gx / SNAP_REGION_TILES);
}

// A unit's region from its position. Every peer, and the hash and the
// encoder alike, use this one formula.
function _snapUnitRegion(u) {
    let ts = TILE * SNAP_REGION_TILES;
    return Math.floor(u.y / ts) * 1024 + Math.floor(u.x / ts);
}

function _snapRegionOf(list, e) {
    if (list === 'u') return _snapUnitRegion(e);
    return _snapRegion(e.gx, e.gy);
}

function _snapTypeKey(list, e) {
    if (list === 'u' || list === 'b') return e.unitType;
    if (list === 't' || list === 's' || list === 'f') return e.type;
    return '';
}

let _snapUnitShellMode = false;

function _snapSpawnerClass(type) {
    switch (type) {
        case 'astar_spawner': return AstarSpawner;
        case 'salvager': return SalvagerSpawner;
        case 'builder_spawner': return BuilderSpawner;
        case 'healer_spawner': return HealerSpawner;
        case 'research': return ResearchSpawner;
    }
    return CollectorSpawner;
}

function _snapNewShell(list, typeKey) {
    switch (list) {
        case 'u': {
            // Constructed for the shared unit layout; in shell mode the
            // constructor skips its stat and spatial setup.
            let savedId = nextUnitId;
            _snapUnitShellMode = true;
            try { return new Unit(typeof typeKey === 'string' && typeKey ? typeKey : 'norm', 0, 0, 0); }
            finally { _snapUnitShellMode = false; nextUnitId = savedId; }
        }
        // (Structures: their table fields first, as their constructors do.)
        case 't': return _snapStructShell(Tower);
        case 'b': return _snapStructShell(Barrack);
        case 's': return _snapStructShell(_snapSpawnerClass(typeKey));
        case 'f': return new FloorItem();
        case 'g': return new GoldMine();
        case 'a': return new AstarMine();
        case 'p': return {};
    }
    return {};
}
function _snapStructShell(C) { const o = Object.create(C.prototype); structTableInit(o); return o; }

function _snapClassByName(name) {
    switch (name) {
        case 'FloorItem': return FloorItem;
        case 'GoldMine': return GoldMine;
        case 'AstarMine': return AstarMine;
        case 'Unit': return Unit;
        case 'Tower': return Tower;
        case 'Barrack': return Barrack;
        case 'CollectorSpawner': return CollectorSpawner;
        case 'AstarSpawner': return AstarSpawner;
        case 'SalvagerSpawner': return SalvagerSpawner;
        case 'BuilderSpawner': return BuilderSpawner;
        case 'HealerSpawner': return HealerSpawner;
        case 'ResearchSpawner': return ResearchSpawner;
    }
    return null;
}

// ---------------------------------------------------------------------------
// Hashing
// ---------------------------------------------------------------------------
const _snapF64 = new Float64Array(1);
const _snapI32 = new Int32Array(_snapF64.buffer);
const _snapStrCodes = new Map();

function _snapStrCode(s) {
    let c = _snapStrCodes.get(s);
    if (c !== undefined) return c;
    c = 2166136261 | 0;
    for (let i = 0; i < s.length; i++) c = Math.imul(c ^ s.charCodeAt(i), 16777619);
    c = Math.imul(c ^ 0x9e37, 16777619);
    if (_snapStrCodes.size > 50000) _snapStrCodes.clear();
    _snapStrCodes.set(s, c);
    return c;
}

function _snapHNum(h, x) {
    // NaN bit patterns can differ between operations and engines.
    if (x !== x) return Math.imul(h ^ 0x7ff8, 16777619);
    _snapF64[0] = x;
    return Math.imul(Math.imul(h ^ _snapI32[0], 16777619) ^ _snapI32[1], 16777619);
}

// Shallow hash of an array element or object field.
function _snapHShallow(h, x) {
    switch (typeof x) {
        case 'number': return _snapHNum(h, x);
        case 'string': return Math.imul(h ^ _snapStrCode(x), 16777619);
        case 'boolean': return Math.imul(h ^ (x ? 0x3bd : 0x2bd), 16777619);
        case 'undefined': return Math.imul(h ^ 0x5bd, 16777619);
        case 'object':
            if (x === null) return Math.imul(h ^ 0x7bd, 16777619);
            if (x instanceof Unit) return Math.imul(Math.imul(h ^ x.id, 16777619) ^ (x.dead ? 11 : 12), 16777619);
            if (typeof x.gx === 'number' && typeof x.gy === 'number') return Math.imul(Math.imul(h ^ x.gx, 16777619) ^ x.gy, 16777619);
            if (typeof x.x === 'number' && typeof x.y === 'number') return _snapHNum(_snapHNum(h, x.x), x.y);
            {
                let n = 0;
                for (let k in x) {
                    let y = x[k];
                    if (typeof y === 'number') h = _snapHNum(h, y);
                    else if (typeof y === 'string') h = Math.imul(h ^ _snapStrCode(y), 16777619);
                    if (++n >= 6) break;
                }
                return Math.imul(h ^ (0x9bd + n), 16777619);
            }
    }
    return h;
}

// Hash of a field value that is not a number. Objects are summarized:
// entities by identity, arrays by length and a few elements, plain objects
// by their first values (stat tables: their leading stats).
function _snapHV(h, x) {
    switch (typeof x) {
        case 'string': return Math.imul(h ^ _snapStrCode(x), 16777619);
        case 'boolean': return Math.imul(h ^ (x ? 0x3bd : 0x2bd), 16777619);
        case 'object': {
            if (x === null) return Math.imul(h ^ 0x7bd, 16777619);
            if (Array.isArray(x)) {
                let n = x.length;
                h = Math.imul(h ^ n, 16777619);
                if (n > 0) { h = _snapHShallow(h, x[0]); if (n > 1) h = _snapHShallow(h, x[n - 1]); if (n > 2) h = _snapHShallow(h, x[n >> 1]); }
                return h;
            }
            return _snapHShallow(h, x);
        }
    }
    return Math.imul(h ^ 0x5bd, 16777619);
}

// A unit's path: its length and the steps around the current one (the only
// ones the simulation reads again).
function _snapHPath(h, o) {
    let p = o.path;
    if (!Array.isArray(p)) return _snapHV(h, p);
    let i = o.pathIndex | 0;
    h = Math.imul(h ^ p.length, 16777619);
    for (let k = i - 1; k <= i + 1; k++) if (k >= 0 && k < p.length) h = _snapHPathNode(h, p[k]);
    if (p.length > 0) h = _snapHPathNode(h, p[p.length - 1]);
    return h;
}
// A path node: its tile (integers) and, for navigation nodes, its profile
// and ready tick; anything else as a field value.
function _snapHPathNode(h, n) {
    if (n !== null && typeof n === 'object') {
        const x = n.x, y = n.y;
        if ((x | 0) === x && (y | 0) === y) {
            h = Math.imul(Math.imul(h ^ x, 16777619) ^ y, 16777619);
            const nav = n.nav;
            return nav === undefined ? h : Math.imul(Math.imul(h ^ (nav | 0), 16777619) ^ (n.ready | 0), 16777619);
        }
    }
    return _snapHShallow(h, n);
}

// Fields that drive behaviour, hashed every rotation (a patch sends every
// field of an entity, so the rest is repaired along with these).
const SNAP_HASH_FIELDS = {
    u: ['owner', 'unitType', 'x', 'y', 'vx', 'vy', 'energy', 'maxEnergy', 'attackTimer', 'commandState', 'holdPosition', 'forcedAttackTarget',
        'targetUnit', 'targetBuilding', 'targetPos', 'path', '_pptSnap', 'pathIsFallbackAstar', '_attackMoveGx', '_attackMoveGy',
        'stackCount', 'effectiveStacks', 'unitLevel', 'effectiveLevel', 'dead', 'teleportHideTicks',
        'poisoned', 'burning', 'frozen', 'wet', 'sandy', 'watched', 'watchedByTeam',
        'workerState', '_wkTgt', 'workerTargetType', 'carryingValue', 'workerTransferCooldown', '_workerReservedTileIndex',
        'builderHasMaterial', 'healerHasMaterial', 'researcherHasMaterial', '_workerNextIdleRetargetTick', '_astarBudgetRetryTick', '_scoutTarget'],
    b: ['owner', 'type', 'unitType', 'energy', 'maxEnergy', 'stacks', 'manualStacks', 'level', 'effectiveLevel', 'effectiveStacks',
        'stackingWorkDone', 'isStacking', 'underConstruction', 'isUpgrading', 'buildProgress', 'markedForSalvage',
        'autoUpgradeEnabled', 'autoStackEnabled', 'buildEnabled', 'queueEnabled', 'autoResearchEnabled', 'isResearching',
        'spawnTimer', 'spawnCooldown', 'spawnQueue', 'cd', 'laserState', 'laserTimer', '_ptK', '_ptV',
        'rallyX', 'rallyY', 'rallyTargetUnitId', 'burning', 'poisoned', 'frozen', 'wet', 'sandy', 'watched', 'watchedByTeam'],
    m: ['gold', 'astar', 'maxGold', 'maxAstar'],
    p: ['x', 'y', 'vx', 'vy', 'life', 'dmg', 'lvl', 'type', 'sx', 'sy', 'own']
};

// Generated per field list. Integers (most fields) skip the float bits;
// strings reuse the last hash seen in the same field. A field's term is
// mixed (v ^ v >>> 15) before the sum: summed as (key ^ x) * M, one bit
// flipped in two fields cancelled out where their keys differ.
function _snapMakeFieldHasher(fields) {
    let body = 'let x, v;\n' + fields.map((k, i) => {
        let kc = _snapStrCode(k);
        let acc = 'o[' + JSON.stringify(k) + ']';
        if (k === 'path') return 'x = o.path; if (x !== undefined) { v = P(' + kc + ', o); h = (h + Math.imul(v ^ (v >>> 15), 2654435761)) | 0; }';
        return 'x = ' + acc + '; if (x !== undefined) {'
            + ' if (typeof x === "number") { if ((x | 0) === x && (x !== 0 || 1 / x > 0)) v = Math.imul(' + kc + ' ^ x, 16777619); else if (x !== x) v = ' + kc + ' ^ 0x7ff8; else { F[0] = x; v = Math.imul(Math.imul(' + kc + ' ^ I[0], 16777619) ^ I[1], 0x5bd1e995); } }'
            + ' else if (typeof x === "string") { if (x !== S[' + i + ']) { S[' + i + '] = x; C[' + i + '] = Math.imul(' + kc + ' ^ _snapStrCode(x), 16777619); } v = C[' + i + ']; }'
            + ' else v = V(' + kc + ', x);'
            + ' h = (h + Math.imul(v ^ (v >>> 15), 2654435761)) | 0; }';
    }).join('\n') + '\nreturn h;';
    let S = new Array(fields.length).fill(undefined), C = new Array(fields.length).fill(0);
    return new Function('S', 'C', '_snapStrCode', 'return function (o, h, F, I, V, P) {\n' + body + '\n};')(S, C, _snapStrCode);
}

// Units, the many: every hashed field from the unit state columns, by the
// kernel (SIM_KERNEL_SNAP_REGION, wasm/src/k.rs k_snap_units: four units a
// lane, the object fields through their digest column, unit.hObj, which
// their setters keep: sim_unit_state.js SIM_HASH_DIGEST_FIELDS). No unit
// object is read. (SNAP_HASH_FIELDS.u: what a unit's hash covers.)
// Positions of the list a job of the kernel takes.
const SNAP_HASH_UNITS_PER_JOB = 2048;
// (Unused: every unit count goes through the kernel; tests still set it.)
let SNAP_HASH_KERNEL_MIN_UNITS = 0;
const _snapHashers = {
    u: _snapMakeFieldHasher(SNAP_HASH_FIELDS.u),
    b: _snapMakeFieldHasher(SNAP_HASH_FIELDS.b),
    m: _snapMakeFieldHasher(SNAP_HASH_FIELDS.m),
    p: _snapMakeFieldHasher(SNAP_HASH_FIELDS.p)
};

function _snapHashEntity(kind, e, seed) {
    let h = _snapHashers[kind](e, seed | 0, _snapF64, _snapI32, _snapHV, _snapHPath);
    return Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
}

// Full hash of a small object tree (players). With `slice` >= 0, an array
// or object of more than SNAP_HDEEP_SLICE_MIN entries is hashed by its size
// and the entries at positions of this slice (each every SNAP_HASH_SLICES
// hashes): a player's research tables and queue grow with the match (900
// tasks queued, hundreds of stats researched: ~4 ms a tick per peer, hashed
// whole every tick).
const SNAP_HDEEP_SLICE_MIN = 32;
function _snapHDeep(h, x, depth, slice = -1) {
    if (x === null || typeof x !== 'object') return typeof x === 'number' ? _snapHNum(h, x) : _snapHV(h, x);
    if (depth <= 0 || x instanceof Unit) return _snapHV(h, x);
    // (Typed arrays (the research queues' heap arrays, ~5k numbers a player) by index: walked as an object's
    // keys (index strings) they were ~4 ms a tick at 8 players.)
    if (ArrayBuffer.isView(x) && !(x instanceof DataView)) {
        const n = x.length;
        h = Math.imul(h ^ n, 16777619);
        for (let i = slice >= 0 && n > SNAP_HDEEP_SLICE_MIN ? slice : 0, st = slice >= 0 && n > SNAP_HDEEP_SLICE_MIN ? SNAP_HASH_SLICES : 1; i < n; i += st) {
            const v = x[i];
            h = typeof v === 'number' ? _snapHNum(h, v) : _snapHV(h, v);
        }
        return h;
    }
    if (Array.isArray(x)) {
        h = Math.imul(h ^ x.length, 16777619);
        if (slice >= 0 && x.length > SNAP_HDEEP_SLICE_MIN) { for (let i = slice; i < x.length; i += SNAP_HASH_SLICES) h = _snapHDeep(h, x[i], depth - 1); return h; }
        for (let i = 0; i < x.length; i++) h = _snapHDeep(h, x[i], depth - 1, slice);
        return h;
    }
    if (slice >= 0) {
        let n = 0;
        for (const k in x) if (++n > SNAP_HDEEP_SLICE_MIN) break;
        if (n > SNAP_HDEEP_SLICE_MIN) {
            let i = 0, m = 0;
            for (let k in x) {
                const y = x[k];
                if (y === undefined) continue;
                m++;
                if ((i++ % SNAP_HASH_SLICES) !== slice) continue;
                h = Math.imul(h ^ _snapStrCode(k), 16777619);
                h = _snapHDeep(h, y, depth - 1);
            }
            return Math.imul(h ^ m, 16777619);
        }
    }
    for (let k in x) {
        let y = x[k];
        if (y === undefined) continue;
        h = Math.imul(h ^ _snapStrCode(k), 16777619);
        h = _snapHDeep(h, y, depth - 1, slice);
    }
    return h;
}

// (Areas: the slice's tenth of them, by index, as regions; slice < 0 all.)
// (Areas: those of this slice in one rotation of SNAP_HASH_GRID_ROUNDS, as
// the grid rows; `round` the rotation.)
function _snapHashGlobals(slice = -1, round = 0) {
    let h = 2166136261 | 0;
    h = _snapHNum(h, gameTime);
    h = _snapHNum(h, nextUnitId);
    h = _snapHV(h, !!gameOver);
    h = _snapHDeep(h, winner, 1);
    h = _snapHDeep(h, pendingPathResolveCursor, 1);
    h = _snapHDeep(h, globalSpawnerReadyOrderCounter, 1);
    h = _snapHDeep(h, (rng && typeof rng.getState === 'function') ? rng.getState() : null, 1);
    if (pathfindBudgetByPlayer) for (let i = 0; i < pathfindBudgetByPlayer.length; i++) h = _snapHNum(h, pathfindBudgetByPlayer[i]);
    if (astarNodeBudgetRemainingByPlayer) for (let i = 0; i < astarNodeBudgetRemainingByPlayer.length; i++) h = _snapHNum(h, astarNodeBudgetRemainingByPlayer[i]);
    if (areas) for (let i = slice < 0 ? 0 : slice + SNAP_HASH_SLICES * (round % SNAP_HASH_GRID_ROUNDS), step = slice < 0 ? 1 : SNAP_HASH_SLICES * SNAP_HASH_GRID_ROUNDS; i < areas.length; i += step) {
        const ar = areas[i];
        if (ar) { h = _snapHV(h, !!ar.active); h = _snapHDeep(h, ar.multiplierLevel, 1); }
    }
    let resigned = 0;
    for (let t of (resignedTeams || [])) resigned = (resigned + Math.imul((t | 0) + 1, 2654435761)) | 0;
    h = Math.imul(h ^ resigned, 16777619);
    for (let t of (activeTeamIds || [])) h = Math.imul(h ^ ((t | 0) + 1), 16777619);
    if (modeState !== null) h = _snapHDeep(h, modeState, 4);
    if (simAi !== null) h = _snapHDeep(h, simAi.state, 5);
    if (turnState !== null) h = _snapHDeep(h, turnState, 4);
    h = _snapHV(h, !!_adjacencyPassiveRefreshMode);
    h = Math.imul(h, 16777619); // Reserved zero word from the retired debt mechanic.
    h = _snapHV(h, !!_adjacencyNeedsRecalc);
    h = _snapHV(h, !!_adjacencyDirtyAll);
    h = _snapHDeep(h, _adjacencyLastRecalcTick, 1);
    // (The dirty tiles' order-free sum, kept as they come and go: _AdjDirtySet.)
    let dirty = 0;
    if (_adjacencyDirtyTiles && typeof _adjacencyDirtyTiles.sum === 'number') dirty = _adjacencyDirtyTiles.sum;
    else for (let k of (_adjacencyDirtyTiles || [])) dirty = (dirty + Math.imul((k | 0) + 1, 2654435761)) | 0;
    h = Math.imul(Math.imul(h ^ dirty, 16777619) ^ (_adjacencyDirtyTiles ? _adjacencyDirtyTiles.size : 0), 16777619);
    // Bookkeeping built over several ticks (a patch must carry it too).
    if (typeof _upKeepAccum !== 'undefined' && _upKeepAccum) for (let row of _upKeepAccum) h = _snapHNum(h, row ? row.total : 0);
    if (typeof workerWorkVersionsChecksum === 'function') h = Math.imul(h ^ workerWorkVersionsChecksum(), 16777619);
    if (typeof healerCandidatesChecksum === 'function') h = Math.imul(h ^ healerCandidatesChecksum(), 16777619);
    if (typeof actionBacklogChecksum === 'function') h = Math.imul(h ^ actionBacklogChecksum(), 16777619);
    if (typeof orderQueueChecksum === 'function') h = Math.imul(h ^ orderQueueChecksum(), 16777619);
    return h >>> 0;
}

// Membership and order of one list: its length and the entries at the
// positions of this tick's slice (slice < 0: all); units by id, the others
// by tile.
// (Rotations over which a structure list's positions are all hashed: each
// position every 80 ticks.)
const SNAP_HASH_ORDER_ROUNDS = 2;
function _snapHashOrder(list, slice = -1, round = -1, rounds = SNAP_HASH_GRID_ROUNDS) {
    let h = 2166136261 | 0;
    if (list === 'u') {
        let S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
        let slots = S && typeof _unitSlotMapEnsure === 'function' ? _unitSlotMapEnsure() : null;
        let owners = S ? S.owners : null, ID = S ? S.columns.id : null;
        h = Math.imul(h ^ units.length, 16777619);
        for (let i = slice < 0 ? 0 : slice, step = slice < 0 ? 1 : SNAP_HASH_SLICES; i < units.length; i += step) {
            let si = slots ? slots[i] : -1;
            h = Math.imul(h ^ (si >= 0 && owners.at(si) === units[i] ? ID[si] : units[i].id), 16777619);
        }
    }
    else {
        // (The structures' lists: their lengths every slice, the order of one
        // rotation round's positions (each every SNAP_HASH_SLICES *
        // SNAP_HASH_GRID_ROUNDS ticks): a structure built or lost changes the
        // length and its region.)
        const L = _snapListEntities(list);
        h = Math.imul(h ^ L.length, 16777619);
        const step = slice < 0 ? 1 : round < 0 ? SNAP_HASH_SLICES : SNAP_HASH_SLICES * rounds;
        for (let i = slice < 0 ? 0 : round < 0 ? slice : slice + SNAP_HASH_SLICES * (round % rounds); i < L.length; i += step) {
            const e = L[i];
            h = Math.imul(Math.imul(h ^ e.gx, 16777619) ^ e.gy, 16777619);
        }
    }
    return h >>> 0;
}

// The structure lists' orders (_snapHashOrder's, the lists in SNAP_ORDER_LISTS
// but 'u'): from the tables by one kernel (data_state.js structOrderHashes);
// a thread without kernels (a page's world) reads the lists.
const _SNAP_STO_LISTS = ['t', 'b', 's', 'g', 'a'], _snapStoStarts = new Float64Array(5), _snapStoSteps = new Float64Array(5);
function _snapStructOrders(slice, round, push) {
    for (let k = 0; k < 5; k++) {
        const rounds = k < 3 ? SNAP_HASH_ORDER_ROUNDS : SNAP_HASH_GRID_ROUNDS;
        _snapStoSteps[k] = slice < 0 ? 1 : SNAP_HASH_SLICES * rounds;
        _snapStoStarts[k] = slice < 0 ? 0 : slice + SNAP_HASH_SLICES * (round % rounds);
    }
    const out = typeof structOrderHashes === 'function' ? structOrderHashes(_snapStoStarts, _snapStoSteps) : null;
    for (let k = 0; k < 5; k++) {
        const list = _SNAP_STO_LISTS[k];
        if (!SNAP_ORDER_LISTS.includes(list)) continue;
        push(SNAP_PART_ORDER * SNAP_CODE_SHIFT + SNAP_LIST_CODE[list], out ? out[k] >>> 0 : _snapHashOrder(list, slice, round, k < 3 ? SNAP_HASH_ORDER_ROUNDS : SNAP_HASH_GRID_ROUNDS));
    }
}

let _snapStaticSliceCache = null;
// A tick hash's regions: ry * 1024 + rx below this many in the typed sums
// (the rest in a Map).
const SNAP_ACC_REGIONS = 1 << 20;
// (Buildings' core fields every rotation (1 s), their other fields in their
// round, see _snapTickHashStatic.)
let SNAP_HASH_STATIC_CORE_ALL = true;
// Grid rows (and buildings' full fields): those of this slice, one in this
// many rotations (each row every SNAP_HASH_GRID_ROUNDS rotations: 400 ticks).
const SNAP_HASH_GRID_ROUNDS = 20;
// The grid's cells (type, owner) on a rotation of their own: each row every
// SNAP_HASH_SLICES * SNAP_HASH_CELL_ROUNDS ticks (4 s; ~12k cells a tick on
// a 1000x1000 map). At 20 rounds a changed cell went unnoticed for 20 s.
const SNAP_HASH_CELL_ROUNDS = 4;

// Per slice and rotation (SNAP_HASH_GRID_ROUNDS: each region's buildings
// every SNAP_HASH_SLICES * SNAP_HASH_GRID_ROUNDS ticks): the tile entities
// (buildings, floor items, mines) of its regions, as tile -> [entity, hasher
// kind, seed, region]: kept from the tile entity journal (only changed
// tiles are looked at again); made anew when the tile index was rebuilt.
// Region sums do not depend on the order. An entry names its tile (its
// object is looked up when its round hashes it: made from the tile table, a
// restore's rebuild made every structure's row object at once, ~110 ms at
// 10k towers, 2026-12-04).
function _snapStaticSlices() {
    let c = _snapStaticSliceCache;
    const changes = c && c.w === GRID_W && c.h === GRID_H ? tileEntityChangesSince(c.cursor) : null;
    if (changes === null) {
        c = _snapStaticSliceCache = { w: GRID_W, h: GRID_H, cursor: { epoch: -1, pos: 0 }, slices: Array.from({ length: SNAP_HASH_SLICES * SNAP_HASH_GRID_ROUNDS }, () => new Map()),
            lists: new Array(SNAP_HASH_SLICES * SNAP_HASH_GRID_ROUNDS).fill(null) };
        tileEntityChangesSince(c.cursor);
        const n = _activeTileEntities.tileList(), Tl = _activeTileEntities._tiles;
        for (let i = 0; i < n; i++) _snapStaticPut(c, Tl[i]);
        for (const e of _activeTileEntities._loose) if (e && getTileEntityRef(e.gx, e.gy) === e) _snapStaticPut(c, e.gy * GRID_W + e.gx, e);
        return c.slices;
    }
    for (const t of changes) {
        const gx = t % GRID_W, gy = (t - gx) / GRID_W, rt = SNAP_REGION_TILES;
        _snapStaticSliceOf(gx, gy, c).delete(t);
        c.lists[_snapStaticBucket(Math.floor(gy / rt) * 1024 + Math.floor(gx / rt))] = null;
        if (_ST.n === GRID_W * GRID_H && _ST.ctab && _ST.ctab[t] !== 0) _snapStaticPut(c, t);
        else { const e = getTileEntityRef(gx, gy); if (e) _snapStaticPut(c, t, e); }
    }
    return c.slices;
}
// The structures' core fields (every slice; the rest by rotation) from the
// structure table (data_state.js _ST): owner, energy and construction; a
// mine's amount. (Levels, stacks, timers and statuses are in the round's
// full fields: a divergence there shows in the units it spawns or the
// damage it deals within seconds.) Regions r of this slice (r %
// SNAP_HASH_SLICES), but those of rotation round `skipRound` (hashed whole).
function _snapStaticCoreSweep(slice, skipRound, regions) {
    const T = _ST, W = GRID_W, rt = SNAP_REGION_TILES, S = SNAP_HASH_SLICES;
    if (T.n !== W * GRID_H) return;
    const CODE = T.code, OWN = T.own, UC = T.uc, VAL = T.val, CNT = T.rcnt;
    const rw = Math.ceil(W / rt), rh = Math.ceil(GRID_H / rt);
    for (let ry = 0; ry < rh; ry++) {
        // (region = ry * 1024 + rx, region % S === slice)
        const rx0 = (((slice - (1024 % S) * ry) % S) + S) % S;
        const gy0 = ry * rt, gy1 = Math.min(GRID_H, gy0 + rt);
        for (let rx = rx0; rx < rw; rx += S) {
            if (CNT[ry * rw + rx] === 0) continue;
            const r = ry * 1024 + rx;
            if (Math.floor(r / S) % SNAP_HASH_GRID_ROUNDS === skipRound) continue;
            const gx0 = rx * rt, gx1 = Math.min(W, gx0 + rt);
            let acc = 0, n = 0;
            for (let gy = gy0; gy < gy1; gy++) {
                for (let t = gy * W + gx0, te = gy * W + gx1; t < te; t++) {
                    const c = CODE[t];
                    if (c === 0) continue;
                    const gx = t - gy * W, v = VAL[t];
                    let h = (Math.imul(gx, 4099) + gy) ^ c;
                    if (c < 0x66) h = Math.imul(Math.imul(h ^ OWN[t], 16777619) ^ (UC[t] ? 0x3bd : 0x2bd), 16777619);
                    h = (v | 0) === v ? Math.imul(h ^ v, 16777619) : _snapHNum(h, v);
                    // (A tower's cooldown left (its shots: the snapshot's cd, not
                    // the deadline: one long past is 0 on a restored peer and
                    // its old tick here, the same tower), a barrack's or
                    // spawner's spawn timer.)
                    if (c === 0x22 || c === 0x33 || c === 0x44) { const d = c === 0x22 ? Math.max(0, T.tim[t] - gameTime) : T.tim[t]; h = (d | 0) === d ? Math.imul(h ^ d, 16777619) : _snapHNum(h, d); }
                    acc = (acc + (Math.imul(h ^ (h >>> 15), 2246822519) >>> 0)) | 0;
                    n++;
                }
            }
            if (n) _snapRegionAdd(regions, r, acc);
        }
    }
}
function _snapStaticBucket(r) {
    return (r % SNAP_HASH_SLICES) + SNAP_HASH_SLICES * (Math.floor(r / SNAP_HASH_SLICES) % SNAP_HASH_GRID_ROUNDS);
}
function _snapStaticSliceOf(gx, gy, c) {
    const rt = SNAP_REGION_TILES, r = Math.floor(gy / rt) * 1024 + Math.floor(gx / rt);
    return c.slices[_snapStaticBucket(r)];
}
// The tile entity at tile t, by its kind: towers, barracks, spawners and
// other floor items hashed as buildings, mines as mines. A tabled one (no e)
// by its table code (its class's: structTableAccessors).
function _snapStaticPut(c, t, e = null) {
    const gx = t % GRID_W, gy = (t - gx) / GRID_W;
    let kind = 'b', code = 0x55;
    if (e === null) { code = _ST.code[t]; if (code >= 0x66) kind = 'm'; }
    else { const tt = getTileEntityType(gx, gy);
    if (tt === TILE_ENTITY_GOLDMINE) { kind = 'm'; code = 0x66; }
    else if (tt === TILE_ENTITY_ASTARMINE) { kind = 'm'; code = 0x77; }
    else if (e instanceof Tower) code = 0x22;
    else if (e instanceof Barrack) code = 0x33;
    else if (isSpawnerEntity(e)) code = 0x44; }
    const rt = SNAP_REGION_TILES, r = Math.floor(gy / rt) * 1024 + Math.floor(gx / rt);
    c.slices[_snapStaticBucket(r)].set(t, [t, kind, (Math.imul(gx, 4099) + gy) ^ code, r]);
    c.lists[_snapStaticBucket(r)] = null;
}

// A tick hash's region sums (region -> its entities' hashes summed mod
// 2^32), in first-touch order: typed (a Map's get and set per entity were
// most of the static part's cost); regions past the table in a Map.
// (In the wasm heap: SIM_KERNEL_SNAP_MERGE adds the units' sums and lists
// every region as a pair.)
const _snapRS = { acc: null, stamp: null, list: null, n: 0, now: 0, extra: null };
function _snapRegionsBegin() {
    const R = _snapRS;
    if (!R.acc || R.acc !== _simParReg['snap.racc']) {
        R.acc = simHeapArray(Int32Array, SNAP_ACC_REGIONS); R.stamp = simHeapArray(Int32Array, SNAP_ACC_REGIONS); R.list = simHeapArray(Int32Array, SNAP_ACC_REGIONS);
        simParallelBind('snap.racc', R.acc); simParallelBind('snap.rstamp', R.stamp); simParallelBind('snap.rlist', R.list);
        R.now = 0;
    }
    if (++R.now >= 0x7fffffff) { R.stamp.fill(0); R.now = 1; }
    R.n = 0; R.extra = null;
    return R;
}
function _snapRegionAdd(R, r, h) {
    if (r >= 0 && r < SNAP_ACC_REGIONS) {
        if (R.stamp[r] !== R.now) { R.stamp[r] = R.now; R.acc[r] = h | 0; R.list[R.n++] = r; }
        else R.acc[r] = (R.acc[r] + h) | 0;
        return;
    }
    const E = R.extra || (R.extra = new Map()), prev = E.get(r);
    E.set(r, prev === undefined ? h >>> 0 : ((prev + h) >>> 0));
}

// Worker reservations (target tile and worker type -> unit). The table is
// state of its own: it keeps entries its units no longer point at (a target
// dropped without releasing it, a unit that has since died and left the
// list), and those still turn other workers away. So it is hashed and sent
// per region of the target tile, not rebuilt from the units.
function _snapReservationRegion(slot) {
    let tile = Math.floor(slot / _WORKER_TARGET_LOAD_TYPE_COUNT);
    return Math.floor(Math.floor(tile / GRID_W) / SNAP_REGION_TILES) * 1024 + Math.floor((tile % GRID_W) / SNAP_REGION_TILES);
}

// The same region as a dense index (ry * columns + rx), and how many.
function _snapReservationRegionIndex(slot) {
    let tile = Math.floor(slot / _WORKER_TARGET_LOAD_TYPE_COUNT);
    return Math.floor(Math.floor(tile / GRID_W) / SNAP_REGION_TILES) * Math.ceil(GRID_W / SNAP_REGION_TILES) + Math.floor((tile % GRID_W) / SNAP_REGION_TILES);
}
function _snapReservationRegionCount() { return Math.ceil(GRID_W / SNAP_REGION_TILES) * Math.ceil(GRID_H / SNAP_REGION_TILES); }

function _snapReservationHash(slot, u) {
    let h = Math.imul((slot + 1) ^ Math.imul((Number(u.id) | 0) + 0x3c6ef372, 2654435761), 2246822519) ^ (u.dead ? 0x6b43a9b5 : 0x1b873593);
    return Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
}

// fn(slot, unit) for the entries whose target tile is in region r.
function _snapForRegionReservations(r, fn, withUnit = true) {
    let table = workerReservedTiles, n = _WORKER_TARGET_LOAD_TYPE_COUNT, rt = SNAP_REGION_TILES;
    let ry = Math.floor(r / 1024), rx = r - ry * 1024;
    let gx0 = rx * rt, gx1 = Math.min(GRID_W, gx0 + rt);
    if (!table || gx0 >= gx1) return;
    for (let gy = ry * rt, gy1 = Math.min(GRID_H, gy + rt); gy < gy1; gy++) {
        for (let slot = (gy * GRID_W + gx0) * n, end = (gy * GRID_W + gx1) * n; slot < end; slot++) {
            if (table[slot]) fn(slot, withUnit ? workerReservedAt(slot) : null);
        }
    }
}

// fn(slot, unit, region) for every entry, or (slice >= 0) for the entries of
// that hash slice's regions only (a tenth of the table).
function _snapForReservations(slice, fn, round = -1) {
    let table = workerReservedTiles;
    if (!table || table.length === 0) return;
    if (slice < 0) {
        for (let slot = 0; slot < table.length; slot++) if (table[slot]) fn(slot, workerReservedAt(slot), _snapReservationRegion(slot));
        return;
    }
    let rt = SNAP_REGION_TILES, rw = Math.ceil(GRID_W / rt), rh = Math.ceil(GRID_H / rt);
    // (Regions with no entry skipped: the occupied-slot counts per region.)
    let counts = typeof _workerReservedCounts === 'function' ? _workerReservedCounts() : null;
    for (let ry = 0; ry < rh; ry++) {
        // region = ry * 1024 + rx
        let rx0 = (((slice - (1024 % SNAP_HASH_SLICES) * ry) % SNAP_HASH_SLICES) + SNAP_HASH_SLICES) % SNAP_HASH_SLICES;
        for (let rx = rx0; rx < rw; rx += SNAP_HASH_SLICES) {
            if (counts && counts[ry * rw + rx] === 0) continue;
            let r = ry * 1024 + rx;
            // (One rotation round's regions, as the buildings': round >= 0.)
            if (round >= 0 && Math.floor(r / SNAP_HASH_SLICES) % SNAP_HASH_GRID_ROUNDS !== round) continue;
            _snapForRegionReservations(r, (slot, u) => fn(slot, u, r));
        }
    }
}


// Restores the table from [slot, unit, ...]. A partial restore first drops
// what it replaces: entries on the carried regions' tiles and the entry of
// each unit it carries (the patch holds those); the entry of a unit it
// removes stays as the entry of a dead unit (as the host holds it once the
// unit has left its list).
function _snapDecodeReservations(enc, partial = null) {
    let table = workerReservedTiles;
    // (Written directly here: the counts are made again when next asked.)
    if (typeof workerReservedCountsInvalidate === 'function') workerReservedCountsInvalidate();
    let gone = new Map();
    let placeholder = id => {
        let p = gone.get(id);
        if (p === undefined) gone.set(id, p = { id, dead: true, _workerReservedTileIndex: -1 });
        return p;
    };
    if (partial) {
        // The carried regions' entries, and the entry each carried or
        // removed unit held elsewhere (by its slot from before the restore).
        for (let r of partial.regions) _snapForRegionReservations(r, slot => { table[slot] = 0; }, false);
        let ids = new Set();
        for (let u of partial.carried) ids.add(u.id);
        for (let [u, slot] of partial.slots) {
            if (!(slot >= 0 && slot < table.length) || table[slot] !== u.id) continue;
            // Carried (or replaced by a unit of the same id): the patch has
            // its entries; otherwise it left the list (its id: dead).
            table[slot] = ids.has(u.id) ? 0 : (Number(u.id) || 0);
        }
    }
    if (!Array.isArray(enc)) return;
    for (let j = 0; j + 1 < enc.length; j += 2) {
        let slot = enc[j];
        if (!(Number.isInteger(slot) && slot >= 0 && slot < table.length)) continue;
        let x = enc[j + 1];
        let u = typeof x === 'number' ? placeholder(x) : _snapD(x);
        table[slot] = (u && typeof u === 'object') ? (Number(u.id) | 0) : 0;
    }
}

// snapTickHash's parts other than the units': buildings and mines (their
// slices cached until the tile index changes), drops, reservations (summed
// into `regions`) and the grid rows (pushed).
function _snapTickHashStatic(t, slice, allSlices, regions, push) {
    const rt = SNAP_REGION_TILES;
    // Buildings and mines never move: their slices are cached until the
    // tile index changes (something built, destroyed or depleted).
    _snapStaticSlices();
    const slices = _snapStaticSliceCache.slices, lists = _snapStaticSliceCache.lists;
    const listOf = k => lists[k] || (lists[k] = Array.from(slices[k].values()));
    let hashStatic = (entries) => {
        for (const en of entries) {
            const t = en[0], gx = t % GRID_W, e = getTileEntityRef(gx, (t - gx) / GRID_W);
            if (!e) continue;
            let h = _snapHashers[en[1]](e, en[2], _snapF64, _snapI32, _snapHV, _snapHPath);
            h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
            let r = en[3];
            _snapRegionAdd(regions, r, h);
        }
    };
    if (allSlices) for (let k = 0; k < slices.length; k++) hashStatic(listOf(k));
    else {
        // (This slice's regions: this rotation's round by all their fields
        // (each building every SNAP_HASH_SLICES * SNAP_HASH_GRID_ROUNDS
        // ticks), the others' structures by their core fields, from the
        // structure table.)
        const round = Math.floor(t / SNAP_HASH_SLICES) % SNAP_HASH_GRID_ROUNDS;
        hashStatic(listOf(slice + SNAP_HASH_SLICES * round));
        if (SNAP_HASH_STATIC_CORE_ALL) _snapStaticCoreSweep(slice, round, regions);
        // (Every mine, every hash, and a mine that differs shows nowhere
        // else for a long time: each region's sum of its mines' terms, kept
        // by the table (data_state.js _stMineTerm).)
        if (typeof _ST !== 'undefined' && _ST.n && _ST.mineN && _ST.mineSum) {
            const T = _ST, RA = T.mineRegArr, SUM = T.mineSum, rw = T.rw;
            for (let k = 0, nr = T.mineRegN; k < nr; k++) {
                const ri = RA[k], ry = (ri / rw) | 0;
                _snapRegionAdd(regions, ry * 1024 + (ri - ry * rw), SUM[ri]);
            }
        }
        // (The worker reservations' per-region digests, every slice: kept by
        // workerReservedSet; regions without entries passed over.)
        if (typeof _workerReservedSums === 'function') {
            const counts = _workerReservedCounts(), sums = _workerReservedSums();
            if (counts && sums) {
                const S = SNAP_HASH_SLICES, rw = Math.ceil(GRID_W / rt), rh = Math.ceil(GRID_H / rt);
                for (let ry = 0; ry < rh; ry++) for (let rx = (((slice - (1024 % S) * ry) % S) + S) % S; rx < rw; rx += S) {
                    const i = ry * rw + rx;
                    if (counts[i] === 0) continue;
                    const h = Math.imul(sums[i] ^ 0x51ed27, 2246822519);
                    _snapRegionAdd(regions, ry * 1024 + rx, (h ^ (h >>> 15)) >>> 0);
                }
            }
        }
    }
    // (Each region's reservations every SNAP_HASH_SLICES * SNAP_HASH_GRID_ROUNDS
    // ticks, with its buildings' round: walking a slice's slots every tick
    // was ~0.8 ms at 400k units; a divergence there shows in the workers.)
    _snapForReservations(allSlices ? -1 : slice, (slot, u, r) => {
        let h = _snapReservationHash(slot, u);
        _snapRegionAdd(regions, r, h);
    }, allSlices ? -1 : Math.floor(t / SNAP_HASH_SLICES) % SNAP_HASH_GRID_ROUNDS);
    // Grid rows of this slice, in one rotation of SNAP_HASH_CELL_ROUNDS:
    // cell types and owners.
    {
        let h = 2166136261 | 0;
        const gstep = SNAP_HASH_SLICES * SNAP_HASH_CELL_ROUNDS, g0 = slice + SNAP_HASH_SLICES * (Math.floor(t / SNAP_HASH_SLICES) % SNAP_HASH_CELL_ROUNDS);
        for (let gy = allSlices ? 0 : g0; gy < GRID_H; gy += allSlices ? 1 : gstep) {
            let row = grid[gy];
            if (!row) continue;
            for (let gx = 0; gx < GRID_W; gx++) {
                let c = row[gx];
                h = Math.imul(Math.imul(h ^ cellType[(c) - 1], 16777619) ^ cellOwner[(c) - 1], 16777619);
            }
        }
        push(SNAP_PART_GRID * SNAP_CODE_SHIFT, h >>> 0);
    }
}

// The units kernel's per-job lists (SIM_KERNEL_SNAP_REGION): room for
// `room` positions over `jobs` jobs.
function _snapUnitLists(room, jobs) {
    for (const nm of ['snap.pr', 'snap.ph', 'snap.nl', 'snap.nlh', 'snap.nu']) {
        const a = _simParReg[nm];
        if (!a || a.length < room) simParallelBind(nm, simHeapArray(Int32Array, simReserveCap(room)));
    }
    if (!_simParReg['snap.cc'] || _simParReg['snap.cc'].length < jobs * 4) simParallelBind('snap.cc', simHeapArray(Int32Array, Math.max(256, jobs * 8)));
    if (!_simParReg['snap.ord'] || _simParReg['snap.ord'].length < jobs) simParallelBind('snap.ord', simHeapArray(Int32Array, Math.max(64, jobs * 2)));
}
// The merge kernel's output: room for n pairs.
function _snapPairsOut(n) {
    let a = _simParReg['snap.pout'];
    if (!a || a.length < 2 * n) simParallelBind('snap.pout', a = simHeapArray(Int32Array, simReserveCap(2 * n)));
    if (!_simParReg['snap.pres']) simParallelBind('snap.pres', simHeapArray(Int32Array, 4));
    return a;
}
const _snapMergeP = new Float64Array(8);
// A hash's pairs: a view of a buffer that an evicted record left, when one is
// large enough (a new ArrayBuffer every tick, external memory, made V8 force
// memory-reducing full collections: 0.3-0.8 s pauses at 800k units).
const _snapPairsFree = [];
function _snapPairsBuf(n) {
    for (let i = _snapPairsFree.length - 1; i >= 0; i--) {
        const b = _snapPairsFree[i];
        if (b.byteLength >= n * 4) { _snapPairsFree[i] = _snapPairsFree[_snapPairsFree.length - 1]; _snapPairsFree.pop(); return new Uint32Array(b, 0, n); }
    }
    return new Uint32Array(new ArrayBuffer(Math.ceil(n * 1.25 / 1024) * 4096), 0, n);
}
let _snapUnitJobs = 0;
// Hashes one slice of the regions (or all of them) and the small parts.
// Returns { tick, sum, pairs: Uint32Array [code, hash, ...] }.
function snapTickHash(tick, allSlices = false) {
    // (The hash's index: its slice and rotations.)
    let t = allSlices ? Math.floor(tick) : Math.floor(Math.floor(tick) / SNAP_HASH_EVERY);
    let slice = ((t % SNAP_HASH_SLICES) + SNAP_HASH_SLICES) % SNAP_HASH_SLICES;
    // (The few parts' pairs here; the regions' from the merge kernel.)
    const fixed = [];
    let sum = 0;
    const push = (code, h) => {
        fixed.push(code, h);
        sum = (sum + Math.imul(h ^ Math.imul(code + 1, 2654435761), 2246822519)) >>> 0;
    };
    {
        let h = 2166136261 | 0;
        // (Big research tables and queues a slice a hash: _snapHDeep.)
        for (let p of players) h = _snapHDeep(h, p, 4, allSlices ? -1 : slice);
        push(SNAP_PART_PLAYERS * SNAP_CODE_SHIFT, h >>> 0);
        // (The shots: a kernel's sum over the pool, projectile.js projHash.)
        push(SNAP_PART_PROJECTILES * SNAP_CODE_SHIFT, projHash());
        push(SNAP_PART_GLOBALS * SNAP_CODE_SHIFT, _snapHashGlobals(allSlices ? -1 : slice, Math.floor(t / SNAP_HASH_SLICES)));
        // (The units' order: from the units kernel below.)
        // (The towers', barracks' and spawners' order in SNAP_HASH_ORDER_ROUNDS
        // rotations (their updates go in that order); mines' and drops' in
        // the grid's.)
        _snapStructOrders(allSlices ? -1 : slice, Math.floor(t / SNAP_HASH_SLICES) % SNAP_HASH_GRID_ROUNDS, push);
    }
    // Entities of this slice's regions, summed per region (order-free).
    const regions = _snapRegionsBegin();
    const ts = TILE * SNAP_REGION_TILES;
    // Units: the slice's block of the list (all of it with all slices; a
    // block, not every SNAP_HASH_SLICES-th: units listed together mostly hold
    // slots together, read in runs) through the kernel in the background,
    // while the structures' parts are hashed here.
    const S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    const slots = S && units.length && typeof _unitSlotMapEnsure === 'function' ? _unitSlotMapEnsure() : null;
    const per = SNAP_HASH_UNITS_PER_JOB;
    const u0 = allSlices ? 0 : Math.floor(slice * units.length / SNAP_HASH_SLICES), u1 = allSlices ? units.length : Math.floor((slice + 1) * units.length / SNAP_HASH_SLICES);
    let jobs = 0;
    if (slots) {
        if (typeof simUnitTargetsResolve === 'function') simUnitTargetsResolve();
        jobs = Math.max(1, Math.ceil((u1 - u0) / per));
        _snapUnitLists(jobs * per, jobs);
        simParallelBind('ix.slots', slots);
        // (The worker target types' terms: wk.ttTerm, bound once.)
        simWttTerms();
        // (Its own lane: lane 0 holds the next tick's separation, which a
        // post there waited for, run by this thread.)
        const B = simParallelStageParams(SIM_LANE_HASH, 0);
        B.fill(0);
        B[0] = units.length; B[1] = per; B[2] = ts; B[3] = u0; B[4] = u1; B[9] = SNAP_ACC_REGIONS;
        simParallelBackground(SIM_KERNEL_SNAP_REGION, jobs, SIM_LANE_HASH);
    }
    _snapUnitJobs = jobs;
    // The parts without the units (while the kernel runs).
    _snapTickHashStatic(t, slice, allSlices, regions, push);
    let unitOrder;
    let unitPairs = 0;
    if (jobs) {
        simParallelBackgroundWait(SIM_LANE_HASH);
        // The units' order: the jobs' sums and the positions without a slot;
        // units outside the summed regions into the others.
        const R = _simParReg, CC = R['snap.cc'], ORD = R['snap.ord'], NU = R['snap.nu'], NL = R['snap.nl'], NLH = R['snap.nlh'];
        const CX = S.columns.x, CY = S.columns.y;
        let h = Math.imul(2166136261 ^ units.length, 16777619);
        for (let j = 0; j < jobs; j++) {
            const b = j * per;
            h = (h + ORD[j]) | 0;
            unitPairs += CC[j * 4];
            for (let k = 0, c = CC[j * 4 + 3]; k < c; k++) { const i = NU[b + k]; h = (h + _snapOrderMix(i, units[i].id)) | 0; }
            for (let k = 0, c = CC[j * 4 + 2]; k < c; k++) { const si = NL[b + k]; _snapRegionAdd(regions, Math.floor(CY[si] * 0.125 / ts) * 1024 + Math.floor(CX[si] * 0.125 / ts), NLH[b + k] >>> 0); }
        }
        unitOrder = h >>> 0;
    } else { unitOrder = _snapHashOrder('u', allSlices ? -1 : slice); _snapUnitLists(0, 1); }
    push(SNAP_PART_ORDER * SNAP_CODE_SHIFT + SNAP_LIST_CODE.u, unitOrder);
    // The units' region sums added to the others', and every region as a
    // pair (SIM_KERNEL_SNAP_MERGE, here: one job).
    const out = _snapPairsOut(regions.n + unitPairs);
    const MP = _snapMergeP;
    MP[0] = jobs; MP[1] = per; MP[2] = regions.now; MP[3] = regions.n; MP[4] = SNAP_ACC_REGIONS; MP[5] = SNAP_PART_REGION * SNAP_CODE_SHIFT;
    SIM_KERNELS[SIM_KERNEL_SNAP_MERGE](_simParReg, MP, 0);
    const res = _simParReg['snap.pres'], nReg = res[0];
    regions.n = nReg;
    sum = (sum + res[1]) >>> 0;
    if (regions.extra) for (let [r, h] of regions.extra) push(SNAP_PART_REGION * SNAP_CODE_SHIFT + r, h);
    const pairs = _snapPairsBuf(fixed.length + 2 * nReg);
    pairs.set(fixed);
    pairs.set(out.subarray(0, 2 * nReg), fixed.length);
    return { tick: Math.floor(tick), sum, pairs };
}

// This peer's recent tick hashes, for comparing with another peer's.
const SNAP_HASH_HISTORY_TICKS = 200;
let _snapHashHistory = new Map();

function snapRecordTickHash(tick) {
    // Exact-lockstep debug mode hashes everything every tick: it stops at the
    // first tick anything differs and names all of it. The match's last tick too: its hash is what the host's
    // result confirms (utils_networking.js _guestFinalStateAgrees), and a slice alone missed a difference in the
    // others (audit row 104).
    return snapStoreTickHash(snapTickHash(tick, !!lockstepStrictDebugMode || !!gameOver));
}

// Records a tick hash computed elsewhere (the simulation worker's).
function snapStoreTickHash(r) {
    _snapHashHistory.set(r.tick, r);
    if (_snapHashHistory.size > SNAP_HASH_HISTORY_TICKS) {
        for (let [k, old] of _snapHashHistory) {
            if (k > r.tick - SNAP_HASH_HISTORY_TICKS) break;
            _snapHashHistory.delete(k);
            // (Its pairs' buffer for a later hash: nothing else holds a
            // record this old.)
            const p = old.pairs;
            if (p instanceof Uint32Array && p.byteOffset === 0 && _snapPairsFree.length < 8) _snapPairsFree.push(p.buffer);
        }
    }
    return r;
}

// The newest tick hash recorded (null: none).
function snapNewestTickHash() {
    let best = null;
    for (const r of _snapHashHistory.values()) if (!best || r.tick > best.tick) best = r;
    return best;
}
function snapGetTickHash(tick) {
    return _snapHashHistory.get(Math.floor(tick)) || null;
}

// The last full rotation of recorded hashes up to `tick` (every region once;
// and the hash before them: a request comes at the first hashed tick a
// rotation after the divergence, which may be one hash past it).
function snapHashRotation(tick) {
    let out = [];
    for (let t = Math.floor(tick) - SNAP_HASH_ROTATION_TICKS - SNAP_HASH_EVERY + 1; t <= tick; t++) {
        let r = _snapHashHistory.get(t);
        // (As plain arrays: the rotation goes over the network.)
        if (r) out.push({ tick: r.tick, sum: r.sum, pairs: Array.from(r.pairs) });
    }
    return out;
}

function snapResetHashHistory() {
    _snapHashHistory = new Map();
}

// Codes whose hashes differ between two snapTickHash results of one tick.
function snapDiffTickHash(mine, theirs) {
    let a = new Map(), b = new Map();
    let pa = (mine && mine.pairs) || [], pb = (theirs && theirs.pairs) || [];
    for (let i = 0; i < pa.length; i += 2) a.set(pa[i], pa[i + 1]);
    for (let i = 0; i < pb.length; i += 2) b.set(pb[i], pb[i + 1]);
    let out = [];
    for (let [k, h] of a) if (b.get(k) !== h) out.push(k);
    for (let k of b.keys()) if (!a.has(k)) out.push(k);
    return out;
}

// Differing codes in words, for exact-lockstep mode's stop message: the
// parts, and what the regions hold on this peer.
function snapDescribeCodes(codes, limit = 12) {
    let b = snapBucketsFromCodes(codes, 0);
    let out = [];
    if (b.players) out.push('players');
    if (b.projectiles) out.push('projectiles');
    if (b.globals) out.push('globals');
    if (b.grid) out.push('grid cells');
    for (let list of b.orders) out.push('membership of list ' + list);
    let rt = SNAP_REGION_TILES;
    for (let r of b.regions) {
        let ry = Math.floor(r / 1024), rx = r - ry * 1024;
        let things = [];
        for (let u of units) if (_snapUnitRegion(u) === r) things.push('unit ' + u.id + ' ' + u.unitType + (u.dead ? ' (dead)' : ''));
        for (let list of ['t', 'b', 's', 'f', 'g', 'a']) {
            for (let gy = ry * rt; gy < ry * rt + rt && gy < GRID_H; gy++) for (let gx = rx * rt; gx < rx * rt + rt && gx < GRID_W; gx++) {
                let e = _snapEntityAtTile(list, gx, gy);
                if (e && e.gx === gx && e.gy === gy) things.push((e.type || e.unitType || list) + ' at ' + gx + ',' + gy);
            }
        }
        out.push('tiles ' + (rx * rt) + '-' + (rx * rt + rt - 1) + ',' + (ry * rt) + '-' + (ry * rt + rt - 1) + ': ' + (things.slice(0, 6).join(', ') || 'nothing'));
    }
    return out.slice(0, limit);
}

// Differing codes -> what a delta carries: every entity in the differing
// regions and the regions around them (a divergence spreads to what is
// nearby while the fix is on its way), players, projectiles, the grid, and
// the orders of lists whose membership or order differs.
function snapBucketsFromCodes(codes, dilate = 1) {
    let out = { regions: new Set(), players: false, projectiles: false, grid: false, globals: false, orders: new Set(), count: 0 };
    let seeds = [];
    for (let code of codes) {
        let part = Math.floor(code / SNAP_CODE_SHIFT);
        let index = code - part * SNAP_CODE_SHIFT;
        out.count++;
        if (part === SNAP_PART_REGION) seeds.push(index);
        else if (part === SNAP_PART_PLAYERS) out.players = true;
        else if (part === SNAP_PART_PROJECTILES) out.projectiles = true;
        else if (part === SNAP_PART_GLOBALS) out.globals = true;
        else if (part === SNAP_PART_GRID) out.grid = true;
        else if (part === SNAP_PART_ORDER) { let list = SNAP_LISTS[index]; if (list) out.orders.add(list); }
    }
    for (let r of seeds) {
        let ry = Math.floor(r / 1024), rx = r - ry * 1024;
        for (let dy = -dilate; dy <= dilate; dy++) for (let dx = -dilate; dx <= dilate; dx++) {
            let x = rx + dx, y = ry + dy;
            if (x >= 0 && y >= 0 && x < 1024) out.regions.add(y * 1024 + x);
        }
    }
    return out;
}

// ---------------------------------------------------------------------------
// Generated per-layout code
// ---------------------------------------------------------------------------
const _snapShapeCache = new Map();

function _snapKeysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
}

function _snapGetShape(keys) {
    let id = keys.join('\u0001');
    let shape = _snapShapeCache.get(id);
    if (shape) return shape;
    let cols = [];
    for (let k of keys) if (!SNAP_SKIP_KEYS.has(k)) cols.push(k);
    // A unit's path goes from its current step on (see _snapEncodePath).
    let unitPath = cols.includes('path') && cols.includes('pathIndex');
    let acc = k => '[' + JSON.stringify(k) + ']';
    let full = 'return [' + cols.map(k => (unitPath && k === 'path') ? 'EP(o)' : 'E(o' + acc(k) + ')').join(',') + '];';
    let diff = 'let v;\n' + cols.map((k, i) => (unitPath && k === 'path')
        ? 'if (o.path !== t.path || o.pathIndex !== t.pathIndex) out.push(' + i + ', EP(o));'
        : 'if ((v = o' + acc(k) + ') !== t' + acc(k) + ') out.push(' + i + ', E(v));').join('\n');
    // Every key is written in the original order (skipped ones as
    // undefined), so restored objects get the same property layout.
    let ci = 0;
    let assign = keys.map(k => SNAP_SKIP_KEYS.has(k) ? 'o' + acc(k) + ' = undefined;' : 'o' + acc(k) + ' = v[' + (ci++) + '];').join('\n');
    let fullFn = null, diffFn = null, assignFn = null;
    shape = {
        id, keys, cols,
        colIndex: new Map(cols.map((k, i) => [k, i])),
        full: (o, E, EP) => (fullFn || (fullFn = new Function('o', 'E', 'EP', full)))(o, E, EP),
        diff: (o, t, E, EP, out) => (diffFn || (diffFn = new Function('o', 't', 'E', 'EP', 'out', diff)))(o, t, E, EP, out),
        assign: (o, v) => (assignFn || (assignFn = new Function('o', 'v', assign)))(o, v),
        encGen: -1, encTpls: null, encIndex: -1
    };
    _snapShapeCache.set(id, shape);
    return shape;
}

// Shape of an entity, trying the recent ones of the same list first.
function _snapShapeOf(e, mru) {
    let keys = simUnitStateKeys(e);
    for (let i = 0; i < mru.length; i++) {
        let s = mru[i];
        if (_snapKeysEqual(keys, s.keys)) {
            if (i > 0) { mru[i] = mru[0]; mru[0] = s; }
            return s;
        }
    }
    let s = _snapGetShape(keys);
    mru.unshift(s);
    if (mru.length > 8) mru.length = 8;
    return s;
}

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------
let _snapEnc = null;
let _snapEncGen = 0;
let _snapStatRefCache = { maps: null, index: null };

// Stat map entry -> pointer, cached while the per-player maps are the same
// objects; a pointer is checked against the map whenever it is used.
function _snapStatIndex() {
    let maps = PRECOMPUTED_STATS_MAP_PLAYER;
    let cache = _snapStatRefCache;
    let valid = !!cache.index && cache.maps.length === maps.length;
    if (valid) for (let i = 0; i < maps.length; i++) if (cache.maps[i] !== maps[i]) { valid = false; break; }
    if (valid) return cache.index;
    let index = new Map();
    for (let p = 0; p < maps.length; p++) {
        let entry = maps[p];
        if (!entry) continue;
        for (let kind of ['unit', 'building']) {
            let branch = entry[kind];
            if (!branch) continue;
            let k = kind === 'unit' ? 'u' : 'b';
            for (let key in branch) {
                let arr = branch[key];
                if (!Array.isArray(arr)) continue;
                for (let lvl = 0; lvl < arr.length; lvl++) {
                    let t = arr[lvl];
                    if (t && typeof t === 'object' && !index.has(t)) index.set(t, [p, kind, key, lvl, '~M' + p + ',' + k + ',' + key + ',' + lvl]);
                }
            }
        }
    }
    _snapStatRefCache = { maps: maps.slice(), index };
    return index;
}

function _snapStatRefString(obj, index) {
    let loc = index.get(obj);
    if (loc === undefined) return null;
    let entry = PRECOMPUTED_STATS_MAP_PLAYER[loc[0]];
    let branch = entry && entry[loc[1]];
    let arr = branch && branch[loc[2]];
    if (!arr || arr[loc[3]] !== obj) return null;
    return loc[4];
}

// Reference of an entity in its list, found from the entity itself.
function _snapRootRef(v) {
    let ctx = _snapEnc;
    if (v instanceof Unit) {
        // (A unit of the id table by its id; one that left it (dead), none: sent by value.)
        const id = v.id;
        return v._us && getUnitById(id) === v ? '~u' + id : null;
    }
    let gx = v.gx, gy = v.gy;
    if (typeof gx === 'number' && typeof gy === 'number' && gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H) {
        if (v instanceof Tower) return getTileEntityRef(gx, gy) === v ? '~t' + gx + ',' + gy : null;
        let cell = grid[gy][gx];
        if (v instanceof Barrack) return cellItemGet(cell) === v ? '~b' + gx + ',' + gy : null;
        if (isSpawnerEntity(v)) return cellItemGet(cell) === v ? '~s' + gx + ',' + gy : null;
        {
            if (cellItemGet(cell) === v) return '~f' + gx + ',' + gy;
            if (getTileEntityRef(gx, gy) === v) {
                let type = getTileEntityType(gx, gy);
                if (type === TILE_ENTITY_GOLDMINE) return '~g' + gx + ',' + gy;
                if (type === TILE_ENTITY_ASTARMINE) return '~a' + gx + ',' + gy;
            }
        }
    }
    let pi = players.indexOf(v);
    if (pi >= 0) return '~P' + pi;
    if (!ctx.defs) {
        ctx.defs = new Map();
        for (let key in BASE_UNIT_STATS) { let d = BASE_UNIT_STATS[key]; if (d && typeof d === 'object' && !ctx.defs.has(d)) ctx.defs.set(d, '~Ku' + key); }
        for (let key in BASE_CARD_TYPES) { let d = BASE_CARD_TYPES[key]; if (d && typeof d === 'object' && !ctx.defs.has(d)) ctx.defs.set(d, '~Kb' + key); }
    }
    let d = ctx.defs.get(v);
    return d === undefined ? null : d;
}

const _SNAP_STEPS = 'abcdefghi';

// A unit's path from the step before its current one: [~P, length, skip,
// x0, y0, steps] (steps: one letter per unit move, '(dx,dy)' otherwise).
// Encoded paths are cached per path array (a unit gets a new array when it
// repaths): the steps from the start, and where each step begins in them.
const _snapPathCache = new WeakMap();

function _snapPathSteps(a) {
    let hit = _snapPathCache.get(a);
    if (hit !== undefined) return hit;
    let n = a.length;
    let first = a[0];
    let ok = first !== null && typeof first === 'object' && Object.getPrototypeOf(first) === Object.prototype;
    let px = ok ? first.x : 0, py = ok ? first.y : 0;
    ok = ok && Number.isInteger(px) && Number.isInteger(py) && !(px === 0 && 1 / px < 0) && !(py === 0 && 1 / py < 0);
    let s = '';
    let offsets = null;
    for (let i = 1; ok && i < n; i++) {
        let p = a[i];
        if (p === null || typeof p !== 'object' || Object.getPrototypeOf(p) !== Object.prototype) { ok = false; break; }
        let x = p.x, y = p.y;
        if (!Number.isInteger(x) || !Number.isInteger(y) || (x === 0 && 1 / x < 0) || (y === 0 && 1 / y < 0)) { ok = false; break; }
        let dx = x - px, dy = y - py;
        if (dx >= -1 && dx <= 1 && dy >= -1 && dy <= 1) {
            if (offsets !== null) offsets.push(s.length);
            s += _SNAP_STEPS[(dx + 1) * 3 + dy + 1];
        } else {
            if (offsets === null) { offsets = []; for (let k = 1; k < i; k++) offsets.push(k - 1); }
            offsets.push(s.length);
            s += '(' + dx + ',' + dy + ')';
        }
        px = x; py = y;
    }
    if (ok) {
        // Steps are plain {x, y}; check a few for extra fields.
        for (let k of [0, n - 1, n >> 1]) {
            let c = 0;
            for (let _ in a[k]) c++;
            if (c !== 2) { ok = false; break; }
        }
    }
    hit = ok ? { steps: s, offsets, n, last: a[n - 1], lastX: a[n - 1].x, lastY: a[n - 1].y } : null;
    _snapPathCache.set(a, hit);
    return hit;
}

function _snapEncodePath(o) {
    let a = o.path;
    if (!Array.isArray(a) || a.length === 0) return _snapE(a);
    let n = a.length;
    let skip = Math.max(0, Math.min(n - 1, (o.pathIndex | 0) - 1));
    let enc = _snapPathSteps(a);
    // Paths are not edited in place; should one be, its cache is redone.
    if (enc !== null && (enc.n !== n || enc.last !== a[n - 1] || enc.lastX !== a[n - 1].x || enc.lastY !== a[n - 1].y)) {
        _snapPathCache.delete(a);
        enc = _snapPathSteps(a);
    }
    if (enc === null) return _snapE(a);
    let first = a[skip];
    let from = skip === 0 ? 0 : (enc.offsets === null ? skip : (skip < enc.offsets.length ? enc.offsets[skip] : enc.steps.length));
    return ['~P', n, skip, first.x, first.y, from === 0 ? enc.steps : enc.steps.slice(from)];
}

function _snapDecodePath(enc) {
    let n = enc[1], skip = enc[2];
    let x = enc[3], y = enc[4], s = enc[5];
    let out = new Array(n);
    let head = { x, y };
    // Steps before the current one are never read again.
    for (let i = 0; i <= skip; i++) out[i] = head;
    let k = skip;
    for (let i = 0; i < s.length; i++) {
        let c = s.charCodeAt(i);
        if (c === 40) { // '('
            let close = s.indexOf(')', i);
            let comma = s.indexOf(',', i);
            x += +s.slice(i + 1, comma);
            y += +s.slice(comma + 1, close);
            i = close;
        } else {
            let d = c - 97;
            x += Math.floor(d / 3) - 1;
            y += (d % 3) - 1;
        }
        out[++k] = { x, y };
    }
    return out;
}

function _snapE(v) {
    switch (typeof v) {
        case 'number':
            if (v === v && v !== Infinity && v !== -Infinity && (v !== 0 || 1 / v > 0)) return v;
            return v !== v ? '~N' : v === Infinity ? '~I' : v === -Infinity ? '~J' : '~Z';
        case 'string':
            return v.charCodeAt(0) === SNAP_TILDE ? '~' + v : v;
        case 'boolean':
            return v;
        case 'object':
            return v === null ? null : _snapEObj(v);
    }
    return '~';
}

function _snapEObj(v) {
    let ctx = _snapEnc;
    let r = ctx.refs.get(v);
    if (r === undefined) {
        r = _snapRootRef(v);
        if (r === null && !Array.isArray(v)) r = _snapStatRefString(v, ctx.statIndex);
        ctx.refs.set(v, r);
    }
    if (r !== null) {
        if (ctx.track !== null) { let c = r.charCodeAt(1); if (c !== 75 && c !== 77) ctx.track.add(v); }
        return r;
    }
    let id = ctx.poolIds.get(v);
    if (id !== undefined) return ctx.poolRefs[id];
    id = ctx.pool.length;
    let ref = '~o' + id;
    ctx.poolIds.set(v, id);
    ctx.poolRefs.push(ref);
    ctx.pool.push(0);
    ctx.pool[id] = _snapEncodePoolValue(v);
    return ref;
}

function _snapEncodePoolValue(v) {
    if (Array.isArray(v)) {
        let out = new Array(v.length + 1);
        out[0] = '~a';
        for (let i = 0; i < v.length; i++) out[i + 1] = _snapE(v[i]);
        return out;
    }
    if (v instanceof Map) {
        let out = [];
        for (let [k, x] of v) out.push(_snapE(k), _snapE(x));
        return ['~m', out];
    }
    if (v instanceof Set) {
        let out = [];
        for (let x of v) out.push(_snapE(x));
        return ['~s', out];
    }
    if (ArrayBuffer.isView(v)) return ['~ta', v.constructor.name, Array.from(v, _snapE)];
    let proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) {
        // An entity no longer in its list (a dead target, a destroyed
        // building something still points at).
        let name = proto && proto.constructor && proto.constructor.name;
        let fields = {};
        for (let k of simUnitStateKeys(v)) {
            if (SNAP_SKIP_KEYS.has(k)) continue;
            fields[k] = (k === 'path' && v instanceof Unit) ? _snapEncodePath(v) : _snapE(v[k]);
        }
        return ['~c', String(name || ''), fields];
    }
    let src = precomputedCloneSource.get(v);
    if (src !== undefined) {
        let srcRef = _snapStatRefString(src, _snapEnc.statIndex);
        if (srcRef !== null && _snapIsStatClone(v, src)) return ['~E', srcRef, _snapE(v.maxEnergy)];
    }
    let out = {};
    for (let k in v) out[k] = _snapE(v[k]);
    return out;
}

// `v` is still `{ ...src, maxEnergy }` (same keys in the same order, the
// same values but maxEnergy).
function _snapIsStatClone(v, src) {
    let n = 0;
    for (let k in v) {
        if (k !== 'maxEnergy' && v[k] !== src[k]) return false;
        n++;
    }
    for (let k in src) n--;
    return n === 0;
}

function _snapEncodeRow(list, e, i, rows, mru) {
    let ctx = _snapEnc;
    let shape = _snapShapeOf(e, mru);
    if (shape.encGen !== ctx.gen) {
        shape.encGen = ctx.gen;
        shape.encTpls = new Map();
        shape.encIndex = ctx.shapes.length;
        ctx.shapes.push(shape.keys);
    }
    let type = _snapTypeKey(list, e);
    let tpl = shape.encTpls.get(type);
    let key = _snapEntityKey(list, e, i);
    if (tpl === undefined) {
        tpl = { index: ctx.tpls.length, obj: e };
        shape.encTpls.set(type, tpl);
        ctx.tpls.push([shape.encIndex, shape.full(e, _snapE, _snapEncodePath)]);
        rows.push([key, tpl.index]);
        return;
    }
    let scratch = ctx.scratch;
    scratch.length = 0;
    shape.diff(e, tpl.obj, _snapE, _snapEncodePath, scratch);
    let row = new Array(2 + scratch.length);
    row[0] = key; row[1] = tpl.index;
    for (let j = 0; j < scratch.length; j++) row[2 + j] = scratch[j];
    rows.push(row);
}

function _snapEncodeGridTypes() {
    let out = [];
    let prev = -1, run = 0;
    for (let gy = 0; gy < GRID_H; gy++) {
        let row = grid[gy];
        for (let gx = 0; gx < GRID_W; gx++) {
            let t = row && row[gx] ? cellType[(row[gx]) - 1] : 0;
            if (t === prev) { run++; continue; }
            if (run > 0) out.push(_snapE(prev), run);
            prev = t; run = 1;
        }
    }
    if (run > 0) out.push(_snapE(prev), run);
    return out;
}

function _snapEncodeCellOwners() {
    let out = [];
    for (let gy = 0; gy < GRID_H; gy++) {
        let row = grid[gy];
        if (!row) continue;
        for (let gx = 0; gx < GRID_W; gx++) {
            let c = row[gx];
            if (c && cellOwner[(c) - 1] !== -1) out.push(gy * GRID_W + gx, _snapE(cellOwner[(c) - 1]));
        }
    }
    return out;
}

// [tile index, type, owner, ...] for every cell of the regions.
function _snapEncodeRegionCells(regions) {
    let out = [], rt = SNAP_REGION_TILES;
    for (let r of regions) {
        let ry = Math.floor(r / 1024), rx = r - ry * 1024;
        for (let gy = ry * rt, gy1 = Math.min(GRID_H, gy + rt); gy < gy1; gy++) {
            let row = grid[gy];
            if (!row) continue;
            for (let gx = rx * rt, gx1 = Math.min(GRID_W, gx + rt); gx < gx1; gx++) out.push(gy * GRID_W + gx, _snapE(cellType[(row[gx]) - 1]), _snapE(cellOwner[(row[gx]) - 1]));
        }
    }
    return out;
}

// Always whole (a patch too): globals can diverge after the comparison that
// asked for the patch (an adjacency pass the host did not run, say), and they
// are small. Areas as [id, active, level] where not inactive at level 0.
function _snapEncodeGlobals() {
    return {
        tick: currentTick,
        gameTime,
        nextUnitId: _snapE(nextUnitId),
        gameOver: !!gameOver,
        winner: _snapE(winner),
        cursor: _snapE(pendingPathResolveCursor),
        spawnOrder: _snapE(globalSpawnerReadyOrderCounter),
        rng: (rng && typeof rng.getState === 'function') ? rng.getState() : null,
        pathBudget: pathfindBudgetByPlayer ? Array.from(pathfindBudgetByPlayer, _snapE) : [],
        astarBudget: astarNodeBudgetRemainingByPlayer ? Array.from(astarNodeBudgetRemainingByPlayer, _snapE) : [],
        areaState: _snapEncodeAreaState(),
        resigned: Array.from(resignedTeams || [], _snapE),
        mode: modeStateSnapshot(),
        // Which teams play (the order their same-tick commands run in, who
        // can still win): peers joining later must not work it out from the
        // lobby roster.
        teams: Array.from(activeTeamIds || [], _snapE),
        // The upkeep breakdown of the second in progress (built over its ticks).
        upkeepAcc: (typeof _upKeepAccum !== 'undefined' && _upKeepAccum) ? JSON.parse(JSON.stringify(_upKeepAccum)) : null,
        // Move orders still being applied in slices (see runQueuedOrders).
        orderQueue: typeof orderQueueSnapshot === 'function' ? orderQueueSnapshot() : [],
        // Actions past their tick's budget, waiting (main.js processActions).
        actionBacklog: typeof actionBacklogSnapshot === 'function' ? actionBacklogSnapshot() : [],
        // (Their arrivals and the units small orders took ahead of them.)
        actionEarly: typeof actionEarlySnapshot === 'function' ? actionEarlySnapshot() : null,
        // A staged q / e not committed yet and those waiting (main.js rzSnapshot).
        rz: typeof rzSnapshot === 'function' ? rzSnapshot() : null,
        workVer: typeof workerWorkVersionsSnapshot === 'function' ? workerWorkVersionsSnapshot() : null,
        healers: typeof healerCandidatesSnapshot === 'function' ? healerCandidatesSnapshot() : null,
        // The ground navigation's walls (as differences from the live walls).
        nav: typeof navSnapshotState === 'function' ? navSnapshotState() : null,
        adjacency: [!!_adjacencyNeedsRecalc, !!_adjacencyDirtyAll, _snapE(_adjacencyLastRecalcTick), Array.from(_adjacencyDirtyTiles || [], _snapE), !!_adjacencyPassiveRefreshMode]
    };
}

function _snapEncodeAreaState() {
    let out = [];
    for (let ar of (areas || [])) if (ar && (ar.active || ar.multiplierLevel !== 0)) out.push([_snapE(ar.id), ar.active ? 1 : 0, _snapE(ar.multiplierLevel)]);
    return out;
}

// List order: unit ids as ascending runs [start, length, ...], other lists
// as flat [gx, gy, ...].
function _snapEncodeOrder(list, arr) {
    let out = [];
    if (list === 'u') {
        for (let i = 0; i < arr.length;) {
            let start = arr[i].id, n = 1;
            while (i + n < arr.length && arr[i + n].id === start + n) n++;
            out.push(start, n);
            i += n;
        }
    } else {
        for (let e of arr) out.push(e.gx, e.gy);
    }
    return out;
}

function _snapDecodeOrder(list, enc) {
    let keys = [];
    if (list === 'u') {
        for (let j = 0; j < enc.length; j += 2) for (let k = 0; k < enc[j + 1]; k++) keys.push(enc[j] + k);
    } else {
        for (let j = 0; j < enc.length; j += 2) keys.push(enc[j] + ',' + enc[j + 1]);
    }
    return keys;
}

// The state as a JSON-safe object.
// options.buckets (from snapBucketsFromCodes): a delta with the entities of
// those regions, what they point at, players (with every research lab: they
// share task objects), projectiles and the grid when marked, and the orders
// of lists whose order differs. The globals always come along.
// options.noUnits (a whole state): without the units and their worker
// reservations, as the page restores a start (its units come from frames;
// references to units stay references by id): the simulation worker's start
// state for its page, without encoding millions of rows to drop them.
// A patch's regions widened by how far a unit can have gone since its differing hash's tick (buckets.ageTicks):
// the regions are those where the difference was seen, and a unit that differed there may have moved on by the
// patch's tick. Before: one ring around them (snapBucketsFromCodes), and a unit three regions on by then kept its
// difference: the repair asked again (multiplayer-checkerboard-chaos --recover: a tank 30 ticks past its region).
// The reach: the fastest stat row's speed a base tick (effective stats, _effRowCols.rSpd), twice for the pushes.
function _snapWidenForAge(only) {
    const age = Math.max(0, Math.floor(Number(only.ageTicks) || 0));
    if (!(age > 0) || !only.regions || only.regions.size === 0) return only;
    let v = 0;
    const R = typeof _effRowCols !== 'undefined' && _effRowCols ? _effRowCols.rSpd : null;
    if (R) for (let i = 0; i < R.length; i++) { const x = R[i]; if (x > v) v = x; }
    const regionPx = TILE * SNAP_REGION_TILES, extra = Math.ceil(2 * v * age / regionPx);
    if (!(extra > 0)) return only;
    const rw = Math.ceil(GRID_W / SNAP_REGION_TILES), rh = Math.ceil(GRID_H / SNAP_REGION_TILES);
    const regions = new Set();
    const box = (rx, ry, n) => {
        for (let y = Math.max(0, ry - n), y1 = Math.min(rh - 1, ry + n); y <= y1; y++)
            for (let x = Math.max(0, rx - n), x1 = Math.min(rw - 1, rx + n); x <= x1; x++) regions.add(y * 1024 + x);
    };
    for (const r of only.regions) { const ry = Math.floor(r / 1024); box(r - ry * 1024, ry, extra); }
    // (On through the cloud portals: what is left of the reach at one goes on from its partner, at least the 2 regions an
    // exit's place can be off. Before: a unit out of a cloud nudged one at the other end, the repair left that one as
    // it was and was asked for again: multiplayer-corruption-fuzz towerGone.)
    const ends = typeof navPortalEnds === 'function' ? navPortalEnds() : [];
    if (ends.length) {
        const at = t => [Math.floor(t % GRID_W / SNAP_REGION_TILES), Math.floor(Math.floor(t / GRID_W) / SNAP_REGION_TILES)];
        const P = ends.map(([a, b]) => ({ a: at(a), b: at(b), left: -1 }));
        const reach = (q, x, y, n) => { const l = n - Math.max(Math.abs(q.a[0] - x), Math.abs(q.a[1] - y)); if (l > q.left) { q.left = l; return true; } return false; };
        for (const r of only.regions) { const ry = Math.floor(r / 1024), rx = r - ry * 1024; for (const q of P) reach(q, rx, ry, extra); }
        for (let more = true; more;) { more = false; for (const q of P) if (q.left > 0) for (const o of P) if (reach(o, q.b[0], q.b[1], q.left)) more = true; }
        for (const q of P) if (q.left >= 0) box(q.b[0], q.b[1], Math.max(2, q.left));
    }
    return { ...only, regions };
}
function snapEncodeState(options = null) {
    let only = options && options.buckets ? options.buckets : null;
    if (only) only = _snapWidenForAge(only);
    // (A page beside a simulation worker holds no simulation units (no unit state, no kernels): its snapshot has
    // none, as the worker's page text; the worker's own text carries them.)
    const simless = typeof _simWasmX === 'undefined' || _simWasmX === null || typeof _simUnitState === 'undefined' || !_simUnitState;
    if (only && simless && !only.noUnits) only = { ...only, noUnits: true };
    const noUnits = (!only && !!(options && options.noUnits)) || (!only && simless);
    _snapEnc = {
        gen: ++_snapEncGen, refs: new Map(), statIndex: _snapStatIndex(), pool: [], poolIds: new Map(), poolRefs: [],
        shapes: [], tpls: [], scratch: [], track: only ? new Set() : null, unitSet: null, unitsSorted: null, projIndex: null, defs: null
    };
    try {
        let out = { v: SNAP_FORMAT, rules: SIM_RULES_REVISION, g: _snapEncodeGlobals(), lists: {} };
        let rows = {}, mru = {};
        for (let list of SNAP_LISTS) { rows[list] = []; mru[list] = []; }
        let floor = null;
        let listOf = list => list === 'f' ? (floor || (floor = _snapFloorItems())) : _snapListEntities(list);
        if (!only) {
            // (The structures: a block of their table columns, utils_snapblock.js snapStructsEncode, where this
            // thread has the kernels; rows on a page without them, and for one (structRows: the worker's page copy).)
            const structRows = !!(options && options.structRows) || !snapStructsBlockOn();
            for (let list of SNAP_LISTS) {
                // (The units: a block of their columns, utils_snapblock.js.)
                if (list === 'u' || (!structRows && SB_LISTS.has(list))) continue;
                let arr = listOf(list);
                for (let i = 0; i < arr.length; i++) if (arr[i]) _snapEncodeRow(list, arr[i], i, rows[list], mru[list]);
            }
            if (!structRows) out.sb = snapStructsEncode();
            let res = [];
            if (!noUnits) {
                const sel = snapUnitsSelect(null, null);
                out.ub = snapUnitsEncode(sel.list, sel.n);
                res = snapUnitsReservations(null, 0);
            }
            out.res = res;
        } else {
            let done = new Set();
            let at = {};
            for (let list of SNAP_LISTS) at[list] = [];
            // noUnits: records for the page, which has units from frames
            // (references to units stay references, resolved by id there).
            let noUnits = !!only.noUnits;
            // (Units: collected for the block (utils_snapblock.js), the regions' units with them below.)
            let unitAlso = [];
            let add = (list, e, i) => { if (done.has(e) || (noUnits && list === 'u')) return; done.add(e); if (list === 'u') { unitAlso.push(e); return; } _snapEncodeRow(list, e, i, rows[list], mru[list]); at[list].push(i); };
            let regions = only.regions;
            let withPlayers = !!only.players;
            let labs = [];
            collectorSpawners.forEach((s, i) => { if (s && s.type === 'research') labs.push(i); });
            if (!withPlayers) for (let i of labs) if (regions.has(_snapRegionOf('s', collectorSpawners[i]))) { withPlayers = true; break; }
            if (withPlayers) {
                for (let i = 0; i < players.length; i++) add('P', players[i], i);
                for (let i of labs) add('s', collectorSpawners[i], i);
            }
            if (only.projectiles) { const pr = projSnapshotRecords(); for (let i = 0; i < pr.length; i++) add('p', pr[i], i); }
            // Explicit entities (the simulation worker's per-tick changes):
            // Map list -> [[entity, index], ...].
            if (only.entities) for (let [list, items] of only.entities) for (let [e, i] of items) add(list, e, i);
            if (regions.size > 0) {
                let rt = SNAP_REGION_TILES;
                for (let list of SNAP_REGION_LISTS) {
                    if (list === 'u') continue;
                    let arr = listOf(list);
                    for (let i = 0; i < arr.length; i++) {
                        let e = arr[i];
                        if (regions.has(Math.floor(e.gy / rt) * 1024 + Math.floor(e.gx / rt))) add(list, e, i);
                    }
                }
            }
            // Reservations on the carried tiles (their units come along).
            let res = [];
            if (!noUnits) { const T = workerReservedTiles; for (let r of regions) _snapForRegionReservations(r, slot => res.push(slot, T[slot]), false); }
            // Entities pointed at by what is sent come along, so every
            // reference resolves even where the receiver lacks them.
            let where = null;
            for (let pass = 0; pass < 3 && _snapEnc.track.size > 0; pass++) {
                let pending = [];
                for (let e of _snapEnc.track) if (!done.has(e)) pending.push(e);
                _snapEnc.track.clear();
                if (pending.length === 0) break;
                if (!where) {
                    where = new Map();
                    for (let list of SNAP_REGION_LISTS) { if (list === 'u') continue; let arr = listOf(list); for (let i = 0; i < arr.length; i++) where.set(arr[i], i); }
                }
                for (let e of pending) {
                    if (e instanceof Unit) { add('u', e, 0); continue; }
                    let i = where.get(e);
                    if (i === undefined) continue;
                    let r = _snapEnc.refs.get(e);
                    let list = r ? r[1] : null;
                    if (list && SNAP_REGION_LISTS.includes(list)) add(list, e, i);
                }
            }
            // And the reservation each unit sent holds elsewhere. (An entry
            // its unit no longer points at, outside the carried regions,
            // shows in that region's hash if it differs.)
            if (!noUnits) {
                const sel = snapUnitsSelect(regions, unitAlso);
                out.ub = snapUnitsEncode(sel.list, sel.n);
                for (const x of snapUnitsReservations(sel.list, sel.n)) res.push(x);
            }
            out.res = res;
            out.partial = 1;
            out.regions = Array.from(regions);
            if (withPlayers) out.players = 1;
            if (only.projectiles) out.projectiles = 1;
            out.order = {};
            for (let list of SNAP_ORDER_LISTS) {
                if (only.orders.has(list)) out.order[list] = list === 'u' ? (noUnits ? undefined : snapUnitsOrder()) : _snapEncodeOrder(list, listOf(list));
            }
            // Without the order, where each sent building sits in its list: one
            // the receiver lacks goes where the host has it, not at the end.
            // (Units keep id order.)
            out.at = {};
            for (let list of SNAP_ORDER_LISTS) if (list !== 'u' && !out.order[list] && at[list].length > 0) out.at[list] = at[list];
        }
        for (let list of SNAP_LISTS) out.lists[list] = rows[list];
        if (!only || only.grid) {
            out.grid = _snapEncodeGridTypes();
            out.owners = _snapEncodeCellOwners();
        } else if (only.regions.size > 0) {
            // The cells under what the patch carries: a building the receiver
            // lacked needs its cell's owner too.
            out.cells = _snapEncodeRegionCells(only.regions);
        }
        out.shapes = _snapEnc.shapes;
        out.tpls = _snapEnc.tpls;
        out.pool = _snapEnc.pool;
        return out;
    } finally {
        _snapEnc = null;
    }
}

// ---------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------
let _snapDec = null;

function _snapD(x) {
    if (typeof x !== 'string') {
        if (x !== null && typeof x === 'object' && x[0] === '~P') return _snapDecodePath(x);
        return x;
    }
    if (x.charCodeAt(0) !== SNAP_TILDE) return x;
    if (x.length === 1) return undefined;
    let c = x.charCodeAt(1);
    if (x.length === 2) {
        if (c === 78) return NaN;        // N
        if (c === 73) return Infinity;   // I
        if (c === 74) return -Infinity;  // J
        if (c === 90) return -0;         // Z
    }
    if (c === SNAP_TILDE) return x.slice(1);
    if (c === 111) return _snapDPool(+x.slice(2)); // o
    if (c === 77) return _snapDStat(x);             // M
    if (c === 75) {                                 // K
        let key = x.slice(3);
        return x.charCodeAt(2) === 117 ? (BASE_UNIT_STATS[key] || null) : (BASE_CARD_TYPES[key] || null);
    }
    let ctx = _snapDec;
    let e = ctx.byRef.get(x);
    if (e !== undefined) return e;
    e = _snapDLookup(x);
    if (e !== null) { ctx.byRef.set(x, e); return e; }
    ctx.missingRefs++;
    return null;
}

// A reference to an entity that the payload does not carry: this peer's own.
// This peer's entity of `list` on tile (gx, gy), found through the tile
// indexes rather than by scanning the list.
function _snapEntityAtTile(list, gx, gy) {
    if (!(gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H)) return undefined;
    let e;
    switch (list) {
        case 't': e = getTileEntityRef(gx, gy); return e instanceof Tower ? e : undefined;
        case 'b': e = cellItemGet(grid[gy][gx]); return e instanceof Barrack ? e : undefined;
        case 's': e = cellItemGet(grid[gy][gx]); return isSpawnerEntity(e) ? e : undefined;
        case 'f': e = cellItemGet(grid[gy][gx]); return (e && !_snapIsBuilding(e)) ? e : undefined;
        case 'g': return getTileEntityType(gx, gy) === TILE_ENTITY_GOLDMINE ? (getTileEntityRef(gx, gy) || undefined) : undefined;
        case 'a': return getTileEntityType(gx, gy) === TILE_ENTITY_ASTARMINE ? (getTileEntityRef(gx, gy) || undefined) : undefined;
    }
    return undefined;
}

// A unit of `arr` by id. The list is in id order (ids only grow; removal
// splices), so a binary search finds it; should the order ever differ, a
// miss falls back to a map (built once per decode). No pass over the whole
// list up front: this runs rarely, so such a pass costs ~1 µs per unit.
function _snapFindUnit(arr, id) {
    let lo = 0, hi = arr.length - 1;
    while (lo <= hi) {
        let mid = (lo + hi) >> 1, mv = arr[mid].id;
        if (mv === id) return arr[mid];
        if (mv < id) lo = mid + 1; else hi = mid - 1;
    }
    let ctx = _snapDec;
    let map = ctx.unitFind.get(arr);
    if (map === undefined) {
        map = new Map();
        for (let i = 0; i < arr.length; i++) map.set(arr[i].id, arr[i]);
        ctx.unitFind.set(arr, map);
    }
    return map.get(id);
}

// Whether a carried region holds an entity of `list` that no row names
// (the host does not have it there).
function _snapRegionsHoldOthers(list, regions, byKey) {
    let rt = SNAP_REGION_TILES;
    for (let r of regions) {
        let ry = Math.floor(r / 1024), rx = r - ry * 1024;
        for (let gy = ry * rt; gy < ry * rt + rt && gy < GRID_H; gy++) {
            for (let gx = rx * rt; gx < rx * rt + rt && gx < GRID_W; gx++) {
                let e = _snapEntityAtTile(list, gx, gy);
                if (e !== undefined && e.gx === gx && e.gy === gy && byKey.get(gx + ',' + gy) !== e) return true;
            }
        }
    }
    return false;
}

function _snapAtMatches(arr, made, at) {
    for (let r = 0; r < made.length; r++) if (arr[at[r]] !== made[r]) return false;
    return true;
}

// This peer's current entity for a row key (before a partial restore).
function _snapFindExisting(list, key, arr) {
    if (list === 'u') return _snapFindUnit(arr, key);
    if (list === 'P' || list === 'p') return arr[key];
    let comma = key.indexOf(',');
    let e = _snapEntityAtTile(list, +key.slice(0, comma), +key.slice(comma + 1));
    return e;
}

function _snapDLookup(x) {
    let ctx = _snapDec;
    let list = x[1];
    let key = x.slice(2);
    // (Units by the id index: the block's, made before any row is filled, and a patch's kept ones.)
    if (list === 'u') return getUnitById(+key) || null;
    if (ctx.partial) {
        // Referenced but not carried: an entity this peer keeps as it is.
        if (list === 'u') return (ctx.finals && _snapFindUnit(ctx.finals.u, +key)) || null;
        if (list === 'p' || list === 'P') { let arr = ctx.finals ? ctx.finals[list] : null; return (arr && arr[+key]) || null; }
        return _snapFindExisting(list, key, null) || null;
    }
    if (ctx.sbTiles && SB_LISTS.has(list)) return snapStructAtKey(list, key);
    let index = ctx.lazyIndex[list];
    if (index === undefined) {
        let arr = ctx.finals ? ctx.finals[list] : null;
        if (!arr) return null;
        index = new Map();
        for (let i = 0; i < arr.length; i++) index.set(String(_snapEntityKey(list, arr[i], i)), arr[i]);
        ctx.lazyIndex[list] = index;
    }
    let e = index.get(key);
    return e === undefined ? null : e;
}

function _snapDStat(x) {
    let ctx = _snapDec;
    let hit = ctx.statMemo.get(x);
    if (hit !== undefined) return hit;
    if (!ctx.statMapReady) _snapEnsureStatMaps();
    let parts = x.slice(2).split(',');
    let p = +parts[0], kind = parts[1] === 'u' ? 'unit' : 'building', lvl = +parts[parts.length - 1];
    let key = parts.length === 4 ? parts[2] : parts.slice(2, parts.length - 1).join(',');
    let entry = PRECOMPUTED_STATS_MAP_PLAYER[p];
    let arr = entry && entry[kind] && entry[kind][key];
    let t = (arr && arr[lvl]) || null;
    if (!t) ctx.missingRefs++;
    ctx.statMemo.set(x, t);
    return t;
}

function _snapDPool(i) {
    let ctx = _snapDec;
    let memo = ctx.poolMemo;
    let hit = memo[i];
    if (hit !== undefined) return hit;
    let enc = ctx.pool[i];
    if (Array.isArray(enc)) {
        let tag = enc[0];
        if (tag === '~a') {
            let out = new Array(enc.length - 1);
            memo[i] = out;
            for (let j = 1; j < enc.length; j++) out[j - 1] = _snapD(enc[j]);
            return out;
        }
        if (tag === '~m') {
            let out = new Map();
            memo[i] = out;
            let a = enc[1];
            for (let j = 0; j < a.length; j += 2) out.set(_snapD(a[j]), _snapD(a[j + 1]));
            return out;
        }
        if (tag === '~s') {
            let out = new Set();
            memo[i] = out;
            for (let y of enc[1]) out.add(_snapD(y));
            return out;
        }
        if (tag === '~ta') {
            let C = globalThis[enc[1]];
            let out = (typeof C === 'function') ? new C(enc[2].length) : new Array(enc[2].length);
            memo[i] = out;
            for (let j = 0; j < enc[2].length; j++) out[j] = _snapD(enc[2][j]);
            return out;
        }
        if (tag === '~E') {
            let src = _snapDStat(enc[1]);
            let out = src ? { ...src, maxEnergy: _snapD(enc[2]) } : {};
            if (src) precomputedCloneSource.set(out, src);
            memo[i] = out;
            return out;
        }
        if (tag === '~c') {
            let C = _snapClassByName(enc[1]);
            // (A structure no longer in its list, still referenced (a worker's
            // target): its own table row, as its constructor gives it. Without
            // one its fields went to the tables' shared stray slot, the last
            // such structure this peer decoded: another peer's target.)
            let out = !C ? {} : typeof STRUCT_TABLE_FIELDS !== 'undefined' && STRUCT_TABLE_FIELDS[C.name] ? _snapStructShell(C) : Object.create(C.prototype);
            if (C === Unit) simUnitStateAllocate(out);
            memo[i] = out;
            let fields = enc[2];
            for (let k in fields) out[k] = _snapD(fields[k]);
            return out;
        }
    }
    let out = {};
    memo[i] = out;
    for (let k in enc) out[k] = _snapD(enc[k]);
    return out;
}

// The per-player stat maps follow research and resource penalties: rebuild
// only the players whose inputs changed.
function _snapStatMapSignature(pid) {
    let p = players[pid];
    if (!p) return '';
    try {
        return JSON.stringify([p.researchLevels || null, p.researchMultipliers || null, p.boosts || null, p.boostOn || null]);
    } catch { return ''; }
}

// A player's tables rebuilt into its existing entry objects: units and
// buildings a partial restore does not carry hold references to them (as
// the other peers' do to theirs), so new objects would leave those on the
// old values, and later in-place rebuilds (research) would miss them.
function _snapRebuildStatsInPlace(pid) {
    let old = PRECOMPUTED_STATS_MAP_PLAYER[pid];
    rebuildPrecomputedStatsMapPlayer(pid);
    let neu = PRECOMPUTED_STATS_MAP_PLAYER[pid];
    if (!old || !neu || old === neu) return;
    for (let branch of ['unit', 'building']) {
        if (!old[branch]) old[branch] = {};
        for (let key in neu[branch]) {
            let ol = old[branch][key], nl = neu[branch][key];
            if (!Array.isArray(ol) || !Array.isArray(nl)) { old[branch][key] = nl; continue; }
            for (let lvl = 0; lvl < nl.length; lvl++) {
                let o = ol[lvl], n = nl[lvl];
                if (o && n && typeof o === 'object' && typeof n === 'object') {
                    for (let k of Object.keys(o)) if (!(k in n)) delete o[k];
                    Object.assign(o, n);
                } else ol[lvl] = n;
            }
            ol.length = nl.length;
        }
    }
    PRECOMPUTED_STATS_MAP_PLAYER[pid] = old;
    // (Clones made from the old values are not handed out again.)
    if (typeof _precomputedStatsVersion !== 'undefined') _precomputedStatsVersion++;
    if (typeof _invalidateAllBuildingStatPacks === 'function') _invalidateAllBuildingStatPacks();
}

function _snapEnsureStatMaps() {
    let ctx = _snapDec;
    ctx.statMapReady = true;
    // (The restored players' count: a peer that started its world for another team list holds more tables.)
    if (PRECOMPUTED_STATS_MAP_PLAYER.length > players.length) PRECOMPUTED_STATS_MAP_PLAYER.length = players.length;
    let stale = [];
    for (let pid = 0; pid < players.length; pid++) {
        if (!PRECOMPUTED_STATS_MAP_PLAYER[pid] || ctx.statSignaturesBefore[pid] !== _snapStatMapSignature(pid)) stale.push(pid);
    }
    if (stale.length > 0) {
        if (PRECOMPUTED_STATS_MAP_PLAYER.length !== players.length || stale.length === players.length) rebuildPrecomputedStatsMapPlayer();
        else for (let pid of stale) _snapRebuildStatsInPlace(pid);
        ctx.statMapsRebuilt = stale.length;
        ctx.statMapsStale = stale;
        // The rebuild marks units of these players behind their tables
        // (as after research): each takes them at its next
        // refresh. A unit this restore does not carry kept what it took from
        // the tables as they were (a research this peer alone had counted:
        // its units' max energy stayed doubled after the repair, unhashed,
        // and they stood in the healers' lists for good). A unit the restore
        // carries has its own flag (effStatsAppliedSync).
    }
}

// Tile index, written directly: the live helpers also release worker
// reservations and mark adjacency dirty, which the snapshot restores itself.
// The cells' types and owners of a state (grid, owners).
function _snapDecodeGridOwners(S) {
    if (Array.isArray(S.grid)) {
        let idx = 0;
        for (let j = 0; j < S.grid.length; j += 2) {
            let t = _snapD(S.grid[j]), n = S.grid[j + 1];
            for (let k = 0; k < n; k++, idx++) {
                let row = grid[Math.floor(idx / GRID_W)];
                if (row) cellType[(row[idx % GRID_W]) - 1] = t;
            }
        }
        mapVoidVersion++;
        if (typeof simMoveWallsDirty === 'function') simMoveWallsDirty();
    }
    if (Array.isArray(S.owners)) {
        for (let gy = 0; gy < GRID_H; gy++) { let row = grid[gy]; if (row) for (let gx = 0; gx < GRID_W; gx++) cellOwner[(row[gx]) - 1] = -1; }
        for (let j = 0; j < S.owners.length; j += 2) {
            let idx = S.owners[j];
            let row = grid[Math.floor(idx / GRID_W)];
            if (row) cellOwner[(row[idx % GRID_W]) - 1] = _snapD(S.owners[j + 1]);
        }
    }
}
function _snapSetTile(gx, gy, type, ref) {
    if (!(gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H)) return;
    let prev = getTileEntityRef(gx, gy);
    let nextType = type || TILE_ENTITY_NONE, nextRef = ref || null;
    // Unchanged (entity, type and owner): the indexes built on the tile
    // entities stay valid (a patch re-sets every building it carries).
    let owners = _snapTileOwners.length === GRID_W * GRID_H ? _snapTileOwners : (_snapTileOwners = new Int32Array(GRID_W * GRID_H).fill(-9));
    let ownerNow = nextRef && Number.isFinite(nextRef.owner) ? nextRef.owner : -8;
    if (prev === nextRef && getTileEntityType(gx, gy) === nextType && owners[gy * GRID_W + gx] === ownerNow) return;
    if (prev && prev !== ref) _activeTileEntities.delete(prev);
    if (typeof structTableSet === 'function') structTableSet(gx, gy, prev, nextRef);
    // (Not tabled: the grids, as setTileEntity.)
    const tabled = !!nextRef && _ST.n === GRID_W * GRID_H && _ST.ctab && _ST.ctab[gy * GRID_W + gx] !== 0;
    if (!tabled && nextRef) { _teGrids(); tileEntityType[gy][gx] = nextType; tileEntityRef[gy][gx] = nextRef; }
    else if (tileEntityRef) { tileEntityType[gy][gx] = TILE_ENTITY_NONE; tileEntityRef[gy][gx] = null; }
    if (ref) _activeTileEntities.add(ref);
    owners[gy * GRID_W + gx] = ownerNow;
    _tileEntityVersion++;
    if (typeof noteTileEntityChanged === 'function') noteTileEntityChanged(gx, gy);
    if (typeof simMoveTileEntityChanged === 'function') simMoveTileEntityChanged(gx, gy);
}
let _snapTileOwners = new Int32Array(0);

function _snapTileTypeOf(list, e) {
    switch (list) {
        case 't': return String(e.type || 'tower');
        case 'b': return 'barrack_' + String(e.unitType || 'norm');
        case 's': return String(e.type || 'spawner');
        case 'f': return String(e.type || 'floor_item');
        case 'g': return TILE_ENTITY_GOLDMINE;
        case 'a': return TILE_ENTITY_ASTARMINE;
    }
    return TILE_ENTITY_NONE;
}

// Worker caches that hold entities; the reservation table itself is kept.
function _snapResetWorkerCaches() {
    _activeBuilderWorkCacheTick = NaN;
    _activeBuilderWorkTargetsByOwner = new Map();
    _activeBuilderPathTiles = new Set();
    _healerDamagedCandidatesTick = NaN;
    _healerDamagedCandidatesByOwner = [];
    if (typeof _healerScanBest !== 'undefined') _healerScanBest = null;
    _workerSpawnerIndex = null;
    if (typeof _salvageMarksCache !== 'undefined') _salvageMarksCache.ver = -1;
    if (typeof _workerWorkListGen !== 'undefined') _workerWorkListGen++;
    if (typeof _ownedQueueSpawnersCache !== 'undefined') _ownedQueueSpawnersCache.vb = -1;
    if (typeof _collectorSpawnerSetCache !== 'undefined') _collectorSpawnerSetCache.ver = -1;
    if (typeof _upKeepAccum !== 'undefined') _upKeepAccum = null;
}

// Restore an encoded state: whole, or (partial) the regions it carries,
// patching this peer's own objects so references from untouched entities
// stay valid. Returns { unitsById, missingRefs, statMapsRebuilt, changed }.
// (Every decode, whole or patch: a text kept for the simulation worker is of the state as it was only while this
// has not moved: sim_client.js simClientTakeJoinText.)
let snapDecodeSeq = 0;
function snapDecodeState(S, options = null) {
    snapDecodeSeq++;
    // (A decoded state writes the units' columns as it finds them: the mover table made whole at the next movement.)
    if (typeof mvtInvalidate === 'function') mvtInvalidate();
    // (A prebuilt unit index reads what this rewrites: waited for, dropped.)
    if (typeof spatialIndexInvalidate === 'function') spatialIndexInvalidate();
    if (!S || S.v !== SNAP_FORMAT) return null;
    // (This peer's pending q / e let go first: the snapshot's own comes with it, main.js rzCancel / rzRestore.)
    if (typeof rzCancel === 'function') rzCancel();
    if (S.rules !== undefined && S.rules !== SIM_RULES_REVISION) { console.error('snapshot of simulation rules ' + S.rules + ', this peer runs ' + SIM_RULES_REVISION); return null; }
    // (A page beside a simulation worker has no kernels and simulates nothing: its units are the worker's frames.
    // The unit block and its reservations left out, as simClientStripUnits does at a start.)
    // (Read, not removed: the same object goes to the worker, simClientAfterSnapshotApplied.)
    const ubOff = S.ub !== undefined && (typeof _simWasmX === 'undefined' || _simWasmX === null);
    const resList = ubOff ? [] : S.res;
    let collect = !!(options && options.collectChanges);
    let partial = !!S.partial;
    let pool = S.pool || [];
    let statSignaturesBefore = players.map((_, pid) => _snapStatMapSignature(pid));
    // (A spawn's stat columns copied from before this restore would name its
    // rows and tables as they were: unit.js _spawnStats makes them anew.)
    if (typeof _spawnStatTemplates !== 'undefined') _spawnStatTemplates.clear();
    _snapDec = {
        byRef: new Map(), pool, poolMemo: new Array(pool.length), statMemo: new Map(), statMapReady: false,
        statSignaturesBefore, missingRefs: 0, statMapsRebuilt: 0, lazyIndex: {}, finals: null,
        partial: !!S.partial, unitFind: new Map()
    };
    let ctx = _snapDec;
    let changed = collect ? [] : null;
    try {
        // A whole state's structures as a block (utils_snapblock.js): the tables made from it first (the cells'
        // types and owners before: a floor item without an owner takes its cell's), so every reference to a
        // structure resolves by its tile. A page without kernels: no structures (they come with its frames).
        const sbWhole = !partial && S.sb !== undefined, sbOn = sbWhole && snapStructsBlockOn();
        if (sbWhole) {
            _snapDecodeGridOwners(S);
            if (sbOn) snapStructsDecode(S.sb); else structTablesWholeReset(() => 0);
            ctx.sbTiles = sbOn;
        }
        let shapes = (S.shapes || []).map(k => _snapGetShape(k));
        let tpls = S.tpls || [];
        let typeOfTpl = tpls.map(t => {
            let shape = shapes[t[0]];
            let col = shape.colIndex.get('unitType');
            if (col === undefined) col = shape.colIndex.get('type');
            return col === undefined ? '' : _snapD(t[1][col]);
        });
        // The row's type as _snapTypeKey reads it (templates are per type).
        let rowType = (list, row) => {
            if (list !== 'u' && list !== 'b' && list !== 't' && list !== 's' && list !== 'f') return '';
            let shape = shapes[tpls[row[1]][0]];
            let col = (list === 'u' || list === 'b') ? shape.colIndex.get('unitType') : shape.colIndex.get('type');
            if (col !== undefined) for (let j = 2; j < row.length; j += 2) if (row[j] === col) return _snapD(row[j + 1]);
            return typeOfTpl[row[1]];
        };

        // 1. Objects. A partial restore keeps this peer's object when kind
        // and layout match; everything else is created.
        let regions = partial ? new Set(S.regions || []) : null;
        let prev = {}, shells = {}, finals = {}, removed = {};
        // (The units as a block of columns: utils_snapblock.js; ub its slots.)
        let ub = null;
        // Units' reservation slots before the restore (carried and removed).
        let resSlots = new Map();
        // Units kept (patched in place): where the page last drew them, so a
        // row does not cut their interpolation short.
        let keptPrev = new Map();
        // The floor list is gathered from the grid: only when needed.
        let floorList = null;
        let listOf = list => list === 'f' ? (floorList || (floorList = _snapFloorItems())) : _snapListEntities(list);
        for (let list of SNAP_LISTS) {
            if (list === 'u' && S.ub !== undefined && !ubOff) {
                // A whole restore: every unit let go, room for the block's (the population's slots, as at the match's start).
                if (!partial) {
                    simUnitStateReleaseAll();
                    const pop = simUnitPopulationSlots();
                    simUnitStateReserve(S.ub.n, pop > 0 ? pop : Math.ceil(S.ub.n * 1.125));
                    simMatchReserve();
                } else if (S.order && Array.isArray(S.order.u)) snapUnitsDropByOrder(S.order.u);
                ub = snapUnitsDecode(S.ub, partial);
                // (A patch: slots whose unit left the list without its slot let go, as the units list's collection did.)
                if (partial) snapUnitsCollectGhosts();
                prev.u = null; shells.u = []; finals.u = null; removed.u = [];
                continue;
            }
            if (sbWhole && SB_LISTS.has(list)) { prev[list] = []; shells[list] = []; finals[list] = []; removed[list] = []; continue; }
            let rows = S.lists[list] || [];
            let whole = !partial || (list === 'P' && S.players) || (list === 'p' && S.projectiles);
            let orderEnc = partial && S.order && !(ubOff && list === 'u') ? S.order[list] : null;
            let atEnc = partial && S.at && Array.isArray(S.at[list]) && S.at[list].length === rows.length ? S.at[list] : null;
            let arr = (list === 'f' && partial && rows.length === 0 && !orderEnc && regions.size === 0) ? null : listOf(list);
            prev[list] = arr;
            let made = new Array(rows.length);
            let byKey = new Map();
            let fresh = 0, freshUnits = null;
            // (A whole restore makes every unit anew: room for them at once,
            // see simUnitStateReserve.)
            // (With the room simUnitStateCompact gives them, 1/8 more: then a
            // start into a fresh state is compact already and keeps these
            // columns instead of making a second set, 1.3 GB at 2M units.)
            // (The units it replaces let go first: the restored ones take their slots, from 0. sim_unit_state.js simUnitStateReleaseAll.)
            if (list === 'u' && !partial && typeof simUnitStateReleaseAll === 'function') simUnitStateReleaseAll();
            // (The match's own reservation, the population's slots, as at its start: the 1/8 more past it grew every
            // column at a restore near a full population (147456 -> 151552 slots at 124k units), past the match-start
            // budget. Without a population (tests), 1/8 more than the rows.)
            if (list === 'u' && !partial && typeof simUnitStateReserve === 'function') { const pop = typeof simUnitPopulationSlots === 'function' ? simUnitPopulationSlots() : 0; simUnitStateReserve(rows.length, pop > 0 ? pop : Math.ceil(rows.length * 1.125)); }
            // (And the ticks' work arrays for the match: main.js simMatchReserve.)
            if (list === 'u' && !partial && typeof simMatchReserve === 'function') simMatchReserve();
            // (Their slots planned by block from the rows' positions, units of a block in neighbouring slots: sim_unit_state.js.)
            let unitSlots = null;
            if (list === 'u' && !partial && rows.length > 0 && typeof simUnitStatePlanSlots === 'function') {
                const n = rows.length, xs = new Float64Array(n), ys = new Float64Array(n);
                for (let r = 0; r < n; r++) {
                    const row = rows[r], tpl = tpls[row[1]], shape = shapes[tpl[0]], cx = shape.colIndex.get('x'), cy = shape.colIndex.get('y');
                    let x = cx === undefined ? NaN : tpl[1][cx], y = cy === undefined ? NaN : tpl[1][cy];
                    for (let j = 2; j < row.length; j += 2) { if (row[j] === cx) x = row[j + 1]; else if (row[j] === cy) y = row[j + 1]; }
                    xs[r] = typeof x === 'number' ? x : NaN; ys[r] = typeof y === 'number' ? y : NaN;
                }
                unitSlots = simUnitStatePlanSlots(xs, ys, n); simUnitStatePlanBegin();
            }
            for (let r = 0; r < rows.length; r++) {
                let row = rows[r];
                let key = row[0];
                let type = rowType(list, row);
                let old = partial ? _snapFindExisting(list, key, arr) : undefined;
                let e;
                if (list === 'u' && old !== undefined) resSlots.set(old, old._workerReservedTileIndex);
                if (old !== undefined && (list === 'P' || list === 'p' || _snapTypeKey(list, old) === type)) {
                    e = old;
                    if (list === 'u') { removeUnitSpatial(e); if (partial && old.prevX === old.prevX && old.prevX !== undefined) keptPrev.set(old, [old.prevX, old.prevY]); }
                    let keys = shapes[tpls[row[1]][0]].keys;
                    let own = simUnitStateKeys(old);
                    if (!_snapKeysEqual(own, keys)) { let want = new Set(keys); for (let k of own) if (!want.has(k)) { if (Object.prototype.hasOwnProperty.call(old, k)) delete old[k]; else if ((_SNAP_ROLE_FIELDS || (_SNAP_ROLE_FIELDS = new Set(typeof UNIT_ROLE_FIELDS !== "undefined" ? UNIT_ROLE_FIELDS : []))).has(k)) old[k] = undefined; } }
                } else {
                    if (unitSlots !== null) simUnitStateWantSlot(unitSlots[r]);
                    e = _snapNewShell(list, type);
                    fresh++;
                    if (list === 'u') (freshUnits ||= []).push([e, +key]);
                }
                made[r] = e;
                byKey.set(key, e);
                ctx.byRef.set('~' + list + key, e);
            }
            if (unitSlots !== null) simUnitStatePlanEnd();
            shells[list] = made;
            let result;
            if (whole) {
                result = made;
            } else if (list === 'P' || list === 'p') {
                result = arr;
            } else if (orderEnc) {
                result = [];
                for (let k of _snapDecodeOrder(list, orderEnc)) {
                    let e = byKey.get(k);
                    if (e === undefined) e = _snapFindExisting(list, k, arr);
                    if (e !== undefined) result.push(e);
                }
            } else if (list === 'u') {
                // Without the order (membership agreed when compared), units
                // the host has and this peer lacks join in id order; the
                // others stay (a difference in membership since then shows
                // in the next comparison, which then carries the order).
                result = arr;
                removed[list] = [];
                if (freshUnits !== null) {
                    result = arr.slice();
                    // (By the row's id: a new shell's own id is not set yet.)
                    let idOf = new Map(freshUnits);
                    for (let [u, id] of freshUnits) {
                        let lo = 0, hi = result.length;
                        while (lo < hi) { let mid = (lo + hi) >> 1, m = result[mid]; if ((idOf.has(m) ? idOf.get(m) : m.id) < id) lo = mid + 1; else hi = mid; }
                        result.splice(lo, 0, u);
                    }
                }
            } else if (fresh === 0 && (!atEnc || _snapAtMatches(arr, made, atEnc)) && !_snapRegionsHoldOthers(list, regions, byKey)) {
                // Every row updated an entity in place (where the host has
                // it) and the carried regions hold nothing else: membership
                // and order stay.
                result = arr;
            } else if (rows.length > 0 || (list !== 'u' && regions.size > 0)) {
                // Same membership outside the carried regions; inside them,
                // what the rows list (buildings, mines and drops never move,
                // so only units may sit in a region on one peer only).
                result = [];
                let others = atEnc ? [] : result;
                for (let e of arr) {
                    let k = _snapEntityKey(list, e, 0);
                    let nb = byKey.get(k);
                    if (nb !== undefined) { if (!atEnc) { result.push(nb); byKey.delete(k); } continue; }
                    if (list !== 'u' && regions.has(_snapRegionOf(list, e))) continue;
                    others.push(e);
                }
                if (atEnc) {
                    // The rows at the host's indexes, the rest in order around them.
                    let placed = made.map((e, r) => r).sort((a, b) => (atEnc[a] - atEnc[b]) || (a - b));
                    let oi = 0;
                    for (let r of placed) {
                        while (result.length < atEnc[r] && oi < others.length) result.push(others[oi++]);
                        result.push(made[r]);
                    }
                    while (oi < others.length) result.push(others[oi++]);
                } else {
                    for (let e of byKey.values()) result.push(e);
                }
            } else {
                result = arr;
            }
            if (removed[list] !== undefined) {
                // (set above)
            } else if (!partial || result === arr) {
                removed[list] = [];
            } else {
                let inResult = new Set(result);
                removed[list] = arr.filter(e => !inResult.has(e));
            }
            finals[list] = result;
        }
        ctx.finals = finals;

        // 2. Fields. Players first: the stat maps follow their research.
        let tplValues = new Array(tpls.length);
        let valuesOf = (row) => {
            let tv = tplValues[row[1]];
            if (tv === undefined) {
                let enc = tpls[row[1]][1];
                tv = new Array(enc.length);
                for (let j = 0; j < enc.length; j++) tv[j] = _snapD(enc[j]);
                tplValues[row[1]] = tv;
            }
            if (row.length === 2) return tv;
            let v = tv.slice();
            for (let j = 2; j < row.length; j += 2) v[row[j]] = _snapD(row[j + 1]);
            return v;
        };
        let fill = (list) => {
            let rows = S.lists[list] || [];
            let made = shells[list];
            for (let r = 0; r < rows.length; r++) {
                let row = rows[r];
                let shape = shapes[tpls[row[1]][0]];
                let e = made[r];
                let v = valuesOf(row);
                if (collect && partial) {
                    let fields = [];
                    for (let c = 0; c < shape.cols.length; c++) {
                        let a = e[shape.cols[c]], b = v[c];
                        if (a === b || (a !== a && b !== b)) continue;
                        // Objects: a different entity, or different contents
                        // (paths from the current step on: earlier steps are
                        // not sent).
                        if (shape.cols[c] === 'path' && Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
                            let from = Math.max(0, (v[shape.colIndex.get('pathIndex')] | 0) - 1), same = true;
                            for (let i = from; same && i < a.length; i++) same = !!a[i] && !!b[i] && a[i].x === b[i].x && a[i].y === b[i].y;
                            if (same) continue;
                        }
                        if (a && b && typeof a === 'object' && typeof b === 'object' && _snapSameValue(a, b, 3)) continue;
                        fields.push(shape.cols[c]);
                    }
                    if (fields.length > 0) changed.push(list + row[0] + ':' + fields.slice(0, 10).join(','));
                }
                shape.assign(e, v);
            }
        };
        fill('P');
        players = finals.P;
        _snapEnsureStatMaps();
        if (sbOn) snapStructsDecodeOverrides(S.sb);
        for (let list of SNAP_LISTS) if (list !== 'P') fill(list);

        // 3. Lists and globals.
        if (!ub) unitsReplaced(finals.u);
        // (The structure lists are the table's views: the restored ones tabled.)
        structListsReplaced();
        projSnapshotLoad(finals.p);

        let g = S.g || {};
        currentTick = Math.max(0, Math.floor(Number(g.tick) || 0));
        gameTime = Math.max(0, Math.floor(Number(g.gameTime) || 0));
        nextUnitId = _snapD(g.nextUnitId);
        gameOver = !!g.gameOver;
        winner = _snapD(g.winner);
        pendingPathResolveCursor = _snapD(g.cursor);
        if (typeof _orderQueue !== 'undefined') {
            orderQueueRestore(Array.isArray(g.orderQueue) ? g.orderQueue : []);
        }
        if (typeof actionBacklogRestore === 'function') actionBacklogRestore(Array.isArray(g.actionBacklog) ? g.actionBacklog : []);
        if (typeof actionEarlyRestore === 'function') actionEarlyRestore(g.actionEarly || null);
        globalSpawnerReadyOrderCounter = _snapD(g.spawnOrder);
        if (rng && typeof rng.setState === 'function' && g.rng !== null && g.rng !== undefined) rng.setState(g.rng);
        // (The per-player budget arrays at the restored players' length, as the source peer's: the hash covers all their entries.)
        _ensurePathBudgetArrays();
        if (Array.isArray(g.pathBudget)) for (let i = 0; i < g.pathBudget.length && i < pathfindBudgetByPlayer.length; i++) pathfindBudgetByPlayer[i] = _snapD(g.pathBudget[i]);
        if (Array.isArray(g.astarBudget)) for (let i = 0; i < g.astarBudget.length && i < astarNodeBudgetRemainingByPlayer.length; i++) astarNodeBudgetRemainingByPlayer[i] = _snapD(g.astarBudget[i]);
        resignedTeams = new Set((g.resigned || []).map(_snapD));
        modeStateRestore(g.mode);
        if (Array.isArray(g.teams) && g.teams.length > 0) activeTeamIds = g.teams.map(_snapD);
        if (Array.isArray(g.areaState)) {
            let was = new Map();
            for (let ar of (areas || [])) if (ar) { was.set(ar, ar.active + ':' + ar.multiplierLevel); ar.active = false; ar.multiplierLevel = 0; }
            for (let entry of g.areaState) {
                if (!Array.isArray(entry)) continue;
                let ar = getAreaById(_snapD(entry[0]));
                if (!ar) continue;
                ar.active = !!entry[1];
                ar.multiplierLevel = _snapD(entry[2]);
            }
            for (let [ar, v] of was) if (v !== ar.active + ':' + ar.multiplierLevel) { markAreasDirtyAll(); if (typeof _markCombinedBgAreaDirty === 'function') _markCombinedBgAreaDirty(ar.id, 1); }
        }

        // 4. Grid cells, tiles and indexes.
        if (!sbWhole) _snapDecodeGridOwners(S);
        if (Array.isArray(S.cells)) {
            for (let j = 0; j + 2 < S.cells.length; j += 3) {
                let idx = S.cells[j];
                let row = Number.isInteger(idx) && idx >= 0 ? grid[Math.floor(idx / GRID_W)] : null;
                if (!row) continue;
                let c = row[idx % GRID_W];
                cellType[(c) - 1] = _snapD(S.cells[j + 1]);
                cellOwner[(c) - 1] = _snapD(S.cells[j + 2]);
            }
            mapVoidVersion++;
            // Indexes built from cell owners (hostile structures) rebuild.
            _tileEntityVersion++;
            if (typeof _wsjAll === 'function') _wsjAll();
            if (typeof tileEntityIndexesReset === 'function') tileEntityIndexesReset();
            if (typeof simMoveStructsReset === 'function') simMoveStructsReset();
        }
        const tileLists = ['t', 'b', 's', 'f', 'g', 'a'];
        if (!partial && !sbWhole) {
            initTileEntityLookup();
            for (let list of tileLists) {
                for (let e of finals[list]) {
                    _snapSetTile(e.gx, e.gy, _snapTileTypeOf(list, e), e);
                }
            }
        } else if (partial) {
            for (let list of tileLists) {
                for (let e of removed[list]) {
                    if (getTileEntityRef(e.gx, e.gy) === e) _snapSetTile(e.gx, e.gy, TILE_ENTITY_NONE, null);
                    let row = grid[e.gy];
                }
            }
            for (let list of tileLists) {
                for (let e of shells[list]) {
                    _snapSetTile(e.gx, e.gy, _snapTileTypeOf(list, e), e);
                }
            }
        }
        // Worker reservations.
        if (!partial) {
            resetSimulationTickCaches();
            _snapDecodeReservations(resList);
        } else {
            _snapResetWorkerCaches();
            for (let u of removed.u) if (!resSlots.has(u)) resSlots.set(u, u._workerReservedTileIndex);
            _snapDecodeReservations(resList, { regions, carried: shells.u, slots: resSlots });
        }
        if (Array.isArray(g.adjacency)) {
            _adjacencyNeedsRecalc = !!g.adjacency[0];
            _adjacencyDirtyAll = !!g.adjacency[1];
            _adjacencyLastRecalcTick = _snapD(g.adjacency[2]);
            _adjacencyDirtyTiles = new _AdjDirtySet();
            for (const k of (g.adjacency[3] || [])) _adjacencyDirtyTiles.add(_snapD(k));
            _adjacencyPassiveRefreshMode = !!g.adjacency[4];
        }

        // Reconcile membership before any tier can snapshot the columns.
        // The tick's normal collection runs after tier posts; waiting for
        // it leaves replaced units live in those inputs for a whole round.
        // (First the units a patch takes away leave the unit counts and the
        // visibility cover, while they still have their columns: once
        // collected, a unit no longer reads as indexed, and its count stayed
        // in the chunk, type and block planes for good (its neighbours'
        // effective levels then differed on the patched peer after every
        // repair: patched again and again).)
        if (partial) for (let u of removed.u) removeUnitSpatial(u);
        if (typeof simUnitStateCollect === 'function') simUnitStateCollect();
        // (A whole world: its units in slots from 0, see simUnitStateCompact.)
        if (!partial && !ub && typeof simUnitStateCompact === 'function') simUnitStateCompact(true);
        // (Every unit with a status holds a status record: its accessors took one.)
        // (A unit's effective tables are derived, not sent (preComputed /
        // preComputedEffective: non-enumerable, or its stat row): made again
        // from its base tables (sent) at its effective level, from the current
        // tables, with nothing else touched. A unit not initialized yet gets
        // them at its first stats pass, as on the peer it came from.)
        if (typeof structTableRefresh === 'function') for (const list of ['t', 'b', 's', 'f', 'g', 'a']) for (const e of (shells[list] || [])) structTableRefresh(e);
        if (ub) snapUnitsDerive(ub.list, ub.n);
        else if (typeof unitDerivedStatsRestore === 'function') for (let u of (partial ? shells.u : units)) if (u && !u.dead) unitDerivedStatsRestore(u);
        // (The object fields' digest, as their values give it: restored
        // fields reach it through setters whose order and starting values
        // the restore does not control (a shell's constructor, a slot's
        // last unit); the hash reads the digest, so it is made again here.)
        // (A block carries the digest as it was.)
        if (!ub && typeof simUnitHashDigest === 'function') for (let u of (partial ? shells.u : units)) if (u && u._us) u._us.hObj[u._si] = simUnitHashDigest(u);
        // (Max energy and the movement stats into the columns, as the
        // others' flush did: this peer's flush ran before its units came.)
        if (!ub && typeof simUnitMaxE === 'function') for (let u of (partial ? shells.u : units)) if (u && u._us) { simUnitMaxE(u); if (typeof simMoveStatsChanged === 'function') simMoveStatsChanged(u); }
        if (ub) {
            // (A patch's kept units leave the index first; a whole restore's index is new.)
            if (partial) snapUnitsSpatialOut(ub.list, ub.n); else initSpatialHash();
            snapUnitsSpatialIn(ub.list, ub.n);
        } else if (partial) {
            for (let u of shells.u) { let p = keptPrev.get(u); if (p) { u.prevX = p[0]; u.prevY = p[1]; } else { u.prevX = u.x; u.prevY = u.y; } updateUnitSpatial(u); }
        } else {
            initSpatialHash();
            for (let u of units) { u.prevX = u.x; u.prevY = u.y; updateUnitSpatial(u); }
        }
        // (A patch that made a player's tables again: the units of that
        // player it does not carry take them now, all of them, with the unit
        // counts as they now are. Left to their turns (a share a tick: the
        // refresh after a research), each share changed how its energy rounds
        // on this peer alone when its turn came: a new difference a rotation,
        // a patch each, six for one research counted wrongly.)
        if (partial && ctx.statMapsStale && ctx.statMapsStale.length && typeof effStatsAllUnits === 'function') effStatsAllUnits(ctx.statMapsStale, ub ? ub.list : null, ub ? ub.n : 0);
        for (let p of shells.p) { p.prevX = p.x; p.prevY = p.y; }
        resetPendingPathUnits();
        resetNewUnitsForStats();
        // Movement caches (flows, armed units, the unit index, walls) start
        // over from the restored world, as on every peer's flush.
        if (typeof simMoveDisarmAll === 'function') simMoveDisarmAll(); if (typeof simMoveRefreshAllStats === 'function') simMoveRefreshAllStats(); if (typeof effStatsAppliedSync === 'function') effStatsAppliedSync(); if (typeof deterministicSortCachesReset === 'function') deterministicSortCachesReset(); if (typeof shrineResetPending === 'function') shrineResetPending();
        if (typeof spatialIndexInvalidate === 'function') spatialIndexInvalidate();
        if (typeof simMoveWallsDirty === 'function') simMoveWallsDirty();
        // The navigation as the snapshot's peer has it (the same walls). Not
        // A healthy worker owns its kernels; the page only draws its world.
        // After worker failure the page simulates and must restore these too.
        const pageOnly = snapPageOnly();
        if (!pageOnly && typeof occupancyRebuild === 'function') occupancyRebuild();
        // A staged q / e pending in the snapshot: after the slots' layout and the occupancy (main.js rzRestore reserves this peer's slots).
        if (!pageOnly && typeof rzRestore === 'function') rzRestore(S.g ? S.g.rz || null : null);
        if (!pageOnly && typeof navRestoreState === 'function') navRestoreState(S.g ? S.g.nav : null);
        if (!pageOnly && typeof navFieldsRestore === 'function') navFieldsRestore();
        // Rebuilt from the restored world on its first query.
        if (typeof resetVisibilityCoverage === 'function') resetVisibilityCoverage();
        // Statuses as restored (buildings running them tick them: woken).
        if (!partial || shells.t.length > 0 || removed.t.length > 0) recalculateLaserConnections();
        // Idle workers' work versions as sent (last: the tile entities and
        // drops set again above count as changes here).
        if (typeof resetWorkerWorkVersions === 'function') resetWorkerWorkVersions(S.g ? S.g.workVer : null);
        // The second's upkeep so far (the cache resets above drop it).
        if (typeof _upKeepAccum !== 'undefined') {
            _upKeepAccum = Array.isArray(g.upkeepAcc) ? g.upkeepAcc.map(row => {
                let b = _createEmptyUpKeepBreakdown();
                for (let k of Object.keys(row || {})) {
                    let v = row[k];
                    if (v && typeof v === 'object') { let o = Object.create(null); Object.assign(o, v); b[k] = o; }
                    else b[k] = v;
                }
                return b;
            }) : null;
        }
        // (Units by the id index: no map of every unit.)
        const byId = { get: id => getUnitById(id) || undefined };
        if (typeof healerCandidatesRestore === 'function') healerCandidatesRestore(S.g ? S.g.healers : null, byId);
        if (!pageOnly && !partial && typeof simMatchPrepare === 'function') simMatchPrepare();

        return {
            unitsById: byId,
            missingRefs: ctx.missingRefs, statMapsRebuilt: ctx.statMapsRebuilt, changed, restored: shells, removed
        };
    } finally {
        _snapDec = null;
        // (Targets set while their units' shells had no id of their own yet.)
        if (typeof simUnitTargetsDecoded === 'function') simUnitTargetsDecoded();
    }
}

// For reporting what a patch changed: entities by identity, plain values by
// content (a few levels deep).
function _snapSameValue(a, b, depth) {
    if (a === b) return true;
    if (a !== a && b !== b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    let pa = Object.getPrototypeOf(a), pb = Object.getPrototypeOf(b);
    if (pa !== pb) return false;
    if (pa !== Object.prototype && pa !== Array.prototype) return false; // entities: identity only
    if (depth <= 0) return true;
    if (Array.isArray(a)) {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (!_snapSameValue(a[i], b[i], depth - 1)) return false;
        return true;
    }
    let ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (let k of ka) if (!_snapSameValue(a[k], b[k], depth - 1)) return false;
    return true;
}

// Whether what is restored here is only drawn: a page whose simulation runs in its worker has none of the kernels.
function snapPageOnly() {
    return typeof simClientEnabled !== 'undefined' && simClientEnabled
        && !(typeof _simWasmWorkerFailed === 'function' && _simWasmWorkerFailed())
        && !(typeof _simClientPageSimulates === 'function' && _simClientPageSimulates());
}
// Caches whose hits change outcomes (a cached path skips the path budget, a
// cached enemy target holds until invalid). A peer that restores a snapshot
// starts without them, so at a resync every peer drops them on the same tick.
function snapFlushHistoryCaches() {
    if(typeof trafficReset==='function')trafficReset();
    if (typeof occupancyStuckReset === 'function') occupancyStuckReset();
    // (The effective levels' area counts: made anew from the state of this tick on every peer.)
    if (typeof effAreaHistReset === 'function') effAreaHistReset();
    _bumpPathTopologyVersion();
    // The movement kernel's world tables are rebuilt on every peer alike.
    if (typeof simMoveWallsDirty === 'function') simMoveWallsDirty();
    // Routes (flows) are rebuilt on every peer alike.
    if (typeof navReset === 'function') navReset();
    // The unit index too (a restoring peer builds it from the restored state).
    if (typeof spatialIndexInvalidate === 'function') spatialIndexInvalidate();
    // Armed and parked units go back to Unit.update everywhere (a restored
    // peer's units start that way).
    // (The effective stats' kernel fields stay: a restoring peer decodes
    // them, sim_unit_state.js SIM_UNIT_KCOL_FIELDS.)
    if (typeof simMoveDisarmAll === 'function') simMoveDisarmAll(); if (typeof simMoveRefreshAllStats === 'function') simMoveRefreshAllStats(); if (typeof effStatsAppliedSync === 'function') effStatsAppliedSync(); if (typeof deterministicSortCachesReset === 'function') deterministicSortCachesReset(); if (typeof shrineResetPending === 'function') shrineResetPending();
    // Gameplay visibility is reused between ticks (see VISIBILITY_TICK_INTERVAL).
    if (typeof clearGameplayVisibilityCache === 'function') clearGameplayVisibilityCache();
    // (Damage not reported yet is state, kept: unit.js _dotPending.)
    // (Separation pushes carried to the next tick: none on any peer.)
    if (typeof separationReset === 'function') separationReset();
    // (The acquisition tier: a pending run dropped, no result until the next.)
    if (typeof acqTierReset === 'function') acqTierReset();
    if (simAi !== null) simAi.reset();
    if (typeof combatScanReset === 'function') combatScanReset();
    // (Per-tick budgets and once-a-tick marks keyed by gameTime: a peer that
    // had run the restored tick found them spent.)
    if (typeof _groupPathSearchTick !== 'undefined') _groupPathSearchTick = -1;
    if (typeof adjacencyLaneReset === 'function') adjacencyLaneReset();
    if (typeof combatBrainReset === 'function') combatBrainReset();
    if (typeof laserBeamsReset === 'function') laserBeamsReset();
    if (typeof workerSearchTierReset === 'function') workerSearchTierReset();
    if (typeof healerCandidatesTierReset === 'function') healerCandidatesTierReset();
    if (typeof upkeepReset === 'function') upkeepReset();
    if (typeof cloudTowersReset === 'function') cloudTowersReset();
    if (typeof spawnerReadyReset === 'function') spawnerReadyReset();
    closestEnemyChunkQueryCache.clear();
    // Worker caches stamped with gameTime: the previous tick's last part and
    // the next tick's first part share it, so a peer that restores would
    // otherwise rebuild them while the others still use theirs.
    _snapResetWorkerCaches();
}
