"use strict";
// ============================================================
// SIMULATION WORKER
//
// Runs the game's own scripts (the same files, in the same order, as the
// page) in a Web Worker with a stand-in DOM, so the simulation can tick off
// the main thread. Plain importScripts: works from any static host
// (GitHub Pages included), no special headers.
//
// Authority mode (the default): the worker owns the world. Each tick it
// sends the page the world's frame (sim_frame.js, sim_frame_world.js:
// transferred buffers the page hands back), side effects, the state hash,
// the local player's sight and details of the entities the page watches. Shadow mode (?simworker=shadow, sim_shadow.js):
// the page simulates too, and compares the worker's hash per tick.
//
// Messages in:  { type: 'load', scripts } | { type: 'start', globals, snapshotText }
//               { type: 'tick', tick, actions, teams } | { type: 'request', id, op, args }
//               { type: 'frameReturn', bufs } | { type: 'watch', list: [id, slot, ...] }
// Messages out: { type: 'loaded' } | { type: 'started', frame } | { type: 'ticked', frame, delta, ... }
//               { type: 'reply', id, result } | { type: 'error', where, message, stack }
// ============================================================

// ---- stand-in DOM (the simulation touches a few UI hooks) ----
class SimFakeElement {
    constructor(id = '') {
        this.id = id; this.style = {}; this.dataset = {}; this.tagName = 'DIV'; this.type = ''; this.value = '';
        this.checked = false; this.options = []; this.disabled = false; this.hidden = false; this.textContent = '';
        this.innerHTML = ''; this.title = ''; this.children = []; this.listeners = {};
        let classes = new Set();
        this.classList = {
            add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)),
            toggle: (c, on) => { if (on === undefined ? !classes.has(c) : on) classes.add(c); else classes.delete(c); },
            contains: c => classes.has(c)
        };
    }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    removeEventListener() { }
    dispatchEvent() { return true; }
    click() { }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    appendChild(c) { this.children.push(c); return c; }
    insertBefore(c) { this.children.push(c); return c; }
    removeChild() { }
    remove() { }
    replaceChildren() { this.children = []; }
    setAttribute(k, v) { this[k] = v; }
    getAttribute(k) { return this[k] ?? null; }
    removeAttribute() { }
    matches() { return true; }
    closest() { return null; }
    contains() { return false; }
    focus() { } blur() { } select() { }
    scrollTo() { } scrollIntoView() { }
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }; }
    // A 2D context that accepts every call (text sprites, thumbnails...).
    getContext() { return this._ctx || (this._ctx = _simFakeContext(this)); }
    animate() { return { cancel() { }, startTime: 0 }; }
    get offsetWidth() { return 100; }
    get offsetHeight() { return 100; }
    get offsetLeft() { return 0; }
    get clientWidth() { return 1280; }
    get clientHeight() { return 720; }
}
function _simFakeContext(canvas) {
    let store = { canvas, measureText: t => ({ width: String(t || '').length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(0, w * h * 4)), width: w, height: h }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(0, (w.width || w) * (h || w.height || 0) * 4)), width: w.width || w, height: h || w.height }),
        createLinearGradient: () => ({ addColorStop() { } }), createRadialGradient: () => ({ addColorStop() { } }),
        createPattern: () => ({}), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), isPointInPath: () => false };
    let noop = () => { };
    return new Proxy(store, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
}
const _simElements = new Map();
const _simElement = id => { if (!_simElements.has(id)) _simElements.set(id, new SimFakeElement(id)); return _simElements.get(id); };
self.document = {
    getElementById: id => _simElement(id),
    createElement: () => new SimFakeElement(),
    createElementNS: () => new SimFakeElement(),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() { }, removeEventListener() { },
    body: new SimFakeElement('body'),
    documentElement: new SimFakeElement('html'),
    hidden: false, visibilityState: 'visible', fullscreenElement: null
};
self.window = self;
// (Presentation-only work the game's code skips in this context: see
// gameTick's visibility.)
self.SIM_IN_WORKER = true;
self.innerWidth = 1280; self.innerHeight = 720; self.devicePixelRatio = 1;
self.matchMedia = () => ({ matches: false, addEventListener() { }, removeEventListener() { } });
self.screen = { width: 1920, height: 1080, availLeft: 0, availTop: 0 };
const _simStore = new Map();
self.localStorage = self.sessionStorage = {
    getItem: k => (_simStore.has(k) ? _simStore.get(k) : null), setItem: (k, v) => _simStore.set(k, String(v)),
    removeItem: k => _simStore.delete(k), clear: () => _simStore.clear()
};
// (navigator and location exist in workers already, read-only.)
self.requestAnimationFrame = () => 0;
self.cancelAnimationFrame = () => { };
self.alert = () => { }; self.confirm = () => true; self.prompt = () => null;
self.Image = class { constructor() { this.onload = null; } set src(v) { } };
self.Event = self.Event || class { constructor(type) { this.type = type; } };
// No network from the worker: the page owns the connections.
self.Peer = class { constructor() { throw new Error('no network in the simulation worker'); } };

function _simPost(msg, transfer) { self.postMessage(msg, transfer || []); }
function _simError(where, err, tick) {
    const m = { type: 'error', where, message: String(err && err.message || err), stack: String(err && err.stack || '') };
    // (A tick's failure names its tick: the page's recovery, resyncNoteTickFailed.)
    if (Number.isFinite(tick)) m.tick = tick;
    _simPost(m);
}

// ---- side effects the page replays (sounds, flashes, alerts, particles, fx) ----
// Packed into one Float64Array a tick, sent with its strings: [op, argc,
// then argc (tag, value) pairs]. Tags: 0 number, 1 string (its index in the
// tick's strings), 2 null, 3 undefined, 4 unit (id), 5 structure (gx * 65536
// + gy), 6 boolean. An event with another value (an object) goes as an array
// in `extra`. (Thousands of small arrays a tick were the worker's garbage and
// most of its postMessage clone: ~260 KB of events a tick in a 1M-unit match.)
// The page's decoder: sim_client.js _simClientReplayEvents.
const SIM_EV_OPS = 's dhxpfEA';
const _simEvents = { buf: new Float64Array(1 << 15), n: 0, strs: [], strIx: new Map(), extra: [] };
function _simEvReset() { const E = _simEvents; E.n = 0; E.strs = []; E.strIx.clear(); E.extra = []; }
function _simEvVal(E, v) {
    const b = E.buf, n = E.n;
    if (typeof v === 'number') { b[n] = 0; b[n + 1] = v; }
    else if (typeof v === 'string') { let i = E.strIx.get(v); if (i === undefined) { i = E.strs.length; E.strs.push(v); E.strIx.set(v, i); } b[n] = 1; b[n + 1] = i; }
    else if (v === null) { b[n] = 2; b[n + 1] = 0; }
    else if (v === undefined) { b[n] = 3; b[n + 1] = 0; }
    else if (typeof v === 'boolean') { b[n] = 6; b[n + 1] = v ? 1 : 0; }
    else if (v instanceof Unit) { b[n] = 4; b[n + 1] = v.id; }
    else if (typeof v === 'object' && typeof v.gx === 'number' && typeof v.gy === 'number' && v.gx >= 0 && v.gy >= 0 && v.gx < 65536 && v.gy < 65536) { b[n] = 5; b[n + 1] = v.gx * 65536 + v.gy; }
    else return false;
    E.n = n + 2;
    return true;
}
// One event: its letter and up to 8 values (refs: a unit or a structure).
const _simListen = [-Infinity, -Infinity, Infinity, Infinity];
// (World pixels within the page's view as it sent it, unit.js simLookView in eighths of a pixel; none sent: in.)
function _simInView(x, y) {
    const V = simLookView;
    if (V[0] > V[2] || !(x === x && y === y)) return true;
    const X = x * 8, Y = y * 8;
    return X >= V[0] && X <= V[2] && Y >= V[1] && Y <= V[3];
}
function _simEv(op, argc, a0, a1, a2, a3, a4, a5, a6, a7) {
    const E = _simEvents, start = E.n;
    if (start + 2 + argc * 2 > E.buf.length) { const nb = new Float64Array(Math.max(E.buf.length * 2, start + 2 + argc * 2)); nb.set(E.buf.subarray(0, start)); E.buf = nb; }
    E.buf[start] = SIM_EV_OPS.indexOf(op); E.buf[start + 1] = argc; E.n = start + 2;
    const ok = (argc < 1 || _simEvVal(E, a0)) && (argc < 2 || _simEvVal(E, a1)) && (argc < 3 || _simEvVal(E, a2)) && (argc < 4 || _simEvVal(E, a3))
        && (argc < 5 || _simEvVal(E, a4)) && (argc < 6 || _simEvVal(E, a5)) && (argc < 7 || _simEvVal(E, a6)) && (argc < 8 || _simEvVal(E, a7));
    if (!ok) {
        E.n = start;
        const e = [op, a0, a1, a2, a3, a4, a5, a6, a7].slice(0, argc + 1);
        for (let i = 1; i < e.length; i++) { const r = e[i] && typeof e[i] === 'object' && (e[i] instanceof Unit || (typeof e[i].gx === 'number' && typeof e[i].gy === 'number')) ? _simRef(e[i]) : null; if (r && (op === 'd' || op === 'h') && i === 1) e[i] = r; }
        E.extra.push(e);
    }
}
// The tick's events for the message (the buffer: a copy, transferred). Its
// string and extra lists are the recorder's own: the message is cloned when
// posted, then _simEvPosted empties them for the next tick.
const _simEvOut = { f: null, s: null, x: null };
// (The posts' buffers, the page's again after its replay (evReturn): a buffer at least the bytes asked for, the
// smallest such; none, a new one with room to grow. A few kept.)
const _simEvPool = [];
function _simEvBuffer(bytes) {
    let best = -1;
    for (let i = 0; i < _simEvPool.length; i++) { const b = _simEvPool[i]; if (b.byteLength >= bytes && (best < 0 || b.byteLength < _simEvPool[best].byteLength)) best = i; }
    if (best >= 0) return _simEvPool.splice(best, 1)[0];
    return new ArrayBuffer(Math.ceil((bytes * 1.5 + 1) / 65536) * 65536);
}
function _simEvReturn(bufs) {
    for (const b of bufs || []) if (b instanceof ArrayBuffer && b.byteLength > 0) { if (_simEvPool.length >= 8) _simEvPool.shift(); _simEvPool.push(b); }
}
function _simEvTake(transfer) {
    const E = _simEvents, out = _simEvOut;
    const f = new Float64Array(_simEvBuffer(E.n * 8), 0, E.n);
    f.set(E.buf.subarray(0, E.n));
    transfer.push(f.buffer);
    out.f = f; out.s = E.strs; out.x = E.extra;
    // (The hits' looks: one buffer of records, unit.js simHitLooksTake.)
    out.l = typeof simHitLooksTake === 'function' ? simHitLooksTake(transfer, _simEvBuffer) : null;
    E.n = 0;
    return out;
}
function _simEvPosted() {
    const E = _simEvents, out = _simEvOut;
    out.f = null; out.s = null; out.x = null; out.l = null;
    E.n = 0; E.strs.length = 0; E.strIx.clear(); E.extra.length = 0;
}
// Set when the simulation's win check found this player defeated (and
// cleared by a restore or patch that shows its team alive: reviewLocalDefeat).
let _simLocalDefeat = '';
// The teams the win check found out (for the page's roles, a host's).
let _simDefeatedTeams = [];
// An entity as the page finds it: ['u', id] or ['b', gx, gy].
function _simIsRef(e) { return !!e && typeof e === 'object' && (e instanceof Unit || (typeof e.gx === 'number' && typeof e.gy === 'number')); }
function _simRef(e) {
    if (!e || typeof e !== 'object') return null;
    if (e instanceof Unit) return ['u', e.id];
    if (typeof e.gx === 'number' && typeof e.gy === 'number') return ['b', e.gx, e.gy];
    return null;
}

