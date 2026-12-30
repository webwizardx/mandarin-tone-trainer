export type Recording = { samples: Float32Array<ArrayBuffer>; sampleRate: number };

export type Recorder = { stop: () => Promise<Recording>; cancel: () => void };

/** Resolves once sound is arriving, so the start of the syllable is not lost. */
export async function startRecording(): Promise<Recorder> {
  if (!navigator.mediaDevices) {
    throw new Error("The microphone needs a secure page. Open the app at localhost or over HTTPS.");
  }
  // These filters are made for calls, and can distort pitch or cut a quiet voice.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  const context = new AudioContext();
  const release = () => {
    stream.getTracks().forEach((track) => track.stop());
    if (context.state !== "closed") void context.close();
  };

  try {
    await context.audioWorklet.addModule("/capture-worklet.js");
    const source = context.createMediaStreamSource(stream);
    const capture = new AudioWorkletNode(context, "capture", { numberOfOutputs: 0 });
    const blocks: Float32Array[] = [];
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("The microphone sent no sound.")), 5000);
      capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        blocks.push(data);
        clearTimeout(timeout);
        resolve();
      };
      source.connect(capture);
      void context.resume();
    });
    return {
      stop: async () => {
        const { sampleRate } = context;
        release();
        return { samples: concat(blocks), sampleRate };
      },
      cancel: release,
    };
  } catch (error) {
    release();
    throw error;
  }
}

function concat(blocks: Float32Array[]): Float32Array<ArrayBuffer> {
  const joined = new Float32Array(blocks.reduce((sum, block) => sum + block.length, 0));
  let offset = 0;
  for (const block of blocks) {
    joined.set(block, offset);
    offset += block.length;
  }
  return joined;
}

export function microphoneError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "The browser blocked the microphone. Allow it for this page and try again.";
    }
    if (error.name === "NotFoundError") return "No microphone was found. Connect one and try again.";
    if (error.name === "NotReadableError") {
      return "The microphone could not be opened. Another app may be using it.";
    }
  }
  return error instanceof Error ? error.message : "The microphone could not be opened.";
}
