import type { PitchPoint } from "@tone-trainer/pitch";
import { classifyTone, type Tone } from "./classify";
import { measure, toContour, toShape, type Contour, type Features } from "./contour";
import { chooseCorrection, type Correction } from "./correct";
import type { VoiceProfile } from "./profile";
import { DEFAULT_THRESHOLDS, type Thresholds } from "./thresholds";

/** Stored with each attempt. Raise it whenever a change can alter a verdict. */
export const ENGINE_VERSION = "0.1.0";

export type AttemptResult =
  /** Too little voice was found: ask for another take. */
  | { status: "retake"; contour: Contour; heardTone: null; score: null; correction: null }
  /** The voice matches none of the four tones. */
  | { status: "unclear"; contour: Contour; heardTone: null; score: null; correction: Correction }
  | {
      status: "scored";
      contour: Contour;
      heardTone: Tone;
      /** 0 to 100, against the target tone. */
      score: number;
      correction: Correction | null;
    };

export type AttemptInput = {
  /** From `detectPitch`. */
  points: PitchPoint[];
  profile: VoiceProfile;
  /** The tone as spoken, not as written. */
  target: Tone;
  /** A native clip of the target, from `toContour` with that speaker's own profile. */
  reference: Contour;
  thresholds?: Thresholds;
};

const MIN_VOICE_SECONDS = 0.12;
/** Below this, there is always a correction. */
const GOOD_SCORE = 80;
const WRONG_TONE_FACTOR = 0.5;

export function scoreAttempt(input: AttemptInput): AttemptResult {
  const { points, profile, target, reference, thresholds = DEFAULT_THRESHOLDS } = input;
  const contour = toContour(points, profile);
  const duration = contour.length ? contour.at(-1)!.t - contour[0]!.t : 0;
  if (duration < MIN_VOICE_SECONDS) {
    return { status: "retake", contour, heardTone: null, score: null, correction: null };
  }

  const shape = toShape(contour);
  const attempt = measure(shape);
  const heardTone = classifyTone(attempt, thresholds);
  if (heardTone === null) {
    const text = "That did not match any of the four tones. Listen again and use one simple movement.";
    return {
      status: "unclear",
      contour,
      heardTone,
      score: null,
      correction: { code: "unclear", text },
    };
  }

  const closest = closestReference(shape, toShape(reference), target);
  const native = measure(closest.shape);
  const similarity = compare(attempt, native, closest.distance);
  const score = Math.round(100 * similarity * (heardTone === target ? 1 : WRONG_TONE_FACTOR));
  let correction = chooseCorrection(target, attempt, native);
  if (!correction && score < GOOD_SCORE) {
    correction = { code: "shape", text: "The height is close, but the shape is off. Compare the two curves." };
  }
  return { status: "scored", contour, heardTone, score, correction };
}

/**
 * The reference. For tone 3, whichever of these is closest: the full reference, the
 * reference without its final rise, or a flat line at its lowest point.
 */
function closestReference(attempt: number[], reference: number[], target: Tone) {
  const shapes = [reference];
  if (target === 3) {
    const lowest = Math.min(...reference);
    const lowestAt = reference.indexOf(lowest);
    shapes.push(
      reference.map((pos, i) => (i > lowestAt ? lowest : pos)),
      reference.map(() => lowest),
    );
  }
  return shapes
    .map((shape) => ({ shape, distance: curveDistance(attempt, shape) }))
    .reduce((a, b) => (b.distance < a.distance ? b : a));
}

/** How far timing may shift, as a share of the syllable. */
const MAX_TIME_SHIFT = 0.1;

/**
 * Average gap between two shapes of equal length, by dynamic time warping. It
 * forgives small differences in timing. The limit stops it hiding a wrong shape.
 */
export function curveDistance(a: number[], b: number[]): number {
  const reach = Math.round(a.length * MAX_TIME_SHIFT);
  // Diagonal steps count twice, so every path has the same total weight.
  const cost = a.map(() => new Array<number>(b.length).fill(Infinity));
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - reach); j <= Math.min(b.length - 1, i + reach); j++) {
      const gap = Math.abs(a[i]! - b[j]!);
      cost[i]![j] =
        i === 0 && j === 0
          ? 2 * gap
          : Math.min(
              (cost[i - 1]?.[j - 1] ?? Infinity) + 2 * gap,
              (cost[i - 1]?.[j] ?? Infinity) + gap,
              (cost[i]![j - 1] ?? Infinity) + gap,
            );
    }
  }
  return cost.at(-1)!.at(-1)! / (a.length + b.length);
}

/** 0 to 1. Multiplies the parts, so that a good one cannot make up for a bad one. */
function compare(attempt: Features, native: Features, distance: number): number {
  const heightError = Math.abs(attempt.height - native.height);
  const movementError =
    Math.max(
      Math.abs(attempt.movement - native.movement),
      Math.abs(attempt.change - native.change),
    ) / Math.max(0.5, native.movement);
  return (
    grade(distance, 0.08, 0.6) ** 0.4 *
    grade(heightError, 0.08, 0.7) ** 0.3 *
    grade(movementError, 0.15, 0.8) ** 0.3
  );
}

/** 1 up to `fine`, then down in a straight line to almost 0 at `worst`. */
function grade(error: number, fine: number, worst: number): number {
  return Math.min(1, Math.max(0.05, (worst - error) / (worst - fine)));
}
