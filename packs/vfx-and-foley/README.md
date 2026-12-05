# vfx-and-foley

Retro pixel VFX, procedural WAV foley and seekable vector micro-icons.

| Recipe | Contract | What it is |
| --- | --- | --- |
| `procedural-foley` | canvas-frame | Pure-JS WAV generator (whoosh, pop, chime, thud, click, rustle) + waveform visualization |
| `pixel-vfx-pack` | canvas-frame | 20 curated seeded pixel bursts, sparkles, wipes and glitches |
| `lottie-micro-icons` | hyperframes | Seekable vector icon kit with `goToAndStop(frame)` |

Install with `facet recipes install vfx-and-foley`. Each recipe dir has
its own README with render instructions and props.

## Verification

```sh
node --test packs/vfx-and-foley/*/check.mjs
```

Each recipe's `check.mjs` runs without a browser. Render verification
uses the contract runtimes directly:

- Canvas-frame recipes: `canvas_compose` validate (renders frames
  twice and compares MD5s) and render to MP4, in 16:9 and 9:16 where
  the recipe supports it.
- HyperFrames recipes: `hyperframes check` + `hyperframes validate`,
  then `hyperframes render` to MP4; render twice and compare MD5s.

Determinism: no `Math.random()`, no wall clock, no network access in
any recipe. Canvas recipes use only the harness-injected per-frame
seeded `rng()`; foley uses a seeded Mulberry32; the icon player
interpolates keyframes deterministically.
