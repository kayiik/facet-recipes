#!/usr/bin/env node
// foley-cli — write a procedural foley WAV to disk.
//
//   node foley-cli.mjs --sound whoosh --out whoosh.wav
//   node foley-cli.mjs --sound chime --seed demo --duration 2 --out chime.wav
//   node foley-cli.mjs --list
import fs from "node:fs";
import { synthesize, encodeWav, soundIds, SOUNDS, DEFAULT_DURATIONS, SAMPLE_RATE } from "./foley.mjs";

function usage() {
  console.log("Usage: node foley-cli.mjs --sound <id> [--seed <seed>] [--duration <s>] --out <file.wav>");
  console.log("       node foley-cli.mjs --list");
  console.log("Sounds: " + soundIds().join(", "));
}

const args = process.argv.slice(2);
const get = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
};

if (args.includes("--list")) {
  for (const s of SOUNDS) console.log(`${s.id}\t${s.title} — ${s.summary} (default ${DEFAULT_DURATIONS[s.id]}s)`);
  process.exit(0);
}

const sound = get("--sound");
const out = get("--out");
if (!sound || !out) {
  usage();
  process.exit(2);
}
const seed = get("--seed") || "procedural-foley";
const duration = get("--duration") ? Number(get("--duration")) : undefined;
if (duration !== undefined && !(duration > 0 && duration <= 30)) {
  console.error("--duration must be in (0, 30]");
  process.exit(2);
}
const samples = synthesize(sound, { seed, duration });
fs.writeFileSync(out, encodeWav(samples, SAMPLE_RATE));
console.log(`wrote ${out}: ${sound}, ${(samples.length / SAMPLE_RATE).toFixed(2)}s, ${samples.length} samples, seed ${seed}`);
