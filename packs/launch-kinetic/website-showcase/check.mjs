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
    assert.match(html, /window\.__timelines\["root"\] = root/);
  });
  it("hyperframes.json has the scaffold paths", () => {
    assert.equal(config.paths.assets, "assets");
    assert.equal(config.paths.blocks, "compositions");
  });
  it("three callouts are anchored in the page", () => {
    assert.equal((html.match(/id="callout-\d"/g) || []).length, 3);
  });
  it("all text meets the 28px-at-1080p floor (0.1.2)", () => {
    // The objective layout gate fails any text block under 28px at
    // 1080p; 0.1.1 had the URL at 20, CTA at 26, cards at 22/19 and
    // callouts at 24.
    const sizes = [...html.matchAll(/font-size: (\d+)px/g)].map((m) => Number(m[1]));
    assert.ok(sizes.length >= 6, `expected text sizes, got ${sizes}`);
    assert.ok(Math.min(...sizes) >= 28, `smallest text ${Math.min(...sizes)}px < 28px`);
  });
  it("callout-3 pops early enough to be readable for 1.0s (0.1.2)", () => {
    // 0.5s scale-in ending at 7.0s leaves 1.0s readable in the 8s film;
    // the three-word callout needs 0.9s. At 7.0s it had only 0.5s.
    assert.match(html, /from\("#callout-3", \{ scale: 0, duration: 0\.5, ease: "back\.out\(2\)" \}, 6\.5\)/);
  });
  it("callout-2 sits clear of card-3's text (0.1.2)", () => {
    // At top 70% the callout-2 glyphs overlapped card-3's small print
    // by 100x6px on the rendered final frame (the 0.1.1 1px overlap,
    // grown by the 28px fonts). At 74% its text starts at y818,
    // 38px below the card text's bottom edge (y780).
    assert.match(html, /id="callout-2" style="left: 58%; top: 74%;"/);
  });
  it("the design canvas scales as one unit to the viewport (#11)", () => {
    // Authored at 1920x1080 with fixed px type. Without scaling, a
    // 960x540 render kept 1920px type in a 960px stage: the browser
    // panel clipped offscreen and six label pairs overlapped
    // (measured in headless Chromium at t=7.5s). The root is now the
    // fixed design canvas scaled by min(vw/1920, vh/1080) and
    // centred, so 960x540 geometry is exactly half of 1920x1080 and
    // all ten labels stay clear at both sizes.
    assert.match(html, /\[data-composition-id="root"\] \{ --design-scale: min\(calc\(100vw \/ 1920px\), calc\(100vh \/ 1080px\)\);/);
    assert.match(html, /width: 1920px; height: 1080px; transform-origin: 0 0; transform: scale\(var\(--design-scale\)\);/);
    assert.match(html, /left: calc\(50vw - 960px \* var\(--design-scale\)\); top: calc\(50vh - 540px \* var\(--design-scale\)\);/);
  });
  it("ships Piper narration covering the 8s film (0.1.2)", () => {
    assert.ok(Math.abs(wavSeconds(path.join(dir, "assets", "narration.wav")) - 8) < 0.05);
  });
  it("standard props: the root seeks a scaled child timeline (#100, #94)", () => {
    assert.match(html, /window\.__facetProps/);
    assert.match(html, /root\.add\(tl, 0\)/);
    assert.match(html, /tl\.timeScale\(\d+ \/ facetDuration\)/);
    for (const name of ["duration", "title", "subtitle", "beats", "footer"]) {
      assert.ok(recipe.props_schema.properties[name], `missing standard prop ${name}`);
    }
  });

});

// Duration from the RIFF header, scanning chunks: ffmpeg writes a LIST
// chunk between fmt and data, so the data size is not at a fixed offset.
function wavSeconds(p) {
  const b = fs.readFileSync(p);
  assert.equal(b.toString("ascii", 0, 4), "RIFF");
  assert.equal(b.toString("ascii", 8, 12), "WAVE");
  const byteRate = b.readUInt32LE(28);
  let o = 12;
  while (o + 8 <= b.length) {
    const id = b.toString("ascii", o, o + 4);
    const size = b.readUInt32LE(o + 4);
    if (id === "data") return size / byteRate;
    o += 8 + size + (size % 2);
  }
  throw new Error("no data chunk in " + p);
}
