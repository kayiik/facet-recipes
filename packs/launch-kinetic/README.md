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
