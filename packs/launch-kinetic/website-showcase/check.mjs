// check.mjs — static checks for a hyperframes recipe. Runs without a
// browser; the render check is the HyperFrames CLI (see README).
//
//   node --test packs/launch-kinetic/website-showcase/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const config = JSON.parse(fs.readFileSync(path.join(dir, "hyperframes.json"), "utf8"));
const recipe = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));

describe("website-showcase checks", () => {
  it("recipe.json names this recipe and the hyperframes contract", () => {
    assert.equal(recipe.id, "website-showcase");
    assert.equal(recipe.contract, "hyperframes");
    assert.equal(recipe.entry, "index.html");
  });
  it("index.html has a root composition with dimensions and duration", () => {
    assert.match(html, /data-composition-id="root"/);
    assert.match(html, /data-duration="8"/);
    assert.match(html, /data-width="1920"/);
    assert.match(html, /data-height="1080"/);
  });
  it("GSAP comes from the local vendor path Facet provides", () => {
    assert.match(html, /src="\.\/assets\/vendor\/gsap\.min\.js"/);
  });
  it("no external URLs, no unseeded RNG, no wall clock in the page", () => {
    assert.doesNotMatch(html, /https?:\/\//);
    assert.doesNotMatch(html, /Math\.random/);
    assert.doesNotMatch(html, /Date\.now/);
    assert.doesNotMatch(html, /fetch\s*\(/);
  });
  it("timeline is paused and driven per frame", () => {
    assert.match(html, /gsap\.timeline\(\{\s*paused:\s*true\s*\}\)/);
    assert.match(html, /window\.__timelines\["root"\] = tl/);
  });
  it("hyperframes.json has the scaffold paths", () => {
    assert.equal(config.paths.assets, "assets");
    assert.equal(config.paths.blocks, "compositions");
  });
  it("three callouts are anchored in the page", () => {
    assert.equal((html.match(/id="callout-\d"/g) || []).length, 3);
  });
});
