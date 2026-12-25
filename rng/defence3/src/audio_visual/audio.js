// Live game: jukebox only. No Web Audio graph, effect listeners or synthesis.
// The old engine is retained in tests/audio-effects.js for offline experiments.
let audioEnabled = true;
function initAudio() {}
function playSound() {} // Reserved for older event packets.
function applyAudioSettings() { if (typeof Jukebox !== 'undefined') Jukebox.applyVolume(); }
function startBackgroundMusic() { if (typeof Jukebox !== 'undefined') Jukebox.start(); }
function stopBackgroundMusic() { if (typeof Jukebox !== 'undefined') Jukebox.stopLocal(); }

let CONTROL_GROUP_ALERT_TICKS = Math.floor(TICK_RATE * 2.2);
let MAP_ALERT_DURATION = Math.floor(TICK_RATE * 1.8);
let MAP_KING_ALERT_DURATION = Math.floor(TICK_RATE * 2.6);


function applyTimingConfig(nextTickRate, nextPipelineMin) {
    let tps = Number.isFinite(nextTickRate) ? Math.floor(nextTickRate) : TICK_RATE;
    let pipelineMin = Number.isFinite(nextPipelineMin) ? Math.floor(nextPipelineMin) : LOCKSTEP_PIPELINE_MIN;

    TICK_RATE = Math.max(5, Math.min(120, tps));
    LOCKSTEP_PIPELINE_MIN = Math.max(0, Math.min(12, pipelineMin));

    TICK_MS = 1000 / TICK_RATE;
    LOCKSTEP_PIPELINE_TICKS = Math.max(INPUT_DELAY, LOCKSTEP_PIPELINE_MIN);
    LOCKSTEP_PACKET_RESEND_MS = Math.max(40, Math.floor(TICK_MS * 2));
    LOCKSTEP_BUNDLE_RESEND_MS = Math.max(40, Math.floor(TICK_MS * 2));
    LOCKSTEP_RESEND_REQUEST_MS = getLockstepResendRequestMs();
    LOCKSTEP_HARD_RESYNC_MS = getLockstepHardResyncMs();
    LOCKSTEP_STATE_CHECK_INTERVAL = Math.max(1, Math.floor(TICK_RATE / 2));

    CONTROL_GROUP_ALERT_TICKS = Math.floor(TICK_RATE * 2.2);
    MAP_ALERT_DURATION = Math.floor(TICK_RATE * 1.8);
    MAP_KING_ALERT_DURATION = Math.floor(TICK_RATE * 2.6);
}

function ensureControlGroupAlertState(num) {
    if (!controlGroupAlertState[num]) controlGroupAlertState[num] = { damageUntil: 0, kingUntil: 0 };
    return controlGroupAlertState[num];
}

function getControlGroupSnapshot(num) {
    let grp = controlGroups[num];
    if (!grp) return null;
    // Backward compatibility: older saves stored an array of units only.
    if (Array.isArray(grp)) {
        grp = { units: grp, entities: [], activeSubGroups: {} };
        controlGroups[num] = grp;
    }
    if (!Array.isArray(grp.units)) grp.units = [];
    if (!Array.isArray(grp.entities)) grp.entities = [];
    if (!grp.activeSubGroups || typeof grp.activeSubGroups !== 'object') grp.activeSubGroups = {};
    return grp;
}

