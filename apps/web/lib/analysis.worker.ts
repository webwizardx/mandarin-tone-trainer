import { detectPitch, detectSpeechPitch } from "@tone-trainer/pitch";
import type { AnalysisRequest } from "./analysis";

self.onmessage = ({ data }: MessageEvent<AnalysisRequest>) => {
  const { id, kind, samples, sampleRate } = data;
  const detect = kind === "speech" ? detectSpeechPitch : detectPitch;
  self.postMessage({ id, points: detect(samples, sampleRate) });
};
