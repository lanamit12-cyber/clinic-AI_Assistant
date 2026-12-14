import { describe, expect, it } from "bun:test";
import { bookingConversation } from "../src/lib/booking-conversation";
const doctors = [{ id: "damle", full_name: "Dr. Damle" }, { id: "patil", full_name: "Dr. Patil" }];
const now = new Date("2026-10-10T05:00:00Z");
describe("booking conversation", () => {
  it("parses Hindi patient dates and evening time", () => {
    const result = bookingConversation([{ role: "user", content: "कल शाम ७:३० दामले अपॉइंटमेंट मुंहासे" }], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुंहासे" });
  });
  it("parses Marathi patient dates and evening time", () => {
    const result = bookingConversation([{ role: "user", content: "उद्या संध्याकाळी ७:३० दामले भेट मुरुम" }], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
  });
  it("accepts natural time and short answers without repeating questions", () => {
    const result = bookingConversation([
      { role: "user", content: "Book tomorrow for acne" },
      { role: "assistant", content: "What time would you like?" },
      { role: "user", content: "7 pm" },
      { role: "assistant", content: "Which doctor would you like?" },
      { role: "user", content: "Damle" },
    ], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:00", doctor: doctors[0], notes: "acne" });
  });
  it("uses latest corrections rather than first doctor or old tomorrow", () => {
    const result = bookingConversation([
      { role: "user", content: "Book tomorrow 7 pm with Damle for acne" },
      { role: "user", content: "Actually today at 8:30 pm with Patil" },
    ], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-10", slot: "20:30", doctor: doctors[1] });
  });
  it("starts fresh after a saved receipt", () => {
    const result = bookingConversation([
      { role: "user", content: "Book tomorrow 7 pm with Damle for acne" },
      { role: "assistant", content: "Your appointment is confirmed. Booking ID: saved." },
      { role: "user", content: "Book another appointment" },
    ], doctors, now);
    expect(result).toMatchObject({ date: null, slot: null, notes: null, doctor: undefined });
  });
});