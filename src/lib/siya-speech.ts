import type { LanguageCode } from "./clinic-config";

// Keep one female identity across synthesized chat replies; never rotate voices.
export const SIYA_CHAT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
export const SIYA_CALL_VOICES: Record<LanguageCode, string> = {
  en: "en-IN-NeerjaNeural",
  hi: "hi-IN-SwaraNeural",
  mr: "mr-IN-AarohiNeural",
};
export const SIYA_SPEECH_SPEED = 0.92;

export function siyaSpeechBody(text: string) {
  return {
    text,
    model_id: "eleven_v3",
    voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: SIYA_SPEECH_SPEED },
  };
}