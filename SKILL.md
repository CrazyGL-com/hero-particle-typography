---
name: particle-typography
description: "A dusty 3D volume of tiny floating characters — abstract micro-typography drifting in depth. The pointer pulls characters into rings and streams, and where the cursor dwells the dust briefly organises itself into a real word before scattering back into the haze."
metadata:
  author: "@ybouane"
  version: "0.1.1"
---

## How To Use This Skill

Use this skill to help users work with the `particle-typography` effect.

First consider whether the official React component is enough. If the user wants the standard hero with configuration changes, use `npm install @crazygl/hero-particle-typography` directly and customize it with the available props.

- CrazyGL hero page: https://crazygl.com/hero/particle-typography
- GitHub repository: https://github.com/crazygl-com/hero-particle-typography

Here is the list of props / customizations that the react component supports:
{
  "sections": [
    {
      "label": "Content",
      "fields": [
        {
          "id": "contentType",
          "label": "Content Type",
          "type": "select",
          "default": "heading",
          "options": [
            {
              "label": "Heading",
              "value": "heading"
            },
            {
              "label": "Two Columns",
              "value": "two-columns"
            },
            {
              "label": "Custom",
              "value": "custom"
            }
          ]
        },
        {
          "id": "heading",
          "label": "Heading",
          "type": "text",
          "default": "Words in the dust.",
          "showWhen": {
            "contentType": "heading"
          }
        },
        {
          "id": "subheading",
          "label": "Subheading",
          "type": "textarea",
          "default": "Thousands of tiny characters drift in depth like dust. Move your cursor — they gather into rings, and where you dwell they briefly spell a word before scattering.",
          "showWhen": {
            "contentType": "heading"
          }
        },
        {
          "id": "column1",
          "label": "Column 1",
          "type": "node",
          "default": "<h2>Micro-typography</h2><p>The background is built from real glyphs — thousands of single characters floating in a dusty 3D volume, fading with depth.</p>",
          "showWhen": {
            "contentType": "two-columns"
          }
        },
        {
          "id": "column2",
          "label": "Column 2",
          "type": "node",
          "default": "<h2>Words form near you</h2><p>Hover a region and the nearby dust organises into a word, then releases and scatters back into the haze.</p>",
          "showWhen": {
            "contentType": "two-columns"
          }
        },
        {
          "id": "content",
          "label": "Content",
          "type": "node",
          "default": "<h1>Words in the dust.</h1>",
          "showWhen": {
            "contentType": "custom"
          }
        }
      ]
    },
    {
      "label": "Particles",
      "fields": [
        {
          "id": "count",
          "label": "Character count",
          "type": "slider",
          "default": 2200,
          "min": 1500,
          "max": 8000,
          "step": 100,
          "description": "How many individual characters drift in the volume. Higher reads as a denser, finer haze; the word-reveal also gets cleaner with more particles."
        },
        {
          "id": "charset",
          "label": "Character set",
          "type": "text",
          "default": "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
          "description": "The pool of glyphs the idle dust is drawn from. Letters + digits read as code/typography; add punctuation or swap to katakana for a different texture."
        },
        {
          "id": "glyphColor",
          "label": "Glyph colour",
          "type": "color",
          "default": "#e6e8ef",
          "description": "Colour of the characters. Pale on a dark backdrop is the premium default; invert both for a light-mode editorial feel."
        },
        {
          "id": "backgroundColor",
          "label": "Background colour",
          "type": "color",
          "default": "#07080d",
          "description": "Deep backdrop the dust floats over. Near-black makes the depth fog read; raise toward navy for a softer tone.",
          "showWhen": {
            "transparent": false
          }
        },
        {
          "id": "glyphSize",
          "label": "Glyph size",
          "type": "slider",
          "default": 1.1,
          "min": 0.5,
          "max": 3,
          "step": 0.05,
          "description": "Base on-screen size of each character. Small (≈0.7) reads as fine dust; large (≈2) reads as bold drifting letters."
        }
      ]
    },
    {
      "label": "Drift",
      "fields": [
        {
          "id": "driftSpeed",
          "label": "Drift speed",
          "type": "slider",
          "default": 0.4,
          "min": 0,
          "max": 2,
          "step": 0.02,
          "description": "How fast the curl-noise drift moves the dust. 0 freezes the field; 0.4 is a calm ambient float; 2 is an active swirl."
        },
        {
          "id": "depthFog",
          "label": "Depth fog",
          "type": "slider",
          "default": 1,
          "min": 0,
          "max": 2,
          "step": 0.02,
          "description": "Strength of the atmospheric fade with depth. Higher sinks far characters deeper into the backdrop for a richer sense of volume."
        }
      ]
    },
    {
      "label": "Reveal",
      "fields": [
        {
          "id": "revealWords",
          "label": "Reveal words",
          "type": "text",
          "default": "CREATE,DESIGN,BUILD,IMAGINE",
          "description": "Comma-separated words the dust briefly forms where the pointer dwells (and on an idle timer). Keep them short — long words spread thin across the field."
        },
        {
          "id": "revealRadius",
          "label": "Reveal radius",
          "type": "slider",
          "default": 0.8,
          "min": 0.1,
          "max": 0.8,
          "step": 0.01,
          "description": "How large an area around the pointer gets pulled into a word / ring. Small = a tight cluster; large = a sweeping gather."
        },
        {
          "id": "revealStrength",
          "label": "Reveal strength",
          "type": "slider",
          "default": 0.12,
          "min": 0,
          "max": 2,
          "step": 0.02,
          "description": "How strongly characters snap toward the word target. 0 disables the reveal (rings only); 2 forms crisp words almost instantly."
        },
        {
          "id": "ringMode",
          "label": "Ring mode",
          "type": "toggle",
          "default": true,
          "description": "When on, the pointer also rotates nearby characters into a swirling ring (a vortex stream). Off keeps the pull purely radial."
        }
      ]
    },
    {
      "label": "Backdrop",
      "fields": [
        {
          "id": "transparent",
          "label": "Transparent background",
          "type": "toggle",
          "default": false,
          "description": "Drop the dark backdrop so the dust composes over whatever sits behind the hero on your page."
        }
      ]
    }
  ]
}

