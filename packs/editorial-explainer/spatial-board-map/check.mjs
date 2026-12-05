// check.mjs — static + deterministic-render checks for spatial-board-map.
//
//   node --test packs/editorial-explainer/spatial-board-map/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as recipe from "./src/index.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(dir, "src", "index.mjs"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));

function mockCtx() {
  const calls = [];
  const rec = (name, args) => calls.push({ name, args });
  return {
    calls,
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    save() { rec("save", []); },
    restore() { rec("restore", []); },
    translate(...a) { rec("translate", a); },
    scale(...a) { rec("scale", a); },
    rotate(...a) { rec("rotate", a); },
    setLineDash(a) { rec("setLineDash", [a]); },
    beginPath() { rec("beginPath", []); },
    closePath() { rec("closePath", []); },
    moveTo(...a) { rec("moveTo", a); },
    lineTo(...a) { rec("lineTo", a); },
    quadraticCurveTo(...a) { rec("quadraticCurveTo", a); },
    arc(...a) { rec("arc", a); },
    stroke() { rec("stroke", [this.lineWidth]); },
    fill() { rec("fill", []); },
    fillRect(x, y, w, h) { rec("fillRect", [x, y, w, h, this.fillStyle]); },
    clearRect(...a) { rec("clearRect", a); },
    fillText(text, x, y) { rec("fillText", [text, x, y]); },
    measureText(text) { return { width: String(text).length * 12 }; },
  };
}

function render(t, { cues = [], props = {}, rng } = {}) {
  const ctx = mockCtx();
  recipe.renderFrame(ctx, {
    t,
    duration: recipe.meta.duration,
    width: recipe.meta.width,
    height: recipe.meta.height,
    props,
    cues,
    ...(rng ? { rng } : {}),
  });
  return ctx.calls;
}

const speckles = (calls) => calls.filter((c) => c.name === "fillRect" && c.args[2] === 2 && c.args[3] === 2);

function assertFiniteArgs(calls) {
  const walk = (value, where) => {
    if (typeof value === "number") {
      assert.ok(Number.isFinite(value), `non-finite number at ${where}: ${value}`);
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${where}[${i}]`));
    } else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) walk(v, `${where}.${k}`);
    }
  };
  for (const c of calls) walk(c.args, c.name);
}

describe("spatial-board-map checks", () => {
  it("recipe.json names this recipe and the canvas-frame contract", () => {
    assert.equal(manifest.id, "spatial-board-map");
    assert.equal(manifest.contract, "canvas-frame");
    assert.equal(manifest.entry, "src/index.mjs");
    assert.equal(manifest.pack, "editorial-explainer");
  });

  it("accepts the {version, cues:[...]} envelope and a plain array", () => {
    const envelope = { version: "1.0", cues: [{ id: "zoom_in", start_sec: 1.5 }] };
    assert.equal(recipe.cueList(envelope).length, 1);
    assert.equal(recipe.cueList([{ id: "x", start_sec: 0 }]).length, 1);
    assert.equal(recipe.cueList(null).length, 0);
  });

  it("does not consume the harness per-frame rng", () => {
    // The runner reseeds its injected rng every frame. Passing wildly
    // different rngs at the same t must not change a single draw call.
    assert.deepEqual(render(2.5, { rng: () => 0 }), render(2.5, { rng: () => 1 }));
  });

  it("keeps paper speckles in the same place on every frame", () => {
    const a = speckles(render(0));
    const b = speckles(render(8));
    assert.ok(a.length >= 180, `expected 180 speckles, saw ${a.length}`);
    assert.deepEqual(a.slice(0, 180), b.slice(0, 180));
  });

  it("uses a module-local PRNG and no unseeded RNG, clock or network", () => {
    assert.match(src, /stableRng\(/);
    assert.doesNotMatch(src, /export function renderFrame\(ctx, \{[^}]*\brng\b/);
    assert.doesNotMatch(src, /Math\.random\s*\(/);
    assert.doesNotMatch(src, /\bDate\.now\b/);
    assert.doesNotMatch(src, /\bfetch\s*\(/);
    assert.doesNotMatch(src, /https?:\/\//);
  });

  it("renders a portrait frame without throwing", () => {
    assert.ok(render(1).length > 0);
  });

  it("never emits NaN or non-finite canvas arguments", () => {
    for (const t of [0, 1, 5.628, 8.933, 12, 17.999]) {
      assertFiniteArgs(render(t));
    }
  });
});
