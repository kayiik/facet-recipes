#!/usr/bin/env python3
"""Build pack archives and the registry index for kayiik/facet-recipes.

For every pack in packs/<pack>/ (with a pack.json), this zips the pack
contents deterministically (sorted entries, fixed timestamps) into
dist/<pack>-<version>.zip and writes index.json at the repo root with the
SHA-256 pin and size for each archive — exactly what Facet's recipe
client (`facet recipes install`) verifies before unpacking.

By default, archive URLs point to dist on main. An alternate archive ref
and index filename let staging point at its own pack archives. The script
regenerates the whole index from the packs/ tree, so landing another
pack's PR just means re-running it (and resolving the index.json
conflict) — never hand-edit index.json.

Usage:
    python3 scripts/build-index.py [--root DIR] [--dist DIR]
        [--archive-ref REF] [--index FILE]
"""
import argparse
import hashlib
import json
import os
import subprocess
import zipfile
from pathlib import Path

RAW_ROOT = "https://raw.githubusercontent.com/kayiik/facet-recipes"
FIXED_DATE = (2026, 1, 1, 0, 0, 0)


def check_pack_line_endings(root):
    """Reject text that Git would rewrite when it lands in the registry."""
    if not (root / ".git").exists():
        return

    try:
        result = subprocess.run(
            ["git", "-C", str(root), "ls-files", "--eol", "-z", "--cached", "--others", "--", "packs"],
            capture_output=True,
        )
    except OSError as error:
        raise SystemExit(f"Cannot check pack line endings: {error}") from error
    if result.returncode:
        raise SystemExit(f"Cannot check pack line endings: {os.fsdecode(result.stderr).strip()}")

    paths = set()
    for entry in result.stdout.split(b"\0"):
        metadata, _, path = entry.partition(b"\t")
        fields = metadata.split()
        if len(fields) >= 2 and fields[1] in (b"w/crlf", b"w/mixed") and b"eol=lf" in fields[2:]:
            paths.add(os.fsdecode(path))
    if paths:
        raise SystemExit("Save these pack files with LF line endings before rebuilding:\n  "
                         + "\n  ".join(sorted(paths)))


def pack_summary(recipe):
    return {
        "id": recipe["id"],
        "pack": recipe["pack"],
        "version": recipe["version"],
        "title": recipe["title"],
        "summary": recipe["summary"],
        "contract": recipe["contract"],
        "tags": recipe.get("tags", []),
        "shapes": recipe.get("shapes", []),
        "default_fps": recipe.get("default_fps", 0),
        "license": recipe["license"],
    }


def build_pack(pack_dir, dist_dir, archive_base):
    pack = json.loads((pack_dir / "pack.json").read_text(encoding="utf-8"))
    recipes = []
    for recipe_dir in sorted(p for p in pack_dir.iterdir() if p.is_dir()):
        recipe_path = recipe_dir / "recipe.json"
        if recipe_path.is_file():
            recipes.append(json.loads(recipe_path.read_text(encoding="utf-8")))
    if not recipes:
        raise SystemExit(f"{pack_dir}: no recipes found")
    archive_name = f"{pack['id']}-{pack['version']}.zip"
    archive_path = dist_dir / archive_name
    files = sorted(
        (p for p in pack_dir.rglob("*") if p.is_file()),
        key=lambda p: p.relative_to(pack_dir).as_posix(),
    )
    with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for path in files:
            info = zipfile.ZipInfo(path.relative_to(pack_dir).as_posix(), date_time=FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3  # Store Unix permission bits on every host.
            info.external_attr = 0o644 << 16
            zf.writestr(info, path.read_bytes())
    data = archive_path.read_bytes()
    return {
        "id": pack["id"],
        "version": pack["version"],
        "title": pack["title"],
        "summary": pack["summary"],
        "archive_url": f"{archive_base}/{archive_name}",
        "sha256": hashlib.sha256(data).hexdigest(),
        "size_bytes": len(data),
        "license": pack["license"],
        "recipes": [pack_summary(r) for r in sorted(recipes, key=lambda r: r["id"])],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--dist", default="dist")
    ap.add_argument("--archive-ref", default="main", help="Git ref hosting the dist archives")
    ap.add_argument("--index", default="index.json", help="index filename relative to the root")
    args = ap.parse_args()
    root = Path(args.root)
    check_pack_line_endings(root)
    dist_dir = root / args.dist
    dist_dir.mkdir(parents=True, exist_ok=True)
    packs_dir = root / "packs"
    archive_base = f"{RAW_ROOT}/{args.archive_ref}/dist"
    packs = []
    for pack_dir in sorted(p for p in packs_dir.iterdir() if p.is_dir()):
        packs.append(build_pack(pack_dir, dist_dir, archive_base))
    index = {"schema_version": 1, "packs": packs}
    index_path = root / args.index
    index_path.write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8", newline="\n")
    for p in packs:
        print(f"{p['id']}@{p['version']}: {p['size_bytes']} bytes, sha256 {p['sha256'][:12]}…, "
              f"{len(p['recipes'])} recipes")
    print(f"wrote {index_path} with {len(packs)} pack(s)")


if __name__ == "__main__":
    main()
