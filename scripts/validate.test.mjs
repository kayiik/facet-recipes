// Unit tests for scripts/validate.mjs helpers.
//
// Run: node --test scripts/validate.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { plainName, isHex64, scanBanned, validateRecipe } from "./validate.mjs";

describe("plainName", () => {
  it("accepts plain names and dotted versions", () => {
    assert.equal(plainName("saas-launch-reel"), true);
    assert.equal(plainName("0.1.0"), true);
    assert.equal(plainName("launch-kinetic"), true);
  });
  it("rejects separators, .. and empties", () => {
    assert.equal(plainName("a/b"), false);
    assert.equal(plainName("a\\b"), false);
    assert.equal(plainName("../etc"), false);
    assert.equal(plainName(""), false);
    assert.equal(plainName(".."), false);
  });
});

describe("isHex64", () => {
  it("accepts 64 hex characters", () => {
    assert.equal(isHex64("a".repeat(64)), true);
    assert.equal(isHex64("0123456789abcdef".repeat(4)), true);
  });
  it("rejects anything else", () => {
    assert.equal(isHex64("abc"), false);
    assert.equal(isHex64("g".repeat(64)), false);
    assert.equal(isHex64(""), false);
  });
});

describe("scanBanned", () => {
  it("flags unseeded RNG and wall clock", () => {
    assert.deepEqual(scanBanned("const x = Math.random();"), ["Math.random() (unseeded RNG)", "Math.random (unseeded RNG)"]);
    assert.deepEqual(scanBanned("Date.now()"), ["Date.now() (wall clock)"]);
    assert.deepEqual(scanBanned("new Date()"), ["new Date() (wall clock)"]);
  });
  it("flags network access", () => {
    assert.deepEqual(scanBanned('fetch("https://example.com")'), ["fetch() (network access)", "absolute http(s) URL (network access)"]);
    assert.deepEqual(scanBanned("new XMLHttpRequest()"), ["XMLHttpRequest (network access)"]);
  });
  it("passes clean seeded code", () => {
    assert.deepEqual(scanBanned("const r = rng();\nconst t = frame / fps;"), []);
    assert.deepEqual(scanBanned("import { random } from 'remotion';"), []);
  });
  it("ignores mentions inside comments", () => {
    assert.deepEqual(scanBanned("// no Math.random() here\nconst a = 1;"), []);
    assert.deepEqual(scanBanned("/* Date.now() is forbidden */\nconst a = 1;"), []);
    assert.deepEqual(scanBanned("<!-- https://example.com -->\nconst a = 1;"), []);
    assert.deepEqual(scanBanned('document.createElementNS("http://www.w3.org/2000/svg", "svg");'), []);
  });
});

describe("validateRecipe", () => {
  const good = {
    schema_version: 1,
    id: "saas-launch-reel",
    pack: "launch-kinetic",
    version: "0.1.0",
    title: "SaaS launch reel",
    summary: "Three-act product reveal.",
    contract: "remotion",
    entry: "LaunchReel.tsx",
    license: "MIT",
    attribution: "Original code.",
  };
  it("accepts a complete recipe", () => {
    assert.deepEqual(validateRecipe(good, "launch-kinetic", "0.1.0"), []);
  });
  it("rejects a wrong contract and a missing field", () => {
    const bad = { ...good, contract: "python", title: "" };
    const problems = validateRecipe(bad, "launch-kinetic", "0.1.0");
    assert.ok(problems.some((p) => p.includes("contract")));
    assert.ok(problems.some((p) => p.includes("missing title")));
  });
  it("rejects a pack/version mismatch and missing attribution", () => {
    const bad = { ...good, pack: "other-pack", attribution: "" };
    const problems = validateRecipe(bad, "launch-kinetic", "0.1.0");
    assert.ok(problems.some((p) => p.includes("pack")));
    assert.ok(problems.some((p) => p.includes("attribution")));
  });
});
