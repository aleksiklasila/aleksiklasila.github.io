// Shared by the cloud portal tests and benchmarks: a map of two halves with a wall between them, portals, orders.
'use strict';
const assert = require('node:assert/strict');
const H = require('./net-harness.cjs');
const lib = `
    const x0 = 8, y0 = 8, x1 = 119, y1 = 119, MX = 64;
    const setWall = (x, y, on) => { const c = grid[y][x]; if (cellItemGet(c) || getTileEntityRef(x, y)) return false; cellType[c - 1] = on ? TYPE_WALL : TYPE_FLOOR; simMoveTileTypeChanged(x, y); return true; };
    const step = n => { for (let i = 0; i < n; i++) { gameTick(); currentTick++; } };
    const until = (n, f) => { for (let i = 0; i < n; i++) { gameTick(); currentTick++; if (f()) return i + 1; } return -1; };
    const spawn = (type, gx, gy, owner = 0) => { const u = new Unit(type, owner, gx * TILE + 16, gy * TILE + 16); configureWorkerUnitFromType(u); units.push(u); unitByIdAdded(u); updateUnitSpatial(u); return u; };
    const tile = u => [Math.floor(u.x / TILE), Math.floor(u.y / TILE)];
    const order = (us, gx, gy, action = 'move', owner = 0) => processAction({ action, unitIds: us.map(u => u.id), targetX: gx * TILE + 16, targetY: gy * TILE + 16 }, owner);
    const near = (u, gx, gy, r) => { const [x, y] = tile(u); return Math.max(Math.abs(x - gx), Math.abs(y - gy)) <= r; };
    const cloud = (type, gx, gy, owner = 0, built = true) => {
        setWall(gx, gy, false);
        if (!placeBuilding(gx, gy, type, owner, { ignorePlacementRules: true, silent: true })) throw new Error('place ' + type + ' ' + gx + ',' + gy);
        const t = getTileEntityRef(gx, gy);
        if (built) finish(t);
        return t;
    };
    // (As a worker's last work on it: worker.js _waiBuilt.)
    const finish = t => { t.energy = t.maxEnergy; markConstructionComplete(t); };
    const lose = t => structDestroyTiles([t.gy * GRID_W + t.gx], 1);
    const settle = () => step(NAV_BUILD_TICKS + 12);
    // (Every unit's jump seen: how many times a unit crossed the wall in one tick's step.)
    const audit = () => { const a = occupancyAudit(); return a ? a.ok : true; };
    const build = gap => {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setWall(x, y, false);
        for (let y = 0; y < GRID_H; y++) setWall(MX, y, true);
        if (gap) for (let y = y1 - 3; y <= y1; y++) setWall(MX, y, false);
    };
`;
const controls = { ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': '128', 'cfg-map-type': 'arena', 'cfg-starting-energy': '1000000000', 'cfg-starting-astar': '1000000000' };
let seq = 0;
function match(body, helpers = 0) {
    const world = new H.World({ controls }), i = world.spawn('cloud' + seq++, { controls, simWorker: false });
    if (helpers) {
        i.scratch.Worker = require('./real-sim-helper.cjs');
        i.eval(`Worker = __scratch.Worker; navigator.hardwareConcurrency = 32; simParallelInit('', ${helpers});`);
    }
    i.eval('startSoloGame();');
    const r = JSON.parse(i.eval(`JSON.stringify((() => {${lib}${body}})())`));
    assert.deepEqual(i.errors.map(String), []);
    if (helpers) i.eval('typeof simParallelShutdown === "function" && simParallelShutdown()');
    return r;
}
module.exports = { H, lib, controls, match };
