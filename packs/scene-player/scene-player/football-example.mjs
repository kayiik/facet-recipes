// football-example — the football example layer for the scene player
// (facet-recipes#13, M4.1). The generic directing machinery (contact
// targets, subject tracking, object paths, occlusion, lens, time remap,
// cuts, coupled-motion bake, review checks) lives in player-core.mjs;
// the football domain rules — goal line, scoreboard, net — live here in
// the example, where they belong.
//
// The scene: two actors exchange a moving ball across a cut. Actor A
// carries the ball and passes at 2.0 s; the ball arcs across the cut at
// 3.0 s and is received by actor B at 3.6 s, who carries it on. A
// slow-motion segment (1.8–2.4 s at quarter speed) brackets the pass.
// Everything is sampled absolutely: sampleExchange(outT) is a pure
// function, so any seek order lands on the same pose.
import {
  bakeCoupledMotion, createTimeline, createTimeRemap, evaluateContactTargets,
  remapTime, sampleLens, sampleTrack, subjectTracks, timelineState,
} from "./player-core.mjs";

export const EXCHANGE = {
  fps: 60,
  duration: 6,          // source seconds
  releaseAt: 2.0,       // A passes
  receiveAt: 3.6,       // B takes the ball
  cutAt: 3.0,           // mid-flight
  arcHeight: 0.5,
  ballRadius: 0.11,
  slowmo: { from: 1.8, to: 2.4, rate: 0.25 },
};

// Actor foot tracks (source time). A runs in and stops after the pass;
// B waits for the pass, then runs with the ball.
const FOOT_A = [
  { t: 0, v: [-3.0, 0.10, 0] },
  { t: 2, v: [-0.7, 0.10, 0] },
  { t: 6, v: [-0.7, 0.10, 0] },
];
const FOOT_B = [
  { t: 0, v: [1.4, 0.10, 0.2] },
  { t: 3.6, v: [1.4, 0.10, 0.2] },
  { t: 6, v: [3.2, 0.10, 0.2] },
];
// A's support foot: planted flat between 0.8 s and 1.2 s (equal keys, so
// the healthy scene has exactly zero slide inside the plant window).
const SUPPORT_A = [
  { t: 0, v: [-2.60, 0, 0.35] },
  { t: 0.8, v: [-2.35, 0, 0.35] },
  { t: 1.2, v: [-2.35, 0, 0.35] },
  { t: 2, v: [-1.05, 0, 0.35] },
  { t: 6, v: [-1.05, 0, 0.35] },
];
const CARRY = [0.15, 0.01, 0]; // ball centre rides just ahead of the toe, at rest height

export function buildExchange() {
  const footA = (t) => sampleTrack(FOOT_A, t);
  const footB = (t) => sampleTrack(FOOT_B, t);
  const carrierA = (t) => { const p = footA(t); return [p[0] + CARRY[0], p[1] + CARRY[1], p[2] + CARRY[2]]; };
  const carrierB = (t) => { const p = footB(t); return [p[0] + CARRY[0], p[1] + CARRY[1], p[2] + CARRY[2]]; };
  // Coupled motion baked once: carried by A, arc across the cut, carried by B.
  const ballTrack = bakeCoupledMotion({
    fps: EXCHANGE.fps, duration: EXCHANGE.duration,
    carrier: carrierA, releaseAt: EXCHANGE.releaseAt,
    receiver: carrierB, receiveAt: EXCHANGE.receiveAt,
    arcHeight: EXCHANGE.arcHeight,
  });
  const timeline = createTimeline([
    { clip: "a-pass", from: 0, to: EXCHANGE.cutAt, clipIn: 0 },
    { clip: "b-receive", from: EXCHANGE.cutAt, to: EXCHANGE.duration, clipIn: 0 },
  ]);
  const remap = createTimeRemap([
    { from: 0, to: EXCHANGE.slowmo.from, rate: 1 },
    { from: EXCHANGE.slowmo.from, to: EXCHANGE.slowmo.to, rate: EXCHANGE.slowmo.rate },
    { from: EXCHANGE.slowmo.to, to: EXCHANGE.duration, rate: 1 },
  ], EXCHANGE.duration);
  const { cameraTrack, lookTrack } = subjectTracks(ballTrack.keys, {
    cameraOffset: [2.2, 1.5, 3.2], lookOffset: [0, 0.05, 0],
  });
  const lensKeys = [{ t: 0, v: 28 }, { t: EXCHANGE.duration, v: 50 }];
  return {
    ballTrack, timeline, remap, cameraTrack, lookTrack, lensKeys,
    footA, footB, carrierA, carrierB,
    supportA: (t) => sampleTrack(SUPPORT_A, t),
    plant: { joint: "foot_l", from: 0.8, to: 1.2 },
    contactTargets: [
      { joint: "a:foot_r", object: "ball", at: EXCHANGE.releaseAt, tolerance: 0.2 },
      { joint: "b:foot_r", object: "ball", at: EXCHANGE.receiveAt, tolerance: 0.2 },
    ],
  };
}

// Who has the ball at a source time: A, nobody (flight), or B.
export function controllerAt(t) {
  return t < EXCHANGE.releaseAt ? "A" : t <= EXCHANGE.receiveAt ? "flight" : "B";
}

// The one absolute sampler for the whole directed scene: output time in,
// complete pose state out. No state is kept between calls.
export function sampleExchange(scene, outT) {
  const t = remapTime(scene.remap, outT);
  const st = timelineState(scene.timeline, t);
  const lens = sampleLens(scene.lensKeys, t);
  return {
    outT, t,
    ball: sampleTrack(scene.ballTrack.keys, t),
    footA: scene.footA(t), footB: scene.footB(t), supportA: scene.supportA(t),
    controller: controllerAt(t),
    shot: st.index, clip: st.clip, clipTime: st.clipTime,
    camera: sampleTrack(scene.cameraTrack, t),
    lookAt: sampleTrack(scene.lookTrack, t),
    focal: lens.focal, fov: lens.fov,
  };
}

// Contact targets evaluated against the scene's own positions.
export function exchangeContactReport(scene) {
  const positionAt = (name, t) => {
    if (name === "ball") return sampleTrack(scene.ballTrack.keys, t);
    if (name === "a:foot_r") return scene.footA(t);
    if (name === "b:foot_r") return scene.footB(t);
    throw new Error(`exchange: unknown position ${name}`);
  };
  return evaluateContactTargets(scene.contactTargets, positionAt);
}

// --- Football domain rules (example layer only) -------------------------

// Goal mouth on the plane x = line, centred z = 0, under the bar.
export const GOAL = { line: 4.2, halfWidth: 0.8, barHeight: 2.44, netDepth: 0.6 };
export function isGoal(pos, goal = GOAL) {
  return pos[0] >= goal.line && Math.abs(pos[2]) <= goal.halfWidth && pos[1] <= goal.barHeight;
}
// The net stops a scored ball: past the line inside the mouth, the ball
// can travel at most netDepth before the net holds it.
export function netClamp(pos, goal = GOAL) {
  if (isGoal(pos, goal) && pos[0] > goal.line + goal.netDepth) {
    return [goal.line + goal.netDepth, pos[1], pos[2]];
  }
  return [...pos];
}
export function createScoreboard() { return { home: 0, away: 0 }; }
export function recordGoal(scoreboard, side) {
  if (side !== "home" && side !== "away") throw new Error(`scoreboard: unknown side ${side}`);
  scoreboard[side] += 1;
  return scoreboard;
}
