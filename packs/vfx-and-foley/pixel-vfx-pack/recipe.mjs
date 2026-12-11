// pixel-vfx-pack — canvas-frame recipe.
//
// Entry contract (kayiik/facet#33): export meta, export renderFrame.
// The harness injects a per-frame seeded rng() and a stopped clock, and
// forbids Math.random() and network access. renderFrame must be a pure
// function of (frame, t, props, rng): no mutable cross-frame state, so
// re-rendering a frame always produces identical pixels.
import { drawEffect, PALETTES, EFFECTS } from "./effects.mjs";

export const meta = {
  id: "pixel-vfx-pack",
  name: "Pixel VFX Pack",
  width: 1920,
  height: 1080,
  fps: 30,
  duration: 4,
  seed: "pixel-vfx-pack",
};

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
  const props = o.props || {};
  const effect = EFFECTS.some((e) => e.id === props.effect) ? props.effect : "burst-radial";
  const paletteName = PALETTES[props.palette] ? props.palette : "warm";
  const palette = PALETTES[paletteName];
  const background = typeof props.background === "string" && props.background ? props.background : "#0b0b12";
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, o.width, o.height);
  // Seed precedence: the props seed the user asked for, the harness seed,
  // then the recipe default — drawEffect turns it into the render-stable
  // layout RNG, so props.seed actually drives the render.
  // Frame 0 is the poster (facet#89): draw the settled early pose
  // instead of the blank t=0 burst origin.
  const t = o.t > 0 ? o.t : o.duration * 0.08;
  drawEffect(ctx, { ...o, t, effect, palette, seed: props.seed || o.seed || meta.seed });
}  drawContentProps(ctx, o, { ink: "#f8f9fa", panel: "rgba(11,11,18,0.72)" });

