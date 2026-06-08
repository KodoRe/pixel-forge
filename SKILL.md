---
name: pixel-forge
description: "PixelForge sprite engine: generate procedural pixel-art characters, animals, items, tiles, icons, and animations from pure JSON — no image files. Superset of Neo's PixelSprite. Repo: KodoRe/pixel-forge."
version: 1.0.0
author: jarvis
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [creative, pixel-art, sprites, animation, game, agentic, generative]
    category: creative
---

# PixelForge Skill

## When to Use

Use PixelForge when:

- **Agentic game development** — you are building or populating a game world programmatically and need sprites without any pre-made image assets.
- **Procedural characters** — NPCs, enemies, or heroes that must be unique, deterministic, and reproducible from a seed value.
- **No-image-files constraint** — the environment restricts binary assets; all visuals must come from code (CI pipelines, server-side rendering, headless canvas, Electron, etc.).
- **Batch sprite generation** — generating hundreds of variants (inventory items, tile maps, icon sets) in a single pass.
- **PixelSprite migration** — you have existing Neo PixelSprite specs and want richer animation, layering, or more generator types.

PixelForge does **not** require a bundler, a build step, or a canvas library on the browser. In Node it requires the `canvas` npm package for `<canvas>` emulation.

---

## Install

### Browser (CDN)

```html
<script src="https://cdn.jsdelivr.net/npm/pixel-forge@latest/dist/pixel-forge.min.js"></script>
```

The global `PixelForge` object is immediately available.

### npm

```bash
npm install pixel-forge
# Node.js also needs canvas:
npm install canvas
```

```js
import { generate, Animator, Spritesheet, Palette, Layer } from 'pixel-forge';
```

---

## Full Generator Reference

Every generator is invoked through `generate(spec, canvas?)` or as part of `Layer`, `Animator`, or `Spritesheet`. The `spec` object is plain JSON.

### Common fields (all generators)

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `type` | `string` | required | Generator name |
| `variant` | `string` | `''` | Sub-type |
| `seed` | `number` | `0` | RNG seed — deterministic |
| `palette` | `string \| string[]` | `'retro'` | Named preset or hex array |
| `res` | `number` | `16` | Grid resolution (sprite = `res × res` px) |
| `scale` | `number` | `1` | Integer upscale (display multiplier) |
| `state` | `string` | `'idle'` | Animation state snapshot |
| `options` | `object` | `{}` | Generator-specific options |

---

### `blob`

