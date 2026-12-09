# THIRD_PARTY_NOTICES.md

Attribution for the libraries and style references used by the packs in
this repository. All ported or vendored material is MIT or Apache-2.0,
per the Facet Program Roadmap (`kayiik/facet#17`) — with ONE approved
exception: GSAP 3.14.2, vendored under its actual GreenSock Standard
"no charge" license (non-OSI), approved by the repo owner on 2026-12-08
for this one file only (see the GSAP entry below). No demo-only mascots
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

### GSAP 3.14.2 — GreenSock Standard "no charge" license (non-OSI)
- Used by: `launch-kinetic/anime-ui-punch` and
  `launch-kinetic/website-showcase` (`assets/vendor/gsap.min.js`,
  unmodified)
- Project: https://gsap.com / https://github.com/greensock/GSAP
- Source: the pinned HyperFrames CLI install
  (`gsap@3.14.2`, `node_modules/gsap/dist/gsap.min.js`); also
  https://registry.npmjs.org/gsap/-/gsap-3.14.2.tgz
- File SHA-256 (both copies identical):
  `c174bfce53a729418d57a8ad8625e7247c793a22fef8e2851e3cfa3de9cd8280`
- License: GreenSock Standard "no charge" license — NOT MIT, NOT OSI.
  The file header states `Subject to the terms at
  https://gsap.com/standard-license`; the full license text is at
  https://gsap.com/standard-license. No separate LICENSE file is shipped
  in the package.
- Approved exception: the standing rule (no non-OSI vendor source in
  this repository) is overridden for THIS ONE FILE ONLY by explicit
  owner approval on 2026-12-08 (kayiik/facet-recipes#4, Option 2).
  The file is recorded here under its actual license, never as MIT,
  and the exception does not extend to any other file or library.
  It is vendored because the HyperFrames recipes reference
  `./assets/vendor/gsap.min.js` and the pack archive must supply it
  for offline `validate`/`render` to pass (see kayiik/facet-recipes#4).

### Zdog v1.1.3 — MIT
- Used by: `diorama-3d/zdog-pseudo3d-diagram` (`zdog.dist.min.js`, unmodified)
- Project: https://zzz.dog / https://github.com/metafizzy/zdog
- Source: https://registry.npmjs.org/zdog/-/zdog-1.1.3.tgz
- File SHA-256: `2baede641561fa7f00490809a3357ce66a70a47c4c46385b078b8e10027c14f0`
- License: MIT (declared in the zdog package.json and in the file header;
  the npm package ships no separate LICENSE file).

## Generated narration audio (synthesised speech — the voice model itself is NOT shipped)

### Narration WAVs in `launch-kinetic` — synthesised with Piper 1.8.0, voice en_US-lessac-medium
- Used by: all four `launch-kinetic` recipes (`assets/narration.wav`
  beside each recipe's `assets/narration.txt`, which records the script
  and the segment timings). The WAVs are mixed into the demo films at
  demo-production time (see the pack README); the renderers themselves
  produce video only (HyperFrames) or a silent track (Remotion), so the
  narration is what makes the demos pass the objective loudness gate.
- Tool: Piper 1.8.0 (MIT, https://github.com/rhasspy/piper) — the
  offline narrator Facet itself installs (`facet install piper`).
- Voice: en_US-lessac-medium from rhasspy/piper-voices v1.0.0
  (https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/),
  the exact voice Facet pins. The voice model (`.onnx`, SHA-256
  `5efe09e69902187827af646e1a6e9d269dee769f9877d17b16b1b46eeaaf019f`)
  is NOT redistributed here — only the short generated WAVs below.
- Dataset provenance, recorded honestly: the voice was trained on the
  Blizzard 2013 Lessac dataset (Voice Factory audio book recordings,
  Lessac Technologies data), distributed by CSTR Edinburgh under a
  research licence
  (https://www.cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/license.html).
  The WAVs here are a few seconds of synthesised speech of original
  demo scripts, not the dataset, and the voice model is fetched from
  the piper-voices release at regeneration time, never committed.
- Regeneration: `python3 packs/launch-kinetic/build-narration.py`
  with `PIPER_BIN`/`PIPER_VOICE` pointing at a Piper install
  (Facet: `facet install piper`). Re-synthesis is text- and
  voice-deterministic but not byte-deterministic — Piper segment
  durations vary by ~0.1s run to run — so a regenerated WAV may differ
  in bytes (and SHA-256) while carrying the same words; the assembled
  track is always padded to exactly the demo duration.
- File SHA-256 (this commit):
  - `anime-ui-punch/assets/narration.wav`:
    `144248e0980866288dd9ee7c8594c703454d78bd65499847ec83264292a73c55`
  - `website-showcase/assets/narration.wav`:
    `d3630588285c216060ad012354b11a9dd6b80a4d0ef16a81d37ad3f231b9a330`
  - `saas-launch-reel/assets/narration.wav`:
    `e29b3b0c30b83412d126307670e1cca895d85c3ec7e0fb73d62d19dd892905e3`
  - `quick-vertical-hook/assets/narration.wav`:
    `b80acbcf2d9c0e1a64885b88ba5095a4eea7f04a6e0c2cc3a5af2d41dcf4a007`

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

## launch-kinetic

- `saas-launch-reel` — pacing inspired by alchaincyf/huashu-motion
  (MIT), commercial launch film pacing and beats. No huashu-motion code
  is included.
- `website-showcase` — technique inspired by
  Vincentwei1021/video-shotcraft (Apache-2.0), shot recipes and
  callout patterns. No video-shotcraft code is included.
- `anime-ui-punch` — technique inspired by finktheartist/sakuga-vfx
  (MIT, `core.js`, `look.mjs`), anime squash/overshoot/burst UI
  overlays. No sakuga-vfx code is included; the heavy 500 KB baked
  base64 toggle sprites are explicitly excluded.
- `quick-vertical-hook` — format inspired by
  artemnovitckii/claude-animation-skills (MIT), JSON-spec 1-prompt
  vertical reels. No claude-animation-skills code is included.

## vfx-and-foley

- `procedural-foley` — technique inspired by xikhar/papercraft (MIT,
  `assets/lib/paper-sound.js`), pure-JS procedural sound synthesis.
  No paper-sound code is included.
- `pixel-vfx-pack` — technique inspired by patch-gg/pixelfx (MIT,
  `src/core/`, `src/fx/`, `tools/check.mjs`), seeded pixel VFX and
  determinism checking. No pixelfx code is included; the Patch Pixel
  font is explicitly excluded.
- `lottie-micro-icons` — technique inspired by airbnb/lottie-web
  (MIT), seekable vector animation with `goToAndStop`. No lottie-web
  code is included; the player is an original implementation.

## Runtime dependencies provided by Facet, not shipped here

- GSAP (GreenSock Standard "no charge" license, non-OSI) is vendored
  in `launch-kinetic` only, under the approved exception recorded in
  the GSAP entry above (owner approval 2026-12-08, kayiik/facet-recipes#4).
  Before that approval it was never committed to this repository; the
  exception covers `assets/vendor/gsap.min.js` in `anime-ui-punch`
  and `website-showcase` and nothing else. Facet installs GSAP at
  `facet install hyperframes` time and copies it into a workspace at
  scaffold time (see kayiik/facet#26).
- Remotion (MIT) and React (MIT) are the host composer's dependencies;
  Remotion recipes import them, the packs do not ship them.
