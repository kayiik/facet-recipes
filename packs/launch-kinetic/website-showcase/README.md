# Website Showcase

Captured UI zoom with anchored callouts, as a HyperFrames recipe.
A browser mock settles in, the camera zooms into the hero, and three
callouts pop in sequence. Offline GSAP, deterministic.

## Render

```json
{"operation": "render", "workspace": "<install-dir>/website-showcase", "output_path": "showcase.mp4"}
```

GSAP is **not** shipped in the pack — Facet provides
`./assets/vendor/gsap.min.js` at scaffold time (`facet install
hyperframes`).

## Props

- `title` — hero headline (default `Ship your launch in one reel.`)
- `cta` — button label (default `Start free`)
- `product_url` — URL in the browser chrome
- `accent` — hero emphasis and CTA colour (default `#4361ee`)

## Checks

```sh
node --test packs/launch-kinetic/website-showcase/check.mjs
```

Static checks: root composition with dimensions and 8 s duration,
relative GSAP reference, no external URLs / RNG / clock, paused
timeline, three anchored callouts. Render verification is the
HyperFrames CLI (see the pack README).

## Attribution

Original code. Technique inspired by Vincentwei1021/video-shotcraft
(Apache-2.0) — shot recipes and callout patterns; no video-shotcraft
code is included.
