#!/usr/bin/env python3
"""Validate recipe packs the same way Facet's recipe client does.

Mirrors internal/recipes/manifest.go (Recipe.Validate, Pack.Validate,
Index.Validate) plus the canvas-frame hygiene rules: the entry must export
`meta` and `renderFrame`, and recipe.mjs must not contain unseeded-random
or network calls (the runner enforces both at runtime; this catches them
at review time). Vendored libraries are exempt from the source scan —
they are pinned, hashed and attributed in THIRD_PARTY_NOTICES.md instead.

Usage:
    python3 scripts/validate-packs.py [packs-dir ...]
    python3 scripts/validate-packs.py            # validates packs/
    python3 scripts/validate-packs.py --index index.json
"""
import json
import re
import sys
from pathlib import Path

CONTRACTS = {"remotion", "hyperframes", "canvas-frame"}
REQUIRED = ["id", "pack", "version", "title", "summary", "entry", "license"]
FORBIDDEN_IN_RECIPE = ["Math.random(", "fetch("]
# Standard long-form prop contract (kayiik/facet#100): every recipe
# declares these so canvas_compose can stretch it to narration length
# with varied content instead of looping a fixed template.
STANDARD_PROPS = ["duration", "durationSeconds", "title", "subtitle", "beats", "footer"]


