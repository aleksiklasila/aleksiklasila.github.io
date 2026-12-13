
// ============================================================
// AUDIO ENGINE
// ============================================================
let audioCtx = null;
let masterGain = null;
let audioEnabled = true;
let _laserAudioNodes = null; // {osc, gain} for sustained laser buzz
let _laserAudioActive = false;
let _damageAlertTimer = 0;
let _kingDamageAlertTimer = 0;
let _bgMusicNodes = null;
// Audio playback is independent of model movement and height.
const AUDIO_MASTER_GAIN_MIN = 0;
const AUDIO_MASTER_GAIN_MAX = 0.85;
const AUDIO_AMBIENT_WORK_MIN_TICKS = 10;
let CONTROL_GROUP_ALERT_TICKS = Math.floor(TICK_RATE * 2.2);
let MAP_ALERT_DURATION = Math.floor(TICK_RATE * 1.8);
let MAP_KING_ALERT_DURATION = Math.floor(TICK_RATE * 2.6);
let _audioTypeBurstState = Object.create(null);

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
        ensureControlGroupAlertState(num);
    } else if (controlGroups[num]) {
        let grp = getControlGroupSnapshot(num);
        if (!grp) return;
        selectedUnits = grp.units.filter(u => u && !u.dead);
        selectedEntities = grp.entities.filter(e => e && !(e.energy !== undefined && e.energy <= 0));
        activeSubGroups = { ...(grp.activeSubGroups || {}) };
        controlGroups[num] = { units: selectedUnits, entities: selectedEntities, activeSubGroups: { ...activeSubGroups } };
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
        masterGain = audioCtx.createGain();
        applyAudioSettings();
        // A gentle bus compressor keeps overlapping battles from becoming harsh.
        let compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -20;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = .012;
        compressor.release.value = .22;
        masterGain.connect(compressor);
        compressor.connect(audioCtx.destination);
    } catch (e) { audioCtx = null; }
    if (audioCtx && _audioPrewarmWanted && gameStarted) audioPrewarmMatch();
}

function applyAudioSettings() {
    if (typeof Jukebox !== 'undefined') Jukebox.applyVolume();
    if (!masterGain) return;
    let volume = Number.isFinite(audioVolume) ? audioVolume : 1;
    volume = Math.max(0, Math.min(1, volume));
    let shapedVolume = Math.pow(volume, 0.8);
    masterGain.gain.setTargetAtTime(audioEnabled ? AUDIO_MASTER_GAIN_MIN + (AUDIO_MASTER_GAIN_MAX - AUDIO_MASTER_GAIN_MIN) * shapedVolume : 0, audioCtx.currentTime, .04);
    _applyBackgroundMusicVolume();
}

function _getBackgroundMusicTargetGain() {
    let volume = Number.isFinite(audioBackgroundVolume) ? audioBackgroundVolume : 1;
    volume = Math.max(0, Math.min(1, volume));
    return 0.24 * Math.pow(volume, 0.8);
}

function _applyBackgroundMusicVolume() {
    if (typeof Jukebox !== 'undefined') Jukebox.applyVolume();
    if (!audioCtx || !_bgMusicNodes || !_bgMusicNodes.gain) return;
    _bgMusicNodes.volume = _getBackgroundMusicTargetGain();
    _bgMusicNodes.gain.gain.setTargetAtTime(_bgMusicNodes.volume, audioCtx.currentTime, .12);
}

// Per-frame global audio source cap: reset each game tick
let _audioFrameSoundCount = 0;
let _audioFrameSoundTick = -1;
const AUDIO_MAX_SOUNDS_PER_FRAME = 6;

// Throttle rules: [maxPerWindow, windowTicks]
const _audioTypeThrottle = {
    builder_work:      [3, 6],
    collector_work:    [3, 8],
    astar_work:        [2, 8],
    salvager_work:     [3, 8],
    heal_tick:         [3, 6],
    research_tick:     [3, 6],
    gold_collected:    [3, 6],
    astar_collected:   [2, 6],
    salvage_collected: [2, 6],
    melee_hit:         [4, 4],
    attack_swing:      [4, 4],
    attack_cast:       [4, 4],
    impact:            [4, 4],
};

