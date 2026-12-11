// saas-launch-reel — Remotion atelier recipe.
//
// Three-act product reveal with kinetic typography. All motion comes from
// useCurrentFrame() with interpolate()/spring(); particles use Remotion's
// seeded random() — no unseeded RNG, no wall clock, no network, no web fonts
// (system sans-serif stack only), so a render is deterministic.
//
// Atelier entry: facet's video_compose renders this with
//   {"render_runtime": "remotion", "composition_mode": "atelier",
//    "bespoke": {"entry": "<install-dir>/saas-launch-reel/LaunchReel.tsx",
//                "composition_id": "saas-launch-reel"}}
// Width/height/fps/duration come from props via calculateMetadata.
import React from "react";
import {
  AbsoluteFill,
  Composition,
  interpolate,
  registerRoot,
  spring,
  useCurrentFrame,
  useVideoConfig,
  random,
} from "remotion";

export type LaunchReelProps = {
  product?: string;
  tagline?: string;
  features?: string[];
  accent?: string;
  width?: number;
  height?: number;
  fps?: number;
  durationSeconds?: number;
  duration?: number;
  title?: string;
  subtitle?: string;
  beats?: string[];
  footer?: string;
};

const DEFAULT_FEATURES = ["Deterministic renders", "Offline by default", "Agent-first tools"];

function Letters({ text, frame, fps, delay, size, color }: {
  text: string;
  frame: number;
  fps: number;
  delay: number;
  size: number;
  color: string;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      {text.split("").map((ch, i) => {
        const s = spring({ frame: frame - delay - i * 2, fps, config: { damping: 12, stiffness: 180 } });
        const y = interpolate(s, [0, 1], [40, 0]);
        // Frame 0 is the poster: letters are visible at full opacity and
        // settle upward from a 40px offset, instead of fading in from
        // opacity 0 (which left frame 0 blank — 99.7% uniform).
        const opacity = 1;
        return (
          <span key={i} style={{ display: "inline-block", transform: `translateY(${y}px)`, opacity, fontSize: size, fontWeight: 800, color, fontFamily: "sans-serif" }}>
            {ch === " " ? "\u00a0" : ch}
          </span>
        );
      })}
    </div>
  );
}

function Particles({ seed, width, height, frame }: { seed: string; width: number; height: number; frame: number }) {
  // The particle field is the film's ambient motion, and it must be
  // MONOTONIC, not oscillating: freezedetect compares each frame
  // against the last non-frozen reference frame, so dots that sway
  // back and forth keep returning to near the reference and the
  // acts' holds still read as frozen (2.6s in act 1, 3.3s in act 3
  // with the old sin() drift). These dots FALL like embers — steady
  // downward drift at 0.8–2.0px/frame, wrapping with an edge fade so
  // no dot ever pops in or out — plus a slow spotlight pan, so the
  // frame keeps moving away from its reference and the freeze clock
  // resets every few frames. All motion is seeded/frame-derived, so
  // renders stay deterministic.
  const dots = Array.from({ length: 160 }, (_, i) => {
    const x = random(`${seed}:x:${i}`) * width;
    const y0 = random(`${seed}:y:${i}`) * height;
    const r = 3 + random(`${seed}:r:${i}`) * 6;
    const speed = 0.8 + random(`${seed}:v:${i}`) * 1.2;
    const y = (y0 + frame * speed) % height;
    const edge = Math.min(y, height - y, 48) / 48;
    const sway = Math.sin(frame / 30 + i) * 6;
    return { x: x + sway, y, r, o: (0.2 + random(`${seed}:o:${i}`) * 0.3) * edge };
  });
  return (
    <AbsoluteFill>
      {dots.map((d, i) => (
        <div key={i} style={{ position: "absolute", left: d.x, top: d.y, width: d.r, height: d.r, borderRadius: "50%", background: "#4cc9f0", opacity: d.o }} />
      ))}
    </AbsoluteFill>
  );
}

