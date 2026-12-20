// Native acceptance for the scene-player director layer
// (facet-recipes#13 correction). The pure-function controls in
// packs/scene-player/scene-player/check.mjs never called the recipe's
// init()/renderFrame(); this check does — on the tracked synthetic
// two-actor + ball fixture — and verifies, on the posed native scene:
//
//   1. source vs output duration are distinct: init with the runner's
//      output duration (7.8 s for the 6 s source) succeeds, the render
//      reaches source 6.0 and lands exactly on the direct source-6 pose;
//      a stated sourceDuration the segments do not cover fails in init.
//   2. the exchange itself: ball on its baked track (wired through
//      objectPaths), both actors' toes on the analytic tracks, both
//      contact targets hit, controller A -> flight -> B.
//   3. cut continuity at 3.0 s from both sides.
//   4. shuffled seek == sequential pose at every output frame.
//   5. subject camera and lens follow their tracks; the ball stays
//      framed.
//   6. healthy controls on native samples: no foot slide in the plant
//      window, no obscured ball (reviewShot over actor occluders).
//   7. broken controls on native samples: the a-pass-broken clip's
//      planted-foot slide IS flagged, and a camera placed behind
//      actor B gets its ball view obscured — both from posed frames,
//      not pure math.
//   8. the committed fixture is byte-identical to a fresh build of
//      its deterministic generator.
//
// Rendering is stubbed exactly like scripts/scene-player-pose/harness.mjs
// (WebGL proxy + fetch-from-disk): poses are real mixer output, only the
// rasterizer is fake. No video is encoded.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildExchange, EXCHANGE } from "../packs/scene-player/scene-player/football-example.mjs";
import {
  detectFootSlide, distance, evaluateContactTargets, focalToFov, offsetTrack,
  remapSourceTime, reviewShot, sampleTrack,
} from "../packs/scene-player/scene-player/player-core.mjs";
import { buildExchangeFixture } from "./scene-player-pose/generate-exchange-fixture.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, "..");
const packDir = path.join(repo, "packs", "scene-player", "scene-player");
const fixturePath = path.join(packDir, "assets", "two-actor-match.glb");
const propsPath = path.join(repo, "examples", "football", "exchange-props.json");
const exchangeProps = JSON.parse(readFileSync(propsPath, "utf8"));
const ex = buildExchange();

const TOE_TOL = 5e-3;      // mixer linear keys at 30 Hz vs smoothstep analytics
const EXACT = 1e-9;        // absolute-time purity: same t, same pose, any order

// --- staging + stubs (mirrors scripts/scene-player-pose/harness.mjs) -------
const stage = mkdtempSync(path.join(tmpdir(), "native-check-"));
for (const f of ["recipe.mjs", "player-core.mjs", "three.module.min.js", "three.core.min.js", "GLTFLoader.js", "BufferGeometryUtils.js"]) {
  copyFileSync(path.join(packDir, f), path.join(stage, f));
}
cpSync(path.join(packDir, "assets"), path.join(stage, "assets"), { recursive: true });
appendFileSync(path.join(stage, "recipe.mjs"), `
export function __sample() {
  if (!modelRoot) return null;
  modelRoot.updateMatrixWorld(true);
  const names = ["toe_R_A", "toe_L_A", "toe_R_B", "toe_L_B", "hips_A", "hips_B", "Ball", "origin"];
  const found = {};
  modelRoot.traverse((n) => { if (names.includes(n.name)) { const p = n.getWorldPosition(new THREE.Vector3()); found[n.name] = [p.x, p.y, p.z]; } });
  const dir = camera.getWorldDirection(new THREE.Vector3());
  return { nodes: found, scale: modelRoot.scale.x, camera: [camera.position.x, camera.position.y, camera.position.z], lookDir: [dir.x, dir.y, dir.z], fov: camera.fov };
}
`);

