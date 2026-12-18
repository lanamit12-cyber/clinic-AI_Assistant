import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function accountBookingDetails(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: profile, error }, { data: role, error: roleError }] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("full_name, email, patient_id, patients(phone)")
      .eq("id", userId)
      .single(),
    supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "patient")
      .maybeSingle(),
  ]);
  if (roleError || !role) throw new Error("Only patient accounts can book appointments.");
  if (error || !profile?.patient_id)
    throw new Error("No patient record is linked to this account.");
  const patient = profile.patients as { phone?: string | null } | null;
  return {
    patient_id: profile.patient_id,
    full_name: profile.full_name || profile.email,
    email: profile.email,
    phone: patient?.phone || undefined,
  };
}

export const getClinicDoctors = createServerFn({ method: "GET" }).handler(async () => {
  const { listDoctors } = await import("./booking.server");
  return listDoctors();
});

export const getSlotAvailability = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z.object({ date: z.string(), doctor_id: z.string().optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { slotAvailability } = await import("./booking.server");
    return slotAvailability(data.date, data.doctor_id);
  });

export const bookAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        date: z.string(),
        slot: z.string(),
        doctor_id: z.string().optional(),
        notes: z.string().optional(),
        voice_note: z
          .object({
            audio: z.string().min(1).max(11184812),
            mimeType: z.enum([
              "audio/webm",
              "audio/webm;codecs=opus",
              "audio/mp4",
              "audio/ogg",
              "audio/ogg;codecs=opus",
            ]),
          })
          .optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { bookSlot } = await import("./booking.server");
    const account = await accountBookingDetails(context.userId);
    const { voice_note, ...details } = data;
    if (!voice_note) return bookSlot({ ...details, ...account });
    const bytes = Uint8Array.from(atob(voice_note.audio), (character) => character.charCodeAt(0));
    if (!bytes.length || bytes.length > 8 * 1024 * 1024)
      throw new Error("Voice note is empty or too large.");
    const mimeType = voice_note.mimeType.split(";")[0] ?? "audio/webm";
    const extension = mimeType === "audio/mp4" ? "m4a" : mimeType === "audio/ogg" ? "ogg" : "webm";
    const path = `${context.userId}/${crypto.randomUUID()}.${extension}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const storage = supabaseAdmin.storage.from("appointment-voice-notes");
    const { error } = await storage.upload(path, bytes, { contentType: mimeType, upsert: false });
    if (error) throw new Error("Your voice note couldn't be saved. Please try confirming again.");
    try {
      return await bookSlot({ ...details, ...account, voice_note_path: path });
    } catch (error) {
      await storage.remove([path]);
      throw error;
    }
  });

export const assistantChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        language: z.enum(["en", "hi", "mr"]).optional(),
        deviceOnly: z.boolean().optional(),
        pendingBooking: z
          .object({ date: z.string(), slot: z.string(), doctor_id: z.string(), notes: z.string() })
          .optional(),
        messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { streamText, tool, stepCountIs } = await import("ai");
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { listDoctors, slotAvailability, bookSlot } = await import("./booking.server");
    const { todayISODate } = await import("./slots");
    const { clinicConfig } = await import("./clinic-config");
    const { createGatewayRunFetch } = await import("./ai-run-id.server");
    const account = await accountBookingDetails(context.userId);
    const { readClinicHours } = await import("./clinic-hours.server");
    const { hoursSummary } = await import("./clinic-hours");
    const sessions = await readClinicHours();

    const languageName =
      data.language === "hi"
        ? "Hindi (Devanagari script)"
        : data.language === "mr"
          ? "Marathi (Devanagari script)"
          : "English";
    const localReply = (english: string, hindi: string, marathi: string) =>
      data.language === "hi" ? hindi : data.language === "mr" ? marathi : english;

    const lastMessage = data.messages.at(-1)?.content.trim() ?? "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    async function record(reply: string) {
      if (data.deviceOnly) return;
      const { error } = await supabaseAdmin.from("patient_messages").insert([
        { patient_id: account.patient_id, sender: "patient", body: lastMessage },
        { patient_id: account.patient_id, sender: "siya", body: reply },
      ]);
      if (error) console.error("Could not save patient conversation", error);
    }
    const { bookingConversation, isBookingConfirmation } = await import("./booking-conversation");
    if (data.pendingBooking && isBookingConfirmation(lastMessage)) {
      try {
        const saved = await bookSlot({ ...data.pendingBooking, ...account });
        const intro =
          data.language === "hi"
            ? "आपकी अपॉइंटमेंट पक्की हो गई है"
            : data.language === "mr"
              ? "आपली अपॉइंटमेंट निश्चित झाली आहे"
              : "Your appointment is confirmed";
        const reply = `${intro}: ${saved.date}, ${saved.time}, ${saved.doctor}. Booking ID: ${saved.id}.`;
        await record(reply);
        return { reply, booked: true };
      } catch (error) {
        const reply =
          error instanceof Error ? error.message : "Booking failed. Please choose another slot.";
        await record(reply);
        return { reply, booked: false, pendingBooking: data.pendingBooking };
      }
    }
    // Booking details are extracted from the patient's own words before asking the AI.
    // This keeps the booking flow usable when conversational AI is unavailable.
    const doctors = await listDoctors();
    const { date, slot, doctor, notes, seekingBooking } = bookingConversation(
      data.messages,
      doctors,
    );
    if (seekingBooking) {
      const answer = !date
        ? localReply("What date would you like? Please say today, tomorrow, or YYYY-MM-DD.", "किस तारीख़ को आना चाहेंगे? आज, कल या YYYY-MM-DD में तारीख़ बताइए।", "तुम्हाला कोणत्या तारखेला यायचे आहे? आज, उद्या किंवा तारीख YYYY-MM-DD या स्वरूपात सांगा.")
        : !slot
          ? localReply("What time would you like? Please say a time such as 7:30 PM.", "किस समय आना चाहेंगे? जैसे शाम 7:30 बताइए।", "कोणत्या वेळी यायचे आहे? उदाहरणार्थ, संध्याकाळी ७:३० असे सांगा.")
          : !doctor
            ? `${localReply("Which doctor would you like?", "किस डॉक्टर से मिलना चाहेंगे?", "तुम्हाला कोणत्या डॉक्टरांना भेटायचे आहे?")} ${doctors.map((item) => item.full_name).join(", ")}.`
            : !notes
              ? localReply("What is the reason for your visit?", "आने का कारण क्या है?", "भेटीचे कारण काय आहे? उदाहरणार्थ, मुरुम किंवा त्वचा तपासणी.")
              : null;
      if (answer) {
        await record(answer);
        return { reply: answer, booked: false };
      }
      if (!date || !slot || !doctor || !notes)
        return { reply: localReply("Please provide your date, time, doctor and visit reason.", "तारीख़, समय, डॉक्टर और आने का कारण बताइए।", "तारीख, वेळ, डॉक्टर आणि भेटीचे कारण सांगा."), booked: false };
      const { slotAvailability } = await import("./booking.server");
      const { allSlots, formatSlot, slotToISO } = await import("./slots");
      if (
        !allSlots(sessions).includes(slot) ||
        new Date(slotToISO(date, slot)).getTime() <= Date.now()
      ) {
        const reply = `${localReply("That time is outside clinic hours or has passed. Clinic hours:", "यह समय क्लिनिक के समय से बाहर है या बीत चुका है। क्लिनिक का समय:", "ही वेळ क्लिनिकच्या वेळेबाहेर आहे किंवा निघून गेली आहे. क्लिनिकची वेळ:")} ${hoursSummary(sessions)}.`;
        await record(reply);
        return { reply, booked: false };
      }
      const available = await slotAvailability(date, doctor.id);
      if (!available.some((item) => item.slot === slot && item.available)) {
        const reply = `${localReply("That time is taken. Available times with", "यह समय उपलब्ध नहीं है। उपलब्ध समय, डॉक्टर", "ही वेळ उपलब्ध नाही. उपलब्ध वेळा, डॉक्टर")} ${doctor.full_name}: ${
          available
            .filter(
              (item) =>
                item.available && new Date(slotToISO(date, item.slot)).getTime() > Date.now(),
            )
            .slice(0, 8)
            .map((item) => item.label)
            .join(", ") || localReply("none on this date", "इस तारीख़ पर कोई समय उपलब्ध नहीं", "या तारखेला वेळ उपलब्ध नाही")
        }.`;
        await record(reply);
        return { reply, booked: false };
      }
      const reply = data.language === "mr"
        ? `कृपया तपासा: ${date} रोजी ${formatSlot(slot)} वाजता, ${doctor.full_name} यांच्याकडे, भेटीचे कारण ${notes}. अपॉइंटमेंट निश्चित करण्यासाठी हो म्हणा किंवा Confirm appointment दाबा.`
        : `${date}, ${formatSlot(slot)}, ${doctor.full_name}, ${notes}. ${localReply("Say yes or tap Confirm appointment to save it.", "सेव करने के लिए हाँ कहें या Confirm appointment दबाएँ।", "")}`;
      await record(reply);
      return { reply, booked: false, pendingBooking: { date, slot, doctor_id: doctor.id, notes } };
    }
    // Only open-ended conversation needs AI; explicit bookings and confirmation do not.
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) {
      return {
        reply: localReply("The booking assistant isn't available right now. Please use the form to book.", "अभी सहायक उपलब्ध नहीं है। अपॉइंटमेंट के लिए फ़ॉर्म भरें।", "सध्या सहाय्यक उपलब्ध नाही. अपॉइंटमेंटसाठी फॉर्म भरा."),
        booked: false,
      };
    }
    const gateway = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
      fetch: createGatewayRunFetch(),
    });
    let proposal: {
      date: string;
      slot: string;
      doctor_id: string;
      notes: string;
      doctor: string;
    } | null = null;
    let gatewayError: unknown;
    try {
      const result = streamText({
        model: gateway.responses("openai/gpt-6-astra"),
        providerOptions: {
          openai: {
            store: false,
            forceReasoning: true,
            reasoningEffort: "low",
            reasoningSummary: "auto",
            include: ["reasoning.encrypted_content"],
          },
        },
        system: [
          `You are ${clinicConfig.assistantName}, the friendly female booking assistant for ${clinicConfig.name}, a ${clinicConfig.kind}.`,
          `Introduce yourself as ${clinicConfig.assistantName} from ${clinicConfig.name} in your first reply only.`,
          `Always reply in ${languageName}, no matter which language the patient writes in.`,
          `Today's date is ${todayISODate()} (clinic timezone IST).`,
          `Clinic hours: ${hoursSummary(sessions)}. Appointments are 30 minutes.`,
          `Common reasons patients visit: ${clinicConfig.treatments.join(", ")}.`,
          `The signed-in patient is ${account.full_name}. Their verified account details must be used for every booking. Collect only their preferred date, time, doctor, and visit reason.`,
          "Use tools to find doctors and free slots. Once the patient gives a date, time, doctor and reason, call prepareBooking immediately. The app asks for confirmation and saves the appointment after the patient agrees. Do not claim a booking has been saved yourself.",
          "Your replies are read aloud, so keep them short, warm and spoken-friendly. No markdown, no bullet lists.",
          "Never invent availability — always check with the tools.",
        ].join(" "),
        messages: data.messages,
        stopWhen: stepCountIs(8),
        maxRetries: 0,
        onError: ({ error }) => {
          gatewayError = error;
        },

        tools: {
          listDoctors: tool({
            description: "List the clinic's doctors and their specialties.",
            inputSchema: z.object({}),
            execute: async () => listDoctors(),
          }),
          checkSlots: tool({
            description: "Check which 30-minute slots are free on a given date (yyyy-mm-dd).",
            inputSchema: z.object({ date: z.string(), doctor_id: z.string().optional() }),
            execute: async ({ date, doctor_id }) => slotAvailability(date, doctor_id),
          }),
          prepareBooking: tool({
            description:
              "Prepare a selected available slot and visit purpose for the patient's confirmation. This does not create an appointment.",
            inputSchema: z.object({
              date: z.string(),
              slot: z.string(),
              doctor_id: z.string(),
              notes: z.string(),
            }),
            execute: async (input) => {
              try {
                const doctors = await listDoctors();
                const doctor = doctors.find((item) => item.id === input.doctor_id);
                if (!doctor) return { error: "Please choose a listed doctor." };
                if (new Date(`${input.date}T${input.slot}:00+05:30`).getTime() <= Date.now())
                  return { error: "Please choose a future time." };
                const slots = await slotAvailability(input.date, input.doctor_id);
                if (!slots.find((item) => item.slot === input.slot && item.available))
                  return { error: "That slot is not available." };
                proposal = { ...input, doctor: doctor.full_name };
                return {
                  ready: true,
                  date: input.date,
                  time: input.slot,
                  doctor: doctor.full_name,
                };
              } catch (error) {
                return {
                  error: error instanceof Error ? error.message : "Could not check the slot.",
                };
              }
            },
          }),
        },
      });

      const reply = await result.text;
      if (gatewayError) throw gatewayError;
      if (proposal) {
        const prepared = proposal as {
          date: string;
          slot: string;
          doctor_id: string;
          notes: string;
          doctor: string;
        };
        const { formatSlot } = await import("./slots");
        const prompt =
          data.language === "hi"
            ? "पुष्टि के लिए हाँ कहें"
            : data.language === "mr"
              ? "पुष्टीसाठी हो म्हणा"
              : "Say yes to confirm";
        const confirmationReply = `${prepared.date}, ${formatSlot(prepared.slot)}, ${prepared.doctor}. ${prompt}.`;
        await record(confirmationReply);
        return {
          reply: confirmationReply,
          booked: false,
          pendingBooking: {
            date: prepared.date,
            slot: prepared.slot,
            doctor_id: prepared.doctor_id,
            notes: prepared.notes,
          },
        };
      }
      const answer = reply || localReply("Sorry, could you say that again?", "कृपया फिर से बताइए।", "कृपया पुन्हा सांगा.");
      await record(answer);
      return { reply: answer, booked: false };
    } catch (error) {
      const failure = gatewayError ?? error;
      const status =
        typeof failure === "object" && failure !== null && "statusCode" in failure
          ? failure.statusCode
          : undefined;
      const message =
        typeof failure === "object" &&
        failure !== null &&
        "responseBody" in failure &&
        typeof failure.responseBody === "string"
          ? (() => {
              try {
                const parsed = JSON.parse(failure.responseBody);
                return typeof parsed.message === "string" ? parsed.message : undefined;
              } catch {
                return undefined;
              }
            })()
          : undefined;
      if (status === 402)
        return {
          reply: localReply("Siya is temporarily unavailable because AI credits have run out. Please use the appointment form to book now.", "क्रेडिट समाप्त होने के कारण सिया अभी उपलब्ध नहीं है। अपॉइंटमेंट फ़ॉर्म से बुक करें।", "क्रेडिट संपल्यामुळे सिया सध्या उपलब्ध नाही. अपॉइंटमेंट फॉर्ममधून बुक करा."),
          booked: false,
        };
      if (status === 403)
        return {
          reply: localReply("Siya is currently unavailable. Please use the appointment form to book now.", "सिया अभी उपलब्ध नहीं है। अपॉइंटमेंट फ़ॉर्म से बुक करें।", "सिया सध्या उपलब्ध नाही. अपॉइंटमेंट फॉर्ममधून बुक करा."),
          booked: false,
        };
      console.error("assistantChat failed", failure, message);
      return {
        reply: localReply("Siya couldn't complete this request. Please use the appointment form to book now.", "सिया यह अनुरोध पूरा नहीं कर सकी। अपॉइंटमेंट फ़ॉर्म से बुक करें।", "सिया ही विनंती पूर्ण करू शकली नाही. अपॉइंटमेंट फॉर्ममधून बुक करा."),
        booked: false,
      };
    }
  });

