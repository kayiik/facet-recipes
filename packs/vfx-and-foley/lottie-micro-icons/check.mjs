// check.mjs — player determinism and keyframe checks for
// lottie-micro-icons. Runs without a browser (mock SVG elements).
//
//   node --test packs/vfx-and-foley/lottie-micro-icons/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ICONS, FRAME_COUNT, iconById } from "./icons.mjs";
import { createPlayer, interpolateKeys, transformString } from "./player.mjs";

function mockEl() {
  const attrs = {};
  return {
    attrs,
    setAttribute(k, v) { attrs[k] = v; },
    getAttribute(k) { return attrs[k]; },
  };
}

describe("lottie-micro-icons checks", () => {
  it("has 12 icons with unique ids", () => {
    assert.equal(ICONS.length, 12);
    assert.equal(new Set(ICONS.map((i) => i.id)).size, 12);
  });

  for (const icon of ICONS) {
    it(`${icon.id}: keyframes are ordered and cover the loop`, () => {
      assert.ok(icon.paths.length > 0, "no paths");
      assert.ok(icon.keys.length >= 2, "fewer than 2 keyframes");
      assert.equal(icon.keys[0].frame, 0);
      assert.equal(icon.keys[icon.keys.length - 1].frame, FRAME_COUNT);
      for (let i = 1; i < icon.keys.length; i++) {
        assert.ok(icon.keys[i].frame > icon.keys[i - 1].frame, "keyframes out of order");
      }
      for (const key of icon.keys) {
        assert.ok(key.scale > 0 && key.scale <= 1.5, `scale ${key.scale} out of range`);
        assert.ok(key.opacity >= 0 && key.opacity <= 1, `opacity ${key.opacity} out of range`);
      }
    });
    it(`${icon.id}: goToAndStop is deterministic and clamps`, () => {
      const el = mockEl();
      const player = createPlayer(el, icon);
      assert.equal(player.getDuration(), FRAME_COUNT);
      const a = player.goToAndStop(12);
      const first = { ...el.attrs };
      player.goToAndStop(12);
      assert.deepEqual(el.attrs, first);
      assert.equal(a.frame, 12);
      player.goToAndStop(-5);
      assert.equal(player.getFrame(), 0);
      player.goToAndStop(999);
      assert.equal(player.getFrame(), FRAME_COUNT);
    });
  }

  it("interpolateKeys interpolates linearly between keys", () => {
    const keys = [
      { frame: 0, scale: 0, rotate: 0, x: 0, y: 0, opacity: 0 },
      { frame: 10, scale: 1, rotate: 90, x: 10, y: 0, opacity: 1 },
    ];
    const mid = interpolateKeys(keys, 5);
    assert.equal(mid.scale, 0.5);
    assert.equal(mid.rotate, 45);
    assert.equal(mid.x, 5);
    assert.equal(mid.opacity, 0.5);
    assert.deepEqual(interpolateKeys(keys, 0), { frame: 0, scale: 0, rotate: 0, x: 0, y: 0, opacity: 0 });
  });

  it("transformString is stable for the same keyframe", () => {
    const kf = { scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 };
    assert.equal(transformString(kf), transformString(kf));
    // Scale pivots around the icon centre (12, 12), not the origin.
    assert.match(transformString(kf), /translate\(12\.00 12\.00\) rotate\(0\.00\) scale\(1\.000\) translate\(-12 -12\)/);
  });

  it("iconById finds icons and returns null for unknown ids", () => {
    assert.equal(iconById("play").title, "Play");
    assert.equal(iconById("nope"), null);
  });

  it("index.html registers its paused timeline with HyperFrames", () => {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    assert.match(html, /data-composition-id="root"/);
    assert.match(html, /src="\.\/assets\/vendor\/gsap\.min\.js"/);
    assert.match(html, /gsap\.timeline\(\{\s*paused:\s*true\s*\}\)/);
    assert.match(html, /window\.__timelines\["root"\] = tl/);
    assert.doesNotMatch(html, /Math\.random/);
    assert.doesNotMatch(html, /Date\.now/);
  });
});
