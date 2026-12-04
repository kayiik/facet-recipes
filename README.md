# facet-recipes

Curated, deterministic, JS-native motion recipes, style packs, and VFX for [`kayiik/facet`](https://github.com/kayiik/facet).

> **Status:** Repository initialized as part of the [Facet Program Roadmap (`kayiik/facet#17`)](https://github.com/kayiik/facet/issues/17). Pack implementation is tracked under [Milestone M2 (`kayiik/facet#20`)](https://github.com/kayiik/facet/issues/20).

## Planned Contracts (JS/Web Only — Zero Python Engines)

Every recipe installed via `facet recipes install <pack>` runs offline on `facet`'s existing Node.js + headless Chromium + FFmpeg stack under one of three deterministic contracts:

- **`remotion`** — React/TSX compositions driven by `useCurrentFrame()`
- **`hyperframes`** — HTML + locally installed GSAP timelines
- **`canvas-frame`** — pure JS/TS `renderFrame(ctx, state)` rendered via stopped-clock Chromium CDP capture (`kayiik/facet#33`)

## Planned Starter Packs

| Pack | Tracking Issue | Focus |
| --- | --- | --- |
| `editorial-explainer` | [`kayiik/facet#35`](https://github.com/kayiik/facet/issues/35) / [`#10`](https://github.com/kayiik/facet/issues/10) | `Rough.js` spatial-board maps, step-pipeline decks, Vox/whiteboard grammars |
| `launch-kinetic` | [`kayiik/facet#36`](https://github.com/kayiik/facet/issues/36) | SaaS launch reels, kinetic typography, webpage showcase, anime UI punch |
| `vfx-and-foley` | [`kayiik/facet#36`](https://github.com/kayiik/facet/issues/36) | Procedural WAV foley, curated seeded `pixelfx`, seekable `Lottie` micro-icons |
| `art-motion` | [`kayiik/facet#37`](https://github.com/kayiik/facet/issues/37) | Ink-on-paper walkers, watercolour timelapses, risograph/woodcut, cut-paper |
| `diorama-3d` | [`kayiik/facet#37`](https://github.com/kayiik/facet/issues/37) | Pop-up papercraft worlds, `Zdog` pseudo-3D diagrams, opt-in `Three.js`/R3F |

## Marketplace Registry

Packs will be indexed in a SHA-256-verified `index.json` consumed by `facet recipes search / info / install / verify / remove` ([`kayiik/facet#34`](https://github.com/kayiik/facet/issues/34)). All ported recipes must originate from compatible permissive licenses (`MIT` / `Apache-2.0`) with full attribution and zero demo-only mascots or proprietary fonts.
