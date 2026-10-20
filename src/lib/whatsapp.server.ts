import { clinicConfig } from "./clinic-config";
import { bookSlot, listDoctors, slotAvailability } from "./booking.server";
import { formatSlot, todayISODate } from "./slots";
import { readClinicHours } from "./clinic-hours.server";
import { hoursSummary } from "./clinic-hours";

type Language = "en" | "hi" | "mr";
type SessionState =
  | "idle"
  | "awaiting_name"
  | "awaiting_date"
  | "awaiting_doctor"
  | "awaiting_slot"
  | "awaiting_reason";

type BookingData = {
  full_name?: string;
  date?: string;
  doctor_id?: string;
  doctor_name?: string;
  slot?: string;
  reason?: string;
};

type Session = {
  phone: string;
  state: SessionState;
  language: Language;
  booking_data: BookingData;
};

const messages = {
  en: {
    welcome: `Hello! I’m Siya from ${clinicConfig.name}. I can answer clinic questions or book an appointment.\n\nReply BOOK to begin. For Hindi reply HINDI. मराठीसाठी MARATHI लिहा.`,
    name: "What is the patient’s full name?",
    date: "Which date would you like? Reply TODAY, TOMORROW, or YYYY-MM-DD.",
    doctor: "Choose a doctor by replying with the number:",
    slot: "Choose an available time by replying with the number:",
    reason: "What is the reason for your visit?",
    invalidDate: "Please send TODAY, TOMORROW, or a date as YYYY-MM-DD.",
    invalidChoice: "Please reply with one of the listed numbers.",
    noSlots: "There are no free appointments on that date. Please send another date.",
    noDoctors: "No doctors are available right now. Please try again later.",
    bookingFailed:
      "I could not complete that booking because the selected time is no longer available. Reply BOOK to try another time.",
    cancelled: "Booking cancelled. Reply BOOK whenever you want to start again.",
    help: "Reply BOOK to make an appointment, HOURS for clinic hours, TREATMENTS for services, or CANCEL to stop booking.",
  },
  hi: {
    welcome: `नमस्ते! मैं ${clinicConfig.name} की सिया हूँ। मैं जानकारी दे सकती हूँ और अपॉइंटमेंट बुक कर सकती हूँ। शुरू करने के लिए BOOK लिखें।`,
    name: "मरीज़ का पूरा नाम क्या है?",
    date: "किस तारीख़ का अपॉइंटमेंट चाहिए? TODAY, TOMORROW या YYYY-MM-DD लिखें।",
    doctor: "नंबर लिखकर डॉक्टर चुनें:",
    slot: "नंबर लिखकर उपलब्ध समय चुनें:",
    reason: "आने का कारण क्या है?",
    invalidDate: "कृपया TODAY, TOMORROW या YYYY-MM-DD में तारीख़ भेजें।",
    invalidChoice: "कृपया सूची में से कोई नंबर लिखें।",
    noSlots: "उस तारीख़ पर समय उपलब्ध नहीं है। कृपया दूसरी तारीख़ भेजें।",
    noDoctors: "अभी कोई डॉक्टर उपलब्ध नहीं है। कृपया थोड़ी देर बाद फिर कोशिश करें।",
    bookingFailed:
      "चुना हुआ समय अब उपलब्ध नहीं है, इसलिए बुकिंग पूरी नहीं हुई। नया समय चुनने के लिए BOOK लिखें।",
    cancelled: "बुकिंग रद्द कर दी गई। दोबारा शुरू करने के लिए BOOK लिखें।",
    help: "अपॉइंटमेंट के लिए BOOK, समय के लिए HOURS, सेवाओं के लिए TREATMENTS या रोकने के लिए CANCEL लिखें।",
  },
  mr: {
    welcome: `नमस्कार! मी ${clinicConfig.name}ची सिया आहे. मी माहिती देऊ शकते आणि अपॉइंटमेंट बुक करू शकते. सुरू करण्यासाठी BOOK लिहा.`,
    name: "रुग्णाचे पूर्ण नाव काय आहे?",
    date: "कोणत्या तारखेला अपॉइंटमेंट हवी? TODAY, TOMORROW किंवा YYYY-MM-DD लिहा.",
    doctor: "क्रमांक लिहून डॉक्टर निवडा:",
    slot: "क्रमांक लिहून उपलब्ध वेळ निवडा:",
    reason: "भेटीचे कारण काय आहे?",
    invalidDate: "कृपया TODAY, TOMORROW किंवा YYYY-MM-DD मध्ये तारीख पाठवा.",
    invalidChoice: "कृपया यादीतील क्रमांक लिहा.",
    noSlots: "त्या तारखेला वेळ उपलब्ध नाही. कृपया दुसरी तारीख पाठवा.",
    noDoctors: "सध्या कोणतेही डॉक्टर उपलब्ध नाहीत. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.",
    bookingFailed:
      "निवडलेली वेळ आता उपलब्ध नसल्यामुळे बुकिंग पूर्ण झाली नाही. दुसरी वेळ निवडण्यासाठी BOOK लिहा.",
    cancelled: "बुकिंग रद्द केली. पुन्हा सुरू करण्यासाठी BOOK लिहा.",
    help: "अपॉइंटमेंटसाठी BOOK, वेळेसाठी HOURS, सेवांसाठी TREATMENTS किंवा थांबण्यासाठी CANCEL लिहा.",
  },
} as const;

