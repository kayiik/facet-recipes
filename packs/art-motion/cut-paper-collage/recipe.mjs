// cut-paper-collage — canvas-frame recipe.
// Original code: a torn-paper collage — sun, hills, clouds and a bird —
// built from seeded jagged polygons with paper shadows. Motion is held on
// twos: poses only change every 2 frames. Pure function of (frame, seed,
// props).
export const meta = {
  id: "cut-paper-collage",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 6,
  seed: "cut-paper-1",
};

const PALETTES = {
  sunset: { sky: "#f6d9a8", sun: "#e07840", hills: ["#c96a3f", "#a34d2e", "#7d3a24"], cloud: "#fbf3e2", bird: "#2e2620" },
  meadow: { sky: "#dcecc8", sun: "#e8c53a", hills: ["#7ba05b", "#5d7d4a", "#4a6740"], cloud: "#fbf8ee", bird: "#2e2620" },
};

let sunPts = [];
let hillPts = [];
let cloudPts = [];

function jaggedCircle(rng, cx, cy, r, n, jag) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 - jag / 2 + rng() * jag);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}

function jaggedRidge(rng, x0, x1, baseY, amp, n, jag) {
  const pts = [[x0, baseY + 400]];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    pts.push([x, baseY - amp * (0.5 + rng() * jag)]);
  }
  pts.push([x1, baseY + 400]);
  return pts;
}

export async function init(ctx, o) {
  const rng = o.rng;
  const W = o.width;
  const H = o.height;
  sunPts = jaggedCircle(rng, W * 0.8, H * 0.24, 130, 26, 0.24);
  hillPts = [
    jaggedRidge(rng, 0, W, H * 0.66, 150, 22, 0.5),
    jaggedRidge(rng, 0, W, H * 0.78, 130, 22, 0.5),
    jaggedRidge(rng, 0, W, H * 0.9, 110, 22, 0.5),
  ];
  cloudPts = [
    jaggedCircle(rng, W * 0.24, H * 0.2, 90, 18, 0.3),
    jaggedCircle(rng, W * 0.52, H * 0.14, 70, 18, 0.3),
  ];
}

function drawTorn(ctx, pts, fill, shadow) {
  // Paper-thickness shadow, offset down-right.
  ctx.fillStyle = "rgba(46,38,32,0.28)";
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + 10, pts[0][1] + 12);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + 10, pts[i][1] + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
  // Torn white edge.
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
  void shadow;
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
  const { width, height, frame, t, duration, fps, props } = o;
  const pal = PALETTES[props.palette] || PALETTES.sunset;
  // Held on twos: the pose only advances every 2 frames.
  const pose = Math.floor(frame / 2);
  const p = Math.min(1, Math.max(0, t / duration));

  ctx.fillStyle = pal.sky;
  ctx.fillRect(0, 0, width, height);

  // Sun, gentle pulse per pose.
  ctx.save();
  ctx.translate(0, Math.sin(pose * 0.12) * 6);
  drawTorn(ctx, sunPts, pal.sun);
  ctx.restore();

  // Hills, back to front.
  for (let i = 0; i < hillPts.length; i++) {
    drawTorn(ctx, hillPts[i], pal.hills[i]);
  }

  // Clouds drift 2px per pose.
  ctx.save();
  ctx.translate(pose * 2, 0);
  for (const c of cloudPts) drawTorn(ctx, c, pal.cloud);
  ctx.restore();

  // Bird flies left to right, wings flap on alternate poses.
  // Scaled up so it reads at 16:9, and by S so it keeps its
  // proportions at any render size.
  const S = width / 1920;
  const BS = 5 * S;
  const bx = -80 + ((width + 240) * pose) / Math.max(1, (duration * fps) / 2);
  const by = height * 0.34 + Math.sin(pose * 0.3) * 40;
  const flapUp = pose % 2 === 0;
  ctx.fillStyle = pal.bird;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(BS, BS);
  // Body: a rounded paper ellipse.
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings: broad triangles, up on even poses, down on odd.
  ctx.beginPath();
  if (flapUp) {
    ctx.moveTo(-6, -4);
    ctx.lineTo(-52, -42);
    ctx.lineTo(16, -6);
  } else {
    ctx.moveTo(-6, 4);
    ctx.lineTo(-52, 44);
    ctx.lineTo(16, 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawContentProps(ctx, o, { ink: "#2e2620" });
  void p;
}
