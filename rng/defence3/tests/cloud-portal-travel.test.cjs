// Cloud portals as a way for ground units (wasm/src/cld.rs; the jump mv.rs
// mv_portals): a map of two halves and a long wall between them.
//  A. the shortcut: a way on foot round the wall exists, the portals are
//     shorter: taken; a near destination: walked to;
//  B. the only way: the wall closed, an order across it goes by the portals,
//     for move and attack-move, a lone unit and a crowd, both ways at once;
//     an enemy's unit does not get across;
//  C. a chain: out of one pair, into the next;
//  D. a portal under construction does not work, finished it does; one lost
//     while units are on their way: they walk round, or (no other way) wait at
//     the closest tile with their order and go on once it is built again;
//  E. builders use them (their own navigation); flyers do not;
//  F. the occupancy's books stay exact, and the same run with helpers and in a
//     restored match gives the same state.
//   node tests/cloud-portal-travel.test.cjs
'use strict';
const assert = require('node:assert/strict');
const { match } = require('./cloud-portal-common.cjs');
// A.
const a = match(`
    build(true);
    cloud('cloud_0a', 50, 20); cloud('cloud_0b', 78, 20);
    settle();
    const u = spawn('norm', 46, 20), v = spawn('norm', 46, 30), f = spawn('flying', 46, 24);
    step(2);
    order([u], 82, 20); order([v], 40, 34); order([f], 82, 24);
    let vJump = false, fJump = false, pv = tile(v), pf = tile(f);
    const out = { links: navPortalLinks(0) !== 0 };
    out.t = until(900, () => { const a = tile(v), b = tile(f); if (Math.abs(a[0] - pv[0]) > 4) vJump = true; if (Math.abs(b[0] - pf[0]) > 4) fJump = true; pv = a; pf = b; return near(u, 82, 20, 1); });
    out.dest = tile(u); step(450);
    out.v = near(v, 40, 34, 1); out.vJump = vJump; out.f = near(f, 82, 24, 2); out.fJump = fJump; out.cmd = u.commandState; out.audit = audit();
    return out;`);
console.log('A', JSON.stringify(a));
assert.ok(a.links, 'A: the pair is in the navigation build');
assert.ok(a.t > 0 && a.t < 500, 'A: the shortcut was taken (round the wall is ~200 tiles): ' + JSON.stringify(a));
assert.ok(a.v && !a.vJump, 'A: a near destination on foot');
assert.ok(a.f && !a.fJump, 'A: a flyer flies');
assert.equal(a.cmd, 0, 'A: arrived, idle');
assert.ok(a.audit);

// B.
const bBody = `
    build(false);
    cloud('cloud_1a', 50, 60); cloud('cloud_1b', 78, 60);
    settle();
    const west = [], east = [];
    for (let k = 0; k < 120; k++) { west.push(spawn(k % 5 ? 'norm' : 'tank', 30 + k % 12, 50 + Math.floor(k / 12))); east.push(spawn(k % 7 ? 'norm' : 'tank', 90 + k % 12, 50 + Math.floor(k / 12))); }
    const lone = spawn('norm', 40, 80), foe = spawn('norm', 46, 100, 1);
    step(2);
    order([lone], 100, 80); order([foe], 100, 100, 'move', 1);
    order(west, 95, 70, 'attackMove'); order(east, 35, 70);
    const out = { comp: navCompOf(0, 60 * GRID_W + 40) !== navCompOf(0, 60 * GRID_W + 90) };
    out.t = until(5000, () => west.every(u => tile(u)[0] > MX) && east.every(u => tile(u)[0] < MX));
    step(600);
    out.lone = near(lone, 100, 80, 1); out.foe = tile(foe)[0] < MX;
    const far = (us, x, y) => us.filter(u => !near(u, x, y, 14)).length;
    out.stray = [far(west, 95, 70), far(east, 35, 70)];
    out.w = west.filter(u => tile(u)[0] < MX).length; out.e = east.filter(u => tile(u)[0] > MX).length;
    out.audit = audit();
    out.hash = computeLockstepStateHashFast(currentTick); out.pos = units.map(u => [u.id, u.x, u.y]).sort((a, b) => a[0] - b[0]);
    return out;`;
const b = match(bBody);
console.log('B', JSON.stringify({ ...b, pos: b.pos.length }));
assert.ok(b.comp, 'B: no way on foot');
assert.ok(b.lone, 'B: a lone unit across');
assert.ok(b.foe, "B: not by the enemy's portals");
assert.ok(b.t > 0, 'B: both crowds across, through each other: ' + JSON.stringify([b.w, b.e]));
assert.deepEqual(b.stray, [0, 0], 'B: at their destinations');
assert.ok(b.audit, 'B: occupancy exact');
// F: helpers.
const bh = match(bBody, 4);
assert.equal(bh.hash, b.hash, 'F: the same state with helpers');
assert.deepEqual(bh.pos, b.pos);

