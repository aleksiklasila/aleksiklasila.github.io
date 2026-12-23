'use strict';
// The info panel, static: one element per thing type (a King's, a Fast
// Brk's, an Energy Farm's...) made once at the match's start from one
// markup string, each with all its rows; a refresh shows the types in the
// selection, hides the rest and writes each row's value (text written only
// when it changed). Every number comes from the packer thread
// (info_pack_worker.js: the selection binned and summed from the
// structure table and stat tables in the wasm heap and the frame's unit
// columns, all shared memory): the page formats and writes them, nothing
// else. The research block and the player status: info_research_static.js.

// ---- the packer ----
const INFO_PACK_URL = './src/audio_visual/info_pack_worker.js?v=20261223-polish5';
// state: 0 off, 1 asked, 2 ready, -1 none (no simulation worker: the in-page
// simulation draws the old panel, see infoPanelStaticActive).
// (selSeq: the seq of the last selection that was another one; a compaction (its gone members out: the same selection)
// sends a new seq but the rows already shown stay until the packer answers it: hiding every section until then was a
// style, layout and paint of the whole panel at each compaction, a few times a second in a fight.)
const _ipk = { state: 0, worker: null, seq: 0, selSeq: 0, cUnits: null, cEnts: null, rows: null, rowsSeq: -1, ms: 0, sent: null };
function infoPackSelectionCompacted(oldSel, newSel) {
    const S = _ipk.sent;
    if (S.units === oldSel) _ipk.cUnits = newSel;
    if (S.ents === oldSel) _ipk.cEnts = newSel;
    // (The order ids made for it hold for the compacted array: it only lost the gone, whose ids an order skips
    // (main.js _actionUnits). Without this, an order just after a compaction made and encoded them on the page:
    // 14 ms at 250k.)
    if (typeof _ipkIds !== 'undefined' && _ipkIds.sel === oldSel) { _ipkIds.sel = newSel; _ipkIds.len = newSel.length; }
}
function _ipkSentReset() { _ipk.sent = { ents: null, entsLen: -1, units: null, unitsLen: -1, frame: null, strings: -1, local: null, moves: -1 }; }
// The frame the packer reads: the page's current one (frames go round a pool of buffers: an old one may be written
// again under the packer). Posted as each frame is applied (sim_client.js), not at the panel's refreshes: a unit's id
// against its slot's (the selections' checks) read a buffer under rewrite as gone units.
function infoPackFrameApplied() { if (_ipk.state === 2) _infoPackSyncFrame(); }
// A relayout's moves (sim_client.js: views' slots from -> to, k of them): the packer remaps its selections' slots.
function infoPackSlotsMoved(from, to, k) {
    if (_ipk.state !== 2 || !(k > 0)) return;
    const a = from.slice(0, k), b = to.slice(0, k);
    _ipk.worker.postMessage({ type: 'moved', from: a, to: b }, [a.buffer, b.buffer]);
}
function _infoPackSyncFrame() {
    const S = _ipk.sent, F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    if (!F || F === S.frame) return;
    S.frame = F;
    _ipk.worker.postMessage({ type: 'frame', cols: { type: F.type, owner: F.owner, blevel: F.blevel, level: F.level, flags: F.flags, energy: F.energy, maxEnergy: F.maxEnergy, wtype: F.wtype, wstate: F.wstate, cmd: F.cmd, x: F.x, y: F.y, px: F.px, py: F.py, id: F.id } });
}
_ipkSentReset();
// (Its thread reads the simulation's memory: gone with the match's worker, sim_client.js simClientRenew.)
function infoPackMatchLeft() {
    if (_ipk.worker) { try { _ipk.worker.terminate(); } catch { } }
    _ipk.worker = null; _ipk.state = 0;
}
function infoPackMatchStarted() {
    infoPackMatchLeft();
    _ipk.worker = null; _ipk.rows = null; _ipk.rowsSeq = -1; _ipkSentReset();
    if (_ipk.pop) { const Q = _ipk.pop; Q.units = Q.ents = null; Q.unitsLen = Q.entsLen = -1; Q.rows = Q.texts = null; Q.rowsSeq = -1; }
    _ipk.state = typeof simClientInfoPackAsk === 'function' && simClientInfoPackAsk() ? 1 : -1;
}
function infoPackOnPayload(pack) {
    if (_ipk.state !== 1) return;
    if (!pack || (pack.wasm && pack.wasm.w64)) { _ipk.state = -1; return; }
    try {
        if (!_ips.cat) { _ipk.state = -1; return; }
        const w = new Worker(INFO_PACK_URL);
        w.onmessage = ev => _infoPackMsg(ev.data || {});
        w.onerror = ev => { _ipk.state = -1; console.warn('[info pack]', ev && ev.message); };
        _ips.cat.wire.localPlayer = localPlayerId;
        w.postMessage({ type: 'init', pack, cat: _ips.cat.wire });
        _ipk.worker = w;
    } catch (err) { _ipk.state = -1; }
}
function infoPackOnStats(dir) { if (_ipk.worker) _ipk.worker.postMessage({ type: 'stats', dir }); }
function _infoPackMsg(m) {
    if (m.type === 'ready') { _ipk.state = 2; _infoPanelNudge(); }
    else if (m.type === 'error') console.warn('[info pack]', m.message);
    else if (m.type === 'box') _infoPackBoxDone(m);
    else if (m.type === 'sum') { _ipkSum.units = m.units; _ipkSum.structs = m.structs; _ipkSum.n = m.n; _ipkSum.owners = m.owners; _ipkSum.version++; _ipkSum.byOwner.clear(); }
    else if (m.type === 'ids' && m.seq === _ipk.seq) _infoPackIds(m);
    else if (m.type === 'out' && m.ch === 1) {
        const Q = _ipk.pop;
        if (m.seq !== Q.seq) return;
        Q.rows = m.rows; Q.texts = m.texts; Q.rowsSeq = m.seq;
        if (_ipsP.panel && _ipsP.active) _ipsApply(_ipsP);
    }
    else if (m.type === 'out' && m.seq === _ipk.seq) {
        _ipk.rows = m.rows; _ipk.texts = m.texts; _ipk.rowsSeq = m.seq; _ipk.ms = m.ms;
        // (Written at once: a few hundred text nodes at most.)
        if (_ips.panel && _ips.active) _ipsApply(_ips);
    }
}
// ---- a research popup's group: the packer's second channel ----
// (Its members as the popup was opened for them (popupControlGroups' snapshot): sent when the lists change, not a
// pass over them a refresh; the packer skips the gone (a struct's serial, a unit's id against its slot's).)
_ipk.pop = { seq: 0, selSeq: 0, rows: null, texts: null, rowsSeq: -1, units: null, unitsLen: -1, ents: null, entsLen: -1, moves: -1 };
function _infoPackSyncPopup(grp) {
    if (_ipk.state !== 2) return;
    _infoPackSyncFrame();
    const Q = _ipk.pop, us = grp.units, ents = grp.entities, moves = typeof pageSlotMoves === 'number' ? pageSlotMoves : 0;
    const same = Q.units === us && Q.unitsLen === us.length && Q.ents === ents && Q.entsLen === ents.length;
    if (same && Q.moves === moves) return;
    Q.units = us; Q.unitsLen = us.length; Q.ents = ents; Q.entsLen = ents.length; Q.moves = moves;
    let n = 0, m = 0;
    const sl = new Int32Array(ents.length), se = new Int32Array(ents.length), ul = new Int32Array(us.length), ui = new Int32Array(us.length);
    for (const e of ents) if (e && e._structView && e._s >= 0) { sl[n] = e._s; se[n] = e._serial; n++; }
    for (const u of us) if (u && u._s >= 0) { ul[m] = u._s; ui[m] = u.id; m++; }
    // (Only moved: the rows shown kept until the packer answers.)
    Q.seq++; if (!same) { Q.selSeq = Q.seq; Q.rows = null; Q.texts = null; Q.rowsSeq = -1; }
    const a = sl.slice(0, n), b = se.slice(0, n), c = ul.slice(0, m), d = ui.slice(0, m);
    _ipk.worker.postMessage({ type: 'sel', ch: 1, seq: Q.seq, sSlots: a, sSers: b, uSlots: c, uIds: d }, [a.buffer, b.buffer, c.buffer, d.buffer]);
}
// The popup closed: its channel stopped.
function infoPanelPopupClosed() {
    _ipsP.active = false; _ipsP.grp = null;
    const Q = _ipk.pop;
    if (Q.units === null && Q.ents === null) return;
    Q.units = Q.ents = null; Q.unitsLen = Q.entsLen = -1; Q.seq++; Q.rows = null; Q.texts = null; Q.rowsSeq = -1;
    if (_ipk.state === 2) _ipk.worker.postMessage({ type: 'sel', ch: 1, seq: Q.seq, sSlots: new Int32Array(0), sSers: new Int32Array(0), uSlots: new Int32Array(0) });
}
// A research popup's group (not labs alone: hud.js renderResearchPopupContent), as the info panel shows it.
function infoPanelPopupRender(grp) {
    if (!_ipsP.panel) return;
    _ipsP.grp = grp; _ipsP.active = true;
    _infoPackSyncPopup(grp);
    _ipsApply(_ipsP);
}
// Every player's counts by type from the packer (info_pack_worker.js
// summarize, every 250 ms): hud.js getFrameUnitSummary / getFrameBuildingSummary
// read them through infoPackUnitSummary / infoPackBuildingSummary.
let _ipkSum; perMatch(() => { _ipkSum = { units: null, structs: null, n: 0, owners: 0, version: 0, byOwner: new Map() }; });
function _ipkSumReady(owner) { return _ipk.state === 2 && _ipkSum.units !== null && owner + 1 >= 0 && owner + 1 < _ipkSum.owners; }
// owner -> Map(unit type -> {label, total, idle}), or null (no counts yet).
function infoPackUnitSummary(owner) {
    if (!_ipkSumReady(owner)) return null;
    const S = _ipkSum, key = 'u' + owner;
    let groups = S.byOwner.get(key);
    if (groups) return groups;
    groups = new Map();
    const strings = _pageFrameStrings, n = S.n, U = S.units, base = (owner + 1) * n * 2;
    for (let t = 0; t < n; t++) if (U[base + t * 2]) { const k = strings[t] || 'other'; groups.set(k, { label: _prettyUnitTypeLabel(k), total: U[base + t * 2], idle: U[base + t * 2 + 1] }); }
    S.byOwner.set(key, groups);
    return groups;
}
// owner -> {groups (tower:<type>, barrack:<unit type>, <type>), stats (barrack_<unit type>, <type>), total, idle}, or null.
function infoPackBuildingSummary(owner) {
    if (!_ipkSumReady(owner)) return null;
    const S = _ipkSum, key = 'b' + owner;
    let v = S.byOwner.get(key);
    if (v) return v;
    const strings = _pageFrameStrings, n = S.n, C = S.structs, groups = new Map(), stats = new Map();
    let total = 0, idle = 0;
    for (let cls = 0; cls < 3; cls++) {
        const base = ((owner + 1) * 3 + cls) * n * 2;
        for (let t = 0; t < n; t++) {
            const a = C[base + t * 2];
            if (!a) continue;
            const b = C[base + t * 2 + 1], type = strings[t] || '', statsKey = cls === 1 ? 'barrack_' + type : type, gk = cls === 1 ? 'barrack:' + type : cls === 0 ? 'tower:' + type : type || 'unknown';
            let g = groups.get(gk); if (!g) groups.set(gk, g = { label: getBuildingDisplayName(statsKey), total: 0, idle: 0 });
            let st = stats.get(statsKey); if (!st) stats.set(statsKey, st = { total: 0, idle: 0 });
            g.total += a; g.idle += b; st.total += a; st.idle += b; total += a; idle += b;
        }
    }
    v = { groups, stats, total, idle };
    S.byOwner.set(key, v);
    return v;
}
function _infoPanelNudge() { if (typeof _infoPanelNextRefreshAt !== 'undefined') _infoPanelNextRefreshAt = 0; }
// What the packer reads changed: the selection's slots (made when it
// changes, transferred), the frame's columns (shared buffers, by reference),
// the string codes, the player.
function _infoPackSync() {
    if (_ipk.state !== 2) return;
    const S = _ipk.sent, w = _ipk.worker;
    const strings = typeof _pageFrameStrings !== 'undefined' ? _pageFrameStrings : null;
    // (By the strings' version: a code can be given another string in place (sim_client.js, a new match's or a
    // restore's list), its length the same; the packer's groups by code were then another type's.)
    const sv = typeof _pageFrameStringsVersion === 'number' ? _pageFrameStringsVersion : 0;
    if (strings && (strings.length !== S.strings || sv !== S.stringsVer)) { w.postMessage({ type: 'strings', list: strings.slice() }); S.strings = strings.length; S.stringsVer = sv; }
    if (S.local !== localPlayerId) { w.postMessage({ type: 'local', player: localPlayerId }); S.local = localPlayerId; }
    _infoPackSyncFrame();
    const ents = selectedEntities, us = selectedUnits, moves = typeof pageSlotMoves === 'number' ? pageSlotMoves : 0;
    // (The same selection whose units' slots were dealt again (a restore): its slots sent again, the rows shown kept.)
    if (S.ents === ents && S.entsLen === ents.length && S.units === us && S.unitsLen === us.length) { if (S.moves === moves) return; _ipk.cUnits = us; _ipk.cEnts = ents; }
    S.moves = moves;
    const same = ((S.units === us && S.unitsLen === us.length) || us === _ipk.cUnits) && ((S.ents === ents && S.entsLen === ents.length) || ents === _ipk.cEnts);
    _ipk.cUnits = _ipk.cEnts = null;
    S.ents = ents; S.entsLen = ents.length; S.units = us; S.unitsLen = us.length;
    let n = 0;
    const sl = new Int32Array(ents.length), se = new Int32Array(ents.length);
    for (const e of ents) if (e && e._structView && e._s >= 0) { sl[n] = e._s; se[n] = e._serial; n++; }
    const X = typeof selectionIndex === 'function' ? selectionIndex() : null;
    const ul = X && X.framed ? X.slots.slice(0, X.n) : new Int32Array(0);
    // (Each slot's unit's id, now: a slot a gone selected unit left and another unit took is not counted (it was: a
    // few strays of other types in a big selection's panel, and their ids in its orders).)
    const ui = new Int32Array(ul.length), F = simClientCurrentUnitVis();
    if (F) for (let i = 0; i < ul.length; i++) ui[i] = X.mask[ul[i]] ? F.id[ul[i]] : -2;
    _ipk.seq++;
    if (!same) _ipk.selSeq = _ipk.seq;
    const a = sl.slice(0, n), b = se.slice(0, n);
    w.postMessage({ type: 'sel', seq: _ipk.seq, sSlots: a, sSers: b, uSlots: ul, uIds: ui }, [a.buffer, b.buffer, ul.buffer, ui.buffer]);
}

