// zdog-pseudo3d-diagram — canvas-frame recipe.
// Lightweight zero-WebGL pseudo-3D explainer: a bar chart built from flat
// Zdog boxes plus a cone and hemisphere, slowly rotating. Zdog is vendored
// in this folder (zdog.dist.min.js, MIT) so the recipe stays offline; no
// Zdog source was modified. Pure function of (frame, seed, props).
//
// Loading note: Zdog ships as a UMD bundle, which cannot run as an ES
// module (its wrapper assigns to a `this` that is undefined in modules).
// init() therefore loads it as a classic <script> from the same folder,
// which lets the UMD wrapper attach `window.Zdog` normally.

export const meta = {
  id: "zdog-pseudo3d-diagram",
  width: 1920,
  height: 1080,
  fps: 24,
  duration: 6,
  seed: "zdog-1",
};

let illo = null;

function loadClassicScript(document, src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("failed to load " + src));
    document.head.appendChild(s);
  });
}

export async function init(ctx, o) {
  await loadClassicScript(o.document, "./zdog.dist.min.js");
  const Zdog = globalThis.Zdog;
  if (!Zdog) throw new Error("Zdog failed to load from ./zdog.dist.min.js");
  const canvas = o.canvas;
  // Zoom scales with frame height so the diorama fits at any render size
  // (at 1080p the scene spans ~660px of the 1080px frame).
  const zoom = (o.height / 1080) * 1.6;
  illo = new Zdog.Illustration({ element: canvas, zoom });

  // Ground disc.
  new Zdog.Ellipse({
    addTo: illo, diameter: 340, stroke: 14, color: "#e8e0cc",
    rotate: { x: Math.PI / 2 }, translate: { y: 130 },
  });

  const defs = [
    { x: -150, h: 120, color: "#2e5fa3" },
    { x: -50, h: 200, color: "#c8502e" },
    { x: 50, h: 280, color: "#5d7d4a" },
    { x: 150, h: 170, color: "#e8a13a" },
  ];
  for (const d of defs) {
    new Zdog.Box({
      addTo: illo, width: 64, height: d.h, depth: 64, stroke: 2,
      color: d.color, leftFace: "#00000022", rightFace: "#ffffff22",
      topFace: "#ffffff44", translate: { x: d.x, y: 130 - d.h / 2 },
    });
  }

  // A cone and a hemisphere as explainer props.
  new Zdog.Cone({
    addTo: illo, diameter: 90, length: 110, stroke: 2, color: "#7a4a8a",
    translate: { x: -260, y: 130 - 55 }, rotate: { z: Math.PI },
  });
  new Zdog.Hemisphere({
    addTo: illo, diameter: 90, stroke: 2, color: "#2a7f7f",
    translate: { x: 260, y: 130 - 45 },
  });

  // A short pointer rod rising from the tallest bar, with a dot on top.
  // Kept short so it stays inside the frame at any render size.
  new Zdog.Shape({
    addTo: illo, path: [{ y: -30 }, { y: -110 }], stroke: 6, color: "#23201c",
    translate: { x: 50, y: 130 - 280 },
  });
  new Zdog.Ellipse({
    addTo: illo, diameter: 26, stroke: 4, color: "#c8502e",
    translate: { x: 50, y: 130 - 280 - 122 },
  });
}

export function renderFrame(ctx, o) {
  const { width, height, t, duration, props } = o;
  const spin = typeof props.spin === "number" ? props.spin : 1;
  // Clear + backdrop (Zdog draws on top of the 2d canvas).
  ctx.fillStyle = "#f7f2e6";
  ctx.fillRect(0, 0, width, height);
  // Soft floor shadow.
  ctx.fillStyle = "rgba(46,38,32,0.08)";
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.72, 520, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  const p = Math.min(1, Math.max(0, t / duration));
  illo.rotate.y = -0.6 + p * 1.5 * spin;
  illo.rotate.x = -0.28 + Math.sin(t * 0.6) * 0.04;
  illo.updateRenderGraph();

  // Caption band at the bottom so the text never sits on the bars.
  const S = height / 1080;
  ctx.fillStyle = "#f7f2e6";
  ctx.fillRect(0, height - 130 * S, width, 130 * S);
  ctx.fillStyle = "#23201c";
  ctx.font = `600 ${Math.round(44 * S)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("PSEUDO-3D, ZERO WEBGL", width / 2, height - 52 * S);
  ctx.textAlign = "left";
}
