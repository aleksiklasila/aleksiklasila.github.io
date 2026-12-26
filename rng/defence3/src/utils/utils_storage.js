"use strict";

const LS_AUDIO_SETTINGS_KEY = 'defence3_audio_settings_v1';

function readStoredSettings(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); }
    catch { return null; }
}

// Only per-player display, audio and interaction preferences belong here.
// Match settings are read from menu controls by the explicit settings export.
function createUiSettingsSnapshot() {
    let ui = {};
    if (Number.isFinite(levelVisibilityMode)) ui.levelVisibilityMode = Math.floor(levelVisibilityMode);
    if (Number.isFinite(renderRangeMode)) ui.renderRangeMode = Math.floor(renderRangeMode);
    // (A mode saved before RENDER_RANGE_SETTINGS_VER is not restored, see
    // loadUiSettingsFromStorage; the default is All things.)
    ui.renderRangeVer = RENDER_RANGE_SETTINGS_VER;
    ui.renderRangeAllTeam = renderRangeAllTeam;
    ui.renderRangeSeeThrough = renderRangeSeeThrough;
    if (typeof audioEnabled === 'boolean') ui.audioEnabled = !!audioEnabled;
    if (Number.isFinite(audioVolume)) ui.audioVolume = Math.max(0, Math.min(1, Number(audioVolume)));
    if (Number.isFinite(audioBackgroundVolume)) ui.audioBackgroundVolume = Math.max(0, Math.min(1, Number(audioBackgroundVolume)));
    if (typeof showGoldMineAmountText === 'boolean') ui.showGoldMineAmountText = !!showGoldMineAmountText;
    if (typeof rallyLineType !== 'undefined') ui.rallyLineType = rallyLineType;
    if (typeof rallyLineScope !== 'undefined') ui.rallyLineScope = rallyLineScope;
    if (typeof selectionOutlineType !== 'undefined') ui.selectionOutlineType = selectionOutlineType;
    if (typeof selectionOutlineSeeThrough === 'boolean') ui.selectionOutlineSeeThrough = selectionOutlineSeeThrough;
    if (typeof selectionOutlineScope !== 'undefined') ui.selectionOutlineScope = selectionOutlineScope;
    if (Number.isFinite(buildPlacementMode)) ui.buildPlacementMode = Math.floor(buildPlacementMode);
    if (typeof graphicsOptions === 'object' && graphicsOptions) ui.graphicsOptions = { ...graphicsOptions };
    if (typeof fpsTargetByDisplay === 'object' && fpsTargetByDisplay) ui.fpsTargetByDisplay = { ...fpsTargetByDisplay };
    if (typeof cameraSlideEnabled === 'boolean') ui.cameraSlideEnabled = cameraSlideEnabled;
    if (typeof cameraPanSpeedMultiplier === 'number') ui.cameraPanSpeedMultiplier = cameraPanSpeedMultiplier;
    if (typeof displayBrightness === 'number') ui.displayBrightness = displayBrightness;
    if (typeof uiZoom === 'number') ui.uiZoom = uiZoom;
    if (typeof renderMaxHeight === 'number') ui.renderMaxHeight = renderMaxHeight;
    if (typeof cursorSize === 'number') ui.cursorSize = cursorSize;
    if (typeof pixelSnapCamera === 'boolean') ui.pixelSnapCamera = pixelSnapCamera;
    // (The arena's set beside the other: whichever is in use now.)
    { const now = overlaySettingsNow(), other = _overlaySets.other; if (_overlaySets.arena) { if (other) for (const k in now) if (other[k] !== undefined) ui[k] = other[k]; ui.arenaOverlays = now; } else if (other) ui.arenaOverlays = Object.fromEntries(Object.keys(now).map(k => [k, other[k]])); }
    return ui;
}

function saveUiSettingsToStorage() {
    try {
        // Build payload defensively so one missing setting does not block all persistence.
        const ui = createUiSettingsSnapshot();
        localStorage.setItem(LS_UI_SETTINGS_KEY, JSON.stringify(ui));

        // Keep audio in its own key as a robust fallback for older/corrupt UI blobs.
        localStorage.setItem(LS_AUDIO_SETTINGS_KEY, JSON.stringify({
            audioEnabled: (typeof audioEnabled === 'boolean') ? !!audioEnabled : true,
            audioVolume: Number.isFinite(audioVolume) ? Math.max(0, Math.min(1, Number(audioVolume))) : 1,
            audioBackgroundVolume: Number.isFinite(audioBackgroundVolume) ? Math.max(0, Math.min(1, Number(audioBackgroundVolume))) : 0.1
        }));
    } catch { }
}

