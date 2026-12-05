# Procedural Foley

Pure-JS WAV generator for whooshes, pin pops, chimes, rubber-stamp
thuds, clicks and paper rustles. Seeded, offline, byte-identical per
seed — no samples, no downloads, no `Math.random()`.

## Write a WAV

```sh
node foley-cli.mjs --sound whoosh --out whoosh.wav
node foley-cli.mjs --sound chime --seed demo --duration 2 --out chime.wav
node foley-cli.mjs --list
```

Sounds and default lengths: whoosh 1.2s, pin-pop 0.35s, chime 1.4s,
rubber-stamp 0.5s, click 0.12s, paper-rustle 1.0s. Output is 16-bit PCM
mono 44.1 kHz, peak-normalised to -1 dBFS.

## Canvas visualization

The recipe is a `canvas-frame` recipe: `recipe.mjs` draws the waveform
of the selected sound with a playhead that follows `t`, so the picture
stays in sync with the WAV the CLI writes for the same `(sound, seed)`.
Render it with `canvas_compose`:

```json
{"operation": "render", "recipe_dir": "<install-dir>/procedural-foley", "props": {"sound": "whoosh"}, "output_path": "foley.mp4"}
```

## Props

- `sound` — `whoosh` / `pin-pop` / `chime` / `rubber-stamp` / `click` / `paper-rustle` (default `whoosh`)
- `seed` — determinism seed (default `procedural-foley`)

## Checks

```sh
node --test packs/vfx-and-foley/procedural-foley/check.mjs
```

Verifies all six sounds synthesize at their default duration, that the
same seed writes byte-identical WAVs, that different seeds differ, that
peaks normalise to -1 dBFS without clipping, that WAV headers are valid
16-bit PCM mono, and that the canvas frame draws deterministically.

## Attribution

Original code. Technique inspired by xikhar/papercraft (MIT,
`assets/lib/paper-sound.js`) — pure-JS procedural sound synthesis; no
paper-sound code is included.
