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
        const opacity = interpolate(s, [0, 1], [0, 1]);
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
  const dots = Array.from({ length: 48 }, (_, i) => {
    const x = random(`${seed}:x:${i}`) * width;
    const y = random(`${seed}:y:${i}`) * height;
    const r = 2 + random(`${seed}:r:${i}`) * 5;
    const drift = Math.sin(frame / 30 + i) * 12;
    return { x, y: y + drift, r, o: 0.12 + random(`${seed}:o:${i}`) * 0.2 };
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
  const product = props.product || "Facet";
  const tagline = props.tagline || "Video, composed by agents.";
  const features = props.features && props.features.length > 0 ? props.features : DEFAULT_FEATURES;
  const accent = props.accent || "#4cc9f0";
  const seconds = frame / fps;
  const vertical = height > width;
  const titleSize = Math.round(Math.min(width, height) * 0.14);
  const subSize = Math.round(Math.min(width, height) * 0.045);

  // Act 1: 0–4s product reveal. Act 2: 4–8s features. Act 3: 8–12s tagline + CTA.
  // Act 1 holds at full opacity and only fades out at the end of the act.
  const act1 = interpolate(seconds, [3.4, 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act2In = interpolate(seconds, [4, 4.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act2Out = interpolate(seconds, [7.4, 8], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act2 = act2In * act2Out;
  const act3 = interpolate(seconds, [8, 8.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  void durationInFrames;

  return (
    <AbsoluteFill style={{ background: "#101018", fontFamily: "sans-serif", overflow: "hidden" }}>
      <Particles seed="saas-launch-reel" width={width} height={height} frame={frame} />
      {act1 > 0 && (
        <AbsoluteFill style={{ opacity: act1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <Letters text={product} frame={frame} fps={fps} delay={6} size={titleSize} color="#f8f9fa" />
          <div style={{ marginTop: 24, fontSize: subSize, color: accent, opacity: interpolate(frame, [18, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
            Launch film
          </div>
        </AbsoluteFill>
      )}
      {act2 > 0 && (
        <AbsoluteFill style={{ opacity: act2, display: "flex", flexDirection: vertical ? "column" : "row", alignItems: "center", justifyContent: "center", gap: 32, padding: 64 }}>
          {features.slice(0, 3).map((f, i) => {
            const s = spring({ frame: frame - 4 * fps - i * 8, fps, config: { damping: 14 } });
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
      const durationSeconds = p.durationSeconds ?? 12;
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
