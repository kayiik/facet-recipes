# Anime UI Punch

Anime UI punch: squash-and-overshoot impact card with radial burst
lines, smoke puffs, screen shake and flash — sakuga-style, as a
HyperFrames recipe. Offline GSAP, deterministic.

## Render

```json
{"operation": "render", "workspace": "<install-dir>/anime-ui-punch", "output_path": "punch.mp4"}
```

GSAP is vendored in the pack (`./assets/vendor/gsap.min.js`, GreenSock
Standard license — see the repo `THIRD_PARTY_NOTICES.md`); Facet also
provides it at scaffold time (`facet install hyperframes`).

## Narration

`assets/narration.wav` is Piper-synthesised speech covering the film
("Shipped! Your launch is live. Facet.", 2.3s of the 3s film; script in
`assets/narration.txt`). The HyperFrames render is video-only, so mix
it in for the delivered demo:

```sh
ffmpeg -hide_banner -loglevel error -y -i punch.mp4 -i assets/narration.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest punch-demo.mp4
```

The narration track is exactly the film duration, so `-shortest`
keeps the full 3.0s. Regenerate it with
`python3 ../../build-narration.py` (Piper 1.8.0, voice
en_US-lessac-medium; see the pack README).

## 0.1.2

- Frame 0 is the poster: the impact flash now fires at the impact
  (0.35s, `immediateRender: false`) instead of at frame 0, where its
  0.9-white covered the card and measured 96.3% uniform — a dead-air
  false positive on a frame that already showed the card. The stage
  is a radial spotlight, not a flat field: with the card at scale 0.6
  frame 0 still measured 95.7% one colour on flat #101018, so the
  glow behind the card makes the poster read as a poster.
- Ships the Piper narration above (the 0.1.1 demo had no audio stream).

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