// ---- the catalogue: every thing type the panel can show ----
const IPS_SPAWNER_UNIT = { spawner: 'collector', astar_spawner: 'astar_collector', builder_spawner: 'builder_unit', healer_spawner: 'healer_unit', salvager: 'salvager_unit', research: 'researcher_unit' };
const IPS_FX = { fire: ['burnDps', 'burnDuration'], poison: ['poisonDps', 'poisonDuration'], ice: ['freezeDps', 'freezeDuration'], water: ['wetDuration'], sand_gun: ['sandDuration'], watch_tower: ['watchDuration'],
    lava: ['burnDps', 'burnDuration'], poison_puddle: ['poisonDps', 'poisonDuration'], ice_patch: ['freezeDps', 'freezeDuration'] };
// (Their rows' labels: statLabel, the canonical names.)
function _ipsCatalogue() {
    // (Towers: what is made a Tower (things_utils.js placeBuilding: a 'wall' card), as the
    // page groups a selection (hud.js getEntityGroupKey). The shop's towers tab left the
    // cloud portals out: they were a floor group the packer counted and the page never
    // matched, a section whose buttons and slider acted on none of them.)
    const groups = [], towers = Object.keys(BASE_CARD_TYPES).filter(t => !t.startsWith('barrack_') && BASE_CARD_TYPES[t] && BASE_CARD_TYPES[t].target === 'wall');
    const bkey = t => _normalizePlayerPrecomputedBuildingKey(t), ukey = t => _normalizePlayerPrecomputedUnitKey(t);
    const price = t => (BASE_CARD_TYPES[t] || {}).price;
    for (const t of Object.keys(BASE_CARD_TYPES)) {
        if (t.startsWith('barrack_')) {
            const u = t.slice(8);
            groups.push({ key: t, kind: 'barrack', type: 'barrack', utype: u, label: getBuildingDisplayName(t), thumb: t, statKey: normalizeBuildingResearchKey(t), upkeepKey: bkey('barrack'),
                unitKey: ukey(u), spawnKey: ukey(u), desc: DESCRIPTIONS[t] || 'Trains units for combat.' });
        } else if (towers.includes(t)) {
            groups.push({ key: 'tower_' + t, kind: 'tower', type: t, label: getBuildingDisplayName(t), thumb: t, statKey: normalizeBuildingResearchKey(t), upkeepKey: bkey(t), fx: IPS_FX[t] || null,
                price: price(t), desc: DESCRIPTIONS[t] || 'Defensive tower.' });
        } else if (IPS_SPAWNER_UNIT[t]) {
            const w = IPS_SPAWNER_UNIT[t];
            groups.push({ key: t, kind: t === 'research' ? 'research' : 'spawner', type: t, label: getBuildingDisplayName(t), thumb: t, statKey: normalizeBuildingResearchKey(t), upkeepKey: bkey(t),
                unitKey: ukey(w), workerType: w, spawnKey: ukey(getSpawnerFallbackUnitType({ type: t })), price: price(t),
                desc: t === 'research' ? (DESCRIPTIONS.research || 'Runs queued research projects.') : (DESCRIPTIONS[t] || 'Spawns worker units.') });
        } else {
            groups.push({ key: 'floor_' + t, kind: 'floor', type: t, label: getBuildingDisplayName(t), thumb: t, statKey: normalizeBuildingResearchKey(t), upkeepKey: bkey(t), fx: IPS_FX[t] || null,
                price: price(t), desc: DESCRIPTIONS[t] || 'Placed floor item.' });
        }
    }
    groups.push({ key: 'goldmine', kind: 'mine', type: 'goldmine', gold: true, label: 'Energy Mine', thumb: 'goldmine', desc: 'Natural energy deposit. Send ⚡ collectors to gather.' });
    groups.push({ key: 'astarmine', kind: 'mine', type: 'astarmine', gold: false, label: '★ Mine', thumb: 'astarmine', desc: 'Natural ★ deposit. Send ★ collectors to gather.' });
    for (const u of Object.keys(BASE_UNIT_STATS)) {
        const s = BASE_UNIT_STATS[u] || {}, imm = [];
        if (s.fireResistant) imm.push('Fire'); if (s.poisonResistant) imm.push('Poison'); if (s.waterResistant) imm.push('Water');
        if (s.iceResistant) imm.push('Ice'); if (s.laserResistant) imm.push('Laser'); if (s.turretImmune) imm.push('Towers'); if (s.isFlying) imm.push('Walls');
        groups.push({ key: 'unit_' + u, kind: 'unit', type: u, label: getUnitDisplayName(u), thumb: u, unitKey: ukey(u), immune: imm.join(', '), desc: getUnitDescription(u) });
    }
    const wire = { groups: groups.map(g => ({ key: g.key, kind: g.kind, type: g.type, utype: g.utype, statKey: g.statKey, upkeepKey: g.upkeepKey, unitKey: g.unitKey, spawnKey: g.spawnKey, fx: g.fx,
            label: g.label, price: g.price, immune: g.immune, gold: g.gold, rowIds: null })),
        towers, spawners: Object.keys(IPS_SPAWNER_UNIT), maxLevel: MAX_THING_LEVEL, areaStepsMax: AREA_STEPS_MAX, areaUnit: AREA_UNIT_TILE_EQUIVALENT, tickRate: TICK_RATE,
        idsChunk: typeof ACTION_MAX_UNIT_IDS === 'number' ? ACTION_MAX_UNIT_IDS : 20000, localPlayer: localPlayerId, workStat: { builder: 'builderDps', healer: 'healerDps', researcher: 'researcherDps', collector: 'gatherPerTrip', astar_collector: 'gatherPerTrip' } };
    return { groups, wire };
}

