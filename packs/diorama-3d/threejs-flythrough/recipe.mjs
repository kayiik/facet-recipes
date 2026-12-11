// threejs-flythrough — canvas-frame recipe.
// Opt-in Three.js camera flythrough over a seeded low-poly valley.
// Three.js is vendored in this folder (three.module.min.js + the
// three.core.min.js it re-exports, both MIT) so the recipe renders offline
// and Facet's default install stays free of 3D dependencies.
//
// Two harness mechanics to know about:
// 1. The harness canvas is 2d-only, so Three.js renders to an offscreen
//    WebGL canvas created in init() and is composited back with
//    drawImage each frame.
// 2. Three.js assigns every object a UUID via Math.random() at
//    construction, and the harness replaces Math.random with a thrower.
//    Before importing Three.js, init() swaps in a mulberry32 PRNG seeded
//    from the recipe seed, so UUIDs — and therefore every frame — are
//    deterministic. The import is dynamic (after the swap) because static
//    imports evaluate before init() runs. The runner's determinism check
//    (two renders, frame hashes compared) verifies this empirically.
//    three.quarks particles are NOT used: they need unseeded random.
export const meta = {
  id: "threejs-flythrough",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 8,
  seed: "threejs-1",
};

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let curve = null;
let off = null;
let dust = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed32(seed) {
  const str = String(seed ?? 0) + ":three";
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeNoise(rng) {
  // Deterministic value noise over a seeded 16x16 lattice.
  const g = [];
  for (let i = 0; i < 256; i++) g.push(rng());
  const at = (x, y) => g[((y & 15) << 4) | (x & 15)];
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    const u = fade(xf);
    const v = fade(yf);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
}

export async function init(ctx, o) {
  const { width, height, document, seed } = o;
  // Seed Math.random before Three.js loads: its constructors mint UUIDs
  // from it, and the harness thrower would abort the render otherwise.
  Math.random = mulberry32(hashSeed32(seed));
  THREE = await import("./three.module.min.js");

  off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  renderer = new THREE.WebGLRenderer({ canvas: off, antialias: true });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfd9e8);
  scene.fog = new THREE.Fog(0xbfd9e8, 90, 260);

  const hemi = new THREE.HemisphereLight(0xdfeef7, 0x5d7d4a, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.6);
  sun.position.set(60, 90, 40);
  scene.add(sun);

  // Terrain: displaced plane from seeded value noise.
  const noise = makeNoise(o.rng);
  const terrainGeo = new THREE.PlaneGeometry(340, 340, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = noise(x * 0.03 + 8, z * 0.03 + 8) * 9
      + noise(x * 0.09 + 3, z * 0.09 + 3) * 2.5;
    pos.setY(i, h);
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshLambertMaterial({ color: 0x6f9a55, flatShading: true }),
  );
  scene.add(terrain);

  // Buildings: seeded boxes along the valley, kept in bands off the
  // camera corridor so the flythrough reads as a valley, not a wall.
  const buildingColors = [0xc65a3c, 0x2e5fa3, 0xe8a13a, 0x7a4a8a];
  for (let i = 0; i < 14; i++) {
    const w = 6 + o.rng() * 10;
    const d = 6 + o.rng() * 10;
    const h = 8 + o.rng() * 26;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({
      color: buildingColors[Math.floor(o.rng() * buildingColors.length)],
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const side = o.rng() < 0.5 ? -1 : 1;
    const x = side * (55 + o.rng() * 85);
    const z = -140 + o.rng() * 280;
    // Sink the base into the terrain.
    const gy = noise(x * 0.03 + 8, z * 0.03 + 8) * 9;
    mesh.position.set(x, gy + h / 2 - 1, z);
    mesh.rotation.y = o.rng() * Math.PI;
    scene.add(mesh);
  }

  // Dust motes: seeded points drifting with the camera.
  const dustCount = 420;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = -140 + o.rng() * 280;
    dustPos[i * 3 + 1] = 4 + o.rng() * 46;
    dustPos[i * 3 + 2] = -140 + o.rng() * 280;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xfff6d8, size: 1.1, sizeAttenuation: true }),
  );
  scene.add(dust);

  camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 500);
  // High enough to fly over the rooftops, looking slightly down-valley.
  curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-110, 52, 130),
    new THREE.Vector3(-40, 44, 40),
    new THREE.Vector3(30, 48, -30),
    new THREE.Vector3(95, 42, -110),
    new THREE.Vector3(130, 56, -150),
  ]);
}