def strip_comments(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return "\n".join(line.split("//")[0] for line in src.splitlines())
HEX = set("0123456789abcdefABCDEF")

failures = []


def fail(msg):
    failures.append(msg)
    print(f"FAIL: {msg}", file=sys.stderr)


def plain_name(s):
    return isinstance(s, str) and s != "" and "/" not in s and "\\" not in s and ".." not in s


def check_recipe(recipe_path, pack_id, pack_version):
    try:
        recipe = json.loads(recipe_path.read_text())
    except Exception as e:  # noqa: BLE001 - report and continue
        fail(f"{recipe_path}: invalid JSON: {e}")
        return None
    label = f"recipe {recipe.get('id', recipe_path)}"
    for name in REQUIRED:
        if not str(recipe.get(name, "")).strip():
            fail(f"{label}: missing {name}")
    if recipe.get("schema_version") != 1:
        fail(f"{label}: schema_version {recipe.get('schema_version')!r}, want 1")
    if recipe.get("contract") not in CONTRACTS:
        fail(f"{label}: contract {recipe.get('contract')!r}, want one of remotion, hyperframes, canvas-frame")
    if not plain_name(recipe.get("id", "")):
        fail(f"{label}: id is not a plain name")
    if recipe.get("pack") != pack_id:
        fail(f"{label}: pack {recipe.get('pack')!r}, want {pack_id!r}")
    if recipe.get("version") != pack_version:
        fail(f"{label}: version {recipe.get('version')!r}, want {pack_version!r}")
    if recipe.get("id") != recipe_path.parent.name:
        fail(f"{label}: id does not match its folder {recipe_path.parent.name!r}")
    props = recipe.get("props_schema")
    if props is not None and not isinstance(props, dict):
        fail(f"{label}: props_schema is not an object")
    declared = (props or {}).get("properties") or {}
    for name in STANDARD_PROPS:
        if name not in declared:
            fail(f"{label}: props_schema lacks standard prop {name!r} (facet#100)")
    entry = recipe_path.parent / str(recipe.get("entry", ""))
    if not entry.is_file():
        fail(f"{label}: entry {recipe.get('entry')!r} not found")
        return recipe
    if recipe.get("contract") == "canvas-frame":
        src = strip_comments(entry.read_text(errors="replace"))
        for bad in FORBIDDEN_IN_RECIPE:
            if bad in src:
                fail(f"{label}: entry contains forbidden {bad!r}")
        if "export const meta" not in src and "export const meta =" not in src:
            fail(f"{label}: entry does not export meta")
        if "renderFrame" not in src:
            fail(f"{label}: entry does not define renderFrame")
        # Stock video must seek deterministically (facet#90, C3-12):
        # setting currentTime and drawing immediately captures whatever
        # frame the decoder held. Use the harness drawVideo helper
        # (awaits seeked) or await seeked explicitly.
        if "currentTime" in src and "seeked" not in src and "drawVideo" not in src:
            fail(f"{label}: entry sets currentTime without awaiting seeked; use frameOpts.drawVideo (facet#90)")
    return recipe


def check_index(index_path):
    try:
        index = json.loads(index_path.read_text())
    except Exception as e:  # noqa: BLE001
        fail(f"{index_path}: invalid JSON: {e}")
        return
    if index.get("schema_version") != 1:
        fail(f"{index_path}: schema_version {index.get('schema_version')!r}, want 1")
    seen = set()
    for pack in index.get("packs", []):
        key = f"{pack.get('id')}@{pack.get('version')}"
        if key in seen:
            fail(f"{index_path}: pack {key} listed twice")
        seen.add(key)
        for name in ["id", "version", "archive_url", "sha256", "license"]:
            if not str(pack.get(name, "")).strip():
                fail(f"{index_path}: pack {pack.get('id')!r} missing {name}")
        sha = pack.get("sha256", "")
        if len(sha) != 64 or any(c not in HEX for c in sha):
            fail(f"{index_path}: pack {pack.get('id')!r} sha256 is not 64 hex characters")
        if pack.get("size_bytes", -1) < 0:
            fail(f"{index_path}: pack {pack.get('id')!r} has a negative size_bytes")
        if not plain_name(pack.get("id", "")) or not plain_name(pack.get("version", "")):
            fail(f"{index_path}: pack {pack.get('id')!r} id/version is not a plain name")
        if not pack.get("recipes"):
            fail(f"{index_path}: pack {pack.get('id')!r} lists no recipes")
        for r in pack.get("recipes", []):
            if not plain_name(r.get("id", "")):
                fail(f"{index_path}: pack {pack.get('id')!r} lists recipe {r.get('id')!r}, not a plain name")
            if r.get("pack") not in ("", pack.get("id")):
                fail(f"{index_path}: pack {pack.get('id')!r} lists recipe from pack {r.get('pack')!r}")
            if r.get("version") not in ("", pack.get("version")):
                fail(f"{index_path}: pack {pack.get('id')!r} lists recipe at version {r.get('version')!r}")
            if r.get("contract") not in CONTRACTS:
                fail(f"{index_path}: pack {pack.get('id')!r} lists recipe with contract {r.get('contract')!r}")


def main(argv):
    argv = list(argv)
    index_arg = None
    if "--index" in argv:
        i = argv.index("--index")
        index_arg = argv[i + 1]
        del argv[i:i + 2]
    args = [a for a in argv if not a.startswith("--")]
    roots = [Path(a) for a in args] or [Path("packs")]
    total = 0
    for root in roots:
        if not root.is_dir():
            fail(f"{root}: no such packs directory")
            continue
        for pack_dir in sorted(p for p in root.iterdir() if p.is_dir()):
            pack_json = pack_dir / "pack.json"
            if not pack_json.is_file():
                fail(f"{pack_dir}: missing pack.json")
                continue
            pack = json.loads(pack_json.read_text())
            if pack.get("id") != pack_dir.name:
                fail(f"{pack_dir}: pack.json id {pack.get('id')!r} != folder {pack_dir.name!r}")
            for recipe_dir in sorted(p for p in pack_dir.iterdir() if p.is_dir()):
                recipe_path = recipe_dir / "recipe.json"
                if not recipe_path.is_file():
                    fail(f"{recipe_dir}: missing recipe.json")
                    continue
                if check_recipe(recipe_path, pack.get("id"), pack.get("version")) is not None:
                    total += 1
    if index_arg:
        check_index(Path(index_arg))
    print(f"validated {total} recipe(s), {len(failures)} failure(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
