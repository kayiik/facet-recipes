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

function waveform(props, renderDuration) {
  const sound = soundIds().includes(props.sound) ? props.sound : "whoosh";
  const seed = typeof props.seed === "string" && props.seed ? props.seed : "procedural-foley";
  // Standard duration prop (facet#100): synthesize at the requested
  // length instead of the sound's fixed default, so a 12s render is a
  // 12s sound, not a 2s sound stretched over a 12s picture.
  const requested = Number(props.duration || props.durationSeconds || renderDuration || 0);
  const duration = requested > 0 ? requested : DEFAULT_DURATIONS[sound];
  const key = `${sound}:${seed}:${duration}`;
  if (!cache || cache.key !== key) {
    cache = { key, samples: synthesize(sound, { seed, duration }) };
  }
  return { samples: cache.samples, sound, duration };
}

export async function init(ctx, o) {
  waveform(o.props || {}, o.duration);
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
  const props = o.props || {};
  const { samples, sound, duration } = waveform(props, o.duration);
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
  // Title + opt-in subtitle/footer (facet#100): the baked
  // "procedural foley — Ns — seed …" line is gone unless asked for.
  ctx.fillStyle = "#f8f9fa";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText(props.title || sound, 80, Math.max(120, Math.ceil(h * 0.14)));
  if (props.subtitle || props.footer) {
    ctx.font = "32px sans-serif";
    ctx.fillStyle = "#adb5bd";
    ctx.fillText(props.subtitle || props.footer, 80, Math.max(120, Math.ceil(h * 0.14)) + 50);
  }
  drawContentProps(ctx, { ...o, props: { ...props, title: "", subtitle: "", footer: "" } }, { ink: "#f8f9fa", panel: "rgba(16,16,24,0.72)" });
  void duration;
  // Playhead follows t.
  const px = (o.t / o.duration) * w;
  ctx.fillStyle = "#ff6b35";
  ctx.fillRect(Math.round(px) - 2, 0, 4, h);
}
