import { isBookingConfirmation } from "./booking-conversation";
export function canConfirmWhatsAppBooking(state: string, text: string) {
  return state === "awaiting_confirmation" && isBookingConfirmation(text);
}
