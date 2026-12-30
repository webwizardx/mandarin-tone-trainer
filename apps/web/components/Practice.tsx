"use client";

import {
  ENGINE_VERSION,
  modelContour,
  scoreAttempt,
  type AttemptResult,
  type Tone,
  type VoiceProfile,
} from "@tone-trainer/scoring";
import { useState } from "react";
import { analyse } from "../lib/analysis";
import { saveAttempt, type SavedAttempt } from "../lib/db";
import { BASES, EXERCISES, exerciseId, hintFor, TONES } from "../lib/exercises";
import type { Recording } from "../lib/recorder";
import { useRecorder } from "../lib/useRecorder";
import { speak, stopSpeaking, useMandarinVoice } from "../lib/voice";
import { toWav } from "../lib/wav";
import { CurveChart } from "./CurveChart";
import { RecordButton } from "./RecordButton";

const MAX_SECONDS = 3;

const toneName = (tone: Tone) => TONES.find((t) => t.tone === tone)!.name;

type Props = { profile: VoiceProfile; onAttempt: (attempt: SavedAttempt) => void };

export function Practice({ profile, onAttempt }: Props) {
  const [base, setBase] = useState("ma");
  const [tone, setTone] = useState<Tone>(1);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);
  const voice = useMandarinVoice();

  const exercise = EXERCISES.find(({ id }) => id === exerciseId(base, tone))!;
  const syllable = exercise.syllables[0]!;
  const reference = modelContour(syllable.spokenTone);

  const judge = async (take: Recording) => {
    const points = await analyse("syllable", take);
    const verdict = scoreAttempt({ points, profile, target: syllable.spokenTone, reference });
    setResult(verdict);
    setRecording(take);
    if (verdict.status === "retake") return;
    onAttempt(
      await saveAttempt({
        exerciseId: exercise.id,
        createdAt: new Date().toISOString(),
        audio: toWav(take),
        voiceProfile: profile,
        contour: verdict.contour,
        heardTone: verdict.heardTone,
        score: verdict.score,
        correction: verdict.correction?.text ?? null,
        engineVersion: ENGINE_VERSION,
        referenceId: exercise.referenceIds[0]!,
      }),
    );
  };
  // Longer takes would push the answer past half a second.
  const recorder = useRecorder(MAX_SECONDS, judge);
  const busy = recorder.state !== "idle";

  const clear = () => {
    setResult(null);
    setRecording(null);
  };
  const choose = (nextBase: string, nextTone: Tone) => {
    setBase(nextBase);
    setTone(nextTone);
    clear();
  };
  const start = () => {
    // The microphone would pick it up.
    stopSpeaking();
    clear();
    void recorder.start();
  };

  return (
    <section>
      <div className="choices" role="group" aria-label="Syllable">
        {BASES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === base}
            disabled={busy}
            onClick={() => choose(option, tone)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="choices" role="group" aria-label="Tone">
        {TONES.map((option) => (
          <button
            key={option.tone}
            type="button"
            aria-pressed={option.tone === tone}
            disabled={busy}
            onClick={() => choose(base, option.tone)}
          >
            Tone {option.tone}, {option.name}
          </button>
        ))}
      </div>

      <div className="prompt">
        <span className="pinyin">{syllable.pinyin}</span>
        {exercise.character && (
          <span className="character" lang="zh-CN">
            {exercise.character}
          </span>
        )}
        {exercise.meaning && <span lang="es">{exercise.meaning}</span>}
        {exercise.drill && <span className="tag">Drill, not a word on its own</span>}
      </div>
      <p className="muted">{hintFor(base)}</p>

      <div className="actions">
        <button
          type="button"
          disabled={!voice || !exercise.spokenText || busy}
          onClick={() => voice && exercise.spokenText && speak(exercise.spokenText, voice)}
        >
          Listen
        </button>
        <RecordButton state={recorder.state} label="Record" onStart={start} onStop={recorder.stop} />
        {recording && !busy && (
          <button type="button" onClick={() => play(toWav(recording))}>
            Play yours
          </button>
        )}
      </div>
      <p className="muted">
        {listenNote(voice, exercise.spokenText)} Recording stops by itself after {MAX_SECONDS} seconds.
      </p>
      <p role="alert" className="problem">
        {recorder.error}
      </p>

      <CurveChart reference={reference} attempt={result?.contour ?? null} />
      <div aria-live="polite">{result && <Verdict result={result} target={syllable.spokenTone} />}</div>
    </section>
  );
}

function listenNote(voice: SpeechSynthesisVoice | null, text: string | null): string {
  if (!voice) return "This browser has no Mandarin voice, so Listen is off. Microsoft Edge has one built in.";
  if (!text) return "No sample for this one: the browser’s voice may read it with another tone.";
  return `Listen uses a computer voice (${voice.name}) that no teacher has checked.`;
}

function Verdict({ result, target }: { result: AttemptResult; target: Tone }) {
  if (result.status === "retake") {
    return (
      <div className="verdict">
        <h2>Not enough voice to judge</h2>
        <p>Say the syllable again, a little longer and closer to the microphone.</p>
      </div>
    );
  }
  if (result.status === "unclear") {
    return (
      <div className="verdict">
        <h2>It matched none of the four tones</h2>
        <p>{result.correction.text}</p>
      </div>
    );
  }
  const { heardTone, score, correction } = result;
  return (
    <div className="verdict">
      <h2>
        It sounded like tone {heardTone}, {toneName(heardTone)}
      </h2>
      <p>
        {heardTone === target
          ? "That is the tone you were practising."
          : `You were practising tone ${target}, ${toneName(target)}.`}
      </p>
      {correction && <p className="correction">{correction.text}</p>}
      <p>
        Score: <strong>{score}</strong> of 100 <span className="tag">Provisional</span>
      </p>
    </div>
  );
}

function play(audio: Blob) {
  const url = URL.createObjectURL(audio);
  const player = new Audio(url);
  player.onended = () => URL.revokeObjectURL(url);
  void player.play();
}
