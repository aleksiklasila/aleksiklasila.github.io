'use strict';
// The touch interface's full map layout (src/audio_visual/mobile_ui.js; like on a PC: tests/layout-ui.test.cjs) in a real match in Edge (tests/edge-cdp.cjs; skipped without Edge;
// EDGE=path: another Chromium), a phone's screen with real touches over the debugging protocol:
// - the game view fills the screen; the desktop's panels are borrowed, and back in their places when it is turned off;
// - tap: select, then order; points: each tap adds one; a tap that closes a list orders nothing;
// - one finger drags the camera, or places while building; two fingers never place; Move never places;
// - a queue by its slider and by the number pad; Half; Undo;
// - random touches (FUZZ=seconds, default 20): no exception, and nothing left pressed, dragging or placing.
// Orders are read as the page queues them, not from what the simulation makes of them.
//   node tests/touch-ui.test.cjs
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
const W = 844, H = 390, FUZZ = Number(process.env.FUZZ || 20) * 1000;

// Random touches from inside the page (thousands, no round trip each): taps, holds, drags, two fingers, on the buttons
// there are and on the field.
async function fuzz(ms, seed) {
    const out = { n: 0, bad: [] }, T = new Map(), W = innerWidth, H = innerHeight;
    const errors = [], onError = e => errors.push(e.message);
    addEventListener('error', onError);
    window.confirm = () => false;
    const R = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, I = n => Math.floor(R() * n), nap = t => new Promise(r => setTimeout(r, t));
    const skip = /btn-(resign|export-snapshot|fullscreen|help|view)|jukebox|mui-full/;
    const touch = (id, type, x, y) => {
        let t = T.get(id);
        if (type === 'down') T.set(id, t = { el: document.elementFromPoint(x, y) || document.body });
        if (!t) return;
        t.x = x; t.y = y;
        const el = t.el.isConnected ? t.el : document.body, up = type === 'up' || type === 'cancel';
        el.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: id + 10, pointerType: 'touch', clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: up ? 0 : 1 }));
        const mk = (i, q) => new Touch({ identifier: i, target: q.el, clientX: q.x, clientY: q.y }), changed = [mk(id, t)];
        if (up) T.delete(id);
        t.el.dispatchEvent(new TouchEvent({ down: 'touchstart', move: 'touchmove', up: 'touchend', cancel: 'touchcancel' }[type], { bubbles: true, cancelable: true, changedTouches: changed, touches: [...T].map(([i, q]) => mk(i, q)) }));
    };
    const point = () => {
        if (R() < 0.6) {
            const kinds = new Map();
            for (const e of document.querySelectorAll('#mui button, #mui-over button, #mui .count-control, #minimapCanvas')) {
                const r = e.getBoundingClientRect();
                if (!r.width || r.right <= 0 || r.left >= W || r.top >= H || skip.test(e.id)) continue;
                const k = e.dataset.mui || e.dataset.h || e.className.split(' ')[0] + e.id;
                if (!kinds.has(k)) kinds.set(k, []);
                kinds.get(k).push(r);
            }
            const L = [...kinds.values()];
            if (L.length) { const l = L[I(L.length)], r = l[I(l.length)]; return [Math.min(W - 1, Math.max(1, r.x + r.width / 2)), Math.min(H - 1, Math.max(1, r.y + r.height / 2))]; }
        }
        return [I(W - 2) + 1, I(H - 2) + 1];
    };
    for (const end = performance.now() + ms; performance.now() < end; out.n++) {
        if (R() < 0.3 && !selectedBuildItem) _muiPickBuild(['pistol', 'house', 'barrack_norm'][I(3)]);
        if (R() < 0.05) mui.buildTool = ['paint', 'fill', 'pan'][I(3)];
        const k = I(12), a = point(), b = k < 9 ? [I(W - 2) + 1, I(H - 2) + 1] : point();
        touch(0, 'down', a[0], a[1]);
        if (k < 6) { if (R() < 0.12) await nap(480); touch(0, 'up', a[0], a[1]); }
        else if (k < 9) {
            if (R() < 0.2) await nap(450);
            for (let i = 1; i <= 6; i++) touch(0, 'move', a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6);
            touch(0, R() < 0.1 ? 'cancel' : 'up', b[0], b[1]);
        } else {
            if (R() < 0.3) await nap(120);
            touch(1, 'down', b[0], b[1]);
            for (let i = 1; i <= 5; i++) { touch(0, 'move', a[0] + i * 6, a[1] + i * 4); touch(1, 'move', b[0] - i * 7, b[1] + i * 3); }
            const f = I(2);
            touch(f, 'up', I(W), I(H)); touch(1 - f, 'move', I(W), I(H)); touch(1 - f, 'up', I(W), I(H));
        }
        if (R() < 0.5) await nap(0);
        const v = [];
        if (_muiT.pts.size || _muiT.mode) v.push('touch ' + _muiT.mode + _muiT.pts.size);
        if (mui.panHeld || mui.box === 'held') v.push('held');
        if (isBoxSelecting) v.push('box');
        if (buildPlacementDragActive) v.push('placing');
        if (!mui.els.rect.hidden || !mui.els.ring.hidden) v.push('shown');
        if (!Number.isFinite(camera.x + camera.y + camera.zoom)) v.push('camera');
        if (v.length && out.bad.length < 5) out.bad.push(`${v.join()} at ${out.n}`);
    }
    await nap(50);
    const left = document.querySelectorAll('#mui .down, #mui-over .down').length;
    if (left || mui.slide) out.bad.push('pressed ' + left);
    removeEventListener('error', onError);
    out.errors = [...new Set(errors)];
    return out;
}

