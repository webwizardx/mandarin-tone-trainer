import type { Tone } from "./classify";
import type { Contour } from "./contour";

/**
 * Textbook tone shapes, as positions in the speaker's range. A stand-in until
 * there are native recordings: they are not measured from any voice.
 */
const MODEL_CONTOURS: Record<Tone, Contour> = {
  1: [{ t: 0, pos: 0.95 }, { t: 1, pos: 0.95 }],
  2: [{ t: 0, pos: 0.42 }, { t: 0.2, pos: 0.38 }, { t: 1, pos: 0.97 }],
  3: [{ t: 0, pos: 0.33 }, { t: 0.55, pos: 0 }, { t: 1, pos: 0.55 }],
  4: [{ t: 0, pos: 1 }, { t: 1, pos: 0 }],
};

export function modelContour(tone: Tone): Contour {
  return MODEL_CONTOURS[tone];
}
