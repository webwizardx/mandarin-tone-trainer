import { readFileSync, writeFileSync } from "node:fs";

/** Writes a mono 16-bit PCM WAV file. */
export function writeWav(path: string, samples: Float32Array, sampleRate: number): void {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => {
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2);
  });
  writeFileSync(path, buffer);
}

/** Reads a mono 16-bit PCM WAV file. */
export function readWav(path: string): { samples: Float32Array; sampleRate: number } {
  const buffer = readFileSync(path);
  let sampleRate = 0;
  for (let offset = 12; offset + 8 <= buffer.length; ) {
    const id = buffer.toString("latin1", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      const [format, channels, bits] = [0, 2, 14].map((at) => buffer.readUInt16LE(body + at));
      if (format !== 1 || channels !== 1 || bits !== 16) {
        throw new Error(`${path}: expected mono 16-bit PCM`);
      }
      sampleRate = buffer.readUInt32LE(body + 4);
    } else if (id === "data") {
      const samples = new Float32Array(size / 2);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = buffer.readInt16LE(body + i * 2) / 32768;
      }
      return { samples, sampleRate };
    }
    offset = body + size + (size % 2);
  }
  throw new Error(`${path}: no audio data`);
}
