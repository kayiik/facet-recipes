// check.mjs — static + deterministic-render checks for whiteboard-sketch.
//
//   node --test packs/editorial-explainer/whiteboard-sketch/check.mjs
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

describe("whiteboard-sketch checks", () => {
  it("recipe.json names this recipe and the canvas-frame contract", () => {
    assert.equal(manifest.id, "whiteboard-sketch");
    assert.equal(manifest.contract, "canvas-frame");
    assert.equal(manifest.entry, "src/index.mjs");
  });

  it("accepts the {version, cues:[...]} envelope and a plain array", () => {
    const envelope = { version: "1.0", cues: [{ id: "c1", start_sec: 1.5 }] };
    assert.equal(recipe.cueList(envelope).length, 1);
    assert.equal(recipe.cueList([{ id: "x", start_sec: 0 }]).length, 1);
    assert.equal(recipe.cueList(null).length, 0);
  });

  it("does not consume the harness per-frame rng", () => {
    assert.deepEqual(render(2, { rng: () => 0 }), render(2, { rng: () => 1 }));
  });

  it("restores the 5px connector width after a 3px leader line", () => {
    // By t=5 callouts 1 and 2 have drawn a main connector and a leader.
    // The widths must alternate 3 (leader) then 5 (next main), not stay 3.
    const widths = render(5).filter((c) => c.name === "stroke").map((c) => c.args[0]);
    assert.ok(widths.length >= 3, `expected several strokes, saw ${widths.length}`);
    const restored = widths.some((w, i) => w === 3 && widths[i + 1] === 5);
    assert.ok(restored, `connector width was not restored: [${widths.join(", ")}]`);
  });

  it("uses a module-local PRNG and no unseeded RNG, clock or network", () => {
    assert.match(src, /stableRng\(/);
    assert.doesNotMatch(src, /export function renderFrame\(ctx, \{[^}]*\brng\b/);
    assert.doesNotMatch(src, /Math\.random\s*\(/);
    assert.doesNotMatch(src, /\bDate\.now\b/);
    assert.doesNotMatch(src, /\bfetch\s*\(/);
    assert.doesNotMatch(src, /https?:\/\//);
  });

  it("never emits NaN or non-finite canvas arguments", () => {
    for (const t of [0, 1, 3, 6, 9, 11.999]) {
      assertFiniteArgs(render(t));
    }
  });
});
