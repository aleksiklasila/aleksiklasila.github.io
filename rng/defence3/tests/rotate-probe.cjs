// Camera motion frame probe: a scene in headed Edge, real mouse input, frame intervals per motion.
//   NODE_PATH=Z:/data/Antigravity/resources/app/node_modules node tests/rotate-probe.cjs <scene under tests/> <outPrefix>
//   CASES=still,flick,slow,tilt,pan,zoom,still2  CASE_S=6  DSF=2.5  VIEW=1536x705  MODE=3d  QUERY=...
//   ZOOM=<camera zoom, else the scene's>  PROF=1 (page CPU profile per case)  TRACE=<case>  SHOT=1
//   A case may name its zoom: flick@0.6. LOOP_S=480 repeats the cases that long.
//   MATCHES=128:islands,64:maze  new matches through the menu instead of the scene (size:type, '-' for the menu's own),
//   each left by resigning to the main menu; the cases run in every match (named m1:flick, m2:flick ...).
//   STOP=1: the first case under 40 FPS or with a frame over 100 ms is run again under a trace, then the probe ends.
//   VARIANTS=<json file: name -> page code> and a case flick@1+name: A/B in one page (the code is run before its case).
//   yaws: a new angle every half second, the same views as a flick without the turning.
//   FS=1 (a real fullscreen window, no size emulation)  POS=-200,-1100 (a point on the wanted display)
//   JS=<code run in the page before the cases>  AFTER=<code run after each, its answer printed>
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const E = process.env, CASES = (E.CASES || 'still,flick,slow,tilt,pan,zoom,still2').split(',');
const CASE_MS = Number(E.CASE_S || 6) * 1000, DSF = Number(E.DSF || 2.5);
const [VW, VH] = (E.VIEW || '1536x705').split('x').map(Number);
const scene = process.argv[2], prefix = process.argv[3];
if (!scene || !prefix) { console.error('usage: rotate-probe.cjs <scene> <outPrefix>'); process.exit(2); }
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
    fs.readFile(path.resolve(root, name), (err, data) => {
        if (err) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'Content-Type': mime[path.extname(name)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
        res.end(data);
    });
});
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); };
const mean = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;

// Live GL objects and workers, from before the page's own scripts.
function census() {
    const C = window.__census = { live: {}, draws: 0, inst: 0, upload: 0, workers: 0, ended: 0, rafs: 0 };
    const P = WebGL2RenderingContext.prototype;
    for (const k of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Program', 'Query']) {
        const c = P['create' + k], d = P['delete' + k];
        C.live[k] = 0;
        P['create' + k] = function () { C.live[k]++; return c.apply(this, arguments); };
        P['delete' + k] = function (o) { if (o) C.live[k]--; return d.apply(this, arguments); };
    }
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const f = P[k], at = k === 'drawArraysInstanced' ? 3 : k === 'drawElementsInstanced' ? 4 : -1;
        P[k] = function () { C.draws++; if (at > 0) C.inst += arguments[at]; return f.apply(this, arguments); };
    }
    const W = window.Worker;
    window.Worker = class extends W { constructor(...a) { super(...a); C.workers++; } terminate() { C.ended++; return super.terminate(); } };
    const r = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => { C.rafs++; return r(f); };
}

