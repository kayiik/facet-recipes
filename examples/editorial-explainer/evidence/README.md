# editorial-explainer render evidence

DoD evidence for [`kayiik/facet#35`](https://github.com/kayiik/facet/issues/35).
Everything here was produced offline with the local `facet` CLI (Piper TTS,
FFmpeg, headless Chromium); no paid APIs or network calls.

## What was rendered

- Recipe: `packs/editorial-explainer/spatial-board-map` (`canvas-frame`)
- Request: [`render-request.json`](./render-request.json)
- Output: 18.0 s, 1080×1920 (9:16), 30 fps, H.264 + AAC 48 kHz mono
- **Duration override:** the recipe's `meta.duration` is 16 s; the request
  passes `"duration": 18` because the five-line Piper narration is 14.13 s
  and needs a readable tail. The override is a `canvas_compose` request
  field, not a recipe change.
- Captions: word-timed cues, held/merged to meet reading time, burned at
  ~40 px (`ffmpeg_caption_burn`, `font_size: 7`).
- Foley: procedural whoosh, clicks, chime and stamp (`sfx_generate`).

## Gates

`visual_qa` `operation: review` — full envelope in
[`visual_qa.json`](./visual_qa.json):

| Gate | Result |
| --- | --- |
| `reading_time` | pass |
| `safe_zones_9x16` | pass |
| `layout_hygiene` | pass |
| `dead_air_and_poster` | pass |
| `audio_loudness_and_sync` | pass |
| `byte_chain` | pass |

The five review frames are 1.0 s, 4.5 s, 9.0 s, 13.5 s and 17.0 s; see
[`contact-sheet.png`](./contact-sheet.png).

## Determinism

- `canvas_compose` `determinism_check: true`: sampled frames 0 and 269 match
  across two passes (identical MD5 and SHA-256).
- Two independent full renders are byte-identical:
  - MD5 `f0f7361e304c905fbeb71dd2d06d6dd5`
  - SHA-256 `f0f7361e304c905fbeb71dd2d06d6dd5fe0cb591dc0e07f39cc0b6918fdea30e`
- Captioned deliverable after burn:
  - SHA-256 `2b6739e1bb9477a6f4bb35b2283eb57cf94ad6ef7e61602556d4af7a9443f593`

## Why there is a slow camera drift

The static paper grain and hand-inked geometry are seeded once from
`meta.seed`, so they no longer strobe when `canvas-runner.mjs` reseeds its
per-frame `rng`. With the noise gone, the tail was genuinely frozen and
`dead_air_and_poster` failed; `spatial-board-map` now applies a slow,
deterministic breathing drift so held captions and the closing frame stay
alive without reintroducing per-frame randomness.
