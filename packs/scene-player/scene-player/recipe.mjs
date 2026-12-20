// scene-player — canvas-frame recipe (facet-recipes#12).
// Offline GLB scene player: matched Three.js r180 + GLTFLoader vendored in
// this folder (see THREE-NOTICE.md), absolute-time animation (pose = f(t),
// never accumulated), camera tracks, seeded rendering, neutral lighting,
// and an emissive cyan grid that follows the moving surface. Portrait and
// landscape. The model is staged under the installed recipe directory and
// named by props.model as a plain relative .glb path; a missing or remote
// model fails in init(), before any frame is encoded. The player uses only
// installed code — no project-supplied script is ever loaded.
//
// Harness mechanics (same as threejs-flythrough): the harness canvas is
// 2d-only, so Three.js renders to an offscreen WebGL canvas composited back
// with drawImage; and Math.random is a thrower in the harness while
// Three.js mints UUIDs from it, so init() swaps in a seeded PRNG before the
// dynamic import. The loopback recipe server serves this directory, so the
// staged model loads offline with external networking blocked.
import { animationTime, createTimeline, createTimeRemap, frameState, modelScale, remapTime, requireModel, requireResourceURL, sampleLens, sampleTrack, seededRandom, selectClips, subjectTracks, timelineState, trackThroughModel } from "./player-core.mjs";

export const meta = {
  id: "scene-player",
  width: 1080,
  height: 1920,
  fps: 24,
  duration: 8,
  seed: "scene-player-1",
};

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let off = null;
let modelRoot = null;
let mixer = null;
let clips = [];
let grid = null;
let look = "cyan-grid";
// Director layer (facet-recipes#13): all optional, all parsed in init()
// from props and sampled absolutely in renderFrame(). With none of them
// present the player behaves exactly as before.
let director = null;   // { remap, timeline, sourceDuration, lensKeys, cameraTrack, lookTrack }
let clipActions = new Map(); // clip name -> AnimationAction (cut timelines)
let objectPaths = [];  // [{ node, keys }] — named nodes driven by tracks

// cyan-body look (facet#127): fine, luminous cyan lines wrapping the
// body itself — head, torso and limbs — against the dark background, with
// no floor. Each mesh keeps a near-black body material (so the body's own
// surface occludes the far-side lines) and gains a wireframe overlay on
// the *same* geometry. A skinned overlay binds the same skeleton, so the
// lines deform with the skin under the mixer exactly as the body does.
// A rigid overlay is an identity-transform *child* of its mesh: a sibling
// with a copied transform froze in place when a clip animated the mesh
// node itself (the moving-ball defect, facet-recipes PR #17), while a
// child inherits the node's animation exactly.
function applyCyanBody(root) {
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.9 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0b0e11, roughness: 0.9, metalness: 0 });
  const meshes = [];
  root.traverse((n) => { if (n.isMesh || n.isSkinnedMesh) meshes.push(n); });
  for (const mesh of meshes) {
    mesh.material = bodyMat;
    let overlay;
    if (mesh.isSkinnedMesh) {
      overlay = new THREE.SkinnedMesh(mesh.geometry, wireMat);
      overlay.bind(mesh.skeleton, mesh.bindMatrix);
      overlay.position.copy(mesh.position);
      overlay.quaternion.copy(mesh.quaternion);
      overlay.scale.copy(mesh.scale);
      if (mesh.parent) mesh.parent.add(overlay);
    } else {
      overlay = new THREE.Mesh(mesh.geometry, wireMat);
      mesh.add(overlay);
    }
    overlay.frustumCulled = false;
    mesh.frustumCulled = false;
  }
}