// (Bumped when the range overlay's default changes: older saved modes are
// dropped once, a choice made since is kept.)
const RENDER_RANGE_SETTINGS_VER = 2;
// ---- the overlays and lines (Settings > Rendering): a set for the arena, one for all else ----
// What is there to look at in the arena are the armies: there only the selection is outlined at first. The settings
// window changes the set in use (overlaySettingsUse, at every match's start and back in the menu).
// (Made when asked for: data_state.js, whose names these are, loads after this.)
const arenaOverlays = () => ({ renderRangeVer: RENDER_RANGE_SETTINGS_VER, levelVisibilityMode: 2, renderRangeMode: RENDER_RANGE_NONE, renderRangeAllTeam: true, renderRangeSeeThrough: false, showGoldMineAmountText: false,
    rallyLineType: OVERLAY_LINE_DOTTED, rallyLineScope: OVERLAY_SCOPE_NONE, selectionOutlineType: OVERLAY_LINE_SOLID, selectionOutlineSeeThrough: false, selectionOutlineScope: OVERLAY_SCOPE_BUILDINGS_UNITS });
const _overlaySets = { arena: false, other: null }; // (Whether the arena's is in use; the other set.)
function overlaySettingsNow() {
    return { levelVisibilityMode, renderRangeMode, renderRangeVer: RENDER_RANGE_SETTINGS_VER, renderRangeAllTeam, renderRangeSeeThrough, showGoldMineAmountText, rallyLineType, rallyLineScope, selectionOutlineType, selectionOutlineSeeThrough, selectionOutlineScope };
}
function _overlaySettingsTake(s) {
    if (Number.isFinite(s.levelVisibilityMode)) {
        levelVisibilityMode = Math.max(0, Math.min(2, Math.floor(s.levelVisibilityMode)));
    }
    if (Number.isFinite(s.renderRangeMode) && s.renderRangeVer === RENDER_RANGE_SETTINGS_VER) {
        renderRangeMode = Math.max(0, Math.min(5, Math.floor(s.renderRangeMode)));
    }
    if (typeof s.renderRangeAllTeam === 'boolean') renderRangeAllTeam = s.renderRangeAllTeam;
    if (typeof s.renderRangeSeeThrough === 'boolean') renderRangeSeeThrough = s.renderRangeSeeThrough;
    if (typeof s.showGoldMineAmountText === 'boolean') {
        showGoldMineAmountText = s.showGoldMineAmountText;
    }
    if (s.rallyLineType === OVERLAY_LINE_SOLID || s.rallyLineType === OVERLAY_LINE_DOTTED) {
        rallyLineType = s.rallyLineType;
    }
    if (s.rallyLineScope === OVERLAY_SCOPE_BUILDINGS || s.rallyLineScope === OVERLAY_SCOPE_BUILDINGS_UNITS || s.rallyLineScope === OVERLAY_SCOPE_NONE) {
        rallyLineScope = s.rallyLineScope;
    }
    if (s.selectionOutlineType === OVERLAY_LINE_SOLID || s.selectionOutlineType === OVERLAY_LINE_DOTTED) {
        selectionOutlineType = s.selectionOutlineType;
    }
    if (typeof s.selectionOutlineSeeThrough === 'boolean') selectionOutlineSeeThrough = s.selectionOutlineSeeThrough;
    if (s.selectionOutlineScope === OVERLAY_SCOPE_UNITS || s.selectionOutlineScope === OVERLAY_SCOPE_BUILDINGS_UNITS || s.selectionOutlineScope === OVERLAY_SCOPE_NONE) {
        selectionOutlineScope = s.selectionOutlineScope;
    } else if (s.selectionOutlineScope === OVERLAY_SCOPE_BUILDINGS) {
        selectionOutlineScope = OVERLAY_SCOPE_BUILDINGS_UNITS;
    }
}
function overlaySettingsUse(arena) {
    if (_overlaySets.arena === arena) return;
    const was = overlaySettingsNow();
    _overlaySettingsTake({ ...(arena ? arenaOverlays() : {}), ...(_overlaySets.other || {}) });
    _overlaySets.other = was; _overlaySets.arena = arena;
    // (Armies of the same unit: told apart by their teams' colours. The view's own way comes back after.)
    if (arena ? !renderTeamColorsOnly : _overlaySets.colored && renderTeamColorsOnly) toggleRenderTeamColors(), _overlaySets.colored = arena;
    else _overlaySets.colored = false;
    // (The settings window shows the one in use.)
    for (const [id, v] of [['btn-level-visibility', levelVisibilityMode], ['btn-render-range', renderRangeMode], ['setting-range-team', renderRangeAllTeam ? 'team' : 'selected'], ['setting-range-through', renderRangeSeeThrough], ['setting-gold-mine-text', showGoldMineAmountText],
        ['setting-rally-line-type', rallyLineType], ['setting-show-rally-lines', rallyLineScope], ['setting-show-selection-outlines', selectionOutlineScope], ['setting-selection-outline-type', selectionOutlineType], ['setting-selection-outline-see-through', selectionOutlineSeeThrough]]) {
        const el = document.getElementById(id);
        if (el) if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v);
    }
}