// Hooks that only drive sound, visuals or UI: recorded for the page or dropped.
function _simStubUi() {
    for (let name of ['startLaserSound', 'stopLaserSound', 'initAudio', 'startBackgroundMusic',
        'applyAudioSettings', 'updateInfoPanel', 'updateHUD', 'requestBuildMenuRefresh', 'updateBuildMenu', 'updateControlGroupBar',
        'queueRenderFrame', 'queueSimulationFrame', 'startMainThreadLoops', 'invalidateStaticLayerCache', 'clearRendererTransientVisualCaches',
        'commitStaticCaches', '_requestStaticCacheCommit', 'showGameOver', 'renderGameGraph', 'setResearchPopupOpen', 'showUiBanner',
        'prewarmItemThumbnails', 'syncRenderModeUi', 'updateBottomBar', 'requestResearchPopupRefresh', 'updateItemTextCache',
        'ensureLevelTextCanvas', 'enterSpectateMode', 'sampleGameStats']) {
        try { if (typeof self.eval(name) === 'function') self.eval(name + ' = ' + '(() => {})'); } catch { }
    }
    // This player defeated (the win check's spectate mode): the page's to show.
    self.enterSpectateMode = mode => { _simLocalDefeat = String(mode || 'defeated'); };
    self.reviewLocalDefeat = (alive = null) => { if (!gameStarted || gameOver) return; if (alive === null) alive = isTeamAliveNow(localPlayerId); _simLocalDefeat = alive ? '' : (_simLocalDefeat || 'defeated'); };
    self.noteTeamsDefeated = list => { _simDefeatedTeams = Array.isArray(list) ? list.slice() : []; };
    self.hostBroadcastMatchResult = () => { };
    // (The hits' looks go to the page as records with the step's result: unit.js SIM_LOOKS_DEFER.)
    try { self.eval('SIM_LOOKS_DEFER = true'); } catch { }
    // (The page drops what it would not play or draw: a sound outside where it hears, an explosion's or a burst's
    // particles outside its view (both sent with 'view'). Nothing here is the simulation's state.)
    self._simRecordSound = (type, x, y, sub) => { if (Number.isFinite(x) && Number.isFinite(y) && !(x >= _simListen[0] && x <= _simListen[2] && y >= _simListen[1] && y <= _simListen[3])) return; _simEv('s', 4, type, x, y, sub === undefined ? '' : sub); };
    self._simRecordDamage = (target, amount, owner) => { if (SIM_DAMAGE_FLASH && _simIsRef(target)) _simEv('d', 3, target, amount, owner === undefined ? null : owner); };
    self._simRecordAlert = (target, dmg, owner) => { if (_simIsRef(target)) _simEv('h', 3, target, dmg, owner); };
    self._simRecordExplosion = (x, y, c, n) => { if (!_simInView(x, y)) return; _simEv('x', 4, x, y, c, n); };
    self._simRecordDirected = (fx, fy, tx, ty, c, n) => { if (!_simInView(fx, fy) && !_simInView(tx, ty)) return; _simEv('p', 6, fx, fy, tx, ty, c, n); };
    self._simRecordFx = (kind, x0, y0, x1, y1, style, src = 0, dst = 0) => { _simEv('f', 8, kind, x0, y0, x1, y1, style === undefined ? null : style, src | 0, dst | 0); };
    for (let [name, rec] of [['playSound', '_simRecordSound'], ['recordDamageVisual', '_simRecordDamage'], ['pushHostileDamageAlert', '_simRecordAlert'],
        ['createExplosion', '_simRecordExplosion'], ['createDirectedParticles', '_simRecordDirected'], ['recordCombatFx', '_simRecordFx']]) {
        try { self.eval(name + ' = self.' + rec); } catch { }
    }
}

// importScripts only runs files served with a JavaScript MIME type; some
// local servers send .js as text/plain (pages run those anyway). Such a file
// is fetched and run from a blob of the right type instead.
let _simImportViaBlob = false;
function _simImport(url) {
    if (!_simImportViaBlob) {
        try { importScripts(url); return; } catch (err) {
            if (!err || err.name !== 'NetworkError' || typeof XMLHttpRequest === 'undefined') throw err;
            _simImportViaBlob = true;
        }
    }
    let xhr = new XMLHttpRequest();
    xhr.open('GET', url, false);
    xhr.send();
    if (xhr.status !== 200 && xhr.status !== 0) throw new Error('could not load ' + url + ' (' + xhr.status + ')');
    let blobUrl = URL.createObjectURL(new Blob([xhr.responseText + String.fromCharCode(10) + '//# sourceURL=' + url], { type: 'text/javascript' }));
    try { importScripts(blobUrl); } finally { URL.revokeObjectURL(blobUrl); }
}

// The helpers' script. Started from a blob (the page's fallback for servers
// sending .js as text/plain), or when imports needed blobs, it is the helper
// sources in one blob too: a relative URL or a text/plain script would fail.
function _simHelperUrl() {
    let base = self.SIM_WORKER_BASE || location.href;
    let url = new URL('sim_helper.js?v=20261213-sgk', base).href;
    if (!self.SIM_WORKER_BASE && !_simImportViaBlob) return url;
    let nl = String.fromCharCode(10);
    let parts = ['sim_parallel.js?v=20261204-ui', 'sim_wasm_bin.js?v=20261213-ot', 'sim_wasm.js?v=20261204-ui', 'sim_frame.js?v=20261125-dt', '../game/flownav.js?v=20261204-ui'].map(f => {
        let xhr = new XMLHttpRequest();
        xhr.open('GET', new URL(f, base).href, false);
        xhr.send();
        if (xhr.status !== 200 && xhr.status !== 0) throw new Error('could not load ' + f + ' (' + xhr.status + ')');
        return xhr.responseText;
    });
    return URL.createObjectURL(new Blob([parts.join(nl + ';' + nl) + nl + 'simParallelHelperMain();' + nl + '//# sourceURL=' + url], { type: 'text/javascript' }));
}

