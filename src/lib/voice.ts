/**
 * Browser voice engine (speak + listen).
 *
 * The app talks to the `VoiceEngine` interface only, so a premium provider
 * (e.g. ElevenLabs) can be added later by writing a second engine and
 * returning it from `getVoiceEngine()` — no UI changes required.
 */

export type VoiceEngine = {
  id: string;
  /** Speak text out loud in the given BCP-47 locale. Resolves when finished. */
  speak(text: string, locale: string): Promise<void>;
  stopSpeaking(): void;
  supportsListening(): boolean;
};

/* ---------------------------------- speak --------------------------------- */

function pickFemaleVoice(locale: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const lang = locale.split("-")[0]!;
  const matches = voices.filter((v) => v.lang.replace("_", "-").startsWith(lang));
  const femaleHint = /female|woman|zira|heera|swara|kalpana|google.*(female)?|samantha|aditi|raveena|neerja/i;
  return (
    matches.find((v) => femaleHint.test(v.name)) ??
    matches.find((v) => v.lang.replace("_", "-").toLowerCase() === locale.toLowerCase()) ??
    matches[0] ??
    voices.find((v) => femaleHint.test(v.name))
  );
}

/** Voice list loads asynchronously in most browsers. */
async function voicesReady(): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (window.speechSynthesis.getVoices().length > 0) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 1200);
    window.speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

const browserEngine: VoiceEngine = {
  id: "browser",
  async speak(text, locale) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    await voicesReady();
    window.speechSynthesis.cancel();
    await new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      const voice = pickFemaleVoice(locale);
      if (voice) utterance.voice = voice;
      utterance.pitch = 1.1; // slightly higher = warmer, more feminine timbre
      utterance.rate = 0.98;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
  },
  stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  },
  supportsListening() {
    return getSpeechRecognitionCtor() !== undefined;
  },
};

/**
 * Returns the active voice engine.
 *
 * To add ElevenLabs later: create `elevenLabsEngine` implementing `VoiceEngine`
 * (streaming audio from a server route that holds the API key) and return it
 * here when the premium voice is enabled.
 */
export function getVoiceEngine(): VoiceEngine {
  return browserEngine;
}

/* --------------------------------- listen --------------------------------- */

type RecognitionResultEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecognitionCtor = new () => Recognition;

function getSpeechRecognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function isListeningSupported(): boolean {
  return getSpeechRecognitionCtor() !== undefined;
}

/** Listen once and resolve with what the patient said. */
export function listenOnce(locale: string): {
  promise: Promise<string>;
  stop: () => void;
} {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return {
      promise: Promise.reject(new Error("Your browser can't listen. Please type instead.")),
      stop: () => {},
    };
  }

  const recognition = new Ctor();
  recognition.lang = locale;
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let settled = false;
  const promise = new Promise<string>((resolve, reject) => {
    recognition.onresult = (event) => {
      settled = true;
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      resolve(transcript.trim());
    };
    recognition.onerror = (event) => {
      settled = true;
      reject(
        new Error(
          event.error === "not-allowed"
            ? "Microphone access was blocked. Please allow the microphone and try again."
            : "I didn't catch that. Please try again.",
        ),
      );
    };
    recognition.onend = () => {
      if (!settled) resolve("");
    };
  });

  recognition.start();
  return { promise, stop: () => recognition.stop() };
}
