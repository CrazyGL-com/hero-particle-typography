import { jsx as _jsx } from "react/jsx-runtime";
import * as React from 'react';
/* ─────────────────────────────────────────────────────────────────────────
   ParticleStage — the Three.js scene for Particle Typography Atmosphere.
   Lazy-loaded via React.lazy so the rest of the gallery isn't penalised
   with the three.js bundle. `import * as THREE` happens inside this module.

   Physics statement
     • Particles — N single characters in a dusty 3D volume. Each is one
                   instance of an InstancedBufferGeometry (a unit quad), so
                   the whole field is ONE draw call. The glyph is chosen
                   per-instance from an offscreen ATLAS (CanvasTexture) via
                   a per-instance UV offset (`aCell`).
     • Idle drift — curl-noise advection. Velocity is sampled from the curl
                   of a smooth 3D value-noise potential field, integrated
                   each frame (forward Euler). Gives divergence-free,
                   swirling, non-converging motion — the canonical "dust /
                   smoke drift" technique (Bridson et al. 2007, "Curl-Noise
                   for Procedural Fluid Flow"). Particles wrap toroidally in
                   the volume so density stays uniform.
     • Depth fog — Beer-Lambert-style falloff: a particle's alpha and size
                   fade as it recedes (smaller z, more negative) AND a
                   near-plane fade keeps particles from popping at the front
                   clip. alpha = depthFade(z) * nearFade(z) * formAlpha.
                   (See SKILL: near-plane fade is mandatory.)
     • Pointer ring — within `revealRadius` of the projected cursor, a
                   spring force pulls particles toward a ring of fixed
                   radius around the cursor (attraction), plus a tangential
                   term that rotates them around it (the vortex / stream).
                   Outside the radius the force is zero, so the rest of the
                   field keeps drifting.
     • Word reveal — target points are sampled from a word rendered to a
                   small offscreen canvas (dark pixels → world targets),
                   SHUFFLED before mapping (SKILL: shuffle targets, else the
                   bottom of the word truncates). The nearest particles to
                   the reveal anchor LERP toward those targets and adopt the
                   word's letters as their glyph; after a dwell the cluster
                   RELEASES and scatters back into drift. Words are anchored
                   AWAY from dead-centre so they never sit behind the
                   headline.

   Coordinate spaces
     • volume   — world XYZ. x ∈ [-halfW, halfW], y ∈ [-halfH, halfH],
                  z ∈ [-DEPTH, 0]. Camera on +Z looking toward -Z.
     • screen   — pointerX/Y ∈ [0,1], TOP-LEFT origin (Y down). We project
                  the cursor onto the z=Z_FOCUS plane to get a world anchor.
     • atlas    — the glyph texture, COLS×ROWS grid, [0..1]² UV, origin
                  bottom-left (Three textures are Y-up). The atlas canvas is
                  drawn Y-DOWN (canvas2d) then read Y-up — we flip the cell
                  row so glyphs aren't upside-down.
   ───────────────────────────────────────────────────────────────────────── */