function _canPlaySoundTypeNow(type) {
    let normalizedType = String(type || '').trim();
    if (!normalizedType) return false;

    // Global per-frame cap
    let tick = Number.isFinite(gameTime) ? gameTime : 0;
    if (tick !== _audioFrameSoundTick) {
        _audioFrameSoundCount = 0;
        _audioFrameSoundTick = tick;
    }
    if (_audioFrameSoundCount >= AUDIO_MAX_SOUNDS_PER_FRAME) return false;

    let throttle = _audioTypeThrottle[normalizedType];
    if (throttle) {
        let [maxCount, windowTicks] = throttle;
        let state = _audioTypeBurstState[normalizedType];
        if (!state || tick - state.windowStartTick >= windowTicks) {
            _audioTypeBurstState[normalizedType] = { windowStartTick: tick, count: 1 };
        } else if (state.count >= maxCount) {
            return false;
        } else {
            state.count++;
        }
    }

    _audioFrameSoundCount++;
    return true;
}

// Procedural sound recipes: [frequency, ending frequency, seconds, noise mix,
// brightness Hz, volume, reach in tiles, pulse count]. No downloaded samples.
const AUDIO_RECIPES = {
    shoot_generic: [150,65,.23,.55,1100,.19,12,1],
    shoot_pistol: [180,70,.20,.50,1250,.18,12,1],
    shoot_smg: [145,80,.26,.58,1400,.15,11,3],
    shoot_sniper: [100,38,.52,.65,1050,.27,23,1],
    shoot_fire: [95,42,.58,.82,850,.22,18,1],
    shoot_water: [245,100,.32,.56,1050,.15,10,2],
    shoot_poison: [155,95,.40,.33,650,.14,9,3],
    shoot_ice: [340,210,.34,.24,1500,.14,11,2],
    shoot_sand_gun: [125,65,.38,.87,700,.17,12,2],
    shoot_elements: [220,140,.48,.28,1250,.18,15,3],
    shoot_watch_tower: [280,190,.22,.08,1000,.11,8,2],
    shoot_laser: [190,110,.38,.10,900,.14,14,1],
    laser_tick: [140,105,.28,.10,700,.10,13,1],
    melee_hit: [135,55,.19,.52,850,.12,7,1],
    attack_swing: [105,48,.16,.72,950,.075,7,1],
    attack_cast: [260,125,.24,.18,1450,.075,9,2],
    weapon_sword: [145,62,.18,.48,1350,.08,7,1],
    weapon_axe: [92,38,.28,.70,820,.10,8,1],
    weapon_hammer: [74,34,.31,.80,680,.11,8,1],
    weapon_daggers: [210,105,.13,.38,1650,.065,6,2],
    impact: [115,45,.22,.65,750,.12,8,1],
    mine_explode: [75,30,.85,.88,700,.27,24,1],
    unit_death: [160,48,.45,.32,700,.13,9,1],
    building_destroyed: [85,28,.95,.85,600,.25,22,3],
    place: [190,115,.22,.28,950,.12,7,1],
    cant_place: [180,130,.30,.02,600,.12,6,2],
    builder_work: [160,85,.20,.60,650,.075,4.5,2],
    collector_work: [215,145,.24,.22,1050,.07,4.5,2],
    astar_work: [330,210,.34,.08,1650,.07,5,3],
    salvager_work: [120,72,.26,.78,1150,.075,4.5,4],
    heal_tick: [240,300,.48,.02,1000,.075,5,2],
    research_tick: [190,285,.42,.05,1100,.075,5,3],
    gold_collected: [260,330,.34,.06,1300,.10,6,2],
    astar_collected: [220,350,.46,.02,1200,.10,6,3],
    salvage_collected: [180,240,.28,.35,850,.09,5,2],
    build_complete: [196,294,.65,.04,1300,.13,10,3],
    upgrade_complete: [220,330,.78,.02,1400,.14,11,4],
    alert_damage: [196,165,.45,.04,850,.12,15,2],
    alert_king_damage: [220,147,.68,.04,850,.17,20,3],
    victory: [196,392,1.8,.01,1400,.17,16,5],
    defeat: [220,98,1.7,.03,850,.14,16,4]
};
const _generatedAudioBuffers = new Map();
const _activeAudioVoices = new Set();
const AUDIO_MAX_ACTIVE_VOICES = 32;
let _audioVariation = 0;

function _audioHash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
}

