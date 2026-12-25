import assert from "node:assert/strict";
import { test } from "node:test";
import { init, renderFrame } from "./recipe.mjs";

test("subject follows the palette and all text stays opaque over a light panel", async () => {
  const strokes = [];
  const text = [];
  const ctx = new Proxy({
    globalAlpha: 1,
    measureText: (value) => ({ width: value.length * 12 }),
    stroke() { strokes.push(this.strokeStyle); },
    fillRect(x, y, width, height) {
      this.background = { x, y, width, height, paint: [this.globalAlpha, this.fillStyle] };
    },
    fillText(value, x, y) {
      const panel = this.background;
      const covered = x >= panel.x && x < panel.x + panel.width && y >= panel.y && y < panel.y + panel.height;
      text.push([value, this.globalAlpha, this.fillStyle, covered && panel.paint]);
    },
  }, {
    get: (state, key) => state[key] ?? (() => {}),
  });
  const frame = { width: 640, height: 360, duration: 6 };
  await init(ctx, { ...frame, rng: () => 0.5 });

  for (const [palette, t, ink] of [
    ["day", 3, "#211d18"],
    ["night", 3, "#f3ecdc"],
    ["day-night", 0.5, "#211d18"],
    ["day-night", 3.6, "#f3ecdc"],
    ["day-night", 5, "#211d18"],
  ]) {
    strokes.length = 0;
    text.length = 0;
    renderFrame(ctx, {
      ...frame, t,
      props: { palette, title: "Walk", subtitle: "Across the hills", beats: ["Step"], footer: "Ink" },
    });

    assert.ok(strokes.length > 1, "both ground and walker are drawn");
    assert.deepEqual([...new Set(strokes)], [ink]);
    assert.deepEqual(text, ["Walk", "Across the hills", "Step", "Ink"].map(
      (value) => [value, 1, "#23201c", [1, "rgba(247,242,230,0.88)"]],
    ));
  }
});
