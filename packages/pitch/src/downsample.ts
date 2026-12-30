const ZERO_CROSSINGS = 16;

/** Windowed-sinc resampling. Filters out what would alias at the lower rate. */
export function downsample(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (!(fromRate > 0) || !(toRate > 0)) throw new RangeError("Sample rates must be positive");
  if (toRate > fromRate) throw new RangeError("downsample cannot raise the sample rate");
  if (toRate === fromRate) return samples;

  const step = fromRate / toRate;
  // Cut off a little below the new Nyquist to leave room for the filter's slope.
  const cutoff = 0.9 / step;
  const halfWidth = ZERO_CROSSINGS / cutoff;
  const output = new Float32Array(Math.floor(samples.length / step));

  for (let i = 0; i < output.length; i++) {
    const center = i * step;
    const first = Math.max(0, Math.ceil(center - halfWidth));
    const last = Math.min(samples.length - 1, Math.floor(center + halfWidth));
    let sum = 0;
    let weights = 0;
    for (let j = first; j <= last; j++) {
      const x = j - center;
      const angle = Math.PI * x * cutoff;
      const sinc = x === 0 ? 1 : Math.sin(angle) / angle;
      const weight = sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / halfWidth));
      sum += samples[j]! * weight;
      weights += weight;
    }
    output[i] = sum / weights;
  }
  return output;
}