let _simLoaded = false;
let _simMode = 'shadow';
let _simEpoch = 0;
self.onmessage = (ev) => {
    let msg = ev.data || {};
    try {
        // (The last tick's presentation chain, before anything here may change what it reads: sim_presentation.js.)
        if (typeof simPresentTickCollect === 'function') simPresentTickCollect();
        if (msg.type === 'load') {
            let t0 = performance.now();
            // (The page's shared control block: [epoch, last tick run].)
            // (Checked by its tag, not instanceof: the same in another realm (the Node harness's contexts), where
            // instanceof failed and the worker never published its progress there.)
            _simCtl = Object.prototype.toString.call(msg.ctl) === '[object Int32Array]' ? msg.ctl : null;
            _simAuto.base = Number(msg.ctlBase) || 0;
            // (The page's kernel build, before sim_wasm.js reads it.)
            if (msg.wasm64 !== undefined) self.SIM_WASM64_OPT = !!msg.wasm64;
            for (let url of msg.scripts) _simImport(url);
            _simStubUi();
            _simLoaded = true;
            if (msg.trace) _simTraceInstall();
            // (?present=0, a measurement: the presentation worker builds no frames.)
            self.SIM_NO_PRESENT = !!msg.noPresent;
            // Helpers for the parallel jobs (with shared memory; sim_parallel.js).
            let helpers = 0;
            if (msg.spinUs >= 0) _simParSpinUs = msg.spinUs;
            // (?presh=N: the presentation worker's helpers, a measurement; -1 its own choice.)
            self.SIM_PRES_HELPERS = msg.presHelpers >= 0 ? msg.presHelpers : -1;
            try { helpers = simParallelInit(_simHelperUrl(), msg.maxHelpers, msg.bgOnly | 0); } catch (err) { _simError('helpers', err); }
            _simPost({ type: 'loaded', ms: performance.now() - t0, helpers, shared: SIM_PAR_SHARED });
        } else if (msg.type === 'start') {
            _simStreamClear(false);
            _simStart(msg);
            _simCtlPublish(currentTick - 1);
        } else if (msg.type === 'infoPack') {
            // (The info panel's packer thread: what it needs, sim_presentation.js.)
            _simPost({ type: 'infoPack', pack: typeof simInfoPackPayload === 'function' ? simInfoPackPayload() : null });
        } else if (msg.type === 'structGroupsPack') {
            // (The 3D renderer's structure groups' kernel on the page: what it needs, sim_presentation.js.)
            _simPost({ type: 'structGroupsPack', pack: typeof simStructGroupsPayload === 'function' ? simStructGroupsPayload(msg) : null });
        } else if (msg.type === 'presentationStop') {
            simPresentationStop();
        } else if (msg.type === 'tick') {
            // (Its commands prepared now, before it runs: main.js actionPrepare.)
            // (A preparation that throws still runs the tick: a tick dropped here left the worker a tick
            // behind the page for good, every later tick refused (_simTick). Reported as the tick's failure.)
            try { if (typeof actionsPrepare === 'function') actionsPrepare(msg.actions); } catch (err) { _simError('actions', err, msg.tick | 0); }
            _simStreamPush(msg);
        } else if (msg.type === 'sealed') {
            _simAutoSealed(msg);
        } else if (msg.type === 'auto') {
            _simAuto.arm = msg;
            _simAutoPoll();
        } else if (msg.type === 'evReturn') {
            // (The page replayed a post's events: their buffers for the next posts.)
            _simEvReturn(msg.bufs);
        } else if (msg.type === 'netChannel') {
            _simNetAdd(String(msg.peer || ''), msg.dc);
        } else if (msg.type === 'frameReturn') {
            // The page is done with these buffers: the next frames reuse them.
            for (let b of msg.bufs || []) if (!simPresentationReturn(b)) simFrameReturn(b);
            for (let r of msg.rel || []) simPresentationRelease(r);
        } else if (msg.type === 'watch') {
            simFrameWatch(msg.list);
            simFrameWatchStructures(msg.structures);
        } else if (msg.type === 'view') {
            // (The page's view: its hits' looks first, unit.js.)
            if (Array.isArray(msg.r) && msg.r.length === 4 && typeof simLookView !== 'undefined') for (let i = 0; i < 4; i++) simLookView[i] = msg.r[i] | 0;
            // (Where the page hears (world pixels; x0 > x1: nothing positional), null: everything.)
            if (Array.isArray(msg.a) && msg.a.length === 4) { for (let i = 0; i < 4; i++) _simListen[i] = +msg.a[i]; } else { _simListen[0] = -Infinity; _simListen[1] = -Infinity; _simListen[2] = Infinity; _simListen[3] = Infinity; }
        } else if (msg.type === 'inflate') {
            // (Not in the tick stream: a guest's gzipped patch made text on the gzip worker while ticks run.)
            _simInflate(msg);
        } else if (msg.type === 'request') {
            // A whole-state restore: the ticks queued before it belong to the
            // old epoch (dropped; requests before it still run, in order).
            if (msg.op === 'applySnapshot') { _simStreamClear(true); _simRequest(msg); _simCtlPublish(currentTick - 1); }
            else _simStreamPush(msg);
        }
    } catch (err) { _simError(msg.type, err); }
};

// ---- the tick stream ----
// Ticks and the requests between them are one ordered stream. A tick runs
// at its deadline (absolute time on the page's tick clock, sim_client.js) or
// at once when late or without one; a request runs once every tick before
// it has. So ticks the page dispatched ahead run on time however busy the
// page is (drawing, applying results), and patches and snapshots still
// land between the right ticks.
const _simStream = [];
let _simStreamTimer = 0;
// The shared control block (when the page has shared memory): the epoch and
// the last tick run, for the page's dispatch (it never waits for results).
let _simCtl = null;
function _simCtlPublish(tick) {
    if (!_simCtl) return;
    Atomics.store(_simCtl, 1, tick | 0);
    Atomics.store(_simCtl, 0, _simEpoch | 0);
}
function _simNowAbs() { return typeof performance.timeOrigin === 'number' ? performance.timeOrigin + performance.now() : NaN; }
function _simStreamPush(msg) { _simStream.push(msg); _simStreamRun(); }
function _simStreamRun() {
    if (_simStreamTimer) { clearTimeout(_simStreamTimer); _simStreamTimer = 0; }
    while (_simStream.length) {
        const m = _simStream[0];
        if (m.type === 'tick' && Number.isFinite(m.due)) {
            const wait = m.due - _simNowAbs();
            if (wait > 0.5) { _simStreamTimer = setTimeout(_simStreamRun, wait); return; }
        }
        _simStream.shift();
        try { if (m.type === 'tick') _simTick(m); else _simRequest(m); } catch (err) { _simError(m.type, err); }
    }
    _simAutoPoll();
}
// (keepRequests: the requests run now, in order; the ticks are dropped.)
function _simStreamClear(keepRequests) {
    if (_simStreamTimer) { clearTimeout(_simStreamTimer); _simStreamTimer = 0; }
    const list = _simStream.splice(0);
    _simSealed.clear();
    _simAuto.dueTick = -1;
    if (keepRequests) for (const m of list) if (m.type === 'request') { try { _simRequest(m); } catch (err) { _simError('request', err); } }
}

// ---- its own ticks while the page is stalled ----
// The page dispatches ticks (sim_client.js) a few ahead; a page whose main
// thread is held up longer than that (a long task, a collection, a view
// switch) left the worker without ticks, and in a match every other peer
// waited for that page's bundles or its packets: one player's stall was
// everyone's tick rate. So the worker goes on by itself when the page's
// pump has not been heard for SIM_AUTO_STALE_MS (the page's heartbeat in the
// shared block), on the page's tick clock (the deadlines of the ticks it
// dispatched, continued at the match's pace):
// - a tick whose commands it holds (sealed bundles the page handed it at
//   once, 'sealed'; a guest's worker gets the host's over its own data
//   channel too, below) runs at its deadline;
// - alone (no match), a tick without commands: a stalled page gave none;
// - a host's worker seals ticks the page has not, without anyone's commands
//   (they run on a later tick, as a late packet's do: main.js), and sends
//   those bundles to the guests over its own channels, as far ahead of their
//   deadlines as the page seals.
// Who takes a tick is settled in the shared block: the page claims each tick
// it dispatches (and a host each tick it seals) by a compare-and-exchange,
// the worker the same, so a tick has one source; the worker tells the page
// of each tick it took ('autoRan', 'autoSealed'), and the page's lockstep
// follows from those. The page bounds it (the limit: the first tick the
// worker must leave to it, a resync point; none while a match is paused),
// and lowers the limit only while the worker is not in the middle of a claim
// (the intent word).
const SIM_CTL_CLAIM = 2, SIM_CTL_SEALED = 3, SIM_CTL_LIMIT = 4, SIM_CTL_INTENT = 5, SIM_CTL_BEAT = 6, SIM_CTL_PEPOCH = 7, SIM_CTL_STALE = 8;
// (The most ticks it takes in one stall, 3 s: a page gone longer is an
// outage, which the match's own rules handle. How far before a tick's
// deadline a host's worker seals it: the page's lead.)
const SIM_AUTO_MAX_TICKS = 60, SIM_AUTO_SEAL_AHEAD_MS = 150;
const _simAuto = { base: 0, due: NaN, dueTick: -1, teams: null, run: 0, arm: null, timer: 0, ran: 0, sealed: 0 };
// Sealed ticks not run yet: tick -> { actions, flush }.
const _simSealed = new Map();
function _simAutoOn() {
    const C = _simCtl, A = _simAuto;
    return !!(C && C.length >= 16 && A.arm && _simMode === 'authority' && A.dueTick >= 0 && Atomics.load(C, SIM_CTL_PEPOCH) === _simEpoch);
}
function _simAutoPoll(ms = 15) {
    const A = _simAuto;
    if (A.timer) { clearTimeout(A.timer); A.timer = 0; }
    if (!_simCtl || _simCtl.length < 16 || !A.arm) return;
    A.timer = setTimeout(_simAutoStep, Math.max(1, Math.min(15, ms)));
}
// A tick's commands, sealed: from the page ({ tick, actions } or, a host's,
// { tick, msg }: the bundle as it goes to the guests, sent on to them over
// the worker's channels too), or from the host's worker (_simNetMessage).
function _simAutoSealed(m) {
    const t = m.tick | 0;
    if (m.epoch !== _simEpoch || t < currentTick) return;
    if (m.msg) _simNetBroadcast(m.msg);
    // (The page's own word goes before a copy from the host's worker.)
    const have = _simSealed.get(t);
    if (have && !have.gen) return;
    let actions = m.actions, flush = !!m.flush, dk = m.dk | 0 || 1;
    if (m.msg) {
        const b = unpackTickBundleFromWire(m.msg.w);
        if (!b || b.tick !== t) return;
        actions = b.packets.flatMap(p => Array.isArray(p.actions) ? p.actions : []);
        flush = !!b.flush;
        dk = b.dk | 0 || 1;
    }
    try { if (typeof actionsPrepare === 'function') actionsPrepare(actions); } catch (err) { _simError('actions', err, t); }
    _simSealed.set(t, { actions: actions || [], flush, dk });
}
// Claims the next tick of a word (SEALED, CLAIM) unless the page did, or
// lowered its limit to it.
function _simAutoClaim(word, t) {
    const C = _simCtl;
    Atomics.store(C, SIM_CTL_INTENT, 1);
    let ok = false;
    if (Atomics.load(C, SIM_CTL_LIMIT) > t && Atomics.load(C, SIM_CTL_PEPOCH) === _simEpoch) ok = Atomics.compareExchange(C, word, t - 1, t) === t - 1;
    Atomics.store(C, SIM_CTL_INTENT, 0);
    return ok;
}
function _simAutoStep() {
    const C = _simCtl, A = _simAuto;
    A.timer = 0;
    if (!_simAutoOn()) { _simAutoPoll(); return; }
    const limit = Atomics.load(C, SIM_CTL_LIMIT);
    let now = _simNowAbs();
    if (limit <= 0 || now - (A.base + Atomics.load(C, SIM_CTL_BEAT)) < Math.max(40, Atomics.load(C, SIM_CTL_STALE))) { A.run = 0; _simAutoPoll(); return; }
    const arm = A.arm, tickMs = Math.max(1, Number(arm.tickMs) || 50);
    if (A.run >= SIM_AUTO_MAX_TICKS) { _simAutoPoll(); return; }
    // A host: the ticks the page would have sealed by now.
    if (arm.role === 'host' && Array.isArray(arm.participants) && _simNetReady(arm.peers)) {
        let s = Atomics.load(C, SIM_CTL_SEALED);
        while (s + 1 < limit && s + 1 >= currentTick && A.due + (s + 1 - A.dueTick) * tickMs - now < SIM_AUTO_SEAL_AHEAD_MS && s + 1 - currentTick < SIM_AUTO_MAX_TICKS - A.run) {
            if (!_simAutoClaim(SIM_CTL_SEALED, s + 1)) break;
            s++;
            const dk = Math.max(1, Math.min(SIM_DK_MAX, arm.dk | 0 || 1));
            const bundle = buildEmptyTickBundle(s, arm.participants, dk);
            const msg = { type: 'TICK_BUNDLE', w: packTickBundleForWire(bundle), c: 1, d: arm.d, pace: arm.pace, q: arm.q, l: arm.peers, auto: 1 };
            _simSealed.set(s, { actions: [], flush: false, dk });
            _simNetBroadcast(msg);
            A.sealed++;
            _simPost({ type: 'autoSealed', epoch: _simEpoch, tick: s, msg });
        }
    }
    // (Running: the page's ticks and requests first; the stream holds a
    // tick waiting for its deadline.)
    const t = currentTick;
    if (_simStream.length || t >= limit) { _simAutoPoll(); return; }
    const due = A.due + (t - A.dueTick) * tickMs;
    if (now < due - 0.5) { _simAutoPoll(due - now); return; }
    // (More than a tick late, the worker itself held up: from now, as the
    // page's clock does.)
    if (due < now - tickMs) { A.due = now - (t - A.dueTick) * tickMs; }
    let e = _simSealed.get(t);
    // (One from the host's worker: of the host's state as it is now, not of
    // one a restore replaced.)
    if (e && e.gen && e.gen !== _simNetGen) e = null;
    if (!e && arm.role === 'solo') e = { actions: [], flush: false, dk: Math.max(1, Math.min(SIM_DK_MAX, arm.dk | 0 || 1)) };
    if (!e || !_simAutoClaim(SIM_CTL_CLAIM, t)) { _simAutoPoll(); return; }
    A.run++; A.ran++;
    const at = A.due + (t - A.dueTick) * tickMs;
    _simPost({ type: 'autoRan', epoch: _simEpoch, tick: t, due: at });
    try { _simTick({ type: 'tick', tick: t, actions: e.actions, teams: A.teams || [0, 1], flush: e.flush, hash: arm.role !== 'solo', due: at, auto: true, dk: e.dk | 0 || 1 }); } catch (err) { _simError('tick', err); }
    _simAutoPoll(1);
}

