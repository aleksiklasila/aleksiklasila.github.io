// Compact, single-row sliders. A gesture submits once on release;
// simulation commands retain their existing integer semantics.
let activeCountBar = null;
let countBarEventsBound = false;
let spawnBarAhead; perMatch(() => { spawnBarAhead = new Map(); });
let countTooltipInput = null;
let countTooltipElement = null;
let countTooltipPoint = null;
// Slider tooltips show only while Ctrl or Shift is held over a slider.
let countCtrlHeld = false;
let countHoverInput = null;

function countBarBusy(root) {
    const held = el => !!(el && el.isConnected && root && root.contains(el));
    return held(activeCountBar) || held(rangeEdit && rangeEdit.input);
}

// Right click on any slider (menus, panels, settings): a number field over it, "min / value / max". Typing
// changes nothing; Enter or a click elsewhere sets the value (clamped, on the slider's steps, never under a
// research bar's completed level), Esc leaves it as it was. The slider then fires its own input and change.
let rangeEdit = null;

function rangeEditClose(commit) {
    const ed = rangeEdit;
    if (!ed) return;
    rangeEdit = null;
    const { input, box, el, field } = ed;
    el.remove();
    box.classList.remove('range-editing');
    if (!commit || !input.isConnected) return;
    const text = field.value.trim();
    let v = Number(text);
    if (!text || !Number.isFinite(v)) return;
    const min = Number(input.min), max = Number(input.max), step = Number(input.step) || 1;
    const decimals = (String(input.step).split('.')[1] || '').length;
    v = Math.max(Number(input.dataset.floor) || min, Math.min(max, v));
    v = Number((min + Math.round((v - min) / step) * step).toFixed(decimals));
    if (v > max) v -= step;
    if (String(v) === input.value) return;
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

function rangeEditOpen(input) {
    rangeEditClose(true);
    hideCountTooltip();
    // (A count bar's whole control: its own min and max labels; any other slider: itself.)
    const box = input.closest('.count-control') || input;
    const label = (cls, v) => { const s = box !== input && box.querySelector(cls); return s ? s.textContent : String(v); };
    const el = document.createElement('span');
    el.className = 'range-edit';
    el.innerHTML = '<span class="range-edit-min"></span><span class="range-edit-sep">/</span><input type="text" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="range-edit-sep">/</span><span class="range-edit-max"></span>';
    el.children[0].textContent = label('.count-min', input.min);
    el.children[4].textContent = label('.count-max', input.max);
    const field = el.children[2];
    field.value = input.value;
    field.setAttribute('aria-label', (input.getAttribute('aria-label') || input.dataset.label || 'Value') + ' (' + input.min + ' to ' + input.max + ')');
    // (Over the slider, in its own positioned parent: scrolls with it, also inside dialogs.)
    box.insertAdjacentElement('afterend', el);
    el.style.left = box.offsetLeft + 'px';
    el.style.top = box.offsetTop + 'px';
    el.style.minWidth = box.offsetWidth + 'px';
    el.style.height = Math.max(18, box.offsetHeight) + 'px';
    box.classList.add('range-editing');
    const negative = Number(input.min) < 0, fraction = !Number.isInteger(Number(input.step) || 1);
    field.addEventListener('input', () => {
        let t = field.value.replace(fraction ? /[^0-9.\-]/g : /[^0-9\-]/g, '');
        t = (negative && t.startsWith('-') ? '-' : '') + t.replace(/-/g, '');
        const dot = t.indexOf('.');
        if (dot >= 0) t = t.slice(0, dot + 1) + t.slice(dot + 1).replace(/\./g, '');
        if (t !== field.value) field.value = t;
    });
    field.addEventListener('keydown', ev => {
        ev.stopPropagation();
        if (ev.key === 'Enter') { ev.preventDefault(); rangeEditClose(true); }
        else if (ev.key === 'Escape' || ev.key === '§') { ev.preventDefault(); rangeEditClose(false); }
    });
    field.addEventListener('blur', () => { if (rangeEdit && rangeEdit.field === field) rangeEditClose(true); });
    rangeEdit = { input, box, el, field };
    field.focus();
    field.select();
}

// A slider being dragged (any): Esc or the right button puts it back where it was, nothing set or bought. (rangePress:
// the slider held and its value at the press; listened to only while it is held.)
let rangePress = null;
function rangePressEnd() {
    if (!rangePress) return;
    window.removeEventListener('keydown', rangePressKey, true);
    window.removeEventListener('pointerdown', rangePressDown, true);
    window.removeEventListener('mousedown', rangePressDown, true);
    window.removeEventListener('blur', rangePressEnd);
    rangePress = null;
}
function rangePressCancel() {
    const { input, value } = rangePress;
    rangePressEnd();
    rangeCancelAt = performance.now();
    // (The browser still holds the thumb until the button is let go: what it sets until then is put back, unheard.)
    const hush = ev => { if (ev.target !== input) return; ev.stopImmediatePropagation(); if (input.value !== value) input.value = value; };
    const free = () => { for (const t of ['input', 'change']) window.removeEventListener(t, hush, true); for (const t of ['pointerup', 'pointercancel']) window.removeEventListener(t, later, true); window.removeEventListener('blur', later); };
    const later = () => setTimeout(free, 50);
    const moved = input.value !== value;
    if (moved) input.value = value;
    if (input.dataset.countSpec !== undefined) {
        activeCountBar = null;
        if (input._originalOutput !== undefined) { input.parentElement.querySelector('output').textContent = input._originalOutput; delete input._originalOutput; }
        input.parentElement.classList.remove('count-dragging');
        positionCountSliderLabel(input);
        hideCountTooltip();
    } else if (moved) {
        // (The settings' sliders follow the drag as it goes: told of the old value.)
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    for (const t of ['input', 'change']) window.addEventListener(t, hush, true);
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, later, true);
    window.addEventListener('blur', later);
    input.blur();
}
let rangeCancelAt = -Infinity;
function rangePressKey(ev) {
    if (ev.key !== 'Escape' && ev.key !== '§') return;
    ev.preventDefault(); ev.stopPropagation();
    rangePressCancel();
}
function rangePressDown(ev) {
    if (ev.button !== 2) return;
    ev.preventDefault(); ev.stopPropagation();
    rangePressCancel();
}

if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', ev => {
        const input = ev.button === 0 && ev.target instanceof Element && ev.target.closest('input[type="range"]');
        rangePressEnd();
        if (!input || input.disabled) return;
        rangePress = { input, value: input.value };
        window.addEventListener('keydown', rangePressKey, true);
        window.addEventListener('pointerdown', rangePressDown, true);
        window.addEventListener('mousedown', rangePressDown, true);
        window.addEventListener('blur', rangePressEnd); // (the window's own: not captured, an element's)
    }, true);
    document.addEventListener('pointerup', ev => { if (rangePress && ev.button === 0) rangePressEnd(); }, true);
    document.addEventListener('contextmenu', ev => {
        // (The right press that put a slider back.)
        if (rangePress || performance.now() - rangeCancelAt < 700) { ev.preventDefault(); ev.stopPropagation(); return; }
        const input = ev.target instanceof Element && ev.target.closest('input[type="range"]');
        if (!input) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (!input.disabled) rangeEditOpen(input);
    }, true);
}

