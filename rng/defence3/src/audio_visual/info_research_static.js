'use strict';
// The info panel's research block (a research group's section) and the
// player status (nothing selected), static: their elements made once at the
// match's start (info_panel_static.js infoPanelMatchStart), a refresh writes
// values into them (text, attributes, shown or hidden), no markup per refresh.
//
// Research block: the player's research points (R), the thing buttons (every
// research thing, made once) and the stat rows (one per stat group of every
// thing, shown for the things picked). The controls keep their classes and
// data attributes: the same handlers (hud.js bindInfoPanelSectionControls,
// count_bars.js) read them at the press.
// Two of them: the info panel's research section (_ipr) and the research
// popup's (_iprPopup, a lab group's popup: hud.js renderResearchPopupContent;
// its two panes, things and stats). Each is made once and only written.
function _iprNew(popup) { return { el: null, owner: -1, things: [], stats: new Map(), se: null, title: null, popup: !!popup }; }
const _ipr = _iprNew(false), _iprPopup = _iprNew(true);

// A slider of the count bar's markup (count_bars.js countBarHtml), its values written later by _iprBar.
function _iprBarMarkup(others) {
    let m = '';
    for (let i = 0; i < others; i++) m += '<span class="count-other-thumb" hidden></span>';
    const max = MAX_RESEARCH_LEVEL;
    return `<span class="count-control" style="--position:0%;--locked:0%;--reach:0%"><input class="count-slider" type="range" min="0" max="${max}" step="1" value="0" data-floor="0" data-prefix="R" title="">${m}<span class="count-reach" hidden></span><span class="count-min">R0</span><output></output><span class="count-max">R${max}</span></span>`;
}
function _iprBarRefs(ctl) {
    return { ctl, input: ctl.querySelector('input'), out: ctl.querySelector('output'), reach: ctl.querySelector('.count-reach'),
        others: [...ctl.querySelectorAll('.count-other-thumb')] };
}
// countBarHtml's values (count_bars.js researchCountBar): value = the stats'
// lowest level (the floor too), the other levels as extra thumbs.
function _iprBar(B, owner, stats) {
    if (B.input === activeCountBar) return;
    const max = MAX_RESEARCH_LEVEL;
    let value = max, top = 0;
    for (const s of stats) {
        const L = researchBarLevel(owner, s).level;
        if (L < value) value = L;
        if (L > top) top = L;
    }
    value = Math.max(0, Math.min(max, value));
    const text = top > value ? `R${value}–R${top}` : countBarLabel(value, 'R');
    const pos = value / Math.max(1, max) * 100, locked = pos;
    // (Up to where the player's R takes every stat: shaded, its level written at the band's end when there is room.)
    const reach = owner === localPlayerId ? researchReachLevel(owner, stats, getPlayerResearchPoints(owner)) : value, rp = reach / Math.max(1, max) * 100;
    const css = pos + '|' + locked + '|' + rp;
    if (B.ctl._css !== css) { B.ctl.style.setProperty('--position', pos + '%'); B.ctl.style.setProperty('--locked', locked + '%'); B.ctl.style.setProperty('--reach', rp + '%'); B.ctl._css = css; }
    _ipsText(B.reach, 'R' + reach); _ipsShow(B.reach, reach > value && rp - locked >= COUNT_REACH_LABEL_PCT);
    _ipsAttr(B.ctl, 'data-label-side', pos < 40 ? 'after' : 'before');
    _ipsAttr(B.ctl, 'data-edge', pos <= 10 ? 'min' : pos >= 90 ? 'max' : '');
    const spec = JSON.stringify({ type: 'research', owner, stats });
    const label = `Research level: slide up to buy levels with R${top > value ? ' (every selected stat)' : ''} (Ctrl: cost)`;
    const I = B.input;
    // (An order on its way: the thumb where it was let go, count_bars.js syncCountSliderValues.)
    const ahead = I._ahead && localOrderShownAhead(I._ahead.at, I._ahead.tick, RESEARCH_AHEAD_MS) ? I._ahead.target : null;
    _ipsAttr(I, 'value', value); { const v = String(ahead === null ? value : Math.max(value, ahead)); if (I.value !== v) I.value = v; }
    _ipsAttr(I, 'data-floor', value); _ipsAttr(I, 'data-count-spec', spec);
    _ipsAttr(I, 'data-label', label); _ipsAttr(I, 'aria-label', label); _ipsAttr(I, 'aria-valuetext', text);
    const off = owner !== localPlayerId || !hasOwnedActiveResearchLab(owner);
    if (I.disabled !== off) I.disabled = off;
    _ipsText(B.out, text);
    // (The other levels above the value, one thumb each, distinct.)
    let k = 0;
    if (top > value) for (const s of stats) {
        const t = researchBarLevel(owner, s).level;
        if (t <= value) continue;
        let seen = false;
        for (let j = 0; j < k; j++) if (B.others[j]._v === t) { seen = true; break; }
        if (seen || k >= B.others.length) continue;
        const o = B.others[k++];
        if (o._v !== t) { o.style.left = `calc((100% - 4px) * ${t / Math.max(1, max)})`; o._v = t; }
        _ipsShow(o, true);
    }
    for (; k < B.others.length; k++) { _ipsShow(B.others[k], false); B.others[k]._v = -1; }
}