// ---- the worker's own data channels (a match's ticks past a stalled page) ----
// One per link of the page (sim_client.js simClientNetAttach: a second
// channel of the same peer connection, handed over as it is made). A host's
// worker sends every sealed bundle over them (the page's, as it seals them,
// and its own); a guest's worker keeps the host's (its page gets them over
// its own link as before, and the worker's copy when the host's worker
// sealed them: its page sent none). JSON text, long ones in parts.
const _simNet = new Map();
const SIM_NET_PART_CHARS = 60000;
// A guest: the host's state its bundles are of (the host's epoch: a restore
// there starts another; bundles of the one before no longer hold). Each
// host counts its own: a new host's (a migration) starts the count again
// (its lower counts were refused, and the worker took no ticks past a
// stalled page: audit 2026-10-15, 18).
let _simNetGen = 0, _simNetGenHost = '', _simNetOtherMatch = 0;
// The sealed ticks the host's worker sent (not the page's own word): their
// host or its state changed.
function _simSealedDropNet() { for (const [t, e] of _simSealed) if (e.gen) _simSealed.delete(t); }
function _simNetAdd(peer, dc) {
    if (!peer || !dc) return;
    const old = _simNet.get(peer);
    if (old) { try { old.dc.close(); } catch { } }
    const e = { dc, ready: false, parts: null };
    _simNet.set(peer, e);
    const hello = () => { try { dc.send('{"t":"H"}'); } catch { } };
    dc.onopen = hello;
    dc.onclose = () => { if (_simNet.get(peer) === e) _simNet.delete(peer); };
    dc.onmessage = ev => { try { if (typeof simPresentTickCollect === 'function') simPresentTickCollect(); _simNetMessage(peer, e, ev.data); } catch (err) { _simError('net', err); } };
    if (dc.readyState === 'open') hello();
}
// Every one of these peers has a worker listening on its channel.
function _simNetReady(peers) {
    if (!Array.isArray(peers)) return false;
    for (const p of peers) { const e = _simNet.get(p); if (!e || !e.ready || e.dc.readyState !== 'open') return false; }
    return true;
}
function _simNetBroadcast(msg) {
    if (_simNet.size === 0) return;
    const text = JSON.stringify({ t: 'B', e: _simEpoch, m: msg });
    for (const [, e] of _simNet) {
        if (!e.ready || e.dc.readyState !== 'open') continue;
        try {
            if (text.length <= SIM_NET_PART_CHARS) { e.dc.send(text); continue; }
            const n = Math.ceil(text.length / SIM_NET_PART_CHARS);
            for (let i = 0; i < n; i++) e.dc.send(JSON.stringify({ t: 'C', i, n, s: text.slice(i * SIM_NET_PART_CHARS, (i + 1) * SIM_NET_PART_CHARS) }));
        } catch { }
    }
}
function _simNetMessage(peer, e, data) {
    if (typeof data !== 'string') return;
    let m = JSON.parse(data);
    if (m.t === 'H') { e.ready = true; return; }
    if (m.t === 'C') {
        if (m.i === 0) e.parts = [];
        if (!e.parts || e.parts.length !== m.i) { e.parts = null; return; }
        e.parts.push(m.s);
        if (e.parts.length < m.n) return;
        m = JSON.parse(e.parts.join(''));
        e.parts = null;
    }
    const arm = _simAuto.arm;
    // (Bundles: from the match's host only, to a guest.)
    if (m.t !== 'B' || !arm || arm.role !== 'guest' || peer !== arm.host || !m.m || _simMode !== 'authority') return;
    // (Of this match only, before anything is counted or kept: another
    // match's (a rematch counts its ticks from 0 again) went into the sealed
    // ticks and ran (audit 2026-10-16, 24). A tagged match only: the page's
    // check passes untagged ones, a match without a session.)
    const w = m.m.w;
    if (!w || typeof w !== 'object' || String(w.m || '') !== String(matchStartSessionId || '')) { _simNetOtherMatch++; return; }
    const gen = (m.e | 0) + 1;
    if (peer !== _simNetGenHost) { _simNetGenHost = peer; _simNetGen = 0; _simSealedDropNet(); }
    if (gen < _simNetGen) return;
    // (A new state of the host's (a restore there): its bundles of the one
    // before no longer hold.)
    if (gen !== _simNetGen) { _simNetGen = gen; _simSealedDropNet(); }
    const b = unpackTickBundleFromWire(w);
    if (!b || !validateTickBundle(b) || b.tick < currentTick) return;
    const have = _simSealed.get(b.tick);
    if (!have || (have.gen && have.gen !== gen)) _simSealed.set(b.tick, { actions: b.packets.flatMap(p => Array.isArray(p.actions) ? p.actions : []), flush: !!b.flush, gen, dk: b.dk | 0 || 1 });
    // (One the host's worker sealed: its page did not send it.)
    if (m.m.auto) _simPost({ type: 'netBundle', epoch: _simEpoch, msg: m.m });
}

