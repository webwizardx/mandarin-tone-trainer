import { ANALYSIS_SAMPLE_RATE } from "./detectPitch";
import { downsample } from "./downsample";
import { choosePitchPath, pitchFrames, type PitchFrame, type PitchPoint } from "./visualizer";

const MIN_STRENGTH = 0.5;
const MIN_STRETCH_FRAMES = 5;

/**
 * Pitch of every voiced stretch in connected speech, leaving out pauses and
 * voiceless consonants. For one syllable, use `detectPitch`.
 */
export function detectSpeechPitch(samples: Float32Array, sampleRate: number): PitchPoint[] {
  const rate = Math.min(sampleRate, ANALYSIS_SAMPLE_RATE);
  const frames = pitchFrames(downsample(samples, sampleRate, rate), rate);

  // Relative to a loud frame, not the loudest, so that one knock on the
  // microphone does not silence the rest.
  const levels = frames.map((frame) => frame.rms).sort((a, b) => a - b);
  const minRms = (levels[Math.floor(levels.length * 0.9)] ?? 0) * 0.15;
  const isVoiced = ({ rms, candidates }: PitchFrame) =>
    rms >= minRms && (candidates[0]?.strength ?? 0) >= MIN_STRENGTH;

  const points: PitchPoint[] = [];
  let stretch: PitchFrame[] = [];
  const endStretch = () => {
    if (stretch.length >= MIN_STRETCH_FRAMES) points.push(...choosePitchPath(stretch));
    stretch = [];
  };
  for (const frame of frames) {
    if (isVoiced(frame)) stretch.push(frame);
    else endStretch();
  }
  endStretch();
  return points;
}
