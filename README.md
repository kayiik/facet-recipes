# facet-recipes

Installable audiovisual recipes, styles and techniques for the
[Facet toolbox](https://github.com/kayiik/facet). This repository owns the
compositions, their assets and dependencies, their parameter contracts,
and the registry. Facet handles installing and running them.

**Start here:** [Prompts for every recipe](docs/recipe-examples.md) ·
[Set up Facet for your agent](https://github.com/kayiik/facet/blob/main/docs/installation.md)

```sh
facet recipes search "quick vertical hook"
facet recipes install launch-kinetic
facet recipes info quick-vertical-hook
```

Use `canvas_compose` through Facet's CLI or MCP to render an installed recipe.
For Facet v0.1.0 use `recipe_dir`; newer builds also accept the recipe ID.
Read the recipe's props and supported shapes before rendering.

## Recipe contracts

Recipes use Facet's optional runtimes and can render offline once their
components and assets are available:

- **`remotion`** — React/TSX compositions driven by `useCurrentFrame()`
- **`hyperframes`** — HTML + locally installed GSAP timelines
- **`canvas-frame`** — JS `renderFrame(ctx, state)` driven by Facet's frame clock

## Standard long-form props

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

Rendering at an aspect a recipe does not declare warns in dispatch.
Stock video in a
canvas-frame recipe must go through the harness `drawVideo(ctx, video, t)`
helper, which awaits the `seeked` event before drawing, so stock renders
are frame-deterministic; `validate-packs.py` rejects entries that set
`currentTime` without it.

## Packs

### `art-motion` — illustrated motion (`canvas-frame`)

- `ink-walker-scene` (6 s) — SVG-style ink-on-paper figure walking a horizon, day/night lighting cycle. Props: `palette` (day-night/day/night), `speed`.
- `watercolour-timelapse` (8 s) — deterministic mark-by-mark drawing reveal (260 seeded marks). Props: `palette` (meadow/dusk/mono).
- `risograph-woodcut-poster` (5 s) — overprint halftone/woodcut editorial motion, three inks. Props: `inks` (teal-red/blue-orange).
- `cut-paper-collage` (6 s) — layered torn-paper motion held on twos, bird flies across. Props: `palette` (sunset/meadow).

### `diorama-3d` — 3D and pseudo-3D worlds (`canvas-frame`)

- `popup-papercraft-world` (6 s) — hinged cardstock diorama that unfolds: flaps swing open, house and trees pop up, tilt-shift macro lens.
- `zdog-pseudo3d-diagram` (6 s) — lightweight zero-WebGL pseudo-3D explainer props (Zdog v1.1.3, MIT, vendored).
- `threejs-flythrough` (8 s) — opt-in Three.js r180 camera flythrough over a seeded low-poly valley (Three.js r180, MIT, vendored). Three.js is **not** in the default `facet` install; it ships inside this pack only.

### `launch-kinetic` — kinetic text and product showcases

- `saas-launch-reel` (`remotion`) — three-act kinetic-type product reveal.
- `website-showcase` (`hyperframes`) — captured-UI zoom with anchored callouts.
- `anime-ui-punch` (`hyperframes`) — sakuga-style impact, burst, smoke and shake.
- `quick-vertical-hook` (`remotion`) — one-prompt JSON-spec 9:16 reel.

### `vfx-and-foley` — visual effects and sound

- `procedural-foley` (`canvas-frame`) — seeded pure-JS WAV generator and visualizer.
- `pixel-vfx-pack` (`canvas-frame`) — 20 curated seeded pixel effects.
- `lottie-micro-icons` (`hyperframes`) — seekable vector icon kit.

[`editorial-explainer`](packs/editorial-explainer) contains visual
explanations, diagrams and step-by-step compositions.
[`scene-player`](packs/scene-player) renders a local GLB with optional
animation clips, camera tracks and timed cuts.

## Marketplace Registry

Packs are indexed in `index.json`; Facet verifies their archives against
the listed SHA-256. Use permissively licensed assets and libraries with
clear attribution.

The default registry uses [main](https://raw.githubusercontent.com/kayiik/facet-recipes/main/index.json).
To test both repositories' staging branches, set `FACET_RECIPES_REGISTRY_URL`
to `https://raw.githubusercontent.com/kayiik/facet-recipes/staging/index.staging.json`.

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
node --test "packs/*/*/check.mjs" scripts/check-hyperframes.mjs examples/portable-replay/check.mjs
python3 scripts/build-index.py
python3 scripts/build-index.py --archive-ref staging --index index.staging.json
python3 scripts/validate-packs.py --index index.json
python3 scripts/validate-packs.py --index index.staging.json
```

Bump the pack and its recipe versions when packaged files change. Rebuild
both indexes and add the new archive; keep previously shipped archives
available to installations and replay packages pinned to them.
From a Git checkout, the builder checks pack text for LF line endings before
writing anything. If it lists files, save those files as LF and run it again.

## Vendored dependencies

`diorama-3d` vendors two MIT libraries inside the pack (no `npm ci` runs on install; a default `facet` install stays free of Three.js):

- Three.js r180 (`threejs-flythrough/three.module.min.js` + `three.core.min.js`) — MIT, sha256 in `THIRD_PARTY_NOTICES.md`.
- Zdog v1.1.3 (`zdog-pseudo3d-diagram/zdog.dist.min.js`) — MIT, sha256 in `THIRD_PARTY_NOTICES.md`.

Both were verified against the npm registry integrity hashes before vendoring. No `three.quarks` (unseeded random) and no React Three Fiber are included.
