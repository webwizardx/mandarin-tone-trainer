import { downsample } from "./downsample";
import { analyzeAudioBuffer, type PitchPoint } from "./visualizer";

export const ANALYSIS_SAMPLE_RATE = 16_000;

/**
 * Pitch curve of the longest voiced stretch in a mono recording.
 * Returns an empty array when no stretch is voiced enough to track.
 */
export function detectPitch(samples: Float32Array, sampleRate: number): PitchPoint[] {
  const rate = Math.min(sampleRate, ANALYSIS_SAMPLE_RATE);
  return analyzeAudioBuffer(downsample(samples, sampleRate, rate), rate);
}
