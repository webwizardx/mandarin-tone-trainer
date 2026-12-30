import { useSyncExternalStore } from "react";

/** The browser's best Mandarin voice. Cantonese and Taiwanese accents come last or not at all. */
function findVoice(): SpeechSynthesisVoice | null {
  const rank = ({ lang, name }: SpeechSynthesisVoice) => {
    // Some Edge releases list voices with no language.
    const code = (lang ?? "").replace("_", "-").toLowerCase();
    if (/^(zh-cn|zh-hans-cn|cmn-cn|cmn-hans-cn)$/.test(code)) return /natural/i.test(name) ? 3 : 2;
    return /^(zh-tw|cmn-tw|cmn-hant-tw)$/.test(code) ? 1 : 0;
  };
  return (
    speechSynthesis
      .getVoices()
      .filter((voice) => rank(voice) > 0)
      .sort((a, b) => rank(b) - rank(a))[0] ?? null
  );
}

function subscribe(onChange: () => void) {
  if (!("speechSynthesis" in window)) return () => {};
  // Browsers load voices after the page.
  speechSynthesis.addEventListener("voiceschanged", onChange);
  return () => speechSynthesis.removeEventListener("voiceschanged", onChange);
}

export function useMandarinVoice(): SpeechSynthesisVoice | null {
  return useSyncExternalStore(
    subscribe,
    () => ("speechSynthesis" in window ? findVoice() : null),
    () => null,
  );
}

export function speak(text: string, voice: SpeechSynthesisVoice): void {
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.8;
  speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
