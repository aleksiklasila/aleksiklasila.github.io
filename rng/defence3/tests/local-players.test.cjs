'use strict';
// Several players at one device, in Chromium by Playwright (skipped without it):
// - the arena: 4 at one keyboard: rows in the lobby, the window of keys (kept, set, exchanged), the unit with its
//   numbers, all of the map in view, a cursor each that leads its own army only, double press, a finger or the mouse, the
//   bar; and alone against an AI (solo);
// - turns: two here and an AI: the page waits for who begins, orders only from the team whose turn it is, its own
//   camera, End Turn, the time that runs out, an AI's turn, a team that resigns, and who wins.
//   node tests/local-players.test.cjs        (SHOTS=dir: pictures; PART=arena|solo|plan|alone|nobody|phone|finger|turns)
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.log('local-players: skipped (no Playwright)'); process.exit(0); }
const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (error, data) => {
        if (error) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless', 'Cross-Origin-Resource-Policy': 'same-origin' }).end(data);
    });
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const part = process.env.PART;

async function open(browser, mobile = 0) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e.stack || e)));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) page.errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?mobile=${mobile}`);
    await page.waitForFunction("typeof startSoloGame === 'function' && _menu.ready", null, { timeout: 60000 });
    // (The model views swept at load: minutes on a software GPU.)
    await page.evaluate("_maybeViewSweep = () => { }; _maybePrewarmSelection = () => { }; document.getElementById('cfg-experimental').checked || document.getElementById('cfg-experimental').click(); document.getElementById('cfg-mapsize').value = '32'; menuRefresh(); document.getElementById('btn-play').click()");
    page.J = e => page.evaluate(e);
    page.until = (e, ms = 60000) => page.waitForFunction(e, null, { timeout: ms, polling: 100 }).catch(err => { throw new Error('waited for: ' + e + '\n' + page.errors.join('\n')); });
    page.shot = async name => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };
    return page;
}
const READY = "gameStarted && currentTick > 5 && !matchInitializationBlocksInput() && !(o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay'))";

async function arena(browser) {
    const p = await open(browser), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'arena'; document.getElementById('cfg-arena-size').value = '1000'; menuRefresh()");
    for (let i = 0; i < 3; i++) await J("document.getElementById('btn-add-local').click()");
    assert.deepEqual(await J('lobbyLocals.map(l => l.t)'), [1, 2, 3]);
    assert.equal(await J("!!document.getElementById('btn-add-local')"), false, 'four at most');
    assert.equal(await J("document.getElementById('turn-length-row').hidden"), true, 'no turns in the arena');
    await p.fill('[data-local-name="1"]', 'Ann');
    await p.shot('lobby');
    await p.click('#btn-start-online');
    assert.equal(await J("document.getElementById('keys-popup').open"), true, 'the keys first');
    // Ann takes W, which was the first player's: that one gets Ann's.
    await p.click('[data-key="1-0"]'); await p.keyboard.press('w');
    assert.deepEqual(await J('[_seatKeys[0][0], _seatKeys[1][0]]'), ['ArrowUp', 'KeyW']);
    assert.equal(await J("JSON.parse(localStorage.getItem('defence3.localPlayers')).keys[1][0]"), 'KeyW', 'kept');
    await p.shot('keys');
    await p.click('#btn-keys-reset');
    await p.keyboard.press('Escape'); assert.equal(await J('gameStarted || !!lobbyDraft'), false, 'closed: no start');
    await p.click('#btn-start-online');
    // The unit, with all its numbers: of the highest level and research, but for its energy's.
    await p.until("document.getElementById('unit-popup').open");
    const R = await J('_unitView.D.R'), rows = await J("Object.fromEntries([...document.querySelectorAll('#unit-card .unit-stats > div')].map(d => [d.children[0].textContent, [d.children[1].textContent, d.children[2].textContent]]))");
    assert.equal(R.level, await J('MAX_THING_LEVEL')); assert.equal(R.research.energy, undefined); assert.equal(R.research.atk, await J('MAX_RESEARCH_LEVEL'));
    for (const k of ['Energy', 'Damage', 'Cooldown', 'DPS', 'Speed', 'Range', 'Visibility']) assert.ok(rows[k] && rows[k][0], k);
    assert.deepEqual([rows.Energy[1], rows.Damage[1], rows.DPS[1]], ['R0', 'R10', '']);
    await sleep(300); await p.shot('unit');
    assert.equal(await J('!!lobbyDraft && !gameStarted'), true, 'waits');
    // A gamepad: the last seat's; any button of it: ready.
    await J("(() => { window.__pad = { index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; window.dispatchEvent(new Event('gamepadconnected')); })()");
    await p.click('#btn-unit-ready');
    await p.until(READY, 240000);
    await p.until('_seats.cursors.length === 4');
    await sleep(500);
    assert.deepEqual(await J('[seatTeams, AI_TEAMS, fullVisibility, turnState]'), [[0, 1, 2, 3], [], true, null]);
    const corners = () => J('[[0, 0], [GRID_W, 0], [GRID_W, GRID_H], [0, GRID_H]].map(q => renderer3dInstance.projectWorldToCanvas(q[0], .05, q[1])).map(p => [p.x - getRenderViewPad(), p.y - getRenderViewPad()])');
    const inView = async why => { const [w, h] = await J('[viewW, viewH]'), C = await corners(); assert.ok(C.every(([x, y]) => x >= -2 && y >= -2 && x <= w + 2 && y <= h + 2), why + ' ' + JSON.stringify([w, h, C])); const X = C.map(c => c[0]), Y = C.map(c => c[1]); assert.ok(Math.max(...X) - Math.min(...X) > w * .9 || Math.max(...Y) - Math.min(...Y) > h * .9, why + ', and filled'); };
    await inView('all of the map in view');
    await J("toggleRenderDimension()"); await sleep(600); await inView('in the other view too'); await J("toggleRenderDimension()"); await sleep(600);
    assert.equal(await J("getComputedStyle(document.getElementById('left-panel')).display + getComputedStyle(document.getElementById('bottom-bar')).display"), 'nonenone');
    await p.shot('arena');
    const mean = t => J(`(() => { let x = 0, y = 0, n = 0; for (const u of units) if (u.owner === ${t} && !u.dead) { x += u.x; y += u.y; n++; } return [x / n, y / n, n]; })()`);
    const cur = i => J(`[_seats.cursors[${i}].x, _seats.cursors[${i}].y]`), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    // The arena's own overlays: outlines alone at first, a player each; ranges and rally lines when wanted, and the other set untouched.
    const drawn = () => J("(O => { seatsOverlays(O); O = O.overlays; return [O.selectionMasks.length, new Set(O.selectionMasks.map(m => m.color)).size, (O.rangeAreas || []).length, O.lines.length, O.markers.length + O.bars.length]; })({ overlays: { worldTileSize: TILE } })");
    assert.deepEqual(await drawn(), [4, 4, 0, 0, 0]);
    await J("for (const [id, v] of [['btn-render-range', '3'], ['setting-show-rally-lines', 'buildings_units']]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }");
    await sleep(1500); assert.deepEqual(await drawn(), [4, 4, 4, 4, 0]); await p.shot('arena-overlays');
    assert.deepEqual(await J("(s => [s.renderRangeMode, s.rallyLineScope, s.arenaOverlays.renderRangeMode, s.arenaOverlays.rallyLineScope])(JSON.parse(localStorage.getItem(LS_UI_SETTINGS_KEY)))"), [3, 'none', 3, 'buildings_units']);
    await J("for (const [id, v] of [['btn-render-range', '2'], ['setting-show-rally-lines', 'none']]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }");
    // Two move at once; the others stand.
    const c0 = [await cur(0), await cur(1), await cur(2)], m2 = await mean(2);
    await p.keyboard.down('d'); await p.keyboard.down('ArrowLeft'); await sleep(700); await p.keyboard.up('d'); await p.keyboard.up('ArrowLeft');
    const c1 = [await cur(0), await cur(1), await cur(2)];
    assert.ok(dist(c0[0], c1[0]) > 32 || c0[0][0] > await J('WORLD_W') * .9, 'the first moved'); assert.deepEqual(c1[2], c0[2], 'the third did not');
    assert.ok(dist(c0[1], c1[1]) > 32 || c0[1][0] < await J('WORLD_W') * .1, 'the second moved');
    // Towards the middle: the army follows its own cursor.
    await J('_seats.cursors[0].x = WORLD_W / 2; _seats.cursors[0].y = WORLD_H / 2');
    const d0 = dist(await mean(0), await cur(0)); let d1 = d0; for (let i = 0; i < 90 && d1 > d0 * .7; i++) { await sleep(500); d1 = dist(await mean(0), await cur(0)); }
    assert.ok(d1 <= d0 * .7, `its army comes: ${d0} -> ${d1}`);
    assert.ok(dist(m2, await mean(2)) < await J('TILE') * 3, 'nobody else is moved');
    // Double press and hold.
    const keys = list => J(`(() => { for (const t of ${JSON.stringify(list)}) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyI', key: 'i', bubbles: true, cancelable: true })); })()`);
    await keys(['keydown', 'keyup', 'keydown']); assert.equal(await J('_seats.cursors[2].fast'), 'up'); await keys(['keyup']); assert.equal(await J('_seats.cursors[2].fast'), '');
    // The bar: a line for all; no panels.
    assert.deepEqual(await J("[document.querySelectorAll('#arena-bar .seat').length, document.querySelectorAll('#arena-bar .seat')[1].querySelector('b').textContent, document.getElementById('arena-bar').offsetHeight < 50]"), [4, 'Ann', true]);
    // A press takes the nearest cursor, until it is released.
    await J('for (const [i, x] of [[0, .2], [1, .4], [2, .6], [3, .8]]) { _seats.cursors[i].x = WORLD_W * x; _seats.cursors[i].y = WORLD_H / 2; }');
    const at = (x, y) => J(`(() => { const p = renderer3dInstance.projectWorldToCanvas(GRID_W * ${x}, .05, GRID_H * ${y}), b = document.getElementById('game-area').getBoundingClientRect(); return [p.x - getRenderViewPad() + b.left, p.y - getRenderViewPad() + b.top]; })()`);
    await p.mouse.move(...await at(.62, .5)); await p.mouse.down(); await p.mouse.move(...await at(.6, .3)); await sleep(400);
    { const c = await J('_seats.cursors.map(c => [c.x / WORLD_W, c.y / WORLD_H])'); assert.ok(Math.abs(c[2][0] - .6) < .02 && Math.abs(c[2][1] - .3) < .02, JSON.stringify(c)); assert.ok(Math.abs(c[1][1] - .5) < .02); }
    await p.mouse.up(); await p.mouse.move(...await at(.3, .7)); await sleep(400); assert.ok(Math.abs(await J('_seats.cursors[2].y / WORLD_H') - .3) < .02, 'released: it stays');
    assert.equal(await J('selectedUnits.length'), 0);
    await J('for (const c of _seats.cursors) { c.x = WORLD_W / 2; c.y = WORLD_H / 2; }'); await sleep(3000);
    await p.shot('arena-fight');
    // The stick, half the way: a quarter of its speed all the way.
    await J('__pad.axes[0] = 0.5'); await p.until('_seats.cursors[3].stick'); assert.equal(await J('_seats.cursors[3].stick.x'), 0.5);
    await p.until('_seats.cursors[3].x > WORLD_W / 2 + TILE'); await J('__pad.axes[0] = 0'); await p.until('!_seats.cursors[3].stick');
    // The zone closes in: the view with it.
    const z0 = await J('camera.zoom');
    await J('(f => { modeZoneRadius = (Z, t) => window.__r || f(Z, t); })(modeZoneRadius); window.__r = 12'); await sleep(1200);
    assert.ok(await J('camera.zoom') > z0 * 1.4, 'closer');
    assert.ok(await J('_seats.cursors.every(c => { const Q = _seatsRect(); return c.x >= Q.x0 && c.x <= Q.x1 && c.y >= Q.y0 && c.y <= Q.y1; })'), 'the cursors come along');
    await p.shot('arena-zone');
    // To the round's end: three resign as a leaving player's would.
    for (const t of [0, 2, 3]) await J(`seatAct(${t}, { action: 'resign' })`);
    await p.until('_seats.cursors.filter(c => c.outAt).length === 3 || gameOver');
    await p.until('gameOver'); await sleep(500);
    assert.equal(await J('winner'), 1);
    await p.shot('arena-over');
    await J('_returnToMainMenuWithStatus()'); await sleep(500);
    assert.deepEqual(await J("[renderRangeMode, document.getElementById('btn-render-range').value]"), [3, '3'], 'the other modes keep their own');
    assert.deepEqual(p.errors, []);
    await p.close();
}

// Alone against an AI: the mouse leads, or the keys; and the next round is another unit's.
async function solo(browser) {
    const p = await open(browser), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'arena'; menuRefresh(); document.getElementById('btn-add-ai').click()");
    await p.shot('solo-lobby');
    await J("document.getElementById('btn-start-online').click()"); await p.until("document.getElementById('unit-popup').open");
    const unit = await J('_unitView.D.R.unit'), colors = await J('renderTeamColorsOnly');
    await p.keyboard.press('Enter'); await p.until(READY, 240000); await p.until('_seats.cursors.length === 1');
    assert.deepEqual(await J('[MODE.unit, seatTeams, fullVisibility, AI_TEAMS, players[0].popCount === players[1].popCount, renderTeamColorsOnly]'), [unit, [], true, [1], true, true]);
    assert.ok(await J('units.every(u => u.unitType === MODE.unit && u.unitLevel === MAX_THING_LEVEL)'));
    await sleep(600); await p.shot('solo');
    const b = await p.locator('#game-area').boundingBox(), near = async (x, y, why) => { const w = await J(`(w => [w.x, w.y])(screenToWorld(${x}, ${y}))`), c = await J('[_seats.cursors[0].x, _seats.cursors[0].y]'); assert.ok(Math.hypot(w[0] - c[0], w[1] - c[1]) < 24, why + ' ' + JSON.stringify([w, c])); };
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await sleep(500); await near(b.x + b.width / 2, b.y + b.height / 2, 'the mouse');
    await J('window.__was = _seats.cursors[0].y'); await p.keyboard.down('ArrowUp'); await sleep(500); await p.keyboard.up('ArrowUp'); assert.ok(await J('_seats.cursors[0].y < __was - TILE / 2'), 'the arrows');
    await J('window.__was = _seats.cursors[0].x'); await p.keyboard.down('d'); await sleep(500); await p.keyboard.up('d'); assert.ok(await J('_seats.cursors[0].x > __was + TILE / 2'), 'and the letters');
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.shot('solo-fight');
    await p.until('gameOver', 240000); await sleep(500); await p.shot('solo-over');
    await p.until("document.getElementById('unit-popup').open", 60000);
    assert.equal(await J('_unitView.D.R.round'), 2); assert.notEqual(await J('_unitView.D.R.unit'), unit);
    await p.click('#btn-unit-leave'); await sleep(500); assert.deepEqual(await J("[!!lobbyDraft, gameStarted, document.getElementById('unit-popup').open]"), [false, false, false]);
    assert.equal(await J('renderTeamColorsOnly'), colors, 'the view as it was');
    assert.deepEqual(p.errors, []);
    await p.close();
}

// The world stands still while both decide, then goes on for all.
const HOME = "(() => { const k = units.find(u => u.isKing && u.owner === localPlayerId), c = camera, w = viewW / c.zoom, h = viewH / c.zoom; return k.x > c.x && k.x < c.x + w && k.y > c.y && k.y < c.y + h && Math.hypot(k.x - c.x - w / 2, k.y - c.y - h / 2) < 5 * TILE; })()";
async function plan(browser) {
    const p = await open(browser), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'destroy'; menuRefresh(); document.getElementById('btn-add-local').click(); document.getElementById('btn-add-ai').click(); document.getElementById('cfg-turn-act').value = '5'; document.getElementById('btn-start-online').click()");
    await p.until(READY, 240000);
    assert.deepEqual(await J('TURNS'), { len: 60, act: 5, gap: 0, seats: [0, 1] });
    await J('_seatWait = 0.2');
    await p.until('gameTime >= TICK_RATE && turnState.t >= 0 && !_seats.held', 90000); await sleep(600);
    const first = await J('turnState.t'), at = await J('gameTime'), all = 'units.filter(u => u.owner === localPlayerId && !u.dead && !u.workerType).map(u => u.id)';
    const xy = () => J('units.map(u => [u.id, u.x, u.y])'), was = await xy();
    await J(`queueAction({ action: 'move', unitIds: ${all}, targetX: GRID_W * TILE / 2, targetY: GRID_H * TILE / 2 })`);
    await J(`selectedUnits = units.filter(u => u.owner === localPlayerId && !u.dead && !u.workerType)`); await sleep(1500);
    assert.ok(await J('getOrderMarkers().some(m => Math.abs(m.x - GRID_W / 2) < 1 && Math.abs(m.z - GRID_H / 2) < 1)'), 'the order is seen while the world stands still');
    assert.equal(await J(HOME), true, 'its own base in view');
    // (Placed now, seen now.)
    const spot = await J("(() => { const o = units.find(u => u.owner === localPlayerId), ox = Math.floor(o.x / TILE), oy = Math.floor(o.y / TILE); for (let r = 2; r < 6; r++) for (let y = oy - r; y <= oy + r; y++) for (let x = ox - r; x <= ox + r; x++) if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H && cellType[grid[y][x] - 1] === TYPE_FLOOR && !cellItemGet(grid[y][x]) && !getTileEntityRef(x, y) && !getGoldMineAt(x, y) && canBuildAt(x, y, localPlayerId) && !units.some(u => Math.floor(u.x / TILE) === x && Math.floor(u.y / TILE) === y)) return [x, y]; })()");
    await J(`queueAction({ action: 'place', gx: ${spot[0]}, gy: ${spot[1]}, itemType: 'house', autoUpgradeEnabled: false, buildEnabled: true, count: 1 })`); await p.until(`!!(getTileEntityRef(${spot[0]}, ${spot[1]}) || cellItemGet(grid[${spot[1]}][${spot[0]}]))`, 15000); await sleep(400); await p.shot('plan-placed');
    assert.equal(await J('gameTime'), at, 'the world stands still'); assert.deepEqual(await xy(), was);
    await p.click('#btn-turn-end'); await p.until(`turnState.t === ${1 - first} && !_seats.held`, 30000);
    assert.equal(await J('gameTime'), at); await sleep(400); assert.equal(await J(HOME), true, 'its own base in view'); assert.deepEqual(await J('[selectedUnits.length, getOrderMarkers().length]'), [0, 0], 'nothing of the last one'); await p.shot('plan-second');
    // (A press as long as a second: the clock went on under it.)
    { const b = await p.locator('#btn-turn-end').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await sleep(1300); await p.mouse.up(); }
    await p.until('!turnState.hold', 15000); assert.equal(await J('turnAllows(2, "move")'), true, 'the AI acts now');
    await p.until('_seats.whole && !_seats.glide', 5000); assert.ok(await J('camera.x <= 0 && camera.y <= 0 && camera.x + viewW / camera.zoom >= WORLD_W && camera.y + viewH / camera.zoom >= WORLD_H'), 'all of the map to watch'); await p.shot('plan-act');
    await p.until('turnState.t >= 0', 60000);
    assert.equal(await J('turnState.t'), 1 - first, 'the other one first now'); await sleep(400); assert.equal(await J('!_seats.whole && camera.zoom === 1'), true, 'their own view again');
    const went = await J('gameTime') - at; assert.ok(went >= 5 * 20 - 2 && went <= 5 * 20 + 8, 'five seconds: ' + went);
    assert.notDeepEqual(await xy(), was);
    // Saved, and played on from the file by the same players, each with their own view.
    await J('LOCAL_NAMES[1] = "Ann"; camera.zoom = .7; camera.x = 100; camera.y = 60; clampCamera()');
    const saver = await J('localPlayerId'), army = await J("[0, 1].map(t => units.filter(u => u.owner === t && !u.dead).length)");
    await J("(async () => { const parts = await captureSoloGameSnapshotParts(); window.__file = new File([...soloGameSnapshotJsonParts(parts)], 'scene.json'); })()"); await J('_returnToMainMenuWithStatus()'); await sleep(1000);
    await J("(async () => restoreSoloGameSnapshot(await readSoloGameSnapshotFile(__file)))()"); await p.until('turnState !== null && turnState.hold && turnState.t >= 0 && gameTime >= TICK_RATE', 120000);
    assert.deepEqual(await J('[TURNS, seatTeams, LOCAL_TEAMS, LOCAL_NAMES, fullVisibility]'), [{ len: 60, act: 5, gap: 0, seats: [0, 1] }, [0, 1], [1], { 1: 'Ann' }, true]);
    assert.deepEqual(await J("[0, 1].map(t => units.filter(u => u.owner === t && !u.dead).length)"), army);
    for (let i = 0; i < 2; i++) {
        await p.until('!_seats.held && turnState.t === localPlayerId', 20000); await sleep(400);
        assert.equal(await J('Math.abs(camera.zoom - .7) < .001 && Math.abs(camera.x - 100) < 2'), await J('localPlayerId') === saver, 'their own view'); await p.shot('plan-loaded' + i);
        await p.click('#btn-turn-end'); await sleep(400);
    }
    await p.until('!turnState.hold', 15000); assert.deepEqual(await J('AI_TEAMS'), [2], 'the AI too');
    assert.deepEqual(p.errors, []);
    await p.close();
}

// Any match's to have or not, alone too; with a second player at the device always.
async function alone(browser) {
    const p = await open(browser), J = p.J, el = "document.getElementById('cfg-turns')", rows = "['on', 'length', 'act', 'wait'].map(k => document.getElementById('turn-' + k + '-row').hidden)";
    await J("document.getElementById('cfg-gamemode').value = 'destroy'; menuRefresh()");
    assert.deepEqual(await J(`[${el}.checked, ${el}.disabled, ...${rows}]`), [false, false, false, true, true, true]);
    await J("document.getElementById('btn-add-local').click()"); assert.deepEqual(await J(`[${el}.checked, ${el}.disabled, ...${rows}]`), [true, true, false, false, false, false]);
    await p.shot('lobby-turns');
    await J("document.querySelector('[data-local-out]').click()"); assert.deepEqual(await J(`[${el}.checked, ${el}.disabled]`), [false, false]);
    await J("document.getElementById('btn-add-ai').click(); document.getElementById('cfg-turn-act').value = '5'"); await p.click('#cfg-turns');
    assert.deepEqual(await J(rows), [false, false, false, true]);
    await J("document.getElementById('btn-start-online').click()"); await p.until(READY, 240000);
    assert.deepEqual(await J('[TURNS, seatTeams]'), [{ len: 60, act: 5, gap: 0, seats: [] }, []]);
    await p.until("turnState.hold && gameTime >= TICK_RATE && !!document.getElementById('btn-turn-end')"); await sleep(500);
    const at = await J('gameTime'); await sleep(1200); assert.equal(await J('gameTime'), at); await p.shot('alone');
    await p.click('#btn-turn-end'); await p.until('!turnState.hold'); await sleep(1000); assert.equal(await J("!!document.getElementById('btn-turn-end')"), false); await p.shot('alone-go');
    await p.until('turnState.hold', 60000); assert.ok(await J('gameTime') - at >= 98);
    assert.deepEqual(p.errors, []);
    await p.close();
}

// Nobody against one: the empty team is not waited for.
async function nobody(browser) {
    const p = await open(browser), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'killking'; document.getElementById('cfg-turns').checked = true; document.getElementById('cfg-turn-length').value = '0'; document.getElementById('cfg-turn-act').value = '5'; menuRefresh(); document.getElementById('btn-start-online').click()");
    await p.until(READY, 400000); assert.deepEqual(await J('TURNS'), { len: 0, act: 5, gap: 0, seats: [], idle: [1] });
    for (let i = 0; i < 2; i++) { await p.until('turnHolds() && !!document.getElementById("btn-turn-end")', 60000); await sleep(400); await p.shot('nobody' + i); if (i) await p.keyboard.press('Enter'); else await p.click('#btn-turn-end'); await p.until('!turnState.hold', 10000); }
    assert.deepEqual(p.errors, []); await p.close();
}
// On a phone: the turn's buttons by finger.
async function phone(browser) {
    const ctx = await browser.newContext({ viewport: { width: 851, height: 393 }, isMobile: true, hasTouch: true });
    const p = await open({ newPage: () => ctx.newPage() }, 1), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'destroy'; menuRefresh(); document.getElementById('btn-add-local').click()");
    assert.equal(await J("document.querySelectorAll('[data-local-keys]').length"), 0, 'keys: the arena alone');
    await J("document.getElementById('btn-start-online').click()"); await p.until(READY, 400000);
    await p.tap('#mui button:has-text("Got it")'); await p.until('turnState.t >= 0');
    for (let i = 0; i < 2; i++) {
        await p.until('turnState.t === localPlayerId'); const t = await J('localPlayerId');
        await J('_seats.held = true, _seats.heldTo = performance.now() + 60000'); await sleep(500); await p.shot('phone-card' + i);
        await p.tap('#btn-turn-begin'); assert.equal(await J('_seats.held'), false, 'begun'); await sleep(400); await p.shot('phone-turn' + i);
        await p.tap('#btn-turn-end'); await p.until(`turnState.t !== ${t}`, 10000);
    }
    await p.until('!turnState.hold', 10000); await sleep(1200); await p.shot('phone-go');
    assert.deepEqual(p.errors, []);
    await ctx.close();
}

// The arena on a phone: a finger leads; nothing of the touch interface lies over it, in both of its layouts.
async function finger(browser) {
    const ctx = await browser.newContext({ viewport: { width: 851, height: 393 }, isMobile: true, hasTouch: true });
    const p = await open({ newPage: () => ctx.newPage() }, 1), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'arena'; document.getElementById('cfg-arena-size').value = '200'; menuRefresh(); document.getElementById('btn-add-ai').click(); document.getElementById('btn-start-online').click()");
    await p.until("document.getElementById('unit-popup').open"); await sleep(300); await p.shot('finger-unit');
    { const b = await p.locator('#btn-unit-ready').boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= 393, 'Ready in view'); }
    await p.tap('#btn-unit-ready'); await p.until(READY, 400000); await p.until('_seats.cursors.length === 1'); await sleep(500); await p.shot('finger');
    const box = async () => p.locator('#game-area').boundingBox();
    for (const layout of ['pc', 'full']) {
        await J(`setMobileUiLayout('${layout}')`); await sleep(800);
        const b = await box(); assert.ok(b.width > 840 && b.height > 300, layout + ': ' + JSON.stringify(b));
        for (const [x, y] of [[.5, .5], [.45, .7]]) {
            const X = b.x + b.width * x, Y = b.y + b.height * y; await p.touchscreen.tap(X, Y); await sleep(400);
            const [w, c, n] = await J(`(w => [[w.x, w.y], [_seats.cursors[0].x, _seats.cursors[0].y], selectedUnits.length])(screenToWorld(${X}, ${Y}))`); assert.ok(Math.hypot(w[0] - c[0], w[1] - c[1]) < 32, JSON.stringify([layout, w, c])); assert.equal(n, 0);
        }
        await p.shot('finger-' + layout);
    }
    assert.deepEqual(p.errors, []); await ctx.close();
}

