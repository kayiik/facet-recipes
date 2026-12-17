# Three.js notice

Vendored in this folder, all from the same release — Three.js r180
(0.180.0), licensed MIT (see `THREE-LICENSE` beside them, the verbatim
license from the three r180 package):

- `three.module.min.js` and `three.core.min.js` — the unmodified minified
  ES-module builds (the module build re-exports from the core build; both
  files are needed), byte-identical to the r180 files already pinned in
  `packs/diorama-3d/threejs-flythrough/` (source there:
  https://registry.npmjs.org/three/-/three-0.180.0.tgz, verified against
  the registry's sha512 integrity hashes).
- `GLTFLoader.js` and `BufferGeometryUtils.js` — the r180 upstream
  `examples/jsm/loaders/GLTFLoader.js` and
  `examples/jsm/utils/BufferGeometryUtils.js` from
  https://github.com/mrdoob/three.js at tag `r180`, with only their import
  specifiers rewritten (`three` → `./three.module.min.js`,
  `../utils/BufferGeometryUtils.js` → `./BufferGeometryUtils.js`) so the
  matched set loads offline with no import map. A two-line header records
  this in each file; nothing else is changed.

File SHA-256 (pinned in `check.mjs`, which fails if they drift):

- `three.module.min.js`:
  `e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6`
- `three.core.min.js`:
  `61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de`
- `GLTFLoader.js`:
  `090060de4f46a4689665984d4082ede51f3333977a50c633078c0f8cd36806b6`
- `BufferGeometryUtils.js`:
  `0a2715582beb11263e13988ef5ddf419a1058bd47eee3ebd7f1d1217d6ed1523`

The files are vendored inside this recipe folder only so the recipe
renders offline and Facet's default install stays free of 3D dependencies.
The `deps` entry in `recipe.json` records the Three.js version for
auditing; no `npm ci` step is needed because the builds are already here.
Do not mix versions: update all four files from one release together.
