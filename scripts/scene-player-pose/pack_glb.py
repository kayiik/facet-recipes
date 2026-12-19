#!/usr/bin/env python3
"""Pack a glTF (data-URI buffers) into GLBs, optionally keeping one clip.

Usage: pack_glb.py <hero.gltf> <outdir>
Writes <outdir>/hero-all.glb (every clip) and <outdir>/hero-kick.glb
(the "kick" clip alone) — the pair the pose regression compares.
"""
import base64, copy, json, os, struct, sys

src_path, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
src = json.load(open(src_path))
buf = base64.b64decode(src["buffers"][0]["uri"].split(",", 1)[1])

def write(name, keep):
    d = copy.deepcopy(src)
    if keep is not None:
        d["animations"] = [a for a in d["animations"] if a["name"] in keep]
    d["buffers"] = [{"byteLength": len(buf)}]
    js = json.dumps(d, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    binp = buf + b"\0" * ((4 - len(buf) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binp)
    out = struct.pack("<III", 0x46546C67, 2, total)
    out += struct.pack("<II", len(js), 0x4E4F534A) + js
    out += struct.pack("<II", len(binp), 0x004E4942) + binp
    path = os.path.join(outdir, name)
    open(path, "wb").write(out)
    print(path, [a["name"] for a in d["animations"]])

write("hero-all.glb", None)
write("hero-kick.glb", {"kick"})
