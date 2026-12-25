// ink-walker-scene — canvas-frame recipe.
// Original code: an ink-on-paper figure walks across the scene while the
// light cycles day -> dusk -> night -> dawn. All motion is a pure function
// of (frame, seed, props); no wall-clock, no network, no unseeded random.
export const meta = {
  id: "ink-walker-scene",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 6,
  seed: "ink-walker-1",
};

const INK = "#211d18";
const PAPER = "#f3ecdc";

// Seeded speckle + stars + leaves, fixed per run (drawn from the init rng stream).
let speckle = [];
let stars = [];
let leaves = [];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// Piecewise palette: [day, dusk, night, dawn] keyed by progress p in [0, 1].
function skyAt(p, props) {
  const mode = props.palette || "day-night";
  if (mode === "day") return { sky: "#f6e7c4", sun: "#e8a13a", ground: "#e9dcc0", night: 0 };
  if (mode === "night") return { sky: "#232a4a", sun: "#e8e4d2", ground: "#2c3352", night: 1 };
  const stops = [
    [0.0, "#f6e7c4", "#e8a13a", 0],
    [0.35, "#e8a56b", "#d96f3c", 0.15],
    [0.6, "#232a4a", "#e8e4d2", 1],
    [0.85, "#5a6a8a", "#e8c98a", 0.45],
    [1.0, "#f6e7c4", "#e8a13a", 0],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, s0, sun0, n0] = stops[i];
    const [p1, s1, sun1, n1] = stops[i + 1];
    if (p >= p0 && p <= p1) {
      const k = (p - p0) / (p1 - p0 || 1);
      return {
        sky: mixHex(s0, s1, k),
        sun: mixHex(sun0, sun1, k),
        ground: mixHex("#e9dcc0", "#2c3352", lerp(n0, n1, k)),
        night: lerp(n0, n1, k),
      };
    }
  }
  return { sky: "#f6e7c4", sun: "#e8a13a", ground: "#e9dcc0", night: 0 };
}

function mixHex(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(lerp(v, pb[i], k)).toString(16).padStart(2, "0"));
  return "#" + out.join("");
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

export async function init(ctx, o) {
  speckle = [];
  for (let i = 0; i < 260; i++) {
    speckle.push({ x: o.rng() * o.width, y: o.rng() * o.height, r: 0.6 + o.rng() * 1.6, a: 0.03 + o.rng() * 0.05 });
  }
  stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({ x: o.rng() * o.width, y: o.rng() * o.height * 0.55, r: 0.8 + o.rng() * 1.8, tw: o.rng() * Math.PI * 2 });
  }
  // Leaf base positions, seeded once per run (not per frame): renderFrame
  // only advances them smoothly with t, so they drift instead of strobing.
  leaves = [];
  const S = o.width / 1920;
  for (let i = 0; i < 7; i++) {
    leaves.push({ bx: o.rng() * o.width, by: 180 * S + o.rng() * 420 * S, drift: 20 + i * 6 });
  }
}

function drawWalker(ctx, x, groundY, gait, scale, ink) {
  const s = scale;
  const legSwing = Math.sin(gait) * 0.9;
  const legSwing2 = Math.sin(gait + Math.PI) * 0.9;
  const bob = Math.abs(Math.sin(gait)) * 10 * s;
  const hipY = groundY - 150 * s - bob;
  const headY = hipY - 120 * s;
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Ink bleed: a faint offset pass under the crisp pass.
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 20 * s;
  strokeFigure(ctx, x + 3 * s, hipY, headY, legSwing, legSwing2, groundY, s);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 14 * s;
  strokeFigure(ctx, x, hipY, headY, legSwing, legSwing2, groundY, s);
  // Solid ink head so the figure reads as a person, not a signpost.
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x, headY - 34 * s, 30 * s, 0, Math.PI * 2);
  ctx.fill();
}

