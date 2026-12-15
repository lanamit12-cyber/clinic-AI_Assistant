import { describe, expect, test } from "bun:test";
import { selectSpeakerVoice } from "../src/lib/voice-selection";

const voices = [
  { name: "Google US English", lang: "en-US", voiceURI: "us" },
  { name: "Microsoft Neerja", lang: "en_IN", voiceURI: "india" },
  { name: "Microsoft Swara", lang: "hi-IN", voiceURI: "hindi" },
];
describe("Siya speaker choice", () => {
  test("prefers a matching regional female voice", () => {
    expect(selectSpeakerVoice(voices, "en-IN")?.voiceURI).toBe("india");
  });
  test("honours an explicitly selected installed voice", () => {
    expect(selectSpeakerVoice(voices, "en-IN", "us")?.voiceURI).toBe("us");
  });
  test("keeps Hindi replies on a Hindi voice", () => {
    expect(selectSpeakerVoice(voices, "hi-IN")?.voiceURI).toBe("hindi");
  });
  test("an old English selection cannot override a Hindi reply", () => {
    expect(selectSpeakerVoice(voices, "hi-IN", "us")?.voiceURI).toBe("hindi");
  });
  test("Marathi does not silently fall back to English", () => {
    expect(selectSpeakerVoice(voices, "mr-IN")).toBeUndefined();
  });
  test("uses an installed Marathi voice for Marathi speech", () => {
    expect(selectSpeakerVoice([...voices, { name: "Marathi", lang: "mr-IN", voiceURI: "marathi" }], "mr-IN", "hindi")?.voiceURI).toBe("marathi");
  });
  test("reports absent voices without inventing one", () => {
    expect(selectSpeakerVoice([], "mr-IN")).toBeUndefined();
  });
});