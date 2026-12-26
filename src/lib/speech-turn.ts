/** Cancelled microphone promises must never submit into a restarted conversation. */
export class RecordingSession {
  private version = 0;
  begin() { return ++this.version; }
  cancel() { this.version += 1; }
  isCurrent(version: number) { return version === this.version; }
}

/** End a microphone turn after speech followed by a natural pause. */
export class SpeechTurn {
  private heardSpeech = false;
  private lastSpeech = 0;
  constructor(private readonly startedAt: number) {}

  update(samples: Float32Array, now: number): "recording" | "complete" | "empty" {
    const energy = samples.reduce((sum, sample) => sum + sample * sample, 0);
    const rms = Math.sqrt(energy / Math.max(1, samples.length));
    if (rms >= 0.015) {
      this.heardSpeech = true;
      this.lastSpeech = now;
    }
    if (this.heardSpeech && now - this.lastSpeech >= 1400) return "complete";
    if (!this.heardSpeech && now - this.startedAt >= 10000) return "empty";
    return "recording";
  }
}