// Portable replay package fixture check (facet#130).
//
// Verifies the committed synthetic package without authoring tools: the
// embedded manifest, scene record, asset bytes/digests/sizes, attribution,
// tool receipts and reusable references must agree, and the GLBs must be
// self-contained (motion carries the run/plant/kick clips; the prop is a
// rigid mesh with no animation). A corrupted copy must refuse at the
// manifest field naming the asset before any replay.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const HEX64 = /^[0-9a-f]{64}$/;

function safeRelative(path, field) {
  if (typeof path !== "string" || path === "" || path.startsWith("/") || path.includes("\\") ||
      path === ".." || path.startsWith("../") || path.includes("/../") || path.includes("/./") ||
      path === "." || path.includes("//")) {
    throw new Error(`${field}: path ${JSON.stringify(path)} escapes the package or is not clean package-relative`);
  }
}

function readPinned(root, path, field) {
  safeRelative(path, field);
  let bytes;
  try {
    bytes = readFileSync(join(root, path));
  } catch {
    throw new Error(`${field}: cannot read ${JSON.stringify(path)}`);
  }
  return bytes;
}

export function verifyPackage(root) {
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  } catch (err) {
    throw new Error(`$: invalid portable package manifest: ${err.message}`);
  }
  if (manifest.version !== "1.0") throw new Error(`version: unknown portable package version ${JSON.stringify(manifest.version)}`);
  if (!manifest.id) throw new Error("id: is required");
  safeRelative(manifest.scene_path, "scene_path");
  if (!HEX64.test(manifest.scene_sha256 || "")) throw new Error("scene_sha256: broken digest");
  const sceneBytes = readPinned(root, manifest.scene_path, "scene_path");
  if (sha256(sceneBytes) !== manifest.scene_sha256) {
    throw new Error(`scene_sha256: digest mismatch for scene ${JSON.stringify(manifest.scene_path)}`);
  }
  const scene = JSON.parse(sceneBytes.toString("utf8"));
  assert.ok(Array.isArray(manifest.assets) && manifest.assets.length > 0, "assets: at least one asset is required");
  if (manifest.assets.length !== scene.assets.length) {
    throw new Error(`assets: manifest lists ${manifest.assets.length} assets, scene record declares ${scene.assets.length}`);
  }
  const assetByID = new Map();
  manifest.assets.forEach((asset, i) => {
    const f = `assets[${i}]`;
    const sceneAsset = scene.assets[i];
    if (!asset.id) throw new Error(`${f}.id: is required`);
    if (assetByID.has(asset.id)) throw new Error(`${f}.id: duplicate asset id ${JSON.stringify(asset.id)}`);
    if (asset.id !== sceneAsset.id) throw new Error(`${f}.id: manifest asset id ${JSON.stringify(asset.id)} disagrees with scene asset id ${JSON.stringify(sceneAsset.id)}`);
    if (asset.kind !== sceneAsset.kind) throw new Error(`${f}.kind: manifest asset kind ${JSON.stringify(asset.kind)} disagrees with scene asset kind ${JSON.stringify(sceneAsset.kind)}`);
    if (asset.path !== sceneAsset.path) throw new Error(`${f}.path: manifest asset path ${JSON.stringify(asset.path)} disagrees with scene asset path ${JSON.stringify(sceneAsset.path)}`);
    if (!asset.path.endsWith(".glb")) throw new Error(`${f}.path: asset path ${JSON.stringify(asset.path)} must name a self-contained .glb`);
    if (!HEX64.test(asset.sha256 || "")) throw new Error(`${f}.sha256: broken digest`);
    if (asset.sha256 !== sceneAsset.sha256) throw new Error(`${f}.sha256: manifest asset digest disagrees with scene asset digest`);
    const bytes = readPinned(root, asset.path, `${f}.path`);
    const got = sha256(bytes);
    if (got !== asset.sha256) {
      throw new Error(`${f}.sha256: digest mismatch for asset ${JSON.stringify(asset.id)} (${asset.path}): manifest declares ${asset.sha256}, bytes are ${got}`);
    }
    if (bytes.length !== asset.size_bytes) {
      throw new Error(`${f}.size_bytes: size mismatch for asset ${JSON.stringify(asset.id)}`);
    }
    if (!String(asset.license || "").trim() || !String(asset.attribution || "").trim()) {
      throw new Error(`${f}: license and attribution are required`);
    }
    assetByID.set(asset.id, { asset, bytes });
  });

  const attribution = manifest.attribution || {};
  if (!String(attribution.license || "").trim() || !String(attribution.creator || "").trim()) {
    throw new Error("attribution: license and creator are required");
  }
  const sources = new Set();
  (attribution.sources || []).forEach((source, i) => {
    const f = `attribution.sources[${i}]`;
    if (!assetByID.has(source.asset_id)) throw new Error(`${f}.asset_id: missing asset ${JSON.stringify(source.asset_id)}`);
    if (sources.has(source.asset_id)) throw new Error(`${f}.asset_id: duplicate attribution source`);
    sources.add(source.asset_id);
    if (!String(source.work || "").trim() || !String(source.origin || "").trim() || !String(source.license || "").trim()) {
      throw new Error(`${f}: work, origin and license are required`);
    }
    if (source.license !== assetByID.get(source.asset_id).asset.license) {
      throw new Error(`${f}.license: source license disagrees with asset license`);
    }
  });
  manifest.assets.forEach((asset, i) => {
    if (!sources.has(asset.id)) throw new Error(`attribution.sources: no attribution source for asset ${JSON.stringify(asset.id)} (assets[${i}])`);
  });

  if (!Array.isArray(manifest.tool_receipts) || manifest.tool_receipts.length === 0) {
    throw new Error("tool_receipts: at least one tool receipt is required");
  }
  manifest.tool_receipts.forEach((receipt, i) => {
    const f = `tool_receipts[${i}]`;
    if (!receipt.tool || !receipt.version || !receipt.operation) throw new Error(`${f}: tool, version and operation are required`);
    if (!Array.isArray(receipt.outputs) || receipt.outputs.length === 0) throw new Error(`${f}.outputs: at least one output is required`);
    for (const role of ["inputs", "outputs"]) {
      (receipt[role] || []).forEach((item, j) => {
        const bytes = readPinned(root, item.path, `${f}.${role}[${j}].path`);
        if (sha256(bytes) !== item.sha256) throw new Error(`${f}.${role}[${j}].sha256: digest mismatch for receipt ${role} ${JSON.stringify(item.path)}`);
      });
    }
  });

  const clipIDs = new Set((scene.clips || []).map((clip) => clip.id));
  const kinds = new Set();
  let players = 0;
  (manifest.references || []).forEach((ref, i) => {
    const f = `references[${i}]`;
    if (!ref.id || !ref.ref) throw new Error(`${f}: id and ref are required`);
    kinds.add(ref.kind);
    if (ref.kind === "player") {
      players += 1;
      if (!ref.version) throw new Error(`${f}.version: player reference needs a version`);
      if (ref.sha256 && !HEX64.test(ref.sha256)) throw new Error(`${f}.sha256: broken digest`);
    } else if (ref.kind === "clip") {
      if (!clipIDs.has(ref.ref)) throw new Error(`${f}.ref: clip reference names missing scene clip ${JSON.stringify(ref.ref)}`);
    } else if (ref.kind === "prop") {
      const entry = assetByID.get(ref.ref);
      if (!entry) throw new Error(`${f}.ref: prop reference names missing scene asset ${JSON.stringify(ref.ref)}`);
      if (entry.asset.kind !== "mesh") throw new Error(`${f}.ref: prop reference asset is not mesh`);
    } else {
      throw new Error(`${f}.kind: unknown reference kind ${JSON.stringify(ref.kind)}`);
    }
  });
  for (const kind of ["player", "clip", "prop"]) {
    if (!kinds.has(kind)) throw new Error(`references: at least one ${kind} reference is required`);
  }
  if (players !== 1) throw new Error(`references: exactly one player reference is required, got ${players}`);

  const expectations = manifest.expectations || {};
  if (!Array.isArray(expectations.poses) || expectations.poses.length === 0) {
    throw new Error("expectations.poses: at least one deterministic pose expectation is required");
  }
  for (const pose of expectations.poses) {
    if (!assetByID.has(pose.asset_id) || !pose.take || !pose.joint || !(pose.fps > 0) || !(pose.frame >= 0) ||
        !Array.isArray(pose.position) || pose.position.length !== 3 || !(pose.tolerance_m > 0)) {
      throw new Error("expectations.poses: incomplete pose expectation");
    }
  }
  const contact = expectations.contact || {};
  if (!assetByID.has(contact.asset_id) || !contact.take || !contact.support_joint || !contact.foot_joint ||
      !contact.ball_joint || !(contact.fps > 0) || !(contact.tolerance > 0) ||
      !Number.isInteger(contact.support_start_frame) || !Number.isInteger(contact.support_end_frame) ||
      !Number.isInteger(contact.impact_frame)) {
    throw new Error("expectations.contact: incomplete contact expectation");
  }
  if (!Array.isArray(expectations.props) || expectations.props.length === 0) {
    throw new Error("expectations.props: at least one prop expectation is required");
  }
  for (const prop of expectations.props) {
    const entry = assetByID.get(prop.asset_id);
    if (!entry || entry.asset.kind !== "mesh" || !prop.name || prop.triangles < 1) {
      throw new Error("expectations.props: incomplete prop expectation");
    }
  }

  for (const [id, { asset, bytes }] of assetByID) {
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "glTF", `${asset.path} is not a GLB`);
    const jsonLength = bytes.readUInt32LE(12);
    assert.equal(bytes.subarray(16, 20).toString("ascii"), "JSON", `${asset.path} has no JSON chunk`);
    const doc = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8"));
    for (const buffer of doc.buffers || []) {
      assert.ok(!("uri" in buffer), `${asset.path} buffer must be embedded (${id})`);
    }
    if (asset.kind === "animation") {
      const names = (doc.animations || []).map((clip) => clip.name);
      assert.ok(names.includes("kick"), `${asset.path} must carry the kick take`);
    } else if (asset.kind === "mesh") {
      assert.ok((doc.meshes || []).length > 0, `${asset.path} must carry a mesh`);
      assert.equal((doc.animations || []).length, 0, `${asset.path} must be a rigid prop with no clips`);
    }
  }
  return manifest;
}