// ---- match start: the page's lobby and config, then its start snapshot ----
function _simStart(msg) {
    simPresentationStop();
    let g = msg.globals || {};
    _simMode = msg.mode === 'authority' ? 'authority' : 'shadow';
    _simEpoch = msg.epoch || 0;
    // The page's lobby controls: startGame reads the match settings from them.
    for (let [id, c] of Object.entries(msg.controls || {})) {
        let el = _simElement(id);
        if ('checked' in c) { el.type = 'checkbox'; el.checked = c.checked; } else el.value = c.value;
    }
    for (let [name, value] of Object.entries(g.assign || {})) self.eval(name + ' = ' + JSON.stringify(value));
    if (g.editableConfig) applyEditableRuntimeConfigObject(g.editableConfig, { fromTransport: true });
    if (g.startingResources) startingResourcesConfig = normalizeStartingResourcesConfig(g.startingResources);
    // (Where a big match's start goes: sent back with 'started'.)
    const T = {}, t0 = performance.now();
    // A match made here (msg.create: solo, a host): startGame makes the whole
    // world, starting units and buildings too; the page made the same map
    // without them and gets the world from here ('startState', then frames).
    // Otherwise its entities come with the snapshot.
    const create = !!msg.create;
    startGameSkipStarters = !create || !!msg.scene;
    // (A scene: its own terrain, areas and mines, applySoloScene below.)
    startGameSkipMap = !!msg.scene;
    try { startGame(); } finally { startGameSkipStarters = false; startGameSkipMap = false; }
    T.startGame = performance.now() - t0;
    _simStubUi();
    if (msg.scene) applySoloScene(msg.scene);
    // gameStarted, isMultiplayer... as on the page (startGame may reset them).
    for (let [name, value] of Object.entries(g.assign || {})) self.eval(name + ' = ' + JSON.stringify(value));
    let startText = null;
    if (create && msg.startText) {
        // A host: the start text for its guests, and restored here as they
        // restore it, so the match starts identical everywhere (fields a
        // restore rebuilds would otherwise differ on the host).
        const t5 = performance.now();
        startText = snapJson(buildHostAuthoritativeStateSnapshot({ includeConfig: false, includeStaticMapState: true, includeGridTypes: true }));
        T.encodeStart = performance.now() - t5;
    }
    if (!create || startText) {
        const t1 = performance.now();
        const snap = snapParse(create ? startText : msg.snapshotText);
        T.parse = performance.now() - t1;
        const t2 = performance.now();
        applyAuthoritativeStateSnapshot(snap);
        T.apply = performance.now() - t2;
    }
    if (create) {
        // The page's copy: the state without units (they come from frames),
        // with the map's areas and grid types, as the page restored a start.
        const t6 = performance.now();
        const head = buildHostAuthoritativeStateSnapshot({ includeConfig: false, includeStaticMapState: true, includeGridTypes: true, withoutState: true });
        const pageText = JSON.stringify(head).slice(0, -1) + ',"state":' + JSON.stringify(snapEncodeState({ noUnits: true, structRows: true })) + '}';
        T.encodePage = performance.now() - t6;
        _simPost({ type: 'startState', epoch: _simEpoch, pageText, startText, units: units.length });
    }
    // (A host: its areas' text for the joins made now, not at the first join: _simAreasJson.)
    if (create && msg.startText && typeof _simAreasJson === 'function' && Array.isArray(areas)) { const t7 = performance.now(); _simAreasJson(); T.areasText = performance.now() - t7; }
    // The map's first navigation builds, which its first tick makes
    // (navTick) from this same state: made before the match is reported
    // started, not in a first tick of ~1 s right after the start.
    const t4 = performance.now();
    if (typeof _navProfilesInUse === 'function' && !_nav[NAV_PROFILE_GROUND]) for (const p of _navProfilesInUse()) navEnsure(p);
    T.nav = performance.now() - t4;
    // (The slot relayout's tables (sized by the slot capacity) and the slots' zero table: made now, not in the
    // match's first relayout step (~19 ms there, rendered checker-300k).)
    if (typeof simUnitStateRelayoutPrewarm === 'function') simUnitStateRelayoutPrewarm();
    // (A multiplayer match: the gzip workers made now (a host gzips joins and patches, a guest gunzips patches), not
    // at the first one, whose stall their start lengthened.)
    if (typeof isMultiplayer !== 'undefined' && isMultiplayer) for (let i = 0; i < SIM_GZIP_WORKERS; i++) _simGzipWorker(i);
    _simStartTimings = T;
    _simEvReset();
    _simLocalDefeat = '';
    // (The last match's defeated teams went on in this one's frames: in a
    // rematch the host took its guests for spectators and left their
    // commands out of the bundles.)
    _simDefeatedTeams = [];
    _simDeltaLast = { e: [], a: [] };
    if (_simMode !== 'authority') {
        _simPost({ type: 'started', epoch: _simEpoch, tick: currentTick, hash: computeLockstepStateHashFast(currentTick) });
        return;
    }
    simFrameResetAll();
    // The page's world comes from frames: this one before the first tick.
    let transfer = [];
    const t3 = performance.now();
    let world = _simEncodeWorld(transfer);
    T.encodeWorld = performance.now() - t3;
    _simPost({ type: 'started', epoch: _simEpoch, tick: currentTick, hash: computeLockstepStateHashFast(currentTick), world, timings: T }, transfer);
    simPresentationStart();
}

let _simStartTimings = null;
// What each player's energy and star stockpiles gained and paid this tick,
// by source (the logs the HUD's rates are read from are filled here, in the
// simulation: the page gets each tick's sums and keeps logs of its own).
// (Per log, the last entry already sent.)
let _simDeltaLast = { e: [], a: [] };
// (Sums by source, and for A* by unit type then source: maps kept and
// cleared, no key strings made. The sums' order is the order first met.)
const _simDeltaSums = new Map(), _simDeltaByType = new Map();
function _simDeltaEvents() {
    if (typeof energyDeltaEventLogByPlayer === 'undefined' || typeof astarUsageEventLogByPlayer === 'undefined') return;
    _simDeltaLog(false, energyDeltaEventLogByPlayer, _simDeltaLast.e);
    _simDeltaLog(true, astarUsageEventLogByPlayer, _simDeltaLast.a);
}
function _simDeltaLog(astar, logs, last) {
    for (let pid = 0; pid < logs.length; pid++) {
        const b = logs[pid];
        if (!Array.isArray(b) || b.length === 0) continue;
        const stop = last[pid];
        for (let i = b.length - 1; i >= 0 && b[i] !== stop; i--) {
            const ev = b[i];
            if (!ev) continue;
            const d = !astar ? Number(ev.delta) : (Number.isFinite(Number(ev.delta)) ? Number(ev.delta) : -Math.max(0, Number(ev.used) || 0));
            if (!Number.isFinite(d) || d === 0) continue;
            const source = String(ev.source || '');
            let sums = _simDeltaSums;
            if (astar) {
                const type = String(ev.unitType || 'other');
                sums = _simDeltaByType.get(type);
                if (sums === undefined) _simDeltaByType.set(type, sums = new Map());
            }
            sums.set(source, (sums.get(source) || 0) + d);
        }
        // (The page keeps the logs it shows; here they only feed these sums.
        // Emptied once sent, their entries die young instead of living out
        // the log's window: they were a share of every scavenge's survivors.)
        b.length = 0;
        last[pid] = undefined;
        _simDeltaPid = pid;
        if (!astar) _simDeltaFlush(_simDeltaSums, null);
        else _simDeltaByType.forEach(_simDeltaFlush);
    }
}
// (Map callbacks, no closures: the player and unit type in these.)
let _simDeltaPid = 0, _simDeltaType = null;
function _simDeltaFlush(sums, type) {
    if (sums.size === 0) return;
    _simDeltaType = type;
    sums.forEach(_simDeltaEmit);
    sums.clear();
}
function _simDeltaEmit(d, source) {
    if (_simDeltaType === null) _simEv('E', 3, _simDeltaPid, source, d);
    else _simEv('A', 4, _simDeltaPid, _simDeltaType, source, d);
}
// ---- ?simtrace=1: where the slow ticks go ----
// Each tick's time by phase (the functions below, nested ones counted in
// both), the gap since the previous tick's end and how late it started; the
// page keeps them in window.__simTrace (sim_client.js). A phase that is long
// only in the slow ticks is the spike; time in the tick but in none of the
// phases is the rest (collections, the pump).
const SIM_TRACE_FNS = ['processActions', 'runQueuedOrders', 'spatialIndexRebuild', 'navTick', 'navFieldsFlush', 'recalculateUnitEffectiveLevel',
    'updateAllPlayerVisibility', 'towersTick', '_towerAcqKernels', 'projectilesAdvance', 'statusPrepassRun', 'simMoveRun', 'combatScanRun', '_acqCommit', '_acqPost',
    'unitEventsRun', 'unitHitsResolve', 'unitRetirePrepare', 'simUnitStateCollect', 'workerSearchTierStep', 'adjacencyLaneStep', 'gameStatsStep',
    'tickStatusEffects', 'occupancyPrepareMovement', 'trafficAfterMovement', 'simParallelBackgroundWait', 'simPresentTickEnd', 'simPresentTickCollect', 'snapRecordTickHash', '_simPostResult',
    'processGlobalSpawnerQueue', 'healerCandidatesStep', 'spawnerStructuresTick', 'laserBeamsTick', 'projectilesAdvance', 'visCoverHoldEnd',
    // (The worker search tier's parts.)
    '_wsPost', '_wsOrder', '_wsCommit', 'waiTake', '_wswStep', '_wswBuild', '_wsgPrepare', '_ensureHealerDamagedCandidatesCacheCurrent',
    // (The result's parts, the movement's, the events' JavaScript.)
    'simPresentationPublish', 'simFrameEncodeState', 'simFrameDetails', 'simFrameStructureDetails', '_simDeltaEvents', '_simEvTake', 'trafficBeforeMovement',
    'waiRun', 'waiOutEvents', '_unitEvent', 'workerBrainsCollect', 'workerBrainsPrepare', 'pendingPathNoWayEvents', '_unitNoWay', '_unitWaitEnded',
    '_unitMineEvents', '_unitEventSortReserve', '_unitEvSplitRoom', 'flowLooksCommit', '_acqApplyMoves',
    // (The spawner queue's parts.)
    'spawnerProductionPass', '_spawnBirths', '_spawnUpkeep', '_spShiftRun', '_unitRetirePass', '_unitGoneRun', 'simUnitStateDetachGoneMany', 'simUnitStateRelayoutStep', 'pendingPathsTick',
    // (The relayout's parts.)
    '_simRelayoutPlan', '_simRelayoutApply', '_simRelayoutIndex', '_simRelayoutArrays', '_simSlotZeroTable', 'acqTierIndexWait', 'simUnitStateSlabsBind',
    // (The index rebuild's and the worker search post's parts.)
    'tickStartChainSettle', 'spatialCountsDeferEnd', 'simUnitStateReleaseFreed', '_spatialIndexCollect', '_spatialIndexChainDrop', '_spatialIndexRebuildParallel', '_spatialIndexRebuildSerial',
    '_spatialEntryArrays', '_spatialEntryIds', '_unitSlotMapEnsure', '_spatialRadixStages', '_wsgEnsure', '_wsSnapshotReturnSpawners', '_wsCandidates', 'waiTake', 'unitHitsResolve',
    // (The presentation's publish.)
    '_simPresentStructureChanges', 'simPresentationBind',
    // (The hits' parts.)
    '_structHitsApply', '_structHitsRun', '_structHitsAfter', 'structDestroyTiles', '_hitLooksMake', 'simUnitStReserve', 'simUnitStSettle', '_hitStArrays', '_hitArrays', 'projBlastRoom', '_simStGrow',
    // (The result post's parts.)
    'simMinimapMake', '_simPost', '_simMetaStructsRun', '_simMetaClsPrep', '_simMetaStructsRows', '_simStructTableGrow', '_simInfoPackTable', 'simInfoPackStatDirCheck', '_simPresentAngles', '_simPresentTileSlots'];
