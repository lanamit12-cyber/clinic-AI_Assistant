import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/siya-speech")({
  server: { handlers: { POST: async ({ request }) => {
    const { synthesizeSiyaRequest } = await import("@/lib/siya-speech.server");
    return synthesizeSiyaRequest(request);
  } } },
});