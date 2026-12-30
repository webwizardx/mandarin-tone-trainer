import { modelContour, type Tone } from "@tone-trainer/scoring";
import { expect, test } from "vitest";
import { EXERCISES } from "../lib/exercises";
import { summarise } from "../lib/summary";

test("there are 40 exercises, each written with its own tone mark", () => {
  const marks = ["\u0304", "\u0301", "\u030c", "\u0300"];
  expect(new Set(EXERCISES.map(({ id }) => id)).size).toBe(40);
  for (const { id, syllables } of EXERCISES) {
    const { pinyin, tone } = syllables[0]!;
    const plain = pinyin.normalize("NFD");
    expect(plain).toContain(marks[tone - 1]);
    expect(plain.replace(/[\u0300-\u036f]/g, "") + tone).toBe(id);
    expect(modelContour(tone).length).toBeGreaterThan(1);
  }
});

test("the summary counts right tones and finds the usual mistake", () => {
  const heard = (exerciseId: string, heardTone: Tone | null) => ({ exerciseId, heardTone });
  const [first, second] = summarise([
    heard("ma2", 2),
    heard("ba2", 3),
    heard("ba2", 3),
    heard("ba2", 1),
    heard("li2", null),
  ]);
  expect(first).toEqual({ tone: 1, attempts: 0, heardRight: 0, mistakenFor: null });
  expect(second).toEqual({ tone: 2, attempts: 5, heardRight: 1, mistakenFor: 3 });
});
