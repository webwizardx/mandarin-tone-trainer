"use client";

import { checkGlide, createVoiceProfile, type VoiceProfile } from "@tone-trainer/scoring";
import { useState } from "react";
import { analyse } from "../lib/analysis";
import { saveProfile } from "../lib/db";
import type { Recording } from "../lib/recorder";
import { useRecorder } from "../lib/useRecorder";
import { RecordButton } from "./RecordButton";

// Questions and exclamations, to draw out the whole range of a speaking voice.
const TEXT =
  "¿Qué hora es? ¡No puede ser, ya son las ocho! Anoche dormí muy poco y esta mañana salí tarde de casa. ¿Tú crees que llegaremos a tiempo? Claro que sí, el autobús pasa cada diez minutos. ¡Mira, ahí viene! Bueno, vamos con calma, que todavía nos queda un rato.";

const SPEECH_PROBLEMS = {
  tooLittleVoice: "There was not enough voice to measure. Read the whole text, a little closer to the microphone.",
  rangeTooNarrow: "Your voice stayed almost flat. Read it again with more expression, as if telling a friend.",
};

const GLIDE_PROBLEMS = {
  noVoice: "The glide was too short or too quiet. Hold an “aaa” for about two seconds.",
  noRise: "The pitch did not rise enough. Start as low as is comfortable and slide up.",
  jumps: "The pitch tracking jumped. Slide up smoothly on one “aaa”, without going very high.",
};

export function Calibration({ onDone }: { onDone: (profile: VoiceProfile) => void }) {
  const [profile, setProfile] = useState<VoiceProfile | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const readText = async (recording: Recording) => {
    const result = createVoiceProfile(await analyse("speech", recording));
    if (result.ok) setProfile(result.profile);
    setProblem(result.ok ? null : SPEECH_PROBLEMS[result.reason]);
  };
  const glide = async (recording: Recording) => {
    const result = checkGlide(await analyse("syllable", recording));
    if (!result.ok) return setProblem(GLIDE_PROBLEMS[result.reason]);
    if (!profile) return;
    await saveProfile(profile);
    onDone(profile);
  };

  const step = profile ? 2 : 1;
  const recorder = useRecorder(profile ? 8 : 60, profile ? glide : readText);
  const start = () => {
    setProblem(null);
    void recorder.start();
  };

  return (
    <section>
      <h2>Calibrate your voice</h2>
      <p>
        Tones are judged against your own range, so the app has to hear it first. Use the microphone
        you will practise with, in a quiet room.
      </p>
      <p className="step">Step {step} of 2</p>
      {profile ? (
        <>
          <p>
            Now slide your voice from low to high on one long “aaa”, for about two seconds. This only
            checks that the app can follow you. It does not change your range.
          </p>
          <p className="muted">
            Range found: {Math.round(profile.p5Hz)} to {Math.round(profile.p95Hz)} Hz
          </p>
        </>
      ) : (
        <>
          <p>Press Record, read this aloud in your normal voice, then press Stop.</p>
          <blockquote lang="es">{TEXT}</blockquote>
        </>
      )}
      <RecordButton key={step} state={recorder.state} label="Record" onStart={start} onStop={recorder.stop} />
      <p role="alert" className="problem">
        {recorder.error ?? problem}
      </p>
    </section>
  );
}
