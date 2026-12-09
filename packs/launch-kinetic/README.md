# launch-kinetic

Product launch promos, kinetic typography, anime UI punch and 9:16
hooks.

| Recipe | Contract | What it is |
| --- | --- | --- |
| `saas-launch-reel` | remotion | Three-act SaaS launch reel with kinetic typography |
| `website-showcase` | hyperframes | Captured UI zoom with anchored callouts |
| `anime-ui-punch` | hyperframes | Sakuga-style impact, burst, smoke and shake |
| `quick-vertical-hook` | remotion | One-prompt JSON-spec 9:16 reel |

Install with `facet recipes install launch-kinetic`. Each recipe dir
has its own README with render instructions and props.

## 0.1.2 — demo fixes (F-09)

The 0.1.1 demos failed the objective `output_review` gates on all
four films. 0.1.2 fixes the films, not the gate:

- **Dead air / poster:** the two Remotion recipes sprang their title
  in from opacity 0, so frame 0 was blank (99.7% / 99.3% uniform).
  Frame 0 is now the poster — letters/words visible at full opacity,
  settling upward from an offset — on a radial-spotlight stage
  (a flat #101018 field still measured 95.7–96.1% one colour with the
  title alone). In `anime-ui-punch` the impact flash fired at frame
  0 (its `fromTo` rendered the 0.9-white "from" value immediately),
  measuring 96.3% uniform even though the card was visible through
  it — a false positive on the frame, fixed by firing the flash at
  the impact (0.35s, `immediateRender: false`) plus the same
  spotlight stage (frame 0 still measured 95.7% on the flat field
  with the card at scale 0.6). The gate's uniformity heuristic
  itself is unchanged (it still cannot tell a flash + poster from a
  blank frame; that is a facet-core follow-up, not a pack fix).
  Fixing frame 0 in `saas-launch-reel` unmasked a pre-existing
  freeze: its acts hold static for 2.5–3.4s and the old 48-dot
  particle field drifted sub-pixel, so the holds froze. The first
  fix (120 dots oscillating ±20px) did not hold either: freezedetect
  compares each frame against the last non-frozen reference frame,
  so oscillating motion keeps returning to near the reference. The
  field now falls like embers (160 dots, monotonic 0.8–2.0px/frame)
  and the spotlight pans 42%→58% across the film.
- **Audio:** all four demos now ship Piper narration
  (`assets/narration.wav` per recipe, voice en_US-lessac-medium —
  see `THIRD_PARTY_NOTICES.md`); the 0.1.1 demos had no audio stream
  (HyperFrames) or a silent −91 dB track (Remotion). Regenerate with
  `python3 build-narration.py` (`PIPER_BIN`/`PIPER_VOICE` env).
- **Reading / layout (`website-showcase`):** all text raised to the
  28px-at-1080p floor; callout-3 retimed to pop at 6.5s so it is
  readable for 1.0s (needs 0.9s); callout-2 moved 70%→74% after the
  rendered final frame showed a 100×6px overlap with card-3's small
  print. The browser mockup's own text is listed as
  `layout_exempt` (diegetic UI inside the pictured browser, not
  overlaid video text) — otherwise the gate's seven-simultaneous-
  blocks rule can never pass a film that pictures a whole webpage;
  the three callouts stay non-exempt and pass all hygiene checks.
- Safe zones (9:16) and byte chain still pass; caption positions
  unchanged.

## Demo production (narration mix)

The renderers produce video only (HyperFrames) or a silent track
(Remotion). The delivered demo is the render muxed with the pack's
narration, which is exactly the film duration:

```sh
ffmpeg -hide_banner -loglevel error -y -i <render>.mp4 -i <recipe>/assets/narration.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest <demo>.mp4
```

## Verification

```sh
node --test packs/launch-kinetic/*/check.mjs
```

Each recipe's `check.mjs` runs without a browser. Render verification
uses the contract runtimes directly:

- Remotion recipes: typecheck with the Facet composer's `tsc`, then
  render with the Remotion CLI through a harness entry that registers
  the recipe composition (16:9 and 9:16 where the recipe supports it).
- HyperFrames recipes: `hyperframes check` + `hyperframes validate`,
  then `hyperframes render` to MP4; render twice and compare MD5s for
  determinism. GSAP is provided by Facet at scaffold time
  (`./assets/vendor/gsap.min.js`) and is never committed here.

Determinism: no `Math.random()`, no wall clock, no network access in
any recipe. Remotion recipes use Remotion's seeded `random()` only.
