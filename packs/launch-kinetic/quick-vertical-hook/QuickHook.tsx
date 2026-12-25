// quick-vertical-hook — Remotion atelier recipe.
//
// A 9:16 one-prompt vertical reel: a kinetic hook line, word by word,
// then three beats, then a progress bar. Text stays inside the 9:16 safe
// zone (central 70% of the height) so platform chrome never covers it.
// All motion from useCurrentFrame() + spring()/interpolate(); words use
// Remotion's seeded random() for a deterministic jitter. No unseeded RNG,
// no wall clock, no network, no web fonts.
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

export type QuickHookProps = {
  hook?: string;
  beats?: string[];
  accent?: string;
  width?: number;
  height?: number;
  fps?: number;
  durationSeconds?: number;
  duration?: number;
  title?: string;
  subtitle?: string;
  footer?: string;
};

const DEFAULT_BEATS = ["One prompt", "One render", "One reel"];

export const QuickHook: React.FC<QuickHookProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const hook = props.hook?.trim() || props.title?.trim() || "Your launch, in one reel.";
  const title = props.hook?.trim() ? props.title?.trim() : undefined;
  const subtitle = props.subtitle?.trim();
  const footer = props.footer?.trim();
  const beats = props.beats && props.beats.length > 0 ? props.beats : DEFAULT_BEATS;
  const accent = props.accent || "#ff6b35";
  const seconds = frame / fps;
  const words = hook.split(" ");
  const wordSize = Math.round(width * 0.11);
  const beatSize = Math.round(width * 0.055);
  const hookTravel = subtitle ? Math.min(50, height * 0.04) : 50;
  const beatGap = footer ? Math.min(20, height / 96) : 20;
  const beatPaddingY = footer ? Math.min(18, height * 18 / 1920) : 18;

  // Hook words: 0–2.5s. Beats: 2.5–5s. Progress bar runs the whole reel,
  // using the real reel length (durationInFrames / fps) so it stays in
  // sync when durationSeconds is overridden.
  const totalSeconds = durationInFrames / fps;
  const progress = interpolate(seconds, [0, totalSeconds], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    // Spotlight stage: a radial glow behind the hook, not a flat field —
    // so frame 0 (words settling from a 50px offset) is a real poster,
    // not 95%+ one colour, which the dead-air gate reads as blank.
    // The words cover only ~4% of the tall 9:16 frame.
    <AbsoluteFill style={{ background: "radial-gradient(700px 1000px at 50% 28%, #1e1e33 0%, #101018 75%)", fontFamily: "sans-serif", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: width * 0.1, right: width * 0.1, top: height * 0.16, display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
        {title && <div style={{ width: "100%", textAlign: "center", color: accent, fontSize: Math.round(width * .045), fontWeight: 700, marginBottom: height * .012 }}>{title}</div>}
        {words.map((word, i) => {
          const s = spring({ frame: frame - i * 3, fps, config: { damping: 11, stiffness: 200 } });
          const y = interpolate(s, [0, 1], [hookTravel, 0]);
          const jitter = (random(`quick-vertical-hook:jitter:${i}`) - 0.5) * 6;
          // Frame 0 is the poster: words are visible at full opacity and
          // settle upward from a 50px offset, instead of fading in from
          // opacity 0 (which left frame 0 blank — 99.3% uniform).
          return (
            <span key={i} style={{ display: "inline-block", transform: `translateY(${y + jitter}px)`, opacity: 1, fontSize: wordSize, fontWeight: 800, color: i === 0 ? accent : "#f8f9fa", marginRight: wordSize * 0.3 }}>
              {word}
            </span>
          );
        })}
        {subtitle && <div style={{ width: "100%", textAlign: "center", color: "#dee2e6", fontSize: Math.round(width * .047), marginTop: height * 0.012 + hookTravel + 3 }}>{subtitle}</div>}
      </div>
      <div style={{ position: "absolute", left: width * 0.1, right: width * 0.1, top: height * 0.48, display: "flex", flexDirection: "column", gap: beatGap }}>
        {beats.slice(0, Math.max(3, beats.length)).map((beat, i) => {
          // Beats sequence across the back half of whatever duration
          // was asked for (facet#100), not fixed 2.5s + 0.8s steps.
          const start = totalSeconds * 0.42 + i * ((totalSeconds * 0.5) / Math.max(1, beats.length));
          const s = spring({ frame: frame - Math.round(start * fps), fps, config: { damping: 14 } });
          const x = interpolate(s, [0, 1], [-40, 0]);
          const opacity = interpolate(s, [0, 1], [0, 1]);
          return (
            <div key={i} style={{ transform: `translateX(${x}px)`, opacity, background: "#1a1a26", borderLeft: `8px solid ${accent}`, borderRadius: 12, padding: `${beatPaddingY}px 24px`, fontSize: beatSize, fontWeight: 700, color: "#dee2e6" }}>
              {beat}
            </div>
          );
        })}
      </div>
      {footer && <div style={{ position: "absolute", left: width * .1, right: width * .1, bottom: height * .15, color: "#dee2e6", textAlign: "center", fontSize: Math.round(width * .04), fontWeight: 600 }}>{footer}</div>}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: height * 0.06, height: 10, background: "#2a2a3a" }}>
        <div style={{ width: `${progress * 100}%`, height: 10, background: accent }} />
      </div>
    </AbsoluteFill>
  );
};

export const QuickHookComposition = () => (
  <Composition
    id="quick-vertical-hook"
    component={QuickHook}
    durationInFrames={180}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{
      beats: DEFAULT_BEATS,
      accent: "#ff6b35",
      durationSeconds: 6,
    }}
    calculateMetadata={({ props }) => {
      const p = props as QuickHookProps;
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

export default QuickHook;

// The atelier entry: facet's video_compose renders this file directly with
// `remotion render <stagedEntry> <composition_id>`, which requires the
// entry to register its root.
registerRoot(QuickHookComposition);
