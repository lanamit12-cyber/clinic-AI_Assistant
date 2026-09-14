import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function accountBookingDetails(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("full_name, email, patient_id, patients(phone)")
    .eq("id", userId)
    .single();
  if (error || !profile?.patient_id) throw new Error("No patient record is linked to this account.");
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
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { bookSlot } = await import("./booking.server");
    const account = await accountBookingDetails(context.userId);
    return bookSlot({ ...data, ...account });
  });

export const assistantChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        language: z.enum(["en", "hi", "mr"]).optional(),
        messages: z.array(
          z.object({ role: z.enum(["user", "assistant"]), content: z.string() }),
        ),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { generateText, tool, stepCountIs } = await import("ai");
    const { createOpenAICompatible } = await import("@ai-sdk/openai-compatible");
    const { listDoctors, slotAvailability, bookSlot } = await import("./booking.server");
    const { todayISODate } = await import("./slots");
    const { clinicConfig } = await import("./clinic-config");
    const account = await accountBookingDetails(context.userId);

    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) {
      return { reply: "The booking assistant isn't available right now. Please use the form to book." };
    }

    const gateway = createOpenAICompatible({
      name: "lovable",
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
    });

    const languageName =
      data.language === "hi" ? "Hindi (Devanagari script)"
      : data.language === "mr" ? "Marathi (Devanagari script)"
      : "English";

    try {
      const result = await generateText({
        model: gateway.chatModel("openai/gpt-6-astra"),
        system: [
          `You are ${clinicConfig.assistantName}, the friendly female booking assistant for ${clinicConfig.name}, a ${clinicConfig.kind}.`,
          `Introduce yourself as ${clinicConfig.assistantName} from ${clinicConfig.name} in your first reply only.`,
          `Always reply in ${languageName}, no matter which language the patient writes in.`,
          `Today's date is ${todayISODate()} (clinic timezone IST).`,
          "Clinic hours: 10:30 AM to 2:30 PM and 6:30 PM to 10:00 PM. Appointments are 30 minutes.",
          `Common reasons patients visit: ${clinicConfig.treatments.join(", ")}.`,
          `The signed-in patient is ${account.full_name}. Their verified account details must be used for every booking. Collect only their preferred date, time, doctor, and visit reason.`,
          "Use the tools to look up doctors and free slots, then book. Confirm the booked date, time and doctor.",
          "You MUST call the bookAppointment tool to actually save the booking — never say it is booked unless the tool returned successfully.",
          "Your replies are read aloud, so keep them short, warm and spoken-friendly. No markdown, no bullet lists.",
          "Never invent availability — always check with the tools.",
        ].join(" "),
        messages: data.messages,
        stopWhen: stepCountIs(50),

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
          bookAppointment: tool({
            description:
              "Book an appointment once the patient's name, phone, date (yyyy-mm-dd) and slot (HH:mm, 24h) are known.",
            inputSchema: z.object({
              full_name: z.string(),
              phone: z.string().optional(),
              email: z.string().optional(),
              date: z.string(),
              slot: z.string(),
              doctor_id: z.string().optional(),
              notes: z.string().optional(),
            }),
            execute: async (input) => {
              try {
                return await bookSlot({
                  ...input,
                  patient_id: account.patient_id,
                  full_name: account.full_name,
                  phone: account.phone,
                  email: account.email,
                });
              } catch (error) {
                return { error: error instanceof Error ? error.message : "Booking failed" };
              }
            },
          }),
        },
      });

      return { reply: result.text || "Sorry, could you say that again?" };
    } catch (error) {
      console.error("assistantChat failed", error);
      return { reply: "The assistant is having trouble right now. Please use the booking form instead." };
    }
  });
