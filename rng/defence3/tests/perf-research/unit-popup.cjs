'use strict';
// PAGENODE driver for .claude/scene_tps_probe.cjs: a big unit group's research popup, as a player opens it, in real
// headed Edge. Each call: every own unit of the commonest combat type selected (the roster, as the bottom bar's right
// click), the group's P pressed, the popup held open UNIT_POPUP_HOLD_MS (default 3000), closed with Escape.
// Measured: the page's long tasks and longest frame gap of each part (select, open, held, close), and the CPU time of
// renderResearchPopupContent calls while held (wrapped: count, total, max).
//   HEADED=1 USERDIR=... PAGENODE=tests/perf-research/unit-popup.cjs PAGEACT_EVERY=3 INITJS=@tests/perf-research/longtasks-init.js \
//     node .claude/scene_tps_probe.cjs scenes/chaos-300k-32k.gz 12
const SHOW_TEXT = !!process.env.UNIT_POPUP_TEXT;
const HOLD = Number(process.env.UNIT_POPUP_HOLD_MS) || 3000;
module.exports = async (page, i) => {
    const part = async () => page.evaluate(() => { const g = [Math.round(window.__gapMax || 0), Math.round(Math.max(0, ...(window.__lt || [])))]; window.__gapMax = 0; (window.__ltAll = window.__ltAll || []).push(...(window.__lt || [])); window.__lt = []; return g; });
    const out = { k: i, gaps: {} };
    await part();
    const pick = await page.evaluate(() => {
        // (The commonest own combat type, from the frame summary the bottom bar shows.)
        const n = new Map();
        for (const u of units) if (u && !u.dead && u.owner === localPlayerId && !u.workerType) n.set(u.unitType, (n.get(u.unitType) || 0) + 1);
        const best = [...n].sort((a, b) => b[1] - a[1])[0];
        if (!best) return null;
        selectInfoPanelPlayerRoster('units', best[0], 'all', localPlayerId);
        const g = _ips.cat && _ips.cat.groups.find(x => x.kind === 'unit' && x.type === best[0]);
        return { type: best[0], n: best[1], selected: selectedUnits.length, key: g ? g.key : null };
    });
    out.pick = pick;
    if (!pick) return { ...out, skipped: 'no units' };
    await page.waitForTimeout(700);
    out.gaps.select = await part();
    out.mainState = await page.evaluate(() => { const R = _ipk.rows, g = []; if (R) for (let i = 0; i < _ips.cat.groups.length; i++) { const n = R[i * IPF_N + IPF.n]; if (n > 0) g.push(_ips.cat.groups[i].key + ':' + Math.round(n)); } const types = new Map(); for (const u of selectedUnits) if (u && !u.dead) types.set(u.unitType, (types.get(u.unitType) || 0) + 1); return { seq: _ipk.seq, selSeq: _ipk.selSeq, rowsSeq: _ipk.rowsSeq, groups: g.join(' '), selTypes: [...types].map(x => x.join(':')).join(' '), active: _ips.active, sentUnits: _ipk.sent.units === selectedUnits, sentLen: _ipk.sent.unitsLen }; });
    out.mainShown = await page.evaluate(() => [...document.querySelectorAll('#info-panel .ips:not(.ips-off)')].map(s => (s.querySelector('.info-subgroup-research-btn') || {}).dataset?.key + (s.offsetParent ? '' : '(off-screen)')).join(','));
    await page.evaluate(() => {
        if (!window.__rpWrap) { const f = renderResearchPopupContent; window.__rp = { n: 0, sum: 0, max: 0 }; renderResearchPopupContent = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { const d = performance.now() - t; const r = window.__rp; r.n++; r.sum += d; if (d > r.max) r.max = d; } }; window.__rpWrap = true; }
        window.__rp.n = 0; window.__rp.sum = 0; window.__rp.max = 0;
    });
    // (The picked type's own section's P.)
    const btn = page.locator('#info-panel .ips:not(.ips-off) .info-subgroup-research-btn' + (pick.key ? '[data-key="' + pick.key + '"]' : '')).first();
    if (!(await btn.count())) return { ...out, skipped: 'no P' };
    await btn.click();
    await page.waitForTimeout(400);
    out.gaps.open = await part();
    // (The popup's members against the frame: slots, ids.)
    out.diag = await page.evaluate(() => { const g = popupControlGroups[activePopupControlGroupKey] || {}, us = g.units || [], F = simClientCurrentUnitVis(); let s = 0, idOk = 0; for (const u of us) if (u && u._s >= 0) { s++; if (F && F.id[u._s] === u.id) idOk++; } const Q = _ipk.pop; let n = 0; if (Q.rows) for (let i = 0; i < _ips.cat.groups.length; i++) n += Q.rows[i * IPF_N + IPF.n]; return { units: us.length, withSlot: s, idOk, packed: n, seq: Q.seq, rowsSeq: Q.rowsSeq, key: activePopupControlGroupKey }; });
    const first = await page.evaluate(() => ({ ...window.__rp }));
    await page.waitForTimeout(HOLD);
    out.gaps.held = await part();
    const held = await page.evaluate(() => ({ ...window.__rp }));
    out.render = { first: { n: first.n, max: +first.max.toFixed(1) }, held: { n: held.n - first.n, mean: +((held.sum - first.sum) / Math.max(1, held.n - first.n)).toFixed(2), max: +held.max.toFixed(1) } };
    out.shown = await page.evaluate(showText => { const s = document.getElementById('research-popup-static'), o = document.getElementById('research-popup-info-panel'); return { static: !!s && !s.hidden, old: !!o && !o.hidden, sliders: document.querySelectorAll('#research-popup input.count-slider').length, specs: [...document.querySelectorAll('#research-popup input.count-slider')].map(i => { try { const s = JSON.parse(i.dataset.countSpec || '{}'); return s.type + (s.stats ? '/' + s.stats.length : ''); } catch { return '?'; } }).join(' '), text: showText ? document.getElementById('research-popup').innerText.slice(0, 1500) : undefined }; }, SHOW_TEXT);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    out.gaps.close = await part();
    const lt = await page.evaluate(() => { const a = window.__ltAll || []; window.__ltAll = []; return { n: a.length, max: Math.round(Math.max(0, ...a)), sum: Math.round(a.reduce((x, y) => x + y, 0)) }; });
    return { ...out, longTasks: lt };
};