globalThis.fetch = async (url) => {
  const p = fileURLToPath(String(url && url.url ? url.url : url));
  const bytes = readFileSync(p);
  return new Response(bytes, { status: 200, headers: { "Content-Length": String(bytes.byteLength) } });
};
globalThis.ProgressEvent = class ProgressEvent { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } };
const GL_CONSTS = { LINK_STATUS: 35714, COMPILE_STATUS: 35713, ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721, FRAMEBUFFER_COMPLETE: 36053, VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, VERSION: 7938, VENDOR: 7936, RENDERER: 7937, SHADING_LANGUAGE_VERSION: 35724 };
let nextConst = 1;
const constCache = new Map();
function glConst(name) {
  if (name in GL_CONSTS) return GL_CONSTS[name];
  if (!constCache.has(name)) constCache.set(name, 100000 + nextConst++);
  return constCache.get(name);
}
function makeGL(canvas) {
  const specials = {
    getParameter: (pname) => {
      if (pname === GL_CONSTS.VERSION) return "WebGL 2.0 (stub)";
      if (pname === GL_CONSTS.SHADING_LANGUAGE_VERSION) return "WebGL GLSL ES 3.00";
      if (pname === GL_CONSTS.VENDOR) return "stub";
      if (pname === GL_CONSTS.RENDERER) return "stub renderer";
      return 4096;
    },
    getProgramParameter: (_p, pname) => (pname === GL_CONSTS.LINK_STATUS ? true : 0),
    getShaderParameter: () => true,
    getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }),
    checkFramebufferStatus: () => GL_CONSTS.FRAMEBUFFER_COMPLETE,
    getError: () => 0,
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getUniformLocation: () => ({}),
    getAttribLocation: () => -1,
    getActiveUniform: () => null,
    getActiveAttrib: () => null,
    getContextAttributes: () => ({}),
    getShaderInfoLog: () => "",
    getProgramInfoLog: () => "",
  };
  return new Proxy({}, {
    get(_t, prop) {
      if (prop === "canvas") return canvas;
      if (prop === "drawingBufferWidth") return canvas.width;
      if (prop === "drawingBufferHeight") return canvas.height;
      if (typeof prop === "string" && /^[A-Z][A-Z0-9_]*$/.test(prop)) return glConst(prop);
      if (prop in specials) return specials[prop];
      return (..._a) => ({});
    },
  });
}
function makeCanvas() {
  const canvas = {
    width: 0, height: 0, style: {},
    addEventListener() {}, removeEventListener() {},
    getContext(kind) { if (!this._gl) this._gl = makeGL(this); return this._gl; },
  };
  return canvas;
}
const fakeDocument = { createElement: () => makeCanvas() };
const ctx2d = { drawImage() {}, save() {}, restore() {}, fillRect() {}, fillText() {}, measureText: () => ({ width: 0 }) };

const recipe = await import(pathToFileURL(path.join(stage, "recipe.mjs")).href);

// A session: one init() of the real recipe; renderAt samples the posed
// scene in model space (holder offset removed via the origin node,
// holder scale divided out).
async function session(props, outputDuration) {
  await recipe.init(ctx2d, { width: 270, height: 480, document: fakeDocument, seed: "native-check", props, duration: outputDuration });
  return {
    renderAt(outT) {
      recipe.renderFrame(ctx2d, { width: 270, height: 480, t: outT, duration: outputDuration, props });
      const s = recipe.__sample();
      const o = s.nodes.origin, k = s.scale;
      const nodes = {};
      for (const [name, p] of Object.entries(s.nodes)) nodes[name] = p.map((v, i) => (v - o[i]) / k);
      // The camera is NOT under the model's holder: its world position
      // is already scene space, so it is reported unshifted. `world`
      // carries every node in scene space (model position + holder
      // offset) for checks that mix nodes with the camera, and `scene`
      // carries the raw world positions for projection checks.
      const world = {};
      for (const [name, p] of Object.entries(s.nodes)) world[name] = p.map((v) => v / k);
      return {
        nodes, world, scene: s.nodes, camera: s.camera, lookDir: s.lookDir, fov: s.fov,
        ballWorld: world.Ball, originWorld: s.nodes.origin, modelScale: k,
      };
    },
  };
}
const atSource = (sess, srcT) => sess.renderAt(remapSourceTime(ex.remap, srcT));

test.after(() => rmSync(stage, { recursive: true, force: true }));

