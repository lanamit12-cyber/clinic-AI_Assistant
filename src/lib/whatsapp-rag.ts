import { clinicConfig, type LanguageCode } from "./clinic-config";
import { hoursSummary, type ClinicSession } from "./clinic-hours";

export type ClinicFact = { id: string; title: string; text: string };
export function publicClinicFacts(hours: ClinicSession[], doctors: { full_name: string; specialty: string }[]): ClinicFact[] {
  return [
    { id: "clinic", title: "Clinic identity", text: `${clinicConfig.name} is a ${clinicConfig.kind}. The assistant is ${clinicConfig.assistantName}.` },
    { id: "hours", title: "Current clinic hours", text: hoursSummary(hours) },
    { id: "services", title: "Clinic services", text: clinicConfig.treatments.join(", ") },
    { id: "doctors", title: "Clinic doctors", text: doctors.map(d => `${d.full_name}: ${d.specialty}`).join("; ") || "No doctors are currently listed." },
    { id: "booking", title: "Appointments", text: "Appointments reserve 30 minutes. Reply BOOK to begin. The patient must confirm the reviewed details before an appointment is saved. Availability is checked during booking, not by this answer. Sign in at https://clinic-buddy-aide.lovable.app/patient-app to manage or cancel your own appointments." },
  ];
}
export function cosineSimilarity(a: number[], b: number[]) {
  if (!a.length || a.length !== b.length || [...a, ...b].some(v => !Number.isFinite(v))) return 0;
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] ?? 0, y = b[i] ?? 0; dot += x*y; aa += x*x; bb += y*y; }
  return aa && bb ? dot / Math.sqrt(aa*bb) : 0;
}
export function retrieveClinicFacts(facts: ClinicFact[], vectors: number[][], query: number[]) {
  return facts.map((fact, i) => ({ fact, score: cosineSimilarity(vectors[i] ?? [], query) }))
    .filter(item => item.score >= 0.35).sort((a,b) => b.score-a.score).slice(0,3).map(item => item.fact);
}
export function clinicHandoff(language: LanguageCode) {
  return language === "mr" ? "ही माहिती क्लिनिकच्या नोंदींमध्ये उपलब्ध नाही. कृपया या चॅटवर क्लिनिक टीमला विचारा. अपॉइंटमेंटसाठी BOOK लिहा."
    : language === "hi" ? "यह जानकारी क्लिनिक के रिकॉर्ड में उपलब्ध नहीं है। कृपया इसी चैट पर क्लिनिक टीम से पूछें। अपॉइंटमेंट के लिए BOOK लिखें।"
    : "That information is not in the clinic information available to me. Please ask the clinic team in this chat. Reply BOOK for an appointment.";
}
export function validateGroundedAnswer(value: unknown, facts: ClinicFact[]) {
  if (!value || typeof value !== "object" || !("answer" in value) || !("sourceIds" in value) || !("supported" in value)) return null;
  if (value.supported !== true || typeof value.answer !== "string" || !value.answer.trim() || value.answer.length > 1600 || !Array.isArray(value.sourceIds) || !value.sourceIds.length) return null;
  const sourceIds = value.sourceIds;
  if (!sourceIds.every(id => typeof id === "string" && facts.some(f => f.id === id))) return null;
  return { answer: value.answer.trim(), sources: facts.filter(f => sourceIds.includes(f.id)).map(f => f.title) };
}
