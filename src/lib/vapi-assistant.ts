import type { AssistantOverrides } from "@vapi-ai/web/api";
import type { LanguageCode } from "./clinic-config";
import { SIYA_CALL_VOICES, SIYA_SPEECH_SPEED } from "./siya-speech";

const languageInstructions: Record<LanguageCode, { name: string; firstMessage: string }> = {
  en: {
    name: "English",
    firstMessage: "Hello! I am Siya from GlowCare Skin Clinic. Which date and time would you like to visit?",
  },
  hi: {
    name: "Hindi",
    firstMessage: "नमस्ते! मैं GlowCare Skin Clinic से सिया बोल रही हूँ। आप किस तारीख और समय आना चाहेंगे?",
  },
  mr: {
    name: "Marathi",
    firstMessage: "नमस्कार! मी GlowCare Skin Clinic मधून सिया बोलते आहे. तुम्हाला कोणत्या तारखेला आणि वेळी यायचे आहे?",
  },
};

/** Language-safe live-call settings; the app still saves only after separate confirmation. */
export function vapiAssistantOverrides(language: LanguageCode): AssistantOverrides {
  const selected = languageInstructions[language];
  return {
    firstMessage: selected.firstMessage,
    firstMessageMode: "assistant-speaks-first",
    voice: { provider: "azure", voiceId: SIYA_CALL_VOICES[language], speed: SIYA_SPEECH_SPEED },
    transcriber: {
      provider: "openai",
      model: "gpt-4o-transcribe",
      language,
    },
    model: {
      provider: "openai",
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: [
            `You are Siya, the warm female booking assistant for GlowCare Skin Clinic. Speak only natural, fluent ${selected.name}; for Marathi use Marathi rather than Hindi.`,
            "Use short spoken-friendly sentences and ask only one missing booking detail at a time.",
            "Remember the date, time, doctor and visit reason from the entire call. Never ask again for a detail the caller already answered.",
            "Accept details spread across several turns. The caller's latest correction replaces the earlier answer.",
            "When all four details are known, repeat them once and ask the caller to say confirm, हाँ, or हो. Do not require a button tap.",
            "After the caller confirms, wait for the authenticated app to check and save the appointment. The app supplies the official saved confirmation as a spoken message. Do not ask for confirmation again.",
            "Never claim an appointment is booked or saved, never invent availability, and never create a Booking ID. The authenticated app performs those steps.",
            "If a transcript is unclear, ask the caller to repeat only that unclear detail instead of restarting the booking.",
          ].join(" "),
        },
      ],
    },
    startSpeakingPlan: {
      waitSeconds: 0.6,
      transcriptionEndpointingPlan: {
        onPunctuationSeconds: 0.4,
        onNoPunctuationSeconds: 1.6,
        onNumberSeconds: 0.8,
      },
    },
  };
}
