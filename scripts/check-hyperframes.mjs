// Seek the actual recipe timelines with the pack's GSAP and plain objects
// as DOM targets. HyperFrames sets absolute seconds, including backwards
// seeks when workers render frames out of order.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import GSAP from "../packs/launch-kinetic/anime-ui-punch/assets/vendor/gsap.min.js";
import { ICONS, FRAME_COUNT } from "../packs/vfx-and-foley/lottie-micro-icons/icons.mjs";
import { createPlayer } from "../packs/vfx-and-foley/lottie-micro-icons/player.mjs";

const { gsap } = GSAP;

function loadTimeline(recipe, props) {
  const html = readFileSync(new URL(`../packs/${recipe}/index.html`, import.meta.url), "utf8");
  const script = html.match(/<script(?: type="module")?>([\s\S]*?)<\/script>/)[1];
  const window = { __facetProps: props };
  const targets = new Map();
  const icons = [];
  function element() {
    return {
      style: {}, opacity: 0, scale: 1, rotation: 0, x: 0, transformOrigin: "",
      appendChild() {},
      setAttribute(name, value) { this[name] = value; },
      set id(value) { targets.set("#" + value, this); },
    };
  }
  const document = {
    createElement: element,
    createElementNS(ns, tag) {
      const el = element();
      if (tag === "g") icons.push(el);
      return el;
    },
    getElementById(id) { return this.querySelector("#" + id); },
    querySelector(selector) {
      if (!targets.has(selector)) targets.set(selector, element());
      return targets.get(selector);
    },
    querySelectorAll(selector) { return [this.querySelector(selector)]; },
  };
  // The icon recipe's two ES imports are provided above.
  gsap.context(() => runInNewContext(script.replace(/^\s*import .*;$/gm, ""), {
    window, document, gsap, ICONS, FRAME_COUNT, createPlayer,
  }), document);
  return { timeline: window.__timelines.root, targets, icons };
}

function durationCases(fallback) {
  return [
    [{ duration: 60.6 }, 60.6],
    [{ durationSeconds: 1.25 }, 1.25],
    [{}, fallback],
    ...[0, -1, NaN, Infinity, "invalid"].map(duration => [{ duration }, fallback]),
  ];
}

for (const [name, seconds] of [["anime-ui-punch", 3], ["website-showcase", 8]]) {
  test(`${name} distributes ten beats across the requested duration`, () => {
    const beats = Array.from({ length: 10 }, (_, i) => `Beat ${i}`);
    for (const [props, duration] of durationCases(seconds)) {
      const { timeline, targets } = loadTimeline("launch-kinetic/" + name, { ...props, beats });
      assert.ok(timeline.paused());
      for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 7]) {
        timeline.seek((i + 0.5) * duration / beats.length);
        const visible = beats.filter((_, j) => targets.get("#facet-beat-" + j).opacity > 0.5);
        assert.deepEqual(visible, [beats[i]], `beat ${i} at duration ${duration}`);
      }
      assert.equal(timeline.duration(), duration);
      timeline.kill();
    }
  });
}

test("anime-ui-punch burst seeks deterministically with no overlap window (#11)", () => {
  const { timeline, targets } = loadTimeline("launch-kinetic/anime-ui-punch", {});
  const burst = targets.get("#burst");
  const state = t => {
    timeline.seek(t);
    return [Number(burst.scale.toFixed(4)), Number(Number(burst.opacity).toFixed(4))];
  };
  const times = [0, 0.35, 0.5, 0.69, 0.7, 0.72, 0.75, 0.8, 1, 1.4, 2.9];
  const forward = times.map(state);
  // Shuffled (out-of-order worker) seeks land on the same values.
  const shuffled = [1.4, 0.72, 0, 0.75, 0.35, 1, 0.7, 2.9, 0.5, 0.8, 0.69]
    .map(t => [t, state(t)]);
  for (const [t, value] of shuffled) {
    assert.deepEqual(value, forward[times.indexOf(t)], `burst at ${t}s`);
  }
  // Frame 0: burst collapsed, card poster present (not blank).
  assert.deepEqual(forward[0], [0, 1]);
  // No jump at the 0.70s hand-off: fully expanded, still opaque.
  assert.deepEqual(forward[times.indexOf(0.7)], [1, 1]);
  assert.deepEqual(forward[times.indexOf(1.4)], [1.4, 0]);
  timeline.kill();
});

test("lottie-micro-icons follows absolute time even when seek suppresses callbacks", () => {
  for (const [props, duration] of durationCases(4)) {
    const { timeline, icons } = loadTimeline("vfx-and-foley/lottie-micro-icons", props);
    // The first icon fades from 0 to 1 over its first eight of 30 frames.
    for (const [frame, opacity] of [[4, "0.500"], [16, "1.000"], [0, "0.000"], [2, "0.250"]]) {
      timeline.seek(duration * frame / FRAME_COUNT);
      assert.equal(icons[0].opacity, opacity, `frame ${frame} at duration ${duration}`);
    }
    assert.equal(timeline.duration(), duration);
    timeline.kill();
  }
});
