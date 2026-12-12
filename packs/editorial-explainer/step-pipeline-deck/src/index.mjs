/**
 * step-pipeline-deck (canvas-frame)
 *
 * Empty numbered dashed slots -> gliding doc icon -> beat-synced illustrated
 * step cards (Read -> Label -> Chunk -> Index) + progress breadcrumb.
 *
 * Strictly deterministic: seeded rng() only, zero external network requests.
 */

export const meta = {
  id: "step-pipeline-deck",
  name: "Step Pipeline Deck",
  width: 1080,
  height: 1920,
  fps: 30,
  duration: 16,
  seed: "editorial-step-pipeline-v1",
};

const PALETTE = {
  paper: "#F7F2E7",
  ink: "#1F1D1A",
  muted: "#6B6257",
  card: "#FFFDF7",
  dashed: "#B8AE9B",
  colors: ["#2B5B84", "#3A7D5C", "#D99B26", "#D6453A"],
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

// Fresh PRNG per element, seeded from meta.seed: stroke jitter is identical
// on every frame even though the harness reseeds its per-frame rng.
function stableRng(label) {
  return mulberry32(hashString(`${meta.seed}:${label}`));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function roughBox(ctx, x, y, w, h, rng, { fill, stroke = PALETTE.ink, lineWidth = 3, dashed = false, dashOffset = 0 } = {}) {
  if (fill) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  if (dashed) {
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = dashOffset;
  }
  const j = () => (rng() - 0.5) * 2.4;
  ctx.beginPath();
  ctx.moveTo(x + j(), y + j());
  ctx.lineTo(x + w + j(), y + j());
  ctx.lineTo(x + w + j(), y + h + j());
  ctx.lineTo(x + j(), y + h + j());
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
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

  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);

  const title = props.title || "4-Step RAG Pipeline";
  const steps = Array.isArray(props.steps) && props.steps.length > 0
    ? props.steps
    : Array.isArray(props.beats) && props.beats.length > 0
      ? props.beats.map((beat, i) => ({ id: `step_${i + 1}`, label: String(beat), detail: "" }))
    : [
        { id: "step_1", label: "Read", detail: "Parse PDF & headings" },
        { id: "step_2", label: "Label", detail: "Attach section metadata" },
        { id: "step_3", label: "Chunk", detail: "Keep semantic units intact" },
        { id: "step_4", label: "Index", detail: "Embed & store vectors" },
      ];

  const stepTimes = steps.map((s, idx) =>
    cueTime(cues, s.id || `step_${idx + 1}`, (duration * 0.14) + idx * ((duration * 0.72) / steps.length))
  );

  let activeIdx = -1;
  for (let i = 0; i < stepTimes.length; i++) {
    if (t >= stepTimes[i]) activeIdx = i;
  }

  // Title & progress breadcrumb inside safe zone
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 ${portrait ? 54 : 44}px ui-serif, Georgia, serif`;
  ctx.textBaseline = "top";
  ctx.fillText(title, safeSide, safeTop);

  const crumbY = safeTop + (portrait ? 78 : 62);
  ctx.font = `700 ${portrait ? 22 : 18}px ui-monospace, monospace`;
  let cx = safeSide;
  steps.forEach((s, i) => {
    const label = `${i + 1}.${s.label.toUpperCase()}`;
    ctx.fillStyle = i <= activeIdx ? PALETTE.colors[i % PALETTE.colors.length] : PALETTE.muted;
    ctx.fillText(label, cx, crumbY);
    cx += ctx.measureText(label).width + (portrait ? 26 : 32);
  });
  ctx.restore();

  // Compute slot rectangles (vertical stack in 9:16, 2x2 or 4-col row in 16:9)
  const areaY = safeTop + (portrait ? 150 : 120);
  const areaW = width - safeSide * 2;
  const areaH = height - areaY - safeBottom;
  const gap = portrait ? 28 : 24;

  const rects = steps.map((_, i) => {
    if (portrait) {
      const cardH = Math.floor((areaH - gap * (steps.length - 1)) / steps.length);
      return { x: safeSide, y: areaY + i * (cardH + gap), w: areaW, h: cardH };
    }
    const cardW = Math.floor((areaW - gap * (steps.length - 1)) / steps.length);
    return { x: safeSide + i * (cardW + gap), y: areaY + 40, w: cardW, h: Math.min(380, areaH - 80) };
  });

  // Ambient motion for the whole duration (#8): reveals are spread over
  // 0.14-0.86 of the film, so at long-form durations the opening and
  // closing holds were static for 9-14s and failed the dead-air gate.
  // The deck now always moves, deterministically from t alone: a progress
  // fill under the breadcrumb tracks t/duration, unrevealed slots march
  // their dashes, and the active card gently bobs/pulses. Reveal times
  // and slot geometry are unchanged.
  const progressY = crumbY + (portrait ? 40 : 32);
  ctx.save();
  ctx.fillStyle = PALETTE.dashed;
  ctx.fillRect(safeSide, progressY, areaW, 6);
  ctx.fillStyle = PALETTE.colors[Math.max(0, activeIdx) % PALETTE.colors.length];
  ctx.fillRect(safeSide, progressY, areaW * clamp01(duration > 0 ? t / duration : 0), 6);
  ctx.restore();
  const dashOffset = -((t * 30) % 22);

  // Render dashed slots and revealed cards
  steps.forEach((s, i) => {
    const r = rects[i];
    const accent = PALETTE.colors[i % PALETTE.colors.length];
    const revealed = t >= stepTimes[i];
    if (!revealed) {
      roughBox(ctx, r.x, r.y, r.w, r.h, stableRng(`slot:${i}`), { stroke: PALETTE.dashed, lineWidth: 2.5, dashed: true, dashOffset });
      ctx.save();
      ctx.fillStyle = PALETTE.dashed;
      ctx.font = `700 ${portrait ? 40 : 32}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`0${i + 1}`, r.x + r.w * 0.5, r.y + r.h * 0.5);
      ctx.restore();
      return;
    }

    const p = easeOutBack((t - stepTimes[i]) / 0.45);
    // The active card bobs/pulses for as long as it is active, so the
    // closing hold after the last reveal keeps moving (#8).
    const ambient = i === activeIdx ? Math.sin((t / 2.4) * Math.PI * 2) : 0;
    ctx.save();
    ctx.translate(0, ambient * 4);
    ctx.translate(r.x + r.w * 0.5, r.y + r.h * 0.5);
    const pulse = 1 + ambient * 0.004;
    ctx.scale((0.92 + 0.08 * p) * pulse, (0.92 + 0.08 * p) * pulse);
    ctx.translate(-(r.x + r.w * 0.5), -(r.y + r.h * 0.5));

    roughBox(ctx, r.x, r.y, r.w, r.h, stableRng(`card:${i}`), { fill: PALETTE.card, stroke: PALETTE.ink, lineWidth: 3.5 });
    // Colored badge header
    const badgeW = portrait ? 76 : 64;
    const badgeH = portrait ? 48 : 40;
    roughBox(ctx, r.x + 24, r.y + 24, badgeW, badgeH, stableRng(`badge:${i}`), { fill: accent, stroke: PALETTE.ink, lineWidth: 2.5 });
    ctx.fillStyle = PALETTE.card;
    ctx.font = `800 ${portrait ? 26 : 22}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`0${i + 1}`, r.x + 24 + badgeW * 0.5, r.y + 24 + badgeH * 0.5);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 ${portrait ? 40 : 30}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const textX = portrait ? r.x + 120 : r.x + 24;
    const textY = portrait ? r.y + 26 : r.y + 84;
    ctx.fillText(s.label, textX, textY);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 ${portrait ? 28 : 22}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(s.detail || "", textX, textY + (portrait ? 52 : 42));
    ctx.restore();
  });

  // Gliding document icon: eases from the previous slot to the active one
  if (activeIdx >= 0) {
    const to = rects[activeIdx];
    const from = rects[Math.max(0, activeIdx - 1)];
    const travel = easeInOutCubic((t - stepTimes[activeIdx]) / 0.5);
    const insetX = portrait ? 74 : 54;
    const insetY = portrait ? 28 : 20;
    const iconX = lerp(from.x + from.w - insetX, to.x + to.w - insetX, travel);
    const iconY = lerp(from.y + insetY, to.y + insetY, travel);
    roughBox(ctx, iconX, iconY, 44, 56, stableRng("icon"), { fill: "#FFF3D6", stroke: PALETTE.ink, lineWidth: 2.5 });
  }
}
