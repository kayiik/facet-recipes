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
  it("has three acts as thirds of the duration (12s default: 0-4/4-8/8-12)", () => {
    assert.match(tsx, /const actLen = totalSeconds \/ 3/);
    assert.match(tsx, /durationSeconds: 12/);
  });
  it("act 1 holds at full opacity before fading out at the end of the act", () => {
    assert.match(tsx, /interpolate\(seconds, \[actLen - fade, actLen\], \[1, 0\]/);
    assert.doesNotMatch(tsx, /interpolate\(seconds, \[0, 4\], \[1, 0\]/);
  });
  it("uses no web fonts", () => {
    assert.doesNotMatch(tsx, /@remotion\/google-fonts/);
    assert.doesNotMatch(tsx, /fonts\.googleapis/);
  });
  it("frame 0 is the poster: letters visible at full opacity (0.1.2)", () => {
    // Letters settle upward from a 40px offset instead of fading in
    // from opacity 0, which left frame 0 blank (99.7% uniform).
    assert.match(tsx, /const opacity = 1;/);
    assert.doesNotMatch(tsx, /const opacity = interpolate\(s, \[0, 1\], \[0, 1\]\)/);
  });
  it("the stage is a spotlight, not a flat field (0.1.2)", () => {
    // Letters + subline cover ~4% of the frame; on a flat #101018
    // stage frame 0 would still measure ~96% one colour. The radial
    // glow makes it a real poster, and it pans 42%->58% across the
    // film (monotonic, so the holds never freeze — see the particle
    // test below).
    assert.match(tsx, /radial-gradient\(1200px 800px at \$\{glowX\}% 42%, #1e1e33 0%, #101018 75%\)/);
    assert.match(tsx, /glowX = 42 \+ \(frame \/ durationInFrames\) \* 16/);
  });
  it("ships Piper narration covering the 12s film (0.1.2)", () => {
    assert.ok(Math.abs(wavSeconds(path.join(dir, "assets", "narration.wav")) - 12) < 0.05);
  });
  it("the particle field keeps the holds alive (0.1.2)", () => {
    // Freezedetect compares each frame against the last non-frozen
    // reference frame, so oscillating dots keep returning to near the
    // reference and the holds still freeze; the field must fall
    // monotonically (embers) while the spotlight pans. Do not tune
    // this back to a sway without re-running freezedetect on a render.
    assert.match(tsx, /Array\.from\(\{ length: 160 \}/);
    assert.match(tsx, /\(y0 \+ frame \* speed\) % height/);
    assert.match(tsx, /glowX = 42 \+ \(frame \/ durationInFrames\) \* 16/);
  });
  it("standard props: acts are thirds of duration, beats rotate (#100)", () => {
    assert.match(tsx, /const actLen = totalSeconds \/ 3/);
    assert.match(tsx, /p\.duration \?\? p\.durationSeconds/);
    assert.match(tsx, /props\.beats/);
    assert.doesNotMatch(tsx, /interpolate\(seconds, \[3\.4, 4\]/);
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