function detectLanguage(text: string, fallback: Language): Language {
  const command = text.trim().toLowerCase();
  if (/^(english|eng|en)$/.test(command)) return "en";
  if (/^(hindi|हिंदी|हिन्दी|hi)$/.test(command)) return "hi";
  if (/^(marathi|मराठी|mr)$/.test(command)) return "mr";
  if (!/[\u0900-\u097F]/.test(text)) return fallback;
  return /आहे|काय|मला|हवी|करा|नमस्कार|भेट|उद्या|वेळ|साठी|पाहिजे/.test(text) ? "mr" : "hi";
}

function isLanguageCommand(text: string) {
  return /^(english|eng|en|hindi|हिंदी|हिन्दी|hi|marathi|मराठी|mr)$/i.test(text.trim());
}

function isBookCommand(text: string) {
  return /^(book|booking|appointment|अपॉइंटमेंट|अपॉइंटमेंट बुक|बुक|नियुक्ति|अपॉइंटमेंट हवी|भेट बुक)$/i.test(
    text.trim(),
  );
}

function dateFromText(text: string): string | null {
  const normalized = text.trim().toLowerCase();
  const today = todayISODate();
  if (normalized === "today" || normalized === "आज") return today;
  if (normalized === "tomorrow" || normalized === "कल" || normalized === "उद्या") {
    const date = new Date(`${today}T00:00:00+05:30`);
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  }
  const iso = normalized.match(/^\d{4}-\d{2}-\d{2}$/)?.[0];
  if (iso && !Number.isNaN(Date.parse(`${iso}T00:00:00+05:30`)) && iso >= today) return iso;
  return null;
}

function chosenIndex(text: string, count: number): number | null {
  const value = Number.parseInt(text.trim(), 10);
  return Number.isInteger(value) && value >= 1 && value <= count ? value - 1 : null;
}

async function saveSession(session: Session) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("whatsapp_sessions")
    .upsert(session, { onConflict: "phone" });
  if (error) throw new Error(error.message);
}

async function getSession(phone: string): Promise<Session> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("whatsapp_sessions")
    .select("phone, state, language, booking_data")
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Session | null) ?? { phone, state: "idle", language: "en", booking_data: {} };
}