// ---- rows: fixed per group (labels and matrix buttons made once) ----
// A row: { id, l (label), m (matrix options), two (base and effective columns), unit (a rate) }. Labels are the stats'
// one name in every view (data_static.js RESEARCH_STAT_LABELS, 'Unit ...' the building's unit's); a row has the
// matrix button (M) when its stat is one research raises (data_dynamic.js statOfLabel), or its value is made of such
// stats (DPS, a level's energy).
function _ipsRowsOf(g) {
    const R = [];
    const ctx = g.kind === 'unit' ? { kind: 'unit', key: g.type, unitType: g.type }
        : { kind: 'building', key: g.kind === 'barrack' ? g.key : g.type, unitType: g.kind === 'barrack' ? g.utype : (g.workerType || '') };
    const nameOf = (kind, key) => kind === 'unit' ? getUnitDisplayName(key) : g.label;
    const add = (id, l, two = false, m = null, unit = false) => {
        if (!m && g.kind !== 'mine') { const st = statOfLabel(l, ctx); if (st) m = { title: `${nameOf(st.kind, st.key)} / ${l}`, kind: st.kind, key: st.key, statKey: st.statKey }; }
        R.push({ id, l, two, m, unit });
    };
    const dps = (kind, key) => ({ title: `${nameOf(kind, key)} / DPS`, getValue: statDpsMatrixValue(kind, key) });
    add('count', 'Count');
    add('status', 'Status');
    if (g.kind === 'mine') { add('amount', g.gold ? 'Energy' : '★'); add('remaining', 'Remaining'); return R; }
    if (g.kind === 'unit') {
        const t = g.type;
        add('uenergy', 'Energy'); add('ulevel', 'Level', true); add('ustacks', 'Stacks', true);
        add('uupkeep', 'Upkeep', false, null, true);
        add('urange', 'Range', true); add('uvis', 'Visibility', true);
        if (t === 'scout') add('uwatch', 'Watch Duration', true);
        add('uwork', 'Work Speed', true); add('usalv', 'Salvage Yield', true);
        add('utcd', 'Transfer Cooldown', true);
        add('uatk', 'Damage', true);
        add('udps', 'DPS', true, dps('unit', t));
        add('uspd', 'Speed', true); add('umixed', 'Levels (Eff)');
        if (g.immune) add('immune', 'Immune');
        return R;
    }
    const t = g.type, mk = ctx.key;
    add('energy', 'Energy', true);
    add('level', 'Level', true, { title: `${g.label} / Level`, getValue: (thingLevel, researchLevel) => { const v = _ipsRepView(g.i, _ipk.rows) || _ipsRepView(g.i, _ipk.pop.rows); return v ? getInfoPanelLevelMatrixEnergyText(v, thingLevel, researchLevel) : ''; } });
    add('maxlevel', 'Max Level');
    add('stacks', 'Stacks', true);
    if (g.kind !== 'tower') add('vis', 'Visibility', true);
    add('upkeep', 'Upkeep', true, null, true);
    if (g.kind === 'barrack') {
        add('uen', 'Unit Energy'); add('uup', 'Unit Upkeep', false, null, true);
        add('uatk1', 'Unit Damage'); add('urng1', 'Unit Range'); add('uspd1', 'Unit Speed'); add('rally', 'Rally');
    } else if (g.kind === 'tower') {
        // (Only the stats it has: the clouds have no damage, reach or cooldown.)
        const has = s => !!(THING_STATS[t] && THING_STATS[t].stats[s]);
        if (has('damage')) add('damage', 'Damage', true);
        if (t === 'laser') add('ldps', 'DPS', false, dps('building', t));
        else {
            if (has('attackRange')) add('range', 'Range', true);
            if (has('cd')) { add('cooldown', 'Cooldown', true); add('dps', 'DPS', true, dps('building', t)); }
        }
        add('vis', 'Visibility', true);
        if (g.fx) for (const f of g.fx) add('fx_' + f, statLabel(f));
        add('value', 'Value'); add('rally', 'Rally');
    } else if (g.kind === 'spawner' || g.kind === 'research') {
        add('wup', 'Unit Upkeep', true, null, true);
        if (g.kind === 'spawner') { add('owner', 'Owner'); add('value', 'Value'); } else add('rally', 'Rally');
    } else {
        if (g.fx && t !== 'mine') { add('fdps', statLabel(g.fx[0]), true); if (g.fx[1]) add('fdur', statLabel(g.fx[1]), true); }
        else add('fdmg', 'Damage', true);
        if ({ sand: 1, ice_patch: 1, water_puddle: 1 }[t]) add('effect', 'Effect');
        if (t === 'farm' || t === 'astar_farm') add('mult', 'Multiplier', true);
        if (t === 'house') add('pop', 'Pop Cap', true);
        add('value', 'Value');
    }
    return R;
}
// Which buttons a group's kind has.
function _ipsButtonsOf(g) {
    if (g.kind === 'mine') return [];
    // (x2 / d2: q / e is off for now, main.js UNIT_RESIZE_ENABLED.)
    if (g.kind === 'unit') return typeof UNIT_RESIZE_ENABLED !== 'undefined' && !UNIT_RESIZE_ENABLED ? ['kill', 'hold'] : ['kill', 'hold', 'x2', 'd2'];
    const b = ['salvage', 'build', 'buildOff'];
    if (g.kind !== 'tower' && g.kind !== 'floor') b.push('queue');
    b.push('stack');
    if (g.kind === 'research') b.push('research');
    b.push('auto');
    return b;
}
const IPS_PILL_CLASS = { salvage: 'info-salvage-group-btn', kill: 'info-kill-group-btn', hold: 'info-hold-group-btn', build: 'info-build-toggle-group-btn', buildOff: 'info-disabled-pill',
    queue: 'info-queue-toggle-group-btn', stack: 'info-auto-stack-group-btn', research: 'info-auto-research-group-btn', auto: 'info-auto-upgrade-group-btn', x2: 'info-scale-group-btn', d2: 'info-scale-group-btn' };
