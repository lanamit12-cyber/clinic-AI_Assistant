import { afterEach, describe, expect, test } from "bun:test";
import { enableDeviceSpeech, getVoiceEngine } from "../src/lib/voice";

afterEach(() => {
  getVoiceEngine().stopSpeaking();
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "SpeechSynthesisUtterance");
});

describe("Siya playback lifecycle", () => {
  function installSpeaker(mode: "finish" | "blocked" | "wait") {
    const spoken: { text: string; lang: string }[] = [];
    class Utterance {
      lang = "";
      onstart?: () => void;
      onend?: () => void;
      onerror?: (event: { error: string }) => void;
      constructor(public text: string) {}
    }
    Object.defineProperty(globalThis, "SpeechSynthesisUtterance", { configurable: true, value: Utterance });
    Object.defineProperty(globalThis, "window", { configurable: true, value: { speechSynthesis: {
      getVoices: () => [{ name: "Neerja", lang: "en-IN", voiceURI: "india" }],
      cancel: () => {}, resume: () => {},
      speak: (utterance: Utterance) => {
        spoken.push({ text: utterance.text, lang: utterance.lang });
        utterance.onstart?.();
        if (mode === "finish") utterance.onend?.();
        if (mode === "blocked") utterance.onerror?.({ error: "not-allowed" });
      },
    } } });
    return spoken;
  }
  test("unlocks delayed replies synchronously inside the patient's tap", () => {
    const spoken = installSpeaker("finish");
    enableDeviceSpeech();
    expect(spoken).toEqual([{ text: " ", lang: "" }]);
  });
  test("passes the reply to the speaker and completes playback", async () => {
    const spoken = installSpeaker("finish");
    await getVoiceEngine().speak("Your appointment is confirmed", "en-IN");
    expect(spoken).toEqual([{ text: "Your appointment is confirmed", lang: "en-IN" }]);
  });
  test("stopping settles an unfinished reply", async () => {
    installSpeaker("wait");
    const result = getVoiceEngine().speak("Hello", "en-IN");
    getVoiceEngine().stopSpeaking();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const completed = await Promise.race([
      result.then(() => true),
      new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), 100); }),
    ]);
    clearTimeout(timer);
    expect(completed).toBe(true);
  });
  test("blocked playback exposes a replay action rather than succeeding silently", async () => {
    installSpeaker("blocked");
    await expect(getVoiceEngine().speak("Hello", "en-IN")).rejects.toThrow("Tap Play reply");
  });
  test("missing Marathi speech reports an actionable language error", async () => {
    const spoken = installSpeaker("finish");
    await expect(getVoiceEngine().speak("नमस्कार", "mr-IN")).rejects.toThrow("No mr-IN speaker voice is installed");
    expect(spoken).toEqual([]);
  });
});