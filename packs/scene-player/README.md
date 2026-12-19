# Scene Player

Offline GLB scene player (`canvas-frame`, portrait 9:16 and landscape
16:9). Loads a local GLB — skinned or rigid — with networking disabled,
plays its animation as a pure function of absolute time (seek = f(t),
never accumulated), moves the camera on a smooth track, and renders with
seeded determinism under neutral lighting, with one of three looks:

- `look: "cyan-grid"` (default) — an emissive cyan grid floor that
  follows the moving surface.
- `look: "cyan-body"` — fine, luminous cyan wireframe lines wrapping the
  model's head, torso and limbs against a dark background, with no
  floor. Skinned overlays bind the same skeleton, so the lines bend with
  the skin. Best with a realistically proportioned, adequately detailed
  model: a very low-vertex motion-test hero cannot show anatomical
  detail, however it is lit.
- `look: "neutral"` — a plain neutral ground.

## Staging a model

The model is staged under the installed recipe directory and named by the
`model` prop as a plain relative `.glb` path, for example
`assets/model.glb`. Remote URLs, absolute paths and `..` segments are
refused, and a missing model fails in `init()` before any frame is
encoded. The player uses only installed code (matched Three.js r180 +
GLTFLoader vendored in the recipe folder, see
`scene-player/THREE-NOTICE.md`); no project-supplied script is loaded.

## Clips and scale (facet#127)

A GLB may carry alternative takes — a run, a plant and a kick that all
drive the same bones. Playing them all at once blends them into a pose
that is none of them, so the intended take is declared, never guessed:

- `clip: "kick"` plays exactly that one clip; the mixer clock runs on
  that clip's own duration, so a direct seek lands on its pose at that
  time.
- `clips: ["plant", "kick"]` layers an intentional set.
- With neither prop, a single-clip GLB plays its clip, and a multi-clip
  GLB fails in `init()`, before any frame is encoded. An unknown clip
  name also fails there.

`scale: "preserve"` keeps the asset's own units (1 unit = 1 asset unit)
instead of the default `scale: "normalize"` 2-unit fit, so world-space
plant-drift and surface-separation measurements taken from the render
stay in asset units (metres for the facet#127 fixture).

Standard long-form props (`duration`/`durationSeconds`, `title`,
`subtitle`, `beats`, `footer`) behave as in every pack (facet#100).

## Directing: cuts, time, subjects, lenses, paths (facet-recipes#13)

The director layer is a set of optional props, all sampled absolutely —
a shuffled seek lands on the same pose as a sequential play, and none
of them changes a render that does not use them:

- `cuts: [{clip, from, to, clipIn?, cameraTrack?, lookTrack?}]` — a cut
  timeline over the source timeline. Each shot plays exactly its named
  clip at the shot's clip-local time; per-shot camera/look tracks win
  over the subject and default tracks. Unknown clip names fail in
  `init()`.
- `timeRemap: [{from, to, rate}]` — contiguous rate segments over the
  source duration (`rate: 0.25` is quarter-speed slow motion). Segment
  boundaries preserve position exactly: the pose at a boundary is the
  source pose there, from either side.
- `subject: {track, cameraOffset?, lookOffset?}` — subject tracking:
  the camera and lookAt tracks follow the subject's key track at fixed
  offsets.
- `lens: {focal}` or `lens: {keys: [{t, focal}]}` — lens control in
  millimetres, mapped to vertical field of view (24 mm sensor).
- `objectPaths: {nodeName: [keys]}` — named model nodes ride key
  tracks in model space, applied after the animation pose each frame.
  Unknown node names fail in `init()`.

Coupled motion (an actor carrying a ball, a pass, a reception) is baked
once into a plain key track by `bakeCoupledMotion` in
`player-core.mjs` — the coupling is resolved a single time, with exact
stitch keys on the carriers, and playback only samples the bake.
Review-side checks live in the same core: `evaluateContactTargets`
(declared joint↔object contacts), `checkOcclusion` (is the ball visible
from the camera?), `detectFootSlide` and `reviewShot` (planted-foot
slide + obscured ball over sampled frames).

The worked example is `scene-player/football-example.mjs`: two actors
exchange a moving ball across a cut, with a slow-motion pass, subject
tracking, lens keys and contact targets — exercised end to end by the
acceptance tests in `scene-player/check.mjs`. Football's own rules
(goal line, scoreboard, net) live in that example layer, not in the
player.
