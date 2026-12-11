'use strict';
// Real DOM regression coverage for roster selection and the research menus
// (R: a slider buys levels, the Ctrl tooltip's cost, R in the corner and the
// sidebar, no queue left), in Edge over its debugging protocol
// (tests/edge-cdp.cjs; skipped without Edge): node tests/research-menu.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { launch } = require('./edge-cdp.cjs');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    // Start the game explicitly, with no render/tick loop racing the checks.
    if (file.endsWith(path.sep + 'bootstrap.js')) return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end('');
    fs.readFile(file, (error, data) => {
        if (error) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream' }).end(data);
    });
});

(async () => {
    let browser;
    try {
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        browser = await launch(`http://127.0.0.1:${server.address().port}/index.html?simworker=0`, { width: 1280, height: 800 });
        if (!browser) { console.log('research-menu: skipped (no Edge)'); return; }
        for (let i = 0; i < 100 && !(await browser.ev("typeof renderResearchPopupContent === 'function'")); i++) await new Promise(r => setTimeout(r, 100));
        const errors = browser.errors;
        const result = await browser.evFn(() => {
            const check = (condition, message) => { if (!condition) throw Error(message); };
            // Unselected frame views have state but no path/target details.
            const savedUpdate = updateInfoPanel;
            updateInfoPanel = () => {};
            // (units is a view: frame views set through its hook.)
            unitsSetView([
                { id: 1, owner: 0, unitType: 'collector', workerType: 'collector', workerState: 'IDLE' },
                { id: 2, owner: 0, unitType: 'collector', workerType: 'collector', workerState: 'MOVING' },
                { id: 3, owner: 0, unitType: 'collector', workerType: 'collector', workerState: 'GATHERING' },
                { id: 4, owner: 1, unitType: 'collector', workerType: 'collector', workerState: 'IDLE' },
                { id: 5, owner: 0, unitType: 'norm', commandState: CMD_IDLE },
                { id: 6, owner: 0, unitType: 'norm', commandState: CMD_IDLE + 1 },
                { id: 7, owner: 0, unitType: 'norm', commandState: CMD_IDLE + 1, holdPosition: true },
                { id: 8, owner: 0, unitType: 'collector', workerType: 'collector', workerState: 'IDLE', dead: true }
            ]);
            selectInfoPanelPlayerRoster('units', 'total', 'idle', 0);
            check(selectedUnits.map(u => u.id).join(',') === '1,5,7', 'Idle must exclude working, moving, dead and enemy units');
            selectInfoPanelPlayerRoster('units', 'collector', 'idle', 0);
            check(selectedUnits.length === 1 && selectedUnits[0].id === 1, 'type filter');
            units[0].workerState = 'MOVING';
            selectInfoPanelPlayerRoster('units', 'collector', 'idle', 0);
            check(selectedUnits.length === 0, 'zero idle must clear the previous selection');
            unitsSetView(null);
            updateInfoPanel = savedUpdate;
            // (A gone structure's view: its last values in the page's ring, sim_frame.js pageGonePut; _last its record.)
            const labView = { _s: -1, _last: -1 };
            if (!_PAGE_STRUCT_GONE_KEYS) _PAGE_STRUCT_GONE_KEYS = [...SIM_STRUCT_SPEC.f32, ...SIM_STRUCT_SPEC.i32, ...SIM_STRUCT_SPEC.i16, ...SIM_STRUCT_SPEC.u8];
            { const T = {}; for (const k of _PAGE_STRUCT_GONE_KEYS) T[k] = (_pageStructGone.cols && _pageStructGone.cols[k] ? new _pageStructGone.cols[k].constructor(1) : new Float64Array(1)); T.flags[0] = SIM_SF_RESEARCHING; labView._last = pageGonePut(_pageStructGone, T, _PAGE_STRUCT_GONE_KEYS, 0, labView); }
            Object.defineProperty(labView, 'isResearching', _PAGE_STRUCT_ACCESSORS.isResearching);
            check(!_isInfoPanelBuildingIdleLike(labView), 'active research lab is busy in frame views');
            _pageStructGone.cols.flags[labView._last] = 0;
            check(_isInfoPanelBuildingIdleLike(labView), 'paused research lab is idle');
            labView.spawnQueue = [{}];
            check(!_isInfoPanelBuildingIdleLike(labView), 'queued production is busy');

            for (const [id, value] of Object.entries({ 'cfg-mapsize': '30', 'cfg-map-type': 'arena', 'cfg-starting-energy': '2000000', 'cfg-starting-astar': '2000000' })) document.getElementById(id).value = value;
            readConfigFromMenu();
            startingResourcesConfig = { spawnCounts: { 'building:research': { 1: 8 }, 'unit:king': { 1: 1 } }, researchLevels: {} };
            localPlayerId = 0;
            gameSeed = 17;
            startMainThreadLoops = () => {};
            prewarmItemThumbnails = () => {};
            startGame();
            const labs = collectorSpawners.filter(s => s.owner === 0 && s.type === 'research');
            check(labs.length === 8, 'fixture labs');
            const lab = labs[0], player = players[0];
            ensureResearchThingsReady();
            player.researchPoints = 5000;
            selectedEntities = [lab]; selectedUnits = []; activeSubGroups = {};
            const actions = [];
            queueAction = action => { actions.push(action); processAction(action, 0); return currentTick; };
            setResearchPopupOpen(true);
            const panel = document.getElementById('research-popup-info-panel');
            check(!panel.querySelector('.research-popup-queue-scroll, .info-research-queue-row, .info-research-queue-toggle'), 'no queue in the popup');
            check(panel.textContent.includes('Research points'), 'R shown in the popup');
            // A stat's slider to the top: the levels R covers bought, the rest of R kept.
            const rs = () => [...panel.querySelectorAll('.count-slider[data-count-spec]')].find(el => JSON.parse(el.dataset.countSpec).type === 'research');
            const slider = rs();
            check(slider && !slider.disabled, 'a research slider, enabled with a lab');
            const spec = JSON.parse(slider.dataset.countSpec);
            check(spec.type === 'research' && spec.stats.length >= 1, 'research spec');
            const s0 = spec.stats[0], lv0 = getPlayerResearchLevel(0, s0.kind, s0.key, s0.statKey);
            const plan = researchBuyPlan(0, spec.stats, MAX_RESEARCH_LEVEL, 5000);
            check(plan.bought > 0, 'R covers a level');
            const start = performance.now();
            slider.value = String(MAX_RESEARCH_LEVEL); slider.dispatchEvent(new Event('change', { bubbles: true }));
            const editMs = performance.now() - start;
            check(actions.length === 1 && actions[0].action === 'buyResearch', 'one buy order: ' + JSON.stringify(actions));
            check(getPlayerResearchLevel(0, s0.kind, s0.key, s0.statKey) === plan.levels[0] && plan.levels[0] > lv0, 'levels bought');
            check(Math.abs(player.researchPoints - plan.left) < 1e-9, 'R left ' + player.researchPoints + ' planned ' + plan.left);
            // Ctrl over a slider: the cost to the level under the pointer and the R the player has.
            renderResearchPopupContent();
            const s2 = rs();
            countCtrlHeld = true; countHoverInput = s2; countTooltipPoint = null;
            s2.value = String(MAX_RESEARCH_LEVEL);
            showCountTooltip(s2);
            const tip = document.getElementById('count-slider-tooltip');
            check(tip && !tip.hidden && tip.querySelector('.count-tooltip-cost') && /^R\d+\s+→ R\d+\s+(< R\d+\s+)?[\d.KMBT]+ \/\s+[\d.KMBT]+(\s+<\s+[\d.KMBT]+)?\s+R$/.test(tip.textContent.trim()) && tip.querySelector('.r-res'), 'cost tooltip: ' + (tip && tip.textContent));
            hideCountTooltip(); countCtrlHeld = false;
            // A buy past what R covers: nothing bought, nothing spent.
            player.researchPoints = 0; actions.length = 0;
            renderResearchPopupContent();
            const s3 = rs();
            const lvBefore = getPlayerResearchLevel(0, s0.kind, s0.key, s0.statKey);
            s3.value = String(MAX_RESEARCH_LEVEL); s3.dispatchEvent(new Event('change', { bubbles: true }));
            check(getPlayerResearchLevel(0, s0.kind, s0.key, s0.statKey) === lvBefore && player.researchPoints === 0, 'no R: no levels');
            // The bottom-left corner: R, not a queue fill; no research row.
            player.researchPoints = 1234;
            updateBottomBar(performance.now() + 1e6);
            const label = document.getElementById('bb-research-label');
            check(!document.getElementById('bb-research'), 'no research row');
            check(label && label.querySelector('.bb-lcount').textContent === formatCompactNumber(1234) && label.textContent.includes('1234 R') && label.querySelector('.bb-lcap').textContent === 'R', 'R in the corner: ' + (label && label.textContent));
            // The sidebar's research block for a group of labs: R, no queue.
            selectedEntities = labs.slice(0, 2); updateInfoPanel();
            const sidebar = document.getElementById('info-panel');
            check(!sidebar.querySelector('.info-research-queue-toggle, .info-research-queue-row'), 'no queue in the sidebar');
            const se = sidebar.querySelector('.ipr-se');
            check(!se || /R$/.test(se.textContent.trim()), 'sidebar R: ' + (se && se.textContent));
            return { editMs, bought: plan.bought, left: Math.floor(plan.left), sidebarR: se ? se.textContent : null };
        });
        assert.deepEqual(errors, []);
        console.log('PASS: idle selection; research menus buy levels with R (popup slider, Ctrl cost tooltip, R in the corner and sidebar, no queue).', result);
    } finally {
        if (browser) await browser.close();
        server.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