test("fixture is the deterministic generator's exact output", () => {
  const committed = readFileSync(fixturePath);
  const rebuilt = buildExchangeFixture();
  assert.equal(
    createHash("sha256").update(rebuilt).digest("hex"),
    createHash("sha256").update(committed).digest("hex"),
    "committed two-actor-match.glb must equal a fresh generator build",
  );
  assert.ok(committed.length > 10000, "fixture carries real geometry/animation data");
});

test("duration: output 7.8 s reaches source 6.0 with the exact final pose", async () => {
  const sess = await session(exchangeProps, 7.8); // must not throw (the old init did)
  const fin = sess.renderAt(7.8);
  assert.ok(distance(fin.nodes.toe_R_B, ex.footB(6)) < TOE_TOL, `final B toe ${fin.nodes.toe_R_B} vs analytic ${ex.footB(6)}`);
  assert.ok(distance(fin.nodes.toe_R_A, ex.footA(6)) < TOE_TOL, "final A toe on its settled track");
  assert.ok(distance(fin.nodes.Ball, sampleTrack(ex.ballTrack.keys, 6)) < EXACT, "final ball at the baked track end");
  // The direct source-6 pose: the b-receive clip alone, sampled at its end.
  const direct = await session({ model: "assets/two-actor-match.glb", clip: "b-receive", scale: "preserve" }, 6);
  const pose6 = direct.renderAt(3.0);
  assert.ok(distance(fin.nodes.toe_R_B, pose6.nodes.toe_R_B) < EXACT, "remapped final frame == direct source-6 pose (B toe)");
  assert.ok(distance(fin.nodes.toe_L_B, pose6.nodes.toe_L_B) < EXACT, "remapped final frame == direct source-6 pose (B support)");
  // A stated source duration the segments do not cover fails in init.
  await assert.rejects(
    () => session({ ...exchangeProps, sourceDuration: 5 }, 7.8),
    /full duration|does not match/,
    "mismatched sourceDuration must fail before encoding",
  );
  // And with sourceDuration unstated, the segments alone define the
  // source span: init at the runner's 7.8 still succeeds.
  const { sourceDuration: _drop, ...noSrc } = exchangeProps;
  const sess2 = await session(noSrc, 7.8);
  assert.ok(distance(sess2.renderAt(7.8).nodes.Ball, fin.nodes.Ball) < EXACT, "segment-derived source span renders identically");
});

test("exchange on the native scene: ball, toes, contacts, controller", async () => {
  const sess = await session(exchangeProps, 7.8);
  let maxToeErr = 0;
  for (let i = 0; i <= 60; i++) {
    const srcT = i / 10;
    const s = atSource(sess, srcT);
    assert.ok(distance(s.nodes.Ball, sampleTrack(ex.ballTrack.keys, srcT)) < EXACT, `ball on baked track at source ${srcT}`);
    maxToeErr = Math.max(maxToeErr,
      distance(s.nodes.toe_R_A, ex.footA(srcT)),
      distance(s.nodes.toe_R_B, ex.footB(srcT)));
  }
  assert.ok(maxToeErr < TOE_TOL, `native toes track the analytic exchange (max err ${maxToeErr.toFixed(5)} m)`);
  // Contact targets, resolved from the posed scene at the two instants.
  const at = (srcT) => atSource(sess, srcT).nodes;
  const rel = at(EXCHANGE.releaseAt), rec = at(EXCHANGE.receiveAt);
  const resolver = (name, t) => {
    const n = t === EXCHANGE.releaseAt ? rel : rec;
    if (name === "ball") return n.Ball;
    if (name === "a:foot_r") return n.toe_R_A;
    if (name === "b:foot_r") return n.toe_R_B;
    throw new Error(name);
  };
  const report = evaluateContactTargets(ex.contactTargets, resolver);
  assert.ok(report.every((r) => r.hit), `both contact targets hit natively: ${JSON.stringify(report)}`);
  // Controller: ball rides A's toe before the pass, flies (apex above
  // both carriers), then rides B's toe.
  const before = at(1.0), mid = at(2.8), after = at(5.0);
  assert.ok(distance(before.Ball, before.toe_R_A) < distance(before.Ball, before.toe_R_B), "A controls before the pass");
  assert.ok(mid.Ball[1] > 0.5, `ball airborne mid-flight (y=${mid.Ball[1].toFixed(3)})`);
  assert.ok(distance(after.Ball, after.toe_R_B) < distance(after.Ball, after.toe_R_A), "B controls after the receive");
});

