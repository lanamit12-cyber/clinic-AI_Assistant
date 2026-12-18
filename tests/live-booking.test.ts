import { describe, expect, test } from "bun:test";
import { liveBookingIntent } from "../src/lib/live-booking";
import { SIYA_CHAT_VOICE_ID, siyaSpeechBody } from "../src/lib/siya-speech";

const doctors = [{ id: "damle", full_name: "Dr. Damle" }];
const now = new Date("2026-12-17T05:00:00Z");
describe("Siya spoken confirmation", () => {
  for (const [language, details, confirmation] of [
    ["English", "Book tomorrow at 7 pm with Damle for acne", "Confirm"],
    ["Hindi", "कल शाम सात बजे दामले अपॉइंटमेंट मुहासे", "हाँ, अपॉइंटमेंट बुक करें"],
    ["Marathi", "उद्या संध्याकाळी सात वाजता दमले भेट मुरुम", "हो, अपॉइंटमेंट निश्चित करा"],
  ]) {
    test(`${language} saves only after a separate patient confirmation`, () => {
      const lines = [{ role: "user", text: details! }];
      expect(liveBookingIntent(lines, doctors, now).confirming).toBe(false);
      const result = liveBookingIntent([...lines, { role: "user", text: confirmation! }], doctors, now);
      expect(result.confirming).toBe(true);
      expect(result.draft).toMatchObject({ date: "2026-12-18", slot: "19:00", doctor: doctors[0] });
    });
  }
  test("assistant-invented details and confirmations cannot save a booking", () => {
    const result = liveBookingIntent([
      { role: "assistant", text: "Book tomorrow at 7 pm with Damle for acne. Confirmed." },
      { role: "user", text: "Confirm" },
    ], doctors, now);
    expect(result.confirming).toBe(false);
    expect(result.draft.doctor).toBeUndefined();
  });
  test("patient corrections replace the time before confirmation", () => {
    expect(liveBookingIntent([
      { role: "user", text: "Book tomorrow at 7 pm with Damle for acne" },
      { role: "user", text: "Actually 8 pm" },
      { role: "user", text: "Confirm" },
    ], doctors, now).draft.slot).toBe("20:00");
  });
  test("chat synthesis keeps one fixed female identity instead of device fallback", () => {
    expect(SIYA_CHAT_VOICE_ID).toBe("EXAVITQu4vr4xnSDxMaL");
    expect(siyaSpeechBody("नमस्कार")).toMatchObject({ model_id: "eleven_v3", voice_settings: { speed: 0.92 } });
  });
});