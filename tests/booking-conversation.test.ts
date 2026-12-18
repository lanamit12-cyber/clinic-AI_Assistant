import { describe, expect, it } from "bun:test";
import { bookingConversation, isBookingConfirmation } from "../src/lib/booking-conversation";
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
  it("recognizes a common English transcription of Dr Damle", () => {
    const result = bookingConversation([{ role: "user", content: "Book tomorrow at 7:30 pm with Dr. Demel for acne" }], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "acne" });
  });
  it("recognizes another common English transcription of Dr Damle", () => {
    expect(bookingConversation([{ role: "user", content: "Book tomorrow at 7:30 pm with Dr. Damel for acne" }], doctors, now).doctor).toEqual(doctors[0]);
  });
  it("understands spoken Hindi number words and transcription variants", () => {
    const result = bookingConversation([{ role: "assistant", content: "आने का कारण क्या है?" }, { role: "user", content: "मुझे कल शाम सात बजे दामले से मुहासों के लिए अपॉइंटमेंट चाहिए।" }], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:00", doctor: doctors[0], notes: "मुहासों" });
  });
  it("understands spoken Marathi half-hour time and doctor word forms", () => {
    const result = bookingConversation([{ role: "assistant", content: "भेटीचे कारण काय आहे?" }, { role: "user", content: "उद्या संध्याकाळी साडेसात वाजता दमलेल्या भेट मुरुमांसाठी" }], doctors, now);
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
  it("captures details from the reproduced Marathi speech transcript", () => {
    const result = bookingConversation([
      { role: "user", content: "वलाबुन्या संध्याकाळी साडेसात वाजता डॉ. रमले यांच्याकडे मुरुमासात्री भेट ठरवी आहे." },
    ], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
  });
  it("continues booking when the visit word and date are misheard", () => {
    const heard = "पून्या संजाकारी साडे सात वाजता दमलेल्या बेतमुरुमासाठी.";
    const first = bookingConversation([{ role: "user", content: heard }], doctors, now);
    expect(first).toMatchObject({ seekingBooking: true, slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
    const completed = bookingConversation([
      { role: "user", content: heard },
      { role: "assistant", content: "तुम्हाला कोणत्या तारखेला यायचे आहे?" },
      { role: "user", content: "उद्या" },
    ], doctors, now);
    expect(completed).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
  });
  it("recognizes the latest Marathi transcription variants without losing details", () => {
    const result = bookingConversation([
      { role: "user", content: "पुण्यासंज्ञा कारी सावेसात वाजता दमलेल्या भेट बुरुमासाठी." },
      { role: "user", content: "उद्या" },
    ], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
  });
  it("keeps an ASR evening variant in clinic hours after the date is answered", () => {
    const result = bookingConversation([
      { role: "user", content: "पुण्यासंद्याकाळी साडेसात वाजता दमलेल्या भेटू." },
      { role: "user", content: "उद्या" },
      { role: "assistant", content: "भेटीचे कारण काय आहे?" },
      { role: "user", content: "मुरुम" },
    ], doctors, now);
    expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
  });
  it("normalizes the family of observed Marathi evening transcriptions", () => {
    for (const evening of ["संध्याकाळी", "संद्याकाळी", "संज्याकाळी", "संजाकारी", "संज्ञा कारी", "सन्याकारी"]) {
      const result = bookingConversation([
        { role: "user", content: `उद्या ${evening} साडेसात वाजता दमलेल्या भेट मुरुम` },
      ], doctors, now);
      expect(result).toMatchObject({ date: "2026-10-11", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
    }
  });
  it("understands Marathi numeric half-hours and spoken minutes", () => {
    expect(bookingConversation([
      { role: "user", content: "उद्या संध्याकाळी साडे ७ वाजता दमले भेट मुरुम" },
    ], doctors, now)).toMatchObject({ date: "2026-10-11", slot: "19:30" });
    expect(bookingConversation([
      { role: "user", content: "उद्या संध्याकाळी सात वाजून तीस मिनिटे दमले भेट मुरुम" },
    ], doctors, now)).toMatchObject({ date: "2026-10-11", slot: "19:30" });
  });
  it("distinguishes Marathi forty-five and fifty-five minutes", () => {
    expect(bookingConversation([{ role: "user", content: "उद्या संध्याकाळी सात वाजून पंचावन्न मिनिटे दमले भेट मुरुम" }], doctors, now).slot).toBe("19:55");
    expect(bookingConversation([{ role: "user", content: "उद्या संध्याकाळी सात वाजून पंचेचाळीस मिनिटे दमले भेट मुरुम" }], doctors, now).slot).toBe("19:45");
  });
  it("keeps the original reason when the caller corrects only the time", () => {
    const result = bookingConversation([
      { role: "user", content: "उद्या संध्याकाळी साडेसात दमले भेट मुरुम" },
      { role: "assistant", content: "भेटीचे कारण काय आहे?" },
      { role: "user", content: "Actually 8 pm" },
    ], doctors, now);
    expect(result).toMatchObject({ slot: "20:00", notes: "मुरुम" });
  });
  it("accepts natural Marathi confirmations without repeating the proposal", () => {
    expect(isBookingConfirmation("हो, अपॉइंटमेंट बुक करा")).toBe(true);
    expect(isBookingConfirmation("हो पक्के करा")).toBe(true);
    expect(isBookingConfirmation("नक्की कन्फर्म करा")).toBe(true);
    expect(isBookingConfirmation("हाँ, अपॉइंटमेंट बुक करें")).toBe(true);
    expect(isBookingConfirmation("हो, अपॉइंटमेंट निश्चित करा")).toBe(true);
    expect(isBookingConfirmation("उद्या आठ वाजता बदल करा")).toBe(false);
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