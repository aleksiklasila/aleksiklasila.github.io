'use strict';
// PAGENODE driver for .claude/scene_tps_probe.cjs: research bought the way a player does it, with real input in a real
// (headed) Edge window. Each call: the player's labs selected, the research popup opened (P), a set of things
// picked (a click, then Shift + clicks: RESEARCH_BURST_THINGS of them, default 10, units first), and several stat
// rows' sliders clicked up (each one buys that stat for every picked thing, as far as R covers). Then the popup
// closed. Measured here (page side): each slider click to the slider showing the new level, the page's long tasks
// and longest frame gap over the burst (by part: select, popup, things, rows, close); the simulation side is in SIMTRACE
// (DUMP=tests/perf-fuzz/simtrace-dump.js). Checked too: no shown slider off its stats' level (stale: a row of an
// earlier pick left on screen), the orders each click sent (acts), and 3 s on the page's levels against the worker's
// (lvCheck). (The harness's own visible-element checks show as long DevTools tasks in a trace: not the game's.)
//   HEADED=1 QUERY=simtrace=1 PAGENODE=tests/perf-research/research-burst.cjs PAGEACT_EVERY=2 \
//     INITJS=@tests/perf-research/longtasks-init.js WEVAL=1 WEVAL_START="players.forEach(p => { if (p) p.researchPoints = 1e15; })" \
//     DUMP=tests/perf-fuzz/simtrace-dump.js node .claude/scene_tps_probe.cjs scenes/chaos-300k-32k.gz 60
const THINGS = Number(process.env.RESEARCH_BURST_THINGS) || 10;
const ROWS = Number(process.env.RESEARCH_BURST_ROWS) || 6;
// (RESEARCH_BURST_KIND=building: buildings first (their maxLevel, a house's popCap: the purchases with extra work).)
const BUILDINGS_FIRST = process.env.RESEARCH_BURST_KIND === 'building';
// (RESEARCH_BURST_STATS=maxLevel,popCap: only those stats' rows (else the first ROWS research rows).)
const STATS = process.env.RESEARCH_BURST_STATS ? new Set(process.env.RESEARCH_BURST_STATS.split(',')) : null;
let call = 0;

