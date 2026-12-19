import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { animationTime, frameState, modelScale, requireModel, requireResourceURL, sampleTrack, seededRandom, selectClips } from "./player-core.mjs";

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
