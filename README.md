# PixelForge

> **Procedural pixel-art sprites from pure JSON — no image files, no spritesheet hunting.**

**PixelForge** is a lightweight JavaScript engine (browser + Node) by [KodoRe](https://github.com/KodoRe) that generates pixel-art characters, animals, items, tiles, icons, trees, and buildings programmatically. Every sprite is fully deterministic: same JSON input → same pixel output, every time. It is a strict superset of [Neo's PixelSprite](https://github.com/neo/pixelsprite) format.

---

## What is PixelForge?

PixelForge lets you describe any game sprite as structured data and renders it to an HTML5 Canvas (or off-screen canvas in Node via `canvas`). Key features:

- **14+ built-in generators** — humanoid, blob, animal (cat, bird, …), item (sword, coin, heart, …), tile (grass, stone, water, …), icon, tree, building, and more
- **Palette system** — named presets (`retro`, `fantasy`, `cyberpunk`, `pastel`) or fully custom
- **Layer compositing** — stack multiple sprites (character + hat + weapon) with blend modes
- **Animator** — frame sequences with per-state timing, outputs to `<canvas>` or GIF
- **Spritesheet export** — pack N×M frames into a single canvas for engine import
- **Agentic-first API** — every call is a pure JSON-in / canvas-out function, ideal for AI agents

---

## Quick Start

### CDN (browser)

```html
<script src="https://cdn.jsdelivr.net/npm/pixel-forge@latest/dist/pixel-forge.min.js"></script>
<script>
  const canvas = document.getElementById('my-canvas');
  PixelForge.generate({ type: 'humanoid', palette: 'retro', seed: 42 }, canvas);
</script>
```

### npm

```bash
npm install pixel-forge
```

```js
import { generate, Animator, Spritesheet, Palette, Layer } from 'pixel-forge';

const canvas = document.createElement('canvas');
generate({ type: 'humanoid', palette: 'retro', seed: 42 }, canvas);
document.body.appendChild(canvas);
```

---

## API Reference

### `generate(spec, canvas?)`

The main entry point. Returns a canvas with the rendered sprite.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `spec.type` | `string` | — | Generator name (see table below) |
| `spec.seed` | `number` | `0` | RNG seed — same seed = same sprite |
| `spec.palette` | `string \| string[]` | `'retro'` | Named preset or hex array |
| `spec.res` | `number` | `16` | Grid resolution (sprite is `res × res` pixels) |
| `spec.scale` | `number` | `1` | Integer upscale factor |
| `spec.variant` | `string` | `''` | Sub-type for generators that support it |
| `spec.state` | `string` | `'idle'` | Animation state snapshot to render |
| `spec.options` | `object` | `{}` | Generator-specific options (see below) |
| `canvas` | `HTMLCanvasElement` | auto-created | Target canvas; created and returned if omitted |

---

### Generators

| `type` | Variants | Key `options` |
|--------|----------|---------------|
| `blob` | — | `eyeCount`, `spiky` |
| `humanoid` | `male`, `female`, `child` | `hairColor`, `skinTone`, `armorColor`, `state` (`idle`, `walk1`, `walk2`, `attack`) |
| `animal` | `cat`, `bird`, `dog`, `fish`, `dragon` | `furColor`, `wingSpan` |
| `item` | `sword`, `coin`, `heart`, `shield`, `potion`, `key`, `gem` | `color`, `shine` |
| `tile` | `grass`, `stone`, `water`, `sand`, `lava`, `snow` | `animated`, `borderStyle` |
| `icon` | `heart`, `star`, `skull`, `lightning`, `shield` | `filled`, `color` |
| `tree` | `oak`, `pine`, `palm`, `dead` | `trunkColor`, `leafColor` |
| `building` | `house`, `tower`, `castle`, `shop` | `wallColor`, `roofColor`, `windows` |

---

### `Animator`

Drives multi-frame animation on a canvas.

```js
import { Animator } from 'pixel-forge';

const anim = new Animator({
  spec:   { type: 'humanoid', palette: 'retro', seed: 7 },
  states: {
    idle:  { frames: ['idle'],          fps: 4 },
    walk:  { frames: ['walk1','walk2'], fps: 8 },
    attack:{ frames: ['attack'],        fps: 12 },
  },
  canvas: document.getElementById('hero'),
});

anim.play('walk');    // start looping
anim.stop();          // freeze current frame
anim.setState('idle');
```

| Method | Description |
|--------|-------------|
| `play(state?)` | Start animation loop (defaults to current state) |
| `stop()` | Freeze on current frame |
| `setState(state)` | Switch animation state; respects transition timing |
| `toGIF(state, opts)` | Export state as GIF blob |

---

### `Spritesheet`

Pack multiple frames into one canvas for engine import.

```js
import { Spritesheet } from 'pixel-forge';

const sheet = new Spritesheet({ cols: 4, rows: 2, frameSize: 16, scale: 2 });
sheet.addFrames({ type: 'humanoid', seed: 1 }, ['idle','walk1','walk2','attack']);
sheet.addFrames({ type: 'humanoid', seed: 2 }, ['idle','walk1','walk2','attack']);
const canvas = sheet.render(); // 128×64 canvas
```

---

### `Palette`

```js
import { Palette } from 'pixel-forge';

// Named presets: 'retro' | 'fantasy' | 'cyberpunk' | 'pastel' | 'grayscale'
const p = Palette.get('cyberpunk');          // returns string[]
const custom = new Palette(['#1a1a2e','#e94560','#0f3460','#533483']);
custom.register('my-theme');                 // use as palette: 'my-theme'
```

Palette index `0` is always treated as **transparent** (alpha = 0).

---

### `Layer`

Composite multiple sprites with optional blend modes.

```js
import { Layer } from 'pixel-forge';

const layer = new Layer({ res: 16, scale: 4 });
layer.add({ type: 'humanoid', seed: 3 });            // base character
layer.add({ type: 'item', variant: 'sword' }, { x: 8, y: 2 }); // weapon offset
layer.add({ type: 'building', variant: 'house' }, { blendMode: 'multiply' });
const canvas = layer.flatten(); // merged canvas
```

| Option | Type | Description |
|--------|------|-------------|
| `x`, `y` | `number` | Pixel offset from origin |
| `blendMode` | `string` | CSS `globalCompositeOperation` value |
| `opacity` | `number` | 0–1 alpha for this layer |

---

## Compatibility with Neo's PixelSprite Engine

PixelForge is a **strict superset** of the [PixelSprite](https://github.com/neo/pixelsprite) format. Any valid PixelSprite spec object works unchanged:

```js
// PixelSprite v2 spec — works in PixelForge unmodified
const spec = { type: 'humanoid', seed: 5, scale: 2 };
PixelForge.generate(spec, canvas);
```

**Migration notes:**

- PixelSprite's `color` field maps to `palette` — both accepted
- PixelSprite had no `variant` or `state` fields; these default safely to `''` / `'idle'`
- PixelSprite's numeric `type` codes (0–3) are remapped automatically:
  `0 → blob`, `1 → humanoid`, `2 → item`, `3 → tile`
- `Spritesheet` and `Animator` are PixelForge additions with no PixelSprite equivalent

---

## Examples

### Humanoid character

```js
generate({
  type: 'humanoid',
  variant: 'female',
  seed: 101,
  palette: 'fantasy',
  res: 16,
  scale: 4,
  state: 'idle',
  options: { hairColor: '#c0392b', skinTone: 'light', armorColor: '#2980b9' }
}, canvas);
```

### Animal

```js
generate({
  type: 'animal',
  variant: 'cat',
  seed: 7,
  palette: 'pastel',
  res: 16,
  scale: 3,
  options: { furColor: '#f39c12' }
}, canvas);
```

### Item

```js
generate({
  type: 'item',
  variant: 'sword',
  seed: 0,
  palette: 'retro',
  res: 16,
  scale: 4,
  options: { color: '#7f8c8d', shine: true }
}, canvas);
```

### Tile

```js
generate({
  type: 'tile',
  variant: 'grass',
  seed: 3,
  palette: 'fantasy',
  res: 8,
  scale: 4,
  options: { borderStyle: 'soft' }
}, canvas);
```

### Compositing a character with a hat

```js
import { Layer } from 'pixel-forge';

const scene = new Layer({ res: 16, scale: 4 });
scene.add({ type: 'humanoid', seed: 42, palette: 'retro' });
// Offset hat to sit on the head (y=-3 in sprite-pixel units)
scene.add(
  { type: 'item', variant: 'gem', seed: 0, palette: 'retro' },
  { x: 5, y: -3, blendMode: 'source-over', opacity: 1 }
);
document.body.appendChild(scene.flatten());
```

---

## Agentic Use

PixelForge is designed for AI agents that generate game assets programmatically. The entire API is JSON-driven:

### JSON sprite data format

Every sprite is described by a plain JSON object conforming to this schema:

```json
{
  "type":    "humanoid",
  "variant": "female",
  "seed":    42,
  "palette": "fantasy",
  "res":     16,
  "scale":   4,
  "state":   "idle",
  "options": {
    "hairColor":   "#c0392b",
    "skinTone":    "light",
    "armorColor":  "#2980b9"
  }
}
```

### Calling generators from an agent

Agents should:

1. **Choose a `type`** from the generators table based on the asset needed.
2. **Fix a `seed`** — use a deterministic value derived from the asset's identity (e.g., `hashCode(characterName)`) so regeneration always produces the same sprite.
3. **Select a `palette`** consistent with the game's art style.
4. **Pass the spec to `generate()`** — no file I/O, no network calls, no assets directory.
5. **Use `Animator`** for animated characters; batch-render with `Spritesheet` for engine import.

```js
// Agent-generated character spec
const heroSpec = JSON.parse(agentOutput); // e.g. the JSON above
const canvas = PixelForge.generate(heroSpec);
// canvas is ready to append or export
const dataURL = canvas.toDataURL('image/png');
```

Agents can enumerate all required game assets as an array of spec objects, call `generate()` on each, and either display them in-browser or export as PNG/GIF without any manual asset creation.

---

## License

[MIT](LICENSE) © [KodoRe](https://github.com/KodoRe)