let _simTraceCur = null, _simTraceRows = [], _simTraceEndAt = 0;
// The occupancy movement's jobs (one a spatial block) in a traced tick: their
// summed time (cpu:89), and those over 2 ms with their blocks' unit counts
// (slow:89, [ms, units]): a dense block or a stalled thread.
function _simTraceOccJobs(cur, n) {
    const T = _simParReg['par.ctrace'], O = typeof _occ !== 'undefined' ? _occ : null;
    if (!T || !O || !O.jobs) return;
    const J = O.jobs, F = O.offsets, at = 8 + J[_simParams[4]];
    let sum = 0;
    for (let c = 0; c < n && c * 2 + 1 < T.length; c++) {
        const d = T[c * 2 + 1]; if (!(d > 0)) continue; sum += d;
        if (d > 2) { const j = J[at + c]; (cur.ph['slow:89'] || (cur.ph['slow:89'] = [])).push([Math.round(d * 10) / 10, F[j + 1] - F[j]]); }
        T[c * 2 + 1] = 0;
    }
    cur.ph['cpu:89'] = (cur.ph['cpu:89'] || 0) + sum;
}
function _simTraceInstall() {
    // (Every parallel kernel run by its id, kp:<id>, and the background waits by lane, w:<lane>.)
    { const pr = simParallelRun; self.simParallelRun = simParallelRun = function (kk) { const cur = _simTraceCur; if (!cur) return pr.apply(this, arguments); const a = performance.now(); try { return pr.apply(this, arguments); } finally { const d = performance.now() - a; if (d >= .2) { const k = 'kp:' + kk; cur.ph[k] = (cur.ph[k] || 0) + d; } if (kk === SIM_KERNEL_MOVE_OCCUPANCY) _simTraceOccJobs(cur, arguments[1]); } }; }
    // (Per chunk start and duration of the traced jobs: sim_parallel.js _simParTraceChunk.)
    if (typeof simHeapArray === 'function') simParallelBind('par.ctrace', simHeapArray(Float64Array, 32768));
    { const bw = simParallelBackgroundWait; self.simParallelBackgroundWait = simParallelBackgroundWait = function (lane = 1) { const cur = _simTraceCur; if (!cur) return bw.apply(this, arguments); const a = performance.now(); try { return bw.apply(this, arguments); } finally { const d = performance.now() - a; if (d >= .2) { const k = 'w:' + lane; cur.ph[k] = (cur.ph[k] || 0) + d; } } }; }
    // (Each name once: a name listed twice was wrapped twice and its time counted twice.)
    for (const name of new Set(SIM_TRACE_FNS)) {
        const f = self[name];
        if (typeof f !== 'function') continue;
        self[name] = function () {
            const cur = _simTraceCur;
            if (!cur) return f.apply(this, arguments);
            const a = performance.now();
            try { return f.apply(this, arguments); } finally { const ph = cur.ph; ph[name] = (ph[name] || 0) + performance.now() - a; }
        };
    }
    const inner = _simTick;
    _simTick = function (msg) {
        const a = performance.now(), cur = _simTraceCur = { tick: msg.tick, dk: msg.dk | 0, at: performance.timeOrigin + a, gap: _simTraceEndAt ? a - _simTraceEndAt : 0, late: Number.isFinite(msg.due) ? Math.max(0, _simNowAbs() - msg.due) : 0, total: 0, ph: {} };
        _simParTrace = cur.ph;
        // (A user-timing mark a step: in a Chrome trace (blink.user_timing) on the
        // same clock as V8's GC events, so a slow step's collector work is found.)
        try { const m = 'simstep ' + msg.tick; performance.mark(m); performance.clearMarks(m); } catch { }
        try { return inner.apply(this, arguments); } finally {
            const b = performance.now();
            cur.total = b - a; _simTraceCur = null; _simParTrace = null; _simTraceEndAt = b;
            _simTraceRows.push(cur);
            if (_simTraceRows.length >= 40) { _simPost({ type: 'trace', rows: _simTraceRows }); _simTraceRows = []; }
        }
    };
}

// ---- one tick: the same work runOneTick does, with the page's commands ----
function _simTick(msg) {
    let t0 = performance.now();
    if (msg.tick !== currentTick) {
        // (One ahead of the worker can never run: the page counts the worker lost and gets the match again.
        // One behind is a repeat, dropped.)
        _simPost({ type: 'error', where: 'tick', message: `tick ${msg.tick} arrived at ${currentTick}`, ahead: msg.tick > currentTick, epoch: _simEpoch });
        return;
    }
    // (How late it starts against its deadline.)
    let lateMs = Number.isFinite(msg.due) ? Math.max(0, _simNowAbs() - msg.due) : 0;
    // (The tick clock, for ticks the worker runs by itself: _simAutoStep.)
    _simAuto.dueTick = msg.tick; _simAuto.due = Number.isFinite(msg.due) ? msg.due : _simNowAbs(); _simAuto.teams = msg.teams;
    _simSealed.delete(msg.tick);
    pathfindBudget = 0;
    // (The step's base ticks, as sealed.)
    simDk = Math.max(1, Math.min(SIM_DK_MAX, msg.dk | 0 || 1));
    // (Every step up to the tick count's advance reports its failure as the tick's and goes on: a throw
    // before currentTick++ left the worker a tick behind the page, every later tick refused, the match
    // stopped with the page and its network alive. The failure's repair: resyncNoteTickFailed.)
    // A resync tick: every peer starts it without history caches.
    try { if (msg.flush) snapFlushHistoryCaches(); } catch (err) { _simError('gameTick', err, msg.tick); }
    // (The presentation reader keeps off the state while it changes; the last tick's presentation chain taken.)
    try {
        if (typeof simPresentTickCollect === 'function') simPresentTickCollect();
        if (typeof simPresentTickBegin === 'function') simPresentTickBegin();
    } catch (err) { _simError('presentation', err); }
    let teams = Array.isArray(msg.teams) && msg.teams.length ? msg.teams : [0];
    let firstTeam = currentTick % teams.length;
    let actions = Array.isArray(msg.actions) ? msg.actions : [];
    for (let k = 0; k < teams.length && actions.length > 0; k++) {
        let teamId = teams[(firstTeam + k) % teams.length];
        let acts = actions.filter(a => (a?.teamId ?? 0) === teamId);
        if (acts.length > 0) {
            try { processActions(acts, teamId); } catch (err) { _simError('actions', err, msg.tick); }
        }
    }
    try { gameTick(); } catch (err) { _simError('gameTick', err, msg.tick); }
    try { if (typeof simPresentTickEnd === 'function') simPresentTickEnd(); } catch (err) { _simError('presentation', err); }
    let tick = currentTick;
    currentTick++;
    let simMs = performance.now() - t0;
    _simCtlPublish(tick);
    _simTickLateMs = lateMs;
    if (_simMode !== 'authority') {
        _simPost({ type: 'ticked', tick, hash: computeLockstepStateHashFast(tick), ms: simMs });
        if (typeof simPresentTickSoon === 'function') simPresentTickSoon();
        return;
    }
    // The rolling state hash, as every peer records it after a tick.
    // (The presentation's marks and snapshot run on the helpers meanwhile: published once done, between the ticks,
    // simPresentTickSoon; taken at the next tick's start or message at the latest.)
    // Every tick that ran ends in exactly one result (audit row 81, 2026-11-20): a throw while publishing it (the
    // world's encode, the events, the sight grid, the clone) left the page counting the tick in flight for good,
    // and a guest's patch, gated on no ticks in flight, never applied. The failure goes out as the tick's, with a
    // bare result (its hash when made); the next frame is whole (the page's copy missed this tick's changes).
    let hash = null, posted = false;
    try {
        // (The match's last tick is hashed too: its end's state is compared, utils_networking.js guestReviewMatchResult.)
        hash = msg.hash && (snapHashDue(tick) || gameOver) ? snapRecordTickHash(tick) : null;
        let report = typeof simTickReportHook === 'function' ? simTickReportHook(tick) : null;
        _simPostResult(tick, hash, simReportLockstepHashes ? [computeLockstepStateHashFast(tick)] : null, simMs, report);
        posted = true;
    } catch (err) {
        _simError('publish', err, tick);
    } finally {
        if (!posted) _simPostBareResult(tick, hash, simMs);
        if (typeof simPresentTickSoon === 'function') simPresentTickSoon();
    }
}
// (A tick's result whose publication failed: no world, no events; the frames start over.)
function _simPostBareResult(tick, hash, simMs) {
    try { _simEvPosted(); } catch { }
    try { simFrameResetAll(); } catch { }
    _simPost({ type: 'ticked', epoch: _simEpoch, tick, world: null, presentation: !!_simPresentation, hash, lockHashes: null, events: null,
        sight: null, simMs, encodeMs: 0, report: null, minimap: null, lateMs: _simTickLateMs, doneAt: _simNowAbs(), bare: true });
}

// (The last tick's lateness against its deadline, reported with it.)
let _simTickLateMs = 0;
// Tests: each tick's lockstep hash goes out too, and what the hook reports.
let simReportLockstepHashes = false;
let simTickReportHook = null;

