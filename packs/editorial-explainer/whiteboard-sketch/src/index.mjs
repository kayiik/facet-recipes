/**
 * whiteboard-sketch (canvas-frame)
 *
 * Progressive stroke-drawn diagram + anchored leader callouts synced to
 * cues.json across 9:16 and 16:9.
 *
 * Strictly deterministic: seeded rng() only, zero external network requests.
 */

export const meta = {
  id: "whiteboard-sketch",
  name: "Whiteboard Sketch",
  width: 1080,
  height: 1920,
  fps: 30,
  duration: 12,
  seed: "editorial-whiteboard-v1",
};

const PALETTE = {
  board: "#FCFBF7",
  ink: "#1E2229",
  blue: "#2457A7",
  red: "#C83E37",
  green: "#2E7D52",
  grid: "#EAE6DC",
};

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hashString(value) {
  const str = String(value ?? 0);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(state) {
  let a = state >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fresh PRNG per callout, seeded from meta.seed: the hand-drawn stroke
// jitter stays put on every frame even when the harness reseeds its rng.
function stableRng(label) {
  return mulberry32(hashString(`${meta.seed}:${label}`));
}

function drawPartialStroke(ctx, x1, y1, x2, y2, progress, strokeRng) {
  const p = clamp01(progress);
  if (p <= 0) return;
  const ex = x1 + (x2 - x1) * p;
  const ey = y1 + (y2 - y1) * p;
  const mx = (x1 + ex) * 0.5 + (strokeRng() - 0.5) * 3;
  const my = (y1 + ey) * 0.5 + (strokeRng() - 0.5) * 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, ex, ey);
  ctx.stroke();
}

// Accept both a cues array and the {"version","cues":[...]} envelope.
export function cueList(cues) {
  if (Array.isArray(cues)) return cues;
  if (cues && Array.isArray(cues.cues)) return cues.cues;
  return [];
}

function cueTime(cues, id, fallbackSec) {
  const hit = cueList(cues).find((c) => c && c.id === id && typeof c.start_sec === "number");
  return hit ? hit.start_sec : fallbackSec;
}

export function renderFrame(ctx, { t, duration, width, height, props = {}, cues = [] }) {
  const portrait = height > width;
  // Title baseline clears the top overlay band: >= 0.14h (facet#89).
  const safeTop = Math.ceil(height * 0.14);
  const safeBottom = portrait ? Math.round(height * 0.2) : Math.round(height * 0.12);
  const safeSide = portrait ? Math.round(width * 0.11) : Math.round(width * 0.06);

  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(0, 0, width, height);

  const title = props.title || "How Retrieval Anchors Answers";
  const callouts = Array.isArray(props.callouts) && props.callouts.length >= 2
    ? props.callouts
    : Array.isArray(props.beats) && props.beats.length >= 2
      ? props.beats.map((beat, i) => ({ id: `c${i + 1}`, label: String(beat), x: 0.25 + 0.5 * ((i % 2) ? 1 : 0), y: 0.15 + 0.7 * (props.beats.length > 1 ? i / (props.beats.length - 1) : 0) }))
    : [
        { id: "c1", label: "1. Query Vector", x: 0.28, y: 0.34, color: PALETTE.blue },
        { id: "c2", label: "2. Top-K Chunks", x: 0.72, y: 0.5, color: PALETTE.green },
        { id: "c3", label: "3. Grounded Synthesis", x: 0.48, y: 0.72, color: PALETTE.red },
      ];

  // Title
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 ${portrait ? 50 : 42}px ui-serif, Georgia, serif`;
  ctx.textBaseline = "top";
  ctx.fillText(title, safeSide, safeTop);
  ctx.restore();

  const areaY = safeTop + (portrait ? 120 : 96);
  const areaW = width - safeSide * 2;
  const areaH = height - areaY - safeBottom;

  const pts = callouts.map((c) => ({
    ...c,
    px: safeSide + c.x * areaW,
    py: areaY + c.y * areaH,
  }));

  // Draw progressive strokes connecting callout anchors
  ctx.save();
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let i = 0; i < pts.length; i++) {
    const startSec = cueTime(cues, pts[i].id || `c${i + 1}`, (i * duration) / (pts.length + 0.5));
    const p = clamp01((t - startSec) / 1.1);
    if (p <= 0) continue;

    ctx.strokeStyle = pts[i].color || PALETTE.blue;
    ctx.lineWidth = 5;
    if (i > 0) {
      drawPartialStroke(ctx, pts[i - 1].px, pts[i - 1].py, pts[i].px, pts[i].py, p, stableRng(`line:${pts[i].id || i}`));
    }

    // Anchored circle node
    ctx.beginPath();
    ctx.arc(pts[i].px, pts[i].py, 16 * p, 0, Math.PI * 2);
    ctx.fillStyle = pts[i].color || PALETTE.blue;
    ctx.fill();

    // Leader callout box
    if (p > 0.35) {
      const lx = Math.min(Math.max(pts[i].px - 140, safeSide), width - safeSide - 300);
      const ly = pts[i].py + 30;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 3;
      drawPartialStroke(ctx, pts[i].px, pts[i].py + 16, lx + 140, ly, (p - 0.35) / 0.65, stableRng(`leader:${pts[i].id || i}`));
      // Restore the connector width so the next main stroke is not thinned.
      ctx.lineWidth = 5;

      ctx.fillStyle = PALETTE.ink;
      ctx.font = `700 ${portrait ? 30 : 24}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(pts[i].label, lx, ly + 8);
    }
  }
  ctx.restore();
}
