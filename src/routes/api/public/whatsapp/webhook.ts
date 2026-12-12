import { createFileRoute } from "@tanstack/react-router";
import { WebhookError, verifyWebhookRequest } from "@lovable.dev/webhooks-js";
import type { Json } from "@/integrations/supabase/types";

type WhatsAppPayload = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
        }>;
        statuses?: Array<{ id?: string; status?: string; recipient_id?: string; errors?: unknown[] }>;
      };
    }>;
  }>;
};

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_API_KEY"];
        if (!secret) return Response.json({ error: "WhatsApp is not connected" }, { status: 503 });

        let payload: WhatsAppPayload;
        try {
          const verified = await verifyWebhookRequest({ req: request, secret, maxBodyBytes: 4 * 1024 * 1024 });
          payload = verified.payload as WhatsAppPayload;
        } catch (error) {
          if (error instanceof WebhookError) return new Response("Unauthorized", { status: 401 });
          throw error;
        }

        const deliveryId = request.headers.get("X-Lovable-Delivery") ?? "";
        const event = request.headers.get("X-Lovable-Event") ?? "";
        if (!deliveryId || !event) return Response.json({ error: "Missing delivery headers" }, { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error: deliveryError } = await supabaseAdmin.from("whatsapp_webhook_events").insert({
          delivery_id: deliveryId,
          event,
          payload: payload as NonNullable<Json>,
        });
        if (deliveryError?.code === "23505") {
          const { data: existingDelivery, error: existingError } = await supabaseAdmin
            .from("whatsapp_webhook_events")
            .select("processed_at")
            .eq("delivery_id", deliveryId)
            .single();
          if (existingError) throw new Error(existingError.message);
          if (existingDelivery.processed_at) return Response.json({ ok: true, duplicate: true });
        }
        if (deliveryError && deliveryError.code !== "23505") throw new Error(deliveryError.message);

        try {
          const value = payload.entry?.[0]?.changes?.[0]?.value;
          for (const status of value?.statuses ?? []) {
            if (!status.id || !status.status) continue;
            const { error: statusError } = await supabaseAdmin
              .from("whatsapp_messages")
              .update({ status: status.status })
              .eq("provider_message_id", status.id);
            if (statusError) throw new Error(statusError.message);
          }

          if (event === "whatsapp.message") {
            const { handleWhatsAppText, sendWhatsAppText } = await import("@/lib/whatsapp.server");
            for (const message of value?.messages ?? []) {
              if (!message.id || !message.from) continue;
              const incomingBody = message.text?.body
                ?? message.button?.text
                ?? message.interactive?.button_reply?.title
                ?? message.interactive?.list_reply?.title
                ?? `[${message.type ?? "unsupported"} message]`;
              const { error: inboundError } = await supabaseAdmin.from("whatsapp_messages").insert({
                provider_message_id: message.id,
                phone: message.from,
                direction: "inbound",
                status: "received",
                body: incomingBody,
              });
              if (inboundError?.code === "23505") continue;
              if (inboundError) throw new Error(inboundError.message);

              if (message.type !== "text" && message.type !== "button" && message.type !== "interactive") continue;

              const { data: session, error: sessionError } = await supabaseAdmin
                .from("whatsapp_sessions")
                .select("manual_mode")
                .eq("phone", message.from)
                .maybeSingle();
              if (sessionError) throw new Error(sessionError.message);
              if (session?.manual_mode) continue;

              const reply = await handleWhatsAppText(message.from, incomingBody);
              const outboundId = await sendWhatsAppText(message.from, reply);
              if (!outboundId) throw new Error("WhatsApp accepted the reply without returning a message ID.");
              const { error: outboundError } = await supabaseAdmin.from("whatsapp_messages").insert({
                provider_message_id: outboundId,
                phone: message.from,
                direction: "outbound",
                status: "accepted",
                body: reply,
              });
              if (outboundError) throw new Error(outboundError.message);
            }
          }

          const { error: processedError } = await supabaseAdmin
            .from("whatsapp_webhook_events")
            .update({ processed_at: new Date().toISOString(), error: null })
            .eq("delivery_id", deliveryId);
          if (processedError) throw new Error(processedError.message);
          return Response.json({ ok: true });
        } catch (error) {
          const message = error instanceof Error ? error.message : "WhatsApp processing failed";
          console.error("WhatsApp webhook processing failed", error);
          const { error: processingError } = await supabaseAdmin
            .from("whatsapp_webhook_events")
            .update({ error: message })
            .eq("delivery_id", deliveryId);
          if (processingError) console.error("Could not record WhatsApp processing error", processingError);
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});