"use strict";
// Slips of the hand in a real match in Edge (tests/edge-cdp.cjs; skipped without Edge): Ctrl+R, F5 and Tab do nothing,
// a page left with Ctrl held asks first, a group is not overwritten by an empty selection, panel edges and tiles move
// only in the layout mode (F2: the bottom bar, the info panel's and the popup's research tiles, kept across a reload,
// with undo and defaults), a slider's drag is taken back with Esc or the right button, a kill asks twice.
// Run: node tests/misclick-ui.test.cjs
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
        b = await launch(`http://127.0.0.1:${server.address().port}/index.html?mobile=0&simauto=0`, { width: 1500, height: 900 });
        if (!b) { console.log('misclick-ui: skipped (no Edge)'); return; }
        const J = async e => JSON.parse(await b.ev(`JSON.stringify(${e})`) || 'null');
        const key = async (k, code = '', modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code, modifiers }); await sleep(120); };
        const mouse = (type, x, y, buttons = 1, button = 'left') => b.send('Input.dispatchMouseEvent', { type, x, y, button, buttons, clickCount: 1 });
        const until = async (e, what, n = 120) => { for (let i = 0; i < n; i++) { if (await b.ev(`!!(${e})`)) return; await sleep(250); } assert.fail('waited for ' + what); };
        // A drag; held: called with the button still down.
        const drag = async (p, q, held) => {
            await mouse('mouseMoved', ...p, 0); await mouse('mousePressed', ...p);
            for (let i = 1; i <= 6; i++) await mouse('mouseMoved', p[0] + (q[0] - p[0]) * i / 6, p[1] + (q[1] - p[1]) * i / 6);
            if (held) await held();
            await mouse('mouseReleased', ...q, 0); await sleep(300);
        };
        const mid = el => J(`(r => [r.left + r.width / 2, r.top + r.height / 2])((${el}).getBoundingClientRect())`);
        const start = async () => {
            for (let i = 0; i < 300 && !(await b.ev("document.readyState === 'complete' && typeof startSoloGame === 'function' && typeof readConfigFromMenu === 'function'").catch(() => false)); i++) await sleep(100);
            await sleep(500);
            // (SKIP_PREWARM=1: a machine without a GPU, where the loading's model views take minutes.)
            if (process.env.SKIP_PREWARM) await b.ev("(() => { _maybeViewSweep = () => { }; viewSweepBusy = () => false; _maybePrewarmSelection = () => { }; selectionPrewarmBusy = () => false; _maybePrewarm3DView = () => { }; prepareRendererLodAssets = () => undefined; })()");
            await b.ev(`(() => { startingResourcesConfig.spawnCounts['building:research'] = { 1: 1 }; startingResourcesConfig.spawnCounts['building:barrack_norm'] = { 1: 4 }; startingResourcesConfig.spawnCounts['unit:norm'] = { 1: 10 };
                document.getElementById('cfg-mapsize').value = '32'; document.getElementById('cfg-max-pop').value = '1024'; startSoloGame(); })()`);
            await until("gameStarted && currentTick > 30 && !matchInitializationBlocksInput() && !((o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay')))", 'the match', 2400);
            await until("document.querySelectorAll('#bb-things .bb-thing').length > 10", 'the bottom bar');
            await b.ev("(() => { window.__same = 1; window.__o = []; const q = queueAction; queueAction = a => { __o.push(a.action); return q(a); }; })()");
        };
        const orders = () => J('__o.splice(0)'), notice = () => J("_uiNoticeEl && !_uiNoticeEl.hidden ? _uiNoticeEl.textContent : ''");
        await b.ev("for (const k of ['bottomBarLayout', 'panelSizes', 'researchLayout', 'uiSettings']) localStorage.removeItem('defence3.' + k)");
        await start();

        // Keys.
        await key('r', 'KeyR', 2); assert.match(await notice(), /Nothing is selected to save as group R/);
        await key('F5', 'F5'); await sleep(800);
        assert.equal(await J('window.__same || 0'), 1, 'Ctrl+R and F5 do not reload'); assert.match(await notice(), /F5 does not reload/);
        await key('Tab', 'Tab'); assert.equal(await J('document.activeElement.tagName'), 'BODY', 'Tab leaves the focus');
        await b.ev("selectInfoPanelPlayerRoster('units', 'norm', 'all', localPlayerId)");
        await key('!', 'Digit1', 8); const n = await J('controlGroups[1].units.length'); assert.ok(n > 0, 'Shift+1 saves');
        await b.ev('(() => { selectedUnits = []; selectedEntities = []; updateInfoPanel(); })()');
        await key('!', 'Digit1', 8); assert.equal(await J('controlGroups[1].units.length'), n, 'an empty selection keeps the group');
        step('keys');

        // Shift or Ctrl, either: groups saved, a box and a roster added, a building kept, the keys' orders.
        const count = () => J('selectedUnits.length'), pick = e => b.ev(`(() => { selectedUnits = ${e}; selectedEntities = []; activeSubGroups = {}; updateInfoPanel(); })()`);
        const mine = "units.filter(u => u.owner === localPlayerId && !u.dead && u.unitType === 'norm')";
        await pick(mine + '.slice(0, 4)'); await key('2', 'Digit2', 2); assert.equal(await J('controlGroups[2].units.length'), 4, 'Ctrl+2 saves');
        await pick(mine + '.slice(0, 3)'); await key('End', 'Numpad3'); assert.equal(await J('!!controlGroups[3]'), false, 'the number pad without its lock is the arrows');
        await key('3', 'Numpad3', 2); assert.equal(await J('controlGroups[3].units.length'), 3, 'Ctrl + the pad saves');
        await key('r', 'KeyR', 2); assert.deepEqual([await J('popupControlGroups.r.units.length'), await J('window.__same')], [3, 1], 'Ctrl+R saves group R'); assert.match(await notice(), /Ctrl\+Shift\+R reloads/);
        const popup = () => J("!document.getElementById('research-popup').classList.contains('hidden')");
        await key('r', 'KeyR'); assert.equal(await popup(), true); await key('r', 'KeyR'); assert.equal(await popup(), false, 'the popup\'s key again closes it');
        await b.ev('(() => { camera.x = 0; camera.y = 0; clampCamera(); })()'); const cam0 = await J('[camera.x, camera.y]');
        await key('2', 'Digit2'); assert.equal(await count(), 4); assert.deepEqual(await J('[camera.x, camera.y]'), cam0, 'once: only selected');
        await sleep(600); await b.ev("for (const k of [0, 1]) for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { key: '2', code: 'Digit2', bubbles: true }))");
        await sleep(200); assert.ok(await J("(u => { const x = (u.x - camera.x) * camera.zoom, y = (u.y - camera.y) * camera.zoom; return x > 0 && y > 0 && x < viewW && y < viewH; })(selectedUnits[0])"), 'twice: the camera goes there');
        const scr = e => J(`(u => { const r = document.getElementById('game-area').getBoundingClientRect(); return [r.left + (u.x - camera.x) * camera.zoom, r.top + (u.y - camera.y) * camera.zoom]; })(${e})`);
        const held = (m, x, y, buttons, modifiers, button = 'left') => b.send('Input.dispatchMouseEvent', { type: m, x, y, button, buttons, clickCount: 1, modifiers });
        await b.ev("(() => { camera.zoom = 1; const u = " + mine + "[0]; camera.x = u.x - viewW / 2; camera.y = u.y - viewH / 2; clampCamera(); })()"); await sleep(400);
        const box = async mod => { const p = await scr(mine + '[0]'); await held('mouseMoved', p[0] - 60, p[1] - 60, 0, mod); await held('mousePressed', p[0] - 60, p[1] - 60, 1, mod); await held('mouseMoved', p[0] + 60, p[1] + 60, 1, mod); await held('mouseReleased', p[0] + 60, p[1] + 60, 0, mod); await sleep(900); };
        await box(0); const boxed = await count(); assert.ok(boxed > 0, 'a box');
        const other = "units.filter(u => u.owner === localPlayerId && !u.dead && u.unitType !== 'norm')";
        for (const mod of [8, 2]) { await b.ev(`window.__far = ${other}.find(u => Math.hypot(u.x - ${mine}[0].x, u.y - ${mine}[0].y) > 130) || null`); if (!(await J('!!__far'))) break; await pick('[__far]'); await box(mod); assert.ok(await J('selectedUnits.includes(__far) && selectedUnits.length > 1'), 'a box with ' + (mod === 8 ? 'Shift' : 'Ctrl') + ' adds'); }
        const cards = await J("[...document.querySelectorAll('#bb-things .bb-thing')].map(e => e.dataset.id).filter(id => bb.things.get(id) && bb.things.get(id).isUnit && bb.things.get(id).count > 0).slice(0, 2)");
        const roster = async (id, mod) => { const p = await mid(`document.querySelector('#bb-things .bb-thing[data-id="${id}"]')`); await held('mousePressed', ...p, 2, mod, 'right'); await held('mouseReleased', ...p, 0, mod, 'right'); await sleep(200); return count(); };
        const n1 = await roster(cards[0], 0), n2 = await roster(cards[1], 2); assert.ok(n2 > n1, 'Ctrl + right click on a tile adds'); assert.equal(await roster(cards[1], 8), n1, 'again: taken out');
        await orders(); await pick(mine); await key('z', 'KeyZ', 2); assert.equal(await J("attackMoveMode && document.getElementById('game-area').classList.contains('attack-move')"), true, 'Z with Ctrl held, the cross shown');
        const act = "(() => { window.__acts = []; const q = queueAction; queueAction = a => { __acts.push(a.action === 'orderMany' ? a.mode : a.action); return q(a); }; })()"; await b.ev(act);
        const c = await scr(mine + '[0]'); for (const [dx, mod] of [[60, 0], [-90, 2], [120, 8]]) { await held('mousePressed', c[0] + dx, c[1] + 70, 2, mod, 'right'); await held('mouseReleased', c[0] + dx, c[1] + 70, 0, mod, 'right'); await sleep(500); }
        assert.ok(await J("__acts.length >= 3 && __acts.every(a => a === 'attackMove')"), 'an attack-move\'s added points attack too: ' + JSON.stringify(await J('__acts')));
        await held('mousePressed', c[0] + 60, c[1] - 70, 2, 0, 'right'); await held('mouseReleased', c[0] + 60, c[1] - 70, 0, 0, 'right'); await sleep(500); assert.equal(await J('__acts.pop()'), 'move', 'the next plain click moves');
        // Into the dark: the same (a tile this player does not see).
        const dark = await J("(() => { const r = document.getElementById('game-area').getBoundingClientRect(); for (let y = 60; y < viewH - 20; y += 16) for (let x = 20; x < viewW - 20; x += 16) { const gx = Math.floor((camera.x + x / camera.zoom) / TILE), gy = Math.floor((camera.y + y / camera.zoom) / TILE); if (gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H && !isTileVisible(gx, gy) && document.elementFromPoint(r.left + x, r.top + y).closest('#game-area')) return [r.left + x, r.top + y]; } return null; })()");
        if (dark) { await b.ev('__acts.length = 0'); await key('z', 'KeyZ'); await held('mousePressed', ...dark, 2, 0, 'right'); await held('mouseReleased', ...dark, 0, 0, 'right'); await sleep(500); assert.deepEqual(await J('[__acts, attackMoveMode]'), [['attackMove'], false], 'an attack-move into the dark'); step('attack-move into the dark'); }
        await b.ev("(() => { selectedBuildItem = 'pistol'; requestBuildMenuRefresh(); })()"); await held('mousePressed', c[0] + 100, c[1] - 100, 1, 2); await held('mouseReleased', c[0] + 100, c[1] - 100, 0, 2); await sleep(200);
        assert.equal(await J('selectedBuildItem'), 'pistol', 'Ctrl keeps the building picked'); await key('Escape', 'Escape'); await key('Escape', 'Escape'); await key('Escape', 'Escape');
        step('either key');

        // Locked: edges and tiles stay; a press that slid a little is a click.
        const cells = () => J('[...bb.cell]'), c0 = await cells(), tile = i => mid(`document.querySelector('#bb-things .bb-thing[data-id="${c0[i][0]}"]')`);
        const edge = await J("(r => [r.right - 1, r.top + 200])(document.getElementById('left-panel').getBoundingClientRect())"), w = () => J("document.getElementById('left-panel').offsetWidth"), w0 = await w();
        await drag(edge, [edge[0] + 80, edge[1]]); assert.equal(await w(), w0, 'a locked panel edge');
        await drag(await tile(3), await tile(8)); assert.deepEqual(await cells(), c0, 'locked tiles'); assert.equal(await J('!!bb.menu'), false); assert.match(await notice(), /F2/);
        const t = await tile(3); await drag([t[0] - 6, t[1] - 5], [t[0] + 6, t[1] + 5]); assert.equal(await J('bb.menu && bb.menu.id'), c0[3][0], 'a sliding click is a click');
        await key('Escape', 'Escape');
        step('locked');

        // The layout mode.
        await key('F2', 'F2'); assert.ok(await J('layoutEditOn'));
        await drag(await tile(3), await tile(8), () => key('Escape', 'Escape')); assert.deepEqual([await cells(), await J('layoutEditOn')], [c0, true], 'Esc takes the drag back, no more');
        await drag(await tile(3), await tile(8));
        const cellOf = i => J(`bb.cell.get(${JSON.stringify(c0[i][0])})`); assert.deepEqual([await cellOf(3), await cellOf(8)], [c0[8][1], c0[3][1]], 'tiles swapped');
        await drag(edge, [edge[0] + 80, edge[1]]); assert.equal(await w(), w0 + 80, 'an edge dragged');
        await b.ev("selectInfoPanelPlayerRoster('buildings', 'research', 'all', localPlayerId)");
        await until('_ipr.cell && _ipr.grid.getBoundingClientRect().height > 60', 'the research tiles');
        const rt = (I, i) => mid(`${I}.things[${i}].b`), rc = (I, i) => J(`${I}.cell.get(${I}.things[${i}].id)`);
        await sleep(500);
        await drag(await rt('_ipr', 2), await rt('_ipr', 9)); assert.deepEqual([await rc('_ipr', 2), await rc('_ipr', 9)], [9, 2], 'research tiles swapped');
        const free = await J('_ipr.rows * _ipr.cols - 1'), G = await J('(r => [r.left, r.top, _ipr.cols, _ipr.rows, r.width / _ipr.grid.offsetWidth])(_ipr.grid.getBoundingClientRect())');
        await drag(await rt('_ipr', 0), [G[0] + ((G[2] - 1) * 36 + 16) * G[4], G[1] + ((G[3] - 1) * 36 + 16) * G[4]]); assert.equal(await rc('_ipr', 0), free, 'to a free cell');
        const r5 = await rt('_ipr', 5); await mouse('mouseMoved', ...r5, 0); await mouse('mousePressed', ...r5); await mouse('mouseReleased', ...r5, 0); await sleep(400);
        assert.ok(await J("_ipr.things[5].b.classList.contains('info-thing-btn-selected')"), 'a click still picks the thing');
        await key('R', 'KeyR', 8); await key('r', 'KeyR');
        await until('_iprPopup.cell && _iprPopup.grid.getBoundingClientRect().height > 60', 'the research popup');
        await sleep(500);
        await drag(await rt('_iprPopup', 1), await rt('_iprPopup', 20)); assert.deepEqual([await rc('_iprPopup', 1), await rc('_iprPopup', 20), await rc('_ipr', 1)], [20, 1, 1], 'the popup\'s own layout');
        await key('Escape', 'Escape'); assert.equal(await J('layoutEditOn'), true, 'Esc: the popup first'); await key('Escape', 'Escape'); assert.equal(await J('layoutEditOn'), false);
        const kept = await J("[[...bb.cell], [..._ipr.cell], [..._iprPopup.cell], panelSizes.left]");
        await key('F2', 'F2');
        const press = what => b.ev(`document.querySelector('#layout-edit-bar [data-le="${what}"]').click()`);
        await press('default'); await sleep(1500); assert.deepEqual([await cells(), await w()], [c0, w0], 'defaults'); await press('undo'); await sleep(1500);
        await key('F2', 'F2'); await sleep(300); assert.deepEqual(await J("[[...bb.cell], [..._ipr.cell], panelSizes.left]"), [kept[0], kept[1], kept[3]], 'undone');
        step('layout mode');

        // Sliders.
        await b.ev("(() => { selectedUnits = []; selectedEntities = barracks.filter(x => x.owner === localPlayerId); activeSubGroups = {}; updateInfoPanel(); })()");
        const find = "[...document.querySelectorAll('#info-panel .count-slider')].find(i => { if (i.disabled || !/\"spawn\"/.test(i.dataset.countSpec)) return false; const r = i.getBoundingClientRect(); return r.width > 0 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === i; })";
        await until(find, 'a queue slider'); await b.ev(`window.__s = ${find}`); await orders();
        const S = await J('(r => [r.left, r.top + r.height / 2, r.width])(__s.getBoundingClientRect())'), v0 = await J('__s.value'), a = [S[0] + 3, S[1]], z = [S[0] + S[2] * .6, S[1]];
        const state = () => J("[__s.value, __s.parentElement.classList.contains('count-dragging'), selectedEntities.length > 0, !!rangeEdit]");
        let seen; await drag(a, z, async () => { seen = await J('__s.value'); await key('Escape', 'Escape'); await mouse('mouseMoved', z[0] + 20, z[1]); assert.equal(await J('__s.value'), v0, 'moved on after Esc'); });
        assert.notEqual(seen, v0, 'the slider was dragged'); assert.deepEqual([await state(), await orders()], [[v0, false, true, false], []], 'Esc puts it back, orders nothing and keeps the selection');
        await drag(a, z, async () => { await mouse('mousePressed', ...z, 3, 'right'); await mouse('mouseReleased', ...z, 1, 'right'); });
        assert.deepEqual([await state(), await orders()], [[v0, false, true, false], []], 'so does the right button');
        await drag(a, z); assert.deepEqual(await orders(), ['spawnCounts'], 'let go: ordered once');
        const br = await J("(r => [r.left, r.top + r.height / 2, r.width])(document.getElementById('brightness').getBoundingClientRect())");
        await drag([br[0] + br[2] * .5, br[1]], [br[0] + br[2] * .9, br[1]], async () => { assert.ok(await J('displayBrightness') > 0); await key('Escape', 'Escape'); await mouse('mouseMoved', br[0] + br[2] * .7, br[1]); }); assert.equal(await J('displayBrightness'), 0, 'a setting\'s slider too');
        step('sliders');

        // Kill.
        await b.ev("selectInfoPanelPlayerRoster('units', 'norm', 'all', localPlayerId)");
        const kill = "[...document.querySelectorAll('#info-panel .info-kill-group-btn')].find(i => { const r = i.getBoundingClientRect(); return r.width > 0 && i.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })";
        await until(kill, 'the kill button'); await b.ev(`window.__k = ${kill}`); await orders();
        const k = await mid('__k'), was = await J('__k.textContent'), hit = async () => { await mouse('mouseMoved', ...k, 0); await mouse('mousePressed', ...k); await mouse('mouseReleased', ...k, 0); };
        await hit(); assert.deepEqual([await J('__k.textContent'), await orders()], ['Kill?', []], 'a press asks');
        await mouse('mouseMoved', k[0], k[1] - 150, 0); await sleep(200); assert.equal(await J('__k.textContent'), was, 'left: not asked any more');
        await hit(); await sleep(400); await hit(); assert.deepEqual(await orders(), ['killUnit'], 'the second press does it');
        step('kill');

        // The page left with Ctrl held asks; else it goes. The layout is as it was after it.
        // (A dialog refused: one was open.)
        const asked = async () => { for (let i = 0; i < 12; i++) { const r = await b.send('Page.handleJavaScriptDialog', { accept: false }); if (!r.error) return true; await sleep(250); } return false; };
        await b.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Control', code: 'ControlLeft', modifiers: 2 }); b.send('Page.reload', {}).catch(() => { });
        assert.ok(await asked(), 'left with Ctrl held: asked'); await sleep(500); assert.equal(await J('window.__same || 0'), 1, 'and stayed');
        await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', modifiers: 0 });
        b.send('Page.reload', {}).catch(() => { }); assert.equal(await asked(), false, 'without Ctrl: not asked'); assert.equal(await J('window.__same || 0'), 0, 'and reloaded');
        await start();
        await b.ev("selectInfoPanelPlayerRoster('buildings', 'research', 'all', localPlayerId)"); await until('_ipr.cell', 'the research tiles after a reload');
        assert.deepEqual(await J("[[...bb.cell], [..._ipr.cell], panelSizes.left]"), [kept[0], kept[1], kept[3]], 'the layout is kept across a reload');
        assert.deepEqual(b.errors, [], 'no page errors');
        console.log('PASS: misclick-ui');
    } catch (err) { console.error('FAIL: misclick-ui\n' + (err && err.stack || err) + (err && 'actual' in err ? '\n' + JSON.stringify([err.actual, err.expected]).slice(0, 600) : '')); process.exitCode = 1; } finally { if (b) await b.close(); server.close(); }
})();
