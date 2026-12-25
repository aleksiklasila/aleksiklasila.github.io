(function () {
    // A remembered structure in the columns (Team + history; renderer.js
    // STRUCT_FRAME_GHOST): not 65536, a live structure's research task
    // (SIM_SF_RESEARCH_TASK). A unit's is 65536 (SIM_UF_GHOST).
    const STRUCT_GHOST_FLAG = 4194304;
    const COLUMN_BAKE_WORKER_URL = typeof document !== 'undefined' && document.currentScript?.src
        ? new URL('renderer3d-lod-worker.js?v=20261213-ln',document.currentScript.src).href : null;
    // (Bake workers at once: each has its own offscreen WebGL context.)
    const COLUMN_BAKE_WORKERS = Math.max(1, Math.min(6, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) >> 1));
    // (noWait: its status not asked now, which waits for the compile: the program's link reports it.)
    function createShader(gl, type, source, noWait = false) {
        let shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (noWait) return shader;
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            let message = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
            gl.deleteShader(shader);
            throw new Error(message);
        }
        return shader;
    }

    // A unit's claim depth (drawUnitClaims): by its slot (the vertex), the
    // later slot nearer, as the sprites' own draw order puts it on top; steps
    // of 2^-23, exact in a 24-bit depth buffer (8M slots).
    // (CSS pixels of a structure's footprint from which it is a middle model:
    // STRUCT_MID_GLSL; Defence3Renderer3D.midModelPx overrides.)
    const STRUCT_MID_PX = 6;
    const CLAIM_HASH_GLSL = `float claimDepth(int slot) {
                        return 1. - float(slot + 1) / 8388608.;
                    }
                    ivec2 claimCell(vec4 clip, ivec2 cells) {
                        return ivec2(floor((clip.xy / clip.w * .5 + .5) * vec2(cells)));
                    }`;
    // A structure drawn as its middle model rather than its sprite: as big
    // on the screen as uSelMidPx (its tile's footprint, CSS pixels) or more,
    // one threshold for all: the change is one contour of depth across the
    // view. (Each structure's own threshold, spread over +/-20% by a hash of
    // its tile, made a field of equal buildings (mines) a speckle of models
    // and pictures through that band of depth.) On the screen (the detail
    // split's margins). Evaluated per frame in both vertex shaders, the
    // models' and the sprites': every structure is exactly one of the two,
    // at once as the camera moves (the page's selection was held to the
    // next tick: things crossed the line late and popped), and nothing is
    // done per structure on the page. uSelVP is the camera's (the shadow
    // map draws the same models with its own).
    // (Structures' middle models are drawn by chunks of this many tiles square.)
    const STRUCT_CHUNK = 32;
    // The structure groups' kernel (wasm/src/sgr.rs k_struct_groups, k_struct_same): the simulation's module on the
    // page, over its memory, with a stack and a block of its own (sim_presentation.js simStructGroupsPayload), asked
    // at match start (renderer3dStructKernelMatchStarted). Until it answers the structures' middle models are off: the
    // detail split's models and the sprites draw them (as with gpuStructModels false). (In JavaScript a regroup over
    // 53k structure slots was 3-7 ms compiled, 20-69 ms cold or deoptimized: the first 3D view, a build in 3D.)
    // state: 0 not asked, 1 asked, 2 ready, -1 none (no worker, the memory64 build, a limit).
    const SGK_KEYS = 6 * 4096, SGK_GROUPS = 8192, SGK_COLS = ['kind', 'type', 'utype', 'owner', 'gx', 'gy'];
    const _sgk = { state: 0, x: null, args: 0, V: null, cap: 0, cells: 0, cur: 0, askedAt: 0, minCap: 0 };
    // The block's arrays (byte offsets, 16-aligned): two sets of the columns (the last regroup's and the next frame's),
    // the key table, the outputs, the scratch. Linear in cap (structure slots) and cells (chunks of the map).
    function structKernelLayout(cap, cells) {
        const at = {}; let o = 0;
        const put = (name, bytes) => { at[name] = o; o += Math.ceil(bytes / 16) * 16; };
        for (const set of [0, 1]) for (const c of SGK_COLS) put(c + set, cap * 2);
        put('keyGroup', SGK_KEYS * 4); put('sink', SGK_GROUPS); put('elig', cap);
        for (const k of ['gn', 'gown', 'rcount', 'gfill', 'glast']) put(k, SGK_GROUPS * 4);
        put('goff', (SGK_GROUPS + 1) * 4); put('roff', (SGK_GROUPS + 1) * 4);
        put('slots', 2 * cap * 4); put('runs', 6 * cap * 4); put('cx', cells * 4); put('cz', cells * 4);
        put('occK', cap * 4); put('occS', cap * 4); put('out', 16); put('same', 16);
        put('chunkOf', cells * 4); put('slotChunk', cap * 4); put('order', cap * 4); put('cc', (cells + 2) * 4);
        return { bytes: o, at };
    }
    function _sgkCells() {
        const W = typeof GRID_W !== 'undefined' ? GRID_W : 4096, H = typeof GRID_H !== 'undefined' ? GRID_H : 4096;
        return Math.ceil(W / STRUCT_CHUNK) * Math.ceil(H / STRUCT_CHUNK);
    }
    // (What the simulation sizes the block by: bytes = perSlot * cap + fixed, its cap the match's structure rows.)
    function _sgkAsk(minCap) {
        const cells = _sgkCells(), a = structKernelLayout(0, cells).bytes, b = structKernelLayout(1024, cells).bytes;
        _sgk.minCap = Math.max(_sgk.minCap, minCap | 0);
        const ok = typeof simClientStructGroupsAsk === 'function' && simClientStructGroupsAsk({ perSlot: Math.ceil((b - a) / 1024) + 1, fixed: a + 4096, cells, minCap: _sgk.minCap });
        if (!ok) { _sgk.state = -1; return; }
        _sgk.state = 1; _sgk.askedAt = typeof performance !== 'undefined' ? performance.now() : 0;
    }
    // An instance and its views. (Tests: their own memory and block.)
    function structKernelInstall(instance, memory, w, base, cap, cells) {
        const x = instance.exports;
        if (typeof x.k_struct_groups !== 'function' || typeof x.k_struct_same !== 'function') throw new Error('k_struct_groups: not in this build');
        x.__stack_pointer.value = w.stackTop;
        const L = structKernelLayout(cap, cells), buf = memory.buffer, V = { at: {} };
        for (const k in L.at) V.at[k] = base + L.at[k];
        for (const set of [0, 1]) for (const c of SGK_COLS) V[c + set] = new Int16Array(buf, V.at[c + set], cap);
        V.keyGroup = new Int32Array(buf, V.at.keyGroup, SGK_KEYS); V.sink = new Uint8Array(buf, V.at.sink, SGK_GROUPS); V.elig = new Uint8Array(buf, V.at.elig, cap);
        for (const k of ['gn', 'gown', 'rcount']) V[k] = new Int32Array(buf, V.at[k], SGK_GROUPS);
        V.goff = new Int32Array(buf, V.at.goff, SGK_GROUPS + 1); V.roff = new Int32Array(buf, V.at.roff, SGK_GROUPS + 1);
        V.slots = new Float32Array(buf, V.at.slots, 2 * cap); V.runs = new Int32Array(buf, V.at.runs, 6 * cap);
        V.cx = new Float32Array(buf, V.at.cx, cells); V.cz = new Float32Array(buf, V.at.cz, cells);
        V.occK = new Int32Array(buf, V.at.occK, cap); V.occS = new Int32Array(buf, V.at.occS, cap);
        V.out = new Int32Array(buf, V.at.out, 4); V.same = new Int32Array(buf, V.at.same, 4);
        V.I = new Int32Array(buf, w.args, 1024); V.P = new Float64Array(buf, w.args + 4096, 512);
        // (epoch: groups made before this instance are not compared with its columns, _cmStructGpu.)
        Object.assign(_sgk, { state: 2, x, args: w.args, V, cap, cells, cur: 0, minCap: Math.max(_sgk.minCap, cap), epoch: (_sgk.epoch | 0) + 1 });
    }
    // The simulation's answer (sim_client.js): instantiated off the frame (a compiled module: no compile here).
    function renderer3dStructKernelOn(pack) {
        if (!pack || !pack.wasm || pack.wasm.w64 || !(pack.cap > 0)) { _sgk.state = -1; return; }
        const w = pack.wasm, cells = _sgkCells();
        if (structKernelLayout(pack.cap, cells).bytes > pack.bytes) { _sgk.state = -1; console.warn('[renderer3d] structure groups: block too small'); return; }
        WebAssembly.instantiate(w.module, { env: { memory: w.memory } }).then(inst => {
            try { structKernelInstall(inst, w.memory, w, pack.base, pack.cap, cells); } catch (err) { _sgk.state = -1; console.warn('[renderer3d] structure groups:', err && err.message || err); }
        }, err => { _sgk.state = -1; console.warn('[renderer3d] structure groups:', err && err.message || err); });
    }
    // A new match (sim_client.js): asked again, for its structure rows and its memory (the simulation keeps the block
    // when it is big enough; a new worker's memory replaces the old one's).
    function renderer3dStructKernelMatchStarted() { _sgk.minCap = 0; _sgkAsk(0); }
    // (renderer.js _maybePrewarm3DView waits for it, up to 10 s: asked here if it was not.)
    function renderer3dStructKernelBusy() { if (_sgk.state === 0) _sgkAsk(0); return _sgk.state === 1 && (typeof performance === 'undefined' || performance.now() - _sgk.askedAt < 10000); }
    globalThis.structKernelLayout = structKernelLayout; globalThis.structKernelInstall = structKernelInstall;
    globalThis.renderer3dStructKernelOn = renderer3dStructKernelOn; globalThis.renderer3dStructKernelMatchStarted = renderer3dStructKernelMatchStarted;
    globalThis.renderer3dStructKernelBusy = renderer3dStructKernelBusy;
    const STRUCT_MID_GLSL = `uniform mat4 uSelVP;
                    uniform vec4 uSelView;
                    uniform float uSelMidPx;
                    uniform vec2 uSelCss;
                    // (One expression, no abs(): ANGLE's D3D11 compiler failed on
                    // this with early returns and abs ("Abs modifier not allowed")
                    // and its unoptimized retry drew no sprites at all.)
                    // (heightRatio: the model's height over its footprint, as baked
                    // (the catalog's shape rows): its size on the screen is the
                    // larger of its footprint and its height there, so a tall tower,
                    // whose picture blended from captures is the least like it, is
                    // a model for longer.)
                    bool structMid(vec2 p, int kind, float edgeHeight, float heightRatio) {
                        vec4 c = uSelVP * vec4(p.x, .02, p.y, 1.);
                        vec4 top = uSelVP * vec4(p.x, .02 + .94 * heightRatio, p.y, 1.);
                        float w = max(c.w, 1e-6);
                        vec3 n = c.xyz / w;
                        float scale = uSelView.x / w, margin = scale * 2. / uSelView.w;
                        vec2 a = max(n.xy, -n.xy);
                        vec2 rise = (top.xy / max(top.w, 1e-6) - n.xy) * uSelCss * .5;
                        float extent = max(.94 * scale, length(rise));
                        float need = uSelMidPx;
                        return uSelMidPx > 0. && c.w > 0. && top.w > 0. && n.z >= -1. && n.z <= 1. && a.x <= uSelView.y + margin
                            && a.y <= uSelView.z + margin * max(1., edgeHeight) && extent >= need;
                    }`;
    // (feedback: the vertex outputs a transform feedback writes, interleaved.)
    // (deferLink: the link not waited for: linkProgramChecked once COMPLETION_STATUS_KHR says it is done.)
    // (Compiled once a context: a later match's renderer gets the same program for the same source.)
    const _programsOf = new WeakMap(), _objectsOf = new WeakMap(); // (by context)
    function createProgram(gl, vertexSource, fragmentSource, feedback = null, deferLink = false) {
        let made = _programsOf.get(gl);
        if (!made) _programsOf.set(gl, made = new Map());
        const key = vertexSource + '\0' + fragmentSource + '\0' + (feedback || '');
        let program = made.get(key);
        if (program) return program;
        program = buildProgram(gl, vertexSource, fragmentSource, feedback, deferLink);
        made.set(key, program);
        return program;
    }
    function buildProgram(gl, vertexSource, fragmentSource, feedback, deferLink) {
        let program = gl.createProgram();
        let vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexSource, deferLink);
        let fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource, deferLink);
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        if (feedback) gl.transformFeedbackVaryings(program, feedback, gl.INTERLEAVED_ATTRIBS);
        gl.linkProgram(program);
        if (deferLink) { _deferredShaders.set(program, [vertexShader, fragmentShader]); return program; }
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        return linkProgramChecked(gl, program);
    }
    // (A deferred program's shaders, kept for their logs until its link is checked.)
    const _deferredShaders = new WeakMap();
    // A program's link result (LINK_STATUS waits for the compile when it is not done yet).
    function linkProgramChecked(gl, program) {
        const sh = _deferredShaders.get(program);
        if (sh) _deferredShaders.delete(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            let message = gl.getProgramInfoLog(program) || 'Unknown program link error';
            if (sh) for (const s of sh) { const log = gl.getShaderInfoLog(s); if (log) message += ' | ' + log; }
            if (sh) for (const s of sh) gl.deleteShader(s);
            gl.deleteProgram(program);
            const made = _programsOf.get(gl);
            if (made) for (const [key, p] of made) if (p === program) made.delete(key);
            throw new Error(message);
        }
        if (sh) for (const s of sh) gl.deleteShader(s);
        return program;
    }

    // What a renderer makes on its context, so that the next match's can delete all of it but the baked views.
    const GL_OBJECTS = ['Texture', 'Buffer', 'VertexArray', 'Framebuffer', 'Renderbuffer', 'Query', 'TransformFeedback', 'Sampler'];
    function trackGlObjects(gl) {
        const made = new Map();
        _objectsOf.set(gl, made);
        for (const kind of GL_OBJECTS) {
            const create = gl['create' + kind], del = gl['delete' + kind];
            if (typeof create !== 'function' || typeof del !== 'function') continue;
            gl['create' + kind] = function () { const o = create.call(this); if (o) made.set(o, kind); return o; };
            gl['delete' + kind] = function (o) { made.delete(o); return del.call(this, o); };
        }
    }
    function releaseGlObjects(gl, keep) {
        for (const [o, kind] of [..._objectsOf.get(gl)]) if (!keep.has(o)) gl['delete' + kind](o);
        // (The context as a new one: nothing bound, the states the passes rely on at their defaults.)
        gl.bindVertexArray(null); gl.useProgram(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
        for (const state of [gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.POLYGON_OFFSET_FILL, gl.RASTERIZER_DISCARD, gl.SAMPLE_ALPHA_TO_COVERAGE]) gl.disable(state);
        gl.blendFunc(gl.ONE, gl.ZERO); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.colorMask(true, true, true, true);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
        gl.activeTexture(gl.TEXTURE0);
    }

    function createTexture(gl) {
        let texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return texture;
    }

    function decodePackedDepth(bytes, offset = 0) {
        if (!bytes || bytes.length < offset + 4) return NaN;
        let r = bytes[offset] / 255;
        let g = bytes[offset + 1] / 255;
        let b = bytes[offset + 2] / 255;
        let a = bytes[offset + 3] / 255;
        return r / (256 * 256 * 256) + g / (256 * 256) + b / 256 + a;
    }

    const sanitizedModelKeys = new Map();
    function sanitizeModelKey(key) {
        let source = String(key || 'cube');
        let cached = sanitizedModelKeys.get(source);
        if (cached) return cached;
        let normalized = source.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'cube';
        if (sanitizedModelKeys.size >= 256) sanitizedModelKeys.clear();
        sanitizedModelKeys.set(source, normalized);
        return normalized;
    }

    // Whether objects with a model key cast shadows (by unsanitized key).
    const shadowCasterByModelKey = new Map();

    const rgbColorCache = new Map();
    // Array uniforms set per draw, uploaded only when their values changed: a program keeps its uniforms, and
    // each uniform*fv call made Blink a garbage-collected object (its Float32List argument, an IDL union): at
    // ~27k calls a second (the same view matrix and colours to each of ~64 groups a frame) that was ~2.5 MB/s of
    // Blink's heap, a full GC every ~12 s. U: the program's own uniform object (its last values are kept on it,
    // by key); the values compared, not their array: one array is written in place frame after frame.
    function uniformFvCached(gl, U, key, loc, values, kind) {
        if (loc === null || loc === undefined) return;
        const n = values.length;
        let c = U[key];
        if (c !== undefined && c.length === n) {
            let i = 0;
            while (i < n && c[i] === values[i]) i++;
            if (i === n) return;
            c.set(values);
        } else U[key] = new Float32Array(values);
        if (kind === 16) gl.uniformMatrix4fv(loc, false, values);
        else if (kind === 3) gl.uniform3fv(loc, values);
        else gl.uniform1fv(loc, values);
    }

    function hexToRgb(color) {
        let cached = rgbColorCache.get(color);
        if (cached) return cached;
        let normalized = String(color || '#c8ced8').trim();
        let match = normalized.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
        if (!match) return [0.78, 0.81, 0.85];
        let hex = match[1];
        if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
        let rgb = [
            parseInt(hex.slice(0, 2), 16) / 255,
            parseInt(hex.slice(2, 4), 16) / 255,
            parseInt(hex.slice(4, 6), 16) / 255
        ];
        if (rgbColorCache.size >= 2048) rgbColorCache.clear();
        rgbColorCache.set(color, rgb);
        return rgb;
    }

    // Flat (2D view) sprite instances, FLAT_STRIDE floats each: center x/z,
    // width, height, r, g, b, alpha, angle and the texture layer. The frame
    // builder writes them directly; layers are resolved when drawn.
    const FLAT_STRIDE = 10;
    const FLAT_LAYER = 9;
    const FLAT_SINGLE = -1;      // textured, but not in the texture array
    const FLAT_UNTEXTURED = -2;
    const FLAT_ATLAS_SIZE = 96;  // RENDERER3D_TOP_TEXTURE_SIZE panels
    const FLAT_ATLAS_LEVELS = 7; // 96 48 24 12 6 3 1
    // (Its layers, made once with the renderer: as many as panels can be alive (renderer.js: the exact panels' cache,
    // RENDERER3D_EXACT_2D_TEXTURE_CACHE_MAX (exact panels and top textures), and the panel pool, RENDERER3D_PANEL_POOL_MAX),
    // ~88 MB. It started at 256
    // and doubled in play: a zoom in from far took ~400 panels at once, every used layer uploaded again at each growth.)
    const FLAT_ATLAS_LAYERS = 1792;

    // Persistent instance storage. Compare/upload pages only when a published
    // presentation changes; camera and interpolation frames do no buffer work.
    class PersistentInstances {
        constructor(stride) {
            this.stride = stride;
            this.data = new Float32Array(0);
            this.uploaded = new Float32Array(0);
            this.count = 0;
            this.version = 0;
            this.gpuVersion = -1;
            this.uploadBytes = 0;
        }
        reserve(count) {
            if (count * this.stride <= this.data.length) return;
            const next = new Float32Array(Math.max(1024 * this.stride, count * this.stride, this.data.length * 2));
            next.set(this.data);
            this.data = next;
        }
        upload(gl) {
            this.uploadBytes = 0;
            if (this.gpuVersion === this.version) return this.buffer;
            if (!this.buffer) this.buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
            let fresh = this.uploaded.length !== this.data.length;
            if (fresh) {
                gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
                this.uploaded = new Float32Array(this.data.length);
            }
            const size = this.count * this.stride, page = 256 * this.stride;
            let start = -1;
            const flush = end => {
                if (start < 0) return;
                gl.bufferSubData(gl.ARRAY_BUFFER, start * 4, this.data, start, end - start);
                this.uploaded.set(this.data.subarray(start, end), start);
                this.uploadBytes += (end - start) * 4;
                start = -1;
            };
            for (let base = 0; base < size; base += page) {
                const end = Math.min(size, base + page);
                let dirty = fresh;
                for (let i = base; !dirty && i < end; i++) dirty = this.data[i] !== this.uploaded[i];
                if (dirty) { if (start < 0) start = base; }
                else flush(base);
            }
            flush(size);
            this.gpuVersion = this.version;
            return this.buffer;
        }
        dispose(gl) {
            if (this.buffer) gl.deleteBuffer(this.buffer);
            this.buffer = null; this.gpuVersion = -1;
            this.uploaded = new Float32Array(0);
        }
    }

    // The units' middle-distance models (Defence3Renderer3D._cmUnits): every
    // record dropped (another atlas, other colours, another frame size).
    function _cmUnitsReset(S) {
        for (const G of S.ulist || []) G.storage.count = 0;
        S.uslots = null;
    }
    // Unit slot s out of its group: the group's last record into its place.
    function _cmUnitRemove(S, U, s) {
        const G = S.ulist[U.group[s]], L = G.storage, k = U.index[s], last = L.count - 1;
        if (k !== last) {
            L.data.copyWithin(k * INSTANCE_STRIDE, last * INSTANCE_STRIDE, (last + 1) * INSTANCE_STRIDE);
            const moved = G.slots[last];
            G.slots[k] = moved; U.index[moved] = k;
        }
        L.count = last; U.group[s] = -1;
    }

    class FlatSpriteBatch {
        constructor(capacity = 1024) {
            this.data = new Float32Array(capacity * FLAT_STRIDE);
            this.textures = new Array(capacity).fill(null);
            this.count = 0;
            this.unitsFrom = -1; // (Its first unit, -1: none apart.)
        }

        reset() {
            this.count = 0; this.unitsFrom = -1;
        }

        push(x, z, width, height, r, g, b, alpha, angle, texture) {
            const i = this.count;
            if (i >= this.textures.length) {
                const data = new Float32Array(this.data.length * 2);
                data.set(this.data);
                this.data = data;
                this.textures.length = i * 2;
                this.textures.fill(null, i);
            }
            const d = this.data, o = i * FLAT_STRIDE;
            d[o] = x; d[o + 1] = z; d[o + 2] = width; d[o + 3] = height;
            d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = alpha;
            d[o + 8] = angle; d[o + 9] = 0;
            this.textures[i] = texture || null;
            this.count = i + 1;
        }

        // A 3D scene object: exact 2D panels carry their own footprint and
        // label offset, structures fill their tile, the rest use the model
        // scale and turn with it. Textures are lit; plain sprites use the
        // (already lit) tint.
        pushObject(o) {
            const source = o.topTextureCanvas || null;
            const exact = source && source._flatWorldSize;
            const key = o.modelKey || '';
            const tile = !key.startsWith('unit_') && !key.startsWith('projectile_')
                && !key.startsWith('particle') && !key.startsWith('dropped_');
            const size = exact || (tile ? 1 : 0);
            const historyTile = tile && o.historyGhost;
            let light = o.historyGhost ? o.lightLevel * .65 : o.lightLevel;
            if (historyTile) {
                // Match the baked history tiles' fog curve. Raw light (.14
                // in remembered areas) made close-up panels nearly black.
                const level = Math.max(0, Math.min(1, o.lightLevel));
                const fade = Math.max(0, Math.min(1, (level - .14) / .6));
                const memoryShade = .55 + .45 * fade * fade * (3 - 2 * fade);
                light = (1 - Math.pow(1 - level, 1.3) * .42) * memoryShade;
            }
            // (2.5D: a textured sprite tinted with its owner's colour; the
            // shader keeps only the sprite's shape and shading. Mines keep theirs.)
            const team = source && typeof renderTeamColorsOnly !== 'undefined' && renderTeamColorsOnly && o.tint && !key.includes('mine');
            // History lighting is applied here once, including team-colour
            // panels; their cached tint has already been darkened on the CPU.
            const color = source && !team ? null : hexToRgb(historyTile ? o.baseTint || o.tint : o.tint);
            this.push(o.x, o.z + (exact ? source._flatOffsetZ || 0 : 0), size || o.scaleX, size || o.scaleZ,
                source && !team ? light : color[0] * (team || historyTile ? light : 1), source && !team ? light : color[1] * (team || historyTile ? light : 1), source && !team ? light : color[2] * (team || historyTile ? light : 1),
                o.alpha * (o.pickSource?._r3dDetailBlend ?? 1) * (source && !team ? -1 : 1), exact || tile ? 0 : -(o.rotationY || 0), source);
        }
    }

    // An exact 2D panel (pooled 96px canvas) that the sprite atlas can hold.
    // Pooled panels keep their size: it is read (DOM calls) once per canvas;
    // the key test is kept on the object while its key is the same.
    function isAtlasPanel(object) {
        let canvas = object.topTextureCanvas;
        if (!canvas || !canvas._renderer3DExactKey) return false;
        let sized = canvas._atlasSized;
        if (sized === undefined) sized = canvas._atlasSized = canvas.width === FLAT_ATLAS_SIZE && canvas.height === FLAT_ATLAS_SIZE;
        if (!sized) return false;
        let key = object.topTextureKey;
        if (object._iAtlasKey !== key) { object._iAtlasKey = key; object._iAtlasOk = String(key || '').startsWith('2d:'); }
        return object._iAtlasOk;
    }

    let flatTextureSerial = 0;
    function flatTextureKey(source) {
        return source._renderer3DExactKey || source._flatTextureKey || (source._flatTextureKey = `flat:${++flatTextureSerial}`);
    }

    // Every 96px sprite in one texture array, so a frame's sprites share a
    // draw. A layer stays bound to its source until that source goes unused
    // for a few frames (clock eviction); the array doubles when the visible
    // set outgrows it. Uploads stay on the GPU: the source goes into a small
    // staging texture, is mipmapped there (generateMipmap on the array would
    // rebuild every layer) and each level is copied into the layer. Reading
    // canvas pixels back instead stalls on the GPU process.
    class FlatSpriteAtlas {
        constructor(gl) {
            this.gl = gl;
            const maxLayers = Number(gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS));
            this.maxLayers = Math.max(64, Math.min(2048, Number.isFinite(maxLayers) ? maxLayers : 256));
            this.capacity = 0;
            this.texture = null;
            this.sources = [];
            this.versions = new Float64Array(0);
            this.lastUsed = new Int32Array(0);
            this.free = [];
            this.hand = 0;
            this.frame = 0;
            this.exhaustedFrame = -1;
            this.staging = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, this.staging);
            gl.texStorage2D(gl.TEXTURE_2D, FLAT_ATLAS_LEVELS, gl.RGBA8, FLAT_ATLAS_SIZE, FLAT_ATLAS_SIZE);
            this.copyFramebuffer = gl.createFramebuffer();
            this.savedReadFramebuffer = undefined;
            this.allocate(Math.min(FLAT_ATLAS_LAYERS, this.maxLayers));
        }

        // Panel canvases made ahead (renderer.js prewarm3DPanelPool): each drawn once into the staging texture, so its
        // GPU image exists before play (made in play, each new canvas was ~1 ms of the GPU process: ~400 at a zoom in).
        warmPanels(canvases) {
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, this.staging);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            // (Premultiplied, as upload() stores them: the same upload path.)
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            for (const c of canvases) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
        }

        beginFrame(frame) {
            this.frame = frame;
        }

        // Uploads borrow the read framebuffer; give it back.
        endFrame() {
            if (this.savedReadFramebuffer === undefined) return;
            this.gl.bindFramebuffer(this.gl.READ_FRAMEBUFFER, this.savedReadFramebuffer);
            this.savedReadFramebuffer = undefined;
        }

        allocate(capacity) {
            const gl = this.gl, previous = this.sources, previousUsed = this.lastUsed;
            if (this.texture) gl.deleteTexture(this.texture);
            this.texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texStorage3D(gl.TEXTURE_2D_ARRAY, FLAT_ATLAS_LEVELS, gl.RGBA8, FLAT_ATLAS_SIZE, FLAT_ATLAS_SIZE, capacity);
            this.capacity = capacity;
            this.sources = new Array(capacity).fill(null);
            this.versions = new Float64Array(capacity).fill(NaN);
            this.lastUsed = new Int32Array(capacity).fill(-1e9);
            this.free = [];
            // Keep recently used layers at their index (this frame's batch
            // already refers to them); release the rest.
            for (let slot = capacity - 1; slot >= 0; slot--) {
                const source = slot < previous.length ? previous[slot] : null;
                if (source && previousUsed[slot] >= this.frame - 2 && this.upload(slot, source)) {
                    this.sources[slot] = source;
                    this.versions[slot] = Number(source._textureVersion) || 0;
                    this.lastUsed[slot] = previousUsed[slot];
                } else {
                    this.free.push(slot);
                }
            }
            this.hand = 0;
        }

        acquire() {
            if (this.free.length) return this.free.pop();
            if (this.exhaustedFrame === this.frame) return -1;
            for (let n = 0; n < this.capacity; n++) {
                const slot = this.hand;
                this.hand = (slot + 1) % this.capacity;
                if (this.lastUsed[slot] < this.frame - 2) return slot;
            }
            // (Every layer in use: the sprite drawn on its own this frame. No growth in play: the layers are as many as
            // panels can be alive.)
            this.exhaustedFrame = this.frame;
            return -1;
        }

        layerFor(source) {
            let slot = source._flatAtlasSlot;
            // The common case: already in its layer and unchanged. (Reading
            // a canvas size is a DOM call; skipped here.)
            if (slot !== undefined && this.sources[slot] === source && this.versions[slot] === (Number(source._textureVersion) || 0)) {
                this.lastUsed[slot] = this.frame;
                return slot;
            }
            if (source.width !== FLAT_ATLAS_SIZE || source.height !== FLAT_ATLAS_SIZE) return FLAT_SINGLE;
            if (slot === undefined || this.sources[slot] !== source) {
                slot = this.acquire();
                if (slot < 0) return FLAT_SINGLE;
                const evicted = this.sources[slot];
                if (evicted && evicted._flatAtlasSlot === slot) evicted._flatAtlasSlot = undefined;
                this.sources[slot] = source;
                this.versions[slot] = NaN;
                source._flatAtlasSlot = slot;
            }
            const version = Number(source._textureVersion) || 0;
            if (this.versions[slot] !== version) {
                if (!this.upload(slot, source)) {
                    this.sources[slot] = null;
                    this.free.push(slot);
                    source._flatAtlasSlot = undefined;
                    return FLAT_SINGLE;
                }
                this.versions[slot] = version;
            }
            this.lastUsed[slot] = this.frame;
            return slot;
        }

        upload(slot, source) {
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, this.staging);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            // Premultiplied, so the mips average colour by coverage: straight
            // alpha averaged the black of transparent texels into every edge
            // texel, and coarse mips (middle zoom) put a dark band about a
            // screen pixel wide around every panel shape (a field of 10-30 px
            // panels went ~20% darker than close up or far away). The
            // samplers un-premultiply.
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
            gl.generateMipmap(gl.TEXTURE_2D);
            if (this.savedReadFramebuffer === undefined) this.savedReadFramebuffer = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.copyFramebuffer);
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
            for (let level = 0, size = FLAT_ATLAS_SIZE; level < FLAT_ATLAS_LEVELS; level++, size = Math.max(1, size >> 1)) {
                gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.staging, level);
                gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, slot, 0, 0, size, size);
            }
            return true;
        }
    }

    // ---- Combat and activity effects ------------------------------------
    // Short-lived shapes (shots, slashes, runes, debris, smoke) written by the
    // frame builder straight into one typed batch per mesh: FX_STRIDE floats
    // each, drawn with one instanced call per mesh and never sorted.
    //   x, y, z, yaw | sx, sy, sz, pitch | r, g, b, alpha | pattern, param, roll, additive
    // Patterns: 0 lit solid, 1 emissive solid, 2+ ground/plane decals.
    const FX_STRIDE = 16;
    const FX_MESH_BOX = 0, FX_MESH_ORB = 1, FX_MESH_SPIKE = 2, FX_MESH_DECAL = 3, FX_MESH_COUNT = 4;
    const FX_PATTERN = { LIT: 0, GLOW_SOLID: 1, GLOW: 2, RING: 3, RUNE: 4, CRESCENT: 5, CLAWS: 6, CROSS: 7, SHADOW: 8, SPLAT: 9 };

    class FxBatch {
        constructor() {
            this.data = [];
            this.count = new Int32Array(FX_MESH_COUNT);
            for (let i = 0; i < FX_MESH_COUNT; i++) this.data.push(new Float32Array(256 * FX_STRIDE));
            this.total = 0;
        }

        reset() {
            this.count.fill(0);
            this.total = 0;
        }

        push(mesh, x, y, z, yaw, sx, sy, sz, pitch, r, g, b, alpha, pattern, param, roll, additive) {
            let i = this.count[mesh], d = this.data[mesh];
            if ((i + 1) * FX_STRIDE > d.length) {
                let grown = new Float32Array(d.length * 2);
                grown.set(d);
                this.data[mesh] = d = grown;
            }
            let o = i * FX_STRIDE;
            d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = yaw;
            d[o + 4] = sx; d[o + 5] = sy; d[o + 6] = sz; d[o + 7] = pitch;
            d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = alpha;
            d[o + 12] = pattern; d[o + 13] = param; d[o + 14] = roll; d[o + 15] = additive;
            this.count[mesh] = i + 1;
            this.total++;
        }
    }

    function createCenteredCubeData() {
        let cube = createCubeData();
        let positions = new Float32Array(cube.positions);
        for (let i = 1; i < positions.length; i += 3) positions[i] -= .5;
        return { positions, normals: cube.normals, indices: cube.indices, uvs: cube.uvs };
    }

    // Flat-shaded icosahedron: reads as a ball under cel lighting.
    function createOrbData() {
        let t = (1 + Math.sqrt(5)) / 2;
        let v = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]]
            .map(p => { let l = Math.hypot(p[0], p[1], p[2]) * 2; return [p[0] / l, p[1] / l, p[2] / l]; });
        let faces = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
            [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
        let positions = [], indices = [];
        for (let f of faces) for (let k of f) { indices.push(positions.length / 3); positions.push(...v[k]); }
        positions = new Float32Array(positions);
        indices = new Uint32Array(indices);
        return { positions, normals: computeNormals(positions, indices), indices, uvs: new Float32Array(positions.length / 3 * 2) };
    }

    // Four-sided spike: square base on y = 0, apex at y = 1. Flames, ice,
    // shards, arrowheads and javelins (pitched along their flight).
    function createSpikeData() {
        let base = [[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5]], apex = [0,1,0];
        let positions = [], indices = [];
        for (let i = 0; i < 4; i++) {
            let a = base[i], b = base[(i + 1) % 4];
            indices.push(positions.length / 3, positions.length / 3 + 1, positions.length / 3 + 2);
            positions.push(...a, ...apex, ...b);
        }
        indices.push(positions.length / 3, positions.length / 3 + 1, positions.length / 3 + 2,
            positions.length / 3, positions.length / 3 + 2, positions.length / 3 + 3);
        positions.push(...base[0], ...base[1], ...base[2], ...base[3]);
        positions = new Float32Array(positions);
        indices = new Uint32Array(indices);
        return { positions, normals: computeNormals(positions, indices), indices, uvs: new Float32Array(positions.length / 3 * 2) };
    }

    const FX_VERTEX_GLSL = `#version 300 es
        precision highp float;
        layout(location=0) in vec3 aPosition;
        layout(location=1) in vec3 aNormal;
        layout(location=3) in vec4 iA;
        layout(location=4) in vec4 iB;
        layout(location=5) in vec4 iC;
        layout(location=6) in vec4 iD;
        uniform mat4 uViewProjection;
        uniform float uFlat;
        out vec3 vNormal;
        out vec4 vColor;
        out vec2 vUv;
        flat out vec3 vStyle;
        vec3 orient(vec3 p) {
            float cr = cos(iD.z), sr = sin(iD.z);
            p.xy = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);
            float cp = cos(iB.w), sp = sin(iB.w);
            p.yz = vec2(cp * p.y - sp * p.z, sp * p.y + cp * p.z);
            float cy = cos(iA.w), sy = sin(iA.w);
            return vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
        }
        void main() {
            vec3 world = iA.xyz + orient(aPosition * iB.xyz);
            vNormal = orient(aNormal / max(iB.xyz, vec3(.0001)));
            // The 2D view is an oblique projection: height lifts a shape up
            // the screen, so arcs and debris read without a 3D camera.
            if (uFlat > .5) { world.z -= world.y * .6; world.y = .1; }
            gl_Position = uViewProjection * vec4(world, 1.);
            vColor = iC;
            vUv = aPosition.xz + .5;
            vStyle = vec3(iD.x, iD.y, iD.w);
        }`;

    // A function: the shared lighting GLSL is declared further down.
    const fxFragmentGlsl = () => `#version 300 es
        precision highp float;
        in vec3 vNormal;
        in vec4 vColor;
        in vec2 vUv;
        flat in vec3 vStyle;
        uniform float uFlat;
        ${CEL_LIGHTING_GLSL}
        layout(location=0) out vec4 outColor;
        const float PI = 3.14159265;
        float band(float v, float center, float width) { return 1. - smoothstep(width * .5, width, abs(v - center)); }
        void main() {
            float pattern = floor(vStyle.x + .5), param = vStyle.y;
            vec3 color = vColor.rgb;
            float mask = 1.;
            if (pattern < 1.5) {
                float diffuse = max(dot(normalize(vNormal), normalize(vec3(-.42, .86, .31))), 0.);
                float shade = uFlat > .5 ? mix(.8, 1., diffuse) : celShade(diffuse);
                color *= pattern < .5 ? shade : mix(.82, 1.12, diffuse);
            } else {
                vec2 q = vUv * 2. - 1.;
                float r = length(q);
                float ang = atan(q.x, q.y);
                if (pattern == 2.) mask = pow(max(0., 1. - r), 2.);
                else if (pattern == 3.) mask = band(r, param, .16) * step(r, 1.);
                else if (pattern == 4.) {
                    // Rune circle: two rings, ticks and a turning hexagram.
                    float a = ang + param;
                    float ticks = step(fract(a * 12. / (2. * PI)), .18) * step(.72, r) * step(r, .9);
                    float sector = 2. * PI / 3.;
                    float tri1 = r * cos(mod(a, sector) - sector * .5) - .3;
                    float tri2 = r * cos(mod(a + sector * .5, sector) - sector * .5) - .3;
                    mask = max(max(band(r, .94, .07), band(r, .72, .05)), max(ticks, max(band(tri1, 0., .05), band(tri2, 0., .05))));
                    mask *= step(r, 1.);
                } else if (pattern == 5.) {
                    // Crescent swept by param from one tip to the other.
                    float span = 1.35, t = clamp(ang / span, -1., 1.);
                    float width = .2 * (1. - t * t);
                    mask = band(r, .72, width) * step(abs(ang), span) * step(ang, -span + 2. * span * param);
                } else if (pattern == 6.) {
                    // Three raking claw strokes.
                    vec2 c = mat2(.87, .5, -.5, .87) * q;
                    float along = clamp(c.y / .8, -1., 1.);
                    float reach = step(c.y, -.8 + 1.6 * param);
                    float w = .09 * (1. - along * along);
                    mask = max(band(c.x, -.34, w), max(band(c.x, 0., w), band(c.x, .34, w))) * step(abs(c.y), .8) * reach;
                } else if (pattern == 7.) {
                    // Crossed slashes.
                    vec2 a = normalize(vec2(1., 1.)), b = normalize(vec2(-1., 1.));
                    float la = abs(dot(q, a)), lb = abs(dot(q, b));
                    float ta = dot(q, vec2(-a.y, a.x)), tb = dot(q, vec2(-b.y, b.x));
                    mask = max(band(ta, 0., .14 * (1. - la * la)) * step(la, .95) * step(dot(q, a), -.95 + 1.9 * param),
                               band(tb, 0., .14 * (1. - lb * lb)) * step(lb, .95) * step(dot(q, b), -.95 + 1.9 * clamp(param * 1.6 - .6, 0., 1.)));
                } else if (pattern == 8.) {
                    mask = 1. - smoothstep(.35, 1., r);
                    color = vec3(0.);
                } else if (pattern == 9.) {
                    float edge = .62 + .14 * sin(ang * 7. + param * 3.) + .06 * sin(ang * 13.);
                    mask = 1. - smoothstep(edge - .1, edge, r);
                }
                if (mask <= .003) discard;
            }
            float alpha = vColor.a * mask;
            // Premultiplied: additive shapes add light, others cover.
            outColor = vec4(color * alpha, alpha * (1. - vStyle.z));
        }`;

    // Recorded effects far away (drawFxFar): a record two texels of uRec (aA:
    // kind, x0, y0, x1; aB: y1, start, style, a volley's shots; pixels and
    // ticks), read by the vertex's id (no attributes: ANGLE expanded instanced
    // attributes for points on the CPU, ~10 ms a frame),
    // what effects3d.js drew for it from afar: dots (POINTS, 8 a record: a
    // volley's shots by twos, else the first) or a beam's line (uBeam 1:
    // _fxBeam's box, 36 vertices of the cube mesh, BOX_P / BOX_N, lit and
    // added as the effects' shader does). A dot is the orb's size (at least
    // uMinPx CSS pixels by the record's pixels a tile) on the scene target.
    const FX_FAR_VERTEX_GLSL = `#version 300 es
        precision highp float;
        uniform highp sampler2D uRec;
        uniform mat4 uVP;
        uniform float uFlat, uNow, uTs, uRest, uPpt, uFull, uVolleys, uTile, uP5, uTargetH, uProjScale, uFarPpt, uMinPx;
        uniform vec2 uHalf;
        uniform vec3 uEye, uFwd, uBossDust, uBeamHit;
        uniform vec4 uBounds, uVolley;
        uniform highp int uBeam;
        uniform sampler2D uVis;
        uniform vec3 uKindColor[13];
        uniform vec3 uShotColor[16];
        uniform vec3 uElemMain[5];
        uniform vec3 uElemGlow[5];
        uniform float uDur[13];
        out vec4 vColor;
        out float vPx;
        out vec3 vNormal;
        /*BOX*/
        bool lit(vec2 t) {
            if (t.x < uBounds.x || t.x > uBounds.z || t.y < uBounds.y || t.y > uBounds.w) return false;
            if (uFull > .5) return true;
            ivec2 c = ivec2(floor(t)), n = textureSize(uVis, 0);
            if (c.x < 0 || c.y < 0 || c.x >= n.x || c.y >= n.y) return false;
            return texelFetch(uVis, c, 0).r > 0.;
        }
        void hide() { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vColor = vec4(0.); vPx = 0.; }
        vec3 place(vec3 w) { if (uFlat > .5) { w.z -= w.y * .6; w.y = .1; } return w; }
        // (Pixels a world unit across the view: the perspective's scale at that depth; the flat view's x axis.)
        float pxPerWorld(float w) { return uFlat > .5 ? length(vec2(uVP[0][0], uVP[0][1]) * uHalf) : uTargetH * .5 * uP5 / w; }
        void farDot(vec2 t, float d, vec3 color, float alpha, float ppt) {
            if (!(alpha > .02) || !lit(t)) { hide(); return; }
            float size = max(d, uMinPx / max(.05, ppt));
            gl_Position = uVP * vec4(place(vec3(t.x, .3 * uRest, t.y)), 1.);
            if (gl_Position.w <= 0.) { hide(); return; }
            float px = size * pxPerWorld(gl_Position.w);
            vPx = px; gl_PointSize = max(px, 1.);
            vColor = vec4(color, min(1., alpha));
        }
        void main() {
            vNormal = vec3(0., 1., 0.);
            int pieces = uBeam == 1 ? 36 : 8, rec = gl_VertexID / pieces, piece = gl_VertexID - rec * pieces, tx = rec * 2;
            vec4 aA = texelFetch(uRec, ivec2(tx & 2047, tx >> 11), 0), aB = texelFetch(uRec, ivec2((tx + 1) & 2047, (tx + 1) >> 11), 0);
            int k = int(aA.x + .5), style = int(aB.z + .5);
            if (k <= 0 || k > 12 || (k == 11 && uVolleys > .5)) { hide(); return; }
            vec2 p0 = aA.yz / uTile, p1 = vec2(aA.w, aB.x) / uTile, dd = p1 - p0;
            float dl = length(dd), age = uNow - aB.y;
            float shots = uVolleys > .5 && k == 10 ? aB.w : 0.;
            float duration = shots > .5 ? ((min(uVolley.y, shots) - 1.) * uVolley.x + length(vec2(aA.w - aA.y, aB.x - aA.z)) / uVolley.z + uVolley.w) * uTs : uDur[k] * uTs;
            if (age < 0. || age >= duration || (!lit(p1) && !lit(p0))) { hide(); return; }
            // (At the record's target, as the page tells near from far.)
            float ppt = uProjScale > 0. ? uProjScale / max(.1, dot(vec3(p1.x, .3, p1.y) - uEye, uFwd)) : uPpt;
            if (ppt >= uFarPpt) { hide(); return; }
            float q = age / duration, fade = 1. - q;
            vec3 shot = uShotColor[clamp(style, 0, 15)];
            if (uBeam == 1) {
                if (k != 5 || shots > .5) { hide(); return; }
                vec3 a = vec3(p0.x, .5 * uRest, p0.y), b = vec3(p1.x, .38 * uRest, p1.y), d = b - a;
                float flatLen = length(d.xz), len = length(vec2(flatLen, d.y));
                if (len < .001) { hide(); return; }
                // (_fxBeam: the box between the ends, width w, yaw atan2(dx, dz), pitch -atan2(dy, flat length):
                // FX_VERTEX_GLSL's orient without roll.)
                float w = max(.09, uMinPx / max(.05, ppt)), cp = cos(-atan(d.y, flatLen)), sp = sin(-atan(d.y, flatLen)), yaw = atan(d.x, d.z), cy = cos(yaw), sy = sin(yaw);
                vec3 sc = vec3(w, w, len), p = BOX_P[piece] * sc, n = BOX_N[piece] / sc;
                p.yz = vec2(cp * p.y - sp * p.z, sp * p.y + cp * p.z); n.yz = vec2(cp * n.y - sp * n.z, sp * n.y + cp * n.z);
                p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z); n = vec3(cy * n.x + sy * n.z, n.y, -sy * n.x + cy * n.z);
                vec3 world = (a + b) * .5 + p;
                if (uFlat > .5) { world.z -= world.y * .6; world.y = .1; }
                gl_Position = uVP * vec4(world, 1.);
                gl_PointSize = 1.; vPx = 0.; vNormal = n;
                vColor = vec4(uKindColor[5], .9 * fade);
                return;
            }
            if (shots > .5) {
                // A tower's volley: shot i's muzzle flash (piece 2i), then its flight or its hit (2i + 1).
                int i = piece >> 1;
                float t = age - float(i) * uVolley.x * uTs;
                if (float(i) >= min(uVolley.y, shots) || t < 0.) { hide(); return; }
                float flight = (dl > 0. ? dl : .001) * uTile / uVolley.z;
                if ((piece & 1) == 0) {
                    float d10 = uDur[10] * uTs, qq = t / d10;
                    if (t < d10 && qq < .5) farDot(p0 + dd / (dl > 0. ? dl : 1.) * .42, .3, shot, 1. - qq * 2., ppt); else hide();
                } else if (t < flight) farDot(p0 + dd * (t / flight), .15, shot, 1., ppt);
                else if (t < flight + uVolley.w * uTs) farDot(p1, .35, shot, (1. - (t - flight) / (uVolley.w * uTs)) * .95, ppt);
                else hide();
                return;
            }
            if (piece != 0) { hide(); return; }
            if (k == 5) { farDot(p1, .25, uBeamHit, fade, ppt); return; }
            if (k == 7 || k == 8) {
                float fl = k == 7 ? .45 : .4;
                if (q < fl) farDot(p0 + dd * (q / fl), .15, uKindColor[k], 1., ppt);
                else farDot(p1, .35, uKindColor[k], (1. - (q - fl) / (1. - fl)) * .8, ppt);
                return;
            }
            if (k == 4) {
                int e = style >= 1 && style <= 4 ? style : 1;
                if (q < .3) farDot(p0 + dd * (q / .3), .1, uElemGlow[e], 1., ppt);
                else { float a = 1.; if (q > .65) a *= (1. - q) / .35; farDot(p1, .5, uElemMain[e], max(0., a), ppt); }
                return;
            }
            if (k == 10) { if (q < .5) farDot(p0 + dd / (dl > 0. ? dl : 1.) * .42, .3, shot, 1. - q * 2., ppt); else hide(); return; }
            // A blow or a hit: a flash at the target (melee blows white, smaller and fainter).
            bool melee = k == 1 || k == 2 || k == 3 || k == 6 || k == 9 || k == 12;
            vec3 color = k == 11 ? shot : k == 3 && style == 13 ? uBossDust : uKindColor[k];
            farDot(p1, melee ? (k == 3 || k == 12 ? .4 : .25) : .35, color, fade * (melee ? .55 : .95), ppt);
        }`;
    // Lit as the orb's emissive facets (pattern GLOW_SOLID): a sphere's normal
    // across the dot; a beam by its box's faces.
    const FX_FAR_FRAGMENT_GLSL = `#version 300 es
        precision highp float;
        in vec4 vColor;
        in float vPx;
        in vec3 vNormal;
        uniform highp int uBeam;
        layout(location=0) out vec4 outColor;
        void main() {
            float shade = mix(.82, 1.12, max(dot(normalize(vNormal), normalize(vec3(-.42, .86, .31))), 0.));
            if (uBeam == 0) {
                vec2 c = gl_PointCoord * 2. - 1.;
                float r2 = dot(c, c);
                if (vPx > 2.5 && r2 > 1.) discard;
                vec3 n = normalize(vec3(c.x, sqrt(max(0., 1. - r2)), c.y));
                shade = mix(.82, 1.12, max(dot(n, normalize(vec3(-.42, .86, .31))), 0.));
            }
            float alpha = vColor.a;
            if (alpha <= 0.) discard;
            // (Premultiplied; a beam adds light, as _fxBeam's box does.)
            outColor = vec4(vColor.rgb * shade * alpha, uBeam == 1 ? 0. : alpha);
        }`;

    // Recorded effects up close (drawFxNear): the page's near list (effects3d.js _pushCombatRecordFx: an entry each
    // (x0, z0, x1, z1 | kind, style, seed, q), its ends as drawn, in tiles; q its phase; a volley's shots as entries
    // of their muzzle flash (kind 10), flight (13, q the flight's fraction) and hit (11)), two texels of uEnt each.
    // Each group uses a fixed power-of-two stride sized for its busiest frame.
    // Transform feedback writes one vertex per piece, packed as an
    // instance of the effects' layout (FX_STRIDE: tA..tD; tD.w its additive flag + 2 x its mesh, -2 none), drawn by
    // the effects' shader (fxNearDrawGlsl: a draw a mesh, the others' instances dropped). The random parts (_fxHash)
    // hash the same seed differently. (Was ~1000 entries and ~5400 instances a frame made by the page in a close-up
    // battle, ~1.5 ms a frame: 2026-11-23. Built per mesh vertex instead of once a piece, the GPU took ~1.5 ms more.)
    // (One program a group of kinds, FX_NEAR_GROUPS: as one program of every kind ANGLE's D3D compiler took ~13 s to
    // link it (inlined emit() sites), which LINK_STATUS waited for on the page's thread at the first near effect; a
    // kind alone ~0.1-0.6 s, compiled beside the page (KHR_parallel_shader_compile) from the renderer's start.)
    // COMBAT_FX_STYLE order. Local forward reach and height, converted once
    // to tile coordinates. Flash and flight share the same outlet.
    const towerOutlets = [
        [0,.724], [.507,.845], [.554,.802], [.496,.802], [.452,.869], [0,.804],
        [.447,.802], [.54,.802], [.764,.802], [.444,.851], [.337,.842], [.222,.916]
    ].map(([z,y]) => [z*.82,y*1.05]);
    const fxNearVertexGlsl = (group) => {
        const c = h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, x => x + x); const n = parseInt(h, 16); return `vec3(${((n >> 16 & 255) / 255).toFixed(4)}, ${((n >> 8 & 255) / 255).toFixed(4)}, ${((n & 255) / 255).toFixed(4)})`; };
        // (Each group's piece of event(): the shapes of its kinds.)
        const EV = [
            [[1,12], `
                bool king = kind == 12; float size = king ? 1.05 : .78;
                vec3 col = king ? ${c('#ffd84a')} : ${c('#eef6ff')};
                float side = hash(seed, 1) < .5 ? -1. : 1.;
                decal(vec3(x1 - nx * .2 * size, .32 * rest, z1 - nz * .2 * size), yaw, size, col, .95 * env(q, .1, .45), 5., min(1., q * 2.4), 1., side * .55);
                if (king) decal(vec3(x1, .02, z1), 0., .5 + q * .7, ${c('#ffd84a')}, .7 * fade, 3., .8, 1., 0.);
                `],
            [[2], `
                decal(vec3(x1, .3 * rest, z1), yaw, .62, ${c('#f4f4ff')}, .95 * env(q, .08, .4), 7., min(1., q * 1.8), 1., 0.);
`],
            [[3], `
                bool boss = style == 13; float size = boss ? 1.7 : 1.15;
                decal(vec3(x1, .015, z1), 0., size * (.35 + q * .75), ${c('#d8c8a8')}, .85 * fade, 3., .82, 0., 0.);
                if (q < .3) orb(vec3(x1, .12 * rest, z1), .18 + q, ${c('#fff1c8')}, (1. - q / .3) * .8, 1.);
                `],
            [[4], `
                int e = style >= 1 && style <= 4 ? style : 1;
                vec3 mainC = uElemMain[e], glow = uElemGlow[e];
                decal(vec3(x1, .025, z1), 0., .55 + min(1., q * 4.) * .45, mainC, .9 * env(q, .18, .3), 4., q * 3.2 + seed, 1., 0.);
                if (q < .3) {
                    float t = q / .3;
                    orb(vec3(x0 + dx * t, (.78 * (1. - t) + .45 * t) * rest + sin(t * PI) * .12, z0 + dz * t), .09, glow, 1., 1.);
                }
                if (q > .2) {
                    float e2 = (q - .2) / .8, rise = sin(e2 * PI);
                    if (style == 1) {
                        for (int k = 0; k < (detail ? 3 : 1); k++) {
                            float a = float(k) * 2.1 + seed, r = k > 0 ? .13 : 0.;
                            spike(vec3(x1 + sin(a) * r, 0., z1 + cos(a) * r), a, PI * .5, .16 - float(k) * .03, (.5 - float(k) * .1) * rise + .02, k > 0 ? ${c('#ffb347')} : ${c('#ff6a1a')}, min(1., rise * 1.6), 1., 1.);
                        }
                        decal(vec3(x1, .02, z1), 0., .7, ${c('#ff8a2a')}, .6 * rise, 2., 0., 1., 0.);
                    } else if (style == 2) {
                        decal(vec3(x1, .02, z1), 0., .4 + e2 * .6, ${c('#8fd0ff')}, .9 * (1. - e2), 3., .8, 1., 0.);
                        spike(vec3(x1, 0., z1), 0., PI * .5, .13, .45 * rise, ${c('#3aa8ff')}, .8 * rise, 1., 0.);
                        if (detail) decal(vec3(x1, .027, z1), 0., .18 + e2 * .63, ${c('#bfe6ff')}, .72 * (1. - e2), 3., .74, 1., 0.);
                    } else if (style == 3) {
                        float grow = min(1., e2 * 4.) * (e2 > .8 ? (1. - e2) / .2 : 1.);
                        for (int k = 0; k < (detail ? 5 : 2); k++) {
                            float a = float(k) * 1.2566 + seed;
                            spike(vec3(x1 + sin(a) * .1, 0., z1 + cos(a) * .1), a, PI * .5 - .5, .09, .36 * grow + .01, ${c('#c8f6ff')}, .95, 1., 0.);
                        }
                        spike(vec3(x1, 0., z1), 0., PI * .5, .11, .46 * grow + .01, ${c('#eaffff')}, .95, 1., 0.);
                    } else {
                        decal(vec3(x1, .018, z1), seed, .75, ${c('#3fa83a')}, .55 * (1. - e2 * .6), 9., e2, 0., 0.);
                        if (detail) decal(vec3(x1, .025, z1), seed, .22 + e2 * .42, ${c('#8cff6a')}, rise * .57, 3., .74, 1., 0.);
                    }
                }
`],
            [[5], `
                float w = .09 * (1. - q) + .015, ay = .82 * rest, by = .38 * rest;
                vec3 a0 = vec3(x0 + nx * .12, ay, z0 + nz * .12), b0 = vec3(x1, by, z1);
                beam(a0, b0, w, ${c('#e040ff')}, .9 * fade, 1.);
                beam(a0, b0, w * .4, vec3(1.), fade, 1.);
                orb(b0, .18 + .1 * sin(q * 20.), ${c('#f08cff')}, fade, 1.);
                decal(vec3(x1, .02, z1), 0., .45 + q * .4, ${c('#e040ff')}, .7 * fade, 3., .75, 1., 0.);
`],
            [[6], `
                decal(vec3(x1, .34 * rest, z1), yaw, .66, ${c('#fff2a0')}, .95 * env(q, .05, .45), 6., min(1., q * 2.6), 1., 0.);
                `],
            [[7], `
                if (q < .45) {
                    float t = q / .45, apex = min(.5, dist * .12);
                    float y = arcY(.62 * rest, .32 * rest, apex, t), slope = ((.32 - .62) * rest + 4. * apex * (1. - 2. * t)) / dist;
                    spike(vec3(x0 + dx * t, y, z0 + dz * t), yaw, atan(slope), .035, .42, ${c('#d8b47a')}, 1., 0., 0.);
                    shadow(x0 + dx * t, z0 + dz * t, .2, .3);
                } else {
                    float e2 = (q - .45) / .55;
                    decal(vec3(x1, .02, z1), 0., .5 + e2 * .5, ${c('#99ccff')}, .9 * (1. - e2), 3., .85, 1., 0.);
                    if (detail) decal(vec3(x1, .024, z1), yaw, .32 + .26 * e2, ${c('#cfe8ff')}, .62 * (1. - e2), 3., .78, 1., 0.);
                }
`],
            [[8], `
                if (q < .4) {
                    float t = q / .4, apex = .28, y = arcY(.45 * rest, .3 * rest, apex, t);
                    orb(vec3(x0 + dx * t, y, z0 + dz * t), .15, ${c('#7dff3a')}, 1., 0.);
                    if (detail) spike(vec3(x0 + dx*t, y, z0 + dz*t), yaw + PI, -atan((-.15 * rest + 4. * apex * (1. - 2. * t)) / dist), .115, min(.32,t*dist), ${c('#b6ff7a')}, .72, 1., 0.);
                    shadow(x0 + dx * t, z0 + dz * t, .22, .3);
                } else {
                    float e2 = (q - .4) / .6;
                    decal(vec3(x1, .018, z1), seed, .5 + e2 * .3, ${c('#58d63a')}, .8 * (1. - e2), 9., e2, 0., 0.);
                }
                `],
            [[9], `
                decal(vec3(x1, .015, z1), 0., .35 + q * .45, ${c('#8a6a44')}, .7 * fade, 3., .8, 0., 0.);
                `],
            [[10], `
                // Local +Z follows the target. Alternate the rapid turret's
                // two ports without allocating new events or changing timing.
                bool flatView = uFlat > .5;
                vec3 port = flatView ? vec3(.42,.78,0.) : outlet(style,seed);
                float reach = port.x, height = port.y, lateral = port.z;
                vec3 col = shotColor(style), tip = vec3(x0 + nx * reach + nz * lateral, height * rest, z0 + nz * reach - nx * lateral);
                float big = style == 8 ? 1.6 : style == 1 ? 1.3 : 1.;
                if (!flatView && style == 1 && q < .5) {
                    spike(tip, yaw, .38, .20 * fade, .34 * fade, col, 1., 1., 1.);
                    spike(tip, yaw, .38, .105 * fade, .23 * fade, ${c('#ffdc71')}, 1., 1., 0.);
                } else if (!flatView && style == 11) {
                    decal(tip, yaw, .18 + .44*q, col, fade, 3., .78, 1., PI*.5);
                } else if (!flatView && style == 10) {
                    spike(tip, yaw, .12, .17*fade, .32*fade, CYCLE[uCycle & 3], 1., 1., 1.);
                } else if (!flatView && q < .5) spike(tip, yaw, 0., .115 * fade, .19 * big * fade, col, 1., 1., 1.);
                else if (flatView && q < .5) orb(tip, (.2 + .1 * big) * (1. - q * 2.) + .04, col, 1., 1.);
                if (style == 8 && q < .4) beam(tip, vec3(tip.x + nx * .9, tip.y - .05, tip.z + nz * .9), .025, vec3(1.), 1. - q / .4, 1.);
                `],
            [[11], `
                float hy = .3 * rest;
                if (style == 1) {
                    orb(vec3(x1, hy, z1), .2 + q * .45, q < .5 ? ${c('#ffd27a')} : ${c('#ff6a1a')}, fade * .95, 1.);
                    decal(vec3(x1, .02, z1), 0., .5 + q * .8, ${c('#ff7a1a')}, .8 * fade, 3., .8, 1., 0.);
                    decal(vec3(x1, .015, z1), seed, .7, ${c('#2a1a10')}, .45 * fade, 9., 0., 0., 0.);
                } else if (style == 2) {
                    decal(vec3(x1, .02, z1), 0., .35 + q * .6, ${c('#8fd0ff')}, .9 * fade, 3., .8, 1., 0.);
                    if (detail) decal(vec3(x1, .035, z1), 0., .18 + q * .47, ${c('#bfe6ff')}, .72 * fade, 3., .76, 1., 0.);
                } else if (style == 3) {
                    decal(vec3(x1, .02, z1), 0., .4 + q * .4, vec3(1.), .8 * fade, 3., .8, 1., 0.);
                    for (int k = 0; k < (detail ? 4 : 2); k++) {
                        float a = float(k) * 1.57 + seed;
                        spike(vec3(x1 + sin(a) * q * .25, hy * .6, z1 + cos(a) * q * .25), a, .4, .05, .16, ${c('#c8f6ff')}, fade, 1., 0.);
                    }
                } else if (style == 4) {
                    decal(vec3(x1, .018, z1), seed, .55 + q * .25, ${c('#4cc83c')}, .7 * fade, 9., q, 0., 0.);
                } else if (style == 9) {
                    decal(vec3(x1, .015, z1), 0., .4 + q * .7, ${c('#c99a66')}, .75 * fade, 3., .75, 0., 0.);
                    decal(vec3(x1, .02, z1), 0., .6, ${c('#e0b98a')}, .4 * fade, 2., 0., 0., 0.);
                } else if (style == 10) {
                    for (int k = 0; k < 3; k++) {
                        float local = clamp(q * 1.5 - float(k) * .2, 0., 1.);
                        if (local > 0. && local < 1.) decal(vec3(x1, .02 + float(k) * .002, z1), 0., .3 + local * .7, CYCLE[(k + int(seed)) & 3], .8 * (1. - local), 3., .82, 1., 0.);
                    }
                } else if (style == 11) {
                    decal(vec3(x1, .02, z1), 0., .4 + q * .5, ${c('#ffe14a')}, .8 * fade, 3., .85, 1., 0.);
                } else if (style == 8) {
                    decal(vec3(x1, hy, z1), seed, .5, vec3(1.), fade, 7., 1., 1., 0.);
                    orb(vec3(x1, hy, z1), .22 * fade + .03, vec3(1.), fade, 1.);
                } else {
                    orb(vec3(x1, hy, z1), .12 * fade + .03, shotColor(style), fade, 1.);
                    decal(vec3(x1, .02, z1), 0., .25 + q * .35, ${c('#fff4c8')}, .6 * fade, 3., .8, 1., 0.);
                }
`],
        ];
        const kinds = FX_NEAR_GROUPS[group], shotGroup = kinds[0] === 13, ev = shotGroup ? null : EV.find(e => e[0][0] === kinds[0]);
        if (!shotGroup && !ev) throw new Error('fx near: no shapes for kinds ' + kinds);
        return `#version 300 es
        precision highp float;
        uniform highp sampler2D uEnt;
        uniform float uFlat, uRest, uDetail, uProjScale;
        uniform int uCycle, uBase;
        uniform vec3 uEye, uFwd;
        uniform vec3 uShotColor[16];
        uniform vec3 uElemMain[5];
        uniform vec3 uElemGlow[5];
        uniform vec2 uArc[16];
        const vec2 OUTLETS[12] = vec2[12](${towerOutlets.map(([z,y]) => `vec2(${z.toFixed(5)},${y.toFixed(5)})`).join(',')});
        vec3 outlet(int style, float seed) {
            vec2 zy = OUTLETS[style >= 0 && style < 12 ? style : 0];
            float side = style == 7 ? (mod(seed, 2.) < 1. ? -.152 : .152) : 0.;
            return vec3(zy,side);
        }
        out vec4 tA, tB, tC, tD;
        const float PI = 3.14159265;
        const vec3 CYCLE[4] = vec3[4](${c('#ff6a1a')}, ${c('#3aa8ff')}, ${c('#5de04a')}, ${c('#b8f4ff')});
        // The piece wanted (gWant), the pieces made so far (gCur), the one made (r*).
        int gWant, gCur; bool gHit;
        int rMesh; vec3 rPos, rScale; float rYaw, rPitch, rPattern, rParam, rRoll, rAdd; vec4 rColor;
        void emit(int mesh, vec3 p, float yaw, vec3 s, float pitch, vec3 col, float a, float pattern, float param, float roll, float add) {
            if (gCur == gWant) { gHit = true; rMesh = mesh; rPos = p; rYaw = yaw; rScale = s; rPitch = pitch; rColor = vec4(col, a); rPattern = pattern; rParam = param; rRoll = roll; rAdd = add; }
            gCur++;
        }
        float at2(float y, float x) { return y == 0. && x == 0. ? 0. : atan(y, x); }
        float hash(float seed, int k) {
            uint h = uint(int(seed)) * 374761393u + uint(k) * 668265263u;
            h *= 1274126177u; h ^= h >> 13u; h *= 2246822519u; h ^= h >> 16u;
            return float(h) / 4294967296.;
        }
        float env(float q, float fi, float fo) { float a = q < fi ? q / fi : 1.; if (q > 1. - fo) a *= (1. - q) / fo; return max(0., a); }
        float arcY(float h0, float h1, float apex, float t) { return h0 + (h1 - h0) * t + 4. * apex * t * (1. - t); }
        bool detailAt(float x, float z) {
            if (uFlat > .5 || uProjScale <= 0.) return uDetail > .5;
            return !(uProjScale / max(.1, dot(vec3(x, .3, z) - uEye, uFwd)) < 14.);
        }
        // (effects3d.js's _fxOrb, _fxDecal, _fxBox, _fxBeam, _fxSpike, _fxShadow; meshes BOX 0, ORB 1, SPIKE 2, DECAL 3;
        // patterns as FX_PATTERN.)
        void orb(vec3 p, float size, vec3 col, float a, float add) { emit(1, p, 0., vec3(size), 0., col, a, 1., 0., 0., add); }
        void decal(vec3 p, float yaw, float size, vec3 col, float a, float pat, float param, float add, float roll) { emit(3, p, yaw, vec3(size, 1., size), 0., col, a, pat, param, roll, add); }
        void box(vec3 p, float yaw, vec3 s, float pitch, vec3 col, float a, float pat, float roll, float add) { emit(0, p, yaw, s, pitch, col, a, pat, 0., roll, add); }
        void beam(vec3 a0, vec3 b0, float w, vec3 col, float a, float add) {
            vec3 d = b0 - a0; float fl = length(d.xz), len = length(vec2(fl, d.y));
            if (len < .001) return;
            emit(0, (a0 + b0) * .5, at2(d.x, d.z), vec3(w, w, len), -at2(d.y, fl), col, a, 1., 0., 0., add);
        }
        void spike(vec3 p, float yaw, float elev, float w, float len, vec3 col, float a, float pat, float add) { emit(2, p, yaw, vec3(w, len, w), PI * .5 - elev, col, a, pat, 0., 0., add); }
        void shadow(float x, float z, float size, float a) { emit(3, vec3(x, .012, z), 0., vec3(size, 1., size), 0., vec3(0.), a, 8., 0., 0., 0.); }
        vec3 shotColor(int style) { return uShotColor[clamp(style, 0, 15)]; }
        // A blow, a cast, a shot's muzzle or hit (effects3d.js's _fxEvent).
        ${shotGroup ? '' : `
        void event(int kind, float x0, float z0, float x1, float z1, int style, float seed, float q) {
            float rest = uRest; bool detail = detailAt(x1, z1);
            float dx = x1 - x0, dz = z1 - z0, dist = length(vec2(dx, dz)); if (dist == 0.) dist = .001;
            float yaw = at2(dx, dz), nx = dx / dist, nz = dz / dist, fade = 1. - q;
            ${ev[1]}
        }`}
        ${shotGroup ? `
        // A volley's shot in flight, q of its way from (x0, z0) to (x1, z1) (effects3d.js's _pushProjectileFx).
        void shot(float x0, float z0, float x1, float z1, int style, float seed, float q) {
            float rest = uRest, dx = x1 - x0, dz = z1 - z0, dist = length(vec2(dx, dz)); if (dist == 0.) dist = .001;
            vec3 port = uFlat > .5 ? vec3(0.,.76,0.) : outlet(style,seed);
            // Move the visual start only. Keep the original arrival tick and target.
            float lead = min(port.x, dist*.8);
            x0 += (dx*lead + dz*port.z) / dist;
            z0 += (dz*lead - dx*port.z) / dist;
            dx = x1-x0; dz = z1-z0;
            float aim = max(.001,length(vec2(dx,dz))), ux = dx/aim, uz = dz/aim;
            float px = x0 + dx*q, pz = z0 + dz*q, t = q;
            vec2 arc = uArc[clamp(style, 0, 15)];
            float apex = min(arc.y, arc.x * aim), h0 = port.y * rest, h1 = .3 * rest, y = arcY(h0, h1, apex, t);
            float elevation = atan(((h1 - h0) + 4. * apex * (1. - 2. * t)) / max(.05, aim)), yaw = at2(ux, uz);
            vec3 col = shotColor(style), p = vec3(px, y, pz);
            if (apex > .02 || uFlat < .5) shadow(px, pz, .2, .28);
            if (style == 1) {
                orb(p, .2, ${c('#ff7a1a')}, 1., 0.); orb(p, .34, ${c('#ffb347')}, .5, 1.);
                if (detailAt(px, pz)) spike(p, yaw + PI, -elevation, .165, min(.39, q * aim), ${c('#ffd27a')}, .72, 1., 1.);
            } else if (style == 2 || style == 4) {
                vec3 mainC = style == 2 ? ${c('#3aa8ff')} : ${c('#5de04a')}, light = style == 2 ? ${c('#bfe6ff')} : ${c('#b6ff7a')};
                if (style == 2) spike(p - vec3(ux,0.,uz)*.12, yaw, elevation, .14, .29, mainC, 1., 1., 0.);
                else orb(p, .19, mainC, 1., 0.);
                if (detailAt(px, pz)) spike(p, yaw + PI, -elevation, .091, min(.29, q * aim), light, .65, 1., 0.);
            } else if (style == 3) {
                spike(vec3(px - ux * .15, y, pz - uz * .15), yaw, elevation, .11, .34, ${c('#c8f6ff')}, 1., 1., 0.);
                orb(p, .16, ${c('#eaffff')}, .35, 1.);
            } else if (style == 7 || style == 8) {
                float len = style == 8 ? .55 : .26, w = style == 8 ? .035 : .04, tl = style == 8 ? 1.1 : .45;
                len = min(len,q*aim); tl = min(tl,q*aim);
                vec3 back = vec3(px - ux * len, arcY(h0,h1,apex,max(0., t - len / aim)), pz - uz * len);
                beam(back, p, w, col, 1., 0.);
                beam(vec3(px - ux * tl, arcY(h0, h1, apex, max(0., t - tl / max(.05, aim))), pz - uz * tl), back, w * .6, col, .45, 1.);
            } else if (style == 9) {
                box(p, yaw, vec3(.132,.126,.177), -elevation, ${c('#d9a86a')}, 1., 0., t * 5., 0.);
            } else if (style == 10) {
                orb(p, .17, CYCLE[uCycle & 3], 1., 0.); orb(p, .3, vec3(1.), .3, 1.);
            } else if (style == 11) {
                decal(p, yaw, .31, ${c('#ffe14a')}, .93, 3., .72, 1., 0.);
            } else {
                box(p, yaw, vec3(.06, .06, .16), -elevation, col, 1., 1., 0., 0.);

            }
        }
` : ''}
        void main() {
            int ent = uBase + gl_VertexID / ${FX_GROUP_PIECES[group]}, tx = ent * 2;
            gWant = gl_VertexID % ${FX_GROUP_PIECES[group]}; gCur = 0; gHit = false;
            gl_Position = vec4(0.); gl_PointSize = 1.;
            vec4 a = texelFetch(uEnt, ivec2(tx & 2047, tx >> 11), 0), b = texelFetch(uEnt, ivec2((tx + 1) & 2047, (tx + 1) >> 11), 0);
            int kind = int(b.x + .5), style = int(b.y + .5);
            ${shotGroup ? 'shot(a.x, a.y, a.z, a.w, style, b.z, b.w);' : 'event(kind, a.x, a.y, a.z, a.w, style, b.z, b.w);'}
            if (!gHit || !(rColor.a > 0.)) { tA = vec4(0.); tB = vec4(0.); tC = vec4(0.); tD = vec4(0., 0., 0., -2.); return; }
            tA = vec4(rPos, rYaw); tB = vec4(rScale, rPitch); tC = rColor; tD = vec4(rPattern, rParam, rRoll, rAdd + 2. * float(rMesh));
        }`;
    };
    const FX_NEAR_GROUPS = [[1,12], [2], [3], [4], [5], [6], [7], [8], [9], [10], [11], [13]];
    // Maximum simultaneous emit calls in each group, rounded up to powers of two.
    // Casts overlap their flight and impact. Ice impacts can emit five pieces.
    const FX_GROUP_PIECES = [2, 1, 2, 8, 4, 1, 2, 2, 1, 2, 8, 4];
    // (A record kind's group, -1 none: drawFxNear sorts the near list by it.)
    const FX_NEAR_KIND_GROUP = (() => { const g = new Int8Array(16).fill(-1); FX_NEAR_GROUPS.forEach((ks, i) => { for (const k of ks) g[k] = i; }); return g; })();
    // (The feedback pass draws nothing.)
    const FX_NEAR_TF_FRAGMENT_GLSL = `#version 300 es
        precision highp float;
        out vec4 o;
        void main() { o = vec4(0.); }`;
    // The near pieces drawn (FX_VERTEX_GLSL's shapes and outputs): one draw of every piece's slot (an instance of
    // the feedback's rows: iA..iD), the most vertices a mesh has (the orb's); a vertex its mesh's corner (P0..P3 /
    // N0..N3, the meshes' triangles unrolled, by tD.w's mesh) or none past the mesh's count. (A draw a mesh ran
    // every slot through all four meshes' vertices, 120 a slot.)
    const fxNearDrawGlsl = (meshes) => {
        const arr = (name, list) => 'const vec3 ' + name + '[' + list.length + '] = vec3[' + list.length + '](' + list.map(v => 'vec3(' + v.join(', ') + ')').join(', ') + ');';
        const decl = meshes.map((m, i) => arr('P' + i, m.p) + '\n' + arr('N' + i, m.n)).join('\n');
        const pick = (what) => meshes.map((m, i) => 'if (mesh == ' + i + ') return ' + what + i + '[min(v, ' + (m.p.length - 1) + ')];').join(' ') + ' return vec3(0.);';
        const counts = meshes.map(m => m.p.length).join(', ');
        return `#version 300 es
        precision highp float;
        layout(location=3) in vec4 iA;
        layout(location=4) in vec4 iB;
        layout(location=5) in vec4 iC;
        layout(location=6) in vec4 iD;
        uniform mat4 uViewProjection;
        uniform float uFlat;
        out vec3 vNormal;
        out vec4 vColor;
        out vec2 vUv;
        flat out vec3 vStyle;
        ${decl}
        const int COUNT[${meshes.length}] = int[${meshes.length}](${counts});
        vec3 meshP(int mesh, int v) { ${pick('P')} }
        vec3 meshN(int mesh, int v) { ${pick('N')} }
        vec3 orient(vec3 p) {
            float cr = cos(iD.z), sr = sin(iD.z);
            p.xy = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);
            float cp = cos(iB.w), sp = sin(iB.w);
            p.yz = vec2(cp * p.y - sp * p.z, sp * p.y + cp * p.z);
            float cy = cos(iA.w), sy = sin(iA.w);
            return vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
        }
        void main() {
            int mesh = int(floor(iD.w * .5)), v = gl_VertexID;
            if (iD.w < 0. || mesh < 0 || mesh > ${meshes.length - 1} || v >= COUNT[clamp(mesh, 0, ${meshes.length - 1})] || !(iC.w > 0.)) { gl_Position = vec4(2., 2., 2., 1.); vNormal = vec3(0., 1., 0.); vColor = vec4(0.); vUv = vec2(0.); vStyle = vec3(0.); return; }
            vec3 aPosition = meshP(mesh, v);
            vec3 world = iA.xyz + orient(aPosition * iB.xyz);
            vNormal = orient(meshN(mesh, v) / max(iB.xyz, vec3(.0001)));
            if (uFlat > .5) { world.z -= world.y * .6; world.y = .1; }
            gl_Position = uViewProjection * vec4(world, 1.);
            vColor = iC;
            vUv = aPosition.xz + .5;
            vStyle = vec3(iD.x, iD.y, mod(iD.w, 2.));
        }`;
    };

    const SHADOW_LIGHT_DIRECTION = (() => {
        let x = -0.42;
        let y = 0.86;
        let z = 0.31;
        let length = Math.hypot(x, y, z) || 1;
        return [x / length, y / length, z / length];
    })();
    const SHADOW_GROUND_Y = 0.004;
    const SHADOW_FLAT_HEIGHT = 0.024;

    // Shared 3D lighting and face borders, with no extra passes or textures.
    const CEL_LIGHTING_GLSL = `
        float celShade(float diffuse) {
            float aa = max(fwidth(diffuse), 0.025);
            return 0.42
                + 0.26 * smoothstep(0.22 - aa, 0.22 + aa, diffuse)
                + 0.32 * smoothstep(0.66 - aa, 0.66 + aa, diffuse);
        }
        float faceInkScaled(vec2 uv, float width, float sampleScale) {
            vec2 du=dFdx(uv),dv=dFdy(uv);
            vec2 pixelSize = max(sqrt(du*du+dv*dv) * sampleScale, vec2(0.00001));
            vec2 edgePixels = min(uv, 1.0 - uv) / pixelSize;
            float edge = min(edgePixels.x, edgePixels.y);
            // Fade on tiny parts so distant units keep their player color.
            float coverage = 1.0 - smoothstep(0.12, 0.40, max(pixelSize.x, pixelSize.y));
            return (1.0 - smoothstep(width - 0.5, width + 0.5, edge)) * coverage;
        }
        float faceInk(vec2 uv, float width) { return faceInkScaled(uv,width,1.); }
    `;

    function perspective(out, fovY, aspect, near, far) {
        let f = 1 / Math.tan(fovY * 0.5);
        let nf = 1 / (near - far);
        out[0] = f / aspect;
        out[1] = 0;
        out[2] = 0;
        out[3] = 0;
        out[4] = 0;
        out[5] = f;
        out[6] = 0;
        out[7] = 0;
        out[8] = 0;
        out[9] = 0;
        out[10] = (far + near) * nf;
        out[11] = -1;
        out[12] = 0;
        out[13] = 0;
        out[14] = (2 * far * near) * nf;
        out[15] = 0;
        return out;
    }

    function lookAt(out, eye, target, up) {
        let zx = eye[0] - target[0];
        let zy = eye[1] - target[1];
        let zz = eye[2] - target[2];
        let zLen = Math.hypot(zx, zy, zz) || 1;
        zx /= zLen;
        zy /= zLen;
        zz /= zLen;

        let xx = up[1] * zz - up[2] * zy;
        let xy = up[2] * zx - up[0] * zz;
        let xz = up[0] * zy - up[1] * zx;
        let xLen = Math.hypot(xx, xy, xz) || 1;
        xx /= xLen;
        xy /= xLen;
        xz /= xLen;

        let yx = zy * xz - zz * xy;
        let yy = zz * xx - zx * xz;
        let yz = zx * xy - zy * xx;

        out[0] = xx;
        out[1] = yx;
        out[2] = zx;
        out[3] = 0;
        out[4] = xy;
        out[5] = yy;
        out[6] = zy;
        out[7] = 0;
        out[8] = xz;
        out[9] = yz;
        out[10] = zz;
        out[11] = 0;
        out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
        out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
        out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
        out[15] = 1;
        return out;
    }

    function multiplyMatrices(out, a, b) {
        let a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
        let a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
        let a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
        let a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
        let b00 = b[0], b01 = b[1], b02 = b[2], b03 = b[3];
        let b10 = b[4], b11 = b[5], b12 = b[6], b13 = b[7];
        let b20 = b[8], b21 = b[9], b22 = b[10], b23 = b[11];
        let b30 = b[12], b31 = b[13], b32 = b[14], b33 = b[15];
        out[0] = a00 * b00 + a10 * b01 + a20 * b02 + a30 * b03;
        out[1] = a01 * b00 + a11 * b01 + a21 * b02 + a31 * b03;
        out[2] = a02 * b00 + a12 * b01 + a22 * b02 + a32 * b03;
        out[3] = a03 * b00 + a13 * b01 + a23 * b02 + a33 * b03;
        out[4] = a00 * b10 + a10 * b11 + a20 * b12 + a30 * b13;
        out[5] = a01 * b10 + a11 * b11 + a21 * b12 + a31 * b13;
        out[6] = a02 * b10 + a12 * b11 + a22 * b12 + a32 * b13;
        out[7] = a03 * b10 + a13 * b11 + a23 * b12 + a33 * b13;
        out[8] = a00 * b20 + a10 * b21 + a20 * b22 + a30 * b23;
        out[9] = a01 * b20 + a11 * b21 + a21 * b22 + a31 * b23;
        out[10] = a02 * b20 + a12 * b21 + a22 * b22 + a32 * b23;
        out[11] = a03 * b20 + a13 * b21 + a23 * b22 + a33 * b23;
        out[12] = a00 * b30 + a10 * b31 + a20 * b32 + a30 * b33;
        out[13] = a01 * b30 + a11 * b31 + a21 * b32 + a31 * b33;
        out[14] = a02 * b30 + a12 * b31 + a22 * b32 + a32 * b33;
        out[15] = a03 * b30 + a13 * b31 + a23 * b32 + a33 * b33;
        return out;
    }

    function invertMatrix4(out, m) {
        let a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
        let a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
        let a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
        let a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

        let b00 = a00 * a11 - a01 * a10;
        let b01 = a00 * a12 - a02 * a10;
        let b02 = a00 * a13 - a03 * a10;
        let b03 = a01 * a12 - a02 * a11;
        let b04 = a01 * a13 - a03 * a11;
        let b05 = a02 * a13 - a03 * a12;
        let b06 = a20 * a31 - a21 * a30;
        let b07 = a20 * a32 - a22 * a30;
        let b08 = a20 * a33 - a23 * a30;
        let b09 = a21 * a32 - a22 * a31;
        let b10 = a21 * a33 - a23 * a31;
        let b11 = a22 * a33 - a23 * a32;

        let determinant = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
        if (!determinant) return null;
        let invDet = 1 / determinant;

        out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * invDet;
        out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * invDet;
        out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * invDet;
        out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * invDet;
        out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * invDet;
        out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * invDet;
        out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * invDet;
        out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * invDet;
        out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * invDet;
        out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * invDet;
        out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * invDet;
        out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * invDet;
        out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * invDet;
        out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * invDet;
        out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * invDet;
        out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * invDet;
        return out;
    }

    function transformClipToWorld(matrix, x, y, z) {
        let wx = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
        let wy = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
        let wz = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
        let ww = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
        if (!ww) return null;
        let invW = 1 / ww;
        return [wx * invW, wy * invW, wz * invW];
    }

    // Shadow-map camera: an orthographic view along SHADOW_LIGHT_DIRECTION
    // that covers the part of the camera frustum between the ground and
    // SHADOW_CASTER_HEIGHT, clamped to the map. Bounds are snapped to whole
    // shadow texels so the map does not shimmer while panning.
    const SHADOW_CASTER_HEIGHT = 3;
    function buildShadowViewProjection(out, view, inverseViewProjection, worldWidth, worldHeight, size) {
        let corners = [];
        for (let z of [-1, 1]) for (let y of [-1, 1]) for (let x of [-1, 1]) corners.push(transformClipToWorld(inverseViewProjection, x, y, z));
        let points = [];
        let clampPoint = (x, y, z) => {
            if (!Number.isFinite(x) || !Number.isFinite(z)) return;
            points.push([Math.max(-2, Math.min(worldWidth + 2, x)), y, Math.max(-2, Math.min(worldHeight + 2, z))]);
        };
        for (let i = 0; i < 8; i++) {
            let a = corners[i];
            if (!a) continue;
            if (a[1] >= 0 && a[1] <= SHADOW_CASTER_HEIGHT) clampPoint(a[0], a[1], a[2]);
            for (let bit of [1, 2, 4]) {
                let j = i ^ bit;
                if (j <= i || !corners[j]) continue;
                let b = corners[j];
                for (let h of [0, SHADOW_CASTER_HEIGHT]) {
                    if ((a[1] - h) * (b[1] - h) > 0 || a[1] === b[1]) continue;
                    let t = (h - a[1]) / (b[1] - a[1]);
                    clampPoint(a[0] + (b[0] - a[0]) * t, h, a[2] + (b[2] - a[2]) * t);
                }
            }
        }
        if (points.length < 3) return 0;
        let d = SHADOW_LIGHT_DIRECTION;
        lookAt(view, [d[0], d[1], d[2]], [0, 0, 0], [0, 1, 0]);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let p of points) {
            let lx = view[0] * p[0] + view[4] * p[1] + view[8] * p[2] + view[12];
            let ly = view[1] * p[0] + view[5] * p[1] + view[9] * p[2] + view[13];
            let lz = view[2] * p[0] + view[6] * p[1] + view[10] * p[2] + view[14];
            minX = Math.min(minX, lx); maxX = Math.max(maxX, lx);
            minY = Math.min(minY, ly); maxY = Math.max(maxY, ly);
            minZ = Math.min(minZ, lz); maxZ = Math.max(maxZ, lz);
        }
        // Square extent rounded up to a whole tile keeps the texel size stable.
        let extent = Math.ceil(Math.max(maxX - minX, maxY - minY, 1) + 1);
        let texel = extent / size;
        minX = Math.floor((minX + maxX - extent) * 0.5 / texel) * texel;
        minY = Math.floor((minY + maxY - extent) * 0.5 / texel) * texel;
        maxX = minX + extent; maxY = minY + extent;
        // View space looks down -z; casters above the covered ground sit
        // toward the light (larger z), so extend the near side for them.
        let near = -(maxZ + SHADOW_CASTER_HEIGHT / Math.max(0.2, d[1]) + 1), far = -(minZ - 1);
        let proj = new Float32Array(16);
        proj[0] = 2 / (maxX - minX); proj[5] = 2 / (maxY - minY); proj[10] = -2 / (far - near);
        proj[12] = -(maxX + minX) / (maxX - minX); proj[13] = -(maxY + minY) / (maxY - minY);
        proj[14] = -(far + near) / (far - near); proj[15] = 1;
        multiplyMatrices(out, proj, view);
        return extent;
    }

    // composeModelMatrix written in place into instance data at `base`.
    // An object's instance matrix; the rotation's cosine and sine are kept
    // on the object (most objects keep their rotation between frames).
    function writeObjectMatrix(out, base, o) {
        let r = o.rotationY || 0;
        let c, s;
        if (o._iRot === r) { c = o._iCos; s = o._iSin; }
        else { c = Math.cos(r); s = Math.sin(r); o._iRot = r; o._iCos = c; o._iSin = s; }
        let sx = o.scaleX, sy = o.scaleY, sz = o.scaleZ;
        out[base] = c * sx; out[base + 1] = 0; out[base + 2] = -s * sx; out[base + 3] = 0;
        out[base + 4] = 0; out[base + 5] = sy; out[base + 6] = 0; out[base + 7] = 0;
        out[base + 8] = s * sz; out[base + 9] = 0; out[base + 10] = c * sz; out[base + 11] = 0;
        out[base + 12] = o.x; out[base + 13] = o.y; out[base + 14] = o.z; out[base + 15] = 1;
    }

    // Parsed tint colours, kept on the object while its tint string is the same.
    function objectRgb(o) {
        let t = o.tint;
        if (o._iTint !== t) { o._iTint = t; o._iRgb = hexToRgb(t); }
        return o._iRgb;
    }
    function objectSideRgb(o) {
        let t = o.sideTint || o.tint;
        if (o._iSide !== t) { o._iSide = t; o._iSideRgb = hexToRgb(t); }
        return o._iSideRgb;
    }

    function writeModelMatrix(out, base, tx, ty, tz, rotationY, sx, sy, sz) {
        let c = Math.cos(rotationY);
        let s = Math.sin(rotationY);
        out[base] = c * sx;
        out[base + 1] = 0;
        out[base + 2] = -s * sx;
        out[base + 3] = 0;
        out[base + 4] = 0;
        out[base + 5] = sy;
        out[base + 6] = 0;
        out[base + 7] = 0;
        out[base + 8] = s * sz;
        out[base + 9] = 0;
        out[base + 10] = c * sz;
        out[base + 11] = 0;
        out[base + 12] = tx;
        out[base + 13] = ty;
        out[base + 14] = tz;
        out[base + 15] = 1;
    }

    function composeModelMatrix(out, tx, ty, tz, rotationY, sx, sy, sz) {
        let c = Math.cos(rotationY);
        let s = Math.sin(rotationY);
        out[0] = c * sx;
        out[1] = 0;
        out[2] = -s * sx;
        out[3] = 0;
        out[4] = 0;
        out[5] = sy;
        out[6] = 0;
        out[7] = 0;
        out[8] = s * sz;
        out[9] = 0;
        out[10] = c * sz;
        out[11] = 0;
        out[12] = tx;
        out[13] = ty;
        out[14] = tz;
        out[15] = 1;
        return out;
    }

    function extractNormalMatrix(out, modelMatrix) {
        out[0] = modelMatrix[0];
        out[1] = modelMatrix[1];
        out[2] = modelMatrix[2];
        out[3] = modelMatrix[4];
        out[4] = modelMatrix[5];
        out[5] = modelMatrix[6];
        out[6] = modelMatrix[8];
        out[7] = modelMatrix[9];
        out[8] = modelMatrix[10];
        return out;
    }

    function accessorComponentCount(type) {
        switch (type) {
            case 'SCALAR': return 1;
            case 'VEC2': return 2;
            case 'VEC3': return 3;
            case 'VEC4': return 4;
            default: return 1;
        }
    }

    function accessorComponentSize(componentType) {
        switch (componentType) {
            case 5120:
            case 5121: return 1;
            case 5122:
            case 5123: return 2;
            case 5125:
            case 5126: return 4;
            default: return 4;
        }
    }

    function readComponent(dataView, offset, componentType) {
        switch (componentType) {
            case 5120: return dataView.getInt8(offset);
            case 5121: return dataView.getUint8(offset);
            case 5122: return dataView.getInt16(offset, true);
            case 5123: return dataView.getUint16(offset, true);
            case 5125: return dataView.getUint32(offset, true);
            case 5126: return dataView.getFloat32(offset, true);
            default: return 0;
        }
    }

    function readAccessor(doc, buffers, accessorIndex) {
        let accessor = doc.accessors[accessorIndex];
        let bufferView = doc.bufferViews[accessor.bufferView];
        let arrayBuffer = buffers[bufferView.buffer];
        let componentCount = accessorComponentCount(accessor.type);
        let componentSize = accessorComponentSize(accessor.componentType);
        let stride = bufferView.byteStride || componentCount * componentSize;
        let baseOffset = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
        let dataView = new DataView(arrayBuffer, baseOffset, stride * accessor.count);
        let output = new Float32Array(accessor.count * componentCount);
        for (let i = 0; i < accessor.count; i++) {
            let rowOffset = i * stride;
            for (let c = 0; c < componentCount; c++) {
                output[i * componentCount + c] = readComponent(dataView, rowOffset + c * componentSize, accessor.componentType);
            }
        }
        return output;
    }

    function readIndicesAccessor(doc, buffers, accessorIndex) {
        if (accessorIndex == null) return null;
        let accessor = doc.accessors[accessorIndex];
        let bufferView = doc.bufferViews[accessor.bufferView];
        let arrayBuffer = buffers[bufferView.buffer];
        let componentSize = accessorComponentSize(accessor.componentType);
        let stride = bufferView.byteStride || componentSize;
        let baseOffset = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
        let dataView = new DataView(arrayBuffer, baseOffset, stride * accessor.count);
        let output = new Uint32Array(accessor.count);
        for (let i = 0; i < accessor.count; i++) {
            output[i] = readComponent(dataView, i * stride, accessor.componentType);
        }
        return output;
    }

    function computeNormals(positions, indices) {
        let normals = new Float32Array(positions.length);
        let triangleCount = indices ? indices.length / 3 : positions.length / 9;
        for (let i = 0; i < triangleCount; i++) {
            let ia = indices ? indices[i * 3] : i * 3;
            let ib = indices ? indices[i * 3 + 1] : i * 3 + 1;
            let ic = indices ? indices[i * 3 + 2] : i * 3 + 2;
            let ax = positions[ia * 3], ay = positions[ia * 3 + 1], az = positions[ia * 3 + 2];
            let bx = positions[ib * 3], by = positions[ib * 3 + 1], bz = positions[ib * 3 + 2];
            let cx = positions[ic * 3], cy = positions[ic * 3 + 1], cz = positions[ic * 3 + 2];
            let abx = bx - ax, aby = by - ay, abz = bz - az;
            let acx = cx - ax, acy = cy - ay, acz = cz - az;
            let nx = aby * acz - abz * acy;
            let ny = abz * acx - abx * acz;
            let nz = abx * acy - aby * acx;
            normals[ia * 3] += nx; normals[ia * 3 + 1] += ny; normals[ia * 3 + 2] += nz;
            normals[ib * 3] += nx; normals[ib * 3 + 1] += ny; normals[ib * 3 + 2] += nz;
            normals[ic * 3] += nx; normals[ic * 3 + 1] += ny; normals[ic * 3 + 2] += nz;
        }
        for (let i = 0; i < normals.length; i += 3) {
            let len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
            normals[i] /= len;
            normals[i + 1] /= len;
            normals[i + 2] /= len;
        }
        return normals;
    }

    function normalizeMeshPositions(positions) {
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (let i = 0; i < positions.length; i += 3) {
            let x = positions[i], y = positions[i + 1], z = positions[i + 2];
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (z < minZ) minZ = z;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
            if (z > maxZ) maxZ = z;
        }
        let cx = (minX + maxX) * 0.5;
        let cz = (minZ + maxZ) * 0.5;
        let sy = minY;
        let extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
        let scale = 1 / extent;
        let output = new Float32Array(positions.length);
        for (let i = 0; i < positions.length; i += 3) {
            output[i] = (positions[i] - cx) * scale;
            output[i + 1] = (positions[i + 1] - sy) * scale;
            output[i + 2] = (positions[i + 2] - cz) * scale;
        }
        return output;
    }

    function parseGlb(arrayBuffer) {
        let view = new DataView(arrayBuffer);
        if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Invalid GLB header');
        let offset = 12;
        let json = null;
        let binChunk = null;
        while (offset < arrayBuffer.byteLength) {
            let chunkLength = view.getUint32(offset, true); offset += 4;
            let chunkType = view.getUint32(offset, true); offset += 4;
            let chunkData = arrayBuffer.slice(offset, offset + chunkLength);
            offset += chunkLength;
            if (chunkType === 0x4e4f534a) {
                json = JSON.parse(new TextDecoder().decode(chunkData));
            } else if (chunkType === 0x004e4942) {
                binChunk = chunkData;
            }
        }
        return { json, buffers: [binChunk] };
    }

    async function parseGltfUrl(url) {
        if (url.toLowerCase().endsWith('.glb')) {
            let response = await fetch(url);
            if (!response.ok) throw new Error('GLB fetch failed');
            return parseGlb(await response.arrayBuffer());
        }
        let response = await fetch(url);
        if (!response.ok) throw new Error('GLTF fetch failed');
        let json = await response.json();
        let baseUrl = new URL(url, window.location.href);
        let buffers = await Promise.all((json.buffers || []).map(async (bufferDef) => {
            let bufferUrl = new URL(bufferDef.uri, baseUrl).href;
            let bufferResponse = await fetch(bufferUrl);
            if (!bufferResponse.ok) throw new Error('GLTF buffer fetch failed');
            return bufferResponse.arrayBuffer();
        }));
        return { json, buffers };
    }

    function buildMeshDataFromGltf(doc, buffers) {
        if (!doc || !doc.meshes || doc.meshes.length <= 0) return null;
        let primitive = null;
        for (let mesh of doc.meshes) {
            if (mesh.primitives && mesh.primitives.length > 0) {
                primitive = mesh.primitives[0];
                break;
            }
        }
        if (!primitive || !primitive.attributes || primitive.attributes.POSITION == null) return null;
        let positions = normalizeMeshPositions(readAccessor(doc, buffers, primitive.attributes.POSITION));
        let normals = primitive.attributes.NORMAL != null ? readAccessor(doc, buffers, primitive.attributes.NORMAL) : computeNormals(positions, readIndicesAccessor(doc, buffers, primitive.indices));
        let indices = readIndicesAccessor(doc, buffers, primitive.indices);
        if (!indices) {
            indices = new Uint32Array(positions.length / 3);
            for (let i = 0; i < indices.length; i++) indices[i] = i;
        }
        return { positions, normals, indices };
    }

    // Merged procedural parts: one mesh and one draw per material batch, never
    // one object/draw per limb. Surface IDs: 0 type-colored cloth, 1 neutral
    // armor, 2 player trim, 3 eye glow, 4 the complete 2D status render (on
    // dedicated rectangular quads), 5 leather/wood/fur, 6 ivory/bone/feathers,
    // 7 type-colored glow (staff orbs), 8 brass/gold, 9 medic red, 15 the
    // front status display (owner color behind the unit's status icon).
    // Joints: +-1 limbs, 2 capes/tails, +-3 wings (root at the pivot), +-4
    // quadruped legs (diagonal pairs), 5 neck/head (pivot y, pivot z), +-6
    // parts spinning about the model's vertical axis.
    // Every role has its own silhouette; roles that share a purpose share a
    // body plan (all casters are robed mages, all ground workers are blocky).
    // Full-detail atlas captures remain crisp through the last few pixels
    // of the middle band. Use one cutoff for both unit submission paths.
    const UNIT_COLUMN_MESH_PX = 15;
    function unitDensity(count) {
        return Math.min(1, Math.max(0, (count - 600) / 3500));
    }
    function unitMeshCutoff(count) {
        // A 15px footprint can carry a 30px staff. Spend the spare mesh
        // budget in small groups, with the original cutoff for large armies.
        // One contour across the view keeps neighbouring units in sync.
        const t = unitDensity(count);
        return 9 + (UNIT_COLUMN_MESH_PX - 9) * t*t*(3 - 2*t);
    }

    function createFigureData(kind, simplified = false, localCap = false, miniature = null) {
        let variant = kind;
        kind = kind.split(':')[0];
        let weapon = variant.includes(':') ? variant.slice(variant.indexOf(':') + 1) : '';
        let positions = [], normals = [], indices = [], uvs = [], details = [];
        const solids = simplified === 2 ? [] : null;
        function part(x, y, z, sx, sy, sz, surface = 0, joint = 0, pivot = 0, taper = 1, yaw = 0, pivotZ = 0) {
            // Keep every part. Reduced meshes save faces, never whole accessories.
            let cube = createCubeData(), base = positions.length / 3;
            let yawCos = Math.cos(yaw), yawSin = Math.sin(yaw);
            // The far level drops bottom faces (the last face): the camera and
            // the light are always above.
            let cubeVerts = simplified === 2 || kind === 'tower' ? 20 : cube.positions.length / 3;
            for (let i = 0; i < cubeVerts; i++) {
                let px = cube.positions[i * 3], py = cube.positions[i * 3 + 1], pz = cube.positions[i * 3 + 2];
                let width = 1 + (taper - 1) * py;
                let localX = px * sx * width, localZ = pz * sz * width;
                positions.push(x + localX * yawCos + localZ * yawSin, y + py * sy, z - localX * yawSin + localZ * yawCos);
                uvs.push(cube.uvs[i * 2], 1 - cube.uvs[i * 2 + 1]);
                details.push(surface, joint, pivot, pivotZ);
            }
            if (solids && !joint && !yaw && taper === 1 && surface !== 4 && surface !== 15) {
                solids.push({base, start:indices.length, x0:x-sx/2, x1:x+sx/2, y0:y, y1:y+sy, z0:z-sz/2, z1:z+sz/2});
            }
            for (let k = 0; k < cubeVerts / 4 * 6; k++) indices.push(base + cube.indices[k]);
        }
        function panel(x, y, z, width, height, horizontal = false, joint = 0, pivot = 0, worldAligned = false) {
            let base = positions.length / 3;
            let corners = horizontal
                ? [[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5]]
                : [[.5,0,0],[-.5,0,0],[-.5,1,0],[.5,1,0]];
            for (let p of corners) {
                positions.push(x + p[0] * width, y + p[1] * height, z + p[2] * height);
                details.push(4, joint, pivot, worldAligned ? 1 : 0);
            }
            uvs.push(0,0,1,0,1,1,0,1);
            indices.push(base,base+1,base+2,base,base+2,base+3);
        }
        // Cylinders are merged into the building mesh, preserving batching.
        function cylinder(x, y, z, diameter, height, surface = 0, axle = false) {
            const segments = simplified === 2 && axle ? 6 : simplified || axle ? 8 : 12;
            let data = createCylinderData(segments), base = positions.length / 3;
            for (let i = 0; i < data.positions.length / 3; i++) {
                let dx = data.positions[i * 3] * diameter, dy = data.positions[i * 3 + 1] * height;
                // Rotate a wheel around Z, correcting for the vehicle's .52 vertical scale.
                if (axle) positions.push(x + height / 2 - dy, y + dx / .52, z + data.positions[i * 3 + 2] * diameter);
                else positions.push(x + dx, y + dy, z + data.positions[i * 3 + 2] * diameter);
                uvs.push(data.uvs[i * 2], data.uvs[i * 2 + 1]);
                details.push(surface, 0, 0, 0);
            }
            for (const index of data.indices) indices.push(base + index);
        }
        function workshopSign() {
            // Flat timber arch: its faces sit almost flush with the sign so
            // the frame cannot hide the emblem from an oblique camera angle.
            // 1.39 * .62 ~= .82 * 1.05, the portal's world-space height.
            for (let side of [-1, 1]) {
                part(side * .43, .11, -.37, .08, 1.20, .04, 5);
                part(side * .43, .11, -.37, .12, .10, .05, 5);
                part(side * .24, 1.22, -.37, .035, .09, .035, 8);
            }
            part(0, 1.31, -.37, .96, .08, .04, 5);
            // Enamel end caps and a narrow sill leave the timber frame dominant.
            for (let side of [-1,1]) part(side*.43,1.29,-.37,.11,.112,.06,0);
            part(0,.655,-.37,.745,.03,.046,0);
            part(0, .68, -.37, .74, .56, .035, 5);
            // Opposite winding and UV orientation keep the R readable on both sides.
            for (let face of [-1, 1]) {
                let base = positions.length / 3;
                for (let [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) {
                    positions.push(face * x * .71, .70 + y * .52, -.37 + face * .020);
                    details.push(15, 0, 0, 0);
                }
                uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
                indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
        }
        // Rear display: the canonical 2D render on a rigid backing plate.
        function backPanel(y, z, size) {
            part(0, y - .02, z, size + .04, size + .04, .04, 2);
            panel(0, y, z - .024, size, size);
        }
        // Front status display (surface 15), facing forward (+z): a square
        // quad on the front face `z` of whatever plate, book or shield carries it.
        function statusPanel(y, z, size, joint = 0, pivot = 0) {
            let base = positions.length / 3;
            for (let p of [[-.5,0],[.5,0],[.5,1],[-.5,1]]) {
                positions.push(p[0] * size, y + p[1] * size, z + .003);
                details.push(15, joint, pivot, 0);
            }
            uvs.push(0,0,1,0,1,1,0,1);
            indices.push(base,base+1,base+2,base,base+2,base+3);
        }
        // A plate (surface, centered at z with depth d) framing the display.
        function statusPlate(y, z, size, surface, d = .04, frame = .03, joint = 0, pivot = 0) {
            part(0, y - frame, z, size + frame * 2, size + frame * 2, d, surface, joint, pivot);
            statusPanel(y, z + d / 2, size, joint, pivot);
        }
        // A small seated rider (hands at the pivot height) for mounts. A
        // helmed rider wears a closed helm with an owner-colored plume. A
        // small shield strapped to the chest, above the horse's head, carries
        // the status display.
        function rider(y, z, helmed = false) {
            statusPlate(y + .05, z + .11, .17, 1, .04, .025);
            for (let side of [-1, 1]) part(side * .17, y - .12, z + .02, .07, .17, .11, 0);
            part(0, y, z, .25, .24, .18, 0, 0, 0, .8);
            part(0, y + .03, z, .27, .05, .20, 2);
            if (helmed) {
                part(0, y + .22, z, .20, .17, .19, 1); // helm
                part(0, y + .38, z - .02, .04, .09, .17, 2); // plume
                for (let side of [-1, 1]) part(side * .15, y + .18, z, .08, .06, .16, 1); // pauldrons
            } else {
                part(0, y + .23, z, .21, .19, .19, 0, 0, 0, .3); // hood
            }
            part(0, y + .25, z + .085, .14, .08, .03, 1);
            for (let side of [-1, 1]) {
                part(side * .035, y + .285, z + .10, .03, .015, .01, 3);
                part(side * .17, y + .03, z + .02, .07, .18, .08, 0, -side, y + .2);
            }
        }
        let humanoid = kind === 'figure' || kind === 'heavy' || kind === 'knight' || kind === 'ogre' || kind === 'mage' || kind === 'worker'
            || kind === 'wingworker' || kind === 'jetworker';
        if (kind === 'figure' || kind === 'heavy') {
            let bulk = kind === 'heavy' ? 1.2 : 1;
            part(0, .29, 0, .52 * bulk, .39, .34, 0, 0, 0, .76);
            part(0, .66, 0, .47, .34, .43, 0, 0, 0, .16); // pointed hood
            part(0, .69, .174, .30, .17, .07, 1);
            for (let side of [-1, 1]) {
                part(side * .083, .755, .214, .057, .022, .015, 3);
                part(side * .16, .04, 0, .15, .28, .17, 1, side, .32);
                part(side * .16, .015, .055, .18, .09, .28, 1, side, .32);
                part(side * .32 * bulk, .33, 0, .135, .32, .16, 0, -side, .65);
                part(side * .32 * bulk, .60, 0, .19, .095, .23, 2, -side, .65);
            }
            part(0, .33, 0, .53 * bulk, .055, .36, 2);
            statusPlate(.40, .165, .22, 1, .08, .025); // breastplate display
            part(0, .19, -.205, .61, .47, .065, 0, 2, .66, .72); // cape
            part(0, .18, -.253, .53, .53, .04, 2); // rigid, readable back display
            panel(0, .20, -.277, .49, .49);
            if (kind === 'figure' && !weapon) {
                part(.36, .22, .12, .05, .40, .06, 2, -1, .65); // blade
            }
            if (kind === 'figure') {
                // Footman's round shield on the off hand.
                part(-.40, .22, .11, .06, .30, .30, 2, 1, .65);
                part(-.44, .31, .11, .03, .12, .12, 8, 1, .65);
            }
            if (kind === 'heavy') part(-.43, .26, .12, .24, .32, .10, 2, 1, .65);
            if (weapon === 'king_sword') {
                for (let x of [-.22,0,.22]) {
                    let h = x === 0 ? .29 : .19;
                    part(x,.88,0,.13,h,.15,8,0,0,.42);
                    part(x,.88+h,0,.068,.05,.08,9);
                }
                part(0,.83,0,.54,.07,.40,8); // crown band
            }
        } else if (kind === 'knight') {
            // Tank: plate armor, a closed helm with a glowing slit and a
            // tower shield. Broad and square from every angle.
            for (let side of [-1, 1]) {
                part(side * .17, .03, 0, .18, .29, .20, 1, side, .32);
                part(side * .17, .0, .05, .21, .08, .30, 1, side, .32);
                part(side * .40, .30, 0, .16, .32, .18, 1, -side, .64);
                part(side * .40, .54, 0, .32, .20, .38, 2, -side, .64, .70); // pauldrons
            }
            part(0, .30, 0, .64, .37, .42, 1, 0, 0, .86);
            part(0, .28, .205, .40, .34, .03, 0); // tabard, framing the display
            statusPanel(.31, .22, .28);
            part(0, .305, 0, .67, .06, .47, 2);
            part(0, .66, 0, .34, .30, .34, 1); // helm
            part(0, .76, .171, .25, .035, .01, 3);
            part(0, .95, -.065, .10, .145, .38, 2, 0, 0, .72); // crest
            part(-.49, .16, .10, .08, .56, .44, 2, 1, .64); // tower shield
            part(-.53, .36, .10, .03, .16, .16, 8, 1, .64);
            backPanel(.20, -.235, .49);
        } else if (kind === 'ogre') {
            // Boss: a hunched, horned brute, visibly the largest thing walking.
            for (let side of [-1, 1]) {
                part(side * .20, .02, 0, .22, .26, .24, 1, side, .28);
                part(side * .45, .14, .05, .19, .46, .21, 0, -side, .62); // long arms
                part(side * .45, .10, .05, .21, .08, .23, 5, -side, .62);
                part(side * .22, .71, .12, .15, .35, .15, 6, 0, 0, .12); // horns
                part(side * .07, .745, .30, .05, .03, .02, 3);
                part(side * .08, .60, .31, .04, .09, .04, 6, 0, 0, .4); // tusks
            }
            part(0, .24, .02, .74, .42, .54, 0, 0, 0, .82);
            part(0, .30, 0, .76, .06, .56, 2);
            part(0, .58, -.05, .68, .17, .46, 0, 0, 0, .72); // hunched shoulders
            part(0, .60, .16, .30, .23, .28, 0);
            statusPlate(.33, .27, .22, 5, .08, .03); // crude wooden war plate
            for (let side of [-1, 1]) part(side * .13, .56, .27, .03, .03, .085, 6); // bone pegs
            backPanel(.22, -.27, .49);
        } else if (kind === 'mage') {
            // Every caster: long robe, wide-brimmed pointed hat and an elemental
            // staff. The robe carries the element color at every distance.
            part(0, 0, 0, .56, .62, .46, 0, 2, .62, .55);
            part(0, 0, 0, .60, .06, .50, 2, 2, .62);
            part(0, .33, 0, .46, .05, .40, 2, 2, .62); // sash
            part(0, .58, 0, .25, .20, .25, 1); // shadowed face
            for (let side of [-1, 1]) {
                part(side * .06, .67, .126, .045, .025, .015, 3);
                part(side * .29, .32, 0, .14, .28, .16, 0, -side, .62, .7); // sleeves
                part(side * .29, .30, 0, .09, .05, .10, 6, -side, .62); // hands
            }
            part(0, .76, .03, .42, .04, .40, 2); // hat brim (clear of the back display)
            part(0, .78, .03, .30, .32, .30, 0, 0, 0, .06); // hat cone
            // Spellbook held before the chest: leather covers, a block of
            // pages, a gold clasp; its front cover is the display.
            part(0, .22, .225, .34, .32, .02, 5);
            part(.01, .23, .25, .31, .30, .03, 6);
            part(0, .22, .272, .34, .32, .015, 5);
            part(-.17, .22, .25, .03, .32, .07, 5); // spine
            part(.17, .34, .25, .02, .08, .075, 8); // clasp
            statusPanel(.245, .28, .27);
            backPanel(.16, -.215, .46);
        } else if (kind === 'crew') {
            // Workshop-only poses. No flight packs or loose field equipment.
            // +Z faces the work surface. Left/right facing workers display
            // their queue badge on the shoulder facing the open yard.
            const miner = weapon === 'ore', scholar = weapon === 'scope';
            const cutting = weapon === 'timber' || miner;
            const face = miner ? 1 : -1;
            for (let side of [-1,1]) {
                part(side*.13,0,side*.055,.16,.28,.18,1);
                part(side*.13,0,side*.055+.04,.17,.08,.28,5);
                part(side*.083,.69,.206,.04,.055,.02,1);
            }
            part(0,.24,0,.49,.37,.31,0);
            part(0,.26,0,.51,.06,.33,5);
            part(0,.57,.055,.33,.25,.30,6);
            part(0,.81,.065,.40,.105,.36,scholar ? 1 : 0);
            part(0,.81,.14,.42,.04,.36,2);
            if (miner) part(0,.84,.254,.14,.09,.07,3);
            if (scholar || weapon === 'scrap') part(0,.68,.22,.35,.08,.04,scholar ? 3 : 1);
            if (weapon === 'timber') for (let side of [-1,1]) part(side*.18,.68,0,.065,.15,.17,8);
            part(face*.245,.30,-.04,.04,.30,.29,2);
            const badge = positions.length;
            statusPanel(.33,0,.235);
            for (let i=badge;i<positions.length;i+=3) {
                positions[i+2]=-.04-face*positions[i];
                positions[i]=face*.269;
            }
            // Joint 9 raises an entire tool about the shoulders. The shorter
            // strokes feed scrap into the roller or turn the scope controls.
            const joint = cutting ? 9 : 10;
            for (let side of [-1,1]) {
                part(side*.18,.485,.238,.115,.115,.37,0,joint,.55);
                part(side*.18,.475,.43,.12,.13,.115,6,joint,.55);
            }
            part(0,.51,.43,.42,.055,.07,1,joint,.55);
            if (cutting) {
                part(0,.505,.57,.075,.075,.39,5,joint,.55);
                if (miner) {
                    part(0,.49,.755,.08,.09,.37,1,joint,.55);
                    part(0,.40,.91,.08,.11,.08,6,joint,.55);
                } else {
                    part(0,.40,.742,.09,.23,.21,6,joint,.55,.55);
                }
            } else {
                part(0,.48,.57,.21,.08,.26,scholar ? 8 : 10,joint,.55);
            }
        } else if (kind === 'patient') {
            // Local -X is the pillow. The queue badge faces up on the blanket.
            part(-.32,.055,0,.24,.275,.29,6);
            part(-.46,.06,0,.10,.29,.35,9);
            for (let side of [-1,1]) {
                part(-.30,.33,side*.065,.028,.012,.075,1);
                part(-.05,.05,side*.215,.29,.13,.08,6);
            }
            part(.14,0,0,.68,.22,.41,0,0,0,.88);
            part(.36,.22,0,.07,.014,.35,2);
            let start = details.length;
            panel(.04,.225,0,.32,.32,true);
            for (let i=start; i<details.length; i+=4) details[i]=15;
        } else if (kind === 'worker' || kind === 'wingworker' || kind === 'jetworker') {
            // Workers are blocky: cube head, hard hat, square body and a
            // backpack carrying their 2D display. Flying workers (healers,
            // researchers) wear their own headgear and have wings on the pack;
            // collectors keep the hard hat and hover on twin jet packs.
            let winged = kind === 'wingworker';
            for (let side of [-1, 1]) {
                part(side * .15, .02, 0, .16, .24, .18, 1, side, .28);
                part(side * .15, 0, .04, .18, .07, .25, 5, side, .28);
                part(side * .34, .30, 0, .13, .27, .14, 0, -side, .62);
                part(side * .34, .26, 0, .135, .06, .145, 6, -side, .62);
                part(side * .07, .69, .131, .04, .04, .01, 1);
            }
            part(0, .24, 0, .52, .36, .36, 0);
            part(0, .29, .181, .32, .26, .02, 1); // bib, framing the display
            statusPanel(.30, .191, .24);
            for (let side of [-1, 1]) part(side * .20, .40, -.01, .06, .21, .40, 2); // owner-colored straps
            part(0, .24, 0, .54, .05, .38, 5); // tool belt
            part(0, .58, 0, .28, .24, .26, 6); // cube head
            if (!winged) {
                part(0, .82, 0, .32, .10, .30, 0); // hard hat
                part(0, .82, .05, .37, .03, .38, 0);
                if (weapon === 'hammer') part(0,.92,0,.10,.055,.31,2);
                else if (weapon === 'cutter') part(0,.71,.155,.34,.12,.06,1);
                else if (weapon === 'pickaxe') part(0,.84,.17,.15,.12,.08,3);
                else for (let side of [-1,1]) part(side*.17,.73,0,.08,.17,.18,2);
            } else if (weapon === 'healer_staff') {
                part(0, .82, 0, .31, .11, .29, 9); // red medic cap
                part(0, .825, 0, .33, .03, .31, 9);
                part(0,.87,.15,.105,.026,.02,6);
                part(0,.84,.15,.03,.09,.02,6);
            } else {
                part(0, .82, 0, .30, .08, .28, 1); // cap, goggles and a lamp
                part(0, .90, .02, .05, .06, .05, 7);
                part(0, .655, 0, .30, .035, .28, 1);
                for (let side of [-1, 1]) part(side * .07, .64, .135, .08, .07, .025, 3);
            }
            part(0, .18, -.25, .48, .48, .14, 5); // backpack
            part(0, .645, -.25, .49, .04, .15, 2); // owner stripe along its top
            panel(0, .20, -.322, .44, .44);
            if (kind === 'jetworker') {
                // Jet pack: a thruster canister on each side of the back with
                // a nozzle and a glowing exhaust, braced to the pack.
                for (let side of [-1, 1]) {
                    part(side * .20, .20, -.31, .06, .10, .10, 1);
                    part(side * .33, .26, -.36, .14, .46, .14, 0); // unit-colored canister
                    part(side * .33, .66, -.36, .10, .05, .10, 2); // owner-colored cap
                    part(side * .33, .20, -.36, .15, .04, .15, 1); // band
                    part(side * .33, .14, -.36, .10, .08, .10, 1); // nozzle
                    part(side * .33, .05, -.36, .07, .10, .07, 7); // exhaust glow
                }
            }
            if (winged) {
                // Wings root on top of the pack and flap about its center.
                for (let side of [-1, 1]) {
                    part(side * .12, .64, -.26, .16, .06, .14, 5);
                    part(side * .34, .64, -.27, .34, .05, .22, 6, side * 3, .66);
                    part(side * .58, .655, -.30, .22, .04, .18, 6, side * 3, .66, .35);
                    part(side * .44, .61, -.34, .30, .03, .10, weapon === 'healer_staff' ? 9 : 3, side * 3, .66);
                }
            }
        } else if (kind === 'rider') {
            // Fast raiders ride a pony (player-colored mane and blanket).
            part(0, .28, -.02, .34, .24, .62, 5);
            part(0, .30, .26, .30, .22, .14, 5);
            part(0, .46, .30, .16, .24, .17, 5, 5, .46, 1, 0, .30); // neck
            part(0, .62, .42, .15, .14, .28, 5, 5, .46, .85, 0, .30); // head
            part(0, .60, .56, .12, .10, .08, 1, 5, .46, 1, 0, .30); // muzzle
            part(0, .57, .27, .05, .14, .14, 2, 5, .46, 1, 0, .30); // mane (low: clear of the rider's shield)
            for (let side of [-1, 1]) {
                part(side * .05, .76, .36, .03, .07, .03, 5, 5, .46, 1, 0, .30); // ears
                part(side * .05, .69, .52, .03, .03, .01, 3, 5, .46, 1, 0, .30);
                for (let end of [-1, 1]) {
                    let z = end > 0 ? .20 : -.24, joint = side * end > 0 ? 4 : -4;
                    part(side * .11, .02, z, .08, .42, .09, 5, joint, .36);
                    part(side * .11, 0, z + .01, .09, .05, .10, 1, joint, .36);
                }
            }
            part(0, .25, -.36, .13, .29, .10, 2, 2, .52, .55); // tail
            part(0, .52, -.04, .38, .03, .32, 2); // blanket
            rider(.55, -.02);
            // Banner behind the rider carries the 2D display.
            part(0, .54, -.20, .41, .41, .03, 2);
            panel(0, .56, -.218, .37, .37);
            for (let side of [-1, 1]) {
                part(side * .20, .57, .06, .03, .05, .30, 1, -side, .75);
                part(side * .20, .55, -.08, .04, .08, .05, 8, -side, .75);
            }
        } else if (kind === 'pegasus') {
            // Scouts and flying units ride winged horses built like the
            // pony: the display lies flat on the rump (they hover) and
            // feathered wings rise from the withers. Scouts ride a white
            // horse with a bow; flying lancers a dark horse with yellow
            // (type color) mane, tail and wing tips and owner-colored cloth.
            let lancer = weapon === 'lance';
            let coat = lancer ? 1 : 6, accent = lancer ? 0 : 2, hoof = lancer ? 0 : 1;
            part(0, .28, -.02, .34, .24, .62, coat);
            part(0, .30, .26, .30, .22, .14, coat);
            part(0, .46, .30, .16, .24, .17, coat, 5, .46, 1, 0, .30); // neck
            part(0, .62, .42, .15, .14, .28, coat, 5, .46, .85, 0, .30); // head
            part(0, .60, .56, .12, .10, .08, lancer ? 0 : 1, 5, .46, 1, 0, .30); // muzzle
            part(0, .57, .27, .05, .14, .14, accent, 5, .46, 1, 0, .30); // mane (low: clear of the rider's shield)
            for (let side of [-1, 1]) {
                part(side * .05, .76, .36, .03, .07, .03, coat, 5, .46, 1, 0, .30); // ears
                part(side * .05, .69, .52, .03, .03, .01, 3, 5, .46, 1, 0, .30);
                for (let end of [-1, 1]) {
                    let z = end > 0 ? .20 : -.24, joint = side * end > 0 ? 4 : -4;
                    part(side * .11, .02, z, .08, .42, .09, coat, joint, .36);
                    part(side * .11, 0, z + .01, .09, .05, .10, hoof, joint, .36);
                }
                // Wings (joint 3 flaps them about the withers).
                part(side * .28, .47, .08, .26, .05, .28, coat, side * 3, .48);
                part(side * .50, .48, .04, .24, .04, .24, lancer ? 2 : 6, side * 3, .48, .6);
                part(side * .66, .49, lancer ? -.09 : .02, lancer ? .22 : .14, .04, lancer ? .22 : .16, lancer ? 0 : 6, side * 3, .48, .3, side * (lancer ? .64 : -.18));
            }
            part(0, .36, -.36, .07, .20, .06, accent, 2, .52); // tail
            part(0, .52, -.02, .38, .03, .32, 2); // blanket (owner color)
            if (lancer) part(0, .515, -.02, .40, .02, .34, 0); // its yellow trim
            rider(.55, -.02, lancer);
            panel(0, .555, -.26, .30, .30, true);
            if (lancer) {
                // Lance couched forward and a round shield.
                part(.20, .57, .30, .04, .04, .62, 5, -1, .75);
                part(.20, .57, .64, .065, .065, .08, 0, -1, .75, .2);
                part(.20, .555, .06, .09, .09, .05, 2, -1, .75);
                part(-.21, .55, .02, .05, .20, .20, 2, 1, .75);
                part(-.24, .60, .02, .02, .07, .07, 0, 1, .75);
            } else {
                // Short bow in the off hand and a quiver on the back.
                for (let k = -2; k <= 2; k++) part(-.22, .64 + k * .055, .06 - Math.abs(k) * .025, .035, .06, .035, 5, 1, .75);
                part(-.22, .64, .02, .012, .28, .012, 6, 1, .75); // string
                part(.10, .64, -.14, .07, .18, .07, 5);
                for (let k of [-1, 1]) part(.10 + k * .02, .76, -.14, .015, .06, .015, 6);
            }
        } else if (kind === 'bird') {
            part(0,.30,0,.30,.25,.64,1,0,0,.65);
            part(0,.49,.25,.25,.21,.26,0,0,0,.55);
            part(0,.51,.43,.11,.06,.22,8,0,0,.1); // beak
            for (let side of [-1,1]) {
                part(side*.10,.60,.37,.045,.025,.035,3);
                part(side*.35,.43,-.04,.48,.065,.40,1,side*3);
                for (let feather=0;feather<3;feather++) {
                    part(side*(.55+feather*.085),.42,-.12-feather*.10,.30,.045,.19,feather===0?0:2,side*3,0,.15);
                }
            }
            part(0,.30,-.39,.33,.06,.35,2,0,0,.15);
            statusPlate(.29,.30,.16,1,.04,.02); // breastplate display
            panel(0,.58,-.10,.43,.42,true);
        } else if (kind === 'mole') {
            part(0,.07,0,.67,.39,.73,0,0,0,.55);
            part(0,.14,.39,.32,.17,.28,1,5,.20,.12,0,.34); // snout sniffs
            for (let side of [-1,1]) part(side*.34,.025,.19,.24,.13,.43,2,side,.20,.62,side*.26);
            statusPlate(.33,.30,.15,1,.05,.02); // digging visor above the snout
            panel(0,.465,-.03,.48,.46,true);
        } else if (kind === 'serpent') {
            // Open roadster. The hood carries the square map symbol ahead of
            // the cockpit so the driver's flared cobra hood breaks the skyline.
            part(0,.18,0,.70,.23,1.04,1);
            part(0,.38,.02,.72,.10,1.02,2);
            part(0,.48,.265,.62,.12,.55,0,0,0,.9);
            panel(0,.605,.273,.48,.48,true);
            statusPlate(.26,.538,.19,1,.04,.02);
            for (let side of [-1,1]) {
                // Preserve the wheel gaps, hubs and fenders through the atlas handoff.
                for (let end of [-1,1]) {
                    cylinder(side*.414,.27,end*.32,.28,.14,1,true);
                    part(side*.486,.145,end*.32,.02,.25,.13,8);
                }
                part(side*.31,.48,-.22,.085,.19,.52,0,0,0,.6);
                part(side*.23,.32,.54,.12,.10,.045,3);
                part(side*.29,.222,-.523,.105,.122,.107,14); // recessed exhausts
                part(side*.18,.76,-.19,.10,.135,.29,0); // arms reaching to the yoke
                part(side*.18,.735,-.065,.105,.15,.08,1);
            }
            part(0,.78,-.060,.45,.07,.055,8);
            part(0,.48,-.29,.29,.48,.24,2,0,0,.90);
            part(0,.88,-.29,.42,.09,.27,8);
            // Rigid head assembly nods gently around the collar.
            function cobra(x,y,z,w,h,d,material,taper=1) {
                part(x,y+.20,z-.04,w,h,d,material,8,.96,taper,0,-.33);
            }
            cobra(0,.76,-.34,.27,.39,.14,0,2.1);
            cobra(0,1.15,-.34,.57,.13,.14,0,.62);
            cobra(0,.78,-.21,.17,.34,.15,13);
            cobra(0,1.03,-.19,.34,.25,.32,0,.78);
            cobra(0,1.01,-.04,.27,.12,.12,0,.85);
            for (let side of [-1,1]) {
                cobra(side*.105,1.14,-.045,.074,.075,.04,8);
                cobra(side*.105,1.145,-.023,.022,.065,.01,12);
                cobra(side*.085,.945,.005,.034,.07,.03,6,1.45);
            }
        } else if (kind === 'portal') {
            // Cloud endpoints: a stone gateway at the back of the tile whose
            // opening swirls (joint 7 turns rings in the gate's plane over
            // time) in the cloud's color around a dark core. The 2D display
            // lies on the flagstones in front, clear of the gate. Lower than
            // a tower, so the gate hides little of the tile behind it.
            part(0, 0, 0, .98, .08, .98, 10);
            part(0, .08, .48, .96, .02, .02, 2);
            panel(0, .085, .15, .66, .66, true, 0, 0, true);
            for (let side of [-1, 1]) {
                part(side * .37, .08, -.34, .17, .60, .22, 10);
                part(side * .37, .08, -.34, .21, .08, .26, 1);
                part(side * .37, .38, -.225, .05, .05, .02, 7); // glowing runes
                part(side * .37, .52, -.225, .05, .05, .02, 7);
            }
            part(0, .66, -.34, .94, .10, .26, 10); // lintel
            part(0, .76, -.34, .38, .06, .18, 2, 0, 0, .72);
            part(0, .68, -.205, .10, .06, .02, 7); // keystone rune
            part(0, .08, -.37, .58, .60, .04, 12); // the dark hole
            // The swirl fills the opening on both faces, so the portal's
            // color reads from behind too. `face` is +1 in front of the hole
            // (toward the display) and -1 behind it.
            let swirl = (face) => {
                let z0 = face > 0 ? -.335 : -.405;
                // Keep the openings at every level. Replacing these rings
                // with solid plates changes the whole gateway's brightness.
                // Square rings, outer to inner, alternately glowing and dark,
                // each turning at its own speed and direction.
                [[.22, 7, 1, 0], [.16, 12, -1, .5], [.11, 7, 1, 1.1], [.06, 7, -1, 1.9]].forEach(([h, surface, dir, speed], k) => {
                    let z = z0 + face * k * .008, t = .04, joint = dir * 7;
                    part(0, .38 + h - t, z, 2 * h, t, .03, surface, joint, .38, 1, 0, speed);
                    part(0, .38 - h, z, 2 * h, t, .03, surface, joint, .38, 1, 0, speed);
                    part(-h + t / 2, .38 - h, z, t, 2 * h, .03, surface, joint, .38, 1, 0, speed);
                    part(h - t / 2, .38 - h, z, t, 2 * h, .03, surface, joint, .38, 1, 0, speed);
                });
                part(0, .345, z0 + face * .035, .07, .07, .03, 7, -7, .38, 1, 0, 2.6); // bright core
            };
            swirl(1);
            swirl(-1);
            part(0, .08, -.205, .52, .012, .05, 7); // light spilling out, behind the display
            part(0, .08, -.475, .52, .012, .05, 7); // and out of the back
        } else if (kind === 'farm') {
            // Both farms share the timbered mine silhouette, with yellow rock
            // for energy and gray rock for A*. Brown borders frame the top icon.
            let rockSurface = weapon === 'astar' ? 10 : 8;
            part(0, 0, 0, .98, .06, .98, 5);
            part(0, .06, 0, .94, .14, .94, rockSurface);
            part(0, .20, -.06, .86, .22, .80, rockSurface, 0, 0, weapon === 'astar' ? .96 : .83);
            part(-.30, .20, .30, .20, .10, .20, rockSurface);
            // The portal and cart sit against the front of the rock, clear of its plinth.
            part(0, .06, .427, .32, .266, .10, 12);
            for (let side of [-1, 1]) part(side * .19, .06, .445, .065, .31, .092, 5);
            part(0, .34, .438, .46, .06, .105, 5);
            for (let side of [-1, 1]) part(side * .075, .06, .482, .028, .028, .046, 1);
            part(.318, .20, .388, .17, .105, .135, 1);
            part(.318, .305, .388, .155, .045, .12, 5);
            part(.311, .35, .39, .117, .061, .104, weapon === 'astar' ? 6 : 8, 0, 0, .53);
            panel(0, .425, -.06, .80, .80, true, 0, 0, true);
        } else if (kind === 'barrack' || kind === 'workshop') {
            // Outdoor workshops: a flat deck carrying the 2D display, the
            // unit in production is assembled on it (a separate object), and
            // the style's features stand along the back edge so they never
            // cover the display. Barracks follow their unit's style; worker
            // buildings are blocky yards with the tools of their trade.
            let style = weapon;
            let deckSurface = kind === 'workshop' ? 5 : 14;
            part(0, 0, 0, .98, .06, .98, 1);
            part(0, .06, 0, .94, .05, .94, deckSurface);
            part(0, .06, .47, .94, .03, .02, 2);
            part(0, .06, -.47, .94, .03, .02, 0);
            panel(0, .112, .09, .78, .78, true, 0, 0, true);
            if (kind === 'workshop') workshopSign();
            else if (style !== 'arcane') {
                // Two small utility sheds at the back corners. Dark flues
                // match the deck; only their upper collars carry the unit color.
                for (let side of [-1, 1]) {
                    part(side * .39, .11, -.37, .18, .35, .22, 14);
                    part(side * .39, .46, -.37, .20, .07, .24, 14, 0, 0, .8);
                    cylinder(side * .39, .51, -.37, .10, .68, 14);
                    cylinder(side * .39, 1.19, -.37, .15, .20, 0);
                    cylinder(side * .39, 1.391, -.37, .095, .004, 12);
                }
            }
            let backDetailsStart = positions.length;
            if (style === 'rural') {
                // Village smithy: a thatched lean-to over a bench and a rack.
                for (let side of [-1, 1]) part(side * .43, .11, -.42, .06, .56, .06, 5);
                part(0, .64, -.42, .98, .05, .16, 5);
                part(0, .69, -.43, 1.0, .08, .20, 13, 0, 0, .85);
                part(-.16, .11, -.42, .40, .18, .12, 5);
                part(-.24, .29, -.42, .12, .06, .09, 1); // anvil
                part(-.08, .29, -.42, .05, .09, .05, 6);
                for (let k = 0; k < 3; k++) {
                    part(.14 + k * .09, .11, -.445, .025, .40, .025, 5);
                    part(.14 + k * .09, .47, -.445, .05, .12, .02, 6, 0, 0, .2);
                }
                part(.43, .36, -.36, .02, .22, .12, 0); // banner
                for (let side of [-1, 1]) part(side * .44, .11, .44, .05, .12, .05, 5);
            } else if (style === 'castle') {
                // Keep yard: a crenellated curtain wall with a gate, corner
                // towers and owner flags.
                part(0, .11, -.43, .98, .42, .12, 10);
                for (let x of [-.30, -.10, .10, .30]) part(x, .53, -.43, .12, .10, .12, 10);
                part(0, .11, -.365, .22, .30, .02, 1); // gate
                part(0, .43, -.365, .16, .12, .02, 0); // heraldry
                for (let side of [-1, 1]) {
                    part(side * .40, .11, -.40, .20, .64, .20, 10);
                    part(side * .40, .75, -.40, .24, .06, .24, 1);
                    part(side * .40, .81, -.40, .025, .22, .025, 5);
                    part(side * .40 + side * .07, .93, -.40, .12, .08, .02, 2);
                    part(side * .44, .11, .44, .08, .10, .08, 10);
                }
            } else if (style === 'boss') {
                // War camp of the brutes: a dark spiked palisade, horned
                // pillars and fire braziers.
                part(0, .11, -.43, .98, .36, .12, 1);
                for (let x = -.42; x <= .43; x += .12) part(x, .47, -.43, .07, .20, .07, 6, 0, 0, .1);
                for (let side of [-1, 1]) {
                    part(side * .40, .11, -.40, .20, .56, .20, 1, 0, 0, .75);
                    part(side * .47, .60, -.40, .06, .24, .06, 6, 0, 0, .2);
                    part(side * .40, .67, -.40, .12, .06, .12, 8);
                    part(side * .44, .11, .44, .09, .16, .09, 6, 0, 0, .2);
                }
                part(0, .30, -.36, .18, .14, .02, 9); // war banner
            } else if (style === 'arcane') {
                // Elemental sanctum: an owner-colored border, crystal obelisks
                // and a glowing orb over an altar.
                part(0, .11, -.305, .80, .012, .025, 2);
                part(0, .11, .485, .80, .012, .025, 2);
                for (let side of [-1, 1]) {
                    part(side * .40, .11, .09, .025, .012, .80, 2);
                    part(side * .38, .11, -.40, .18, .10, .18, 10);
                    part(side * .38, .21, -.40, .16, .69, .16, 0, 0, 0, .68);
                    part(side * .38, .90, -.40, .14, .06, .14, 1);
                    part(side * .38, .96, -.40, .14, .43, .14, 7, 0, 0, .08);
                }
                part(0, .11, -.42, .30, .16, .14, 10);
                part(0, .27, -.42, .16, .65, .14, 10);
                part(0, .96, -.42, .20, .22, .16, 7, 0, 0, .5);
                part(0, .88, -.42, .42, .08, .12, 10);
            } else if (style === 'aerie') {
                // Aerie: a perch, a straw nest and hay for the mounts.
                part(.34, .11, -.40, .07, .62, .07, 5);
                part(.34, .66, -.40, .36, .04, .05, 5);
                part(-.28, .11, -.40, .32, .12, .26, 13);
                for (let x of [-.34, -.22]) part(x, .23, -.40, .07, .08, .07, 6);
                part(.05, .11, -.445, .02, .52, .02, 5);
                part(.12, .44, -.445, .12, .16, .02, 0);
                for (let side of [-1, 1]) part(side * .43, .11, .43, .10, .08, .10, 13);
            } else if (style === 'builder_spawner') {
                // A short crane and brick stack beneath the common timber sign.
                part(.30, .11, -.39, .07, .34, .07, 5);
                part(.10, .43, -.39, .48, .06, .09, 1);
                part(-.055, .30, -.39, .025, .13, .025, 1);
                part(-.055, .26, -.39, .07, .05, .04, 8);
                part(-.28, .11, -.36, .19, .10, .14, 9);
                part(-.28, .21, -.36, .16, .08, .10, 9);
                part(-.145,.11,-.36,.08,.20,.14,5);
                part(-.145,.31,-.36,.10,.055,.14,0);
            } else if (style === 'salvager') {
                // The worker feeds a pair of steel rollers. Sorted plates
                // collect in the tray on the far side.
                part(.045,.11,-.37,.19,.16,.19,1);
                for (let y of [.29,.42]) {
                    part(.045,y,-.37,.11,.09,.20,10);
                    part(.045,y+.01,-.263,.08,.07,.02,0);
                }
                part(.167,.18,-.37,.18,.04,.17,10);
                part(.286,.11,-.37,.17,.155,.20,5);
                for (let k=0;k<3;k++) part(.286,.27+k*.041,-.37,.155,.035,.16,k===2 ? 0 : 6);
                part(-.32,.11,-.39,.12,.12,.16,14);
                part(-.32,.22,-.39,.09,.12,.10,10,0,0,.65,.42);
            } else if (style === 'spawner') {
                // Stack of timber, splitting stump, cut log and work light.
                for (let row=0;row<3;row++) for (let k=0;k<3-row;k++) {
                    let x = -.245+(k-(2-row)/2)*.092;
                    part(x,.11+row*.085,-.385,.088,.084,.20,5);
                    part(x,.12+row*.085,-.281,.066,.062,.012,13);
                }
                part(.164,.11,-.37,.185,.115,.18,5);
                part(.164,.225,-.37,.17,.022,.17,13);
                part(.164,.247,-.37,.085,.045,.14,0);
                part(.32,.11,-.42,.045,.38,.04,1);
                part(.32,.49,-.42,.10,.12,.10,8);
                part(.32,.61,-.42,.12,.04,.12,1,0,0,.55);
            } else if (style === 'astar_spawner') {
                // Raised timber footing puts the pick level with the ore.
                part(.05,.11,-.37,.17,.06,.18,5);
                for (let side of [-1,1]) part(-.205,.11,-.37+side*.067,.37,.025,.025,1);
                for (let side of [-1,1]) part(-.21+side*.095,.13,-.37,.06,.085,.205,10);
                part(-.21,.19,-.37,.285,.10,.185,1,0,0,1.08);
                part(-.21,.29,-.37,.32,.035,.20,0);
                part(-.248,.325,-.37,.125,.09,.12,10,0,0,.55,.5);
                part(-.133,.325,-.37,.10,.032,.11,6);
                for (let x of [.21,.325]) {
                    part(x,.11,-.41,.03,.35,.03,5);
                    part(x,.46,-.41,.086,.055,.14,6,0,0,.5);
                }
            } else if (style === 'healer_spawner') {
                // Field hospital: a cot, a medicine shelf and a red cross sign.
                part(-.20, .11, -.38, .40, .10, .18, 5);
                part(-.20, .21, -.38, .38, .04, .16, 6);
                part(-.34, .25, -.38, .08, .05, .14, 6);
                part(.09, .11, -.44, .16, .32, .08, 5);
                part(.09, .20, -.40, .12, .04, .02, 9);
                part(.09, .30, -.40, .12, .04, .02, 3);
                part(.30, .11, -.44, .03, .25, .03, 5);
                part(.30, .36, -.43, .17, .24, .03, 6);
                part(.30, .45, -.41, .13, .05, .01, 9);
                part(.30, .395, -.41, .05, .16, .01, 9);
            } else if (style === 'research') {
                // A short optical bench. The eyepiece is at the standing
                // operator's eye line; a brass focus wheel sits below it.
                part(-.27,.11,-.41,.22,.45,.135,5);
                for (let k=0;k<3;k++) part(-.27,.145+k*.132,-.336,.185,.09,.03,[2,6,0][k]);
                part(.18,.11,-.37,.27,.15,.185,5);
                part(.18,.26,-.37,.31,.043,.20,0);
                part(.19,.30,-.37,.065,.09,.075,10);
                part(.18,.375,-.37,.25,.088,.09,1);
                part(.295,.35,-.37,.084,.14,.15,8);
                part(.344,.365,-.37,.02,.11,.125,3);
                part(.106,.307,-.31,.064,.06,.085,8);
            }
            if (kind === 'barrack' && style !== 'arcane') {
                // Reserve the rear corners for the sheds. Keep the smithy,
                // battlements, palisade or perch entirely in the center bay.
                for (let i = backDetailsStart; i < positions.length; i += 3) {
                    if (positions[i + 2] < 0) positions[i] *= .52;
                }
            }
        } else if (kind === 'mine') {
            // Resource tiles: the slab and 2D display as before, with ore at
            // the corners: glowing energy crystals, or A* rock with glints.
            part(0,0,0,.91,.30,.91,0);
            panel(0,.31,0,.98,.98,true);
            let energy = weapon !== 'astar';
            for (let x of [-.40, .40]) for (let z of [-.40, .40]) {
                if (energy) {
                    part(x, .21, z, .115, x*z>0 ? .31 : .22, .115, 7, 0, 0, .12, Math.PI/4);
                    part(x - Math.sign(x) * .06, .21, z, .06, .14, .06, 7, 0, 0, .3);
                } else {
                    part(x, .21, z, .15, .12, .15, 10, 0, 0, .74, x);
                    part(x, .33, z, .05, .05, .05, 6);
                }
            }
        } else {
            if (kind === 'tower') {
                const sub = weapon;
                // Build one stationary, turned pedestal. Adjacent bands
                // share a profile, with no hidden caps between them.
                const segments = simplified || sub === 'watch' || sub === 'elements' ? 8 : 12;
                function band(y0,r0,y1,r1,material) {
                    const base = positions.length/3;
                    for (let i=0;i<segments;i++) {
                        const a = (i+.5)*Math.PI*2/segments, x=Math.cos(a), z=Math.sin(a);
                        positions.push(x*r0,y0,z*r0,x*r1,y1,z*r1);
                        uvs.push(.5,0,.5,1);
                        details.push(material,11,0,0, material,11,0,0);
                        const j=base+2*i, k=base+2*((i+1)%segments);
                        indices.push(j,j+1,k,k,j+1,k+1);
                    }
                }
                band(0,.485,.10,.465,1);
                band(.10,.465,.17,.36,2);
                band(.17,.36,.44,.237,14);
                band(.44,.237,.505,.415,2);
                band(.505,.415,.55,.415,1);
                const deck=positions.length/3;
                for(let i=0;i<segments;i++) {
                    const a=(i+.5)*Math.PI*2/segments;
                    positions.push(.415*Math.cos(a),.55,.415*Math.sin(a));
                    uvs.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));
                    details.push(1,11,0,0);
                    if (i>=2) indices.push(deck,deck+i,deck+i-1);
                }
                // The raised cap carries the unmodified tile image. The atlas
                // includes transparent padding around the actual tower icon.
                if (sub === 'sniper') part(0,.55,-.308,.214,.54,.083,14,0,0,.79);
                else if (sub !== 'watch' && sub !== 'elements') part(0,.87,0,.175,.22,.175,14,0,0,.86);
                // Match the outline of the native icon. The multicolor
                // elements badge is rectangular, the other badges are round.
                if (sub === 'elements') part(0,1.088,0,.52,.032,.52,2);
                else cylinder(0,1.088,0,.755,.032,2);
                // drawTowerIcon centers its artwork two pixels up in the
                // 32px sprite, except for the laser's concentric circles.
                panel(0,1.126,sub === 'laser' ? 0 : .061,1.06,1.06,true,0,0,!localCap);

                // A pitched part is baked once into the same instanced mesh.
                // The pivot is the rear of the instrument, along local +Z.
                function tube(x,y,z,offset,length,width,material,pitch) {
                    const start = positions.length, c = Math.cos(pitch), s = Math.sin(pitch);
                    if (length <= .026) {
                        // Lenses are flush decals. Only their front face is visible.
                        const base = start / 3;
                        for (let [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
                            positions.push(x+dx*width/2,dy*width/2,offset+length);
                            details.push(material,0,0,0);
                            uvs.push(0,0);
                        }
                        indices.push(base,base+1,base+2,base,base+2,base+3);
                    } else part(x,-width/2,offset+length/2,width,width,length,material);
                    for (let i=start;i<positions.length;i+=3) {
                        const dy=positions[i+1], dz=positions[i+2];
                        positions[i+1]=y+c*dy+s*dz;
                        positions[i+2]=z+c*dz-s*dy;
                    }
                }
                // The same pivot, breech and forward axis make every head
                // read as a turret, including the ones with a crew.
                const sniper = sub === 'sniper', twin = sub === 'twin';
                const elemental = sub === 'water' || sub === 'ice' || sub === 'fire' || sub === 'poison';
                if (!sniper && sub !== 'laser' && sub !== 'elements' && sub !== 'watch') {
                    const width = twin ? .64 : .52;
                    part(0,.55,-.055,.38,.15,.34,10,0,0,.78);
                    part(0,.685,-.055,width,.20,.41,0,0,0,.76);
                    part(0,.682,-.055,width+.012,.05,.42,2);
                    for (let s of [-1,1]) part(s*.174,.55,.095,.105,.206,.181,14,0,0,.68);
                }
                // Shared armored manifold, element-colored reservoir and distinct outlets.
                if (elemental) {
                    part(0,.706,.231,.434,.179,.146,2);
                    part(0,.883,-.115,.331,.087,.241,0,0,0,.79);
                }
                function barrel(x,offset,length,diameter,material,pitch=0) {
                    tube(x,.802,.035,offset,length,diameter,material,pitch);
                }
                if (sniper) {
                    // Saddle, bent knees and hand grips straddle the central rail.
                    part(0,.55,-.13,.255,.115,.34,14);
                    part(0,.665,-.204,.18,.18,.135,2);
                    part(0,.845,-.185,.161,.14,.15,6);
                    part(0,.896,-.105,.157,.052,.025,1);
                    part(0,.973,-.18,.208,.082,.201,0,0,0,.77);
                    for (let s of [-1,1]) {
                        part(s*.109,.651,-.048,.088,.09,.225,1);
                        part(s*.115,.58,.059,.093,.132,.096,14);
                        part(s*.117,.777,-.08,.063,.071,.241,2);
                        part(s*.145,.55,.13,.076,.307,.157,0,0,0,.69);
                    }
                    barrel(0,0,.70,.093,1);
                    barrel(0,0,.24,.155,14);
                    barrel(0,.565,.145,.143,8);
                    barrel(0,.711,.018,.10,3);
                    tube(0,.913,-.035,0,.36,.078,14,0);
                    tube(0,.913,-.035,.36,.01,.067,3,0);
                } else if (sub === 'fire') {
                    // Furnace throat with two rising tongues above the burner.
                    for (let s of [-1,1]) part(s*.117,.878,.119,.122,s<0 ? .177 : .131,.131,7,0,0,.06);
                    tube(0,.791,.271,0,.167,.172,14,.22);
                    tube(0,.791,.271,.151,.078,.221,8,.22);
                    tube(0,.791,.271,.23,.012,.157,7,.22);
                } else if (sub === 'laser') {
                    // A stationary relay with four opposed sockets. The real
                    // links are drawn separately, at the core's center height.
                    part(0,.55,0,.43,.17,.43,14,0,0,.72);
                    part(0,.72,0,.32,.18,.32,0,0,0,.79,Math.PI/4);
                    for (let i=0;i<4;i++) {
                        const yaw=i*Math.PI/2, dx=Math.sin(yaw), dz=Math.cos(yaw);
                        part(dx*.295,.733,dz*.295,.172,.143,.36,1,0,0,1,yaw);
                        part(dx*.412,.719,dz*.412,.20,.17,.088,0,0,0,1,yaw);
                        part(dx*.48,.763,dz*.48,.101,.082,.022,7,0,0,1,yaw);
                    }
                } else if (sub === 'watch') {
                    // The lantern revolves inside a solid striped lighthouse gallery.
                    band(.55,.28,.67,.234,6);
                    band(.67,.234,.735,.234,9);
                    band(.735,.234,.78,.316,2);
                    band(.78,.316,.817,.316,1);
                    band(.817,.316,.817,.222,1);
                    band(.817,.222,1.016,.222,7);
                    band(1.016,.222,1.016,.316,1);
                    band(1.016,.316,1.09,.225,1);
                    for (let side of [-1,1]) part(side*.29,.817,0,.024,.199,.048,14);
                    part(0,.855,.241,.15,.123,.072,6,12);
                } else if (sub === 'sand') {
                    // Split chute carrying a single faceted stone.
                    for(let s of [-1,1]) barrel(s*.124,.04,.353,.081,5,.15);
                    part(0,.698,.29,.327,.072,.272,8);
                    part(0,.77,.323,.196,.165,.196,13,0,0,.59,Math.PI/4);
                    // Side feed keeps the hopper visible below the cap.
                    part(.23,.817,-.12,.105,.208,.10,0,0,0,2.2);
                    part(.23,1.022,-.12,.252,.038,.24,8);
                } else if (sub === 'water') {
                    for (let i=-1;i<=1;i++) {
                        const len=i===0 ? .245 : .165;
                        tube(i*.134,.802,.295,0,len,.098,1,0);
                        tube(i*.134,.802,.295,len,.014,.078,3,0);
                    }
                    } else if (sub === 'ice') {
                    barrel(0,.258,.208,.105,3);
                    for (let s of [-1,1]) {
                        tube(s*.133,.791,.298,0,.147,.084,1,.28);
                        part(s*.133,.85,.348,.113,.154,.118,7,0,0,.035,Math.PI/4);
                    }
                } else if (sub === 'poison') {
                    // Paired pressure vessels feed the central chemical valve.
                    for(let s of [-1,1]) {
                        part(s*.173,.801,-.097,.125,.182,.172,7,0,0,.85);
                        part(s*.173,.983,-.097,.12,.046,.16,1);
                    }
                    tube(0,.79,.292,0,.158,.146,1,.46);
                    tube(0,.79,.292,.159,.02,.107,7,.46);
                } else if (sub === 'elements') {
                    // Four bands carry the element colors without intersecting shards.
                    band(.55,.275,.635,.337,1);
                    band(.635,.337,.734,.337,9);
                    band(.734,.337,.833,.337,8);
                    band(.833,.337,.932,.337,11);
                    band(.932,.337,1.031,.337,3);
                    band(1.031,.337,1.09,.251,1);
                } else {
                    if (twin) {
                        for (let x of [-.185,.185]) {
                            barrel(x,0,.49,.114,1);
                            barrel(x,.365,.106,.15,2);
                            barrel(x,.491,.014,.08,3);
                        }
                    } else {
                        // Stubby stepped head with two side pivots.
                        barrel(0,.02,.275,.171,14);
                        barrel(0,.28,.117,.148,1);
                        barrel(0,.398,.014,.094,3);
                        for (let s of [-1,1]) {
                            part(s*.207,.681,.123,.119,.242,.244,2,0,0,.72);
                            tube(s*.207,.802,.237,0,.019,.082,8,0);
                        }
                    }
                }
            } else if (kind === 'item') {
                part(0, 0, 0, 1, .12, 1, 1);
                part(0, .12, 0, .84, .075, .84, 2);
                if (weapon === 'house') {
                    // Walls and eaves stay below the roof panel, or they hide it.
                    part(0,.195,0,.78,.40,.72,0,0,0,.92); // walls
                    part(0,.52,0,.92,.10,.84,2); // eaves
                    part(0,.195,.362,.224,.30,.048,1); // recessed door
                    part(0,.195,.406,.324,.051,.121,10); // stone stoop
                    part(0,.469,.38,.31,.05,.104,5);
                    for (let side of [-1,1]) {
                        part(side*.25,.308,.355,.163,.147,.044,1);
                        part(side*.25,.33,.379,.114,.10,.014,8);
                    }
                    panel(0,.63,0,.86,.78,true,0,0,true);
                    // Front/lower-right corner, fully inside the tapered walls.
                    // Start at roof height so no pipe protrudes below the eaves.
                    cylinder(.25, .62, .22, .14, .37, 10);
                    cylinder(.25, .97, .22, .20, .08, 10);
                    cylinder(.25, 1.051, .22, .12, .004, 12);
                } else {
                    part(0, .20, 0, .69, .47, .69, 0, 0, 0, .8);
                    panel(0, .85, 0, .96, .96, true, 0, 0, true);
                    for (let side of [-1, 1]) part(side * .40, .22, 0, .09, .62, .72, 2);
                }
            }
        }

        // Large, low-poly equipment. Humanoid weapons share the dominant arm's
        // joint so the existing attack/work poses swing the complete silhouette.
        let handJoint = kind === 'bird' || kind === 'mole' ? 0 : -1;
        let handPivot = kind === 'bird' || kind === 'mole' ? 0 : .65;
        let equipmentYaw = humanoid ? Math.PI * .5 : 0;
        let wp = (x, y, z, sx, sy, sz, surface = 1, joint = handJoint, pivot = handPivot, taper = 1) =>
            part(x, y, z, sx, sy, sz, surface, joint, pivot, taper, equipmentYaw);
        if (kind === 'rider' || kind === 'pegasus') {
            // Mounted and floating roles carry their equipment in the body above.
        } else if (weapon === 'sword') {
            wp(.40,.25,.15,.07,.32,.07,1); wp(.40,.61,.15,.15,.58,.045,1,handJoint,handPivot,.25);
            wp(.40,.35,.15,.36,.07,.07,2);
        } else if (weapon === 'king_sword') {
            wp(.47,.32,.16,.10,.48,.08,2); wp(.47,.71,.16,.21,.66,.055,1,handJoint,handPivot,.18);
            wp(.47,.46,.16,.57,.09,.075,2); wp(.47,1.05,.16,.12,.12,.07,3,handJoint,handPivot,.05);
        } else if (weapon === 'dual_blades') {
            for (let side of [-1,1]) {
                let joint = -side;
                wp(side*.38,.29,.14,.055,.25,.055,2,joint,.65); wp(side*.38,.59,.14,.105,.46,.035,1,joint,.65,.18);
            }
        } else if (weapon === 'great_axe') {
            wp(.45,.37,.14,.09,.86,.075,5); wp(.45,.83,.14,.60,.25,.09,1); wp(.68,.83,.14,.20,.38,.055,1,handJoint,handPivot,.15);
        } else if (weapon === 'warhammer') {
            wp(.43,.34,.15,.11,.78,.08,5); wp(.43,.78,.15,.62,.25,.13,1); wp(.43,.78,.245,.30,.16,.055,2);
        } else if (/_staff$/.test(weapon) && kind === 'mage') {
            // Large staff heads stay attached to the casting hand at every LOD.
            wp(.40,.06,.15,.06,.91,.06,5);
            if (weapon === 'water_staff') {
                for (let z of [.05,.25]) wp(.40,.92,z,.07,.24,.07,7);
                wp(.40,.92,.15,.26,.06,.07,2);
            } else if (weapon === 'laser_staff') wp(.40,.96,.15,.38,.085,.09,7);
            else if (weapon === 'poison_staff') wp(.40,.95,.15,.23,.16,.20,7,handJoint,handPivot,.72);
            else if (weapon === 'ice_staff') wp(.40,.94,.15,.15,.35,.15,7,handJoint,handPivot,.05);
            else wp(.40,.94,.15,.10,.22,.10,7,handJoint,handPivot,2.4);
        } else if (weapon === 'hammer') {
            wp(.40,.35,.13,.09,.70,.07,5); wp(.40,.73,.13,.55,.23,.11,1); wp(.40,.73,.21,.28,.13,.05,2);
        } else if (weapon === 'pickaxe' || weapon === 'axe') {
            // Tool heads are built along the hand's forward axis (z): the
            // yaw of `wp` turns a box, not its offset. Blades point away
            // from the shaft. A* collectors carry a pickaxe, energy an axe.
            let tool = (y, z, sy, sz, surface) => part(.40, y, z, .065, sy, sz, surface, handJoint, handPivot);
            wp(.40,.35,.13,.08,.75,.065,5);
            if (weapon === 'axe') {
                tool(.96, .13, .12, .10, 1); // eye around the top of the shaft
                tool(.945, .23, .15, .10, 1);
                tool(.925, .31, .19, .07, 1);
                tool(.905, .37, .23, .06, 6); // cutting edge, tallest and outermost
                tool(.98, .04, .08, .07, 1); // poll
            } else {
                tool(.97, .13, .10, .18, 1);
                for (let side of [-1, 1]) {
                    tool(.975, .13 + side * .16, .08, .14, 1);
                    tool(.965, .13 + side * .26, .06, .08, 6);
                    tool(.95, .13 + side * .32, .04, .05, 6); // points
                }
            }
        } else if (weapon === 'cutter') {
            wp(.40,.35,.14,.12,.47,.075,2); wp(.40,.65,.14,.44,.35,.075,1); wp(.40,.65,.19,.24,.23,.035,3);
        } else if (kind === 'wingworker' && weapon === 'healer_staff') {
            // A staff topped with a red cross and a medic bag on the hip.
            part(.34, .08, .12, .04, .80, .04, 5, -1, .62);
            part(.34, .84, .12, .058, .20, .058, 9, -1, .62);
            part(.34, .90, .12, .046, .062, .19, 9, -1, .62);
            part(-.31, .16, .06, .10, .14, .18, 6);
            part(-.31, .21, .152, .012, .06, .02, 9);
            part(-.31, .21, .152, .012, .02, .07, 9);
        } else if (kind === 'wingworker') {
            // A glowing sample flask and a notebook.
            part(.34, .24, .16, .13, .14, .13, 7, -1, .62);
            part(.34, .38, .16, .06, .06, .06, 6, -1, .62);
            part(.34, .44, .16, .08, .02, .08, 1, -1, .62);
            part(-.34, .22, .12, .05, .18, .15, 2, 1, .62);
            part(-.31, .225, .12, .02, .16, .13, 6, 1, .62);
        } else if (weapon === 'talons') {
            // Flying fighters carry slim forward blades on top of their wings.
            for (let side of [-1,1]) {
                let joint = side * 3;
                wp(side*.38,.51,.13,.12,.09,.66,2,joint,0); wp(side*.38,.51,.50,.08,.12,.28,1,joint,0,.08);
            }
        } else if (weapon === 'claws') {
            for (let side of [-1,1]) for (let claw of [-1,0,1]) wp(side*.38 + claw*.045,.05,.38,.035,.06,.38,6,0,0,.05);
        }
        // Separate face vertices keep the intentionally faceted silhouette.
        // Once per cached mesh, discard only faces sealed inside another
        // rigid block. Keep exposed trim at every angle, regardless of size.
        // Some rigs reshape their parts after emission, so verify final bounds.
        if (solids?.length) {
            const boxes = solids.filter(b => {
                const i = b.base*3;
                return positions[i] === b.x0 && positions[i+2] === b.z1 &&
                    positions[i+6] === b.x1 && positions[i+7] === b.y1 &&
                    positions[i+12] === b.x1 && positions[i+14] === b.z0 &&
                    positions[i+15] === b.x0 && positions[i+1] === b.y0;
            });
            for (const a of boxes) for (const b of boxes) {
                if (a === b) continue;
                const x = a.x0 >= b.x0 && a.x1 <= b.x1;
                const y = a.y0 >= b.y0 && a.y1 <= b.y1;
                const z = a.z0 >= b.z0 && a.z1 <= b.z1;
                if (x && y && a.z1 >= b.z0 && a.z1 < b.z1) indices.fill(-1,a.start,a.start+6);
                if (x && y && a.z0 <= b.z1 && a.z0 > b.z0) indices.fill(-1,a.start+6,a.start+12);
                if (y && z && a.x0 <= b.x1 && a.x0 > b.x0) indices.fill(-1,a.start+12,a.start+18);
                if (y && z && a.x1 >= b.x0 && a.x1 < b.x1) indices.fill(-1,a.start+18,a.start+24);
                if (x && z && a.y1 >= b.y0 && a.y1 < b.y1) indices.fill(-1,a.start+24,a.start+30);
            }
            indices = indices.filter(i=>i>=0);
        }
        if (miniature) {
            // Flatten the same resting mesh used by the close production preview.
            // Child joints must not inherit the parent's animation or atlas panels.
            const child = createFigureData(proceduralKind(miniature), simplified);
            const { x, y, z, yaw } = workshopMiniature(miniature.parent);
            const c = Math.cos(yaw), s = Math.sin(yaw), offset = positions.length / 3;
            for (let i = 0; i < child.positions.length / 3; i++) {
                const dx = child.positions[i*3] * miniature.scaleX;
                const dz = child.positions[i*3+2] * miniature.scaleZ;
                positions.push(x + (dx*c + dz*s)/miniature.parentWidth,
                    y + child.positions[i*3+1] * miniature.scaleY/miniature.parentHeight,
                    z + (dz*c - dx*s)/miniature.parentWidth);
                const surface = child.details[i*4];
                details.push(surface === 4 || surface === 15 ? 2 : surface, 0, 0, 0);
                uvs.push(child.uvs[i*2], child.uvs[i*2+1]);
            }
            for (const index of child.indices) indices.push(offset + index);
        }
        normals = computeNormals(positions, indices);
        return { positions, normals, indices: new Uint32Array(indices), uvs, details: new Float32Array(details) };
    }

    // Animation rig of a procedural kind (shader uniform).
    // Rigs 4-7 hover while idle: birds, winged horses (5), flying workers (6).
    const FIGURE_RIGS = { figure: 0, heavy: 0, knight: 0, ogre: 0, worker: 1, mage: 2, rider: 3, bird: 4, pegasus: 5,
        wingworker: 6, jetworker: 6, mole: 8, serpent: 9 };
    function figureRig(kind) {
        let rig = FIGURE_RIGS[kind.slice(0, kind.indexOf(':') < 0 ? kind.length : kind.indexOf(':'))];
        return rig === undefined ? 10 : rig;
    }

    // proceduralKind depends only on these four inputs; memoize it because it
    // runs (with several regex tests) for every object in every frame.
    const proceduralKindCache = new Map();
    const lodMeshKeys = new Map();
    // Figure detail level (0 full, 1 simplified, 2 far) from the on-screen
    // size in pixels, with hysteresis around each threshold.
    function figureLodLevel(previous, pixels) {
        let level1 = previous >= 1 ? pixels < 70 : pixels < 64;
        if (!level1) return 0;
        return (previous >= 2 ? pixels < 44 : pixels < 40) ? 2 : 1;
    }
    if (typeof window !== 'undefined') window.figureLodLevel = figureLodLevel;
    function proceduralKind(object) {
        if (object.modelCandidates && object.modelCandidates.length) return null;
        let key = object.modelKey || '';
        let flags = (object.isFlying ? 1 : 0) | (object.isWorker ? 2 : 0);
        let byKey = proceduralKindCache.get(key);
        if (!byKey) {
            if (proceduralKindCache.size > 512) proceduralKindCache.clear();
            proceduralKindCache.set(key, byKey = new Map());
        }
        let weapon = String(object.weaponType || '');
        let slots = byKey.get(weapon);
        if (!slots) byKey.set(weapon, slots = [undefined, undefined, undefined, undefined]);
        let kind = slots[flags];
        if (kind === undefined) kind = slots[flags] = computeProceduralKind(key, weapon, !!object.isFlying, !!object.isWorker);
        return kind;
    }
    function computeProceduralKind(key, weaponType, isFlying, isWorker) {
        let object = { weaponType, isFlying, isWorker };
        if (key === 'unit_snake') return 'serpent:engine';
        if (key.startsWith('unit_')) {
            let weapon = String(object.weaponType || '');
            let type = key.slice(5);
            if (weapon.startsWith('yard_')) return 'crew:' + weapon.slice(5);
            if (type === 'scout') return 'pegasus:bow';
            if (type === 'flying') return 'pegasus:lance';
            if (type === 'healer_unit') return weapon === 'cot' ? 'patient:cot' : 'wingworker:healer_staff';
            if (type === 'researcher_unit') return 'wingworker:research_orb';
            if (type === 'collector' || type === 'astar_collector') return `jetworker:${weapon || (type === 'collector' ? 'axe' : 'pickaxe')}`;
            if (object.isFlying || /flying/.test(type)) return `bird:${weapon || 'talons'}`;
            if (type === 'mole') return `mole:${weapon || 'claws'}`;
            if (type === 'king') return `heavy:${weapon || 'king_sword'}`;
            if (/boss|giant/.test(type)) return `ogre:${weapon || 'great_axe'}`;
            if (/tank|heavy/.test(type)) return `knight:${weapon || 'warhammer'}`;
            if (type === 'fast') return 'rider:dual_blades';
            if (/_resistant$/.test(type)) return `mage:${/_staff$/.test(weapon) ? weapon : 'fire_staff'}`;
            if (object.isWorker || /builder|collect|salvag|heal|astar|research/.test(type)) return `worker:${weapon || 'hammer'}`;
            return `figure:${weapon || 'sword'}`;
        }
        if (key.startsWith('tower_cloud')) return 'portal';
        if (key.startsWith('tower_')) {
            let t = key.slice(6);
            return t === 'smg' ? 'tower:twin' : t === 'sniper' ? 'tower:sniper' : t === 'laser' ? 'tower:laser'
                : t === 'fire' ? 'tower:fire' : t === 'water' ? 'tower:water' : t === 'ice' ? 'tower:ice'
                : t === 'poison' ? 'tower:poison' : t === 'sand_gun' ? 'tower:sand' : t === 'elements' ? 'tower:elements'
                : t === 'watch_tower' ? 'tower:watch' : 'tower';
        }
        if (key.startsWith('barrack_')) {
            let unit = key.slice(8);
            if (unit === 'boss') return 'barrack:boss';
            if (unit === 'tank' || unit === 'king') return 'barrack:castle';
            if (/_resistant$/.test(unit)) return 'barrack:arcane';
            if (unit === 'flying' || unit === 'scout') return 'barrack:aerie';
            return 'barrack:rural';
        }
        if (key.startsWith('spawner_')) {
            let type = key.slice(8);
            return WORKSHOP_TYPES.has(type) ? `workshop:${type}` : 'workshop:builder_spawner';
        }
        if (key === 'item_house') return 'item:house';
        if (key === 'item_farm') return 'farm:energy';
        if (key === 'item_astar_farm') return 'farm:astar';
        if (key.startsWith('item_')) return /relay|cloud|energy/.test(key) ? 'item:relay' : 'item';
        if (key.includes('_mine_')) return key.startsWith('astar') ? 'mine:astar' : 'mine:energy';
        return null;
    }
    const WORKSHOP_TYPES = new Set(['spawner', 'astar_spawner', 'salvager', 'builder_spawner', 'healer_spawner', 'research']);

    // Where barracks and worker yards show the unit in production: a small
    // miniature among the features along the back edge (model units of the
    // building model; y is the top of the furniture it stands on, or the
    // deck at .112), turned a little toward the yard's center.
    const WORKSHOP_MINIATURES = {
        rural: { x: -.0052, y: .29, z: -.42, yaw: -.3 }, // on the smithy bench, by the anvil
        castle: { x: 0, y: .53, z: -.43, yaw: 0 }, // on the battlements above the gate
        boss: { x: -.0884, y: .112, z: -.30, yaw: .3 }, // before the palisade
        arcane: { x: .22, y: .112, z: -.34, yaw: -.3 }, // beside the altar
        aerie: { x: .1768, y: .70, z: -.40, yaw: -.3 }, // on the perch
        builder_spawner: { x: -.28, y: .29, z: -.36, yaw: 1.1, mode: 2 }, // on the brick stack
        salvager: { x: -.115, y: .112, z: -.37, yaw: Math.PI/2, job: 'yard_scrap' },
        spawner: { x: .015, y: .112, z: -.37, yaw: Math.PI/2, job: 'yard_timber' },
        astar_spawner: { x: .05, y: .17, z: -.37, yaw: -Math.PI/2, job: 'yard_ore' },
        healer_spawner: { x: -.20, y: .25, z: -.38, yaw: 0 }, // on the cot
        research: { x: -.005, y: .112, z: -.37, yaw: Math.PI/2, job: 'yard_scope' },
        default: { x: 0, y: .112, z: -.30, yaw: 0 }
    };
    function workshopMiniature(modelKey) {
        let kind = proceduralKind({ modelKey });
        let style = kind && kind.includes(':') ? kind.split(':')[1] : '';
        return WORKSHOP_MINIATURES[style] || WORKSHOP_MINIATURES.default;
    }

    function createMesh(gl, positions, normals, indices, uvs) {
        let vertexCount = positions.length / 3;
        let vertexStride = uvs ? 8 : 6;
        let interleaved = new Float32Array(vertexCount * vertexStride);
        for (let i = 0; i < vertexCount; i++) {
            let dst = i * vertexStride;
            interleaved[dst] = positions[i * 3];
            interleaved[dst + 1] = positions[i * 3 + 1];
            interleaved[dst + 2] = positions[i * 3 + 2];
            interleaved[dst + 3] = normals[i * 3];
            interleaved[dst + 4] = normals[i * 3 + 1];
            interleaved[dst + 5] = normals[i * 3 + 2];
            if (uvs) {
                interleaved[dst + 6] = uvs[i * 2];
                interleaved[dst + 7] = uvs[i * 2 + 1];
            }
        }

        let vao = gl.createVertexArray();
        let vbo = gl.createBuffer();
        let ebo = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        let strideBytes = vertexStride * 4;
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, strideBytes, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, strideBytes, 12);
        if (uvs) {
            gl.enableVertexAttribArray(2);
            gl.vertexAttribPointer(2, 2, gl.FLOAT, false, strideBytes, 24);
        }
        gl.bindVertexArray(null);
        let bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        for (let i = 0; i < positions.length; i++) {
            let axis = i % 3;
            bounds[axis] = Math.min(bounds[axis], positions[i]);
            bounds[axis + 3] = Math.max(bounds[axis + 3], positions[i]);
        }
        return { vao, indexCount: indices.length, hasUv: !!uvs, positions, indices, bounds, uvs };
    }

    function createCubeData() {
        let positions = new Float32Array([
            -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0.5, -0.5, 1, 0.5,
            0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, -0.5, 0.5, 1, -0.5,
            -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0.5, -0.5, 1, -0.5,
            0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, -0.5, 0.5, 1, 0.5,
            -0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, -0.5, -0.5, 1, -0.5,
            -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5
        ]);
        let normals = new Float32Array([
            0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
            0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
            -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
            1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
            0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
            0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0
        ]);
        let indices = new Uint32Array([
            0, 1, 2, 0, 2, 3,
            4, 5, 6, 4, 6, 7,
            8, 9, 10, 8, 10, 11,
            12, 13, 14, 12, 14, 15,
            16, 17, 18, 16, 18, 19,
            20, 21, 22, 20, 22, 23
        ]);
        let uvs = new Float32Array([
            0, 1, 1, 1, 1, 0, 0, 0,
            0, 1, 1, 1, 1, 0, 0, 0,
            0, 1, 1, 1, 1, 0, 0, 0,
            0, 1, 1, 1, 1, 0, 0, 0,
            0, 1, 1, 1, 1, 0, 0, 0,
            0, 0, 0, 0, 0, 0, 0, 0
        ]);
        return { positions, normals, indices, uvs };
    }

    function createPlaneData() {
        return {
            positions: new Float32Array([
                -0.5, 0, -0.5,
                0.5, 0, -0.5,
                0.5, 0, 0.5,
                -0.5, 0, 0.5
            ]),
            normals: new Float32Array([
                0, 1, 0,
                0, 1, 0,
                0, 1, 0,
                0, 1, 0
            ]),
            uvs: new Float32Array([
                0, 1,
                1, 1,
                1, 0,
                0, 0
            ]),
            indices: new Uint32Array([0, 1, 2, 0, 2, 3])
        };
    }

    function createCylinderData(segments = 20) {
        let ringSegments = Math.max(6, Math.floor(segments || 20));
        let positions = [];
        let normals = [];
        let uvs = [];
        let indices = [];

        for (let i = 0; i <= ringSegments; i++) {
            let t = i / ringSegments;
            let angle = t * Math.PI * 2;
            let cos = Math.cos(angle);
            let sin = Math.sin(angle);
            positions.push(cos * 0.5, 0, sin * 0.5);
            normals.push(cos, 0, sin);
            uvs.push(t, 1);
            positions.push(cos * 0.5, 1, sin * 0.5);
            normals.push(cos, 0, sin);
            uvs.push(t, 0);
        }

        for (let i = 0; i < ringSegments; i++) {
            let base = i * 2;
            indices.push(base, base + 1, base + 2);
            indices.push(base + 1, base + 3, base + 2);
        }

        let topCenterIndex = positions.length / 3;
        positions.push(0, 1, 0);
        normals.push(0, 1, 0);
        uvs.push(0.5, 0.5);
        for (let i = 0; i <= ringSegments; i++) {
            let t = i / ringSegments;
            let angle = t * Math.PI * 2;
            let cos = Math.cos(angle);
            let sin = Math.sin(angle);
            positions.push(cos * 0.5, 1, sin * 0.5);
            normals.push(0, 1, 0);
            uvs.push(cos * 0.5 + 0.5, sin * 0.5 + 0.5);
        }
        for (let i = 0; i < ringSegments; i++) {
            let rimA = topCenterIndex + 1 + i;
            let rimB = topCenterIndex + 2 + i;
            indices.push(topCenterIndex, rimA, rimB);
        }

        let bottomCenterIndex = positions.length / 3;
        positions.push(0, 0, 0);
        normals.push(0, -1, 0);
        uvs.push(0, 0);
        for (let i = 0; i <= ringSegments; i++) {
            let t = i / ringSegments;
            let angle = t * Math.PI * 2;
            let cos = Math.cos(angle);
            let sin = Math.sin(angle);
            positions.push(cos * 0.5, 0, sin * 0.5);
            normals.push(0, -1, 0);
            uvs.push(0, 0);
        }
        for (let i = 0; i < ringSegments; i++) {
            let rimA = bottomCenterIndex + 1 + i;
            let rimB = bottomCenterIndex + 2 + i;
            indices.push(bottomCenterIndex, rimB, rimA);
        }

        return {
            positions: new Float32Array(positions),
            normals: new Float32Array(normals),
            uvs: new Float32Array(uvs),
            indices: new Uint32Array(indices)
        };
    }

    // The figure vertex shader's pose, for picking. Mirrors its joints,
    // rigs and animation modes (see the figure program).
    function poseFigureVertex(out, x, y, z, details, i, phase, move, mode, rig, time = 0) {
        const surface = details[i * 4], joint = details[i * 4 + 1], pivot = details[i * 4 + 2];
        const pivotZ = surface === 4 ? 0 : details[i * 4 + 3];
        const aj = Math.abs(joint), sj = Math.sign(joint), ox = x, oy = y;
        let angle = 0;
        if (aj === 1) {
            angle = Math.sin(phase) * move * joint * .65;
            if (mode === 1) angle = Math.sin(phase) * 1.15;
            else if (mode === 2) angle = joint === -1 ? -.45 + Math.sin(phase) * 1.05 : Math.sin(phase + 1.4) * .18;
            else if (mode === 3) angle = Math.sin(phase + sj * 1.2) * .72;
            else if (mode === 4) angle = Math.sin(phase * 1.7) * (joint < 0 ? .72 : .22);
            else if (mode === 5) angle = (.28 + Math.sin(phase * .55) * .22) * sj;
            else if (mode === 6) angle = Math.sin(phase * .8 + (joint > 0 ? 0 : 1.8)) * .48;
            else if (mode === 7) angle = rig === 1 ? (pivot < .45 ? -1.35 * move : -.45 * move) : (pivot < .45 ? 0 : Math.sin(phase * .5 + sj) * .07 * move);
        } else if (joint === 2) {
            angle = Math.sin(phase + y * 3) * move * .10;
            if (mode === 1) angle = -Math.sin(phase) * .16;
            else if (mode >= 2 && mode <= 6) angle = 0;
            else if (mode === 7) angle = Math.sin(phase * .7 + y * 2) * .05 * move;
        } else if (aj === 4) {
            angle = mode === 1 ? Math.sin(phase) * .35 * sj : mode === 7 ? 0 : Math.sin(phase * 1.2) * move * sj * .75;
        } else if (joint === 9) {
            angle = -.315 + Math.sin(phase*.45)*.375;
        } else if (joint === 10) {
            angle = Math.sin(phase*.64)*.105;
        } else if (joint === 8) {
            angle = Math.sin(time * 3) * .065;
        } else if (joint === 5) {
            const t = Math.max(0, Math.min(1, (Math.sin(phase * .35) - .1) / .7));
            if (mode === 7) angle = (rig === 8 ? (.5 + .5 * Math.sin(phase * 3)) * .3 : t * t * (3 - 2 * t) * 1.05) * move;
            else if (mode === 1) angle = -Math.sin(phase) * .35;
            else angle = Math.sin(phase * 2) * .05 * move;
        }
        const py = y - pivot, pz = z - pivotZ;
        y = Math.cos(angle) * py - Math.sin(angle) * pz + pivot;
        z = Math.sin(angle) * py + Math.cos(angle) * pz + pivotZ;
        if (joint === 12) {
            const a = time * 2.4, oldX = x;
            x = oldX * Math.cos(a) - z * Math.sin(a);
            z = oldX * Math.sin(a) + z * Math.cos(a);
        } else if (aj === 3) {
            const root = pivot > 0 ? pivot : .43;
            const scale = mode === 5 ? .72 : mode === 6 ? .34 : mode === 1 ? .8 : mode === 7 ? .3 : .48;
            const wing = Math.sin(phase) * sj * scale;
            x = Math.cos(wing) * ox - Math.sin(wing) * (oy - root);
            y = Math.sin(wing) * ox + Math.cos(wing) * (oy - root) + root;
        } else if (aj === 6) {
            const spin = phase * .8 * sj, px = x;
            x = Math.cos(spin) * px - Math.sin(spin) * z;
            z = Math.sin(spin) * px + Math.cos(spin) * z;
        }
        if (mode === 1) z += Math.sin(phase) * .16;
        if (mode === 2) y -= Math.max(0, Math.sin(phase)) * .035;
        if (mode === 5) y += (Math.sin(phase * .55) + 1) * .035;
        if (mode === 6) y += Math.sin(phase * .8 + ox * 2) * .018;
        if (mode === 7) {
            if (rig === 1) y -= .19 * move;
            else if (rig >= 4 && rig <= 7) y += Math.sin(phase) * .03;
            else y *= 1 + Math.sin(phase * .5) * .014 * move;
        } else y += Math.abs(Math.sin(phase)) * move * .018;
        out[0] = x; out[1] = y; out[2] = z;
    }

    // Floats per model instance: matrix (16), color, alpha, shape/move,
    // side angle/phase, side color, light and the panel's atlas layer.
    const INSTANCE_STRIDE = 28;

    // COLOR_ATTACHMENT0/1 and NONE; fixed WebGL2 enum values.
    const SCENE_DRAW_BUFFERS_COLOR = [0x8CE0, 0];
    const SCENE_DRAW_BUFFERS_WITH_DEPTH = [0x8CE0, 0x8CE1];
    const SHADOW_DRAW_BUFFERS = [0];

    // The walkable deck, not the building's rear decorations. Heights are in
    // model space and match the horizontal panels in createFigureData.
    function walkSurfaceModelHeight(key) {
        if (key.startsWith('barrack_') || key.startsWith('spawner_')) return .112;
        if (key.startsWith('tower_cloud')) return .085;
        if (key === 'item_farm' || key === 'item_astar_farm') return .425;
        if (key.startsWith('gold_mine_') || key.startsWith('astar_mine_')) return .31;
        return 0;
    }

    // Smooth ramps at the tile edges, with a broad flat center. The GPU uses
    // this same curve at the interpolated unit position, even on reused frames.
    function walkSurfaceRamp(x, z) {
        let ramp = v => {
            let t = Math.max(0, Math.min(1, (.5 - Math.abs(v - Math.floor(v) - .5)) / .18));
            return t * t * (3 - 2 * t);
        };
        return ramp(x) * ramp(z);
    }

    class Defence3Renderer3D {
        updateWalkSurfaces(snapshot) {
            let next = new Map();
            const width = Math.max(1, snapshot.worldWidth | 0);
            const add = objects => {
                if (!objects) return;
                for (let o of objects) {
                    // Remembered structures are deliberately unselectable, but
                    // still have a floor. Placement previews have neither flag.
                    if (!o.pickSource && !o.historyGhost) continue;
                    let deck = walkSurfaceModelHeight(o.modelKey || '');
                    if (!deck) continue;
                    let x = Math.floor(o.x), z = Math.floor(o.z);
                    if (x < 0 || z < 0 || x >= width || z >= snapshot.worldHeight) continue;
                    let key = z * width + x;
                    let height = Math.max(0, (o.y || 0) + deck * o.scaleY);
                    next.set(key, Math.max(next.get(key) || 0, height));
                }
            };
            if (!snapshot.flat2d) {
                add(snapshot.staticLayer && snapshot.staticLayer.objects);
                add(snapshot.objects);
            }
            let previous = this.walkSurfaces;
            if (this.walkSurfaceWorldWidth === width && previous && previous.size === next.size
                && [...next].every(([key, height]) => previous.get(key) === height)) return;
            this.walkSurfaces = next;
            this.walkSurfaceWorldWidth = width;
            let minX = width, minZ = snapshot.worldHeight, maxX = 0, maxZ = 0;
            for (let key of next.keys()) {
                let x = key % width, z = Math.floor(key / width);
                minX = Math.min(minX, x); minZ = Math.min(minZ, z);
                maxX = Math.max(maxX, x); maxZ = Math.max(maxZ, z);
            }
            if (!next.size) minX = minZ = maxX = maxZ = 0;
            let w = maxX - minX + 1, h = maxZ - minZ + 1;
            let data = new Float32Array(w * h);
            for (let [key, height] of next) data[(Math.floor(key / width) - minZ) * w + key % width - minX] = height;
            this.walkSurfaceBounds = [minX, minZ, w, h];
            let gl = this.gl;
            if (!this.walkSurfaceTexture) this.walkSurfaceTexture = gl.createTexture();
            // Sprite/canvas uploads flip image rows. This is world-grid data:
            // row zero must stay at minZ, independent of the previous draw.
            gl.activeTexture(gl.TEXTURE3);
            gl.bindTexture(gl.TEXTURE_2D, this.walkSurfaceTexture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, data);
        }

        walkSurfaceHeightAt(x, z) {
            if (!this.walkSurfaces || x < 0 || z < 0 || x >= this.walkSurfaceWorldWidth) return 0;
            let height = this.walkSurfaces.get(Math.floor(z) * this.walkSurfaceWorldWidth + Math.floor(x)) || 0;
            return height * walkSurfaceRamp(x, z);
        }

        walkSurfaceObjectY(o) {
            if (!(o.modelKey || '').startsWith('unit_') || o.isFlying || (o.pickSource && o.pickSource.isFlying)) return o.y;
            return Math.max(o.y || 0, this.walkSurfaceHeightAt(o.x, o.z));
        }

        constructor(options) {
            this.mount = options && options.mount;
            this.enabled = false;
            this.supported = true;
            this.pixelRatio = 1; // Updated with the viewport and display scale in resize().
            // (options.previous: the last match's renderer (renderer.js renew3DRenderer): its canvas and context, what
            // it compiled and the model views it baked, and nothing else of it.)
            const previous = options && options.previous;
            this.canvas = previous ? previous.canvas : document.createElement('canvas');
            this.canvas.style.pointerEvents = 'none';
            this.canvas.style.display = 'none';
            this.canvas.setAttribute('aria-hidden', 'true');
            if (this.mount && !previous) this.mount.appendChild(this.canvas);

            // A low-latency canvas (desynchronized), where the browser has one.
            // What it is for here: a window that covers a display slower than
            // the browser's frame clock (a 60 Hz TV beside a 120 Hz monitor) is,
            // a few seconds into fullscreen, presented at the display's own
            // rate with the browser's whole frame queue full: 64-72 ms from an
            // input to its frame, for good (renderer.js PRESENTATION QUEUE
            // GUARD has the measurements). With this canvas the browser stays
            // at its fast rate there: three real fullscreen runs on that TV,
            // 22-40 s each, ~118 frames a second throughout, 32 ms to the
            // presented frame (.claude/real_fullscreen_probe.cjs).
            // Now only with ?desync=1: fullscreen gets its low latency from a copy into a low-latency 2D canvas instead
            // (renderer.js LOW-LATENCY FULLSCREEN); this one, windowed on the 120 Hz screen, missed ~0.7 frames a second.
            let desync = false;
            try { desync = new URLSearchParams(location.search).get('desync') === '1'; } catch { }
            this.desync = desync;
            this.gl = previous ? previous.gl : this.canvas.getContext('webgl2', {
                desynchronized: desync,
                alpha: false,
                antialias: false, // The off-screen scene has its own MSAA target.
                depth: true,
                premultipliedAlpha: false,
                powerPreference: 'high-performance'
            });
            if (!this.gl) {
                this.supported = false;
                return;
            }

            let gl = this.gl;
            if (previous) this._takeOver(previous); else this._trackContext(gl);
            this._makeScene(gl, previous);
        }

        // Its GPU objects deleted, but the baked views'; the structure kernel's views of the last match's memory dropped.
        _takeOver(previous) {
            const A = previous.columnAtlas, keep = new Set();
            if (A && A.complete) {
                for (const target of [A, A.animation]) for (const name of ['color', 'meta', 'lookup']) if (target && target[name]) keep.add(target[name]);
                this.columnAtlas = A;
            } else if (A && A.stopWorkers) A.stopWorkers();
            previous.supported = false; previous.columnAtlas = null;
            releaseGlObjects(previous.gl, keep);
            Object.assign(_sgk, { state: 0, x: null, args: 0, V: null, cap: 0, cells: 0, cur: 0, askedAt: 0, minCap: 0 });
        }

        _trackContext(gl) {
            trackGlObjects(gl);
            // getParameter(BLEND_*) is a synchronous GPU-process round trip (about
            // 10 ms a call while the GPU is busy). Passes that restore the blend
            // function read it from here instead.
            gl._blend = [gl.ONE, gl.ZERO, gl.ONE, gl.ZERO];
            { const bf = gl.blendFunc, bfs = gl.blendFuncSeparate;
                gl.blendFunc = function (s, d) { this._blend = [s, d, s, d]; return bf.call(this, s, d); };
                gl.blendFuncSeparate = function (a, b, c, d) { this._blend = [a, b, c, d]; return bfs.call(this, a, b, c, d); }; }
            // (Likewise VIEWPORT and the other state drawUnitClaims restores: the
            // first getParameter waited for the whole queued GPU frame, ~25 ms.)
            gl._viewport = [0, 0, this.canvas.width, this.canvas.height]; gl._clear = [0, 0, 0, 0]; gl._depthMask = true; gl._fb = null;
            { const vp = gl.viewport, cc = gl.clearColor, dm = gl.depthMask, bfb = gl.bindFramebuffer;
                gl.viewport = function (x, y, w, h) { this._viewport = [x, y, w, h]; return vp.call(this, x, y, w, h); };
                gl.clearColor = function (r, g, b, a) { this._clear = [r, g, b, a]; return cc.call(this, r, g, b, a); };
                gl.depthMask = function (m) { this._depthMask = !!m; return dm.call(this, m); };
                gl.bindFramebuffer = function (t, f) { if (t === this.FRAMEBUFFER) this._fb = f; return bfb.call(this, t, f); }; }
        }

        _makeScene(gl, previous) {
            this.meshProgram = createProgram(gl, `#version 300 es
                precision highp float;
                layout(location = 0) in vec3 aPosition;
                layout(location = 1) in vec3 aNormal;
                uniform mat4 uViewProjection;
                uniform mat4 uModel;
                uniform mat3 uNormalMatrix;
                uniform float uAlpha;
                uniform float uLightLevel;
                out vec3 vNormal;
                out float vAlpha;
                out float vLightLevel;
                void main() {
                    gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);
                    vNormal = normalize(uNormalMatrix * aNormal);
                    vAlpha = uAlpha;
                    vLightLevel = uLightLevel;
                }
            `, `#version 300 es
                precision highp float;
                in vec3 vNormal;
                in float vAlpha;
                in float vLightLevel;
                uniform vec3 uColor;
                ${CEL_LIGHTING_GLSL}
                layout(location = 0) out vec4 outColor;
                layout(location = 1) out vec4 outPackedDepth;
                vec4 packDepth(float depth) {
                    const vec4 bitShift = vec4(256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0);
                    const vec4 bitMask = vec4(0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0);
                    vec4 result = fract(depth * bitShift);
                    result -= result.xxyz * bitMask;
                    return result;
                }
                void main() {
                    vec3 lightDir = normalize(vec3(-0.42, 0.86, 0.31));
                    float diffuse = max(dot(normalize(vNormal), lightDir), 0.0);
                    float shade = celShade(diffuse);
                    float light = vLightLevel < 0.0 ? -vLightLevel - 1.0 : vLightLevel;
                    float memoryShade = vLightLevel < 0.0 ? mix(.55, 1.0, smoothstep(.14, .74, light)) : 1.0;
                    float fogAlpha = 1.0 - (1.0 - pow(1.0 - clamp(light, 0.0, 1.0), 1.3) * 0.42) * memoryShade;
                    outColor = vec4(uColor * shade * (1.0 - fogAlpha), vAlpha);
                    outPackedDepth = packDepth(gl_FragCoord.z);
                }
            `);
            this.instancedMeshProgram = createProgram(gl, `#version 300 es
                precision highp float;
                layout(location = 0) in vec3 aPosition;
                layout(location = 1) in vec3 aNormal;
                layout(location = 3) in vec4 iModelRow0;
                layout(location = 4) in vec4 iModelRow1;
                layout(location = 5) in vec4 iModelRow2;
                layout(location = 6) in vec4 iModelRow3;
                layout(location = 7) in vec3 iColor;
                layout(location = 8) in float iAlpha;
                layout(location = 9) in float iShape;
                layout(location = 10) in float iSideAngle;
                layout(location = 12) in float iLightLevel;
                uniform mat4 uViewProjection;
                // Unit layer drop shadows: offset back to the previous tick in
                // the matrix's constant slots (zero for other draws).
                uniform float uLayerAlpha;
                out vec3 vNormal;
                out vec3 vColor;
                out float vAlpha;
                out vec3 vLocalPosition;
                out float vShape;
                out float vLightLevel;
                void main() {
                    mat4 model = mat4(vec4(iModelRow0.x, 0.0, iModelRow0.z, 0.0), vec4(0.0, iModelRow1.y, 0.0, 0.0), vec4(iModelRow2.x, 0.0, iModelRow2.z, 0.0),
                        vec4(iModelRow3.xyz + vec3(iModelRow0.w, 0.0, iModelRow1.w) * (1.0 - uLayerAlpha), 1.0));
                    mat3 normalMatrix = mat3(model);
                    gl_Position = uViewProjection * model * vec4(aPosition, 1.0);
                    vNormal = normalize(normalMatrix * aNormal);
                    vColor = iColor;
                    vAlpha = iAlpha;
                    vLocalPosition = aPosition;
                    vShape = iShape;
                    vLightLevel = iLightLevel;
                }
            `, `#version 300 es
                precision highp float;
                in vec3 vNormal;
                in vec3 vColor;
                in float vAlpha;
                in vec3 vLocalPosition;
                in float vShape;
                in float vLightLevel;
                ${CEL_LIGHTING_GLSL}
                layout(location = 0) out vec4 outColor;
                layout(location = 1) out vec4 outPackedDepth;
                vec4 packDepth(float depth) {
                    const vec4 bitShift = vec4(256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0);
                    const vec4 bitMask = vec4(0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0);
                    vec4 result = fract(depth * bitShift);
                    result -= result.xxyz * bitMask;
                    return result;
                }
                void main() {
                    vec3 baseNormal = normalize(vNormal);
                    if (vShape > 0.5 && abs(baseNormal.y) > 0.5) {
                        vec2 radial = vLocalPosition.xz;
                        if (dot(radial, radial) > 0.25) discard;
                    }
                    vec3 surfaceNormal = baseNormal;
                    if (vShape > 0.5 && abs(surfaceNormal.y) < 0.5) {
                        vec2 radial = vLocalPosition.xz;
                        float radialLength = length(radial);
                        if (radialLength > 0.0001) {
                            surfaceNormal = normalize(vec3(radial.x / radialLength, 0.0, radial.y / radialLength));
                        }
                    }
                    vec3 lightDir = normalize(vec3(-0.42, 0.86, 0.31));
                    float diffuse = max(dot(surfaceNormal, lightDir), 0.0);
                    float shade = celShade(diffuse);
                    float light = vLightLevel < 0.0 ? -vLightLevel - 1.0 : vLightLevel;
                    float memoryShade = vLightLevel < 0.0 ? mix(.55, 1.0, smoothstep(.14, .74, light)) : 1.0;
                    float fogAlpha = 1.0 - (1.0 - pow(1.0 - clamp(light, 0.0, 1.0), 1.3) * 0.42) * memoryShade;
                    outColor = vec4(vColor * shade * (1.0 - fogAlpha), vAlpha);
                    outPackedDepth = packDepth(gl_FragCoord.z);
                }
            `);
            this.texturedCubeProgram = createProgram(gl, `#version 300 es
                precision highp float;
                layout(location = 0) in vec3 aPosition;
                layout(location = 1) in vec3 aNormal;
                layout(location = 2) in vec2 aUv;
                layout(location = 3) in vec4 iModelRow0;
                layout(location = 4) in vec4 iModelRow1;
                layout(location = 5) in vec4 iModelRow2;
                layout(location = 6) in vec4 iModelRow3;
                layout(location = 7) in vec3 iColor;
                layout(location = 8) in float iAlpha;
                layout(location = 9) in float iShape;
                layout(location = 10) in float iSideAngle;
                layout(location = 11) in vec3 iSideColor;
                layout(location = 12) in float iLightLevel;
                uniform mat4 uViewProjection;
                out vec3 vNormal;
                out vec3 vColor;
                out vec3 vSideColor;
                out vec2 vUv;
                out float vAlpha;
                out vec3 vLocalPosition;
                out float vShape;
                out float vSideAngle;
                out vec3 vLightingNormal;
                out float vLightLevel;
                const float TWO_PI = 6.28318530718;
                void main() {
                    mat4 model = mat4(iModelRow0, iModelRow1, iModelRow2, iModelRow3);
                    mat3 normalMatrix = mat3(model);
                    vec3 transformedNormal = normalize(normalMatrix * aNormal);
                    gl_Position = uViewProjection * model * vec4(aPosition, 1.0);
                    vNormal = transformedNormal;
                    vColor = iColor;
                    vSideColor = iSideColor;
                    vUv = aUv;
                    vAlpha = iAlpha;
                    vLocalPosition = aPosition;
                    vShape = iShape;
                    vSideAngle = iSideAngle;
                    vLightLevel = iLightLevel;
                    if (iShape > 0.5 && abs(aNormal.y) < 0.5) {
                        float phase = (aUv.x + (iSideAngle / TWO_PI)) * TWO_PI;
                        vLightingNormal = vec3(cos(phase), 0.0, sin(phase));
                    } else {
                        vLightingNormal = transformedNormal;
                    }
                }
            `, `#version 300 es
                precision highp float;
                in vec3 vNormal;
                in vec3 vColor;
                in vec3 vSideColor;
                in vec2 vUv;
                in float vAlpha;
                in vec3 vLocalPosition;
                in float vShape;
                in float vSideAngle;
                in vec3 vLightingNormal;
                in float vLightLevel;
                ${CEL_LIGHTING_GLSL}
                uniform sampler2D uTopTexture;
                uniform sampler2D uSideTexture;
                uniform float uHasSideTexture;
                uniform float uTeamOnly;
                layout(location = 0) out vec4 outColor;
                layout(location = 1) out vec4 outPackedDepth;
                const float TWO_PI = 6.28318530718;
                vec4 packDepth(float depth) {
                    const vec4 bitShift = vec4(256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0);
                    const vec4 bitMask = vec4(0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0);
                    vec4 result = fract(depth * bitShift);
                    result -= result.xxyz * bitMask;
                    return result;
                }
                void main() {
                    vec3 baseNormal = normalize(vNormal);
                    if (vShape > 0.5 && abs(baseNormal.y) > 0.5) {
                        vec2 radial = vLocalPosition.xz;
                        if (dot(radial, radial) > 0.25) discard;
                    }
                    vec3 surfaceNormal = normalize(vLightingNormal);
                    vec3 lightDir = normalize(vec3(-0.42, 0.86, 0.31));
                    float diffuse = max(dot(surfaceNormal, lightDir), 0.0);
                    float shade = celShade(diffuse);
                    vec3 playerSideColor = vColor * shade;
                    vec3 functionalSideColor = vSideColor * shade;
                    vec2 topUv = vec2(vUv.x, 1.0 - vUv.y);
                    vec4 topSample = texture(uTopTexture, topUv);
                    topSample.rgb /= max(topSample.a, .001); // (premultiplied textures)
                    bool topFace = surfaceNormal.y > 0.8;
                    vec2 sideUv = topUv;
                    if (vShape > 0.5) {
                        sideUv.x = fract(sideUv.x + (vSideAngle / TWO_PI));
                    }
                    vec4 sideSample = uHasSideTexture > 0.5 ? texture(uSideTexture, sideUv) : vec4(0.0);
                    sideSample.rgb /= max(sideSample.a, .001);
                    vec3 finalColor = functionalSideColor;
                    if (topFace) {
                        finalColor = mix(playerSideColor, topSample.rgb * shade, clamp(topSample.a, 0.0, 1.0));
                    } else if (uHasSideTexture > 0.5) {
                        float overlayAlpha = step(0.5, sideSample.a);
                        float edgeDistance = min(min(sideUv.x, 1.0 - sideUv.x), min(sideUv.y, 1.0 - sideUv.y));
                        float seamFactor = 1.0 - smoothstep(0.015, 0.08, edgeDistance);
                        vec3 playerHuedOverlay = mix(sideSample.rgb, playerSideColor, 0.35);
                        vec3 seamTintedOverlay = mix(sideSample.rgb * shade, playerHuedOverlay, seamFactor);
                        finalColor = mix(functionalSideColor, seamTintedOverlay, overlayAlpha);
                    }
                    if (uTeamOnly > 0.5) finalColor = playerSideColor;
                    float light = vLightLevel < 0.0 ? -vLightLevel - 1.0 : vLightLevel;
                    float memoryShade = vLightLevel < 0.0 ? mix(.55, 1.0, smoothstep(.14, .74, light)) : 1.0;
                    float fogAlpha = 1.0 - (1.0 - pow(1.0 - clamp(light, 0.0, 1.0), 1.3) * 0.42) * memoryShade;
                    // Pixel-sized edges within the existing material pass.
                    if (vShape < 0.5) finalColor = mix(finalColor, vec3(.025,.035,.055), faceInk(vUv, .8) * .8);
                    finalColor *= (1.0 - fogAlpha);
                    outColor = vec4(finalColor, vAlpha);
                    outPackedDepth = packDepth(gl_FragCoord.z);
                }
            `);
            this.planeProgram = createProgram(gl, `#version 300 es
                precision highp float;
                layout(location = 0) in vec3 aPosition;
                layout(location = 1) in vec3 aNormal;
                layout(location = 2) in vec2 aUv;
                layout(location = 3) in vec4 aRun;
                uniform mat4 uViewProjection;
                uniform mat4 uModel;
                uniform highp int uTerrainPass; // 0 ground, 1 chasm, 2 perimeter
                out vec2 vUv;
                flat out int vFace;
                void main() {
                    if (uTerrainPass == 2) {
                        // Four top strips, then four inner and four outer faces.
                        // Expand both axes at the outer corners so the tops meet
                        // along the diagonal and share the exact side endpoints.
                        int band = gl_InstanceID / 4;
                        bool alongZ = (gl_InstanceID & 2) != 0;
                        vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
                        vec2 dir = vec2(corner.x, gl_InstanceID & 1) * 2. - 1.;
                        if (alongZ) dir = dir.yx;
                        vec2 halfSize = .5 * vec2(uModel[0].x, uModel[2].z);
                        float outset = band == 0 ? corner.y : float(band - 1);
                        vec2 pos = uModel[3].xz + dir * (halfSize + outset);
                        float y = band == 0 ? 1. : 1. - 2. * corner.y;
                        vFace = band == 0 ? 0 : (alongZ ? 1 : 2);
                        if (band == 2) vFace = -vFace; // Outer faces receive no lava light.
                        vUv = band == 0 ? pos : vec2(alongZ ? pos.y : pos.x, 1. - y);
                        gl_Position = uViewProjection * vec4(pos.x, y, pos.y, 1.);
                        return;
                    }
                    if (uTerrainPass == 1) {
                        vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
                        // A run with one zero extent is a vertical wall.
                        vFace = aRun.z == 0. ? 1 : aRun.w == 0. ? 2 : 0;
                        vec2 pos = aRun.xy + aRun.zw * (vFace == 0 ? corner : corner.xx);
                        float y = vFace == 0 ? -1. : -corner.y;
                        vUv = vFace == 0 ? pos : vec2(vFace == 1 ? pos.y : pos.x, -y);
                        gl_Position = uViewProjection * vec4(pos.x, y, pos.y, 1.);
                        return;
                    }
                    vFace = 0;
                    gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);
                    vUv = aUv;
                }
            `, `#version 300 es
                precision highp float;
                in vec2 vUv;
                flat in int vFace;
                uniform highp int uTerrainPass; // 0 ground, 1 chasm, 2 perimeter
                uniform bool uCutGround;
                uniform highp sampler2D uLava;
                uniform float uLavaLight; // (1; less: armies in the team's colours stand out from it.)
                uniform sampler2D uTexture;
                uniform sampler2D uFog;
                uniform bool uHasFog;
                // The fog from its light grid (renderer.js getFogGridForGpu).
                uniform highp sampler2D uFogGrid;
                uniform bool uHasFogGrid;
                // Area outlines (renderer.js getAreaGridForGpu): each tile's
                // area (id + 1, 24 bits), each area's color.
                uniform highp sampler2D uAreaTiles;
                uniform highp sampler2D uAreaColors;
                uniform bool uHasAreas;
                uniform vec2 uAreaSize;
                // The ground's walls a tile (large maps: renderer.js
                // getGroundTilesForGpu): floor to wall by the filtered mask.
                uniform sampler2D uGround;
                uniform bool uHasGround;
                uniform vec3 uFloorColor;
                uniform vec3 uWallColor;
                uniform highp sampler2D uVoid;
                uniform bool uHasVoid;
                uniform vec2 uVoidSize;
                vec3 masonry(vec2 uv) {
                    // Offset courses, thin dark mortar and a cool stone coping.
                    vec2 brick = uv * vec2(2., 4.);
                    vec2 px = max(fwidth(brick), vec2(.001));
                    brick.x += .5 * mod(floor(brick.y), 2.);
                    vec2 edge = min(fract(brick), 1. - fract(brick));
                    vec2 joint = smoothstep(vec2(.045) - px*.5, vec2(.045) + px*.5, edge);
                    float face = mix(.85, joint.x * joint.y, 1. - smoothstep(.18, .5, max(px.x, px.y)));
                    if (vFace == 0) return mix(vec3(.12,.10,.11), vec3(.46,.43,.43), face);
                    float depth = uTerrainPass == 2 ? uv.y * .5 : uv.y;
                    float heat = vFace < 0 ? 0. : max(0., uv.y - (uTerrainPass == 2 ? 1. : 0.));
                    heat *= heat;
                    vec3 stone = mix(vec3(.29,.27,.29), vec3(.105,.072,.088), depth);
                    stone *= abs(vFace) == 1 ? .75 : 1.;
                    stone = mix(vec3(.07,.05,.06), stone, face);
                    stone += vec3(.66,.18,.025) * heat * heat;
                    return mix(vec3(.60,.57,.56), stone, smoothstep(.04,.07,uv.y));
                }
                // Top-down cutaway. Measure the coping, recessed bricks and
                // reflected light in tiles, antialiasing at the actual zoom.
                // The molten rock (getLavaCanvas, LAVA_TILES wide): two looks at the
                // bake, one turned and larger, so that its repeat does not show.
                const vec3 MOLTEN = vec3(.675, .13, .055);
                vec3 molten(vec2 t, vec2 dx, vec2 dy) {
                    const float one = 1. / 16.;
                    const mat2 turn = mat2(.8, .6, -.6, .8) / 23.;
                    vec3 a = textureGrad(uLava, t * one, dx * one, dy * one).rgb;
                    vec3 b = textureGrad(uLava, turn * t, turn * dx, turn * dy).rgb;
                    return (MOLTEN + (a + b - 2. * MOLTEN) * .6) * uLavaLight;
                }
                vec3 pool(vec2 t, int sides, vec2 dx, vec2 dy) {
                    vec3 lava = molten(t, dx, dy);
                    vec2 f = fract(t);
                    float x = min((sides & 8) != 0 ? f.x : 1., (sides & 2) != 0 ? 1.-f.x : 1.);
                    float y = min((sides & 1) != 0 ? f.y : 1., (sides & 4) != 0 ? 1.-f.y : 1.);
                    // Wrap the lip around an exposed land corner. Only the
                    // small square between two wall ends needs a diagonal.
                    vec2 corner = min(f, 1.-f);
                    if (min(x,y) > .31 && max(corner.x,corner.y) < .31) {
                        ivec2 q = ivec2(t) + ivec2(sign(f-.5));
                        if (all(greaterThanEqual(q,ivec2(0))) && all(lessThan(q,ivec2(uVoidSize))) &&
                                texelFetch(uVoid,q,0).r == 0.) {
                            if (corner.x > corner.y) x = corner.x;
                            else y = corner.y;
                        }
                    }
                    float d = min(x,y);
                    if (d >= .31) return lava;
                    float aa = max(.001, .5 * max(abs(dx.x), abs(dy.y)));
                    float along = x < y ? f.y : f.x;
                    float course = smoothstep(.105-aa, .105+aa, d);
                    float joint = abs(fract(2.*along + .5 * step(.105,d) + .5) - .5) * .5;
                    float grout = min(joint, abs(d-.105));
                    vec3 face = mix(vec3(.29,.26,.27), vec3(.38,.16,.11), course);
                    face *= x < y ? .8 : 1.;
                    face = mix(vec3(.085,.055,.065), face, smoothstep(.008-aa,.008+aa,grout));
                    face += vec3(.38,.098,.012) * smoothstep(.115,.19,d);
                    face = mix(vec3(.57,.53,.52), face, smoothstep(.024-aa,.024+aa,d));
                    // (A thin glow where it meets the wall.)
                    lava += vec3(.17,.21,.04) * (1. - smoothstep(.18,.29,d));
                    return mix(face, lava, smoothstep(.18-aa,.18+aa,d));
                }
                uniform vec4 uFogGridParams; // width, height, 1 / light range, gamma
                uniform float uFogGridMin;
                layout(location = 0) out vec4 outColor;
                layout(location = 1) out vec4 outPackedDepth;
                float fogLight(ivec2 t) {
                    ivec2 size = ivec2(uFogGridParams.xy);
                    return texelFetch(uFogGrid, clamp(t, ivec2(0), size - 1), 0).r;
                }
                vec4 packDepth(float depth) {
                    const vec4 bitShift = vec4(256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0);
                    const vec4 bitMask = vec4(0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0);
                    vec4 result = fract(depth * bitShift);
                    result -= result.xxyz * bitMask;
                    return result;
                }
                void main() {
                    if (uTerrainPass != 0) {
                        outColor = vec4(uTerrainPass == 1 && vFace == 0 ? molten(vUv, dFdx(vUv), dFdy(vUv)) : masonry(vUv), 1.);
                        outPackedDepth = packDepth(gl_FragCoord.z);
                        return;
                    }
                    vec2 mapUv = vec2(vUv.x, 1. - vUv.y);
                    vec2 tVoid = mapUv * uVoidSize;
                    int sides = uHasVoid ? int(texelFetch(uVoid, ivec2(tVoid), 0).r * 255. + .5) : 0;
                    if (uCutGround && sides != 0) discard;
                    outColor = uHasGround ? vec4(mix(uFloorColor, uWallColor, texture(uGround, vec2(vUv.x, 1.0 - vUv.y)).r), 1.0) : texture(uTexture, vUv);
                    if (uHasAreas && sides == 0) {
                        vec2 t = vec2(vUv.x, 1.0 - vUv.y) * uAreaSize;
                        ivec2 c = ivec2(floor(t));
                        ivec4 area = ivec4(texelFetch(uAreaTiles, c, 0) * 255. + .5);
                        if (area.a != 0) {
                            vec2 f = t - floor(t), px = max(fwidth(t), vec2(1e-5));
                            // (Inside each side that borders another area: 2/32 of
                            // a tile, at least ~1.2 px; faded out where tiles are
                            // under ~3 px, no shimmer far away.)
                            float d = 1e9;
                            if ((area.a & 1) != 0) d = min(d, f.x / px.x);
                            if ((area.a & 2) != 0) d = min(d, (1.0 - f.x) / px.x);
                            if ((area.a & 4) != 0) d = min(d, f.y / px.y);
                            if ((area.a & 8) != 0) d = min(d, (1.0 - f.y) / px.y);
                            float width = max(1.2, (2.0 / 32.0) / max(px.x, px.y));
                            float tilePx = 1.0 / max(px.x, px.y);
                            float k = (1.0 - smoothstep(width - .5, width + .5, d)) * smoothstep(1.5, 3.5, tilePx);
                            if (k > 0.0) {
                                int a = area.r + area.g * 256 + area.b * 65536 - 1;
                                vec4 ac = texelFetch(uAreaColors, ivec2(a % 1024, a / 1024), 0);
                                outColor.rgb = mix(outColor.rgb, ac.rgb, ac.a * k);
                            }
                        }
                    }
                    // Sample the original bake at screen resolution on every map.
                    // Only the distant overview needs filtered tile coverage.
                    if (uHasVoid && !uCutGround) {
                        vec2 dx = dFdx(tVoid), dy = dFdy(tVoid);
                        float farK = smoothstep(.18, .5, max(abs(dx.x), abs(dy.y)));
                        vec3 base = outColor.rgb;
                        if (sides != 0 && farK < 1.) outColor.rgb = pool(tVoid, sides, dx, dy);
                        if (farK > 0.) {
                            if (uHasGround) base = mix(base, MOLTEN, texture(uVoid, mapUv).r);
                            outColor.rgb = mix(outColor.rgb, base, farK);
                        }
                    }
                    if (uHasFogGrid) {
                        vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uFogGridParams.xy - 0.5;
                        ivec2 i = ivec2(floor(p));
                        vec2 f = p - floor(p);
                        float light = mix(mix(fogLight(i), fogLight(i + ivec2(1, 0)), f.x), mix(fogLight(i + ivec2(0, 1)), fogLight(i + ivec2(1, 1)), f.x), f.y);
                        float a = pow(1.0 - clamp(light * uFogGridParams.z, 0.0, 1.0), uFogGridParams.w);
                        if (a <= uFogGridMin) a = 0.0;
                        outColor = vec4(mix(outColor.rgb, vec3(10.0 / 255.0), a), 1.0);
                    } else if (uHasFog) {
                        vec4 fog = texture(uFog, vUv);
                        outColor = vec4(mix(outColor.rgb, fog.rgb, fog.a), 1.0);
                    }
                    outPackedDepth = packDepth(gl_FragCoord.z);
                }
            `);
            this.presentProgram = createProgram(gl, `#version 300 es
                precision highp float;
                layout(location = 0) in vec2 aPosition;
                out vec2 vUv;
                void main() {
                    vUv = aPosition * 0.5 + 0.5;
                    gl_Position = vec4(aPosition, 0.0, 1.0);
                }
            `, `#version 300 es
                precision highp float;
                in vec2 vUv;
                uniform sampler2D uTexture;
                uniform bool uPackDepth;
                uniform float uExposure;
                out vec4 outColor;
                void main() {
                    vec4 sampleColor = texture(uTexture, vUv);
                    if (uPackDepth) {
                        vec4 depth = fract(min(sampleColor.r, .99999994) * vec4(16777216.0,65536.0,256.0,1.0));
                        outColor = depth - depth.xxyz * vec4(0.0,1.0/256.0,1.0/256.0,1.0/256.0);
                    } else {
                        // (The player's brightness where the post pass does not run: postprocess3d.js EXPOSURE.)
                        vec3 c = clamp(sampleColor.rgb, 0.0, 1.0);
                        outColor = vec4(c * uExposure / (1.0 + (uExposure - 1.0) * c), sampleColor.a);
                    }
                }
            `);

            this.meshUniforms = {
                viewProjection: gl.getUniformLocation(this.meshProgram, 'uViewProjection'),
                model: gl.getUniformLocation(this.meshProgram, 'uModel'),
                normalMatrix: gl.getUniformLocation(this.meshProgram, 'uNormalMatrix'),
                color: gl.getUniformLocation(this.meshProgram, 'uColor'),
                alpha: gl.getUniformLocation(this.meshProgram, 'uAlpha'),
                lightLevel: gl.getUniformLocation(this.meshProgram, 'uLightLevel')
            };
            this.instancedMeshUniforms = {
                viewProjection: gl.getUniformLocation(this.instancedMeshProgram, 'uViewProjection'),
                layerAlpha: gl.getUniformLocation(this.instancedMeshProgram, 'uLayerAlpha')
            };
            this.texturedCubeUniforms = {
                viewProjection: gl.getUniformLocation(this.texturedCubeProgram, 'uViewProjection'),
                topTexture: gl.getUniformLocation(this.texturedCubeProgram, 'uTopTexture'),
                sideTexture: gl.getUniformLocation(this.texturedCubeProgram, 'uSideTexture'),
                hasSideTexture: gl.getUniformLocation(this.texturedCubeProgram, 'uHasSideTexture'),
                teamOnly: gl.getUniformLocation(this.texturedCubeProgram, 'uTeamOnly')
            };
            this.planeUniforms = {
                viewProjection: gl.getUniformLocation(this.planeProgram, 'uViewProjection'),
                model: gl.getUniformLocation(this.planeProgram, 'uModel'),
                texture: gl.getUniformLocation(this.planeProgram, 'uTexture'),
                fog: gl.getUniformLocation(this.planeProgram, 'uFog'),
                hasFog: gl.getUniformLocation(this.planeProgram, 'uHasFog'),
                fogGrid: gl.getUniformLocation(this.planeProgram, 'uFogGrid'),
                hasFogGrid: gl.getUniformLocation(this.planeProgram, 'uHasFogGrid'),
                fogGridParams: gl.getUniformLocation(this.planeProgram, 'uFogGridParams'),
                fogGridMin: gl.getUniformLocation(this.planeProgram, 'uFogGridMin'),
                areaTiles: gl.getUniformLocation(this.planeProgram, 'uAreaTiles'),
                areaColors: gl.getUniformLocation(this.planeProgram, 'uAreaColors'),
                hasAreas: gl.getUniformLocation(this.planeProgram, 'uHasAreas'),
                areaSize: gl.getUniformLocation(this.planeProgram, 'uAreaSize'),
                ground: gl.getUniformLocation(this.planeProgram, 'uGround'),
                hasGround: gl.getUniformLocation(this.planeProgram, 'uHasGround'),
                floorColor: gl.getUniformLocation(this.planeProgram, 'uFloorColor'),
                wallColor: gl.getUniformLocation(this.planeProgram, 'uWallColor'),
                voidTex: gl.getUniformLocation(this.planeProgram, 'uVoid'),
                lava: gl.getUniformLocation(this.planeProgram, 'uLava'),
                lavaLight: gl.getUniformLocation(this.planeProgram, 'uLavaLight'),
                terrainPass: gl.getUniformLocation(this.planeProgram, 'uTerrainPass'),
                cutGround: gl.getUniformLocation(this.planeProgram, 'uCutGround'),
                hasVoid: gl.getUniformLocation(this.planeProgram, 'uHasVoid'),
                voidSize: gl.getUniformLocation(this.planeProgram, 'uVoidSize')
            };
            this.presentUniforms = {
                packDepth: gl.getUniformLocation(this.presentProgram, 'uPackDepth'),
                texture: gl.getUniformLocation(this.presentProgram, 'uTexture'),
                exposure: gl.getUniformLocation(this.presentProgram, 'uExposure')
            };

            let cubeData = createCubeData();
            this.cubeMesh = createMesh(gl, cubeData.positions, cubeData.normals, cubeData.indices, cubeData.uvs);
            let cylinderData = createCylinderData(16);
            this.cylinderMesh = createMesh(gl, cylinderData.positions, cylinderData.normals, cylinderData.indices, cylinderData.uvs);
            let planeData = createPlaneData();
            this.planeMesh = createMesh(gl, planeData.positions, planeData.normals, planeData.indices, planeData.uvs);
            this.backgroundTexture = createTexture(gl);
            this.backgroundTextureSize = { width: 0, height: 0 };
            this.backgroundTextureVersion = -1;
            this.fogTexture = createTexture(gl);
            this.fogTextureVersion = -1;
            this.fogTextureSize = { width: 0, height: 0 };
            this.topTextureCache = new Map();
            this.overlayDepthCache = new Map();
            this.overlayDepthFrame = null;
            this.meshCache = new Map();
            this.modelRequests = new Map();
            this.cubeInstanceBuffer = gl.createBuffer();
            this.cubeInstanceCapacity = 0;
            this.cubeInstanceArray = null;
            this.tmpProjection = new Float32Array(16);
            this.tmpView = new Float32Array(16);
            this.tmpViewProjection = new Float32Array(16);
            this.tmpInverseViewProjection = new Float32Array(16);
            this.tmpModel = new Float32Array(16);
            this.tmpNormal = new Float32Array(9);
            this.cssWidth = 1;
            this.cssHeight = 1;
            // Overscan (css px on each side, from snapshot.viewPad): the
            // canvas is that much larger than the view and sits that much
            // up-left of it, so the page can slide it during a pan without
            // exposing an edge. Screen coordinates in and out of the public
            // methods stay relative to the view; "canvas" ones include it.
            this.viewPad = 0;
            this.pickViewPad = 0;
            this.orbitYaw = 0;
            this.orbitPitch = 0.92;
            this.sceneFramebuffer = gl.createFramebuffer();
            // Use a shared sample count supported by both color and depth formats.
            let colorSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES);
            let depthSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES);
            this.supportedSceneSamples = Array.from(colorSamples).filter(n => n > 1 && n <= 4 && depthSamples.includes(n)).sort((a,b) => a-b)[0] || 0;
            this.sceneSamples = this.supportedSceneSamples;
            this.graphicsOptions = typeof normalizeGraphicsOptions === 'function' ? normalizeGraphicsOptions(null) : null;
            this.postProcess = window.Defence3PostProcess ? new window.Defence3PostProcess(gl, previous && previous.postProcess) : null;
            this.msaaFramebuffer = gl.createFramebuffer();
            this.msaaBuffers = [gl.createRenderbuffer(), gl.createRenderbuffer(), gl.createRenderbuffer()];
            this.depthPackFramebuffer = gl.createFramebuffer();
            this.textureAnisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
            this.sceneColorTexture = gl.createTexture();
            this.sceneDepthColorTexture = gl.createTexture();
            this.sceneDepthTexture = gl.createTexture();
            this.presentVao = gl.createVertexArray();
            this.presentBuffer = gl.createBuffer();
            this.sceneTargetSize = { width: 0, height: 0 };

            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.disable(gl.CULL_FACE);
            gl.clearColor(0.03, 0.05, 0.08, 1);

            gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTexture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthColorTexture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTexture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.bindTexture(gl.TEXTURE_2D, null);

            gl.bindVertexArray(this.presentVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.presentBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
                -1, -1,
                1, -1,
                -1, 1,
                1, 1
            ]), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            gl.bindVertexArray(null);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);

            let bindInstanceAttributes = (mesh) => {
                mesh.instanceBase = 0;
                mesh.instanceBuffer = this.cubeInstanceBuffer;
                gl.bindVertexArray(mesh.vao);
                gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeInstanceBuffer);
                let instanceStrideBytes = INSTANCE_STRIDE * 4;
                for (let row = 0; row < 4; row++) {
                    let location = 3 + row;
                    gl.enableVertexAttribArray(location);
                    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, instanceStrideBytes, row * 16);
                    gl.vertexAttribDivisor(location, 1);
                }
                gl.enableVertexAttribArray(7);
                gl.vertexAttribPointer(7, 3, gl.FLOAT, false, instanceStrideBytes, 64);
                gl.vertexAttribDivisor(7, 1);
                gl.enableVertexAttribArray(8);
                gl.vertexAttribPointer(8, 1, gl.FLOAT, false, instanceStrideBytes, 76);
                gl.vertexAttribDivisor(8, 1);
                gl.enableVertexAttribArray(9);
                gl.vertexAttribPointer(9, 1, gl.FLOAT, false, instanceStrideBytes, 80);
                gl.vertexAttribDivisor(9, 1);
                gl.enableVertexAttribArray(10);
                gl.vertexAttribPointer(10, 1, gl.FLOAT, false, instanceStrideBytes, 84);
                gl.vertexAttribDivisor(10, 1);
                gl.enableVertexAttribArray(11);
                gl.vertexAttribPointer(11, 3, gl.FLOAT, false, instanceStrideBytes, 88);
                gl.vertexAttribDivisor(11, 1);
                gl.enableVertexAttribArray(12);
                gl.vertexAttribPointer(12, 1, gl.FLOAT, false, instanceStrideBytes, 100);
                gl.vertexAttribDivisor(12, 1);
                gl.enableVertexAttribArray(14);
                gl.vertexAttribPointer(14, 1, gl.FLOAT, false, instanceStrideBytes, 104);
                gl.vertexAttribDivisor(14, 1);
                gl.enableVertexAttribArray(15);
                gl.vertexAttribPointer(15, 1, gl.FLOAT, false, instanceStrideBytes, 108);
                gl.vertexAttribDivisor(15, 1);
                gl.bindVertexArray(null);
            };
            bindInstanceAttributes(this.cubeMesh);
            bindInstanceAttributes(this.cylinderMesh);
            this.bindFigureInstanceAttributes = bindInstanceAttributes;
            this.figureMeshes = new Map();
            // Common kinds up front; any other combination is built on first use.
            for (let kind of [
                'figure:sword', 'rider:dual_blades', 'mage:fire_staff', 'mage:water_staff', 'mage:ice_staff', 'mage:poison_staff', 'mage:laser_staff',
                'heavy:king_sword', 'ogre:great_axe', 'knight:warhammer',
                'worker:hammer', 'worker:pickaxe', 'worker:axe', 'worker:cutter', 'jetworker:axe', 'jetworker:pickaxe', 'wingworker:healer_staff', 'wingworker:research_orb',
                'pegasus:bow', 'pegasus:lance', 'mole:claws', 'serpent:engine',
                'tower', 'tower:twin', 'tower:sniper', 'tower:laser', 'tower:fire', 'tower:water', 'tower:ice', 'tower:poison', 'tower:sand',
                'tower:elements', 'tower:watch', 'portal', 'barrack:rural', 'barrack:castle', 'barrack:boss', 'barrack:arcane', 'barrack:aerie',
                'workshop:spawner', 'workshop:astar_spawner', 'workshop:salvager', 'workshop:builder_spawner', 'workshop:healer_spawner',
                'workshop:research', 'item', 'item:relay', 'item:house', 'farm:energy', 'farm:astar', 'mine:energy', 'mine:astar'
            ]) {
                this.getFigureMesh(kind);
                this.getFigureMesh(kind + ':lod');
            }
            gl.bindVertexArray(null);
            this.createFigureProgram();
        }

        // Shared by live meshes and the offscreen GPU snapshot baker.
        createFigureProgram() {
            const gl=this.gl;
            const figureVs = `#version 300 es
                precision highp float;
                layout(location=0) in vec3 aPosition;
                layout(location=1) in vec3 aNormal;
                layout(location=2) in vec2 aUv;
                layout(location=3) in vec4 m0;
                layout(location=4) in vec4 m1;
                layout(location=5) in vec4 m2;
                layout(location=6) in vec4 m3;
                layout(location=7) in vec3 color;
                layout(location=8) in float alpha;
                layout(location=9) in float moveAmount;
                layout(location=10) in float phaseIn;
                layout(location=11) in vec3 trim;
                layout(location=12) in float light;
                layout(location=13) in vec4 detail;
                layout(location=14) in float atlasLayer;
                layout(location=15) in float statusLayer;
                uniform mat4 uViewProjection;
                uniform float uAnimationMode;
                uniform float uRig;
                uniform float uTime;
                // Unit layer (see drawUnitLayer): tick interpolation factor and
                // the flyer bob's time.
                uniform float uLayerAlpha;
                uniform float uFlyTime;
                uniform sampler2D uWalkSurface;
                uniform vec4 uWalkSurfaceBounds;
                uniform float uFollowWalkSurface;
                out vec3 vNormal;
                out vec3 vColor;
                out vec3 vTrim;
                out vec2 vUv;
                out float vAlpha;
                out float vLight;
                flat out int vSurface;
                flat out float vModelBlend;
                flat out float vLayer;
                flat out float vStatusLayer;
                void main() {
                    vec3 p = aPosition, n = aNormal;
                    // Instance matrices are yaw + scale; their constant slots
                    // carry the unit layer's data (zero for other draws):
                    // offset back to the previous tick (m0.w, m1.w), walk phase
                    // rate (m2.w), flyer bob seed and flag (m1.x, m1.z).
                    float phase = phaseIn + m2.w * uLayerAlpha;
                    float animationMode = floor(uAnimationMode + .5);
                    if (animationMode != 1.0 && light >= 0.0) {
                        float speed = animationMode == 2.0 ? 8.0 : animationMode == 4.0 ? 14.0 : animationMode == 7.0 ? 2.0 : 10.0;
                        phase = phaseIn + uTime * speed;
                    }
                    float rig = floor(uRig + .5);
                    float joint = detail.y, aj = abs(joint), sj = sign(joint), pivot = detail.z;
                    // In idle mode 7 moveAmount is how far the idle pose has settled.
                    float blend = moveAmount;
                    float angle = 0.0;
                    if (aj == 1.0) {
                        angle = sin(phase) * moveAmount * joint * .65;
                        if (animationMode == 1.0) {
                            // One-shot attack: both arms drive forward while the cape follows through.
                            angle = sin(phase) * 1.15;
                        } else if (animationMode == 2.0) {
                            // Builder: dominant tool arm makes a broad hammering arc.
                            angle = joint == -1.0 ? (-.45 + sin(phase) * 1.05) : sin(phase + 1.4) * .18;
                        } else if (animationMode == 3.0) {
                            // Collectors scoop inward with alternating arms.
                            angle = sin(phase + sj * 1.2) * .72;
                        } else if (animationMode == 4.0) {
                            // Salvager: short, fast cutting strokes.
                            angle = sin(phase * 1.7) * (joint < 0.0 ? .72 : .22);
                        } else if (animationMode == 5.0) {
                            // Healer: wings and limbs open in a slow restorative pulse.
                            angle = (.28 + sin(phase * .55) * .22) * sj;
                        } else if (animationMode == 6.0) {
                            // Researcher: asymmetric instrument-tuning motion.
                            angle = sin(phase * .8 + (joint > 0.0 ? 0.0 : 1.8)) * .48;
                        } else if (animationMode == 7.0) {
                            // Idle: workers sit down (legs forward, hands on knees);
                            // everyone else lets the arms hang and sway a little.
                            if (rig == 1.0) angle = pivot < .45 ? -1.35 * blend : -.45 * blend;
                            else angle = pivot < .45 ? 0.0 : sin(phase * .5 + sj) * .07 * blend;
                        }
                    } else if (joint == 2.0) {
                        angle = sin(phase + aPosition.y * 3.0) * moveAmount * .10;
                        if (animationMode == 1.0) angle = -sin(phase) * .16;
                        else if (animationMode >= 2.0 && animationMode <= 6.0) angle = 0.0;
                        else if (animationMode == 7.0) angle = sin(phase * .7 + aPosition.y * 2.0) * .05 * blend;
                    } else if (aj == 4.0) {
                        // Quadruped legs: diagonal pairs trot; a short rear on attack.
                        angle = animationMode == 1.0 ? sin(phase) * .35 * sj
                            : animationMode == 7.0 ? 0.0 : sin(phase * 1.2) * moveAmount * sj * .75;
                    } else if (joint == 9.0) {
                        angle = -.315 + sin(phase*.45)*.375;
                    } else if (joint == 10.0) {
                        angle = sin(phase*.64)*.105;
                    } else if (joint == 12.0) {
                        float a = uTime * 2.4;
                        mat2 turn = mat2(cos(a),sin(a),-sin(a),cos(a));
                        p.xz = turn * p.xz;
                        n.xz = turn * n.xz;
                    } else if (joint == 8.0) {
                        angle = sin(uTime * 3.0) * .065;
                    } else if (joint == 5.0) {
                        // Neck: grazing (or sniffing) while idle, tossed back on attack.
                        if (animationMode == 7.0) angle = (rig == 8.0 ? (.5 + .5 * sin(phase * 3.0)) * .3 : smoothstep(.1, .8, sin(phase * .35)) * 1.05) * blend;
                        else if (animationMode == 1.0) angle = -sin(phase) * .35;
                        else angle = sin(phase * 2.0) * .05 * moveAmount;
                    }
                    float c = cos(angle), s = sin(angle);
                    p.y -= pivot; p.z -= detail.x == 4.0 ? 0.0 : detail.w;
                    p.yz = mat2(c, s, -s, c) * p.yz;
                    p.y += pivot; p.z += detail.x == 4.0 ? 0.0 : detail.w;
                    n.yz = mat2(c, s, -s, c) * n.yz;
                    if (aj == 3.0) {
                        // Wings flap even while hovering; each rotates at its root.
                        p = aPosition; n = aNormal;
                        float root = pivot > 0.0 ? pivot : .43;
                        float wingScale = animationMode == 5.0 ? .72 : (animationMode == 6.0 ? .34 : (animationMode == 1.0 ? .8 : (animationMode == 7.0 ? .3 : .48)));
                        float wing = sin(phase) * sj * wingScale;
                        float wc = cos(wing), ws = sin(wing);
                        p.y -= root;
                        p.xy = mat2(wc,ws,-ws,wc) * p.xy;
                        p.y += root;
                        n.xy = mat2(wc,ws,-ws,wc) * n.xy;
                    } else if (aj == 6.0) {
                        // Instrument rings turn about the vertical axis, in opposite senses.
                        float spin = phase * .8 * sj;
                        float rc = cos(spin), rs = sin(spin);
                        p.xz = mat2(rc, rs, -rs, rc) * p.xz;
                        n.xz = mat2(rc, rs, -rs, rc) * n.xz;
                    } else if (aj == 7.0) {
                        // Structure parts turning in their own (xy) plane about
                        // (0, pivot) over time: portal swirls, saw blades, orbs.
                        // detail.w adds to the speed.
                        float spin = uTime * (.6 + detail.w) * sj;
                        float rc = cos(spin), rs = sin(spin);
                        p = aPosition; n = aNormal;
                        p.y -= pivot;
                        p.xy = mat2(rc, rs, -rs, rc) * p.xy;
                        p.y += pivot;
                        n.xy = mat2(rc, rs, -rs, rc) * n.xy;
                    }
                    if (animationMode == 1.0) p.z += sin(phase) * .16;
                    if (animationMode == 2.0) p.y -= max(0.0, sin(phase)) * .035;
                    if (animationMode == 5.0) p.y += (sin(phase * .55) + 1.0) * .035;
                    if (animationMode == 6.0) p.y += sin(phase * .8 + aPosition.x * 2.0) * .018;
                    if (animationMode == 7.0) {
                        if (rig == 1.0) p.y -= .19 * blend;
                        else if (rig >= 4.0 && rig <= 7.0) p.y += sin(phase) * .03;
                        else p.y *= 1.0 + sin(phase * .5) * .014 * blend;
                    } else {
                        p.y += abs(sin(phase)) * moveAmount * .018;
                    }
                    vec3 layerOffset = vec3(m0.w, 0.0, m1.w) * (1.0 - uLayerAlpha);
                    if (m1.z > .5) layerOffset.y += sin(uFlyTime * 2.2 + m1.x) * .035 - (animationMode == 1.0 ? sin(phase) * .22 : 0.0);
                    mat4 model = mat4(vec4(m0.x, 0.0, m0.z, 0.0), vec4(0.0, m1.y, 0.0, 0.0), vec4(m2.x, 0.0, m2.z, 0.0), vec4(m3.xyz + layerOffset, 1.0));
                    if (joint == 11.0 || (detail.x == 4.0 && detail.w > .5)) {
                        // The pedestal and HUD stay fixed to the grid. Rotating only
                        // its UVs would crop the level/health text at oblique angles.
                        vec2 facing = normalize(m0.xz);
                        mat2 undoYaw = mat2(facing.x,-facing.y,facing.y,facing.x);
                        p.xz = undoYaw * p.xz;
                        n.xz = undoYaw * n.xz;
                    }
                    // Inverse scale gives correct lighting even while a building squashes.
                    vec3 scale2 = vec3(dot(m0.xyz,m0.xyz), dot(m1.xyz,m1.xyz), dot(m2.xyz,m2.xyz));
                    vNormal = normalize(mat3(model) * (n / max(scale2, vec3(.00001))));
                    vec4 world = model * vec4(p, 1);
                    if (uFollowWalkSurface > .5) {
                        vec2 center = m3.xz + layerOffset.xz;
                        vec2 tile = floor(center) - uWalkSurfaceBounds.xy;
                        if (all(greaterThanEqual(tile, vec2(0))) && all(lessThan(tile, uWalkSurfaceBounds.zw))) {
                            float deck = texelFetch(uWalkSurface, ivec2(tile), 0).r;
                            vec2 ramp = smoothstep(vec2(0), vec2(.18), .5 - abs(fract(center) - .5));
                            world.y += max(0.0, deck * ramp.x * ramp.y - (m3.y + layerOffset.y));
                        }
                    }
                    // A squashed structure (unit on its tile) packs the roof and
                    // its 2D panel into a sliver; lift the panel so it is not lost
                    // to depth fighting with the roof below.
                    if (detail.x == 4.0 && aNormal.y > .5) world.y += .02 * (1.0 - clamp(sqrt(scale2.y), 0.0, 1.0));
                    gl_Position = uViewProjection * world;
                    vColor = color; vTrim = trim; vUv = aUv;
                    vAlpha = alpha; vLight = light; vSurface = int(detail.x + .5); vLayer = atlasLayer; vStatusLayer = statusLayer;
                    vModelBlend = m3.w;
                }
            `;
            const figureFs = `#version 300 es
                precision highp float;
                in vec3 vNormal;
                in vec3 vColor;
                in vec3 vTrim;
                in vec2 vUv;
                in float vAlpha;
                in float vLight;
                flat in int vSurface;
                flat in float vModelBlend;
                flat in float vLayer;
                flat in float vStatusLayer;
                uniform float uIsUnit;
                uniform float uIsFlying;
                uniform float uInkScale;
                uniform float uTeamOnly;
                uniform float uCoverageFade;
                ${CEL_LIGHTING_GLSL}
                uniform sampler2D uTopTexture;
                uniform highp sampler2DArray uAtlas;
                uniform float uUseAtlas;
                uniform sampler2D uSideTexture;
                uniform float uHasSideTexture;
                layout(location=0) out vec4 outColor;
                layout(location=1) out vec4 outPackedDepth;
                void main() {
                    // vTrim is the functional color used by the 2D sprite (farm
                    // yellow, builder green, etc.); vColor identifies the owner.
                    // Lift dark palettes without replacing their hue with white.
                    float peak = max(vTrim.r, max(vTrim.g, vTrim.b));
                    vec3 typeColor = vTrim * max(1.0, .62 / max(peak, .01));
                    // Keep 2D's type colors on the body and owner colors on trim.
                    vec3 base = typeColor;
                    if (vSurface == 1) base = mix(mix(vec3(.055,.065,.08), typeColor, .12), mix(vec3(.76,.84,.92), typeColor, .20), uIsFlying);
                    else if (vSurface == 2) base = vColor;
                    else if (vSurface == 3) base = vec3(.48,.94,1.0);
                    else if (vSurface == 5) base = vec3(.42,.29,.18);
                    else if (vSurface == 6) base = vec3(.88,.86,.80);
                    else if (vSurface == 7) base = min(vec3(1.0), typeColor * 1.3 + .1);
                    else if (vSurface == 8) base = vec3(.96,.74,.24);
                    else if (vSurface == 9) base = vec3(.88,.18,.20);
                    else if (vSurface == 10) base = vec3(.44,.45,.49); // stone
                    else if (vSurface == 11) base = vec3(.24,.54,.22); // leaves
                    else if (vSurface == 12) base = vec3(.035,.02,.06); // void (unlit)
                    else if (vSurface == 13) base = vec3(.80,.67,.36); // straw
                    else if (vSurface == 14) base = vec3(.19,.20,.23); // dark gray
                    bool glowing = vSurface == 3 || vSurface == 4 || vSurface == 7 || vSurface == 12 || vSurface == 15;
                    if (vSurface == 15) {
                        // Status icon (sprite atlas layer, or none) over the owner color.
                        base = vColor;
                        if (vStatusLayer >= 0.0) {
                            vec4 icon = texture(uAtlas, vec3(vUv, vStatusLayer), -.35);
                            base = mix(base, icon.rgb / max(icon.a, .001), icon.a);
                        }
                    } else if (vSurface == 4) {
                        // Exact 2D panels come from the shared sprite atlas (one
                        // draw for every panel); uUseAtlas is uniform per draw.
                        // Live models: premultiplied texels (every mip keeps the true colour
                        // and coverage), cut at half coverage: the panel's own colour where it
                        // covers the pixel, what is under it elsewhere, so a panel and what
                        // shows around it average alike at any size. (Mixing partly covered
                        // texels toward dark, as before, put a dark band ~1 screen pixel wide
                        // around every panel shape: a hairline close up, a large part of a
                        // 10-30 px panel, so fields went ~20% darker at middle zoom than close
                        // up or far away.) Mips coarser than 3 (12 texels a 96-texel panel)
                        // are not used: below that a margin of a few texels averages over
                        // half covered, and the panel filled its whole quad (gaps between
                        // buildings went yellow, +12%). Middle models end at ~6 px, where
                        // level 3 is only 2x minified.
                        // (The LOD worker's bakes draw panels the same way: their far pictures match the models.)
                        vec4 texel;
                        {
                            vec2 ts = uUseAtlas > .5 ? vec2(textureSize(uAtlas, 0).xy) : vec2(textureSize(uTopTexture, 0));
                            vec2 gx = dFdx(vUv) * ts, gy = dFdy(vUv) * ts;
                            float bias = min(-.32, 3. - .5 * log2(max(max(dot(gx, gx), dot(gy, gy)), 1e-8)));
                            texel = uUseAtlas > .5 ? texture(uAtlas, vec3(vUv, vLayer), bias) : texture(uTopTexture, vUv, bias);
                            if (texel.a < .5) discard;
                            base = texel.rgb / texel.a;
                        }
                    }
                    // 2.5D / 3.5D: its owner's colour over the whole model.
                    if (uTeamOnly > .5) { base = vColor; glowing = false; }
                    float diffuse = max(dot(normalize(vNormal), normalize(vec3(-.42,.86,.31))),0.0);
                    float shade = glowing ? 1.0 : mix(.72, 1.0, celShade(diffuse));
                    vec3 shaded = base * shade;
                    // (A face full in the light shows its colour as the 2D view does:
                    // the same brightness at any distance or angle, close models,
                    // middle models and the baked far views alike.)
                    if (!glowing) {
                        shaded = mix(shaded, vec3(.025,.035,.055), faceInkScaled(vUv, mix(.55, .75, uIsUnit), uInkScale) * .65);
                    }
                    float light = vLight < 0.0 ? -vLight - 1.0 : vLight;
                    float memoryShade = vLight < 0.0 ? mix(.55, 1.0, smoothstep(.14, .74, light)) : 1.0;
                    float fog = (1.0 - pow(1.0-clamp(light,0.0,1.0),1.3)*.42) * memoryShade;
                    outColor = vec4(shaded * fog,vAlpha);
                    vec4 depth = fract(gl_FragCoord.z * vec4(16777216.0,65536.0,256.0,1.0));
                    outPackedDepth = depth - depth.xxyz * vec4(0.0,1.0/256.0,1.0/256.0,1.0/256.0);
                }
            `;
            this.figureSources = { vs: figureVs, fs: figureFs };
            this.figureProgram = createProgram(gl, figureVs, figureFs);
            this.figureUniforms = this.figureUniformLocations(this.figureProgram);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }
        figureUniformLocations(program) {
            const gl = this.gl, U = {};
            for (const [k, n] of [['inkScale', 'InkScale'], ['coverageFade', 'CoverageFade'], ['animationMode', 'AnimationMode'], ['rig', 'Rig'], ['time', 'Time'],
                ['layerAlpha', 'LayerAlpha'], ['flyTime', 'FlyTime'], ['walkSurface', 'WalkSurface'], ['walkSurfaceBounds', 'WalkSurfaceBounds'],
                ['followWalkSurface', 'FollowWalkSurface'], ['isFlying', 'IsFlying'], ['isUnit', 'IsUnit'], ['viewProjection', 'ViewProjection'],
                ['topTexture', 'TopTexture'], ['atlas', 'Atlas'], ['useAtlas', 'UseAtlas'], ['sideTexture', 'SideTexture'], ['hasSideTexture', 'HasSideTexture'], ['teamOnly', 'TeamOnly']]) U[k] = gl.getUniformLocation(program, 'u' + n);
            return U;
        }
        // The figure program for the units' middle-distance models drawn from
        // the frame's columns on the GPU (a group's instances are its unit
        // slots; each instance's record (drawColumnModels' 28 floats: yaw and
        // scale, motion to the previous tick, height, owner colour, panel
        // layer, light...) is made in the vertex shader from the columns, as
        // _cmUnits made it in JS: ~0.5 us a unit a tick on the page, ~4 ms a
        // tick in a close view of a big fight). null where it cannot be made.
        ensureFigureSlotProgram() {
            if (this.figureSlotProgram !== undefined) return this.figureSlotProgram;
            this.figureSlotProgram = null;
            const gl = this.gl, src = this.figureSources;
            if (!src) return null;
            const attrs = `
                layout(location=3) in vec4 m0;
                layout(location=4) in vec4 m1;
                layout(location=5) in vec4 m2;
                layout(location=6) in vec4 m3;
                layout(location=7) in vec3 color;
                layout(location=8) in float alpha;
                layout(location=9) in float moveAmount;
                layout(location=10) in float phaseIn;
                layout(location=11) in vec3 trim;
                layout(location=12) in float light;
                layout(location=13) in vec4 detail;
                layout(location=14) in float atlasLayer;
                layout(location=15) in float statusLayer;`;
            const slot = `
                layout(location=3) in float aSlot;
                layout(location=13) in vec4 detail;
                uniform highp sampler2D uSlotF;
                uniform highp isampler2D uSlotI;
                uniform highp isampler2D uSlotO;
                uniform highp usampler2D uSlotV;
                uniform highp sampler2D uSlotVis;
                uniform int uSlotW, uSlotRows, uSlotFull, uSlotPlayer, uSlotStyleFlags;
                uniform float uSlotTile, uSlotLightNorm, uSlotHeightScale, uSlotStatus;
                uniform vec2 uSlotScale;
                uniform vec3 uSlotTint;
                uniform vec3 uSlotColors[9];
                uniform float uSlotLayers[9];
                vec4 m0, m1, m2, m3;
                vec3 color, trim;
                float alpha, moveAmount, phaseIn, light, atlasLayer, statusLayer;
                // Columns in bands of uSlotRows rows (_cmSlotTextures): floats
                // x y px py r facing prate amount phase; ints id flags; vision a byte.
                float slotF(int band, int s) { return texelFetch(uSlotF, ivec2(s % uSlotW, band * uSlotRows + s / uSlotW), 0).r; }
                int slotI(int band, int s) { return texelFetch(uSlotI, ivec2(s % uSlotW, band * uSlotRows + s / uSlotW), 0).r; }
                void fetchSlot() {
                    int s = int(aSlot + .5);
                    float wx = slotF(0, s), wy = slotF(1, s), x = wx / uSlotTile, z = wy / uSlotTile;
                    float size = clamp((2. * slotF(4, s) - 1.) * 1.4 / uSlotTile, .2, 1.5);
                    float sx = size * uSlotScale.x, sy = size * uSlotScale.y;
                    bool flying = (uSlotStyleFlags & 1) != 0;
                    if ((uSlotStyleFlags & 2) == 0) sy = (uSlotStyleFlags & 4) != 0 ? max(.24, sy) : max(.48 * uSlotScale.x, sy);
                    float vision = float(texelFetch(uSlotV, ivec2(s % uSlotW, s / uSlotW), 0).r);
                    // (uSlotHeightScale: the type's base-sight height, its catalog
                    // bakeHeight; a level or research never makes it taller.)
                    if ((uSlotStyleFlags & 8) == 0) sy *= uSlotHeightScale;
                    float facing = slotF(5, s), c = cos(facing), sn = sin(facing);
                    int id = slotI(0, s), flags = slotI(1, s);
                    int owner = texelFetch(uSlotO, ivec2(s % uSlotW, s / uSlotW), 0).r;
                    m0 = vec4(c * sx, 0.0, -sn * sx, (slotF(2, s) - wx) / uSlotTile);
                    m1 = vec4(flying ? mod(float(id) * 1.7, 6.283185307179586) : 0.0, sy, flying ? 1.0 : 0.0, (slotF(3, s) - wy) / uSlotTile);
                    m2 = vec4(sn * sx, 0.0, c * sx, slotF(6, s));
                    float lift = .012 + float((uint(id) * 1103515245u) % 7u) * .003 + (flying ? ((uSlotStyleFlags & 16) != 0 ? .36 : .30) : 0.0);
                    m3 = vec4(x, lift, z, 1.0);
                    int ownerIdx = clamp(owner + 1, 0, 8);
                    color = uSlotColors[ownerIdx];
                    alpha = 1.0;
                    moveAmount = slotF(7, s);
                    phaseIn = slotF(8, s);
                    trim = uSlotTint;
                    bool remembered = (flags & 65536) != 0;
                    float lit = remembered ? .14 : (uSlotFull != 0 || owner == uSlotPlayer) ? 1.0
                        : min(1.0, texelFetch(uSlotVis, ivec2(int(floor(x)), int(floor(z))), 0).r / uSlotLightNorm);
                    light = remembered ? -1.0 - lit : lit;
                    // (A remembered one's pose as last seen: no walk between ticks.)
                    if (remembered) m2.w = 0.0;
                    atlasLayer = uSlotLayers[ownerIdx];
                    statusLayer = uSlotStatus;
                }`;
            if (src.vs.indexOf(attrs) < 0 || src.vs.indexOf('void main() {') < 0) return null;
            const vs = src.vs.replace(attrs, slot).replace('void main() {', 'void main() {\n                    fetchSlot();');
            let program;
            try { program = createProgram(gl, vs, src.fs); } catch (err) { console.warn('[renderer3d] middle models from columns unavailable:', err && err.message || err); return null; }
            if (!program) return null;
            const U = this.figureUniformLocations(program);
            for (const n of ['SlotF', 'SlotI', 'SlotO', 'SlotV', 'SlotVis', 'SlotW', 'SlotRows', 'SlotFull', 'SlotPlayer', 'SlotStyleFlags', 'SlotTile', 'SlotLightNorm', 'SlotHeightScale',
                'SlotStatus', 'SlotScale', 'SlotTint', 'SlotColors', 'SlotLayers']) U[n] = gl.getUniformLocation(program, 'u' + n);
            this.figureSlotUniforms = U;
            return this.figureSlotProgram = program;
        }

        // The figure program for the structures' middle models (drawColumnModels,
        // _cmStructGpu): a group's instances are the slots of a style's
        // structures; each instance's record made here from the columns, and
        // the instance culled unless STRUCT_MID_GLSL picks it (and it is alive,
        // seen, not a close model). null where it cannot be made.
        ensureFigureStructProgram() {
            if (this.figureStructProgram !== undefined) return this.figureStructProgram;
            this.figureStructProgram = null;
            const gl = this.gl, src = this.figureSources;
            if (!src) return null;
            const attrs = `
                layout(location=3) in vec4 m0;
                layout(location=4) in vec4 m1;
                layout(location=5) in vec4 m2;
                layout(location=6) in vec4 m3;
                layout(location=7) in vec3 color;
                layout(location=8) in float alpha;
                layout(location=9) in float moveAmount;
                layout(location=10) in float phaseIn;
                layout(location=11) in vec3 trim;
                layout(location=12) in float light;
                layout(location=13) in vec4 detail;
                layout(location=14) in float atlasLayer;
                layout(location=15) in float statusLayer;`;
            const slot = `
                layout(location=3) in float aSlot;
                layout(location=13) in vec4 detail;
                uniform highp sampler2D uSX, uSY, uSAngle, uSEnergy, uSAmount, uSVis;
                uniform highp isampler2D uSOwner, uSFlags, uSKind;
                uniform highp usampler2D uSAlive, uSMask, uSOcc;
                uniform int uSW, uSFull, uSGroup;
                uniform float uSTile, uSLightNorm, uSStatus, uSEdgeHeight, uSHeightRatio;
                uniform vec2 uSScale;
                uniform vec3 uSTint;
                uniform vec3 uSColors[9];
                uniform float uSLayers[9];
                ${STRUCT_MID_GLSL}
                vec4 m0, m1, m2, m3;
                vec3 color, trim;
                float alpha, moveAmount, phaseIn, light, atlasLayer, statusLayer;
                bool sCulled;
                // uSGroup: 1 turns (a tower's angle), 2 sinks when a unit is
                // on it, 4 / 8 only while its amount is above / at zero (a
                // mine's two codes: its slot is in both groups).
                void fetchStructSlot() {
                    int s = int(aSlot + .5);
                    ivec2 t = ivec2(s % uSW, s / uSW);
                    sCulled = true;
                    float x = texelFetch(uSX, t, 0).r / uSTile, z = texelFetch(uSY, t, 0).r / uSTile;
                    int kind = texelFetch(uSKind, t, 0).r;
                    if (texelFetch(uSAlive, t, 0).r == 0u || kind == 6) return;
                    if (kind < 4 && texelFetch(uSEnergy, t, 0).r <= 0.) return;
                    if (texelFetch(uSMask, t, 0).r == 255u) return;
                    if ((uSGroup & 12) != 0 && ((uSGroup & 4) != 0) != (texelFetch(uSAmount, t, 0).r > 0.)) return;
                    int flags = texelFetch(uSFlags, t, 0).r;
                    bool remembered = (flags & 4194304) != 0;
                    float vis = uSFull != 0 ? 1. : texelFetch(uSVis, ivec2(floor(vec2(x, z))), 0).r;
                    if (!remembered && !(vis > 0.)) return;
                    if (!structMid(vec2(x, z), kind, uSEdgeHeight, uSHeightRatio)) return;
                    sCulled = false;
                    float sx = uSScale.x, sy = uSScale.y;
                    if ((uSGroup & 2) != 0 && texelFetch(uSOcc, t, 0).r != 0u) sy = min(sy, max(.05, min(.14, sy * .25)));
                    float facing = (uSGroup & 1) != 0 ? 1.5707963267948966 - texelFetch(uSAngle, t, 0).r : 0.;
                    float c = cos(facing), sn = sin(facing);
                    m0 = vec4(c * sx, 0., -sn * sx, 0.);
                    m1 = vec4(0., sy, 0., 0.);
                    m2 = vec4(sn * sx, 0., c * sx, 0.);
                    m3 = vec4(x, 0., z, 1.);
                    int oi = clamp(texelFetch(uSOwner, t, 0).r + 1, 0, 8);
                    color = uSColors[oi];
                    alpha = 1.; moveAmount = 0.; phaseIn = 0.;
                    trim = uSTint;
                    // (Full visibility: fully lit, as the close models and the sprites have it. vis is 1 there, not
                    // a light count: divided by the light range (6) it lit every middle model at 1/6, ~67% of the
                    // close tier's brightness, a dark band between the close models and the far sprites.)
                    float lit = remembered ? .14 : uSFull != 0 ? 1. : min(1., vis / uSLightNorm);
                    light = remembered ? -1. - lit : lit;
                    atlasLayer = uSLayers[oi];
                    statusLayer = uSStatus;
                }`;
            if (src.vs.indexOf(attrs) < 0 || src.vs.indexOf('void main() {') < 0) return null;
            const vs = src.vs.replace(attrs, slot).replace('void main() {', 'void main() {\n                    fetchStructSlot();\n                    if (sCulled) { gl_Position = vec4(2., 2., 2., 1.); return; }');
            let program;
            try { program = createProgram(gl, vs, src.fs); } catch (err) { console.warn('[renderer3d] structure middle models on the GPU unavailable:', err && err.message || err); return null; }
            if (!program) return null;
            const U = this.figureUniformLocations(program);
            for (const n of ['SX', 'SY', 'SAngle', 'SEnergy', 'SAmount', 'SVis', 'SOwner', 'SFlags', 'SKind', 'SAlive', 'SMask', 'SOcc', 'SW', 'SFull', 'SGroup',
                'STile', 'SLightNorm', 'SStatus', 'SEdgeHeight', 'SHeightRatio', 'SScale', 'STint', 'SColors', 'SLayers', 'SelVP', 'SelView', 'SelMidPx', 'SelCss']) U[n] = gl.getUniformLocation(program, 'u' + n);
            this.figureStructUniforms = U;
            return this.figureStructProgram = program;
        }
        // The selection's uniforms (STRUCT_MID_GLSL), the program in use.
        _structMidUniforms(U) {
            const gl = this.gl;
            uniformFvCached(gl, U, '_cSelVP', U.SelVP, this.selectViewProjection || this.tmpViewProjection, 16);
            gl.uniform4f(U.SelView, this.lodProjectionScale || 0, viewW / Math.max(1, this.cssWidth), viewH / Math.max(1, this.cssHeight), Math.max(1, this.cssHeight));
            gl.uniform1f(U.SelMidPx, this.structGpuOn ? (Defence3Renderer3D.midModelPx ?? STRUCT_MID_PX) : 0);
            gl.uniform2f(U.SelCss, Math.max(1, this.cssWidth), Math.max(1, this.cssHeight));
        }

        getFigureMesh(key, style) {
            const miniature = style?.miniature;
            const cacheKey = miniature ? key + '/' + style.modelKey : key;
            let mesh = this.figureMeshes.get(cacheKey);
            if (mesh) return mesh;
            let gl = this.gl;
            // Close panels include upright labels. The shared middle-distance
            // cap contains just the icon, so it turns with the model.
            const localCap = key.endsWith(':cap');
            let simplified = key.endsWith(':lod') ? 1 : key.endsWith(':lod2') || localCap ? 2 : 0;
            let data = createFigureData(simplified ? key.slice(0, key.lastIndexOf(':')) : key, simplified, localCap, miniature);
            mesh = createMesh(gl, data.positions, data.normals, data.indices, data.uvs);
            mesh.details = data.details;
            mesh.rig = figureRig(key);
            this.bindFigureInstanceAttributes(mesh);
            gl.bindVertexArray(mesh.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, data.details, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(13);
            gl.vertexAttribPointer(13, 4, gl.FLOAT, false, 16, 0);
            gl.bindVertexArray(null);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            this.figureMeshes.set(cacheKey, mesh);
            return mesh;
        }

        getFigureMeshKey(object) {
            // The kind follows fields fixed for an object's life (model,
            // weapon, flags); objects are reused between frames.
            let kind = object._r3dKind;
            if (kind === undefined || object._r3dKindModel !== object.modelKey || object._r3dKindWeapon !== object.weaponType) {
                kind = object._r3dKind = proceduralKind(object);
                object._r3dKindModel = object.modelKey;
                object._r3dKindWeapon = object.weaponType;
            }
            if (!kind) return null;
            // Detail follows the object's own on-screen size (its view depth),
            // not just the zoom: a far corner of a tilted view is small even
            // when zoomed in. A little hysteresis keeps a model from flipping
            // between meshes at the threshold while the camera moves.
            const size = object.modelKey?.startsWith('unit_')
                ? Math.max(object.scaleX, object.scaleY || 0, object.scaleZ) * Math.max(1, this.pixelRatio || 1)
                : Math.max(object.scaleX, object.scaleZ);
            const pixels = this.pixelsPerWorldAt(Number(object.x) || 0, 0, Number(object.z) || 0) * size;
            let level = figureLodLevel(object._r3dLod | 0, pixels);
            object._r3dLod = level;
            if (!level) return kind;
            let lod = lodMeshKeys.get(kind);
            if (!lod) lodMeshKeys.set(kind, lod = [kind + ':lod', kind + ':lod2']);
            return lod[level - 1];
        }

        // On-screen CSS pixels per world unit at a point, from its depth along
        // the view direction (orthographic flat view: the zoom).
        pixelsPerWorldAt(x, y, z) {
            let eye = this.lodEye, f = this.lodForward;
            if (!eye || !this.lodProjectionScale) return this.lodPixelsPerWorld || 32;
            let depth = (x - eye[0]) * f[0] + (y - eye[1]) * f[1] + (z - eye[2]) * f[2];
            return this.lodProjectionScale / Math.max(0.1, depth);
        }

        getPrimitiveMesh(object) {
            return object && object.renderShape === 'cylinder' ? this.cylinderMesh : this.cubeMesh;
        }

        // Settings > Rendering. MSAA and resolution changes reallocate the
        // scene target on the next resize; everything else is per frame.
        setGraphicsOptions(options) {
            // Called every frame with the settings object, which is replaced
            // (not mutated) on change.
            if (options === this.graphicsSource) return;
            this.graphicsSource = options;
            if (!this.supported || !this.postProcess || typeof normalizeGraphicsOptions !== 'function') return;
            let next = normalizeGraphicsOptions(options);
            let prev = this.graphicsOptions;
            if (prev && JSON.stringify(prev) === JSON.stringify(next)) return;
            this.graphicsOptions = next;
            let samples = (next.aa === 'msaa' || next.aa === 'msaa_fxaa') ? this.supportedSceneSamples : 0;
            if (samples !== this.sceneSamples || !prev || prev.resolution !== next.resolution) {
                this.sceneSamples = samples;
                this.sceneTargetSize.width = this.sceneTargetSize.height = 0;
                if (this.cssWidth > 0 && this.cssHeight > 0) this.resize(this.cssWidth, this.cssHeight);
            }
        }

        setEnabled(enabled) {
            this.enabled = !!enabled && this.supported;
            this.canvas.style.display = this.enabled ? 'block' : 'none';
        }

        // The GPU's time for a frame (EXT_disjoint_timer_query_webgl2, where
        // the browser has it): begun and ended around render(), read a few
        // frames later when the result is there. gpuFrameMs: smoothed; -1
        // while unknown. One query at a time is in flight per frame drawn.
        gpuTimerBegin() {
            const gl = this.gl;
            if (this.gpuTimerExt === undefined) { this.gpuTimerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2') || null; this.gpuQueries = []; this.gpuQueryFree = []; this.gpuFrameMs = -1; this.gpuFrameMsMax = 0; }
            const ext = this.gpuTimerExt;
            if (!ext) return;
            // Profilers can own a timer on this context too. Never nest one
            // or let our matching end close somebody else's query.
            const active = gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY);
            if (active) { if (active !== this.gpuQuery) this.gpuQuery = null; return; }
            // (Results of earlier frames, oldest first.)
            while (this.gpuQueries.length) {
                const q = this.gpuQueries[0];
                if (!gl.isQuery(q)) { this.gpuQueries.shift(); continue; }
                if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
                this.gpuQueries.shift();
                if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
                    const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
                    this.gpuFrameMs = this.gpuFrameMs < 0 ? ms : this.gpuFrameMs + (ms - this.gpuFrameMs) * 0.1;
                    this.gpuFrameMsMax = Math.max(ms, this.gpuFrameMsMax * 0.995);
                }
                // (Read queries are used again: one made and deleted a frame was a WebGLQuery of garbage a frame.)
                this.gpuQueryFree.push(q);
            }
            this.gpuQuery = null;
            if (this.gpuQueries.length >= 8) return;
            this.gpuQuery = this.gpuQueryFree.pop() || gl.createQuery();
            gl.beginQuery(ext.TIME_ELAPSED_EXT, this.gpuQuery);
        }
        gpuTimerEnd() {
            if (!this.gpuQuery) return;
            const gl = this.gl, target = this.gpuTimerExt.TIME_ELAPSED_EXT;
            if (gl.getQuery(target, gl.CURRENT_QUERY) === this.gpuQuery) {
                gl.endQuery(target);
                this.gpuQueries.push(this.gpuQuery);
            } else gl.deleteQuery(this.gpuQuery);
            this.gpuQuery = null;
        }

        resizeForSnapshot(snapshot) {
            let pad = Math.max(0, Number(snapshot.viewPad) || 0);
            this.resize((Number(snapshot.viewportWidth) || 1) + 2 * pad, (Number(snapshot.viewportHeight) || 1) + 2 * pad);
        }

        resize(width, height) {
            if (!this.supported) return;
            let safeWidth = Math.max(1, Math.floor(width || 1));
            let safeHeight = Math.max(1, Math.floor(height || 1));
            // Match 2D's native display pixels instead of asking the browser to
            // rescale a 1.5x canvas on a 2x display. Bound large-screen GPU cost.
            const pixelBudget = 6000000;
            this.pixelRatio = Math.min(window.devicePixelRatio || 1, Math.max(1, Math.sqrt(pixelBudget / (safeWidth * safeHeight))));
            // Settings > Max render height (renderer.js renderMaxHeight): the
            // view's short side, without the slide's margin, in drawn pixels.
            const maxHeight = typeof renderMaxHeight === 'number' ? renderMaxHeight : 0;
            if (maxHeight > 0) {
                const pad = typeof getRenderViewPad === 'function' ? getRenderViewPad() : 0;
                this.pixelRatio = Math.min(this.pixelRatio, maxHeight / Math.max(1, Math.min(safeWidth, safeHeight) - 2 * pad));
            }
            // Resolution scale renders fewer pixels; the canvas is stretched back by CSS.
            let resolution = this.graphicsOptions ? this.graphicsOptions.resolution : 1;
            if (resolution < 1) this.pixelRatio *= resolution;
            this.cssWidth = safeWidth;
            this.cssHeight = safeHeight;
            let deviceWidth = Math.max(1, Math.floor(safeWidth * this.pixelRatio));
            let deviceHeight = Math.max(1, Math.floor(safeHeight * this.pixelRatio));
            if (this.canvas.width !== deviceWidth || this.canvas.height !== deviceHeight) {
                this.canvas.width = deviceWidth;
                this.canvas.height = deviceHeight;
                this.canvas.style.width = safeWidth + 'px';
                this.canvas.style.height = safeHeight + 'px';
            }
            this.ensureSceneRenderTarget(deviceWidth, deviceHeight);
            this.gl.viewport(0, 0, deviceWidth, deviceHeight);
        }

        ensureSceneRenderTarget(width, height) {
            if (!this.sceneFramebuffer || !this.sceneColorTexture || !this.sceneDepthTexture) return;
            if (this.sceneTargetSize.width === width && this.sceneTargetSize.height === height) return;
            let gl = this.gl;
            this.sceneTargetSize.width = width;
            this.sceneTargetSize.height = height;

            gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTexture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthColorTexture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTexture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, width, height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);

            gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFramebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneColorTexture, 0);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.sceneDepthColorTexture, 0);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sceneDepthTexture, 0);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthPackFramebuffer);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneDepthColorTexture, 0);
            if (this.sceneSamples) {
                // Color and depth only: packed depth for overlays is taken from
                // the resolved depth texture, so a multisampled packed-depth
                // attachment would only cost fill rate and bandwidth.
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFramebuffer);
                for (let i of [0, 2]) {
                    gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaBuffers[i]);
                    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.sceneSamples, i === 2 ? gl.DEPTH_COMPONENT24 : gl.RGBA8, width, height);
                    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i === 2 ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msaaBuffers[i]);
                }
                gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
                if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.sceneSamples = 0;
                gl.bindRenderbuffer(gl.RENDERBUFFER, null);
            }
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            this.overlayDepthCache.clear();
            this.overlayDepthFrame = null;
        }

        // Depth is resolved only for overlay occlusion readback.
        resolveScene(withDepth = false) {
            if (!this.sceneSamples) return;
            let gl = this.gl, { width, height } = this.sceneTargetSize;
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaFramebuffer);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneFramebuffer);
            gl.readBuffer(gl.COLOR_ATTACHMENT0);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, withDepth ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT, gl.NEAREST);
            gl.drawBuffers(this.sceneDrawBuffers);
        }

        captureOverlayDepthFrame() {
            let gl = this.gl;
            let width = this.sceneTargetSize.width;
            let height = this.sceneTargetSize.height;
            if (width <= 0 || height <= 0) {
                this.overlayDepthFrame = null;
                return;
            }
            if (this.sceneSamples || this.columnLayers) {
                // Packed depth bytes cannot be averaged by MSAA: pack the resolved
                // depth texture instead. Column sprites also need this in non-MSAA
                // mode: alpha blending their color must not blend packed depth bytes.
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthPackFramebuffer);
                gl.disable(gl.DEPTH_TEST);
                gl.disable(gl.BLEND);
                gl.useProgram(this.presentProgram);
                gl.bindVertexArray(this.presentVao);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTexture);
                gl.uniform1i(this.presentUniforms.texture, 0);
                gl.uniform1i(this.presentUniforms.packDepth, 1);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                gl.enable(gl.DEPTH_TEST);
            }
            let requiredLength = width * height * 4;
            // Frame validity is cleared by render/resize; keep the large backing
            // buffer separately so overlays do not allocate a screenful every frame.
            if (!this.overlayDepthBytes || this.overlayDepthBytes.length !== requiredLength) {
                this.overlayDepthBytes = new Uint8Array(requiredLength);
            }
            this.overlayDepthFrame = { width, height, bytes: this.overlayDepthBytes };
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneFramebuffer);
            gl.readBuffer(gl.COLOR_ATTACHMENT1);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, this.overlayDepthFrame.bytes);
            gl.readBuffer(gl.COLOR_ATTACHMENT0);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        }

        // The player's brightness (the top bar's slider, main.js
        // displayBrightness: a power of two, 0 the middle): the post pass's
        // and the plain blit's, 2D and 3D alike.
        viewExposure() {
            const b = typeof displayBrightness === 'number' && Number.isFinite(displayBrightness) ? displayBrightness : 0;
            return Math.pow(2, Math.max(-1, Math.min(1, b)));
        }

        presentSceneToCanvas(flat = false) {
            let gl = this.gl;
            let post = this.postProcess, options = this.graphicsOptions;
            // (false: its first variant still compiles in the background, so
            // this frame is the plain blit below.)
            if (post && options && post.isActive(options, flat) && post.render(options, {
                    colorTex: this.sceneColorTexture, depthTex: this.sceneDepthTexture,
                    width: this.sceneTargetSize.width, height: this.sceneTargetSize.height,
                    near: this.projectionNear || .1, far: this.projectionFar || 220, flat, quadVao: this.presentVao,
                    pixelsPerWorld: this.lodPixelsPerWorld, pixelRatio: this.pixelRatio,
                    projectionScale: (this.lodProjectionScale || 0) * this.pixelRatio,
                    shadow: flat ? null : this.shadowFrame, exposure: this.viewExposure()
                }) !== false) return;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, this.sceneTargetSize.width, this.sceneTargetSize.height);
            gl.disable(gl.DEPTH_TEST);
            gl.useProgram(this.presentProgram);
            gl.bindVertexArray(this.presentVao);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTexture);
            gl.uniform1i(this.presentUniforms.texture, 0);
            gl.uniform1i(this.presentUniforms.packDepth, 0);
            gl.uniform1f(this.presentUniforms.exposure, this.viewExposure());
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.bindVertexArray(null);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.enable(gl.DEPTH_TEST);
        }

        adjustOrbit(deltaYaw, deltaPitch) {
            this.orbitYaw += Number(deltaYaw) || 0;
            this.orbitPitch = Math.max(0.38, Math.min(1.42, this.orbitPitch + (Number(deltaPitch) || 0)));
        }

        getGroundMovementBasis() {
            return {
                forwardX: -Math.sin(this.orbitYaw),
                forwardZ: -Math.cos(this.orbitYaw),
                rightX: Math.cos(this.orbitYaw),
                rightZ: -Math.sin(this.orbitYaw)
            };
        }

        uploadBackgroundTexture(sourceCanvas, version) {
            let gl = this.gl;
            let needsUpload = this.backgroundTextureSource !== sourceCanvas || this.backgroundTextureVersion !== version || this.backgroundTextureSize.width !== sourceCanvas.width || this.backgroundTextureSize.height !== sourceCanvas.height;
            if (!needsUpload) return;
            gl.bindTexture(gl.TEXTURE_2D, this.backgroundTexture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            if (this.backgroundTextureSize.width !== sourceCanvas.width || this.backgroundTextureSize.height !== sourceCanvas.height) {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
                this.backgroundTextureSize.width = sourceCanvas.width;
                this.backgroundTextureSize.height = sourceCanvas.height;
            } else {
                // (Only what changed, by a small canvas of it: the whole one is up to 16 MB.)
                const W = sourceCanvas.width, H = sourceCanvas.height, R = this.backgroundTextureSource === sourceCanvas && typeof backgroundChangedSince === 'function' ? backgroundChangedSince(this.backgroundTextureVersion) : null;
                const x = R ? Math.max(0, Math.floor(R.minX * W) - 2) : 0, y = R ? Math.max(0, Math.floor(R.minY * H) - 2) : 0, w = R ? Math.min(W, Math.ceil(R.maxX * W) + 2) - x : W, h = R ? Math.min(H, Math.ceil(R.maxY * H) + 2) - y : H;
                if (R && w > 0 && h > 0 && w * h < W * H / 2) {
                    const part = this.backgroundPart || (this.backgroundPart = document.createElement('canvas'));
                    part.width = w; part.height = h;
                    part.getContext('2d').drawImage(sourceCanvas, x, y, w, h, 0, 0, w, h);
                    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, H - y - h, gl.RGBA, gl.UNSIGNED_BYTE, part);
                } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
            }
            this.backgroundTextureVersion = version;
            this.backgroundTextureSource = sourceCanvas;
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.generateMipmap(gl.TEXTURE_2D);
        }

        // The fog's light grid (R32F, a texel a tile), when its version moves.
        uploadFogGrid(G) {
            if (!G || !G.data) return false;
            const gl = this.gl;
            if (!this.fogGridTexture) this.fogGridTexture = createTexture(gl);
            gl.bindTexture(gl.TEXTURE_2D, this.fogGridTexture);
            if (this.fogGridVersion === G.version && this.fogGridData === G.data && this.fogGridW === G.width && this.fogGridH === G.height) return true;
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
            if (this.fogGridW !== G.width || this.fogGridH !== G.height) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, G.width, G.height, 0, gl.RED, gl.FLOAT, G.data);
            else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, G.width, G.height, gl.RED, gl.FLOAT, G.data);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            this.fogGridVersion = G.version; this.fogGridData = G.data; this.fogGridW = G.width; this.fogGridH = G.height;
            return true;
        }
        uploadFogTexture(source, version) {
            if (!source) return;
            let gl = this.gl;
            let resized = this.fogTextureSize.width !== source.width || this.fogTextureSize.height !== source.height;
            if (!resized && this.fogTextureSource === source && this.fogTextureVersion === version) return;
            gl.bindTexture(gl.TEXTURE_2D, this.fogTexture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            if (resized) {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
                this.fogTextureSize = { width: source.width, height: source.height };
            } else {
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
            }
            this.fogTextureVersion = version;
            this.fogTextureSource = source;
        }

        // How far the camera has moved since the units' last new frame (radians, tiles, share of the view's size), summed
        // over the views drawn: _columnStoreUploadNear uploads ahead by it. A jump (another place, a new view) is no motion.
        _noteViewMotion(cx, cz, yaw, pitch, size) {
            const V = this.viewMotion || (this.viewMotion = { cx, cz, yaw, pitch, size, turn: 0, pan: 0, zoom: 0 });
            const turn = Math.abs(yaw - V.yaw) + Math.abs(pitch - V.pitch), pan = Math.hypot(cx - V.cx, cz - V.cz), zoom = Math.abs(size / V.size - 1);
            if (turn < 1) V.turn += turn;
            if (pan < size) V.pan += pan;
            if (zoom < 1) V.zoom += zoom;
            V.cx = cx; V.cz = cz; V.yaw = yaw; V.pitch = pitch; V.size = size;
        }
        buildViewProjection(snapshot) {
            let pad = Math.max(0, Number(snapshot.viewPad) || 0);
            this.viewPad = pad;
            let viewW = Math.max(1, Number(snapshot.viewportWidth) || 1);
            let viewH = Math.max(1, Number(snapshot.viewportHeight) || 1);
            let growX = (viewW + 2 * pad) / viewW, growY = (viewH + 2 * pad) / viewH;
            if (snapshot.flat2d) {
                // World X/Z map exactly to the existing 2D mouse/camera math.
                const camera = snapshot.camera;
                const m = this.tmpViewProjection;
                m.fill(0);
                m[0] = 2 / (camera.visibleWidth * growX);
                m[9] = -2 / (camera.visibleHeight * growY);
                m[6] = -0.001;
                m[12] = -camera.centerX * m[0];
                m[13] = -camera.centerZ * m[9];
                m[15] = 1;
                invertMatrix4(this.tmpInverseViewProjection, m);
                this.lodProjectionScale = 0;
                this._noteViewMotion(camera.centerX, camera.centerZ, 0, 0, camera.visibleWidth);
                return;
            }
            let aspect = Math.max(1e-4, (viewW + 2 * pad) / (viewH + 2 * pad));
            let camera = snapshot.camera || {};
            let centerX = Number(camera.centerX) || 0;
            let centerZ = Number(camera.centerZ) || 0;
            let visibleWidth = Math.max(1.2, Number(camera.visibleWidth) || 1.2);
            let visibleHeight = Math.max(1.2, Number(camera.visibleHeight) || 1.2);
            let distance = Math.max(1.8, Math.max(visibleWidth, visibleHeight) * 1.25);
            this._noteViewMotion(centerX, centerZ, this.orbitYaw, this.orbitPitch, distance);
            let horizontalDistance = Math.cos(this.orbitPitch) * distance;
            let eye = [
                centerX + Math.sin(this.orbitYaw) * horizontalDistance,
                Math.sin(this.orbitPitch) * distance,
                centerZ + Math.cos(this.orbitYaw) * horizontalDistance
            ];
            let target = [centerX, 0, centerZ];
            // Overscan widens the field of view by exactly the margin, so the
            // view itself projects as without it.
            // The old fixed far plane clipped the entire arena at scale.
            const far = Math.max(220, distance + Math.hypot(snapshot.worldWidth || 0, snapshot.worldHeight || 0) * 2);
            // Keep useful depth precision for thin ground decals at map scale.
            // The near plane stays well below the camera's ground clearance.
            this.projectionNear=Math.max(.1,eye[1]*.05);this.projectionFar=far;
            perspective(this.tmpProjection, 2 * Math.atan(Math.tan(0.37) * growY), aspect, this.projectionNear, far);
            // CSS pixels per world unit at view depth 1; divide by a point's
            // depth along the view direction for its on-screen scale.
            this.lodProjectionScale = this.cssHeight * this.tmpProjection[5] / 2;
            this.lodPixelsPerWorld = this.lodProjectionScale / distance;
            let lodEye = this.lodEye || (this.lodEye = new Float32Array(3));
            let lodForward = this.lodForward || (this.lodForward = new Float32Array(3));
            lodEye[0] = eye[0]; lodEye[1] = eye[1]; lodEye[2] = eye[2];
            let fx = centerX - eye[0], fy = -eye[1], fz = centerZ - eye[2], fl = Math.hypot(fx, fy, fz) || 1;
            lodForward[0] = fx / fl; lodForward[1] = fy / fl; lodForward[2] = fz / fl;
            lookAt(this.tmpView, eye, target, [0, 1, 0]);
            multiplyMatrices(this.tmpViewProjection, this.tmpProjection, this.tmpView);
            invertMatrix4(this.tmpInverseViewProjection, this.tmpViewProjection);
            (this.selectViewProjection || (this.selectViewProjection = new Float32Array(16))).set(this.tmpViewProjection);
        }

        getGroundViewportBounds(snapshot, paddingTiles = 0) {
            if (!snapshot) return null;
            let footprint = this.getGroundFrustumPolygon(snapshot);
            if (!footprint || footprint.length < 3) return null;
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            for (let point of footprint) {
                minX = Math.min(minX, point.x);
                minY = Math.min(minY, point.y);
                maxX = Math.max(maxX, point.x);
                maxY = Math.max(maxY, point.y);
            }
            let pad = Math.max(0, Number(paddingTiles) || 0);
            let worldWidth = Number(snapshot.worldWidth) || 0;
            let worldHeight = Number(snapshot.worldHeight) || 0;
            return {
                minGx: Math.floor(minX - pad),
                minGy: Math.floor(minY - pad),
                maxGx: worldWidth > 0 ? Math.min(worldWidth - 1, Math.ceil(maxX + pad)) : Math.ceil(maxX + pad),
                maxGy: worldHeight > 0 ? Math.min(worldHeight - 1, Math.ceil(maxY + pad)) : Math.ceil(maxY + pad)
            };
        }

        // `viewOnly`: the view's footprint without the overscan margin.
        getGroundFrustumPolygon(snapshot, viewOnly = false) {
            if (!snapshot) return null;
            this.resizeForSnapshot(snapshot);
            this.buildViewProjection(snapshot);
            let pad = viewOnly ? (this.viewPad || 0) : 0;
            let sx = this.cssWidth > 0 ? (this.cssWidth - 2 * pad) / this.cssWidth : 1;
            let sy = this.cssHeight > 0 ? (this.cssHeight - 2 * pad) / this.cssHeight : 1;

            let corners = [];
            for (let z of [-1, 1]) {
                for (let y of [-sy, sy]) {
                    for (let x of [-sx, sx]) {
                        corners.push(transformClipToWorld(this.tmpInverseViewProjection, x, y, z));
                    }
                }
            }

            let points = [];
            let addPoint = (x, y) => {
                if (!Number.isFinite(x) || !Number.isFinite(y)) return;
                if (points.some(point => Math.abs(point.x - x) < 1e-5 && Math.abs(point.y - y) < 1e-5)) return;
                points.push({ x, y });
            };
            let edgeBits = [1, 2, 4];
            for (let i = 0; i < corners.length; i++) {
                let a = corners[i];
                if (!a) continue;
                for (let bit of edgeBits) {
                    let j = i ^ bit;
                    if (j <= i) continue;
                    let b = corners[j];
                    if (!b) continue;
                    let ay = a[1], by = b[1];
                    if (Math.abs(ay) < 1e-6) addPoint(a[0], a[2]);
                    if (Math.abs(by) < 1e-6) addPoint(b[0], b[2]);
                    if ((ay < 0 && by > 0) || (ay > 0 && by < 0)) {
                        let t = -ay / (by - ay);
                        addPoint(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
                    }
                }
            }
            if (points.length < 3) return null;
            let centerX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
            let centerY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
            points.sort((a, b) => Math.atan2(a.y - centerY, a.x - centerX) - Math.atan2(b.y - centerY, b.x - centerX));
            return points;
        }

        // View coordinates (relative to the game area).
        projectWorldToScreen(x, y, z) {
            let projected = this.projectWorldToCanvasDetailed(x, y, z);
            if (!projected) return null;
            return {
                x: projected.x - (this.viewPad || 0),
                y: projected.y - (this.viewPad || 0),
            };
        }

        projectWorldToScreenDetailed(x, y, z) {
            let projected = this.projectWorldToCanvasDetailed(x, y, z);
            if (projected) { projected.x -= this.viewPad || 0; projected.y -= this.viewPad || 0; }
            return projected;
        }

        // Canvas coordinates (include the overscan): for drawing on the canvases.
        projectWorldToCanvas(x, y, z) {
            let projected = this.projectWorldToCanvasDetailed(x, y, z);
            return projected ? { x: projected.x, y: projected.y } : null;
        }

        projectWorldToCanvasDetailed(x, y, z) {
            let clipX = this.tmpViewProjection[0] * x + this.tmpViewProjection[4] * y + this.tmpViewProjection[8] * z + this.tmpViewProjection[12];
            let clipY = this.tmpViewProjection[1] * x + this.tmpViewProjection[5] * y + this.tmpViewProjection[9] * z + this.tmpViewProjection[13];
            let clipZ = this.tmpViewProjection[2] * x + this.tmpViewProjection[6] * y + this.tmpViewProjection[10] * z + this.tmpViewProjection[14];
            let clipW = this.tmpViewProjection[3] * x + this.tmpViewProjection[7] * y + this.tmpViewProjection[11] * z + this.tmpViewProjection[15];
            if (!clipW || clipW <= 0) return null;
            let invW = 1 / clipW;
            let ndcX = clipX * invW;
            let ndcY = clipY * invW;
            let ndcZ = clipZ * invW;
            return {
                x: (ndcX * 0.5 + 0.5) * this.cssWidth,
                y: (1 - (ndcY * 0.5 + 0.5)) * this.cssHeight,
                depth01: ndcZ * 0.5 + 0.5,
                clipW,
                ndcZ,
            };
        }


        pickRenderedSource(screenX, screenY, candidates) {
            if (this.scaleLayers) return this.pickScaleSource(screenX, screenY, candidates);
            if (!this.pickInverseViewProjection || !this.pickObjects) return null;
            this.syncUnitLayerPickPositions();
            let pickPad = this.pickViewPad || 0;
            screenX += pickPad;
            screenY += pickPad;
            const nx = screenX / this.cssWidth * 2 - 1, ny = 1 - screenY / this.cssHeight * 2;
            const near = transformClipToWorld(this.pickInverseViewProjection, nx, ny, -1);
            const far = transformClipToWorld(this.pickInverseViewProjection, nx, ny, 1);
            if (!near || !far) return null;
            let bestT = 1, best = null;
            const texturePixels = new Map();
            const pose = [0, 0, 0];
            for (const { object: o, mesh } of this.pickObjects) {
                if (!candidates.has(o.pickSource) || o.pickSource.dead || o.pickSource.energy <= 0) continue;
                const c = Math.cos(o.rotationY), s = Math.sin(o.rotationY);
                const local = p => {
                    const x = p[0] - o.x, z = p[2] - o.z;
                    return [(c * x - s * z) / o.scaleX, (p[1] - this.walkSurfaceObjectY(o)) / o.scaleY, (s * x + c * z) / o.scaleZ];
                };
                const a = local(near), b = local(far), d = b.map((v, i) => v - a[i]);
                // Conservative animated bounds first; triangles only for objects under the pointer.
                const margin = mesh.details ? 1.5 : 0;
                let lo = 0, hi = bestT;
                for (let axis = 0; axis < 3; axis++) {
                    const min = mesh.bounds[axis] - margin, max = mesh.bounds[axis + 3] + margin;
                    if (Math.abs(d[axis]) < 1e-10) {
                        if (a[axis] < min || a[axis] > max) { hi = -1; break; }
                    } else {
                        const t0 = (min - a[axis]) / d[axis], t1 = (max - a[axis]) / d[axis];
                        lo = Math.max(lo, Math.min(t0, t1));
                        hi = Math.min(hi, Math.max(t0, t1));
                    }
                }
                if (lo > hi) continue;
                const vertices = new Float64Array(mesh.positions.length);
                for (let i = 0; i < mesh.positions.length / 3; i++) {
                    let x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
                    if (mesh.details) {
                        const mode = o.animationMode || 0, speed = mode === 2 ? 8 : mode === 4 ? 14 : mode === 7 ? 2 : 10;
                        const phase = (o.walkPhase || 0) + (mode === 1 || o.historyGhost ? 0 : (this.animationTime || 0) * speed);
                        poseFigureVertex(pose, x, y, z, mesh.details, i, phase, o.moveAmount || 0, mode, mesh.rig || 0, this.animationTime || 0);
                        x = pose[0]; y = pose[1]; z = pose[2];
                        if (mesh.details[i * 4 + 1] === 11 || (mesh.details[i * 4] === 4 && mesh.details[i * 4 + 3] > .5)) {
                            const px = x;
                            x = c * x - s * z;
                            z = s * px + c * z;
                        }
                    }
                    vertices[i * 3] = x;
                    vertices[i * 3 + 1] = y;
                    vertices[i * 3 + 2] = z;
                }
                const v = vertices, indices = mesh.indices;
                for (let i = 0; i < indices.length; i += 3) {
                    const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
                    const ex = v[ib] - v[ia], ey = v[ib + 1] - v[ia + 1], ez = v[ib + 2] - v[ia + 2];
                    const fx = v[ic] - v[ia], fy = v[ic + 1] - v[ia + 1], fz = v[ic + 2] - v[ia + 2];
                    const px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx;
                    const det = ex * px + ey * py + ez * pz;
                    if (Math.abs(det) < 1e-10) continue;
                    const tx = a[0] - v[ia], ty = a[1] - v[ia + 1], tz = a[2] - v[ia + 2];
                    const u = (tx * px + ty * py + tz * pz) / det;
                    if (u < 0 || u > 1) continue;
                    const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex;
                    const w = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
                    if (w < 0 || u + w > 1) continue;
                    const t = (fx * qx + fy * qy + fz * qz) / det;
                    if (t < 0 || t >= bestT) continue;
                    if (mesh.details && mesh.details[indices[i] * 4] === 4 && o.topTextureCanvas && mesh.uvs) {
                        // Match the panel shader's alpha discard; transparent HUD margins aren't solid.
                        const canvas = o.topTextureCanvas;
                        if (!texturePixels.has(canvas)) {
                            let pixels = null;
                            try { pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height); } catch (_) {}
                            texturePixels.set(canvas, pixels);
                        }
                        const pixels = texturePixels.get(canvas);
                        if (pixels) {
                            const uv = mesh.uvs;
                            const i0 = indices[i] * 2, i1 = indices[i + 1] * 2, i2 = indices[i + 2] * 2;
                            const tu = uv[i0] * (1 - u - w) + uv[i1] * u + uv[i2] * w;
                            const tv = uv[i0 + 1] * (1 - u - w) + uv[i1 + 1] * u + uv[i2 + 1] * w;
                            const px = Math.max(0, Math.min(pixels.width - 1, Math.floor(tu * pixels.width)));
                            const py = Math.max(0, Math.min(pixels.height - 1, Math.floor((1 - tv) * pixels.height)));
                            if (pixels.data[(py * pixels.width + px) * 4 + 3] < 26) continue;
                        }
                    }
                    if (t >= 0 && t < bestT) { bestT = t; best = o.pickSource; }
                }
            }
            // Detail scenes also draw distant column sprites, which have no
            // triangle entries. Keep precise mesh hits ahead of their fallback.
            return best || (this.columnLayers ? this.pickScaleSource(screenX - pickPad, screenY - pickPad, candidates, true) : null);
        }

        // Box selection against what is drawn: the sources whose rendered
        // mesh has a triangle reaching into the screen rectangle, so a tall
        // tower is caught by its top as well. Unlike a click, a box is a
        // coarse gesture: figures are tested in their rest pose (posing every
        // vertex of hundreds of units made a drag release take tens of ms).
        // `candidates` (a Set) limits the test to those sources. Each object's
        // bounds are projected first; only one straddling the box edge has
        // its triangles tested.
        boxRenderedSources(minX, minY, maxX, maxY, candidates = null) {
            if (this.scaleLayers) {
                const hits = new Set();
                this.visitScaleCandidates(candidates, (source, x, z, size, height) => {
                    const p = this.projectWorldToScreen(x, height, z);
                    const radius = Math.max(1, this.pixelsPerWorldAt(x, height, z) * size * .5);
                    if (p && p.x + radius >= minX && p.x - radius <= maxX && p.y + radius >= minY && p.y - radius <= maxY) hits.add(source);
                });
                return hits;
            }
            const hits = new Set();
            let pickPad = this.pickViewPad || 0;
            minX += pickPad; maxX += pickPad;
            minY += pickPad; maxY += pickPad;
            const m = this.pickViewProjection;
            if (!m || !this.pickObjects) return hits;
            this.syncUnitLayerPickPositions();
            const width = this.cssWidth, height = this.cssHeight;
            // Screen bounds of the object's mesh bounds (grown a little for
            // panels that turn to face the camera): 0 off the box, 2 wholly
            // inside it, 1 straddling or behind the camera.
            const boundsState = (o, mesh, c, s) => {
                const b = mesh.bounds;
                if (!b) return 1;
                const margin = mesh.details ? .35 : 0;
                let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
                for (let k = 0; k < 8; k++) {
                    const lx = (k & 1 ? b[3] + margin : b[0] - margin) * o.scaleX;
                    const ly = k & 2 ? b[4] + margin : b[1] - margin;
                    const lz = (k & 4 ? b[5] + margin : b[2] - margin) * o.scaleZ;
                    const wx = c * lx + s * lz + o.x, wy = ly * o.scaleY + this.walkSurfaceObjectY(o), wz = -s * lx + c * lz + o.z;
                    const clipW = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
                    if (!(clipW > 0)) return 1;
                    const sx = ((m[0] * wx + m[4] * wy + m[8] * wz + m[12]) / clipW * 0.5 + 0.5) * width;
                    const sy = (1 - ((m[1] * wx + m[5] * wy + m[9] * wz + m[13]) / clipW * 0.5 + 0.5)) * height;
                    if (sx < x0) x0 = sx; if (sx > x1) x1 = sx;
                    if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
                }
                if (x1 < minX || x0 > maxX || y1 < minY || y0 > maxY) return 0;
                return x0 >= minX && x1 <= maxX && y0 >= minY && y1 <= maxY ? 2 : 1;
            };
            // Separating axis test: the rectangle's axes (bounds), then each
            // triangle edge's normal (the triangle's third vertex is `ox, oy`).
            const edgeSeparates = (px, py, qx, qy, ox, oy) => {
                const nx = qy - py, ny = px - qx;
                const d0 = px * nx + py * ny, d1 = ox * nx + oy * ny;
                const triMin = Math.min(d0, d1), triMax = Math.max(d0, d1);
                const ax = minX * nx, bx = maxX * nx, ay = minY * ny, by = maxY * ny;
                const boxMin = Math.min(ax, bx) + Math.min(ay, by), boxMax = Math.max(ax, bx) + Math.max(ay, by);
                return triMax < boxMin || boxMax < triMin;
            };
            const overlaps = (ax, ay, bx, by, cx, cy) => {
                if (Math.max(ax, bx, cx) < minX || Math.min(ax, bx, cx) > maxX) return false;
                if (Math.max(ay, by, cy) < minY || Math.min(ay, by, cy) > maxY) return false;
                return !edgeSeparates(ax, ay, bx, by, cx, cy) && !edgeSeparates(bx, by, cx, cy, ax, ay) && !edgeSeparates(cx, cy, ax, ay, bx, by);
            };
            for (const { object: o, mesh } of this.pickObjects) {
                const source = o.pickSource;
                if (!source || hits.has(source) || !mesh || !mesh.positions || !mesh.indices) continue;
                if (candidates && !candidates.has(source)) continue;
                const c = Math.cos(o.rotationY || 0), s = Math.sin(o.rotationY || 0);
                const state = boundsState(o, mesh, c, s);
                if (state === 0) continue;
                if (state === 2 && mesh.indices.length) { hits.add(source); continue; }
                const count = mesh.positions.length / 3;
                // Scratch buffers reused across objects and calls (no garbage per drag).
                if (!this.boxScratch || this.boxScratch.inFront.length < count) {
                    const size = Math.max(count, 1024);
                    this.boxScratch = { screen: new Float64Array(size * 2), inFront: new Uint8Array(size) };
                }
                const { screen, inFront } = this.boxScratch;
                inFront.fill(0, 0, count);
                for (let i = 0; i < count; i++) {
                    let x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
                    if (mesh.details && mesh.details[i * 4] === 4 && mesh.details[i * 4 + 3] > .5) {
                        const px = x;
                        x = c * x - s * z;
                        z = s * px + c * z;
                    }
                    const lx = x * o.scaleX, lz = z * o.scaleZ;
                    const wx = c * lx + s * lz + o.x, wy = y * o.scaleY + this.walkSurfaceObjectY(o), wz = -s * lx + c * lz + o.z;
                    const clipW = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
                    if (!(clipW > 0)) continue;
                    inFront[i] = 1;
                    screen[i * 2] = ((m[0] * wx + m[4] * wy + m[8] * wz + m[12]) / clipW * 0.5 + 0.5) * width;
                    screen[i * 2 + 1] = (1 - ((m[1] * wx + m[5] * wy + m[9] * wz + m[13]) / clipW * 0.5 + 0.5)) * height;
                }
                const indices = mesh.indices;
                for (let i = 0; i < indices.length; i += 3) {
                    const a = indices[i], b = indices[i + 1], d = indices[i + 2];
                    if (!inFront[a] || !inFront[b] || !inFront[d]) continue;
                    if (overlaps(screen[a * 2], screen[a * 2 + 1], screen[b * 2], screen[b * 2 + 1], screen[d * 2], screen[d * 2 + 1])) {
                        hits.add(source);
                        break;
                    }
                }
            }
            return hits;
        }

        getScreenPixelsPerTile(x, y, z) {
            let center = this.projectWorldToScreen(x, y, z);
            let offsetX = this.projectWorldToScreen(x + 1, y, z);
            let offsetZ = this.projectWorldToScreen(x, y, z + 1);
            if (!center) return 0;
            let sx = offsetX ? Math.hypot(offsetX.x - center.x, offsetX.y - center.y) : 0;
            let sz = offsetZ ? Math.hypot(offsetZ.x - center.x, offsetZ.y - center.y) : 0;
            return Math.max(sx, sz);
        }

        getSceneDepthAtCssPixel(x, y) {
            let key = `${Math.round(x)},${Math.round(y)}`;
            if (this.overlayDepthCache.has(key)) return this.overlayDepthCache.get(key);
            if (!this.overlayDepthFrame || !this.overlayDepthFrame.bytes) return NaN;
            let width = this.overlayDepthFrame.width;
            let height = this.overlayDepthFrame.height;
            if (width <= 0 || height <= 0) return NaN;
            let px = Math.max(0, Math.min(this.sceneTargetSize.width - 1, Math.round(x * this.pixelRatio)));
            let py = Math.max(0, Math.min(this.sceneTargetSize.height - 1, Math.round((this.cssHeight - 1 - y) * this.pixelRatio)));
            let offset = (py * width + px) * 4;
            let bytes = this.overlayDepthFrame.bytes;
            let depth = decodePackedDepth(bytes, offset);
            this.overlayDepthCache.set(key, depth);
            return depth;
        }

        isOverlayPointVisible(projected, depthBias = 0.0012) {
            if (!projected) return false;
            let sceneDepth = this.getSceneDepthAtCssPixel(projected.x, projected.y);
            if (!Number.isFinite(sceneDepth) || sceneDepth <= 0 || sceneDepth >= 1) return true;
            return projected.depth01 <= (sceneDepth + depthBias);
        }

        getTopTexture(key, sourceCanvas) {
            if (!key || !sourceCanvas) return null;
            let version = Number(sourceCanvas._textureVersion) || 0;
            let cached = this.topTextureCache.get(key);
            if (cached && cached.texture) {
                cached.lastUsedFrame = this.textureFrame;
                let sameSize = cached.width === sourceCanvas.width && cached.height === sourceCanvas.height;
                if (cached.version === version && sameSize) return cached.texture;
                this.gl.bindTexture(this.gl.TEXTURE_2D, cached.texture);
                this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, true);
                this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
                if (!sameSize) {
                    this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, sourceCanvas);
                } else {
                    this.gl.texSubImage2D(this.gl.TEXTURE_2D, 0, 0, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, sourceCanvas);
                }
                if (cached.mipmapped) this.gl.generateMipmap(this.gl.TEXTURE_2D);
                cached.version = version;
                cached.width = sourceCanvas.width;
                cached.height = sourceCanvas.height;
                return cached.texture;
            }
            let texture = createTexture(this.gl);
            this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
            // Filter within mip levels as well as between them: nearest texels
            // make thin panel strokes crawl as the camera moves.
            let mipmapped = !String(key).startsWith('shared_audio');
            if (mipmapped) {
                this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR_MIPMAP_LINEAR);
                if (this.textureAnisotropy) {
                    let ext = this.textureAnisotropy;
                    // (The context's maximum read once: getParameter waits for the GPU process, and a zoom that makes
                    // many top textures at once made it a 126 ms stall in a perf fuzz trial, 2026-11-18.)
                    if (this.maxAnisotropy === undefined) this.maxAnisotropy = Number(this.gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1;
                    this.gl.texParameterf(this.gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, this.maxAnisotropy));
                }
            }
            this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, true);
            // (Premultiplied, as the sprite atlas: its samplers un-premultiply.)
            this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, sourceCanvas);
            if (mipmapped) this.gl.generateMipmap(this.gl.TEXTURE_2D);
            this.topTextureCache.set(key, { texture, version, mipmapped, width: sourceCanvas.width, height: sourceCanvas.height, lastUsedFrame: this.textureFrame });
            return texture;
        }

        // The team's range (what its units and buildings see): the outline of
        // the simulation's sight grid, drawn on the GPU at every zoom (a quad
        // over the map; the fragment shader draws a fixed pixel width inside
        // every seen tile's border with an unseen one). The grid is uploaded
        // once per tick (a texture), nothing per unit or per frame on the CPU.
        // A big selection's outline on the GPU: its units (interpolated, from
        // the frame's columns, those whose slot's mask is set) and buildings
        // drawn as discs and squares into a screen mask, then a pass outlines
        // the mask's union. Smooth at any zoom (it moves with the drawn
        // units every frame); the CPU only sets the mask when the selection
        // or the units change (renderer.js getSelectionMaskOverlay).
        drawSelectionMask(overlays, snapshot) {
            // (Several players' at one device, one after the other: local_players.js.)
            if (overlays && overlays.selectionMasks) { for (const S of overlays.selectionMasks) this.drawSelectionMask({ selectionMask: S }, snapshot); return; }
            const S = overlays && overlays.selectionMask;
            if (!S || !this.sceneTargetSize || (!S.units && !S.buildingCount)) return;
            const gl = this.gl, W = this.sceneTargetSize.width, H = this.sceneTargetSize.height;
            if (!W || !H) return;
            this.ensureSelMaskResources();
            const M = this.selMask;
            if (M.w !== W || M.h !== H) {
                gl.bindTexture(gl.TEXTURE_2D, M.tex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, null);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                gl.bindFramebuffer(gl.FRAMEBUFFER, M.fbo);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, M.tex, 0);
                M.w = W; M.h = H;
            }
            // Pass 1: the mask.
            gl.bindFramebuffer(gl.FRAMEBUFFER, M.fbo);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.viewport(0, 0, W, H);
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
            gl.useProgram(M.point);
            const flat = !!snapshot.flat2d, scale = this.columnPixelScale(flat, snapshot.camera.visibleWidth, snapshot.viewportWidth);
            gl.uniformMatrix4fv(M.pu.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(M.pu.Alpha, S.alpha); gl.uniform1f(M.pu.Tile, S.tile); gl.uniform1f(M.pu.Scale, scale);
            gl.uniform1f(M.pu.Flat, flat ? 1 : 0); gl.uniform1f(M.pu.MinPx, 4 * this.pixelRatio);
            const F = S.units;
            if (F && S.mask) {
                gl.uniform1f(M.pu.Box, 0);
                gl.bindVertexArray(M.unitVao);
                // The columns the mask needs are among those the glyphs' draw
                // uploaded for this frame (drawFrameColumns): drawn from its
                // buffer, not uploaded a second time (12 MB a frame at 600k
                // units). Its own upload only when the glyphs were not drawn.
                const CS = this.columnStores ? this.columnStores[1] : null;
                if (CS && CS.frame === F && CS.buffer && CS.offsets && CS.offsets.has('r')) {
                    if (M.sharedFrame !== F || M.sharedBuf !== CS.buffer || M.sharedOffsets !== CS.offsets) {
                        const cols = ['x', 'y', 'px', 'py', 'r'];
                        gl.bindBuffer(gl.ARRAY_BUFFER, CS.buffer);
                        for (let i = 0; i < cols.length; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, gl.FLOAT, false, 0, CS.offsets.get(cols[i])); }
                        M.sharedFrame = F; M.sharedBuf = CS.buffer; M.sharedOffsets = CS.offsets; M.frame = null;
                    }
                } else if (M.frame !== F) {
                    M.sharedFrame = null; M.sharedBuf = null; M.sharedOffsets = null;
                    // (The columns the mask needs, as the glyphs' draw uploads them.)
                    const cols = ['x', 'y', 'px', 'py', 'r'], n = F.cap;
                    gl.bindBuffer(gl.ARRAY_BUFFER, M.unitBuf);
                    if ((M.unitBytes | 0) < n * 4 * cols.length) { M.unitBytes = n * 4 * cols.length; gl.bufferData(gl.ARRAY_BUFFER, M.unitBytes, gl.DYNAMIC_DRAW); }
                    for (let i = 0; i < cols.length; i++) {
                        gl.bufferSubData(gl.ARRAY_BUFFER, i * n * 4, F[cols[i]].subarray(0, F.n));
                        gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, gl.FLOAT, false, 0, i * n * 4);
                    }
                    M.frame = F;
                }
                if (M.maskVersion !== S.maskVersion) {
                    gl.bindBuffer(gl.ARRAY_BUFFER, M.maskBuf);
                    gl.bufferData(gl.ARRAY_BUFFER, S.mask, gl.DYNAMIC_DRAW);
                    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, false, 0, 0);
                    M.maskVersion = S.maskVersion;
                }
                gl.drawArrays(gl.POINTS, 0, Math.min(F.n, S.mask.length));
            }
            if (S.buildingCount) {
                gl.uniform1f(M.pu.Alpha, 1); gl.uniform1f(M.pu.Box, 1);
                gl.bindVertexArray(M.bVao);
                if (M.bVersion !== S.buildingsVersion) {
                    // [x, z, x, z, size, 1] per building (world pixels).
                    gl.bindBuffer(gl.ARRAY_BUFFER, M.bBuf);
                    gl.bufferData(gl.ARRAY_BUFFER, S.buildings, gl.DYNAMIC_DRAW);
                    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, gl.FLOAT, false, 24, i * 4); }
                    M.bVersion = S.buildingsVersion; M.bOffAt = S.buildingsOffN | 0;
                } else if ((M.bOffAt | 0) < (S.buildingsOffN | 0)) {
                    // (Buildings gone since: their entries' on value, 4 bytes each.)
                    gl.bindBuffer(gl.ARRAY_BUFFER, M.bBuf);
                    const L = S.buildingsOff, B = S.buildings;
                    for (let k = M.bOffAt | 0; k < S.buildingsOffN; k++) { const j = L[k]; gl.bufferSubData(gl.ARRAY_BUFFER, j * 24 + 20, B, j * 6 + 5, 1); }
                    M.bOffAt = S.buildingsOffN;
                }
                gl.drawArrays(gl.POINTS, 0, S.buildingCount);
            }
            gl.bindVertexArray(null);
            // Pass 2: the outline into the scene.
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneSamples ? this.msaaFramebuffer : this.sceneFramebuffer);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.viewport(0, 0, W, H);
            gl.useProgram(M.edge);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, M.tex);
            gl.uniform1i(M.eu.Mask, 0);
            const c = hexToRgb(S.color || '#66ff88');
            gl.uniform4f(M.eu.Color, c[0], c[1], c[2], .9);
            gl.uniform1f(M.eu.Width, Math.max(1.5, 1.5 * this.pixelRatio));
            gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.bindVertexArray(M.edgeVao);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.bindVertexArray(null);
            gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
            gl.drawBuffers(this.sceneDrawBuffers);
        }
        drawRangeVisibility(overlays) {
            if (overlays && overlays.rangeAreas) { for (const R of overlays.rangeAreas) this.drawRangeAreas(R); return; }
            const R = overlays && overlays.rangeVisibility;
            if (R && R.areaIds) { this.drawRangeAreas(R); return; }
            if (!R || !R.data || !(R.width > 0) || !(R.height > 0)) return;
            this.ensureRangeVisProgram();
            this._drawRangeVisibilityBody(R);
        }
        // Programs a first use would compile mid-match (a 50-120 ms stall each
        // on the page): made while the match loads (renderer.js
        // _maybePrewarm3DView), as those a hidden 3D frame does not reach.
        // The selection outline's programs and targets (made while the match
        // loads: prewarmPrograms; at the first big selection they were a
        // ~30 ms shader compile in its frame).
        ensureSelMaskResources() {
            if (this.selMask) return;
            const gl = this.gl;
            const pointVs = `#version 300 es
                precision highp float;
                layout(location=0) in float aX; layout(location=1) in float aZ;
                layout(location=2) in float aPX; layout(location=3) in float aPZ;
                layout(location=4) in float aRadius; layout(location=5) in float aOn;
                uniform mat4 uViewProjection;
                uniform float uAlpha, uTile, uScale, uFlat, uMinPx, uBox;
                out float vBox;
                void main() {
                    vec2 p = mix(vec2(aPX, aPZ), vec2(aX, aZ), uAlpha) / uTile;
                    if (aOn <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vBox = 0.; return; }
                    gl_Position = uViewProjection * vec4(p.x, .02, p.y, 1.);
                    float size = aRadius * 2. / uTile;
                    gl_PointSize = clamp(max(uMinPx, size * uScale / (uFlat > .5 ? 1. : max(.01, gl_Position.w))), 1., 512.);
                    vBox = uBox;
                }`;
            const pointFs = `#version 300 es
                precision highp float;
                in float vBox;
                layout(location=0) out vec4 outColor;
                void main() {
                    vec2 q = gl_PointCoord * 2. - 1.;
                    if (vBox < .5 && dot(q, q) > 1.) discard;
                    outColor = vec4(1.);
                }`;
            const edgeVs = `#version 300 es
                void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
            const edgeFs = `#version 300 es
                precision highp float;
                uniform sampler2D uMask;
                uniform vec4 uColor;
                uniform float uWidth;
                layout(location=0) out vec4 outColor;
                void main() {
                    ivec2 c = ivec2(gl_FragCoord.xy), size = textureSize(uMask, 0);
                    if (texelFetch(uMask, c, 0).r > .5) discard;
                    float hit = 0.;
                    for (int i = 0; i < 8; i++) {
                        float a = float(i) * .7853982;
                        ivec2 q = clamp(c + ivec2(round(vec2(cos(a), sin(a)) * uWidth)), ivec2(0), size - 1);
                        hit = max(hit, texelFetch(uMask, q, 0).r);
                    }
                    if (hit <= .5) discard;
                    outColor = uColor;
                }`;
            const M = this.selMask = { point: createProgram(gl, pointVs, pointFs), edge: createProgram(gl, edgeVs, edgeFs), tex: createTexture(gl), fbo: gl.createFramebuffer(),
                unitVao: gl.createVertexArray(), unitBuf: gl.createBuffer(), maskBuf: gl.createBuffer(), bVao: gl.createVertexArray(), bBuf: gl.createBuffer(), edgeVao: gl.createVertexArray(),
                w: 0, h: 0, frame: null, maskVersion: -1, bVersion: -1, pu: {}, eu: {} };
            for (const n of ['ViewProjection', 'Alpha', 'Tile', 'Scale', 'Flat', 'MinPx', 'Box']) M.pu[n] = gl.getUniformLocation(M.point, 'u' + n);
            for (const n of ['Mask', 'Color', 'Width']) M.eu[n] = gl.getUniformLocation(M.edge, 'u' + n);
        }
        prewarmPrograms() {
            for (const make of [() => this.ensureRangeVisProgram(), () => this.ensureRangeAreaProgram(), () => this.ensureFxResources(), () => this.ensureClaimProgram(), () => this.ensureSelMaskResources(), () => this.ensureSiteMarkResources(), () => this.ensureGroundLineResources(), () => this.fxNearPrepare(), () => this.getFlatAtlas(),
                // (2D: the bars and labels, first drawn at a zoom of .42: 40-80 ms each in that frame.)
                () => this.ensureBarProgram(), () => this.ensureUnitBarProgram(), () => this.ensureLabelProgram()]) {
                try { make(); } catch (err) { console.warn('[renderer3d] prewarm:', err && err.message || err); }
            }
        }
        ensureRangeVisProgram() {
            const gl = this.gl;
            if (!this.rangeVisProgram) {
                this.rangeVisProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    uniform mat4 uViewProjection;
                    uniform vec2 uSize;
                    out vec2 vTile;
                    void main() {
                        vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * uSize;
                        vTile = c;
                        gl_Position = uViewProjection * vec4(c.x, .05, c.y, 1.);
                    }`, `#version 300 es
                    precision highp float;
                    precision highp sampler2D;
                    uniform sampler2D uVis;
                    uniform vec2 uSize;
                    uniform vec4 uColor;
                    in vec2 vTile;
                    layout(location=0) out vec4 outColor;
                    float seen(ivec2 t) {
                        if (t.x < 0 || t.y < 0 || float(t.x) >= uSize.x || float(t.y) >= uSize.y) return 0.;
                        return texelFetch(uVis, t, 0).r > 0. ? 1. : 0.;
                    }
                    void main() {
                        ivec2 cell = ivec2(floor(vTile));
                        if (seen(cell) == 0.) discard;
                        vec2 f = vTile - vec2(cell), px = max(fwidth(vTile), vec2(1e-5));
                        // Distance in pixels to each side whose neighbour is unseen.
                        float d = 1e9;
                        if (seen(cell + ivec2(-1, 0)) == 0.) d = min(d, f.x / px.x);
                        if (seen(cell + ivec2(1, 0)) == 0.) d = min(d, (1. - f.x) / px.x);
                        if (seen(cell + ivec2(0, -1)) == 0.) d = min(d, f.y / px.y);
                        if (seen(cell + ivec2(0, 1)) == 0.) d = min(d, (1. - f.y) / px.y);
                        float a = 1. - smoothstep(1.4, 2.4, d);
                        if (a <= 0.) discard;
                        outColor = vec4(uColor.rgb, uColor.a * a);
                    }`);
                this.rangeVisUniforms = {};
                for (const n of ['ViewProjection', 'Size', 'Vis', 'Color']) this.rangeVisUniforms[n] = gl.getUniformLocation(this.rangeVisProgram, 'u' + n);
                this.rangeVisTexture = createTexture(gl);
                this.rangeVisVao = gl.createVertexArray();
            }
        }
        _drawRangeVisibilityBody(R) {
            const gl = this.gl;
            const U = this.rangeVisUniforms;
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.rangeVisTexture);
            const resized = this.rangeVisWidth !== R.width || this.rangeVisHeight !== R.height;
            // The sight grid is 4 MB of floats on a big map and changes every
            // tick; such uploads stalled the page 70-160 ms while the GPU
            // process was busy. The outline follows it 5 times a second.
            const now = performance.now();
            if (resized || ((this.rangeVisVersion !== R.version || this.rangeVisData !== R.data) && !(now - (this.rangeVisAt || 0) < 200))) {
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                const view = R.data.length === R.width * R.height ? R.data : R.data.subarray(0, R.width * R.height);
                if (resized) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, R.width, R.height, 0, gl.RED, gl.FLOAT, view);
                else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, R.width, R.height, gl.RED, gl.FLOAT, view);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                this.rangeVisVersion = R.version; this.rangeVisData = R.data; this.rangeVisWidth = R.width; this.rangeVisHeight = R.height; this.rangeVisAt = now;
            }
            gl.useProgram(this.rangeVisProgram);
            gl.bindVertexArray(this.rangeVisVao);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform2f(U.Size, R.width, R.height);
            gl.uniform1i(U.Vis, 0);
            gl.uniform4f(U.Color, 120 / 255, 220 / 255, 1, .65);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            if (R.seeThrough) gl.disable(gl.DEPTH_TEST); else { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.bindVertexArray(null);
            gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
            gl.drawBuffers(this.sceneDrawBuffers);
        }
        // The outline of the areas a range mode's sources reach: each tile's
        // area id (uploaded when the map's areas change) and a byte per area
        // (uploaded when the coverage changes); the same edge shading as the
        // sight grid's outline above.
        drawRangeAreas(R) {
            if (!(R.width > 0) || !(R.height > 0) || !(R.areaCount > 0)) return;
            this.ensureRangeAreaProgram();
            this._drawRangeAreasBody(R, this.rangeAreaUniforms);
        }
        // (Also made while a match loads: prewarmPrograms.)
        ensureRangeAreaProgram() {
            const gl = this.gl;
            if (!this.rangeAreaProgram) {
                this.rangeAreaProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    uniform mat4 uViewProjection;
                    uniform vec2 uSize;
                    out vec2 vTile;
                    void main() {
                        vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * uSize;
                        vTile = c;
                        gl_Position = uViewProjection * vec4(c.x, .05, c.y, 1.);
                    }`, `#version 300 es
                    precision highp float;
                    precision highp int;
                    precision highp isampler2D;
                    precision highp sampler2D;
                    uniform isampler2D uAreaIds;
                    uniform sampler2D uShown;
                    uniform int uShownWidth;
                    uniform vec2 uSize;
                    uniform vec4 uColor;
                    in vec2 vTile;
                    layout(location=0) out vec4 outColor;
                    float seen(ivec2 t) {
                        if (t.x < 0 || t.y < 0 || float(t.x) >= uSize.x || float(t.y) >= uSize.y) return 0.;
                        int id = texelFetch(uAreaIds, t, 0).r;
                        if (id < 0) return 0.;
                        return texelFetch(uShown, ivec2(id % uShownWidth, id / uShownWidth), 0).r > .5 ? 1. : 0.;
                    }
                    void main() {
                        ivec2 cell = ivec2(floor(vTile));
                        if (seen(cell) == 0.) discard;
                        vec2 f = vTile - vec2(cell), px = max(fwidth(vTile), vec2(1e-5));
                        float d = 1e9;
                        if (seen(cell + ivec2(-1, 0)) == 0.) d = min(d, f.x / px.x);
                        if (seen(cell + ivec2(1, 0)) == 0.) d = min(d, (1. - f.x) / px.x);
                        if (seen(cell + ivec2(0, -1)) == 0.) d = min(d, f.y / px.y);
                        if (seen(cell + ivec2(0, 1)) == 0.) d = min(d, (1. - f.y) / px.y);
                        float a = 1. - smoothstep(1.4, 2.4, d);
                        if (a <= 0.) discard;
                        outColor = vec4(uColor.rgb, uColor.a * a);
                    }`);
                this.rangeAreaUniforms = {};
                for (const n of ['ViewProjection', 'Size', 'AreaIds', 'Shown', 'ShownWidth', 'Color']) this.rangeAreaUniforms[n] = gl.getUniformLocation(this.rangeAreaProgram, 'u' + n);
                this.rangeAreaIdTexture = gl.createTexture();
                this.rangeAreaShownTexture = gl.createTexture();
                this.rangeAreaVao = gl.createVertexArray();
                for (const t of [this.rangeAreaIdTexture, this.rangeAreaShownTexture]) {
                    gl.bindTexture(gl.TEXTURE_2D, t);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                }
                gl.bindTexture(gl.TEXTURE_2D, null);
            }
        }
        // (Its body: drawRangeAreas, which uses it.)
        _drawRangeAreasBody(R, U) {
            const gl = this.gl;
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.rangeAreaIdTexture);
            if (this.rangeAreaIdsVersion !== R.areaIdsVersion || this.rangeAreaIdsData !== R.areaIds || this.rangeAreaWidth !== R.width || this.rangeAreaHeight !== R.height) {
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                if (this.rangeAreaWidth !== R.width || this.rangeAreaHeight !== R.height) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32I, R.width, R.height, 0, gl.RED_INTEGER, gl.INT, R.areaIds);
                else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, R.width, R.height, gl.RED_INTEGER, gl.INT, R.areaIds);
                this.rangeAreaIdsVersion = R.areaIdsVersion; this.rangeAreaIdsData = R.areaIds; this.rangeAreaWidth = R.width; this.rangeAreaHeight = R.height;
            }
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.rangeAreaShownTexture);
            const shownWidth = Math.min(4096, R.areaCount), shownHeight = Math.ceil(R.areaCount / shownWidth);
            if (this.rangeAreaShownVersion !== R.shownVersion || this.rangeAreaShownData !== R.shown || this.rangeAreaShownW !== shownWidth || this.rangeAreaShownH !== shownHeight) {
                let bytes = R.shown;
                if (bytes.length !== shownWidth * shownHeight) {
                    if (!this.rangeAreaShownPad || this.rangeAreaShownPad.length !== shownWidth * shownHeight) this.rangeAreaShownPad = new Uint8Array(shownWidth * shownHeight);
                    this.rangeAreaShownPad.set(bytes.subarray(0, Math.min(bytes.length, shownWidth * shownHeight)));
                    bytes = this.rangeAreaShownPad;
                }
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                if (this.rangeAreaShownW !== shownWidth || this.rangeAreaShownH !== shownHeight) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, shownWidth, shownHeight, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
                else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, shownWidth, shownHeight, gl.RED, gl.UNSIGNED_BYTE, bytes);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                this.rangeAreaShownVersion = R.shownVersion; this.rangeAreaShownData = R.shown; this.rangeAreaShownW = shownWidth; this.rangeAreaShownH = shownHeight;
            }
            gl.useProgram(this.rangeAreaProgram);
            gl.bindVertexArray(this.rangeAreaVao);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform2f(U.Size, R.width, R.height);
            gl.uniform1i(U.AreaIds, 0);
            gl.uniform1i(U.Shown, 1);
            gl.uniform1i(U.ShownWidth, shownWidth);
            { const c = R.color ? hexToRgb(R.color) : [120 / 255, 220 / 255, 1]; gl.uniform4f(U.Color, c[0], c[1], c[2], .65); }
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            if (R.seeThrough) gl.disable(gl.DEPTH_TEST); else { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.bindVertexArray(null);
            gl.activeTexture(gl.TEXTURE0);
            gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
            gl.drawBuffers(this.sceneDrawBuffers);
        }
        // The ground lines' program and buffers (selection outlines, rally and range lines): made while the match
        // loads (prewarmPrograms); at the first unit click they were a ~37 ms shader compile in its frame.
        ensureGroundLineResources() {
            if (this.groundLineProgram) return;
            const gl = this.gl;
                // Screen-width quads rather than driver-dependent GL line widths.
                // Depth testing against the scene hides ground outlines behind models.
                this.groundLineProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    layout(location=0) in vec4 aEnds;
                    layout(location=1) in vec4 aColor;
                    layout(location=2) in vec2 aStyle;
                    uniform mat4 uViewProjection;
                    uniform vec2 uViewport;
                    uniform int uSeeThroughCount;
                    uniform int uRangeStart;
                    uniform int uRangeEnd;
                    out vec4 vColor;
                    out float vAlong;
                    out float vAcross;
                    flat out float vDashed;
                    void main() {
                        vec4 a = uViewProjection * vec4(aEnds.x, .05, aEnds.y, 1.);
                        vec4 b = uViewProjection * vec4(aEnds.z, .05, aEnds.w, 1.);
                        // Clip before dividing by w. Long range boundaries can
                        // cross the camera plane; expanding those un-clipped
                        // endpoints produces enormous screen-covering quads.
                        float da = a.z + a.w, db = b.z + b.w;
                        if (da <= 0.0 && db <= 0.0) {
                            gl_Position = vec4(2.,2.,2.,1.);
                            vColor = vec4(0.); vAcross = 0.; vAlong = 0.; vDashed = 0.;
                            return;
                        }
                        if (da < 0.0) a = mix(a, b, -da / (db - da));
                        else if (db < 0.0) b = mix(b, a, -db / (da - db));
                        vec2 delta = (b.xy / b.w - a.xy / a.w) * uViewport * .5;
                        float lengthPx = max(length(delta), .001);
                        vec2 normal = vec2(-delta.y, delta.x) / lengthPx;
                        float end = float(gl_VertexID / 2);
                        float side = float(gl_VertexID % 2) * 2. - 1.;
                        vec4 p = mix(a, b, end);
                        p.xy += normal * side * 1.25 * 2. / uViewport * p.w;
                        // Selection instances precede rally lines in this batch.
                        // Bring only opted-in outlines to the near plane; depth
                        // writes stay disabled, preserving the scene and rallies.
                        if (gl_InstanceID < uSeeThroughCount || (gl_InstanceID >= uRangeStart && gl_InstanceID < uRangeEnd)) p.z = -p.w;
                        gl_Position = p;
                        vColor = aColor; vAcross = side;
                        vAlong = aStyle.y + end * lengthPx; vDashed = aStyle.x;
                    }
                `, `#version 300 es
                    precision highp float;
                    in vec4 vColor;
                    in float vAlong;
                    in float vAcross;
                    flat in float vDashed;
                    layout(location=0) out vec4 outColor;
                    void main() {
                        if (vDashed > .5 && mod(vAlong, 9.) > 5.) discard;
                        float coverage = 1. - smoothstep(.55, 1., abs(vAcross));
                        outColor = vec4(vColor.rgb, vColor.a * coverage);
                    }
                `);
                this.groundLineVao = gl.createVertexArray();
                this.groundLineBuffer = gl.createBuffer();
                this.groundLineColors = new Map();
                this.groundLineUniforms = {
                    viewProjection: gl.getUniformLocation(this.groundLineProgram, 'uViewProjection'),
                    viewport: gl.getUniformLocation(this.groundLineProgram, 'uViewport'),
                    seeThroughCount: gl.getUniformLocation(this.groundLineProgram, 'uSeeThroughCount'),
                    rangeStart: gl.getUniformLocation(this.groundLineProgram, 'uRangeStart'),
                    rangeEnd: gl.getUniformLocation(this.groundLineProgram, 'uRangeEnd')
                };
                gl.bindVertexArray(this.groundLineVao);
                gl.bindBuffer(gl.ARRAY_BUFFER, this.groundLineBuffer);
                for (let [location, size, offset] of [[0,4,0], [1,4,16], [2,2,32]]) {
                    gl.enableVertexAttribArray(location);
                    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 40, offset);
                    gl.vertexAttribDivisor(location, 1);
                }
                gl.bindVertexArray(null);
        }
        drawGroundOverlays(overlays) {
            if (!overlays) return;
            let groups = overlays.selectionContours || [], lines = overlays.lines || [];
            let ranges = overlays.rangeLines || [];
            let count = lines.length + ranges.length;
            for (let group of groups) for (let path of group.paths) count += path.length;
            if (!count) return;
            let gl = this.gl;
            this.ensureGroundLineResources();
            if (!this.groundLineData || this.groundLineData.length < count * 10) {
                this.groundLineData = new Float32Array(Math.max(1024, count * 20));
                gl.bindBuffer(gl.ARRAY_BUFFER, this.groundLineBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, this.groundLineData.byteLength, gl.DYNAMIC_DRAW);
            }
            let data = this.groundLineData, offset = 0;
            let add = (x1, z1, x2, z2, color, dashed, phase) => {
                let rgba = this.groundLineColors.get(color);
                if (!rgba) {
                    let match = /^rgba?\(([^)]+)\)$/.exec(color);
                    if (match) {
                        let values = match[1].split(',').map(Number);
                        rgba = [values[0]/255, values[1]/255, values[2]/255, values.length > 3 ? values[3] : 1];
                    } else rgba = [...hexToRgb(color), 1];
                    this.groundLineColors.set(color, rgba);
                }
                data[offset++] = x1; data[offset++] = z1; data[offset++] = x2; data[offset++] = z2;
                for (let value of rgba) data[offset++] = value;
                data[offset++] = dashed ? 1 : 0; data[offset++] = phase;
            };
            let tile = overlays.worldTileSize || 32;
            for (let group of groups) for (let path of group.paths) {
                let phase = 0;
                let firstProjected = overlays.selectionDashed && this.projectWorldToCanvas(path[0][0]/tile, .05, path[0][1]/tile);
                let pa = firstProjected;
                for (let i = 0; i < path.length; i++) {
                    let a = path[i], b = path[(i + 1) % path.length];
                    add(a[0]/tile, a[1]/tile, b[0]/tile, b[1]/tile, group.color, overlays.selectionDashed, phase);
                    if (overlays.selectionDashed) {
                        let pb = i + 1 === path.length ? firstProjected : this.projectWorldToCanvas(b[0]/tile, .05, b[1]/tile);
                        if (pa && pb) phase += Math.hypot(pb.x-pa.x, pb.y-pa.y);
                        pa = pb;
                    }
                }
            }
            for (let line of ranges) add(line.x1, line.z1, line.x2, line.z2, line.color, false, 0);
            for (let line of lines) add(line.x1, line.z1, line.x2, line.z2, line.color, line.dashed, 0);
            gl.useProgram(this.groundLineProgram);
            gl.bindVertexArray(this.groundLineVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.groundLineBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, offset));
            gl.uniformMatrix4fv(this.groundLineUniforms.viewProjection, false, this.tmpViewProjection);
            gl.uniform2f(this.groundLineUniforms.viewport, this.cssWidth, this.cssHeight);
            gl.uniform1i(this.groundLineUniforms.seeThroughCount, overlays.selectionSeeThrough ? count - lines.length - ranges.length : 0);
            gl.uniform1i(this.groundLineUniforms.rangeStart, count - lines.length - ranges.length);
            gl.uniform1i(this.groundLineUniforms.rangeEnd, overlays.rangeSeeThrough ? count - lines.length : 0);
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            // Preserve the packed scene depth attachment for other overlays.
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, offset / 10);
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            overlays.groundLinesRendered = true;
        }

        // Salvage crosses and construction hammers (renderer.js
        // siteMarkInstances: x, z, kind an instance): one instanced draw, the
        // instances uploaded only when the list changed. As the overlay
        // canvas drew them: above decks (2) or raised tower caps (3), hammers
        // wide held to 6-26 px, hidden only by what is in front of that point
        // (the depth test with isOverlayPointVisible's bias), not by its own model.
        ensureSiteMarkResources() {
            const gl = this.gl;
            if (this.siteMarkProgram) return;
            this.siteMarkProgram = createProgram(gl, `#version 300 es
                precision highp float;
                layout(location=0) in vec3 aMark;
                uniform bool uFlatMarks;
                uniform mat4 uViewProjection;
                uniform vec2 uViewport;
                out vec2 vUv;
                vec2 px(vec4 c) { return (c.xy / c.w * .5 + .5) * uViewport; }
                void main() {
                    bool tall = !uFlatMarks && aMark.z > 2.5;
                    float lift = tall ? 1.32 : (!uFlatMarks && aMark.z > 1.5 ? .94 : .72);
                    vec4 c = uViewProjection * vec4(aMark.x, lift, aMark.y, 1.);
                    vec4 cx = uViewProjection * vec4(aMark.x + 1., lift, aMark.y, 1.);
                    vec4 cz = uViewProjection * vec4(aMark.x, lift, aMark.y + 1., 1.);
                    if (c.w <= 0. || c.z < -c.w || c.z > c.w) { gl_Position = vec4(2., 2., 2., 1.); vUv = vec2(0.); return; }
                    vec2 p = px(c);
                    float ppt = max(cx.w > 0. ? length(px(cx) - p) : 0., cz.w > 0. ? length(px(cz) - p) : 0.);
                    float size = floor(clamp(ppt * (aMark.z > 1.5 ? .30 : .48), 6., 26.) + .5);
                    vec2 corner = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2));
                    // (Screen y grows up here: the sprite's top at p.y + .75 size, as the canvas drew it.)
                    if (tall) p.x += min(.22 * ppt, 1.35 * size);
                    vec2 q = floor(p + .5) + vec2((corner.x - .5) * size, (.75 - corner.y) * size);
                    gl_Position = vec4(q / uViewport * 2. - 1., c.z / c.w - .0024, 1.);
                    vUv = vec2((corner.x + (aMark.z > 1.5 ? 1. : 0.)) * .5, corner.y);
                }
            `, `#version 300 es
                precision highp float;
                uniform sampler2D uSprites;
                in vec2 vUv;
                layout(location=0) out vec4 outColor;
                void main() {
                    vec4 t = texture(uSprites, vUv);
                    if (t.a < .02) discard;
                    outColor = t;
                }
            `);
            this.siteMarkU = { flat: gl.getUniformLocation(this.siteMarkProgram, 'uFlatMarks'), vp: gl.getUniformLocation(this.siteMarkProgram, 'uViewProjection'), viewport: gl.getUniformLocation(this.siteMarkProgram, 'uViewport'), sprites: gl.getUniformLocation(this.siteMarkProgram, 'uSprites') };
            this.siteMarkVao = gl.createVertexArray();
            this.siteMarkBuffer = gl.createBuffer();
            this.siteMarkCap = 0; this.siteMarkVersion = -1; this.siteMarkCount = 0;
            gl.bindVertexArray(this.siteMarkVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.siteMarkBuffer);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
            gl.vertexAttribDivisor(0, 1);
            gl.bindVertexArray(null);
            // (The two sprites side by side: cross, hammer.)
            const atlas = document.createElement('canvas'); atlas.width = 128; atlas.height = 64;
            const g = atlas.getContext('2d');
            g.drawImage(Defence3Renderer3D.siteMarkSprite(1), 0, 0); g.drawImage(Defence3Renderer3D.siteMarkSprite(2), 64, 0);
            this.siteMarkTexture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, this.siteMarkTexture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        drawSiteMarksGpu(overlays) {
            const M = overlays && overlays.siteMarkInst;
            if (!M || !M.n) return;
            const gl = this.gl;
            this.ensureSiteMarkResources();
            gl.bindBuffer(gl.ARRAY_BUFFER, this.siteMarkBuffer);
            if (this.siteMarkVersion !== M.version) {
                const need = M.n * 3;
                // (Grown to the next power of two: rarely made again.)
                if (need > this.siteMarkCap) { let cap = 3072; while (cap < need) cap *= 2; this.siteMarkCap = cap; gl.bufferData(gl.ARRAY_BUFFER, cap * 4, gl.DYNAMIC_DRAW); }
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, M.data, 0, need);
                this.siteMarkVersion = M.version; this.siteMarkCount = M.n;
            }
            gl.useProgram(this.siteMarkProgram);
            gl.bindVertexArray(this.siteMarkVao);
            gl.uniformMatrix4fv(this.siteMarkU.vp, false, this.tmpViewProjection);
            gl.uniform1i(this.siteMarkU.flat, overlays.flatSiteMarks ? 1 : 0);
            // (The projection's own width in CSS px, as the ground lines use: sizes in CSS px.)
            gl.uniform2f(this.siteMarkU.viewport, this.cssWidth, this.cssHeight);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.siteMarkTexture);
            gl.uniform1i(this.siteMarkU.sprites, 0);
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.siteMarkCount);
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            gl.bindVertexArray(null);
        }

        drawOverlay(overlays, ctx) {
            if (!ctx || !overlays) return;
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            let projectGround = (x, z) => this.projectWorldToCanvas(x, 0.05, z);
            let getPathGroup = (groups, key, init) => {
                let group = groups.get(key);
                if (group) return group;
                group = init();
                groups.set(key, group);
                return group;
            };

            let rectGroups = new Map();
            for (let rect of overlays.rects || []) {
                let corners = [
                    projectGround(rect.x - rect.halfWidth, rect.z - rect.halfHeight),
                    projectGround(rect.x + rect.halfWidth, rect.z - rect.halfHeight),
                    projectGround(rect.x + rect.halfWidth, rect.z + rect.halfHeight),
                    projectGround(rect.x - rect.halfWidth, rect.z + rect.halfHeight)
                ];
                if (corners.some(p => !p)) continue;
                let group = getPathGroup(rectGroups, `${rect.color}|${rect.dashed ? 1 : 0}`, () => ({
                    color: rect.color,
                    dashed: !!rect.dashed,
                    path: new Path2D()
                }));
                group.path.moveTo(corners[0].x, corners[0].y);
                for (let i = 1; i < corners.length; i++) group.path.lineTo(corners[i].x, corners[i].y);
                group.path.closePath();
            }
            for (let group of rectGroups.values()) {
                ctx.strokeStyle = group.color;
                ctx.lineWidth = 1.5;
                ctx.setLineDash(group.dashed ? [5, 4] : []);
                ctx.stroke(group.path);
            }

            let areaTileGroups = new Map();
            for (let tile of overlays.areaTiles || []) {
                let key = `${tile.strokeColor}|${tile.fillColor || ''}|${tile.dashed ? 1 : 0}`;
                let group = getPathGroup(areaTileGroups, key, () => ({
                    strokeColor: tile.strokeColor,
                    dashed: !!tile.dashed,
                    tiles: []
                }));
                group.tiles.push(tile);
            }
            for (let group of areaTileGroups.values()) {
                let tileSet = new Set();
                for (let tile of group.tiles) tileSet.add(`${tile.x},${tile.y}`);
                let path = new Path2D();
                for (let tile of group.tiles) {
                    let corners = [
                        projectGround(tile.x, tile.y),
                        projectGround(tile.x + 1, tile.y),
                        projectGround(tile.x + 1, tile.y + 1),
                        projectGround(tile.x, tile.y + 1)
                    ];
                    if (corners.some(p => !p)) continue;
                    if (!tileSet.has(`${tile.x},${tile.y - 1}`)) {
                        path.moveTo(corners[0].x, corners[0].y);
                        path.lineTo(corners[1].x, corners[1].y);
                    }
                    if (!tileSet.has(`${tile.x + 1},${tile.y}`)) {
                        path.moveTo(corners[1].x, corners[1].y);
                        path.lineTo(corners[2].x, corners[2].y);
                    }
                    if (!tileSet.has(`${tile.x},${tile.y + 1}`)) {
                        path.moveTo(corners[2].x, corners[2].y);
                        path.lineTo(corners[3].x, corners[3].y);
                    }
                    if (!tileSet.has(`${tile.x - 1},${tile.y}`)) {
                        path.moveTo(corners[3].x, corners[3].y);
                        path.lineTo(corners[0].x, corners[0].y);
                    }
                }
                ctx.strokeStyle = group.strokeColor;
                ctx.lineWidth = 1.1;
                ctx.setLineDash(group.dashed ? [5, 4] : []);
                ctx.stroke(path);
            }

            let ringGroups = new Map();
            for (let ring of overlays.rings || []) {
                let steps = 40;
                let first = null;
                let path = new Path2D();
                for (let i = 0; i <= steps; i++) {
                    let a = (i / steps) * Math.PI * 2;
                    let p = projectGround(ring.x + Math.cos(a) * ring.radius, ring.z + Math.sin(a) * ring.radius);
                    if (!p) continue;
                    if (!first) {
                        first = p;
                        path.moveTo(p.x, p.y);
                    } else {
                        path.lineTo(p.x, p.y);
                    }
                }
                if (!first) continue;
                let key = `${ring.strokeColor}|${ring.fillColor || ''}|${ring.dashed ? 1 : 0}`;
                let group = getPathGroup(ringGroups, key, () => ({
                    strokeColor: ring.strokeColor,
                    fillColor: ring.fillColor || null,
                    dashed: !!ring.dashed,
                    path: new Path2D()
                }));
                group.path.addPath(path);
            }
            for (let group of ringGroups.values()) {
                ctx.strokeStyle = group.strokeColor;
                ctx.fillStyle = group.fillColor || 'transparent';
                ctx.lineWidth = 1.25;
                ctx.setLineDash(group.dashed ? [5, 4] : []);
                if (group.fillColor) ctx.fill(group.path);
                ctx.stroke(group.path);
            }

            let lineGroups = new Map();
            for (let line of (overlays.groundLinesRendered ? [] : overlays.lines || [])) {
                let p1 = projectGround(line.x1, line.z1);
                let p2 = projectGround(line.x2, line.z2);
                if (!p1 || !p2) continue;
                let group = getPathGroup(lineGroups, `${line.color}|${line.dashed ? 1 : 0}`, () => ({
                    color: line.color,
                    dashed: !!line.dashed,
                    path: new Path2D()
                }));
                group.path.moveTo(p1.x, p1.y);
                group.path.lineTo(p2.x, p2.y);
            }
            for (let group of lineGroups.values()) {
                ctx.strokeStyle = group.color;
                ctx.lineWidth = 1.5;
                ctx.setLineDash(group.dashed ? [5, 4] : []);
                ctx.stroke(group.path);
            }

            ctx.setLineDash([]);
            let plusMarkerGroups = new Map();
            let arrowMarkerGroups = new Map();
            let dotMarkerGroups = new Map();
            let minorMarkerGroups = new Map();
            // (Close markers merged, sized by their units; roaming scouts'
            // and workers' as faint dots: renderer.js declutterOrderMarkers.)
            const placedMarkers = typeof declutterOrderMarkers === 'function'
                ? declutterOrderMarkers(overlays.markers || [], m => projectGround(m.x, m.z))
                : (overlays.markers || []).map(m => { const p = projectGround(m.x, m.z); return p ? { x: p.x, y: p.y, kind: m.kind, color: m.color, size: 1 } : null; }).filter(Boolean);
            for (let marker of placedMarkers) {
                if (marker.hidden) continue;
                let p = marker, k = marker.size || 1;
                if (marker.minor) {
                    let group = getPathGroup(minorMarkerGroups, marker.color, () => ({ color: marker.color, path: new Path2D() }));
                    group.path.rect(p.x - 1, p.y - 1, 2, 2);
                } else if (marker.kind === 'plus') {
                    let group = getPathGroup(plusMarkerGroups, marker.color, () => ({ color: marker.color, path: new Path2D() }));
                    group.path.moveTo(p.x - 5 * k, p.y);
                    group.path.lineTo(p.x + 5 * k, p.y);
                    group.path.moveTo(p.x, p.y - 5 * k);
                    group.path.lineTo(p.x, p.y + 5 * k);
                } else if (marker.kind === 'arrow') {
                    let group = getPathGroup(arrowMarkerGroups, marker.color, () => ({ color: marker.color, path: new Path2D() }));
                    group.path.moveTo(p.x, p.y - 6 * k);
                    group.path.lineTo(p.x - 5 * k, p.y + 4 * k);
                    group.path.lineTo(p.x + 5 * k, p.y + 4 * k);
                    group.path.closePath();
                } else {
                    let group = getPathGroup(dotMarkerGroups, marker.color, () => ({ color: marker.color, path: new Path2D() }));
                    group.path.moveTo(p.x + 3.5, p.y);
                    group.path.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
                }
            }
            ctx.lineWidth = 1.5;
            for (let group of plusMarkerGroups.values()) {
                ctx.strokeStyle = group.color;
                ctx.stroke(group.path);
            }
            for (let group of arrowMarkerGroups.values()) {
                ctx.fillStyle = group.color;
                ctx.fill(group.path);
            }
            for (let group of dotMarkerGroups.values()) {
                ctx.fillStyle = group.color;
                ctx.fill(group.path);
            }
            ctx.globalAlpha = 0.55;
            for (let group of minorMarkerGroups.values()) {
                ctx.fillStyle = group.color;
                ctx.fill(group.path);
            }
            ctx.globalAlpha = 1;

            for (let bar of overlays.bars || []) {
                let p = this.projectWorldToCanvasDetailed(bar.x, Number(bar.lift) || 0.6, bar.z);
                if (!p || !this.isOverlayPointVisible(p)) continue;
                let pixelsPerTile = this.getScreenPixelsPerTile(bar.x, Number(bar.lift) || 0.6, bar.z);
                if (pixelsPerTile <= 0) continue;
                let scale = pixelsPerTile / 32;
                let width = Math.max(1, Math.round((Number(bar.width) || 1) * scale));
                let height = Math.max(1, Math.round((Number(bar.height) || 1) * scale));
                let x = Math.round(p.x - width * 0.5);
                let y = Math.round(p.y + (Number(bar.offsetY) || 0) * scale);
                let pct = Math.max(0, Math.min(1, Number(bar.pct) || 0));
                ctx.fillStyle = bar.bgColor || '#333';
                ctx.fillRect(x, y, width, height);
                ctx.fillStyle = bar.fillColor || '#0f0';
                ctx.fillRect(x, y, Math.round(width * pct), height);
            }

            // (Site marks: on the GPU, drawSiteMarksGpu.)

            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            for (let text of overlays.texts || []) {
                let p = this.projectWorldToCanvasDetailed(text.x, Number(text.lift) || 0.8, text.z);
                if (!p || !text.text || !this.isOverlayPointVisible(p)) continue;
                let pixelsPerTile = this.getScreenPixelsPerTile(text.x, Number(text.lift) || 0.8, text.z);
                if (pixelsPerTile <= 0) continue;
                let scale = Math.max(0.45, pixelsPerTile / 32);
                let fontSize = Math.max(7, Math.round(11 * scale));
                ctx.font = `${text.font && /700/.test(text.font) ? '700' : '700'} ${fontSize}px Segoe UI, Arial, sans-serif`;
                ctx.lineJoin = 'round';
                ctx.lineWidth = Math.max(1, Math.round(2 * scale));
                ctx.strokeStyle = text.strokeColor || 'rgba(0,0,0,0.95)';
                ctx.fillStyle = text.color || '#ddd';
                let y = Math.round(p.y + (Number(text.offsetY) || 0) * scale);
                ctx.strokeText(String(text.text), Math.round(p.x), y);
                ctx.fillText(String(text.text), Math.round(p.x), y);
            }
            ctx.restore();
        }

        // Marks over structures (renderer.js build3DOverlayData siteMarks):
        // 1 a red cross (marked for salvage), 2 a hammer (under construction).
        // On the overlay canvas, over the structure's top: its model never
        // hides them, close or far. A sprite each, made once.
        static siteMarkSprite(kind) {
            const S = Defence3Renderer3D._siteSprites || (Defence3Renderer3D._siteSprites = {});
            if (S[kind]) return S[kind];
            const c = document.createElement('canvas'); c.width = c.height = 64;
            const g = c.getContext('2d');
            if (kind === 1) {
                g.lineCap = 'round';
                g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 15;
                g.beginPath(); g.moveTo(14, 14); g.lineTo(50, 50); g.moveTo(50, 14); g.lineTo(14, 50); g.stroke();
                g.strokeStyle = '#ff4444'; g.lineWidth = 8;
                g.beginPath(); g.moveTo(14, 14); g.lineTo(50, 50); g.moveTo(50, 14); g.lineTo(14, 50); g.stroke();
            } else {
                // A hammer: dark outline, wooden handle, steel head.
                g.translate(32, 32); g.rotate(-Math.PI / 4);
                const shape = (pad) => {
                    g.beginPath(); g.roundRect(-4 - pad, -8 - pad, 8 + pad * 2, 36 + pad * 2, 3); g.fill();
                    g.beginPath(); g.roundRect(-17 - pad, -22 - pad, 34 + pad * 2, 14 + pad * 2, 3); g.fill();
                };
                g.fillStyle = 'rgba(0,0,0,0.85)'; shape(4);
                g.fillStyle = '#c8873a'; g.beginPath(); g.roundRect(-4, -8, 8, 36, 3); g.fill();
                g.fillStyle = '#d9dee4'; g.beginPath(); g.roundRect(-17, -22, 34, 14, 3); g.fill();
                g.fillStyle = '#8f99a3'; g.fillRect(-17, -12, 34, 4);
            }
            return (S[kind] = c);
        }
        drawSiteMarks(marks, ctx) {
            if (!marks || !marks.length || !ctx) return;
            const lift = 0.72;
            for (const m of marks) {
                const p = this.projectWorldToCanvasDetailed(m.x, lift, m.z);
                if (!p || !this.isOverlayPointVisible(p)) continue;
                const ppt = this.getScreenPixelsPerTile(m.x, lift, m.z);
                if (!(ppt > 0)) continue;
                // (About half a tile; readable when far, not covering the model when close.)
                const size = Math.round(Math.max(6, Math.min(26, ppt * 0.48)));
                ctx.drawImage(Defence3Renderer3D.siteMarkSprite(m.kind), Math.round(p.x - size / 2), Math.round(p.y - size * 0.75), size, size);
            }
        }

        drawBuildPreview(preview, ctx) {
            if (!ctx || !preview) return;
            let projectGround = (x, z) => this.projectWorldToCanvas(x, 0.06, z);
            let drawTile = (tileX, tileZ, fillStyle, strokeStyle) => {
                let corners = [
                    projectGround(tileX, tileZ),
                    projectGround(tileX + 1, tileZ),
                    projectGround(tileX + 1, tileZ + 1),
                    projectGround(tileX, tileZ + 1)
                ];
                if (corners.some(p => !p)) return null;
                ctx.beginPath();
                ctx.moveTo(corners[0].x, corners[0].y);
                for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i].x, corners[i].y);
                ctx.closePath();
                ctx.fillStyle = fillStyle;
                ctx.strokeStyle = strokeStyle;
                ctx.lineWidth = 1.5;
                ctx.fill();
                ctx.stroke();
                let minX = Math.min(corners[0].x, corners[1].x, corners[2].x, corners[3].x);
                let maxX = Math.max(corners[0].x, corners[1].x, corners[2].x, corners[3].x);
                let minY = Math.min(corners[0].y, corners[1].y, corners[2].y, corners[3].y);
                let maxY = Math.max(corners[0].y, corners[1].y, corners[2].y, corners[3].y);
                return { minX, maxX, minY, maxY };
            };

            ctx.save();
            let goodFill = 'rgba(0,255,0,0.22)';
            let badFill = 'rgba(255,70,70,0.24)';
            let goodStroke = 'rgba(120,255,120,0.95)';
            let badStroke = 'rgba(255,210,80,0.95)';
            let fillStyle = preview.canBuild ? goodFill : badFill;
            let strokeStyle = preview.canBuild ? goodStroke : badStroke;

            let bounds = null;
            if (Array.isArray(preview.areaCells) && preview.areaCells.length > 0) {
                for (let cell of preview.areaCells) {
                    let rect = drawTile(cell.x, cell.y, cell.occupied ? 'rgba(0,255,0,0.18)' : 'rgba(255,120,0,0.20)', strokeStyle);
                    if (!rect) continue;
                    if (!bounds) bounds = rect;
                    else {
                        bounds.minX = Math.min(bounds.minX, rect.minX);
                        bounds.maxX = Math.max(bounds.maxX, rect.maxX);
                        bounds.minY = Math.min(bounds.minY, rect.minY);
                        bounds.maxY = Math.max(bounds.maxY, rect.maxY);
                    }
                }
                let center = projectGround(preview.areaCenterX, preview.areaCenterY);
                if (center) {
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.font = 'bold 13px monospace';
                    ctx.fillStyle = preview.canBuild ? '#4f4' : '#fd0';
                    ctx.fillText(`${preview.filledCount}/${preview.areaCellCount}`, center.x, center.y);
                    if (preview.filledCount === preview.areaCellCount) {
                        ctx.font = '10px monospace';
                        ctx.fillText(`M${preview.areaMultiplierLevel}->${preview.areaMultiplierLevel + 1}`, center.x, center.y + 13);
                        ctx.fillStyle = preview.canBuild ? '#4f4' : '#f88';
                        ctx.fillText(`E${preview.areaUpgradeCost}`, center.x, center.y + 24);
                    }
                }
            } else {
                bounds = drawTile(preview.gx, preview.gy, fillStyle, strokeStyle);
            }

            if (preview.rangeRadiusTiles > 0) {
                ctx.strokeStyle = preview.canBuild ? 'rgba(80,255,80,0.45)' : 'rgba(255,90,90,0.45)';
                ctx.lineWidth = 1.25;
                ctx.beginPath();
                let steps = 40;
                let started = false;
                let radius = preview.rangeRadiusTiles;
                for (let i = 0; i <= steps; i++) {
                    let a = i / steps * Math.PI * 2;
                    let p = projectGround(preview.gx + 0.5 + Math.cos(a) * radius, preview.gy + 0.5 + Math.sin(a) * radius);
                    if (!p) continue;
                    if (!started) {
                        ctx.moveTo(p.x, p.y);
                        started = true;
                    } else {
                        ctx.lineTo(p.x, p.y);
                    }
                }
                if (started) ctx.stroke();
            }

            // The flat icon only stands in until the 3D model ghost is shown.
            let image = preview.modelShown ? null : preview.image;
            if (bounds && image && image.complete && image.naturalWidth > 0) {
                let drawW = Math.max(16, Math.min(72, (bounds.maxX - bounds.minX) * 0.82));
                let drawH = Math.max(16, Math.min(72, (bounds.maxY - bounds.minY) * 0.82));
                let cx = (bounds.minX + bounds.maxX) * 0.5;
                let cy = (bounds.minY + bounds.maxY) * 0.5;
                ctx.globalAlpha = preview.canBuild ? 0.72 : 0.55;
                ctx.drawImage(image, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
            }
            ctx.restore();
        }

        screenToGround(clientX, clientY, rect) {
            if (!rect || !this.tmpInverseViewProjection) return null;
            // `rect` is the view's; the projection covers the overscan too.
            let pad = this.viewPad || 0;
            let width = Math.max(1, (rect.width || 1) + 2 * pad);
            let height = Math.max(1, (rect.height || 1) + 2 * pad);
            let ndcX = ((clientX - rect.left + pad) / width) * 2 - 1;
            let ndcY = 1 - ((clientY - rect.top + pad) / height) * 2;
            let nearPoint = transformClipToWorld(this.tmpInverseViewProjection, ndcX, ndcY, -1);
            let farPoint = transformClipToWorld(this.tmpInverseViewProjection, ndcX, ndcY, 1);
            if (!nearPoint || !farPoint) return null;
            let rayX = farPoint[0] - nearPoint[0];
            let rayY = farPoint[1] - nearPoint[1];
            let rayZ = farPoint[2] - nearPoint[2];
            if (Math.abs(rayY) < 1e-5) return null;
            let t = -nearPoint[1] / rayY;
            if (!Number.isFinite(t) || t < 0) return null;
            return {
                x: nearPoint[0] + rayX * t,
                y: nearPoint[2] + rayZ * t,
            };
        }

        getModelCandidates(object) {
            if (Array.isArray(object.modelCandidates) && object.modelCandidates.length > 0) return object.modelCandidates;
            let key = sanitizeModelKey(object.modelKey);
            return [
                `../../assets/defence3/${key}.glb`,
                `../../assets/defence3/${key}.gltf`,
                `../../assets/models/${key}.glb`,
                `../../assets/models/${key}.gltf`,
                `../../assets/${key}.glb`,
                `../../assets/${key}.gltf`
            ];
        }

        requestModel(object) {
            if (proceduralKind(object)) return null;
            let key = sanitizeModelKey(object.modelKey);
            if (key === 'cube') return null;
            if (this.meshCache.has(key)) return this.meshCache.get(key);
            if (this.modelRequests.has(key)) return null;

            let candidates = this.getModelCandidates(object);
            let promise = (async () => {
                for (let url of candidates) {
                    try {
                        let parsed = await parseGltfUrl(url);
                        let meshData = buildMeshDataFromGltf(parsed.json, parsed.buffers);
                        if (!meshData) continue;
                        let mesh = createMesh(this.gl, meshData.positions, meshData.normals, meshData.indices, null);
                        this.meshCache.set(key, mesh);
                        return;
                    } catch (error) {
                        // Try next candidate.
                    }
                }
                this.meshCache.set(key, null);
            })().finally(() => {
                this.modelRequests.delete(key);
            });
            this.modelRequests.set(key, promise);
            return null;
        }

        // One four-vertex instance per contiguous lava strip or exposed
        // wall run. Only rebuild when a new map is first viewed in 3D.
        uploadChasm(V) {
            const gl = this.gl;
            if (!this.chasmVao) {
                this.chasmVao = gl.createVertexArray();
                this.chasmBuffer = gl.createBuffer();
                gl.bindVertexArray(this.chasmVao);
                gl.bindBuffer(gl.ARRAY_BUFFER, this.chasmBuffer);
                gl.enableVertexAttribArray(3);
                gl.vertexAttribPointer(3, 4, gl.UNSIGNED_SHORT, false, 8, 0);
                gl.vertexAttribDivisor(3, 1);
            }
            const {mask, w, h} = V;
            const stripAt = new Uint32Array(w);
            let runs = new Uint16Array(4096), used = 0;
            const emit = (x, z, width, depth) => {
                if (used === runs.length) {
                    const larger = new Uint16Array(used * 2);
                    larger.set(runs); runs = larger;
                }
                runs[used++] = x; runs[used++] = z; runs[used++] = width; runs[used++] = depth;
            };
            for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
                const i = z * w + x, bits = mask[i];
                if (!bits) continue;
                if (!x || !mask[i - 1]) {
                    let end = x + 1;
                    while (end < w && mask[z * w + end]) end++;
                    // Merge equal strips down successive rows into one lava quad.
                    const last = stripAt[x] - 1;
                    if (last >= 0 && runs[last + 2] === end - x && runs[last + 1] + runs[last + 3] === z) {
                        runs[last + 3]++;
                    } else {
                        stripAt[x] = used + 1;
                        emit(x, z, end - x, 1);
                    }
                }
                // Only the first tile of a run walks it. No internal faces.
                for (let side = 1; side <= 8; side <<= 1) {
                    if (!(bits & side)) continue;
                    const alongX = !!(side & 5), step = alongX ? 1 : w;
                    if ((alongX ? x : z) && (mask[i - step] & side)) continue;
                    let len = 1;
                    const limit = alongX ? w - x : h - z;
                    while (len < limit && (mask[i + len * step] & side)) len++;
                    emit(x + (side === 2 ? 1 : 0), z + (side === 4 ? 1 : 0), alongX ? len : 0, alongX ? 0 : len);
                }
            }
            gl.bindBuffer(gl.ARRAY_BUFFER, this.chasmBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, runs.subarray(0, used), gl.STATIC_DRAW);
            this.chasmCount = used / 4;
            this.chasmVersion = V.version;
        }

        drawBackground(snapshot) {
            if (!snapshot.backgroundCanvas) return;
            let gl = this.gl;
            let backgroundBounds = snapshot.backgroundBounds || {};
            let planeCenterX = Number.isFinite(backgroundBounds.centerX) ? backgroundBounds.centerX : snapshot.camera.centerX;
            let planeCenterZ = Number.isFinite(backgroundBounds.centerZ) ? backgroundBounds.centerZ : snapshot.camera.centerZ;
            let planeWidth = Math.max(1, Number(backgroundBounds.width) || snapshot.camera.visibleWidth);
            let planeHeight = Math.max(1, Number(backgroundBounds.height) || snapshot.camera.visibleHeight);
            this.uploadBackgroundTexture(snapshot.backgroundCanvas, Number.isFinite(snapshot.backgroundVersion) ? snapshot.backgroundVersion : 0);
            this.uploadFogTexture(snapshot.fogCanvas, snapshot.fogVersion);
            const fogGrid = snapshot.fogGrid || null;
            if (fogGrid) { gl.activeTexture(gl.TEXTURE2); this.uploadFogGrid(fogGrid); }
            gl.useProgram(this.planeProgram);
            gl.bindVertexArray(this.planeMesh.vao);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.backgroundTexture);
            gl.uniform1i(this.planeUniforms.texture, 0);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, this.fogTexture);
            gl.uniform1i(this.planeUniforms.fog, 1);
            gl.uniform1i(this.planeUniforms.hasFog, snapshot.fogCanvas ? 1 : 0);
            gl.uniform1i(this.planeUniforms.hasFogGrid, fogGrid ? 1 : 0);
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, fogGrid ? this.fogGridTexture : this.fogTexture);
            gl.uniform1i(this.planeUniforms.fogGrid, 2);
            if (fogGrid) {
                gl.uniform4f(this.planeUniforms.fogGridParams, fogGrid.width, fogGrid.height, fogGrid.invNorm, fogGrid.gamma);
                gl.uniform1f(this.planeUniforms.fogGridMin, fogGrid.minAlpha);
            }
            // The area outlines' data (textures 3 and 4): uploaded when changed.
            const AG = snapshot.areaGrid || null;
            if (AG) {
                if (!this.areaTilesTexture) { this.areaTilesTexture = createTexture(gl); this.areaColorsTexture = createTexture(gl); }
                gl.activeTexture(gl.TEXTURE3);
                gl.bindTexture(gl.TEXTURE_2D, this.areaTilesTexture);
                if (this.areaTilesVersion !== AG.tilesVersion) {
                    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, AG.width, AG.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, AG.tiles);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                    this.areaTilesVersion = AG.tilesVersion;
                }
                gl.activeTexture(gl.TEXTURE4);
                gl.bindTexture(gl.TEXTURE_2D, this.areaColorsTexture);
                if (this.areaColorsVersion !== AG.colorsVersion) {
                    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, AG.colorRows, 0, gl.RGBA, gl.UNSIGNED_BYTE, AG.colors);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                    this.areaColorsVersion = AG.colorsVersion;
                }
                gl.uniform1i(this.planeUniforms.areaTiles, 3);
                gl.uniform1i(this.planeUniforms.areaColors, 4);
                gl.uniform2f(this.planeUniforms.areaSize, AG.width, AG.height);
            } else {
                // (Samplers still need textures of their kind bound.)
                gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.fogTexture);
                gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.fogTexture);
                gl.uniform1i(this.planeUniforms.areaTiles, 3);
                gl.uniform1i(this.planeUniforms.areaColors, 4);
            }
            gl.uniform1i(this.planeUniforms.hasAreas, AG ? 1 : 0);
            // The ground's walls (texture 5): the rows changed since the last upload, then mipmaps.
            const GT = snapshot.groundTiles || null;
            gl.activeTexture(gl.TEXTURE5);
            if (GT) {
                if (!this.groundTexture) this.groundTexture = createTexture(gl);
                gl.bindTexture(gl.TEXTURE_2D, this.groundTexture);
                if (this.groundTilesW !== GT.w || this.groundTilesH !== GT.h) {
                    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GT.w, GT.h, 0, gl.RED, gl.UNSIGNED_BYTE, GT.mask);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                    gl.generateMipmap(gl.TEXTURE_2D);
                    this.groundTilesW = GT.w; this.groundTilesH = GT.h; GT.upY0 = GT.upY1 = -1;
                } else if (GT.upY0 >= 0) {
                    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, GT.upY0, GT.w, GT.upY1 - GT.upY0 + 1, gl.RED, gl.UNSIGNED_BYTE, GT.mask, GT.upY0 * GT.w);
                    gl.generateMipmap(gl.TEXTURE_2D);
                    GT.upY0 = GT.upY1 = -1;
                }
                gl.uniform3f(this.planeUniforms.floorColor, GT.floor[0], GT.floor[1], GT.floor[2]);
                gl.uniform3f(this.planeUniforms.wallColor, GT.wall[0], GT.wall[1], GT.wall[2]);
            } else gl.bindTexture(gl.TEXTURE_2D, this.fogTexture);
            gl.uniform1i(this.planeUniforms.ground, 5);
            gl.uniform1i(this.planeUniforms.hasGround, GT ? 1 : 0);
            // The void (texture 6): static, uploaded once a map (its version).
            const VT = snapshot.voidTiles;
            const cut = !!VT && !snapshot.flat2d;
            gl.activeTexture(gl.TEXTURE6);
            if (VT) {
                if (!this.voidTexture) this.voidTexture = createTexture(gl);
                gl.bindTexture(gl.TEXTURE_2D, this.voidTexture);
                if (this.voidTilesVersion !== VT.version || this.voidW !== VT.w || this.voidH !== VT.h) {
                    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, VT.w, VT.h, 0, gl.RED, gl.UNSIGNED_BYTE, VT.mask);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                    gl.generateMipmap(gl.TEXTURE_2D);
                    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                    this.voidTilesVersion = VT.version;
                    this.voidW = VT.w; this.voidH = VT.h; this.chasmVersion = -1;
                }
                gl.uniform2f(this.planeUniforms.voidSize, VT.w, VT.h);
            } else gl.bindTexture(gl.TEXTURE_2D, this.fogTexture);
            gl.uniform1i(this.planeUniforms.voidTex, 6);
            gl.uniform1i(this.planeUniforms.hasVoid, VT ? 1 : 0);
            gl.uniform1i(this.planeUniforms.cutGround, cut ? 1 : 0);
            gl.uniform1i(this.planeUniforms.terrainPass, 0);
            gl.activeTexture(gl.TEXTURE7);
            if (VT && !this.lavaTexture) {
                this.lavaTexture = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, this.lavaTexture);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, getLavaCanvas());
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                gl.generateMipmap(gl.TEXTURE_2D);
            } else gl.bindTexture(gl.TEXTURE_2D, this.lavaTexture || this.backgroundTexture);
            gl.uniform1i(this.planeUniforms.lava, 7);
            gl.uniform1f(this.planeUniforms.lavaLight, snapshot.lavaLight || 1);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniformMatrix4fv(this.planeUniforms.viewProjection, false, this.tmpViewProjection);
            composeModelMatrix(
                this.tmpModel,
                planeCenterX,
                0,
                planeCenterZ,
                0,
                planeWidth,
                1,
                planeHeight
            );
            gl.uniformMatrix4fv(this.planeUniforms.model, false, this.tmpModel);
            gl.drawElements(gl.TRIANGLES, this.planeMesh.indexCount, gl.UNSIGNED_INT, 0);
            // The border also encloses maps without lava. Only the top is visible in 2D.
            gl.uniform1i(this.planeUniforms.terrainPass, 2);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, snapshot.flat2d ? 4 : 12);
            if (cut) {
                if (this.chasmVersion !== VT.version) this.uploadChasm(VT);
                gl.bindVertexArray(this.chasmVao);
                gl.uniform1i(this.planeUniforms.terrainPass, 1);
                gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.chasmCount);
            }
        }

        // Shadow placement for one object into `out`; false when it casts none.
        computeShadow(object, out) {
            if (!object) return false;
            let alpha = Math.max(0, Math.min(1, Number(object.alpha) || 1));
            if (alpha < 0.14) return false;

            let caster = shadowCasterByModelKey.get(object.modelKey);
            if (caster === undefined) {
                let modelKey = sanitizeModelKey(object.modelKey);
                caster = !(modelKey === 'particle' || modelKey.indexOf('projectile_') === 0 || modelKey.indexOf('dropped_') === 0);
                if (shadowCasterByModelKey.size >= 512) shadowCasterByModelKey.clear();
                shadowCasterByModelKey.set(object.modelKey, caster);
            }
            if (!caster) return false;

            let scaleX = Math.max(0.01, Number(object.scaleX) || 0);
            let scaleY = Math.max(0.01, Number(object.scaleY) || 0);
            let scaleZ = Math.max(0.01, Number(object.scaleZ) || 0);
            if (Math.max(scaleX, scaleY, scaleZ) < 0.05) return false;

            let lightLevel = Math.max(0, Math.min(1, Number(object.lightLevel) || 0));
            let dirX = Number(object.shadowDirX);
            let dirZ = Number(object.shadowDirZ);
            if (!Number.isFinite(dirX) || !Number.isFinite(dirZ) || Math.hypot(dirX, dirZ) < 0.0001) {
                dirX = SHADOW_LIGHT_DIRECTION[0];
                dirZ = SHADOW_LIGHT_DIRECTION[2];
            }
            let dirLength = Math.hypot(dirX, dirZ) || 1;
            dirX /= dirLength;
            dirZ /= dirLength;
            let shadowLength = Math.max(0.6, Math.min(2.6, Number(object.shadowLength) || (1 + (1 - lightLevel) * 0.9)));
            let baseY = Math.max(0, Number(object.y) || 0);
            let casterHeight = Math.max(0.04, baseY + scaleY * 0.58);
            let shadowStretch = Math.min(2.2, (1.02 + casterHeight * 0.16) * shadowLength);
            let lightY = Math.max(0.2, SHADOW_LIGHT_DIRECTION[1]);
            let shadowOffset = (casterHeight * shadowLength / lightY) * 0.4;
            out.x = (Number(object.x) || 0) - dirX * shadowOffset;
            out.y = SHADOW_GROUND_Y;
            out.z = (Number(object.z) || 0) - dirZ * shadowOffset;
            out.rotationY = Number(object.rotationY) || 0;
            out.scaleX = scaleX * shadowStretch;
            out.scaleY = SHADOW_FLAT_HEIGHT * (0.5 + lightLevel);
            out.scaleZ = scaleZ * shadowStretch;
            out.alpha = Math.max(0.04, Math.min(0.28, (0.05 + 0.24 * lightLevel - casterHeight * 0.03) * alpha));
            out.renderShape = object.renderShape === 'cylinder' ? 'cylinder' : 'box';
            return true;
        }

        getShadowInfo(object) {
            let shadow = {};
            return this.computeShadow(object, shadow) ? shadow : null;
        }

        drawShadowObject(object, shadow = this.getShadowInfo(object)) {
            if (!shadow) return;

            let gl = this.gl;
            let mesh = this.requestModel(object);
            if (mesh === undefined || mesh === null) mesh = this.getPrimitiveMesh(shadow);

            gl.useProgram(this.meshProgram);
            gl.bindVertexArray(mesh.vao);
            gl.uniformMatrix4fv(this.meshUniforms.viewProjection, false, this.tmpViewProjection);
            composeModelMatrix(
                this.tmpModel,
                shadow.x,
                shadow.y,
                shadow.z,
                shadow.rotationY,
                shadow.scaleX,
                shadow.scaleY,
                shadow.scaleZ
            );
            extractNormalMatrix(this.tmpNormal, this.tmpModel);
            gl.uniformMatrix4fv(this.meshUniforms.model, false, this.tmpModel);
            gl.uniformMatrix3fv(this.meshUniforms.normalMatrix, false, this.tmpNormal);
            gl.uniform3f(this.meshUniforms.color, 0, 0, 0);
            gl.uniform1f(this.meshUniforms.alpha, shadow.alpha);
            gl.uniform1f(this.meshUniforms.lightLevel, 1);
            gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
        }

        // Primitive shadows are written straight into per-shape instance
        // data while the scene is sorted, instead of one object per shadow.
        beginShadowBatches() {
            let batches = this.shadowBatches || (this.shadowBatches = {
                box: { renderShape: 'box', data: new Float32Array(64 * INSTANCE_STRIDE), count: 0 },
                cylinder: { renderShape: 'cylinder', data: new Float32Array(64 * INSTANCE_STRIDE), count: 0 }
            });
            batches.box.count = batches.cylinder.count = 0;
            return batches;
        }

        pushShadowInstance(object, batches = this.shadowBatches, dx = 0, dz = 0) {
            let shadow = this.shadowScratch || (this.shadowScratch = {});
            if (!this.computeShadow(object, shadow)) return false;
            let batch = shadow.renderShape === 'cylinder' ? batches.cylinder : batches.box;
            let base = batch.count * INSTANCE_STRIDE;
            if (base + INSTANCE_STRIDE > batch.data.length) {
                let grown = new Float32Array(batch.data.length * 2);
                grown.set(batch.data);
                batch.data = grown;
            }
            let data = batch.data;
            writeModelMatrix(data, base, shadow.x, shadow.y, shadow.z, shadow.rotationY, shadow.scaleX, shadow.scaleY, shadow.scaleZ);
            data[base + 16] = 0;
            data[base + 17] = 0;
            data[base + 18] = 0;
            data[base + 19] = shadow.alpha;
            data[base + 20] = shadow.renderShape === 'cylinder' ? 1 : 0;
            data[base + 21] = 0;
            data[base + 22] = 0;
            data[base + 23] = 0;
            data[base + 24] = 0;
            data[base + 25] = 1;
            data[base + 3] = dx;
            data[base + 7] = dz;
            batch.count++;
            return true;
        }

        newShadowBatches() {
            return {
                box: { renderShape: 'box', data: new Float32Array(64 * INSTANCE_STRIDE), count: 0 },
                cylinder: { renderShape: 'cylinder', data: new Float32Array(64 * INSTANCE_STRIDE), count: 0 }
            };
        }

        drawShadowInstances(batch) {
            if (!batch || batch.count <= 0) return;
            let gl = this.gl;
            let mesh = this.getPrimitiveMesh(batch);
            let base = this.allocInstances(batch.count);
            this.cubeInstanceArray.set(batch.data.subarray(0, batch.count * INSTANCE_STRIDE), base * INSTANCE_STRIDE);
            this.uploadInstances(base, batch.count);
            gl.useProgram(this.instancedMeshProgram);
            gl.bindVertexArray(mesh.vao);
            this.setInstanceBase(mesh, base);
            gl.uniformMatrix4fv(this.instancedMeshUniforms.viewProjection, false, this.tmpViewProjection);
            gl.uniform1f(this.instancedMeshUniforms.layerAlpha, batch.layerAlpha === undefined ? 1 : batch.layerAlpha);
            gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0, batch.count);
        }

        drawShadows(meshObjects, batches) {
            let hasMeshes = !!(meshObjects && meshObjects.length > 0);
            let hasPrimitives = !!(batches && (batches.box.count > 0 || batches.cylinder.count > 0));
            let hasLayers = !!(this.unitLayerShadow || (this.staticGroups && this.staticGroups.shadow));
            if (!hasMeshes && !hasPrimitives && !hasLayers) return;

            let gl = this.gl;
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            for (let entry of meshObjects || []) this.drawShadowObject(entry.object, entry.shadow);
            if (batches) {
                // Black shadows blend multiplicatively: their order is irrelevant.
                this.drawShadowInstances(batches.box);
                this.drawShadowInstances(batches.cylinder);
            }
            // The layers' drop shadows (Simple shadows), kept per layer.
            for (let extra of [this.unitLayerShadow, this.staticGroups && this.staticGroups.shadow]) {
                if (!extra) continue;
                extra.box.layerAlpha = extra.cylinder.layerAlpha = extra === this.unitLayerShadow ? this.layerAlpha : 1;
                this.drawShadowInstances(extra.box);
                this.drawShadowInstances(extra.cylinder);
            }
            if (this.staticGroups && this.staticGroups.shadowMeshes) for (let entry of this.staticGroups.shadowMeshes) this.drawShadowObject(entry.object, entry.shadow);
            gl.depthMask(true);
            gl.disable(gl.BLEND);
            gl.drawBuffers(this.sceneDrawBuffers);
        }

        getPackedObjectLight(object) {
            let light = Math.max(0, Math.min(1, Number(object.lightLevel) || 0));
            // Negative values encode remembered lighting in the existing
            // instance channel, preserving batching and the shadow inputs.
            return object.historyGhost ? -1 - light : light;
        }

        drawObject(object) {
            let gl = this.gl;
            let mesh = this.requestModel(object);
            if (mesh === undefined || mesh === null) mesh = this.cubeMesh;
            gl.useProgram(this.meshProgram);
            gl.bindVertexArray(mesh.vao);
            gl.uniformMatrix4fv(this.meshUniforms.viewProjection, false, this.tmpViewProjection);
            composeModelMatrix(
                this.tmpModel,
                object.x,
                object.y,
                object.z,
                object.rotationY || 0,
                object.scaleX,
                object.scaleY,
                object.scaleZ
            );
            extractNormalMatrix(this.tmpNormal, this.tmpModel);
            gl.uniformMatrix4fv(this.meshUniforms.model, false, this.tmpModel);
            gl.uniformMatrix3fv(this.meshUniforms.normalMatrix, false, this.tmpNormal);
            let color = hexToRgb(object.tint);
            gl.uniform3f(this.meshUniforms.color, color[0], color[1], color[2]);
            gl.uniform1f(this.meshUniforms.alpha, Math.max(0.05, Math.min(1, Number(object.alpha) || 1)));
            gl.uniform1f(this.meshUniforms.lightLevel, this.getPackedObjectLight(object));
            gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0);
        }

        // ---- Frame instance arena ----
        // Every instanced batch of a frame is written once into one buffer
        // (CPU copy + GPU buffer) at its own range. The shadow-map pass
        // draws the same batches again from their ranges instead of
        // rebuilding and re-uploading them. Reset at the start of render().
        resetInstanceArena() {
            this.arenaUsed = 0;
            this.arenaStamp = this.textureFrame;
        }

        // The static arena (structure layer) takes the place of the frame
        // arena while its batches are drawn: exchanges the current arena
        // fields with `other` and returns the previous ones.
        swapArena(other) {
            let cur = { buffer: this.cubeInstanceBuffer, array: this.cubeInstanceArray, cap: this.cubeInstanceCapacity, used: this.arenaUsed, stamp: this.arenaStamp };
            this.cubeInstanceBuffer = other.buffer; this.cubeInstanceArray = other.array; this.cubeInstanceCapacity = other.cap;
            this.arenaUsed = other.used; this.arenaStamp = other.stamp;
            return cur;
        }

        // ---- Structure layer ----
        // Structures the frame builder kept (renderer.js, STRUCTURE LAYER) are
        // grouped when the layer changes and written to the static arena on
        // their first draw; later frames draw them from there.
        prepareStaticLayer(layer) {
            if (this.staticLayerVersion === layer.version && this.staticGroups) return;
            let gl = this.gl;
            this.staticLayerVersion = layer.version;
            let st = this.staticArenaState || (this.staticArenaState = { buffer: gl.createBuffer(), array: null, cap: 0, used: 0, stamp: 0 });
            st.used = 0;
            st.stamp = -layer.version;
            let textured = new Map(), cubes = new Map(), meshes = [], picks = [];
            for (let o of layer.objects) {
                let figureMeshKey = this.getFigureMeshKey(o);
                let mesh = figureMeshKey ? null : this.requestModel(o);
                let isTextured = (o.topTextureKey && o.topTextureCanvas) || (o.sideTextureKey && o.sideTextureCanvas);
                if (o.pickSource) {
                    let pickMesh = mesh || (isTextured && figureMeshKey && this.getFigureMesh(figureMeshKey)) || this.getPrimitiveMesh(o);
                    let entry = o._r3dPick || (o._r3dPick = { object: o, mesh: null });
                    entry.mesh = pickMesh;
                    picks.push(entry);
                }
                if (mesh) meshes.push(o);
                else if (isTextured) {
                    let atlasPanel = !!(figureMeshKey && isAtlasPanel(o));
                    let key = atlasPanel
                        ? `atlas|${figureMeshKey}|anim:${Number(o.animationMode) || 0}`
                        : `${o.topTextureKey || ''}|${o.sideTextureKey || ''}|${figureMeshKey || o.renderShape || 'box'}|anim:${Number(o.animationMode) || 0}`;
                    let g = textured.get(key);
                    if (!g) textured.set(key, g = { atlas: atlasPanel, figure: figureMeshKey, objects: [], topKey: o.topTextureKey, topCanvas: o.topTextureCanvas,
                        sideKey: !figureMeshKey && !atlasPanel && o.sideTextureKey && o.sideTextureCanvas ? o.sideTextureKey : null, sideCanvas: o.sideTextureCanvas });
                    g.objects.push(o);
                } else {
                    let key = o.renderShape || 'box';
                    let g = cubes.get(key);
                    if (!g) cubes.set(key, g = []);
                    g.push(o);
                }
            }
            let shadow = null, shadowMeshes = null;
            if (this.graphicsOptions && this.graphicsOptions.shadows === 'simple') {
                shadow = this.newShadowBatches(); shadowMeshes = [];
                for (let o of meshes) { let info = this.getShadowInfo(o); if (info) shadowMeshes.push({ object: o, shadow: info }); }
                for (let g of textured.values()) for (let o of g.objects) this.pushShadowInstance(o, shadow);
                for (let g of cubes.values()) for (let o of g) this.pushShadowInstance(o, shadow);
            }
            this.staticGroups = { textured: [...textured.values()], cubes: [...cubes.values()], meshes, picks, slots: null, shadow, shadowMeshes };
        }

        drawStaticLayer(atlas) {
            let groups = this.staticGroups;
            if (!groups) return;
            let saved = this.swapArena(this.staticArenaState);
            try {
                let firstWrite = this.arenaUsed === 0;
                for (let g of groups.textured) {
                    // Textures are looked up each frame (keeps their cache entries).
                    let top = g.atlas ? null : this.getTopTexture(g.topKey, g.topCanvas);
                    let side = g.sideKey ? this.getTopTexture(g.sideKey, g.sideCanvas) : null;
                    this.drawTexturedCubeInstances(g.objects, top, side, g.atlas ? atlas : null);
                }
                for (let g of groups.cubes) this.drawCubeInstances(g);
                if (firstWrite && atlas) {
                    // The atlas layers the written batches use, kept each frame.
                    let slots = new Set(), a = this.cubeInstanceArray, n = this.arenaUsed;
                    for (let i = 0; i < n; i++) {
                        let top = a[i * INSTANCE_STRIDE + 26], status = a[i * INSTANCE_STRIDE + 27];
                        if (top >= 0) slots.add(top | 0);
                        if (status >= 0) slots.add(status | 0);
                    }
                    groups.slots = Int32Array.from(slots);
                } else if (groups.slots && atlas) {
                    for (let i = 0; i < groups.slots.length; i++) atlas.lastUsed[groups.slots[i]] = atlas.frame;
                }
            } finally {
                this.staticArenaState = this.swapArena(saved);
            }
            for (let o of groups.meshes) this.drawObject(o);
        }

        // Room for `count` instances; returns the first instance index.
        allocInstances(count) {
            let base = this.arenaUsed || 0;
            let need = base + count;
            if (!(this.cubeInstanceCapacity >= need)) {
                let gl = this.gl;
                let next = Math.max(256, this.cubeInstanceCapacity || 0);
                while (next < need) next *= 2;
                let grown = new Float32Array(next * INSTANCE_STRIDE);
                if (this.cubeInstanceArray && base > 0) grown.set(this.cubeInstanceArray.subarray(0, base * INSTANCE_STRIDE));
                this.cubeInstanceArray = grown;
                this.cubeInstanceCapacity = next;
                gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeInstanceBuffer);
                gl.bufferData(gl.ARRAY_BUFFER, grown.byteLength, gl.DYNAMIC_DRAW);
                // The ranges already written this frame go along.
                if (base > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, grown, 0, base * INSTANCE_STRIDE);
            }
            this.arenaUsed = need;
            return base;
        }

        uploadInstances(base, count) {
            let gl = this.gl;
            gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeInstanceBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, base * INSTANCE_STRIDE * 4, this.cubeInstanceArray, base * INSTANCE_STRIDE, count * INSTANCE_STRIDE);
        }

        // Points the bound mesh VAO's instance attributes at `base`.
        setInstanceBase(mesh, base, buffer = this.cubeInstanceBuffer) {
            if (mesh.instanceBase === base && mesh.instanceBuffer === buffer) return;
            mesh.instanceBase = base;
            mesh.instanceBuffer = buffer;
            let gl = this.gl;
            let stride = INSTANCE_STRIDE * 4, o = base * stride;
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            for (let row = 0; row < 4; row++) gl.vertexAttribPointer(3 + row, 4, gl.FLOAT, false, stride, o + row * 16);
            gl.vertexAttribPointer(7, 3, gl.FLOAT, false, stride, o + 64);
            gl.vertexAttribPointer(8, 1, gl.FLOAT, false, stride, o + 76);
            gl.vertexAttribPointer(9, 1, gl.FLOAT, false, stride, o + 80);
            gl.vertexAttribPointer(10, 1, gl.FLOAT, false, stride, o + 84);
            gl.vertexAttribPointer(11, 3, gl.FLOAT, false, stride, o + 88);
            gl.vertexAttribPointer(12, 1, gl.FLOAT, false, stride, o + 100);
            gl.vertexAttribPointer(14, 1, gl.FLOAT, false, stride, o + 104);
            gl.vertexAttribPointer(15, 1, gl.FLOAT, false, stride, o + 108);
        }

        ensureCubeInstanceCapacity(requiredCount) {
            if (this.cubeInstanceCapacity >= requiredCount) return;
            let gl = this.gl;
            let nextCapacity = Math.max(32, this.cubeInstanceCapacity || 0);
            while (nextCapacity < requiredCount) nextCapacity *= 2;
            this.cubeInstanceCapacity = nextCapacity;
            this.cubeInstanceArray = new Float32Array(nextCapacity * INSTANCE_STRIDE);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeInstanceBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, this.cubeInstanceArray.byteLength, gl.DYNAMIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }

        drawCubeInstances(objects) {
            if (!objects || objects.length <= 0) return;
            let gl = this.gl;
            let mesh = this.getPrimitiveMesh(objects[0]);
            // Written once per frame (the shadow-map pass draws it again).
            let first = objects._arenaFrame === this.arenaStamp && objects._arenaCount === objects.length ? objects._arenaBase : -1;
            if (first < 0) {
            first = this.allocInstances(objects.length);
            let data = this.cubeInstanceArray;
            for (let index = 0; index < objects.length; index++) {
                let object = objects[index];
                let base = (first + index) * INSTANCE_STRIDE;
                writeModelMatrix(data, base, object.x, object.y, object.z, object.rotationY || 0, object.scaleX, object.scaleY, object.scaleZ);
                let color = hexToRgb(object.tint);
                data[base + 16] = color[0];
                data[base + 17] = color[1];
                data[base + 18] = color[2];
                data[base + 19] = Math.max(0.05, Math.min(1, Number(object.alpha) || 1));
                data[base + 20] = object.renderShape === 'cylinder' ? 1 : 0;
                data[base + 21] = 0;
                data[base + 22] = color[0];
                data[base + 23] = color[1];
                data[base + 24] = color[2];
                data[base + 25] = this.getPackedObjectLight(object);
            }
            this.uploadInstances(first, objects.length);
            objects._arenaFrame = this.arenaStamp; objects._arenaBase = first; objects._arenaCount = objects.length;
            }
            gl.useProgram(this.instancedMeshProgram);
            gl.bindVertexArray(mesh.vao);
            this.setInstanceBase(mesh, first);
            gl.uniformMatrix4fv(this.instancedMeshUniforms.viewProjection, false, this.tmpViewProjection);
            gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0, objects.length);
        }

        // ---- Unit layer ----
        // Objects the frame builder put in the layer (see renderer.js, UNIT
        // LAYER) are written to their own buffer when the layer changes (a
        // tick), and drawn from it every frame with uLayerAlpha. Returns the
        // objects the layer cannot draw (no atlas panel or figure), for the
        // per-frame path.
        // The frame builder writes each layer object here as it goes (one pass
        // over the units): instance data into buckets by figure mesh and
        // animation mode. prepareUnitLayer then joins the buckets.
        beginUnitLayerWrite(version) {
            this.directVersion = version;
            let buckets = this.directBuckets || (this.directBuckets = new Map());
            for (let byMode of buckets.values()) for (let b of byMode) if (b) { b.count = 0; b.picks.length = 0; }
            this.directAtlas = this.getFlatAtlas();
            // The atlas layers the layer uses (a stamp per layer, no Set).
            this.directSlotList = [];
            this.directSlotMark = (this.directSlotMark | 0) + 1;
            if (!this.directSlotSeen || this.directSlotSeen.length < this.directAtlas.lastUsed.length) this.directSlotSeen = new Int32Array(Math.max(64, this.directAtlas.lastUsed.length));
            // Simple shadows: each object's drop shadow, with its offset back to
            // the previous tick (two sets alternate between builds).
            let simple = !!(this.graphicsOptions && this.graphicsOptions.shadows === 'simple');
            if (simple) {
                let sets = this.directShadowSets || (this.directShadowSets = [this.newShadowBatches(), this.newShadowBatches()]);
                this.directShadowIndex = (this.directShadowIndex || 0) ^ 1;
                this.directShadow = sets[this.directShadowIndex];
                this.directShadow.box.count = this.directShadow.cylinder.count = 0;
            } else this.directShadow = null;
        }

        // Returns false when the object cannot be drawn from the layer.
        writeUnitLayerObject(o) {
            let atlas = this.directAtlas;
            let kind = this.getFigureMeshKey(o);
            let top = kind && isAtlasPanel(o) ? atlas.layerFor(o.topTextureCanvas) : -1;
            if (top < 0) return false;
            let byMode = this.directBuckets.get(kind);
            if (!byMode) this.directBuckets.set(kind, byMode = []);
            let mode = o.animationMode | 0;
            let b = byMode[mode];
            if (!b) byMode[mode] = b = { kind, mode, data: new Float32Array(64 * INSTANCE_STRIDE), count: 0, picks: [], sample: null };
            if ((b.count + 1) * INSTANCE_STRIDE > b.data.length) {
                let grown = new Float32Array(b.data.length * 2);
                grown.set(b.data);
                b.data = grown;
            }
            let data = b.data, base = b.count * INSTANCE_STRIDE;
            writeObjectMatrix(data, base, o);
            data[base + 15] = o.pickSource?._r3dDetailBlend ?? 1;
            data[base + 3] = o._pdx; data[base + 7] = o._pdz; data[base + 11] = o._phaseRate;
            data[base + 4] = o._flySeed; data[base + 6] = o._flyOn;
            let color = objectRgb(o);
            data[base + 16] = color[0]; data[base + 17] = color[1]; data[base + 18] = color[2];
            data[base + 19] = Math.max(0.05, Math.min(1, Number(o.alpha) || 1));
            data[base + 20] = o.moveAmount || 0;
            data[base + 21] = o.walkPhase || 0;
            let side = objectSideRgb(o);
            data[base + 22] = side[0]; data[base + 23] = side[1]; data[base + 24] = side[2];
            data[base + 25] = this.getPackedObjectLight(o);
            data[base + 26] = top;
            let status = o.statusTextureCanvas ? atlas.layerFor(o.statusTextureCanvas) : -1;
            data[base + 27] = status;
            this.markDirectSlot(top);
            if (status >= 0) this.markDirectSlot(status);
            if (o.pickSource) b.picks.push(o);
            if (!b.count) b.sample = o;
            b.count++;
            if (this.directShadow) this.pushShadowInstance(o, this.directShadow, o._pdx, o._pdz);
            return true;
        }

        markDirectSlot(slot) {
            let seen = this.directSlotSeen;
            if (slot >= seen.length) { let g = new Int32Array(slot * 2 + 1); g.set(seen); this.directSlotSeen = seen = g; }
            if (seen[slot] !== this.directSlotMark) { seen[slot] = this.directSlotMark; this.directSlotList.push(slot); }
        }

        // The atlas layers of the status icons (one per status code), for
        // records written through writeUnitLayerRecord.
        statusSlotsFor(canvases) {
            let atlas = this.directAtlas || this.getFlatAtlas();
            let out = this.statusSlotScratch || (this.statusSlotScratch = new Float32Array(8));
            for (let i = 0; i < canvases.length; i++) {
                let slot = canvases[i] ? atlas.layerFor(canvases[i]) : -1;
                out[i] = slot;
                if (slot >= 0) this.markDirectSlot(slot);
            }
            return out;
        }

        // A finished instance record (all but the panel's atlas layer) into
        // the bucket of its figure mesh and animation mode. The unit is kept
        // for picking. False when the panel has no atlas layer.
        writeUnitLayerRecord(kind, mode, rec, panel, unit) {
            let atlas = this.directAtlas;
            let top = atlas.layerFor(panel);
            if (top < 0) return false;
            let byMode = this.directBuckets.get(kind);
            if (!byMode) this.directBuckets.set(kind, byMode = []);
            let b = byMode[mode];
            if (!b) byMode[mode] = b = { kind, mode, data: new Float32Array(64 * INSTANCE_STRIDE), count: 0, picks: [], sample: null };
            if ((b.count + 1) * INSTANCE_STRIDE > b.data.length) {
                let grown = new Float32Array(b.data.length * 2);
                grown.set(b.data);
                b.data = grown;
            }
            let base = b.count * INSTANCE_STRIDE;
            b.data.set(rec, base);
            b.data[base + 15] = unit?._r3dDetailBlend ?? 1;
            b.data[base + 26] = top;
            this.markDirectSlot(top);
            (b.pickUnits || (b.pickUnits = [])).push(unit, b.count);
            if (!b.count) b.sample = b.sample || { animationMode: mode, topTextureKey: '2d:', modelKey: 'unit_' };
            b.count++;
            if (this.directShadow) {
                let proxy = this.shadowProxy || (this.shadowProxy = {});
                this.fillRecordProxy(proxy, b.data, base, unit);
                this.pushShadowInstance(proxy, this.directShadow, b.data[base + 3], b.data[base + 7]);
            }
            return true;
        }

        // An object-like view of an instance record (picking, drop shadows).
        fillRecordProxy(o, data, base, unit) {
            let sx = Math.hypot(data[base], data[base + 2]), sz = Math.hypot(data[base + 8], data[base + 10]);
            o.x = data[base + 12]; o.y = data[base + 13]; o.z = data[base + 14];
            o.scaleX = sx; o.scaleY = data[base + 5]; o.scaleZ = sz;
            o.rotationY = Math.atan2(-data[base + 2] / (sx || 1), data[base] / (sx || 1));
            o.alpha = 1; o.lightLevel = data[base + 25]; o.pickSource = unit;
            o.modelKey = 'unit_' + (unit && unit.unitType || 'norm'); o.renderShape = 'cylinder';
            o.shadowDirX = undefined; o.shadowDirZ = undefined; o.shadowLength = undefined;
            o._pdx = data[base + 3]; o._pdz = data[base + 7]; o._cx = o.x; o._cz = o.z;
            return o;
        }

        prepareUnitLayer(layer, atlas) {
            this.layerAlpha = Number(layer.alpha) || 0;
            this.layerFlyTime = Number(layer.flyTime) || 0;
            if (this.unitLayerVersion === layer.version && this.unitLayerDraws) {
                // Keep its atlas layers (evicted after two frames unused).
                let slots = this.unitLayerSlots, frame = atlas.frame;
                for (let i = 0; i < slots.length; i++) atlas.lastUsed[slots[i]] = frame;
                return this.unitLayerFallback;
            }
            let gl = this.gl;
            this.unitLayerVersion = layer.version;
            if (this.directVersion === layer.version && this.directBuckets) return this.joinUnitLayerBuckets(layer, atlas);
            let groups = new Map(), fallback = [], picks = [], slotSet = new Set();
            let total = 0;
            for (let o of layer.objects) {
                let kind = this.getFigureMeshKey(o);
                let top = kind && isAtlasPanel(o) ? atlas.layerFor(o.topTextureCanvas) : -1;
                if (top < 0) { fallback.push(o); continue; }
                o._layerTop = top;
                // By kind (interned strings), then animation mode: no key
                // strings built per object.
                let byMode = groups.get(kind);
                if (!byMode) groups.set(kind, byMode = []);
                let mode = o.animationMode | 0;
                let g = byMode[mode];
                if (!g) byMode[mode] = g = { kind, objects: [] };
                g.objects.push(o);
                total++;
            }
            let need = total * INSTANCE_STRIDE;
            if (!this.unitLayerArray || this.unitLayerArray.length < need) {
                this.unitLayerArray = new Float32Array(Math.max(need, 1024 * INSTANCE_STRIDE, (this.unitLayerArray ? this.unitLayerArray.length : 0) * 2));
            }
            if (!this.unitLayerBuffer) this.unitLayerBuffer = gl.createBuffer();
            let data = this.unitLayerArray, statusAtlas = atlas, draws = [], at = 0;
            let groupList = [];
            for (let byMode of groups.values()) for (let g of byMode) if (g) groupList.push(g);
            for (let g of groupList) {
                let first = at;
                let groupMesh = this.getFigureMesh(g.kind);
                for (let o of g.objects) {
                    let base = at * INSTANCE_STRIDE;
                    writeObjectMatrix(data, base, o);
                    data[base + 15] = o.pickSource?._r3dDetailBlend ?? 1;
                    data[base + 3] = o._pdx; data[base + 7] = o._pdz; data[base + 11] = o._phaseRate;
                    data[base + 4] = o._flySeed; data[base + 6] = o._flyOn;
                    let color = objectRgb(o);
                    data[base + 16] = color[0]; data[base + 17] = color[1]; data[base + 18] = color[2];
                    data[base + 19] = Math.max(0.05, Math.min(1, Number(o.alpha) || 1));
                    data[base + 20] = o.moveAmount || 0;
                    data[base + 21] = o.walkPhase || 0;
                    let side = objectSideRgb(o);
                    data[base + 22] = side[0]; data[base + 23] = side[1]; data[base + 24] = side[2];
                    data[base + 25] = this.getPackedObjectLight(o);
                    data[base + 26] = o._layerTop;
                    let status = o.statusTextureCanvas ? statusAtlas.layerFor(o.statusTextureCanvas) : -1;
                    data[base + 27] = status;
                    slotSet.add(o._layerTop);
                    if (status >= 0) slotSet.add(status);
                    if (o.pickSource) {
                        let entry = o._r3dPick || (o._r3dPick = { object: o, mesh: null });
                        entry.mesh = groupMesh;
                        picks.push(entry);
                    }
                    at++;
                }
                draws.push({ first, count: at - first, sample: g.objects[0], kind: g.kind, mesh: groupMesh, statusAtlas, buffer: this.unitLayerBuffer, fallback: null });
            }
            gl.bindBuffer(gl.ARRAY_BUFFER, this.unitLayerBuffer);
            if ((this.unitLayerBufferBytes || 0) < data.byteLength) {
                gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
                this.unitLayerBufferBytes = data.byteLength;
            }
            if (at) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, at * INSTANCE_STRIDE);
            // A reallocated buffer invalidates attribute pointers set from it.
            for (let d of draws) d.mesh.instanceBuffer = null;
            this.unitLayerDraws = draws;
            this.unitLayerPicks = picks;
            this.unitLayerSlots = Int32Array.from(slotSet);
            this.unitLayerFallback = fallback;
            this.unitLayerObjects = layer.objects;
            return fallback;
        }

        // prepareUnitLayer for a layer written through writeUnitLayerObject.
        joinUnitLayerBuckets(layer, atlas) {
            let gl = this.gl;
            let buckets = [];
            for (let byMode of this.directBuckets.values()) for (let b of byMode) if (b && b.count) buckets.push(b);
            let draws = [], picks = [];
            let recordPicks = [];
            for (let b of buckets) {
                // Keep each model bucket on the GPU: no second monolithic
                // allocation/copy of every unit on each published tick.
                const storage = b.storage || (b.storage = new PersistentInstances(INSTANCE_STRIDE));
                storage.data = b.data; storage.count = b.count; storage.version = layer.version;
                storage.upload(gl);
                let mesh = this.getFigureMesh(b.kind);
                if (b.pickUnits && b.pickUnits.length) { recordPicks.push({ b, mesh, first: 0, data: b.data, units: b.pickUnits }); b.pickUnits = []; }
                draws.push({ first: 0, count: b.count, sample: b.sample, kind: b.kind, mesh, statusAtlas: atlas, buffer: storage.buffer, fallback: null });
                for (let o of b.picks) {
                    let entry = o._r3dPick || (o._r3dPick = { object: o, mesh: null });
                    entry.mesh = mesh;
                    picks.push(entry);
                }
            }
            for (let d of draws) d.mesh.instanceBuffer = null;
            let slots = Int32Array.from(this.directSlotList);
            for (let i = 0; i < slots.length; i++) atlas.lastUsed[slots[i]] = atlas.frame;
            this.unitLayerDraws = draws;
            this.unitLayerPicks = picks;
            this.unitLayerSlots = slots;
            this.unitLayerFallback = layer.fallback || [];
            this.unitLayerObjects = layer.objects;
            this.unitLayerShadow = this.directShadow;
            // Record-written units get pick entries only when something picks.
            this.unitLayerRecordPicks = recordPicks;
            this.unitLayerRecordPicksBuilt = null;
            return this.unitLayerFallback;
        }

        drawUnitLayer(atlas) {
            let draws = this.unitLayerDraws;
            if (!draws || !atlas) return;
            for (let d of draws) this.drawTexturedInstanceRange(d, null, null, atlas);
        }

        // Picking reads object positions: put the layer's objects where this
        // frame shows them.
        syncUnitLayerPickPositions() {
            // Pick entries for the units written as records (built once per
            // layer, appended once per frame).
            let rp = this.unitLayerRecordPicks;
            if (rp && rp.length && this.unitLayerDraws) {
                let built = this.unitLayerRecordPicksBuilt;
                if (!built) {
                    built = this.unitLayerRecordPicksBuilt = [];
                    for (let e of rp) {
                        let data = e.data || this.unitLayerArray;
                        for (let k = 0; k < e.units.length; k += 2) {
                            let o = this.fillRecordProxy({}, data, (e.first + e.units[k + 1]) * INSTANCE_STRIDE, e.units[k]);
                            built.push({ object: o, mesh: e.mesh });
                        }
                    }
                }
                if (this.pickObjects && this.pickRecordsFrame !== this.textureFrame) {
                    this.pickRecordsFrame = this.textureFrame;
                    for (let e of built) this.pickObjects.push(e);
                }
                let back = 1 - (this.layerAlpha || 0);
                for (let e of built) { let o = e.object; o.x = o._cx + o._pdx * back; o.z = o._cz + o._pdz * back; }
            }
            let objects = this.unitLayerObjects;
            if (!objects) return;
            let back = 1 - (this.layerAlpha || 0);
            for (let o of objects) { o.x = o._cx + o._pdx * back; o.z = o._cz + o._pdz * back; }
        }

        // With `atlas`, objects are figures with exact 96px 2D panels drawn from
        // the sprite atlas; any panel without a layer falls back to its own
        // texture.
        drawTexturedCubeInstances(objects, topTexture, sideTexture = null, atlas = null) {
            if (!objects || objects.length <= 0 || (!topTexture && !atlas)) return;
            let gl = this.gl;
            // Already written this frame (the shadow-map pass): draw its range.
            let cached = objects._arenaFrame === this.arenaStamp && objects._arenaTotal === objects.length ? objects._arenaDraw : null;
            if (cached) {
                if (cached.fallback) for (let f of cached.fallback) this.drawTexturedCubeInstances(f.list, f.texture);
                if (cached.count) this.drawTexturedInstanceRange(cached, topTexture, sideTexture, atlas);
                return;
            }
            let input = objects;
            let fallbackDraws = null;
            if (atlas) {
                let fallback = null;
                let layers = this.atlasLayers || (this.atlasLayers = []);
                let kept = this.atlasObjects || (this.atlasObjects = []);
                layers.length = kept.length = 0;
                for (let object of objects) {
                    let layer = atlas.layerFor(object.topTextureCanvas);
                    if (layer >= 0) { kept.push(object); layers.push(layer); }
                    else (fallback || (fallback = [])).push(object);
                }
                if (fallback) {
                    let byKey = new Map();
                    for (let object of fallback) {
                        let list = byKey.get(object.topTextureKey);
                        if (!list) byKey.set(object.topTextureKey, list = []);
                        list.push(object);
                    }
                    fallbackDraws = [];
                    for (let list of byKey.values()) {
                        let texture = this.getTopTexture(list[0].topTextureKey, list[0].topTextureCanvas);
                        fallbackDraws.push({ list, texture });
                        this.drawTexturedCubeInstances(list, texture);
                    }
                }
                if (!kept.length) {
                    input._arenaFrame = this.arenaStamp; input._arenaTotal = input.length;
                    input._arenaDraw = { fallback: fallbackDraws, count: 0 };
                    return;
                }
                objects = kept;
            }
            let kind = this.getFigureMeshKey(objects[0]);
            let mesh = kind ? this.getFigureMesh(kind) : this.getPrimitiveMesh(objects[0]);
            let uniforms = kind ? this.figureUniforms : this.texturedCubeUniforms;
            // Front status displays sample the sprite atlas even when the
            // back panels of this batch do not.
            let statusAtlas = kind ? atlas || this.getFlatAtlas() : null;
            let first = this.allocInstances(objects.length);
            let data = this.cubeInstanceArray;
            for (let index = 0; index < objects.length; index++) {
                let object = objects[index];
                let base = (first + index) * INSTANCE_STRIDE;
                writeObjectMatrix(data, base, object);
                let color = objectRgb(object);
                data[base + 16] = color[0];
                data[base + 17] = color[1];
                data[base + 18] = color[2];
                data[base + 19] = Math.max(0.05, Math.min(1, Number(object.alpha) || 1));
                if (kind) {
                    data[base + 15] = object.pickSource?._r3dDetailBlend ?? 1;
                    data[base + 20] = object.moveAmount || 0;
                    data[base + 21] = object.walkPhase || 0;
                } else {
                    data[base + 20] = object.renderShape === 'cylinder' ? 1 : 0;
                    data[base + 21] = (Number(object.sideTextureAngle) || 0) - (object.renderShape === 'cylinder' ? (Number(object.rotationY) || 0) : 0);
                }
                let sideColor = objectSideRgb(object);
                data[base + 22] = sideColor[0];
                data[base + 23] = sideColor[1];
                data[base + 24] = sideColor[2];
                data[base + 25] = this.getPackedObjectLight(object);
                data[base + 26] = atlas ? this.atlasLayers[index] : 0;
                data[base + 27] = statusAtlas && object.statusTextureCanvas ? statusAtlas.layerFor(object.statusTextureCanvas) : -1;
            }
            this.uploadInstances(first, objects.length);
            let draw = { first, count: objects.length, sample: objects[0], kind, mesh, statusAtlas, fallback: fallbackDraws, buffer: this.cubeInstanceBuffer };
            input._arenaFrame = this.arenaStamp; input._arenaTotal = input.length; input._arenaDraw = draw;
            this.drawTexturedInstanceRange(draw, topTexture, sideTexture, atlas);
        }

        // Draws a textured batch already written to the instance arena.
        drawTexturedInstanceRange(draw, topTexture, sideTexture, atlas) {
            let gl = this.gl;
            let { kind, mesh, statusAtlas } = draw;
            let objects = [draw.sample];
            // (A middle-model group of unit slots: its records made on the GPU
            // from the frame's columns, ensureFigureSlotProgram.)
            const slotGroup = kind && draw.slotGroup ? draw.slotGroup : null, structGroup = kind && draw.structGroup ? draw.structGroup : null;
            let uniforms = structGroup ? this.figureStructUniforms : slotGroup ? this.figureSlotUniforms : kind ? this.figureUniforms : this.texturedCubeUniforms;
            // Resolve model fades through MSAA coverage instead of crawling
            // screen-space noise. The full sprite remains underneath the model.
            // The depth-only shadow target is single-sampled.
            const coverageFade = false;
            gl.useProgram(structGroup ? this.figureStructProgram : slotGroup ? this.figureSlotProgram : kind ? this.figureProgram : this.texturedCubeProgram);
            if (slotGroup) this._cmSlotUniforms(slotGroup, uniforms);
            if (structGroup) this._cmStructUniforms(structGroup, uniforms);
            if (kind) {
                gl.uniform1f(uniforms.coverageFade, coverageFade ? 1 : 0);
                gl.uniform1f(uniforms.isFlying, kind.startsWith('bird') ? 1 : 0);
                gl.uniform1f(uniforms.rig, mesh.rig);
                gl.uniform1f(uniforms.time, this.animationTime || 0);
                gl.uniform1f(uniforms.animationMode, Number(objects[0].animationMode) || 0);
                gl.uniform1f(uniforms.inkScale, 1);
                let key = objects[0].modelKey || '';
                gl.uniform1f(uniforms.isUnit, key.startsWith('unit_') ? 1 : 0);
                gl.uniform1f(uniforms.followWalkSurface, this.walkSurfaceTexture && key.startsWith('unit_')
                    && !objects[0].isFlying && !(mesh.rig >= 4 && mesh.rig <= 6) ? 1 : 0);
                gl.activeTexture(gl.TEXTURE3);
                gl.bindTexture(gl.TEXTURE_2D, this.walkSurfaceTexture || null);
                gl.uniform1i(uniforms.walkSurface, 3);
                gl.uniform4fv(uniforms.walkSurfaceBounds, this.walkSurfaceBounds || [0, 0, 1, 1]);
            }
            gl.bindVertexArray(mesh.vao);
            if (slotGroup || structGroup) {
                // (Location 3 is the instance's slot here, m0 for records:
                // their next draw points every attribute again.)
                gl.bindBuffer(gl.ARRAY_BUFFER, draw.buffer);
                gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 4, draw.first * 4);
                mesh.instanceBase = -1; mesh.instanceBuffer = null;
            } else this.setInstanceBase(mesh, draw.first, draw.buffer || this.cubeInstanceBuffer);
            if (kind) {
                gl.uniform1f(uniforms.layerAlpha, draw.buffer ? this.layerAlpha : 1);
                gl.uniform1f(uniforms.flyTime, this.layerFlyTime || 0);
            }
            uniformFvCached(gl, uniforms, '_cViewProjection', uniforms.viewProjection, this.tmpViewProjection, 16);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, topTexture);
            gl.uniform1i(uniforms.topTexture, 0);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, sideTexture);
            gl.uniform1i(uniforms.sideTexture, 1);
            gl.uniform1f(uniforms.hasSideTexture, sideTexture ? 1 : 0);
            // (2.5D / 3.5D: owner colours, but never on neutral mines.)
            gl.uniform1f(uniforms.teamOnly, this.teamColorsOnly && !String(objects[0] && objects[0].modelKey || '').includes('mine') ? 1 : 0);
            if (kind) {
                // The array sampler keeps its own unit even when unused.
                gl.activeTexture(gl.TEXTURE2);
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, statusAtlas ? statusAtlas.texture : null);
                gl.uniform1i(uniforms.atlas, 2);
                gl.uniform1f(uniforms.useAtlas, atlas ? 1 : 0);
                gl.activeTexture(gl.TEXTURE0);
            }
            if (coverageFade) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            if (structGroup && draw.ranges) {
                // (Runs of the group's slots: first, count pairs.)
                gl.bindBuffer(gl.ARRAY_BUFFER, draw.buffer);
                for (let i = 0; i < draw.rangeCount; i++) {
                    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 4, draw.ranges[2 * i] * 4);
                    gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0, draw.ranges[2 * i + 1]);
                }
            } else gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0, draw.count);
            if (coverageFade) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        }

        ensureFxResources() {
            if (this.fxProgram) return;
            let gl = this.gl;
            this.fxProgram = createProgram(gl, FX_VERTEX_GLSL, fxFragmentGlsl());
            this.fxUniforms = {
                viewProjection: gl.getUniformLocation(this.fxProgram, 'uViewProjection'),
                flat: gl.getUniformLocation(this.fxProgram, 'uFlat')
            };
            this.fxBuffer = gl.createBuffer();
            this.fxBufferBytes = 0;
            let planeData = createPlaneData();
            let sources = [createCenteredCubeData(), createOrbData(), createSpikeData(), planeData];
            this.fxMeshes = sources.map(data => {
                let mesh = createMesh(gl, data.positions, data.normals, data.indices, null);
                gl.bindVertexArray(mesh.vao);
                gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuffer);
                for (let row = 0; row < 4; row++) {
                    gl.enableVertexAttribArray(3 + row);
                    gl.vertexAttribDivisor(3 + row, 1);
                }
                return mesh;
            });
            gl.bindVertexArray(null);
        }

        // One upload of every mesh's instances, then one draw per mesh.
        drawFx(batch, flat) {
            if (!batch) return;
            if (batch.far) this.drawFxFar(batch.far, flat);
            if (batch.near && batch.near.n > 0) this.drawFxNear(batch.near, flat);
            if (batch.total <= 0) return;
            this.ensureFxResources();
            let gl = this.gl;
            let bytes = batch.total * FX_STRIDE * 4;
            gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuffer);
            if (this.fxBufferBytes < bytes) {
                this.fxBufferBytes = Math.max(64 * 1024, bytes * 2);
                gl.bufferData(gl.ARRAY_BUFFER, this.fxBufferBytes, gl.DYNAMIC_DRAW);
            }
            let offsets = this.fxOffsets || (this.fxOffsets = new Int32Array(FX_MESH_COUNT));
            let offset = 0;
            for (let mesh = 0; mesh < FX_MESH_COUNT; mesh++) {
                let count = batch.count[mesh];
                offsets[mesh] = offset;
                if (count > 0) gl.bufferSubData(gl.ARRAY_BUFFER, offset, batch.data[mesh], 0, count * FX_STRIDE);
                offset += count * FX_STRIDE * 4;
            }
            gl.useProgram(this.fxProgram);
            gl.uniformMatrix4fv(this.fxUniforms.viewProjection, false, this.tmpViewProjection);
            gl.uniform1f(this.fxUniforms.flat, flat ? 1 : 0);
            if (flat) gl.disable(gl.DEPTH_TEST);
            else gl.enable(gl.DEPTH_TEST);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            // Decals first: ground marks sit under shots and debris.
            for (let mesh of [FX_MESH_DECAL, FX_MESH_BOX, FX_MESH_SPIKE, FX_MESH_ORB]) {
                let count = batch.count[mesh];
                if (count <= 0) continue;
                let fxMesh = this.fxMeshes[mesh];
                gl.bindVertexArray(fxMesh.vao);
                // No base instance in WebGL2: point the attributes at this mesh's run.
                for (let row = 0; row < 4; row++) gl.vertexAttribPointer(3 + row, 4, gl.FLOAT, false, FX_STRIDE * 4, offsets[mesh] + row * 16);
                gl.drawElementsInstanced(gl.TRIANGLES, fxMesh.indexCount, gl.UNSIGNED_INT, 0, count);
            }
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            gl.enable(gl.DEPTH_TEST);
            gl.bindVertexArray(null);
        }

        // Recorded effects far away (effects3d.js FX_FAR): the record ring copied
        // to a buffer as it is written (the records since the last frame; the
        // whole ring after a clear or when more were written than it holds),
        // each record drawn by its age: up to 8 dots (a volley's 4 shots: muzzle
        // flash, then the shot's flight or its hit) and a beam's line. Records
        // at FX_FAR.ppt pixels a tile or more at their target are the page's
        // (_pushCombatRecordFx), as are the near ends of a tilted view.
        drawFxFar(F, flat) {
            const gl = this.gl, T = typeof FX_FAR !== 'undefined' ? FX_FAR : null;
            if (!T || !F.data || !F.cap) return;
            let R = this.fxFar;
            if (!R) {
                // (The beams' box: the effects' cube mesh, its triangles unrolled.)
                const cube = createCenteredCubeData(), bp = [], bn = [];
                for (const i of cube.indices) { bp.push(`vec3(${cube.positions[i * 3]}, ${cube.positions[i * 3 + 1]}, ${cube.positions[i * 3 + 2]})`); bn.push(`vec3(${cube.normals[i * 3]}, ${cube.normals[i * 3 + 1]}, ${cube.normals[i * 3 + 2]})`); }
                const box = `const vec3 BOX_P[${bp.length}] = vec3[${bp.length}](${bp.join(', ')}); const vec3 BOX_N[${bn.length}] = vec3[${bn.length}](${bn.join(', ')});`;
                const P = createProgram(gl, FX_FAR_VERTEX_GLSL.replace('/*BOX*/', box), FX_FAR_FRAGMENT_GLSL);
                R = this.fxFar = { program: P, rec: createTexture(gl), vao: gl.createVertexArray(), cap: 0, serial: 0, clears: -1, stage: null, u: {},
                    visTex: createTexture(gl), visW: 0, visH: 0, visSource: null, visVersion: -1, visData: null, empty: createTexture(gl) };
                for (const n of ['VP', 'Flat', 'Now', 'Ts', 'Rest', 'Ppt', 'Full', 'Volleys', 'Tile', 'P5', 'TargetH', 'Half', 'ProjScale', 'Eye', 'Fwd', 'Vis', 'Bounds', 'Beam',
                    'KindColor', 'ShotColor', 'ElemMain', 'ElemGlow', 'Dur', 'FarPpt', 'MinPx', 'BossDust', 'BeamHit', 'Volley', 'Rec']) R.u[n] = gl.getUniformLocation(P, 'u' + n);
                gl.bindTexture(gl.TEXTURE_2D, R.empty);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([1]));
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                // (The tables, once: constants.)
                gl.useProgram(P);
                const rgb = c => T.rgb(c), flatten = list => { const a = new Float32Array(list.length * 3); list.forEach((c, i) => a.set(rgb(c), i * 3)); return a; };
                const kc = [], sc = [], em = [], eg = [], du = [];
                for (let k = 0; k < 13; k++) kc.push(T.kindColor[k] || T.shotDefault);
                for (let s = 0; s < 16; s++) sc.push(T.shotColor[s] || T.shotDefault);
                for (let e = 0; e < 5; e++) { const el = T.element[e] || T.element[1]; em.push(el.main); eg.push(el.glow); }
                for (let k = 0; k < 13; k++) du.push(T.duration[k] || 8);
                gl.uniform3fv(R.u.KindColor, flatten(kc)); gl.uniform3fv(R.u.ShotColor, flatten(sc)); gl.uniform3fv(R.u.ElemMain, flatten(em)); gl.uniform3fv(R.u.ElemGlow, flatten(eg));
                gl.uniform1fv(R.u.Dur, new Float32Array(du)); gl.uniform1f(R.u.FarPpt, T.ppt); gl.uniform1f(R.u.MinPx, T.minPx);
                gl.uniform3fv(R.u.BossDust, rgb(T.bossDust)); gl.uniform3fv(R.u.BeamHit, rgb(T.beamHit));
                gl.uniform4f(R.u.Volley, T.volleyGap, T.volleyMax, T.projSpeed, T.impactTicks);
            }
            // The records written since the last upload (kind, x0, y0, x1, y1, start, style, the volley's shots): texels
            // 2q and 2q + 1 of rows 2048 texels wide.
            const cap = F.cap, TW = 2048;
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, R.rec);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
            // Effect records store coordinates, not premultiplied pixel colors.
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            if (R.cap !== cap) {
                R.cap = cap; R.stage = new Float32Array(cap * 8); R.clears = -1;
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TW, Math.ceil(cap * 2 / TW), 0, gl.RGBA, gl.FLOAT, null);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            }
            const written = (F.serial - R.serial) | 0, whole = R.clears !== F.clears || written < 0 || written >= cap;
            if (whole || written > 0) {
                const D = F.data, I = F.ids, st = R.stage;
                const pack = (a, b) => {
                    for (let q = a; q < b; q++) {
                        const o = q * 8;
                        for (let k = 0; k < 7; k++) st[o + k] = D[o + k];
                        const v = I ? I[q * 2] : 0;
                        st[o + 7] = v < 0 ? -v : 0;
                    }
                    // (Texels [2a, 2b): a partial first row, whole rows, a partial last row.)
                    const t0 = 2 * a, t1 = 2 * b, r0 = Math.floor(t0 / TW), r1 = Math.floor((t1 - 1) / TW);
                    const row = (r, x0, x1) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, r, x1 - x0, 1, gl.RGBA, gl.FLOAT, st, (r * TW + x0) * 4);
                    if (r0 === r1) { row(r0, t0 - r0 * TW, t1 - r0 * TW); return; }
                    row(r0, t0 - r0 * TW, TW);
                    if (r1 - r0 > 1) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0 + 1, TW, r1 - r0 - 1, gl.RGBA, gl.FLOAT, st, (r0 + 1) * TW * 4);
                    row(r1, 0, t1 - r1 * TW);
                };
                if (whole) pack(0, cap);
                else {
                    const start = ((F.head - written) % cap + cap) % cap;
                    if (start < F.head) pack(start, F.head);
                    else { pack(start, cap); if (F.head > 0) pack(0, F.head); }
                }
                R.serial = F.serial; R.clears = F.clears;
            }
            // Lit tiles: the column glyphs' texture when it holds the same grid, else this one's own.
            let visTex = R.empty;
            if (!F.full && F.vis) {
                if (this.columnVisibilitySource === F.vis && this.columnVisibilityVersion === F.visVersion && this.columnVisibilityWidth) visTex = this.columnVisibilityTexture;
                else {
                    const h = F.vis.length, w = h && F.vis[0] ? F.vis[0].length : 0;
                    if (w && (R.visSource !== F.vis || R.visVersion !== F.visVersion)) {
                        const flatGrid = F.vis._flat && F.vis._flat.length === w * h ? F.vis._flat : null;
                        let data = flatGrid;
                        if (!data) { if (!R.visData || R.visData.length !== w * h) R.visData = new Float32Array(w * h); data = R.visData; for (let y = 0; y < h; y++) data.set(F.vis[y], y * w); }
                        gl.bindTexture(gl.TEXTURE_2D, R.visTex);
                        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                        if (R.visW !== w || R.visH !== h) {
                            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, data);
                            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                            R.visW = w; R.visH = h;
                        } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, data);
                        R.visSource = F.vis; R.visVersion = F.visVersion;
                    }
                    if (w) visTex = R.visTex;
                }
            }
            const u = R.u, eye = this.lodEye, fwd = this.lodForward, size = this.sceneTargetSize;
            gl.useProgram(R.program);
            gl.uniformMatrix4fv(u.VP, false, this.tmpViewProjection);
            gl.uniform1f(u.Flat, flat ? 1 : 0); gl.uniform1f(u.Now, F.now); gl.uniform1f(u.Ts, F.ts); gl.uniform1f(u.Rest, F.rest);
            gl.uniform1f(u.Ppt, F.ppt); gl.uniform1f(u.Full, F.full ? 1 : 0); gl.uniform1f(u.Volleys, F.volleys ? 1 : 0); gl.uniform1f(u.Tile, F.tile);
            gl.uniform1f(u.P5, this.tmpProjection[5]); gl.uniform1f(u.TargetH, size.height || 1); gl.uniform2f(u.Half, (size.width || 1) * .5, (size.height || 1) * .5);
            gl.uniform1f(u.ProjScale, !flat && eye && this.lodProjectionScale ? this.lodProjectionScale : 0);
            gl.uniform3f(u.Eye, eye ? eye[0] : 0, eye ? eye[1] : 0, eye ? eye[2] : 0); gl.uniform3f(u.Fwd, fwd ? fwd[0] : 0, fwd ? fwd[1] : 0, fwd ? fwd[2] : 1);
            gl.uniform4f(u.Bounds, F.minX, F.minZ, F.maxX, F.maxZ);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.rec); gl.uniform1i(u.Rec, 1);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, visTex); gl.uniform1i(u.Vis, 0);
            if (flat) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.bindVertexArray(R.vao);
            gl.uniform1i(u.Beam, 0);
            gl.drawArrays(gl.POINTS, 0, cap * 8);
            gl.uniform1i(u.Beam, 1);
            gl.drawArrays(gl.TRIANGLES, 0, cap * 36);
            gl.bindVertexArray(null);
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            gl.enable(gl.DEPTH_TEST);
        }

        // Recorded effects up close (effects3d.js _pushCombatRecordFx's near list, N: data, n entries of 8 floats):
        // the entries uploaded (two RGBA32F texels each, rows 2048 wide); the pieces built, 8 an entry, a point each
        // into the instance buffer (transform feedback, the rasterizer off: fxNearVertexGlsl); then one draw of them
        // all (fxNearDrawGlsl), lit and patterned by the effects' fragment shader.
        // The near effects' programs, made once and early (the renderer's first frame, not the first near effect):
        // a feedback program a kind group (FX_NEAR_GROUPS) and the mesh draw. With KHR_parallel_shader_compile their
        // links run beside the page and each is used once COMPLETION_STATUS_KHR says it is done (a group still
        // compiling draws none of its records meanwhile); without it the first use waits for that group's link alone.
        fxNearPrepare() {
            let R = this.fxNear;
            if (R) return R;
            const gl = this.gl, T = typeof FX_FAR !== 'undefined' ? FX_FAR : null;
            if (!T) return null;
            R = this.fxNear = { ext: gl.getExtension('KHR_parallel_shader_compile'), groups: [], draw: null, drawReady: false,
                order: null, counts: new Int32Array(FX_NEAR_GROUPS.length), starts: new Int32Array(FX_NEAR_GROUPS.length) };
            const flatten = list => { const a = new Float32Array(list.length * 3); list.forEach((c, i) => a.set(T.rgb(c), i * 3)); return a; };
            const sc = [], em = [], eg = [], arc = new Float32Array(32);
            for (let s = 0; s < 16; s++) { sc.push(T.shotColor[s] || T.shotDefault); const a = T.arc[s] || T.arc[0]; arc[s * 2] = a[0]; arc[s * 2 + 1] = a[1]; }
            for (let e = 0; e < 5; e++) { const el = T.element[e] || T.element[1]; em.push(el.main); eg.push(el.glow); }
            R.colors = { sc: flatten(sc), em: flatten(em), eg: flatten(eg), arc };
            for (let g = 0; g < FX_NEAR_GROUPS.length; g++) R.groups.push({ program: createProgram(gl, fxNearVertexGlsl(g), FX_NEAR_TF_FRAGMENT_GLSL, ['tA', 'tB', 'tC', 'tD'], true), ready: false, u: null });
            const meshes = [createCenteredCubeData(), createOrbData(), createSpikeData(), createPlaneData()].map(d => {
                const p = [], n = [], f = v => Number(v).toFixed(5);
                for (const i of d.indices) { p.push([f(d.positions[i * 3]), f(d.positions[i * 3 + 1]), f(d.positions[i * 3 + 2])]); n.push([f(d.normals[i * 3]), f(d.normals[i * 3 + 1]), f(d.normals[i * 3 + 2])]); }
                return { p, n };
            });
            R.draw = createProgram(gl, fxNearDrawGlsl(meshes), fxFragmentGlsl(), null, true);
            Object.assign(R, { tex: createTexture(gl), vao: gl.createVertexArray(), drawVao: gl.createVertexArray(), tf: gl.createTransformFeedback(), buf: gl.createBuffer(), bytes: 0, rows: 0, du: {}, verts: Math.max(...meshes.map(m => m.p.length)) });
            // (The instance buffer's rows, as drawFx's.)
            gl.bindVertexArray(R.drawVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, R.buf);
            for (let row = 0; row < 4; row++) { gl.enableVertexAttribArray(3 + row); gl.vertexAttribDivisor(3 + row, 1); gl.vertexAttribPointer(3 + row, 4, gl.FLOAT, false, FX_STRIDE * 4, row * 16); }
            gl.bindVertexArray(null);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            return R;
        }
        // (A deferred program done compiling: always so without the extension, the link then waited for.)
        _fxNearLinked(program) { const R = this.fxNear; return !R.ext || this.gl.getProgramParameter(program, R.ext.COMPLETION_STATUS_KHR); }
        _fxNearGroupReady(g) {
            const R = this.fxNear, G = R.groups[g];
            if (G.ready) return true;
            if (!this._fxNearLinked(G.program)) return false;
            const gl = this.gl, P = linkProgramChecked(gl, G.program), u = G.u = {};
            for (const n of ['Flat', 'Rest', 'Detail', 'ProjScale', 'Cycle', 'Base', 'Eye', 'Fwd', 'ShotColor', 'ElemMain', 'ElemGlow', 'Arc', 'Ent']) u[n] = gl.getUniformLocation(P, 'u' + n);
            gl.useProgram(P);
            gl.uniform3fv(u.ShotColor, R.colors.sc); gl.uniform3fv(u.ElemMain, R.colors.em); gl.uniform3fv(u.ElemGlow, R.colors.eg); gl.uniform2fv(u.Arc, R.colors.arc);
            return G.ready = true;
        }
        drawFxNear(N, flat) {
            const gl = this.gl;
            const R = this.fxNearPrepare();
            if (!R) return;
            if (!R.drawReady) {
                if (!this._fxNearLinked(R.draw)) return;
                linkProgramChecked(gl, R.draw);
                for (const n of ['ViewProjection', 'Flat']) R.du[n] = gl.getUniformLocation(R.draw, 'u' + n);
                R.drawReady = true;
            }
            // The entries by kind group (a counting sort; groups still compiling left out): each group's feedback
            // draw writes its range of the pieces.
            const G = FX_NEAR_GROUPS.length, cnt = R.counts, st = R.starts, D = N.data, n0 = N.n;
            cnt.fill(0);
            for (let i = 0; i < n0; i++) { const g = FX_NEAR_KIND_GROUP[D[i * 8 + 4] & 15]; if (g >= 0) cnt[g]++; }
            let n = 0;
            for (let g = 0; g < G; g++) { if (cnt[g] && !this._fxNearGroupReady(g)) cnt[g] = 0; st[g] = n; n += cnt[g]; }
            if (!n) return;
            if (!R.order || R.order.length < D.length) R.order = new Float32Array(D.length);
            const O = R.order;
            for (let i = 0; i < n0; i++) {
                const g = FX_NEAR_KIND_GROUP[D[i * 8 + 4] & 15];
                if (g < 0 || !cnt[g]) continue;
                const o = st[g]++ * 8, s = i * 8;
                O[o] = D[s]; O[o + 1] = D[s + 1]; O[o + 2] = D[s + 2]; O[o + 3] = D[s + 3]; O[o + 4] = D[s + 4]; O[o + 5] = D[s + 5]; O[o + 6] = D[s + 6]; O[o + 7] = D[s + 7];
            }
            for (let g = 0; g < G; g++) st[g] -= cnt[g];
            const TW = 2048, texels = n * 2, rows = Math.ceil(texels / TW);
            let pieces = 0;
            for (let g = 0; g < G; g++) pieces += cnt[g] * FX_GROUP_PIECES[g];
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, R.tex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
            // Effect records store coordinates, not premultiplied pixel colors.
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            if (R.rows < N.rows) {
                // (Its size from the list's, the most the ring can give: made once.)
                R.rows = N.rows;
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TW, R.rows, 0, gl.RGBA, gl.FLOAT, null);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            }
            if (rows > 1) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TW, rows - 1, gl.RGBA, gl.FLOAT, O, 0);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, rows - 1, texels - (rows - 1) * TW, 1, gl.RGBA, gl.FLOAT, O, (rows - 1) * TW * 4);
            // (The instance buffer: grown by doubling to the most pieces seen, never shrunk.)
            const need = pieces * FX_STRIDE * 4;
            if (R.bytes < need) {
                R.bytes = Math.max(64 * 1024, need * 2);
                gl.bindBuffer(gl.ARRAY_BUFFER, R.buf);
                gl.bufferData(gl.ARRAY_BUFFER, R.bytes, gl.DYNAMIC_COPY);
                gl.bindBuffer(gl.ARRAY_BUFFER, null);
            }
            // Pass 1: the pieces, a feedback draw a group into its range.
            const eye = this.lodEye, fwd = this.lodForward, ps = !flat && N.perspective && eye && this.lodProjectionScale ? this.lodProjectionScale : 0;
            gl.bindVertexArray(R.vao);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, R.tf);
            gl.enable(gl.RASTERIZER_DISCARD);
            let pieceStart = 0;
            for (let g = 0; g < G; g++) {
                if (!cnt[g]) continue;
                const u = R.groups[g].u;
                gl.useProgram(R.groups[g].program);
                gl.uniform1f(u.Flat, flat ? 1 : 0); gl.uniform1f(u.Rest, N.rest); gl.uniform1f(u.Detail, N.detail ? 1 : 0);
                gl.uniform1f(u.ProjScale, ps);
                gl.uniform3f(u.Eye, eye ? eye[0] : 0, eye ? eye[1] : 0, eye ? eye[2] : 0); gl.uniform3f(u.Fwd, fwd ? fwd[0] : 0, fwd ? fwd[1] : 0, fwd ? fwd[2] : 1);
                gl.uniform1i(u.Cycle, N.cycle & 3); gl.uniform1i(u.Ent, 1); gl.uniform1i(u.Base, st[g]);
                const count = cnt[g] * FX_GROUP_PIECES[g];
                gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, R.buf, pieceStart * FX_STRIDE * 4, count * FX_STRIDE * 4);
                gl.beginTransformFeedback(gl.POINTS);
                gl.drawArrays(gl.POINTS, 0, count);
                pieceStart += count;
                gl.endTransformFeedback();
            }
            gl.disable(gl.RASTERIZER_DISCARD);
            gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
            gl.activeTexture(gl.TEXTURE0);
            // Pass 2: the meshes.
            gl.useProgram(R.draw);
            gl.uniformMatrix4fv(R.du.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(R.du.Flat, flat ? 1 : 0);
            if (flat) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.bindVertexArray(R.drawVao);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, R.verts, pieces);
            gl.bindVertexArray(null);
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            gl.enable(gl.DEPTH_TEST);
        }

        // Scene objects (3D-style) for the flat view: converted into a batch.
        drawFlatSprites(objects) {
            const batch = this.flatObjectBatch || (this.flatObjectBatch = new FlatSpriteBatch());
            batch.reset();
            for (let i = 0; i < objects.length; i++) batch.pushObject(objects[i]);
            this.drawFlatBatch(batch);
        }

        getFlatAtlas() {
            return this.flatAtlas || (this.flatAtlas = new FlatSpriteAtlas(this.gl));
        }

        // One upload of the whole instance buffer, then one draw per run.
        // Panels, tiles and untextured sprites share a run through the
        // texture array; only other textures split runs. Runs keep painter
        // order: sprites are never sorted. Its units (unitsFrom) are left to
        // drawFlatUnits where `splitUnits`: over the buildings' labels.
        drawFlatBatch(batch, splitUnits = false) {
            const gl = this.gl;
            const count = batch.count;
            if (!this.flatProgram) {
                this.flatProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    layout(location=0) in vec4 rect;
                    layout(location=1) in vec4 tint;
                    layout(location=2) in float angle;
                    layout(location=3) in float layer;
                    uniform mat4 viewProjection;
                    out vec2 uv;
                    out vec4 color;
                    flat out float spriteLayer;
                    void main() {
                        vec2 p = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2));
                        uv = vec2(p.x, 1. - p.y);
                        vec2 d = (p - .5) * rect.zw;
                        float c = cos(angle), s = sin(angle);
                        vec2 world = rect.xy + vec2(c*d.x-s*d.y,s*d.x+c*d.y);
                        gl_Position = viewProjection * vec4(world.x, .1, world.y, 1.);
                        color = tint;
                        spriteLayer = layer;
                    }`, `#version 300 es
                    precision highp float;
                    precision highp sampler2DArray;
                    uniform sampler2D sprite;
                    uniform sampler2DArray atlas;
                    uniform float teamOnly;
                    in vec2 uv;
                    in vec4 color;
                    flat in float spriteLayer;
                    layout(location=0) out vec4 outColor;
                    void main() {
                        // Sampled unconditionally: mip selection needs
                        // derivatives from uniform control flow.
                        vec4 layered = texture(atlas, vec3(uv, max(spriteLayer, 0.)));
                        vec4 single = texture(sprite, uv);
                        vec4 texel = spriteLayer >= 0. ? layered : spriteLayer > -1.5 ? single : vec4(1.);
                        texel.rgb /= max(texel.a, .001); // (premultiplied textures; blended as straight alpha)
                        // 2.5D: the tint is its owner's colour (FlatSpriteBatch),
                        // over the sprite's shape and shading.
                        // (A negative alpha marks a sprite that keeps its own
                        // colours, e.g. neutral mines: a light value, not an owner tint.)
                        float alpha = abs(color.a);
                        outColor = teamOnly > .5 && color.a >= 0. ? vec4(color.rgb * (.62 + .38 * dot(texel.rgb, vec3(.3,.59,.11))), texel.a * alpha) : texel * vec4(color.rgb, alpha);
                    }`);
                this.flatVao = gl.createVertexArray();
                this.flatBuffer = gl.createBuffer();
                this.flatBufferBytes = 0;
                this.flatUniforms = {
                    matrix: gl.getUniformLocation(this.flatProgram, 'viewProjection'),
                    sprite: gl.getUniformLocation(this.flatProgram, 'sprite'),
                    atlas: gl.getUniformLocation(this.flatProgram, 'atlas'),
                    teamOnly: gl.getUniformLocation(this.flatProgram, 'teamOnly')
                };
                gl.bindVertexArray(this.flatVao);
                gl.bindBuffer(gl.ARRAY_BUFFER, this.flatBuffer);
                for (let location = 0; location < 4; location++) {
                    gl.enableVertexAttribArray(location);
                    gl.vertexAttribDivisor(location, 1);
                }
            }
            this.flatUnits = null;
            if (!count) return;
            const data = batch.data, textures = batch.textures;
            const atlas = this.getFlatAtlas();
            atlas.beginFrame(this.textureFrame);
            for (let i = 0, o = FLAT_LAYER; i < count; i++, o += FLAT_STRIDE) {
                const texture = textures[i];
                data[o] = texture ? atlas.layerFor(texture) : FLAT_UNTEXTURED;
            }
            atlas.endFrame();
            this.flatData = data;
            gl.useProgram(this.flatProgram);
            gl.bindVertexArray(this.flatVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.flatBuffer);
            const bytes = count * FLAT_STRIDE * 4;
            if (this.flatBufferBytes < bytes) {
                this.flatBufferBytes = Math.max(64 * 1024, bytes * 2);
                gl.bufferData(gl.ARRAY_BUFFER, this.flatBufferBytes, gl.DYNAMIC_DRAW);
            }
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLAT_STRIDE);
            const split = splitUnits && batch.unitsFrom >= 0 && batch.unitsFrom < count ? batch.unitsFrom : count;
            if (split < count) this.flatUnits = { batch, from: split };
            this.drawFlatRuns(batch, 0, split);
        }
        // The units of this frame's batch (uploaded by drawFlatBatch), once.
        drawFlatUnits() {
            const U = this.flatUnits;
            if (!U) return false;
            this.flatUnits = null;
            this.drawFlatRuns(U.batch, U.from, U.batch.count);
            return true;
        }
        drawFlatRuns(batch, from, to) {
            if (from >= to) return;
            const gl = this.gl, data = batch.data, textures = batch.textures, atlas = this.getFlatAtlas();
            gl.useProgram(this.flatProgram);
            gl.bindVertexArray(this.flatVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.flatBuffer);
            gl.uniformMatrix4fv(this.flatUniforms.matrix, false, this.tmpViewProjection);
            gl.uniform1i(this.flatUniforms.sprite, 0);
            gl.uniform1i(this.flatUniforms.atlas, 1);
            gl.uniform1f(this.flatUniforms.teamOnly, this.teamColorsOnly ? 1 : 0);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas.texture);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            for (let start = from; start < to;) {
                let end = start + 1;
                let texture = null;
                if (data[start * FLAT_STRIDE + FLAT_LAYER] === FLAT_SINGLE) {
                    texture = textures[start];
                    while (end < to && data[end * FLAT_STRIDE + FLAT_LAYER] === FLAT_SINGLE && textures[end] === texture) end++;
                    gl.bindTexture(gl.TEXTURE_2D, this.getTopTexture(flatTextureKey(texture), texture));
                } else {
                    while (end < to && data[end * FLAT_STRIDE + FLAT_LAYER] !== FLAT_SINGLE) end++;
                }
                // No base instance in WebGL2: offset the attributes instead.
                const base = start * FLAT_STRIDE * 4;
                gl.vertexAttribPointer(0, 4, gl.FLOAT, false, FLAT_STRIDE * 4, base);
                gl.vertexAttribPointer(1, 4, gl.FLOAT, false, FLAT_STRIDE * 4, base + 16);
                gl.vertexAttribPointer(2, 1, gl.FLOAT, false, FLAT_STRIDE * 4, base + 32);
                gl.vertexAttribPointer(3, 1, gl.FLOAT, false, FLAT_STRIDE * 4, base + 36);
                gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, end - start);
                start = end;
            }
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
            gl.activeTexture(gl.TEXTURE0);
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            gl.enable(gl.DEPTH_TEST);
        }

        visitScaleCandidates(candidates, visit, spritesOnly = false) {
            // Clicks pass a source-to-candidate Map; boxes pass a Set or array.
            // Get a fresh iterator for each layer so later layers see all sources.
            const sources = () => candidates && typeof candidates.get === 'function' ? candidates.keys() : candidates;
            if (this.columnLayers) {
                const C = this.columnLayers;
                for (const source of sources() || (C.unitSources||[]).concat(C.structureSources||[])) {
                    if (!source || source.dead || source.energy <= 0 || source._historyGhost) continue;
                    const structure = source._structView || C.structures?.sourceIndex?.has(source);
                    const F = structure ? C.structures : C.units, s = structure && F?.sourceIndex ? F.sourceIndex.get(source) : source._s;
                    if (!F || !(s >= 0)) continue;
                    if (spritesOnly && (structure ? C.detailMaskS : C.detailMask)?.[s] === 255) continue;
                    const moving = !structure;
                    if (moving && (F.flags[s] & 1024)) continue;
                    const x = F.x[s] / C.tile, z = F.y[s] / C.tile;
                    if (!C.fullVisibility && !(C.visibility[Math.floor(z)] && C.visibility[Math.floor(z)][Math.floor(x)] > 0)) continue;
                    visit(source, moving ? (F.px[s] + (F.x[s] - F.px[s]) * C.alpha) / C.tile : x,
                        moving ? (F.py[s] + (F.y[s] - F.py[s]) * C.alpha) / C.tile : z,
                        moving ? Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/C.tile)) : .94, .02);
                }
                return;
            }
            for (const layer of this.scaleLayers || []) {
                if (!layer.sourceIndex) layer.sourceIndex = new Map(layer.sources.map((source, i) => [source, i]));
                const d = layer.data, a = layer.alpha;
                for (const source of sources() || layer.sources) {
                    const i = layer.sourceIndex.get(source);
                    if (i === undefined || source.dead || source.energy <= 0 || source._historyGhost) continue;
                    const o = i * 12;
                    visit(source, d[o + 2] + (d[o] - d[o + 2]) * a, d[o + 3] + (d[o + 1] - d[o + 3]) * a,
                        d[o + 4], this.lodPixelsPerWorld < 4 ? .015 : d[o + 5] * .5);
                }
            }
        }

        pickScaleSource(x, y, candidates, spritesOnly = false) {
            let best = null, distance = Infinity;
            this.visitScaleCandidates(candidates, (source, wx, wz, size, height) => {
                const p = this.projectWorldToScreen(wx, height, wz);
                if (!p) return;
                const radius = Math.max(2, this.pixelsPerWorldAt(wx, height, wz) * size * .7);
                const d = (p.x - x) ** 2 + (p.y - y) ** 2;
                if (d <= radius * radius && d < distance) { distance = d; best = source; }
            }, spritesOnly);
            return best;
        }

        // Consume the worker's SoA columns directly, without copying or sorting
        // records. Opaque cutouts let depth testing order the 3D sprite surfaces.
        // Pixels per world unit of size for the column glyphs (their size
        // rule, shared with the detail split: renderer.js _unitDetailSplit).
        getColumnAtlas() {
            const catalog = typeof getColumnLodCatalog === 'function' ? getColumnLodCatalog() : null;
            // A later spawn can introduce a new string code, but all of its
            // images already exist. Rendering may update only this lookup.
            if(catalog && this.columnAtlas && this.columnAtlas.catalog!==catalog && this.columnAtlas.catalog.styles===catalog.styles) {
                const gl=this.gl,A=this.columnAtlas;A.catalog=catalog;
                A._cmStyles=null;A._cmSlotStyles=null;
                gl.bindTexture(gl.TEXTURE_2D,A.lookup);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,catalog.width,catalog.lookup.length/(4*catalog.width),0,gl.RGBA,gl.FLOAT,catalog.lookup);
            }
            return this.columnAtlas;
        }

        prepareColumnAtlas() {
            this.getColumnAtlas();
            const catalog = typeof getColumnLodCatalog === 'function' ? getColumnLodCatalog() : null;
            if (!catalog) return this.columnAtlas;
            const palette=Defence3Renderer3D.columnPalette(
                typeof get3DRenderOwnerColor==='function'?get3DRenderOwnerColor:()=> '#c8ced8',
                typeof activeTeamIds!=='undefined'?activeTeamIds:[0,1]);
            if (this.columnAtlas?.catalog === catalog && this.columnAtlas.palette.key===palette.key
                && !this.columnAtlas.failed && (this.columnAtlas.complete || this.columnAtlas.prepare)) return this.columnAtlas;
            const gl=this.gl,stride=catalog.stride,views=stride-1,animationViews=views;
            const grid=Math.ceil(Math.sqrt(catalog.styles.length*stride+1)),old=this.columnAtlas;
            const reuse=old?.complete && old.catalog.styles===catalog.styles;
            old?.stopWorkers?.();
            // (Replaced, not failed: a preload of it ends quietly, the new one
            // is prepared by whoever needs it. The menu's own preload, its
            // settings changed meanwhile, logged it as an error.)
            if(old){old.prepare=null;if(!old.complete)old.superseded=true;}
            const A=this.columnAtlas={catalog,palette,grid,panels:reuse?old.panels:[],ownerPanels:reuse?new Map(old.ownerPanels):new Map(),sources:[],
                metaData:new Float32Array(grid*grid*4),next:0,revision:(old?.revision||0)+1,reusedLayers:new Set()};
            // A pool of bake workers, each a type's views (one colour, one pose) at a time, the requests of a
            // layer sent ahead to every idle one (A.baked: results by group, A.baking: groups in flight). One
            // worker, a request at a time, took ~32 s for the menu's three colours (1375 requests, Edge 2026-12-04).
            A.workers=null;A.baked=new Map();A.baking=new Set();
            A.stopWorkers=()=>{for(const W of A.workers||[])W.terminate();A.workers=null;A.baked.clear();A.baking.clear();};
            if(COLUMN_BAKE_WORKER_URL && typeof Worker==='function' && typeof createImageBitmap==='function') {
                const pool=A.workers=[],fail=()=>{if(A.workers===pool){A.stopWorkers();A.workerFailed=true;}};
                const count=typeof window!=='undefined'&&window.__columnBakeWorkers>0?window.__columnBakeWorkers:COLUMN_BAKE_WORKERS;
                try {
                    for(let w=0;w<count;w++) {
                        const W=new Worker(COLUMN_BAKE_WORKER_URL);
                        W.onmessage=event=>{
                            if(A.workers!==pool)return;
                            W.busy=false;A.gpuBaked=event.data.gpuBaked;
                            A.baking.delete(W.job);A.baked.set(W.job,event.data.images);
                        };
                        W.onerror=fail;
                        pool.push(W);
                    }
                } catch (_) {fail();}
            }
            A.cell=32;A.levels=6;A.animationBatches=[];A.animationBases=[];
            for(let i=0;i<catalog.styles.length;i++) {
                const style=catalog.styles[i];
                if(style.snake||!style.unit&&!style.modelKey.startsWith('tower_cloud'))continue;
                A.animationBases[i]=A.animationBatches.length*animationViews;
                for(const mode of (style.unit?[0,7]:[0]))for(let frame=0;frame<8;frame++)
                    A.animationBatches.push({style:i,mode,phase:frame*Math.PI/4,time:frame*Math.PI/4/.6});
            }
            const ag=Math.max(1,Math.ceil(Math.sqrt(A.animationBatches.length*animationViews)));
            A.animation={grid:ag,cell:32,levels:6,metaData:new Float32Array(ag*ag*4)};
            A.jobsPerLayer=catalog.styles.length*stride+A.animationBatches.length*animationViews;
            A.jobs=A.jobsPerLayer*palette.colors.length;
            const cells=catalog.styles.map(style=>Defence3Renderer3D.columnSnapshotSize(style));
            const staticCells=new Array(catalog.styles.length*stride+1).fill(32);
            for(let i=0;i<cells.length;i++)for(let v=0;v<views;v++)staticCells[i*stride+2+v]=cells[i];
            const animationCells=A.animationBatches.flatMap(batch=>Array(animationViews).fill(cells[batch.style]));
            Object.assign(A,Defence3Renderer3D.packColumnSnapshots(staticCells));
            Object.assign(A.animation,Defence3Renderer3D.packColumnSnapshots(animationCells));
            gl.activeTexture(gl.TEXTURE0);
            for(const target of [A,A.animation]) {
                target.color=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,target.color);
                // Final framebuffer colors, premultiplied by coverage. Match live
                // RGBA8 filtering rather than introducing an sRGB conversion.
                gl.texStorage3D(gl.TEXTURE_2D_ARRAY,target.levels,gl.RGBA8,target.pixels,target.pixels,palette.colors.length);
                gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
                gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAX_LEVEL,target.levels-1);
            }
            // Copy completed colors when a match changes its palette. Geometry
            // metadata is shared by all layers; unchanged colors need no rebake.
            if(reuse) {
                A.metaData.set(old.metaData);A.animation.metaData.set(old.animation.metaData);
                A.gpuBaked=old.gpuBaked;
                const framebuffer=gl.createFramebuffer(),previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);
                for(let layer=0;layer<palette.colors.length;layer++) {
                    const sourceLayer=old.palette.colors.indexOf(palette.colors[layer]);
                    if(sourceLayer<0)continue;
                    for(const [target,source] of [[A,old],[A.animation,old.animation]]) {
                        gl.bindTexture(gl.TEXTURE_2D_ARRAY,target.color);
                        for(let level=0;level<target.levels;level++) {
                            gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,source.color,level,sourceLayer);
                            gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,level,0,0,layer,0,0,target.pixels>>level,target.pixels>>level);
                        }
                    }
                    A.reusedLayers.add(layer);
                }
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous);gl.deleteFramebuffer(framebuffer);
            }
            if(old)for(const target of [old,old.animation])if(target)for(const name of ['color','meta','lookup'])if(target[name])gl.deleteTexture(target[name]);
            const makeCanvas=()=>{const c=document.createElement('canvas');c.width=c.height=64;return c;};
            const color=makeCanvas(),g=color.getContext('2d');g.__drawImagesImmediately=true;
            // (A 2D panel without its owner's outline / ring: its coarse mips.)
            const bare=makeCanvas(),bg=bare.getContext('2d');bg.__drawImagesImmediately=true;
            const mipCanvases=new Map();
            // (bareSource: the same picture without its owner markings, for the
            // mips of BARE_MIP_SIZE pixels and less: far away a 2D thing shows
            // its own colours, not its owner's outline averaged in; 2.5D's team
            // colours are the shader's.)
            const BARE_MIP_SIZE=16;
            const upload=(index,meta,bakedLevels=null,target=A,layer=0,bareSource=null)=>{
                const rect=target.rects[index];meta=Array.from(meta);
                if(target===A&&index%stride===1)meta[1]=rect.code;else meta[3]=rect.code;
                target.metaData.set(meta,index*4);
                if(bakedLevels){A.uploads.push({target,layer,rect,levels:bakedLevels});return;}
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!bakedLevels);
                gl.bindTexture(gl.TEXTURE_2D_ARRAY,target.color);
                for(let level=0;level<target.levels;level++) {
                    const size=rect.size>>level;
                    if(bakedLevels) {
                        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,level,rect.x>>level,rect.y>>level,layer,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,bakedLevels[level].color);
                    } else {
                        if(!mipCanvases.has(size)){const c=makeCanvas();c.width=c.height=size;mipCanvases.set(size,c);}
                        const scaled=mipCanvases.get(size),ctx=scaled.getContext('2d');
                        // Every mip comes from the original capture, never a
                        // previously filtered miniature.
                        ctx.clearRect(0,0,size,size);ctx.drawImage(bareSource&&size<=BARE_MIP_SIZE?bareSource:color,0,0,size,size);
                        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,level,rect.x>>level,rect.y>>level,layer,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,scaled);
                    }
                }
            };
            // Group `group` of layer `layer` (key) sent to an idle bake worker (one that has the type already,
            // first: no panel sent again); false when none is idle. A group never used (a neutral type's other
            // colours) is skipped. (Several poses in one request, one read back, baked no faster: 2026-12-04.)
            const bake=(key,layer,group)=>{
                const n=catalog.styles.length,batch=group<n?null:A.animationBatches[group-n],i=batch?batch.style:group;
                const original=catalog.styles[i];
                if(original.neutral&&layer>0)return true;
                const pool=A.workers,styleKey=layer+':'+i;
                const W=pool.find(W=>!W.busy&&W.styleKey===styleKey)||pool.find(W=>!W.busy);
                if(!W)return false;
                const target=batch?A.animation:A,index=batch?(group-n)*animationViews:i*stride+2;
                const request={index:i,layer,stride,cell:target.rects[index].size,levels:target.levels,animation:batch,
                    focalPixels:(this.sceneTargetSize?.height||960)/(2*Math.tan(.37))};
                W.busy=true;W.job=key;A.baking.add(key);
                if(W.styleKey===styleKey){W.postMessage(request);return true;}
                W.styleKey=styleKey;
                const style={...original,ownerColor:palette.colors[layer]};
                Promise.all([createImageBitmap(A.sources[i]),style.statusTextureCanvas?createImageBitmap(style.statusTextureCanvas):null]).then(([panel,status])=>{
                    if(A.workers!==pool){panel.close();status?.close();return;}
                    const fields=['modelKey','type','color','ownerColor','scaleX','scaleY','bakeHeight','unit','isFlying','isWorker','weaponType','miniature'];
                    W.postMessage({...request,style:Object.fromEntries(fields.map(key=>[key,style[key]])),panel,status},[panel,...(status?[status]:[])]);
                }).catch(()=>{if(A.workers===pool){A.stopWorkers();A.workerFailed=true;}});
                return true;
            };
            // Baked views (their mips) uploaded at the end of a step: the views next to each other in a row of
            // the atlas (a type's views and poses are packed in order) one texSubImage3D a level. (One a view and
            // level was ~220k calls a colour, the page's main cost of the bake: 2026-12-04.)
            A.uploads=[];
            let runBuffer=new Uint8Array(0);
            A.flushUploads=()=>{
                const list=A.uploads;
                if(!list.length)return;
                A.uploads=[];
                list.sort((a,b)=>a.target===b.target?a.layer-b.layer||a.rect.y-b.rect.y||a.rect.x-b.rect.x:a.target===A?-1:1);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
                for(let a=0;a<list.length;) {
                    const first=list[a],{target,layer}=first,{x,y,size}=first.rect;
                    let b=a+1;
                    while(b<list.length&&list[b].target===target&&list[b].layer===layer&&list[b].rect.y===y&&list[b].rect.size===size&&list[b].rect.x===x+(b-a)*size)b++;
                    gl.bindTexture(gl.TEXTURE_2D_ARRAY,target.color);
                    for(let level=0;level<target.levels;level++) {
                        const s=size>>level,w=s*(b-a);
                        if(!s)break;
                        if(runBuffer.length<w*s*4)runBuffer=new Uint8Array(w*s*4);
                        for(let k=a;k<b;k++) {
                            const color=list[k].levels[level].color,ox=(k-a)*s*4;
                            for(let row=0;row<s;row++)runBuffer.set(color.subarray(row*s*4,(row+1)*s*4),row*w*4+ox);
                        }
                        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,level,x>>level,y>>level,layer,w,s,1,gl.RGBA,gl.UNSIGNED_BYTE,runBuffer,0);
                    }
                    a=b;
                }
            };
            A.prepare=(job)=>{
                const layer=Math.floor(job/A.jobsPerLayer);job%=A.jobsPerLayer;
                if(A.reusedLayers.has(layer))return;
                const n=catalog.styles.length,animationJob=job-n*stride;
                const batch=animationJob>=0?A.animationBatches[Math.floor(animationJob/animationViews)]:null;
                const i=batch?batch.style:job<n?job:Math.floor((job-n)/views);
                const direction=batch?animationJob%animationViews:job<n?-1:(job-n)%views;
                const original=catalog.styles[i];
                if(original.neutral&&layer>0)return;
                const ownerColor=palette.colors[layer],style={...original,ownerColor};
                const target=batch?A.animation:A,index=batch?animationJob:i*stride+2+direction;
                if(direction>=0) {
                    if(A.workers) {
                        // (Group: a type's views, or an animation batch's; the layer's panels, the workers'
                        // sources, are all made before its first group.)
                        const groups=n+A.animationBatches.length,group=batch?n+Math.floor(animationJob/animationViews):i;
                        const key=layer*groups+group;
                        if(direction===0||!A.baked.has(key))
                            for(let k=key;k<(layer+1)*groups;k++)if(!A.baked.has(k)&&!A.baking.has(k)&&!bake(k,layer,k-layer*groups))break;
                        const images=A.baked.get(key);
                        if(!images)return false;
                        const baked=images[direction];
                        if(baked) {
                            if(!baked.levels)g.putImageData(new ImageData(baked.color,64,64),0,0);
                            upload(index,baked.meta,baked.levels,target,layer);
                        }
                        if(direction===views-1)A.baked.delete(key);
                        return;
                    }
                    if(A.modelStyle!==i){A.model=Defence3Renderer3D.columnBakeData(style);A.modelStyle=i;}
                    const data=A.model;
                    if(data){const [yaw,pitch]=Defence3Renderer3D.columnView(stride,direction);
                        const posed=batch?{...data,positions:Defence3Renderer3D.columnPose(style,data,batch.phase,batch.mode,style.unit?1:0,batch.time)}:data;
                        upload(index,this.bakeColumnModel(g,posed,style,yaw,A.sources[i],pitch),null,target,layer);}
                    return;
                }
                g.clearRect(0,0,64,64);
                if(style.drawOwnerRim)style.drawOwnerRim(g,ownerColor);
                else if(!style.unit&&!style.neutral){g.strokeStyle=ownerColor;g.lineWidth=2;g.strokeRect(4,4,56,56);}
                style.draw(g);
                bg.clearRect(0,0,64,64);style.draw(bg);
                // (Its flat picture's size over its tile (.94): a mine's tile sprite fills the picture (1 tile); a
                // building's drawing is its tile drawn at 88/96 of the picture, so the picture is 96/88 tiles, the
                // size its detailed panel shows it at (renderer.js get3DExact2DTexture). It was 1.35 for these,
                // a quarter larger than the detailed picture: every building grew at the switch, outlines
                // overlapping. Further out uFarGrow still grows them.)
                upload(i*stride+1,[style.neutral?1/.94:style.unit?1.35:96/88/.94,0,0,A.animationBases[i]===undefined?1:A.animationBases[i]+2],null,A,layer,bare);
                const panel=document.createElement('canvas');panel.width=panel.height=FLAT_ATLAS_SIZE;
                const pg=panel.getContext('2d');pg.scale(FLAT_ATLAS_SIZE/64,FLAT_ATLAS_SIZE/64);
                pg.__drawImagesImmediately=true;pg.imageSmoothingEnabled=false;
                // The flat sprite above keeps its square team outline.
                // Model-only caps point along local +Z, matching the turret.
                if (!style.towerCap) {
                    if(style.drawOwnerRim)style.drawOwnerRim(pg,ownerColor);
                    else if(!style.unit&&!style.neutral){pg.strokeStyle=ownerColor;pg.lineWidth=2;pg.strokeRect(4,4,56,56);}
                }
                style.draw(pg, !!style.towerCap);A.sources[i]=panel;
                if(layer===0)A.panels[i]=panel;
                if(style.drawOwnerRim)A.ownerPanels.set(i+'|'+hexToRgb(ownerColor).join(','),panel);
            };
            for(const [target,name,width,height,data] of [[A,'meta',grid,grid,A.metaData],[A,'lookup',catalog.width,catalog.lookup.length/(4*catalog.width),catalog.lookup],[A.animation,'meta',ag,ag,A.animation.metaData]]) {
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
                target[name]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,target[name]);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,data);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            }
            this.advanceColumnAtlas(A);
            return A;
        }

        // Only menu/loading code advances preparation. Rendering is read-only.
        async preloadColumnAtlas(A=this.prepareColumnAtlas(),onProgress=null) {
            this.ensureColumnProgram();
            if(!A?.prepare)return;
            // The menu starts loading without a progress listener. A match
            // start joining that same promise must receive updates as well.
            const listeners=A.progressListeners || (A.progressListeners=new Set());
            if(onProgress){listeners.add(onProgress);onProgress(A.next/A.jobs);}
            try {
                if(!A.loading)A.loading=(async()=>{
                    let progressTime=0,lastAdvance=performance.now();
                    while(A.prepare) {
                        const before=A.next;
                        this.advanceColumnAtlas(A,8);
                        const now=performance.now();
                        if(A.next!==before)lastAdvance=now;
                        else if(now-lastAdvance>30000)throw Error('Model view preparation stopped responding. Reload the page to retry.');
                        if(now-progressTime>100) {
                            for(const listener of listeners)listener(A.next/A.jobs);
                            progressTime=now;
                        }
                        if(A.prepare)await new Promise(resolve=>setTimeout(resolve,0));
                    }
                })().catch(error=>{
                    A.failed=true;A.prepare=null;A.stopWorkers?.();
                    throw error;
                });
                await A.loading;
                if(!A.complete&&A.superseded)return;
                if(!A.complete)throw Error('Model view preparation was interrupted. Please retry.');
                onProgress?.(1);
            } finally {if(onProgress)listeners.delete(onProgress);}
        }

        advanceColumnAtlas(A,budget=1) {
            if (!A.prepare) return;
            const gl=this.gl, start=performance.now();
            // (Only the types' panels are the models' (drawColumnModels): the
            // revision, which makes it pack its instances again, moves with
            // those, not with every one of the directional pictures per
            // type baked after them: that was the whole set packed again on
            // every frame for the many seconds the baking takes.)
            const panelsBefore=Math.min(A.next,A.catalog.styles.length);
            const jobs=A.jobs||A.catalog.styles.length*(A.catalog.stride||9);
            const before=A.next;
            do { if(A.prepare(A.next)===false)break;A.next++; } while(A.next<jobs && performance.now()-start<budget);
            A.flushUploads?.();
            if(A.next===before)return;
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
            if(before<A.jobsPerLayer&&!A.reusedLayers.has(0))for(const target of [A,A.animation]) {
                gl.bindTexture(gl.TEXTURE_2D,target.meta);
                gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,target.grid,target.grid,gl.RGBA,gl.FLOAT,target.metaData);
            }
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
            if(Math.min(A.next,A.catalog.styles.length)!==panelsBefore) A.revision++;
            if(A.next>=jobs) {A.complete=true;A.prepare=null;A.model=null;A.sources=null;A.stopWorkers?.();}
        }

        // Bake the actual model's colored surfaces, equipment and panels once
        // per type/view. Hundreds of thousands of entities share these images.
        bakeColumnModel(g,data,style,yaw,panel,pitch=.65) {
            const c=Math.cos(yaw),s=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
            const P=data.positions,N=data.normals,D=data.details,I=data.indices,U=data.uvs;
            const sy=style.scaleY*(style.bakeHeight||1),sx=style.scaleX;
            const vertices=[];let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
            for(let i=0;i<P.length;i+=3) {
                const x=P[i]*sx,z=P[i+2]*sx;
                let y=P[i+1]*sy;
                if(D[i/3*4]===4 && N[i+1]>.5)y+=.02*(1-Math.min(1,sy));
                const px=c*x-s*z,py=cp*y-sp*(s*x+c*z),depth=sp*y+cp*(s*x+c*z);
                vertices.push([px,py,depth]);minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
            }
            const size=Math.max(maxX-minX,maxY-minY)*1.12,cx=(minX+maxX)/2,cy=(minY+maxY)/2,scale=64/size;
            for(const v of vertices) {v[0]=32+(v[0]-cx)*scale;v[1]=32-(v[1]-cy)*scale;}
            const color=g.createImageData(64,64),depths=new Float32Array(4096).fill(-Infinity);
            let tint=hexToRgb(style.color||'#aaa');const peak=Math.max(...tint,.01);tint=tint.map(v=>v*Math.max(1,.62/peak));
            const ownerColor=hexToRgb(style.ownerColor||'#c8ced8');
            const palette={2:ownerColor,3:[.48,.94,1],4:[.055,.065,.08],5:[.42,.29,.18],6:[.88,.86,.80],7:tint.map(v=>Math.min(1,v*1.3+.1)),8:[.96,.74,.24],9:[.88,.18,.2],10:[.44,.45,.49],11:[.24,.54,.22],12:[.035,.02,.06],13:[.8,.67,.36],14:[.19,.2,.23],15:ownerColor};
            const flying=proceduralKind(style)?.startsWith('bird');
            palette[1]=(flying?[.76,.84,.92]:[.055,.065,.08]).map((v,i)=>v*(flying?.8:.88)+tint[i]*(flying?.2:.12));
            const step=(lo,hi,x)=>{x=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return x*x*(3-2*x);};
            const pixels=canvas=>{
                if(!canvas)return null;
                if(!canvas._lodPixels) {
                    const size=canvas.width||64,copy=document.createElement('canvas');copy.width=copy.height=size;
                    const ctx=copy.getContext('2d');ctx.drawImage(canvas,0,0,size,size);
                    const levels=[ctx.getImageData(0,0,size,size).data];levels.width=size;
                    // Match WebGL's straight-alpha mipmaps, including the
                    // dark background mixed into partially covered HUD texels.
                    for(let width=size;width>1;width>>=1) {
                        const nextWidth=width>>1,prev=levels.at(-1),next=new Uint8ClampedArray(nextWidth*nextWidth*4);
                        for(let y=0;y<nextWidth;y++)for(let x=0;x<nextWidth;x++)for(let k=0;k<4;k++) {
                            const x0=Math.floor(x*width/nextWidth),x1=Math.floor((x+1)*width/nextWidth),y0=Math.floor(y*width/nextWidth),y1=Math.floor((y+1)*width/nextWidth);
                            let sum=0;for(let sy=y0;sy<y1;sy++)for(let sx=x0;sx<x1;sx++)sum+=prev[(sy*width+sx)*4+k];
                            next[(y*nextWidth+x)*4+k]=sum/((x1-x0)*(y1-y0));
                        }
                        levels.push(next);
                    }
                    canvas._lodPixels=levels;
                }
                return canvas._lodPixels;
            };
            const top=pixels(panel),sign=pixels(style.statusTextureCanvas);
            const sample=(levels,u,v,lod,out)=>{
                const lo=Math.max(0,Math.min(levels.length-1,Math.floor(lod))),hi=Math.min(levels.length-1,lo+1),blend=Math.max(0,Math.min(1,lod-lo));
                out.fill(0);
                for(const [level,weight] of [[lo,1-blend],[hi,blend]]) {
                    const width=levels.width>>level,data=levels[level],x=u*width-.5,y=(1-v)*width-.5,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
                    for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++) {
                        const at=(Math.max(0,Math.min(width-1,iy+dy))*width+Math.max(0,Math.min(width-1,ix+dx)))*4;
                        const w=weight*(dx?fx:1-fx)*(dy?fy:1-fy)/255;
                        for(let k=0;k<4;k++)out[k]+=data[at+k]*w;
                    }
                }
            };
            const texel=new Float32Array(4);
            // Depth-test each texel, just like the live model. Average-depth
            // triangle sorting painted bright roofs over intersecting details.
            for(let i=0;i<I.length;i+=3) {
                const a=I[i],b=I[i+1],d=I[i+2],p=vertices[a],q=vertices[b],r=vertices[d],surface=D[a*4]|0;
                const det=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
                if(Math.abs(det)<1e-7)continue;
                const u0=U[a*2],v0=U[a*2+1],du1=U[b*2]-u0,dv1=U[b*2+1]-v0,du2=U[d*2]-u0,dv2=U[d*2+1]-v0;
                const ux=(du1*(r[1]-p[1])-du2*(q[1]-p[1]))/det,uy=(du2*(q[0]-p[0])-du1*(r[0]-p[0]))/det;
                const vx=(dv1*(r[1]-p[1])-dv2*(q[1]-p[1]))/det,vy=(dv2*(q[0]-p[0])-dv1*(r[0]-p[0]))/det;
                const fu=Math.max(1e-5,Math.abs(ux)+Math.abs(uy)),fv=Math.max(1e-5,Math.abs(vx)+Math.abs(vy));
                const nx=N[a*3]/sx,ny=N[a*3+1]/sy,nz=N[a*3+2]/sx;
                const diffuse=Math.max(0,(-.42*nx+.86*ny+.31*nz)/(Math.hypot(nx,ny,nz)*Math.hypot(.42,.86,.31)));
                const glowing=surface===3||surface===4||surface===7||surface===12||surface===15;
                const light=glowing?1:(.72+.28*(.42+.26*step(.195,.245,diffuse)+.32*step(.635,.685,diffuse)))*(style.unit?1:.86);
                const base=palette[surface]||tint,texture=surface===4?top:surface===15?sign:null;
                // Miniatures normally replace meshes around 16–32px wide.
                // Supersampling geometry must not make their panels sharper
                // and brighter than the live model's filtered panels.
                const textureLod=Math.max(0,Math.log2((texture?.width||64)*Math.max(Math.hypot(ux,vx),Math.hypot(uy,vy))*2));
                for(let y=Math.max(0,Math.floor(Math.min(p[1],q[1],r[1])));y<Math.min(64,Math.ceil(Math.max(p[1],q[1],r[1])));y++)
                for(let x=Math.max(0,Math.floor(Math.min(p[0],q[0],r[0])));x<Math.min(64,Math.ceil(Math.max(p[0],q[0],r[0])));x++) {
                    const dx=x+.5-p[0],dy=y+.5-p[1],baryB=(dx*(r[1]-p[1])-dy*(r[0]-p[0]))/det,baryC=((q[0]-p[0])*dy-(q[1]-p[1])*dx)/det;
                    if(baryB<0||baryC<0||baryB+baryC>1)continue;
                    const at=y*64+x,z=p[2]+baryB*(q[2]-p[2])+baryC*(r[2]-p[2]);
                    if(z<depths[at])continue;
                    const u=u0+ux*dx+uy*dy,v=v0+vx*dx+vy*dy;
                    if(texture)sample(texture,u,v,textureLod,texel);
                    const alpha=texture?texel[3]:0;
                    if(surface===4&&texture&&alpha<.1)continue;
                    const ink=glowing?0:(1-step((style.unit?.75:.55)-.5,(style.unit?.75:.55)+.5,Math.min(Math.min(u,1-u)/fu,Math.min(v,1-v)/fv)))*(1-step(.12,.40,Math.max(fu,fv)))*.65;
                    for(let k=0;k<3;k++) {
                        const value=texture?base[k]*(1-alpha)+texel[k]*alpha:base[k];
                        let shaded=value*light*(1-ink)+[.025,.035,.055][k]*ink;
                        if(surface===4||surface===15)shaded*=.94;
                        color.data[at*4+k]=Math.round(shaded*255);
                    }
                    color.data[at*4+3]=255;depths[at]=z;
                }
            }
            g.putImageData(color,0,0);
            return [size,cx,cy,1];
        }

        columnPixelScale(flat2d, visibleWidthTiles, viewportWidth) {
            return flat2d ? this.sceneTargetSize.width / (visibleWidthTiles * (this.cssWidth / viewportWidth)) : this.lodProjectionScale * this.pixelRatio;
        }
        columnModelPanel(A, index, ownerColor) {
            const style=A.catalog.styles[index];
            if(!style.drawOwnerRim)return A.panels[index];
            return A.ownerPanels.get(index+'|'+hexToRgb(ownerColor).join(',')) || A.panels[index];
        }
        // Readable middle-distance bodies share models and type panels. Only
        // visible slots are packed; interpolation and every articulated pose
        // run in the same GPU shader as the close models. No per-unit canvas,
        // scene object, shadow pass, or animation-frame bake is needed here.
        drawColumnModels(C, snapshot, A) {
            if (snapshot.flat2d || !A) return null;
            const gl=this.gl, atlas=this.getFlatAtlas(), key=_detailViewKey(false)+'|'+C.visibilityVersion+'|'+C.fullVisibility;
            let S=this.columnModels;
            if (!S) S=this.columnModels={groups:new Map(),masks:[null,null],spareMasks:[null,null],version:0};
            // Units' middle models by slot, made on the GPU from the frame's
            // columns (Defence3Renderer3D.slotModels = false: the records made
            // here, for comparisons); where the GPU cannot, the records.
            let slotMode=Defence3Renderer3D.slotModels!==false&&!!C.units&&!!this.ensureFigureSlotProgram();
            if(slotMode) {
                this.ensureColumnProgram();
                this._columnStoreUpload(1,C.units);
                gl.bindVertexArray(null);
                // (Ready only: the columns are copied into its textures once models are known, below.)
                slotMode=!!this._cmSlotTextures(C.units,false);
            }
            if(S.slotMode!==slotMode) {
                _cmUnitsReset(S);
                if(S.sgroups)for(const G of S.sgroups)G.n=0;
                S.slotMode=slotMode;S.units=null;
            }
            const structVer=C.structures?C.structures.ver:undefined;
            // (Structures' middle models selected on the GPU: _cmStructGpu.
            // Defence3Renderer3D.gpuStructModels = false: the records made here.)
            if(_sgk.state===0&&C.structures)_sgkAsk(C.structures.cap);
            const structGpu=Defence3Renderer3D.gpuStructModels!==false&&!!C.structures&&_sgk.state===2&&!!this.ensureFigureStructProgram();
            if(S.structGpu!==structGpu){S.structGpu=structGpu;S.key=null;}
            this.structGpuOn=structGpu;
            if (S.units!==C.units || S.structures!==C.structures || S.structVer!==structVer || S.key!==key
                || S.unitMask!==C.detailMaskVersion || S.structMask!==C.detailMaskVersionS || S.catalog!==A.catalog || S.atlasRevision!==A.revision) {
                S.structVer=structVer;
                if(S.catalog!==A.catalog) {
                    for(const G of S.groups.values())G.storage.dispose(gl);S.groups.clear();S.ulist=[];S.uslots=null;
                    for(const G of S.sgroups||[])if(G.buffer)gl.deleteBuffer(G.buffer);S.sgroups=[];S.sgroupByKey=new Map();
                }
                // (What the slot groups' shader reads besides the columns, as
                // the records had it at this rebuild.)
                if(slotMode) {
                    const P=this.cmSlotFrame||(this.cmSlotFrame={colors:new Float32Array(27)});
                    P.tile=C.tile;P.lightNorm=Math.max(.001,C.lightNorm);P.full=!!C.fullVisibility;P.player=Number.isFinite(C.player)?C.player:-99;
                    for(let i=0;i<9;i++)P.colors.set(hexToRgb(C.colors[i]),i*3);
                }
                // (Another atlas or other colours: every unit's record made
                // whole again, see _cmUnits.)
                const colorsKey=C.colors.join('|');
                if(S.atlasRevision!==A.revision||S.colorsKey!==colorsKey) _cmUnitsReset(S);
                S.colorsKey=colorsKey;
                S.units=C.units;S.structures=C.structures;S.key=key;S.unitMask=C.detailMaskVersion;S.structMask=C.detailMaskVersionS;S.catalog=A.catalog;S.atlasRevision=A.revision;
                S.version++;S.count=0;S.ghosts=0;S.atlas=A;S.alpha=C.alpha;
                for(const G of S.groups.values()) if(!G.units) G.storage.count=0;
                const colors=C.colors.map(hexToRgb);
                for(let kind=0;kind<2;kind++) {
                    const F=kind?C.units:C.structures, detail=kind?C.detailMask:C.detailMaskS;
                    if(!F) {S.masks[kind]=null;if(kind){_cmUnitsReset(S);if(S.sgroups)for(const G of S.sgroups)G.n=0;}continue;}
                    if(!kind&&structGpu)continue;
                    const previous=S.masks[kind];
                    const mask=S.spareMasks[kind]?.length===F.cap?S.spareMasks[kind]:new Uint8Array(F.cap);
                    mask.fill(0);if(detail)mask.set(detail);S.spareMasks[kind]=previous;
                    S.masks[kind]=mask;
                    if(kind){if(slotMode)this._cmUnitSlots(S,C,F,mask,A,atlas,colors);else this._cmUnits(S,C,F,mask,A,atlas,colors);continue;}
                    const candidates=_structureDetailCandidates(F,false);
                    const scores=new Float32Array(candidates.length);
                    for(let i=0;i<candidates.length;i++) {
                        const s=candidates[i];
                        if(!(s>=0) || mask[s] || (kind ? F.id[s]<0 || F.energy[s]<=0 || (F.flags[s]&66560)!==0
                            : !F.alive[s] || F.kind[s]===6 || (F.kind[s]<4&&F.energy[s]<=0))) continue;
                        const x=F.x[s]/C.tile,z=F.y[s]/C.tile;
                        // (The viewing player's own units: always drawn, at full light, as the glyphs' shader has them.)
                        if(!C.fullVisibility && !(F.flags[s]&(kind?65536:STRUCT_GHOST_FLAG)) && !(kind&&F.owner[s]===C.player) && !(C.visibility[Math.floor(z)]?.[Math.floor(x)]>0))continue;
                        const size=kind?Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/C.tile)):.94;
                        // A tall tower's ground anchor can be off screen while
                        // its roof is close and visible. Keep that roof a mesh.
                        const erow=kind?7:F.kind[s],ecode=kind?F.type[s]:erow===4||erow===5?(F.amount[s]>0?0:1):erow===1?F.utype[s]:F.type[s];
                        const edgeHeight=Math.max(1,2*_cmBaseHeight(A,erow,ecode));
                        // (Structures only here, units go to _cmUnits above: one threshold, as
                        // STRUCT_MID_GLSL's, so a field changes along one contour.)
                        const minPixels=(Defence3Renderer3D.midModelPx??12);
                        scores[i]=_detailScore(x,z,size,false,false,minPixels,edgeHeight);
                    }
                    // Each object's stable size threshold determines membership,
                    // without a population budget. The same mask excludes its
                    // sprite, so every object uses exactly one representation.
                    const picked=[];
                    for(let i=0;i<scores.length;i++)if(scores[i]>0)picked.push(i);
                    for(const i of picked) {
                        const s=candidates[i],row=kind?7:F.kind[s],code=kind?F.type[s]:row===4||row===5?(F.amount[s]>0?0:1):row===1?F.utype[s]:F.type[s];
                        if(code<0||code>=A.catalog.width)continue;
                        const base=A.catalog.lookup[(row*A.catalog.width+code)*4],styleIndex=(base-1)/(A.catalog.stride||9),style=A.catalog.styles[styleIndex];
                        if(!style || !A.panels[styleIndex])continue;
                        // (Per style, once: this ran for every instance.)
                        const figure=style._lodFigure!==undefined?style._lodFigure:(style._lodFigure=proceduralKind(style)||null);if(!figure)continue;
                        const size=kind?Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/C.tile)):.94;
                        const x=F.x[s]/C.tile,z=F.y[s]/C.tile,sx=size*style.scaleX;
                        let sy=size*style.scaleY;
                        if(kind&&!style.mounted)sy=style.snake?Math.max(.24,sy):Math.max(.48*style.scaleX,sy);
                        const preserve=style.preserveModelHeight||style.isFlying||style.mounted||figure==='portal';
                        if(!preserve)sy*=style.bakeHeight||1;
                        // Match the low deck used when a unit occupies a tower.
                        if(!kind&&(row===0&&figure!=='portal'||row===3&&!figure.startsWith('farm'))
                            && typeof renderer3dStaticFrame!=='undefined' && renderer3dStaticFrame.occupied?.has(F.gy[s]*snapshot.worldWidth+F.gx[s]))
                            sy=Math.min(sy,Math.max(.05,Math.min(.14,sy*.25)));
                        // (Under construction: see-through, as its close model is
                        // (renderer.js get3DConstructionAlpha). Those are drawn
                        // with the scene's other see-through things, after the
                        // solid ones: drawColumnModelGhosts.)
                        // (Building sites are drawn as built ones now: renderer.js get3DConstructionAlpha.)
                        const ghost=false;
                        // Middle bodies are smaller than the close layer, which
                        // already uses lod2 below 40px. Spending more geometry
                        // here made dense, tilted views needlessly expensive.
                        const mode=kind?F.mode[s]:0,meshKind=figure+(style.towerCap ? ':cap' : ':lod2'),groupKey=(styleIndex*64+(mode&31))*2+(ghost?1:0);
                        let G=S.groups.get(groupKey);
                        if(!G) {
                            const sample={modelKey:style.modelKey,isFlying:style.isFlying,animationMode:mode};
                            G={styleIndex,sample,panels:new Set(),kind:meshKind,mesh:this.getFigureMesh(meshKind,style),storage:new PersistentInstances(INSTANCE_STRIDE),ghost};
                            S.groups.set(groupKey,G);
                        }
                        const L=G.storage;L.reserve(L.count+1);const d=L.data,o=L.count++*INSTANCE_STRIDE;
                        const facing=kind?F.facing[s]:row===0&&figure!=='portal'&&figure!=='tower:laser'?Math.PI*.5-F.angle[s]:0;
                        const c=Math.cos(facing),sn=Math.sin(facing),flying=kind&&style.isFlying;
                        d[o]=c*sx;d[o+1]=0;d[o+2]=-sn*sx;d[o+3]=kind?(F.px[s]-F.x[s])/C.tile:0;
                        d[o+4]=flying?(F.id[s]*1.7)%(Math.PI*2):0;d[o+5]=sy;d[o+6]=flying?1:0;d[o+7]=kind?(F.py[s]-F.y[s])/C.tile:0;
                        d[o+8]=sn*sx;d[o+9]=0;d[o+10]=c*sx;d[o+11]=kind?F.prate[s]:0;
                        d[o+12]=x;d[o+13]=kind?.012+(((F.id[s]*1103515245)>>>0)%7)*.003+(flying?(style.isWorker?.36:.30):0):ghost?.03:0;d[o+14]=z;d[o+15]=1;
                        const owner=colors[Math.max(0,Math.min(8,F.owner[s]+1))],tint=style._mediumTint||(style._mediumTint=hexToRgb(style.color||'#aaa'));
                        d[o+16]=owner[0];d[o+17]=owner[1];d[o+18]=owner[2];d[o+19]=ghost?(typeof CONSTRUCTION_ALPHA==='number'?CONSTRUCTION_ALPHA:.65):1;
                        if(ghost)S.ghosts++;
                        d[o+20]=kind?F.amount[s]:0;d[o+21]=kind?F.phase[s]:0;
                        d[o+22]=tint[0];d[o+23]=tint[1];d[o+24]=tint[2];
                        const remembered=(F.flags[s]&(kind?65536:STRUCT_GHOST_FLAG))!==0;
                        const light=remembered?.14:C.fullVisibility||(kind&&F.owner[s]===C.player)?1:Math.min(1,C.visibility[Math.floor(z)][Math.floor(x)]/C.lightNorm);
                        d[o+25]=remembered?-1-light:light;
                        const panel=this.columnModelPanel(A,styleIndex,C.colors[Math.max(0,Math.min(8,F.owner[s]+1))]);G.panels.add(panel);
                        d[o+26]=atlas.layerFor(panel);d[o+27]=style.statusTextureCanvas?atlas.layerFor(style.statusTextureCanvas):-1;
                        mask[s]=255;S.count++;
                    }
                }
                for(const G of S.groups.values())G.storage.version++;
            }
            const alpha=this.layerAlpha,fly=this.layerFlyTime;
            this.layerAlpha=C.alpha;this.layerFlyTime=this.animationTime;
            S.alpha=C.alpha;
            for(const G of S.groups.values())if(G.storage.count) {
                // Pin the shared panel even on camera-only frames.
                for(const panel of G.panels)atlas.layerFor(panel);
                if(A.catalog.styles[G.styleIndex].statusTextureCanvas) atlas.layerFor(A.catalog.styles[G.styleIndex].statusTextureCanvas);
                if(G.ghost)continue;
                const buffer=G.storage.upload(gl);
                this.drawTexturedInstanceRange({first:0,count:G.storage.count,sample:G.sample,kind:G.kind,mesh:G.mesh,statusAtlas:atlas,buffer},null,null,atlas);
            }
            if(structGpu)this._cmStructGpu(S,C,A,atlas,true);
            else {S.masks[0]=S.masks[0]===S.structMaskArr?null:S.masks[0];S.sgs=null;}
            if(S.slotMode&&S.sgroups&&S.sgroups.some(G=>G.n>0)) {
                // (The columns only these models read, uploaded now that some are drawn (_columnStoreUploadDeferred),
                // then the columns into the slot textures.)
                this._columnStoreUploadDeferred(C.units);
                if(this._cmSlotTextures(C.units,true))this._cmDrawSlotGroups(S,atlas);
            }
            this.layerAlpha=alpha;this.layerFlyTime=fly;
            return S;
        }
        unitDetailScale(count) {
            return 1 + (Math.max(1, this.pixelRatio || 1) - 1) * (1 - unitDensity(count));
        }

        // The sprite must be small along both axes. The catalog includes
        // each type's height (e.g. kings, bosses and elemental casters).
        _unitMeshVisible(S, A, code, slot, x, z, size, cutoff) {
            const height = _cmBaseHeight(A, 7, code);
            const ratio = Math.max(1, this._cmHeightRatio(A, 7, code));
            const king = code === A.catalog.kingCode;
            const minPx = Defence3Renderer3D.unitMidPx ?? (king ? Math.min(7, cutoff) : cutoff);
            const retained = S.spareMasks[1]?.[slot] === 255;
            return _detailScore(x, z, size * ratio, false, retained, minPx, Math.max(1, 2 * height)) > 0;
        }

        // The units' middle-distance models, kept from tick to tick: a unit's
        // record is written whole when it joins a group (its style and
        // animation mode: the mesh), then only what moves (position and
        // motion, facing, phase, height, light, its panel's layer) each tick;
        // a unit no longer picked is swap-removed. (All of them packed anew
        // every tick were ~1 us a unit: ~12 ms a tick in a close view of a
        // battle with 12k of them.) Membership and every value are as the
        // full packing had them.
        _cmUnits(S,C,F,mask,A,atlas,colors) {
            let U=S.uslots;
            if(!U||U.cap!==F.cap) {
                _cmUnitsReset(S);
                // (face/fc/fs: the facing a slot's cosine and sine were taken
                // for: units standing to fight keep theirs.)
                U=S.uslots={cap:F.cap,group:new Int32Array(F.cap).fill(-1),index:new Int32Array(F.cap),id:new Int32Array(F.cap).fill(-1),stamp:new Uint32Array(F.cap),gen:0,
                    face:new Float32Array(F.cap).fill(NaN),fc:new Float64Array(F.cap),fs:new Float64Array(F.cap)};
            }
            const ulist=S.ulist||(S.ulist=[]), gen=++U.gen, cat=A.catalog, tile=C.tile, list=C.unitCandidates||[];
            // (Their slots, when the cull gave them: not each unit's _s; in slot
            // order, the columns read forward (in the list's order they were
            // random reads over ~20 arrays: most of the time). The records
            // do not depend on the order.)
            const meshPx=unitMeshCutoff(list.length) / this.unitDetailScale(list.length);
            let LS=C.unitCandidateSlots&&C.unitCandidateSlots.length===list.length?C.unitCandidateSlots:null;
            if(LS) {
                if(!S.sortBuf||S.sortBuf.length<LS.length)S.sortBuf=new Int32Array(Math.ceil(LS.length*1.25)+1024);
                const sorted=S.sortBuf.subarray(0,LS.length);
                sorted.set(LS);sorted.sort();LS=sorted;
            }
            const vis=C.visibility, full=C.fullVisibility, player=C.player, norm=C.lightNorm, TAU=Math.PI*2;
            // (Per group, this time: its panel's layer per owner and its status
            // layer, as the full packing looked them up per unit.)
            for(const G of ulist){G.layers.fill(-2);G.statusLayer=-2;}
            for(let i=0;i<list.length;i++) {
                const s=LS?LS[i]:list[i]._s;
                // (Remembered ones too, Team + history: only the hidden are out.)
                if(!(s>=0) || mask[s] || F.id[s]<0 || F.energy[s]<=0 || (F.flags[s]&1024)!==0) continue;
                const x=F.x[s]/tile,z=F.y[s]/tile,id=F.id[s],ownerIdx=Math.max(0,Math.min(8,F.owner[s]+1)),own=F.owner[s]===player;
                // (The viewing player's own units: always drawn, at full light, as the glyphs' shader has them.)
                if(!full && !(F.flags[s]&65536) && !own && !(vis[Math.floor(z)]?.[Math.floor(x)]>0))continue;
                const size=Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/tile));
                if(!this._unitMeshVisible(S,A,F.type[s],s,x,z,size,meshPx))continue;
                const st=this._cmStyle(A,7,F.type[s]);
                if(!st)continue;
                const near=_cmRememberedNear(F,s,x,z,size),meshKind=st.figure+(near?'':':lod2');
                const style=st.style,mode=F.mode[s],groupKey=-1-((st.index*64+(mode&31))*2+(near?1:0));
                let G=S.groups.get(groupKey);
                if(!G) {
                    const sample={modelKey:style.modelKey,isFlying:style.isFlying,animationMode:mode};
                    G={units:true,id:ulist.length,styleIndex:st.index,sample,panels:new Set(),kind:meshKind,mesh:this.getFigureMesh(meshKind),
                        storage:new PersistentInstances(INSTANCE_STRIDE),ghost:false,slots:new Int32Array(64),layers:new Float32Array(9).fill(-2),statusLayer:-2};
                    S.groups.set(groupKey,G);ulist.push(G);
                }
                const flying=style.isFlying;
                let o;
                if(U.group[s]===G.id&&U.id[s]===id) o=U.index[s]*INSTANCE_STRIDE;
                else {
                    if(U.group[s]>=0)_cmUnitRemove(S,U,s);
                    const L=G.storage,k=L.count;
                    L.reserve(k+1);L.count=k+1;
                    if(G.slots.length<=k){const n=new Int32Array(G.slots.length*2);n.set(G.slots);G.slots=n;}
                    G.slots[k]=s;U.group[s]=G.id;U.index[s]=k;U.id[s]=id;
                    o=k*INSTANCE_STRIDE;
                    // (What stays while it is in this group.)
                    const d=L.data,owner=colors[ownerIdx],tint=style._mediumTint||(style._mediumTint=hexToRgb(style.color||'#aaa'));
                    d[o+1]=0;d[o+4]=flying?(id*1.7)%TAU:0;d[o+6]=flying?1:0;d[o+9]=0;
                    d[o+13]=.012+(((id*1103515245)>>>0)%7)*.003+(flying?(style.isWorker?.36:.30):0);d[o+15]=1;
                    d[o+16]=owner[0];d[o+17]=owner[1];d[o+18]=owner[2];d[o+19]=1;
                    d[o+22]=tint[0];d[o+23]=tint[1];d[o+24]=tint[2];
                }
                // (What moves.)
                const d=G.storage.data,sx=size*style.scaleX;
                let sy=size*style.scaleY;
                if(!style.mounted)sy=style.snake?Math.max(.24,sy):Math.max(.48*style.scaleX,sy);
                const preserve=style.preserveModelHeight||style.isFlying||style.mounted||st.figure==='portal';
                if(!preserve)sy*=style.bakeHeight||1;
                const facing=F.facing[s];
                let c,sn;
                if(U.face[s]===facing){c=U.fc[s];sn=U.fs[s];}
                else{c=Math.cos(facing);sn=Math.sin(facing);U.face[s]=facing;U.fc[s]=c;U.fs[s]=sn;}
                d[o]=c*sx;d[o+2]=-sn*sx;d[o+3]=(F.px[s]-F.x[s])/tile;d[o+5]=sy;d[o+7]=(F.py[s]-F.y[s])/tile;
                // (A remembered one's pose as last seen: no walk between ticks.)
                d[o+8]=sn*sx;d[o+10]=c*sx;d[o+11]=F.flags[s]&65536?0:F.prate[s];d[o+12]=x;d[o+14]=z;
                d[o+20]=F.amount[s];d[o+21]=F.phase[s];
                const remembered=(F.flags[s]&65536)!==0;
                const light=remembered?.14:full||own?1:Math.min(1,vis[Math.floor(z)][Math.floor(x)]/norm);
                d[o+25]=remembered?-1-light:light;
                let layer=G.layers[ownerIdx];
                if(layer===-2){const panel=this.columnModelPanel(A,st.index,C.colors[ownerIdx]);G.panels.add(panel);layer=G.layers[ownerIdx]=atlas.layerFor(panel);}
                if(G.statusLayer===-2)G.statusLayer=style.statusTextureCanvas?atlas.layerFor(style.statusTextureCanvas):-1;
                d[o+26]=layer;d[o+27]=G.statusLayer;
                U.stamp[s]=gen;mask[s]=255;S.count++;
            }
            // Units not picked this time: out.
            for(const G of ulist) {
                for(let k=G.storage.count-1;k>=0;k--) if(U.stamp[G.slots[k]]!==gen) _cmUnitRemove(S,U,G.slots[k]);
                G.storage.version++;
            }
        }
        // ---- middle models from the frame's columns (ensureFigureSlotProgram) ----
        // The unit columns the shader reads, copied on the GPU from the
        // column buffer drawFrameColumns uploads (no copy on the page): float
        // columns as bands of an R32F texture, id and flags of an R32I one,
        // owner an R16I one. Textures on units 8-11 (the others' units stay as
        // they bound them).
        _cmSlotTextures(F, copy = true) {
            const gl = this.gl, CS = this.columnStores && this.columnStores[1];
            if (!CS || !CS.buffer || CS.frame !== F || !CS.offsets) return null;
            let T = this.cmSlotTex;
            if (!T) {
                const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
                T = this.cmSlotTex = { f: gl.createTexture(), i: gl.createTexture(), o: gl.createTexture(), v: gl.createTexture(), cap: -1, w: 0, rows: 0, maxSize, frame: null, fver: -1, n: -1 };
            }
            if (T.cap !== F.cap) {
                // (Each band holds a column of F.cap slots: rows of w.)
                let w = 1024;
                while (w < T.maxSize && Math.ceil(F.cap / w) * 9 > T.maxSize) w *= 2;
                const rows = Math.max(1, Math.ceil(F.cap / w));
                if (w > T.maxSize || rows * 9 > T.maxSize) return null;
                T.cap = F.cap; T.w = w; T.rows = rows; T.frame = null; T.buf = null;
                for (const [tex, format, h] of [[T.f, gl.R32F, rows * 9], [T.i, gl.R32I, rows * 2], [T.o, gl.R16I, rows], [T.v, gl.R8UI, rows]]) {
                    gl.bindTexture(gl.TEXTURE_2D, tex);
                    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format === gl.R32F ? gl.RED : gl.RED_INTEGER, format === gl.R32F ? gl.FLOAT : format === gl.R32I ? gl.INT : format === gl.R8UI ? gl.UNSIGNED_BYTE : gl.SHORT, null);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                }
            }
            if (!copy) {
                for (const name of ['x', 'y', 'px', 'py', 'r', 'facing', 'prate', 'amount', 'phase', 'id', 'flags', 'owner', 'vision']) if (CS.offsets.get(name) === undefined) return null;
                return T;
            }
            // (Again when the column buffer changed since the copy: blocks come near as the view moves within a frame.)
            const ug = CS.uploadGen | 0;
            // (Only the rows of slots written since the last copy (CS.chunkDirty, _colDirty): every slot's 13 columns
            // copied at each tick were ~2.8 ms of the GPU's tick frame in a 3D view (tick frames over the 8.3 ms of 120
            // Hz, 2026-12-12). All of them after a full upload, a new allocation or columns that moved in the buffer.)
            if (T.frame !== F || T.fver !== F.ver || T.n !== F.n || T.ug !== ug) {
                T.ug = ug;
                const rowsN = Math.max(1, Math.ceil(F.n / T.w));
                const bands = [[T.f, ['x', 'y', 'px', 'py', 'r', 'facing', 'prate', 'amount', 'phase'], gl.RED, gl.FLOAT, 4], [T.i, ['id', 'flags'], gl.RED_INTEGER, gl.INT, 4], [T.o, ['owner'], gl.RED_INTEGER, gl.SHORT, 2], [T.v, ['vision'], gl.RED_INTEGER, gl.UNSIGNED_BYTE, 1]];
                const offv = T.offv || (T.offv = new Float64Array(13).fill(-1));
                let all = T.frame === null || !!CS.allDirty || !CS.chunkDirty || T.buf !== CS.buffer, k = 0;
                for (const band of bands) for (const name of band[1]) {
                    const offset = CS.offsets.get(name);
                    if (offset === undefined) return null;
                    if (offv[k] !== offset) { offv[k] = offset; all = true; }
                    k++;
                }
                const CD = CS.chunkDirty, cpr = T.w >> 10;
                // (Runs of rows with a chunk written, [r0, r1).)
                const runs = T.runs || (T.runs = []);
                runs.length = 0;
                if (all) runs.push(0, rowsN);
                else for (let r = 0; r < rowsN;) {
                    let dirty = false;
                    for (let q = r * cpr, e = Math.min(CD.length, q + cpr); q < e && !dirty; q++) dirty = CD[q] !== 0;
                    if (!dirty) { r++; continue; }
                    const r0 = r++;
                    for (; r < rowsN; r++) {
                        let d = false;
                        for (let q = r * cpr, e = Math.min(CD.length, q + cpr); q < e && !d; q++) d = CD[q] !== 0;
                        if (!d) break;
                    }
                    runs.push(r0, r);
                }
                if (runs.length) {
                    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, CS.buffer);
                    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                    for (const [tex, names, format, type, bpe] of bands) {
                        gl.bindTexture(gl.TEXTURE_2D, tex);
                        for (let b = 0; b < names.length; b++) {
                            const offset = CS.offsets.get(names[b]);
                            for (let j = 0; j < runs.length; j += 2) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, b * T.rows + runs[j], T.w, runs[j + 1] - runs[j], format, type, offset + runs[j] * T.w * bpe);
                        }
                    }
                    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
                }
                if (CD) CD.fill(0);
                CS.allDirty = false;
                T.frame = F; T.fver = F.ver; T.n = F.n; T.buf = CS.buffer;
            }
            return T;
        }
        // A slot group's uniforms and the column textures (its program in use).
        _cmSlotUniforms(G, U) {
            const gl = this.gl, T = this.cmSlotTex, P = this.cmSlotFrame;
            gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, T.f); gl.uniform1i(U.SlotF, 8);
            gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, T.i); gl.uniform1i(U.SlotI, 9);
            gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, T.o); gl.uniform1i(U.SlotO, 10);
            gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, T.v); gl.uniform1i(U.SlotV, 12);
            gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.columnVisibilityTexture || null); gl.uniform1i(U.SlotVis, 11);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform1i(U.SlotW, T.w); gl.uniform1i(U.SlotRows, T.rows);
            gl.uniform1i(U.SlotFull, P.full ? 1 : 0); gl.uniform1i(U.SlotPlayer, P.player);
            gl.uniform1f(U.SlotTile, P.tile); gl.uniform1f(U.SlotLightNorm, P.lightNorm); gl.uniform3fv(U.SlotColors, P.colors);
            const st = G.style;
            gl.uniform1f(U.SlotHeightScale, st.bakeHeight || 1);
            gl.uniform1i(U.SlotStyleFlags, (st.isFlying ? 1 : 0) | (st.mounted ? 2 : 0) | (st.snake ? 4 : 0)
                | (st.preserveModelHeight || st.isFlying || st.mounted || G.figure === 'portal' ? 8 : 0) | (st.isWorker ? 16 : 0));
            gl.uniform2f(U.SlotScale, st.scaleX, st.scaleY);
            const tint = st._mediumTint || (st._mediumTint = hexToRgb(st.color || '#aaa'));
            gl.uniform3f(U.SlotTint, tint[0], tint[1], tint[2]);
            gl.uniform1fv(U.SlotLayers, G.layers);
            gl.uniform1f(U.SlotStatus, G.statusLayer);
        }
        // The units' middle-distance models by slot: per group the slots of
        // its units (membership as _cmUnits has it), drawn with the slot
        // program; nothing of a unit is written on the page but its slot.
        _cmUnitSlots(S,C,F,mask,A,atlas,colors) {
            const ulist=S.sgroups||(S.sgroups=[]), tile=C.tile, list=C.unitCandidates||[];
            // (In the cull's order: sorted by slot it was no faster here, the
            // sort itself ~0.1 ms; few columns are read.)
            const LS=C.unitCandidateSlots&&C.unitCandidateSlots.length===list.length?C.unitCandidateSlots:null;
            const vis=C.visibility, full=C.fullVisibility, player=C.player;
            for(const G of ulist){G.n=0;G.layers.fill(-2);G.statusLayer=-2;}
            // (Per atlas: a type's style, and a style and mode's group, by index.)
            const meshPx=unitMeshCutoff(list.length) / this.unitDetailScale(list.length);
            const styleOf=A._cmSlotStyles||(A._cmSlotStyles=new Array(A.catalog.width).fill(undefined));
            const byKey=S.sgroupByKey||(S.sgroupByKey=new Map());
            for(let i=0;i<list.length;i++) {
                const s=LS?LS[i]:list[i]._s;
                // (Remembered ones too, Team + history: only the hidden are out.)
                if(!(s>=0) || mask[s] || F.id[s]<0 || F.energy[s]<=0 || (F.flags[s]&1024)!==0) continue;
                const x=F.x[s]/tile,z=F.y[s]/tile,id=F.id[s];
                // (The viewing player's own units: always drawn, at full light, as the glyphs' shader has them.)
                if(!full && !(F.flags[s]&65536) && F.owner[s]!==player && !(vis[Math.floor(z)]?.[Math.floor(x)]>0))continue;
                const size=Math.max(.2,Math.min(1.5,(2*(F.r[s])-1)*1.4/tile));
                if(!this._unitMeshVisible(S,A,F.type[s],s,x,z,size,meshPx))continue;
                const type=F.type[s];
                let st=type>=0&&type<styleOf.length?styleOf[type]:null;
                // Panels may still be baking when a type first enters view.
                // A missing panel is temporary, not a permanent sprite-only type.
                if(st===undefined){st=this._cmStyle(A,7,type);if(st)styleOf[type]=st;}
                if(!st)continue;
                const near=_cmRememberedNear(F,s,x,z,size),key=(st.index*32+(F.mode[s]&31))*2+(near?1:0);
                let G=byKey.get(key);
                if(!G) {
                    const style=st.style,mode=F.mode[s]&31,sample={modelKey:style.modelKey,isFlying:style.isFlying,animationMode:mode},meshKind=st.figure+(near?'':':lod2');
                    G={slotGroup:true,styleIndex:st.index,style,figure:st.figure,sample,panels:new Set(),kind:meshKind,mesh:this.getFigureMesh(meshKind),
                        slots:new Float32Array(256),n:0,buffer:null,bufferSize:0,layers:new Float32Array(9).fill(-2),statusLayer:-2};
                    byKey.set(key,G);ulist.push(G);
                }
                if(G.n>=G.slots.length){const n=new Float32Array(G.slots.length*2);n.set(G.slots);G.slots=n;}
                G.slots[G.n++]=s;
                const ownerIdx=Math.max(0,Math.min(8,F.owner[s]+1));
                if(G.layers[ownerIdx]===-2){const panel=this.columnModelPanel(A,st.index,C.colors[ownerIdx]);G.panels.add(panel);G.layers[ownerIdx]=atlas.layerFor(panel);}
                if(G.statusLayer===-2)G.statusLayer=G.style.statusTextureCanvas?atlas.layerFor(G.style.statusTextureCanvas):-1;
                mask[s]=255;S.count++;
            }
            for(const G of ulist)G.dirty=true;
        }
        // Draws (and uploads, when changed) the slot groups.
        _cmDrawSlotGroups(S, atlas) {
            const gl=this.gl;
            if(!S.sgroups||!this.cmSlotTex||!this.cmSlotFrame)return;
            for(const G of S.sgroups) {
                if(!G.n)continue;
                for(const panel of G.panels)atlas.layerFor(panel);
                if(G.style.statusTextureCanvas)atlas.layerFor(G.style.statusTextureCanvas);
                if(!G.buffer)G.buffer=gl.createBuffer();
                if(G.dirty) {
                    gl.bindBuffer(gl.ARRAY_BUFFER,G.buffer);
                    if(G.bufferSize<G.slots.length){gl.bufferData(gl.ARRAY_BUFFER,G.slots.byteLength,gl.DYNAMIC_DRAW);G.bufferSize=G.slots.length;}
                    gl.bufferSubData(gl.ARRAY_BUFFER,0,G.slots,0,G.n);
                    G.dirty=false;
                }
                this.drawTexturedInstanceRange({first:0,count:G.n,sample:G.sample,kind:G.kind,mesh:G.mesh,statusAtlas:atlas,buffer:G.buffer,slotGroup:G},null,null,atlas);
            }
        }
        // A style of the catalog by row and code (kept per atlas), or null.
        _cmStyle(A,row,code) {
            const cat=A.catalog;
            if(!(code>=0&&code<cat.width))return null;
            const cache=A._cmStyles||(A._cmStyles=new Map()),key=row*cat.width+code;
            let v=cache.get(key);
            if(v!==undefined)return v;
            const base=cat.lookup[key*4],index=(base-1)/(cat.stride||9),style=cat.styles[index];
            if(!style||!A.panels[index])return null;
            const figure=style._lodFigure!==undefined?style._lodFigure:(style._lodFigure=proceduralKind(style)||null);
            v=figure?{index,style,figure}:null;
            cache.set(key,v);
            return v;
        }
        // Structures' middle models on the GPU (ensureFigureStructProgram): the
        // slots of each style's structures (made again only when structures
        // come or go: their membership version), the columns copied on the GPU
        // into textures (PIXEL_UNPACK from the sprites' column buffer), the
        // mask (255 a close model; 1 / 2 may be a middle model while its amount
        // is above / at zero) and the occupied towers; then a draw per style.
        // The sprites' pass reads the same mask (models.masks[0]) and test.
        // update: at the frame's draw (the shadow map's draw only draws).
        _cmStructGpu(S,C,A,atlas,update) {
            const gl=this.gl;
            if(update) {
                const F=C.structures;
                const client=typeof _simClient==='undefined'?null:_simClient;
                const revision=F.history?F.rev:client?client.structMver:F;
                let L=S.sgs;
                const colorsKey=C.colors.join('|');
                // (A new revision with the same structures in the same slots (kind, type, utype, owner, tile): the groups as
                // they are. A remembered frame (Team + history) has a new revision at each change of what is seen, about each
                // tick: the groups made again each time (every structure's style, 12 buffers, the mask) for nothing.)
                if(!L||L.revision!==revision||L.client!==client||L.cap!==F.cap||L.n!==F.n||L.catalog!==A.catalog||L.colors!==colorsKey) {
                    const only=!!L&&L.kEpoch===_sgk.epoch&&L.client===client&&L.cap===F.cap&&L.n===F.n&&L.catalog===A.catalog&&L.colors===colorsKey;
                    const copied=this._sgkCopy(F);
                    if(!copied){if(!L){S.structGpu=false;this.structGpuOn=false;return;}}
                    else if(only&&this._sgkSame(F.n))L.revision=revision;
                    else {
                        const old=L;
                        L=S.sgs={revision,client,kEpoch:_sgk.epoch,cap:F.cap,n:F.n,catalog:A.catalog,colors:colorsKey,groups:old&&old.catalog===A.catalog?old.groups:new Map(),eligible:old&&old.cap===F.cap?old.eligible:new Uint8Array(F.cap),
                            occN:0,occK:old?.occK||null,occS:old?.occS||null,closeVer:-1,maskVer:(old?.maskVer||0)+1,occKey:null};
                        if(!this._sgkGroups(L,F,A)){S.sgs=null;S.structGpu=false;this.structGpuOn=false;return;}
                        for(const [k,G] of L.groups)if(!G.n){if(G.buffer)gl.deleteBuffer(G.buffer);L.groups.delete(k);}
                    }
                }
                // The mask: a close model (the detail split's), else eligible.
                const close=C.detailMaskS,closeVer=close?C.detailMaskVersionS:-1;
                const T=this._cmStructTextures(F,L);
                if(!T){S.structGpu=false;this.structGpuOn=false;return;}
                if(L.closeVer!==closeVer||L.closeRef!==close||L.maskBuilt!==L.maskVer) {
                    const M=T.mask;M.fill(0);M.set(L.eligible.subarray(0,F.n));
                    if(close)for(let s=0,n=Math.min(F.n,close.length);s<n;s++)if(close[s]===255)M[s]=255;
                    L.closeVer=closeVer;L.closeRef=close;L.maskBuilt=L.maskVer;
                    gl.bindTexture(gl.TEXTURE_2D,T.tex.mask);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
                    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,T.w,T.rows,gl.RED_INTEGER,gl.UNSIGNED_BYTE,M);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
                    S.structMaskVer=(S.structMaskVer||0)+1;
                }
                S.masks[0]=S.structMaskArr=T.mask;
                // Occupied towers (a unit on the tile: renderer3dStaticFrame.occupied,
                // a stamp table): the ones that can sink, once a tick.
                const occ=typeof renderer3dStaticFrame!=='undefined'?renderer3dStaticFrame.occupied:null;
                const tick=typeof gameTime!=='undefined'?gameTime:0;
                if(L.occN&&L.occTick!==tick) {
                    L.occTick=tick;
                    let key=0,count=0;
                    const OK=L.occK,OS=L.occS;
                    if(occ&&occ.has)for(let i=0;i<L.occN;i++)if(occ.has(OK[i])){key=(Math.imul(key^OS[i],0x9e3779b1)+count)|0;count++;}
                    const occKey=key+'|'+count;
                    if(occKey!==L.occKey) {
                        L.occKey=occKey;const O=T.occ;O.fill(0);
                        if(occ&&occ.has)for(let i=0;i<L.occN;i++)if(occ.has(OK[i]))O[OS[i]]=1;
                        gl.bindTexture(gl.TEXTURE_2D,T.tex.occ);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
                        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,T.w,T.rows,gl.RED_INTEGER,gl.UNSIGNED_BYTE,O);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
                    }
                }
                const P=S.structFrame||(S.structFrame={colors:new Float32Array(27)});
                P.tile=C.tile;P.lightNorm=Math.max(.001,C.lightNorm);P.full=!!C.fullVisibility;
                for(let i=0;i<9;i++)P.colors.set(hexToRgb(C.colors[i]),i*3);
                // Each group's panel layer per owner (pinned every frame, as the records' were).
                for(const G of L.groups.values()) {
                    for(let o=0;o<9;o++)if(G.owners&(1<<o))G.layers[o]=atlas.layerFor(this.columnModelPanel(A,G.styleIndex,C.colors[o]));
                    G.status=G.style.statusTextureCanvas?atlas.layerFor(G.style.statusTextureCanvas):-1;
                }
            }
            const L=S.sgs;
            if(!L||!S.structGpu)return;
            this._cmStructVisible(L);
            this._cmStructBound=false;
            for(const G of L.groups.values()) {
                if(!G.n)continue;
                // (Its chunks on the screen that may hold a model: runs.)
                let R=G.ranges||(G.ranges=new Int32Array(64)),m=0,open=-1;
                const ext=.94*Math.max(1,G.heightRatio||1)*1.6;
                for(let r=0;r<G.nruns;r++) {
                    const c=G.runs[3*r];
                    if(!(L.vis[c]&&L.reach[c]*ext>=L.need)){open=-1;continue;}
                    const first=G.runs[3*r+1],count=G.runs[3*r+2];
                    if(open>=0&&R[2*open]+R[2*open+1]===first){R[2*open+1]+=count;continue;}
                    if(2*m+2>R.length){const a=new Int32Array(R.length*2);a.set(R);R=G.ranges=a;}
                    R[2*m]=first;R[2*m+1]=count;open=m++;
                }
                if(!m)continue;
                if(!G.buffer)G.buffer=gl.createBuffer();
                if(G.dirty) {
                    gl.bindBuffer(gl.ARRAY_BUFFER,G.buffer);
                    if(G.bufferSize<G.slots.length){gl.bufferData(gl.ARRAY_BUFFER,G.slots.byteLength,gl.DYNAMIC_DRAW);G.bufferSize=G.slots.length;}
                    gl.bufferSubData(gl.ARRAY_BUFFER,0,G.slots,0,G.n);
                    G.dirty=false;
                }
                this.drawTexturedInstanceRange({first:0,count:G.n,sample:G.sample,kind:G.kind,mesh:G.mesh,statusAtlas:atlas,buffer:G.buffer,structGroup:G,ranges:G.ranges,rangeCount:m},null,null,atlas);
            }
            // (Its integer textures off their units again: another program's
            // float sampler on a unit holding one is INVALID_OPERATION at its
            // draw, even unused: the sprites' claim samplers are on 13 and 14.)
            for(let u=4;u<=15;u++){gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,null);}
            gl.activeTexture(gl.TEXTURE0);
            this._cmStructBound=false;
        }
        // The frame's columns into the kernel's next set (the other one is the last regroup's). False when it has no
        // room (asked again, bigger: the groups as they were meanwhile).
        _sgkCopy(F) {
            const K=_sgk,V=K.V,n=F.n;
            if(K.state!==2||!V)return false;
            if(n>K.cap){if(K.minCap<n)_sgkAsk(n);return false;}
            const set=1-K.cur;
            for(const c of SGK_COLS){const D=V[c+set],src=F[c];if(src)D.set(n<src.length?src.subarray(0,n):src);else D.fill(0,0,n);}
            K.copied=set;
            return true;
        }
        // Whether the copied columns are the last regroup's.
        _sgkSame(n) {
            const K=_sgk,V=K.V,I=V.I,P=V.P,a=K.copied,b=K.cur;
            for(let i=0;i<6;i++){I[512+i]=V.at[SGK_COLS[i]+a];I[518+i]=V.at[SGK_COLS[i]+b];}
            I[524]=V.at.same;P[0]=n;
            K.x.k_struct_same(K.args,0);
            return V.same[0]===1;
        }
        // The groups from the copied columns (k_struct_groups): a catalog key's group (by style), then each group's
        // slots and runs, the eligible bits, the towers that can sink, the chunks. False past a limit of the block.
        _sgkGroups(L,F,A) {
            const K=_sgk,V=K.V,I=V.I,P=V.P,set=K.copied,n=F.n,cat=A.catalog,W=cat.width|0;
            if(6*W>SGK_KEYS){console.warn('[renderer3d] structure groups: catalog too wide');return false;}
            const KG=V.keyGroup,SK=V.sink,keys=L.gkeys=[];
            const styleG=L.styleG&&L.styleG.length>=cat.styles.length?L.styleG:(L.styleG=new Int32Array(cat.styles.length));
            styleG.fill(-1);KG.fill(-1,0,6*W);
            for(let row=0;row<6;row++)for(let code=0;code<W;code++) {
                const st=this._cmStyle(A,row,code);if(!st)continue;
                let g=styleG[st.index];
                if(g<0) {
                    g=styleG[st.index]=keys.length>>1;
                    if(g>=SGK_GROUPS){console.warn('[renderer3d] structure groups: too many styles');return false;}
                    keys.push(row,code);SK[g]=(row===0&&st.figure!=='portal')||(row===3&&!st.figure.startsWith('farm'))?1:0;
                }
                KG[row*W+code]=g;
            }
            const ng=keys.length>>1,at=V.at;
            const words=[at['kind'+set],at['type'+set],at['utype'+set],at['owner'+set],at['gx'+set],at['gy'+set],at.keyGroup,at.sink,at.elig,at.gn,at.gown,at.goff,at.roff,at.slots,at.runs,at.rcount,at.cx,at.cz,at.occK,at.occS,at.out,at.chunkOf,at.slotChunk,at.order,at.cc,at.gfill,at.glast];
            for(let i=0;i<words.length;i++)I[512+i]=words[i];
            P[0]=n;P[1]=W;P[2]=ng;P[3]=typeof GRID_W!=='undefined'?GRID_W:4096;P[4]=typeof GRID_H!=='undefined'?GRID_H:4096;P[5]=STRUCT_CHUNK;
            K.x.k_struct_groups(K.args,0);
            K.cur=set;
            for(const G of L.groups.values()){G.n=0;G.owners=0;}
            const gn=V.gn,go=V.goff,ro=V.roff,rc=V.rcount;
            for(let g=0;g<ng;g++) {
                const m=gn[g];if(!m)continue;
                const G=this._cmStructEntry(L,A,keys[2*g],keys[2*g+1]);if(!G)continue;
                G.n=m;G.owners=V.gown[g];
                if(G.slots.length<m){let c=G.slots.length||64;while(c<m)c*=2;G.slots=new Float32Array(c);}
                G.slots.set(V.slots.subarray(go[g],go[g]+m));
                const r=3*rc[g];
                if(!G.runs||G.runs.length<r)G.runs=new Int32Array(Math.max(3,r));
                G.runs.set(V.runs.subarray(ro[g],ro[g]+r));G.nruns=rc[g];G.dirty=true;
            }
            L.eligible.set(V.elig.subarray(0,n));
            const nc=V.out[0],no=V.out[1];
            if(!L.occK||L.occK.length<no){L.occK=new Int32Array(Math.max(64,no));L.occS=new Int32Array(Math.max(64,no));}
            L.occK.set(V.occK.subarray(0,no));L.occS.set(V.occS.subarray(0,no));L.occN=no;
            L.chunkX=V.cx.slice(0,nc);L.chunkZ=V.cz.slice(0,nc);
            L.vis=new Uint8Array(nc);L.reach=new Float32Array(nc);L.visKey=null;
            return true;
        }
        // A style's group (made at its first structure), or null.
        _cmStructEntry(L,A,row,code) {
                const st=this._cmStyle(A,row,code);if(!st)return null;const key=st.index;let G=L.groups.get(key);
                if(!G) {
                    const style=st.style,preserve=style.preserveModelHeight||style.isFlying||style.mounted||st.figure==='portal';
                    const meshKind=st.figure+(style.towerCap ? ':cap' : ':lod2');
                    G={structGroup:true,styleIndex:st.index,style,figure:st.figure,kind:meshKind,mesh:this.getFigureMesh(meshKind,style),slots:new Float32Array(64),n:0,owners:0,
                        sample:{modelKey:style.modelKey,isFlying:style.isFlying,animationMode:0},buffer:null,bufferSize:0,dirty:true,layers:new Float32Array(9).fill(-2),
                        sx:.94*style.scaleX,sy:.94*style.scaleY*(preserve?1:style.bakeHeight||1),edge:Math.max(1,2*_cmBaseHeight(A,row,code)),heightRatio:this._cmHeightRatio(A,row,code),
                        flags:(row===0&&st.figure!=='portal'&&st.figure!=='tower:laser'?1:0)|((row===0&&st.figure!=='portal')||(row===3&&!st.figure.startsWith('farm'))?2:0)|(row===4||row===5?(code===0?4:8):0)};
                    L.groups.set(key,G);
                }
                return G;
        }
        // The chunks on the screen (their box, with room for shadows and
        // tall structures, inside the selection's frustum) and how many CSS
        // pixels a world unit is at their nearest; the least extent
        // STRUCT_MID_GLSL picks a model at. Once per view.
        _cmStructVisible(L) {
            const M=this.selectViewProjection||this.tmpViewProjection;
            const midPx=this.structGpuOn?(Defence3Renderer3D.midModelPx??STRUCT_MID_PX):0;
            let key=L.visKey;
            if(key&&key[16]===midPx&&key[17]===this.lodProjectionScale){let same=true;for(let i=0;i<16;i++)if(key[i]!==M[i]){same=false;break;}if(same)return;}
            // (One key a group set, rewritten: a new one each view was garbage every frame of a camera move.)
            key=L.visKey=L.visKeyArr||(L.visKeyArr=new Float64Array(18));key.set(M);key[16]=midPx;key[17]=this.lodProjectionScale;
            L.need=midPx>0?midPx/1.2:Infinity;
            const CS=STRUCT_CHUNK,pad=8,top=8,P=this.lodProjectionScale||0;
            for(let i=0;i<L.vis.length;i++) {
                const x0=L.chunkX[i]-pad,z0=L.chunkZ[i]-pad,x1=x0+CS+2*pad,z1=z0+CS+2*pad;
                let left=true,right=true,low=true,high=true,behind=true,minW=Infinity;
                for(let c=0;c<8;c++) {
                    const x=c&1?x1:x0,y=c&2?top:0,z=c&4?z1:z0;
                    const cx=M[0]*x+M[4]*y+M[8]*z+M[12],cy=M[1]*x+M[5]*y+M[9]*z+M[13],cw=M[3]*x+M[7]*y+M[11]*z+M[15];
                    left=left&&cx<-cw;right=right&&cx>cw;low=low&&cy<-cw;high=high&&cy>cw;behind=behind&&cw<=0;
                    if(cw<minW)minW=cw;
                }
                L.vis[i]=left||right||low||high||behind?0:1;
                L.reach[i]=minW<=.01?Infinity:P/minW;
            }
        }
        // A type's baked height over its footprint (the sprites' shader's
        // bakedHW: the catalog's shape row, row + 8).
        _cmHeightRatio(A,row,code) {
            const cat=A.catalog,L=cat.lookup,W=cat.width;
            if(!(code>=0&&code<W)||L.length<((row+8)*W+code+1)*4)return 1;
            const g=L[(row*W+code)*4+1],b=L[(row*W+code)*4+2],sx=L[((row+8)*W+code)*4],sy=L[((row+8)*W+code)*4+1];
            return sx*(g>.5?Math.abs(b):1)/Math.max(sy,.001);
        }
        // The structure columns the struct program reads, as textures (a
        // column a texture, w slots a row), copied from the sprites' column
        // buffer on the GPU when it changes; the mask and occupied bytes.
        _cmStructTextures(F,L) {
            const gl=this.gl,CS=this.columnStores[0];
            this._columnStoreUpload(0,F);
            gl.bindVertexArray(null);
            if(!CS.offsets)return null;
            const T=this.cmStructTex||(this.cmStructTex={cap:0,tex:{}});
            const cols=[['x',gl.R32F,gl.RED,gl.FLOAT],['y',gl.R32F,gl.RED,gl.FLOAT],['angle',gl.R32F,gl.RED,gl.FLOAT],['energy',gl.R32F,gl.RED,gl.FLOAT],['amount',gl.R32F,gl.RED,gl.FLOAT],
                ['owner',gl.R16I,gl.RED_INTEGER,gl.SHORT],['flags',gl.R32I,gl.RED_INTEGER,gl.INT],['kind',gl.R16I,gl.RED_INTEGER,gl.SHORT],['alive',gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE]];
            for(const [name] of cols)if(CS.offsets.get(name)===undefined)return null;
            if(F.owner.BYTES_PER_ELEMENT!==2||F.kind.BYTES_PER_ELEMENT!==2||F.flags.BYTES_PER_ELEMENT!==4||F.alive.BYTES_PER_ELEMENT!==1)return null;
            if(T.cap!==F.cap) {
                const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
                let w=256;while(w<max&&Math.ceil(F.cap/w)>max)w*=2;
                const rows=Math.max(1,Math.ceil(F.cap/w));
                if(rows>max)return null;
                T.cap=F.cap;T.w=w;T.rows=rows;T.frame=null;T.mask=new Uint8Array(w*rows);T.occ=new Uint8Array(w*rows);
                for(const [name,format,fmt,type] of cols.concat([['mask',gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE],['occ',gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE]])) {
                    const tex=T.tex[name]||(T.tex[name]=gl.createTexture());
                    gl.bindTexture(gl.TEXTURE_2D,tex);
                    gl.texImage2D(gl.TEXTURE_2D,0,format,w,rows,0,fmt,type,null);
                    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
                    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
                }
                L.maskVer++;L.occKey=null;
            }
            // (Only the rows of slots written since the last copy (CS.chunkDirty, _colDirty), as the units' slot textures:
            // all 9 columns of every structure copied at each change of a remembered (Team + history) frame were 6-8 ms of
            // the GPU in those frames, a stall on textures still in use. All of them after a full upload, a new frame or
            // columns that moved. The turrets' angles when they turned (S.angleDirty): their middle models turn too.)
            const ug=CS.uploadGen|0;
            if(T.frame!==CS.frame||T.fver!==CS.fver||T.n!==F.n||T.ug!==ug||CS.angleDirty) {
                const rowsN=Math.max(1,Math.ceil(F.n/T.w)),w=T.w;
                const offv=T.offv||(T.offv=new Float64Array(cols.length).fill(-1));
                let all=!!CS.allDirty||!CS.chunkDirty||T.buf!==CS.buffer||T.n>F.n;
                for(let k=0;k<cols.length;k++){const o=CS.offsets.get(cols[k][0]);if(offv[k]!==o){offv[k]=o;all=true;}}
                const CD=CS.chunkDirty,runs=T.runs||(T.runs=[]);runs.length=0;
                const rowDirty=r=>{if(r*w>=T.n)return true;for(let q=(r*w)>>10,e=Math.min(CD.length-1,((r+1)*w-1)>>10);q<=e;q++)if(CD[q])return true;return false;};
                if(all)runs.push(0,rowsN);
                else for(let r=0;r<rowsN;){if(!rowDirty(r)){r++;continue;}const r0=r++;while(r<rowsN&&rowDirty(r))r++;runs.push(r0,r);}
                gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,CS.buffer);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
                for(const [name,,fmt,type] of cols) {
                    const bpe=F[name].BYTES_PER_ELEMENT,off=CS.offsets.get(name);
                    gl.bindTexture(gl.TEXTURE_2D,T.tex[name]);
                    if(name==='angle'&&CS.angleDirty&&!all){gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,rowsN,fmt,type,off);continue;}
                    for(let j=0;j<runs.length;j+=2)gl.texSubImage2D(gl.TEXTURE_2D,0,0,runs[j],w,runs[j+1]-runs[j],fmt,type,off+runs[j]*w*bpe);
                }
                gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
                if(CD)CD.fill(0);
                CS.allDirty=false;CS.angleDirty=false;
                T.frame=CS.frame;T.fver=CS.fver;T.n=F.n;T.ug=ug;T.buf=CS.buffer;
            }
            return T;
        }
        // A struct group's uniforms and the column textures (its program in use).
        _cmStructUniforms(G,U) {
            const gl=this.gl,T=this.cmStructTex,P=this.columnModels.structFrame;
            const bind=[['SX','x',gl.TEXTURE4],['SY','y',gl.TEXTURE5],['SAngle','angle',gl.TEXTURE6],['SEnergy','energy',gl.TEXTURE7],['SAmount','amount',gl.TEXTURE8],
                ['SOwner','owner',gl.TEXTURE9],['SFlags','flags',gl.TEXTURE10],['SKind','kind',gl.TEXTURE11],['SAlive','alive',gl.TEXTURE12],['SMask','mask',gl.TEXTURE13],['SOcc','occ',gl.TEXTURE14]];
            // (Once a pass: the groups' draws between leave units 4-15 alone; _cmStructGpu clears it.)
            if(!this._cmStructBound) {
                for(const [u,name,unit] of bind){gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,T.tex[name]);gl.uniform1i(U[u],unit-gl.TEXTURE0);}
                gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D,this.columnVisibilityTexture||null);gl.uniform1i(U.SVis,15);
                gl.activeTexture(gl.TEXTURE0);
                this._cmStructBound=true;
            }
            gl.uniform1i(U.SW,T.w);gl.uniform1i(U.SFull,P.full?1:0);gl.uniform1i(U.SGroup,G.flags);
            gl.uniform1f(U.STile,P.tile);gl.uniform1f(U.SLightNorm,P.lightNorm);gl.uniform1f(U.SStatus,G.status??-1);gl.uniform1f(U.SEdgeHeight,G.edge);gl.uniform1f(U.SHeightRatio,G.heightRatio);
            gl.uniform2f(U.SScale,G.sx,G.sy);
            const tint=G.style._mediumTint||(G.style._mediumTint=hexToRgb(G.style.color||'#aaa'));
            gl.uniform3f(U.STint,tint[0],tint[1],tint[2]);
            uniformFvCached(gl,U,'_cSColors',U.SColors,P.colors,3);uniformFvCached(gl,U,'_cSLayers',U.SLayers,G.layers,1);
            this._structMidUniforms(U);
        }
        // The middle-distance models of buildings under construction, blended
        // over what is behind them (no depth written: a see-through thing
        // hides nothing). After the solid things of the frame.
        drawColumnModelGhosts() {
            const S=this.columnModels;
            if(!S||!S.ghosts||!S.atlas)return;
            const gl=this.gl,atlas=this.getFlatAtlas(),alpha=this.layerAlpha,fly=this.layerFlyTime;
            this.layerAlpha=S.alpha;this.layerFlyTime=this.animationTime;
            gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
            for(const G of S.groups.values())if(G.ghost&&G.storage.count) {
                for(const panel of G.panels)atlas.layerFor(panel);
                if(S.atlas.catalog.styles[G.styleIndex].statusTextureCanvas) atlas.layerFor(S.atlas.catalog.styles[G.styleIndex].statusTextureCanvas);
                const buffer=G.storage.upload(gl);
                this.drawTexturedInstanceRange({first:0,count:G.storage.count,sample:G.sample,kind:G.kind,mesh:G.mesh,statusAtlas:atlas,buffer},null,null,atlas);
            }
            gl.depthMask(true);gl.disable(gl.BLEND);
            this.layerAlpha=alpha;this.layerFlyTime=fly;
        }
        // The screen (target pixels) to the ground (y 0, tiles) of a view-projection: the inverse of its
        // ground plane's homography (world x, z to clip x, y, w), after pixels to NDC. Column-major mat3.
        groundHomography(m, width, height) {
            const a = m[0], b = m[8], c = m[12], d = m[1], e = m[9], f = m[13], g = m[3], h = m[11], i = m[15];
            // (The inverse by its adjugate; the scale is free.)
            const A = e * i - f * h, B = c * h - b * i, Cc = b * f - c * e, D = f * g - d * i, E = a * i - c * g, F = c * d - a * f, G = d * h - e * g, H = b * g - a * h, I = a * e - b * d;
            // (NDC = (2 x / width - 1, 2 y / height - 1, 1): the inverse times that, by columns.)
            const sx = 2 / Math.max(1, width), sy = 2 / Math.max(1, height), o = this._groundH || (this._groundH = new Float32Array(9));
            o[0] = A * sx; o[1] = D * sx; o[2] = G * sx;
            o[3] = B * sy; o[4] = E * sy; o[5] = H * sy;
            o[6] = Cc - A - B; o[7] = F - D - E; o[8] = I - G - H;
            return o;
        }
        ensureColumnProgram() {
            const gl=this.gl;
            if (!this.columnProgram) {
                this.columnProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    precision highp int;
                    layout(location=0) in float aX;
                    layout(location=1) in float aZ;
                    layout(location=2) in float aPX;
                    layout(location=3) in float aPZ;
                    layout(location=4) in float aRadius;
                    layout(location=5) in float aEnergy;
                    layout(location=6) in float aOwner;
                    layout(location=7) in float aFlags;
                    layout(location=8) in float aAlive;
                    layout(location=9) in float aKind;
                    layout(location=10) in float aDetail;
                    layout(location=11) in float aFacing;
                    layout(location=12) in float aType;
                    layout(location=13) in float aUnitType;
                    // (Location 14, the vision column, stays undeclared: drivers that count gl_VertexID as an
                    // attribute refuse to link it with all 16 declared, "Too many attributes (gl_VertexID)".)
                    layout(location=15) in float aResource;
                    uniform mat4 uViewProjection;
                    uniform float uAlpha, uTile, uScale, uPixelRatio, uFlat, uLightNorm, uDetail, uDetailS, uDetailMask;
                    uniform int uStructure, uFull, uPlayer;
                    uniform vec3 uColors[9];
                    uniform int uOwnerLayers[9];
                    uniform sampler2D uVisibility;
                    uniform sampler2D uStyles, uMeta, uAnimMeta;
                    uniform float uAnimGrid,uTime;
                    uniform float uAtlasGrid, uStyleWidth, uYaw, uPitch, uPointMax, uHeightScale, uTeamOnly;
                    uniform int uDebug;
                    uniform vec2 uViewport;
                    uniform vec3 uEye;
                    uniform highp sampler2D uClaim, uClaimSum;
                    uniform int uClaimSumOn;
                    uniform float uClaimMaxPx, uOneViewPx, uClaimCellPx, uGlobalViewPx, uFarGrow, uViewRemap, uViewSharp;
                    ${CLAIM_HASH_GLSL}
                    ${STRUCT_MID_GLSL}
                    out vec4 vColor;
                    flat out float vTeam;
                    out float vCoverage;
                    flat out float vLayer;
                    flat out float vLayerNext;
                    flat out float vPitchBlend;
                    flat out vec4 vViewA,vViewB,vViewC,vViewD;
                    flat out vec3 vFrameMeta;
                    flat out float vYawBlend;
                    flat out float vAnimated;
                    flat out float vPaletteLayer;
                    flat out vec4 vViewWeights;
                    flat out vec4 vViewScale;
                    flat out vec4 vViewYaw;
                    flat out float vViewSinE;
                    flat out float vViewGround;
                    // (The box the views are remapped by: its height and width in
                    // the pictures' units, the shown elevation's cosine; 0 height:
                    // scaled uniformly. Each view's band elevation.)
                    flat out vec3 vViewBox;
                    flat out vec4 vViewBand;
                    flat out vec4 vViewBasis;
                    out float vLod, vDotScale, vLight;
                    out float vModelBlend;
                    flat out vec2 vSpriteCenter;
                    flat out float vSpriteSize;
                    flat out vec2 vSpriteExtent;
                    flat out vec3 vGround;
                    flat out vec4 vWorldSprite;
                    flat out vec2 vMotion;
                    flat out float vOneView;
                    flat out float vHeld;
                    flat out float vRimShade;
                    flat out vec4 vEmblem;
                    flat out vec2 vDither;
                    // A meta entry by its index, in integers: ivec2(mod(i, g), floor(i / g)) in floats read past a row's end
                    // where i / g, a multiply by 1 / g on ANGLE (D3D), came out a hair under a whole row (i = 188 k): texelFetch
                    // there gives 0, a view "not baked", and the unit fell back to its flat picture (white discs among the
                    // middle-zoom units in 3D, moving with the animation and the camera, 2026-12-13).
                    ivec2 metaCell(float index, float grid) { int i = int(index + .5), g = int(grid + .5); return ivec2(i % g, i / g); }
                    uniform highp sampler2DArray uSprites,uAnimSprites;
                    uniform float uAtlasPixels,uAnimPixels,uFillGain;
                    uniform vec4 uFieldFill;
                    uniform vec3 uFillGround;
                    flat out vec4 vFill;
                    flat out vec3 vFillBody;
                    flat out float vFillT, vFlatT;
                    // A baked view's picture averaged over its cell (premultiplied, as the atlas): its 4x4 mip, four
                    // bilinear samples between its texels. (The fragment's sampleView: its cell.)
                    vec4 viewAverage(float layer) {
                        float pixels = vAnimated > .5 ? uAnimPixels : uAtlasPixels;
                        int code = int(layer + .5) - 1, per = int(pixels / 32. + .5), blockI = code / 3;
                        float cellSize = 32. * exp2(float(code - blockI * 3));
                        vec2 origin = 32. * vec2(float(blockI % per), float(blockI / per));
                        float mip = log2(cellSize) - 2.;
                        vec4 s = vec4(0.);
                        for (int k = 0; k < 4; k++) {
                            vec3 uv = vec3((origin + vec2(k == 1 || k == 3 ? .75 : .25, k < 2 ? .25 : .75) * cellSize) / pixels, vPaletteLayer);
                            s += vAnimated > .5 ? textureLod(uAnimSprites, uv, mip) : textureLod(uSprites, uv, mip);
                        }
                        return s * .25;
                    }
                    void main() {
                        // (Defence3Renderer3D.columnDebug, measurements: 1 every unit culled at once,
                        // 2 culled after its position, 4 a 1-pixel point.)
                        if (uDebug == 1 && uStructure == 0) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        vec2 current = vec2(aX,aZ) / uTile;
                        vec2 p = uStructure != 0 ? current : mix(vec2(aPX,aPZ) / uTile,current,uAlpha);
                        // Match the live mesh lift down to the unit ID bucket.
                        float lift = .012 + float((uint(max(aAlive,0.))*1103515245u)%7u)*.003;
                        vGround = vec3(p.x,uStructure!=0?0.:uFlat>.5?.02:lift,p.y);
                        vMotion = vec2(mod(aAlive*2.399,6.2831853),uStructure == 0 ? min(1.,length(vec2(aX-aPX,aZ-aPZ))/.8) : 0.);
                        int flags = int(aFlags);
                        bool alive = uStructure != 0 ? aAlive > 0. : aAlive >= 0. && (flags & 1024) == 0;
                        // (A unit drawn where it was last seen, Team + history: in
                        // the dark by definition, dimmed.)
                        // (A structure's: STRUCT_GHOST_FLAG; 65536 is its research task.)
                        bool ghost = (flags & (uStructure != 0 ? 4194304 : 65536)) != 0;
                        float light = uFull != 0 || ghost ? 1. : texelFetch(uVisibility,ivec2(current),0).r / uLightNorm;
                        if (uStructure == 0 && uFull == 0 && !ghost && int(aOwner) == uPlayer) light = 1.;
                        if (!alive || (aEnergy <= 0. && (uStructure == 0 || aKind < 4.)) || light <= 0. || (uDebug == 2 && uStructure == 0)) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        if (ghost) light = .14;
                        gl_Position = uViewProjection * vec4(vGround,1.);
                        float size = uStructure != 0 ? .94 : clamp((2. * aRadius - 1.) * 1.4 / uTile, .2, 1.5);
                        float tilePixels = uScale / (uFlat > .5 ? 1. : max(.01,gl_Position.w));
                        float pixels = size * tilePixels;
                        // (A small unit that does not hold its claim cell: hidden
                        // under the one that does, drawUnitClaims.)
                        bool claimLost = false, claimHeld = false;
                        float claimRead = -1., claimMine = -1., claimSum = 0.;
                        if (uStructure == 0 && uClaimMaxPx > 0. && pixels < uClaimMaxPx) {
                            // (Its cell by its tick position, not the frame's: who holds
                            // a cell changes at a tick, not as the units glide.)
                            ivec2 cells = textureSize(uClaim, 0);
                            ivec2 cell = claimCell(uViewProjection * vec4(current.x, .02, current.y, 1.), cells);
                            claimRead = all(greaterThanEqual(cell, ivec2(0))) && all(lessThan(cell, cells)) ? texelFetch(uClaim, cell, 0).r : -2.;
                            claimMine = claimDepth(gl_VertexID);
                            claimLost = claimRead > -1.5 && abs(claimRead - claimMine) > .5 / 8388608.;
                            claimHeld = claimRead > -1.5 && !claimLost;
                            if (claimHeld && uClaimSumOn != 0) claimSum = texelFetch(uClaimSum, cell, 0).r;
                            if (claimLost && uDebug != 5 && uDebug != 6) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        }
                        // (Drawn in detail by the CPU: renderer.js _unitDetailSplit,
                        // the same rule; a hair of overlap, never a gap.)
                        if (uDetail > 0. && uStructure == 0 && pixels > uDetail * 1.0001) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        // (Picked for detail by the split: renderer.js _unitDetailSplit.)
                        vModelBlend = uDetailMask > .5 && aDetail > 254.5 ? 1. : 0.;
                        if (uDetailMask > .5 && (aDetail > 254.5 || (uStructure != 0 && aKind == 6.))) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        // (Structures and floor items over the split's threshold
                        // are the detailed pass's.)
                        if (uDetailS > 0. && uStructure != 0 && (aKind == 6. || pixels > uDetailS * 1.0001)) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        int row = uStructure == 0 ? 7 : clamp(int(aKind),0,6);
                        int code = int(uStructure == 0 ? aKind : aKind == 4. || aKind == 5. ? (aResource > 0. ? 0. : 1.) : aKind == 1. ? aUnitType : aType);
                        vec4 style = texelFetch(uStyles,ivec2(clamp(code,0,int(uStyleWidth)-1),row),0);
                        // (A structure its middle model draws: _cmStructGpu's mask
                        // says it may be one, STRUCT_MID_GLSL whether it is.)
                        // (The type's baked height over its footprint: the catalog's shape row.)
                        vec4 shape=texelFetch(uStyles,ivec2(clamp(code,0,int(uStyleWidth)-1),row+8),0);
                        vec2 shapeHW=shape.rg;
                        float bakedHW=shapeHW.x*(style.g>.5?abs(style.b):1.)/max(shapeHW.y,.001);
                        if (uStructure != 0 && uDetailMask > .5 && aDetail > .5 && aDetail < 254.5) {
                            int m = int(aDetail + .5);
                            bool eligible = (aKind == 4. || aKind == 5.) ? (m & (aResource > 0. ? 1 : 2)) != 0 : (m & 1) != 0;
                            if (eligible && structMid(current, int(aKind), max(1., 2. * (style.b > 0. ? style.b : style.b < 0. ? -style.b : 1.)), bakedHW)) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vColor=vec4(0.); return; }
                        }
                        float base = style.r;
                        // (Its type's base-sight height, as baked: never taller with a level.)
                        float modelHeight=style.g>.5?1.:abs(style.b);
                        if(uStructure==0&&style.b>=0.)modelHeight*=style.g<-.5?max(1.,.24/(size*.52)):max(1.,.48/(size*1.45));
                        modelHeight/=max(abs(style.b),.001);
                        float facing = uStructure == 0 ? aFacing : aKind == 0. && style.g < 1.5 ? 1.5707963-aFacing : 0.;
                        // A distant row is seen at a lower angle than the
                        // camera target. Match each miniature to its own ray.
                        vec3 eyeRay=uEye-vGround;
                        // Perspective sees distant rows at a lower elevation.
                        // Continuous four-view interpolation avoids the radial
                        // sectors that nearest-angle selection produced here.
                        float horizontal=length(eyeRay.xz);
                        float viewYaw=horizontal>.0001?atan(eyeRay.x,eyeRay.z):uYaw;
                        float viewPitch=atan(eyeRay.y,max(horizontal,.0001));
                        // A small sprite sees the camera's own angles (fading in
                        // from 16 to 6 pixels): by its own ray, the view about the
                        // point under the camera turned through every direction,
                        // and its baked lighting drew wedges about that point.
                        float globalView = uGlobalViewPx > 0. ? 1. - smoothstep(uGlobalViewPx * .4, uGlobalViewPx, pixels / uPixelRatio) : 0.;
                        viewYaw += (mod(uYaw - viewYaw + 9.42477796, 6.28318531) - 3.14159265) * globalView;
                        viewPitch = mix(viewPitch, uPitch, globalView);
                        // Stretching a model changes both its apparent height
                        // and how much roof is visible. Select the equivalent
                        // capture elevation, rather than stretching the roof too.
                        float capturePitch=atan(sin(viewPitch),modelHeight*cos(viewPitch));
                        capturePitch=max(.08,capturePitch);
                        float projectedHeight=length(vec2(modelHeight*cos(viewPitch),sin(viewPitch)));
                        float azimuth=mod(viewYaw-facing+12.5663706,6.2831853)/.39269908;
                        float direction=floor(azimuth);vYawBlend=uFlat>.5?0.:fract(azimuth);
                        vec4 canonical=texelFetch(uMeta,metaCell(base,uAtlasGrid),0);
                        float canonicalTile=canonical.y;canonical.y=0.;
                        float mode=uStructure==0?aResource:0.;
                        bool hasMotion=uStructure!=0||style.a>0.||vMotion.y>.01||mode==7.;
                        vAnimated=uFlat<.5&&pixels/uPixelRatio>3.&&canonical.w>=2.&&hasMotion&&(mode==0.||mode==7.)?1.:0.;
                        // (Six baked elevations, Defence3Renderer3D.columnView: a 60 to 90 degree
                        // gap between the top two showed a tall tower as a pillar or a dot.)
                        float elevation=capturePitch<.35?(capturePitch-.08)/.27:capturePitch<.65?1.+(capturePitch-.35)/.30:capturePitch<.95?2.+(capturePitch-.65)/.30:capturePitch<1.22?3.+(capturePitch-.95)/.27:4.+(capturePitch-1.22)/.26;
                        float lastElevation=5.;
                        elevation=clamp(elevation,0.,lastElevation);
                        float lower=floor(elevation);
                        vPitchBlend=uFlat>.5?0.:fract(elevation);
                        float phase=uStructure==0?aType+(ghost?0.:uTime*(mode==7.?2.:10.)):uTime*.6;
                        float cycle=mod(phase,6.2831853)/6.2831853*8.;
                        vec3 f=vec3(vYawBlend,vPitchBlend,vAnimated>.5?fract(cycle):0.);
                        // A unit's views blended only near the middle between two (uViewSharp, Defence3Renderer3D.viewSharpen):
                        // four views of a small body weighted evenly didn't line up and drew it smeared, its owner's top and
                        // blue sides mixed into one paler colour next to its mesh (2026-12-13). Still continuous: no pop as
                        // the camera turns. (Structures' fields keep the even blend: one view each showed sectors.)
                        // Sharpen the viewing angles only. Clamping time held the
                        // wings still for two thirds of each animation interval.
                        if(uStructure==0&&uViewSharp>1.)f.xy=clamp((f.xy-.5)*uViewSharp+.5,0.,1.);
                        // Tiny poses are subpixel. Keep the existing sample budget there,
                        // then widen the blend continuously toward the mesh transition.
                        float timeSharp=mix(uViewSharp,1.,smoothstep(9.,15.,pixels/uPixelRatio));
                        f.z=clamp((f.z-.5)*timeSharp+.5,0.,1.);
                        // Keep production buildings and turrets legible between captures.
                        // Leave floor tiles and resource fields on the even blend.
                        bool raised = uStructure != 0 && aKind < 3.;
                        bool openFrame = raised && aKind != 0.;
                        if(raised) f.xy=smoothstep(vec2(.22),vec2(.78),f.xy);
                        // Tetrahedral interpolation uses four snapshots for
                        // direction, elevation AND animation, avoiding eight
                        // image pairs per fragment for an animated billboard.
                        vec3 first,second;
                        if(f.x>=f.y) {
                            if(f.y>=f.z){first=vec3(1,0,0);second=vec3(1,1,0);vViewWeights=vec4(1.-f.x,f.x-f.y,f.y-f.z,f.z);}
                            else if(f.x>=f.z){first=vec3(1,0,0);second=vec3(1,0,1);vViewWeights=vec4(1.-f.x,f.x-f.z,f.z-f.y,f.y);}
                            else {first=vec3(0,0,1);second=vec3(1,0,1);vViewWeights=vec4(1.-f.z,f.z-f.x,f.x-f.y,f.y);}
                        } else {
                            if(f.x>=f.z){first=vec3(0,1,0);second=vec3(1,1,0);vViewWeights=vec4(1.-f.y,f.y-f.x,f.x-f.z,f.z);}
                            else if(f.y>=f.z){first=vec3(0,1,0);second=vec3(0,1,1);vViewWeights=vec4(1.-f.y,f.y-f.z,f.z-f.x,f.x);}
                            else {first=vec3(0,0,1);second=vec3(0,1,1);vViewWeights=vec4(1.-f.z,f.z-f.y,f.y-f.x,f.x);}
                        }
                        vec4 layers=mod(direction+vec4(0.,first.x,second.x,1.),16.)+min(vec4(lastElevation),lower+vec4(0.,first.y,second.y,1.))*16.;
                        layers+=vAnimated>.5?canonical.w-2.+(mode==7.?768.:0.)+mod(floor(cycle)+vec4(0.,first.z,second.z,1.),8.)*96.:vec4(base+1.);
                        if(uFlat>.5)layers=vec4(base);
                        float grid=vAnimated>.5?uAnimGrid:uAtlasGrid;
                        // One view where blending four cannot show (the fragment
                        // shows one, vOneView): the flat view's is its canonical one
                        // (set below), a sprite of a few pixels its heaviest view.
                        // Three or four texture fetches fewer a unit.
                        bool oneView = uFlat > .5 || (vAnimated < .5 && pixels < uOneViewPx);
                        // (Each view's capture direction, 0 or 1 past floor(azimuth).)
                        vec4 yawOffset=vec4(0.,first.x,second.x,1.);
                        // (Each view's capture elevation band, 0-4.)
                        vec4 bands=min(vec4(lastElevation),lower+vec4(0.,first.y,second.y,1.));
                        if (oneView && uFlat < .5) {
                            float l = layers.x, w = vViewWeights.x, b = bands.x, o = yawOffset.x;
                            if (vViewWeights.y > w) { l = layers.y; w = vViewWeights.y; b = bands.y; o = yawOffset.y; }
                            if (vViewWeights.z > w) { l = layers.z; w = vViewWeights.z; b = bands.z; o = yawOffset.z; }
                            if (vViewWeights.w > w) { l = layers.w; b = bands.w; o = yawOffset.w; }
                            layers = vec4(l); vViewWeights = vec4(1.,0.,0.,0.); bands = vec4(b); yawOffset = vec4(o);
                        }
                        vec4 meta=uFlat>.5?canonical:vAnimated>.5?texelFetch(uAnimMeta,metaCell(layers.x,grid),0):texelFetch(uMeta,metaCell(layers.x,grid),0);
                        if(uFlat>.5)meta.w=canonicalTile;
                        vec4 nextMeta=oneView?meta:vAnimated>.5?texelFetch(uAnimMeta,metaCell(layers.y,grid),0):texelFetch(uMeta,metaCell(layers.y,grid),0);
                        vec4 metaC=oneView?meta:vAnimated>.5?texelFetch(uAnimMeta,metaCell(layers.z,grid),0):texelFetch(uMeta,metaCell(layers.z,grid),0);
                        vec4 metaD=oneView?meta:vAnimated>.5?texelFetch(uAnimMeta,metaCell(layers.w,grid),0):texelFetch(uMeta,metaCell(layers.w,grid),0);
                        bool canonicalOnly=uFlat>.5;
                        if(min(min(meta.w,nextMeta.w),min(metaC.w,metaD.w))<.5) {
                            layers=vec4(base);vAnimated=0.;meta=canonical;meta.w=canonicalTile;nextMeta=meta;metaC=meta;metaD=meta;canonicalOnly=true;
                        }
                        if(uFlat>.5){meta=canonical;meta.w=canonicalTile;nextMeta=meta;metaC=meta;metaD=meta;}
                        vLayer=layers.x;
                        vViewA=meta;vViewB=nextMeta;vViewC=metaC;vViewD=metaD;
                        // Each view as tall as the model is at this elevation: a
                        // view baked at its band's elevation shows the model as
                        // tall as there (a tall tower's 60 degree view a pillar,
                        // its top-down one a roof). Blended unscaled, the views'
                        // silhouettes did not line up and the picture jumped
                        // between them (a pillar to a dot past 75 degrees). The
                        // model as a box of its baked proportions: height
                        // h cos(e) + width sin(e) on the screen at elevation e.
                        vec4 viewScale=vec4(1.);
                        vViewGround=0.;vViewBox=vec3(0.);vViewBand=vec4(0.);
                        if(!canonicalOnly) {
                            float baked=bakedHW;
                            vec4 bandPitch=vec4(.08)+.27*clamp(bands,0.,1.)+.30*clamp(bands-1.,0.,1.)+.30*clamp(bands-2.,0.,1.)+.27*clamp(bands-3.,0.,1.)+.26*clamp(bands-4.,0.,1.);
                            float shown=baked*cos(capturePitch)+sin(capturePitch);
                            // (The ground's share of the picture's height: the baked box
                            // w sin(e) of h cos(e) + w sin(e); a pillar's parts stay put.)
                            vViewGround=sin(capturePitch)/max(shown,.001);
                            // A standing unit's height is not depth. At a low pitch
                            // interpolate the photographed poses without tipping
                            // the head around the feet. Restore yaw overhead.
                            // Posts and suspended signs extend beyond the footprint.
                            // Mapping them as a roof stretches them sideways at low pitch.
                            if (uStructure == 0 || openFrame) vViewGround *= smoothstep(.56,1.,sin(capturePitch));
                            viewScale=clamp(shown/max(baked*cos(bandPitch)+sin(bandPitch),vec4(.001)),vec4(.05),vec4(20.));
                            // (Structures: the catalog's width row is .94 of the
                            // style's scaleX, the pictures' unit footprint.)
                            if(uStructure!=0&&!openFrame&&uViewRemap!=0.){float wp=shapeHW.y/.94;vViewBox=vec3(baked*wp,wp,cos(capturePitch));vViewBand=bandPitch;}
                        }
                        vViewScale=viewScale;
                        // Each view turned to the model's own direction: a view is
                        // captured at a whole sixteenth of a turn, the model seen
                        // between two. From above a turn of the model is a turn of
                        // its picture; blended unturned, two views 22.5 degrees apart
                        // showed a tall tower's roof twice (sampleBakedView).
                        // (The view's capture direction past the model's: turned back by it. The
                        // other sign doubled the error: from above, rows of houses each
                        // turned their own way, four views blended into round blobs.)
                        vViewYaw=canonicalOnly||uFlat>.5?vec4(0.):(yawOffset-vYawBlend)*.39269908;
                        vViewSinE=sin(capturePitch);
                        vec2 cA=meta.yz*vec2(1.,viewScale.x),cB=nextMeta.yz*vec2(1.,viewScale.y),cC=metaC.yz*vec2(1.,viewScale.z),cD=metaD.yz*vec2(1.,viewScale.w);
                        vec2 center=cA*vViewWeights.x+cB*vViewWeights.y+cC*vViewWeights.z+cD*vViewWeights.w;
                        vec2 bounds=max(max(abs(cA-center)+meta.x*.5*vec2(1.,viewScale.x),abs(cB-center)+nextMeta.x*.5*vec2(1.,viewScale.y)),
                            max(abs(cC-center)+metaC.x*.5*vec2(1.,viewScale.z),abs(cD-center)+metaD.x*.5*vec2(1.,viewScale.w)));
                        // (Turned about the ground anchor, a view's picture reaches
                        // no farther from it than its farthest corner.)
                        if(any(notEqual(vViewYaw,vec4(0.)))) {
                            vec4 reach=vec4(length(cA)+length(meta.x*.5*vec2(1.,viewScale.x)),length(cB)+length(nextMeta.x*.5*vec2(1.,viewScale.y)),
                                length(cC)+length(metaC.x*.5*vec2(1.,viewScale.z)),length(cD)+length(metaD.x*.5*vec2(1.,viewScale.w)));
                            reach*=step(vec4(.0001),vViewWeights);
                            bounds=min(max(bounds,vec2(max(max(reach.x,reach.y),max(reach.z,reach.w))+length(center))),bounds*1.6);
                        }
                        meta.xyz=vec3(2.*max(bounds.x,bounds.y),center);
                        // Interpolate actual views in a common ground-anchored
                        // frame, rather than snapping and rotating one picture.
                        // Keep the established unit projection for every model.
                        // Height upgrades change the capture elevation and the
                        // local up axis, rather than enlarging the footprint.
                        float delta=uYaw-viewYaw;
                        vViewBasis=uFlat>.5?vec4(1.,0.,0.,1.):vec4(cos(delta),-sin(uPitch)*sin(delta),sin(viewPitch)*sin(delta),
                            (sin(uPitch)*sin(viewPitch)*cos(delta)+cos(uPitch)*cos(viewPitch))*projectedHeight);
                        mat2 basis=mat2(vViewBasis.xy,vViewBasis.zw);
                        meta.yz=basis*meta.yz;
                        meta.x*=max(abs(vViewBasis.x)+abs(vViewBasis.z),abs(vViewBasis.y)+abs(vViewBasis.w));
                        vFrameMeta=meta.xyz;
                        // All types at the same depth keep their type image.
                        // A small body must not turn into an owner-colour dot
                        // before a larger neighbour further from the camera.
                        // (Far in 2D too: its image, as 3D keeps it, never an
                        // owner-colour dot standing in for it.)
                        vLod = base > 0. && meta.w > .5 ? 1. : 0.;
                        // 2.5D / 3.5D: owner colours over its shape (mines keep theirs).
                        vTeam = uTeamOnly > .5 && !(uStructure != 0 && (aKind == 4. || aKind == 5.)) ? 1. : 0.;
                        // 3D views retain their physical footprint and material colors.
                        // Enlarged owner-colored dots made distant blocks brighter.
                        float markerPixels = (uFlat>.5?3.:.75) * uPixelRatio;
                        float spritePx = pixels*mix(1.,meta.x,vLod);
                        // (2D: a unit's picture the size its detailed one has (renderer.js get3DExact2DTexture: its body at its
                        // radius), the atlas drawing its body at a radius of 22 of 64: 1.35 times its estimated size, it was
                        // a fifth to a third larger, and every unit shrank at the switch to detail.)
                        if (uFlat > .5 && uStructure == 0 && vLod > .5) spritePx = aRadius * (64. / 22.) / uTile * tilePixels;
                        vSpriteExtent = clamp(vec2(spritePx),vec2(markerPixels),vec2(uPointMax-2.));
                        // (A unit holding a claim cell stands for the units under it:
                        // its sprite covers the cell, as theirs together did: two cells
                        // wide, so that wherever in its cell it stands it fills it and
                        // the holders next to it overlap (no black gaps between them).)
                        // (By the units it stands for: the area of their sprites
                        // together, up to two cells; alone it keeps its own size.)
                        if (claimHeld) vSpriteExtent = max(vSpriteExtent, vec2(uClaimSumOn != 0 ? min(sqrt(claimSum), uClaimCellPx * 2.) : uClaimCellPx * 2.));
                        // Fade rim coverage in above the marker range. Use CSS pixels
                        // just like the mesh cutoff, independent of resolution scale.
                        vRimShade = uStructure == 0 && uFlat < .5
                            ? smoothstep(5.,9.,pixels/uPixelRatio) : 0.;
                        // (Each sprite's own phase of the dither: overlapping small
                        // sprites cover a pixel as together they would, not all in
                        // the same few pixels.)
                        uint dh = uint(gl_VertexID) * 2654435761u + uint(uStructure) * 97u;
                        vDither = vec2(float((dh >> 27) & 3u), float((dh >> 22) & 3u));
                        // Far away in 2D a thing grows a little (a building up to 1.6 x uFarGrow,
                        // a unit uFarGrow; none from 8 / 20 pixels up): its picture's
                        // silhouette covers less than its tile, and a field of small
                        // things showed the dark ground between them.
                        {
                            float px0 = max(vSpriteExtent.x, vSpriteExtent.y) / uPixelRatio;
                            // (Buildings and floor things: their frame's transparent
                            // padding and tile edges let the ground show between them.
                            // Units look right as they are.)
                            // (2D: units too, and more: its flat pictures sit inside
                            // wider transparent margins, a panel's border inset and a
                            // unit's frame padding, and fell apart into dots far out.)
                            // (3D: none. Its structures' far pictures cover as their models do: grown, with the cuts
                            // above, a far field of mines went solid and brighter than near; units never grew in 3D.)
                            float share = uFlat > .5 ? (uStructure != 0 ? 1.6 : 1.) : 0.;
                            // (2D structures stay their tile's size down to ~8 pixels and
                            // grow only below that: grown from 20 pixels down they overlapped
                            // their neighbours at middle zooms, hard to build and select.)
                            float growEnd = uFlat > .5 ? (uStructure != 0 ? 8. : 20.) : 14.;
                            float grow = 1. + uFarGrow * share * (1. - smoothstep(3., growEnd, px0));
                            vSpriteExtent = min(vSpriteExtent * grow, vec2(uPointMax - 2.));
                        }
                        vSpriteSize = max(vSpriteExtent.x,vSpriteExtent.y);
                        // (A sprite of a few pixels: one pixel of margin, not two;
                        // the map's millions of units were 5x5-pixel points
                        // around 3-pixel pictures.)
                        gl_PointSize = ceil(vSpriteSize + (vSpriteSize < 8. ? 1. : 2.));
                        if (uDebug == 4 && uStructure == 0) gl_PointSize = 1.;
                        // One baked view where blending four cannot show: the
                        // flat view's four are one picture (weights 1, 0, 0, 0),
                        // and a 3D sprite of a few pixels (see the fragment).
                        // (3D always blends its four views: one nearest view for the
                        // small sprites drew radial sectors about the point under
                        // the camera, the view switching from sector to sector.)
                        vOneView = uFlat > .5 ? 1. : 0.;
                        // (A small claim holder: opaque over its cell, see the fragment.)
                        vHeld = claimHeld && vSpriteSize < 4. * uPixelRatio && (uClaimSumOn == 0 || claimSum > 1.5 * pixels * pixels) ? 1. : 0.;
                        // Keep the miniature's base on the unit's actual position.
                        if (uFlat < .5 && style.a > 0.) {
                            // Use the live instance hover phase until the marker takes over.
                            float bob = sin(uTime*2.2 + mod(aAlive*1.7,6.283185307179586))*.035;
                            vGround.y += style.a + bob*smoothstep(2.,6.,pixels/uPixelRatio);
                            gl_Position=uViewProjection*vec4(vGround,1.);
                        }
                        gl_Position.xy += meta.yz * vLod * pixels * 2. / uViewport * gl_Position.w;
                        vSpriteCenter = (gl_Position.xy / gl_Position.w * .5 + .5) * uViewport;
                        vDotScale = vSpriteExtent.x / max(pixels,markerPixels);
                        vCoverage = 1.; // A minimum-size marker remains visible at any zoom.
                        vWorldSprite = vec4(meta.yz*vLod*size,vSpriteExtent/max(tilePixels,.00001));
                        float shade = 1.-pow(1.-clamp(light,0.,1.),1.3)*.42;
                        if(ghost) shade *= .55;
                        vLight = shade;
                        vPaletteLayer = float(uStructure != 0 && (aKind == 4. || aKind == 5.) ? 0 : uOwnerLayers[clamp(int(aOwner)+1,0,8)]);
                        // (A building site as the building: renderer.js get3DConstructionAlpha.)
                        vColor = vec4(uColors[clamp(int(aOwner)+1,0,8)], 1.);
                        // Neutral resource tiles keep their material color even
                        // after the emblem becomes too small to resolve.
                        if(uStructure != 0 && aKind == 4.) vColor.rgb=aResource>0.?vec3(1.,.867,0.):vec3(.17,.158,0.);
                        if(uStructure != 0 && aKind == 5.) vColor.rgb=vec3(aResource>0.?.541:.333);
                        // A far 3D structure fills its tile: the pixels whose ground point is on its tile are its own, opaque,
                        // none overlapping and no gap between a field's tiles. In two steps by its tile's CSS pixels
                        // (uFieldFill: solid from .x to .y, flat from .z to .w): solid, its picture there darkened by the
                        // tile's share of gaps (their ground, uFillGround) to the tile's average brightness; then flat, the
                        // tile's average colour, below the pixels its details need. (The gaps between far mines are a
                        // fraction of a pixel: each pixel showed the ground or not by where its centre fell, a beat across
                        // the field, lines and arcs that swept as the camera moved; meshes the same with MSAA. 2D grows its
                        // far sprites, solid and brighter than near.)
                        // Canonical 2D panels already occupy 32px cells in the static atlas.
                        // Preserve the type mark as the tile's 3D surfaces average together.
                        float css = pixels / uPixelRatio;
                        vEmblem = vec4(0.);
                        if (uFlat < .5 && vTeam < .5 && vLod > .5 &&
                            (uStructure == 0 || aKind < 3.)) {
                            // Resolve fine equipment near the live mesh boundary.
                            // The coarse mips still filter subpixel motion at distance.
                            if (uStructure == 0) {
                                vEmblem.x = .65*smoothstep(2.,8.,css);
                                // Oblique views mix side and top colors most strongly.
                                vEmblem.y = .24*smoothstep(7.,9.,css)
                                    *smoothstep(.35,.58,vViewSinE)*(1.-smoothstep(.7,.95,vViewSinE));
                            }
                            vEmblem.w = .62 * (1.-smoothstep(3.,10.,css)) + .38 * (1.-smoothstep(6.,19.,css));
                            if (uStructure != 0 && css < 7. && canonicalTile > .5) {
                                int blockIndex = (int(canonicalTile+.5)-1)/3;
                                int pitch = int(uAtlasPixels/32.+.5);
                                vEmblem.xy = vec2(blockIndex%pitch,blockIndex/pitch)*32.;
                                vEmblem.z = 1. - smoothstep(2.,7.,css);
                            }
                        }
                        vFill = vec4(0.); vFillBody = vec3(0.); vFillT = 0.; vFlatT = 0.;
                        // A unit's flat representation is a body-colour dot. Its
                        // outside edge keeps the team tint while there is room.
                        if (uStructure == 0 && vEmblem.w > 0. && css < 7. && shape.b >= 0.) {
                            int rgb = int(shape.b);
                            vFillBody = vec3((rgb >> 16)&255,(rgb >> 8)&255,rgb&255)/255.;
                            vFlatT = 1.-smoothstep(1.75,7.,css);
                        }
                        if (uStructure != 0 && uFlat < .5 && uFieldFill.y > 0. && vLod > .5) {
                            float tileCss = tilePixels / uPixelRatio;
                            // Dense resources need seam coverage earlier. Keep independent
                            // buildings legible down to the actual six-pixel mesh cutoff.
                            vFillT = aKind < 3. ? 1.-smoothstep(3.,6.5,tileCss)
                                : 1. - smoothstep(uFieldFill.x, uFieldFill.y, tileCss);
                            vFlatT = 1. - smoothstep(uFieldFill.z, uFieldFill.w, tileCss);
                            if (vFillT > 0.) {
                                // Each view's picture over its cell (its alpha by the picture's area: the tile's share
                                // of it, a flat thing's tile sin(e) deep, .94 the pictures' unit), weighted as the
                                // fragment blends them.
                                vec4 avgA = viewAverage(vViewA.w), avgB = viewAverage(vViewB.w), avgC = viewAverage(vViewC.w), avgD = viewAverage(vViewD.w);
                                vec4 sum = avgA * vViewWeights.x + avgB * vViewWeights.y + avgC * vViewWeights.z + avgD * vViewWeights.w;
                                float mass = avgA.a * vViewA.x * vViewA.x * vViewScale.x * vViewWeights.x + avgB.a * vViewB.x * vViewB.x * vViewScale.y * vViewWeights.y
                                    + avgC.a * vViewC.x * vViewC.x * vViewScale.z * vViewWeights.z + avgD.a * vViewD.x * vViewD.x * vViewScale.w * vViewWeights.w;
                                float aTile = clamp(mass * uFillGain * .8836 / max(sin(capturePitch), .05), 0., 1.);
                                vFillBody = sum.rgb / max(sum.a, .001);
                                // (Team colours only: its owner's, as the fragment's texels.)
                                if (vTeam > .5) vFillBody = vColor.rgb * (.62 + .38 * dot(vFillBody, vec3(.3,.59,.11)));
                                vFill = vec4(mix(uFillGround, vFillBody, aTile), aTile);
                                // The point covers the tile.
                                float need = 0.;
                                for (int k = 0; k < 4; k++) {
                                    vec4 c = uViewProjection * vec4(p.x + (k == 0 || k == 3 ? -.5 : .5), 0., p.y + (k < 2 ? -.5 : .5), 1.);
                                    if (c.w <= 0.) continue;
                                    vec2 s = (c.xy / c.w * .5 + .5) * uViewport - vSpriteCenter;
                                    need = max(need, max(abs(s.x), abs(s.y)));
                                }
                                gl_PointSize = min(uPointMax, max(gl_PointSize, ceil(2. * need + 2.)));
                            }
                        }
                        // (columnDebug 5: a claim's losers drawn magenta, not culled.)
                        if (uDebug == 5 && claimLost) { vColor.rgb = vec3(1.,0.,1.); vLod = 0.; vTeam = 0.; }
                        // (columnDebug 6: by the claim read: green none (1), blue won, red another won,
                        // yellow a larger depth than its own (impossible), white outside the cells.)
                        if (uDebug == 6 && claimMine >= 0.) {
                            vColor.rgb = claimRead < -1.5 ? vec3(1.) : claimRead >= .9999999 ? vec3(0.,1.,0.) : !claimLost ? vec3(0.,.4,1.) : claimRead < claimMine ? vec3(1.,0.,0.) : vec3(1.,1.,0.);
                            vLod = 0.; vTeam = 0.;
                        }
                    }`, `#version 300 es
                    precision highp float;
                    precision highp int;
                    uniform int uStructure;
                    uniform int uDebug;
                    in vec4 vColor;
                    in float vCoverage;
                    flat in float vLayer;
                    flat in float vLayerNext;
                    flat in float vPitchBlend;
                    flat in vec4 vViewA,vViewB,vViewC,vViewD;
                    flat in vec3 vFrameMeta;
                    flat in float vYawBlend;
                    flat in float vAnimated;
                    flat in float vPaletteLayer;
                    flat in vec4 vViewWeights;
                    flat in vec4 vViewScale;
                    flat in vec4 vViewYaw;
                    flat in float vViewSinE;
                    flat in float vViewGround;
                    flat in vec3 vViewBox;
                    flat in vec4 vViewBand;
                    flat in vec4 vViewBasis;
                    flat in float vTeam;
                    in float vLod, vDotScale, vLight;
                    in float vModelBlend;
                    flat in vec2 vSpriteCenter;
                    flat in float vSpriteSize;
                    flat in vec2 vSpriteExtent;
                    flat in vec3 vGround;
                    flat in vec4 vWorldSprite;
                    flat in vec2 vMotion;
                    flat in float vOneView;
                    flat in float vHeld;
                    flat in float vRimShade;
                    flat in vec4 vEmblem;
                    flat in vec2 vDither;
                    flat in vec4 vFill;
                    flat in vec3 vFillBody;
                    flat in float vFillT, vFlatT;
                    uniform mat4 uViewProjection;
                    uniform mat4 uInverseViewProjection;
                    uniform vec2 uViewport;
                    uniform float uYaw, uPitch, uTime;
                    uniform highp sampler2DArray uSprites,uAnimSprites;
                    uniform float uAnimGrid,uAtlasPixels,uAnimPixels;
                    uniform float uAtlasGrid, uFlat, uCoverageFade, uStructEdge, uStructCore;
                    uniform bool uBlendBakedViews;
                    uniform int uBakedSampling;
                    uniform vec2 uSpriteMip;
                    uniform vec3 uFillGround;
                    out vec4 color;
                    // A pixel's ray on the ground (structures stand at 0), past the structure's centre, in tiles: the
                    // screen to ground homography of the frame (uGroundH, groundHomography).
                    uniform mat3 uGroundH;
                    uniform float uSeamBlur;
                    vec2 groundAt(vec2 frag) {
                        vec3 h = uGroundH * vec3(frag, 1.);
                        return h.xy / (abs(h.z) > 1e-12 ? h.z : 1e-12) - vGround.xz;
                    }
                    // The body along an axis up to u (tiles past a tile's centre): bodies of width s centred on whole tiles.
                    vec2 bodyCum(vec2 u, float s) {
                        vec2 k = floor(u + .5);
                        return k * s + clamp(u + .5 - k - .5 * (1. - s), 0., s);
                    }
                    vec4 sampleViewMip(vec2 origin,float cellSize,float pixels,vec2 coord,float mip) {
                        if (uFlat < .5 && uBakedSampling == 2) {
                            // Inspect the original capture without either mip
                            // reduction or bilinear reconstruction. Stay inside
                            // this view's atlas cell at its transparent borders.
                            ivec2 texel=ivec2(origin)+clamp(ivec2(floor(coord*cellSize)),ivec2(0),ivec2(int(cellSize)-1));
                            return vAnimated>.5?texelFetch(uAnimSprites,ivec3(texel,int(vPaletteLayer)),0)
                                :texelFetch(uSprites,ivec3(texel,int(vPaletteLayer)),0);
                        }
                        float inset=min(.5,.5*exp2(mip)/cellSize);
                        vec2 uv=(origin+clamp(coord,vec2(inset),vec2(1.-inset))*cellSize)/pixels;
                        vec4 texel=vAnimated>.5?textureLod(uAnimSprites,vec3(uv,vPaletteLayer),mip):textureLod(uSprites,vec3(uv,vPaletteLayer),mip);
                        return texel;
                    }
                    vec4 sampleView(float layer, vec2 coord, vec2 dx, vec2 dy) {
                        if(any(lessThan(coord,vec2(0.)))||any(greaterThan(coord,vec2(1.))))return vec4(0.);
                        float pixels=vAnimated>.5?uAnimPixels:uAtlasPixels;
                        // (In integers, as the vertex shader's metaCell: (layer - 1) / 3 in floats could land a block short.)
                        int code=int(layer+.5)-1,per=int(pixels/32.+.5),blockI=code/3;
                        float cellSize=32.*exp2(float(code-blockI*3));
                        vec2 origin=32.*vec2(float(blockI%per),float(blockI/per));
                        // Live diagnostic: compare the source capture with the
                        // displayed mip at exactly the same camera position.
                        if (uFlat < .5 && uBakedSampling != 0)
                            return sampleViewMip(origin,cellSize,pixels,coord,0.);
                        dx*=cellSize/pixels;dy*=cellSize/pixels;
                        float maxMip=min(5.,log2(cellSize)-2.);
                        float a=dot(dx,dx),b=dot(dx,dy),c=dot(dy,dy);
                        float major=.5*(a+c+sqrt((a-c)*(a-c)+4.*b*b)),minor=max(a*c-b*b,0.)/max(major,1e-12);
                        // (uSpriteMip.x: the footprint between its long axis (0) and the mean of both (1). Tilted, a
                        // picture's texels are foreshortened one way: the long axis alone blurred the other, a small
                        // body's owner colour mixed into its sides. .y: a bias.)
                        float footprint=sqrt(mix(major,sqrt(major*minor),uSpriteMip.x));
                        float mip=clamp(log2(max(1.,footprint*pixels))+uSpriteMip.y-.12*vEmblem.w-(uStructure == 0 ? vEmblem.x : (uFlat < .5 ? .42 : 0.)),0.,maxMip);
                        // Each mip has its own half-texel border. Clamping both
                        // to ceil(mip)'s border collapsed the finer image to its
                        // centre before it had faded out, creating bright blocks
                        // and abrupt bands whenever the footprint crossed a mip.
                        float lo=floor(mip),hi=min(maxMip,lo+1.);
                        return mix(sampleViewMip(origin,cellSize,pixels,coord,lo),sampleViewMip(origin,cellSize,pixels,coord,hi),fract(mip));
                    }
                    uniform float uViewTurn;
                    vec4 sampleBakedView(vec4 view,vec2 point,vec2 dx,vec2 dy,float viewScale,float yawDelta,float band) {
                        if (vViewBox.x > 0.) {
                            // Its view as the model is shown here, as a box of the
                            // baked proportions (height H, width W; the ground anchor
                            // at 0): the front face's foot at -W/2 sin(e), the roof's
                            // front edge H cos(e) above it, the roof W sin(e) deep.
                            // Each part to its own in the view's picture: the face by
                            // the cosines; the ground (about the anchor) and the roof
                            // (about its centre, H cos(e) up) as the planes they are,
                            // turned by the model's yaw past the view, by the sines.
                            // Scaled as a whole and turned about the anchor, a tall
                            // tower's roof from two views did not line up: from high
                            // above its picture was a smear of roof and body (a yellow
                            // blob, far out next to its model).
                            float se=max(vViewSinE,.05),ce=max(vViewBox.z,.02),sb=sin(band),cb=cos(band),hw=.5*vViewBox.y;
                            float a0=-hw*se,a1=vViewBox.x*ce+a0,b0=-hw*sb,cr=cb/ce;
                            float t=uViewTurn!=0.?yawDelta*uViewTurn:0.,c=cos(t),sn=sin(t);
                            // (A plane's point (x, v deep): y = y0 - v sin(e); turned by t.)
                            mat2 J=mat2(c,-sb*sn,sn/se,sb*c/se);
                            float y=point.y;
                            if (y<a0) {point=J*point;dx=J*dx;dy=J*dy;}
                            else if (y<a1) {point.y=b0+(y-a0)*cr;dx.y*=cr;dy.y*=cr;}
                            else {point=J*(point-vec2(0.,vViewBox.x*ce))+vec2(0.,vViewBox.x*cb);dx=J*dx;dy=J*dy;}
                        } else {
                            // (Its view scaled to the model's height here: vViewScale.)
                            vec2 unscale=vec2(1.,1./viewScale);point*=unscale;dx*=unscale;dy*=unscale;
                        }
                        if (vViewBox.x <= 0. && yawDelta != 0. && uViewTurn != 0.) {
                            // The view's picture turned by the model's yaw past it, a
                            // part at depth b = k v / sin(e) across the ground, k the
                            // ground's share of the picture (vViewGround: from above
                            // all of it; a pillar's parts stay put). F: the view's
                            // point to the shown one.
                            float c=cos(yawDelta*uViewTurn),s=sin(yawDelta*uViewTurn),e=max(vViewSinE,.05),k=vViewGround;
                            mat2 M=inverse(mat2(c,s*e,-s*k/e,1.+(c-1.)*k));
                            point=M*point;dx=M*dx;dy=M*dy;
                        }
                        vec2 coord=(point-view.yz)*vec2(1.,-1.)/max(view.x,.001)+.5;
                        float scale=vFrameMeta.x/max(view.x,.001);
                        return sampleView(view.w,coord,dx*scale*vec2(1.,-1.),dy*scale*vec2(1.,-1.));
                    }
                    void main() {
                        if (vColor.a <= 0. || (uDebug == 3 && uStructure == 0)) discard;
                        // Point rasterization rounds size to whole pixels. UVs
                        // anchored to the unrounded centre/extent stay stable
                        // during subpixel camera movement and continuous zoom.
                        vec2 coord = (gl_FragCoord.xy-vSpriteCenter)*vec2(1.,-1.)/vSpriteExtent+.5;
                        // (A far structure's own pixels: its pixel centre's ground point on its tile, see vFill.
                        // Half-open, so a pixel on the line between two tiles is one of theirs.)
                        bool owned = false;
                        // (Its body's share of the pixel: the pixel's ground footprint over its tile's body, a square
                        // of side sqrt(vFill.a) about the tile's centre, the gap round it; the field taken as
                        // periodic, one tile each. Box filtered by axis, the cumulative body along an axis
                        // bodyCum: a gap wider than a pixel stays a sharp seam, a narrower one blends to its share.)
                        float bodyCov = 1.;
                        vec2 tilePoint = vec2(0.);
                        if (vFillT > 0.) {
                            // (Its footprint by the screen derivatives: vFillT is the point's own, the quad uniform.)
                            vec2 g = groundAt(gl_FragCoord.xy), gx = dFdx(g), gy = dFdy(g);
                            tilePoint = g;
                            owned = all(greaterThanEqual(g, vec2(-.5))) && all(lessThan(g, vec2(.5)));
                            float s = sqrt(vFill.a);
                            vec2 h = max(.5 * uSeamBlur * (abs(gx) + abs(gy)), vec2(1e-4));
                            vec2 cov = (bodyCum(g + h, s) - bodyCum(g - h, s)) / (2. * h);
                            // (A seam under a pixel wide fades to its share by its width in pixels (gone flat, vFlatT):
                            // the box's ripple over a seam a fraction of a pixel wide was a faint beat.)
                            cov = mix(vec2(s), cov, smoothstep(.25, .75, (1. - s) / (2. * h)) * (1. - vFlatT));
                            bodyCov = cov.x * cov.y;
                        }
                        if (!owned && (any(lessThan(coord,vec2(0.))) || any(greaterThan(coord,vec2(1.))))) discard;
                        if (uFlat < .5) {
                            // Every depth belongs to this exact screen ray. Moving
                            // along the camera's forward vector changes the projected
                            // pixel in perspective and can put sprites behind the ground.
                            vec2 ndc = gl_FragCoord.xy / uViewport * 2. - 1.;
                            vec4 nearH = uInverseViewProjection * vec4(ndc,-1.,1.);
                            vec4 farH = uInverseViewProjection * vec4(ndc,1.,1.);
                            if (!(abs(nearH.w) > .0000001) || !(abs(farH.w) > .0000001)) discard;
                            vec3 origin = nearH.xyz / nearH.w;
                            vec3 ray = farH.xyz / farH.w - origin;
                            float rayLength = length(ray);
                            if (!(rayLength > .000001)) discard;
                            ray /= rayLength;
                            vec3 back = vec3(sin(uYaw)*cos(uPitch),sin(uPitch),cos(uYaw)*cos(uPitch));
                            float denominator = dot(ray,back);
                            if (!(abs(denominator) > .000001)) discard;
                            float distance = dot(vGround-origin,back) / denominator;
                            if (!(distance >= 0.) || distance > rayLength) discard;
                            vec3 world = origin + ray * distance;
                            float floorY = vGround.y + .002;
                            if (world.y < floorY) {
                                if (!(abs(ray.y) > .000001)) discard;
                                distance = (floorY-origin.y) / ray.y;
                                if (!(distance >= 0.) || distance > rayLength) discard;
                                world = origin + ray * distance;
                            }
                            vec4 clip = uViewProjection*vec4(world,1.);
                            if (!(clip.w > .0000001)) discard;
                            float spriteDepth = clip.z/clip.w*.5+.5;
                            // Ground depth is affine in screen space. A single
                            // gl_FragDepth is used by every covered MSAA sample,
                            // so it must precede the nearest ground sample across
                            // the whole pixel, not just the ground at its centre.
                            vec4 groundPlane = transpose(uInverseViewProjection) * vec4(0.,1.,0.,-vGround.y);
                            if (abs(groundPlane.z) > .0000001) {
                                float groundDepth = .5 - .5 * (dot(groundPlane.xy,ndc)+groundPlane.w) / groundPlane.z;
                                vec2 depthGradient = -groundPlane.xy / groundPlane.z / uViewport;
                                float halfPixelSpan = .5 * (abs(depthGradient.x)+abs(depthGradient.y));
                                // Eight representable steps in DEPTH_COMPONENT24
                                // also separate nearly coincident non-MSAA depths.
                                float nearestGroundDepth = groundDepth - halfPixelSpan - 8. / 16777215.;
                                spriteDepth = min(spriteDepth,nearestGroundDepth);
                            }
                            gl_FragDepth = clamp(spriteDepth,0.,1.);
                        } else gl_FragDepth = gl_FragCoord.z;
                        vec2 p = coord * 2. - 1.;
                        float edge = (uStructure == 0 ? length(p) : max(abs(p.x),abs(p.y))) * vDotScale;
                        float feather = max(fwidth(edge),.001);
                        float dotAlpha = (1.-smoothstep(1.-feather*.5,1.+feather*.5,edge))*vCoverage;
                        vec4 sprite = vec4(vColor.rgb,dotAlpha);
                        bool dotOnly = uStructure == 0 && vFlatT >= 1.;
                        if (vLod > 0. && !dotOnly) {
                            // Analytic gradients keep the mip level independent
                            // of which fragments survived the point-edge discard.
                            // Implicit derivatives there can change as a tiny
                            // sprite crosses pixel quads, even at constant zoom.
                            mat2 inverseBasis=inverse(mat2(vViewBasis.xy,vViewBasis.zw));
                            vec2 dx = inverseBasis*vec2(1. / vSpriteExtent.x,0.);
                            vec2 dy = inverseBasis*vec2(0.,1. / vSpriteExtent.y);
                            vec2 viewPoint=(coord-.5)*vec2(1.,-1.)*vFrameMeta.x+vFrameMeta.yz;
                            viewPoint=inverseBasis*viewPoint;
                            vec4 texel;
                            if ((uFlat < .5 && !uBlendBakedViews) || vOneView > .5) {
                                // Diagnostic: keep projection, mip selection and
                                // framing identical, but display one contributing
                                // capture instead of averaging unaligned details.
                                vec4 view=vViewA;float weight=vViewWeights.x,k=vViewScale.x,yd=vViewYaw.x,bd=vViewBand.x;
                                if(vViewWeights.y>weight){view=vViewB;weight=vViewWeights.y;k=vViewScale.y;yd=vViewYaw.y;bd=vViewBand.y;}
                                if(vViewWeights.z>weight){view=vViewC;weight=vViewWeights.z;k=vViewScale.z;yd=vViewYaw.z;bd=vViewBand.z;}
                                if(vViewWeights.w>weight){view=vViewD;k=vViewScale.w;yd=vViewYaw.w;bd=vViewBand.w;}
                                texel=sampleBakedView(view,viewPoint,dx,dy,k,yd,bd);
                            } else {
                                // Exact view and pose weights often collapse to one or two
                                // samples. Never drop a nonzero contribution during a turn.
                                vec4 a=vViewWeights.x>0.?sampleBakedView(vViewA,viewPoint,dx,dy,vViewScale.x,vViewYaw.x,vViewBand.x):vec4(0.);
                                vec4 b=vViewWeights.y>0.?sampleBakedView(vViewB,viewPoint,dx,dy,vViewScale.y,vViewYaw.y,vViewBand.y):vec4(0.);
                                vec4 c=vViewWeights.z>0.?sampleBakedView(vViewC,viewPoint,dx,dy,vViewScale.z,vViewYaw.z,vViewBand.z):vec4(0.);
                                vec4 d=vViewWeights.w>0.?sampleBakedView(vViewD,viewPoint,dx,dy,vViewScale.w,vViewYaw.w,vViewBand.w):vec4(0.);
                                texel=a*vViewWeights.x+b*vViewWeights.y+c*vViewWeights.z+d*vViewWeights.w;
                                // A small sprite covers what any of its views covers:
                                // averaged, two silhouettes that do not line up covered
                                // less between views than at a view (darker wedges).
                                // (Units only: a 3D structure's views are of one still model, their union a star
                                // around it that covered the ground between far fields of mines and walls.)
                                float small = uStructure != 0 && uFlat < .5 ? 0. : 1. - smoothstep(6., 16., vSpriteSize);
                                if (small > 0.) {
                                    vec4 w = step(vec4(.001), vViewWeights);
                                    float union_ = max(max(a.a * w.x, b.a * w.y), max(c.a * w.z, d.a * w.w));
                                    float a2 = mix(texel.a, max(texel.a, union_), small);
                                    texel = vec4(texel.rgb / max(texel.a, .001) * a2, a2);
                                }
                            }
                            // The atlas already contains final framebuffer colors.
                            texel.rgb /= max(texel.a,.001);
                            // (Team colours only: its owner's, shaded by the image.)
                            if (vTeam > .5) texel.rgb = vColor.rgb * (.62 + .38 * dot(texel.rgb, vec3(.3,.59,.11)));
                            // Premultiplied interpolation avoids dark fringes and
                            // gives continuous transitions down to subpixel dots.
                            float alpha = mix(dotAlpha,texel.a,vLod);
                            vec3 rgb = mix(vColor.rgb*dotAlpha,texel.rgb*texel.a,vLod);
                            sprite = vec4(rgb/max(alpha,.001),alpha);
                            // A claim holder of a few pixels stands for all the units of
                            // its cell, which together covered it: its picture's colour
                            // over the whole point (its coarse mip's average colour).
                            if (vHeld > .5) sprite.a = max(sprite.a, dotAlpha);
                            // (Far, vFill: over its own pixels opaque, its body (its picture, or flat its average
                            // colour) over its share of the pixel, the ground (uFillGround) over the rest; blended
                            // from the picture as premultiplied colours. Its picture past its tile near the ground (a
                            // flat thing's blurred edge over its neighbour's seam) gone; a tall one's body above stays.)
                            if (vFillT > 0.) {
                                vec3 body = mix(mix(vFillBody, sprite.rgb, smoothstep(.05, .5, sprite.a)), vFillBody, vFlatT);
                                vec3 fill = mix(uFillGround, body, bodyCov);
                                if (owned) {
                                    float a = mix(sprite.a, 1., vFillT);
                                    sprite = vec4(((1. - vFillT) * sprite.a * sprite.rgb + vFillT * fill) / max(a, .001), a);
                                // (Past its tile in the colour of the tile it is over (the seams there the same,
                                // periodic): over a neighbour no change, over the ground past a field a soft edge. In its
                                // own colour a row's tops over the row behind, where a sliver of them covered pixel
                                // centres, were faint light lines along the rows.)
                                } else sprite.rgb = mix(sprite.rgb, fill, vFillT);
                            }
                        }
                        if (vEmblem.w > 0. && !dotOnly) {
                            // Recover chroma lost to bilinear filtering without lifting
                            // the black outlines or changing neutral materials.
                            vec3 c = sprite.rgb;
                            float luma = dot(c,vec3(.299,.587,.114));
                            sprite.rgb = clamp(c + vEmblem.w * (.38*c*(c-luma) + (uStructure == 0 ? .12+vEmblem.y : -.025)*c*(1.-c)),0.,1.);
                            if (owned && vEmblem.z > 0.) {
                                // Ground-aligned so neighboring marks cannot cross tiles.
                                // Limit reduction to the 8px mip to keep the emblem's core.
                                vec2 uv = clamp(.5 + tilePoint*mix(.83,.46,vFlatT),vec2(.07),vec2(.93));
                                vec4 mark = textureLod(uSprites,vec3((vEmblem.xy+uv*32.)/uAtlasPixels,vPaletteLayer),2.);
                                vec3 emblem = mark.rgb + sprite.rgb*(1.-mark.a);
                                sprite.rgb = mix(sprite.rgb,emblem,vEmblem.z);
                            }
                        }
                        if (uStructure == 0 && vFlatT > 0.) {
                            // Keep the full marker at distance, with less overdraw
                            // while its coverage still combines with the silhouette.
                            float radius = 1.04 + .14*vFlatT;
                            float coverage = 1.-smoothstep(radius-.5*feather,radius+.5*feather,edge);
                            vec3 ink = mix(vFillBody,vColor.rgb,.52*smoothstep(.72,1.18,edge));
                            // Hold thin silhouettes longer before filling the marker.
                            float shapeMix = vFlatT*vFlatT;
                            float a = mix(sprite.a,coverage,shapeMix);
                            sprite = vec4(mix(sprite.rgb*sprite.a,ink*coverage,shapeMix)/max(a,.001),a);
                        }
                        if (uFlat < .5 && uStructEdge > .5) {
                            // 3D structures in two passes (drawFrameColumns): the picture's core (alpha uStructCore, .8,
                            // or more) opaque, its depth written; then its soft edges (under it) blended over what is
                            // there, depth tested, not written. A field's gaps and its tiles' edges blend to their
                            // coverage, the two half covered sides of a shared edge together. (A cut per pixel, the 4x4
                            // ordered one below 8 px or the half one above, made a far field of mines a speckle and its
                            // sub-pixel gaps broken dark lines that crawled as the camera moved, ground through the field.)
                            if (uStructEdge < 1.5 ? sprite.a < uStructCore : sprite.a >= uStructCore || sprite.a < .01) discard;
                            if (vColor.a < 1.) {
                                ivec2 p = ivec2(gl_FragCoord.xy) & ivec2(3);
                                int rank = ((p.x & 1) ^ (p.y & 1)) * 8 + (p.y & 1) * 4
                                    + (((p.x >> 1) & 1) ^ ((p.y >> 1) & 1)) * 2 + ((p.y >> 1) & 1);
                                if (vColor.a <= (float(rank) + .5) / 16.) discard;
                            }
                            color = vec4(sprite.rgb*vLight, uStructEdge < 1.5 ? 1. : sprite.a);
                        } else if (uFlat < .5) {
                            // Baked bodies are opaque. Alpha marks the silhouette,
                            // not a translucent surface that needs depth sorting.
                            // A small sprite's alpha is its coverage of the pixel (a
                            // coarse mip): cut at a 4x4 ordered threshold, so a pixel
                            // half covered shows half the time across its neighbours,
                            // not all or none (thin parts of rows of small things
                            // came out as moire lines, and small bodies faded at
                            // middle zoom). The plain cut from ~8 pixels up (a dither on
                            // bigger moving sprites shimmered).
                            // A half-alpha cut erodes narrow limbs after mip filtering.
                            // Retain a little more edge coverage on moving unit sprites.
                            float cut = uStructure == 0 ? .45 - .22*vRimShade : .5;
                            if (vSpriteSize < 8.) {
                                ivec2 q = (ivec2(gl_FragCoord.xy) + ivec2(vDither)) & ivec2(3);
                                int r = ((q.x & 1) ^ (q.y & 1)) * 8 + (q.y & 1) * 4 + (((q.x >> 1) & 1) ^ ((q.y >> 1) & 1)) * 2 + ((q.y >> 1) & 1);
                                // (3D structures stand still: the ordered cut to 8 pixels, its coverage the picture's alpha.
                                // The cut at a half from 4 pixels up kept a field's sub-pixel gaps covered (their blurred
                                // alpha over a half): far mines and floors went solid, up to ~40% brighter than near.)
                                cut = mix((float(r) + .5) / 16., cut, uStructure != 0 ? 0. : smoothstep(4., 8., vSpriteSize));
                            }
                            if (sprite.a < cut) discard;
                            // Keep intentional construction opacity without blending
                            // or sorting. A fixed 4x4 coverage pattern writes depth
                            // only at the pixels where the construction is visible.
                            if (vColor.a < 1.) {
                                ivec2 p = ivec2(gl_FragCoord.xy) & ivec2(3);
                                int rank = ((p.x & 1) ^ (p.y & 1)) * 8 + (p.y & 1) * 4
                                    + (((p.x >> 1) & 1) ^ ((p.y >> 1) & 1)) * 2 + ((p.y >> 1) & 1);
                                if (vColor.a <= (float(rank) + .5) / 16.) discard;
                            }
                            // A staff moving across a pixel should brighten gradually.
                            // Keep opaque depth and full contrast on the interior.
                            float shade = mix(1.,smoothstep(.23,.63,sprite.a),vRimShade);
                            color = vec4(sprite.rgb*vLight*shade,1.);
                        } else {
                            if (sprite.a < .015) discard;
                            color = vec4(sprite.rgb*vLight,sprite.a*vColor.a);
                        }
                    }`);
                this.columnUniforms = {};
                for (const n of ['AtlasPixels','AnimPixels','AnimGrid','AnimSprites','AnimMeta','ViewProjection','InverseViewProjection','Alpha','Tile','Scale','PixelRatio','Flat','LightNorm','Structure','Full','Player','Colors','OwnerLayers','Visibility','Detail','DetailS','DetailMask','Styles','Meta','Sprites','AtlasGrid','StyleWidth','Yaw','Pitch','Time','HeightScale','PointMax','Viewport','Eye','CoverageFade','BlendBakedViews','BakedSampling','SpriteMip','TeamOnly','Debug','Claim','ClaimMaxPx','OneViewPx','ClaimCellPx','GlobalViewPx','ClaimSum','ClaimSumOn','FarGrow','FieldFill','FillGain','FillGround','GroundH','SeamBlur','StructEdge','StructCore','ViewTurn','ViewRemap','ViewSharp','SelVP','SelView','SelMidPx','SelCss']) this.columnUniforms[n] = gl.getUniformLocation(this.columnProgram,'u'+n);
                this.columnStores = [{},{}];
                this.columnVisibilityTexture = createTexture(gl);
            }
        }
        // A frame's columns into the glyphs' buffer (once a frame; its VAO
        // bound after): the attributes of the column program, and for units
        // also `amount`, which the middle models read (_cmSlotTextures, which
        // reads whole rows: the buffer has a row's room past the last column).
        _columnStoreUpload(kind, F) {
            const gl = this.gl, S = this.columnStores[kind], structure = !kind;
            const fields = structure ? ['x','y','x','y',null,'energy','owner','flags','alive','kind',null,'angle','type','utype','vision','amount'] : ['x','y','px','py','r','energy','owner','flags','id','type',null,'facing','phase','prate','vision','mode'];
            // (maxEnergy: the 2D view's unit bars, drawUnitBars.)
            const extra = structure ? [] : ['amount', 'maxEnergy'];
            if (!S.buffer) { S.buffer=gl.createBuffer();S.vao=gl.createVertexArray(); }
            gl.bindVertexArray(S.vao);gl.bindBuffer(gl.ARRAY_BUFFER,S.buffer);
            // (A remembered view's structure frame changes in place: its
            // version, F.ver: renderer.js _structureRenderFrame.)
            if (S.frame !== F || S.fver !== F.ver) {
                S.fver = F.ver;
                // Allocate only the columns the GPU consumes, rather than
                // an entire UI/simulation frame (mostly unused holes).
                const offsets=new Map();let bytes=0;
                for(const name of fields.concat(extra)) if(name && !offsets.has(name) && F[name]) {
                    offsets.set(name,bytes);bytes=Math.ceil((bytes+F.cap*F[name].BYTES_PER_ELEMENT)/4)*4;
                }
                bytes += 16384 * 4;
                // Units: only the blocks of slots changed since the frame the
                // buffer holds, when the frame says which (presentation_worker.js
                // markDirty: a full upload was ~11 MB a tick at 100k a team).
                // Structures the same way: the live ones by the blocks each column
                // changed in (presentation_worker.js structFrame), the remembered
                // ones (Team + history) by the rows changed in place
                // (visibility_history.js _historyDirty).
                // (Defence3Renderer3D.partialColumnUploads = false: whole columns, for comparisons.)
                const D = Defence3Renderer3D.partialColumnUploads !== false && F.dirty;
                let since = D && S.stream === D.stream && S.cap === F.cap && S.seq < D.seq ? S.seq : -1;
                if (!S.bytes || S.bytes < bytes) { S.bytes=bytes;gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.DYNAMIC_DRAW);since=-1; }
                // (Which 1024-slot chunks were written since the column textures' last copy: units' _cmSlotTextures,
                // structures' _cmStructTextures.)
                { const nc = (F.cap >> 10) + 1; if (!S.chunkDirty || S.chunkDirty.length !== nc) { S.chunkDirty = new Uint8Array(nc); S.allDirty = true; } }
                // (Units' uploads counted: columnUploadStats.)
                const stats = !structure ? this.columnUploadStats || (this.columnUploadStats = { frames: 0, full: 0, bytes: 0, calls: 0, ms: 0 }) : { frames: 0, full: 0, bytes: 0, calls: 0, ms: 0 }, t0 = performance.now();
                stats.frames++;
                // (Units: by what is near the view, _columnStoreUploadNear; the blocks held per column and block.)
                const near = !structure && D && Defence3Renderer3D.nearColumnUploads !== false;
                if (near && !(S.held && S.held.length === D.cols.length * D.nb)) since = -1;
                if (since >= 0 && near && S.held && S.held.length === D.cols.length * D.nb) this._columnStoreUploadNear(S, F, D, offsets, stats);
                else if (since >= 0) this._columnStoreUploadChanged(F, D, since, offsets, stats, S);
                else { stats.full++; S.allDirty = true; }
                if (near && since < 0) {
                    // (All of it uploaded below: held as of this frame, anywhere.)
                    if (!S.held || S.held.length !== D.cols.length * D.nb) { S.held = new Int32Array(D.cols.length * D.nb); S.hb = new Float32Array(D.nb * 4); S.hc = new Int16Array(D.nb * 4); S.vis = new Int32Array(D.nb); S.visStamp = 0; S.prevVis = new Int32Array(D.nb); S.prevN = 0; S.nearVis = new Int32Array(D.nb); }
                    S.held.fill(D.seq); S.hc.fill(-32768); S.cc = null; S.saF = null; S.hb.fill(Infinity); for (let b = 0; b < D.nb; b++) { S.hb[b * 4] = -Infinity; S.hb[b * 4 + 1] = -Infinity; }
                    S.prevN = 0; S.nearKey = null;
                } else if (!near) S.held = null;
                const seen = new Set();
                for (let i=0;i<fields.length;i++) {
                    const name=fields[i];
                    if (!name) {gl.disableVertexAttribArray(i);gl.vertexAttrib1f(i,1);continue;}
                    const a=F[name], type=a instanceof Float32Array?gl.FLOAT:a instanceof Int32Array?gl.INT:a instanceof Int16Array?gl.SHORT:gl.UNSIGNED_BYTE;
                    const offset=offsets.get(name);
                    if (since < 0 && !seen.has(name)) {gl.bufferSubData(gl.ARRAY_BUFFER,offset,a.subarray(0,F.n));seen.add(name);stats.bytes+=F.n*a.BYTES_PER_ELEMENT;stats.calls++;}
                    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,1,type,false,0,offset);
                }
                if (since < 0) for (const name of extra) if (!seen.has(name) && offsets.has(name)) { gl.bufferSubData(gl.ARRAY_BUFFER,offsets.get(name),F[name].subarray(0,F.n)); seen.add(name);stats.bytes+=F.n*F[name].BYTES_PER_ELEMENT;stats.calls++; }
                S.stream = D ? D.stream : null; S.seq = D ? D.seq : -1; S.cap = F.cap;
                stats.ms += performance.now() - t0;
                S.frame=F;
                S.maskVersion=-1;
                // (Where each column lies: the selection mask draws from
                // the same buffer, drawSelectionMask.)
                S.offsets=offsets;
                S.angleRev=F.angleRev?Atomics.load(F.angleRev,0):-1;
            } else if (!structure && S.held && F.dirty && S.offsets) {
                // (The same frame, the view moved: blocks come near it that were left behind.)
                const stats = this.columnUploadStats || (this.columnUploadStats = { frames: 0, full: 0, bytes: 0, calls: 0, ms: 0 }), t0 = performance.now();
                this._columnStoreUploadNear(S, F, F.dirty, S.offsets, stats);
                stats.ms += performance.now() - t0;
            } else if (structure && F.angleRev && S.offsets && S.offsets.has('angle')) {
                // Turrets turned since (the table's angles are live:
                // sim_frame_world.js pageApplyStructures): that column alone.
                const rev=Atomics.load(F.angleRev,0);
                if (S.angleRev!==rev) { S.angleRev=rev; gl.bufferSubData(gl.ARRAY_BUFFER,S.offsets.get('angle'),F.angle.subarray(0,F.n)); S.angleDirty = true; }
            }
            return S;
        }
        // The runs of blocks changed after frame `since` (its buffer bound to
        // ARRAY_BUFFER, holding that frame); runs apart by up to
        // columnUploadGapBytes apart or less as one (a call costs about 2 KB). (px / py
        // copied on the GPU from the last frame's x / y, in the same buffer,
        // took Edge from ~100 to ~37 FPS: ANGLE's copies through its staging
        // buffer wait for the GPU. They are uploaded as any column.)
        // The changed blocks of the units' columns near the view only (S.held: per column and block, the frame seq the
        // buffer holds it as of; S.hb: per block, the box of the positions it holds, tiles). A block is near when a
        // unit of the frame is in one of the frame's 16-tile buckets near the view (renderBuckets) or what the buffer
        // holds of it is (its box): one held behind is never drawn where its units are no longer. When most of the map is near: every changed block, as
        // before (boxes unknown: near). In a close view of a battle the uploads were ~8 MB a tick, nearly all of it
        // off screen (2026-11-23).
        _columnStoreUploadNear(S, F, D, offsets, stats) {
            const gl = this.gl, B = D.block, nb = D.nb, n = F.n, used = Math.min(nb, Math.ceil(n / B)), ST = D.stamps, H = S.held, cols = D.cols, seq = D.seq;
            const RB = F.renderBuckets, M = this.tmpViewProjection;
            // (The same frame from the same view as the last time: nothing new is near.)
            if (M) {
                const K = S.nearM || (S.nearM = new Float32Array(16));
                let same = S.nearF === F && S.nearSeq === seq;
                for (let i = 0; same && i < 16; i++) same = K[i] === M[i];
                if (same) return;
                K.set(M); S.nearF = F; S.nearSeq = seq;
            }
            // Which blocks are near (vis[b] === stamp), the bucket test first: a box (tiles, y up to 4) against the clip volume.
            const stamp = ++S.visStamp, vis = S.vis, hb = S.hb;
            let all = !RB || !RB.head || !M;
            // (A new frame with the camera in motion: also the blocks the view comes over before the next one, by the
            // motion since the last (held for a few frames: a flick stops at its turns). Any upload between two frames
            // costs the GPU several ms however small (the driver's copies of the whole buffer), so a flick in a 250k
            // battle drew 75 FPS instead of 100 (2026-12-18). What is missed here comes up at its view, as always.)
            const ahead = S.ahead || (S.ahead = { turn: 0, pan: 0, zoom: 0 }), moved = this.viewMotion;
            let reach = null;
            if (moved && (S.aheadF !== F || S.aheadSeq !== seq)) {
                S.aheadF = F; S.aheadSeq = seq;
                for (const k of ['turn', 'pan', 'zoom']) { const v = Math.max(moved[k], ahead[k] * .6); ahead[k] = v > .01 ? v : 0; moved[k] = 0; }
                if (!all && Defence3Renderer3D.uploadAhead !== false && (ahead.turn || ahead.pan || ahead.zoom)) reach = this._viewReach(M, moved, ahead, RB);
            }
            const near = (x0, z0, x1, z1) => {
                const x = (x0 + x1) * .5, z = (z0 + z1) * .5, rx = (x1 - x0) * .5 + 16, rz = (z1 - z0) * .5 + 16, hy = 4;
                const w = M[3] * x + M[11] * z + M[15], dw = rx * Math.abs(M[3]) + rz * Math.abs(M[11]) + hy * Math.abs(M[7]);
                if (w + dw <= 0) return false;
                const cx = M[0] * x + M[8] * z + M[12], dx = rx * Math.abs(M[0]) + rz * Math.abs(M[8]) + hy * Math.abs(M[4]);
                if (Math.abs(cx) > w + dw + dx) return false;
                const cy = M[1] * x + M[9] * z + M[13], dy = rx * Math.abs(M[1]) + rz * Math.abs(M[9]) + hy * Math.abs(M[5]);
                return Math.abs(cy) <= w + dw + dy;
            };
            const T = (RB && RB.tile) || (typeof TILE === 'number' ? TILE : 32), X = F.x, Y = F.y, PX = F.px, PY = F.py, id = F.id;
            // (Which 16-tile cells are near, as prefix sums over the grid: a block's box is near when a near cell
            // overlaps it, four reads. A cell holding a point of the box that the test accepts is accepted itself, so
            // no box the frustum test would take is missed; boxes merely touching near cells add bytes, never holes.)
            let cw = 0, chh = 0, PS = null;
            if (!all) {
                // (Most of the map near: every changed block, no boxes. By the buckets' cells alone.)
                const cols16 = RB.columns, rows16 = RB.rows, cells = cols16 * rows16, head = RB.head, motion = RB.motion, pad = (F.renderMotionPad || 0) / T;
                cw = cols16; chh = rows16;
                PS = S.nearPS && S.nearPS.length === (cols16 + 1) * (rows16 + 1) ? S.nearPS : (S.nearPS = new Int32Array((cols16 + 1) * (rows16 + 1)));
                let nonEmpty = 0, hit = 0;
                // (A cell's test as near() has it for the box (gx, gz)-(gx + 16, gz + 16): its extents the same for
                // every cell, its centre's w / cx / cy affine in the cell: added along a row.)
                const ex = 24, ez = 24, aw = ex * Math.abs(M[3]) + ez * Math.abs(M[11]) + 4 * Math.abs(M[7]);
                const ax = ex * Math.abs(M[0]) + ez * Math.abs(M[8]) + 4 * Math.abs(M[4]), ay = ex * Math.abs(M[1]) + ez * Math.abs(M[9]) + 4 * Math.abs(M[5]);
                const sw = 16 * M[3], sx = 16 * M[0], sy = 16 * M[1];
                for (let r = 0; r < rows16; r++) {
                    let rowSum = 0;
                    const o = (r + 1) * (cols16 + 1), op = r * (cols16 + 1), z = r * 16 + 8;
                    let w = M[3] * 8 + M[11] * z + M[15], cx = M[0] * 8 + M[8] * z + M[12], cy = M[1] * 8 + M[9] * z + M[13];
                    for (let q = 0; q < cols16; q++, w += sw, cx += sx, cy += sy) {
                        const c = r * cols16 + q, gx = q * 16, gz = r * 16, lim = w + aw;
                        if (lim > 0 && Math.abs(cx) <= lim + ax && Math.abs(cy) <= lim + ay) rowSum++;
                        else if (reach !== null && this._cellNearAhead(M, gx + 8 - moved.cx, gz + 8 - moved.cz, moved, reach)) rowSum++;
                        PS[o + q + 1] = PS[op + q + 1] + rowSum;
                        if (head[c] < 0) continue;
                        nonEmpty++;
                        const m = Math.max(motion[c], pad);
                        if (near(gx - m, gz - m, gx + 16 + m, gz + 16 + m)) hit++;
                    }
                }
                if (hit * 2 > nonEmpty) all = true;
            }
            // The near blocks among the changed ones (only those can need an upload): by what the buffer holds of
            // them (their held box) or what the frame has (their box now, made once a frame, cached). A walk over the
            // units of the near buckets was ~5.8 ms a frame in a tilted view of a 1M battle.
            const cb = S.cb && S.cb.length >= nb * 4 ? S.cb : (S.cb = new Float32Array(nb * 4)), cbGen = S.cbGen && S.cbGen.length >= nb ? S.cbGen : (S.cbGen = new Int32Array(nb));
            if (S.cbFrame !== F) { S.cbFrame = F; S.cbG = (S.cbG | 0) + 1; }
            const gen = S.cbG, mpad = 1 + (F.renderMotionPad || 0) / T;
            const DB = D.boxes && D.boxes.length >= used * 4 ? D.boxes : null;
            const boxNow = b => {
                if (cbGen[b] === gen) return;
                cbGen[b] = gen;
                let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
                // (The presentation's box of the block (pres_fill.rs block_box): no pass over its slots here.)
                if (DB) { const o = b * 4; x0 = DB[o]; z0 = DB[o + 1]; x1 = DB[o + 2]; z1 = DB[o + 3]; }
                else
                for (let s = b * B, e = Math.min(n, s + B); s < e; s++) {
                    if (id[s] < 0) continue;
                    const ax = X[s], az = Y[s], bx = PX[s], bz = PY[s];
                    if (ax < x0) x0 = ax; if (ax > x1) x1 = ax; if (bx < x0) x0 = bx; if (bx > x1) x1 = bx;
                    if (az < z0) z0 = az; if (az > z1) z1 = az; if (bz < z0) z0 = bz; if (bz > z1) z1 = bz;
                }
                const o = b * 4;
                if (!(x0 <= x1)) { cb[o] = 1e9; cb[o + 1] = 1e9; cb[o + 2] = 1e9; cb[o + 3] = 1e9; } // (none live: nowhere)
                else { cb[o] = x0 / T - mpad; cb[o + 1] = z0 / T - mpad; cb[o + 2] = x1 / T + mpad; cb[o + 3] = z1 / T + mpad; }
            };
            let NL = S.nearList && S.nearList.length >= nb ? S.nearList : (S.nearList = new Int32Array(nb));
            let nn = 0;
            const ncols = cols.length;
            if (!all) {
                // (Near first (by the held box, or the box now), then stale in some column: the near ones are few. A
                // pass over every column's stamps of every block was most of this function's time in a close view.)
                // (Inline, cells by truncation: below 0 is clamped to 0 as floor would be; a box wholly below the
                // grid reads cell 0 at worst, near more often, never less.)
                // (The boxes as 16-tile cell rectangles: the held ones (S.hc) kept as blocks go up, the frame's (S.cc)
                // made once a frame. A frame of camera motion only read them: the boxes again at every view were ~0.85
                // ms a frame of an orbit at 446k units, 2026-11-24.)
                const W = cw + 1, cmax = cw - 1, rmax = chh - 1, HC = S.hc;
                const CC = this._columnBoxCells(S, F, seq, used, nb, boxNow, cb, DB, T, mpad, cbGen, gen), SA = this._columnStaleBlocks(S, F, D, used, nb);
                for (let b = 0; b < used; b++) {
                    // (Up to date in every column (2): nothing to upload, near or not. Not yet known (0): found out when near.)
                    const sa = SA[b];
                    if (sa === 2) continue;
                    const o = b * 4;
                    let ok = HC[o] === -32768;
                    if (!ok) {
                        let a = HC[o], bz = HC[o + 1], c = HC[o + 2], d = HC[o + 3];
                        if (a <= c && bz <= d && c >= 0 && d >= 0 && a <= cmax && bz <= rmax) {
                            if (a < 0) a = 0; if (bz < 0) bz = 0; if (c > cmax) c = cmax; if (d > rmax) d = rmax;
                            ok = PS[(d + 1) * W + c + 1] - PS[bz * W + c + 1] - PS[(d + 1) * W + a] + PS[bz * W + a] > 0;
                        }
                    }
                    if (!ok) {
                        let a = CC[o], bz = CC[o + 1], c = CC[o + 2], d = CC[o + 3];
                        if (a <= c && bz <= d && c >= 0 && d >= 0 && a <= cmax && bz <= rmax) {
                            if (a < 0) a = 0; if (bz < 0) bz = 0; if (c > cmax) c = cmax; if (d > rmax) d = rmax;
                            ok = PS[(d + 1) * W + c + 1] - PS[bz * W + c + 1] - PS[(d + 1) * W + a] + PS[bz * W + a] > 0;
                        }
                    }
                    if (!ok) continue;
                    if (sa === 0) { this._columnStaleAgain(S, D, b, nb); if (SA[b] === 2) continue; }
                    vis[b] = stamp; NL[nn++] = b;
                }
                // (Near blocks a few apart joined: the blocks between listed too, so a column's runs go through them
                // (every column uploads the listed blocks it holds stale: what each holds stays one frame's). Apart, a
                // zoom in from far listed thousands of scattered blocks: ~12k bufferSubData calls of ~600 bytes in
                // 100 ms, the GPU process's WebGL work ~180 ms of a 315 ms frame. Up to columnUploadGapBytes of 4-byte
                // values between, as the runs' own gap.)
                const fillGap = Math.floor(Math.max(0, Defence3Renderer3D.columnUploadGapBytes | 0) / (B * 4));
                if (fillGap > 0 && nn > 1) {
                    const N2 = S.nearList2 && S.nearList2.length >= nb ? S.nearList2 : (S.nearList2 = new Int32Array(nb));
                    let m = 0;
                    for (let j = 0; j < nn; j++) {
                        const b = NL[j];
                        if (m > 0) { const p = N2[m - 1]; if (b - p - 1 <= fillGap) for (let x = p + 1; x < b; x++) { vis[x] = stamp; N2[m++] = x; } }
                        N2[m++] = b;
                    }
                    if (m !== nn) { S.nearList2 = NL; S.nearList = N2; NL = N2; nn = m; }
                }
            }
            // The stale ones among them (all: every block), uploaded in runs per column. (The columns only the middle
            // models read are left for _columnStoreUploadDeferred, which runs when some are drawn: in 2D and far views
            // none are, and prate / amount were ~1.7 of ~10.7 MB a tick of a far view.)
            const gapBytes = Math.max(0, Defence3Renderer3D.columnUploadGapBytes | 0), calls0 = stats.calls;
            const DEF = Defence3Renderer3D.deferModelColumns !== false ? Defence3Renderer3D.MODEL_ONLY_COLUMNS : null;
            S.nearN = nn; S.nearAll = all;
            for (let c = 0; c < ncols; c++) {
                const off = offsets.get(cols[c]), a = F[cols[c]];
                if (off === undefined || !a || (DEF && DEF.includes(cols[c]))) continue;
                const base = c * nb, bpe = a.BYTES_PER_ELEMENT, gap = Math.floor(gapBytes / (B * bpe));
                // (A run only over near blocks: a block uploaded is brought up to date in every column at once, so what
                // it holds is one frame's and its box is that frame's. One swept into the x run but not the id run held
                // a dead unit as live where its box did not look.)
                if (all) {
                    for (let b = 0; b < used;) {
                        if (ST[base + b] <= H[base + b]) { b++; continue; }
                        let e = b + 1, k = e;
                        while (k < used && k - e <= gap) { if (ST[base + k] > H[base + k]) e = k + 1; k++; }
                        const s0 = b * B, s1 = Math.min(n, e * B);
                        gl.bufferSubData(gl.ARRAY_BUFFER, off + s0 * bpe, a, s0, s1 - s0);
                        stats.bytes += (s1 - s0) * bpe; stats.calls++; this._colDirty(S, s0, s1);
                        for (let x = b; x < e; x++) { H[base + x] = seq; vis[x] = stamp; }
                        b = e;
                    }
                    continue;
                }
                // (Over the near list, in block order: a run continues through listed blocks next to each other.)
                for (let j = 0; j < nn;) {
                    const b = NL[j];
                    if (ST[base + b] <= H[base + b]) { j++; continue; }
                    let e = b + 1, je = j + 1, k = j + 1;
                    while (k < nn && NL[k] === NL[k - 1] + 1 && NL[k] - e <= gap) { if (ST[base + NL[k]] > H[base + NL[k]]) { e = NL[k] + 1; je = k + 1; } k++; }
                    const s0 = b * B, s1 = Math.min(n, e * B);
                    gl.bufferSubData(gl.ARRAY_BUFFER, off + s0 * bpe, a, s0, s1 - s0);
                    stats.bytes += (s1 - s0) * bpe; stats.calls++; this._colDirty(S, s0, s1);
                    for (let x = b; x < e; x++) H[base + x] = seq;
                    j = je;
                }
            }
            // The boxes of the blocks uploaded: what they hold now (all: unknown, near). (Every near stale block is
            // uploaded in each column it is stale in, so the near list is the blocks uploaded.)
            if (all) {
                for (let b = 0; b < used; b++) { if (vis[b] !== stamp) continue; const o = b * 4; hb[o] = -Infinity; hb[o + 1] = -Infinity; hb[o + 2] = Infinity; hb[o + 3] = Infinity; S.hc[o] = -32768; }
            } else {
                const CC = S.cc;
                for (let j = 0; j < nn; j++) {
                    const b = NL[j], o = b * 4;
                    boxNow(b);
                    hb[o] = cb[o]; hb[o + 1] = cb[o + 1]; hb[o + 2] = cb[o + 2]; hb[o + 3] = cb[o + 3];
                    S.hc[o] = CC[o]; S.hc[o + 1] = CC[o + 1]; S.hc[o + 2] = CC[o + 2]; S.hc[o + 3] = CC[o + 3];
                }
            }
            stats.near = (stats.near | 0) + (all ? 0 : 1);
            if (stats.calls !== calls0) S.uploadGen = (S.uploadGen | 0) + 1;
            if (S.sa && S.saF === F) {
                if (all) { for (let b = 0; b < used; b++) if (vis[b] === stamp) this._columnStaleAgain(S, D, b, nb); }
                else for (let j = 0; j < nn; j++) this._columnStaleAgain(S, D, NL[j], nb);
            }
        }
        // What the view may come over before the next frame (_cellNearAhead): the turns to try, every ~.2 radians to both
        // sides (their cosines and sines), and how far from its target the view reaches at any turn: ring by ring
        // outwards to the first one that no turn brings near. (Every cell of the map at every turn was ~4 ms a tick.)
        _viewReach(M, V, ahead, RB) {
            const A = this.viewReach || (this.viewReach = { n: 0, cos: new Float64Array(33), sin: new Float64Array(33), grow: 0, pad: 0, r2: 0, whole: false });
            const t = Math.min(Math.PI, ahead.turn * 1.25), steps = Math.ceil(t / .2);
            const tries = (span, k) => { A.n = 2 * k + 1; for (let j = -k; j <= k; j++) { A.cos[j + k] = Math.cos(k ? j * span / k : 0); A.sin[j + k] = Math.sin(k ? j * span / k : 0); } };
            A.pad = 28 + ahead.pan * 1.25; A.whole = false; A.r2 = Infinity;
            let rings = 0;
            tries(Math.PI, 16); A.grow = Math.PI / 32 + ahead.zoom * 1.25;
            // (A ring's cells as one at its outer edge, grown by its width.)
            A.pad += 16;
            for (const most = Math.ceil(Math.hypot(RB.columns, RB.rows)) + 1; rings < most && this._cellNearAhead(M, (rings + 1) * 16, 0, V, A); rings++);
            A.pad -= 16;
            A.r2 = (rings * 16) ** 2;
            A.whole = t >= Math.PI;
            tries(t, steps); A.grow = (steps ? t / steps * .5 : 0) + ahead.zoom * 1.25;
            return A;
        }
        // Whether the 16-tile cell whose centre lies (dx, dz) from the view's target is near the view anywhere on the
        // camera's way to the next frame: the view turned about its target is the cell turned about it the other way,
        // the cell grown by what lies between two tries, by the pan and by the zoom.
        _cellNearAhead(M, dx, dz, V, A) {
            const r2 = dx * dx + dz * dz;
            if (r2 > A.r2) return false;
            if (A.whole) return true;
            const e = A.pad + Math.sqrt(r2) * A.grow;
            const aw = e * (Math.abs(M[3]) + Math.abs(M[11])) + 4 * Math.abs(M[7]);
            const ax = e * (Math.abs(M[0]) + Math.abs(M[8])) + 4 * Math.abs(M[4]), ay = e * (Math.abs(M[1]) + Math.abs(M[9])) + 4 * Math.abs(M[5]);
            for (let j = 0; j < A.n; j++) {
                const c = A.cos[j], s = A.sin[j], px = V.cx + dx * c - dz * s, pz = V.cz + dx * s + dz * c;
                const lim = M[3] * px + M[11] * pz + M[15] + aw;
                if (lim > 0 && Math.abs(M[0] * px + M[8] * pz + M[12]) <= lim + ax && Math.abs(M[1] * px + M[9] * pz + M[13]) <= lim + ay) return true;
            }
            return false;
        }
        // Per block, as of the frame: whether some column holds an older frame's values than the frame's (1), none (2),
        // or not known yet (0: a new frame), found out for a block the near pass looks at and kept as blocks go up
        // (_columnStaleAgain). A frame of camera motion skips the blocks at 2 before any test. (All of them at every
        // frame, a column at a time, was ~0.5 ms a tick frame at 8k blocks.)
        _columnStaleBlocks(S, F, D, used, nb) {
            let SA = S.sa;
            if (SA && SA.length >= nb && S.saF === F && S.saSeq === D.seq && S.saN >= used) return SA;
            if (!SA || SA.length < nb) SA = S.sa = new Uint8Array(nb);
            SA.fill(0, 0, used);
            S.saF = F; S.saSeq = D.seq; S.saN = used;
            return SA;
        }
        _columnStaleAgain(S, D, b, nb) {
            const ST = D.stamps, H = S.held, nc = D.cols.length;
            let st = 0;
            for (let c = 0; c < nc && !st; c++) if (ST[c * nb + b] > H[c * nb + b]) st = 1;
            S.sa[b] = st ? 1 : 2;
        }
        // The frame's block boxes (boxNow: tiles, motion pad) as 16-tile cell rectangles, once a frame (Int16: below the
        // grid -1, past it or unknown 32767; a lower edge under 0 truncates to 0, as clamping would).
        _columnBoxCells(S, F, seq, used, nb, boxNow, cb, DB, T, mpad, cbGen, gen) {
            let CC = S.cc;
            if (CC && CC.length >= nb * 4 && S.ccF === F && S.ccSeq === seq && S.ccN >= used) return CC;
            if (!CC || CC.length < nb * 4) CC = S.cc = new Int16Array(nb * 4);
            if (DB) {
                // (From the presentation's boxes in one pass: the boxes (cb, boxNow's) and their cells.)
                const iT = 1 / T;
                for (let b = 0, o = 0; b < used; b++, o += 4) {
                    const x0 = DB[o], z0 = DB[o + 1], x1 = DB[o + 2], z1 = DB[o + 3];
                    cbGen[b] = gen;
                    if (!(x0 <= x1)) { cb[o] = 1e9; cb[o + 1] = 1e9; cb[o + 2] = 1e9; cb[o + 3] = 1e9; CC[o] = 32767; CC[o + 1] = 32767; CC[o + 2] = 32767; CC[o + 3] = 32767; continue; }
                    const a = x0 * iT - mpad, bz = z0 * iT - mpad, c = x1 * iT + mpad, d = z1 * iT + mpad;
                    cb[o] = a; cb[o + 1] = bz; cb[o + 2] = c; cb[o + 3] = d;
                    // (Float32 as boxNow stores them, then the cells: below the grid -1, past it 32767.)
                    const fa = cb[o], fb = cb[o + 1], fc = cb[o + 2], fd = cb[o + 3];
                    CC[o] = fa < 524272 ? (fa > -16 ? (fa / 16) | 0 : -1) : 32767; CC[o + 1] = fb < 524272 ? (fb > -16 ? (fb / 16) | 0 : -1) : 32767;
                    CC[o + 2] = fc < 524272 ? (fc > -16 ? (fc / 16) | 0 : -1) : 32767; CC[o + 3] = fd < 524272 ? (fd > -16 ? (fd / 16) | 0 : -1) : 32767;
                }
            } else {
                const cl = v => v < 524272 ? (v > -16 ? (v / 16) | 0 : -1) : 32767;
                for (let b = 0; b < used; b++) {
                    boxNow(b);
                    const o = b * 4;
                    CC[o] = cl(cb[o]); CC[o + 1] = cl(cb[o + 1]); CC[o + 2] = cl(cb[o + 2]); CC[o + 3] = cl(cb[o + 3]);
                }
            }
            S.ccF = F; S.ccSeq = seq; S.ccN = used;
            return CC;
        }
        // The columns only the middle models read (MODEL_ONLY_COLUMNS), brought up to date where the last near upload
        // looked (its near list, or every block in whole-map mode), when models are drawn. Their stamps count in the near
        // list, so a block stale only in these is listed; the glyphs never read them, so the held box is unaffected.
        _columnStoreUploadDeferred(F) {
            const gl = this.gl, S = this.columnStores && this.columnStores[1], D = F && F.dirty;
            if (!S || S.frame !== F || !S.held || !D || !S.offsets || !S.buffer || S.held.length !== D.cols.length * D.nb) return;
            if (Defence3Renderer3D.deferModelColumns === false) return;
            const stats = this.columnUploadStats || (this.columnUploadStats = { frames: 0, full: 0, bytes: 0, calls: 0, ms: 0 }), t0 = performance.now(), calls0 = stats.calls;
            const B = D.block, nb = D.nb, n = F.n, used = Math.min(nb, Math.ceil(n / B)), ST = D.stamps, H = S.held, cols = D.cols, seq = D.seq;
            const NL = S.nearList, nn = S.nearAll ? used : (S.nearN | 0), all = !!S.nearAll || !NL;
            const gapBytes = Math.max(0, Defence3Renderer3D.columnUploadGapBytes | 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, S.buffer);
            for (const name of Defence3Renderer3D.MODEL_ONLY_COLUMNS) {
                const c = cols.indexOf(name), off = S.offsets.get(name), a = F[name];
                if (c < 0 || off === undefined || !a) continue;
                const base = c * nb, bpe = a.BYTES_PER_ELEMENT, gap = Math.floor(gapBytes / (B * bpe));
                for (let j = 0; j < nn;) {
                    const b = all ? j : NL[j];
                    if (ST[base + b] <= H[base + b]) { j++; continue; }
                    let e = b + 1, je = j + 1, k = j + 1;
                    while (k < nn && (all ? k : NL[k]) === (all ? k - 1 : NL[k - 1]) + 1 && (all ? k : NL[k]) - e <= gap) { const bk = all ? k : NL[k]; if (ST[base + bk] > H[base + bk]) { e = bk + 1; je = k + 1; } k++; }
                    const s0 = b * B, s1 = Math.min(n, e * B);
                    gl.bufferSubData(gl.ARRAY_BUFFER, off + s0 * bpe, a, s0, s1 - s0);
                    stats.bytes += (s1 - s0) * bpe; stats.calls++; this._colDirty(S, s0, s1);
                    for (let x = b; x < e; x++) H[base + x] = seq;
                    j = je;
                }
            }
            if (stats.calls !== calls0) S.uploadGen = (S.uploadGen | 0) + 1;
            if (S.sa && S.saF === F) for (let j = 0; j < nn; j++) this._columnStaleAgain(S, D, all ? j : NL[j], nb);
            stats.ms += performance.now() - t0;
        }
        _columnStoreUploadChanged(F, D, since, offsets, stats, S) {
            const gl = this.gl, B = D.block, n = F.n, used = Math.min(D.nb, Math.ceil(n / B)), ST = D.stamps, cols = D.cols;
            const gapBytes = Math.max(0, Defence3Renderer3D.columnUploadGapBytes | 0);
            for (let c = 0; c < cols.length; c++) {
                const off = offsets.get(cols[c]), a = F[cols[c]];
                if (off === undefined || !a) continue;
                const base = c * D.nb, bpe = a.BYTES_PER_ELEMENT, gap = Math.floor(gapBytes / (B * bpe));
                for (let b = 0; b < used;) {
                    if (ST[base + b] <= since) { b++; continue; }
                    let e = b + 1, k = e;
                    while (k < used && k - e <= gap) { if (ST[base + k] > since) e = k + 1; k++; }
                    const s0 = b * B, s1 = Math.min(n, e * B);
                    gl.bufferSubData(gl.ARRAY_BUFFER, off + s0 * bpe, a, s0, s1 - s0);
                    stats.bytes += (s1 - s0) * bpe; stats.calls++;
                    this._colDirty(S, s0, s1);
                    b = e;
                }
            }
        }
        // Slots s0..s1 of the units' column buffer written (S.chunkDirty, by 1024 slots; copied by _cmSlotTextures).
        _colDirty(S, s0, s1) {
            const D = S && S.chunkDirty;
            if (!D || s1 <= s0) return;
            for (let q = s0 >> 10, e = (s1 - 1) >> 10; q <= e; q++) D[q] = 1;
        }
        // The drop shadows of the structures drawn as middle models or
        // sprites (the close ones, renderer.js's detail split, have their
        // own: drawShadows). Without them every structure's shadow went at
        // once when a view from above zoomed out past the close models'
        // size, and the view looked flat. The shape the close ones' shadows
        // have: with the shadow map (Detailed / High), the footprint swept
        // away from the light by the model's height at half the light; Simple,
        // their drop shadow (computeShadow). A point a structure; the shape
        // found exactly per pixel (the ground plane's projection inverted),
        // at its ground depth.
        drawColumnShadows(C, atlas, models) {
            const gl = this.gl, F = C.structures, S = this.columnStores[0];
            if (!F || !F.n || !atlas || !atlas.lookup) return;
            if (this.columnShadowProgram === undefined) {
                this.columnShadowProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    precision highp int;
                    layout(location=0) in float aX;
                    layout(location=1) in float aZ;
                    layout(location=5) in float aEnergy;
                    layout(location=7) in float aFlags;
                    layout(location=8) in float aAlive;
                    layout(location=9) in float aKind;
                    layout(location=10) in float aDetail;
                    layout(location=12) in float aType;
                    layout(location=13) in float aUnitType;
                    layout(location=15) in float aResource;
                    uniform mat4 uViewProjection;
                    uniform float uTile, uLightNorm, uStyleWidth, uPointMax;
                    uniform int uFull;
                    uniform sampler2D uVisibility, uStyles;
                    uniform vec2 uViewport;
                    uniform vec3 uLight;
                    flat out mat3 vInv;
                    flat out vec3 vZ, vW;
                    uniform float uSweep;
                    // (1: the middle models are in the shadow map, so they cast no
                    // shadow here: attribute 10 is then _cmStructGpu's mask.)
                    uniform float uMapMid;
                    ${STRUCT_MID_GLSL}
                    flat out vec4 vShape;
                    flat out float vHalf, vAlpha, vSoft;
                    void main() {
                        gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vAlpha = 0.;
                        int flags = int(aFlags);
                        // (Not drawn, a remembered one, or a close one: none here.)
                        if (aAlive <= 0. || aKind == 6. || (aKind < 4. && aEnergy <= 0.) || aDetail > 254.5 || (flags & 4194304) != 0) return;
                        vec2 p = vec2(aX, aZ) / uTile;
                        float light = uFull != 0 ? 1. : texelFetch(uVisibility, ivec2(p), 0).r / uLightNorm;
                        if (light <= 0.) return;
                        light = min(light, 1.);
                        int row = clamp(int(aKind), 0, 6);
                        int code = int(aKind == 4. || aKind == 5. ? (aResource > 0. ? 0. : 1.) : aKind == 1. ? aUnitType : aType);
                        vec2 shape = texelFetch(uStyles, ivec2(clamp(code, 0, int(uStyleWidth) - 1), row + 8), 0).rg;
                        if (shape.x <= .01 || shape.y <= .01) return;
                        if (uMapMid > .5 && aDetail > .5) {
                            vec4 style = texelFetch(uStyles, ivec2(clamp(code, 0, int(uStyleWidth) - 1), row), 0);
                            float b = style.b > 0. ? style.b : style.b < 0. ? -style.b : 0.;
                            int m = int(aDetail + .5);
                            bool eligible = (aKind == 4. || aKind == 5.) ? (m & (aResource > 0. ? 1 : 2)) != 0 : (m & 1) != 0;
                            if (eligible && structMid(p, int(aKind), max(1., 2. * (b > 0. ? b : 1.)), shape.x * (style.g > .5 ? b : 1.) / max(shape.y, .001))) return;
                        }
                        // A square of half side hs at the base offset o, swept along d (world tiles from the base).
                        float hs, alpha; vec2 o, d;
                        if (uSweep > .5) {
                            // (Detailed / High: as the shadow map casts it, the model's height along the light, half the light.)
                            hs = .5 * shape.y; o = vec2(0.); d = -uLight.xz * sqrt(max(0., 1. - uLight.y * uLight.y)) / max(.2, uLight.y) * shape.x; alpha = .5;
                        } else {
                            // (Simple: the close ones' drop shadow, computeShadow.)
                            float len = clamp(1. + (1. - light) * .9, .6, 2.4), height = max(.04, shape.x * .58);
                            float stretch = min(2.2, (1.02 + height * .16) * len);
                            hs = .5 * shape.y * stretch; o = -uLight.xz * height * len / max(.2, uLight.y) * .4; d = vec2(0.);
                            // (Darker than one drop shadow: a close model casts one a part,
                            // and where they overlap it was ~1.7 times as dark on average.)
                            alpha = 1.7 * clamp(.05 + .24 * light - height * .03, .04, .28);
                        }
                        vec4 K0 = uViewProjection * vec4(p.x, .004, p.y, 1.);
                        vec4 KU = uViewProjection * vec4(p.x + 1., .004, p.y, 1.) - K0;
                        vec4 KV = uViewProjection * vec4(p.x, .004, p.y + 1., 1.) - K0;
                        vec2 lo = vec2(1e9), hi = vec2(-1e9);
                        for (int i = 0; i < 8; i++) {
                            vec2 g = o + ((i & 4) != 0 ? d : vec2(0.)) + vec2((i & 1) != 0 ? hs : -hs, (i & 2) != 0 ? hs : -hs);
                            vec4 k = K0 + g.x * KU + g.y * KV;
                            if (k.w <= .0001) return;
                            vec2 n = k.xy / k.w;
                            lo = min(lo, n); hi = max(hi, n);
                        }
                        if (hi.x < -1. || lo.x > 1. || hi.y < -1. || lo.y > 1.) return;
                        vec2 px = (hi - lo) * .5 * uViewport;
                        float size = max(px.x, px.y) + 2.;
                        if (size > uPointMax) return;
                        gl_Position = vec4((lo + hi) * .5, 0., 1.);
                        gl_PointSize = size;
                        vInv = inverse(mat3(KU.xyw, KV.xyw, K0.xyw));
                        vZ = vec3(KU.z, KV.z, K0.z); vW = vec3(KU.w, KV.w, K0.w);
                        vShape = vec4(o, d); vHalf = hs; vAlpha = alpha;
                        // (About a pixel of soft edge: a tile's pixels here.)
                        vSoft = 1. / max(.5, length(KU.xy / K0.w * .5 * uViewport));
                    }`, `#version 300 es
                    precision highp float;
                    flat in mat3 vInv;
                    flat in vec3 vZ, vW;
                    flat in vec4 vShape;
                    flat in float vHalf, vAlpha, vSoft;
                    uniform vec2 uViewport;
                    layout(location=0) out vec4 color;
                    void main() {
                        vec3 q = vInv * vec3(gl_FragCoord.xy / uViewport * 2. - 1., 1.);
                        if (abs(q.z) < 1e-9) discard;
                        vec2 g = q.xy / q.z - vShape.xy;
                        // (How far inside the swept, slightly rounded square: its best place along the sweep.)
                        float m = -1e9;
                        for (int i = 0; i <= 8; i++) {
                            vec2 a = abs(g - vShape.zw * (float(i) / 8.));
                            a *= a;
                            m = max(m, vHalf - sqrt(sqrt(a.x * a.x + a.y * a.y)));
                        }
                        if (m < -vSoft) discard;
                        vec2 ab = g + vShape.xy;
                        float z = vZ.z + ab.x * vZ.x + ab.y * vZ.y, w = vW.z + ab.x * vW.x + ab.y * vW.y;
                        // (One depth for the whole pixel: with multisampling, the
                        // ground's own samples spread about it by up to half its
                        // slope, so about half of them failed and the shadow came
                        // out half as dark as the shadow map's. Pulled in by its
                        // slope, like a polygon offset.)
                        float depth = z / w * .5 + .5;
                        gl_FragDepth = clamp(depth - 1.5 * fwidth(depth) - 1e-6, 0., 1.);
                        color = vec4(0., 0., 0., vAlpha * smoothstep(-vSoft, vSoft, m));
                    }`);
                const P = this.columnShadowProgram;
                this.columnShadowUniforms = P ? Object.fromEntries(['ViewProjection', 'Tile', 'LightNorm', 'StyleWidth', 'PointMax', 'Full', 'Visibility', 'Styles', 'Viewport', 'Light', 'Sweep', 'MapMid', 'SelVP', 'SelView', 'SelMidPx', 'SelCss']
                    .map(n => [n, gl.getUniformLocation(P, 'u' + n)])) : null;
            }
            const P = this.columnShadowProgram, U = this.columnShadowUniforms;
            if (!P) return;
            this._columnStoreUpload(0, F);
            // (Attribute 10 here: the close models' mask, the detail split's;
            // the sprites' pass after this binds its own again.)
            const mapped = this.graphicsOptions && (this.graphicsOptions.shadows === 'detailed' || this.graphicsOptions.shadows === 'high');
            const mapMid = mapped && !!models?.structGpu && !!models.masks?.[0];
            if (mapMid) {
                // (As the sprites' pass uploads it, under the same version.)
                const mask = models.masks[0], version = 's' + models.structMaskVer;
                if (!S.maskBuf) S.maskBuf = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, S.maskBuf);
                if (S.maskVersion !== version || S.maskRef !== mask) {
                    gl.bufferData(gl.ARRAY_BUFFER, mask.subarray(0, F.n), gl.DYNAMIC_DRAW);
                    S.maskVersion = version; S.maskRef = mask;
                }
                gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 1, gl.UNSIGNED_BYTE, false, 0, 0);
            } else if (C.detailMaskS) {
                const close = C.detailMaskS;
                if (!S.closeBuf) S.closeBuf = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, S.closeBuf);
                if (S.closeVersion !== C.detailMaskVersionS || S.closeRef !== close || S.closeN !== F.n) {
                    gl.bufferData(gl.ARRAY_BUFFER, close.subarray(0, F.n), gl.DYNAMIC_DRAW);
                    S.closeVersion = C.detailMaskVersionS; S.closeRef = close; S.closeN = F.n;
                }
                gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 1, gl.UNSIGNED_BYTE, false, 0, 0);
            } else { gl.disableVertexAttribArray(10); gl.vertexAttrib1f(10, 0); }
            gl.useProgram(P);
            gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, atlas.lookup); gl.uniform1i(U.Styles, 4);
            gl.uniform1i(U.Visibility, 0);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(U.Tile, C.tile); gl.uniform1f(U.LightNorm, Math.max(.001, C.lightNorm));
            gl.uniform1f(U.StyleWidth, atlas.catalog.width);
            gl.uniform1f(U.PointMax, this.columnPointMax || Math.min(256, gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)?.[1] || 256));
            gl.uniform1i(U.Full, C.fullVisibility ? 1 : 0);
            gl.uniform2f(U.Viewport, this.sceneTargetSize.width, this.sceneTargetSize.height);
            // (The close ones' light: renderer.js DEFAULT_SHADOW_DIR_X/Y on the
            // ground, SHADOW_LIGHT_DIRECTION's height.)
            const dl = Math.hypot(-.42, .31);
            gl.uniform3f(U.Light, -.42 / dl, SHADOW_LIGHT_DIRECTION[1], .31 / dl);
            gl.uniform1f(U.Sweep, mapped ? 1 : 0);
            gl.uniform1f(U.MapMid, mapMid ? 1 : 0);
            this._structMidUniforms(U);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
            gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawArrays(gl.POINTS, 0, F.n);
            gl.disable(gl.BLEND); gl.depthMask(true);
            // (The sprites' own mask again, as their pass left it last.)
            if (S.maskBuf && S.maskRef) { gl.bindBuffer(gl.ARRAY_BUFFER, S.maskBuf); gl.enableVertexAttribArray(10); gl.vertexAttribPointer(10, 1, gl.UNSIGNED_BYTE, false, 0, 0); }
            gl.activeTexture(gl.TEXTURE0);
        }
        drawFrameColumns(C, snapshot) {
            const gl = this.gl;
            const atlas = this.getColumnAtlas();
            if (!atlas?.complete) return;
            this.ensureColumnProgram();
            const U = this.columnUniforms;
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.columnVisibilityTexture);
            if (!C.fullVisibility && (this.columnVisibilityVersion !== C.visibilityVersion || this.columnVisibilitySource !== C.visibility)) {
                const width = snapshot.worldWidth, height = snapshot.worldHeight;
                if (!this.columnVisibilityData || this.columnVisibilityData.length !== width * height) this.columnVisibilityData = new Float32Array(width * height);
                const flat = C.visibility && C.visibility._flat;
                const data = flat && flat.length === width * height ? flat : this.columnVisibilityData;
                if (data !== flat) for (let y=0; y<height; y++) data.set(C.visibility[y],y*width);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
                if (this.columnVisibilityWidth !== width || this.columnVisibilityHeight !== height) {
                    gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,width,height,0,gl.RED,gl.FLOAT,data);
                    this.columnVisibilityWidth=width;this.columnVisibilityHeight=height;
                } else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RED,gl.FLOAT,data);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
                this.columnVisibilityVersion=C.visibilityVersion;this.columnVisibilitySource=C.visibility;
            } else if (!this.columnVisibilityWidth) {
                gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,1,1,0,gl.RED,gl.FLOAT,new Float32Array([1]));
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
            }
            // (After the visibility: the middle models' shader reads it.)
            const models = this.drawColumnModels(C,snapshot,atlas);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.columnVisibilityTexture);
            if (!snapshot.flat2d && C.structures && (!this.graphicsOptions || this.graphicsOptions.shadows !== 'off')) this.drawColumnShadows(C, atlas, models);
            gl.useProgram(this.columnProgram);
            if (atlas) {
                for (const [unit,name,uniform] of [[1,'color','Sprites'],[3,'meta','Meta'],[4,'lookup','Styles']]) {
                    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(name==='color'?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,atlas[name]);gl.uniform1i(U[uniform],unit);
                }
            }
            if(atlas?.animation)for(const [unit,name,uniform] of [[5,'color','AnimSprites'],[7,'meta','AnimMeta']]) {
                gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(name==='color'?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,atlas.animation[name]);gl.uniform1i(U[uniform],unit);
            }
            gl.uniform1f(U.AnimGrid,atlas?.animation.grid||1);
            gl.uniform1f(U.AtlasPixels,atlas?.pixels||128);gl.uniform1f(U.AnimPixels,atlas?.animation.pixels||128);
            gl.uniform1f(U.AtlasGrid,atlas?.grid||1);gl.uniform1f(U.StyleWidth,atlas?.catalog.width||1);
            gl.uniform1f(U.Yaw,this.orbitYaw||0);
            gl.uniform1f(U.Pitch,this.orbitPitch||.65);gl.uniform1f(U.Time,this.animationTime||0);
            gl.uniform1f(U.HeightScale,AREA_UNIT_TILE_EQUIVALENT/5);
            if (!this.columnPointMax) this.columnPointMax = Math.min(256,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)?.[1]||256);
            gl.uniform1f(U.PointMax,this.columnPointMax);
            gl.uniform2f(U.Viewport,this.sceneTargetSize.width,this.sceneTargetSize.height);
            gl.uniform3fv(U.Eye,this.lodEye||[0,1,0]);
            gl.uniformMatrix4fv(U.ViewProjection,false,this.tmpViewProjection);
            gl.uniformMatrix4fv(U.InverseViewProjection,false,this.tmpInverseViewProjection);
            gl.uniform1f(U.SeamBlur,Defence3Renderer3D.seamBlur??1);
            gl.uniformMatrix3fv(U.GroundH,false,this.groundHomography(this.tmpViewProjection,this.sceneTargetSize.width,this.sceneTargetSize.height));
            gl.uniform1f(U.Alpha,C.alpha);gl.uniform1f(U.Tile,C.tile);
            gl.uniform1f(U.LightNorm,Math.max(.001,C.lightNorm));
            gl.uniform1f(U.Flat,snapshot.flat2d?1:0);
            gl.uniform1f(U.TeamOnly,this.teamColorsOnly?1:0);
            gl.uniform1i(U.Debug,Defence3Renderer3D.columnDebug|0);
            gl.uniform1f(U.OneViewPx,(Defence3Renderer3D.oneViewPx||0)*(this.sceneTargetSize.height / this.cssHeight));
            gl.uniform1i(U.Claim,13);gl.uniform1f(U.ClaimMaxPx,0);gl.uniform1i(U.ClaimSum,14);gl.uniform1i(U.ClaimSumOn,0);
            gl.uniform1f(U.GlobalViewPx,Defence3Renderer3D.globalViewPx||0);
            gl.uniform1f(U.FarGrow,Defence3Renderer3D.farGrow||0);
            // (Far 3D structures fill their tiles, vFill: from this many CSS pixels a tile; 0 off.)
            {const f=snapshot.flat2d?null:Defence3Renderer3D.fieldFill||[6,9,2.5,4];gl.uniform4f(U.FieldFill,f?f[0]:0,f?f[1]:0,f?f[2]:0,f?f[3]:0);}
            gl.uniform1f(U.FillGain,Defence3Renderer3D.fillGain??1);
            {const g=Defence3Renderer3D.fillGround||[0,0,0];gl.uniform3f(U.FillGround,g[0],g[1],g[2]);}
            
            gl.uniform1f(U.ViewTurn,Defence3Renderer3D.viewTurn??1);
            gl.uniform1f(U.ViewRemap,Defence3Renderer3D.viewRemap??1);
            gl.uniform1f(U.ViewSharp,Defence3Renderer3D.viewSharpen??3);
            this._structMidUniforms(U);
            gl.uniform1i(U.BlendBakedViews,Defence3Renderer3D.blendBakedViews!==false?1:0);
            gl.uniform2f(U.SpriteMip,Defence3Renderer3D.spriteMipMean??0,Defence3Renderer3D.spriteMipBias??0);
            gl.uniform1i(U.BakedSampling,Defence3Renderer3D.bakedSampling==='base-nearest'?2:Defence3Renderer3D.bakedSampling==='base-linear'?1:0);
            gl.uniform1f(U.CoverageFade,this.sceneSamples ? 1 : 0);
            gl.uniform1f(U.Scale,this.columnPixelScale(snapshot.flat2d,snapshot.camera.visibleWidth,snapshot.viewportWidth));
            gl.uniform1f(U.PixelRatio,this.sceneTargetSize.height / this.cssHeight);
            gl.uniform1f(U.Detail,C.detailPx > 0 ? C.detailPx : 0);
            gl.uniform1f(U.DetailS,C.detailPxS > 0 ? C.detailPxS : 0);
            gl.uniform1f(U.DetailMask,C.detailMask ? 1 : 0);
            gl.uniform1i(U.Full,C.fullVisibility?1:0);gl.uniform1i(U.Player,Number.isFinite(C.player)?C.player:-99);gl.uniform1i(U.Visibility,0);
            const colors = this.columnColors || (this.columnColors = new Float32Array(27));
            for (let i=0;i<9;i++) colors.set(hexToRgb(C.colors[i]),i*3);
            gl.uniform3fv(U.Colors,colors);
            gl.uniform1iv(U.OwnerLayers,atlas.palette.layers);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);
            if(snapshot.flat2d) {gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);}
            else {
                gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
                gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
                gl.disable(gl.BLEND);
            }
            gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
            for (let kind=0;kind<2;kind++) {
                const F = kind ? C.units : C.structures, S = this.columnStores[kind], structure = !kind;
                // (2D: the units with a detailed picture, over the buildings and their labels as the glyphs are.)
                if (!structure && snapshot.flat2d && this.drawFlatUnits()) {
                    gl.useProgram(this.columnProgram);
                    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas ? atlas.color : null);
                    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.columnVisibilityTexture);
                    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);
                    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
                    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
                }
                if (!F) continue;
                this._columnStoreUpload(kind, F);
                // Exact membership for both units and structures. Equal-sized
                // models cannot be represented by a strict pixel threshold.
                const mask = models ? models.masks[kind] : structure ? C.detailMaskS : C.detailMask;
                const maskVersion = models ? (structure && models.structGpu ? 's' + models.structMaskVer : models.version) : structure ? C.detailMaskVersionS : C.detailMaskVersion;
                gl.uniform1f(U.DetailMask, mask ? 1 : 0);
                if (mask) {
                    if (!S.maskBuf) S.maskBuf=gl.createBuffer();
                    if (S.maskVersion!==maskVersion || S.maskRef!==mask) {
                        gl.bindBuffer(gl.ARRAY_BUFFER,S.maskBuf);
                        gl.bufferData(gl.ARRAY_BUFFER,mask.subarray(0,F.n),gl.DYNAMIC_DRAW);
                        gl.enableVertexAttribArray(10);gl.vertexAttribPointer(10,1,gl.UNSIGNED_BYTE,false,0,0);
                        S.maskVersion=maskVersion;S.maskRef=mask;
                    }
                } else { gl.disableVertexAttribArray(10); gl.vertexAttrib1f(10,0); S.maskVersion=-1; }
                gl.uniform1i(U.Structure,structure?1:0);
                // (3D structures: two passes, the core then the blended edges, see the fragment shader.
                // Defence3Renderer3D.structEdges = 'cut' for the old cut per pixel, a comparison.)
                const edges = !structure || snapshot.flat2d ? null : Defence3Renderer3D.structEdges || 'blend';
                gl.uniform1f(U.StructEdge, edges === 'blend' ? 1 : 0);
                gl.uniform1f(U.StructCore, Defence3Renderer3D.structCore ?? .8);
                // (Small units: only the one holding its claim cell, drawUnitClaims.)
                const claims = structure ? null : this.drawUnitClaims(C, snapshot, F);
                gl.uniform1f(U.ClaimMaxPx, claims ? Defence3Renderer3D.claimMaxPx * (this.sceneTargetSize.height / this.cssHeight) : 0);
                gl.uniform1f(U.ClaimCellPx, claims ? Defence3Renderer3D.claimCellPx : 0);
                gl.uniform1i(U.ClaimSumOn, claims && claims.float && Defence3Renderer3D.claimSum !== false ? 1 : 0);
                gl.drawArrays(gl.POINTS,0,F.n);
                if (edges === 'blend') {
                    gl.uniform1f(U.StructEdge, 2); gl.depthMask(false); gl.enable(gl.BLEND);
                    gl.drawArrays(gl.POINTS,0,F.n);
                    gl.uniform1f(U.StructEdge, 0); gl.depthMask(true); gl.disable(gl.BLEND);
                }
                // (2D: the buildings' bars and level labels over both their detailed and their glyph pictures, under the units.)
                if (structure && snapshot.flat2d && this.drawStructureStatus(C, snapshot, F)) gl.useProgram(this.columnProgram);
                // (2D: the units' health bars, every unit's whatever draws it.)
                if (!structure && snapshot.flat2d && this.drawUnitBars(C, snapshot, F, S)) { gl.useProgram(this.columnProgram); gl.bindVertexArray(S.vao); }
            }
            gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.drawBuffers(this.sceneDrawBuffers);
            if (models && this.scaleLayers) this.drawColumnModelGhosts();
        }

// ---- 2D level labels ----
        // A building's level label (renderer.js _getBuildingLevelTextSprite: "L5", "L5->L9", the blocked part red) drawn
        // on the GPU for every building in view at once, from the label column (wasm k_meta_structs: level, effective
        // and potential levels, the researched maximum; sim_frame_world.js simLabelText): one point a slot, its text
        // put together in the shader from a picture of each character in the same font. The same label whatever level
        // of detail draws the building (its detailed panel leaves the label out in 2D: renderer.js
        // _panelRaster2D): baked into the detailed panel only, every label vanished at once where buildings went
        // over to their glyphs, and a field of them changed brightness and look.
        static levelLabelGlyphs() {
            if (Defence3Renderer3D._labelGlyphs) return Defence3Renderer3D._labelGlyphs;
            // Cells of CW x CH logical pixels at K device pixels each; a character drawn at x 2, its middle at CH / 2.
            const K = 8, CW = 10, CH = 14, chars = '0123456789L->';
            const make = () => { const c = document.createElement('canvas'); c.width = chars.length * CW * K; c.height = 2 * CH * K; return c; };
            const fill = make(), stroke = make(), adv = new Float32Array(26);
            for (const [canvas, stroked] of [[fill, false], [stroke, true]]) {
                const g = canvas.getContext('2d', { willReadFrequently: true });
                for (let row = 0; row < 2; row++) {
                    const fs = row ? 6 : 8;
                    g.font = `700 ${fs * K}px Segoe UI, Arial, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
                    g.lineJoin = 'round'; g.lineWidth = 2 * K; g.strokeStyle = '#fff'; g.fillStyle = '#fff';
                    for (let i = 0; i < chars.length; i++) {
                        const x = (i * CW + 2) * K, y = (row * CH + CH / 2) * K;
                        if (stroked) g.strokeText(chars[i], x, y); else g.fillText(chars[i], x, y);
                        if (!stroked) adv[row * 13 + i] = g.measureText(chars[i]).width / K;
                    }
                }
            }
            const f = fill.getContext('2d').getImageData(0, 0, fill.width, fill.height).data;
            const s = stroke.getContext('2d').getImageData(0, 0, fill.width, fill.height).data;
            const rg = new Uint8Array(fill.width * fill.height * 2);
            for (let p = 0; p < fill.width * fill.height; p++) { rg[p * 2] = f[p * 4 + 3]; rg[p * 2 + 1] = s[p * 4 + 3]; }
            return Defence3Renderer3D._labelGlyphs = { K, CW, CH, count: chars.length, width: fill.width, height: fill.height, rg, adv };
        }
        ensureLabelProgram() {
            const gl = this.gl;
            if (this.labelProgram !== undefined) return !!this.labelProgram;
            try {
                this.labelProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    precision highp int;
                    layout(location=0) in float aX;
                    layout(location=1) in float aZ;
                    layout(location=5) in float aEnergy;
                    layout(location=6) in float aOwner;
                    layout(location=7) in float aFlags;
                    layout(location=8) in float aAlive;
                    layout(location=9) in float aKind;
                    uniform mat4 uViewProjection;
                    uniform float uTile, uLightNorm, uPxPerWorld, uPointMax, uAdv[26];
                    uniform int uFull, uPlayer, uW;
                    uniform sampler2D uVisibility;
                    uniform highp isampler2D uLabel;
                    flat out uvec2 vCodes;
                    flat out int vCount, vRed, vRow;
                    flat out float vWidth, vSize;
                    void put(inout uvec2 c, inout int n, int code) { if (n < 8) c.x |= uint(code) << (4 * n); else if (n < 16) c.y |= uint(code) << (4 * (n - 8)); n++; }
                    void num(inout uvec2 c, inout int n, int v) { if (v >= 100) put(c, n, v / 100); if (v >= 10) put(c, n, (v / 10) % 10); put(c, n, v % 10); }
                    void main() {
                        vCount = 0; vCodes = uvec2(0u); vRed = 99; vRow = 0; vWidth = 0.; vSize = 1.;
                        int s = gl_VertexID;
                        int lab = texelFetch(uLabel, ivec2(s % uW, s / uW), 0).r;
                        int flags = int(aFlags);
                        bool ghost = (flags & 4194304) != 0;
                        vec2 tile = vec2(aX, aZ) / uTile;
                        float light = uFull != 0 || ghost ? 1. : texelFetch(uVisibility, ivec2(tile), 0).r / uLightNorm;
                        if (lab == 0 || !(aAlive > 0.) || aKind > 3.5 || aEnergy <= 0. || light <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; return; }
                        // (simLabelText's.)
                        int cl = lab & 127, el = (lab >> 7) & 127, pl = (lab >> 14) & 127, rm = max(cl, (lab >> 21) & 127);
                        uvec2 c = uvec2(0u); int n = 0;
                        if ((lab & (1 << 28)) == 0) { put(c, n, 10); put(c, n, 1); }
                        else {
                            int shown = max(el, pl);
                            put(c, n, 10); num(c, n, cl);
                            if (shown > cl) {
                                put(c, n, 11); put(c, n, 12);
                                if (pl > rm) {
                                    vRow = 1;
                                    if (cl != rm) { put(c, n, 10); num(c, n, rm); put(c, n, 11); put(c, n, 12); }
                                    vRed = n; put(c, n, 10); num(c, n, pl);
                                } else { put(c, n, 10); num(c, n, min(shown, rm)); }
                            }
                        }
                        float w = 0.;
                        for (int i = 0; i < 16; i++) { if (i >= n) break; w += uAdv[vRow * 13 + int(((i < 8 ? c.x : c.y) >> (4 * (i & 7))) & 15u)]; }
                        vCodes = c; vCount = n; vWidth = w;
                        // (Its middle 13 world pixels above the building's middle: drawLevelTextCache's.)
                        vSize = min(uPointMax, ceil((max(w, 10.) + 4.) * uPxPerWorld));
                        gl_Position = uViewProjection * vec4(tile.x, .1, (aZ - 13.) / uTile, 1.);
                        gl_PointSize = vSize;
                    }`, `#version 300 es
                    precision highp float;
                    precision highp int;
                    uniform highp sampler2D uGlyphs;
                    uniform float uAdv[26], uPxPerWorld, uAlpha;
                    uniform vec2 uCell, uAtlas;
                    flat in uvec2 vCodes;
                    flat in int vCount, vRed, vRow;
                    flat in float vWidth, vSize;
                    out vec4 outColor;
                    void main() {
                        // World pixels from the label's left end (x) and its middle line (y, down).
                        vec2 p = (gl_PointCoord - .5) * vSize / uPxPerWorld;
                        p.x += vWidth * .5;
                        vec2 gx = dFdx(p) / uAtlas, gy = dFdy(p) / uAtlas;
                        float F = 0., S = 0., red = 0., x0 = 0.;
                        for (int i = 0; i < 16; i++) {
                            if (i >= vCount) break;
                            int code = int(((i < 8 ? vCodes.x : vCodes.y) >> (4 * (i & 7))) & 15u);
                            vec2 q = vec2(p.x - x0 + 2., p.y + uCell.y * .5);
                            if (q.x > 0. && q.x < uCell.x && q.y > 0. && q.y < uCell.y) {
                                vec2 t = textureGrad(uGlyphs, (vec2(float(code) * uCell.x, float(vRow) * uCell.y) + q) / uAtlas, gx, gy).rg;
                                if (t.r > F) { F = t.r; red = i >= vRed ? 1. : 0.; }
                                S = max(S, t.g);
                            }
                            x0 += uAdv[vRow * 13 + code];
                        }
                        float a = F + .95 * S * (1. - F);
                        if (a < .004) discard;
                        vec3 fill = mix(vec3(.933), vec3(1., .4, .4), red);
                        outColor = vec4(fill * F / a, a * uAlpha);
                    }`);
                this.labelUniforms = {};
                for (const n of ['ViewProjection','Tile','LightNorm','PxPerWorld','PointMax','Adv','Full','Player','W','Visibility','Label','Glyphs','Alpha','Cell','Atlas']) this.labelUniforms[n] = gl.getUniformLocation(this.labelProgram, 'u' + n);
            } catch (error) { console.warn('3D renderer: label shader unavailable', error); this.labelProgram = null; }
            return !!this.labelProgram;
        }
        // The 2D view's status of every building in view: its bars, then its level label (drawFrameColumns, right after
        // the structures' glyphs, their column buffer's VAO bound). True when another program was used.
        drawStructureStatus(C, snapshot, F) {
            const bars = this.drawStructureBars(C, snapshot, F);
            return this.drawStructureLabels(C, snapshot, F) || bars;
        }
        // The rows (of w slots) to upload for table T over `from` (the table a texture holds, with n slots): runs
        // [r0, r1) in out. Only the rows of the slots the tables between changed when the page knows them
        // (sim_frame_world.js pageStructChangesSince), and the rows past n; else every row. (Every row each tick
        // was the whole column a table, ~160 KB a column at 40k structures.)
        _tableRowRuns(from, n, T, w, out) {
            const rows = Math.max(1, Math.ceil(T.n / w));
            out.length = 0;
            const M = this._rowMarks && this._rowMarks.length >= rows ? this._rowMarks : (this._rowMarks = new Uint8Array(rows * 2));
            const known = from && !T.history && n >= 0 && n <= T.n && typeof pageStructChangesSince === 'function' &&
                pageStructChangesSince(from, T, slot => { if (slot < T.n) M[(slot / w) | 0] = 1; });
            if (!known) { M.fill(0, 0, rows); out.push(0, rows); return out; }
            for (let r = (n / w) | 0; r < rows; r++) M[r] = 1;
            for (let r = 0; r < rows;) {
                if (!M[r]) { r++; continue; }
                const r0 = r;
                while (r < rows && M[r]) M[r++] = 0;
                out.push(r0, r);
            }
            return out;
        }
        // Columns of a table as the layers of one texture array of w slots a row (by slot: gl_VertexID), uploaded
        // when the table is another (each tick: its changed rows, _tableRowRuns) or its size changed. (The columns'
        // own arrays: no copy.)
        _slotColumnsTexture(key, T, names, internal, format, type) {
            const gl = this.gl;
            // (On a unit of its own: unit 0 holds the visibility the passes read.)
            gl.activeTexture(gl.TEXTURE11);
            const A = (this.slotColumnTextures || (this.slotColumnTextures = {}))[key] || (this.slotColumnTextures[key] = { tex: null, cap: -1, w: 0, rows: 0, frame: null, n: -1 });
            if (!A.tex || A.cap !== T.cap) {
                const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
                let w = 256; while (w < max && Math.ceil(T.cap / w) > max) w *= 2;
                A.w = w; A.rows = Math.max(1, Math.ceil(T.cap / w)); A.cap = T.cap; A.frame = null;
                if (A.tex) gl.deleteTexture(A.tex);
                A.tex = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex);
                gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, internal, A.w, A.rows, names.length);
                gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            }
            if (A.frame !== T || A.n !== T.n) {
                gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex);
                // (3D uploads from arrays fail with either flag set, or from a bound unpack buffer.)
                gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
                const runs = this._tableRowRuns(A.frame !== T ? A.frame : null, A.n, T, A.w, A.runs || (A.runs = []));
                names.forEach((name, layer) => {
                    const a = T[name];
                    for (let j = 0; j < runs.length; j += 2) {
                        const r0 = runs[j], r1 = runs[j + 1], s0 = r0 * A.w, s1 = Math.min(T.n, r1 * A.w), full = Math.floor((s1 - s0) / A.w), rest = s1 - s0 - full * A.w;
                        if (full) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, r0, layer, A.w, full, 1, format, type, a.subarray(s0, s0 + full * A.w));
                        if (rest) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, r0 + full, layer, rest, 1, 1, format, type, a.subarray(s0 + full * A.w, s1));
                    }
                });
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                A.frame = T; A.n = T.n;
            }
            return A;
        }
        ensureBarProgram() {
            const gl = this.gl;
            if (this.barProgram !== undefined) return !!this.barProgram;
            try {
                this.barProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    precision highp int;
                    layout(location=0) in float aX;
                    layout(location=1) in float aZ;
                    layout(location=5) in float aEnergy;
                    layout(location=7) in float aFlags;
                    layout(location=8) in float aAlive;
                    layout(location=9) in float aKind;
                    uniform mat4 uViewProjection;
                    uniform float uTile, uLightNorm, uPxPerWorld, uPointMax;
                    uniform int uFull, uW, uLive;
                    uniform sampler2D uVisibility;
                    uniform highp sampler2DArray uF;
                    uniform highp isampler2DArray uI, uS;
                    flat out vec4 vMain, vStack, vQueue;
                    flat out int vStyle;
                    flat out float vSize;
                    void hide() { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; }
                    void main() {
                        vMain = vStack = vQueue = vec4(0.); vStyle = 0; vSize = 1.;
                        int s = gl_VertexID, flags = int(aFlags), kind = int(aKind + .5);
                        vec2 tile = vec2(aX, aZ) / uTile;
                        // (A remembered one: no bars, its panel of the 3D view has the bars it had.)
                        if (s >= uLive || (flags & 4194304) != 0 || !(aAlive > 0.) || kind > 3 || aEnergy <= 0.) { hide(); return; }
                        if (uFull == 0 && !(texelFetch(uVisibility, ivec2(tile), 0).r > 0.)) { hide(); return; }
                        ivec3 t = ivec3(s % uW, s / uW, 0);
                        float maxE = texelFetch(uF, t, 0).r, work = texelFetch(uF, t + ivec3(0, 0, 1), 0).r, req = texelFetch(uF, t + ivec3(0, 0, 2), 0).r;
                        float timer = texelFetch(uF, t + ivec3(0, 0, 3), 0).r, cool = texelFetch(uF, t + ivec3(0, 0, 4), 0).r;
                        int stacked = max(1, texelFetch(uI, t, 0).r), manual = texelFetch(uI, t + ivec3(0, 0, 1), 0).r;
                        int level = max(1, texelFetch(uS, t, 0).r), qlen = texelFetch(uS, t + ivec3(0, 0, 1), 0).r;
                        int lab = texelFetch(uI, t + ivec3(0, 0, 2), 0).r;
                        int maxL = (lab & (1 << 28)) != 0 ? max(1, (lab >> 21) & 127) : 999;
                        manual = manual < -1000000 ? stacked : max(stacked, max(1, manual));
                        bool uc = (flags & 1) != 0, upg = (flags & 2) != 0, progress = uc || upg;
                        // (renderer2d.js drawBuildingEnergyProgressBar's: a stack queue up to the researched level, the
                        // build or upgrade below it, else the energy short of full.)
                        int next = stacked + 1, bits = 0; for (int b = 0; b < 31; b++) if ((next >> b) != 0) bits = b + 1;
                        bool stack = manual > stacked && bits <= maxL;
                        bool upgrade = progress && level < maxL;
                        float pct = clamp(maxE > 0. ? aEnergy / maxE : 0., 0., 1.);
                        bool main = maxE > 0. && (stack || upgrade || aEnergy < maxE);
                        // Their places (the panels' were): offset below the middle and width, in world pixels.
                        float y = 14., w = 24.;
                        if (kind == 0) { if (progress) { y = 11.; w = 20.; } }
                        else if (kind == 1) y = uc ? 14. : 17.;
                        else if (kind == 2) { if (uc) y = 10.; else { y = 11.; w = 20.; } }
                        else y = 2.;
                        if (main) {
                            vMain = vec4(y, w, floor(w * floor(pct * 100. + .5) / 100. + .5), 1.);
                            vStyle = upgrade ? 1 : 0;
                            if (stack) {
                                float part = clamp(work / max(1., req > 0. ? req : maxE), 0., 1.);
                                float r = clamp(min(float(manual), float(stacked) + part) / float(manual), 0., 1.);
                                vStack = vec4(y - 3., w, floor(w * floor(r * 100. + .5) / 100. + .5), 1.);
                            }
                        }
                        if (!uc && (kind == 1 || kind == 2) && qlen > 0 && cool > 0.) {
                            float q = timer / cool;
                            vQueue = vec4(kind == 1 ? 12. : 6., 24., 24. * q, q > .8 ? 1. : 0.);
                        }
                        if (vMain.w == 0. && vQueue.y == 0.) { hide(); return; }
                        // (One point over them all: 26 world pixels wide, from 4 above the middle to 22 below.)
                        vSize = min(uPointMax, ceil(26. * uPxPerWorld));
                        gl_Position = uViewProjection * vec4(tile.x, .1, (aZ + 9.) / uTile, 1.);
                        gl_PointSize = vSize;
                    }`, `#version 300 es
                    precision highp float;
                    uniform float uPxPerWorld, uAlpha;
                    flat in vec4 vMain, vStack, vQueue;
                    flat in int vStyle;
                    flat in float vSize;
                    out vec4 outColor;
                    // (Its pixel's colour in a bar at (y, width, filled width): the canvas's integer rectangles,
                    // round(centre - width / 2) and round(y), 3 high.)
                    bool bar(vec2 p, vec4 b, vec3 bg, vec3 fg, inout vec3 c) {
                        if (b.y <= 0.) return false;
                        float x0 = floor(-b.y * .5 + .5), y0 = floor(b.x + .5);
                        if (p.x < x0 || p.x >= x0 + b.y || p.y < y0 || p.y >= y0 + 3.) return false;
                        c = p.x < x0 + b.z ? fg : bg; return true;
                    }
                    void main() {
                        // World pixels from the building's middle (y down).
                        vec2 p = (gl_PointCoord - .5) * vSize / uPxPerWorld + vec2(0., 9.);
                        vec3 c;
                        bool hit = bar(p, vQueue, vec3(.416), vQueue.w > .5 ? vec3(.267, 1., .267) : vec3(1., .667, 0.), c);
                        if (!hit && vStack.w > 0.) hit = bar(p, vStack, vec3(.067, .161, .110), vec3(.184, .824, .498), c);
                        if (!hit && vMain.w > 0.) hit = bar(p, vMain, vStyle == 1 ? vec3(.2) : vec3(.4, 0., 0.), vStyle == 1 ? vec3(1., .667, 0.) : vec3(0., 1., 0.), c);
                        if (!hit) discard;
                        outColor = vec4(c, uAlpha);
                    }`);
                this.barUniforms = {};
                for (const n of ['ViewProjection','Tile','LightNorm','PxPerWorld','PointMax','Full','W','Live','Visibility','F','I','S','Alpha']) this.barUniforms[n] = gl.getUniformLocation(this.barProgram, 'u' + n);
            } catch (error) { console.warn('3D renderer: bar shader unavailable', error); this.barProgram = null; }
            return !!this.barProgram;
        }
        drawStructureBars(C, snapshot, F) {
            const gl = this.gl, T = typeof _pageTables !== 'undefined' ? _pageTables.s : null;
            if (!F || !F.n || !T || !T.maxEnergy) return false;
            const ratio = this.sceneTargetSize.height / this.cssHeight;
            const tilePx = this.columnPixelScale(true, snapshot.camera.visibleWidth, snapshot.viewportWidth);
            // (Faded in from a zoom of .42 to .54: a bar 3 world pixels high is a pixel and a half there.)
            const zoom = tilePx / ratio / C.tile, alpha = Math.max(0, Math.min(1, (zoom - .42) / .12));
            if (!(alpha > 0) || !this.ensureBarProgram()) return false;
            const A = this._slotColumnsTexture('barsF', T, ['maxEnergy', 'stackWork', 'stackReq', 'spawnTimer', 'spawnCooldown'], gl.R32F, gl.RED, gl.FLOAT);
            const B = this._slotColumnsTexture('barsI', T, ['stacks', 'mstacks', 'label'], gl.R32I, gl.RED_INTEGER, gl.INT);
            const S = this._slotColumnsTexture('barsS', T, ['level', 'qlen'], gl.R16I, gl.RED_INTEGER, gl.SHORT);
            const U = this.barUniforms;
            gl.useProgram(this.barProgram);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(U.Tile, C.tile); gl.uniform1f(U.LightNorm, Math.max(.001, C.lightNorm));
            gl.uniform1f(U.PxPerWorld, tilePx / C.tile); gl.uniform1f(U.PointMax, this.columnPointMax || 256);
            gl.uniform1i(U.Full, C.fullVisibility ? 1 : 0); gl.uniform1i(U.W, A.w); gl.uniform1i(U.Live, T.n); gl.uniform1f(U.Alpha, alpha);
            gl.uniform1i(U.Visibility, 0);
            gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex); gl.uniform1i(U.F, 8);
            gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, B.tex); gl.uniform1i(U.I, 9);
            gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D_ARRAY, S.tex); gl.uniform1i(U.S, 10);
            gl.activeTexture(gl.TEXTURE0);
            gl.drawArrays(gl.POINTS, 0, F.n);
            return true;
        }
        // 2D: every unit's health bar (things/unit.js draw's: 2r + 4 wide, 2 high, its top 7 above the body, dark red
        // under green), one point a slot from the units' columns. Its detailed panel leaves the bar out
        // (renderer.js _panelRaster2D), as buildings' do theirs: before, only units drawn in detail had bars (none
        // at all in Team + history, where the 2D view has no detailed units), and a damaged unit's panel was
        // drawn again at every change of its health.
        ensureUnitBarProgram() {
            const gl = this.gl;
            if (this.unitBarProgram !== undefined) return !!this.unitBarProgram;
            try {
                this.unitBarProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    precision highp int;
                    layout(location=0) in float aX;
                    layout(location=1) in float aZ;
                    layout(location=2) in float aPX;
                    layout(location=3) in float aPZ;
                    layout(location=4) in float aRadius;
                    layout(location=5) in float aEnergy;
                    layout(location=6) in float aOwner;
                    layout(location=7) in float aFlags;
                    layout(location=8) in float aId;
                    layout(location=9) in float aMaxEnergy;
                    uniform mat4 uViewProjection;
                    uniform float uTile, uLightNorm, uPxPerWorld, uPointMax, uAlpha, uInterp;
                    uniform int uFull, uPlayer;
                    uniform sampler2D uVisibility;
                    flat out vec3 vBar;
                    flat out float vAlpha;
                    void hide() { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; }
                    void main() {
                        int flags = int(aFlags);
                        vBar = vec3(0.); vAlpha = 0.;
                        if (aId < 0. || (flags & 1024) != 0 || !(aEnergy > 0.) || !(aMaxEnergy > aEnergy)) { hide(); return; }
                        vec2 current = vec2(aX, aZ) / uTile;
                        bool ghost = (flags & 65536) != 0;
                        if (uFull == 0 && !ghost && int(aOwner) != uPlayer && !(texelFetch(uVisibility, ivec2(current), 0).r > 0.)) { hide(); return; }
                        // (A body of a few pixels: no bar, it may be one hidden under its claim cell's holder.)
                        float w = 2. * aRadius + 4.;
                        if (2. * aRadius * uPxPerWorld < 8.) { hide(); return; }
                        vec2 p = mix(vec2(aPX, aPZ), vec2(aX, aZ), uInterp);
                        // (The point about the bar's middle, a world pixel round it.)
                        vec2 mid = p + vec2(0., -aRadius - 6.);
                        gl_Position = uViewProjection * vec4(mid.x / uTile, .02, mid.y / uTile, 1.);
                        float size = (w + 2.) * uPxPerWorld;
                        if (size > uPointMax) { hide(); return; }
                        gl_PointSize = size;
                        vBar = vec3(w, w + 2., clamp(aEnergy / aMaxEnergy, 0., 1.));
                        vAlpha = uAlpha * (ghost ? .5 : 1.);
                    }`, `#version 300 es
                    precision highp float;
                    flat in vec3 vBar;
                    flat in float vAlpha;
                    out vec4 outColor;
                    void main() {
                        // (World pixels from the bar's middle, y down.)
                        vec2 q = (gl_PointCoord - .5) * vBar.y;
                        if (abs(q.x) > vBar.x * .5 || abs(q.y) > 1.) discard;
                        outColor = vec4(q.x + vBar.x * .5 <= vBar.x * vBar.z ? vec3(0., 1., 0.) : vec3(.4, 0., 0.), vAlpha);
                    }`);
                this.unitBarUniforms = {};
                for (const n of ['ViewProjection','Tile','LightNorm','PxPerWorld','PointMax','Alpha','Interp','Full','Player','Visibility']) this.unitBarUniforms[n] = gl.getUniformLocation(this.unitBarProgram, 'u' + n);
            } catch (error) { console.warn('3D renderer: unit bar shader unavailable', error); this.unitBarProgram = null; }
            return !!this.unitBarProgram;
        }
        drawUnitBars(C, snapshot, F, S) {
            const gl = this.gl;
            if (!F || !F.n || !S || !S.buffer || !S.offsets || !S.offsets.has('maxEnergy')) return false;
            const ratio = this.sceneTargetSize.height / this.cssHeight;
            const tilePx = this.columnPixelScale(true, snapshot.camera.visibleWidth, snapshot.viewportWidth);
            // (Faded in from a zoom of .42 to .54, as the buildings' bars.)
            const zoom = tilePx / ratio / C.tile, alpha = Math.max(0, Math.min(1, (zoom - .42) / .12));
            if (!(alpha > 0) || !this.ensureUnitBarProgram()) return false;
            // (A vertex array of its own on the units' column buffer: maxEnergy where the glyphs' has another column.)
            const B = this.unitBarGpu || (this.unitBarGpu = { vao: gl.createVertexArray(), offsets: null, buffer: null });
            gl.bindVertexArray(B.vao);
            if (B.offsets !== S.offsets || B.buffer !== S.buffer) {
                gl.bindBuffer(gl.ARRAY_BUFFER, S.buffer);
                ['x', 'y', 'px', 'py', 'r', 'energy', 'owner', 'flags', 'id', 'maxEnergy'].forEach((name, i) => {
                    const a = F[name], type = a instanceof Float32Array ? gl.FLOAT : a instanceof Int32Array ? gl.INT : a instanceof Int16Array ? gl.SHORT : gl.UNSIGNED_BYTE;
                    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, type, false, 0, S.offsets.get(name));
                });
                B.offsets = S.offsets; B.buffer = S.buffer;
            }
            const U = this.unitBarUniforms;
            gl.useProgram(this.unitBarProgram);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(U.Tile, C.tile); gl.uniform1f(U.LightNorm, Math.max(.001, C.lightNorm));
            gl.uniform1f(U.PxPerWorld, tilePx / C.tile); gl.uniform1f(U.PointMax, this.columnPointMax || 256);
            gl.uniform1f(U.Alpha, alpha); gl.uniform1f(U.Interp, C.alpha);
            gl.uniform1i(U.Full, C.fullVisibility ? 1 : 0); gl.uniform1i(U.Player, Number.isFinite(C.player) ? C.player : -99);
            gl.uniform1i(U.Visibility, 0);
            gl.drawArrays(gl.POINTS, 0, F.n);
            return true;
        }
        // (Called by drawStructureStatus.)
        drawStructureLabels(C, snapshot, F) {
            const gl = this.gl;
            if (typeof levelVisibilityMode === 'undefined' || !(levelVisibilityMode === LEVEL_VISIBILITY_ALL || levelVisibilityMode === LEVEL_VISIBILITY_BUILDINGS)) return false;
            if (!F || !F.label || !F.n) return false;
            const ratio = this.sceneTargetSize.height / this.cssHeight;
            const tilePx = this.columnPixelScale(true, snapshot.camera.visibleWidth, snapshot.viewportWidth);
            // (About from a zoom of .62, as shouldShowBuildingLevels: faded in from .56 to .68, no pop at one zoom.)
            const zoom = tilePx / ratio / C.tile, alpha = Math.max(0, Math.min(1, (zoom - .56) / .12));
            if (!(alpha > 0)) return false;
            if (!this.ensureLabelProgram()) return false;
            // (Uploads on unit 8, the label's: unit 0 holds the visibility the passes read.)
            gl.activeTexture(gl.TEXTURE8);
            const G = Defence3Renderer3D.levelLabelGlyphs(), L = this.labelGpu || (this.labelGpu = { glyphs: null, tex: null, w: 0, rows: 0, frame: null, n: -1 });
            if (!L.glyphs) {
                L.glyphs = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, L.glyphs);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, G.width, G.height, 0, gl.RG, gl.UNSIGNED_BYTE, G.rg);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            }
            // The label column, a texture of w slots a row: uploaded when the table is another (a tick) or grew.
            if (!L.tex || L.cap !== F.cap) {
                const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
                let w = 256; while (w < max && Math.ceil(F.cap / w) > max) w *= 2;
                L.w = w; L.rows = Math.max(1, Math.ceil(F.cap / w)); L.cap = F.cap; L.frame = null;
                if (!L.tex) L.tex = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, L.tex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32I, L.w, L.rows, 0, gl.RED_INTEGER, gl.INT, null);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            }
            if (L.frame !== F || L.fver !== F.ver || L.n !== F.n) {
                gl.bindTexture(gl.TEXTURE_2D, L.tex);
                gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
                // (A live table's changed rows (_tableRowRuns); a remembered frame's, changed in place, whole. Whole
                // rows where the column holds them: the label column is the table's own array, F.cap long.)
                const runs = this._tableRowRuns(L.frame !== F ? L.frame : null, L.frame !== F ? L.n : -1, F, L.w, L.runs || (L.runs = []));
                for (let j = 0; j < runs.length; j += 2) {
                    const r0 = runs[j], r1 = runs[j + 1], s0 = r0 * L.w;
                    if (F.label.length >= r1 * L.w) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, L.w, r1 - r0, gl.RED_INTEGER, gl.INT, F.label.subarray(s0, r1 * L.w)); continue; }
                    const s1 = Math.min(F.n, r1 * L.w), full = Math.floor((s1 - s0) / L.w), rest = s1 - s0 - full * L.w;
                    if (full) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, L.w, full, gl.RED_INTEGER, gl.INT, F.label.subarray(s0, s0 + full * L.w));
                    if (rest) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0 + full, rest, 1, gl.RED_INTEGER, gl.INT, F.label.subarray(s0 + full * L.w, s1));
                }
                L.frame = F; L.fver = F.ver; L.n = F.n;
            }
            const U = this.labelUniforms;
            gl.useProgram(this.labelProgram);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(U.Tile, C.tile); gl.uniform1f(U.LightNorm, Math.max(.001, C.lightNorm));
            gl.uniform1f(U.PxPerWorld, tilePx / C.tile); gl.uniform1f(U.PointMax, this.columnPointMax || 256);
            gl.uniform1fv(U.Adv, G.adv);
            gl.uniform1i(U.Full, C.fullVisibility ? 1 : 0); gl.uniform1i(U.Player, Number.isFinite(C.player) ? C.player : -99);
            gl.uniform1i(U.W, L.w); gl.uniform1f(U.Alpha, alpha);
            gl.uniform2f(U.Cell, G.CW, G.CH); gl.uniform2f(U.Atlas, G.width / G.K, G.height / G.K);
            gl.uniform1i(U.Visibility, 0);
            gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, L.tex); gl.uniform1i(U.Label, 8);
            gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, L.glyphs); gl.uniform1i(U.Glyphs, 9);
            gl.activeTexture(gl.TEXTURE0);
            gl.drawArrays(gl.POINTS, 0, F.n);
            return true;
        }

// ---- small units: one a claim cell ----
        // Far away a screen cell of claimCellPx pixels holds several units;
        // only one of them shows. A first pass draws every small unit (a
        // sprite under claimMaxPx pixels) as a 1-pixel point into a depth
        // buffer of cells, its depth by its slot: the last slot, the one the
        // sprites' draw order puts on top, claims the cell. The sprite pass reads it right after a unit's position and
        // culls the others there (the rest of its vertex work and its
        // rasterization were ~15 of 23 ms of GPU for 2.2M units on the whole
        // map). The same unit wins a cell from frame to frame (no flicker); a
        // unit alone in its cell always draws.
        ensureClaimProgram() {
            const gl = this.gl;
            if (this.claimProgram !== undefined) return !!this.claimProgram;
            try {
                this.claimProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    precision highp int;
                    layout(location=0) in float aX;
                    layout(location=1) in float aZ;
                    layout(location=2) in float aPX;
                    layout(location=3) in float aPZ;
                    layout(location=4) in float aRadius;
                    layout(location=5) in float aEnergy;
                    layout(location=6) in float aOwner;
                    layout(location=7) in float aFlags;
                    layout(location=8) in float aAlive;
                    uniform mat4 uViewProjection;
                    uniform float uTile, uAlpha, uLightNorm, uScale, uFlat, uClaimMaxPx, uMarkerPx;
                    uniform int uFull, uPlayer;
                    uniform ivec2 uCells;
                    uniform sampler2D uVisibility;
                    out float vArea;
                    ${CLAIM_HASH_GLSL}
                    void main() {
                        vArea = 0.;
                        vec2 current = vec2(aX,aZ) / uTile;
                        vec2 p = mix(vec2(aPX,aPZ) / uTile,current,uAlpha);
                        int flags = int(aFlags);
                        bool alive = aAlive >= 0. && (flags & 1024) == 0 && aEnergy > 0.;
                        bool ghost = (flags & 65536) != 0;
                        float light = uFull != 0 || ghost ? 1. : texelFetch(uVisibility,ivec2(current),0).r / uLightNorm;
                        if (uFull == 0 && !ghost && int(aOwner) == uPlayer) light = 1.;
                        gl_Position = uViewProjection * vec4(p.x,.02,p.y,1.);
                        float size = clamp((2. * aRadius - 1.) * 1.4 / uTile, .2, 1.5);
                        float pixels = size * uScale / (uFlat > .5 ? 1. : max(.01,gl_Position.w));
                        if (!alive || light <= 0. || pixels >= uClaimMaxPx || !(gl_Position.w > 0.)) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 1.; return; }
                        // (Divided here, w 1: the depth written is the claim's
                        // exactly; through the divide it was a few float steps off.)
                        // (At its cell's centre, the cell the sprite pass reads: by its
                        // tick position.)
                        ivec2 cell = claimCell(uViewProjection * vec4(current.x, .02, current.y, 1.), uCells);
                        if (any(lessThan(cell, ivec2(0))) || any(greaterThanEqual(cell, uCells))) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 1.; return; }
                        gl_Position = vec4((vec2(cell) + .5) / vec2(uCells) * 2. - 1., claimDepth(gl_VertexID) * 2. - 1., 1.);
                        gl_PointSize = 1.;
                        // (Its sprite's area in pixels: the cell's sum, the holder's size.)
                        float e = max(pixels, uMarkerPx);
                        vArea = e * e;
                    }`, `#version 300 es
                    precision highp float;
                    in float vArea;
                    out vec4 color;
                    void main() { color = vec4(vArea, 0., 0., 0.); }`);
            } catch (err) { console.warn('[renderer3d] unit claim pass unavailable:', err && err.message || err); this.claimProgram = null; return false; }
            this.claimUniforms = {};
            for (const n of ['ViewProjection','Tile','Alpha','LightNorm','Scale','Flat','ClaimMaxPx','Full','Player','Visibility','Cells','MarkerPx']) this.claimUniforms[n] = gl.getUniformLocation(this.claimProgram, 'u' + n);
            return true;
        }
        // The claim cells of this frame's small units (the units' VAO bound).
        // Returns the cells' size, or null when the pass is off.
        drawUnitClaims(C, snapshot, F) {
            const gl = this.gl, cellPx = Defence3Renderer3D.claimCellPx;
            if (!(cellPx > 0) || !F || F.n < Defence3Renderer3D.claimMinUnits || !this.ensureClaimProgram()) return null;
            // (Cells of the target being drawn: its viewport.)
            const prevVp = gl._viewport, width = prevVp[2], height = prevVp[3];
            const cw = Math.max(1, Math.ceil(width / cellPx)), ch = Math.max(1, Math.ceil(height / cellPx));
            const K = this.claim || (this.claim = { tex: gl.createTexture(), sum: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0,
                float: !!gl.getExtension('EXT_color_buffer_float') && !!gl.getExtension('EXT_float_blend') });
            // Allocation binds the claim framebuffer too. Preserve the scene
            // target before that first-use/resize path changes the binding.
            const prevFb = gl._fb, prevClear = gl._clear;
            if (K.w !== cw || K.h !== ch) {
                // (Per cell the summed sprite area of its units: the holder's size.)
                gl.activeTexture(gl.TEXTURE14);
                gl.bindTexture(gl.TEXTURE_2D, K.sum);
                if (K.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, cw, ch, 0, gl.RED, gl.FLOAT, null);
                else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cw, ch, 0, gl.RED, gl.UNSIGNED_BYTE, null);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                gl.activeTexture(gl.TEXTURE13);
                gl.bindTexture(gl.TEXTURE_2D, K.tex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, cw, ch, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.bindFramebuffer(gl.FRAMEBUFFER, K.fb);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, K.tex, 0);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, K.sum, 0);
                K.w = cw; K.h = ch;
            }
            const depthOn = gl.isEnabled(gl.DEPTH_TEST), blendOn = gl.isEnabled(gl.BLEND), depthMaskOn = gl._depthMask;
            const [blendSrc, blendDst, blendSrcA, blendDstA] = gl._blend;
            gl.bindFramebuffer(gl.FRAMEBUFFER, K.fb);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.viewport(0, 0, cw, ch);
            gl.depthMask(true); gl.clearDepth(1); gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true);
            gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
            gl.colorMask(false, false, false, false);
            gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
            gl.useProgram(this.claimProgram);
            const U = this.claimUniforms;
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.columnVisibilityTexture); gl.uniform1i(U.Visibility, 0);
            gl.uniformMatrix4fv(U.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(U.Tile, C.tile); gl.uniform1f(U.Alpha, C.alpha); gl.uniform1f(U.LightNorm, Math.max(.001, C.lightNorm));
            gl.uniform1f(U.Scale, this.columnPixelScale(snapshot.flat2d, snapshot.camera.visibleWidth, snapshot.viewportWidth));
            gl.uniform1f(U.Flat, snapshot.flat2d ? 1 : 0); gl.uniform1f(U.ClaimMaxPx, Defence3Renderer3D.claimMaxPx * (this.sceneTargetSize.height / this.cssHeight));
            gl.uniform1i(U.Full, C.fullVisibility ? 1 : 0); gl.uniform1i(U.Player, Number.isFinite(C.player) ? C.player : -99);
            gl.uniform2i(U.Cells, cw, ch);
            gl.uniform1f(U.MarkerPx, (snapshot.flat2d ? 3 : .75) * (this.sceneTargetSize.height / this.cssHeight));
            gl.drawArrays(gl.POINTS, 0, F.n);
            if (K.float) {
                gl.colorMask(true, true, true, true); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
                gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
                gl.drawArrays(gl.POINTS, 0, F.n);
                gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
            }
            gl.colorMask(true, true, true, true);
            gl.bindFramebuffer(gl.FRAMEBUFFER, prevFb);
            gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
            // (The state as it was: the flat view draws with blending on.)
            gl.depthFunc(gl.LEQUAL);
            if (!depthOn) gl.disable(gl.DEPTH_TEST);
            gl.blendFuncSeparate(blendSrc, blendDst, blendSrcA, blendDstA);
            if (blendOn) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
            gl.depthMask(depthMaskOn);
            gl.clearColor(prevClear[0], prevClear[1], prevClear[2], prevClear[3]);
            gl.useProgram(this.columnProgram);
            gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, K.tex);
            gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, K.sum);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.columnVisibilityTexture);
            return K;
        }
        disposeFrameColumns() {
            if(this.columnModels)for(const G of this.columnModels.groups.values())G.storage.dispose(this.gl);
            if(this.columnModels)for(const G of this.columnModels.sgroups||[])if(G.buffer)this.gl.deleteBuffer(G.buffer);
            if(this.columnModels&&this.columnModels.sgs)for(const G of this.columnModels.sgs.groups.values())if(G.buffer)this.gl.deleteBuffer(G.buffer);
            if(this.cmSlotTex){this.cmSlotTex.frame=null;}
            this.columnModels=null;
            for (const S of this.columnStores || []) {
                if (S.buffer) this.gl.deleteBuffer(S.buffer);
                if (S.vao) this.gl.deleteVertexArray(S.vao);
                if (S.maskBuf) this.gl.deleteBuffer(S.maskBuf);
            }
            // Match resets and display changes clear instance buffers, not
            // the complete roster of shared model views prepared at startup.
            // prepareColumnAtlas replaces textures when match assets change.
            this.columnStores=[{},{}];this.columnLayers=null;
        }

        // Small shared geometry replaces invisible panel/model detail at army
        // scale. Positions, facing and interpolation remain entirely on GPU.
        drawScaleInstances(layer, flat) {
            if (!layer || !layer.count) return;
            const gl = this.gl;
            if (!this.scaleProgram) {
                this.scaleProgram = createProgram(gl, `#version 300 es
                    precision highp float;
                    layout(location=0) in vec3 aPosition;
                    layout(location=1) in vec3 aNormal;
                    layout(location=3) in vec4 aMotion;
                    layout(location=4) in vec4 aShape;
                    layout(location=5) in vec4 aColor;
                    uniform mat4 uViewProjection;
                    uniform float uAlpha;
                    uniform float uFlat;
                    out vec4 vColor;
                    out vec2 vLocal;
                    flat out float vKind;
                    void main() {
                        vec3 p = aPosition;
                        vLocal = p.xz * 2.0;
                        vKind = aShape.w;
                        if (aShape.w < .5 && uFlat < .5) p.xz *= 1.0 - p.y * .6;
                        p *= vec3(aShape.x, aShape.y, aShape.x);
                        float c = cos(aShape.z), s = sin(aShape.z);
                        p.xz = mat2(c,-s,s,c) * p.xz;
                        vec2 center = mix(aMotion.zw, aMotion.xy, uAlpha);
                        p += vec3(center.x, .015, center.y);
                        gl_Position = uViewProjection * vec4(p,1.0);
                        float light = uFlat > .5 ? 1.0 : .65 + .35 * max(0.0, dot(aNormal, normalize(vec3(.4,1.,.3))));
                        vColor = vec4(aColor.rgb * light, aColor.a);
                    }`, `#version 300 es
                    precision highp float;
                    in vec4 vColor;
                    in vec2 vLocal;
                    flat in float vKind;
                    uniform float uFlat;
                    layout(location=0) out vec4 color;
                    void main() {
                        if (uFlat > .5 && vKind < .5 && dot(vLocal,vLocal) > 1.) discard;
                        color = vColor;
                    }`);
                this.scaleUniforms = {};
                for (const name of ['ViewProjection', 'Alpha', 'Flat']) this.scaleUniforms[name] = gl.getUniformLocation(this.scaleProgram, 'u' + name);
                const cube = createCubeData(), plane = createPlaneData();
                this.scaleMeshes = [createMesh(gl, cube.positions, cube.normals, cube.indices), createMesh(gl, plane.positions, plane.normals, plane.indices)];
            }
            const impostor = flat || this.lodPixelsPerWorld < 4;
            const buffer = layer.upload(gl), mesh = this.scaleMeshes[impostor ? 1 : 0];
            gl.useProgram(this.scaleProgram);
            gl.uniformMatrix4fv(this.scaleUniforms.ViewProjection, false, this.tmpViewProjection);
            gl.uniform1f(this.scaleUniforms.Alpha, layer.alpha);
            gl.uniform1f(this.scaleUniforms.Flat, impostor ? 1 : 0);
            gl.bindVertexArray(mesh.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            for (let i = 0; i < 3; i++) {
                gl.enableVertexAttribArray(3 + i);
                gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, i * 16);
                gl.vertexAttribDivisor(3 + i, 1);
            }
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
            if (flat) gl.disable(gl.DEPTH_TEST);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_INT, 0, layer.count);
            gl.disable(gl.BLEND);
            gl.enable(gl.DEPTH_TEST);
            gl.drawBuffers(this.sceneDrawBuffers);
        }

        render(snapshot) {
            if (!this.enabled || !this.supported || !snapshot) return;
            // (A scene restored without the match-load overlay never reached
            // _maybePrewarm3DView: these compiled during the first camera move, 100+ ms.)
            if (!this._programsPrewarmed) { this._programsPrewarmed = true; this.prewarmPrograms(); }
            this.updateWalkSurfaces(snapshot);
            this.resizeForSnapshot(snapshot);
            this.buildViewProjection(snapshot);
            this.textureFrame = (this.textureFrame || 0) + 1;
            this.drew = true; // (A match's own: renderer.js renew3DRenderer.)
            this.resetInstanceArena();
            // Seconds for time-driven structure animation (kept small for float precision).
            this.animationTime = ((typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000) % 3600;

            let gl = this.gl;
            this.overlayDepthCache.clear();
            this.overlayDepthFrame = null;
            let overlays = snapshot.overlays || null;
            let needsOverlayDepth = !snapshot.flat2d && !!(overlays && ((overlays.bars && overlays.bars.length > 0) || (overlays.texts && overlays.texts.length > 0)));
            // Packed depth is written only for frames that read it back, and
            // with MSAA it is packed from the resolved depth texture instead.
            this.sceneDrawBuffers = needsOverlayDepth && !this.sceneSamples ? SCENE_DRAW_BUFFERS_WITH_DEPTH : SCENE_DRAW_BUFFERS_COLOR;
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneSamples ? this.msaaFramebuffer : this.sceneFramebuffer);
            gl.drawBuffers(this.sceneDrawBuffers);
            gl.disable(gl.BLEND);
            gl.depthMask(true);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            this.drawBackground(snapshot);
            this.scaleLayers = snapshot.scaleLayers || null;
            this.columnLayers = snapshot.columnLayers || null;
            if (this.scaleLayers) {
                this.pickObjects = [];
                this.unitLayerObjects = this.unitLayerRecordPicks = null;
                this.unitLayerDraws = this.staticGroups = null;
                this.unitLayerVersion = this.staticLayerVersion = -1;
                this.pickInverseViewProjection = new Float32Array(this.tmpInverseViewProjection);
                this.pickViewProjection = new Float32Array(this.tmpViewProjection);
                this.pickViewPad = this.viewPad;
                this.shadowFrame = null;
                for (const layer of this.scaleLayers) this.drawScaleInstances(layer, snapshot.flat2d);
                if (this.columnLayers) this.drawFrameColumns(this.columnLayers,snapshot);
                this.drawFx(snapshot.fx, snapshot.flat2d);
                this.drawRangeVisibility(overlays);
                this.drawSelectionMask(overlays, snapshot);
                this.drawGroundOverlays(overlays);
                this.drawSiteMarksGpu(overlays);
                this.resolveScene();
                // Glyphs have no model depth to shade: skip SSAO/shadow/outline
                // passes. Keep the user's color grading and antialiasing.
                this.presentSceneToCanvas(true);
                this.trimTopTextures();
                return;
            }
            // (Far structures of a remembered view: instance glyphs.)
            if (snapshot.glyphLayers) {
                for (const layer of snapshot.glyphLayers) if (layer) this.drawScaleInstances(layer, snapshot.flat2d);
                gl.bindVertexArray(null);
            }
            let objects = Array.isArray(snapshot.objects) ? snapshot.objects : [];
            if (snapshot.flat2d) {
                if (snapshot.flatBatch) this.drawFlatBatch(snapshot.flatBatch, !!this.columnLayers);
                else this.drawFlatSprites(objects);
                if (this.columnLayers) this.drawFrameColumns(this.columnLayers,snapshot);
                this.drawFlatUnits(); // (Not drawn among the columns: none this frame.)
                this.drawFx(snapshot.fx, true);
                this.drawRangeVisibility(snapshot.overlays);
                this.drawSelectionMask(snapshot.overlays, snapshot);
                this.drawGroundOverlays(snapshot.overlays);
                this.drawSiteMarksGpu(snapshot.overlays);
                this.resolveScene();
                this.presentSceneToCanvas(true);
                this.trimTopTextures();
                return;
            }
            // Retain the transforms/LOD actually drawn, without rebuilding the scene on clicks.
            this.pickObjects = [];
            this.pickInverseViewProjection = new Float32Array(this.tmpInverseViewProjection);
            this.pickViewPad = this.viewPad;
            this.pickViewProjection = new Float32Array(this.tmpViewProjection);
            let opaqueCubeGroups = new Map();
            let transparentCubeGroups = new Map();
            // Textured groups persist between frames (keyed as before) and are
            // listed in first-use order each frame, so the draw order matches
            // a freshly built map without rebuilding groups for every frame.
            let frame = this.textureFrame;
            let groupCaches = this.texturedGroupCaches || (this.texturedGroupCaches = [new Map(), new Map()]);
            let opaqueTexturedCubeGroups = this.opaqueTexturedGroupList || (this.opaqueTexturedGroupList = []);
            let transparentTexturedCubeGroups = this.transparentTexturedGroupList || (this.transparentTexturedGroupList = []);
            opaqueTexturedCubeGroups.length = transparentTexturedCubeGroups.length = 0;
            let opaqueMeshObjects = [];
            let transparentMeshObjects = [];
            let shadowBatches = this.beginShadowBatches();
            let shadowMeshObjects = [];
            let shadowMode = this.graphicsOptions ? this.graphicsOptions.shadows : 'simple';
            let castShadows = shadowMode === 'simple';
            this.shadowFrame = null;
            // The unit layer (drawn from its own buffer); what it cannot draw
            // joins this frame's objects.
            let unitLayer = snapshot.unitLayer || null;
            let layerAtlas = null;
            if (unitLayer) {
                layerAtlas = this.getFlatAtlas();
                layerAtlas.beginFrame(this.textureFrame);
                let rest = this.prepareUnitLayer(unitLayer, layerAtlas);
                if (rest && rest.length) objects = objects.concat(rest);
                for (let e of this.unitLayerPicks) this.pickObjects.push(e);
            } else {
                this.unitLayerDraws = null; this.unitLayerPicks = null; this.unitLayerObjects = null; this.unitLayerVersion = -1; this.unitLayerShadow = null;
            }
            let staticLayer = snapshot.staticLayer || null;
            if (staticLayer) {
                if (!layerAtlas) { layerAtlas = this.getFlatAtlas(); layerAtlas.beginFrame(this.textureFrame); }
                this.prepareStaticLayer(staticLayer);
                for (let e of this.staticGroups.picks) this.pickObjects.push(e);
            } else {
                this.staticGroups = null; this.staticLayerVersion = -1;
            }
            for (let i = 0; i < objects.length; i++) {
                let object = objects[i];
                let isTransparent = (Number(object.alpha) || 1) < 0.999;
                let figureMeshKey = this.getFigureMeshKey(object);
                let mesh = figureMeshKey ? null : this.requestModel(object);
                let textured = (object.topTextureKey && object.topTextureCanvas) || (object.sideTextureKey && object.sideTextureCanvas);
                if (object.pickSource) {
                    let pickMesh = mesh || (textured && figureMeshKey && this.getFigureMesh(figureMeshKey)) || this.getPrimitiveMesh(object);
                    // One record per object, reused between frames.
                    let entry = object._r3dPick || (object._r3dPick = { object, mesh: null });
                    entry.mesh = pickMesh;
                    this.pickObjects.push(entry);
                }
                if (castShadows) {
                    if (mesh) {
                        let shadow = this.getShadowInfo(object);
                        if (shadow) shadowMeshObjects.push({ object, shadow });
                    } else {
                        this.pushShadowInstance(object);
                    }
                }
                if (mesh) {
                    (isTransparent ? transparentMeshObjects : opaqueMeshObjects).push(object);
                } else if (textured) {
                    // Scene objects are reused between frames with the same
                    // textures and shape; only the LOD mesh key can change.
                    let groupKey = object._r3dGroupFigure === figureMeshKey ? object._r3dGroupKey : undefined;
                    if (groupKey === undefined) {
                        // Figures with exact 2D panels differ only by atlas layer.
                        let atlasPanel = !!(figureMeshKey && isAtlasPanel(object));
                        groupKey = atlasPanel
                            ? `atlas|${figureMeshKey}|anim:${Number(object.animationMode) || 0}`
                            : `${object.topTextureKey || ''}|${object.sideTextureKey || ''}|${figureMeshKey || object.renderShape || 'box'}|anim:${Number(object.animationMode) || 0}`;
                        object._r3dGroupKey = groupKey;
                        object._r3dGroupFigure = figureMeshKey;
                    }
                    let groupCache = groupCaches[isTransparent ? 1 : 0];
                    let group = groupCache.get(groupKey);
                    if (!group) {
                        group = { topTexture: null, sideTexture: null, objects: [], frame: -1, atlas: groupKey.startsWith('atlas|') };
                        groupCache.set(groupKey, group);
                    }
                    if (group.frame !== frame) {
                        group.frame = frame;
                        group.objects.length = 0;
                        group.topTexture = group.atlas ? null : this.getTopTexture(object.topTextureKey, object.topTextureCanvas);
                        // Procedural panels use the full 2D status canvas; avoid
                        // uploading the obsolete audio texture for these models.
                        group.sideTexture = !figureMeshKey && !group.atlas && object.sideTextureKey && object.sideTextureCanvas ? this.getTopTexture(object.sideTextureKey, object.sideTextureCanvas) : null;
                        (isTransparent ? transparentTexturedCubeGroups : opaqueTexturedCubeGroups).push(group);
                    }
                    group.objects.push(object);
                } else {
                    let targetGroups = isTransparent ? transparentCubeGroups : opaqueCubeGroups;
                    let groupKey = object.renderShape || 'box';
                    let group = targetGroups.get(groupKey);
                    if (!group) {
                        group = [];
                        targetGroups.set(groupKey, group);
                    }
                    group.push(object);
                }
            }
            this.drawShadows(shadowMeshObjects, shadowBatches);
            for (let object of opaqueMeshObjects) this.drawObject(object);
            let atlas = layerAtlas || (opaqueTexturedCubeGroups.length || transparentTexturedCubeGroups.length ? this.getFlatAtlas() : null);
            if (atlas && !layerAtlas) atlas.beginFrame(this.textureFrame);
            for (let group of opaqueTexturedCubeGroups) {
                this.drawTexturedCubeInstances(group.objects, group.topTexture, group.sideTexture, group.atlas ? atlas : null);
            }
            if (unitLayer) this.drawUnitLayer(atlas);
            if (staticLayer) this.drawStaticLayer(atlas);
            for (let group of opaqueCubeGroups.values()) {
                this.drawCubeInstances(group);
            }
            // Ground shadows stay below the baked surfaces. Sprite cutouts and
            // live geometry share the scene depth test and depth writes.
            if (this.columnLayers) {
                this.drawFrameColumns(this.columnLayers,snapshot);
                gl.bindVertexArray(null);
                gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
                gl.drawBuffers(this.sceneDrawBuffers);
            }
            if (shadowMode === 'detailed' || shadowMode === 'high') {
                this.renderShadowMap(snapshot, shadowMode, opaqueMeshObjects, opaqueTexturedCubeGroups, opaqueCubeGroups, atlas);
            }
            if (transparentMeshObjects.length > 0 || transparentCubeGroups.size > 0 || transparentTexturedCubeGroups.length > 0) {
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                gl.depthMask(false);
                transparentMeshObjects.sort((a, b) => {
                    let adx = a.x - snapshot.camera.centerX;
                    let adz = a.z - snapshot.camera.centerZ;
                    let bdx = b.x - snapshot.camera.centerX;
                    let bdz = b.z - snapshot.camera.centerZ;
                    return (bdx * bdx + bdz * bdz) - (adx * adx + adz * adz);
                });
                for (let object of transparentMeshObjects) this.drawObject(object);
                for (let group of transparentTexturedCubeGroups) {
                    this.drawTexturedCubeInstances(group.objects, group.topTexture, group.sideTexture, group.atlas ? atlas : null);
                }
                for (let group of transparentCubeGroups.values()) {
                    this.drawCubeInstances(group);
                }
                gl.depthMask(true);
                gl.disable(gl.BLEND);
            }
            if (this.columnLayers) this.drawColumnModelGhosts();
            if (atlas) atlas.endFrame();
            this.drawFx(snapshot.fx, false);
            this.drawRangeVisibility(overlays);
            this.drawSelectionMask(overlays, snapshot);
            this.drawGroundOverlays(overlays);
            this.drawSiteMarksGpu(overlays);
            let postNeedsDepth = !!(this.postProcess && this.graphicsOptions && this.postProcess.needsDepth(this.graphicsOptions, false));
            this.resolveScene(needsOverlayDepth || postNeedsDepth);
            if (needsOverlayDepth) this.captureOverlayDepthFrame();
            this.presentSceneToCanvas(false);
            // Delete GPU resources as well as JS entries. Never evict a texture
            // used in this frame; amortize cleanup after camera sweeps/battles.
            this.trimTopTextures();
            if (frame % 120 === 0) this.trimTexturedGroups(frame - 120);
            gl.bindVertexArray(null);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }

        ensureShadowMap(size) {
            let gl = this.gl;
            // (The maximum read once: a frame's getParameter waits for the GPU process.)
            if (this.maxTextureSize === undefined) this.maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048;
            size = Math.min(size, this.maxTextureSize);
            if (this.shadowMap && this.shadowMap.size === size) return this.shadowMap;
            if (this.shadowMap) {
                gl.deleteTexture(this.shadowMap.tex);
                gl.deleteFramebuffer(this.shadowMap.fb);
            }
            let tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
            // Hardware depth comparison with bilinear PCF.
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
            gl.bindTexture(gl.TEXTURE_2D, null);
            let fb = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
            gl.drawBuffers([gl.NONE]);
            gl.readBuffer(gl.NONE);
            this.shadowMap = { tex, fb, size, lightViewProjection: new Float32Array(16), view: new Float32Array(16) };
            return this.shadowMap;
        }

        // Settings > Shadows: detailed/high. Re-issues this frame's opaque
        // draws from the light into a depth-only target, so every geometry
        // path (animated figures, textured panels, models) casts exactly as
        // drawn. The post pass resolves it against the scene depth.
        renderShadowMap(snapshot, mode, meshObjects, texturedGroups, cubeGroups, atlas) {
            let gl = this.gl;
            let map = this.ensureShadowMap(mode === 'high' ? 4096 : 2048);
            // World units covered by the (square) map, or 0 when nothing is visible.
            let extent = buildShadowViewProjection(map.lightViewProjection, map.view, this.tmpInverseViewProjection,
                Number(snapshot.worldWidth) || 0, Number(snapshot.worldHeight) || 0, map.size);
            if (!extent) return;
            let cameraViewProjection = this.tmpViewProjection;
            let sceneDrawBuffers = this.sceneDrawBuffers;
            this.tmpViewProjection = map.lightViewProjection;
            this.sceneDrawBuffers = SHADOW_DRAW_BUFFERS;
            gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb);
            gl.viewport(0, 0, map.size, map.size);
            gl.depthMask(true);
            gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.colorMask(false, false, false, false);
            gl.enable(gl.POLYGON_OFFSET_FILL);
            gl.polygonOffset(1.6, 4);
            try {
                for (let object of meshObjects) this.drawObject(object);
                for (let group of texturedGroups) this.drawTexturedCubeInstances(group.objects, group.topTexture, group.sideTexture, group.atlas ? atlas : null);
                if (this.unitLayerDraws) this.drawUnitLayer(atlas);
                if (this.staticGroups) this.drawStaticLayer(atlas);
                // The middle LOD is still geometry. Omitting these existing
                // instance batches made whole rows suddenly lose their shadows
                // when they left the close-object budget.
                if(this.columnLayers&&(this.columnModels?.count||this.columnModels?.structGpu)) {
                    const alpha=this.layerAlpha,fly=this.layerFlyTime;
                    this.layerAlpha=this.columnModels.alpha;this.layerFlyTime=this.animationTime;
                    try {
                        for(const G of this.columnModels.groups.values())if(!G.ghost&&G.storage.count) {
                            const buffer=G.storage.upload(gl);
                            this.drawTexturedInstanceRange({first:0,count:G.storage.count,sample:G.sample,kind:G.kind,mesh:G.mesh,statusAtlas:atlas,buffer},null,null,atlas);
                        }
                        // A mid-distance-only view can have no close panel atlas.
                        if(this.columnModels.slotMode)this._cmDrawSlotGroups(this.columnModels,atlas || this.getFlatAtlas());
                        if(this.columnModels.structGpu&&this.columnModels.structFrame)this._cmStructGpu(this.columnModels,null,null,this.getFlatAtlas(),false);
                    } finally {this.layerAlpha=alpha;this.layerFlyTime=fly;}
                }
                for (let group of cubeGroups.values()) this.drawCubeInstances(group);
            } finally {
                gl.disable(gl.POLYGON_OFFSET_FILL);
                gl.colorMask(true, true, true, true);
                this.tmpViewProjection = cameraViewProjection;
                this.sceneDrawBuffers = sceneDrawBuffers;
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneSamples ? this.msaaFramebuffer : this.sceneFramebuffer);
                gl.drawBuffers(sceneDrawBuffers);
                gl.viewport(0, 0, this.sceneTargetSize.width, this.sceneTargetSize.height);
            }
            this.shadowFrame = {
                tex: map.tex, size: map.size, lightViewProjection: map.lightViewProjection,
                inverseViewProjection: this.tmpInverseViewProjection, taps: mode === 'high' ? 16 : 9,
                lightDirection: SHADOW_LIGHT_DIRECTION, worldTexel: extent / map.size
            };
        }

        trimTexturedGroups(oldestFrame) {
            for (let groupCache of this.texturedGroupCaches || []) {
                for (let [key, group] of groupCache) if (group.frame < oldestFrame) groupCache.delete(key);
            }
        }

        trimTopTextures() {
            const gl = this.gl;
            if (this.topTextureCache.size > 1024) {
                let remaining = 16;
                for (let [key, entry] of this.topTextureCache) {
                    if (entry.lastUsedFrame >= this.textureFrame - 2) continue;
                    gl.deleteTexture(entry.texture);
                    this.topTextureCache.delete(key);
                    if (--remaining <= 0 || this.topTextureCache.size <= 1024) break;
                }
            }
        }
    }

    // Temporary live diagnostic. Changing this only affects 3D sprite sampling;
    // it neither rebuilds atlases nor changes the actual 2D renderer.
    Defence3Renderer3D.blendBakedViews = true;
    // Units' baked views blended only within the middle 1/viewSharpen between two (1: evenly).
    Defence3Renderer3D.viewSharpen = 3;
    // Small units (sprites under claimMaxPx CSS pixels): one a claimCellPx cell (drawUnitClaims), in a
    // frame of claimMinUnits or more; 0: off. Sprites under oneViewPx: one baked view's metadata fetched.
    Defence3Renderer3D.claimCellPx = 1;
    Defence3Renderer3D.claimMaxPx = 6;
    Defence3Renderer3D.claimMinUnits = 20000;
    Defence3Renderer3D.oneViewPx = 0;
    // Sprites under globalViewPx CSS pixels take the camera's angles for their baked view (0: off).
    Defence3Renderer3D.globalViewPx = 16;
    // Small far sprites grow by up to this share (buildings; units 60% of it), 0: off.
    Defence3Renderer3D.farGrow = .3;
    // (Unit column uploads: runs of changed blocks this far apart sent as one; _columnStoreUploadChanged.)
    // (Runs of changed blocks this many bytes apart or less uploaded as one: a call costs about that.)
    Defence3Renderer3D.columnUploadGapBytes = 2048;
    // (Blocks the moving camera comes to before the next frame uploaded with this one, _columnStoreUploadNear.)
    Defence3Renderer3D.uploadAhead = true;
    // (Unit columns the glyphs' shader never reads, only the middle models' slot textures: uploaded when models are
    // drawn, renderer3d.js _columnStoreUploadDeferred. deferModelColumns = false: with the rest, for comparisons.)
    Defence3Renderer3D.MODEL_ONLY_COLUMNS = ['prate', 'amount'];
    Defence3Renderer3D.bakedSampling = 'filtered';
    Defence3Renderer3D.FlatSpriteBatch = FlatSpriteBatch;
    Defence3Renderer3D.PersistentInstances = PersistentInstances;
    Defence3Renderer3D.FxBatch = FxBatch;
    Defence3Renderer3D.towerOutlets = towerOutlets;
    Defence3Renderer3D.FX_MESH = { BOX: FX_MESH_BOX, ORB: FX_MESH_ORB, SPIKE: FX_MESH_SPIKE, DECAL: FX_MESH_DECAL };
    Defence3Renderer3D.FX_PATTERN = FX_PATTERN;
    Defence3Renderer3D.workshopMiniature = workshopMiniature;
    // Bake the full geometry once, independent of the runtime mesh budget.
    Defence3Renderer3D.columnBakeData = style => {
        const kind = proceduralKind(style);
        return kind ? createFigureData(kind,0,false,style.miniature) : null;
    };

    // Size the cache at the mesh/image boundary, including the actual height
    // and equipment silhouette. Tall models must not upscale a 32px picture.
    Defence3Renderer3D.columnPalette = (colorFor,owners) => {
        const normalize=color=>'#'+hexToRgb(color).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
        const colors=[normalize(colorFor(-1))];
        for(const owner of owners||[]) {
            const color=normalize(colorFor(owner));if(!colors.includes(color))colors.push(color);
        }
        const layers=Int32Array.from({length:9},(_,i)=>Math.max(0,colors.indexOf(normalize(colorFor(i-1)))));
        return {colors,layers,key:colors.join('|')+':'+Array.from(layers).join(',')};
    };
    Defence3Renderer3D.columnSnapshotSize = style => {
        const data=Defence3Renderer3D.columnBakeData(style);if(!data)return 32;
        const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
        for(let i=0;i<data.positions.length;i++) {
            const axis=i%3,value=data.positions[i]*(axis===1?style.scaleY*(style.bakeHeight||1)*(style.maxHeightRatio||1):style.scaleX);
            lo[axis]=Math.min(lo[axis],value);hi[axis]=Math.max(hi[axis],value);
        }
        const extent=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
        return Math.max(32,Math.min(128,2**Math.ceil(Math.log2(extent*12*1.12))));
    };
    Defence3Renderer3D.packColumnSnapshots = sizes => {
        const ordered=sizes.map((size,index)=>({size,index})).sort((a,b)=>b.size-a.size);
        let pixels=Math.max(128,Math.ceil(Math.sqrt(sizes.reduce((sum,size)=>sum+size*size,0))/128)*128),rects;
        for(;;pixels+=128) {
            rects=[];let x=0,y=0,row=0;
            for(const {size,index} of ordered) {
                if(x+size>pixels){x=0;y+=row;row=0;}
                rects[index]={x,y,size,code:1+((y/32)*(pixels/32)+x/32)*3+Math.log2(size/32)};
                x+=size;row=Math.max(row,size);
            }
            if(y+row<=pixels)break;
        }
        return {pixels,rects};
    };
    Defence3Renderer3D.columnFlying = style => proceduralKind(style)?.startsWith('bird');
    Defence3Renderer3D.columnRig = style => figureRig(proceduralKind(style)||'');
    Defence3Renderer3D.columnPose = (style,data,phase,mode,move,time) => {
        const out=new Float32Array(data.positions.length),point=[0,0,0],rig=figureRig(proceduralKind(style)||'');
        for(let i=0;i<data.positions.length/3;i++) {
            poseFigureVertex(point,...data.positions.slice(i*3,i*3+3),data.details,i,phase,move,mode,rig,time);
            const joint=data.details[i*4+1];
            if(Math.abs(joint)===7) {
                const x=data.positions[i*3],pivot=data.details[i*4+2],y=data.positions[i*3+1]-pivot;
                const spin=time*(.6+data.details[i*4+3])*Math.sign(joint);
                point[0]=Math.cos(spin)*x-Math.sin(spin)*y;point[1]=Math.sin(spin)*x+Math.cos(spin)*y+pivot;
            }
            out.set(point,i*3);
        }
        return out;
    };
    Defence3Renderer3D.columnView = (_stride,direction) => [(direction%16)*Math.PI/8,[.08,.35,.65,.95,1.22,1.48][Math.floor(direction/16)]];
    window.Defence3Renderer3D = Defence3Renderer3D;
})();