function loadUiSettingsFromStorage() {
    try {
        let s = readStoredSettings(LS_UI_SETTINGS_KEY);
        if (s && typeof s === 'object') {
                const arena = _overlaySets.arena, sets = [s, s.arenaOverlays && typeof s.arenaOverlays === 'object' ? { ...arenaOverlays(), ...s.arenaOverlays } : arenaOverlays()];
                _overlaySettingsTake(sets[arena ? 1 : 0]); _overlaySets.other = sets[arena ? 0 : 1];
                if (typeof s.audioEnabled === 'boolean') {
                    audioEnabled = s.audioEnabled;
                }
                if (Number.isFinite(s.audioVolume)) {
                    audioVolume = Math.max(0, Math.min(1, Number(s.audioVolume)));
                }
                if (Number.isFinite(s.audioBackgroundVolume)) {
                    audioBackgroundVolume = Math.max(0, Math.min(1, Number(s.audioBackgroundVolume)));
                }
                if (Number.isFinite(s.buildPlacementMode)) {
                    buildPlacementMode = Math.max(0, Math.min(2, Math.floor(s.buildPlacementMode)));
                }
                if (s.graphicsOptions && typeof normalizeGraphicsOptions === 'function') {
                    graphicsOptions = normalizeGraphicsOptions(s.graphicsOptions);
                }
                if (typeof s.cameraSlideEnabled === 'boolean') cameraSlideEnabled = s.cameraSlideEnabled;
                if (Number.isFinite(s.displayBrightness) && typeof displayBrightness === 'number') displayBrightness = Math.max(-1, Math.min(1, Math.round(s.displayBrightness * 20) / 20));
                if (Number.isFinite(s.uiZoom) && typeof uiZoom === 'number') uiZoom = Math.max(0.5, Math.min(1.5, Math.round(s.uiZoom * 20) / 20));
                if (Number.isFinite(s.cameraPanSpeedMultiplier)) cameraPanSpeedMultiplier = Math.max(0.1, Math.min(1, Math.round(s.cameraPanSpeedMultiplier * 10) / 10));
                if (s.renderMaxHeight !== undefined && typeof normalizeRenderMaxHeight === 'function') renderMaxHeight = normalizeRenderMaxHeight(s.renderMaxHeight);
                if ([0, 32, 48, 64].includes(s.cursorSize) && typeof cursorSize === 'number') cursorSize = s.cursorSize;
                if (typeof s.pixelSnapCamera === 'boolean' && typeof pixelSnapCamera === 'boolean') pixelSnapCamera = s.pixelSnapCamera;
                if (s.fpsTargetByDisplay && typeof s.fpsTargetByDisplay === 'object') {
                    fpsTargetByDisplay = {};
                    for (let key in s.fpsTargetByDisplay) {
                        let v = normalizeFpsTargetSetting(s.fpsTargetByDisplay[key]);
                        if (v !== 'auto') fpsTargetByDisplay[key] = v;
                    }
                }
        }

        // Recover each audio field independently from the dedicated key.
        let a = readStoredSettings(LS_AUDIO_SETTINGS_KEY);
        if (a && typeof a === 'object') {
            if (typeof s?.audioEnabled !== 'boolean' && typeof a.audioEnabled === 'boolean') audioEnabled = a.audioEnabled;
            if (!Number.isFinite(s?.audioVolume) && Number.isFinite(a.audioVolume)) audioVolume = Math.max(0, Math.min(1, Number(a.audioVolume)));
            if (!Number.isFinite(s?.audioBackgroundVolume) && Number.isFinite(a.audioBackgroundVolume)) audioBackgroundVolume = Math.max(0, Math.min(1, Number(a.audioBackgroundVolume)));
        }

        if (typeof applyAudioSettings === 'function') applyAudioSettings();
    } catch { }
}
