# Website Showcase

Captured UI zoom with anchored callouts, as a HyperFrames recipe.
A browser mock settles in, the camera zooms into the hero, and three
callouts pop in sequence. Offline GSAP, deterministic.

## Render

```json
{"operation": "render", "workspace": "<install-dir>/website-showcase", "output_path": "showcase.mp4"}
```

GSAP is vendored in the pack (`./assets/vendor/gsap.min.js`, GreenSock
Standard license — see the repo `THIRD_PARTY_NOTICES.md`); Facet also
provides it at scaffold time (`facet install hyperframes`).

## Narration

`assets/narration.wav` is Piper-synthesised speech covering the film
("Ship your launch in one reel. Hero in focus. One clear call to
action. Three proof points.", 5.4s of the 8s film; script in
`assets/narration.txt`). The HyperFrames render is video-only, so mix
it in for the delivered demo:

```sh
ffmpeg -hide_banner -loglevel error -y -i showcase.mp4 -i assets/narration.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest showcase-demo.mp4
```

The narration track is exactly the film duration, so `-shortest`
keeps the full 8.0s. Regenerate it with
`python3 ../../build-narration.py` (Piper 1.8.0, voice
en_US-lessac-medium; see the pack README).

## 0.1.2

- All text meets the 28px-at-1080p floor the objective layout gate
  enforces: URL 20→28, CTA 26→28, cards 22→28, card small print
  19→28, callouts 24→28.
- Callout-3 ("Three proof points") pops at 6.5s instead of 7.0s, so
  its 0.5s scale-in ends at 7.0s and it stays readable for 1.0s — the
  0.9s three words need. At 7.0s it had only 0.5s.
- Callout-2 moved from top 70% to 74%: on the rendered final frame
  its glyphs overlapped card-3's small print by 100×6px (the 0.1.1
  1px overlap, grown by the 28px fonts). At 74% its text starts at
  y~817, 38px below the card text's bottom edge (y780).
- Ships the Piper narration above (the 0.1.1 demo had no audio stream).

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
