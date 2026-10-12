import { createParser } from "eventsource-parser";
import { supabase } from "@/integrations/supabase/client";
import type { LanguageCode } from "@/lib/clinic-config";

export async function transcribeChat(file: File, language: LanguageCode, signal: AbortSignal) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in again to use voice chat.");
  const form = new FormData();
  form.append("file", file);
  form.append("language", language);
  const response = await fetch("/api/public/chat-transcription", {
    method: "POST",
    headers: { Authorization: `Bearer ${data.session.access_token}` },
    body: form,
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      error?.message ??
        error?.error?.message ??
        `Voice transcription failed (${response.status}). Please type instead.`,
    );
  }
  if (!response.body) throw new Error("No transcript was received. Please type instead.");
  let text = "";
  let complete = false;
  let failure = "";
  const parser = createParser({
    onEvent: (event) => {
      if (event.data === "[DONE]") return;
      try {
        const result = JSON.parse(event.data);
        const type = result.type ?? event.event;
        if (type === "transcript.text.delta") text += result.delta ?? "";
        if (type === "transcript.text.done") {
          text = result.text ?? text;
          complete = true;
        }
        if (type === "error" || result.error)
          failure = result.message ?? result.error?.message ?? "Voice transcription failed.";
      } catch {
        failure = "The voice service returned an unreadable transcript.";
      }
    },
  });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    parser.feed(decoder.decode(next.value, { stream: true }));
  }
  parser.feed(decoder.decode());
  if (failure) throw new Error(failure);
  if (!complete)
    throw new Error("The transcript was interrupted. Please try again or type instead.");
  if (!text.trim()) throw new Error("No speech was detected. Please try again.");
  return text.trim();
}