function countBarLabel(value, prefix) {
    return prefix === 'L' ? `L${value} · ${formatBigNumber(2 ** (value - 1), 0)}×` : `${prefix || ''}${value}`;
}

function countBarHtml(value, min, max, spec, label, prefix = '', disabled = false, others = []) {
    bindCountBarEvents();
    // Uncapped building presets retain imported values above the UI range.
    if (!Number.isFinite(max)) max = Math.max(65536, value);
    value = Math.max(min, Math.min(max, Math.floor(value)));
    const top = Math.max(value, ...others);
    const text = top > value ? `${prefix}${value}–${prefix}${top}` : countBarLabel(value, prefix);
    const position = (value - min) / Math.max(1, max - min) * 100;
    const floor = spec.type === 'research' ? Math.min(...spec.stats.map(stat => getPlayerResearchLevel(spec.owner, stat.kind, stat.key, stat.statKey))) : min;
    const locked = Math.max(0, Math.min(100, (floor - min) / Math.max(1, max - min) * 100));
    const marker = others.filter(v => v > value).map(v => `<span class="count-other-thumb" style="left:calc((100% - 4px) * ${(v - min) / Math.max(1, max - min)})"></span>`).join('');
    // (A research slider: up to where the player's R takes every stat shaded, its level written at the end when there is room.)
    let reachCss = '', reachHtml = '';
    if (spec.type === 'research') {
        const reach = spec.owner === localPlayerId ? researchReachLevel(spec.owner, spec.stats, getPlayerResearchPoints(spec.owner)) : floor;
        const rp = Math.max(0, Math.min(100, (reach - min) / Math.max(1, max - min) * 100));
        reachCss = `;--reach:${rp}%`;
        reachHtml = `<span class="count-reach"${reach > floor && rp - locked >= COUNT_REACH_LABEL_PCT ? '' : ' hidden'}>R${reach}</span>`;
    }
    return `<span class="count-control" style="--position:${position}%;--locked:${locked}%${reachCss}" data-label-side="${position < 40 ? 'after' : 'before'}" data-edge="${position <= 10 ? 'min' : position >= 90 ? 'max' : ''}"><input class="count-slider" type="range" min="${min}" max="${max}" step="1" value="${value}" data-floor="${floor}" data-count-spec="${_escapeHtml(JSON.stringify(spec))}" data-prefix="${prefix}" data-label="${_escapeHtml(label)}" title="" aria-label="${_escapeHtml(label)}" aria-valuetext="${_escapeHtml(text)}"${disabled || max <= min ? ' disabled' : ''}>${marker}${reachHtml}<span class="count-min">${prefix}${min}</span><output>${text}</output><span class="count-max">${prefix}${max}</span></span>`;
}

