# @tone-trainer/scoring

Says which tone a recording sounds like, then scores it against a native clip.
It works on the pitch curves from `@tone-trainer/pitch` and has no UI or browser
imports.

```ts
import { detectPitch, detectSpeechPitch } from "@tone-trainer/pitch";
import { checkGlide, createVoiceProfile, scoreAttempt, toContour } from "@tone-trainer/scoring";

// Once: the speaker reads a short text, then glides from low to high.
const range = createVoiceProfile(detectSpeechPitch(speech, sampleRate));
const glide = checkGlide(detectPitch(glideSamples, sampleRate));

// Every attempt. Without a native clip, use `modelContour(target)` as the reference.
const result = scoreAttempt({
  points: detectPitch(samples, sampleRate),
  profile, // from createVoiceProfile
  target: 4,
  reference: toContour(nativePoints, nativeProfile), // the native speaker's own profile
});
```

Heights are positions in the speaker's own range: 0 is the 5th percentile of
their speech and 1 is the 95th. An attempt is never stretched to fit.

`createVoiceProfile` needs five seconds of voiced speech covering at least four
semitones. The glide only checks that pitch detection keeps up, and never changes
the range. Pitch is tracked up to 500 Hz, so a glide above that fails the check.

`scoreAttempt` returns one of three statuses:

- `scored`: `heardTone`, a `score` from 0 to 100 and at most one `correction`.
- `unclear`: the voice matches none of the four tones, so there is no score.
- `retake`: there was too little voice to judge.

**The numbers are provisional.** The limits in `src/thresholds.ts` and the
weights in `src/score.ts` were set on synthetic voices. They still need tuning on
native recordings. Raise `ENGINE_VERSION` when a change can alter a verdict.
