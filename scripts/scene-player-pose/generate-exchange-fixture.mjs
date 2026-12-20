// Deterministic generator for the football exchange fixture
// (facet-recipes#13 correction): a synthetic, license-clear two-actor +
// ball GLB whose clips reproduce the analytic exchange tracks from
// football-example.mjs (buildExchange) on the native player.
//
// The actors are simple jointed mannequins (hips, thighs, shins, feet,
// toes — no skins, no external assets, nothing copied from anywhere).
// Joint keys are baked at 30 Hz from the analytic toe tracks through a
// two-bone IK solve in the generator, so the mixer's own forward
// kinematics land the toes back on those tracks. Three clips:
//   a-pass         actor A carries and passes, actor B waits (src 0..3)
//   b-receive      actor B receives and carries on, A settled (src 3..6)
//   a-pass-broken  a-pass with a planted-foot slide inside the plant
//                  window — the negative control for the native checks
// Clip time maps 1:1 onto its source window (a-pass covers source 0..3,
// b-receive covers source 3..6 with clipIn 0). Each clip runs 0.05 s
// past its window with the end pose held, so sampling the pose at the
// exact window end never wraps the clip clock.
//
// Output is byte-for-byte reproducible: analytic inputs only, no clock,
// no randomness. Regenerate with:
//   node scripts/scene-player-pose/generate-exchange-fixture.mjs
// The native acceptance check rebuilds the buffer in memory and
// compares its SHA-256 with the committed fixture.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildExchange } from "../../packs/scene-player/scene-player/football-example.mjs";
import { sampleTrack } from "../../packs/scene-player/scene-player/player-core.mjs";

const KEY_DT = 1 / 30;
const CLIP_SPAN = 3;
const CLIP_TAIL = 0.05;
const CLIP_DURATION = CLIP_SPAN + CLIP_TAIL;
const THIGH = 0.47, SHIN = 0.47;
const TOE_FORWARD = 0.17, TOE_DROP = 0.06;

const scene = buildExchange();
// Actor B's support foot: mirrors A's stance offset from its ball foot.
const supportB = (t) => sampleTrack([
  { t: 0, v: [1.15, 0, 0.55] },
  { t: 3.6, v: [1.15, 0, 0.55] },
  { t: 6, v: [2.95, 0, 0.55] },
], t);
// The broken control: inside the plant window (0.8..1.2) the support
// toe slides 0.06 m instead of staying planted.
const supportBroken = (t) => sampleTrack([
  { t: 0, v: [-2.60, 0, 0.35] },
  { t: 0.8, v: [-2.35, 0, 0.35] },
  { t: 1.2, v: [-2.29, 0, 0.35] },
  { t: 2, v: [-1.05, 0, 0.35] },
  { t: 6, v: [-1.05, 0, 0.35] },
], t);

const hipsOf = (footR, footL) => [(footR[0] + footL[0]) / 2 + 0.05, 0.90, footR[2] + 0.12];

// Hips placement: the hip joint (hips.y - 0.05) must stay within leg
// reach of BOTH ankle targets, or the IK clamps and the toe leaves its
// track — a planted foot would drift. Place the joint x at the middle
// of the intersection of the two feasible intervals (each ankle's
// reach circle at the joint's height); fall back to the ankle midpoint
// if the intervals ever separate.
function hipsFor(footR, footL) {
  const jointY = 0.90 - 0.05;
  const reach = THIGH + SHIN - 0.001;
  const interval = (toe) => {
    const ax = toe[0] - TOE_FORWARD, ay = toe[1] + TOE_DROP;
    const hw = Math.sqrt(Math.max(reach * reach - (jointY - ay) * (jointY - ay), 0));
    return [ax - hw, ax + hw];
  };
  const [rLo, rHi] = interval(footR);
  const [lLo, lHi] = interval(footL);
  const lo = Math.max(rLo, lLo), hi = Math.min(rHi, lHi);
  const midAnkle = (footR[0] - TOE_FORWARD + footL[0] - TOE_FORWARD) / 2;
  const jx = lo <= hi ? (lo + hi) / 2 : midAnkle;
  return [jx, 0.90, footR[2] + 0.12];
}

