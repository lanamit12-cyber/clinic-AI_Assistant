import { describe, expect, it } from "bun:test";
import { workspacePaths } from "../src/lib/access";

describe("shared account workspace access", () => {
  it("shows patient access only to accounts assigned the patient role", () => {
    expect(workspacePaths(["patient"])).toEqual(["/my-appointments"]);
    expect(workspacePaths(["doctor"])).not.toContain("/my-appointments");
  });

  it("shows reception access to staff, receptionist, and admin roles", () => {
    for (const role of ["staff", "receptionist", "admin"] as const) {
      expect(workspacePaths([role])).toContain("/dashboard");
    }
    expect(workspacePaths(["patient"])).not.toContain("/dashboard");
  });

  it("shows doctor access only to accounts assigned the doctor role", () => {
    expect(workspacePaths(["doctor"])).toEqual(["/doctor-portal"]);
    expect(workspacePaths(["receptionist"])).not.toContain("/doctor-portal");
  });

  it("shows clinic administration only to admin accounts", () => {
    expect(workspacePaths(["admin"])).toContain("/admin");
    expect(workspacePaths(["staff"])).not.toContain("/admin");
  });

  it("offers every assigned area to the shared demo account without adding new permissions", () => {
    expect(workspacePaths(["patient", "receptionist", "doctor", "admin"])).toEqual([
      "/my-appointments",
      "/dashboard",
      "/doctor-portal",
      "/admin",
    ]);
  });
});
