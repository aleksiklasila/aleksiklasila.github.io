'use strict';
// Player actions in a real multiplayer match (Edge tabs, simulation workers,
// the real GUI; the network tests/browser-fake-peer.js with a one-way delay):
// each action is done with the mouse on each player in turn, and checked for
// what the player sees (the control follows at once and stays) and what the
// match does (every peer applies it, the same).
//   node tests/browser-mp-actions.cjs [fixture] [--delay=40] [--only=research] [--headed]
// Writes tests/browser-mp-actions-results.json.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const fixture = args.find(a => !a.startsWith('--')) || '10000-160.json';
const opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const DELAY = Number(opt('delay') ?? 40), ONLY = opt('only'), want = st => !ONLY || ONLY.split(',').includes(st), HEADED = args.includes('--headed') || process.env.HEADED === '1';

const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (error, data) => {
        if (error) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' })[path.extname(file)] || 'application/octet-stream',
            'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }).end(data);
    });
});

const results = [];
let stillOf = async () => '';
const fail = (name, page, msg, extra) => { results.push({ name, page, ok: false, msg, ...extra }); console.log('FAIL', name, page, msg, extra ? JSON.stringify(extra).slice(0, 600) : ''); };
const pass = (name, page, extra) => { results.push({ name, page, ok: true, ...extra }); console.log('ok  ', name, page, extra ? JSON.stringify(extra).slice(0, 300) : ''); };

