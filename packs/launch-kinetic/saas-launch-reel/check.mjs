// check.mjs — static checks for a Remotion recipe. Runs without a
// browser; the render check is the Remotion CLI (see README).
//
//   node --test packs/launch-kinetic/saas-launch-reel/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const tsx = fs.readFileSync(path.join(dir, "LaunchReel.tsx"), "utf8");
const recipe = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));

describe("saas-launch-reel checks", () => {
  it("recipe.json names this recipe and the remotion contract", () => {
    assert.equal(recipe.id, "saas-launch-reel");
    assert.equal(recipe.contract, "remotion");
    assert.equal(recipe.entry, "LaunchReel.tsx");
  });
  it("registers a composition with the recipe id and metadata", () => {
    assert.match(tsx, /id="saas-launch-reel"/);
    assert.match(tsx, /calculateMetadata/);
    assert.match(tsx, /durationInFrames/);
  });
  it("registers its root so Remotion CLI can render the entry directly", () => {
    // facet's video_compose runs `remotion render <stagedEntry> <id>`,
    // which requires the entry to call registerRoot(...).
    assert.match(tsx, /registerRoot\(SaasLaunchReelComposition\)/);
  });
  it("all motion comes from the frame; no unseeded RNG, clock or network", () => {
    assert.match(tsx, /useCurrentFrame\(\)/);
    assert.doesNotMatch(tsx, /Math\.random/);
    assert.doesNotMatch(tsx, /Date\.now/);
    assert.doesNotMatch(tsx, /new Date\(/);
    assert.doesNotMatch(tsx, /fetch\s*\(/);
    assert.doesNotMatch(tsx, /https?:\/\//);
  });
  it("randomness, if any, uses Remotion's seeded random()", () => {
    assert.doesNotMatch(tsx, /Math\.random/);
    assert.match(tsx, /random\(`\$\{seed\}/);
  });
  it("has three acts timed across 12 seconds", () => {
    assert.match(tsx, /Act 1: 0–4s/);
    assert.match(tsx, /Act 2: 4–8s/);
    assert.match(tsx, /Act 3: 8–12s/);
  });
  it("act 1 holds at full opacity before fading out at the end of the act", () => {
    assert.match(tsx, /interpolate\(seconds, \[3\.4, 4\], \[1, 0\]/);
    assert.doesNotMatch(tsx, /interpolate\(seconds, \[0, 4\], \[1, 0\]/);
  });
  it("uses no web fonts", () => {
    assert.doesNotMatch(tsx, /@remotion\/google-fonts/);
    assert.doesNotMatch(tsx, /fonts\.googleapis/);
  });
});
