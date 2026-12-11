// popup-papercraft-world — canvas-frame recipe.
// Original code: a hinged cardstock diorama that unfolds on the card —
// side flaps swing open, a house and trees pop up — with a tilt-shift
// macro-lens treatment (soft top/bottom bands + vignette) and a gentle
// camera sway. All coordinates scale from the 1920x1080 design size so
// the composition holds at any render size. Pure function of
// (frame, seed, props).
export const meta = {
  id: "popup-papercraft-world",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 6,
  seed: "popup-1",
};

const KRAFT = "#d9b380";
const KRAFT_DARK = "#b98d54";
const CARD = "#f3e3c2";
const RED = "#c65a3c";
const GREEN = "#5d7d4a";
const GREEN_DARK = "#47603a";

let confetti = [];

function smooth(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export async function init(ctx, o) {
  confetti = [];
  for (let i = 0; i < 60; i++) {
    confetti.push({
      x: o.rng() * o.width, y: o.rng() * o.height * 0.5,
      s: 5 + o.rng() * 9, c: ["#c65a3c", "#5d7d4a", "#e8c53a", "#2e5fa3"][Math.floor(o.rng() * 4)],
      ph: o.rng() * Math.PI * 2,
    });
  }
}

// A hinged flap: a quad whose far edge swings out with the fold angle.
// w is signed: negative swings left from the hinge, positive right.
function drawFlap(ctx, hingeX, hingeY, w, h, angle, color) {
  const lift = Math.sin(angle) * h * 0.55;
  const squish = Math.cos(angle) * 0.55 + 0.45;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(hingeX, hingeY);
  ctx.lineTo(hingeX + w * squish, hingeY - lift);
  ctx.lineTo(hingeX + w * squish, hingeY + h - lift * 0.4);
  ctx.lineTo(hingeX, hingeY + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(46,38,32,0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTree(ctx, x, baseY, h, open, S) {
  const rise = h * smooth(open * 1.2 - 0.2);
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(x - 7 * S, baseY - rise * 0.32, 14 * S, rise * 0.32);
  ctx.fillStyle = GREEN;
  ctx.beginPath();
  ctx.moveTo(x, baseY - rise);
  ctx.lineTo(x - 52 * S, baseY - rise * 0.34);
  ctx.lineTo(x + 52 * S, baseY - rise * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = GREEN_DARK;
  ctx.beginPath();
  ctx.moveTo(x, baseY - rise * 0.78);
  ctx.lineTo(x - 38 * S, baseY - rise * 0.34);
  ctx.lineTo(x + 38 * S, baseY - rise * 0.34);
  ctx.closePath();
  ctx.fill();
}

function drawHouse(ctx, x, baseY, w, h, open, S) {
  const rise = smooth(open * 1.2 - 0.1);
  const bh = h * rise;
  ctx.fillStyle = "#fbf3e2";
  ctx.fillRect(x - w / 2, baseY - bh, w, bh);
  ctx.strokeStyle = "rgba(46,38,32,0.4)";
  ctx.lineWidth = 3 * S;
  ctx.strokeRect(x - w / 2, baseY - bh, w, bh);
  // Roof.
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 18 * S, baseY - bh);
  ctx.lineTo(x, baseY - bh - 92 * S * rise);
  ctx.lineTo(x + w / 2 + 18 * S, baseY - bh);
  ctx.closePath();
  ctx.fill();
  // Door + windows.
  ctx.fillStyle = "#2e2620";
  ctx.fillRect(x - 16 * S, baseY - 64 * S * rise, 32 * S, 64 * S * rise);
  ctx.fillStyle = "#9ec7e8";
  ctx.fillRect(x - w / 2 + 26 * S, baseY - bh + 26 * S, 44 * S, 44 * S);
  ctx.fillRect(x + w / 2 - 70 * S, baseY - bh + 26 * S, 44 * S, 44 * S);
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
  const open = smooth(p / 0.45); // unfolds over the first 45% of the clip
  const sway = props.sway === false ? 0 : Math.sin(t * 0.5) * 8 * (width / 1920);
  // Scale vs the 1920x1080 design size (aspect is fixed 16:9).
  const S = width / 1920;

  // Card geometry, relative to the frame.
  const cardX = width * 0.1875;
  const cardY = height * 0.215;
  const cardW = width * 0.625;
  const cardH = height * 0.593;
  const groundY = cardY + cardH * 0.76;

  // Tabletop.
  ctx.fillStyle = "#e9dcc0";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#dcc9a4";
  ctx.fillRect(0, height * 0.72, width, height * 0.28);

  ctx.save();
  ctx.translate(sway, 0);

  // Card shadow + card.
  ctx.fillStyle = "rgba(46,38,32,0.25)";
  roundRect(ctx, cardX + 12 * S, cardY + 20 * S, cardW, cardH, 26 * S);
  ctx.fill();
  ctx.fillStyle = CARD;
  roundRect(ctx, cardX, cardY, cardW, cardH, 26 * S);
  ctx.fill();
  ctx.strokeStyle = KRAFT_DARK;
  ctx.lineWidth = 4 * S;
  ctx.stroke();

  // Ground strip on the card.
  ctx.fillStyle = "#b5c99a";
  ctx.fillRect(cardX + 32 * S, groundY - 30 * S, cardW - 64 * S, cardH * 0.24);

  // Hinged side flaps: left swings left, right swings right.
  const flapAngle = open * 1.15;
  const flapH = cardH * 0.66;
  drawFlap(ctx, cardX + 32 * S, cardY + 68 * S, -190 * S, flapH, flapAngle, KRAFT);
  drawFlap(ctx, cardX + cardW - 32 * S, cardY + 68 * S, 190 * S, flapH, flapAngle, KRAFT);

  // Pop-up scenery.
  drawTree(ctx, cardX + cardW * 0.19, groundY, 260 * S, open, S);
  drawTree(ctx, cardX + cardW * 0.78, groundY, 210 * S, open, S);
  drawHouse(ctx, cardX + cardW * 0.5, groundY, 300 * S, 300 * S, open, S);

  // Confetti drifting down as the card opens.
  for (const c of confetti) {
    const fall = ((t * 60 + c.ph * 40) % (height * 0.7)) * open;
    ctx.fillStyle = c.c;
    ctx.globalAlpha = 0.85 * open;
    ctx.save();
    ctx.translate(c.x + Math.sin(t + c.ph) * 14 * S, 120 * S + fall);
    ctx.rotate(Math.sin(t * 2 + c.ph) * 0.9);
    ctx.fillRect((-c.s * S) / 2, (-c.s * S) / 4, c.s * S, (c.s * S) / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Tilt-shift: soft bright bands top and bottom, focus in the middle.
  const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.24);
  topGrad.addColorStop(0, "rgba(243,236,220,0.85)");
  topGrad.addColorStop(1, "rgba(243,236,220,0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, height * 0.24);
  const botGrad = ctx.createLinearGradient(0, height * 0.76, 0, height);
  botGrad.addColorStop(0, "rgba(243,236,220,0)");
  botGrad.addColorStop(1, "rgba(243,236,220,0.85)");
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, height * 0.76, width, height * 0.24);

  // Vignette.
  const vig = ctx.createRadialGradient(width / 2, height / 2, height * 0.36, width / 2, height / 2, height * 0.85);
  vig.addColorStop(0, "rgba(46,38,32,0)");
  vig.addColorStop(1, "rgba(46,38,32,0.28)");
  ctx.fillStyle = vig;
  drawContentProps(ctx, o, { ink: "#2e2620" });
  ctx.fillRect(0, 0, width, height);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
