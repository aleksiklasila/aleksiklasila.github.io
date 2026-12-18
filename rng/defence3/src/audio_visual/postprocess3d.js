"use strict";

// ============================================================
// 3D POST PROCESSING
// ============================================================
// Screen-space passes run after the scene is resolved from its off-screen
// target. Every effect is a compile-time variant of one composite shader, so a
// disabled effect costs nothing; only AO and bloom need their own (reduced
// resolution) passes. With nothing enabled the renderer keeps its plain blit.
(function () {
    // Presets and option normalization live in data_state.js (GRAPHICS_*).

    function compile(gl, vs, fs) {
        let make = (type, src) => {
            let s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                let msg = gl.getShaderInfoLog(s) || 'post shader compile error';
                gl.deleteShader(s);
                throw new Error(msg);
            }
            return s;
        };
        let p = gl.createProgram();
        let v = make(gl.VERTEX_SHADER, vs), f = make(gl.FRAGMENT_SHADER, fs);
        gl.attachShader(p, v); gl.attachShader(p, f);
        gl.linkProgram(p);
        gl.deleteShader(v); gl.deleteShader(f);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
            let msg = gl.getProgramInfoLog(p) || 'post program link error';
            gl.deleteProgram(p);
            throw new Error(msg);
        }
        return p;
    }

    const FULLSCREEN_VS = `#version 300 es
        layout(location = 0) in vec2 aPosition;
        out vec2 vUv;
        void main() { vUv = aPosition * 0.5 + 0.5; gl_Position = vec4(aPosition, 0.0, 1.0); }`;

    // Inverse view depth is affine in screen space on any plane, so its
    // Laplacian/extrapolation errors isolate real geometric discontinuities
    // (and the ground plane never self-occludes or outlines).
    const DEPTH_GLSL = `
        uniform highp sampler2D uDepth;
        uniform vec2 uNearFar;
        float invDepth(vec2 uv) {
            float d = texture(uDepth, uv).r;
            return (1.0 - d) / uNearFar.x + d / uNearFar.y;
        }`;

    const AO_FS = (taps) => `#version 300 es
        precision highp float;
        in vec2 vUv;
        uniform vec2 uTexel;      // depth texel size
        uniform float uProjScale; // depth pixels per world unit at view depth 1
        uniform float uWorldRadius;
        ${DEPTH_GLSL}
        out vec4 outAo;
        void main() {
            // Half-resolution UVs can lie exactly between full-resolution depth
            // texels. Anchor the plane and its neighbours to one texel center.
            vec2 center = (floor(vUv * vec2(textureSize(uDepth, 0))) + .5) * uTexel;
            float d0 = texture(uDepth, center).r;
            if (d0 >= 1.0) { outAo = vec4(1.0); return; }
            float w0 = (1.0 - d0) / uNearFar.x + d0 / uNearFar.y;
            // Distant fragments receive zero AO below eight pixels per tile.
            if (uProjScale * w0 <= 8.0) { outAo = vec4(1.0); return; }
            float wl = invDepth(center - vec2(uTexel.x, 0.0)), wr = invDepth(center + vec2(uTexel.x, 0.0));
            float wd = invDepth(center - vec2(0.0, uTexel.y)), wu = invDepth(center + vec2(0.0, uTexel.y));
            vec2 grad = vec2(abs(wr - w0) < abs(w0 - wl) ? wr - w0 : w0 - wl,
                             abs(wu - w0) < abs(w0 - wd) ? wu - w0 : w0 - wd);
            // Interleaved gradient noise rotates the kernel per pixel; the
            // composite's bilinear taps average the pattern out.
            float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            float angle = noise * 6.2831853;
            vec2 dir = vec2(cos(angle), sin(angle));
            // One golden-angle rotation per tap, without repeated trig.
            const mat2 turn = mat2(-.737368879, .675490294, -.675490294, -.737368879);
            float occ = 0.0;
            float z0 = 1.0 / w0;
            // Sample radius: a fixed world size, so near and far ground
            // (tilted views) occlude alike, clamped for the cost of far taps.
            float uRadiusPx = clamp(uWorldRadius * .75 * uProjScale / z0, 2.0, 48.0);
            for (int i = 0; i < ${taps}; i++) {
                float fi = float(i);
                float r = (fi + 0.5 + noise) / float(${taps});
                // Extrapolate to the exact depth texel that nearest filtering reads.
                vec2 off = round(dir * r * uRadiusPx);
                dir = turn * dir;
                vec2 uv = center + off * uTexel;
                float ws = invDepth(uv);
                float expected = w0 + dot(off, grad);
                float zs = 1.0 / ws;
                // Closer than the local plane by a margin, within a world radius.
                float closer = (ws - expected) * z0 * z0;
                float range = 1.0 - smoothstep(0.0, uWorldRadius, z0 - zs);
                occ += smoothstep(0.004, 0.05, closer) * range;
            }
            float ao = 1.0 - occ / float(${taps});
            // Faded out where a tile is small on the screen (full from ~24
            // pixels a tile, none from ~8): its fixed world radius there
            // covers whole buildings, which went darker as the view zoomed
            // out (by up to half), and darker than the far pictures that
            // take over from them (flat depth: never occluded).
            ao = mix(1.0, ao, smoothstep(8.0, 24.0, uProjScale / z0));
            outAo = vec4(ao, ao, ao, 1.0);
        }`;

    const BRIGHT_FS = `#version 300 es
        precision mediump float;
        in vec2 vUv;
        uniform sampler2D uColor;
        uniform vec2 uTexel; // source texel
        out vec4 outColor;
        vec3 bright(vec3 c) {
            // Luminance, so saturated team colours do not glow; lasers,
            // fire and explosions (near white) do.
            float l = dot(c, vec3(0.299, 0.587, 0.114));
            return c * smoothstep(0.66, 0.92, l);
        }
        void main() {
            // 4 bilinear taps = 16 source texels for the quarter-size target.
            vec3 c = bright(texture(uColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb)
                   + bright(texture(uColor, vUv + uTexel * vec2( 1.0, -1.0)).rgb)
                   + bright(texture(uColor, vUv + uTexel * vec2(-1.0,  1.0)).rgb)
                   + bright(texture(uColor, vUv + uTexel * vec2( 1.0,  1.0)).rgb);
            outColor = vec4(c * 0.25, 1.0);
        }`;

    // 9-tap Gaussian from 5 bilinear fetches.
    const BLUR_FS = `#version 300 es
        precision mediump float;
        in vec2 vUv;
        uniform sampler2D uColor;
        uniform vec2 uDir; // texel step along the blur axis
        out vec4 outColor;
        void main() {
            vec3 c = texture(uColor, vUv).rgb * 0.2270270270;
            c += texture(uColor, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
            c += texture(uColor, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
            c += texture(uColor, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
            c += texture(uColor, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
            outColor = vec4(c, 1.0);
        }`;

    function compositeSource(f) {
        let defs = Object.keys(f).filter(k => f[k]).map(k => '#define ' + k.toUpperCase() + ' ' + (f[k] === true ? 1 : f[k])).join('\n');
        if (f.shadowmap) defs += '\n#define SHADOW_TAPS ' + f.shadowmap;
        return `#version 300 es
        precision highp float;
        ${defs}
        in vec2 vUv;
        uniform sampler2D uColor;
        uniform vec2 uTexel;
        uniform sampler2D uAo;
        uniform vec2 uAoTexel;
        uniform sampler2D uBloom;
        uniform float uOutlineScale;
        uniform float uSharpen;   // sharpening amount
        uniform highp sampler2DShadow uShadowMap;
        uniform mat4 uInvViewProj;
        uniform mat4 uLightViewProj;
        uniform float uShadowTexel;
        uniform float uShadowWorldTexel;
        uniform vec3 uLightDir;
        uniform float uExposure;
        ${DEPTH_GLSL}
        out vec4 outColor;
        float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        #ifdef FXAA
        vec3 fxaa(vec2 uv, vec3 rgbM) {
            vec3 rgbNW = texture(uColor, uv + vec2(-1.0, -1.0) * uTexel).rgb;
            vec3 rgbNE = texture(uColor, uv + vec2( 1.0, -1.0) * uTexel).rgb;
            vec3 rgbSW = texture(uColor, uv + vec2(-1.0,  1.0) * uTexel).rgb;
            vec3 rgbSE = texture(uColor, uv + vec2( 1.0,  1.0) * uTexel).rgb;
            float lNW = luma(rgbNW), lNE = luma(rgbNE), lSW = luma(rgbSW), lSE = luma(rgbSE), lM = luma(rgbM);
            float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
            float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
            if (lMax - lMin < max(0.0312, lMax * 0.125)) return rgbM;
            vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
            float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
            float rcpMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
            dir = clamp(dir * rcpMin, vec2(-8.0), vec2(8.0)) * uTexel;
            vec3 a = 0.5 * (texture(uColor, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uColor, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
            vec3 b = a * 0.5 + 0.25 * (texture(uColor, uv - dir * 0.5).rgb + texture(uColor, uv + dir * 0.5).rgb);
            float lB = luma(b);
            return (lB < lMin || lB > lMax) ? a : b;
        }
        #endif
        void main() {
            vec3 base = texture(uColor, vUv).rgb;
            vec3 c = base;
        #ifdef FXAA
            c = fxaa(vUv, base);
        #endif
        #ifdef SHADOWMAP
            {
                float d = texture(uDepth, vUv).r;
                if (d < 1.0) {
                    vec2 ndc = vUv * 2.0 - 1.0;
                    vec4 wh = uInvViewProj * vec4(ndc, d * 2.0 - 1.0, 1.0);
                    vec3 world = wh.xyz / wh.w;
                    // Surface normal from depth, facing the camera.
                    vec3 n = normalize(cross(dFdx(world), dFdy(world)));
                    vec4 nearH = uInvViewProj * vec4(ndc, -1.0, 1.0);
                    if (dot(n, world - nearH.xyz / nearH.w) > 0.0) n = -n;
                    // Faces turned from the light are already in cel shade;
                    // only lit faces receive cast shadows (no double darkening
                    // and no acne at grazing angles).
                    float facing = smoothstep(0.08, 0.28, dot(n, uLightDir));
                    // Normal offset of ~1.5 shadow texels.
                    world += n * uShadowWorldTexel * 1.5;
                    vec4 lp = uLightViewProj * vec4(world, 1.0);
                    vec3 sc = lp.xyz / lp.w * 0.5 + 0.5;
                    if (all(greaterThan(sc.xy, vec2(0.0))) && all(lessThan(sc.xy, vec2(1.0))) && sc.z < 1.0) {
                        float z = sc.z - 0.0008;
                        float lit = 0.0;
                        // Factor the same box filter into pairs of adjacent
                        // comparisons. A bilinear tap at their weighted centre
                        // gives both, including the fractional edge weights.
            #if SHADOW_TAPS == 16
                        vec2 f = fract(sc.xy / uShadowTexel);
                        vec2 center = sc.xy + (.5 - f) * uShadowTexel;
                        vec2 left = 2. - f, right = 1. + f;
                        vec2 lo = center + (-2. + 1. / left) * uShadowTexel;
                        vec2 hi = center + (1. + f / right) * uShadowTexel;
                        vec3 xs = vec3(lo.x, center.x, hi.x), ys = vec3(lo.y, center.y, hi.y);
                        vec3 wx = vec3(left.x, 1., right.x), wy = vec3(left.y, 1., right.y);
                        for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++)
                            lit += wx[x] * wy[y] * texture(uShadowMap, vec3(xs[x], ys[y], z));
                        lit *= 1.0 / 16.0;
            #else
                        vec2 f = fract(sc.xy / uShadowTexel - .5);
                        vec2 center = sc.xy - f * uShadowTexel;
                        vec2 left = 2. - f, right = 1. + f;
                        vec2 lo = center + (-1. + 1. / left) * uShadowTexel;
                        vec2 hi = center + (1. + f / right) * uShadowTexel;
                        vec2 xs = vec2(lo.x, hi.x), ys = vec2(lo.y, hi.y);
                        vec2 wx = vec2(left.x, right.x), wy = vec2(left.y, right.y);
                        for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++)
                            lit += wx[x] * wy[y] * texture(uShadowMap, vec3(xs[x], ys[y], z));
                        lit *= 1.0 / 9.0;
            #endif
                        c *= mix(1.0, mix(0.5, 1.0, lit), facing);
                    }
                }
            }
        #endif
        #ifdef SHARPEN
            {
                vec3 n = texture(uColor, vUv + vec2(uTexel.x, 0.0)).rgb;
                vec3 s = texture(uColor, vUv - vec2(uTexel.x, 0.0)).rgb;
                vec3 e = texture(uColor, vUv + vec2(0.0, uTexel.y)).rgb;
                vec3 w = texture(uColor, vUv - vec2(0.0, uTexel.y)).rgb;
                vec3 lo = min(base, min(min(n, s), min(e, w)));
                vec3 hi = max(base, max(max(n, s), max(e, w)));
                // Dense outlines must not turn into clipped black/white halos
                // at rest, then change brightness when subpixel panning filters
                // them. Bound the correction to the existing local contrast;
                // keep FXAA, shadows and AO intact (only limit the correction).
                vec3 correction = (base * 4.0 - n - s - e - w) * uSharpen;
                correction *= 1.0 - smoothstep(.12, .6, luma(hi - lo));
                c += clamp(correction, lo - base, hi - base);
            }
        #endif
        #ifdef AO
            {
                // 4 bilinear taps over the reduced-size AO smooth its noise.
                float ao = texture(uAo, vUv + uAoTexel * vec2(-0.75, -0.75)).r + texture(uAo, vUv + uAoTexel * vec2(0.75, -0.75)).r
                         + texture(uAo, vUv + uAoTexel * vec2(-0.75, 0.75)).r + texture(uAo, vUv + uAoTexel * vec2(0.75, 0.75)).r;
                c *= mix(0.45, 1.0, ao * 0.25);
            }
        #endif
        #ifdef OUTLINE
            {
                float d0 = texture(uDepth, vUv).r;
                if (d0 < 1.0) {
                    vec2 s = uTexel * uOutlineScale;
                    float w0 = invDepth(vUv);
                    float lap = invDepth(vUv + vec2(s.x, 0.0)) + invDepth(vUv - vec2(s.x, 0.0))
                              + invDepth(vUv + vec2(0.0, s.y)) + invDepth(vUv - vec2(0.0, s.y)) - 4.0 * w0;
                    // Only the far side of a silhouette inks, keeping lines one
                    // pixel wide and on the ground rather than on the object.
                    float edge = smoothstep(0.035, 0.12, lap / w0);
                    c *= 1.0 - 0.62 * edge;
                }
            }
        #endif
        #ifdef BLOOM
            c += texture(uBloom, vUv).rgb * 0.32 * (1.0 - clamp(c, 0.0, 1.0));
        #endif
        #ifdef GRADE
            {
                // Soft contrast and a warm, restrained palette. Strong curves
                // clip tiny saturated details differently at each sample phase.
                c = clamp(c, 0.0, 1.0);
                c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
                float l = luma(c);
                c = mix(vec3(l), c, 1.04) * vec3(1.02, 1.0, 0.97);
                vec2 v = vUv - 0.5;
                c *= 1.0 - 0.2 * smoothstep(0.18, 0.62, dot(v, v));
            }
        #endif
        #ifdef EXPOSURE
            {
                // The player's brightness: every tone lifted (or lowered) by the
                // gain uExposure, white stays white.
                c = clamp(c, 0.0, 1.0);
                c = c * uExposure / (1.0 + (uExposure - 1.0) * c);
            }
        #endif
            outColor = vec4(c, 1.0);
        }`;
    }

    function makeTarget(gl, internal, format, type) {
        let tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        let fb = gl.createFramebuffer();
        return { tex, fb, width: 0, height: 0, internal, format, type };
    }

    function sizeTarget(gl, t, width, height) {
        if (t.width === width && t.height === height) return;
        t.width = width; t.height = height;
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, t.internal, width, height, 0, t.format, t.type, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    }

    class Defence3PostProcess {
        // (previous: the last match's, for its compiled programs.)
        constructor(gl, previous = null) {
            this.gl = gl;
            this.programs = previous ? previous.programs : new Map();
            this.targets = null;
            this.stats = { passes: 0 };
            // A new settings variant compiled on the frame that first needed
            // it: 55-140 ms on the page. With this extension it compiles in
            // the background while the last ready variant keeps drawing.
            this.parallel = typeof gl.getExtension === 'function' ? gl.getExtension('KHR_parallel_shader_compile') : null;
            this.lastReady = null;
        }

        // Features the composite pass needs for these options and this frame.
        features(options, flat) {
            return {
                fxaa: options.aa === 'fxaa' || options.aa === 'msaa_fxaa',
                sharpen: !!options.sharpen,
                ao: !flat && options.ao !== 'off',
                outline: !flat && !!options.outline,
                bloom: !!options.bloom,
                grade: !!options.grade,
                // Shadow-mapped modes: the tap count (0 = none).
                shadowmap: !flat && (options.shadows === 'detailed' || options.shadows === 'high') ? (options.shadows === 'high' ? 16 : 9) : 0,
                // The player's brightness (frame.exposure, the top bar's slider).
                exposure: true
            };
        }

        isActive(options, flat) {
            let f = this.features(options, flat);
            // (The brightness alone needs no pass: the plain blit has it too.)
            for (let k in f) if (f[k] && k !== 'exposure') return true;
            return false;
        }

        needsDepth(options, flat) {
            let f = this.features(options, flat);
            return !!(f.ao || f.outline || f.shadowmap);
        }

        // The program for a variant, or null while it still compiles in the
        // background (asking a pending program's status would wait for it).
        program(key, build) {
            let entry = this.programs.get(key);
            let gl = this.gl;
            if (!entry) {
                if (!this.parallel) {
                    entry = { program: compile(gl, FULLSCREEN_VS, build()), pending: true };
                    this.programs.set(key, entry);
                    return this.finishProgram(entry);
                }
                let make = (type, src) => { let s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
                let program = gl.createProgram();
                let vs = make(gl.VERTEX_SHADER, FULLSCREEN_VS), fs = make(gl.FRAGMENT_SHADER, build());
                gl.attachShader(program, vs); gl.attachShader(program, fs);
                gl.linkProgram(program);
                entry = { program, vs, fs, pending: true };
                this.programs.set(key, entry);
            }
            if (!entry.pending) return entry;
            if (entry.vs && !gl.getProgramParameter(entry.program, this.parallel.COMPLETION_STATUS_KHR)) return null;
            return this.finishProgram(entry);
        }

        finishProgram(entry) {
            let gl = this.gl, program = entry.program;
            if (entry.vs) {
                let ok = gl.getProgramParameter(program, gl.LINK_STATUS);
                let msg = ok ? '' : (gl.getShaderInfoLog(entry.fs) || gl.getShaderInfoLog(entry.vs) || gl.getProgramInfoLog(program) || 'post program link error');
                gl.deleteShader(entry.vs); gl.deleteShader(entry.fs); entry.vs = entry.fs = null;
                if (!ok) { gl.deleteProgram(program); throw new Error(msg); }
            }
            let uniforms = {};
            let count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) || 0;
            for (let i = 0; i < count; i++) {
                let info = gl.getActiveUniform(program, i);
                if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
            }
            entry.uniforms = uniforms;
            entry.pending = false;
            return entry;
        }

        // Every program a variant draws with, started together; null until
        // all are ready.
        variantPrograms(f, aoTaps) {
            let list = {
                ao: f.ao ? this.program('ao' + aoTaps, () => AO_FS(aoTaps)) : true,
                bright: f.bloom ? this.program('bright', () => BRIGHT_FS) : true,
                blur: f.bloom ? this.program('blur', () => BLUR_FS) : true,
                composite: this.program(compositeKey(f), () => compositeSource(f))
            };
            for (let k in list) if (!list[k]) return null;
            return list;
        }

        ensureTargets() {
            if (this.targets) return this.targets;
            let gl = this.gl;
            this.targets = {
                ao: makeTarget(gl, gl.R8, gl.RED, gl.UNSIGNED_BYTE),
                bloomA: makeTarget(gl, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE),
                bloomB: makeTarget(gl, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE)
            };
            return this.targets;
        }

        drawQuad(vao) {
            let gl = this.gl;
            gl.bindVertexArray(vao);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            this.stats.passes++;
        }

        // frame: { colorTex, depthTex, width, height, near, far, flat,
        //          quadVao, pixelsPerWorld, pixelRatio }
        // false: nothing drawn (the caller blits the scene as it is).
        render(options, frame) {
            let gl = this.gl;
            let f = this.features(options, frame.flat);
            // Shadow-mapped modes resolve only once the map exists this frame.
            if (f.shadowmap && !frame.shadow) f.shadowmap = 0;
            let aoHigh = options.ao === 'high', aoTaps = aoHigh ? 16 : 8;
            let programs = this.variantPrograms(f, aoTaps);
            if (programs) this.lastReady = { f, aoHigh, aoTaps, programs, depth: this.needsDepth(options, frame.flat) };
            else {
                // Still compiling: the last ready variant, if this frame has
                // what it reads (depth is resolved only for options needing
                // it; the shadow map only when shadows are on).
                let last = this.lastReady;
                let depth = this.needsDepth(options, frame.flat);
                if (!last || ((last.f.ao || last.f.outline || last.f.shadowmap) && !depth) || (last.f.shadowmap && !frame.shadow)) return false;
                ({ f, aoHigh, aoTaps, programs } = last);
            }
            this.stats.passes = 0;
            let { width, height } = frame;
            gl.disable(gl.DEPTH_TEST);
            gl.disable(gl.BLEND);
            gl.activeTexture(gl.TEXTURE0);
            let targets = (f.ao || f.bloom) ? this.ensureTargets() : null;

            if (f.ao) {
                let div = aoHigh ? 1 : 2;
                let t = targets.ao;
                sizeTarget(gl, t, Math.max(1, Math.ceil(width / div)), Math.max(1, Math.ceil(height / div)));
                let p = programs.ao;
                gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
                gl.viewport(0, 0, t.width, t.height);
                gl.useProgram(p.program);
                gl.bindTexture(gl.TEXTURE_2D, frame.depthTex);
                gl.uniform1i(p.uniforms.uDepth, 0);
                gl.uniform2f(p.uniforms.uNearFar, frame.near, frame.far);
                gl.uniform2f(p.uniforms.uTexel, 1 / width, 1 / height);
                gl.uniform1f(p.uniforms.uProjScale, frame.projectionScale || (frame.pixelsPerWorld || 40) * 20);
                gl.uniform1f(p.uniforms.uWorldRadius, 0.6);
                this.drawQuad(frame.quadVao);
            }

            if (f.bloom) {
                let bw = Math.max(1, Math.ceil(width / 4)), bh = Math.max(1, Math.ceil(height / 4));
                sizeTarget(gl, targets.bloomA, bw, bh);
                sizeTarget(gl, targets.bloomB, bw, bh);
                let bright = programs.bright;
                gl.bindFramebuffer(gl.FRAMEBUFFER, targets.bloomA.fb);
                gl.viewport(0, 0, bw, bh);
                gl.useProgram(bright.program);
                gl.bindTexture(gl.TEXTURE_2D, frame.colorTex);
                gl.uniform1i(bright.uniforms.uColor, 0);
                gl.uniform2f(bright.uniforms.uTexel, 1 / width, 1 / height);
                this.drawQuad(frame.quadVao);
                let blur = programs.blur;
                gl.useProgram(blur.program);
                gl.uniform1i(blur.uniforms.uColor, 0);
                gl.bindFramebuffer(gl.FRAMEBUFFER, targets.bloomB.fb);
                gl.bindTexture(gl.TEXTURE_2D, targets.bloomA.tex);
                gl.uniform2f(blur.uniforms.uDir, 1 / bw, 0);
                this.drawQuad(frame.quadVao);
                gl.bindFramebuffer(gl.FRAMEBUFFER, targets.bloomA.fb);
                gl.bindTexture(gl.TEXTURE_2D, targets.bloomB.tex);
                gl.uniform2f(blur.uniforms.uDir, 0, 1 / bh);
                this.drawQuad(frame.quadVao);
            }

            let p = programs.composite;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, width, height);
            gl.useProgram(p.program);
            let u = p.uniforms;
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, frame.colorTex);
            gl.uniform1i(u.uColor, 0);
            if (u.uTexel) gl.uniform2f(u.uTexel, 1 / width, 1 / height);
            if (u.uDepth) {
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, frame.depthTex);
                gl.uniform1i(u.uDepth, 1);
                gl.uniform2f(u.uNearFar, frame.near, frame.far);
            }
            if (u.uOutlineScale) gl.uniform1f(u.uOutlineScale, Math.max(1, Math.round(frame.pixelRatio || 1)));
            if (u.uExposure) gl.uniform1f(u.uExposure, frame.exposure || 1);
            if (u.uSharpen) gl.uniform1f(u.uSharpen, GRAPHICS_SHARPEN_AMOUNT[String(options.sharpen)] || GRAPHICS_SHARPEN_AMOUNT.true);
            if (u.uShadowMap && frame.shadow) {
                gl.activeTexture(gl.TEXTURE4);
                gl.bindTexture(gl.TEXTURE_2D, frame.shadow.tex);
                gl.uniform1i(u.uShadowMap, 4);
                gl.uniformMatrix4fv(u.uInvViewProj, false, frame.shadow.inverseViewProjection);
                gl.uniformMatrix4fv(u.uLightViewProj, false, frame.shadow.lightViewProjection);
                gl.uniform1f(u.uShadowTexel, 1 / frame.shadow.size);
                gl.uniform1f(u.uShadowWorldTexel, frame.shadow.worldTexel);
                gl.uniform3fv(u.uLightDir, frame.shadow.lightDirection);
            }
            if (u.uAo) {
                gl.activeTexture(gl.TEXTURE2);
                gl.bindTexture(gl.TEXTURE_2D, targets.ao.tex);
                gl.uniform1i(u.uAo, 2);
                gl.uniform2f(u.uAoTexel, 1 / targets.ao.width, 1 / targets.ao.height);
            }
            if (u.uBloom) {
                gl.activeTexture(gl.TEXTURE3);
                gl.bindTexture(gl.TEXTURE_2D, targets.bloomA.tex);
                gl.uniform1i(u.uBloom, 3);
            }
            this.drawQuad(frame.quadVao);
            for (let unit = 4; unit >= 0; unit--) {
                gl.activeTexture(gl.TEXTURE0 + unit);
                gl.bindTexture(gl.TEXTURE_2D, null);
            }
            gl.bindVertexArray(null);
            gl.enable(gl.DEPTH_TEST);
            return true;
        }
    }

    function compositeKey(f) {
        return 'c:' + Object.keys(f).filter(k => f[k]).map(k => k + '=' + f[k]).join(',');
    }

    Defence3PostProcess.compositeSource = compositeSource;
    Defence3PostProcess.AO_FS = AO_FS;
    Defence3PostProcess.BRIGHT_FS = BRIGHT_FS;
    Defence3PostProcess.BLUR_FS = BLUR_FS;
    Defence3PostProcess.FULLSCREEN_VS = FULLSCREEN_VS;
    window.Defence3PostProcess = Defence3PostProcess;
})();