/** Patient speech is the only source of booking facts; the app owns the saved receipt. */
export const processLiveBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    language: z.enum(["en", "hi", "mr"]),
    lines: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(3000) })).max(100),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { listDoctors, bookSlot, slotAvailability } = await import("./booking.server");
    const { liveBookingIntent } = await import("./live-booking");
    const { allSlots, slotToISO, formatSlot } = await import("./slots");
    const { readClinicHours } = await import("./clinic-hours.server");
    const account = await accountBookingDetails(context.userId);
    const doctors = await listDoctors();
    const { draft, confirming } = liveBookingIntent(data.lines, doctors);
    const { date, slot, doctor, notes } = draft;
    if (!date || !slot || !doctor || !notes) return { reply: "", booked: false, saved: null };
    const sessions = await readClinicHours();
    if (!allSlots(sessions).includes(slot) || new Date(slotToISO(date, slot)).getTime() <= Date.now())
      return { reply: data.language === "mr" ? "कृपया क्लिनिकच्या वेळेतली पुढील वेळ निवडा." : data.language === "hi" ? "कृपया क्लिनिक के समय में आने वाला समय चुनें।" : "Please choose a future time during clinic hours.", booked: false, saved: null };
    if (!confirming) {
      const available = await slotAvailability(date, doctor.id);
      if (!available.some((item) => item.slot === slot && item.available))
        return { reply: data.language === "mr" ? "ही वेळ उपलब्ध नाही. कृपया दुसरी वेळ सांगा." : data.language === "hi" ? "यह समय उपलब्ध नहीं है। कृपया दूसरा समय बताइए।" : "That time is taken. Please choose another time.", booked: false, saved: null };
      const details = `${date}, ${formatSlot(slot)}, ${doctor.full_name}, ${notes}.`;
      return { reply: `${details} ${data.language === "mr" ? "अपॉइंटमेंट निश्चित करण्यासाठी हो म्हणा." : data.language === "hi" ? "अपॉइंटमेंट पक्की करने के लिए हाँ कहें।" : "Say confirm to book your appointment."}`, booked: false, saved: null };
    }
    const saved = await bookSlot({ ...account, date, slot, doctor_id: doctor.id, notes });
    const intro = data.language === "mr" ? "आपली अपॉइंटमेंट निश्चित झाली आहे" : data.language === "hi" ? "आपकी अपॉइंटमेंट पक्की हो गई है" : "Your appointment is confirmed";
    return { reply: `${intro}: ${saved.date}, ${saved.time}, ${saved.doctor}. Booking ID: ${saved.id}.`, booked: true, saved };
  });