// (The reach band's level is written when the band is at least this share of the slider: else it would sit on the value's.)
const COUNT_REACH_LABEL_PCT = 30;

function countControlTooltipHtml(spec, value, label, prefix, baseline) {
    const cell = (className, text) => `<span class="${className}">${_escapeHtml(text)}</span>`;
    if (spec.type === 'research' || spec.type === 'preset-research') {
        const stats = spec.stats;
        let html = '';
        if (spec.type === 'research') return researchTooltipCostHtml(spec.owner, stats, value);
        html += '<div class="count-tooltip-things">';
        for (const stat of stats) {
            html += '<div class="count-tooltip-thing">';
            if (stats.length > 1) {
                const thing = getResearchThing(stat.kind, stat.key);
                const entry = getResearchStatEntry(stat.kind, stat.key, stat.statKey);
                html += `<div class="count-tooltip-heading">${_escapeHtml((thing ? thing.label : stat.key) + ' · ' + (entry ? entry.label : stat.statKey))}</div>`;
            }
            const current = spec.type === 'research' ? getPlayerResearchLevel(spec.owner, stat.kind, stat.key, stat.statKey)
                : getStartingResearchLevel(getStartingThingId(stat.kind, stat.key), stat.statKey);
            // Presets may decrease research. In-game research cannot undo completed levels.
            const selected = spec.type === 'preset-research' ? value : Math.max(current, value);
            html += `<div class="count-tooltip-table">`;
            html += cell('count-tooltip-level', 'R:') + cell('count-tooltip-current', 'R' + current) + cell('count-tooltip-arrow', '->') + cell('count-tooltip-target', 'R' + selected);
            for (let level = 1; level <= researchMatrixThingLevels(stat.kind, stat.key); level++) {
                const at = research => formatResearchStatValue(stat.statKey, getResearchStatValueAtLevel(stat.kind, stat.key, stat.statKey, research, level));
                html += cell('count-tooltip-level', `L${level}:`) + cell('count-tooltip-current', at(current));
                html += cell('count-tooltip-arrow', '->') + cell('count-tooltip-target', at(selected));
            }
            html += '</div></div>';
        }
        return html + '</div>';
    }
    return `<div class="count-tooltip-heading">${_escapeHtml(label)}</div><div class="count-tooltip-simple">`
        + cell('count-tooltip-current', countBarLabel(baseline, prefix)) + cell('count-tooltip-arrow', '->')
        + cell('count-tooltip-target', countBarLabel(value, prefix)) + '</div>';
}

// A research slider's level at the pointer, one line, the same columns whether the R covers it or not:
//   R2 → R3 < R5   1.2K / 900 < 5.6K R
// the stats' level now → the level the R takes every stat to (up to the pointer's), short of the pointer's: that
// in red; then the R the player has / its cost to the level reached, short: < the cost to the pointer's, in red.
function researchTooltipCostHtml(owner, stats, value) {
    const R = getPlayerResearchPoints(owner);
    let cur = MAX_RESEARCH_LEVEL;
    for (const s of stats) cur = Math.min(cur, getPlayerResearchLevel(owner, s.kind, s.key, s.statKey));
    const want = Math.max(cur, Math.min(MAX_RESEARCH_LEVEL, value));
    const reach = Math.min(want, researchReachLevel(owner, stats, R));
    const short = reach < want, w = String(MAX_RESEARCH_LEVEL).length + 1;
    const lv = l => ('R' + l).padEnd(w), num = n => formatCompactNumber(Math.ceil(n)).padStart(6);
    const span = (cls, text) => `<span class="${cls}">${_escapeHtml(text)}</span>`;
    const costReach = researchCostTo(owner, stats, reach), costWant = short ? researchCostTo(owner, stats, want) : 0;
    return `<div class="count-tooltip-cost">`
        + span('count-tooltip-current', lv(cur)) + span('count-tooltip-arrow', ' → ') + span(reach > cur ? 'count-tooltip-cost-ok' : 'count-tooltip-current', lv(reach))
        + span('count-tooltip-cost-short', short ? ' < ' + lv(want) : ' '.repeat(3 + w))
        + span('count-tooltip-cost-have', '  ' + num(R)) + span('count-tooltip-arrow', ' / ') + span('count-tooltip-cost-ok', num(costReach))
        + span('count-tooltip-cost-short', short ? ' < ' + num(costWant) : ' '.repeat(9))
        + ' <span class="r-res">R</span></div>';
}

