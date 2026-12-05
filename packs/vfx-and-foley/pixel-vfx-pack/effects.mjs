// 20 seeded pixel VFX effects.
//
// Every effect is a pure function of (frame, t, seed): particle positions
// are computed analytically from time, never integrated across frames, so
// rendering the same frame twice always produces identical pixels — the
// canvas-frame determinism check depends on this.
//
// Randomness comes from two RNGs, both seeded, never Math.random():
// - `rng` — the layout RNG, seeded from the render seed only. It is
//   identical on every frame of a render, so scatter points stay put and
//   particles animate smoothly instead of teleporting. (The harness
//   re-seeds its own rng per frame, so drawing layout from it would
//   strobe at 30 Hz.)
// - `frameRng` — the harness's per-frame RNG, kept only where
//   frame-to-frame jitter is intentional (glitch-slice).
//
// There is no Date, or network access anywhere in this file.
//
// All drawing is fillRect pixels on the 2d context: crisp retro squares at
// any scale, and a mock context can record the calls for the spill/seam/RNG
// checks in check.mjs.
export const EFFECTS = [
  { id: "burst-radial", title: "Radial burst", summary: "Pixels explode outward from the centre." },
  { id: "burst-ring", title: "Expanding ring", summary: "A pixel ring grows from the centre." },
  { id: "sparkle-field", title: "Sparkle field", summary: "Stars twinkle across the whole frame." },
  { id: "sparkle-trail", title: "Sparkle trail", summary: "A comet trail of sparkles sweeps across." },
  { id: "wipe-left", title: "Wipe left", summary: "A pixel wall sweeps left to right." },
  { id: "wipe-up", title: "Wipe up", summary: "A pixel wall sweeps bottom to top." },
  { id: "wipe-diagonal", title: "Diagonal wipe", summary: "A pixel wall sweeps diagonally." },
  { id: "wipe-checker", title: "Checker wipe", summary: "A checkerboard reveals the frame." },
  { id: "pixel-rain", title: "Pixel rain", summary: "Pixel drops fall and splash." },
  { id: "pixel-rise", title: "Pixel rise", summary: "Ember pixels rise and fade." },
  { id: "confetti-burst", title: "Confetti burst", summary: "Confetti squares burst and flutter down." },
  { id: "star-burst", title: "Star burst", summary: "Four-point star sparkles pop in sequence." },
  { id: "glitch-slice", title: "Glitch slice", summary: "Horizontal pixel slices offset and settle." },
  { id: "scan-sweep", title: "Scan sweep", summary: "A scan line sweeps with a fading trail." },
  { id: "dot-matrix", title: "Dot matrix", summary: "A dot grid pulses in a travelling wave." },
  { id: "pixel-explosion", title: "Pixel explosion", summary: "Square particles explode with gravity." },
  { id: "ember-drift", title: "Ember drift", summary: "Embers drift sideways and fade." },
  { id: "snow-pixels", title: "Pixel snow", summary: "Pixel snowflakes fall and settle." },
  { id: "wave-dots", title: "Wave dots", summary: "Dots ride a travelling sine wave." },
  { id: "cross-spark", title: "Cross spark", summary: "Plus-shaped sparkles flash on a grid." },
];

export const PALETTES = {
  warm: ["#ff6b35", "#f7c548", "#ff9f1c", "#e63946", "#ffd166"],
  cool: ["#4cc9f0", "#4361ee", "#7209b7", "#80ed99", "#bde0fe"],
  neutral: ["#f8f9fa", "#adb5bd", "#6c757d", "#343a40", "#dee2e6"],
  mono: ["#ffffff", "#cccccc", "#888888", "#444444", "#111111"],
};

function px(ctx, x, y, s, color) {
  // Zero-size rects paint nothing; skip them so the recorded calls never
  // contain a degenerate rect at a frame edge.
  const size = Math.round(s);
  if (size <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), size, size);
}

// rect draws a non-square pixel block (glitch slices, scan lines, star arms).
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOut(v) {
  return 1 - (1 - v) * (1 - v);
}

function easeInOut(v) {
  return v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2;
}

