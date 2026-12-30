import type { Tone } from "./classify";
import type { Features } from "./contour";
import { DEFAULT_THRESHOLDS } from "./thresholds";

export type Correction = { code: string; text: string };

type Fault = Correction & { error: number };

/** Errors up to this share of the range are not worth correcting. */
const TOLERANCE = 0.12;

/** The one correction for the largest error, or null when nothing stands out. */
export function chooseCorrection(target: Tone, attempt: Features, reference: Features): Correction | null {
  const worst = faults[target](attempt, reference).reduce((a, b) => (b.error > a.error ? b : a));
  return worst.error > TOLERANCE ? { code: worst.code, text: worst.text } : null;
}

// Each error is a share of the range, so they can be compared.
const faults: Record<Tone, (a: Features, r: Features) => Fault[]> = {
  1: (a, r) => [
    {
      code: "tooLow",
      error: r.height - a.height,
      text:
        a.movement < DEFAULT_THRESHOLDS.level
          ? "Level, but too low. Start higher."
          : "Too low. Start higher and hold it there.",
    },
    { code: "tooHigh", error: a.height - r.height, text: "Too high. Start a little lower." },
    { code: "falls", error: -a.change, text: "It falls. Hold it level to the end." },
    { code: "rises", error: a.change, text: "It rises. Start as high as you finish." },
    {
      code: "unsteady",
      error: a.movement - Math.abs(a.change),
      text: "It wavers. Hold one steady note.",
    },
  ],
  2: (a, r) => [
    {
      code: "notEnoughRise",
      error: r.end - a.end,
      text:
        a.change >= DEFAULT_THRESHOLDS.level
          ? "It rises, but not enough. Finish near the top of your range."
          : "It does not rise. Start in the middle and go up.",
    },
    {
      code: "startsTooHigh",
      error: a.start - r.start,
      text: "Start lower, in the middle of your range, so you have room to rise.",
    },
    {
      code: "dipsTooLow",
      error: r.lowest - a.lowest,
      text: "Too low before the rise. Start in the middle and go straight up.",
    },
  ],
  3: (a, r) => [
    { code: "notLowEnough", error: a.lowest - r.lowest, text: "Go lower before you come up." },
    {
      code: "startsTooHigh",
      error: a.start - r.start - Math.max(0, a.lowest - r.lowest),
      text: "Start lower. This tone stays near the bottom of your range.",
    },
    {
      code: "leavesTooSoon",
      error: a.height - r.height - Math.max(0, a.lowest - r.lowest),
      text: "Stay low for longer before you come up.",
    },
  ],
  4: (a, r) => {
    // The voice may climb briefly before it falls, so look at its highest point.
    const startLow = r.highest - a.highest;
    const endHigh = a.end - r.end;
    return [
      fallFault(a, startLow, endHigh),
      { code: "startsTooHigh", error: -startLow, text: "Start a little lower." },
    ];
  },
};

function fallFault(a: Features, startLow: number, endHigh: number): Fault {
  if (a.change >= DEFAULT_THRESHOLDS.level) {
    const text = "It rises. Start at the top of your range and drop to the bottom.";
    return { code: "doesNotFall", error: endHigh, text };
  }
  if (startLow > TOLERANCE && endHigh > TOLERANCE) {
    const text = "Start higher and drop further.";
    return { code: "fallTooSmall", error: Math.max(startLow, endHigh), text };
  }
  if (startLow > endHigh) {
    const text = "Start higher, at the top of your range.";
    return { code: "startsTooLow", error: startLow, text };
  }
  return { code: "endsTooHigh", error: endHigh, text: "Drop further, to the bottom of your range." };
}
