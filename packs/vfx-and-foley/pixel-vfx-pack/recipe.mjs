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

export function renderFrame(ctx, o) {
  const props = o.props || {};
  const effect = EFFECTS.some((e) => e.id === props.effect) ? props.effect : "burst-radial";
  const paletteName = PALETTES[props.palette] ? props.palette : "warm";
  const palette = PALETTES[paletteName];
  const background = typeof props.background === "string" && props.background ? props.background : "#0b0b12";
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, o.width, o.height);
  drawEffect(ctx, { ...o, effect, palette });
}