function strokeFigure(ctx, x, hipY, headY, legSwing, legSwing2, groundY, s) {
  // Torso, leaning slightly forward into the walk.
  ctx.beginPath();
  ctx.moveTo(x - 8 * s, headY);
  ctx.lineTo(x + 10 * s, hipY);
  ctx.stroke();
  // Arms swing opposite to the legs.
  const armSwing = -legSwing;
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, headY + 30 * s);
  ctx.lineTo(x + Math.sin(armSwing) * 58 * s, hipY - 20 * s + Math.abs(Math.cos(armSwing)) * 16 * s);
  ctx.moveTo(x - 6 * s, headY + 30 * s);
  ctx.lineTo(x - Math.sin(armSwing) * 58 * s, hipY - 20 * s + Math.abs(Math.cos(armSwing)) * 16 * s);
  ctx.stroke();
  // Legs: two-segment, swinging, with a fixed lateral offset so they
  // never fully coincide mid-stride.
  drawLeg(ctx, x - 12 * s, hipY, legSwing, groundY, s);
  drawLeg(ctx, x + 12 * s, hipY, legSwing2, groundY, s);
}

function drawLeg(ctx, x, hipY, swing, groundY, s) {
  const kneeX = x + Math.sin(swing) * 55 * s;
  const kneeY = hipY + 75 * s;
  const footX = x + Math.sin(swing) * 95 * s;
  const footY = groundY - Math.max(0, Math.sin(swing + Math.PI / 2)) * 26 * s;
  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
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
    const x = Math.round(width * 0.06);
    const y = height - Math.round(36 * S);
    ctx.font = `400 ${Math.round(26 * S)}px sans-serif`;
    ctx.fillStyle = panel;
    ctx.fillRect(x - 12 * S, y - 27 * S, ctx.measureText(props.footer).width + 24 * S, 36 * S);
    ctx.fillStyle = ink;
    ctx.fillText(props.footer, x, y);
  }
  ctx.restore();
}

export function renderFrame(ctx, o) {
  const { width, height, t, duration, props } = o;
  const p = clamp01(t / duration);
  const speed = typeof props.speed === "number" ? props.speed : 1;
  const sky = skyAt(p, props);
  const night = sky.night > 0.5;
  const ink = night ? PAPER : INK;
  const groundY = height * 0.82;
  // Scale factor vs the 1920x1080 design size, so the figure keeps its
  // proportions when the runner overrides width/height.
  const S = width / 1920;

  // Sky + paper grain.
  ctx.fillStyle = sky.sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#3a3128";
  for (const sp of speckle) {
    ctx.globalAlpha = sp.a;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Stars at night.
  if (sky.night > 0.05) {
    ctx.fillStyle = "#f5f2e4";
    for (const st of stars) {
      ctx.globalAlpha = sky.night * (0.4 + 0.6 * Math.abs(Math.sin(st.tw + t * 0.7)));
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon on an arc.
  const orbA = Math.PI * (0.15 + 0.7 * p);
  const orbX = width * 0.5 + Math.cos(orbA) * width * 0.42;
  const orbY = height * 0.62 - Math.sin(orbA) * height * 0.42;
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Distant hills (ink wash).
  ctx.fillStyle = night ? "#2e3554" : "#cdbd97";
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width; x += 96) {
    ctx.lineTo(x, groundY - 120 - Math.sin(x * 0.004 + 2.1) * 70);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Ground line.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width; x += 48) {
    ctx.lineTo(x, groundY + Math.sin(x * 0.01 + 1.3) * 3);
  }
  ctx.stroke();

  // Walker: crosses left to right, gait tied to travel speed.
  const travel = lerp(-140, width + 140, p);
  const gait = t * 2.4 * Math.PI * speed * 0.55;
  drawWalker(ctx, travel, groundY, gait, 1.15 * S, ink);

  // A few drifting ink leaves, base positions seeded once in init so they
  // drift smoothly with t instead of teleporting every frame.
  ctx.fillStyle = INK;
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i];
    const lx = ((leaf.bx + t * leaf.drift) % (width + 80)) - 40;
    const ly = leaf.by + Math.sin(t + i) * 24 * S;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 10 * S, 4 * S, Math.sin(t * 2 + i), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawContentProps(ctx, o);
}
