import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MAX_BYTES = 8 * 1024 * 1024;

/** Server-side speech-to-text so tap-to-speak works on browsers without built-in listening (iPhone, Firefox). */
export const transcribeVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ audio: z.string().min(1), mimeType: z.string(), language: z.enum(["en", "hi", "mr"]) }))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("Voice service is not configured.");
    const bytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
    if (!bytes.length || bytes.length > MAX_BYTES) throw new Error("Recording is empty or too long. Please try a shorter message.");
    const type = data.mimeType.replace(/^video\//, "audio/").split(";")[0] || "audio/webm";
    const ext = type.includes("mp4") || type.includes("m4a") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";
    const form = new FormData();
    form.append("model", "openai/gpt-transcribe");
    form.append("file", new File([bytes], `voice.${ext}`, { type }));
    form.append("response_format", "json");
    form.append("languages", data.language);
    const response = await fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "X-Lovable-AIG-SDK": "fetch" },
      body: form,
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
      if (response.status === 402) throw new Error("Voice listening is paused because AI credits ran out. Please type instead.");
      throw new Error(body?.message ?? body?.error?.message ?? "I couldn't understand the recording. Please type instead.");
    }
    const result = (await response.json()) as { text?: string };
    return { text: (result.text ?? "").trim() };
  });
