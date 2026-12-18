'use strict';
// Matches one after another in one page, each left by resigning to the main
// menu, with the map and population getting smaller and larger: every frame
// drawn to its end. (A mask kept from a larger match threw in every frame of
// the next: frames drawn half, 5 FPS on the game's own counter.)
//   node tests/second-match-render.test.cjs     (HEADED=1 to watch)
const assert = require('node:assert/strict');
const { loadPlaywright, startServer } = require('./perf-fuzz/env.cjs');
const MATCHES = [['64', 'islands'], ['32', 'maze'], ['64', 'rivers']];
(async () => {
    const { server, base } = await startServer();
    const browser = await loadPlaywright().chromium.launch({ channel: 'msedge', headless: !process.env.HEADED });
    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        page.on('dialog', d => d.accept()); // The resign confirmation.
        if (process.env.MUTATE) await page.route('**/renderer.js*', async r => {
            const res = await r.fetch(), text = await res.text(), old = text.replace('_detailMask.length !== F.cap', '_detailMask.length < F.cap').replace('    _detailMaskClear();\r\n    _structDetailCache', '    _structDetailCache');
            assert.notEqual(old, text);
            await r.fulfill({ response: res, body: old });
        });
        await page.goto(base + '/index.html', { waitUntil: 'load', timeout: 120000 });
        for (const [i, [size, type]] of MATCHES.entries()) {
            if (i) {
                await page.click('#btn-resign');
                await page.click('#go-btn-main-menu', { timeout: 30000 });
                await page.waitForFunction(() => !gameStarted);
            }
            await page.selectOption('#cfg-mapsize', size);
            await page.selectOption('#cfg-map-type', type);
            await page.click('#btn-play-offline');
            await page.getByText('New', { exact: true }).click();
            await page.waitForFunction(() => gameStarted && currentTick >= 5 && document.getElementById('match-load-overlay').style.display === 'none', null, { timeout: 300000, polling: 100 });
            const r = await page.evaluate(async () => {
                setRenderDimensionMode('3d');
                const tick = currentTick;
                // A turn and a zoom while the match runs: the selections are made again.
                for (let k = 0; k < 60; k++) { renderer3dInstance.adjustOrbit(.1, 0); await new Promise(requestAnimationFrame); }
                return { errors: runtimeErrorCount, log: { ..._runtimeErrorLastLogAt }, cap: simClientCurrentUnitVis().cap, mask: _detailMask && _detailMask.length, grid: GRID_W, ran: currentTick > tick };
            });
            console.log('match', i + 1, size, type, JSON.stringify(r));
            assert.equal(r.grid, Number(size));
            assert.equal(r.errors, 0, `match ${i + 1}: no frame failed`);
            assert.ok(r.ran, 'the match runs');
        }
        console.log('ok   matches one after another draw every frame');
    } finally { await browser.close(); server.close(); }
})().catch(e => { console.error('FAIL', e.message); process.exitCode = 1; });
