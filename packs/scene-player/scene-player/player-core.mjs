// Pure, testable core: seeded RNG, absolute-time sampling, camera tracks,
// and the offline model-path rule. No DOM, no Three.js, no network here.
export function seededRandom(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export function sampleTrack(keys, t) { // keys sorted [{t, v:[x,y,z]}]
  if (!keys.length) throw new Error("camera track: no keys");
  if (t <= keys[0].t) return [...keys[0].v];
  const last = keys[keys.length - 1];
  if (t >= last.t) return [...last.v];
  const i = keys.findIndex((k) => k.t >= t);
  const a = keys[i - 1], b = keys[i];
  const u = clamp01((t - a.t) / ((b.t - a.t) || 1));
  const s = u * u * (3 - 2 * u); // smoothstep: seek-stable, no accumulation
  return a.v.map((v, j) => v + (b.v[j] - v) * s);
}
export function frameState({ t = 0, duration = 8, seed = 1, cameraTrack, lookTrack } = {}) {
  if (!(duration > 0)) throw new Error("duration must be > 0");
  const time = Math.min(Math.max(t, 0), duration);
  return {
    t: time,
    progress: time / duration,
    seed,
    camera: sampleTrack(cameraTrack ?? [{ t: 0, v: [3.2, 1.8, 4.6] }, { t: duration, v: [-3.2, 2.4, 4.6] }], time),
    lookAt: sampleTrack(lookTrack ?? [{ t: 0, v: [0, 1, 0] }, { t: duration, v: [0, 1.1, 0] }], time),
  };
}
// The model is staged under the installed recipe directory and named by a
// plain relative .glb path. Anything that could reach outside it — a URL,
// an absolute path, a drive letter, backslashes, or a .. segment — is
// refused, and a missing model fails in init(), before any frame encodes.
export function requireModel(props = {}) {
  const m = props.model ?? props.modelPath;
  if (!m || typeof m !== "string") {
    throw new Error("scene-player: missing model — failing before encoding");
  }
  if (/^(https?:)?\/\//i.test(m) || /^[a-z][a-z0-9+.-]*:/i.test(m)) {
    throw new Error("scene-player: remote model refused (offline only)");
  }
  // Percent-encoding is refused outright: URL parsers treat %2e%2e as a
  // dot segment, so an encoded path could escape while looking plain.
  if (m.startsWith("/") || m.includes("\\") || m.includes("%") || m.includes("?") || m.includes("#") ||
      m.split("/").some((seg) => seg === ".." || seg === "." || seg === "")) {
    throw new Error("scene-player: model must be a relative path inside the installed recipe directory");
  }
  if (!/\.glb$/i.test(m)) {
    throw new Error("scene-player: model must be a .glb file");
  }
  return m;
}
// Clip selection (facet#127): a GLB may carry alternative takes — e.g. a
// run, a plant and a kick as separate clips that all drive the same bones.
// Playing every clip at once blends those takes into a pose that is none
// of them, so the intended clip must be declared, not guessed.
//   props.clip  — play exactly this one named clip.
//   props.clips — play exactly this named set (intentional layering only).
//   neither     — a single-clip GLB plays that clip; a multi-clip GLB
//                 fails in init(), before any frame is encoded.
// A named clip that does not exist also fails in init(). The returned
// clock duration is the longest *selected* clip, never an unselected one,
// so a direct seek lands on the selected take's pose at that time.
export function selectClips(clips = [], props = {}) {
  const names = clips.map((c) => c && c.name);
  const wanted = props.clip !== undefined ? [props.clip]
    : Array.isArray(props.clips) ? props.clips
    : null;
  if (wanted) {
    if (!wanted.length || wanted.some((w) => typeof w !== "string" || !w)) {
      throw new Error("scene-player: clip/clips must name at least one clip");
    }
    for (const w of wanted) {
      if (!names.includes(w)) {
        throw new Error(`scene-player: clip ${JSON.stringify(w)} not in model (clips: ${names.map((n) => JSON.stringify(n)).join(", ") || "none"}) — failing before encoding`);
      }
    }
    return clips.filter((c) => wanted.includes(c.name));
  }
  if (clips.length > 1) {
    throw new Error(`scene-player: model has ${clips.length} clips (${names.map((n) => JSON.stringify(n)).join(", ")}) — declare the intended one with the clip prop (or an intentional set with clips) instead of playing all takes at once — failing before encoding`);
  }
  return [...clips];
}

// Scene scale (facet#127): "normalize" (the historical default) rescales
// the model so its largest dimension is 2 units, which destroys the
// asset's own units and makes world-space contact/drift measurements
// meaningless. "preserve" keeps 1 unit = 1 asset unit (metres for the
// #127 fixture), so poses measured in the render are poses in the asset.
export function modelScale(size = {}, props = {}) {
  const mode = props.scale ?? "normalize";
  if (mode !== "normalize" && mode !== "preserve") {
    throw new Error(`scene-player: unknown scale ${JSON.stringify(mode)} (normalize | preserve)`);
  }
  if (mode === "preserve") return 1;
  const max = Math.max(size.x || 0, size.y || 0, size.z || 0, 1e-6);
  return 2 / max;
}

export function animationTime(t, clipDuration) {
  // Absolute-time sampling: the pose at t never depends on frames before
  // it. Clips shorter than the render loop deterministically.
  if (!(clipDuration > 0)) return 0;
  const m = t % clipDuration;
  return m < 0 ? m + clipDuration : m;
}

// A GLB must be self-contained: the only URL the loader may fetch is the
// staged model itself (plus data:/blob: URLs the loader mints internally
// for embedded buffers/images). External buffers/images referenced inside
// the GLB — relative escapes or remote URLs — are refused, so "offline,
// installed code only" does not rest on harness confinement alone.
export function requireResourceURL(url, modelURL) {
  if (url === modelURL || url.startsWith("data:") || url.startsWith("blob:")) return url;
  throw new Error(`scene-player: external GLB resource refused (offline only): ${url}`);
}

// ---------------------------------------------------------------------------
// Director layer (facet-recipes#13, M4.1): contact targets, subject
// tracking, object paths, occlusion checks, lens controls, time remapping
// and cut continuity. Everything here is a pure absolute-time function of
// its inputs — no accumulation, no hidden state — so a shuffled seek lands
// on exactly the sequential pose, and coupled motion is baked once into a
// plain key track that playback only ever samples.
// ---------------------------------------------------------------------------

const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vLen = (a) => Math.hypot(a[0], a[1], a[2]);
export function distance(a, b) { return vLen(vSub(a, b)); }

// Scalar keys with the same smoothstep shape as sampleTrack, for lens
// focal lengths and other one-dimensional controls.
export function sampleScalarTrack(keys, t) {
  if (!keys.length) throw new Error("scalar track: no keys");
  if (t <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.v;
  const i = keys.findIndex((k) => k.t >= t);
  const a = keys[i - 1], b = keys[i];
  const u = clamp01((t - a.t) / ((b.t - a.t) || 1));
  const s = u * u * (3 - 2 * u);
  return a.v + (b.v - a.v) * s;
}

// Time remapping: the output timeline plays the source timeline through
// contiguous rate segments (rate 0.25 = quarter-speed slow motion). The
// segment map is integrated once at creation; remapTime is then a pure
// lookup. Because adjacent segments share their boundary source time by
// construction, a slow-motion segment preserves positions at both of its
// boundaries exactly — the pose at the boundary is the source pose there,
// approached from either side.
export function createTimeRemap(segments = [], duration) {
  if (!(duration > 0)) throw new Error("time remap: duration must be > 0");
  const segs = segments.length ? segments : [{ from: 0, to: duration, rate: 1 }];
  let out = 0;
  const built = segs.map((s, i) => {
    if (!(s.rate > 0)) throw new Error(`time remap: segment ${i} rate must be > 0`);
    if (!(s.to > s.from)) throw new Error(`time remap: segment ${i} must end after it starts`);
    if (i === 0 && s.from !== 0) throw new Error("time remap: first segment must start at 0");
    if (i > 0 && s.from !== segs[i - 1].to) throw new Error(`time remap: segment ${i} must start where segment ${i - 1} ends`);
    const seg = { from: s.from, to: s.to, rate: s.rate, outFrom: out, outTo: out + (s.to - s.from) / s.rate };
    out = seg.outTo;
    return seg;
  });
  if (built[built.length - 1].to !== duration) throw new Error("time remap: segments must cover the full duration");
  return { duration, outputDuration: out, segments: built };
}
export function remapTime(remap, outT) {
  const t = Math.min(Math.max(outT, 0), remap.outputDuration);
  const seg = remap.segments.find((s) => t <= s.outTo) ?? remap.segments[remap.segments.length - 1];
  return seg.from + (t - seg.outFrom) * seg.rate;
}
export function remapSourceTime(remap, sourceT) {
  const t = Math.min(Math.max(sourceT, 0), remap.duration);
  const seg = remap.segments.find((s) => t <= s.to) ?? remap.segments[remap.segments.length - 1];
  return seg.outFrom + (t - seg.from) / seg.rate;
}

// Cut timelines: contiguous shots partition the source timeline. Each shot
// names the clip that plays over its source range and where inside that
// clip the range starts (clipIn defaults to from). timelineState resolves
// a source time to its shot and clip-local time — a pure lookup, so the
// pose at a cut is defined from both sides and a seek across the cut is
// identical to playing through it.
export function createTimeline(shots = []) {
  if (!shots.length) throw new Error("timeline: at least one shot is required");
  const built = shots.map((s, i) => {
    if (!s.clip || typeof s.clip !== "string") throw new Error(`timeline: shot ${i} must name a clip`);
    if (!(s.to > s.from)) throw new Error(`timeline: shot ${i} must end after it starts`);
    if (i === 0 && s.from !== 0) throw new Error("timeline: first shot must start at 0");
    if (i > 0 && s.from !== shots[i - 1].to) throw new Error(`timeline: shot ${i} must start where shot ${i - 1} ends`);
    return { clip: s.clip, from: s.from, to: s.to, clipIn: s.clipIn ?? s.from, cameraTrack: s.cameraTrack, lookTrack: s.lookTrack };
  });
  return { duration: built[built.length - 1].to, shots: built };
}
export function timelineState(timeline, sourceT) {
  const t = Math.min(Math.max(sourceT, 0), timeline.duration);
  const index = timeline.shots.findIndex((s) => t < s.to);
  const i = index === -1 ? timeline.shots.length - 1 : index;
  const shot = timeline.shots[i];
  return { index: i, shot, clip: shot.clip, clipTime: shot.clipIn + (t - shot.from), sourceTime: t };
}
// The position gap at every cut, given a per-shot position sampler
// (shotIndex, sourceTime) -> [x,y,z]. A continuous exchange has ~0 gaps;
// a broken one is reported, not hidden.
export function cutGaps(timeline, sampleShot) {
  const gaps = [];
  for (let i = 0; i + 1 < timeline.shots.length; i++) {
    const at = timeline.shots[i].to;
    gaps.push({ at, gap: distance(sampleShot(i, at), sampleShot(i + 1, at)) });
  }
  return gaps;
}

// Coupled motion, baked once: an object (the ball) is carried by a joint
// until releaseAt, flies an arc to the receiving joint, and is carried by
// that joint from receiveAt. The coupling is resolved a single time into
// a plain key track on the frame grid, with exact stitch keys at the
// release and receive instants whose positions are the carriers' own
// positions there — so the flight starts and ends exactly on the actors,
// and playback afterwards is ordinary absolute sampling of the bake.
// carrier / receiver: (t) -> [x,y,z] position functions (e.g. sampled
// joint tracks). arcHeight: apex height of the flight arc above the
// straight line between the stitch points (0 = straight).
export function bakeCoupledMotion({ fps, duration, carrier, releaseAt, receiver, receiveAt, arcHeight = 0 }) {
  if (!(fps > 0) || !(duration > 0)) throw new Error("coupled bake: fps and duration must be > 0");
  if (!(releaseAt >= 0 && receiveAt > releaseAt && receiveAt <= duration)) {
    throw new Error("coupled bake: need 0 <= releaseAt < receiveAt <= duration");
  }
  if (typeof carrier !== "function" || typeof receiver !== "function") {
    throw new Error("coupled bake: carrier and receiver must be position functions");
  }
  const p0 = carrier(releaseAt);
  const p1 = receiver(receiveAt);
  const flight = (t) => {
    const u = (t - releaseAt) / (receiveAt - releaseAt);
    return [
      p0[0] + (p1[0] - p0[0]) * u,
      p0[1] + (p1[1] - p0[1]) * u + 4 * arcHeight * u * (1 - u),
      p0[2] + (p1[2] - p0[2]) * u,
    ];
  };
  const posAt = (t) => (t < releaseAt ? carrier(t) : t > receiveAt ? receiver(t) : flight(t));
  const times = new Set();
  const steps = Math.round(duration * fps);
  for (let i = 0; i <= steps; i++) times.add(i / fps);
  times.add(releaseAt); times.add(receiveAt);
  const keys = [...times].sort((a, b) => a - b).map((t) => ({ t, v: posAt(t) }));
  return { keys, releaseAt, receiveAt };
}

// Contact targets: declared (joint, object, at, tolerance) expectations,
// evaluated against a position resolver (name, t) -> [x,y,z]. A target
// hits when the joint is within tolerance of the object at that instant.
export function evaluateContactTargets(targets = [], positionAt) {
  if (typeof positionAt !== "function") throw new Error("contact targets: positionAt resolver is required");
  return targets.map((tg) => {
    const d = distance(positionAt(tg.joint, tg.at), positionAt(tg.object, tg.at));
    return { joint: tg.joint, object: tg.object, at: tg.at, tolerance: tg.tolerance, distance: d, hit: d <= tg.tolerance };
  });
}

// Subject tracking: derive the camera and lookAt tracks that follow a
// subject's track at fixed offsets, so the camera keeps the subject
// framed however the subject moves. Tracks here are in the model's own
// (asset) coordinates; the recipe maps them into the rendered scene
// through the model transform below before use.
export function offsetTrack(keys, offset = [0, 0, 0]) {
  return keys.map((k) => ({ t: k.t, v: [k.v[0] + offset[0], k.v[1] + offset[1], k.v[2] + offset[2]] }));
}
export function subjectTracks(subjectKeys, { cameraOffset = [3, 1.5, 4], lookOffset = [0, 0, 0] } = {}) {
  return { cameraTrack: offsetTrack(subjectKeys, cameraOffset), lookTrack: offsetTrack(subjectKeys, lookOffset) };
}

// The model transform: the player centres the loaded model on x/z,
// rests it on y=0 and scales it by the holder scale, so a point p in
// asset coordinates renders at scale * (p + shift) in the scene.
// Directing tracks (subject, per-shot camera/look) are authored in
// asset coordinates and must be mapped through the SAME transform, or
// the camera follows the un-shifted track while the rendered subject
// sits a recenter offset away (facet-recipes#18: the ball left the
// frame entirely). Offsets composed into a track before the mapping
// scale along, which is what a displacement must do.
export function pointThroughModel(v, { shift = [0, 0, 0], scale = 1 } = {}) {
  return [scale * (v[0] + shift[0]), scale * (v[1] + shift[1]), scale * (v[2] + shift[2])];
}
export function trackThroughModel(keys, transform) {
  if (!keys) return keys;
  return keys.map((k) => ({ ...k, v: pointThroughModel(k.v, transform) }));
}

// Lens controls: focal length (mm) to vertical field of view (degrees)
// for a sensor of the given height (24 mm = full frame). Lens keys are
// sampled with the scalar track, so a zoom is as seek-stable as a dolly.
export function focalToFov(focalMm, sensorHeightMm = 24) {
  if (!(focalMm > 0)) throw new Error("lens: focal length must be > 0");
  return (2 * Math.atan(sensorHeightMm / 2 / focalMm) * 180) / Math.PI;
}
export function sampleLens(lensKeys, t) {
  const focal = sampleScalarTrack(lensKeys, t);
  return { focal, fov: focalToFov(focal) };
}

// Occlusion: is the target visible from the camera, or does an occluder
// sphere cross the view segment before the target? The target's own
// radius is allowed: an occluder only counts if it reaches the segment
// strictly before the target surface.
export function checkOcclusion(cameraPos, targetPos, targetRadius = 0, occluders = []) {
  const seg = vSub(targetPos, cameraPos);
  const len = vLen(seg);
  if (!(len > 0)) return { obscured: false, by: null, clearance: 0 };
  const dir = [seg[0] / len, seg[1] / len, seg[2] / len];
  let best = null;
  occluders.forEach((o, i) => {
    const toC = vSub(o.center, cameraPos);
    const along = toC[0] * dir[0] + toC[1] * dir[1] + toC[2] * dir[2];
    if (along <= 0 || along >= len - targetRadius) return;
    const closest = [cameraPos[0] + dir[0] * along, cameraPos[1] + dir[1] * along, cameraPos[2] + dir[2] * along];
    const d = distance(closest, o.center);
    if (d < o.radius && (best === null || along < best.along)) best = { by: i, along, clearance: o.radius - d };
  });
  return best ? { obscured: true, by: best.by, clearance: best.clearance } : { obscured: false, by: null, clearance: 0 };
}

// Review checks over sampled frames: frames are plain data
// ({t, joints: {name: [x,y,z]}, ball: [x,y,z], camera: [x,y,z]}), so the
// review runs identically on baked tracks, test fixtures or decoded
// renders. A planted foot must not move inside its plant window; a ball
// must stay visible from the shot's camera.
//   plant: {joint, from, to} — the window the joint is planted.
//   occluders: [{center, radius}] spheres, or (t) -> such a list.
export function detectFootSlide(frames, plant, tolerance) {
  const inside = frames.filter((f) => f.t >= plant.from && f.t <= plant.to && f.joints && f.joints[plant.joint]);
  if (!inside.length) throw new Error("foot slide: no frames inside the plant window for that joint");
  const base = inside[0].joints[plant.joint];
  let maxDrift = 0, at = inside[0].t;
  for (const f of inside) {
    const d = distance(f.joints[plant.joint], base);
    if (d > maxDrift) { maxDrift = d; at = f.t; }
  }
  return { joint: plant.joint, from: plant.from, to: plant.to, maxDrift, at, slide: maxDrift > tolerance, tolerance };
}
export function reviewShot({ frames, plant, slideTolerance = 0.01, occluders = [], ballRadius = 0 }) {
  const problems = [];
  if (plant) {
    const s = detectFootSlide(frames, plant, slideTolerance);
    if (s.slide) problems.push({ kind: "foot-slide", joint: s.joint, maxDrift: s.maxDrift, at: s.at, tolerance: slideTolerance });
  }
  for (const f of frames) {
    if (!f.ball || !f.camera) continue;
    const occ = typeof occluders === "function" ? occluders(f.t) : occluders;
    const r = checkOcclusion(f.camera, f.ball, ballRadius, occ);
    if (r.obscured) problems.push({ kind: "ball-obscured", at: f.t, by: r.by });
  }
  return { problems, ok: problems.length === 0 };
}
