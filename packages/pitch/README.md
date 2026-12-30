# @tone-trainer/pitch

Turns a mono recording into a pitch curve. It has no UI or browser imports, so
it runs in a Web Worker and in Node.

```ts
import { detectPitch } from "@tone-trainer/pitch";

const points = detectPitch(samples, sampleRate); // [{ t: seconds, hz }, ...]
```

`detectPitch` brings the audio down to 16 kHz and tracks the longest voiced
stretch, between 60 and 500 Hz. It returns an empty array when it finds no voice.

`detectSpeechPitch` takes the same arguments and tracks every voiced stretch, not
just the longest. Use it for connected speech, such as the calibration text.

The package exports TypeScript source. In Next.js, add it to `transpilePackages`.

The tests write synthetic voices to WAV files, read them back and check that
every point is within one semitone of the true pitch.

## License

`src/visualizer.ts` is ported from
[Globexix/mandarin-tone-visualizer](https://github.com/Globexix/mandarin-tone-visualizer)
under the MIT license. See `LICENSE.mandarin-tone-visualizer`.
