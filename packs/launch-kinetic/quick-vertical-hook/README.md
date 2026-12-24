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

- `hook` — main kinetic headline. With no hook, `title` supplies the headline; with neither, the original default appears.
- `title` — optional label above an explicit hook.
- `subtitle` — optional secondary line below the headline.
- `footer` — optional label near the bottom of the text safe area.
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

## Narration

`assets/narration.wav` is Piper-synthesised speech, one segment per
beat (hook: "Your launch, in one reel."; beats: "One prompt. One
render. One reel."; script and timings in `assets/narration.txt`).
The Remotion render carries a silent AAC track, so mix it in for the
delivered demo:

```sh
ffmpeg -hide_banner -loglevel error -y -i hook.mp4 -i assets/narration.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest hook-demo.mp4
```

The narration track is exactly the film duration, so `-shortest`
keeps the full 6.0s. Regenerate it with
`python3 ../../build-narration.py` (Piper 1.8.0, voice
en_US-lessac-medium; see the pack README).

## 0.1.2

- Frame 0 is the poster: the hook words are visible at full opacity
  and settle upward from a 50px offset, instead of springing in from
  opacity 0 — which left frame 0 blank (99.3% uniform). The stage is
  a radial spotlight, not a flat field: the words cover only ~4% of
  the tall 9:16 frame, so on flat #101018 frame 0 still measured
  96.1% one colour. Hook and beats stay inside the 9:16 safe zone;
  the progress bar is unchanged.
- Ships the Piper narration above (the 0.1.1 demo had a silent
  −91 dB AAC track).

## Attribution

Original code. Format inspired by artemnovitckii/claude-animation-skills
(MIT) — JSON-spec 1-prompt vertical reels; no claude-animation-skills
code is included.
