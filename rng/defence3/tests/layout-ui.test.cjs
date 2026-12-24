'use strict';
// The layout in a real match in Edge (tests/edge-cdp.cjs; skipped without Edge; EDGE=path: another Chromium):
// - on a PC (PART=pc): a panel's edge or a tile dragged is asked about: Decline puts it back, Allow keeps it, Always
//   allow asks no more, Always decline locks it until the settings say otherwise; leaving the page is Decline;
// - on a phone (PART=touch): the desktop's panels at their places around the game view, upright too; tap a tile: its
//   menu and its building; held: all of it; a finger places where it is; a panel folds; a panel's edge is dragged and
//   asked about; the full map and back.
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
const asks = "(e => !!e && !e.hidden)(document.getElementById('layout-ask'))";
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
        const answer = async a => { const p = await at(`#layout-ask [data-la="${a}"]`); await drag(p, p); };
        const edge = async dx => { const p = await at('.panel-resizer-left'); await drag(p, [p[0] + dx, p[1]]); };
        const stored = k => J(`localStorage.getItem('defence3.${k}')`);
        const w0 = await J(width('left'));
        await edge(60);
        assert.deepEqual([await J(asks), await J(width('left'))], [true, w0 + 60], 'the edge dragged: changed, and asked about');
        await answer('no');
        assert.deepEqual([await J(asks), await J(width('left')), await stored('panelSizes')], [false, w0, '{}'], 'Decline: as it was');
        await edge(60);
        await b.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape' }); await sleep(100);
        assert.deepEqual([await J(asks), await J(width('left'))], [false, w0], 'Esc is Decline');
        await edge(60); await answer('yes'); assert.equal(await J(width('left')), w0 + 60, 'Allow: kept');
        await edge(-20); assert.ok(await J(asks), 'and asked again the next time');
        await b.ev("window.dispatchEvent(new Event('pagehide'))"); assert.equal(await J(width('left')), w0 + 60, 'the page left: Decline');

        // Tiles: the bottom bar's and the research menu's.
        const cells = () => J('[...bb.cell].sort((a, b) => a[0] < b[0] ? -1 : 1)');
        const tile = async (k, c) => { const id = await J(`bb.order[${k}]`), p = await at(`.bb-thing[data-id="${id}"]`), q = await at(`.bb-thing[data-id="${await J(`bb.order[${c}]`)}"]`); await drag(p, q); return id; };
        const c0 = await cells();
        await tile(2, 9); assert.ok(await J(asks), 'a tile dragged: asked about'); assert.notDeepEqual(await cells(), c0);
        await answer('no'); assert.deepEqual(await cells(), c0, 'and put back');
        assert.equal(await J('bb.menu'), null, 'a drag opens no menu');
        // (The popup's grid, shown without the lab that opens it.)
        await b.ev("(() => { renderResearchPopupContent = () => { }; document.getElementById('research-popup').classList.remove('hidden'); document.getElementById('research-popup-static').hidden = false; })()"); await sleep(600);
        const R = '#research-popup-static .info-research-thing-btn', shown = await J(`document.querySelectorAll('${R}').length`);
        assert.ok(shown > 5, 'the research tiles are shown');
        const place = () => J(`[...document.querySelectorAll('${R}')].map(e => (r => [Math.round(r.x), Math.round(r.y)])(e.getBoundingClientRect()))`);
        const p0 = await place(), pt = k => [p0[k][0] + 15, p0[k][1] + 15];
        await drag(pt(0), pt(3));
        assert.ok(await J(asks), 'a research tile dragged: asked about');
        const p1 = await place(); assert.deepEqual([p1[0], p1[3]], [p0[3], p0[0]], 'the two swapped');
        await answer('no'); assert.deepEqual(await place(), p0, 'and put back');
        await b.ev('setResearchPopupOpen(false)');

        await edge(-20); await answer('always'); await edge(-20);
        assert.deepEqual([await J(asks), await J(width('left'))], [false, w0 + 20], 'Always allow: kept, not asked');
        await b.ev("(() => { const s = document.getElementById('setting-layout-changes'); s.value = 'ask'; s.dispatchEvent(new Event('change')); })()");
        await sleep(300); const c1 = await cells(); // (Another width, other columns.)
        await tile(2, 9); assert.notDeepEqual(await cells(), c1); await answer('never');
        assert.deepEqual([await cells(), await stored('layoutChanges')], [c1, 'decline'], 'Always decline: put back, and remembered');
        await tile(2, 9); await edge(40);
        assert.deepEqual([await J(asks), await cells(), await J(width('left'))], [false, c1, w0 + 20], 'locked: nothing moves, nothing asked');
        assert.equal(await J("document.getElementById('setting-layout-changes').value"), 'decline');
        await b.ev("document.getElementById('btn-layout-default').click()"); await sleep(100);
        assert.equal(await J(width('left')), w0, 'the default layout');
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
        const press = async sel => tap(await at(sel));
        const rects = () => J("Object.fromEntries(['hud', 'left-panel', 'right-panel', 'bottom-bar', 'game-area', 'minimapCanvas', 'left-footer'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }]; }))");
        const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 3, `${what}: ${a} ${b}`);

        // On its side: every panel where a PC has it, the whole screen used, nothing beside it.
        let r = await rects(), g = r['game-area'];
        near(r.hud.t, 0, 'top bar'); near(r['left-panel'].l, 0, 'left'); near(r['left-panel'].r, g.l, 'left to the view'); near(g.r, r['right-panel'].l, 'the view to the right');
        near(r['right-panel'].r, 844, 'right'); near(r['bottom-bar'].t, g.b, 'the bar under the view'); near(r['bottom-bar'].b, 390, 'bottom'); near(r['bottom-bar'].l, g.l, 'the bar between the panels');
        assert.ok(g.r - g.l > 844 * 0.5 && g.b - g.t > 390 * 0.6, 'the view is the largest: ' + JSON.stringify(g));
        assert.ok(r.minimapCanvas.b <= r['left-footer'].t && r['left-footer'].b <= 391, 'the map over the resources, at the left bottom');
        assert.deepEqual(await J("[...document.querySelectorAll('#hud button')].filter(e => e.offsetWidth && e.getBoundingClientRect().right > innerWidth).map(e => e.id)"), [], 'the top bar fits');
        const inside = async () => { await b.ev("(() => { boxSelectionApply(units.filter(u => u.owner === localPlayerId && !u.dead), [], null, 0, false); updateInfoPanel(); _muiTick(); })()"); await sleep(500); const v = (await rects())['game-area'];
            assert.deepEqual(await J(`[...document.querySelectorAll('#mui .mui-btn')].filter(e => e.offsetWidth).filter(e => { const r = e.getBoundingClientRect(); return r.left < ${v.l - 1} || r.right > ${v.r + 1} || r.bottom > ${v.b + 1} || r.width < 28; }).map(e => e.dataset.mui)`), [], 'the touch buttons keep to the view'); };
        await inside(); await press('[data-mui="clear"]');

        // Tiles.
        const seen = async id => { await b.ev(`document.querySelector('.bb-thing[data-id="${id}"]').scrollIntoView({ block: 'nearest' })`); await sleep(150); return `.bb-thing[data-id="${id}"]`; };
        await press(await seen('building:pistol'));
        assert.deepEqual(await J('[bb.menu && bb.menu.id, selectedBuildItem]'), ['building:pistol', 'pistol'], 'a tap: its menu and its building');
        await b.ev("(() => { window.__orders = []; const q = queueAction; queueAction = a => { __orders.push(a.action === 'place' ? a.gx + ',' + a.gy : a.action); return q(a); }; _muiFling = null; camera.zoom = 1; const s = collectorSpawners.find(s => s.owner === localPlayerId); _muiCenter(s.x, s.y); })()"); await sleep(200);
        const spot = await J(`(() => { for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) { const X = (gx * TILE + 16 - camera.x) * camera.zoom, Y = (gy * TILE + 16 - camera.y) * camera.zoom; if (X > 40 && X < ${g.r - g.l - 40} && Y > 50 && Y < ${g.b - g.t - 80} && canBuildAt(gx, gy, localPlayerId, 'pistol')) return [${g.l} + X, ${g.t} + Y, gx + ',' + gy]; } return null; })()`);
        assert.ok(spot, 'a free tile in view');
        await tap(spot.slice(0, 2));
        assert.deepEqual(await J('__orders.splice(0)'), [spot[2]], 'placed under the finger');
        await press('[data-mui="done"]'); assert.deepEqual(await J('[bb.menu, selectedBuildItem]'), [null, null], 'Done');
        await tap(await at(await seen('unit:king')), 600);
        assert.deepEqual(await J('[selectedUnits.map(u => u.unitType), bb.menu]'), [['king'], null], 'held: all of it selected');

        // An edge dragged, asked about; a panel folded.
        await b.ev("localStorage.removeItem('defence3.layoutChanges')");
        const w0 = await J(width('left')), e = await at('.panel-resizer-left');
        await drag(e, [e[0] + 40, e[1]]);
        assert.ok(await J(asks) && await J(width('left')) > w0 + 20, 'an edge dragged by a finger: asked about');
        await press('#layout-ask [data-la="no"]'); assert.equal(await J(width('left')), w0, 'Decline');
        const wide = g.r - g.l;
        await press('[data-mui="fold-left"]'); await press('[data-mui="fold-right"]');
        r = await rects(); near(r['game-area'].l, 0, 'folded: the view to the edge'); near(r['game-area'].r, 844, 'folded, right'); assert.ok(r['game-area'].r - r['game-area'].l > wide);
        await at('#mui-top');
        await press('[data-mui="fold-left"]'); await press('[data-mui="fold-right"]');
        near((await rects())['game-area'].l, g.l, 'and back');

        // Upright: left and right under the view, the bar at the bottom.
        await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await sleep(800);
        r = await rects(); g = r['game-area'];
        near(g.l, 0, 'upright: the view'); near(g.r, 390, 'upright: the view'); near(r['left-panel'].t, g.b, 'left under it'); near(r['right-panel'].t, g.b, 'right under it');
        near(r['left-panel'].r, r['right-panel'].l, 'beside each other'); near(r['right-panel'].r, 390, 'to the edge'); near(r['bottom-bar'].b, 844, 'the bar at the bottom');
        assert.ok(g.b - g.t > 844 * 0.35, 'the view is the largest'); await inside();
        await b.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true }); await sleep(800);

        // The full map, and back.
        await b.ev("setMobileUiLayout('full')"); await sleep(400);
        r = await rects(); assert.deepEqual(r['game-area'], { l: 0, t: 0, r: 844, b: 390 }, 'the full map');
        await b.ev("setMobileUiLayout('pc')"); await sleep(600);
        near((await rects())['left-panel'].r, (await rects())['game-area'].l, 'like on a PC again');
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
