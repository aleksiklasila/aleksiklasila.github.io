'use strict';
// A group's work order onto one target (workerAssign: a right click on a site, a farm, a queue, a lab with
// workers selected) moves the whole group (tests/defence3-scene-2026-12-11T18-31-41-413Z.json, the user's report:
// all idle builders ordered onto an astar farm under construction, only one moved). Per kind of worker:
//  - builders onto an astar farm site, healers onto a barrack's queue, researchers onto a lab, collectors (made
//    beside a gold spawner first) onto a built farm;
//  - at the order: exactly one of the group takes the target (the nearest), every other one is on a player's move
//    there (MANUAL_MOVE, as a spawner's rally to it: wai.rs rally); none stays idle where it was;
//  - later: every other one has come toward it (or is at work already), and the builders that reached it found
//    work there (other sites near it) instead of standing idle.
// Was: each took the target in turn and let go of the one before it (_releaseManualWorkerAssignmentConflicts):
// the last kept it, the rest stood idle in place.
// And the right click itself (main.js initInput's handler) with a mixed idle selection (the Idle button's:
// builders and healers) on the farm: the builders' work order and the healers' move there. (Was: the builders'
// order only, the healers got none.)
// Usage: node tests/worker-assign-group.test.cjs   (VERBOSE=1: per worker)
const path = require('node:path'), fs = require('node:fs');
globalThis.self = { crossOriginIsolated: true };
const H = require('./net-harness.cjs');
const SCENE = path.join(__dirname, 'defence3-scene-2026-12-11T18-31-41-413Z.json');
const V = !!process.env.VERBOSE;
const fails = [];

async function load() {
    const controls = { ...H.SMALL_MATCH_CONTROLS };
    const world = new H.World({ controls, hashEvery: 1e9 });
    const host = world.spawn('host', { controls, simWorker: false });
    host.scratch.records = JSON.parse(fs.readFileSync(SCENE));
    host.scratch.scene = host.eval('(() => { const r = soloSceneReader(); for (const a of __scratch.records) r.line(JSON.stringify(a)); return r.finish(); })()');
    host.scratch.records = null;
    host.eval('document.getElementById("starting-resources-popup").classList.add("hidden")');
    let done = false, error;
    host.eval('restoreSoloGameSnapshot(__scratch.scene)').then(() => done = true, e => { done = true; error = e; });
    while (!done) await world.run(20);
    if (error) throw error;
    const q = c => JSON.parse(host.eval(`JSON.stringify(${c})`));
    // (The real step: the tick's actions, the tick, the next tick: main.js runOneTick.)
    const ticks = k => { for (let i = 0; i < k; i++) host.eval('runOneTick()'); };
    host.eval(`__scratch.ents = () => { const all = [], seen = new Set(); for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) { const b = getTileEntityRef(gx, gy); if (b && !seen.has(b)) { seen.add(b); all.push(b); } } return all; }`);
    // (A unit's tile position, states, target tile, a healer's pinned queue tile.)
    const pos = ids => q(`${JSON.stringify(ids)}.map(id => { const u = getUnitById(id); return u && !u.dead ? [u.x / TILE, u.y / TILE, u.workerState, u.workerTarget ? u.workerTarget.gx + ',' + u.workerTarget.gy : '', u._healerPinnedQueueTarget ? u._healerPinnedQueueTarget.gx + ',' + u._healerPinnedQueueTarget.gy : ''] : null; })`);
    // A target for a group: the nearest one over 12 tiles from the group's middle (none: the farthest over 4).
    const target = (ids, pred) => q(`(() => { const ids = ${JSON.stringify(ids)}; let mx = 0, my = 0; for (const id of ids) { const u = getUnitById(id); mx += u.x / TILE; my += u.y / TILE; } mx /= ids.length; my /= ids.length;
        let best = null, bd = Infinity, far = null, fd = 4; for (const b of __scratch.ents()) { if (b.owner !== localPlayerId || !(${pred})) continue; const d = Math.hypot(b.gx + 0.5 - mx, b.gy + 0.5 - my); if (d > 12 && d < bd) { bd = d; best = b; } if (d > fd) { fd = d; far = b; } }
        if (!best && far) { best = far; bd = fd; }
        return best ? [best.gx, best.gy, Math.round(bd)] : null; })()`);
    return { host, q, ticks, pos, target, p: q('localPlayerId') };
}
const dist = (a, s) => Math.hypot(a[0] - s[0] - 0.5, a[1] - s[1] - 0.5);
const PRED = p => ({
    builder: `b.type === 'astar_farm' && b.underConstruction`,
    healer: `_isHealerQueueAnchorTarget(b, ${p}) && (b instanceof Barrack)`,
    researcher: `_isResearcherTargetBuilding(b, ${p})`,
    collector: `b.type === 'farm' && !b.underConstruction && b.energy > 0`,
});
// At the order (a tick later: the others' move is the order queue's): one took it (the nearest), the others walk.
function checkTaken(wt, G) {
    const key = G.site[0] + ',' + G.site[1];
    const takers = G.ids.filter((id, i) => G.p1[i] && (G.p1[i][3] === key || G.p1[i][4] === key));
    const walkers = G.ids.filter((id, i) => G.p1[i] && !takers.includes(id));
    const stay = walkers.filter(id => G.p1[G.ids.indexOf(id)][2] !== 'MANUAL_MOVE');
    console.log(`${G.label || wt}: ${G.ids.length} ordered onto ${key} (${G.site[2]} tiles from the group): ${takers.length} took it, ${walkers.length - stay.length} walking there`);
    if (takers.length !== 1) fails.push(`${G.label || wt}: ${takers.length} took the target (want 1)`);
    else {
        const d = G.ids.map((id, i) => G.p0[i] ? dist(G.p0[i], G.site) : Infinity), t = G.ids.indexOf(takers[0]);
        if (d[t] > Math.min(...d) + 1e-9) fails.push(`${G.label || wt}: the one taking it (${takers[0]}) is not the nearest`);
    }
    if (stay.length) fails.push(`${G.label || wt}: ${stay.length} not sent there: ${stay.map(id => id + ' ' + G.p1[G.ids.indexOf(id)][2]).join(', ')}`);
    G.walkers = walkers;
}
// Later: the walkers came (or are at work already); builders that reached it found work about it.
function runAndCheck(L, groups, T) {
    const near = {};
    for (let k = 0; k < T / 50; k++) {
        L.ticks(50);
        for (const [wt, G] of Object.entries(groups)) {
            if (!G.walkers) continue;
            const P = L.pos(G.walkers);
            G.walkers.forEach((id, i) => { if (P[i] && dist(P[i], G.site) <= 4) (near[wt] = near[wt] || new Set()).add(id); });
        }
    }
    for (const [wt, G] of Object.entries(groups)) {
        if (!G.walkers) continue;
        const P = L.pos(G.walkers), reached = near[wt] || new Set(), label = G.label || wt;
        let came = 0, worked = 0, idleThere = 0;
        G.walkers.forEach((id, i) => {
            const a = G.p0[G.ids.indexOf(id)], b = P[i];
            if (!b) return;
            const d0 = dist(a, G.site);
            if (reached.has(id) || dist(b, G.site) < d0 - Math.min(5, d0 / 2)) came++;
            if (b[2] !== 'IDLE' && b[2] !== 'MANUAL_MOVE') worked++;
            if (reached.has(id) && b[2] === 'IDLE') idleThere++;
            if (V) console.log(`  ${label} ${id}: ${a[0].toFixed(1)},${a[1].toFixed(1)} -> ${b[0].toFixed(1)},${b[1].toFixed(1)} ${b[2]} ${b[3]} reached ${reached.has(id)}`);
        });
        console.log(`${label}: after ${T} ticks ${came}/${G.walkers.length} came toward it (${reached.size} reached it), ${worked} at work`);
        if (came < G.walkers.length) fails.push(`${label}: ${G.walkers.length - came} of the others did not come toward the target`);
        // (Builders: the farm sites about it are work for them all.)
        if (wt.startsWith('builder') && (idleThere > 0 || worked < reached.size)) fails.push(`${label}: ${idleThere} reached it and stand idle, ${worked} of ${reached.size} at work`);
    }
}