function hideCountTooltip() {
    if (countTooltipInput) countTooltipInput.removeAttribute('aria-describedby');
    countTooltipInput = null;
    if (countTooltipElement) countTooltipElement.hidden = true;
}

function showCountTooltip(input, event = null) {
    if (event && Number.isFinite(event.clientX)) countTooltipPoint = { x: event.clientX, y: event.clientY };
    if (!input || !input.isConnected || !countCtrlHeld || !(input === countHoverInput || input === activeCountBar
        || (countTooltipElement && !countTooltipElement.hidden && countTooltipElement.matches(':hover')))) { hideCountTooltip(); return; }
    if (!countTooltipElement) {
        countTooltipElement = document.createElement('div');
        countTooltipElement.id = 'count-slider-tooltip';
        countTooltipElement.setAttribute('role', 'tooltip');
        countTooltipElement.addEventListener('pointerleave', () => {
            if (!activeCountBar && countTooltipInput && !countTooltipInput.matches(':hover')) hideCountTooltip();
        });
        document.body.appendChild(countTooltipElement);
    }
    if (countTooltipInput && countTooltipInput !== input) countTooltipInput.removeAttribute('aria-describedby');
    countTooltipInput = input;
    input.setAttribute('aria-describedby', 'count-slider-tooltip');
    const preview = countTooltipPoint ? countSliderValueAtPoint(input, countTooltipPoint.x) : Number(input.value);
    const html = countControlTooltipHtml(JSON.parse(input.dataset.countSpec), preview, input.dataset.label,
        input.dataset.prefix, Number(input.getAttribute('value')));
    if (countTooltipElement._html !== html) {
        countTooltipElement.innerHTML = html;
        countTooltipElement._html = html;
    }
    countTooltipElement.hidden = false;
    const rect = input.getBoundingClientRect();
    const point = countTooltipPoint || { x: rect.left + rect.width / 2, y: rect.top };
    const width = countTooltipElement.offsetWidth, height = countTooltipElement.offsetHeight;
    const left = Math.max(4, Math.min(window.innerWidth - width - 4, point.x + 14));
    const above = rect.top - height - 6;
    const top = above >= 4 ? above : Math.max(4, Math.min(window.innerHeight - height - 4, rect.bottom + 6));
    countTooltipElement.style.left = left + 'px';
    countTooltipElement.style.top = top + 'px';
}

function countSliderValueAtPoint(input, clientX, enforceFloor = true) {
    const rect = input.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left - 2) / Math.max(1, rect.width - 4)));
    const min = Number(input.min), max = Number(input.max), step = Number(input.step) || 1;
    return Math.max(enforceFloor ? Number(input.dataset.floor) || min : min, Math.min(max, min + Math.round((max - min) * fraction / step) * step));
}

function spawnBarOptions(coords, worker) {
    return _getGroupSpawnQueueOptions(coords, worker).map(o => {
        const key = `${worker ? 1 : 0}:${o.gx},${o.gy}`;
        const pending = spawnBarAhead.get(key);
        if (pending) {
            const got = o.len - pending.base;
            if (!localOrderShownAhead(pending.at, pending.tick, RESEARCH_AHEAD_MS) ||
                (got && ((got > 0) !== (pending.delta > 0) || Math.abs(got) >= Math.abs(pending.delta)))) {
                spawnBarAhead.delete(key);
            } else {
                pending.base = o.len;
                pending.delta -= got;
                o.len = Math.max(0, Math.min(worker ? 10 : 20, o.len + pending.delta));
            }
        }
        return { ...o, key, initial: o.len };
    });
}

