# diorama-3d — Starter Pack 5

3D / pseudo-3D worlds, rendered as deterministic `canvas-frame` recipes
(`kayiik/facet#37`). 3D dependencies are strictly opt-in per pack: they
live inside the recipe folders that use them, never in Facet's default
install.

| Recipe | What it does |
| --- | --- |
| `popup-papercraft-world` | Hinged cardstock diorama unfolds on the card — flaps, pop-up house and trees — with a tilt-shift macro treatment. Pure Canvas 2D. |
| `zdog-pseudo3d-diagram` | Flat Zdog boxes, cone and hemisphere rotating as a bar-chart diorama. Zero WebGL. Zdog v1.1.3 vendored in the recipe folder. |
| `threejs-flythrough` | Three.js camera flythrough over a seeded low-poly valley. WebGL renders to an offscreen canvas and is composited back. Three.js r180 vendored in the recipe folder. |

## Layout

```
packs/diorama-3d/
  <recipe-id>/
    recipe.json   # facet recipe manifest (schema_version 1, contract canvas-frame)
    recipe.mjs    # export const meta; export function renderFrame(ctx, frameOpts)
    *.min.js      # vendored MIT library, only where the recipe needs one
    *-NOTICE.md   # vendored-library provenance (version, SHA-256, license)
```

## Verify locally

```sh
# Validate every manifest against the facet recipe schema:
python3 scripts/validate-packs.py packs/diorama-3d

# Render + determinism-check one recipe with Facet's canvas runner
# (from a kayiik/facet checkout on main):
node scripts/canvas-runner.mjs --recipe-dir packs/diorama-3d/zdog-pseudo3d-diagram \
  --browser <path-to-chromium> --output /tmp/zdog.mp4 \
  --width 960 --height 540 --fps 12 --duration 2 --determinism-check
```

## Attribution

Vendored libraries and style references are listed in
`THIRD_PARTY_NOTICES.md`. No third-party source was copied into the
original recipe code.