test("cut continuity and shuffled seek on the native scene", async () => {
  const sess = await session(exchangeProps, 7.8);
  const eps = 1 / 600;
  const lo = atSource(sess, EXCHANGE.cutAt - eps), hi = atSource(sess, EXCHANGE.cutAt + eps);
  for (const name of ["Ball", "toe_R_A", "toe_R_B"]) {
    assert.ok(distance(lo.nodes[name], hi.nodes[name]) < TOE_TOL, `${name} continuous across the cut (gap ${distance(lo.nodes[name], hi.nodes[name]).toFixed(5)} m)`);
  }
  // Sequential pass over the whole output, then the same frames in a
  // fixed shuffled order after a fresh init: identical poses.
  const frames = 469;
  const seq = [];
  for (let f = 0; f < frames; f++) seq.push(sess.renderAt(f / 60));
  const sess2 = await session(exchangeProps, 7.8);
  const order = [...Array(frames).keys()];
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let worst = 0;
  for (const f of order) {
    const s = sess2.renderAt(f / 60);
    for (const name of Object.keys(seq[f].nodes)) worst = Math.max(worst, distance(s.nodes[name], seq[f].nodes[name]));
    worst = Math.max(worst, distance(s.camera, seq[f].camera));
  }
  assert.ok(worst < EXACT, `shuffled seek reproduces sequential poses (worst diff ${worst})`);
});

test("subject camera and lens on the native scene", async () => {
  const sess = await session(exchangeProps, 7.8);
  const camKeys = offsetTrack(exchangeProps.subject.track, exchangeProps.subject.cameraOffset);
  for (const srcT of [0, 2.0, 3.0, 4.5, 6.0]) {
    const s = atSource(sess, srcT);
    // The authored track lives in asset coordinates; the recipe maps
    // it through the model transform (scale * v + origin world), so
    // the rendered camera sits exactly on the MAPPED track.
    const want = sampleTrack(camKeys, srcT).map((v, i) => s.modelScale * v + s.originWorld[i]);
    assert.ok(distance(s.camera, want) < EXACT, `camera on the mapped subject track at source ${srcT}`);
    // And it now sits at the authored offset distance from the
    // RENDERED ball (before the mapping this was off by the recenter).
    const d = distance(s.camera, s.scene.Ball);
    assert.ok(Math.abs(d - Math.hypot(...exchangeProps.subject.cameraOffset)) < 0.05,
      `camera at the authored offset from the rendered ball at source ${srcT} (distance ${d.toFixed(3)} m)`);
  }
  const fov0 = atSource(sess, 0).fov, fov6 = atSource(sess, 6).fov;
  assert.ok(Math.abs(fov0 - focalToFov(28)) < 0.1, `lens starts at 28 mm (fov ${fov0.toFixed(2)})`);
  assert.ok(Math.abs(fov6 - focalToFov(35)) < 0.1, `lens ends at 35 mm (fov ${fov6.toFixed(2)})`);
});

// --- projected viewport controls (facet-recipes#18) ---------------------
// Framing is judged by projecting the rendered subject through the
// frame's actual camera, not by camera distance: the pre-fix recipe
// passed a distance check while the ball sat outside the viewport for
// most of the shot.
const THREE = await import(pathToFileURL(path.join(packDir, "three.module.min.js")).href);
const ASPECT = 270 / 480; // the session's render size

function projectPoint(s, point, radius = 0) {
  const cam = new THREE.PerspectiveCamera(s.fov, ASPECT, 0.1, 100);
  cam.position.set(...s.camera);
  cam.lookAt(new THREE.Vector3(...s.camera).add(new THREE.Vector3(...s.lookDir)));
  cam.updateMatrixWorld(true);
  const proj = (p) => { const v = new THREE.Vector3(...p).project(cam); return [v.x, v.y, v.z]; };
  const ndc = proj(point);
  let rx = 0, ry = 0;
  if (radius > 0) {
    const e = new THREE.Matrix4().extractRotation(cam.matrixWorld).elements;
    const right = [e[0], e[1], e[2]], up = [e[4], e[5], e[6]];
    rx = Math.abs(proj(point.map((v, i) => v + right[i] * radius))[0] - ndc[0]);
    ry = Math.abs(proj(point.map((v, i) => v + up[i] * radius))[1] - ndc[1]);
  }
  return { ndc, rx, ry };
}