// (A big group's bar: its count from a sample of its producers, scaled
// (infoGroupSample); its coordinates by token, not as JSON in the markup:
// 190k producers were ~4 MB of attribute each time the panel was made.)
// (Inline only for a few: a 272-barrack group's list was ~6 KB of the
// panel's markup, a third of what a select-all parsed.)
const SPAWN_BAR_COORDS_INLINE_MAX = 8;
function _spawnSpecCoords(spec) {
    if (spec.coords) return spec.coords;
    return typeof infoCoordText === 'function' ? infoCoordText(spec.coordsRef).split(';').filter(Boolean).map(c => { const [x, y] = c.split(','); return { gx: parseInt(x), gy: parseInt(y) }; }) : [];
}
function spawnCountBar(targets, worker) {
    const sample = typeof infoGroupSample === 'function' ? infoGroupSample(targets) : targets;
    const options = spawnBarOptions(sample.map(o => ({ gx: o.gx, gy: o.gy })), worker);
    // (A sampled panel group's targets: infoGroupLen its count, its tiles by token.)
    const len = typeof infoGroupLen === 'function' ? infoGroupLen(targets) : targets.length;
    const scale = sample.length ? len / sample.length : 1;
    const n = scale === 1 ? options.length : Math.round(options.length * scale);
    const spec = targets._all !== undefined && typeof infoGroupCoordAttr === 'function'
        ? { type: 'spawn', coordsRef: infoGroupCoordAttr(targets), worker }
        : targets.length > SPAWN_BAR_COORDS_INLINE_MAX && typeof infoCoordAttr === 'function'
        ? { type: 'spawn', coordsRef: infoCoordAttr(targets.map(o => o.gx + ',' + o.gy).join(';')), worker }
        : { type: 'spawn', coords: targets.map(o => ({ gx: o.gx, gy: o.gy })), worker };
    return countBarHtml(Math.round(options.reduce((m, o) => m + o.len, 0) * scale), 0,
        n * (worker ? 10 : 20), spec, worker ? 'Worker queue count' : 'Unit queue count', '', !options.length);
}

function spawnQueueEnergyEstimate(targets, worker) {
    // (A big group: a sample of it, scaled.)
    const sample = typeof infoGroupSample === 'function' ? infoGroupSample(targets) : targets;
    if (sample !== targets) return spawnQueueEnergyEstimate(sample, worker) * (targets.length / sample.length);
    // (A sampled panel group: its sample, scaled to its count.)
    if (targets._n !== undefined && targets.length) { const t = targets.slice(); return spawnQueueEnergyEstimate(t, worker) * (targets._n / targets.length); }
    let total = 0;
    for (const option of spawnBarOptions(targets, worker)) {
        const producer = worker ? getSpawnerAtTile(option.gx, option.gy) : getBarrackAtTile(option.gx, option.gy);
        if (!producer) continue;
        const queue = producer.spawnQueue || [];
        const fallback = getSpawnerFallbackUnitType(producer);
        const level = getThingBaseLevel(producer);
        let cost = 0;
        for (const item of queue) {
            const spawn = getQueuedSpawnInfo(item, fallback, level, producer.owner);
            cost += Math.max(0, spawn.energyRequired - spawn.energyPaid);
        }
        // Commands still in transit use the next spawn's cost as an estimate.
        const next = getQueuedSpawnInfo(null, fallback, level, producer.owner);
        total += Math.max(0, cost + (option.len - queue.length) * next.energyRequired);
    }
    return total;
}

function setSpawnBarCount(spec, target) {
    const options = spawnBarOptions(_spawnSpecCoords(spec), spec.worker);
    const cap = spec.worker ? 10 : 20;
    target = Math.max(0, Math.min(cap * options.length, Math.floor(target)));
    let delta = target - options.reduce((n, o) => n + o.len, 0);
    // Preserve the existing shortest/longest queue distribution. Batch the
    // resulting delta per producer into one existing multiplayer command.
    const step = Math.sign(delta);
    for (let level = step > 0 ? 0 : cap; delta && level >= 0 && level <= cap; level += step) {
        for (const o of options) {
            if (!delta) break;
            if (o.len !== level || (step > 0 ? level >= cap : level <= 0)) continue;
            o.len += step; delta -= step;
        }
    }
    // (One command for the bar's change: main.js spawnCounts.)
    const ch = [], noted = [];
    for (const o of options) {
        const change = o.len - o.initial;
        if (!change) continue;
        const old = spawnBarAhead.get(o.key);
        const e = { base: old ? old.base : o.initial, delta: (old ? old.delta : 0) + change, at: performance.now(), tick: old ? old.tick : -1 };
        spawnBarAhead.set(o.key, e); noted.push(e);
        ch.push([o.gy * GRID_W + o.gx, change, o.len]);
    }
    if (ch.length) {
        ch.sort((x, y) => x[0] - y[0]);
        // (Each changed building's length to have (set): the difference is taken when it runs.)
        const tick = queueAction({ action: 'spawnCounts', worker: !!spec.worker, set: true, tkz: actionIdsEncode(ch.map(x => x[0])), counts: ch.map(x => x[2]) });
        // (Shown until the order's tick has run: localOrderShownAhead.)
        if (Number.isFinite(tick)) for (const e of noted) e.tick = Math.max(e.tick, tick);
    }
}

