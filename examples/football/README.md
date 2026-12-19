# Football example — two actors exchange a moving ball across a cut

The worked example for the scene player's director layer
(facet-recipes#13, M4.1). The scene definition lives in the pack at
`packs/scene-player/scene-player/football-example.mjs` and is exercised
end to end by the acceptance tests in
`packs/scene-player/scene-player/check.mjs`:

- Actor A carries the ball and passes at 2.0 s; the coupled motion is
  **baked once** into a key track with exact stitch keys on both
  carriers, so the ball arcs across the **cut at 3.0 s** and is received
  by actor B at 3.6 s without a position jump.
- A **slow-motion segment** (1.8–2.4 s at quarter speed) brackets the
  pass; positions at both boundaries are preserved exactly.
- The camera **tracks the ball** (subject tracking), the **lens** zooms
  28 mm → 50 mm over the scene, and both **contact targets** (A's foot
  at the pass, B's foot at the take) are declared and checked.
- The review control (`reviewShot`) reports **neither** a planted-foot
  slide **nor** an obscured ball on the healthy scene, and **both** on
  the deliberately broken control in the tests.

Football's domain rules — goal line, scoreboard, net — are defined in
the example module (`isGoal`, `netClamp`, `createScoreboard`,
`recordGoal`), not in the player core.

`exchange-props.json` is the director props for rendering the scene
with the same directing (cut timeline, time remap with an explicit
`sourceDuration`, subject, lens, and the baked ball track wired
through `objectPaths` so the `Ball` node rides it on the native
player).

The model it names, `assets/two-actor-match.glb`, is a synthetic
two-actor + ball fixture that ships inside the scene-player pack. It
is generated deterministically — no external or private assets — by
`scripts/scene-player-pose/generate-exchange-fixture.mjs`, which bakes
the analytic exchange tracks above into joint keys (two-bone IK) for
clips `a-pass` and `b-receive`, plus an `a-pass-broken` clip carrying
a planted-foot slide as the negative control. The native acceptance
checks in `scripts/check-scene-player-native.mjs` (run in CI) render
the fixture through the recipe's real `init()`/`renderFrame()` and
verify the exchange, the duration boundary and both review controls
on the posed scene.
