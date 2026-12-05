// check.mjs — static checks for a Remotion recipe. Runs without a
// browser; the render check is the Remotion CLI (see README).
//
//   node --test packs/launch-kinetic/quick-vertical-hook/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const tsx = fs.readFileSync(path.join(dir, "QuickHook.tsx"), "utf8");
const recipe = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));

describe("quick-vertical-hook checks", () => {
  it("recipe.json names this recipe, the remotion contract and 9:16 only", () => {
    assert.equal(recipe.id, "quick-vertical-hook");
    assert.equal(recipe.contract, "remotion");
    assert.equal(recipe.entry, "QuickHook.tsx");
    assert.deepEqual(recipe.shapes, ["9:16"]);
  });
  it("registers a 1080x1920 composition with the recipe id", () => {
    assert.match(tsx, /id="quick-vertical-hook"/);
    assert.match(tsx, /width=\{1080\}/);
    assert.match(tsx, /height=\{1920\}/);
    assert.match(tsx, /calculateMetadata/);
  });
  it("registers its root so Remotion CLI can render the entry directly", () => {
    // facet's video_compose runs `remotion render <stagedEntry> <id>`,
    // which requires the entry to call registerRoot(...).
    assert.match(tsx, /registerRoot\(QuickHookComposition\)/);
  });
  it("progress bar uses the real reel length, not a hardcoded 6s", () => {
    assert.match(tsx, /durationInFrames \/ fps/);
    assert.doesNotMatch(tsx, /interpolate\(seconds, \[0, 6\]/);
  });
  it("all motion comes from the frame; no unseeded RNG, clock or network", () => {
    assert.match(tsx, /useCurrentFrame\(\)/);
    assert.doesNotMatch(tsx, /Math\.random/);
    assert.doesNotMatch(tsx, /Date\.now/);
    assert.doesNotMatch(tsx, /new Date\(/);
    assert.doesNotMatch(tsx, /fetch\s*\(/);
    assert.doesNotMatch(tsx, /https?:\/\//);
  });
  it("text stays inside the 9:16 safe zone", () => {
    // Hook block starts at 16% height, beats at 48%, progress bar at 94%.
    assert.match(tsx, /top: height \* 0\.16/);
    assert.match(tsx, /top: height \* 0\.48/);
    assert.match(tsx, /bottom: height \* 0\.06/);
  });
  it("uses no web fonts", () => {
    assert.doesNotMatch(tsx, /@remotion\/google-fonts/);
    assert.doesNotMatch(tsx, /fonts\.googleapis/);
  });
});
