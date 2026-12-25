import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const builder = fileURLToPath(new URL("build-index.py", import.meta.url));
const python = process.platform === "win32" ? "python" : "python3";

test("pack rebuild stops before writing pins for CRLF and mixed text", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "facet-pack-build-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: "utf8" });
  const git = (...args) => {
    const result = run("git", args);
    assert.equal(result.status, 0, result.stderr);
  };
  const recipeDir = path.join(root, "packs", "test", "card");
  mkdirSync(recipeDir, { recursive: true });
  writeFileSync(path.join(root, ".gitattributes"), "packs/** text=auto eol=lf\n");
  const pack = { id: "test", version: "0.1.0", title: "Test", summary: "Fixture", license: "MIT" };
  writeFileSync(path.join(recipeDir, "..", "pack.json"), JSON.stringify(pack) + "\n");
  writeFileSync(path.join(recipeDir, "recipe.json"), JSON.stringify({ ...pack, id: "card", pack: "test", contract: "canvas-frame" }) + "\n");
  const entry = path.join(recipeDir, "recipe.mjs");
  writeFileSync(entry, "export const a = 1;\nexport const b = 2;\n");
  // A binary asset with literal CRLF bytes is valid and must still be packaged.
  writeFileSync(path.join(recipeDir, "asset.bin"), Buffer.from([0, 13, 10, 127]));
  git("init", "-q");
  git("add", "--", ".gitattributes", "packs");

  const build = () => run(python, [builder, "--root", root]);
  const success = build();
  assert.equal(success.status, 0, success.stderr);
  const archive = path.join(root, "dist", "test-0.1.0.zip");
  const index = path.join(root, "index.json");
  const originalArchive = readFileSync(archive);
  const originalIndex = readFileSync(index);

  writeFileSync(entry, "export const a = 1;\r\nexport const b = 2;\n");
  writeFileSync(path.join(recipeDir, "new note.txt"), "draft\r\n");
  const refused = build();
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /packs\/test\/card\/recipe\.mjs/);
  assert.match(refused.stderr, /packs\/test\/card\/new note\.txt/);
  assert.deepEqual(readFileSync(archive), originalArchive);
  assert.deepEqual(readFileSync(index), originalIndex);
});
