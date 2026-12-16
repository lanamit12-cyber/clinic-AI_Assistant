import { describe, expect, it } from "bun:test";
import { callBookingDraft } from "../src/lib/vapi-booking";

const doctors = [{ id: "damle", full_name: "Dr. Damle" }];
const now = new Date("2026-10-21T12:00:00Z");
describe("Vapi appointment handoff", () => {
  it("uses patient speech for a Dr Damle booking draft", () => {
    expect(
      callBookingDraft(
        [{ role: "user", text: "Book tomorrow at 7 pm with Damle for acne" }],
        doctors,
        now,
      ),
    ).toMatchObject({ date: "2026-10-22", slot: "19:00", doctor: doctors[0], notes: "acne" });
  });
  it("ignores generated confirmations and invented appointment details", () => {
    expect(
      callBookingDraft(
        [
          {
            role: "assistant",
            text: "Booked tomorrow at 7 pm with Damle for acne. Booking ID: invented",
          },
        ],
        doctors,
        now,
      ),
    ).toMatchObject({ date: null, slot: null, doctor: undefined });
  });
  it("uses Siya's question as context without extracting her booking details", () => {
    expect(
      callBookingDraft(
        [
          { role: "user", text: "उद्या संध्याकाळी साडेसात दमले भेट" },
          { role: "assistant", text: "भेटीचे कारण काय आहे?" },
          { role: "user", text: "खाज आणि पुरळ" },
        ],
        doctors,
        now,
      ),
    ).toMatchObject({ date: "2026-10-22", slot: "19:30", doctor: doctors[0], notes: "खाज आणि पुरळ" });
  });
  it("turns the observed Marathi live-call transcript into a complete review draft", () => {
    expect(
      callBookingDraft(
        [{ role: "user", text: "उद्यासंध्याकारी सागेसा वाजतागमलेल्या वेग पुतुमासाठी." }],
        doctors,
        now,
      ),
    ).toMatchObject({ date: "2026-10-22", slot: "19:30", doctor: doctors[0], notes: "मुरुम" });
  });
  it("applies the patient's latest time correction", () => {
    expect(
      callBookingDraft(
        [
          { role: "user", text: "Book tomorrow at 7 pm with Damle" },
          { role: "user", text: "Actually 8 pm" },
        ],
        doctors,
        now,
      ).slot,
    ).toBe("20:00");
  });
});
