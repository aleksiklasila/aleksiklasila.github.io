'use strict';
// A new game is the first game again: one map and seed, held at its start, looks the same as the page's first match
// and after others left by the menu (2D and 3D, near and far, the minimap and the ground's own picture). What a later
// match may keep is the baked models and compiled shaders. (A 64-tile map after a 128-tile one kept its ground: both
// pictures are 2048 px.)
//   node tests/new-game-is-fresh.test.cjs     (HEADED=1 to watch; OUT=<dir>: the pictures)
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { loadPlaywright, startServer } = require('./perf-fuzz/env.cjs');
// Every top-level name of the page's scripts.
const NAMES = [...fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').matchAll(/src="\.\/(src\/[^"?]+)/g)].map(m => m[1]).filter(f => !/_bin\.js$/.test(f)).flatMap(f =>
    [...fs.readFileSync(path.join(__dirname, '..', f), 'utf8').matchAll(/^(?:let|const|var) ([^=;]+)/gm)].flatMap(m => m[1].split(',').map(n => [f, n.trim()])).filter(([, n]) => /^[A-Za-z_$][\w$]*$/.test(n)));
const SEED = 1766000000000, LAST = ['64', 'islands'];
const PAGES = { first: [LAST], again: [LAST], 'after 128': [['128', 'maze'], LAST], 'after 32 and 128': [['32', 'circle'], ['128', 'rivers'], LAST] };
async function play(browser, base, matches) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), out = { starts: [], shots: {}, errors: [] };
    page.on('pageerror', e => out.errors.push(String(e && e.message)));
    page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) out.errors.push(m.text().slice(0, 200)); });
    page.on('dialog', d => d.accept()); // The resign confirmation.
    await page.goto(base + '/index.html?simauto=0', { waitUntil: 'load', timeout: 120000 });
    for (const [i, [size, type]] of matches.entries()) {
        if (i) { await page.click('#btn-resign'); await page.click('#go-btn-main-menu', { timeout: 30000 }); await page.waitForFunction(() => !gameStarted); }
        const last = i === matches.length - 1;
        await page.selectOption('#cfg-mapsize', size);
        await page.selectOption('#cfg-map-type', type);
        // The same map; the last match held before its first tick.
        await page.evaluate(([seed, hold]) => {
            const now = window.__now || (window.__now = Date.now);
            Date.now = () => seed;
            if (hold) window.matchInitializationCanRunTick = matchInitializationCanRunTick = () => false;
            window.__at = performance.now();
        }, [SEED, last]);
        await page.click('#btn-play-offline');
        await page.getByText('New', { exact: true }).click();
        await page.waitForFunction(() => gameStarted && grid.length === GRID_H && units.length > 0, null, { timeout: 300000, polling: 50 });
        out.starts.push(Math.round(await page.evaluate(() => { Date.now = window.__now; return performance.now() - window.__at; })));
        if (!last) { await page.waitForFunction(() => currentTick >= 20, null, { timeout: 120000 }); await page.evaluate(async () => { for (const m of ['3d', '2d']) { setRenderDimensionMode(m); for (let k = 0; k < 30; k++) await new Promise(requestAnimationFrame); } }); }
    }
    await page.waitForFunction(() => (window.__held = window.__held || { n: 0, at: performance.now() }, _staticCacheCommitVersion > 0 && simClientWorldReady() && !selectionPrewarmBusy() && !viewSweepBusy() && _selPrewarm && _selPrewarm.done && _viewSweep && _viewSweep.done && !_buildMenuNeedsRefresh && performance.now() - window.__held.at > 1000), null, { timeout: 60000, polling: 100 });
    await page.addStyleTag({ content: '#match-load-overlay { visibility: hidden !important; } * { transition: none !important; animation: none !important; } #hud-fps { display: none !important; }' });
    out.values = await page.evaluate(names => {
        const num = v => Object.is(v, NaN) ? 'NaN' : String(v);
        const look = (v, depth) => {
            if (v === null || typeof v !== 'object') return typeof v === 'function' ? 'function' : typeof v === 'string' ? JSON.stringify(v.slice(0, 60)) : num(v);
            if (ArrayBuffer.isView(v)) { let h = 7; const n = Math.min(v.length || 0, 1 << 20); for (let i = 0; i < n; i++) h = (Math.imul(h, 31) + v[i] * 16) | 0; return v.constructor.name + v.length + ':' + h; }
            if (v instanceof Map || v instanceof Set) return v.constructor.name + v.size;
            if (v instanceof Node || v instanceof Worker) return v.constructor.name;
            if (Array.isArray(v)) return '[' + v.length + (depth ? ':' + v.slice(0, 12).map(x => look(x, depth - 1)).join() : '') + ']';
            if (!depth) return '{}';
            return '{' + Object.keys(v).slice(0, 60).map(k => { let x; try { x = look(v[k], depth - 1); } catch { x = '!'; } return k + ':' + x; }).join() + '}';
        };
        const o = {}; for (const [f, n] of names) { let v; try { v = (0, eval)(n); } catch { continue; } try { o[f + ' ' + n] = look(v, 2).slice(0, 4000); } catch { } }
        return o;
    }, NAMES);
    out.state = await page.evaluate(() => ({ tick: currentTick, grid: GRID_W, errors: runtimeErrorCount, overlay: document.getElementById('match-load-overlay').style.display }));
    for (const [name, mode, zoom] of [['2d far', '2d', .35], ['2d near', '2d', 1], ['3d far', '3d', .35], ['3d near', '3d', 1]]) {
        await page.mouse.move(700, 250);
        await page.evaluate(async ([mode, zoom]) => {
            bb.thingsTick = -1; // (The bar counts once a tick, and none runs here.)
            fullVisibility = true; setRenderDimensionMode(mode);
            camera.zoom = zoom; if ('targetZoom' in camera) camera.targetZoom = zoom;
            camera.x = (WORLD_W - viewW / zoom) / 2; camera.y = (WORLD_H - viewH / zoom) / 2;
            for (let k = 0; k < 90; k++) await new Promise(requestAnimationFrame);
        }, [mode, zoom]);
        out.shots[name] = await page.screenshot();
    }
    out.shots.ground = Buffer.from(await page.evaluate(() => _combinedBgCanvas.toDataURL('image/png').split(',')[1]), 'base64');
    await page.close();
    return out;
}
// The share of pixels that differ clearly, decoded in a page.
const differ = (page, a, b) => page.evaluate(async ([a, b]) => {
    const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const A = await px(a), B = await px(b); let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 48) n++;
    return n / (A.length / 4);
}, [a.toString('base64'), b.toString('base64')]);
(async () => {
    const { server, base } = await startServer();
    const browser = await loadPlaywright().chromium.launch({ channel: 'msedge', headless: !process.env.HEADED });
    const bad = [];
    try {
        const R = {}, cmp = await browser.newPage();
        const all = Object.entries(PAGES), runs = {};
        for (let i = 0; i < all.length; i += 2) for (const [name, r] of await Promise.all(all.slice(i, i + 2).map(async ([name, matches]) => [name, await play(browser, base, matches)]))) runs[name] = r;
        for (const [name] of all) {
            const r = R[name] = runs[name];
            for (const e of new Set(r.errors)) bad.push(name + ': ' + e);
            if (process.env.OUT) for (const k in r.shots) fs.writeFileSync(path.join(process.env.OUT, `${name}-${k}.png`.replace(/ /g, '_')), r.shots[k]);
            const d = {}; for (const k in r.shots) d[k] = +((await differ(cmp, R.first.shots[k], r.shots[k])) * 100).toFixed(3);
            console.log(name.padEnd(17), 'starts ms', r.starts.join(', '), '|', JSON.stringify(r.state), '| % of pixels unlike the first match', JSON.stringify(d));
            // What differs from the first match, and not between two first ones.
            if (name !== 'first' && name !== 'again') {
                const left = Object.keys(r.values).filter(k => r.values[k] !== R.first.values[k] && R.first.values[k] === R.again.values[k]);
                console.log('  ' + left.length + ' of ' + Object.keys(r.values).length + ' values unlike a first match');
                if (process.env.OUT) fs.writeFileSync(path.join(process.env.OUT, name.replace(/ /g, '_') + '-state.txt'), left.map(k => k + '\n   first ' + R.first.values[k].slice(0, 260) + '\n   later ' + r.values[k].slice(0, 260)).join('\n'));
            }
            if (r.state.errors) bad.push(`${name}: ${r.state.errors} failed frames`);
            for (const k in d) if (d[k] > .05) bad.push(`${name}, ${k}: ${d[k]}% of the picture differs`);
        }
    } finally { await browser.close(); server.close(); }
    assert.deepEqual(bad, []);
    console.log('PASS new-game-is-fresh');
})().catch(e => { console.error('FAIL', e.message); process.exitCode = 1; });
