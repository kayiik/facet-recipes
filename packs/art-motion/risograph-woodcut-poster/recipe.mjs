// risograph-woodcut-poster — canvas-frame recipe.
// Original code: a risograph / woodcut editorial poster. Three ink layers
// (sun halftone, mountains, foreground) are overprinted with multiply
// blending and a small animated misregistration wobble. Pure function of
// (frame, seed, props).
export const meta = {
  id: "risograph-woodcut-poster",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 5,
  seed: "riso-1",
};

const PAPER = "#f2ede0";

const INKS = {
  "teal-red": { sun: "#2a7f7f", mountain: "#c8502e", dark: "#23201c", accent: "#e8a13a" },
  "blue-orange": { sun: "#2e5fa3", mountain: "#d96a1e", dark: "#23201c", accent: "#e8c53a" },
};

let dots = [];
let hatch = [];

export async function init(ctx, o) {
  const rng = o.rng;
  dots = [];
  // Halftone dot field for the sun: grid points with a radius weight.
  for (let gy = 0; gy < 26; gy++) {
    for (let gx = 0; gx < 46; gx++) {
      dots.push({ gx, gy, w: 0.35 + rng() * 0.65 });
    }
  }
  hatch = [];
  // Woodcut hatch strokes along the mountain slopes.
  for (let i = 0; i < 90; i++) {
    hatch.push({ x: rng() * o.width, y: o.height * (0.42 + rng() * 0.3), len: 40 + rng() * 110, a: rng() * 0.5 });
  }
}

function mountainPath(ctx, width, baseY, amp, phase) {
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= width; x += 64) {
    const y = baseY - amp * (0.55 + 0.45 * Math.sin(x * 0.004 + phase)) - Math.sin(x * 0.013 + phase * 2) * 46;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, baseY + 320);
  ctx.lineTo(0, baseY + 320);
  ctx.closePath();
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
  const p = Math.min(1, Math.max(0, t / duration));
  const inks = INKS[props.inks] || INKS["teal-red"];
  // Misregistration wobble, ±2.5px, slow.
  const wob = Math.sin(t * 1.4) * 2.5;
  const wob2 = Math.cos(t * 1.1) * 2.5;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  // --- Layer 1: sun halftone (teal/blue), multiply. ---
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.translate(width * 0.72 + wob, height * 0.3 + wob2);
  ctx.fillStyle = inks.sun;
  const cx = 0;
  const cy = 0;
  const R = 300;
  const stepX = (R * 2) / 46;
  const stepY = (R * 2) / 26;
  for (const d of dots) {
    const x = -R + d.gx * stepX;
    const y = -R + d.gy * stepY;
    const dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / R;
    if (dist > 1) continue;
    // Dots shrink toward the rim: classic halftone falloff.
    const r = Math.max(0.5, (1 - dist) * 11 * d.w);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- Layer 2: woodcut mountains (red/orange), multiply. ---
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.translate(wob2, wob);
  ctx.fillStyle = inks.mountain;
  mountainPath(ctx, width, height * 0.66, 260, 1.7);
  ctx.fill();
  // Hatch lines following the slope.
  ctx.strokeStyle = inks.mountain;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.55;
  for (const h of hatch) {
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.lineTo(h.x + h.len, h.y + Math.sin(h.a) * 26);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // --- Layer 3: dark foreground hills + title. ---
  ctx.save();
  ctx.translate(-wob, -wob2);
  ctx.fillStyle = inks.dark;
  mountainPath(ctx, width, height * 0.84, 150, 4.2);
  ctx.fill();
  ctx.restore();

  // Title block, top-left in the open sky so the hills never cover it.
  // Sizes scale with the frame so the text fits at any render size.
  const S = width / 1920;
  ctx.fillStyle = inks.accent;
  ctx.fillRect(120 * S, 250 * S, 260 * S, 14 * S);
  ctx.fillStyle = inks.dark;
  ctx.font = `700 ${Math.round(92 * S)}px sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(props.title || "RISOGRAPH", 120 * S, Math.max(210 * S, Math.ceil(height * 0.14)));
  ctx.font = `400 ${Math.round(34 * S)}px sans-serif`;
  ctx.globalAlpha = 0.85;
  if (props.subtitle) ctx.fillText(props.subtitle, 122 * S, Math.max(210 * S, Math.ceil(height * 0.14)) + 90 * S);
  ctx.globalAlpha = 1;

  // Paper grain.
  ctx.fillStyle = "#3a3128";
  ctx.globalAlpha = 0.04;
  for (let i = 0; i < 40; i++) {
    const x = ((i * 613) % width) + Math.sin(t + i) * 2;
    const y = ((i * 977) % height);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  drawContentProps(ctx, o, { ink: inks.dark, skipTitle: true });
  void p;
}
