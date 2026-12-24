// M0 regression fixture lock: preserve the original archives and their
// exact bytes without pinning the current marketplace to historical versions.
// The regular pack validation checks today's index and current archives.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";

const fixture = JSON.parse(
  readFileSync(new URL("../fixtures/m0-regression.json", import.meta.url), "utf8"),
);
const index = JSON.parse(
  readFileSync(new URL("../index.json", import.meta.url), "utf8"),
);

test("M0 lock records both baseline source revisions", () => {
  for (const key of ["facet", "facet_recipes"]) {
    const rev = fixture.source_revisions[key];
    assert.ok(rev, `missing source revision ${key}`);
    assert.match(rev.commit, /^[0-9a-f]{40}$/, `${key} commit must be a full SHA`);
  }
});

test("locked historical pack archives match the recorded sha256 and size", () => {
  assert.equal(fixture.packs.length, 5, "the lock covers the five M0 packs");
  for (const locked of fixture.packs) {
    const archive = readFileSync(new URL(`../dist/${locked.id}-${locked.version}.zip`, import.meta.url));
    assert.equal(archive.length, locked.size_bytes, `${locked.id} historical size drifted`);
    assert.equal(createHash("sha256").update(archive).digest("hex"), locked.sha256, `${locked.id} historical sha256 drifted`);
  }
});

test("named M0 inputs resolve to shipped recipes", () => {
  const recipes = new Map();
  for (const pack of index.packs) {
    for (const recipe of pack.recipes) recipes.set(recipe.id, pack.id);
  }
  assert.ok(fixture.named_inputs.length >= 3);
  for (const input of fixture.named_inputs) {
    assert.equal(
      recipes.get(input.recipe),
      input.pack,
      `${input.id}: recipe ${input.recipe} must ship in ${input.pack}`,
    );
    assert.ok(input.expected, `${input.id} must state its expected behaviour`);
    assert.match(input.fix_issue, /^https:\/\/github\.com\/kayiik\//);
  }
});