export const LaunchReel: React.FC<LaunchReelProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const product = props.title || props.product || "Facet";
  const tagline = props.subtitle || props.tagline || "Video, composed by agents.";
  const features = props.beats && props.beats.length > 0 ? props.beats : props.features && props.features.length > 0 ? props.features : DEFAULT_FEATURES;
  const accent = props.accent || "#4cc9f0";
  const seconds = frame / fps;
  const vertical = height > width;
  const titleSize = Math.round(Math.min(width, height) * 0.14);
  const subSize = Math.round(Math.min(width, height) * 0.045);

  // Three acts are thirds of whatever duration was asked for
  // (facet#100): at the 12s default they are the original 0-4/4-8/8-12s,
  // at 60s each act stretches to 20s instead of the film ending at 12s
  // of content. Act 1 holds at full opacity, fading only at its end.
  const totalSeconds = durationInFrames / fps;
  const actLen = totalSeconds / 3;
  const fade = Math.min(0.6, actLen * 0.2);
  const act1 = interpolate(seconds, [actLen - fade, actLen], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act2In = interpolate(seconds, [actLen, actLen + fade], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act2Out = interpolate(seconds, [actLen * 2 - fade, actLen * 2], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act2 = act2In * act2Out;
  const act3 = interpolate(seconds, [actLen * 2, actLen * 2 + fade], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // Long beats lists rotate through act 2 three cards at a time.
  const beatWindow = features.length > 3
    ? Math.min(features.length - 3, Math.floor(Math.max(0, (seconds - actLen) / Math.max(actLen, 0.001)) * (features.length - 2)))
    : 0;

  // The spotlight pans slowly left-to-right across the film (42% to
  // 58%) — monotonic, like the falling particles, so the frame keeps
  // moving away from freezedetect's reference frame through the holds.
  const glowX = 42 + (frame / durationInFrames) * 16;
  return (
    // Spotlight stage: a radial glow behind the title, not a flat field —
    // so frame 0 (letters settling from a 40px offset) is a real poster,
    // not 95%+ one colour, which the dead-air gate reads as blank.
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at ${glowX}% 42%, #1e1e33 0%, #101018 75%)`, fontFamily: "sans-serif", overflow: "hidden" }}>
      <Particles seed="saas-launch-reel" width={width} height={height} frame={frame} />
      {act1 > 0 && (
        <AbsoluteFill style={{ opacity: act1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <Letters text={product} frame={frame} fps={fps} delay={6} size={titleSize} color="#f8f9fa" />
          <div style={{ marginTop: 24, fontSize: subSize, color: accent, opacity: 1 }}>
            Launch film
          </div>
        </AbsoluteFill>
      )}
      {act2 > 0 && (
        <AbsoluteFill style={{ opacity: act2, display: "flex", flexDirection: vertical ? "column" : "row", alignItems: "center", justifyContent: "center", gap: 32, padding: 64 }}>
          {features.slice(beatWindow, beatWindow + 3).map((f, i) => {
            const s = spring({ frame: frame - Math.round(actLen * fps) - i * 8, fps, config: { damping: 14 } });
            const y = interpolate(s, [0, 1], [60, 0]);
            return (
              <div key={i} style={{ transform: `translateY(${y}px)`, background: "#1a1a26", borderRadius: 20, padding: "28px 36px", maxWidth: vertical ? "80%" : 360, textAlign: "center" }}>
                <div style={{ fontSize: subSize, fontWeight: 700, color: "#f8f9fa" }}>{f}</div>
                <div style={{ marginTop: 8, width: 48, height: 6, borderRadius: 3, background: accent, marginLeft: "auto", marginRight: "auto" }} />
              </div>
            );
          })}
        </AbsoluteFill>
      )}
      {act3 > 0 && (
        <AbsoluteFill style={{ opacity: act3, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontSize: Math.round(subSize * 1.2), color: "#dee2e6", textAlign: "center", padding: "0 64px" }}>{tagline}</div>
          <div style={{ marginTop: 36, background: accent, color: "#101018", fontWeight: 800, fontSize: subSize, borderRadius: 999, padding: "18px 48px" }}>
            Try {product}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

export const SaasLaunchReelComposition = () => (
  <Composition
    id="saas-launch-reel"
    component={LaunchReel}
    durationInFrames={360}
    fps={30}
    width={1920}
    height={1080}
    defaultProps={{
      product: "Facet",
      tagline: "Video, composed by agents.",
      features: DEFAULT_FEATURES,
      accent: "#4cc9f0",
      durationSeconds: 12,
    }}
    calculateMetadata={({ props }) => {
      const p = props as LaunchReelProps;
      const fps = p.fps ?? 30;
      const durationSeconds = p.duration ?? p.durationSeconds ?? 12;
      return {
        width: p.width ?? 1920,
        height: p.height ?? 1080,
        fps,
        durationInFrames: Math.round(durationSeconds * fps),
      };
    }}
  />
);

export default LaunchReel;

// The atelier entry: facet's video_compose renders this file directly with
// `remotion render <stagedEntry> <composition_id>`, which requires the
// entry to register its root.
registerRoot(SaasLaunchReelComposition);
