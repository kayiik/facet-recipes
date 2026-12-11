/**
 * spatial-board-map (canvas-frame)
 *
 * Narration-driven editorial spatial-board look (Issue #10 / M2.3):
 * - Warm cream paper board with subtle deterministic grain
 * - Seeded Rough-style hand-inked neighborhood/architecture blocks
 * - Target camera pan/zoom driven by cues.json beats
 * - Document-card -> map-pin morph + expanding proximity rings
 * - Anchored badges, hand-drawn arrows, rubber-stamp slam ("HOPELESS"-style)
 * - Chapter breadcrumb pill + optional bottom-left presenter + 9:16 lower-safe captions
 *
 * Strictly deterministic: seeded rng() only, zero external network requests.
 */

export const meta = {
  id: "spatial-board-map",
  name: "Spatial Board Map",
  width: 1080,
  height: 1920,
  fps: 30,
  duration: 16,
  seed: "editorial-spatial-board-v1",
};

const PALETTE = {
  paper: "#F7F2E7",
  paperGrid: "#E6DEC8",
  ink: "#1F1D1A",
  mutedInk: "#5A534A",
  accent: "#D6453A",
  blue: "#2B5B84",
  sage: "#3A7D5C",
  ochre: "#D99B26",
  card: "#FFFDF7",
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

// Module-local PRNG seeded from meta.seed. A fresh instance per layer keeps
// static geometry and stroke jitter identical on every frame, so nothing
// strobes when the harness reseeds its injected per-frame rng.
function stableRng(label) {
  return mulberry32(hashString(`${meta.seed}:${label}`));
}

function easeOutCubic(t) {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Seeded hand-inked line (Rough.js-inspired double-pass organic stroke)
function roughLine(ctx, x1, y1, x2, y2, rng, roughness = 1.6) {
  for (let pass = 0; pass < 2; pass++) {
    const j = () => (rng() - 0.5) * roughness * 2;
    const mx = (x1 + x2) * 0.5 + j() * 1.4;
    const my = (y1 + y2) * 0.5 + j() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x1 + j(), y1 + j());
    ctx.quadraticCurveTo(mx, my, x2 + j(), y2 + j());
    ctx.stroke();
  }
}

function roughRect(ctx, x, y, w, h, rng, { fill, stroke = PALETTE.ink, lineWidth = 3, roughness = 1.6 } = {}) {
  if (fill) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  roughLine(ctx, x, y, x + w, y, rng, roughness);
  roughLine(ctx, x + w, y, x + w, y + h, rng, roughness);
  roughLine(ctx, x + w, y + h, x, y + h, rng, roughness);
  roughLine(ctx, x, y + h, x, y, rng, roughness);
  ctx.restore();
}

function roughCircle(ctx, cx, cy, r, rng, { stroke = PALETTE.ink, lineWidth = 3, roughness = 1.5 } = {}) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const dr = (rng() - 0.5) * roughness * 2;
      const px = cx + Math.cos(a) * (r + dr);
      const py = cy + Math.sin(a) * (r + dr);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Accept both a cues array and the {"version","cues":[...]} envelope.
export function cueList(cues) {
  if (Array.isArray(cues)) return cues;
  if (cues && Array.isArray(cues.cues)) return cues.cues;
  return [];
}

function resolveCueTime(cues, id, fallbackSec) {
  const hit = cueList(cues).find((c) => c && c.id === id && typeof c.start_sec === "number");
  return hit ? hit.start_sec : fallbackSec;
}

function drawPaperBoard(ctx, width, height, rng) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural dot/grid background
  ctx.save();
  ctx.strokeStyle = PALETTE.paperGrid;
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(width, height) / 18);
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  // Seeded warm paper speckles
  ctx.fillStyle = "rgba(90, 83, 74, 0.05)";
  for (let i = 0; i < 180; i++) {
    const px = rng() * width;
    const py = rng() * height;
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.restore();
}