const IPS_PILL = 'cursor:pointer;padding:2px 8px;border-radius:3px;font-size:9px;';
const IPS_PILL_ON = { salvage: ['#232', '#6f6', '#9f9'], kill: ['#232', '#6f6', '#9f9'], hold: ['#232', '#6f6', '#9f9'], build: ['#232', '#6f6', '#9f9'], auto: ['#223', '#4af', '#8cf'],
    research: ['#243025', '#6ccf7c', '#9fdaab'], stack: ['#2c261c', '#d9aa60', '#ffd8a0'], queue: ['#222c34', '#6cb7ff', '#a7d6ff'] };
const _ipsPillCss = (kind, on) => { const c = on ? IPS_PILL_ON[kind] : ['#222', '#555', '#888']; return `${IPS_PILL}background:${c[0]};border:1px solid ${c[1]};color:${c[2]}`; };

// ---- the markup, made once ----
const _ipsEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function _ipsMarkup(cat) {
    let h = '<div class="info-panel-section ips-status" hidden></div>';
    h += '<div class="info-panel-section ips-bar" hidden><div id="subgroup-bar" style="display:flex;flex-wrap:wrap;gap:3px;margin-bottom:4px;align-items:flex-end">';
    cat.groups.forEach((g, i) => {
        const unit = g.kind === 'unit';
        h += `<div class="subgroup-toggle" data-key="${_ipsEsc(g.key)}" data-g="${i}" hidden style="cursor:pointer;width:36px;text-align:center;position:relative">`
            + `<div class="sg-icon-box ${unit ? 'sg-unit' : 'sg-entity'}" style="width:34px;height:34px;border:2px solid #4a4a4a;border-radius:${unit ? '50%' : '3px'};background:#111;display:flex;align-items:center;justify-content:center;position:relative">`
            + `<img width="26" height="26" data-thumb="${_ipsEsc(g.thumb)}" style="${unit ? 'border-radius:50%' : ''}">`
            + `<span class="ips-n" style="position:absolute;bottom:-1px;${unit ? 'left:50%;transform:translateX(-50%);' : 'right:1px;'}font-size:8px;color:#fd0;font-weight:bold;z-index:1"></span></div></div>`;
    });
    h += '<div style="display:flex;flex-direction:column;gap:1px;margin-left:auto">'
        + '<span class="subgroup-all" data-action="all" style="cursor:pointer;font-size:8px;color:#4f4;padding:1px 4px;border:1px solid #333;border-radius:2px;background:#1a1a1a">All</span>'
        + '<span class="subgroup-all" data-action="none" style="cursor:pointer;font-size:8px;color:#f44;padding:1px 4px;border:1px solid #333;border-radius:2px;background:#1a1a1a">None</span></div>';
    h += '</div><div style="border-bottom:1px solid #333;margin:4px 0"></div></div>';
    h += '<div class="info-panel-section ips-sum" hidden><div class="info-title ips-sum-t"></div><div class="info-row info-stat"><span class="info-label"><span class="info-label-plain">Total Energy</span></span><span class="info-value ips-sum-v"></span></div><div style="border-bottom:1px solid #333;margin:4px 0"></div></div>';
    cat.groups.forEach((g, i) => {
        h += `<div class="info-panel-section ips ips-off" data-g="${i}"><div class="info-title"><button type="button" class="info-label-btn info-subgroup-research-btn" data-key="${_ipsEsc(g.key)}" title="Open research popup for this subgroup">P</button>`
            + `<span class="ips-t"></span> <span class="ips-mixed" style="color:#fc8" hidden>Mixed</span><span class="ips-hl" style="color:#888"></span><span class="ips-he" style="color:#4f4"></span>`
            + `<span class="ips-ha ips-small" style="color:#fd0"></span><span class="ips-hm ips-small"></span><span class="ips-hs ips-small" style="color:#4f4"></span></div>`;
        for (const r of g.rows) {
            const mid = r.m ? registerInfoPanelStatMatrixDescriptor(r.l, r.m) : null;
            const label = mid !== null ? `<span class="info-label-wrap"><button type="button" class="info-label-btn info-stat-matrix-btn" data-matrix-id="${mid}" title="Open level/research matrix">M</button><span>${_ipsEsc(r.l)}</span></span>` : `<span class="info-label-plain">${_ipsEsc(r.l)}</span>`;
            const unit = r.unit ? '<span class="info-unit">⚡/s</span>' : '';
            const cell = cls => r.id === 'level' && cls === 'info-eff'
                ? `<span class="${cls} level-display"><span class="v"></span><span class="ar" style="color:#aaa" hidden>→</span><span class="p" hidden></span></span>`
                : r.id === 'stacks' && cls === 'info-base' ? `<span class="${cls}"><span class="v"></span><span class="sp" hidden><span style="color:#7f7"> +</span> <span class="sr" style="color:#49c0ff"></span></span></span>`
                : `<span class="${cls}${r.id === 'level' ? ' level-display' : ''}"><span class="v"></span>${unit}</span>`;
            h += `<div class="info-row info-stat" data-r="${r.id}" hidden><span class="info-label">${label}</span>` + (r.two ? cell('info-base') + cell('info-eff') : cell('info-value')) + '</div>';
        }
        if (g.kind === 'barrack' || g.kind === 'spawner' || g.kind === 'research') {
            h += '<div class="info-row info-queue-row ips-q" hidden><span class="count-cost" title="Approximate energy remaining for the queue"></span><span class="count-control"><input class="count-slider" type="range" min="0" max="0" step="1" value="0" title=""><span class="count-min">0</span><output>0</output><span class="count-max">0</span></span></div>';
            h += '<div class="info-row ips-p" style="padding-top:0;" hidden><div style="position:relative;width:100%;height:12px;border:1px solid #35516a;border-radius:3px;background:#0f161c;overflow:hidden;"><div class="ips-pf" style="position:absolute;left:0;top:0;bottom:0;width:0%;background:linear-gradient(90deg,#2d7dd2,#49c0ff);"></div><div class="ips-pt" style="position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;color:#d6ecff;font-size:9px;font-weight:700;text-shadow:0 1px 1px #000;"></div></div></div>';
        }
        if (g.kind === 'research') h += '<div class="ips-research" hidden></div>';
        const btns = _ipsButtonsOf(g);
        if (btns.length) {
            const left = btns.filter(b => b === 'salvage' || b === 'kill' || b === 'hold'), right = btns.filter(b => !left.includes(b));
            const pill = b => b === 'buildOff' ? `<span class="info-disabled-pill" data-b="buildOff" hidden style="cursor:default;background:#1a1a1a;padding:2px 8px;border:1px solid #333;border-radius:3px;font-size:9px;color:#555;">🔨 --</span>`
                : b === 'x2' || b === 'd2' ? `<span class="info-scale-group-btn" data-b="${b}" data-mode="${b}" hidden style="cursor:pointer;background:#222;padding:2px 8px;border:1px solid #555;border-radius:3px;font-size:9px;color:${b === 'x2' ? '#8cf' : '#fc8'}">${b === 'x2' ? 'x2' : '/2'}</span>`
                : `<span class="${IPS_PILL_CLASS[b]}" data-b="${b}" hidden></span>`;
            h += `<div class="info-row info-btn-row ips-b" hidden style="justify-content:space-between;align-items:center;gap:6px;"><div style="display:flex;align-items:center;gap:4px;"><span class="info-btn-help-btn" title="Explain these buttons" style="cursor:pointer;background:#222;padding:2px 8px;border:1px solid #555;border-radius:3px;font-size:9px;font-weight:bold;color:#d9b84a">?</span>${left.map(pill).join('')}</div><div style="display:flex;align-items:center;gap:4px;">${right.map(pill).join('')}</div></div>`;
        }
        h += `<div style="font-size:9px;color:#777;margin-top:4px;border-top:1px solid #333;padding-top:3px;font-style:italic">${_ipsEsc(g.desc || '')}</div><div style="border-bottom:1px solid #333;margin:4px 0"></div></div>`;
    });
    return h;
}

