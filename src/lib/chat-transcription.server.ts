import { createClient } from "@supabase/supabase-js";

const MAX_BODY = 8 * 1024 * 1024 + 16384;
const jsonError = (message: string, status: number) =>
  Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

export async function transcribeChatRequest(request: Request) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!url || !key || !apiKey) return jsonError("Voice service is not configured.", 500);
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return jsonError("Sign in to use voice chat.", 401);
  const token = authorization.slice(7);
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: authorization },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return jsonError("Sign in again to use voice chat.", 401);
  const { data: role } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("role", "patient")
    .maybeSingle();
  if (!role) return jsonError("Voice chat is available to patient accounts only.", 403);
  if (Number(request.headers.get("content-length")) > MAX_BODY)
    return jsonError("Recording is too large.", 413);
  if (!request.body || !request.headers.get("content-type")?.startsWith("multipart/form-data"))
    return jsonError("An audio recording is required.", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return jsonError("Recording is too large.", 413);
    }
    chunks.push(next.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  let form: FormData;
  try {
    form = await new Request(request.url, {
      method: "POST",
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
      body: bytes,
    }).formData();
  } catch {
    return jsonError("The recording couldn't be read.", 400);
  }
  const file = form.get("file");
  const language = form.get("language");
  if (
    !(file instanceof File) ||
    file.size < 2048 ||
    file.size > 8 * 1024 * 1024 ||
    file.type !== "audio/wav"
  )
    return jsonError("Please record a complete voice message.", 400);
  if (language !== "en" && language !== "hi" && language !== "mr")
    return jsonError("Please choose a supported language.", 400);
  const upload = new FormData();
  upload.append("file", file, file.name);
  upload.append("model", "openai/gpt-transcribe");
  upload.append("response_format", "json");
  upload.append("stream", "true");
  upload.append("languages", language);
  const upstream = await fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "X-Lovable-AIG-SDK": "fetch" },
    body: upload,
    signal: request.signal,
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store, no-transform",
    },
  });
}