// Standard long-form content props (facet#100): title/subtitle at a
// baseline clear of the top overlay band (>= 0.14h, facet#89), beats
// sequenced evenly across the duration so long renders show varied
// content instead of looping, and an opt-in footer. Nothing draws
// unless the caller passes the prop, so default renders are unchanged.
function drawContentProps(ctx, o, style = {}) {
  const props = o.props || {};
  const { width, height, t, duration } = o;
  const S = Math.min(width / 1920, height / 1080) || 1;
  if (!props.title && !props.subtitle && !props.footer && !(Array.isArray(props.beats) && props.beats.length)) return;
  const ink = style.ink || "#23201c";
  const panel = style.panel || "rgba(247,242,230,0.88)";
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (!style.skipTitle && (props.title || props.subtitle)) {
    const x = Math.round(width * 0.06);
    const baseline = Math.max(Math.ceil(height * 0.14), Math.round(120 * S));
    ctx.font = `700 ${Math.round(54 * S)}px sans-serif`;
    const titleW = props.title ? ctx.measureText(props.title).width : 0;
    ctx.font = `400 ${Math.round(30 * S)}px sans-serif`;
    const subW = props.subtitle ? ctx.measureText(props.subtitle).width : 0;
    ctx.fillStyle = panel;
    ctx.fillRect(x - 18 * S, baseline - 62 * S, Math.max(titleW, subW) + 36 * S, (props.subtitle ? 118 : 82) * S);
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
    const beat = beats[idx];
    ctx.font = `600 ${Math.round(36 * S)}px sans-serif`;
    const w = ctx.measureText(beat).width;
    const y = height - Math.round(height * 0.08);
    ctx.fillStyle = panel;
    ctx.fillRect((width - w) / 2 - 22 * S, y - 46 * S, w + 44 * S, 64 * S);
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.fillText(beat, width / 2, y);
    ctx.textAlign = "left";
  }
  if (props.footer) {
    ctx.font = `400 ${Math.round(26 * S)}px sans-serif`;
    ctx.fillStyle = ink;
    ctx.fillText(props.footer, Math.round(width * 0.06), height - Math.round(36 * S));
  }
  ctx.restore();
}

export function renderFrame(ctx, o) {
  const { width, height, t, duration, props } = o;
  if (!THREE) throw new Error("threejs-flythrough: init() did not load Three.js");
  const p = Math.min(1, Math.max(0, t / duration));
  const speed = typeof props.speed === "number" ? props.speed : 1;
  const q = Math.min(1, p * speed);

  const pos = curve.getPointAt(q);
  const ahead = curve.getPointAt(Math.min(1, q + 0.04));
  camera.position.copy(pos);
  // Look slightly down-valley so the terrain reads in the lower frame.
  camera.lookAt(ahead.x, ahead.y - 8, ahead.z);
  dust.rotation.y = t * 0.02;
  renderer.render(scene, camera);

  // Composite the WebGL frame onto the harness 2d canvas.
  ctx.drawImage(off, 0, 0, width, height);

  // Footer caption bar is opt-in (facet#100): no baked label.
  if (props.footer) {
    const S = width / 1920;
    ctx.fillStyle = "rgba(35,32,28,0.55)";
    ctx.fillRect(0, height - 96 * S, width, 96 * S);
    ctx.fillStyle = "#f7f2e6";
    ctx.font = `600 ${Math.round(40 * S)}px sans-serif`;
    ctx.fillText(props.footer, 48 * S, height - 36 * S);
  }
  drawContentProps(ctx, { ...o, props: { ...props, footer: "" } }, { ink: "#f7f2e6", panel: "rgba(35,32,28,0.55)" });
}
