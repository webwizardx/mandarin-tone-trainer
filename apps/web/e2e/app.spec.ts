import { chromium, expect, test, type Page } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { curve, synthesize } from "../../../packages/pitch/test/synth";
import { writeWav } from "../../../packages/pitch/test/wav";

type Points = [number, number][];

const RATE = 48_000;
const BASE_HZ = 100;
const folder = mkdtempSync(join(tmpdir(), "tone-trainer-"));
const microphone = join(folder, "microphone.wav");
test.afterAll(() => rmSync(folder, { recursive: true }));

/** Chrome reads this file as its microphone, from the start, each time one is opened. */
function feedMicrophone(...voices: { points: Points; voiced: number }[]) {
  const quiet = () => Float32Array.from({ length: RATE * 0.5 }, () => 0);
  const parts = [
    quiet(),
    ...voices.map(({ points, voiced }) =>
      synthesize(curve(BASE_HZ, points), { sampleRate: RATE, voiced, silence: 0.1 }).samples,
    ),
    quiet(),
  ];
  const samples = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    samples.set(part, offset);
    offset += part.length;
  }
  writeWav(microphone, samples, RATE);
  return (samples.length / RATE) * 1000;
}

async function record(page: Page, ...voices: { points: Points; voiced: number }[]) {
  const length = feedMicrophone(...voices);
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.waitForTimeout(length);
  await page.getByRole("button", { name: "Stop" }).click();
}

const say = (page: Page, points: Points) => record(page, { points, voiced: 0.45 });

test("calibrate, practise and keep a history", async () => {
  feedMicrophone();
  const browser = await chromium.launch({
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-audio-capture=${microphone}%noloop`,
    ],
  });
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://localhost:3100");

  await test.step("calibration", async () => {
    await record(page, { points: [[0, 6], [1, 6.5]], voiced: 1 });
    await expect(page.getByText("There was not enough voice")).toBeVisible();
    // Twelve semitones of speech, up and down.
    const phrase = { points: [[0, 0], [0.5, 12], [1, 0]] as Points, voiced: 2 };
    await record(page, phrase, phrase, phrase, phrase);
    await expect(page.getByText("Step 2 of 2")).toBeVisible();
    await record(page, { points: [[0, 0], [1, 18]], voiced: 2 });
    await expect(page.getByRole("button", { name: "Listen" })).toBeVisible();
  });

  const heading = page.getByRole("heading", { name: /sounded like|matched none|Not enough/ });

  await test.step("every tone is named", async () => {
    const tones: Points[] = [
      [[0, 11.5], [1, 11.5]],
      [[0, 5], [0.2, 4.5], [1, 12]],
      [[0, 4], [0.55, 0], [1, 7]],
      [[0, 12], [1, 0]],
    ];
    for (const [i, points] of tones.entries()) {
      await page.getByRole("button", { name: `Tone ${i + 1},` }).click();
      await say(page, points);
      await expect(heading).toContainText(`It sounded like tone ${i + 1}`);
      await expect(page.getByText("Provisional", { exact: true })).toBeVisible();
    }
  });

  await test.step("a wrong tone is named before the score", async () => {
    await say(page, [[0, 11.5], [1, 11.5]]);
    await expect(heading).toContainText("tone 1");
    const verdict = await page.locator(".verdict").innerText();
    expect(verdict).toContain("You were practising tone 4");
    expect(verdict.indexOf("sounded like")).toBeLessThan(verdict.indexOf("Score"));
  });

  await test.step("no matching tone gets no score, and silence asks for another take", async () => {
    await say(page, [[0, 3], [0.5, 12], [1, 3]]);
    await expect(heading).toContainText("matched none");
    await expect(page.getByText("Score:")).toHaveCount(0);
    await record(page);
    await expect(heading).toContainText("Not enough voice");
  });

  await test.step("history and calibration survive a reload", async () => {
    await page.reload();
    const row = page.getByRole("row", { name: /Tone 4, falling/ });
    // The silent take is not an attempt.
    await expect(row).toContainText("1 of 3");
    await expect(row).toContainText("Tone 1");
  });

  expect(errors).toEqual([]);
  await browser.close();
});
