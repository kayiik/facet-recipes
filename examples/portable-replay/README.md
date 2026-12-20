# Portable replay package (facet#130)

A self-contained, offline replay package built from **tracked public
synthetic fixtures only** — no private media, no authoring tools, no
network:

- `assets/motion.glb` — the facet `fixtures/human-motion/hero.gltf` rig
  and its procedural `run` / `plant` / `kick` clips packed natively as
  GLB (`scripts/scene-player-pose/pack_glb.py`). The package's clip
  reference selects the `kick` take.
- `assets/prop.glb` — the facet `props.KnownBox()` synthetic prop
  written by `props.WriteGLB`, byte-identical to the deterministic box
  produced from `fixtures/static-props/known-box.json`.
- `scene3d.json` — the scene record referencing the two assets with
  derived digests, one playback-ready clip and a 30 fps portrait
  delivery.
- `package.json` — the strict portable manifest: package id/version,
  scene path and digest, per-asset digest/size/license/attribution,
  top-level attribution sources, `tool_receipts` (every listed input and
  output digest re-verified against package bytes), reusable `player` /
  `clip` / `prop` references, and replay expectations (deterministic
  poses, contact timing and prop inspection).

The fixture is mirrored into facet at
`fixtures/portable-replay/`, where the Go tests replay it directly.

## Player version pin (0.2.0 vs 0.3.0)

This package pins `scene-player` **0.2.0** exactly
(`references.player.version` plus the archive digest in the receipts),
and that pin is deliberate — it is not silently upgraded. The registry's
current scene-player is **0.3.0** (the #132 director correction), whose
archive digest differs, so facet refuses this package at staging when
only 0.3.0 is installed; that refusal is the pin working as designed.
Nothing is relabelled: a future package that wants the 0.3.0 director
must be re-issued with its own receipts and expectations measured
against 0.3.0.

### Recovering the pinned 0.2.0 player

The current index lists only the latest pack version, so install the
pin from the immutable historical registry — the index as of the
commit that shipped this package (`201c5054`, facet-recipes#19), which
records scene-player 0.2.0 with archive SHA-256
`8f057616d610975e314003eb836c4a44ed8c78609a5de3821a3f4b04f3d4cba3`:

```sh
export FACET_HOME=/path/to/fresh-facet-home
facet recipes install \
  --registry https://raw.githubusercontent.com/kayiik/facet-recipes/201c5054c13f4c16eeaf689b4f894dd2b84d0a5e/index.json \
  --version 0.2.0 scene-player
facet recipes verify scene-player
```

The historical index's archive URL resolves to the retained
`dist/scene-player-0.2.0.zip`, whose bytes are unchanged, so the
installer's digest check passes against the original pin — no
hand-edited registry is involved. Proven end to end from a fresh
`FACET_HOME` (facet-recipes#18 recheck): the install lands
`scene-player@0.2.0`, `verify` reports the receipt present with the
archive SHA-256 matching the pin, `scene3d_replay` on this package
verifies with deterministic poses and a clean contact measurement,
and the two prescribed renders reproduce the original outputs
(284,601 and 48,992 bytes).

## Provenance and rights

Both assets derive from procedural in-repository facet fixtures
(`fixtures/human-motion/generate.py`, `fixtures/static-props/known-box.json`)
with no external material; they are redistributed under AGPL-3.0-only.
The native player itself is the separately licensed `scene-player`
recipe (MIT) installed from this repository's pack registry.

## Offline replay

Only the base Facet runtime and the installed `scene-player` 0.2.0 pack
are required — no BoneDry, Sculta/forma or Hullyeah:

1. Install `scene-player` 0.2.0 into a fresh `FACET_HOME` with the
   historical-registry command under "Recovering the pinned 0.2.0
   player" below (the pack archive ships vendored Three.js r180 and
   no npm install step).
2. Run `scene3d_replay` with `package_path` pointing at `package.json`,
   plus `recipe_dir` (the installed `scene-player` folder) and a fresh
   `stage_dir`. Every manifest, scene byte, asset digest/size,
   attribution source, tool receipt and reference is verified, then
   deterministic poses are replayed forward and reverse, the declared
   contact window is measured clean, and the prop GLB is parsed and
   inspected. Staging copies only the receipt-verified native player and
   the verified asset bytes, and only after all checks pass.
3. The result's `renders` entries are ready `canvas_compose` requests:
   `recipe_dir` is the staged directory, `props.model` is the staged
   relative GLB, `clip: "kick"` selects the take on the motion GLB,
   `scale: "preserve"` keeps metres, and one render uses the motion GLB
   and one the rigid prop GLB (the player accepts one model per render).
4. Corrupt any asset byte in a copy of the package and repeat step 2:
   `scene3d_replay` refuses at `assets[<i>].sha256` (and a missing asset
   at `assets[<i>].path`) with `stage_dir` never created and no render
   started.

## Check

```sh
node --test examples/portable-replay/check.mjs
```

The check verifies the embedded manifest, scene consistency, asset
digests/sizes, attribution, receipts, references, GLB self-containment
and the named refusal on a corrupted copy. It runs in this repository's
CI workflow.
