#!/usr/bin/env python3
"""Build deterministic pack archives and regenerate the registry index.

For every pack in packs/<pack>/, writes dist/<pack>-<version>.zip and
regenerates index.json from the pack sources plus the archives' real
SHA-256 and size. The index is generated, never hand-edited: merging two
pack PRs is just re-running this script.

Archives are deterministic: entries are sorted, timestamps are fixed to
1980-01-01, permissions are fixed, and no absolute paths or symlinks are
stored — rebuilding the same pack source always yields the same SHA-256,
which is what the marketplace pin relies on.

Archive layout (what `facet recipes install` expects):
  <recipe-id>/recipe.json
  <recipe-id>/props.schema.json
  <recipe-id>/... (entry + supporting files)

Archive URLs point at the raw files on main, so the registry works as
soon as this lands — no release step is needed:
  https://raw.githubusercontent.com/kayiik/facet-recipes/main/dist/<pack>-<version>.zip

Usage:
  python3 scripts/build-archives.py
"""
import hashlib
import json
import os
import sys
import zipfile

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS_DIR = os.path.join(REPO_ROOT, "packs")
DIST_DIR = os.path.join(REPO_ROOT, "dist")
INDEX_PATH = os.path.join(REPO_ROOT, "index.json")
RAW_BASE = "https://raw.githubusercontent.com/kayiik/facet-recipes/main/dist"

# Fixed timestamp for every zip entry: determinism over freshness.
FIXED_DATE = (1980, 1, 1, 0, 0, 0)


def pack_files(pack_dir):
    """All files of a pack, relative to the pack dir, sorted."""
    out = []
    for root, dirs, files in os.walk(pack_dir):
        dirs.sort()
        for name in sorted(files):
            full = os.path.join(root, name)
            out.append(os.path.relpath(full, pack_dir))
    return sorted(out)


def build_archive(pack_id, version, pack_dir):
    """Write dist/<pack>-<version>.zip deterministically; return (sha256, size)."""
    os.makedirs(DIST_DIR, exist_ok=True)
    archive_name = f"{pack_id}-{version}.zip"
    archive_path = os.path.join(DIST_DIR, archive_name)
    with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in pack_files(pack_dir):
            full = os.path.join(pack_dir, rel)
            if os.path.islink(full):
                raise SystemExit(f"refusing to archive symlink: {rel}")
            info = zipfile.ZipInfo(rel, date_time=FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            with open(full, "rb") as fh:
                zf.writestr(info, fh.read())
    with open(archive_path, "rb") as fh:
        data = fh.read()
    return hashlib.sha256(data).hexdigest(), len(data), archive_name


def recipe_summaries(pack, pack_dir):
    """Compact summaries for index.json, from each recipe's recipe.json."""
    summaries = []
    for recipe_id in pack["recipes"]:
        with open(os.path.join(pack_dir, recipe_id, "recipe.json"), encoding="utf-8") as fh:
            recipe = json.load(fh)
        summary = {
            "id": recipe["id"],
            "pack": pack["id"],
            "version": pack["version"],
            "title": recipe["title"],
            "summary": recipe["summary"],
            "contract": recipe["contract"],
            "license": recipe["license"],
        }
        for key in ("tags", "shapes", "default_fps", "preview"):
            if recipe.get(key) is not None:
                summary[key] = recipe[key]
        summaries.append(summary)
    return summaries


def main():
    packs = []
    for pack_id in sorted(os.listdir(PACKS_DIR)):
        pack_dir = os.path.join(PACKS_DIR, pack_id)
        if not os.path.isdir(pack_dir):
            continue
        with open(os.path.join(pack_dir, "pack.json"), encoding="utf-8") as fh:
            pack = json.load(fh)
        sha256, size, archive_name = build_archive(pack["id"], pack["version"], pack_dir)
        packs.append(
            {
                "id": pack["id"],
                "version": pack["version"],
                "title": pack["title"],
                "summary": pack["summary"],
                "archive_url": f"{RAW_BASE}/{archive_name}",
                "sha256": sha256,
                "size_bytes": size,
                "license": pack["license"],
                "recipes": recipe_summaries(pack, pack_dir),
            }
        )
        print(f"built dist/{archive_name} ({size} bytes, sha256 {sha256[:12]}...)")
    index = {"schema_version": 1, "packs": packs}
    with open(INDEX_PATH, "w", encoding="utf-8") as fh:
        json.dump(index, fh, indent=2)
        fh.write("\n")
    print(f"wrote index.json with {len(packs)} pack(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