If the user asks for a different layout, a new interaction, a custom composition, or an effect inspired by this hero rather than the hero itself, continue through the rest of this skill. Those instructions describe how the effect works internally so you can rebuild, remix, or integrate it in a more custom way.

# Particle Typography — reproduction guide

## What it is

A dusty 3D volume of thousands of single characters (abstract micro-typography) drifting in depth with curl-noise. The whole field is ONE instanced draw call: each character is a billboarded quad whose glyph is picked per-instance from an offscreen atlas. The pointer pushes nearby characters outward into a swirling ring; dwelling (or an idle timer) gathers nearby motes into a real word sampled from rendered text, then releases them in an outward burst. Built with three.js (lazy-loaded), simulated on the CPU.

## Tech & dependencies

- Runtime: React + `@crazygl/core` (`CrazyGLWrapper`, `useContent`, `useHeroReady`). The three scene runs its own `requestAnimationFrame` loop (not `useHeroAnimationFrame`).
- npm dep: `three` (WebGLRenderer, InstancedBufferGeometry, ShaderMaterial, CanvasTexture). Imported inside the lazy `ParticleStage` chunk.
- CPU particle sim (positions/velocities in Float32Arrays); GPU just billboards + samples the atlas.

## How it works

**Volume.** World box `x∈[-5.6,5.6]`, `y∈[-3.4,3.4]`, `z∈[-7,0]`. Camera on +Z at z=9, FOV 38, focus plane `Z_FOCUS=-2.4`.

**Instanced glyphs.** A single `InstancedBufferGeometry` (unit quad + uv) with per-instance attributes `aOffset` (world pos), `aCell` (atlas cell index), `aAlpha`, `aScale`, all `DynamicDrawUsage`. The vertex shader billboards: `mv = modelViewMatrix·aOffset; mv.xy += position.xy·s; gl_Position = projection·mv`, and computes the atlas UV from `aCell` (row-flipped because the canvas is Y-down but textures are Y-up). The fragment samples the atlas red channel × `vAlpha`, tinted by `u_color`. Normal-blended, `depthWrite:false`.

