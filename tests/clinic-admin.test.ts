import { describe, expect, it } from "bun:test";
import { canOpenStaffPath } from "../src/lib/access";
import { allSlots } from "../src/lib/slots";
import { clinicHoursSchema } from "../src/lib/clinic-hours";

describe("clinic administration", () => {
  it("allows only admin accounts into clinic administration", () => {
    expect(canOpenStaffPath("/admin", ["admin"])).toBe(true);
    for (const role of ["doctor", "patient", "receptionist", "staff"] as const)
      expect(canOpenStaffPath("/admin", [role])).toBe(false);
  });
  it("uses saved hours for 30-minute appointment slots", () => {
    expect(allSlots([{ start: "11:00", end: "12:30" }])).toEqual(["11:00", "11:30", "12:00"]);
  });
  it("offers no slots when clinic sessions are disabled", () => {
    expect(allSlots([])).toEqual([]);
  });
  it("rejects overlapping clinic sessions", () => {
    expect(
      clinicHoursSchema.safeParse([
        { label: "Morning", start: "10:00", end: "14:00" },
        { label: "Evening", start: "13:30", end: "18:00" },
      ]).success,
    ).toBe(false);
  });
});