function setup() {
    const W = window.__rp = { failed: 0, kinds: {}, on: false, raf: [], draws: [], gpu: [], input: [], loaf: [] };
    const raf = ts => { if (W.on) W.raf.push(ts); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    // Completed frames only, as the game's own FPS counter: one that threw was drawn half.
    const f = processRenderFrame;
    processRenderFrame = function () {
        const a = performance.now();
        try {
            const r = f.apply(this, arguments);
            if (W.on) W.draws.push([a, performance.now() - a]);
            return r;
        } catch (e) {
            W.failed++;
            const k = String(e && e.stack || e).split('\n').slice(0, 3).map(l => l.trim().replace(/http\S*\/src\//, '').replace(/\?v=[^:]*/, '')).join(' < ');
            W.kinds[k] = (W.kinds[k] || 0) + 1;
            throw e;
        }
    };
    // Every raw GPU time, not the smoothed one. Results arrive a few frames late.
    const P = WebGL2RenderingContext.prototype, gq = P.getQueryParameter;
    P.getQueryParameter = function (query, name) {
        const v = gq.apply(this, arguments);
        if (W.on && name === this.QUERY_RESULT) W.gpu.push(Number(v) / 1e6);
        return v;
    };
    // Event creation to the end of its handlers: input queued behind long tasks shows here.
    window.addEventListener('mousemove', e => { if (W.on) W.input.push(performance.now() - e.timeStamp); });
    try {
        new PerformanceObserver(l => { if (W.on) for (const e of l.getEntries()) W.loaf.push({ t: e.startTime, dur: e.duration, render: e.renderStart, style: e.styleAndLayoutStart, scripts: e.scripts.map(s => [s.invoker, s.sourceFunctionName, +s.duration.toFixed(1), +s.forcedStyleAndLayoutDuration.toFixed(1)]) }); }).observe({ type: 'long-animation-frame' });
    } catch (e) { /* not in this browser */ }
}

(async () => {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...(E.POS ? [`--window-position=${E.POS}`] : [])] });
    try {
        const page = await (await browser.newContext(E.FS ? { viewport: null } : { viewport: { width: VW, height: VH }, deviceScaleFactor: DSF })).newPage();
        const variants = E.VARIANTS ? JSON.parse(fs.readFileSync(E.VARIANTS, 'utf8')) : {};
        const matches = E.MATCHES ? E.MATCHES.split(',') : null;
        await page.addInitScript(census);
        page.on('dialog', d => d.accept()); // The resign confirmation.
        const errors = [];
        page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
        await page.goto(`http://127.0.0.1:${server.address().port}/index.html${E.QUERY ? '?' + E.QUERY : ''}`, { waitUntil: 'load', timeout: 180000 });
        await page.waitForFunction(() => typeof restoreSoloGameSnapshot === 'function');
        let t0 = Date.now();
        const newMatch = async spec => {
            const [size, type] = spec.split(':');
            t0 = Date.now();
            if (size !== '-') await page.selectOption('#cfg-mapsize', size);
            if (type) await page.selectOption('#cfg-map-type', type);
            await page.click('#btn-play-offline');
            await page.getByText('New', { exact: true }).click();
            await page.waitForFunction(() => gameStarted && renderer3dInstance && currentTick >= 20 && document.getElementById('match-load-overlay').style.display === 'none' && viewW > 0, null, { timeout: 300000, polling: 100 });
            await page.evaluate(m => setRenderDimensionMode(m), E.MODE || '3d');
            console.log('match', spec, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await page.evaluate(() => ({ grid: [GRID_W, GRID_H], type: MAP_TYPE, void: VOID_DENSITY, pop: CONFIG_MAX_POP, tick: currentTick, census: __census }))));
        };
        if (matches) await newMatch(matches[0]);
        else { await page.evaluate(async s => restoreSoloGameSnapshot(await readSoloGameSnapshotFile(await (await fetch('tests/' + s)).blob())), scene);
        await page.waitForFunction(() => simClientStats().appliedTick >= 20 && renderer3dInstance && document.getElementById('match-load-overlay').style.display === 'none', null, { timeout: 900000, polling: 250 }); }
        console.log('loaded', ((Date.now() - t0) / 1000).toFixed(1) + 's');
        const cdp = await page.context().newCDPSession(page);
        if (E.FS) {
            await page.click('#btn-fullscreen');
            const { windowId } = await cdp.send('Browser.getWindowForTarget');
            await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } }).catch(e => console.log('fullscreen', e.message));
            await page.waitForFunction(() => document.fullscreenElement && innerHeight >= screen.height - 4, null, { timeout: 15000 });
        }
        await page.evaluate(setup);
        await page.evaluate(([m, z]) => {
            setRenderDimensionMode(m);
            if (z) { const cx = camera.x + viewW / camera.zoom / 2, cy = camera.y + viewH / camera.zoom / 2; camera.zoom = z; if (typeof camera.targetZoom === 'number') camera.targetZoom = z; camera.x = cx - viewW / z / 2; camera.y = cy - viewH / z / 2; }
        }, [E.MODE || '3d', Number(E.ZOOM) || 0]);
        if (E.JS) console.log('JS', JSON.stringify(await page.evaluate(E.JS)));
        const info = await page.evaluate(() => {
            const r = document.getElementById('game-area').getBoundingClientRect(), R = renderer3dInstance, g = R.gl.getExtension('WEBGL_debug_renderer_info');
            return { area: [r.left, r.top, r.width, r.height], canvas: [R.gl.drawingBufferWidth, R.gl.drawingBufferHeight], dpr: devicePixelRatio, screen: [screen.width, screen.height], lowLatencyCopy: typeof _llCopy !== 'undefined' && !!_llCopy && _llCopy.on, zoom: camera.zoom, options: graphicsOptions, gpu: g && R.gl.getParameter(g.UNMASKED_RENDERER_WEBGL) };
        });
        console.log('info', JSON.stringify(info));
        const [L, T, WW, HH] = info.area, cx = L + WW / 2, cy = T + HH / 2;
        if (E.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
        const out = [];
        for (let m = 0; m < (matches ? matches.length : 1); m++) {
        if (m) {
            await page.click('#btn-resign');
            await page.locator('#go-btn-main-menu').click({ timeout: 30000 });
            await page.waitForFunction(() => !gameStarted);
            await newMatch(matches[m]);
        }
        const loopStart = performance.now(), todo = CASES.map(c => matches ? `m${m + 1}:${c}` : c);
        let traced = E.TRACE || '', round = 0;
        while (todo.length) {
            const name = todo.shift(), [plain, variant] = name.replace(/^m\d+:/, '').split('+'), [c, zoom] = plain.split('@'), file = name.replace(/[:@+]/g, '-');
            if (variant) await page.evaluate(variants[variant]);
            if (zoom) await page.evaluate(z => { const cx = camera.x + viewW / camera.zoom / 2, cy = camera.y + viewH / camera.zoom / 2; camera.zoom = z; if (typeof camera.targetZoom === 'number') camera.targetZoom = z; camera.x = cx - viewW / z / 2; camera.y = cy - viewH / z / 2; }, Number(zoom));
            await page.mouse.move(cx, cy);
            const s0 = await page.evaluate(() => { const W = __rp; for (const k of ['raf', 'draws', 'gpu', 'input', 'loaf']) W[k].length = 0; W.on = true; return { t: performance.now(), tick: simClientStats().appliedTick, census: structuredClone(__census) }; });
            if (E.PROF) await cdp.send('Profiler.start');
            if ((traced === name || (E.TRACE || '').split(',').includes(name))) await browser.startTracing(page, { path: `${prefix}-${file}.trace.json`, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'disabled-by-default-v8.gc', 'gpu', 'cc', 'viz', 'toplevel', 'blink.user_timing', 'disabled-by-default-gpu.service'] });
            const drag = c === 'flick' || c === 'slow' || c === 'tilt';
            if (drag) await page.mouse.down({ button: 'middle' });
            const a = performance.now();
            let sent = 0;
            while (performance.now() - a < CASE_MS) {
                const t = (performance.now() - a) / 1000;
                // flick: across 60% of the view and back, 2.5 times a second, as a hand does it.
                if (c === 'flick') await page.mouse.move(cx + WW * .3 * Math.sin(t * Math.PI * 5), cy + 12 * Math.sin(t * 7));
                else if (c === 'slow') await page.mouse.move(cx + WW * .3 * Math.sin(t * .8), cy);
                else if (c === 'tilt') await page.mouse.move(cx, cy + HH * .3 * Math.sin(t * 3));
                else if (c === 'yaws') { await page.evaluate(k => { renderer3dInstance.orbitYaw = k * 2.4; }, Math.floor(t * 2)); await new Promise(r => setTimeout(r, 40)); }
                else if (c === 'pan') await page.evaluate(v => { camera.x += v / camera.zoom; }, 14 * Math.sin(t * 2));
                else if (c === 'zoom') { await page.mouse.wheel(0, Math.sin(t * 2.5) > 0 ? 60 : -60); await new Promise(r => setTimeout(r, 30)); }
                else await new Promise(r => setTimeout(r, 50));
                sent++;
                if (c !== 'zoom') await new Promise(r => setTimeout(r, 4));
            }
            if (drag) await page.mouse.up({ button: 'middle' });
            if ((traced === name || (E.TRACE || '').split(',').includes(name))) await browser.stopTracing();
            if (E.PROF) fs.writeFileSync(`${prefix}-${file}.cpuprofile`, JSON.stringify((await cdp.send('Profiler.stop')).profile));
            const r = await page.evaluate(() => { const W = __rp; W.on = false; return { t: performance.now(), tick: simClientStats().appliedTick, raf: W.raf.slice(), draws: W.draws.slice(), gpu: W.gpu.slice(), input: W.input.slice(), loaf: W.loaf.slice(), units: units.length }; });
            const diff = a => a.slice(1).map((v, i) => v - a[i]), s = (r.t - s0.t) / 1000;
            const di = diff(r.draws.map(d => d[0])), cpu = r.draws.map(d => d[1]);
            const [mem, cen] = await page.evaluate(() => [performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, structuredClone(__census)]);
            const failed = await page.evaluate(() => { const r = { failed: __rp.failed, kinds: __rp.kinds }; __rp.failed = 0; __rp.kinds = {}; return r; });
            const upBytes = await page.evaluate(() => { const b = (renderer3dInstance.columnUploadStats || {}).bytes || 0, d = b - (window.__upBytes || 0); window.__upBytes = b; return d; });
            const glCalls = await page.evaluate(() => { const g = window.__glCalls; window.__glCalls = g && {}; return g; });
            const nd = Math.max(1, r.draws.length), per = k => +((cen[k] - s0.census[k]) / nd).toFixed(1);
            const res = { case: name, at: Math.round((performance.now() - loopStart) / 1000), heapMB: mem, fps: +(r.draws.length / s).toFixed(1), raf: +(r.raf.length / s).toFixed(1), p50: q(di, .5), p95: q(di, .95), p99: q(di, .99), max: q(di, 1), over33: di.filter(v => v > 33).length, cpuMean: mean(cpu), cpuP95: q(cpu, .95), cpuMax: q(cpu, 1), gpuMean: mean(r.gpu), gpuP95: q(r.gpu, .95), gpuMax: q(r.gpu, 1), gpuN: r.gpu.length, inputP50: q(r.input, .5), inputMax: q(r.input, 1), inputs: r.input.length, sent, ...(glCalls ? { glCalls: Object.fromEntries(Object.entries(glCalls).map(([k, v]) => [k, +(v / nd).toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 30)) } : {}), unitUploadMB: +(upBytes / 1e6).toFixed(1), failedFrames: failed.failed, failures: failed.kinds, drawCalls: per('draws'), instances: per('inst'), rafsPerFrame: per('rafs'), workers: cen.workers - cen.ended, gl: cen.live, tps: +((r.tick - s0.tick) / s).toFixed(1), units: r.units };
            out.push(res); console.log(JSON.stringify(res));
            fs.writeFileSync(`${prefix}-${file}.json`, JSON.stringify(r));
            if (E.STOP && traced !== name && (res.fps < 40 || res.max > 100)) { traced = name; todo.length = 0; todo.push(name); }
            else if (!todo.length && traced !== name && performance.now() - loopStart < Number(E.LOOP_S || 0) * 1000) { round++; todo.push(...CASES.map(c => matches ? `m${m + 1}:${c}` : c)); }
            if (E.AFTER) console.log('AFTER', name, JSON.stringify(await page.evaluate(E.AFTER)));
            if (E.SHOT) await page.screenshot({ path: `${prefix}-${file}.png`, scale: 'css' });
        }
        }
        fs.writeFileSync(`${prefix}-summary.json`, JSON.stringify({ scene, info, out, errors }, null, 1));
        console.log('errors', JSON.stringify(errors.slice(0, 6)));
    } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; server.close(); });
