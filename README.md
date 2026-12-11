# facet-recipes

Curated, deterministic, JS-native motion recipes, style packs, and VFX for [`kayiik/facet`](https://github.com/kayiik/facet).

> **Status:** Repository initialized as part of the [Facet Program Roadmap (`kayiik/facet#17`)](https://github.com/kayiik/facet/issues/17). Pack implementation is tracked under [Milestone M2 (`kayiik/facet#20`)](https://github.com/kayiik/facet/issues/20).

## Planned Contracts (JS/Web Only — Zero Python Engines)

Every recipe installed via `facet recipes install <pack>` runs offline on `facet`'s existing Node.js + headless Chromium + FFmpeg stack under one of three deterministic contracts:

- **`remotion`** — React/TSX compositions driven by `useCurrentFrame()`
- **`hyperframes`** — HTML + locally installed GSAP timelines
- **`canvas-frame`** — pure JS/TS `renderFrame(ctx, state)` rendered via stopped-clock Chromium CDP capture (`kayiik/facet#33`)

## Standard long-form props (0.2.0, kayiik/facet#100)

Every recipe in every pack declares the same standard props in its
`props_schema`, honoured by `facet`'s `canvas_compose` dispatch for all
three contracts:

- `duration` (alias `durationSeconds`) — total length in seconds. The
  animation stretches to it (progress is `t/duration`); it never loops a
  fixed template. A 60s render is one 60s scene.
- `title` / `subtitle` (aliases `headline` / `subline`) — content text in
  the recipe's own style; title baselines sit at or below `0.14h`, clear
  of the top overlay band.
- `beats` — ordered content lines sequenced evenly across the duration,
  so long renders show varied content (steps, callouts, cards or a
  caption, per recipe).
- `footer` — opt-in footer label. Baked-in footer labels were removed in
  0.2.0; a footer renders only when the caller passes one.

Recipe-specific props (palette, inks, seed, steps, …) are unchanged, and
renders without the standard props look as before except for the removed
baked footers. Rendering at an aspect a recipe does not declare now warns
in dispatch instead of silently stretching the layout. Stock video in a
canvas-frame recipe must go through the harness `drawVideo(ctx, video, t)`
helper, which awaits the `seeked` event before drawing, so stock renders
are frame-deterministic; `validate-packs.py` rejects entries that set
`currentTime` without it.

## Starter Packs

| Pack | Tracking Issue | Focus | Status |
| --- | --- | --- | --- |
| `editorial-explainer` | [`kayiik/facet#35`](https://github.com/kayiik/facet/issues/35) / [`#10`](https://github.com/kayiik/facet/issues/10) | `Rough.js` spatial-board maps, step-pipeline decks, Vox/whiteboard grammars | planned |
| `launch-kinetic` | [`kayiik/facet#36`](https://github.com/kayiik/facet/issues/36) | SaaS launch reels, kinetic typography, webpage showcase, anime UI punch | **shipped 0.1.0** |
| `vfx-and-foley` | [`kayiik/facet#36`](https://github.com/kayiik/facet/issues/36) | Procedural WAV foley, curated seeded `pixelfx`, seekable `Lottie` micro-icons | **shipped 0.1.0** |
| `art-motion` | [`kayiik/facet#37`](https://github.com/kayiik/facet/issues/37) | Ink-on-paper walkers, watercolour timelapses, risograph/woodcut, cut-paper | **shipped 0.1.0** |
| `diorama-3d` | [`kayiik/facet#37`](https://github.com/kayiik/facet/issues/37) | Pop-up papercraft worlds, `Zdog` pseudo-3D diagrams, opt-in `Three.js`/R3F | **shipped 0.1.0** |

### `art-motion` 0.1.0 — illustrated art styles (`canvas-frame`, 1920×1080, 24 fps)

- `ink-walker-scene` (6 s) — SVG-style ink-on-paper figure walking a horizon, day/night lighting cycle. Props: `palette` (day-night/day/night), `speed`.
- `watercolour-timelapse` (8 s) — deterministic mark-by-mark drawing reveal (260 seeded marks). Props: `palette` (meadow/dusk/mono).
- `risograph-woodcut-poster` (5 s) — overprint halftone/woodcut editorial motion, three inks. Props: `inks` (teal-red/blue-orange).
- `cut-paper-collage` (6 s) — layered torn-paper motion held on twos, bird flies across. Props: `palette` (sunset/meadow).

### `diorama-3d` 0.1.0 — 3D / pseudo-3D worlds (`canvas-frame`, 1920×1080, 24 fps)

- `popup-papercraft-world` (6 s) — hinged cardstock diorama that unfolds: flaps swing open, house and trees pop up, tilt-shift macro lens.
- `zdog-pseudo3d-diagram` (6 s) — lightweight zero-WebGL pseudo-3D explainer props (Zdog v1.1.3, MIT, vendored).
- `threejs-flythrough` (8 s) — opt-in Three.js r180 camera flythrough over a seeded low-poly valley (Three.js r180, MIT, vendored). Three.js is **not** in the default `facet` install; it ships inside this pack only.

### `launch-kinetic` 0.1.0 — product launch promos

- `saas-launch-reel` (`remotion`) — three-act kinetic-type product reveal.
- `website-showcase` (`hyperframes`) — captured-UI zoom with anchored callouts.
- `anime-ui-punch` (`hyperframes`) — sakuga-style impact, burst, smoke and shake.
- `quick-vertical-hook` (`remotion`) — one-prompt JSON-spec 9:16 reel.

### `vfx-and-foley` 0.1.0 — procedural VFX and sound

- `procedural-foley` (`canvas-frame`) — seeded pure-JS WAV generator and visualizer.
- `pixel-vfx-pack` (`canvas-frame`) — 20 curated seeded pixel effects.
- `lottie-micro-icons` (`hyperframes`) — seekable vector icon kit.

## Marketplace Registry

Packs are indexed in a SHA-256-verified `index.json` consumed by `facet recipes search / info / install / verify / remove` ([`kayiik/facet#34`](https://github.com/kayiik/facet/issues/34)). All ported recipes must originate from compatible permissive licenses (`MIT` / `Apache-2.0`) with full attribution and zero demo-only mascots or proprietary fonts.

The default registry URL is `https://raw.githubusercontent.com/kayiik/facet-recipes/main/index.json`.

## Layout

```
packs/<pack>/<recipe>/recipe.json   # manifest (schema_version 1, contract, entry, license)
packs/<pack>/<recipe>/recipe.mjs    # canvas-frame entry: exports meta + renderFrame
packs/<pack>/pack.json              # pack manifest
packs/<pack>/README.md              # pack docs
scripts/validate-packs.py           # schema + hygiene checks (mirrors facet internal/recipes)
scripts/build-index.py              # builds dist/<pack>-<version>.zip + index.json
dist/<pack>-<version>.zip           # deterministic archives (fixed timestamps), pinned by index.json
index.json                          # GENERATED — never hand-edit; re-run scripts/build-index.py
THIRD_PARTY_NOTICES.md              # attribution + provenance for every vendored library
```

## Building and verifying

```bash
python3 scripts/validate-packs.py packs            # 14 recipes, 0 failures
node --test "packs/*/*/check.mjs"                  # per-recipe checks
python3 scripts/build-index.py                     # rebuilds dist/ + index.json
python3 scripts/validate-packs.py --index index.json
```

Render a recipe with the facet canvas-frame runner (from a `kayiik/facet` checkout at a commit that includes `scripts/canvas-runner.mjs`):

```bash
node scripts/canvas-runner.mjs --recipe-dir packs/art-motion/ink-walker-scene \
  --browser <chrome-headless-shell> --output /tmp/ink.mp4 --determinism-check
```

**Merge order note:** `index.json` is generated from whatever packs are present, so parallel pack PRs (e.g. #36's `launch-kinetic` / `vfx-and-foley`) will touch the same file. Whoever lands second re-runs `python3 scripts/build-index.py` and pushes the regenerated `index.json` + `dist/` zips.

## Vendored dependencies

`diorama-3d` vendors two MIT libraries inside the pack (no `npm ci` runs on install; a default `facet` install stays free of Three.js):

- Three.js r180 (`threejs-flythrough/three.module.min.js` + `three.core.min.js`) — MIT, sha256 in `THIRD_PARTY_NOTICES.md`.
- Zdog v1.1.3 (`zdog-pseudo3d-diagram/zdog.dist.min.js`) — MIT, sha256 in `THIRD_PARTY_NOTICES.md`.

Both were verified against the npm registry integrity hashes before vendoring. No `three.quarks` (unseeded random) and no React Three Fiber are included.
