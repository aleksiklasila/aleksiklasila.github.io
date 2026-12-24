// DRAWING HELPERS
// ============================================================
let _visibilityMaskCanvas; perMatch(() => { _visibilityMaskCanvas = null; });
let _visibilityMaskCtx; perMatch(() => { _visibilityMaskCtx = null; });
let _visibilityMaskGridCanvas; perMatch(() => { _visibilityMaskGridCanvas = null; });
let _visibilityMaskGridCtx; perMatch(() => { _visibilityMaskGridCtx = null; });
let _visibilityMaskUnitFloor; perMatch(() => { _visibilityMaskUnitFloor = new Float32Array(0); });
let _visibilityMaskVersion; perMatch(() => { _visibilityMaskVersion = -1; });
let _visibilityMaskFullVisibility; perMatch(() => { _visibilityMaskFullVisibility = false; });
let _combinedBgDirtyFull; perMatch(() => { _combinedBgDirtyFull = true; });
let _combinedBgDirtyBounds; perMatch(() => { _combinedBgDirtyBounds = null; }); // {minGx,minGy,maxGx,maxGy}
const _unitBodySprites = new Map();
let _unitBodySpriteBuildsRemaining = 8;
function drawCachedUnitBody(g, unit, stroke, lineWidth) {
    // Cache only the body: health, selection, combat effects and worker
    // status remain current.
    if (g.__drawImagesImmediately) {
        drawUnitBodyGeometry(g, unit, stroke, lineWidth);
        return;
    }
    // Resolution tiers avoid rebuilding at every wheel step, without ever
    // enlarging a low-resolution body. Budget misses retain vector geometry.
    let pixelRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    let resolution = Math.pow(2, Math.ceil(Math.log2(Math.max(0.25, camera.zoom * pixelRatio))));
    let key = [unit.unitType, unit.vis, unit.r, unit.color, stroke, lineWidth, unit.carryingValue > 0, resolution].join('|');
    let sprite = _unitBodySprites.get(key);
    if (!sprite && _unitBodySpriteBuildsRemaining > 0) {
        _unitBodySpriteBuildsRemaining--;
        let radius = Math.ceil(unit.r * 1.5 + 4);
        let image = document.createElement('canvas');
        image.width = image.height = radius * 2 * resolution;
        let c = image.getContext('2d');
        c.setTransform(resolution, 0, 0, resolution, (radius - unit.x) * resolution, (radius - unit.y) * resolution);
        drawUnitBodyGeometry(c, unit, stroke, lineWidth);
        sprite = { image, radius };
        if (_unitBodySprites.size >= 512) _unitBodySprites.delete(_unitBodySprites.keys().next().value);
        _unitBodySprites.set(key, sprite);
    }
    if (sprite) {
        // Immediate draw preserves the ordering of bodies and their live effects.
        let smoothing = g.imageSmoothingEnabled;
        g.imageSmoothingEnabled = true;
        g.drawImage(sprite.image, unit.x - sprite.radius, unit.y - sprite.radius, sprite.radius * 2, sprite.radius * 2);
        g.imageSmoothingEnabled = smoothing;
    } else {
        drawUnitBodyGeometry(g, unit, stroke, lineWidth);
    }
}

function _drawAreaCoverageOverlay2D(ctx, cells, color, overlayViewMinX, overlayViewMinY, overlayViewMaxX, overlayViewMaxY) {
    if (!ctx || !Array.isArray(cells) || cells.length <= 0) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke(getAreaCoveragePath(cells));
    ctx.restore();
}

function _drawAreaRangeOverlay2D(ctx, worldX, worldY, rangeArea, color, overlayViewMinX, overlayViewMinY, overlayViewMaxX, overlayViewMaxY) {
    if (!Number.isFinite(rangeArea) || rangeArea <= 0) return;
    _drawAreaCoverageOverlay2D(ctx, getAreaRangeCellsAtWorld(worldX, worldY, rangeArea), color, overlayViewMinX, overlayViewMinY, overlayViewMaxX, overlayViewMaxY);
}

const TOWER_ICON_SPRITE_CACHE = new Map();
const TOWER_ICON_SPRITE_CACHE_MAX = 2048;
const TOWER_ICON_ANGLE_STEPS = 32;
const TOWER_ICON_ANGLE_TABLE = (() => {
    let table = new Float32Array(TOWER_ICON_ANGLE_STEPS);
    let tau = Math.PI * 2;
    for (let i = 0; i < TOWER_ICON_ANGLE_STEPS; i++) table[i] = (i / TOWER_ICON_ANGLE_STEPS) * tau;
    return table;
})();

function _quantizeTowerAngleIndex(angle) {
    let a = Number.isFinite(angle) ? angle : 0;
    let tau = Math.PI * 2;
    a = ((a % tau) + tau) % tau;
    return Math.round((a / tau) * TOWER_ICON_ANGLE_STEPS) % TOWER_ICON_ANGLE_STEPS;
}

function get2DRenderOwnerColor(owner) {
    if (owner === undefined || owner === null || owner < 0) return '#c8ced8';
    let pid = Math.floor(Number(owner));
    if (typeof getTeamDisplayColor === 'function') return getTeamDisplayColor(pid);
    return (typeof teamColorById !== 'undefined' && teamColorById[pid]) || (typeof PLAYER_COLORS !== 'undefined' && PLAYER_COLORS[pid]) || '#c8ced8';
}