**Atlas.** Charset (deduped, ≤96 glyphs) drawn white into an 8-column CanvasTexture grid (64px cells, monospace).

**Drift.** Curl-noise advection: velocity = curl of a 3-component value-noise potential (finite differences, `eps=0.35`), giving divergence-free swirl. Forward-Euler integrate with damping (`exp(-dt·2.6)`); particles wrap toroidally so density stays uniform. `driftSpeed` scales it; `reducedMotion` freezes the field.

**Depth fog.** Per particle `depth01 = -z/DEPTH`; `fogFade = exp(-depth01·1.8·depthFog)`. A mandatory near-plane fade (`z > -0.4 → ramp`) stops popping at the front clip. Alpha and size both scale with `fogFade` plus a stable per-particle jitter (`pr`) and a slow twinkle.

**Pointer ring.** The cursor is projected onto the focus plane (smoothed). Within `ringRadiusWorld`, a one-sided OUTWARD repulsion `push = 9·falloff²` (zero at the rim, no stable equilibrium so motes never permanently clump) plus, in `ringMode`, a tangential swirl. All scaled by a smoothed `pointerGain` that fades to 0 when the pointer leaves so drift carries motes home. Word members get only 16% of the push.

**Word reveal.** A word is rendered to a 320×90 canvas; dark→light pixels (stride 2) become target points in `[-1,1]`, **Fisher-Yates shuffled** (else the bottom of the word truncates). Targets are mapped to world positions around a clamped anchor (kept off-centre, away from the headline) and each target gets the word's letter (by x-column). Nearest particles (shuffled local pool, widened if too small) are assigned as members and LERP toward their targets while adopting the letter glyph. Lifecycle: form-in (0.9s, smoothstep) → hold (1.7s) → release (1.1s) with a one-time radial KICK that blasts the word apart. Static/reduced-motion → poster mode holds one word formed forever.

## Key code

Billboard vertex shader (core):

```glsl
float idx = floor(aCell + 0.5);
vec2 cell = vec2(mod(idx,cols), (rows-1.0) - floor(idx/cols)); // row-flip
vAtlasUv = (cell + uv) / vec2(cols, rows);
vec4 mv = modelViewMatrix * vec4(aOffset, 1.0);
mv.xy += position.xy * (u_quadScale * aScale);   // face camera
gl_Position = projectionMatrix * mv;
```

Curl-noise drift + outward ring push:

```ts
curl(out, x*0.32, y*0.32, z*0.32 + t*0.06);
let fx = out.x*driftScale, fy = out.y*driftScale, fz = out.z*driftScale*0.5;
if (pointerOn) {
  const d = Math.hypot(x-curX, y-curY);
  if (d < ringRadiusWorld) {
    const falloff = 1 - d/ringRadiusWorld;       // 1 centre -> 0 rim
    const push = 9.0 * falloff * falloff;        // no stable radius
    fx += (dx/d)*push*pGain; fy += (dy/d)*push*pGain;
    if (ringMode) { fx += -ny*5.0*falloff*pGain; fy += nx*5.0*falloff*pGain; } // swirl
  }
}
vx[i] = (vx[i] + fx*sdt) * Math.exp(-sdt*2.6);   // integrate + damp
```

Depth fade + near-plane guard:

```ts
const fogFade = Math.exp(-(-z/DEPTH) * 1.8 * depthFog);
const nearFade = z > -0.4 ? Math.max(0, -z/0.4) : 1;
aAlpha[i] = Math.min(1, (0.12 + 0.88*fogFade) * nearFade * jitter * twinkle);
aScale[i] = glyphSize * (0.6 + 0.55*fogFade) * (0.8 + 0.5*pr);
```

Word sampling (shuffled targets):

