import * as chrono from "chrono-node";

type Message = { role: "user" | "assistant"; content: string };
type Doctor = { id: string; full_name: string };

const spokenNumbers: Record<string, string> = {
  एक: "1", दो: "2", दोन: "2", तीन: "3", चार: "4", पाँच: "5", पांच: "5", पाच: "5",
  छह: "6", "छः": "6", सहा: "6", सात: "7", आठ: "8", नौ: "9", नऊ: "9", दस: "10",
  दहा: "10", ग्यारह: "11", अकरा: "11", बारह: "12", बारा: "12",
};
const spokenNumber = "(एक|दो|दोन|तीन|चार|पाँच|पांच|पाच|छह|छः|सहा|सात|आठ|नौ|नऊ|दस|दहा|ग्यारह|अकरा|बारह|बारा)";

export function bookingConversation(messages: Message[], doctors: Doctor[], now = new Date()) {
  let receiptIndex = -1;
  messages.forEach((message, index) => {
    if (message.role === "assistant" && /Booking ID:/i.test(message.content)) receiptIndex = index;
  });
  const active = messages.slice(receiptIndex + 1);
  let date: string | null = null;
  let slot: string | null = null;
  let doctor: Doctor | undefined;
  let notes: string | null = null;
  let previousQuestion = "";
  let seekingBooking = false;
  const reference = { instant: now, timezone: 330 };
  for (const message of active) {
    if (message.role === "assistant") {
      previousQuestion = message.content;
      continue;
    }
    const text = message.content.trim();
    seekingBooking ||=
      /\b(book|appointment|visit|schedule|slot|confirm)\b|बुक|अपॉइंटमेंट|भेट/i.test(text);
    const normalized = text
      .replace(/[०-९]/g, (digit) => String("०१२३४५६७८९".indexOf(digit)))
      .replace(/उद्या|कल/g, " tomorrow ")
      .replace(/आज/g, " today ")
      .replace(new RegExp(`(?:साढ़े|साडे|सादे)\\s*${spokenNumber}`, "g"), (_match, number: string) => `${spokenNumbers[number] ?? number}:30`)
      .replace(new RegExp(`${spokenNumber}\\s*(?:बजे|वाजता)`, "g"), (_match, number: string) => spokenNumbers[number] ?? number)
      .replace(/(?:शाम|संध्याकाळी|रात्री|रात)\s*(\d{1,2}(?::\d{2})?)/g, "$1 PM")
      .replace(/(?:सुबह|सकाळी)\s*(\d{1,2}(?::\d{2})?)/g, "$1 AM")
      .replace(/(\d{1,2}(?::\d{2})?)\s*(?:शाम|संध्याकाळी|रात्री|रात)/g, "$1 PM")
      .replace(/(\d{1,2}(?::\d{2})?)\s*(?:सुबह|सकाळी)/g, "$1 AM")
      .replace(/दामले|डामले|दमलेल्या|दमले/g, "Damle")
      .replace(/\b(?:demel|damel)\b/gi, "Damle")
      .replace(/\b(\d{1,2})[.:](\d{2})\s*p\.?\s*m\.?/gi, "$1:$2 PM")
      .replace(/\b(\d{1,2})[.:](\d{2})\s*a\.?\s*m\.?/gi, "$1:$2 AM");
    const parsed = chrono.parse(normalized, reference, { forwardDate: true });
    const candidate = parsed.at(-1)?.start;
    if (candidate) {
      if (
        candidate.isCertain("day") ||
        candidate.isCertain("month") ||
        /today|tomorrow|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(normalized)
      ) {
        date = `${candidate.get("year")}-${String(candidate.get("month")).padStart(2, "0")}-${String(candidate.get("day")).padStart(2, "0")}`;
      }
      if (candidate.isCertain("hour"))
        slot = `${String(candidate.get("hour")).padStart(2, "0")}:${String(candidate.get("minute") ?? 0).padStart(2, "0")}`;
    }
    const explicitDate = text.match(/\b20\d{2}-\d{2}-\d{2}\b/);
    if (explicitDate) date = explicitDate[0];
    const found = doctors.find((item) =>
      normalized.toLowerCase().includes(item.full_name.toLowerCase().replace(/^dr\.?\s*/, "")),
    );
    if (found) doctor = found;
    const reason = text.match(
      /(?:for (?:a |an |my )?|reason(?: is|:)?\s*|purpose(?: is|:)?\s*)(skin consultation|consultation|checkup|follow.up|acne(?: treatment)?|rash|eczema|pigmentation|hair loss|facial|treatment|[a-z]+ (?:consultation|treatment|checkup))/i,
    );
    const symptom = text.match(
      /\b(consultation|checkup|acne|rash|eczema|pigmentation|hair loss|treatment)\b|मुंहासे|मुंहासों|मुखासों|मुहासे|मुहासों|मुरुम|त्वचा तपासणी|त्वचा की जाँच/i,
    )?.[0] ?? null;
    if (reason) notes = reason[1] ?? null;
    else if (symptom) notes = symptom;
    else if (
      /reason for your visit|आने का कारण|भेटीचे कारण/i.test(previousQuestion) &&
      text &&
      !/^yes|^no|^confirm/i.test(text)
    )
      notes = text;
  }
  return { seekingBooking, date, slot, doctor, notes };
}
