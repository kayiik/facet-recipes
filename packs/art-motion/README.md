# art-motion — Starter Pack 4

Illustrated art styles, rendered as deterministic `canvas-frame` recipes
(`kayiik/facet#37`). Every recipe is original code (MIT) that runs offline
on Facet's stopped-clock Chromium runner: pure functions of
`(frame, seed, props)` — no network, no wall clock, no unseeded random.

| Recipe | What it does |
| --- | --- |
| `ink-walker-scene` | Ink-on-paper figure walks left to right while the light cycles day → dusk → night → dawn. |
| `watercolour-timelapse` | A watercolour landscape revealed mark by mark: sky washes, hills, tree, grass strokes. |
| `risograph-woodcut-poster` | Halftone sun, hatched mountains and dark foreground overprinted in three inks with a misregistration wobble. |
| `cut-paper-collage` | Torn-paper sun, hills, clouds and a bird, with motion held on twos. |

## Layout

```
packs/art-motion/
  <recipe-id>/
    recipe.json   # facet recipe manifest (schema_version 1, contract canvas-frame)
    recipe.mjs    # export const meta; export function renderFrame(ctx, frameOpts)
```

## Verify locally

```sh
# Validate every manifest against the facet recipe schema:
python3 scripts/validate-packs.py packs/art-motion

# Render + determinism-check one recipe with Facet's canvas runner
# (from a kayiik/facet checkout on main):
node scripts/canvas-runner.mjs --recipe-dir packs/art-motion/ink-walker-scene \
  --browser <path-to-chromium> --output /tmp/ink-walker.mp4 \
  --width 960 --height 540 --fps 12 --duration 2 --determinism-check
```

## Attribution

Style references are listed in `THIRD_PARTY_NOTICES.md`. No third-party
source was copied into these recipes.
