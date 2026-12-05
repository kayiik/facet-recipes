// procedural-foley — pure-JS WAV synthesis.
//
// Six sounds, all generated from a seed with zero dependencies, zero
// Math.random(), zero Date, zero network. The same (sound, seed, duration)
// always produces byte-identical WAV data: every random value comes from
// the Mulberry32 generator seeded by FNV-1a over (seed + sound).
//
// The canvas-frame recipe (recipe.mjs) imports synthesize() to draw the
// waveform; foley-cli.mjs writes the same samples to a .wav file.

export const SAMPLE_RATE = 44100;

export const SOUNDS = [
  { id: "whoosh", title: "Whoosh", summary: "Airy swell, for transitions and reveals." },
  { id: "pin-pop", title: "Pin pop", summary: "Short bright pop, for map pins and badges." },
  { id: "chime", title: "Chime", summary: "Soft two-note chime, for confirmations." },
  { id: "rubber-stamp", title: "Rubber stamp", summary: "Low thud, for approvals and stamps." },
  { id: "click", title: "Click", summary: "Dry UI tick, for taps and toggles." },
  { id: "paper-rustle", title: "Paper rustle", summary: "Paper shuffle, for document scenes." },
];

export function soundIds() {
  return SOUNDS.map((s) => s.id);
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createRng(seed) {
  let a = (typeof seed === "number" ? seed : hashSeed(String(seed))) >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(rng, n) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rng() * 2 - 1;
  return out;
}

// One-pole lowpass with a time-varying cutoff (0..1 of Nyquist).
function lowpass(input, cutoffAt) {
  const out = new Float32Array(input.length);
  let y = 0;
  for (let i = 0; i < input.length; i++) {
    const t = i / input.length;
    const a = Math.min(0.99, Math.max(0.01, cutoffAt(t)));
    y += a * (input[i] - y);
    out[i] = y;
  }
  return out;
}

function adsr(n, attack, decay, sustain = 0) {
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if (t < attack) env[i] = t / attack;
    else if (t < attack + decay) env[i] = 1 - (1 - sustain) * ((t - attack) / decay);
    else env[i] = sustain;
  }
  return env;
}

function tone(freq, n, sampleRate, decay) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    out[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * decay);
  }
  return out;
}

function mix(tracks) {
  const n = Math.max(...tracks.map((t) => t.length));
  const out = new Float32Array(n);
  for (const track of tracks) {
    for (let i = 0; i < track.length; i++) out[i] += track[i];
  }
  return out;
}

function normalize(samples, peak = 0.89) {
  let max = 0;
  for (const v of samples) max = Math.max(max, Math.abs(v));
  if (max === 0) return samples;
  const gain = peak / max;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = samples[i] * gain;
  return out;
}

function synthWhoosh(rng, n, sr) {
  const src = noise(rng, n);
  const swept = lowpass(src, (t) => 0.03 + 0.5 * Math.sin(Math.PI * t));
  const env = adsr(n, 0.25, 0.6, 0);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = swept[i] * env[i] * 1.6;
  return out;
}

function synthPinPop(rng, n, sr) {
  const click = noise(rng, Math.floor(sr * 0.008));
  const body = tone(1250, n, sr, 90);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = body[i] + (i < click.length ? click[i] * 0.8 : 0);
  return out;
}

function synthChime(rng, n, sr) {
  // A seeded shimmer: each partial gets a tiny detune and gain wobble
  // from the seed, so different seeds chime differently while the notes
  // stay the same.
  const partials = [880, 1318.5, 1760];
  const gains = [1, 0.6, 0.35];
  return mix(partials.map((freq, i) => {
    const detune = 1 + (rng() - 0.5) * 0.004;
    const t = tone(freq * detune, n, sr, 5 + i * 2);
    const g = gains[i] * (0.9 + rng() * 0.2);
    const out = new Float32Array(n);
    for (let j = 0; j < n; j++) out[j] = t[j] * g;
    return out;
  }));
}

function synthRubberStamp(rng, n, sr) {
  const thud = tone(82, n, sr, 26);
  const slap = noise(rng, Math.floor(sr * 0.03));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = thud[i] * 1.4 + (i < slap.length ? slap[i] * 0.5 * (1 - i / slap.length) : 0);
  }
  return out;
}

function synthClick(rng, n, sr) {
  const len = Math.floor(sr * 0.012);
  const src = noise(rng, len);
  const out = new Float32Array(n);
  for (let i = 0; i < len; i++) out[i] = src[i] * (1 - i / len) * 0.9;
  return out;
}

function synthPaperRustle(rng, n, sr) {
  const src = noise(rng, n);
  const shaped = lowpass(src, () => 0.35);
  const out = new Float32Array(n);
  // Rustle = noise gated by slow seeded swells.
  let gate = 0;
  for (let i = 0; i < n; i++) {
    if (i % 2205 === 0) gate = 0.25 + rng() * 0.75;
    const t = i / n;
    const env = Math.sin(Math.PI * Math.min(1, t * 1.15));
    out[i] = shaped[i] * gate * env * 1.4;
  }
  return out;
}

const SYNTHS = {
  "whoosh": synthWhoosh,
  "pin-pop": synthPinPop,
  "chime": synthChime,
  "rubber-stamp": synthRubberStamp,
  "click": synthClick,
  "paper-rustle": synthPaperRustle,
};

export const DEFAULT_DURATIONS = {
  "whoosh": 1.2,
  "pin-pop": 0.35,
  "chime": 1.4,
  "rubber-stamp": 0.5,
  "click": 0.12,
  "paper-rustle": 1.0,
};

// synthesize returns peak-normalised mono samples (-1 dBFS) for a sound.
// Deterministic: same (sound, seed, duration) always yields the same array.
export function synthesize(sound, { seed = "procedural-foley", duration, sampleRate = SAMPLE_RATE } = {}) {
  const synth = SYNTHS[sound];
  if (!synth) throw new Error(`unknown foley sound ${JSON.stringify(sound)}; want one of ${soundIds().join(", ")}`);
  const seconds = duration || DEFAULT_DURATIONS[sound];
  const n = Math.max(1, Math.round(seconds * sampleRate));
  const rng = createRng(`${seed}:${sound}`);
  return normalize(synth(rng, n, sampleRate));
}

// encodeWav renders 16-bit PCM mono WAV bytes for samples.
export function encodeWav(samples, sampleRate = SAMPLE_RATE) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buf);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + n * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  return new Uint8Array(buf);
}
