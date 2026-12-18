import * as chrono from "chrono-node";

type Message = { role: "user" | "assistant"; content: string };
type Doctor = { id: string; full_name: string };

const spokenNumbers: Record<string, string> = {
  एक: "1", दो: "2", दोन: "2", तीन: "3", चार: "4", पाँच: "5", पांच: "5", पाच: "5",
  छह: "6", "छः": "6", सहा: "6", सात: "7", आठ: "8", नौ: "9", नऊ: "9", दस: "10",
  दहा: "10", ग्यारह: "11", अकरा: "11", बारह: "12", बारा: "12", सा: "7",
};
const spokenNumber = "(एक|दो|दोन|तीन|चार|पाँच|पांच|पाच|छह|छः|सहा|सात|आठ|नौ|नऊ|दस|दहा|ग्यारह|अकरा|बारह|बारा|सा)";
const spokenMinutes: Record<string, string> = {
  पाच: "5", पाँच: "5", दहा: "10", दस: "10", पंधरा: "15", पंदरा: "15",
  वीस: "20", तीस: "30", पंचावन्न: "55", पंचेचाळीस: "45", पैंताळीस: "45",
};
const spokenMinute = "(पाच|पाँच|दहा|दस|पंधरा|पंदरा|वीस|तीस|पंचावन्न|पंचेचाळीस|पैंताळीस)";

function numberValue(value: string) {
  return Number(spokenNumbers[value] ?? spokenMinutes[value] ?? value);
}

function timeValue(hour: string, minute: number) {
  return `${String(numberValue(hour)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function isBookingConfirmation(text: string) {
  return /^(?:yes|yeah|yep|confirm(?:ed)?|book it|go ahead|okay|ok|sure|हाँ|हां|जी|पक्का|कर दो|हो|होय|नक्की|ठीक आहे|बरं)(?:\s*[,!]?\s*(?:please|book|confirm|it|appointment|कर दो|करा|करें|कीजिए|बुक|कन्फर्म|कंफर्म|अपॉइंटमेंट|अपॉइंटमेंटची|पुष्टि|पुष्टी|निश्चित|पक्की|पक्के|नक्की))*[.!।?\s]*$/i.test(
    text.trim(),
  );
}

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
      .replace(/वलाबुन्या|उद्या|कल/g, " tomorrow ")
      .replace(/परवा/g, " day after tomorrow ")
      .replace(/आज/g, " today ")
      .replace(/स[ंन][\p{Script=Devanagari}]*\s*(?:काळी|कारी|काली)/gu, " संध्याकाळी ")
      .replace(new RegExp(`(?:पावणे|पौणे|पाव)\\s*${spokenNumber}`, "g"), (_match, number: string) => timeValue(String((numberValue(number) + 11) % 12), 45))
      .replace(/(?:पावणे|पौणे|पाव)\s*(\d{1,2})/g, (_match, number: string) => timeValue(String((numberValue(number) + 11) % 12), 45))
      .replace(new RegExp(`सव्वा\\s*${spokenNumber}`, "g"), (_match, number: string) => timeValue(number, 15))
      .replace(/सव्वा\s*(\d{1,2})/g, (_match, number: string) => timeValue(number, 15))
      .replace(new RegExp(`${spokenNumber}\\s*(?:वाजून|बजकर)\\s*${spokenMinute}\\s*(?:मिनिटे|मिनिटांनी|मिनटे)?`, "g"), (_match, hour: string, minute: string) => timeValue(hour, numberValue(minute)))
      .replace(/(\d{1,2})\s*(?:वाजून|बजकर)\s*(\d{1,2})\s*(?:मिनिटे|मिनिटांनी|मिनटे)/g, "$1:$2")
      .replace(/अडीच|अडिच/g, "2:30")
      .replace(new RegExp(`(?:साढ़े|साडे|सादे|साढे|सावे|सागे)\\s*${spokenNumber}`, "g"), (_match, number: string) => timeValue(number, 30))
      .replace(/(?:साढ़े|साडे|सादे|साढे|सावे|सागे)\s*(\d{1,2})/g, "$1:30")
      .replace(new RegExp(`${spokenNumber}\\s*(?:बजे|वाजता)`, "g"), (_match, number: string) => spokenNumbers[number] ?? number)
      .replace(/(\d{1,2})\s*(?:बजे|वाजता)/g, "$1")
      .replace(/(?:शाम|संध्याकाळी|रात्री|रात)\s*(\d{1,2}(?::\d{2})?)/g, "$1 PM ")
      .replace(/(?:सुबह|सकाळी)\s*(\d{1,2}(?::\d{2})?)/g, "$1 AM ")
      .replace(/(\d{1,2}(?::\d{2})?)\s*(?:शाम|संध्याकाळी|रात्री|रात)/g, "$1 PM ")
      .replace(/(\d{1,2}(?::\d{2})?)\s*(?:सुबह|सकाळी)/g, "$1 AM ")
      .replace(/दामले|डामले|दमलेल्या|दमले|दमरेल|रमले|गमले/g, "Damle")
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
    const heardSymptom = text.match(
      /\b(consultation|checkup|acne|rash|eczema|pigmentation|hair loss|treatment)\b|मुंहासे|मुंहासों|मुखासों|मुहासे|मुहासों|मुरुम|बुरुम|पुतुम|पुरळ|खाज|केस गळती|केश गळती|सोरायसिस|एक्झिमा|काळे डाग|त्वचा तपासणी|त्वचा की जाँच/i,
    )?.[0] ?? null;
    const symptom = heardSymptom && /बुरुम|पुतुम/.test(heardSymptom) ? "मुरुम" : heardSymptom;
    const answeringReason =
      /reason for your visit|आने का कारण|भेटीचे कारण/i.test(previousQuestion) &&
      text &&
      !candidate &&
      !explicitDate &&
      !found &&
      !isBookingConfirmation(text);
    if (reason) notes = reason[1] ?? null;
    else if (answeringReason) notes = text;
    else if (symptom) notes = symptom;
    // Transcribers can garble the word "भेट" while preserving the actual details.
    if ([date, slot, doctor, notes].filter(Boolean).length >= 2) seekingBooking = true;
  }
  return { seekingBooking, date, slot, doctor, notes };
}