(async () => {
    let b;
    try {
        await new Promise(r => server.listen(0, '127.0.0.1', r));
        // (simauto=0: a slow machine's page would otherwise fall behind its simulation, its orders later and later.)
        b = await launch(`http://127.0.0.1:${server.address().port}/index.html`, { width: W, height: H });
        if (!b) { console.log('touch-ui: skipped (no Edge)'); return; }
        // A PC (a mouse) loads none of it: no script, no style, nothing of it to call.
        for (let i = 0; i < 300 && !(await b.ev("document.readyState === 'complete' && typeof startSoloGame === 'function'")); i++) await sleep(100);
        assert.equal(await b.ev("typeof mobileUiOn + performance.getEntriesByType('resource').filter(r => /mobile_ui/.test(r.name)).length + document.querySelectorAll('[href*=mobile_ui], [src*=mobile_ui]').length"), 'undefined00', 'a PC loads nothing of the touch interface');
        await b.ev("localStorage.setItem('defence3.touchLayout', 'full')");
        await b.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/index.html?mobile=1&simauto=0` });
        for (let i = 0; i < 300 && !(await b.ev("typeof mobileUiOn === 'function' && mobileUiOn()").catch(() => false)); i++) await sleep(100);
        assert.ok(!(await b.ev("_simClientScriptUrls().some(u => /mobile_ui/.test(u))")), 'the simulation worker is not given its script');
        const J = async expr => JSON.parse(await b.ev(`JSON.stringify(${expr})`) || 'null');
        await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
        await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
        for (let i = 0; i < 300 && !(await b.ev("typeof startSoloGame === 'function' && typeof readConfigFromMenu === 'function'")); i++) await sleep(100);
        await b.ev(`(() => { try { localStorage.setItem('defence3.touchTip', '1'); } catch {} document.getElementById('cfg-mapsize').value = '32'; document.getElementById('cfg-max-pop').value = '1024'; document.getElementById('cfg-starting-energy').value = '1000000'; readConfigFromMenu(); startSoloGame(); })()`);
        const ready = "!!gameStarted && currentTick > 30 && !matchInitializationBlocksInput() && !((o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay')))";
        for (let i = 0; i < 1200 && !(await b.ev(ready)); i++) await sleep(500);
        assert.ok(await b.ev(ready), 'match input released');
        await sleep(1500);

        const touch = (type, pts) => b.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) });
        const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); await sleep(350); };
        const drag = async (p, q, n = 6) => { await touch('touchStart', [p]); for (let i = 1; i <= n; i++) await touch('touchMove', [[p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]]); await touch('touchEnd', []); await sleep(350); };
        const at = async sel => { const p = await J(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2, r.x, r.width] : null; })(document.querySelector(${JSON.stringify(sel)}))`); assert.ok(p, 'shown: ' + sel); return p; };
        const press = async sel => { const p = await at(sel); await tap(p[0], p[1]); };
        const orders = () => J('__orders.splice(0)');
        await b.ev(`(() => { window.__orders = []; const q = queueAction; queueAction = a => { __orders.push(a.action + (a.action === 'place' ? '@' + a.gx + ',' + a.gy : '')); return q(a); }; })()`);
        // (A clear view of the base, away from the buttons.)
        const base = async () => { await b.ev(`(() => { _muiFling = null; camera.zoom = 1; const s = collectorSpawners.find(s => s.owner === localPlayerId); _muiCenter(s.x, s.y + 20); })()`); await sleep(150); };
        const screen = (x, y) => J(`[(${x} - camera.x) * camera.zoom, (${y} - camera.y) * camera.zoom]`);
        const cam = () => J('[Math.round(camera.x), Math.round(camera.y)]');

        // Layout.
        assert.deepEqual(await J("[mui.on, document.getElementById('game-area').clientWidth, document.getElementById('game-area').clientHeight]"), [true, W, H]);

        // Select, order, points, a list closed by a tap.
        await base();
        const king = "units.find(u => u.owner === localPlayerId && u.unitType === 'king')";
        await press('[data-mui="units"]'); await press('.mui-tile[data-id="unit:king"]');
        assert.deepEqual(await J('[selectedUnits.map(u => u.unitType), mui.sheet]'), [['king'], null], 'a kind picked stays selected');
        const spot = await J(`(() => { const u = ${king}; for (let r = 60; r < 200; r += 8) for (let a = 0; a < 16; a++) { const x = u.x + r * Math.cos(a * Math.PI / 8), y = u.y + r * Math.sin(a * Math.PI / 8), X = (x - camera.x) * camera.zoom, Y = (y - camera.y) * camera.zoom; if (X > 170 && X < ${W - 120} && Y > 60 && Y < ${H - 130} && x > 0 && y > 0 && x < WORLD_W && y < WORLD_H && !mobileInput.ownHit(X, Y)) return [X, Y]; } })()`);
        await tap(...spot);
        assert.deepEqual(await orders(), ['move'], 'a tap on the ground orders');
        await press('[data-mui="points"]'); await tap(spot[0] + 4, spot[1] + 4);
        assert.deepEqual(await orders(), ['orderMany'], 'points add to the last order');
        await press('[data-mui="blds"]'); await tap(780, 120);
        assert.deepEqual([await orders(), await J('mui.sheet')], [[], null], 'a tap that closes a list orders nothing');
        await press('[data-mui="clear"]');

        // The camera; placing; two fingers; Move.
        // (From the middle of the map: the base may stand at its edge, where the camera stops.)
        await b.ev('_muiFling = null; camera.zoom = 1; _muiCenter(WORLD_W / 2, WORLD_H / 2)'); await sleep(150);
        let c = await cam(); await drag([500, 120], [440, 150]); await b.ev('_muiFling = null'); let d = await cam();
        assert.ok(d[0] - c[0] >= 55 && c[1] - d[1] >= 25, `the camera follows a drag: ${c} -> ${d}`);
        await base();
        await press('[data-mui="build"]'); await press('.mui-tile[data-id="building:pistol"]');
        const row = await J(`(() => { for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx + 2 < GRID_W; gx++) { const X = (gx * TILE + 16 - camera.x) * camera.zoom, Y = (gy * TILE + 16 - camera.y) * camera.zoom; if (X > 170 && X + 64 < ${W - 120} && Y > 60 && Y < ${H - 80} && [0, 1, 2].every(i => canBuildAt(gx + i, gy, localPlayerId) && isTileActuallyVisibleToPlayer(localPlayerId, gx + i, gy))) return [X, Y, gx, gy]; } })()`);
        await touch('touchStart', [[row[0], row[1], 1]]); await touch('touchStart', [[row[0], row[1], 1], [row[0] + 80, row[1] + 30, 2]]);
        for (let i = 1; i <= 5; i++) await touch('touchMove', [[row[0] + 6 * i, row[1], 1], [row[0] + 80 + 6 * i, row[1] + 30, 2]]);
        await touch('touchEnd', []); await sleep(200);
        assert.deepEqual(await orders(), [], 'two fingers place nothing');
        await base();
        await drag([row[0], row[1]], [row[0] + 64, row[1]], 8);
        assert.deepEqual(await orders(), [0, 1, 2].map(i => `place@${row[2] + i},${row[3]}`), 'a finger places a row');
        await press('[data-mui="undo"]');
        assert.deepEqual(await orders(), ['setToggleMany'], 'Undo');
        await press('[data-mui="pan"]'); await tap(row[0], row[1] + 40);
        await touch('touchStart', [[row[0], row[1]]]); await sleep(450); await touch('touchMove', [[row[0] + 30, row[1] + 30]]); await touch('touchEnd', []); await sleep(200);
        assert.deepEqual([await orders(), await J('selectedBuildItem')], [[], 'pistol'], 'Move neither places nor lets go of the building');
        await press('[data-mui="done"]');

        // A queue: the slider to its end, the pad's exact number.
        await press('[data-mui="blds"]'); await press('.mui-tile[data-id="building:builder_spawner"]');
        const shown = () => J("document.querySelector('.mui-line output').textContent"), bar = await at('.mui-line .count-control');
        await drag([bar[2] + 20, bar[1]], [bar[2] + bar[3] - 3, bar[1]]);
        assert.deepEqual([await orders(), await shown()], [['spawnCounts'], '10'], 'the slider fills the queue, shown at once');
        await press('.mui-line .count-control'); await press('.mui-pad [data-k="v4"]');
        assert.deepEqual([await orders(), await shown(), await J('mui.els.pad.hidden')], [['spawnCounts'], '4', true], 'the pad sets it');
        await b.ev("boxSelectionApply(units.filter(u => u.owner === localPlayerId), [], null, 0, false)"); await sleep(400);
        const n = await J('selectedUnits.length'); await press('[data-mui="half"]');
        assert.ok(await J('selectedUnits.length') <= n, 'Half');

        // The help window says the touch controls. The selection's panel: a scroll that begins on a button presses nothing,
        // and what kills asks once more.
        assert.deepEqual(await J("[document.querySelector('.help-tab-btn').textContent, getComputedStyle(document.querySelector('.help-keys')).display, document.querySelectorAll('.mui-keys tr').length > 25]"), ['Controls', 'none', true]);
        await b.ev("(() => { window.__send = queueAction; queueAction = a => a.action === 'killUnit' ? void __orders.push('killUnit') : __send(a); boxSelectionApply(units.filter(u => u.owner === localPlayerId), [], null, 0, false); _muiTick(); if (mui.sheet !== 'info') _muiSheet('info'); })()"); await sleep(2500); await orders();
        const kill = async () => { const at = () => J("(() => { const p = document.querySelector('.mui-page[data-page=info]'), e = [...document.querySelectorAll('#info-panel .info-kill-group-btn')].find(e => e.getBoundingClientRect().width); if (!e) return null; const a = p.getBoundingClientRect(); p.scrollTop += e.getBoundingClientRect().top - a.top - a.height / 2; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"); await at(); await sleep(400); return at(); };
        let k = await kill(); assert.ok(k, 'the panel has its buttons');
        await drag(k, [k[0], k[1] - 80]); assert.deepEqual(await orders(), [], 'a scroll presses nothing');
        k = await kill(); await tap(...k); assert.deepEqual(await orders(), [], 'killing asks first');
        await tap(...k); assert.deepEqual(await orders(), ['killUnit'], 'the second tap does it');
        await b.ev("(() => { queueAction = __send; _muiSheet(null); _muiClear(); })()");

        // Random touches.
        const f = await b.ev(`(${fuzz.toString()})(${FUZZ}, ${Number(process.env.SEED) || 7}).then(r => JSON.stringify(r))`).then(JSON.parse);
        assert.deepEqual([f.bad, f.errors], [[], []], 'random touches leave nothing stuck');

        // Off (whatever ?mobile=1 says): the desktop's elements back in their places.
        const home = await J("(() => { _muiWanted = () => false; _muiApply(); return ['minimap-wrap', 'left-footer', 'bb-menu-host', 'build-selected-desc', 'build-multiplier-bar'].map(id => document.getElementById(id).parentElement.id).concat(document.getElementById('hud').parentElement.tagName, document.getElementById('right-panel').parentElement.id, String(document.body.classList.contains('mui'))); })()");
        assert.deepEqual(home, ['left-panel', 'left-panel', 'build-bar', 'build-bar', 'build-bar', 'BODY', 'main-row', 'false']);
        assert.deepEqual(await J("[document.querySelector('.help-tab-btn').textContent, !!document.getElementById('mui-keys'), [...document.querySelectorAll('#help-popup li')].some(l => l.textContent.includes('minimap right-click'))]"), ['Keybinds', false, true], 'the help is the desktop\'s again');
        assert.equal(await b.ev("[mui.timer, mui.off, document.body.classList.contains('mui')].join()"), '0,,false', 'off, no timer and no listener of it is left');
        assert.deepEqual(b.errors, [], 'no page errors');
        console.log(`PASS: touch-ui (${f.n} random touches)`);
    } catch (err) { console.error('FAIL: touch-ui\n' + (err && err.stack || err)); process.exitCode = 1; } finally { if (b) await b.close(); server.close(); }
})();