```json
{
  "type": "blob",
  "seed": 1,
  "palette": "retro",
  "res": 16,
  "scale": 4,
  "options": { "eyeCount": 2, "spiky": false }
}
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `eyeCount` | `number` | `2` | Number of eyes (1–4) |
| `spiky` | `boolean` | `false` | Add spike protrusions |

---

### `humanoid`

```json
{
  "type": "humanoid",
  "variant": "female",
  "seed": 42,
  "palette": "fantasy",
  "res": 16,
  "scale": 4,
  "state": "walk1",
  "options": {
    "hairColor": "#c0392b",
    "skinTone": "light",
    "armorColor": "#2980b9"
  }
}
```

| Variant | States |
|---------|--------|
| `male` (default) | `idle`, `walk1`, `walk2`, `attack` |
| `female` | `idle`, `walk1`, `walk2`, `attack` |
| `child` | `idle`, `walk1`, `walk2` |

| Option | Type | Values |
|--------|------|--------|
| `hairColor` | `string` | Hex color |
| `skinTone` | `string` | `light`, `medium`, `dark` |
| `armorColor` | `string` | Hex color |

---

### `animal`

```json
{
  "type": "animal",
  "variant": "cat",
  "seed": 5,
  "palette": "pastel",
  "res": 16,
  "scale": 4,
  "options": { "furColor": "#f39c12" }
}
```

| Variant | Notes |
|---------|-------|
| `cat` | Default |
| `bird` | Uses `wingSpan` option |
| `dog` | — |
| `fish` | Ignores legs |
| `dragon` | Larger `res` recommended (32+) |

---

### `item`

```json
{
  "type": "item",
  "variant": "sword",
  "seed": 0,
  "palette": "retro",
  "res": 16,
  "scale": 4,
  "options": { "color": "#7f8c8d", "shine": true }
}
```

Supported variants: `sword`, `coin`, `heart`, `shield`, `potion`, `key`, `gem`.

| Option | Type | Description |
|--------|------|-------------|
| `color` | `string` | Override primary color |
| `shine` | `boolean` | Add a highlight pixel |

---

### `tile`

```json
{
  "type": "tile",
  "variant": "grass",
  "seed": 3,
  "palette": "fantasy",
  "res": 8,
  "scale": 4,
  "options": { "animated": false, "borderStyle": "soft" }
}
```

Supported variants: `grass`, `stone`, `water`, `sand`, `lava`, `snow`.

| Option | Type | Description |
|--------|------|-------------|
| `animated` | `boolean` | Enable frame animation (water shimmer, lava bubble) |
| `borderStyle` | `string` | `hard`, `soft`, `none` |

> **Tip:** Tiles look best at `res: 8` or `res: 16`. Very large `res` values slow down generation.

---

### `icon`

```json
{
  "type": "icon",
  "variant": "heart",
  "seed": 0,
  "palette": "retro",
  "res": 8,
  "scale": 4,
  "options": { "filled": true, "color": "#e74c3c" }
}
```

Supported variants: `heart`, `star`, `skull`, `lightning`, `shield`.

---

### `tree`

```json
{
  "type": "tree",
  "variant": "oak",
  "seed": 10,
  "palette": "fantasy",
  "res": 16,
  "scale": 4,
  "options": { "trunkColor": "#7f5a2e", "leafColor": "#27ae60" }
}
```

Supported variants: `oak`, `pine`, `palm`, `dead`.

---

### `building`

```json
{
  "type": "building",
  "variant": "house",
  "seed": 20,
  "palette": "retro",
  "res": 16,
  "scale": 4,
  "options": { "wallColor": "#ecf0f1", "roofColor": "#e74c3c", "windows": 2 }
}
```

Supported variants: `house`, `tower`, `castle`, `shop`.

---

## Animator Usage

`Animator` drives continuous frame animation on a target canvas.

```js
import { Animator } from 'pixel-forge';

const anim = new Animator({
  spec: { type: 'humanoid', seed: 42, palette: 'retro' },
  states: {
    idle:   { frames: ['idle'],          fps: 4 },
    walk:   { frames: ['walk1','walk2'], fps: 8 },
    attack: { frames: ['attack'],        fps: 12 },
  },
  canvas: document.getElementById('hero'),
});

anim.play('walk');          // start walk loop
anim.setState('attack');    // switch to attack, then auto-return to walk
anim.stop();                // freeze
const gif = await anim.toGIF('walk', { loop: true }); // Blob
```

For agents: serialize the `states` config as JSON alongside the spec; reconstruct it at render time.

---

## Palette Presets

| Name | Colors | Best for |
|------|--------|----------|
| `retro` | Classic 8-bit warm palette | NES-style games |
| `fantasy` | Jewel tones, forest greens | RPGs, dungeon crawlers |
| `cyberpunk` | Neon cyan, magenta, dark bg | Sci-fi, dystopian |
| `pastel` | Soft pinks, lavenders | Casual, cute games |
| `grayscale` | Black → white | UI icons, debug |

Custom palette:
```js
import { Palette } from 'pixel-forge';
Palette.register('my-theme', ['#000000','#ff0044','#00ffcc','#ffe600','#1a1a2e']);
// Then use:  palette: 'my-theme'
```

**Index 0 is always transparent.** The first color in your array will be treated as fully transparent (alpha = 0). Design palettes accordingly — put background/unused colors at index 0.

---

## Layer Compositing Recipe

To build a character with equipment:

```js
import { Layer } from 'pixel-forge';