// FNV-1a hash of a seed string -> uint32, then mulberry32: the same
// deterministic pair the harness uses, so a layout RNG seeded here
// matches the recipe's seed exactly.
function hashSeed32(str) {
  const s = String(str ?? "pixel-vfx-pack");
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Render-stable layout RNG: seeded from the render seed only, so the
// same seed always draws the same layout on every frame.
export function stableRng(seed) {
  return mulberry32(hashSeed32(seed));
}

// The render seed, in precedence order: the props seed (what the user
// asked for), the harness seed, then the recipe default.
export function layoutSeed(o) {
  return o.props?.seed || o.seed || "pixel-vfx-pack";
}

// Seeded points inside the frame, fixed for the whole render: the same
// seed always draws the same layout.
function scatter(rng, n, w, h) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push({ x: rng() * w, y: rng() * h, s: 2 + rng() * 8, c: rng() });
  return pts;
}

const effects = {
  "burst-radial"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const cx = w / 2, cy = h / 2, p = easeOut(clamp01(o.t / o.duration));
    const pts = scatter(rng, 90, w, h);
    for (const pt of pts) {
      const dx = pt.x - cx, dy = pt.y - cy, d = Math.hypot(dx, dy) || 1;
      const dist = d * (0.15 + 0.85 * p);
      px(ctx, cx + (dx / d) * dist, cy + (dy / d) * dist, pt.s * (1 - p * 0.4), o.palette[Math.floor(pt.c * o.palette.length)]);
    }
  },
  "burst-ring"(ctx, o) {
    const { width: w, height: h } = o;
    const cx = w / 2, cy = h / 2, p = easeOut(clamp01(o.t / o.duration));
    const r = Math.min(w, h) * 0.45 * p;
    const n = 72;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = 6 + 10 * (1 - p);
      px(ctx, cx + Math.cos(a) * r - s / 2, cy + Math.sin(a) * r - s / 2, s, o.palette[i % o.palette.length]);
    }
  },
  "sparkle-field"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const pts = scatter(rng, 140, w, h);
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const tw = 0.5 + 0.5 * Math.sin(o.t * 6 + i * 1.7);
      if (tw < 0.25) continue;
      const s = pt.s * tw;
      px(ctx, pt.x, pt.y, s, o.palette[Math.floor(pt.c * o.palette.length)]);
      if (s > 5) px(ctx, pt.x - s, pt.y + s / 2, s / 2, o.palette[0]);
    }
  },
  "sparkle-trail"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const p = clamp01(o.t / o.duration);
    const headX = w * (0.1 + 0.8 * p), headY = h * (0.5 + 0.2 * Math.sin(p * Math.PI * 2));
    const pts = scatter(rng, 60, w, h);
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const age = clamp01(1 - ((headX - pt.x) / (w * 0.35)));
      if (pt.x > headX || age <= 0) continue;
      // The sine wobble can push a sparkle 12px past the top/bottom edge;
      // pin it inside the frame instead of painting off-canvas.
      const sy = Math.max(0, Math.min(h - 1, pt.y + Math.sin(pt.x * 0.02 + o.t * 4) * 12));
      px(ctx, pt.x, sy, pt.s * age, o.palette[Math.floor(pt.c * o.palette.length)]);
    }
    px(ctx, headX - 6, headY - 6, 12, o.palette[1]);
  },
  "wipe-left"(ctx, o) {
    const { width: w, height: h } = o;
    const p = easeInOut(clamp01(o.t / o.duration));
    const cell = 24, edge = w * p;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < edge; x += cell) {
        px(ctx, x, y, cell - 2, o.palette[((x + y) / cell) % o.palette.length | 0]);
      }
    }
  },
  "wipe-up"(ctx, o) {
    const { width: w, height: h } = o;
    const p = easeInOut(clamp01(o.t / o.duration));
    const cell = 24, edge = h * (1 - p);
    for (let y = edge; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        px(ctx, x, y, cell - 2, o.palette[((x + y) / cell) % o.palette.length | 0]);
      }
    }
  },
  "wipe-diagonal"(ctx, o) {
    const { width: w, height: h } = o;
    const p = easeInOut(clamp01(o.t / o.duration));
    const cell = 28, edge = (w + h) * p;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        if (x + y < edge) px(ctx, x, y, cell - 2, o.palette[((x + y) / cell) % o.palette.length | 0]);
      }
    }
  },
  "wipe-checker"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const p = clamp01(o.t / o.duration);
    const cell = 48;
    let i = 0;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const on = ((x / cell + y / cell) % 2 === 0) ? p * 2 : Math.max(0, p * 2 - 1);
        if (on >= 0.5) px(ctx, x, y, cell - 2, o.palette[i++ % o.palette.length]);
      }
    }
  },
  "pixel-rain"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const pts = scatter(rng, 80, w, h);
    for (const pt of pts) {
      const speed = 300 + pt.s * 40;
      const y = (pt.y + o.t * speed) % h;
      px(ctx, pt.x, y, pt.s, o.palette[Math.floor(pt.c * o.palette.length)]);
      // Trail pixel below the drop — only when it stays inside the frame.
      if (y + pt.s + 2 < h) px(ctx, pt.x, y + pt.s + 2, pt.s / 2, o.palette[0]);
    }
  },
  "pixel-rise"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const pts = scatter(rng, 70, w, h);
    for (const pt of pts) {
      const speed = 120 + pt.s * 20;
      // y lands in (0, h]; pin the top edge so a rise starting exactly
      // on the boundary never paints a rect fully below the frame, and
      // pin the sideways sway inside the frame too.
      const y = Math.max(0, Math.min(h - 1, h - ((pt.y + o.t * speed) % h)));
      const x = Math.max(0, Math.min(w - 1, pt.x + Math.sin(o.t * 2 + pt.x) * 8));
      const fade = clamp01(1 - o.t / o.duration + 0.4);
      if (fade <= 0.05) continue;
      px(ctx, x, y, pt.s * fade, o.palette[Math.floor(pt.c * o.palette.length)]);
    }
  },
  "confetti-burst"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const cx = w / 2, cy = h * 0.35, p = clamp01(o.t / o.duration);
    const pts = scatter(rng, 110, w, h);
    for (const pt of pts) {
      const vx = (pt.x / w - 0.5) * 900, vy = -260 - pt.s * 30;
      const x = cx + vx * p * 0.9 + Math.sin(p * 9 + pt.s) * 14 * p;
      const y = cy + vy * p * 0.9 + 620 * p * p;
      if (y > h + 20) continue;
      px(ctx, x, y, pt.s, o.palette[Math.floor(pt.c * o.palette.length)]);
    }
  },
  "star-burst"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const pts = scatter(rng, 26, w, h);
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const start = (i / pts.length) * 0.7;
      const p = easeOut(clamp01((o.t / o.duration - start) / 0.3));
      if (p <= 0) continue;
      const s = pt.s * 2 * p;
      const c = o.palette[Math.floor(pt.c * o.palette.length)];
      rect(ctx, pt.x - s, pt.y - s / 4, s * 2, s / 2, c);
      rect(ctx, pt.x - s / 4, pt.y - s, s / 2, s * 2, c);
    }
  },
  "glitch-slice"(ctx, o) {
    const { width: w, height: h } = o;
    // Deliberate per-frame jitter: slice offsets are meant to jump
    // every frame, so this is the one effect that reads the harness's
    // per-frame RNG instead of the stable layout RNG.
    const rng = o.frameRng || o.rng;
    const p = clamp01(o.t / o.duration);
    const rows = 14, rh = h / rows;
    const amp = 90 * (1 - p);
    for (let r = 0; r < rows; r++) {
      const shift = (rng() - 0.5) * 2 * amp * (r % 2 === 0 ? 1 : -1);
      const c = o.palette[r % o.palette.length];
      for (let x = 0; x < w; x += 18) {
        const sx = x + shift;
        if (sx + 16 <= 0 || sx >= w) continue;
        rect(ctx, sx, r * rh, 16, rh - 2, c);
      }
    }
  },
  "scan-sweep"(ctx, o) {
    const { width: w, height: h } = o;
    const p = clamp01(o.t / o.duration);
    const y = h * p;
    for (let i = 0; i < 6; i++) {
      const trail = y - i * 14;
      if (trail < 0) continue;
      rect(ctx, 0, trail, w, 3, o.palette[i % o.palette.length]);
    }
  },
  "dot-matrix"(ctx, o) {
    const { width: w, height: h } = o;
    const cell = 36;
    for (let y = cell / 2; y < h; y += cell) {
      for (let x = cell / 2; x < w; x += cell) {
        const wave = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 4 - o.t * 5 + (y / h) * 2);
        const s = 4 + wave * 12;
        px(ctx, x - s / 2, y - s / 2, s, o.palette[Math.floor(wave * (o.palette.length - 1))]);
      }
    }
  },
  "pixel-explosion"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const cx = w / 2, cy = h / 2, p = clamp01(o.t / o.duration);
    const pts = scatter(rng, 100, w, h);
    for (const pt of pts) {
      const ang = pt.c * Math.PI * 2, speed = 260 + pt.s * 60;
      const x = cx + Math.cos(ang) * speed * p;
      const y = cy + Math.sin(ang) * speed * p + 420 * p * p;
      if (x < -20 || x > w + 20 || y > h + 20) continue;
      px(ctx, x, y, pt.s * (1 - p * 0.5), o.palette[Math.floor(pt.c * o.palette.length)]);
    }
  },
  "ember-drift"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const pts = scatter(rng, 60, w, h);
    for (const pt of pts) {
      const x = (pt.x + o.t * (40 + pt.s * 12)) % w;
      // The sideways sway can push an ember 10px past the top/bottom edge.
      const y = Math.max(0, Math.min(h - 1, pt.y + Math.sin(o.t * 1.5 + pt.x * 0.01) * 10));
      px(ctx, x, y, pt.s, o.palette[Math.floor(pt.c * o.palette.length)]);
    }
  },
  "snow-pixels"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const pts = scatter(rng, 90, w, h);
    for (const pt of pts) {
      const speed = 60 + pt.s * 14;
      const y = (pt.y + o.t * speed) % h;
      const x = pt.x + Math.sin(o.t * 1.2 + pt.y * 0.05) * 16;
      px(ctx, x, y, pt.s, "#ffffff");
    }
  },
  "wave-dots"(ctx, o) {
    const { width: w, height: h } = o;
    const n = 48;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * w;
      const y = h / 2 + Math.sin(i * 0.45 - o.t * 6) * h * 0.22;
      const s = 8 + 6 * Math.sin(i * 0.45 - o.t * 6 + 1);
      px(ctx, x - s / 2, y - s / 2, s, o.palette[i % o.palette.length]);
    }
  },
  "cross-spark"(ctx, o) {
    const { width: w, height: h, rng } = o;
    const cell = 120;
    for (let y = cell / 2; y < h; y += cell) {
      for (let x = cell / 2; x < w; x += cell) {
        const ph = rng() * Math.PI * 2;
        const tw = 0.5 + 0.5 * Math.sin(o.t * 5 + ph);
        if (tw < 0.4) continue;
        const s = 10 + tw * 22;
        const c = o.palette[Math.floor(rng() * o.palette.length)];
        rect(ctx, x - s, y - s / 4, s * 2, s / 2, c);
        rect(ctx, x - s / 4, y - s, s / 2, s * 2, c);
      }
    }
  },
};

// drawEffect renders one effect. `o` carries frame, t, duration, fps,
// width, height, rng (seeded per frame by the harness) and props. Unknown
// effects fall back to burst-radial so a typo degrades instead of failing
// the render.
//
// Layout randomness never comes from the harness's per-frame rng: the
// effects below draw their scatter points from a layout RNG seeded from
// the render seed only, so particles hold their positions across frames.
// The harness rng is passed through as `frameRng` for the one effect
// (glitch-slice) where per-frame jitter is intentional.
export function drawEffect(ctx, o) {
  const fn = effects[o.effect] || effects["burst-radial"];
  fn(ctx, { ...o, rng: stableRng(layoutSeed(o)), frameRng: o.rng });
}

export function effectIds() {
  return EFFECTS.map((e) => e.id);
}