// Two-bone IK in the x-y plane (rotations about z), knee forward. The
// foot counter-rotates so it stays flat: toe = ankle + (0.17, -0.06).
function solveLeg(hips, sideSign, toe) {
  const joint = [hips[0], hips[1] - 0.05, hips[2] + sideSign * 0.12];
  const ankle = [toe[0] - TOE_FORWARD, toe[1] + TOE_DROP, joint[2]];
  const dx = ankle[0] - joint[0], dy = ankle[1] - joint[1];
  const L = Math.min(Math.hypot(dx, dy), THIGH + SHIN - 0.001);
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L)));
  const A = Math.acos(cosA);
  // Two elbow solutions; keep the one whose knee sits further forward.
  const cand = [base + A, base - A].map((ang) => {
    const knee = [joint[0] + THIGH * Math.cos(ang), joint[1] + THIGH * Math.sin(ang)];
    const shinAng = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
    return { ang, shinAng, kneeX: knee[0] };
  }).sort((a, b) => b.kneeX - a.kneeX)[0];
  // A direction (sinθ, -cosθ) is rotation.z = θ, so θ = atan2(dirX, -dirY)
  // with dir = (cos ang, sin ang) for a vector measured from +x.
  const theta = (ang) => Math.atan2(Math.cos(ang), -Math.sin(ang));
  const t1 = theta(cand.ang);
  const t12 = theta(cand.shinAng);
  return { thigh: t1, shin: t12 - t1, foot: -t12 };
}

function actorPoseAt(actor, srcT, broken = false) {
  const footR = actor === "A" ? scene.footA(srcT) : scene.footB(srcT);
  const footL = actor === "A" ? (broken ? supportBroken(srcT) : scene.supportA(srcT)) : supportB(srcT);
  const hips = hipsFor(footR, footL);
  return {
    hips,
    R: solveLeg(hips, -1, footR),
    L: solveLeg(hips, +1, footL),
  };
}

const quatZ = (th) => [0, 0, Math.sin(th / 2), Math.cos(th / 2)];

