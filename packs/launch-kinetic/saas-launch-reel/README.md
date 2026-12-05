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

## Attribution

Original code. Pacing inspired by alchaincyf/huashu-motion (MIT) —
commercial launch film beats; no huashu-motion code is included.