function normalizeControlGroup(num) {
    let grp = getControlGroupSnapshot(num);
    if (!grp) return;
    grp.units = _cgAliveUnits(grp.units);
    grp.entities = _cgAliveEntities(grp.entities);
    if (grp.units.length === 0 && grp.entities.length === 0) delete controlGroups[num];
}
// A group's list without its dead: the same list when none is (a group of 70k units made anew every refresh, its
// membership set (_controlGroupHas) with it: ~20 ms of the page 4 times a second in a battle, 2026-11-23); else a
// new one, the set carried over without them.
function _cgAliveUnits(list) {
    const live = typeof pageUnitDeaths === 'number' && typeof simClientActive === 'function' && simClientActive();
    if (live && _cgAliveChecked.get(list) === pageUnitDeaths + ':' + list.length) return list;
    let i = 0;
    while (i < list.length && list[i] && !list[i].dead) i++;
    if (i === list.length) { if (live) _cgAliveChecked.set(list, pageUnitDeaths + ':' + list.length); return list; }
    return _cgCarry(list, list.filter(u => u && !u.dead), u => !u || u.dead);
}
function _cgAliveEntities(list) {
    let i = 0;
    while (i < list.length && list[i] && !(list[i].energy !== undefined && list[i].energy <= 0)) i++;
    const gone = e => !e || (e.energy !== undefined && e.energy <= 0);
    return i === list.length ? list : _cgCarry(list, list.filter(e => !gone(e)), gone);
}
let _cgAliveChecked; perMatch(() => { _cgAliveChecked = new WeakMap(); });
function _cgCarry(old, list, gone) {
    const m = _controlGroupSets.get(old);
    if (m && m.len === old.length && list.length >= 64) {
        for (let i = 0; i < old.length; i++) if (gone(old[i])) m.set.delete(old[i]);
        m.len = list.length;
        _controlGroupSets.set(list, m); _controlGroupSets.delete(old);
    }
    return list;
}

function getPopupControlGroupSnapshot(key) {
    let grp = popupControlGroups[key];
    if (!grp) return null;
    if (!Array.isArray(grp.units)) grp.units = [];
    if (!Array.isArray(grp.entities)) grp.entities = [];
    if (!grp.activeSubGroups || typeof grp.activeSubGroups !== 'object') grp.activeSubGroups = {};
    return grp;
}

function normalizePopupControlGroup(key) {
    let grp = getPopupControlGroupSnapshot(key);
    if (!grp) return;
    grp.units = _cgAliveUnits(grp.units);
    grp.entities = _cgAliveEntities(grp.entities);
    if (grp.units.length === 0 && grp.entities.length === 0) {
        delete popupControlGroups[key];
        if (activePopupControlGroupKey === key) activePopupControlGroupKey = '';
    }
}

function doesCurrentSelectionMatchSnapshot(grp, membership = null) {
    if (!grp) return false;
    // (The units: the group's alive ones and the selection as counts and order-free prints of their ids
    // (_cgUnitPrint, cached by list): the selection held the group's alive units, no more, when they agree. Sets of
    // 70k units made here every refresh were most of a ~20 ms frame.)
    const gu = _cgUnitPrint(grp.units || [], true), su = _cgUnitPrint(selectedUnits, false);
    let aliveEntities = (grp.entities || []).filter(e => e && !(e.energy !== undefined && e.energy <= 0));
    if (gu.n === 0 && aliveEntities.length === 0) return false;
    if (selectedUnits.length !== gu.n || selectedEntities.length !== aliveEntities.length) return false;
    if (su.n !== gu.n || su.a !== gu.a || su.b !== gu.b) return false;
    let entitySet = membership ? membership.entities : new Set(selectedEntities);
    if (!aliveEntities.every(e => entitySet.has(e))) return false;

    let saved = grp.activeSubGroups || {};
    for (let k in saved) {
        if ((activeSubGroups[k] !== false) !== (saved[k] !== false)) return false;
    }
    return true;
}