function hashSeed32(seed) {
  const str = String(seed ?? 0) + ":scene-player";
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export async function init(ctx, o) {
  const { width, height, document, seed } = o;
  const props = o.props || {};
  // Fail before encoding: no model, or a model that is not a staged local
  // .glb, never reaches the loader.
  const modelPath = requireModel(props);
  if (props.look !== undefined && props.look !== "neutral" && props.look !== "cyan-grid" && props.look !== "cyan-body") {
    throw new Error(`scene-player: unknown look ${JSON.stringify(props.look)} (neutral | cyan-grid | cyan-body)`);
  }
  look = props.look === "neutral" ? "neutral" : props.look === "cyan-body" ? "cyan-body" : "cyan-grid";
  // Fresh state per init: a second look/model in the same context must not
  // inherit the previous mixer, grid, or model.
  modelRoot = null; mixer = null; clips = []; grid = null;
  director = null; clipActions = new Map(); objectPaths = [];

  Math.random = seededRandom(hashSeed32(seed));
  THREE = await import("./three.module.min.js");
  const { GLTFLoader } = await import("./GLTFLoader.js");

  off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  renderer = new THREE.WebGLRenderer({ canvas: off, antialias: true });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(look === "neutral" ? 0xe8e8e6 : 0x101418);

  // Neutral lighting: white hemisphere + key, no colour cast on the model.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x44484d, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(-5, 3, -4);
  scene.add(fill);

  // Load the staged GLB (skinned or rigid) from this recipe directory.
  // The GLB must be self-contained: a URL modifier refuses every fetch
  // except the staged model itself (and loader-minted data:/blob:), so
  // external buffers/images inside the GLB cannot escape or go remote.
  const url = new URL(modelPath, import.meta.url).href;
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((u) => requireResourceURL(u, url));
  const loader = new GLTFLoader(manager);
  let gltf;
  try {
    gltf = await loader.loadAsync(url);
  } catch (err) {
    throw new Error(`scene-player: could not load staged model ${modelPath} — failing before encoding (${err && err.message ? err.message : err})`);
  }
  modelRoot = gltf.scene;
  // Director layer (facet-recipes#13): parse the optional directing props
  // now, so a malformed cut, remap, lens, subject or object path fails in
  // init(), before any frame is encoded — never mid-render.
  director = { remap: null, timeline: null, sourceDuration: null, lensKeys: null, cameraTrack: null, lookTrack: null, modelTransform: null };
  if (props.sourceDuration !== undefined && !(typeof props.sourceDuration === "number" && props.sourceDuration > 0)) {
    throw new Error("scene-player: sourceDuration must be a positive number of source seconds — failing before encoding");
  }
  if (props.timeRemap !== undefined) {
    // Source duration is NOT the render's output duration: the canvas
    // runner passes the requested OUTPUT duration in o.duration (a 6 s
    // source played through a quarter-speed segment renders 7.8 s of
    // output), while the remap segments partition the SOURCE timeline.
    // The source duration is therefore props.sourceDuration, or the
    // segments' own end when unstated; createTimeRemap refuses a
    // stated source duration the segments do not exactly cover.
    const segs = Array.isArray(props.timeRemap) ? props.timeRemap : [];
    const sourceDuration = props.sourceDuration ?? (segs.length ? segs[segs.length - 1].to : undefined);
    director.remap = createTimeRemap(props.timeRemap, sourceDuration);
  }
  if (props.subject !== undefined) {
    if (!props.subject || !Array.isArray(props.subject.track)) {
      throw new Error("scene-player: subject.track must be a key track — failing before encoding");
    }
    const st = subjectTracks(props.subject.track, {
      cameraOffset: props.subject.cameraOffset ?? [3, 1.5, 4],
      lookOffset: props.subject.lookOffset ?? [0, 0, 0],
    });
    director.cameraTrack = st.cameraTrack;
    director.lookTrack = st.lookTrack;
  }
  if (props.lens !== undefined) {
    const keys = Array.isArray(props.lens?.keys) ? props.lens.keys
      : typeof props.lens?.focal === "number" ? [{ t: 0, v: props.lens.focal }]
      : null;
    if (!keys || !keys.length) throw new Error("scene-player: lens needs a focal or focal keys — failing before encoding");
    director.lensKeys = keys.map((k) => ({ t: k.t, v: k.v ?? k.focal }));
    sampleLens(director.lensKeys, 0); // validate focal values up front
  }
  // Only the declared clip(s) play (facet#127): alternative takes in one
  // GLB must not blend. Throws in init() for an undeclared multi-clip GLB.
  // With a cut timeline, the shots are the declaration: every shot's clip
  // must exist, and exactly those clips load.
  if (props.cuts !== undefined) {
    const names = (gltf.animations || []).map((c) => c.name);
    for (const s of props.cuts) {
      if (!names.includes(s.clip)) {
        throw new Error(`scene-player: cut names unknown clip ${JSON.stringify(s.clip)} — failing before encoding`);
      }
    }
    director.timeline = createTimeline(props.cuts);
    if (props.sourceDuration !== undefined && props.sourceDuration !== director.timeline.duration) {
      throw new Error(`scene-player: sourceDuration ${props.sourceDuration} does not match the cut timeline's source duration ${director.timeline.duration} — failing before encoding`);
    }
    const wanted = [...new Set(props.cuts.map((s) => s.clip))];
    clips = (gltf.animations || []).filter((c) => wanted.includes(c.name));
  } else {
    clips = selectClips(gltf.animations || [], props);
  }
  // The source timeline's duration, from the directing props that define
  // it (remap first, then the cut timeline, then the stated prop). Frame
  // sampling below runs on source time; the render's own duration stays
  // the OUTPUT duration the runner asked for.
  director.sourceDuration = director.remap?.duration ?? director.timeline?.duration ?? props.sourceDuration ?? null;

  if (props.objectPaths !== undefined) {
    for (const [name, keys] of Object.entries(props.objectPaths)) {
      let node = null;
      gltf.scene.traverse((n) => { if (n.name === name) node = n; });
      if (!node) throw new Error(`scene-player: objectPaths names unknown node ${JSON.stringify(name)} — failing before encoding`);
      if (!Array.isArray(keys) || !keys.length) throw new Error(`scene-player: objectPaths ${JSON.stringify(name)} needs a key track — failing before encoding`);
      objectPaths.push({ node, keys });
    }
  }

  if (look === "cyan-body") applyCyanBody(modelRoot);

  // Centre on x/z, rest on y=0. Scale: "normalize" (default) makes the
  // largest dimension 2 units so the camera track frames any model;
  // props.scale "preserve" keeps the asset's own units (1 unit = 1 asset
  // unit) so world-space contact/drift measurements stay in asset units.
  const box = new THREE.Box3().setFromObject(modelRoot);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  modelRoot.position.set(-centre.x, -box.min.y, -centre.z);
  holder.add(modelRoot);
  holder.scale.setScalar(modelScale(size, props));
  scene.add(holder);
  modelRoot = holder;

  // Directing tracks are authored in the model's asset coordinates;
  // map them through the same centre/scale transform just applied to
  // the model, so the camera follows the RENDERED subject. Without
  // this the subject track kept its un-shifted coordinates while the
  // model rendered a recenter offset away, and the subject left the
  // frame (facet-recipes#18).
  const modelTransform = { shift: [-centre.x, -box.min.y, -centre.z], scale: holder.scale.x };
  director.modelTransform = modelTransform;
  director.cameraTrack = trackThroughModel(director.cameraTrack, modelTransform);
  director.lookTrack = trackThroughModel(director.lookTrack, modelTransform);
  if (director.timeline) {
    for (const shot of director.timeline.shots) {
      shot.cameraTrack = trackThroughModel(shot.cameraTrack, modelTransform);
      shot.lookTrack = trackThroughModel(shot.lookTrack, modelTransform);
    }
  }

  if (clips.length) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    for (const clip of clips) {
      const action = mixer.clipAction(clip);
      clipActions.set(clip.name, action);
      action.play();
    }
  }

  if (look === "cyan-body") {
    // No floor at all: the body treatment is the look. The dark scene
    // background above is the backdrop.
  } else if (look === "cyan-grid") {
    grid = new THREE.GridHelper(14, 28, 0x00e5ff, 0x00707f);
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    scene.add(grid);
  } else {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
  }

  camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
}

