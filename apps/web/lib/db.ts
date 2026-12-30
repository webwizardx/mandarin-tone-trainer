import type { Contour, Tone, VoiceProfile } from "@tone-trainer/scoring";
import { openDB, type DBSchema } from "idb";

export type Attempt = {
  exerciseId: string;
  createdAt: string;
  audio: Blob;
  /** Copy of the profile used to score this attempt. */
  voiceProfile: VoiceProfile;
  contour: Contour;
  heardTone: Tone | null;
  score: number | null;
  correction: string | null;
  engineVersion: string;
  /** What it was scored against. */
  referenceId: string;
};

export type SavedAttempt = Attempt & { id: number };

interface Schema extends DBSchema {
  settings: { key: "voiceProfile"; value: VoiceProfile };
  attempts: { key: number; value: Attempt };
}

const open = () =>
  openDB<Schema>("tone-trainer", 1, {
    upgrade(db) {
      db.createObjectStore("settings");
      db.createObjectStore("attempts", { autoIncrement: true });
    },
  });

let connection: ReturnType<typeof open> | undefined;
const db = () => (connection ??= open());

export async function loadProfile(): Promise<VoiceProfile | undefined> {
  return (await db()).get("settings", "voiceProfile");
}

export async function saveProfile(profile: VoiceProfile): Promise<void> {
  await (await db()).put("settings", profile, "voiceProfile");
}

export async function saveAttempt(attempt: Attempt): Promise<SavedAttempt> {
  // The browser may delete stored data when space runs low, unless asked not to.
  void navigator.storage?.persist?.();
  return { ...attempt, id: await (await db()).add("attempts", attempt) };
}

/** Oldest first. */
export async function loadAttempts(): Promise<SavedAttempt[]> {
  const attempts: SavedAttempt[] = [];
  let cursor = await (await db()).transaction("attempts").store.openCursor();
  while (cursor) {
    attempts.push({ ...cursor.value, id: cursor.primaryKey });
    cursor = await cursor.continue();
  }
  return attempts;
}