// A stat's research level (target: the same, kept for callers: research is bought at once, no queue).
function researchBarLevel(owner, stat) {
    const level = getPlayerResearchLevel(owner, stat.kind, stat.key, stat.statKey);
    return { level, target: level };
}

// A research slider: the stats' lowest level, the others as extra thumbs. Released higher, it buys levels with
// the player's R (main.js buyResearch): as many as the R covers, spread evenly over the stats. (targets: kept for
// callers; any built lab of the player's will do.)
// A buy just released, by its stats: the level its slider shows until the order has run, whatever element the panel
// draws it with by then (a panel drawn again before that made a new slider at the old level: the click looked lost).
let researchAhead; perMatch(() => { researchAhead = new Map(); });
function _researchAheadKey(stats) { return stats.map(s => s.kind + ':' + s.key + ':' + s.statKey).join('|'); }
function researchCountBar(owner, targets, stats) {
    const levels = stats.map(s => researchBarLevel(owner, s).level);
    let value = Math.min(...levels);
    if (researchAhead.size) {
        const k = _researchAheadKey(stats), a = researchAhead.get(k);
        if (a && (a.target <= value || !localOrderShownAhead(a.at, a.tick, RESEARCH_AHEAD_MS))) researchAhead.delete(k);
        else if (a) value = Math.min(MAX_RESEARCH_LEVEL, a.target);
    }
    const others = [...new Set(levels)].filter(v => v !== value);
    const off = owner !== localPlayerId || !hasOwnedActiveResearchLab(owner);
    return countBarHtml(value, 0, MAX_RESEARCH_LEVEL, { type: 'research', owner, stats },
        `Research level: slide up to buy levels with R${others.length ? ' (every selected stat)' : ''} (Ctrl: cost)`, 'R', off, others);
}
function commitCountBar(input) {
    const spec = JSON.parse(input.dataset.countSpec);
    let value = Math.floor(Number(input.value === undefined ? input.dataset.value : input.value));
    if (!Number.isFinite(value)) return;
    const min = Number(input.min === undefined ? input.dataset.min : input.min);
    const max = input.max === undefined ? input.dataset.max : input.max;
    value = Math.max(min, max ? Math.min(Number(max), value) : value);
    if (spec.type === 'build') {
        buildPurchaseMultiplier = 2 ** (value - 1);
        updatePurchaseMultiplierBars();
        updateBuildMenu();
    } else if (spec.type === 'spawn') {
        // The thumb stays at the release until the queue itself reaches it.
        input._ahead = { target: value, at: performance.now(), tick: -1 };
        const before = lastLocalOrderTick;
        setSpawnBarCount(spec, value);
        if (lastLocalOrderTick !== before) input._ahead.tick = lastLocalOrderTick;
    } else if (spec.type === 'research') {
        if (spec.owner !== localPlayerId || !hasOwnedActiveResearchLab(localPlayerId)) return;
        const to = Math.min(MAX_RESEARCH_LEVEL, value);
        const stats = spec.stats.filter(s => getPlayerResearchLevel(localPlayerId, s.kind, s.key, s.statKey) < to);
        if (!stats.length) return;
        // (The thumb stays where the R takes the bar (the stats' lowest level then) until the order has run.)
        const plan = researchBuyPlan(localPlayerId, spec.stats, to, getPlayerResearchPoints(localPlayerId));
        input._ahead = { target: plan.levels.length ? Math.min(...plan.levels) : value, at: performance.now(), tick: -1 };
        const tick = queueAction({ action: 'buyResearch', stats: stats.map(s => [s.kind, s.key, s.statKey]), to });
        if (Number.isFinite(tick)) input._ahead.tick = tick;
        researchAhead.set(_researchAheadKey(spec.stats), input._ahead);
    } else if (spec.type === 'preset-research' || spec.type === 'preset-spawn') {
        if (isMultiplayer && !isHost) return;
        if (spec.type === 'preset-research') for (const s of spec.stats) setStartingResearchLevel(getStartingThingId(s.kind, s.key), s.statKey, value);
        else setStartingSpawnCounts(spec.thingIds, spec.level, value);
        renderStartingResourcesPopupContent();
    }
    if (typeof requestInfoPanelRefresh === 'function') requestInfoPanelRefresh(0);
    if (typeof bottomBarRefreshNow === 'function') bottomBarRefreshNow();
}

