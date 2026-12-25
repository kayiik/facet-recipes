import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { animationTime, createTimeline, createTimeRemap, focalToFov, frameState, modelScale, offsetTrack, pointThroughModel, remapTime, requireModel, requireResourceURL, sampleLens, sampleScalarTrack, sampleTrack, seededRandom, selectClips, subjectTracks, timelineState, trackThroughModel } from "./player-core.mjs";

test("seeded deterministic", () => {
  const a = seededRandom(7), b = seededRandom(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.notEqual(seededRandom(7)(), seededRandom(8)());
});

test("absolute-time seek stable", () => {
  assert.deepEqual(frameState({ t: 4, duration: 8 }), frameState({ t: 4, duration: 8 }));
  assert.equal(frameState({ t: 99, duration: 8 }).progress, 1);
  assert.equal(frameState({ t: -1, duration: 8 }).t, 0);
});

test("camera track endpoints and midpoint", () => {
  assert.deepEqual(sampleTrack([{ t: 0, v: [0, 0, 0] }, { t: 2, v: [2, 4, 6] }], 0), [0, 0, 0]);
  assert.deepEqual(sampleTrack([{ t: 0, v: [0, 0, 0] }, { t: 2, v: [2, 4, 6] }], 1), [1, 2, 3]);
  assert.deepEqual(sampleTrack([{ t: 0, v: [0, 0, 0] }, { t: 2, v: [2, 4, 6] }], 5), [2, 4, 6]);
});

test("animation time is absolute and loops deterministically", () => {
  assert.equal(animationTime(1.5, 4), 1.5);
  assert.equal(animationTime(5.5, 4), 1.5);
  assert.equal(animationTime(3, 0), 0);
});

test("clip selection: declared take only, undeclared multi-clip fails fast", () => {
  const run = { name: "run", duration: 1.2 };
  const plant = { name: "plant", duration: 0.4 };
  const kick = { name: "kick", duration: 0.8 };
  // Single-clip and no-clip GLBs keep working undeclared.
  assert.deepEqual(selectClips([kick], {}), [kick]);
  assert.deepEqual(selectClips([], {}), []);
  // The declared take plays alone; an intentional set plays exactly that set.
  assert.deepEqual(selectClips([run, plant, kick], { clip: "kick" }), [kick]);
  assert.deepEqual(selectClips([run, plant, kick], { clips: ["plant", "kick"] }), [plant, kick]);
  // Alternative takes must not silently blend, and a typo'd take must not
  // silently play nothing.
  assert.throws(() => selectClips([run, plant, kick], {}), /declare the intended one/);
  assert.throws(() => selectClips([run, kick], { clip: "kik" }), /not in model/);
  assert.throws(() => selectClips([kick], { clips: [] }), /at least one/);
});

test("scale: preserve keeps asset units, normalize keeps the 2-unit fit", () => {
  const hero = { x: 0.5, y: 1.8, z: 0.4 }; // metres
  assert.equal(modelScale(hero, { scale: "preserve" }), 1);
  assert.equal(modelScale(hero, {}), 2 / 1.8);
  assert.equal(modelScale(hero, { scale: "normalize" }), 2 / 1.8);
  assert.throws(() => modelScale(hero, { scale: "fit" }), /unknown scale/);
});

test("missing or escaping model fails fast, staged .glb passes", () => {
  assert.throws(() => requireModel({}), /missing model/);
  assert.throws(() => requireModel({ model: "https://example.com/y.glb" }), /offline/);
  assert.throws(() => requireModel({ model: "//example.com/y.glb" }), /offline/);
  assert.throws(() => requireModel({ model: "/abs/y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "../y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "assets/../../y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "assets\\y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "assets/y.gltf" }), /\.glb/);
  assert.throws(() => requireModel({ model: "%2e%2e/y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "assets/%2e%2e/%2e%2e/y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "assets//y.glb" }), /relative path/);
  assert.throws(() => requireModel({ model: "./y.glb" }), /relative path/);
  assert.equal(requireModel({ model: "assets/model.glb" }), "assets/model.glb");
});

// Matched vendoring: the Three.js builds are byte-identical to the r180
// files already pinned in diorama-3d/threejs-flythrough, and GLTFLoader /
// BufferGeometryUtils are the r180 upstream files with only their import
// specifiers rewritten to the vendored builds beside them.
const PINNED_SHA256 = {
  "three.module.min.js": "e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6",
  "three.core.min.js": "61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de",
  "GLTFLoader.js": "090060de4f46a4689665984d4082ede51f3333977a50c633078c0f8cd36806b6",
  "BufferGeometryUtils.js": "0a2715582beb11263e13988ef5ddf419a1058bd47eee3ebd7f1d1217d6ed1523",
};

test("vendored Three.js r180 + GLTFLoader match their pinned hashes", () => {
  for (const [name, want] of Object.entries(PINNED_SHA256)) {
    const bytes = readFileSync(new URL("./" + name, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), want, name);
  }
  const loader = readFileSync(new URL("./GLTFLoader.js", import.meta.url), "utf8");
  assert.ok(!loader.includes("from 'three'"), "GLTFLoader must import the vendored build, not a bare specifier");
  assert.ok(loader.includes("from './three.module.min.js'"));
});

test("GLB external resources refused, staged model and embedded data allowed", () => {
  const model = "http://127.0.0.1:9/scene-player/assets/model.glb";
  assert.equal(requireResourceURL(model, model), model);
  assert.equal(requireResourceURL("data:application/octet-stream;base64,AA==", model).startsWith("data:"), true);
  assert.throws(() => requireResourceURL("http://127.0.0.1:9/escape.bin", model), /external GLB resource refused/);
  assert.throws(() => requireResourceURL("https://example.com/tex.png", model), /external GLB resource refused/);
  assert.throws(() => requireResourceURL("../tex.png", model), /external GLB resource refused/);
});

// Optional playback controls.

test("time remap: slow segment stretches output, boundaries exact", () => {
  const remap = createTimeRemap([
    { from: 0, to: 1.8, rate: 1 },
    { from: 1.8, to: 2.4, rate: 0.25 },
    { from: 2.4, to: 6, rate: 1 },
  ], 6);
  assert.ok(Math.abs(remap.outputDuration - 7.8) < 1e-9); // 1.8 + 0.6/0.25 + 3.6
  assert.equal(remapTime(remap, 1.8), 1.8);
  assert.ok(Math.abs(remapTime(remap, 3) - 2.1) < 1e-9);
  assert.ok(Math.abs(remapTime(remap, 4.2) - 2.4) < 1e-9);
  assert.ok(Math.abs(remapTime(remap, 7.8) - 6) < 1e-9);
  // No remap declared = identity over the duration.
  const id = createTimeRemap([], 5);
  assert.equal(id.outputDuration, 5);
  assert.equal(remapTime(id, 2.5), 2.5);
  // Malformed maps fail fast.
  assert.throws(() => createTimeRemap([{ from: 0.1, to: 1, rate: 1 }], 1), /start at 0/);
  assert.throws(() => createTimeRemap([{ from: 0, to: 1, rate: 0 }], 1), /rate/);
  assert.throws(() => createTimeRemap([{ from: 0, to: 1, rate: 1 }, { from: 1.5, to: 2, rate: 1 }], 2), /must start where/);
  assert.throws(() => createTimeRemap([{ from: 0, to: 1, rate: 1 }], 2), /full duration/);
});

test("cut timeline: each shot uses its own clip time", () => {
  const tl = createTimeline([
    { clip: "a", from: 0, to: 3, clipIn: 0 },
    { clip: "b", from: 3, to: 6, clipIn: 10 },
  ]);
  assert.equal(timelineState(tl, 1).clip, "a");
  assert.equal(timelineState(tl, 1).clipTime, 1);
  const atCut = timelineState(tl, 3);
  assert.equal(atCut.clip, "b");
  assert.equal(atCut.clipTime, 10); // the second shot starts at its own clipIn
  assert.equal(timelineState(tl, 5).clipTime, 12);
  assert.throws(() => createTimeline([{ clip: "a", from: 0, to: 2 }, { clip: "b", from: 3, to: 4 }]), /must start where/);
  assert.throws(() => createTimeline([{ from: 0, to: 1 }]), /name a clip/);
});

test("subject tracking: camera and lookAt keep fixed offsets from the subject", () => {
  const keys = [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [4, 0, 0] }];
  const { cameraTrack, lookTrack } = subjectTracks(keys, { cameraOffset: [0, 2, 5], lookOffset: [0, 0.1, 0] });
  assert.deepEqual(sampleTrack(lookTrack, 1), [2, 0.1, 0]);
  assert.deepEqual(sampleTrack(cameraTrack, 1), [2, 2, 5]);
  assert.deepEqual(offsetTrack(keys, [1, 1, 1])[0].v, [1, 1, 1]);
});