// ---- the panel's elements ----
// Two instances of the same markup, written by the same code: the info panel (_ips: the selection, the packer's
// channel 0) and a research popup's group (_ipsP: popupControlGroups' snapshot, channel 1; hud.js
// renderResearchPopupContent). An instance's members (units, entities, the subgroups shown) by its own functions;
// a press in the popup's acts on the popup's members (_ipsRunAs).
const _ips = { panel: null, cat: null, active: false, secs: [], toggles: [], status: null, statusRec: null, bar: null, sum: null, popup: false,
    units: () => selectedUnits, ents: () => selectedEntities, sub: () => activeSubGroups, refresh: () => updateInfoPanel() };
const _ipsP = { panel: null, active: false, secs: [], toggles: [], status: null, bar: null, sum: null, popup: true, grp: null,
    units: () => _ipsP.grp ? _ipsP.grp.units : [], ents: () => _ipsP.grp ? _ipsP.grp.entities : [], sub: () => _ipsP.grp ? _ipsP.grp.activeSubGroups : {},
    refresh: () => { if (typeof renderResearchPopupContent === 'function') renderResearchPopupContent(); } };
// fn run with the instance's members as the selection (the handlers read selectedUnits / selectedEntities, as the
// popup's old markup did while it was drawn), the selection put back after.
function _ipsRunAs(I, fn) {
    if (!I.popup || !I.grp) return fn();
    const u = selectedUnits, e = selectedEntities, s = activeSubGroups;
    selectedUnits = I.grp.units; selectedEntities = I.grp.entities; activeSubGroups = I.grp.activeSubGroups;
    try { return fn(); } finally { selectedUnits = u; selectedEntities = e; activeSubGroups = s; }
}
// Made at the match's start (main.js startGame): the markup once, its
// elements found once, its controls bound once.
function infoPanelMatchStart() {
    const panel = typeof document !== 'undefined' ? document.getElementById('info-panel') : null;
    if (!panel) return;
    // (A match of the simulation worker's: this panel; the in-page simulation: the old one.)
    _ips.mode = typeof simClientWillTakeMatch === 'function' && simClientWillTakeMatch();
    if (!_ips.mode) { _ips.cat = null; _ipsP.panel = null; return; }
    const cat = _ips.cat = _ipsCatalogue();
    cat.groups.forEach((g, i) => { g.i = i; g.rows = _ipsRowsOf(g); cat.wire.groups[i].rowIds = g.rows.map(r => r.id); });
    _ipsInstanceMake(_ips, panel, cat);
    // The research popup's: its group sections (a group's popup, not labs alone) and its research block (labs alone).
    const rh = document.getElementById('research-popup-content');
    _ipsP.panel = null; _ipsP.active = false; _ipsP.grp = null;
    if (rh) {
        let host = rh.querySelector('#research-popup-static');
        if (!host) { host = document.createElement('div'); host.id = 'research-popup-static'; rh.insertBefore(host, rh.firstChild); }
        host.hidden = true;
        if (typeof infoResearchStaticMake === 'function') infoResearchStaticMake(host, _iprPopup);
        let groups = rh.querySelector('#research-popup-groups');
        if (!groups) { groups = document.createElement('div'); groups.id = 'research-popup-groups'; groups.className = 'ips-popup'; rh.insertBefore(groups, host.nextSibling || null); }
        groups.hidden = true;
        _ipsInstanceMake(_ipsP, groups, cat);
    }
    if (typeof bindCountBarEvents === 'function') bindCountBarEvents();
    _ipsPrewarmLayout(panel, _ips);
}
function _ipsInstanceMake(I, panel, cat) {
    panel.innerHTML = _ipsMarkup(cat);
    I.panel = panel; I.active = false;
    I.status = panel.querySelector('.ips-status');
    if (!I.popup && typeof infoStatusStaticMake === 'function') infoStatusStaticMake(I.status);
    I.bar = panel.querySelector('.ips-bar'); I.sum = panel.querySelector('.ips-sum');
    I.sumT = panel.querySelector('.ips-sum-t'); I.sumV = panel.querySelector('.ips-sum-v');
    I.toggles = [...panel.querySelectorAll('.subgroup-toggle')].map(el => ({ el, img: el.querySelector('img'), n: el.querySelector('.ips-n'), box: el.querySelector('.sg-icon-box') }));
    for (const T of I.toggles) {
        if (typeof getItemThumbnail === 'function' && T.img.dataset.thumb) T.img.src = getItemThumbnail(T.img.dataset.thumb, 26);
        T.el._h = true;
        bindInstantPress(T.el, () => { const k = T.el.dataset.key, sub = I.sub(); sub[k] = sub[k] === false; I.refresh(); });
    }
    for (const b of panel.querySelectorAll('.subgroup-all')) bindInstantPress(b, () => { const v = b.dataset.action === 'all', sub = I.sub(); for (const g of cat.groups) sub[g.key] = v; I.refresh(); });
    I.secs = [...panel.querySelectorAll('.info-panel-section.ips')].map(el => {
        const g = cat.groups[Number(el.dataset.g)], S = { el, g, rows: {}, btn: {}, shown: false };
        S.t = el.querySelector('.ips-t'); S.mixed = el.querySelector('.ips-mixed'); S.hl = el.querySelector('.ips-hl'); S.he = el.querySelector('.ips-he');
        S.ha = el.querySelector('.ips-ha'); S.hm = el.querySelector('.ips-hm'); S.hs = el.querySelector('.ips-hs');
        for (const row of el.querySelectorAll('.info-row[data-r]')) {
            const cells = [...row.querySelectorAll('.info-base, .info-eff, .info-value')].map(c => ({ c, v: c.querySelector('.v'), ar: c.querySelector('.ar'), p: c.querySelector('.p'), sp: c.querySelector('.sp'), sr: c.querySelector('.sr') }));
            row._h = true;
            S.rows[row.dataset.r] = { row, cells };
        }
        // (Rows the page writes itself (_ipsGroup: the researched maximum, a tower's preferred target) are not the
        // packer's: hidden by its flags and shown again at every write, each one's style and layout twice a write. Null here,
        // in the packer's row order.)
        S.rowList = g.rows.map(r => r.id === 'maxlevel' || (r.id === 'rally' && g.kind === 'tower') ? null : S.rows[r.id]);
        S.specU = JSON.stringify({ type: 'spawn', coordsRef: '@g:' + g.key + ':ready', worker: false }); S.specW = JSON.stringify({ type: 'spawn', coordsRef: '@g:' + g.key + ':ready', worker: true });
        S.q = el.querySelector('.ips-q');
        if (S.q) { S.qCost = S.q.querySelector('.count-cost'); S.qCtl = S.q.querySelector('.count-control'); S.qIn = S.q.querySelector('input'); S.qOut = S.q.querySelector('output'); S.qMax = S.q.querySelector('.count-max'); }
        S.p = el.querySelector('.ips-p'); if (S.p) { S.pf = S.p.querySelector('.ips-pf'); S.pt = S.p.querySelector('.ips-pt'); }
        S.research = el.querySelector('.ips-research');
        // (The info panel's lab section: _ipr; the popup's: its own instance.)
        S.ipr = I.popup && typeof _iprNew === 'function' ? _iprNew(false) : (typeof _ipr !== 'undefined' ? _ipr : null);
        if (S.research && typeof infoResearchStaticMake === 'function') infoResearchStaticMake(S.research, S.ipr);
        S.b = el.querySelector('.ips-b');
        for (const p of el.querySelectorAll('[data-b]')) { S.btn[p.dataset.b] = p; p._h = true; }
        for (const x of [S.mixed, S.q, S.p, S.research, S.b]) if (x) x._h = x.hidden;
        _ipsBind(S, I);
        return S;
    });
}
// Every section laid out once, now, at the match's start: shown again later
// (content-visibility: hidden keeps it) without a first layout in play.
function _ipsPrewarmLayout(panel, I) {
    const display = panel.style.display, visibility = panel.style.visibility;
    panel.style.visibility = 'hidden'; panel.style.display = 'block';
    for (const S of I.secs) { S.el.classList.add('ips-warm'); S.el.classList.remove('ips-off'); for (const k in S.rows) S.rows[k].row.hidden = false; }
    void panel.offsetHeight;
    for (const S of I.secs) { for (const k in S.rows) { S.rows[k].row.hidden = true; S.rows[k].row._h = true; } S.el.classList.add('ips-off'); S.el.classList.remove('ips-warm'); }
    void panel.offsetHeight;
    panel.style.display = display; panel.style.visibility = visibility;
}
// (A press restyles a pill itself, infoTogglePressed: what was written last is then unknown.)
function _ipsForget(el) { el._a = null; el._t = undefined; el._css = undefined; }
function _ipsBind(S, I) {
    const g = S.g, el = S.el;
    // (The popup's presses with its members as the selection: _ipsRunAs.)
    const bindInstantPress = (target, fn) => globalThis.bindInstantPress(target, ev => _ipsRunAs(I, () => fn(ev)));
    for (const b of el.querySelectorAll('.info-stat-matrix-btn')) bindInstantPress(b, () => {
        const id = Number.parseInt(b.dataset.matrixId || '', 10);
        if (!Number.isFinite(id)) return;
        researchStatMatrixPopupPayload = { infoPanelMatrixId: id };
        setResearchStatMatrixPopupOpen(true);
    });
    const help = el.querySelector('.info-btn-help-btn');
    if (help) bindInstantPress(help, () => openInfoButtonHelpPopup(help));
    bindInstantPress(el.querySelector('.info-subgroup-research-btn'), () => {
        popupControlGroups.__single_subgroup_popup__ = { units: g.kind === 'unit' ? _ipsMembersUnits(g) : [], entities: g.kind === 'unit' ? [] : _ipsMembers(g), activeSubGroups: {} };
        activePopupControlGroupKey = '__single_subgroup_popup__';
        setResearchPopupOpen(true);
    });
    const later = () => setTimeout(() => I.refresh(), 50);
    const coords = p => infoCoordText(p.dataset.coords).split(';').filter(Boolean).map(c => { const [x, y] = c.split(','); return { gx: parseInt(x), gy: parseInt(y) }; });
    // (A selection's flag: one command, its buildings' tile keys: main.js setToggleMany.)
    const tileKeys = cs => { const k = []; for (const c of cs) if (c.gx >= 0 && c.gy >= 0 && c.gx < GRID_W && c.gy < GRID_H) k.push(c.gy * GRID_W + c.gx); k.sort((x, y) => x - y); return actionIdsEncode(k); };
    const toggle = (name, flag) => { const p = S.btn[name]; if (p) bindInstantPress(p, () => { const enabled = p.dataset.enabled === '1'; queueAction({ action: 'setToggleMany', toggle: flag, enabled, tkz: tileKeys(coords(p)) }); _ipsForget(p); later(); }); };
    toggle('build', 'build'); toggle('queue', 'queue'); toggle('stack', 'autoStack'); toggle('research', 'research'); toggle('auto', 'autoUpgrade');
    if (S.btn.salvage) { const p = S.btn.salvage; bindInstantPress(p, () => { const marked = p.dataset.marked === '1', cs = coords(p); queueAction({ action: 'setToggleMany', toggle: 'salvage', enabled: !marked, tkz: tileKeys(cs) }); if (typeof noteSalvageShown === 'function') for (const c of cs) noteSalvageShown(c.gx, c.gy, !marked); _ipsForget(p); later(); }); }
    if (S.btn.kill) { const p = S.btn.kill; bindInstantPress(p, () => { if (!pressAsksTwice(p, 'Kill?')) return; const ids = infoPanelUnitIds(p.dataset.ids); if (ids.length) queueAction({ action: 'killUnit', unitIds: ids }); later(); }); }
    if (S.btn.hold) { const p = S.btn.hold; bindInstantPress(p, () => {
        const us = infoPanelUnitIds(p.dataset.ids).map(id => _infoPanelUnitById(id)).filter(u => u && !u.dead);
        if (p.dataset.hold === '1') queueAction({ action: 'hold', unitIds: us.map(u => u.id) });
        else queueAction({ action: 'stop', unitIds: us.filter(u => u.holdPosition).map(u => u.id) });
        _ipsForget(p); later();
    }); }
    for (const k of ['x2', 'd2']) if (S.btn[k]) { const p = S.btn[k]; bindInstantPress(p, () => {
        const ids = infoPanelUnitIds(p.dataset.ids);
        if (ids.length) queueAction({ action: 'resizeUnitGroup', unitIds: ids, mode: k, unitType: g.type, unitLevel: null });
        later();
    }); }
    // (The group's members as tokens, made at a press: infoCoordText; the popup's presses read them with its members
    // as the selection.)
    if (g.kind !== 'unit' && !I.popup) {
        _infoLazyCoords.set('@g:' + g.key + ':all', () => _ipsMembers(g));
        _infoLazyCoords.set('@g:' + g.key + ':ready', () => _ipsMembers(g).filter(e => !e.underConstruction));
    }
}
function _ipsMembers(g) { return selectedEntities.filter(e => e && getEntityGroupKey(e) === g.key && !(e.energy !== undefined && e.energy <= 0)); }
function _ipsMembersUnits(g) { return selectedUnits.filter(u => u && !u.dead && u.unitType === g.type); }
// The standing member's view (its slot, from the packer).
function _ipsRepView(gi, R) {
    if (!R) return null;
    const s = R[gi * IPF_N + IPF.repSlot];
    const v = s >= 0 && typeof _pageStructViews !== 'undefined' ? _pageStructViews[s] : null;
    return v && !v.dead ? v : null;
}