module.exports = async (page, i) => {
    const k = call++;
    const out = { k, things: 0, rows: 0, clicks: [], gaps: {} };
    // (Each part's longest frame gap and long tasks: read and reset after it.)
    const part = async name => { out.gaps[name] = await page.evaluate(() => { const r = [Math.round(window.__gapMax || 0), window.__lt.length ? Math.round(Math.max(...window.__lt)) : 0]; window.__gapMax = 0; window.__ltAll = (window.__ltAll || []).concat(window.__lt); window.__lt = []; return r; }); };
    await page.evaluate(() => { window.__lt = []; window.__gapMax = 0; });
    // The labs selected (as a click on the bottom bar's lab tile would), the popup by the info panel's P button.
    const labs = await page.evaluate(() => {
        if (typeof setResearchPopupOpen === 'function') setResearchPopupOpen(false);
        return selectInfoPanelPlayerRoster('buildings', 'research', 'all', localPlayerId) ? selectedEntities.length : 0;
    });
    if (!labs) return { ...out, skipped: 'no labs' };
    await page.waitForTimeout(400);
    await part('select');
    const p = page.locator('#info-panel .info-subgroup-research-btn').filter({ visible: true }).first();
    if (!(await p.count())) return { ...out, skipped: 'no P button' };
    await p.click();
    await page.waitForTimeout(400);
    await part('popup');
    // Things: units first, then buildings; a rotating window so each burst researches other ones too.
    const btns = page.locator('#research-popup .info-research-thing-btn').filter({ visible: true });
    const n = await btns.count();
    if (!n) return { ...out, skipped: 'no thing buttons' };
    const order = await btns.evaluateAll((list, bf) => list.map((b, j) => [j, b.classList.contains('info-thing-btn-unit') !== bf ? 0 : 1]).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(x => x[0]), BUILDINGS_FIRST);
    const pick = [];
    for (let j = 0; j < Math.min(THINGS, n); j++) pick.push(order[(j + k * 3) % order.length]);
    await btns.nth(pick[0]).click();
    await page.keyboard.down('Shift');
    for (const j of pick.slice(1)) { await btns.nth(j).click(); await page.waitForTimeout(30); }
    await page.keyboard.up('Shift');
    out.things = pick.length;
    await page.waitForTimeout(300);
    await part('things');
    // Stat rows: each slider clicked 1-4 levels above its value.
    const sel = '#research-popup input.count-slider:not([disabled])';
    // (The research rows wanted, by their place among the visible sliders.)
    const rowsAt = await page.locator(sel).filter({ visible: true }).evaluateAll((list, want) => list.map((el, j) => { const s = JSON.parse(el.dataset.countSpec || '{}'); return s.type === 'research' && s.stats && s.stats[0] && (!want || want.includes(s.stats[0].statKey)) ? j : -1; }).filter(j => j >= 0), STATS ? [...STATS] : null);
    // (Every shown slider against the levels it stands for: a stale row's.)
    out.stale = await page.evaluate(s => [...document.querySelectorAll(s)].filter(el => el.offsetParent).map(el => { const sp = JSON.parse(el.dataset.countSpec || '{}'); if (sp.type !== 'research') return null; const m = Math.min(...sp.stats.map(x => getPlayerResearchLevel(localPlayerId, x.kind, x.key, x.statKey))); return Number(el.value) !== m ? sp.stats[0].key + '.' + sp.stats[0].statKey + ':' + el.value + '!=' + m + (el.closest('#research-popup-static') ? 'S' : 'O') + ' ahead=' + JSON.stringify(el._ahead || null) + ' now=' + Math.round(performance.now()) + ' act=' + (activeCountBar === el) + ' arrived=' + (el._ahead ? localOrderArrived(el._ahead.tick) : '-') + ' lt=' + lastLocalOrderTick : null; }).filter(Boolean), sel);
    for (const r of rowsAt.slice(0, ROWS)) {
        const sl = page.locator(sel).filter({ visible: true }).nth(r);
        const v0 = Number(await sl.inputValue().catch(() => -1)), max = Number(await sl.getAttribute('max'));
        if (!(v0 >= 0) || v0 >= max) continue;
        const target = Math.min(max, v0 + 1 + ((k + r) % 4));
        const box = await sl.boundingBox();
        if (!box) continue;
        await page.evaluate(() => { if (!window.__qaWrapped && typeof queueAction === 'function') { const q = queueAction; window.__qa = []; queueAction = function (a) { window.__qa.push(a && a.action === 'buyResearch' ? 'buy:' + a.to + ':' + (a.stats || []).length : a && a.action); return q.apply(this, arguments); }; window.__qaWrapped = true; } window.__qa.length = 0; });
        const cx = box.x + 2 + (box.width - 4) * target / max, cy = box.y + box.height / 2;
        // (What is under the click: a lost click's reason.)
        const under = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + String(e.className).slice(0, 40) : '-'; }, [cx, cy]);
        const t0 = Date.now();
        await page.mouse.click(cx, cy);
        // (The slider's own answer: its value off the old level.)
        let ms = -1;
        for (let w = 0; w < 60; w++) { const v = Number(await page.locator(sel).filter({ visible: true }).nth(r).inputValue().catch(() => -1)); if (v > v0) { ms = Date.now() - t0; break; } await page.waitForTimeout(16); }
        const spec = JSON.parse(await sl.getAttribute('data-count-spec').catch(() => '{}') || '{}');
        const acts = await page.evaluate(() => (window.__qa || []).join(' '));
        // (The player's levels of the row's stats, as the page has them, and what researchBuyPlan says a buy would get.)
        const lv = await page.evaluate(sp => { try { const s = sp.stats || []; return s.slice(0, 3).map(x => x.key + ':' + getPlayerResearchLevel(localPlayerId, x.kind, x.key, x.statKey) ).join(',') + ' R' + Math.round(Math.log10(Math.max(1, getPlayerResearchPoints(localPlayerId)))) + ' plan' + researchBuyPlan(localPlayerId, s, MAX_RESEARCH_LEVEL, getPlayerResearchPoints(localPlayerId)).bought; } catch (e) { return String(e).slice(0, 80); } }, spec);
        out.clicked = out.clicked || []; for (const x of (spec.stats || []).slice(0, 2)) out.clicked.push([x.kind, x.key, x.statKey]);
        out.clicks.push({ r, v0, target, ms, acts, under, lv, stat: spec.type === 'research' && spec.stats && spec.stats[0] ? spec.stats[0].statKey + '/' + spec.stats.length : spec.type });
        out.rows++;
        await page.waitForTimeout(120);
    }
    await page.waitForTimeout(500);
    await part('rows');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await part('close');
    // (3 s on: the page's levels of the stats clicked against the worker's.)
    if (out.clicked) {
        await page.waitForTimeout(3000);
        const q = JSON.stringify(out.clicked);
        const pg = await page.evaluate(q => JSON.parse(q).map(x => getPlayerResearchLevel(localPlayerId, x[0], x[1], x[2])).join(','), q);
        const wk = await page.evaluate(q => simClientRequest('debugEval', { expr: '(() => JSON.parse(' + JSON.stringify(q) + ').map(x => getPlayerResearchLevel(' + localPlayerId + ', x[0], x[1], x[2])).join(",") + " gt" + gameTime)()' }), q).catch(e => String(e));
        out.lvCheck = { page: pg, worker: wk };
        delete out.clicked;
    }
    const lt = await page.evaluate(() => { const a = window.__ltAll || []; window.__ltAll = []; return { n: a.length, max: Math.round(Math.max(0, ...a)), sum: Math.round(a.reduce((x, y) => x + y, 0)) }; });
    return { ...out, longTasks: lt, R: await page.evaluate(() => Math.floor(getPlayerResearchPoints(localPlayerId))) };
};
