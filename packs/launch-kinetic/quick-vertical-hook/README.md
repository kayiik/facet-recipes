# Quick Vertical Hook

One-prompt JSON-spec 9:16 reel, as a Remotion atelier recipe. A kinetic
hook line, word by word, then three beats, then a progress bar. All text
stays inside the 9:16 safe zone (central 70% of the height).

## Render

Atelier entry, via `video_compose`:

```json
{"edit_decisions": {"render_runtime": "remotion", "composition_mode": "atelier",
  "delivery_promise": "motion_led",
  "bespoke": {"entry": "<install-dir>/quick-vertical-hook/QuickHook.tsx", "composition_id": "quick-vertical-hook"}}}
```

Defaults 1080×1920, 30 fps, 6 s.

## Props

- `hook` — hook line (default `Your launch, in one reel.`)
- `beats` — up to three beat lines
- `accent` — accent colour (default `#ff6b35`)
- `durationSeconds` — total length (default `6`)

## Checks

```sh
node --test packs/launch-kinetic/quick-vertical-hook/check.mjs
```

Static checks: 1080×1920 composition under the recipe id, all motion
from `useCurrentFrame()`, no `Math.random()` / `Date` / network, text
inside the safe zone, no web fonts. Render verification is the
Remotion CLI (see the pack README).

## Attribution

Original code. Format inspired by artemnovitckii/claude-animation-skills
(MIT) — JSON-spec 1-prompt vertical reels; no claude-animation-skills
code is included.
