import { bookingConversation } from "./booking-conversation";

export type CallLine = { role: string; text: string };

/** Only patient speech can supply booking details; agent confirmations are never receipts. */
export function callBookingDraft(
  lines: CallLine[],
  doctors: { id: string; full_name: string }[],
  now = new Date(),
) {
  const conversation: { role: "user" | "assistant"; content: string }[] = [];
  for (const line of lines) {
    if (line.role === "user") conversation.push({ role: "user", content: line.text });
    // Assistant lines supply question context only, never booking facts or receipts.
    if (line.role === "assistant" && !/Booking ID:/i.test(line.text))
      conversation.push({ role: "assistant", content: line.text });
  }
  return bookingConversation(conversation, doctors, now);
}
