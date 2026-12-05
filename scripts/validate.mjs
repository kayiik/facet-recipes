// Validation for kayiik/facet-recipes packs.
//
// Zero-dependency Node. Mirrors the checks the Facet marketplace client
// (`kayiik/facet/internal/recipes/manifest.go`) enforces at install time,
// plus the static checks from the pack issues: no unseeded RNG, no wall
// clock, no network access in recipe code, and attribution present.
//
// Usage:
//   node scripts/validate.mjs            # validate the whole repo
//   node scripts/validate.mjs --strict   # same; reserved for CI
//   node --test scripts/validate.test.mjs
//
// Exit code 0 means every check passed; otherwise each problem is printed
// and the exit code is 1.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTRACTS = new Set(["remotion", "hyperframes", "canvas-frame"]);
const CODE_EXTS = new Set([".mjs", ".js", ".ts", ".tsx", ".html"]);

// A name is safe as one path element: non-empty, no separator, no "..".
export function plainName(s) {
  return typeof s === "string" && s !== "" && !s.includes("/") && !s.includes("\\") && !s.includes("..");
}

export function isHex64(s) {
  return typeof s === "string" && /^[0-9a-fA-F]{64}$/.test(s);
}

// Banned patterns in recipe code. Comments are stripped before scanning:
// documentation may name a forbidden thing, executed code may not.
// Attribution URLs live in THIRD_PARTY_NOTICES.md and in recipe.json
// `attribution`, never in code.
const BANNED = [
  [/Math\.random\s*\(/, "Math.random() (unseeded RNG)"],
  [/Date\.now\s*\(/, "Date.now() (wall clock)"],
  [/new\s+Date\s*\(/, "new Date() (wall clock)"],
  [/\bfetch\s*\(/, "fetch() (network access)"],
  [/XMLHttpRequest/, "XMLHttpRequest (network access)"],
  [/https?:\/\//, "absolute http(s) URL (network access)"],
  [/Math\.random/, "Math.random (unseeded RNG)"],
];

export function scanBanned(text) {
  const code = text
    // The SVG namespace URI is an identifier, never a fetch.
    .replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
  const hits = [];
  for (const [re, label] of BANNED) {
    if (re.test(code)) hits.push(label);
  }
  return [...new Set(hits)];
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// Canonical JSON: object keys sorted recursively, so equality does not
// depend on key order in the source files.
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function validateRecipe(recipe, packId, packVersion) {
  const problems = [];
  const id = recipe.id || "(missing id)";
  for (const field of ["id", "pack", "version", "title", "summary", "entry", "license"]) {
    if (!recipe[field] || String(recipe[field]).trim() === "") problems.push(`${id}: missing ${field}`);
  }
  if (recipe.schema_version !== 1) problems.push(`${id}: schema_version ${recipe.schema_version}, want 1`);
  if (recipe.contract && !CONTRACTS.has(recipe.contract)) {
    problems.push(`${id}: contract ${JSON.stringify(recipe.contract)}, want one of remotion, hyperframes, canvas-frame`);
  }
  if (recipe.id && !plainName(recipe.id)) problems.push(`${id}: id is not a plain name`);
  if (recipe.pack && recipe.pack !== packId) problems.push(`${id}: pack ${JSON.stringify(recipe.pack)}, want ${packId}`);
  if (recipe.version && recipe.version !== packVersion) problems.push(`${id}: version ${JSON.stringify(recipe.version)}, want ${packVersion}`);
  if (!recipe.attribution || String(recipe.attribution).trim() === "") {
    problems.push(`${id}: missing attribution`);
  }
  if (recipe.shapes) {
    for (const shape of recipe.shapes) {
      if (!["16:9", "9:16", "1:1", "4:5"].includes(shape)) problems.push(`${id}: unknown shape ${JSON.stringify(shape)}`);
    }
  }
  return problems;
}

export function validatePack(pack, dir) {
  const problems = [];
  const id = pack.id || "(missing id)";
  for (const field of ["id", "version", "title", "summary", "license"]) {
    if (!pack[field] || String(pack[field]).trim() === "") problems.push(`pack ${id}: missing ${field}`);
  }
  if (pack.id && !plainName(pack.id)) problems.push(`pack ${id}: id is not a plain name`);
  if (pack.version && !plainName(pack.version)) problems.push(`pack ${id}: version is not a plain name`);
  if (!Array.isArray(pack.recipes) || pack.recipes.length === 0) {
    problems.push(`pack ${id}: lists no recipes`);
    return problems;
  }
  const seen = new Set();
  for (const recipeId of pack.recipes) {
    if (seen.has(recipeId)) problems.push(`pack ${id}: lists recipe ${recipeId} twice`);
    seen.add(recipeId);
    if (!plainName(recipeId)) problems.push(`pack ${id}: recipe ${recipeId} is not a plain name`);
    const recipeDir = path.join(dir, recipeId);
    const recipeFile = path.join(recipeDir, "recipe.json");
    if (!fs.existsSync(recipeFile)) {
      problems.push(`pack ${id}: no recipe.json for ${recipeId}`);
      continue;
    }
    let recipe;
    try {
      recipe = readJson(recipeFile);
    } catch (err) {
      problems.push(`pack ${id}: recipe ${recipeId} has invalid recipe.json: ${err.message}`);
      continue;
    }
    problems.push(...validateRecipe(recipe, pack.id, pack.version));
    if (recipe.entry && !fs.existsSync(path.join(recipeDir, recipe.entry))) {
      problems.push(`${recipeId}: entry ${JSON.stringify(recipe.entry)} does not exist`);
    }
    const propsFile = path.join(recipeDir, "props.schema.json");
    if (!fs.existsSync(propsFile)) {
      problems.push(`${recipeId}: missing props.schema.json`);
    } else {
      try {
        const schema = readJson(propsFile);
        if (schema.type !== "object" || typeof schema.properties !== "object") {
          problems.push(`${recipeId}: props.schema.json is not an object schema with properties`);
        }
        // recipe.json carries an embedded copy for `facet recipes info`
        // and the recipes tool; if present it must match the file, or
        // the two inspection paths will disagree.
        if (recipe.props_schema !== undefined
          && canonicalJson(recipe.props_schema) !== canonicalJson(schema)) {
          problems.push(`${recipeId}: recipe.json props_schema does not match props.schema.json`);
        }
      } catch (err) {
        problems.push(`${recipeId}: props.schema.json is invalid JSON: ${err.message}`);
      }
    }
    // Scan every code file in the recipe dir for banned patterns.
    // check.mjs files are exempt: they assert the absence of these
    // patterns, so they name them by construction.
    for (const name of fs.readdirSync(recipeDir)) {
      const file = path.join(recipeDir, name);
      if (!fs.statSync(file).isFile() || !CODE_EXTS.has(path.extname(name))) continue;
      if (name === "check.mjs" || name.endsWith(".test.mjs")) continue;
      const hits = scanBanned(fs.readFileSync(file, "utf8"));
      for (const hit of hits) problems.push(`${recipeId}/${name}: banned ${hit}`);
    }
  }
  return problems;
}

export function validateIndex(index, packsDir, distDir) {
  const problems = [];
  if (index.schema_version !== 1) problems.push(`index.json: schema_version ${index.schema_version}, want 1`);
  const seen = new Set();
  for (const pack of index.packs || []) {
    const key = `${pack.id}@${pack.version}`;
    if (seen.has(key)) problems.push(`index.json: lists pack ${key} twice`);
    seen.add(key);
    for (const field of ["id", "version", "archive_url", "sha256", "license"]) {
      if (!pack[field] || String(pack[field]).trim() === "") problems.push(`index pack ${key}: missing ${field}`);
    }
    if (pack.sha256 && !isHex64(pack.sha256)) problems.push(`index pack ${key}: sha256 is not 64 hex characters`);
    if (typeof pack.size_bytes === "number" && pack.size_bytes < 0) problems.push(`index pack ${key}: negative size_bytes`);
    if (!Array.isArray(pack.recipes) || pack.recipes.length === 0) problems.push(`index pack ${key}: lists no recipes`);
    const archiveName = `${pack.id}-${pack.version}.zip`;
    const archivePath = path.join(distDir, archiveName);
    if (!fs.existsSync(archivePath)) {
      problems.push(`index pack ${key}: dist archive ${archiveName} is missing (run scripts/build-archives.py)`);
    } else {
      const bytes = fs.readFileSync(archivePath);
      const sha = crypto.createHash("sha256").update(bytes).digest("hex");
      if (pack.sha256 && sha !== pack.sha256.toLowerCase()) {
        problems.push(`index pack ${key}: sha256 ${pack.sha256} does not match dist/${archiveName} (${sha})`);
      }
      if (typeof pack.size_bytes === "number" && bytes.length !== pack.size_bytes) {
        problems.push(`index pack ${key}: size_bytes ${pack.size_bytes} does not match dist/${archiveName} (${bytes.length})`);
      }
    }
    // The index must agree with the pack source on disk.
    const packFile = path.join(packsDir, pack.id, "pack.json");
    if (!fs.existsSync(packFile)) {
      problems.push(`index pack ${key}: packs/${pack.id}/pack.json is missing`);
    } else {
      const source = readJson(packFile);
      const listed = (pack.recipes || []).map((r) => r.id).sort();
      const actual = [...(source.recipes || [])].sort();
      if (JSON.stringify(listed) !== JSON.stringify(actual)) {
        problems.push(`index pack ${key}: recipes ${JSON.stringify(listed)} do not match pack.json ${JSON.stringify(actual)}`);
      }
    }
  }
  return problems;
}

export function validateRepo(root = repoRoot) {
  const problems = [];
  const packsDir = path.join(root, "packs");
  const distDir = path.join(root, "dist");
  const notices = fs.existsSync(path.join(root, "THIRD_PARTY_NOTICES.md"))
    ? fs.readFileSync(path.join(root, "THIRD_PARTY_NOTICES.md"), "utf8")
    : "";
  if (!notices) problems.push("THIRD_PARTY_NOTICES.md is missing");
  if (!fs.existsSync(packsDir)) return ["packs/ is missing"];
  for (const packId of fs.readdirSync(packsDir).sort()) {
    const dir = path.join(packsDir, packId);
    if (!fs.statSync(dir).isDirectory()) continue;
    const packFile = path.join(dir, "pack.json");
    if (!fs.existsSync(packFile)) {
      problems.push(`packs/${packId}: missing pack.json`);
      continue;
    }
    let pack;
    try {
      pack = readJson(packFile);
    } catch (err) {
      problems.push(`packs/${packId}: invalid pack.json: ${err.message}`);
      continue;
    }
    problems.push(...validatePack(pack, dir));
    if (notices && !notices.includes(packId)) {
      problems.push(`THIRD_PARTY_NOTICES.md does not mention pack ${packId}`);
    }
    for (const recipeId of pack.recipes || []) {
      if (notices && !notices.includes(recipeId)) {
        problems.push(`THIRD_PARTY_NOTICES.md does not mention recipe ${recipeId}`);
      }
    }
  }
  const indexFile = path.join(root, "index.json");
  if (!fs.existsSync(indexFile)) {
    problems.push("index.json is missing (run scripts/build-archives.py)");
  } else {
    try {
      problems.push(...validateIndex(readJson(indexFile), packsDir, distDir));
    } catch (err) {
      problems.push(`index.json is invalid JSON: ${err.message}`);
    }
  }
  return problems;
}

const isMain = process.argv[1] && import.meta.url === `file://${path.resolve(process.argv[1])}`;
if (isMain) {
  const problems = validateRepo();
  if (problems.length === 0) {
    console.log("validate: OK — all packs, recipes, attribution and index entries check out");
  } else {
    for (const problem of problems) console.error(`validate: ${problem}`);
    console.error(`validate: ${problems.length} problem(s)`);
    process.exitCode = 1;
  }
}
