/**
 * Provisional: set on synthetic voices, not on real recordings. The native check
 * tunes them. Except for times, the unit is the speaker's range (1 = p5 to p95).
 */
export type Thresholds = {
  /** Movement below this counts as level. */
  level: number;
  /** A level or falling voice with an average below this is near the bottom of the range. */
  low: number;
  /** A low voice that starts above this is falling from too high to be a tone 3. */
  lowStart: number;
  /** With no clear direction, movement up to this is an unsteady level tone. */
  unsteady: number;
  /** The lowest point of a dip falls between these shares of the syllable. */
  dipFrom: number;
  dipTo: number;
  /** A dip that stays above `low` must fall at least this share of its rise. */
  dipFall: number;
};

export const DEFAULT_THRESHOLDS: Thresholds = {
  level: 0.12,
  low: 0.25,
  lowStart: 0.5,
  unsteady: 0.25,
  dipFrom: 0.3,
  dipTo: 0.85,
  dipFall: 0.4,
};