// Kick off the three.js download/eval the moment this lazy chunk loads, so the
// fetch overlaps React mount + effect setup instead of starting only inside the
// init effect. The effect awaits this same promise.
const threePromise = import('three');
/* ── Volume constants (world units) ─────────────────────────────────────── */
const HALF_W = 5.6; // half-width of the volume at the focus plane
const HALF_H = 3.4; // half-height
const DEPTH = 7.0; // z spans [-DEPTH, 0]
const Z_FOCUS = -2.4; // plane the cursor projects onto / words form on
const CAM_Z = 9.0;
const FOV = 38;
const ATLAS_COLS = 8; // atlas grid columns
const MAX_GLYPHS = 96; // cap on distinct atlas cells
// Reveal lifecycle timing (seconds): form-in, hold, release-out.
const FORM_T = 0.9, HOLD_T = 1.7, RELEASE_T = 1.1;
function parseHex(hex) {
    const h = String(hex || '').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full || '000000', 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
// Frame-rate-independent exponential approach.
function approach(cur, target, dt, response = 0.18) {
    const k = 1 - Math.exp(-dt / Math.max(1e-3, response));
    return cur + (target - cur) * k;
}
// Flag an instanced attribute for upload, limiting to the active element
// range. Three.js renamed the partial-upload API around r159: older builds
// expose a single `updateRange` object, newer ones a `updateRanges` array
// populated via `addUpdateRange(start, count)`. Support both; fall back to a
// full upload if neither is present.
function uploadRange(attr, count) {
    if (!attr)
        return;
    attr.needsUpdate = true;
    if (typeof attr.clearUpdateRanges === 'function')
        attr.clearUpdateRanges();
    if (typeof attr.addUpdateRange === 'function') {
        attr.addUpdateRange(0, count);
    }
    else if (attr.updateRange) {
        attr.updateRange.offset = 0;
        attr.updateRange.count = count;
    }
}
/* ── Cheap smooth 3D value noise (for curl-noise drift) ─────────────────── */
function hash3(x, y, z) {
    // Integer hash → [0,1). No fract(sin) — uses a 32-bit int mix.
    let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (z | 0) * 1274126177;
    h = (h ^ (h >>> 13)) >>> 0;
    h = (h * 1274126177) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967295;
}
function smoothstep3(t) {
    return t * t * (3 - 2 * t);
}
function valueNoise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = smoothstep3(xf), v = smoothstep3(yf), w = smoothstep3(zf);
    const c000 = hash3(xi, yi, zi);
    const c100 = hash3(xi + 1, yi, zi);
    const c010 = hash3(xi, yi + 1, zi);
    const c110 = hash3(xi + 1, yi + 1, zi);
    const c001 = hash3(xi, yi, zi + 1);
    const c101 = hash3(xi + 1, yi, zi + 1);
    const c011 = hash3(xi, yi + 1, zi + 1);
    const c111 = hash3(xi + 1, yi + 1, zi + 1);
    const x00 = c000 + (c100 - c000) * u;
    const x10 = c010 + (c110 - c010) * u;
    const x01 = c001 + (c101 - c001) * u;
    const x11 = c011 + (c111 - c011) * u;
    const y0 = x00 + (x10 - x00) * v;
    const y1 = x01 + (x11 - x01) * v;
    return (y0 + (y1 - y0) * w) * 2 - 1; // [-1, 1]
}
// Curl of a scalar potential field, approximated by finite differences of a
// 3-component noise potential. Returns a (near) divergence-free velocity.
const _curlEps = 0.35;
function curl(out, x, y, z) {
    const e = _curlEps;
    // three independent potential components, offset so they decorrelate
    const px = (a, b, c) => valueNoise3(a, b, c);
    const py = (a, b, c) => valueNoise3(a + 31.4, b - 17.1, c + 9.2);
    const pz = (a, b, c) => valueNoise3(a - 12.7, b + 23.3, c - 5.5);
    // curl F = ( dFz/dy - dFy/dz, dFx/dz - dFz/dx, dFy/dx - dFx/dy )
    const dFz_dy = (pz(x, y + e, z) - pz(x, y - e, z)) / (2 * e);
    const dFy_dz = (py(x, y, z + e) - py(x, y, z - e)) / (2 * e);
    const dFx_dz = (px(x, y, z + e) - px(x, y, z - e)) / (2 * e);
    const dFz_dx = (pz(x + e, y, z) - pz(x - e, y, z)) / (2 * e);
    const dFy_dx = (py(x + e, y, z) - py(x - e, y, z)) / (2 * e);
    const dFx_dy = (px(x, y + e, z) - px(x, y - e, z)) / (2 * e);
    out.x = dFz_dy - dFy_dz;
    out.y = dFx_dz - dFz_dx;
    out.z = dFy_dx - dFx_dy;
}
/* ── Glyph atlas (offscreen canvas → CanvasTexture) ─────────────────────── */
function buildAtlas(THREE, chars) {
    const n = chars.length;
    const cols = ATLAS_COLS;
    const rows = Math.max(1, Math.ceil(n / cols));
    const cell = 64; // px per cell
    const cv = document.createElement('canvas');
    cv.width = cols * cell;
    cv.height = rows * cell;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#ffffff'; // white glyphs; tint applied in shader
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(cell * 0.62)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    for (let i = 0; i < n; i++) {
        const cx = (i % cols) * cell + cell / 2;
        const cy = Math.floor(i / cols) * cell + cell / 2;
        ctx.fillText(chars[i], cx, cy);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return { tex, cols, rows };
}
/* ── Word → target points (sample dark pixels of rendered text) ─────────── */
// Returns a list of {x, y} in [-1,1] (centred, Y-up), one per dark pixel,
// SHUFFLED. The caller scales into world space.
function sampleWord(word, maxPoints) {
    const W = 320, H = 90;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Fit the font size so the word spans most of the width.
    let fontPx = 70;
    ctx.font = `700 ${fontPx}px ui-monospace, Menlo, Consolas, monospace`;
    let m = ctx.measureText(word);
    const targetW = W * 0.92;
    if (m.width > targetW) {
        fontPx = Math.max(18, Math.floor(fontPx * (targetW / m.width)));
        ctx.font = `700 ${fontPx}px ui-monospace, Menlo, Consolas, monospace`;
    }
    ctx.fillText(word, W / 2, H / 2);
    const data = ctx.getImageData(0, 0, W, H).data;
    const raw = [];
    // Float-step sampling so density doesn't quantise; ~2px stride.
    const stride = 2;
    for (let y = 0; y < H; y += stride) {
        for (let x = 0; x < W; x += stride) {
            const r = data[(y * W + x) * 4];
            if (r > 120) {
                // centre + normalise to [-1,1]; canvas is Y-down so flip Y.
                raw.push((x / W) * 2 - 1, -((y / H) * 2 - 1));
            }
        }
    }
    // Shuffle pairs (Fisher-Yates over point indices).
    const count = raw.length / 2;
    const idx = new Int32Array(count);
    for (let i = 0; i < count; i++)
        idx[i] = i;
    for (let i = count - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const t = idx[i];
        idx[i] = idx[j];
        idx[j] = t;
    }
    const take = Math.min(count, maxPoints);
    const pts = new Float32Array(take * 2);
    for (let i = 0; i < take; i++) {
        pts[i * 2] = raw[idx[i] * 2];
        pts[i * 2 + 1] = raw[idx[i] * 2 + 1];
    }
    return { pts, aspect: W / H };
}
export default function ParticleStage(props) {
    const canvasRef = React.useRef(null);
    const propsRef = React.useRef(props);
    propsRef.current = props;
    const stateRef = React.useRef({
        ready: false,
        THREE: null,
        renderer: null,
        scene: null,
        camera: null,
        mesh: null,
        geom: null,
        material: null,
        atlasTex: null,
        atlasCols: ATLAS_COLS,
        atlasRows: 1,
        atlasKey: '',
        charsKey: '',
        chars: [],
        // Per-particle CPU buffers (allocated once at max, sized by `count`).
        cap: 0,
        n: 0,
        px: null,
        py: null,
        pz: null,
        vx: null,
        vy: null,
        vz: null,
        baseCell: null, // idle glyph cell index per particle
        // Instanced attributes (uploaded each frame).
        aOffset: null,
        aCell: null, // current cell index (idle or word letter)
        aAlpha: null,
        aScale: null,
        offAttr: null,
        cellAttr: null,
        alphaAttr: null,
        scaleAttr: null,
        // Reveal state
        reveal: {
            active: false,
            t: 0, // age of current reveal
            anchorX: 0,
            anchorY: 0,
            pts: null,
            letters: null, // atlas cell per target point
            members: null, // particle indices assigned to targets
            memberCount: 0,
            aspect: 4,
            word: '',
            dispersed: false, // one-time outward kick fired when this word releases
            cx: 0, // word centroid (world) — kick direction reference
            cy: 0,
        },
        idleTimer: 2.5,
        idleSlot: 0,
        // smoothed cursor (world units on focus plane)
        curX: 0,
        curY: 0,
        // Pointer influence gain: ramps 0→1 while the pointer is live and 1→0
        // once it goes inactive/away, so the ring force fully relaxes and no
        // particle is left pinned on the ring radius.
        pointerGain: 0,
        hasCursor: false,
        lastT: 0,
        rafHandle: 0,
        resizeObserver: null,
        _curlOut: { x: 0, y: 0, z: 0 },
    });
    const [ready, setReady] = React.useState(false);
    /* ── Three.js init ───────────────────────────────────────────────── */
    React.useEffect(() => {
        let cancelled = false;
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        (async () => {
            let THREE;
            try {
                THREE = await threePromise;
            }
            catch (err) {
                console.error('[particle-typography] three import failed:', err);
                return;
            }
            if (cancelled)
                return;
            const state = stateRef.current;
            state.THREE = THREE;
            const renderer = new THREE.WebGLRenderer({
                canvas,
                antialias: true,
                alpha: true,
                premultipliedAlpha: false,
                powerPreference: 'high-performance',
            });
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            state.renderer = renderer;
            const scene = new THREE.Scene();
            scene.background = null;
            state.scene = scene;
            const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 100);
            camera.position.set(0, 0, CAM_Z);
            camera.lookAt(0, 0, 0);
            state.camera = camera;
            // Allocate at the slider max so we never reallocate per-frame.
            const cap = 8000;
            state.cap = cap;
            state.px = new Float32Array(cap);
            state.py = new Float32Array(cap);
            state.pz = new Float32Array(cap);
            state.vx = new Float32Array(cap);
            state.vy = new Float32Array(cap);
            state.vz = new Float32Array(cap);
            state.baseCell = new Float32Array(cap);
            state.pr = new Float32Array(cap); // per-particle stable [0,1) brightness/size jitter
            state.aOffset = new Float32Array(cap * 3);
            state.aCell = new Float32Array(cap);
            state.aAlpha = new Float32Array(cap);
            state.aScale = new Float32Array(cap);
            state.reveal.members = new Int32Array(cap);
            buildMesh(state, propsRef.current);
            buildCharset(state, propsRef.current);
            seedParticles(state, propsRef.current);
            state.ready = true;
            state.lastT = performance.now();
            setReady(true);
        })();
        return () => {
            cancelled = true;
            const state = stateRef.current;
            if (state.rafHandle)
                cancelAnimationFrame(state.rafHandle);
            if (state.geom?.dispose)
                state.geom.dispose();
            if (state.material?.dispose)
                state.material.dispose();
            if (state.atlasTex?.dispose)
                state.atlasTex.dispose();
            if (state.renderer?.dispose)
                state.renderer.dispose();
            state.ready = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    /* ── Rebuild atlas when charset changes ──────────────────────────── */
    React.useEffect(() => {
        const state = stateRef.current;
        if (!state.ready)
            return;
        buildCharset(state, propsRef.current);
        // Reassign idle glyphs from the new charset.
        const n = state.n;
        const cset = state.chars.length;
        for (let i = 0; i < n; i++) {
            state.baseCell[i] = (Math.random() * cset) | 0;
        }
        // Cancel any active reveal that referenced old cells.
        state.reveal.active = false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.charset, ready]);
    /* ── Respond to count changes (no realloc — just change active n) ── */
    React.useEffect(() => {
        const state = stateRef.current;
        if (!state.ready)
            return;
        seedParticles(state, propsRef.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.count, ready]);
    /* ── Resize observer ─────────────────────────────────────────────── */
    React.useEffect(() => {
        const state = stateRef.current;
        const root = props.rootRef?.current;
        if (!state.ready || !root)
            return;
        const apply = () => {
            const w = root.clientWidth || 1;
            const h = root.clientHeight || 1;
            state.renderer.setSize(w, h, false);
            state.camera.aspect = w / h;
            state.camera.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(apply);
        ro.observe(root);
        state.resizeObserver = ro;
        apply();
        return () => { ro.disconnect(); state.resizeObserver = null; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.rootRef, ready]);
    /* ── Animation frame loop ────────────────────────────────────────── */
    React.useEffect(() => {
        const state = stateRef.current;
        if (!state.ready)
            return;
        const tick = (now) => {
            state.rafHandle = requestAnimationFrame(tick);
            const dt = Math.min(0.05, Math.max(0, (now - state.lastT) / 1000));
            state.lastT = now;
            stepSimulation(state, propsRef.current, dt);
            state.renderer.render(state.scene, state.camera);
        };
        state.lastT = performance.now();
        state.rafHandle = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(state.rafHandle); state.rafHandle = 0; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);
    return (_jsx("canvas", { ref: canvasRef, className: "crazygl-ptype-canvas", "aria-hidden": "true" }));
}
/* ─── Mesh / material build ────────────────────────────────────────────── */
function buildMesh(state, _p) {
    const THREE = state.THREE;
    const cap = state.cap;
    // Base quad (two triangles), vec3 corners with z=0 so we can keep the
    // built-in `position` attribute name. three.js relies on a `position`
    // attribute to determine the per-instance vertex count, and ShaderMaterial
    // auto-injects `attribute vec3 position;` + `attribute vec2 uv;` — so we
    // MUST name them `position` / `uv` (itemSize 3 / 2) and not redeclare them
    // in the shader source.
    const base = new THREE.InstancedBufferGeometry();
    const quad = new Float32Array([
        -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0,
        -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
    ]);
    const quadUv = new Float32Array([
        0, 0, 1, 0, 1, 1,
        0, 0, 1, 1, 0, 1,
    ]);
    base.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3));
    base.setAttribute('uv', new THREE.Float32BufferAttribute(quadUv, 2));
    const offAttr = new THREE.InstancedBufferAttribute(state.aOffset, 3);
    const cellAttr = new THREE.InstancedBufferAttribute(state.aCell, 1);
    const alphaAttr = new THREE.InstancedBufferAttribute(state.aAlpha, 1);
    const scaleAttr = new THREE.InstancedBufferAttribute(state.aScale, 1);
    offAttr.setUsage(THREE.DynamicDrawUsage);
    cellAttr.setUsage(THREE.DynamicDrawUsage);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    scaleAttr.setUsage(THREE.DynamicDrawUsage);
    base.setAttribute('aOffset', offAttr);
    base.setAttribute('aCell', cellAttr);
    base.setAttribute('aAlpha', alphaAttr);
    base.setAttribute('aScale', scaleAttr);
    base.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
        uniforms: {
            u_atlas: { value: null },
            u_atlasGrid: { value: new THREE.Vector2(ATLAS_COLS, 1) },
            u_color: { value: new THREE.Color(0xe6e8ef) },
            u_quadScale: { value: 0.34 }, // base world size of one glyph quad
        },
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        // Coordinate spaces:
        //   position — local quad corner, [-0.5..0.5]^2
        //   aOffset  — instance world position (volume space)
        //   atlasUV  — [0..1]^2 into the glyph atlas; cell picked by aCell
        vertexShader: 
        // NOTE: ShaderMaterial auto-injects `attribute vec3 position;` and
        // `attribute vec2 uv;` — do NOT redeclare them here.
        'precision highp float;\n' +
            'uniform vec2 u_atlasGrid;\n' +
            'uniform float u_quadScale;\n' +
            'attribute vec3 aOffset;\n' +
            'attribute float aCell;\n' +
            'attribute float aAlpha;\n' +
            'attribute float aScale;\n' +
            'varying vec2 vAtlasUv;\n' +
            'varying float vAlpha;\n' +
            'void main() {\n' +
            '  vAlpha = aAlpha;\n' +
            // Atlas cell → UV offset. Cells laid out row-major from the TOP of
            // the canvas; the texture is Y-up so flip the row to keep glyphs
            // right-way-up.
            '  float cols = u_atlasGrid.x;\n' +
            '  float rows = u_atlasGrid.y;\n' +
            '  float idx = floor(aCell + 0.5);\n' +
            '  float cx = mod(idx, cols);\n' +
            '  float cy = floor(idx / cols);\n' +
            '  float row = (rows - 1.0) - cy;\n' +
            '  vAtlasUv = (vec2(cx, row) + uv) / vec2(cols, rows);\n' +
            // Billboard: offset the quad in camera space so each glyph faces
            // the camera regardless of depth.
            '  float s = u_quadScale * aScale;\n' +
            '  vec4 mv = modelViewMatrix * vec4(aOffset, 1.0);\n' +
            '  mv.xy += position.xy * s;\n' +
            '  gl_Position = projectionMatrix * mv;\n' +
            '}\n',
        fragmentShader: 'precision highp float;\n' +
            'uniform sampler2D u_atlas;\n' +
            'uniform vec3 u_color;\n' +
            'varying vec2 vAtlasUv;\n' +
            'varying float vAlpha;\n' +
            'void main() {\n' +
            '  float m = texture2D(u_atlas, vAtlasUv).r;\n' +
            '  float a = m * vAlpha;\n' +
            '  if (a < 0.01) discard;\n' +
            '  gl_FragColor = vec4(u_color, a);\n' +
            '}\n',
    });
    const mesh = new THREE.Mesh(base, material);
    mesh.frustumCulled = false;
    state.scene.add(mesh);
    state.geom = base;
    state.material = material;
    state.mesh = mesh;
    state.offAttr = offAttr;
    state.cellAttr = cellAttr;
    state.alphaAttr = alphaAttr;
    state.scaleAttr = scaleAttr;
}
function buildCharset(state, p) {
    const THREE = state.THREE;
    // Dedupe, drop whitespace, cap.
    const seen = new Set();
    const chars = [];
    for (const ch of String(p.charset || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')) {
        if (ch === ' ' || ch === '\n' || ch === '\t')
            continue;
        if (seen.has(ch))
            continue;
        seen.add(ch);
        chars.push(ch);
        if (chars.length >= MAX_GLYPHS)
            break;
    }
    if (chars.length === 0)
        chars.push('•');
    state.chars = chars;
    const key = chars.join('');
    if (state.atlasKey === key && state.atlasTex)
        return;
    state.atlasKey = key;
    if (state.atlasTex?.dispose)
        state.atlasTex.dispose();
    const { tex, cols, rows } = buildAtlas(THREE, chars);
    state.atlasTex = tex;
    state.atlasCols = cols;
    state.atlasRows = rows;
    state.material.uniforms.u_atlas.value = tex;
    state.material.uniforms.u_atlasGrid.value.set(cols, rows);
}
/* ─── Particle seeding ─────────────────────────────────────────────────── */
function seedParticles(state, p) {
    const n = Math.max(100, Math.min(state.cap, Math.round(p.count)));
    const prevN = state.n;
    const cset = Math.max(1, state.chars.length);
    // Only seed NEW particles when growing; keep existing ones drifting.
    for (let i = (prevN < n ? prevN : 0); i < n; i++) {
        state.px[i] = (Math.random() * 2 - 1) * HALF_W;
        state.py[i] = (Math.random() * 2 - 1) * HALF_H;
        state.pz[i] = -Math.random() * DEPTH;
        state.vx[i] = 0;
        state.vy[i] = 0;
        state.vz[i] = 0;
        state.baseCell[i] = (Math.random() * cset) | 0;
        state.aCell[i] = state.baseCell[i];
        state.pr[i] = Math.random();
    }
    state.n = n;
    state.geom.instanceCount = n;
}
/* ─── Word reveal helpers ──────────────────────────────────────────────── */
// Parse the comma/newline-separated word list. Cached on state so the rAF
// loop doesn't re-split + allocate an array every frame — only re-parses when
// the `revealWords` string actually changes.
function getWords(state, p) {
    const raw = String(p.revealWords || '');
    if (state._wordsKey === raw && state._words)
        return state._words;
    const list = raw
        .split(/[,\n]/)
        .map((w) => w.trim().toUpperCase())
        .filter(Boolean);
    state._words = list.length ? list : ['CREATE'];
    state._wordsKey = raw;
    return state._words;
}
// Map a word's atlas letters: returns an Int32Array of atlas cell indices for
// each character of the word (or -1 if the glyph isn't in the atlas).
function wordCells(state, word) {
    const map = new Int32Array(word.length).fill(-1);
    for (let i = 0; i < word.length; i++) {
        const idx = state.chars.indexOf(word[i]);
        map[i] = idx; // -1 if missing
    }
    return map;
}
// Begin a reveal of `word` anchored at world (ax, ay) on the focus plane.
function startReveal(state, p, word, ax, ay) {
    const r = state.reveal;
    // Sample target points for the word (cap so dense fields still gather).
    const maxPts = Math.min(900, Math.floor(state.n * 0.4));
    const { pts, aspect } = sampleWord(word, maxPts);
    const tCount = pts.length / 2;
    if (tCount < 8) {
        r.active = false;
        return;
    }
    // Word footprint in world units. Width chosen so a typical 6-char word
    // spans ~50% of the volume width; height derived from aspect. Kept a touch
    // smaller than the frame so the formed word never clips the edge.
    const wordW = HALF_W * 0.92;
    const wordH = wordW / aspect;
    // Clamp the anchor so the whole word stays inside the volume and never
    // drifts into the LEFT zone where the headline copy lives.
    const halfWordW = wordW * 0.5;
    const halfWordH = wordH * 0.5;
    const minX = -HALF_W * 0.02 + halfWordW; // keep words right of centre-left
    const maxX = HALF_W - halfWordW - 0.2;
    const maxY = HALF_H - halfWordH - 0.15;
    const minY = -HALF_H + halfWordH + 0.15;
    ax = Math.max(minX, Math.min(maxX, ax));
    ay = Math.max(minY, Math.min(maxY, ay));
    // Which atlas cell each target point should display: tie each point to a
    // letter column of the word so the formed text reads correctly. We bucket
    // by the point's normalised x position across the word.
    const cells = wordCells(state, word);
    r.pts = pts;
    r.aspect = aspect;
    r.word = word;
    r.anchorX = ax;
    r.anchorY = ay;
    r.t = 0;
    r.active = true;
    r.dispersed = false; // arm the release-time scatter kick for this word
    // Word centroid (world) ≈ the clamped anchor on the focus plane. Used as the
    // reference point so the release kick blasts every letter radially outward.
    r.cx = ax;
    r.cy = ay;
    // Precompute per-target WORLD position and letter cell, packed into pts2/cellOf.
    const worldPts = new Float32Array(tCount * 3);
    const letterOf = new Int32Array(tCount);
    for (let i = 0; i < tCount; i++) {
        const nx = pts[i * 2]; // [-1,1] across the word
        const ny = pts[i * 2 + 1]; // [-1,1] vertical
        worldPts[i * 3] = ax + nx * wordW * 0.5;
        worldPts[i * 3 + 1] = ay + ny * wordH * 0.5;
        worldPts[i * 3 + 2] = Z_FOCUS;
        // Letter column: x in [-1,1] → [0, len-1]
        const frac = (nx + 1) * 0.5;
        let li = Math.floor(frac * word.length);
        if (li < 0)
            li = 0;
        if (li >= word.length)
            li = word.length - 1;
        letterOf[i] = cells[li];
    }
    r.worldPts = worldPts;
    r.letterOf = letterOf;
    r.tCount = tCount;
    // Assign the nearest particles to targets. Pick particles closest to the
    // anchor (so the gather reads as "local"), then map i → target i % tCount.
    const n = state.n;
    const radius = Math.max(0.1, Math.min(0.8, p.revealRadius)) * (HALF_W * 2.2);
    const cand = [];
    for (let i = 0; i < n; i++) {
        const dx = state.px[i] - ax;
        const dy = state.py[i] - ay;
        if (dx * dx + dy * dy < radius * radius)
            cand.push(i);
    }
    // SHUFFLE the local pool so a DIFFERENT set of motes forms the word each
    // reveal — the letters "shift" between reveals instead of always reusing the
    // same nearest particles. (Math.random is fine: startReveal runs in the
    // client rAF, never during SSR.)
    const shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = (Math.random() * (i + 1)) | 0;
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
    };
    shuffle(cand);
    let pool = cand;
    // If the local pool is too small, widen to the whole field (local ones first,
    // then the rest — both shuffled — so nearby motes are preferred yet vary).
    if (pool.length < tCount) {
        const seen = new Set(cand);
        const rest = [];
        for (let i = 0; i < n; i++)
            if (!seen.has(i))
                rest.push(i);
        shuffle(rest);
        pool = cand.concat(rest);
    }
    const memberCount = Math.min(tCount, pool.length);
    for (let i = 0; i < memberCount; i++)
        r.members[i] = pool[i];
    r.memberCount = memberCount;
}
/* ─── Simulation step ──────────────────────────────────────────────────── */
function stepSimulation(state, p, dt) {
    const THREE = state.THREE;
    const n = state.n;
    if (!n)
        return;
    const drift = p.reducedMotion ? 0 : Math.max(0, p.driftSpeed);
    const frozen = p.reducedMotion;
    // Effective dt for integration (frozen → 0 so the field holds a frame).
    const sdt = frozen ? 0 : dt;
    const px = state.px, py = state.py, pz = state.pz;
    const vx = state.vx, vy = state.vy, vz = state.vz;
    const aOffset = state.aOffset, aCell = state.aCell, aAlpha = state.aAlpha, aScale = state.aScale;
    const baseCell = state.baseCell;
    const curlOut = state._curlOut;
    const t = state.lastT * 0.001;
    /* ── Pointer → world anchor on the focus plane ───────────────────── */
    // pointerX/Y in [0,1] top-left. Map to the volume extents at Z_FOCUS.
    const aspect = state.camera.aspect || 16 / 9;
    // Visible half-extent at Z_FOCUS given FOV; widen X by aspect.
    const distToFocus = CAM_Z - Z_FOCUS;
    const visH = Math.tan((FOV * Math.PI) / 180 / 2) * distToFocus;
    const visW = visH * aspect;
    const targetCurX = (p.pointerX * 2 - 1) * visW;
    const targetCurY = (1 - p.pointerY * 2) * visH; // flip Y (screen is Y-down)
    if (!frozen) {
        if (!state.hasCursor && p.inputActive) {
            state.curX = targetCurX;
            state.curY = targetCurY;
            state.hasCursor = true;
        }
        if (p.inputActive) {
            state.curX = approach(state.curX, targetCurX, dt, 0.10);
            state.curY = approach(state.curY, targetCurY, dt, 0.10);
            state.hasCursor = true;
        }
    }
    // Pointer influence gain. Rises quickly while the pointer is live, then eases
    // back to 0 once it goes inactive/away. ALL ring forces scale by this, so the
    // displacement fully relaxes and curl drift can carry particles home — never a
    // permanent clump on the ring. (Slower fade-out than fade-in so the return
    // reads as a smooth settle, not a snap.)
    const pointerLive = !frozen && p.inputActive && state.hasCursor;
    state.pointerGain = approach(state.pointerGain, pointerLive ? 1 : 0, dt, pointerLive ? 0.12 : 0.28);
    /* ── Reveal scheduling ───────────────────────────────────────────── */
    const r = state.reveal;
    const words = getWords(state, p);
    const revealEnabled = Math.max(0, p.revealStrength) > 0.001;
    // Poster mode: no live pointer (reducedMotion, 'none' mode, or no cursor
    // yet). Keep one word permanently formed in a flattering off-centre spot so
    // the static thumbnail / first paint always reads as "words in the dust".
    const posterHold = !!p.isStatic;
    if (posterHold) {
        // Ensure a word is formed (offset upper-right of centre, away from the
        // headline) and HELD. As soon as it would release, form the next word.
        if (revealEnabled && !r.active) {
            const word = words[state.idleSlot % words.length];
            state.idleSlot++;
            startReveal(state, p, word, HALF_W * 0.30, HALF_H * 0.40);
            r.t = FORM_T; // jump straight to the "formed & holding" phase
        }
    }
    else if (revealEnabled) {
        // Pointer dwell OR idle timer triggers a reveal.
        state.idleTimer -= dt;
        const pointerDwelling = p.inputActive && state.hasCursor;
        if (!r.active && (state.idleTimer <= 0 || (pointerDwelling && state.idleTimer <= 1.2))) {
            const word = words[state.idleSlot % words.length];
            state.idleSlot++;
            // Anchor: toward the pointer when active, else cycle around the
            // frame edges (never dead-centre → never behind the headline).
            let ax, ay;
            if (pointerDwelling) {
                ax = state.curX;
                ay = state.curY;
            }
            else {
                const slots = [
                    [HALF_W * 0.42, HALF_H * 0.45],
                    [-HALF_W * 0.42, -HALF_H * 0.40],
                    [HALF_W * 0.40, -HALF_H * 0.45],
                    [-HALF_W * 0.40, HALF_H * 0.45],
                ];
                const s = slots[(state.idleSlot - 1) % slots.length];
                ax = s[0];
                ay = s[1];
            }
            startReveal(state, p, word, ax, ay);
            state.idleTimer = 5.5; // time before the next idle reveal
        }
    }
    const FORM = FORM_T, HOLD = HOLD_T, RELEASE = RELEASE_T;
    let formAmt = 0; // 0..1 how strongly members are pulled to targets
    if (r.active) {
        // Poster mode holds at full form forever (never advance past HOLD).
        if (!frozen && !posterHold)
            r.t += dt;
        const age = posterHold ? FORM : r.t;
        if (age < FORM) {
            formAmt = age / FORM;
            formAmt = formAmt * formAmt * (3 - 2 * formAmt); // smoothstep
        }
        else if (age < FORM + HOLD) {
            formAmt = 1;
        }
        else if (age < FORM + HOLD + RELEASE) {
            const k = (age - FORM - HOLD) / RELEASE;
            formAmt = 1 - k * k * (3 - 2 * k);
            // ── FIX (A): word DISPERSAL on end ──────────────────────────────
            // The instant the hold ends, blast every letter outward so the word
            // visibly BREAKS APART instead of slowly drifting. One-time velocity
            // kick away from the word centroid (radial), with per-particle
            // randomness so it reads as an energetic scatter, not a clean ring.
            if (!frozen && !posterHold && !r.dispersed && r.memberCount) {
                r.dispersed = true;
                const KICK = 9.5; // outward speed (world units/s) — tuned to read as a burst
                const px0 = state.px, py0 = state.py;
                const vx0 = state.vx, vy0 = state.vy, vz0 = state.vz;
                const pr0 = state.pr;
                for (let m = 0; m < r.memberCount; m++) {
                    const i = r.members[m];
                    // Direction = particle position relative to the word centroid
                    // (so outer letters fly furthest), guarded against the centre.
                    let dx = px0[i] - r.cx;
                    let dy = py0[i] - r.cy;
                    const dl = Math.sqrt(dx * dx + dy * dy) + 1e-3;
                    dx /= dl;
                    dy /= dl;
                    // Per-particle randomness: angular jitter + speed variance from
                    // the stable pr[] array (no per-frame allocation).
                    const a = (pr0[i] - 0.5) * 1.6; // ±0.8 rad spread
                    const ca = Math.cos(a), sa = Math.sin(a);
                    const rx = dx * ca - dy * sa;
                    const ry = dx * sa + dy * ca;
                    const spd = KICK * (0.6 + 0.9 * pr0[i]);
                    vx0[i] += rx * spd;
                    vy0[i] += ry * spd;
                    // A little forward (toward camera) pop + spin so it feels 3D.
                    vz0[i] += (pr0[i] - 0.35) * KICK * 0.5;
                }
            }
        }
        else {
            r.active = false;
            formAmt = 0;
        }
    }
    const revealK = Math.max(0, Math.min(1, p.revealStrength)); // 0..1 base
    const revealBoost = Math.max(0, p.revealStrength - 1); // >1 → snappier
    formAmt *= revealK + revealBoost; // strength scales the pull
    // Mark reveal members so the drift loop can skip / blend them.
    // Reset all to "not a member" via a per-frame flag array (allocate once).
    if (!state.isMember || state.isMember.length < state.cap) {
        state.isMember = new Uint8Array(state.cap);
    }
    const isMember = state.isMember;
    if (r.active && r.memberCount) {
        // Clear only previously-set flags is costly; clear the active slice.
        isMember.fill(0, 0, n);
        for (let i = 0; i < r.memberCount; i++)
            isMember[r.members[i]] = 1;
    }
    else {
        isMember.fill(0, 0, n);
    }
    /* ── Pointer ring parameters ─────────────────────────────────────── */
    const ringRadiusWorld = Math.max(0.1, Math.min(0.8, p.revealRadius)) * (HALF_W * 1.7);
    // FIX (B): drive ALL ring force by the smoothed pointerGain. When the pointer
    // leaves, gain → 0, the force vanishes, and curl drift carries motes home —
    // no permanent clump. Skip the whole block once gain is negligible.
    const pointerOn = !frozen && state.pointerGain > 0.002;
    const pGain = state.pointerGain;
    const ringMode = !!p.ringMode;
    /* ── Depth-fog params ────────────────────────────────────────────── */
    const fog = Math.max(0, p.depthFog);
    const glyphSize = Math.max(0.1, p.glyphSize);
    /* ── Per-particle integration ────────────────────────────────────── */
    const driftScale = 1.4 * drift;
    const noiseScale = 0.32; // spatial frequency of the curl field
    const timeScale = 0.06;
    for (let i = 0; i < n; i++) {
        let x = px[i], y = py[i], z = pz[i];
        if (!frozen) {
            // Curl-noise drift velocity.
            curl(curlOut, x * noiseScale, y * noiseScale, z * noiseScale + t * timeScale);
            let fx = curlOut.x * driftScale;
            let fy = curlOut.y * driftScale;
            let fz = curlOut.z * driftScale * 0.5;
            // Pointer ring force. Free-floating motes get the FULL push; formed-
            // word letters (reveal members) get only a small fraction, so a hovered
            // word still jiggles/distorts but stays readable — then the reveal pull
            // (below) eases it back to its formed shape once the pointer leaves.
            //
            // FIX (B): this is now a ONE-SIDED OUTWARD repulsion from the cursor
            // centre that fades to 0 at the ring edge AND scales by pointerGain —
            // NOT a two-sided spring toward a fixed radius. A fixed-radius spring
            // has a STABLE equilibrium on the ring, so motes pile up there and stay
            // "clumped on a ring" even after the pointer leaves. Pure outward
            // repulsion has no stable radius: motes are simply shoved aside while
            // the pointer is near, and as gain → 0 the push vanishes and the
            // always-on curl drift redistributes them back to natural motion.
            if (pointerOn) {
                const dx = x - state.curX;
                const dy = y - state.curY;
                const d2 = dx * dx + dy * dy;
                if (d2 < ringRadiusWorld * ringRadiusWorld) {
                    const member = isMember[i] === 1;
                    const fscale = (member ? 0.16 : 1.0) * pGain;
                    const d = Math.sqrt(d2) + 1e-4;
                    const falloff = 1 - d / ringRadiusWorld; // 1 at centre → 0 at edge
                    const nx = dx / d, ny = dy / d;
                    // Smooth outward push, strongest at the cursor, zero at the edge.
                    // falloff^2 keeps the far rim untouched so there's no hard ring.
                    const push = 9.0 * falloff * falloff;
                    fx += nx * push * fscale;
                    fy += ny * push * fscale;
                    if (ringMode) {
                        // Tangential rotation → the swirling stream.
                        const tx = -ny, ty = nx;
                        const swirl = 5.0 * falloff;
                        fx += tx * swirl * fscale;
                        fy += ty * swirl * fscale;
                    }
                    // Only free motes get pulled flat to the focus plane; members
                    // keep their formed depth. Scales with gain so it relaxes too.
                    if (!member)
                        fz += (Z_FOCUS - z) * 1.4 * falloff * pGain;
                }
            }
            // Integrate velocity (with damping) then position.
            vx[i] += fx * sdt;
            vy[i] += fy * sdt;
            vz[i] += fz * sdt;
            const damp = Math.exp(-sdt * 2.6);
            vx[i] *= damp;
            vy[i] *= damp;
            vz[i] *= damp;
            x += vx[i] * sdt;
            y += vy[i] * sdt;
            z += vz[i] * sdt;
            // Toroidal wrap so density stays uniform.
            if (x > HALF_W)
                x -= 2 * HALF_W;
            else if (x < -HALF_W)
                x += 2 * HALF_W;
            if (y > HALF_H)
                y -= 2 * HALF_H;
            else if (y < -HALF_H)
                y += 2 * HALF_H;
            if (z > 0)
                z -= DEPTH;
            else if (z < -DEPTH)
                z += DEPTH;
        }
        px[i] = x;
        py[i] = y;
        pz[i] = z;
        // idle glyph
        aCell[i] = baseCell[i];
        // Write instance offset.
        aOffset[i * 3] = x;
        aOffset[i * 3 + 1] = y;
        aOffset[i * 3 + 2] = z;
        // Depth fade: z=0 (near) → bright; z=-DEPTH (far) → dim. Beer-Lambert.
        const depth01 = -z / DEPTH; // 0 near .. 1 far
        const fogFade = Math.exp(-depth01 * (1.8 * fog));
        // Near-plane fade — keep particles from popping at the very front.
        // (z ranges to 0; fade the last sliver.)
        const nearFade = z > -0.4 ? Math.max(0, (-z) / 0.4) : 1;
        // Per-particle stable jitter: some chars are dim dust, some bright —
        // reads far richer than a uniform field. pr ∈ [0,1).
        const pr = state.pr[i];
        const jitter = 0.55 + 0.85 * pr; // 0.55..1.40 brightness multiplier
        // Slow per-particle twinkle so the field shimmers subtly.
        const tw = 0.85 + 0.15 * Math.sin(t * (0.6 + pr * 0.9) + pr * 31.4);
        let alpha = (0.12 + 0.88 * fogFade) * nearFade * jitter * tw;
        if (alpha > 1)
            alpha = 1;
        // Size shrinks with depth for parallax; jitter adds variety.
        let scale = glyphSize * (0.6 + 0.55 * fogFade) * (0.8 + 0.5 * pr);
        aAlpha[i] = alpha;
        aScale[i] = scale;
    }
    /* ── Reveal members: pull toward targets, override glyph ─────────── */
    // FIX (A): once the release kick has fired (r.dispersed), STOP pulling members
    // toward their letter targets and STOP damping their velocity — let the
    // outward kick + curl drift carry them apart so the word visibly scatters.
    // They revert to idle glyphs and rejoin the ambient field for re-selection.
    if (r.active && !r.dispersed && r.memberCount && formAmt > 0.001 && r.worldPts) {
        const wp = r.worldPts;
        const letterOf = r.letterOf;
        const tCount = r.tCount;
        for (let k = 0; k < r.memberCount; k++) {
            const i = r.members[k];
            const ti = k % tCount;
            const tx = wp[ti * 3], ty = wp[ti * 3 + 1], tz = wp[ti * 3 + 2];
            // LERP position toward target by formAmt (frame-rate aware).
            const lerp = frozen ? 1 : Math.min(1, formAmt * (1 - Math.exp(-dt / 0.12)) * 6.0);
            let x = px[i] + (tx - px[i]) * lerp;
            let y = py[i] + (ty - py[i]) * lerp;
            let z = pz[i] + (tz - pz[i]) * lerp;
            // also keep velocity from yanking them once released
            vx[i] *= 0.6;
            vy[i] *= 0.6;
            vz[i] *= 0.6;
            px[i] = x;
            py[i] = y;
            pz[i] = z;
            aOffset[i * 3] = x;
            aOffset[i * 3 + 1] = y;
            aOffset[i * 3 + 2] = z;
            // Glyph: the word's letter (fallback to idle cell if missing).
            const lc = letterOf[ti];
            aCell[i] = lc >= 0 ? lc : baseCell[i];
            // Formed letters are crisp & bright.
            aAlpha[i] = Math.max(aAlpha[i], 0.35 + 0.65 * formAmt);
            aScale[i] = glyphSize * (0.95 + 0.35 * formAmt);
        }
    }
    /* ── Upload instanced attributes ─────────────────────────────────── */
    // Tint + base quad size from sliders (cheap, every frame). The renderer
    // output-encodes linear → sRGB, so interpret the hex as sRGB (setRGB with
    // SRGBColorSpace stores it as linear) and the round-trip matches the hex.
    const SRGB = THREE.SRGBColorSpace;
    const [cr, cg, cb] = parseHex(p.glyphColor);
    state.material.uniforms.u_color.value.setRGB(cr, cg, cb, SRGB);
    // Upload only the active instance range each frame (works across the old
    // `.updateRange` object API and the newer `.addUpdateRange()` array API).
    uploadRange(state.offAttr, n * 3);
    uploadRange(state.cellAttr, n);
    uploadRange(state.alphaAttr, n);
    uploadRange(state.scaleAttr, n);
    // Clear color / alpha. Same sRGB round-trip handling as the glyph tint.
    if (p.transparent) {
        state.renderer.setClearColor(0x000000, 0);
    }
    else {
        const [br, bg, bb] = parseHex(p.backgroundColor);
        if (!state._clearColor)
            state._clearColor = new THREE.Color();
        state._clearColor.setRGB(br, bg, bb, SRGB);
        state.renderer.setClearColor(state._clearColor, 1);
    }
}
