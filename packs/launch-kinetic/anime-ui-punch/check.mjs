// check.mjs — static checks for a hyperframes recipe. Runs without a
// browser; the render check is the HyperFrames CLI (see README).
//
//   node --test packs/launch-kinetic/anime-ui-punch/check.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const config = JSON.parse(fs.readFileSync(path.join(dir, "hyperframes.json"), "utf8"));
const recipe = JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8"));

describe("anime-ui-punch checks", () => {
  it("recipe.json names this recipe and the hyperframes contract", () => {
    assert.equal(recipe.id, "anime-ui-punch");
    assert.equal(recipe.contract, "hyperframes");
    assert.equal(recipe.entry, "index.html");
  });
  it("index.html has a root composition with dimensions and duration", () => {
    assert.match(html, /data-composition-id="root"/);
    assert.match(html, /data-duration="3"/);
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
  it("impact, burst, smoke and shake are all present", () => {
    for (const id of ["card", "flash", "burst", "smoke-1", "smoke-2", "smoke-3"]) {
      assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
    }
    assert.equal((html.match(/<i style="transform: rotate\(\d+deg\)"><\/i>/g) || []).length, 12);
  });
  it("the flash fires on the impact, not on frame 0 (0.1.2)", () => {
    // immediateRender:false keeps the flash at its CSS opacity 0 until
    // 0.35s; at frame 0 the card is visible on the dark stage instead of
    // a 0.9-white flash that measured 96.3% uniform (dead-air false +).
    assert.match(html, /fromTo\("#flash", \{ opacity: 0\.9 \}, \{ opacity: 0, duration: 0\.4, ease: "power2\.out", immediateRender: false \}, 0\.35\)/);
  });
  it("the stage is a spotlight, not a flat field (0.1.2)", () => {
    // Frame 0 (card at scale 0.6) still measured 95.7% one colour on a
    // flat #101018 stage; the radial glow makes it a real poster.
    assert.match(html, /radial-gradient\(900px 620px at 50% 50%, #232338 0%, #101018 72%\)/);
  });
  it("burst tweens are sequenced, not overlapping (#11)", () => {
    // The expand ran 0.35-0.75s while the fade/expand started at
    // 0.70s: both owned `scale` for 0.70-0.75s (overlap warning,
    // shuffled seeks disagreed). Expand now ends at 0.70s exactly
    // where the fade begins; fade timing unchanged. Behavioural
    // seek checks live in scripts/check-hyperframes.mjs.
    assert.match(html, /fromTo\("#burst", \{ scale: 0, rotation: -30, opacity: 1 \}, \{ scale: 1, rotation: 0, duration: 0\.35, ease: "power3\.out" \}, 0\.35\)/);
    assert.match(html, /to\("#burst", \{ scale: 1\.4, opacity: 0, duration: 0\.7, ease: "power2\.in" \}, 0\.7\)/);
    assert.doesNotMatch(html, /from\("#burst"/);
  });
  it("ships Piper narration covering the 3s film (0.1.2)", () => {
    assert.ok(Math.abs(wavSeconds(path.join(dir, "assets", "narration.wav")) - 3) < 0.05);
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
