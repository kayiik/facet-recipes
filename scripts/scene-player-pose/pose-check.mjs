// Pose regression for facet#127: selecting "kick" on a multi-clip asset
// must give the kick-only pose — at every frame, including frame 24.
//
// Why: the pre-#127 player started every clip at once. On the facet
// human-motion hero (run/plant/kick driving the same 8 rotations) that
// blended three takes: toe_R differed from the kick-only pose on all 60
// frames at 60 fps, worst 0.782 m at frame 24, right-thigh joint rotation
// out by 63.1°. Frame-hash comparisons cannot catch this class of bug
// (both renders are self-consistent); only a pose comparison can.
//
// Usage: node pose-check.mjs [path-to-hero.gltf]
//   (or HERO_GLTF=... ; the hero fixture lives in kayiik/facet at
//    fixtures/human-motion/hero.gltf)
// No video is encoded. The harness stubs drawing/WebGL and samples the
// pose through the recipe's real init()/renderFrame(). Positions are
// compared in metres after undoing the player's display scale.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const recipeDir = path.join(here, "..", "..", "packs", "scene-player", "scene-player");
const hero = process.argv[2] || process.env.HERO_GLTF;
if (!hero) { console.error("usage: node pose-check.mjs <hero.gltf>  (facet fixtures/human-motion/hero.gltf)"); process.exit(2); }

const work = mkdtempSync(path.join(tmpdir(), "pose-check-"));
execFileSync("python3", [path.join(here, "pack_glb.py"), hero, work], { stdio: "inherit" });

function run(glb, props) {
  const out = execFileSync("node", [path.join(here, "harness.mjs"), recipeDir, path.join(work, glb), JSON.stringify(props), "60"], { encoding: "utf8", maxBuffer: 1 << 26 });
  return JSON.parse(out);
}
const kickOnly = run("hero-kick.glb", {});
const selected = run("hero-all.glb", { clip: "kick" });
const preserved = run("hero-all.glb", { clip: "kick", scale: "preserve" });

let failures = 0;
function checkSeeks(run, label) {
  // The seek assertions must fail the check, not just print: a repeated
  // forward pass and a fresh pass that starts at frame 24 and visits the
  // remaining frames out of order must both reproduce the sequential pose
  // at every frame, compared by frame number.
  const ok = run.seekAgree === 60 && run.oooAgree === 60;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} seeks (${label}): repeated forward pass agrees ${run.seekAgree}/60, fresh out-of-order pass from frame 24 agrees ${run.oooAgree}/60`);
}
function compare(a, b, label) {
  let maxGap = 0, maxFrame = -1, differing = 0, maxThigh = 0;
  for (let f = 0; f < 60; f++) {
    const gap = Math.hypot(...a.frames[f].toe.map((v, i) => v - b.frames[f].toe[i]));
    if (gap > 1e-6) differing++;
    if (gap > maxGap) { maxGap = gap; maxFrame = f; }
    maxThigh = Math.max(maxThigh, Math.abs(a.frames[f].thighDeg[0] - b.frames[f].thighDeg[0]));
  }
  const ok = differing === 0 && maxThigh < 1e-6;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: differing ${differing}/60 frames, max toe gap ${maxGap.toFixed(4)} m (frame ${maxFrame}), frame-24 toe gap ${Math.hypot(...a.frames[24].toe.map((v, i) => v - b.frames[24].toe[i])).toFixed(4)} m, max thigh diff ${maxThigh.toFixed(2)} deg, seeks agree ${a.seekAgree}/60`);
}
compare(selected, kickOnly, "clip=kick on multi-clip == kick-only");
compare(preserved, kickOnly, "clip=kick + scale=preserve == kick-only (metres)");
checkSeeks(kickOnly, "kick-only");
checkSeeks(selected, "clip=kick on multi-clip");
checkSeeks(preserved, "clip=kick + scale=preserve");
if (failures) { console.error(`${failures} pose check(s) FAILED`); process.exit(1); }
console.log("pose checks passed");
