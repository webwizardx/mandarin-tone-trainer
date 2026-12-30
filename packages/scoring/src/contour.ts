import type { PitchPoint } from "@tone-trainer/pitch";
import { rangePosition, type VoiceProfile } from "./profile";

/** A pitch curve as positions in the speaker's own range. */
export type Contour = { t: number; pos: number }[];

/** Pitch curve to contour, with stray points removed. */
export function toContour(points: PitchPoint[], profile: VoiceProfile): Contour {
  const positions = points.map((point) => rangePosition(point.hz, profile));
  return points.map(({ t }, i) => {
    const reach = Math.min(2, i, points.length - 1 - i);
    const nearby = positions.slice(i - reach, i + reach + 1).sort((a, b) => a - b);
    return { t, pos: nearby[reach]! };
  });
}

const SHAPE_POINTS = 50;

/** The contour as evenly spaced positions, so that length no longer matters. */
export function toShape(contour: Contour): number[] {
  const first = contour[0];
  const last = contour.at(-1);
  if (!first || !last) throw new RangeError("The contour is empty");
  let next = 1;
  return Array.from({ length: SHAPE_POINTS }, (_, i) => {
    const t = first.t + ((last.t - first.t) * i) / (SHAPE_POINTS - 1);
    while (next < contour.length - 1 && contour[next]!.t < t) next++;
    const right = contour[next] ?? last;
    const left = contour[next - 1] ?? first;
    if (right.t === left.t) return right.pos;
    return left.pos + ((right.pos - left.pos) * (t - left.t)) / (right.t - left.t);
  });
}

export type Features = {
  /** Average position. */
  height: number;
  start: number;
  end: number;
  /** End minus start. */
  change: number;
  lowest: number;
  highest: number;
  /** Highest minus lowest. */
  movement: number;
  /** Where the lowest point falls, from 0 (start) to 1 (end). */
  lowestAt: number;
};

export function measure(shape: number[]): Features {
  const edge = Math.max(1, Math.round(shape.length * 0.1));
  const start = mean(shape.slice(0, edge));
  const end = mean(shape.slice(-edge));
  const lowest = Math.min(...shape);
  const highest = Math.max(...shape);
  // A voice can rest at the bottom, so take the middle of the lowest stretch.
  const bottom = shape.flatMap((pos, i) => (pos <= lowest + 0.03 ? [i] : []));
  return {
    height: mean(shape),
    start,
    end,
    change: end - start,
    lowest,
    highest,
    movement: highest - lowest,
    lowestAt: mean(bottom) / Math.max(1, shape.length - 1),
  };
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
