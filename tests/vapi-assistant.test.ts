import { describe, expect, it } from "bun:test";
import { vapiAssistantOverrides } from "../src/lib/vapi-assistant";

describe("Vapi language conversation", () => {
  it("starts and transcribes Marathi calls in Marathi", () => {
    const overrides = vapiAssistantOverrides("mr");
    expect(overrides.firstMessage).toContain("नमस्कार");
    expect(overrides.transcriber).toMatchObject({ provider: "openai", language: "mr" });
    expect(overrides.model).toMatchObject({
      messages: [
        {
          role: "system",
          content: expect.stringContaining("Never ask again for a detail"),
        },
      ],
    });
  });

  it("keeps English and Hindi calls in their selected languages", () => {
    expect(vapiAssistantOverrides("en").transcriber).toMatchObject({ language: "en" });
    expect(vapiAssistantOverrides("hi").firstMessage).toContain("नमस्ते");
    expect(vapiAssistantOverrides("hi").transcriber).toMatchObject({ language: "hi" });
  });
  it("pins Indian female voices and slower speech for every live-call language", () => {
    expect(vapiAssistantOverrides("en").voice).toMatchObject({ provider: "azure", voiceId: "en-IN-NeerjaNeural", speed: 0.92 });
    expect(vapiAssistantOverrides("hi").voice).toMatchObject({ provider: "azure", voiceId: "hi-IN-SwaraNeural", speed: 0.92 });
    expect(vapiAssistantOverrides("mr").voice).toMatchObject({ provider: "azure", voiceId: "mr-IN-AarohiNeural", speed: 0.92 });
  });
});
