import { z } from "zod";
import { startRun } from "@lovable.dev/workflows-sdk";
import { whatsappDelivery } from "./workflows/whatsapp-delivery";

const messageSchema = z.object({ id: z.string(), from: z.string(), type: z.string().optional(), text: z.object({ body: z.string() }).optional(), button: z.object({ text: z.string() }).optional(), interactive: z.object({ button_reply: z.object({ title: z.string() }).optional(), list_reply: z.object({ title: z.string() }).optional() }).optional() }).passthrough();
const valueSchema = z.object({ messages: z.array(messageSchema).max(50).optional(), statuses: z.array(z.object({ id: z.string(), status: z.string(), timestamp: z.string().optional(), errors: z.array(z.unknown()).optional() })).max(100).optional() }).passthrough();
export async function startWhatsAppDelivery(deliveryId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("whatsapp_webhook_events").select("id,processed_at,run_id").eq("delivery_id",deliveryId).single();
  if (error) throw new Error(error.message);
  if (data.processed_at || data.run_id) return;
  const run = await startRun(whatsappDelivery, { deliveryId }, { idempotencyKey: `wa:${data.id}`, signal: AbortSignal.timeout(2500) });
  const { error: writeError } = await supabaseAdmin.from("whatsapp_webhook_events").update({ run_id: run.runId, error: null }).eq("id",data.id);
  if (writeError) throw new Error(writeError.message);
}
export async function readWhatsAppDelivery(input: unknown) {
  const { deliveryId } = z.object({ deliveryId: z.string().min(1) }).parse(input);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("whatsapp_webhook_events").select("event,payload,processed_at").eq("delivery_id",deliveryId).single();
  if (error) throw new Error(error.message);
  const shape = z.object({ entry: z.array(z.object({ changes: z.array(z.object({ value: z.unknown() })) })) }).safeParse(data.payload);
  const parsed = valueSchema.safeParse(shape.success ? shape.data.entry[0]?.changes[0]?.value : undefined);
  return { deliveryId, event: data.event, value: parsed.success ? parsed.data : {}, complete: Boolean(data.processed_at) };
}
export async function storeWhatsAppStatuses(delivery: Awaited<ReturnType<typeof readWhatsAppDelivery>>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  for (const status of delivery.value.statuses ?? []) {
    const { error } = await supabaseAdmin.from("whatsapp_status_events").upsert({ delivery_id: delivery.deliveryId, message_id: status.id, status: status.status, provider_timestamp: status.timestamp ?? null, errors: JSON.parse(JSON.stringify(status.errors ?? [])) },{ onConflict: "delivery_id,message_id,status", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    await reconcileWhatsAppStatus(status.id);
  }
  return true;
}
export async function reconcileWhatsAppStatus(messageId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("reconcile_whatsapp_status",{ target_message: messageId });
  if (error) throw new Error(error.message);
}
export async function prepareWhatsAppReply(message: z.infer<typeof messageSchema>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const body = message.text?.body ?? message.button?.text ?? message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title ?? `[${message.type ?? "unsupported"} message]`;
  const { error: inboundError } = await supabaseAdmin.from("whatsapp_messages").upsert({ provider_message_id: message.id, phone: message.from, direction: "inbound", status: "received", body },{ onConflict: "provider_message_id", ignoreDuplicates: true });
  if (inboundError) throw new Error(inboundError.message);
  const { data: session, error: sessionError } = await supabaseAdmin.from("whatsapp_sessions").select("manual_mode").eq("phone",message.from).maybeSingle();
  if (sessionError) throw new Error(sessionError.message);
  if (session?.manual_mode || !["text","button","interactive"].includes(message.type ?? "")) return { id: message.id, send: false };
  // A saved reservation is not proof of completion; ambiguous work is left for clinic review, never blindly repeated.
  const { data: previous, error: previousError } = await supabaseAdmin.from("whatsapp_reply_work").select("state").eq("inbound_id",message.id).maybeSingle();
  if (previousError) throw new Error(previousError.message);
  if (previous) return { id: message.id, send: previous.state === "ready" };
  if (!process.env["WHATSAPP_API_KEY"] || !process.env["LOVABLE_API_KEY"]) throw new Error("WhatsApp Business is not connected.");
  const { error: claimError } = await supabaseAdmin.from("whatsapp_reply_work").insert({ inbound_id: message.id, phone: message.from, state: "preparing" });
  if (claimError?.code === "23505") return { id: message.id, send: false };
  if (claimError) throw new Error(claimError.message);
  try {
    const { handleWhatsAppText } = await import("./whatsapp.server");
    const reply = await handleWhatsAppText(message.from,body);
    const { error } = await supabaseAdmin.from("whatsapp_reply_work").update({ body: reply, state: "ready", error: null }).eq("inbound_id",message.id);
    if (error) throw new Error(error.message);
    return { id: message.id, send: true };
  } catch (error) {
    const { error: writeError } = await supabaseAdmin.from("whatsapp_reply_work").update({ state: "unresolved", error: error instanceof Error ? error.message : "Reply preparation did not complete" }).eq("inbound_id",message.id);
    if (writeError) throw new Error(writeError.message);
    throw error;
  }
}
export async function sendPreparedWhatsAppReply(id: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: work, error } = await supabaseAdmin.from("whatsapp_reply_work").select("phone,body,state,provider_message_id").eq("inbound_id",id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!work || work.state === "accepted" || work.state === "failed" || work.state === "unresolved" || !work.body) return false;
  if (work.state === "sending") throw new Error("The send outcome needs clinic review; it will not be sent again automatically.");
  const { data: claim, error: claimError } = await supabaseAdmin.from("whatsapp_reply_work").update({ state: "sending" }).eq("inbound_id",id).eq("state","ready").select("inbound_id").maybeSingle();
  if (claimError) throw new Error(claimError.message);
  if (!claim) return false;
  let providerId: string | undefined;
  try {
    const { sendWhatsAppText } = await import("./whatsapp.server");
    providerId = await sendWhatsAppText(work.phone,work.body);
    if (!providerId) throw new Error("No provider message ID was returned; delivery is unknown.");
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Send outcome is unknown";
    const { error: writeError } = await supabaseAdmin.from("whatsapp_reply_work").update({ state: /WhatsApp send failed \[4\d\d\]/.test(detail) ? "failed" : "unresolved", error: detail }).eq("inbound_id",id);
    if (writeError) throw new Error(writeError.message);
    return false;
  }
  const { error: messageError } = await supabaseAdmin.from("whatsapp_messages").upsert({ provider_message_id: providerId, phone: work.phone, body: work.body, direction: "outbound", status: "accepted" },{ onConflict: "provider_message_id", ignoreDuplicates: true });
  if (messageError) throw new Error(messageError.message);
  const { error: finishError } = await supabaseAdmin.from("whatsapp_reply_work").update({ state: "accepted", provider_message_id: providerId, error: null }).eq("inbound_id",id);
  if (finishError) throw new Error(finishError.message);
  await reconcileWhatsAppStatus(providerId);
  return true;
}
export async function finishWhatsAppDelivery(deliveryId: string, failure: string | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("whatsapp_webhook_events").update({ processed_at: failure ? null : new Date().toISOString(), error: failure }).eq("delivery_id",deliveryId);
  if (error) throw new Error(error.message);
}
