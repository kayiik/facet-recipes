// procedural-foley — canvas-frame recipe.
//
// The sound itself is synthesized by foley.mjs (pure JS, seeded, offline).
// This entry draws the waveform of the selected sound as a canvas
// visualization: the playhead follows t, so the picture stays in sync with
// the WAV the CLI writes for the same (sound, seed).
//
// The waveform is computed once in init() and cached by (sound, seed,
// duration): renderFrame stays a pure function of frame, and re-rendering
// a frame always draws identical pixels.
import { synthesize, soundIds, DEFAULT_DURATIONS, SAMPLE_RATE } from "./foley.mjs";

export const meta = {
  id: "procedural-foley",
  name: "Procedural Foley",
  width: 1920,
  height: 1080,
  fps: 30,
  duration: 2,
  seed: "procedural-foley",
};

let cache = null;

function waveform(props) {
  const sound = soundIds().includes(props.sound) ? props.sound : "whoosh";
  const seed = typeof props.seed === "string" && props.seed ? props.seed : "procedural-foley";
  const duration = DEFAULT_DURATIONS[sound];
  const key = `${sound}:${seed}:${duration}`;
  if (!cache || cache.key !== key) {
    cache = { key, samples: synthesize(sound, { seed, duration }) };
  }
  return { samples: cache.samples, sound, duration };
}

export async function init(ctx, o) {
  waveform(o.props || {});
}

export function renderFrame(ctx, o) {
  const props = o.props || {};
  const { samples, sound, duration } = waveform(props);
  const { width: w, height: h } = o;
  ctx.fillStyle = "#101018";
  ctx.fillRect(0, 0, w, h);
  // Waveform.
  const midY = h * 0.55, amp = h * 0.32;
  const step = Math.max(1, Math.floor(samples.length / w));
  ctx.fillStyle = "#4cc9f0";
  for (let x = 0; x < w; x++) {
    const idx = Math.min(samples.length - 1, x * step);
    const v = samples[idx];
    const bar = Math.max(2, Math.abs(v) * amp);
    ctx.fillRect(x, midY - bar, 1, bar * 2);
  }
  // Title + sound name.
  ctx.fillStyle = "#f8f9fa";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText(sound, 80, 120);
  ctx.font = "32px sans-serif";
  ctx.fillStyle = "#adb5bd";
  ctx.fillText(`procedural foley — ${duration}s — seed ${props.seed || "procedural-foley"}`, 80, 170);
  // Playhead follows t.
  const px = (o.t / o.duration) * w;
  ctx.fillStyle = "#ff6b35";
  ctx.fillRect(Math.round(px) - 2, 0, 4, h);
}
