import { useCallback, useEffect, useRef, useState } from "react";
import { microphoneError, startRecording, type Recorder, type Recording } from "./recorder";

type State = "idle" | "starting" | "recording" | "working";

/** Record, stop, then handle the recording. Stops by itself after `maxSeconds`. */
export function useRecorder(maxSeconds: number, onRecording: (recording: Recording) => Promise<void>) {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const mounted = useRef(true);
  const handler = useRef(onRecording);
  useEffect(() => {
    handler.current = onRecording;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recorder.current?.cancel();
      recorder.current = null;
    };
  }, []);

  const stop = useCallback(async () => {
    const active = recorder.current;
    if (!active) return;
    recorder.current = null;
    setState("working");
    try {
      await handler.current(await active.stop());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Try again.");
    }
    setState("idle");
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setState("starting");
    try {
      const started = await startRecording();
      if (!mounted.current) return started.cancel();
      recorder.current = started;
      setState("recording");
    } catch (cause) {
      setError(microphoneError(cause));
      setState("idle");
    }
  }, []);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setTimeout(stop, maxSeconds * 1000);
    return () => clearTimeout(timer);
  }, [state, maxSeconds, stop]);

  return { state, error, start, stop };
}
