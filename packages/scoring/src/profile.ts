import type { PitchPoint } from "@tone-trainer/pitch";

/** Percentiles of speech only, never of the calibration glide. */
export type VoiceProfile = { p5Hz: number; medianHz: number; p95Hz: number };

export type ProfileResult =
  | { ok: true; profile: VoiceProfile }
  | { ok: false; reason: "tooLittleVoice" | "rangeTooNarrow" };

/** Five seconds, at one point every 10 ms. */
const MIN_SPEECH_POINTS = 500;
/** In a narrower range, normal wobble would look like a tone. */
const MIN_RANGE_SEMITONES = 4;

/** A speaker's range, from the pitch of their speech (`detectSpeechPitch`). */
export function createVoiceProfile(speech: PitchPoint[]): ProfileResult {
  if (speech.length < MIN_SPEECH_POINTS) return { ok: false, reason: "tooLittleVoice" };
  const sorted = speech.map((point) => point.hz).sort((a, b) => a - b);
  const profile = {
    p5Hz: percentile(sorted, 0.05),
    medianHz: percentile(sorted, 0.5),
    p95Hz: percentile(sorted, 0.95),
  };
  if (semitones(profile.p5Hz, profile.p95Hz) < MIN_RANGE_SEMITONES) {
    return { ok: false, reason: "rangeTooNarrow" };
  }
  return { ok: true, profile };
}

export type GlideResult = { ok: true } | { ok: false; reason: "noVoice" | "noRise" | "jumps" };

const MIN_GLIDE_POINTS = 50;
const MIN_GLIDE_SEMITONES = 7;
const MAX_STEP_SEMITONES = 5;

/**
 * Whether pitch detection followed a glide from low to high (`detectPitch`).
 * It says nothing about the speaker's range.
 */
export function checkGlide(glide: PitchPoint[]): GlideResult {
  if (glide.length < MIN_GLIDE_POINTS) return { ok: false, reason: "noVoice" };
  const jumps = glide.some(
    (point, i) => i > 0 && Math.abs(semitones(glide[i - 1]!.hz, point.hz)) > MAX_STEP_SEMITONES,
  );
  if (jumps) return { ok: false, reason: "jumps" };
  if (semitones(glide[0]!.hz, glide.at(-1)!.hz) < MIN_GLIDE_SEMITONES) {
    return { ok: false, reason: "noRise" };
  }
  return { ok: true };
}

/** Position in the speaker's range: 0 is p5, 1 is p95. It can fall outside 0 to 1. */
export function rangePosition(hz: number, { p5Hz, medianHz, p95Hz }: VoiceProfile): number {
  const low = semitones(medianHz, p5Hz);
  const high = semitones(medianHz, p95Hz);
  return (semitones(medianHz, hz) - low) / (high - low);
}

function semitones(fromHz: number, toHz: number): number {
  return 12 * Math.log2(toHz / fromHz);
}

function percentile(sorted: number[], share: number): number {
  const index = share * (sorted.length - 1);
  const below = sorted[Math.floor(index)]!;
  const above = sorted[Math.ceil(index)]!;
  return below + (above - below) * (index % 1);
}