(async () => {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const browser = await chromium.launch({ channel: 'msedge', headless: !HEADED, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    const context = await browser.newContext({ viewport: { width: 1400, height: 860 } });
    await context.addInitScript(`window.__fakePeerDelayMs = ${DELAY};`);
    await context.addInitScript({ path: path.join(__dirname, 'browser-fake-peer.js') });
    // (Where a page stood still: frames over 400 ms apart and the main thread's tasks over 200 ms, by the clock both pages share.)
    await context.addInitScript(() => {
        const G = window.__still = { frames: [], tasks: [], last: 0, n: 0 };
        const now = () => performance.timeOrigin + performance.now(), keep = (l, v) => { l.push(v); if (l.length > 400) l.shift(); };
        const raf = () => { const t = now(); if (G.last && t - G.last > 400) keep(G.frames, [Math.round(G.last), Math.round(t - G.last), document.visibilityState[0]]); G.last = t; G.n++; requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
        try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 200) keep(G.tasks, [Math.round(performance.timeOrigin + e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { }
    });
    const pages = [], errors = [];
    const open = async (name, url) => {
        const page = await context.newPage();
        page.on('pageerror', e => errors.push(name + ': ' + e.message.slice(0, 300)));
        page.on('console', m => { if (m.type() === 'error' && !/favicon|404|Permissions policy violation: compute-pressure/.test(m.text())) errors.push(name + ' console: ' + m.text().slice(0, 300)); });
        page.on('dialog', d => d.dismiss().catch(() => { }));
        await page.goto(url);
        page.__name = name;
        pages.push(page);
        return page;
    };
    const host = await open('host', base + '/index.html');
    await host.evaluate(async fixture => {
        const data = await (await fetch('tests/' + fixture)).json();
        applyMainMenuSettingsSnapshot(data);
        loadOrCreateLocalIdentity(); hostOnlineGame();
    }, fixture);
    await host.waitForFunction(() => !!myPeerId, {}, { timeout: 20000 });
    const hostId = await host.evaluate(() => myPeerId);
    const guest = await open('guest', `${base}/index.html?game=${hostId}&room=${hostId}`);
    await guest.evaluate(hostId => { loadOrCreateLocalIdentity(); joinGame(hostId); }, hostId);
    // (--mate: a third tab on the host's team (the same lobby color): teammates share the team's player.)
    let mate = null;
    if (args.includes('--mate')) { mate = await open('mate', `${base}/index.html?game=${hostId}&room=${hostId}`); pages.pop(); await mate.evaluate(hostId => { loadOrCreateLocalIdentity(); joinGame(hostId); }, hostId); }
    const allPages = mate ? [host, guest, mate] : pages;
    await host.waitForFunction(n => lobbyPlayers.length >= n && connections.length >= n - 1, allPages.length, { timeout: 30000 });
    if (mate) await mate.evaluate(() => { const me = lobbyPlayers.find(p => p.peerId === myPeerId); if (me) { me.color = TEAM_PRESET_COLORS[0]; connections[0].send({ type: 'LOBBY_UPDATE_SELF', name: me.name, color: me.color }); } });
    for (let i = 0; i < pages.length; i++) {
        await pages[i].evaluate(i => {
            const me = lobbyPlayers.find(p => p.peerId === myPeerId);
            if (!me) return;
            me.color = TEAM_PRESET_COLORS[i];
            if (isHost) broadcastLobbyState(true); else connections[0].send({ type: 'LOBBY_UPDATE_SELF', name: me.name, color: me.color });
        }, i);
    }
    await host.waitForTimeout(1500);
    await host.evaluate(() => startHostedGame());
    // (Input released: the start's initialization done, its overlay gone; a click before lands on the overlay.)
    for (const p of allPages) await p.waitForFunction(() => gameStarted && !matchStartWaitingForReady && currentTick > 30 && !(typeof matchInitializationBlocksInput === 'function' && matchInitializationBlocksInput()), {}, { timeout: 180000 });
    console.log('match running', JSON.stringify(await Promise.all(allPages.map(p => p.evaluate(() => ({ me: localPlayerId, tick: currentTick, mp: isMultiplayer, host: isHost, worker: typeof _simClient !== 'undefined' && !!_simClient }))))));

    const other = p => pages.find(x => x !== p);
    const both = (fn, arg) => Promise.all(pages.map(p => p.evaluate(fn, arg)));
    // (fn's value on both pages at one applied tick: each page sampled until a tick both saw.)
    const pairAt = async (fn, arg) => {
        const src = fn.toString(), seen = pages.map(() => new Map()); let found = null; const t0 = Date.now();
        await Promise.all(pages.map(async (p, k) => { while (!found && Date.now() - t0 < 5000) {
            const d = await p.evaluate(([src, arg]) => ({ tick: typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.appliedTick) ? _simClient.appliedTick : currentTick, v: (0, eval)('(' + src + ')')(arg) }), [src, arg]);
            seen[k].set(d.tick, d.v); if (seen[1 - k].has(d.tick) && !found) found = k === 0 ? [d.v, seen[1].get(d.tick)] : [seen[0].get(d.tick), d.v]; await p.waitForTimeout(3); } }));
        return found;
    };
    // A peer's view of player `owner`'s research level for a stat, and R.
    const depthOn = (p, owner, s) => p.evaluate(([o, s]) => ({ tick: currentTick, depth: 0, level: getPlayerResearchLevel(o, s.kind, s.key, s.statKey), R: Math.floor(getPlayerResearchPoints(o)) }), [owner, s]);
    // (The level a buy of the stats toward `to` brings them to with the R the page sees now: the lowest of theirs. More R
    // may arrive before the order runs: the level ends between this and `to`.)
    // (The researchers make R as the match runs, from 0 at its start: waited for, up to 3 min, until it covers a level of the stats.)
    const waitR = async (p, owner, stats) => { const t0 = Date.now(); while (Date.now() - t0 < 180000) { const ok = await p.evaluate(([o, stats]) => { const lv = Math.min(...stats.map(s => getPlayerResearchLevel(o, s.kind, s.key, s.statKey))); return researchBuyPlan(o, stats, lv + 1, getPlayerResearchPoints(o)).bought > 0; }, [owner, stats]); if (ok) return Date.now() - t0; await p.waitForTimeout(500); }
        console.log('no R', p.__name, JSON.stringify(await p.evaluate(o => ({ o, tick: currentTick, R: getPlayerResearchPoints(o), energy: players[o] && players[o].energy,
            labs: collectorSpawners.filter(s => s && s.type === 'research' && s.owner === o).map(s => ({ on: s.autoResearchEnabled, uc: s.underConstruction, e: s.energy, q: s.queueEnabled })),
            researchers: units.filter(u => u && !u.dead && u.owner === o && u.workerType === 'researcher').length,
            types: [...new Set(units.filter(u => u && u.owner === o).map(u => u.unitType))] }), owner)));
        return -1; };
    const buyPlan = async (p, owner, stats, to) => { await waitR(p, owner, stats);
        return p.evaluate(([o, stats, to]) => { const pl = researchBuyPlan(o, stats, to, getPlayerResearchPoints(o)); return { want: pl.levels.length ? Math.min(...pl.levels) : 0, R: Math.floor(getPlayerResearchPoints(o)) }; }, [owner, stats, to]); };

    // ---- research: the info panel's stat slider ----
    const researchSlider = async page => {
        const name = 'research-slider';
        const me = await page.evaluate(() => localPlayerId);
        const lab = await page.evaluate(() => {
            const r = collectorSpawners.find(s => s && s.type === 'research' && s.owner === localPlayerId && s.energy > 0 && !s.underConstruction);
            if (!r) return null;
            selectedUnits = []; selectedEntities = [r]; activeSubGroups = {};
            updateInfoPanel();
            return { gx: r.gx, gy: r.gy };
        });
        if (!lab) return fail(name, page.__name, 'no research lab of this player');
        await page.waitForTimeout(300);
        // The first visible thing button, pressed if it is not picked.
        const thing = page.locator('.info-research-thing-btn:visible').first();
        if (!(await thing.count())) return fail(name, page.__name, 'no thing buttons');
        if (!(await thing.evaluate(b => b.classList.contains('info-thing-btn-selected')))) await thing.click();
        await page.waitForTimeout(300);
        const row = page.locator('.ipr-stat:visible').first();
        const slider = row.locator('input.count-slider');
        const spec = JSON.parse(await slider.getAttribute('data-count-spec'));
        const stat = spec.stats[0];
        const before = await depthOn(page, me, stat);
        const v0 = Number(await slider.inputValue());
        const target = Math.min(10, v0 + 3);
        const plan = await buyPlan(page, me, [stat], target);
        if (plan.want <= v0) return fail(name, page.__name, 'no R for a level', { v0, target, plan });
        const box = await slider.boundingBox();
        const x = box.x + 2 + (box.width - 4) * target / 10, y = box.y + box.height / 2;
        const t0 = Date.now();
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up();
        // Sampled: what the slider shows, the page's depth, the other peer's.
        const trace = [];
        for (let i = 0; i < 40; i++) {
            const s = await slider.evaluate(i => ({ v: Number(i.value), attr: Number(i.getAttribute('value')), out: i.parentElement.querySelector('output').textContent, dis: i.disabled }));
            const d = await depthOn(page, me, stat), o = await depthOn(other(page), me, stat);
            trace.push({ ms: Date.now() - t0, ...s, d: d.level + d.depth, dt: d.tick, od: o.level + o.depth, ot: o.tick });
            await page.waitForTimeout(100);
        }
        const want = plan.want;
        const end = trace[trace.length - 1];
        // (The thumb: at the level the R reaches from the click on, never back at the old level.)
        const shownWrong = trace.filter(t => t.v < want || t.v > target);
        const extra = { stat: stat.kind + ':' + stat.key + ':' + stat.statKey, before, target, want, end, firstSamples: trace.slice(0, 6), wrong: shownWrong.length };
        if (end.d !== end.od || end.d < want || end.d > target) return fail(name, page.__name, `level here ${end.d} there ${end.od}, want ${want}..${target}`, { ...extra, trace });
        if (end.v !== end.d) return fail(name, page.__name, `slider shows ${end.v}, level ${end.d}`, { ...extra, trace });
        if (shownWrong.length) return fail(name, page.__name, `slider outside ${want}..${target} in ${shownWrong.length}/${trace.length} samples`, { ...extra, trace });
        pass(name, page.__name, extra);
    };

    if (ONLY === 'explore') {
        console.log(JSON.stringify(await host.evaluate(() => {
            const all = [...barracks, ...collectorSpawners, ...towers].filter(e => e && e.owner === localPlayerId);
            const types = {};
            for (const e of all) { const t = e.type || e.constructor.name; if (!types[t]) types[t] = { n: 0, keys: Object.keys(e).filter(k => typeof e[k] !== 'function' && typeof e[k] !== 'object').slice(0, 80) }; types[t].n++; }
            const u = units.find(u => u && u.owner === localPlayerId && !u.dead && !u.workerType);
            return { types, unitKeys: u ? Object.keys(u).slice(0, 80) : null, nUnits: units.length };
        }), null, 0));
    }
    // The researchers sent to a lab, as a player does: a match's starting researchers stand where it put them, and on this
    // fixture (10k population, full: its labs' queues spawn none) the host's stood ~10 tiles from its labs, past their
    // auto search's area steps (2): idle, no R in minutes. All its researchers selected, a right click on its lab
    // nearest them (workerAssign, rally semantics: the rest find work at the labs near it).
    const sendResearchers = async page => {
        const at = await page.evaluate(() => {
            const rs = units.filter(u => u && !u.dead && u.owner === localPlayerId && u.workerType === 'researcher');
            if (!rs.length) return null;
            let cx = 0, cy = 0; for (const u of rs) { cx += u.x; cy += u.y; } cx /= rs.length; cy /= rs.length;
            let best = null, bd = Infinity;
            for (const s of collectorSpawners) if (s && s.type === 'research' && s.owner === localPlayerId && !s.underConstruction && s.energy > 0) {
                const d = Math.hypot(s.gx * TILE + TILE / 2 - cx, s.gy * TILE + TILE / 2 - cy); if (d < bd) { bd = d; best = s; } }
            if (!best) return null;
            selectedEntities = []; activeSubGroups = {}; selectedUnits = rs; updateInfoPanel();
            const wx = best.gx * TILE + TILE / 2, wy = best.gy * TILE + TILE / 2;
            if (typeof setRenderDimensionMode === 'function' && renderDimensionMode !== '2d') setRenderDimensionMode('2d');
            camera.zoom = 1; camera.x = wx - viewW / 2; camera.y = wy - viewH / 2; if (typeof clampCamera === 'function') clampCamera();
            const r = document.getElementById('game-area').getBoundingClientRect();
            window.__sendActs = []; if (!window.__sendHook) { window.__sendHook = true; const q = queueAction; queueAction = function (a) { window.__sendActs.push(a && a.action + ':' + (a.mode || '') + ':' + (a.groups && a.groups[0] && a.groups[0].targetType || '')); return q.apply(this, arguments); }; }
            return { n: rs.length, d: Math.round(bd / TILE), lab: [best.gx, best.gy], cam: [camera.x, camera.y, camera.zoom], x: (wx - camera.x) * camera.zoom + r.left, y: (wy - camera.y) * camera.zoom + r.top };
        });
        if (!at) return console.log('researchers not sent', page.__name);
        await page.waitForTimeout(200);
        const hit = await page.evaluate(a => { const e = document.elementFromPoint(a.x, a.y); return { el: e && (e.id || e.className || e.tagName), cam: [camera.x, camera.y, camera.zoom], sweep: typeof viewSweepBusy === 'function' && viewSweepBusy(), sel: selectedUnits.length }; }, at);
        await page.mouse.click(at.x, at.y, { button: 'right' });
        await page.waitForTimeout(300);
        await page.keyboard.press('Escape');
        console.log('researchers sent', page.__name, JSON.stringify({ n: at.n, tiles: at.d, lab: at.lab, at: [Math.round(at.x), Math.round(at.y)], cam: at.cam, hit, acts: await page.evaluate(() => window.__sendActs) }));
        // (The match runs: nothing of its loading may cover it (2026-12-18: the view sweep's overlay, 6 of 6 runs).)
        if (!(await page.evaluate(() => window.__sendActs.length))) fail('researchers order', page.__name, 'the right click gave no order', hit);
    };
    const playFrom = Date.now();
    if (want('research') || want('sweep') || want('bb') || want('more')) for (const page of pages) await sendResearchers(page);
    for (const page of pages) {
        if (want('research')) await researchSlider(page);
    }

    // ---- every info panel control of every kind of own structure ----
    // The commands a page gives, recorded (queueAction wrapped).
    for (const p of allPages) await p.evaluate(() => {
        if (window.__acts) return;
        window.__acts = [];
        const q = queueAction;
        queueAction = function (a) { try { window.__acts.push(JSON.parse(JSON.stringify(a, (k, v) => typeof v === 'string' && v.length > 200 ? v.slice(0, 200) : v))); } catch { } return q.apply(this, arguments); };
    });
    // What a command can change, as the page shows it: a structure's flags,
    // levels, queue, rally; its owner's research queue, levels and boosts.
    const digestFn = ([gx, gy, owner, ids]) => {
        if (ids) {
            const byId = new Map(); for (const u of units) if (u && !u.dead && ids.includes(u.id)) byId.set(u.id, u);
            const s = ids.map(id => { const u = byId.get(id); return u ? (u.holdPosition ? 'H' : 'h') + (u.commandState | 0) : 'x'; }).join('');
            const tick = typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.appliedTick) ? _simClient.appliedTick : currentTick;
            return { tick, s, rq: '', rqn: 0, lv: 0, boosts: '', drain: 0 };
        }
        const e = typeof getTileEntityRef === 'function' ? getTileEntityRef(gx, gy) : null;
        const s = e ? ['type', 'level', 'stacks', 'manualStacks', 'markedForSalvage', 'autoUpgradeEnabled', 'autoStackEnabled', 'buildEnabled', 'queueEnabled', 'autoResearchEnabled', 'rallyX', 'rallyY', 'underConstruction']
            .map(k => k + '=' + (typeof e[k] === 'number' ? Math.round(e[k] * 100) / 100 : e[k])).join(',') + ',q=' + (e.spawnQueue ? e.spawnQueue.length : '-') : 'none';
        const p = players[owner];
        const tick = typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.appliedTick) ? _simClient.appliedTick : currentTick;
        return { tick, s, rq: '', rqn: 0, lv: (s => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; })(JSON.stringify(Object.entries(p && p.researchLevels || {}).sort())), boosts: JSON.stringify(p && p.boosts || {}), drain: p && p.shrineDrain };
    };
    // Both pages' digests at one tick (polled until their ticks meet).
    // (Each page sampled on its own, until a tick both sampled: the pages
    // apply their frames apart, a pair taken together was a tick off.)
    const digestBoth = async (gx, gy, owner, ids = null) => {
        const seen = pages.map(() => new Map());
        let found = null;
        const t0 = Date.now();
        await Promise.all(pages.map(async (p, k) => {
            while (!found && Date.now() - t0 < 3000) {
                const d = await p.evaluate(digestFn, [gx, gy, owner, ids]);
                seen[k].set(d.tick, d);
                const other = seen[1 - k].get(d.tick);
                if (other && !found) found = k === 0 ? [d, other] : [other, d];
                await p.waitForTimeout(3);
            }
        }));
        return found || [[...seen[0].values()].pop(), [...seen[1].values()].pop()];
    };
    // Frames drawn on both pages from now. A page shows a command two drawn frames after it ran (it asks for a building
    // table as it draws): ~0.2 s, but 2-3 s in a tab the browser gives a frame a second (2026-12-18: 104 toggles, none lost).
    const framesDrawn = async (n = 4) => {
        const ok = await Promise.all(pages.map(p => p.evaluate(async n => { const to = __still.n + n, t0 = performance.now(); while (__still.n < to && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 4)); return __still.n >= to; }, n)));
        if (ok.some(x => !x)) fail('frames', ok[0] ? 'guest' : 'host', `no ${n} frames in 30 s`);
    };
    // What stood still on either page in the last `ms`: [ms ago, length].
    stillOf = async ms => JSON.stringify(await Promise.all(pages.map(p => p.evaluate(ms => { const t = performance.timeOrigin + performance.now(), f = l => l.filter(x => x[0] + x[1] > t - ms).map(x => [Math.round(t - x[0]), ...x.slice(1)]); return { frames: f(__still.frames), tasks: f(__still.tasks), sinceFrame: Math.round(t - __still.last), tick: currentTick }; }, ms))));
    const SKIPC = /resign|leave|quit|surrender|forfeit|kill|delete|destroy|menu|fullscreen|spectat|exit|disconnect|salvage|sell|info-stat-matrix-btn|info-subgroup-research-btn|help/i;
    const panelControls = page => page.evaluate(SKIPSRC => {
        const skip = new RegExp(SKIPSRC, 'i'), out = [];
        // (What a player can see: the static panel keeps every type's section laid out, the others under
        // content-visibility: hidden (ips-off). Listed by size alone, a selection had ~1600 controls, ~15-90 of
        // them shown; the rest were each skipped after a reselect and a wait: ~50 of the job's 63 minutes, 2026-12-13.
        // Each section is swept when its own type is selected. Scrolled out of the panel still counts: a click
        // scrolls to it.)
        const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.disabled && el.checkVisibility({ visibilityProperty: true }); };
        document.querySelectorAll('#info-panel button, #info-panel input, #info-panel select, #info-panel [data-b], #info-panel .info-research-queue-toggle').forEach((el, i) => {
            if (!vis(el)) return;
            const label = ((el.dataset.b ? 'pill:' + el.dataset.b + ' ' : '') + (el.className || '') + ' ' + (el.textContent || '').trim().slice(0, 30) + ' ' + (el.title || '') + ' ' + (el.getAttribute('aria-label') || '')).replace(/\s+/g, ' ').trim();
            if (skip.test(label)) return;
            if (!el.dataset.mpa) el.dataset.mpa = 'c' + i + '_' + Math.random().toString(36).slice(2, 6);
            out.push({ sel: `[data-mpa="${el.dataset.mpa}"]`, label, tag: el.tagName.toLowerCase(), type: el.type || '', spec: el.dataset.countSpec ? JSON.parse(el.dataset.countSpec).type : '' });
        });
        return out;
    }, SKIPC.source);
    const controlState = (page, sel) => page.evaluate(sel => {
        const el = document.querySelector(sel);
        if (!el) return null;
        if (el.type === 'range') return 'v=' + el.value + ' out=' + (el.parentElement.querySelector('output') || {}).textContent;
        if (el.type === 'checkbox') return 'c=' + el.checked;
        return (el.className || '') + '|' + (el.textContent || '').trim().slice(0, 40) + '|' + (el.getAttribute('aria-pressed') || '') + '|' + (el.title || '').slice(0, 60);
    }, sel);

    const selectPick = pick => {
        if (pick.kind === 'units') { const set = new Set(pick.ids), us = units.filter(u => u && !u.dead && set.has(u.id)); if (selectedUnits.length !== us.length || selectedEntities.length || selectedUnits.some((u, i) => u !== us[i])) { selectedEntities = []; selectedUnits = us; activeSubGroups = {}; updateInfoPanel(); } return; }
        const e = getTileEntityRef(pick.gx, pick.gy); if (selectedEntities[0] !== e || selectedUnits.length) { selectedUnits = []; selectedEntities = [e]; activeSubGroups = {}; updateInfoPanel(); }
    };
    const sweep = async page => {
        const me = await page.evaluate(() => localPlayerId);
        const picks = await page.evaluate(() => {
            const seen = new Map();
            for (const e of [...collectorSpawners, ...barracks, ...towers]) {
                if (!e || e.owner !== localPlayerId || e.underConstruction || !(e.energy > 0)) continue;
                const t = e.type; if (!seen.has(t)) seen.set(t, { type: t, gx: e.gx, gy: e.gy });
            }
            const out = [...seen.values()].map(x => ({ kind: 'struct', ...x }));
            const ut = new Map();
            for (const u of units) if (u && !u.dead && u.owner === localPlayerId && !u.workerType && !u.isKing) { const l = ut.get(u.unitType) || []; if (l.length < 12) l.push(u.id); ut.set(u.unitType, l); }
            for (const [t, ids] of ut) out.push({ kind: 'units', type: t, ids, gx: -1, gy: -1 });
            return out;
        });
        for (const pick of picks) {
            await page.evaluate(selectPick, pick);
            await page.waitForTimeout(350);
            const controls = await panelControls(page);
            for (const c of controls) for (const mode of (c.type === 'range' ? ['step', 'max', 'min'] : ['press'])) {
                // (A slider: a step from where it is, then its ends: the most it goes to (a research level past the R
                // there is, a queue's top count) and the least (its floor). The step keeps the old rows' names.)
                const name = `panel:${pick.type}:${c.label.slice(0, 50)}` + (mode === 'max' || mode === 'min' ? ' @' + mode : '');
                const el = page.locator(c.sel);
                // (One structure: the same selection again (Escape after each control let it go), the panel as it was.)
                await page.evaluate(selectPick, pick);
                await page.waitForTimeout(120);
                if (!(await el.count()) || !(await el.isVisible().catch(() => false))) { results.push({ name, page: page.__name, ok: true, skipped: 'not shown' }); continue; }
                const before = await digestBoth(pick.gx, pick.gy, me, pick.ids || null);
                await page.evaluate(() => { window.__acts.length = 0; });
                let clickedValue = null, v0 = null, research = null;
                try {
                    if (c.type === 'range') {
                        v0 = Number(await el.inputValue());
                        const max = Number(await el.getAttribute('max')), min = Number(await el.getAttribute('min'));
                        const floor = Number(await el.getAttribute('data-floor')) || min;
                        clickedValue = mode === 'max' ? max : mode === 'min' ? floor : v0 + 2 <= max ? v0 + 2 : Math.max(floor, v0 - 2);
                        if (clickedValue === v0) { results.push({ name, page: page.__name, ok: true, skipped: 'at ' + mode }); continue; }
                        // (A research level slid up: what the R there is buys (researchBuyPlan), maybe nothing: then
                        // the thumb goes back.)
                        const spec = JSON.parse(await el.getAttribute('data-count-spec') || '{}');
                        if (spec.type === 'research' && clickedValue > v0)
                            research = await page.evaluate(([stats, to]) => { const p = researchBuyPlan(localPlayerId, stats, to, getPlayerResearchPoints(localPlayerId)); return { afford: p.bought > 0, R: Math.floor(getPlayerResearchPoints(localPlayerId)) }; }, [spec.stats || [], clickedValue]);
                        const box = await el.boundingBox();
                        await page.mouse.click(box.x + 2 + (box.width - 4) * (clickedValue - min) / Math.max(1, max - min), box.y + box.height / 2);
                    } else if (c.tag === 'select') {
                        continue; // (Selects: local view settings here.)
                    } else await el.click({ timeout: 20000 }); // (A section's first showing: one ~1 s frame, RENDERING_LOD_PROGRESS.md.)
                } catch (e) { fail(name, page.__name, 'could not operate: ' + String(e.message).replace(/\s+/g, ' ').slice(0, 500)); console.log('  still', await stillOf(9000)); continue; }
                const s1 = await controlState(page, c.sel);
                await page.waitForTimeout(150);
                const acts = await page.evaluate(() => window.__acts.slice());
                const samples = [];
                for (const ms of [150, 450, 900, 1500]) { await page.waitForTimeout(ms - (samples.length ? [150, 450, 900, 1500][samples.length - 1] : 0)); samples.push(await controlState(page, c.sel)); }
                await framesDrawn();
                const after = await digestBoth(pick.gx, pick.gy, me, pick.ids || null);
                await page.keyboard.press('Escape');
                const info = { acts: acts.map(a => a.action), clicked: clickedValue, v0, research, s1, samples, before: before[0], after: after.map(d => ({ tick: d.tick, s: d.s, rq: d.rq.slice(0, 120), rqn: d.rqn, boosts: d.boosts, drain: d.drain })) };
                const pagesAgree = after[0].tick === after[1].tick && JSON.stringify({ ...after[0], tick: 0, lv: 0 }) === JSON.stringify({ ...after[1], tick: 0, lv: 0 });
                if (!pagesAgree) {
                    const apart = after[0].tick !== after[1].tick;
                    fail(name, page.__name, apart ? 'the pages shared no tick in 3 s' : 'host and guest pages show different state', apart ? { ticks: after.map(d => d.tick) } : { diff: Object.keys(after[0]).filter(k => k !== 'tick' && JSON.stringify(after[0][k]) !== JSON.stringify(after[1][k])).map(k => [k, String(after[0][k]).slice(0, 250), String(after[1][k]).slice(0, 250)]), ...info });
                    console.log('  still', await stillOf(9000)); continue;
                }
                // (Levels too: a research slider buys levels. The pages may differ in them by a frame (lv left out above).)
                const changed = JSON.stringify({ ...before[0], tick: 0 }) !== JSON.stringify({ ...after[0], tick: 0 });
                if (research) {
                    // (Up past what the R buys: it buys what it can, the thumb ends between where it was and where it
                    // was slid, settled; nothing bought: nothing changes on either page.)
                    const val = s => s && Number((/^v=(-?[\d.]+)/.exec(s) || [])[1]);
                    const end = val(samples[samples.length - 1]);
                    if (!(end >= v0 && end <= clickedValue)) { fail(name, page.__name, `research slider ended at ${end}, outside ${v0}..${clickedValue}`, info); continue; }
                    if (samples[samples.length - 1] !== samples[samples.length - 2]) { fail(name, page.__name, 'research slider still moving 1.5 s after the slide', info); continue; }
                    if (research.afford && !changed) { fail(name, page.__name, 'R for a level there, nothing bought', info); continue; }
                    if (!research.afford && changed) { fail(name, page.__name, 'no R for a level, yet something changed', info); continue; }
                    pass(name, page.__name, { acts: info.acts, afford: research.afford, end });
                    continue;
                }
                if (!acts.length) { results.push({ name, page: page.__name, ok: true, local: true }); continue; }
                if (c.type === 'range') {
                    const want = 'v=' + clickedValue;
                    const bad = [s1, ...samples].filter(s => !s || !s.startsWith(want + ' '));
                    if (bad.length) { fail(name, page.__name, `slider did not stay at ${clickedValue}`, info); continue; }
                } else {
                    // (A toggle's look right after the press stays: it did not flip back.)
                    // (Its look at the press is what it keeps: no late change, no flip back.)
                    if (samples.some(s => s !== s1)) { fail(name, page.__name, 'control look changed after the press', info); continue; }
                }
                if (!changed) { fail(name, page.__name, 'command given, nothing changed on either page', { b: before[0].s.slice(-80), a: after[0].s.slice(-80), ticks: [before[0].tick, after[0].tick], ...info }); console.log('  still', await stillOf(9000)); continue; }
                pass(name, page.__name, { acts: info.acts });
            }
        }
    };
    if (want('sweep')) for (const page of pages) await sweep(page);
    if (ONLY === 'rally2') for (const page of pages) {
        const b = await page.evaluate(() => { const b = barracks.find(b => b && b.owner === localPlayerId && !b.underConstruction); return { gx: b.gx, gy: b.gy }; });
        const look = () => both(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? [currentTick, e.rallyX, e.rallyY, e.spawnQueue.length, e.queueEnabled, e._s, e.constructor.name] : null; }, [b.gx, b.gy]);
        console.log(page.__name, 'start', JSON.stringify(await look()));
        await page.evaluate(({ gx, gy }) => queueAction({ action: 'spawnCounts', worker: false, tkz: actionIdsEncode([gy * GRID_W + gx]), counts: [3] }), b);
        await page.waitForTimeout(1500);
        console.log(page.__name, 'queued', JSON.stringify(await look()));
        for (const [dx, dy] of [[3, 2], [-4, 1]]) {
            await page.evaluate(({ gx, gy, dx, dy }) => queueAction({ action: 'setRally', gx, gy, targetX: (gx + dx) * TILE + 16, targetY: (gy + dy) * TILE + 16 }), { ...b, dx, dy });
            await page.waitForTimeout(1500);
            console.log(page.__name, 'rally', dx, dy, JSON.stringify(await look()));
        }
    }
    // ---- what the HUD reads, per player, on both pages at one tick: the same (the host page made the world before its worker took over) ----
    const hudState = () => {
        const tick = typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.appliedTick) ? _simClient.appliedTick : currentTick;
        const r = { tick, p: [] }, f = (fn, ...a) => { try { return typeof globalThis[fn] === 'function' ? globalThis[fn](...a) : '-'; } catch (e) { return 'ERR ' + String(e).slice(0, 60); } };
        const stats = RESEARCH_THINGS.slice(0, 12).flatMap(t => (t.stats || []).slice(0, 2).map(s => [t.kind, t.key, s.statKey]));
        for (let o = 0; o < players.length; o++) {
            const p = players[o] || {};
            const up = f('getPlayerUpKeepBreakdown', o);
            const uc = {}, sc = {};
            for (const u of units) if (u && !u.dead && u.owner === o) uc[u.unitType] = (uc[u.unitType] || 0) + 1;
            for (const e of [...towers, ...barracks, ...collectorSpawners]) if (e && !e.dead && e.owner === o) { const k = e.type + (e.underConstruction ? '~' : ''); sc[k] = (sc[k] || 0) + 1; }
            r.p.push({ o, energy: Math.round(Number(p.energy) || 0), astar: Math.round(Number(p.astar) || 0), R: Math.floor(Number(f('getPlayerResearchPoints', o)) || 0),
                lv: stats.map(s => f('getPlayerResearchLevel', o, ...s)).join(','),
                boosts: JSON.stringify(p.boosts || {}), drain: f('getPlayerShrineDrainMode', o), up: up && typeof up === 'object' ? Math.round((Number(up.total) || 0) * 100) : up,
                labs: f('getOwnedActiveResearchLabs', o) && f('getOwnedActiveResearchLabs', o).length, uc: JSON.stringify(uc), sc: JSON.stringify(sc) });
        }
        return r;
    };
    const hudCompare = async label => {
        const seen = pages.map(() => new Map()); let found = null; const t0 = Date.now();
        await Promise.all(pages.map(async (p, k) => { while (!found && Date.now() - t0 < 5000) { const d = await p.evaluate(hudState); seen[k].set(d.tick, d); const o = seen[1 - k].get(d.tick); if (o && !found) found = k === 0 ? [d, o] : [o, d]; await p.waitForTimeout(5); } }));
        if (!found) return fail('hud-state ' + label, 'both', 'no common tick');
        const diff = [];
        for (let o = 0; o < found[0].p.length; o++) for (const k in found[0].p[o]) if (JSON.stringify(found[0].p[o][k]) !== JSON.stringify(found[1].p[o][k])) { let h = found[0].p[o][k], g = found[1].p[o][k]; try { const H = JSON.parse(h), G = JSON.parse(g); if (H && typeof H === 'object') { const ks = [...new Set([...Object.keys(H), ...Object.keys(G)])].filter(x => H[x] !== G[x]); h = ks.map(x => x + ':' + H[x]).join(' '); g = ks.map(x => x + ':' + G[x]).join(' '); } } catch { } diff.push({ o, k, host: String(h).slice(0, 300), guest: String(g).slice(0, 300) }); }
        if (diff.some(d => d.k === 'uc')) {
            // (Which units: ids one page has and the other not, at a later common tick, with their state.)
            const ids = await pairAt(() => { const out = []; for (const u of units) if (u && !u.dead) out.push(u.id); return out; });
            if (ids) { const A = new Set(ids[0]), B = new Set(ids[1]); const onlyH = ids[0].filter(x => !B.has(x)).slice(0, 10), onlyG = ids[1].filter(x => !A.has(x)).slice(0, 10);
                const look = (p, list) => p.evaluate(list => list.map(id => { const u = getUnitById(id); return u ? [id, u.unitType, u.owner, !!u.dead, Math.round(u.energy), u._s] : [id, 'none']; }), list);
                diff.push({ k: 'unit ids', host: JSON.stringify(await look(host, onlyH)), guest: JSON.stringify(await look(guest, onlyG)) }); }
        }
        if (diff.length) fail('hud-state ' + label, 'both', 'pages differ at tick ' + found[0].tick, { diff: diff.slice(0, 8) });
        else pass('hud-state ' + label, 'both', { tick: found[0].tick });
    };
    if (want('hud')) await hudCompare(ONLY && ONLY.split(',').includes('hud') ? 'start' : 'end');
    
    if (ONLY === 'inv') console.log('inv', JSON.stringify(await host.evaluate(() => {
        const types = {}; for (const u of units) if (u && !u.dead) { const k = u.owner + ':' + u.unitType + ':' + (u.workerType || ''); types[k] = (types[k] || 0) + 1; }
        const vis = goldMines.filter(m => m && isTileActuallyVisibleToPlayer(localPlayerId, m.gx, m.gy)).length;
        const base = o => { const k = units.find(u => u && u.isKing && u.owner === o); return k ? [Math.round(k.x / TILE), Math.round(k.y / TILE)] : null; };
        return { types, goldMines: goldMines.length, visibleMines: vis, kings: [base(0), base(1)], grid: [GRID_W, GRID_H] };
    })));
    if (ONLY === 'cloudpill') {
        console.log(JSON.stringify(await host.evaluate(() => new Promise(r => {
            const c = towers.find(t => t && t.owner === localPlayerId && t.type === 'cloud_0a');
            selectedUnits = []; selectedEntities = [c]; updateInfoPanel();
            setTimeout(() => {
                const p = [...document.querySelectorAll('#info-panel [data-b="stack"]')].find(e => e.offsetParent);
                const ref = p && p.dataset.coords;
                r({ cloud: [c.gx, c.gy, c.type, getEntityGroupKey(c)], ref, coords: ref ? infoCoordText(ref) : null, sel: selectedEntities.length, members: selectedEntities.map(e => getEntityGroupKey(e)) });
            }, 500);
        }))));
    }
    if (ONLY === 'pills') {
        console.log(JSON.stringify(await host.evaluate(() => {
            const b = barracks.find(b => b && b.owner === localPlayerId && !b.underConstruction);
            selectedUnits = []; selectedEntities = [b]; updateInfoPanel();
            return new Promise(r => setTimeout(() => r([...document.querySelectorAll('#info-panel [data-b]')].map(el => { const rc = el.getBoundingClientRect(); return [el.dataset.b, el.className, el.textContent, el.hidden, rc.width, rc.height, el.closest('[hidden]') ? el.closest('[hidden]').className.slice(0, 40) : '', getComputedStyle(el).visibility]; }).filter(x => !x[3] || x[0] === 'queue')), 500));
        }), null, 0));
    }
    if (ONLY === 'pilltrace') for (const page of [host]) {
        for (const what of ['hold', 'stack']) {
            await page.evaluate(what => {
                if (what === 'hold') { const us = units.filter(u => u && !u.dead && u.owner === localPlayerId && !u.workerType && !u.isKing).slice(0, 8); selectedEntities = []; selectedUnits = us; }
                else { const e = towers.find(t => t && t.owner === localPlayerId && !t.underConstruction); selectedUnits = []; selectedEntities = [e]; }
                updateInfoPanel();
            }, what);
            await page.waitForTimeout(400);
            const pill = page.locator(`#info-panel [data-b="${what}"]:visible`).first();
            await page.evaluate(what => {
                const el = [...document.querySelectorAll(`#info-panel [data-b="${what}"]`)].find(e => e.offsetParent);
                const T = window.__pt = []; const t0 = performance.now();
                const orig = window.updateInfoPanel;
                const snap = tag => T.push([Math.round(performance.now() - t0), tag, el.textContent, el.dataset.enabled || el.dataset.hold, JSON.stringify([..._infoToggleShown.entries()]).slice(0, 160), currentTick]);
                const iv = setInterval(() => snap('iv'), 10);
                el.addEventListener('mousedown', () => snap('down'), true);
                if (!window.__itpWrapped) {
                    window.__itpWrapped = true;
                    const f = window.infoTogglePressed;
                    window.infoTogglePressed = function (e) {
                        let r, err = null; const pre = JSON.stringify(Object.assign({}, e.dataset)) + ' map=' + _infoToggleShown.size;
                        try { r = f.apply(this, arguments); } catch (x) { err = String(x); }
                        window.__pt && window.__pt.push([0, 'itp ' + pre + ' ' + new Error().stack.split(String.fromCharCode(10)).slice(2, 5).join(' / '), e.className, JSON.stringify(Object.assign({}, e.dataset)), err, JSON.stringify([..._infoToggleShown.entries()]).slice(0, 200)]);
                        return r;
                    };
                }
                setTimeout(() => clearInterval(iv), 1500);
            }, what);
            await page.evaluate(() => { window.__acts.length = 0; });
            await pill.click();
            await page.waitForTimeout(1600);
            console.log('acts', JSON.stringify(await page.evaluate(() => window.__acts.map(a => [a.action, a.toggle, a.enabled, a.unitIds && a.unitIds.length]))));
            const T = await page.evaluate(() => window.__pt);
            let last = '';
            console.log('--', what);
            for (const r of T) { const k = r.slice(1, 5).join(' '); if (k !== last || String(r[1]).startsWith('itp')) { console.log(JSON.stringify(r)); last = k; } }
        }
    }

    // ---- map actions: rally, move, hold/stop keys, building placement ----
    // (2D view, the camera on a world point: its screen point.)
    const screenAt = (page, wx, wy) => page.evaluate(([wx, wy]) => {
        if (typeof setRenderDimensionMode === 'function' && renderDimensionMode !== '2d') setRenderDimensionMode('2d');
        camera.zoom = 1; camera.x = wx - viewW / 2; camera.y = wy - viewH / 2; if (typeof clampCamera === 'function') clampCamera();
        const r = document.getElementById('game-area').getBoundingClientRect();
        return { x: (wx - camera.x) * camera.zoom + r.left, y: (wy - camera.y) * camera.zoom + r.top };
    }, [wx, wy]);
    const mapActions = async page => {
        const me = await page.evaluate(() => localPlayerId);
        await page.keyboard.press('Escape');
        // A free, visible tile near this player's lab: the target of everything.
        const spot = await page.evaluate(() => {
            const lab = collectorSpawners.find(s => s && s.owner === localPlayerId && s.type === 'research');
            for (let r = 3; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
                const gx = lab.gx + dx, gy = lab.gy + dy;
                if (gx < 1 || gy < 1 || gx >= GRID_W - 1 || gy >= GRID_H - 1) continue;
                if (canBuildAt(gx, gy, localPlayerId) && isTileActuallyVisibleToPlayer(localPlayerId, gx, gy) && !getTileEntityRef(gx, gy)) return { gx, gy, x: gx * TILE + TILE / 2, y: gy * TILE + TILE / 2 };
            }
            return null;
        });
        if (!spot) return fail('map', page.__name, 'no free tile near the lab');
        // Rally: a barrack selected, right click on the ground.
        {
            const b = await page.evaluate(() => { const b = barracks.find(b => b && b.owner === localPlayerId && !b.underConstruction); if (!b) return null; selectedUnits = []; selectedEntities = [b]; updateInfoPanel(); return { gx: b.gx, gy: b.gy }; });
            if (!b) fail('rally', page.__name, 'no barrack');
            else {
                const s = await screenAt(page, spot.x, spot.y);
                await page.mouse.click(s.x, s.y, { button: 'right' });
                await page.waitForTimeout(1500);
                const r = await both(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? [e.rallyX, e.rallyY] : null; }, [b.gx, b.gy]);
                const near = v => v && Math.abs(v[0] - spot.x) <= 40 && Math.abs(v[1] - spot.y) <= 40;
                if (!near(r[0]) || !near(r[1])) {
                    // (What the page's view holds: its slot, flags and rally cells, the presentation's slot of the tile; and 3 s later.)
                    const view = () => both(([gx, gy]) => { const e = getTileEntityRef(gx, gy), p = typeof _simPresentation !== 'undefined' ? _simPresentation : null, t = gy * GRID_W + gx;
                        return { tick: currentTick, s: e ? e._s : null, cls: e ? e.constructor.name : null, flags: e && e._s >= 0 ? _pageTables.s.flags[e._s] : null,
                            rx: e && e._s >= 0 ? _pageTables.s.rallyX[e._s] : null, ry: e && e._s >= 0 ? _pageTables.s.rallyY[e._s] : null,
                            pslot: p && p.tileSlot ? p.tileSlot[t] : null, covers: typeof _pendingRallyCovers !== 'undefined' ? _pendingRallyCovers.length : null }; }, [b.gx, b.gy]);
                    const now = await view();
                    await page.waitForTimeout(3000);
                    const later = await both(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? [e.rallyX, e.rallyY] : null; }, [b.gx, b.gy]);
                    fail('rally', page.__name, 'rally not at the click', { spot, b, host: r[0], guest: r[1], now, later, laterView: await view() });
                }
                else pass('rally', page.__name, { rally: r[0] });
            }
        }
        // Move: a group of own fighters, right click on the ground; then hold (c) and stop (x).
        {
            const ids = await page.evaluate(() => { const ok = u => u && !u.dead && u.owner === localPlayerId && !u.workerType && !u.isKing; let us = units.filter(u => ok(u) && (u.unitType === 'norm' || u.unitType === 'fast') && !u.targetUnit).slice(0, 8); if (us.length < 4) us = units.filter(ok).slice(0, 8); selectedEntities = []; selectedUnits = us; updateInfoPanel(); return us.map(u => u.id); });
            if (!ids.length) fail('move', page.__name, 'no units');
            else {
                const dist = () => both(([ids, x, y]) => { const set = new Set(ids); let d = 0, n = 0; for (const u of units) if (u && !u.dead && set.has(u.id)) { d += Math.hypot(u.x - x, u.y - y); n++; } return n ? d / n : -1; }, [ids, spot.x, spot.y]);
                const hold = () => both(ids => { const set = new Set(ids); let h = 0; for (const u of units) if (u && !u.dead && set.has(u.id) && u.holdPosition) h++; return h; }, ids);
                const s = await screenAt(page, spot.x, spot.y);
                await page.mouse.move(s.x, s.y);
                // (Free first: earlier stages may have left them held.)
                await page.keyboard.press('x');
                await page.waitForTimeout(1200);
                const d0 = await dist();
                await page.mouse.click(s.x, s.y, { button: 'right' });
                await page.waitForTimeout(4000);
                const d1 = await dist();
                if (!(d1[0] < d0[0] - 20 && d1[1] < d0[1] - 20)) fail('move', page.__name, 'units did not go to the click', { d0, d1 });
                else pass('move', page.__name, { d0, d1 });
                // Held, a move order waits (hold only stops moving); released, they go.
                const far = await page.evaluate(([x, y]) => ({ x: Math.max(TILE, Math.min(GRID_W * TILE - TILE, x + 6 * TILE)), y }), [spot.x, spot.y]);
                const distTo = p => both(([ids, x, y]) => { const set = new Set(ids); let d = 0, n = 0; for (const u of units) if (u && !u.dead && set.has(u.id)) { d += Math.hypot(u.x - x, u.y - y); n++; } return n ? d / n : -1; }, [ids, p.x, p.y]);
                await page.keyboard.press('c');
                await page.waitForTimeout(1200);
                const sf = await screenAt(page, far.x, far.y);
                const e0 = await distTo(far);
                await page.mouse.click(sf.x, sf.y, { button: 'right' });
                await page.waitForTimeout(1500);
                const e1 = await distTo(far);
                await page.mouse.move(sf.x, sf.y);
                await page.keyboard.press('x');
                // (Released, they go: 20 px closer on both pages within 8 s. Crowded units late in the match make ~8 px/s:
                // a single look at 2.5 s failed them though they had taken the order.)
                let e2 = null;
                for (const t0 = Date.now(); Date.now() - t0 < 8000;) {
                    await page.waitForTimeout(500);
                    e2 = await distTo(far);
                    if (e2[0] < e1[0] - 20 && e2[1] < e1[1] - 20) break;
                }
                if (Math.abs(e1[0] - e0[0]) > 8 || Math.abs(e1[1] - e0[1]) > 8) fail('move while held', page.__name, 'held units moved', { e0, e1 });
                else if (!(e2[0] < e1[0] - 20 && e2[1] < e1[1] - 20)) fail('move while held', page.__name, 'released units did not take the waiting order', { e0, e1, e2 });
                else pass('move while held', page.__name, { e0, e1, e2 });
                await page.evaluate(ids => { const set = new Set(ids); selectedEntities = []; selectedUnits = units.filter(u => u && !u.dead && set.has(u.id)); }, ids);
                await page.mouse.move(s.x, s.y);
                // (Polled until both pages show it, at most 4 s: the order's lead and the link are ~0.3 s. On a miss, each
                // page's ticks, command lead and the units' view types: late (a long lead, a page behind its worker) or stuck.)
                const holdUntil = async ok => { let h = null; const t0 = Date.now(); while (Date.now() - t0 < 4000) { await page.waitForTimeout(150); h = await hold(); if (ok(h)) break; } return { h, ms: Date.now() - t0 }; };
                const holdWhy = () => both(ids => { const set = new Set(ids), us = units.filter(u => u && !u.dead && set.has(u.id));
                    return { tick: currentTick, applied: typeof _simClient !== 'undefined' && _simClient ? _simClient.appliedTick : null, lead: typeof netCommandLeadTicks === 'function' ? netCommandLeadTicks() : null,
                        last: typeof lastLocalOrderTick !== 'undefined' ? lastLocalOrderTick : null, views: [...new Set(us.map(u => u.constructor.name))], held: us.map(u => u.holdPosition ? 1 : 0).join('') }; }, ids);
                await page.keyboard.press('c');
                const r1 = await holdUntil(h => h[0] > 0 && h[0] === h[1]), h1 = r1.h;
                if (!(h1[0] > 0 && h1[0] === h1[1])) fail('hold key', page.__name, 'hold not on both', { h1, ms: r1.ms, why: await holdWhy() }); else pass('hold key', page.__name, { h1, ms: r1.ms });
                await page.keyboard.press('x');
                const r2 = await holdUntil(h => h[0] === 0 && h[1] === 0), h2 = r2.h;
                if (!(h2[0] === 0 && h2[1] === 0)) fail('stop key', page.__name, 'still held after stop', { h2, ms: r2.ms, why: await holdWhy() }); else pass('stop key', page.__name, { h2, ms: r2.ms });
            }
        }
        // Place: a tower picked in the bottom bar (a click on its tile), a click on the free tile.
        {
            await page.keyboard.press('Escape');
            await page.keyboard.press('Escape');
            await page.evaluate(() => { selectedUnits = []; selectedEntities = []; updateInfoPanel(); });
            const key = 'pistol';
            const item = page.locator(`#bb-things .bb-thing[data-id="building:${key}"]`).first();
            if (!(await item.count()) || !(await item.isVisible().catch(() => false))) { fail('place', page.__name, 'bottom bar tile not visible'); }
            else {
                await item.click();
                const sel = await page.evaluate(() => selectedBuildItem);
                const s = await screenAt(page, spot.x, spot.y);
                await page.mouse.click(s.x, s.y);
                await page.waitForTimeout(2000);
                const r = await both(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? e.type + (e.underConstruction ? '(uc)' : '') : null; }, [spot.gx, spot.gy]);
                if (r[0] !== r[1] || !r[0] || !r[0].startsWith(key)) fail('place', page.__name, 'building not on both', { sel, r, spot });
                else pass('place', page.__name, { r });
                await page.keyboard.press('Escape');
            }
        }
    };
    if (want('map')) for (const page of pages) await mapActions(page);

    // ---- the bottom bar: a click opens the thing's menu (left panel) and picks its building, a right click selects
    //      them all, the menu's research slider and boost slot, a tile dragged to a free cell (kept for the next match) ----
    const drag = async (page, from, to) => {
        await page.mouse.move(from.x, from.y); await page.mouse.down();
        for (let i = 1; i <= 12; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 12, from.y + (to.y - from.y) * i / 12); await page.waitForTimeout(16); }
        await page.mouse.up();
    };
    const center = async loc => { const b = await loc.boundingBox(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; };
    const bottomBar = async page => {
        const me = await page.evaluate(() => localPlayerId);
        await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
        // 1. A click on a tile: the menu in the left panel, the building picked; a second click closes both.
        {
            const tile = page.locator('#bb-things .bb-thing[data-id="building:research"]').first();
            if (!(await tile.count())) fail('bb-menu', page.__name, 'no research lab tile');
            else {
                await tile.click();
                await page.waitForTimeout(300);
                const open = await page.evaluate(() => ({ id: bb.menu && bb.menu.id, shown: !document.getElementById('bb-menu-host').hidden, sel: selectedBuildItem, secs: document.querySelectorAll('#bb-menu-host .bb-menu-sec:not([hidden])').length }));
                await tile.click();
                await page.waitForTimeout(300);
                const closed = await page.evaluate(() => ({ id: bb.menu && bb.menu.id, shown: !document.getElementById('bb-menu-host').hidden, sel: selectedBuildItem }));
                if (open.id !== 'building:research' || !open.shown || open.sel !== 'research' || open.secs < 2) fail('bb-menu', page.__name, 'menu did not open with the building picked', { open });
                else if (closed.id || closed.shown || closed.sel) fail('bb-menu', page.__name, 'second click did not close it', { closed });
                else pass('bb-menu', page.__name, { open });
            }
        }
        // 2. A right click on a unit tile: all of the player's units of that type selected.
        {
            const id = await page.evaluate(() => { for (const [id, info] of bb.things) if (info.isUnit && info.count > 1) return id; return null; });
            const tile = id && page.locator(`#bb-things .bb-thing[data-id="${id}"]`).first();
            if (!tile || !(await tile.count())) fail('bb-select', page.__name, 'no unit tile with units', { id });
            else {
                await tile.click({ button: 'right' });
                await page.waitForTimeout(400);
                const r = await page.evaluate(id => { const key = id.split(':')[1]; return { sel: selectedUnits.filter(u => u && !u.dead).length, all: units.filter(u => u && !u.dead && u.owner === localPlayerId && u.unitType === key).length, other: selectedUnits.filter(u => u && !u.dead && u.unitType !== key).length }; }, id);
                if (!(r.sel > 0) || r.sel !== r.all || r.other) fail('bb-select', page.__name, 'not every unit of the type selected', { id, r });
                else pass('bb-select', page.__name, { id, r });
                await page.keyboard.press('Escape');
            }
        }
        // 3. The menu's research slider (a thing with stats, a lab of the player's built): levels bought with R, both pages.
        {
            const tile = page.locator('#bb-things .bb-thing[data-id="unit:norm"]').first();
            await tile.click();
            await page.waitForTimeout(400);
            const BB_RESEARCH = '#bb-menu-host input.count-slider:not([disabled])[data-count-spec*='+'"\\"type\\":\\"research\\""]';
            const slider = page.locator(BB_RESEARCH).first();
            if (!(await slider.count())) fail('bb-research', page.__name, 'no research slider in the menu');
            else {
                const spec = JSON.parse(await slider.getAttribute('data-count-spec'));
                const stat = spec.stats[0];
                const v0 = Number(await slider.inputValue()), target = Math.min(10, v0 + 2);
                const plan = await buyPlan(page, me, spec.stats, target);
                const box = await slider.boundingBox();
                await page.mouse.click(box.x + 2 + (box.width - 4) * target / 10, box.y + box.height / 2);
                const shown = [];
                for (let i = 0; i < 10; i++) { await page.waitForTimeout(200); shown.push(Number(await page.locator(BB_RESEARCH).first().inputValue().catch(() => -1))); }
                const lv = await both(([o, s]) => getPlayerResearchLevel(o, s.kind, s.key, s.statKey), [me, stat]);
                const info = { stat: stat.key + '.' + stat.statKey, v0, target, plan, shown, lv };
                if (plan.want <= v0) fail('bb-research', page.__name, 'no R for a level', info);
                else if (lv[0] !== lv[1] || lv[0] < plan.want || lv[0] > target) fail('bb-research', page.__name, 'level not bought on both', info);
                else if (shown.some(v => v < plan.want)) fail('bb-research', page.__name, 'menu slider fell back', info);
                else pass('bb-research', page.__name, info);
            }
            // 4. A boost slot in the menu (energy +2 steps): on both pages, the slots stay filled.
            const slot = page.locator('#bb-menu-host [data-bb-boost="energy"][data-step="2"]').first();
            if (!(await slot.count())) fail('bb-boost', page.__name, 'no boost slot in the menu');
            else {
                await slot.click();
                const filled = [];
                for (let i = 0; i < 8; i++) { await page.waitForTimeout(150); filled.push(await page.evaluate(() => document.querySelectorAll('#bb-menu-host [data-bb-boost="energy"].on').length)); }
                const boosts = await both(([id, owner]) => { const info = _bbThingInfo(id); const branch = info.kind === 'building' ? 'building' : 'unit'; return getPlayerThingBoost(owner, branch, _boostThingKey(branch, info.key), 'energy'); }, ['unit:norm', me]);
                if (boosts[0] !== 2 || boosts[1] !== 2) fail('bb-boost', page.__name, 'boost not 2 on both', { boosts, filled });
                else if (filled.some(n => n !== 3)) fail('bb-boost', page.__name, 'slots did not stay filled (x1 + 2 steps)', { filled });
                else pass('bb-boost', page.__name, { boosts });
            }
            await page.keyboard.press('Escape');
        }
        // 5. A tile dragged to a free cell: there, and saved there (the layout for the next match).
        {
            const r = await page.evaluate(() => {
                const used = new Set(bb.cell.values()); let free = -1;
                for (let i = 0; i < bb.cols * bb.rows; i++) if (!used.has(i)) { free = i; break; }
                const id = bb.order[0], el = document.querySelector(`#bb-things .bb-thing[data-id="${id}"]`), g = document.getElementById('bb-things');
                if (free < 0 || !el) return null;
                const G = g.getBoundingClientRect(), z = G.width / g.offsetWidth, a = el.getBoundingClientRect();
                return { id, free, from: { x: a.left + a.width / 2, y: a.top + a.height / 2 }, to: { x: G.left + (free % bb.cols) * 40 * z + 19 * z, y: G.top + Math.floor(free / bb.cols) * 38 * z + 18 * z }, cols: bb.cols };
            });
            if (!r) fail('bb-drag', page.__name, 'no free cell');
            else {
                await drag(page, r.from, r.to);
                await page.waitForTimeout(400);
                const after = await page.evaluate(id => ({ cell: bb.cell.get(id), saved: (JSON.parse(localStorage.getItem('defence3.bottomBarLayout') || '{}'))[id], cols: bb.cols }), r.id);
                if (after.cell !== r.free) fail('bb-drag', page.__name, 'tile not on the cell dropped on', { r, after });
                else if (!after.saved || after.saved[0] !== r.free % after.cols || after.saved[1] !== Math.floor(r.free / after.cols)) fail('bb-drag', page.__name, 'cell not saved', { r, after });
                else pass('bb-drag', page.__name, { id: r.id, cell: after.cell });
            }
        }
    };
    if (want('bb')) for (const page of pages) await bottomBar(page);

    // ---- more: tower target, worker assignment, salvage mark and unmark, the research popup's slider ----
    const POPUP_RESEARCH_SLIDER = '#research-popup input.count-slider:not([disabled])[data-count-spec*='+'"\\"type\\":\\"research\\""]';
    const more = async page => {
        const me = await page.evaluate(() => localPlayerId);
        await page.keyboard.press('Escape');
        // Tower target: own towers selected, right click on a visible enemy unit
        // (the other player first sends a few units next to this player's towers).
        {
            // (Where this player sees: its unit nearest the other's king; a preferred target needs to be seen, not in range.)
            const tw0 = await page.evaluate(() => { const k = units.find(u => u && u.isKing && u.owner !== localPlayerId && u.owner >= 0); if (!k) return null; let best = null, bd = Infinity; for (const u of units) if (u && !u.dead && u.owner === localPlayerId) { const d = Math.hypot(u.x - k.x, u.y - k.y); if (d < bd) { bd = d; best = u; } } return best ? { x: best.x, y: best.y } : null; });
            if (tw0) {
                await other(page).evaluate(p => { const us = units.filter(u => u && !u.dead && u.owner === localPlayerId && u.unitType === 'fast').slice(0, 10); if (us.length) queueAction({ action: 'move', unitIds: us.map(u => u.id), targetX: p.x, targetY: p.y }); }, tw0);
                await page.waitForFunction(p => units.some(u => u && !u.dead && u.owner !== localPlayerId && u.owner >= 0 && Math.hypot(u.x - p.x, u.y - p.y) < 8 * TILE && isTileActuallyVisibleToPlayer(localPlayerId, Math.floor(u.x / TILE), Math.floor(u.y / TILE))), tw0, { timeout: 180000, polling: 500 }).catch(() => { });
                console.log('tower target setup', page.__name, JSON.stringify(await page.evaluate(p => { let best = Infinity, vis = 0; for (const u of units) if (u && !u.dead && u.owner !== localPlayerId && u.owner >= 0) { const d = Math.hypot(u.x - p.x, u.y - p.y) / TILE; if (d < best) best = d; if (d < 8 && isTileActuallyVisibleToPlayer(localPlayerId, Math.floor(u.x / TILE), Math.floor(u.y / TILE))) vis++; } return { best: Math.round(best), vis, at: [Math.round(p.x / TILE), Math.round(p.y / TILE)] }; }, tw0)));
            }
            // (A target that died meanwhile clears the towers' preferred target: the fast units are walked up to these
            // towers and are shot. Then another foe, up to 3 tries; a miss says what the click ordered and the foe's state.)
            const pickFoe = () => page.evaluate(() => {
                const mine = towers.filter(t => t && t.owner === localPlayerId && !t.underConstruction && !(t.baseStats && t.baseStats.isCloud)).slice(0, 3);
                if (!mine.length) return null;
                const foe = units.filter(u => u && !u.dead && u.owner !== localPlayerId && u.owner >= 0 && isTileActuallyVisibleToPlayer(localPlayerId, Math.floor(u.x / TILE), Math.floor(u.y / TILE))).sort((a, b) => Math.hypot(a.x - mine[0].x, a.y - mine[0].y) - Math.hypot(b.x - mine[0].x, b.y - mine[0].y))[0];
                if (!foe) return null;
                selectedUnits = []; selectedEntities = mine; updateInfoPanel();
                return { towers: mine.map(t => [t.gx, t.gy]), foe: foe.id };
            });
            let t = await pickFoe(), done = false;
            if (!t) { results.push({ name: 'tower target', page: page.__name, ok: true, skipped: 'no visible enemy unit' }); console.log('skip tower target', page.__name); done = true; }
            for (let attempt = 0; !done && t && attempt < 3; attempt++) {
                const at = await page.evaluate(id => { const u = getUnitById(id); return { x: u.x, y: u.y }; }, t.foe);
                const s = await screenAt(page, at.x, at.y);
                const now = await page.evaluate(id => {
                    window.__ttq = [];
                    if (!window.__ttWrap) { window.__ttWrap = true; const orig = _queueLocalAction; window._queueLocalAction = function (a) { const k = orig.apply(this, arguments); if (window.__ttq && a && a.action === 'towerTarget') window.__ttq.push({ target: a.target || null, n: (a.towerCoords || []).length, tick: k }); return k; }; }
                    const u = getUnitById(id); const r = document.getElementById('game-area').getBoundingClientRect(); return { x: (u.x - camera.x) * camera.zoom + r.left, y: (u.y - camera.y) * camera.zoom + r.top };
                }, t.foe);
                await page.mouse.click(now.x, now.y, { button: 'right' });
                await page.waitForTimeout(1500);
                const shown = await pairAt(ts => ts.map(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? JSON.stringify(e.preferredTargetSpec || null) : 'gone'; }), t.towers);
                const ok = shown && JSON.stringify(shown[0]) === JSON.stringify(shown[1]) && !shown[0].every(x => x === 'null');
                if (ok) { pass('tower target', page.__name, { shown: shown[0], attempt }); break; }
                const why = await page.evaluate(id => { const u = getUnitById(id); return { ordered: window.__ttq, foeAlive: !!(u && !u.dead), tick: currentTick }; }, t.foe);
                const ordered = why.ordered.find(o => o.target && o.target.type === 'unit' && o.target.id === t.foe);
                if (ordered && !why.foeAlive && attempt < 2) { console.log('tower target', page.__name, 'foe died, again', JSON.stringify(why)); t = await pickFoe(); if (!t) { results.push({ name: 'tower target', page: page.__name, ok: true, skipped: 'no visible enemy unit left' }); console.log('skip tower target', page.__name); } continue; }
                if (!ordered && why.foeAlive && attempt < 2) { console.log('tower target', page.__name, 'missed the walking foe, again', JSON.stringify(why)); t = await pickFoe(); if (!t) { results.push({ name: 'tower target', page: page.__name, ok: true, skipped: 'no visible enemy unit left' }); break; } continue; }
                fail('tower target', page.__name, ordered ? 'ordered, not set on both' : 'click did not order the foe', { t, shown, s, why });
                break;
            }
        }
        // Worker assignment: own builders, right click on a construction site of this player's (ordered just now, away from them): they head there on both pages.
        {
            const site = await page.evaluate(() => {
                const bs = units.filter(u => u && !u.dead && u.owner === localPlayerId && u.workerType === 'builder').slice(0, 6);
                if (!bs.length) return null;
                const cx = bs[0].x / TILE, cy = bs[0].y / TILE;
                for (let r = 8; r < 30; r++) for (let k = 0; k < 64; k++) {
                    const a = k / 64 * Math.PI * 2, gx = Math.round(cx + Math.cos(a) * r), gy = Math.round(cy + Math.sin(a) * r);
                    if (gx > 0 && gy > 0 && gx < GRID_W - 1 && gy < GRID_H - 1 && canBuildAt(gx, gy, localPlayerId) && isTileActuallyVisibleToPlayer(localPlayerId, gx, gy) && !getTileEntityRef(gx, gy)) {
                        queueAction({ action: 'place', gx, gy, itemType: 'pistol', count: 1, buildEnabled: true, autoUpgradeEnabled: false });
                        return { gx, gy, ids: bs.map(u => u.id) };
                    }
                }
                return null;
            });
            if (site) await page.waitForTimeout(1500);
            const w = site && await page.evaluate(s => {
                const e = getTileEntityRef(s.gx, s.gy); if (!e || !e.underConstruction) return null;
                const set = new Set(s.ids); selectedEntities = []; selectedUnits = units.filter(u => u && !u.dead && set.has(u.id)); updateInfoPanel();
                return { ids: s.ids, mine: { gx: s.gx, gy: s.gy, x: s.gx * TILE + TILE / 2, y: s.gy * TILE + TILE / 2 } };
            }, site);
            if (!w) { results.push({ name: 'worker assign', page: page.__name, ok: true, skipped: 'no builders or no site' }); console.log('skip worker assign', page.__name, JSON.stringify(site)); }
            else {
                const dist = () => both(([ids, x, y]) => { const set = new Set(ids); let d = 0, n = 0; for (const u of units) if (u && !u.dead && set.has(u.id)) { d += Math.hypot(u.x - x, u.y - y); n++; } return n ? d / n : -1; }, [w.ids, w.mine.x, w.mine.y]);
                const d0 = await dist();
                await page.evaluate(() => { window.__acts.length = 0; });
                const s = await screenAt(page, w.mine.x, w.mine.y);
                await page.mouse.click(s.x, s.y, { button: 'right' });
                await page.waitForTimeout(3000);
                const d1 = await dist(), acts = await page.evaluate(() => window.__acts.map(a => a.action + ':' + (a.targetType || (a.groups ? a.mode : ''))));
                // (Builders fetch material first: their target, not their distance, says they took it.)
                // (A site takes one builder: workers' targets are exclusive (rules 53). Their states, the same on both pages, one at work.)
                const tg = await both(ids => { const set = new Set(ids); const st = {}; for (const u of units) if (u && !u.dead && set.has(u.id)) st[u.workerState] = (st[u.workerState] || 0) + 1; return JSON.stringify(st); }, w.ids);
                const busy = Object.entries(JSON.parse(tg[0])).filter(([k]) => k !== 'IDLE').reduce((n, [, v]) => n + v, 0);
                if (tg[0] !== tg[1] || busy < 1) fail('worker assign', page.__name, 'builder states differ or none took the site', { d0, d1, acts, tg });
                else pass('worker assign', page.__name, { d0, d1, acts });
            }
        }
        // Salvage: a tower group's ❤️ pill to mark, then again to keep it; both pages follow, the pill holds each look.
        {
            const tw = await page.evaluate(() => { const t = towers.find(t => t && t.owner === localPlayerId && !t.underConstruction && t.type === 'pistol'); if (!t) return null; selectedUnits = []; selectedEntities = [t]; updateInfoPanel(); return { gx: t.gx, gy: t.gy }; });
            if (!tw) results.push({ name: 'salvage', page: page.__name, ok: true, skipped: 'no pistol tower' });
            else {
                await page.waitForTimeout(400);
                const marks = () => both(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? !!e.markedForSalvage : null; }, [tw.gx, tw.gy]);
                const pill = () => page.locator('#info-panel [data-b="salvage"]').filter({ visible: true }).first();
                const looks = [];
                await pill().click();
                for (let i = 0; i < 6; i++) { await page.waitForTimeout(150); looks.push(await pill().textContent().catch(() => '?')); }
                const m1 = await marks();
                await pill().click();
                for (let i = 0; i < 6; i++) { await page.waitForTimeout(150); looks.push(await pill().textContent().catch(() => '?')); }
                const m2 = await marks();
                const flick = looks.slice(0, 6).some(x => x !== looks[0]) || looks.slice(6).some(x => x !== looks[6]);
                if (!(m1[0] === true && m1[1] === true && m2[0] === false && m2[1] === false)) fail('salvage', page.__name, 'mark/unmark not on both', { m1, m2, looks });
                else if (flick) fail('salvage', page.__name, 'pill look changed after a press', { looks });
                else pass('salvage', page.__name, { looks: [looks[0], looks[6]] });
            }
        }
        // The research popup (P on a lab's section): its stat slider +2 levels, both peers.
        {
            await page.evaluate(() => { const r = collectorSpawners.find(s => s && s.owner === localPlayerId && s.type === 'research' && !s.underConstruction); selectedUnits = []; selectedEntities = [r]; updateInfoPanel(); });
            await page.waitForTimeout(400);
            const p = page.locator('#info-panel .info-subgroup-research-btn').filter({ visible: true }).first();
            if (!(await p.count())) { fail('research popup', page.__name, 'no P button'); }
            else {
                await p.click();
                await page.waitForTimeout(500);
                // (The stat whose next level costs least: earlier steps raised some so far that minutes of R buy nothing.)
                const pickAt = await page.locator(POPUP_RESEARCH_SLIDER).filter({ visible: true }).evaluateAll((els, o) => { let at = 0, least = Infinity; els.forEach((el, i) => { const stats = JSON.parse(el.dataset.countSpec).stats || []; if (!stats.length || Number(el.value) > 8) return; const c = Math.min(...stats.map(s => getResearchCost(s.kind, s.key, s.statKey, getPlayerResearchLevel(o, s.kind, s.key, s.statKey)))); if (c > 0 && c < least) { least = c; at = i; } }); return at; }, me);
                const sl = page.locator(POPUP_RESEARCH_SLIDER).filter({ visible: true }).nth(pickAt);
                if (!(await sl.count())) fail('research popup', page.__name, 'no research slider in the popup');
                else {
                    const spec = JSON.parse(await sl.getAttribute('data-count-spec'));
                    const st = spec.stats[0];
                    const v0 = Number(await sl.inputValue()), target = Math.min(10, v0 + 2);
                    const plan = await buyPlan(page, me, spec.stats, target);
                    const box = await sl.boundingBox();
                    await page.mouse.click(box.x + 2 + (box.width - 4) * target / 10, box.y + box.height / 2);
                    const vals = [];
                    for (let i = 0; i < 8; i++) { await page.waitForTimeout(200); vals.push(Number(await page.locator(POPUP_RESEARCH_SLIDER).filter({ visible: true }).nth(pickAt).inputValue().catch(() => -1))); }
                    const lv = await both(([o, s]) => getPlayerResearchLevel(o, s.kind, s.key, s.statKey), [me, st]);
                    if (plan.want <= v0) fail('research popup', page.__name, 'no R for a level', { st, v0, plan });
                    else if (lv[0] !== lv[1] || lv[0] < plan.want || lv[0] > target) fail('research popup', page.__name, `level ${lv}, want ${plan.want}..${target}`, { st, v0, vals, plan });
                    else if (vals.some(v => v < plan.want)) fail('research popup', page.__name, 'popup slider fell back', { vals, plan });
                    else pass('research popup', page.__name, { st: st.key + '.' + st.statKey, target, lv: lv[0] });
                }
                await page.keyboard.press('Escape');
            }
        }
    };
    if (want('more')) for (const page of pages) await more(page);

    // ---- teammates (--mate): the same team's controls from two tabs, at once ----
    // (fn's value on every tab at one applied tick.)
    const allAt = async (fn, arg) => {
        const src = fn.toString(), seen = allPages.map(() => new Map()); let found = null; const t0 = Date.now();
        await Promise.all(allPages.map(async (p, k) => { while (!found && Date.now() - t0 < 8000) {
            const d = await p.evaluate(([src, arg]) => ({ tick: typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.appliedTick) ? _simClient.appliedTick : currentTick, v: (0, eval)('(' + src + ')')(arg) }), [src, arg]);
            seen[k].set(d.tick, d.v); if (!found && seen.every(m => m.has(d.tick))) found = seen.map(m => m.get(d.tick)); await p.waitForTimeout(3); } }));
        return found;
    };
    const team = async () => {
        if (!mate) return;
        const me = await mate.evaluate(() => localPlayerId);
        if (me !== await host.evaluate(() => localPlayerId)) return fail('team', 'mate', 'not on the host team', { me });
        const sel = p => p.evaluate(() => { const r = collectorSpawners.find(s => s && s.owner === localPlayerId && s.type === 'research' && !s.underConstruction); selectedUnits = []; selectedEntities = [r]; updateInfoPanel(); });
        const pick = async p => {
            await sel(p); await p.waitForTimeout(300);
            const thing = p.locator('.info-research-thing-btn:visible').nth(2);
            if (!(await thing.evaluate(b => b.classList.contains('info-thing-btn-selected')))) await thing.click();
            await p.waitForTimeout(300);
            return p.locator('.ipr-stat:visible input.count-slider').first();
        };
        const clickAt = async (p, sl, v) => { const b = await sl.boundingBox(); await p.mouse.click(b.x + 2 + (b.width - 4) * v / 10, b.y + b.height / 2); };
        // 1. The teammate's research slider: every tab shows its result.
        const slider = await pick(mate);
        const st = JSON.parse(await slider.getAttribute('data-count-spec')).stats[0];
        const lq = () => allAt(([o, s]) => getPlayerResearchLevel(o, s.kind, s.key, s.statKey), [me, st]);
        const v0 = (await lq())[0], target = Math.min(10, v0 + 2);
        const plan = await buyPlan(mate, me, [st], target);
        await clickAt(mate, slider, target);
        await mate.waitForTimeout(2000);
        const r1 = await lq();
        if (!r1 || r1.some(v => v !== r1[0]) || r1[0] < plan.want || r1[0] > target || plan.want <= v0) fail('team research slider', 'mate', 'tabs differ or not bought', { v0, target, plan, r1 }); else pass('team research slider', 'mate', { r1 });
        // 2. Both teammates buy the same stat at once, to different levels: one result on every tab (at most the higher
        //    level, as far as R covers), both sliders show it.
        const hs = await pick(host);
        const base0 = (await lq())[0], tH = Math.min(10, base0 + 1), tM = Math.min(10, base0 + 3);
        await Promise.all([clickAt(host, hs, tH), clickAt(mate, slider, tM)]);
        await host.waitForTimeout(3000);
        const r2 = await lq();
        const shown = await Promise.all([hs.inputValue(), slider.inputValue()]);
        const info = { base0, tH, tM, r2, shown };
        if (!r2 || r2.some(v => v !== r2[0])) fail('team research race', 'both', 'tabs differ', info);
        else if (shown.some(v => Number(v) !== r2[0])) fail('team research race', 'both', 'a slider does not show the result', info);
        else if (r2[0] < base0 || r2[0] > tM) fail('team research race', 'both', 'past the higher setting: the two orders added up', info);
        else pass('team research race', 'both', info);
        // 3. Both press the same barrack's queue pill at once: one result everywhere, both pills show it.
        const b = await host.evaluate(() => { const b = barracks.find(b => b && b.owner === localPlayerId && !b.underConstruction); return { gx: b.gx, gy: b.gy }; });
        for (const p of [host, mate]) await p.evaluate(({ gx, gy }) => { const e = getTileEntityRef(gx, gy); selectedUnits = []; selectedEntities = [e]; updateInfoPanel(); }, b);
        await host.waitForTimeout(400);
        const pills = [host, mate].map(p => p.locator('#info-panel [data-b="queue"]').filter({ visible: true }).first());
        await Promise.all(pills.map(pl => pl.click()));
        await host.waitForTimeout(2500);
        const q = await allAt(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e ? !!e.queueEnabled : null; }, [b.gx, b.gy]);
        const looks = await Promise.all(pills.map(pl => pl.textContent()));
        const wantLook = q && q[0] ? 'Q ON' : 'Q OFF';
        if (!q || q.some(v => v !== q[0])) fail('team pill race', 'both', 'tabs differ', { q, looks });
        else if (looks.some(t => t.trim() !== wantLook)) fail('team pill race', 'both', 'a pill does not show the result', { q, looks, wantLook });
        else pass('team pill race', 'both', { q: q[0], looks });
        // 4. Both set the same barrack's queue count slider at once (host 3, mate 7): one result everywhere, the later setting (not 10).
        const qs = [host, mate].map(p => p.locator('#info-panel input.count-slider[data-count-spec*="spawn"]').filter({ visible: true }).first());
        if (await qs[0].count() && await qs[1].count()) {
            // (Its queue off (3 above) keeps the count still while it is checked.)
            const qn = () => allAt(([gx, gy]) => { const e = getTileEntityRef(gx, gy); return e && e.spawnQueue ? e.spawnQueue.length : -1; }, [b.gx, b.gy]);
            const max = Number(await qs[0].getAttribute('max'));
            const at = async (p, sl, v) => { const bx = await sl.boundingBox(); await p.mouse.click(bx.x + 2 + (bx.width - 4) * v / max, bx.y + bx.height / 2); };
            await Promise.all([at(host, qs[0], 3), at(mate, qs[1], 7)]);
            await host.waitForTimeout(2500);
            const n = await qn(), shown = await Promise.all(qs.map(x => x.inputValue()));
            const info = { n, shown, max, queueOn: q && q[0] };
            if (!n || n.some(v => v !== n[0])) fail('team queue race', 'both', 'tabs differ', info);
            else if (shown.some(v => Number(v) !== n[0])) fail('team queue race', 'both', 'a slider does not show the result', info);
            else if (n[0] !== 3 && n[0] !== 7) fail('team queue race', 'both', `result ${n[0]}: the two settings added up`, info);
            else pass('team queue race', 'both', info);
        } else fail('team queue race', 'both', 'no queue slider');
    };
    if (want('team')) await team();
    if (ONLY && ONLY.split(',').includes('hud')) for (let i = 0; i < 6; i++) { await host.waitForTimeout(5000); await hudCompare('later' + i); }
    console.log('stood still (whole run)', await stillOf(1e9));
    // (The pages' own code never holds them a second once the match runs; frames the browser withholds are not its doing.)
    for (const p of pages) { const held = await p.evaluate(from => __still.tasks.filter(x => x[0] > from && x[1] > 1000), playFrom); if (held.length) fail('page held', p.__name, 'a task over 1 s during play', { held }); }
    const health = await Promise.all(pages.map(p => p.evaluate(() => ({ tick: currentTick, desyncs: netCounters.desyncsDetected, stop: lockstepFatalStopActive, started: gameStarted }))));
    const out = { fixture, delay: DELAY, health, errors: errors.slice(0, 30), results };
    fs.writeFileSync(path.join(__dirname, 'browser-mp-actions-results.json'), JSON.stringify(out, null, 1));
    console.log(JSON.stringify({ health, errors: errors.length, failed: results.filter(r => !r.ok).map(r => r.name + '@' + r.page) }));
    for (const e of errors.slice(0, 10)) console.log('ERROR', e);
    await browser.close();
    server.close();
    process.exit(results.some(r => !r.ok) || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
