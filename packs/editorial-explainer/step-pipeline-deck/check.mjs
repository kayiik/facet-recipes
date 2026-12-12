// check.mjs — static + deterministic-render checks for step-pipeline-deck.
//
//   node --test packs/editorial-explainer/step-pipeline-deck/check.mjs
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
  const ctx = {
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
  let dashOffset = 0;
  Object.defineProperty(ctx, "lineDashOffset", {
    get() { return dashOffset; },
    set(v) { dashOffset = v; rec("lineDashOffset", [v]); },
  });
  return ctx;
}

const STEPS = [
  { id: "step_1", label: "Read", detail: "Parse" },
  { id: "step_2", label: "Label", detail: "Tag" },
  { id: "step_3", label: "Chunk", detail: "Split" },
  { id: "step_4", label: "Index", detail: "Store" },
];

function render(t, { cues = [], props = { steps: STEPS }, rng } = {}) {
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

const paths = (calls) => calls.filter((c) =>
  ["moveTo", "lineTo", "quadraticCurveTo", "arc"].includes(c.name)
).map((c) => [c.name, ...c.args]);

const iconTop = (calls) => {
  const icon = calls.find((c) =>
    c.name === "fillRect" && c.args[2] === 44 && c.args[3] === 56 && c.args[4] === "#FFF3D6"
  );
  assert.ok(icon, "document icon was not drawn");
  return icon.args[1];
};

const expectedSlotTop = (i) => {
  const height = recipe.meta.height;
  const safeTop = Math.ceil(height * 0.14);
  const safeBottom = Math.round(height * 0.2);
  const areaY = safeTop + 150;
  const areaH = height - areaY - safeBottom;
  const gap = 28;
  const cardH = Math.floor((areaH - gap * (STEPS.length - 1)) / STEPS.length);
  return areaY + i * (cardH + gap) + 28;
};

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

describe("step-pipeline-deck checks", () => {
  it("recipe.json names this recipe and the canvas-frame contract", () => {
    assert.equal(manifest.id, "step-pipeline-deck");
    assert.equal(manifest.contract, "canvas-frame");
    assert.equal(manifest.entry, "src/index.mjs");
  });

  it("accepts the {version, cues:[...]} envelope and a plain array", () => {
    const envelope = { version: "1.0", cues: [{ id: "step_1", start_sec: 1.5 }] };
    assert.equal(recipe.cueList(envelope).length, 1);
    assert.equal(recipe.cueList([{ id: "x", start_sec: 0 }]).length, 1);
    assert.equal(recipe.cueList(null).length, 0);
  });

  it("does not consume the harness per-frame rng", () => {
    assert.deepEqual(render(1.2, { rng: () => 0 }), render(1.2, { rng: () => 1 }));
  });

  it("keeps dashed-slot geometry fixed between frames", () => {
    // Both frames are before the first default step cue, so every slot is
    // static; only per-frame rng use could move the stroke jitter.
    assert.deepEqual(paths(render(0)), paths(render(0.1)));
  });

  it("glides the document icon between slots instead of snapping", () => {
    const cues = {
      version: "1.0",
      cues: [
        { id: "step_1", start_sec: 0 },
        { id: "step_2", start_sec: 1 },
        { id: "step_3", start_sec: 2 },
        { id: "step_4", start_sec: 3 },
      ],
    };
    const slot0 = expectedSlotTop(0);
    const slot1 = expectedSlotTop(1);
    assert.ok(Math.abs(iconTop(render(0.5, { cues })) - slot0) < 0.5, "icon should hold at slot 1");
    const mid = iconTop(render(1.05, { cues }));
    assert.ok(mid > slot0 + 1 && mid < slot1 - 1, `icon should be between slots, saw ${mid}`);
    assert.ok(Math.abs(iconTop(render(1.6, { cues })) - slot1) < 0.5, "icon should settle at slot 2");
  });

  it("uses a module-local PRNG and no unseeded RNG, clock or network", () => {
    assert.match(src, /stableRng\(/);
    assert.doesNotMatch(src, /export function renderFrame\(ctx, \{[^}]*\brng\b/);
    assert.doesNotMatch(src, /Math\.random\s*\(/);
    assert.doesNotMatch(src, /\bDate\.now\b/);
    assert.doesNotMatch(src, /\bfetch\s*\(/);
    assert.doesNotMatch(src, /https?:\/\//);
  });

  it("standard props: beats + title at duration=12, frames differ at 25%/75% (#100)", () => {
    const props = { title: "Long Form Title", beats: ["Alpha beat", "Beta beat", "Gamma beat", "Delta beat"] };
    const at = (t) => {
      const ctx = mockCtx();
      recipe.renderFrame(ctx, { t, duration: 12, width: 1080, height: 1920, props, cues: [] });
      return ctx.calls;
    };
    const texts = (calls) => calls.filter((c) => c.name === "fillText").map((c) => c.args[0]);
    assert.ok(texts(at(3)).includes("Long Form Title"));
    const titleCall = at(3).find((c) => c.name === "fillText" && c.args[0] === "Long Form Title");
    assert.ok(titleCall.args[2] >= 0.14 * 1920, `title baseline ${titleCall.args[2]} in overlay band`);
    assert.ok(texts(at(3)).some((x) => String(x).includes("Alpha")));
    assert.ok(texts(at(9)).some((x) => String(x).includes("Gamma")));
    assert.notDeepEqual(at(3), at(9));
    for (const name of ["duration", "durationSeconds", "title", "subtitle", "beats", "footer"]) {
      assert.ok(manifest.props_schema.properties[name], `missing standard prop ${name}`);
    }
  });

  it("ambient motion moves the opening and closing holds at 65s (#8)", () => {
    // 8 steps at 65s: first reveal at 9.1s, last at ~50.6s. Frames inside
    // both holds must differ — marching-ants dash offset + progress fill
    // in the opening hold, active-card bob + progress in the closing hold.
    const steps = Array.from({ length: 8 }, (_, i) => ({
      id: `step_${i + 1}`, label: `Step ${i + 1}`, detail: `Detail ${i + 1}`,
    }));
    const at = (t) => {
      const ctx = mockCtx();
      recipe.renderFrame(ctx, { t, duration: 65, width: 1280, height: 720, props: { steps }, cues: [] });
      return ctx.calls;
    };
    assert.notDeepEqual(at(1), at(2), "opening hold is static");
    assert.notDeepEqual(at(60), at(61), "closing hold is static");
    const dash = (calls) => calls.find((c) => c.name === "lineDashOffset")?.args[0];
    assert.notEqual(dash(at(1)), dash(at(1.5)), "slot dashes do not march");
    // Progress fill (height 6) grows with t/duration across the whole film.
    const fillW = (calls) => calls
      .filter((c) => c.name === "fillRect" && c.args[3] === 6)
      .at(-1).args[2];
    assert.ok(fillW(at(60)) > fillW(at(30)) && fillW(at(30)) > fillW(at(1)),
      "progress fill does not track t/duration");
  });

  it("never emits NaN or non-finite canvas arguments", () => {
    for (const t of [0, 0.1, 1.05, 3, 8, 15.999]) {
      assertFiniteArgs(render(t));
    }
  });
});
