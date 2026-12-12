// A scene of one thing in a square: N x N of one structure, mine or unit type (team 0) in the middle of a flat map,
// for rendering checks one type at a time (LOD transitions, 2D/3D, zooms, angles). The portable scene format, as
// tests/make-mixed-scene.cjs; settings from a template scene.
//
//   node tests/make-grid-scene.cjs --type=house --n=300 --out=tests/scenes/grid-house.json
//
//   --type=T        a building type as the scene format names it (house, farm, sniper, barrack_flying, lava, ...),
//                   mine:energy / mine:astar, or unit:<type> (unit:norm, unit:builder_unit, ...)
//   --n=N           the square's side (default 300)
//   --map=M         the map's side (default: the smallest power of two over N + 32)
//   --stacks=S      the structures' stacks (default 1); --mixed=1: 1, 4, 16 and 64 in turn (labels and sizes vary)
//   --level=L       the units' level (default 1)
//   --template=f    the scene whose header (settings) is used (default tests/defence3-scene-2026-12-12T12-32-45-904Z.json)
'use strict';
const fs = require('node:fs'), path = require('node:path');
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const TYPE = arg('type', 'house'), N = Number(arg('n', 300)), STACKS = Number(arg('stacks', 1)), MIXED = arg('mixed', '0') === '1';
const LEVEL = Number(arg('level', 1));
let MAP = Number(arg('map', 0));
if (!MAP) { MAP = 64; while (MAP < N + 32) MAP *= 2; }
const TEMPLATE = arg('template', path.join(__dirname, 'defence3-scene-2026-12-12T12-32-45-904Z.json'));
const OUT = arg('out', path.join(__dirname, 'scenes', 'grid-' + TYPE.replace(/[:]/g, '-') + '.json'));
const records = JSON.parse(fs.readFileSync(TEMPLATE, 'utf8'));
const header = JSON.parse(JSON.stringify(records[0]));
const sel = header.settings.lobby.selects;
Object.assign(sel, { 'cfg-mapsize': String(MAP), 'cfg-map-type': 'arena', 'cfg-full-vis': 'full', 'cfg-void-density': '0', 'cfg-max-pop': '131072' });
header.width = MAP; header.height = MAP;
const cfg = header.settings.editableConfig && header.settings.editableConfig.config;
if (cfg) Object.assign(cfg, { GRID_W: MAP, GRID_H: MAP, GOLD_MINE_COUNT: 0, ASTAR_MINE_COUNT: 0 });
header.teams = [0, 1];
header.camera = { x: MAP / 2, y: MAP / 2, zoom: 1, mode: '2d' };
header.createdAt = 'grid ' + TYPE;
const out = [header];
// Terrain: plain ground, areas of 16 x 16 tiles.
const AS = 16, ac = Math.ceil(MAP / AS);
const areaOf = (x, y) => Math.floor(y / AS) * ac + Math.floor(x / AS);
const terrain = [];
for (let y = 0; y < MAP; y++) {
    const runs = [];
    for (let bx = 0; bx < ac; bx++) runs.push(0, -1, areaOf(bx * AS, y), Math.min(AS, MAP - bx * AS));
    terrain.push(runs);
}
for (let i = 0; i < terrain.length; i += 1024) out.push({ terrain: terrain.slice(i, i + 1024) });
const areas = [];
for (let by = 0; by < ac; by++) for (let bx = 0; bx < ac; bx++) {
    const cells = [];
    for (let y = by * AS; y < Math.min(MAP, (by + 1) * AS); y++) for (let x = bx * AS; x < Math.min(MAP, (bx + 1) * AS); x++) cells.push({ x, y });
    areas.push({ id: by * ac + bx, type: 0, cells, multiplierLevel: 0, minGx: bx * AS, minGy: by * AS, maxGx: Math.min(MAP, (bx + 1) * AS) - 1, maxGy: Math.min(MAP, (by + 1) * AS) - 1 });
}
for (let i = 0; i < areas.length; i += 1024) out.push({ areas: areas.slice(i, i + 1024) });
const x0 = Math.floor((MAP - N) / 2), y0 = Math.floor((MAP - N) / 2);
const mines = [], buildings = [], units = [];
const stacksAt = (i, j) => MIXED ? [1, 4, 16, 64][(i + j * 3) % 4] : STACKS;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const gx = x0 + i, gy = y0 + j;
    if (TYPE.startsWith('mine:')) mines.push([TYPE.slice(5), gx, gy, 8000, 8000]);
    else if (TYPE.startsWith('unit:')) units.push([TYPE.slice(5), 0, gx + .5, gy + .5, 1e9, LEVEL, 1, null, true]);
    else buildings.push([TYPE, 0, gx, gy, stacksAt(i, j), 1e12, false, null, null, false, false]);
}
// Team 1: a few houses in a corner (a team with no structures is out at once).
for (let k = 0; k < 4; k++) buildings.push(['house', 1, 2 + k, 2, 1, 1e12, false, null, null, false, false]);
// (Team 0 too, when its square has no structures.)
if (TYPE.startsWith('mine:') || TYPE.startsWith('unit:')) for (let k = 0; k < 4; k++) buildings.push(['house', 0, MAP - 6 + k, MAP - 3, 1, 1e12, false, null, null, false, false]);
for (const [key, list] of [['mines', mines], ['buildings', buildings], ['units', units]])
    for (let i = 0; i < list.length; i += 1024) out.push({ [key]: list.slice(i, i + 1024) });
out.push({ end: { terrain: terrain.length, areas: areas.length, mines: mines.length, buildings: buildings.length, units: units.length } });
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, '[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
console.error('wrote', OUT, Math.round(fs.statSync(OUT).size / 1048576 * 10) / 10 + ' MB', 'map', MAP, 'things', mines.length + buildings.length + units.length);