function _getSoundRecipe(type, subtype = '') {
    let recipe = AUDIO_RECIPES[type] || AUDIO_RECIPES.shoot_generic;
    if (type === 'attack_swing') {
        recipe = /boss/.test(subtype) ? AUDIO_RECIPES.weapon_axe
            : /tank/.test(subtype) ? AUDIO_RECIPES.weapon_hammer
                : /fast/.test(subtype) ? AUDIO_RECIPES.weapon_daggers
                    : AUDIO_RECIPES.weapon_sword;
    } else if (type === 'attack_cast') {
        let element = String(subtype).replace('_resistant', '');
        let elementalWeapon = AUDIO_RECIPES['shoot_' + element];
        if (elementalWeapon) {
            recipe = elementalWeapon.slice();
            recipe[2] *= .72; recipe[5] *= .55; recipe[6] *= .7;
        }
    }
    let profile = recipe.slice();
    if (subtype) {
        // Use the same elemental palette for impacts, with a shorter, duller tail.
        let element = String(subtype).replace('_resistant', '');
        let elemental = AUDIO_RECIPES['shoot_' + element];
        if ((type === 'melee_hit' || type === 'impact') && elemental) {
            profile = elemental.slice();
            profile[2] *= .65; profile[4] *= .72; profile[5] *= .65; profile[6] *= .65;
        }
        let weight = /tank|boss|king|snake/.test(subtype) ? .70 : /fast|scout|flying/.test(subtype) ? 1.15 : 1;
        let variation = .94 + (_audioHash(subtype) % 13) / 100;
        profile[0] *= weight * variation; profile[1] *= weight * variation;
        if (weight < 1) { profile[2] *= 1.2; profile[5] *= 1.15; profile[6] *= 1.3; }
    }
    return profile;
}

const AUDIO_BUFFER_CACHE = 512;
// A sound's buffer for a play now: its variant's when made; else another variant's of the same sound (made already),
// its own queued for an idle task (_audioMakeLater); else made now (the sound's first play).
const _audioMakeQueue = [], _audioMakeQueued = new Set();
let _audioMakeTimer = 0;
function _effectBufferNow(type, subtype, variant, recipe) {
    const key = type + ':' + subtype + ':' + variant;
    if (_generatedAudioBuffers.has(key)) return _generateEffectBuffer(type, subtype, variant, recipe);
    for (let d = 1; d < 3; d++) {
        const v = (variant + d) % 3, other = type + ':' + subtype + ':' + v;
        if (!_generatedAudioBuffers.has(other)) continue;
        if (!_audioMakeQueued.has(key)) { _audioMakeQueued.add(key); _audioMakeQueue.push([type, subtype, variant, recipe]); _audioMakeLater(); }
        return _generateEffectBuffer(type, subtype, v, recipe);
    }
    return _generateEffectBuffer(type, subtype, variant, recipe);
}
// The match's sounds, one variant each (the others are made from a play: _effectBufferNow), queued for idle tasks at
// the match's start: a sound's first play made its buffer on that frame (2-3 ms each, a battle's first seconds tens
// of them). Every recipe without a subtype; the unit sounds by every unit type, impacts by every projectile type.
// (Without an audio context yet: when one is made, initAudio.)
let _audioPrewarmWanted = false;
function audioPrewarmMatch() {
    if (!audioCtx) { _audioPrewarmWanted = true; return; }
    _audioPrewarmWanted = false;
    const want = (type, sub) => {
        const key = type + ':' + sub + ':0';
        if (_generatedAudioBuffers.has(key) || _audioMakeQueued.has(key)) return;
        _audioMakeQueued.add(key); _audioMakeQueue.push([type, sub, 0, _soundRecipeKept(type, sub)]);
    };
    for (const type in AUDIO_RECIPES) want(type, '');
    const units = typeof BASE_UNIT_STATS !== 'undefined' ? Object.keys(BASE_UNIT_STATS) : [];
    for (const u of units) for (const type of ['unit_death', 'attack_swing', 'attack_cast', 'melee_hit']) want(type, u);
    if (typeof projTypeName === 'function') { projTypeName(0); for (const p of (_projTypeNames || [])) want('impact', p); }
    _audioMakeLater();
}
function _audioMakeLater() {
    if (_audioMakeTimer || !_audioMakeQueue.length) return;
    const run = () => {
        _audioMakeTimer = 0;
        const job = _audioMakeQueue.shift();
        if (job) { _audioMakeQueued.delete(job[0] + ':' + job[1] + ':' + job[2]); if (audioCtx) _generateEffectBuffer(job[0], job[1], job[2], job[3]); }
        _audioMakeLater();
    };
    _audioMakeTimer = typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 500 }) : setTimeout(run, 16);
}
function _generateEffectBuffer(type, subtype, variant, recipe) {
    let key = type + ':' + subtype + ':' + variant;
    let cached = _generatedAudioBuffers.get(key);
    if (cached) {
        // Least recently used eviction: a hit moves the buffer to the end, so
        // sounds in constant use are never regenerated mid-battle.
        _generatedAudioBuffers.delete(key);
        _generatedAudioBuffers.set(key, cached);
        return cached;
    }
    let [frequency, endFrequency, duration, noiseMix, cutoff, , , pulses] = recipe;
    let rate = audioCtx.sampleRate;
    let buffer = audioCtx.createBuffer(1, Math.ceil(duration * rate), rate);
    let data = buffer.getChannelData(0), seed = _audioHash(key) || 1;
    let phase = 0, filteredNoise = 0, filtered = 0;
    let toneOffset = 1 + (variant - 1) * .025;
    let filterAmount = 1 - Math.exp(-2 * Math.PI * cutoff / rate);
    for (let i = 0; i < data.length; i++) {
        let time = i / rate, progress = time / duration;
        let pulse = (time * pulses / duration) % 1;
        let envelope = Math.min(1, time / .012) * Math.pow(1 - progress, 1.7);
        envelope *= pulses > 1 ? Math.pow(Math.sin(Math.PI * pulse), 2) : 1;
        let pitch = frequency * Math.pow(endFrequency / frequency, progress) * toneOffset;
        phase += 2 * Math.PI * pitch / rate;
        // Local PRNG never consumes the game's random stream.
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        filteredNoise += filterAmount * ((seed / 2147483648 - 1) - filteredNoise);
        let tone = Math.sin(phase) * .82 + Math.sin(phase * 2) * .12;
        let sample = tone * (1 - noiseMix) + filteredNoise * noiseMix * 1.8;
        filtered += filterAmount * (sample - filtered);
        data[i] = filtered * envelope * .8;
    }
    // Bounded even for custom/modded unit names; active sources retain their buffer. (512: the sound types of a match's
    // unit types, three variants each; 192 was passed in a battle, and the evicted ones were made again on the frame.)
    if (_generatedAudioBuffers.size >= AUDIO_BUFFER_CACHE) _generatedAudioBuffers.delete(_generatedAudioBuffers.keys().next().value);
    _generatedAudioBuffers.set(key, buffer);
    return buffer;
}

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
    let distance = Math.hypot(dx, dy, zoomDistance);
    let normalized = distance / Math.max(1, reach);
    let edge = Math.max(0, 1 - normalized * normalized);
    let gain = edge * edge / (1 + 3 * normalized * normalized);
    let yaw = renderDimensionMode === '3d' && renderer3dInstance ? Number(renderer3dInstance.orbitYaw) || 0 : 0;
    let right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
    let pan = Math.tanh(right / Math.max(3, width / TILE * .35)) * .8;
    return { gain, pan, cutoff: 700 + 2100 / (1 + normalized * normalized * 4) };
}

