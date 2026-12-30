import type { Features } from "./contour";
import { DEFAULT_THRESHOLDS, type Thresholds } from "./thresholds";

export type Tone = 1 | 2 | 3 | 4;

/** The tone it sounds like, whatever tone was intended. Null when it matches none. */
export function classifyTone(f: Features, limits: Thresholds = DEFAULT_THRESHOLDS): Tone | null {
  const isLow = f.height < limits.low;
  if (f.movement < limits.level) return isLow ? 3 : 1;

  // Down and back up.
  const fall = f.start - f.lowest;
  const rise = f.end - f.lowest;
  if (
    fall >= limits.level &&
    rise >= limits.level &&
    f.lowestAt >= limits.dipFrom &&
    f.lowestAt <= limits.dipTo &&
    // Tone 2 often dips a little before it rises.
    (f.lowest < limits.low || fall >= rise * limits.dipFall)
  ) {
    return 3;
  }

  // Low with no final rise.
  if (isLow && f.change < limits.level && f.start < limits.lowStart) return 3;

  // Up and back down by more than it moved overall.
  const bump = f.highest - Math.max(f.start, f.end);
  if (bump >= limits.unsteady && bump > Math.abs(f.change)) return null;

  if (f.change >= limits.level) return 2;
  if (f.change <= -limits.level) return 4;
  if (f.movement < limits.unsteady) return isLow ? 3 : 1;
  return null;
}
