# Mandarin tone trainer

A browser app for practising the four Mandarin tones. It compares the pitch of
your voice with a native speaker's and tells you which tone you produced.

It only analyses pitch. It cannot hear consonant or vowel errors.

## Run it

Needs Node 22.12 or later.

```sh
npm install
npm run build
npm start
```

Open http://localhost:3000. Use `npm run dev` while changing the code. The
microphone only works on localhost or over HTTPS.

Microsoft Edge is the easiest browser to use, because it comes with Mandarin
voices for the Listen button. In other browsers, install a Chinese voice in the
operating system.

## Layout

- `apps/web`: the Next.js app. Recordings are analysed in a Web Worker and saved
  in IndexedDB. There is no backend.
- `packages/pitch`: finds the pitch curve in a recording.
- `packages/scoring`: names the tone and scores it.

## What is provisional

- The scoring limits were set on synthetic voices, not on native speakers.
- The dashed curve is a textbook tone shape from `packages/scoring`, not a
  native recording.
- Listen uses the browser's computer voice. Some browsers create it online, so the
  character to read may leave the computer. Your recordings never do.

## Tests

`npm test` runs the unit tests. `npm run test:e2e` builds the app and uses it in
Chromium with synthetic voices as the microphone. It needs
`npx playwright install chromium` once.