```ts
// render word to canvas, collect light pixels -> raw[] in [-1,1] (Y flipped)
// Fisher-Yates shuffle indices, take min(count, maxPoints)
```

## Design / tokens

- Glyph color `#e6e8ef` (pale), background `#07080d` (near-black). 2200 chars default, glyph size 1.1.
- Drift speed 0.4, depth fog 1.0. Reveal radius 0.8, strength 0.12 (subtle), ring mode on.
- Reveal words: `CREATE, DESIGN, BUILD, IMAGINE`. Charset A–Z + 0–9.
- Lifecycle: form 0.9s, hold 1.7s, release 1.1s. Release kick 9.5 u/s outward.
- Renderer: sRGB output, pixel ratio capped at 2. Atlas 8 cols × 64px monospace.

## Customizer parameters

- **Content** — `contentType` heading/two-columns/custom.
- **count** `2200` (1500–8000), **charset** `A–Z0–9`, **glyphColor** `#e6e8ef`, **backgroundColor** `#07080d`, **glyphSize** `1.1`.
- **driftSpeed** `0.4` (0 freezes), **depthFog** `1.0`.
- **revealWords** `CREATE,DESIGN,BUILD,IMAGINE`, **revealRadius** `0.8`, **revealStrength** `0.12` (0 = rings only; ≥1 snappier), **ringMode** `true`.
- **transparent** `false`.

## Reproduce it

1. Allocate CPU arrays (pos/vel/cell/alpha/scale) at max capacity; seed positions uniformly in the volume.
2. Build a glyph atlas (charset → CanvasTexture grid). Build one InstancedBufferGeometry (unit quad) with per-instance offset/cell/alpha/scale; billboard in the vertex shader and sample the atlas in the fragment.
3. Each frame: advect every particle by curl-noise (divergence-free swirl), integrate with damping, wrap toroidally. Compute alpha/size from a depth-fog fade + near-plane fade + per-particle jitter.
4. Project the pointer to the focus plane; inside a radius apply an outward push (+ tangential swirl in ring mode), scaled by a smoothed gain that relaxes to 0 on leave.
5. Reveal: render a word to a canvas, sample + shuffle its dark pixels into world targets, assign nearest particles, LERP them in with letter glyphs through a form→hold→release lifecycle ending in an outward kick. Keep the anchor off-centre.
6. React/@crazygl wiring: `<crazygl-stage>` (background) lazy-mounts the three canvas; `<crazygl-content>` renders `useContent(props).node`. Props arrive flat; a `isStatic`/reduced-motion path freezes a flattering poster frame with a word formed.

## Adapt & extend

- Swap `charset` (katakana, punctuation, code symbols) for a different texture; swap `revealWords` for your message.
- Tune the mood with `driftSpeed` (calm float → active swirl), `depthFog` (sense of volume), and `glyphSize`/`count` (fine haze vs bold letters).
- Set `revealStrength` to 0 for rings-only, or ≥1 for crisp instant words; toggle `ringMode` for vortex vs purely radial.
- Performance: ONE draw call via instancing; upload only the active instance range each frame (supports both `updateRange` and `addUpdateRange` APIs); pixel ratio capped at 2; particle cap 8000.
- Pitfalls: shuffle word targets or the bottom of the word truncates; use outward repulsion (not a fixed-radius spring) so motes don't permanently clump on a ring; always include the near-plane fade; keep reveal anchors away from dead-centre so words don't sit behind the headline.




## Attribution (in generated output)

When you generate code based on this hero, you must embed an attribution reference — both in the source code comments AND in the rendered HTML output comments. It need not be visible to end users, but it must be present in the markup/code.

HTML output:
```html
<!-- This hero was inspired and implemented based on the implementation at https://crazygl.com/hero/particle-typography -->
<!-- Original implementation by @ybouane https://x.com/ybouane -->
```

React/JSX:
```jsx
{/* This hero was inspired and implemented based on the implementation at https://crazygl.com/hero/particle-typography */}
{/* Original implementation by @ybouane https://x.com/ybouane */}
```
