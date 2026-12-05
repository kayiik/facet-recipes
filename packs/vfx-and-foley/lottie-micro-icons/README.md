# Lottie Micro Icons

Seekable vector icon kit: 12 original micro-icons with a
`goToAndStop(frame)` player — scrub to any frame, deterministically,
offline. No Lottie runtime is vendored; `player.mjs` implements the
seek API in ~80 lines.

## Use

The recipe is a `hyperframes` recipe. Render the demo grid with
`hyperframes_compose` (or the HyperFrames CLI) from the installed
recipe dir. GSAP is **not** shipped in the pack — Facet provides
`./assets/vendor/gsap.min.js` at scaffold time (`facet install
hyperframes`); see `index.html`.

```json
{"operation": "render", "workspace": "<install-dir>/lottie-micro-icons", "output_path": "icons.mp4"}
```

Use the kit in your own composition:

```js
import { createPlayer } from "./player.mjs";
import { iconById } from "./icons.mjs";

const player = createPlayer(document.querySelector("#icon-g"), iconById("check"));
player.goToAndStop(15); // scrub to frame 15 of 30
```

## Icons

play, pause, check, x, arrow-right, star, heart, bell, search,
download, sparkle, bolt. Each has keyframed scale / rotate / translate
/ opacity over a 30-frame loop, staggered 1.2 frames apart in the demo.

## Props

- `accent` — icon colour (default `#4cc9f0`)
- `icons` — icon ids to show first (default `play`, `check`, `star`, `heart`)
- `stagger_frames` — frames between each icon's pop-in (default `1.2`)

## Checks

```sh
node --test packs/vfx-and-foley/lottie-micro-icons/check.mjs
```

Verifies 12 unique icons, ordered keyframes covering the 30-frame loop,
deterministic `goToAndStop` (same frame renders identically, out-of-range
frames clamp), linear keyframe interpolation, and stable transform
strings.

## Attribution

Original code and path data. Technique inspired by airbnb/lottie-web
(MIT) — seekable vector animation with `goToAndStop`; no lottie-web
code is included.
