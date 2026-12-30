type Props = {
  state: "idle" | "starting" | "recording" | "working";
  label: string;
  onStart: () => void;
  onStop: () => void;
};

export function RecordButton({ state, label, onStart, onStop }: Props) {
  const recording = state === "recording";
  const text = { idle: label, starting: "Opening microphone…", recording: "Stop", working: "Analysing…" };
  return (
    <button
      type="button"
      className={recording ? "record recording" : "record"}
      disabled={state === "starting" || state === "working"}
      onClick={recording ? onStop : onStart}
    >
      <span className="dot" aria-hidden />
      {text[state]}
    </button>
  );
}
