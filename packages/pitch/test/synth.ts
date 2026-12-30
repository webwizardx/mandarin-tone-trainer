/** Pitch in Hz at x, where x runs from 0 (start of the voice) to 1 (end). */
export type Curve = (x: number) => number;

export type Take = {
  samples: Float32Array;
  sampleRate: number;
  /** True pitch at time t. Before and after the voice, the pitch at its nearest end. */
  hzAt: (t: number) => number;
  voiceStart: number;
  voiceEnd: number;
};

/** Straight lines, in semitones, between [x, semitones above baseHz] points. */
export function curve(baseHz: number, points: [number, number][]): Curve {
  return (x) => {
    let i = 1;
    while (i < points.length - 1 && x > points[i]![0]) i++;
    const [x0, st0] = points[i - 1]!;
    const [x1, st1] = points[i]!;
    return baseHz * 2 ** ((st0 + ((st1 - st0) * (x - x0)) / (x1 - x0)) / 12);
  };
}

const FORMANTS = [
  { hz: 800, width: 130 },
  { hz: 1200, width: 150 },
  { hz: 2600, width: 250 },
];

/** A vowel-like voice: harmonics shaped by the formants of "a", with silence around it. */
export function synthesize(
  pitch: Curve,
  { sampleRate = 48_000, voiced = 0.45, silence = 0.15, noise = 0.002, level = 0.3 } = {},
): Take {
  const voiceStart = silence;
  const voiceEnd = silence + voiced;
  const samples = new Float32Array(Math.round((voiced + 2 * silence) * sampleRate));
  const random = mulberry32(1);
  let phase = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    if (t < voiceStart || t > voiceEnd) continue;
    const hz = pitch((t - voiceStart) / voiced);
    phase += hz / sampleRate;
    const fade = Math.min(1, (t - voiceStart) / 0.02, (voiceEnd - t) / 0.02);
    let value = 0;
    for (let h = 1; h * hz < Math.min(4000, sampleRate / 2); h++) {
      const gain = FORMANTS.reduce((sum, f) => sum + 1 / (1 + ((h * hz - f.hz) / f.width) ** 2), 0.1);
      value += (gain / h) * Math.sin(2 * Math.PI * h * phase);
    }
    samples[i] = value * fade;
    peak = Math.max(peak, Math.abs(samples[i]!));
  }
  for (let i = 0; i < samples.length; i++) {
    samples[i] = (samples[i]! / (peak || 1)) * level + (random() * 2 - 1) * noise;
  }
  return {
    samples,
    sampleRate,
    voiceStart,
    voiceEnd,
    hzAt: (t) => pitch(Math.max(0, Math.min(1, (t - voiceStart) / voiced))),
  };
}

/** Seeded random numbers, so a failure can be reproduced. */
export function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