const scene = new Layer({ res: 16, scale: 4 });

// 1. Base character
scene.add({ type: 'humanoid', seed: 42, palette: 'retro' });

// 2. Held item (offset right-hand position)
scene.add(
  { type: 'item', variant: 'sword', seed: 0, palette: 'retro' },
  { x: 8, y: 4, blendMode: 'source-over', opacity: 1 }
);

// 3. Hat / headgear (offset to head position)
scene.add(
  { type: 'item', variant: 'gem', seed: 5, palette: 'retro' },
  { x: 5, y: -4, blendMode: 'source-over', opacity: 1 }
);

const canvas = scene.flatten(); // returns merged HTMLCanvasElement
document.body.appendChild(canvas);
```

Layer `add()` options:

| Option | Type | Description |
|--------|------|-------------|
| `x`, `y` | `number` | Offset in sprite pixels (before scale) |
| `blendMode` | `string` | CSS `globalCompositeOperation` |
| `opacity` | `number` | 0–1 |

---

## Backward Compatibility — Neo's PixelSprite

PixelForge accepts all valid PixelSprite v1 and v2 specs unchanged:

```js
// PixelSprite v2 spec — no changes needed
PixelForge.generate({ type: 'humanoid', seed: 5, scale: 2 }, canvas);
```

**Automatic remapping:**
- PixelSprite numeric `type` codes → `0→blob`, `1→humanoid`, `2→item`, `3→tile`
- PixelSprite `color` field → treated as `palette`
- Missing `variant`, `state`, `options` → safe defaults applied

**No breaking changes.** All PixelSprite fields are honoured. New PixelForge fields (`variant`, `state`, `options`, `Animator`, `Layer`) simply extend the API.

---

## Pitfalls

### 1. `res × res` grid invariant

The canvas pixel size is always `res * scale`. If you set `res: 16, scale: 4`, the canvas is `64 × 64`. Setting `canvas.width` or `canvas.height` to anything else after calling `generate()` will clear and distort the sprite. Set canvas dimensions **before** calling generate, or let generate create and return the canvas.

### 2. Palette index 0 = transparent

Index 0 in any palette array is always rendered as alpha = 0. Do **not** put a color you want visible at index 0. This mirrors the PixelSprite convention and is non-configurable.

### 3. `imageSmoothingEnabled` must be `false`

Always disable image smoothing when scaling pixel art to display size:

```js
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
```

PixelForge sets this automatically on canvases it creates. If you pass an existing canvas or draw the result into another canvas, you must set it yourself, or the sprite will appear blurry.

### 4. Integer scale only

The `scale` parameter must be a **positive integer** (1, 2, 3, 4, …). Non-integer scales (e.g. `scale: 1.5`) are silently floored to the nearest integer. For responsive display sizes, apply CSS `width`/`height` to the canvas element after rendering at an integer scale.

```html
<!-- Render at 64×64 (res:16 scale:4), display at 128×128 via CSS -->
<canvas id="hero" style="width:128px;height:128px;image-rendering:pixelated;"></canvas>
```

---

## Verification Steps

After integrating PixelForge, confirm the following:

1. **Determinism check** — call `generate({ type:'humanoid', seed:1, palette:'retro', res:16, scale:1 }, c)` twice; `c.toDataURL()` must return the same string both times.
2. **Transparency** — pixel (0,0) on any generated canvas (non-tile type) should have alpha = 0 (background is transparent).
3. **PixelSprite compat** — if migrating, run your existing PixelSprite spec objects through `PixelForge.generate()` and confirm visual output matches the old library.
4. **Animation loop** — create an `Animator`, call `play('walk')`, and confirm the canvas updates at the expected fps using the browser DevTools Performance panel.
5. **Node.js** — in Node, import `canvas` before `pixel-forge`, and confirm `generate()` returns a valid Canvas object with `toBuffer('image/png')` working.
