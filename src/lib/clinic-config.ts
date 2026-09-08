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
  name: "SmileCare Dental Clinic",
  tagline: "Gentle, modern dental care",
  kind: "dental clinic",
  assistantName: "Siya",
  treatments: [
    "Consultation",
    "Dental check-up & cleaning",
    "Cavity filling",
    "Root canal",
    "Tooth extraction",
    "Braces / Orthodontics",
    "Teeth whitening",
    "Implants",
  ],
};

/* Skincare variant — swap into `clinicConfig` when the clinic type changes:
export const skincareConfig: ClinicConfig = {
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
*/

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
    greeting: `Hello! I am ${clinicConfig.assistantName} from ${clinicConfig.name}. Tell me your name and when you would like to visit, and I will book your appointment.`,
  },
  {
    code: "hi",
    label: "Hindi",
    native: "हिंदी",
    locale: "hi-IN",
    greeting: `नमस्ते! मैं ${clinicConfig.name} से ${clinicConfig.assistantName} बोल रही हूँ। अपना नाम और आने का समय बताइए, मैं आपका अपॉइंटमेंट बुक कर दूँगी।`,
  },
  {
    code: "mr",
    label: "Marathi",
    native: "मराठी",
    locale: "mr-IN",
    greeting: `नमस्कार! मी ${clinicConfig.name} मधून ${clinicConfig.assistantName} बोलत आहे. आपले नाव आणि येण्याची वेळ सांगा, मी आपली अपॉइंटमेंट बुक करते.`,
  },
];

export function languageByCode(code: LanguageCode) {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
}
