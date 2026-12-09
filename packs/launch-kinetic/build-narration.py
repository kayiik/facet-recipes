#!/usr/bin/env python3
"""Build launch-kinetic 0.1.2 narration WAVs with Piper (offline).

Voice: Piper 1.8.0, en_US-lessac-medium (facet's pinned voice,
rhasspy/piper-voices v1.0.0, SHA-256 pinned in facet's pins.go).
Narration is real speech, one segment per visual beat, placed at the
time the beat is on screen; the track is padded with silence to exactly
the demo duration so the muxed MP4's audio matches the video within the
objective gate's 150 ms tolerance.

Usage: build-narration.py [out-root]
Writes <out-root>/<recipe>/assets/narration.wav + narration.txt.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

PIPER = os.environ.get("PIPER_BIN",
                       "/home/hatch/workspace/.cleanbox-012/runtime/dependencies/piper/bin/piper")
VOICE = os.environ.get("PIPER_VOICE",
                       "/home/hatch/workspace/.cleanbox-012/runtime/dependencies/voices/en_US-lessac-medium")
WORK = Path(tempfile.gettempdir()) / "launch-kinetic-narration"

# recipe -> (video duration seconds, [(text, start_sec), ...])
SCRIPTS = {
    "anime-ui-punch": (3.0, [
        ("Shipped! Your launch is live. Facet.", 0.0),
    ]),
    "website-showcase": (8.0, [
        ("Ship your launch in one reel. Hero in focus. One clear call to action. Three proof points.", 0.0),
    ]),
    "saas-launch-reel": (12.0, [
        ("Facet. Video, composed by agents.", 0.2),
        ("Deterministic renders. Offline by default. Agent-first tools.", 4.1),
        ("Video, composed by agents. Try Facet.", 8.5),
    ]),
    "quick-vertical-hook": (6.0, [
        ("Your launch, in one reel.", 0.1),
        ("One prompt. One render. One reel.", 2.6),
    ]),
}


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise SystemExit(f"FAILED: {' '.join(map(str, cmd))}\n{r.stdout}\n{r.stderr}")
    return r


def duration(path):
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "json", str(path)])
    return float(json.loads(r.stdout)["format"]["duration"])


def main():
    pack_dir = Path(__file__).resolve().parent
    out_root = Path(sys.argv[1] if len(sys.argv) > 1 else pack_dir)
    WORK.mkdir(parents=True, exist_ok=True)
    for recipe, (total, segments) in SCRIPTS.items():
        seg_paths = []
        for i, (text, start) in enumerate(segments):
            seg = WORK / f"{recipe}-{i}.wav"
            run([PIPER, "--model", VOICE + ".onnx", "--config", VOICE + ".onnx.json",
                 "--output_file", str(seg)], input=text)
            d = duration(seg)
            end = start + d
            print(f"{recipe} seg{i}: {d:.3f}s [{start:.1f}–{end:.3f}s] {text!r}")
            assert end <= total + 1e-9, f"{recipe} seg{i} overruns the film"
            if i + 1 < len(segments):
                assert end <= segments[i + 1][1] + 1e-9, f"{recipe} seg{i} collides with seg{i+1}"
            seg_paths.append((seg, start))
        # Assemble: silence bed of exactly `total`, segments delayed onto it.
        inputs = ["-f", "lavfi", "-t", str(total), "-i", "anullsrc=r=48000:cl=stereo"]
        filt = []
        for j, (seg, start) in enumerate(seg_paths):
            inputs += ["-i", str(seg)]
            ms = int(round(start * 1000))
            filt.append(f"[{j + 1}:a]aresample=48000,adelay={ms}:all=1[a{j}]")
        mix = "".join(f"[a{j}]" for j in range(len(seg_paths)))
        filt.append(f"[0:a]{mix}amix=inputs={len(seg_paths) + 1}:normalize=0,atrim=0:{total}[out]")
        out = out_root / recipe / "assets" / "narration.wav"
        out.parent.mkdir(parents=True, exist_ok=True)
        run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *inputs,
             "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le", str(out)])
        d = duration(out)
        print(f"{recipe}: narration.wav {d:.3f}s (target {total:.3f}s) -> {out}")
        assert abs(d - total) < 0.01, f"{recipe}: assembled duration {d} != {total}"
        txt = out.with_name("narration.txt")
        txt.write_text(
            "Narration for the demo film, synthesised offline with Piper 1.8.0\n"
            "voice en_US-lessac-medium (rhasspy/piper-voices v1.0.0).\n"
            "Regenerate from the pack root:\n"
            "  PIPER_BIN=<path/to/piper> PIPER_VOICE=<path/to/en_US-lessac-medium>\n"
            "  python3 build-narration.py\n"
            "Facet installs both: `facet install piper` (voice beside the venv\n"
            "under runtime/dependencies/voices/).\n\n"
            + "".join(f"[{start:.1f}s] {text}\n" for text, start in segments))
    print("OK")


if __name__ == "__main__":
    main()