test("model transform: directing tracks map through the player's centre/scale", () => {
  const t = { shift: [-2, 0.5, -1], scale: 1 };
  assert.deepEqual(pointThroughModel([2, 0, 1], t), [0, 0.5, 0]);
  // A subject and its camera offset, composed in asset space, land the
  // offset's distance from the RENDERED subject after the mapping.
  const keys = [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [4, 0, 0] }];
  const { cameraTrack } = subjectTracks(keys, { cameraOffset: [0, 2, 5] });
  const mapped = trackThroughModel(cameraTrack, t);
  const subject = trackThroughModel(keys, t);
  const camera = sampleTrack(mapped, 1);
  const focus = sampleTrack(subject, 1);
  assert.deepEqual(camera.map((coordinate, axis) => coordinate - focus[axis]), [0, 2, 5]);
  // At normalize scale the offset scales with the model.
  const t2 = { shift: [0, 0, 0], scale: 0.5 };
  assert.deepEqual(pointThroughModel([2, 2, 5], t2), [1, 1, 2.5]);
  assert.equal(trackThroughModel(null, t2), null);
  assert.equal(trackThroughModel(undefined, t2), undefined);
});

test("lens: focal length maps to fov and samples seek-stably", () => {
  assert.ok(Math.abs(focalToFov(24) - 53.13) < 0.01);
  assert.ok(focalToFov(50) < focalToFov(28)); // longer lens, narrower view
  const keys = [{ t: 0, v: 28 }, { t: 4, v: 50 }];
  assert.equal(sampleLens(keys, 0).focal, 28);
  assert.equal(sampleLens(keys, 4).focal, 50);
  assert.equal(sampleScalarTrack(keys, 2), 39);
  assert.throws(() => focalToFov(0), /focal/);
});
