import React from "react";
import {
  AbsoluteFill,
  Composition,
  interpolate,
  registerRoot,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export interface EditorialDataCardProps {
  title?: string;
  subtitle?: string;
  leftLabel?: string;
  leftValue?: number;
  rightLabel?: string;
  rightValue?: number;
  unit?: string;
  source?: string;
  width?: number;
  height?: number;
  fps?: number;
  durationSeconds?: number;
  duration?: number;
  beats?: string[];
  footer?: string;
}

/**
 * editorial-data-card (remotion)
 *
 * Clean Vox/Kurzgesagt-style comparison & animated data card driven purely by
 * useCurrentFrame() with 9:16 and 16:9 safe-zone layout.
 */
export const EditorialDataCard: React.FC<EditorialDataCardProps> = ({
  title = "Fixed vs. Semantic Chunking",
  subtitle = "Top-5 Retrieval Recall (%)",
  leftLabel = "Fixed 512-Token",
  leftValue = 61,
  rightLabel = "Semantic Sections",
  rightValue = 89,
  unit = "%",
  source = "Benchmark fixture (MIT)",
  beats,
  footer,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const portrait = height > width;

  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 140 } });
  // Bars grow across the first half of whatever duration was asked
  // for (facet#100), not a fixed 0.4-1.6s window.
  const barProgress = interpolate(frame, [Math.round(durationInFrames * 0.07), Math.round(durationInFrames * 0.45)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const maxVal = Math.max(leftValue, rightValue, 1);
  // Title clears the top overlay band: >= 0.14h (facet#89).
  const safeTop = Math.ceil(height * 0.14);
  const safeBottom = portrait ? Math.round(height * 0.2) : Math.round(height * 0.12);
  const safeSide = portrait ? Math.round(width * 0.11) : Math.round(width * 0.07);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F7F2E7",
        color: "#1F1D1A",
        padding: `${safeTop}px ${safeSide}px ${safeBottom}px ${safeSide}px`,
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Frame 0 is the poster: settled at full opacity, no fade-from-blank (facet#89). */}
      <div style={{ opacity: 1, transform: `translateY(${(1 - enter) * 20}px)` }}>
        <div
          style={{
            display: "inline-block",
            backgroundColor: "#1F1D1A",
            color: "#F7F2E7",
            padding: "6px 14px",
            fontSize: portrait ? 22 : 18,
            fontWeight: 700,
            letterSpacing: "0.06em",
            marginBottom: 16,
          }}
        >
          EDITORIAL COMPARISON
        </div>
        <h1 style={{ fontSize: portrait ? 54 : 46, margin: 0, fontFamily: "ui-serif, Georgia, serif" }}>
          {title}
        </h1>
        <p style={{ fontSize: portrait ? 28 : 24, color: "#5A534A", marginTop: 10 }}>{subtitle}</p>
        {beats && beats.length > 0 && (
          <p style={{ fontSize: portrait ? 30 : 26, fontWeight: 700, color: "#1F1D1A", marginTop: 14 }}>
            {beats[Math.min(beats.length - 1, Math.floor((frame / Math.max(1, durationInFrames)) * beats.length))]}
          </p>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: portrait ? "column" : "row", gap: 36, alignItems: "stretch" }}>
        {[
          { label: leftLabel, val: leftValue, color: "#8C8477" },
          { label: rightLabel, val: rightValue, color: "#D6453A" },
        ].map((item) => {
          const pct = Math.round((item.val / maxVal) * 100 * barProgress);
          const shown = Math.round(item.val * barProgress);
          return (
            <div
              key={item.label}
              style={{
                flex: 1,
                backgroundColor: "#FFFDF7",
                border: "3px solid #1F1D1A",
                padding: 28,
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <div style={{ fontSize: portrait ? 30 : 24, fontWeight: 700 }}>{item.label}</div>
              <div style={{ fontSize: portrait ? 68 : 56, fontWeight: 900, color: item.color }}>
                {shown}
                {unit}
              </div>
              <div style={{ height: 26, backgroundColor: "#E6DEC8", width: "100%" }}>
                <div style={{ height: "100%", width: `${pct}%`, backgroundColor: item.color }} />
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ fontSize: portrait ? 22 : 18, color: "#6B6257" }}>{footer || source}</div>
    </AbsoluteFill>
  );
};

export default EditorialDataCard;

export const EditorialDataCardComposition = () => (
  <Composition
    id="editorial-data-card"
    component={EditorialDataCard}
    durationInFrames={180}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{
      title: "Fixed vs. Semantic Chunking",
      subtitle: "Top-5 Retrieval Recall (%)",
      leftLabel: "Fixed 512-Token",
      leftValue: 61,
      rightLabel: "Semantic Sections",
      rightValue: 89,
      unit: "%",
      source: "Benchmark fixture (MIT)",
    }}
    calculateMetadata={({ props }) => {
      const p = props as EditorialDataCardProps;
      const fps = p.fps ?? 30;
      const durationSeconds = p.duration ?? p.durationSeconds ?? 6;
      return {
        width: p.width ?? 1080,
        height: p.height ?? 1920,
        fps,
        durationInFrames: Math.round(durationSeconds * fps),
      };
    }}
  />
);

// facet's video_compose renders this file directly with
// `remotion render <stagedEntry> editorial-data-card`, which requires the
// entry to register its root.
registerRoot(EditorialDataCardComposition);