// The orders as actions, per kind of worker.
async function actionCase() {
    const L = await load(), { host, q, ticks, pos, p } = L;
    // The idle builders, healers and researchers as the scene has them (the report's selection).
    const idle = wt => q(`units.filter(u => !u.dead && u.owner === ${p} && u.workerType === '${wt}' && u.workerState === 'IDLE').map(u => u.id)`);
    const sel = { builder: idle('builder'), healer: idle('healer'), researcher: idle('researcher') };
    // Collectors: the scene has none; five made beside a gold spawner (as its births are).
    const sp = q(`(() => { const s = __scratch.ents().find(b => b.owner === ${p} && b.type === 'spawner' && !b.underConstruction && b.energy > 0); return s ? [s.gx, s.gy] : null; })()`);
    if (!sp) throw new Error('no gold spawner in the scene');
    host.eval(`(() => { for (let k = 0; k < 5; k++) { const u = simSpawnUnit('collector', ${p}, ${sp[0]} * TILE + 8 + 4 * k, (${sp[1]} + 1) * TILE + 16, 1); configureWorkerUnitFromType(u); unitAdded(u); } })()`);
    ticks(1);
    const groups = {
        builder: { ids: sel.builder, tt: 'build' },
        healer: { ids: sel.healer, tt: 'queue' },
        researcher: { ids: sel.researcher, tt: 'research' },
        collector: { ids: q(`units.filter(u => !u.dead && u.owner === ${p} && u.workerType === 'collector').map(u => u.id)`), tt: 'farm' },
    };
    for (const [wt, G] of Object.entries(groups)) {
        if (G.ids.length < 3) { fails.push(`${wt}: only ${G.ids.length} in the scene (need 3)`); continue; }
        G.site = L.target(G.ids, PRED(p)[wt]);
        if (!G.site) fails.push(`${wt}: no target for it in the scene`);
    }
    for (const G of Object.values(groups)) {
        if (!G.site) continue;
        G.p0 = pos(G.ids);
        host.eval(`processAction(sanitizeAction({ action: 'workerAssign', unitIds: ${JSON.stringify(G.ids)}, targetType: '${G.tt}', targetGx: ${G.site[0]}, targetGy: ${G.site[1]} }), ${p})`);
    }
    ticks(1);
    for (const [wt, G] of Object.entries(groups)) { if (!G.site) continue; G.p1 = pos(G.ids); checkTaken(wt, G); }
    runAndCheck(L, groups, 1200);
}

