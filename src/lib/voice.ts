/**
 * Browser voice engine (speak + listen).
 *
 * The app talks to the `VoiceEngine` interface only, so a premium provider
 * (e.g. ElevenLabs) can be added later by writing a second engine and
 * returning it from `getVoiceEngine()` — no UI changes required.
 */

import { selectSpeakerVoice } from "./voice-selection";

export type VoiceEngine = {
  id: string;
  /** Speak text out loud in the given BCP-47 locale. Resolves when finished. */
  speak(text: string, locale: string, voiceURI?: string): Promise<void>;
  stopSpeaking(): void;
  supportsListening(): boolean;
};

/* ---------------------------------- speak --------------------------------- */

/** Voice list loads asynchronously in most browsers. */
async function voicesReady(): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (window.speechSynthesis.getVoices().length > 0) return;
  await new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      window.speechSynthesis.removeEventListener("voiceschanged", finish);
      resolve();
    };
    const timer = setTimeout(finish, 1200);
    window.speechSynthesis.addEventListener("voiceschanged", finish);
  });
}

let finishSpeaking: (() => void) | undefined;
let playbackVersion = 0;

const browserEngine: VoiceEngine = {
  id: "browser",
  async speak(text, locale, voiceURI) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) throw new Error("Speaker voice is unavailable on this device.");
    browserEngine.stopSpeaking();
    const version = playbackVersion;
    if (!window.speechSynthesis.getVoices().length) await voicesReady();
    if (version !== playbackVersion) return;
    if (window.speechSynthesis.getVoices().length === 0) {
      throw new Error("No speaker voice is available in this browser. Enable a device speech voice or use another browser.");
    }
    const voice = selectSpeakerVoice(window.speechSynthesis.getVoices(), locale, voiceURI);
    if (!voice) throw new Error(`No ${locale} speaker voice is installed. Enable this language in your phone's text-to-speech settings, then reopen this page.`);
    await new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      utterance.voice = voice;
      utterance.pitch = 1;
      utterance.rate = 0.98;
      let settled = false;
      let endTimer: ReturnType<typeof setTimeout> | undefined;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(startTimer);
        clearTimeout(endTimer);
        if (finishSpeaking === cancel) finishSpeaking = undefined;
        if (error) reject(error); else resolve();
      };
      const cancel = () => finish();
      finishSpeaking = cancel;
      const startTimer = setTimeout(() => {
        finish(new Error("Speaker playback didn't start. Tap Play reply to try again, or check your phone's sound settings."));
        window.speechSynthesis.cancel();
      }, 8000);
      utterance.onstart = () => {
        clearTimeout(startTimer);
        endTimer = setTimeout(() => {
          finish(new Error("Speaker playback stopped responding. Tap Play reply to try again."));
          window.speechSynthesis.cancel();
        }, Math.max(30000, Math.min(180000, text.length * 150)));
      };
      utterance.onend = () => finish();
      utterance.onerror = (event) => {
        if (event.error === "interrupted" || event.error === "canceled") finish();
        else finish(new Error("Speaker playback was blocked. Tap Play reply to enable audio."));
      };
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(utterance);
    });
  },
  stopSpeaking() {
    playbackVersion += 1;
    finishSpeaking?.();
    finishSpeaking = undefined;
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

/** Prime mobile speech synchronously inside a patient's tap, before network awaits. */
export function enableDeviceSpeech() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(" ");
  utterance.volume = 0;
  window.speechSynthesis.resume();
  window.speechSynthesis.speak(utterance);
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

/* ------------------------- universal tap-to-speak ------------------------- */

function pickRecorderType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return "";
}

export function isRecordingSupported(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

/** True when any tap-to-speak path exists on this device. */
export function canUseVoiceInput(): boolean {
  return isListeningSupported() || isRecordingSupported();
}

/**
 * Listen once on any platform: uses the browser's built-in listening when present,
 * otherwise records audio and sends it to the clinic's secure transcription service.
 */
export function listenAnywhere(
  locale: string,
  transcribe: (audioBase64: string, mimeType: string) => Promise<string>,
): { promise: Promise<string>; stop: () => void } {
  if (isListeningSupported()) return listenOnce(locale);
  if (!isRecordingSupported()) {
    return { promise: Promise.reject(new Error("Voice input isn't available here. Please type instead.")), stop: () => {} };
  }
  let stopFn = () => {};
  const promise = (async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      throw new Error("Microphone access was blocked. Please allow the microphone and try again.");
    }
    const type = pickRecorderType();
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
    const limit = setTimeout(() => recorder.state !== "inactive" && recorder.stop(), 20000);
    stopFn = () => recorder.state !== "inactive" && recorder.stop();
    recorder.start();
    await done;
    clearTimeout(limit);
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(chunks, { type: recorder.mimeType || type || "audio/webm" });
    if (blob.size < 1000) return "";
    const buffer = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < buffer.length; i += 0x8000) binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000));
    return transcribe(btoa(binary), blob.type);
  })();
  return { promise, stop: () => stopFn() };
}
