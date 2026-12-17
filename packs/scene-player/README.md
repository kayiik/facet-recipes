# Scene Player

Offline GLB scene player (`canvas-frame`, portrait 9:16 and landscape
16:9). Loads a local GLB — skinned or rigid — with networking disabled,
plays its animation as a pure function of absolute time (seek = f(t),
never accumulated), moves the camera on a smooth track, and renders with
seeded determinism under neutral lighting, over either an emissive cyan
grid that follows the moving surface (`look: "cyan-grid"`, the default) or
a plain neutral ground (`look: "neutral"`).

## Staging a model

The model is staged under the installed recipe directory and named by the
`model` prop as a plain relative `.glb` path, for example
`assets/model.glb`. Remote URLs, absolute paths and `..` segments are
refused, and a missing model fails in `init()` before any frame is
encoded. The player uses only installed code (matched Three.js r180 +
GLTFLoader vendored in the recipe folder, see
`scene-player/THREE-NOTICE.md`); no project-supplied script is loaded.

Standard long-form props (`duration`/`durationSeconds`, `title`,
`subtitle`, `beats`, `footer`) behave as in every pack (facet#100).