// The right click on the farm with a mixed idle selection (builders and healers).
async function clickCase() {
    const L = await load(), { host, q, ticks, pos, p } = L;
    host.eval(`initInput = eval('"use strict"; (' + initInput.toString() + ')');
        minimapCanvas = document.getElementById('minimapCanvas'); canvas = document.getElementById('gameCanvas'); initInput();`);
    const idle = wt => q(`units.filter(u => !u.dead && u.owner === ${p} && u.workerType === '${wt}' && u.workerState === 'IDLE').map(u => u.id)`);
    const B = idle('builder'), He = idle('healer');
    const site = L.target(B, PRED(p).builder);
    if (!site || B.length < 3 || He.length < 3) { fails.push(`click: scene has no farm site or too few idle workers (${B.length} builders, ${He.length} healers)`); return; }
    host.eval(`(() => { const ids = new Set(${JSON.stringify(B.concat(He))}); selectedUnits = units.filter(u => ids.has(u.id)); selectedEntities = []; activeSubGroups = {};
        camera.zoom = 1; camera.x = ${site[0]} * TILE + 16 - 296; camera.y = ${site[1]} * TILE + 16 - 296; })()`);
    const before = q('nextLocalActionSeq');
    const groups = { 'builder-click': { ids: B, site, label: 'click: builders' }, 'healer-click': { ids: He, site, label: 'click: healers' } };
    for (const G of Object.values(groups)) G.p0 = pos(G.ids);
    host.dispatch('game-area', 'mousedown', { button: 2, clientX: 296, clientY: 296 });
    const issued = q(`Object.values(localInputBuffer).flat().filter(a => Number(a.netId.split(':').pop()) >= ${before}).map(a => {
        const ids = x => Array.isArray(x.unitIds) || ArrayBuffer.isView(x.unitIds) ? Array.from(x.unitIds) : typeof x.uidz === 'string' ? Array.from(actionIdsDecode(x.uidz, 1e9)) : [];
        return { action: a.action, mode: a.mode || '', ids: ids(a), groups: Array.isArray(a.groups) ? a.groups.map(g => ({ ids: ids(g), gx: g.targetGx, gy: g.targetGy, tt: g.targetType })) : [] }; })`);
    if (V) console.log('issued', JSON.stringify(issued.map(a => ({ action: a.action, mode: a.mode, n: a.ids.length, groups: a.groups.map(g => [g.tt, g.gx, g.gy, g.ids.length]) }))));
    const assign = issued.flatMap(a => a.action === 'orderMany' && a.mode === 'workerAssign' ? a.groups : a.action === 'workerAssign' ? [a] : []);
    const moved = new Set(issued.filter(a => a.action === 'move').flatMap(a => a.ids));
    const assigned = new Set(assign.filter(g => g.tt === 'build' && g.gx === site[0] && g.gy === site[1]).flatMap(g => g.ids));
    if (!B.every(id => assigned.has(id))) fails.push(`click: ${B.filter(id => !assigned.has(id)).length} of ${B.length} builders not in the work order onto the farm`);
    if (!He.every(id => moved.has(id))) fails.push(`click: ${He.filter(id => !moved.has(id)).length} of ${He.length} healers given no move there`);
    if (B.some(id => moved.has(id))) fails.push('click: builders in the move order too (it would take them off the work order)');
    // Played: the builders as a work order, the healers walking there.
    ticks(8);
    const Gb = groups['builder-click'], Gh = groups['healer-click'];
    Gb.p1 = pos(Gb.ids); checkTaken('builder-click', Gb);
    Gh.p1 = pos(Gh.ids); Gh.walkers = Gh.ids.filter((id, i) => Gh.p1[i]);
    const notWalking = Gh.walkers.filter((id, i) => Gh.p1[Gh.ids.indexOf(id)][2] !== 'MANUAL_MOVE');
    console.log(`click: healers: ${Gh.walkers.length - notWalking.length} of ${Gh.walkers.length} walking there`);
    if (notWalking.length) fails.push(`click: ${notWalking.length} healers not walking there`);
    runAndCheck(L, groups, 1200);
}

(async () => {
    await actionCase();
    await clickCase();
    if (fails.length) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
    console.log('PASS: group work orders onto one target move the whole group');
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
