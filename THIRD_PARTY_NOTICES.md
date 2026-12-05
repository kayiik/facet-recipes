# THIRD_PARTY_NOTICES.md

Attribution for the libraries and style references used by the packs in
this repository. All ported or vendored material is MIT or Apache-2.0,
per the Facet Program Roadmap (`kayiik/facet#17`). No demo-only mascots
and no proprietary fonts are used anywhere.

## Vendored libraries (source included in the packs)

### Three.js r180 — MIT
- Used by: `diorama-3d/threejs-flythrough` (`three.module.min.js` +
  `three.core.min.js`, unmodified)
- Project: https://threejs.org / https://github.com/mrdoob/three.js
- Source: https://registry.npmjs.org/three/-/three-0.180.0.tgz
- File SHA-256:
  - `three.module.min.js`:
    `e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6`
  - `three.core.min.js`:
    `61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de`
- License: MIT — verbatim copy in
  `packs/diorama-3d/threejs-flythrough/THREE-LICENSE`.
- Note: `three.quarks` particles were deliberately NOT used — they need
  unseeded random, which the canvas-frame determinism contract forbids.
  Three.js mints object UUIDs from `Math.random()` at construction; the
  recipe seeds `Math.random` from the recipe seed before importing
  Three.js (documented in the recipe header), so output stays
  deterministic — verified by the runner's two-pass determinism check.

### Zdog v1.1.3 — MIT
- Used by: `diorama-3d/zdog-pseudo3d-diagram` (`zdog.dist.min.js`, unmodified)
- Project: https://zzz.dog / https://github.com/metafizzy/zdog
- Source: https://registry.npmjs.org/zdog/-/zdog-1.1.3.tgz
- File SHA-256: `2baede641561fa7f00490809a3357ce66a70a47c4c46385b078b8e10027c14f0`
- License: MIT (declared in the zdog package.json and in the file header;
  the npm package ships no separate LICENSE file).

## Style references (inspiration only — no source copied)

- `alexgreensh/anidoodle` (Apache-2.0) — deterministic watercolour,
  risograph, woodcut, cut-paper and mark-by-mark drawing timelapses.
  Inspired the `art-motion` recipes; all recipe code is original.
- `JDhruv14/line-art-animation` (MIT) — ink-on-paper walking figures +
  day/night palette scenes. Inspired `ink-walker-scene`; all recipe
  code is original.
- `xikhar/papercraft` (MIT) — hinged pop-up papercraft 3D/2D worlds.
  Inspired `popup-papercraft-world`; all recipe code is original and
  rendered with canvas-frame JS, not Python.
- `metafizzy/zdog` (MIT) — flat pseudo-3D geometric diagrams. Used as a
  vendored library (above) in `zdog-pseudo3d-diagram`.
- `mrdoob/three.js` + `pmndrs/react-three-fiber` (MIT) — opt-in 3D
  flythrough scenes. Three.js is used as a vendored library (above) in
  `threejs-flythrough`; React Three Fiber is not used.

## Original work

All `recipe.mjs` files in this repository are original code written for
kayiik/facet-recipes, licensed MIT, unless a file header says otherwise.
