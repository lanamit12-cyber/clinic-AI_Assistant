import { describe, expect, test } from "bun:test";
import { clinicWhatsAppLink } from "../src/lib/whatsapp-contact";

describe("temporary WhatsApp contact", () => {
  test("opens the requested Indian clinic number", () => {
    const url = new URL(clinicWhatsAppLink());
    expect(url.pathname).toBe("/919225320536");
  });
  test("keeps a message as text without adding query parameters", () => {
    const url = new URL(clinicWhatsAppLink("Dr Damle & time? Hindi/मराठी"));
    expect(url.searchParams.get("text")).toBe("Dr Damle & time? Hindi/मराठी");
    expect(Array.from(url.searchParams.keys())).toEqual(["text"]);
  });
});