export function renderFrame(ctx, { t, duration, width, height, props = {}, cues = [] }) {
  const portrait = height > width;
  // Title baseline clears the top overlay band: >= 0.14h (facet#89).
  const safeTop = Math.ceil(height * 0.14);
  const safeBottom = portrait ? Math.round(height * 0.2) : Math.round(height * 0.12);
  const safeSide = portrait ? Math.round(width * 0.11) : Math.round(width * 0.06);

  drawPaperBoard(ctx, width, height, stableRng("paper"));

  const chapter = props.chapter || "01 · RETRIEVAL MAP";
  const title = props.title || "Chunking Without Context";
  const stampText = props.stamp_text || "HOPELESS";
  // Standard beats prop: the current beat is the caption, sequenced
  // across the duration (facet#100).
  const beats = Array.isArray(props.beats) ? props.beats.filter((b) => typeof b === "string" && b) : [];
  const caption = props.caption || (beats.length ? beats[Math.min(beats.length - 1, Math.floor((Math.max(0, t) / Math.max(duration, 0.001)) * beats.length))] : "");
  const nodes = Array.isArray(props.nodes) && props.nodes.length >= 3
    ? props.nodes
    : [
        { id: "n1", label: "Raw PDF", x: 0.25, y: 0.34, color: PALETTE.card },
        { id: "n2", label: "Vector Store", x: 0.72, y: 0.38, color: "#EAF1F7" },
        { id: "n3", label: "Target Answer", x: 0.5, y: 0.56, color: "#E8F4EE" },
      ];

  const tZoom = resolveCueTime(cues, "zoom_in", duration * 0.22);
  const tMorph = resolveCueTime(cues, "doc_morph", duration * 0.42);
  const tRings = resolveCueTime(cues, "proximity_rings", duration * 0.58);
  const tStamp = resolveCueTime(cues, "stamp_slam", duration * 0.75);

  // Camera pan/zoom around target node
  const zoomP = easeInOutCubic((t - tZoom) / 1.4);
  const camScale = lerp(1.0, 1.12, zoomP);
  const targetNode = nodes[2] || nodes[0];
  const boardX = safeSide;
  const boardY = safeTop + (portrait ? 150 : 110);
  const boardW = width - safeSide * 2;
  const boardH = height - boardY - safeBottom - (portrait ? 80 : 40);

  const focusX = boardX + targetNode.x * boardW;
  const focusY = boardY + targetNode.y * boardH;

  // Editorial "breathing" camera: a slow deterministic drift keeps the print
  // alive through held captions and the tail, so the poster frame never
  // freezes for more than a couple of seconds.
  const driftX = Math.sin((t / 4) * Math.PI) * 7;
  const driftY = Math.cos((t / 4.7) * Math.PI) * 4;

  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(
    lerp(-width * 0.5, -focusX * 0.35 - width * 0.325, zoomP) + driftX,
    lerp(-height * 0.5, -focusY * 0.35 - height * 0.325, zoomP) + driftY
  );

  // Draw board outer frame
  roughRect(ctx, boardX, boardY, boardW, boardH, stableRng("board-frame"), {
    fill: "rgba(255, 253, 247, 0.78)",
    stroke: PALETTE.ink,
    lineWidth: 3.5,
    roughness: 1.8,
  });

  // Draw hand-inked neighborhood/architecture blocks
  const blockW = Math.round(boardW * 0.34);
  const blockH = Math.round(boardH * 0.16);
  const centers = nodes.map((n) => ({
    ...n,
    cx: boardX + n.x * boardW,
    cy: boardY + n.y * boardH,
  }));

  // Connecting arrows between blocks
  ctx.save();
  ctx.strokeStyle = PALETTE.mutedInk;
  ctx.lineWidth = 3;
  for (let i = 0; i < centers.length - 1; i++) {
    const a = centers[i];
    const b = centers[i + 1];
    roughLine(ctx, a.cx, a.cy, b.cx, b.cy, stableRng(`arrow:${a.id}:${b.id}`), 1.5);
  }
  ctx.restore();

  for (const n of centers) {
    roughRect(ctx, n.cx - blockW * 0.5, n.cy - blockH * 0.5, blockW, blockH, stableRng(`node:${n.id}`), {
      fill: n.color || PALETTE.card,
      stroke: PALETTE.ink,
      lineWidth: 3,
      roughness: 1.6,
    });
    ctx.save();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 ${portrait ? 30 : 24}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(n.label, n.cx, n.cy);
    ctx.restore();
  }

  // Doc-card -> map-pin morph moving from node 0 to target node
  const morphP = easeInOutCubic((t - tMorph) / 1.2);
  if (t >= tMorph - 0.1) {
    const px = lerp(centers[0].cx, centers[2].cx, morphP);
    const py = lerp(centers[0].cy, centers[2].cy, morphP);
    const cardW = lerp(74, 28, morphP);
    const cardH = lerp(92, 28, morphP);
    roughRect(ctx, px - cardW * 0.5, py - cardH * 0.5, cardW, cardH, stableRng("morph"), {
      fill: PALETTE.blue,
      stroke: PALETTE.ink,
      lineWidth: 3,
      roughness: 1.2,
    });
  }

  // Proximity rings around target node
  if (t >= tRings) {
    const ringP = easeOutCubic((t - tRings) / 1.0);
    for (let k = 1; k <= 3; k++) {
      const r = k * (portrait ? 58 : 48) * ringP;
      ctx.save();
      ctx.globalAlpha = Math.max(0.18, 0.8 - k * 0.2);
      roughCircle(ctx, centers[2].cx, centers[2].cy, r, stableRng(`ring:${k}`), {
        stroke: PALETTE.sage,
        lineWidth: 3,
        roughness: 1.3,
      });
      ctx.restore();
    }
  }

  // Rubber-stamp slam
  if (t >= tStamp) {
    const slamP = easeOutCubic((t - tStamp) / 0.28);
    const scale = lerp(2.1, 1.0, slamP);
    ctx.save();
    ctx.translate(centers[2].cx, centers[2].cy - (portrait ? 110 : 75));
    ctx.rotate(-0.14);
    ctx.scale(scale, scale);
    ctx.globalAlpha = clamp01(slamP * 1.4);
    const sw = portrait ? 340 : 280;
    const sh = portrait ? 86 : 70;
    roughRect(ctx, -sw * 0.5, -sh * 0.5, sw, sh, stableRng("stamp"), {
      fill: "rgba(214, 69, 58, 0.12)",
      stroke: PALETTE.accent,
      lineWidth: 5,
      roughness: 1.8,
    });
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `900 ${portrait ? 44 : 36}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(stampText, 0, 2);
    ctx.restore();
  }

  ctx.restore();

  // Chapter breadcrumb pill & headline inside safe zone
  ctx.save();
  const pillW = Math.min(boardW, portrait ? 420 : 360);
  const pillH = portrait ? 52 : 44;
  roughRect(ctx, safeSide, safeTop, pillW, pillH, stableRng("pill"), {
    fill: PALETTE.ink,
    stroke: PALETTE.ink,
    lineWidth: 2,
    roughness: 1.0,
  });
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `700 ${portrait ? 24 : 20}px ui-monospace, monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(chapter, safeSide + 20, safeTop + pillH * 0.5);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 ${portrait ? 52 : 44}px ui-serif, Georgia, serif`;
  ctx.textBaseline = "top";
  ctx.fillText(title, safeSide, safeTop + pillH + 18);
  ctx.restore();

  // Lower-safe caption bar (strictly above 9:16 bottom safe zone)
  if (caption) {
    ctx.save();
    const capY = height - safeBottom - (portrait ? 24 : 16);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `700 ${portrait ? 34 : 28}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(caption, width * 0.5, capY);
    ctx.restore();
  }
}
