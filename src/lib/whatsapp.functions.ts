import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type InboxRole = "admin" | "staff" | "receptionist";

async function requireInboxAccess(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw new Error(error.message);
  const roles = (data ?? []).map((row) => row.role as InboxRole | "doctor" | "patient");
  if (!roles.some((role) => role === "admin" || role === "staff" || role === "receptionist")) {
    throw new Error("You do not have access to patient messages.");
  }
}

function digits(value: string | null) {
  return (value ?? "").replace(/\D/g, "");
}

function maskedPhone(phone: string) {
  const value = digits(phone);
  return value.length > 4 ? `••••••${value.slice(-4)}` : value;
}

export const getWhatsAppInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: messages, error: messagesError }, { data: sessions, error: sessionsError }, { data: patients, error: patientsError }] = await Promise.all([
      supabaseAdmin
        .from("whatsapp_messages")
        .select("id, provider_message_id, phone, direction, status, body, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      supabaseAdmin.from("whatsapp_sessions").select("phone, state, language, manual_mode"),
      supabaseAdmin.from("patients").select("id, full_name, phone").not("phone", "is", null),
    ]);
    if (messagesError) throw new Error(messagesError.message);
    if (sessionsError) throw new Error(sessionsError.message);
    if (patientsError) throw new Error(patientsError.message);

    const patientByPhone = new Map((patients ?? []).map((patient) => [digits(patient.phone), patient]));
    const sessionByPhone = new Map((sessions ?? []).map((session) => [digits(session.phone), session]));
    const conversationMap = new Map<string, {
      phone: string;
      displayPhone: string;
      patientId: string | null;
      patientName: string | null;
      lastMessage: string;
      lastMessageAt: string;
      lastDirection: string;
      unreadCount: number;
      manualMode: boolean;
      language: string;
      state: string;
    }>();

    for (const message of messages ?? []) {
      const key = digits(message.phone);
      const existing = conversationMap.get(key);
      if (!existing) {
        const patient = patientByPhone.get(key);
        const session = sessionByPhone.get(key);
        conversationMap.set(key, {
          phone: message.phone,
          displayPhone: maskedPhone(message.phone),
          patientId: patient?.id ?? null,
          patientName: patient?.full_name ?? null,
          lastMessage: message.body ?? "Unsupported message",
          lastMessageAt: message.created_at,
          lastDirection: message.direction,
          unreadCount: message.direction === "inbound" && !message.read_at ? 1 : 0,
          manualMode: session?.manual_mode ?? false,
          language: session?.language ?? "en",
          state: session?.state ?? "idle",
        });
      } else if (message.direction === "inbound" && !message.read_at) {
        existing.unreadCount += 1;
      }
    }

    return Array.from(conversationMap.values()).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  });

export const getWhatsAppMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ phone: z.string().min(6).max(24) }).parse(data))
  .handler(async ({ data, context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: messages, error } = await supabaseAdmin
      .from("whatsapp_messages")
      .select("id, provider_message_id, phone, direction, status, body, read_at, created_at")
      .eq("phone", data.phone)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return messages ?? [];
  });

export const markWhatsAppConversationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ phone: z.string().min(6).max(24) }).parse(data))
  .handler(async ({ data, context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("whatsapp_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("phone", data.phone)
      .eq("direction", "inbound")
      .is("read_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setWhatsAppManualMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ phone: z.string().min(6).max(24), manualMode: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("whatsapp_sessions").upsert(
      { phone: data.phone, manual_mode: data.manualMode },
      { onConflict: "phone" },
    );
    if (error) throw new Error(error.message);
    return { ok: true, manualMode: data.manualMode };
  });

export const sendWhatsAppInboxReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ phone: z.string().min(6).max(24), body: z.string().trim().min(1).max(1600) }).parse(data))
  .handler(async ({ data, context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attempt, error: attemptError } = await supabaseAdmin.from("whatsapp_messages").insert({ provider_message_id: `attempt:${crypto.randomUUID()}`, phone: data.phone, direction: "outbound", status: "sending", body: data.body }).select("id").single();
    if (attemptError) throw new Error(attemptError.message);
    let providerMessageId: string;
    try {
      const { sendWhatsAppText } = await import("./whatsapp.server");
      const id = await sendWhatsAppText(data.phone,data.body);
      if (!id) throw new Error("No WhatsApp message ID was returned; delivery is unknown.");
      providerMessageId = id;
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Send outcome unknown";
      const { error: writeError } = await supabaseAdmin.from("whatsapp_messages").update({ status: /WhatsApp send failed \[4\d\d\]/.test(detail) ? "failed" : "unresolved", delivery_errors: [{ message: detail }] }).eq("id",attempt.id);
      if (writeError) throw new Error(writeError.message);
      throw error;
    }
    const { error: messageError } = await supabaseAdmin.from("whatsapp_messages").update({ provider_message_id: providerMessageId, status: "accepted" }).eq("id",attempt.id);
    if (messageError) throw new Error(messageError.message);
    const { reconcileWhatsAppStatus } = await import("./whatsapp-processing.server");
    await reconcileWhatsAppStatus(providerMessageId);
    const { error: sessionError } = await supabaseAdmin.from("whatsapp_sessions").upsert({ phone: data.phone, manual_mode: true },{ onConflict: "phone" });
    if (sessionError) throw new Error(sessionError.message);
    return { ok: true, providerMessageId };
  });
export const testWhatsAppKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ question: z.string().trim().min(1).max(1000), language: z.enum(["en", "hi", "mr"]) }).parse(data))
  .handler(async ({ data, context }) => {
    await requireInboxAccess(context.userId);
    const { answerClinicQuestion } = await import("./whatsapp-rag.server");
    return answerClinicQuestion(data.question, data.language);
  });

export const getWhatsAppAutomationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [pending, failed] = await Promise.all([
      supabaseAdmin.from("whatsapp_webhook_events").select("id",{ count: "exact", head: true }).is("processed_at",null),
      supabaseAdmin.from("whatsapp_reply_work").select("inbound_id",{ count: "exact", head: true }).in("state",["preparing","sending","failed","unresolved"]),
    ]);
    if (pending.error) throw new Error(pending.error.message);
    if (failed.error) throw new Error(failed.error.message);
    return { connected: Boolean(process.env["WHATSAPP_API_KEY"] && process.env["LOVABLE_API_KEY"]), pending: pending.count ?? 0, needsReview: failed.count ?? 0 };
  });
export const recoverWhatsAppMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireInboxAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("whatsapp_webhook_events").select("delivery_id").is("processed_at",null).is("run_id",null).order("received_at").limit(20);
    if (error) throw new Error(error.message);
    const { startWhatsAppDelivery } = await import("./whatsapp-processing.server");
    for (const row of data ?? []) await startWhatsAppDelivery(row.delivery_id);
    return { started: data?.length ?? 0 };
  });