// A unit list's count and two sums of hashes of its ids (alive members only: aliveOnly), cached by the list, its
// length and pageUnitDeaths (beside the simulation worker; else made each time).
let _cgPrints; perMatch(() => { _cgPrints = new WeakMap(); });
function _cgUnitPrint(list, aliveOnly) {
    const live = typeof pageUnitDeaths === 'number' && typeof simClientActive === 'function' && simClientActive();
    const key = live ? pageUnitDeaths * 4 + (aliveOnly ? 1 : 0) : -1;
    let p = live ? _cgPrints.get(list) : null;
    if (p && p.len === list.length && p.key === key) return p;
    let n = 0, a = 0, b = 0;
    for (let i = 0; i < list.length; i++) {
        const u = list[i];
        if (!u || (aliveOnly && u.dead)) continue;
        let h = Math.imul((u.id | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
        let g = Math.imul((u.id | 0) + 0x632be5ab, 0x27d4eb2f); g ^= g >>> 15; g = Math.imul(g, 0x165667b1); g ^= g >>> 13;
        a = (a + h) | 0; b = (b + g) | 0; n++;
    }
    p = { len: list.length, key, n, a, b };
    if (live) _cgPrints.set(list, p);
    return p;
}

function getUnitWorldPos(u, out = {}) {
    if (!u) { out.x = 0; out.y = 0; return out; }
    const x = u.x, y = u.y;
    if (x !== undefined && y !== undefined) { out.x = x; out.y = y; return out; }
    const gx = u.gx !== undefined ? u.gx : (u._gx !== undefined ? u._gx : 0);
    const gy = u.gy !== undefined ? u.gy : (u._gy !== undefined ? u._gy : 0);
    out.x = gx * TILE + TILE / 2; out.y = gy * TILE + TILE / 2;
    return out;
}

// Whether a control group's list holds x: a big list by a set made once
// per list (and its length: a list grown or cut in place is made again).
// A battle hits thousands of units a tick; a scan of a 50k-unit group per
// hit froze the page.
let _controlGroupSets; perMatch(() => { _controlGroupSets = new WeakMap(); });
function _controlGroupHas(list, x) {
    if (list.length < 64) return list.includes(x);
    let m = _controlGroupSets.get(list);
    if (!m || m.len !== list.length) { m = { set: new Set(list), len: list.length }; _controlGroupSets.set(list, m); }
    return m.set.has(x);
}

// (The groups left to mark this tick, a bit each: once every group with
// members is marked, a damaged unit asks nothing; thousands a tick in a
// battle each walked the nine groups.)
const _CG_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
let _cgTick, _cgOpen; perMatch(() => { _cgTick = -1; _cgOpen = 0; });
function markControlGroupsDamaged(unit, isKing) {
    if (!unit) return;
    const until = gameTime + CONTROL_GROUP_ALERT_TICKS;
    if (_cgTick !== gameTime) {
        _cgTick = gameTime; _cgOpen = 0;
        for (let n = 1; n <= 9; n++) { const grp = getControlGroupSnapshot(_CG_KEYS[n - 1]); if (grp && (grp.units.length || grp.entities.length)) _cgOpen |= 1 << n; }
    }
    if (_cgOpen === 0 && !isKing) return;
    for (let n = 1; n <= 9; n++) {
        let key = _CG_KEYS[n - 1];
        // (Marked this tick already: nothing a membership test could add.)
        let st0 = controlGroupAlertState[key];
        if (st0 && st0.damageUntil >= until && (!isKing || st0.kingUntil >= until)) { _cgOpen &= ~(1 << n); continue; }
        let grp = getControlGroupSnapshot(key);
        if (!grp) continue;
        if (grp.units.length === 0 && grp.entities.length === 0) continue;
        if (!_controlGroupHas(grp.units, unit) && !_controlGroupHas(grp.entities, unit)) continue;
        let st = ensureControlGroupAlertState(key);
        st.damageUntil = Math.max(st.damageUntil, until);
        if (isKing) st.kingUntil = Math.max(st.kingUntil, until);
        if (!isKing) _cgOpen &= ~(1 << n);
    }
}

// (The map keeps the last 40 alerts: a tick adds at most that many, a
// king's always.)
let _damageAlertTick, _damageAlertCount; perMatch(() => { _damageAlertTick = -1; _damageAlertCount = 0; });
const MAP_ALERT_LIMIT = 40;
const _damageAlertPosition = { x: 0, y: 0 };
const _mapAlertSpare = Array.from({ length: MAP_ALERT_LIMIT }, () => ({ x: 0, y: 0, start: 0, dur: 0, kind: '' }));
let _mapAlertSpareCount = MAP_ALERT_LIMIT;
function resetMapDamageAlerts() {
    for (let i = 0; i < mapAlerts.length; i++) _mapAlertSpare[_mapAlertSpareCount++] = mapAlerts[i];
    mapAlerts.length = 0;
}
function pushDamageAlert(target, dmg) {
    if (!target || !Number.isFinite(dmg) || dmg <= 0.35) return;
    let isKing = !!target.isKing;
    if (_damageAlertTick !== gameTime) { _damageAlertTick = gameTime; _damageAlertCount = 0; }
    if (isKing || _damageAlertCount < MAP_ALERT_LIMIT) {
        _damageAlertCount++;
        const pos = getUnitWorldPos(target, _damageAlertPosition);
        const alert = mapAlerts.length >= MAP_ALERT_LIMIT ? mapAlerts.shift() : _mapAlertSpare[--_mapAlertSpareCount];
        alert.x = pos.x; alert.y = pos.y; alert.start = gameTime;
        alert.dur = isKing ? MAP_KING_ALERT_DURATION : MAP_ALERT_DURATION;
        alert.kind = isKing ? 'king' : 'damage';
        mapAlerts.push(alert);
    }

    markControlGroupsDamaged(target, isKing);
}

function pushHostileDamageAlert(target, dmg, sourceOwner) {
    if (!target || !Number.isFinite(dmg) || dmg <= 0.35) return;
    if (!Number.isFinite(sourceOwner) || sourceOwner < 0) return;
    if (!Number.isFinite(localPlayerId)) return;
    if (sourceOwner === localPlayerId) return;
    if (!Number.isFinite(target.owner) || target.owner !== localPlayerId) return;
    pushDamageAlert(target, dmg);
}

// (Fixed colours, the fade by globalAlpha: three rgba strings an alert a frame were
// ~1 MB a second of the page's garbage in a battle.)
const _MAP_ALERT_RGB = { king: 'rgb(255,58,58)', other: 'rgb(255,140,80)' };
function drawMinimapAlerts(ctx, scale) {
    if (!mapAlerts.length) return;
    let now = gameTime + tickAlpha;
    const alpha0 = ctx.globalAlpha;
    for (let i = mapAlerts.length - 1; i >= 0; i--) {
        let a = mapAlerts[i];
        let age = now - a.start;
        if (age >= a.dur) {
            _mapAlertSpare[_mapAlertSpareCount++] = a;
            for (let j = i + 1; j < mapAlerts.length; j++) mapAlerts[j - 1] = mapAlerts[j];
            mapAlerts.pop();
            continue;
        }
        let p = Math.max(0, Math.min(1, age / a.dur));
        let worldRadius = 6 + p * (a.kind === 'king' ? 54 : 40);
        let radius = (worldRadius / TILE) * scale;
        let alpha = Math.pow(1 - p, 1.4);
        const rgb = a.kind === 'king' ? _MAP_ALERT_RGB.king : _MAP_ALERT_RGB.other;
        let mx = (a.x / TILE) * scale;
        let my = (a.y / TILE) * scale;

        ctx.strokeStyle = rgb; ctx.globalAlpha = alpha0 * 0.9 * alpha;
        ctx.lineWidth = a.kind === 'king' ? 1.4 : 1.1;
        ctx.beginPath();
        ctx.arc(mx, my, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha0 * 0.45 * alpha;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(0.8, radius * 0.52), 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = rgb; ctx.globalAlpha = alpha0 * 0.35 * alpha;
        ctx.beginPath();
        ctx.arc(mx, my, a.kind === 'king' ? 1.6 : 1.2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = alpha0;
}


let _cgBarCache = { units: null, unitsLen: -1, entities: null, entitiesLen: -1, sizes: null, at: -Infinity, buttons: [] };
// (A class written only when it changes: the alert marks were 18 classList calls a frame.)
const _CG_MARK_KEY = { empty: '_cgEmpty', assigned: '_cgAssigned', active: '_cgActive', damaged: '_cgDamaged', 'king-damaged': '_cgKing' };
function _cgMark(btn, cls, on) { const k = _CG_MARK_KEY[cls]; if (btn[k] !== on) { btn[k] = on; btn.classList.toggle(cls, on); } }
function updateControlGroupBar() {
    let bar = _cgBarCache.bar && _cgBarCache.bar.isConnected ? _cgBarCache.bar : (_cgBarCache.bar = document.getElementById('control-group-bar'));
    if (!bar) return;
    if (!bar.dataset.built) {
        let html = '<div class="control-group-row number-row">';
        for (let n = 1; n <= 9; n++) html += `<button class="control-group-btn" data-group="${n}" title="Select control group ${n}">${n}</button>`;
        html += '</div>';
        html += '<div class="control-group-row popup-row">';
        for (let key of POPUP_CONTROL_GROUP_KEYS) {
            let label = key.toUpperCase();
            html += `<button class="control-group-btn control-group-popup-btn control-group--popup-btn" data-popup-group="${key}" title="Open popup control group ${label}">${label}</button>`;
        }
        html += '</div>';
        bar.innerHTML = html;
        bar.dataset.built = '1';
        bar.querySelectorAll('.control-group-btn').forEach(btn => {
            if (btn.dataset.popupGroup) return;
            bindInstantPress(btn, ev => {
                if (!gameStarted || gameOver) return;
                handleControlGroupKey(btn.dataset.group, !!(ev && (ev.shiftKey || ev.ctrlKey || ev.metaKey)));
            }, {
                longPressMs: 320,
                onLongPress: () => {
                    if (!gameStarted || gameOver) return;
                    handleControlGroupKey(btn.dataset.group, true);
                }
            });
        });
        bar.querySelectorAll('.control-group-popup-btn').forEach(btn => {
            bindInstantPress(btn, ev => {
                if (!gameStarted || gameOver) return;
                handlePopupControlGroupKey(btn.dataset.popupGroup, !!(ev && (ev.shiftKey || ev.ctrlKey || ev.metaKey)));
            }, {
                longPressMs: 320,
                onLongPress: () => {
                    if (!gameStarted || gameOver) return;
                    handlePopupControlGroupKey(btn.dataset.popupGroup, true);
                }
            });
        });
    }

    // The groups' membership checks walk the selection and the groups (100k
    // units: a set of them each frame cost ~5 ms): at most 4 times a
    // second, or at once when the selection or a group changed. The alert
    // marks (cheap) every frame.
    const now = performance.now(), C = _cgBarCache;
    // (The groups' sizes, compared in place: a key string built each frame was garbage every frame.)
    const nk = 9 + POPUP_CONTROL_GROUP_KEYS.length;
    if (!C.sizes || C.sizes.length !== nk * 2) C.sizes = new Int32Array(nk * 2).fill(-2);
    let groupsChanged = false;
    for (let i = 0; i < nk; i++) {
        const g = i < 9 ? controlGroups[i + 1] : popupControlGroups[POPUP_CONTROL_GROUP_KEYS[i - 9]];
        const a = g ? (g.units ? g.units.length : 0) : -1, b = g ? (g.entities ? g.entities.length : 0) : -1;
        if (C.sizes[i * 2] !== a || C.sizes[i * 2 + 1] !== b) { C.sizes[i * 2] = a; C.sizes[i * 2 + 1] = b; groupsChanged = true; }
    }
    const full = C.units !== selectedUnits || C.unitsLen !== selectedUnits.length || C.entities !== selectedEntities || C.entitiesLen !== selectedEntities.length
        || groupsChanged || now - C.at >= 250;
    if (!full) {
        for (let n = 1; n <= 9; n++) {
            let btn = C.buttons[n] || (C.buttons[n] = bar.querySelector(`.control-group-btn[data-group="${n}"]`));
            if (!btn) continue;
            let st = ensureControlGroupAlertState(String(n));
            _cgMark(btn, 'damaged', st.damageUntil > gameTime);
            _cgMark(btn, 'king-damaged', st.kingUntil > gameTime);
        }
        return;
    }
    C.units = selectedUnits; C.unitsLen = selectedUnits.length; C.entities = selectedEntities; C.entitiesLen = selectedEntities.length; C.at = now;
    // (The selection's entities as a set only when some group is its size; its units by prints, _cgUnitPrint.)
    let membership = null;
    const lazyMembership = () => membership || (membership = { units: null, entities: new Set(selectedEntities) });
    const matches = grp => !!grp && grp.units.length === selectedUnits.length && grp.entities.length === selectedEntities.length && doesCurrentSelectionMatchSnapshot(grp, lazyMembership());
    for (let n = 1; n <= 9; n++) {
        let key = String(n);
        normalizeControlGroup(key);
        let btn = bar.querySelector(`.control-group-btn[data-group="${key}"]`);
        if (!btn) continue;
        let grp = getControlGroupSnapshot(key);
        let st = ensureControlGroupAlertState(key);
        let count = grp ? (grp.units.length + grp.entities.length) : 0;
        let hasAssigned = count > 0;
        let hasKingDamage = st.kingUntil > gameTime;
        let hasDamage = st.damageUntil > gameTime;

        _cgMark(btn, 'empty', !hasAssigned);
        _cgMark(btn, 'assigned', hasAssigned);
        _cgMark(btn, 'active', matches(grp));
        _cgMark(btn, 'damaged', hasDamage);
        _cgMark(btn, 'king-damaged', hasKingDamage);
        // (A title written only when it changes: the same one written 4 times a second was ~60 attribute changes a second.)
        const tip = hasKingDamage ? 2 : hasDamage ? 1 : hasAssigned ? count + 3 : 0;
        if (btn._cgTip !== tip) { btn._cgTip = tip; btn.title = hasKingDamage ? `Group ${key}: king under attack` : hasDamage ? `Group ${key}: taking damage` : hasAssigned ? `Group ${key}: ${count.toLocaleString('en-US')} ${count === 1 ? 'thing' : 'things'}` : `Group ${key}: empty`; }
    }

    for (let key of POPUP_CONTROL_GROUP_KEYS) {
        normalizePopupControlGroup(key);
        let btn = bar.querySelector(`.control-group-popup-btn[data-popup-group="${key}"]`);
        if (!btn) continue;
        let grp = getPopupControlGroupSnapshot(key);
        let count = grp ? (grp.units.length + grp.entities.length) : 0;
        let hasAssigned = count > 0;
        _cgMark(btn, 'empty', !hasAssigned);
        _cgMark(btn, 'assigned', hasAssigned);
        _cgMark(btn, 'active', matches(grp));
        if (btn._cgTip !== count) {
            btn._cgTip = count;
            btn.title = hasAssigned
                ? `Popup group ${key.toUpperCase()}: ${count.toLocaleString('en-US')} ${count === 1 ? 'thing' : 'things'}`
                : `Popup group ${key.toUpperCase()}: empty`;
        }
    }
}

// A group saved: its button lights up for a moment.
function controlGroupSavedFlash(sel) {
    const b = document.querySelector('#control-group-bar ' + sel);
    if (!b || typeof b.animate !== 'function') return;
    b.animate([{ boxShadow: '0 0 0 2px #7fe0a0', background: '#1f5a38' }, { boxShadow: '0 0 0 0 #7fe0a000' }], { duration: 450, easing: 'ease-out' });
}
// The same group's key pressed twice in quick succession: the camera goes to it, to the thing of it nearest its middle
// (between two halves of a group there is nothing to see).
let _groupKeyLast = null, _groupKeyLastAt = -Infinity;
function controlGroupPressedTwice(num) {
    // (When it was pressed, not when a slow frame let it be handled.)
    const now = (window.event && window.event.timeStamp) || performance.now(), twice = _groupKeyLast === num && now - _groupKeyLastAt < 400;
    _groupKeyLast = twice ? null : num; _groupKeyLastAt = now;
    return twice;
}
function centerCameraOnSelection() {
    const at = e => Number.isFinite(e.x) ? [e.x, e.y] : [e.gx * TILE + TILE / 2, e.gy * TILE + TILE / 2];
    const things = selectedUnits.length ? selectedUnits : selectedEntities;
    // (Of a big group a couple of thousand, evenly picked, are enough.)
    const step = Math.ceil(things.length / 2048);
    let sx = 0, sy = 0, k = 0, best = null, bd = Infinity;
    for (let i = 0; i < things.length; i += step, k++) { const p = at(things[i]); sx += p[0]; sy += p[1]; }
    sx /= k; sy /= k;
    for (let i = 0; i < things.length; i += step) { const p = at(things[i]), d = (p[0] - sx) ** 2 + (p[1] - sy) ** 2; if (d < bd) { bd = d; best = p; } }
    if (!best) return;
    camera.x = best[0] - viewW / camera.zoom / 2;
    camera.y = best[1] - viewH / camera.zoom / 2;
    if (typeof mobileUiCenterShift === 'function') mobileUiCenterShift();
    clampCamera();
}

// (Shift or Ctrl + a group's key with nothing selected: the group stays as it was.)
function groupNothingToSave(name, group) {
    const has = group && ((group.units || []).some(u => u && !u.dead) || (group.entities || []).some(e => e && !(e.energy !== undefined && e.energy <= 0)));
    uiNotice(has ? `Nothing is selected: group ${name} is kept as it was.` : `Nothing is selected to save as group ${name}.`);
}

function handleControlGroupKey(num, assignMode) {
    if (!num || num < '1' || num > '9') return;
    if (assignMode) {
        let unitsSnap = selectedUnits.filter(u => u && !u.dead);
        let entitiesSnap = selectedEntities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
        if (!unitsSnap.length && !entitiesSnap.length) { groupNothingToSave(num, controlGroups[num]); return; }
        let subSnap = {};
        for (let u of unitsSnap) {
            let key = getUnitGroupKey(u);
            subSnap[key] = activeSubGroups[key] !== false;
        }
        for (let e of entitiesSnap) {
            let key = getEntityGroupKey(e);
            subSnap[key] = activeSubGroups[key] !== false;
        }
        controlGroups[num] = { units: unitsSnap, entities: entitiesSnap, activeSubGroups: subSnap };
        ensureControlGroupAlertState(num);
        controlGroupSavedFlash(`[data-group="${num}"]`);
        _groupKeyLast = null;
    } else if (controlGroups[num]) {
        let grp = getControlGroupSnapshot(num);
        if (!grp) return;
        selectedUnits = grp.units.filter(u => u && !u.dead);
        selectedEntities = grp.entities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
        activeSubGroups = { ...(grp.activeSubGroups || {}) };
        controlGroups[num] = { units: selectedUnits, entities: selectedEntities, activeSubGroups: { ...activeSubGroups } };
        // (Its panel after the frame that shows the selection, as after a box.)
        requestInfoPanelRefreshAfterFrame();
        if (controlGroupPressedTwice(num) && (selectedUnits.length || selectedEntities.length)) centerCameraOnSelection();
    }
    updateControlGroupBar();
}

function handlePopupControlGroupKey(key, assignMode) {
    key = String(key || '').toLowerCase();
    if (!POPUP_CONTROL_GROUP_KEYS.includes(key)) return;
    if (assignMode) {
        let unitsSnap = selectedUnits.filter(u => u && !u.dead);
        let entitiesSnap = selectedEntities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
        if (!unitsSnap.length && !entitiesSnap.length) { groupNothingToSave(key.toUpperCase(), popupControlGroups[key]); return; }
        let subSnap = {};
        for (let u of unitsSnap) {
            let gk = getUnitGroupKey(u);
            subSnap[gk] = activeSubGroups[gk] !== false;
        }
        for (let e of entitiesSnap) {
            let gk = getEntityGroupKey(e);
            subSnap[gk] = activeSubGroups[gk] !== false;
        }
        popupControlGroups[key] = { units: unitsSnap, entities: entitiesSnap, activeSubGroups: subSnap };
        controlGroupSavedFlash(`[data-popup-group="${key}"]`);
        updateControlGroupBar();
        return;
    }

    let grp = getPopupControlGroupSnapshot(key);
    if (!grp) return;
    normalizePopupControlGroup(key);
    grp = getPopupControlGroupSnapshot(key);
    if (!grp) {
        updateControlGroupBar();
        return;
    }

    // (Its key again: closed.)
    const popup = document.getElementById('research-popup');
    if (activePopupControlGroupKey === key && popup && !popup.classList.contains('hidden')) { setResearchPopupOpen(false); return; }
    activePopupControlGroupKey = key;
    setResearchPopupOpen(true);
    updateControlGroupBar();
}