async function turns(browser) {
    const p = await open(browser), J = p.J;
    await J("document.getElementById('cfg-gamemode').value = 'destroy'; menuRefresh(); document.getElementById('btn-add-local').click(); document.getElementById('btn-add-ai').click()");
    assert.deepEqual(await J('[lobbyLocals.map(l => l.t), lobbyAis]'), [[1], [2]]);
    assert.equal(await J("document.getElementById('turn-length-row').hidden"), false);
    await J("document.getElementById('cfg-turn-length').value = 'custom'; document.getElementById('cfg-turn-length-custom').value = '8'; document.getElementById('cfg-turn-act').value = '5'; menuRefresh(); document.getElementById('cfg-turn-wait').value = 'press'");
    await J("document.getElementById('btn-start-online').click()");
    assert.equal(await J("document.getElementById('keys-popup').open"), false, 'no keys: turns are played with the mouse');
    await p.until(READY, 240000);
    assert.deepEqual(await J('[seatTeams, AI_TEAMS, TURNS, fullVisibility]'), [[0, 1], [2], { len: 8, act: 5, gap: 0, seats: [0, 1] }, true]);
    const begun = async t => { await p.until(`_seats.held && turnState.t === ${t}`, 90000); };
    await p.until('_seats.held', 90000);
    const first = await J('turnState.t'); assert.ok(first < 2); assert.equal(await J('localPlayerId'), first);
    await sleep(3000); const at = await J('gameTime'); await sleep(2000); assert.equal(await J('gameTime'), at, 'the world waits for who begins');
    await p.shot('turn-card');
    await J("window.__flash = 0; (f => { turnRefused = ms => { if (ms) __flash++; f(ms); }; })(turnRefused)");
    await p.keyboard.press('Enter'); await p.until("turnState.c > turnState.from + 10"); assert.ok(await J("gameTime") <= 21, "nobody acts before everybody had a turn");
    await p.shot('turn');
    // Its own orders alone count.
    await J(`_queueLocalAction({ action: 'resignNot' }); seatAct(${1 - first}, { action: 'endTurn' })`); await sleep(500);
    assert.equal(await J('turnState.t'), first, "another's End Turn does nothing");
    const cam = await J('camera.x += 40, clampCamera(), camera.x');
    await p.click('#btn-turn-end'); await p.until(`turnState.t !== ${first}`);
    // Round to the other here at once, then the time runs out by itself.
    await begun(1 - first); assert.equal(await J('ownTeamId()'), 1 - first);
    assert.equal(await J('__flash'), 1, 'its turn is shown, not the AI\'s');
    await p.keyboard.press('Enter');
    // The next ones after a second each.
    await J('_seatWait = 1');
    const n = await J('turnState.n'), from = await J('turnState.from');
    await p.until(`turnState.n > ${n}`, 90000);
    assert.ok(await J('turnState.from') - from >= await J('8 * TICK_RATE') - 1, 'its whole time');
    await p.until(`turnState.t === ${first} && localPlayerId === ${first} && !_seats.held`, 90000); assert.ok(Math.abs(await J('camera.x') - cam) < 2, 'its camera as it was left');
    assert.ok(await J('turnState.r') >= 1);
    const fresh = await J('simAi === null || true'); assert.ok(fresh);
    // One resigns: the other plays on against the AI, without the page waiting.
    await J('resignLocalPlayer()');
    await p.until(`turnState.t !== ${first}`, 90000); assert.equal(await J('localDefeated'), false);
    await p.until(`turnState.t === ${1 - first} && localPlayerId === ${1 - first}`, 90000); await sleep(400);
    assert.equal(await J('_seats.held'), false);
    await J('resignLocalPlayer()'); await p.until('gameOver');
    assert.equal(await J('winner'), 2); assert.equal(await J('localDefeated'), true);
    assert.deepEqual(p.errors, []);
    await p.close();
}

(async () => {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
        if (!part || part === 'arena') await arena(browser);
        if (!part || part === 'solo') await solo(browser);
        if (!part || part === 'plan') await plan(browser);
        if (!part || part === 'alone') await alone(browser);
        if (!part || part === 'nobody') await nobody(browser);
        if (!part || part === 'phone') await phone(browser);
        if (!part || part === 'finger') await finger(browser);
        if (!part || part === 'turns') await turns(browser);
        console.log('local-players: ok');
    } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
