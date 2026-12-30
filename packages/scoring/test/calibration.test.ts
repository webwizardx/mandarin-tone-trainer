import { detectPitch, detectSpeechPitch } from "@tone-trainer/pitch";
import { expect, test } from "vitest";
import { curve, mulberry32, synthesize } from "../../pitch/test/synth";
import { checkGlide, createVoiceProfile } from "../src";

/** Syllables of random pitch and length between pauses, with their true pitch. */
function speak(baseHz: number, range: number, syllables: number) {
  const random = mulberry32(7);
  const chunks: Float32Array[] = [];
  const trueHz: number[] = [];
  for (let i = 0; i < syllables; i++) {
    const take = synthesize(curve(baseHz, [[0, random() * range], [1, random() * range]]), {
      sampleRate: 16_000,
      voiced: 0.15 + random() * 0.25,
      silence: 0.05,
      level: 0.1 + random() * 0.3,
    });
    chunks.push(take.samples);
    for (let t = take.voiceStart; t < take.voiceEnd; t += 0.01) trueHz.push(take.hzAt(t));
  }
  const samples = new Float32Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    samples.set(chunk, offset);
    offset += chunk.length;
  }
  trueHz.sort((a, b) => a - b);
  return { samples, trueAt: (share: number) => trueHz[Math.floor(share * trueHz.length)]! };
}

test.each([90, 180])("finds the range of a voice that starts at %i Hz", (baseHz) => {
  const speech = speak(baseHz, 12, 30);
  const result = createVoiceProfile(detectSpeechPitch(speech.samples, 16_000));
  if (!result.ok) throw new Error(result.reason);
  const { p5Hz, medianHz, p95Hz } = result.profile;
  for (const [hz, share] of [[p5Hz, 0.05], [medianHz, 0.5], [p95Hz, 0.95]] as const) {
    expect(Math.abs(12 * Math.log2(hz / speech.trueAt(share)))).toBeLessThan(0.5);
  }
});

const profileOf = (samples: Float32Array) =>
  createVoiceProfile(detectSpeechPitch(samples, 16_000));

test("rejects too little speech", () => {
  expect(profileOf(speak(100, 12, 5).samples)).toEqual({ ok: false, reason: "tooLittleVoice" });
});

test("rejects noise", () => {
  // Six seconds, which would be enough if it counted as voice.
  const random = mulberry32(3);
  const noise = Float32Array.from({ length: 96_000 }, () => (random() * 2 - 1) * 0.1);
  expect(profileOf(noise)).toEqual({ ok: false, reason: "tooLittleVoice" });
});

test("rejects a monotone", () => {
  expect(profileOf(speak(100, 2, 30).samples)).toEqual({ ok: false, reason: "rangeTooNarrow" });
});

test("checks that the glide was followed", () => {
  const glide = (points: [number, number][], voiced = 2) => {
    const take = synthesize(curve(100, points), { voiced });
    return detectPitch(take.samples, take.sampleRate);
  };
  const rising = glide([[0, 0], [1, 18]]);
  expect(checkGlide(rising)).toEqual({ ok: true });
  expect(checkGlide([])).toEqual({ ok: false, reason: "noVoice" });
  expect(checkGlide(glide([[0, 5], [1, 5]]))).toEqual({ ok: false, reason: "noRise" });
  const halved = rising.map((p, i) => (i > 100 ? { ...p, hz: p.hz / 2 } : p));
  expect(checkGlide(halved)).toEqual({ ok: false, reason: "jumps" });
});