function draw2DDamageFlashOverlay(ctx, target, x, y, radiusOrHalfSize, isRect = false) {
    if (!ctx || !target) return;
    let flash = typeof getDamageFlashState === 'function' ? getDamageFlashState(target) : null;
    if (!flash || flash.alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (isRect) {
        let halfSize = Math.max(10, Number(radiusOrHalfSize) || 14);
        ctx.fillStyle = _hexToRgba(flash.color, flash.alpha * 0.55);
        ctx.fillRect(x - halfSize, y - halfSize, halfSize * 2, halfSize * 2);
        ctx.strokeStyle = _hexToRgba(flash.color, Math.min(1, flash.alpha * 1.1));
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - halfSize - 0.5, y - halfSize - 0.5, halfSize * 2 + 1, halfSize * 2 + 1);
    } else {
        let radius = Math.max(6, Number(radiusOrHalfSize) || 10);
        let grad = ctx.createRadialGradient(x, y, Math.max(1, radius * 0.2), x, y, radius * 1.5);
        grad.addColorStop(0, _hexToRgba(flash.color, flash.alpha * 0.75));
        grad.addColorStop(1, _hexToRgba(flash.color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = _hexToRgba(flash.color, flash.alpha * 0.9);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.1, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

// Every tower type's icons (its colour, each of the angle steps, active and not), made while the match loads
// (renderer.js _maybePrewarm3DView): made at first sight in play, a zoom in from far made ~60 at once (a new canvas
// and GPU image each). The cache holds them all (TOWER_ICON_SPRITE_CACHE_MAX), none trimmed.
let _towerIconsPrewarmed = false;
function prewarmTowerIconSprites() {
    if (_towerIconsPrewarmed || typeof BASE_CARD_TYPES === 'undefined') return;
    _towerIconsPrewarmed = true;
    for (const type of Object.keys(BASE_CARD_TYPES)) {
        const def = BASE_CARD_TYPES[type];
        if (!def || def.target !== 'wall') continue;
        for (let q = 0; q < TOWER_ICON_ANGLE_STEPS; q++) for (const active of [false, true]) _getTowerIconSprite(def.color || '#999', TOWER_ICON_ANGLE_TABLE[q], type, active);
    }
}
function _getTowerIconSprite(color, angle, type, active) {
    let qIdx = _quantizeTowerAngleIndex(angle);
    let key = (type || '') + '|' + String(color || '') + '|' + (active ? '1' : '0') + '|' + qIdx;
    let cached = TOWER_ICON_SPRITE_CACHE.get(key);
    if (cached) return cached;

    let c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    let g = c.getContext('2d');
    let cx = 16, cy = 16;
    let qa = TOWER_ICON_ANGLE_TABLE[qIdx];

    if (type === 'laser') {
        g.fillStyle = '#222'; g.beginPath(); g.arc(cx, cy, 10, 0, 6.28); g.fill();
        g.strokeStyle = '#000'; g.stroke();
        g.fillStyle = active ? '#f00' : '#400'; g.beginPath(); g.arc(cx, cy, 6, 0, 6.28); g.fill();
    } else if (type === 'elements') {
        g.save(); g.translate(cx, cy - 2); g.rotate(qa);
        g.fillStyle = '#f44'; g.fillRect(-6, -6, 3, 12);
        g.fillStyle = '#4f4'; g.fillRect(-3, -6, 3, 12);
        g.fillStyle = '#4af'; g.fillRect(0, -6, 3, 12);
        g.fillStyle = '#afe'; g.fillRect(3, -6, 3, 12);
        g.fillStyle = 'black'; g.fillRect(-6, 2, 12, 4);
        g.restore();
    } else if (type && type.startsWith('cloud')) {
        g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy - 2, 12, 0, 6.28); g.fill();
        g.fillStyle = color; g.beginPath();
        g.arc(cx - 4, cy + 1, 5, 0, 6.28); g.arc(cx + 4, cy + 1, 5, 0, 6.28); g.arc(cx, cy - 5, 6, 0, 6.28);
        g.fill();
    } else {
        g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy - 2, 10, 0, 6.28); g.fill();
        g.save(); g.translate(cx, cy - 2); g.rotate(qa);
        g.fillStyle = color; g.fillRect(-6, -6, 12, 12);
        g.fillStyle = 'black'; g.fillRect(0, -2, 12, 4);
        g.restore();
    }

    TOWER_ICON_SPRITE_CACHE.set(key, c);
    _trimSpriteCache(TOWER_ICON_SPRITE_CACHE, TOWER_ICON_SPRITE_CACHE_MAX);
    return c;
}

function drawTowerIcon(ctx, x, y, color, angle, level, type, active) {
    let sprite = _getTowerIconSprite(color, angle, type, active);
    queueDrawImage(ctx, sprite, Math.round(x - 16), Math.round(y - 16));
}

const PROGRESS_BAR_SPRITE_CACHE = new Map();
const PROGRESS_BAR_SPRITE_CACHE_MAX = 4096;
const PROGRESS_BAR_STYLE_ID = new Map();
let _progressBarStyleIdCounter = 1;

function _getProgressBarStyleId(bgColor, fillColor) {
    let styleKey = String(bgColor) + '|' + String(fillColor);
    let id = PROGRESS_BAR_STYLE_ID.get(styleKey);
    if (id) return id;
    id = _progressBarStyleIdCounter++;
    PROGRESS_BAR_STYLE_ID.set(styleKey, id);
    return id;
}

function _getProgressBarSprite(width, height, bgColor, fillColor, pctInt) {
    let w = Math.max(1, Math.floor(width || 1));
    let h = Math.max(1, Math.floor(height || 1));
    let p = Math.max(0, Math.min(100, Math.floor(pctInt || 0)));
    let styleId = _getProgressBarStyleId(bgColor, fillColor);
    let key = styleId + '|' + ((w << 8) | h) + '|' + p;
    let cached = PROGRESS_BAR_SPRITE_CACHE.get(key);
    if (cached) return cached;

    let c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    let g = c.getContext('2d');
    g.fillStyle = bgColor;
    g.fillRect(0, 0, w, h);
    if (p > 0) {
        g.fillStyle = fillColor;
        g.fillRect(0, 0, Math.round((w * p) / 100), h);
    }

    PROGRESS_BAR_SPRITE_CACHE.set(key, c);
    _trimSpriteCache(PROGRESS_BAR_SPRITE_CACHE, PROGRESS_BAR_SPRITE_CACHE_MAX);
    return c;
}

function _drawCachedProgressBar(ctx, centerX, y, width, height, pct, bgColor, fillColor) {
    let w = Math.max(1, Math.floor(width || 1));
    let h = Math.max(1, Math.floor(height || 1));
    let pctInt = Math.round(Math.max(0, Math.min(1, Number(pct) || 0)) * 100);
    let sprite = _getProgressBarSprite(w, h, bgColor, fillColor, pctInt);
    let x = Math.round(centerX - w / 2);
    let py = Math.round(y);
    queueDrawImage(ctx, sprite, x, py);
}

function drawBuildingEnergyProgressBar(ctx, entity, centerX, y, width = 24, height = 3) {
    // (A 2D panel leaves its bars to renderer3d.js drawStructureLabels, as its label.)
    if (_panelRaster2D) return false;
    let maxEnergy = Number(entity && entity.maxEnergy) || 0;
    if (maxEnergy <= 0) return false;
    let energy = Math.max(0, Math.min(Number(entity && entity.energy) || 0, maxEnergy));
    let pct = energy / maxEnergy;
    let isProgress = !!(entity.underConstruction || entity.isUpgrading);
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
    
    // Don't show upgrading progress if at max level
    let showUpgradingProgress = isProgress;
    if (isProgress && entity) {
        let baseLevel = getThingBaseLevel(entity);
        let maxLevel = getThingResearchedMaxLevel(entity);
        if (baseLevel >= maxLevel) {
            showUpgradingProgress = false;
        }
    }
    
    if (!showUpgradingProgress && !hasStackQueue && energy >= maxEnergy) return false;
    const alpha = ctx.globalAlpha;
    if (ctx.__drawImagesImmediately) ctx.globalAlpha = alpha * (entity._r3dStatusOpacity ?? 1);
    if (hasStackQueue) {
        let stackPct = getThingStackingProgressRatio(entity);
        let stackY = y - height;
        _drawCachedProgressBar(ctx, centerX, stackY, width, height, stackPct, '#11291c', '#2fd27f');
    }

    _drawCachedProgressBar(ctx, centerX, y, width, height, pct, showUpgradingProgress ? '#333' : '#600', showUpgradingProgress ? '#fa0' : '#0f0');
    if (ctx.__drawImagesImmediately) ctx.globalAlpha = alpha;
    return true;
}

const FLOOR_ITEM_SPRITE_CACHE = new Map();
const FLOOR_ITEM_SPRITE_CACHE_MAX = 512;
const GOLD_MINE_TILE_SPRITE_CACHE = new Map();

function _drawTrapMineVisual(g, cx, cy, scale = 1, options = null) {
    let isDepleted = !!(options && options.isDepleted);
    let outerColor = isDepleted ? '#565656' : '#666';
    let innerColor = isDepleted ? '#8c3a3a' : '#c22';
    let outerRadius = 11 * scale;
    let innerRadius = 4.5 * scale;

    g.fillStyle = outerColor;
    g.beginPath();
    g.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = innerColor;
    g.beginPath();
    g.arc(cx, cy, innerRadius, 0, Math.PI * 2);
    g.fill();
}

function _buildFloorItemSprite(type) {
    let c = document.createElement('canvas');
    c.width = TILE;
    c.height = TILE;
    let g = c.getContext('2d');
    let x = TILE * 0.5, y = TILE * 0.5;
    if (type === 'sand' || type === 'lava' || type === 'poison_puddle' || type === 'ice_patch' || type === 'water_puddle') {
        let colors = { sand: '#875', lava: '#d22', poison_puddle: '#2d2', ice_patch: '#afe', water_puddle: '#4af' };
        // (Its colour whatever its energy: the bar says how much is left. A
        // black middle growing as it drained made puddles hard to tell apart,
        // and their glyph further out, drawn full, a different picture.)
        g.fillStyle = colors[type]; g.beginPath(); g.arc(x, y, 12, 0, 6.28); g.fill();
    } else if (type === 'farm') {
        g.fillStyle = '#543'; g.fillRect(x - 14, y - 14, 28, 28);
        g.fillStyle = '#da0'; g.beginPath(); g.arc(x, y, 12, 0, 6.28); g.fill();
        g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff7c2'; g.fillText('\u26A1', x, y);
    } else if (type === 'astar_farm') {
        g.fillStyle = '#543'; g.fillRect(x - 14, y - 14, 28, 28);
        g.fillStyle = '#888'; g.beginPath(); g.arc(x, y, 12, 0, 6.28); g.fill();
        g.font = '14px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('\u2605', x, y);
    } else if (type === 'house') {
        g.fillStyle = '#c95';
        g.fillRect(x - 10, y - 6, 20, 14);
        g.fillStyle = '#844';
        g.beginPath();
        g.moveTo(x - 12, y - 6);
        g.lineTo(x, y - 14);
        g.lineTo(x + 12, y - 6);
        g.closePath();
        g.fill();
        g.fillStyle = '#222';
        g.fillRect(x - 2, y + 1, 4, 7);
    } else if (type === 'mine') {
        _drawTrapMineVisual(g, x, y, 1);
    }
    return c;
}

function _getFloorItemSprite(item) {
    if (!item || !item.type) return null;
    let key = item.type;
    let cached = FLOOR_ITEM_SPRITE_CACHE.get(key);
    if (cached) return cached;
    cached = _buildFloorItemSprite(item.type);
    FLOOR_ITEM_SPRITE_CACHE.set(key, cached);
    _trimSpriteCache(FLOOR_ITEM_SPRITE_CACHE, FLOOR_ITEM_SPRITE_CACHE_MAX);
    return cached;
}

function drawFloorItem(ctx, cell, px, py) {
    let item = renderCellItem(cell);
    if (!item || item.draw) return;
    let x = px + 16, y = py + 16;
    // Owner border
    if (renderCellValue(cell, 'owner') >= 0) {
        ctx.strokeStyle = (typeof get2DRenderOwnerColor === 'function' ? get2DRenderOwnerColor(renderCellValue(cell, 'owner')) : '#c8ced8'); ctx.lineWidth = 1;
        ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
    }
    let floorSprite = _getFloorItemSprite(item);
    if (floorSprite) queueDrawImage(ctx, floorSprite, px, py, TILE, TILE);
    drawBuildingEnergyProgressBar(ctx, item, x, y + 2, TILE - 8, 3);
    if (item.textCanvas && shouldShowBuildingLevels(item)) drawLevelTextCache(ctx, item, x, y);
}

function _getGoldMineTileSprite(isActive) {
    let key = isActive ? 'active' : 'depleted';
    let cached = GOLD_MINE_TILE_SPRITE_CACHE.get(key);
    if (cached) return cached;

    let c = document.createElement('canvas');
    c.width = TILE;
    c.height = TILE;
    let g = c.getContext('2d');
    g.clearRect(0, 0, TILE, TILE);
    if (isActive) {
        g.fillStyle = '#fd0';
        g.fillRect(2, 2, TILE - 4, TILE - 4);
    } else {
        g.globalAlpha = 0.28;
        g.fillStyle = '#9a9000';
        g.fillRect(2, 2, TILE - 4, TILE - 4);
        g.globalAlpha = 1;
    }

    g.fillStyle = isActive ? '#fff7c2' : '#c9c08a';
    g.strokeStyle = isActive ? '#7a5b00' : '#6f6740';
    g.lineWidth = 1.25;
    g.font = 'bold 14px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeText('\u26A1', TILE * 0.5, TILE * 0.5 + 1);
    g.fillText('\u26A1', TILE * 0.5, TILE * 0.5 + 1);

    GOLD_MINE_TILE_SPRITE_CACHE.set(key, c);
    return c;
}

function _getAstarMineTileSprite(isActive) {
    let key = isActive ? 'astar_active' : 'astar_depleted';
    let cached = GOLD_MINE_TILE_SPRITE_CACHE.get(key);
    if (cached) return cached;

    let c = document.createElement('canvas');
    c.width = TILE;
    c.height = TILE;
    let g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, TILE, TILE);
    g.fillStyle = isActive ? '#8a8a8a' : '#555';
    g.fillRect(2, 2, TILE - 4, TILE - 4);
    g.fillStyle = isActive ? '#f0f0f0' : '#999';
    g.strokeStyle = isActive ? '#2a2a2a' : '#444';
    g.lineWidth = 1.25;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
        let a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        let px = TILE * 0.5 + Math.cos(a) * 8;
        let py = TILE * 0.5 + Math.sin(a) * 8;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.stroke();

    GOLD_MINE_TILE_SPRITE_CACHE.set(key, c);
    return c;
}

// Shared by the map, build menu and both faces of the 3D workshop signs.
function drawWorkerBuildingEmblem(ctx, cx, cy, s, type) {
    ctx.fillStyle = '#543';
    ctx.fillRect(cx - 12 * s, cy - 12 * s, 24 * s, 24 * s);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (type === 'astar_spawner' || type === 'research') {
        ctx.fillStyle = type === 'astar_spawner' ? '#ccc' : '#aef';
        ctx.font = `bold ${16 * s}px Arial`;
        ctx.fillText(type === 'astar_spawner' ? '★' : 'R', cx, cy + s);
    } else if (type === 'salvager') {
        ctx.fillStyle = '#8d8';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8 * s);
        ctx.lineTo(cx + 7 * s, cy + 4 * s);
        ctx.lineTo(cx - 7 * s, cy + 4 * s);
        ctx.closePath(); ctx.fill();
    } else {
        ctx.fillStyle = type === 'healer_spawner' ? '#fff' : type === 'builder_spawner' ? '#8b5' : '#f3d55b';
        ctx.fillRect(cx - 7 * s, cy - 5 * s, 14 * s, 10 * s);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = s;
        ctx.strokeRect(cx - 7 * s, cy - 5 * s, 14 * s, 10 * s);
        if (type === 'healer_spawner') {
            ctx.fillStyle = '#d22';
            ctx.fillRect(cx - 1.5 * s, cy - 4 * s, 3 * s, 8 * s);
            ctx.fillRect(cx - 4 * s, cy - 1.5 * s, 8 * s, 3 * s);
        } else if (type === 'spawner') {
            ctx.fillStyle = '#111'; ctx.font = `bold ${12 * s}px Arial`;
            ctx.fillText('⚡', cx, cy + s);
        }
    }
}