function drawContentProps(ctx, o) {
  const props = o.props || {};
  const { width, height, t, duration } = o;
  const S = Math.min(width / 1080, height / 1920) || 1;
  const ink = look === "neutral" ? "#23201c" : "#f2f7f8";
  const panel = look === "neutral" ? "rgba(247,242,230,0.88)" : "rgba(16,20,24,0.55)";
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (props.title || props.subtitle) {
    const x = Math.round(width * 0.06);
    const baseline = Math.max(Math.ceil(height * 0.14), Math.round(120 * S));
    ctx.fillStyle = panel;
    ctx.fillRect(x - 18 * S, baseline - 62 * S, width * 0.8, (props.subtitle ? 118 : 82) * S);
    ctx.fillStyle = ink;
    if (props.title) {
      ctx.font = `700 ${Math.round(54 * S)}px sans-serif`;
      ctx.fillText(props.title, x, baseline);
    }
    if (props.subtitle) {
      ctx.font = `400 ${Math.round(30 * S)}px sans-serif`;
      ctx.fillText(props.subtitle, x, baseline + 42 * S);
    }
  }
  const beats = Array.isArray(props.beats) ? props.beats.filter((b) => typeof b === "string" && b) : [];
  if (beats.length) {
    const idx = Math.min(beats.length - 1, Math.floor((Math.max(0, t) / Math.max(duration, 0.001)) * beats.length));
    ctx.font = `600 ${Math.round(36 * S)}px sans-serif`;
    const w = ctx.measureText(beats[idx]).width;
    const y = height - Math.round(height * 0.08);
    ctx.fillStyle = panel;
    ctx.fillRect((width - w) / 2 - 22 * S, y - 46 * S, w + 44 * S, 64 * S);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.fillText(beats[idx], width / 2, y);
    ctx.textAlign = "left";
  }
  if (props.footer) {
    ctx.font = `400 ${Math.round(26 * S)}px sans-serif`;
    ctx.fillStyle = ink;
    ctx.fillText(props.footer, Math.round(width * 0.06), height - Math.round(36 * S));
  }
  ctx.restore();
}