// ---- writes (only what changed) ----
// (A value's own text node written in place: textContent puts in a new node each time, a style recalc of it and a
// layout insertion, ~3k a second with a big selection.)
function _ipsText(el, t) {
    t = t === undefined || t === null ? '' : String(t);
    if (el._t === t) return;
    const c = el.firstChild;
    if (c !== null && c.nodeType === 3 && c.nextSibling === null && t !== '') c.nodeValue = t; else el.textContent = t;
    el._t = t;
}
function _ipsShow(el, on) { on = !!on; if (el._h !== !on) { el.hidden = !on; el._h = !on; } }
function _ipsAttr(el, k, v) { v = String(v); const c = el._a || (el._a = {}); if (c[k] !== v) { el.setAttribute(k, v); c[k] = v; } }
function _ipsCss(el, css) { if (el._css !== css) { el.style.cssText = css; el._css = css; } }
function _ipsColor(el, c) { if (el._c !== c) { el.style.color = c; el._c = c; } }
const _ivFrac = (a, b, d = 1) => formatBigNumber(a, d) + '/​' + formatBigNumber(b, d);
function _ipsRow(S, id, show, base, eff) {
    const R = S.rows[id];
    if (!R) return;
    _ipsShow(R.row, show);
    if (!show) return;
    _ipsText(R.cells[0].v, base);
    if (R.cells[1]) _ipsText(R.cells[1].v, eff);
}
function _ipsToggle(el, kind, ref, all, any, icon) {
    if (!el) return;
    if (!ref) { _ipsShow(el, false); return; }
    [all, any] = _infoToggleGroupState(IPS_PILL_CLASS[kind], ref, all, any);
    _ipsShow(el, true);
    _ipsAttr(el, 'data-coords', ref);
    if (kind === 'salvage') { _ipsAttr(el, 'data-marked', any ? '1' : '0'); _ipsCss(el, _ipsPillCss(kind, !any)); _ipsText(el, `❤️ ${!any ? 'ON' : all ? 'OFF' : 'MIXED'}`); return; }
    _ipsAttr(el, 'data-enabled', all ? '0' : '1'); _ipsCss(el, _ipsPillCss(kind, all)); _ipsText(el, `${icon}${all ? 'ON' : any ? 'MIXED' : 'OFF'}`);
}