// Thumbnail cache for build menu and sub-group icons
let _thumbCache = {};
let _thumbImageCache = {};
// One scratch canvas draws every thumbnail: a new canvas and 2D context per
// thumbnail cost more than drawing it. Setting its size resets and clears it.
let _thumbCanvas = null;
// intoCanvas: only draw the thumbnail there (the prewarm encodes it off the
// main thread with toBlob); nothing is cached or returned.
function getItemThumbnail(key, size, intoCanvas = null) {
    let cacheKey = key + '_' + size;
    if (_thumbCache[cacheKey]) return _thumbCache[cacheKey];
    let dpr = window.devicePixelRatio || 1;
    let c = intoCanvas || _thumbCanvas || (_thumbCanvas = document.createElement('canvas'));
    c.width = size * dpr; c.height = size * dpr;
    // A CPU-backed canvas: encoding it (toDataURL, toBlob) reads it back
    // without a costly synchronous GPU readback on the main thread.
    let ctx = c.getContext('2d', { willReadFrequently: true });
    // (No 2D context (a page without canvas support, the node test harness): no picture, nothing cached.
    // Match start makes static markup with thumbnails and must not fail on it.)
    if (!ctx) return '';
    ctx.scale(dpr, dpr);
    let cx = size / 2, cy = size / 2;
    let s = size / 32; // scale factor relative to 32px tile

    let def = BASE_CARD_TYPES[key];
    let us = BASE_UNIT_STATS[key]; // for unit types

    if (key === 'area_upgrader') {
        ctx.fillStyle = '#fd0'; ctx.beginPath(); ctx.arc(cx, cy, 10 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.moveTo(cx, cy - 7 * s); ctx.lineTo(cx - 5 * s, cy + 3 * s); ctx.lineTo(cx + 5 * s, cy + 3 * s); ctx.closePath(); ctx.fill();
    } else if (key === 'shrine') {
        ctx.fillStyle = '#2a1f2a'; ctx.beginPath(); ctx.arc(cx, cy, 13 * s, 0, 6.28); ctx.fill();
        ctx.strokeStyle = def ? def.color : '#c9b'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.stroke();
        ctx.font = `${Math.max(10, Math.round(17 * s))}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💀', cx, cy + 1 * s);
    } else if (key === 'goldmine') {
        ctx.fillStyle = '#fd0'; ctx.fillRect(cx - 10 * s, cy - 10 * s, 20 * s, 20 * s);
        ctx.fillStyle = '#fff7c2';
        ctx.strokeStyle = '#7a5b00';
        ctx.lineWidth = Math.max(1, s * 0.9);
        ctx.font = `${Math.max(11, Math.round(15 * s))}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('\u26A1', cx, cy + 1 * s);
        ctx.fillText('\u26A1', cx, cy + 1 * s);
    } else if (key === 'astarmine') {
        // (The star mine's tile: grey, its star.)
        ctx.fillStyle = '#8f8f8f'; ctx.fillRect(cx - 10 * s, cy - 10 * s, 20 * s, 20 * s);
        ctx.fillStyle = '#f4f4f4';
        ctx.strokeStyle = '#333';
        ctx.lineWidth = Math.max(1, s * 0.9);
        ctx.font = `${Math.max(11, Math.round(15 * s))}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('★', cx, cy + 1 * s);
        ctx.fillText('★', cx, cy + 1 * s);
    } else if (def && def.target === 'wall' && def.isCloud) {
        // Cloud tower
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy - 1 * s, 12 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = def.color; ctx.beginPath();
        ctx.arc(cx - 4 * s, cy + 1 * s, 5 * s, 0, 6.28); ctx.arc(cx + 4 * s, cy + 1 * s, 5 * s, 0, 6.28); ctx.arc(cx, cy - 5 * s, 6 * s, 0, 6.28);
        ctx.fill();
    } else if (def && def.target === 'wall' && def.towerEnergy) {
        // Tower
        let type = key;
        if (type === 'laser') {
            ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(cx, cy, 10 * s, 0, 6.28); ctx.fill();
            ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
            ctx.fillStyle = '#f00'; ctx.beginPath(); ctx.arc(cx, cy, 6 * s, 0, 6.28); ctx.fill();
        } else if (type === 'elements') {
            ctx.fillStyle = "#f44"; ctx.fillRect(cx - 6 * s, cy - 6 * s, 3 * s, 12 * s);
            ctx.fillStyle = "#4f4"; ctx.fillRect(cx - 3 * s, cy - 6 * s, 3 * s, 12 * s);
            ctx.fillStyle = "#4af"; ctx.fillRect(cx, cy - 6 * s, 3 * s, 12 * s);
            ctx.fillStyle = "#afe"; ctx.fillRect(cx + 3 * s, cy - 6 * s, 3 * s, 12 * s);
            ctx.fillStyle = 'black'; ctx.fillRect(cx - 6 * s, cy + 2 * s, 12 * s, 4 * s);
        } else {
            ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, 10 * s, 0, 6.28); ctx.fill();
            ctx.fillStyle = def.color; ctx.fillRect(cx - 6 * s, cy - 6 * s, 12 * s, 12 * s);
            ctx.fillStyle = 'black'; ctx.fillRect(cx, cy - 2 * s, 12 * s, 4 * s);
        }
    } else if (def && def.unitType) {
        // Barrack
        let unitColor = (BASE_UNIT_STATS[def.unitType] || {}).color || '#fff';
        ctx.fillStyle = '#664'; ctx.beginPath();
        ctx.moveTo(cx - 12 * s, cy - 6 * s); ctx.lineTo(cx + 12 * s, cy - 6 * s); ctx.lineTo(cx, cy - 14 * s);
        ctx.fill();
        ctx.fillStyle = unitColor; ctx.beginPath(); ctx.arc(cx, cy + 4 * s, 5 * s, 0, 6.28); ctx.fill();
    } else if (['spawner', 'astar_spawner', 'salvager', 'builder_spawner', 'healer_spawner', 'research'].includes(key)) {
        drawWorkerBuildingEmblem(ctx, cx, cy, s, key);
    } else if (def && def.target === 'floor') {
        // Floor items
        let floorColors = { sand: '#875', lava: '#d22', poison_puddle: '#2d2', ice_patch: '#afe', water_puddle: '#4af' };
        if (floorColors[key]) {
            ctx.fillStyle = floorColors[key]; ctx.beginPath(); ctx.arc(cx, cy, 12 * s, 0, 6.28); ctx.fill();
        } else if (key === 'farm') {
            ctx.fillStyle = '#543'; ctx.fillRect(cx - 14 * s, cy - 14 * s, 28 * s, 28 * s);
            ctx.fillStyle = '#da0'; ctx.beginPath(); ctx.arc(cx, cy, 12 * s, 0, 6.28); ctx.fill();
            ctx.font = `bold ${Math.round(14 * s)}px Arial`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillStyle = "#fff7c2"; ctx.fillText("\u26A1", cx, cy);
        } else if (key === 'astar_farm') {
            ctx.fillStyle = '#543'; ctx.fillRect(cx - 14 * s, cy - 14 * s, 28 * s, 28 * s);
            ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(cx, cy, 12 * s, 0, 6.28); ctx.fill();
            ctx.font = Math.round(14 * s) + "px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillStyle = "#fff"; ctx.fillText("\u2605", cx, cy);
        } else if (key === 'house') {
            ctx.fillStyle = '#c95'; ctx.fillRect(cx - 10 * s, cy - 6 * s, 20 * s, 14 * s);
            ctx.fillStyle = '#844';
            ctx.beginPath();
            ctx.moveTo(cx - 12 * s, cy - 6 * s);
            ctx.lineTo(cx, cy - 14 * s);
            ctx.lineTo(cx + 12 * s, cy - 6 * s);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#222';
            ctx.fillRect(cx - 2 * s, cy + 1 * s, 4 * s, 7 * s);
        } else if (key === 'mine') {
            _drawTrapMineVisual(ctx, cx, cy, s * 0.95);
        }
    } else if (us) {
        // Unit type
        let r = (us.r || 8) * s;
        if (us.vis === 'snake') {
            ctx.lineCap = 'round'; ctx.lineWidth = r * 2;
            ctx.strokeStyle = us.color; ctx.beginPath();
            ctx.moveTo(cx, cy); ctx.lineTo(cx - 6 * s, cy + 4 * s); ctx.lineTo(cx - 10 * s, cy); ctx.stroke();
            ctx.fillStyle = us.color; ctx.beginPath(); ctx.arc(cx, cy, r + 2 * s, 0, 6.28); ctx.fill();
            ctx.fillStyle = "black";
            ctx.beginPath(); ctx.arc(cx - 2 * s, cy - 2 * s, 2 * s, 0, 6.28); ctx.fill();
            ctx.beginPath(); ctx.arc(cx + 2 * s, cy - 2 * s, 2 * s, 0, 6.28); ctx.fill();
        } else if (us.vis === 'triangle') {
            let marked = typeof unitTypeMark === 'function' ? unitTypeMark(key) : '';
            let tr = r * (marked ? 0.95 : 0.5);
            ctx.fillStyle = us.color; ctx.beginPath();
            ctx.moveTo(cx, cy + tr); ctx.lineTo(cx - tr, cy - tr); ctx.lineTo(cx + tr, cy - tr);
            ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
            if (marked) drawUnitTypeMark(ctx, marked, cx, cy - tr * 0.36, tr);
        } else if (us.vis === 'star') {
            if (key === 'collector' || key === 'astar_collector') {
                ctx.font = `${Math.max(10, Math.round(r * 2.2))}px Arial`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = key === 'collector' ? '#ffd34d' : '#f4f4f4';
                ctx.fillText(key === 'collector' ? '⚡' : '★', cx, cy + 1 * s);
            } else {
                ctx.fillStyle = us.color; ctx.beginPath();
                for (let i = 0; i < 5; i++) { let a = (i * 4 * Math.PI) / 5 - Math.PI / 2; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
                ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
            }
        } else if (us.vis === 'triangle_down') {
            ctx.fillStyle = us.color; ctx.beginPath();
            let tr = r;
            ctx.moveTo(cx, cy + tr); ctx.lineTo(cx - tr, cy - tr * 0.5); ctx.lineTo(cx + tr, cy - tr * 0.5);
            ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
        } else if (us.vis === 'rect') {
            ctx.fillStyle = us.color; ctx.fillRect(cx - r, cy - r * 0.7, r * 2, r * 1.4);
            ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(cx - r, cy - r * 0.7, r * 2, r * 1.4);
            if (key === 'researcher_unit') {
                ctx.fillStyle = '#5af';
                ctx.fillRect(cx - r * 0.3, cy - r * 0.35, r * 0.6, r * 0.7);
                ctx.strokeStyle = '#93f';
                ctx.lineWidth = 1;
                ctx.strokeRect(cx - r * 0.3, cy - r * 0.35, r * 0.6, r * 0.7);
            }
        } else if (us.vis === 'mole') {
            ctx.fillStyle = us.color; ctx.beginPath();
            ctx.ellipse(cx, cy, r * 0.8, r * 1.1, 0, 0, Math.PI * 2);
            ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
        } else if (us.vis === 'king') {
            ctx.fillStyle = us.color; ctx.beginPath();
            ctx.moveTo(cx - r, cy + r * 0.4);
            ctx.lineTo(cx - r, cy - r * 0.2);
            ctx.lineTo(cx - r * 0.5, cy + r * 0.1);
            ctx.lineTo(cx, cy - r * 0.7);
            ctx.lineTo(cx + r * 0.5, cy + r * 0.1);
            ctx.lineTo(cx + r, cy - r * 0.2);
            ctx.lineTo(cx + r, cy + r * 0.4);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
        } else {
            ctx.fillStyle = us.color; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.28); ctx.fill();
            ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
        }
    }

    if (intoCanvas) return null;
    _thumbCache[cacheKey] = _thumbnailUrl(c.toDataURL());
    return _thumbCache[cacheKey];
}

// Thumbnails of every building and unit at the info panel's sizes, drawn a
// few at a time while the browser is idle: the first large selection would
// otherwise draw dozens at once (tens of ms of stutter).
const THUMBNAIL_PREWARM_SIZES = [26, 24, 18, 14];
function prewarmItemThumbnails() {
    if (typeof requestIdleCallback !== 'function' || typeof BASE_CARD_TYPES === 'undefined' || typeof BASE_UNIT_STATS === 'undefined') return;
    let keys = [...Object.keys(BASE_CARD_TYPES), ...Object.keys(BASE_UNIT_STATS)];
    let jobs = [];
    for (let size of THUMBNAIL_PREWARM_SIZES) for (let key of keys) jobs.push([key, size]);
    let next = 0;
    // Drawn here (cheap), PNG-encoded by the browser off the main thread
    // (toBlob), cached as a blob: URL when ready.
    let asyncEncode = typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.toBlob === 'function'
        && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
    let step = deadline => {
        while (next < jobs.length && deadline.timeRemaining() > 2) {
            let [key, size] = jobs[next++];
            let cacheKey = key + '_' + size;
            if (_thumbCache[cacheKey]) continue;
            try {
                if (!asyncEncode) { getItemThumbnail(key, size); continue; }
                let c = document.createElement('canvas');
                getItemThumbnail(key, size, c);
                c.toBlob(blob => { if (blob && !_thumbCache[cacheKey]) _thumbCache[cacheKey] = URL.createObjectURL(blob); });
            } catch (_) {}
        }
        if (next < jobs.length) requestIdleCallback(step, { timeout: 2000 });
    };
    requestIdleCallback(step, { timeout: 2000 });
}

// Thumbnails are repeated throughout the panel HTML, which is rebuilt on
// every selection: a short blob: URL instead of a ~1.6 KB data: URL per use
// keeps that HTML (and its parsing) small. Falls back to the data: URL.
function _thumbnailUrl(dataUrl) {
    if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof atob !== 'function') return dataUrl;
    try {
        let comma = dataUrl.indexOf(',');
        let binary = atob(dataUrl.slice(comma + 1));
        let bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return URL.createObjectURL(new Blob([bytes], { type: dataUrl.slice(5, dataUrl.indexOf(';')) || 'image/png' }));
    } catch (_) {
        return dataUrl;
    }
}

function getItemThumbnailImage(key, size) {
    let cacheKey = key + '_' + size;
    if (_thumbImageCache[cacheKey]) return _thumbImageCache[cacheKey];
    let img = new Image();
    img.src = getItemThumbnail(key, size);
    _thumbImageCache[cacheKey] = img;
    return img;
}

function getBuildPreviewLevelFromMultiplier() {
    let stacks = buildStackCount();
    return stackCountToLevel(stacks);
}

function getTowerPreviewVisionRange(type, level) {
    let vr = getBuildingStatForOwner(localPlayerId, type, level, 'visionRange');
    if (!Number.isFinite(vr)) return 0;
    return vr;
}

function drawBuildPlacementGhost(ctx, gx, gy, key, canBuild, previewLevel, overlayViewMinX, overlayViewMinY, overlayViewMaxX, overlayViewMaxY) {
    let img = getItemThumbnailImage(key, 30);
    if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = canBuild ? 0.78 : 0.62;
        queueDrawImage(ctx, img, gx * TILE + 1, gy * TILE + 1, TILE - 2, TILE - 2);
        ctx.restore();
    }

    let def = BASE_CARD_TYPES[key];
    if (renderRangeMode !== RENDER_RANGE_NONE && def && def.target === 'wall' && def.towerEnergy && !def.isCloud) {
        let rrArea = getTowerPreviewVisionRange(key, previewLevel);
        _drawAreaRangeOverlay2D(
            ctx,
            gx * TILE + TILE / 2,
            gy * TILE + TILE / 2,
            rrArea,
            canBuild ? 'rgba(80,255,80,0.45)' : 'rgba(255,90,90,0.45)',
            overlayViewMinX,
            overlayViewMinY,
            overlayViewMaxX,
            overlayViewMaxY
        );
    }
}

function getCurrentBuildPreviewData() {
    if (!selectedBuildItem) return null;
    let gx = Math.floor(mouseWorldX / TILE), gy = Math.floor(mouseWorldY / TILE);
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return null;

    let previewLevel = getBuildPreviewLevelFromMultiplier();
    let preview = {
        key: selectedBuildItem,
        gx,
        gy,
        canBuild: false,
        previewLevel,
        image: getItemThumbnailImage(selectedBuildItem, 30),
        rangeRadiusArea: 0,
        areaCells: null,
        filledCount: 0,
        areaCellCount: 0,
        areaMultiplierLevel: 0,
        areaUpgradeCost: 0,
        areaCenterX: gx + 0.5,
        areaCenterY: gy + 0.5,
    };

    let buildTileVisible = isTileActuallyVisibleToPlayer(localPlayerId, gx, gy);

    if (selectedBuildItem === 'area_upgrader') {
        let aId = renderCellValue(grid[gy][gx], 'areaId');
        let area = getAreaById(aId);
        if (!area) return preview;
        let areaCells = _getCanonicalAreaCellsById(aId, area);
        if (areaCells.length <= 0) return preview;
        let areaContested = _areaHasForeignBuildPresence(aId, localPlayerId);
        let filledCount = 0;
        let cells = [];
        for (let cp of areaCells) {
            let c = grid[Math.floor(cp / GRID_W)][(cp % GRID_W)];
            let occupied = false;
            if (renderCellValue(c, 'type') === TYPE_WALL && getTowerAtTile((cp % GRID_W), Math.floor(cp / GRID_W))) occupied = true;
            else if (renderCellItem(c)) occupied = true;
            else if (getBarrackAtTile((cp % GRID_W), Math.floor(cp / GRID_W))) occupied = true;
            else if (getSpawnerAtTile((cp % GRID_W), Math.floor(cp / GRID_W))) occupied = true;
            if (occupied) filledCount++;
            cells.push({ x: (cp % GRID_W), y: Math.floor(cp / GRID_W), occupied });
        }
        preview.areaCells = cells;
        preview.filledCount = filledCount;
        preview.areaCellCount = areaCells.length;
        preview.areaMultiplierLevel = area.multiplierLevel || 0;
        preview.areaUpgradeCost = getAreaUpgradeCost(preview.areaMultiplierLevel);
        preview.areaCenterX = areaCells.reduce((sum, cell) => sum + cell.x + 0.5, 0) / Math.max(1, areaCells.length);
        preview.areaCenterY = areaCells.reduce((sum, cell) => sum + cell.y + 0.5, 0) / Math.max(1, areaCells.length);
        preview.canBuild = buildTileVisible && !areaContested && filledCount === areaCells.length && preview.areaMultiplierLevel < 5;
    } else {
        preview.canBuild = buildTileVisible && (canBuildAt(gx, gy, localPlayerId, selectedBuildItem) || canStackAt(gx, gy, selectedBuildItem, localPlayerId));
    }

    let def = BASE_CARD_TYPES[selectedBuildItem];
    if (renderRangeMode !== RENDER_RANGE_NONE && def && def.target === 'wall' && def.towerEnergy && !def.isCloud) {
        preview.rangeRadiusArea = getTowerPreviewVisionRange(selectedBuildItem, previewLevel);
    }
    return preview;
}

// ============================================================
// RENDER
// ============================================================
// Pre-compute area color lookup (rebuilt when dirtyAreas)
let _areaById; perMatch(() => { _areaById = []; });
let _areaColorCache; perMatch(() => { _areaColorCache = null; }); // Array: [areaId] -> color string
let _areaOutlinePathCache; perMatch(() => { _areaOutlinePathCache = null; }); // Array: [areaId] -> Path2D
let _combinedBgCanvas; perMatch(() => { _combinedBgCanvas = null; }); // Full world background (grid + area outlines)
let _combinedBgCtx; perMatch(() => { _combinedBgCtx = null; });
// World-space mip levels are updated with terrain edits, never with the camera.
let _backgroundMipLevels; perMatch(() => { _backgroundMipLevels = []; });
let _backgroundContentVersion; perMatch(() => { _backgroundContentVersion = 0; });
let _backgroundChanges; perMatch(() => { _backgroundChanges = []; });
// The part of the background changed since `from` (0..1 of its sides); null: not known, all of it.
function backgroundChangedSince(from) {
    if (!(from > 0) || _backgroundContentVersion - from > 100) return null;
    const R = { minX: 1, minY: 1, maxX: 0, maxY: 0 };
    for (let v = from + 1; v <= _backgroundContentVersion; v++) {
        const c = _backgroundChanges[v % 128];
        if (!c || c.version !== v) return null;
        R.minX = Math.min(R.minX, c.minX); R.minY = Math.min(R.minY, c.minY); R.maxX = Math.max(R.maxX, c.maxX); R.maxY = Math.max(R.maxY, c.maxY);
    }
    return R;
}
let _combinedTerrainCanvas; perMatch(() => { _combinedTerrainCanvas = null; }); // Base terrain only (floor/walls)
let _combinedTerrainCtx; perMatch(() => { _combinedTerrainCtx = null; });
let _combinedTerrainDirty; perMatch(() => { _combinedTerrainDirty = true; });
let _combinedTerrainDirtyFull; perMatch(() => { _combinedTerrainDirtyFull = true; });
let _combinedTerrainDirtyBounds; perMatch(() => { _combinedTerrainDirtyBounds = null; }); // {minGx,minGy,maxGx,maxGy}
let _minimapStaticCanvas; perMatch(() => { _minimapStaticCanvas = null; });
let _minimapStaticCtx; perMatch(() => { _minimapStaticCtx = null; });
let _minimapStaticDirty; perMatch(() => { _minimapStaticDirty = true; });
let _minimapStaticScale; perMatch(() => { _minimapStaticScale = 0; });
let _minimapStaticTilePx; perMatch(() => { _minimapStaticTilePx = 0; });
let _staticCacheNeedsCommit; perMatch(() => { _staticCacheNeedsCommit = true; });
let _staticCacheCommitVersion; perMatch(() => { _staticCacheCommitVersion = -1; });
let _staticLayerCache; perMatch(() => { _staticLayerCache = {
    valid: false,
    cameraX: 0,
    cameraY: 0,
    zoom: 1,
    viewW: 0,
    viewH: 0,
    dpr: 1,
    minGx: 0,
    minGy: 0,
    maxGx: 0,
    maxGy: 0,
    fullVisibility: false,
    visibilityVersion: -1,
    staticCommitVersion: -1
}; });
const _visibilityFogMinAlpha = 0.01;
const _visibilityFogGamma = 1.8;

function invalidateStaticLayerCache() {
    _staticLayerCache.valid = false;
}

function getAreaById(areaId) {
    if (!Number.isFinite(areaId) || areaId < 0 || areaId >= _areaById.length) return null;
    return _areaById[areaId] || null;
}

function _requestStaticCacheCommit() {
    _staticCacheNeedsCommit = true;
}

function _clampTileRect(minGx, minGy, maxGx, maxGy, out = {}) {
    minGx = Math.max(0, Math.min(GRID_W - 1, Math.floor(minGx)));
    minGy = Math.max(0, Math.min(GRID_H - 1, Math.floor(minGy)));
    maxGx = Math.max(0, Math.min(GRID_W - 1, Math.floor(maxGx)));
    maxGy = Math.max(0, Math.min(GRID_H - 1, Math.floor(maxGy)));
    if (maxGx < minGx || maxGy < minGy) return null;
    out.minGx = minGx; out.minGy = minGy; out.maxGx = maxGx; out.maxGy = maxGy;
    return out;
}

// The ground's walls a tile for the GPU on large maps (renderer.js
// getGroundTilesForGpu, renderer3d.js drawBackground): a byte a tile (255 a
// wall), its rows to upload since the renderer last took them. Marked with
// the terrain's own dirty rects.
// (Per dirty row its tiles' x range (rx0 / rx1): a battle's buildings gone all over the map made the dirty rows most
// of it every tick, each read again whole; only the tiles marked are now, and rows go up only where a wall changed.)
let _groundTiles; perMatch(() => { _groundTiles = { mask: null, w: 0, h: 0, version: 0, full: true, dirtyY0: -1, dirtyY1: -1, upY0: -1, upY1: -1, floor: null, wall: null, rx0: null, rx1: null }; });
// Whether the WebGL ground draws the tiles now (the 2D background is then not
// made: renderer.js's background commit skips it; the 2D view clears this).
let _groundTilesActive; perMatch(() => { _groundTilesActive = false; });
function _markGroundTileRows(y0, y1, x0 = 0, x1 = GRID_W - 1) {
    const G = _groundTiles;
    y0 = Math.max(0, y0); y1 = Math.min(GRID_H - 1, y1); x0 = Math.max(0, x0); x1 = Math.min(GRID_W - 1, x1);
    if (y0 > y1 || x0 > x1) return;
    if (!G.rx0 || G.rx0.length !== GRID_H) { G.rx0 = new Int32Array(GRID_H).fill(GRID_W); G.rx1 = new Int32Array(GRID_H).fill(-1); }
    const A = G.rx0, B = G.rx1;
    for (let y = y0; y <= y1; y++) { if (x0 < A[y]) A[y] = x0; if (x1 > B[y]) B[y] = x1; }
    if (G.dirtyY0 < 0 || y0 < G.dirtyY0) G.dirtyY0 = y0;
    if (y1 > G.dirtyY1) G.dirtyY1 = y1;
}
function _markCombinedTerrainFullDirty() {
    _groundTiles.full = true;
    _combinedTerrainDirty = true;
    _combinedTerrainDirtyFull = true;
    _combinedTerrainDirtyBounds = null;
}

function _markCombinedTerrainRectDirty(minGx, minGy, maxGx, maxGy) {
    // Pad by one tile so neighboring wall borders/outlines stay coherent.
    let rect = _clampTileRect(minGx - 1, minGy - 1, maxGx + 1, maxGy + 1);
    if (!rect) return;
    _markGroundTileRows(rect.minGy, rect.maxGy, rect.minGx, rect.maxGx);
    _combinedTerrainDirty = true;
    if (_combinedTerrainDirtyFull) return;
    if (_combinedTerrainDirtyBounds) {
        _combinedTerrainDirtyBounds.minGx = Math.min(_combinedTerrainDirtyBounds.minGx, rect.minGx);
        _combinedTerrainDirtyBounds.minGy = Math.min(_combinedTerrainDirtyBounds.minGy, rect.minGy);
        _combinedTerrainDirtyBounds.maxGx = Math.max(_combinedTerrainDirtyBounds.maxGx, rect.maxGx);
        _combinedTerrainDirtyBounds.maxGy = Math.max(_combinedTerrainDirtyBounds.maxGy, rect.maxGy);
    } else {
        _combinedTerrainDirtyBounds = rect;
    }
}

function _hasPendingStaticCacheDirty() {
    return !!(
        _staticCacheNeedsCommit ||
        _combinedBgDirtyFull ||
        _combinedBgDirtyBounds ||
        _combinedTerrainDirty ||
        _minimapStaticDirty ||
        dirtyGrid ||
        dirtyAreas
    );
}

// scope: 'all' | 'background' | 'minimap'
function commitStaticCaches(force = false, scope = 'all') {
    let wantsBackground = scope === 'all' || scope === 'background';
    let wantsMinimap = scope === 'all' || scope === 'minimap';

    let hasBackgroundDirty =
        !!_combinedBgDirtyFull ||
        !!_combinedBgDirtyBounds ||
        !!_combinedTerrainDirty ||
        !!dirtyGrid ||
        !!dirtyAreas ||
        !_combinedBgCanvas ||
        !_combinedBgCtx;
    let hasMinimapDirty =
        !!_minimapStaticDirty ||
        !_minimapStaticCanvas;

    let shouldCommitBackground = wantsBackground && (force || hasBackgroundDirty);
    let shouldCommitMinimap = wantsMinimap && (force || hasMinimapDirty);
    if (!shouldCommitBackground && !shouldCommitMinimap) return;
    let didRebuild = false;

    if (shouldCommitBackground) {
        rebuildCombinedBackgroundCache();
        didRebuild = true;
    }

    if (shouldCommitMinimap) {
        let scale = minimapScale();
        let tilePx = Math.max(1, scale);
        if (_minimapStaticDirty || !_minimapStaticCanvas || _minimapStaticScale !== scale || _minimapStaticTilePx !== tilePx) {
            rebuildMinimapStaticLayer(scale, tilePx);
            didRebuild = true;
        }
    }

    _staticCacheNeedsCommit = _hasPendingStaticCacheDirty();
    if (didRebuild) _staticCacheCommitVersion++;
}

// The dirty rects themselves (up to 64; past that their bounds): buildings
// placed or lost all over the map redraw their own tiles, not the box
// around them all (most of the map).
let _combinedBgDirtyRects; perMatch(() => { _combinedBgDirtyRects = []; });
const COMBINED_BG_DIRTY_RECTS_MAX = 64;
function _markCombinedBgFullDirty() {
    _combinedBgDirtyFull = true;
    _combinedBgDirtyBounds = null;
    _combinedBgDirtyRects = [];
    _markCombinedTerrainFullDirty();
    _minimapStaticDirty = true;
    dirtyGrid = true;
    dirtyAreas = true;
    _requestStaticCacheCommit();
}

const _combinedBgClampScratch = { minGx: 0, minGy: 0, maxGx: 0, maxGy: 0 };
function _markCombinedBgRectDirty(minGx, minGy, maxGx, maxGy, markAreas = false, terrainChanged = false) {
    let rect = _clampTileRect(minGx, minGy, maxGx, maxGy, _combinedBgClampScratch);
    if (!rect) return;
    minGx = rect.minGx;
    minGy = rect.minGy;
    maxGx = rect.maxGx;
    maxGy = rect.maxGy;

    // (The terrain's tiles alone where the outlines are the GPU's: rebuildCombinedBackgroundCache.)
    if (!_combinedBgDirtyFull && (terrainChanged || !_areaOutlinesOnGpu())) {
        if (_combinedBgDirtyBounds) {
            _combinedBgDirtyBounds.minGx = Math.min(_combinedBgDirtyBounds.minGx, minGx);
            _combinedBgDirtyBounds.minGy = Math.min(_combinedBgDirtyBounds.minGy, minGy);
            _combinedBgDirtyBounds.maxGx = Math.max(_combinedBgDirtyBounds.maxGx, maxGx);
            _combinedBgDirtyBounds.maxGy = Math.max(_combinedBgDirtyBounds.maxGy, maxGy);
        } else {
            _combinedBgDirtyBounds = { minGx, minGy, maxGx, maxGy };
        }
        if (_combinedBgDirtyRects && _combinedBgDirtyRects.length < COMBINED_BG_DIRTY_RECTS_MAX) _combinedBgDirtyRects.push({ minGx, minGy, maxGx, maxGy });
        else _combinedBgDirtyRects = null;
    }

    if (terrainChanged) _markCombinedTerrainRectDirty(minGx, minGy, maxGx, maxGy);
    // (The minimap: a few tiles' pixels again, else all of it.)
    if ((maxGx - minGx + 1) * (maxGy - minGy + 1) <= 64 && typeof minimapStaticTileChanged === 'function') {
        for (let y = minGy; y <= maxGy; y++) for (let x = minGx; x <= maxGx; x++) minimapStaticTileChanged(x, y);
    } else _minimapStaticDirty = true;
    dirtyGrid = true;
    if (markAreas) dirtyAreas = true;
    _requestStaticCacheCommit();
}

function _markCombinedBgTileDirty(gx, gy, pad = 0, terrainChanged = false) {
    let safePad = Math.max(0, Math.floor(Number(pad) || 0));
    // Terrain edits draw wall/floor fills and strokes that can bleed one tile over,
    // so expand dirty rect to avoid leaving thin stale edge fragments.
    if (terrainChanged) safePad = Math.max(safePad, 1);
    _markCombinedBgRectDirty(gx - safePad, gy - safePad, gx + safePad, gy + safePad, false, terrainChanged);
}

function _markCombinedBgAreaDirty(areaId, pad = 1) {
    let area = getAreaById(areaId);
    if (!area || !area.cells || area.cells.length <= 0) return;

    _markCombinedBgRectDirty(area.minGx - pad, area.minGy - pad, area.maxGx + pad, area.maxGy + pad, true);
}

function _areaIntersectsTileRect(area, minGx, minGy, maxGx, maxGy) {
    if (!area) return false;
    return area.maxGx >= minGx && area.minGx <= maxGx && area.maxGy >= minGy && area.minGy <= maxGy;
}

function _drawCombinedBackgroundRegion(c, minGx, minGy, maxGx, maxGy, redrawAreaOutlines) {
    let startX = minGx * TILE;
    let startY = minGy * TILE;
    let width = (maxGx - minGx + 1) * TILE;
    let height = (maxGy - minGy + 1) * TILE;

    c.clearRect(startX, startY, width, height);
    if (_combinedTerrainDirty || !_combinedTerrainCanvas || !_combinedTerrainCtx) {
        rebuildCombinedTerrainCache();
    }
    const tx = _combinedTerrainCanvas.width / WORLD_W, ty = _combinedTerrainCanvas.height / WORLD_H;
    c.drawImage(_combinedTerrainCanvas, startX * tx, startY * ty, width * tx, height * ty, startX, startY, width, height);

    // (Drawn by the GPU's ground shader instead, crisp at any zoom:
    // renderer.js getAreaGridForGpu.)
    if (redrawAreaOutlines && _areaOutlinePathCache && _areaColorCache && !_areaOutlinesOnGpu()) {
        c.save();
        c.beginPath();
        c.rect(startX, startY, width, height);
        c.clip();
        c.lineWidth = 2;
        for (let area of areas) {
            if (!_areaIntersectsTileRect(area, minGx, minGy, maxGx, maxGy)) continue;
            let path = _areaOutlinePathCache[area.id];
            if (!path) continue;
            c.strokeStyle = _areaColorCache[area.id];
            c.stroke(path);
        }
        c.restore();
    }
}

function ensureVisibilityMaskCanvas() {
    if (!_visibilityMaskCanvas || _visibilityMaskCanvas.width !== GRID_W * 2 || _visibilityMaskCanvas.height !== GRID_H * 2) {
        _visibilityMaskCanvas = document.createElement('canvas');
        _visibilityMaskCanvas.width = GRID_W * 2;
        _visibilityMaskCanvas.height = GRID_H * 2;
        _visibilityMaskCtx = _visibilityMaskCanvas.getContext('2d');
        _visibilityMaskVersion = -1;
        _visibilityMaskFullVisibility = false;
    }
    if (!_visibilityMaskGridCanvas || _visibilityMaskGridCanvas.width !== GRID_W || _visibilityMaskGridCanvas.height !== GRID_H) {
        _visibilityMaskGridCanvas = document.createElement('canvas');
        _visibilityMaskGridCanvas.width = GRID_W;
        _visibilityMaskGridCanvas.height = GRID_H;
        _visibilityMaskGridCtx = _visibilityMaskGridCanvas.getContext('2d', { willReadFrequently: false });
        _visibilityMaskVersion = -1;
        _visibilityMaskFullVisibility = false;
    }
}

// Fog alpha by light level, tabulated (one pow per tile per tick was the
// bulk of this rebuild on large maps). Rebuilt if the fog curve changes.
const VISIBILITY_FOG_LUT_STEPS = 2048;
let _visibilityFogLut = null, _visibilityFogLutGamma = NaN, _visibilityFogLutMin = NaN;
function _getVisibilityFogAlphaLut() {
    if (_visibilityFogLut && _visibilityFogLutGamma === _visibilityFogGamma && _visibilityFogLutMin === _visibilityFogMinAlpha) return _visibilityFogLut;
    let lut = new Uint8ClampedArray(VISIBILITY_FOG_LUT_STEPS + 1);
    for (let k = 0; k <= VISIBILITY_FOG_LUT_STEPS; k++) {
        let fogAlpha = Math.pow(1 - k / VISIBILITY_FOG_LUT_STEPS, _visibilityFogGamma);
        lut[k] = fogAlpha <= _visibilityFogMinAlpha ? 0 : Math.round(Math.max(0, Math.min(1, fogAlpha)) * 255);
    }
    _visibilityFogLut = lut;
    _visibilityFogLutGamma = _visibilityFogGamma;
    _visibilityFogLutMin = _visibilityFogMinAlpha;
    return lut;
}

function rebuildVisibilityMaskCacheIfNeeded() {
    const visibilityGrid = getRenderVisibilityGrid();
    ensureVisibilityMaskCanvas();
    if (!_visibilityMaskCtx || !_visibilityMaskGridCtx) return;

    if (fullVisibility) {
        _visibilityMaskVersion = visibilityVersion;
        if (_visibilityMaskFullVisibility) return;
        _visibilityMaskFullVisibility = true;
        _visibilityMaskCtx.clearRect(0, 0, _visibilityMaskCanvas.width, _visibilityMaskCanvas.height);
        return;
    }
    if (_visibilityMaskVersion === visibilityVersion && !_visibilityMaskFullVisibility) return;

    let invNorm = 1 / Math.max(0.0001, Number(VISIBILITY_LIGHT_NORMALIZATION_RANGE) || 6);
    if (_visibilityMaskUnitFloor.length !== GRID_W * GRID_H) _visibilityMaskUnitFloor = new Float32Array(GRID_W * GRID_H);
    else _visibilityMaskUnitFloor.fill(0);
    // Keep a moving vision source lit in the presentation mask while the
    // smoothed world grid catches up with its new tile.
    for (let u of units) {
        let sourceLight = getVisualUnitSourceLight(u);
        if (!(sourceLight > 0)) continue;
        let gx = Math.floor(u.x / TILE), gy = Math.floor(u.y / TILE);
        if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) continue;
        let index = gy * GRID_W + gx;
        _visibilityMaskUnitFloor[index] = Math.max(_visibilityMaskUnitFloor[index], sourceLight);
    }
    let imageData = _visibilityMaskGridCanvas._visibilityImageData;
    let changed = !imageData || _visibilityMaskFullVisibility;
    if (!imageData) {
        imageData = _visibilityMaskGridCanvas._visibilityImageData = _visibilityMaskGridCtx.createImageData(GRID_W, GRID_H);
        for (let i = 0; i < imageData.data.length; i += 4) {
            imageData.data[i] = imageData.data[i + 1] = imageData.data[i + 2] = 10;
        }
    }
    let data = imageData.data;
    let fogLut = _getVisibilityFogAlphaLut();
    let i = 0;
    for (let y = 0; y < GRID_H; y++) {
        let row = visibilityGrid[y];
        for (let x = 0; x < GRID_W; x++) {
            let raw = Math.max(row ? (row[x] || 0) : 0, _visibilityMaskUnitFloor[y * GRID_W + x]);
            let lightLevel = Math.max(0, Math.min(1, raw * invNorm));
            let alpha = fogLut[Math.round(lightLevel * VISIBILITY_FOG_LUT_STEPS)];
            i += 3;
            if (data[i] !== alpha) changed = true;
            data[i++] = alpha;
        }
    }
    _visibilityMaskVersion = visibilityVersion;
    _visibilityMaskFullVisibility = false;
    if (!changed) return;
    _visibilityMaskGridCtx.putImageData(imageData, 0, 0);

    _visibilityMaskCtx.clearRect(0, 0, _visibilityMaskCanvas.width, _visibilityMaskCanvas.height);
    _visibilityMaskCtx.save();
    _visibilityMaskCtx.imageSmoothingEnabled = false;
    _visibilityMaskCtx.filter = 'blur(1px)';
    _visibilityMaskCtx.drawImage(_visibilityMaskGridCanvas, 0, 0, _visibilityMaskCanvas.width, _visibilityMaskCanvas.height);
    _visibilityMaskCtx.restore();
    _visibilityMaskCanvas._visibilityContentVersion = (_visibilityMaskCanvas._visibilityContentVersion || 0) + 1;
}

function ensureCombinedBgCanvas() {
    const scale = Math.min(1, 2048 / Math.max(WORLD_W, WORLD_H));
    const width = Math.ceil(WORLD_W * scale), height = Math.ceil(WORLD_H * scale);
    if (!_combinedBgCanvas || _combinedBgCanvas.width !== width || _combinedBgCanvas.height !== height) {
        _combinedBgCanvas = document.createElement('canvas');
        _combinedBgCanvas.width = width;
        _combinedBgCanvas.height = height;
        _combinedBgCtx = _combinedBgCanvas.getContext('2d');
        _combinedBgCtx.setTransform(width / WORLD_W, 0, 0, height / WORLD_H, 0, 0);
        _combinedBgCtx.imageSmoothingEnabled = false;
        _areaColorCache = null;
        _areaOutlinePathCache = null;
        _markCombinedTerrainFullDirty();
        _markCombinedBgFullDirty();
        invalidateStaticLayerCache();
    }
}

function ensureCombinedTerrainCanvas() {
    const scale = Math.min(1, 2048 / Math.max(WORLD_W, WORLD_H));
    const width = Math.ceil(WORLD_W * scale), height = Math.ceil(WORLD_H * scale);
    if (!_combinedTerrainCanvas || _combinedTerrainCanvas.width !== width || _combinedTerrainCanvas.height !== height) {
        _combinedTerrainCanvas = document.createElement('canvas');
        _combinedTerrainCanvas.width = width;
        _combinedTerrainCanvas.height = height;
        _combinedTerrainCtx = _combinedTerrainCanvas.getContext('2d');
        _combinedTerrainCtx.setTransform(width / WORLD_W, 0, 0, height / WORLD_H, 0, 0);
        _combinedTerrainCtx.imageSmoothingEnabled = false;
        _markCombinedTerrainFullDirty();
    }
}

let _terrainOverviewCanvas; perMatch(() => { _terrainOverviewCanvas = null; });
let _terrainOverviewPixels; perMatch(() => { _terrainOverviewPixels = null; });
// LAVA_TILES tiles of molten rock, periodic: one smooth field, a little bent by others, through a ramp of close reds and
// oranges, patches several tiles wide. No lines, specks or bright spots: the map's things are what should catch the eye.
let _lavaCanvas = null;
const LAVA_RAMP = [[0, 150, 21, 15], [.35, 163, 27, 15], [.65, 182, 40, 13], [1, 199, 57, 15]], LAVA_TILES = 16;
function getLavaCanvas() {
    if (_lavaCanvas) return _lavaCanvas;
    const canvas = _lavaCanvas = document.createElement('canvas');
    const size = canvas.width = canvas.height = 512;
    const c = canvas.getContext('2d'), img = c.createImageData(size, size), D = img.data;
    // Gradient noise on an n x n lattice that repeats with the bake, -1..1.
    let seed = 719;
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const field = n => {
        const gx = new Float32Array(n * n), gy = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) { const a = rand() * 2 * Math.PI; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
        return (u, v) => {
            u = (u - Math.floor(u)) * n; v = (v - Math.floor(v)) * n;
            const x = Math.min(n - 1, u | 0), y = Math.min(n - 1, v | 0), fx = u - x, fy = v - y, x1 = (x + 1) % n, y1 = (y + 1) % n;
            const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
            const a = gx[y * n + x] * fx + gy[y * n + x] * fy, b = gx[y * n + x1] * (fx - 1) + gy[y * n + x1] * fy;
            const c = gx[y1 * n + x] * fx + gy[y1 * n + x] * (fy - 1), d = gx[y1 * n + x1] * (fx - 1) + gy[y1 * n + x1] * (fy - 1);
            return (a + (b - a) * sx + (c + (d - c) * sx - a - (b - a) * sx) * sy) * 1.5;
        };
    };
    const bendX = field(3), bendY = field(3), flow = field(4), fold = field(7);
    for (let y = 0, o = 0; y < size; y++) for (let x = 0; x < size; x++, o += 4) {
        const u = x / size, v = y / size, bx = u + .07 * bendX(u, v), by = v + .07 * bendY(u, v);
        const t = Math.max(0, Math.min(1, .5 + .62 * flow(bx, by) + .2 * fold(bx, by)));
        let k = 1;
        while (k < LAVA_RAMP.length - 1 && t > LAVA_RAMP[k][0]) k++;
        const A = LAVA_RAMP[k - 1], B = LAVA_RAMP[k], m = (t - A[0]) / (B[0] - A[0]), e = m * m * (3 - 2 * m);
        // (A little dither: so close a ramp bands on an 8-bit screen.)
        const d = rand() - .5;
        for (let i = 0; i < 3; i++) D[o + i] = A[i + 1] + (B[i + 1] - A[i + 1]) * e + d + .5;
        D[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return canvas;
}

// Downsample once for the canvas overview. Terrain updates then copy
// native-size tiles, while WebGL keeps the original for close views.
let _lavaOverview = null;
function _drawVoidTiles(c, rect) {
    const V = getVoidTilesForGpu();
    if (!V) return;
    if (!_lavaOverview) {
        _lavaOverview = document.createElement('canvas');
        _lavaOverview.width = _lavaOverview.height = TILE * LAVA_TILES;
        const g = _lavaOverview.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(getLavaCanvas(), 0, 0, TILE * LAVA_TILES, TILE * LAVA_TILES);
    }
    for (let y = rect.minGy; y <= rect.maxGy; y++) for (let x = rect.minGx; x <= rect.maxGx; x++) {
        const sides = V.mask[y * GRID_W + x];
        if (!sides) continue;
        const X = x * TILE, Y = y * TILE;
        c.drawImage(_lavaOverview, x % LAVA_TILES * TILE, y % LAVA_TILES * TILE, TILE, TILE, X, Y, TILE, TILE);
        if (!(sides & 15)) continue;
        c.save();
        c.translate(X, Y);
        for (let i = 0; i < 4; i++) {
            if (sides & (1 << i)) {
                c.fillStyle = '#1c151a'; c.fillRect(0, 0, TILE, 8);
                c.fillStyle = '#4c4547'; c.fillRect(1, 1, 15, 3); c.fillRect(17, 1, 15, 3);
                c.fillStyle = '#703527'; c.fillRect(0, 5, 8, 2); c.fillRect(9, 5, 15, 2); c.fillRect(25, 5, 7, 2);
                c.fillStyle = '#b54b25'; c.fillRect(0, 7, TILE, 1);
                c.fillStyle = '#999190'; c.fillRect(0, 0, TILE, 1);
            }
            c.translate(TILE, 0); c.rotate(Math.PI / 2);
        }
        c.restore();
    }
}
function rebuildCombinedTerrainCache() {
    ensureCombinedTerrainCanvas();
    let c = _combinedTerrainCtx;
    let rect = _combinedTerrainDirtyFull
        ? { minGx: 0, minGy: 0, maxGx: GRID_W - 1, maxGy: GRID_H - 1 }
        : (_combinedTerrainDirtyBounds || null);
    if (!rect) {
        _combinedTerrainDirty = false;
        return;
    }

    // At large world sizes one terrain sample per tile is enough for the
    // bounded overview. Avoid millions of Canvas path/fill commands.
    if (WORLD_W > 4096 || WORLD_H > 4096) {
        if (!_terrainOverviewCanvas || _terrainOverviewCanvas.width !== GRID_W || _terrainOverviewCanvas.height !== GRID_H) {
            _terrainOverviewCanvas = document.createElement('canvas');
            _terrainOverviewCanvas.width = GRID_W; _terrainOverviewCanvas.height = GRID_H;
            _terrainOverviewPixels = _terrainOverviewCanvas.getContext('2d').createImageData(GRID_W, GRID_H);
        }
        const pixels = _terrainOverviewPixels.data;
        const parse = color => {
            let hex = color.replace('#', '');
            if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
            const n = parseInt(hex, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
        };
        const floor = parse(C_FLOOR), wall = parse(C_WALL), voidC = [172, 33, 14], rimC = [140, 46, 34];
        const V = getVoidTilesForGpu();
        for (let y = rect.minGy; y <= rect.maxGy; y++) for (let x = rect.minGx; x <= rect.maxGx; x++) {
            const type = renderCellValue(grid[y][x], 'type');
            const color = type === TYPE_VOID ? (V && (V.mask[y * GRID_W + x] & 15) ? rimC : voidC) : type === TYPE_WALL ? wall : floor, i = (y * GRID_W + x) * 4;
            pixels[i] = color[0]; pixels[i + 1] = color[1]; pixels[i + 2] = color[2]; pixels[i + 3] = 255;
        }
        const w = rect.maxGx - rect.minGx + 1, h = rect.maxGy - rect.minGy + 1;
        _terrainOverviewCanvas.getContext('2d').putImageData(_terrainOverviewPixels, 0, 0, rect.minGx, rect.minGy, w, h);
        c.drawImage(_terrainOverviewCanvas, rect.minGx, rect.minGy, w, h, rect.minGx * TILE, rect.minGy * TILE, w * TILE, h * TILE);
        _combinedTerrainDirty = _combinedTerrainDirtyFull = false;
        _combinedTerrainDirtyBounds = null;
        return;
    }

    let startX = rect.minGx * TILE;
    let startY = rect.minGy * TILE;
    let width = (rect.maxGx - rect.minGx + 1) * TILE;
    let height = (rect.maxGy - rect.minGy + 1) * TILE;
    c.clearRect(startX, startY, width, height);

    c.fillStyle = C_FLOOR;
    for (let y = rect.minGy; y <= rect.maxGy; y++) {
        for (let x = rect.minGx; x <= rect.maxGx; x++) {
            if (renderCellValue(grid[y][x], 'type') === TYPE_FLOOR) c.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
    }
    _drawVoidTiles(c, rect);

    c.fillStyle = '#222';
    for (let y = rect.minGy; y <= rect.maxGy; y++) {
        for (let x = rect.minGx; x <= rect.maxGx; x++) {
            if (renderCellValue(grid[y][x], 'type') === TYPE_WALL) c.fillRect(x * TILE, y * TILE + 4, TILE, TILE - 4);
        }
    }

    c.fillStyle = C_WALL;
    for (let y = rect.minGy; y <= rect.maxGy; y++) {
        for (let x = rect.minGx; x <= rect.maxGx; x++) {
            if (renderCellValue(grid[y][x], 'type') === TYPE_WALL) c.fillRect(x * TILE, y * TILE, TILE, TILE - 4);
        }
    }

    c.strokeStyle = '#444';
    c.lineWidth = 1;
    c.beginPath();
    for (let y = rect.minGy; y <= rect.maxGy; y++) {
        for (let x = rect.minGx; x <= rect.maxGx; x++) {
            if (renderCellValue(grid[y][x], 'type') === TYPE_WALL) c.rect(x * TILE, y * TILE, TILE, TILE - 4);
        }
    }
    c.stroke();
    _combinedTerrainDirty = false;
    _combinedTerrainDirtyFull = false;
    _combinedTerrainDirtyBounds = null;
}

// The GPU's ground shader draws the area outlines (renderer.js
// getAreaGridForGpu): no canvas paths for them then.
function _areaOutlinesOnGpu() {
    return typeof AREA_OUTLINES_ON_GPU !== 'undefined' && AREA_OUTLINES_ON_GPU && typeof renderer3dInstance !== 'undefined' && !!renderer3dInstance;
}

function rebuildCombinedBackgroundCache() {
    ensureCombinedBgCanvas();
    if (dirtyAreas || !_areaColorCache) rebuildAreaColorCache();
    // (A Path2D per area, ~120k on a 1000-tile map, is a Blink object each:
    // kept for nothing, they were ~35 ms of Blink's work in each full GC
    // pause of the page, ~3 ms without them.)
    if (_areaOutlinesOnGpu()) _areaOutlinePathCache = null;
    else if (!_areaOutlinePathCache) rebuildAreaOutlinePathCache();
    let c = _combinedBgCtx;

    // (With the areas' outlines on the GPU this picture is the terrain alone: buildings put up or lost and areas filled,
    // many times a second with several players, leave it as it is. Drawn again it went whole to the GPU each time, mip
    // levels too: a stall of many ms, over and over.)
    if (_areaOutlinesOnGpu() && !_combinedTerrainDirty && !_combinedBgDirtyFull && _backgroundContentVersion > 0) {
        dirtyGrid = false;
        dirtyAreas = false;
        _combinedBgDirtyBounds = null;
        _combinedBgDirtyRects = [];
        return;
    }
    if (!_combinedBgDirtyFull && !_combinedBgDirtyBounds && dirtyAreas) {
        _combinedBgDirtyFull = true;
    }

    let changedRect = _combinedBgDirtyFull
        ? { minGx: 0, minGy: 0, maxGx: GRID_W - 1, maxGy: GRID_H - 1 }
        : _combinedBgDirtyBounds;
    if (_combinedBgDirtyFull) {
        _drawCombinedBackgroundRegion(c, 0, 0, GRID_W - 1, GRID_H - 1, true);
    } else if (_combinedBgDirtyBounds && _combinedBgDirtyRects && _combinedBgDirtyRects.length) {
        // (Each rect alone, its mip levels too.)
        for (const r of _combinedBgDirtyRects) {
            _drawCombinedBackgroundRegion(c, r.minGx, r.minGy, r.maxGx, r.maxGy, true);
            updateBackgroundMipLevels(r);
        }
        changedRect = null;
    } else if (_combinedBgDirtyBounds) {
        _drawCombinedBackgroundRegion(
            c,
            _combinedBgDirtyBounds.minGx,
            _combinedBgDirtyBounds.minGy,
            _combinedBgDirtyBounds.maxGx,
            _combinedBgDirtyBounds.maxGy,
            true
        );
    }

    if (changedRect) updateBackgroundMipLevels(changedRect);
    dirtyGrid = false;
    dirtyAreas = false;
    _combinedBgDirtyFull = false;
    _combinedBgDirtyBounds = null;
    _combinedBgDirtyRects = [];
}

function updateBackgroundMipLevels(rect) {
    let source = _combinedBgCanvas;
    let level = 0;
    while (source.width > 128 || source.height > 128) {
        let width = Math.max(1, Math.ceil(source.width / 2));
        let height = Math.max(1, Math.ceil(source.height / 2));
        let mip = _backgroundMipLevels[level];
        let resized = !mip || mip.width !== width || mip.height !== height;
        if (resized) {
            mip = document.createElement('canvas');
            mip.width = width;
            mip.height = height;
            _backgroundMipLevels[level] = mip;
        }
        let g = mip.getContext('2d');
        let x = resized ? 0 : Math.max(0, Math.floor(rect.minGx * TILE * width / WORLD_W) - 2);
        let y = resized ? 0 : Math.max(0, Math.floor(rect.minGy * TILE * height / WORLD_H) - 2);
        let right = resized ? width : Math.min(width, Math.ceil((rect.maxGx + 1) * TILE * width / WORLD_W) + 2);
        let bottom = resized ? height : Math.min(height, Math.ceil((rect.maxGy + 1) * TILE * height / WORLD_H) + 2);
        g.save();
        g.beginPath(); g.rect(x, y, right - x, bottom - y); g.clip();
        g.clearRect(x, y, right - x, bottom - y);
        // (Only the rect's part of the level above: a small rect of a big
        // map no longer scales the whole image.)
        if (resized) g.drawImage(source, 0, 0, width, height);
        else {
            const kx = source.width / width, ky = source.height / height;
            g.drawImage(source, x * kx, y * ky, (right - x) * kx, (bottom - y) * ky, x, y, right - x, bottom - y);
        }
        g.restore();
        source = mip;
        level++;
    }
    _backgroundMipLevels.length = level;
    // (What each version changed, for the GPU's copy: renderer3d.js uploadBackgroundTexture.)
    _backgroundChanges[++_backgroundContentVersion % 128] = { version: _backgroundContentVersion, minX: rect.minGx / GRID_W, minY: rect.minGy / GRID_H, maxX: (rect.maxGx + 1) / GRID_W, maxY: (rect.maxGy + 1) / GRID_H };
}

function getBackgroundMip(scale) {
    let sourceScale = _combinedBgCanvas ? _combinedBgCanvas.width / WORLD_W : 1;
    let level = Math.max(0, Math.floor(Math.log2(sourceScale / Math.max(0.001, scale))));
    return level > 0 && _backgroundMipLevels.length
        ? _backgroundMipLevels[Math.min(level, _backgroundMipLevels.length) - 1]
        : _combinedBgCanvas;
}

function drawCombinedBackground(ctx, minGx, minGy, maxGx, maxGy) {
    // (The 2D view draws the 2D background: made again from here on.)
    _groundTilesActive = false;
    ensureCombinedBgCanvas();
    if (_staticCacheCommitVersion < 0) commitStaticCaches(true);
    let sx = minGx * TILE, sy = minGy * TILE;
    let sw = (maxGx - minGx + 1) * TILE;
    let sh = (maxGy - minGy + 1) * TILE;
    let source = getBackgroundMip(camera.zoom * (window.devicePixelRatio || 1));
    queueDrawImage(ctx, source, sx * source.width / WORLD_W, sy * source.height / WORLD_H,
        sw * source.width / WORLD_W, sh * source.height / WORLD_H, sx, sy, sw, sh);
}


function drawLightingOverlayWorld(ctx, minGx, minGy, maxGx, maxGy) {
    if (!ctx || fullVisibility) return;
    rebuildVisibilityMaskCacheIfNeeded();
    if (!_visibilityMaskCanvas) return;
    let sx = minGx * TILE;
    let sy = minGy * TILE;
    let sw = (maxGx - minGx + 1) * TILE;
    let sh = (maxGy - minGy + 1) * TILE;
    setFrameDrawImageDepth(DRAW_Z_OVERLAY + 1);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    queueDrawImage(ctx, _visibilityMaskCanvas, sx / TILE * 2, sy / TILE * 2, sw / TILE * 2, sh / TILE * 2, sx, sy, sw, sh);
    ctx.restore();
}

function renderStaticLayer(minGx, minGy, maxGx, maxGy) {
    if (!bgCtx || !bgCanvas) return;

    let dpr = window.devicePixelRatio || 1;
    let c = _staticLayerCache;
    let needsRedraw =
        !c.valid ||
        c.cameraX !== camera.x ||
        c.cameraY !== camera.y ||
        c.zoom !== camera.zoom ||
        c.viewW !== viewW ||
        c.viewH !== viewH ||
        c.dpr !== dpr ||
        c.minGx !== minGx ||
        c.minGy !== minGy ||
        c.maxGx !== maxGx ||
        c.maxGy !== maxGy ||
        c.staticCommitVersion !== _staticCacheCommitVersion;

    if (!needsRedraw) return;

    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bgCtx.clearRect(0, 0, viewW, viewH);
    bgCtx.fillStyle = '#0a0a0a';
    bgCtx.fillRect(0, 0, viewW, viewH);
    if (renderDimensionMode === '3d') {
        let worldWidth = Math.max(TILE, (maxGx - minGx + 1) * TILE);
        let worldHeight = Math.max(TILE, (maxGy - minGy + 1) * TILE);
        let scaleX = viewW / worldWidth;
        let scaleY = viewH / worldHeight;
        bgCtx.setTransform(scaleX * dpr, 0, 0, scaleY * dpr, -(minGx * TILE) * scaleX * dpr, -(minGy * TILE) * scaleY * dpr);
    } else {
        bgCtx.setTransform(camera.zoom * dpr, 0, 0, camera.zoom * dpr, -camera.x * camera.zoom * dpr, -camera.y * camera.zoom * dpr);
    }
    drawCombinedBackground(bgCtx, minGx, minGy, maxGx, maxGy);
    renderer3dBackgroundVersion++;

    c.valid = true;
    c.cameraX = camera.x;
    c.cameraY = camera.y;
    c.zoom = camera.zoom;
    c.viewW = viewW;
    c.viewH = viewH;
    c.dpr = dpr;
    c.minGx = minGx;
    c.minGy = minGy;
    c.maxGx = maxGx;
    c.maxGy = maxGy;
    c.staticCommitVersion = _staticCacheCommitVersion;
}

function rebuildAreaColorCache() {
    _areaColorVersion++;
    _areaColorCache = new Array(areas.length);
    for (let a of areas) {
        let color;
        if (a.active) {
            let lvl = a.multiplierLevel || 0;
            let cs = ['rgba(0,255,0,0.6)', 'rgba(0,255,0,0.8)', 'rgba(70,170,255,0.8)', 'rgba(200,0,255,0.8)', 'rgba(255,150,0,0.8)', 'rgba(255,220,0,0.9)'];
            color = cs[lvl] || cs[cs.length - 1];
        } else { color = 'rgba(128,128,128,0.1)'; }
        _areaColorCache[a.id] = color;
    }
}

function rebuildAreaOutlinePathCache() {
    let paths = new Array(areas.length);

    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            let aid = renderCellValue(grid[y][x], 'areaId');
            if (aid === -1 || renderCellValue(grid[y][x], 'type') === TYPE_VOID) continue;
            let p = paths[aid];
            if (!p) p = paths[aid] = new Path2D();

            let px = x * TILE, py = y * TILE;
            if (x === GRID_W - 1 || renderCellValue(grid[y][x + 1], 'areaId') !== aid) { p.moveTo(px + TILE - 1, py); p.lineTo(px + TILE - 1, py + TILE); }
            if (x === 0 || renderCellValue(grid[y][x - 1], 'areaId') !== aid) { p.moveTo(px + 1, py); p.lineTo(px + 1, py + TILE); }
            if (y === GRID_H - 1 || renderCellValue(grid[y + 1][x], 'areaId') !== aid) { p.moveTo(px, py + TILE - 1); p.lineTo(px + TILE, py + TILE - 1); }
            if (y === 0 || renderCellValue(grid[y - 1][x], 'areaId') !== aid) { p.moveTo(px, py + 1); p.lineTo(px + TILE, py + 1); }
        }
    }

    _areaOutlinePathCache = paths;
}


function draw() {
    // (Remembered structures in columns, Team + history: as lists and cells.)
    const { grid, units, towers, barracks, collectorSpawners, goldMines, astarMines, projectiles, particles, visibilityGrid } = getLiveRenderView(true);

    _unitBodySpriteBuildsRemaining = 8;
    let vw = viewW / camera.zoom, vh = viewH / camera.zoom;
    let minGx = Math.max(0, Math.floor(camera.x / TILE) - 1);
    let minGy = Math.max(0, Math.floor(camera.y / TILE) - 1);
    let maxGx = Math.min(GRID_W - 1, Math.ceil((camera.x + vw) / TILE) + 1);
    let maxGy = Math.min(GRID_H - 1, Math.ceil((camera.y + vh) / TILE) + 1);
    let staticBounds = getBackgroundWorldBoundsForRenderMode();

    renderStaticLayer(staticBounds.minGx, staticBounds.minGy, staticBounds.maxGx, staticBounds.maxGy);
    beginFrameDrawImageQueue();

    ctx.save();
    let dpr = window.devicePixelRatio || 1;
    // Clear dynamic layer only; static world is drawn to bgCanvas
    _setDrawImageTrackedTransform(ctx, dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);
    _setDrawImageTrackedTransform(ctx, camera.zoom * dpr, 0, 0, camera.zoom * dpr, -camera.x * camera.zoom * dpr, -camera.y * camera.zoom * dpr);

    // Fallback (if bg layer context is unavailable)
    if (!bgCtx) {
        setFrameDrawImageDepth(DRAW_Z_BACKGROUND);
        drawCombinedBackground(ctx, minGx, minGy, maxGx, maxGy);
    }

    // Gold mines
    let visibleGoldMines = [];
    for (let m of goldMines) {
        if (m.gx < minGx || m.gx > maxGx || m.gy < minGy || m.gy > maxGy) continue;
        if (!fullVisibility && (!visibilityGrid[m.gy] || visibilityGrid[m.gy][m.gx] === 0)) continue;
        visibleGoldMines.push(m);
    }

    setFrameDrawImageDepth(DRAW_Z_STRUCTURES);
    let activeMineSprite = _getGoldMineTileSprite(true);
    let depletedMineSprite = _getGoldMineTileSprite(false);
    for (let m of visibleGoldMines) {
        let mineSprite = m.gold > 0 ? activeMineSprite : depletedMineSprite;

        let drawScale = 1;
        drawWithTrackedContextTransform(ctx, m.gx * TILE + TILE * 0.5, m.gy * TILE + TILE * 0.5, 0, 0, drawScale, () => {
            queueDrawImage(ctx, mineSprite, m.gx * TILE, m.gy * TILE, TILE, TILE);
        });
    }

    let visibleAstarMines = [];
    for (let m of astarMines) {
        if (m.gx < minGx || m.gx > maxGx || m.gy < minGy || m.gy > maxGy) continue;
        if (!fullVisibility && (!visibilityGrid[m.gy] || visibilityGrid[m.gy][m.gx] === 0)) continue;
        visibleAstarMines.push(m);
    }

    let activeAstarMineSprite = _getAstarMineTileSprite(true);
    let depletedAstarMineSprite = _getAstarMineTileSprite(false);
    for (let m of visibleAstarMines) {
        let mineSprite = m.astar > 0 ? activeAstarMineSprite : depletedAstarMineSprite;

        let drawScale = 1;
        drawWithTrackedContextTransform(ctx, m.gx * TILE + TILE * 0.5, m.gy * TILE + TILE * 0.5, 0, 0, drawScale, () => {
            queueDrawImage(ctx, mineSprite, m.gx * TILE, m.gy * TILE, TILE, TILE);
        });
    }

    // Gold mine amount labels (re-enabled for FPS comparison testing).
    if (showGoldMineAmountText && visibleGoldMines.length > 0) {
        ctx.font = "bold 8px Arial";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2;
        // Use shadow filter instead of strokeText (faster)
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 2;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;

        for (let m of visibleGoldMines) {
            let label = formatBigNumber(Math.max(0, m.gold || 0), 0);
            ctx.fillStyle = (m.gold > 0) ? '#fffbe8' : '#bbb';
            ctx.fillText(label, m.gx * TILE + 16, m.gy * TILE + 16);
        }

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }

    if (showGoldMineAmountText && visibleAstarMines.length > 0) {
        ctx.font = "bold 8px Arial";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 2;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        for (let m of visibleAstarMines) {
            let label = formatBigNumber(Math.max(0, m.astar || 0), 0);
            ctx.fillStyle = (m.astar > 0) ? '#f0f0f0' : '#999';
            ctx.fillText(label, m.gx * TILE + 16, m.gy * TILE + 16);
        }
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }

    // Floor items
    setFrameDrawImageDepth(DRAW_Z_STRUCTURES);
    for (let y = minGy; y <= maxGy; y++) {
        for (let x = minGx; x <= maxGx; x++) {
            if (renderCellItem(grid[y][x]) && (fullVisibility || (visibilityGrid[y] && visibilityGrid[y][x] > 0))) {

                let drawScale = 1;
                drawWithTrackedContextTransform(ctx, x * TILE + TILE * 0.5, y * TILE + TILE * 0.5, 0, 0, drawScale, () => {
                    drawFloorItem(ctx, grid[y][x], x * TILE, y * TILE);
                });
            }
        }
    }

    // Towers
    setFrameDrawImageDepth(DRAW_Z_STRUCTURES);
    for (let t of towers) {
        if (t.gx < minGx - 2 || t.gx > maxGx + 2 || t.gy < minGy - 2 || t.gy > maxGy + 2) continue;
        if (!fullVisibility && (!visibilityGrid[t.gy] || visibilityGrid[t.gy][t.gx] === 0)) continue;

        let drawScale = 1;
        drawWithTrackedContextTransform(ctx, t.x, t.y, 0, 0, drawScale, () => {
            t.draw(ctx);
        });
    }

    // Collector/Salvager spawners
    setFrameDrawImageDepth(DRAW_Z_STRUCTURES);
    collectorSpawners.forEach(s => {
        if (s.gx >= minGx && s.gx <= maxGx && s.gy >= minGy && s.gy <= maxGy) {
            if (fullVisibility || (visibilityGrid[s.gy] && visibilityGrid[s.gy][s.gx] > 0)) {

                let drawScale = 1;
                drawWithTrackedContextTransform(ctx, s.x, s.y, 0, 0, drawScale, () => {
                    s.draw(ctx);
                });
            }
        }
    });

    // Barracks
    setFrameDrawImageDepth(DRAW_Z_STRUCTURES);
    barracks.forEach(b => {
        if (b.gx >= minGx && b.gx <= maxGx && b.gy >= minGy && b.gy <= maxGy) {
            if (fullVisibility || (visibilityGrid[b.gy] && visibilityGrid[b.gy][b.gx] > 0)) {

                let drawScale = 1;
                drawWithTrackedContextTransform(ctx, b.x, b.y, 0, 0, drawScale, () => {
                    b.draw(ctx);
                });
            }
        }
    });

    // Flush queued background/structure sprites now so immediate unit draws happen on top.
    flushFrameDrawImageQueue();
    beginFrameDrawImageQueue();

    // Units (interpolated positions for smooth rendering)
    setFrameDrawImageDepth(DRAW_Z_UNITS);
    let alpha = tickAlpha;
    for (let u of units) {
        if (u.dead) continue;
        let rx = u.x, ry = u.y;
        u.x = u.prevX + (u.x - u.prevX) * alpha;
        u.y = u.prevY + (u.y - u.prevY) * alpha;
        let ugx = Math.floor(u.x / TILE), ugy = Math.floor(u.y / TILE);
        if (ugx < minGx - 2 || ugx > maxGx + 2 || ugy < minGy - 2 || ugy > maxGy + 2) { u.x = rx; u.y = ry; continue; }
        if (fullVisibility || (visibilityGrid[ugy] && visibilityGrid[ugy][ugx] > 0)) {

            let drawScale = 1;
            drawWithTrackedContextTransform(ctx, u.x, u.y, 0, 0, drawScale, () => {
                u.draw(ctx);
            });
        }
        u.x = rx; u.y = ry;
    }

    // Projectiles (interpolated)
    setFrameDrawImageDepth(DRAW_Z_PARTICLES);
    for (let p of projectiles) {
        let rx = p.x, ry = p.y;
        p.x = p.prevX + (p.x - p.prevX) * alpha;
        p.y = p.prevY + (p.y - p.prevY) * alpha;
        let cgy = Math.floor(p.y / TILE), cgx = Math.floor(p.x / TILE);
        if (fullVisibility || (visibilityGrid[cgy] && visibilityGrid[cgy][cgx] > 0)) {
            p.draw(ctx);
        }
        p.x = rx; p.y = ry;
    }
    for (let p of particles) {
        let rx = p.x, ry = p.y;
        p.x = p.prevX + (p.x - p.prevX) * alpha;
        p.y = p.prevY + (p.y - p.prevY) * alpha;
        let cgy = Math.floor(p.y / TILE), cgx = Math.floor(p.x / TILE);
        if (fullVisibility || (visibilityGrid[cgy] && visibilityGrid[cgy][cgx] > 0)) {
            p.draw(ctx);
        }
        p.x = rx; p.y = ry;
    }

    for (let t of towers) {
        if (!t || !(Number(t._damageFlashUntil) > gameTime + tickAlpha) || !(Number(t._damageFlashStrength) > 0)) continue;
        if (t.gx < minGx - 2 || t.gx > maxGx + 2 || t.gy < minGy - 2 || t.gy > maxGy + 2) continue;
        if (!fullVisibility && (!visibilityGrid[t.gy] || visibilityGrid[t.gy][t.gx] === 0)) continue;

        let scaleAmount = 1;
        draw2DDamageFlashOverlay(ctx, t, t.x, t.y, 16 * scaleAmount, true);
    }
    for (let s of collectorSpawners) {
        if (!s || !(Number(s._damageFlashUntil) > gameTime + tickAlpha) || !(Number(s._damageFlashStrength) > 0)) continue;
        if (s.gx < minGx || s.gx > maxGx || s.gy < minGy || s.gy > maxGy) continue;
        if (!fullVisibility && (!visibilityGrid[s.gy] || visibilityGrid[s.gy][s.gx] === 0)) continue;

        let scaleAmount = 1;
        draw2DDamageFlashOverlay(ctx, s, s.x, s.y, 15 * scaleAmount, true);
    }
    for (let b of barracks) {
        if (!b || !(Number(b._damageFlashUntil) > gameTime + tickAlpha) || !(Number(b._damageFlashStrength) > 0)) continue;
        if (b.gx < minGx || b.gx > maxGx || b.gy < minGy || b.gy > maxGy) continue;
        if (!fullVisibility && (!visibilityGrid[b.gy] || visibilityGrid[b.gy][b.gx] === 0)) continue;

        let scaleAmount = 1;
        draw2DDamageFlashOverlay(ctx, b, b.x, b.y, 15 * scaleAmount, true);
    }
    for (let y = minGy; y <= maxGy; y++) {
        let visRow = visibilityGrid[y];
        for (let x = minGx; x <= maxGx; x++) {
            if (!fullVisibility && (!visRow || visRow[x] === 0)) continue;
            let cell = grid[y][x];
            if (!cell || !renderCellItem(cell)) continue;
            if (!(Number(renderCellItem(cell)._damageFlashUntil) > gameTime + tickAlpha) || !(Number(renderCellItem(cell)._damageFlashStrength) > 0)) continue;

            let scaleAmount = 1;
            draw2DDamageFlashOverlay(ctx, renderCellItem(cell), x * TILE + 16, y * TILE + 16, 16 * scaleAmount, true);
        }
    }
    for (let u of units) {
        if (!u || !(Number(u._damageFlashUntil) > gameTime + tickAlpha) || !(Number(u._damageFlashStrength) > 0)) continue;
        if (!u || u.dead) continue;
        let ux = Number.isFinite(u.prevX) ? (u.prevX + (u.x - u.prevX) * alpha) : u.x;
        let uy = Number.isFinite(u.prevY) ? (u.prevY + (u.y - u.prevY) * alpha) : u.y;
        let ugx = Math.floor(ux / TILE), ugy = Math.floor(uy / TILE);
        if (ugx < minGx - 2 || ugx > maxGx + 2 || ugy < minGy - 2 || ugy > maxGy + 2) continue;
        if (!fullVisibility && (!visibilityGrid[ugy] || visibilityGrid[ugy][ugx] === 0)) continue;

        let scaleAmount = 1;
        draw2DDamageFlashOverlay(ctx, u, ux, uy, ((Number(u.r) || 8) + 3) * scaleAmount, false);
    }

    // Salvage crosses and construction hammers (renderer.js _salvageMarksShown,
    // _siteMarkLists; the 3D view's sprites, renderer3d siteMarkSprite).
    if (typeof _siteMarkLists === 'function' && typeof Defence3Renderer3D !== 'undefined') {
        const inView = t => t.gx >= minGx && t.gx <= maxGx && t.gy >= minGy && t.gy <= maxGy;
        const cross = Defence3Renderer3D.siteMarkSprite(1), hammer = Defence3Renderer3D.siteMarkSprite(2), k = TILE * 0.6;
        for (const t of _salvageMarksShown()) if (inView(t)) ctx.drawImage(cross, t.gx * TILE + (TILE - k) / 2, t.gy * TILE + (TILE - k) / 2, k, k);
        for (const t of _siteMarkLists().build) if (inView(t) && !t.markedForSalvage) ctx.drawImage(hammer, t.gx * TILE + (TILE - k) / 2, t.gy * TILE + (TILE - k) / 2, k, k);
    }

    // Keep the presentation overlay above all queued unit/status sprites.
    flushFrameDrawImageQueue();
    beginFrameDrawImageQueue();

    // Selection box
    if (isBoxSelecting && selectionBox) {
        ctx.strokeStyle = 'rgba(0,255,0,0.8)'; ctx.lineWidth = 1;
        ctx.fillStyle = 'rgba(0,255,0,0.1)';
        let sx = selectionBox.sx, sy = selectionBox.sy, w = selectionBox.ex - sx, h = selectionBox.ey - sy;
        ctx.fillRect(sx, sy, w, h); ctx.strokeRect(sx, sy, w, h);
    }

    let activeSelectedEntities = getActiveEntities();
    let activeSelectedUnits = getActiveUnitsForRender();
    let overlayViewMinX = camera.x;
    let overlayViewMinY = camera.y;
    let overlayViewMaxX = camera.x + vw;
    let overlayViewMaxY = camera.y + vh;
    ctx.imageSmoothingEnabled = false;
    // Both renderers use the same active targets and pending command state.
    const orderSegments = new Map();
    const addOrderLine = (x, y, target) => {
        if (!target) return;
        let group = orderSegments.get(target.color);
        if (!group) orderSegments.set(target.color, group = []);
        group.push([x, y, target.x, target.y]);
    };
    for (const ent of activeSelectedEntities.length <= SELECTED_UNIT_LINES_MAX ? activeSelectedEntities : []) {
        if (!ent || ent.owner !== localPlayerId || (ent.energy !== undefined && ent.energy <= 0)) continue;
        const ex = Number.isFinite(ent.x) ? ent.x : ent.gx * TILE + TILE / 2;
        const ey = Number.isFinite(ent.y) ? ent.y : ent.gy * TILE + TILE / 2;
        if (_isRallySpawnerType(ent.type) && showRallyLinesForBuildings()) addOrderLine(ex, ey, getBuildingOrderTarget(ent));
        if (ent instanceof Tower) {
            const target = resolveTowerPreferredTargetVisual(ent);
            if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
                const color = get2DRenderOwnerColor(ent.owner);
                ctx.save();
                ctx.globalAlpha = target.locked ? 1 : .55;
                if (showRallyLinesForBuildings()) {
                    drawRallySegments2D(ctx, [[ex, ey, target.x, target.y]], color, false);
                    ctx.fillStyle = color;
                    ctx.beginPath(); ctx.arc(target.x, target.y, 4, 0, Math.PI * 2); ctx.fill();
                } else {
                    const sprite = _getOverlayMarkerSprite('plus', color);
                    ctx.drawImage(sprite.canvas, Math.round(target.x - sprite.offsetX), Math.round(target.y - sprite.offsetY), sprite.drawW, sprite.drawH);
                }
                ctx.restore();
            }
        }
    }
    if (showRallyLinesForUnits() && activeSelectedUnits.length <= SELECTED_UNIT_LINES_MAX) {
        for (const u of activeSelectedUnits) {
            if (!u || u.dead || u.owner !== localPlayerId) continue;
            const ux = Number.isFinite(u.prevX) ? u.prevX + (u.x - u.prevX) * alpha : u.x;
            const uy = Number.isFinite(u.prevY) ? u.prevY + (u.y - u.prevY) * alpha : u.y;
            addOrderLine(ux, uy, getUnitOrderTarget(u));
        }
    }
    for (const [color, segments] of orderSegments) drawRallySegments2D(ctx, segments, color, rallyLineType === OVERLAY_LINE_DOTTED);
    // (Close markers merged, sized by their units; roaming scouts' and
    // workers' as faint dots: renderer.js declutterOrderMarkers, in screen
    // pixels: world / zoom.)
    {
        const z = Math.max(1e-6, camera.zoom || 1);
        const placed = declutterOrderMarkers(getOrderMarkers(), m => ({ x: m.x * TILE * z, y: m.z * TILE * z }));
        for (const marker of placed) {
            if (marker.hidden) continue;
            const wx = marker.x / z, wy = marker.y / z;
            if (marker.minor) {
                ctx.globalAlpha = 0.55; ctx.fillStyle = marker.color;
                ctx.fillRect(wx - 1 / z, wy - 1 / z, 2 / z, 2 / z);
                ctx.globalAlpha = 1;
                continue;
            }
            const sprite = _getOverlayMarkerSprite(marker.kind === 'arrow' ? 'rally_arrow' : 'plus', marker.color), k = marker.size || 1;
            ctx.drawImage(sprite.canvas, Math.round(wx - sprite.offsetX * k), Math.round(wy - sprite.offsetY * k), sprite.drawW * k, sprite.drawH * k);
        }
    }
    drawRangeBoundary2D(ctx, getRenderRangeBoundary(activeSelectedEntities, activeSelectedUnits));
    drawSelectionContours2D(ctx, getSelectionContours(activeSelectedEntities, activeSelectedUnits, alpha, get2DRenderOwnerColor));

    // Build preview ghost
    let buildPreview = getCurrentBuildPreviewData();
    if (buildPreview) {
        setFrameDrawImageDepth(DRAW_Z_OVERLAY);
        if (buildPreview.areaCells) {
            for (let cell of buildPreview.areaCells) {
                ctx.fillStyle = cell.occupied ? 'rgba(0,255,0,0.2)' : 'rgba(255,100,0,0.2)';
                ctx.fillRect(cell.x * TILE + 3, cell.y * TILE + 3, TILE - 6, TILE - 6);
            }
            _drawAreaCoverageOverlay2D(ctx, buildPreview.areaCells, buildPreview.canBuild ? 'rgba(0,255,0,0.9)' : 'rgba(255,200,0,0.9)', overlayViewMinX, overlayViewMinY, overlayViewMaxX, overlayViewMaxY);
            let cx = buildPreview.areaCenterX * TILE;
            let cy = buildPreview.areaCenterY * TILE;
            ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = buildPreview.canBuild ? '#4f4' : '#fd0';
            ctx.fillText(`${buildPreview.filledCount}/${buildPreview.areaCellCount}`, cx, cy);
            if (buildPreview.filledCount === buildPreview.areaCellCount) {
                ctx.font = '10px monospace';
                ctx.fillStyle = buildPreview.canBuild ? '#4f4' : '#fd0';
                ctx.fillText(`M${buildPreview.areaMultiplierLevel}\u2192${buildPreview.areaMultiplierLevel + 1}`, cx, cy + 14);
                ctx.fillStyle = buildPreview.canBuild ? '#4f4' : '#f88';
                ctx.fillText(`⚡${buildPreview.areaUpgradeCost}`, cx, cy + 26);
            }
        }
        drawBuildPlacementGhost(ctx, buildPreview.gx, buildPreview.gy, buildPreview.key, !!buildPreview.canBuild, buildPreview.previewLevel, overlayViewMinX, overlayViewMinY, overlayViewMaxX, overlayViewMaxY);
        ctx.fillStyle = buildPreview.canBuild ? 'rgba(0,255,0,0.3)' : 'rgba(255,0,0,0.3)';
        ctx.fillRect(buildPreview.gx * TILE, buildPreview.gy * TILE, TILE, TILE);
    }

    drawLightingOverlayWorld(ctx, minGx, minGy, maxGx, maxGy);

    ctx.restore();

    // Minimap
    drawMinimap();
    flushFrameDrawImageQueue();
}

function getVisibleWorldBounds(padTiles = 1) {
    let vw = viewW / camera.zoom;
    let vh = viewH / camera.zoom;
    return {
        vw,
        vh,
        minGx: Math.max(0, Math.floor(camera.x / TILE) - padTiles),
        minGy: Math.max(0, Math.floor(camera.y / TILE) - padTiles),
        maxGx: Math.min(GRID_W - 1, Math.ceil((camera.x + vw) / TILE) + padTiles),
        maxGy: Math.min(GRID_H - 1, Math.ceil((camera.y + vh) / TILE) + padTiles)
    };
}
