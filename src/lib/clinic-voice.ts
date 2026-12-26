import { supabase } from "@/integrations/supabase/client";
import type { VoiceEngine } from "./voice";
import { primeCallAudio } from "./vapi-audio";

let player: HTMLAudioElement | null = null;
let controller: AbortController | null = null;
let settle: (() => void) | null = null;
let version = 0;

export function enableClinicSpeech() {
  const primed = primeCallAudio(player);
  player = primed.player;
  void primed.started.catch(() => {});
}

const engine: VoiceEngine = {
  id: "siya-female",
  async speak(text, locale) {
    engine.stopSpeaking();
    const current = version;
    const abort = new AbortController();
    controller = abort;
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error("Sign in again to hear Siya.");
    if (current !== version) return;
    const language = locale.startsWith("mr") ? "mr" : locale.startsWith("hi") ? "hi" : "en";
    let timedOut = false;
    const requestTimer = setTimeout(() => { timedOut = true; abort.abort(); }, 60000);
    try {
      const response = await fetch("/api/public/siya-speech", {
        method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
        signal: abort.signal,
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(error?.message ?? "Siya's voice is unavailable. Tap Play reply to retry.");
      }
      const audio = await response.blob();
      clearTimeout(requestTimer);
      if (current !== version) return;
      const url = URL.createObjectURL(audio);
      const active = player ?? document.createElement("audio");
      player = active;
      if (!active.isConnected) document.body.appendChild(active);
      active.srcObject = null;
      active.src = url;
      active.muted = false;
      active.volume = 1;
      try {
        await new Promise<void>((resolve, reject) => {
          let done = false;
          const finish = (failure?: Error) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            active.onended = null;
            active.onerror = null;
            if (settle === cancel) settle = null;
            if (failure) reject(failure); else resolve();
          };
          const cancel = () => finish();
          const timer = setTimeout(() => { active.pause(); finish(new Error("Speaker playback timed out. Tap Play reply to retry.")); }, 180000);
          settle = cancel;
          active.onended = () => finish();
          active.onerror = () => finish(new Error("Siya's audio couldn't play. Tap Play reply to retry."));
          void active.play().catch(() => finish(new Error("Your phone blocked Siya's voice. Tap Play reply to enable the speaker.")));
        });
      } finally { URL.revokeObjectURL(url); }
    } catch (error) {
      if (current !== version) return;
      if (timedOut)
        throw new Error("Siya's voice took too long. Tap Play reply to retry.");
      if (abort.signal.aborted) return;
      throw error;
    } finally {
      clearTimeout(requestTimer);
    }
  },
  stopSpeaking() {
    version += 1;
    controller?.abort();
    controller = null;
    player?.pause();
    settle?.();
    settle = null;
  },
  supportsListening: () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia,
};

export function getClinicVoiceEngine() { return engine; }