// Whether the main panel is this one: a simulation worker and its packer,
// known at the match's start (never switched during play); the in-page
// simulation (tests) draws the old panel.
function infoPanelStaticActive() { return _ips.mode && !!_ips.cat && _ipk.state >= 0; }
// updateInfoPanel's main panel: what the packer reads, then the last numbers it made.
function infoPanelStaticRender(panel) {
    if (_ips.panel !== panel) return;
    _ips.active = true;
    _infoPackSync();
    _ipsApply(_ips);
}
// (Its page-side numbers in one format whoever calls: updateInfoPanel's pass set the suffix threshold to 1000, the
// packer's message left the default (1M, as the packer's own texts), and 1460 flickered "1.5K" / "1460".)
// I: the instance (_ips, _ipsP).
function _ipsApply(I) {
    const prev = activeFormatBigNumberSuffixStart;
    activeFormatBigNumberSuffixStart = null;
    try { _ipsApplyNow(I); } finally { activeFormatBigNumberSuffixStart = prev; }
}
function _ipsApplyNow(I) {
    const panel = I.panel, cat = _ips.cat, Q = _ipk.pop;
    const R = I.popup ? Q.rows : _ipk.rows, texts = I.popup ? Q.texts : _ipk.texts;
    const totalSel = I.ents().length + I.units().length;
    if (totalSel === 0) {
        const html = I.popup ? '' : infoStatusStaticWrite();
        _ipsShow(I.status, html);
        _ipsShow(I.bar, false); _ipsShow(I.sum, false);
        for (const S of I.secs) if (S.shown) { S.el.classList.add('ips-off'); S.shown = false; }
        for (const T of I.toggles) _ipsShow(T.el, false);
        panel.style.display = html ? 'block' : 'none';
        return;
    }
    panel.style.display = 'block';
    _ipsShow(I.status, false);
    const fresh = I.popup ? R && Q.rowsSeq >= Q.selSeq : R && _ipk.rowsSeq >= _ipk.selSeq, sub = I.sub();
    let groups = 0, energy = 0, max = 0, count = 0;
    for (let i = 0; i < cat.groups.length; i++) {
        const g = cat.groups[i], o = i * IPF_N, n = fresh ? R[o + IPF.n] : 0, T = I.toggles[i], S = I.secs[i];
        const present = n > 0;
        _ipsShow(T.el, present);
        const on = present && sub[g.key] !== false;
        if (present) {
            groups++; count += n;
            _ipsText(T.n, 'x' + Math.round(n));
            if (T.el._op !== on) { T.el.style.opacity = on ? '1' : '0.35'; T.box.style.borderColor = on ? '#4a4a4a' : '#333'; T.el._op = on; }
            energy += g.kind === 'unit' ? R[o + IPF.uEnergySum] : R[o + IPF.energy];
            max += g.kind === 'unit' ? R[o + IPF.uMaxSum] : R[o + IPF.maxCol];
        }
        // (Off: content-visibility hidden, its rendering kept; see style.css .ips-off.)
        if (S.shown !== on) { S.el.classList.toggle('ips-off', !on); S.shown = on; }
        if (on) _ipsGroup(S, g, R, o, n, texts ? texts[i] : null, I);
    }
    _ipsShow(I.bar, groups > 0);
    // (The popup's members as the packer found them: its lists keep the gone.)
    const shown = I.popup ? Math.round(count) : totalSel;
    _ipsShow(I.sum, shown > 1);
    if (shown > 1) { _ipsText(I.sumT, `${shown} selected`); _ipsText(I.sumV, formatBigNumber(Math.floor(energy), 0, 1000) + '/\u200b' + formatBigNumber(Math.floor(max), 0, 1000)); }
    if (!I.popup && typeof applyInfoPanelScrollLock === 'function') applyInfoPanelScrollLock(panel);
}
// One group: the packer's text written as it is (X: its groupText), then
// what only the page knows (the area under the standing member, its
// researched maximum level, a tower's preferred target), the queue slider,
// the research block and the buttons from the numbers.
function _ipsGroup(S, g, R, o, n, X, I) {
    if (!X) return;
    _ipsText(S.t, X.t);
    _ipsShow(S.mixed, X.mixed); _ipsText(S.hl, X.hl); _ipsText(S.he, X.he); _ipsText(S.hs, X.hs);
    const v = X.v, list = S.rowList;
    for (let k = 0; k < list.length; k++) {
        const r = list[k];
        if (!r) continue;
        const show = v[k * 3] === 1;
        _ipsShow(r.row, show);
        if (!show) continue;
        _ipsText(r.cells[0].v, v[k * 3 + 1]);
        if (r.cells[1]) _ipsText(r.cells[1].v, v[k * 3 + 2]);
    }
    if (g.kind === 'unit') return _ipsUnitButtons(S, g, R, o, n, I);
    if (g.kind === 'mine') { _ipsText(S.ha, ''); _ipsText(S.hm, ''); return; }
    const own = _ipsRepView(g.i, R), local = R[o + IPF.local] > 0;
    let areaSize = 0, areaLevel = 0;
    if (own && own.gx >= 0 && own.gy >= 0 && own.gy < GRID_H && own.gx < GRID_W) { const aId = renderCellValue(grid[own.gy][own.gx], 'areaId'); if (aId !== -1) { const a = getAreaById(aId); if (a) { areaSize = a.cells.length; areaLevel = a.multiplierLevel || 0; } } }
    _ipsText(S.ha, areaSize > 0 ? ` A${areaSize}` : '');
    _ipsText(S.hm, ` M${areaLevel}`); _ipsColor(S.hm, AREA_LEVEL_COLORS[areaLevel] || '#888');
    const rmax = own ? getThingResearchedMaxLevel(own) : MAX_THING_LEVEL;
    _ipsRow(S, 'maxlevel', true, `L${rmax}`);
    const lr = S.rows.level;
    if (lr) {
        _ipsColor(lr.cells[0].v, '#888'); _ipsColor(lr.cells[1].v, lr.cells[0].v._t !== lr.cells[1].v._t ? '#4f4' : '#888');
        const pot = X.pot;
        _ipsShow(lr.cells[1].ar, pot > 0); _ipsShow(lr.cells[1].p, pot > 0);
        if (pot > 0) { _ipsText(lr.cells[1].p, 'L' + pot); _ipsColor(lr.cells[1].p, pot > rmax ? '#d88' : '#f44'); const c = pot > rmax ? 'p ips-strike' : 'p'; if (lr.cells[1].p.className !== c) lr.cells[1].p.className = c; }
    }
    const sr = S.rows.stacks;
    if (sr) { _ipsShow(sr.cells[0].sp, !!X.stacksRem); if (X.stacksRem) _ipsText(sr.cells[0].sr, X.stacksRem); }
    if (g.kind === 'tower') _ipsRow(S, 'rally', local, own ? getTowerPreferredTargetDisplay(own) : '');
    // The queue and its progress.
    if (S.q) {
        _ipsShow(S.q, local); _ipsShow(S.p, local);
        if (local) {
            const worker = g.kind !== 'barrack', max = Math.round(R[o + IPF.ready]) * (worker ? 10 : 20);
            let value = Math.max(0, Math.min(max, Math.round(R[o + IPF.queued])));
            // The player's last release holds until the queue reaches it (the
            // command lands a tick or more later): no snap back to the old count.
            const ahead = S.qIn._ahead;
            if (ahead) {
                if (value === ahead.target || !localOrderShownAhead(ahead.at, ahead.tick, RESEARCH_AHEAD_MS)) S.qIn._ahead = null;
                else value = Math.max(0, Math.min(max, ahead.target));
            }
            // (Mid-gesture the page never rewrites the thumb under the pointer.)
            const label = worker ? 'Worker queue count' : 'Unit queue count', pos = value / Math.max(1, max) * 100;
            _ipsText(S.qCost, X.qcost);
            _ipsAttr(S.qIn, 'data-floor', 0); _ipsAttr(S.qIn, 'data-count-spec', worker ? S.specW : S.specU); _ipsAttr(S.qIn, 'data-prefix', ''); _ipsAttr(S.qIn, 'data-label', label); _ipsAttr(S.qIn, 'aria-label', label);
            if (S.qIn !== activeCountBar) {
                _ipsAttr(S.qIn, 'max', max); if (S.qIn.value !== String(value)) S.qIn.value = String(value); _ipsAttr(S.qIn, 'value', value);
                if (S.qIn.disabled !== (max <= 0)) S.qIn.disabled = max <= 0;
                const p = pos + '%'; if (S.qCtl._p !== p) { S.qCtl.style.setProperty('--position', p); S.qCtl.style.setProperty('--locked', '0%'); S.qCtl._p = p; }
                _ipsAttr(S.qCtl, 'data-label-side', pos < 40 ? 'after' : 'before'); _ipsAttr(S.qCtl, 'data-edge', pos <= 10 ? 'min' : pos >= 90 ? 'max' : '');
                _ipsText(S.qMax, String(max)); _ipsText(S.qOut, String(value));
            }
            _ipsText(S.pt, X.ptext);
        }
    }
    // A research group's R and research rows: from its standing lab.
    if (S.research) {
        _ipsShow(S.research, local);
        if (local && own) infoResearchStaticWrite(own, S.ipr);
    }
    if (S.b) {
        _ipsShow(S.b, local);
        if (local) {
            const f = k => R[o + IPF[k]], all = c => c >= n - 1e-6, refAll = '@g:' + g.key + ':all', B = S.btn;
            _ipsToggle(B.salvage, 'salvage', refAll, all(f('salvage')), f('salvage') > 0, '');
            _ipsToggle(B.build, 'build', f('uc') > 0 ? refAll : null, all(f('buildOn')), f('buildOn') > 0, '🔨 ');
            if (B.buildOff) _ipsShow(B.buildOff, !(f('uc') > 0) && g.kind !== 'tower' && g.kind !== 'floor');
            _ipsToggle(B.queue, 'queue', refAll, all(f('queueOn')), f('queueOn') > 0, 'Q ');
            _ipsToggle(B.stack, 'stack', refAll, all(f('autoStack')), f('autoStack') > 0, '🧱 ');
            _ipsToggle(B.research, 'research', refAll, all(f('autoRes')), f('autoRes') > 0, 'R ');
            _ipsToggle(B.auto, 'auto', refAll, all(f('autoUp')), f('autoUp') > 0, 'L+');
        }
    }
}
// A unit group's buttons: the player's own units (a selection is of one owner's).
function _ipsUnitButtons(S, g, R, o, n, I) {
    _ipsText(S.ha, ''); _ipsText(S.hm, '');
    const us = I.units(), own = us.length > 0 && us[0] && us[0].owner === localPlayerId;
    _ipsShow(S.b, own);
    if (!own) return;
    const count = Math.round(n), ref = '@group:unit_' + g.type, B = S.btn;
    _ipsShow(B.kill, true); _ipsAttr(B.kill, 'data-ids', ref); _ipsCss(B.kill, _ipsPillCss('kill', true)); _ipsText(B.kill, '❤️ ON');
    let h = Math.round(R[o + IPF.uHold]);
    if (_infoToggleShown.size > 0) { const [a, any] = _infoToggleGroupState('info-hold-group-btn', ref, count > 0 && h === count, h > 0); h = a ? count : any ? h : 0; }
    _ipsShow(B.hold, true); _ipsAttr(B.hold, 'data-ids', ref); _ipsAttr(B.hold, 'data-hold', h === 0 ? '1' : '0');
    _ipsCss(B.hold, _ipsPillCss('hold', h === 0)); _ipsText(B.hold, `🚶 ${h === 0 ? 'ON' : h === count ? 'OFF' : 'MIXED'}`);
    for (const k of ['x2', 'd2']) if (B[k]) { _ipsShow(B[k], true); _ipsAttr(B[k], 'data-ids', ref); }
}
// ---- a far view's box selection, in the packer (renderer.js get3DBoxSelection) ----
// (true: asked; main.js boxSelectionApply takes the result, a few ms later.
// No packer (the in-page simulation): the page's own pass.)
let _ipkBox; perMatch(() => { _ipkBox = { id: 0, shift: false, pending: false }; });
function infoPackBoxSelect(screenRect, shift, worldRect) {
    if (_ipk.state !== 2) return false;
    let msg = null;
    if (renderDimensionMode === '3d' && screenRect && renderer3dInstance) {
        if (typeof renderer3dInstance.buildViewProjection === 'function') renderer3dInstance.buildViewProjection(get3DProjectionSnapshot());
        const VP = renderer3dInstance.tmpViewProjection, W = renderer3dInstance.cssWidth, H = renderer3dInstance.cssHeight;
        if (!VP || !(W > 0) || !(H > 0)) return false;
        msg = { mode: '3d', vp: Array.from(VP), w: W, h: H, pad: renderer3dInstance.viewPad || 0,
            rect: [Math.min(screenRect.sx, screenRect.ex), Math.min(screenRect.sy, screenRect.ey), Math.max(screenRect.sx, screenRect.ex), Math.max(screenRect.sy, screenRect.ey)] };
    } else if (worldRect) msg = { mode: '2d', rect: [worldRect.sx, worldRect.sy, worldRect.ex, worldRect.ey] };
    if (!msg) return false;
    _infoPackSync();
    _ipkBox.id++; _ipkBox.shift = !!shift; _ipkBox.pending = true;
    _ipk.worker.postMessage(Object.assign({ type: 'box', id: _ipkBox.id, alpha: tickAlpha, me: localPlayerId, tile: TILE }, msg));
    return true;
}
// What is done with the selection (an order, a group saved) right after a box: once the box's things are in, a few ms
// later at most frames (else it went to the selection before). At once when no box is on its way.
let _selectionWaiting; perMatch(() => { _selectionWaiting = []; });
function _selectionWaitDone() { const w = _selectionWaiting; if (!w.length) return; _selectionWaiting = []; for (const fn of w) fn(); }
function whenSelectionReady(fn) {
    if (!_ipkBox.pending) { fn(); return; }
    _selectionWaiting.push(fn);
    // (No answer: with what is selected.)
    if (_selectionWaiting.length === 1) { const w = _selectionWaiting; setTimeout(() => { if (_selectionWaiting === w) _selectionWaitDone(); }, 250); }
}
function _infoPackBoxDone(m) {
    if (m.id !== _ipkBox.id || !_ipkBox.pending) return;
    _ipkBox.pending = false;
    const sv = typeof _pageStructViews !== 'undefined' ? _pageStructViews : [];
    const units = [], slots = new Int32Array(m.units.length);
    let k = 0;
    for (let i = 0; i < m.units.length; i++) { const s = m.units[i], u = pageSlotView(s); if (u) { units.push(u); slots[k++] = s; } }
    const entities = [];
    for (let i = 0; i < m.structs.length; i++) { const v = sv[m.structs[i]]; if (v && !v.dead) entities.push(v); }
    for (let i = 0; i < m.mines.length; i++) {
        const v = sv[m.mines[i]];
        if (!v || v.dead || !isTileVisible(v.gx, v.gy)) continue;
        if (v._kind === 4) v._isGoldMine = true; else v._isAstarMine = true;
        entities.push(v);
    }
    if (typeof boxSelectionApply === 'function') boxSelectionApply(units, entities, slots, k, _ipkBox.shift);
    _selectionWaitDone();
}

