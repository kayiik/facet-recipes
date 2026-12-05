# Three.js notice

`three.module.min.js` and `three.core.min.js` in this folder are the
unmodified minified ES-module builds of
[Three.js r180](https://github.com/mrdoob/three.js), licensed MIT.
(`three.module.min.js` re-exports from `three.core.min.js`; both files
are needed.)

- Source: https://registry.npmjs.org/three/-/three-0.180.0.tgz
  (tarballs verified against the registry's sha512 integrity hashes)
- File SHA-256:
  - `three.module.min.js`:
    `e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6`
  - `three.core.min.js`:
    `61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de`
- License: MIT — see `THREE-LICENSE` beside them (the verbatim license
  from the three r180 package).
- The files are vendored here — inside this recipe folder only — so the
  recipe renders offline and Facet's default install stays free of 3D
  dependencies, per `kayiik/facet#37`. The `deps` entry in `recipe.json`
  records the Three.js version for auditing; no `npm ci` step is needed
  because the builds are already in the folder.
