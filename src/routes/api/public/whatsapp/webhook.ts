import { createFileRoute } from "@tanstack/react-router";
import { WebhookError, verifyWebhookRequest } from "@lovable.dev/webhooks-js";
import type { Json } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const secret = process.env["WHATSAPP_API_KEY"];
    if (!secret) return Response.json({ error: "WhatsApp is not connected" }, { status: 503 });
    let payload: Json;
    try {
      const verified = await verifyWebhookRequest({ req: request, secret, maxBodyBytes: 4 * 1024 * 1024 });
      payload = verified.payload as Json;
    } catch (error) {
      if (error instanceof WebhookError) return new Response("Unauthorized", { status: 401 });
      throw error;
    }
    const deliveryId = request.headers.get("X-Lovable-Delivery")?.trim();
    const event = request.headers.get("X-Lovable-Event")?.trim();
    if (!deliveryId || !event) return Response.json({ error: "Missing delivery headers" }, { status: 400 });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("whatsapp_webhook_events").upsert({ delivery_id: deliveryId, event, payload: payload ?? { rawPayload: null } },{ onConflict: "delivery_id", ignoreDuplicates: true });
    if (error) return Response.json({ error: "Could not save delivery" },{ status: 503 });
    // Acknowledge durable receipt, not a generated answer or recipient delivery.
    try {
      const { startWhatsAppDelivery } = await import("@/lib/whatsapp-processing.server");
      await startWhatsAppDelivery(deliveryId);
    } catch (error) {
      console.error("WhatsApp processing start failed", error instanceof Error ? error.message : "Unknown failure");
      await supabaseAdmin.from("whatsapp_webhook_events").update({ error: "Processing did not start. Use Recover pending messages in the clinic inbox." }).eq("delivery_id",deliveryId);
    }
    return Response.json({ ok: true, received: true });
  } } },
});
