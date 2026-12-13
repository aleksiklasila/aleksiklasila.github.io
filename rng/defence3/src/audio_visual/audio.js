
// ============================================================
// AUDIO ENGINE
// ============================================================
let audioCtx = null;
let masterGain = null, worldGain = null, worldTone = null;
let audioEnabled = true;
let _damageAlertTimer = 0;
let _kingDamageAlertTimer = 0;
let _matchPad = null, _padBuffer = null, _padWanted = false, _padAt = -Infinity;
// Audio playback is independent of model movement and height.
const AUDIO_MASTER_GAIN_MIN = 0;
const AUDIO_MASTER_GAIN_MAX = 0.85;
const AUDIO_AMBIENT_WORK_MIN_TICKS = 10;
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
const _cgAliveChecked = new WeakMap();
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
const _cgPrints = new WeakMap();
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
const _controlGroupSets = new WeakMap();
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
let _cgTick = -1, _cgOpen = 0;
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
let _damageAlertTick = -1, _damageAlertCount = 0;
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
    let pos = null;
    if (_damageAlertTick !== gameTime) { _damageAlertTick = gameTime; _damageAlertCount = 0; }
    if (isKing || _damageAlertCount < MAP_ALERT_LIMIT) {
        _damageAlertCount++;
        pos = getUnitWorldPos(target, _damageAlertPosition);
        const alert = mapAlerts.length >= MAP_ALERT_LIMIT ? mapAlerts.shift() : _mapAlertSpare[--_mapAlertSpareCount];
        alert.x = pos.x; alert.y = pos.y; alert.start = gameTime;
        alert.dur = isKing ? MAP_KING_ALERT_DURATION : MAP_ALERT_DURATION;
        alert.kind = isKing ? 'king' : 'damage';
        mapAlerts.push(alert);
    }

    markControlGroupsDamaged(target, isKing);

    if (isKing) {
        if (!_kingDamageAlertTimer || gameTime > _kingDamageAlertTimer + Math.floor(TICK_RATE * 0.9)) {
            _kingDamageAlertTimer = gameTime;
            pos ||= getUnitWorldPos(target, _damageAlertPosition);
            playSound('alert_king_damage', pos.x, pos.y);
        }
    } else {
        if (!_damageAlertTimer || gameTime > _damageAlertTimer + Math.floor(TICK_RATE * 0.6)) {
            _damageAlertTimer = gameTime;
            pos ||= getUnitWorldPos(target, _damageAlertPosition);
            playSound('alert_damage', pos.x, pos.y);
        }
    }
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
            bindInstantPress(btn, () => {
                if (!gameStarted || gameOver) return;
                handleControlGroupKey(btn.dataset.group, false);
            }, {
                longPressMs: 320,
                onLongPress: () => {
                    if (!gameStarted || gameOver) return;
                    handleControlGroupKey(btn.dataset.group, true);
                }
            });
        });
        bar.querySelectorAll('.control-group-popup-btn').forEach(btn => {
            bindInstantPress(btn, () => {
                if (!gameStarted || gameOver) return;
                handlePopupControlGroupKey(btn.dataset.popupGroup, false);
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
        if (btn._cgTip !== tip) { btn._cgTip = tip; btn.title = hasKingDamage ? `Group ${key}: king under attack` : hasDamage ? `Group ${key}: taking damage` : hasAssigned ? `Group ${key}: ${count} item(s)` : `Group ${key}: empty`; }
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
                ? `Popup group ${key.toUpperCase()}: ${count} item(s)`
                : `Popup group ${key.toUpperCase()}: empty`;
        }
    }
}

function handleControlGroupKey(num, assignMode) {
    if (!num || num < '1' || num > '9') return;
    if (assignMode) {
        let unitsSnap = selectedUnits.filter(u => u && !u.dead);
        let entitiesSnap = selectedEntities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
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
        playSound('group_set');
        ensureControlGroupAlertState(num);
    } else if (controlGroups[num]) {
        let grp = getControlGroupSnapshot(num);
        if (!grp) return;
        selectedUnits = grp.units.filter(u => u && !u.dead);
        selectedEntities = grp.entities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
        activeSubGroups = { ...(grp.activeSubGroups || {}) };
        controlGroups[num] = { units: selectedUnits, entities: selectedEntities, activeSubGroups: { ...activeSubGroups } };
        audioSelection();
        updateInfoPanel();
    }
    updateControlGroupBar();
}

function handlePopupControlGroupKey(key, assignMode) {
    key = String(key || '').toLowerCase();
    if (!POPUP_CONTROL_GROUP_KEYS.includes(key)) return;
    if (assignMode) {
        let unitsSnap = selectedUnits.filter(u => u && !u.dead);
        let entitiesSnap = selectedEntities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
        let subSnap = {};
        for (let u of unitsSnap) {
            let gk = getUnitGroupKey(u);
            subSnap[gk] = activeSubGroups[gk] !== false;
        }
        for (let e of entitiesSnap) {
            let gk = getEntityGroupKey(e);
            subSnap[gk] = activeSubGroups[gk] !== false;
        }
        playSound('group_set');
        popupControlGroups[key] = { units: unitsSnap, entities: entitiesSnap, activeSubGroups: subSnap };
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

    activePopupControlGroupKey = key;
    setResearchPopupOpen(true);
    updateControlGroupBar();
}

function initAudio() {
    if (audioCtx) return;
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        _trafficBuffer = _trafficBed();
        _trafficVoice = null;
        _industryAt = -Infinity;
        _gestureBuffer = _makeGestureBuffer();
        _gestureVoice = null;
        _audioLastRoutine = _lastSlide = -Infinity;
        masterGain = audioCtx.createGain();
        worldGain = audioCtx.createGain();
        // Ambient layers and positional effects share one sweep. Warnings
        // and results go directly to the master so they stay intelligible.
        worldTone = audioCtx.createBiquadFilter();
        worldTone.type = 'lowpass';
        worldTone.Q.value = -.5;
        worldTone.frequency.value = 3400;
        worldGain.connect(worldTone);
        worldTone.connect(masterGain);
        applyAudioSettings();
        // A gentle bus compressor keeps overlapping battles from becoming harsh.
        let compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -29;
        compressor.knee.value = 14;
        compressor.ratio.value = 3;
        compressor.attack.value = .012;
        compressor.release.value = .34;
        masterGain.connect(compressor);
        // Compensate for the Web Audio compressor's automatic makeup gain.
        const output = audioCtx.createGain();
        output.gain.value = .60;
        compressor.connect(output);
        output.connect(audioCtx.destination);
    } catch (e) { audioCtx = null; }
}

function applyAudioSettings() {
    if (typeof Jukebox !== 'undefined') Jukebox.applyVolume();
    if (!masterGain) return;
    let volume = Number.isFinite(audioVolume) ? audioVolume : 1;
    volume = Math.max(0, Math.min(1, volume));
    let shapedVolume = Math.pow(volume, 0.8);
    masterGain.gain.setTargetAtTime(audioEnabled ? AUDIO_MASTER_GAIN_MIN + (AUDIO_MASTER_GAIN_MAX - AUDIO_MASTER_GAIN_MIN) * shapedVolume : 0, audioCtx.currentTime, .04);
    if (!audioEnabled || !volume) {
        _stopGeneratedVoice(_matchPad, .25);
        _matchPad = null;
    } else _startMatchPad();
}

function audioSelection() {
    if (selectedUnits.length) playSound(selectedUnits.length > 1 ? 'select_group' : 'select_unit');
    else if (selectedEntities.length) playSound('select_site');
}

function audioLocalOrder(a) {
    switch (a.action === 'orderMany' ? a.mode : a.action) {
        case 'move': case 'workerAssign': return playSound('order_move');
        case 'attackMove': case 'attack': case 'attackBuilding': case 'towerTarget': return playSound('order_attack');
        case 'stop': case 'hold': return playSound('order_stop');
        case 'resizeUnitGroup': return playSound(a.mode === 'x2' ? 'queue_add' : 'queue_remove');
        case 'killUnit': return playSound('queue_remove');
        case 'setRally': case 'setRallyMany': return playSound('rally');
        case 'shrineDrain': return playSound(a.on ? 'toggle_on' : 'toggle_off');
        case 'queueUnit': return playSound('queue_add');
        case 'buyResearch': return playSound('research_buy');
        case 'setSalvage': return playSound(a.marked ? 'queue_remove' : 'toggle_on');
        case 'setToggleMany': case 'setAutoUpgrade': case 'setAutoResearch':
        case 'setBuildEnabled': case 'setQueueEnabled': case 'setAutoStack':
            return playSound(a.enabled ? 'toggle_on' : 'toggle_off');
    }
}

const _activeAudioVoices = new Set();

function _getAudioSpatialState(worldX, worldY, reach = 12) {
    if (!gameStarted || !Number.isFinite(worldX) || !Number.isFinite(worldY) || !camera || !(camera.zoom > 0)) {
        return { gain: 1, pan: 0, cutoff: 2800 };
    }
    let width = viewW / camera.zoom, height = viewH / camera.zoom;
    let dx = (worldX - camera.x - width * .5) / TILE;
    let dy = (worldY - camera.y - height * .5) / TILE;
    // Listen at the point the player is looking at, not the elevated 3D eye.
    // How far away the source is drawn (its distance to the camera in 3D, the
    // zoom in 2D) still gently lowers it, but cannot push every source past a
    // cutoff.
    let viewScale = typeof getViewZoomAt === 'function' ? getViewZoomAt(worldX, worldY) : camera.zoom;
    let zoomDistance = Math.max(0, Math.max(viewW, viewH) / Math.max(0.01, viewScale) / TILE - 12) * .06;
    // Ease attenuation inside the view while preserving the original zero at maximum reach.
    let distance = Math.hypot(dx, dy, zoomDistance);
    let normalized = distance / Math.max(1, reach);
    normalized *= Math.min(1, .52 + .48 * normalized);
    let edge = Math.max(0, 1 - normalized * normalized);
    let gain = edge * edge / (1 + normalized * normalized);
    let yaw = renderDimensionMode === '3d' && renderer3dInstance ? Number(renderer3dInstance.orbitYaw) || 0 : 0;
    let right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
    let pan = Math.tanh(right / Math.max(3, width / TILE * .35)) * .8;
    return { gain, pan, cutoff: 700 + 2100 / (1 + normalized * normalized * 4) };
}

function _createGeneratedVoice(buffer, spatial, speed = 1, bus = worldGain) {
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    if (source.playbackRate) source.playbackRate.value = speed;
    let gain = audioCtx.createGain(); gain.gain.value = 0;
    let filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = .5;
    filter.frequency.value = spatial.cutoff;
    let panner = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
    let focus = null;
    if (buffer === _gestureBuffer) {
        // One moving EQ band for the entire interaction run. Low frequencies
        // stay in phase with the underlying pad while the keys come forward.
        focus = audioCtx.createBiquadFilter();
        focus.type = 'peaking';
        focus.Q.value = 2.2;
        focus.gain.value = 0;
        source.connect(focus);
        focus.connect(filter);
    } else source.connect(filter);
    filter.connect(gain);
    if (panner) { panner.pan.value = spatial.pan; gain.connect(panner); panner.connect(bus); }
    else gain.connect(bus);
    const voice = { source, gain, filter, focus, panner, stopping: false };
    _activeAudioVoices.add(voice);
    source.onended = () => {
        if (_trafficVoice === voice) _trafficVoice = null;
        if (_gestureVoice === voice) _gestureVoice = null;
        _activeAudioVoices.delete(voice);
        source.disconnect(); filter.disconnect(); gain.disconnect();
        if (focus) focus.disconnect();
        if (panner) panner.disconnect();
    };
    const offset = buffer === _gestureBuffer ? Math.max(0, audioCtx.currentTime - _phraseStart) % buffer.duration : 0;
    source.start(0, offset);
    return voice;
}

// Sample the page's already spatially grouped presentation data. Nine nearby
// cells, four taps each, regardless of army size. Only friendly movement can
// contribute, so an unseen enemy cannot give its location away.
let _trafficVoice = null, _trafficBuffer, _trafficUntil = 0, _industryAt = -Infinity;
function _trafficBed() {
    // Layer low air, rolling gravel and a softer band of water-like rustle.
    const n = 36000, buffer = audioCtx.createBuffer(1, n, 12000);
    const d = buffer.getChannelData(0);
    let seed = 121, air = 0, gravel = 0, water = 0, swell = 0;
    for (let i = 0; i < n; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        d[i] = seed / 2147483648 - 1;
    }
    for (let i = -n; i < n; i++) {
        const x = d[i < 0 ? i + n : i];
        water += .57 * (x - water);
        gravel += .17 * (water - gravel);
        air += .046 * (gravel - air);
        swell += .0013 * (air - swell);
        if (i >= 0) d[i] = (gravel - air) * (.93 + 12 * swell) + .25 * (water - gravel) + .56 * (air - swell);
    }
    return buffer;
}

function _audioTraffic(yaw) {
    const t = audioCtx.currentTime;
    const frame = typeof simClientCurrentUnitVis === 'function' && simClientCurrentUnitVis();
    const cells = frame && frame.renderBuckets;
    let weight = 0, side = 0;
    const industry = Math.max(0, 1 - (t - _industryAt) / 2.4);
    if (cells && frame.order && frame.renderMovingCount !== 0) {
        const x = (camera.x + viewW / camera.zoom * .5) / TILE;
        const y = (camera.y + viewH / camera.zoom * .5) / TILE;
        const bx = Math.floor(x / 16), by = Math.floor(y / 16);
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        for (let j = Math.max(0, by - 1); j <= by + 1 && j < cells.rows; j++) {
            for (let i = Math.max(0, bx - 1); i <= bx + 1 && i < cells.columns; i++) {
                let k = cells.head[j * cells.columns + i];
                for (let tap = 0; tap < 4 && k >= 0; tap++, k = cells.next[k]) {
                    const s = frame.order[k];
                    if (frame.owner[s] !== localPlayerId || frame.id[s] < 0) continue;
                    const dx = frame.x[s] / TILE - x, dy = frame.y[s] / TILE - y;
                    const vx = frame.x[s] - frame.px[s], vy = frame.y[s] - frame.py[s];
                    const near = Math.max(0, 1 - (dx*dx + dy*dy) / 400);
                    const w = near * near * Math.min(1, (vx*vx + vy*vy) / 3);
                    weight += w;
                    side += w * (dx*cos - dy*sin);
                }
            }
        }
    }
    const traffic = weight / (weight + 2);
    if (traffic + industry < .01) return; // the last scheduled fade finishes on its own
    let voice = _trafficVoice;
    if (!voice || t >= _trafficUntil) {
        voice = _trafficVoice = _createGeneratedVoice(_trafficBuffer, { gain: 1, pan: 0, cutoff: 560 }, .85);
    }
    _openMatchPad(Math.max(traffic, industry * .6), 'world');
    const height = Math.min(1, 50 * TILE * camera.zoom / Math.max(viewW, viewH));
    const level = (.048 * Math.sqrt(traffic) + .032 * industry) * (.55 + .45 * height);
    const gain = voice.gain.gain;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(level, t, .32);
    gain.setTargetAtTime(0, t + .18, .45);
    voice.filter.frequency.setTargetAtTime(375 + 430 * height + 290 * traffic, t, .45);
    voice.source.playbackRate.setTargetAtTime(.72 + .35 * traffic + .09 * industry, t, .55);
    if (voice.panner) voice.panner.pan.setTargetAtTime(.66 * Math.tanh(side / (6 * weight + .1)), t, .32);
    _trafficUntil = t + 3.6;
    voice.source.stop(_trafficUntil);
}

// Pans for actions come from their current event positions. Sample sustained
// movement separately, including when the camera is stationary.
let _audioCameraAt = -Infinity;
function audioCameraUpdate(now) {
    if (!audioCtx || !audioEnabled || !audioVolume || now - _audioCameraAt < 100) return;
    _audioCameraAt = now;
    if (!gameStarted || gameOver || !camera) return;
    const orbit = renderDimensionMode === '3d' && renderer3dInstance;
    _audioTraffic(orbit && orbit.orbitYaw || 0);
}

function _stopGeneratedVoice(voice, fade = .15) {
    if (!voice || voice.stopping) return;
    voice.stopping = true;
    let time = audioCtx.currentTime;
    voice.gain.gain.cancelScheduledValues(time);
    voice.gain.gain.setTargetAtTime(0, time, fade / 4);
    voice.source.stop(time + fade);
}

function _noteAmbientSoundTick(target, key, cooldownTicks = AUDIO_AMBIENT_WORK_MIN_TICKS) {
    if (!target || !key) return true;
    if (!target._ambientSoundTicks || typeof target._ambientSoundTicks !== 'object') target._ambientSoundTicks = Object.create(null);
    let nextTick = Number(target._ambientSoundTicks[key]) || 0;
    if (gameTime < nextTick) return false;
    target._ambientSoundTicks[key] = gameTime + Math.max(1, Math.floor(cooldownTicks));
    return true;
}

// A conservative view box shared with the event producer.
const AUDIO_REACH_MAX = 32, AUDIO_LISTEN_MS = 50;
let _audioListenAt = -Infinity, _audioSilent = false;
const _audioListen = [0, 0, 0, 0];
// The listening box, made again at most every AUDIO_LISTEN_MS (also each frame for the simulation worker, which
// sends no sound outside it: audioListenBox).
function _audioListenRefresh(now) {
    if (now - _audioListenAt >= AUDIO_LISTEN_MS) {
        _audioListenAt = now;
        const width = viewW / camera.zoom, height = viewH / camera.zoom, cx = camera.x + width * .5, cy = camera.y + height * .5;
        // (The view's largest scale: in 3D its near edge, a few times its middle's.)
        let scale = typeof getViewZoomAt === 'function' ? getViewZoomAt(cx, cy) : camera.zoom;
        if (renderDimensionMode === '3d') scale *= 4;
        const zoomDistance = Math.max(0, Math.max(viewW, viewH) / Math.max(0.01, scale) / TILE - 12) * .06;
        _audioSilent = zoomDistance >= AUDIO_REACH_MAX;
        const r = AUDIO_REACH_MAX * TILE;
        _audioListen[0] = cx - r; _audioListen[1] = cy - r; _audioListen[2] = cx + r; _audioListen[3] = cy + r;
    }
}
// [x0, y0, x1, y1] world pixels and whether nothing positional is heard (zoomed out), or null before a match.
function audioListenBox() {
    if (!gameStarted || !camera || !(camera.zoom > 0)) return null;
    _audioListenRefresh(performance.now());
    return _audioSilent ? null : _audioListen;
}
function audioListenSilent() { return _audioSilent; }
// The box a batch of sound events is heard in ([x0, y0, x1, y1] world pixels), or null when none can be (no audio, off,
// zoomed out): taken once for the batch, its events compared inline (each event's _audioMayHear read the clock).
function audioHearBox() {
    if (!audioCtx || !audioEnabled) return null;
    if (!gameStarted || !camera || !(camera.zoom > 0)) return _audioAll;
    _audioListenRefresh(performance.now());
    return _audioSilent ? null : _audioListen;
}
const _audioAll = [-Infinity, -Infinity, Infinity, Infinity];
function _audioMayHear(worldX, worldY) {
    if (!gameStarted || !Number.isFinite(worldX) || !Number.isFinite(worldY) || !camera || !(camera.zoom > 0)) return true;
    _audioListenRefresh(performance.now());
    if (_audioSilent) return false;
    return worldX >= _audioListen[0] && worldX <= _audioListen[2] && worldY >= _audioListen[1] && worldY <= _audioListen[3];
}

// Generic feedback for buttons whose handler did not already produce a specific cue.
function audioButtonPress() {
    if (!gameStarted || !audioCtx || audioCtx.currentTime - _audioLastRoutine < .075) return;
    playSound('ui_press');
}
const _audioCueTimes = new Map();

const _audioWork = new Set(['collector_work','builder_work','astar_work','salvager_work',
    'heal_tick','research_tick','gold_collected','astar_collected','salvage_collected']);
// A shared four-second phrase. Commands shape its attack and brightness
// without transposing the bass or restarting the pulse.
// [peak cutoff, release cutoff, time to peak, level]
const AUDIO_GESTURES = {
    place: [490,275,.048,.215], cant_place: [590,220,.054,.18],
    build_complete: [560,1020,.051,.23], upgrade_complete: [680,1320,.048,.224],
    select_unit: [1150,480,.035,.194], select_group: [900,410,.043,.2],
    select_site: [690,355,.039,.207], group_set: [780,1450,.04,.22],
    rally: [690,1550,.045,.235], order_move: [740,1100,.04,.213],
    order_attack: [1450,390,.028,.232], order_stop: [700,250,.041,.21],
    queue_add: [630,1250,.036,.22], queue_remove: [1180,340,.04,.22],
    research_buy: [970,1600,.05,.225], toggle_on: [870,1150,.037,.203],
    toggle_off: [900,350,.037,.198], ui_press: [720,430,.036,.185],
    panel_open: [680,1010,.044,.195], panel_close: [770,310,.044,.193]
};
const AUDIO_FOCUS_HZ = {
    place: 82, cant_place: 123, build_complete: 294, upgrade_complete: 370,
    select_unit: 294, select_group: 247, select_site: 123, group_set: 494,
    rally: 494, order_move: 330, order_attack: 82, order_stop: 62,
    queue_add: 370, queue_remove: 196, research_buy: 660, toggle_on: 440,
    toggle_off: 247, ui_press: 165, panel_open: 330, panel_close: 123
};
let _gestureBuffer, _gestureVoice, _gestureUntil = 0, _lastSlide = -Infinity;
let _audioLastRoutine = -Infinity;
let _phraseStart = 0;

function _makeGestureBuffer() {
    // Original synthesis. Integer cycle counts keep bass and chorus phase
    // continuous over the wrap. All oscillators are baked once at startup.
    const rate = 12000, n = rate * 4, buffer = audioCtx.createBuffer(2, n, rate);
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const sine = new Float32Array(8192);
    for (let i = 0; i < sine.length; i++) sine[i] = Math.sin(i * 2 * Math.PI / sine.length);
    const wave = phase => sine[Math.floor(phase * 8192) & 8191];
    const notes = [1174,1480,1976,1318,988,1174,1661,1480,1318,1976,1480,1174];
    for (let i = 0; i < n; i++) {
        const t = i / n, beat = t * 6;
        const pulse = .5 - .5 * wave(beat + .25);
        const turn = .5 + .5 * wave(t);
        const bass = (.142 + .212 * pulse) * (wave(247*t) * (.46 + .37*turn)
            + wave(330*t) * (.58 - .47*turn)) + .035 * wave(494*t);
        const cloud = (.043 + .032 * pulse) * wave(988*t + .04 * wave(2*t));
        let l = bass + cloud, r = l;
        const k = Math.floor(t * 12);
        // Three overlapping, gently damped keys under a wide stereo pad.
        for (let j = 0; j < 3; j++) {
            const age = t * 12 - k + j;
            const envelope = Math.min(1, age * 6) * (1 - age / 3) ** 3;
            const phase = notes[(k + 12 - j) % 12] * t;
            const amp = (notes[(k + 12 - j) % 12] > 1280 ? .193 : .169) * envelope;
            const overtone = .53 * wave(2 * phase + .17);
            l += amp * (wave(phase) + overtone);
            r += amp * (wave(phase + .16 + .07 * wave(t*3)) + overtone);
        }
        // A quieter offbeat reflection an octave above the main keys.
        const echo = (t * 12 + .5) % 1;
        const reflected = .098 * Math.min(1, echo * 9) * (1 - echo) ** 2 * wave(2 * notes[(k + (t*12-k < .5 ? 11 : 0)) % 12] * t);
        l += reflected;
        r += reflected * .74;
        left[i] = l + .052 * wave(1173*t) + .051 * wave(1976*t);
        right[i] = r + .052 * wave(1175*t) + .051 * wave(1977*t);
    }
    return buffer;
}

function _gestureSound(type, profile, position = 0, motion = 0) {
    if (!audioCtx || !audioEnabled || !audioVolume) return;
    const t = audioCtx.currentTime, slide = !profile;
    const elapsed = t - _audioLastRoutine;
    if (elapsed < .012 && _audioCueTimes.get(type) === _audioLastRoutine) return;
    // Slide the filter over a steady bass note. Direction and speed colour
    // the sweep without turning a quick reversal into a pitch squeal.
    const cutoff = slide ? 220 + 1500 * position + 125 * motion : profile[0];
    let voice = _gestureVoice;
    if (!voice || t >= _gestureUntil) {
        if (audioCtx.state === 'suspended' && !audioCtx.startRendering) audioCtx.resume().catch(() => {});
        voice = _gestureVoice = _createGeneratedVoice(_gestureBuffer, { gain: 1, pan: 0, cutoff }, 1, masterGain);
    }
    const gain = voice.gain.gain, tone = voice.filter.frequency;
    const eq = voice.focus;
    const center = slide ? 85 * Math.pow(10, position) : AUDIO_FOCUS_HZ[type];
    eq.frequency.setTargetAtTime(center, t, slide ? .058 : .022);
    eq.gain.setTargetAtTime(slide ? 3 + 2 * Math.abs(motion) : center < 100 ? 1.8 : 4.5, t, .034);
    // Retarget from the current level during overlapping gestures.
    gain.cancelScheduledValues(t);
    tone.cancelScheduledValues(t);
    tone.setTargetAtTime(Math.max(145, cutoff), t, slide ? .062 : .025);
    if (slide) {
        gain.setTargetAtTime(.079 + .027 * Math.abs(motion), t, .055);
        gain.setTargetAtTime(0, t + .076, .105);
    } else {
        const strength = profile[3] * (.52 + .26 * Math.min(1, elapsed / .42));
        gain.setTargetAtTime(strength, t, profile[2]);
        gain.setTargetAtTime(0, t + .072, .126);
        tone.setTargetAtTime(profile[1], t + .055, .092);
    }
    _gestureUntil = t + 1.15;
    voice.source.stop(_gestureUntil);
    _openMatchPad(slide ? position : Math.min(1, cutoff / 1300), slide ? 'slide' : 'press', !slide && profile[1] < cutoff);
    _audioLastRoutine = t;
    if (slide) _lastSlide = t;
    _audioCueTimes.set(type, t);
}

function audioRangeGesture() {
    let drag = null, last = 0, at = 0;
    function fraction(input) {
        const low = Number(input.min), span = Number(input.max || 100) - low;
        return span > 0 ? Math.max(0, Math.min(1, (Number(input.value) - low) / span)) : 0;
    }
    document.addEventListener('pointerdown', e => {
        drag = e.target.type === 'range' && e.button === 0 ? e.target : null;
        if (drag) { last = fraction(drag); at = e.timeStamp; }
    }, true);
    const release = () => { drag = null; };
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    document.addEventListener('input', e => {
        if (drag !== e.target || !gameStarted) return;
        const next = fraction(drag);
        if (last === next) return;
        const motion = (next - last) * 320 / Math.max(16, e.timeStamp - at);
        _gestureSound('slide', null, next, Math.max(-1, Math.min(1, motion)));
        last = next; at = e.timeStamp;
    }, true);
}
if (typeof document !== 'undefined' && document.addEventListener) audioRangeGesture();

function _audioDuckWorld() {
    const t = audioCtx.currentTime;
    worldGain.gain.cancelScheduledValues(t);
    worldGain.gain.setTargetAtTime(.48, t, .07);
    worldGain.gain.setTargetAtTime(1, t + .72, .4);
}
// A busy scene has one continuous voice for production, one for combat and
// one for important transitions. New events steer envelopes, never stack hits.
// Values are reach in tiles, EQ centre, low-pass cutoff and peak gain.
const AUDIO_WORLD = {
    spawn_batch: [1,123,620,.048], builder_work: [7,123,550,.092],
    collector_work: [5,247,660,.067], astar_work: [5,494,980,.067],
    salvager_work: [5,165,580,.067], heal_tick: [5,370,860,.066],
    research_tick: [5,494,920,.068], gold_collected: [6,330,820,.072],
    astar_collected: [6,494,1050,.072], salvage_collected: [6,196,640,.072],
    shoot_generic: [12,165,670,.069], shoot_pistol: [12,165,610,.066],
    shoot_smg: [11,247,640,.063], shoot_sniper: [23,82,560,.087],
    shoot_fire: [18,123,560,.082], shoot_water: [10,330,840,.066],
    shoot_poison: [9,196,610,.071], shoot_ice: [11,494,1080,.071],
    shoot_sand_gun: [12,165,610,.069], shoot_elements: [15,370,970,.078],
    shoot_watch_tower: [8,294,740,.061], shoot_laser: [14,494,980,.071],
    laser_tick: [15,494,1070,.067], melee_hit: [7,123,540,.068],
    attack_swing: [7,165,610,.067], attack_cast: [9,370,950,.07],
    impact: [8,165,600,.078], unit_death: [10,82,520,.086],
    mine_explode: [24,62,490,.105], building_destroyed: [22,82,520,.114]
};
const AUDIO_ELEMENT_HZ = { fire:123, water:330, poison:196, ice:494, elements:370, laser:494 };
const AUDIO_NOTICE = {
    // EQ, opening and closing cutoff, level, hold, cooldown in seconds.
    alert_damage: [247,780,430,.118,.18,5.5],
    alert_king_damage: [494,650,1500,.175,.42,3.2],
    king_lost: [123,1150,265,.20,.74,2],
    victory: [494,630,1750,.204,.95,2],
    defeat: [165,980,280,.19,.86,2]
};
const _audioLayers = { industry: {}, combat: {}, notice: {} };

function _shapeLayer(layer, t, pan, hz, start, end, level, hold, release) {
    let v = layer.voice;
    const notice = layer === _audioLayers.notice;
    if (!v || v.stopping || t >= layer.until || v.source.context !== audioCtx) {
        v = layer.voice = _createGeneratedVoice(_gestureBuffer, { gain: 1, pan, cutoff: start }, 1, notice ? masterGain : worldGain);
    }
    const gain = v.gain.gain, tone = v.filter.frequency;
    gain.cancelScheduledValues(t);
    tone.cancelScheduledValues(t);
    v.focus.frequency.setTargetAtTime(hz, t, .055);
    v.focus.gain.setTargetAtTime(notice ? 5 : 2.6, t, .07);
    if (v.panner) v.panner.pan.setTargetAtTime(pan * .72, t, .14);
    tone.setTargetAtTime(start, t, .065);
    tone.setTargetAtTime(end, t + hold * .45, hold * .62);
    gain.setTargetAtTime(level, t, notice ? .085 : .068);
    gain.setTargetAtTime(0, t + hold, release);
    layer.until = t + hold + 7 * release;
    v.source.stop(layer.until);
}

function _noticeSound(type, profile, t) {
    const layer = _audioLayers.notice;
    const king = type === 'alert_king_damage' && typeof gameMode !== 'undefined' && gameMode === 'killking';
    const result = type === 'king_lost' || type === 'victory' || type === 'defeat';
    if (t - _audioCueTimes.get(type) < profile[5] ||
        (type === 'defeat' && t - _audioCueTimes.get('king_lost') < 1.7) ||
        (!result && (t < layer.resultUntil || (!king && t < layer.urgentUntil)))) return;
    if (result) layer.resultUntil = t + 2;
    if (king) layer.urgentUntil = t + 2.2;
    _audioCueTimes.set(type, t);
    if (king || result) _audioDuckWorld();
    _shapeLayer(layer, t, 0, profile[0], profile[1], profile[2],
        profile[3] * (king ? 1.2 : 1), profile[4], result ? .38 : .23);
}

function playSound(type, worldX, worldY, subtype = '') {
    if (!audioCtx || !audioEnabled || !audioVolume) return;
    const gesture = AUDIO_GESTURES[type];
    if (gesture) {
        const t = audioCtx.currentTime;
        if (t - _lastSlide < .12 && (type === 'queue_add' || type === 'queue_remove' || type === 'research_buy')) return;
        if (type === 'place' || type === 'build_complete' || type === 'upgrade_complete') {
            _industryAt = t;
            if (t - _audioCueTimes.get(type) < (type === 'place' ? .12 : .52)) return;
        }
        return _gestureSound(type, gesture);
    }
    const notice = AUDIO_NOTICE[type];
    if (notice) return _noticeSound(type, notice, audioCtx.currentTime);
    const spawn = type === 'spawn_batch';
    const industry = spawn || _audioWork.has(type);
    const layer = industry ? _audioLayers.industry : _audioLayers.combat;
    // Once audible, the rest of the batch adds no new attacks or automation.
    if (layer.tick === gameTime) return;
    const t = audioCtx.currentTime;
    if (t < layer.next) { layer.tick = gameTime; return; }
    const profile = AUDIO_WORLD[type] || AUDIO_WORLD.shoot_generic;
    if (!_audioMayHear(worldX, worldY)) return;
    const spatial = _getAudioSpatialState(worldX, worldY, profile[0]);
    if (spatial.gain < .01) return;
    const sustained = t < layer.next + .18;
    layer.tick = gameTime;
    layer.next = t + (industry ? .16 : .085);
    if (industry) _industryAt = t;
    const hz = AUDIO_ELEMENT_HZ[subtype] || profile[1];
    const level = profile[3] * spatial.gain * (sustained ? .73 : 1) * (spawn ? 1 + .045 * Math.min(7, Math.log2(Math.max(1, Number(subtype) || 1))) : 1);
    _shapeLayer(layer, t, spatial.pan, hz, profile[2], profile[2] * .64, level, .15, .20);
    _openMatchPad(spatial.gain * (industry ? .4 : .75), 'world');
}

function startLaserSound(x, y) {
    playSound('laser_tick', x, y);
}
// The shared combat envelope releases automatically when the laser stops.
function stopLaserSound() {}

// The embedded player owns the music. This quiet, unmetered layer lives on
// the effects bus and can breathe between gestures without changing the radio.
function _startMatchPad() {
    if (!_padWanted || !audioCtx || _matchPad || !audioEnabled || !audioVolume) return;
    if (!_padBuffer) {
        const rate = 12000, n = rate * 12;
        _padBuffer = audioCtx.createBuffer(2, n, rate);
        const air = _trafficBuffer.getChannelData(0);
        for (let channel = 0; channel < 2; channel++) {
            const out = _padBuffer.getChannelData(channel);
            const synth = _gestureBuffer.getChannelData(channel);
            for (let i = 0; i < n; i++) {
                // Both components wrap in whole cycles. Offset the air in
                // stereo while the low synth stays centred.
                const swell = .5 - .5 * Math.cos(2 * Math.PI * i / n);
                out[i] = (.21 + .075 * swell) * air[(i + 7151 * channel) % air.length]
                    + (.34 + .18 * swell) * synth[i % synth.length];
            }
        }
    }
    _phraseStart = audioCtx.currentTime;
    _matchPad = _createGeneratedVoice(_padBuffer, { gain: 1, pan: 0, cutoff: 760 }, 1, worldGain);
    _matchPad.gain.gain.setTargetAtTime(.038, audioCtx.currentTime, .95);
    _padAt = _padInputAt = -Infinity;
}

let _padInputAt = -Infinity;
function _openMatchPad(amount, kind = 'press', closing = false) {
    if (!_matchPad) return;
    const t = audioCtx.currentTime, world = kind === 'world', slide = kind === 'slide';
    // Leave the player's sweep in control until it has resolved. A battle
    // can refresh the sustained background at most four times a second.
    if (world && (t - _padInputAt < .8 || t - _padAt < .25)) return;
    if (!world && t - _padInputAt < (slide ? .035 : .065)) return;
    const gain = _matchPad.gain.gain, filter = _matchPad.filter.frequency;
    gain.cancelScheduledValues(t);
    filter.cancelScheduledValues(t);
    if (!world) {
        const sweep = worldTone.frequency;
        sweep.cancelScheduledValues(t);
        sweep.setTargetAtTime(slide ? 380 + 2800 * amount : closing ? 660 : 1120, t, slide ? .065 : .055);
        sweep.setTargetAtTime(3400, t + (slide ? .105 : .09), closing ? .42 : .26);
        if (!slide && t - _padInputAt > .24) gain.setTargetAtTime(.017, t, .033);
        _padInputAt = t;
    }
    _padAt = t;
    // The press makes space, then the background rises into the release.
    // No beat clock: the player's timing determines the groove.
    const rise = t + (world || slide ? 0 : .07);
    if (closing) amount *= .23;
    gain.setTargetAtTime(world ? .043 + .021 * amount : .065 + .044 * amount, rise, world ? .45 : .115);
    filter.setTargetAtTime(710 + (world ? 350 : 780) * amount, rise, world ? .42 : .11);
    gain.setTargetAtTime(.038, t + .4, .85);
    filter.setTargetAtTime(760, t + .45, .75);
}

function startBackgroundMusic() {
    _padWanted = true;
    _startMatchPad();
    _audioCueTimes.clear();
    for (const key of Object.keys(_audioLayers)) {
        _stopGeneratedVoice(_audioLayers[key].voice, .3);
        _audioLayers[key] = {};
    }
    _industryAt = _audioLastRoutine = _lastSlide = -Infinity;
    _damageAlertTimer = _kingDamageAlertTimer = 0;
    if (typeof Jukebox !== 'undefined') Jukebox.start();
}

function stopBackgroundMusic() {
    if (typeof Jukebox !== 'undefined') Jukebox.stopLocal();
    for (const layer of Object.values(_audioLayers)) _stopGeneratedVoice(layer.voice, .45);
    _stopGeneratedVoice(_trafficVoice, .6);
    _trafficVoice = null;
    _industryAt = -Infinity;
    _padWanted = false;
    _stopGeneratedVoice(_matchPad, .8);
    _matchPad = null;
    _stopGeneratedVoice(_gestureVoice, .22);
    _gestureVoice = null;
}