// --- GLB assembly ----------------------------------------------------------
function boxGeometry(sx, sy, sz, cx, cy, cz) {
  const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
  const faces = [
    // [normal, four corners] per face, CCW seen from outside
    [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
    [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]],
    [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]],
    [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
    [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]],
    [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
  ];
  const positions = [], normals = [], indices = [];
  for (const [n, corners] of faces) {
    const base = positions.length / 3;
    for (const c of corners) { positions.push(...c); normals.push(...n); }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { positions, normals, indices };
}

export function buildExchangeFixture() {
  const chunks = [];       // {bytes, type} in accessor order
  const bufferViews = [];
  const accessors = [];
  let binLength = 0;
  function addData(array, componentType, type, arrayType) {
    const data = new arrayType(array);
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const pad = (4 - (binLength % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); binLength += pad; }
    const viewIndex = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: binLength, byteLength: bytes.byteLength });
    chunks.push(bytes); binLength += bytes.byteLength;
    const count = data.length / (type === "SCALAR" ? 1 : type === "VEC2" ? 2 : type === "VEC3" ? 3 : 4);
    const acc = { bufferView: viewIndex, componentType, count, type };
    // min/max (required for POSITION by strict loaders; harmless elsewhere)
    const comps = type === "SCALAR" ? 1 : type === "VEC3" ? 3 : 4;
    if (type !== "SCALAR" || true) {
      const min = [], max = [];
      for (let c = 0; c < comps; c++) {
        let lo = Infinity, hi = -Infinity;
        for (let i = c; i < data.length; i += comps) { lo = Math.min(lo, data[i]); hi = Math.max(hi, data[i]); }
        min.push(lo); max.push(hi);
      }
      acc.min = min; acc.max = max;
    }
    accessors.push(acc);
    return accessors.length - 1;
  }
  const addFloats = (arr, type) => addData(arr, 5126, type, Float32Array);

  // Geometries
  const geometries = {
    torso: boxGeometry(0.34, 0.58, 0.20, 0, 0.30, 0),
    head: boxGeometry(0.22, 0.24, 0.22, 0, 0, 0),
    thigh: boxGeometry(0.13, THIGH, 0.13, 0, -THIGH / 2, 0),
    shin: boxGeometry(0.11, SHIN, 0.11, 0, -SHIN / 2, 0),
    foot: boxGeometry(0.26, 0.07, 0.10, 0.06, -0.035, 0),
    ball: boxGeometry(0.2, 0.2, 0.2, 0, 0, 0),
    marker: boxGeometry(0.06, 0.06, 0.06, 0, 0.03, 0),
  };
  const meshes = [];
  const meshIndex = {};
  for (const [name, g] of Object.entries(geometries)) {
    const pos = addFloats(g.positions, "VEC3");
    const nor = addFloats(g.normals, "VEC3");
    const idx = addData(g.indices, 5123, "SCALAR", Uint16Array);
    meshIndex[name] = meshes.length;
    meshes.push({ primitives: [{ attributes: { POSITION: pos, NORMAL: nor }, indices: idx, material: name === "ball" ? 1 : 0 }] });
  }

  // Nodes. Actor subtree: hips (torso mesh) -> head, thigh_R/L -> shin -> foot -> toe.
  const nodes = [];
  function actorNodes(tag, rest) {
    const toeR = nodes.length; nodes.push({ name: `toe_R_${tag}` });
    const toeL = nodes.length; nodes.push({ name: `toe_L_${tag}` });
    const footR = nodes.length; nodes.push({ name: `foot_R_${tag}`, mesh: meshIndex.foot, translation: [0, -SHIN, 0], rotation: quatZ(rest.R.foot), children: [toeR] });
    const footL = nodes.length; nodes.push({ name: `foot_L_${tag}`, mesh: meshIndex.foot, translation: [0, -SHIN, 0], rotation: quatZ(rest.L.foot), children: [toeL] });
    // toe nodes sit at the toe tip relative to the (flat) foot
    nodes[toeR].translation = [TOE_FORWARD, -TOE_DROP, 0];
    nodes[toeL].translation = [TOE_FORWARD, -TOE_DROP, 0];
    const shinR = nodes.length; nodes.push({ name: `shin_R_${tag}`, mesh: meshIndex.shin, translation: [0, -THIGH, 0], rotation: quatZ(rest.R.shin), children: [footR] });
    const shinL = nodes.length; nodes.push({ name: `shin_L_${tag}`, mesh: meshIndex.shin, translation: [0, -THIGH, 0], rotation: quatZ(rest.L.shin), children: [footL] });
    const thighR = nodes.length; nodes.push({ name: `thigh_R_${tag}`, mesh: meshIndex.thigh, translation: [0, -0.05, -0.12], rotation: quatZ(rest.R.thigh), children: [shinR] });
    const thighL = nodes.length; nodes.push({ name: `thigh_L_${tag}`, mesh: meshIndex.thigh, translation: [0, -0.05, 0.12], rotation: quatZ(rest.L.thigh), children: [shinL] });
    const head = nodes.length; nodes.push({ name: `head_${tag}`, mesh: meshIndex.head, translation: [0, 0.74, 0] });
    const hips = nodes.length; nodes.push({ name: `hips_${tag}`, mesh: meshIndex.torso, translation: rest.hips, children: [head, thighR, thighL] });
    return { hips, thighR, thighL, shinR, shinL, footR, footL };
  }
  const restA = actorPoseAt("A", 0);
  const restB = actorPoseAt("B", 0);
  const A = actorNodes("A", restA);
  const B = actorNodes("B", restB);
  const ballRest = scene.ballTrack.keys[0].v;
  const ball = nodes.length; nodes.push({ name: "Ball", mesh: meshIndex.ball, translation: [...ballRest] });
  const origin = nodes.length; nodes.push({ name: "origin", mesh: meshIndex.marker });

  // Animation clips. Keys on the shared grid; pose sampled at the
  // window's source time, held past the span by the tail key.
  const times = [];
  for (let i = 0; i * KEY_DT <= CLIP_SPAN + 1e-9; i++) times.push(i * KEY_DT);
  times.push(CLIP_DURATION);
  function clipChannels(name, windowOf, broken) {
    const timeAcc = addFloats(times, "SCALAR");
    const channels = [], samplers = [];
    function addChannel(node, prop, values, type) {
      const out = addFloats(values, type);
      samplers.push({ input: timeAcc, output: out, interpolation: "LINEAR" });
      channels.push({ sampler: samplers.length - 1, target: { node, path: prop } });
    }
    for (const [tag, idx] of [["A", A], ["B", B]]) {
      const poses = times.map((ct) => actorPoseAt(tag, windowOf(Math.min(ct, CLIP_SPAN)), broken && tag === "A"));
      addChannel(idx.hips, "translation", poses.flatMap((p) => p.hips), "VEC3");
      for (const side of ["R", "L"]) {
        addChannel(idx[`thigh${side}`], "rotation", poses.flatMap((p) => quatZ(p[side].thigh)), "VEC4");
        addChannel(idx[`shin${side}`], "rotation", poses.flatMap((p) => quatZ(p[side].shin)), "VEC4");
        addChannel(idx[`foot${side}`], "rotation", poses.flatMap((p) => quatZ(p[side].foot)), "VEC4");
      }
    }
    return { name, channels, samplers };
  }
  const animations = [
    clipChannels("a-pass", (ct) => ct, false),
    clipChannels("b-receive", (ct) => CLIP_SPAN + ct, false),
    clipChannels("a-pass-broken", (ct) => ct, true),
  ];

  const gltf = {
    asset: { version: "2.0", generator: "facet-recipes exchange fixture generator — synthetic, MIT" },
    scene: 0,
    scenes: [{ nodes: [A.hips, B.hips, ball, origin] }],
    nodes,
    meshes,
    materials: [
      { name: "actor", pbrMetallicRoughness: { baseColorFactor: [0.75, 0.78, 0.8, 1], metallicFactor: 0, roughnessFactor: 0.9 } },
      { name: "ball", pbrMetallicRoughness: { baseColorFactor: [0.9, 0.3, 0.2, 1], metallicFactor: 0, roughnessFactor: 0.7 } },
    ],
    animations,
    buffers: [{ byteLength: binLength }],
    bufferViews,
    accessors,
  };
  const json = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (json.length % 4)) % 4;
  const total = 12 + 8 + json.length + jsonPad + 8 + binLength;
  const out = Buffer.alloc(total);
  let o = 0;
  out.writeUInt32LE(0x46546c67, o); o += 4; // glTF
  out.writeUInt32LE(2, o); o += 4;
  out.writeUInt32LE(total, o); o += 4;
  out.writeUInt32LE(json.length + jsonPad, o); o += 4;
  out.writeUInt32LE(0x4e4f534a, o); o += 4; // JSON
  json.copy(out, o); o += json.length;
  for (let i = 0; i < jsonPad; i++) out[o++] = 0x20;
  out.writeUInt32LE(binLength, o); o += 4;
  out.writeUInt32LE(0x004e4942, o); o += 4; // BIN
  for (const c of chunks) { c.copy(out, o); o += c.length; }
  return out;
}

export function fixtureSha256() {
  return createHash("sha256").update(buildExchangeFixture()).digest("hex");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const outPath = process.argv[2] || path.join(
    path.dirname(fileURLToPath(import.meta.url)), "..", "..",
    "packs", "scene-player", "scene-player", "assets", "two-actor-match.glb");
  const buf = buildExchangeFixture();
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, buf);
  console.log(`wrote ${outPath} (${buf.length} bytes) sha256 ${createHash("sha256").update(buf).digest("hex")}`);
}
