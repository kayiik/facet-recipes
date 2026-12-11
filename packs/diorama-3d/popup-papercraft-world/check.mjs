// check.mjs — standard long-form props (facet#100) for popup-papercraft-world.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as recipe from "./recipe.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));

function mockCtx() {
  const calls = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({ calls }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "measureText") return (t) => ({ width: String(t).length * 12 });
      if (prop === "createLinearGradient" || prop === "createRadialGradient") return () => gradient;
      return (...a) => calls.push([prop, ...a]);
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  return ctx;
}

describe("popup-papercraft-world standard props (#100)", () => {
  it("declares duration/title/subtitle/beats/footer", () => {
    for (const name of ["duration", "durationSeconds", "title", "subtitle", "beats", "footer"]) {
      assert.ok(manifest.props_schema.properties[name], `missing ${name}`);
    }
  });
  it("duration=12 with custom text: title present, beats sequence, frames differ at 25%/75%", async () => {
    const props = { title: "Pop-up Morning", beats: ["first beat", "second beat"] };
    const render = async (t) => {
      const ctx = mockCtx();
      let seed = 7;
      const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      await recipe.init(ctx, { width: 1920, height: 1080, fps: 24, duration: 12, props, rng });
      recipe.renderFrame(ctx, { frame: Math.round(t * 24), t, duration: 12, fps: 24, width: 1920, height: 1080, props, rng });
      return ctx.calls;
    };
    const texts = (calls) => calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
    const at25 = await render(3);
    const at75 = await render(9);
    assert.ok(texts(at25).includes("Pop-up Morning"));
    assert.ok(texts(at25).includes("first beat"));
    assert.ok(texts(at75).includes("second beat"));
    // Title baseline clears the top overlay band (>= 0.14h).
    const titleCall = at25.find((c) => c[0] === "fillText" && c[1] === "Pop-up Morning");
    assert.ok(titleCall[3] >= 0.14 * 1080, `title baseline ${titleCall[3]}`);
    assert.notDeepEqual(at25, at75);
  });
});
