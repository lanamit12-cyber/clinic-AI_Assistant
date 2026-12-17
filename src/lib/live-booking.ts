import { callBookingDraft, type CallLine } from "./vapi-booking";
import { isBookingConfirmation } from "./booking-conversation";

export function liveBookingIntent(lines: CallLine[], doctors: { id: string; full_name: string }[], now = new Date()) {
  const last = lines.at(-1);
  const confirming = last?.role === "user" && isBookingConfirmation(last.text);
  const draft = callBookingDraft(confirming ? lines.slice(0, -1) : lines, doctors, now);
  return { draft, confirming: Boolean(confirming && draft.date && draft.slot && draft.doctor && draft.notes) };
}