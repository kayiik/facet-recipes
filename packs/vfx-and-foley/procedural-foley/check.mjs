// check.mjs — determinism, WAV validity and peak checks for
// procedural-foley. Runs without a browser.
//
//   node --test packs/vfx-and-foley/procedural-foley/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { synthesize, encodeWav, soundIds, DEFAULT_DURATIONS, SAMPLE_RATE } from "./foley.mjs";
import { renderFrame, meta } from "./recipe.mjs";

describe("procedural-foley checks", () => {
  it("has exactly 6 sounds", () => {
    assert.equal(soundIds().length, 6);
  });

  for (const sound of soundIds()) {
    it(`${sound}: synthesizes at the default duration`, () => {
      const samples = synthesize(sound, { seed: "check" });
      const want = Math.round(DEFAULT_DURATIONS[sound] * SAMPLE_RATE);
      assert.equal(samples.length, want);
    });
    it(`${sound}: same seed gives byte-identical WAVs`, () => {
      const a = encodeWav(synthesize(sound, { seed: "check" }));
      const b = encodeWav(synthesize(sound, { seed: "check" }));
      assert.deepEqual(a, b);
    });
    it(`${sound}: different seeds give different WAVs`, () => {
      const a = encodeWav(synthesize(sound, { seed: "a" }));
      const b = encodeWav(synthesize(sound, { seed: "b" }));
      assert.notDeepEqual(a, b);
    });
    it(`${sound}: peak normalises to -1 dBFS (0.89) and never clips`, () => {
      const samples = synthesize(sound, { seed: "check" });
      let peak = 0;
      for (const v of samples) peak = Math.max(peak, Math.abs(v));
      assert.ok(peak > 0.5, `${sound}: suspiciously quiet (peak ${peak})`);
      assert.ok(peak <= 0.89 + 1e-6, `${sound}: peak ${peak} exceeds -1 dBFS`);
    });
    it(`${sound}: WAV header is valid 16-bit PCM mono`, () => {
      const wav = encodeWav(synthesize(sound, { seed: "check" }));
      const text = (off, len) => String.fromCharCode(...wav.subarray(off, off + len));
      const view = new DataView(wav.buffer);
      assert.equal(text(0, 4), "RIFF");
      assert.equal(text(8, 4), "WAVE");
      assert.equal(text(12, 4), "fmt ");
      assert.equal(view.getUint16(20, true), 1);
      assert.equal(view.getUint16(22, true), 1);
      assert.equal(view.getUint32(24, true), SAMPLE_RATE);
      assert.equal(view.getUint16(34, true), 16);
      assert.equal(text(36, 4), "data");
    });
  }

  it("recipe meta matches the canvas contract", () => {
    assert.equal(meta.width, 1920);
    assert.equal(meta.height, 1080);
    assert.equal(meta.fps, 30);
    assert.ok(meta.duration > 0);
  });

  it("renderFrame draws the waveform deterministically", () => {
    const calls = [];
    const ctx = {
      fillStyle: "",
      fillRect(x, y, w, h) { calls.push([Math.round(x), Math.round(y), Math.round(w), Math.round(h)]); },
      fillText(text) { calls.push(["text", text]); },
      save() {}, restore() {}, measureText(t) { return { width: String(t).length * 10 }; },
    };
    const opts = { frame: 30, t: 1, duration: 2, fps: 30, width: 1920, height: 1080, props: { sound: "whoosh" }, rng: () => 0.5, canvas: {} };
    renderFrame(ctx, opts);
    const first = [...calls];
    calls.length = 0;
    renderFrame(ctx, opts);
    assert.deepEqual(calls, first);
    assert.ok(calls.length > 100, "waveform drew too few bars");
  });

  it("standard props: duration=12 synthesizes 12s, custom title, no baked footer (#100)", () => {
    const texts = [];
    const ctx = {
      fillStyle: "",
      fillRect() {},
      fillText(text) { texts.push(text); },
      save() {}, restore() {}, measureText(t) { return { width: String(t).length * 10 }; },
    };
    renderFrame(ctx, { frame: 90, t: 3, duration: 12, fps: 30, width: 1920, height: 1080, props: { sound: "whoosh", duration: 12, title: "Custom Title", beats: ["first", "second"] }, rng: () => 0.5, canvas: {} });
    assert.ok(texts.includes("Custom Title"), `title missing: ${texts}`);
    assert.ok(!texts.some((x) => String(x).includes("procedural foley —")), "baked footer label still drawn");
    // 25% of 12s shows the first beat; 75% the second.
    assert.ok(texts.includes("first"));
    texts.length = 0;
    renderFrame(ctx, { frame: 270, t: 9, duration: 12, fps: 30, width: 1920, height: 1080, props: { sound: "whoosh", duration: 12, title: "Custom Title", beats: ["first", "second"] }, rng: () => 0.5, canvas: {} });
    assert.ok(texts.includes("second"));
  });
});
