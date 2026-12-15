import { describe, expect, test } from "bun:test";
import { SpeechTurn } from "../src/lib/speech-turn";

describe("Patient conversation turn-taking", () => {
  const speech = new Float32Array(128).fill(0.1);
  const silence = new Float32Array(128);
  test("ends after a 1.4-second pause following patient speech", () => {
    const turn = new SpeechTurn(0);
    expect(turn.update(speech, 500)).toBe("recording");
    expect(turn.update(silence, 1899)).toBe("recording");
    expect(turn.update(silence, 1900)).toBe("complete");
  });
  test("does not submit silence as a patient message", () => {
    const turn = new SpeechTurn(0);
    expect(turn.update(silence, 9999)).toBe("recording");
    expect(turn.update(silence, 10000)).toBe("empty");
  });
  test("continued speech resets the pause", () => {
    const turn = new SpeechTurn(0);
    turn.update(speech, 500);
    turn.update(speech, 1500);
    expect(turn.update(silence, 1900)).toBe("recording");
    expect(turn.update(silence, 2900)).toBe("complete");
  });
});