import { expect, test } from "bun:test";
import { canConfirmWhatsAppBooking } from "../src/lib/whatsapp-confirmation";
for (const [language,confirmation] of [["English","Confirm"],["Hindi","हाँ, अपॉइंटमेंट बुक करें"],["Marathi","हो, अपॉइंटमेंट निश्चित करा"]]) {
  test(`${language} WhatsApp saves only after review and a separate confirmation`, () => {
    expect(canConfirmWhatsAppBooking("awaiting_confirmation",confirmation!)).toBe(true);
    expect(canConfirmWhatsAppBooking("awaiting_reason",confirmation!)).toBe(false);
    expect(canConfirmWhatsAppBooking("idle",confirmation!)).toBe(false);
  });
}
test("a symptom answer cannot confirm a reviewed booking", () => {
  expect(canConfirmWhatsAppBooking("awaiting_confirmation","acne")).toBe(false);
});
