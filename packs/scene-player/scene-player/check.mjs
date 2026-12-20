import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { animationTime, bakeCoupledMotion, checkOcclusion, createTimeline, createTimeRemap, cutGaps, detectFootSlide, distance, evaluateContactTargets, focalToFov, frameState, modelScale, offsetTrack, pointThroughModel, remapSourceTime, remapTime, requireModel, requireResourceURL, reviewShot, sampleLens, sampleScalarTrack, sampleTrack, seededRandom, selectClips, subjectTracks, timelineState, trackThroughModel } from "./player-core.mjs";
import { buildExchange, controllerAt, exchangeContactReport, isGoal, netClamp, createScoreboard, recordGoal, sampleExchange, EXCHANGE, GOAL } from "./football-example.mjs";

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

// --- Director layer (facet-recipes#13, M4.1) ----------------------------

test("time remap: slow segment stretches output, boundaries exact", () => {
  const remap = createTimeRemap([
    { from: 0, to: 1.8, rate: 1 },
    { from: 1.8, to: 2.4, rate: 0.25 },
    { from: 2.4, to: 6, rate: 1 },
  ], 6);
  assert.ok(Math.abs(remap.outputDuration - 7.8) < 1e-9); // 1.8 + 0.6/0.25 + 3.6
  // Boundary source times are hit exactly from the output side, and the
  // inverse map round-trips — positions at the boundaries are preserved.
  for (const b of [0, 1.8, 2.4, 6]) {
    assert.equal(remapTime(remap, remapSourceTime(remap, b)), b);
  }
  // Inside the slow segment, output time advances 4x the source time.
  const mid = remapSourceTime(remap, 2.1);
  assert.equal(remapTime(remap, mid), 2.1);
  assert.ok(mid > 1.8 + 0.3); // 0.3 source seconds took >0.3 output seconds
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

test("cut timeline: state resolves across the cut, gaps measured honestly", () => {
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
  // A continuous sampler has no gap at the cut; a jumping one is reported.
  const smooth = (i, t) => [t, 0, 0];
  assert.deepEqual(cutGaps(tl, smooth), [{ at: 3, gap: 0 }]);
  const broken = (i, t) => (i === 0 ? [t, 0, 0] : [t, 0.5, 0]);
  assert.equal(cutGaps(tl, broken)[0].gap, 0.5);
});

test("coupled bake: stitches land exactly on the carriers, arc between", () => {
  const carrier = (t) => [t, 0.11, 0];
  const receiver = (t) => [4 + 0.5 * t, 0.11, 0];
  const bake = bakeCoupledMotion({ fps: 60, duration: 4, carrier, releaseAt: 1, receiver, receiveAt: 2, arcHeight: 0.6 });
  const at = (t) => sampleTrack(bake.keys, t);
  assert.deepEqual(at(0.5), carrier(0.5));            // carried before release
  assert.deepEqual(at(1), carrier(1));                // release stitch is exact
  assert.deepEqual(at(2), receiver(2));               // receive stitch is exact
  assert.deepEqual(at(3), receiver(3));               // carried after receive
  assert.ok(at(1.5)[1] > 0.11 + 0.5);                 // arc apex near mid-flight
  assert.throws(() => bakeCoupledMotion({ fps: 60, duration: 4, carrier, releaseAt: 2, receiver, receiveAt: 2 }), /releaseAt < receiveAt/);
});

test("contact targets: hit inside tolerance, miss outside", () => {
  const pos = (name, t) => (name === "ball" ? [t, 0, 0] : [0, 0, 0]);
  const [hit, miss] = evaluateContactTargets([
    { joint: "foot", object: "ball", at: 0.1, tolerance: 0.2 },
    { joint: "foot", object: "ball", at: 2, tolerance: 0.2 },
  ], pos);
  assert.equal(hit.hit, true);
  assert.equal(hit.distance, 0.1);
  assert.equal(miss.hit, false);
});

test("subject tracking: camera and lookAt keep fixed offsets from the subject", () => {
  const keys = [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [4, 0, 0] }];
  const { cameraTrack, lookTrack } = subjectTracks(keys, { cameraOffset: [0, 2, 5], lookOffset: [0, 0.1, 0] });
  assert.deepEqual(sampleTrack(lookTrack, 1), [2, 0.1, 0]);
  assert.deepEqual(sampleTrack(cameraTrack, 1), [2, 2, 5]);
  assert.deepEqual(offsetTrack(keys, [1, 1, 1])[0].v, [1, 1, 1]);
});

test("model transform: directing tracks map through the player's centre/scale", () => {
  // The two-actor fixture's recenter (facet-recipes#18): centre
  // [0.880569, -, 0.2025] with min.y -0.01 at preserve scale.
  const t = { shift: [-0.880569, 0.01, -0.2025], scale: 1 };
  assert.deepEqual(pointThroughModel([0.880569, 0, 0.2025], t), [0, 0.01, 0]);
  // A subject and its camera offset, composed in asset space, land the
  // offset's distance from the RENDERED subject after the mapping.
  const keys = [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [4, 0, 0] }];
  const { cameraTrack } = subjectTracks(keys, { cameraOffset: [0, 2, 5] });
  const mapped = trackThroughModel(cameraTrack, t);
  const subject = trackThroughModel(keys, t);
  assert.ok(Math.abs(distance(sampleTrack(mapped, 1), sampleTrack(subject, 1)) - Math.hypot(2, 5)) < 1e-12,
    "offset distance preserved at preserve scale");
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

test("occlusion: sphere crossing the view segment obscures, others do not", () => {
  const cam = [0, 1, 5], ball = [0, 1, 0];
  assert.equal(checkOcclusion(cam, ball, 0.11, [{ center: [0, 1, 2.5], radius: 0.4 }]).obscured, true);
  assert.equal(checkOcclusion(cam, ball, 0.11, [{ center: [2, 1, 2.5], radius: 0.4 }]).obscured, false);
  assert.equal(checkOcclusion(cam, ball, 0.11, [{ center: [0, 1, -2], radius: 0.4 }]).obscured, false); // behind the ball
  assert.equal(checkOcclusion(cam, ball, 0.11, []).obscured, false);
});

// --- Acceptance (facet-recipes#13): the football exchange ---------------

test("acceptance: two actors exchange a moving ball across a cut", () => {
  const scene = buildExchange();
  const at = (t) => sampleExchange(scene, remapSourceTime(scene.remap, t));
  // A carries, the ball flies the cut, B receives and carries on.
  assert.equal(controllerAt(1), "A");
  assert.equal(controllerAt(EXCHANGE.cutAt), "flight");
  assert.equal(controllerAt(4), "B");
  assert.equal(at(1).controller, "A");
  assert.equal(at(4).controller, "B");
  // The ball is moving at the cut and airborne.
  assert.ok(distance(at(EXCHANGE.cutAt).ball, at(EXCHANGE.cutAt - 0.1).ball) > 0.02);
  assert.ok(at(EXCHANGE.cutAt).ball[1] > 0.4);
  // Position is continuous across the cut (limits from both sides agree),
  // and the baked track shows no gap at the cut boundary.
  const eps = 1e-4;
  assert.ok(distance(at(EXCHANGE.cutAt - eps).ball, at(EXCHANGE.cutAt + eps).ball) < 2e-3);
  assert.deepEqual(cutGaps(scene.timeline, (i, t) => sampleTrack(scene.ballTrack.keys, t)), [{ at: EXCHANGE.cutAt, gap: 0 }]);
  // The shot switches at the cut while the ball does not jump.
  assert.equal(at(EXCHANGE.cutAt - 0.01).clip, "a-pass");
  assert.equal(at(EXCHANGE.cutAt + 0.01).clip, "b-receive");
  // Both declared contact targets hit: A's foot at the pass, B's at the take.
  const report = exchangeContactReport(scene);
  assert.deepEqual(report.map((r) => r.hit), [true, true]);
});

test("acceptance: slow-motion boundaries preserve position", () => {
  const scene = buildExchange();
  for (const b of [EXCHANGE.slowmo.from, EXCHANGE.slowmo.to]) {
    const outB = remapSourceTime(scene.remap, b);
    const viaRemap = sampleExchange(scene, outB);
    assert.equal(viaRemap.t, b); // the boundary maps to itself exactly
    assert.deepEqual(viaRemap.ball, sampleTrack(scene.ballTrack.keys, b));
    // Approaching the boundary from inside the slow segment lands on the
    // same pose: no drift accumulates across the rate change.
    const before = sampleExchange(scene, outB - 1e-6);
    assert.ok(distance(before.ball, viaRemap.ball) < 1e-3);
  }
  // The slow segment really is slower: it takes 2.4 output seconds.
  assert.equal(
    remapSourceTime(scene.remap, EXCHANGE.slowmo.to) - remapSourceTime(scene.remap, EXCHANGE.slowmo.from),
    (EXCHANGE.slowmo.to - EXCHANGE.slowmo.from) / EXCHANGE.slowmo.rate,
  );
});

test("acceptance: shuffled seek matches the sequential pose", () => {
  const scene = buildExchange();
  const total = Math.round(scene.remap.outputDuration * EXCHANGE.fps);
  const frames = [...Array(total + 1).keys()].map((i) => i / EXCHANGE.fps);
  const sequential = new Map(frames.map((t) => [t, sampleExchange(scene, t)]));
  const shuffled = [...frames];
  const rand = seededRandom(1234);
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  assert.notDeepEqual(shuffled, frames); // the shuffle really reordered
  for (const t of shuffled) assert.deepEqual(sampleExchange(scene, t), sequential.get(t));
});

test("acceptance: review detects foot slide AND obscured ball in a broken control, neither in the healthy one", () => {
  const scene = buildExchange();
  const framesAt = (fps = 60) => {
    const out = [];
    const total = Math.round(scene.remap.outputDuration * fps);
    for (let i = 0; i <= total; i++) {
      const s = sampleExchange(scene, i / fps);
      out.push({ t: s.t, joints: { foot_l: s.supportA }, ball: s.ball, camera: s.camera });
    }
    return out;
  };
  const defender = [{ center: [0.3, 0.9, -2.5], radius: 0.35 }]; // off the view line
  const healthy = reviewShot({ frames: framesAt(), plant: scene.plant, slideTolerance: 0.01, occluders: defender, ballRadius: EXCHANGE.ballRadius });
  assert.deepEqual(healthy, { problems: [], ok: true });

  // Deliberately broken: the planted foot drags 6 cm inside its plant
  // window, and a body crosses the camera→ball line around the pass.
  const brokenFrames = framesAt().map((f) => {
    const g = { ...f, joints: { foot_l: [...f.joints.foot_l] } };
    if (f.t >= scene.plant.from && f.t <= scene.plant.to) {
      g.joints.foot_l[0] += 0.06 * ((f.t - scene.plant.from) / (scene.plant.to - scene.plant.from));
    }
    return g;
  });
  const crossing = (t) => {
    if (t < 1.9 || t > 2.1) return defender;
    const s = sampleExchange(scene, remapSourceTime(scene.remap, t));
    const mid = [(s.camera[0] + s.ball[0]) / 2, (s.camera[1] + s.ball[1]) / 2, (s.camera[2] + s.ball[2]) / 2];
    return [{ center: mid, radius: 0.5 }];
  };
  const broken = reviewShot({ frames: brokenFrames, plant: scene.plant, slideTolerance: 0.01, occluders: crossing, ballRadius: EXCHANGE.ballRadius });
  const kinds = new Set(broken.problems.map((p) => p.kind));
  assert.equal(broken.ok, false);
  assert.ok(kinds.has("foot-slide"), "broken control must detect the planted-foot slide");
  assert.ok(kinds.has("ball-obscured"), "broken control must detect the obscured ball");
  const slide = detectFootSlide(brokenFrames, scene.plant, 0.01);
  assert.ok(slide.maxDrift > 0.05 && slide.slide);
});

test("football rules live in the example: goal, net, scoreboard", () => {
  assert.equal(isGoal([GOAL.line + 0.1, 1.0, 0]), true);
  assert.equal(isGoal([GOAL.line + 0.1, 1.0, GOAL.halfWidth + 0.1]), false); // wide
  assert.equal(isGoal([GOAL.line + 0.1, GOAL.barHeight + 0.1, 0]), false);   // over the bar
  assert.equal(isGoal([GOAL.line - 0.1, 1.0, 0]), false);                    // not over the line
  const through = [GOAL.line + GOAL.netDepth + 1, 1.0, 0];
  assert.deepEqual(netClamp(through), [GOAL.line + GOAL.netDepth, 1.0, 0]);  // net holds it
  assert.deepEqual(netClamp([1, 1, 0]), [1, 1, 0]);                          // untouched elsewhere
  const sb = createScoreboard();
  recordGoal(sb, "home"); recordGoal(sb, "away"); recordGoal(sb, "home");
  assert.deepEqual(sb, { home: 2, away: 1 });
  assert.throws(() => recordGoal(sb, "ref"), /unknown side/);
  // The exchange itself produces no goal: the ball never reaches the line.
  const scene = buildExchange();
  for (let i = 0; i <= 360; i++) assert.equal(isGoal(sampleTrack(scene.ballTrack.keys, i / 60)), false);
});
