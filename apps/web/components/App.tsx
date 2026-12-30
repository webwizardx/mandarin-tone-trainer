"use client";

import type { VoiceProfile } from "@tone-trainer/scoring";
import { useEffect, useState } from "react";
import { warmUpAnalysis } from "../lib/analysis";
import { loadAttempts, loadProfile, type SavedAttempt } from "../lib/db";
import { Calibration } from "./Calibration";
import { History } from "./History";
import { Practice } from "./Practice";

export function App() {
  const [profile, setProfile] = useState<VoiceProfile | null>(null);
  const [attempts, setAttempts] = useState<SavedAttempt[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [calibrating, setCalibrating] = useState(false);

  useEffect(() => {
    warmUpAnalysis();
    Promise.all([loadProfile(), loadAttempts()]).then(
      ([savedProfile, savedAttempts]) => {
        setProfile(savedProfile ?? null);
        setAttempts(savedAttempts);
        setStatus("ready");
      },
      () => setStatus("failed"),
    );
  }, []);

  return (
    <main>
      <header>
        <h1>Mandarin tone trainer</h1>
        {profile && (
          <button type="button" onClick={() => setCalibrating(!calibrating)}>
            {calibrating ? "Back to practice" : "Recalibrate"}
          </button>
        )}
      </header>
      {status === "failed" && (
        <p role="alert">This browser would not open its local storage, so nothing can be saved.</p>
      )}
      {status === "ready" && (
        <>
          <p className="notice">
            <strong>Scores are provisional.</strong> They were tuned on synthetic voices and not yet
            checked against native speakers. Only pitch is judged: a good score says nothing about your
            consonants or vowels.
          </p>
          {profile && !calibrating ? (
            <>
              <Practice
                profile={profile}
                onAttempt={(attempt) => setAttempts((previous) => [...previous, attempt])}
              />
              <History attempts={attempts} />
            </>
          ) : (
            <Calibration
              onDone={(calibrated) => {
                setProfile(calibrated);
                setCalibrating(false);
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
