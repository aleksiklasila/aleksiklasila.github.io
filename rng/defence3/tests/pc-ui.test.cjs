"use strict";
// The desktop's keys, minimap and popups in a real match in Edge (tests/edge-cdp.cjs; skipped without Edge): Esc closes
// the main menu's popups and one layer at a time in a match, a slider clicked last keeps no key from the game, the
// keys are the game's with Ctrl held too, the minimap is dragged, what is marked hidden is hidden, no text is cut.
// Run: node tests/pc-ui.test.cjs
const assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const { launch } = require('./edge-cdp.cjs');
const root = path.resolve(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
    fs.createReadStream(f).pipe(r);
});
(async () => {
    let b;
    try {
        await new Promise(r => server.listen(0, '127.0.0.1', r));
        b = await launch(`http://127.0.0.1:${server.address().port}/index.html?mobile=0&simauto=0`, { width: 1366, height: 768 });
        if (!b) { console.log('pc-ui: skipped (no Edge)'); return; }
        const J = async e => JSON.parse(await b.ev(`JSON.stringify(${e})`) || 'null');
        const key = async (k, code = '', modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code, modifiers }); await sleep(120); };
        const mouse = (type, x, y, buttons = 1) => b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
        for (let i = 0; i < 300 && !(await b.ev("document.readyState === 'complete' && typeof startSoloGame === 'function' && typeof readConfigFromMenu === 'function'")); i++) await sleep(100);
        await sleep(500);
        for (const [id, open] of [['starting-resources-popup', 'setStartingResourcesPopupOpen(true)'], ['optimization-popup', 'setOptimizationPopupOpen(true)'], ['config-popup', 'setConfigPopupOpen(true)']]) {
            await b.ev(open); await key('Escape', 'Escape');
            assert.ok(await b.ev(`document.getElementById('${id}').classList.contains('hidden')`), 'Esc closes ' + id + ' in the main menu');
        }
        await b.ev("(() => { document.getElementById('cfg-mapsize').value = '32'; document.getElementById('cfg-max-pop').value = '1024'; startSoloGame(); })()");
        const ready = "!!gameStarted && currentTick > 30 && !matchInitializationBlocksInput() && !((o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay')))";
        for (let i = 0; i < 1200 && !(await b.ev(ready)); i++) await sleep(500);
        assert.ok(await b.ev(ready), 'match input released');
        await b.ev("(() => { window.__o = []; const q = queueAction; queueAction = a => { __o.push(a.action); return q(a); }; boxSelectionApply(units.filter(u => u.owner === localPlayerId && !u.dead), [], null, 0, false); })()");
        const orders = () => J('__o.splice(0)');
        assert.ok(await J('selectedUnits.length') > 0);
        await key('c', 'KeyC', 2); assert.deepEqual(await orders(), ['hold'], 'the keys are the game\'s with Ctrl held too');
        await key('c', 'KeyC'); assert.deepEqual(await orders(), ['hold']);
        await key('x', 'KeyX'); assert.deepEqual(await orders(), ['stop']);
        await key('z', 'KeyZ'); await key('Escape', 'Escape');
        assert.deepEqual(await J('[attackMoveMode, selectedUnits.length > 0]'), [false, true], 'Esc ends the attack-move first');
        await key('Escape', 'Escape'); assert.equal(await J('selectedUnits.length'), 0, 'then the selection');
        // A slider clicked last: Space is still the view's, the arrows the camera's.
        const s = await J("(r => [r.x + r.width * .4, r.y + r.height / 2])(document.getElementById('brightness-control').getBoundingClientRect())");
        await mouse('mousePressed', ...s); await mouse('mouseReleased', ...s, 0); await sleep(200);
        const mode = () => J("document.querySelector('#view-mode-toggle .active').textContent"), was = await mode();
        await key(' ', 'Space'); await sleep(300); assert.notEqual(await mode(), was, 'Space after a slider');
        await key(' ', 'Space'); await sleep(300);
        const bright = await J("document.getElementById('brightness').value");
        await key('ArrowRight', 'ArrowRight'); assert.equal(await J("document.getElementById('brightness').value"), bright, 'the arrows are the camera\'s');
        // The minimap, dragged.
        const m = await J("(r => [r.x, r.y, r.width, r.height])(document.getElementById('minimapCanvas').getBoundingClientRect())"), at = (x, y) => [m[0] + m[2] * x, m[1] + m[3] * y], cam = () => J('[Math.round(camera.x), Math.round(camera.y)]');
        await mouse('mousePressed', ...at(.4, .4)); const c0 = await cam(); await mouse('mouseMoved', ...at(.6, .6)); const c1 = await cam(); await mouse('mouseReleased', ...at(.6, .6), 0);
        assert.ok(c1[0] > c0[0] || c1[1] > c0[1], `the minimap is dragged: ${c0} -> ${c1}`);
        await mouse('mouseMoved', ...at(.2, .2), 0); assert.deepEqual(await cam(), c1, 'let go, it stays');
        await b.ev("setStatsMapPopupOpen(true)"); await key('Escape', 'Escape'); assert.ok(await b.ev("document.getElementById('statsmap-popup').classList.contains('hidden')"), 'Esc closes the stats map');
        // Hidden is hidden; the panel's titles whole; the top bar's parts beside each other.
        await b.ev('(() => { selectedUnits = []; selectedEntities = []; updateInfoPanel(); })()'); await sleep(1000);
        assert.deepEqual(await J("[...document.querySelectorAll('#right-panel [hidden]')].filter(e => getComputedStyle(e).display !== 'none' && !e.parentElement.closest('[hidden]')).map(e => e.className)"), []);
        assert.deepEqual(await J("[...document.querySelectorAll('#info-panel .info-title')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)"), []);
        const [z, j] = await J("['ui-zoom-control', 'jukebox-open'].map(i => (r => [r.left, r.right])(document.getElementById(i).getBoundingClientRect()))");
        assert.ok(z[1] <= j[0], `the zoom slider ends before the music button: ${z[1]} ${j[0]}`);
        assert.deepEqual(b.errors, [], 'no page errors');
        console.log('PASS: pc-ui');
    } catch (err) { console.error('FAIL: pc-ui\n' + (err && err.stack || err)); process.exitCode = 1; } finally { if (b) await b.close(); server.close(); }
})();