// Sweep the real output grid (7.8 s at 24 fps = 187 frames) and count
// how the ball and the actors' hips project.
async function framingSweep(props) {
  const sess = await session(props, 7.8);
  const frames = 187;
  let ballFull = 0, ballCenterOut = 0, worstMargin = Infinity;
  const hipsIn = { hips_A: 0, hips_B: 0 };
  for (let f = 0; f < frames; f++) {
    const s = sess.renderAt(f / 24);
    const b = projectPoint(s, s.scene.Ball, EXCHANGE.ballRadius);
    const margin = Math.min(1 - (Math.abs(b.ndc[0]) + b.rx), 1 - (Math.abs(b.ndc[1]) + b.ry));
    worstMargin = Math.min(worstMargin, margin);
    if (margin >= 0) ballFull++;
    if (Math.abs(b.ndc[0]) > 1 || Math.abs(b.ndc[1]) > 1) ballCenterOut++;
    for (const h of ["hips_A", "hips_B"]) {
      const p = projectPoint(s, s.scene[h]);
      if (Math.abs(p.ndc[0]) <= 1 && Math.abs(p.ndc[1]) <= 1) hipsIn[h]++;
    }
  }
  return { frames, ballFull, ballCenterOut, worstMargin, hipsIn };
}

test("projected viewport: the tracked ball stays fully framed (positive control)", async () => {
  const r = await framingSweep(exchangeProps);
  // Tolerances are explicit and were measured on this shot: the ball's
  // worst full-framing margin is 0.82 NDC; actor A projects inside on
  // 122/187 frames and B on 150/187 (a ball-following portrait shot
  // cannot hold both actors for the whole exchange — they separate by
  // ~6 m — so the actor criteria are coverage-based, below).
  assert.equal(r.ballCenterOut, 0, `ball centre must never leave the viewport (out on ${r.ballCenterOut}/${r.frames})`);
  assert.equal(r.ballFull, r.frames,
    `ball (centre + projected radius) must be fully in the viewport on every output frame (${r.ballFull}/${r.frames}, worst margin ${r.worstMargin.toFixed(3)} NDC)`);
  assert.ok(r.worstMargin >= 0.25, `ball framing margin must stay comfortable (worst ${r.worstMargin.toFixed(3)} NDC, tolerance 0.25)`);
  assert.ok(r.hipsIn.hips_A >= 110 && r.hipsIn.hips_B >= 140,
    `each actor stays in frame for the bulk of the shot (A ${r.hipsIn.hips_A}/${r.frames} >= 110, B ${r.hipsIn.hips_B}/${r.frames} >= 140)`);
  // The actor controlling the ball is framed at every source instant,
  // and both actors share the frame through the pass window.
  const sess = await session(exchangeProps, 7.8);
  const inside = (s, p) => { const q = projectPoint(s, p); return Math.abs(q.ndc[0]) <= 1 && Math.abs(q.ndc[1]) <= 1; };
  let ctrl = 0, samples = 0, passBoth = 0, passN = 0;
  for (let i = 0; i <= 180; i++) {
    const srcT = i / 30;
    const s = atSource(sess, srcT);
    const aIn = inside(s, s.scene.hips_A), bIn = inside(s, s.scene.hips_B);
    const cIn = srcT < EXCHANGE.releaseAt ? aIn : srcT > EXCHANGE.receiveAt ? bIn : (aIn || bIn);
    if (cIn) ctrl++;
    samples++;
    if (srcT >= EXCHANGE.releaseAt - 0.5 && srcT <= EXCHANGE.receiveAt + 0.5) { passN++; if (aIn && bIn) passBoth++; }
  }
  assert.equal(ctrl, samples, `the ball's controller must be framed at every source instant (${ctrl}/${samples})`);
  assert.ok(passBoth >= 40, `both actors must share the frame through the pass window (${passBoth}/${passN} >= 40)`);
});