async function clinicAnswer(text: string, language: Language): Promise<string | null> {
  const value = text.toLowerCase();
  if (/hours|time|timing|समय|वेळ/.test(value)) {
    return `${language === "mr" ? "क्लिनिकची वेळ" : language === "hi" ? "क्लिनिक का समय" : "Clinic hours"}: ${hoursSummary(await readClinicHours())}.`;
  }
  if (/treatment|service|skin|acne|hair|सेवा|उपचार/.test(value)) {
    return `${language === "en" ? "GlowCare services include" : language === "hi" ? "GlowCare की सेवाएँ" : "GlowCare सेवा"}: ${clinicConfig.treatments.join(", ")}.`;
  }
  if (/duration|long|minutes|कितनी देर|कालावधी|किती वेळ/.test(value)) {
    return language === "mr"
      ? "प्रत्येक अपॉइंटमेंटसाठी 30 मिनिटांचा वेळ राखीव आहे."
      : language === "hi"
        ? "हर अपॉइंटमेंट के लिए 30 मिनट का समय रखा जाता है।"
        : "Each appointment is reserved for 30 minutes.";
  }
  if (/price|cost|fee|charge|कीमत|फीस|दर|शुल्क/.test(value)) {
    return language === "mr"
      ? "उपचाराचा खर्च तपासणीनंतर ठरतो. अचूक माहितीसाठी क्लिनिक टीमशी या चॅटवर संपर्क साधा."
      : language === "hi"
        ? "इलाज की कीमत जाँच के बाद तय होती है। सही जानकारी के लिए इसी चैट पर क्लिनिक टीम से पूछें।"
        : "Treatment fees depend on the consultation. Ask the clinic team in this chat for an exact estimate.";
  }
  if (/reschedule|change.*appointment|बदल|पुनर्निर्धारित|वेळ बदल/.test(value)) {
    return language === "mr"
      ? "अपॉइंटमेंट बदलण्यासाठी सध्याची अपॉइंटमेंट रद्द करून नवीन वेळ बुक करा किंवा क्लिनिक टीमची मदत घ्या."
      : language === "hi"
        ? "समय बदलने के लिए मौजूदा अपॉइंटमेंट रद्द करके नया समय बुक करें या क्लिनिक टीम से मदद लें।"
        : "To change a visit, cancel the current appointment in the patient portal and book a new time, or ask the clinic team for help.";
  }
  if (/portal|login|sign in|account|पोर्टल|लॉगिन|खाते/.test(value)) {
    return language === "mr"
      ? "तुमच्या अपॉइंटमेंट पाहण्यासाठी clinic-buddy-aide.lovable.app/patient-app उघडा."
      : language === "hi"
        ? "अपने अपॉइंटमेंट देखने के लिए clinic-buddy-aide.lovable.app/patient-app खोलें।"
        : "Open clinic-buddy-aide.lovable.app/patient-app to sign in and manage your appointments.";
  }
  return null;
}

