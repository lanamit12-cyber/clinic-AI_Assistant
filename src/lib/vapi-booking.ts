import { bookingConversation } from "./booking-conversation";

export type CallLine = { role: string; text: string };

/** Only patient speech can supply booking details; agent confirmations are never receipts. */
export function callBookingDraft(
  lines: CallLine[],
  doctors: { id: string; full_name: string }[],
  now = new Date(),
) {
  return bookingConversation(
    lines
      .filter((line) => line.role === "user")
      .map((line) => ({
        role: "user" as const,
        content: line.text,
      })),
    doctors,
    now,
  );
}
