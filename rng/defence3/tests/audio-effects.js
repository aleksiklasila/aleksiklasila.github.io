// Archived effects engine for the offline audio test pages only. Never imported by the game.
let audioCtx = null;
let masterGain = null, worldGain = null, worldTone = null;

let _damageAlertTimer = 0;
let _kingDamageAlertTimer = 0;
let _matchPad = null, _padBuffer = null, _padWanted = false, _padAt = -Infinity;
// Audio playback is independent of model movement and height.
const AUDIO_MASTER_GAIN_MIN = 0;
const AUDIO_MASTER_GAIN_MAX = 0.85;
const AUDIO_AMBIENT_WORK_MIN_TICKS = 10;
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
    if (buffer !== _padBuffer && buffer !== _trafficBuffer) {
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
    const offset = buffer !== _trafficBuffer ? Math.max(0, audioCtx.currentTime - _phraseStart) % buffer.duration : 0;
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
// A shared sixteen-second phrase. Commands shape its attack and brightness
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

// Bake separate stems once. Integer cycle counts close the loops exactly.
// The low register sustains across inputs. Only the keys and chord colour
// respond quickly, so a flurry of orders cannot keep retriggering the bass.
let _synthStems;
function _makeGestureBuffer() {
    const rate = 16000, n = rate * 16;
    const stereo = () => audioCtx.createBuffer(2, n, rate);
    const keys = stereo(), pad = stereo(), combat = stereo(), industry = stereo();
    _padBuffer = pad;
    _synthStems = { combat, industry, notice: keys };
    const table = new Float32Array(16384);
    for (let i = 0; i < table.length; i++) table[i] = Math.sin(i * 2 * Math.PI / table.length);
    const sin = phase => table[Math.floor(phase * 16384) & 16383];
    // Rounded saw with a recessed third harmonic for the glassy upper register.
    const softSaw = p => sin(p) + .36*sin(2*p) + .15*sin(3*p) + .075*sin(4*p);
    // Bm9, Gmaj7, Dmaj7, A6. Keep common notes ringing through
    // transitions and crossfade the moving lower voices at equal power.
    const roots = [988,784,1175,880], middle = [2960,3136,3520,2637];
    for (let channel = 0; channel < 2; channel++) {
        const bed = pad.getChannelData(channel), body = combat.getChannelData(channel);
        const strings = industry.getChannelData(channel), out = keys.getChannelData(channel);
        const side = channel ? 1 : -1;
        for (let i = 0; i < n; i++) {
            const t = i / n;
            const drift = .032*sin(3*t) + .013*sin(7*t + .15*side);
            const width = side * (.09 + .065*sin(2*t));
            const chord = Math.floor(t*4), next = (chord+1)%4;
            const blend = Math.max(0, (t*4-chord-.78)/.22);
            const a = sin(.25*(1-blend)), b = sin(.25*blend);
            const root = a*sin(roots[chord]*t) + b*sin(roots[next]*t);
            const low = a*sin(2*roots[chord]*t + .12) + b*sin(2*roots[next]*t + .12);
            const mid = a*softSaw(middle[chord]*t + drift + width)
                + b*softSaw(middle[next]*t + drift + width);
            const third = softSaw(4698*t - drift + 1.3*width);
            const ninth = softSaw(8870*t + drift - width);
            const shimmer = softSaw(7902*t + width + .03*sin(5*t));
            const chorus = softSaw((3952+side*6)*t + drift);
            const key = softSaw(3952*t + width);
            bed[i] = .18*root + .06*low + .025*mid + .026*third + .026*chorus + .03*ninth;
            body[i] = .139*root + .094*low + .073*key + .045*mid + .032*third;
            strings[i] = .058*root + .074*low + .068*third + .065*shimmer + .071*chorus + .056*ninth;
            out[i] = .101*root + .039*low + .051*mid + .05*third + .042*key + .048*shimmer + .04*ninth;
        }
    }
    // Sparse electric-piano taps with a faster-decaying FM attack. Wrap the
    // tails into the start of the buffer, including the stereo reflections.
    const taps = [[0,493.88],[.46,739.99],[1.39,554.37],[1.62,369.99],
        [2.78,587.33],[3.46,493.88],[4.15,369.99],[4.61,554.37],
        [5.77,739.99],[6.02,493.88],[6.92,587.33],[7.62,369.99],
        [8.14,440],[8.65,554.37],[9.33,659.25],[9.59,440],[10.61,369.99],
        [11.34,554.37],[12.25,493.88],[12.97,329.63],[13.46,440],
        [14.37,554.37],[14.68,493.88],[15.56,329.63]];
    const left = keys.getChannelData(0), right = keys.getChannelData(1);
    for (let j = 0; j < taps.length; j++) {
        const [start, pitch] = taps[j], offset = Math.round(start*rate);
        const pan = j % 2 ? .62 : 1;
        for (let i = 0; i < rate*1.6; i++) {
            const age = i/rate, phase = age*pitch;
            const tail = 1 - age/1.6;
            const tail2 = tail*tail, tail4 = tail2*tail2;
            const amp = .143 * Math.min(1, age/.019) * tail4;
            const note = amp * sin(phase + .115*tail4*tail4*tail2*sin(phase*2));
            const k = (offset+i)%n;
            left[k] += note*pan;
            right[k] += note*(1.62-pan);
            left[(k+4624)%n] += .34*note;
            right[(k+6336)%n] += .32*note;
            left[(k+10541)%n] += .19*note;
            right[(k+12411)%n] += .17*note;
        }
    }
    return keys;
}

function _gestureSound(type, profile, position = 0, motion = 0) {
    if (!audioCtx || !audioEnabled || !audioVolume) return;
    const t = audioCtx.currentTime, slide = !profile;
    const elapsed = t - _audioLastRoutine;
    if (elapsed < .012 && _audioCueTimes.get(type) === _audioLastRoutine) return;
    // Slide the filter over the keys. Direction and speed colour
    // the sweep without turning a quick reversal into a pitch squeal.
    const cutoff = slide ? 570 + 1900 * position + 115 * motion : 540 + profile[0];
    let voice = _gestureVoice;
    if (!voice || t >= _gestureUntil) {
        if (audioCtx.state === 'suspended' && !audioCtx.startRendering) audioCtx.resume().catch(() => {});
        voice = _gestureVoice = _createGeneratedVoice(_gestureBuffer, { gain: 1, pan: 0, cutoff }, 1, masterGain);
    }
    const gain = voice.gain.gain, tone = voice.filter.frequency;
    const eq = voice.focus;
    const center = slide ? 230 * Math.pow(6, position) : Math.max(185, AUDIO_FOCUS_HZ[type]);
    eq.frequency.setTargetAtTime(center, t, slide ? .058 : .022);
    eq.gain.setTargetAtTime(slide ? 2.8 : 3.2, t, .034);
    // Retarget from the current level during overlapping gestures.
    gain.cancelScheduledValues(t);
    tone.cancelScheduledValues(t);
    tone.setTargetAtTime(Math.max(145, cutoff), t, slide ? .062 : .025);
    if (slide) {
        gain.setTargetAtTime(.078 + .01 * Math.abs(motion), t, .095);
        gain.setTargetAtTime(0, t + .13, .20);
    } else {
        const strength = profile[3] * (.42 + .36 * Math.min(1, elapsed / .42));
        gain.setTargetAtTime(strength, t, profile[2]);
        gain.setTargetAtTime(0, t + .114, .22);
        tone.setTargetAtTime(640 + profile[1], t + .09, .18);
    }
    _gestureUntil = t + 1.65;
    voice.source.stop(_gestureUntil);
    _openMatchPad(slide ? position : Math.min(1, cutoff / 1900), slide ? 'slide' : 'press', !slide && profile[1] < profile[0]);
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
    alert_king_damage: [494,650,1500,.152,.42,3.2],
    king_lost: [123,1150,265,.20,.74,2],
    victory: [494,630,1750,.204,.95,2],
    defeat: [165,980,280,.19,.86,2]
};
const _audioLayers = { industry: {}, combat: {}, notice: {} };

function _shapeLayer(layer, t, pan, hz, start, end, level, hold, release) {
    let v = layer.voice;
    const notice = layer === _audioLayers.notice;
    if (!v || v.stopping || t >= layer.until || v.source.context !== audioCtx) {
        const stem = notice ? _synthStems.notice
            : layer === _audioLayers.industry ? _synthStems.industry : _synthStems.combat;
        v = layer.voice = _createGeneratedVoice(stem, { gain: 1, pan, cutoff: start * 1.65 }, 1, notice ? masterGain : worldGain);
    }
    const gain = v.gain.gain, tone = v.filter.frequency;
    gain.cancelScheduledValues(t);
    tone.cancelScheduledValues(t);
    v.focus.frequency.setTargetAtTime(hz, t, .055);
    v.focus.gain.setTargetAtTime(notice ? 5 : 2.6, t, .07);
    if (v.panner) v.panner.pan.setTargetAtTime(pan * .72, t, .14);
    tone.setTargetAtTime(start * 1.65, t, .105);
    tone.setTargetAtTime(end * 1.75, t + hold * .65, hold);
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
    _phraseStart = audioCtx.currentTime;
    _matchPad = _createGeneratedVoice(_padBuffer, { gain: 1, pan: 0, cutoff: 1250 }, 1, worldGain);
    _matchPad.gain.gain.setTargetAtTime(.031, audioCtx.currentTime, .95);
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
        if (slide) sweep.setTargetAtTime(1100 + 2400*amount, t, .13);
        sweep.setTargetAtTime(3400, t + .18, .46);
        _padInputAt = t;
    }
    _padAt = t;
    // Long time constants bridge pointer and command bursts.
    if (closing) amount *= .65;
    gain.setTargetAtTime(.044 + .018*amount, t, .49);
    filter.setTargetAtTime(1230 + 620*amount, t, .34);
    gain.setTargetAtTime(.031, t + .55, 1.1);
    filter.setTargetAtTime(1250, t + .55, .88);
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
