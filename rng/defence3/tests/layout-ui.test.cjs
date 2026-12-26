'use strict';
// The layout in a real match in Edge (tests/edge-cdp.cjs; skipped without Edge; EDGE=path: another Chromium):
// - on a PC (PART=pc): a panel's edge or a tile dragged stays so; the locks in the top bar (panels; the bar's tiles) stop that, say so with
//   Ctrl held over it or an edge, and is kept over a reload;
// - on a phone (PART=touch): the desktop's panels at their places over the game view; tap a tile: its
//   menu and its building; held: all of it; a finger places where it is; edges and tiles are dragged, not while
//   locked; an edge at the side of the screen puts its panel away; the tools' hints; upright is covered; the full map.
//   node tests/layout-ui.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { launch } = require('./edge-cdp.cjs');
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

async function open(touch, width, height) {
    const b = await launch(`http://127.0.0.1:${server.address().port}/index.html?mobile=${touch ? 1 : 0}&simauto=0`, { width, height });
    if (!b) return null;
    if (touch) {
        await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
        await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    }
    const J = b.J = async e => JSON.parse(await b.ev(`JSON.stringify(${e})`) || 'null');
    b.at = async sel => { const p = await J(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector(${JSON.stringify(sel)}))`); assert.ok(p, 'shown: ' + sel); return p; };
    for (let i = 0; i < 300 && !(await b.ev(`typeof startSoloGame === 'function' && typeof readConfigFromMenu === 'function'${touch ? " && typeof mobileUiOn === 'function' && mobileUiOn()" : ''}`).catch(() => false)); i++) await sleep(100);
    await sleep(500);
    await b.ev("(() => { localStorage.setItem('defence3.touchTip', '1'); document.getElementById('cfg-mapsize').value = '32'; document.getElementById('cfg-max-pop').value = '1024'; startSoloGame(); })()");
    const ready = "!!gameStarted && currentTick > 30 && !matchInitializationBlocksInput() && !((o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay')))";
    for (let i = 0; i < 1200 && !(await b.ev(ready)); i++) await sleep(250);
    assert.ok(await b.ev(ready), 'match input released');
    await sleep(1200);
    return b;
}
const width = k => `Math.round(document.getElementById('${k}-panel').offsetWidth)`;

async function pc() {
    const b = await open(false, 1366, 768);
    if (!b) return false;
    try {
        const { J, at } = b;
        const drag = async (p, q) => {
            const m = (type, x, y, buttons) => b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
            await m('mouseMoved', ...p, 0); await m('mousePressed', ...p, 1);
            for (let i = 1; i <= 8; i++) await m('mouseMoved', p[0] + (q[0] - p[0]) * i / 8, p[1] + (q[1] - p[1]) * i / 8, 1);
            await m('mouseReleased', ...q, 0); await sleep(200);
        };
        const edge = async dx => { const p = await at('.panel-resizer-left'); await drag(p, [p[0] + dx, p[1]]); };
        const stored = k => J(`localStorage.getItem('defence3.${k}')`);
        const w0 = await J(width('left'));
        await edge(60); assert.deepEqual([await J('layoutLocked'), await J(width('left')), await stored('panelSizes')], [false, w0 + 60, JSON.stringify({ left: w0 + 60 })], 'unlocked at first: the edge dragged, kept');
        await edge(-40); assert.equal(await J(width('left')), w0 + 20);

        // Tiles: the bottom bar's and the research menu's.
        const cells = () => J('[...bb.cell].sort((a, b) => a[0] < b[0] ? -1 : 1)');
        const tile = async (k, c) => { const id = await J(`bb.order[${k}]`), p = await at(`.bb-thing[data-id="${id}"]`), q = await at(`.bb-thing[data-id="${await J(`bb.order[${c}]`)}"]`); await drag(p, q); return id; };
        const c0 = await cells();
        await tile(2, 9); const c1 = await cells(); assert.notDeepEqual(c1, c0, 'a tile dragged'); assert.ok(await stored('bottomBarLayout'));
        assert.equal(await J('bb.menu'), null, 'a drag opens no menu');
        // (The popup's grid, shown without the lab that opens it.)
        await b.ev("(() => { renderResearchPopupContent = () => { }; document.getElementById('research-popup').classList.remove('hidden'); document.getElementById('research-popup-static').hidden = false; })()"); await sleep(600);
        const R = '#research-popup-static .info-research-thing-btn', shown = await J(`document.querySelectorAll('${R}').length`);
        assert.ok(shown > 5, 'the research tiles are shown');
        const place = () => J(`[...document.querySelectorAll('${R}')].map(e => (r => [Math.round(r.x), Math.round(r.y)])(e.getBoundingClientRect()))`);
        const p0 = await place(), pt = k => [p0[k][0] + 15, p0[k][1] + 15];
        await drag(pt(0), pt(3));
        const p1 = await place(); assert.deepEqual([p1[0], p1[3]], [p0[3], p0[0]], 'the two swapped');
        await b.ev('setResearchPopupOpen(false)');

        // The top bar's switches: icons, on or off in their look and hover text.
        const sw = () => J("(b => [b.getAttribute('aria-pressed'), /ON:/.test(hoverTextOf(b)), b.offsetWidth < 40])(document.getElementById('btn-default-build'))"), s0 = await sw();
        assert.ok(s0[2], 'an icon'); assert.equal(s0[0], String(s0[1]));
        { const p = await at('#btn-default-build'); await drag(p, p); const s1 = await sw(); assert.deepEqual([s1[0] !== s0[0], s1[1] !== s0[1]], [true, true], 'pressed: the other way'); await drag(p, p); assert.deepEqual(await sw(), s0); }
        // The lock.
        const press = async sel => { const p = await at(sel); await drag(p, p); }, lock = async sel => { await press('#btn-locks'); await press(sel); await press('#btn-locks'); assert.equal(await J("document.getElementById('locks-menu').hidden"), true, 'the list closed'); };
        await lock('#btn-layout-lock'); assert.deepEqual([await J('layoutLocked'), await stored('layoutLocked')], [true, '1'], 'locked, and remembered');
        await edge(40); assert.equal(await J(width('left')), w0 + 20, 'locked: the edge stays');
        await tile(2, 9); const c2 = await cells(); assert.notDeepEqual(c2, c1, 'the tiles have their own lock');
        await lock('#btn-tiles-lock'); assert.deepEqual([await J('tilesLocked'), await stored('tilesLocked')], [true, '1'], 'the tiles locked, and remembered');
        await tile(2, 9); assert.deepEqual(await cells(), c2, 'locked: no tile moves');
        assert.match(await J("document.getElementById('ui-notice').textContent"), /locked/i, 'and it says so');
        await b.ev('closeBottomBarMenus()');
        for (const sel of ['#btn-locks', '.panel-resizer-left']) {
            const p = await at(sel); await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] });
            await b.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 }); await sleep(250);
            assert.match(await J("(hoverTextElement && hoverTextElement.textContent) || ''"), /panels locked, bottom bar locked|Layout locked.*unlock/, 'Ctrl held over ' + sel);
            await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); await sleep(100);
        }
        await b.ev('layoutLocked = false; initLayoutEdit(); 0'); assert.equal(await J('layoutLocked'), true, 'locked after a reload too');
        await b.ev('setTilesLocked(false)'); await tile(2, 9); assert.notDeepEqual(await cells(), c2, 'the tiles unlocked again');
        await b.ev('setLayoutLocked(true)');
        await b.ev("document.getElementById('btn-layout-default').click()"); await sleep(100);
        assert.equal(await J(width('left')), w0, 'the default layout');
        await b.ev('setLayoutLocked(false)'); await edge(30); assert.equal(await J(width('left')), w0 + 30, 'unlocked again');
        assert.deepEqual(b.errors, [], 'no page errors');
        console.log(`PASS: layout-ui, PC (${shown} research tiles)`);
    } finally { await b.close(); }
    return true;
}

async function phone() {
    const b = await open(true, 844, 390);
    if (!b) return false;
    try {
        const { J, at } = b;
        const touch = (type, pts) => b.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 0 })) });
        const tap = async (p, ms = 0) => { await touch('touchStart', [p]); if (ms) await sleep(ms); await touch('touchEnd', []); await sleep(400); };
        const drag = async (p, q) => { await touch('touchStart', [p]); for (let i = 1; i <= 8; i++) await touch('touchMove', [[p[0] + (q[0] - p[0]) * i / 8, p[1] + (q[1] - p[1]) * i / 8]]); await touch('touchEnd', []); await sleep(400); };
        const press = async sel => tap(await at(sel)), rest = async on => { if (await J("document.getElementById('mui-hud-more').hidden") === on) await press('#btn-hud-more'); }, lock = async sel => { await rest(true); await press('#btn-locks'); await press(sel); await press('#btn-locks'); await rest(false); };
        const rects = () => J("Object.fromEntries(['hud', 'left-panel', 'right-panel', 'bottom-bar', 'game-area', 'minimapCanvas', 'left-footer', 'build-bar'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }]; }))");
        const close = (a, b, what) => assert.ok(Math.abs(a - b) <= 14, `${what}: ${a} ${b}`); // (The grip is a little beside the edge.)
        const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 3, `${what}: ${a} ${b}`);

        // On its side: the view is all under the top bar; over it every part where a PC has it.
        let r = await rects(), g = r['game-area'];
        near(r.hud.t, 0, 'top bar'); near(g.l, 0, 'the view'); near(g.r, 844, 'the view'); near(g.t, r.hud.b, 'the view'); near(g.b, 390, 'the view');
        near(r['left-panel'].l, 0, 'left'); assert.ok(r['left-panel'].t > g.t + 100, 'left, only its map and resources'); near(r['left-panel'].b, 390, 'left, at the bottom');
        assert.equal(r['right-panel'].r, 0, 'right: nothing is selected');
        near(r['bottom-bar'].l, r['left-panel'].r, 'the tiles between them'); near(r['bottom-bar'].r, 844, 'the tiles to the edge'); near(r['bottom-bar'].b, 390, 'bottom');
        near(r['left-footer'].b, 390, 'the resources at the bottom'); assert.ok(r.minimapCanvas.b <= r['left-footer'].t, 'the map over them');
        assert.ok(r['bottom-bar'].t - g.t > 390 * 0.65 && r['bottom-bar'].r - r['bottom-bar'].l > 844 * 0.75, 'the game has the most room: ' + JSON.stringify(r));
        const shown = () => J("['left-panel', 'right-panel', 'bottom-bar', 'hud'].filter(id => document.getElementById(id).offsetWidth)"), ALL = ['left-panel', 'right-panel', 'bottom-bar', 'hud'];
        assert.deepEqual(await shown(), ALL.filter(id => id !== 'right-panel'), 'the panels at first');
        await press('[data-mui="units"]'); r = await rects(); assert.deepEqual(await shown(), ALL, 'Units: the right one too');
        near(r['right-panel'].r, 844, 'right'); near(r['right-panel'].t, g.t, 'right, all the height'); near(r['right-panel'].b, 390, 'right, all the height'); near(r['bottom-bar'].r, r['right-panel'].l, 'the tiles between them');
        await press('[data-mui="units"]'); assert.deepEqual(await shown(), ALL.filter(id => id !== 'right-panel'), 'and away');
        await press('[data-mui="units"]'); await rest(true); await at('#view-mode-toggle'); { const p = await at('#btn-resign'); assert.equal(await J(`document.elementFromPoint(${p}).closest('button').id`), 'btn-resign', 'over the right panel'); } await press('[data-mui="units"]'); await rest(true); await tap([300, 150]); assert.equal(await J("document.getElementById('mui-hud-more').hidden"), true, 'the rest of the top bar: a tap beside it closes it');
        assert.deepEqual(await J('bb.order'), await J('_bbDefaultIds()'), 'the tiles row by row');
        const base = await J("(() => { const s = collectorSpawners.find(s => s.owner === localPlayerId); return (s.y - camera.y) * camera.zoom; })()");
        assert.ok(base > 0 && base < r['bottom-bar'].t - g.t, 'the base is seen at the start: ' + base);
        assert.deepEqual(await J("[...document.querySelectorAll('#hud button')].filter(e => e.offsetWidth && e.getBoundingClientRect().right > innerWidth).map(e => e.id)"), [], 'the top bar fits');
        const inside = async () => { await b.ev("(() => { boxSelectionApply(units.filter(u => u.owner === localPlayerId && !u.dead), [], null, 0, false); updateInfoPanel(); _muiTick(); })()"); await sleep(500); const v = await J("(() => { const r = document.getElementById('mui-hud-tools').getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom }; })()");
            assert.deepEqual(await J(`[...document.querySelectorAll('#mui .mui-btn')].filter(e => e.offsetWidth).filter(e => { const r = e.getBoundingClientRect(); return r.left < ${v.l - 1} || r.right > ${v.r + 1} || r.bottom > ${v.b + 1} || r.width < 28; }).map(e => e.dataset.mui)`), [], 'the touch buttons keep to the view'); };
        await inside(); await press('[data-mui="clear"]');

        // Tiles.
        const seen = async id => { await b.ev(`document.querySelector('.bb-thing[data-id="${id}"]').scrollIntoView({ block: 'nearest' })`); await sleep(150); return `.bb-thing[data-id="${id}"]`; };
        await press(await seen('building:pistol'));
        assert.deepEqual(await J('[bb.menu && bb.menu.id, selectedBuildItem]'), ['building:pistol', 'pistol'], 'a tap: its menu and its building');
        assert.ok(await J("document.getElementById('bb-menu-host').offsetWidth") > 100, 'its menu shown');
        await b.ev("(() => { window.__orders = []; const q = queueAction; queueAction = a => { __orders.push(a.action === 'place' ? a.gx + ',' + a.gy : a.action); return q(a); }; _muiFling = null; camera.zoom = 1; const s = collectorSpawners.find(s => s.owner === localPlayerId); _muiCenter(s.x, s.y); })()"); await sleep(200);
        const spot = await J(`(() => { for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) { const X = (gx * TILE + 16 - camera.x) * camera.zoom, Y = (gy * TILE + 16 - camera.y) * camera.zoom; if (X > 230 && X < 600 && Y > 50 && Y < ${r['bottom-bar'].t - g.t - 80} && canBuildAt(gx, gy, localPlayerId, 'pistol')) return [${g.l} + X, ${g.t} + Y, gx + ',' + gy]; } return null; })()`);
        assert.ok(spot, 'a free tile in view');
        await tap(spot.slice(0, 2));
        assert.deepEqual(await J('__orders.splice(0)'), [spot[2]], 'placed under the finger');
        await press('[data-mui="done"]'); assert.deepEqual(await J('[bb.menu, selectedBuildItem]'), [null, null], 'Done');
        await tap(await at(await seen('unit:king')), 600);
        assert.deepEqual(await J('[selectedUnits.map(u => u.unitType), bb.menu]'), [['king'], null], 'held: all of it selected');

        // A tile and the edges dragged by a finger; locked: not.
        await b.ev("document.querySelector('.bb-things-wrap').scrollTop = 0"); await sleep(200);
        const cell = "bb.cell.get('building:pistol')", c0 = await J(cell), e = await at('.bb-thing[data-id="building:pistol"]'), free = await at('.bb-thing[data-id="building:barrack_fast"]');
        await lock('#btn-layout-lock'); assert.equal(await J('layoutLocked'), true, 'locked by a tap');
        const sideways = async () => { const x = [e[0] + (free[0] > e[0] ? 30 : -30), e[1]]; await touch('touchStart', [e]); for (const q of [[(e[0] + x[0]) / 2, e[1]], x, [free[0], (e[1] + free[1]) / 2], free, free]) { await touch('touchMove', [q]); await sleep(40); } await touch('touchEnd', []); await sleep(400); };
        assert.equal(await J('tilesLocked'), true, 'the tiles locked at first'); await sideways(); assert.equal(await J(cell), c0, 'locked: the tile stays');
        assert.equal(await J("getComputedStyle(document.querySelector('.panel-resizer-left')).display"), 'none', 'no edges to drag');
        await b.ev('bb.menu && closeBottomBarMenus(); selectedBuildItem = null'); await lock('#btn-layout-lock');
        await lock('#btn-tiles-lock'); assert.deepEqual([await J('tilesLocked'), await J('layoutLocked')], [false, false], 'the tiles unlocked by a tap');
        await sideways(); assert.notEqual(await J(cell), c0, 'a tile dragged');
        // (A bar with more rows than it shows: up and down too, and after a hold.)
        assert.equal(await J("document.body.classList.contains('mui-bar-long')"), true, 'a bar that scrolls');
        for (const hold of [0, 600]) {
            const [id, to] = await J("(() => { const id = bb.order.find(i => bb.cell.get(i) < bb.cols), c = bb.cell.get(id) + bb.cols; return [id, bb.order.find(i => bb.cell.get(i) === c)]; })()");
            const c = await J(`bb.cell.get('${id}')`), p = await at(`.bb-thing[data-id="${id}"]`), t = await at(`.bb-thing[data-id="${to}"]`), sel = await J('selectedUnits.length');
            await touch('touchStart', [p]); await sleep(hold); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[p[0], p[1] + (t[1] - p[1]) * i / 8]]); await sleep(30); } await touch('touchEnd', []); await sleep(400);
            assert.deepEqual([await J(`bb.cell.get('${id}')`), await J(`bb.cell.get('${to}')`), await J('selectedUnits.length'), await J('bb.menu')], [c + await J('bb.cols'), c, sel, null], `dragged down after ${hold} ms`);
        }
        await tap(await at(await seen('unit:king')), 600); assert.deepEqual(await J('selectedUnits.map(u => u.unitType)'), ['king'], 'unlocked, held: still all of it');
        await b.ev("document.querySelector('.bb-things-wrap').scrollTop = 0"); await lock('#btn-tiles-lock');
        await b.ev("(() => { boxSelectionApply(units.filter(u => u.owner === localPlayerId && !u.dead), [], null, 0, false); updateInfoPanel(); _muiTick(); })()"); await sleep(400);
        const by = async (sel, dx, dy) => { const p = await at(sel); await drag(p, [p[0] + dx, p[1] + dy]); return rects(); };
        r = await rects();
        let q = await by('.panel-resizer-left', 30, 0); near(q['left-panel'].r, r['left-panel'].r + 30, 'the left panel wider'); near(q['bottom-bar'].l, q['left-panel'].r, 'the bar beside it');
        q = await by('.panel-resizer-right', -40, 0); near(q['right-panel'].l, r['right-panel'].l - 40, 'the right panel wider');
        const top = q['bottom-bar'].t; q = await by('.panel-resizer-bottom', 0, 35); near(q['bottom-bar'].t, top + 35, 'the bar lower'); near(q['bottom-bar'].b, 390, 'at the bottom');
        await b.ev("document.getElementById('btn-layout-default').click()"); await sleep(500); q = await rects();
        for (const id of ['left-panel', 'right-panel', 'bottom-bar']) assert.deepEqual(q[id], r[id], 'the default layout: ' + id);
        // An edge dragged to the side of the screen: its panel put away; from there back.
        await b.ev("_muiGroup(1, true); _muiTick()"); await press('[data-mui="clear"]'); await press('[data-mui="units"]');
        const mid = sel => at(sel), to = async (sel, x, y) => { const p = await mid(sel); await drag(p, [x ?? p[0], y ?? p[1]]); return rects(); };
        q = await to('.panel-resizer-right', 840); near(q['right-panel'].l, 844, 'put away'); near(q['bottom-bar'].r, 844, 'the tiles to the edge');
        await press('.mui-group[data-group="1"]'); assert.ok(await J('selectedUnits.length') > 0, 'the control group at the edge');
        q = await to('.panel-resizer-left', 4); near(q['bottom-bar'].l, 0, 'the left one too'); await at('#mui-top');
        q = await to('.panel-resizer-bottom', null, 386); near(q['bottom-bar'].t, 390, 'the tiles too');
        assert.deepEqual(await J("JSON.parse(localStorage.getItem('defence3.touchFold2'))"), { right: true, left: true, bottom: true });
        q = await to('.panel-resizer-right', 640); close(q['right-panel'].l, 640, 'and back, at the finger');
        q = await to('.panel-resizer-left', 160); close(q['left-panel'].r, 160, 'back');
        q = await to('.panel-resizer-bottom', null, 300); close(q['bottom-bar'].t, 300, 'back');
        await b.ev("document.getElementById('btn-layout-default').click()"); await sleep(400); assert.deepEqual((await rects())['right-panel'], r['right-panel'], 'the default layout');
        // A top bar button held: says what it does, only that.
        await rest(true);
        await tap(await at('#btn-locks'), 700); assert.match(await J("document.getElementById('mui-toast').textContent"), /panels unlocked, bottom bar locked/); assert.equal(await J("document.getElementById('locks-menu').hidden"), true, 'held: not pressed');
        await press('#btn-locks'); assert.deepEqual(await J("[...document.querySelectorAll('#locks-menu .lock-state')].map(e => e.textContent.slice(3))"), ['Unlocked', 'Locked'], 'the locks and their states');
        assert.ok(await J("(r => r.top >= document.getElementById('btn-locks').getBoundingClientRect().bottom && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)(document.getElementById('locks-menu').getBoundingClientRect())"), 'under the button, on the screen');
        if (process.env.SHOT) { const s = await b.send('Page.captureScreenshot', {}); fs.writeFileSync(process.env.SHOT, Buffer.from(s.result.data, 'base64')); }
        await tap([400, 150]); assert.equal(await J("document.getElementById('locks-menu').hidden"), true, 'a tap beside it closes it');
        // The tools: what the one that is on waits for; the less used ones under More.
        const hint = () => J("(e => e.hidden ? '' : e.textContent)(document.getElementById('mui-hint'))");
        await inside(); assert.equal(await hint(), '');
        await press('[data-mui="attack"]'); assert.match(await hint(), /^Attack: tap/); await press('[data-mui="attack"]'); assert.equal(await hint(), '');
        assert.equal(await J("document.querySelector('[data-mui=points]').offsetWidth"), 0); await press('[data-mui="more"]');
        await press('[data-mui="points"]'); assert.match(await hint(), /^Spread:/); await press('[data-mui="points"]'); await press('[data-mui="more"]');
        // A smaller phone: its buttons fit too.
        const fits = () => J("[...document.querySelectorAll('#hud button')].filter(e => e.offsetWidth && e.getBoundingClientRect().right > innerWidth).map(e => e.id)");
        await b.send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: true }); await sleep(800); await inside();
        assert.deepEqual(await fits(), [], 'the top bar fits a small phone');

        // Upright: covered until it is turned.
        const covered = () => J("!document.getElementById('mui-turn').hidden");
        assert.equal(await covered(), false);
        await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await sleep(800);
        assert.equal(await covered(), true, 'upright: to be turned');
        await b.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true }); await sleep(800); assert.equal(await covered(), false, 'turned');

        // The full map, and back.
        await b.ev("setMobileUiLayout('full')"); await sleep(400);
        r = await rects(); assert.deepEqual(r['game-area'], { l: 0, t: 0, r: 844, b: 390 }, 'the full map');
        await b.ev("setMobileUiLayout('pc')"); await sleep(600);
        near((await rects())['left-panel'].r, (await rects())['bottom-bar'].l, 'like on a PC again');
        assert.deepEqual(b.errors, [], 'no page errors');
        console.log('PASS: layout-ui, touch');
    } finally { await b.close(); }
    return true;
}

(async () => {
    try {
        await new Promise(r => server.listen(0, '127.0.0.1', r));
        const part = process.env.PART;
        const ran = (part === 'touch' || await pc()) && (part === 'pc' || await phone());
        if (!ran) console.log('layout-ui: skipped (no Edge)');
    } catch (err) { console.error('FAIL: layout-ui\n' + (err && err.stack || err)); process.exitCode = 1; } finally { server.close(); }
})();