function _createGeneratedVoice(buffer, volume, worldX, worldY, reach, loop = false) {
    let spatial = _getAudioSpatialState(worldX, worldY, reach);
    let source = audioCtx.createBufferSource(); source.buffer = buffer; source.loop = loop;
    let gain = audioCtx.createGain(); gain.gain.value = 0;
    let filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = .5;
    filter.frequency.value = spatial.cutoff;
    let panner = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
    source.connect(filter); filter.connect(gain);
    if (panner) { panner.pan.value = spatial.pan; gain.connect(panner); panner.connect(masterGain); }
    else gain.connect(masterGain);
    let voice = { source, gain, filter, panner, volume, worldX, worldY, reach, loop, stopping: false };
    gain.gain.setTargetAtTime(volume * spatial.gain, audioCtx.currentTime, loop ? .15 : .008);
    _activeAudioVoices.add(voice);
    source.onended = () => {
        _activeAudioVoices.delete(voice);
        source.disconnect(); filter.disconnect(); gain.disconnect();
        if (panner) panner.disconnect();
    };
    source.start();
    return voice;
}

function _updateGeneratedAudioVoices() {
    if (!audioCtx) return;
    for (let voice of _activeAudioVoices) {
        if (voice.stopping || voice === _bgMusicNodes) continue;
        let spatial = _getAudioSpatialState(voice.worldX, voice.worldY, voice.reach);
        let time = audioCtx.currentTime;
        voice.gain.gain.setTargetAtTime(audioEnabled ? voice.volume * spatial.gain : 0, time, .075);
        voice.filter.frequency.setTargetAtTime(spatial.cutoff, time, .10);
        if (voice.panner) voice.panner.pan.setTargetAtTime(spatial.pan, time, .08);
    }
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

// A type and subtype's recipe (a pure function of them), kept: a big
// fight replays thousands of sound events a tick, each made its recipe anew
// (copies, patterns, hashes) before the caps below turned nearly all away.
// (By type, then subtype: no key string made a call, which with its
// hashing was a fifth of a zoomed-out page's main thread at 4M units.)
const _soundRecipes = new Map();
let _soundRecipeCount = 0;
function _soundRecipeKept(type, subtype) {
    let m = _soundRecipes.get(type);
    if (m === undefined) _soundRecipes.set(type, m = new Map());
    let r = m.get(subtype);
    if (r === undefined) {
        if (++_soundRecipeCount > 1024) { _soundRecipes.clear(); _soundRecipeCount = 1; _soundRecipes.set(type, m = new Map()); }
        m.set(subtype, r = _getSoundRecipe(type, subtype));
    }
    return r;
}

// Where a sound can be heard at all: within AUDIO_REACH_MAX tiles (the
// longest reach of any recipe, AUDIO_RECIPES[6] with a light unit's 1.3) of
// the point looked at, and not at all when the view is so far out that the
// zoom's distance alone is past it (_getAudioSpatialState). Worked out every
// AUDIO_LISTEN_MS: each of a big fight's thousands of sound events a tick is
// turned away by a few compares before its recipe and spatial state.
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

function playSound(type, worldX, worldY, subtype = '') {
    if (!audioCtx || !audioEnabled) return;
    // (Turned away anyway once this tick's sounds or the voices are full:
    // _canPlaySoundTypeNow, below. Checked first, without its counting.)
    if (_activeAudioVoices.size >= AUDIO_MAX_ACTIVE_VOICES) return;
    if (_audioFrameSoundTick === (Number.isFinite(gameTime) ? gameTime : 0) && _audioFrameSoundCount >= AUDIO_MAX_SOUNDS_PER_FRAME) return;
    if (!_audioMayHear(worldX, worldY)) return;
    let recipe = _soundRecipeKept(type, subtype);
    let spatial = _getAudioSpatialState(worldX, worldY, recipe[6]);
    // Cull only below -80 dB of full-scale output, after a smooth zero-slope fade.
    // Inaudible/offscreen events do not consume the audible event budget.
    if (spatial.gain * recipe[5] < .0001) return;
    if (_activeAudioVoices.size >= AUDIO_MAX_ACTIVE_VOICES || !_canPlaySoundTypeNow(type)) return;
    // (A suspended context asked to resume by a sound that plays, not by every event: a promise each.)
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    let buffer = _effectBufferNow(type, subtype, (_audioVariation++) % 3, recipe);
    _createGeneratedVoice(buffer, recipe[5], worldX, worldY, recipe[6]);
}

function _generateLaserLoopBuffer() {
    let key = 'generated_laser';
    if (_generatedAudioBuffers.has(key)) return _generatedAudioBuffers.get(key);
    // Integer cycles make a seamless, timer-free laser loop.
    let duration = 2, rate = audioCtx.sampleRate;
    let buffer = audioCtx.createBuffer(1, duration * rate, rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
        let t = i / rate, tau = 2 * Math.PI;
        data[i] = (.23 * Math.sin(tau * 110 * t) + .07 * Math.sin(tau * 165 * t)) * (.8 + .2 * Math.cos(tau * 3 * t));
    }
    _generatedAudioBuffers.set(key, buffer);
    return buffer;
}

function startLaserSound(worldX, worldY) {
    if (!audioCtx || !audioEnabled) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!_laserAudioNodes) _laserAudioNodes = _createGeneratedVoice(_generateLaserLoopBuffer(), .13, worldX, worldY, 15, true);
    _laserAudioNodes.worldX = worldX; _laserAudioNodes.worldY = worldY;
    _laserAudioActive = true;
}

function stopLaserSound() {
    _stopGeneratedVoice(_laserAudioNodes);
    _laserAudioNodes = null; _laserAudioActive = false;
}

function startBackgroundMusic() {
    if (typeof Jukebox !== 'undefined') Jukebox.start();
}

function stopBackgroundMusic() {
    if (typeof Jukebox !== 'undefined') Jukebox.stopLocal();
    _stopGeneratedVoice(_bgMusicNodes, .6);
    _bgMusicNodes = null;
}
