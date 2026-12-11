// watercolour-timelapse — canvas-frame recipe.
// Original code: a watercolour landscape is revealed mark by mark, as if
// painted live. Marks are precomputed from the seeded init rng; each frame
// draws the marks whose reveal time has passed, in fixed order, as layered
// translucent washes. Pure function of (frame, seed, props).
export const meta = {
  id: "watercolour-timelapse",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 8,
  seed: "watercolour-1",
};

const PAPER = "#f7f2e6";

const PALETTES = {
  meadow: {
    sky: ["#a8c8de", "#c3d9e8", "#8fb8d4"],
    hills: ["#9db98a", "#7ba05b", "#b5c99a"],
    sun: ["#e8c56a", "#e0b34a"],
    tree: ["#5d7d4a", "#6f8f57", "#4a6740"],
    trunk: ["#6b4a2f", "#7d5a3a"],
    grass: ["#7ba05b", "#94b06e"],
  },
  dusk: {
    sky: ["#d9a06b", "#e8b48a", "#c98a5e"],
    hills: ["#8a6f8a", "#755f75", "#9a7f92"],
    sun: ["#e07840", "#d95f30"],
    tree: ["#5e4a5e", "#6e556e", "#4a3a4a"],
    trunk: ["#4a3226", "#5a4030"],
    grass: ["#755f75", "#8a6f8a"],
  },
  mono: {
    sky: ["#c9c9c9", "#dcdcdc", "#b0b0b0"],
    hills: ["#9a9a9a", "#7d7d7d", "#ababab"],
    sun: ["#e8e8e8", "#d0d0d0"],
    tree: ["#6e6e6e", "#7d7d7d", "#5a5a5a"],
    trunk: ["#4a4a4a", "#5e5e5e"],
    grass: ["#7d7d7d", "#8f8f8f"],
  },
};

// Marks: {kind, x, y, rx, ry, rot, color, appear} — appear in [0, 1].
let marks = [];
let sketch = [];

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export async function init(ctx, o) {
  const pal = PALETTES[o.props.palette] || PALETTES.meadow;
  const rng = o.rng;
  marks = [];
  sketch = [];
  const W = o.width;
  const H = o.height;

  // Pencil underdrawing (fades as the painting completes).
  sketch.push({ x1: 0, y1: H * 0.62, x2: W, y2: H * 0.58 });
  sketch.push({ x1: 0, y1: H * 0.78, x2: W, y2: H * 0.74 });
  sketch.push({ x1: W * 0.68, y1: H * 0.62, x2: W * 0.68, y2: H * 0.34 });
  sketch.push({ x1: W * 0.62, y1: H * 0.4, x2: W * 0.74, y2: H * 0.4 });

  // Sky washes first (appear 0.00-0.25).
  for (let i = 0; i < 46; i++) {
    marks.push({
      kind: "wash", x: rng() * W, y: rng() * H * 0.5,
      rx: 120 + rng() * 260, ry: 36 + rng() * 70,
      rot: (rng() - 0.5) * 0.5, color: pick(rng, pal.sky),
      appear: rng() * 0.25, alpha: 0.16,
    });
  }
  // Sun (appear 0.10-0.20).
  for (let i = 0; i < 10; i++) {
    marks.push({
      kind: "wash", x: W * 0.78 + (rng() - 0.5) * 90, y: H * 0.2 + (rng() - 0.5) * 70,
      rx: 46 + rng() * 40, ry: 40 + rng() * 34,
      rot: 0, color: pick(rng, pal.sun), appear: 0.1 + rng() * 0.1, alpha: 0.22,
    });
  }
  // Far hills (appear 0.25-0.45).
  for (let i = 0; i < 52; i++) {
    const x = rng() * W;
    marks.push({
      kind: "wash", x, y: H * (0.58 + rng() * 0.1),
      rx: 150 + rng() * 260, ry: 50 + rng() * 80,
      rot: (rng() - 0.5) * 0.3, color: pick(rng, pal.hills),
      appear: 0.25 + rng() * 0.2, alpha: 0.2,
    });
  }
  // Near hills (appear 0.45-0.60).
  for (let i = 0; i < 40; i++) {
    marks.push({
      kind: "wash", x: rng() * W, y: H * (0.74 + rng() * 0.08),
      rx: 170 + rng() * 300, ry: 46 + rng() * 70,
      rot: (rng() - 0.5) * 0.3, color: pick(rng, pal.hills),
      appear: 0.45 + rng() * 0.15, alpha: 0.22,
    });
  }
  // Tree trunk + canopy (appear 0.60-0.85).
  for (let i = 0; i < 14; i++) {
    marks.push({
      kind: "stroke", x: W * 0.68 + (rng() - 0.5) * 46, y: H * (0.42 + rng() * 0.2),
      rx: 10 + rng() * 16, ry: 60 + rng() * 60,
      rot: (rng() - 0.5) * 0.4, color: pick(rng, pal.trunk),
      appear: 0.6 + rng() * 0.1, alpha: 0.3,
    });
  }
  for (let i = 0; i < 64; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng() * 150;
    marks.push({
      kind: "wash", x: W * 0.68 + Math.cos(a) * r * 1.25, y: H * 0.34 + Math.sin(a) * r * 0.8,
      rx: 34 + rng() * 60, ry: 28 + rng() * 48,
      rot: (rng() - 0.5) * 0.6, color: pick(rng, pal.tree),
      appear: 0.65 + rng() * 0.2, alpha: 0.2,
    });
  }
  // Foreground grass strokes (appear 0.85-1.00).
  for (let i = 0; i < 34; i++) {
    marks.push({
      kind: "stroke", x: rng() * W, y: H * (0.88 + rng() * 0.1),
      rx: 6 + rng() * 12, ry: 26 + rng() * 42,
      rot: (rng() - 0.5) * 0.9, color: pick(rng, pal.grass),
      appear: 0.85 + rng() * 0.15, alpha: 0.3,
    });
  }
}

function drawMark(ctx, m, progress) {
  // A mark eases in over 0.06 of progress once its appear time passes.
  const k = Math.min(1, Math.max(0, (progress - m.appear) / 0.06));
  if (k <= 0) return;
  const grow = 0.7 + 0.3 * k;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.rot);
  ctx.globalAlpha = m.alpha * k;
  ctx.fillStyle = m.color;
  // Three nested washes fake pigment bleed.
  for (let layer = 0; layer < 3; layer++) {
    const f = 1 - layer * 0.22;
    ctx.beginPath();
    ctx.ellipse(0, 0, m.rx * grow * f, m.ry * grow * f, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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
  const progress = Math.min(1, Math.max(0, t / duration));
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  // Fading pencil underdrawing.
  ctx.strokeStyle = "#8a8378";
  ctx.globalAlpha = 0.35 * (1 - progress);
  ctx.lineWidth = 2;
  for (const s of sketch) {
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Marks in fixed order: washes build up exactly as seeded.
  for (const m of marks) drawMark(ctx, m, progress);
  drawContentProps(ctx, o, { ink: "#2e3a2e" });
}
