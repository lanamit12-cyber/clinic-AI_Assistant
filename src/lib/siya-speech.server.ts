import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { SIYA_CHAT_VOICE_ID, siyaSpeechBody } from "./siya-speech";

const invalid = (message: string, status: number) => Response.json({ message }, {
  status, headers: { "Cache-Control": "no-store" },
});

export async function synthesizeSiyaRequest(request: Request) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const voiceKey = process.env["ELEVENLABS_API_KEY"];
  if (!url || !key || !voiceKey) return invalid("Siya's speaker is not connected.", 503);
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return invalid("Sign in to hear Siya.", 401);
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization }, fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data: identity, error } = await client.auth.getUser(authorization.slice(7));
  if (error || !identity.user) return invalid("Sign in again to hear Siya.", 401);
  const { data: role, error: roleError } = await client.from("user_roles").select("role")
    .eq("user_id", identity.user.id).eq("role", "patient").maybeSingle();
  if (roleError || !role) return invalid("Siya's speaker is available to patients only.", 403);
  if (!request.body) return invalid("A reply is required.", 400);
  const reader = request.body.getReader();
  let raw = "";
  let bytes = 0;
  const decoder = new TextDecoder();
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    bytes += next.value.byteLength;
    if (bytes > 16000) { await reader.cancel(); return invalid("The reply is too long.", 413); }
    raw += decoder.decode(next.value, { stream: true });
  }
  raw += decoder.decode();
  let input: { text: string; language: "en" | "hi" | "mr" };
  try {
    input = z.object({ text: z.string().trim().min(1).max(3000), language: z.enum(["en", "hi", "mr"]) }).parse(JSON.parse(raw));
  } catch { return invalid("Please provide a reply and supported language.", 400); }
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${SIYA_CHAT_VOICE_ID}/stream?output_format=mp3_22050_32`, {
    method: "POST", headers: { "xi-api-key": voiceKey, "Content-Type": "application/json" },
    body: JSON.stringify(siyaSpeechBody(input.text)),
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
  });
  if (!response.ok) {
    console.error("Siya speech provider failed", response.status, await response.text());
    return invalid("Siya's voice couldn't be generated. Tap Play reply to retry.", 502);
  }
  return new Response(response.body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" } });
}