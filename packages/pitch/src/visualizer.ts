/*
 * Ported to TypeScript from Globexix/mandarin-tone-visualizer, commit 51847b3
 * (https://github.com/Globexix/mandarin-tone-visualizer).
 * Types were added, `time` is now `t`, and `pitchFrames` was split out of
 * `analyzeAudioBuffer`. The results are the same as the original's.
 *
 * MIT License
 *
 * Copyright (c) 2026 Globexix
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export type PitchCandidate = {
  hz: number;
  /** How periodic the frame is at this pitch, from 0 to 1. */
  strength: number;
};

export type PitchFrame = {
  /** Centre of the frame, in seconds from the start of the recording. */
  t: number;
  rms: number;
  candidates: PitchCandidate[];
};

export type PitchPoint = { t: number; hz: number };

const FLOOR_HZ = 60;
const CEILING_HZ = 500;

/** Up to six possible pitches for one frame, strongest first (YIN difference function). */
export function pitchCandidates(
  buffer: Float32Array,
  sampleRate: number,
  floor = FLOOR_HZ,
  ceiling = CEILING_HZ,
): { rms: number; candidates: PitchCandidate[] } {
  let mean = 0;
  for (let i = 0; i < buffer.length; i++) mean += buffer[i]!;
  mean /= buffer.length;

  let rms = 0;
  const centered = new Float32Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, buffer.length - 1));
    const value = (buffer[i]! - mean) * window;
    centered[i] = value;
    rms += value * value;
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.0015) return { rms, candidates: [] };

  const minLag = Math.max(2, Math.floor(sampleRate / ceiling));
  const maxLag = Math.min(Math.floor(sampleRate / floor), Math.floor(buffer.length / 2));
  const difference = new Float32Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < buffer.length - lag; i++) {
      const delta = centered[i]! - centered[i + lag]!;
      sum += delta * delta;
    }
    difference[lag] = sum;
  }
  let running = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    running += difference[lag]!;
    difference[lag] = (difference[lag]! * lag) / Math.max(running, 1e-12);
  }

  const candidates: PitchCandidate[] = [];
  let bestLag = -1;
  let bestValue = Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const value = difference[lag]!;
    if (value < bestValue) {
      bestValue = value;
      bestLag = lag;
    }
    const left = difference[lag - 1] ?? value;
    const right = difference[lag + 1] ?? value;
    if (value <= left && value <= right && value < 0.72) {
      const denominator = left - 2 * value + right;
      const correction = Math.abs(denominator) > 1e-8 ? (0.5 * (left - right)) / denominator : 0;
      const adjustedLag = lag + Math.max(-1, Math.min(1, correction));
      candidates.push({ hz: sampleRate / adjustedLag, strength: clamp01(1 - value) });
    }
  }
  if (!candidates.length && bestLag > 0 && bestValue < 0.82) {
    candidates.push({ hz: sampleRate / bestLag, strength: clamp01(1 - bestValue) });
  }
  candidates.sort((a, b) => b.strength - a.strength);
  return { rms, candidates: candidates.slice(0, 6) };
}

/** The longest run of voiced frames, bridging gaps of up to three frames. */
export function selectVoicedSegment(frames: PitchFrame[]): PitchFrame[] {
  const maxRms = frames.reduce((max, frame) => Math.max(max, frame.rms), 0);
  if (!maxRms) return [];

  const voicedAbove = (threshold: number) =>
    frames.map((frame) => frame.candidates.length > 0 && frame.rms >= threshold);
  let voiced = voicedAbove(maxRms * 0.18);
  if (voiced.filter(Boolean).length < 5) voiced = voicedAbove(maxRms * 0.1);

  let bestStart = 0;
  let bestEnd = -1;
  let bestCount = 0;
  let start = -1;
  let lastVoiced = -1;
  let count = 0;
  for (let i = 0; i < frames.length; i++) {
    if (!voiced[i]) continue;
    if (start < 0 || i - lastVoiced > 4) {
      start = i;
      count = 0;
    }
    lastVoiced = i;
    count++;
    if (count > bestCount) {
      bestCount = count;
      bestStart = start;
      bestEnd = i;
    }
  }
  if (bestEnd < bestStart) return [];

  // Keep an unvoiced frame only when a voiced one is at most two frames away.
  return frames.slice(bestStart, bestEnd + 1).filter((_, index) => {
    const from = Math.max(bestStart, bestStart + index - 2);
    const to = Math.min(bestEnd, bestStart + index + 2);
    for (let i = from; i <= to; i++) if (voiced[i]) return true;
    return false;
  });
}

/** The smoothest strong path through the candidates (Viterbi), which avoids octave jumps. */
export function choosePitchPath(frames: PitchFrame[]): PitchPoint[] {
  const usable = frames.filter((frame) => frame.candidates.length > 0);
  if (usable.length < 3) return [];

  const scores: number[][] = [];
  const links: number[][] = [];
  usable.forEach((frame, i) => {
    const previousFrame = usable[i - 1];
    const frameScores: number[] = [];
    const frameLinks: number[] = [];
    for (const candidate of frame.candidates) {
      const localCost =
        (1 - candidate.strength) * 4 + Math.max(0, Math.log2(candidate.hz / 60)) * 0.02;
      if (!previousFrame) {
        frameScores.push(localCost);
        frameLinks.push(-1);
        continue;
      }
      const gap = Math.max(1, (frame.t - previousFrame.t) / 0.01);
      let bestScore = Infinity;
      let bestLink = -1;
      previousFrame.candidates.forEach((previous, p) => {
        const semitones = Math.abs(12 * Math.log2(candidate.hz / previous.hz));
        const transitionCost =
          (semitones * 0.09) / Math.sqrt(gap) + Math.max(0, semitones - 7 * gap) ** 2 * 0.05;
        const score = scores[i - 1]![p]! + localCost + transitionCost;
        if (score < bestScore) {
          bestScore = score;
          bestLink = p;
        }
      });
      frameScores.push(bestScore);
      frameLinks.push(bestLink);
    }
    scores.push(frameScores);
    links.push(frameLinks);
  });

  const lastScores = scores[scores.length - 1]!;
  let index = lastScores.indexOf(Math.min(...lastScores));
  const path: PitchPoint[] = [];
  for (let i = usable.length - 1; i >= 0; i--) {
    path.push({ t: usable[i]!.t, hz: usable[i]!.candidates[index]!.hz });
    index = links[i]![index]!;
  }
  return path.reverse();
}

/** Pitch candidates every 10 ms. */
export function pitchFrames(samples: Float32Array, sampleRate: number): PitchFrame[] {
  const frameSize = Math.max(1024, Math.round(sampleRate * 0.052));
  const hopSize = Math.max(128, Math.round(sampleRate * 0.01));
  const frames: PitchFrame[] = [];
  for (let offset = 0; offset + frameSize <= samples.length; offset += hopSize) {
    const frame = pitchCandidates(samples.subarray(offset, offset + frameSize), sampleRate);
    frames.push({ t: (offset + frameSize * 0.5) / sampleRate, ...frame });
  }
  return frames;
}

export function analyzeAudioBuffer(samples: Float32Array, sampleRate: number): PitchPoint[] {
  return choosePitchPath(selectVoicedSegment(pitchFrames(samples, sampleRate)));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
