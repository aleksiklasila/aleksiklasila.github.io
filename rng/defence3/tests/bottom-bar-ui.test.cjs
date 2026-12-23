'use strict';
// The bottom bar, the top bar's zoom and hover texts in a real match in Edge (tests/edge-cdp.cjs; skipped without
// Edge), with real mouse and keyboard input over the debugging protocol:
// - the grid: never wider than the bar (no horizontal scroll bar), a vertical one only when a short bar cannot hold
//   the things; tiles dragged (to free cells, swaps, in a short bar) stay where they were put across a reload;
// - a click opens the thing's menu (left panel) with its building picked, Esc closes that first and only the next
//   Esc drops the unit selection; a right click selects every unit of the type;
// - zoom: Ctrl + wheel over the panels and Ctrl - / Ctrl 0 step it and the slider follows; the slider zooms while
//   dragged (input, no release), and stays under the pointer;
// - hover text only with Ctrl / Shift, shown and hidden at the key with the mouse still (a plain title and a count
//   slider's tooltip).
//   node tests/bottom-bar-ui.test.cjs     (a real Edge window, as played; HEADED=0: headless)
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { launch } = require('./edge-cdp.cjs');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (error, data) => {
        if (error) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' })[path.extname(file)] || 'application/octet-stream' }).end(data);
    });
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    let b;
    const rows = [];
    try {
        await new Promise(r => server.listen(0, '127.0.0.1', r));
        b = await launch(`http://127.0.0.1:${server.address().port}/index.html?simworker=1`, { width: 1600, height: 900, headed: process.env.HEADED !== '0' });
        if (!b) { console.log('bottom-bar-ui: skipped (no Edge)'); return; }
        const J = async expr => JSON.parse(await b.ev(`JSON.stringify(${expr})`));
        const mouse = (type, x, y, extra = {}) => b.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', buttons: 0, ...extra });
        const click = async (x, y, button = 'left') => {
            await mouse('mouseMoved', x, y);
            await mouse('mousePressed', x, y, { button, buttons: button === 'left' ? 1 : 2, clickCount: 1 });
            await mouse('mouseReleased', x, y, { button, buttons: 0, clickCount: 1 });
        };
        const key = async (k, code, vk, modifiers = 0) => {
            await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, modifiers, windowsVirtualKeyCode: vk });
            await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, modifiers: k === 'Control' ? 0 : modifiers, windowsVirtualKeyCode: vk });
        };
        const start = async () => {
            for (let i = 0; i < 300 && !(await b.ev("typeof startSoloGame === 'function' && typeof readConfigFromMenu === 'function'")); i++) await sleep(100);
            await b.ev(`(() => { const el = document.getElementById('cfg-mapsize'); if (el) el.value = '40'; readConfigFromMenu(); startSoloGame(); })()`);
            for (let i = 0; i < 120 && !(await b.ev('!!gameStarted')); i++) await sleep(1000);
            for (let i = 0; i < 60 && !(await b.ev("document.querySelectorAll('#bb-things .bb-thing').length > 10")); i++) await sleep(500);
            // (Input released: the start's initialization done, its overlay gone; a click before lands on the overlay.)
            const ready = "currentTick > 30 && !(typeof matchInitializationBlocksInput === 'function' && matchInitializationBlocksInput()) && !((o => o && o.style.display !== 'none')(document.getElementById('match-load-overlay')))";
            for (let i = 0; i < 240 && !(await b.ev(ready)); i++) await sleep(500);
            assert.ok(await b.ev(ready), 'match input released');
            await sleep(3000);
        };
        const layout = () => b.ev(`JSON.stringify([...bb.cell].sort((a, b) => a[0] < b[0] ? -1 : 1))`);
        const geo = () => J(`(() => { const w = document.querySelector('.bb-things-wrap'); return { cols: bb.cols, rows: bb.rows, hScroll: w.scrollWidth > w.clientWidth + 1, vScroll: w.scrollHeight > w.clientHeight + 1 }; })()`);
        const tileAt = id => J(`(() => { const r = document.querySelector('#bb-things .bb-thing[data-id="${id}"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        // A real drag of the k-th thing to cell c (free: moved there; taken: a swap), in the layout mode (F2: else the tiles are locked).
        const dragTo = async (k, c) => {
            await b.ev('setLayoutEdit(true)');
            const p = await J(`(() => { const g = document.getElementById('bb-things'), G = g.getBoundingClientRect(), z = G.width / g.offsetWidth;
                const a = document.querySelector('#bb-things .bb-thing[data-id="' + bb.order[${k}] + '"]').getBoundingClientRect();
                return { id: bb.order[${k}], from: [a.left + a.width / 2, a.top + a.height / 2], to: [G.left + (${c} % bb.cols) * 40 * z + 19 * z, G.top + Math.floor(${c} / bb.cols) * 38 * z + 18 * z] }; })()`);
            await mouse('mouseMoved', p.from[0], p.from[1]);
            await mouse('mousePressed', p.from[0], p.from[1], { button: 'left', buttons: 1, clickCount: 1 });
            await sleep(200);
            for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', p.from[0] + (p.to[0] - p.from[0]) * i / 10, p.from[1] + (p.to[1] - p.from[1]) * i / 10, { buttons: 1 }); await sleep(16); }
            await mouse('mouseReleased', p.to[0], p.to[1], { button: 'left', buttons: 0, clickCount: 1 });
            await sleep(300);
            await b.ev('setLayoutEdit(false)');
            const got = await J(`({ cell: bb.cell.get(${JSON.stringify(p.id)}), menu: bb.menu && bb.menu.id, cols: bb.cols, rows: bb.rows, under: (document.elementFromPoint(${p.to[0]}, ${p.to[1]}) || {}).className, from: (document.elementFromPoint(${p.from[0]}, ${p.from[1]}) || {}).className })`);
            assert.equal(got.cell, c, `dragged ${p.id} onto cell ${c}: ${JSON.stringify({ ...got, p })}`);
        };

        await b.ev(`localStorage.removeItem('defence3.bottomBarLayout'); localStorage.removeItem('defence3.panelSizes'); localStorage.removeItem('defence3.uiSettings')`);
        await start();

        // 1. The grid, drags, a short bar, a reload.
        const g0 = await geo();
        assert.ok(!g0.hScroll && !g0.vScroll, 'full bar: no scroll bars ' + JSON.stringify(g0));
        const C = g0.cols;
        for (const [k, c] of [[3, 2 * C + Math.min(25, C - 2)], [10, 0], [12, 3 * C - 1], [5, Math.min(30, 2 * C - 3)], [20, 2]]) await dragTo(k, c);
        await b.ev(`(() => { _panelApply('bottom', 60); localStorage.setItem('defence3.panelSizes', JSON.stringify({ bottom: 60 })); })()`);
        await sleep(800);
        const g1 = await geo();
        assert.ok(!g1.hScroll && g1.vScroll && g1.cols === C, 'short bar: only a vertical scroll bar, as wide ' + JSON.stringify(g1));
        await dragTo(15, 5);
        const before = await layout();
        await b.send('Page.reload', {});
        await sleep(1500);
        await start();
        const after = await layout();
        if (before !== after) {
            const A = new Map(JSON.parse(before)), B = new Map(JSON.parse(after));
            assert.fail('layout changed across the reload: ' + JSON.stringify([...A].filter(([id, i]) => B.get(id) !== i).map(([id, i]) => [id, i, B.get(id)])));
        }
        await b.ev(`_panelApply('bottom', 0)`); await sleep(800);
        const g2 = await geo();
        assert.ok(!g2.hScroll && !g2.vScroll, 'full bar again: no scroll bars ' + JSON.stringify(g2));
        rows.push(`grid ${C} columns, no horizontal scroll; 6 drags (moves, swaps, a short bar) kept across a reload`);

        // 2. Click: the menu and the building; Esc: the menu first, then the selection; right click: all of the type.
        await b.ev(`selectInfoPanelPlayerRoster('units', 'total', 'all', localPlayerId)`);
        const nSel = await b.ev('selectedUnits.length');
        assert.ok(nSel > 0, 'units selected');
        const lab = await tileAt('building:research');
        await click(lab[0], lab[1]);
        await sleep(300);
        const open = await J(`({ id: bb.menu && bb.menu.id, shown: !document.getElementById('bb-menu-host').hidden, sel: selectedBuildItem, units: selectedUnits.length })`);
        assert.deepEqual(open, { id: 'building:research', shown: true, sel: 'research', units: nSel }, 'a click opens the menu and picks the building, the selection kept');
        await key('Escape', 'Escape', 27); await sleep(200);
        const esc1 = await J(`({ menu: !!bb.menu, sel: selectedBuildItem, units: selectedUnits.length })`);
        assert.deepEqual(esc1, { menu: false, sel: null, units: nSel }, 'the first Esc closes only the menu and the pick');
        await key('Escape', 'Escape', 27); await sleep(200);
        assert.equal(await b.ev('selectedUnits.length'), 0, 'the second Esc drops the selection');
        const unitId = await b.ev(`(() => { for (const [id, info] of bb.things) if (info.isUnit && info.count > 0) return id; return null; })()`);
        assert.ok(unitId, 'a unit type with units');
        await b.ev('clearSelection ? clearSelection() : (selectedUnits = [], selectedEntities = [])').catch(() => {});
        const ut = await tileAt(unitId);
        await click(ut[0], ut[1], 'right');
        await sleep(300);
        const sel = await J(`(() => { const key = ${JSON.stringify(unitId)}.split(':')[1]; return { sel: selectedUnits.filter(u => !u.dead).length, all: units.filter(u => !u.dead && u.owner === localPlayerId && u.unitType === key).length, menu: !!bb.menu }; })()`);
        assert.ok(sel.sel > 0 && sel.sel === sel.all && !sel.menu, 'a right click selects every unit of the type ' + JSON.stringify(sel));
        await key('Escape', 'Escape', 27);
        rows.push(`click: menu + building, Esc menu then ${nSel} units; right click: ${sel.sel} ${unitId}`);

        // 3. Zoom.
        const lp = await J(`(() => { const r = document.getElementById('left-panel').getBoundingClientRect(); return [r.left + 60, r.top + 200]; })()`);
        await b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: lp[0], y: lp[1], deltaX: 0, deltaY: 100, modifiers: 2 });
        await sleep(300);
        const z = () => J(`[uiZoom, Number(document.getElementById('ui-zoom').value), Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom'))]`);
        assert.deepEqual(await z(), [0.9, 0.9, 0.9], 'Ctrl + wheel down: 90%, the slider with it');
        await key('-', 'Minus', 189, 2); await sleep(300);
        assert.deepEqual(await z(), [0.8, 0.8, 0.8], 'Ctrl -: 80%');
        // (The game view kept: Ctrl + wheel over it zooms the camera, not the panels.)
        const ga = await J(`(() => { const r = document.getElementById('game-area').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        await b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: ga[0], y: ga[1], deltaX: 0, deltaY: 100, modifiers: 2 });
        await sleep(300);
        assert.equal((await z())[0], 0.8, 'Ctrl + wheel over the game view leaves the panel zoom');
        const x0 = await b.ev(`Math.round(document.getElementById('ui-zoom').getBoundingClientRect().left)`);
        await b.ev(`(() => { const i = document.getElementById('ui-zoom'); i.value = '1.2'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
        await sleep(300);
        assert.equal((await z())[2], 1.2, 'the slider zooms while dragged');
        assert.equal(await b.ev(`Math.round(document.getElementById('ui-zoom').getBoundingClientRect().left)`), x0, 'the slider stays put');
        await key('0', 'Digit0', 48, 2); await sleep(300);
        assert.deepEqual(await z(), [1, 1, 1], 'Ctrl 0: 100%');
        rows.push('zoom: Ctrl + wheel / Ctrl - / Ctrl 0 and the slider in step, live');

        // 4. Hover text: only with Ctrl, at the key with the mouse still.
        const br = await J(`(() => { const r = document.getElementById('brightness-control').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; })()`);
        await mouse('mouseMoved', br[0], br[1]);
        await sleep(300);
        const tip = () => J(`(() => { const t = document.getElementById('hover-text-tip'); return { shown: !!t && !t.hidden, title: document.getElementById('brightness-control').hasAttribute('title') }; })()`);
        assert.deepEqual(await tip(), { shown: false, title: false }, 'no hover text (and no native title) without Ctrl');
        await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', modifiers: 2, windowsVirtualKeyCode: 17 });
        await sleep(200);
        assert.equal((await tip()).shown, true, 'Ctrl down, mouse still: shown');
        await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', modifiers: 0, windowsVirtualKeyCode: 17 });
        await sleep(200);
        assert.equal((await tip()).shown, false, 'Ctrl up: hidden');
        // A count slider (the menu's research slider) under a still mouse: its tooltip at Shift.
        const norm = await tileAt('unit:norm');
        await click(norm[0], norm[1]);
        await sleep(400);
        const sl = await J(`(() => { const i = document.querySelector('#bb-menu-host input.count-slider'); if (!i) return null; const r = i.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
        assert.ok(sl, 'a research slider in the menu');
        await mouse('mouseMoved', sl[0], sl[1]);
        await sleep(300);
        const ctip = () => b.ev(`(() => { const t = document.getElementById('count-slider-tooltip'); return !!t && !t.hidden && getComputedStyle(t).display !== 'none'; })()`);
        assert.equal(await ctip(), false, 'no slider tooltip without Shift');
        await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift', code: 'ShiftLeft', modifiers: 8, windowsVirtualKeyCode: 16 });
        await sleep(200);
        assert.equal(await ctip(), true, 'Shift down, mouse still: the slider tooltip');
        await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', modifiers: 0, windowsVirtualKeyCode: 16 });
        await sleep(200);
        assert.equal(await ctip(), false, 'Shift up: hidden');
        rows.push('hover text: none without Ctrl / Shift; shown and hidden at the key, mouse still (title and slider tooltip)');

        assert.deepEqual(b.errors, [], 'no page errors');
        console.log('PASS: bottom bar, zoom and hover keys');
        for (const r of rows) console.log('  ' + r);
    } catch (e) {
        console.error(e);
        process.exitCode = 1;
    } finally {
        if (b) await b.close();
        server.close();
    }
})();
