import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { detectPitch, downsample } from "../src";
import { curve, mulberry32, synthesize } from "./synth";
import { readWav, writeWav } from "./wav";

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "pitch-"));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// Semitones above the bottom of a 12-semitone range.
const curves: Record<string, [number, number][]> = {
  "flat, high": [[0, 12], [1, 12]],
  "flat, one octave lower": [[0, 0], [1, 0]],
  "fall of 12 semitones": [[0, 12], [1, 0]],
  "fall of 2 semitones": [[0, 12], [1, 10]],
  "rise of 2 semitones": [[0, 5], [1, 7]],
  "low, no final rise": [[0, 3], [0.5, 0], [1, 0]],
  "full tone 2": [[0, 5], [0.2, 4.5], [1, 12]],
  "full tone 3": [[0, 4], [0.55, 0], [1, 7]],
};

describe.each([100, 180])("a voice whose range starts at %i Hz", (baseHz) => {
  describe.each([16_000, 44_100, 48_000])("recorded at %i Hz", (sampleRate) => {
    test.each(Object.keys(curves))("%s is within one semitone", (name) => {
      for (const voiced of [0.25, 0.45]) {
        const take = synthesize(curve(baseHz, curves[name]!), { sampleRate, voiced });
        const file = join(dir, "take.wav");
        writeWav(file, take.samples, sampleRate);
        const audio = readWav(file);
        const points = detectPitch(audio.samples, audio.sampleRate);

        // The curve covers the whole voice, apart from half a frame at each end.
        expect(points.length).toBeGreaterThan(0);
        expect(points[0]!.t).toBeLessThan(take.voiceStart + 0.04);
        expect(points.at(-1)!.t).toBeGreaterThan(take.voiceEnd - 0.04);

        const errors = points.map((p) => Math.abs(12 * Math.log2(p.hz / take.hzAt(p.t))));
        expect(Math.max(...errors)).toBeLessThan(1);
      }
    });
  });
});

test("silence, noise and very short recordings give no pitch", () => {
  const random = mulberry32(3);
  const noise = Float32Array.from({ length: 48_000 }, () => (random() * 2 - 1) * 0.1);
  expect(detectPitch(new Float32Array(48_000), 48_000)).toEqual([]);
  expect(detectPitch(noise, 48_000)).toEqual([]);
  expect(detectPitch(new Float32Array(10), 48_000)).toEqual([]);
  expect(detectPitch(new Float32Array(0), 48_000)).toEqual([]);
});

test("downsampling keeps the voice band and removes what would alias", () => {
  const sine = (hz: number) =>
    Float32Array.from({ length: 4800 }, (_, i) => Math.sin((2 * Math.PI * hz * i) / 48_000));
  const rms = (s: Float32Array) => Math.sqrt(s.reduce((sum, v) => sum + v * v, 0) / s.length);
  const middle = (s: Float32Array) => s.subarray(200, s.length - 200);

  expect(rms(middle(downsample(sine(300), 48_000, 16_000)))).toBeCloseTo(Math.SQRT1_2, 2);
  expect(rms(middle(downsample(sine(12_000), 48_000, 16_000)))).toBeLessThan(0.001);
});
