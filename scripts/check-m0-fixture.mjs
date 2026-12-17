// M0 regression fixture lock (kayiik/facet#115): the five M0 pack versions
// and hashes recorded in fixtures/m0-regression.json must match the
// published index.json exactly, and every named M0 input must resolve to
// a recipe the index actually ships. A pack rebuild that changes a hash
// fails here until the lock is updated deliberately, which is the point:
// M0 fixes build on a known baseline, not a moving one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

test("locked packs match index.json version, sha256 and size", () => {
  // The lock is scoped to the original five M0 packs by design: it is a
  // frozen baseline, so packs added after M0 (e.g. scene-player, #12) are
  // not retroactively locked and must not fail this check. Every locked
  // pack must still match the index exactly.
  assert.equal(fixture.packs.length, 5, "the lock covers the five M0 packs");
  const byId = new Map(index.packs.map((p) => [p.id, p]));
  for (const locked of fixture.packs) {
    const published = byId.get(locked.id);
    assert.ok(published, `pack ${locked.id} missing from index.json`);
    assert.equal(published.version, locked.version, `${locked.id} version drifted`);
    assert.equal(published.sha256, locked.sha256, `${locked.id} sha256 drifted`);
    assert.equal(published.size_bytes, locked.size_bytes, `${locked.id} size drifted`);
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
