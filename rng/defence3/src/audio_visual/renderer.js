// (Contexts without data_static.js, the unit tests': one base tick a step.)
if (typeof simDk === 'undefined') {
    globalThis.simDk = 1;
    globalThis.simStepCrosses = (phase, period) => !(period > 1) || ((((globalThis.gameTime | 0) + phase) % period) + period) % period < globalThis.simDk;
    globalThis.simStepPhases = period => [(((globalThis.gameTime | 0) % period) + period) % period];
}
let canvas, ctx, bgCanvas, bgCtx, overlayCanvas, overlayCtx, minimapCanvas, minimapCtx;
let renderDimensionMode = '2d';
// 2.5D / 3.5D: the 2D / 3D views drawing units and structures in their
// owners' colours only, at every distance (readable fights).
let renderTeamColorsOnly = false;
let renderer3dInstance = null;
let renderer3dHost = null;
let renderer3dBackgroundVersion; perMatch(() => { renderer3dBackgroundVersion = 0; });
let renderer3dRotateDrag; perMatch(() => { renderer3dRotateDrag = null; });
const renderer3dTopTextureCache = new Map();
let renderer3dOverlapFadeState; perMatch(() => { renderer3dOverlapFadeState = new Map(); });
const RENDERER3D_OVERLAP_FADE_DURATION_MS = 500;
// A structure under a unit keeps this share of its height (so its roof and 2D
// panel still read the same), within world-unit bounds that keep the unit on
// top visible.
const RENDERER3D_OVERLAP_HEIGHT_FRACTION = 0.25;
const RENDERER3D_OVERLAP_MIN_HEIGHT = 0.05;
const RENDERER3D_OVERLAP_MAX_HEIGHT = 0.14;
const DRAW_Z_BACKGROUND = 500;
const DRAW_Z_STRUCTURES = 400;
const DRAW_Z_UNITS = 300;
const DRAW_Z_PARTICLES = 200;
const DRAW_Z_OVERLAY = 100;
let renderer3dLayerCanvases; perMatch(() => { renderer3dLayerCanvases = new Map(); });
let renderer3dLayerContexts; perMatch(() => { renderer3dLayerContexts = new Map(); });
let renderer3dLayerStats; perMatch(() => { renderer3dLayerStats = new Map(); });
let visibilityGridRawByPlayerCache; perMatch(() => { visibilityGridRawByPlayerCache = new Map(); });
let visibilityCacheTick; perMatch(() => { visibilityCacheTick = -1; });
// Gameplay visibility is recomputed every VISIBILITY_TICK_INTERVAL ticks per
// player, players on alternating ticks, and reused in between (targeting sees
// the world at most a tick late). All peers reuse identically; caches are
// dropped together at resyncs (snapFlushHistoryCaches).
const VISIBILITY_TICK_INTERVAL = 2;
let visibilityGridStampByPlayer; perMatch(() => { visibilityGridStampByPlayer = new Map(); });

function clearGameplayVisibilityCache() {
    visibilityGridRawByPlayerCache.clear();
    visibilityGridStampByPlayer.clear();
    visibilityCacheTick = -1;
    resetVisibilityCoverage();
}
let visibilityGridPoolByPlayer; perMatch(() => { visibilityGridPoolByPlayer = new Map(); });
const VISIBILITY_LIGHT_NORMALIZATION_RANGE = 6;
const VISIBILITY_LIGHT_MAX_CHANGE_PER_SECOND = VISIBILITY_LIGHT_NORMALIZATION_RANGE;
const VISIBILITY_FADE_MAX_CHANGE_PER_SECOND = VISIBILITY_LIGHT_NORMALIZATION_RANGE * 0.5;
const DEFAULT_SHADOW_DIR_X = -0.42;
const DEFAULT_SHADOW_DIR_Y = 0.31;
let _backgroundTickInterval = null;
let _hiddenLastTickTime = 0;
let _hiddenTickAccumulator = 0;
let _buildMenuRefreshCounter; perMatch(() => { _buildMenuRefreshCounter = 0; });

// The info panel refreshes every INFO_PANEL_REFRESH_MS, stretched for large
// selections so that refreshing takes at most ~5% of the time (the markup of
// hundreds of selected things costs tens of milliseconds to rebuild).
const INFO_PANEL_REFRESH_MS = 250;
const INFO_PANEL_REFRESH_MAX_MS = 1500;
let _infoPanelNextRefreshAt; perMatch(() => { _infoPanelNextRefreshAt = 0; });
let _infoPanelRefreshCostMs; perMatch(() => { _infoPanelRefreshCostMs = 0; });

// Commands take effect on a later tick, so refreshing the panel as they are
// issued shows nothing new yet costs a full refresh on the input frame. Pull
// the periodic refresh forward to just after that tick instead.
function requestInfoPanelRefresh(delayMs = TICK_MS * 1.5) {
    // (A panel that takes long to make, a big selection's: on its own
    // schedule, not forced by every command: a click's frame stays short.)
    if (_infoPanelRefreshCostMs > 8) delayMs = Math.max(delayMs, 1000);
    _infoPanelNextRefreshAt = Math.min(_infoPanelNextRefreshAt, performance.now() + delayMs);
}

// Refresh after the next rendered frame, which itself stays free of it (see
// the box-selection mouseup: that frame shows the new selection at once).
// A panel that takes long to make (a big selection's: tens of ms) waits
// INFO_PANEL_SETTLE_MS after the last selection instead: boxes drawn in
// quick succession make it once, when they stop, not a long frame each.
const INFO_PANEL_SETTLE_MS = 160, INFO_PANEL_SETTLE_COST_MS = 10;
let _infoPanelRefreshAfterFrames, _infoPanelSettleUntil; perMatch(() => { _infoPanelRefreshAfterFrames = 0; _infoPanelSettleUntil = 0; });
function requestInfoPanelRefreshAfterFrame() {
    _infoPanelRefreshAfterFrames = 2;
    _infoPanelSettleUntil = _infoPanelRefreshCostMs > INFO_PANEL_SETTLE_COST_MS ? performance.now() + INFO_PANEL_SETTLE_MS : 0;
}

function _refreshInfoPanelPeriodic(now) {
    // (A share of every frame: the panel's data for its next refresh.)
    if (typeof infoPanelBackgroundStep === 'function') infoPanelBackgroundStep();
    if (_infoPanelRefreshAfterFrames > 0) {
        if (_infoPanelRefreshAfterFrames > 1) { _infoPanelRefreshAfterFrames--; return; }
        if (performance.now() < _infoPanelSettleUntil) return;
        _infoPanelRefreshAfterFrames = 0;
        _infoPanelNextRefreshAt = 0;
    }
    // (Sections left by a refresh elsewhere, a click's: made from this frame.)
    if (typeof _infoPanelPendingSections !== 'undefined' && _infoPanelPendingSections > 0) _infoPanelNextRefreshAt = 0;
    if (now < _infoPanelNextRefreshAt) return false;
    let started = performance.now();
    updateInfoPanel();
    let cost = performance.now() - started;
    // (Sections still to make: the next frame's refresh makes more.)
    if (typeof _infoPanelPendingSections !== 'undefined' && _infoPanelPendingSections > 0) { _infoPanelNextRefreshAt = 0; return true; }
    // Smoothed, so one slow refresh (a garbage collection) does not stall it.
    _infoPanelRefreshCostMs += (cost - _infoPanelRefreshCostMs) * 0.3;
    _infoPanelNextRefreshAt = now + Math.min(INFO_PANEL_REFRESH_MAX_MS, Math.max(INFO_PANEL_REFRESH_MS, _infoPanelRefreshCostMs * 20));
    return true;
}
let _minimapRefreshCounter; perMatch(() => { _minimapRefreshCounter = 10; });
let _backgroundCacheRefreshCounter; perMatch(() => { _backgroundCacheRefreshCounter = 20; });
let _fpsFrameCount = 0, _fpsLastTime = performance.now(), _fpsDisplay = 0;
let _tpsTickCount = 0, _tpsLastTime = performance.now(), _tpsDisplay = 0;
let _litTintCache; perMatch(() => { _litTintCache = new Map(); });

// An owner's colour as [r, g, b] in 0..1 (2.5D sprite tints), cached by colour.
let _ownerRgbCache; perMatch(() => { _ownerRgbCache = new Map(); });
function _ownerRgb01(owner) {
    const hex = get3DRenderOwnerColor(owner);
    let v = _ownerRgbCache.get(hex);
    if (!v) {
        const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
        let h = m ? m[1] : 'c8ced8';
        if (h.length === 3) h = h.replace(/./g, c => c + c);
        v = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
        _ownerRgbCache.set(hex, v);
    }
    return v;
}
function get3DRenderOwnerColor(owner) {
    if (owner === undefined || owner === null || owner < 0) return '#c8ced8';
    let pid = Math.floor(Number(owner));
    if (typeof getTeamDisplayColor === 'function') return getTeamDisplayColor(pid);
    if (typeof teamColorById !== 'undefined' && teamColorById[pid]) return teamColorById[pid];
    return (typeof PLAYER_COLORS !== 'undefined' && PLAYER_COLORS[pid]) || '#c8ced8';
}

const DAMAGE_FLASH_TICKS = 10;

const _parsedHexColors = new Map();
function _parseHexColor(color) {
    if (_parsedHexColors.has(color)) return _parsedHexColors.get(color);
    let normalized = String(color || '').trim();
    let match = normalized.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return null;
    let hex = match[1];
    if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
    let rgb = {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16)
    };
    if (_parsedHexColors.size >= 2048) _parsedHexColors.clear();
    _parsedHexColors.set(color, rgb);
    return rgb;
}

function _rgbToHex(rgb) {
    if (!rgb) return '#ffffff';
    let toHex = (value) => Math.max(0, Math.min(255, Math.round(value || 0))).toString(16).padStart(2, '0');
    return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

function _mixHexColors(colorA, colorB, mix) {
    let a = _parseHexColor(colorA) || { r: 200, g: 206, b: 216 };
    let b = _parseHexColor(colorB) || { r: 255, g: 255, b: 255 };
    let t = Math.max(0, Math.min(1, Number(mix) || 0));
    return _rgbToHex({
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t
    });
}

function _hexToRgba(color, alpha = 1) {
    let rgb = _parseHexColor(color) || { r: 255, g: 255, b: 255 };
    return `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.max(0, Math.min(1, Number(alpha) || 0))})`;
}

function _getCachedLitTint(baseTint, lightLevel) {
    let tint = String(baseTint || '#c8ced8');
    let bucket = Math.max(0, Math.min(24, Math.round(Math.max(0, Math.min(1, Number(lightLevel) || 0)) * 24)));
    if (bucket >= 24) return tint;
    // Per tint, one slot per light bucket: no string key per lookup.
    let buckets = _litTintCache.get(tint);
    if (!buckets) {
        if (_litTintCache.size > 512) _litTintCache.clear();
        _litTintCache.set(tint, buckets = new Array(24).fill(null));
    }
    let cached = buckets[bucket];
    if (cached) return cached;
    let rgb = _parseHexColor(tint);
    if (!rgb) return tint;
    let lightMul = 0.28 + (bucket / 24) * 0.72;
    let lit = _rgbToHex({ r: rgb.r * lightMul, g: rgb.g * lightMul, b: rgb.b * lightMul });
    buckets[bucket] = lit;
    return lit;
}

let _damageFlashBase; perMatch(() => { _damageFlashBase = []; });
let _damageFlashComplement; perMatch(() => { _damageFlashComplement = []; });
function _damageFlashInvert(base) {
    let rgb = _parseHexColor(base);
    if (!rgb) return '#ffffff';
    return _rgbToHex({ r: 255 - rgb.r, g: 255 - rgb.g, b: 255 - rgb.b });
}
function damageFlashReserve(playerCount) {
    _damageFlashBase.length = _damageFlashComplement.length = playerCount + 1;
    for (let i = 0; i <= playerCount; i++) {
        const base = get3DRenderOwnerColor(i - 1);
        _damageFlashBase[i] = base;
        _damageFlashComplement[i] = _damageFlashInvert(base);
    }
}
function getDamageFlashColor(target, sourceOwner = null) {
    if (Number.isFinite(sourceOwner) && sourceOwner >= 0 && typeof getTeamDisplayColor === 'function') {
        return getTeamDisplayColor(Math.floor(sourceOwner));
    }
    const owner = target && target.owner;
    const base = get3DRenderOwnerColor(owner);
    const i = owner == null || owner < 0 ? 0 : Math.floor(Number(owner)) + 1;
    if (!(i >= 0 && i < _damageFlashBase.length)) return _damageFlashInvert(base);
    if (_damageFlashBase[i] !== base) {
        _damageFlashBase[i] = base;
        _damageFlashComplement[i] = _damageFlashInvert(base);
    }
    return _damageFlashComplement[i];
}

function recordDamageVisual(target, amount, sourceOwner = null) {
    if (!target || !SIM_DAMAGE_FLASH) return;
    // (A building's or floor item's energy may have run out: see gameTick.)
    let dmg = Math.max(0, Number(amount) || 0);
    if (dmg <= 0.01) return;
    let maxEnergy = Math.max(1, Number(target.maxEnergy) || Number(target.preComputed && target.preComputed.maxEnergy) || 0);
    let scaledStrength = Math.min(1, 0.28 + (dmg / maxEnergy) * 3.5);
    target._damageFlashStart = gameTime;
    target._damageFlashUntil = Math.max(Number(target._damageFlashUntil) || 0, gameTime + DAMAGE_FLASH_TICKS);
    target._damageFlashStrength = Math.max(Number(target._damageFlashStrength) || 0, scaledStrength);
    target._damageFlashColor = getDamageFlashColor(target, sourceOwner);
    // Units flashing now take the per-object path (see UNIT RENDER SLOTS).
    if (target.unitType && target.id !== undefined) renderer3dFlashUntil.set(target.id, target._damageFlashUntil);
}
let renderer3dFlashUntil; perMatch(() => { renderer3dFlashUntil = new Map(); });

function getDamageFlashState(target) {
    if (!target) return null;
    let until = Number(target._damageFlashUntil) || 0;
    let strength = Number(target._damageFlashStrength) || 0;
    if (until <= 0 || strength <= 0) return null;
    let now = gameTime + tickAlpha;
    if (now >= until) return null;
    let remaining = Math.max(0, until - now);
    let fade = Math.max(0, Math.min(1, remaining / DAMAGE_FLASH_TICKS));
    let eased = Math.pow(fade, 0.65);
    return {
        color: target._damageFlashColor || getDamageFlashColor(target),
        alpha: Math.max(0, Math.min(0.85, strength * eased * 0.7)),
        tintMix: Math.max(0, Math.min(0.8, strength * eased))
    };
}

function get3DDamageFlashTint(target, baseColor) {
    let flash = getDamageFlashState(target);
    if (!flash) return baseColor;
    return _mixHexColors(baseColor, flash.color, flash.tintMix);
}

const RENDERER3D_TOP_TEXTURE_SIZE = 96;

function quantize3DStatusRatio(value, steps = 10) {
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(steps, Math.round(value * steps)));
}

function draw3DTopTextureBar(g, x, y, width, height, pct, bgColor, fillColor) {
    if (!g || width <= 0 || height <= 0) return;
    let clamped = Math.max(0, Math.min(1, Number(pct) || 0));
    g.fillStyle = bgColor || '#333';
    g.fillRect(x, y, width, height);
    g.fillStyle = fillColor || '#0f0';
    g.fillRect(x, y, Math.max(1, Math.round(width * clamped)), height);
}

function draw3DTopTextureStatus(g, status) {
    if (!g || !status) return;
    let size = g.canvas && g.canvas.width ? g.canvas.width : RENDERER3D_TOP_TEXTURE_SIZE;
    let bars = Array.isArray(status.bars) ? status.bars.slice(0, 3) : [];
    let inset = Math.max(6, Math.round(size * 0.08));
    let barWidth = size - inset * 2;
    let barHeight = Math.max(4, Math.round(size * 0.06));
    let barGap = Math.max(2, Math.round(size * 0.025));
    let currentY = size - inset - barHeight;
    for (let i = bars.length - 1; i >= 0; i--) {
        let bar = bars[i];
        draw3DTopTextureBar(g, inset, currentY, barWidth, barHeight, bar.pct, bar.bgColor, bar.fillColor);
        currentY -= barHeight + barGap;
    }
    if (status.label) {
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.lineJoin = 'round';
        g.lineWidth = Math.max(2, Math.round(size * 0.035));
        g.strokeStyle = status.strokeColor || 'rgba(0,0,0,0.95)';
        g.fillStyle = status.color || '#ddd';
        g.font = `700 ${Math.max(10, Math.round(size * 0.18))}px Segoe UI, Arial, sans-serif`;
        g.strokeText(String(status.label), size * 0.5, inset - 1);
        g.fillText(String(status.label), size * 0.5, inset - 1);
    }
}

function build3DStatusTextureOptions(label, bars) {
    let normalizedBars = [];
    let keyParts = [];
    for (let bar of bars || []) {
        if (!bar || !Number.isFinite(bar.pct) || bar.pct <= 0) continue;
        let pct = Math.max(0, Math.min(1, Number(bar.pct) || 0));
        let bucket = quantize3DStatusRatio(pct, 12);
        let entry = {
            pct,
            bgColor: bar.bgColor || '#333',
            fillColor: bar.fillColor || '#0f0'
        };
        normalizedBars.push(entry);
        keyParts.push(`${entry.bgColor}:${entry.fillColor}:${bucket}`);
    }
    let normalizedLabel = label ? String(label) : '';
    if (normalizedLabel) keyParts.unshift(`label:${normalizedLabel}`);
    return {
        label: normalizedLabel,
        bars: normalizedBars,
        keySuffix: keyParts.join('|')
    };
}

function get3DBuildingTextureStatus(entity, extraBars = []) {
    let bars = [];
    let maxEnergy = Number(entity && entity.maxEnergy) || 0;
    let energy = Math.max(0, Math.min(Number(entity && entity.energy) || 0, maxEnergy));
    let isProgress = !!(entity && (entity.underConstruction || entity.isUpgrading));

    // Don't show upgrading progress if at max level
    if (isProgress && entity) {
        let baseLevel = getThingBaseLevel(entity);
        let maxLevel = getThingResearchedMaxLevel(entity);
        if (baseLevel >= maxLevel) {
            isProgress = false;
        }
    }

    let manualStacks = Number(entity && entity.manualStacks);
    let stackedStacks = Number(entity && entity.stacks);
    let hasStackQueue = (Number.isFinite(manualStacks) && Number.isFinite(stackedStacks))
        ? (manualStacks > stackedStacks)
        : (!!entity && getThingManualStacks(entity) > getThingStackedStacks(entity));

    // Don't show stacking progress if next stack would exceed max level
    if (hasStackQueue && entity) {
        let nextStackLevel = stackCountToLevel(getThingStackedStacks(entity) + 1);
        let maxLevel = getThingResearchedMaxLevel(entity);
        if (nextStackLevel > maxLevel) {
            hasStackQueue = false;
        }
    }

    if (hasStackQueue) {
        bars.push({ pct: getThingStackingProgressRatio(entity), bgColor: '#11291c', fillColor: '#2fd27f' });
    }
    if (maxEnergy > 0 && (isProgress || hasStackQueue || energy < maxEnergy)) {
        bars.push({ pct: maxEnergy > 0 ? energy / maxEnergy : 0, bgColor: isProgress ? '#333' : '#600', fillColor: isProgress ? '#fa0' : '#0f0' });
    }
    for (let bar of extraBars) bars.push(bar);
    return build3DStatusTextureOptions(entity && entity.textCanvas && shouldShowBuildingLevels(entity) ? getLevelLabelText(entity) : '', bars);
}

// A building site is drawn as the building itself (level 0), every level
// of detail alike; a hammer over it says it is being built (renderer3d
// drawSiteMarks). (It was faded and lifted, with a see-through pass and
// look of its own per level of detail.) CONSTRUCTION_ALPHA: the order's
// ghost on the overlay before the site exists (drawPendingBuildGhosts).
const CONSTRUCTION_ALPHA = 0.65;
function get3DConstructionAlpha(entity) { return 1; }
function get3DConstructionLift(entity) { return 0; }

function get3DUnitStatusGlyph(unit) {
    if (!unit) return null;
    let energyBlocked = Number.isFinite(unit._energyBlockedUntil) && gameTime < unit._energyBlockedUntil;
    if (unit.workerType === 'astar_collector') {
        return { symbol: unit.carryingValue > 0 ? '★' : '☆', color: unit.carryingValue > 0 ? '#ddd' : '#888' };
    }
    if (unit.carryingValue > 0) {
        return { symbol: '⚡', color: '#fd0' };
    }
    if (unit.workerType === 'builder' && unit.workerState) {
        if (unit.workerState === 'RETURNING_FOR_GOLD') return { symbol: '⚡', color: energyBlocked ? '#f55' : '#fd0' };
        if (unit.workerState === 'MOVING_TO_BUILD' || unit.workerState === 'BUILDING_IN_PLACE') return { symbol: '🔨', color: '#fa0' };
    }
    if (unit.workerType === 'healer' && unit.workerState) {
        if (unit.workerState === 'RETURNING_FOR_GOLD') return { symbol: '⚡', color: energyBlocked ? '#f55' : '#fd0' };
        if (unit.workerState === 'MOVING_TO_HEAL' || unit.workerState === 'HEALING') return { symbol: '+', color: '#fff' };
    }
    if (unit.workerType === 'researcher' && unit.workerState) {
        if (unit.workerState === 'RETURNING_FOR_GOLD' || !unit.researcherHasMaterial) return { symbol: '⚡', color: energyBlocked ? '#f55' : '#fd0' };
        if (unit.workerState === 'MOVING_TO_RESEARCH' || unit.workerState === 'RESEARCHING') return { symbol: 'R', color: '#7bf' };
    }
    return null;
}

function get3DUnitTextureStatus(unit) {
    let bars = [];
    let maxEnergy = Number(unit && unit.preComputed && unit.preComputed.maxEnergy);
    if (unit && unit.energy < maxEnergy) {
        bars.push({ pct: Math.max(0, unit.energy / Math.max(1, maxEnergy)), bgColor: '#600', fillColor: '#0f0' });
    }
    let status = build3DStatusTextureOptions(shouldShowUnitLevels(unit) ? getUnitLevelLabelText(unit) : '', bars);
    let glyph = get3DUnitStatusGlyph(unit);
    if (glyph) {
        status.glyphSymbol = glyph.symbol;
        status.glyphColor = glyph.color;
        status.keySuffix = status.keySuffix ? `${status.keySuffix}|glyph:${glyph.symbol}:${glyph.color}` : `glyph:${glyph.symbol}:${glyph.color}`;
    }
    return status;
}

// (A top texture is a pooled panel canvas kept in the panels' cache, by 'top:' + its key: evicted unused, pinned
// with the layers that hold it, as the exact panels. Each its own canvas made at its first use and kept forever
// before: ~100 made at a zoom in from far (a new GPU image each), 368 after a few minutes and growing.)
function get3DTopTextureCanvas(key, drawFn) {
    const sig = 'top:' + key;
    let cached = getCached3DExact2DTexture(sig);
    if (cached) return cached;
    let canvas = renderer3dPanelPool.pop();
    if (canvas) canvas._keep = false;
    if (!canvas) canvas = _new3DPanelCanvas();
    if (!canvas) return null;
    let g = canvas._panelCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, RENDERER3D_TOP_TEXTURE_SIZE, RENDERER3D_TOP_TEXTURE_SIZE);
    g.imageSmoothingEnabled = false;
    g.save();
    drawFn(g, canvas);
    g.restore();
    canvas._renderer3DExactKey = sig;
    canvas._flatTextureKey = undefined;
    canvas._textureVersion = ++renderer3dPanelSerial;
    canvas._flatWorldSize = undefined;
    canvas._flatOffsetZ = undefined;
    canvas._lodPixels = undefined;
    cache3DExact2DTexture(sig, canvas);
    return canvas;
}

let renderer3dExact2DTextureCache; perMatch(() => { renderer3dExact2DTextureCache = new Map(); });
// (Exact panels and top textures: renderer3d.js FLAT_ATLAS_LAYERS has a layer for each of these and the pool's.)
const RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX = 1536;
let renderer3dExactTextureFrame; perMatch(() => { renderer3dExactTextureFrame = 0; });
// (Panels drawn a frame, buildings' and units' apart: each new one is also ~1.3 ms of the GPU process (its raster, the
// upload, its mips and seven level copies into the sprite array), which the 2 ms of this thread does not see: at 12 +
// 12 a zoom in from far had ~100 ms frames. Stand-ins meanwhile: renderer3dExactTextureFallback.)
const RENDERER3D_EXACT_BUILDS_PER_FRAME = 6;
let renderer3dExactTextureBuildsRemaining; perMatch(() => { renderer3dExactTextureBuildsRemaining = RENDERER3D_EXACT_BUILDS_PER_FRAME; });
let renderer3dExactTextureTimeRemaining; perMatch(() => { renderer3dExactTextureTimeRemaining = 2; });
let renderer3dExactUnitTextureBuildsRemaining; perMatch(() => { renderer3dExactUnitTextureBuildsRemaining = RENDERER3D_EXACT_BUILDS_PER_FRAME; });
let renderer3dExactUnitTextureTimeRemaining; perMatch(() => { renderer3dExactUnitTextureTimeRemaining = 2; });

// Evicted panel canvases are redrawn for new signatures: creating a canvas
// and its context cost several times the drawing. Every drawing gets a new
// _textureVersion, so holders of a recycled canvas (GPU caches, cached
// scene objects) see that it changed. Holders that keep a panel across
// frames without looking it up mark it used (_touch3DPanel).
let renderer3dPanelPool; perMatch(() => { renderer3dPanelPool = []; });
const RENDERER3D_PANEL_POOL_MAX = 256;
let renderer3dPanelSerial; perMatch(() => { renderer3dPanelSerial = 0; });
// The panel canvases made while the match loads (prewarm3DPanelPool): as many as can be alive (the cache and the
// pool), each with its GPU image made then (renderer3d.js FlatSpriteAtlas.warmPanels). Made in play, a zoom in from
// far made ~400 at once: a new GPU image each (~1 ms of the GPU process), 110-310 ms frames for about a second. An
// evicted panel always goes back to the pool (none dropped): the same canvases all match.
const RENDERER3D_PANEL_COUNT = RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX + RENDERER3D_PANEL_POOL_MAX;
let renderer3dPanelsMade; perMatch(() => { renderer3dPanelsMade = 0; });
function _new3DPanelCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = RENDERER3D_TOP_TEXTURE_SIZE;
    canvas.height = RENDERER3D_TOP_TEXTURE_SIZE;
    canvas._panelCtx = canvas.getContext('2d');
    if (!canvas._panelCtx) return null;
    renderer3dPanelsMade++;
    return canvas;
}
function prewarm3DPanelPool(renderer3d) {
    const made = [];
    while (renderer3dPanelsMade < RENDERER3D_PANEL_COUNT) {
        const c = _new3DPanelCanvas();
        if (!c) break;
        renderer3dPanelPool.push(c); made.push(c);
    }
    const A = renderer3d && typeof renderer3d.getFlatAtlas === 'function' ? renderer3d.getFlatAtlas() : null;
    // (Drawn and uploaded twice: a panel drawn again while its last upload's picture is held takes a second image
    // (copy on write), made in play otherwise, ~55 ms of the GPU process in a zoom in's worst frame.)
    const S = RENDERER3D_TOP_TEXTURE_SIZE;
    for (let pass = 0; pass < 2 && made.length; pass++) {
        for (const c of made) { const g = c._panelCtx; g.clearRect(0, 0, S, S); g.fillRect(0, 0, 1, 1); g.clearRect(0, 0, 1, 1); }
        if (A) A.warmPanels(made);
    }
}

function _touch3DPanel(panel) {
    if (panel && panel._panelCtx) panel._usedFrame = renderer3dExactTextureFrame;
}

// Structure layer state (see build3DFrameData, STRUCTURE LAYER).
let renderer3dStaticLayer; perMatch(() => { renderer3dStaticLayer = null; });
let renderer3dStaticLayerVersion; perMatch(() => { renderer3dStaticLayerVersion = 0; });
// Set when _reuseStatic3DObject serves a structure from its cache.
let _staticReuseHit; perMatch(() => { _staticReuseHit = false; });

// Structures whose activity effects play every frame (_pushStructureActivity).
function _structureHasActivity(entity) {
    if (!entity || entity.underConstruction) return false;
    return entity.type === 'house' || entity.type === 'research' || spawnQueueCount(entity) > 0;
}

function _pin3DPanelToStatic(panel, version) {
    if (panel && panel._panelCtx) { panel._usedFrame = renderer3dExactTextureFrame; panel._staticPin = version; }
}

// Panels drawn by the unit layer stay in use for its whole life (until the
// next build) without a touch per frame.
function _pin3DPanelToLayer(panel, version) {
    if (panel && panel._panelCtx) { panel._usedFrame = renderer3dExactTextureFrame; panel._layerPin = version; }
}

function cache3DExact2DTexture(signature, panel) {
    panel._usedFrame = renderer3dExactTextureFrame;
    renderer3dExact2DTextureCache.set(signature, panel);
}

function getCached3DExact2DTexture(signature) {
    let panel = renderer3dExact2DTextureCache.get(signature);
    if (panel) panel._usedFrame = renderer3dExactTextureFrame;
    return panel;
}

function begin3DTextureFrame() {
    renderer3dExactTextureFrame++;
    // Match the GPU cache: the visible working set may exceed the idle budget.
    // Evict only unused entries, once per frame, rather than evicting panels
    // that an earlier entity just used and rebuilding them on the next frame.
    if (renderer3dExact2DTextureCache.size <= RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX) return;
    for (let [key, panel] of renderer3dExact2DTextureCache) {
        if (panel._usedFrame >= renderer3dExactTextureFrame - 2 || panel._keep) continue;
        // (Guarded: some tests load parts of this file.)
        if (typeof renderer3dUnitLayer !== 'undefined' && renderer3dUnitLayer && panel._layerPin === renderer3dUnitLayer.version) continue;
        if (typeof renderer3dStaticLayer !== 'undefined' && renderer3dStaticLayer && panel._staticPin === renderer3dStaticLayer.version) continue;
        renderer3dExact2DTextureCache.delete(key);
        if (panel._panelCtx) renderer3dPanelPool.push(panel);
        if (renderer3dExact2DTextureCache.size <= RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX) break;
    }
}

// A bar's fill as a panel's signature has it: the 2D bars are 24 world pixels wide (drawBuildingEnergyProgressBar),
// so 24 steps, and full apart (a full energy bar is not drawn). (By the panel's 96 texels it was 4 signatures for one
// picture: a building filling its energy was rasterized again 4 times as often.)
function quantize3DExactRatio(value, maximum) {
    if (!(maximum > 0)) return 0;
    const r = Math.max(0, Math.min(1, (Number(value) || 0) / maximum));
    return r >= 1 ? 25 : Math.min(24, Math.round(r * 24));
}

// Each entity's last visual signature lives on it (entity._r3dSig): a
// property read instead of a WeakMap lookup per visible entity.
const renderer3dSignatureScratch = [];

function get3DExact2DVisualSignature(entity, isUnit = false) {
    if (!entity) return '';
    // (Once a frame: a structure built anew asks for it two or three times (its panel, its cache entry), each ~30
    // column reads; a first sweep over a base asked hundreds of times a frame. Its inputs do not change within a frame:
    // ticks are applied between frames.)
    let memo = entity._r3dSig;
    // (Structures only: units' are also asked for by the ticks (sim_frame.js _simSignatureHash), between frames.)
    // (Guarded: some tests load this function alone.)
    const frame = !isUnit && typeof renderer3dExactTextureFrame === 'number' ? renderer3dExactTextureFrame : -1, mode = typeof renderDimensionMode === 'string' ? renderDimensionMode : '';
    if (frame >= 0 && memo && memo.frame === frame && memo.isUnit === false && memo.mode === mode) return memo.signature;
    let maxEnergy = Number(entity.maxEnergy)
        || Number(entity.preComputed && entity.preComputed.maxEnergy)
        || Number(entity.preComputedEffective && entity.preComputedEffective.maxEnergy)
        || 0;
    // Unit panels omit attacks (drawn as effects), so a fight does not
    // re-rasterize every attacking unit's panel each tick.
    let activeAttack = !isUnit;
    let attackTarget = activeAttack ? entity.attackTarget || null : null;
    // Filled in place: allocating this per visible entity per frame only fed
    // the garbage collector, as unchanged inputs reuse the stored key.
    let values = renderer3dSignatureScratch, n = 0;
    values[n++] = entity.type || '';
    values[n++] = entity.unitType || '';
    values[n++] = Number(entity.owner) || 0;
    values[n++] = entity.vis || '';
    values[n++] = entity.color || '';
    values[n++] = Math.round((Number(entity.r) || 0) * 10);
    // (2D: no label in a building's panel, renderer3d.js drawStructureLabels draws them all.)
    values[n++] = entity.textCanvas && renderDimensionMode === '3d' && shouldShowBuildingLevels(entity) ? getLevelLabelText(entity) : '';
    values[n++] = entity.unitType && shouldShowUnitLevels(entity) ? getUnitLevelLabelText(entity) : '';
    // (2D: a building's bars are renderer3d.js drawStructureLabels's, a unit's drawUnitBars's, not its panel's: its
    // panel is not drawn again as they move.)
    const bars = mode === '3d';
    values[n++] = bars && !isUnit ? (entity._r3dStatusOpacity ?? 1) : 1;
    values[n++] = bars ? quantize3DExactRatio(entity.energy, maxEnergy) : 0;
    values[n++] = entity.underConstruction ? 1 : 0;
    values[n++] = entity.isUpgrading ? 1 : 0;
    values[n++] = bars ? quantize3DExactRatio(entity.stackingWorkDone, Number(entity.stackingWorkRequired) || 0) : 0;
    // (Something queued, whatever its progress: the queue bar is
    // drawn empty then, which says "queued, not being made". Keyed by
    // progress alone, nothing queued and queued at 0% were one picture: the
    // one without the bar, until progress first moved.)
    let queued = !isUnit && bars && spawnQueueCount(entity) > 0 && entity.spawnCooldown > 0;
    values[n++] = queued ? 1 + quantize3DExactRatio(entity.spawnTimer, Number(entity.spawnCooldown) || 0) : 0;
    values[n++] = Math.round((Number(entity.angle) || 0) * 128);
    values[n++] = Number(entity.laserState) || 0;
    values[n++] = Array.isArray(entity.connectedLasers) ? entity.connectedLasers.length : 0;
    values[n++] = entity.carryingValue > 0 ? 1 : 0;
    values[n++] = entity.workerState || '';
    values[n++] = entity.burning > 0 ? 1 : 0;
    values[n++] = entity.poisoned > 0 ? 1 : 0;
    values[n++] = entity.frozen > 0 ? 1 : 0;
    values[n++] = entity.wet > 0 ? 1 : 0;
    values[n++] = isUnit ? 0 : Number(entity.attackFlash) || 0;
    values[n++] = activeAttack ? entity.attackStyle || '' : '';
    values[n++] = attackTarget ? Math.round((Number(attackTarget.x) - Number(entity.x)) / 4) : 0;
    values[n++] = attackTarget ? Math.round((Number(attackTarget.y) - Number(entity.y)) / 4) : 0;
    values[n++] = Number.isFinite(entity._energyBlockedUntil) && gameTime < entity._energyBlockedUntil ? 1 : 0;
    values[n++] = entity.researcherHasMaterial ? 1 : 0;
    // Keep the interned key when visual inputs are unchanged. Joining and
    // hashing a long key for every visible unit dominated zoomed-out frames.
    let previous = entity._r3dSig;
    if (previous && previous.isUnit === isUnit) {
        let same = true, stored = previous.values;
        for (let i = 0; i < n; i++) if (values[i] !== stored[i]) { same = false; break; }
        if (same) { previous.frame = frame; previous.mode = mode; return previous.signature; }
    }
    let stored = values.slice(0, n);
    let signature = stored.join('|');
    entity._r3dSig = { isUnit, values: stored, signature, frame, mode };
    return signature;
}

function get3DExact2DCapture(entity, x, y, isUnit) {
    if (!isUnit) return { centerX: x, centerY: y, extent: TILE };

    let radius = Math.max(1, Number(entity && entity.r) || 8);
    let halfWidth = radius + 3; // body outline and the energy bar overhang
    let top = y - radius - 7;  // health bar
    let bottom = y + radius + 3;

    if (shouldShowUnitLevels(entity)) {
        let labelSprite = _getUnitLevelTextSprite(getUnitLevelLabelText(entity));
        halfWidth = Math.max(halfWidth, labelSprite.width * 0.5);
        top -= labelSprite.height;
    }

    // Worker/carrying glyphs share the health-bar area, but can extend six
    // logical pixels above and to either side of their center.
    if (get3DUnitStatusGlyph(entity)) {
        halfWidth = Math.max(halfWidth, 7);
        top = Math.min(top, y - radius - 15);
    }

    let left = x - halfWidth;
    let right = x + halfWidth;
    let centerY = (top + bottom) * 0.5;
    return {
        centerX: (left + right) * 0.5,
        centerY,
        extent: Math.max(right - left, bottom - top)
    };
}

// Render through the same draw method as the 2D renderer. This deliberately
// includes its cached level sprite, progress bars, status colors and outlines.
// Whether the last get3DExact2DTexture call returned a stand-in because this
// frame's raster budget was spent (cached scene objects must not keep it).
let renderer3dExactTextureFallback; perMatch(() => { renderer3dExactTextureFallback = false; });
// True while a unit panel is rasterized: Unit.draw leaves out attacks.
let renderer3dPanelRaster; perMatch(() => { renderer3dPanelRaster = false; });

function _rasterize3DPanel(signature, scale, offsetX, offsetY, drawFn) {
    let canvas = renderer3dPanelPool.pop();
    if (canvas) canvas._keep = false;
    if (!canvas) canvas = _new3DPanelCanvas();
    if (!canvas) return null;
    let g = canvas._panelCtx, size = RENDERER3D_TOP_TEXTURE_SIZE;
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, size, size);
    g.save();
    g.__drawImagesImmediately = true;
    g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    _panelRaster2D = typeof renderDimensionMode !== 'undefined' && renderDimensionMode !== '3d';
    try { drawFn(g); } finally { _panelRaster2D = false; }
    g.restore();
    g.__drawImagesImmediately = false;
    canvas._renderer3DExactKey = `2d:${signature}`;
    canvas._textureVersion = ++renderer3dPanelSerial;
    canvas._flatWorldSize = undefined;
    canvas._flatOffsetZ = undefined;
    return canvas;
}

function get3DExact2DTexture(entity, useUnitBudget = false, towerCap = false) {
    renderer3dExactTextureFallback = false;
    if (!entity || typeof entity.draw !== 'function') return null;
    let signature = get3DExact2DVisualSignature(entity, useUnitBudget);
    if (towerCap) signature = 'cap|' + signature;
    let cached = getCached3DExact2DTexture(signature);
    if (cached) {
        _rememberExact2DTexture(entity, cached, towerCap);
        return cached;
    }
    // A camera jump must not rasterize hundreds of status panels at once.
    // Callers already have a shared type/owner sprite as a fallback.
    // Units are collected after buildings. Give them a separate raster
    // budget so a dense base cannot permanently starve every unit panel.
    if (useUnitBudget) {
        if (renderer3dExactUnitTextureBuildsRemaining <= 0 || renderer3dExactUnitTextureTimeRemaining <= 0) {
            renderer3dExactTextureFallback = true;
            return get3DExact2DFallbackTexture(entity, true);
        }
        renderer3dExactUnitTextureBuildsRemaining--;
    } else {
        if (renderer3dExactTextureBuildsRemaining <= 0 || renderer3dExactTextureTimeRemaining <= 0) {
            renderer3dExactTextureFallback = true;
            return get3DExact2DFallbackTexture(entity, false, towerCap);
        }
        renderer3dExactTextureBuildsRemaining--;
    }
    let buildStarted = performance.now();
    let x = Number(entity.x);
    let y = Number(entity.y);
    if (!Number.isFinite(x)) x = (Number(entity.gx) || 0) * TILE + TILE * 0.5;
    if (!Number.isFinite(y)) y = (Number(entity.gy) || 0) * TILE + TILE * 0.5;
    // Unit labels and status marks live above the body in 2D. Center the
    // capture on that complete footprint instead of on the body alone; the
    // old tile-centered crop cut level labels off the mounted panel.
    let capture = get3DExact2DCapture(entity, x, y, useUnitBudget);
    let size = RENDERER3D_TOP_TEXTURE_SIZE;
    let scale = (size - 8) / Math.max(1, capture.extent);
    renderer3dPanelRaster = useUnitBudget;
    let panel;
    try {
        panel = _rasterize3DPanel(signature, scale, size * 0.5 - capture.centerX * scale, size * 0.5 - capture.centerY * scale,
            g => towerCap ? entity.draw(g, true) : entity.draw(g));
    } finally {
        renderer3dPanelRaster = false;
    }
    if (!panel) return null;
    // Flat sprites include the capture padding and the label's offset above
    // the entity. Model footprints are deliberately unrelated to these sizes.
    panel._flatWorldSize = size / scale / TILE;
    panel._flatOffsetZ = (capture.centerY - y) / TILE;
    cache3DExact2DTexture(signature, panel);
    _rememberExact2DTexture(entity, panel, towerCap);
    let buildTime = performance.now() - buildStarted;
    if (useUnitBudget) renderer3dExactUnitTextureTimeRemaining -= buildTime;
    else renderer3dExactTextureTimeRemaining -= buildTime;
    return panel;
}

// While the raster budget is spent, keep showing the 2D look rather than a
// generic boxed placeholder: first the entity's own previous panel (at most
// a few frames stale), else for units the plain 2D body at the same framing,
// shared by every unit of that type, owner and footprint. The version tells
// whether the previous panel's canvas was since recycled for another.
// Kept on the entity (entity._r3dTex), as the signature above.

function _rememberExact2DTexture(entity, panel, towerCap = false) {
    let last = entity._r3dTex;
    if (!last) entity._r3dTex = last = { panel: null, version: 0 };
    last.panel = panel;
    last.version = panel._textureVersion;
    last.towerCap = towerCap;
}

function get3DExact2DFallbackTexture(entity, isUnit, towerCap = false) {
    let previous = entity._r3dTex;
    if (previous && previous.towerCap === towerCap && previous.panel._textureVersion === previous.version) {
        _touch3DPanel(previous.panel);
        return previous.panel;
    }
    if (!isUnit) return null;
    let x = Number(entity.x) || 0, y = Number(entity.y) || 0;
    let capture = get3DExact2DCapture(entity, x, y, true);
    let signature = `body|${entity.unitType || ''}|${Number(entity.owner) || 0}|${entity.vis || ''}|${entity.color || ''}|`
        + `${Math.round((Number(entity.r) || 0) * 10)}|${entity.carryingValue > 0 ? 1 : 0}|`
        + `${Math.round(capture.extent * 4)}|${Math.round((capture.centerX - x) * 4)}|${Math.round((capture.centerY - y) * 4)}`;
    let cached = getCached3DExact2DTexture(signature);
    if (cached) return cached;
    let size = RENDERER3D_TOP_TEXTURE_SIZE;
    let scale = (size - 8) / Math.max(1, capture.extent);
    let ownerId = Number(entity.owner);
    let panel = _rasterize3DPanel(signature, scale, size * 0.5 - capture.centerX * scale, size * 0.5 - capture.centerY * scale,
        g => drawUnitBodyGeometry(g, entity, ownerId >= 0 ? get2DRenderOwnerColor(ownerId) : '#000', 1));
    if (!panel) return null;
    panel._flatWorldSize = size / scale / TILE;
    panel._flatOffsetZ = (capture.centerY - y) / TILE;
    cache3DExact2DTexture(signature, panel);
    return panel;
}

// A tile-sized panel (floor items, mines), cached by signature.
// Under the buildings' raster budget (get3DExact2DTexture): spent, null, and the callers keep their stand-in (the
// type's plain top texture) and try again on a later frame. (Unbudgeted, a camera's first sweep over a base of floor
// items and mines rasterized hundreds in one frame: 6-15 ms of its frame.)
function _get3DExact2DTilePanel(signature, drawFn) {
    renderer3dExactTextureFallback = false;
    let cached = getCached3DExact2DTexture(signature);
    if (cached) return cached;
    if (renderer3dExactTextureBuildsRemaining <= 0 || renderer3dExactTextureTimeRemaining <= 0) { renderer3dExactTextureFallback = true; return null; }
    renderer3dExactTextureBuildsRemaining--;
    const started = performance.now();
    let size = RENDERER3D_TOP_TEXTURE_SIZE;
    let scale = (size - 8) / TILE;
    let panel = _rasterize3DPanel(signature, scale, size * 0.5 - TILE * 0.5 * scale, size * 0.5 - TILE * 0.5 * scale, drawFn);
    renderer3dExactTextureTimeRemaining -= performance.now() - started;
    if (!panel) return null;
    // (Its picture's footprint, as a building's panel has it: the tile drawn
    // in 88/96 of the panel, so the panel is 96/88 tiles and the tile one.
    // Shown as one tile, floor items and mines were 8% smaller than the
    // buildings and than their own glyphs further out.)
    panel._flatWorldSize = size / scale / TILE;
    panel._flatOffsetZ = 0;
    cache3DExact2DTexture(signature, panel);
    return panel;
}

function get3DExact2DFloorTexture(item, owner) {
    if (!item) return null;
    let signature = `floor|${Number(owner) || 0}|${get3DExact2DVisualSignature(item)}`;
    const panel = _get3DExact2DTilePanel(signature, g => drawFloorItem(g, { item, owner }, 0, 0));
    if (panel) { _rememberExact2DTexture(item, panel); return panel; }
    // (The budget spent: its own previous panel while it waits, as a building's.)
    return renderer3dExactTextureFallback ? get3DExact2DFallbackTexture(item, false) : null;
}

function get3DExact2DMineTexture(kind, amount) {
    let active = Number(amount) > 0;
    let label = showGoldMineAmountText ? formatBigNumber(Math.max(0, Number(amount) || 0), 0) : '';
    let signature = `mine|${kind}|${active ? 1 : 0}|${label}`;
    return _get3DExact2DTilePanel(signature, g => {
        queueDrawImage(g, kind === 'astar' ? _getAstarMineTileSprite(active) : _getGoldMineTileSprite(active), 0, 0, TILE, TILE);
        if (label) {
            g.font = 'bold 8px Arial';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.shadowColor = 'rgba(0,0,0,0.9)';
            g.shadowBlur = 2;
            g.fillStyle = kind === 'astar' ? (active ? '#f0f0f0' : '#999') : (active ? '#fffbe8' : '#bbb');
            g.fillText(label, TILE * 0.5, TILE * 0.5);
        }
    });
}


// Rear landmarks reach about .86 world units, matching the portal lintel.
// Workshop meshes use a 1.39-high landmark at this scale; decks stay low.
function get3DStructureModelHeight(type) {
    // Barracks and worker buildings are flat workshop yards (deck plus
    // features along the back edge); one height keeps the skyline even.
    return 0.62;
}


function draw3DSpriteIntoTopTexture(g, sprite, inset = 8) {
    if (!g || !sprite) return;
    let canvasSize = g.canvas && g.canvas.width ? g.canvas.width : RENDERER3D_TOP_TEXTURE_SIZE;
    let size = Math.max(8, canvasSize - inset * 2);
    g.drawImage(sprite, inset, inset, size, size);
}

function get3DUnitTopTexture(unitOrType, owner, statusOptions = null) {
    let unitType = typeof unitOrType === 'string' ? unitOrType : (unitOrType && unitOrType.unitType);
    let stats = BASE_UNIT_STATS[unitType] || BASE_UNIT_STATS.norm;
    let color = stats.color || '#fff';
    let vis = stats.vis || 'circle';
    let ownerColor = get3DRenderOwnerColor(owner);
    let key = `unit:${unitType}:${owner}:${statusOptions && statusOptions.keySuffix ? statusOptions.keySuffix : ''}`;
    return get3DTopTextureCanvas(key, (g) => {
        let size = g.canvas.width;
        let inset = Math.round(size * 0.12);
        let innerSize = size - inset * 2;
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(inset, inset, innerSize, innerSize);
        g.strokeStyle = ownerColor;
        g.lineWidth = 3;
        g.strokeRect(inset + 0.5, inset + 0.5, innerSize - 1, innerSize - 1);
        g.strokeStyle = '#111';
        g.lineWidth = 2;
        g.fillStyle = color;
        if (vis === 'triangle') {
            g.beginPath();
            g.moveTo(size * 0.5, size * 0.28);
            g.lineTo(size * 0.28, size * 0.7);
            g.lineTo(size * 0.72, size * 0.7);
            g.closePath();
            g.fill();
            g.stroke();
            let marked = typeof unitTypeMark === 'function' ? unitTypeMark(stats.unitType || unitType) : '';
            if (marked) drawUnitTypeMark(g, marked, size * 0.5, size * 0.57, size * 0.2);
        } else if (vis === 'snake') {
            g.fillStyle = color;
            g.beginPath();
            g.ellipse(size * 0.5, size * 0.48, size * 0.16, size * 0.22, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#111';
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(size * 0.5, size * 0.48, size * 0.16, size * 0.22, 0, 0, Math.PI * 2);
            g.stroke();
            g.fillStyle = '#111';
            g.beginPath();
            g.arc(size * 0.46, size * 0.42, Math.max(1.5, size * 0.018), 0, Math.PI * 2);
            g.fill();
            g.beginPath();
            g.arc(size * 0.54, size * 0.42, Math.max(1.5, size * 0.018), 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#f66';
            g.lineWidth = Math.max(1, Math.round(size * 0.015));
            g.beginPath();
            g.moveTo(size * 0.5, size * 0.62);
            g.lineTo(size * 0.47, size * 0.69);
            g.moveTo(size * 0.5, size * 0.62);
            g.lineTo(size * 0.53, size * 0.69);
            g.stroke();
        } else if (vis === 'star') {
            if (unitType === 'collector' || unitType === 'astar_collector') {
                g.font = `700 ${Math.round(size * 0.34)}px Arial`;
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillStyle = unitType === 'collector' ? '#ffd34d' : '#f4f4f4';
                g.fillText(unitType === 'collector' ? '⚡' : '★', size * 0.5, size * 0.52);
            } else {
                drawCachedUnitStar(g, size * 0.5, size * 0.5, Math.round(size * 0.18), color, '#111', 2);
            }
        } else if (vis === 'triangle_down') {
            g.beginPath();
            g.moveTo(size * 0.5, size * 0.72);
            g.lineTo(size * 0.28, size * 0.34);
            g.lineTo(size * 0.72, size * 0.34);
            g.closePath();
            g.fill();
            g.stroke();
        } else if (vis === 'mole') {
            g.beginPath();
            g.ellipse(size * 0.5, size * 0.5, size * 0.18, size * 0.24, 0, 0, Math.PI * 2);
            g.fill();
            g.stroke();
        } else if (vis === 'rect') {
            g.fillRect(size * 0.28, size * 0.34, size * 0.44, size * 0.3);
            g.strokeRect(size * 0.28, size * 0.34, size * 0.44, size * 0.3);
        } else if (vis === 'king') {
            g.beginPath();
            g.moveTo(size * 0.28, size * 0.66);
            g.lineTo(size * 0.28, size * 0.4);
            g.lineTo(size * 0.39, size * 0.48);
            g.lineTo(size * 0.5, size * 0.28);
            g.lineTo(size * 0.61, size * 0.48);
            g.lineTo(size * 0.72, size * 0.4);
            g.lineTo(size * 0.72, size * 0.66);
            g.closePath();
            g.fill();
            g.stroke();
        } else {
            g.beginPath();
            g.arc(size * 0.5, size * 0.5, size * 0.18, 0, Math.PI * 2);
            g.fill();
            g.stroke();
        }
        // Owner dot removed in favor of border
        if (statusOptions && statusOptions.glyphSymbol) {
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.font = `700 ${Math.max(11, Math.round(size * 0.2))}px Segoe UI Emoji, Segoe UI Symbol, Segoe UI, Arial, sans-serif`;
            g.fillStyle = statusOptions.glyphColor || '#fff';
            g.fillText(String(statusOptions.glyphSymbol), size * 0.5, size * 0.26);
        }
        draw3DTopTextureStatus(g, statusOptions);
    });
}

// Only small trim pieces use these colors. The timber and team stripe
// are independent materials, shared by live yards and their distant bakes.
const WORKSHOP_TRIM = {
    builder_spawner: '#9aca54', healer_spawner: '#e34443', research: '#538beb',
    spawner: '#efa32a', astar_spawner: '#b7dafa', salvager: '#46c99a'
};
function get3DWorkshopSignTexture(type) {
    return get3DTopTextureCanvas('workshop-sign:' + type, g => {
        let size = g.canvas.width;
        g.fillStyle = '#543'; g.fillRect(0, 0, size, size);
        // Compensate for the broad billboard so its emblem stays proportional.
        g.save(); g.translate(size * .5, size * .5); g.scale(.68, 1.4);
        drawWorkerBuildingEmblem(g, 0, 0, size / 24, type);
        g.restore();
    });
}

// (A building's top texture without status: its stand-in while the exact panels' raster budget is spent.)
const R3D_PLAIN_STATUS = Object.freeze({ keySuffix: '' });
function get3DBuildingTopTexture(kind, owner, options = {}) {
    let key = `${kind}:${owner}:${options.subtype || ''}:${options.active ? 1 : 0}:${options.angleKey || ''}:${options.statusKey || ''}`;
    return get3DTopTextureCanvas(key, (g) => {
        let ownerColor = get3DRenderOwnerColor(owner);
        let size = g.canvas.width;
        let inset = Math.round(size * 0.12);
        let innerSize = size - inset * 2;
        if (kind === 'tower' && !String(options.subtype || '').startsWith('cloud')) {
            inset = 4; // Same padding as the exact 96px panel, no floating square.
        } else {
            g.fillStyle = 'rgba(0,0,0,0.45)';
            g.fillRect(inset, inset, innerSize, innerSize);
            g.strokeStyle = ownerColor;
            g.lineWidth = 3;
            g.strokeRect(inset + 0.5, inset + 0.5, innerSize - 1, innerSize - 1);
        }
        if (kind === 'tower') {
            let sprite = _getTowerIconSprite(options.color || '#999', options.angle || 0, options.subtype || '', !!options.active);
            draw3DSpriteIntoTopTexture(g, sprite, inset);
            draw3DTopTextureStatus(g, options.status);
            return;
        }
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (kind === 'barrack') {
            g.fillStyle = '#664';
            g.beginPath();
            g.moveTo(size * 0.22, size * 0.38); g.lineTo(size * 0.78, size * 0.38); g.lineTo(size * 0.5, size * 0.16); g.closePath(); g.fill();
            g.fillStyle = options.color || '#fff';
            g.beginPath(); g.arc(size * 0.5, size * 0.62, size * 0.12, 0, Math.PI * 2); g.fill();
        } else if (kind.startsWith('spawner_')) {
            let type = { spawner_energy: 'spawner', spawner_astar: 'astar_spawner', spawner_salvager: 'salvager',
                spawner_builder: 'builder_spawner', spawner_healer: 'healer_spawner', spawner_research: 'research' }[kind];
            drawWorkerBuildingEmblem(g, size * .5, size * .5, size * .56 / 24, type);
        }
        draw3DTopTextureStatus(g, options.status);
    });
}

function get3DTopTextureForFloorItem(item, statusOptions = null) {
    if (!item) return null;
    let sprite = _getFloorItemSprite(item);
    let key = `item:${item.type}:${statusOptions && statusOptions.keySuffix ? statusOptions.keySuffix : ''}`;
    return get3DTopTextureCanvas(key, (g) => {
        draw3DSpriteIntoTopTexture(g, sprite, Math.round(g.canvas.width * 0.12));
        draw3DTopTextureStatus(g, statusOptions);
    });
}

function build3DOverlayData(bounds, alpha) {
    let overlays = { lines: [], rings: [], rects: [], areaTiles: [], markers: [], bars: [], texts: [], siteMarks: [] };
    let activeSelectedEntities = getActiveEntities();
    let activeSelectedUnits = getActiveUnitsForRender();
    overlays.selectionMask = getSelectionMaskOverlay();
    overlays.selectionContours = overlays.selectionMask ? [] : getSelectionContours(activeSelectedEntities, activeSelectedUnits, alpha, get3DRenderOwnerColor);
    overlays.selectionDashed = selectionOutlineType === OVERLAY_LINE_DOTTED;
    overlays.selectionSeeThrough = selectionOutlineSeeThrough;
    overlays.worldTileSize = TILE;
    let pushLine = (x1, y1, x2, y2, color, dashed = false) => overlays.lines.push({ x1: x1 / TILE, z1: y1 / TILE, x2: x2 / TILE, z2: y2 / TILE, color, dashed });
    // (The order markers as getOrderMarkers keeps them (pooled, one a point and kind already: the other overlay paths
    // use them as they are); a string key and an object each a frame were ~145 ms in a big select + rally trial, perf
    // fuzz 2026-11-18. The few others (a small selection's towers) are checked against them by key, the keys made
    // only then.)
    let markerKeys = null;
    let pushMarker = (x, y, kind, color, n = 1, minor = false) => {
        if (!markerKeys) { markerKeys = new Set(); for (const m of overlays.markers) markerKeys.add(`${m.x * TILE}|${m.z * TILE}|${m.kind}|${m.color}`); }
        let key = `${x}|${y}|${kind}|${color}`;
        if (markerKeys.has(key)) return;
        markerKeys.add(key);
        overlays.markers.push({ x: x / TILE, z: y / TILE, kind, color, n, minor });
    };
    // (Drawn over the structure on the overlay canvas, never hidden by its
    // model: renderer3d drawSiteMarks. kind 1 salvage cross, 2 hammer.)
    let pushSiteMark = (gx, gy, kind) => overlays.siteMarks.push({ x: gx + 0.5, z: gy + 0.5, kind });
    // (Big selections: their rally points as markers only, getOrderMarkers.)
    const fewEntities = activeSelectedEntities.length <= SELECTED_UNIT_LINES_MAX;
    { const om = getOrderMarkers(); for (let i = 0; i < om.length; i++) overlays.markers.push(om[i]); }
    for (let ent of fewEntities ? activeSelectedEntities : []) {
        if (!ent || (ent.energy !== undefined && ent.energy <= 0)) continue;
        let ex = ent.x || (ent.gx * TILE + TILE * 0.5);
        let ey = ent.y || (ent.gy * TILE + TILE * 0.5);

        if (_isRallySpawnerType(ent.type) && ent.owner === localPlayerId) {
            let rallyTarget = getBuildingOrderTarget(ent);
            if (rallyTarget) {
                if (showRallyLinesForBuildings()) pushLine(ex, ey, rallyTarget.x, rallyTarget.y, '#9aa', rallyLineType === OVERLAY_LINE_DOTTED);
            }
        }

        if (ent instanceof Tower && ent.owner === localPlayerId) {
            let marker = resolveTowerPreferredTargetVisual(ent);
            if (marker && Number.isFinite(marker.x) && Number.isFinite(marker.y)) {
                if (showRallyLinesForBuildings()) pushLine(ex, ey, marker.x, marker.y, marker.locked ? '#9cf' : 'rgba(153,204,255,0.55)', false);
                pushMarker(marker.x, marker.y, showRallyLinesForBuildings() ? 'dot' : 'plus', '#9cf');
            }
        }

    }

    // The team's whole range: what it sees, drawn on the GPU from the sight
    // grid; other modes: the areas their sources reach, also outlined on the
    // GPU (renderer3d drawRangeVisibility).
    overlays.rangeVisibility = getRangeGpuOverlay(activeSelectedEntities, activeSelectedUnits);
    overlays.rangeLines = overlays.rangeVisibility ? [] : clipRangeBoundaryToBounds(getRenderRangeBoundary(activeSelectedEntities, activeSelectedUnits),
        bounds.minGx - 1, bounds.minGy - 1, bounds.maxGx + 2, bounds.maxGy + 2);
    overlays.rangeSeeThrough = renderRangeSeeThrough;

    for (let u of activeSelectedUnits.length <= SELECTED_UNIT_LINES_MAX ? activeSelectedUnits : []) {
        if (!u || u.dead || u.owner !== localPlayerId || !showRallyLinesForUnits()) continue;
        let ux = Number.isFinite(u.prevX) ? (u.prevX + (u.x - u.prevX) * alpha) : u.x;
        let uy = Number.isFinite(u.prevY) ? (u.prevY + (u.y - u.prevY) * alpha) : u.y;
        const target = getUnitOrderTarget(u);
        if (target) pushLine(ux, uy, target.x, target.y, target.color, rallyLineType === OVERLAY_LINE_DOTTED);
    }

    // Salvage crosses and construction hammers (gathered once a tick, not
    // every structure a frame); a pending salvage press at once.
    const siteSeen = (t) => !(t.gx < bounds.minGx - 1 || t.gx > bounds.maxGx + 1 || t.gy < bounds.minGy - 1 || t.gy > bounds.maxGy + 1)
        && (fullVisibility || (visibilityGrid[t.gy] && visibilityGrid[t.gy][t.gx] > 0));
    // (As GPU instances, renderer3d drawSiteMarksGpu: made once a tick, not a mark a frame.)
    overlays.siteMarkInst = siteMarkInstances();

    return overlays;
}

function getVisualUnitSourceLight(unit) {
    if (!unit || !unit.unitType || unit.dead || unit._historyGhost) return 0;
    // A unit view (sim_frame.js): the worker's value for this player. (A
    // barrack's view comes here too, as a light source with a unitType: the
    // structure path below.)
    if (unit._frameView && typeof unit._col === 'function') return unit._col('light');
    if (unit.owner !== localPlayerId && !(unit.watched > 0 && unit.watchedByTeam === localPlayerId)) return 0;
    // (A source lights its own area to the full, whatever its range: see
    // the frame's light column, presentation_worker.js.)
    let range = getEntityEffectiveVisibilityRangeTiles(unit);
    return Number.isFinite(range) && range > 0 ? Math.max(range, VISIBILITY_LIGHT_NORMALIZATION_RANGE) : 0;
}

function getRenderLightGradient(gx, gy) {
    const o = _lightGradientIndex(gx, gy);
    return Array.from(_lightGradients.values.subarray(o, o + 8));
}

// Light gradients at a tile's four corners (8 values per tile), cached for
// one visibility grid version in typed arrays: every visible object reads
// them each frame. Keys as (gy + 2) * (GRID_W + 4) + gx + 2.
let _lightGradients; perMatch(() => { _lightGradients = { grid: null, version: -1, width: 0, stamp: 0, stamps: null, values: null }; });

// Index of the tile's 8 gradient values in _lightGradients.values.
function _lightGradientIndex(gx, gy) {
    const version = typeof visibilityVersion === 'number' ? visibilityVersion : 0;
    const cache = _lightGradients, _vis = visibilityGrid;
    const width = GRID_W + 4, size = width * ((_vis ? _vis.length : 0) + 4);
    if (!cache.stamps || cache.stamps.length !== size) {
        cache.stamps = new Int32Array(size);
        cache.values = new Float32Array(size * 8 + 8); // + one uncached slot
        cache.stamp = 0;
        cache.grid = null;
    }
    if (cache.grid !== _vis || cache.version !== version || cache.width !== width) {
        cache.grid = _vis; cache.version = version; cache.width = width;
        if (++cache.stamp >= 0x7fffffff) { cache.stamps.fill(0); cache.stamp = 1; }
    }
    const key = (gy + 2) * width + gx + 2;
    const cached = key >= 0 && key < size;
    if (cached && cache.stamps[key] === cache.stamp) return key * 8;
    const o = cached ? key * 8 : size * 8, g = cache.values;
    g[o] = ((_vis[gy] && _vis[gy][gx + 1]) || 0) - ((_vis[gy] && _vis[gy][gx - 1]) || 0);
    g[o + 1] = ((_vis[gy + 1] && _vis[gy + 1][gx]) || 0) - ((_vis[gy - 1] && _vis[gy - 1][gx]) || 0);
    g[o + 2] = ((_vis[gy] && _vis[gy][gx + 2]) || 0) - ((_vis[gy] && _vis[gy][gx]) || 0);
    g[o + 3] = ((_vis[gy + 1] && _vis[gy + 1][gx + 1]) || 0) - ((_vis[gy - 1] && _vis[gy - 1][gx + 1]) || 0);
    g[o + 4] = ((_vis[gy + 1] && _vis[gy + 1][gx + 1]) || 0) - ((_vis[gy + 1] && _vis[gy + 1][gx - 1]) || 0);
    g[o + 5] = ((_vis[gy + 2] && _vis[gy + 2][gx]) || 0) - ((_vis[gy] && _vis[gy][gx]) || 0);
    g[o + 6] = ((_vis[gy + 1] && _vis[gy + 1][gx + 2]) || 0) - ((_vis[gy + 1] && _vis[gy + 1][gx]) || 0);
    g[o + 7] = ((_vis[gy + 2] && _vis[gy + 2][gx + 1]) || 0) - ((_vis[gy] && _vis[gy][gx + 1]) || 0);
    if (cached) cache.stamps[key] = cache.stamp;
    return o;
}

// Shadow direction at (ox, oz) in tiles from the bilinear light gradient,
// or the default direction where the light is flat. Written to `out`.
const _shadowDirScratch = { x: 0, z: 0 };
function _shadowDirAt(ox, oz, out) {
    let gx = Math.floor(ox), gy = Math.floor(oz);
    let fx = ox - gx, fz = oz - gy, ifx = 1 - fx, ifz = 1 - fz;
    const o = _lightGradientIndex(gx, gy), g = _lightGradients.values;
    let gradX = g[o] * ifx * ifz + g[o + 2] * fx * ifz + g[o + 4] * ifx * fz + g[o + 6] * fx * fz;
    let gradZ = g[o + 1] * ifx * ifz + g[o + 3] * fx * ifz + g[o + 5] * ifx * fz + g[o + 7] * fx * fz;
    let gradLen = Math.hypot(gradX, gradZ);
    if (gradLen > 0.001) { out.x = gradX / gradLen; out.z = gradZ / gradLen; }
    else { out.x = DEFAULT_SHADOW_DIR_X; out.z = DEFAULT_SHADOW_DIR_Y; }
    return out;
}

// Model heights follow each type's base sight (level 1, no research), in
// tiles: a unit or building keeps its size as it levels or is researched
// (its sight still grows; only the model does not).
function _renderBaseVisionTiles(object) {
    const src = object.visibilitySource;
    let v = NaN;
    if (src) {
        const st = typeof src.type === 'string' ? src.type : '';
        if (st === 'barrack') v = Number(BASE_CARD_TYPES['barrack_' + (src.unitType || 'norm')]?.visionRange);
        else if (st && BASE_CARD_TYPES[st]) v = Number(BASE_CARD_TYPES[st].visionRange);
        else if (src.unitType && BASE_UNIT_STATS[src.unitType]) v = Number(BASE_UNIT_STATS[src.unitType].visionRange);
    }
    if (!Number.isFinite(v) && typeof object.modelKey === 'string' && object.modelKey.startsWith('tower_')) v = Number(BASE_CARD_TYPES[object.modelKey.slice(6)]?.visionRange);
    if (Number.isFinite(v)) return v * AREA_UNIT_TILE_EQUIVALENT;
    v = Number(object.visibilityRangeTiles);
    if (!Number.isFinite(v)) v = Number(object.visionRange);
    return Number.isFinite(v) ? v : resolveRenderVisionRange(src);
}

function resolveRenderVisionRange(source) {
    if (!source) return NaN;
    if (typeof getEntityEffectiveVisibilityRangeTiles === 'function') {
        let sharedTiles = Number(getEntityEffectiveVisibilityRangeTiles(source));
        if (Number.isFinite(sharedTiles)) return sharedTiles;
    }
    if (source.preComputed && Number.isFinite(source.preComputed.visionRangeArea)) return Number(source.preComputed.visionRangeArea) * AREA_UNIT_TILE_EQUIVALENT;
    if (source.currentStats && Number.isFinite(source.currentStats.visionRangeArea)) return Number(source.currentStats.visionRangeArea) * AREA_UNIT_TILE_EQUIVALENT;
    if (source.basePreComputed && Number.isFinite(source.basePreComputed.visionRangeArea)) return Number(source.basePreComputed.visionRangeArea) * AREA_UNIT_TILE_EQUIVALENT;
    if (source.currentStats && Number.isFinite(source.currentStats.visionRange)) return Number(source.currentStats.visionRange);
    if (source.preComputed && Number.isFinite(source.preComputed.visionRange)) return Number(source.preComputed.visionRange);
    if (source.basePreComputed && Number.isFinite(source.basePreComputed.visionRange)) return Number(source.basePreComputed.visionRange);

    let ownerId = Number(source.owner);
    if (!Number.isFinite(ownerId)) ownerId = 0;

    if (source.unitType) {
        let unitType = String(source.unitType || 'norm');
        let unitLevel = 1;
        if (typeof getDisplayLevel === 'function') {
            unitLevel = Math.max(1, Math.floor(Number(getDisplayLevel(source)) || 1));
        }
        if (typeof getUnitStatForOwner === 'function') {
            let unitVision = Number(getUnitStatForOwner(ownerId, unitType, unitLevel, 'visionRange'));
            if (Number.isFinite(unitVision)) return unitVision;
        }
        return Number((BASE_UNIT_STATS[unitType] || BASE_UNIT_STATS.norm || {}).visionRange);
    }

    if (source.type) {
        let buildingType = String(source.type || '');
        if (buildingType === 'barrack') {
            buildingType = `barrack_${String(source.unitType || 'norm')}`;
        }
        let buildingLevel = 1;
        if (typeof getDisplayLevel === 'function') {
            buildingLevel = Math.max(1, Math.floor(Number(getDisplayLevel(source)) || 1));
        }
        if (typeof getBuildingStatForOwner === 'function') {
            let buildingVision = Number(getBuildingStatForOwner(ownerId, buildingType, buildingLevel, 'visionRange'));
            if (Number.isFinite(buildingVision)) return buildingVision;
        }
        return Number((BASE_CARD_TYPES[buildingType] || {}).visionRange);
    }

    return NaN;
}

const RENDER_NO_MODEL_CANDIDATES = Object.freeze([]);

// Whether a render view's grid is the live one (not a remembered history
// grid), so the live tile indexes describe it.
// What is made from the units' positions is made again when this changes:
// the units' frame when they come from one (the simulation worker's: its
// frames become current on the playout clock, sim_client.js, not when the
// page's tick moves; a layer made at the page's tick from one frame and
// drawn with the next frame's interpolation stepped its units back to the
// old stretch's start, then forward again, every tick), else the tick.
function unitsRenderStamp() {
    return typeof simClientCurrentUnitVis === 'function' && simClientCurrentUnitVis() ? -1 - _pageFrameSerial : gameTime;
}

function _isLiveRenderGrid(viewGrid) {
    return viewGrid === grid && typeof getCellItemsRowMajor === 'function' && typeof findCellItemRowStart === 'function';
}

function push3DRenderObject(target, object) {
    if (!target || !object) return;
    let ox = Number(object.x) || 0;
    let oz = Number(object.z) || 0;
    let gx = Math.floor(ox);
    let gy = Math.floor(oz);
    const rememberedSource = object.visibilitySource || object.pickSource;
    const remembered = !!(rememberedSource && rememberedSource._historyGhost);
    let lightGrid = remembered ? getRenderVisibilityGrid() : visibilityGrid;
    let lightRawCenter = fullVisibility ? VISIBILITY_LIGHT_NORMALIZATION_RANGE : ((lightGrid[gy] && lightGrid[gy][gx]) || 0);
    if (!fullVisibility && object.visibilitySource && object.visibilitySource.unitType) {
        lightRawCenter = Math.max(lightRawCenter, getVisualUnitSourceLight(object.visibilitySource));
    }
    let lightLevel = fullVisibility ? 1 : Math.max(0, Math.min(1, lightRawCenter / VISIBILITY_LIGHT_NORMALIZATION_RANGE));
    // Bilinear interpolation of gradient across 4 surrounding tile corners to avoid boundary jumps
    let shadowDirX = DEFAULT_SHADOW_DIR_X;
    let shadowDirZ = DEFAULT_SHADOW_DIR_Y;
    if (!fullVisibility && !target.flat2d) {
        const dir = _shadowDirAt(ox, oz, _shadowDirScratch);
        shadowDirX = dir.x; shadowDirZ = dir.z;
    }
    let finalLightLevel = Math.max(0, Math.min(1, Number(object.lightLevel) || lightLevel));
    let visionRange = target.flat2d || object.preserveModelHeight ? NaN : _renderBaseVisionTiles(object);
    let resolvedScaleY = Math.max(0.05, Number(object.scaleY) || 0.05);
    if (!object.preserveModelHeight && Number.isFinite(visionRange) && visionRange > 0) {
        let visibilityHeight = Math.max(0.18, visionRange / 5);
        resolvedScaleY = Math.max(0.05, resolvedScaleY * visibilityHeight);
    }
    let overlapFadeKey;
    if (object.overlapFade) {
        let fade = object.overlapFade;
        // Numeric key (model id, tile): hundreds of mines use this every frame.
        let modelIds = push3DRenderObject.fadeModelIds || (push3DRenderObject.fadeModelIds = new Map());
        let modelId = modelIds.get(object.modelKey);
        if (modelId === undefined) modelIds.set(object.modelKey, modelId = modelIds.size);
        let key = modelId * 4294967296 + (fade.gy & 0xffff) * 65536 + (fade.gx & 0xffff);
        let lowHeight = Math.min(resolvedScaleY, Math.max(RENDERER3D_OVERLAP_MIN_HEIGHT,
            Math.min(RENDERER3D_OVERLAP_MAX_HEIGHT, resolvedScaleY * RENDERER3D_OVERLAP_HEIGHT_FRACTION)));
        let targetHeight = fade.occupied ? lowHeight : resolvedScaleY;
        let state = renderer3dOverlapFadeState.get(key);
        if (!state) {
            state = { value: resolvedScaleY, lastUpdateMs: fade.nowMs, lastSeenMs: fade.nowMs };
            renderer3dOverlapFadeState.set(key, state);
        } else {
            let deltaMs = Math.max(0, fade.nowMs - state.lastUpdateMs);
            // Same speed both ways: rising mirrors the descent.
            let maxStep = deltaMs / RENDERER3D_OVERLAP_FADE_DURATION_MS * Math.max(0.01, resolvedScaleY - lowHeight);
            if (targetHeight > state.value) state.value = Math.min(targetHeight, state.value + maxStep);
            else if (targetHeight < state.value) state.value = Math.max(targetHeight, state.value - maxStep);
            state.lastUpdateMs = fade.nowMs;
            state.lastSeenMs = fade.nowMs;
        }
        fade.activeKeys.add(key);
        resolvedScaleY = state.value;
        overlapFadeKey = key;
    }
    let tint = _getCachedLitTint(object.tint || '#c8ced8', finalLightLevel);
    let sideTint = _getCachedLitTint(object.sideTint || object.tint || '#c8ced8', finalLightLevel);
    target.push({
        baseTint: object.tint || '#c8ced8',
        baseSideTint: object.sideTint || object.tint || '#c8ced8',
        pickSource: (object.pickSource || object.visibilitySource || {})._historyGhost ? null : object.pickSource || object.visibilitySource || null,
        modelKey: object.modelKey || 'cube',
        modelCandidates: Array.isArray(object.modelCandidates) && object.modelCandidates.length ? object.modelCandidates.slice() : RENDER_NO_MODEL_CANDIDATES,
        x: Number(object.x) || 0,
        z: Number(object.z) || 0,
        y: Number(object.y) || 0,
        scaleX: Math.max(0.05, Number(object.scaleX) || 0.05),
        scaleY: resolvedScaleY,
        overlapFadeKey,
        scaleZ: Math.max(0.05, Number(object.scaleZ) || 0.05),
        rotationY: Number(object.rotationY) || 0,
        moveAmount: Math.max(0, Math.min(1, Number(object.moveAmount) || 0)),
        walkPhase: Number(object.walkPhase) || 0,
        animationMode: Math.max(0, Math.min(7, Math.floor(Number(object.animationMode) || 0))),
        weaponType: String(object.weaponType || ''),
        preserveModelHeight: !!object.preserveModelHeight,
        isFlying: !!object.isFlying,
        isWorker: !!object.isWorker,
        tint,
        sideTint,
        alpha: Math.max(0.05, Math.min(1, Number(object.alpha) || 1)),
        renderShape: object.renderShape === 'cylinder' ? 'cylinder' : 'box',
        topTextureKey: object.topTextureKey || '',
        topTextureCanvas: object.topTextureCanvas || null,
        topTextureUv: object.topTextureUv || null,
        sideTextureKey: object.sideTextureKey || '',
        sideTextureCanvas: object.sideTextureCanvas || null,
        sideTextureAngle: Number.isFinite(object.sideTextureAngle) ? Number(object.sideTextureAngle) : 0,
        statusTextureCanvas: object.statusTextureCanvas || null,
        lightLevel: finalLightLevel,
        historyGhost: remembered,
        shadowDirX: Number.isFinite(object.shadowDirX) ? Number(object.shadowDirX) : shadowDirX,
        shadowDirZ: Number.isFinite(object.shadowDirZ) ? Number(object.shadowDirZ) : shadowDirZ,
        shadowLength: Math.max(0.6, Math.min(2.4, Number(object.shadowLength) || (1 + (1 - lightLevel) * 0.9))),
        // The 3D renderer's own per-object caches, declared here so every
        // render object has one shape (fast property reads in its loops).
        _r3dGroupKey: undefined, _r3dGroupFigure: undefined, _r3dKind: undefined, _r3dKindModel: undefined, _r3dKindWeapon: undefined,
        _r3dLod: 0, _r3dPick: null,
        _iRot: NaN, _iCos: 1, _iSin: 0, _iTint: undefined, _iRgb: null, _iSide: undefined, _iSideRgb: null,
        // Unit layer: position at the tick, offset back to the previous
        // tick, walk phase rate and flyer bob (see UNIT LAYER).
        _cx: 0, _cz: 0, _pdx: 0, _pdz: 0, _phaseRate: 0, _flyOn: 0, _flySeed: 0, _layerTop: -1,
        _iAtlasKey: undefined, _iAtlasOk: false, _litFor: undefined
    });
}

function drawWithTrackedContextTransform(ctx, centerX, centerY, offsetX, offsetY, scale, drawFn) {
    if (!ctx || typeof drawFn !== 'function') return;
    let drawScale = Number.isFinite(scale) ? scale : 1;
    let dx = Number.isFinite(offsetX) ? offsetX : 0;
    let dy = Number.isFinite(offsetY) ? offsetY : 0;
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001 && Math.abs(drawScale - 1) < 0.0001) {
        drawFn();
        return;
    }

    let st = _captureDrawImageCtxState(ctx);
    ctx.save();
    ctx.translate(centerX + dx, centerY + dy);
    ctx.scale(drawScale, drawScale);
    ctx.translate(-centerX, -centerY);
    let nextTransform = ctx.getTransform();
    _setDrawImageTrackedTransform(ctx, nextTransform.a, nextTransform.b, nextTransform.c, nextTransform.d, nextTransform.e, nextTransform.f);
    drawFn();
    ctx.restore();
    _setDrawImageTrackedTransform(ctx, st.ta, st.tb, st.tc, st.td, st.te, st.tf);
}

function get3DProjectionSnapshot() {
    let vw = viewW / camera.zoom;
    let vh = viewH / camera.zoom;
    return {
        viewportWidth: viewW,
        viewportHeight: viewH,
        viewPad: getRenderViewPad(),
        worldWidth: GRID_W,
        worldHeight: GRID_H,
        camera: {
            centerX: (camera.x + vw * 0.5) / TILE,
            centerZ: (camera.y + vh * 0.5) / TILE,
            visibleWidth: vw / TILE,
            visibleHeight: vh / TILE,
            zoom: camera.zoom
        }
    };
}

function get3DVisibleWorldBounds() {
    let fallbackExtraTiles = Math.max(6, Math.ceil((viewH / Math.max(0.001, camera.zoom)) / TILE * 0.75));
    let fallback = getVisibleWorldBounds(fallbackExtraTiles);
    if (!renderer3dInstance || typeof renderer3dInstance.getGroundViewportBounds !== 'function') return fallback;
    let projected = renderer3dInstance.getGroundViewportBounds(get3DProjectionSnapshot(), Math.max(4, Math.ceil(Math.max(fallback.vw, fallback.vh) / TILE * 0.16)));
    if (!projected) return fallback;
    return {
        vw: fallback.vw,
        vh: fallback.vh,
        minGx: Math.max(0, Math.min(GRID_W - 1, projected.minGx)),
        minGy: Math.max(0, Math.min(GRID_H - 1, projected.minGy)),
        maxGx: Math.max(0, Math.min(GRID_W - 1, projected.maxGx)),
        maxGy: Math.max(0, Math.min(GRID_H - 1, projected.maxGy))
    };
}

// The slots of this player's units whose ground point is drawn inside a
// screen box (3D, a far view): one pass over the frame's columns.
let _box3dSlots, _box3dSlotCount, _box3dSlotsFor; perMatch(() => { _box3dSlots = new Int32Array(0); _box3dSlotCount = 0; _box3dSlotsFor = null; });
function _box3dUnitSlots(UF, VP, alpha, W, H, pad, minSx, minSy, maxSx, maxSy, lift, me) {
    const n = UF.n, O = UF.owner, ID = UF.id, X = UF.x, Y = UF.y, PX = UF.px, PY = UF.py, it = 1 / TILE;
    if (_box3dSlots.length < n) _box3dSlots = new Int32Array(Math.max(1024, Math.ceil(n * 1.25)));
    const out = _box3dSlots;
    const m0 = VP[0], m1 = VP[1], m3 = VP[3], m8 = VP[8], m9 = VP[9], m11 = VP[11];
    const c0 = VP[4] * lift + VP[12], c1 = VP[5] * lift + VP[13], c3 = VP[7] * lift + VP[15];
    let c = 0;
    for (let s = 0; s < n; s++) {
        if (O[s] !== me || ID[s] < 0) continue;
        const wx = (PX[s] + (X[s] - PX[s]) * alpha) * it, wz = (PY[s] + (Y[s] - PY[s]) * alpha) * it, cw = m3 * wx + m11 * wz + c3;
        if (!(cw > 0)) continue;
        const px = ((m0 * wx + m8 * wz + c0) / cw * 0.5 + 0.5) * W - pad, py = (1 - ((m1 * wx + m9 * wz + c1) / cw * 0.5 + 0.5)) * H - pad;
        if (px >= minSx && px <= maxSx && py >= minSy && py <= maxSy) out[c++] = s;
    }
    return c;
}
function get3DBoxSelection(screenRect) {
    if (!screenRect || !renderer3dInstance || typeof renderer3dInstance.projectWorldToScreen !== 'function') {
        return { units: [], entities: [] };
    }

    if (typeof renderer3dInstance.buildViewProjection === 'function') {
        renderer3dInstance.buildViewProjection(get3DProjectionSnapshot());
    }

    let minSx = Math.min(screenRect.sx, screenRect.ex);
    let maxSx = Math.max(screenRect.sx, screenRect.ex);
    let minSy = Math.min(screenRect.sy, screenRect.ey);
    let maxSy = Math.max(screenRect.sy, screenRect.ey);
    let alpha = tickAlpha;
    // (Projected here when the renderer's matrix is at hand: its own
    // projection makes two objects a point, and a box over a base asks for
    // tens of thousands of points.)
    const BVP = renderer3dInstance.tmpViewProjection, bvw = renderer3dInstance.cssWidth, bvh = renderer3dInstance.cssHeight, bpad = renderer3dInstance.viewPad || 0;
    let pointInBox = BVP && bvw > 0 && bvh > 0 ? (worldX, worldY, lift) => {
        const wx = worldX / TILE, wz = worldY / TILE, cw = BVP[3] * wx + BVP[7] * lift + BVP[11] * wz + BVP[15];
        if (!(cw > 0)) return false;
        const px = ((BVP[0] * wx + BVP[4] * lift + BVP[8] * wz + BVP[12]) / cw * 0.5 + 0.5) * bvw - bpad;
        const py = (1 - ((BVP[1] * wx + BVP[5] * lift + BVP[9] * wz + BVP[13]) / cw * 0.5 + 0.5)) * bvh - bpad;
        return px >= minSx && px <= maxSx && py >= minSy && py <= maxSy;
    } : (worldX, worldY, lift) => {
        let projected = renderer3dInstance.projectWorldToScreen(worldX / TILE, lift, worldY / TILE);
        return !!projected && projected.x >= minSx && projected.x <= maxSx && projected.y >= minSy && projected.y <= maxSy;
    };

    // What the player sees: anything whose drawn model reaches into the box.
    // The ground point is checked first (cheap, and the only test for things
    // not drawn last frame); only the rest have their drawn mesh tested.
    let unitCandidates = [], entityCandidates = [];
    let pending = new Set();
    let consider = (list, ref, worldX, worldY, lift, mark = null) => {
        let hit = pointInBox(worldX, worldY, lift);
        if (!hit) pending.add(ref);
        list.push({ ref, hit, mark });
    };
    // Units: from the frame's columns, projected here (every unit's view and
    // a projection object each took ~0.5 us a unit: a box over an army of
    // 300k froze the page). Past BOX_MESH_TEST_MAX units in the frame the
    // ground point alone decides (a far view: a unit is a few pixels).
    const BOX_MESH_TEST_MAX = 20000;
    const UF = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    const VP = renderer3dInstance.tmpViewProjection;
    let pointUnits = null;
    if (UF && VP && renderer3dInstance.cssWidth > 0) {
        // (Slot by slot: the columns in memory order; see _ownUnitsInBox.)
        const n = UF.n, O = UF.owner, ID = UF.id, X = UF.x, Y = UF.y, PX = UF.px, PY = UF.py;
        const me = localPlayerId, full = fullVisibility, it = 1 / TILE, lift = 0.28, exact = UF.count <= BOX_MESH_TEST_MAX;
        const W = renderer3dInstance.cssWidth, H = renderer3dInstance.cssHeight, pad = renderer3dInstance.viewPad || 0;
        const m0 = VP[0], m1 = VP[1], m3 = VP[3], m8 = VP[8], m9 = VP[9], m11 = VP[11];
        const c0 = VP[4] * lift + VP[12], c1 = VP[5] * lift + VP[13], c3 = VP[7] * lift + VP[15];
        if (!exact) {
            // (The far view's pass in a function of its own, typed reads and
            // arithmetic only; the units' views are taken for the hits
            // alone, into a list of its final length; their slots go to the
            // selection's index: selectionIndexAdopt.)
            const c = _box3dUnitSlots(UF, VP, alpha, W, H, pad, minSx, minSy, maxSx, maxSy, lift, me);
            const hits = _box3dSlots;
            pointUnits = [];
            let k = 0;
            for (let i = 0; i < c; i++) {
                const s = hits[i];
                if (!full && !isTileVisible(Math.floor((PX[s] + (X[s] - PX[s]) * alpha) * it), Math.floor((PY[s] + (Y[s] - PY[s]) * alpha) * it))) continue;
                const u = pageSlotView(s);
                if (u) { pointUnits.push(u); hits[k++] = s; }
            }
            _box3dSlotCount = k; _box3dSlotsFor = pointUnits;
        } else for (let s = 0; s < n; s++) {
            if (O[s] !== me || ID[s] < 0) continue;
            const ux = PX[s] + (X[s] - PX[s]) * alpha, uy = PY[s] + (Y[s] - PY[s]) * alpha;
            if (!full && !isTileVisible(Math.floor(ux * it), Math.floor(uy * it))) continue;
            const wx = ux * it, wz = uy * it, cw = m3 * wx + m11 * wz + c3;
            let hit = false;
            if (cw > 0) {
                const px = ((m0 * wx + m8 * wz + c0) / cw * 0.5 + 0.5) * W - pad, py = (1 - ((m1 * wx + m9 * wz + c1) / cw * 0.5 + 0.5)) * H - pad;
                hit = px >= minSx && px <= maxSx && py >= minSy && py <= maxSy;
            }
            if (!exact && !hit) continue;
            // (A slot with an id holds a live unit's view: the view itself
            // is not read, 300k of them are 300k cache misses.)
            const u = pageSlotView(s);
            if (!u) continue;
            if (!exact) { pointUnits.push(u); continue; }
            if (!hit) pending.add(u);
            unitCandidates.push({ ref: u, hit, mark: null });
        }
    } else for (let u of units) {
        if (u.owner !== localPlayerId || u.dead) continue;
        let ux = Number.isFinite(u.prevX) ? (u.prevX + (u.x - u.prevX) * alpha) : u.x;
        let uy = Number.isFinite(u.prevY) ? (u.prevY + (u.y - u.prevY) * alpha) : u.y;
        let ugx = Math.floor(ux / TILE), ugy = Math.floor(uy / TILE);
        if (!isTileVisible(ugx, ugy)) continue;
        consider(unitCandidates, u, ux, uy, 0.28);
    }
    for (let b of barracks) {
        if (b.energy > 0 && b.owner === localPlayerId && isTileVisible(b.gx, b.gy)) consider(entityCandidates, b, b.x, b.y, 0.12);
    }
    for (let t of towers) {
        if (t.energy > 0 && t.owner === localPlayerId && isTileVisible(t.gx, t.gy)) consider(entityCandidates, t, t.x, t.y, 0.18);
    }
    for (let s of collectorSpawners) {
        if (s.energy > 0 && s.owner === localPlayerId && isTileVisible(s.gx, s.gy)) consider(entityCandidates, s, s.x, s.y, 0.14);
    }
    let seenItems = new Set(entityCandidates.map(c => c.ref));
    let bounds = get3DVisibleWorldBounds();
    let items = getCellItemsRowMajor();
    for (let i = findCellItemRowStart(items, bounds.minGy); i < items.length; i++) {
        let item = items[i], gx = item.gx, gy = item.gy;
        if (gy > bounds.maxGy) break;
        if (gx < bounds.minGx || gx > bounds.maxGx || seenItems.has(item)) continue;
        let cell = grid[gy] && grid[gy][gx];
        if (!cell || renderCellItem(cell) !== item || renderCellItemOwner(cell) !== localPlayerId || !isTileVisible(gx, gy)) continue;
        seenItems.add(item);
        consider(entityCandidates, item, gx * TILE + TILE * 0.5, gy * TILE + TILE * 0.5, 0.08, item => { item._gx = gx; item._gy = gy; item._cell = cell; });
    }
    for (let m of goldMines) {
        if (isTileVisible(m.gx, m.gy)) consider(entityCandidates, m, m.x, m.y, 0.06, mine => { mine._isGoldMine = true; });
    }
    for (let m of astarMines) {
        if (isTileVisible(m.gx, m.gy)) consider(entityCandidates, m, m.x, m.y, 0.06, mine => { mine._isAstarMine = true; });
    }

    // (The drawn meshes of what the ground point missed: for a handful of
    // things up close. A box over thousands is a far view: the point decides.)
    let drawnHits = pending.size && pending.size <= 4000 && typeof renderer3dInstance.boxRenderedSources === 'function'
        ? renderer3dInstance.boxRenderedSources(minSx, minSy, maxSx, maxSy, pending)
        : null;
    let newUnits = pointUnits || [];
    let newEntities = [];
    for (let c of unitCandidates) if (c.hit || (drawnHits && drawnHits.has(c.ref))) newUnits.push(c.ref);
    for (let c of entityCandidates) {
        if (!c.hit && !(drawnHits && drawnHits.has(c.ref))) continue;
        if (c.mark) c.mark(c.ref);
        newEntities.push(c.ref);
    }
    const known = _box3dSlotsFor === newUnits && _box3dSlotCount === newUnits.length;
    _box3dSlotsFor = null;
    return { units: newUnits, entities: newEntities, unitSlots: known ? _box3dSlots : null, unitSlotCount: known ? _box3dSlotCount : 0 };
}

function getBackgroundWorldBoundsForRenderMode() {
    return renderDimensionMode === '3d' ? get3DVisibleWorldBounds() : getVisibleWorldBounds(1);
}

function getUnit3DActivity(u) {
    // A unit view (sim_frame.js): the worker's reading of it.
    if (u._frameView) return u._activity();
    let moving = Math.hypot(u.x - u.prevX, u.y - u.prevY) > 0.01;
    if (u.attackFlash > 0) return { mode: 1, amount: 1, target: u.attackTarget || null };
    let state = String(u.workerState || '');
    if ((u.workerType === 'collector' || u.workerType === 'astar_collector') && u.workerTransferCooldown > 0 && u.carryingValue > 0) return { mode: 3, amount: 1, target: u.workerTarget || null };
    if (u.workerType === 'salvager' && u.workerTransferCooldown > 0) return { mode: 4, amount: 1, target: u.workerTarget || null };
    if (!u.workerType || moving) return { mode: 0, amount: moving ? 1 : 0, target: null };
    let hasArrived = !u.path || u.pathIndex >= u.path.length;
    if (u.workerType === 'builder' && (state === 'BUILDING_IN_PLACE' || (state === 'MOVING_TO_BUILD' && hasArrived))) return { mode: 2, amount: 1, target: u.workerTarget || null };
    if (u.workerType === 'healer' && (state === 'HEALING' || (state === 'MOVING_TO_HEAL' && hasArrived))) return { mode: 5, amount: 1, target: u.workerTarget || null };
    if (u.workerType === 'researcher' && (state === 'RESEARCHING' || (state === 'MOVING_TO_RESEARCH' && hasArrived))) return { mode: 6, amount: 1, target: u.workerTarget || null };
    return { mode: 0, amount: 0, target: null };
}

// 3D body colors that differ from the 2D sprite color: healers are red and
// researchers blue, so flying workers read apart from fighters at a glance.
const UNIT_3D_BODY_COLORS = { collector: '#f0a52b', healer_unit: '#d8403a', researcher_unit: '#3f74d8' };
// Riders on (winged) horses: height = width * MOUNT_HEIGHT_RATIO.
const MOUNTED_UNIT_TYPES = new Set(['fast', 'scout', 'flying']);
const MOUNT_HEIGHT_RATIO = 0.87;

function getUnit3DWeaponType(u) {
    let unitType = String(u && u.unitType || '');
    let workerType = String(u && u.workerType || '');
    if (workerType === 'builder' || unitType === 'builder_unit') return 'hammer';
    // Energy grows on farm trees (an axe); A* is dug from mines (a pickaxe).
    if (workerType === 'collector' || unitType === 'collector') return 'axe';
    if (workerType === 'astar_collector' || unitType === 'astar_collector') return 'pickaxe';
    if (workerType === 'salvager' || unitType === 'salvager_unit') return 'cutter';
    if (workerType === 'healer' || unitType === 'healer_unit') return 'healer_staff';
    if (workerType === 'researcher' || unitType === 'researcher_unit') return 'research_orb';
    if (unitType === 'king') return 'king_sword';
    if (unitType === 'boss') return 'great_axe';
    if (unitType === 'tank') return 'warhammer';
    if (unitType === 'fast') return 'dual_blades';
    if (unitType === 'flying') return 'lance';
    if (unitType === 'scout') return 'bow';
    if (unitType === 'mole') return 'claws';
    let styleWeapons = {
        fire: 'fire_staff', water: 'water_staff', ice: 'ice_staff',
        poison: 'poison_staff', laser: 'laser_staff', melee: 'sword'
    };
    return styleWeapons[String(u && u.attackStyle || 'melee')] || 'sword';
}

// Idle pose (mode 7): after a unit has stood still for a moment it settles
// into its role's rest pose (workers sit, mounts graze, flyers hover).
const RENDERER3D_IDLE_DELAY_SECONDS = 1.5;
const RENDERER3D_IDLE_SETTLE_SECONDS = .8;
function _unit3DIdleActivity(u, activity, stillSince) {
    if (activity.mode !== 0 || activity.amount > 0 || u.isSnake) return activity;
    let still = (gameTime + (u._historyGhost ? 0 : tickAlpha) - stillSince) / Math.max(1, TICK_RATE) - RENDERER3D_IDLE_DELAY_SECONDS;
    if (still <= 0) return activity;
    return { mode: 7, amount: Math.min(1, still / RENDERER3D_IDLE_SETTLE_SECONDS), target: null };
}

// Flyers keep an altitude with a slow bob; an attack is a dive.
function _unit3DFlightHeight(u, activity) {
    if (!u.isFlying) return 0;
    let t = (u._historyGhost ? u._historyTick : gameTime + tickAlpha) / Math.max(1, TICK_RATE);
    let height = (u.isWorker ? .36 : .30) + Math.sin(t * 2.2 + (Number(u.id) || 0) * 1.7) * .035;
    if (activity.mode === 1) height -= Math.sin(_unit3DWalkPhase(u, activity)) * .22;
    return height;
}

// A building at work (production, research, a lived-in house), placed on
// the structure object just pushed so it follows its rendered height.
function _pushStructureActivity(objects, entity, flat2d) {
    if (flat2d || entity.underConstruction) return;
    let type = entity.type;
    if (type !== 'house' && type !== 'research' && !(spawnQueueCount(entity) > 0)) return;
    let o = objects[objects.length - 1];
    // Workshops are open yards: activity rises from among their back features.
    // The chimney lip sits at local (.25, 1.055, .22). Rotate it with the house.
    let roof = type === 'house' ? 1.055 : .5;
    let x = o.x, z = o.z;
    if (type === 'house') {
        let c = Math.cos(o.rotationY || 0), s = Math.sin(o.rotationY || 0);
        x += .25 * o.scaleX * c + .22 * o.scaleZ * s;
        z += .22 * o.scaleZ * c - .25 * o.scaleX * s;
    }
    pushStructureActivityFx(entity, x, z, o.y + o.scaleY * roof, get3DRenderOwnerColor(entity.owner));
}

// The build placement preview in 3D: a translucent copy of the structure's
// own model on the hovered tile (red where it cannot be built), with the
// item's 2D icon on its panel. Sizes match the structure passes below.
// Returns false while the icon is still loading (the overlay draws it then).
const RENDERER3D_WORKSHOP_KEYS = new Set(['spawner', 'astar_spawner', 'salvager', 'builder_spawner', 'healer_spawner', 'research']);
function _pushBuildPreview3DObject(objects, preview) {
    let key = preview && preview.key;
    let def = key && BASE_CARD_TYPES[key];
    if (!def || preview.areaCells || key === 'area_upgrader') return false;
    let icon = getItemThumbnailImage(key, RENDERER3D_TOP_TEXTURE_SIZE);
    if (!icon || !icon.complete || !(icon.naturalWidth > 0)) return false;
    let panel = get3DTopTextureCanvas(`buildpreview:${key}`, g => g.drawImage(icon, 0, 0, g.canvas.width, g.canvas.height));
    let ownerColor = get3DRenderOwnerColor(localPlayerId);
    let blocked = !preview.canBuild;
    let object = {
        x: preview.gx + 0.5, y: 0, z: preview.gy + 0.5,
        tint: blocked ? '#ff4a3a' : ownerColor,
        sideTint: blocked ? '#ff4a3a' : (def.color || ownerColor),
        alpha: blocked ? 0.45 : 0.6,
        preserveModelHeight: true,
        topTextureKey: `buildpreview:${key}`,
        topTextureCanvas: panel,
        lightLevel: 1
    };
    if (key.startsWith('barrack_')) {
        Object.assign(object, { modelKey: key, scaleX: 0.98, scaleZ: 0.98, scaleY: get3DStructureModelHeight('barrack') });
    } else if (RENDERER3D_WORKSHOP_KEYS.has(key)) {
        object.statusTextureCanvas = get3DWorkshopSignTexture(key);
        if (!blocked && WORKSHOP_TRIM[key]) object.sideTint = WORKSHOP_TRIM[key];
        Object.assign(object, { modelKey: `spawner_${key}`, scaleX: 0.95, scaleZ: 0.95, scaleY: get3DStructureModelHeight(key) });
    } else if (def.target === 'wall') {
        let portal = !!def.isCloud || key.startsWith('cloud');
        // All turret decks share a height regardless of sight range.
        Object.assign(object, {
            modelKey: `tower_${key}`, scaleX: portal ? 0.96 : 0.82, scaleZ: portal ? 0.96 : 0.82,
            scaleY: 1.05, rotationY: portal || key === 'laser' ? 0 : Math.PI * 0.5,
            preserveModelHeight: true
        });
    } else {
        let farm = key === 'farm' || key === 'astar_farm';
        Object.assign(object, {
            modelKey: `item_${key}`, scaleX: 0.84, scaleZ: 0.84,
            scaleY: key === 'house' ? 0.82 : farm ? 0.72 : 0.14, preserveModelHeight: key === 'house' || farm
        });
    }
    push3DRenderObject(objects, object);
    return true;
}

// Front status display of 3D units (surface 15 of the unit models): a 96px
// pixel-art icon drawn over the owner color, so one texture per state is
// shared by every player. States: 'walk', 'angry', 'work', 'sleep', or a
// queue count (number). Colored features with a dark outline read on any
// owner color.
const RENDERER3D_STATUS_CELL = 8; // 12x12 grid of chunky pixels
// Pixel letters: W white, R red, G green, B pale blue, Y yellow.
const RENDERER3D_STATUS_COLORS = { W: '#ffffff', R: '#ff3b30', G: '#4ee04a', B: '#9cc8ff', Y: '#ffd93a' };
const RENDERER3D_STATUS_FACES = {
    walk: [
        '............',
        '............',
        '............',
        '...WW..WW...',
        '...WW..WW...',
        '............',
        '............',
        '....WWWW....'],
    angry: [
        '............',
        '..R......R..',
        '...RR..RR...',
        '............',
        '...RR..RR...',
        '............',
        '............',
        '....RRRR....',
        '...R....R...'],
    work: [
        '............',
        '............',
        '............',
        '..GGG..GGG..',
        '..G.G..G.G..',
        '............',
        '...G....G...',
        '....GGGG....'],
    sleep: [
        '.......YYYY.',
        '.........Y..',
        '........Y...',
        '.......YYYY.',
        '............',
        '............',
        '..BBB..BBB..',
        '............',
        '............',
        '.....BB.....']
};
// Queue counts: empty white, short green, busy orange, long red.
function get3DQueueCountColor(count) {
    return count <= 0 ? '#ffffff' : count <= 3 ? '#4ee04a' : count <= 8 ? '#ff9a1f' : '#ff3b30';
}
// (A count's badge by what it shows: every count past 99 is the same '99+' (one texture, not one a count:
// a spawner queue's new length drew its text again in a frame).)
function get3DStatusTexture(state) {
    if (typeof state === 'number') state = state > 99 ? 100 : Math.max(0, state | 0);
    return get3DTopTextureCanvas(`status:${state}`, g => {
        let size = g.canvas.width, c = RENDERER3D_STATUS_CELL, pad = 3;
        if (typeof state === 'number') {
            let text = state > 99 ? '99+' : String(state);
            g.font = `900 ${Math.round(size * (text.length > 2 ? 0.46 : text.length > 1 ? 0.62 : 0.74))}px Arial, sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.lineJoin = 'round';
            g.lineWidth = Math.max(4, Math.round(size * 0.12));
            g.strokeStyle = '#10131a';
            g.strokeText(text, size * 0.5, size * 0.55);
            g.fillStyle = get3DQueueCountColor(state);
            g.fillText(text, size * 0.5, size * 0.55);
            return;
        }
        let rows = RENDERER3D_STATUS_FACES[state] || RENDERER3D_STATUS_FACES.walk;
        let cells = [];
        rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (RENDERER3D_STATUS_COLORS[row[x]]) cells.push([x, y, RENDERER3D_STATUS_COLORS[row[x]]]); });
        g.fillStyle = '#10131a';
        for (let [x, y] of cells) g.fillRect(x * c - pad, y * c + c - pad, c + pad * 2, c + pad * 2);
        for (let [x, y, color] of cells) {
            g.fillStyle = color;
            g.fillRect(x * c, y * c + c, c, c);
        }
    });
}
// Fighting (or closing in) is angry, work is content, a settled idle pose
// sleeps; anything else (walking, a short stop) looks ahead. Target fields
// can outlive a fight (a dead target under a new order, a structure's
// attackTarget), so anger needs a live attack order or a recent blow.
const RENDERER3D_ANGRY_LINGER_SECONDS = 1.5;
let renderer3dLastAttackTick; perMatch(() => { renderer3dLastAttackTick = new WeakMap(); });
function getUnit3DStatusState(u, activity) {
    if (u._frameView) return SIM_UNIT_STATUS_NAMES[u._col('status')] || 'walk';
    if (u.attackFlash > 0) renderer3dLastAttackTick.set(u, gameTime);
    let lastAttack = renderer3dLastAttackTick.get(u);
    let recentlyAttacked = lastAttack !== undefined && gameTime - lastAttack < RENDERER3D_ANGRY_LINGER_SECONDS * TICK_RATE;
    let target = u.targetUnit || u.targetBuilding;
    let engaged = u.commandState === CMD_ATTACKING && target && !target.dead && !(target.energy <= 0);
    if (recentlyAttacked || engaged) return 'angry';
    if (activity.mode >= 2 && activity.mode <= 6) return 'work';
    if (activity.mode === 7) return 'sleep';
    return 'walk';
}

// The unit a barrack or worker building produces, a small still miniature
// among the yard's back features (3D only): the unit at the front of the
// queue, else the building's own unit type. Its front display shows the
// queued count (also 0). Cached per building; call right after the
// building's object was pushed.
let renderer3dProductionGhosts; perMatch(() => { renderer3dProductionGhosts = new WeakMap(); });
// Placement per yard style: Defence3Renderer3D.workshopMiniature.
const RENDERER3D_WORKSHOP_MINIATURE_FALLBACK = { x: 0, y: .112, z: -.30, yaw: 0 };
function _get3DWorkshopMiniature(modelKey) {
    let R = typeof window !== 'undefined' ? window.Defence3Renderer3D : null;
    return (R && R.workshopMiniature && R.workshopMiniature(modelKey)) || RENDERER3D_WORKSHOP_MINIATURE_FALLBACK;
}
// Shared by the animated preview and the column mesh/atlas. Only plain
// model inputs cross the worker boundary, never game objects or textures.
function productionMiniature(parent, type, parentWidth, parentHeight) {
    const stats = BASE_UNIT_STATS[type];
    if (!stats) return null;
    const stand = _get3DWorkshopMiniature(parent);
    const resting = type === 'healer_unit' && parent === 'spawner_healer_spawner';
    const width = resting ? .31 : stand.job ? .19 : ['fast','scout','flying'].includes(type) ? .2 : .16;
    const footprint = Math.max(.2, Math.min(1.5, (2 * (stats.r || 8) - 1) * 1.4 / TILE));
    let height = MOUNTED_UNIT_TYPES.has(type) ? width * MOUNT_HEIGHT_RATIO : width * Math.max(.48, footprint * 1.45) / footprint;
    if (parent.startsWith('spawner_')) height = Math.min(height, (.65 - stand.y) * parentHeight / 1.2);
    return {
        parent, parentWidth, parentHeight, modelKey: 'unit_' + type,
        scaleX: width, scaleZ: width, scaleY: resting ? .28 : stand.job ? .25 : height,
        animationMode: stand.mode || 0,
        weaponType: resting ? 'cot' : stand.job || getUnit3DWeaponType({ unitType: type, attackStyle: stats.attackStyle }),
        isFlying: !!stats.isFlying, isWorker: !!stats.isWorker
    };
}
function _pushProductionGhost(objects, entity, flat2d) {
    if (flat2d || !entity || entity.underConstruction || !(entity.energy > 0) || entity._historyGhost) return;
    let building = objects[objects.length - 1];
    if (!building) return;
    let queue = Array.isArray(entity.spawnQueue) ? entity.spawnQueue : null;
    let entry = queue && queue.length ? queue[0] : null;
    let type = (entry && typeof entry === 'object' && entry.unitType) || getSpawnerFallbackUnitType(entity);
    let stats = BASE_UNIT_STATS[type];
    if (!stats) return;
    let cache = renderer3dProductionGhosts.get(entity);
    if (!cache || cache.type !== type || cache.owner !== entity.owner) {
        const stand = _get3DWorkshopMiniature(building.modelKey);
        let temp = [];
        push3DRenderObject(temp, {
            ...productionMiniature(building.modelKey, type, building.scaleX, building.scaleY),
            x: building.x, y: building.y, z: building.z,
            walkPhase: (building.x * 2.4 + building.z * 1.7) % (2 * Math.PI),
            preserveModelHeight: true,
            renderShape: 'cylinder',
            tint: get3DRenderOwnerColor(entity.owner),
            sideTint: UNIT_3D_BODY_COLORS[type] || stats.color || get3DRenderOwnerColor(entity.owner),
            topTextureKey: `unit:${type}:${entity.owner}:`,
            topTextureCanvas: get3DUnitTopTexture(type, entity.owner)
        });
        cache = { type, owner: entity.owner, object: temp[0], stand, litVersion: -1, litGrid: null };
        renderer3dProductionGhosts.set(entity, cache);
    }
    let o = cache.object, stand = cache.stand;
    o.x = building.x + stand.x * building.scaleX;
    o.z = building.z + stand.z * building.scaleZ;
    o.y = building.y + building.scaleY * stand.y;
    o.rotationY = stand.yaw;
    o.statusTextureCanvas = get3DStatusTexture(queue ? queue.length : 0);
    if (cache.litVersion !== visibilityVersion || cache.litGrid !== visibilityGrid) {
        _relight3DObject(o, null, o.baseTint, o.baseSideTint, false);
        cache.litVersion = visibilityVersion;
        cache.litGrid = visibilityGrid;
    }
    _touch3DPanel(o.topTextureCanvas);
    objects.push(o);
}

// Structures barely change, but the scene is rebuilt every frame. Reuse a
// structure's render object (relit every frame) while nothing it depends on
// changed: view mode, facing, whether a unit stands on its
// tile, and it is not flashing, waiting for its exact panel or easing its
// height (the last two builds differed). Panels refresh every 1-4 ticks.
// The entry lives on the entity (entity._r3dStatic): a property read per
// structure per frame instead of a WeakMap lookup.
let renderer3dStaticFrame; perMatch(() => { renderer3dStaticFrame = { occupied: null, flat2d: false, overlapNowMs: 0, overlapFadeKeys: null }; });

// Tiles holding a visible unit this frame (tile index keys), stamped per
// frame instead of filling a new Set with every visible unit.
let renderer3dOccupiedTiles; perMatch(() => { renderer3dOccupiedTiles = {
    stamps: new Uint32Array(0),
    stamp: 0,
    begin(size) {
        if (this.stamps.length !== size) { this.stamps = new Uint32Array(size); this.stamp = 0; }
        if (++this.stamp >= 0xffffffff) { this.stamps.fill(0); this.stamp = 1; }
    },
    add(key) { if (key >= 0 && key < this.stamps.length) this.stamps[key] = this.stamp; },
    has(key) { return this.stamps[key] === this.stamp; }
}; });

// A unit's cached 3D object lives on the unit itself (u._r3d: a property
// read instead of a WeakMap lookup per unit per frame; not simulation state).

// Full unit object rebuilds per unit, in ticks (see build3DFrameData): at
// least every 3 ticks, and with big armies so that about 1000 units rebuild
// per tick (panel contents such as health bars then lag a little more;
// facing, activity and status icons still update every tick).
const UNIT_3D_REBUILD_TICKS_MIN = 3;
let UNIT_3D_REBUILD_TICKS; perMatch(() => { UNIT_3D_REBUILD_TICKS = UNIT_3D_REBUILD_TICKS_MIN; });

// UNIT LAYER (3D)
// Between ticks a unit's 3D object changes only by interpolation: its
// position (a straight line from the previous tick's), its walk cycle
// (linear in time) and a flyer's bob (a sine of time). On a tick (or when
// the view needs it) the frame builder puts every unit whose object is
// stable into the layer: the renderer uploads it once, and on the frames
// until the next tick draws it again with the interpolation done on the GPU
// (see renderer3d.js, drawUnitLayer), so those frames skip the per-unit work.
// Units whose look changes within a tick (damage flash, a panel not ready
// yet, transparency) stay on the per-frame path. ?unitlayer=0 disables it.
const RENDERER3D_UNIT_LAYER_ENABLED = (() => {
    try { return new URLSearchParams(location.search).get('unitlayer') !== '0'; } catch { return true; }
})();
let renderer3dUnitLayer; perMatch(() => { renderer3dUnitLayer = null; });
let renderer3dUnitLayerVersion; perMatch(() => { renderer3dUnitLayerVersion = 0; });
// Frames that reused the layer / built it, and why a build was needed.
let renderer3dUnitLayerStats; perMatch(() => { renderer3dUnitLayerStats = { reuse: 0, build: 0, why: {} }; });
// Period of the flyer bob's time argument (2.2 rad per second of game time).
const UNIT_LAYER_FLY_PERIOD = Math.PI * 2 / 2.2 * 1000;

// _unit3DWalkPhase as base + rate * tickAlpha (exact where it is linear).
function _unit3DWalkPhaseLinear(u, activity, out) {
    if (activity.mode === 1) {
        let b = (8 - Number(u.attackFlash || 0)) / 8;
        if (b >= 1) { out[0] = Math.PI; out[1] = 0; }
        else if (b <= -1 / 8) { out[0] = 0; out[1] = 0; }
        else { out[0] = Math.max(0, b) * Math.PI; out[1] = Math.PI / 8; }
        return out;
    }
    out[0] = ((Number(u.id) || 0) * 2.399) % (Math.PI * 2);
    out[1] = 0; // Continuous cyclic motion is evaluated on the GPU.
    return out;
}
const _unitLayerPhase = [0, 0];

// A cached unit object set up for the layer from the worker's record: the
// tick's position and the offset back, facing, activity, walk phase, status
// icon and light (as layerCollect and _refreshUnit3DObject would).
function _layerWriteFromVis(u, cached, F, sl, statusCanvases, offX, offZ) {
    let o = cached.object;
    _pin3DPanelToLayer(o.topTextureCanvas, renderer3dUnitLayerVersion);
    let cx = u.x / TILE + offX, cz = u.y / TILE + offZ;
    o.x = o._cx = cx; o.z = o._cz = cz;
    o._pdx = (u.prevX - u.x) / TILE; o._pdz = (u.prevY - u.y) / TILE;
    o.rotationY = F.facing[sl];
    o.statusTextureCanvas = statusCanvases[F.status[sl] | 0] || null;
    if (u.isSnake) {
        o._phaseRate = 0; o._flyOn = 0; o._flySeed = 0;
    } else {
        let mode = F.mode[sl];
        o.animationMode = mode;
        o.moveAmount = F.amount[sl];
        o.walkPhase = F.phase[sl]; o._phaseRate = F.prate[sl];
        o.y = cached.baseY + (u.isFlying ? (u.isWorker ? .36 : .30) : 0);
        o._flyOn = u.isFlying ? 1 : 0;
        o._flySeed = ((Number(u.id) || 0) * 1.7) % (Math.PI * 2);
    }
    // Light where it is at the tick (as _relight3DObject; no shadow
    // direction: the layer is not used with drop shadows).
    let level = 1;
    if (!fullVisibility) {
        let gx = Math.floor(cx), gy = Math.floor(cz);
        let row = visibilityGrid[gy];
        let raw = Math.max((row && row[gx]) || 0, F.light[sl]);
        level = Math.max(0, Math.min(1, raw / VISIBILITY_LIGHT_NORMALIZATION_RANGE));
    }
    if (o.lightLevel !== level || o._litFor !== cached.tint) {
        o.tint = _getCachedLitTint(cached.tint || '#c8ced8', level);
        o.sideTint = _getCachedLitTint(cached.sideTint || cached.tint || '#c8ced8', level);
        o.lightLevel = level;
        o._litFor = cached.tint;
    }
    o.historyGhost = false;
    // Drop shadows (Simple shadows) lean away from the light at its tile.
    if (_simpleShadows && !fullVisibility) {
        let dir = _shadowDirAt(cx, cz, _shadowDirScratch);
        o.shadowDirX = dir.x; o.shadowDirZ = dir.z;
        o.shadowLength = Math.max(0.6, Math.min(2.4, 1 + (1 - level) * 0.9));
    }
}
let _simpleShadows; perMatch(() => { _simpleShadows = false; });

// UNIT RENDER SLOTS (3D, with the simulation worker)
// Each living unit has a render slot (the worker's record says which). A
// slot keeps what the unit layer needs that changes only with the unit's
// panel or the view: model, scales, height, base colours, panel. A layer
// build then reads the worker's records and these typed arrays in one
// loop, without touching the unit objects; a unit goes through the
// per-object path (which refills its slot) only when its slot is not valid.
// (By row: a slot's row is made at its first fill (_uSlotRow; S.ix[slot] - 1, -1 none), rows only for the units drawn
// this way, near the camera. By slot, the arrays were 259 bytes a slot up to the highest slot seen: ~250 MB grown by
// doubling in the first 3D frame of a 300k-unit match, and the GC after it (a 114 ms frame).)
let _uSlot; perMatch(() => { _uSlot = { cap: 0, rows: 0, ix: null, ixN: 0 }; });
function _uSlotRow(slot) {
    let S = _uSlot;
    if (slot >= S.ixN) {
        let F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
        let n = Math.max(1024, S.ixN * 2, slot + 1, F && F.sig ? F.sig.length : 0), ix = new Int32Array(n);
        if (S.ix) ix.set(S.ix);
        S.ix = ix; S.ixN = n;
    }
    let r = S.ix[slot] - 1;
    if (r >= 0) return r;
    r = S.rows++;
    _uSlotGrow(r);
    S.ix[slot] = r + 1;
    return r;
}
function _uSlotGrow(slot) {
    if (slot < _uSlot.cap) return;
    let cap = Math.max(1024, _uSlot.cap * 2, slot + 1);
    let grow = (Type, old, per = 1) => { let a = new Type(cap * per); if (old) a.set(old); return a; };
    _uSlot.valid = grow(Uint8Array, _uSlot.valid);
    _uSlot.id = grow(Float64Array, _uSlot.id);
    _uSlot.sig = grow(Float32Array, _uSlot.sig);
    _uSlot.view = grow(Int32Array, _uSlot.view);
    _uSlot.label = grow(Uint8Array, _uSlot.label);
    _uSlot.labelShown = grow(Uint8Array, _uSlot.labelShown);
    _uSlot.texVer = grow(Float64Array, _uSlot.texVer);
    _uSlot.lod = grow(Uint8Array, _uSlot.lod);
    _uSlot.flags = grow(Uint8Array, _uSlot.flags);
    _uSlot.dim = grow(Float32Array, _uSlot.dim, 4);    // sx, sy, sz, y
    // The last record written for the slot and the inputs it came from
    // (U_SLOT_KEY_N values): an unchanged unit (idle) reuses it.
    _uSlot.rec = grow(Float32Array, _uSlot.rec, 28);
    _uSlot.inKey = grow(Float64Array, _uSlot.inKey, U_SLOT_KEY_N);
    _uSlot.rgb = grow(Uint8Array, _uSlot.rgb, 6);      // tint r g b, side r g b (0-255)
    _uSlot.kind = _uSlot.kind || []; _uSlot.kindLod = _uSlot.kindLod || []; _uSlot.kindLod2 = _uSlot.kindLod2 || []; _uSlot.panel = _uSlot.panel || [];
    _uSlot.cap = cap;
}
const U_SLOT_FLYING = 1, U_SLOT_WORKER = 2, U_SLOT_SNAKE = 4, U_SLOT_MOTION = 8;
const U_SLOT_KEY_N = 12;
// Camera state for levels of detail: bumped when the LOD camera changes.
let _uLodCamStamp, _uLodCamKey; perMatch(() => { _uLodCamStamp = 0; _uLodCamKey = ''; });

// After the per-object path put a unit's object in the layer: its slot.
function _uSlotFill(slot, u, o, cached, sig, view) {
    if (!(slot >= 0)) return;
    let r = _uSlotRow(slot);
    let kind = renderer3dInstance && renderer3dInstance.getFigureMeshKey(o) ? o._r3dKind : null;
    let tint = _parseHexColor(cached.tint || '#c8ced8'), side = _parseHexColor(cached.sideTint || cached.tint || '#c8ced8');
    if (!kind || !tint || !side || !o.topTextureCanvas) { _uSlot.valid[r] = 0; return; }
    let S = _uSlot;
    S.valid[r] = 1; S.id[r] = u.id; S.sig[r] = sig; S.view[r] = view;
    S.label[r] = u.isSnake ? 2 : (cached.label ? 1 : 0);
    S.labelShown[r] = cached.label ? 1 : 0;
    S.texVer[r] = o.topTextureCanvas._textureVersion || 0;
    S.lod[r] = o._r3dLod | 0;
    S.flags[r] = (u.isFlying ? U_SLOT_FLYING : 0) | (u.isWorker ? U_SLOT_WORKER : 0) | (u.isSnake ? U_SLOT_SNAKE : 0)
        | (u.isSnake ? U_SLOT_MOTION : 0);
    let d = r * 4;
    S.dim[d] = o.scaleX; S.dim[d + 1] = o.scaleY; S.dim[d + 2] = o.scaleZ;
    S.dim[d + 3] = u.isSnake ? o.y : cached.baseY + (u.isFlying ? (u.isWorker ? .36 : .30) : 0);
    let c = r * 6;
    S.rgb[c] = tint.r; S.rgb[c + 1] = tint.g; S.rgb[c + 2] = tint.b; S.rgb[c + 3] = side.r; S.rgb[c + 4] = side.g; S.rgb[c + 5] = side.b;
    S.inKey[r * U_SLOT_KEY_N] = NaN;   // the cached record is stale
    S.kind[r] = kind;
    S.kindLod[r] = kind + ':lod';
    S.kindLod2[r] = kind + ':lod2';
    S.panel[r] = o.topTextureCanvas;
}

// A lit colour channel as _getCachedLitTint and the renderer produce it.
function _litChannel(c255, bucket) {
    if (bucket >= 24) return c255 / 255;
    let mul = 0.28 + (bucket / 24) * 0.72;
    return Math.max(0, Math.min(255, Math.round(c255 * mul))) / 255;
}
// _litChannel for each light bucket (0-24) and channel value (0-255).
const _LIT_LUT = (() => {
    let t = new Float32Array(25 * 256);
    for (let b = 0; b < 25; b++) for (let c = 0; c < 256; c++) t[b * 256 + c] = _litChannel(c, b);
    return t;
})();
const _uRec = new Float32Array(28);
// Debug: why units leave the unit layer's fast path (window.__unitSlowWhy).
let _dbgStats; perMatch(() => { _dbgStats = null; });
let _uSlotVisIndex; perMatch(() => { _uSlotVisIndex = -1; });

// Whether a unit's object can be drawn from the layer until the next tick.
function _unitLayerEligible(u, cached, o) {
    return !!(cached && cached.object === o && !cached.dynamic && !getDamageFlashState(u) && o.alpha >= 0.999
        && o.topTextureCanvas && !u._historyGhost);
}

// Per-tick part of a unit's 3D object, between full rebuilds: activity,
// facing and movement, and the status icon (as the rebuild computes them).
function _refreshUnit3DObject(u, o, cached) {
    cached.refreshTick = gameTime;
    let activity = getUnit3DActivity(u);
    if (activity.mode !== 0 || activity.amount > 0) cached.stillSince = gameTime;
    activity = _unit3DIdleActivity(u, activity, cached.stillSince);
    cached.activity = activity;
    let facingX = Number(u.vx) || 0, facingY = Number(u.vy) || 0;
    if (activity.target && Number.isFinite(activity.target.x) && Number.isFinite(activity.target.y)) {
        facingX = activity.target.x - u.x; facingY = activity.target.y - u.y;
    }
    o.rotationY = Math.atan2(facingX, facingY || 0.0001) || 0;
    o.moveAmount = Math.max(0, Math.min(1, activity.amount || Math.min(1, Math.hypot(u.x - u.prevX, u.y - u.prevY) / Math.max(.01, TILE * .025)) || 0));
    o.animationMode = Math.max(0, Math.min(7, Math.floor(Number(activity.mode) || 0)));
    o.statusTextureCanvas = u._historyGhost ? null : (get3DStatusTexture(getUnit3DStatusState(u, activity)) || null);
}

function _unit3DWalkPhase(u, activity) {
    return activity.mode === 1
        ? Math.max(0, Math.min(1, (8 - Number(u.attackFlash || 0) + (u._historyGhost ? 0 : tickAlpha)) / 8)) * Math.PI
        : ((Number(u.id) || 0) * 2.399) % (Math.PI * 2);
}

// Lighting of an object at its current position, exactly as
// push3DRenderObject derives it (for objects without light overrides).
// `sourceLight`, when given, is the unit's own light this tick.
function _relight3DObject(o, source, baseTint, baseSideTint, flat2d, sourceLight) {
    let ox = o.x, oz = o.z, gx = Math.floor(ox), gy = Math.floor(oz);
    let remembered = !!(source && source._historyGhost);
    let lightGrid = remembered ? getRenderVisibilityGrid() : visibilityGrid;
    let lightRawCenter = fullVisibility ? VISIBILITY_LIGHT_NORMALIZATION_RANGE : ((lightGrid[gy] && lightGrid[gy][gx]) || 0);
    if (!fullVisibility && source && source.unitType) {
        lightRawCenter = Math.max(lightRawCenter, sourceLight === undefined ? getVisualUnitSourceLight(source) : sourceLight);
    }
    let lightLevel = fullVisibility ? 1 : Math.max(0, Math.min(1, lightRawCenter / VISIBILITY_LIGHT_NORMALIZATION_RANGE));
    let shadowDirX = DEFAULT_SHADOW_DIR_X, shadowDirZ = DEFAULT_SHADOW_DIR_Y;
    if (!fullVisibility && !flat2d) {
        const dir = _shadowDirAt(ox, oz, _shadowDirScratch);
        shadowDirX = dir.x; shadowDirZ = dir.z;
    }
    let finalLightLevel = Math.max(0, Math.min(1, lightLevel));
    o.tint = _getCachedLitTint(baseTint || '#c8ced8', finalLightLevel);
    o.sideTint = _getCachedLitTint(baseSideTint || baseTint || '#c8ced8', finalLightLevel);
    o.lightLevel = finalLightLevel;
    o.historyGhost = remembered;
    o.shadowDirX = shadowDirX;
    o.shadowDirZ = shadowDirZ;
    o.shadowLength = Math.max(0.6, Math.min(2.4, 1 + (1 - lightLevel) * 0.9));
}

// Whether a structure's panel shows its level (per thing in 3D: distance).
function _static3DLabelShown(entity) {
    return renderer3dStaticFrame.flat2d ? false : !!(entity && entity.textCanvas && shouldShowBuildingLevels(entity));
}

// Frames drawn since the simulation's tick changed (build3DFrameData).
const STATIC_SIG_SLICES = 3;
let _staticSigPhase, _staticSigTick; perMatch(() => { _staticSigPhase = 0; _staticSigTick = -1; });
function _reuseStatic3DObject(target, entity, gx, gy) {
    let entry = entity._r3dStatic;
    let age = entry ? gameTime - entry.tick : -1;
    // (Waiting for its panel, with no raster left this frame: its object as it is (its stand-in), not built again only
    // to get the stand-in again. Built anew each frame, a first sweep over a base rebuilt hundreds a frame for a
    // second while 6 a frame got their panels. Still drawn a frame at a time (dynamic): not in the layer.)
    const waiting = !!(entry && entry.dynamic && entry.fallback && !entry.moving
        && (renderer3dExactTextureBuildsRemaining <= 0 || renderer3dExactTextureTimeRemaining <= 0));
    if (!entry || (entry.dynamic && !waiting) || age < 0 || age >= entry.maxAge
        || entry.view !== renderer3dStaticFrame.view
        || entry.statusOpacity !== entity._r3dStatusOpacity
        || entry.label !== _static3DLabelShown(entity)
        || entry.angle !== entity.angle
        || (entry.object.overlapFadeKey !== undefined && entry.occupied !== renderer3dStaticFrame.occupied.has(gy * GRID_W + gx))
        || getDamageFlashState(entity)) return false;
    // Its panel's inputs (health, progress, aim...), checked once per tick:
    // unchanged, the structure is kept however long. Not all structures in
    // the tick's first frame (hundreds of signatures and the redrawn panels
    // of those that changed: that frame took twice as long as the others,
    // twenty times a second): by tile, a third of them in each of the
    // tick's first three frames (STATIC_SIG_SLICES; at fewer frames a tick
    // the rest with the next tick, never more than a tick late).
    if (entry.sigTick !== gameTime && ((gx * 7 + gy * 13) % STATIC_SIG_SLICES <= _staticSigPhase || entry.sigTick < gameTime - 1)) {
        if (get3DExact2DVisualSignature(entity, false) !== entry.sig) return false;
        entry.sigTick = gameTime;
    }
    // Structures do not move: their light changes only with the grid.
    let object = entry.object;
    let panel = object.topTextureCanvas;
    if (panel && panel._textureVersion !== entry.textureVersion) return false; // recycled
    _touch3DPanel(panel);
    // A reused (lowered) structure keeps its height state alive; otherwise the
    // state is pruned and the structure pops back to full height at once.
    if (object.overlapFadeKey !== undefined) {
        let fadeState = renderer3dOverlapFadeState.get(object.overlapFadeKey);
        if (!fadeState) return false;
        fadeState.lastSeenMs = fadeState.lastUpdateMs = renderer3dStaticFrame.overlapNowMs;
        renderer3dStaticFrame.overlapFadeKeys.add(object.overlapFadeKey);
    }
    if (entry.litVersion !== visibilityVersion || entry.litGrid !== visibilityGrid) {
        _relight3DObject(object, entity, object.baseTint, object.baseSideTint, renderer3dStaticFrame.flat2d);
        entry.litVersion = visibilityVersion;
        entry.litGrid = visibilityGrid;
    }
    target.push(object);
    _staticReuseHit = !waiting;
    return true;
}

function _rememberStatic3DObject(target, entity, gx, gy, fallbackTexture) {
    let object = target[target.length - 1];
    let entry = entity._r3dStatic;
    let easing = !!(entry && entry.object.scaleY !== object.scaleY);
    entity._r3dStatic = ({ object, tick: gameTime, angle: entity.angle,
        textureVersion: object.topTextureCanvas ? object.topTextureCanvas._textureVersion : undefined,
        litVersion: visibilityVersion, litGrid: visibilityGrid,
        // Kept while its panel signature holds (see _reuseStatic3DObject);
        // rebuilt now and then anyway (spread by tile).
        maxAge: 200 + ((gx * 7 + gy * 13) & 31),
        sig: get3DExact2DVisualSignature(entity, false), sigTick: gameTime,
        view: renderer3dStaticFrame.view,
        label: _static3DLabelShown(entity), statusOpacity: entity._r3dStatusOpacity,
        occupied: renderer3dStaticFrame.occupied.has(gy * GRID_W + gx),
        fallback: !!fallbackTexture, moving: easing || !!getDamageFlashState(entity),
        dynamic: fallbackTexture || easing || !!getDamageFlashState(entity) });
}

// ---- Flat (2D view) sprites -------------------------------------------
// The 2D view needs only a position, footprint, light and panel per sprite.
// Units, projectiles and particles write those straight into the renderer's
// typed instance batch instead of building scene objects; structures reuse
// their cached scene objects (pushObject).
let renderer3dFlatBatch; perMatch(() => { renderer3dFlatBatch = null; });
let renderer3dFxBatch; perMatch(() => { renderer3dFxBatch = null; });
let renderer3dFlatGeneration; perMatch(() => { renderer3dFlatGeneration = 0; });
// Per unit: the panel and own light source of the current tick.
let renderer3dFlatUnits; perMatch(() => { renderer3dFlatUnits = new WeakMap(); });

function _getRenderer3DFlatBatch() {
    if (!renderer3dFlatBatch) renderer3dFlatBatch = new window.Defence3Renderer3D.FlatSpriteBatch();
    renderer3dFlatBatch.reset();
    return renderer3dFlatBatch;
}

// push3DRenderObject's light level for a sprite at (x, z) in tiles.
function _flatLightAt(x, z, sourceLight, remembered) {
    if (fullVisibility) return 1;
    let gx = Math.floor(x), gy = Math.floor(z);
    let lightGrid = remembered ? getRenderVisibilityGrid() : visibilityGrid;
    let row = lightGrid[gy];
    let raw = (row && row[gx]) || 0;
    if (sourceLight > raw) raw = sourceLight;
    return Math.max(0, Math.min(1, raw / VISIBILITY_LIGHT_NORMALIZATION_RANGE));
}

// Returns false when the unit has no exact panel (the caller then builds a
// scene object). Like the 3D cache, tick data may be one tick old for half
// of the units, which halves panel lookups on tick frames.
function _pushFlatUnit(batch, u, x, z, view) {
    let state = renderer3dFlatUnits.get(u);
    let age = state ? gameTime - state.tick : -1;
    if (!state || state.view !== view || state.generation !== renderer3dFlatGeneration || state.fallback
        || state.panel._textureVersion !== state.version
        || !(age === 0 || (age === 1 && ((u.id + gameTime) & 1) === 1))) {
        let panel = get3DExact2DTexture(u, true);
        if (!panel || !panel._flatWorldSize) return false;
        if (!state) renderer3dFlatUnits.set(u, state = {});
        state.tick = gameTime;
        state.view = view;
        state.generation = renderer3dFlatGeneration;
        state.panel = panel;
        state.version = panel._textureVersion;
        state.fallback = renderer3dExactTextureFallback;
        state.sourceLight = fullVisibility ? 0 : getVisualUnitSourceLight(u);
    }
    let panel = state.panel, size = panel._flatWorldSize;
    _touch3DPanel(panel);
    let remembered = !!u._historyGhost;
    let light = _flatLightAt(x, z, state.sourceLight, remembered);
    if (remembered) light *= 0.65;
    if (renderTeamColorsOnly) {
        const c = state.teamColor === u.owner ? state.teamRgb : (state.teamColor = u.owner, state.teamRgb = _ownerRgb01(u.owner));
        batch.push(x, z + (panel._flatOffsetZ || 0), size, size, c[0] * light, c[1] * light, c[2] * light, u._r3dDetailBlend ?? 1, 0, panel);
    } else batch.push(x, z + (panel._flatOffsetZ || 0), size, size, light, light, light, u._r3dDetailBlend ?? 1, 0, panel);
    return true;
}

// Debug: when window.__r3dPhases is an object, build3DFrameData adds the
// time of each of its phases to it (ms), per kind of frame.
function _r3dPhase(name, t0) {
    let P = typeof window !== 'undefined' ? window.__r3dPhases : null;
    if (!P) return 0;
    let now = performance.now();
    if (t0) P[name] = (P[name] || 0) + (now - t0);
    return now;
}

// Army-scale presentation owns only packed visual records, never simulation
// state. Two buffers retain structures and units across frames; only changed
// pages upload on a tick. Shader interpolation also handles stopping/teleports.
let rendererScaleCache; perMatch(() => { rendererScaleCache = null; });
let rendererScaleActive; perMatch(() => { rendererScaleActive = false; });
let rendererChunkCache; perMatch(() => { rendererChunkCache = null; });
function getChunkRenderView(view, bounds, flat2d) {
    if (!rendererChunkCache || rendererChunkCache.grid !== view.grid) rendererChunkCache = { grid: view.grid, lists: new Map() };
    const result = { ...view }, columns = Math.ceil(GRID_W / 16);
    // Match the detailed layers' overscan, plus one whole chunk for bodies
    // and interpolation. Query results preserve the original painter order.
    const padX = Math.max(4, Math.ceil((bounds.maxGx - bounds.minGx) * .3)) + 16;
    const padY = Math.max(4, Math.ceil((bounds.maxGy - bounds.minGy) * .3)) + 16;
    const x0 = Math.max(0, Math.floor((bounds.minGx - padX) / 16));
    const y0 = Math.max(0, Math.floor((bounds.minGy - padY) / 16));
    const x1 = Math.min(columns - 1, Math.floor((bounds.maxGx + padX) / 16));
    const y1 = Math.min(Math.ceil(GRID_H / 16) - 1, Math.floor((bounds.maxGy + padY) / 16));
    // The live units: from the frame's columns (a tight pass, ~1 ms for 200k
    // units, once per tick and view) in their list's order; an index of
    // buckets rebuilt each tick through the units' views took ~100 ms.
    const F = view.units === units && typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    if (F && view.units.length >= 5000) {
        const detailCull = typeof flat2d === 'boolean';
        const key = gameTime + '|' + view.units.length + '|' + (detailCull ? _detailViewKey(flat2d) : [x0,y0,x1,y1].join('|'));
        let U = rendererChunkCache.liveUnits;
        if (!U || U.key !== key || U.frame !== F || U.list !== view.units) {
            const list = view.units, ord = F.order, X = F.x, Y = F.y, PX = F.px, PY = F.py, n = Math.min(F.count, list.length);
            const minX = x0 * 16 * TILE, minY = y0 * 16 * TILE, maxX = (x1 + 1) * 16 * TILE, maxY = (y1 + 1) * 16 * TILE;
            // (Two slot buffers in turn: the last tick's may still be read. The views' lists the same way: a new array a
            // rebuild (~35 a second, ~1100 views each in a close battle view) was a large share of the page's garbage.)
            const C2 = rendererChunkCache, which = C2.slotFlip = !C2.slotFlip;
            const out = which ? (C2.queryA || (C2.queryA = [])) : (C2.queryB || (C2.queryB = []));
            out.length = 0;
            let outS = which ? C2.slotsA : C2.slotsB;
            if (!outS || outS.length < n) { outS = new Int32Array(Math.max(1024, Math.ceil(n * 1.25))); if (which) C2.slotsA = outS; else C2.slotsB = outS; }
            const R = renderer3dInstance, M = detailCull ? R.tmpViewProjection : null;
            const projectionScale = detailCull ? (flat2d ? camera.zoom * TILE : R.lodProjectionScale) : 0;
            const sx = detailCull ? viewW / R.cssWidth : 1, sy = detailCull ? viewH / R.cssHeight : 1;
            // The presentation worker builds immutable buckets with the frame.
            // Camera frames only inspect nearby buckets, never rebuild an index
            // over the whole army. Old/non-worker frames use the linear fallback.
            const B = detailCull && F.renderBuckets;
            let candidates = null, nCand = 0;
            if (B && B.columns === columns && B.rows === Math.ceil(GRID_H / 16) && B.tile === TILE) {
                // (A scratch kept, the bucket entries' indices: at most every unit of the frame.)
                if (!C2.cand || C2.cand.length < n) C2.cand = new Int32Array(Math.max(1024, Math.ceil(n * 1.25)));
                candidates = C2.cand;
                const motionPad = (F.renderMotionPad || 0) / TILE;
                for (let b = 0; b < B.head.length; b++) {
                    if (B.head[b] < 0) continue;
                    const x = (b % B.columns + .5) * 16, z = (Math.floor(b / B.columns) + .5) * 16;
                    const radius = 10 + Math.max(B.motion[b], motionPad);
                    const w = M[3] * x + M[11] * z + M[15], dw = radius * (Math.abs(M[3]) + Math.abs(M[11]));
                    // A bucket can contain a king or boss. Use the same
                    // maximum footprint as the per-unit 3D test below.
                    if (w + dw <= 0 || (flat2d ? .9 : 1.5) * projectionScale / (flat2d ? 1 : Math.max(.01, w - dw)) < (flat2d ? UNIT_DETAIL_MIN_PX : 8) * .85) continue;
                    const cx = M[0] * x + M[8] * z + M[12], cy = M[1] * x + M[9] * z + M[13];
                    if (Math.abs(cx) > sx * w + radius * (Math.abs(M[0]) + Math.abs(M[8])) + sx * dw
                        || Math.abs(cy) > sy * w + radius * (Math.abs(M[1]) + Math.abs(M[9])) + sy * dw) continue;
                    for (let k = B.head[b]; k >= 0; k = B.next[k]) { if (nCand >= candidates.length) { const g = new Int32Array(candidates.length * 2); g.set(candidates); candidates = C2.cand = g; } candidates[nCand++] = k; }
                }
                if (flat2d) candidates.subarray(0, nCand).sort(); // 3D uses depth, not painter order. (Int32: numeric order.)
            }
            const count = candidates ? nCand : n;
            for (let i = 0; i < count; i++) {
                const k = candidates ? candidates[i] : i;
                const s = ord[k], x = X[s], y = Y[s], px = PX[s], py = PY[s];
                if ((x < minX && px < minX) || (x >= maxX && px >= maxX) || (y < minY && py < minY) || (y >= maxY && py >= maxY)) continue;
                if (detailCull) {
                    // Conservative swept sphere: keep both tick endpoints and
                    // any interpolated model crossing the viewport. Far glyphs
                    // stay in the GPU column draw, without JS entity visits.
                    const wx = (x + px) / (2 * TILE), wz = (y + py) / (2 * TILE);
                    const radius = 1 + (Math.abs(x - px) + Math.abs(y - py)) / TILE;
                    const w = M[3] * wx + M[11] * wz + M[15];
                    if (w + radius <= 0) continue;
                    const size = Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/TILE));
                    if (size * projectionScale / (flat2d ? 1 : Math.max(.01, w - radius)) < (flat2d ? UNIT_DETAIL_MIN_PX : 8) * .85) continue;
                    const cx = M[0] * wx + M[8] * wz + M[12], cy = M[1] * wx + M[9] * wz + M[13];
                    const margin = radius * (Math.abs(M[0]) + Math.abs(M[8]) + Math.abs(M[1]) + Math.abs(M[9]) + 1);
                    if (Math.abs(cx) > w * sx + margin || Math.abs(cy) > w * sy + margin) continue;
                }
                outS[out.length] = s;
                // (Its view by its slot: list[k] is _pageSlotViews[ord[k]], and the first read of the page's
                // lazy list filled the whole list (every unit) each tick, sim_client.js _simPageUnitListFill.)
                out.push(pageSlotView(s));
            }
            U = rendererChunkCache.liveUnits = { key, frame: F, list, query: out, slots: outS.subarray(0, out.length) };
        }
        result.units = U.query;
        // (Their frame slots, in the same order: the detail split and the
        // middle models read the columns by them, not each unit's _s.)
        result.unitSlots = U.slots;
    }
    for (const name of ['units', 'towers', 'barracks', 'collectorSpawners', 'goldMines', 'astarMines']) {
        const list = view[name];
        // The live structure split reads the packed table itself. Building
        // and sorting object buckets here would immediately be discarded.
        if (name !== 'units' && typeof flat2d === 'boolean' && F
            && typeof _pageTables !== 'undefined' && _pageTables.s?.n > STRUCT_DETAIL_BUDGET && _isLiveRenderGrid(view.grid)) continue;
        if (list.length < 5000 || (name === 'units' && F)) continue;
        let index = rendererChunkCache.lists.get(name);
        // (Structures do not move: their index stands until their list is
        // replaced or changes size; units' every tick.)
        if (!index || index.list !== list || index.length !== list.length || (name === 'units' && index.tick !== unitsRenderStamp())) {
            index = { list, tick: name === 'units' ? unitsRenderStamp() : gameTime, length: list.length, buckets: new Map(), overflow: [] };
            rendererChunkCache.lists.set(name, index);
            for (let i = 0; i < list.length; i++) {
                const e = list[i], moving = name === 'units';
                const x = moving ? e.x / TILE : e.gx, y = moving ? e.y / TILE : e.gy;
                const px = moving && Number.isFinite(e.prevX) ? e.prevX / TILE : x;
                const py = moving && Number.isFinite(e.prevY) ? e.prevY / TILE : y;
                const left = Math.max(0, Math.floor(Math.min(x, px) / 16)), right = Math.min(columns - 1, Math.floor(Math.max(x, px) / 16));
                const top = Math.max(0, Math.floor(Math.min(y, py) / 16)), bottom = Math.min(Math.ceil(GRID_H / 16) - 1, Math.floor(Math.max(y, py) / 16));
                if ((right - left + 1) * (bottom - top + 1) > 16) { index.overflow.push(i); continue; }
                for (let by = top; by <= bottom; by++) for (let bx = left; bx <= right; bx++) {
                    const key = by * columns + bx;
                    let bucket = index.buckets.get(key);
                    if (!bucket) index.buckets.set(key, bucket = []);
                    bucket.push(i);
                }
            }
        }
        const key = x0 + '|' + y0 + '|' + x1 + '|' + y1;
        if (index.queryKey !== key) {
            const ids = index.overflow.slice();
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const bucket = index.buckets.get(y * columns + x);
                if (bucket) for (const i of bucket) ids.push(i);
            }
            ids.sort((a, b) => a - b);
            index.query = []; let previous = -1;
            for (const i of ids) if (i !== previous) { index.query.push(list[i]); previous = i; }
            index.queryKey = key;
        }
        result[name] = index.query;
    }
    return result;
}
function useScaleRendering(flat2d, view) {
    if (!renderer3dInstance || typeof renderer3dInstance.buildViewProjection !== 'function' || window.__disableScaleRendering) return false;
    const snapshot = get3DProjectionSnapshot(); snapshot.flat2d = flat2d;
    renderer3dInstance.buildViewProjection(snapshot);
    let pixels = flat2d ? camera.zoom * TILE : renderer3dInstance.lodPixelsPerWorld;
    if (!flat2d) {
        // Low camera pitches magnify the foreground relative to the target.
        const footprint = renderer3dInstance.getGroundFrustumPolygon(snapshot, true);
        if (footprint) for (const p of footprint) pixels = Math.max(pixels, renderer3dInstance.pixelsPerWorldAt(p.x, 0, p.y));
    }
    // Detail follows projected size, not the population of the entire map.
    // Close views use the chunk query below, so distant armies stay culled.
    rendererScaleActive = pixels < (rendererScaleActive ? 24 : 22);
    return rendererScaleActive;
}

function buildScaleFrameData(flat2d, view) {
    let cache = rendererScaleCache;
    if (!cache || cache.grid !== view.grid || cache.renderer !== renderer3dInstance) {
        if (cache) for (const layer of cache.layers) layer.dispose(cache.renderer.gl);
        const P = window.Defence3Renderer3D.PersistentInstances;
        cache = rendererScaleCache = { grid: view.grid, renderer: renderer3dInstance,
            layers: [new P(12), new P(12)], tick: NaN, colors: new Map() };
    }
    const refs = [view.towers, view.barracks, view.collectorSpawners, view.goldMines, view.astarMines, view.units];
    const frame = view.units === units && typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    const structuresFrame = frame && typeof _pageTables !== 'undefined' && _isLiveRenderGrid(view.grid) ? _pageTables.s : null;
    // Units from the frame's columns whenever the view's units are the live
    // ones (also with a remembered view's structures: Team + history), hidden
    // where nothing sees now (the light grid, not the fog's memory).
    const columns = frame ? { units: frame, structures: structuresFrame,
        unitSources: units, structureSources: structuresFrame ? _pageStructViews : null, alpha: tickAlpha,
        visibility: structuresFrame ? view.visibilityGrid : visibilityGrid, visibilityVersion, fullVisibility, player: localPlayerId, tile: TILE, lightNorm: VISIBILITY_LIGHT_NORMALIZATION_RANGE,
        colors: Array.from({length:9}, (_, i) => get3DRenderOwnerColor(i - 1)) } : null;
    // (Structures pushed as instances: a remembered view's, without a table.)
    const pushStructures = !columns || !structuresFrame;
    const changed = cache.tick !== gameTime || cache.vis !== visibilityVersion || cache.full !== fullVisibility
        || cache.player !== localPlayerId || cache.history !== teamVisibilityHistory
        || !cache.refs || refs.some((list, i) => list !== cache.refs[i] || list.length !== cache.lengths[i]);
    if (changed && pushStructures) {
        cache.colors.clear();
        const colorFor = owner => {
            let c = cache.colors.get(owner);
            if (!c) { c = _parseHexColor(get3DRenderOwnerColor(owner)) || { r: 200, g: 206, b: 216 }; cache.colors.set(owner, c); }
            return c;
        };
        const push = (layer, e, kind, gx, gy, owner = e.owner) => {
            if (!e || e.dead || e.energy <= 0 || e.teleportHideTicks > 0) return;
            const x = kind === 0 ? e.x / TILE : gx + .5, z = kind === 0 ? e.y / TILE : gy + .5;
            gx = Math.floor(x); gy = Math.floor(z);
            const light = view.visibilityGrid[gy] && view.visibilityGrid[gy][gx];
            if (!fullVisibility && !e._historyGhost && !(light > 0)) return;
            layer.reserve(layer.count + 1);
            const d = layer.data, o = layer.count++ * 12, c = colorFor(owner);
            d[o] = x; d[o + 1] = z;
            d[o + 2] = kind === 0 && !e._historyGhost && Number.isFinite(e.prevX) ? e.prevX / TILE : x;
            d[o + 3] = kind === 0 && !e._historyGhost && Number.isFinite(e.prevY) ? e.prevY / TILE : z;
            d[o + 4] = kind === 0 ? Math.max(.2,Math.min(1.5,(2*((e.r || 8))-1)*1.4/TILE)) : .94;
            d[o + 5] = kind === 0 ? (e.isFlying ? .9 : .5) : kind === 1 ? .85 : .2;
            d[o + 6] = kind === 0 ? Math.atan2(e.vx || 0, e.vy || 1) : 0;
            d[o + 7] = kind;
            const brightness = fullVisibility ? 1 : .35 + .65 * Math.min(1, (light || 0) / VISIBILITY_LIGHT_NORMALIZATION_RANGE);
            d[o + 8] = c.r / 255 * brightness; d[o + 9] = c.g / 255 * brightness; d[o + 10] = c.b / 255 * brightness;
            d[o + 11] = e._historyGhost ? .3 : 1;
            layer.sources.push(e);
        };
        for (const layer of cache.layers) { layer.count = 0; layer.sources = layer.sources || []; layer.sources.length = 0; layer.sourceIndex = null; }
        const structures = cache.layers[0], moving = cache.layers[1];
        for (const list of refs.slice(0, 6)) for (const e of list) push(structures, e, 1, e.gx, e.gy);
        if (_isLiveRenderGrid(view.grid)) {
            for (const e of getCellItemsRowMajor()) {
                const cell = view.grid[e.gy] && view.grid[e.gy][e.gx];
                if (cell && renderCellItem(cell) === e) push(structures, e, 2, e.gx, e.gy, renderCellItemOwner(cell));
            }
        } else if (visibilityHistoryState && visibilityHistoryState.memories) {
            for (const record of visibilityHistoryState.memories.floorItems.values()) {
                const e = record.snapshot || record.source;
                if (e) push(structures, e, 2, record.gx, record.gy, view.grid[record.gy][record.gx].owner);
            }
        }
        // Read worker columns directly: avoid millions of PageUnit getter
        // calls when the authoritative frame is already packed for rendering.
        const F = view.units === units && typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
        // (Units drawn from the columns: not here too.)
        if (F && !columns) {
            moving.reserve(view.units.length);
            const d = moving.data;
            for (let i = 0; i < view.units.length; i++) {
                const s = F.order[i];
                if (F.energy[s] <= 0 || (F.flags[s] & 1024)) continue;
                const x = F.x[s] / TILE, z = F.y[s] / TILE;
                const row = view.visibilityGrid[Math.floor(z)], light = row && row[Math.floor(x)];
                if (!fullVisibility && !(light > 0)) continue;
                const o = moving.count++ * 12, c = colorFor(F.owner[s]);
                d[o] = x; d[o + 1] = z; d[o + 2] = F.px[s] / TILE; d[o + 3] = F.py[s] / TILE;
                d[o + 4] = Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/TILE));
                d[o + 5] = F.flags[s] & 1 ? .9 : .5; d[o + 6] = F.facing[s]; d[o + 7] = 0;
                const brightness = fullVisibility ? 1 : .35 + .65 * Math.min(1, (light || 0) / VISIBILITY_LIGHT_NORMALIZATION_RANGE);
                d[o + 8] = c.r / 255 * brightness; d[o + 9] = c.g / 255 * brightness; d[o + 10] = c.b / 255 * brightness; d[o + 11] = 1;
                moving.sources.push(view.units[i]);
            }
        } else if (!columns) for (const e of view.units) push(moving, e, 0);
        for (const layer of cache.layers) layer.version++;
        cache.tick = gameTime; cache.vis = visibilityVersion; cache.full = fullVisibility; cache.player = localPlayerId;
        cache.history = teamVisibilityHistory; cache.refs = refs; cache.lengths = refs.map(list => list.length);
    }
    for (const layer of cache.layers) layer.alpha = tickAlpha;
    if (_staticCacheCommitVersion < 0 || !_combinedBgCanvas) commitStaticCaches(true, 'background');
    const fogGrid = getFogGridForGpu();
    if (!fullVisibility && !fogGrid) rebuildVisibilityMaskCacheIfNeeded();
    const snapshot = get3DProjectionSnapshot();
    const bounds = flat2d ? getVisibleWorldBounds(2) : get3DVisibleWorldBounds();
    const fx = renderer3dFxBatch || (renderer3dFxBatch = new window.Defence3Renderer3D.FxBatch());
    beginFrameEffects(fx, flat2d, bounds, getTeamLightingGrid(), camera.zoom * TILE, renderer3dInstance);
    buildFrameEffects(view.projectiles, view.particles, view.towers);
    endFrameEffects();
    return Object.assign(snapshot, { flat2d, scaleLayers: columns && !pushStructures ? [] : cache.layers, columnLayers: columns, objects: [], fx,
        backgroundCanvas: getBackgroundMip(Math.min(1, 2048 / Math.max(WORLD_W, WORLD_H))), backgroundVersion: _backgroundContentVersion, areaGrid: getAreaGridForGpu(),
        groundTiles: getGroundTilesForGpu(), voidTiles: getVoidTilesForGpu(),
        backgroundBounds: { centerX: GRID_W / 2, centerZ: GRID_H / 2, width: GRID_W, height: GRID_H },
        fogCanvas: fullVisibility || fogGrid ? null : _visibilityMaskCanvas, fogGrid,
        fogVersion: _visibilityMaskCanvas ? _visibilityMaskCanvas._visibilityContentVersion || 0 : 0,
        overlays: buildScaleOverlays(cache), buildPreview: getCurrentBuildPreviewData() });
}

// Aggregate selection outlines by fixed world chunks. This bounds geometry
// at full zoom-out while exact selection/commands remain untouched.
// ---- order and rally markers ----
// Pending feedback belongs to the commanded entities, never to a click
// history. It supersedes their old destination until the displayed state
// includes the command's tick. Authoritative orders then own the markers.
// (A building's by its tile key: a Map's get / set / delete / clear / size
// over a stamp a tile, typed: a ctrl click on 250k buildings filled a Map of
// 250k entries. A clear moves the stamps' base: no pass.)
class _TilePending {
    constructor() { this.t = null; this.base = 0; this.list = []; this.last = undefined; this.size = 0; }
    get(key) { if (!this.size) return undefined; const i = this.t[key] - this.base - 1; return i >= 0 && i < this.list.length ? this.list[i] : undefined; }
    // (Its table for the match's map: made at the match's setup, resetOrderMarkers.)
    alloc() { const n = GRID_W * GRID_H; if (!this.t || this.t.length !== n) this.t = new Int32Array(n); else this.t.fill(0); this.base = 0; this.list = []; this.last = undefined; this.size = 0; }
    set(key, p) {
        if (!this.t || this.t.length !== GRID_W * GRID_H) this.alloc();
        if (!(key >= 0 && key < this.t.length)) return this;
        if (this.get(key) === undefined) this.size++;
        if (p !== this.last) { this.list.push(p); this.last = p; }
        this.t[key] = this.base + this.list.length;
        return this;
    }
    delete(key) { if (this.get(key) === undefined) return false; this.t[key] = 0; this.size--; return true; }
    clear() { this.base += this.list.length; this.list = []; this.last = undefined; this.size = 0; }
}
let _pendingUnitOrderMarkers, _pendingRallyMarkers; perMatch(() => { _pendingUnitOrderMarkers = new Map(); _pendingRallyMarkers = new _TilePending(); });
// A big order's one marker (its units share the target) until the frames
// show the order: per unit, a move of a million selected units filled a Map
// of a million entries, and each frame looked every selected unit up in it
// (~380 ms frames at 4M units). [{ tick, target }]
let _pendingCommandMarkers; perMatch(() => { _pendingCommandMarkers = []; });
const ORDER_PENDING_PER_UNIT_MAX = 64;
// (While the world stands still units take no order up: their markers stay the page's until it goes on, match_turns.js.)
const ORDER_STILL_PER_UNIT_MAX = 8192;
const _orderStill = p => p.still === true && turnHolds();
let _orderMarkerRevision, _orderMarkerCache, _rallyVisualLastSeen; perMatch(() => { _orderMarkerRevision = 0; _orderMarkerCache = null; _rallyVisualLastSeen = new WeakMap(); });
// The click's own marker. An order reaches the simulation a few ticks later,
// the frames show it later still (a big army at a low tick rate: a second or
// more), and the page may be busy finding what the click orders. So the
// marker is drawn where the player clicked, on the overlay and in the click's
// own event, before any of that; the order's marker (noteOrderMarker) takes
// over from it, and an order that never comes leaves no marker after
// ORDER_PING_MS. Local, drawn only: nothing of the match depends on it.
const ORDER_PING_MS = 800;
let _orderPings; perMatch(() => { _orderPings = []; });
function noteOrderPing(x, y, kind, color) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !gameStarted) return;
    const ping = { x, y, kind, color, at: performance.now() };
    _orderPings.push(ping);
    if (_orderPings.length > 16) _orderPings.shift();
    _orderMarkerRevision++;
    const r = renderer3dInstance, ctx = overlayCtx;
    // (On the frame last drawn: its view is the one on screen.)
    if (!ctx || !overlayCanvas || !r || !r.supported || !_lastOverlaySnapshot || typeof r.drawOverlay !== 'function') return;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    try {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        r.drawOverlay({ markers: [{ x: x / TILE, z: y / TILE, kind, color }], worldTileSize: TILE }, ctx);
    } finally { ctx.restore(); }
    overlayCanvas._interactionEmpty = false;
}
// A rally order of a selection's buildings that all go to one point: one
// record for the lot (their order is the selection's), not a key per building
// (31k buildings: ~8 ms a click, and the same again every frame until the
// frames show the order). { tick, x, y, sel, len, rally, keys, at }
let _pendingRallyCovers; perMatch(() => { _pendingRallyCovers = []; });
let _rallyCoverOpen; perMatch(() => { _rallyCoverOpen = null; });
function noteRallyCover(rally, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    // (Newer than any earlier pending rally of these buildings.)
    _pendingRallyMarkers.clear();
    for (let i = _pendingRallyCovers.length - 1; i >= 0; i--) if (_pendingRallyCovers[i].sel === selectedEntities && _pendingRallyCovers[i].len === selectedEntities.length) _pendingRallyCovers.splice(i, 1);
    _rallyCoverOpen = { tick: -1, x, y, sel: selectedEntities, len: selectedEntities.length, rally, keys: null, at: performance.now() };
    _pendingRallyCovers.push(_rallyCoverOpen);
}
function noteRallyCoverDone() { _rallyCoverOpen = null; }
function _rallyCoverShown(c) {
    // (An order never queued, or one the frames never show: not for ever.)
    if (performance.now() - c.at > 6000) return true;
    if (c.tick < 0) return false;
    const shown = typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.presentationTick) ? _simClient.presentationTick : currentTick - 1;
    return shown >= c.tick;
}
// The cover of the current selection, if its rally is still on its way.
function _rallyCoverCurrent() {
    for (let i = _pendingRallyCovers.length - 1; i >= 0; i--) {
        const c = _pendingRallyCovers[i];
        if (_rallyCoverShown(c)) { _pendingRallyCovers.splice(i, 1); continue; }
        if (c.sel === selectedEntities && c.len === selectedEntities.length) return c;
    }
    return null;
}
function _rallyCoverOf(ent) {
    const c = _rallyCoverCurrent();
    if (c) return c;
    // (Another selection since: by the buildings' tiles.)
    for (let i = _pendingRallyCovers.length - 1; i >= 0; i--) {
        const k = _pendingRallyCovers[i];
        if (!k.keys) k.keys = new Set(k.rally.map(e => e.gy * GRID_W + e.gx));
        if (k.keys.has(ent.gy * GRID_W + ent.gx)) return k;
    }
    return null;
}
function resetOrderMarkers() {
    _pendingRallyMarkers.alloc();
    _pendingRallyCovers.length = 0; _rallyCoverOpen = null;
    _orderPings.length = 0;
    _pendingUnitOrderMarkers.clear(); _pendingRallyMarkers.clear(); _pendingCommandMarkers.length = 0;
    _unitDestScan.at = -1; _unitDestScan.done = null; _unitDestScan.doneAt = -Infinity;
    _buildingMarkerScan.list = null; _buildingMarkerScan.published = 0;
    _orderMarkerScan = null;
    _orderMarkerCache = null; _orderMarkerRevision++;
    _rallyVisualLastSeen = new WeakMap();
}
function noteOrderMarker(a, tick = currentTick) {
    if (!a) return;
    const rally = a.action === 'setRally' || a.action === 'setRallyMany';
    const move = a.action === 'move' || a.action === 'attackMove';
    if (!rally && !move && !['stop', 'attack', 'attackBuilding', 'workerAssign'].includes(a.action)) return;
    const still = !rally && typeof turnHolds === 'function' && turnHolds(), on = still && a.action === 'attackBuilding';
    const x = on ? (a.targetGx + .5) * TILE : Number(a.targetX), y = on ? (a.targetGy + .5) * TILE : Number(a.targetY);
    const target = (rally || move || (still && (on || a.action === 'attack'))) && Number.isFinite(x) && Number.isFinite(y)
        ? { x, y, kind: rally ? 'arrow' : 'plus', color: rally ? '#9aa' : a.action !== 'move' ? '#f66' : '#4f4', targetUnitId: a.targetUnitId } : null;
    // (Whether it orders every selected unit of the player: their earlier
    // destinations are hidden until the frames show this one.)
    const n = (a.unitIds || []).length, X = typeof selectionIndex === 'function' ? selectionIndex() : null;
    const cover = move && n > 0 && n >= _selectedOwnUnitCount();
    const pending = { tick, target, cover, version: X ? X.version : -1, still, n, id0: n ? a.unitIds[0] : -1 };
    // (The click's own marker gives way to the order's.)
    if (rally || move) for (let i = _orderPings.length - 1; i >= 0; i--) if (_orderPings[i].kind === (rally ? 'arrow' : 'plus')) _orderPings.splice(i, 1);
    if (rally) {
        if (_rallyCoverOpen) _rallyCoverOpen.tick = Math.max(_rallyCoverOpen.tick, tick);
        else {
            // (Keyed by tile index: a ctrl click on 190k buildings made a string a building.)
            if (a._keys) for (let i = 0; i < a._keys.length; i++) _pendingRallyMarkers.set(a._keys[i], pending);
            else if (typeof a.tkz === 'string') actionIdsForEach(a.tkz, GRID_W * GRID_H, key => { _pendingRallyMarkers.set(key, pending); });
            else {
                const coords = a.action === 'setRally' ? [a.gx, a.gy] : a.coords || [];
                for (let i = 0; i + 1 < coords.length; i += 2) _pendingRallyMarkers.set(coords[i + 1] * GRID_W + coords[i], pending);
            }
        }
    } else if (n > (pending.still ? ORDER_STILL_PER_UNIT_MAX : ORDER_PENDING_PER_UNIT_MAX)) {
        // (The same army's earlier one this stop: replaced.)
        if (pending.still) for (let i = _pendingCommandMarkers.length - 1; i >= 0; i--) if (_pendingCommandMarkers[i].id0 === pending.id0 && _pendingCommandMarkers[i].n === n) _pendingCommandMarkers.splice(i, 1);
        if (target) _pendingCommandMarkers.push(pending);
    }
    else for (const id of a.unitIds || []) _pendingUnitOrderMarkers.set(id, pending);
    _orderMarkerRevision++;
}
// The player's own live units in the selection (a big one: its index's live
// count, no pass over its unit views at the order).
function _selectedOwnUnitCount() {
    if (selectedUnits.length > 4096 && typeof selectionIndex === 'function') {
        const X = selectionIndex();
        if (X.framed) return X.n;
    }
    let n = 0;
    for (const u of selectedUnits) if (u && !u.dead && u.owner === localPlayerId) n++;
    return n;
}
function _pendingOrderTarget(map, key, entity) {
    const pending = map.get(key);
    if (!pending) return undefined;
    if (_orderStill(pending)) return pending.target;
    const shownTick = entity._orderVisualTick ?? (currentTick - 1);
    if (shownTick >= pending.tick) { map.delete(key); return undefined; }
    return pending.target;
}
function getBuildingOrderTarget(ent) {
    let pending = _pendingRallyMarkers.size ? _pendingOrderTarget(_pendingRallyMarkers, ent.gy * GRID_W + ent.gx, ent) : undefined;
    if (pending === undefined && _pendingRallyCovers.length) {
        const c = _rallyCoverOf(ent);
        if (c) pending = { x: c.x, y: c.y, targetUnitId: null };
    }
    if (pending === null) return null;
    const x = pending ? pending.x : ent.rallyX, y = pending ? pending.y : ent.rallyY;
    const id = pending ? pending.targetUnitId : ent.rallyTargetUnitId;
    // Follow visible targets without mutating simulation state or read-only
    // worker views. A hidden target stays at its last displayed position.
    if (id != null) {
        const target = getUnitById(id);
        if (target && !target.dead && target.owner !== ent.owner
            && isTileVisibleToPlayer(ent.owner, Math.floor(target.x / TILE), Math.floor(target.y / TILE))) {
            const marker = { x: target.x, y: target.y, kind: 'arrow', color: '#9aa' };
            _rallyVisualLastSeen.set(ent, { id, marker });
            return marker;
        }
        const last = _rallyVisualLastSeen.get(ent);
        if (last && last.id === id) return last.marker;
    } else _rallyVisualLastSeen.delete(ent);
    if (Number.isFinite(x) && Number.isFinite(y)) {
        return { x, y, kind: 'arrow', color: '#9aa' };
    }
    return null;
}
function getUnitOrderTarget(u) {
    const pending = _pendingOrderTarget(_pendingUnitOrderMarkers, u.id, u);
    if (pending !== undefined) return pending;
    if (u.commandState === CMD_ATTACKING) {
        const target = u.targetUnit || u.targetBuilding || u.attackTarget;
        if (target && !target.dead && (target.energy === undefined || target.energy > 0)
            && isTileVisible(Math.floor(target.x / TILE), Math.floor(target.y / TILE))) {
            return { x: target.x, y: target.y, kind: 'plus', color: '#f66' };
        }
    }
    const code = u._orderDestination ?? getUnitOrderDestinationCode(u);
    if (!code) return null;
    const tile = Math.abs(code) - 1;
    return { x: (tile % GRID_W + .5) * TILE, y: (Math.floor(tile / GRID_W) + .5) * TILE, kind: 'plus', color: code < 0 ? '#f66' : '#4f4' };
}
// (The most markers a selection shows: an army sent to thousands of points
// is not drawn as thousands of crosses.)
const ORDER_MARKERS_MAX = 2000;
// Fixed storage, independent of the selected population. Hash slots are
// epoch-cleared without allocating Set entries on every presentation frame.
function _markerKeyTable() { return { keys: new Float64Array(8192), stamps: new Uint32Array(8192), epoch: 1 }; }
function _markerKeysReset(t) { if (++t.epoch >= 0xffffffff) { t.stamps.fill(0); t.epoch = 1; } }
function _markerKeyInsert(t, key) {
    let s = ((key | 0) ^ (Math.floor(key / 4294967296) | 0)) & 8191;
    while (t.stamps[s] === t.epoch) { if (t.keys[s] === key) return false; s = (s + 1) & 8191; }
    t.stamps[s] = t.epoch; t.keys[s] = key; return true;
}
function _markerKey(t) { return (Math.round(t.x * 8) * 2097152 + Math.round(t.y * 8)) * 4 + (t.kind === 'arrow' ? 1 : 0) + (t.color === '#f66' ? 2 : 0); }
let _orderMarkerPool; perMatch(() => { _orderMarkerPool = Array.from({ length: ORDER_MARKERS_MAX }, () => ({ x: 0, z: 0, kind: 'plus', color: '#4f4', n: 1, minor: false, visible: false })); });
let _orderMarkerOutput, _orderMarkerKeys; perMatch(() => { _orderMarkerOutput = []; _orderMarkerKeys = _markerKeyTable(); });
const BUILDING_MARKER_SLICE = 2048;
let _buildingMarkerScan; perMatch(() => { _buildingMarkerScan = { list: null, sub: '', cursor: 0, count: 0, published: 0, doneAt: -Infinity,
    keys: _markerKeyTable(), write: Array.from({ length: ORDER_MARKERS_MAX }, () => ({ x: 0, y: 0, kind: 'arrow', color: '#9aa' })),
    read: Array.from({ length: ORDER_MARKERS_MAX }, () => ({ x: 0, y: 0, kind: 'arrow', color: '#9aa' })) }; });
function _buildingMarkerAdd(t) {
    const S = _buildingMarkerScan;
    if (!t || S.count >= ORDER_MARKERS_MAX || !_markerKeyInsert(S.keys, _markerKey(t))) return;
    const m = S.write[S.count++]; m.x = t.x; m.y = t.y; m.kind = t.kind; m.color = t.color;
}
function _buildingMarkerFull() { return _buildingMarkerScan.count >= ORDER_MARKERS_MAX; }
function _buildingMarkersStep(sub, now, add) {
    const S = _buildingMarkerScan, list = selectedEntities;
    if (S.list !== list || S.sub !== sub || S.ignore !== ignoreLevelSubgroups || S.revision !== _orderMarkerRevision || S.length !== list.length) {
        S.list = list; S.sub = sub; S.ignore = ignoreLevelSubgroups; S.revision = _orderMarkerRevision; S.length = list.length;
        S.cursor = 0; S.count = S.published = 0; S.doneAt = -Infinity; _markerKeysReset(S.keys);
    }
    if (S.cursor < list.length || now - S.doneAt >= ORDER_MARKERS_SCAN_MS) {
        if (S.cursor >= list.length) { S.cursor = 0; S.count = 0; _markerKeysReset(S.keys); }
        const end = Math.min(list.length, S.cursor + BUILDING_MARKER_SLICE);
        _addBuildingRallyMarkers(list, _buildingMarkerAdd, _buildingMarkerFull, S.cursor, end, true);
        S.cursor = end;
        if (end === list.length || _buildingMarkerFull()) {
            const tmp = S.read; S.read = S.write; S.write = tmp; S.published = S.count; S.doneAt = now; S.cursor = list.length;
        }
    }
    for (let i = 0; i < S.published; i++) add(S.read[i]);
}
// (A big selection's scans, its buildings' rally points and its units'
// destinations, made at most every ORDER_MARKERS_SCAN_MS: while an order is
// on its way (seconds at 1 TPS) they were made every frame, ~100 ms each for
// a million units and 190k buildings; what is on its way is drawn each frame.)
const ORDER_MARKERS_SCAN_MS = 200, ORDER_MARKERS_SLICE = 2048;
let _orderMarkerScan; perMatch(() => { _orderMarkerScan = null; });
let _unitDestScan; perMatch(() => { _unitDestScan = { at: -1, doneAt: -Infinity, codes: new Map(), out: [], done: null, last: 0, lastM: null, rev: -1, sel: null, scout: -2 }; });
// Markers as drawn: those close on screen merged into one (MARKER_CELL_PX
// cells), sized by how many units go there (n); destinations only roaming
// scouts and working workers have (minor) as small faint dots, one a
// MARKER_MINOR_CELL_PX cell, never over a real one. A whole army's thousands
// of destinations read as a few markers, not a screen of crosses.
const MARKER_CELL_PX = 22, MARKER_MINOR_CELL_PX = 9;
let _markerCells, _markerMinorCells, _markerOut; perMatch(() => { _markerCells = new Map(); _markerMinorCells = new Map(); _markerOut = []; });
let _markerDrawPool; perMatch(() => { _markerDrawPool = Array.from({ length: ORDER_MARKERS_MAX }, () => ({ x: 0, y: 0, kind: 'plus', color: '#4f4', n: 1, minor: false, hidden: false, size: 1 })); });
function declutterOrderMarkers(markers, project) {
    _markerCells.clear(); _markerMinorCells.clear(); _markerOut.length = 0;
    for (const m of markers) {
        const p = project(m);
        if (!p) continue;
        const minor = m.minor === true, cell = minor ? MARKER_MINOR_CELL_PX : MARKER_CELL_PX;
        const key = Math.floor(p.x / cell) * 65536 + Math.floor(p.y / cell);
        const cells = minor ? _markerMinorCells : _markerCells;
        const n = m.n > 0 ? m.n : 1;
        const had = cells.get(key);
        if (had) {
            had.n += n;
            // (The arrow / red kind wins a cell: rallies and attack points.)
            if ((m.kind === 'arrow' && had.kind !== 'arrow') || (m.color === '#f66' && had.color !== '#f66' && had.kind === m.kind)) { had.kind = m.kind; had.color = m.color; had.x = p.x; had.y = p.y; }
            continue;
        }
        if (_markerOut.length >= ORDER_MARKERS_MAX) break;
        const e = _markerDrawPool[_markerOut.length];
        e.x = p.x; e.y = p.y; e.kind = m.kind; e.color = m.color; e.n = n; e.minor = minor; e.hidden = false; e.size = 1;
        cells.set(key, e); _markerOut.push(e);
    }
    // (A minor dot under a real marker's cell: dropped.)
    for (const e of _markerOut) {
        if (!e.minor) { e.size = Math.min(2.2, 1 + 0.2 * Math.log2(e.n)); continue; }
        e.hidden = _markerCells.has(Math.floor(e.x / MARKER_CELL_PX) * 65536 + Math.floor(e.y / MARKER_CELL_PX));
    }
    return _markerOut;
}

function getOrderMarkers() {
    const frame = typeof _pageFrameSerial === 'number' ? _pageFrameSerial : -1;
    const sub = JSON.stringify(activeSubGroups), version = selectionIndex().version;
    const C = _orderMarkerCache;
    const same = C && C.version === version && C.revision === _orderMarkerRevision
        && C.units === selectedUnits && C.ulen === selectedUnits.length && C.entities === selectedEntities
        && C.elen === selectedEntities.length && C.sub === sub && C.ignore === ignoreLevelSubgroups;
    if (same && C.tick === gameTime && C.frame === frame) return C.markers;
    // (A big selection's markers a few times a second: thousands of rally
    // points and an army's destinations do not move by the frame.)
    const big = selectedUnits.length + selectedEntities.length > SELECTED_UNIT_LINES_MAX, now = performance.now();
    const scanning = _unitDestScan.at >= 0 || (_buildingMarkerScan.list === selectedEntities && _buildingMarkerScan.cursor < selectedEntities.length);
    if (same && big && !scanning && now - C.at < 150 && _pendingUnitOrderMarkers.size === 0 && _pendingRallyMarkers.size === 0 && _pendingCommandMarkers.length === 0 && _orderPings.length === 0 && _pendingRallyCovers.length === 0) return C.markers;
    const markers = _orderMarkerOutput;
    for (let i = 0; i < markers.length; i++) markers[i].visible = false;
    markers.length = 0; _markerKeysReset(_orderMarkerKeys);
    const add = t => {
        if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.y) || markers.length >= ORDER_MARKERS_MAX) return;
        // (One marker a point and kind: a whole number key, by the eighth of a pixel.)
        if (!_markerKeyInsert(_orderMarkerKeys, _markerKey(t))) return;
        const m = _orderMarkerPool[markers.length];
        m.x = t.x / TILE; m.z = t.y / TILE; m.kind = t.kind; m.color = t.color;
        m.n = t.n || 1; m.minor = t.minor === true; m.visible = true; markers.push(m);
        return true;
    };
    const R = _orderMarkerScan;
    // (Not keyed by the selection index's version or the lists' lengths: in a
    // fight every death changes them, every frame. A new selection is a new
    // array; the dead leave it a few times a second.)
    const reuse = big && R && now - R.at < ORDER_MARKERS_SCAN_MS && R.units === selectedUnits
        && R.entities === selectedEntities && R.sub === sub && R.ignore === ignoreLevelSubgroups && R.frameUnits === (typeof simClientCurrentUnitVis === 'function' ? !!simClientCurrentUnitVis() : false) ? R : null;
    const scan = big && !reuse ? { at: now, units: selectedUnits, entities: selectedEntities, sub, ignore: ignoreLevelSubgroups,
        frameUnits: typeof simClientCurrentUnitVis === 'function' ? !!simClientCurrentUnitVis() : false, ent: [], unit: [], entDone: false, unitDone: false } : null;
    // (One order for the whole selection's rally, still on its way: its one
    // marker, no pass over the buildings.)
    const cover = _pendingRallyCovers.length && _pendingRallyMarkers.size === 0 ? _rallyCoverCurrent() : null;
    if (cover) add({ x: cover.x, y: cover.y, kind: 'arrow', color: '#9aa' });
    else if (selectedEntities.length > BUILDING_MARKER_SLICE) _buildingMarkersStep(sub, now, add);
    else if (reuse && reuse.entDone) { for (const m of reuse.ent) add(m); }
    else {
        _addBuildingRallyMarkers(getActiveEntities(), scan ? m => { if (add(m)) scan.ent.push(m); } : add, () => markers.length >= ORDER_MARKERS_MAX);
        if (scan) scan.entDone = true;
    }
    const addU = scan ? m => { if (add(m)) scan.unit.push(m); } : add;
    // (Big orders not yet shown by the frames: their markers. One that
    // orders the whole selection hides the destinations the frames still
    // show for it: they are superseded.)
    let superseded = false;
    if (_pendingCommandMarkers.length) {
        const shown = typeof _simClient !== 'undefined' && _simClient && Number.isFinite(_simClient.presentationTick) ? _simClient.presentationTick : currentTick - 1;
        for (let i = _pendingCommandMarkers.length - 1; i >= 0; i--) {
            const p = _pendingCommandMarkers[i];
            if (shown >= p.tick && !_orderStill(p)) { _pendingCommandMarkers.splice(i, 1); continue; }
            add(p.target);
            if (p.cover && p.version === version) superseded = true;
        }
    }
    const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    const destinations = new Set();
    // A big selection: by its slots in the frame's columns (the selection's
    // index), never through its units' views (300k views read every frame
    // took 60-80 ms). Units with an order still on its way or an attack
    // target are the few whose views are read.
    const X = selectionIndex();
    const bySlots = F && X.framed && selectedUnits.length > SELECTED_UNIT_LINES_MAX && !Object.values(activeSubGroups).some(v => v === false);
    if (superseded) {
        // (Destinations as the frames still have them: superseded.)
    } else if (bySlots) {
        // (A big selection's destinations, made a slice a frame: the last
        // complete set shown meanwhile, made again ORDER_MARKERS_SCAN_MS
        // after; a pass over a million slots was a ~100 ms frame each time.)
        const st = _unitDestScan, slots = X.slots, mask = X.mask, n = X.n;
        // (Small orders still on their way: their markers each frame, not
        // the scan's; one the frames now show, or a new order, makes the
        // scan again at once.)
        let again = st.rev !== _orderMarkerRevision || st.sel !== selectedUnits;
        const pendingMarks = [];
        if (_pendingUnitOrderMarkers.size) for (const id of _pendingUnitOrderMarkers.keys()) {
            let u = _pageUnitsById.get(id);
            if (!u && n <= 4096) { const FID = F.id; for (let i = 0; i < n; i++) if (FID[slots[i]] === id) { u = pageSlotView(slots[i]); break; } }
            const s = u && !u.dead ? u._s : -1;
            // (A unit gone: its pending marker with it. Kept, every frame looked for it again over the selection's slots
            // (a selection of at most 4096): a battle's dead of small orders (a multi-point chain's groups of at most
            // ORDER_PENDING_PER_UNIT_MAX) took ~27% of the page, 2026-11-18.)
            if (!(s >= 0)) { if (!u || u.dead) _pendingUnitOrderMarkers.delete(id); continue; }
            // (Not selected now: let go once the frames show its order, as a selected one's.)
            if (mask[s] === 0) { _pendingOrderTarget(_pendingUnitOrderMarkers, id, u); continue; }
            const before = _pendingUnitOrderMarkers.size, m = _pendingOrderTarget(_pendingUnitOrderMarkers, id, u);
            if (m) pendingMarks.push(m); else if (_pendingUnitOrderMarkers.size < before) again = true;
        }
        if (again || (st.at < 0 && now - st.doneAt >= ORDER_MARKERS_SCAN_MS)) { st.at = 0; st.codes.clear(); st.out = []; st.last = 0; st.lastM = null; st.rev = _orderMarkerRevision; st.sel = selectedUnits; st.scout = _pageFrameStrings.indexOf('scout'); }
        if (st.at >= 0) {
            const O = F.owner, EN = F.energy, CM = F.cmd, FL = F.flags, OD = F.orderDest, ID = F.id, TY = F.type, scout = st.scout;
            const pendingAny = _pendingUnitOrderMarkers.size > 0, me = localPlayerId, out = st.out, codes = st.codes;
            const dense = n * 4 >= F.n, end = dense ? Math.min(F.n, mask.length) : n, stop = Math.min(end, st.at + ORDER_MARKERS_SLICE);
            let last = st.last, lastM = st.lastM;
            for (let i = st.at; i < stop; i++) {
                const s = dense ? i : slots[i];
                if (mask[s] === 0 || O[s] !== me || !(EN[s] > 0)) continue;
                if (pendingAny && _pendingUnitOrderMarkers.has(ID[s])) continue;
                if (CM[s] === CMD_ATTACKING && (FL[s] & SIM_UF_ATTACK_TARGET) !== 0) {
                    if (out.length < ORDER_MARKERS_MAX) { const u = pageSlotView(s); if (u && !u.dead) { const m = getUnitOrderTarget(u); if (m) out.push(m); } }
                    continue;
                }
                const code = OD[s];
                if (code === 0) continue;
                // (Per destination: how many go there, and whether only
                // roaming scouts and workers do: a minor marker.)
                const minor = (FL[s] & SIM_UF_WORKER) !== 0 || TY[s] === scout;
                if (code === last) { if (lastM) { lastM.n++; if (!minor) lastM.minor = false; } continue; }
                last = code;
                let m = codes.get(code);
                if (m === undefined) {
                    if (out.length >= ORDER_MARKERS_MAX) { lastM = null; continue; }
                    const tile = Math.abs(code) - 1;
                    m = { x: (tile % GRID_W + .5) * TILE, y: (Math.floor(tile / GRID_W) + .5) * TILE, kind: 'plus', color: code < 0 ? '#f66' : '#4f4', n: 0, minor: true };
                    codes.set(code, m); out.push(m);
                }
                m.n++; if (!minor) m.minor = false;
                lastM = m;
            }
            st.last = last; st.lastM = lastM;
            if (stop >= end) { st.done = out; st.doneAt = now; st.at = -1; } else st.at = stop;
        }
        if (st.done) for (const m of st.done) add(m);
        for (const m of pendingMarks) add(m);
    } else if (reuse && reuse.unitDone) {
        for (const m of reuse.unit) add(m);
    } else for (const u of getActiveUnitsForRender()) {
        if (!u || u.dead) continue;
        const s = u._s;
        // Large selections usually share a few destinations. Read columns
        // and deduplicate codes before allocating marker objects or strings.
        if (F && s >= 0 && F.id[s] === u.id) {
            if (F.owner[s] !== localPlayerId || F.energy[s] <= 0) continue;
            if (_pendingUnitOrderMarkers.has(F.id[s]) || (F.cmd[s] === CMD_ATTACKING && (F.flags[s] & SIM_UF_ATTACK_TARGET))) {
                addU(getUnitOrderTarget(u));
            } else {
                const code = F.orderDest[s];
                if (!code || destinations.has(code)) continue;
                destinations.add(code);
                const tile = Math.abs(code) - 1;
                addU({ x: (tile % GRID_W + .5) * TILE, y: (Math.floor(tile / GRID_W) + .5) * TILE, kind: 'plus', color: code < 0 ? '#f66' : '#4f4',
                    minor: (F.flags[s] & SIM_UF_WORKER) !== 0 || u.unitType === 'scout' });
            }
        } else if (u.owner === localPlayerId) addU(getUnitOrderTarget(u));
    }
    if (scan) {
        scan.unitDone = !superseded;
        if (!scan.entDone && reuse) { scan.ent = reuse.ent; scan.entDone = reuse.entDone; }
        _orderMarkerScan = scan;
    }
    for (let i = _orderPings.length - 1; i >= 0; i--) {
        if (now - _orderPings[i].at > ORDER_PING_MS) _orderPings.splice(i, 1);
        else add(_orderPings[i]);
    }
    _orderMarkerCache = { tick: gameTime, frame, at: now, version, revision: _orderMarkerRevision,
        units: selectedUnits, ulen: selectedUnits.length, entities: selectedEntities, elen: selectedEntities.length,
        sub, ignore: ignoreLevelSubgroups, markers };
    return markers;
}
const _RALLY_SPAWNER_TYPES = new Set(['barrack', 'spawner', 'astar_spawner', 'salvager', 'builder_spawner', 'healer_spawner', 'research']);
// The rally markers of the player's buildings in a list, read from the
// structure frame's columns beside the worker (190k buildings through their
// views' getters, an object each, were ~0.3 s a pass): a building with a
// rally on its way, a unit to follow or no columns goes the views' way
// (getBuildingOrderTarget); one marker per run of equal rally points.
let _rallyTypeByCode; perMatch(() => { _rallyTypeByCode = []; });
function _addBuildingRallyMarkers(list, add, full, start = 0, end = list.length, filter = false) {
    const T = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
    const me = localPlayerId, pend = _pendingRallyMarkers.size > 0, covers = _pendingRallyCovers.length > 0;
    let lastX = NaN, lastY = NaN, lastPending = null;
    for (let i = start; i < end; i++) {
        if (full()) break;
        const ent = list[i];
        if (!ent || (filter && activeSubGroups[getEntityGroupKey(ent)] === false)) continue;
        const s = T && ent && ent._kind !== undefined ? ent._s : -1;
        if (!(s >= 0)) {
            if (!ent || ent.owner !== me || (ent.energy !== undefined && ent.energy <= 0)) continue;
            if (_isRallySpawnerType(ent.type)) add(getBuildingOrderTarget(ent));
            continue;
        }
        if (T.owner[s] !== me || !(T.energy[s] > 0)) continue;
        const code = T.type[s];
        let rt = _rallyTypeByCode[code];
        if (rt === undefined) rt = _rallyTypeByCode[code] = _isRallySpawnerType(_pageFrameStrings[code]);
        if (!rt) continue;
        // (A rally on its way: its point, once a run of buildings sharing it,
        // until the frames show the order's tick; then the columns'.)
        if (pend) {
            const key = T.gy[s] * GRID_W + T.gx[s], p = _pendingRallyMarkers.get(key);
            if (p !== undefined) {
                if (T.orderTick[s] >= p.tick) _pendingRallyMarkers.delete(key);
                else if (p.target && p.target.targetUnitId == null) { if (p.target !== lastPending) { lastPending = p.target; add(p.target); } lastX = NaN; continue; }
                else { add(getBuildingOrderTarget(ent)); lastX = NaN; continue; }
            }
        }
        if (covers || T.rallyTargetId[s] >= 0) { add(getBuildingOrderTarget(ent)); lastX = NaN; continue; }
        if ((T.flags[s] & SIM_SF_RALLY) === 0) continue;
        const x = T.rallyX[s], y = T.rallyY[s];
        if (x === lastX && y === lastY) continue;
        lastX = x; lastY = y;
        add({ x, y, kind: 'arrow', color: '#9aa' });
    }
}
function _isRallySpawnerType(t) { return _RALLY_SPAWNER_TYPES.has(t); }
// The marks drawn over structures (renderer3d drawSiteMarks): a red cross on
// those marked for salvage, a hammer on those under construction, gathered
// once a tick: beside the simulation worker by one typed pass over the
// frame's structure table (flags), not every structure object (~130k).
let _siteMarkCache; perMatch(() => { _siteMarkCache = { tick: -1, table: null, salvage: [], build: [] }; });
function _siteMarkLists() {
    const C = _siteMarkCache;
    const F = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
    if (C.tick === gameTime && C.table === F) return C;
    C.tick = gameTime; C.table = F; C.salvage = []; C.build = [];
    if (F && typeof _pageStructViews !== 'undefined') {
        const n = Math.min(F.n, F.cap), alive = F.alive, flags = F.flags, kind = F.kind;
        for (let s = 0; s < n; s++) {
            if (alive[s] !== 1 || kind[s] > 3) continue;
            const f = flags[s];
            if (!(f & (SIM_SF_SALVAGE | SIM_SF_UC))) continue;
            const v = _pageStructViews[s];
            if (!v) continue;
            if (f & SIM_SF_SALVAGE) C.salvage.push(v);
            if (f & SIM_SF_UC) C.build.push(v);
        }
        return C;
    }
    // (The simulation on this thread: its objects.)
    for (const L of [towers, barracks, collectorSpawners]) for (const e of L) if (e && e.energy > 0) {
        if (e.markedForSalvage) C.salvage.push(e);
        if (e.underConstruction) C.build.push(e);
    }
    for (const item of _activeTileEntities) {
        const cell = item && grid[item.gy] && grid[item.gy][item.gx];
        if (!cell || renderCellItem(cell) !== item) continue;
        if (item.markedForSalvage) C.salvage.push(item);
        if (item.underConstruction) C.build.push(item);
    }
    return C;
}
// The 3D view's marks as instances (x, z, kind: 1 cross, 2 hammer; renderer3d
// drawSiteMarksGpu draws them all in one call, depth tested on the GPU): one
// typed pass over the frame's structure table a tick, again only when the
// tick, the table, the visibility mode or a pending salvage press changes.
// (Was a projection, a depth read and a drawImage a mark a frame on the
// overlay canvas: 8 of 26 s of the page at 1M units / 287k structures.)
let _siteMarkGpu; perMatch(() => { _siteMarkGpu = { tick: -1, table: null, full: null, ahead: -1, at: 0, data: new Float32Array(3 * 1024), n: 0, version: 0 }; });
function siteMarkInstances() {
    const G = _siteMarkGpu, F = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
    const ahead = _salvageShownAhead.size, at = ahead ? performance.now() : 0;
    // (A pending press: its expiry checked every 100 ms.)
    if (G.tick === gameTime && G.table === F && G.full === fullVisibility && G.ahead === ahead && (!ahead || at - G.at < 100)) return G;
    G.tick = gameTime; G.table = F; G.full = fullVisibility; G.ahead = ahead; G.at = at; G.version++;
    let n = 0, D = G.data;
    const put = (gx, gy, kind) => {
        if (!fullVisibility && !(visibilityGrid[gy] && visibilityGrid[gy][gx] > 0)) return;
        if (n * 3 + 3 > D.length) { const d = new Float32Array(D.length * 2); d.set(D); D = G.data = d; }
        D[n * 3] = gx + 0.5; D[n * 3 + 1] = gy + 0.5; D[n * 3 + 2] = kind; n++;
    };
    const now = ahead ? performance.now() : 0, seen = ahead ? new Set() : null;
    // (A press shown ahead of the frame: noteSalvageShown.)
    const salvage = (gx, gy, marked) => {
        if (!ahead) return marked;
        const t = gy * GRID_W + gx, o = _salvageShownAhead.get(t);
        if (!o) return marked;
        seen.add(t);
        if (now - o.at > SALVAGE_SHOWN_MS || o.on === marked) { _salvageShownAhead.delete(t); return marked; }
        return o.on;
    };
    if (F && F.gx) {
        const N = Math.min(F.n, F.cap), alive = F.alive, flags = F.flags, kind = F.kind, GX = F.gx, GY = F.gy;
        for (let s = 0; s < N; s++) {
            // (Pressed but not yet flagged: the loop after this one.)
            const f = flags[s];
            if (!(f & (SIM_SF_SALVAGE | SIM_SF_UC)) || alive[s] !== 1 || kind[s] > 3) continue;
            const gx = GX[s], gy = GY[s], marked = salvage(gx, gy, (f & SIM_SF_SALVAGE) !== 0);
            if (marked) put(gx, gy, 1); else if (f & SIM_SF_UC) put(gx, gy, kind[s] === 0 ? 3 : 2);
        }
    } else {
        // (The simulation on this thread: its objects.)
        const C = _siteMarkLists();
        for (const t of C.salvage) if (salvage(t.gx, t.gy, true)) put(t.gx, t.gy, 1);
        for (const t of C.build) if (!t.markedForSalvage && !salvage(t.gx, t.gy, false)) put(t.gx, t.gy, t instanceof Tower ? 3 : 2);
    }
    if (ahead) for (const [t, o] of _salvageShownAhead) {
        if (seen.has(t)) continue;
        if (!o.on || now - o.at > SALVAGE_SHOWN_MS) { _salvageShownAhead.delete(t); continue; }
        const gx = t % GRID_W, gy = (t - gx) / GRID_W;
        if (getTileEntityRef(gx, gy) || (grid[gy] && grid[gy][gx] && renderCellItem(grid[gy][gx]))) put(gx, gy, 1);
    }
    G.n = n;
    return G;
}
// Salvage marks the player just set or cleared, shown at once (the order's
// answer comes ticks later): by tile, until the frame says the same or
// SALVAGE_SHOWN_MS passed (an order that came to nothing: the old look).
const SALVAGE_SHOWN_MS = 3000;
let _salvageShownAhead; perMatch(() => { _salvageShownAhead = new Map(); });
function noteSalvageShown(gx, gy, on) {
    if (!Number.isFinite(gx) || !Number.isFinite(gy)) return;
    _salvageShownAhead.set(gy * GRID_W + gx, { on: !!on, at: performance.now() });
}
// The marked structures to draw: the frame's, with the pending presses.
function _salvageMarksShown() {
    const list = _siteMarkLists().salvage;
    if (!_salvageShownAhead.size) return list;
    const now = performance.now(), out = [], seen = new Set();
    for (const e of list) {
        const t = e.gy * GRID_W + e.gx, o = _salvageShownAhead.get(t);
        seen.add(t);
        if (o && (o.on || now - o.at > SALVAGE_SHOWN_MS)) _salvageShownAhead.delete(t);
        if (o && !o.on && now - o.at <= SALVAGE_SHOWN_MS) continue;
        out.push(e);
    }
    for (const [t, o] of _salvageShownAhead) {
        if (seen.has(t)) continue;
        const gx = t % GRID_W, gy = (t - gx) / GRID_W, e = getTileEntityRef(gx, gy) || (grid[gy] && grid[gy][gx] ? renderCellItem(grid[gy][gx]) : null);
        if (!o.on || !e || now - o.at > SALVAGE_SHOWN_MS) { _salvageShownAhead.delete(t); continue; }
        out.push(e);
    }
    return out;
}
// Per-unit move lines and target lines only for a selection this small
// (each costs a few views' reads a frame); bigger ones show their orders'
// points (getOrderMarkers).
const SELECTED_UNIT_LINES_MAX = 300;

// A selection this big (units and buildings) is outlined on the GPU
// (renderer3d drawSelectionMask: a mask of its footprints, outlined), not
// by tracing contours here (100k units: ~0.5 s each time). Any size beside
// the worker: a small selection's contours were traced again every frame its
// units moved (~31 ms/s of the page with 83 selected zoomed in, perf fuzz
// 2026-11-23).
const SELECTION_GPU_MIN = 1;
let _selMaskState; perMatch(() => { _selMaskState = { sel: null, len: -1, sub: '', mver: -1, frame: null, mask: null, version: 0, ents: null, elen: -1, buildings: null, count: 0, bversion: 0 }; });
function getSelectionMaskOverlay() {
    const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    if (!F || selectedUnits.length + selectedEntities.length < SELECTION_GPU_MIN) return null;
    if (!showSelectionOutlinesForUnits() && !showSelectionOutlinesForBuildings()) return null;
    const S = _selMaskState;
    let sub = ''; for (const k in activeSubGroups) if (activeSubGroups[k] === false) sub += k + ';';
    // The mask per slot: the selection's own (selectionIndex: kept as units
    // die, made again only for another selection; a pass over 300k selected
    // units on every new frame cost 10-30 ms). With a subgroup turned off or
    // unit outlines hidden: one of its own, made when those or the selection
    // change.
    const X = selectionIndex(), showUnits = showSelectionOutlinesForUnits();
    if (!sub && showUnits) {
        if (S.xver !== X.version || S.mask !== X.mask) { S.mask = X.mask; S.xver = X.version; S.version++; S.own = null; }
    } else {
        const active = sub && showUnits ? getActiveUnits() : null;
        if (S.sub !== sub || S.show !== showUnits || S.xver !== X.version || S.active !== active || !S.own || S.own.length < F.cap) {
            if (!S.own || S.own.length < F.cap) S.own = new Uint8Array(F.cap); else S.own.fill(0);
            if (active) for (let i = 0; i < active.length; i++) { const u = active[i], s = u && !u.dead ? u._s : -1; if (s >= 0 && s < S.own.length) S.own[s] = 1; }
            S.mask = S.own; S.xver = X.version; S.active = active; S.version++;
        }
    }
    S.sub = sub; S.show = showUnits;
    // The buildings: an entry each ([x, z, x, z, size, on]), made once per selection (or subgroup toggles) from the
    // structure table's columns; one that goes is switched off by its slot (the selection's slot index logs it:
    // hud.js selectionStructGone) and listed for the GPU copy to patch (buildingsOff). Made again at every death
    // (each a new selection array) it was ~3 ms of getters a tick with 33k selected buildings.
    const SX = typeof selectionStructIndex === 'function' ? selectionStructIndex() : null;
    const showB = showSelectionOutlinesForBuildings(), T = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
    if (S.ents !== selectedEntities || S.elen !== selectedEntities.length || S.showB !== showB || S.bsub !== sub || (SX && S.sxver !== SX.version)) {
        const ents = showB ? getActiveEntities() : [];
        const cap = T ? T.cap : 0;
        let B = S.buildings;
        if (!B || B.length < ents.length * 6 || B.length > Math.max(6, ents.length * 6) * 4) B = new Float32Array(Math.max(6, ents.length * 6));
        if (!S.bEntry || S.bEntry.length < cap) S.bEntry = new Int32Array(cap); else S.bEntry.fill(0);
        if (!S.bOff || S.bOff.length < ents.length) S.bOff = new Int32Array(Math.max(64, ents.length));
        const E = S.bEntry, X = T ? T.x : null, Y = T ? T.y : null, EN = T ? T.energy : null;
        let n = 0;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i];
            if (!e || e.dead) continue;
            const s = e._structView ? e._s : -1;
            let x, y;
            if (T && s >= 0 && s < cap) {
                if (e._kind < 4 && !(EN[s] > 0)) continue;
                x = X[s]; y = Y[s];
                if (!Number.isFinite(x) || !Number.isFinite(y)) { x = e.gx * TILE + TILE / 2; y = e.gy * TILE + TILE / 2; }
                E[s] = n + 1;
            } else {
                if (e.energy !== undefined && e.energy <= 0) continue;
                x = Number.isFinite(e.x) ? e.x : e.gx * TILE + TILE / 2; y = Number.isFinite(e.y) ? e.y : e.gy * TILE + TILE / 2;
            }
            const o = n++ * 6;
            B[o] = x; B[o + 1] = y; B[o + 2] = x; B[o + 3] = y; B[o + 4] = 17; B[o + 5] = 1;
        }
        S.ents = selectedEntities; S.elen = selectedEntities.length; S.showB = showB; S.bsub = sub; S.sxver = SX ? SX.version : -1;
        S.logAt = SX ? SX.logN : 0; S.offN = 0;
        S.buildings = B; S.count = n; S.bversion++;
    } else if (SX && S.logAt < SX.logN) {
        const B = S.buildings, E = S.bEntry, L = SX.log;
        for (let k = S.logAt; k < SX.logN; k++) {
            const s = L[k], j = s < E.length ? E[s] - 1 : -1;
            if (j < 0) continue;
            E[s] = 0; B[j * 6 + 5] = 0;
            if (S.offN < S.bOff.length) S.bOff[S.offN++] = j; else S.bversion++; // (a full list: the whole copy again)
        }
        S.logAt = SX.logN;
    }
    return { units: F, mask: S.mask, maskVersion: S.version, buildings: S.buildings, buildingCount: S.count, buildingsVersion: S.bversion,
        buildingsOff: S.bOff, buildingsOffN: S.offN, alpha: tickAlpha, tile: TILE, color: get3DRenderOwnerColor(localPlayerId) };
}

// The fog on the GPU (renderer3d: the ground's shader turns the grid's light
// into fog, a bilinear sample): the grid of the fog's light as it is (one
// flat buffer), no canvas made on this thread each tick (a pass over every
// tile, a blur, an upload: ~25 ms a tick on a 1000x1000 map). null: full
// visibility, or no flat grid (the canvas path).
function getFogGridForGpu() {
    if (fullVisibility || typeof getRenderVisibilityGrid !== 'function') return null;
    const rows = getRenderVisibilityGrid(), flat = rows && rows._flat;
    if (!flat || flat.length !== GRID_W * GRID_H) return null;
    return { data: flat, width: GRID_W, height: GRID_H, version: visibilityVersion, invNorm: 1 / Math.max(.0001, VISIBILITY_LIGHT_NORMALIZATION_RANGE),
        gamma: typeof _visibilityFogGamma === 'number' ? _visibilityFogGamma : 1.8, minAlpha: typeof _visibilityFogMinAlpha === 'number' ? _visibilityFogMinAlpha : .01 };
}

// ---- area outlines on the GPU ----
// The ground's area outlines drawn by its shader (renderer3d drawBackground)
// from the area of every tile (made once per map) and every area's color
// (again when areas change): crisp at every zoom. (Baked into the ground's
// texture, at ~2 px a tile on a 1000x1000 map, they were a blur.)
const AREA_OUTLINES_ON_GPU = true;
let _areaColorVersion; perMatch(() => { _areaColorVersion = 0; });
let _areaGridGpu; perMatch(() => { _areaGridGpu = { grid: null, w: 0, h: 0, tiles: null, colors: null, colorVersion: -1, count: 0 }; });
const _AREA_INACTIVE_RGBA = [128, 128, 128, 26];
const _AREA_LEVEL_RGBA = [[0, 255, 0, 153], [0, 255, 0, 204], [70, 170, 255, 204], [200, 0, 255, 204], [255, 150, 0, 204], [255, 220, 0, 230]];
function getAreaGridForGpu() {
    if (!AREA_OUTLINES_ON_GPU || !Array.isArray(areas) || !grid || !grid.length) return null;
    const A = _areaGridGpu;
    if (A.grid !== grid || A.w !== GRID_W || A.h !== GRID_H) {
        const tiles = new Uint8Array(GRID_W * GRID_H * 4);
        for (let y = 0; y < GRID_H; y++) {
            const row = grid[y];
            for (let x = 0; x < GRID_W; x++) {
                const id = renderCellValue(row[x], 'areaId'), o = (y * GRID_W + x) * 4, v = id >= 0 ? id + 1 : 0;
                tiles[o] = v & 255; tiles[o + 1] = (v >> 8) & 255; tiles[o + 2] = (v >> 16) & 255; tiles[o + 3] = 0;
            }
        }
        // Area membership is static. Pack each tile's outline edges in
        // alpha once, saving four neighbour fetches per ground fragment.
        const idAt = i => tiles[4*i] | (tiles[4*i+1] << 8) | (tiles[4*i+2] << 16);
        const count = GRID_W * GRID_H;
        for (let i = 0; i < count; i++) {
            const id = idAt(i);
            if (!id) continue;
            const x = i % GRID_W;
            tiles[i * 4 + 3] = (!x || idAt(i - 1) !== id ? 1 : 0)
                | (x + 1 === GRID_W || idAt(i + 1) !== id ? 2 : 0)
                | (i < GRID_W || idAt(i - GRID_W) !== id ? 4 : 0)
                | (i + GRID_W >= count || idAt(i + GRID_W) !== id ? 8 : 0);
        }
        A.grid = grid; A.w = GRID_W; A.h = GRID_H; A.tiles = tiles; A.tilesVersion = (A.tilesVersion || 0) + 1; A.colorVersion = -1;
    }
    if (A.colorVersion !== _areaColorVersion || !A.colors || A.count !== areas.length) {
        // (The array kept while it fits: area colours change often in a battle, and a new
        // one a change was ~2 MB a second of the page's garbage.)
        const n = Math.max(1, areas.length), rows = Math.ceil(n / 1024);
        let colors = A.colors;
        if (!colors || colors.length !== 1024 * rows * 4) colors = new Uint8Array(1024 * rows * 4); else colors.fill(0);
        for (let i = 0; i < areas.length; i++) {
            const a = areas[i];
            if (!a) continue;
            const c = a.active ? (_AREA_LEVEL_RGBA[a.multiplierLevel || 0] || _AREA_LEVEL_RGBA[_AREA_LEVEL_RGBA.length - 1]) : _AREA_INACTIVE_RGBA, o = a.id * 4;
            if (o + 3 < colors.length) { colors[o] = c[0]; colors[o + 1] = c[1]; colors[o + 2] = c[2]; colors[o + 3] = c[3]; }
        }
        A.colors = colors; A.colorRows = rows; A.count = areas.length; A.colorVersion = _areaColorVersion; A.colorsVersion = (A.colorsVersion || 0) + 1;
    }
    return { tiles: A.tiles, tilesVersion: A.tilesVersion, colors: A.colors, colorRows: A.colorRows, colorsVersion: A.colorsVersion, width: A.w, height: A.h };
}

// One byte per tile. The low bits mark exposed edges clockwise from north.
// Keep void values near 255 so the same texture filters as coverage at distance.
let _voidTiles; perMatch(() => { _voidTiles = { mask: null, w: 0, h: 0, version: -1, any: false }; });
function getVoidTilesForGpu() {
    const V = _voidTiles, n = GRID_W * GRID_H;
    if (typeof cellType === 'undefined' || !cellType || cellType.length !== n) return null;
    if (V.version !== mapVoidVersion || V.w !== GRID_W || V.h !== GRID_H) {
        if (!V.mask || V.mask.length !== n) V.mask = new Uint8Array(n);
        const M = V.mask, T = cellType, VOID = TYPE_VOID;
        let any = false;
        const w = GRID_W;
        for (let i = 0; i < n; i++) {
            if (T[i] !== VOID) { M[i] = 0; continue; }
            any = true;
            const x = i % w;
            M[i] = 240 | (i >= w && T[i - w] !== VOID ? 1 : 0) | (x + 1 < w && T[i + 1] !== VOID ? 2 : 0)
                | (i + w < n && T[i + w] !== VOID ? 4 : 0) | (x && T[i - 1] !== VOID ? 8 : 0);
        }
        V.w = GRID_W; V.h = GRID_H; V.version = mapVoidVersion; V.any = any;
    }
    return V.any ? V : null;
}

// The ground's walls for the GPU on large maps (more than 4096 px a side,
// where the 2D background is one floor or wall colour a tile anyway): the
// changed rows of a wall mask made from the cell types, nothing else. (The 2D
// background's redraw, its mip and a whole-texture upload with mipmaps at every
// wall change was ~5% of the page's frame time in a battle.) Null elsewhere.
function getGroundTilesForGpu() {
    if (!(WORLD_W > 4096 || WORLD_H > 4096) || typeof cellType === 'undefined' || !cellType || cellType.length !== GRID_W * GRID_H) return null;
    const G = _groundTiles, n = GRID_W * GRID_H;
    if (!G.mask || G.w !== GRID_W || G.h !== GRID_H) { G.mask = new Uint8Array(n); G.w = GRID_W; G.h = GRID_H; G.full = true; G.upY0 = G.upY1 = -1; }
    if (!G.floor) { const f = _parseHexColor(C_FLOOR), w = _parseHexColor(C_WALL); G.floor = [f.r / 255, f.g / 255, f.b / 255]; G.wall = [w.r / 255, w.g / 255, w.b / 255]; }
    const M = G.mask, T = cellType, WALL = TYPE_WALL, A = G.rx0, B = G.rx1;
    let y0 = -1, y1 = -1;
    if (G.full) {
        y0 = 0; y1 = GRID_H - 1; G.full = false;
        for (let i = 0; i < n; i++) M[i] = T[i] === WALL ? 255 : 0;
    } else if (G.dirtyY0 >= 0 && A && A.length === GRID_H) {
        // (The tiles marked (per row, an x range: renderer2d.js _markGroundTileRows); a row goes up only when a
        // wall there changed.)
        for (let y = G.dirtyY0; y <= G.dirtyY1; y++) {
            const x0 = A[y], x1 = B[y];
            if (x0 > x1) continue;
            A[y] = GRID_W; B[y] = -1;
            let ch = false;
            for (let i = y * GRID_W + x0, e = y * GRID_W + x1; i <= e; i++) { const m = T[i] === WALL ? 255 : 0; if (M[i] !== m) { M[i] = m; ch = true; } }
            if (ch) { if (y0 < 0) y0 = y; y1 = y; }
        }
    }
    if (A && A.length === GRID_H && G.dirtyY0 >= 0) for (let y = G.dirtyY0; y <= G.dirtyY1; y++) { A[y] = GRID_W; B[y] = -1; }
    G.dirtyY0 = G.dirtyY1 = -1;
    if (y0 >= 0) {
        // (Rows the renderer has not uploaded yet: theirs and these.)
        G.upY0 = G.upY0 < 0 ? y0 : Math.min(G.upY0, y0); G.upY1 = Math.max(G.upY1, y1);
        G.version++;
    }
    return G;
}

// The sight grid the page has for this player (the worker's, shared), as
// the GPU range outline's source; null when the mode is not the team's
// whole range or there is no such grid (the page computes its own).
function getRangeVisibilityOverlay() {
    if (renderRangeMode !== RENDER_RANGE_ALL || !renderRangeAllTeam || typeof visibilityRawFlat === 'undefined' || !visibilityRawFlat) return null;
    const V = visibilityRawFlat;
    if (V.player !== localPlayerId || !V.data || V.data.length < GRID_W * GRID_H) return null;
    return { data: V.data, width: GRID_W, height: GRID_H, version: V.version, seeThrough: renderRangeSeeThrough };
}
// The range overlay the GPU draws: the sight grid for the team's whole
// range, else the areas the chosen sources reach (range_overlay.js).
function getRangeGpuOverlay(selectedEntities = null, selectedUnitsList = null) {
    // (Off: the next mode starts its coverage afresh, range_overlay.js.)
    if (renderRangeMode === RENDER_RANGE_NONE) { rangeShownState.context = null; return null; }
    return getRangeVisibilityOverlay()
        || getRangeAreaOverlay(selectedEntities || getActiveEntities(), selectedUnitsList || getActiveUnitsForRender());
}
function buildScaleOverlays(cache) {
    // A big selection: outlined on the GPU (drawSelectionMask), every frame.
    const selectionMask = getSelectionMaskOverlay();
    if (selectionMask) {
        return cache.overlays = { lines: [], rings: [], rects: [], areaTiles: [], markers: getOrderMarkers(), bars: [], texts: [], worldTileSize: TILE,
            rangeVisibility: getRangeGpuOverlay(), selectionMask };
    }
    // (Boxes of 16-tile chunks: made again for a new selection at once, as
    // its units move at most 5 times a second: 100k selected units each
    // tick cost ~13 ms.)
    const key = selectedUnits.length + '|' + selectedEntities.length + '|' + JSON.stringify(activeSubGroups), nowMs = performance.now();
    if (cache.overlayKey === key && cache.selectedUnits === selectedUnits && cache.selectedEntities === selectedEntities
        && (cache.overlayTick === gameTime || nowMs - (cache.overlayAt || 0) < 200)) { cache.overlays.rangeVisibility = getRangeGpuOverlay(); cache.overlays.markers = getOrderMarkers(); return cache.overlays; }
    cache.overlayTick = gameTime; cache.overlayAt = nowMs;
    const overlays = { lines: [], rings: [], rects: [], areaTiles: [], markers: getOrderMarkers(), bars: [], texts: [], worldTileSize: TILE, rangeVisibility: getRangeGpuOverlay() };
    const cw = Math.ceil(GRID_W / 16), nb = cw * Math.ceil(GRID_H / 16);
    let B = cache.overlayBoxes;
    if (!B || B.n !== nb) B = cache.overlayBoxes = { n: nb, box: new Float32Array(nb * 4), stamp: new Int32Array(nb), now: 0, used: new Int32Array(nb), count: 0 };
    const stamp = ++B.now, box = B.box, used = B.used;
    B.count = 0;
    const add = (x, z) => {
        const k = Math.floor(z / 16) * cw + Math.floor(x / 16);
        if (!(k >= 0 && k < nb)) return;
        const o = k * 4;
        if (B.stamp[k] !== stamp) { B.stamp[k] = stamp; used[B.count++] = k; box[o] = x; box[o + 1] = z; box[o + 2] = x; box[o + 3] = z; return; }
        if (x < box[o]) box[o] = x; if (z < box[o + 1]) box[o + 1] = z; if (x > box[o + 2]) box[o + 2] = x; if (z > box[o + 3]) box[o + 3] = z;
    };
    const groups = { values() { const out = []; for (let i = 0; i < B.count; i++) { const o = used[i] * 4; out.push([box[o], box[o + 1], box[o + 2], box[o + 3]]); } return out; } };
    // Units: from the frame's columns (no getters: 100k selected units read
    // through views took ~10 ms a tick).
    const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    for (const e of getActiveUnitsForRender()) {
        if (!e || e.dead) continue;
        const s = e._s;
        if (F && s >= 0) { if (F.energy[s] <= 0) continue; add(F.x[s] / TILE, F.y[s] / TILE); continue; }
        if (e.energy <= 0) continue;
        add(Number.isFinite(e.x) ? e.x / TILE : e.gx + .5, Number.isFinite(e.y) ? e.y / TILE : e.gy + .5);
    }
    for (const e of getActiveEntities()) {
        if (!e || e.dead || e.energy <= 0) continue;
        add(Number.isFinite(e.x) ? e.x / TILE : e.gx + .5, Number.isFinite(e.y) ? e.y / TILE : e.gy + .5);
    }
    for (const b of groups.values()) {
        const x = b[0] - .5, z = b[1] - .5, r = b[2] + .5, t = b[3] + .5;
        for (const p of [[x,z,r,z],[r,z,r,t],[r,t,x,t],[x,t,x,z]]) overlays.lines.push({ x1: p[0], z1: p[1], x2: p[2], z2: p[3], color: '#6f8', dashed: false });
    }
    cache.overlayKey = key; cache.selectedUnits = selectedUnits; cache.selectedEntities = selectedEntities;
    return cache.overlays = overlays;
}

function build3DFrameData(flat2d = false) {
    let _ph = _r3dPhase('', 0);
    prewarm3DTopTextures();
    if (_staticSigTick !== gameTime) { _staticSigTick = gameTime; _staticSigPhase = 0; } else _staticSigPhase++;
    const sourceView = getLiveRenderView();
    // Every live scene uses the same per-entity LOD selection. Build the
    // projection before culling; zoom never switches to a different renderer.
    const projection = get3DProjectionSnapshot(); projection.flat2d = flat2d;
    renderer3dInstance.buildViewProjection(projection);
    const queryBounds = flat2d ? getVisibleWorldBounds(2 + Math.ceil(getRenderViewPad() / Math.max(.01, camera.zoom) / TILE)) : get3DVisibleWorldBounds();
    let { grid, units, towers, barracks, collectorSpawners, goldMines, astarMines, projectiles, particles, visibilityGrid, unitSlots } = getChunkRenderView(sourceView, queryBounds, flat2d);
    // Detail per unit, by its drawn size, within a budget (see
    // _unitDetailSplit): the rest are the GPU's glyphs, drawn from the frame.
    const unitDetail = _isLiveUnitList(sourceView.units) ? _unitDetailSplit(units, flat2d, queryBounds, unitSlots) : null;
    if (unitDetail) units = unitDetail.units;
    // The same for structures: the near ones in detail, the rest glyphs.
    // (A remembered view's structures, Team + history, too: its far ones are
    // glyphs of an instance layer, there being no table of them.)
    const structLive = _isLiveRenderGrid(grid);
    const structFrame = _structureRenderFrame(sourceView);
    const structDetail = _isLiveUnitList(sourceView.units) ? _structureDetailSplit([towers, barracks, collectorSpawners, goldMines, astarMines], flat2d, queryBounds, structLive, structFrame) : null;
    if (structDetail) [towers, barracks, collectorSpawners, goldMines, astarMines] = structDetail.lists;
    // (A remembered view in columns, Team + history, with no split: its
    // lists and cells, as the canvas renderer has them.)
    else if (sourceView.historyColumns) ({ grid, towers, barracks, collectorSpawners, goldMines, astarMines } = getLiveRenderView(true));
    const farFloorItems = structDetail && !structLive && !structDetail.frame ? [] : null;

    begin3DTextureFrame();
    // (The loading sweep's frames, under the overlay: all that a view shows.)
    const sweep = typeof _viewSweepSaved !== 'undefined' && !!_viewSweepSaved, builds = sweep ? VIEW_SWEEP_BUILDS : RENDERER3D_EXACT_BUILDS_PER_FRAME, buildMs = sweep ? 50 : 2;
    renderer3dExactTextureBuildsRemaining = builds;
    renderer3dExactTextureTimeRemaining = buildMs;
    renderer3dExactUnitTextureBuildsRemaining = builds;
    renderer3dExactUnitTextureTimeRemaining = buildMs;
    // The overscan margin is drawn too (see getRenderViewPad).
    let bounds = flat2d ? getVisibleWorldBounds(2 + Math.ceil(getRenderViewPad() / Math.max(0.01, camera.zoom) / TILE)) : get3DVisibleWorldBounds();
    let alpha = tickAlpha;
    // All entity models below are procedural: their shader uses the top/status
    // panel and side tint, never the legacy animated side texture.
    let objects = [];
    objects.flat2d = flat2d;
    // 2D: scene objects (structures, units without a panel) move into the
    // sprite batch in order, between directly written sprites.
    let flatBatch = flat2d ? _getRenderer3DFlatBatch() : null;
    let flatDrained = 0;
    let drainFlatObjects = () => {
        while (flatDrained < objects.length) flatBatch.pushObject(objects[flatDrained++]);
    };
    let buildPreview = getCurrentBuildPreviewData();
    let centerX = camera.x + bounds.vw * 0.5;
    let centerY = camera.y + bounds.vh * 0.5;
    // Stable world-space textures: camera motion changes matrices, not pixels.
    if (_staticCacheCommitVersion < 0 || !_combinedBgCanvas) commitStaticCaches(true, 'background');
    let backgroundMinX = 0, backgroundMinY = 0;
    let backgroundMaxX = WORLD_W, backgroundMaxY = WORLD_H;
    let backgroundCanvasFor3D = getBackgroundMip(Math.min(1, 4096 / Math.max(WORLD_W, WORLD_H)));
    // (Large maps: the ground's tiles on the GPU; the 2D background is then left as it is.)
    const groundTiles = getGroundTilesForGpu();
    _groundTilesActive = !!groundTiles;
    let backgroundVersionFor3D = _backgroundContentVersion;
    _ph = _r3dPhase('startPre', _ph);
    const fogGrid = getFogGridForGpu();
    if (!fullVisibility && !fogGrid) rebuildVisibilityMaskCacheIfNeeded();
    _ph = _r3dPhase('visMask', _ph);
    let overlays = build3DOverlayData(bounds, alpha);
    overlays.flatSiteMarks = flat2d;
    _ph = _r3dPhase('overlays', _ph);
    let fxBatch = renderer3dFxBatch || (renderer3dFxBatch = new window.Defence3Renderer3D.FxBatch());
    let fxPixelsPerTile = flat2d ? camera.zoom * TILE : ((renderer3dInstance && renderer3dInstance.lodPixelsPerWorld) || 32);
    // Live effects are culled by live visibility, never by remembered fog.
    beginFrameEffects(fxBatch, flat2d, bounds, getTeamLightingGrid(), fxPixelsPerTile, renderer3dInstance);
    let unitOccupiedTileKeys = renderer3dOccupiedTiles;
    unitOccupiedTileKeys.begin(GRID_W * GRID_H);
    renderer3dStaticFrame.occupied = unitOccupiedTileKeys;
    renderer3dStaticFrame.flat2d = !!flat2d;
    // Settings that change cached objects (view mode, fog, level labels).
    // Flat 2D shows labels by zoom for everything at once; in 3D each thing
    // decides by its own distance, checked by the caches per thing.
    let view3DKey = (flat2d ? 1 : 0) | (fullVisibility ? 2 : 0) | (levelVisibilityMode << 4)
        | (flat2d ? (shouldShowUnitLevels() ? 4 : 0) | (shouldShowBuildingLevels() ? 8 : 0) : 0);
    renderer3dStaticFrame.view = view3DKey;
    let overlapNowMs = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
    let activeOverlapFadeKeys = new Set();
    renderer3dStaticFrame.overlapNowMs = overlapNowMs;
    renderer3dStaticFrame.overlapFadeKeys = activeOverlapFadeKeys;
    // Tall structures still ease down when occupied; low platforms stay solid.
    // Occupied structures keep part of their height (RENDERER3D_OVERLAP_*).
    // Flat sprites have no height.
    let getOverlapFadeForTile = (gx, gy) => flat2d ? null : ({
        gx, gy, occupied: unitOccupiedTileKeys.has(gy * GRID_W + gx),
        nowMs: overlapNowMs, activeKeys: activeOverlapFadeKeys
    });
    let getUnitHeightOffset = (unit) => {
        let id = Number(unit && unit.id) || 0;
        let bucket = ((id * 1103515245) >>> 0) % 7;
        return 0.012 + bucket * 0.003;
    };
    let getTileLightLevel = (gx, gy) => {
        if (fullVisibility) return 1;
        let lighting = visibilityGrid;
        let raw = (lighting[gy] && lighting[gy][gx]) || 0;
        return Math.max(0, Math.min(1, raw / VISIBILITY_LIGHT_NORMALIZATION_RANGE));
    };
    // Snakes render as their head only. The mounted panel is part of the
    // model: uniform footprint scale keeps it square, and it turns with it.
    let pushSnakeRenderObjects = (target, unit, headX, headY, footprint) => {
        let ownerTint = get3DDamageFlashTint(unit, get3DRenderOwnerColor(unit.owner));
        const sideTint = get3DDamageFlashTint(unit, '#3dff64');
        const heightOffset = getUnitHeightOffset(unit);
        let snake2DTexture = get3DExact2DTexture(unit, true);
        let unitStatus = snake2DTexture ? null : get3DUnitTextureStatus(unit);
        let snakeTextureKey = snake2DTexture ? snake2DTexture._renderer3DExactKey : `unit:${unit.unitType || 'snake'}:${unit.owner}:${unitStatus.keySuffix || ''}`;
        push3DRenderObject(target, {
            modelKey: `unit_${unit.unitType || 'snake'}`,
            x: headX / TILE,
            y: heightOffset,
            z: headY / TILE,
            scaleX: footprint,
            scaleY: Math.max(0.24, footprint * 0.52),
            scaleZ: footprint,
            visibilitySource: unit,
            rotationY: Math.atan2(Number(unit.vx) || 0, Number(unit.vy) || 1),
            tint: ownerTint,
            renderShape: 'cylinder',
            topTextureKey: snake2DTexture ? snake2DTexture._renderer3DExactKey : snakeTextureKey,
            topTextureCanvas: snake2DTexture || get3DUnitTopTexture(unit, unit.owner, unitStatus),
            statusTextureCanvas: unit._historyGhost ? null : get3DStatusTexture(getUnit3DStatusState(unit, getUnit3DActivity(unit))),
            sideTint,
        });
    };

    UNIT_3D_REBUILD_TICKS = Math.max(UNIT_3D_REBUILD_TICKS_MIN, Math.min(8, Math.ceil(units.length / 1000)));
    // The unit layer: reused from its tick, or built this frame.
    let unitLayer = null, layerReuse = false, previousOccupied = null;
    _simpleShadows = !!(graphicsOptions && graphicsOptions.shadows === 'simple');
    if (!flat2d && RENDERER3D_UNIT_LAYER_ENABLED && renderer3dInstance) {
        let L = renderer3dUnitLayer;
        // (A big zoom change rebuilds too: model detail follows on-screen size.)
        layerReuse = !!(L && L.tick === unitsRenderStamp() && L.view === view3DKey && L.fullVis === fullVisibility && L.player === localPlayerId
            && L.units === units && L.unitCount === units.length && L.detailVersion === (unitDetail?.columns.detailMaskVersion || 0) && Math.abs(camera.zoom / L.zoom - 1) < 0.25
            && bounds.minGx >= L.bounds.minGx && bounds.maxGx <= L.bounds.maxGx && bounds.minGy >= L.bounds.minGy && bounds.maxGy <= L.bounds.maxGy);
        if (layerReuse) { unitLayer = L; renderer3dUnitLayerStats.reuse++; }
        else {
            if (L && L.occupied && L.view === view3DKey) previousOccupied = L.occupied;
            renderer3dUnitLayerStats.build++;
            let why = !L ? 'none' : L.tick !== unitsRenderStamp() ? 'tick' : L.view !== view3DKey ? 'view' : L.units !== units || L.unitCount !== units.length ? 'units'
                : L.fullVis !== fullVisibility || L.player !== localPlayerId ? 'player' : 'bounds';
            renderer3dUnitLayerStats.why[why] = (renderer3dUnitLayerStats.why[why] || 0) + 1;
            // A margin around the view, so panning between ticks keeps it.
            let mx = Math.max(4, Math.ceil((bounds.maxGx - bounds.minGx) * 0.3)), my = Math.max(4, Math.ceil((bounds.maxGy - bounds.minGy) * 0.3));
            unitLayer = renderer3dUnitLayer = {
                tick: unitsRenderStamp(), view: view3DKey, fullVis: fullVisibility, player: localPlayerId, units, unitCount: units.length, zoom: camera.zoom, detailVersion: unitDetail?.columns.detailMaskVersion || 0,
                bounds: { minGx: bounds.minGx - mx, maxGx: bounds.maxGx + mx, minGy: bounds.minGy - my, maxGy: bounds.maxGy + my },
                objects: [], occupied: [], perFrame: [], motion: [], fallback: [], version: ++renderer3dUnitLayerVersion
            };
            renderer3dInstance.beginUnitLayerWrite(unitLayer.version);
        }
    } else renderer3dUnitLayer = null;
    let layerBuilding = !!(unitLayer && !layerReuse);
    let unitBounds = layerBuilding ? unitLayer.bounds : bounds;
    // With the layer, occupied tiles are collected in the unit pass below;
    // structures (drawn first) use the layer's, a tick old on build frames.
    if (layerReuse) {
        for (let k of unitLayer.occupied) unitOccupiedTileKeys.add(k);
    } else if (layerBuilding && previousOccupied) {
        for (let k of previousOccupied) unitOccupiedTileKeys.add(k);
    }
    // Occupied tiles lower tall structures in 3D; low decks are walkable.
    if (!flat2d && !unitLayer) for (let u of units) {
        if (u.dead) continue;
        let ux = u.prevX + (u.x - u.prevX) * alpha;
        let uy = u.prevY + (u.y - u.prevY) * alpha;
        let ugx = Math.floor(ux / TILE), ugy = Math.floor(uy / TILE);
        if (ugx < bounds.minGx - 1 || ugx > bounds.maxGx + 1 || ugy < bounds.minGy - 1 || ugy > bounds.maxGy + 1) continue;
        if (!fullVisibility && (!visibilityGrid[ugy] || visibilityGrid[ugy][ugx] === 0)) continue;
        unitOccupiedTileKeys.add(ugy * GRID_W + ugx);
    }

    _ph = _r3dPhase('start', _ph);
    // STRUCTURE LAYER (3D): structures whose cached object is reused
    // unchanged (no flash or rebuild) are drawn from a buffer the
    // renderer keeps (see renderer3d.js, the static arena) until the next
    // tick or view change; on the frames between only the others are
    // processed. Activity effects and overlap-fade states are kept up.
    let staticLayer = null, staticReuse = false;
    if (!flat2d && RENDERER3D_UNIT_LAYER_ENABLED && renderer3dInstance) {
        let S = renderer3dStaticLayer;
        let sameView = !!(S && S.view === view3DKey && S.fullVis === fullVisibility && S.player === localPlayerId && S.grid === grid
            && S.detail === structDetail && Math.abs(camera.zoom / S.zoom - 1) < 0.25
            && bounds.minGx >= S.bounds.minGx && bounds.maxGx <= S.bounds.maxGx && bounds.minGy >= S.bounds.minGy && bounds.maxGy <= S.bounds.maxGy);
        staticReuse = sameView && S.tick === gameTime && S.visVersion === visibilityVersion && S.visGrid === visibilityGrid;
        // A tick frame also builds the unit layer: the structures keep the
        // previous tick's layer for this one frame and rebuild on the next,
        // so the two builds do not share a frame.
        // (Ticks may come in groups: any older layer.)
        if (!staticReuse && sameView && layerBuilding && S.tick < gameTime) staticReuse = true;
        if (staticReuse) staticLayer = S;
        else {
            let mx = Math.max(4, Math.ceil((bounds.maxGx - bounds.minGx) * 0.3)), my = Math.max(4, Math.ceil((bounds.maxGy - bounds.minGy) * 0.3));
            staticLayer = renderer3dStaticLayer = {
                tick: gameTime, view: view3DKey, fullVis: fullVisibility, player: localPlayerId, visVersion: visibilityVersion, visGrid: visibilityGrid, grid, zoom: camera.zoom, detail: structDetail,
                bounds: { minGx: bounds.minGx - mx, maxGx: bounds.maxGx + mx, minGy: bounds.minGy - my, maxGy: bounds.maxGy + my },
                objects: [], perFrame: [], activity: [], fadeKeys: [], version: ++renderer3dStaticLayerVersion
            };
        }
    } else renderer3dStaticLayer = null;
    let staticBuilding = !!(staticLayer && !staticReuse);
    let sBounds = staticBuilding ? staticLayer.bounds : bounds;
    // One structure: stable ones go to the layer being built, the rest are
    // remembered for the frames that reuse it.
    let structureStep = (entity, fn, x, y) => {
        if (!staticBuilding) { fn(entity, x, y); return; }
        let before = objects.length;
        _staticReuseHit = false;
        fn(entity, x, y);
        let n = objects.length - before;
        if (n === 0) return;
        // Served from its cache, or just rebuilt into a cache entry that is
        // not easing, flashing or waiting for its panel.
        let entry = entity._r3dStatic;
        let stable = _staticReuseHit || !!(entry && entry.object === objects[before] && !entry.dynamic);
        for (let k = before; stable && k < objects.length; k++) if (!(objects[k].alpha >= 0.999)) stable = false;
        // By name: the frames reusing the layer call their own step
        // functions (a stored closure would push into this frame's list).
        if (!stable) { staticLayer.perFrame.push({ step: fn.name, entity, x, y }); return; }
        let first = objects[before];
        for (let k = before; k < objects.length; k++) {
            let o = objects[k];
            staticLayer.objects.push(o);
            _pin3DPanelToStatic(o.topTextureCanvas, staticLayer.version);
            if (o.overlapFadeKey !== undefined) staticLayer.fadeKeys.push(o.overlapFadeKey);
        }
        objects.length = before;
        if (_structureHasActivity(entity)) staticLayer.activity.push(entity, first);
    };
    // (A remembered view in columns has no cells: the item's own owner.)
    let pushCellItemStep = (item, x, y) => pushCellItem(x, y, grid[y][x] || { item, owner: item.owner, type: undefined });
    let pushGoldMine = (m) => {
        if (m.gx < sBounds.minGx || m.gx > sBounds.maxGx || m.gy < sBounds.minGy || m.gy > sBounds.maxGy) return;
        if (!fullVisibility && (!visibilityGrid[m.gy] || visibilityGrid[m.gy][m.gx] === 0)) return;

        if (_reuseStatic3DObject(objects, m, m.gx, m.gy)) return;
        let mine2DTexture = get3DExact2DMineTexture('gold', m.gold);
        push3DRenderObject(objects, {
            modelKey: m.gold > 0 ? 'gold_mine_active' : 'gold_mine_empty',
            pickSource: m,
            x: m.gx + 0.5,
            z: m.gy + 0.5,
            y: 0,
            scaleX: 0.9,
            scaleY: 0.35,
            scaleZ: 0.9,
            heightMode: 'mine',
            tint: '#f0c83a',
            alpha: 1,
            topTextureKey: mine2DTexture ? mine2DTexture._renderer3DExactKey : 'mine:gold',
            topTextureCanvas: mine2DTexture,
            sideTint: '#f0c83a'
        });
        _rememberStatic3DObject(objects, m, m.gx, m.gy, !mine2DTexture);
    };
    if (!staticReuse) for (let m of goldMines) structureStep(m, pushGoldMine);

    let pushAstarMine = (m) => {
        if (m.gx < sBounds.minGx || m.gx > sBounds.maxGx || m.gy < sBounds.minGy || m.gy > sBounds.maxGy) return;
        if (!fullVisibility && (!visibilityGrid[m.gy] || visibilityGrid[m.gy][m.gx] === 0)) return;

        if (_reuseStatic3DObject(objects, m, m.gx, m.gy)) return;
        let mine2DTexture = get3DExact2DMineTexture('astar', m.astar);
        push3DRenderObject(objects, {
            modelKey: m.astar > 0 ? 'astar_mine_active' : 'astar_mine_empty',
            pickSource: m,
            x: m.gx + 0.5,
            z: m.gy + 0.5,
            y: 0,
            scaleX: 0.9,
            scaleY: 0.35,
            scaleZ: 0.9,
            heightMode: 'mine',
            tint: '#d8d8e8',
            alpha: 1,
            topTextureKey: mine2DTexture ? mine2DTexture._renderer3DExactKey : 'mine:astar',
            topTextureCanvas: mine2DTexture,
            sideTint: '#d8d8e8'
        });
        _rememberStatic3DObject(objects, m, m.gx, m.gy, !mine2DTexture);
    };
    if (!staticReuse) for (let m of astarMines) structureStep(m, pushAstarMine);

    let pushCellItem = (x, y, cell) => {
        // Barracks and spawners are cell items too, but draw themselves in
        // their own passes below (drawFloorItem leaves their panel blank).
        // Both passes share the per-entity static object cache, so pushing
        // them here would let the blank floor object replace the real one.
        if (typeof renderCellItem(cell).draw === 'function') return;

        if (_reuseStatic3DObject(objects, renderCellItem(cell), x, y)) { _pushStructureActivity(objects, renderCellItem(cell), flat2d); return; }
        let item2DTexture = get3DExact2DFloorTexture(renderCellItem(cell), renderCellItemOwner(cell));
        // (The budget spent and no panel before: the type's plain stand-in, made while the match loaded.)
        let itemStatus = item2DTexture ? null : renderer3dExactTextureFallback ? R3D_PLAIN_STATUS : get3DBuildingTextureStatus(renderCellItem(cell));
        let isFarmItem = renderCellItem(cell).type === 'farm' || renderCellItem(cell).type === 'astar_farm';
        push3DRenderObject(objects, {
            modelKey: `item_${renderCellItem(cell).type || 'floor'}`,
            x: x + 0.5,
            y: get3DConstructionLift(renderCellItem(cell)),
            z: y + 0.5,
            scaleX: 0.84,
            scaleY: (renderCellItem(cell).type === 'house' ? 0.82 : isFarmItem ? 0.72 : 0.14),
            overlapFade: isFarmItem ? null : getOverlapFadeForTile(x, y),
            scaleZ: 0.84,
            preserveModelHeight: renderCellItem(cell).type === 'house' || isFarmItem,
            visibilitySource: renderCellItem(cell),
            rotationY: -(Number(renderCellItem(cell).angle) || 0),
            tint: get3DDamageFlashTint(renderCellItem(cell), get3DRenderOwnerColor(renderCellItemOwner(cell))),
            alpha: get3DConstructionAlpha(renderCellItem(cell)),
            topTextureKey: item2DTexture ? item2DTexture._renderer3DExactKey : `item:${renderCellItem(cell).type}:${renderCellItemOwner(cell)}:${itemStatus.keySuffix}`,
            topTextureCanvas: item2DTexture || get3DTopTextureForFloorItem(renderCellItem(cell), itemStatus),
            sideTint: get3DDamageFlashTint(renderCellItem(cell), (BASE_CARD_TYPES[renderCellItem(cell).type] || {}).color || get3DRenderOwnerColor(renderCellItemOwner(cell)))
        });
        _rememberStatic3DObject(objects, renderCellItem(cell), x, y, !item2DTexture || renderer3dExactTextureFallback);
        _pushStructureActivity(objects, renderCellItem(cell), flat2d);
    };
    // Floor items in row-major order. The live tile index lists them, so
    // only a remembered (history) grid needs a scan of every visible tile.
    if (staticReuse) {
        // Nothing to walk: only what could not be kept.
    } else if (structDetail?.frame || _isLiveRenderGrid(grid)) {
        let items = structDetail?.floors || getCellItemsRowMajor();
        for (let i = findCellItemRowStart(items, sBounds.minGy); i < items.length; i++) {
            let item = items[i], x = item.gx, y = item.gy;
            if (y > sBounds.maxGy) break;
            if (x < sBounds.minGx || x > sBounds.maxGx) continue;
            // (A remembered view in columns has no cells: its floor items
            // are its frame's sources.)
            let cell = grid[y][x];
            if (cell ? renderCellItem(cell) !== item : !sourceView.historyColumns) continue;
            if (!fullVisibility && (!visibilityGrid[y] || visibilityGrid[y][x] === 0)) continue;
            // (Floor items are flat buildings: past the split's threshold,
            // the GPU's glyphs, as buildings.)
            if (structDetail && !structDetail.selected.has(item)) continue;
            structureStep(item, pushCellItemStep, x, y);
        }
    } else {
        for (let y = sBounds.minGy; y <= sBounds.maxGy; y++) {
            let gridRow = grid[y];
            let visRow = visibilityGrid[y];
            if (!gridRow) continue;
            for (let x = sBounds.minGx; x <= sBounds.maxGx; x++) {
                let cell = gridRow[x];
                if (!cell || !renderCellItem(cell)) continue;
                if (!fullVisibility && (!visRow || visRow[x] === 0)) continue;
                // (Past the split's threshold: the glyph layer's.)
                if (farFloorItems && structDetail.pxAt(x, y) <= structDetail.T) { farFloorItems.push([renderCellItem(cell), x, y, renderCellItemOwner(cell)]); continue; }
                structureStep(renderCellItem(cell), pushCellItemStep, x, y);
            }
        }
    }

    let pushTower = (t) => {
        if (t.gx < sBounds.minGx - 1 || t.gx > sBounds.maxGx + 1 || t.gy < sBounds.minGy - 1 || t.gy > sBounds.maxGy + 1) return;
        if (!fullVisibility && (!visibilityGrid[t.gy] || visibilityGrid[t.gy][t.gx] === 0)) return;

        if (_reuseStatic3DObject(objects, t, t.gx, t.gy)) return;
        let isPortal = String(t.type || '').startsWith('cloud');
        let tower2DTexture = get3DExact2DTexture(t, false, !flat2d && !isPortal);
        let tower2DTextureFallback = renderer3dExactTextureFallback;
        // (The exact panels' budget spent, none before: the plain building picture (no bars, no turret angle), one
        // a kind, owner and subtype, until the panel is drawn on a later frame (a status-keyed one a building drew and
        // uploaded ~100 a frame at a zoom in from far: 200 ms frames).)
        let towerStatus = tower2DTexture ? null : tower2DTextureFallback ? R3D_PLAIN_STATUS : get3DBuildingTextureStatus(t);
        let towerAngle = tower2DTextureFallback ? 0 : t.angle || 0;
        push3DRenderObject(objects, {
            modelKey: `tower_${t.type || 'base'}`,
            x: t.x / TILE,
            y: get3DConstructionLift(t),
            z: t.y / TILE,
            scaleX: isPortal ? 0.96 : 0.82,
            scaleY: 1.05,
            overlapFade: isPortal ? null : getOverlapFadeForTile(t.gx, t.gy),
            scaleZ: isPortal ? 0.96 : 0.82,
            visibilitySource: t,
            preserveModelHeight: true,
            rotationY: isPortal || t.type === 'laser' ? 0 : Math.PI * 0.5 - (t.underConstruction ? 0 : Number(t.angle) || 0),
            tint: get3DDamageFlashTint(t, get3DRenderOwnerColor(t.owner)),
            alpha: get3DConstructionAlpha(t),
            topTextureKey: tower2DTexture ? tower2DTexture._renderer3DExactKey : `tower:${t.type}:${t.owner}:${_quantizeTowerAngleIndex(towerAngle)}:${towerStatus.keySuffix}`,
            topTextureCanvas: tower2DTexture || get3DBuildingTopTexture('tower', t.owner, { subtype: t.type, color: t.baseStats && t.baseStats.color, angle: towerAngle, angleKey: _quantizeTowerAngleIndex(towerAngle), active: t.type === 'laser' ? t.connectedLasers && t.connectedLasers.length > 0 : true, status: towerStatus, statusKey: towerStatus.keySuffix }),
            sideTint: get3DDamageFlashTint(t, (t.baseStats && t.baseStats.color) || get3DRenderOwnerColor(t.owner))
        });
        _rememberStatic3DObject(objects, t, t.gx, t.gy, !tower2DTexture || tower2DTextureFallback);
    };
    if (!staticReuse) for (let t of towers) structureStep(t, pushTower);

    let pushSpawner = (s) => {
        if (s.gx < sBounds.minGx || s.gx > sBounds.maxGx || s.gy < sBounds.minGy || s.gy > sBounds.maxGy) return;
        if (!fullVisibility && (!visibilityGrid[s.gy] || visibilityGrid[s.gy][s.gx] === 0)) return;

        if (_reuseStatic3DObject(objects, s, s.gx, s.gy)) { _pushStructureActivity(objects, s, flat2d); _pushProductionGhost(objects, s, flat2d); return; }
        let spawner2DTexture = get3DExact2DTexture(s);
        let spawner2DTextureFallback = renderer3dExactTextureFallback;
        let spawnerExtraBars = spawner2DTexture ? null : [];
        if (!spawner2DTexture && !spawner2DTextureFallback && !s.underConstruction && spawnQueueCount(s) > 0 && s.spawnCooldown > 0) {
            spawnerExtraBars.push({ pct: s.spawnTimer / s.spawnCooldown, bgColor: typeof QUEUE_BAR_TRACK === 'string' ? QUEUE_BAR_TRACK : '#6a6a6a', fillColor: (s.spawnTimer / s.spawnCooldown) > 0.8 ? '#4f4' : '#fa0' });
        }
        let spawnerStatus = spawner2DTexture ? null : spawner2DTextureFallback ? R3D_PLAIN_STATUS : get3DBuildingTextureStatus(s, spawnerExtraBars);
        push3DRenderObject(objects, {
            modelKey: `spawner_${s.type || 'base'}`,
            statusTextureCanvas: get3DWorkshopSignTexture(s.type),
            x: s.x / TILE,
            y: get3DConstructionLift(s),
            z: s.y / TILE,
            scaleX: 0.95,
            scaleY: get3DStructureModelHeight(s.type),
            preserveModelHeight: true,
            scaleZ: 0.95,
            visibilitySource: s,
            tint: get3DDamageFlashTint(s, get3DRenderOwnerColor(s.owner)),
            alpha: get3DConstructionAlpha(s),
            topTextureKey: spawner2DTexture ? spawner2DTexture._renderer3DExactKey : `spawner:${s.type}:${s.owner}:${spawnerStatus.keySuffix}`,
            topTextureCanvas: spawner2DTexture || get3DBuildingTopTexture(_r3dSpawnerTopKind(s.type), s.owner,
                { subtype: s.type, status: spawnerStatus, statusKey: spawnerStatus.keySuffix }
            ),
            sideTint: get3DDamageFlashTint(s, WORKSHOP_TRIM[s.type] || (BASE_CARD_TYPES[s.type] || {}).color || get3DRenderOwnerColor(s.owner))
        });
        _rememberStatic3DObject(objects, s, s.gx, s.gy, !spawner2DTexture || spawner2DTextureFallback);
        _pushStructureActivity(objects, s, flat2d);
        _pushProductionGhost(objects, s, flat2d);
    };
    if (!staticReuse) for (let s of collectorSpawners) structureStep(s, pushSpawner);

    let pushBarrack = (b) => {
        if (b.gx < sBounds.minGx || b.gx > sBounds.maxGx || b.gy < sBounds.minGy || b.gy > sBounds.maxGy) return;
        if (!fullVisibility && (!visibilityGrid[b.gy] || visibilityGrid[b.gy][b.gx] === 0)) return;

        if (_reuseStatic3DObject(objects, b, b.gx, b.gy)) { _pushStructureActivity(objects, b, flat2d); _pushProductionGhost(objects, b, flat2d); return; }
        let barrack2DTexture = get3DExact2DTexture(b);
        let barrack2DTextureFallback = renderer3dExactTextureFallback;
        let barrackExtraBars = barrack2DTexture ? null : [];
        if (!barrack2DTexture && !barrack2DTextureFallback && !b.underConstruction && spawnQueueCount(b) > 0 && b.spawnCooldown > 0) {
            barrackExtraBars.push({ pct: b.spawnTimer / b.spawnCooldown, bgColor: typeof QUEUE_BAR_TRACK === 'string' ? QUEUE_BAR_TRACK : '#6a6a6a', fillColor: (b.spawnTimer / b.spawnCooldown) > 0.8 ? '#4f4' : '#fa0' });
        }
        let barrackStatus = barrack2DTexture ? null : barrack2DTextureFallback ? R3D_PLAIN_STATUS : get3DBuildingTextureStatus(b, barrackExtraBars);
        push3DRenderObject(objects, {
            modelKey: `barrack_${b.unitType || 'norm'}`,
            x: b.x / TILE,
            y: get3DConstructionLift(b),
            z: b.y / TILE,
            scaleX: 0.98,
            scaleY: get3DStructureModelHeight('barrack'),
            preserveModelHeight: true,
            scaleZ: 0.98,
            visibilitySource: b,
            tint: get3DDamageFlashTint(b, get3DRenderOwnerColor(b.owner)),
            alpha: get3DConstructionAlpha(b),
            topTextureKey: barrack2DTexture ? barrack2DTexture._renderer3DExactKey : `barrack:${b.unitType}:${b.owner}:${barrackStatus.keySuffix}`,
            topTextureCanvas: barrack2DTexture || get3DBuildingTopTexture('barrack', b.owner, { subtype: b.unitType, color: (BASE_UNIT_STATS[b.unitType] || BASE_UNIT_STATS.norm).color, status: barrackStatus, statusKey: barrackStatus.keySuffix }),
            sideTint: get3DDamageFlashTint(b, (BASE_UNIT_STATS[b.unitType] || BASE_UNIT_STATS.norm).color)
        });
        _rememberStatic3DObject(objects, b, b.gx, b.gy, !barrack2DTexture || barrack2DTextureFallback);
        _pushStructureActivity(objects, b, flat2d);
        _pushProductionGhost(objects, b, flat2d);
    };
    if (!staticReuse) for (let b of barracks) structureStep(b, pushBarrack);

    _ph = _r3dPhase(staticBuilding ? 'structuresBuild' : 'structuresReuse', _ph);
    // Reusing the structure layer: the structures it could not keep, and the
    // per-frame upkeep of those it holds.
    if (staticReuse) {
        let steps = { pushGoldMine, pushAstarMine, pushTower, pushSpawner, pushBarrack, pushCellItemStep };
        for (let p of staticLayer.perFrame) steps[p.step](p.entity, p.x, p.y);
        for (let i = 0; i < staticLayer.activity.length; i += 2) _pushStructureActivity([staticLayer.activity[i + 1]], staticLayer.activity[i], false);
        // (Its structures' fade states are kept: pruning runs only on frames
        // that walk the structures; the layer is rebuilt every tick.)
    }
    if (flat2d) drainFlatObjects();
    // Units already in the reused layer need only their panels kept alive
    // and their motion effects (a few unit types) at this frame's position.
    if (layerReuse) {
        for (let m of unitLayer.motion) {
            let u = m.u;
            if (u.dead) continue;
            let x = (u.prevX + (u.x - u.prevX) * alpha) / TILE;
            let z = (u.prevY + (u.y - u.prevY) * alpha) / TILE;
            pushUnitMotionFx(u, x, z, m.footprint, m.scaleY);
        }
    }
    // A unit's object moves into the layer being built when it is stable
    // until the next tick; the rest stay on the per-frame path.
    let layerCollect = (u, footprint) => {
        let o = objects[objects.length - 1];
        let cached = u._r3d;
        if (!_unitLayerEligible(u, cached, o)) {
            unitLayer.perFrame.push(u);
            return;
        }
        objects.pop();
        let cx = u.x / TILE, cz = u.y / TILE;
        o.x = o._cx = cx; o.z = o._cz = cz;
        o._pdx = (u.prevX - u.x) / TILE; o._pdz = (u.prevY - u.y) / TILE;
        if (cached.snake) { o._phaseRate = 0; o._flyOn = 0; o._flySeed = 0; }
        else {
            _unit3DWalkPhaseLinear(u, cached.activity, _unitLayerPhase);
            o.walkPhase = _unitLayerPhase[0]; o._phaseRate = _unitLayerPhase[1];
            o.y = cached.baseY + (u.isFlying ? (u.isWorker ? .36 : .30) : 0);
            o._flyOn = u.isFlying ? 1 : 0;
            o._flySeed = ((Number(u.id) || 0) * 1.7) % (Math.PI * 2);
        }
        // Lit where it is at the tick (the light grid changes on ticks).
        _relight3DObject(o, u, cached.tint, cached.sideTint, false, cached.sourceLight);
        _pin3DPanelToLayer(o.topTextureCanvas, unitLayer.version);
        unitLayer.objects.push(o);
        if (!renderer3dInstance.writeUnitLayerObject(o)) unitLayer.fallback.push(o);
        else if (unitVis && _uSlotVisIndex >= 0) {
            let sl = _uSlotVisIndex;
            _uSlotFill(sl, u, o, cached, unitVis.sig[sl], view3DKey);
        }
        if (u.isSnake) {
            unitLayer.motion.push({ u, footprint, scaleY: o.scaleY });
        }
    };
    // Building the layer from the worker's unit frame (sim_frame.js): a unit
    // whose cached object is still valid is written from its frame columns,
    // without the per-object logic below.
    let unitVis = layerBuilding && _isLiveUnitList(sourceView.units) && typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    let statusCanvases = unitVis ? SIM_UNIT_STATUS_NAMES.map(name => get3DStatusTexture(name)) : null;
    let unitList = layerReuse ? unitLayer.perFrame : units;
    // With the records: units whose slot is valid are written from it; the
    // rest (slowIdx) take the per-object loop below.
    let slowIdx = null;
    _dbgStats = typeof window !== 'undefined' && window.__unitSlowWhy ? (window.__unitSlowWhy.builds++, window.__unitSlowWhy) : null;
    if (unitVis) {
        slowIdx = [];
        let FV = unitVis, FO = FV.order, S = _uSlot, r3 = renderer3dInstance;
        let statusSlots = r3.statusSlotsFor(statusCanvases);
        let labelsOn = levelVisibilityMode === LEVEL_VISIBILITY_ALL;
        let flashChecks = renderer3dFlashUntil.size > 0, nowT = gameTime + tickAlpha;
        let layerVersion = unitLayer.version;
        let rec = _uRec;
        let camKey = r3.lodEye ? r3.lodEye[0] + ',' + r3.lodEye[1] + ',' + r3.lodEye[2] + ',' + r3.lodForward[0] + ',' + r3.lodForward[1] + ',' + r3.lodForward[2] + ',' + r3.lodProjectionScale : String(r3.lodPixelsPerWorld);
        if (camKey !== _uLodCamKey) { _uLodCamKey = camKey; _uLodCamStamp++; }
        let camStamp = _uLodCamStamp, KN = U_SLOT_KEY_N, keyArr = S.inKey, recArr = S.rec;
        for (let i = 0; i < units.length; i++) {
            let slot = units === sourceView.units ? FO[i] : units[i]._s;
            if (!(slot >= 0)) { slowIdx.push(i); continue; }
            let x = FV.x[slot], y = FV.y[slot], px = FV.px[slot], py = FV.py[slot];
            let ux = px + (x - px) * alpha, uy = py + (y - py) * alpha;
            let ugx = Math.floor(ux / TILE), ugy = Math.floor(uy / TILE);
            if (ugx < unitBounds.minGx - 1 || ugx > unitBounds.maxGx + 1 || ugy < unitBounds.minGy - 1 || ugy > unitBounds.maxGy + 1) continue;
            if (!fullVisibility && (!visibilityGrid[ugy] || visibilityGrid[ugy][ugx] === 0)) continue;
            unitLayer.occupied.push(ugy * GRID_W + ugx);
            let id = FV.id[slot], r = slot < S.ixN ? S.ix[slot] - 1 : -1;
            if (r < 0 || !S.valid[r] || S.id[r] !== id || S.sig[r] !== FV.sig[slot] || S.view[r] !== view3DKey
                || (S.panel[r]._textureVersion || 0) !== S.texVer[r]) {
                let st = _dbgStats; if (st) { let why = r < 0 || !S.valid[r] ? 'invalid' : S.id[r] !== id ? 'id' : S.sig[r] !== FV.sig[slot] ? 'sig' : S.view[r] !== view3DKey ? 'view' : 'tex'; st[why]++; if (why === 'invalid') { let t = 'type_' + units[i].unitType; st[t] = (st[t] || 0) + 1; } }
                slowIdx.push(i); continue;
            }
            if (flashChecks) {
                let until = renderer3dFlashUntil.get(id);
                if (until !== undefined) { if (until > nowT) { if (_dbgStats) _dbgStats.flash++; slowIdx.push(i); continue; } renderer3dFlashUntil.delete(id); }
            }
            let flags = S.flags[r];
            if (S.label[r] !== 2) {
                // Level labels by on-screen size, with the same hysteresis.
                let shown = S.labelShown[r] === 1;
                if (labelsOn) {
                    let zoom = getViewZoomAt(ux, uy);
                    shown = shown ? zoom >= 0.7 * 0.95 : zoom >= 0.7 * 1.05;
                } else shown = false;
                S.labelShown[r] = shown ? 1 : 0;
                if ((shown ? 1 : 0) !== S.label[r]) { if (_dbgStats) _dbgStats.label++; slowIdx.push(i); continue; }
            }
            let gx = Math.floor(x / TILE), gy = Math.floor(y / TILE);

            let cx = x / TILE, cz = y / TILE;
            // Light at the tick's tile (and the unit's own).
            let level = 1;
            if (!fullVisibility) {
                let row = visibilityGrid[Math.floor(cz)];
                let raw = Math.max((row && row[Math.floor(cx)]) || 0, FV.light[slot]);
                level = Math.max(0, Math.min(1, raw / VISIBILITY_LIGHT_NORMALIZATION_RANGE));
            }
            let bucket = Math.max(0, Math.min(24, Math.round(level * 24)));
            // Unchanged since the slot's last record (an idle unit): that
            // record, with this tick's animation phase.
            let ko = r * KN, ro = r * 28, st = statusSlots[FV.status[slot] | 0];
            if (keyArr[ko] === x && keyArr[ko + 1] === y && keyArr[ko + 2] === px && keyArr[ko + 3] === py && keyArr[ko + 4] === FV.facing[slot]
                && keyArr[ko + 5] === FV.mode[slot] && keyArr[ko + 6] === FV.amount[slot] && keyArr[ko + 7] === st && keyArr[ko + 8] === cx
                && keyArr[ko + 9] === cz && keyArr[ko + 10] === level && keyArr[ko + 11] === camStamp) {
                for (let q = 0; q < 28; q++) rec[q] = recArr[ro + q];
                let snakeC = flags & U_SLOT_SNAKE;
                rec[11] = snakeC ? 0 : FV.prate[slot]; rec[21] = snakeC ? 0 : FV.phase[slot];
                let lodC = S.lod[r], panelC = S.panel[r];
                panelC._layerPin = layerVersion; panelC._usedFrame = renderer3dExactTextureFrame;
                if (!r3.writeUnitLayerRecord(lodC === 0 ? S.kind[r] : lodC === 1 ? S.kindLod[r] : S.kindLod2[r], snakeC ? 0 : FV.mode[slot], rec, panelC, units[i])) { slowIdx.push(i); continue; }
                if (flags & U_SLOT_MOTION) {
                    let u = units[i];
                    let footprint = Math.max(.2, Math.min(1.5, (2 * (u.r || 8) - 1) * 1.4 / TILE));
                    unitLayer.motion.push({ u, footprint, scaleY: S.dim[r * 4 + 1] });
                    pushUnitMotionFx(u, ux / TILE, uy / TILE, footprint, S.dim[r * 4 + 1]);
                }
                continue;
            }
            let d = r * 4, c = r * 6;
            let sx = S.dim[d], sy = S.dim[d + 1], sz = S.dim[d + 2];
            let facing = FV.facing[slot], cs = Math.cos(facing), sn = Math.sin(facing);
            let snake = flags & U_SLOT_SNAKE, flying = !snake && (flags & U_SLOT_FLYING);
            rec[0] = cs * sx; rec[1] = 0; rec[2] = -sn * sx; rec[3] = (px - x) / TILE;
            rec[4] = flying ? (id * 1.7) % (Math.PI * 2) : 0; rec[5] = sy; rec[6] = flying ? 1 : 0; rec[7] = (py - y) / TILE;
            rec[8] = sn * sz; rec[9] = 0; rec[10] = cs * sz; rec[11] = snake ? 0 : FV.prate[slot];
            rec[12] = cx; rec[13] = S.dim[d + 3]; rec[14] = cz; rec[15] = 1;
            let lut = bucket * 256, rgb = S.rgb;
            rec[16] = _LIT_LUT[lut + rgb[c]]; rec[17] = _LIT_LUT[lut + rgb[c + 1]]; rec[18] = _LIT_LUT[lut + rgb[c + 2]];
            rec[19] = 1;
            rec[20] = snake ? 0 : FV.amount[slot];
            rec[21] = snake ? 0 : FV.phase[slot];
            rec[22] = _LIT_LUT[lut + rgb[c + 3]]; rec[23] = _LIT_LUT[lut + rgb[c + 4]]; rec[24] = _LIT_LUT[lut + rgb[c + 5]];
            rec[25] = level;
            rec[27] = statusSlots[FV.status[slot] | 0];
            // Level of detail by on-screen size (hysteresis as getFigureMeshKey).
            let pixels = r3.pixelsPerWorldAt(cx, 0, cz) * Math.max(sx, sy, sz) * Math.max(1, r3.pixelRatio);
            let lod = figureLodLevel(S.lod[r], pixels);
            S.lod[r] = lod;
            for (let q = 0; q < 28; q++) recArr[ro + q] = rec[q];
            keyArr[ko] = x; keyArr[ko + 1] = y; keyArr[ko + 2] = px; keyArr[ko + 3] = py; keyArr[ko + 4] = FV.facing[slot];
            keyArr[ko + 5] = FV.mode[slot]; keyArr[ko + 6] = FV.amount[slot]; keyArr[ko + 7] = st; keyArr[ko + 8] = cx;
            keyArr[ko + 9] = cz; keyArr[ko + 10] = level; keyArr[ko + 11] = camStamp;
            let panel = S.panel[r];
            panel._layerPin = layerVersion; panel._usedFrame = renderer3dExactTextureFrame;
            if (!r3.writeUnitLayerRecord(lod === 0 ? S.kind[r] : lod === 1 ? S.kindLod[r] : S.kindLod2[r], snake ? 0 : FV.mode[slot], rec, panel, units[i])) { slowIdx.push(i); continue; }
            if (flags & U_SLOT_MOTION) {
                let u = units[i];
                let footprint = Math.max(.2, Math.min(1.5, (2 * (u.r || 8) - 1) * 1.4 / TILE));
                unitLayer.motion.push({ u, footprint, scaleY: sy });
                pushUnitMotionFx(u, ux / TILE, uy / TILE, footprint, sy);
            }
        }
    }
    _ph = _r3dPhase(layerBuilding ? 'unitsFast' : 'unitsPre', _ph);
    let loopCount = slowIdx ? slowIdx.length : unitList.length;
    // (2D: what the batch holds from here on is units, drawn over the buildings' bars and level labels: drawFrameColumns.)
    if (flat2d) { drainFlatObjects(); flatBatch.unitsFrom = flatBatch.count; }
    if (typeof window !== 'undefined' && window.__unitLayerStats) { let st = window.__unitLayerStats; st.builds++; st.slow += slowIdx ? slowIdx.length : -1; st.total += units.length; }
    for (let li = 0; li < loopCount; li++) {
        let ui = slowIdx ? slowIdx[li] : li;
        let u = slowIdx ? units[ui] : unitList[ui];
        // (ui indexes units or unitList: the frame's order only when that is
        // the whole list, not the detail split's.)
        _uSlotVisIndex = unitVis ? (u._s ?? ((slowIdx ? units : unitList) === sourceView.units ? unitVis.order[ui] : -1)) : -1;
        if (flat2d) drainFlatObjects();
        if (u.dead) continue;
        let ux = u.prevX + (u.x - u.prevX) * alpha;
        let uy = u.prevY + (u.y - u.prevY) * alpha;
        let ugx = Math.floor(ux / TILE), ugy = Math.floor(uy / TILE);
        if (ugx < unitBounds.minGx - 1 || ugx > unitBounds.maxGx + 1 || ugy < unitBounds.minGy - 1 || ugy > unitBounds.maxGy + 1) continue;
        if (!fullVisibility && (!visibilityGrid[ugy] || visibilityGrid[ugy][ugx] === 0)) continue;
        if (layerBuilding) unitLayer.occupied.push(ugy * GRID_W + ugx);

        if (flat2d && _pushFlatUnit(flatBatch, u, ux / TILE, uy / TILE, view3DKey)) continue;
        let footprint = Math.max(.2, Math.min(1.5, (2 * (u.r || 8) - 1) * 1.4 / TILE));
        if (unitVis) {
            let cached = u._r3d, sl = _uSlotVisIndex;
            let sig = unitVis.sig[sl];
            if (cached && cached.sigW !== sig) cached.tick = -1e9;   // panel changed: rebuild below
            else if (cached && (cached.snake ? !!u.isSnake : !u.isSnake) && cached.view === view3DKey
                && (u.isSnake || cached.label === shouldShowUnitLevels(u))
                && _unitLayerEligible(u, cached, cached.object)
                && (cached.object.topTextureCanvas || {})._textureVersion === cached.textureVersion) {
                _layerWriteFromVis(u, cached, unitVis, sl, statusCanvases, 0, 0);
                unitLayer.objects.push(cached.object);
                if (!renderer3dInstance.writeUnitLayerObject(cached.object)) unitLayer.fallback.push(cached.object);
                else _uSlotFill(sl, u, cached.object, cached, sig, view3DKey);
                if (u.isSnake) {
                    unitLayer.motion.push({ u, footprint, scaleY: cached.object.scaleY });
                    pushUnitMotionFx(u, ux / TILE, uy / TILE, footprint, cached.object.scaleY);
                }
                continue;
            }
        }
        if (u.isSnake) {
            // As units below: between ticks only the position and lighting
            // of the cached head object change.
            let cached = u._r3d;
            let cachedAge = cached ? gameTime - cached.tick : -1;
            if (cached && cached.snake && (cachedAge === 0 || (cachedAge < UNIT_3D_REBUILD_TICKS && ((u.id + gameTime) % UNIT_3D_REBUILD_TICKS) !== 0))
                && cached.view === view3DKey && !cached.dynamic && !getDamageFlashState(u)
                && (cached.object.topTextureCanvas || {})._textureVersion === cached.textureVersion) {
                let o = cached.object;
                _touch3DPanel(o.topTextureCanvas);
                if (cached.refreshTick !== gameTime) {
                    cached.refreshTick = gameTime;
                    o.rotationY = Math.atan2(Number(u.vx) || 0, Number(u.vy) || 1);
                    o.statusTextureCanvas = u._historyGhost ? null : get3DStatusTexture(getUnit3DStatusState(u, getUnit3DActivity(u)));
                }
                o.x = (ux) / TILE;
                o.z = (uy) / TILE;
                if (cached.sourceLightTick !== gameTime || cached.sourceLightPlayer !== localPlayerId) {
                    cached.sourceLight = getVisualUnitSourceLight(u);
                    cached.sourceLightTick = gameTime;
                    cached.sourceLightPlayer = localPlayerId;
                }
                _relight3DObject(o, u, cached.tint, cached.sideTint, !!objects.flat2d, cached.sourceLight);
                objects.push(o);
                if (!flat2d) pushUnitMotionFx(u, o.x, o.z, footprint, o.scaleY);
                if (layerBuilding) layerCollect(u, footprint);
                if (unitVis) cached.sigW = unitVis.sig[_uSlotVisIndex];
                continue;
            }
            pushSnakeRenderObjects(objects, u, ux, uy, footprint);
            let head = objects[objects.length - 1];
            u._r3d = { snake: true, object: head, tick: gameTime, refreshTick: gameTime, view: view3DKey, tint: head.baseTint, sideTint: head.baseSideTint,
                textureVersion: head.topTextureCanvas && head.topTextureCanvas._textureVersion,
                dynamic: !head.topTextureCanvas || renderer3dExactTextureFallback || !!getDamageFlashState(u) };
            if (!flat2d) pushUnitMotionFx(u, head.x, head.z, footprint, head.scaleY);
            if (layerBuilding) layerCollect(u, footprint);
        } else {
            // Everything but the interpolated position, walk cycle and
            // lighting changes only on ticks: refresh just those.
            let cached = u._r3d;
            // A full rebuild (panel texture signature, colours, model) runs
            // for each unit every UNIT_3D_REBUILD_TICKS ticks, a third of the
            // units per tick (by id); in between, a cheap per-tick refresh
            // keeps facing, activity and the status icon current.
            let cachedAge = cached ? gameTime - cached.tick : -1;
            if (cached && (cachedAge === 0 || (cachedAge < UNIT_3D_REBUILD_TICKS && ((u.id + gameTime) % UNIT_3D_REBUILD_TICKS) !== 0))
                && cached.view === view3DKey && !cached.dynamic && !getDamageFlashState(u)
                && cached.label === (!flat2d && shouldShowUnitLevels(u))
                && (cached.object.topTextureCanvas || {})._textureVersion === cached.textureVersion) {
                let o = cached.object;
                _touch3DPanel(o.topTextureCanvas);
                if (cached.refreshTick !== gameTime) _refreshUnit3DObject(u, o, cached);
                if (layerBuilding && _unitLayerEligible(u, cached, o)) {
                    if (cached.sourceLightTick !== gameTime || cached.sourceLightPlayer !== localPlayerId) {
                        cached.sourceLight = getVisualUnitSourceLight(u);
                        cached.sourceLightTick = gameTime;
                        cached.sourceLightPlayer = localPlayerId;
                    }
                    objects.push(o);
                    layerCollect(u, footprint);
                    if (unitVis) cached.sigW = unitVis.sig[_uSlotVisIndex];
                    // This frame's motion effects (the layer's own start next frame).
                    if (u.unitType === 'tank' || u.unitType === 'boss' || u.unitType === 'king') {
                        pushUnitMotionFx(u, ux / TILE, uy / TILE, footprint, o.scaleY);
                    }
                    continue;
                }
                o.x = ux / TILE;
                o.z = uy / TILE;
                o.y = cached.baseY + _unit3DFlightHeight(u, cached.activity);
                o.walkPhase = _unit3DWalkPhase(u, cached.activity);
                // A unit's own light changes only with ticks (or the viewer).
                if (cached.sourceLightTick !== gameTime || cached.sourceLightPlayer !== localPlayerId) {
                    cached.sourceLight = getVisualUnitSourceLight(u);
                    cached.sourceLightTick = gameTime;
                    cached.sourceLightPlayer = localPlayerId;
                }
                _relight3DObject(o, u, cached.tint, cached.sideTint, !!objects.flat2d, cached.sourceLight);
                objects.push(o);
                if (!flat2d) pushUnitMotionFx(u, o.x, o.z, footprint, o.scaleY);
                if (layerBuilding) layerCollect(u, footprint);
                if (unitVis) cached.sigW = unitVis.sig[_uSlotVisIndex];
                continue;
            }
            // (The drawn size follows the footprint; a little variety by type only (the catalog styles' scale).)
            let modelScale = u.unitType === 'fast' ? .94 : u.unitType === 'scout' ? .9 : u.isFlying && u.unitType !== 'flying' ? .92 : u.isWorker ? .96 : 1;
            let mounted = MOUNTED_UNIT_TYPES.has(u.unitType);
            // The mounted panel is the unit's canonical 2D rendering at every LOD.
            // The shared status texture remains only a short-lived fallback while a
            // newly visible exact texture is rasterized within the frame budget.
            let unitSideColor = UNIT_3D_BODY_COLORS[u.unitType]
                || ((BASE_UNIT_STATS[u.unitType] || BASE_UNIT_STATS.norm).color || null);
            let activity = getUnit3DActivity(u);
            let moved = activity.mode !== 0 || activity.amount > 0;
            let stillSince = moved || !cached ? gameTime : cached.stillSince;
            activity = _unit3DIdleActivity(u, activity, stillSince);
            let unit2DTexture = get3DExact2DTexture(u, true);
            let unitTextureFallback = renderer3dExactTextureFallback;
            let unitStatus = unit2DTexture ? null : get3DUnitTextureStatus(u);
            let facingX = Number(u.vx) || 0, facingY = Number(u.vy) || 0;
            if (activity.target && Number.isFinite(activity.target.x) && Number.isFinite(activity.target.y)) {
                facingX = activity.target.x - u.x; facingY = activity.target.y - u.y;
            }
            let unitTint = get3DDamageFlashTint(u, get3DRenderOwnerColor(u.owner));
            let unitSideTint = get3DDamageFlashTint(u, unitSideColor || get3DRenderOwnerColor(u.owner));
            let baseY = getUnitHeightOffset(u);
            push3DRenderObject(objects, {
                modelKey: `unit_${u.unitType || 'norm'}`,
                x: ux / TILE,
                y: baseY + _unit3DFlightHeight(u, activity),
                z: uy / TILE,
                scaleX: footprint * modelScale,
                scaleY: (mounted ? footprint * MOUNT_HEIGHT_RATIO : Math.max(0.48, footprint * 1.45)) * modelScale,
                scaleZ: footprint * modelScale,
                visibilitySource: u,
                rotationY: Math.atan2(facingX, facingY || 0.0001),
                moveAmount: activity.amount || Math.min(1, Math.hypot(u.x - u.prevX, u.y - u.prevY) / Math.max(.01, TILE * .025)),
                walkPhase: _unit3DWalkPhase(u, activity),
                animationMode: activity.mode,
                weaponType: getUnit3DWeaponType(u),
                // Flyers show altitude instead; mounts keep their proportions.
                preserveModelHeight: !!u.isFlying || mounted,
                isFlying: !!u.isFlying,
                isWorker: !!u.isWorker,
                tint: unitTint,
                renderShape: 'cylinder',
                topTextureKey: unit2DTexture ? unit2DTexture._renderer3DExactKey : `unit:${u.unitType}:${u.owner}:${unitStatus.keySuffix}`,
                topTextureCanvas: unit2DTexture || get3DUnitTopTexture(u, u.owner, unitStatus),
                statusTextureCanvas: u._historyGhost ? null : get3DStatusTexture(getUnit3DStatusState(u, activity)),
                sideTint: unitSideTint,
            });
            u._r3d = ({ object: objects[objects.length - 1], tick: gameTime, refreshTick: gameTime, view: view3DKey, label: !flat2d && shouldShowUnitLevels(u), activity, stillSince, baseY,
                textureVersion: objects[objects.length - 1].topTextureCanvas && objects[objects.length - 1].topTextureCanvas._textureVersion,
                tint: unitTint, sideTint: unitSideTint, dynamic: !unit2DTexture || unitTextureFallback || !!getDamageFlashState(u) });
            if (!flat2d) {
                let o = objects[objects.length - 1];
                pushUnitMotionFx(u, o.x, o.z, footprint, o.scaleY);
            }
            if (layerBuilding) layerCollect(u, footprint);
        }
        if (unitVis && u._r3d) u._r3d.sigW = unitVis.sig[_uSlotVisIndex];
    }

    _ph = _r3dPhase(layerBuilding ? 'unitsBuild' : 'unitsReuse', _ph);
    if (buildPreview && !flat2d) buildPreview.modelShown = _pushBuildPreview3DObject(objects, buildPreview);
    if (flat2d) drainFlatObjects();
    // Shots, debris, attacks and laser fences: GPU effect instances.
    buildFrameEffects(projectiles, particles, towers);
    endFrameEffects();

    _ph = _r3dPhase('effects', _ph);
    if (!staticReuse) for (let [key, state] of renderer3dOverlapFadeState) {
        if (activeOverlapFadeKeys.has(key)) continue;
        let idleMs = overlapNowMs - (Number(state && state.lastSeenMs) || overlapNowMs);
        if (idleMs > RENDERER3D_OVERLAP_FADE_DURATION_MS) {
            renderer3dOverlapFadeState.delete(key);
        }
    }

    return {
        flat2d,
        staticLayer: staticLayer ? { version: staticLayer.version, objects: staticLayer.objects } : null,
        unitLayer: unitLayer ? { version: unitLayer.version, objects: unitLayer.objects, alpha,
            flyTime: ((gameTime + alpha) / Math.max(1, TICK_RATE)) % UNIT_LAYER_FLY_PERIOD } : null,
        viewportWidth: viewW,
        viewportHeight: viewH,
        viewPad: getRenderViewPad(),
        worldWidth: GRID_W,
        worldHeight: GRID_H,
        backgroundCanvas: backgroundCanvasFor3D, areaGrid: getAreaGridForGpu(), groundTiles, voidTiles: getVoidTilesForGpu(),
        backgroundVersion: backgroundVersionFor3D,
        fogCanvas: fullVisibility || fogGrid ? null : _visibilityMaskCanvas, fogGrid,
        fogVersion: _visibilityMaskCanvas ? _visibilityMaskCanvas._visibilityContentVersion || 0 : 0,
        backgroundBounds: {
            centerX: (backgroundMinX + backgroundMaxX) * 0.5 / TILE,
            centerZ: (backgroundMinY + backgroundMaxY) * 0.5 / TILE,
            width: (backgroundMaxX - backgroundMinX) / TILE,
            height: (backgroundMaxY - backgroundMinY) / TILE,
        },
        overlays,
        camera: {
            centerX: centerX / TILE,
            centerZ: centerY / TILE,
            visibleWidth: bounds.vw / TILE,
            visibleHeight: bounds.vh / TILE,
            zoom: camera.zoom
        },
        buildPreview,
        objects,
        flatBatch,
        fx: fxBatch,
        columnLayers: _detailColumns(unitDetail, structDetail),
        glyphLayers: structDetail && !structDetail.live && !structDetail.frame ? [_structureGlyphLayer(structDetail, farFloorItems, grid)] : null
    };
}
// The far structures and floor items of a remembered view as an instance
// layer (renderer3d drawScaleInstances), made again once per tick or
// threshold change (they are frozen while remembered).
let _structGlyph; perMatch(() => { _structGlyph = { key: '', layer: null, renderer: null }; });
function _structureGlyphLayer(D, floorItems, viewGrid) {
    const P = window.Defence3Renderer3D && window.Defence3Renderer3D.PersistentInstances;
    if (!P) return null;
    const G = _structGlyph;
    if (!G.layer || G.renderer !== renderer3dInstance) { G.layer = new P(12); G.renderer = renderer3dInstance; G.key = ''; }
    const key = gameTime + '|' + D.version + '|' + visibilityVersion + '|' + D.far.map(L => L.length).join(',') + '|' + (floorItems ? floorItems.length : 0);
    if (G.key === key) return G.layer;
    G.key = key;
    const L = G.layer, colors = new Map();
    const colorFor = owner => { let c = colors.get(owner); if (!c) { c = _parseHexColor(get3DRenderOwnerColor(owner)) || { r: 200, g: 206, b: 216 }; colors.set(owner, c); } return c; };
    L.count = 0;
    const push = (e, gx, gy, owner, kind) => {
        if (!e || (e.energy !== undefined && e.energy <= 0 && kind !== 2)) return;
        L.reserve(L.count + 1);
        const d = L.data, o = L.count++ * 12, c = colorFor(owner), x = gx + .5, z = gy + .5;
        d[o] = x; d[o + 1] = z; d[o + 2] = x; d[o + 3] = z; d[o + 4] = .94; d[o + 5] = kind === 1 ? .85 : .2; d[o + 6] = 0; d[o + 7] = kind;
        d[o + 8] = c.r / 255; d[o + 9] = c.g / 255; d[o + 10] = c.b / 255; d[o + 11] = e._historyGhost ? .45 : 1;
    };
    for (const list of D.far) for (const e of list) push(e, e.gx | 0, e.gy | 0, e.owner, 1);
    if (floorItems) for (const [e, x, y, owner] of floorItems) push(e, x, y, owner, 2);
    L.alpha = 1;
    L.version++;
    return L;
}
// Shared appearances, indexed by the frame's type codes rather than entities.
// Canonical 2D geometry and the real procedural model feed the same atlas.
// (By the frame's string codes, which start again with a match; the styles' catalog, the baked views', is kept.)
let _columnLodCatalog; perMatch(() => { _columnLodCatalog = null; });
let _columnLodStyleCatalog = null;
// (Asked for every frame; made again only when the frame's string table
// changed: each pass made sets, arrays and keys of every type and string,
// ~1.2 MB a second of garbage, a scavenge every few seconds by itself.)
let _columnLodSeen; perMatch(() => { _columnLodSeen = { catalog: null, version: -1, n: -1, last: undefined }; });
function getColumnLodCatalog() {
    if (typeof _pageFrameStrings === 'undefined') return null;
    const seen = _columnLodSeen, n = _pageFrameStrings.length, version = typeof _pageFrameStringsVersion === 'number' ? _pageFrameStringsVersion : -1;
    if (seen.catalog && seen.catalog === _columnLodCatalog && seen.version === version && seen.n === n && seen.last === _pageFrameStrings[n - 1]) return seen.catalog;
    const catalog = _makeColumnLodCatalog();
    seen.catalog = catalog; seen.version = version; seen.n = n; seen.last = _pageFrameStrings[n - 1];
    return catalog;
}
function _makeColumnLodCatalog() {
    // The frame string table also grows with labels/status text. Only type
    // codes affect these images; unrelated strings must never rebake the atlas.
    const codes = new Map();
    for (let code = 0; code < _pageFrameStrings.length; code++) {
        const type = _pageFrameStrings[code];
        if (Object.hasOwn(BASE_UNIT_STATS, type) || Object.hasOwn(BASE_CARD_TYPES, type)) codes.set(type,code);
    }
    // Prepare the complete roster once. A newly spawned type only changes
    // its string-code lookup; it must not restart thousands of image bakes.
    const types=[...new Set([...Object.keys(BASE_UNIT_STATS),...Object.keys(BASE_CARD_TYPES)])].map(type=>[codes.get(type)??-1,type]);
    const key = types.map(([code,type]) => code + ':' + type).join('|');
    if (_columnLodCatalog?.key === key) return _columnLodCatalog;
    const styleKey=JSON.stringify(types.map(([,type])=>[type,BASE_UNIT_STATS[type],BASE_CARD_TYPES[type]]));
    const width = 2 ** Math.ceil(Math.log2(Math.max(2,...types.map(([code])=>code+1)))), styles = [];
    // (Rows 0-7: a row's styles, as below. Rows 8-15: the same row's model as
    // drawn, [height, footprint width] in tiles: the far structures' drop
    // shadows, renderer3d.js drawColumnShadows.)
    const lookup = new Float32Array(width * 16 * 4);
    const shape = (row, code, style, preserve) => {
        const at = ((row + 8) * width + code) * 4;
        lookup[at] = .94 * style.scaleY * (preserve ? 1 : style.bakeHeight || 1);
        lookup[at + 1] = .94 * style.scaleX;
        // The otherwise unused blue lane of the shape row can hold an exact
        // 24-bit body colour. Reuse the existing fetch even for huge armies.
        if (style.unit) {
            let hex = (style.color || '').replace(/^#/, '');
            if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
            lookup[at + 2] = /^[0-9a-f]{6}$/i.test(hex) ? parseInt(hex,16) : -1;
        }
    };
    function add(row, code, style) {
        if (row === 1 || row === 2) {
            const type = row === 1 ? style.type : getSpawnerFallbackUnitType(style);
            style.miniature = productionMiniature(style.modelKey, type, style.scaleX*.94, style.scaleY*.94);
        }
        if (!style.unit) style.drawOwnerRim = (g, color) => {
            // Same tile capture and padding as get3DExact2DTexture (96px).
            const scale = 64 / 96 * (96 - 8) / TILE;
            g.save();g.translate(32,32);g.scale(scale,scale);
            g.strokeStyle=color;g.lineWidth=1;g.strokeRect(-15,-15,30,30);g.restore();
        };
        const at=(row*width+code)*4;
        // One panel plus the same sixteen directions/five elevations as units' animation frames.
        const preserve=style.preserveModelHeight || style.isFlying || style.mounted || style.modelKey.startsWith('tower_cloud') ? 1 : 0;
        const stats = style.unit ? BASE_UNIT_STATS[style.type] : BASE_CARD_TYPES[style.type];
        const vision = Number(stats?.visionRange) || 0;
        style.bakeHeight = preserve || vision <= 0 ? 1 : Math.max(.18, vision * (typeof AREA_UNIT_TILE_EQUIVALENT === 'number' ? AREA_UNIT_TILE_EQUIVALENT : 5) / 5);
        style.maxHeightRatio=preserve||vision<=0?1:Math.max(1,(Number(stats?.maxVisionRange)||vision)/vision);
        if(code>=0) {
            lookup[at] = styles.length * 97 + 1;lookup[at+1]=style.snake ? -1 : style.fixedHeading ? 2 : preserve;
            lookup[at+2] = style.bakeHeight * (style.mounted ? -1 : 1);
            lookup[at+3] = style.isFlying ? (style.isWorker?.36:.30) : 0;
            shape(row, code, style, style.preserveModelHeight || style.isFlying || style.mounted);
        }
        styles.push(style);
    }
    for (const [code, type] of types) {
        const unit = BASE_UNIT_STATS[type], card = BASE_CARD_TYPES[type];
        if (unit) {
            // (The drawn size follows the footprint (its radius: 1 px less than the occupied square); a little variety
            // by type only, never wider than the square.)
            const scale = type === 'fast' ? .94 : type === 'scout' ? .9 : unit.isFlying && type !== 'flying' ? .92 : unit.isWorker ? .96 : 1;
            add(7, code, {modelKey:'unit_'+type, type, unit:true, snake:type==='snake', isFlying:!!unit.isFlying, isWorker:!!unit.isWorker, mounted:MOUNTED_UNIT_TYPES.has(type),
                weaponType:getUnit3DWeaponType({unitType:type,attackStyle:unit.attackStyle}),
                color:type==='snake'?'#3dff64':UNIT_3D_BODY_COLORS[type] || unit.color, scaleX:scale, scaleY:scale*(type==='snake'?.52:MOUNTED_UNIT_TYPES.has(type)?MOUNT_HEIGHT_RATIO:1.45),
                // (Outlined in its owner's colour, as its detailed picture (get3DExact2DTexture: a line of 1 at its own
                // radius, here ~2.5 at 22): a dark outline and an owner ring around it made the glyph another
                // picture, and every unit changed look at the switch.)
                draw(g) { drawUnitBodyGeometry(g,{...unit,unitType:type,x:32,y:32,r:22,isSnake:type==='snake',carryingValue:0},this.ownerColor||'#151923',2.5); }
            });
            add(1, code, {modelKey:'barrack_'+type, type, color:unit.color, scaleX:.98/.94, scaleY:.62/.94, preserveModelHeight:true,
                draw(g) {
                    const scale=64/96*(96-8)/TILE;
                    g.save();g.translate(32,32);g.scale(scale,scale);
                    Barrack.prototype.draw.call({x:0,y:0,owner:-1,unitType:type,spawnQueue:[],maxEnergy:0},g);
                    g.restore();
                }
            });
        }
        if (card) {
            const spawner = ['spawner','astar_spawner','salvager','builder_spawner','healer_spawner','research'].includes(type);
            const floor = card.target === 'floor';
            const farm = type === 'farm' || type === 'astar_farm';
            const row = spawner ? 2 : floor ? 3 : 0;
            add(row,code,{modelKey:(spawner?'spawner_':floor?'item_':'tower_')+type,type,color:(spawner && WORKSHOP_TRIM[type])||card.color||'#aaa',
                scaleX:(spawner?.95:floor?.84:type.startsWith('cloud')?.96:.82)/.94,
                scaleY:(spawner?.62:floor?(type==='house'?.82:farm?.72:.14):1.05)/.94,
                preserveModelHeight:row === 0 || spawner || type==='house' || farm,
                fixedHeading:row===0 && (type==='laser' || type.startsWith('cloud')),
                towerCap:row===0 && !type.startsWith('cloud'),
                statusTextureCanvas:spawner?get3DWorkshopSignTexture(type):null,
                draw(g, cap = false) {
                    const scale=64/96*(96-8)/TILE;
                    g.save();g.translate(32,32);g.scale(scale,scale);
                    if(spawner) drawWorkerBuildingEmblem(g,0,0,1,type);
                    else if(floor) {const sprite=_getFloorItemSprite({type,energy:100,maxEnergy:100});if(sprite)g.drawImage(sprite,-TILE/2,-TILE/2,TILE,TILE);}
                    else drawTowerIcon(g,0,0,card.color||'#aaa',cap ? Math.PI/2 : 0,1,type,type==='laser'?false:undefined);
                    g.restore();
                }
            });
        }
    }
    for (const [row,type,color] of [[4,'gold','#f0c83a'],[5,'astar','#d8d8e8']]) {
        for(const active of [true,false]) {
            const code=active?0:1;
            lookup[(row*width+code)*4]=styles.length*97+1;
            lookup[(row*width+code)*4+2]=1;
            styles.push({modelKey:type+'_mine_'+(active?'active':'empty'),type,color,neutral:true,scaleX:.9/.94,scaleY:.35/.94,
                draw(g){g.drawImage(type==='astar'?_getAstarMineTileSprite(active):_getGoldMineTileSprite(active),0,0,64,64);}});
            shape(row, code, styles[styles.length - 1], true);
        }
    }
    if(_columnLodStyleCatalog?.key!==styleKey)_columnLodStyleCatalog={key:styleKey,styles};
    return _columnLodCatalog = {key,width,styles:_columnLodStyleCatalog.styles,lookup,stride:97,
        kingCode:types.find(([,type])=>type==='king')?.[0]};
}
// Shared sprites for every unit/structure outside the selected detail masks.
function _detailColumns(unitDetail, structDetail) {
    // (A remembered view's structures have no table: their glyphs are the
    // instance layer's, _structureGlyphLayer.)
    if (structDetail && !structDetail.live && !structDetail.frame) structDetail = null;
    if (!unitDetail && !structDetail) return null;
    const base = unitDetail ? unitDetail.columns : { units: null, unitSources: null, alpha: tickAlpha, detailPx: 0,
        visibility: visibilityGridForColumns(), visibilityVersion, fullVisibility, player: localPlayerId, tile: TILE, lightNorm: VISIBILITY_LIGHT_NORMALIZATION_RANGE,
        colors: Array.from({ length: 9 }, (_, i) => get3DRenderOwnerColor(i - 1)) };
    base.structures = structDetail ? structDetail.frame || _pageTables.s : null;
    base.structureSources = structDetail ? structDetail.frame?.sources || _pageStructViews : null;
    base.detailMaskS = structDetail ? structDetail.mask : null;
    base.detailMaskVersionS = structDetail ? structDetail.version : 0;
    return base;
}
// A fog-history view's structures in the same rendering columns. Never
// substitute the live table here: unseen structures must retain their
// last-seen state. (Beside a simulation worker: the remembered columns,
// visibility_history.js historyStructureFrame; else none, the lists.)
function _structureRenderFrame(view) {
    if (_isLiveRenderGrid(view.grid)) return typeof _pageTables !== 'undefined' ? _pageTables.s : null;
    const h = typeof visibilityHistoryState !== 'undefined' ? visibilityHistoryState : null;
    return h && h.view === view && view.historyColumns ? historyStructureFrame(h) : null;
}
// Rank only visible models. Chunk bounds are deliberately conservative and
// include units behind/beside the camera; they must not consume detail slots.
// CSS pixels keep LOD independent of render resolution / device pixel ratio.
const DETAIL_VIEW_HOLD_MS = 150;
// (A remembered structure's flag in the structure columns (Team + history,
// _structureRenderFrame): a bit no live table uses. 65536 there is a
// structure's research task (SIM_SF_RESEARCH_TASK): read as remembered, a
// lab at work was drawn dimmed, and seen through the fog. renderer3d.js
// STRUCT_GHOST_FLAG is the same bit.)
const STRUCT_FRAME_GHOST = 4194304;
let _detailViewHeld; perMatch(() => { _detailViewHeld = { key: '', at: -Infinity, tick: -1, x: NaN, y: NaN, zoom: NaN, pitch: NaN, yaw: NaN }; });
function _detailViewKey(flat2d) {
    const R = renderer3dInstance;
    // Cache selection within the conservative viewport/chunk margins. The
    // camera matrices, positions and GPU animation still update every frame;
    // only model membership waits for a meaningful camera change.
    {
        // Hold updates during motion, but retain the exact requested pose.
        // Rounded buckets could keep the selection from either edge of a
        // bucket indefinitely, even after returning to the same camera pose.
        const key = [flat2d,camera.x,camera.y,camera.zoom,R.orbitPitch,R.orbitYaw,R.cssWidth,R.cssHeight,R.pixelRatio].join('|');
        // While the camera moves the key changes every 24 px: at pan speed
        // every frame, and every change is a new selection of the models
        // (scores, picks, new close models, the middle-distance instances:
        // 8-10 ms). The simulation's tick, twenty times a second, already
        // makes one frame do most of that work again (the units moved). So
        // the key is held until the next tick's first frame: one heavier
        // frame in six at 120 FPS, at an even beat, instead of that one and
        // another whenever the camera had gone 24 px. (No ticks, a paused
        // or stalled match: DETAIL_VIEW_HOLD_MS.) What comes into view
        // meanwhile is drawn as its glyph: the margins above cover far more
        // than the distance covered in a tick.
        const V = _detailViewHeld, now = typeof performance !== 'undefined' ? performance.now() : 0;
        // (A jump is taken at once: a zoom step, a turn, the camera put
        // somewhere else. Holding is for the steady travel of a pan.)
        const jump = V.flat !== flat2d || Math.abs(Math.log(camera.zoom / V.zoom)) > 0.2 || Math.abs(R.orbitPitch - V.pitch) > 0.1 || Math.abs(R.orbitYaw - V.yaw) > 0.1
            || Math.hypot(camera.x - V.x, camera.y - V.y) * camera.zoom > 0.4 * Math.min(R.cssWidth, R.cssHeight);
        if (key !== V.key && (jump || gameTime !== V.tick || now - V.at >= DETAIL_VIEW_HOLD_MS || now < V.at)) {
            V.key = key; V.at = now; V.tick = gameTime;
            V.flat = flat2d; V.x = camera.x; V.y = camera.y; V.zoom = camera.zoom; V.pitch = R.orbitPitch; V.yaw = R.orbitYaw;
        }
        return V.key;
    }
}
// A catalog entry's model height (its type's base sight, as baked; 1 for
// a code not in it): the detail split's edge height, unchanged by levels.
function _cmBaseHeight(A, row, code) {
    const cat = A && A.catalog;
    if (!cat || !(code >= 0 && code < cat.width)) return 1;
    return Math.abs(cat.lookup[(row * cat.width + code) * 4 + 2]) || 1;
}
// A remembered unit (Team + history) of slot s as big as the detail split's
// units: its middle model is the full mesh. (The split takes live units
// only: its models are drawn from the unit, live; a remembered one is a
// frozen picture of the frame's columns, which the middle models draw. Its
// sprite magnified up close was a blur beside detailed structures.)
function _cmRememberedNear(F, s, x, z, size) {
    return (F.flags[s] & SIM_UF_GHOST) !== 0 && _detailScore(x, z, size, false, false, UNIT_DETAIL_MIN_PX) > 0;
}
// (cap: the score's most pixels. Units' 48, so huge units do not shut out smaller neighbours; Infinity for
// structures, all one size, so the nearest win: _structureDetailScore.)
function _detailScore(x, z, size, flat2d, retained = false, minPixels = UNIT_DETAIL_MIN_PX, height = 1, cap = 48, structure = false) {
    const R = renderer3dInstance, M = R.tmpViewProjection;
    const w = M[3] * x + M[7] * .02 + M[11] * z + M[15];
    if (!(w > 0)) return 0;
    const nx = (M[0] * x + M[4] * .02 + M[8] * z + M[12]) / w;
    const ny = (M[1] * x + M[5] * .02 + M[9] * z + M[13]) / w;
    const nz = (M[2] * x + M[6] * .02 + M[10] * z + M[14]) / w;
    const scale = flat2d ? camera.zoom * TILE : R.lodProjectionScale / w;
    const pixels = size * scale;
    const sx = viewW / R.cssWidth, sy = viewH / R.cssHeight;
    const margin = scale * 2 / R.cssHeight; // Bodies overlapping a screen edge.
    if (nz < -1 || nz > 1 || pixels < minPixels * (retained ? .85 : 1)) return 0;
    const inside = Math.abs(nx) <= sx && Math.abs(ny) <= sy;
    if (!inside && structure) {
        // Test the whole tile from the deck to the highest status panel.
        // Work in clip space so the cap can be closer than the base.
        const topW = w + height * M[7];
        const radius = .72 * R.lodProjectionScale * 2;
        const rx = radius / R.cssWidth, ry = radius / R.cssHeight;
        const x0 = nx*w, y0 = ny*w, x1 = x0 + height*M[4], y1 = y0 + height*M[5];
        if ((x0 > sx*w+rx && x1 > sx*topW+rx) || (x0 < -sx*w-rx && x1 < -sx*topW-rx)
            || (y0 > sy*w+ry && y1 > sy*topW+ry) || (y0 < -sy*w-ry && y1 < -sy*topW-ry)) return 0;
    } else if (!inside && (Math.abs(nx) > sx + margin || Math.abs(ny) > sy + margin*Math.max(1,height))) return 0;
    // Once a body is clearly readable, huge units must not permanently
    // exclude smaller neighbours. Prefer the view centre for equal sizes.
    const score = Math.min(pixels, cap) + (retained ? 2 : 0) + .1 / (1 + nx * nx + ny * ny);
    return inside || structure ? score : score * .05;
}
// The `budget` best positive scores' indices, in index order; of equal
// scores at the cut the lower indices (as _detailPickHeap's order has it).
// Linear: the cut found by selection on a copy of the positive scores (the
// heap's comparisons were ~0.7 ms a tick in a close view of a battle).
let _detailPickBuf; perMatch(() => { _detailPickBuf = new Float64Array(0); });
function _detailPick(scores, budget) {
    const n = scores.length;
    let count = 0;
    for (let i = 0; i < n; i++) if (scores[i] > 0) count++;
    const out = [];
    if (count <= budget) {
        for (let i = 0; i < n; i++) if (scores[i] > 0) out.push(i);
        return out;
    }
    if (budget <= 0) return out;
    if (_detailPickBuf.length < count) _detailPickBuf = new Float64Array(Math.ceil(count * 1.5));
    const A = _detailPickBuf;
    let m = 0;
    for (let i = 0; i < n; i++) { const v = scores[i]; if (v > 0) A[m++] = v; }
    // The budget-th largest: the (m - budget)-th smallest (Hoare's select).
    const k = m - budget;
    let lo = 0, hi = m - 1;
    while (lo < hi) {
        const pivot = A[(lo + hi) >> 1];
        let i = lo, j = hi;
        while (i <= j) {
            while (A[i] < pivot) i++;
            while (A[j] > pivot) j--;
            if (i <= j) { const t = A[i]; A[i] = A[j]; A[j] = t; i++; j--; }
        }
        if (k <= j) hi = j; else if (k >= i) lo = i; else break;
    }
    const cut = A[k];
    let above = 0;
    for (let i = 0; i < n; i++) if (scores[i] > cut) above++;
    let ties = budget - above;
    for (let i = 0; i < n; i++) {
        const v = scores[i];
        if (v > cut) out.push(i);
        else if (v === cut && ties > 0) { out.push(i); ties--; }
    }
    return out;
}
// The 2D view's pick: all of them or none. A view from above has every building the same size and every unit its
// own, so the budget's best were the ones nearest the view's middle: a disc of detailed models in a field of glyphs
// that grew and shrank with the zoom. All in detail while they fit the budget (a quarter over it, the view in
// detail before: no flicker at the edge), else none; the ones not in the frame (Infinity) always.
function _detailPickFlat(scores, budget, wasDetailed) {
    const n = scores.length, allow = wasDetailed ? budget * 1.25 : budget;
    let count = 0;
    for (let i = 0; i < n; i++) if (scores[i] > 0 && scores[i] !== Infinity) count++;
    const out = [], all = count <= allow;
    for (let i = 0; i < n; i++) if (scores[i] === Infinity || (all && scores[i] > 0)) out.push(i);
    return out;
}
// Bounded min heap: O(n log budget), no population-sized sort or percentile
// cutoff (a strict percentile comparison rejects every equal-sized unit).
// (The reference of _detailPick: tests/detail-pick.test.cjs.)
function _detailPickHeap(scores, budget) {
    const heap = [];
    const less = (a, b) => scores[a] < scores[b] || (scores[a] === scores[b] && a > b);
    for (let i = 0; i < scores.length; i++) {
        if (!(scores[i] > 0)) continue;
        if (heap.length < budget) {
            let p = heap.length; heap.push(i);
            while (p > 0) { const parent = (p - 1) >> 1; if (!less(heap[p], heap[parent])) break; [heap[p], heap[parent]] = [heap[parent], heap[p]]; p = parent; }
        } else if (less(heap[0], i)) {
            heap[0] = i;
            let p = 0;
            while (p * 2 + 1 < heap.length) {
                let child = p * 2 + 1;
                if (child + 1 < heap.length && less(heap[child + 1], heap[child])) child++;
                if (!less(heap[child], heap[p])) break;
                [heap[p], heap[child]] = [heap[child], heap[p]]; p = child;
            }
        }
    }
    return heap.sort((a, b) => a - b); // Preserve painter order.
}
const STRUCT_DETAIL_BUDGET = 600;
// Fade only the status ink. Whole-model blending would expose geometry behind
// the deck. A small fixed set of opacities lets identical panels share the cache.
const STRUCT_STATUS_MIN_PX = 18;
function structureStatusOpacity(score, flat) {
    if (flat) return 1;
    const t = Math.min(1, Math.max(0, (score - STRUCT_STATUS_MIN_PX) / 12));
    return Math.round(8 * t * t * (3 - 2 * t)) / 8;
}
// A structure's detail score. 3D: its size on screen, uncapped and without a hold for those detailed before, so the
// budget's cut is one contour of depth across the view (the nearest in detail, the rest in their second form). A
// per-structure hold (+2, or .85 of the least size, for each one detailed before) left the cut wherever each crossed
// it while the camera moved: fields of equal buildings (mines) became a speckle of the two forms. 2D: every
// building is one size, so the hold is the view's (_detailPickFlat) and the least size's .85 stays.
function _structureDetailScore(gx, gy, flat2d, retained) {
    return flat2d ? _detailScore(gx + .5, gy + .5, .94, true, retained) : _detailScore(gx + .5, gy + .5, .94, false, false, STRUCT_STATUS_MIN_PX, 1.2, Infinity, true);
}
// Solid geometry owns its pixels; translucent LODs expose units behind it.
function _detailWeights(scores, picked, budget) {
    return new Map(picked.map(i => [i,255]));
}
let _structDetailPx; perMatch(() => { _structDetailPx = new Float32Array(0); });
let _structDetailPrevious, _structDetailVersion; perMatch(() => { _structDetailPrevious = null; _structDetailVersion = 0; });
let _structDetailCache; perMatch(() => { _structDetailCache = null; });
let _structProjectionCache; perMatch(() => { _structProjectionCache = null; });
let _structSpatialCache; perMatch(() => { _structSpatialCache = null; });
function _structureDetailCandidates(F, flat2d) {
    const client = typeof _simClient === 'undefined' ? null : _simClient;
    // (A remembered frame (Team + history) is kept and changed in place: its
    // rev changes when slots are taken over or ghosts come or go.)
    const revision = F.history ? F.rev : client ? client.structMver : F;
    const columns = Math.ceil(GRID_W / 16), rows = Math.ceil(GRID_H / 16);
    let C = _structSpatialCache;
    if (!C || C.client !== client || C.revision !== revision || C.n !== F.n || C.cap !== F.cap || C.columns !== columns || C.rows !== rows) {
        // (The last index's arrays again when their sizes hold: made anew at every membership change (each tick of a
        // battle), the table's size each time.)
        const same = C && C.cap === F.cap && C.head.length === columns * rows;
        const head = same ? C.head.fill(-1) : new Int32Array(columns * rows).fill(-1), next = same ? C.next : new Int32Array(F.cap);
        const at = same ? C.at.fill(-1) : new Int32Array(F.cap).fill(-1);
        for (let s = 0; s < F.n; s++) {
            if (F.kind[s] === 6) continue; // Dropped items can move; never model-detail candidates.
            const bx = Math.max(0,Math.min(columns-1,F.gx[s]>>4)), by = Math.max(0,Math.min(rows-1,F.gy[s]>>4));
            const b = by * columns + bx; next[s] = head[b]; head[b] = s; at[s] = b;
        }
        C = _structSpatialCache = {client,revision,n:F.n,cap:F.cap,columns,rows,head,next,at,key:null,slots:[]};
    }
    const key = _detailViewKey(flat2d);
    if (C.key === key) return C.slots;
    const R = renderer3dInstance, M = R.tmpViewProjection;
    const projectionScale = flat2d ? camera.zoom * TILE : R.lodProjectionScale;
    const sx = viewW / R.cssWidth, sy = viewH / R.cssHeight;
    const lift = flat2d ? 0 : 1.2;
    const dw = 10 * (Math.abs(M[3]) + Math.abs(M[11])) + lift * Math.abs(M[7]);
    const dx = 10 * (Math.abs(M[0]) + Math.abs(M[8])) + lift * Math.abs(M[4]);
    const dy = 10 * (Math.abs(M[1]) + Math.abs(M[9])) + lift * Math.abs(M[5]);
    const slots = C.slots; slots.length = 0;
    for (let b = 0; b < C.head.length; b++) {
        if (C.head[b] < 0) continue;
        const x = (b % columns + .5) * 16, z = (Math.floor(b / columns) + .5) * 16;
        const w = M[3]*x + M[7]*.02 + M[11]*z + M[15];
        if (w + dw <= 0 || .94 * projectionScale / (flat2d ? 1 : Math.max(.01,w-dw)) < (flat2d ? UNIT_DETAIL_MIN_PX : 8) * .85) continue;
        const cx = M[0]*x + M[4]*.02 + M[8]*z + M[12], cy = M[1]*x + M[5]*.02 + M[9]*z + M[13];
        if (Math.abs(cx) > sx*(w+dw)+dx || Math.abs(cy) > sy*(w+dw)+dy) continue;
        for (let s = C.head[b]; s >= 0; s = C.next[s]) slots.push(s);
    }
    C.key = key;
    return slots;
}
// The index above kept by the structures that changed (sim_frame_world.js pageApplyStructures: their slots gone
// and taken), as a rebuild would have it (a bucket's slots highest first). A battle changes the table's membership
// every tick, and the rebuild over every slot then was ~1 ms a tick at 32k structures (2026-11-23).
function structSpatialPatch(F, gone, nGone, added, nAdded, fromRev, toRev) {
    const C = _structSpatialCache, client = typeof _simClient === 'undefined' ? null : _simClient;
    if (!C || C.client !== client || C.revision !== fromRev || C.cap !== F.cap || F.history || C.columns !== Math.ceil(GRID_W / 16) || C.rows !== Math.ceil(GRID_H / 16)) return;
    const columns = C.columns, rows = C.rows, head = C.head, next = C.next, at = C.at;
    const unlink = s => {
        const b = at[s];
        if (b < 0) return;
        at[s] = -1;
        if (head[b] === s) { head[b] = next[s]; return; }
        for (let p = head[b]; p >= 0; p = next[p]) if (next[p] === s) { next[p] = next[s]; return; }
    };
    // (Each changed slot placed again by what the table holds there now: a rebuild keeps a dead slot where it
    // was, every slot under n but floor items.)
    const relink = s => {
        unlink(s);
        if (s >= F.n || F.kind[s] === 6) return;
        const bx = Math.max(0, Math.min(columns - 1, F.gx[s] >> 4)), by = Math.max(0, Math.min(rows - 1, F.gy[s] >> 4)), b = by * columns + bx;
        at[s] = b;
        if (head[b] < s) { next[s] = head[b]; head[b] = s; return; }
        let p = head[b];
        while (next[p] > s) p = next[p];
        next[s] = next[p]; next[p] = s;
    };
    for (let i = 0; i < nGone; i++) if (gone[i] >= 0) relink(gone[i]);
    for (let i = 0; i < nAdded; i++) relink(added[i]);
    for (let s = C.n; s < F.n; s++) if (at[s] < 0) relink(s);
    C.revision = toRev; C.n = F.n; C.key = null;
}
// The structure detail masks: two of the table's size used in turn (the last one is still the previous split's, read
// against), cleared when taken; a new one at every change of the split was ~300 KB of the page's garbage each time
// (talloc.js, chaos-300k fuzz). The renderer uploads a mask by its version (detailMaskVersionS) as well as its array.
let _structDetailMasks; perMatch(() => { _structDetailMasks = [null, null]; });
function _structDetailMaskTake(cap, previous) {
    const held = previous && previous.mask, M = _structDetailMasks;
    const i = M[0] && M[0] === held ? 1 : 0;
    if (!M[i] || M[i].length !== cap) M[i] = new Uint8Array(cap); else M[i].fill(0);
    return M[i];
}
function _structureDetailSplit(lists, flat2d, bounds, live = true, renderFrame = null) {
    const R = renderer3dInstance;
    if (!R || typeof R.columnPixelScale !== 'function' || (live && (typeof _pageTables === 'undefined' || !_pageTables.s))) return null;
    const packed = renderFrame || (live ? _pageTables.s : null);
    // (A remembered frame is changed in place: its ver.)
    const cacheKey = _detailViewKey(flat2d) + '|' + gameTime + '|' + visibilityVersion + '|' + fullVisibility + '|' + (packed?.history ? packed.ver : '');
    if (packed && _structDetailCache?.key === cacheKey && _structDetailCache.frame === packed) return _structDetailCache.value;
    if (packed?.kind) {
        // Work directly from the packed table. At a low pitch even a small
        // view's ground AABB can contain the entire map's buildings.
        const F = packed, n = F.n, previous = _structDetailPrevious;
        if (_structDetailPx.length < n) _structDetailPx = new Float32Array(Math.ceil(n * 1.5));
        const P = _structDetailPx.subarray(0, n);
        // Buildings do not move every simulation tick. Cache their projected
        // scores, while still checking life/visibility and changed slots live.
        const viewKey = _detailViewKey(flat2d);
        let projection = _structProjectionCache;
        if (!projection || projection.x.length < n) {
            projection = _structProjectionCache = { x: new Float32Array(F.cap).fill(NaN),
                y: new Float32Array(F.cap), retained: new Uint8Array(F.cap), scores: new Float32Array(F.cap), key: null };
        }
        const moved = projection.key !== viewKey;
        P.fill(0);
        for (const s of _structureDetailCandidates(F, flat2d)) {
            const gx = F.gx[s], gy = F.gy[s], retained = previous?.mask?.[s] ? 1 : 0;
            if (moved || projection.x[s] !== gx || projection.y[s] !== gy || projection.retained[s] !== retained) {
                projection.scores[s] = _structureDetailScore(gx, gy, flat2d, !!retained);
                projection.x[s] = gx; projection.y[s] = gy; projection.retained[s] = retained;
            }
            if (!F.alive[s] || F.kind[s] === 6 || (F.kind[s] < 4 && F.energy[s] <= 0)) continue;
            if (!fullVisibility && !(F.flags?.[s]&STRUCT_FRAME_GHOST) && !(visibilityGrid[gy]?.[gx] > 0)) continue;
            // (No source to draw in detail: its glyph stays.)
            if (F.sources && !F.sources[s]) continue;
            P[s] = projection.scores[s];
        }
        projection.key = viewKey;
        const slots = flat2d ? _detailPickFlat(P, STRUCT_DETAIL_BUDGET, !!previous?.selected.size) : _detailPick(P, STRUCT_DETAIL_BUDGET), weights = _detailWeights(P,slots,STRUCT_DETAIL_BUDGET), selected = new Set();
        const out = lists.map(() => []), floors = [], byKind = [0, 1, 2, -1, 3, 4];
        for (const s of slots) {
            const e = F.sources ? F.sources[s] : _pageStructViews[s];
            if (!e) continue;
            selected.add(e);
            e._r3dDetailBlend = weights.get(s)/255;
            e._r3dStatusOpacity = structureStatusOpacity(P[s], flat2d);
            const k = byKind[F.kind[s]];
            if (k >= 0) out[k].push(e);
            else if (F.kind[s] === 3) floors.push(e);
        }
        let value = previous;
        if (!previous || previous.live!==live || previous.mask?.length !== F.cap || previous.selected.size !== selected.size || [...selected].some(e => !previous.selected.has(e)) || slots.some(s=>previous.mask[s]!==weights.get(s))) {
            const mask = _structDetailMaskTake(F.cap, previous);
            for (const s of slots) mask[s] = weights.get(s);
            floors.sort((a, b) => a.gy - b.gy || a.gx - b.gx);
            value = _structDetailPrevious = { lists: out, floors, selected, mask, version: ++_structDetailVersion, live };
        }
        value.frame = F;
        _structDetailCache = { key: cacheKey, frame: F, value };
        return value;
    }
    const all = lists.concat(live ? [getCellItemsRowMajor()] : []);
    let n = 0;
    for (const L of all) n += L.length;
    if (_structDetailPx.length < n) _structDetailPx = new Float32Array(Math.ceil(n * 1.5));
    const P = _structDetailPx.subarray(0, n), previous = _structDetailPrevious;
    let i = 0;
    for (const L of all) for (const e of L) {
        const x = (e.gx | 0) + .5, z = (e.gy | 0) + .5;
        const light = fullVisibility || e._historyGhost || visibilityGrid[e.gy]?.[e.gx] > 0;
        P[i++] = light ? _structureDetailScore(e.gx | 0, e.gy | 0, flat2d, !!previous?.selected.has(e)) : 0;
    }
    const picked = new Set(flat2d ? _detailPickFlat(P, STRUCT_DETAIL_BUDGET, !!previous?.selected.size) : _detailPick(P, STRUCT_DETAIL_BUDGET)), selected = new Set();
    i = 0;
    const far = all.map(() => []);
    const out = all.map((L, k) => { const o = []; for (const e of L) { if (picked.has(i++)) { e._r3dStatusOpacity = structureStatusOpacity(P[i-1], flat2d); o.push(e); selected.add(e); } else if (!live) far[k].push(e); } return o; });
    if (live && previous && previous.live && previous.mask?.length === _pageTables.s.cap && previous.selected.size === selected.size && [...selected].every(e => previous.selected.has(e))) {
        _structDetailCache = { key: cacheKey, frame: _pageTables.s, value: previous };
        return previous;
    }
    const mask = live ? _structDetailMaskTake(_pageTables.s.cap, previous) : null;
    if (mask) for (const e of selected) if (e._s >= 0) {mask[e._s] = 255;e._r3dDetailBlend=1;}
    const pxAt = (gx, gy) => _detailScore(gx + .5, gy + .5, .94, flat2d);
    _structDetailPrevious = { lists: out.slice(0, lists.length), selected, mask, version: ++_structDetailVersion, T: 0, pxAt, live, far: far.slice(0, lists.length) };
    if (live) _structDetailCache = { key: cacheKey, frame: _pageTables.s, value: _structDetailPrevious };
    return _structDetailPrevious;
}

// Detailed models cost ~0.1 ms of CPU a unit; a close view of an army holds
// thousands. Visible readable units share a hard budget; all others use GPU
// glyphs. The same slot mask selects exactly one representation on the GPU.
// null only when no packed frame / renderer is available.
// GPU silhouettes cover the middle distances; reserve model/texture work for
// bodies large enough to show it. Thresholds are CSS pixels, not render pixels.
const UNIT_DETAIL_BUDGET = 600, UNIT_DETAIL_MIN_PX = 24;
let _unitDetailPx; perMatch(() => { _unitDetailPx = new Float32Array(0); });
// A unit in detail stays so down to 85% of the minimum readable size,
// with a small retention bonus. Population never changes the LOD policy.
// The GPU draws as glyphs exactly the units
// the split did not pick (a mask per slot, uploaded when it changes).
let _detailMode, _detailMask, _detailSlots, _detailMaskVersion, _detailUnits; perMatch(() => { _detailMode = false; _detailMask = null; _detailSlots = []; _detailMaskVersion = 0; _detailUnits = []; });
let _unitDetailCache; perMatch(() => { _unitDetailCache = null; });
function _detailMaskClear() {
    _unitDetailCache = null;
    for(const u of _detailUnits) u._r3dDetailBlend=1;
    if (_detailMask) for (const s of _detailSlots) _detailMask[s] = 0;
    if (_detailSlots.length) { _detailSlots = []; _detailMaskVersion++; }
}
// (vSlots: the frame slots of viewUnits, in their order, when the cull had
// them (getChunkRenderView): read instead of each unit's _s.)
function _unitDetailSplit(viewUnits, flat2d, bounds, vSlots = null) {
    const F = typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null, R = renderer3dInstance;
    if (!F || !R || typeof R.columnPixelScale !== 'function') { _detailMaskClear(); return null; }
    if (vSlots && vSlots.length !== viewUnits.length) vSlots = null;
    const cacheKey = _detailViewKey(flat2d) + '|' + visibilityVersion + '|' + fullVisibility;
    if (_unitDetailCache?.key === cacheKey && _unitDetailCache.frame === F && _unitDetailCache.source === viewUnits) {
        _unitDetailCache.value.columns.alpha = tickAlpha;
        return _unitDetailCache.value;
    }
    const a = tickAlpha;
    if (_unitDetailPx.length < viewUnits.length) _unitDetailPx = new Float32Array(Math.ceil(viewUnits.length * 1.5));
    const n = viewUnits.length, P = _unitDetailPx.subarray(0, n);
    // A readable unit on a dense display can be small in CSS pixels.
    // Use rendered pixels for sparse groups, with the original budget and
    // thresholds for crowds. The flat renderer keeps its own selection.
    const minPx = flat2d ? UNIT_DETAIL_MIN_PX : UNIT_DETAIL_MIN_PX / R.unitDetailScale(n);
    for (let i = 0; i < n; i++) {
        const s = vSlots ? vSlots[i] : viewUnits[i] ? viewUnits[i]._s : -1;
        // (Not in the frame: as before, in detail.)
        if (!(s >= 0)) { P[i] = Infinity; continue; }
        // (Frozen or hidden ones, Team + history: the glyphs' alone.)
        if (F.flags[s] & (SIM_UF_GHOST | SIM_UF_HIDDEN) || F.energy[s] <= 0) { P[i] = 0; continue; }
        const x = (F.px[s] + (F.x[s] - F.px[s]) * a) / TILE, z = (F.py[s] + (F.y[s] - F.py[s]) * a) / TILE;
        const size = Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/TILE));
        if (!fullVisibility && !(visibilityGrid[Math.floor(z)]?.[Math.floor(x)] > 0)) { P[i] = 0; continue; }
        P[i] = _detailScore(x, z, size, flat2d, !!(_detailMask && _detailMask[s]), minPx);
    }
    // (Exactly the frame's size, as the structures': a match with a smaller
    // population after a larger one kept the larger mask, and its copy into
    // the models' own threw in every frame, drawn half and not counted.)
    if (!_detailMask || _detailMask.length !== F.cap) { _detailMask = new Uint8Array(F.cap); _detailSlots = []; }
    const M8 = _detailMask, detailed = [], slots = [], picked = flat2d ? _detailPickFlat(P, UNIT_DETAIL_BUDGET, _detailSlots.length > 0) : _detailPick(P, UNIT_DETAIL_BUDGET), weights = _detailWeights(P,picked,UNIT_DETAIL_BUDGET);
    let weightChanged=false;
    for (const i of picked) {
        const u = viewUnits[i], s = u ? u._s : -1;
        const weight=weights.get(i);
        u._r3dDetailBlend=weight/255;
        if(s>=0 && M8[s]!==weight) weightChanged=true;
        detailed.push(u);
        if (s >= 0) slots.push(s);
    }
    let same = slots.length === _detailSlots.length;
    if (same) for (let k = 0; k < slots.length; k++) if (slots[k] !== _detailSlots[k]) { same = false; break; }
    if (!same || weightChanged) {
        for (const s of _detailSlots) M8[s] = 0;
        for (const u of detailed) if(u._s>=0) M8[u._s]=Math.round(u._r3dDetailBlend*255);
        _detailSlots = slots; _detailMaskVersion++;
    }
    // Preserve the list identity when the selection is unchanged, so the
    // persistent model layer can be reused between simulation ticks.
    if (_detailUnits.length !== detailed.length || detailed.some((u, i) => u !== _detailUnits[i])) _detailUnits = detailed;
    const value = { units: _detailUnits, columns: { units: F, structures: null, unitSources: _isLiveUnitList(null, true), unitCandidates: viewUnits, unitCandidateSlots: vSlots, alpha: a, detailPx: 0,
        detailMask: M8, detailMaskVersion: _detailMaskVersion,
        visibility: visibilityGridForColumns(), visibilityVersion, fullVisibility, player: localPlayerId, tile: TILE, lightNorm: VISIBILITY_LIGHT_NORMALIZATION_RANGE,
        colors: Array.from({ length: 9 }, (_, i) => get3DRenderOwnerColor(i - 1)) } };
    _unitDetailCache = { key: cacheKey, frame: F, source: viewUnits, value };
    return value;
}
// (The light grid: what is seen now; a remembered view's fog grid would show
// units where only the memory is.)
function visibilityGridForColumns() { return visibilityGrid; }
// (The live units list: a view's are the live ones, not a remembered
// view's; with get, the list itself.)
function _isLiveUnitList(list, get = false) { return get ? units : list === units; }

// The build preview follows the mouse at the mouse's rate, not the scene's
// frame rate: the overlay (its own canvas over the scene) is drawn again as
// the mouse moves, with the last frame's view. (Not when the overlay itself
// is slow to draw, thousands of lines: then with the frames, as before.)
let _lastOverlaySnapshot, _overlayDrawStart, _overlayDrawMs, _previewRedrawAt; perMatch(() => { _lastOverlaySnapshot = null; _overlayDrawStart = 0; _overlayDrawMs = 0; _previewRedrawAt = 0; });
// (now: a click, drawn whatever was drawn just before it.)
function redrawBuildPreviewNow(now = false) {
    const S = _lastOverlaySnapshot, at = performance.now();
    // (Not while the presentation queue guard paces the frames: a redraw
    // per mouse event is a frame per browser frame, which fills its queue.)
    if (!S || !selectedBuildItem || !gameStarted || _overlayDrawMs > 4 || (!now && at - _previewRedrawAt < 6) || _presentGuard.rate > 0) return;
    _previewRedrawAt = at;
    try {
        S.buildPreview = getCurrentBuildPreviewData();
        if (S.buildPreview && renderDimensionMode !== '2d' && typeof _pushBuildPreview3DObject === 'function') S.buildPreview.modelShown = false;
        drawInteractionOverlay(S);
    } catch (err) { _lastOverlaySnapshot = null; }
}

// ---- builds ordered, not there yet ----
// A build order reaches the simulation a few ticks later (the command lead,
// the worker's queue, the next frame): 200-400 ms in which a click showed
// nothing. Each ordered tile shows the thing's picture at once, see-through,
// until the building (or its site) is there, or, once the simulation has
// run the order's tick (and PENDING_BUILD_ANSWER_MS more for its frame) with
// no building, gone again (an order it refused). At 1 TPS that is seconds:
// a fixed few seconds let the ghost go before the building came. Without
// the order's tick: PENDING_BUILD_GHOST_MS. Local, drawn only: nothing of
// the match depends on it.
// (Once the building is there the ghost fades over PENDING_BUILD_FADE_MS:
// the site's own picture is drawn a frame or a few later, and the hover
// preview is not drawn on a tile with a ghost: preview, ghost and site
// follow each other without a blink.)
// (A big match at low TPS carries a place order past its tick when the
// action budget is spent: the ghost stays, after the tick, for as long as the
// tile can still take the building (PENDING_BUILD_WAIT_MS at most); an order
// the simulation refused leaves the tile as it was, and the ghost goes then.)
const PENDING_BUILD_GHOST_MS = 2500, PENDING_BUILD_STACK_MS = 450, PENDING_BUILD_FADE_MS = 350, PENDING_BUILD_ANSWER_MS = 700, PENDING_BUILD_MAX_MS = 60000, PENDING_BUILD_WAIT_MS = 20000;
function _ghostTileStillBuildable(g) {
    try {
        if (typeof canBuildAt === 'function' && canBuildAt(g.gx, g.gy, localPlayerId, g.key)) return true;
        if (typeof canStackAt === 'function' && canStackAt(g.gx, g.gy, g.key, localPlayerId)) return true;
    } catch (err) { }
    return false;
}
let _pendingBuildGhosts; perMatch(() => { _pendingBuildGhosts = new Map(); });
function _tileHoldsStructure(gx, gy) {
    const c = grid[gy] && grid[gy][gx];
    return !!(c && (renderCellItem(c) || (typeof getTileEntityRef === 'function' && getTileEntityRef(gx, gy))));
}
function notePendingBuildGhost(gx, gy, key, tick = NaN) {
    _pendingBuildGhosts.set(gx + ',' + gy, { gx, gy, key, at: performance.now(), onTop: _tileHoldsStructure(gx, gy), tick: Number.isFinite(tick) ? tick : NaN, answeredAt: 0 });
}
// The last tick whose result this page has (the worker's), else this thread's.
function _ghostSimTick() {
    return typeof _simClient !== 'undefined' && _simClient && _simClient.active ? _simClient.appliedTick : currentTick;
}
function drawPendingBuildGhosts(ctx) {
    if (_pendingBuildGhosts.size === 0 || !renderer3dInstance || typeof renderer3dInstance.projectWorldToCanvas !== 'function') return;
    const now = performance.now();
    for (const [k, g] of _pendingBuildGhosts) {
        const age = now - g.at;
        // (A stack onto a building: a short flash. A new building: until it shows.)
        if (!g.onTop && !g.seenAt && age > 60 && _tileHoldsStructure(g.gx, g.gy)) g.seenAt = now;
        const fade = g.seenAt ? 1 - (now - g.seenAt) / PENDING_BUILD_FADE_MS : g.onTop ? 1 - Math.max(0, age - PENDING_BUILD_STACK_MS + 150) / 150 : 1;
        // (Its order's tick run: the answer's frame a moment later.)
        if (Number.isFinite(g.tick) && !g.answeredAt && _ghostSimTick() >= g.tick) g.answeredAt = now;
        const late = g.answeredAt && now - g.answeredAt > PENDING_BUILD_ANSWER_MS && age > PENDING_BUILD_STACK_MS;
        const over = Number.isFinite(g.tick) ? (late && (g.onTop || now - g.answeredAt > PENDING_BUILD_WAIT_MS || !_ghostTileStillBuildable(g))) || age > PENDING_BUILD_MAX_MS : age > PENDING_BUILD_GHOST_MS;
        if (over || fade <= 0) { _pendingBuildGhosts.delete(k); continue; }
        const p = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([dx, dz]) => renderer3dInstance.projectWorldToCanvas(g.gx + dx, 0.06, g.gy + dz));
        if (p.some(q => !q)) continue;
        const minX = Math.min(p[0].x, p[1].x, p[2].x, p[3].x), maxX = Math.max(p[0].x, p[1].x, p[2].x, p[3].x);
        const minY = Math.min(p[0].y, p[1].y, p[2].y, p[3].y), maxY = Math.max(p[0].y, p[1].y, p[2].y, p[3].y);
        ctx.save();
        ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(p[i].x, p[i].y); ctx.closePath();
        // (The thing's picture, slightly faded, as its site will look; a thin
        // outline of the tile.)
        ctx.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx.strokeStyle = 'rgba(160,255,160,0.7)'; ctx.lineWidth = 1;
        ctx.stroke();
        const img = typeof getItemThumbnailImage === 'function' ? getItemThumbnailImage(g.key, 30) : null;
        if (img && (img.complete === undefined || img.complete) && (img.width || img.naturalWidth)) {
            const size = Math.max(6, Math.min(maxX - minX, maxY - minY) * 0.94);
            ctx.globalAlpha = (typeof CONSTRUCTION_ALPHA === 'number' ? CONSTRUCTION_ALPHA : .65) * Math.max(0, Math.min(1, fade));
            try { ctx.drawImage(img, (minX + maxX) / 2 - size / 2, (minY + maxY) / 2 - size / 2, size, size); } catch { }
        }
        // (A new building's hammer where its site's will be: the hand-over
        // keeps the mark in place.)
        if (!g.onTop && typeof renderer3dInstance.drawSiteMarks === 'function') {
            ctx.globalAlpha = Math.max(0, Math.min(1, fade));
            renderer3dInstance.drawSiteMarks([{ x: g.gx + 0.5, z: g.gy + 0.5, kind: 2 }], ctx);
        }
        ctx.restore();
    }
}

function drawInteractionOverlay(renderer3dSnapshot = null) {
    if (!overlayCtx || !overlayCanvas) return;
    const o = renderer3dSnapshot && renderer3dSnapshot.overlays;
    const modeLines = modeOverlayWanted();
    const hasContent = !!(modeLines || (isBoxSelecting && selectionBoxScreen) || _pendingBuildGhosts.size > 0
        || (renderer3dSnapshot && renderer3dSnapshot.buildPreview)
        || (o && !o.groundLinesRendered && o.lines && o.lines.length)
        || (o && ['rects', 'areaTiles', 'rings', 'markers', 'bars', 'texts', 'siteMarks'].some(key => o[key] && o[key].length)));
    if (!hasContent && overlayCanvas._interactionEmpty) return;
    let dpr = window.devicePixelRatio || 1;
    let pad = overlayCanvas._viewPad || 0;
    overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    overlayCtx.clearRect(0, 0, viewW + 2 * pad, viewH + 2 * pad);
    overlayCanvas._interactionEmpty = !hasContent;
    if (!hasContent) return;
    if (modeLines) modeOverlayDraw(overlayCtx, viewW + 2 * pad, viewH + 2 * pad);

    if (renderer3dInstance && renderer3dSnapshot && renderer3dSnapshot.overlays && typeof renderer3dInstance.drawOverlay === 'function') {
        renderer3dInstance.drawOverlay(renderer3dSnapshot.overlays, overlayCtx);
        const bp = renderer3dSnapshot.buildPreview;
        if (bp && typeof renderer3dInstance.drawBuildPreview === 'function' && !(bp.areaCells == null && _pendingBuildGhosts.has(bp.gx + ',' + bp.gy))) {
            renderer3dInstance.drawBuildPreview(bp, overlayCtx);
        }
    }
    if (_pendingBuildGhosts.size > 0) drawPendingBuildGhosts(overlayCtx);

    if (isBoxSelecting && selectionBoxScreen) {
        let sx = Math.min(selectionBoxScreen.sx, selectionBoxScreen.ex) + pad;
        let sy = Math.min(selectionBoxScreen.sy, selectionBoxScreen.ey) + pad;
        let w = Math.abs(selectionBoxScreen.ex - selectionBoxScreen.sx);
        let h = Math.abs(selectionBoxScreen.ey - selectionBoxScreen.sy);
        overlayCtx.fillStyle = 'rgba(0,255,0,0.12)';
        overlayCtx.strokeStyle = 'rgba(0,255,0,0.9)';
        overlayCtx.lineWidth = 1;
        overlayCtx.fillRect(sx, sy, w, h);
        overlayCtx.strokeRect(sx + 0.5, sy + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
    }
}

function syncRenderModeUi() {
    let gameArea = document.getElementById('game-area');
    let gpuEnabled = !!(renderer3dInstance && renderer3dInstance.supported);
    if (gameArea) gameArea.classList.toggle('render-mode-3d', gpuEnabled);
    renderer3dHost = renderer3dHost || document.getElementById('renderer3d-host');
    if (renderer3dHost) renderer3dHost.style.opacity = gpuEnabled ? '1' : '0';
    let btn2d = document.getElementById('btn-view-2d');
    let btn3d = document.getElementById('btn-view-3d');
    let btn2d5 = document.getElementById('btn-view-2d5');
    let btn3d5 = document.getElementById('btn-view-3d5');
    if (btn2d) btn2d.classList.toggle('active', renderDimensionMode === '2d' && !renderTeamColorsOnly);
    if (btn2d5) btn2d5.classList.toggle('active', renderDimensionMode === '2d' && renderTeamColorsOnly);
    if (btn3d) btn3d.classList.toggle('active', renderDimensionMode === '3d' && !renderTeamColorsOnly);
    if (btn3d5) btn3d5.classList.toggle('active', renderDimensionMode === '3d' && renderTeamColorsOnly);
    if (renderer3dInstance) { renderer3dInstance.setEnabled(gpuEnabled); renderer3dInstance.teamColorsOnly = renderTeamColorsOnly; }
}

function ensure3DRendererInitialized() {
    if (renderer3dInstance) return renderer3dInstance.supported ? renderer3dInstance : null;
    renderer3dHost = renderer3dHost || document.getElementById('renderer3d-host');
    if (!renderer3dHost || !window.Defence3Renderer3D) return null;
    renderer3dInstance = new window.Defence3Renderer3D({
        mount: renderer3dHost
    });
    const surface = renderer3dInstance.canvas;
    surface.addEventListener('webglcontextlost', event => {
        event.preventDefault(); if (renderer3dInstance && renderer3dInstance.canvas === surface) renderer3dInstance.supported = false;
    });
    surface.addEventListener('webglcontextrestored', () => {
        if (!renderer3dInstance || renderer3dInstance.canvas !== surface) return;
        clearRendererTransientVisualCaches();
        surface.remove();
        renderer3dInstance = null;
        ensure3DRendererInitialized();
    });
    renderer3dInstance.setEnabled(true);
    syncRenderModeUi();
    _applyRenderViewPad();
    return renderer3dInstance.supported ? renderer3dInstance : null;
}

// A match's own renderer (utils_common.js newMatchState): a new one on the same canvas and graphics context, with the
// compiled shaders and the baked model views of the one before and nothing else of it (renderer3d.js, options.previous).
function renew3DRenderer() {
    const previous = renderer3dInstance;
    if (!previous || !previous.supported || !previous.drew) return;
    renderer3dInstance = new window.Defence3Renderer3D({ mount: renderer3dHost, previous });
    renderer3dTopTextureCache.clear();
    syncRenderModeUi();
    _applyRenderViewPad();
}

// Start in the menu and await again after applying match configuration.
// Reusing the same styles returns immediately; frame string remaps never bake.
function prepareRendererLodAssets(showProgress=false) {
    const R=ensure3DRendererInitialized();
    if(!R)return;
    if(showProgress && typeof setMatchLoadOverlay==='function')setMatchLoadOverlay(true,'Loading Match','Preparing model views…');
    return (async()=>{
        // Paint the loading message before allocation and shader compilation.
        if(showProgress)await new Promise(resolve=>setTimeout(resolve,0));
        _columnLodCatalog=null; // Recheck edited match rules before loading.
        let A=R.prepareColumnAtlas();
        const progress=showProgress?fraction=>{
            if(typeof setMatchLoadOverlay==='function')setMatchLoadOverlay(true,'Loading Match','Preparing model views… '+Math.floor(fraction*100)+'%');
        }:null;
        // (One replaced meanwhile (settings or teams changed: renderer3d.js
        // prepareColumnAtlas): the newest prepared, until one is complete.)
        for(let tries=0;A&&tries<8;tries++) {
            await R.preloadColumnAtlas(A,progress);
            const N=R.prepareColumnAtlas();
            if(!N||N===A||N.complete)break;
            A=N;
        }
    })().catch(error=>{
        if(showProgress && typeof setMatchLoadOverlay==='function')setMatchLoadOverlay(true,'Model preparation failed',String(error.message||error));
        throw error;
    });
}

// '2d', '2.5d', '3d' or '3.5d' (x.5: team colours only).
function setRenderDimensionMode(nextMode) {
    let mode = String(nextMode);
    let normalized = mode.startsWith('3') ? '3d' : '2d', team = mode.endsWith('.5d');
    if (renderDimensionMode === normalized && renderTeamColorsOnly === team) return;
    const dimension = renderDimensionMode !== normalized;
    renderTeamColorsOnly = team;
    if (!dimension) { syncRenderModeUi(); return; }
    renderer3dRotateDrag = null;
    renderDimensionMode = normalized;
    if (normalized === '3d') ensure3DRendererInitialized();
    syncRenderModeUi();
    window.dispatchEvent(new Event('resize'));
}
// Space: a short press toggles team colours (2D <-> 2.5D, 3D <-> 3.5D), a
// long one 2D <-> 3D (team colours kept).
function toggleRenderTeamColors() {
    setRenderDimensionMode((renderDimensionMode === '3d' ? '3' : '2') + (renderTeamColorsOnly ? 'd' : '.5d'));
}
function toggleRenderDimension() {
    setRenderDimensionMode((renderDimensionMode === '3d' ? '2' : '3') + (renderTeamColorsOnly ? '.5d' : 'd'));
}

// The minimap: the whole map in MINIMAP_SIZE, its longer side as long as that; the canvas as large as the map on it (a
// square map: all of it), in the middle of the same room. The pictures it is put together from stay MINIMAP_SIZE square,
// the map in their top left.
function minimapScale() { return MINIMAP_SIZE / Math.max(GRID_W, GRID_H); }
let _minimapFitW = 0, _minimapFitH = 0, _minimapFitS = 0;
function _minimapFit() {
    if (_minimapFitW === GRID_W && _minimapFitH === GRID_H && _minimapFitS === MINIMAP_SIZE) return;
    _minimapFitW = GRID_W; _minimapFitH = GRID_H; _minimapFitS = MINIMAP_SIZE;
    const scale = minimapScale(), w = Math.max(8, Math.round(GRID_W * scale)), h = Math.max(8, Math.round(GRID_H * scale)), st = minimapCanvas.style;
    minimapCanvas.width = w; minimapCanvas.height = h;
    minimapCtx.imageSmoothingEnabled = false;
    st.width = w + 'px'; st.height = h + 'px';
    // (style.css, mobile_ui.css)
    st.setProperty('--map-w', w / MINIMAP_SIZE); st.setProperty('--map-h', h / MINIMAP_SIZE);
    st.setProperty('--map-pad', (MINIMAP_SIZE - h) / 2 + 'px');
    _minimapStaticCanvas = null; _minimapStaticCtx = null; _minimapStaticDirty = true;
    _requestStaticCacheCommit();
}

function rebuildMinimapStaticLayer(scale, tilePx) {
    if (!_minimapStaticCanvas || _minimapStaticScale !== scale || _minimapStaticTilePx !== tilePx) {
        _minimapStaticCanvas = document.createElement('canvas');
        _minimapStaticCanvas.width = MINIMAP_SIZE;
        _minimapStaticCanvas.height = MINIMAP_SIZE;
        _minimapStaticCtx = _minimapStaticCanvas.getContext('2d');
        _minimapStaticCtx.imageSmoothingEnabled = false;
        _minimapStaticScale = scale;
        _minimapStaticTilePx = tilePx;
    }

    // (Beside the simulation worker: from the frame's structure table, pixels written.)
    if (_minimapStaticFromTable(scale, tilePx)) { _minimapStaticDirty = false; _minimapStaticTiles.clear(); return; }
    let c = _minimapStaticCtx;
    c.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
    c.fillStyle = '#111';
    c.fillRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
    const voidBase = _minimapVoidBase(_minimapRectBounds(scale, Math.max(1, Math.round(tilePx)), MINIMAP_SIZE));
    if (voidBase) { const img = c.createImageData(MINIMAP_SIZE, MINIMAP_SIZE); new Uint32Array(img.data.buffer).set(voidBase); c.putImageData(img, 0, 0); }

    let lastFill = null;
    const setFill = (color) => {
        if (lastFill !== color) {
            c.fillStyle = color;
            lastFill = color;
        }
    };
    const getMinimapTilePixelBounds = (startX, endX, y) => {
        let left = Math.round(startX * scale);
        let right = Math.round(endX * scale);
        let top = Math.round(y * scale);
        let bottom = Math.round((y + 1) * scale);
        if (right <= left) right = left + Math.max(1, Math.round(tilePx));
        if (bottom <= top) bottom = top + Math.max(1, Math.round(tilePx));
        return {
            left,
            top,
            width: right - left,
            height: bottom - top,
        };
    };
    const drawCell = (gx, gy, color) => {
        setFill(color);
        let bounds = getMinimapTilePixelBounds(gx, gx + 1, gy);
        c.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
    };
    const drawRun = (startX, endX, y, color) => {
        if (endX <= startX) return;
        setFill(color);
        let bounds = getMinimapTilePixelBounds(startX, endX, y);
        c.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
    };

    for (let t of towers) drawCell(t.gx, t.gy, get3DRenderOwnerColor(t.owner));
    for (let b of barracks) drawCell(b.gx, b.gy, get3DRenderOwnerColor(b.owner));
    for (let s of collectorSpawners) drawCell(s.gx, s.gy, get3DRenderOwnerColor(s.owner));

    for (let y = 0; y < GRID_H; y++) {
        let runStart = -1;
        let runOwner = -1;
        for (let x = 0; x <= GRID_W; x++) {
            let owner = -1;
            if (x < GRID_W) {
                let cell = grid[y][x];
                if (renderCellItem(cell) && renderCellValue(cell, 'owner') >= 0) owner = renderCellValue(cell, 'owner');
            }

            if (owner >= 0) {
                if (runStart < 0) {
                    runStart = x;
                    runOwner = owner;
                } else if (owner !== runOwner) {
                    drawRun(runStart, x, y, (typeof get3DRenderOwnerColor === 'function' ? get3DRenderOwnerColor(runOwner) : '#c8ced8') + '4d');
                    runStart = x;
                    runOwner = owner;
                }
            } else if (runStart >= 0) {
                drawRun(runStart, x, y, (typeof get3DRenderOwnerColor === 'function' ? get3DRenderOwnerColor(runOwner) : '#c8ced8') + '4d');
                runStart = -1;
                runOwner = -1;
            }
        }
    }

    for (let m of goldMines) {
        if (m.gold > 0) drawCell(m.gx, m.gy, '#fd0');
    }
    for (let m of astarMines) {
        if (m.astar > 0) drawCell(m.gx, m.gy, '#888');
    }

    _minimapStaticDirty = false;
    _minimapStaticTiles.clear();
}

// The static layer from the frame's structure table (kind 0 tower, 1
// barrack, 2 spawner, 3 cell item, 4/5 mines), in the canvas path's order and
// colours: towers, barracks and spawners in their owner's colour, cell items
// at 30% over that, mines with something left; one typed pass a kind group
// and one putImageData. (The canvas path: a fillRect a structure and a pass
// over every grid cell through its getters, ~130 ms at 287k structures,
// redone whenever more than 4096 tiles changed between minimap draws.)
let _minimapImage; perMatch(() => { _minimapImage = null; });
let _minimapOwnerRgb; perMatch(() => { _minimapOwnerRgb = new Map(); });
function _minimapRgb(color) {
    let v = _minimapOwnerRgb.get(color);
    if (v !== undefined) return v;
    const c = _minimapStaticCtx;
    c.fillStyle = '#000'; c.fillStyle = color;
    const s = String(c.fillStyle), m = /^#([0-9a-f]{6})$/i.exec(s);
    v = m ? parseInt(m[1], 16) : 0xc8ced8;
    _minimapOwnerRgb.set(color, v);
    return v;
}
// (Each tile column's and row's pixel bounds on the minimap, as _minimapStaticFromTable rounds a tile's rect: kept
// while the scale, minimum width, minimap size and map size stay.)
let _minimapRB; perMatch(() => { _minimapRB = null; });
function _minimapRectBounds(scale, minW, S) {
    const B = _minimapRB;
    if (B && B.scale === scale && B.minW === minW && B.S === S && B.W === GRID_W && B.H === GRID_H) return B;
    const axis = n => {
        const lo = new Int32Array(n), hi = new Int32Array(n);
        for (let g = 0; g < n; g++) {
            const l = Math.round(g * scale); let r = Math.round((g + 1) * scale);
            if (r <= l) r = l + minW;
            lo[g] = Math.max(0, l); hi[g] = Math.min(S, r);
        }
        return [lo, hi];
    };
    const [x0, x1] = axis(GRID_W), [y0, y1] = axis(GRID_H);
    return _minimapRB = { scale, minW, S, W: GRID_W, H: GRID_H, x0, x1, y0, y1 };
}
// The minimap's ground with the void (lava and stone), made once
// a map (void never changes in a match: map.js mapVoidVersion) and a scale;
// null without void (the plain ground fill).
let _minimapVoid, _minimapStaticVoidVer; perMatch(() => { _minimapVoid = null; _minimapStaticVoidVer = -1; });
function _minimapVoidBase(RB) {
    const S = RB.S, key = mapVoidVersion + ':' + S + ':' + RB.scale + ':' + RB.minW + ':' + GRID_W + 'x' + GRID_H;
    if (_minimapVoid && _minimapVoid.key === key) return _minimapVoid.px;
    const V = getVoidTilesForGpu();
    const px = V ? new Uint32Array(S * S).fill(0xff111111) : null;
    if (V) for (let y = 0; y < V.h; y++) for (let x = 0; x < V.w; x++) {
        const sides = V.mask[y * V.w + x];
        if (!sides) continue;
        const v = sides & 15 ? 0xff222e8c : 0xff0e21ac, l = RB.x0[x], r = RB.x1[x], b = RB.y1[y];
        for (let py = RB.y0[y]; py < b; py++) px.fill(v, py * S + l, py * S + r);
    }
    _minimapVoid = { key, px };
    return px;
}
function _minimapStaticFromTable(scale, tilePx) {
    const F = typeof _pageTables !== 'undefined' && _pageTables ? _pageTables.s : null;
    if (!F || !F.kind || !F.gx || !_minimapStaticCtx) return false;
    const S = MINIMAP_SIZE;
    if (!_minimapImage || _minimapImage.width !== S || _minimapImage.height !== S) _minimapImage = _minimapStaticCtx.createImageData(S, S);
    const px = new Uint32Array(_minimapImage.data.buffer);
    // (Little-endian RGBA bytes: 0xAABBGGRR.)
    const abgr = (rgb, a = 255) => ((a << 24) | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16 & 0xff)) >>> 0;
    const N = Math.min(F.n, F.cap), alive = F.alive, kind = F.kind, owner = F.owner, GX = F.gx, GY = F.gy, amount = F.amount;
    const minW = Math.max(1, Math.round(tilePx));
    const voidBase = _minimapVoidBase(_minimapRectBounds(scale, minW, S));
    if (voidBase) px.set(voidBase); else px.fill(abgr(0x111111));
    // (A tile's pixel rect as the canvas path rounds it, into R: from columns' and rows' bounds made once a scale (the
    // rounding per tile was most of this pass: ~12 ms/s of the page in a battle, rebuilt at every structure change,
    // perf fuzz 2026-11-18).)
    const RB = _minimapRectBounds(scale, minW, S), X0 = RB.x0, X1 = RB.x1, Y0 = RB.y0, Y1 = RB.y1;
    const R = new Int32Array(4);
    const rect = (gx, gy) => { R[0] = X0[gx]; R[1] = Y0[gy]; R[2] = X1[gx]; R[3] = Y1[gy]; };
    const fill = (gx, gy, v) => {
        const l = X0[gx], r = X1[gx], b = Y1[gy];
        for (let y = Y0[gy]; y < b; y++) for (let o = y * S + l, e = y * S + r; o < e; o++) px[o] = v;
    };
    const ownerCol = [];
    const colOf = o => { let v = ownerCol[o + 1]; if (v === undefined) v = ownerCol[o + 1] = _minimapRgb(get3DRenderOwnerColor(o >= 0 ? o : -1)); return v; };
    for (let s = 0; s < N; s++) if (alive[s] === 1 && kind[s] <= 2) fill(GX[s], GY[s], abgr(colOf(owner[s])));
    // (Cell items over that at 30%: '#rrggbb4d'.)
    const A = 0x4d / 255;
    for (let s = 0; s < N; s++) {
        if (alive[s] !== 1 || kind[s] !== 3 || owner[s] < 0) continue;
        const c = colOf(owner[s]), cr = c >> 16 & 0xff, cg = c >> 8 & 0xff, cb = c & 0xff;
        rect(GX[s], GY[s]);
        for (let y = R[1]; y < R[3]; y++) for (let o = y * S + R[0], e = y * S + R[2]; o < e; o++) {
            const p = px[o], r = p & 0xff, g = p >> 8 & 0xff, b = p >> 16 & 0xff;
            px[o] = ((255 << 24) | (Math.round(b + (cb - b) * A) << 16) | (Math.round(g + (cg - g) * A) << 8) | Math.round(r + (cr - r) * A)) >>> 0;
        }
    }
    const gold = abgr(0xffdd00), astar = abgr(0x888888);
    for (let s = 0; s < N; s++) {
        const k = kind[s];
        if ((k === 4 || k === 5) && alive[s] === 1 && amount && amount[s] > 0) fill(GX[s], GY[s], k === 4 ? gold : astar);
    }
    _minimapStaticCtx.putImageData(_minimapImage, 0, 0);
    return true;
}
// Structures that came or went: their minimap pixels redrawn alone (at the
// minimap's next draw), not the whole static layer (a pass over every
// structure and tile: ~70 ms at 100k buildings, at every change of a build
// burst or a battle). A pixel holds several tiles when the map is bigger
// than the minimap: the tiles under the changed pixels are drawn again in
// the layer's order (buildings, cell items, mines).
let _minimapStaticTiles; perMatch(() => { _minimapStaticTiles = new Set(); });
function minimapStaticTileChanged(gx, gy) {
    if (!_minimapStaticCanvas || _minimapStaticDirty || !(gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H)) return;
    _minimapStaticTiles.add(gy * GRID_W + gx);
}
function _minimapStaticTilesDrain() {
    const T = _minimapStaticTiles;
    if (!T.size) return;
    // (Beside the simulation worker the whole layer from the table costs about
    // what a few dozen tiles do here: it is made again for any change.)
    const fromTable = typeof _pageTables !== 'undefined' && _pageTables && _pageTables.s && _pageTables.s.gx;
    if (!_minimapStaticCanvas || _minimapStaticDirty || T.size > 4096 || fromTable) { T.clear(); if (_minimapStaticCanvas && !_minimapStaticDirty) { _minimapStaticDirty = true; commitStaticCaches(true, 'minimap'); } return; }
    const c = _minimapStaticCtx, scale = _minimapStaticScale, W = GRID_W, H = GRID_H;
    const ownerColor = o => typeof get3DRenderOwnerColor === 'function' ? get3DRenderOwnerColor(o) : '#c8ced8';
    // Pixel rects of the changed tiles (as the layer rounds them), merged by pixel.
    const done = new Set();
    for (const t of T) {
        const gx = t % W, gy = (t - gx) / W;
        const px0 = Math.round(gx * scale), py0 = Math.round(gy * scale);
        const px1 = Math.max(px0 + 1, Math.round((gx + 1) * scale)), py1 = Math.max(py0 + 1, Math.round((gy + 1) * scale));
        const key = py0 * 65536 + px0;
        if (done.has(key)) continue;
        done.add(key);
        // The tiles any of whose drawn rects meet this pixel rect.
        const tx0 = Math.max(0, Math.floor(px0 / scale) - 1), tx1 = Math.min(W - 1, Math.ceil(px1 / scale) + 1);
        const ty0 = Math.max(0, Math.floor(py0 / scale) - 1), ty1 = Math.min(H - 1, Math.ceil(py1 / scale) + 1);
        c.save();
        c.beginPath(); c.rect(px0, py0, px1 - px0, py1 - py0); c.clip();
        c.fillStyle = '#111'; c.fillRect(px0, py0, px1 - px0, py1 - py0);
        const cellRect = (x, y) => {
            let l = Math.round(x * scale), r = Math.round((x + 1) * scale), tp = Math.round(y * scale), b = Math.round((y + 1) * scale);
            if (r <= l) r = l + Math.max(1, Math.round(_minimapStaticTilePx));
            if (b <= tp) b = tp + Math.max(1, Math.round(_minimapStaticTilePx));
            c.fillRect(l, tp, r - l, b - tp);
        };
        for (let pass = 0; pass < 3; pass++) for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
            const cell = grid[y][x];
            if (pass === 0) {
                // (Towers, barracks, spawners: the layer's first loops.)
                const e = getTileEntityRef(x, y);
                if (e && (e instanceof Tower || e instanceof Barrack || (typeof isSpawnerEntity === 'function' && isSpawnerEntity(e)))) { c.fillStyle = ownerColor(e.owner); cellRect(x, y); }
            } else if (pass === 1) {
                if (renderCellItem(cell) && renderCellValue(cell, 'owner') >= 0) { c.fillStyle = ownerColor(renderCellValue(cell, 'owner')) + '4d'; cellRect(x, y); }
            } else {
                const gm = getGoldMineAt(x, y), am = gm ? null : getAstarMineAt(x, y);
                if (gm && gm.gold > 0) { c.fillStyle = '#fd0'; cellRect(x, y); }
                else if (am && am.astar > 0) { c.fillStyle = '#888'; cellRect(x, y); }
            }
        }
        c.restore();
    }
    T.clear();
}

// The minimap only needs a few updates a second. Redraw it immediately when
// the camera moves (so the viewport box tracks panning), otherwise at ~10 Hz.
let _minimapLastDrawMs; perMatch(() => { _minimapLastDrawMs = -Infinity; });
let _minimapContentCanvas; perMatch(() => { _minimapContentCanvas = null; });
let _minimapContentGrid; perMatch(() => { _minimapContentGrid = null; });
let _minimapContentMode; perMatch(() => { _minimapContentMode = ''; });
let _minimapContentTick; perMatch(() => { _minimapContentTick = -1; });
let _minimapUnitCanvas; perMatch(() => { _minimapUnitCanvas = null; });
let _minimapUnitPixels; perMatch(() => { _minimapUnitPixels = null; });
// Keep the population loop out of the large Canvas/UI function so the JIT
// can optimize it. One packed write per pixel, no per-unit Map/color lookup.
function paintMinimapUnitColumns(F, pixels, size, tile, scale, full, vis, colors, from = 0, to = F.count) {
    const order = F.order, X = F.x, Y = F.y, E = F.energy, O = F.owner;
    const unitScale = scale / tile;
    for (let i = from; i < to; i++) {
        const s = order[i];
        if (E[s] <= 0) continue;
        const ux = X[s], uy = Y[s];
        if (!full && !(vis[Math.floor(uy / tile)]?.[Math.floor(ux / tile)] > 0)) continue;
        const x = Math.floor(ux * unitScale), y = Math.floor(uy * unitScale);
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        pixels[y * size + x] = colors[O[s] + 1];
    }
}
// The minimap's fog as a picture of its own pixels: clear where seen, dimmed
// where explored (Team + history), dark elsewhere. A pixel over several tiles
// (a map larger than the minimap) takes the darkest of them, as the rows of
// tiles drawn over each other had it. (Those were a pass over every tile and
// a fillRect per run in each row of tiles: ~5-10 ms a picture on a
// 1000x1000 map, four times a second.)
let _minimapFog; perMatch(() => { _minimapFog = { size: 0, canvas: null, image: null, pixels: null, state: null, cols: null, colsKey: '' }; });
function _minimapFogPicture(scale, vis, explored) {
    const M = _minimapFog, size = MINIMAP_SIZE;
    if (M.size !== size) {
        M.canvas = document.createElement('canvas');
        M.canvas.width = M.canvas.height = size;
        M.image = M.canvas.getContext('2d').createImageData(size, size);
        M.pixels = new Uint32Array(M.image.data.buffer, M.image.data.byteOffset, size * size);
        M.state = new Uint8Array(size * size); M.size = size; M.colsKey = '';
    }
    // (RGBA bytes: alpha in the high byte; .77 of black where explored.)
    const P = M.pixels, look = [0, 0xC4000000 | 0, 0xFF000000 | 0], W = GRID_W, H = GRID_H;
    if (scale >= 1) {
        for (let py = 0; py < size; py++) {
            const ty = Math.min(H - 1, Math.floor((py + .5) / scale)), row = vis[ty], e = ty * W, o = py * size;
            for (let px = 0; px < size; px++) {
                const tx = Math.min(W - 1, Math.floor((px + .5) / scale));
                P[o + px] = look[row && row[tx] > 0 ? 0 : explored && explored[e + tx] ? 1 : 2];
            }
        }
    } else {
        // (Tile x is drawn on pixel column round(x * scale): xs[px] its
        // first tile; a pixel already dark takes no more reads.)
        const key = scale + '|' + W;
        if (M.colsKey !== key) {
            M.cols = new Int32Array(size + 1);
            for (let x = W - 1; x >= 0; x--) M.cols[Math.min(size - 1, Math.round(x * scale))] = x;
            for (let px = 1; px < size; px++) if (M.cols[px] < M.cols[px - 1]) M.cols[px] = M.cols[px - 1];
            M.cols[size] = W;
            M.colsKey = key;
        }
        const S = M.state, xs = M.cols;
        S.fill(0);
        for (let y = 0; y < H; y++) {
            const row = vis[y], o = Math.min(size - 1, Math.round(y * scale)) * size, e = y * W;
            if (!row) { S.fill(2, o, o + size); continue; }
            for (let px = 0; px < size; px++) {
                let s = S[o + px];
                if (s === 2) continue;
                for (let x = xs[px], x1 = xs[px + 1]; x < x1; x++) {
                    if (row[x] > 0) continue;
                    if (!explored || !explored[e + x]) { s = 2; break; }
                    s = 1;
                }
                S[o + px] = s;
            }
        }
        for (let p = 0; p < size * size; p++) P[p] = look[S[p]];
    }
    M.canvas.getContext('2d').putImageData(M.image, 0, 0);
    return M.canvas;
}
// The worker's minimap picture (player numbers + 1 a pixel) by the owners'
// colours into the units' canvas: the picture's pixels, not the units. Its
// image, views and palette kept; painted again only for a newer picture or
// other colours.
let _minimapWorkerPaint; perMatch(() => { _minimapWorkerPaint = { image: null, pixels: null, seq: -1, colorsKey: '', palette: new Uint32Array(9), views: new Map() }; });
function _minimapPaintWorkerPicture(pic) {
    const W = _minimapWorkerPaint, size = pic.size, n = size * size;
    if (!_minimapUnitCanvas || _minimapUnitCanvas.width !== size) {
        _minimapUnitCanvas = document.createElement('canvas');
        _minimapUnitCanvas.width = _minimapUnitCanvas.height = size;
    }
    if (!W.image || W.image.width !== size) {
        W.image = _minimapUnitCanvas.getContext('2d').createImageData(size, size);
        W.pixels = new Uint32Array(W.image.data.buffer, W.image.data.byteOffset, n);
        W.seq = -1; W.views.clear();
    }
    let key = '';
    for (let owner = 0; owner < 8; owner++) key += get3DRenderOwnerColor(owner);
    if (key === W.colorsKey && pic.seq === W.seq) return;
    if (key !== W.colorsKey) {
        const bytes = new Uint8Array(W.palette.buffer);
        for (let owner = -1; owner < 8; owner++) {
            const c = _parseHexColor(get3DRenderOwnerColor(owner)), o = (owner + 1) * 4;
            bytes[o] = c.r; bytes[o + 1] = c.g; bytes[o + 2] = c.b; bytes[o + 3] = 255;
        }
        W.colorsKey = key;
    }
    let src = W.views.get(pic.off);
    if (!src || src.buffer !== pic.buf) { src = new Uint8Array(pic.buf, pic.off, n); W.views.set(pic.off, src); }
    const P = W.pixels, pal = W.palette;
    if (GRID_W === GRID_H) for (let i = 0; i < n; i++) { const v = src[i]; P[i] = v ? pal[v] : 0; }
    else {
        // (The kernel's picture has the map over all of its square: each side brought to the map's own length.)
        const scale = minimapScale(), kx = GRID_W * scale / size, ky = GRID_H * scale / size;
        P.fill(0);
        for (let y = 0, i = 0; y < size; y++) {
            const o = Math.floor(y * ky) * size;
            for (let x = 0; x < size; x++, i++) if (src[i]) P[o + Math.floor(x * kx)] = pal[src[i]];
        }
    }
    _minimapUnitCanvas.getContext('2d').putImageData(W.image, 0, 0);
    W.seq = pic.seq;
}
// An army's units on the minimap: a slice of them a frame into pixels of
// their own, shown when all are in (every unit in one go was ~13 ms at 600k
// units, four times a second: a long frame each time). The picture is of
// the frames it was painted over, a few apart.
const MINIMAP_UNIT_SLICE = 100000;
let _minimapUnitPaint; perMatch(() => { _minimapUnitPaint = { running: false, painted: false, next: 0, image: null, pixels: null, colors: null }; });
function _minimapUnitPaintStart(P) {
    if (!_minimapUnitCanvas) {
        _minimapUnitCanvas = document.createElement('canvas');
        _minimapUnitCanvas.width = _minimapUnitCanvas.height = MINIMAP_SIZE;
    }
    if (!P.image || P.image.width !== MINIMAP_SIZE) {
        P.image = _minimapUnitCanvas.getContext('2d').createImageData(MINIMAP_SIZE, MINIMAP_SIZE);
        P.pixels = new Uint32Array(P.image.data.buffer, P.image.data.byteOffset, P.image.data.byteLength / 4);
    } else P.pixels.fill(0);
    const palette = new Uint8Array(9 * 4);
    for (let owner = -1; owner < 8; owner++) {
        const c = _parseHexColor(get3DRenderOwnerColor(owner)), o = (owner + 1) * 4;
        palette[o] = c.r; palette[o + 1] = c.g; palette[o + 2] = c.b; palette[o + 3] = 255;
    }
    P.colors = new Uint32Array(palette.buffer);
    P.next = 0; P.running = true;
}
// (true: the picture is whole and on the units' canvas.)
function _minimapUnitPaintStep(P, F, scale) {
    const end = Math.min(F.count, P.next + MINIMAP_UNIT_SLICE);
    paintMinimapUnitColumns(F, P.pixels, MINIMAP_SIZE, TILE, scale, fullVisibility, visibilityGrid, P.colors, P.next, end);
    P.next = end;
    if (end < F.count) return false;
    _minimapUnitCanvas.getContext('2d').putImageData(P.image, 0, 0);
    P.running = false; P.painted = true;
    return true;
}
function drawMinimap() {
    let nowMs = performance.now();
    let scale = minimapScale();
    _minimapFit();
    const mode = localPlayerId + '|' + fullVisibility + '|' + teamVisibilityHistory;
    if (!_minimapContentCanvas) {
        _minimapContentCanvas = document.createElement('canvas');
        _minimapContentCanvas.width = _minimapContentCanvas.height = MINIMAP_SIZE;
    }
    // (An army-scale map walks every unit: 4 times a second; smaller ones 10.)
    const minimapEveryMs = units.length > 20000 ? 250 : 100;
    const minimapTimed = gameTime !== _minimapContentTick && nowMs - _minimapLastDrawMs >= minimapEveryMs;
    const minimapForced = nowMs < _minimapLastDrawMs || _minimapContentGrid !== grid || _minimapContentMode !== mode;
    let minimapCompose = minimapTimed || minimapForced;
    // (Army scale, the frame's columns: the units a slice a frame; the
    // content is put together when their picture is whole.)
    // (The worker's picture when it makes one: no pass over the units here.)
    const workerPic = typeof simClientMinimapPicture === 'function' ? simClientMinimapPicture() : null;
    const slicedF = !workerPic && units.length > MINIMAP_UNIT_SLICE && _isLiveUnitList(getLiveRenderView().units) && typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
    if (slicedF) {
        const P = _minimapUnitPaint;
        if (minimapTimed && !P.running) { _minimapUnitPaintStart(P); _minimapLastDrawMs = nowMs; _minimapContentTick = gameTime; }
        if (minimapTimed && P.painted && !minimapForced) minimapCompose = false;
        if (P.running && _minimapUnitPaintStep(P, slicedF, scale)) minimapCompose = true;
    } else _minimapUnitPaint.running = _minimapUnitPaint.painted = false;
    if (minimapCompose) {
    _minimapLastDrawMs = nowMs; _minimapContentGrid = grid; _minimapContentMode = mode;
    _minimapContentTick = gameTime;
    const minimapCtx = _minimapContentCanvas.getContext('2d');
    const units = getLiveRenderView().units;
    let tilePx = Math.max(1, scale);
    let vis = visibilityGrid;
    let lastFill = null;

    minimapCtx.imageSmoothingEnabled = false;

    // (The void came with a map or a restore: the static layer under it again.)
    if (_minimapStaticScale !== scale || _minimapStaticTilePx !== tilePx || _minimapStaticVoidVer !== mapVoidVersion) {
        _minimapStaticVoidVer = mapVoidVersion;
        _minimapStaticDirty = true;
        _requestStaticCacheCommit();
        commitStaticCaches(true);
    }
    if (_staticCacheCommitVersion < 0 || !_minimapStaticCanvas) {
        commitStaticCaches(true);
    }

    const setMinimapFill = (color) => {
        if (lastFill !== color) {
            minimapCtx.fillStyle = color;
            lastFill = color;
        }
    };

    _minimapStaticTilesDrain();
    // Draw base minimap immediately so dynamic overlays (fog/units/alerts) stay visible on top.
    minimapCtx.drawImage(_minimapStaticCanvas, 0, 0);

    // Unknown areas (and with history the explored ones, dimmed).
    if (!fullVisibility && vis.length > 0) {
        const explored = teamVisibilityHistory && visibilityHistoryState ? visibilityHistoryState.explored : null;
        minimapCtx.drawImage(_minimapFogPicture(scale, vis, explored), 0, 0);
    }

    // At army scale, compose directly into minimap pixels. Overlapping units
    // no longer issue hundreds of thousands of Canvas draw commands.
    if (workerPic) {
        _minimapPaintWorkerPicture(workerPic);
        minimapCtx.drawImage(_minimapUnitCanvas, 0, 0);
    } else if (slicedF) {
        // (Painted a slice a frame, above: its last whole picture.)
        if (_minimapUnitPaint.painted) minimapCtx.drawImage(_minimapUnitCanvas, 0, 0);
    } else if (units.length > 5000) {
        if (!_minimapUnitCanvas) {
            _minimapUnitCanvas = document.createElement('canvas');
            _minimapUnitCanvas.width = _minimapUnitCanvas.height = MINIMAP_SIZE;
        }
        if (!_minimapUnitPixels) _minimapUnitPixels = _minimapUnitCanvas.getContext('2d').createImageData(MINIMAP_SIZE, MINIMAP_SIZE);
        const pixels = _minimapUnitPixels.data, colors = new Map();
        pixels.fill(0);
        // (The live units, Team + history too: units are not remembered.)
        const F = _isLiveUnitList(units) && typeof simClientCurrentUnitVis === 'function' ? simClientCurrentUnitVis() : null;
        if (F) {
            const palette = new Uint8Array(9 * 4);
            for (let owner = -1; owner < 8; owner++) {
                const c = _parseHexColor(get3DRenderOwnerColor(owner)), o = (owner + 1) * 4;
                palette[o] = c.r; palette[o + 1] = c.g; palette[o + 2] = c.b; palette[o + 3] = 255;
            }
            paintMinimapUnitColumns(F, new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.byteLength / 4),
                MINIMAP_SIZE, TILE, scale, fullVisibility, vis, new Uint32Array(palette.buffer));
        } else for (let i = 0; i < units.length; i++) {
            const u = units[i];
            if (u.dead) continue;
            const ux = u.x, uy = u.y, owner = u.owner;
            const ghost = u._historyGhost;
            const gx = Math.floor(ux / TILE), gy = Math.floor(uy / TILE);
            if (!fullVisibility && (!vis[gy] || vis[gy][gx] === 0) && !ghost) continue;
            const x = Math.floor(ux / TILE * scale), y = Math.floor(uy / TILE * scale);
            if (x < 0 || y < 0 || x >= MINIMAP_SIZE || y >= MINIMAP_SIZE) continue;
            let color = colors.get(owner);
            if (!color) { color = _parseHexColor(get3DRenderOwnerColor(owner)); colors.set(owner, color); }
            const o = (y * MINIMAP_SIZE + x) * 4;
            pixels[o] = color.r; pixels[o + 1] = color.g; pixels[o + 2] = color.b; pixels[o + 3] = ghost ? 59 : 255;
        }
        _minimapUnitCanvas.getContext('2d').putImageData(_minimapUnitPixels, 0, 0);
        minimapCtx.drawImage(_minimapUnitCanvas, 0, 0);
    } else for (let u of units) {
        if (u.dead) continue;
        let cgy = Math.floor(u.y / TILE), cgx = Math.floor(u.x / TILE);
        if (!fullVisibility && (!vis[cgy] || vis[cgy][cgx] === 0) && !u._historyGhost) continue;
        minimapCtx.globalAlpha = u._historyGhost ? .23 : 1;
        setMinimapFill(get3DRenderOwnerColor(u.owner));
        let ux = (u.x / TILE) * scale, uy = (u.y / TILE) * scale;
        minimapCtx.fillRect(ux, uy, 2, 2);
    }

    minimapCtx.globalAlpha = 1;
    }
    // Camera/alerts update every frame without rescanning units or fog.
    minimapCtx.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
    minimapCtx.drawImage(_minimapContentCanvas, 0, 0);
    if (modeState !== null) modeMinimapDraw(minimapCtx, scale);
    // Damage alerts (minimap only)
    drawMinimapAlerts(minimapCtx, scale);

    // Camera viewport: exact ground-frustum footprint in 3D, rectangle in 2D.
    minimapCtx.strokeStyle = '#fff'; minimapCtx.lineWidth = 1;
    let drew3DFrustum = false;
    if (
        renderDimensionMode === '3d' &&
        renderer3dInstance &&
        typeof renderer3dInstance.getGroundFrustumPolygon === 'function'
    ) {
        let footprint = renderer3dInstance.getGroundFrustumPolygon(get3DProjectionSnapshot(), true);
        if (footprint && footprint.length >= 3) {
            minimapCtx.beginPath();
            minimapCtx.moveTo(footprint[0].x * scale, footprint[0].y * scale);
            for (let i = 1; i < footprint.length; i++) {
                minimapCtx.lineTo(footprint[i].x * scale, footprint[i].y * scale);
            }
            minimapCtx.closePath();
            minimapCtx.stroke();
            drew3DFrustum = true;
        }
    }
    if (!drew3DFrustum) {
        let vw = viewW / camera.zoom, vh = viewH / camera.zoom;
        minimapCtx.strokeRect(camera.x / TILE * scale, camera.y / TILE * scale, vw / TILE * scale, vh / TILE * scale);
    }
}

function isTileVisible(gx, gy) {
    return fullVisibility || (visibilityGrid[gy] && visibilityGrid[gy][gx] > 0);
}

function createEmptyVisibilityGrid() {
    let vis = new Array(GRID_H);
    for (let y = 0; y < GRID_H; y++) vis[y] = new Float32Array(GRID_W);
    return vis;
}

let visibilityIncludedTilesScratch; perMatch(() => { visibilityIncludedTilesScratch = []; });
let visibilityStampScratch = [];
let visibilityRowSpanMinScratch, visibilityRowSpanMaxScratch; perMatch(() => { visibilityRowSpanMinScratch = new Int32Array(0); visibilityRowSpanMaxScratch = new Int32Array(0); });
function _getVisibilityFloorItemCandidates() {
    return getCellItemsRowMajor();
}

// sources/sourceLength: the player's sources as (world x, world y, range)
// triples, in enumeration order (see _buildVisibilitySourceLists); without
// them the world is scanned for the player's sources.
function computeVisibilityGridForPlayer(playerId, vis, sources = null, sourceLength = 0) {
    for (let y = 0; y < GRID_H; y++) vis[y].fill(0);

    let areaRangeBySourceArea = new Map();
    // let shouldLog = isMultiplayer && !isHost && (gameTime % 60 === 0);
    // let shouldLog = isMultiplayer && (gameTime % 60 === 0);
    // Scratch only: never retained by a player grid or used outside this call.
    let includedTiles = visibilityIncludedTilesScratch;
    if (includedTiles.length !== GRID_H || (GRID_H > 0 && includedTiles[0].length !== GRID_W)) {
        includedTiles = Array.from({ length: GRID_H }, () => new Uint8Array(GRID_W));
        visibilityIncludedTilesScratch = includedTiles;
    } else {
        for (let y = 0; y < GRID_H; y++) includedTiles[y].fill(0);
    }
    let stampSource = (gx, gy, rangeTiles) => {
        let x = Math.floor(Number(gx));
        let y = Math.floor(Number(gy));
        let range = Math.max(0, Number(rangeTiles) || 0);
        if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H || !(range > 0)) return;
        if (range > vis[y][x]) vis[y][x] = range;
    };
    let includeFallbackCircleAroundSource = (gx, gy, rangeTiles) => {
        let cx = Math.floor(Number(gx));
        let cy = Math.floor(Number(gy));
        let r = Math.max(0, Math.ceil(Number(rangeTiles) || 0));
        if (cx < 0 || cx >= GRID_W || cy < 0 || cy >= GRID_H || !(r > 0)) return;
        let minY = Math.max(0, cy - r);
        let maxY = Math.min(GRID_H - 1, cy + r);
        let minX = Math.max(0, cx - r);
        let maxX = Math.min(GRID_W - 1, cx + r);
        let r2 = r * r;
        for (let y = minY; y <= maxY; y++) {
            let dy = y - cy;
            let row = includedTiles[y];
            for (let x = minX; x <= maxX; x++) {
                let dx = x - cx;
                if ((dx * dx + dy * dy) <= r2) row[x] = 1;
            }
        }
    };
    let hasSource = false;
    // Stamped tiles (source tile and range): only tiles within a stamp's
    // range of it can end up lit, which bounds the sweeps below.
    let stamps = visibilityStampScratch, stampCount = 0;
    let addWorldVisibilitySource = (wx, wy, rangeArea) => {
        hasSource = true;
        let x = Number(wx);
        let y = Number(wy);
        // (Whole area steps, 0 its own area; NaN: no vision.)
        if (!(Number(rangeArea) >= 0)) return;
        let range = areaSteps(rangeArea);
        let areaId = getAreaIdAtWorld(x, y);
        let rangeTiles = areaStepsVisionTiles(range);
        addVisibilitySourceAreas(areaRangeBySourceArea, x, y, range, vis);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        stamps[stampCount++] = Math.floor(x / TILE);
        stamps[stampCount++] = Math.floor(y / TILE);
        stamps[stampCount++] = rangeTiles;
        stampSource(x / TILE, y / TILE, rangeTiles);
        if (areaId < 0) {
            includeFallbackCircleAroundSource(x / TILE, y / TILE, rangeTiles);
        }
    };

    let shouldRevealForPlayer = (owner, watched, watchedByTeam) => {
        let ownerId = Math.floor(Number(owner));
        let targetId = Math.floor(Number(playerId));
        return ownerId === targetId || ((Number(watched) || 0) > 0 && Math.floor(Number(watchedByTeam)) === targetId);
    };

    if (sources) for (let i = 0; i < sourceLength; i += 3) addWorldVisibilitySource(sources[i], sources[i + 1], sources[i + 2]);
    else for (let u of units) {
        if (!u || u.dead) continue;
        if (!shouldRevealForPlayer(u.owner, u.watched || 0, u.watchedByTeam)) continue;
        let visionArea = getEntityEffectiveVisibilityRangeArea(u);
        addWorldVisibilitySource(u.x, u.y, visionArea);
    }
    if (!sources) {
    for (let t of towers) {
        if (!t || !(t.energy > 0) || t.underConstruction) continue;
        if (!shouldRevealForPlayer(t.owner, t.watched || 0, t.watchedByTeam)) continue;
        addWorldVisibilitySource(t.x, t.y, getEntityEffectiveVisibilityRangeArea(t));
    }
    for (let b of barracks) {
        if (!b || !(b.energy > 0) || b.underConstruction) continue;
        if (!shouldRevealForPlayer(b.owner, b.watched || 0, b.watchedByTeam)) continue;
        addWorldVisibilitySource(b.x, b.y, getEntityEffectiveVisibilityRangeArea(b));
    }
    for (let s of collectorSpawners) {
        if (!s || !(s.energy > 0) || s.underConstruction) continue;
        if (!shouldRevealForPlayer(s.owner, s.watched || 0, s.watchedByTeam)) continue;
        addWorldVisibilitySource(s.x, s.y, getEntityEffectiveVisibilityRangeArea(s));
    }
    const revealFloorItem = (cell, x, y) => {
        if (!cell || !renderCellItem(cell) || !(renderCellItem(cell).energy > 0) || renderCellItem(cell).underConstruction) return;
        if (!shouldRevealForPlayer(renderCellItemOwner(cell), renderCellItem(cell).watched || 0, renderCellItem(cell).watchedByTeam)) return;
        addWorldVisibilitySource(x * TILE + TILE * 0.5, y * TILE + TILE * 0.5, getEntityEffectiveVisibilityRangeArea(renderCellItem(cell)));
    };
    if (typeof _activeTileEntities !== 'undefined') {
        // The live tile index includes floor items; avoid a world scan for
        // every player's visibility. Source stamping is an order-independent max.
        // Most indexed entities are resource mines, which are never cell items;
        // keep the floor-item subset per index version rather than per player.
        for (let item of _getVisibilityFloorItemCandidates()) {
            let cell = grid[item.gy] && grid[item.gy][item.gx];
            if (cell && renderCellItem(cell) === item) revealFloorItem(cell, item.gx, item.gy);
        }
    } else {
        for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) revealFloorItem(grid[y][x], x, y);
    }
    }

    // Players without sources (empty slots, eliminated teams) see nothing;
    // the grid is already cleared, so skip the union and both sweeps.
    if (!hasSource) return;

    // The range caches contain whole areas. Union area ids first so hundreds
    // of overlapping sources do not repeatedly walk the same tile arrays.
    let includedAreas = new Set();
    for (let [areaId, rangeArea] of areaRangeBySourceArea) {
        let areaIds = getAreaIdsWithinDistance(areaId, Math.floor(Math.max(0, Number(rangeArea) || 0)));
        for (let targetAreaId of areaIds) {
            if (includedAreas.has(targetAreaId)) continue;
            includedAreas.add(targetAreaId);
            let cells = gridCellsByArea[targetAreaId] || [];
            for (let cell of cells) {
                includedTiles[Math.floor(cell / GRID_W)][cell % GRID_W] = 1;
            }
        }
    }

    // Values fall by one per tile away from a stamp (the source tile, or a
    // border tile of its +-0.3 window, with the same range), so a tile more
    // than ceil(range) + 1 tiles from every source stays 0. Sweep only each
    // row's [min, max] span of such tiles; every other tile is already 0,
    // like non-included tiles, which the sweeps also clear inside the spans.
    // Tiles outside the spans read as 0 in both passes, as after full sweeps.
    let spanMin = visibilityRowSpanMinScratch, spanMax = visibilityRowSpanMaxScratch;
    if (spanMin.length !== GRID_H) {
        spanMin = visibilityRowSpanMinScratch = new Int32Array(GRID_H).fill(GRID_W);
        spanMax = visibilityRowSpanMaxScratch = new Int32Array(GRID_H).fill(-1);
    }
    let spanY0 = GRID_H, spanY1 = -1;
    for (let i = 0; i < stampCount; i += 3) {
        let reach = Math.ceil(stamps[i + 2]) + 1;
        let x0 = Math.max(0, stamps[i] - reach), x1 = Math.min(GRID_W - 1, stamps[i] + reach);
        let y0 = Math.max(0, stamps[i + 1] - reach), y1 = Math.min(GRID_H - 1, stamps[i + 1] + reach);
        if (x0 > x1 || y0 > y1) continue;
        if (y0 < spanY0) spanY0 = y0;
        if (y1 > spanY1) spanY1 = y1;
        for (let y = y0; y <= y1; y++) {
            if (x0 < spanMin[y]) spanMin[y] = x0;
            if (x1 > spanMax[y]) spanMax[y] = x1;
        }
    }
    let lastX = GRID_W - 1;
    // Forward pass: left, up-left, up and up-right neighbours (-1 per tile).
    for (let y = spanY0; y <= spanY1; y++) {
        if (spanMax[y] < 0) continue;
        let row = vis[y], includedRow = includedTiles[y];
        let hasPrev = y > 0;
        let prevRow = hasPrev ? vis[y - 1] : null, prevIncluded = hasPrev ? includedTiles[y - 1] : null;
        for (let x = spanMin[y], end = spanMax[y]; x <= end; x++) {
            if (!includedRow[x]) {
                row[x] = 0;
                continue;
            }
            let v = row[x];
            if (x > 0 && includedRow[x - 1]) { let n = row[x - 1] - 1; if (n > v) v = n; }
            if (hasPrev) {
                if (prevIncluded[x]) { let n = prevRow[x] - 1; if (n > v) v = n; }
                if (x > 0 && prevIncluded[x - 1]) { let n = prevRow[x - 1] - 1; if (n > v) v = n; }
                if (x < lastX && prevIncluded[x + 1]) { let n = prevRow[x + 1] - 1; if (n > v) v = n; }
            }
            row[x] = v;
        }
    }
    // Backward pass: right, down, down-right and down-left neighbours.
    for (let y = spanY1; y >= spanY0; y--) {
        if (spanMax[y] < 0) continue;
        let row = vis[y], includedRow = includedTiles[y];
        let hasNext = y < GRID_H - 1;
        let nextRow = hasNext ? vis[y + 1] : null, nextIncluded = hasNext ? includedTiles[y + 1] : null;
        for (let x = spanMax[y], start = spanMin[y]; x >= start; x--) {
            if (!includedRow[x]) {
                row[x] = 0;
                continue;
            }
            let v = row[x];
            if (x < lastX && includedRow[x + 1]) { let n = row[x + 1] - 1; if (n > v) v = n; }
            if (hasNext) {
                if (nextIncluded[x]) { let n = nextRow[x] - 1; if (n > v) v = n; }
                if (x < lastX && nextIncluded[x + 1]) { let n = nextRow[x + 1] - 1; if (n > v) v = n; }
                if (x > 0 && nextIncluded[x - 1]) { let n = nextRow[x - 1] - 1; if (n > v) v = n; }
            }
            row[x] = v;
        }
        spanMin[y] = GRID_W;
        spanMax[y] = -1;
    }
}

function getVisibilityGridForPlayer(playerId) {
    return getRawVisibilityGridForPlayer(playerId);
}

function getRawVisibilityGridForPlayer(playerId) {
    let pid = Math.floor(Number(playerId));
    if (!Number.isFinite(pid) || pid < 0) pid = localPlayerId;
    // Where the simulation runs, the grid follows the coverage (no rebuild).
    if (_visCoverReady() && pid < _visCover.players) {
        let rows = _visCoverRows(pid);
        visibilityGridRawByPlayerCache.set(pid, rows);
        return rows;
    }

    visibilityCacheTick = gameTime;
    let cachedRaw = visibilityGridRawByPlayerCache.get(pid);
    let stamp = visibilityGridStampByPlayer.get(pid);
    if (cachedRaw && stamp !== undefined && (stamp === gameTime
        || (gameTime > stamp && gameTime - stamp < VISIBILITY_TICK_INTERVAL && !simStepCrosses(pid, VISIBILITY_TICK_INTERVAL)))) return cachedRaw;
    visibilityGridStampByPlayer.set(pid, gameTime);
    let pool = visibilityGridPoolByPlayer.get(pid);
    if (!pool) visibilityGridPoolByPlayer.set(pid, pool = { grids: [null, null], next: 0, last: null, signature: null, signatureLength: -1,
        areaGrid: null, areaCells: null, misses: 0, skipUntil: -1 });
    // The grid is a pure function of the sources' tile windows and ranges
    // (and the area layout). Idle teams keep identical sources for many
    // ticks: reuse their last grid instead of recomputing it. A team whose
    // sources keep changing skips the comparison for a while.
    let now = typeof gameTime === 'number' ? gameTime : 0;
    // Every player's sources, collected in one pass (updateAllPlayerVisibility).
    let src = null, srcLength = 0;
    if (_visibilitySourceLists === true) _visibilitySourceLists = _buildVisibilitySourceLists();
    if (_visibilitySourceLists) { src = _visibilitySourceLists.lists[pid] || _EMPTY_VISIBILITY_SOURCES; srcLength = _visibilitySourceLists.lengths[pid] || 0; }
    let compare = !(pool.skipUntil > now && pool.skipUntil - now <= VISIBILITY_SIGNATURE_BACKOFF_TICKS);
    let signature = _visibilitySourceSignatureScratch, signatureLength = -1;
    if (compare) {
        if (pool.skipUntil >= 0) { pool.skipUntil = -1; pool.misses = 0; }
        signatureLength = _collectVisibilitySourceSignature(pid, signature, src, srcLength);
        signature = _visibilitySourceSignatureScratch; // may have grown
        let last = pool.last;
        if (last && last.length === GRID_H && (GRID_H === 0 || last[0].length === GRID_W)
            && pool.areaGrid === areaIdGrid && pool.areaCells === gridCellsByArea
            && pool.signatureLength === signatureLength && _visibilitySignaturesEqual(pool.signature, signature, signatureLength)) {
            pool.misses = 0;
            visibilityGridRawByPlayerCache.set(pid, last);
            return last;
        }
        if (++pool.misses >= 2) pool.skipUntil = now + VISIBILITY_SIGNATURE_BACKOFF_TICKS;
    }
    // Alternate two grids per player instead of allocating rows each time;
    // the computation clears the grid, and a grid handed out last tick (e.g.
    // the render grid) stays intact.
    let k = pool.next;
    let rawVis = _visibilityPoolGrid(pool, k, pid);
    pool.next ^= 1;
    // In updateAllPlayerVisibility: computed there, with the other players'
    // grids due this tick, in parallel (sim_parallel.js).
    if (_visibilityJobs && src) _visibilityJobs.push(pid, k);
    else {
        computeVisibilityGridForPlayer(pid, rawVis, src, srcLength);
        // Page queries without a worker-supplied grid, including other teams.
        if (typeof _mapAreas !== 'undefined' && _mapAreas)
            _mapKernel('k_vis_void', [_mapAreas.off, _mapAreas.tiles, cellType, rawVis._flat],
                [_mapAreas.count, 0, TYPE_VOID, VISIBILITY_LIGHT_NORMALIZATION_RANGE]);
    }
    if (compare) {
        if (!pool.signature || pool.signature.length < signatureLength) pool.signature = new Float64Array(Math.max(64, signature.length));
        pool.signature.set(signature.subarray(0, signatureLength));
    }
    // Without a comparison the stored signature no longer describes the grid.
    pool.signatureLength = compare ? signatureLength : -1;
    pool.areaGrid = areaIdGrid;
    pool.areaCells = gridCellsByArea;
    pool.last = rawVis;
    visibilityGridRawByPlayerCache.set(pid, rawVis);
    return rawVis;
}

// A player's grid k (of two): rows over one flat Float32Array (in shared
// memory for the parallel jobs, named vis.g.<player>.<k>).
function _visibilityPoolGrid(pool, k, pid) {
    let rows = pool.grids[k];
    const map = typeof _mapAreas !== 'undefined' && _mapAreas ? cellType : null;
    if (rows && rows._map === map && rows.length === GRID_H && (GRID_H === 0 || rows[0].length === GRID_W)) return rows;
    let flat = map ? _mapArray(Float32Array, GRID_W * GRID_H) : new Float32Array(GRID_W * GRID_H);
    rows = new Array(GRID_H);
    rows._map = map;
    for (let y = 0; y < GRID_H; y++) rows[y] = flat.subarray(y * GRID_W, (y + 1) * GRID_W);
    rows._flat = flat;
    pool.grids[k] = rows;
    if (typeof simParallelBind === 'function') simParallelBind('vis.g.' + pid + '.' + k, flat);
    return rows;
}

// Grids due in this updateAllPlayerVisibility call: (player, grid) pairs.
let _visibilityJobs; perMatch(() => { _visibilityJobs = null; });
// The area layout as the visibility kernel reads it (rebuilt when it changes).
let _visibilityKernelAreaKey; perMatch(() => { _visibilityKernelAreaKey = null; });
function _visibilityKernelAreas() {
    let key = _visibilityKernelAreaKey;
    if (key && key.grid === areaIdGrid && key.cells === gridCellsByArea && key.nb === areaNeighborIds && key.byId === _areaById
        && key.w === GRID_W && key.h === GRID_H) return key.count;
    let W = GRID_W, H = GRID_H;
    let count = Math.max(_areaById.length, gridCellsByArea.length, areaNeighborIds.length);
    // (The tiles' areas: map.js cellArea itself; each area's tiles in tile
    // order by the kernel, tch.rs k_area_cells.)
    if (!simHeapHas(cellArea) && typeof cellColumnsRehome === 'function') cellColumnsRehome();
    let areaGrid = cellArea;
    const { nbOff, nb, off: cellOff, tiles: cells, exists } = _mapAreas;
    for (let [name, arr] of [['vis.areaGrid', areaGrid], ['vis.nbOff', nbOff], ['vis.nb', nb], ['vis.cellOff', cellOff], ['vis.cells', cells], ['vis.areaExists', exists]]) simParallelBind(name, arr);
    _visibilityKernelAreaKey = { grid: areaIdGrid, cells: gridCellsByArea, nb: areaNeighborIds, byId: _areaById, w: W, h: H, count };
    return count;
}
let _visibilityKernelSrc, _visibilityKernelSrcOff, _visibilityKernelJobs, _visibilityKernelWork; perMatch(() => { _visibilityKernelSrc = null; _visibilityKernelSrcOff = null; _visibilityKernelJobs = null; _visibilityKernelWork = null; });
// Runs the queued grids (the visibility kernel, sim_parallel.js).
function _runVisibilityJobs(jobs) {
    let lists = _visibilitySourceLists;
    let count = _visibilityKernelAreas();
    // Every player's sources, one array; (offset, count) per player.
    let maxPid = 0, total = 0;
    for (let pid = 0; pid < lists.lengths.length; pid++) { if (lists.lengths[pid]) { maxPid = pid; total += lists.lengths[pid]; } }
    for (let j = 0; j < jobs.length; j += 2) maxPid = Math.max(maxPid, jobs[j]);
    if (!_visibilityKernelSrc || _visibilityKernelSrc.length < total) { _visibilityKernelSrc = simSharedArray(Float32Array, simReserveCap(total, 3072)); simParallelBind('vis.src', _visibilityKernelSrc); }
    if (!_visibilityKernelSrcOff || _visibilityKernelSrcOff.length < (maxPid + 1) * 2) { _visibilityKernelSrcOff = simSharedArray(Int32Array, Math.max(64, (maxPid + 1) * 4)); simParallelBind('vis.srcOff', _visibilityKernelSrcOff); }
    if (!_visibilityKernelJobs || _visibilityKernelJobs.length < jobs.length) { _visibilityKernelJobs = simSharedArray(Int32Array, Math.max(64, jobs.length * 2)); simParallelBind('vis.jobs', _visibilityKernelJobs); }
    let src = _visibilityKernelSrc, off = _visibilityKernelSrcOff, at = 0;
    off.fill(0);
    for (let pid = 0; pid <= maxPid; pid++) {
        let n = lists.lengths[pid] || 0;
        off[pid * 2] = at / 3; off[pid * 2 + 1] = n / 3;
        if (n) { src.set(lists.lists[pid].subarray(0, n), at); at += n; }
    }
    _visibilityKernelJobs.set(jobs);
    _simParams[0] = GRID_W; _simParams[1] = GRID_H; _simParams[2] = TILE; _simParams[3] = AREA_UNIT_TILE_EQUIVALENT; _simParams[4] = count;
    // (The kernel's work: the thread's scratch, or for a big map, its own.)
    const need = Math.ceil(GRID_W * GRID_H / 4) + 2 * GRID_H + 5 * count + 8, nj = jobs.length / 2;
    _simParams[5] = 0;
    if (typeof _simWasmScratchWords === 'number' && need + 4 > _simWasmScratchWords) {
        if (!_visibilityKernelWork || _visibilityKernelWork.length < need * nj) { _visibilityKernelWork = simHeapArrayAuto(Int32Array, need * nj, false); simParallelBind('vis.wk', _visibilityKernelWork); }
        _simParams[5] = need;
    }
    simParallelRun(SIM_KERNEL_VISIBILITY, jobs.length / 2);
}

const VISIBILITY_SIGNATURE_BACKOFF_TICKS = 8;
let _visibilitySourceSignatureScratch; perMatch(() => { _visibilitySourceSignatureScratch = new Float32Array(1024); });

function _visibilitySignaturesEqual(a, b, length) {
    if (!a) return false;
    for (let i = 0; i < length; i++) if (a[i] !== b[i]) return false;
    return true;
}

// Everything computeVisibilityGridForPlayer reads from one source, in its
// enumeration order: the tiles under the source and its +-0.3 tile window
// (area stamping), and its range. Three numbers per source.
function _collectVisibilitySourceSignature(playerId, out, sources = null, sourceLength = 0) {
    let length = 0;
    if (sources) {
        if (sourceLength > out.length) out = _visibilitySourceSignatureScratch = new Float32Array(Math.max(sourceLength, out.length * 2));
        for (let i = 0; i < sourceLength; i += 3) {
            let fx = sources[i] / TILE, fy = sources[i + 1] / TILE;
            let bx = Math.floor(fx), by = Math.floor(fy);
            out[i] = bx * 4 + (bx - Math.floor(fx - .3)) * 2 + (Math.floor(fx + .3) - bx);
            out[i + 1] = by * 4 + (by - Math.floor(fy - .3)) * 2 + (Math.floor(fy + .3) - by);
            out[i + 2] = Math.max(0, Number(sources[i + 2]) || 0);
        }
        return sourceLength;
    }
    let target = Math.floor(Number(playerId));
    // Same test as computeVisibilityGridForPlayer's shouldRevealForPlayer;
    // the common integer-owner case is decided without coercion.
    let reveals = (e, owner) => owner === target
        ? true
        : (((Number(e.watched) || 0) > 0 && Math.floor(Number(e.watchedByTeam)) === target)
            || (owner !== (owner | 0) && Math.floor(Number(owner)) === target));
    let push = (wx, wy, rangeArea) => {
        if (length + 3 > out.length) {
            let grown = new Float32Array(out.length * 2);
            grown.set(out);
            out = _visibilitySourceSignatureScratch = grown;
        }
        let fx = Number(wx) / TILE, fy = Number(wy) / TILE;
        let bx = Math.floor(fx), by = Math.floor(fy);
        out[length] = bx * 4 + (bx - Math.floor(fx - .3)) * 2 + (Math.floor(fx + .3) - bx);
        out[length + 1] = by * 4 + (by - Math.floor(fy - .3)) * 2 + (Math.floor(fy + .3) - by);
        out[length + 2] = Math.max(0, Number(rangeArea) || 0);
        length += 3;
    };
    for (let u of units) {
        if (!u || u.dead) continue;
        if (u.owner !== target && !(u.watched > 0) && u.owner === (u.owner | 0)) continue;
        if (reveals(u, u.owner)) push(u.x, u.y, getEntityEffectiveVisibilityRangeArea(u));
    }
    for (let list of [towers, barracks, collectorSpawners]) for (let b of list) {
        if (!b || !(b.energy > 0) || b.underConstruction || !reveals(b, b.owner)) continue;
        push(b.x, b.y, getEntityEffectiveVisibilityRangeArea(b));
    }
    for (let item of _getVisibilityFloorItemCandidates()) {
        let cell = grid[item.gy] && grid[item.gy][item.gx];
        if (!cell || renderCellItem(cell) !== item || !(item.energy > 0) || item.underConstruction || !reveals(item, renderCellItemOwner(cell))) continue;
        push(item.gx * TILE + TILE * 0.5, item.gy * TILE + TILE * 0.5, getEntityEffectiveVisibilityRangeArea(item));
    }
    return length;
}

// Every player's visibility sources in one pass over the world (instead of
// a pass per player): per player id, (world x, world y, range) triples in
// the enumeration order of computeVisibilityGridForPlayer. An entity reveals
// to its owner and, while watched, to the watching team.
const _EMPTY_VISIBILITY_SOURCES = new Float64Array(0);
// null, true (to be built on first use) or the built lists.
let _visibilitySourceLists; perMatch(() => { _visibilitySourceLists = null; });
let _visibilitySourceStore; perMatch(() => { _visibilitySourceStore = { lists: [], lengths: [] }; });
function _buildVisibilitySourceLists() {
    let S = _visibilitySourceStore, lists = S.lists, lengths = S.lengths;
    for (let i = 0; i < lengths.length; i++) lengths[i] = 0;
    const pushTo = (pid, wx, wy, range) => {
        let list = lists[pid], n = lengths[pid] || 0;
        if (!list || n + 3 > list.length) {
            let grown = new Float32Array(Math.max(96, list ? list.length * 2 : 0));
            if (list) grown.set(list.subarray(0, n));
            lists[pid] = list = grown;
        }
        list[n] = wx; list[n + 1] = wy; list[n + 2] = range;
        lengths[pid] = n + 3;
    };
    const add = (owner, e, wx, wy) => {
        let p1 = Math.floor(Number(owner));
        let p2 = (Number(e.watched) || 0) > 0 ? Math.floor(Number(e.watchedByTeam)) : -1;
        let ok1 = p1 >= 0 && p1 < 4096, ok2 = p2 >= 0 && p2 < 4096 && p2 !== p1;
        if (!ok1 && !ok2) return;
        let range = getEntityEffectiveVisibilityRangeArea(e);
        if (ok1) pushTo(p1, wx, wy, range);
        if (ok2) pushTo(p2, wx, wy, range);
    };
    for (let u of units) if (u && !u.dead) add(u.owner, u, u.x, u.y);
    for (let list of [towers, barracks, collectorSpawners]) for (let b of list) {
        if (b && b.energy > 0 && !b.underConstruction) add(b.owner, b, b.x, b.y);
    }
    if (typeof _activeTileEntities !== 'undefined') {
        for (let item of _getVisibilityFloorItemCandidates()) {
            let cell = grid[item.gy] && grid[item.gy][item.gx];
            if (!cell || renderCellItem(cell) !== item || !(item.energy > 0) || item.underConstruction) continue;
            add(renderCellItemOwner(cell), item, item.gx * TILE + TILE * 0.5, item.gy * TILE + TILE * 0.5);
        }
    } else {
        for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
            let cell = grid[y][x], item = cell && renderCellItem(cell);
            if (!item || !(item.energy > 0) || item.underConstruction) continue;
            add(renderCellItemOwner(cell), item, x * TILE + TILE * 0.5, y * TILE + TILE * 0.5);
        }
    }
    return S;
}

// ============================================================
// GAMEPLAY VISIBILITY: AREA COVERAGE, KEPT INCREMENTALLY
// ============================================================
// A tile is visible to a player when its area is within range (area steps)
// of an area under the +-0.3 tile window of one of the player's sources.
// Per player and area: how many entries cover it. Buildings keep theirs
// incrementally ((source area, steps) entries, registered when they finish
// or go; a range change is picked up by a staggered sweep). Units' cover is
// recomputed once a tick from where they stand (_visCoverUnits: the
// helpers mark each unit's window areas, then the steps spread over the
// area graph) and counts once per covered area; a unit's own parameters
// (range, player, watching team) are kept by hooks and the sweep, so moving
// costs nothing here. A query is one array read. Every peer runs the same
// hooks, sweeps and recomputes and resets together, so all keep the same
// coverage.
const VIS_COVER_MAX_STEPS = 63;
let _visCover; perMatch(() => { _visCover = {
    gen: 1, adm: null, areaCount: 0, players: 0,
    cover: [],         // [player] Int32Array(areaCount): covering entries
    coverFlat: null, coverStride: 0, // (cover's one array, areaCount a player)
    syncedTick: -1,
    visual: [],        // [player] rows kept in step with the cover, made on request
    // Units' part (_visCoverUnitsStep), for generation uGen, all shared
    // (SIM_KERNEL_VIS_SEED, SIM_KERNEL_VIS_SPREAD): seeds ([player * areas
    // + area] = stamp << 6 | steps), the areas seeded this stamp (ulist,
    // ucnt), the areas covered at the last run (uprev, uprevn; ust 1: counted
    // in the cover), the last run's change (uplus, uminus, udiff), scratch;
    // the snapshot (vtp, vtkey); uStage: 0 idle, 1 seeds posted, 2 the
    // spread posted; uTick: the tick of the last step.
    uGen: 0, useed: null, ulist: null, ucnt: null, ustamp: 0, urem: null, ust: null, uprev: null, uprevn: null,
    uplus: null, uminus: null, udiff: null, ubufA: null, ubufB: null, ubufC: null, ucur: null, uaok: null,
    vtp: null, vtkey: null, uStage: 0, uTick: -1,
}; });

function resetVisibilityCoverage() {
    _visCover.adm = null;
    _visCover.syncedTick = -1;
}

function _visCoverEnsure() {
    let C = _visCover, n = Math.max(1, players.length), A = areaNeighborIds.length;
    if (C.adm === areaNeighborIds && C.areaCount === A && C.players === n) return;
    // Entities registered under an older generation count as unregistered.
    C.gen++;
    C.adm = areaNeighborIds; C.areaCount = A; C.players = n;
    // (Shared: the combat scan reads it on the helpers. One array, player by
    // player (coverFlat, A per player, in the wasm heap: the Rust kernels
    // read it), cover[p] its parts; bound as vis.coverf with vis.cover.)
    if (typeof simHeapFree === 'function') simHeapFree(C.coverFlat);
    const flatA = Math.max(1, A);
    C.coverFlat = typeof simHeapArray === 'function' ? simHeapArray(Int32Array, n * flatA) : new Int32Array(n * flatA);
    C.cover = Array.from({ length: n }, (_, p) => C.coverFlat.subarray(p * flatA, p * flatA + flatA));
    if (typeof simHeapFree === 'function') simHeapFree(C.visibleFlat);
    C.visibleFlat = simHeapArray(Uint8Array, n * flatA);
    C.visible = Array.from({ length: n }, (_, p) => C.visibleFlat.subarray(p * flatA, p * flatA + flatA));
    if (A) simRustDirect('k_vis_void', [_mapAreas.off, _mapAreas.tiles, cellType, C.coverFlat, C.visibleFlat], [A, n, TYPE_VOID]);
    C.coverStride = flatA;
    C.visual = [];
    C.syncedTick = -1;
}


// Sources change the cover only through its runs (the units' and the
// buildings' sight from the columns and the structure table: kernels):
// these hooks of the JavaScript that registered them are no-ops now.
function visCoverHoldBegin() {}
function visCoverHoldEnd() {}
function visCoverHoldReset() {}
function visCoverOnBuildingChanged() {}

// Per tick: the cover's run (units and buildings, kernels; at once after a
// reset, every peer resets on the same tick: clearGameplayVisibilityCache).
function syncVisibilityCoverage() {
    _visCoverEnsure();
    const C = _visCover, full = C.syncedTick < 0;
    C.syncedTick = gameTime;
    if (full) _visCoverUnitsNow();
    _visCoverUnitsStep();
}

// The units' cover, from where every unit stood at a tick: the areas under
// each live, indexed unit's +-0.3 tile window (as getSourceAreaListIdAtWorld)
// get its steps, the most per player and area; then per player the steps
// spread over the area graph, one less per neighbour (an area within
// `steps` of a seed: the rings of _visCoverApplyRing). Each area covered
// counts once in the cover, so a change from last time is one count.
// A tier at 5 per second on the helpers (lane SIM_LANE_T5), every
// VIS_COVER_UNITS_TICKS ticks from phase VIS_COVER_UNITS_PHASE: at phase 0
// the last run's change is counted in the cover (the commit), the units are
// taken (SIM_KERNEL_VIS_SNAP, in parallel) and their seeds posted
// (SIM_KERNEL_VIS_SEED); at phase 2 the spread (SIM_KERNEL_VIS_SPREAD, a job
// per player). So sight follows where units stood up to two periods ago.
// Its inputs are the snapshot and the area layout of its start (the grid
// and graph arrays of a layout are never changed, a new layout gets new
// ones), its outputs counted at fixed ticks: every peer the same.
// (Base tick % 4 === 0: a tick of its own among the tier steps, see
// data_static.js "The tier steps' ticks".)
const VIS_COVER_UNITS_TICKS = 4, VIS_COVER_UNITS_PHASE = 0;
const VIS_COVER_UNITS_LANE = typeof SIM_LANE_T5 === 'number' ? SIM_LANE_T5 : 3;
function _visCoverUnitsStep() {
    const C = _visCover;
    if (C.uTick === gameTime) return;
    C.uTick = gameTime;
    // (The phases of the step's base ticks in their order: the cycle's.)
    const T = VIS_COVER_UNITS_TICKS;
    // (The buildings' share a quarter of the map a tick, the next run's:
    // phases 1, 2, 3 the first three, phase 0 the last, then the post.)
    for (const p of simStepPhases(T)) {
        const ph = (((p - VIS_COVER_UNITS_PHASE) % T) + T) % T;
        if (ph === 0) { _visCoverUnitsCommit(); _visCoverUnitsPost(); }
        else _visCoverStructQuarter(ph - 1);
    }
}
// After a reset: the whole run at once (the helpers help), counted now.
// (Every peer resets at the same point of a tick; its first query, which
// makes this, may come earlier or later on one than another, but no tick
// runs in between: the same units, the same result. The step of the tick
// is its own: _visCoverUnitsStep, once per tick.)
function _visCoverUnitsNow() {
    _visCoverUnitsDrop();
    // (The buildings' table made whole by the post: every peer from here on
    // the same quarters.)
    _visCover.sq = 0;
    _visCoverUnitsPost();
    _visCoverUnitsCommit();
}
// A run in progress is dropped (a reset: every peer at the same tick).
function _visCoverUnitsDrop() {
    simParallelBackgroundWait(VIS_COVER_UNITS_LANE);
    _visCover.uStage = 0;
}
// The tier's arrays for this generation (players and areas); a new
// generation starts with nothing counted.
function _visCoverUnitsAlloc() {
    const C = _visCover, A = C.areaCount, np = C.players, NA = Math.max(1, np * A);
    if (C.uGen === C.gen && C.useed && C.useed.length === NA) return;
    _visCoverUnitsDrop();
    // (The old generation's arrays given back (after the jobs in flight: simHeapFree), new ones made: each restore made
    // them again and let the old go nowhere. Not reused in place: zeroing them changed what lanes still reading them saw.)
    const take = (old, Type, n) => {
        if (old && typeof simHeapHas === 'function' && simHeapHas(old)) simHeapFree(old);
        return simSharedArray(Type, Math.max(1, n));
    };
    const I32 = (old, n) => take(old, Int32Array, n);
    C.useed = I32(C.useed, NA); C.ulist = I32(C.ulist, NA); C.ucnt = I32(C.ucnt, np);
    C.urem = take(C.urem, Int8Array, NA).fill(-1);
    C.ubufA = I32(C.ubufA, NA); C.ubufB = I32(C.ubufB, NA); C.ubufC = I32(C.ubufC, NA); C.ucur = I32(C.ucur, NA);
    C.ust = take(C.ust, Uint8Array, NA); C.uprev = I32(C.uprev, NA); C.uprevn = I32(C.uprevn, np);
    C.uplus = I32(C.uplus, NA); C.uminus = I32(C.uminus, NA); C.udiff = I32(C.udiff, 2 * np);
    C.uaok = take(C.uaok, Uint8Array, A);
    // (The buildings' steps per player and area, two halves: one made a
    // quarter of the map a tick while the chain reads the other; nothing of
    // it done for this generation yet.)
    C.sst = I32(C.sst, 2 * NA); C.sw = 0; C.sq = 0;
    for (const [name, arr] of [['vis.sst', C.sst], ['vis.useed', C.useed], ['vis.ulist', C.ulist], ['vis.ucnt', C.ucnt], ['vis.urem', C.urem],
        ['vis.ubufA', C.ubufA], ['vis.ubufB', C.ubufB], ['vis.ubufC', C.ubufC], ['vis.ucur', C.ucur], ['vis.ust', C.ust],
        ['vis.uprev', C.uprev], ['vis.uprevn', C.uprevn], ['vis.uplus', C.uplus], ['vis.uminus', C.uminus], ['vis.udiff', C.udiff], ['vt.aok', C.uaok]]) simParallelBind(name, arr);
    C.ustamp = 0; C.uGen = C.gen; C.uStage = 0;
}
// Buildings' sight (vis.rs k_vis_seed_structs, on the helpers): the
// structure table, its rows' watch and custom vision, the static stat
// tables, into the steps table's half being made (C.sw), a quarter q of the
// map's 256-tile blocks a tick (phases 1, 2, 3 and 0 of the cycle: the
// buildings as they were then, every peer the same). Each quarter once a
// half; the half cleared before its first.
function _visCoverStructQuarter(q) {
    _visCoverEnsure();
    _visCoverUnitsAlloc();
    const C = _visCover;
    if (C.sq & (1 << q)) return;
    const NA = Math.max(1, C.players * C.areaCount);
    // (A half's clear, ~4 MB at 8 teams x 120k areas: on the helpers, sim_parallel.js simParallelFillHeap.)
    if (C.sq === 0) { if (typeof simParallelFillHeap === 'function') simParallelFillHeap(C.sst, C.sw * NA, (C.sw + 1) * NA, 255); else C.sst.fill(-1, C.sw * NA, (C.sw + 1) * NA); }
    C.sq |= 1 << q;
    if (!_ST.code || typeof statTablesStatic !== 'function') return;
    // (Tables made before the heap was up: a page whose worker failed.)
    if (!simHeapHas(_ST.code)) structTablesRehome();
    const N = GRID_W * GRID_H, blocks = (N + 255) >> 8, b0 = Math.floor(blocks * q / 4), b1 = Math.floor(blocks * (q + 1) / 4);
    if (b1 <= b0) return;
    const S = statTablesStatic(), X = _adjPlayerStats(S), NT = _adjTypeKeys();
    _adjApplyClasses(_adjArr('adj.ctab', Int32Array, 9 * _ADJ_CTAB_COLS.length));
    for (const k of ['code', 'own', 'uc', 'val', 'brain', 'stab', 'rrow']) simParallelBind('st.' + k, _ST[k]);
    // (The area grid under its own name: the chain in flight reads vt.agrid.)
    simParallelBind('vs.agrid', _spatialAreaGridFlat());
    const P = _simParams;
    P[0] = b1; P[1] = 64; P[2] = N; P[3] = C.areaCount; P[4] = C.players; P[5] = 0; P[6] = S.nk; P[7] = S.L1; P[8] = S.R1; P[9] = NT; P[10] = MAX_THING_LEVEL;
    P[11] = b0; P[12] = C.sw;
    simParallelRun(SIM_KERNEL_VIS_SEED_STRUCTS, Math.ceil((b1 - b0) / 64));
}
function _visCoverUnitsPost() {
    const C = _visCover, S = typeof _simUnitState !== 'undefined' ? _simUnitState : null;
    _visCoverUnitsAlloc();
    simParallelBackgroundWait(VIS_COVER_UNITS_LANE);
    const n = S ? S.owners.length : 0, A = C.areaCount, np = C.players;
    // (The tick's tiles (with where in the tile: k.rs vis_tile_of) and sight
    // keys, snapshotted for the background seed: 8 bytes a unit.)
    if (!C.vtp || C.vtp.length < n) {
        const cap = simReserveCap(n);
        C.vtp = simSharedArray(Int32Array, cap); C.vtkey = simSharedArray(Int32Array, cap);
        simParallelBind('vt.p', C.vtp); simParallelBind('vt.key', C.vtkey);
    }
    if (n > 0) {
        const P = _simParams;
        if (typeof _effRowCols !== 'undefined' && _effRowCols && _effRowCols.rVsA) simParallelBind('eff.rVsA', _effRowCols.rVsA);
        P[0] = n; P[1] = 8192; P[2] = np; P[3] = SIM_SEP_ABSENT; P[4] = TILE; P[5] = GRID_W; P[6] = GRID_H;
        // (Empty slabs: their keys -1 only, k.rs k_vis_snap.)
        P[7] = typeof simUnitStateSlabsBind === 'function' ? simUnitStateSlabsBind() : 0;
        simParallelRun(SIM_KERNEL_VIS_SNAP, Math.ceil(n / 8192));
    }
    // The layout as of now (its arrays are its own: see above).
    simParallelBind('vt.agrid', _spatialAreaGridFlat());
    _simAreaCsr();
    simParallelBind('vt.aoff', _simParReg['area.off']); simParallelBind('vt.anb', _simParReg['area.nb']);
    // (Which areas are: made again with the areas only (_areaById is made
    // whole, never changed in place); every area each tick was ~0.7 ms on a
    // big map.)
    const aok = C.uaok;
    if (C.uaokFor !== _areaById || C.uaokArr !== aok || C.uaokA !== A) {
        for (let a = 0; a < A; a++) aok[a] = _areaById[a] ? 1 : 0;
        C.uaokFor = _areaById; C.uaokArr = aok; C.uaokA = A;
    }
    if (++C.ustamp >= (1 << 24)) { C.useed.fill(0); C.ustamp = 1; }
    C.ucnt.fill(0);
    // The buildings' table: its last quarter now (the others made on the
    // cycle's earlier ticks; all of them after a reset or a new generation),
    // then that half is the run's and the other is made next.
    for (let q = 0; q < 4; q++) _visCoverStructQuarter(q);
    const half = C.sw;
    C.sw ^= 1; C.sq = 0;
    // The buildings' seeds, the units', then the spread, as one chain on the
    // lane (vis.rs k_vis_seed_sst: the table's half into the seeds, first,
    // with plain writes). (Each stage's params written whole.)
    const B0 = simParallelStageParams(VIS_COVER_UNITS_LANE, 0), B = simParallelStageParams(VIS_COVER_UNITS_LANE, 1), B2 = simParallelStageParams(VIS_COVER_UNITS_LANE, 2);
    B0.fill(0); B.fill(0); B2.fill(0);
    B0[0] = A; B0[1] = np; B0[2] = C.ustamp; B0[3] = half;
    B[0] = n; B[1] = 1024; B[2] = TILE; B[3] = GRID_W; B[4] = GRID_H; B[6] = A; B[7] = np; B[8] = C.ustamp;
    B[9] = 0;
    B2[0] = A; B2[1] = np; B2[2] = C.ustamp;
    simParallelBackgroundChain(VIS_COVER_UNITS_LANE, [[SIM_KERNEL_VIS_SEED_SST, np], [SIM_KERNEL_VIS_SEED, Math.ceil(n / 1024)], [SIM_KERNEL_VIS_SPREAD, np]]);
    C.uStage = 2;
}
// The commit: the run's change counted in the cover (no longer covered
// first, then newly covered).
function _visCoverUnitsCommit() {
    const C = _visCover;
    if (C.uStage !== 2 || C.uGen !== C.gen) { C.uStage = 0; return; }
    simParallelBackgroundWait(VIS_COVER_UNITS_LANE);
    C.uStage = 0;
    // (wasm/src/nfs.rs k_vis_commit: counts, visible bytes, the visual rows' tiles.)
    const np = C.players, VT = _visCoverVT(np), csr = _visAreaTiles();
    // (Rows outside the heap: dropped, made again from the cover when asked for: _visCoverRows.)
    for (let p = 0; p < np; p++) { const rows = C.visual[p]; if (rows && !(rows._flat && simHeapHas(rows._flat))) C.visual[p] = null; VT[p] = C.visual[p] ? _simWEnc(_simHeapPtrOf(C.visual[p]._flat)) : 0; }
    const P = _visCommitP;
    P[0] = C.areaCount; P[1] = np; P[2] = C.coverStride; P[3] = VISIBILITY_LIGHT_NORMALIZATION_RANGE;
    simRustDirect('k_vis_commit', [C.udiff, C.uplus, C.uminus, C.coverFlat, C.visibleFlat, VT, csr.off, csr.tiles], P);
}
const _visCommitP = new Float64Array(4);
let _visVT; perMatch(() => { _visVT = null; });
function _visCoverVT(np) { if (!_visVT || _visVT.length < np || !simHeapHas(_visVT)) _visVT = simSharedArray(Int32Array, Math.max(16, np)); return _visVT; }
function _visAreaTiles() {
    return _mapAreas;
}

function _visCoverActive() {
    return _visCover.syncedTick >= 0 && _visCover.adm === areaNeighborIds;
}

let _visCoverSimContext; perMatch(() => { _visCoverSimContext = false; });
// Whether queries here use the coverage. After a reset (resync, new match)
// the simulating context rebuilds it on the first query: the same point on
// every peer.
function _visCoverReady() {
    if (_visCoverActive()) return true;
    if (!_visCoverSimContext) return false;
    syncVisibilityCoverage();
    return true;
}

// Gameplay visibility of a tile from the coverage; null where the coverage
// is not kept (the page, while the simulation runs in a worker).
function _visCoverTileVisible(pid, gx, gy) {
    if (!_visCoverReady()) return null;
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    if (!(pid >= 0 && pid < _visCover.players)) return false;
    let row = areaIdGrid[gy], a = row ? row[gx] : -1;
    return a >= 0 && _visCover.cover[pid][a] > 0;
}

// A player's visibility rows from the coverage: made on first request, then
// repainted per area as areas enter and leave cover.
const _visPaintP = new Float64Array(4);
function _visCoverRows(pid) {
    let C = _visCover;
    let rows = C.visual[pid];
    if (rows && rows.length === GRID_H) return rows;
    let flat = simSharedArray(Float32Array, GRID_W * GRID_H);
    rows = new Array(GRID_H);
    for (let y = 0; y < GRID_H; y++) rows[y] = flat.subarray(y * GRID_W, (y + 1) * GRID_W);
    rows._flat = flat;
    // (Painted whole by tch.rs k_vis_paint: a tile lit when its area (map.js cellArea) is covered.)
    if (!simHeapHas(cellArea) && typeof cellColumnsRehome === 'function') cellColumnsRehome();
    _visPaintP[0] = GRID_W * GRID_H; _visPaintP[1] = C.areaCount; _visPaintP[2] = VISIBILITY_LIGHT_NORMALIZATION_RANGE;
    simRustDirect('k_vis_paint', [cellArea, C.cover[pid], flat], _visPaintP);
    C.visual[pid] = rows;
    return rows;
}

function isTileActuallyVisibleToPlayer(playerId, gx, gy) {
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    let pid = Math.floor(Number(playerId));
    if (!Number.isFinite(pid) || pid < 0) pid = localPlayerId;
    let covered = _visCoverTileVisible(pid, gx, gy);
    if (covered !== null) return covered;

    let vis = getRawVisibilityGridForPlayer(pid);
    if (!vis || vis.length !== GRID_H) return false;
    return !!(vis[gy] && vis[gy][gx] > 0);
}

// Gameplay visibility (same on every peer): the match setting, never the
// local spectator view.
function isTileVisibleToPlayer(playerId, gx, gy) {
    if (matchFullVisibility) return true;
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;

    let pid = Math.floor(Number(playerId));
    let covered = _visCoverTileVisible(pid, gx, gy);
    if (covered !== null) return covered;
    let vis = getRawVisibilityGridForPlayer(pid);
    if (!vis || vis.length !== GRID_H) return false;
    return !!(vis[gy] && vis[gy][gx] > 0);
}

function isGameplayTargetVisibleToPlayer(playerId, gx, gy) {
    return isTileActuallyVisibleToPlayer(playerId, gx, gy);
}

function updateVisibility(playerId) {
    let targetPlayerId = Math.floor(Number(playerId));
    if (!Number.isFinite(targetPlayerId) || targetPlayerId < 0) targetPlayerId = localPlayerId;
    visibilityGrid = updateVisualVisibility(targetPlayerId, getRawVisibilityGridForPlayer(targetPlayerId));
}

// Every player's gameplay visibility for this tick (see syncVisibilityCoverage).
// Called by gameTick only: the context that runs the simulation keeps the
// coverage; elsewhere (the page beside a simulation worker) queries read
// the grids as before.
function updateAllPlayerVisibility() {
    _visCoverSimContext = true;
    syncVisibilityCoverage();
}

// Advances the simulation clock to `simTime` (frame-clock time) and runs the
// ticks due by then. Network work uses the wall clock.
function processVisibleSimulationFrame(simTime) {
    let now = performance.now();
    sendNetworkPings(now);
    if (document.hidden) {
        _lastTickTime = simTime;
        return;
    }

    if (gameStarted && !gameOver) {
        let dt = simTime - _lastTickTime;
        if (dt > 0) {
            _lastTickTime = simTime;
            // Keep a bounded catch-up budget in ticks even when the shared
            // pace is slow; a fixed 200 ms cap would discard more wall time
            // as the pace drops and falsely report an ever-slower machine.
            let maxGap = Math.max(200, netSimulationTickMs() * 5);
            if (dt > maxGap) dt = maxGap;
            _tickAccumulator += dt;
        }
        _tickAccumulator = pumpSimulationTicks(now, _tickAccumulator, 5);
    }
    // (A guest's end waits for the host's word; no tick runs:
    // utils_networking.js guestReviewMatchResult.)
    else if (gameStarted && gameOver && isMultiplayer && !isHost) {
        netMaintain(now);
        guestReviewMatchResult(now);
    }
}

// Runs due ticks. In multiplayer a tick runs only once the host sealed it;
// while it is missing the accumulator holds one tick so it runs on arrival.
// A guest that fell behind the host (hidden tab, slow frame, reconnect) runs
// a few extra ticks per call until it is back to its normal buffer.
function pumpSimulationTicks(now, accumulator, maxTicks) {
    // (A turn at this device waits for its player: local_players.js.)
    if (localTurnHeld()) { simClientAutoFreeze(); return Math.min(accumulator, netSimulationTickMs()); }
    // (This page is alive; how far the simulation worker may go by itself
    // if it stalls: sim_client.js.)
    if (typeof simClientAutoArm === 'function') simClientAutoArm(now);
    // (Solo: its own pace, for its step sizes.)
    if (!isMultiplayer) netHostUpdateSimulationPace(now);
    if (isMultiplayer) {
        netMaintain(now);
        netHostUpdateSimulationPace(now);
        driveStrictLockstep(now, currentTick);
        resyncHostFlushHashes(now);
        if (!isHost) guestReviewMatchResult(now);
        // (A worker stalled where its peers went on: lost, sim_client.js simClientStallCheck.)
        if (typeof simClientStallCheck === 'function') simClientStallCheck(now);
    }
    // (The simulation worker was lost: no tick until the match is back, see
    // sim_client.js simClientLostHold.)
    if (typeof simClientLostHold === 'function' && simClientLostHold(now)) return Math.min(accumulator, netSimulationTickMs());
    let catchUp = 0;
    if (isMultiplayer && !isHost) {
        let buffered = getLockstepBufferedTicks();
        // The input pipeline is a future command horizon, not a target amount
        // of already sealed simulation to leave unplayed on this guest. A
        // large pipeline (e.g. 16 ticks) used to permit another ~800 ms of
        // visible lag here, despite the same displayed command delay.
        let normal = 2;
        if (buffered > normal) catchUp = Math.min(buffered - normal, buffered > normal * 4 ? 12 : 3);
        // (Running a backlog of sealed ticks: not a slow machine, utils_net_quality.js netSimulationBusy.)
        if (catchUp > 0 && typeof netNoteBacklog === 'function') netNoteBacklog(now);
    }
    // (A host running the match again from its checkpoint: those ticks as fast as they go, utils_checkpoint.js.)
    else if (isMultiplayer && isHost && typeof netCheckpointReplayCatchUp === 'function') catchUp = netCheckpointReplayCatchUp();
    let processed = 0;
    let limit = maxTicks + catchUp;
    let tickMs = netSimulationTickMs();
    // Simulation worker with shared memory: a few ready (in multiplayer:
    // sealed) ticks are kept queued in the worker, due or not, each with its
    // deadline (it runs them on time whatever this page is doing; see
    // sim_client.js). Catching up (a guest behind): two more, run at once.
    let ahead = typeof simClientDispatchAhead === 'function' && simClientDispatchAhead();
    while (processed < limit) {
        let due = accumulator >= tickMs;
        // (Early: at most the lead's worth ahead of the real-time schedule
        // too (the accumulator below zero while ahead), so the pace never
        // depends on the worker's deadlines alone.)
        const lead = simClientLeadTicks();
        let early = ahead && simClientWorkerAhead() < lead + (catchUp > 0 ? 2 : 0)
            && (catchUp > 0 || accumulator > -(lead - 1) * tickMs);
        if (!due && catchUp <= 0 && !early) break;
        // (The worker took this tick, or a host's sealed it, by itself
        // while the page was stalled: its note moves the page on.)
        if (typeof simClientAutoPending === 'function' && simClientAutoPending(currentTick)) {
            if (due) accumulator = Math.min(accumulator, tickMs);
            break;
        }
        if (!matchInitializationCanRunTick(currentTick)) {
            accumulator = Math.min(accumulator, tickMs);
            break;
        }
        if (isMultiplayer && processed > 0) driveStrictLockstep(now, currentTick);
        if (isMultiplayer && !isStrictTickReady(currentTick)) {
            if (due) {
                // Deliberate pauses (start countdown, resync) are not stalls.
                let paused = lockstepResyncPauseActive || matchStartWaitingForReady || lockstepFatalStopActive || (!isHost && lockstepDesyncDetected);
                if (paused) netStallStartedAt = 0;
                else netNoteSimWaiting(true, now);
                if (!waitingForRemoteSince) waitingForRemoteSince = now;
                accumulator = Math.min(accumulator, tickMs);
            }
            break;
        }
        // Simulation worker: a few ticks may be in flight; beyond that the
        // page waits for results rather than queueing more.
        let inWorker = typeof simClientActive === 'function' && simClientActive();
        // (The worker is still loading the match's world: its clock waits.)
        if (inWorker && !simClientWorldReady()) {
            accumulator = Math.min(accumulator, tickMs);
            break;
        }
        // (Ahead: as many queued as the lead, and a bound on results the page
        // has not applied yet; otherwise results not back yet.)
        if (inWorker && (ahead ? (!early || simClientInFlight() >= SIM_CLIENT_MAX_IN_FLIGHT + 6)
            : simClientInFlight() >= SIM_CLIENT_MAX_IN_FLIGHT + (catchUp > 0 ? 2 : 0))) {
            // (A tick due while the worker still has the whole lead queued:
            // it is not keeping up, the shared pace hears of it.)
            if (due) { accumulator = Math.min(accumulator, tickMs); if (ahead) simClientNoteBehind(now); }
            break;
        }
        if (isMultiplayer) {
            // A guest applies a resync patch to the page's copy of the state
            // too: with the worker, once every tick before it has come back.
            // (The host's patches are encoded by the worker, in order.)
            if (inWorker && !isHost && resyncGuest.T === currentTick && !simClientQuiescent()) {
                if (due) accumulator = Math.min(accumulator, tickMs);
                break;
            }
            // Resync patches: the host encodes one, or the guest applies one,
            // in its own frame; the tick runs in the next.
            if (isHost) {
                if (resyncHostBeforeTick(currentTick)) break;
            } else if (resyncGuest.T === currentTick) {
                let hadPatch = !!resyncGuest.patch;
                if (!resyncGuestBeforeTick(currentTick, now)) {
                    if (due) accumulator = Math.min(accumulator, tickMs);
                    break;
                }
                if (hadPatch) break;
            }
        }
        // (The tick is the page's to dispatch unless the worker just took it.)
        if (inWorker && !simClientClaimTick(currentTick)) {
            if (due) accumulator = Math.min(accumulator, tickMs);
            break;
        }
        // (An early tick takes its slot of the clock too: the accumulator
        // goes below zero while ahead, so "due" stays real time and a tick
        // not sealed yet only counts as waiting when it is due.)
        if (due || (early && catchUp <= 0)) accumulator -= tickMs;
        else if (catchUp > 0) { catchUp--; if (ahead) simClientNextAsap = true; }
        if (isMultiplayer) netNoteSimWaiting(false, now);
        waitingForRemoteSince = 0;
        runOneTick();
        processed++;
        if (gameOver) break;
    }
    return accumulator;
}

// CAMERA SLIDE (Settings > Camera slide)
// A frame shows the camera at its frame time, and the browser shows it until
// the next frame is drawn, which a game tick can hold up for 20+ ms. So the
// GPU canvas and the overlay are drawn with a margin around the view, and the
// browser's compositor (its own thread, running at the display rate even
// while the page is busy) slides them at the camera's pan velocity from the
// frame time on. On screen the camera is then where it should be at every
// display refresh; the next frame replaces the slide seamlessly. The margin
// bounds the slide, so a very long stall stops at its edge. Panning only:
// rotation and zoom are not extrapolated.
const CAMERA_SLIDE_PAD_PX = 64;
const CAMERA_SLIDE_MAX_MS = 200;
let cameraSlideEnabled = true;
// Settings > Max render height: the 3D/2D scene is drawn with at most this
// many pixels on the view's short side and stretched to the window by the
// browser (the panels and the overlay stay at the display's own pixels). A
// 4K display is four times the pixels of 1080p for every pass of the frame
// (MSAA, post-processing, the resolve): on a TV that is the difference
// between a GPU with time to spare and one that falls behind the display,
// and a GPU that falls behind shows as lag on every input. 0: no cap.
const RENDER_MAX_HEIGHT_CHOICES = [720, 900, 1080, 1440, 2160, 0];
let renderMaxHeight = 0;
function normalizeRenderMaxHeight(v) {
    v = Math.round(Number(v));
    return RENDER_MAX_HEIGHT_CHOICES.includes(v) ? v : 0;
}
function setRenderMaxHeight(v) {
    renderMaxHeight = normalizeRenderMaxHeight(v);
    _applyRenderViewPad();
}
// Settings > Pixel-snapped camera (2D): each frame is drawn with the camera
// on a whole device pixel, so sprites are not resampled at a different
// sub-pixel phase every frame while panning (shimmer and smear). The camera
// itself keeps its exact position; only drawing rounds it.
let pixelSnapCamera = true;
let _cameraSnapSaved; perMatch(() => { _cameraSnapSaved = null; });

function _applyRenderCameraSnap() {
    _cameraSnapSaved = null;
    if (!pixelSnapCamera || renderDimensionMode !== '2d') return;
    // (The scene's own pixels: fewer than the display's under a resolution cap.)
    let px = camera.zoom * ((renderer3dInstance && renderer3dInstance.supported && renderer3dInstance.pixelRatio) || window.devicePixelRatio || 1);
    if (!(px > 0)) return;
    _cameraSnapSaved = { x: camera.x, y: camera.y };
    camera.x = Math.round(camera.x * px) / px;
    camera.y = Math.round(camera.y * px) / px;
}

function _restoreRenderCameraSnap() {
    if (!_cameraSnapSaved) return;
    camera.x = _cameraSnapSaved.x;
    camera.y = _cameraSnapSaved.y;
    _cameraSnapSaved = null;
}
let _cameraSlideAnims; perMatch(() => { _cameraSlideAnims = []; });
let _cameraSlideActive; perMatch(() => { _cameraSlideActive = false; });
// The latest slide (for diagnostics): frame time, duration, warp inputs.
let _cameraSlideLast; perMatch(() => { _cameraSlideLast = null; });
// What the current slide starts from: the last drawn frame's view and camera.
let _cameraSlideFrame; perMatch(() => { _cameraSlideFrame = null; });

// Overscan margin (css px on each side) of the GPU canvas and overlay.
function getRenderViewPad() {
    if (!cameraSlideEnabled || !renderer3dInstance || !renderer3dInstance.supported) return 0;
    // Keep at least 32 CSS pixels of travel. At high DPI a 64 CSS px
    // margin rendered hundreds of extra rows through MSAA and every
    // post pass, even at rest. The slide clamps its reach to this pad.
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    // Whole device pixels at common quarter-step display scales.
    return Math.max(32, 4 * Math.ceil(CAMERA_SLIDE_PAD_PX / (4 * dpr)));
}

// Sizes and places the padded layers; called on resize and setting changes.
function _applyRenderViewPad() {
    let pad = getRenderViewPad();
    let dpr = window.devicePixelRatio || 1;
    if (overlayCanvas) {
        overlayCanvas.width = Math.round((viewW + 2 * pad) * dpr);
        overlayCanvas.height = Math.round((viewH + 2 * pad) * dpr);
        overlayCanvas.style.width = (viewW + 2 * pad) + 'px';
        overlayCanvas.style.height = (viewH + 2 * pad) + 'px';
        overlayCanvas.style.left = overlayCanvas.style.top = (-pad) + 'px';
        overlayCanvas.style.right = overlayCanvas.style.bottom = 'auto';
        overlayCanvas._viewPad = pad;
        overlayCanvas._interactionEmpty = false;
    }
    renderer3dHost = renderer3dHost || document.getElementById('renderer3d-host');
    if (renderer3dHost) {
        renderer3dHost.style.inset = 'auto';
        renderer3dHost.style.left = renderer3dHost.style.top = (-pad) + 'px';
        renderer3dHost.style.width = (viewW + 2 * pad) + 'px';
        renderer3dHost.style.height = (viewH + 2 * pad) + 'px';
    }
    if (renderer3dInstance) renderer3dInstance.resize(viewW + 2 * pad, viewH + 2 * pad);
    _stopCameraSlide();
}

function setCameraSlideEnabled(on) {
    cameraSlideEnabled = !!on;
    _applyRenderViewPad();
}

function _stopCameraSlide() {
    for (let a of _cameraSlideAnims) a.cancel();
    _cameraSlideAnims = [];
    _cameraSlideActive = false;
    _cameraSlideLast = null;
}

// 3x3 matrices (row-major, 9 entries) for the slide's ground warp, written into scratch arrays. The slide is built
// again after every drawn frame while the camera moves, and its arrays, keyframe strings and animations were most of
// the page's garbage that outlived a scavenge (~1.1 MB/s while panning): a full GC every ~8 s (10-13 ms) and, now and
// then, the memory reducer's (~50 ms + Blink's 23 ms epilogue: a dropped frame of 50 ms).
function _m3invInto(out, m) {
    const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (!det) return false;
    out[0] = A / det; out[1] = -(b * i - c * h) / det; out[2] = (b * f - c * e) / det;
    out[3] = B / det; out[4] = (a * i - c * g) / det; out[5] = -(a * f - c * d) / det;
    out[6] = C / det; out[7] = -(a * h - b * g) / det; out[8] = (a * e - b * d) / det;
    return true;
}

// Panning moves every ground point by the same world offset, so the drawn
// ground moves by a projective map of the image (a homography: exact for the
// ground plane in perspective, near-exact for what stands on it). A plain
// shift would move near and far ground equally, which in a tilted view makes
// the picture bob between frames.
// Writes the map, in the layers' css px, from the last frame's image to the
// image after the camera moved by (dx, dz) tiles: base * shift(-dx, -dz) * baseInv.
const _slideBT = new Float64Array(9);
function _cameraSlideWarpInto(out, base, baseInv, dx, dz) {
    const P = _slideBT;
    for (let r = 0; r < 9; r += 3) { P[r] = base[r]; P[r + 1] = base[r + 1]; P[r + 2] = base[r + 2] - dx * base[r] - dz * base[r + 1]; }
    for (let r = 0; r < 9; r += 3) for (let j = 0; j < 3; j++) out[r + j] = P[r] * baseInv[j] + P[r + 1] * baseInv[3 + j] + P[r + 2] * baseInv[6 + j];
    return out;
}

// (A keyframe's matrix3d entries, in its CSS order without the constant ones: m0 m3 m6 m1 m4 m7 m2 m5 over m8.)
const _SLIDE_CSS = [0, 3, 6, 1, 4, 7, 2, 5];
function _cssMatrixFrom(E, o) {
    const f = v => v.toPrecision(9);
    return `matrix3d(${f(E[o])},${f(E[o + 1])},0,${f(E[o + 2])},${f(E[o + 3])},${f(E[o + 4])},0,${f(E[o + 5])},0,0,1,0,${f(E[o + 6])},${f(E[o + 7])},0,1)`;
}

// The slide's scratch: the frame it starts from, the camera's path, the warps, the last slide's warps (a steady pan's
// next slide is the same warps from a later time: its animations are kept, only their start time moved).
const _SLIDE_NO_INPUTS = [];
const _SLIDE_CAP = Math.ceil(CAMERA_SLIDE_MAX_MS / 8) + 2;
let _slide; perMatch(() => { _slide = {
    F: { frameTime: 0, base: new Float64Array(9), baseInv: new Float64Array(9), pad: 0, W: 0, H: 0, cx: 0, cy: 0, v0x: 0, v0y: 0, tx: 0, ty: 0, minX: 0, maxX: 0, minY: 0, maxY: 0 },
    dx: new Float64Array(_SLIDE_CAP), dz: new Float64Array(_SLIDE_CAP), travel: { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, t: 0 },
    warp: new Float64Array(9), inv: new Float64Array(9),
    css: new Float64Array(_SLIDE_CAP * 8), lastCss: new Float64Array(_SLIDE_CAP * 8), lastSteps: 0, lastDur: 0,
    layers: [], keyframes: [], kfPool: [], built: 0, kept: 0
}; });

// Called after each drawn frame: records what the slide starts from, then
// builds it (see _buildCameraSlide).
function updateCameraSlide(frameTime) {
    let pad = getRenderViewPad();
    let r3 = renderer3dInstance;
    let flat = renderDimensionMode !== '3d';
    let m = r3 && r3.pickViewProjection;
    // (Not while the presentation queue guard paces the frames: the slide
    // is a frame per browser frame, which is what fills that queue.)
    if (!(pad > 0) || !gameStarted || document.hidden || !r3 || (!flat && !m) || _presentGuard.rate > 0) {
        _cameraSlideFrame = null;
        if (_cameraSlideActive) _stopCameraSlide();
        return;
    }
    // Ground (tile x, tile z) -> layer css px, from the frame just drawn:
    // 2D is a scaled top-down view; 3D uses the drawn frame's projection
    // ([W/2 0 W/2; 0 -H/2 H/2; 0 0 1] times its ground rows).
    const F = _slide.F, B = F.base;
    let W = r3.cssWidth, H = r3.cssHeight, z = camera.zoom;
    if (flat) {
        B[0] = TILE * z; B[1] = 0; B[2] = pad - camera.x * z;
        B[3] = 0; B[4] = TILE * z; B[5] = pad - camera.y * z;
        B[6] = 0; B[7] = 0; B[8] = 1;
    } else {
        const hw = W / 2, hh = H / 2;
        B[0] = hw * (m[0] + m[3]); B[1] = hw * (m[8] + m[11]); B[2] = hw * (m[12] + m[15]);
        B[3] = hh * (m[3] - m[1]); B[4] = hh * (m[11] - m[9]); B[5] = hh * (m[15] - m[13]);
        B[6] = m[3]; B[7] = m[11]; B[8] = m[15];
    }
    if (!_m3invInto(F.baseInv, B)) { _cameraSlideFrame = null; return; }
    let vel = _cameraPanVel, tgt = _cameraPanTarget;
    // (The camera's own range, which reaches half a view past the map's edges.)
    let range = cameraRange();
    F.frameTime = frameTime; F.pad = pad; F.W = W; F.H = H; F.cx = camera.x; F.cy = camera.y;
    F.v0x = vel.x; F.v0y = vel.y; F.tx = tgt.x; F.ty = tgt.y;
    F.minX = range.minX; F.maxX = range.maxX; F.minY = range.minY; F.maxY = range.maxY;
    _cameraSlideFrame = F;
    _buildCameraSlide();
}

// A pan key changed: turn the picture now instead of at the next frame.
function refreshCameraSlideForInput() {
    if (_cameraSlideFrame && getRenderViewPad() > 0) _buildCameraSlide();
}

// Where the camera will be at k/steps of `durMs` after the frame, in tiles from
// there (_slide.dx / dz): updateCamera's own motion model through the key
// changes so far, clamped to the camera's range at every step as updateCamera
// clamps it every frame. (The end point alone, clamped, is not the same: a
// camera held against an edge stays there while the keys push on, then leaves
// from the edge, and the slide must too.)
function _cameraSlideTravel(F, inputs, durMs, steps) {
    const dx = _slide.dx, dz = _slide.dz, r = _slide.travel;
    let x = F.cx, y = F.cy, lastX = 0, lastY = 0;
    dx[0] = 0; dz[0] = 0;
    for (let k = 1; k <= steps; k++) {
        cameraPanTravel(F.v0x, F.v0y, F.tx, F.ty, F.frameTime, durMs / 1000 * k / steps, inputs, r);
        x = Math.max(F.minX, Math.min(F.maxX, x + r.x - lastX));
        y = Math.max(F.minY, Math.min(F.maxY, y + r.y - lastY));
        lastX = r.x; lastY = r.y;
        dx[k] = (x - F.cx) / TILE; dz[k] = (y - F.cy) / TILE;
    }
}

// How far the view's corners would show past the margin along the path.
function _cameraSlideReach(F, steps) {
    const W = _slide.warp, I = _slide.inv, pad = F.pad, x1 = F.W - pad, y1 = F.H - pad;
    let worst = 0;
    for (let k = 1; k <= steps; k++) {
        _cameraSlideWarpInto(W, F.base, F.baseInv, _slide.dx[k], _slide.dz[k]);
        if (!_m3invInto(I, W)) return Infinity;
        for (let c = 0; c < 4; c++) {
            const x = c & 1 ? x1 : pad, y = c & 2 ? y1 : pad;
            const w = I[6] * x + I[7] * y + I[8];
            const sx = (I[0] * x + I[1] * y + I[2]) / w, sy = (I[3] * x + I[4] * y + I[5]) / w;
            worst = Math.max(worst, Math.abs(sx - x), Math.abs(sy - y));
        }
    }
    return worst;
}

function _buildCameraSlide() {
    const F = _cameraSlideFrame, S = _slide;
    const inputs = typeof _cameraPanInputs !== 'undefined' ? _cameraPanInputs : _SLIDE_NO_INPUTS;
    let moving = F.v0x !== 0 || F.v0y !== 0 || F.tx !== 0 || F.ty !== 0;
    for (let i = 0; !moving && i < inputs.length; i++) if (inputs[i].x !== 0 || inputs[i].y !== 0) moving = true;
    const layers = S.layers;
    layers.length = 0;
    if (renderer3dHost) layers.push(renderer3dHost);
    if (overlayCanvas) layers.push(overlayCanvas);
    if (!moving || !layers.length || typeof layers[0].animate !== 'function') {
        if (_cameraSlideActive) _stopCameraSlide();
        return;
    }
    let durMs = CAMERA_SLIDE_MAX_MS;
    for (let i = 0; i < 3; i++) {
        const steps = Math.max(2, Math.ceil(durMs / 16));
        _cameraSlideTravel(F, inputs, durMs, steps);
        const r = _cameraSlideReach(F, steps);
        if (!(r > F.pad)) break;
        durMs *= F.pad / r * 0.98;
    }
    if (!(durMs > 1)) { if (_cameraSlideActive) _stopCameraSlide(); return; }
    // Keyframes every ~8 ms: the browser interpolates between them, and the
    // warp is not linear in time.
    const steps = Math.max(2, Math.ceil(durMs / 8));
    _cameraSlideTravel(F, inputs, durMs, steps);
    // (Held against an edge: nothing to slide.)
    let any = false;
    for (let k = 1; k <= steps && !any; k++) if (Math.abs(S.dx[k]) > 1e-4 || Math.abs(S.dz[k]) > 1e-4) any = true;
    if (!any) { if (_cameraSlideActive) _stopCameraSlide(); return; }
    const E = S.css, Wp = S.warp;
    for (let k = 0; k <= steps; k++) {
        _cameraSlideWarpInto(Wp, F.base, F.baseInv, S.dx[k], S.dz[k]);
        const inv8 = 1 / Wp[8];
        for (let j = 0; j < 8; j++) E[k * 8 + j] = Wp[_SLIDE_CSS[j]] * inv8;
    }
    // The same warps as the slide on screen (a steady pan: the camera's move between two frames cancels out of
    // base * shift * baseInv): that slide from this frame's time. Within 0.02 css px over the view.
    let same = _cameraSlideActive && _cameraSlideAnims.length === layers.length && S.lastSteps === steps && Math.abs(S.lastDur - durMs) < 0.01;
    for (let i = 0; same && i < layers.length; i++) { const fx = _cameraSlideAnims[i].effect; if (!fx || fx.target !== layers[i]) same = false; }
    if (same) {
        const L = S.lastCss, span = Math.max(F.W, F.H, 1), lin = 0.02 / span, persp = 0.02 / (span * span);
        for (let o = 0; same && o <= steps * 8; o += 8) {
            if (Math.abs(E[o] - L[o]) > lin || Math.abs(E[o + 1] - L[o + 1]) > lin || Math.abs(E[o + 3] - L[o + 3]) > lin || Math.abs(E[o + 4] - L[o + 4]) > lin
                || Math.abs(E[o + 2] - L[o + 2]) > persp || Math.abs(E[o + 5] - L[o + 5]) > persp
                || Math.abs(E[o + 6] - L[o + 6]) > 0.02 || Math.abs(E[o + 7] - L[o + 7]) > 0.02) same = false;
        }
    }
    if (same) {
        for (const a of _cameraSlideAnims) a.startTime = F.frameTime;
        S.kept++;
    } else {
        const kf = S.keyframes, pool = S.kfPool;
        kf.length = 0;
        for (let k = 0; k <= steps; k++) {
            const o = pool[k] || (pool[k] = { offset: 0, transform: '' });
            o.offset = k / steps; o.transform = _cssMatrixFrom(E, k * 8);
            kf.push(o);
        }
        const next = [];
        for (const el of layers) {
            const anim = el.animate(kf, { duration: durMs, fill: 'forwards', easing: 'linear' });
            // From the frame's own time: the slide covers exactly the time the
            // frame has been, and will be, on screen.
            anim.startTime = F.frameTime;
            next.push(anim);
        }
        for (let a of _cameraSlideAnims) a.cancel();
        _cameraSlideAnims = next;
        S.lastCss.set(E.subarray(0, (steps + 1) * 8)); S.lastSteps = steps; S.lastDur = durMs;
        S.built++;
    }
    _cameraSlideActive = true;
    _cameraSlideLast = { frameTime: F.frameTime, durMs, kept: same };
}

// The first 3D frame compiles the 3D-only shaders and builds their first data
// (~570 ms on the page: a tick gap for every player when one switched to 3D
// mid-match). Draw one hidden 3D frame while the match load popup still
// covers the screen and the world is loaded, before any tick is played.
// Twice: the shaders as soon as the world is loaded, then the units' first
// buffers, slot textures and panels once the frame has unit columns.
let _view3DPrewarmed; perMatch(() => { _view3DPrewarmed = null; });
// The 3D top textures a match shows that were made the first time one was seen (a spawner's queue badge, its
// production miniature's top by unit type and owner): made while the match loads (or at the first 3D frame), not
// in the frame a camera jump first shows them (~30-50 ms of canvas text a frame in a checkerboard battle). A
// bounded set: counts 0-99 and 99+, the status faces, unit types x players. Again after the caches are cleared.
let _top3DPrewarmed; perMatch(() => { _top3DPrewarmed = -1; });
function prewarm3DTopTextures() {
    const owners = typeof players !== 'undefined' && players ? players.length : 0, gen = renderer3dFlatGeneration * 64 + owners;
    if (_top3DPrewarmed === gen || !owners) return;
    _top3DPrewarmed = gen;
    for (let n = 0; n <= 100; n++) get3DStatusTexture(n);
    for (const name of Object.keys(RENDERER3D_STATUS_FACES)) get3DStatusTexture(name);
    for (const type of Object.keys(BASE_UNIT_STATS)) for (let o = 0; o < owners; o++) get3DUnitTopTexture(type, o);
    if (typeof prewarmUnitStatusGlyphs === 'function') prewarmUnitStatusGlyphs();
    _prewarm3DStandIns();
}
// The structures' stand-in tops (their pictures while the exact panels' raster budget is spent and they have no panel
// of their own yet): one a kind, subtype and team, plain. Made at the first sight of each in play, a camera's first
// sweep over a base drew a few dozen in one frame (emblems in canvas text: 5-8 ms of a 35-60 ms frame). Kept: never
// evicted (begin3DTextureFrame), as they are needed again exactly when the budget is spent. The match's teams only.
function _prewarm3DStandIns() {
    if (typeof BASE_CARD_TYPES === 'undefined') return;
    const teams = typeof activeTeamIds !== 'undefined' && Array.isArray(activeTeamIds) && activeTeamIds.length ? activeTeamIds : [];
    const keep = c => { if (c) c._keep = true; };
    const angleKey = _quantizeTowerAngleIndex(0);
    for (const type of Object.keys(BASE_CARD_TYPES)) {
        const def = BASE_CARD_TYPES[type];
        if (!def) continue;
        if (def.target === 'wall') {
            for (const o of teams) for (const active of type === 'laser' ? [true, false] : [true])
                keep(get3DBuildingTopTexture('tower', o, { subtype: type, color: def.color, angle: 0, angleKey, active, status: R3D_PLAIN_STATUS, statusKey: '' }));
        } else if (def.target === 'floor' && _RALLY_SPAWNER_TYPES.has(type) && type !== 'barrack') {
            keep(get3DWorkshopSignTexture(type));
            for (const o of teams) keep(get3DBuildingTopTexture(_r3dSpawnerTopKind(type), o, { subtype: type, status: R3D_PLAIN_STATUS, statusKey: '' }));
        } else if (def.target === 'floor' && type.startsWith('barrack_')) {
            const unitType = type.slice(8);
            for (const o of teams) keep(get3DBuildingTopTexture('barrack', o, { subtype: unitType, color: (BASE_UNIT_STATS[unitType] || BASE_UNIT_STATS.norm).color, status: R3D_PLAIN_STATUS, statusKey: '' }));
        } else if (def.target === 'floor') keep(get3DTopTextureForFloorItem({ type }, R3D_PLAIN_STATUS));
    }
}
function _r3dSpawnerTopKind(type) {
    return type === 'astar_spawner' ? 'spawner_astar' : type === 'salvager' ? 'spawner_salvager' : type === 'builder_spawner' ? 'spawner_builder'
        : type === 'healer_spawner' ? 'spawner_healer' : type === 'research' ? 'spawner_research' : 'spawner_energy';
}
// The first big selection and its deselect, while the match loads (under its overlay, before play): every unit and
// building the player owns selected for a few drawn frames (the selection panel's first apply, its outline's draws,
// the selection index and the info pack's first lists), then cleared as Escape clears it. Done in play, the first
// whole-field selection's frame was 140-270 ms (~500 ms on a cold shader cache) and the first deselect 160-250 ms in
// a 1M battle; selections after it ~50 ms. Page-side only: no order is sent. Once a match (main.js startGame resets it).
let _selPrewarm; perMatch(() => { _selPrewarm = null; });
function selectionPrewarmReset() { _selPrewarm = null; }
// (Whether the loading overlay's hide should wait for it: until ~4 s pass with no frame drawn (a hidden tab draws
// none). From the last drawn frame, not the first ask: the panel pool's prewarm is one long loading frame, and a clock
// from the first ask ran out there, the selection cleared after one frame (the first whole-field box 270-480 ms).)
function selectionPrewarmBusy() {
    const P = _selPrewarm;
    if (!P || P.done || !gameStarted) return false;
    const now = performance.now();
    if (!P.t0) P.t0 = now;
    if (now - Math.max(P.t0, P.last || 0) > 4000) { if (P.stage === 1 || P.stage === 2) { _selPrewarmClear(); if (typeof closeBottomBarMenus === 'function') closeBottomBarMenus(); } if (P.stage === 3) _popupPrewarmClose(P); P.done = true; return false; }
    return true;
}
// The popups' first paints, after the bar's: the settings popup by tab (hud.js setHelpPopupOpen), the jukebox dialog
// and its YouTube frame, each shown at 1% (style.css .ui-prewarm) under the load overlay, then closed; the minimap folded. In play the
// jukebox's first open was a 200-290 ms frame (its frame's first show, in the GPU process: 48 ms without the frame,
// 50 ms after this), the settings' first ~88 ms (raster), with no long task. (frames: how long a step is held.)
function _popupPrewarmSteps() {
    const steps = [], help = document.getElementById('help-popup');
    if (help && help.classList.contains('hidden') && typeof setHelpPopupOpen === 'function') {
        const tabs = [...new Set(Array.from(help.querySelectorAll('.help-tab-btn'), b => b.dataset.tab).filter(Boolean))];
        for (const tab of tabs.length ? tabs : [null]) steps.push({
            frames: 8,
            open: () => { help.classList.add('ui-prewarm'); setHelpPopupOpen(true); if (tab && typeof setHelpTab === 'function') setHelpTab(tab); },
            close: () => { setHelpPopupOpen(false); help.classList.remove('ui-prewarm'); if (typeof setHelpTab === 'function') setHelpTab('keybinds'); }
        });
    }
    // (The minimap folded and unfolded: the side's new layout, ~80 ms the first time either way. Its button's own
    // handler, main.js; left as the player had it.)
    const mapBtn = document.getElementById('btn-minimap');
    if (mapBtn) steps.push({ frames: 6, open: () => mapBtn.click(), close: () => mapBtn.click() });
    const juke = document.getElementById('jukebox-panel');
    if (juke && !juke.open && typeof juke.showModal === 'function') steps.push({
        frames: 30,
        open: () => { juke.classList.add('ui-prewarm'); juke.showModal(); },
        close: () => { if (juke.open) juke.close(); juke.classList.remove('ui-prewarm'); }
    });
    return steps;
}
function _popupPrewarmClose(P) {
    const cur = P.pop && P.pop[P.popAt];
    if (cur) { try { cur.close(); } catch (err) { console.warn('[renderer] popup prewarm:', err && err.message || err); } }
    P.popAt = P.pop ? P.pop.length : 0;
}
function _selPrewarmClear() {
    selectedUnits = []; selectedEntities = []; activeSubGroups = {};
    if (typeof updateInfoPanel === 'function') updateInfoPanel();
}
function _maybePrewarmSelection() {
    const P = _selPrewarm || (_selPrewarm = { stage: 0, frames: 0, done: false });
    if (P.done || !gameStarted) return;
    P.last = performance.now();
    const overlay = document.getElementById('match-load-overlay');
    const loading = !!overlay && overlay.style.display !== 'none';
    if (P.stage === 0) {
        // (Not once play shows: a selection the player did not make would flash.)
        if (!loading) { P.done = true; return; }
        if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) return;
        if (typeof simClientCurrentUnitVis === 'function' && !simClientCurrentUnitVis()) return;
        if (selectedUnits.length || selectedEntities.length || typeof selectInfoPanelPlayerRoster !== 'function') { P.done = true; return; }
        try { if (!selectInfoPanelPlayerRoster('all-owned', 'total', 'all')) { P.done = true; return; } } catch (err) { P.done = true; console.warn('[renderer] selection prewarm:', err && err.message || err); return; }
        P.stage = 1; P.frames = 0;
        return;
    }
    P.frames++;
    if (P.stage === 1) {
        // (Its frames drawn: the info pack's answer comes back within a few, at most ~1 s.)
        const packed = typeof _ipk === 'undefined' || _ipk.state !== 2 || _ipk.rowsSeq === _ipk.seq;
        if (loading && (P.frames < 8 || (!packed && P.frames < 90))) return;
        P.held = P.frames; P.heldLoading = loading; P.packed = packed;
        _selPrewarmClear();
        P.stage = 2; P.frames = 0;
        // (Then the bottom bar's first uses: bottom_bar.js bottomBarPrewarmTargets.)
        const T = typeof bottomBarPrewarmTargets === 'function' ? bottomBarPrewarmTargets() : {};
        // (As a player uses it: a type selected (right click), then its menu (click); the info panel and the menu show
        // the selection. Each category's first thing: their menus' sections differ.)
        P.steps = (T.menus || []).slice();
        P.step = -1;
        return;
    }
    if (P.stage === 2) {
        // (A step held 8 frames, a selection until the info pack answered (~1 s at most). Ended at once if play shows.)
        const packed = typeof _ipk === 'undefined' || _ipk.state !== 2 || _ipk.rowsSeq === _ipk.seq;
        const cur = P.steps[P.step];
        if (loading && cur && (P.frames < 8 || (!packed && P.frames < 90))) return;
        const next = loading ? P.steps[++P.step] : null;
        try {
            if (cur) { _selPrewarmClear(); if (!next) bottomBarPrewarmMenu(null); }
            if (next) { bottomBarPrewarmSelect(next); bottomBarPrewarmMenu(next); }
        } catch (err) { console.warn('[renderer] bar prewarm:', err && err.message || err); }
        P.frames = 0;
        if (!next) { if (typeof closeBottomBarMenus === 'function') closeBottomBarMenus(); _selPrewarmClear(); P.stage = 3; }
        return;
    }
    if (P.stage === 3) {
        if (!P.pop) { P.pop = _popupPrewarmSteps(); P.popAt = -1; }
        const cur = P.pop[P.popAt];
        if (loading && cur && P.frames < cur.frames) return;
        _popupPrewarmClose(P);
        const at = P.popAt = cur ? P.pop.indexOf(cur) + 1 : 0, next = loading ? P.pop[at] : null;
        P.frames = 0;
        if (next) { try { next.open(); } catch (err) { console.warn('[renderer] popup prewarm:', err && err.message || err); _popupPrewarmClose(P); P.stage = 4; } return; }
        P.stage = 4;
        return;
    }
    if (P.frames >= 4 || !loading) P.done = true;
}
function _maybePrewarm3DView(renderer3d) {
    // (The panel canvases, in every mode (2D draws its sprites through the same atlas), under the loading overlay.)
    if (gameStarted && renderer3dPanelsMade < RENDERER3D_PANEL_COUNT) {
        const ov = document.getElementById('match-load-overlay');
        if (ov && ov.style.display !== 'none') { try { if (typeof prewarmTowerIconSprites === 'function') prewarmTowerIconSprites(); prewarm3DPanelPool(renderer3d); } catch (err) { renderer3dPanelsMade = RENDERER3D_PANEL_COUNT; console.warn('[renderer] panel prewarm:', err && err.message || err); } }
    }
    const done = _view3DPrewarmed && _view3DPrewarmed.renderer === renderer3d ? _view3DPrewarmed : null;
    if ((done && done.units) || renderDimensionMode !== '2d' || !gameStarted) return;
    const overlay = document.getElementById('match-load-overlay');
    if (!overlay || overlay.style.display === 'none') return;
    if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) return;
    // (The structure groups' kernel first: the frame draws their middle models with it, renderer3d.js.)
    if (typeof renderer3dStructKernelBusy === 'function' && renderer3dStructKernelBusy()) return;
    renderDimensionMode = '3d';
    try {
        const snapshot = build3DFrameData(false);
        const units = !!(snapshot.columnLayers && snapshot.columnLayers.units);
        if (done && !units) return;
        _view3DPrewarmed = { renderer: renderer3d, units };
        if (!done && typeof renderer3d.prewarmPrograms === 'function') renderer3d.prewarmPrograms();
        prewarm3DTopTextures();
        renderer3d.setGraphicsOptions(graphicsOptions);
        renderer3d.render(snapshot);
    } catch (err) {
        _view3DPrewarmed = { renderer: renderer3d, units: true };
        console.warn('[renderer] 3D view prewarm failed:', err && err.message || err);
    } finally {
        renderDimensionMode = '2d';
    }
}

// The match's views drawn once while it loads (under its overlay, before play). First screens with every picture and
// model there is, side by side (_viewSweepGallery). Then the camera over the map's structures,
// densest parts first, a frame a view, for up to VIEW_SWEEP_VIEWS and VIEW_SWEEP_MS (the GPU's time is not in that:
// with every picture made first, ~400 views of a 300k battle fitted, 15 s of loading). What a view's first sight makes is made then: the
// structures' scene objects and panels (VIEW_SWEEP_BUILDS a frame), the GPU images, the code's compiled
// paths. Last, the player's own start view in 3D turned all the way round in VIEW_SWEEP_TURNS steps: the first
// turn of the camera in play had a 107-162 ms frame (a 300k battle), its panels made then. (VIEW_SWEEP_MS: of its frames' own build and draw time.) In play, a camera's first sweep over a base had 6-13 frames over 33 ms (max 40-80 ms); later sweeps none.
// The camera is set for the frame only (_viewSweepRestore after it): the player's camera is not moved. Once a match
// (main.js startGame resets it).
// (At most VIEW_SWEEP_WALL_MS in all: the match, every player's, starts once it is done.)
const VIEW_SWEEP_WALL_MS = 15000, VIEW_SWEEP_MS = 2500, VIEW_SWEEP_VIEWS = 12, VIEW_SWEEP_ZOOM = 1.2, VIEW_SWEEP_BUILDS = 48, VIEW_SWEEP_TURNS = 24;
let _viewSweep, _viewSweepSaved; perMatch(() => { _viewSweep = null; _viewSweepSaved = null; });
function viewSweepReset() { _viewSweep = null; }
// (Whether the overlay's hide should wait for it: as selectionPrewarmBusy, until ~4 s pass with no frame drawn.)
function viewSweepBusy() {
    const P = _viewSweep;
    if (!P || P.done || !gameStarted) return false;
    const now = performance.now();
    if (!P.t0) P.t0 = now;
    if (now - Math.max(P.t0, P.last || 0) > 4000) { _viewSweepEnd(P); return false; }
    return true;
}
function _viewSweepEnd(P) {
    if (P.gallery && P.gallery.ms === undefined) clearCombatFx();
    P.done = true;
}
function _viewSweepPlan(zoom) {
    const vw = Math.max(TILE, viewW / Math.max(0.05, zoom)), vh = Math.max(TILE, viewH / Math.max(0.05, zoom));
    const cw = Math.max(4, Math.floor(vw / TILE)), ch = Math.max(4, Math.floor(vh / TILE));
    const nx = Math.ceil(GRID_W / cw), ny = Math.ceil(GRID_H / ch), count = new Uint32Array(nx * ny);
    const add = (gx, gy) => { if (gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H) count[Math.floor(gy / ch) * nx + Math.floor(gx / cw)]++; };
    for (const L of [towers, barracks, collectorSpawners, goldMines, astarMines]) for (const s of L) if (s) add(s.gx | 0, s.gy | 0);
    if (typeof getCellItemsRowMajor === 'function') for (const it of getCellItemsRowMajor()) if (it) add(it.gx | 0, it.gy | 0);
    const cells = [];
    for (let i = 0; i < count.length; i++) if (count[i] > 0) cells.push(i);
    cells.sort((a, b) => count[b] - count[a] || a - b);
    // (Camera positions: its top-left, a cell's view centred on the cell.)
    return cells.map(i => [((i % nx) + 0.5) * cw * TILE - vw / 2, (Math.floor(i / nx) + 0.5) * ch * TILE - vh / 2]);
}
// Screens of the pictures and models there are, side by side, drawn as any frame's objects: the models of every building,
// item and unit type in each team's colours with their plain pictures, then each different close-up picture of the map's
// buildings, mines and floor items as they look now (bars, turret angle, level), on its model, the nearest to the start
// view first, for as many as the cache keeps beside play's own. Then the types' screens again at every zoom from the
// closest to the farthest (_viewSweepZooms), over the map as it is at that zoom: every detail level, of these models and
// of the map's own GPU-drawn units and buildings. With them a few looks of every kind
// of thing on the map (_viewSweepLook) and every effect (_viewSweepEffects, _viewSweepShots). All of it in 2D, then in 3D; at most VIEW_SWEEP_SCREEN a screen, a
// screen a frame.
const VIEW_SWEEP_SCREEN = 96;
function _viewSweepZooms() {
    const least = typeof getMinCameraZoom === 'function' ? getMinCameraZoom() : Math.min(viewW / WORLD_W, viewH / WORLD_H, 1), Z = [VIEW_SWEEP_ZOOM];
    for (let z = 4; z > least; z /= 1.6) Z.push(z);
    Z.push(least);
    return Z;
}
// A thing as it could look: a copy over it with its own energy, queue, label, angle and status (n: which), drawn by the
// thing's own code. Nothing is written to the thing (its picture's memory is the copy's own).
const VIEW_SWEEP_LOOKS = 8, _VIEW_SWEEP_WORK = ['RETURNING_FOR_GOLD', 'MOVING_TO_BUILD', 'BUILDING_IN_PLACE', 'RESEARCHING', 'HEALING', ''];
function _viewSweepLook(thing, n, isUnit) {
    const own = { _r3dSig: null, _r3dTex: null }, k = n % VIEW_SWEEP_LOOKS, max = Number(thing.maxEnergy) || 100;
    own.energy = max * (n % 25) / 24;
    if (isUnit) {
        own.carryingValue = n & 1; own.workerState = _VIEW_SWEEP_WORK[n % _VIEW_SWEEP_WORK.length]; own.researcherHasMaterial = !!(n & 1);
    } else {
        own.spawnCooldown = 100; own.spawnTimer = 100 * (n * 7 % 26) / 25; own._qN = k < 5 ? 1 : 0;
        own._labelText = () => 'L' + (1 + n % 40);
        own.angle = (n % 32) / 16 * Math.PI;
        own.underConstruction = k === 1; own.isUpgrading = k === 2;
        own.stackingWorkRequired = k === 3 ? 100 : 0; own.stackingWorkDone = 100 * (n * 3 % 25) / 24;
        own.attackFlash = k === 7 ? 1 : 0;
    }
    own.burning = k === 3 ? 1 : 0; own.frozen = k === 4 ? 1 : 0; own.poisoned = k === 5 ? 1 : 0; own.wet = k === 6 ? 1 : 0;
    own._energyBlockedUntil = k === 7 ? Infinity : 0;
    const d = {}; for (const f in own) d[f] = { value: own[f], writable: true, configurable: true, enumerable: true };
    return Object.create(thing, d);
}
// Every attack, shot and hit in every style, at four points of its time, around the view's middle: written to the
// effects' ring as play does, so the real code draws them (near, far and a tower's volleys). Cleared at the end.
function _viewSweepEffects() {
    if (typeof recordCombatFx !== 'function' || typeof _FX_DURATION === 'undefined') return;
    clearCombatFx();
    const cx = camera.x + viewW / camera.zoom / 2, cy = camera.y + viewH / camera.zoom / 2, styles = Object.keys(COMBAT_FX_STYLE), scale = Math.max(.25, TICK_RATE / 20);
    let i = 0;
    const put = (kind, style, phase, dur, src) => {
        const a = i++ * 2.399, r = TILE * (.6 + (i % 12) * .28), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, o = combatFxHead * COMBAT_FX_STRIDE;
        recordCombatFx(kind, x, y, x + Math.cos(a * 1.7) * TILE * 1.5, y + Math.sin(a * 1.7) * TILE * 1.5, style, src, 0);
        combatFxData[o + 5] = gameTime - dur * scale * phase;
    };
    for (const kind of Object.values(COMBAT_FX)) for (const style of styles) for (const q of [.1, .35, .6, .85]) put(kind, style, q, _FX_DURATION[kind] || 8, 0);
    for (const style of styles) for (const q of [.05, .2, .4, .7]) put(COMBAT_FX.MUZZLE, style, q, 33, -4);
}
// The shots and laser fences the page draws itself, into the frame's own effects.
function _viewSweepShots(snapshot, flat) {
    const B = snapshot.fx || renderer3dFxBatch;
    if (!B || typeof _pushProjectileFx !== 'function') return;
    const cx = snapshot.camera.centerX, cz = snapshot.camera.centerZ, full = _fx.full;
    _fx.batch = B; _fx.full = true;
    try {
        Object.keys(COMBAT_FX_STYLE).forEach((type, i) => { for (let k = 1; k < 4; k++) {
            const px = cx - 6 + i * .8, pz = cz + 3 + k * .5;
            _pushProjectileFx({ type, startX: (px - k) * TILE, startY: pz * TILE, aimDist: 4 * TILE, vx: 8, vy: 0 }, px, pz);
        } });
        for (const laserState of [0, 1]) { const at = (gx, gy) => ({ type: 'laser', gx, gy, x: (gx + .5) * TILE, y: (gy + .5) * TILE, laserState }), a = at(Math.floor(cx) - 3, Math.floor(cz) + 4 + laserState); a.connectedLasers = [at(a.gx + 4, a.gy)]; _pushLaserFenceFx(a); }
        pushStructureActivityFx({ type: 'house', gx: 1, gy: 1 }, cx, cz, .8, '#fff');
        pushUnitMotionFx({ isSnake: true, x: 1, y: 0, prevX: 0, prevY: 0, id: 1 }, cx + 1, cz, .8, 1);
    } finally { _fx.batch = null; _fx.full = full; }
}
function _viewSweepGalleryThings(flat) {
    const A = [], teams = typeof activeTeamIds !== 'undefined' && Array.isArray(activeTeamIds) ? activeTeamIds : [], plain = R3D_PLAIN_STATUS;
    const add = (modelKey, owner, size, height, picture, more) => A.push({ modelKey, owner, size, height, picture, more });
    for (const [type, def] of Object.entries(BASE_CARD_TYPES)) for (const o of def ? teams : []) {
        if (def.target === 'wall') add('tower_' + type, o, 0.82, 1.05, () => get3DBuildingTopTexture('tower', o, { subtype: type, color: def.color, angle: 0, angleKey: _quantizeTowerAngleIndex(0), active: true, status: plain, statusKey: '' }));
        else if (def.target !== 'floor') continue;
        else if (_RALLY_SPAWNER_TYPES.has(type) && type !== 'barrack') add('spawner_' + type, o, 0.95, get3DStructureModelHeight(type), () => get3DBuildingTopTexture(_r3dSpawnerTopKind(type), o, { subtype: type, status: plain, statusKey: '' }), { statusTextureCanvas: get3DWorkshopSignTexture(type) });
        else if (type.startsWith('barrack_')) { const unitType = type.slice(8); add('barrack_' + unitType, o, 0.98, get3DStructureModelHeight('barrack'), () => get3DBuildingTopTexture('barrack', o, { subtype: unitType, color: (BASE_UNIT_STATS[unitType] || BASE_UNIT_STATS.norm).color, status: plain, statusKey: '' })); }
        else add('item_' + type, o, 0.84, type === 'house' ? 0.82 : 0.72, () => get3DTopTextureForFloorItem({ type }, plain));
    }
    for (const type of Object.keys(BASE_UNIT_STATS)) for (const o of teams) add('unit_' + type, o, 0.5, 0.72, () => get3DUnitTopTexture(type, o), { renderShape: 'cylinder', weaponType: getUnit3DWeaponType({ unitType: type }), isFlying: !!BASE_UNIT_STATS[type].isFlying, isWorker: /_unit$|collector$/.test(type) });
    // (The map's own, by distance.)
    const cx = (camera.x + viewW / camera.zoom / 2) / TILE, cy = (camera.y + viewH / camera.zoom / 2) / TILE, M = [];
    const put = (s, modelKey, size, height, picture, thing = null, tower = false) => { if (s && !s.dead) M.push({ thing, tower, d: (s.gx - cx) ** 2 + (s.gy - cy) ** 2, modelKey, owner: s.owner, size, height, picture, own: true }); };
    for (const t of towers) { const portal = String(t && t.type || '').startsWith('cloud'); put(t, 'tower_' + (t && t.type || 'base'), portal ? 0.96 : 0.82, 1.05, () => get3DExact2DTexture(t, false, !flat && !portal), t, true); }
    for (const s of collectorSpawners) put(s, 'spawner_' + (s && s.type || 'base'), 0.95, get3DStructureModelHeight(s && s.type), () => get3DExact2DTexture(s), s);
    for (const b of barracks) put(b, 'barrack_' + (b && b.unitType || 'norm'), 0.98, get3DStructureModelHeight('barrack'), () => get3DExact2DTexture(b), b);
    for (const m of goldMines) put(m, m && m.gold > 0 ? 'gold_mine_active' : 'gold_mine_empty', 0.9, 0.35, () => get3DExact2DMineTexture('gold', m.gold));
    for (const m of astarMines) put(m, m && m.astar > 0 ? 'astar_mine_active' : 'astar_mine_empty', 0.9, 0.35, () => get3DExact2DMineTexture('astar', m.astar));
    for (const it of getCellItemsRowMajor()) if (it && typeof it.draw !== 'function') put(it, 'item_' + (it.type || 'floor'), 0.84, it.type === 'house' ? 0.82 : 0.14, () => get3DExact2DFloorTexture(it, it.owner));
    M.sort((a, b) => a.d - b.d);
    // (The looks: of one thing of each model and team there is on the map.)
    const L = [], models = new Set(); let n = 0;
    for (const t of M) {
        const key = t.modelKey + ':' + t.owner;
        if (!t.thing || models.has(key) || models.size >= 96) continue;
        models.add(key);
        for (let k = 0; k < VIEW_SWEEP_LOOKS; k++, n++) { const look = _viewSweepLook(t.thing, n, false), portal = String(look.type || '').startsWith('cloud'); L.push({ ...t, picture: () => get3DExact2DTexture(look, false, t.tower && !flat && !portal) }); }
    }
    const step = Math.max(1, Math.floor(units.length / 4000)), U = new Set();
    for (let i = 0; i < units.length; i += step) {
        const u = units[i], key = u && u.unitType + ':' + u.owner;
        if (!u || u.dead || U.has(key) || U.size >= 96) continue;
        U.add(key);
        for (let k = 0; k < VIEW_SWEEP_LOOKS; k++, n++) { const look = _viewSweepLook(u, n, true);
            L.push({ modelKey: 'unit_' + u.unitType, owner: u.owner, size: 0.5, height: 0.72, own: true, picture: () => get3DExact2DTexture(look, true), more: { renderShape: 'cylinder', weaponType: getUnit3DWeaponType(u), isFlying: !!u.isFlying, isWorker: !!u.isWorker } }); }
    }
    for (let l = 1; l <= 100; l++) _getUnitLevelTextSprite('L' + l);
    return [A, L.concat(M)];
}
function _viewSweepGallery(snapshot, G) {
    const flat = G.mode === '2d', objects = [], end = performance.now() + 40, cols = Math.ceil(Math.sqrt(VIEW_SWEEP_SCREEN * 2)), rows = Math.ceil(VIEW_SWEEP_SCREEN / cols);
    const x0 = snapshot.camera.centerX - cols / 2, z0 = snapshot.camera.centerZ - rows / 2, most = RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX - RENDERER3D_PANEL_POOL_MAX;
    objects.flat2d = flat;
    try {
        if (!G.things) { const [A, M] = _viewSweepGalleryThings(flat); G.types = A.length; G.things = A.concat(M); G.i = 0; G.seen.clear(); }
        renderer3dExactTextureBuildsRemaining = renderer3dExactTextureTimeRemaining = renderer3dExactUnitTextureBuildsRemaining = renderer3dExactUnitTextureTimeRemaining = Infinity;
        const last = G.zoom ? G.types : G.things.length;
        while (objects.length < VIEW_SWEEP_SCREEN && G.i < last && performance.now() < end) {
            const t = G.things[G.i++];
            if (t.own && renderer3dExact2DTextureCache.size >= most) { G.i = last; break; }
            const c = t.picture();
            if (!c || (t.own && G.seen.has(c))) continue;
            G.seen.add(c);
            const n = objects.length, colour = get3DRenderOwnerColor(t.owner);
            push3DRenderObject(objects, { modelKey: t.modelKey, x: x0 + n % cols + 0.5, y: 0, z: z0 + Math.floor(n / cols) + 0.5, scaleX: t.size, scaleY: t.height, scaleZ: t.size, rotationY: 0,
                preserveModelHeight: true, tint: colour, sideTint: colour, alpha: 1, lightLevel: 1, topTextureKey: c._renderer3DExactKey || 'gallery:' + t.modelKey + ':' + t.owner, topTextureCanvas: c, ...t.more });
        }
        _viewSweepShots(snapshot, flat);
    } catch (err) { G.failed = String(err && err.stack || err); console.warn('[renderer] gallery:', err && err.message || err); }
    G.screens++;
    // (The next zoom, the next dimension, or the end.)
    if (G.failed) G.done = true;
    else if (G.i >= (G.zoom ? G.types : G.things.length)) {
        G.i = 0;
        if (++G.zoom >= G.zooms.length) { G.zoom = 0; G.things = null; if (flat) G.mode = '3d'; else G.done = true; }
    }
    snapshot.objects = objects; snapshot.flatBatch = null; snapshot.staticLayer = null; snapshot.unitLayer = null;
}
function _maybeViewSweep() {
    _viewSweepSaved = null;
    const P = _viewSweep || (_viewSweep = { stage: 0, done: false });
    if (P.done || !gameStarted) return;
    P.last = performance.now();
    const overlay = document.getElementById('match-load-overlay');
    if (!overlay || overlay.style.display === 'none') { P.done = true; return; }
    if (typeof simClientWorldReady === 'function' && !simClientWorldReady()) return;
    if (typeof simClientCurrentUnitVis === 'function' && !simClientCurrentUnitVis()) return;
    if (P.stage === 0) {
        // (At a zoom where structures are drawn as their near models (UNIT_DETAIL_MIN_PX), whatever the start view's.)
        P.zoom = Math.max(camera.zoom, VIEW_SWEEP_ZOOM);
        try { P.views = _viewSweepPlan(P.zoom); } catch (err) { P.done = true; console.warn('[renderer] view sweep:', err && err.message || err); return; }
        P.stage = 1; P.i = 0; P.start = performance.now(); P.spent = 0; P.at = [];
    }
    if (performance.now() - P.start > VIEW_SWEEP_WALL_MS) { _viewSweepEnd(P); return; }
    const G = P.gallery || (P.gallery = { mode: '2d', zooms: _viewSweepZooms(), zoom: 0, things: null, types: 0, i: 0, seen: new Set(), screens: 0, done: false });
    if (!G.done) {
        const z = G.zooms[G.zoom], x = camera.x + (viewW / camera.zoom - viewW / z) / 2, y = camera.y + (viewH / camera.zoom - viewH / z) / 2;
        _viewSweepSaved = { x: camera.x, y: camera.y, zoom: camera.zoom, t: performance.now(), mode: renderDimensionMode, gallery: G };
        camera.x = x; camera.y = y; camera.zoom = z; renderDimensionMode = G.mode;
        if (G.i === 0) _viewSweepEffects();
        return;
    }
    if (G.ms === undefined) { clearCombatFx(); G.ms = Math.round(P.spent); P.spent = 0; }
    // (Its own frames' time: the other load-time prewarms share the first frames (the panel pool's, ~1.5 s).)
    if (P.turn === undefined && (P.i >= Math.min(P.views.length, VIEW_SWEEP_VIEWS) || P.spent > VIEW_SWEEP_MS)) { P.shown = P.i; P.turn = 0; }
    if (P.turn >= VIEW_SWEEP_TURNS) { P.done = true; return; }
    P.at.push(Math.round(performance.now() - P.start));
    if (P.turn !== undefined) {
        const R = renderer3dInstance;
        _viewSweepSaved = { x: camera.x, y: camera.y, zoom: camera.zoom, t: performance.now(), mode: renderDimensionMode, R, yaw: R.orbitYaw };
        renderDimensionMode = '3d';
        R.orbitYaw += ++P.turn / VIEW_SWEEP_TURNS * 2 * Math.PI;
        return;
    }
    const [x, y] = P.views[P.i++];
    _viewSweepSaved = { x: camera.x, y: camera.y, zoom: camera.zoom, t: performance.now(), mode: renderDimensionMode };
    camera.x = x; camera.y = y; camera.zoom = P.zoom;
    // (The first two views, the densest, in the other dimension: a program's first draw with its real buffers is a
    // vertex shader of its own on ANGLE / D3D11 (their integer columns), compiled by the GPU process then: 30-95 ms each
    // at the first zoom in a match's other dimension (2D's bars and labels), its frame held up so long. The last views
    // in the match's own: its panels as it draws them.)
    if (P.i <= 2 && P.views.length > 2) renderDimensionMode = renderDimensionMode === '2d' ? '3d' : '2d';
}
function _viewSweepRestore() {
    if (!_viewSweepSaved) return;
    camera.x = _viewSweepSaved.x; camera.y = _viewSweepSaved.y; camera.zoom = _viewSweepSaved.zoom;
    if (_viewSweepSaved.mode) renderDimensionMode = _viewSweepSaved.mode;
    if (_viewSweepSaved.R) _viewSweepSaved.R.orbitYaw = _viewSweepSaved.yaw;
    if (_viewSweep) _viewSweep.spent += performance.now() - _viewSweepSaved.t;
    _viewSweepSaved = null;
}

// LOW-LATENCY FULLSCREEN. In fullscreen each frame is copied into a low-latency (desynchronized) 2D canvas over the
// WebGL one, which is hidden then; windowed, the WebGL canvas is shown as it is. Why: in fullscreen on a display slower
// than the browser's frame clock (the 60 Hz TV beside the 120 Hz screen) the browser's own presentation drops to the
// display's rate ~5.5 s in, its frame queue full: 64-72 ms from an input to its frame. A low-latency canvas keeps it at
// its fast rate (TV, real fullscreen: 120 frames/s, 40 ms). The WebGL context itself low-latency (desynchronized, as
// before: ?desync=1) did that too, but windowed on the 120 Hz screen its present blocked the GPU process 12-15 ms
// now and then: ~0.7 frames a second missed (25 ms) in motion, against 0.1 with a plain canvas. A context cannot change
// that attribute, and making a new one costs ~1 s (its shaders); the copy is ~0.5 ms of GPU a frame, fullscreen only.
// ?lowcopy=0: never.
let _llCopy = null;
const _llCopyEnabled = (() => { try { return new URLSearchParams(location.search).get('lowcopy') !== '0'; } catch { return true; } })();
// (The page's fullscreen or the browser's (F11): display-mode. Not by the window's size: a window as tall as its screen
// is not fullscreen, and there the copy's canvas missed frames as the WebGL one did.)
let _fsQuery = null;
function _isFullscreenNow() {
    if (document.fullscreenElement) return true;
    if (!_fsQuery && typeof matchMedia === 'function') _fsQuery = matchMedia('(display-mode: fullscreen)');
    return !!(_fsQuery && _fsQuery.matches);
}
function _lowLatencyCopyFrame(R) {
    const want = _llCopyEnabled && R && R.enabled && R.canvas.parentNode && !R.desync && _isFullscreenNow();
    if (!want) {
        if (_llCopy && _llCopy.on) { _llCopy.canvas.style.display = 'none'; if (R) R.canvas.style.visibility = ''; _llCopy.on = false; }
        return;
    }
    if (!_llCopy) {
        const c = document.createElement('canvas');
        c.setAttribute('aria-hidden', 'true');
        c.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;display:none';
        const g = c.getContext('2d', { desynchronized: true, alpha: false });
        R.canvas.parentNode.insertBefore(c, R.canvas.nextSibling);
        _llCopy = { canvas: c, g, on: false };
    }
    const L = _llCopy, c = L.canvas, s = R.canvas;
    // (A new renderer (its context restored): over its canvas.)
    if (c.previousSibling !== s) { s.parentNode.insertBefore(c, s.nextSibling); L.on = false; }
    if (c.width !== s.width || c.height !== s.height) { c.width = s.width; c.height = s.height; }
    if (c.style.width !== s.style.width) c.style.width = s.style.width;
    if (c.style.height !== s.style.height) c.style.height = s.style.height;
    L.g.drawImage(s, 0, 0);
    if (!L.on) { c.style.display = 'block'; s.style.visibility = 'hidden'; L.on = true; }
}

function processRenderFrame(timestamp) {
    if (!ctx || !canvas || !bgCtx || !minimapCtx) {
        ensureRenderContextsInitialized();
        return;
    }
    // (The menu's new map size is set before its world is made (startSoloGame
    // waits for the models between): the last world under the new size is no
    // picture, and its rows do not fit the new grids.)
    if (!gameStarted && grid.length && (grid.length !== GRID_H || grid[0].length !== GRID_W)) return;

    // _frameSimLeadMs: how far this frame's time is past the simulation
    // clock (the loop runs ticks after drawing, see _runLoopFrame).
    tickAlpha = (typeof simClientActive === 'function' && simClientActive())
        ? simClientTickAlpha(timestamp)
        : Math.max(0, Math.min((_tickAccumulator + _frameSimLeadMs) / netSimulationTickMs(), 1));
    updateCamera(timestamp);
    _applyRenderCameraSnap();
    let dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let renderer3dSnapshot = null;
    let renderer3d = ensure3DRendererInitialized();
    if (renderer3d) {
        _maybePrewarm3DView(renderer3d);
        _maybePrewarmSelection();
        // (Guarded: some tests load this function alone.)
        if (typeof _maybeViewSweep === 'function') _maybeViewSweep();
        try {
            renderer3dSnapshot = build3DFrameData(renderDimensionMode === '2d');
            if (seatsArena()) seatsOverlays(renderer3dSnapshot);
            if (typeof _viewSweepSaved !== 'undefined' && _viewSweepSaved && _viewSweepSaved.gallery) _viewSweepGallery(renderer3dSnapshot, _viewSweepSaved.gallery);
            renderer3d.setGraphicsOptions(graphicsOptions);
            if (typeof renderer3d.gpuTimerBegin === 'function') renderer3d.gpuTimerBegin();
            try { renderer3d.render(renderer3dSnapshot); }
            finally { if (typeof renderer3d.gpuTimerEnd === 'function') renderer3d.gpuTimerEnd(); }
        } finally { if (typeof _viewSweepRestore === 'function') _viewSweepRestore(); }
        if (typeof _lowLatencyCopyFrame === 'function') _lowLatencyCopyFrame(renderer3d);
        drawMinimap();
    } else {
        draw();
    }
    _overlayDrawStart = performance.now();
    drawInteractionOverlay(renderer3dSnapshot);
    _overlayDrawMs = performance.now() - _overlayDrawStart;
    _lastOverlaySnapshot = renderer3dSnapshot;
    flushTickUiRequests();
    // (An army's unit counts for the bars and the panel: a slice a frame.)
    if (typeof frameUnitSummaryStep === 'function') frameUnitSummaryStep();
    updateHUD();
    updateControlGroupBar();

    // FPS counter
    _fpsFrameCount++;
    if (timestamp - _fpsLastTime >= 1000) {
        _fpsDisplay = Math.round(_fpsFrameCount * 1000 / (timestamp - _fpsLastTime));
        _fpsFrameCount = 0; _fpsLastTime = timestamp;
    }
    // The periodic UI writes (the info panel, the bottom bar, the build menu) one a frame: on clocks of the same
    // period they fell into the same frame, whose style / layout / paint was all of theirs (~15 ms in a battle
    // with a big selection, four times a second); one that comes due with another waits a frame.
    const uiNow = Number.isFinite(timestamp) ? timestamp : performance.now();
    let uiWrote = _refreshInfoPanelPeriodic(uiNow) === true;
    if (typeof updateBottomBar === 'function') uiWrote = updateBottomBar(uiNow, uiWrote) === true || uiWrote;
    // Refresh the build menu every ~30 frames (the info panel on its own clock).
    if (++_buildMenuRefreshCounter >= 30 && !(uiWrote && _buildMenuNeedsRefresh)) {
        _buildMenuRefreshCounter = 0;
        if (_buildMenuNeedsRefresh) updateBuildMenu();
    }
    // Refresh minimap static layer every ~30 frames on a different phase.
    if (++_minimapRefreshCounter >= 30) {
        _minimapRefreshCounter = 0;
        commitStaticCaches(false, 'minimap');
    }
    // Refresh combined background/static terrain every ~30 frames on a third phase.
    // (Not while the GPU draws the ground's tiles: the 2D background is not shown.)
    if (++_backgroundCacheRefreshCounter >= 30) {
        _backgroundCacheRefreshCounter = 0;
        if (!_groundTilesActive) commitStaticCaches(false, 'background');
    }
}

// FRAME LOOP
// One steady frame clock drives drawing, camera and unit interpolation:
// the browser frame's rAF timestamp (vsync aligned). Camera and units
// therefore move by the same amount every frame, even when a frame
// starts a little late, which is what makes panning look locked.
//
// Game ticks run right after a frame is drawn, in their own task, for the
// ticks due by the NEXT frame. A long tick then falls in the gap between
// frames instead of delaying the frame that was about to be shown, and the
// interpolation is exactly what running the tick before the next frame gives.
//
// Frames are always queued again, even after an error, so one bad frame
// cannot freeze the game.
function _scheduleSimulationUpTo(time) {
    if (!(time > _simTargetTime)) return;
    _simTargetTime = time;
    if (_simTaskPosted) return;
    _simTaskPosted = true;
    _simChannel.port2.postMessage(0);
}

let _frameSimLeadMs = 0;
let _frameClock = 0;
let _rafLastTs = 0;
let _rafIntervalMs = 1000 / 60;
const _rafDeltas = [];
const _rafSortScratch = new Float64Array(16);
let _simTargetTime = 0;
let _simTaskPosted = false;
const _simChannel = new MessageChannel();
_simChannel.port1.onmessage = () => {
    _simTaskPosted = false;
    let t0 = performance.now();
    try { processVisibleSimulationFrame(_simTargetTime); } catch (err) { reportRuntimeError('frame', err); }
    let simMs = performance.now() - t0;
    _simMsEma += (simMs - _simMsEma) * 0.1;
};
// Headless runs (Node): a port with a handler would keep the process alive
// (assigning onmessage references it, so this comes after).
if (_simChannel.port1.unref) { _simChannel.port1.unref(); _simChannel.port2.unref(); }

// Browser frame interval: median of the last 15 gaps, ignoring stalls.
// Steady gaps also teach the display's refresh rate (see getDisplayRefreshRate).
let _rafDisplayKey = '';
// The last 15 browser frames came evenly spaced.
let _rafSteady = false;
// The gap before the latest browser frame (ms).
let _rafLastGapMs = 0;

function _noteRafTimestamp(ts) {
    let key = _displayKey();
    if (key !== _rafDisplayKey) {
        // Another display: learn its frame interval afresh.
        _rafDisplayKey = key;
        _rafDeltas.length = 0;
        _rafLastTs = 0;
    }
    if (_rafLastTs) {
        let d = ts - _rafLastTs;
        if (d > 2 && d < 60) {
            _rafDeltas.push(d);
            if (_rafDeltas.length > 15) _rafDeltas.shift();
            // (Sorted in place into a reused array: a copy and a comparator
            // every frame were garbage for the page's scavenges.)
            let m = _rafDeltas.length, sorted = _rafSortScratch;
            for (let i = 0; i < m; i++) { let v = _rafDeltas[i], j = i; while (j > 0 && sorted[j - 1] > v) { sorted[j] = sorted[j - 1]; j--; } sorted[j] = v; }
            _rafIntervalMs = sorted[m >> 1];
            _rafSteady = m >= 15 && !document.hidden && sorted[11] - sorted[3] < _rafIntervalMs * 0.12;
            if (_rafSteady) _learnDisplayRefreshRate(1000 / _rafIntervalMs);
        }
    }
    _rafLastTs = ts;
}

function _runLoopFrame(time, nextTime) {
    time = Math.max(time, _frameClock);
    _frameClock = time;
    _lastRenderFrameAt = performance.now();
    if (typeof simClientAutoBeat === 'function') simClientAutoBeat(_lastRenderFrameAt);
    _frameSimLeadMs = gameStarted && !gameOver && !document.hidden ? Math.max(0, time - _lastTickTime) : 0;
    try { processRenderFrame(time); } catch (err) { reportRuntimeError('render', err); }
    _frameSimLeadMs = 0;
    try { updateCameraSlide(time); } catch (err) { reportRuntimeError('render', err); }
    // The slide starts from the drawn (snapped) camera; the camera itself
    // goes back to its exact position.
    _restoreRenderCameraSnap();
    let renderMs = performance.now() - _lastRenderFrameAt;
    _renderMsEma += (renderMs - _renderMsEma) * 0.1;
    _scheduleSimulationUpTo(Math.max(time, nextTime));
}

let _frameCapCredit = 0;
let _frameCapLastTs = 0;

// PRESENTATION QUEUE GUARD
// A window that covers its screen is, a few seconds in (when the browser's
// own fullscreen notice has gone), shown by the display directly, at the
// display's own refresh rate. When that rate is below the rate the browser
// makes frames at (a 60 Hz TV beside a 120 Hz monitor: the browser paces
// every window by one clock), more frames are made than can be shown, the
// queue between the browser and the display fills, and the browser then
// makes exactly as many as are shown: the queue stays full, and every
// frame waits its whole length before it is seen. The game turns sluggish
// at that moment and stays so. Measured on such a pair
// (.claude/real_fullscreen_probe.cjs, a real Edge window on the TV; the
// browser's Event Timing, an input to the frame with its effect
// presented): 24 ms before, 64-72 ms after, for good.
//
// The queue empties when fewer frames are made than shown, by everything
// on the page: the game's frames, the camera slide (a compositor animation:
// a frame per browser frame whatever the game draws), CSS animations, the
// build preview redrawn on mouse moves. A lower pace (97%) keeps it empty
// but shows two frames a second twice: a hitch the eye catches. So the
// pace is the display's own, exactly, and the queue is watched instead:
// while it is empty the browser's frames come at their fast rate (two per
// display frame here, every second one drawn); the moment a frame waits in
// it they come at the display's rate. Then ONE frame is left out, which
// takes one frame out of the queue, and so on, PRESENT_GUARD_SKIP_GAP_MS
// apart, until they come fast again. Two clocks that differ by a thousandth
// cost a frame every quarter minute; nothing is paced down.
//
// What is seen from here, to begin with: the browser's frames, which came
// fast and even, come at a lower common display rate, even again, with the
// page far from busy. That rate is the display's, kept while the window
// covers this screen; the camera slide and CSS animations stop
// (body.present-paced), the build preview is drawn with the frames. A
// browser that simply runs at the lower rate (leaving frames out does not
// bring the fast ones back) is left alone after PRESENT_GUARD_GIVE_UP
// tries: there is nothing to empty.
const PRESENT_GUARD_DETECT_FRAMES = 20, PRESENT_GUARD_SKIP_GAP_MS = 150, PRESENT_GUARD_GIVE_UP = 14;
// (That many of the browser's frames in a row a display frame apart: a page
// hiccup makes one or two such gaps, a frame waiting in the queue makes all.)
let presentGuardSlowRun = 5;
// OFF unless the page is opened with ?presentguard=1. Tried on the pair of
// displays above and judged by eye: every frame left out shows as a hitch,
// and frames drawn on the browser's 120 Hz grid (59.8 a second) never line
// up with a display at 60.01, so some are always left out or shown twice:
// about one every 2.5 s as measured. Half the delay (32 ms for 64-72), but
// the browser's own steady 60 looks better. Kept for another look.
let presentGuardEnabled = (() => { try { return new URLSearchParams(location.search).get('presentguard') === '1'; } catch { return false; } })();
// Frames are paced to this share of the display's rate (1: every display frame).
let presentGuardPace = 1;
const _presentGuard = { key: '', rate: 0, fast: 0, fastRate: 0, slow: 0, slowRun: 0, skips: 0, lastSkipAt: 0, noGain: 0, gaveUp: false };
function _windowCoversScreen() {
    return !!document.fullscreenElement || (window.innerHeight >= screen.height - 4 && window.innerWidth >= screen.width - 4);
}
// True: this browser frame is not drawn (a frame is taken out of the queue).
function _presentGuardStep(ts) {
    const G = _presentGuard, covers = _windowCoversScreen(), key = _displayKey() + (covers ? '|covers' : '');
    if (G.key !== key) { G.key = key; G.rate = G.fast = G.fastRate = G.slow = G.slowRun = G.noGain = 0; G.gaveUp = false; }
    if (!presentGuardEnabled || !covers || !gameStarted || document.hidden || G.gaveUp) { G.rate = G.slow = 0; _presentGuardApply(); return false; }
    if (G.rate > 0) {
        // Paced. A frame waits in the queue: the browser's frames come a
        // display frame apart, not at their fast rate.
        const fastMs = 1000 / G.fastRate, gap = _rafLastGapMs;
        if (gap > 0 && gap < fastMs * 1.3) { G.slowRun = 0; G.noGain = 0; return false; }
        if (!(gap > fastMs * 1.5 && gap < 60)) return false;
        G.slowRun++;
        // (Not for a page busy with its own frame: that is not the queue.)
        if (G.slowRun < presentGuardSlowRun || ts - G.lastSkipAt < PRESENT_GUARD_SKIP_GAP_MS || _renderMsEma + _simMsEma > 1000 / G.rate * 0.4) return false;
        if (++G.noGain > PRESENT_GUARD_GIVE_UP) { G.gaveUp = true; G.rate = 0; _presentGuardApply(); return false; }
        G.lastSkipAt = ts; G.skips++; G.slowRun = 0;
        return true;
    }
    const rate = _snapRefreshRate(1000 / _rafIntervalMs);
    if (_rafSteady && rate > G.fast) G.fast = rate;
    // (Even, at a display rate well under the fast one, the page idle most of each frame.)
    if (_rafSteady && G.fast > 0 && rate >= 24 && rate <= G.fast * 0.8 && _renderMsEma + _simMsEma < _rafIntervalMs * 0.4) G.slow++;
    else G.slow = 0;
    if (G.slow < PRESENT_GUARD_DETECT_FRAMES) return false;
    G.rate = rate; G.fastRate = G.fast; G.slow = G.slowRun = G.noGain = 0;
    G.lastSkipAt = ts; G.skips++;
    _presentGuardApply();
    return true;
}
// The page while the guard paces it: no camera slide (updateCameraSlide), no
// CSS animations or transitions (style.css body.present-paced).
let _presentGuardApplied = false;
function _presentGuardApply() {
    const on = _presentGuard.rate > 0;
    if (on === _presentGuardApplied) return;
    _presentGuardApplied = on;
    if (document.body) document.body.classList.toggle('present-paced', on);
    if (on && _cameraSlideActive) _stopCameraSlide();
}

// ?render=0 (measurement): no frame drawn, the simulation's heartbeat and ticks as on a left-out frame.
const _renderOff = typeof location !== 'undefined' && /[?&]render=0(?:&|$)/.test(location.search);
function _rafLoopFrame(ts) {
    _renderFrameHandle = 0;
    _rafLastGapMs = _rafLastTs ? ts - _rafLastTs : 0;
    _noteRafTimestamp(ts);
    queueRenderFrame();
    if (_renderOff) {
        if (typeof simClientAutoBeat === 'function') simClientAutoBeat(performance.now());
        _scheduleSimulationUpTo(ts + _rafIntervalMs);
        return;
    }
    if (_presentGuardStep(ts)) {
        // (Not drawn; the simulation and its heartbeat go on. The frame left
        // out is one frame fewer: its time is spent, the pacer below does not
        // draw it on the next browser frame instead.)
        let paceMs = 1000 / getTargetFrameRate();
        _frameCapCredit = Math.max(-paceMs, Math.min(_frameCapCredit + (_frameCapLastTs ? ts - _frameCapLastTs : 0), paceMs * 2) - paceMs);
        _frameCapLastTs = ts;
        if (typeof simClientAutoBeat === 'function') simClientAutoBeat(performance.now());
        _scheduleSimulationUpTo(ts + _rafIntervalMs);
        return;
    }
    // Browser faster than the target (say 120 Hz, target 60): draw on the
    // browser frames that keep the target pace, so every drawn frame is shown for
    // the same number of refreshes. Credit follows the real frame times, so
    // a browser frame delayed by a long tick does not shift the pace.
    let targetMs = 1000 / getTargetFrameRate();
    let gap = _frameCapLastTs ? ts - _frameCapLastTs : _rafIntervalMs;
    _frameCapLastTs = ts;
    // (Paced by the presentation queue guard: by time alone, at whatever rate
    // the browser's frames come just now: fast while its queue is empty, at
    // the display's rate while a frame waits in it.)
    let guarded = _presentGuard.rate > 0;
    if (guarded || _rafIntervalMs < targetMs * 0.9) {
        _frameCapCredit = Math.min(_frameCapCredit + gap, targetMs * 2);
        if (_frameCapCredit < targetMs - (guarded ? 1000 / _presentGuard.fastRate : _rafIntervalMs) * 0.5) return;
        // (The part of a target frame drawn early is owed: clamped at zero, a
        // target that is not a whole share of the browser's rate, 50 of 120 or
        // 54 of 60, was never held: every second frame, or every frame, was drawn.)
        _frameCapCredit = Math.max(-targetMs, _frameCapCredit - targetMs);
        _runLoopFrame(ts, ts + targetMs);
        return;
    }
    _frameCapCredit = 0;
    _runLoopFrame(ts, ts + _rafIntervalMs);
}

// Draws one frame now (benchmarks and tools); the loop uses _rafLoopFrame.
function renderFrame(timestamp) {
    let t = Number.isFinite(timestamp) ? timestamp : performance.now();
    _lastRenderFrameAt = performance.now();
    try { processRenderFrame(t); } catch (err) { reportRuntimeError('render', err); }
}

// Frames are drawn in the browser's own frames (requestAnimationFrame) and
// nowhere else. The browser shows a canvas as it is when its frame is
// committed, right after the frame's rAF callbacks: a frame drawn between
// two browser frames (from a timer) is drawn over by the next callback
// before anything is shown. Measured in Edge (.claude/fillin_shown_probe.cjs:
// 150 of 150 presented frames were the callback's). The game used to draw
// such frames when the browser ran slower than the target (Edge a few
// seconds into fullscreen on a display slower than the rate learned for
// it, a 60 Hz TV beside a 120 Hz monitor): half of all frames drawn for
// nothing, the shown one queued behind them on the GPU, and the game
// turned sluggish at that moment. A browser slower than the target is
// simply followed; a faster one is capped (_rafLoopFrame).
//
// Target (Settings > Target FPS): 'auto' follows the refresh rate of the
// display the window is on, or a fixed common rate. The choice is kept per
// display: browsers may run a 60 Hz display at another display's 120 Hz
// (Chromium vsyncs to one display on some multi-monitor setups), which no web
// API reveals, so picking 60 once on that display fixes it for good, while
// other displays keep their own choice.
const FPS_TARGET_CHOICES = [30, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360];
let fpsTargetByDisplay = {};
function normalizeFpsTargetSetting(v) {
    if (v === 'auto') return 'auto';
    let n = Math.round(Number(v));
    return FPS_TARGET_CHOICES.includes(n) ? n : 'auto';
}

function getFpsTargetSetting() {
    let v = fpsTargetByDisplay[_displayKey()];
    return v === undefined ? 'auto' : v;
}

function setFpsTargetSetting(v) {
    v = normalizeFpsTargetSetting(v);
    if (v === 'auto') delete fpsTargetByDisplay[_displayKey()];
    else fpsTargetByDisplay[_displayKey()] = v;
}

function getTargetFrameRate() {
    let v = getFpsTargetSetting();
    let target = v === 'auto' ? getDisplayRefreshRate() : v;
    // (The rate the display itself shows this window at: see the presentation queue guard.)
    return _presentGuard.rate > 0 ? Math.min(target, _presentGuard.rate * presentGuardPace) : target;
}

// Display refresh rate, per display. Browsers slow rAF down (fullscreen,
// battery saver, load) but never run it faster than the display, so the
// fastest steady rate seen on a display is its refresh rate. Displays are told
// apart by their screen geometry, which changes when the window moves to
// another display, and the rates are remembered across page loads so
// fullscreen right after loading still knows a 120 Hz display is 120 Hz.
const LS_DISPLAY_RATES_KEY = 'defence3_display_rates_v1';
const COMMON_REFRESH_RATES = [24, 30, 48, 50, 60, 72, 75, 85, 90, 100, 110, 120, 144, 160, 165, 170, 180, 200, 240, 280, 300, 360, 480];
// Only real display rates (48 Hz and up) count: a steady low frame rate
// under load says nothing about the display.
const MIN_DISPLAY_RATE = 48;
let _displayRates = (() => {
    try {
        let v = JSON.parse(localStorage.getItem(LS_DISPLAY_RATES_KEY) || '{}');
        let out = {};
        if (v && typeof v === 'object') for (let k in v) if (Number(v[k]) >= MIN_DISPLAY_RATE) out[k] = Number(v[k]);
        return out;
    } catch { return {}; }
})();

function _displayKey() {
    let sc = window.screen || {};
    return [sc.availLeft || 0, sc.availTop || 0, sc.width || 0, sc.height || 0, Math.round((window.devicePixelRatio || 1) * 100)].join(',');
}

function _snapRefreshRate(hz) {
    let best = 0;
    for (let r of COMMON_REFRESH_RATES) if (Math.abs(r - hz) <= r * 0.04 && (!best || Math.abs(r - hz) < Math.abs(best - hz))) best = r;
    return best || Math.round(hz);
}

function _learnDisplayRefreshRate(hz) {
    let key = _displayKey();
    let rate = _snapRefreshRate(hz);
    if (rate < MIN_DISPLAY_RATE || !(rate > (Number(_displayRates[key]) || 0))) return;
    _displayRates[key] = rate;
    try { localStorage.setItem(LS_DISPLAY_RATES_KEY, JSON.stringify(_displayRates)); } catch { }
    if (typeof refreshFpsTargetAutoLabel === 'function') refreshFpsTargetAutoLabel();
}

// The learned rate of this display; 60 until one is learned. Never the
// current frame rate itself: under load that drops, and a target following it
// down would cap the frame rate lower and lower.
function getDisplayRefreshRate() {
    return Number(_displayRates[_displayKey()]) || 60;
}

// What the display, the browser and the GPU are doing, for the FPS readout's
// hover text (hud.js): the numbers that tell a busy page from a busy GPU
// from a browser running slower than it did.
function renderDiagnosticsText() {
    const R = renderer3dInstance, r1 = v => Math.round(v * 10) / 10;
    const lines = [`Browser frames: ${r1(1000 / _rafIntervalMs)} per second (display learned as ${getDisplayRefreshRate()} Hz, target ${getTargetFrameRate()})`];
    if (R && R.supported && R.canvas) {
        lines.push(`Drawn at ${R.canvas.width} x ${R.canvas.height}${R.sceneSamples ? ', MSAA x' + R.sceneSamples : ''} for a ${Math.round(viewW)} x ${Math.round(viewH)} view (display scale ${r1(window.devicePixelRatio || 1)}, max render height ${renderMaxHeight || 'none'})`);
        lines.push(R.gpuFrameMs >= 0 ? `GPU per frame: ${r1(R.gpuFrameMs)} ms (recent worst ${r1(R.gpuFrameMsMax)} ms)` : 'GPU per frame: not measurable in this browser');
    }
    if (R && R.gl && R.gl.getContextAttributes && (R.gl.getContextAttributes() || {}).desynchronized) lines.push('Low-latency canvas: on (WebGL)');
    else lines.push('Low-latency canvas: ' + (_llCopy && _llCopy.on ? 'on (fullscreen copy)' : _llCopyEnabled ? 'off (windowed; on in fullscreen)' : 'off'));
    lines.push(`Page per frame: ${r1(_renderMsEma)} ms drawing, ${r1(_simMsEma)} ms after it`);
    lines.push(`Screen ${screen.width} x ${screen.height}${_windowCoversScreen() ? ', fullscreen' : ''}`);
    if (_presentGuard.rate > 0) lines.push(`Display shows this window at ${_presentGuard.rate} Hz: frames paced to it, camera slide off (${_presentGuard.skips} frame${_presentGuard.skips === 1 ? '' : 's'} left out to keep its queue empty)`);
    else if (_presentGuard.gaveUp) lines.push('Browser runs below its earlier frame rate here; leaving frames out did not bring it back');
    return lines.join('\n');
}

let _lastRenderFrameAt = 0;
// Recent cost of one frame and of the simulation work after it (ms).
let _renderMsEma = 0;
let _simMsEma = 0;

// The simulation's own browser-frame loop: it keeps ticks going even when
// no frame is drawn (and headless). It only schedules the tick task, which
// runs after the frame is painted, like the one each drawn frame schedules.
function simulationFrame(ts) {
    _simulationFrameHandle = 0;
    _scheduleSimulationUpTo(Number.isFinite(ts) ? ts : performance.now());
    queueSimulationFrame();
}

function queueSimulationFrame() {
    if (_simulationFrameHandle) return;
    _simulationFrameHandle = requestAnimationFrame(simulationFrame);
}

function queueRenderFrame() {
    if (_renderFrameHandle) return;
    _renderFrameHandle = requestAnimationFrame(_rafLoopFrame);
}

function startMainThreadLoops() {
    queueSimulationFrame();
    queueRenderFrame();
}

function runHiddenTickPump() {
    if (!gameStarted || !document.hidden) return;

    let now = performance.now();
    // (A guest's end waits for the host's word, as the visible frame's does (processVisibleSimulationFrame): a
    // hidden guest with a false victory stopped here and never asked for the match: audit row 97.)
    if (gameOver) {
        if (isMultiplayer && !isHost) { sendNetworkPings(now); netMaintain(now); guestReviewMatchResult(now); }
        return;
    }
    sendNetworkPings(now);
    if (!_hiddenLastTickTime) _hiddenLastTickTime = now;
    let dt = now - _hiddenLastTickTime;
    _hiddenLastTickTime = now;
    if (dt > 2000) dt = 2000;
    if (dt < 0) dt = 0;
    _hiddenTickAccumulator += dt;

    _hiddenTickAccumulator = pumpSimulationTicks(now, _hiddenTickAccumulator, 30);
}

function refreshBackgroundTickMode() {
    if (document.hidden) {
        _hiddenLastTickTime = performance.now();
        _hiddenTickAccumulator = 0;
        if (!_backgroundTickInterval) {
            // A worker-driven ticker keeps a hidden tab at full tick rate, so a
            // player who switches tabs does not stall everyone else.
            _backgroundTickInterval = netStartBackgroundTicker(TICK_MS, runHiddenTickPump) || true;
        }
    } else if (_backgroundTickInterval) {
        netStopBackgroundTicker();
        _backgroundTickInterval = null;
        _hiddenLastTickTime = 0;
        _hiddenTickAccumulator = 0;
    }
}

let _renderInitEventsBound = false;

function ensureRenderContextsInitialized() {
    canvas = canvas || document.getElementById('gameCanvas');
    let gameArea = document.getElementById('game-area');
    if (!canvas || !gameArea) return false;
    renderer3dHost = renderer3dHost || document.getElementById('renderer3d-host');

    if (!ctx) {
        ctx = canvas.getContext('2d');

        if (!ctx) return false;
        ctx.imageSmoothingEnabled = false;
    }

    if (!bgCanvas) {
        bgCanvas = document.createElement('canvas');
        bgCanvas.id = 'gameBackgroundCanvas';
        bgCanvas.style.position = 'absolute';
        bgCanvas.style.top = '0';
        bgCanvas.style.left = '0';
        bgCanvas.style.pointerEvents = 'none';
    }
    if (!bgCanvas.parentElement) gameArea.insertBefore(bgCanvas, canvas);
    if (!bgCtx) {
        bgCtx = bgCanvas.getContext('2d');
        if (!bgCtx) return false;
        bgCtx.imageSmoothingEnabled = false;
    }

    if (!overlayCanvas) {
        overlayCanvas = document.createElement('canvas');
        overlayCanvas.id = 'gameOverlayCanvas';
        overlayCanvas.style.pointerEvents = 'none';
    }
    if (!overlayCanvas.parentElement) gameArea.appendChild(overlayCanvas);
    if (!overlayCtx) {
        overlayCtx = overlayCanvas.getContext('2d');
        if (!overlayCtx) return false;
        overlayCtx.imageSmoothingEnabled = false;
    }

    minimapCanvas = minimapCanvas || document.getElementById('minimapCanvas');
    if (!minimapCanvas) return false;
    if (!minimapCtx) minimapCtx = minimapCanvas.getContext('2d');
    if (!minimapCtx) return false;
    minimapCtx.imageSmoothingEnabled = false;

    _minimapFit();
    minimapCtx.setTransform(1, 0, 0, 1, 0, 0);
    minimapCtx.imageSmoothingEnabled = false;

    viewW = gameArea.clientWidth;
    viewH = gameArea.clientHeight;
    let dpr = window.devicePixelRatio || 1;
    bgCanvas.width = viewW * dpr;
    bgCanvas.height = viewH * dpr;
    bgCanvas.style.width = viewW + 'px';
    bgCanvas.style.height = viewH + 'px';
    _applyRenderViewPad();
    canvas.width = viewW * dpr;
    canvas.height = viewH * dpr;
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    bgCtx.imageSmoothingEnabled = false;
    overlayCtx.imageSmoothingEnabled = false;
    if (!_renderInitEventsBound) {
        window.addEventListener('resize', () => {
            if (!ensureRenderContextsInitialized()) return;
            invalidateStaticLayerCache();
        });
        // The view's area changed without the window (the bottom bar filled as the first match began: the view stayed
        // 571 px high in an area of 406, its middle under the bar): sized again, around the same middle.
        if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
            const w = gameArea.clientWidth, h = gameArea.clientHeight, dx = viewW - w, dy = viewH - h;
            if (!(w > 0 && h > 0) || (!dx && !dy) || !ensureRenderContextsInitialized()) return;
            camera.x += dx / 2 / camera.zoom; camera.y += dy / 2 / camera.zoom;
            clampCamera();
            invalidateStaticLayerCache();
        }).observe(gameArea);
        document.addEventListener('visibilitychange', refreshBackgroundTickMode);
        _renderInitEventsBound = true;
    }

    return true;
}

// The two switches of the top bar: an icon, lit while on and struck through while off (style.css .hud-toggle); what it
// does and is now, in its hover text. (.hud-l: the words, shown where there is room: the touch interface's menu.)
function _hudToggle(id, on, icon, label, title) {
    const b = document.getElementById(id);
    if (!b) return;
    b.innerHTML = `${icon}<span class="hud-l"> ${label}: ${on ? 'ON' : 'OFF'}</span>`;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.setAttribute('aria-pressed', String(!!on));
}
function updateDefaultToggleButtons() {
    _hudToggle('btn-default-build', defaultAutoBuildEnabled, '\u{1F528}', 'New',
        defaultAutoBuildEnabled ? 'Auto-build ON: builders start on new sites at once. Click: new sites are placed paused' : 'Auto-build OFF: new sites are placed paused. Click: builders start on them at once');
    _hudToggle('btn-default-auto-upgrade', defaultAutoUpgradeEnabled, 'L\u2191', 'New',
        defaultAutoUpgradeEnabled ? 'Auto-upgrade ON: new buildings upgrade when affordable. Click: only when you say so' : 'Auto-upgrade OFF: new buildings upgrade only when you say so. Click: when affordable');
}

// (Groups are always by type: the old "Collapse Same Type" toggle is gone.)
function updateIgnoreLevelButton() {}


function updatePurchaseMultiplierBars() {
    const bar = document.getElementById('build-multiplier-bar');
    if (!bar || countBarBusy(bar)) return;
    // Manual stacking off (the match setting): no slider, every build at L1.
    const st = document.getElementById('help-manual-stacking-state');
    if (st) st.textContent = 'this game: ' + (MANUAL_STACKING_ENABLED ? 'on' : 'off');
    bar.hidden = !MANUAL_STACKING_ENABLED;
    if (!MANUAL_STACKING_ENABLED) { buildPurchaseMultiplier = 1; if (bar.innerHTML) bar.innerHTML = ''; return; }
    // Keep the former 1..65536 stack range, with every intervening level.
    const maxLevel = Math.min(MAX_THING_LEVEL, 17);
    const level = Math.max(1, Math.min(maxLevel, Math.floor(Math.log2(buildPurchaseMultiplier)) + 1));
    buildPurchaseMultiplier = 2 ** (level - 1);
    bar.innerHTML = countBarHtml(level, 1, maxLevel, { type: 'build' }, 'Build level and stack count', 'L');
}


function getNextLevelUpgradeInfo(item) {
    let stacks = Math.max(1, item.stacks || 1);
    let level = stackCountToLevel(stacks);
    let nextLevel = Math.max(1, level + 1);
    let nextStacksNeeded = getRequiredStacksForLevel(nextLevel);
    let missingStacks = Math.max(0, nextStacksNeeded - stacks);
    let key = item instanceof Tower ? item.type : (item.type === 'barrack' ? 'barrack_' + item.unitType : item.type);
    let def = BASE_CARD_TYPES[key] || { price: 0 };
    let goldCost = missingStacks * (def.price || 0);
    let energyNow = item.maxEnergy || 0;
    let energyNext = item instanceof Tower ? getUpgrademaxEnergy(item, nextLevel) : (calculateItemStats(item.type || 'farm', nextLevel, item.owner).maxEnergy || energyNow);
    return { nextLevel, missingStacks, goldCost, energyNow, energyNext };
}

function normalizeBuildingResearchKey(type) {
    if (!type) return 'farm';
    if (type === 'barrack') return 'barrack_norm';
    if (type.startsWith('barrack_')) return type;
    return type;
}

function calculateItemStats(type, level, owner = null) {
    let ownerId = Number.isFinite(owner) ? owner : localPlayerId;
    let bKey = normalizeBuildingResearchKey(type);
    let lvl = Math.max(1, clampThingLevel(level));
    if (!PRECOMPUTED_STATS_MAP_PLAYER[ownerId]) rebuildPrecomputedStatsMapPlayer(ownerId);
    let playerMap = PRECOMPUTED_STATS_MAP_PLAYER[ownerId];
    let direct = playerMap && playerMap.building && playerMap.building[bKey] ? playerMap.building[bKey][lvl] : null;
    if (direct) return direct;
    return _getBuildingPlayerPrecomputedEntry(ownerId, bKey, lvl);
}

function ensureStatusState(target) {
    if (!target) return;
    if (target.burning === undefined) target.burning = 0;
    if (target.burnTickDamage === undefined) target.burnTickDamage = 0;
    if (target.poisoned === undefined) target.poisoned = 0;
    if (target.poisonTickDamage === undefined) target.poisonTickDamage = 0;
    if (target.frozen === undefined) target.frozen = 0;
    if (target.iceTickDamage === undefined) target.iceTickDamage = 0;
    if (target.wet === undefined) target.wet = 0;
    if (target.sandy === undefined) target.sandy = 0;
    if (target.watched === undefined) target.watched = 0;
    if (target.watchedByTeam === undefined) target.watchedByTeam = -1;
}

function isEffectImmune(target, effect) {
    if (!target) return false;
    if (effect === 'fire' && target.fireResistant) return true;
    if (effect === 'poison' && target.poisonResistant) return true;
    if (effect === 'water' && target.waterResistant) return true;
    if (effect === 'ice' && target.iceResistant) return true;
    if (effect === 'sand' && target.sandResistant) return true;

    let tType = target.type || '';
    if (tType === 'fire' && effect === 'fire') return true;
    if (tType === 'poison' && effect === 'poison') return true;
    if (tType === 'water' && effect === 'water') return true;
    if (tType === 'ice' && effect === 'ice') return true;
    if (tType === 'sand_gun' && effect === 'sand') return true;
    if (tType === 'watch_tower' && effect === 'watch') return true;
    if (tType === 'elements' && ['fire', 'poison', 'water', 'ice', 'sand'].includes(effect)) return true;
    return false;
}

function _getEffectStatKey(effect, statKind) {
    if (effect === 'fire') return statKind === 'dps' ? 'burnDps' : 'burnDuration';
    if (effect === 'poison') return statKind === 'dps' ? 'poisonDps' : 'poisonDuration';
    if (effect === 'ice') return statKind === 'dps' ? 'freezeDps' : 'freezeDuration';
    if (effect === 'water') return statKind === 'duration' ? 'wetDuration' : '';
    if (effect === 'sand') return statKind === 'duration' ? 'sandDuration' : '';
    if (effect === 'watch') return statKind === 'duration' ? 'watchDuration' : '';
    return '';
}

function _getEffectStat(owner, sourceType, level, effect, statKind) {
    let statKey = _getEffectStatKey(effect, statKind);
    if (!statKey || !sourceType) return NaN;
    let ownerId = Number.isFinite(owner) ? owner : localPlayerId;
    let lvl = Math.max(1, clampThingLevel(level || 1));
    if (effect === 'watch' && BASE_UNIT_STATS[sourceType]) {
        return getUnitStatForOwner(ownerId, sourceType, lvl, statKey);
    }
    return getBuildingStatForOwner(ownerId, sourceType, lvl, statKey);
}

function applyStatusEffect(target, effect, level, baseDamage = 0, sourceOwner = null, sourceType = '') {
    if (!target) return false;
    ensureStatusState(target);
    if (isEffectImmune(target, effect)) return false;
    // (An armed unit stays armed: the movement kernel reads the slowing
    // statuses (frozen, sandy) from the columns each tick, as Unit.update
    // does; disarming every unit a tower or floor item touched sent each
    // through Unit.update again.)

    let lvl = Math.max(1, level || 1);
    let mappedDuration = _getEffectStat(sourceOwner, sourceType, lvl, effect, 'duration');
    let mappedDps = _getEffectStat(sourceOwner, sourceType, lvl, effect, 'dps');
    if (effect === 'fire') {
        let durSec = Number.isFinite(mappedDuration) ? mappedDuration : (3 + lvl * 0.5);
        let dur = secondsToTicks(durSec);
        target.burning = Math.max(target.burning, dur);
        let d = Number.isFinite(mappedDps) ? mappedDps : Math.max(0.1, baseDamage > 0 ? baseDamage : 0.5);
        target.burnTickDamage = Math.max(target.burnTickDamage, d);
    } else if (effect === 'poison') {
        let durSec = Number.isFinite(mappedDuration) ? mappedDuration : (5 + lvl);
        let dur = secondsToTicks(durSec);
        target.poisoned = Math.max(target.poisoned, dur);
        let d = Number.isFinite(mappedDps) ? mappedDps : Math.max(0.1, baseDamage > 0 ? baseDamage : 0.5);
        target.poisonTickDamage = Math.max(target.poisonTickDamage, d);
    } else if (effect === 'ice') {
        let durSec = Number.isFinite(mappedDuration) ? mappedDuration : (3 + lvl * 0.5);
        let dur = secondsToTicks(durSec);
        target.frozen = Math.max(target.frozen, dur);
        let d = Number.isFinite(mappedDps) ? mappedDps : Math.max(0.2, baseDamage > 0 ? baseDamage : 0.5);
        target.iceTickDamage = Math.max(target.iceTickDamage, d);
    } else if (effect === 'water') {
        let durSec = Number.isFinite(mappedDuration) ? mappedDuration : (6 + lvl);
        let dur = secondsToTicks(durSec);
        target.wet = Math.max(target.wet, dur);
    } else if (effect === 'sand') {
        let durSec = Number.isFinite(mappedDuration) ? mappedDuration : 9;
        let dur = secondsToTicks(durSec);
        target.sandy = Math.max(target.sandy, dur);
    } else if (effect === 'watch') {
        let durSec = Number.isFinite(mappedDuration) ? mappedDuration : (4 + lvl);
        let dur = secondsToTicks(durSec);
        let teamId = Number.isFinite(sourceOwner) ? Math.floor(sourceOwner) : -1;
        if (target.watched > 0 && target.watchedByTeam === teamId) target.watched = Math.max(target.watched, dur);
        else target.watched = dur;
        target.watchedByTeam = teamId;
    }
    return true;
}

// Structures' statuses: ticked once a step by a kernel over every table
// that has them (ord.rs k_struct_status; structStatusTick): timers, tick
// damage, shrine income, the watch's end; the structures it found without
// energy are removed after it, in their lists' order. (No sets of
// structures, no tick of their own.)
function STRUCT_STATUS_CLASSES() {
    structRallyClasses();
    return _stStatusCls;
}
const _stsP = new Float64Array(4);
// (k_struct_status_all's columns, in its order.)
const _STS_COLS = ['_stT', 'burning', 'burnTickDamage', 'poisoned', 'poisonTickDamage', 'frozen', 'iceTickDamage', 'wet', 'sandy', 'watched', 'watchedByTeam', '_en', '_ow'].map(k => 'c_' + k);
let _stsOut; perMatch(() => { _stsOut = null; });
function structStatusTick() {
    const out = { floor: null, dead: null };
    const owners = Math.max(1, players.length);
    if (!_stsOut || !simHeapHas(_stsOut.cnt) || _stsOut.shrine.length < owners) _stsOut = { cnt: simSharedArray(Int32Array, 4), shrine: simSharedArray(Float64Array, Math.max(16, owners)), died: null, wend: null };
    const O = _stsOut, P = _stsP;
    O.shrine.fill(0);
    // Every class in one kernel call (ord.rs k_struct_status_all: was a call a class, each its arguments looked up in
    // the heap's address map): the classes' rows and column addresses (kept while the columns are the same arrays,
    // data_state.js _sColPtrs), the died and watch-ended rows as class << 24 | row, class after class.
    const CL = STRUCT_STATUS_CLASSES(), nc = Math.min(9, CL.length);
    if (!O.ct || !simHeapHas(O.ct)) { O.ct = simSharedArray(Int32Array, 9 * 16); O.cc = simSharedArray(Int32Array, 18); }
    const CT = O.ct;
    CT.fill(0);
    let rows = 0;
    for (let c = 0; c < nc; c++) {
        const T = CL[c] ? _sTables.get(CL[c]) : null;
        if (!T || !T.n) continue;
        let E = _sColPtrsKept(T, _STS_COLS);
        if (!E) { if (!_sColsInHeap(T)) _sTableGrow(T, T.cap); E = _sColPtrs(T, _STS_COLS); }
        CT[c * 16] = T.n; CT.set(E, c * 16 + 1);
        rows += T.n;
    }
    if (!rows) return out;
    if (!O.died || O.died.length < rows) { O.died = simSharedArray(Int32Array, simReserveCap(rows, 4096)); O.wend = simSharedArray(Int32Array, O.died.length); }
    P[0] = nc; P[1] = simDk; P[2] = RESOURCE_FIXED_POINT_SCALE; P[3] = owners;
    simRustDirect('k_struct_status_all', [CT, O.cc, O.died, O.wend, O.shrine, _ST.val && simHeapHas(_ST.val) ? _ST.val : null], P);
    for (let c = 0, od = 0, ow = 0; c < nc; c++) {
        const nd = O.cc[2 * c], nw = O.cc[2 * c + 1];
        if (!nd && !nw) continue;
        const C = CL[c], T = _sTables.get(C);
        ow += nw;
        if (!nd) continue;
        const L = C === FloorItem ? (out.floor || (out.floor = [])) : (out.dead || (out.dead = []));
        for (let i = 0; i < nd; i++) { const e = structRowObj(T, O.died[od + i] & 0xffffff); if (e) L.push(e); }
        od += nd;
    }
    for (let o = 0; o < owners; o++) if (O.shrine[o] > 0) { if (o >= _shrinePendingFixed.length) { const a = new Float64Array(o + 8); a.set(_shrinePendingFixed); _shrinePendingFixed = a; } _shrinePendingFixed[o] += O.shrine[o]; }
    if (out.floor) out.floor.sort((a, b) => (a.gy * GRID_W + a.gx) - (b.gy * GRID_W + b.gx));
    // (Towers, barracks, spawners: in tile order too; few a tick.)
    if (out.dead) out.dead.sort((a, b) => (a.gy * GRID_W + a.gx) - (b.gy * GRID_W + b.gx));
    return out;
}
function tickStatusEffects(target) {
    if (!target) return false;
    ensureStatusState(target);

    // (A step's base ticks (simDk): each timer's of them, damage for those
    // its effect ran.)
    const dk = simDk;
    if (target.burning > 0) {
        const n = Math.min(dk, target.burning);
        target.burning -= n;
        if (target.burnTickDamage > 0) {
            const d = n > 1 ? target.burnTickDamage * n : target.burnTickDamage;
            target.energy -= d;
            recordDamageVisual(target, d); shrineDamageTaken(target, d);
        }
    }
    if (target.poisoned > 0) {
        const n = Math.min(dk, target.poisoned);
        target.poisoned -= n;
        if (target.poisonTickDamage > 0) {
            const d = n > 1 ? target.poisonTickDamage * n : target.poisonTickDamage;
            target.energy -= d;
            recordDamageVisual(target, d); shrineDamageTaken(target, d);
        }
    }
    if (target.frozen > 0 && target.wet > 0 && target.iceTickDamage > 0) {
        const n = Math.min(dk, target.frozen, target.wet), d = n > 1 ? target.iceTickDamage * n : target.iceTickDamage;
        target.energy -= d;
        recordDamageVisual(target, d); shrineDamageTaken(target, d);
    }
    if (target.frozen > 0) target.frozen -= Math.min(dk, target.frozen);
    // Damage belongs to the active status, independently of how long its
    // record or pending visual report remains allocated.
    if (target.burning <= 0) target.burnTickDamage = 0;
    if (target.poisoned <= 0) target.poisonTickDamage = 0;
    if (target.frozen <= 0) target.iceTickDamage = 0;
    if (target.wet > 0) target.wet -= Math.min(dk, target.wet);
    if (target.sandy > 0) target.sandy -= Math.min(dk, target.sandy);
    if (target.watched > 0) {
        target.watched -= Math.min(dk, target.watched);
        if (target.watched <= 0) target.watchedByTeam = -1;
    }

    if (target.energy !== undefined && target.energy <= 0) {
        target.energy = 0;
        return true;
    }
    return false;
}

function ensureLevelTextCanvas(target) {
    let scale = 2;
    if (!target.textCanvas || !target.textCtx || target._textCanvasScale !== scale) {
        target.textCanvas = document.createElement('canvas');
        target.textCanvas.width = 32 * scale;
        target.textCanvas.height = 48 * scale;
        target.textCtx = target.textCanvas.getContext('2d');
        target._textCanvasScale = scale;
    }
    return target.textCtx;
}

const LEVEL_TEXT_SPRITE_CACHE = new Map();
const LEVEL_TEXT_SPRITE_CACHE_MAX = 512;
const UNIT_LEVEL_TEXT_SPRITE_CACHE = new Map();
const UNIT_LEVEL_TEXT_SPRITE_CACHE_MAX = 256;

// A display setting changed (mine amounts, lines, outlines, ranges): what
// is drawn from caches made under the old setting is made again now, not at
// the next view switch or resize.
function applyVisualSettingChange() {
    if (!gameStarted) return;
    try { invalidateStaticLayerCache(); } catch { }
    clearRendererTransientVisualCaches({ preserveTextSprites: true });
    if (typeof _orderMarkerRevision === 'number') _orderMarkerRevision++;
    dirtyGrid = true;
    if (typeof _minimapStaticDirty !== 'undefined') _minimapStaticDirty = true;
    if (typeof requestInfoPanelRefresh === 'function') requestInfoPanelRefresh(0);
}
function clearRendererTransientVisualCaches(options = null) {
    // The detail selections: their slots, views and light grid are the
    // last world's once it is replaced.
    _detailMaskClear();
    _structDetailCache = _structDetailPrevious = _structProjectionCache = null;
    if (rendererScaleCache) {
        for (const layer of rendererScaleCache.layers) layer.dispose(rendererScaleCache.renderer.gl);
        if (typeof rendererScaleCache.renderer.disposeFrameColumns === 'function') rendererScaleCache.renderer.disposeFrameColumns();
        rendererScaleCache = null;
    }
    rendererChunkCache = null;
    rendererScaleActive = false;
    let preserveTextSprites = !!(options && options.preserveTextSprites);
    if (!preserveTextSprites) {
        LEVEL_TEXT_SPRITE_CACHE.clear();
        UNIT_LEVEL_TEXT_SPRITE_CACHE.clear();
        renderer3dTopTextureCache.clear();
        // (Their canvases back to the pool: made once a page, never dropped.)
        for (const panel of renderer3dExact2DTextureCache.values()) if (panel && panel._panelCtx) { panel._textureVersion = ++renderer3dPanelSerial; renderer3dPanelPool.push(panel); }
        renderer3dExact2DTextureCache.clear();
        renderer3dFlatGeneration++;
        if (renderer3dInstance && renderer3dInstance.topTextureCache && typeof renderer3dInstance.topTextureCache.clear === 'function') {
            for (let entry of renderer3dInstance.topTextureCache.values()) renderer3dInstance.gl.deleteTexture(entry.texture);
            renderer3dInstance.topTextureCache.clear();
        }
    }
    renderer3dOverlapFadeState.clear();
    _litTintCache.clear();
}

function _getUiSpriteScale() {
    // Render tiny text/glyph sprites at higher internal resolution to reduce color interpolation.
    let dpr = Number(window.devicePixelRatio) || 1;
    return Math.max(1, Math.min(3, Math.round(dpr * 2)));
}

function _trimSpriteCache(cache, maxEntries) {
    if (cache.size <= maxEntries) return;
    let removeCount = cache.size - maxEntries;
    for (let key of cache.keys()) {
        cache.delete(key);
        removeCount--;
        if (removeCount <= 0) break;
    }
}

function _getBuildingLevelTextSprite(label) {
    let txt = String(label || '');
    let isBlocked = txt.includes('|BLOCKED');
    let displayText = txt.replace('|BLOCKED', '').trim();
    let scale = _getUiSpriteScale();
    let key = displayText + '|' + scale + '|' + (isBlocked ? 'BLOCKED' : '');
    let cached = LEVEL_TEXT_SPRITE_CACHE.get(key);
    if (cached) return cached;

    let width = 40;
    let height = 48;
    let canvas = document.createElement('canvas');
    let c = canvas.getContext('2d');

    // Use smaller font if three-part (with ->) or blocked
    let isThreePart = (displayText.match(/->/g) || []).length === 2;
    let fontSize = isThreePart || isBlocked ? 6 : 8;

    c.font = `700 ${fontSize}px Segoe UI, Arial, sans-serif`;
    width = Math.max(width, Math.ceil(c.measureText(displayText).width + 10));
    canvas.width = width * scale;
    canvas.height = height * scale;
    c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, width, height);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `700 ${fontSize}px Segoe UI, Arial, sans-serif`;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,0.95)';
    c.lineWidth = 2;

    if (isBlocked && displayText.includes('->')) {
        // Parse either L1->L3->L5 or L1->L5 format
        let parts = displayText.split('->');
        if (parts.length === 3) {
            // Three-part: L0->L1->L3
            let part1 = parts[0]; // L0
            let part2 = parts[1]; // L1
            let part3 = parts[2]; // L3
            let arrow = '->';

            let fullText = displayText;
            let startX = (width - c.measureText(fullText).width) * 0.5;

            let x1 = startX;
            let x2 = x1 + c.measureText(part1 + arrow).width;
            let x3 = x2 + c.measureText(part2 + arrow).width;

            // Stroke all
            c.strokeText(part1, x1, 11);
            c.strokeText(arrow, x1 + c.measureText(part1).width, 11);
            c.strokeText(part2, x2, 11);
            c.strokeText(arrow, x2 + c.measureText(part2).width, 11);
            c.strokeText(part3, x3, 11);

            // Fill - normal for L0->L1, red for L3
            c.fillStyle = '#eee';
            c.fillText(part1, x1, 11);
            c.fillText(arrow, x1 + c.measureText(part1).width, 11);
            c.fillText(part2, x2, 11);
            c.fillText(arrow, x2 + c.measureText(part2).width, 11);
            c.fillStyle = '#ff6666';  // Bright red
            c.fillText(part3, x3, 11);
        } else if (parts.length === 2) {
            // Two-part with blocked (L1->L5|BLOCKED)
            let currentText = parts[0];
            let arrow = '->';
            let potentialText = parts[1];

            let startX = (width - c.measureText(displayText).width) * 0.5;
            let x1 = startX;
            let x2 = x1 + c.measureText(currentText + arrow).width;

            // Stroke all
            c.strokeText(currentText, x1, 11);
            c.strokeText(arrow, x1 + c.measureText(currentText).width, 11);
            c.strokeText(potentialText, x2, 11);

            // Fill - normal for current and arrow, bright red for potential
            c.fillStyle = '#eee';
            c.fillText(currentText, x1, 11);
            c.fillText(arrow, x1 + c.measureText(currentText).width, 11);
            c.fillStyle = '#ff6666';  // Bright red
            c.fillText(potentialText, x2, 11);
        }
    } else if (displayText.includes('->')) {
        // Normal two-part (L1->L3)
        let arrowIdx = displayText.indexOf('->');
        let currentText = displayText.substring(0, arrowIdx);
        let arrow = '->';
        let nextText = displayText.substring(arrowIdx + 2);

        let fullWidth = c.measureText(displayText).width;
        let startX = (width - fullWidth) * 0.5;
        let x1 = startX;
        let x2 = x1 + c.measureText(currentText + arrow).width;

        // Stroke all
        c.strokeText(currentText, x1, 11);
        c.strokeText(arrow, x1 + c.measureText(currentText).width, 11);
        c.strokeText(nextText, x2, 11);

        // Fill - all normal
        c.fillStyle = '#eee';
        c.fillText(currentText, x1, 11);
        c.fillText(arrow, x1 + c.measureText(currentText).width, 11);
        c.fillText(nextText, x2, 11);
    } else {
        // Single level (L1) - use center alignment
        c.textAlign = 'center';
        c.strokeText(displayText, width * 0.5, 11);
        c.fillStyle = '#eee';
        c.fillText(displayText, width * 0.5, 11);
    }

    cached = { canvas, scale, width, height };
    LEVEL_TEXT_SPRITE_CACHE.set(key, cached);
    _trimSpriteCache(LEVEL_TEXT_SPRITE_CACHE, LEVEL_TEXT_SPRITE_CACHE_MAX);
    return cached;
}

function _bindBuildingLevelTextSprite(target, label) {
    if (!target) return;
    let sprite = _getBuildingLevelTextSprite(label);
    target.textCanvas = sprite.canvas;
    target.textCtx = null;
    target._textCanvasScale = sprite.scale;
    target._textCanvasWidth = sprite.width;
    target._textCanvasHeight = sprite.height;
    target._levelTextLabel = String(label || '');
}

function _getUnitLevelTextSprite(label) {
    let txt = String(label || '');
    let scale = _getUiSpriteScale();
    let key = txt + '|' + scale;
    let cached = UNIT_LEVEL_TEXT_SPRITE_CACHE.get(key);
    if (cached) return cached;

    let width = 28;
    let height = 14;
    let canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    let c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, width, height);
    c.font = '700 7px Segoe UI, Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'bottom';
    c.fillStyle = '#ddd';
    c.strokeStyle = 'rgba(0,0,0,0.95)';
    c.lineJoin = 'round';
    c.lineWidth = 1.5;
    c.strokeText(txt, width * 0.5, height - 1);
    c.fillText(txt, width * 0.5, height - 1);

    cached = { canvas, width, height };
    UNIT_LEVEL_TEXT_SPRITE_CACHE.set(key, cached);
    _trimSpriteCache(UNIT_LEVEL_TEXT_SPRITE_CACHE, UNIT_LEVEL_TEXT_SPRITE_CACHE_MAX);
    return cached;
}

// Frame-local drawImage queue: batches by source image to improve sprite cache locality.
let _frameDrawImageQueueActive = false;
// Insertion-ordered buckets preserve the existing depth/image replay order.
const _frameDrawImageBuckets = new Map();
let _frameDrawImageContexts = new Set();
let _frameDrawImageCurrentZ = 0;
let _frameDrawImageFrameId = 0;
let _frameDrawImageIdCounter = 1;
const _frameDrawImageIdBySource = new WeakMap();
const _frameDrawImageCtxStateCache = new WeakMap();

function _setDrawImageTrackedTransform(ctx, a, b, c, d, e, f) {
    ctx.setTransform(a, b, c, d, e, f);
    let st = _frameDrawImageCtxStateCache.get(ctx);
    if (!st) st = {};
    st.frameId = _frameDrawImageFrameId;
    st.ta = a; st.tb = b; st.tc = c; st.td = d; st.te = e; st.tf = f;
    _frameDrawImageCtxStateCache.set(ctx, st);
}

function _captureDrawImageCtxState(ctx) {
    let st = _frameDrawImageCtxStateCache.get(ctx);
    if (!st) st = {};
    if (st.frameId !== _frameDrawImageFrameId ||
        !Number.isFinite(st.ta) || !Number.isFinite(st.tb) || !Number.isFinite(st.tc) ||
        !Number.isFinite(st.td) || !Number.isFinite(st.te) || !Number.isFinite(st.tf)) {
        let t = ctx.getTransform();
        st.frameId = _frameDrawImageFrameId;
        st.ta = t.a;
        st.tb = t.b;
        st.tc = t.c;
        st.td = t.d;
        st.te = t.e;
        st.tf = t.f;
    }
    st.alpha = ctx.globalAlpha;
    st.comp = ctx.globalCompositeOperation;
    st.smooth = ctx.imageSmoothingEnabled;
    st.filter = ctx.filter || 'none';
    _frameDrawImageCtxStateCache.set(ctx, st);
    return st;
}

function beginFrameDrawImageQueue() {
    _frameDrawImageQueueActive = true;
    _frameDrawImageFrameId++;
    _frameDrawImageBuckets.clear();
    _frameDrawImageContexts.clear();
    _frameDrawImageCurrentZ = 0;
}

function setFrameDrawImageDepth(z) {
    _frameDrawImageCurrentZ = Number.isFinite(z) ? z : 0;
}

function queueDrawImage(ctx, image, a0, a1, a2, a3, a4, a5, a6, a7) {
    if (!ctx || !image) return;
    let argc = arguments.length - 2;

    if (!_frameDrawImageQueueActive || ctx.__drawImagesImmediately) {
        if (argc === 2) ctx.drawImage(image, a0, a1);
        else if (argc === 4) ctx.drawImage(image, a0, a1, a2, a3);
        else if (argc === 8) ctx.drawImage(image, a0, a1, a2, a3, a4, a5, a6, a7);
        else ctx.drawImage(image, a0, a1);
        return;
    }

    _frameDrawImageContexts.add(ctx);

    let imageId = _frameDrawImageIdBySource.get(image);
    if (!imageId) {
        imageId = _frameDrawImageIdCounter++;
        _frameDrawImageIdBySource.set(image, imageId);
    }

    let st = _captureDrawImageCtxState(ctx);
    let depthBucket = _frameDrawImageBuckets.get(_frameDrawImageCurrentZ);
    if (!depthBucket) {
        depthBucket = new Map();
        _frameDrawImageBuckets.set(_frameDrawImageCurrentZ, depthBucket);
    }
    let imageBucket = depthBucket.get(imageId);
    if (!imageBucket) {
        imageBucket = [];
        depthBucket.set(imageId, imageBucket);
    }
    imageBucket.push({
        ctx,
        image,
        argc,
        a0,
        a1,
        a2,
        a3,
        a4,
        a5,
        a6,
        a7,
        ta: st.ta,
        tb: st.tb,
        tc: st.tc,
        td: st.td,
        te: st.te,
        tf: st.tf,
        alpha: st.alpha,
        comp: st.comp,
        smooth: st.smooth,
        filter: st.filter
    });
}

function replayDrawImageCommand(cmd, targetCtx, stateMap) {
    if (!targetCtx) return;
    let s = stateMap.get(targetCtx);
    if (!s || s.ta !== cmd.ta || s.tb !== cmd.tb || s.tc !== cmd.tc || s.td !== cmd.td || s.te !== cmd.te || s.tf !== cmd.tf) {
        targetCtx.setTransform(cmd.ta, cmd.tb, cmd.tc, cmd.td, cmd.te, cmd.tf);
        if (!s) s = {};
        s.ta = cmd.ta; s.tb = cmd.tb; s.tc = cmd.tc; s.td = cmd.td; s.te = cmd.te; s.tf = cmd.tf;
    }
    if (!s || s.alpha !== cmd.alpha) {
        targetCtx.globalAlpha = cmd.alpha;
        if (!s) s = {};
        s.alpha = cmd.alpha;
    }
    if (!s || s.comp !== cmd.comp) {
        targetCtx.globalCompositeOperation = cmd.comp;
        if (!s) s = {};
        s.comp = cmd.comp;
    }
    if (!s || s.smooth !== cmd.smooth) {
        targetCtx.imageSmoothingEnabled = cmd.smooth;
        if (!s) s = {};
        s.smooth = cmd.smooth;
    }
    if (!s || s.filter !== cmd.filter) {
        targetCtx.filter = cmd.filter;
        if (!s) s = {};
        s.filter = cmd.filter;
    }
    stateMap.set(targetCtx, s);

    if (cmd.argc === 2) targetCtx.drawImage(cmd.image, cmd.a0, cmd.a1);
    else if (cmd.argc === 4) targetCtx.drawImage(cmd.image, cmd.a0, cmd.a1, cmd.a2, cmd.a3);
    else if (cmd.argc === 8) targetCtx.drawImage(cmd.image, cmd.a0, cmd.a1, cmd.a2, cmd.a3, cmd.a4, cmd.a5, cmd.a6, cmd.a7);
    else targetCtx.drawImage(cmd.image, cmd.a0, cmd.a1);
}

function flushFrameDrawImageQueue() {
    if (!_frameDrawImageQueueActive) return;
    if (_frameDrawImageBuckets.size === 0) {
        _frameDrawImageQueueActive = false;
        return;
    }

    let zOrder = Array.from(_frameDrawImageBuckets.keys());
    zOrder.sort((a, b) => b - a); // Furthest/highest z first, closest last.

    let liveStateByCtx = new Map();
    let layerStateByCtx = new Map();
    for (let c of _frameDrawImageContexts) c.save();
    let layerContextsToRestore = [];
    for (let z of zOrder) {
        let layerCtx = renderer3dLayerContexts.get(z);
        if (layerCtx) {
            layerCtx.save();
            layerContextsToRestore.push(layerCtx);
        }
        for (let cmds of _frameDrawImageBuckets.get(z).values()) {
            for (let cmd of cmds) {
                replayDrawImageCommand(cmd, cmd.ctx, liveStateByCtx);
                if (layerCtx) {
                    replayDrawImageCommand(cmd, layerCtx, layerStateByCtx);
                    let stats = renderer3dLayerStats.get(z);
                    if (stats) stats.commandCount++;
                }
            }
        }
    }

    for (let c of _frameDrawImageContexts) c.restore();
    for (let c of layerContextsToRestore) c.restore();

    _frameDrawImageBuckets.clear();
    _frameDrawImageContexts.clear();
    _frameDrawImageQueueActive = false;
}

function ensureRenderer3DLayerCanvas(z) {
    let dpr = window.devicePixelRatio || 1;
    let width = Math.max(1, Math.floor(viewW * dpr));
    let height = Math.max(1, Math.floor(viewH * dpr));
    let layerCanvas = renderer3dLayerCanvases.get(z);
    let layerCtx = renderer3dLayerContexts.get(z);
    if (!layerCanvas || layerCanvas.width !== width || layerCanvas.height !== height) {
        layerCanvas = document.createElement('canvas');
        layerCanvas.width = width;
        layerCanvas.height = height;
        layerCtx = layerCanvas.getContext('2d');
        layerCtx.imageSmoothingEnabled = false;
        renderer3dLayerCanvases.set(z, layerCanvas);
        renderer3dLayerContexts.set(z, layerCtx);
    }
    return { canvas: layerCanvas, ctx: layerCtx };
}


// (True while a panel of the 2D view is drawn: its building's level label and bars are renderer3d.js
// drawStructureLabels's, drawn on the GPU over every building whatever its level of detail, so the panel leaves them
// out.)
let _panelRaster2D = false;
function drawLevelTextCache(ctx, target, x, y) {
    if (_panelRaster2D || !target || !target.textCanvas || !target._textCanvasScale) return;
    let label = String(getLevelLabelText(target) || '');
    if (target._levelTextLabel !== label) updateItemTextCache(target);
    let width = Math.max(32, Math.floor(Number(target._textCanvasWidth) || 32));
    let height = Math.max(48, Math.floor(Number(target._textCanvasHeight) || 48));
    let dx = Math.round(x - width * 0.5);
    let dy = Math.round(y - 24);
    const alpha = ctx.globalAlpha;
    if (ctx.__drawImagesImmediately) ctx.globalAlpha = alpha * (target._r3dStatusOpacity ?? 1);
    queueDrawImage(ctx, target.textCanvas, dx, dy, width, height);
    if (ctx.__drawImagesImmediately) ctx.globalAlpha = alpha;
}

function updateItemTextCache(item) {
    let label = getLevelLabelText(item);
    _bindBuildingLevelTextSprite(item, label);
}