test("committed portable replay package verifies", () => {
  const manifest = verifyPackage(here);
  assert.equal(manifest.id, "portable-replay-fixture");
  assert.equal(manifest.assets.length, 2);
  assert.equal(manifest.expectations.poses.length, 5);
  assert.equal(manifest.expectations.contact.impact_frame, 20);
  assert.equal(manifest.expectations.props[0].name, "known-box");
  const player = manifest.references.find((ref) => ref.kind === "player");
  assert.equal(player.ref, "scene-player");
  assert.equal(player.version, "0.2.0");
});

test("corrupting one asset refuses at its named manifest field", () => {
  const tmp = mkdtempSync(join(tmpdir(), "portable-replay-"));
  try {
    cpSync(here, tmp, { recursive: true });
    const path = join(tmp, "assets", "motion.glb");
    const bytes = readFileSync(path);
    bytes[Math.floor(bytes.length / 2)] ^= 0xff;
    writeFileSync(path, bytes);
    assert.throws(() => verifyPackage(tmp), /assets\[0\]\.sha256: digest mismatch for asset "motion"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("removing an asset refuses at its named path field", () => {
  const tmp = mkdtempSync(join(tmpdir(), "portable-replay-"));
  try {
    cpSync(here, tmp, { recursive: true });
    rmSync(join(tmp, "assets", "prop.glb"));
    assert.throws(() => verifyPackage(tmp), /assets\[1\]\.path: cannot read "assets\/prop\.glb"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