// Animated bounds: Box3.setFromObject uses rest-pose geometry for a
// SkinnedMesh, so expand by live bone world positions after the mixer
// pose is set — the grid then follows skinned deformation, not rest pose.
function animatedBox(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const v = new THREE.Vector3();
  root.traverse((node) => {
    if (node.isSkinnedMesh && node.skeleton) {
      for (const bone of node.skeleton.bones) box.expandByPoint(bone.getWorldPosition(v));
    }
  });
  return box;
}

export function renderFrame(ctx, o) {
  if (!THREE || !modelRoot) throw new Error("scene-player: init() did not load the model");
  const { width, height, t, duration } = o;
  // Director layer (facet-recipes#13): output time maps to source
  // (content) time through the time remap; a cut timeline then resolves
  // the source time to one shot's clip at its clip-local time. With
  // neither prop present srcT === t and the frame is exactly the
  // historical one.
  const srcT = director?.remap ? remapTime(director.remap, t) : t;
  const srcDuration = director?.sourceDuration ?? duration;
  let activeClip = null, clipTime = srcT, shot = null;
  if (director?.timeline) {
    const st = timelineState(director.timeline, srcT);
    shot = st.shot; activeClip = st.clip; clipTime = st.clipTime;
  }
  const f = frameState({
    t: srcT, duration: srcDuration,
    cameraTrack: shot?.cameraTrack ?? director?.cameraTrack ?? undefined,
    lookTrack: shot?.lookTrack ?? director?.lookTrack ?? undefined,
  });

  // Absolute-time pose: set the mixer clock from the (possibly remapped,
  // possibly cut-local) time alone, so seeking to a frame renders the
  // same pose however the render was sliced.
  if (mixer) {
    if (activeClip) {
      // Cut: only the shot's clip applies this frame; setTime poses it
      // at the shot's clip-local time.
      for (const [name, action] of clipActions) action.enabled = name === activeClip;
      const clip = clips.find((c) => c.name === activeClip);
      mixer.setTime(animationTime(clipTime, clip ? clip.duration : 0));
    } else {
      // Clock from the selected clip(s) only: a direct seek lands on
      // the declared take's pose at that time.
      const longest = Math.max(...clips.map((c) => c.duration), 0);
      mixer.setTime(animationTime(srcT, longest));
    }
  }

  // Object paths: named nodes ride their tracks (model space), applied
  // after the mixer pose so a path overrides the channel it replaces.
  for (const p of objectPaths) {
    const v = sampleTrack(p.keys, srcT);
    p.node.position.set(v[0], v[1], v[2]);
  }

  // The cyan grid follows the moving surface: it tracks the model's
  // animated bounding box in x/z and sits at its lowest point.
  if (grid) {
    const box = animatedBox(modelRoot);
    const centre = box.getCenter(new THREE.Vector3());
    grid.position.set(centre.x, Math.min(0, box.min.y) - 0.01, centre.z);
  }

  if (director?.lensKeys) camera.fov = sampleLens(director.lensKeys, srcT).fov;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  camera.position.set(f.camera[0], f.camera[1], f.camera[2]);
  camera.lookAt(f.lookAt[0], f.lookAt[1], f.lookAt[2]);
  renderer.render(scene, camera);
  ctx.drawImage(off, 0, 0, width, height);
  drawContentProps(ctx, o);
}
