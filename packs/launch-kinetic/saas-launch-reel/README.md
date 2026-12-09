# SaaS Launch Reel

Three-act SaaS launch reel with kinetic typography, as a Remotion
atelier recipe. Deterministic, offline, no web fonts.

- **Act 1 (0–4s):** the product name springs in letter by letter.
- **Act 2 (4–8s):** three feature cards slide up in sequence.
- **Act 3 (8–12s):** tagline and CTA land.

## Render

Atelier entry, via `video_compose`:

```json
{"edit_decisions": {"render_runtime": "remotion", "composition_mode": "atelier",
  "delivery_promise": "motion_led",
  "bespoke": {"entry": "<install-dir>/saas-launch-reel/LaunchReel.tsx", "composition_id": "saas-launch-reel"}}}
```

Width, height, fps and duration come from props through
`calculateMetadata` (defaults 1920×1080, 30 fps, 12 s). In 9:16 the
feature cards stack vertically.

## Props

- `product` — product name (default `Facet`)
- `tagline` — act 3 line (default `Video, composed by agents.`)
- `features` — up to three act 2 cards
- `accent` — accent colour (default `#4cc9f0`)
- `durationSeconds` — total length (default `12`)

## Checks

```sh
node --test packs/launch-kinetic/saas-launch-reel/check.mjs
```

Static checks: composition registered under the recipe id, all motion
from `useCurrentFrame()`, no `Math.random()` / `Date` / network, seeded
`random()` only, three acts timed, no web fonts. Render verification is
the Remotion CLI (see the pack README).

## Narration

`assets/narration.wav` is Piper-synthesised speech, one segment per
act, placed where the act is on screen (act 1: "Facet. Video,
composed by agents."; act 2: the three features; act 3: tagline +
"Try Facet."; script and timings in `assets/narration.txt`). The
Remotion render carries a silent AAC track, so mix it in for the
delivered demo:

```sh
ffmpeg -hide_banner -loglevel error -y -i reel.mp4 -i assets/narration.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest reel-demo.mp4
```

The narration track is exactly the film duration, so `-shortest`
keeps the full 12.0s. Regenerate it with
`python3 ../../build-narration.py` (Piper 1.8.0, voice
en_US-lessac-medium; see the pack README).

## 0.1.2

- Frame 0 is the poster: the product letters are visible at full
  opacity and settle upward from a 40px offset, instead of springing
  in from opacity 0 — which left frame 0 blank (99.7% uniform). The
  "Launch film" subline is likewise visible at frame 0. The stage is
  a radial spotlight, not a flat field: the title covers ~4% of the
  frame, so on flat #101018 frame 0 would still measure ~96% one
  colour.
- The particle field falls like embers (160 dots, 3–9px, steady
  0.8–2.0px/frame fall with an edge fade, was 48 faint dots drifting
  sub-pixel) and the spotlight pans 42%→58% across the film: fixing
  frame 0 unmasked a pre-existing freeze — the acts' holds froze for
  2.6s (act 1) and 3.3s (act 3). The first fix (120 dots oscillating
  ±20px) did not hold: freezedetect compares each frame against the
  last non-frozen reference frame, so oscillating dots keep returning
  to near the reference and the freeze clock never resets. Only
  monotonic motion — falling dots, panning light — keeps the frame
  moving away from its reference.
- Ships the Piper narration above (the 0.1.1 demo had a silent
  −91 dB AAC track).

## Attribution

Original code. Pacing inspired by alchaincyf/huashu-motion (MIT) —
commercial launch film beats; no huashu-motion code is included.
