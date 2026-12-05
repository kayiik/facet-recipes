# Pixel VFX Pack

20 curated seeded pixel bursts, sparkles, wipes and glitches as a
`canvas-frame` recipe. Deterministic, offline, zero unseeded RNG.

## Use

Install the pack, then render one effect with `canvas_compose`:

```json
{"operation": "render", "recipe_dir": "<install-dir>/pixel-vfx-pack", "props": {"effect": "burst-radial", "palette": "warm"}, "output_path": "burst.mp4"}
```

Or validate only (renders frames twice and compares MD5s):

```json
{"operation": "validate", "recipe_dir": "<install-dir>/pixel-vfx-pack", "props": {"effect": "wipe-left"}}
```

## Effects

burst-radial, burst-ring, sparkle-field, sparkle-trail, wipe-left,
wipe-up, wipe-diagonal, wipe-checker, pixel-rain, pixel-rise,
confetti-burst, star-burst, glitch-slice, scan-sweep, dot-matrix,
pixel-explosion, ember-drift, snow-pixels, wave-dots, cross-spark.

## Props

- `effect` — which effect (default `burst-radial`)
- `palette` — `warm` / `cool` / `neutral` / `mono` (default `warm`)
- `background` — background colour (default `#0b0b12`)
- `seed` — determinism seed (default `pixel-vfx-pack`)

## Checks

`check.mjs` is the pixelfx-style spill / seam / RNG gate and runs without
a browser:

```sh
node --test packs/vfx-and-foley/pixel-vfx-pack/check.mjs
```

It verifies 20 unique effects, that every effect draws, that no rect
spills outside the frame, that the same seed and frame draw identically,
that different seeds differ, and that wipes cover the frame at the end.

## Attribution

Original code. Technique inspired by patch-gg/pixelfx (MIT) — seeded
pixel VFX and determinism checking; no pixelfx code is included. The
Patch Pixel font is explicitly excluded.
