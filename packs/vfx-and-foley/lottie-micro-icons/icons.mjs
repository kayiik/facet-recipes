// lottie-micro-icons — seekable vector icon kit.
//
// Twelve original micro-icons as SVG path data, each with keyframed
// scale/rotate/translate/opacity over a 30-frame loop. No Lottie runtime
// is vendored: player.mjs implements the one API the recipe promises,
// goToAndStop(frame), in ~80 lines. Technique inspired by airbnb/lottie-web
// (MIT); all path data and code here is original.
export const FRAME_COUNT = 30;

export const ICONS = [
  { id: "play", title: "Play", paths: ["M8 5 L19 12 L8 19 Z"], keys: [
    { frame: 0, scale: 0.6, rotate: 0, x: 0, y: 0, opacity: 0 },
    { frame: 8, scale: 1.15, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 14, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "pause", title: "Pause", paths: ["M7 5 h4 v14 h-4 Z", "M13 5 h4 v14 h-4 Z"], keys: [
    { frame: 0, scale: 0.6, rotate: 0, x: 0, y: 0, opacity: 0 },
    { frame: 8, scale: 1.1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 14, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "check", title: "Check", paths: ["M4 12.5 L9.5 18 L20 6.5 L18 4.5 L9.5 14 L6 10.5 Z"], keys: [
    { frame: 0, scale: 0.5, rotate: -20, x: 0, y: 0, opacity: 0 },
    { frame: 10, scale: 1.1, rotate: 4, x: 0, y: 0, opacity: 1 },
    { frame: 16, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "x", title: "Close", stroke: true, paths: ["M6 6 L18 18 M18 6 L6 18"], keys: [
    { frame: 0, scale: 0.5, rotate: -90, x: 0, y: 0, opacity: 0 },
    { frame: 10, scale: 1.1, rotate: 8, x: 0, y: 0, opacity: 1 },
    { frame: 16, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "arrow-right", title: "Arrow right", stroke: true, paths: ["M3 12 h16 M13 6 l6 6 -6 6"], keys: [
    { frame: 0, scale: 1, rotate: 0, x: -8, y: 0, opacity: 0 },
    { frame: 10, scale: 1, rotate: 0, x: 2, y: 0, opacity: 1 },
    { frame: 20, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "star", title: "Star", paths: ["M12 2 L14.7 8.6 L21.5 9.2 L16.7 13.9 L18.2 20.6 L12 17 L5.8 20.6 L7.3 13.9 L2.5 9.2 L9.3 8.6 Z"], keys: [
    { frame: 0, scale: 0.4, rotate: -40, x: 0, y: 0, opacity: 0 },
    { frame: 10, scale: 1.2, rotate: 10, x: 0, y: 0, opacity: 1 },
    { frame: 16, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "heart", title: "Heart", paths: ["M12 21 C5 15 2 11 2 7.5 C2 4.5 4.5 2 7.5 2 C9.5 2 11 3.5 12 5 C13 3.5 14.5 2 16.5 2 C19.5 2 22 4.5 22 7.5 C22 11 19 15 12 21 Z"], keys: [
    { frame: 0, scale: 0.6, rotate: 0, x: 0, y: 0, opacity: 0 },
    { frame: 8, scale: 1.2, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 12, scale: 0.95, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 18, scale: 1.1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 24, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "bell", title: "Bell", paths: ["M12 3 C8 3 6 6 6 9.5 L6 14 L4 16.5 h16 L18 14 L18 9.5 C18 6 16 3 12 3 Z M10 19 a2 2 0 0 0 4 0 Z"], keys: [
    { frame: 0, scale: 0.6, rotate: 0, x: 0, y: 0, opacity: 0 },
    { frame: 8, scale: 1.1, rotate: -12, x: 0, y: 0, opacity: 1 },
    { frame: 14, scale: 1, rotate: 10, x: 0, y: 0, opacity: 1 },
    { frame: 20, scale: 1, rotate: -8, x: 0, y: 0, opacity: 1 },
    { frame: 26, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "search", title: "Search", paths: ["M10.5 3 a7.5 7.5 0 1 0 4.7 13.3 L21 22 L22 21 L16.2 15.2 A7.5 7.5 0 0 0 10.5 3 Z M10.5 5.5 a5 5 0 1 1 0 10 a5 5 0 0 1 0 -10 Z"], keys: [
    { frame: 0, scale: 0.6, rotate: 0, x: 0, y: 0, opacity: 0 },
    { frame: 10, scale: 1.1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 16, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "download", title: "Download", stroke: true, paths: ["M12 3 v12 M7 10 l5 5 5 -5 M4 20 h16"], keys: [
    { frame: 0, scale: 1, rotate: 0, x: 0, y: -6, opacity: 0 },
    { frame: 10, scale: 1, rotate: 0, x: 0, y: 1, opacity: 1 },
    { frame: 20, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "sparkle", title: "Sparkle", paths: ["M12 2 L14 10 L22 12 L14 14 L12 22 L10 14 L2 12 L10 10 Z"], keys: [
    { frame: 0, scale: 0.3, rotate: -30, x: 0, y: 0, opacity: 0 },
    { frame: 10, scale: 1.2, rotate: 12, x: 0, y: 0, opacity: 1 },
    { frame: 16, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 22, scale: 1.15, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
  { id: "bolt", title: "Bolt", paths: ["M13 2 L5 13 h5 L10 22 L19 10 h-5 Z"], keys: [
    { frame: 0, scale: 0.5, rotate: 0, x: 0, y: -6, opacity: 0 },
    { frame: 8, scale: 1.15, rotate: 0, x: 0, y: 1, opacity: 1 },
    { frame: 14, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
    { frame: 30, scale: 1, rotate: 0, x: 0, y: 0, opacity: 1 },
  ] },
];

export function iconById(id) {
  return ICONS.find((icon) => icon.id === id) || null;
}