// ---- the markup, made once ----
function _iprMarkup(popup) {
    const things = RESEARCH_THINGS;
    // (One stat row per stat group: _buildResearchMultiStatEntries's keys.)
    const groups = new Map();
    for (const thing of things) for (const stat of thing.stats || []) {
        const k = getResearchMultiStatGroupKey(stat);
        if (!groups.has(k)) groups.set(k, 0);
        groups.set(k, groups.get(k) + 1);
    }
    const summary = '<div class="research-energy-summary"><span>Research points</span><span title="R: bought research levels are paid from it"><span class="ipr-se"></span> <span class="r-res">R</span></span></div>';
    let buttons = '';
    for (const thing of things) buttons += `<button class="info-research-thing-btn info-thing-btn${thing.kind === 'unit' ? ' info-thing-btn-unit' : ''}" data-thing-id="${_ipsEsc(thing.kind + ':' + thing.key)}" title="${_ipsEsc(thing.label)}"><img src="${getItemThumbnail(thing.key, 24)}" width="24" height="24"></button>`;
    let rows = '';
    for (const [k, n] of groups) rows += `<div class="compact-research-row ipr-stat" data-k="${_ipsEsc(k)}" hidden><span class="compact-research-name"></span><button type="button" class="info-research-stat-matrix-btn" style="padding:0 3px;height:16px;line-height:14px;font-size:10px">M</button>${_iprBarMarkup(Math.max(0, n - 1))}</div>`;
    // (The popup's layout: hud.js renderResearchThreeColumnLayout's panes, the picked things' title over the stats.)
    if (popup) return `<div class="ipr">${summary}<div class="research-popup-three-col"><div class="research-popup-pane research-popup-selector-pane"><div class="research-popup-pane-title">Things</div><div class="info-row" style="display:flex;flex-wrap:wrap;gap:4px;align-items:flex-start">${buttons}</div></div>`
        + `<div class="research-popup-pane research-popup-stats-pane"><div class="research-popup-pane-title ipr-title"></div><div class="research-stat-pane ipr-stats">${rows}</div></div></div></div>`;
    return `<div class="ipr" style="margin-top:4px;border-top:1px solid #333;padding-top:4px">${summary}<div class="info-row" style="display:flex;flex-wrap:wrap;gap:4px;align-items:flex-start">${buttons}</div><div class="research-stat-pane ipr-stats">${rows}</div></div>`;
}
// Made in its host once: the info panel's research section (info_panel_static.js), the popup's (I = _iprPopup).
function infoResearchStaticMake(host, I = _ipr) {
    I.el = null; I.stats = new Map(); I.owner = -1;
    if (!host || typeof RESEARCH_THINGS === 'undefined') return;
    host.innerHTML = _iprMarkup(I.popup);
    const el = I.el = host.firstElementChild || null;
    if (!el) return;
    I.things = [...el.querySelectorAll('.info-research-thing-btn')].map(b => ({ b, id: b.dataset.thingId }));
    _iprGridInit(I);
    I.se = el.querySelector('.ipr-se'); I.title = el.querySelector('.ipr-title');
    for (const r of el.querySelectorAll('.ipr-stat')) { r._h = true; I.stats.set(r.dataset.k, { row: r, name: r.querySelector('.compact-research-name'), m: r.querySelector('.info-research-stat-matrix-btn'), bar: _iprBarRefs(r.querySelector('.count-control')) }); }
    _iprBind(el, I);
}
// The controls, bound once (hud.js bindInfoPanelSectionControls' handlers: they read the data attributes at the press).
// (The things picked are the scope's, both instances': each shows the press at once.)
function _iprBind(el, I) {
    const int = v => Number.parseInt(v, 10);
    const pick = (T, ev) => {
        const owner = int(T.b.dataset.owner), scope = T.b.dataset.scope;
        if (!Number.isFinite(owner) || !scope) return;
        setResearchThingPanelSelection(owner, scope, T.id, ev);
        updateInfoPanel();
        const popup = document.getElementById('research-popup');
        if (popup && !popup.classList.contains('hidden') && typeof renderResearchPopupContent === 'function') renderResearchPopupContent();
    };
    for (const T of I.things) bindInstantPress(T.b, ev => pick(T, ev));
    // (A press picks the thing; moved on, it drags its tile: layout_edit.js.)
    const G = I.grid;
    if (G) G.addEventListener('pointerdown', ev => {
        if (ev.button !== 0) return;
        const b = ev.target instanceof Element && ev.target.closest('.info-research-thing-btn'), T = b && I.things.find(t => t.b === b);
        if (!T) return;
        gridDragTile(ev, b, G, () => {
            if (!layoutChangeBegin()) return null;
            // (Never moved before: into the grid for the drag. One free row more to drop on.)
            I.dragging = true;
            if (!I.width) I.width = G.clientWidth;
            _iprLayout(I);
            if (!I.cell) { I.dragging = false; return null; }
            return { w: IPR_CELL, h: IPR_CELL, gap: IPR_GAP, cols: I.cols, rows: I.rows };
        }, to => {
            const moved = gridDropTile(I.cell, T.id, to);
            if (!moved) return;
            const S = researchLayoutSaved(), k = _iprLayoutKey(I);
            gridSaveTiles(S[k] || (S[k] = {}), I.cell, I.cols, moved);
            researchLayoutSet(S);
        }, () => { I.dragging = false; _iprLayout(I); layoutChangeEnd(); });
    });
    for (const b of el.querySelectorAll('.info-research-stat-matrix-btn')) bindInstantPress(b, () => {
        if (!b.dataset.kind) return;
        openResearchStatMatrixPopup(b.dataset.kind, b.dataset.key, b.dataset.statKey, int(b.dataset.fromLevel), int(b.dataset.toLevel));
    });
}

