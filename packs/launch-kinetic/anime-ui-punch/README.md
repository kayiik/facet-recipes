# Anime UI Punch

Anime UI punch: squash-and-overshoot impact card with radial burst
lines, smoke puffs, screen shake and flash — sakuga-style, as a
HyperFrames recipe. Offline GSAP, deterministic.

## Render

```json
{"operation": "render", "workspace": "<install-dir>/anime-ui-punch", "output_path": "punch.mp4"}
```

GSAP is **not** shipped in the pack — Facet provides
`./assets/vendor/gsap.min.js` at scaffold time (`facet install
hyperframes`).

## Props

- `headline` — impact headline (default `SHIPPED!`)
- `subline` — line under the headline (default `Your launch is live.`)
- `accent` — card outline and burst colour (default `#ff6b35`)

## Checks

```sh
node --test packs/launch-kinetic/anime-ui-punch/check.mjs
```

Static checks: root composition with dimensions and 3 s duration,
relative GSAP reference, no external URLs / RNG / clock, paused
timeline, impact + burst + smoke + shake all present. Render
verification is the HyperFrames CLI (see the pack README).

## Attribution

Original code. Technique inspired by finktheartist/sakuga-vfx (MIT,
`core.js`, `look.mjs`) — anime squash/overshoot/burst UI overlays; no
sakuga-vfx code is included, and the heavy 500 KB baked base64 toggle
sprites are excluded.
