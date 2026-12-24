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

## Clips and scale

A GLB may carry alternative takes that drive the same bones. Name the
intended take to avoid blending unrelated animations:

- `clip: "walk"` plays exactly that one clip; the mixer clock runs on
  that clip's own duration, so a direct seek lands on its pose at that
  time.
- `clips: ["walk", "wave"]` layers an intentional set.
- With neither prop, a single-clip GLB plays its clip, and a multi-clip
  GLB fails in `init()`, before any frame is encoded. An unknown clip
  name also fails there.

`scale: "preserve"` keeps the asset's own units (1 unit = 1 asset unit)
instead of the default `scale: "normalize"` 2-unit fit. Measurements in
model space stay in the units declared by the asset.

Standard long-form props (`duration`/`durationSeconds`, `title`,
`subtitle`, `beats`, `footer`) behave as in the other packs.

## Cuts, time, subjects, lenses and paths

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

Pass motion from your project as GLB animation clips or key tracks. The
player renders those inputs; Facet's scene tools can inspect or prepare
the assets before rendering.
