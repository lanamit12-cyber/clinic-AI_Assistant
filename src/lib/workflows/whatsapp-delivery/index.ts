import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { readWhatsAppDelivery, storeWhatsAppStatuses, prepareWhatsAppReply, sendPreparedWhatsAppReply, finishWhatsAppDelivery } from "../../whatsapp-processing.server";

export const whatsappDelivery = createWorkflow({ id: "whatsapp-delivery", version: "v1", description: "Answers verified incoming WhatsApp messages using clinic knowledge and keeps delivery updates." }).handler(async (ctx) => {
  const delivery = await ctx.step("read-delivery", () => readWhatsAppDelivery(ctx.input), { retry: { maxAttempts: 3, backoff: "exponential", baseMs: 1000 }, meta: { title: "Read saved delivery", description: "Reads one verified WhatsApp delivery saved by the clinic." } });
  let failure: string | null = null;
  try {
    await ctx.step("apply-statuses", () => storeWhatsAppStatuses(delivery), { retry: { maxAttempts: 3, backoff: "exponential", baseMs: 1000 }, meta: { title: "Apply delivery updates", description: "Saves every delivery status, preserving original times and errors. Updates a saved outbound message without moving delivered or read messages backwards." } });
    if (delivery.event === "whatsapp.message" && !delivery.complete) {
      for (const message of delivery.value.messages ?? []) {
        await ctx.step(`prepare-${message.id}`, () => prepareWhatsAppReply(message), { timeout: 600000, retry: { maxAttempts: 1 }, meta: { title: "Prepare clinic reply", description: `Prepares Siya's reply to one incoming message.
- Retrieves public clinic facts only, never another patient's records.
- Leaves manual chats and unsupported media for the clinic team.
- Saves appointments only after a separate patient confirmation.
- Leaves interrupted preparation for clinic review instead of duplicating a booking.`, branches: [{ id: "incoming-message", description: "This is an unfinished incoming patient message" }], group: { id: "prepare-messages", label: "Patient messages" } } });
      }
      for (const message of delivery.value.messages ?? []) {
        await ctx.step(`send-${message.id}`, () => sendPreparedWhatsAppReply(message.id), { retry: { maxAttempts: 1 }, meta: { title: "Send saved reply", description: "Sends the saved reply once, records acceptance and applies any delivery updates already received. Keeps failed and uncertain sends for clinic review instead of blindly resending.", branches: [{ id: "incoming-message", description: "This is an unfinished incoming patient message" }], group: { id: "send-messages", label: "Replies" } } });
      }
    }
  } catch (error) { failure = error instanceof Error ? error.message : "WhatsApp processing failed"; }
  await ctx.step("finish-delivery", () => finishWhatsAppDelivery(delivery.deliveryId,failure), { retry: { maxAttempts: 3, backoff: "exponential", baseMs: 1000 }, meta: { title: "Record processing result", description: "Marks the delivery processed, or keeps a processing error visible for clinic review." } });
  return { processed: !failure };
});