export async function handleWhatsAppText(phone: string, incomingText: string): Promise<string> {
  const session = await getSession(phone);
  session.language = detectLanguage(incomingText, session.language);
  const copy = messages[session.language];
  const command = incomingText.trim().toLowerCase();

  if (/^(cancel|stop|रद्द|थांबा)$/.test(command)) {
    await saveSession({ ...session, state: "idle", booking_data: {} });
    return copy.cancelled;
  }

  if (isLanguageCommand(incomingText)) {
    await saveSession({ ...session, language: session.language });
    if (session.state === "idle") return copy.welcome;
    if (session.state === "awaiting_name") return copy.name;
    if (session.state === "awaiting_date") return copy.date;
    if (session.state === "awaiting_doctor")
      return `${copy.doctor}\n${(await listDoctors()).map((doctor, index) => `${index + 1}. ${doctor.full_name} — ${doctor.specialty}`).join("\n")}`;
    if (
      session.state === "awaiting_slot" &&
      session.booking_data.date &&
      session.booking_data.doctor_id
    ) {
      const slots = (
        await slotAvailability(session.booking_data.date, session.booking_data.doctor_id)
      ).filter((slot) => slot.available);
      return `${copy.slot}\n${slots.map((slot, index) => `${index + 1}. ${slot.label}`).join("\n")}`;
    }
    return copy.reason;
  }

  if (session.state === "idle") {
    const answer = await clinicAnswer(incomingText, session.language);
    if (answer) return `${answer}\n\n${copy.help}`;
    if (!isBookCommand(incomingText)) return copy.welcome;
    await saveSession({ ...session, state: "awaiting_name", booking_data: {} });
    return copy.name;
  }

  if (session.state === "awaiting_name") {
    const fullName = incomingText.trim().slice(0, 120);
    if (fullName.length < 2) return copy.name;
    await saveSession({
      ...session,
      state: "awaiting_date",
      booking_data: { full_name: fullName },
    });
    return copy.date;
  }

  if (session.state === "awaiting_date") {
    const date = dateFromText(incomingText);
    if (!date) return copy.invalidDate;
    const doctors = await listDoctors();
    if (!doctors.length) return copy.noDoctors;
    await saveSession({
      ...session,
      state: "awaiting_doctor",
      booking_data: { ...session.booking_data, date },
    });
    return `${copy.doctor}\n${doctors.map((doctor, index) => `${index + 1}. ${doctor.full_name} — ${doctor.specialty}`).join("\n")}`;
  }

  if (session.state === "awaiting_doctor") {
    const doctors = await listDoctors();
    const index = chosenIndex(incomingText, doctors.length);
    if (index === null) return copy.invalidChoice;
    const doctor = doctors[index];
    if (!doctor || !session.booking_data.date) return copy.date;
    const slots = (await slotAvailability(session.booking_data.date, doctor.id)).filter(
      (slot) => slot.available,
    );
    if (!slots.length) {
      const resetBooking: BookingData = {};
      if (session.booking_data.full_name) resetBooking.full_name = session.booking_data.full_name;
      await saveSession({ ...session, state: "awaiting_date", booking_data: resetBooking });
      return `${copy.noSlots}\n${copy.date}`;
    }
    await saveSession({
      ...session,
      state: "awaiting_slot",
      booking_data: {
        ...session.booking_data,
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
      },
    });
    return `${copy.slot}\n${slots.map((slot, slotIndex) => `${slotIndex + 1}. ${slot.label}`).join("\n")}`;
  }

  if (session.state === "awaiting_slot") {
    const { date, doctor_id } = session.booking_data;
    if (!date || !doctor_id) return copy.date;
    const slots = (await slotAvailability(date, doctor_id)).filter((slot) => slot.available);
    const index = chosenIndex(incomingText, slots.length);
    if (index === null) return copy.invalidChoice;
    const selected = slots[index];
    if (!selected) return copy.invalidChoice;
    await saveSession({
      ...session,
      state: "awaiting_reason",
      booking_data: { ...session.booking_data, slot: selected.slot },
    });
    return copy.reason;
  }

  const booking = session.booking_data;
  if (!booking.full_name || !booking.date || !booking.doctor_id || !booking.slot) {
    await saveSession({ ...session, state: "idle", booking_data: {} });
    return copy.help;
  }

  const reason = incomingText.trim().slice(0, 500);
  if (reason.length < 2) return copy.reason;

  let result: Awaited<ReturnType<typeof bookSlot>>;
  try {
    result = await bookSlot({
      full_name: booking.full_name,
      phone: phone.startsWith("+") ? phone : `+${phone}`,
      date: booking.date,
      doctor_id: booking.doctor_id,
      slot: booking.slot,
      notes: reason,
    });
  } catch (error) {
    await saveSession({ ...session, state: "idle", booking_data: {} });
    if (error instanceof Error && /already booked|outside clinic hours/i.test(error.message))
      return copy.bookingFailed;
    throw error;
  }
  await saveSession({ ...session, state: "idle", booking_data: {} });
  return session.language === "mr"
    ? `✅ अपॉइंटमेंट निश्चित झाली\n\nतारीख: ${result.date}\nवेळ: ${result.time}\nडॉक्टर: ${result.doctor}\nकारण: ${reason}\nबुकिंग क्रमांक: ${result.id.slice(0, 8).toUpperCase()}\n\nGlowCare मध्ये भेटू!`
    : session.language === "hi"
      ? `✅ अपॉइंटमेंट पक्की हो गई\n\nतारीख़: ${result.date}\nसमय: ${result.time}\nडॉक्टर: ${result.doctor}\nकारण: ${reason}\nबुकिंग नंबर: ${result.id.slice(0, 8).toUpperCase()}\n\nGlowCare में मिलते हैं!`
      : `✅ Appointment confirmed\n\nDate: ${result.date}\nTime: ${result.time}\nDoctor: ${result.doctor}\nPurpose: ${reason}\nBooking ID: ${result.id.slice(0, 8).toUpperCase()}\n\nSee you at GlowCare!`;
}

export async function sendWhatsAppText(phone: string, body: string) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["WHATSAPP_API_KEY"];
  if (!lovableKey || !connectionKey)
    throw new Error("WhatsApp Business is not connected to GlowCare.");

  const response = await fetch("https://connector-gateway.lovable.dev/whatsapp/messages", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone.replace(/^\+/, ""),
      type: "text",
      text: { body },
    }),
  });
  const responseBody = await response.text();
  if (!response.ok) throw new Error(`WhatsApp send failed [${response.status}]: ${responseBody}`);
  const parsed = JSON.parse(responseBody) as { messages?: Array<{ id?: string }> };
  return parsed.messages?.[0]?.id;
}
