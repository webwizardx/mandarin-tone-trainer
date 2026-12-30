import { detectPitch } from "@tone-trainer/pitch";
import { describe, expect, test } from "vitest";
import { curve, synthesize } from "../../pitch/test/synth";
import {
  curveDistance,
  modelContour,
  scoreAttempt,
  toContour,
  type Tone,
  type VoiceProfile,
} from "../src";

type Points = [number, number][];

// The spec's fixed profile: 12 semitones from 100 Hz.
const profile: VoiceProfile = { p5Hz: 100, medianHz: 141.4, p95Hz: 200 };

// The native speaker has a higher and wider voice: 15 semitones from 170 Hz.
const nativeProfile: VoiceProfile = {
  p5Hz: 170,
  medianHz: 170 * 2 ** (7 / 12),
  p95Hz: 170 * 2 ** (15 / 12),
};
const nativeTones: Record<Tone, Points> = {
  1: [[0, 14.5], [1, 14.5]],
  2: [[0, 6], [0.2, 5.5], [1, 14.5]],
  3: [[0, 5], [0.55, 0], [1, 8]],
  4: [[0, 15], [1, 0]],
};

function say(target: Tone, points: Points, voiced = 0.4) {
  const take = synthesize(curve(100, points), { voiced });
  const native = synthesize(curve(170, nativeTones[target]));
  return scoreAttempt({
    points: detectPitch(take.samples, take.sampleRate),
    profile,
    target,
    reference: toContour(detectPitch(native.samples, native.sampleRate), nativeProfile),
  });
}

describe.each([0.25, 0.4, 0.6])("the spec's cases, lasting %f s", (voiced) => {
  test("flat, high voice: good tone 1", () => {
    const result = say(1, [[0, 12], [1, 12]], voiced);
    expect(result).toMatchObject({ heardTone: 1, correction: null });
    expect(result.score).toBeGreaterThanOrEqual(90);
  });

  test("flat, one octave lower: heard as tone 3", () => {
    const low: Points = [[0, 0], [1, 0]];
    const asTone1 = say(1, low, voiced);
    expect(asTone1).toMatchObject({ heardTone: 3, correction: { code: "tooLow" } });
    expect(asTone1.score).toBeLessThan(20);
    const asTone3 = say(3, low, voiced);
    expect(asTone3).toMatchObject({ heardTone: 3, correction: null });
    expect(asTone3.score).toBeGreaterThanOrEqual(90);
  });

  test("fall of 12 semitones: good tone 4", () => {
    const result = say(4, [[0, 12], [1, 0]], voiced);
    expect(result).toMatchObject({ heardTone: 4, correction: null });
    expect(result.score).toBeGreaterThanOrEqual(90);
  });

  test("fall of 2 semitones: weak tone 4", () => {
    const result = say(4, [[0, 12], [1, 10]], voiced);
    expect(result).toMatchObject({ heardTone: 4, correction: { code: "endsTooHigh" } });
    expect(result.score).toBeLessThan(50);
  });

  test("rise of 2 semitones: weak tone 2", () => {
    const result = say(2, [[0, 5], [1, 7]], voiced);
    expect(result).toMatchObject({ heardTone: 2, correction: { code: "notEnoughRise" } });
    expect(result.score).toBeLessThan(60);
  });

  test("low with no final rise: valid tone 3", () => {
    const result = say(3, [[0, 3], [0.5, 0], [1, 0]], voiced);
    expect(result).toMatchObject({ heardTone: 3, correction: null });
    expect(result.score).toBeGreaterThanOrEqual(90);
  });

  test("flat at mid-range: tone 1, too low", () => {
    const result = say(1, [[0, 6], [1, 6]], voiced);
    expect(result).toMatchObject({
      heardTone: 1,
      correction: { code: "tooLow", text: "Level, but too low. Start higher." },
    });
    expect(result.score).toBeLessThan(60);
  });
});

test("full tones, and a tone 4 that climbs first, score well", () => {
  for (const [tone, points] of [
    [2, [[0, 5], [0.2, 4.5], [1, 12]]],
    [3, [[0, 4], [0.55, 0], [1, 7]]],
    [4, [[0, 9], [0.2, 12], [1, 0]]],
  ] as [Tone, Points][]) {
    const result = say(tone, points);
    expect(result).toMatchObject({ heardTone: tone, correction: null });
    expect(result.score).toBeGreaterThanOrEqual(90);
  }
});

test.each<[string, Tone, Points, Tone, string]>([
  ["tone 4 for tone 1", 1, [[0, 12], [1, 0]], 4, "falls"],
  ["tone 1 for tone 2", 2, [[0, 12], [1, 12]], 1, "startsTooHigh"],
  ["tone 3 for tone 2", 2, [[0, 4], [0.55, 0], [1, 7]], 3, "notEnoughRise"],
  ["a dip that stays too high", 3, [[0, 9], [0.5, 5], [1, 9]], 3, "notLowEnough"],
  ["tone 2 for tone 3", 3, [[0, 5], [1, 12]], 2, "notLowEnough"],
  ["a small fall from the middle", 4, [[0, 8], [1, 5]], 4, "fallTooSmall"],
  ["tone 2 for tone 4", 4, [[0, 5], [1, 12]], 2, "doesNotFall"],
])("%s", (_, target, points, heardTone, code) => {
  const result = say(target, points);
  expect(result).toMatchObject({ heardTone, correction: { code } });
  expect(result.score).toBeLessThan(60);
});

test("a wide rise and fall matches no tone and gets no score", () => {
  expect(say(1, [[0, 3], [0.5, 12], [1, 3]])).toMatchObject({
    status: "unclear",
    heardTone: null,
    score: null,
  });
});

test("silence and very short sounds ask for another take", () => {
  const reference = [{ t: 0, pos: 1 }];
  const blip = synthesize(curve(150, [[0, 0], [1, 0]]), { voiced: 0.06 });
  for (const samples of [new Float32Array(24_000), blip.samples]) {
    const points = detectPitch(samples, 48_000);
    expect(scoreAttempt({ points, profile, target: 1, reference })).toMatchObject({
      status: "retake",
      heardTone: null,
      score: null,
      correction: null,
    });
  }
});

test("time warping forgives timing but not shape", () => {
  const line = (f: (x: number) => number) => Array.from({ length: 50 }, (_, i) => f(i / 49));
  const step = (at: number) => line((x) => (x < at ? 1 : 0));
  expect(curveDistance(step(0.5), step(0.58))).toBeLessThan(0.01);
  expect(curveDistance(step(0.3), step(0.7))).toBeGreaterThan(0.15);
  expect(curveDistance(line((x) => x), line((x) => 1 - x))).toBeGreaterThan(0.35);
});

test("each textbook shape is heard as its own tone and scores full marks against itself", () => {
  for (const tone of [1, 2, 3, 4] as Tone[]) {
    const take = synthesize((x) => {
      const shape = modelContour(tone);
      const next = Math.max(1, shape.findIndex(({ t }) => t >= x));
      const [a, b] = [shape[next - 1]!, shape[next]!];
      return 100 * 2 ** (a.pos + ((b.pos - a.pos) * (x - a.t)) / (b.t - a.t));
    });
    const result = scoreAttempt({
      points: detectPitch(take.samples, take.sampleRate),
      profile,
      target: tone,
      reference: modelContour(tone),
    });
    expect(result).toMatchObject({ heardTone: tone, correction: null });
    expect(result.score).toBeGreaterThanOrEqual(95);
  }
});
