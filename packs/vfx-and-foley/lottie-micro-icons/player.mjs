// player.mjs — seekable vector icon player.
//
// The one API the recipe promises: goToAndStop(frame). Keyframes are
// interpolated linearly between surrounding keys, so any frame in
// [0, FRAME_COUNT] renders deterministically — no wall clock, no
// requestAnimationFrame, no Math.random().
//
// The player works on any object with setAttribute (a real SVG <g> in the
// browser, or a mock in node tests). Icons are drawn centred on
// (12, 12) in a 24x24 viewBox.
import { FRAME_COUNT } from "./icons.mjs";

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// interpolateKeys returns the interpolated keyframe at `frame`.
export function interpolateKeys(keys, frame) {
  const f = Math.max(0, Math.min(FRAME_COUNT, frame));
  if (f <= keys[0].frame) return { ...keys[0] };
  for (let i = 1; i < keys.length; i++) {
    if (f <= keys[i].frame) {
      const a = keys[i - 1], b = keys[i];
      const span = b.frame - a.frame || 1;
      const t = (f - a.frame) / span;
      return {
        frame: f,
        scale: lerp(a.scale, b.scale, t),
        rotate: lerp(a.rotate, b.rotate, t),
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        opacity: lerp(a.opacity, b.opacity, t),
      };
    }
  }
  return { ...keys[keys.length - 1], frame: f };
}

export function transformString(kf) {
  // Scale (and rotate) around the icon centre (12, 12), not the origin:
  // scaling around (0, 0) would shift the icon diagonally during pop-in
  // and clip past the 0 0 24 24 viewBox at overshoot.
  return `translate(${(12 + kf.x).toFixed(2)} ${(12 + kf.y).toFixed(2)}) rotate(${kf.rotate.toFixed(2)}) scale(${kf.scale.toFixed(3)}) translate(-12 -12)`;
}

// createPlayer binds one icon to one <g> element. goToAndStop(frame)
// applies the interpolated transform and opacity; getDuration returns
// the loop length in frames.
export function createPlayer(el, icon, { fps = 30 } = {}) {
  if (!icon || !Array.isArray(icon.keys) || icon.keys.length === 0) {
    throw new Error("createPlayer needs an icon with keyframes");
  }
  let frame = 0;
  return {
    icon,
    fps,
    getDuration() {
      return FRAME_COUNT;
    },
    getFrame() {
      return frame;
    },
    goToAndStop(next) {
      frame = Math.max(0, Math.min(FRAME_COUNT, next));
      const kf = interpolateKeys(icon.keys, frame);
      el.setAttribute("transform", transformString(kf));
      el.setAttribute("opacity", kf.opacity.toFixed(3));
      return kf;
    },
    goToAndPlay(next = 0) {
      // Stepping is the caller's job (GSAP timeline or the facet
      // renderer): goToAndPlay just seeks to the start of the loop.
      return this.goToAndStop(next);
    },
  };
}