// Everything the page shows of the world, as of now: the tables (units,
// structures, projectiles; their buffers go in `transfer`), the state and
// details of the entities the page watches.
function simFrameResetAll() {
    simFrameReset();
    _simStructSlots.reset();
    simProjPresReset();
    simFrameResetState();
}
function _simEncodeWorld(transfer) {
    let w = {};
    try { w.units = simFrameEncode(); if (!SIM_PAR_SHARED) transfer.push(w.units.buf); } catch (err) { _simError('frame', err); }
    try { w.structures = simFrameEncodeStructures(); transfer.push(w.structures.buf); } catch (err) { _simError('structures', err); }
    try { w.projectiles = simFrameEncodeProjectiles(); transfer.push(w.projectiles.buf); } catch (err) { _simError('projectiles', err); }
    try { w.state = simFrameEncodeState(); } catch (err) { _simError('state', err); }
    try { w.details = simFrameDetails(); w.structureDetails = simFrameStructureDetails(); } catch (err) { _simError('details', err); }
    // Codes the tables introduced (after all of them).
    let S = _simFrameStrings;
    if (S.sent < S.list.length) { w.strings = [S.sent, S.list.slice(S.sent)]; S.sent = S.list.length; }
    return w;
}

// Shared sight grids sent to the page, by id.
const _simSightIds = new WeakMap();
let _simSightSeq = 0;
// The tick's result: the world frame, the hash, side effects and the local
// player's sight.
function _simPostResult(tick, hash, lock, simMs, report = null) {
    let t1 = performance.now();
    let transfer = [];
    let world;
    if (_simPresentation) {
        // No unit/structure scans, animation, signatures, or buffer waits in
        // the authority tick. The independent reader samples shared columns.
        simPresentationPublish(tick);
        world = {state:simFrameEncodeState(false), details:simFrameDetails(), structureDetails:simFrameStructureDetails()};
    } else world = _simEncodeWorld(transfer);
    _simDeltaEvents();
    let events = _simEvTake(transfer);
    // The local player's raw visibility grid (computed here anyway): the
    // page uses it instead of computing its own. (A pooled buffer.)
    let sight = null, sightId = 0;
    try {
        // The grid this tick computed (asking for it now would compute the
        // next tick's: the clock has moved on).
        let rows = visibilityGridRawByPlayerCache.get(localPlayerId) || getRawVisibilityGridForPlayer(localPlayerId), n = GRID_W * GRID_H;
        if (_simPresentation && rows._flat && rows._flat.buffer instanceof SharedArrayBuffer) {
            // A read-only presentation binding: no million-cell allocation or
            // copy each tick. The renderer tolerates visibility advancing.
            sight=rows._flat;
            // (Its id: the page keeps its rows of the same shared grid.)
            sightId = _simSightIds.get(sight) || 0;
            if (!sightId) _simSightIds.set(sight, sightId = ++_simSightSeq);
        } else {
            let buf = _simFrameAcquireExact(n * 4);
            sight = new Float32Array(buf, 0, n);
            for (let y = 0; y < GRID_H; y++) if (rows[y]) sight.set(rows[y], y * GRID_W);
            transfer.push(buf);
        }
    } catch (err) { sight = null; _simError('sight', err); }
    // (The minimap's units, every few ticks: sim_presentation.js simMinimapMake.)
    let minimap = null;
    if (_simPresentation && typeof simMinimapMake === 'function') { try { minimap = simMinimapMake(tick); } catch (err) { _simError('minimap', err); } }
    _simPost({ type: 'ticked', epoch: _simEpoch, tick, world, presentation:!!_simPresentation, hash, lockHashes: lock, events, sight, sightId, sightPlayer: localPlayerId, simMs, encodeMs: performance.now() - t1, report, minimap,
        lateMs: _simTickLateMs, doneAt: _simNowAbs() }, transfer);
    _simEvPosted();
}