test("projected viewport: a mis-tracked subject is flagged (negative control)", async () => {
  // The pre-fix failure class, planted deliberately: the subject track
  // sits 4 m away from the rendered ball's coordinates, so the camera
  // aims where the ball is not. (The shot is wide; the planted error
  // must be decisive for this framing.)
  const shifted = {
    ...exchangeProps,
    subject: { ...exchangeProps.subject, track: exchangeProps.subject.track.map((k) => ({ t: k.t, v: [k.v[0] + 4, k.v[1], k.v[2]] })) },
  };
  const r = await framingSweep(shifted);
  assert.ok(r.ballFull < r.frames / 2, `mis-tracked shot must lose the ball (fully framed ${r.ballFull}/${r.frames})`);
  assert.ok(r.ballCenterOut > r.frames / 4, `ball centre must leave the viewport on a substantial share (out ${r.ballCenterOut}/${r.frames})`);
});

// Frames for the review controls, sampled from the posed native scene
// on the source grid.
async function nativeFrames(props, outputDuration = 7.8) {
  const sess = await session(props, outputDuration);
  const frames = [];
  for (let i = 0; i <= 180; i++) {
    const srcT = i / 30;
    const s = atSource(sess, srcT);
    frames.push({
      t: srcT,
      joints: { toe_L_A: s.world.toe_L_A, toe_R_A: s.world.toe_R_A, toe_R_B: s.world.toe_R_B },
      ball: s.world.Ball, camera: s.camera,
      hips_A: s.world.hips_A, hips_B: s.world.hips_B,
    });
  }
  return frames;
}
const occludersOf = (frames) => (t) => {
  const f = frames.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
  // The occluder is the actor's rendered torso: a 0.34 x 0.58 x 0.20 box
  // centred 0.30 m above the hips — approximated by its half-diagonal
  // sphere (0.32 m) at that centre.
  const torso = (hips) => ({ center: [hips[0], hips[1] + 0.30, hips[2]], radius: 0.32 });
  return [torso(f.hips_A), torso(f.hips_B)];
};

test("healthy controls on native samples: no slide, no obscured ball", async () => {
  const frames = await nativeFrames(exchangeProps);
  const slide = detectFootSlide(frames, { joint: "toe_L_A", from: 0.8, to: 1.2 }, 0.01);
  assert.equal(slide.slide, false, `planted support toe must not slide (drift ${slide.maxDrift})`);
  const review = reviewShot({ frames, occluders: occludersOf(frames), ballRadius: EXCHANGE.ballRadius });
  assert.equal(review.ok, true, `healthy scene must review clean: ${JSON.stringify(review.problems.slice(0, 3))}`);
});

test("broken controls on native samples: slide and occlusion are flagged", async () => {
  // Planted-foot slide planted in the a-pass-broken clip.
  const brokenCuts = { ...exchangeProps, cuts: [{ clip: "a-pass-broken", clipIn: 0, from: 0, to: 3 }, { clip: "b-receive", clipIn: 0, from: 3, to: 6 }] };
  const frames = await nativeFrames(brokenCuts);
  const slide = detectFootSlide(frames, { joint: "toe_L_A", from: 0.8, to: 1.2 }, 0.01);
  assert.equal(slide.slide, true, `broken clip's slide must be flagged (drift ${slide.maxDrift.toFixed(3)} m)`);
  // Camera parked behind actor B, on the line from B's torso to the
  // ball at the flight apex: B's torso crosses the view mid-flight.
  const behindB = { ...exchangeProps, subject: { ...exchangeProps.subject, cameraOffset: [1.76, 1.27, 0.27] } };
  const frames2 = await nativeFrames(behindB);
  const review = reviewShot({ frames: frames2, occluders: occludersOf(frames2), ballRadius: EXCHANGE.ballRadius });
  assert.ok(review.problems.some((p) => p.kind === "ball-obscured"), `occluded ball must be flagged: ${JSON.stringify(review.problems.slice(0, 3))}`);
});
