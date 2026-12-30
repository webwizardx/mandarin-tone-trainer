import type { Tone } from "@tone-trainer/scoring";
import type { Attempt } from "./db";
import { EXERCISES } from "./exercises";

const targets = new Map(EXERCISES.map(({ id, syllables }) => [id, syllables[0]!.spokenTone]));

export type ToneSummary = {
  tone: Tone;
  attempts: number;
  /** Attempts heard as the tone that was being practised. */
  heardRight: number;
  /** The wrong tone heard most often, if any. */
  mistakenFor: Tone | null;
};

export function summarise(attempts: Pick<Attempt, "exerciseId" | "heardTone">[]): ToneSummary[] {
  return ([1, 2, 3, 4] as Tone[]).map((tone) => {
    const heard = attempts.filter((a) => targets.get(a.exerciseId) === tone).map((a) => a.heardTone);
    const count = (other: Tone) => heard.filter((h) => h === other).length;
    const mistakes = ([1, 2, 3, 4] as Tone[])
      .filter((other) => other !== tone && count(other) > 0)
      .sort((a, b) => count(b) - count(a));
    return {
      tone,
      attempts: heard.length,
      heardRight: count(tone),
      mistakenFor: mistakes[0] ?? null,
    };
  });
}
