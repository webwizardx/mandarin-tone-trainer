import type { PitchPoint } from "@tone-trainer/pitch";
import type { Recording } from "./recorder";

/** "syllable" tracks the longest voiced stretch, "speech" tracks all of them. */
type Kind = "syllable" | "speech";

export type AnalysisRequest = Recording & { id: number; kind: Kind };

let worker: Worker | undefined;
let nextId = 0;
const waiting = new Map<
  number,
  { resolve: (points: PitchPoint[]) => void; reject: (error: Error) => void }
>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./analysis.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<{ id: number; points: PitchPoint[] }>) => {
    waiting.get(data.id)?.resolve(data.points);
    waiting.delete(data.id);
  };
  worker.onerror = () => {
    for (const { reject } of waiting.values()) reject(new Error("The recording could not be analysed."));
    waiting.clear();
    worker?.terminate();
    worker = undefined;
  };
  return worker;
}

/** Starts the worker early, so that the first attempt does not wait for it to load. */
export function warmUpAnalysis(): void {
  getWorker();
}

export function analyse(kind: Kind, recording: Recording): Promise<PitchPoint[]> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    getWorker().postMessage({ id, kind, ...recording } satisfies AnalysisRequest);
  });
}
