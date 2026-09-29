/**
 * Single place to change the clinic's identity.
 * Switching from a dental clinic to a skincare clinic = edit this file only.
 */
export type ClinicConfig = {
  name: string;
  tagline: string;
  kind: string;
  /** Name the voice/chat assistant introduces herself with. */
  assistantName: string;
  /** Common reasons a patient books, used by the assistant's prompt. */
  treatments: string[];
};

export const clinicConfig: ClinicConfig = {
  name: "GlowCare Skin Clinic",
  tagline: "Confident, healthy skin",
  kind: "skincare clinic",
  assistantName: "Siya",
  treatments: [
    "Consultation",
    "Acne treatment",
    "Chemical peel",
    "Laser hair removal",
    "Pigmentation treatment",
    "Anti-ageing / Botox",
    "Hair fall treatment",
  ],
};

export type LanguageCode = "en" | "hi" | "mr";

export const LANGUAGES: {
  code: LanguageCode;
  label: string;
  native: string;
  /** BCP-47 tag used by browser speech recognition and speech synthesis. */
  locale: string;
  greeting: string;
}[] = [
  {
    code: "en",
    label: "English",
    native: "English",
    locale: "en-IN",
    greeting: `Hello! I am ${clinicConfig.assistantName} from ${clinicConfig.name}. Which date and time would you like to visit, and what is the reason for your visit?`,
  },
  {
    code: "hi",
    label: "Hindi",
    native: "हिंदी",
    locale: "hi-IN",
    greeting: `नमस्ते! मैं ${clinicConfig.name} से ${clinicConfig.assistantName} बोल रही हूँ। आप किस तारीख और समय आना चाहेंगे, और आने का कारण क्या है?`,
  },
  {
    code: "mr",
    label: "Marathi",
    native: "मराठी",
    locale: "mr-IN",
    greeting: `नमस्कार! मी ${clinicConfig.name} मधून ${clinicConfig.assistantName} बोलत आहे. आपण कोणत्या तारखेला आणि वेळी याल, आणि भेटीचे कारण काय आहे?`,
  },
];

export function languageByCode(code: LanguageCode) {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
}