// A research slider hovered: past its reach, red up to the level under the pointer (--hover on its control).
function countHoverBand(input, clientX) {
    const ctl = input && input.parentElement;
    if (!ctl || !ctl.style.getPropertyValue('--reach')) return;
    const min = Number(input.min), max = Number(input.max);
    const v = clientX === null ? null : countSliderValueAtPoint(input, clientX, false);
    const p = v === null ? '0%' : ((v - min) / Math.max(1, max - min) * 100) + '%';
    if (ctl._hover !== p) { ctl.style.setProperty('--hover', p); ctl._hover = p; }
}

function bindCountBarEvents() {
    if (countBarEventsBound || typeof document === 'undefined' || !document.addEventListener) return;
    countBarEventsBound = true;
    const isSlider = el => el && el.matches && el.matches('.count-slider[data-count-spec]');
    const release = () => { activeCountBar = null; };
    document.addEventListener('pointerover', ev => {
        countCtrlHeld = ev.ctrlKey || ev.shiftKey;
        if (isSlider(ev.target)) { countHoverInput = ev.target; showCountTooltip(ev.target, ev); }
    });
    document.addEventListener('pointerout', ev => {
        if (isSlider(ev.target)) countHoverBand(ev.target, null);
        if (ev.target === countHoverInput) countHoverInput = null;
        if (ev.target === countTooltipInput && !activeCountBar && !(countTooltipElement && ev.relatedTarget && countTooltipElement.contains(ev.relatedTarget))) hideCountTooltip();
    });
    document.addEventListener('pointermove', ev => {
        countCtrlHeld = ev.ctrlKey || ev.shiftKey;
        if (isSlider(ev.target)) { countHoverInput = ev.target; countHoverBand(ev.target, ev.clientX); }
        if (activeCountBar) showCountTooltip(activeCountBar, ev);
        else if (isSlider(ev.target)) showCountTooltip(ev.target, ev);
    });
    document.addEventListener('pointerdown', ev => {
        if (ev.button !== 0) return;
        if (isSlider(ev.target)) {
            if (countSliderValueAtPoint(ev.target, ev.clientX, false) < Number(ev.target.dataset.floor)) {
                ev.preventDefault();
                showCountTooltip(ev.target, ev);
                return;
            }
            activeCountBar = ev.target;
            showCountTooltip(ev.target, ev);
        } else if (!(countTooltipElement && countTooltipElement.contains(ev.target))) hideCountTooltip();
    }, true);
    document.addEventListener('pointerup', () => setTimeout(() => {
        const input = activeCountBar;
        release();
        // A mixed bar released on its lowest target fires no native change,
        // but the gesture still sets every stat to that target.
        if (input && input.isConnected && input.parentElement.querySelector('.count-other-thumb')) {
            input.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (input && input.isConnected && input._originalOutput !== undefined) countBarSettle(input);
        if (countTooltipInput && (!countTooltipInput.isConnected || !countTooltipInput.matches(':hover'))) hideCountTooltip();
    }, 0), true);
    document.addEventListener('pointercancel', () => { release(); hideCountTooltip(); }, true);
    window.addEventListener('blur', () => { release(); countCtrlHeld = false; hideCountTooltip(); });
    window.addEventListener('keydown', ev => {
        if (ev.key === 'Control' || ev.key === 'Shift') {
            countCtrlHeld = true;
            // (The slider under a still mouse: the panel may have been drawn again under it since it moved.)
            if ((!countHoverInput || !countHoverInput.isConnected) && typeof hoverTextPoint !== 'undefined' && hoverTextPoint && !ev.repeat) {
                const under = document.elementFromPoint(hoverTextPoint.x, hoverTextPoint.y);
                countHoverInput = isSlider(under) ? under : null;
                if (countHoverInput) countTooltipPoint = { x: hoverTextPoint.x, y: hoverTextPoint.y };
            }
            if (countHoverInput && countHoverInput.isConnected) showCountTooltip(countHoverInput);
        } else if (ev.key === 'Escape') hideCountTooltip();
    }, true);
    window.addEventListener('keyup', ev => {
        if (ev.key === 'Control' || ev.key === 'Shift') {
            countCtrlHeld = ev.ctrlKey || ev.shiftKey;
            if (!countCtrlHeld) hideCountTooltip();
        }
    }, true);
    document.addEventListener('scroll', ev => {
        if (!activeCountBar && !(countTooltipElement && countTooltipElement.contains(ev.target))) hideCountTooltip();
    }, true);
    document.addEventListener('input', ev => {
        const input = ev.target;
        if (!isSlider(input)) return;
        activeCountBar = input;
        input.parentElement.classList.add('count-dragging');
        input.value = Math.max(Number(input.dataset.floor) || Number(input.min), Number(input.value));
        const output = input.parentElement.querySelector('output');
        if (input._originalOutput === undefined) input._originalOutput = output.textContent;
        const value = Number(input.value);
        output.textContent = countBarLabel(value, input.dataset.prefix);
        positionCountSliderLabel(input);
        input.setAttribute('aria-valuetext', output.textContent);
        showCountTooltip(input);
    });
    document.addEventListener('change', ev => {
        const input = ev.target;
        if (!isSlider(input)) return;
        input.value = Math.max(Number(input.dataset.floor) || Number(input.min), Number(input.value));
        // Restore the cached text before the normal in-place panel patch.
        if (input._originalOutput !== undefined) {
            input.parentElement.querySelector('output').textContent = input._originalOutput;
            delete input._originalOutput;
        }
        input.parentElement.classList.remove('count-dragging');
        countBarCachesDrop(input);
        release();
        commitCountBar(input);
        refreshCountControlPanels();
        syncCountSliderValues(document);
        if (countTooltipInput && !countTooltipInput.isConnected) hideCountTooltip();
    });
    // (Only the bar pressed: pressing a second slider takes the focus from the first one pressed, and releasing the
    // second then let a refresh write its old level back before the release, so no change and no buy.)
    document.addEventListener('focusout', ev => { if (isSlider(ev.target) && ev.target === activeCountBar) { release(); hideCountTooltip(); } });
}

// A drag writes the label, the position and the value text itself: the static panels' write caches
// (info_panel_static.js _ipsText / _ipsAttr / _iprBar's _css) no longer match, so their next write is made whole.
function countBarCachesDrop(input) {
    const ctl = input.parentElement, out = ctl && ctl.querySelector('output');
    input._a = undefined;
    if (ctl) { ctl._css = undefined; ctl._a = undefined; }
    if (out) out._t = undefined;
}
// A press let go with no change (released at its level): the label, class and thumb as before it.
function countBarSettle(input) {
    const ctl = input.parentElement, out = ctl.querySelector('output');
    if (input._originalOutput !== undefined) { if (out) out.textContent = input._originalOutput; delete input._originalOutput; }
    ctl.classList.remove('count-dragging');
    countBarCachesDrop(input);
    const ahead = input._ahead && localOrderShownAhead(input._ahead.at, input._ahead.tick, RESEARCH_AHEAD_MS) ? input._ahead.target : null;
    input.value = ahead === null ? input.getAttribute('value') : String(ahead);
    positionCountSliderLabel(input);
}

function syncCountSliderValues(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.count-slider[data-count-spec]').forEach(input => {
        if (input !== activeCountBar && !(rangeEdit && rangeEdit.input === input)) {
            const ahead = input._ahead && localOrderShownAhead(input._ahead.at, input._ahead.tick, RESEARCH_AHEAD_MS) ? input._ahead.target : null;
            input.value = ahead === null ? input.getAttribute('value') : String(ahead);
            positionCountSliderLabel(input);
        }
    });
    if (countTooltipInput && !countTooltipInput.isConnected) hideCountTooltip();
    else if (countTooltipInput && root.contains(countTooltipInput)) showCountTooltip(countTooltipInput);
}

function positionCountSliderLabel(input) {
    const position = (Number(input.value) - Number(input.min)) / Math.max(1, Number(input.max) - Number(input.min)) * 100;
    input.parentElement.style.setProperty('--position', position + '%');
    input.parentElement.dataset.labelSide = position < 40 ? 'after' : 'before';
    input.parentElement.dataset.edge = position <= 10 ? 'min' : position >= 90 ? 'max' : '';
}

function refreshCountControlPanels() {
    if (!gameStarted) return;
    updateInfoPanel();
    const popup = document.getElementById('research-popup');
    if (popup && !popup.classList.contains('hidden')) renderResearchPopupContent();
    if (typeof bb !== 'undefined' && bb.menu) _bbRenderMenu(true);
}