// ---- the things' places ----
// In the default order, one after another, until the player drags one (layout_edit.js): then a grid
// of fixed cells, each thing at its own (kept in localStorage; the info panel's and the popup's apart: one is narrow,
// the other wide). As many columns as fit the width, from a ResizeObserver (none, and no grid, without a layout).
const RESEARCH_LAYOUT_STORE = 'defence3.researchLayout', IPR_CELL = 32, IPR_GAP = 4;
let _iprLayouts = null;
function _iprLayoutKey(I) { return I.popup ? 'popup' : 'panel'; }
function researchLayoutSaved() {
    if (_iprLayouts) return _iprLayouts;
    let v = null;
    try { v = JSON.parse(localStorage.getItem(RESEARCH_LAYOUT_STORE) || '{}'); } catch (_) { }
    return _iprLayouts = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
function researchLayoutSet(v) {
    _iprLayouts = v;
    try { localStorage.setItem(RESEARCH_LAYOUT_STORE, JSON.stringify(v)); } catch (_) { }
    researchLayoutRefresh();
}
function researchLayoutRefresh() { _iprLayout(_ipr); _iprLayout(_iprPopup); }
function _iprGridInit(I) {
    if (I.seen) I.seen.disconnect();
    I.seen = null; I.cell = null; I.width = 0;
    I.grid = I.things.length ? I.things[0].b.parentElement : null;
    _iprLayout(I);
}
function _iprLayout(I) {
    const G = I.grid;
    if (!G) return;
    const S = researchLayoutSaved()[_iprLayoutKey(I)], own = !!S && typeof S === 'object' && Object.keys(S).length > 0;
    if (!own && !I.dragging) {
        if (I.seen) { I.seen.disconnect(); I.seen = null; I.width = 0; }
        if (I.cell) { I.cell = null; G.classList.remove('ipr-grid'); }
        return;
    }
    // (Its width: the observer's first report comes with the next frame that shows it.)
    if (!I.seen) {
        I.seen = new ResizeObserver(es => { const w = es[es.length - 1].contentRect.width; if (w > 0 && w !== I.width) { I.width = w; _iprLayout(I); } });
        I.seen.observe(G);
    }
    if (!(I.width > 0)) return;
    const ids = I.things.map(T => T.id), n = ids.length, C = Math.max(1, Math.floor((I.width + IPR_GAP) / (IPR_CELL + IPR_GAP)));
    const want = ids.map((id, k) => own && gridCellSaved(S[id]) ? S[id] : [k % C, Math.floor(k / C)]);
    // (One free row more to drop on while one is dragged.)
    const R = Math.max(want.reduce((m, p) => p[0] < C ? Math.max(m, p[1] + 1) : m, 1), Math.ceil(n / C)) + (I.dragging ? 1 : 0);
    I.cell = gridPlaceTiles(ids, want, C, R); I.cols = C; I.rows = R;
    for (const T of I.things) { const i = I.cell.get(T.id); T.b.style.gridArea = `${Math.floor(i / C) + 1} / ${i % C + 1}`; }
    G.style.gridTemplate = `repeat(${R}, ${IPR_CELL}px) / repeat(${C}, ${IPR_CELL}px)`;
    G.classList.add('ipr-grid');
}

// ---- writes ----
// lab: the group's standing lab.
function infoResearchStaticWrite(lab, I = _ipr) {
    if (!I.el || !lab) return;
    const owner = lab.owner, scope = `group:${owner}`;
    if (I.owner !== owner) { I.owner = owner; for (const T of I.things) { _ipsAttr(T.b, 'data-owner', owner); _ipsAttr(T.b, 'data-scope', scope); } }
    _ipsText(I.se, formatBigNumber(Math.floor(getPlayerResearchPoints(owner))));
    // The things picked and their stat rows.
    const sel = getResearchThingPanelSelection(owner, scope), picked = sel.selectedThingIds;
    for (const T of I.things) { const on = picked.includes(T.id); if (T.b._sel !== on) { T.b.classList.toggle('info-thing-btn-selected', on); T.b._sel = on; } }
    if (I.title) _ipsText(I.title, getResearchThingSelectionTitle(sel));
    const things = sel.selectedThings, single = things.length <= 1;
    const shown = new Set();
    for (const entry of _buildResearchMultiStatEntries(things)) {
        const S = I.stats.get(entry.groupKey);
        if (!S) continue;
        shown.add(entry.groupKey);
        _ipsShow(S.row, true);
        const first = entry.items[0], stats = entry.items.map(it => ({ kind: it.thing.kind, key: it.thing.key, statKey: it.stat.statKey }));
        _ipsText(S.name, single ? first.stat.label : entry.label);
        _ipsShow(S.m, single);
        if (single) {
            const L = researchBarLevel(owner, stats[0]).level;
            _ipsAttr(S.m, 'data-kind', stats[0].kind); _ipsAttr(S.m, 'data-key', stats[0].key); _ipsAttr(S.m, 'data-stat-key', stats[0].statKey);
            _ipsAttr(S.m, 'data-from-level', L); _ipsAttr(S.m, 'data-to-level', Math.min(MAX_RESEARCH_LEVEL, L + 1));
        }
        _iprBar(S.bar, owner, stats);
    }
    for (const [k, S] of I.stats) if (!shown.has(k)) _ipsShow(S.row, false);
}

// ---- the player status (nothing selected) ----
// Every row it can have made once (hud.js buildInfoPanelEnergyDeltaHtml,
// buildInfoPanelAstarBudgetHtml, buildInfoPanelIdleWorkersHtml and
// utils_networking.js buildInfoPanelPlayerStatusHtml are its markup): a row
// per metric, per unit type and per building type, in the order those sort
// them; a refresh shows the rows with something and writes their values.
// The online players' and network rows are made again only when the players
// change (a join, a leave, the ping/remove toggles), not per refresh.
const _ipst = { host: null, sec: {}, rows: [], peers: null, net: null };
const _IPST_SEP = '<div style="border-bottom:1px solid #333;margin:4px 0"></div>';
const _ipstWinBtn = (cls, metric) => `<button class="${cls}" data-metric="${_ipsEsc(metric)}" style="cursor:pointer;background:#1b1b1b;color:#9dd;border:1px solid #3b4a52;border-radius:3px;font-size:10px;line-height:1;padding:1px 5px;min-width:34px;text-align:center"></button>`;
const _ipstVal = w => `<span class="info-value ipst-v" style="flex:0 0 ${w}px;min-width:${w}px;padding-left:${w === 84 ? 4 : 6}px;text-align:right;font-variant-numeric:tabular-nums;color:#ddd"></span>`;
// A rate row: window button, the thing's select button, the value.
function _ipstRateRow(cls, metric, domain, filterKey, thumb, title) {
    return `<div class="info-row ipst-r" style="margin:0;gap:6px;align-items:center">${_ipstWinBtn(cls, metric)}${_buildInfoPanelThingSelectableVisualHtml(domain, filterKey, thumb, 40, title)}${_ipstVal(84)}</div>`;
}
function _ipstTitle(key, title, controls) { return `<div class="ipst-t" data-k="${key}">${_buildCollapsibleInfoSectionTitle(key, title, controls)}</div>`; }
function _ipstStatusMarkup() {
    const P = _ipst.plan = { e: [], a: [], u: [], b: [] };
    const units = Object.keys(BASE_UNIT_STATS), cards = Object.keys(BASE_CARD_TYPES);
    const towers = (typeof BUILD_CATEGORIES !== 'undefined' && BUILD_CATEGORIES.towers) || [];
    const byLabel = f => (a, b) => f(a).localeCompare(f(b));
    let h = '';
    // Energy rates.
    h += _ipstTitle('energyDelta', '⚡/s', _buildInfoPanelRosterModeButtonHtml('all-owned', 'total', 'all', 'All', 'Select all owned units and buildings', 28) + _ipstWinBtn('info-energy-delta-window-btn', 'total') + _ipstVal(84));
    h += '<div class="ipst-body" data-k="energyDelta">';
    const eFixed = [['collect', 'collector'], ['salvage', 'salvager_unit'], ['research', 'researcher_unit'], ['builder', 'builder_unit'], ['healer', 'healer_unit']];
    for (const [m, u] of eFixed) { P.e.push({ kind: 'fixed', metric: m, src: m, upkeep: m }); h += _ipstRateRow('info-energy-delta-window-btn', m, 'units', u, { thumbKey: u, isUnit: true }, `Select all ${_infoPanelFilterName('units', u)}`); }
    if (SHRINES_ENABLED) { P.e.push({ kind: 'fixed', metric: 'shrine', src: 'shrine', upkeep: 'shrine', fine: true }); h += _ipstRateRow('info-energy-delta-window-btn', 'shrine', 'buildings', 'shrine', { thumbKey: 'shrine', isUnit: false }, `Select all ${_infoPanelFilterName('buildings', 'shrine')}`); }
    const explicit = new Set(eFixed.map(x => x[1]));
    P.e.push({ kind: 'sep', group: 'u' }); h += `<div class="ipst-r">${_IPST_SEP}</div>`;
    for (const u of units.filter(u => !explicit.has(u)).sort(byLabel(_prettyUnitTypeLabel))) { P.e.push({ kind: 'unit', type: u, metric: 'unit_' + u }); h += _ipstRateRow('info-energy-delta-window-btn', 'unit_' + u, 'units', u, { thumbKey: u, isUnit: true }, `Select all ${getUnitDisplayName(u)}`); }
    P.e.push({ kind: 'sep', group: 'b' }); h += `<div class="ipst-r">${_IPST_SEP}</div>`;
    for (const b of cards.slice().sort(byLabel(_prettyBuildingTypeLabel))) { P.e.push({ kind: 'building', type: b, metric: 'building_' + b }); h += _ipstRateRow('info-energy-delta-window-btn', 'building_' + b, 'buildings', b, { thumbKey: b, isUnit: false }, `Select all ${_prettyBuildingTypeLabel(b)}`); }
    h += '</div>' + _IPST_SEP;
    // ★ rates.
    h += _ipstTitle('astarDelta', '★/s', _buildInfoPanelRosterModeButtonHtml('all-owned', 'total', 'all', 'All', 'Select all owned units and buildings', 28) + _ipstWinBtn('info-astar-window-btn', 'total') + _ipstVal(84));
    h += '<div class="ipst-body" data-k="astarDelta">';
    const aFixed = [['astarCollector', 'astar_collector', ev => ev.unitType === 'astar_collector'], ['king', 'king', ev => ev.unitMetric === 'king'], ['collector', 'collector', ev => ev.unitMetric === 'collector'],
        ['salvager', 'salvager_unit', ev => ev.unitMetric === 'salvager'], ['builder', 'builder_unit', ev => ev.unitMetric === 'builder'], ['healer', 'healer_unit', ev => ev.unitMetric === 'healer'], ['researcher', 'researcher_unit', ev => ev.unitMetric === 'researcher']];
    for (const [m, u, f] of aFixed) { P.a.push({ kind: 'fixed', metric: m, match: f }); h += _ipstRateRow('info-astar-window-btn', m, 'units', u, { thumbKey: u, isUnit: true }, `Select all ${_infoPanelFilterName('units', u)}`); }
    if (SHRINES_ENABLED) { P.a.push({ kind: 'fixed', metric: 'shrine', match: ev => ev.source === 'shrine', fine: true }); h += _ipstRateRow('info-astar-window-btn', 'shrine', 'buildings', 'shrine', { thumbKey: 'shrine', isUnit: false }, `Select all ${_infoPanelFilterName('buildings', 'shrine')}`); }
    const special = new Set(['king', 'collector', 'astar_collector', 'salvager_unit', 'builder_unit', 'healer_unit', 'researcher_unit']);
    for (const u of units.filter(u => !special.has(u)).sort()) { P.a.push({ kind: 'unit', type: u, metric: 'u_' + u, match: ev => ev.unitType === u }); h += _ipstRateRow('info-astar-window-btn', 'u_' + u, 'units', u, { thumbKey: u, isUnit: true }, `Select all ${_infoPanelFilterName('units', u)}`); }
    P.a.push({ kind: 'sep', group: 'b' }); h += `<div class="ipst-r">${_IPST_SEP}</div>`;
    for (const b of cards.slice().sort(byLabel(_prettyBuildingTypeLabel))) { P.a.push({ kind: 'building', type: b, metric: 'b_' + b }); h += _ipstRateRow('info-astar-window-btn', 'b_' + b, 'buildings', b, { thumbKey: b, isUnit: false }, `Select all ${_infoPanelFilterName('buildings', b)}`); }
    h += '</div>' + _IPST_SEP;
    // Units and buildings: idle / total by type.
    h += _ipstTitle('units', 'Units', _buildInfoPanelRosterModeButtonHtml('units', 'total', 'all', 'All', 'Select all units', 28) + _buildInfoPanelRosterModeButtonHtml('units', 'total', 'idle', 'Idle', 'Select idle units', 35) + _ipstVal(72));
    h += '<div class="ipst-body" data-k="units">';
    for (const u of units.slice().sort(_compareInfoPanelUnitTypes)) { P.u.push({ key: u }); h += `<div class="ipst-r">${_buildInfoPanelRosterRow('units', u, _prettyUnitTypeLabel(u), 0, 0, 'units')}</div>`; }
    h += '</div>' + _IPST_SEP;
    h += _ipstTitle('buildings', 'Buildings', _buildInfoPanelRosterModeButtonHtml('buildings', 'total', 'all', 'All', 'Select all buildings', 28) + _buildInfoPanelRosterModeButtonHtml('buildings', 'total', 'idle', 'Idle', 'Select idle buildings', 35) + _ipstVal(72));
    h += '<div class="ipst-body" data-k="buildings">';
    // (getFrameBuildingSummary's keys: tower:<type>, barrack:<unit type>, else the type.)
    // (A type outside the towers' list can still be a tower (the cloud portals): both keys, the one it has shows.)
    const bkeys = cards.flatMap(t => t.startsWith('barrack_') ? [{ key: 'barrack:' + t.slice(8), stats: t }] : towers.includes(t) ? [{ key: 'tower:' + t, stats: t }] : [{ key: t, stats: t }, { key: 'tower:' + t, stats: t }]);
    for (const b of bkeys.sort((x, y) => getBuildingDisplayName(x.stats).localeCompare(getBuildingDisplayName(y.stats)))) { P.b.push(b); h += `<div class="ipst-r">${_buildInfoPanelRosterRow('buildings', b.key, getBuildingDisplayName(b.stats), 0, 0, 'buildings')}</div>`; }
    h += '</div>' + _IPST_SEP;
    h += '<div class="ipst-online"></div>';
    return h;
}
function infoStatusStaticMake(host) {
    _ipst.host = host; _ipst.sec = {}; _ipst.peers = null; _ipst.net = null;
    if (!host) return;
    host.innerHTML = _ipstStatusMarkup();
    for (const t of host.querySelectorAll('.ipst-t')) {
        const k = t.dataset.k, arrow = t.querySelector('button.info-section-toggle');
        _ipst.sec[k] = { arrow, win: t.querySelector('[data-metric]'), v: t.querySelector('.ipst-v'), body: host.querySelector(`.ipst-body[data-k="${k}"]`) };
        _ipst.sec[k].body._h = false;
    }
    const rowsOf = k => [..._ipst.sec[k].body.children].map(el => { el._h = false; return { el, win: el.querySelector('[data-metric]'), v: el.querySelector('.ipst-v') || el.querySelector('.info-value') }; });
    _ipst.rows = { e: rowsOf('energyDelta'), a: rowsOf('astarDelta'), u: rowsOf('units'), b: rowsOf('buildings') };
    _ipst.online = host.querySelector('.ipst-online');
    bindInfoPanelPlayerStatusControls(host);
}
function _ipstSection(k, controlsValue, color) {
    const S = _ipst.sec[k], collapsed = _isInfoSectionCollapsed(k), title = S.arrow.getAttribute('title') || '';
    _ipsText(S.arrow, collapsed ? '▸' : '▾');
    _ipsAttr(S.arrow, 'title', title.replace(/^(Expand|Collapse)/, collapsed ? 'Expand' : 'Collapse'));
    _ipsShow(S.body, !collapsed);
    if (S.v && controlsValue !== undefined) { _ipsText(S.v, controlsValue); if (color) _ipsColor(S.v, color); }
    return !collapsed;
}
function _ipstWin(btn, sec) { _ipsText(btn, sec + 's'); _ipsAttr(btn, 'title', `Window: ${sec}s (click to cycle 1s/10s/30s/60s)`); }
const _ipstFmt = v => !Number.isFinite(v) || Math.abs(v) < 0.05 ? '0.0' : `${v > 0 ? '+' : ''}${formatBigNumber(v, 1)}`;
const _ipstFine = v => !Number.isFinite(v) || Math.abs(v) < 0.0005 ? '0.0' : Math.abs(v) >= 0.05 ? _ipstFmt(v) : `${v > 0 ? '+' : ''}${v.toFixed(Math.abs(v) < 0.005 ? 4 : 3)}`;
// The ★ log's rates of every row, one pass a window length (_getPlayerAstarDeltaRate's sums).
function _ipstAstarRates(owner, plan) {
    const out = new Float64Array(plan.length + 1), bucket = _ensureAstarLogPlayer(owner);
    if (!bucket || !bucket.length) return out;
    const wins = new Map();
    const want = (i, sec) => { let a = wins.get(sec); if (!a) wins.set(sec, a = []); a.push(i); };
    want(plan.length, Math.max(1, Number(getAstarWindowSeconds('total')) || ENERGY_DELTA_DEFAULT_WINDOW_SECONDS));
    for (let i = 0; i < plan.length; i++) if (plan[i].match) want(i, Math.max(1, Number(getAstarWindowSeconds(plan[i].metric)) || ENERGY_DELTA_DEFAULT_WINDOW_SECONDS));
    // (By the running sums: hud.js _deltaStore.)
    const DL = typeof _deltaList === 'function' && _DELTA_STORE_ON ? _deltaList('a', owner) : null;
    if (DL) {
        for (const [sec, rows] of wins) {
            const w = Math.max(1, Math.floor(TICK_RATE * sec));
            for (let k = 0; k < DL.length; k++) { const s = DL[k], d = _deltaWindow(s, s.c, w); if (d !== 0) for (const i of rows) if (i === plan.length || plan[i].match(s)) out[i] += d; } for (const i of rows) out[i] /= sec;
        }
        return out;
    }
    let longest = 1; for (const s of wins.keys()) if (s > longest) longest = s;
    _pruneTickLogBucket(bucket, gameTime - Math.max(Math.floor(TICK_RATE * longest) * 2, Math.floor(TICK_RATE * ASTAR_USAGE_LOG_MAX_SECONDS)));
    for (const [sec, rows] of wins) {
        const cutoff = gameTime - Math.max(1, Math.floor(TICK_RATE * sec));
        // (Newest back to the window's start: the log is in tick order.)
        for (let k = bucket.length - 1; k >= 0; k--) {
            const ev = bucket[k];
            if (!ev || !Number.isFinite(ev.tick)) continue;
            if (ev.tick < cutoff) break;
            const d = Number.isFinite(Number(ev.delta)) ? Number(ev.delta) : -(Math.max(0, Number(ev.used) || 0));
            for (const i of rows) if (i === plan.length || plan[i].match(ev)) out[i] += d;
        }
        for (const i of rows) out[i] /= sec;
    }
    return out;
}
// (true: something to show.)
function infoStatusStaticWrite() {
    if (!_ipst.host || !gameStarted) return false;
    const owner = localPlayerId;
    if (!Number.isFinite(owner) || owner < 0 || owner >= players.length) { _ipstOnline(); return false; }
    const P = _ipst.plan, R = _ipst.rows;
    // Energy.
    const up = typeof getPlayerUpKeepBreakdown === 'function' ? getPlayerUpKeepBreakdown(owner) : { total: 0, unitTypes: {}, buildingTypes: {} };
    const uT = up.unitTypes || {}, bT = up.buildingTypes || {};
    const upOf = m => m === 'total' ? Math.max(0, Number(up.total) || 0) : m === 'collect' ? Math.max(0, Number(uT.collector) || 0) : m === 'salvage' ? Math.max(0, Number(uT.salvager_unit) || 0)
        : m === 'research' ? Math.max(0, Number(uT.researcher_unit) || 0) : m === 'builder' ? Math.max(0, Number(uT.builder_unit) || 0) : m === 'healer' ? Math.max(0, Number(uT.healer_unit) || 0) : 0;
    const color = v => getDeltaRateColor(v, 'energy', owner);
    const totalSec = getEnergyDeltaWindowSeconds('total'), total = getPlayerEnergyDeltaRate(owner, '', totalSec) - upOf('total');
    _ipstWin(_ipst.sec.energyDelta.win, totalSec);
    if (_ipstSection('energyDelta', _ipstFmt(total) + ' ⚡/s', color(total))) {
        let anyU = false, anyB = false;
        for (let i = 0; i < P.e.length; i++) {
            const p = P.e[i], r = R.e[i];
            if (p.kind === 'sep') continue;
            let show = true, sec, value;
            if (p.kind === 'fixed') { sec = getEnergyDeltaWindowSeconds(p.metric); value = getPlayerEnergyDeltaRate(owner, p.src, sec) - upOf(p.upkeep); }
            else if (p.kind === 'unit') { const k = Math.max(0, Number(uT[p.type]) || 0); show = k > 0; if (show) { anyU = true; sec = getEnergyDeltaWindowSeconds(p.metric); value = -k; } }
            else { const k = Math.max(0, Number(bT[p.type]) || 0); show = k > 0; if (show) { anyB = true; sec = totalSec; value = -k; } }
            _ipsShow(r.el, show);
            if (!show) continue;
            _ipstWin(r.win, sec); _ipsText(r.v, (p.fine ? _ipstFine : _ipstFmt)(value) + ' ⚡/s'); _ipsColor(r.v, color(value));
        }
        for (let i = 0; i < P.e.length; i++) if (P.e[i].kind === 'sep') _ipsShow(R.e[i].el, P.e[i].group === 'u' ? anyU : anyB);
    }
    // ★.
    const rates = _ipstAstarRates(owner, P.a), aColor = v => getDeltaRateColor(v, 'astar', owner), aTotal = rates[P.a.length];
    _ipstWin(_ipst.sec.astarDelta.win, getAstarWindowSeconds('total'));
    if (_ipstSection('astarDelta', _ipstFmt(aTotal) + ' ★/s', aColor(aTotal))) {
        const summary = typeof getFrameUnitSummary === 'function' ? getFrameUnitSummary(owner) : null;
        let anyB = false;
        for (let i = 0; i < P.a.length; i++) {
            const p = P.a[i], r = R.a[i];
            if (p.kind === 'sep') continue;
            let show = true;
            if (p.kind === 'unit') { const g = summary ? summary.get(p.type) : null; show = !!(g && g.total > 0); }
            else if (p.kind === 'building') { show = !!bT[p.type]; if (show) anyB = true; }
            _ipsShow(r.el, show);
            if (!show) continue;
            const v = p.kind === 'building' ? 0 : rates[i];
            _ipstWin(r.win, getAstarWindowSeconds(p.metric)); _ipsText(r.v, (p.fine ? _ipstFine : _ipstFmt)(v) + ' ★/s'); _ipsColor(r.v, aColor(v));
        }
        for (let i = 0; i < P.a.length; i++) if (P.a[i].kind === 'sep') _ipsShow(R.a[i].el, anyB);
    }
    // Rosters (the frame's counts by type).
    const fu = typeof getFrameUnitSummary === 'function' ? getFrameUnitSummary(owner) : null, fb = typeof getFrameBuildingSummary === 'function' ? getFrameBuildingSummary(owner) : null;
    let uIdle = 0, uTotal = 0;
    if (fu) for (const g of fu.values()) { uIdle += g.idle; uTotal += g.total; }
    if (_ipstSection('units', `${uIdle} / ${uTotal}`)) for (let i = 0; i < P.u.length; i++) {
        const g = fu ? fu.get(P.u[i].key) : null, show = !!(g && g.total > 0);
        _ipsShow(R.u[i].el, show);
        if (show) _ipsText(R.u[i].v, `${g.idle} / ${g.total}`);
    }
    if (_ipstSection('buildings', fb ? `${fb.idle} / ${fb.total}` : '0 / 0')) for (let i = 0; i < P.b.length; i++) {
        const g = fb ? fb.groups.get(P.b[i].key) : null, show = !!(g && g.total > 0);
        _ipsShow(R.b[i].el, show);
        if (show) _ipsText(R.b[i].v, `${g.idle} / ${g.total}`);
    }
    _ipstOnline();
    return true;
}
// Online players and the network (multiplayer): their rows made again when
// the players or the toggles change, values written per refresh.
function _ipstOnline() {
    const host = _ipst.online;
    const mp = isMultiplayer && gameStarted && Array.isArray(lobbyPlayers) && lobbyPlayers.length > 0;
    _ipsShow(host, mp);
    if (!mp) return;
    const peers = lobbyPlayers.filter(lp => lp && lp.peerId);
    const key = peers.map(lp => lp.peerId + '\u0001' + (lp.name || '')).join('\u0002') + '|' + infoPanelShowPing + infoPanelShowHostRemoveButtons + isHost + _isInfoSectionCollapsed('network');
    if (_ipst.peers !== key) {
        _ipst.peers = key;
        const setup = computeTeamSetupFromLobby();
        let h = '<div class="info-title">Online Players</div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 5px 0;color:#9aa;font-size:10px;">'
            + `<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input id="info-toggle-show-ping" type="checkbox" ${infoPanelShowPing ? 'checked' : ''} /> Ping</label>`
            + (isHost ? `<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;"><input id="info-toggle-show-remove" type="checkbox" ${infoPanelShowHostRemoveButtons ? 'checked' : ''} /> Remove Buttons</label>` : '') + '</div>';
        for (const lp of peers) {
            const teamId = setup.teamByPeer[lp.peerId], teamColor = Number.isFinite(teamId) ? (teamColorById[teamId] || PLAYER_COLORS[teamId] || '#888') : '#888', name = _escapeHtml(lp.name || defaultLobbyName(lp.peerId));
            h += `<div class="info-row ipst-p" style="align-items:center;gap:6px"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${teamColor};border:1px solid #444;flex:0 0 auto"></span>`
                + `<span class="info-label" style="color:#ddd;flex:1 1 48px;min-width:48px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${name}">${name}</span>`
                + (infoPanelShowPing ? '<span class="info-value ipst-ping" style="flex:0 0 auto;color:#8cf;text-align:right;min-width:56px" title="Round trip time"></span>' : '')
                + '<span class="info-value ipst-state" style="flex:0 0 auto;text-align:right"></span>'
                + (isHost && infoPanelShowHostRemoveButtons && lp.peerId !== myPeerId ? `<button class="host-remove-player-btn" data-peer-id="${_escapeHtml(lp.peerId)}" style="cursor:pointer;background:#2a1111;color:#f88;border:1px solid #744;border-radius:3px;font-size:10px;padding:2px 6px">Remove</button>` : '') + '</div>';
        }
        // (The network rows: buildNetworkInfoPanelHtml's, values written below.)
        h += `<div class="ipst-net">${_buildCollapsibleInfoSectionTitle('network', 'Network', `<span style="color:#8ab;font-size:10px">${TICK_RATE} TPS · auto</span>`)}`;
        if (!_isInfoSectionCollapsed('network')) {
            for (const id of ['tps', 'cmd', 'delay', 'ping', 'wait', 'desync', 'resend', 'host', 'repair', 'last'])
                h += `<div class="info-row ipst-n" data-n="${id}" style="gap:6px"><span class="info-label" style="color:#9aa"></span><span class="info-value" style="font-variant-numeric:tabular-nums"></span></div>`;
            h += '<table style="width:100%;border-collapse:collapse;font-size:10px;color:#abc;margin-top:3px"><tr style="color:#789"><th style="text-align:left">Player</th><th style="padding-left:6px;text-align:right">Ping</th><th style="padding-left:6px;text-align:right">Jitter</th><th style="padding-left:6px;text-align:right" title="Input delay in ticks">Delay</th><th style="padding-left:6px;text-align:right" title="Share of the last 10s spent waiting">Wait</th><th></th></tr>';
            for (const lp of peers) h += `<tr class="ipst-np"><td style="color:#ddd;max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${_escapeHtml(lp.name || defaultLobbyName(lp.peerId))}</td><td style="padding-left:6px;text-align:right"></td><td style="padding-left:6px;text-align:right"></td><td style="padding-left:6px;text-align:right"></td><td style="padding-left:6px;text-align:right"></td><td style="color:#fc8"></td></tr>`;
            h += '</table>';
        }
        h += '</div>';
        host.innerHTML = h;
        bindInfoPanelPlayerStatusControls(host);
        _ipst.net = { players: [...host.querySelectorAll('.ipst-p')].map(el => ({ ping: el.querySelector('.ipst-ping'), state: el.querySelector('.ipst-state') })),
            rows: Object.fromEntries([...host.querySelectorAll('.ipst-n')].map(el => [el.dataset.n, { el, l: el.children[0], v: el.children[1] }])),
            table: [...host.querySelectorAll('.ipst-np')].map(tr => [...tr.children]) };
        for (const r of Object.values(_ipst.net.rows)) r.el._h = false;
    }
    const N = _ipst.net, setup = computeTeamSetupFromLobby(), now = performance.now();
    peers.forEach((lp, i) => {
        const P = N.players[i]; if (!P) return;
        const state = getPeerMatchState(lp.peerId, setup);
        if (P.ping) _ipsText(P.ping, getPeerLatencyLabel(lp.peerId));
        _ipsText(P.state, state === 'spectator' ? 'Spectator' : state === 'left' ? 'Disconnected' : state === 'removed' ? 'Removed' : 'Playing');
        _ipsColor(P.state, state === 'spectator' ? '#fc8' : state === 'left' ? '#f88' : state === 'removed' ? '#f66' : '#9f9');
    });
    if (!N.rows.tps) return;
    const row = (id, show, label, value, color = '#cde') => { const r = N.rows[id]; _ipsShow(r.el, show); if (!show) return; _ipsText(r.l, label); _ipsText(r.v, value); _ipsColor(r.v, color); };
    const delayTicks = Math.floor(Number(LOCKSTEP_PIPELINE_TICKS) || 0), tps = netCompletedSimulationTps() ?? (Number(_tpsDisplay) || 0), lead = netCommandLeadTicks(), seen = Math.min(TICK_RATE, Math.max(1, tps || TICK_RATE)), stall = netStallPercent(now);
    row('tps', true, 'Tick rate', `${Math.round(tps * 10) / 10} / ${TICK_RATE} TPS`, tps >= TICK_RATE * 0.9 ? '#9f9' : '#fc8');
    row('cmd', true, 'Command delay', `${lead} ticks (~${Math.round(lead * 1000 / seen)} ms) · equal for all`);
    const link = isHost ? null : netGetHostLinkStats();
    row('delay', true, isHost ? 'Your input delay' : 'Input delay', isHost ? `${delayTicks} ticks (${Math.round(delayTicks * TICK_MS)} ms)` : `${delayTicks} ticks (${Math.round((delayTicks + 1) * TICK_MS)} ms) auto`);
    row('ping', !isHost, 'Ping to host', link && Number.isFinite(link.srtt) ? `${Math.round(link.srtt)} ms ±${Math.round(link.rttvar)}` : '--');
    row('wait', true, 'Waiting (10s)', `${stall.toFixed(1)}%`, stall < 2 ? '#9f9' : stall < 10 ? '#fc8' : '#f88');
    const C = netCounters;
    row('desync', true, 'Desyncs', `${C.desyncsDetected} · ${C.patches + C.fullPatches} patched · ${C.hardResyncs} full resyncs`, C.desyncsDetected > 0 ? '#fc8' : '#cde');
    row('resend', true, 'Resend requests', `${C.resendRequestsSent} sent · ${C.resendRequestsServed} served`);
    row('host', C.hostMigrations > 0, 'Host changes', String(C.hostMigrations), '#fc8');
    row('repair', !!C.lastSnapshotAt, 'Last repair', C.lastSnapshotAt ? `${Math.round(C.snapshotBytes / 1024)} KB · ${Math.round(isHost ? C.snapshotBuildMs : C.snapshotApplyMs)} ms${!isHost && C.patchStallMs > 0 ? ` · waited ${Math.round(C.patchStallMs)} ms` : ''} · ${_formatSecs(now - C.lastSnapshotAt)} ago` : '');
    row('last', C.lastDesyncTick >= 0, 'Last desync', `tick ${C.lastDesyncTick}${C.lastDesyncParts ? ` (${C.lastDesyncParts})` : ''}`, '#fc8');
    peers.forEach((lp, i) => {
        const T = N.table[i]; if (!T) return;
        const pid = lp.peerId, self = pid === myPeerId;
        let r = netRemoteReportByPeer[pid] || null;
        if (self) r = netLocalReport(now);
        let rtt = isHost ? (self ? 0 : (netGetLinkStats(pid) || {}).srtt) : (r ? r.srtt : null);
        if (!isHost && pid === wsHostId) rtt = 0;
        const jitter = isHost ? (self ? 0 : (netGetLinkStats(pid) || {}).rttvar) : (r ? r.jitter : null), delay = r ? r.inputDelay : null, sp = r ? r.stallPct : null;
        const flags = [];
        if (r && r.hidden) flags.push('tab hidden');
        if (isHost && netDisconnectedSinceByPeer[pid]) flags.push('offline');
        _ipsText(T[1], _fmtMs(rtt)); _ipsText(T[2], Number.isFinite(jitter) ? '±' + Math.round(jitter) : '--'); _ipsText(T[3], Number.isFinite(delay) ? delay : '--');
        _ipsText(T[4], Number.isFinite(sp) ? sp.toFixed(0) + '%' : '--'); _ipsColor(T[4], (sp || 0) < 2 ? '#9f9' : '#fc8'); _ipsText(T[5], flags.join(', '));
    });
}
