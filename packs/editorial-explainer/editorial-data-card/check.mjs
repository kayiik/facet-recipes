// check.mjs — static checks for a Remotion recipe. Runs without a
// browser; the render check is the Remotion CLI.
//
//   node --test packs/editorial-explainer/editorial-data-card/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const tsx = fs.readFileSync(path.join(dir, "src", "index.tsx"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));
const schema = JSON.parse(fs.readFileSync(path.join(dir, "props.schema.json"), "utf8"));

describe("editorial-data-card checks", () => {
  it("recipe.json names this recipe and the remotion contract", () => {
    assert.equal(manifest.id, "editorial-data-card");
    assert.equal(manifest.contract, "remotion");
    assert.equal(manifest.entry, "src/index.tsx");
    assert.equal(manifest.pack, "editorial-explainer");
  });

  it("registers a composition with the recipe id and metadata", () => {
    assert.match(tsx, /<Composition/);
    assert.match(tsx, /id="editorial-data-card"/);
    assert.match(tsx, /calculateMetadata/);
    assert.match(tsx, /durationInFrames/);
  });

  it("registers its root so the Remotion CLI can render the entry directly", () => {
    assert.match(tsx, /registerRoot\(EditorialDataCardComposition\)/);
  });

  it("all motion comes from the frame; no unseeded RNG, clock or network", () => {
    assert.match(tsx, /useCurrentFrame\(\)/);
    assert.doesNotMatch(tsx, /Math\.random/);
    assert.doesNotMatch(tsx, /Date\.now/);
    assert.doesNotMatch(tsx, /new Date\(/);
    assert.doesNotMatch(tsx, /fetch\s*\(/);
    assert.doesNotMatch(tsx, /https?:\/\//);
  });

  it("supports both 9:16 and 16:9 through width/height props", () => {
    for (const key of ["width", "height", "fps", "durationSeconds"]) {
      assert.ok(schema.properties[key], `props.schema.json is missing ${key}`);
    }
    assert.match(tsx, /height > width/);
  });

  it("does not depend on web fonts", () => {
    assert.doesNotMatch(tsx, /@remotion\/google-fonts/);
    assert.doesNotMatch(tsx, /fonts\.googleapis/);
  });
});
