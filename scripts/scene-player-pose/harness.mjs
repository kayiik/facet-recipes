// Pose regression harness for facet#127 (no video encoding).
// Stages a *copy* of the scene-player recipe source (the copy differs from
// the shipped source only by the appended __sample export used to read the
// pose back), stubs the WebGL context + 2d drawing, serves the GLB from
// disk via a fetch stub, then samples toe_R / thigh_R per frame through
// the recipe's real init() + renderFrame().
import { cpSync, copyFileSync, mkdirSync, readFileSync, appendFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const SRC = process.argv[2];           // recipe source dir (scene-player)
const GLB = process.argv[3];           // model file
const PROPS = JSON.parse(process.argv[4] || "{}");
const FRAMES = Number(process.argv[5] || 60);
const FPS = 60;

const stage = path.join("/tmp", "pose-stage-" + Math.random().toString(36).slice(2));
mkdirSync(path.join(stage, "assets"), { recursive: true });
for (const f of ["recipe.mjs", "player-core.mjs", "three.module.min.js", "three.core.min.js", "GLTFLoader.js", "BufferGeometryUtils.js"]) {
  copyFileSync(path.join(SRC, f), path.join(stage, f));
}
copyFileSync(GLB, path.join(stage, "assets", "model.glb"));
appendFileSync(path.join(stage, "recipe.mjs"), `
export function __sample() {
  if (!modelRoot) return null;
  modelRoot.updateMatrixWorld(true);
  let toe = null, thigh = null;
  modelRoot.traverse((n) => { if (n.name === "toe_R") toe = n; if (n.name === "thigh_R") thigh = n; });
  const tp = toe ? toe.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  const tq = thigh ? thigh.quaternion : new THREE.Quaternion(); // local (joint) rotation
  const e = new THREE.Euler().setFromQuaternion(tq, "XYZ");
  // Moving-ball overlay check: if the model has a rigid mesh named
  // "ball", report its world position and its wireframe overlay's. The
  // overlay must track the solid exactly, frame by frame.
  let ball = null, wire = null;
  modelRoot.traverse((n) => {
    if (n.name === "ball" && n.isMesh && !n.material.wireframe) ball = n;
    if (n.isMesh && n.material && n.material.wireframe) wire = wire || n;
  });
  const out = { toe: [tp.x, tp.y, tp.z], scale: modelRoot.scale.x, thighDeg: [e.x * 180 / Math.PI, e.y * 180 / Math.PI, e.z * 180 / Math.PI] };
  if (ball) {
    const bp = ball.getWorldPosition(new THREE.Vector3());
    out.ball = [bp.x, bp.y, bp.z];
    if (wire) { const wp = wire.getWorldPosition(new THREE.Vector3()); out.wire = [wp.x, wp.y, wp.z]; }
  }
  return out;
}
`);

// --- fetch stub: serve file:// from disk ---------------------------------
globalThis.fetch = async (url) => {
  const p = fileURLToPath(String(url && url.url ? url.url : url));
  const bytes = readFileSync(p);
  return new Response(bytes, { status: 200, headers: { "Content-Length": String(bytes.byteLength) } });
};

globalThis.ProgressEvent = class ProgressEvent { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } };

// --- WebGL stub ------------------------------------------------------------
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

const recipe = await import(path.join(stage, "recipe.mjs"));
const props = { model: "assets/model.glb", ...PROPS };
await recipe.init(ctx2d, { width: 270, height: 480, document: fakeDocument, seed: "pose-test", props });

// Direct seeks, in order, then a repeat of the whole pass: all three must agree.
async function pass() {
  const out = [];
  for (let f = 0; f < FRAMES; f++) {
    recipe.renderFrame(ctx2d, { width: 270, height: 480, t: f / FPS, duration: 2, props });
    out.push(recipe.__sample());
  }
  return out;
}
const a = await pass();
const b = await pass();
let seekAgree = 0;
for (let f = 0; f < FRAMES; f++) {
  const d = Math.hypot(a[f].toe[0] - b[f].toe[0], a[f].toe[1] - b[f].toe[1], a[f].toe[2] - b[f].toe[2]);
  if (d < 1e-9) seekAgree++;
}
// Fresh pass, re-initialised, that starts at frame 24 (the slice entry
// point) and then visits the remaining frames out of order. Poses are
// compared by frame number against the sequential pass: a pose must be a
// pure function of t, however the render was entered or sliced.
await recipe.init(ctx2d, { width: 270, height: 480, document: fakeDocument, seed: "pose-test", props });
const order = [24];
for (let f = FRAMES - 1; f >= 0; f--) if (f !== 24) order.push(f);
for (let f = 0; f < FRAMES; f += 7) if (f !== 24 && !order.includes(f)) order.push(f);
const ooo = new Array(FRAMES);
for (const f of order) {
  recipe.renderFrame(ctx2d, { width: 270, height: 480, t: f / FPS, duration: 2, props });
  ooo[f] = recipe.__sample();
}
let oooAgree = 0;
for (let f = 0; f < FRAMES; f++) {
  const d = Math.hypot(a[f].toe[0] - ooo[f].toe[0], a[f].toe[1] - ooo[f].toe[1], a[f].toe[2] - ooo[f].toe[2]);
  if (d < 1e-9) oooAgree++;
}
// Undo the player's display scale: positions are holder-scaled, so divide
// the (already scale-carrying) coordinates by the holder scale to get metres.
const metres = a.map((s) => ({ toe: s.toe.map((v) => v / s.scale), thighDeg: s.thighDeg, scale: s.scale, ...(s.ball ? { ball: s.ball, wire: s.wire } : {}) }));
console.log(JSON.stringify({ scale: a[0].scale, seekAgree, oooAgree, frames: metres }));
rmSync(stage, { recursive: true, force: true });
