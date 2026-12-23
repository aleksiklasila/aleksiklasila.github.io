"use strict";
// The menus in Edge (tests/edge-cdp.cjs; skipped without Edge): numbers typed in the main menu go into their range, an
// edit of the config closed by accident is kept, the help window keeps its size and tabs, the starting resources mark
// what is set; the match's windows close at its end and the result takes no game keys, Play Again starts a solo match
// anew, the large mouse cursor, and huge numbers (research 60, level 40) written short.
// Run: node tests/menus-ui.test.cjs   (SKIP_PREWARM=1: without the loading's model views, for a machine without a GPU)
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
    const step = s => { if (process.env.VERBOSE) console.log('  ' + s); };
    try {
        await new Promise(r => server.listen(0, '127.0.0.1', r));
        b = await launch(`http://127.0.0.1:${server.address().port}/index.html?mobile=0&simauto=0`, { width: 1366, height: 768 });
        if (!b) { console.log('menus-ui: skipped (no Edge)'); return; }
        const J = async e => JSON.parse(await b.ev(`JSON.stringify(${e})`) || 'null');
        const key = async (k, code = '', modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code, modifiers }); await sleep(150); };
        const until = async (e, what, n = 240) => { for (let i = 0; i < n; i++) { if (await b.ev(`!!(${e})`)) return; await sleep(250); } assert.fail('waited for ' + what); };
        for (let i = 0; i < 300 && !(await b.ev("document.readyState === 'complete' && typeof startSoloGame === 'function'").catch(() => false)); i++) await sleep(100);
        await sleep(500);
        const type = (id, v) => J(`(() => { const e = document.getElementById('${id}'); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; })()`);
        // The main menu.
        assert.deepEqual([await type('cfg-max-thing-level', '500'), await type('cfg-starting-energy', ''), await type('cfg-starting-astar', '-5'), await type('cfg-max-research-level', '7.8')], ['63', '10000', '0', '7'], 'numbers in their range');
        await b.ev("(() => { document.getElementById('btn-open-config').click(); const t = document.getElementById('config-editor-text'); t.value += ' // mine'; t.dispatchEvent(new Event('input', { bubbles: true })); })()");
        await key('Escape', 'Escape'); assert.equal(await J("document.getElementById('config-popup').classList.contains('hidden')"), true);
        assert.equal(await J("(() => { document.getElementById('btn-open-config').click(); return document.getElementById('config-editor-text').value.endsWith('// mine'); })()"), true, 'an edit is kept');
        assert.equal(await J("(() => { document.getElementById('btn-config-discard').click(); return document.getElementById('config-editor-text').value.endsWith('// mine'); })()"), false, 'and dropped when asked'); await key('Escape', 'Escape');
        const box = () => J("(r => [r.top, r.height])(document.querySelector('.help-tabs').getBoundingClientRect())");
        await b.ev("(() => { setHelpPopupOpen(true); document.querySelector('[data-tab-panel=keybinds]').scrollTop = 500; })()"); const tabs = await box();
        assert.ok(await J("document.querySelector('[data-tab-panel=keybinds]').scrollTop") > 100 && tabs[0] > 0, 'the help scrolls under its tabs');
        await b.ev("setHelpTab('objectives')"); assert.deepEqual(await box(), tabs, 'the tabs stay in place');
        await b.ev("(() => { setHelpTab('settings'); const s = document.getElementById('setting-cursor'); s.value = '48'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
        assert.match(await J("getComputedStyle(document.getElementById('game-area')).cursor"), /^url/, 'a large cursor');
        await b.ev("(() => { const s = document.getElementById('setting-cursor'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); setHelpPopupOpen(false); })()");
        assert.doesNotMatch(await J("getComputedStyle(document.getElementById('game-area')).cursor"), /^url/);
        step('main menu');

        // A match with huge numbers.
        await type('cfg-max-research-level', '60'); await type('cfg-max-thing-level', '40'); await b.ev("(() => { document.getElementById('cfg-mapsize').value = '32'; document.getElementById('cfg-max-pop').value = '1024'; readConfigFromMenu(); })()");
        await b.ev(`(() => { for (const id of ['unit:norm', 'building:pistol', 'building:research']) { startingResourcesConfig.spawnCounts[id] = { 1: 2, 40: 1 }; for (const s of RESEARCH_THINGS_BY_ID[id].stats || []) setStartingResearchLevel(id, s.statKey, 60); } setStartingResourcesPopupOpen(true); })()`);
        assert.deepEqual(await J("['unit:norm', 'unit:tank'].map(id => document.querySelector('.info-startres-thing-btn[data-thing-id=\"' + id + '\"]').classList.contains('startres-set'))"), [true, false], 'what is set is marked'); await key('Escape', 'Escape');
        if (process.env.SKIP_PREWARM) await b.ev("(() => { _maybeViewSweep = () => { }; viewSweepBusy = () => false; _maybePrewarmSelection = () => { }; selectionPrewarmBusy = () => false; _maybePrewarm3DView = () => { }; prepareRendererLodAssets = () => undefined; })()");
        const running = () => until("gameStarted && !gameOver && currentTick > 30 && currentTick < 2000 && !matchInitializationBlocksInput() && !((o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay')))", 'the match', 2400);
        await b.ev('startSoloGame()'); await running();
        for (const [d, k] of [['units', 'norm'], ['buildings', 'total']]) {
            await b.ev(`selectInfoPanelPlayerRoster('${d}', '${k}', 'all')`); await sleep(1500);
            const long = await J("(document.getElementById('info-panel').innerText.match(/\\d{8,}|\\de\\+|NaN|Infinity/g) || [])"); assert.deepEqual(long, [], 'numbers written short: ' + d);
        }
        step('big numbers');

        // Its end.
        await key('R', 'KeyR', 8); await key('r', 'KeyR'); await key('F2', 'F2'); await b.ev("selectInfoPanelPlayerRoster('units', 'norm', 'all')"); await key('z', 'KeyZ');
        const windows = () => J("[!document.getElementById('research-popup').classList.contains('hidden'), layoutEditOn, document.getElementById('game-area').classList.contains('attack-move')]");
        assert.deepEqual(await windows(), [true, true, true]);
        await b.ev('resignLocalPlayer()'); await until("document.getElementById('game-over').style.display === 'flex'", 'the result');
        assert.deepEqual(await windows(), [false, false, false], 'the match\'s windows closed');
        await key('r', 'KeyR'); assert.deepEqual(await windows(), [false, false, false], 'no game keys over the result');
        assert.deepEqual(await J("[...document.querySelectorAll('#go-controls button')].filter(e => e.checkVisibility()).map(e => e.innerText)"), ['Spectate', 'Graph', 'Play Again', 'Main Menu']);
        await b.ev("document.getElementById('go-btn-rematch').click()"); await running();
        assert.deepEqual(await J("[document.getElementById('game-over').style.display, localDefeated, spectateMode, Object.keys(controlGroups).filter(k => controlGroups[k]).length]"), ['none', false, 'none', 0], 'played again');
        step('play again');
        assert.deepEqual(b.errors, [], 'no page errors');
        console.log('PASS: menus-ui');
    } catch (err) { console.error('FAIL: menus-ui\n' + (err && err.stack || err) + (err && 'actual' in err ? '\n' + JSON.stringify([err.actual, err.expected]).slice(0, 600) : '')); process.exitCode = 1; } finally { if (b) await b.close(); server.close(); }
})();