// C.
const c = match(`
    build(false);
    for (let x = 0; x < GRID_W; x++) setWall(x, 64, true);
    cloud('cloud_0a', 40, 30); cloud('cloud_0b', 90, 30); cloud('cloud_2a', 100, 50); cloud('cloud_2b', 30, 100);
    settle();
    const u = spawn('norm', 30, 30); step(2);
    order([u], 40, 110);
    return { t: until(3000, () => near(u, 40, 110, 1)), at: tile(u), shown: (unitDisplayPath(u) || []).length, audit: audit() };`);
console.log('C', JSON.stringify(c));
assert.ok(c.t > 0, 'C: by two pairs: ' + JSON.stringify(c));

// D.
const d = match(`
    build(false);
    cloud('cloud_0a', 50, 60); let q = cloud('cloud_0b', 78, 60, 0, false);
    settle();
    const u = spawn('norm', 30, 60); step(2);
    const out = { building: navPortalLinks(0) };
    order([u], 100, 60); step(700);
    out.waits = tile(u)[0] < MX; out.cmd = u.commandState; out.pending = !!u._pendingPathTarget;
    finish(q);
    out.t = until(2500, () => near(u, 100, 60, 1));
    // Lost on the way, no other way.
    order([u], 30, 60); step(60); lose(q); step(900);
    out.side = tile(u)[0] > MX; out.cmd2 = u.commandState;
    out.links = navPortalLinks(0);
    q = cloud('cloud_0b', 80, 70);
    out.t2 = until(2500, () => near(u, 30, 60, 1));
    // Lost on the way, a way round: opened first.
    for (let y = y1 - 3; y <= y1; y++) setWall(MX, y, false);
    settle();
    order([u], 100, 60); step(40); lose(q);
    out.t3 = until(5000, () => near(u, 100, 60, 1));
    out.audit = audit();
    return out;`);
console.log('D', JSON.stringify(d));
assert.equal(d.building, 0, 'D: under construction: no link');
assert.ok(d.waits && d.cmd === 1 && d.pending, 'D: waits with its order');
assert.ok(d.t > 0, 'D: finished, it goes on');
assert.ok(d.side && d.links === 0 && d.cmd2 === 1, 'D: the pair lost: no way, its order kept');
assert.ok(d.t2 > 0, 'D: built again, it goes on');
assert.ok(d.t3 > 0, 'D: lost, a way round: walked');
assert.ok(d.audit);

// E.
const e = match(`
    build(false);
    cloud('cloud_3a', 50, 60); cloud('cloud_3b', 78, 60);
    settle();
    const b = spawn('builder_unit', 45, 60); step(2);
    order([b], 95, 60);
    const out = { prof: navProfileOf(b), t: until(2000, () => near(b, 95, 60, 2)), at: tile(b) };
    return out;`);
console.log('E', JSON.stringify(e));
assert.equal(e.prof, 2);
assert.ok(e.t > 0, 'E: a builder across: ' + JSON.stringify(e));
// G. Several base ticks a step (simDk): both crowds across as at one.
for (const dk of [4, 16]) {
    const g = match('simDk = ' + dk + ';' + bBody.replace('until(5000', 'until(1500').replace('step(600)', 'step(Math.ceil(600 / simDk) + 20)'));
    console.log('G', dk, JSON.stringify({ ...g, pos: g.pos.length }));
    assert.ok(g.t > 0 && g.lone && g.foe && g.audit, 'G: across at ' + dk + ' ticks a step');
    assert.deepEqual(g.stray, [0, 0], 'G: at their destinations at ' + dk);
    assert.ok(g.t * dk < b.t * 1.5 + 4 * dk, 'G: as fast as at one: ' + g.t * dk + ' against ' + b.t);
}

// H. Workers on the ground (collectors fly): builders sent by their own AI to sites on alternate sides of the wall.
const w = match(`
    build(false);
    cloud('cloud_2a', 50, 60); cloud('cloud_2b', 78, 60);
    const site = (x, y) => { if (!placeBuilding(x, y, 'house', 0, { ignorePlacementRules: true, silent: true })) throw new Error('site ' + x); return getTileEntityRef(x, y) || cellItemGet(grid[y][x]); };
    settle();
    const bs = [spawn('builder_unit', 44, 62), spawn('builder_unit', 46, 64)];
    step(3);
    let cross = 0; const side = bs.map(u => tile(u)[0] > MX), times = [];
    const work = e => { processAction({ action: 'workerAssign', unitIds: bs.map(u => u.id), targetType: 'build', targetGx: e.gx, targetGy: e.gy }, 0); for (let i = 0; i < 12000; i++) { step(1); bs.forEach((u, k) => { const s = tile(u)[0] > MX; if (s !== side[k]) { side[k] = s; cross++; } }); if (!e.underConstruction) return i; } return -1; };
    for (let k = 0; k < 2; k++) times.push(work(k % 2 ? site(42, 52 + k) : site(88, 52 + k)));
    return { times, cross, dead: bs.map(u => u.dead), audit: audit() };`);
console.log('H', JSON.stringify(w));
assert.ok(w.times.every(x => x > 0), 'H: every site built: ' + JSON.stringify(w));
assert.ok(w.cross >= 4, 'H: builders across and back: ' + w.cross);
assert.ok(w.audit);
console.log('PASS cloud portals: larger steps, workers, shortcut, only way (crowds both ways), chain, construction and loss, builders, helpers');
process.exit(0);
