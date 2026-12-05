// check.mjs — spill / seam / RNG checks for pixel-vfx-pack, in the style
// of pixelfx's tools/check.mjs. Runs without a browser: effects draw into
// a mock 2d context that records every fillRect, and the checks run on the
// recorded calls.
//
//   node --test packs/vfx-and-foley/pixel-vfx-pack/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { drawEffect, EFFECTS, PALETTES } from "./effects.mjs";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(seed, frame) {
  const str = String(seed) + ":" + String(frame);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mockCtx() {
  const calls = [];
  return {
    calls,
    fillStyle: "#000",
    fillRect(x, y, w, h) {
      calls.push({ x, y, w, h, color: this.fillStyle });
    },
    clearRect() {},
    save() {},
    restore() {},
  };
}

function renderCalls(effect, { frame = 0, t = 1, seed = "pixel-vfx-pack", width = 1920, height = 1080 } = {}) {
  const ctx = mockCtx();
  drawEffect(ctx, {
    effect, frame, t, duration: 4, fps: 30, width, height,
    // The harness seeds its rng per frame; drawEffect must ignore that
    // for layout and derive a render-stable RNG from `seed` instead.
    rng: mulberry32(hashSeed(seed, frame)),
    seed,
    props: {},
    palette: PALETTES.warm,
  });
  return ctx.calls;
}

// The 11 effects whose particle layout comes from scatter(): their base
// points must not move between frames — only time-driven motion may.
const SCATTER_EFFECTS = new Set([
  "burst-radial", "sparkle-field", "sparkle-trail", "pixel-rain",
  "pixel-rise", "confetti-burst", "star-burst", "pixel-explosion",
  "ember-drift", "snow-pixels", "cross-spark",
]);

describe("pixel-vfx-pack checks", () => {
  it("has exactly 20 effects with unique ids", () => {
    assert.equal(EFFECTS.length, 20);
    assert.equal(new Set(EFFECTS.map((e) => e.id)).size, 20);
  });

  for (const { id } of EFFECTS) {
    it(`${id}: draws something at t=1`, () => {
      assert.ok(renderCalls(id).length > 0, `${id} drew nothing`);
    });
    it(`${id}: no spill — every rect intersects the frame and stays within 100px of it`, () => {
      for (const c of renderCalls(id, { t: 2 })) {
        // The canvas clips anything outside the frame, so a rect may
        // legitimately start off-frame (glitch slices, rising embers).
        // What must never happen is a runaway coordinate or a rect that
        // misses the frame entirely.
        assert.ok(c.x + c.w > 0 && c.y + c.h > 0, `${id}: rect at ${c.x},${c.y} misses the frame`);
        assert.ok(c.x < 1920 && c.y < 1080, `${id}: rect at ${c.x},${c.y} misses the frame`);
        assert.ok(c.x >= -100 && c.y >= -100, `${id}: rect at ${c.x},${c.y} is runaway`);
        assert.ok(c.x + c.w <= 2020 && c.y + c.h <= 1180, `${id}: rect ends at ${c.x + c.w},${c.y + c.h}`);
      }
    });
    it(`${id}: RNG determinism — same seed and frame draw identically`, () => {
      assert.deepEqual(renderCalls(id, { frame: 30, t: 1 }), renderCalls(id, { frame: 30, t: 1 }));
    });
    it(`${id}: different seeds draw differently`, () => {
      // Only effects that read rng() can differ by seed: the analytic
      // ones (ring, wipes, scan, dot-matrix, wave-dots) are pure
      // functions of time and correctly ignore the seed.
      const seedSensitive = new Set([
        "burst-radial", "sparkle-field", "sparkle-trail", "pixel-rain",
        "pixel-rise", "confetti-burst", "star-burst", "glitch-slice",
        "pixel-explosion", "ember-drift", "snow-pixels", "cross-spark",
      ]);
      if (!seedSensitive.has(id)) return;
      assert.notDeepEqual(renderCalls(id, { seed: "a" }), renderCalls(id, { seed: "b" }));
    });
    it(`${id}: particle layout is stable across consecutive frames`, () => {
      if (!SCATTER_EFFECTS.has(id)) return;
      // t=0 for both frames, so only the layout RNG can move particles.
      // Before the fix the layout came from the harness's per-frame rng
      // and every particle teleported at 30 Hz; now it comes from the
      // render seed, so frame 0 and frame 1 draw identically.
      assert.deepEqual(
        renderCalls(id, { frame: 0, t: 0 }),
        renderCalls(id, { frame: 1, t: 0 }),
        `${id}: layout changed between frame 0 and frame 1`,
      );
    });
  }

  it("wipe effects cover the frame at the end (no seam)", () => {
    for (const id of ["wipe-left", "wipe-up", "wipe-diagonal", "wipe-checker"]) {
      const calls = renderCalls(id, { t: 4 });
      const covered = new Set();
      for (const c of calls) {
        for (let x = Math.max(0, Math.floor(c.x / 24)); x < Math.ceil((c.x + c.w) / 24); x++) {
          for (let y = Math.max(0, Math.floor(c.y / 24)); y < Math.ceil((c.y + c.h) / 24); y++) {
            covered.add(`${x},${y}`);
          }
        }
      }
      // A full wipe must touch at least 90% of the 24px grid.
      const cells = Math.ceil(1920 / 24) * Math.ceil(1080 / 24);
      assert.ok(covered.size >= cells * 0.9, `${id}: only ${covered.size}/${cells} cells covered`);
    }
  });
});
