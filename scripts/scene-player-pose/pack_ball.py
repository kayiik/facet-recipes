#!/usr/bin/env python3
"""Pack the facet ball fixture into a GLB with one translation clip.

Usage: pack_ball.py <ball.gltf> <out.glb>

Adds a single linear animation "move": node "ball" translation
x = 0 -> 1 m over t = 0 -> 1 s. This is the moving-rigid-prop case for
the cyan-body overlay regression: the wire overlay must track the
solid exactly while the mesh node itself is animated.
"""
import base64, json, struct, sys

src = json.load(open(sys.argv[1]))
buf = bytearray(base64.b64decode(src["buffers"][0]["uri"].split(",", 1)[1]))

def append_f32(values):
    while len(buf) % 4:
        buf.append(0)
    off = len(buf)
    buf.extend(struct.pack(f"<{len(values)}f", *values))
    return off

# Sampler input (times) and output (vec3 translations).
t_off = append_f32([0.0, 1.0])
v_off = append_f32([0.0, 0.0, 0.0, 1.0, 0.0, 0.0])
views = src.setdefault("bufferViews", [])
accs = src.setdefault("accessors", [])
views.append({"buffer": 0, "byteOffset": t_off, "byteLength": 8})
t_acc = len(accs)
accs.append({"bufferView": len(views) - 1, "componentType": 5126, "count": 2,
             "type": "SCALAR", "min": [0.0], "max": [1.0]})
views.append({"buffer": 0, "byteOffset": v_off, "byteLength": 24})
v_acc = len(accs)
accs.append({"bufferView": len(views) - 1, "componentType": 5126, "count": 2,
             "type": "VEC3", "min": [0.0, 0.0, 0.0], "max": [1.0, 0.0, 0.0]})
src["animations"] = [{
    "name": "move",
    "samplers": [{"input": t_acc, "output": v_acc, "interpolation": "LINEAR"}],
    "channels": [{"sampler": 0, "target": {"node": 0, "path": "translation"}}],
}]
src["buffers"] = [{"byteLength": len(buf)}]
js = json.dumps(src, separators=(",", ":")).encode()
js += b" " * ((4 - len(js) % 4) % 4)
binp = bytes(buf) + b"\0" * ((4 - len(buf) % 4) % 4)
total = 12 + 8 + len(js) + 8 + len(binp)
out = struct.pack("<III", 0x46546C67, 2, total)
out += struct.pack("<II", len(js), 0x4E4F534A) + js
out += struct.pack("<II", len(binp), 0x004E4942) + binp
open(sys.argv[2], "wb").write(out)
print(sys.argv[2], "ball move clip packed")