// ---- a selection's order ids, from the packer (made when it changed) ----
// (hud.js _slotUnitIds takes them for the selection they were made for;
// worker.js _queueLocalAction takes their wire strings: no encoding of
// 200k ids on the click.)
// (The packer's typed lists kept as they came; a list made of one only when an order asks for it: three lists of a
// big selection's ids made at every selection change (a big one is compacted twice a second in a fight) were ~14 ms
// of the page's thread a second.)
let _ipkIds; perMatch(() => { _ipkIds = { sel: null, len: -1, raw: [null, null, null], z: [null, null, null], made: [null, null, null] }; });
let _ipkIdsZ; perMatch(() => { _ipkIdsZ = new WeakMap(); });
function _infoPackIds(m) {
    const S = _ipk.sent, I = _ipkIds;
    I.sel = S.units; I.len = S.unitsLen;
    I.raw[0] = m.all; I.raw[1] = m.combat; I.raw[2] = m.workers;
    I.z[0] = m.allZ; I.z[1] = m.combatZ; I.z[2] = m.workersZ;
    I.made[0] = I.made[1] = I.made[2] = null;
}
// The packer's ids for kind (0 all, 1 combat, 2 workers) of the selection now, or null.
function infoPackSelectionIds(kind) {
    const I = _ipkIds;
    if (I.sel !== selectedUnits || I.len !== selectedUnits.length) return null;
    const k = kind === 0 ? 0 : kind === 1 ? 1 : 2;
    if (I.made[k] === null && I.raw[k]) { const a = Array.from(I.raw[k]); if (I.z[k]) _ipkIdsZ.set(a, I.z[k]); I.made[k] = a; }
    return I.made[k];
}
// The wire string of piece k (ACTION_MAX_UNIT_IDS ids each) of ids, or null.
function infoPackIdsWire(ids, k = 0) { const z = _ipkIdsZ.get(ids); return z ? z[k] || null : null; }