// ---- requests the page's network code needs in tick order ----
function _simRequest(msg) {
    let result = null;
    try { result = _simRequestRun(msg); } catch (err) {
        // (A request that throws still answers: its promise on the page
        // waited for good (a malformed patch held the page's ticks), and the
        // silence looked like a lost worker. A restore that failed left no
        // state to go on from: the page gets the match again.)
        const message = String(err && err.message || err);
        if (msg.op === 'applySnapshot') _simPost({ type: 'restoreFailed', epoch: msg.args && msg.args.epoch, message });
        if (msg.id) _simPost({ type: 'reply', id: msg.id, error: message });
        _simError('request ' + msg.op, err);
        return;
    }
    // (A request that answers later (a promise): its reply then, its bytes handed over, not copied.)
    if (result && typeof result.then === 'function') {
        result.then(r => { if (msg.id) _simPost({ type: 'reply', id: msg.id, result: r }, r && r.z ? (Array.isArray(r.z) ? r.z : [r.z]).map(x => x.buffer) : []); },
            err => { if (msg.id) _simPost({ type: 'reply', id: msg.id, error: String(err && err.message || err) }); _simError('request ' + msg.op, err); });
        return;
    }
    if (msg.id) _simPost({ type: 'reply', id: msg.id, result });
}
// A join's whole snapshot, the page's part (head: built withoutState) and
// the state, as text, gzipped here: the page gets only its bytes. (The page
// took the state's text over (a copy of tens of MB), joined it to its part
// (another) and made its UTF-8 bytes for the gzip on its main thread: ~0.45 s
// twice at 100k units, every player's frames and ticks held meanwhile.) The
// state is taken now; the gzip runs on while the ticks go on. Without
// CompressionStream, the text.
// The areas' JSON text as utils_networking.js buildHostAuthoritativeStateSnapshot's includeStaticMapState makes
// them (each area, its cells as tile numbers, no neighbours). Each area's text kept from one join to the next (by its
// cells, the same size, and its two values that change in play: active, multiplierLevel): a map's areas keep their
// tiles. Made once at a host's match start (sim_worker.js 'create'); a join then pays for the areas that changed.
// (31704 areas of a 1M-tile map: 0.33 s as {x, y} objects, 0.18 s made now, ~10 ms kept.)
let _simAreaText = [];
const _SIM_AREA_CELLS_MARK = '\u0000cells';
function _simAreasJson() {
    const n = areas.length, out = new Array(n);
    if (_simAreaText.length !== n) _simAreaText = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
        const a = areas[i], cells = a && a.cells;
        if (!cells || typeof cells !== 'object') { out[i] = JSON.stringify(a ? { ...a, neighborAreaIds: undefined } : a); continue; }
        const len = cells.length !== undefined ? cells.length : cells.size, held = _simAreaText[i];
        if (held !== null && held.a === a && held.cells === cells && held.n === len && held.on === a.active && held.lv === a.multiplierLevel) { out[i] = held.t; continue; }
        const ct = held !== null && held.cells === cells && held.n === len ? held.ct : '[' + (ArrayBuffer.isView(cells) ? Array.prototype.join.call(cells, ',') : Array.from(cells).join(',')) + ']';
        const t = JSON.stringify({ ...a, cells: _SIM_AREA_CELLS_MARK, neighborAreaIds: undefined }).replace(JSON.stringify(_SIM_AREA_CELLS_MARK), ct);
        _simAreaText[i] = { a, cells, n: len, on: a.active, lv: a.multiplierLevel, ct, t };
        out[i] = t;
    }
    return '[' + out.join(',') + ']';
}
function _simJoinPayload(head, withAreas = false) {
    const snapshot = head && typeof head === 'object' ? head : {};
    snapshot.gameTime = gameTime;
    delete snapshot.state;
    // (The state's blocks go to the gzip as their bytes (snapJsonParts): no text of them made here.)
    if (withAreas) delete snapshot.areas;
    const enc = snapEncodeState(), h = JSON.stringify(snapshot), pre = h.slice(0, -1) + (h.length > 2 ? ',' : '') + (withAreas ? '"areas":' + _simAreasJson() + ',' : '') + '"state":';
    const text = () => pre + snapJson(enc) + '}';
    if (typeof CompressionStream !== 'function' || typeof Blob !== 'function' || typeof Response !== 'function') { const t = text(); return { gameTime, bytes: t.length, json: t }; }
    const J = snapJsonParts(enc), out = { gameTime, bytes: pre.length + J.bytes + 1 };
    return _simGzip([pre, ...J.parts, '}']).then(r => r.z ? { ...out, z: r.z } : { ...out, json: r.json });
}
// (A payload is gzipped as pieces of about this many bytes or more, each on its own gzip worker, at most
// SIM_GZIP_WORKERS at once: { z: [pieces] } then (a single piece stays { z: bytes }); netDecodeSnapshotPayload and
// _simInflate gunzip them the same way. One gzip worker took ~490 ms for a 100k-unit full patch in Edge.)
let SIM_GZIP_PIECE_MIN = 2 << 20;
let SIM_GZIP_WORKERS = Math.max(1, Math.min(4, Math.floor(((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) / 4)));
const _simGzipWs = [];
let _simGzipSeq = 0;
const _simGzipWait = new Map();
function _simGzipRun(parts) {
    return new Response(new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer().then(buf => ({ z: new Uint8Array(buf) }), err => {
        let t = '';
        const d = new TextDecoder();
        for (const p of parts) t += typeof p === 'string' ? p : d.decode(p);
        return { json: t, error: String(err && err.message || err) };
    });
}
// A gzipped payload's text ({ text } or { error }).
function _simGunzipRun(z) {
    return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(text => ({ text }), err => ({ error: String(err && err.message || err) }));
}
// Gzip worker i (made at its first use; a blob script, no file to serve): { parts } gzipped, or { unz } gunzipped.
// null without workers (the Node harness): the work runs here then.
function _simGzipWorker(i) {
    if (typeof Worker !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
    if (!_simGzipWs[i]) {
        const src = 'self.onmessage = e => { const run = ' + _simGzipRun.toString() + ', unrun = ' + _simGunzipRun.toString() + ';'
            + ' if (e.data.unz) unrun(e.data.unz).then(r => self.postMessage({ id: e.data.id, ...r }));'
            + ' else run(e.data.parts).then(r => self.postMessage({ id: e.data.id, ...r }, r.z ? [r.z.buffer] : [])); };';
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        let W;
        try { W = new Worker(url); } catch (err) { URL.revokeObjectURL(url); return null; }
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        W._ids = new Set();
        W.onmessage = e => { W._ids.delete(e.data.id); const p = _simGzipWait.get(e.data.id); if (p) { _simGzipWait.delete(e.data.id); p(e.data); } };
        W.onerror = e => { e.preventDefault && e.preventDefault(); if (_simGzipWs[i] === W) _simGzipWs[i] = null; try { W.terminate(); } catch { } for (const id of W._ids) { const p = _simGzipWait.get(id); _simGzipWait.delete(id); if (p) p(null); } W._ids.clear(); };
        _simGzipWs[i] = W;
    }
    return _simGzipWs[i];
}
// One job on gzip worker i: its result, null when the worker failed. The byte arrays are moved there (a part
// that is a view of a larger buffer is copied first).
function _simGzipJob(i, msg, arrays) {
    const W = _simGzipWorker(i);
    if (!W) return msg.unz ? _simGunzipRun(msg.unz) : _simGzipRun(msg.parts);
    const id = msg.id = ++_simGzipSeq, transfer = [];
    for (const p of arrays) if (p.buffer && transfer.indexOf(p.buffer) < 0) transfer.push(p.buffer);
    W._ids.add(id);
    return new Promise(resolve => { _simGzipWait.set(id, resolve); W.postMessage(msg, transfer); });
}
const _simOwnBytes = p => p.byteOffset === 0 && p.byteLength === p.buffer.byteLength && !(typeof SharedArrayBuffer !== 'undefined' && p.buffer instanceof SharedArrayBuffer) ? p : p.slice();
// Text parts (strings, unshared byte arrays of UTF-8 text) gzipped on the gzip workers: { z } (bytes, or pieces in
// order) or, when a gzip failed, the joined text { json }. Strings and byte arrays are cut between characters.
// (CompressionStream runs on the thread that reads it: on this one, a 100k-unit join's gzip held the ticks
// ~385 ms in Edge, 2026-12-04.)
function _simGzip(parts) {
    let total = 0;
    for (const p of parts) total += typeof p === 'string' ? p.length : p.byteLength;
    const n = Math.max(1, Math.min(SIM_GZIP_WORKERS, Math.floor(total / SIM_GZIP_PIECE_MIN)));
    const per = Math.ceil(total / n), groups = [[]];
    let size = 0;
    for (let p of parts) {
        if (typeof p === 'string') {
            // (Cut between characters: never inside a surrogate pair.)
            while (groups.length < n && size + p.length > per) {
                let cut = Math.max(0, per - size);
                if (cut > 0 && cut < p.length) { const c = p.charCodeAt(cut - 1); if (c >= 0xd800 && c <= 0xdbff) cut--; }
                if (cut > 0) groups[groups.length - 1].push(p.slice(0, cut));
                p = p.slice(cut);
                groups.push([]); size = 0;
            }
            groups[groups.length - 1].push(p); size += p.length;
        } else {
            while (groups.length < n && size + p.byteLength > per) {
                let cut = Math.max(0, per - size);
                while (cut > 0 && cut < p.byteLength && (p[cut] & 0xc0) === 0x80) cut--;
                if (cut > 0) groups[groups.length - 1].push(p.subarray(0, cut));
                p = p.subarray(cut);
                groups.push([]); size = 0;
            }
            groups[groups.length - 1].push(p); size += p.byteLength;
        }
        if (groups.length < n && size >= per) { groups.push([]); size = 0; }
    }
    if (groups[groups.length - 1].length === 0) groups.pop();
    const jobs = groups.map((g, i) => {
        const own = g.map(p => typeof p === 'string' ? p : _simOwnBytes(p));
        return _simGzipJob(i, { parts: own }, own.filter(p => typeof p !== 'string'));
    });
    return Promise.all(jobs).then(rs => {
        if (rs.some(r => !r)) throw new Error('the gzip worker failed');
        if (rs.every(r => r.z)) return { z: rs.length === 1 ? rs[0].z : rs.map(r => r.z) };
        // (A gzip that failed: its text came back; the others' made text again.)
        return Promise.all(rs.map((r, i) => r.z ? _simGunzipRun(r.z).then(x => x.text) : r.json)).then(t => ({ json: t.join('') }));
    });
}
// A payload's gzipped bytes (one array, or pieces in order) as text, the pieces on the gzip workers at once:
// { text } or { error }.
function _simGunzip(z) {
    const pieces = Array.isArray(z) ? z : [z];
    return Promise.all(pieces.map((p, i) => { const b = _simOwnBytes(p instanceof Uint8Array ? p : new Uint8Array(p)); return _simGzipJob(i % SIM_GZIP_WORKERS, { unz: b }, [b]); })).then(rs => {
        if (rs.some(r => !r)) return { error: 'the gzip worker failed' };
        const bad = rs.find(r => r.text === undefined);
        return bad ? { error: bad.error || 'gunzip failed' } : { text: rs.length === 1 ? rs[0].text : rs.map(r => r.text).join('') };
    });
}
// A guest's gzipped patches as text, by the page's key (taken by applyPatch; at most a few kept: one superseded
// before it applied is dropped when newer ones come). The page's main thread neither gunzips a patch nor holds its
// text, nor clones it over.
const _simInflated = new Map();
function _simInflate(msg) {
    const reply = r => _simPost({ type: 'reply', id: msg.id, result: r.text !== undefined ? { key: msg.key, chars: r.text.length } : null, error: r.text === undefined ? (r.error || 'gunzip failed') : undefined });
    if (typeof DecompressionStream !== 'function' || typeof Blob !== 'function' || typeof Response !== 'function') { reply({ error: 'no DecompressionStream' }); return; }
    _simGunzip(msg.z).then(r => {
        if (r && r.text !== undefined) { _simInflated.set(msg.key, r.text); while (_simInflated.size > 4) _simInflated.delete(_simInflated.keys().next().value); }
        reply(r || { error: 'the gzip worker failed' });
    });
}
function _simRequestRun(msg) {
    let result = null;
    switch (msg.op) {
        // Runs in the tick stream, after all ticks dispatched before the click.
        // Both the clock and the entities must come from this same world.
        case 'soloSnapshot':
            result = buildSoloGameSnapshotParts(msg.args);
            break;
        // Host: a resync patch as the payload to send ({ json } below the gzip's minimum, { z } gzipped on the gzip
        // worker otherwise; bytes: its text's length): no text of it on the page, no gzip on either thread
        // (_simJoinPayload's reasons).
        case 'encodePatchPayload': {
            const enc = snapEncodeState(msg.args && msg.args.buckets ? { buckets: msg.args.buckets } : null);
            const min = typeof NET_SNAPSHOT_COMPRESS_MIN_BYTES === 'number' ? NET_SNAPSHOT_COMPRESS_MIN_BYTES : 48 * 1024;
            const J = snapJsonParts(enc);
            if (J.bytes < min || typeof CompressionStream !== 'function' || typeof Blob !== 'function' || typeof Response !== 'function') { const t = snapJson(enc); result = { json: t, bytes: t.length }; break; }
            result = _simGzip(J.parts).then(r => r.z ? { z: r.z, bytes: J.bytes } : { json: r.json, bytes: J.bytes });
            break;
        }
        // The whole state (joins, reloads, rematch...) as JSON text, for the
        // page to wrap (it cloned the state over as objects and stringified
        // it on its main thread).
        case 'encodeStateText':
            result = { text: snapJson(snapEncodeState()), gameTime };
            break;
        // A join's snapshot, gzipped here (_simJoinPayload).
        case 'encodeJoinPayload':
            result = _simJoinPayload(msg.args && msg.args.head, !!(msg.args && msg.args.areas));
            break;
        // Guest: a resync patch before the next tick. (The page sees its
        // effects in the next frame and records.)
        case 'applyPatch': {
            const presenting=!!_simPresentation;
            if(presenting) simPresentationStop();
            // (The result: whether the decoder took it; null when it refused
            // it (another format or rules): nothing changed then. One that
            // throws answers with its error: _simRequest.)
            try {
                // (A gzipped one by its key: _simInflate.)
                let text = msg.args.text;
                if (typeof text !== 'string') { text = _simInflated.get(msg.args.key); _simInflated.delete(msg.args.key); }
                if (typeof text !== 'string') throw new Error('the patch was not inflated');
                result = !!snapDecodeState(snapParse(text), { collectChanges: !msg.args.full });
                if (result) reviewLocalDefeat();
                visibilityCacheTick = -1;
                updateVisibility(localPlayerId);
            } finally { if(presenting) simPresentationStart(); }
            break;
        }
        // A whole-state restore; results before it belong to the old epoch.
        case 'applySnapshot': {
            simPresentationStop();
            let snap = msg.args.snapshot || snapParse(msg.args.text);
            if (msg.args.globals) for (let [name, value] of Object.entries(msg.args.globals)) self.eval(name + ' = ' + JSON.stringify(value));
            if (!applyAuthoritativeStateSnapshot(snap)) throw new Error('the snapshot was refused (another format or rules)');
            _simEpoch = msg.args.epoch;
            _simEvReset();
            _simLocalDefeat = '';
            _simDefeatedTeams = [];
            reviewLocalDefeat();
            // The page's world comes whole with the next frame.
            simFrameResetAll();
            simPresentationStart();
            // The page's clock waits for this epoch's world (simClientWorldReady):
            // without it a match stopped for good after a mid-match restore.
            _simPost({ type: 'started', epoch: _simEpoch, tick: currentTick });
            break;
        }
        case 'setGlobals':
            for (let [name, value] of Object.entries(msg.args.assign || {})) self.eval(name + ' = ' + JSON.stringify(value));
            break;
        // Tests: scripted setup at this point of the tick stream.
        case 'eval':
            self.eval(msg.args.code);
            break;
        // Diagnostics (window.simClientRequest('debugEval', { expr })).
        case 'debugEval':
            result = JSON.stringify(self.eval(msg.args.expr));
            break;
        case 'lockstepHash':
            result = computeLockstepStateHashFast(msg.args.tick);
            break;
    }
    return result;
}
